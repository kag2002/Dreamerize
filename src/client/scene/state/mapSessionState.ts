import * as THREE from 'three';
import { normalizeBuiltInSlug } from '../framework/SpaceCatalog';
import type { AtmosphereWeather } from '../SpaceEngine';

export type PersistedAtmosphereWeather = AtmosphereWeather;

export interface PersistedMapState {
  slug: string;
  position?: [number, number, number];
  yaw?: number;
  pitch?: number;
  elevationOffset?: number;
  atmosphereTime?: number;
  atmosphereWeather?: PersistedAtmosphereWeather;
  updatedAt: number;
}

export const MAP_SESSION_STORAGE_KEY = 'dreamerize.mapSession.v1';
const MAX_STATE_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const VALID_WEATHERS = new Set<PersistedAtmosphereWeather>(['clear', 'mist', 'rain', 'fireflies']);
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,127}$/i;

export function normalizeMapSessionSlug(rawSlug: string): string {
  const trimmed = rawSlug.trim();
  if (!trimmed) return '';
  return normalizeBuiltInSlug(trimmed).toLowerCase();
}

function getStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readPersistedMapState(storage?: Storage | null, nowMs: number = Date.now()): PersistedMapState | null {
  const store = getStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(MAP_SESSION_STORAGE_KEY);
    if (!raw || raw.length > 4096) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedMapState> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.slug !== 'string' || !SAFE_SLUG_RE.test(parsed.slug.trim())) return null;

    const updatedAt = typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : 0;
    if (updatedAt <= 0 || nowMs - updatedAt > MAX_STATE_AGE_MS) return null;

    const slug = normalizeMapSessionSlug(parsed.slug);
    if (!slug) return null;

    const result: PersistedMapState = { slug, updatedAt };

    if (
      Array.isArray(parsed.position) &&
      parsed.position.length === 3 &&
      parsed.position.every((n) => typeof n === 'number' && Number.isFinite(n))
    ) {
      result.position = [parsed.position[0], parsed.position[1], parsed.position[2]];
    }
    if (typeof parsed.yaw === 'number' && Number.isFinite(parsed.yaw)) {
      result.yaw = parsed.yaw;
    }
    if (typeof parsed.pitch === 'number' && Number.isFinite(parsed.pitch)) {
      result.pitch = Math.max(-1.45, Math.min(1.45, parsed.pitch));
    }
    if (typeof parsed.elevationOffset === 'number' && Number.isFinite(parsed.elevationOffset)) {
      result.elevationOffset = Math.max(-25, Math.min(250, parsed.elevationOffset));
    }
    if (
      typeof parsed.atmosphereTime === 'number' &&
      Number.isFinite(parsed.atmosphereTime) &&
      parsed.atmosphereTime >= 0 &&
      parsed.atmosphereTime <= 24
    ) {
      result.atmosphereTime = parsed.atmosphereTime;
    }
    if (
      typeof parsed.atmosphereWeather === 'string' &&
      VALID_WEATHERS.has(parsed.atmosphereWeather as PersistedAtmosphereWeather)
    ) {
      result.atmosphereWeather = parsed.atmosphereWeather as PersistedAtmosphereWeather;
    }

    return result;
  } catch {
    return null;
  }
}

export function writePersistedMapState(state: PersistedMapState, storage?: Storage | null): boolean {
  const store = getStorage(storage);
  if (!store) return false;

  const slug = normalizeMapSessionSlug(state.slug);
  if (!slug || !SAFE_SLUG_RE.test(slug)) return false;

  const payload: PersistedMapState = {
    slug,
    updatedAt: Number.isFinite(state.updatedAt) ? state.updatedAt : Date.now(),
  };

  if (
    state.position &&
    state.position.length === 3 &&
    state.position.every((n) => Number.isFinite(n))
  ) {
    payload.position = [
      Math.round(state.position[0] * 1000) / 1000,
      Math.round(state.position[1] * 1000) / 1000,
      Math.round(state.position[2] * 1000) / 1000,
    ];
  }
  if (typeof state.yaw === 'number' && Number.isFinite(state.yaw)) {
    payload.yaw = Math.round(state.yaw * 10000) / 10000;
  }
  if (typeof state.pitch === 'number' && Number.isFinite(state.pitch)) {
    payload.pitch = Math.round(Math.max(-1.45, Math.min(1.45, state.pitch)) * 10000) / 10000;
  }
  if (typeof state.elevationOffset === 'number' && Number.isFinite(state.elevationOffset)) {
    payload.elevationOffset = Math.round(Math.max(-25, Math.min(250, state.elevationOffset)) * 100) / 100;
  }
  if (
    typeof state.atmosphereTime === 'number' &&
    Number.isFinite(state.atmosphereTime) &&
    state.atmosphereTime >= 0 &&
    state.atmosphereTime <= 24
  ) {
    payload.atmosphereTime = Math.round(state.atmosphereTime * 100) / 100;
  }
  if (state.atmosphereWeather && VALID_WEATHERS.has(state.atmosphereWeather)) {
    payload.atmosphereWeather = state.atmosphereWeather;
  }

  try {
    store.setItem(MAP_SESSION_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Determines whether the cinematic map intro should play on initial page mount/load.
 * - Reloading the SAME map (`persisted.slug === targetSlug`) -> returns `false` (skip intro).
 * - First visit (`!persisted`) or opening a DIFFERENT map -> returns `true` (play intro).
 */
export function shouldPlayIntroOnLoad(targetSlug: string, persisted: PersistedMapState | null): boolean {
  const normalizedTarget = normalizeMapSessionSlug(targetSlug);
  if (!normalizedTarget) return false;
  if (!persisted) return true;
  return normalizeMapSessionSlug(persisted.slug) !== normalizedTarget;
}

export function isRestorablePosition(
  pos: [number, number, number],
  center: { x: number; z: number },
  radius: number,
): boolean {
  if (!pos.every((n) => Number.isFinite(n))) return false;
  if (Math.abs(pos[1]) > 2500) return false;
  const maxR = Math.max(20, radius * 1.15);
  const dx = pos[0] - center.x;
  const dz = pos[2] - center.z;
  return dx * dx + dz * dz <= maxR * maxR;
}

export function computeLookAtFromYawPitch(
  position: THREE.Vector3,
  yaw: number,
  pitch: number,
  out: THREE.Vector3 = new THREE.Vector3(),
): THREE.Vector3 {
  const clampedPitch = Math.max(-1.45, Math.min(1.45, pitch));
  const cosP = Math.cos(clampedPitch);
  return out.set(
    position.x - Math.sin(yaw) * cosP * 10,
    position.y + Math.sin(clampedPitch) * 10,
    position.z - Math.cos(yaw) * cosP * 10,
  );
}
