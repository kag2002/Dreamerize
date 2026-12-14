import React from 'react';
import * as THREE from 'three';
import { Bug, CloudFog, CloudRain, Moon, Sparkles, Sun, Sunrise, Sunset } from 'lucide-react';
import type { AtmosphereWeather } from '../../scene/SpaceEngine';
import type { QualityTier } from '../../scene/framework/types';
import { normalizeBuiltInSlug } from '../../scene/framework/SpaceCatalog';
import type { SpaceConfig } from '../../../shared/types/space';

export const ATMOSPHERE_TIME_PRESETS: Array<{ id: string; label: string; hour: number }> = [
  { id: 'dawn', label: 'Bình minh 6h', hour: 6 },
  { id: 'day', label: 'Ban ngày 13h', hour: 13 },
  { id: 'sunset', label: 'Hoàng hôn 17.5h', hour: 17.5 },
  { id: 'night', label: 'Đêm 22h', hour: 22 },
];

export const NOCTURNAL_SPACE_SLUGS = new Set([
  'starry-night',
  'lantern-night',
  'cosmic-blackhole',
  'infinity-castle',
  'kaleidoscope-sanctuary',
  'celestial-piano-sanctuary',
  'mother-of-pearl-world',
]);

export function getDefaultAtmosphereHour(slug: string): number {
  const norm = normalizeBuiltInSlug(slug);
  if (NOCTURNAL_SPACE_SLUGS.has(norm)) return 22;
  if (norm === 'wind-chime-sanctuary') return 17.5;
  return 13;
}

export function formatWorldSubtitle(
  spaceSlug: string,
  rawSubtitle: string,
  livePoiCount: number | null
): string {
  const norm = normalizeBuiltInSlug(spaceSlug);
  if (norm === 'vietnam-heritage') {
    if (livePoiCount !== null && livePoiCount > 0) {
      return `${livePoiCount} Địa Danh Bắc · Trung · Nam & Hải Đảo`;
    }
    return 'Hành Trình Di Sản Bắc · Trung · Nam & Hải Đảo';
  }
  return rawSubtitle.replace(/\s*•\s*[^•]*Loop$/i, '').trim();
}

export function renderTimePresetIcon(id: string): React.ReactNode {
  switch (id) {
    case 'dawn':
      return <Sunrise size={14} />;
    case 'day':
      return <Sun size={14} />;
    case 'sunset':
      return <Sunset size={14} />;
    case 'night':
    default:
      return <Moon size={14} />;
  }
}

export function renderWeatherPresetIcon(id: AtmosphereWeather): React.ReactNode {
  switch (id) {
    case 'mist':
      return <CloudFog size={14} />;
    case 'rain':
      return <CloudRain size={14} />;
    case 'fireflies':
      return <Bug size={14} />;
    case 'clear':
    default:
      return <Sparkles size={14} />;
  }
}

export type WindChimeMood = 'day' | 'sunset' | 'night';
export type PhotoFilterMode = 'none' | 'warm' | 'film';

export interface WindChimeInteractiveSpace {
  setAtmosphereMood?: (mood: WindChimeMood) => void;
  getAtmosphereMood?: () => WindChimeMood;
  ringChimeAtScreenPoint?: (ndcX: number, ndcY: number) => { hit: boolean; frequency?: number };
  hangWishTanzaku?: (text: string) => { id: string; position: THREE.Vector3 };
  releasePondLantern?: () => { id: string; position: THREE.Vector3 };
  startIntroFlyIn?: () => void;
  skipIntroFlyIn?: () => void;
  isIntroFlyInActive?: () => boolean;
}

export const ATMOSPHERE_WEATHER_PRESETS: Array<{ id: AtmosphereWeather; label: string }> = [
  { id: 'clear', label: 'Trong xanh' },
  { id: 'mist', label: 'Sương sớm' },
  { id: 'rain', label: 'Mưa nhẹ' },
  { id: 'fireflies', label: 'Đom đóm' },
];

export const QUALITY_TIER_STORAGE_KEY = 'dreamerize_quality_tier';

export const QUALITY_TIER_OPTIONS: Array<{ id: QualityTier; label: string }> = [
  { id: 'low', label: 'Thấp' },
  { id: 'medium', label: 'Trung bình' },
  { id: 'high', label: 'Cao' },
  { id: 'ultra', label: 'Tối đa' },
];

export function readStoredQualityTier(): QualityTier | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage?.getItem(QUALITY_TIER_STORAGE_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high' || raw === 'ultra') {
      return raw;
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

export function parseSpaceConfig(rawConfig: SpaceConfig | string | undefined): SpaceConfig | undefined {
  if (!rawConfig) return undefined;
  if (typeof rawConfig === 'string') {
    try {
      return JSON.parse(rawConfig) as SpaceConfig;
    } catch {
      return undefined;
    }
  }
  return rawConfig;
}
