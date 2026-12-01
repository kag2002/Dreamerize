import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { getLocomotionMountSpec, LOCOMOTION_MOUNTS } from '../../src/shared/data/locomotionMounts';
import { ROOM_DICTIONARY } from '../../src/shared/i18n/roomI18n';
import { ACCESSORY_OPTIONS, type SpiritPlayerState } from '../../src/shared/types/multiplayer';
import { LruCache } from '../../src/client/scene/avatars/lruCache';
import { PixelAvatarEntity } from '../../src/client/scene/avatars/PixelAvatarEntity';
import {
  createCharacterPreviewDataUrl,
  createMicroEventTexture,
  createMountPreviewDataUrl,
  createPixelAvatarTexture,
  createPixelEmoteDataUrl,
  createStickerTexture,
  disposeCachedTextures,
  getStickerImageUrl,
  getSpriteCacheStats,
  isPixelTextureDisposed,
} from '../../src/client/scene/avatars/PixelSpriteBakery';
import { emitMountEquipBurst, emitMountFlightTrail } from '../../src/client/scene/avatars/packs/mountVfxPack';
import type { VfxEmitterApi } from '../../src/client/scene/avatars/vfxTypes';
import { ProximityAudioEngine } from '../../src/client/audio/ProximityAudioEngine';
import {
  DEFAULT_PINNED_WHEEL,
  DISCOVERY_PREFS_STORAGE_KEY,
  loadDiscoveryPrefs,
  matchesDiscoveryQuery,
  pinToWheelPref,
  recordRecentPref,
  reorderPinnedWheelPref,
  toggleFavoritePref,
  unpinFromWheelPref,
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

    // Supports pinning VFX and mobile-app drag-reorder / unpin cleanly
    prefs = pinToWheelPref(prefs, { kind: 'vfx', id: 'pedro_disco_spin' }, 2);
    expect(prefs.pinnedWheel).toHaveLength(8);
    expect(prefs.pinnedWheel[2]).toEqual({ kind: 'vfx', id: 'pedro_disco_spin' });

    prefs = reorderPinnedWheelPref(prefs, 2, 0);
    expect(prefs.pinnedWheel[0]).toEqual({ kind: 'vfx', id: 'pedro_disco_spin' });

    prefs = unpinFromWheelPref(prefs, 0);
    expect(prefs.pinnedWheel).toHaveLength(8);
    expect(prefs.pinnedWheel[0]).not.toEqual({ kind: 'vfx', id: 'pedro_disco_spin' });
  });

  it('exposes tuned LRU capacities and guards Silent/Muted audio safely in headless mode', () => {
    const stats = getSpriteCacheStats();
    expect(stats.avatarCapacity).toBeGreaterThanOrEqual(640);
    expect(stats.previewCapacity).toBeGreaterThanOrEqual(512);
    expect(stats.emoteCapacity).toBeGreaterThanOrEqual(256);

    const audio = new ProximityAudioEngine();
    audio.setSilentMode(true);
    expect(audio.isSilentMode()).toBe(true);
    expect(() => audio.playUiHover()).not.toThrow();
    expect(() => audio.playUiSelect()).not.toThrow();
    expect(() => audio.playInteractionSfx('eureka-idea', 1)).not.toThrow();
    expect(() => audio.playInteractionSfx('ghost-boo', 1)).not.toThrow();
    for (const mode of ACCESSORY_OPTIONS.locomotion) {
      expect(() => audio.playMountSfx(mode, 1)).not.toThrow();
    }
    audio.dispose();
  });

  it('registers all 12 mounts with EN/VI i18n, bilingual search & zero-GC flight VFX', () => {
    expect(LOCOMOTION_MOUNTS).toHaveLength(12);
    expect(LOCOMOTION_MOUNTS.map((m) => m.id)).toEqual([...ACCESSORY_OPTIONS.locomotion]);

    for (const spec of LOCOMOTION_MOUNTS) {
      expect(getLocomotionMountSpec(spec.id)).toEqual(spec);
      expect(ROOM_DICTIONARY.en.mounts[spec.id].name.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.en.mounts[spec.id].desc.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.mounts[spec.id].name.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.mounts[spec.id].desc.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.en.options.locomotion[spec.id].length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.options.locomotion[spec.id].length).toBeGreaterThan(0);
    }

    expect(
      matchesDiscoveryQuery(
        'superman',
        'superman',
        ROOM_DICTIONARY.en.mounts.superman.name,
        ROOM_DICTIONARY.vi.mounts.superman.name
      )
    ).toBe(true);
    expect(
      matchesDiscoveryQuery(
        'xe lan ten lua',
        'rocket-wheelchair',
        ROOM_DICTIONARY.vi.mounts['rocket-wheelchair'].name
      )
    ).toBe(true);
    expect(
      matchesDiscoveryQuery(
        'dep to ong',
        'flying-slipper',
        ROOM_DICTIONARY.vi.mounts['flying-slipper'].name
      )
    ).toBe(true);
    expect(
      matchesDiscoveryQuery(
        'ghe nhua',
        'plastic-chair',
        ROOM_DICTIONARY.vi.mounts['plastic-chair'].name
      )
    ).toBe(true);
    expect(
      matchesDiscoveryQuery(
        'bon cau',
        'toilet-jet',
        ROOM_DICTIONARY.vi.mounts['toilet-jet'].name
      )
    ).toBe(true);

    let particlesSpawned = 0;
    let ringsSpawned = 0;
    const mockApi: VfxEmitterApi = {
      spawnParticleFlat: (x, y, z, vx, vy, vz) => {
        expect(Number.isFinite(x + y + z + vx + vy + vz)).toBe(true);
        particlesSpawned++;
      },
      spawnRingFlat: (x, y, z) => {
        expect(Number.isFinite(x + y + z)).toBe(true);
        ringsSpawned++;
      },
    };

    for (const mode of ACCESSORY_OPTIONS.locomotion) {
      emitMountFlightTrail(mode, 1, 2, 3, 1, true, mockApi);
      emitMountEquipBurst(mode, 1, 2, 3, 0, -1, mockApi);
    }
    expect(particlesSpawned).toBeGreaterThanOrEqual(12 * 12);
    expect(ringsSpawned).toBeGreaterThanOrEqual(12);
  });

  it('provides 10 viral meme sticker assets on disk with EN/VI labels and textures', () => {
    expect(ACCESSORY_OPTIONS.stickers).toHaveLength(10);

    for (const id of ACCESSORY_OPTIONS.stickers) {
      expect(ROOM_DICTIONARY.en.options.stickers[id].length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.options.stickers[id].length).toBeGreaterThan(0);

      const relUrl = getStickerImageUrl(id);
      const assetPath = path.resolve(process.cwd(), 'public', relUrl.replace(/^\//, ''));
      expect(fs.existsSync(assetPath)).toBe(true);

      const tex = createStickerTexture(id);
      expect(tex).toBeDefined();
      tex.dispose();
    }
  });

  it('tracks disposed textures on disposeCachedTextures and self-heals PixelAvatarEntity scene/ground state', () => {
    const tex = createPixelAvatarTexture({ characterId: 'pepe-sadge', frame: 'idle0' });
    expect(isPixelTextureDisposed(tex)).toBe(false);
    expect(isPixelTextureDisposed(null)).toBe(true);
    disposeCachedTextures();
    tex.dispose();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 200);
    camera.position.set(0, 5, 10);

    const remoteState: SpiritPlayerState = {
      id: 'remote-1',
      name: 'Remote',
      role: 'member',
      characterId: 'meo-huh',
      pos: [4, -5, 2],
      vel: [0, 0],
      facing: -1,
      animState: 'idle',
      locomotion: 'walk',
      accessories: { hat: 'none', glasses: 'none', held: 'none' },
      activeChat: null,
      activeEmote: null,
      activeInteraction: null,
      pendingContagion: null,
      combinedForm: null,
      powerUp: null,
      actionUntil: 0,
      boopCooldownUntil: 0,
      lastMoveAt: 0,
    };

    const entity = new PixelAvatarEntity(scene, remoteState, false, false);
    const root = scene.getObjectByName('PixelAvatar_remote-1');
    expect(root).toBeDefined();

    // Simulate external scene detachment (e.g. map transition race) and update
    if (root) scene.remove(root);
    expect(scene.getObjectByName('PixelAvatar_remote-1')).toBeUndefined();

    // Underground Y (-5) must clamp up to terrain groundHeight (10)
    entity.update(0.016, 1.0, camera, () => 10, performance.now());
    expect(scene.getObjectByName('PixelAvatar_remote-1')).toBe(root);
    expect(entity.getPosition().y).toBeGreaterThanOrEqual(10);

    entity.dispose();
  });

  it('plays responsive audio cleanly without throwing across all 58 VFX & 50 interactions in Node/muted mode', () => {
    const audio = new ProximityAudioEngine();
    for (const vfx of ACCESSORY_OPTIONS.vfx) {
      audio.playVfxSfx(vfx, 1);
    }
    for (const inter of ACCESSORY_OPTIONS.interactions) {
      audio.playInteractionSfx(inter, 0.8);
    }
    audio.setMuted(true);
    audio.playUiHover();
    audio.playUiSelect();
    audio.dispose();
  });

  it('deduplicates corrupted duplicate pinnedWheel entries and backfills 8 distinct slots', () => {
    const payload = JSON.stringify({
      favorites: [],
      recent: [],
      pinnedWheel: [
        { kind: 'emote', id: 'laugh' },
        { kind: 'emote', id: 'laugh' },
        { kind: 'vfx', id: 'pedro_disco_spin' },
        { kind: 'vfx', id: 'pedro_disco_spin' },
      ],
    });
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => (key === DISCOVERY_PREFS_STORAGE_KEY ? payload : null),
      },
    });
    try {
      const loaded = loadDiscoveryPrefs();
      expect(loaded.pinnedWheel).toHaveLength(8);
      const uniqueKeys = new Set(loaded.pinnedWheel.map((s) => `${s.kind}:${s.id}`));
      expect(uniqueKeys.size).toBe(8);
      expect(loaded.pinnedWheel[0]).toEqual({ kind: 'emote', id: 'laugh' });
      expect(loaded.pinnedWheel[1]).toEqual({ kind: 'vfx', id: 'pedro_disco_spin' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reuses scratch canvases for preview/emote URLs and guards disposed sticker/micro textures', () => {
    disposeCachedTextures();
    let createdCanvases = 0;
    const mockCtx = {
      imageSmoothingEnabled: true,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      clearRect: () => {},
      fillRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      closePath: () => {},
      fill: () => {},
      stroke: () => {},
      fillText: () => {},
      save: () => {},
      restore: () => {},
      clip: () => {},
      drawImage: () => {},
    };

    vi.stubGlobal('document', {
      createElement: (tag: string) => {
        if (tag !== 'canvas') return {};
        createdCanvases += 1;
        return {
          width: 0,
          height: 0,
          getContext: () => mockCtx,
          toDataURL: () => `data:image/png;base64,canvas-${createdCanvases}`,
        };
      },
    });

    try {
      // 3 distinct character previews + 2 mount previews reuse a single 192x192 scratch canvas
      createCharacterPreviewDataUrl('pepe-sadge', false, 0);
      createCharacterPreviewDataUrl('doge-classic', true, 1);
      createCharacterPreviewDataUrl('capybara-chill', false, 0);
      createMountPreviewDataUrl('pepe-sadge', 'cloud', 0);
      createMountPreviewDataUrl('doge-classic', 'toilet-jet', 1);
      expect(createdCanvases).toBe(1);

      // 3 distinct emote previews reuse a single 96x96 scratch canvas
      createPixelEmoteDataUrl('laugh', 0);
      createPixelEmoteDataUrl('boba', 1);
      createPixelEmoteDataUrl('bonk', 0);
      expect(createdCanvases).toBe(2);

      // Sticker & micro-event textures cache cleanly and re-bake fresh textures after disposal
      const s1 = createStickerTexture('bonk');
      expect(createStickerTexture('bonk')).toBe(s1);
      expect(isPixelTextureDisposed(s1)).toBe(false);

      const m1 = createMicroEventTexture('tangerine', 0);
      expect(createMicroEventTexture('tangerine', 0)).toBe(m1);
      expect(isPixelTextureDisposed(m1)).toBe(false);

      disposeCachedTextures();
      expect(isPixelTextureDisposed(s1)).toBe(true);
      expect(isPixelTextureDisposed(m1)).toBe(true);

      const s2 = createStickerTexture('bonk');
      const m2 = createMicroEventTexture('tangerine', 0);
      expect(s2).not.toBe(s1);
      expect(m2).not.toBe(m1);
      expect(isPixelTextureDisposed(s2)).toBe(false);
      expect(isPixelTextureDisposed(m2)).toBe(false);
    } finally {
      disposeCachedTextures();
      vi.unstubAllGlobals();
    }
  });
});
