import * as THREE from 'three';
import type {
  InspectedArtworkInfo,
  IPointOfInterest,
  ISpace,
  ISpawnPoint,
  IWanderBounds,
  WorldMaterialControl,
} from '../../ISpace';
import type { SpaceConfig } from '../../../../shared/types/space';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import type {
  CatalogAuditEntry,
  InteractiveHeritageItem,
  Vec3Tuple,
  WorldLookDevSettings,
  WorldViewpoint,
} from './mopTypes';
import { ResourceScope } from '../../framework/ResourceScope';
import { mergeStaticMeshesByMaterial } from '../../framework/StaticMeshMerger';
import { SpatialPlacementRegistry } from './mopPlacementRegistry';
import {
  createHeritageCutoutSystem,
  type HeritageCutoutSystem,
} from './cutoutCreatures';
import { VERIFIED_HERITAGE_CATALOG, type ZoneId } from './inlayCatalog100';
import {
  createSanctuaryTerrainMesh,
  getWalkableGroundHeight,
} from './inlayTerrain';
import {
  LOOKDEV_DEFAULT_CONFIG,
  createInlayMaterialSuite,
  type InlayMaterialSuite,
  type LookDevSettings,
} from './lacquerPearlMaterials';
import {
  createNightLanternPMREM,
  setupCinematicLightingAndFog,
} from './lighting/AtmosphereSetup';
import {
  createNightSkyAndMoon,
  type NightSkyAndMoonSystem,
} from './environment/NightSkyAndMoon';
import {
  buildLanternLakeAndVignettes,
  type LanternLakeAndVignettesSystem,
} from './environment/LanternLakeAndVignettes';
import {
  createLivingAtmosphere,
  type LivingAtmosphereSystem,
} from './effects/LivingAtmosphere';
import type { AnchorAuditRecord, WorldBuildContext } from './roofGeometry';
import { buildZone1Avenue, type ZoneUpdateHook } from './zones/zone1Avenue';
import { buildZone2WaterPavilion } from './zones/zone2WaterPavilion';
import { buildZone3GildedPalace } from './zones/zone3GildedPalace';
import { buildZone4FourSeasons } from './zones/zone4FourSeasons';
import { buildZone5MoonHill } from './zones/zone5MoonHill';
import { buildOuterRealms6to9 } from './zones/outerRealms6to9';
import { buildOuterRealms10to12 } from './zones/outerRealms10to12';
import { buildOuterRealm13Harbor } from './zones/outerRealm13Harbor';
import { buildOuterRealms14to15 } from './zones/outerRealms14to15';
import { buildOuterRealms16to17 } from './zones/outerRealms16to17';
import { buildOuterRealms18to19 } from './zones/outerRealms18to19';
import { buildOuterRealm20Summit } from './zones/outerRealm20Summit';

/**
 * Mother of Pearl & Gilded Sanctuary (The Gioi Kham Trai & Son Thep: Oc Xa Cu & Hoang Kim)
 * Self-contained Dreamerize world combining 364 unique 1-of-1 bespoke Vietnamese
 * mother-of-pearl & gilded lacquer artworks and 36 unified whole architectural
 * landmarks across twenty expanded connected realms (400 verified works total).
 */
const MOP_SCALE_STORAGE_KEY = 'mop_artwork_scales_v1';

export class MotherOfPearlWorldScene implements ISpace {
  public readonly id = 'space-mother-of-pearl-world';
  public readonly name = 'Thế Giới Khảm Trai & Sơn Thếp - Ốc Xà Cừ & Hoàng Kim';
  public readonly slug = 'mother-of-pearl-world';

