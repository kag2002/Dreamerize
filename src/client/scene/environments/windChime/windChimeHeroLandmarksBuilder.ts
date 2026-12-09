import * as THREE from 'three';
import type {
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
  WindChimeHeroLandmarksResult,
} from './windChimeBuilderTypes';
import {
  createForegroundLotusFlowerParts,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createSculptedRockGeometry,
} from '../vietnam/vietnamGeometryHelpers';
import {
  KoiSwimPivot,
  HeroMaterials,
  createInscribedSteleTexture,
  createNaturalMossyGraniteTexture,
  createMossyEarthTexture,
  applyBacklitSubsurface,
  createHeroMaterials,
  createTaperedBarkTubeGeometry,
  appendToroLanternParts,
  appendCarvedGranitePillarParts
} from './heroLandmarks/helpers';
import {
  buildInscribedStele,
  buildTsukubaiWithShishiOdoshi,
  buildMonumentalHeroSakuraIsland
} from './heroLandmarks/sakuraIslandAndStele';
import {
  buildTaikoBashiVermilionBridge,
  buildFushimiInariToriiTunnel,
  buildPagodaArchitecturalEnrichment
} from './heroLandmarks/bridgesAndTorii';
import {
  buildCentralPondLifeAndWaterfall
} from './heroLandmarks/pondAndWaterfall';
import {
  buildJizoAndWagasaTeaSeating,
  buildTempleBellTowerShoro,
  buildKomainuGuardianPillars,
  getInnerRingCanalRadius,
  buildFloatingWaterTeaPavilionsUkimido,
  buildEmaWishArbors,
  buildBambooStreamTeaHouse
} from './heroLandmarks/shrinesAndTeaHouses';



/**
 * Freezes local transform updates on static landmark meshes while leaving animated
 * chime, bell, Koi, and Shishi-odoshi pivots dynamic.
 */
function freezeStaticTransforms(
  root: THREE.Object3D,
  animatedPivots: HeroAnimatedPivot[],
  koiPivots: KoiSwimPivot[],
  shishiPivots: THREE.Object3D[],
): void {
  const animatedSet = new Set<THREE.Object3D>();
  for (const entry of animatedPivots) {
    entry.pivot.traverse((child) => animatedSet.add(child));
  }
  for (const koi of koiPivots) {
    koi.pivot.traverse((child) => animatedSet.add(child));
  }
  for (const sp of shishiPivots) {
    sp.traverse((child) => animatedSet.add(child));
  }
  root.traverse((obj) => {
    if (animatedSet.has(obj)) return;
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
}


/**
 * Builds all grounded hero & architectural sanctuary landmarks across the 5 districts.
 * Attaches animation & mood hooks on `group.userData`:
 * - `koiSwimPivots`: KoiSwimPivot[] (24 animated Koi circling Central Pond)
 * - `shishiOdoshiPivots`: THREE.Object3D[] (2 bamboo water rockers)
 * - `emissiveLanternMaterials`: THREE.MeshStandardMaterial[] (lanternGlow, shojiGlow, chochinRedGlow)
 * - `uplightGroup`: THREE.Group (Hero Sakura upward sunset/night spotlight cones)
 * - `heroSakuraWishAnchors`: THREE.Vector3[] (world anchor points for hanging user Tanzaku wishes)
 */
export function buildWindChimeHeroLandmarks(
  ctx: WindChimeBuilderContext,
): WindChimeHeroLandmarksResult {
  const group = new THREE.Group();
  group.name = 'WindChimeHeroLandmarks';
  const heroAnimatedPivots: HeroAnimatedPivot[] = [];
  const koiSwimPivots: KoiSwimPivot[] = [];
  const shishiPivots: THREE.Object3D[] = [];
  const wishAnchors: THREE.Vector3[] = [];

  const mats = createHeroMaterials(ctx);

  const { group: heroSakuraGroup, uplightGroup } = buildMonumentalHeroSakuraIsland(
    ctx,
    mats,
    heroAnimatedPivots,
    shishiPivots,
    wishAnchors,
  );
  group.add(heroSakuraGroup);
  group.add(buildTaikoBashiVermilionBridge(ctx, mats));
  group.add(buildFushimiInariToriiTunnel(ctx, mats));
  group.add(buildPagodaArchitecturalEnrichment(ctx, mats));
  group.add(buildCentralPondLifeAndWaterfall(ctx, mats, koiSwimPivots, shishiPivots));
  group.add(buildJizoAndWagasaTeaSeating(ctx, mats));
  group.add(buildTempleBellTowerShoro(ctx, mats, heroAnimatedPivots));
  group.add(buildKomainuGuardianPillars(ctx, mats));
  group.add(buildFloatingWaterTeaPavilionsUkimido(ctx, mats, heroAnimatedPivots));
  group.add(buildEmaWishArbors(ctx, mats, heroAnimatedPivots, wishAnchors));
  group.add(buildBambooStreamTeaHouse(ctx, mats, heroAnimatedPivots));

  group.userData.koiSwimPivots = koiSwimPivots;
  group.userData.shishiOdoshiPivots = shishiPivots;
  group.userData.emissiveLanternMaterials = [
    mats.lanternGlow,
    mats.shojiGlow,
    mats.chochinRedGlow,
  ];
  group.userData.uplightGroup = uplightGroup;
  group.userData.heroSakuraWishAnchors = wishAnchors;

  freezeStaticTransforms(group, heroAnimatedPivots, koiSwimPivots, shishiPivots);

  return { group, heroAnimatedPivots };
}
