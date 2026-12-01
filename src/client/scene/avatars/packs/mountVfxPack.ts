import type { LocomotionMode } from '../../../../shared/types/multiplayer';
import type { ParticleGlyph, VfxEmitterApi } from '../vfxTypes';

const RAINBOW_HEX = [0xf43f5e, 0xf97316, 0xfde047, 0x22c55e, 0x38bdf8, 0xa855f7] as const;

/**
 * Emits lightweight zero-allocation trail particles for the active mount or flight style.
 */
export function emitMountFlightTrail(
  locomotion: LocomotionMode,
  x: number,
  y: number,
  z: number,
  facing: -1 | 1,
  isFlying: boolean,
  api: VfxEmitterApi
): void {
  switch (locomotion) {
    case 'superman': {
      // Crimson cape wind ribbons + supersonic sonic sparks
      for (let i = 0; i < 6; i++) {
        const isWind = i % 2 === 0;
        api.spawnParticleFlat(
          x - facing * (0.4 + i * 0.14),
          y + 0.55 + ((i % 3) - 1) * 0.25,
          z + ((i % 2) - 0.5) * 0.35,
          -facing * (4.2 + (i % 3) * 1.1),
          (i % 3) * 0.25,
          ((i % 2) - 0.5) * 0.8,
          isWind ? 0xef4444 : 0xe0f2fe,
          isWind ? 'slash' : 'spark',
          -0.4,
          1.2,
          0.48,
          isWind ? 0.56 : 0.42,
          0.1,
          facing * 4.0,
          true
        );
      }
      if (isFlying && Math.random() < 0.35) {
        api.spawnRingFlat(x, y + 0.35, z, 0x38bdf8, 0.42, 0.45, 2.5, 0.6);
      }
      break;
    }

    case 'rocket-wheelchair': {
      // Twin roaring afterburner flame plumes + drifting smoke pixels
      for (let i = 0; i < 7; i++) {
        const isSmoke = i >= 5;
        const color = isSmoke
          ? 0xcbd5e1
          : i % 3 === 0
            ? 0xfde047
            : i % 2 === 0
              ? 0xf97316
              : 0xef4444;
        api.spawnParticleFlat(
          x - facing * (0.45 + (i % 3) * 0.16),
          y + 0.3 + (i % 2) * 0.22,
          z + ((i % 3) - 1) * 0.22,
          -facing * (3.6 + (i % 3) * 1.2),
          isSmoke ? 1.4 : -1.2 + (i % 2) * 0.6,
          ((i % 3) - 1) * 0.65,
          color,
          isSmoke ? 'pixel' : 'flame',
          isSmoke ? 1.2 : -2.4,
          1.5,
          isSmoke ? 0.65 : 0.46,
          isSmoke ? 0.48 : 0.6,
          0.08,
          (i % 2 === 0 ? 1 : -1) * 4.0,
          true
        );
      }
      break;
    }

    case 'ufo-abduct': {
      // Orbiting lime & cyan tractor beam rings + rising abduction motes
      api.spawnRingFlat(x, y + 0.12, z, 0x4ade80, 0.58, 0.35, 1.85, 0.72);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + Math.random() * 0.5;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.55,
          y + 0.05 + (i % 2) * 0.3,
          z + Math.sin(a) * 0.55,
          Math.cos(a) * 0.5,
          2.8 + (i % 3) * 0.6,
          Math.sin(a) * 0.5,
          i % 2 === 0 ? 0x4ade80 : 0x22d3ee,
          i % 2 === 0 ? 'spark' : 'pixel',
          0.4,
          1.0,
          0.62,
          0.4,
          0.12,
          5.0,
          true
        );
      }
      break;
    }

    case 'plastic-chair': {
      // Storm chair crackling lightning sparks & wind swirls
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.65,
          y + 0.25 + (i % 2) * 0.2,
          z + Math.sin(a) * 0.65,
          Math.cos(a) * 1.9,
          0.6 + (i % 3) * 0.5,
          Math.sin(a) * 1.9,
          i % 2 === 0 ? 0x38bdf8 : 0xf8fafc,
          i % 2 === 0 ? 'spark' : 'slash',
          -1.2,
          2.0,
          0.44,
          0.46,
          0.08,
          8.0,
          true
        );
      }
      if (isFlying && Math.random() < 0.28) {
        api.spawnRingFlat(x, y + 0.08, z, 0x60a5fa, 0.46, 0.4, 2.2, 0.65);
      }
      break;
    }

    case 'flying-slipper': {
      // Golden wind-slice arcs & cheeky star dust
      for (let i = 0; i < 5; i++) {
        api.spawnParticleFlat(
          x - facing * (0.35 + i * 0.12),
          y + 0.15 + (i % 3) * 0.18,
          z + ((i % 2) - 0.5) * 0.3,
          -facing * (3.4 + (i % 2) * 1.1),
          0.8 + (i % 2) * 0.4,
          ((i % 3) - 1) * 0.7,
          i % 2 === 0 ? 0xfacc15 : 0x38bdf8,
          i % 2 === 0 ? 'star' : 'slash',
          -1.8,
          1.4,
          0.5,
          0.46,
          0.1,
          facing * 7.0,
          true
        );
      }
      break;
    }

    case 'toilet-jet': {
      // Pressurized cyan hydro-jet droplets & soapy bubbles
      for (let i = 0; i < 6; i++) {
        const isBubble = i % 2 === 0;
        const a = (i / 6) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.28,
          y + 0.15,
          z + Math.sin(a) * 0.28,
          Math.cos(a) * 1.3 - facing * 1.0,
          -2.4 - (i % 3) * 0.6,
          Math.sin(a) * 1.3,
          isBubble ? 0xe0f2fe : 0x38bdf8,
          isBubble ? 'bubble' : 'drop',
          -6.0,
          1.0,
          0.56,
          isBubble ? 0.46 : 0.42,
          0.12,
          0,
          true
        );
      }
      break;
    }

    case 'shopping-cart': {
      // Chaotic red/orange/yellow drift caster sparks
      for (let i = 0; i < 5; i++) {
        api.spawnParticleFlat(
          x - facing * 0.35 + ((i % 2) - 0.5) * 0.3,
          y + 0.08,
          z + ((i % 3) - 1) * 0.22,
          -facing * (2.6 + Math.random() * 1.5),
          1.8 + Math.random() * 1.4,
          ((i % 2) - 0.5) * 1.6,
          i % 3 === 0 ? 0xfde047 : i % 2 === 0 ? 0xf97316 : 0xf43f5e,
          i % 2 === 0 ? 'spark' : 'pixel',
          -9.0,
          0.9,
          0.42,
          0.4,
          0.06,
          6.0,
          true
        );
      }
      break;
    }

    case 'rainbow-nyan': {
      // 6-band neon rainbow ribbon + twinkling white stars
      for (let i = 0; i < 6; i++) {
        const bandOffset = (2.5 - i) * 0.14;
        api.spawnParticleFlat(
          x - facing * 0.42,
          y + 0.35 + bandOffset,
          z + ((i % 2) - 0.5) * 0.15,
          -facing * 3.1,
          bandOffset * 0.35,
          ((i % 3) - 1) * 0.35,
          RAINBOW_HEX[i],
          i % 3 === 0 ? 'star' : 'pixel',
          -0.4,
          1.4,
          0.58,
          0.44,
          0.12,
          i % 3 === 0 ? 5.0 : 0,
          true
        );
      }
      break;
    }

    case 'cloud': {
      // Airy nimbus puffs & star sparkles
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        api.spawnParticleFlat(
          x + Math.cos(a) * 0.38,
          y + 0.08,
          z + Math.sin(a) * 0.38,
          Math.cos(a) * 0.9 - facing * 0.6,
          0.7 + (i % 2) * 0.5,
          Math.sin(a) * 0.9,
          i % 2 === 0 ? 0xe0f2fe : 0xfef08a,
          i % 2 === 0 ? 'pixel' : 'star',
          -0.8,
          1.6,
          0.62,
          0.44,
          0.1,
          3.0,
          true
        );
      }
      break;
    }

    case 'wheelchair': {
      // Dual orange exhaust flame puffs
      for (let i = 0; i < 5; i++) {
        api.spawnParticleFlat(
          x - facing * 0.45,
          y + 0.24,
          z + ((i % 2) - 0.5) * 0.25,
          -facing * (2.8 + (i % 3) * 0.8),
          1.1 + (i % 2) * 0.6,
          ((i % 2) - 0.5) * 0.9,
          i % 2 === 0 ? 0xf97316 : 0xfde047,
          'flame',
          -3.2,
          1.2,
          0.42,
          0.48,
          0.08,
          0,
          true
        );
      }
      break;
    }

    case 'skateboard': {
      // Cyan neon wheel sparks
      for (let i = 0; i < 4; i++) {
        api.spawnParticleFlat(
          x - facing * 0.32,
          y + 0.06,
          z + ((i % 2) - 0.5) * 0.22,
          -facing * (2.4 + (i % 2) * 0.9),
          1.2 + (i % 2) * 0.6,
          ((i % 2) - 0.5) * 0.9,
          i % 2 === 0 ? 0x38bdf8 : 0xf97316,
          'spark',
          -6.5,
          1.1,
          0.38,
          0.36,
          0.08,
          5.0,
          true
        );
      }
      break;
    }

    case 'walk':
    default: {
      if (isFlying) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          api.spawnParticleFlat(
            x + Math.cos(a) * 0.35,
            y + 0.1,
            z + Math.sin(a) * 0.35,
            Math.cos(a) * 0.8,
            0.9,
            Math.sin(a) * 0.8,
            0xbae6fd,
            'spark',
            -1.0,
            1.4,
            0.48,
            0.35,
            0.08,
            3.0,
            true
          );
        }
      }
      break;
    }
  }
}

