import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  computeLookAtFromYawPitch,
  isRestorablePosition,
  MAP_SESSION_STORAGE_KEY,
  readPersistedMapState,
  shouldPlayIntroOnLoad,
  writePersistedMapState,
} from '../../src/client/scene/state/mapSessionState';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('mapSessionState — map reload persistence & intro gating', () => {
  it('persists and restores map slug, camera pose, elevation, and atmosphere cleanly', () => {
    const storage = createMemoryStorage();
    const now = 1_750_000_000_000;

    const ok = writePersistedMapState(
      {
        slug: 'infinity-castle',
        position: [12.3456, 4.5, -28.9],
        yaw: 1.23456,
        pitch: -0.25,
        elevationOffset: 6.5,
        atmosphereTime: 21.5,
        atmosphereWeather: 'mist',
        updatedAt: now,
      },
      storage,
    );
    expect(ok).toBe(true);

    const restored = readPersistedMapState(storage, now + 5000);
    expect(restored).not.toBeNull();
    expect(restored?.slug).toBe('infinity-castle');
    expect(restored?.position).toEqual([12.346, 4.5, -28.9]);
    expect(restored?.yaw).toBeCloseTo(1.2346, 4);
    expect(restored?.pitch).toBeCloseTo(-0.25, 4);
    expect(restored?.elevationOffset).toBe(6.5);
    expect(restored?.atmosphereTime).toBe(21.5);
    expect(restored?.atmosphereWeather).toBe('mist');
  });

  it('skips intro when reloading the same map (including legacy aliases) and plays intro when switching maps', () => {
    const storage = createMemoryStorage();
    const now = Date.now();

    // First visit with no persisted state -> play intro
    expect(shouldPlayIntroOnLoad('infinity-castle', null)).toBe(true);

    // Reload same map -> skip intro
    writePersistedMapState({ slug: 'infinity-castle', updatedAt: now }, storage);
    const persisted = readPersistedMapState(storage, now + 1000);
    expect(shouldPlayIntroOnLoad('infinity-castle', persisted)).toBe(false);

    // Switch to a different map -> play intro
    expect(shouldPlayIntroOnLoad('vietnam-heritage', persisted)).toBe(true);

    // Legacy alias resolves to same canonical map -> skip intro
    writePersistedMapState({ slug: 'ghibli-valley', updatedAt: now }, storage);
    const ghibliPersisted = readPersistedMapState(storage, now + 1000);
    expect(shouldPlayIntroOnLoad('breezy-meadow', ghibliPersisted)).toBe(false);
  });

  it('rejects expired, malformed, or out-of-bounds persisted data safely', () => {
    const storage = createMemoryStorage();
    const now = 1_750_000_000_000;

    storage.setItem(MAP_SESSION_STORAGE_KEY, '{not-json');
    expect(readPersistedMapState(storage, now)).toBeNull();

    storage.setItem(
      MAP_SESSION_STORAGE_KEY,
      JSON.stringify({ slug: '../evil', updatedAt: now }),
    );
    expect(readPersistedMapState(storage, now)).toBeNull();

    // Expired (> 7 days old)
    writePersistedMapState({ slug: 'starry-night', updatedAt: now }, storage);
    expect(readPersistedMapState(storage, now + 8 * 24 * 60 * 60 * 1000)).toBeNull();

    // Position bounds validation
    expect(isRestorablePosition([10, 5, -10], { x: 0, z: 0 }, 100)).toBe(true);
    expect(isRestorablePosition([250, 5, 0], { x: 0, z: 0 }, 100)).toBe(false);
    expect(isRestorablePosition([NaN, 5, 0], { x: 0, z: 0 }, 100)).toBe(false);
  });

  it('round-trips yaw/pitch accurately via computeLookAtFromYawPitch', () => {
    const pos = new THREE.Vector3(10, 5, -20);
    const yaw = 0.85;
    const pitch = -0.32;
    const target = computeLookAtFromYawPitch(pos, yaw, pitch);
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    const horiz = Math.hypot(dx, dz);
    expect(Math.atan2(-dx, -dz)).toBeCloseTo(yaw, 5);
    expect(Math.atan2(dy, horiz)).toBeCloseTo(pitch, 5);
  });
});
