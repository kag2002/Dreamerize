import { useState, type MutableRefObject } from 'react';
import type { AudioManager } from '../scene/audio/AudioManager';
import type { AtmosphereWeather, SpaceEngine } from '../scene/SpaceEngine';
import type { QualityTier } from '../scene/framework/types';
import { isMobileOrTabletDevice } from '../scene/framework/QualityPreset';
import { telemetryClient } from '../services/telemetryClient';
import {
  getDefaultAtmosphereHour,
  QUALITY_TIER_STORAGE_KEY,
  readStoredQualityTier,
} from '../components/viewer/spaceViewerHelpers';

export interface UseAtmosphereControlsOptions {
  initialSlug: string;
  activeSlug: string;
  audioMgrRef: MutableRefObject<AudioManager | null>;
  engineRef: MutableRefObject<SpaceEngine | null>;
}

export function useAtmosphereControls({
  initialSlug,
  activeSlug,
  audioMgrRef,
  engineRef,
}: UseAtmosphereControlsOptions) {
  const [atmosphereTime, setAtmosphereTime] = useState<number>(() =>
    getDefaultAtmosphereHour(initialSlug)
  );
  const [atmosphereWeather, setAtmosphereWeather] = useState<AtmosphereWeather>('clear');
  const [qualityTier, setQualityTier] = useState<QualityTier>(() => {
    const stored = readStoredQualityTier();
    // Prevent mobile/iOS crash loops if a previous session persisted 'ultra' and got killed by WebKit Jetsam.
    if (stored === 'ultra' && isMobileOrTabletDevice()) {
      try {
        window.localStorage?.setItem(QUALITY_TIER_STORAGE_KEY, 'low');
      } catch {
        // ignore storage errors
      }
      return 'low';
    }
    return stored ?? (isMobileOrTabletDevice() ? 'low' : 'high');
  });

  const handleSelectTimePreset = (hour: number) => {
    audioMgrRef.current?.resume();
    setAtmosphereTime(hour);
    engineRef.current?.setAtmosphereState({ timeOfDay: hour, weather: atmosphereWeather });
    telemetryClient.trackFeatureUse('atmosphere_time', activeSlug, { hour });
  };

  const handleSelectWeatherPreset = (nextWeather: AtmosphereWeather) => {
    audioMgrRef.current?.resume();
    setAtmosphereWeather(nextWeather);
    engineRef.current?.setAtmosphereState({ timeOfDay: atmosphereTime, weather: nextWeather });
    telemetryClient.trackFeatureUse(`weather_${nextWeather}`, activeSlug);
  };

  const handleSelectQualityTier = (tier: QualityTier) => {
    audioMgrRef.current?.resume();
    setQualityTier(tier);
    try {
      // Do not persist 'ultra' on mobile/tablet so a WebKit OOM reload always recovers safely instead of looping.
      if (!(tier === 'ultra' && isMobileOrTabletDevice())) {
        window.localStorage?.setItem(QUALITY_TIER_STORAGE_KEY, tier);
      }
    } catch {
      // ignore storage errors
    }
    engineRef.current?.setQualityTier(tier);
    telemetryClient.trackFeatureUse(`quality_${tier}`, activeSlug);
  };

  return {
    atmosphereTime,
    setAtmosphereTime,
    atmosphereWeather,
    setAtmosphereWeather,
    qualityTier,
    setQualityTier,
    handleSelectTimePreset,
    handleSelectWeatherPreset,
    handleSelectQualityTier,
  };
}