  private readonly scene = new THREE.Scene();
  private readonly scope = new ResourceScope();
  private readonly registry = new SpatialPlacementRegistry(8);
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: isMobileOrTabletDevice(),
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });
  private readonly mappedCatalogIds = new Map<number, THREE.Object3D>();
  private readonly anchorAudits: AnchorAuditRecord[] = [];
  private readonly zoneHooks: ZoneUpdateHook[] = [];

  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private initialized = false;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;

  private materials: InlayMaterialSuite | null = null;
  private cutouts: HeritageCutoutSystem | null = null;
  private nightSky: NightSkyAndMoonSystem | null = null;
  private lanternLake: LanternLakeAndVignettesSystem | null = null;
  private livingAtmosphere: LivingAtmosphereSystem | null = null;
  private catalogAuditCache: CatalogAuditEntry[] = [];
  private root: THREE.Group | null = null;
  private sceneRef: THREE.Scene | null = null;
  private fogRef: THREE.FogExp2 | null = null;
  private lookDevSettings: LookDevSettings = { ...LOOKDEV_DEFAULT_CONFIG };
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcVec = new THREE.Vector2();
  private readonly customScales = new Map<number, number>();
  private globalArtworkScale = 1.0;

  constructor() {
    this.hydrateSavedScales();
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getPipeline(): CinematicPipeline | null {
    return this.pipeline;
  }

  public getQualityTier(): QualityTier {
    return this.worldRuntime.getQualityTier();
  }

  public setQualityTier(tier: QualityTier): void {
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  getGroundHeight(x: number, z: number): number {
    return getWalkableGroundHeight(x, z);
  }

  getSpawnPoint(): ISpawnPoint {
    const z = 51.0;
    return {
      position: new THREE.Vector3(0, this.getGroundHeight(0, z) + 1.7, z),
      lookAt: new THREE.Vector3(0, 4.4, 12.0),
    };
  }

  getWanderBounds(): IWanderBounds {
    return {
      radius: 180,
      center: new THREE.Vector3(0, 0, 0),
    };
  }

  getPointsOfInterest(): IPointOfInterest[] {
    return this.getViewpoints().map((vp) => ({
      name: vp.labelVi ?? vp.label,
      position: new THREE.Vector3(...vp.position),
      lookAt: new THREE.Vector3(...vp.lookAt),
      region: 'Quần Thể Khảm Trai',
      dwellTime: 6,
    }));
  }

  getViewpoints(): WorldViewpoint[] {
    return [
      {
        id: 'zone-1-avenue',
        label: '1. Rosewood Avenue & Gate',
        labelVi: '1. Dai Lo Go Trac & Tam Quan',
        position: [0, this.getGroundHeight(0, 51) + 1.7, 51],
        lookAt: [0, 4.4, 12],
      },
      {
        id: 'zone-2-water-pavilion',
        label: '2. Water Pavilion & Pond',
        labelVi: '2. Thuy Dinh Xa Cu & Dam Sen',
        position: [13.8, this.getGroundHeight(13.8, 19.2) + 2.2, 19.2],
        lookAt: [0, 2.5, 6.5],
      },
      {
        id: 'zone-3-gilded-palace',
        label: '3. Gilded Palace & Cua Vong',
        labelVi: '3. Dien Son Son & Cua Vong',
        position: [0, this.getGroundHeight(0, -14.5) + 1.9, -14.5],
        lookAt: [0, 4.8, -30],
      },
      {
        id: 'zone-4-four-seasons',
        label: '4. Four Seasons Garden',
        labelVi: '4. Vuon Tu Quy Kham Noi',
        position: [20.5, this.getGroundHeight(20.5, 4.5) + 1.9, 4.5],
        lookAt: [34.5, 3.0, 4.0],
      },
      {
        id: 'zone-5-moon-hill',
        label: '5. Moon Hill & Look-Up Awe',
        labelVi: '5. Doi Trang Thep Bac',
        position: [-22.5, this.getGroundHeight(-22.5, 5.5) + 2.0, 5.5],
        lookAt: [-39.0, 19.0, -16.0],
      },
      {
        id: 'zone-6-pagoda',
        label: '6. 9-Tier Pagoda & Bridge',
        labelVi: '6. Bao Thap Cuu Pham',
        position: [48.5, this.getGroundHeight(48.5, -36.5) + 2.2, -36.5],
        lookAt: [74.0, 10.5, -58.0],
      },
      {
        id: 'zone-7-craft-village',
        label: '7. Chuon Ngo Craft Hall & Bell',
        labelVi: '7. Lang Nghe Chuon Ngo',
        position: [54.0, this.getGroundHeight(54.0, 62.0) + 2.0, 62.0],
        lookAt: [74.0, 4.5, 54.0],
      },
      {
        id: 'zone-8-covered-bridge',
        label: '8. Covered Bridge & Dragon Barge',
        labelVi: '8. Cau Ngoi & Thuyen Rong',
        position: [-46.0, this.getGroundHeight(-46.0, 66.0) + 2.2, 66.0],
        lookAt: [-68.0, 3.2, 54.0],
      },
      {
        id: 'zone-9-khue-van',
        label: '9. Khue Van Cac Courtyard',
        labelVi: '9. Khue Van Cac Van Mieu',
        position: [-56.0, this.getGroundHeight(-56.0, -34.0) + 2.2, -34.0],
        lookAt: [-72.0, 6.2, -60.0],
      },
      {
        id: 'zone-10-citadel',
        label: '10. Imperial Citadel & Flag Tower',
        labelVi: '10. Ngo Mon & Ky Dai',
        position: [13.5, this.getGroundHeight(13.5, -58.0) + 5.6, -58.0],
        lookAt: [0.0, 8.2, -94.0],
      },
      {
        id: 'zone-11-old-quarter',
        label: '11. Old Quarter & Puppet Stage',
        labelVi: '11. Hoi Quan & Roi Nuoc',
        position: [72.0, this.getGroundHeight(72.0, 8.0) + 2.2, 8.0],
        lookAt: [100.0, 4.5, -2.0],
      },
      {
        id: 'zone-12-zen-temple',
        label: '12. Stele Pavilion & Zen Temple',
        labelVi: '12. Nha Bia & Thien Vien',
        position: [-73.5, this.getGroundHeight(-73.5, 10.5) + 4.4, 10.5],
        lookAt: [-101.0, 5.2, 0.5],
      },
      {
        id: 'zone-13-harbor',
        label: '13. Southern Imperial Harbor',
        labelVi: '13. Thuy Mon & Ben Thuyen',
        position: [18.0, this.getGroundHeight(18.0, 62.0) + 6.4, 62.0],
        lookAt: [-2.0, 5.2, 96.0],
      },
      {
        id: 'zone-14-highland',
        label: '14. Yen Tu Summit & Rong House',
        labelVi: '14. Non Thieng Yen Tu & Nha Rong',
        position: [84.0, this.getGroundHeight(84.0, -70.0) + 6.8, -70.0],
        lookAt: [114.0, 9.2, -92.0],
      },
      {
        id: 'zone-15-ceramic-garden',
        label: '15. Bat Trang Kiln & Conservatory',
        labelVi: '15. Lo Gom Bat Trang & Ngu Uyen',
        position: [84.0, this.getGroundHeight(84.0, 70.0) + 6.5, 70.0],
        lookAt: [114.0, 6.2, 92.0],
      },
      {
        id: 'zone-16-imperial-academy',
        label: '16. Dai Thanh Mon & Pen Tower',
        labelVi: '16. Dai Thanh Mon & Thap But',
        position: [-84.0, this.getGroundHeight(-84.0, -70.0) + 6.8, -70.0],
        lookAt: [-114.0, 8.8, -92.0],
      },
      {
        id: 'zone-17-mekong-floating-garden',
        label: '17. Mekong Market & Golden Spire',
        labelVi: '17. Cho Noi & Chua Thap Vang',
        position: [-84.0, this.getGroundHeight(-84.0, 70.0) + 6.5, 70.0],
        lookAt: [-114.0, 6.2, 92.0],
      },
      {
        id: 'zone-18-champa-hoian',
        label: '18. My Son Cham & Hoi An Court',
        labelVi: '18. Thap Cham & Hoi Quan Hoi An',
        position: [134.0, this.getGroundHeight(134.0, 0.0) + 7.2, 0.0],
        lookAt: [168.0, 7.6, 0.0],
      },
      {
        id: 'zone-19-northwest-tomb',
        label: '19. Imperial Tomb & Stilt House',
        labelVi: '19. Bi Dinh Hue & Nha San Tay Bac',
        position: [-134.0, this.getGroundHeight(-134.0, 0.0) + 7.2, 0.0],
        lookAt: [-168.0, 7.8, 0.0],
      },
      {
        id: 'zone-20-imperial-summit',
        label: '20. Dien Kinh Thien & 9-Dragon Spire',
        labelVi: '20. Dien Kinh Thien & Dai Cuu Long',
        position: [0.0, this.getGroundHeight(0.0, -126.0) + 7.4, -126.0],
        lookAt: [0.0, 10.2, -164.0],
      },
      {
        id: 'qc-aerial-overview',
        label: 'Aerial Overview',
        labelVi: 'Toan Canh 20 Khu',
        position: [0, 134, 192],
        lookAt: [0, 4, -8],
      },
    ];
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.initialized) return;
    this.boundCamera = camera ?? null;
    const scene = this.scene;
    const headless = isHeadlessRenderer(renderer);

    this.registry.clear();
    this.mappedCatalogIds.clear();
    this.anchorAudits.length = 0;
    this.zoneHooks.length = 0;
    this.sceneRef = scene;

    if (typeof config?.fog?.density === 'number') {
      this.lookDevSettings.fogDensity = config.fog.density;
    }

    const root = new THREE.Group();
    root.name = 'MotherOfPearlSanctuaryRoot';
    this.root = root;

    if (renderer && !headless) {
      const nightEnv = createNightLanternPMREM(renderer, this.scope);
      scene.environment = nightEnv;
    }
    scene.environmentIntensity = 0.68;

    const atmosphere = setupCinematicLightingAndFog(
      scene,
      root,
      this.lookDevSettings.fogDensity,
    );
    this.fogRef = atmosphere.fog;

    const nightSky = createNightSkyAndMoon(this.scope, root);
    this.nightSky = nightSky;

    const materials = createInlayMaterialSuite(
      this.scope,
      headless ? undefined : renderer,
      this.lookDevSettings
    );
    this.materials = materials;

    // Build continuous terrain mesh with burnished "Mai Ra" lacquer terrain shader
    const terrainMesh = createSanctuaryTerrainMesh(this.scope, materials.lacquerTerrain);
    root.add(terrainMesh);

    const buildCtx: WorldBuildContext = {
      scope: this.scope,
      registry: this.registry,
      materials,
      mappedCatalogIds: this.mappedCatalogIds,
      anchorAudits: this.anchorAudits,
      registerCatalogObject: (catalogId: number, obj: THREE.Object3D) => {
        obj.userData.catalogId = catalogId;
        this.mappedCatalogIds.set(catalogId, obj);
      },
      recordAnchor: (
        id: string,
        partName: string,
        supportY: number,
        attachmentY: number,
        direction: 'downward' | 'upward' = 'downward',
      ) => {
        const embedDepth =
          direction === 'downward'
            ? supportY - attachmentY
            : attachmentY - supportY;
        this.anchorAudits.push({
          id,
          partName,
          supportY,
          attachmentY,
          embedDepth,
        });
      },
    };

    // Build the 5 inner architectural realms + 10 monumental outer realms (Zones 6..15)
    this.zoneHooks.push(buildZone1Avenue(buildCtx, root));
    this.zoneHooks.push(buildZone2WaterPavilion(buildCtx, root));
    this.zoneHooks.push(buildZone3GildedPalace(buildCtx, root));
    this.zoneHooks.push(buildZone4FourSeasons(buildCtx, root));
    this.zoneHooks.push(buildZone5MoonHill(buildCtx, root));
    this.zoneHooks.push(buildOuterRealms6to9(buildCtx, root));
    this.zoneHooks.push(buildOuterRealms10to12(buildCtx, root));
    this.zoneHooks.push(buildOuterRealm13Harbor(buildCtx, root));
    this.zoneHooks.push(buildOuterRealms14to15(buildCtx, root));
    this.zoneHooks.push(buildOuterRealms16to17(buildCtx, root));
    this.zoneHooks.push(buildOuterRealms18to19(buildCtx, root));
    this.zoneHooks.push(buildOuterRealm20Summit(buildCtx, root));

    // PILLAR 3: Flanking Night Lantern Lakes, Floating Hoa Dang, Cultural Islets & Ink-Wash Mountains
    this.lanternLake = buildLanternLakeAndVignettes(buildCtx, root, nightSky.moonPosition);

    // Living Cultural Atmosphere: Incense Smoke, Khong Minh Sky Lanterns, Golden Dust & Falling Petals
    this.livingAtmosphere = createLivingAtmosphere(this.scope, root);

    // Add 364 strictly unique 1-of-1 bespoke illustrated heritage artworks across all 20 realms
    const cutouts = createHeritageCutoutSystem(this.scope, headless ? undefined : renderer);
    this.cutouts = cutouts;
    root.add(cutouts.group);

    this.scope.trackObject(root);
    scene.add(root);
    this.applyAllCutoutScales();

    // Strictly map ONLY genuine verified unique works (#1..#178 bespoke artworks + #179..#200 whole landmarks)
    // Clearing legacy sub-part IDs so no gate/palace is ever split into sub-components or cloned.
    this.mappedCatalogIds.clear();
    for (const entry of VERIFIED_HERITAGE_CATALOG) {
      if (entry.category === 'bespoke-artwork') {
        const holder = cutouts.holderByCatalogId.get(entry.id);
        if (holder) {
          holder.userData.catalogId = entry.id;
          this.mappedCatalogIds.set(entry.id, holder);
        }
      } else if (entry.landmarkObjectName) {
        const landmark = root.getObjectByName(entry.landmarkObjectName);
        if (landmark) {
          landmark.userData.catalogId = entry.id;
          this.mappedCatalogIds.set(entry.id, landmark);
        }
      }
    }

    // Compute verifiable catalog audit entries with real 3D coordinates
    root.updateMatrixWorld(true);
    // Startup & frame-time optimization: disable castShadow on small or far decorative meshes
    const tmpPos = new THREE.Vector3();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.castShadow) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const rad = m.geometry.boundingSphere?.radius ?? 0;
      m.getWorldPosition(tmpPos);
      if (rad < 2.2 || tmpPos.length() > 110) {
        m.castShadow = false;
      }
    });
    const zoneLabelMap: Record<ZoneId, { en: string; vi: string }> = {
      'zone-1-avenue': {
        en: 'Zone 1 - Rosewood Avenue & Gate',
        vi: 'Khu 1 - Dai Lo Go Trac & Tam Quan',
      },
      'zone-2-water-pavilion': {
        en: 'Zone 2 - Water Pavilion & Pond',
        vi: 'Khu 2 - Thuy Dinh Xa Cu & Dam Sen',
      },
      'zone-3-gilded-palace': {
        en: 'Zone 3 - Gilded Vermilion Palace',
        vi: 'Khu 3 - Dien Son Son & Cua Vong',
      },
      'zone-4-four-seasons': {
        en: 'Zone 4 - Four Seasons Garden',
        vi: 'Khu 4 - Vuon Tu Quy Kham Noi',
      },
      'zone-5-moon-hill': {
        en: 'Zone 5 - Silver Moon Hill',
        vi: 'Khu 5 - Doi Trang Thep Bac',
      },
      'zone-6-pagoda': {
        en: 'Zone 6 - 9-Tier Pagoda & Dragon Bridge',
        vi: 'Khu 6 - Bao Thap Cuu Pham & Cau Da',
      },
      'zone-7-craft-village': {
        en: 'Zone 7 - Chuon Ngo Craft Village & Bell',
        vi: 'Khu 7 - Lang Nghe Chuon Ngo & Lau Chuong',
      },
      'zone-8-covered-bridge': {
        en: 'Zone 8 - Covered Bridge & Dragon Barge',
        vi: 'Khu 8 - Cau Ngoi Thanh Toan & Thuyen Rong',
      },
      'zone-9-khue-van': {
        en: 'Zone 9 - Khue Van Cac Courtyard',
        vi: 'Khu 9 - Khue Van Cac & Vuon Van Mieu',
      },
      'zone-10-citadel': {
        en: 'Zone 10 - Imperial Citadel & Flag Tower',
        vi: 'Khu 10 - Ngo Mon Dai Noi & Ky Dai',
      },
      'zone-11-old-quarter': {
        en: 'Zone 11 - Old Quarter Hall & Puppet Stage',
        vi: 'Khu 11 - Hoi Quan Pho Co & Roi Nuoc',
      },
      'zone-12-zen-temple': {
        en: 'Zone 12 - Stele Pavilion & Zen Temple',
        vi: 'Khu 12 - Nha Bia Tien Si & Thien Vien',
      },
      'zone-13-harbor': {
        en: 'Zone 13 - Southern Imperial Harbor & Sea Gate',
        vi: 'Khu 13 - Ben Thuyen Hoang Gia & Thuy Mon Nam Hai',
      },
      'zone-14-highland': {
        en: 'Zone 14 - Yen Tu Summit & Highland Rong House',
        vi: 'Khu 14 - Non Thieng Yen Tu & Nha Rong Tay Nguyen',
      },
      'zone-15-ceramic-garden': {
        en: 'Zone 15 - Bat Trang Kiln & Imperial Conservatory',
        vi: 'Khu 15 - Lo Gom Bat Trang & Vuon Ngu Uyen',
      },
      'zone-16-imperial-academy': {
        en: 'Zone 16 - Dai Thanh Mon & Thap But Pen Tower',
        vi: 'Khu 16 - Dai Thanh Mon & Thap But Dai Nghien',
      },
      'zone-17-mekong-floating-garden': {
        en: 'Zone 17 - Mekong Floating Market & Golden Spire',
        vi: 'Khu 17 - Cho Noi Nam Bo & Chua Thap Vang',
      },
      'zone-18-champa-hoian': {
        en: 'Zone 18 - Cham Pa My Son & Hoi An Lantern Court',
        vi: 'Khu 18 - Thap Cham My Son & Hoi Quan Hoi An',
      },
      'zone-19-northwest-tomb': {
        en: 'Zone 19 - Hue Imperial Tomb & Northwest Stilt Court',
        vi: 'Khu 19 - Bi Dinh Lang Tam & Nha San Tay Bac',
      },
      'zone-20-imperial-summit': {
        en: 'Zone 20 - Thang Long Imperial Summit & Nine-Dragon Crown',
        vi: 'Khu 20 - Dien Kinh Thien & Dai Cuu Long Hoang Kim',
      },
    };
    const cutoutImageByCatalogId = new Map<number, string>();
    for (const cItem of cutouts.items) {
      cutoutImageByCatalogId.set(cItem.catalogId, cItem.imageSrc);
    }

    const tmpBox = new THREE.Box3();
    const tmpCenter = new THREE.Vector3();
    const tmpSize = new THREE.Vector3();
    this.catalogAuditCache = VERIFIED_HERITAGE_CATALOG.map((entry) => {
      const obj = this.mappedCatalogIds.get(entry.id);
      let pos: Vec3Tuple = [0, 2, 0];
      let viewDistance = 7.5;
      let sceneObjectName = entry.landmarkObjectName ?? `VerifiedWork_${entry.id}`;

      if (obj) {
        sceneObjectName = obj.name || `VerifiedWork_${entry.id}`;
        tmpBox.setFromObject(obj);
        if (!tmpBox.isEmpty() && Number.isFinite(tmpBox.min.x) && Number.isFinite(tmpBox.max.x)) {
          tmpBox.getCenter(tmpCenter);
          tmpBox.getSize(tmpSize);
          pos = [
            Number(tmpCenter.x.toFixed(2)),
            Number(tmpCenter.y.toFixed(2)),
            Number(tmpCenter.z.toFixed(2)),
          ];
          viewDistance = Number(Math.min(20, Math.max(5.5, tmpSize.length() * 0.62)).toFixed(1));
        } else {
          obj.getWorldPosition(tmpCenter);
          pos = [
            Number(tmpCenter.x.toFixed(2)),
            Number(tmpCenter.y.toFixed(2)),
            Number(tmpCenter.z.toFixed(2)),
          ];
        }
      }

      const zLabels = zoneLabelMap[entry.zoneId];
      const img = cutoutImageByCatalogId.get(entry.id);
      return {
        id: entry.id,
        title: entry.title,
        craftType: entry.craftType,
        originStyle: entry.originStyle,
        worldRole: entry.worldRole,
        zoneId: entry.zoneId,
        zoneLabelEn: zLabels.en,
        zoneLabelVi: zLabels.vi,
        sceneObjectName,
        worldPosition: pos,
        viewDistance,
        category: entry.category,
        ...(img ? { imageSrc: img } : {}),
      };
    });

    mergeStaticMeshesByMaterial(root, {
      excludeNames: [
        /InteractiveHeritageCutouts|LivingAtmosphere|NightSkyAndMoon|SanctuaryTerrain/i,
      ],
      labelPrefix: 'MopStaticMerged',
    });

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.42,
          bloomRadius: 0.5,
          bloomThreshold: 0.78,
          kuwaharaEnabled: false,
        });
      } catch {
        this.pipeline = null;
      }
    }

    if (camera) {
      this.worldRuntime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        pipeline: this.pipeline,
        fallbackFocusPos: new THREE.Vector3(0, 4.4, 12.0),
      });
    }

    this.initialized = true;
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.initialized || !this.boundCamera) return;
    const delta = Math.min(Math.max(deltaTime, 0), 0.08);
    this.lastDeltaTime = delta;
    this.lastElapsedTime = elapsedTime;
    const camera = this.boundCamera;

    this.materials?.updateUniforms(elapsedTime, camera.position);
    this.nightSky?.update(elapsedTime, camera);
    this.lanternLake?.update(delta, elapsedTime);
    this.livingAtmosphere?.update(elapsedTime);
    for (const hook of this.zoneHooks) {
      hook.update(delta, elapsedTime);
    }
    this.cutouts?.update(elapsedTime, camera);
    this.worldRuntime.update(camera, elapsedTime);
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.initialized) return;
    if (this.pipeline) {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (newConfig.fog && this.fogRef && typeof newConfig.fog.density === 'number') {
      this.fogRef.density = newConfig.fog.density;
    }
  }

  getInteractiveObjects(): THREE.Object3D[] {
    return this.cutouts?.interactiveMeshes ?? [];
  }

  getInteractiveItems(): InteractiveHeritageItem[] {
    return this.cutouts?.items ?? [];
  }

  setHoveredInteractiveId(id: string | null): void {
    this.cutouts?.setHoveredId(id);
  }

  getCatalogAuditItems(): CatalogAuditEntry[] {
    return this.catalogAuditCache;
  }

  getLookDevSettings(): WorldLookDevSettings {
    return this.materials ? this.materials.getLookDevSettings() : { ...this.lookDevSettings };
  }

  applyLookDevSettings(partial: Partial<WorldLookDevSettings>): WorldLookDevSettings {
    const next = this.materials
      ? this.materials.applyLookDevSettings(partial)
      : { ...this.lookDevSettings, ...partial };
    this.lookDevSettings = { ...next };

    if (this.fogRef) {
      this.fogRef.density = next.fogDensity;
    }
    if (this.sceneRef) {
      // Subtle environment intensity response to gold leaf brightness
      this.sceneRef.environmentIntensity = 0.65 + next.goldLeafBrightness * 0.22;
    }

    return next;
  }

  private hydrateSavedScales(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const raw = window.localStorage.getItem(MOP_SCALE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { global?: number; items?: Record<string, number> };
      if (typeof parsed.global === 'number' && Number.isFinite(parsed.global)) {
        this.globalArtworkScale = THREE.MathUtils.clamp(parsed.global, 0.45, 2.5);
      }
      if (parsed.items && typeof parsed.items === 'object') {
        for (const [k, v] of Object.entries(parsed.items)) {
          const id = Number(k);
          if (Number.isFinite(id) && typeof v === 'number' && Number.isFinite(v)) {
            this.customScales.set(id, THREE.MathUtils.clamp(v, 0.35, 4.0));
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  private persistSavedScales(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const items: Record<string, number> = {};
      this.customScales.forEach((v, k) => {
        if (Math.abs(v - 1.0) > 0.005) {
          items[String(k)] = Number(v.toFixed(3));
        }
      });
      window.localStorage.setItem(
        MOP_SCALE_STORAGE_KEY,
        JSON.stringify({ global: Number(this.globalArtworkScale.toFixed(3)), items })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private applyAllCutoutScales(): void {
    if (!this.cutouts) return;
    this.cutouts.holderByCatalogId.forEach((holder, catalogId) => {
      const base =
        typeof holder.userData.baseScaleMeters === 'number'
          ? holder.userData.baseScaleMeters
          : holder.scale.x;
      holder.userData.baseScaleMeters = base;
      const indiv = this.customScales.get(catalogId) ?? 1.0;
      const effective = THREE.MathUtils.clamp(indiv * this.globalArtworkScale, 0.35, 4.5);
      holder.scale.setScalar(base * effective);
    });
  }

  public pickArtworkAtScreenPoint(ndcX: number, ndcY: number): InspectedArtworkInfo | null {
    if (!this.initialized || !this.boundCamera || !this.cutouts) return null;
    this.ndcVec.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcVec, this.boundCamera);
    const hits = this.raycaster.intersectObjects(this.cutouts.interactiveMeshes, false);
    if (hits.length === 0) return null;

    const item = hits[0].object.userData?.interactiveHeritage as InteractiveHeritageItem | undefined;
    if (!item) return null;

    this.cutouts.setHoveredId(item.id);
    return {
      id: String(item.catalogId),
      titleVi: item.titleVi,
      titleEn: item.titleEn,
      subtitleVi: `${item.craftOriginVi} · ${item.zoneVi}`,
      subtitleEn: `${item.craftOriginEn} · ${item.zoneEn}`,
      categoryVi: 'Khảm Trai & Sơn Thếp',
      categoryEn: 'Mother of Pearl & Lacquer',
      descriptionVi: item.descriptionVi,
      descriptionEn: item.descriptionEn,
      imageSrc: item.imageSrc,
      accentColor: '#d4a238',
      scale: this.customScales.get(item.catalogId) ?? 1.0,
      globalScale: this.globalArtworkScale,
      canEditScale: true,
    };
  }

  public setArtworkScale(artworkId: string, scale: number): void {
    const id = Number(artworkId);
    if (!Number.isFinite(id)) return;
    this.customScales.set(id, THREE.MathUtils.clamp(scale, 0.35, 4.0));
    this.applyAllCutoutScales();
    this.persistSavedScales();
  }

  public setGlobalArtworkScale(scale: number): void {
    this.globalArtworkScale = THREE.MathUtils.clamp(scale, 0.45, 2.5);
    this.applyAllCutoutScales();
    this.persistSavedScales();
  }

  public resetArtworkScales(): void {
    this.customScales.clear();
    this.globalArtworkScale = 1.0;
    this.applyAllCutoutScales();
    this.persistSavedScales();
  }

  public getMaterialControls(): readonly WorldMaterialControl[] {
    const s = this.getLookDevSettings();
    return [
      {
        id: 'iridescenceIntensity',
        labelVi: 'Ánh xà cừ ngũ sắc',
        labelEn: 'Pearl Iridescence',
        min: 0,
        max: 1.5,
        step: 0.05,
        value: s.iridescenceIntensity,
      },
      {
        id: 'goldLeafBrightness',
        labelVi: 'Độ sáng vàng thếp',
        labelEn: 'Gold Leaf Luminance',
        min: 0.4,
        max: 1.8,
        step: 0.05,
        value: s.goldLeafBrightness,
      },
      {
        id: 'clearcoatGloss',
        labelVi: 'Độ bóng sơn mài',
        labelEn: 'Lacquer Clearcoat',
        min: 0.2,
        max: 1.0,
        step: 0.05,
        value: s.clearcoatGloss,
      },
    ];
  }

  public setMaterialControl(controlId: string, value: number): void {
    if (
      controlId === 'iridescenceIntensity' ||
      controlId === 'goldLeafBrightness' ||
      controlId === 'clearcoatGloss'
    ) {
      this.applyLookDevSettings({ [controlId]: value });
    }
  }

  public resetMaterialControls(): void {
    this.applyLookDevSettings({ ...LOOKDEV_DEFAULT_CONFIG });
  }

  dispose(): void {
    this.initialized = false;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.zoneHooks.length = 0;
    this.mappedCatalogIds.clear();
    this.anchorAudits.length = 0;
    this.materials = null;
    this.cutouts = null;
    this.nightSky = null;
    this.lanternLake = null;
    this.livingAtmosphere = null;
    this.catalogAuditCache = [];
    this.root = null;
    this.sceneRef = null;
    this.fogRef = null;
    this.boundCamera = null;
    this.registry.clear();
    this.scope.dispose();
    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
