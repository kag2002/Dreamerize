export type SunflowerQualityTier = 'low' | 'medium' | 'high';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface SunflowerPointOfInterest {
  id: string;
  index: number;
  name: string;
  shortName: string;
  subtitle: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov?: number;
}

export interface SunflowerSceneConfig {
  /** 0.0 = Morning, 0.38 = Golden Hour (Reference Style), 0.68 = Sunset, 0.96 = Starry Twilight */
  timeOfDay: number;
  /** 0.0 to 2.0 wind intensity multiplier */
  windStrength: number;
  /** 0.0 to 1.5 painterly brushstroke normal/contour/color emphasis */
  impastoIntensity: number;
  /** Dynamically scales instanced sunflowers, wheat/grass, and wildflowers */
  qualityTier: SunflowerQualityTier;
}

export interface QualityPresetCounts {
  sunflowers: number;
  grassTufts: number; // each tuft has 5 blades
  wildflowers: number;
  pollenCount: number;
}

export const SUNFLOWER_QUALITY_PRESETS: Record<SunflowerQualityTier, QualityPresetCounts> = {
  low: {
    sunflowers: 6000,
    grassTufts: 5000, // 25,000 blades
    wildflowers: 900,
    pollenCount: 450,
  },
  medium: {
    sunflowers: 8500,
    grassTufts: 6200, // 31,000 blades
    wildflowers: 1400,
    pollenCount: 700,
  },
  high: {
    sunflowers: 11500,
    grassTufts: 7600, // 38,000 blades
    wildflowers: 2000,
    pollenCount: 1000,
  },
};

