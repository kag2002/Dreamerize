import * as THREE from 'three';
import type {
  InspectedArtworkInfo,
  IPointOfInterest,
  ISpace,
  ISpawnPoint,
  IWanderBounds,
} from '../../ISpace';
import type { SpaceConfig } from '../../../../shared/types/space';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { ResourceScope } from '../../framework/ResourceScope';
import { mergeStaticMeshesByMaterial } from '../../framework/StaticMeshMerger';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { SpatialPlacementRegistry } from './ceramicPlacementRegistry';
import { CERAMIC_BY_ID, CeramicCatalogEntry } from './ceramicCatalog100';
import {
  buildCeramicExhibits200,
  ScalableCeramicExhibit,
} from './ceramicExhibits200';
import { buildCeramicVessel, buildCurvedCeramicPavilionRoof } from './ceramicGeometry';
import {
  buildRefinedCeramicAtmosphere,
  RefinedCeramicAtmosphere,
} from './ceramicEnvironmentShaders';
import { CeramicMaterialLibrary, createCeramicMaterialLibrary } from './ceramicMaterials';
import {
  buildCeramicTerrainAndWater,
  getCeramicTerrainHeight,
  getCeramicZoneAt,
} from './ceramicTerrain';
import { buildBatTrangZone } from './zones/batTrangZone';
import { buildBauTrucZone } from './zones/bauTrucZone';
import { buildChuDauZone } from './zones/chuDauZone';
import { buildPhuLangZone } from './zones/phuLangZone';
import { ZoneArtifactAnchor, ZoneBuildResult } from './zones/zoneTypes';

const CERAMIC_SCALE_STORAGE_KEY = 'ceramic_artifact_scales_v1';

export class CeramicWorldScene implements ISpace {
  public readonly id = 'space-ceramic-world';
  public readonly name = 'Thế Giới Gốm Sứ Cổ Truyền - Bốn Miền Chất Men';
  public readonly slug = 'ceramic-world';