/**
 * Emits a celebratory burst ring & particles when equipping a mount.
 */
export function emitMountEquipBurst(
  locomotion: LocomotionMode,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): void {
  const ringColorMap: Record<LocomotionMode, number> = {
    walk: 0x94a3b8,
    skateboard: 0x38bdf8,
    wheelchair: 0xf97316,
    cloud: 0x7dd3fc,
    superman: 0xef4444,
    'rocket-wheelchair': 0xfb923c,
    'ufo-abduct': 0x4ade80,
    'plastic-chair': 0x60a5fa,
    'flying-slipper': 0xfacc15,
    'toilet-jet': 0x22d3ee,
    'shopping-cart': 0xf43f5e,
    'rainbow-nyan': 0xec4899,
  };

  const ringCol = ringColorMap[locomotion] ?? 0x38bdf8;
  api.spawnRingFlat(x, groundY + 0.06, z, ringCol, 0.58, 0.45, 3.6, 0.85);

  const glyphMap: Record<LocomotionMode, ParticleGlyph> = {
    walk: 'pixel',
    skateboard: 'spark',
    wheelchair: 'flame',
    cloud: 'star',
    superman: 'star',
    'rocket-wheelchair': 'flame',
    'ufo-abduct': 'spark',
    'plastic-chair': 'slash',
    'flying-slipper': 'star',
    'toilet-jet': 'bubble',
    'shopping-cart': 'spark',
    'rainbow-nyan': 'star',
  };
  const glyph = glyphMap[locomotion] ?? 'star';

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const color =
      locomotion === 'rainbow-nyan'
        ? RAINBOW_HEX[i % RAINBOW_HEX.length]
        : i % 2 === 0
          ? ringCol
          : 0xfef08a;
    api.spawnParticleFlat(
      x + Math.cos(a) * 0.4,
      y + 0.4,
      z + Math.sin(a) * 0.4,
      Math.cos(a) * 3.0 - facing * 0.4,
      2.6 + (i % 3) * 0.8,
      Math.sin(a) * 3.0,
      color,
      glyph,
      -4.5,
      1.3,
      0.7,
      0.52,
      0.1,
      5.0,
      true
    );
  }
}
