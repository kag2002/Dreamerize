import { describe, expect, it, vi } from 'vitest';
import { LruCache } from '../../src/client/scene/avatars/lruCache';
import { getSpriteCacheStats } from '../../src/client/scene/avatars/PixelSpriteBakery';
import { ProximityAudioEngine } from '../../src/client/audio/ProximityAudioEngine';
import {
  DEFAULT_PINNED_WHEEL,
  matchesDiscoveryQuery,
  pinToWheelPref,
  recordRecentPref,
  toggleFavoritePref,
  type DiscoveryPrefs,
} from '../../src/client/components/multiplayer/discovery/discoveryPrefs';

describe('LruCache & Discovery Prefs', () => {
  it('evicts least-recently-used entries and calls onEvict', () => {
    const evicted: Array<[string, number]> = [];
    const cache = new LruCache<string, number>(3, (k, v) => evicted.push([k, v]));

    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    // Touch 'a' so 'b' becomes least-recently-used
    expect(cache.get('a')).toBe(1);

    cache.set('d', 4);
    expect(cache.size).toBe(3);
    expect(cache.has('b')).toBe(false);
    expect(cache.has('a')).toBe(true);
    expect(evicted).toEqual([['b', 2]]);

    const onDisposeSpy = vi.fn();
    const cache2 = new LruCache<string, { dispose: () => void }>(2, (_k, val) => val.dispose());
    cache2.set('x', { dispose: onDisposeSpy });
    cache2.set('y', { dispose: vi.fn() });
    cache2.set('z', { dispose: vi.fn() });
    expect(onDisposeSpy).toHaveBeenCalledTimes(1);
  });

  it('matches bilingual EN/VI search queries diacritic-insensitively', () => {
    expect(matchesDiscoveryQuery('tra sua', 'boba', 'Boba Sip', 'Trà Sữa')).toBe(true);
    expect(matchesDiscoveryQuery('thien bay', 'zen-meditate', 'Thiền Bay Bổng')).toBe(true);
    expect(matchesDiscoveryQuery('pepe rain', 'pepe-sadge', 'Sadge Pepe', 'Raincloud Sigh')).toBe(true);
    expect(matchesDiscoveryQuery('nonexistent_xyz', 'pepe-sadge', 'Sadge Pepe')).toBe(false);
  });

  it('toggles favorites, maintains MRU recent list, and pins items to 8-slot wheel', () => {
    let prefs: DiscoveryPrefs = {
      favorites: [],
      recent: [],
      pinnedWheel: DEFAULT_PINNED_WHEEL.map((s) => ({ ...s })),
    };

    prefs = toggleFavoritePref(prefs, 'character', 'pepe-sadge');
    expect(prefs.favorites).toContain('character:pepe-sadge');
    prefs = toggleFavoritePref(prefs, 'character', 'pepe-sadge');
    expect(prefs.favorites).not.toContain('character:pepe-sadge');

    prefs = recordRecentPref(prefs, 'emote', 'boba');
    prefs = recordRecentPref(prefs, 'emote', 'bonk');
    prefs = recordRecentPref(prefs, 'emote', 'boba');
    expect(prefs.recent[0]).toBe('emote:boba');
    expect(prefs.recent).toHaveLength(2);

    prefs = pinToWheelPref(prefs, { kind: 'emote', id: 'boba' });
    expect(prefs.pinnedWheel).toHaveLength(8);
    expect(prefs.pinnedWheel[0]).toEqual({ kind: 'emote', id: 'boba' });
  });

  it('exposes tuned LRU capacities and guards Silent/Muted audio safely in headless mode', () => {
    const stats = getSpriteCacheStats();
    expect(stats.avatarCapacity).toBeGreaterThanOrEqual(256);

    const audio = new ProximityAudioEngine();
    audio.setSilentMode(true);
    expect(audio.isSilentMode()).toBe(true);
    expect(() => audio.playUiHover()).not.toThrow();
    expect(() => audio.playUiSelect()).not.toThrow();
    expect(() => audio.playInteractionSfx('eureka-idea', 1)).not.toThrow();
    expect(() => audio.playInteractionSfx('ghost-boo', 1)).not.toThrow();
    audio.dispose();
  });
});
