import { noise2D, lerp } from '../../framework/math';

export function fbm2D(
  x: number,
  y: number,
  octaves = 4,
  seed = 1337,
  lacunarity = 2.0,
  gain = 0.5,
): number {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxAmplitude = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2D(x * frequency, y * frequency, seed + i * 97) * amplitude;
    maxAmplitude += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }
  return maxAmplitude > 0 ? sum / maxAmplitude : 0;
}

export { lerp };

export type Vec3Tuple = [number, number, number];

export interface SpawnPoint {
  position: Vec3Tuple;
  lookAt: Vec3Tuple;
}

export interface WorldViewpoint {
  id: string;
  label: string;
  labelVi?: string;
  position: Vec3Tuple;
  lookAt: Vec3Tuple;
}

export interface InteractiveHeritageItem {
  id: string;
  catalogId: number;
  titleEn: string;
  titleVi: string;
  craftOriginEn: string;
  craftOriginVi: string;
  zoneEn: string;
  zoneVi: string;
  descriptionEn: string;
  descriptionVi: string;
  imageSrc: string;
  position: Vec3Tuple;
}

export interface WorldLookDevSettings {
  iridescenceIntensity: number;
  goldLeafBrightness: number;
  fogDensity: number;
  clearcoatGloss: number;
  bloomStrength: number;
}

export interface CatalogAuditEntry {
  id: number;
  title: string;
  craftType: string;
  originStyle: string;
  worldRole: string;
  zoneId: string;
  zoneLabelEn: string;
  zoneLabelVi: string;
  sceneObjectName: string;
  worldPosition: Vec3Tuple;
  viewDistance: number;
  imageSrc?: string;
  category?: 'bespoke-artwork' | 'whole-architecture';
}