  private readonly scene = new THREE.Scene();
  private readonly root = new THREE.Group();
  private readonly scope = new ResourceScope();
  private readonly placements = new SpatialPlacementRegistry();
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: isMobileOrTabletDevice(),
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });

  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private initialized = false;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;

  public mats!: CeramicMaterialLibrary;
  public readonly clickableMeshes: THREE.Object3D[] = [];
  public readonly artifactAnchors = new Map<number, ZoneArtifactAnchor>();
  private readonly scalableArtifacts = new Map<number, ScalableCeramicExhibit>();
  private readonly customScales = new Map<number, number>();
  private globalScaleMultiplier = 1.0;

  private readonly zoneUpdaters: ((elapsed: number) => void)[] = [];
  private turntableDisc: THREE.Object3D | null = null;
  private hangingLanterns: THREE.Object3D[] = [];
  private celestialRings: THREE.Object3D[] = [];
  private skyDomeMesh: THREE.Mesh | null = null;
  private ceramicAtmosphere: RefinedCeramicAtmosphere | null = null;
  private readonly tmpDummy = new THREE.Object3D();
  private readonly fallbackCamPos = new THREE.Vector3(11.5, 7.2, 22.8);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcVec = new THREE.Vector2();

  constructor() {
    this.loadSavedScales();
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

  public getSpawnPoint(): ISpawnPoint {
    return {
      position: new THREE.Vector3(11.5, 7.2, 22.8),
      lookAt: new THREE.Vector3(0, 6.2, -2.5),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: 460,
      center: new THREE.Vector3(0, 0, 0),
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    return [
      {
        name: 'Quảng Trường Bàn Xoay Tứ Men',
        region: 'Trung tâm',
        position: new THREE.Vector3(11.5, 7.2, 22.8),
        lookAt: new THREE.Vector3(0, 6.2, -2.5),
        dwellTime: 7,
      },
      {
        name: 'Miền Chu Đậu (Hoa Lam)',
        region: 'Tây Bắc',
        position: new THREE.Vector3(-16.0, 18.0, -18.0),
        lookAt: new THREE.Vector3(-95.0, 16.0, -95.0),
        dwellTime: 7,
      },
      {
        name: 'Miền Bát Tràng (Men Ngọc & Lò Bầu)',
        region: 'Đông Bắc',
        position: new THREE.Vector3(16.0, 18.0, -18.0),
        lookAt: new THREE.Vector3(95.0, 16.0, -95.0),
        dwellTime: 7,
      },
      {
        name: 'Miền Phù Lãng (Men Da Lươn)',
        region: 'Tây Nam',
        position: new THREE.Vector3(-18.0, 19.0, 20.0),
        lookAt: new THREE.Vector3(-98.0, 16.0, 98.0),
        dwellTime: 7,
      },
      {
        name: 'Miền Bàu Trúc (Đất Nung Chăm)',
        region: 'Đông Nam',
        position: new THREE.Vector3(20.0, 19.0, 22.0),
        lookAt: new THREE.Vector3(100.0, 17.0, 100.0),
        dwellTime: 7,
      },
    ];
  }

  getGroundHeight(x: number, z: number): number {
    return getCeramicTerrainHeight(x, z);
  }

  getCurrentZoneId(x: number, z: number): string {
    if (Math.hypot(x, z) < 13.5) return 'zone-plaza';
    return getCeramicZoneAt(x, z);
  }

  getMappedArtifactIds(): number[] {
    return Array.from(this.artifactAnchors.keys()).sort((a, b) => a - b);
  }

  getArtifactAnchor(id: number): ZoneArtifactAnchor | undefined {
    return this.artifactAnchors.get(id);
  }

  getArtifactEntry(id: number): CeramicCatalogEntry | undefined {
    return CERAMIC_BY_ID[id];
  }

  // =========================================================================
  // ARBITRARY ARTWORK SCALE CONTROLS (0.35x - 4.0x, grounded & persisted)
  // =========================================================================
  private loadSavedScales(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const raw = window.localStorage.getItem(CERAMIC_SCALE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        global?: number;
        items?: Record<string, number>;
      };
      if (typeof parsed.global === 'number' && Number.isFinite(parsed.global)) {
        this.globalScaleMultiplier = THREE.MathUtils.clamp(parsed.global, 0.35, 4.0);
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
      // Ignore storage read errors in restricted environments
    }
  }

  private persistScales(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const items: Record<string, number> = {};
      this.customScales.forEach((v, k) => {
        if (Math.abs(v - 1.0) > 0.005) {
          items[String(k)] = Number(v.toFixed(3));
        }
      });
      window.localStorage.setItem(
        CERAMIC_SCALE_STORAGE_KEY,
        JSON.stringify({
          global: Number(this.globalScaleMultiplier.toFixed(3)),
          items,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  private syncAllTargetScales(): void {
    this.scalableArtifacts.forEach((handle, id) => {
      const individual = this.customScales.get(id) ?? 1.0;
      handle.targetScale = THREE.MathUtils.clamp(
        individual * this.globalScaleMultiplier,
        0.35,
        4.5,
      );
    });
  }

  public setArtifactScale(artifactId: number, scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 0.35, 4.0);
    this.customScales.set(artifactId, clamped);
    const handle = this.scalableArtifacts.get(artifactId);
    if (handle) {
      handle.targetScale = THREE.MathUtils.clamp(
        clamped * this.globalScaleMultiplier,
        0.35,
        4.5,
      );
    }
    this.persistScales();
  }

  public getArtifactScale(artifactId: number): number {
    return this.customScales.get(artifactId) ?? 1.0;
  }

  public setGlobalArtifactScale(scale: number): void {
    this.globalScaleMultiplier = THREE.MathUtils.clamp(scale, 0.45, 2.5);
    this.syncAllTargetScales();
    this.persistScales();
  }

  public getGlobalArtifactScale(): number {
    return this.globalScaleMultiplier;
  }

  public resetArtifactScales(): void {
    this.customScales.clear();
    this.globalScaleMultiplier = 1.0;
    this.syncAllTargetScales();
    this.persistScales();
  }

  public pickArtworkAtScreenPoint(ndcX: number, ndcY: number): InspectedArtworkInfo | null {
    if (!this.initialized || !this.boundCamera || this.clickableMeshes.length === 0) return null;
    this.ndcVec.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcVec, this.boundCamera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (hits.length === 0) return null;

    const rawId = hits[0].object.userData?.ceramicArtifactId;
    const artifactId = typeof rawId === 'number' ? rawId : Number(rawId);
    if (!Number.isFinite(artifactId)) return null;
    const entry = CERAMIC_BY_ID[artifactId];
    if (!entry) return null;

    const lineageLabels: Record<string, string> = {
      'chu-dau': 'Gốm Chu Đậu',
      'bat-trang': 'Gốm Bát Tràng',
      'phu-lang': 'Gốm Phù Lãng',
      'bau-truc': 'Gốm Bàu Trúc',
    };

    return {
      id: String(entry.id),
      titleVi: entry.title,
      titleEn: entry.titleEn,
      subtitleVi: `${lineageLabels[entry.tradition] ?? entry.tradition} · ${entry.glazeType}`,
      subtitleEn: `${entry.tradition} · ${entry.glazeType}`,
      categoryVi: 'Bốn Miền Chất Men',
      categoryEn: 'Vietnamese Ceramics',
      descriptionVi: `${entry.motif}. ${entry.worldRole}`,
      descriptionEn: `${entry.motif}. ${entry.worldRole}`,
      accentColor: '#C9963A',
      scale: this.getArtifactScale(entry.id),
      globalScale: this.getGlobalArtifactScale(),
      canEditScale: true,
    };
  }

  public setArtworkScale(artworkId: string, scale: number): void {
    const id = Number(artworkId);
    if (Number.isFinite(id)) {
      this.setArtifactScale(id, scale);
    }
  }

  public setGlobalArtworkScale(scale: number): void {
    this.setGlobalArtifactScale(scale);
  }

  public resetArtworkScales(): void {
    this.resetArtifactScales();
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.initialized) return;
    this.boundCamera = camera ?? null;

    const headless = isHeadlessRenderer(renderer);
    const fogHex = config?.fog?.color ?? '#E6DDCF';
    const fogDensity = config?.fog?.density ?? 0.0014;
    this.scene.background = new THREE.Color(fogHex);
    this.scene.fog = new THREE.FogExp2(fogHex, fogDensity);

    const hemiLight = new THREE.HemisphereLight('#FFF8EC', '#8B7965', 1.15);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFEAD0', 1.75);
    sunLight.position.set(85, 130, 75);
    this.scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#B9D2E8', 0.65);
    fillLight.position.set(-80, 60, -90);
    this.scene.add(fillLight);

    const maxAniso =
      !headless && renderer?.capabilities?.getMaxAnisotropy
        ? renderer.capabilities.getMaxAnisotropy()
        : 4;
    this.mats = createCeramicMaterialLibrary(this.scope, maxAniso);

    // Enclosing glazed porcelain sky dome comfortably inside camera far plane (follows camera XZ)
    const sky = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.SphereGeometry(1280, 48, 32)),
      this.mats.skyDome,
    );
    sky.frustumCulled = false;
    this.skyDomeMesh = sky;
    this.root.add(sky);

    // 1. Expanded Multi-Biome Terrain, Soaring 3-Ring Karst Mountains, Fresnel Water & 8 Stone-Ceramic Bridges
    const terrainGroup = buildCeramicTerrainAndWater(this.scope, this.mats, this.placements);
    this.root.add(terrainGroup);

    // 2. Monumental 27m Imperial Four-Glaze Celestial Spire Rotunda & Potter's Turntable Plaza
    this.buildCentralTurntablePlaza();

    // 3. Four Iconic Architectural Glaze Realms (landmarks, boats, kilns, pagodas, Cham towers)
    const zoneCtx = {
      scope: this.scope,
      mats: this.mats,
      placements: this.placements,
    };

    const zoneBuilders: (() => ZoneBuildResult)[] = [
      () => buildChuDauZone(zoneCtx),
      () => buildBatTrangZone(zoneCtx),
      () => buildPhuLangZone(zoneCtx),
      () => buildBauTrucZone(zoneCtx),
    ];

    for (const runBuilder of zoneBuilders) {
      const result = runBuilder();
      this.root.add(result.group);
      this.zoneUpdaters.push(result.update);
      for (const mesh of result.clickableMeshes) {
        this.clickableMeshes.push(mesh);
      }
      for (const anchor of result.anchors) {
        this.artifactAnchors.set(anchor.artifactId, anchor);
      }
    }

    // 4. ALL 800 Unique Texture-Wrapped SKYSCRAPER Ceramic Titans (200 per realm, scattered everywhere!)
    const exhibits800 = buildCeramicExhibits200(this.scope, this.mats, this.placements);
    this.root.add(exhibits800.group);
    for (const mesh of exhibits800.clickableMeshes) {
      this.clickableMeshes.push(mesh);
    }
    for (const anchor of exhibits800.anchors) {
      // Dedicated per-artifact 3D skyscraper anchor takes priority so every 1..800 points to its OWN monument!
      this.artifactAnchors.set(anchor.artifactId, anchor);
    }
    exhibits800.scalableArtifacts.forEach((handle, id) => {
      this.scalableArtifacts.set(id, handle);
    });
    this.syncAllTargetScales();
    // Apply saved scales immediately on frame 0 via InstancedMesh matrices
    const initDirty = new Set<THREE.InstancedMesh>();
    this.scalableArtifacts.forEach((handle) => {
      handle.currentScale = handle.targetScale;
      if (Math.abs(handle.currentScale - 1.0) > 0.001) {
        this.applyExhibitInstanceMatrix(handle);
        initDirty.add(handle.mesh);
      }
    });
    initDirty.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });

    // 5. 360 Floating Glowing Porcelain Sky Lanterns across the vast 480m world
    this.buildFloatingSkyLanterns();

    this.scene.add(this.root);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.34,
          bloomRadius: 0.45,
          bloomThreshold: 0.85,
          kuwaharaEnabled: false,
        });
      } catch {
        this.pipeline = null;
      }
    }

    // Startup & frame-time optimization: prune shadow casters on small or distant decorative meshes
    this.root.updateMatrixWorld(true);
    const tmpShadowPos = new THREE.Vector3();
    this.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.castShadow) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const rad = m.geometry.boundingSphere?.radius ?? 0;
      m.getWorldPosition(tmpShadowPos);
      if (rad < 2.2 || tmpShadowPos.length() > 110) {
        m.castShadow = false;
      }
    });

    // Losslessly merge static sub-meshes per (material, ceramicArtifactId) so click picking stays intact
    mergeStaticMeshesByMaterial(this.root, {
      excludeNames: [/boat|ship|barge|koi|fish|lantern|smoke|flame|water|pond|lake|sky|wheel|turntable|petal/i],
      groupByUserDataKey: 'ceramicArtifactId',
      labelPrefix: 'CeramicStaticMerged',
    });
    const refreshedClickables: THREE.Object3D[] = [];
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.userData?.ceramicArtifactId !== undefined) {
        refreshedClickables.push(obj);
      }
    });
    this.clickableMeshes.length = 0;
    this.clickableMeshes.push(...refreshedClickables);

    if (camera) {
      this.worldRuntime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        directionalLight: sunLight,
        pipeline: this.pipeline,
        fallbackFocusPos: new THREE.Vector3(0, 6.2, -2.5),
      });
    }

    this.initialized = true;
  }

  private applyExhibitInstanceMatrix(handle: ScalableCeramicExhibit): void {
    const dummy = this.tmpDummy;
    dummy.position.copy(handle.position);
    dummy.rotation.set(0, handle.rotationY, 0);
    dummy.scale.set(
      handle.baseScaleX * handle.currentScale,
      handle.baseScaleY * handle.currentScale,
      handle.baseScaleZ * handle.currentScale,
    );
    dummy.updateMatrix();
    handle.mesh.setMatrixAt(handle.instanceIndex, dummy.matrix);
  }

  public getArtifactHeightMeters(artifactId: number): number {
    const h = this.scalableArtifacts.get(artifactId);
    return h ? h.baseHeightMeters * h.currentScale : 14;
  }

  /**
   * Sculpted translucent glazed-porcelain floating sky lanterns + lightweight drifting
   * golden kiln-ember shimmer motes (all tracked in ResourceScope for zero leaks).
   */
  private buildFloatingSkyLanterns(): void {
    const atmosphere = buildRefinedCeramicAtmosphere(this.scope, this.mats.timeUniform);
    this.ceramicAtmosphere = atmosphere;
    this.root.add(atmosphere.group);
  }

  /**
   * Monumental 27m Imperial Four-Glaze Celestial Spire Rotunda & Central Potter's Turntable Plaza:
   * Stepped carved stone terrace, inlaid 4-glaze turntable mosaic, 4 monumental glazed columns,
   * soaring double-eave Vietnamese imperial pagoda canopy, gilded lotus-brocade spire tower,
   * and two counter-rotating golden celestial halo rings overhead.
   */
  private buildCentralTurntablePlaza(): void {
    const plazaGroup = new THREE.Group();
    plazaGroup.name = 'CentralTurntablePlaza';
    const groundY = getCeramicTerrainHeight(0, 0);
    const baseY = groundY - 0.04;

    this.placements.tryRegister({
      id: 'central_turntable_plaza',
      category: 'plaza',
      x: 0,
      z: 0,
      radius: 10.6,
      zoneId: 'zone-plaza',
      groundY,
      baseY,
    });

    // Two-tier carved Thanh Hoa stone plinth terrace
    const lowerTerrace = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.CylinderGeometry(10.6, 11.2, 0.36, 48)),
      this.mats.agedStone,
    );
    lowerTerrace.position.y = 0.16;
    lowerTerrace.receiveShadow = true;
    plazaGroup.add(lowerTerrace);

    const upperTerrace = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.CylinderGeometry(9.4, 9.8, 0.24, 48)),
      this.mats.batTrangCrackle,
    );
    upperTerrace.position.y = 0.38;
    upperTerrace.receiveShadow = true;
    plazaGroup.add(upperTerrace);

    // Slowly rotating Four-Glaze Artisan Potter's Turntable Medallion flush with terrace
    const disc = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.CylinderGeometry(8.3, 8.3, 0.1, 48)),
      this.mats.turntableMosaic,
    );
    disc.position.y = 0.51;
    disc.receiveShadow = true;
    plazaGroup.add(disc);
    this.turntableDisc = disc;

    // 4 Monumental Paired Glaze-Inlaid Gate Columns at the cardinal inter-axes
    const pillarSpecs: { angle: number; glazeMat: THREE.Material }[] = [
      { angle: 0, glazeMat: this.mats.chuDauCobaltPattern },
      { angle: Math.PI * 0.5, glazeMat: this.mats.batTrangCeladon },
      { angle: Math.PI, glazeMat: this.mats.phuLangEelSkin },
      { angle: Math.PI * 1.5, glazeMat: this.mats.bauTrucTerracotta },
    ];

    for (const spec of pillarSpecs) {
      const r = 8.6;
      const px = Math.sin(spec.angle) * r;
      const pz = Math.cos(spec.angle) * r;

      const stoneBase = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.CylinderGeometry(0.74, 0.96, 0.96, 12)),
        this.mats.agedStone,
      );
      stoneBase.position.set(px, 0.76, pz);
      stoneBase.castShadow = true;
      stoneBase.receiveShadow = true;
      plazaGroup.add(stoneBase);

      const glazeDrum = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.CylinderGeometry(0.5, 0.58, 3.2, 20)),
        spec.glazeMat,
      );
      glazeDrum.position.set(px, 2.8, pz);
      glazeDrum.castShadow = true;
      plazaGroup.add(glazeDrum);

      const collar = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.TorusGeometry(0.54, 0.085, 10, 22)),
        this.mats.bronzeAccent,
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, 4.42, pz);
      plazaGroup.add(collar);

      const upperShaft = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.CylinderGeometry(0.4, 0.46, 5.8, 16)),
        this.mats.royalGoldLotusWrap,
      );
      upperShaft.position.set(px, 7.3, pz);
      upperShaft.castShadow = true;
      plazaGroup.add(upperShaft);

      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, 9.6, pz),
        new THREE.Vector3(px * 0.74, 11.4, pz * 0.74),
        new THREE.Vector3(px * 0.46, 12.2, pz * 0.46),
      ]);
      const archBrace = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.TubeGeometry(archCurve, 14, 0.2, 10, false)),
        this.mats.warmTimber,
      );
      archBrace.castShadow = true;
      plazaGroup.add(archBrace);

      // Ornate hexagonal imperial palace lantern with warm ember glow
      const lanternGroup = new THREE.Group();
      const cord = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.CylinderGeometry(0.024, 0.024, 1.5, 6)),
        this.mats.bronzeAccent,
      );
      cord.position.y = -0.75;
      lanternGroup.add(cord);

      const topRoof = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.ConeGeometry(0.48, 0.28, 6)),
        this.mats.bronzeAccent,
      );
      topRoof.position.y = -1.36;
      lanternGroup.add(topRoof);

      const body = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.CylinderGeometry(0.38, 0.32, 0.86, 6)),
        this.mats.kilnEmber,
      );
      body.position.y = -1.9;
      lanternGroup.add(body);

      const botCap = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.CylinderGeometry(0.34, 0.22, 0.16, 6)),
        this.mats.bronzeAccent,
      );
      botCap.position.y = -2.38;
      lanternGroup.add(botCap);

      const tassel = new THREE.Mesh(
        this.scope.trackGeometry(new THREE.ConeGeometry(0.09, 0.48, 6)),
        this.mats.bauTrucTerracotta,
      );
      tassel.position.y = -2.68;
      lanternGroup.add(tassel);

      lanternGroup.position.set(px * 0.72, 11.1, pz * 0.72);
      plazaGroup.add(lanternGroup);
      this.hangingLanterns.push(lanternGroup);
    }

    // Grounded soft ambient occlusion shadow pool beneath central terrace & columns
    const rotundaAo = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.CircleGeometry(12.2, 36)),
      this.mats.contactShadowMat,
    );
    rotundaAo.rotation.x = -Math.PI / 2;
    rotundaAo.position.y = 0.03;
    plazaGroup.add(rotundaAo);

    // Octagonal carved timber ring beam uniting all 4 monumental columns overhead
    const ringBeam = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.TorusGeometry(6.5, 0.28, 10, 32)),
      this.mats.warmTimber,
    );
    ringBeam.rotation.x = Math.PI / 2;
    ringBeam.position.y = 10.15;
    ringBeam.castShadow = true;
    plazaGroup.add(ringBeam);

    // Lower Imperial Pagoda Canopy (13.4m wide)
    const lowerCanopy = buildCurvedCeramicPavilionRoof(
      this.scope,
      13.4,
      13.4,
      3.5,
      this.mats.chuDauRoofTile,
      this.mats.bronzeAccent,
      this.mats.bronzeAccent,
      this.mats.warmTimber,
    );
    lowerCanopy.position.y = 11.4;
    plazaGroup.add(lowerCanopy);

    // Upper Celestial Lantern Pavilion Drum wrapped in Imperial Gilded Lotus Brocade
    const spireDrum = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.CylinderGeometry(2.8, 3.2, 4.2, 16)),
      this.mats.royalGoldLotusWrap,
    );
    spireDrum.position.y = 16.4;
    spireDrum.castShadow = true;
    plazaGroup.add(spireDrum);

    const upperCanopy = buildCurvedCeramicPavilionRoof(
      this.scope,
      8.8,
      8.8,
      2.8,
      this.mats.batTrangCeladon,
      this.mats.bronzeAccent,
      this.mats.bronzeAccent,
      this.mats.warmTimber,
    );
    upperCanopy.position.y = 18.2;
    plazaGroup.add(upperCanopy);

    // Crowning Monumental Gilded Ceramic Lotus Spire reaching ~27m into the sky!
    const crownSpire = buildCeramicVessel(
      this.scope,
      'lotus-tower',
      1.95,
      this.mats.royalGoldLotusWrap,
      this.mats.bronzeAccent,
    );
    crownSpire.position.y = 20.6;
    plazaGroup.add(crownSpire);

    // Two Majestic Counter-Rotating Golden Celestial Halo Rings framing the spire
    const haloMat = this.scope.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: '#F2C464',
        emissive: '#B86E14',
        emissiveIntensity: 0.72,
        roughness: 0.22,
        metalness: 0.85,
      }),
    );

    const haloOuter = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.TorusGeometry(6.4, 0.11, 10, 64)),
      haloMat,
    );
    haloOuter.position.y = 22.8;
    haloOuter.rotation.x = Math.PI * 0.42;
    plazaGroup.add(haloOuter);

    const haloInner = new THREE.Mesh(
      this.scope.trackGeometry(new THREE.TorusGeometry(4.4, 0.09, 10, 48)),
      haloMat,
    );
    haloInner.position.y = 24.4;
    haloInner.rotation.x = Math.PI * 0.56;
    plazaGroup.add(haloInner);

    this.celestialRings = [haloOuter, haloInner];

    plazaGroup.position.set(0, baseY, 0);
    this.root.add(plazaGroup);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.initialized) return;
    const delta = Math.min(Math.max(deltaTime, 0), 0.08);
    const elapsed = elapsedTime;
    this.lastDeltaTime = delta;
    this.lastElapsedTime = elapsed;
    const cameraPos = this.boundCamera ? this.boundCamera.position : this.fallbackCamPos;
    this.mats.timeUniform.value = elapsed;

    // Keep enclosing porcelain sky dome centered on camera XZ for seamless infinite horizon
    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.x = cameraPos.x;
      this.skyDomeMesh.position.z = cameraPos.z;
    }

    if (this.turntableDisc) {
      this.turntableDisc.rotation.y = elapsed * 0.06;
    }
    for (let i = 0; i < this.hangingLanterns.length; i++) {
      this.hangingLanterns[i].rotation.z = Math.sin(elapsed * 1.3 + i * 1.4) * 0.04;
    }
    if (this.celestialRings.length >= 2) {
      this.celestialRings[0].rotation.z = elapsed * 0.22;
      this.celestialRings[0].rotation.y = elapsed * 0.14;
      this.celestialRings[1].rotation.z = -elapsed * 0.34;
      this.celestialRings[1].rotation.y = -elapsed * 0.18;
    }

    // Smoothly damp arbitrary artifact scales (0.35x - 4.0x) via batched InstancedMesh updates
    const scaleDamp = 1 - Math.exp(-Math.min(delta, 0.08) * 10.5);
    const dirtyMeshes = new Set<THREE.InstancedMesh>();
    this.scalableArtifacts.forEach((handle) => {
      if (Math.abs(handle.currentScale - handle.targetScale) > 0.001) {
        handle.currentScale = THREE.MathUtils.lerp(
          handle.currentScale,
          handle.targetScale,
          scaleDamp,
        );
        this.applyExhibitInstanceMatrix(handle);
        dirtyMeshes.add(handle.mesh);
      }
    });
    dirtyMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });

    // Update refined translucent porcelain sky lanterns & drifting kiln embers
    this.ceramicAtmosphere?.update(elapsed);

    for (let i = 0; i < this.zoneUpdaters.length; i++) {
      this.zoneUpdaters[i](elapsed);
    }

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, elapsed);
    }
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
    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (typeof newConfig.fog.density === 'number') {
        this.scene.fog.density = newConfig.fog.density;
      }
      if (newConfig.fog.color) {
        this.scene.fog.color.set(newConfig.fog.color);
      }
    }
  }

  public dispose(): void {
    this.initialized = false;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.clickableMeshes.length = 0;
    this.artifactAnchors.clear();
    this.scalableArtifacts.clear();
    this.zoneUpdaters.length = 0;
    this.hangingLanterns = [];
    this.celestialRings = [];
    this.skyDomeMesh = null;
    this.ceramicAtmosphere = null;
    this.turntableDisc = null;
    this.boundCamera = null;
    this.placements.clear();
    this.scope.dispose();
    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
