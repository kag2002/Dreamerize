import type { SpaceConfig } from '../../../shared/types/space';
import type { ISpace } from '../ISpace';
import { BUILT_IN_SPACE_META } from './SpaceCatalogMeta';
import type { WorldCatalogEntry } from './types';

const SCENE_LOADERS: Record<string, () => Promise<ISpace>> = {
  'starry-night': async () => {
    const { StarryNightScene } = await import('../environments/starryNight/StarryNightScene');
    return new StarryNightScene();
  },
  'cosmic-blackhole': async () => {
    const { CosmicBlackHoleScene } = await import('../environments/cosmic-upgrade/CosmicBlackHoleScene');
    return new CosmicBlackHoleScene();
  },
  'misty-forest': async () => {
    const { MistyForestScene } = await import('../environments/mistyForest/MistyForestScene');
    return new MistyForestScene();
  },
  'paradise-sanctuary': async () => {
    const { ParadiseScene } = await import('../environments/paradise/ParadiseScene');
    return new ParadiseScene();
  },
  'ghibli-valley': async () => {
    const { GhibliValleyScene } = await import('../environments/ghibliValley/GhibliValleyScene');
    return new GhibliValleyScene();
  },
  'vietnam-heritage': async () => {
    const { VietnamHeritageScene } = await import('../environments/vietnam/VietnamHeritageScene');
    // Enable proximity zone streaming in live runtime so the 14 outer macro zones stream on demand!
    return new VietnamHeritageScene({ streamingMode: 'proximity' });
  },
  'lantern-night': async () => {
    const { LanternNightScene } = await import('../environments/lanternNight/LanternNightScene');
    return new LanternNightScene();
  },
  'wind-chime-sanctuary': async () => {
    const { WindChimeSanctuaryScene } = await import('../environments/windChime/WindChimeSanctuaryScene');
    return new WindChimeSanctuaryScene();
  },
  'infinity-castle': async () => {
    const { InfinityCastleScene } = await import('../environments/infinityCastle/InfinityCastleScene');
    return new InfinityCastleScene();
  },
  'van-gogh-sunflower': async () => {
    const { VanGoghSunflowerScene } = await import('../environments/vanGoghSunflower/VanGoghSunflowerScene');
    return new VanGoghSunflowerScene();
  },
  'ink-wash-sanctuary': async () => {
    const { InkWashSanctuaryScene } = await import('../environments/inkWash/InkWashSanctuaryScene');
    return new InkWashSanctuaryScene();
  },
  'kaleidoscope-sanctuary': async () => {
    const { KaleidoscopeSanctuaryScene } = await import(
      '../environments/kaleidoscope/KaleidoscopeSanctuaryScene'
    );
    return new KaleidoscopeSanctuaryScene();
  },
  'celestial-piano-sanctuary': async () => {
    const { CelestialPianoSanctuaryScene } = await import(
      '../environments/celestialPiano/CelestialPianoSanctuaryScene'
    );
    return new CelestialPianoSanctuaryScene();
  },
  'infinity-sea': async () => {
    const { InfinitySeaScene } = await import('../environments/infinitySea/InfinitySeaScene');
    return new InfinitySeaScene();
  },
  'ceramic-world': async () => {
    const { CeramicWorldScene } = await import('../environments/ceramicWorld/CeramicWorldScene');
    return new CeramicWorldScene();
  },
  'mother-of-pearl-world': async () => {
    const { MotherOfPearlWorldScene } = await import(
      '../environments/motherOfPearlWorld/MotherOfPearlWorldScene'
    );
    return new MotherOfPearlWorldScene();
  },
  'dong-ho-world': async () => {
    const { DongHoWorldScene } = await import('../environments/dongHoWorld/DongHoWorldScene');
    return new DongHoWorldScene();
  }
};

const BUILT_IN_SPACE_LIST: WorldCatalogEntry[] = BUILT_IN_SPACE_META.map((meta) => ({
  ...meta,
  loadFactory:
    SCENE_LOADERS[meta.slug] ??
    (async () => {
      const { StarryNightScene } = await import('../environments/starryNight/StarryNightScene');
      return new StarryNightScene();
    })
}));

