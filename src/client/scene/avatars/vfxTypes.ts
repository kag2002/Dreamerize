export type ParticleGlyph =
  | 'pixel'
  | 'star'
  | 'question'
  | 'note'
  | 'coin'
  | 'flame'
  | 'petal'
  | 'drop'
  | 'slash'
  | 'heart'
  | 'bubble'
  | 'spark';

export interface VfxParticleParams {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: number;
  glyph?: ParticleGlyph;
  gravity?: number;
  drag?: number;
  ttl?: number;
  startScale?: number;
  endScale?: number;
  spin?: number;
  billboard?: boolean;
}

export interface VfxRingParams {
  x: number;
  y: number;
  z: number;
  color: number;
  ttl?: number;
  startRadius?: number;
  endRadius?: number;
  baseOpacity?: number;
}

/**
 * Decoupled emitter API backed by pre-allocated pools in PixelVfxSystem.
 * Packs can call spawnParticleFlat / spawnRingFlat for strictly zero heap allocation.
 */
export interface VfxEmitterApi {
  spawnParticleFlat(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    glyph: ParticleGlyph,
    gravity: number,
    drag: number,
    ttl: number,
    startScale: number,
    endScale: number,
    spin: number,
    billboard: boolean
  ): void;
  spawnRingFlat(
    x: number,
    y: number,
    z: number,
    color: number,
    ttl: number,
    startRadius: number,
    endRadius: number,
    baseOpacity: number
  ): void;
}
