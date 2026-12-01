import type { LocomotionMode, MountCategory } from '../types/multiplayer';

export interface LocomotionMountSpec {
  id: LocomotionMode;
  icon: string;
  category: MountCategory;
  accentColor: string;
  speedMultiplier: number;
  autoFloat: boolean;
  autoTakeoffAltitude: number;
  flightBobAmp: number;
  flightBobFreq: number;
  flightTiltBase: number;
  flightTiltOsc: number;
  trailIntervalMs: number;
}

export const LOCOMOTION_MOUNTS: readonly LocomotionMountSpec[] = [
  {
    id: 'walk',
    icon: '🐾',
    category: 'ground',
    accentColor: '#94a3b8',
    speedMultiplier: 1.0,
    autoFloat: false,
    autoTakeoffAltitude: 0,
    flightBobAmp: 0.14,
    flightBobFreq: 3.4,
    flightTiltBase: -0.1,
    flightTiltOsc: 0.055,
    trailIntervalMs: 200,
  },
  {
    id: 'skateboard',
    icon: '🛹',
    category: 'ground',
    accentColor: '#38bdf8',
    speedMultiplier: 1.15,
    autoFloat: false,
    autoTakeoffAltitude: 0,
    flightBobAmp: 0.12,
    flightBobFreq: 4.2,
    flightTiltBase: -0.08,
    flightTiltOsc: 0.06,
    trailIntervalMs: 170,
  },
  {
    id: 'wheelchair',
    icon: '🔥',
    category: 'ground',
    accentColor: '#f97316',
    speedMultiplier: 1.15,
    autoFloat: false,
    autoTakeoffAltitude: 0,
    flightBobAmp: 0.1,
    flightBobFreq: 4.8,
    flightTiltBase: 0.12,
    flightTiltOsc: 0.05,
    trailIntervalMs: 150,
  },
  {
    id: 'cloud',
    icon: '☁️',
    category: 'flight',
    accentColor: '#7dd3fc',
    speedMultiplier: 1.18,
    autoFloat: true,
    autoTakeoffAltitude: 1.25,
    flightBobAmp: 0.18,
    flightBobFreq: 2.8,
    flightTiltBase: -0.08,
    flightTiltOsc: 0.05,
    trailIntervalMs: 175,
  },
  {
    id: 'superman',
    icon: '🦸',
    category: 'flight',
    accentColor: '#ef4444',
    speedMultiplier: 1.3,
    autoFloat: true,
    autoTakeoffAltitude: 1.55,
    flightBobAmp: 0.16,
    flightBobFreq: 3.8,
    flightTiltBase: -0.34,
    flightTiltOsc: 0.06,
    trailIntervalMs: 135,
  },
  {
    id: 'rocket-wheelchair',
    icon: '🚀',
    category: 'meme',
    accentColor: '#fb923c',
    speedMultiplier: 1.34,
    autoFloat: true,
    autoTakeoffAltitude: 1.35,
    flightBobAmp: 0.14,
    flightBobFreq: 7.5,
    flightTiltBase: 0.24,
    flightTiltOsc: 0.07,
    trailIntervalMs: 110,
  },
  {
    id: 'ufo-abduct',
    icon: '🛸',
    category: 'flight',
    accentColor: '#4ade80',
    speedMultiplier: 1.22,
    autoFloat: true,
    autoTakeoffAltitude: 1.65,
    flightBobAmp: 0.24,
    flightBobFreq: 2.1,
    flightTiltBase: 0.0,
    flightTiltOsc: 0.11,
    trailIntervalMs: 170,
  },
  {
    id: 'plastic-chair',
    icon: '🪑',
    category: 'meme',
    accentColor: '#60a5fa',
    speedMultiplier: 1.2,
    autoFloat: true,
    autoTakeoffAltitude: 1.3,
    flightBobAmp: 0.07,
    flightBobFreq: 2.0,
    flightTiltBase: 0.0,
    flightTiltOsc: 0.015,
    trailIntervalMs: 160,
  },
  {
    id: 'flying-slipper',
    icon: '🩴',
    category: 'meme',
    accentColor: '#facc15',
    speedMultiplier: 1.28,
    autoFloat: true,
    autoTakeoffAltitude: 1.35,
    flightBobAmp: 0.15,
    flightBobFreq: 5.0,
    flightTiltBase: -0.18,
    flightTiltOsc: 0.14,
    trailIntervalMs: 135,
  },
  {
    id: 'toilet-jet',
    icon: '🚽',
    category: 'meme',
    accentColor: '#22d3ee',
    speedMultiplier: 1.25,
    autoFloat: true,
    autoTakeoffAltitude: 1.45,
    flightBobAmp: 0.2,
    flightBobFreq: 6.5,
    flightTiltBase: 0.06,
    flightTiltOsc: 0.09,
    trailIntervalMs: 120,
  },
  {
    id: 'shopping-cart',
    icon: '🛒',
    category: 'meme',
    accentColor: '#f43f5e',
    speedMultiplier: 1.26,
    autoFloat: false,
    autoTakeoffAltitude: 0,
    flightBobAmp: 0.09,
    flightBobFreq: 9.0,
    flightTiltBase: -0.12,
    flightTiltOsc: 0.11,
    trailIntervalMs: 140,
  },
  {
    id: 'rainbow-nyan',
    icon: '🌈',
    category: 'flight',
    accentColor: '#ec4899',
    speedMultiplier: 1.29,
    autoFloat: true,
    autoTakeoffAltitude: 1.45,
    flightBobAmp: 0.19,
    flightBobFreq: 5.4,
    flightTiltBase: -0.15,
    flightTiltOsc: 0.08,
    trailIntervalMs: 110,
  },
] as const;

const MOUNT_MAP = new Map<LocomotionMode, LocomotionMountSpec>(
  LOCOMOTION_MOUNTS.map((m) => [m.id, m])
);

export function getLocomotionMountSpec(mode: LocomotionMode): LocomotionMountSpec {
  return MOUNT_MAP.get(mode) ?? LOCOMOTION_MOUNTS[0];
}