let cachedKnownSlugs: Set<string> | null = null;

/**
 * Registers or overrides a built-in world definition in the global SpaceCatalog so future maps
 * automatically appear in SpaceEngine routing, SpaceViewer tabs/metadata, and the gallery.
 */
export function registerBuiltInSpace(entry: WorldCatalogEntry): void {
  const idx = BUILT_IN_SPACE_LIST.findIndex((e) => e.slug === entry.slug);
  if (idx >= 0) {
    BUILT_IN_SPACE_LIST[idx] = entry;
  } else {
    BUILT_IN_SPACE_LIST.push(entry);
  }
  cachedKnownSlugs = null;
}

export function unregisterBuiltInSpace(slug: string): boolean {
  const idx = BUILT_IN_SPACE_LIST.findIndex((e) => e.slug === slug);
  if (idx >= 0) {
    BUILT_IN_SPACE_LIST.splice(idx, 1);
    cachedKnownSlugs = null;
    return true;
  }
  return false;
}

export function getBuiltInSpaces(): readonly WorldCatalogEntry[] {
  return BUILT_IN_SPACE_LIST;
}

export function getKnownBuiltInSlugs(): Set<string> {
  if (!cachedKnownSlugs) {
    const set = new Set<string>();
    for (const entry of BUILT_IN_SPACE_LIST) {
      set.add(entry.slug);
      for (const a of entry.aliases) {
        set.add(a);
      }
    }
    cachedKnownSlugs = set;
  }
  return new Set(cachedKnownSlugs);
}

export function findBuiltInSpace(rawSlug: string): WorldCatalogEntry | undefined {
  const s = (rawSlug || '').trim().toLowerCase();
  if (!s) return undefined;

  for (const entry of BUILT_IN_SPACE_LIST) {
    if (entry.slug === s || entry.aliases.includes(s)) {
      return entry;
    }
  }

  for (const entry of BUILT_IN_SPACE_LIST) {
    if (entry.keywordMatches?.some((kw) => s.includes(kw))) {
      return entry;
    }
  }

  return undefined;
}

export function isKnownBuiltInSlug(rawSlug: string): boolean {
  const s = (rawSlug || '').trim().toLowerCase();
  if (!cachedKnownSlugs) getKnownBuiltInSlugs();
  return cachedKnownSlugs!.has(s);
}

export function normalizeBuiltInSlug(rawSlug: string): string {
  const s = (rawSlug || '').trim().toLowerCase();
  const exact = BUILT_IN_SPACE_LIST.find((e) => e.slug === s || e.aliases.includes(s));
  if (exact) return exact.slug;
  return s || 'starry-night';
}

export function createBuiltInSpaceSyncIfFast(slug: string, config?: SpaceConfig): ISpace | null {
  if (
    config?.assetFormat === 'splat' ||
    config?.assetFormat === 'ply' ||
    config?.assetFormat === 'glb' ||
    config?.sky?.type === 'custom_asset'
  ) {
    return null;
  }

  const normalizedSlug = (slug || '').trim().toLowerCase();
  if (
    normalizedSlug.includes('3dgs') ||
    normalizedSlug.includes('splat') ||
    normalizedSlug.includes('ply') ||
    normalizedSlug.includes('glb') ||
    normalizedSlug.includes('custom')
  ) {
    return null;
  }

  const match = findBuiltInSpace(normalizedSlug);
  if (match) {
    return match.syncFactory ? match.syncFactory() : null;
  }

  return null;
}

export async function createBuiltInSpaceBySlug(slug: string): Promise<ISpace> {
  const fast = createBuiltInSpaceSyncIfFast(slug);
  if (fast) return fast;

  const normalizedSlug = (slug || '').trim().toLowerCase();
  if (normalizedSlug.includes('3dgs') || normalizedSlug.includes('splat')) {
    const { GaussianSplatScene } = await import('../loaders/GaussianSplatScene');
    return new GaussianSplatScene({ slug });
  }

  const match = findBuiltInSpace(normalizedSlug);
  if (match) {
    return match.loadFactory();
  }

  const { StarryNightScene } = await import('../environments/starryNight/StarryNightScene');
  return new StarryNightScene();
}
