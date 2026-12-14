import * as THREE from 'three';
import type { QualityTier } from '../../framework/types';
import type { KaleidoscopePalette } from './palettes';
import {
  createBrushedGoldMaterial,
  createFloatingOrbShaderMaterial,
  createInfinityPortalTunnelMaterial,
  createInfinityWellLayerMaterial,
  createInstancedCrystalPhysicalMaterial,
  createLuminousSwarmMaterial,
  createObsidianStoneMaterial,
  createPrismaticRimMaterial,
  type KaleidoscopeUniforms,
} from './PrismaticMaterials';

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();
const _tipVec = new THREE.Vector3();

export const CORNER_WELL_CENTERS: ReadonlyArray<{ x: number; z: number; name: string }> = [
  { x: 108, z: -108, name: 'NE' },
  { x: -108, z: -108, name: 'NW' },
  { x: 108, z: 108, name: 'SE' },
  { x: -108, z: 108, name: 'SW' },
];

interface SteppingStoneSpec {
  x: number;
  z: number;
  y: number;
  radius: number;
}

interface SwarmCreatureSpec {
  zone: number; // 0 = Mirror Sea, 1 = North Archway, 2 = East Forest, 3 = South Geodesic, 4 = Corner Wells
  orbitRadius: number;
  baseY: number;
  speed: number;
  phase: number;
  scale: number;
  cx: number;
  cz: number;
}

export interface ExplorationLandmarksOptions {
  palette: KaleidoscopePalette;
  uniforms: KaleidoscopeUniforms;
  envMap: THREE.Texture | null;
}

/**
 * ExplorationLandmarks populates the expanded 464m x 464m Kaleidoscope & Infinity Mirror Chamber
 * with 4 walkable cardinal art districts, 4 arched crystal bridges, 4 corner Satellite Infinity Well
 * pavilions, 4 walkable 24-layer true-parallax Kusama Infinity Portals, Monument Valley elevated
 * staircases & Geodesic Prism Observatory, Prismatic Crystal Forest, suspended Crystal Chandeliers,
 * and 180 animated Luminous Prismatic Swarm creatures â€” all heavily batched for 60 FPS!
 */
export class ExplorationLandmarks {
  readonly group = new THREE.Group();

  private readonly palette: KaleidoscopePalette;
  private readonly uniforms: KaleidoscopeUniforms;

  private readonly goldMat: THREE.MeshPhysicalMaterial;
  private readonly obsidianMat: THREE.MeshPhysicalMaterial;
  private readonly crystalMat: THREE.MeshPhysicalMaterial;
  private readonly rimMat: THREE.ShaderMaterial;
  private readonly glassDeckMat: THREE.MeshPhysicalMaterial;

  // Dynamic animated refs
  private lanternInstanced: THREE.InstancedMesh | null = null;
  private lanternTotalCount = 180;

  private swarmInstanced: THREE.InstancedMesh | null = null;
  private swarmSpecs: SwarmCreatureSpec[] = [];
  private activeSwarmCount = 180;

  private chandelierCenters: Array<[number, number]> = [];
  private chandelierRingsInstanced: THREE.InstancedMesh | null = null;
  private chandelierDropsInstanced: THREE.InstancedMesh | null = null;
  private eclipseRings: THREE.Object3D[] = [];
  private geodesicCrownGroup: THREE.Group | null = null;
  private geodesicLineMat: THREE.LineBasicMaterial | null = null;
  private cornerWellTierInstanced: THREE.InstancedMesh | null = null;

  // Walkable stepping stone list for accurate getGroundHeight(x, z)
  private steppingStones: SteppingStoneSpec[] = [];

  constructor(options: ExplorationLandmarksOptions) {
    this.group.name = 'KaleidoscopeExplorationLandmarks';
    this.palette = options.palette;
    this.uniforms = options.uniforms;

    this.goldMat = createBrushedGoldMaterial(options.palette, options.envMap);
    this.obsidianMat = createObsidianStoneMaterial(options.envMap);
    this.crystalMat = createInstancedCrystalPhysicalMaterial(options.envMap);
    this.rimMat = createPrismaticRimMaterial(options.uniforms, { opacity: 0.72, power: 2.35 });
    this.glassDeckMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#091e27'),
      metalness: 0.14,
      roughness: 0.06,
      transparent: true,
      opacity: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMap: options.envMap,
      envMapIntensity: 1.9,
      depthWrite: false,
    });

    this.buildCardinalArchedBridges();
    this.buildNorthPrismArchwayAndPortal();
    this.buildSouthMonumentPromenadeAndGeodesicObservatory();
    this.buildEastCrystalForestAndChandeliers();
    this.buildWestMirrorSeaAndEclipsePavilion();
    this.buildCornerSatelliteInfinityWells();
    this.buildSuspendedKusamaLanterns();
    this.buildLuminousPrismaticSwarms();
  }

  /**
   * 4 Walkable Arched Crystal Bridges radiating from r = 26m to r = 62m along N, S, E, W axes.
   * Each bridge rises gracefully up to y = 2.6m at its midpoint (r = 44m) with obsidian decks,
   * golden curved side balustrades, and glowing prismatic crystalline arches.
   */
  private buildCardinalArchedBridges(): void {
    const bridgesGroup = new THREE.Group();
    bridgesGroup.name = 'CardinalArchedCrystalBridges';

    const bridgeAngles = [0, Math.PI, Math.PI / 2, -Math.PI / 2]; // N (-Z), S (+Z), E (+X), W (-X)
    const segments = 18;
    const startR = 26;
    const endR = 62;
    const span = endR - startR;
    const deckWidth = 7.4;

    const plankGeo = new THREE.BoxGeometry(deckWidth, 0.34, span / segments + 0.12);
    const railPostGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.35, 6);
    const bridgeArchGeo = new THREE.TorusGeometry(4.4, 0.13, 8, 28, Math.PI);

    const totalPlanks = bridgeAngles.length * segments;
    const totalPosts = bridgeAngles.length * 10 * 2;
    const totalArches = bridgeAngles.length * 3;

    const planksMesh = new THREE.InstancedMesh(plankGeo, this.obsidianMat, totalPlanks);
    const postsMesh = new THREE.InstancedMesh(railPostGeo, this.goldMat, totalPosts);
    const archesMesh = new THREE.InstancedMesh(bridgeArchGeo, this.goldMat, totalArches);
    const rimArchesMesh = new THREE.InstancedMesh(bridgeArchGeo, this.rimMat, totalArches);

    planksMesh.name = 'ArchedBridgeDecks';
    postsMesh.name = 'ArchedBridgeBalustrades';
    archesMesh.name = 'ArchedBridgeGoldRibs';
    rimArchesMesh.name = 'ArchedBridgePrismaticRibs';

    let plankIdx = 0;
    let postIdx = 0;
    let archIdx = 0;

    for (const rotY of bridgeAngles) {
      const dirX = Math.sin(rotY);
      const dirZ = -Math.cos(rotY);
      const perpX = Math.cos(rotY);
      const perpZ = Math.sin(rotY);

      for (let s = 0; s < segments; s++) {
        const t = (s + 0.5) / segments;
        const r = startR + t * span;
        const y = Math.sin(t * Math.PI) * 2.6;
        const dyDr = (Math.cos(t * Math.PI) * Math.PI * 2.6) / span;
        const slopePitch = Math.atan(dyDr);

        _dummy.position.set(dirX * r, y - 0.17, dirZ * r);
        _dummy.rotation.set(slopePitch, -rotY, 0, 'YXZ');
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        planksMesh.setMatrixAt(plankIdx++, _dummy.matrix);
      }

      for (let p = 0; p < 10; p++) {
        const t = (p + 0.5) / 10;
        const r = startR + t * span;
        const y = Math.sin(t * Math.PI) * 2.6;
        for (const side of [-1, 1]) {
          _dummy.position.set(
            dirX * r + perpX * (deckWidth * 0.48) * side,
            y + 0.65,
            dirZ * r + perpZ * (deckWidth * 0.48) * side,
          );
          _dummy.rotation.set(0, -rotY, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          postsMesh.setMatrixAt(postIdx++, _dummy.matrix);
        }
      }

      for (const frac of [0.25, 0.5, 0.75]) {
        const r = startR + frac * span;
        const y = Math.sin(frac * Math.PI) * 2.6;
        const archScale = frac === 0.5 ? 1.18 : 0.94;
        _dummy.position.set(dirX * r, y + 0.2, dirZ * r);
        _dummy.rotation.set(0, -rotY, 0);
        _dummy.scale.set(archScale, archScale, 1);
        _dummy.updateMatrix();
        archesMesh.setMatrixAt(archIdx, _dummy.matrix);
        _dummy.scale.set(archScale * 1.03, archScale * 1.03, 1.08);
        _dummy.updateMatrix();
        rimArchesMesh.setMatrixAt(archIdx, _dummy.matrix);
        archIdx++;
      }
    }

    planksMesh.instanceMatrix.needsUpdate = true;
    postsMesh.instanceMatrix.needsUpdate = true;
    archesMesh.instanceMatrix.needsUpdate = true;
    rimArchesMesh.instanceMatrix.needsUpdate = true;

    bridgesGroup.add(planksMesh, postsMesh, archesMesh, rimArchesMesh);
    this.group.add(bridgesGroup);
  }

  /**
   * NORTH DISTRICT (z = -62 .. -195m):
   *  - 12 monumental twisting glowing Kaleidoscope Prism Arches lining the North Avenue
   *  - Elevated North Infinity Portal Shrine at (0, 1.8, -178) with a 20m x 26m 24-layer true-parallax
   *    Kusama Infinity Portal Tunnel framed in brushed gold and twin crystal beacon obelisks.
   */
  private buildNorthPrismArchwayAndPortal(): void {
    const northGroup = new THREE.Group();
    northGroup.name = 'NorthDistrictPrismArchwayAndPortal';

    // 1) 12 Monumental Hexagonal Prism Arches along z = -68 .. -156m
    const archCount = 12;
    const outerFrameGeo = new THREE.TorusGeometry(11.4, 0.28, 8, 6);
    const innerRimGeo = new THREE.TorusGeometry(10.5, 0.16, 8, 6);
    const plinthGeo = new THREE.CylinderGeometry(1.1, 1.5, 2.4, 6);

    const archFrames = new THREE.InstancedMesh(outerFrameGeo, this.goldMat, archCount);
    const archRims = new THREE.InstancedMesh(innerRimGeo, this.rimMat, archCount);
    const archPlinths = new THREE.InstancedMesh(plinthGeo, this.obsidianMat, archCount * 2);

    archFrames.name = 'NorthKaleidoscopeArchFrames';
    archRims.name = 'NorthKaleidoscopeArchRims';
    archPlinths.name = 'NorthKaleidoscopeArchPlinths';

    let pIdx = 0;
    for (let i = 0; i < archCount; i++) {
      const z = -68 - i * 8.0;
      const twist = (i - archCount * 0.5) * 0.085;
      const scale = 0.94 + Math.sin((i / (archCount - 1)) * Math.PI) * 0.24;

      _dummy.position.set(0, 10.6 * scale, z);
      _dummy.rotation.set(0, 0, Math.PI / 6 + twist);
      _dummy.scale.set(scale, scale, 1.0);
      _dummy.updateMatrix();
      archFrames.setMatrixAt(i, _dummy.matrix);
      archRims.setMatrixAt(i, _dummy.matrix);

      for (const side of [-1, 1]) {
        _dummy.position.set(side * 9.8 * scale, 1.2, z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        archPlinths.setMatrixAt(pIdx++, _dummy.matrix);
      }
    }
    archFrames.instanceMatrix.needsUpdate = true;
    archRims.instanceMatrix.needsUpdate = true;
    archPlinths.instanceMatrix.needsUpdate = true;
    northGroup.add(archFrames, archRims, archPlinths);

    // 2) North Infinity Portal Shrine Terrace at (0, 0, -178)
    const shrine = this.createInfinityPortalShrine({
      name: 'NorthInfinityPortalShrine',
      position: new THREE.Vector3(0, 0, -178),
      rotationY: 0,
      terraceHeight: 1.8,
      terraceRadius: 20,
      portalWidth: 20,
      portalHeight: 25,
      archSides: 6,
      accentBias: 0.32,
    });
    northGroup.add(shrine);

    this.group.add(northGroup);
  }

  /**
   * SOUTH DISTRICT (z = +62 .. +195m):
   *  - Monument Valley-inspired stepped obsidian & gold ascending promenade (z = 64 .. 128m)
   *  - Elevated Geodesic Prism Observatory deck at (0, 4.2, 152) (r = 24m) crowned by a giant
   *    open-lattice brushed-gold geodesic dome + hovering prismatic facets + South 24-layer Infinity Portal!
   */
  private buildSouthMonumentPromenadeAndGeodesicObservatory(): void {
    const southGroup = new THREE.Group();
    southGroup.name = 'SouthDistrictGeodesicObservatory';

    // 1) Stepped Monument Valley Promenade & Ramp leading smoothly from y = 0 (z = 108) -> y = 4.2 (z = 128)
    const stepCount = 16;
    const stepGeo = new THREE.BoxGeometry(10.8, 0.36, 1.45);
    const stepsMesh = new THREE.InstancedMesh(stepGeo, this.obsidianMat, stepCount);
    stepsMesh.name = 'SouthMonumentStairSteps';

    const gateGeo = new THREE.TorusGeometry(6.8, 0.2, 8, 4, Math.PI);
    const gatesMesh = new THREE.InstancedMesh(gateGeo, this.goldMat, 5);
    gatesMesh.name = 'SouthMonumentFloatingGates';

    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount;
      const z = 108 + t * 20;
      const y = t * 4.2;
      _dummy.position.set(0, y - 0.18, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1.0 + (1.0 - t) * 0.18, 1, 1);
      _dummy.updateMatrix();
      stepsMesh.setMatrixAt(i, _dummy.matrix);
    }
    stepsMesh.instanceMatrix.needsUpdate = true;

    for (let g = 0; g < 5; g++) {
      const z = 68 + g * 12;
      const y = g >= 3 ? (g - 2) * 1.15 : 0.4;
      _dummy.position.set(0, y + 6.5, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1.0 + g * 0.06, 1.1 + g * 0.08, 1);
      _dummy.updateMatrix();
      gatesMesh.setMatrixAt(g, _dummy.matrix);
    }
    gatesMesh.instanceMatrix.needsUpdate = true;
    southGroup.add(stepsMesh, gatesMesh);

    // 2) Elevated Geodesic Prism Observatory Terrace at (0, 0, 152), deck at y = 4.2m
    const obsGroup = new THREE.Group();
    obsGroup.name = 'GeodesicPrismObservatory';
    obsGroup.position.set(0, 0, 152);

    const lowerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(24.5, 27.5, 2.2, 8),
      this.obsidianMat,
    );
    lowerBase.position.y = 1.1;
    obsGroup.add(lowerBase);

    const upperDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(22.0, 23.6, 2.0, 8),
      this.obsidianMat,
    );
    upperDeck.position.y = 3.2;
    obsGroup.add(upperDeck);

    const deckRim = new THREE.Mesh(
      new THREE.TorusGeometry(21.8, 0.24, 10, 8),
      this.goldMat,
    );
    deckRim.rotation.x = Math.PI / 2;
    deckRim.rotation.z = Math.PI / 8;
    deckRim.position.y = 4.28;
    obsGroup.add(deckRim);

    // Open-lattice Geodesic Dome (wireframe brass geodesic struts + hovering iridescent facets)
    const domeGeo = new THREE.IcosahedronGeometry(20.5, 2);
    const domeEdges = new THREE.EdgesGeometry(domeGeo, 1);
    const domeLineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(this.palette.primaryHex),
      transparent: true,
      opacity: 0.78,
    });
    this.geodesicLineMat = domeLineMat;
    const domeWire = new THREE.LineSegments(domeEdges, domeLineMat);
    domeWire.position.y = 16.5;
    domeGeo.dispose();

    const crownGroup = new THREE.Group();
    crownGroup.name = 'GeodesicDomeCrown';
    crownGroup.add(domeWire);

    // Suspended rotating dichroic crystal polyhedra inside the dome
    const innerJewel = new THREE.Mesh(new THREE.IcosahedronGeometry(3.8, 0), this.crystalMat);
    innerJewel.position.y = 16.5;
    crownGroup.add(innerJewel);

    const jewelHalo = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.16, 8, 48), this.goldMat);
    jewelHalo.position.y = 16.5;
    jewelHalo.rotation.x = Math.PI / 3;
    crownGroup.add(jewelHalo);

    this.geodesicCrownGroup = crownGroup;
    obsGroup.add(crownGroup);

    // South-facing 24-layer Infinity Portal Mirror standing on the back edge of the Observatory deck
    const portalMat = createInfinityPortalTunnelMaterial(this.uniforms, {
      archSides: 8,
      accentBias: 0.48,
    });
    const portalFrame = new THREE.Group();
    portalFrame.position.set(0, 14.2, 16.0);
    portalFrame.rotation.y = Math.PI;

    const portalGlass = new THREE.Mesh(new THREE.PlaneGeometry(16, 18), portalMat);
    portalFrame.add(portalGlass);

    const borderTop = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.65, 0.9), this.goldMat);
    borderTop.position.y = 9.3;
    const borderBot = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.65, 0.9), this.goldMat);
    borderBot.position.y = -9.3;
    const borderL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 19.2, 0.9), this.goldMat);
    borderL.position.x = -8.3;
    const borderR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 19.2, 0.9), this.goldMat);
    borderR.position.x = 8.3;
    portalFrame.add(borderTop, borderBot, borderL, borderR);

    obsGroup.add(portalFrame);
    southGroup.add(obsGroup);
    this.group.add(southGroup);
  }

  /**
   * EAST DISTRICT (x = +62 .. +195m):
   *  - Forest of 42 Towering Faceted Iridescent Crystal Spires (InstancedMesh, heights 9m..30m)
   *  - 6 Suspended Multi-Tier Prismatic Crystal Chandeliers hanging from arched golden gantries
   *  - East Infinity Portal Shrine at (178, 0, 0) with 12-sided 24-layer Infinity Portal
   */
  private buildEastCrystalForestAndChandeliers(): void {
    const eastGroup = new THREE.Group();
    eastGroup.name = 'EastDistrictCrystalForest';

    // 1) 42 Towering Faceted Crystal Spires distributed organically around the East Avenue (x = 72..164, z = -66..66)
    const spireCount = 42;
    const shaftGeo = new THREE.CylinderGeometry(0.55, 1.35, 1.0, 6);
    shaftGeo.translate(0, 0.5, 0);
    const tipGeo = new THREE.ConeGeometry(0.55, 1.0, 6);
    tipGeo.translate(0, 0.5, 0);
    const cuffGeo = new THREE.CylinderGeometry(1.45, 1.7, 0.45, 6);
    cuffGeo.translate(0, 0.225, 0);

    const shaftsMesh = new THREE.InstancedMesh(shaftGeo, this.crystalMat, spireCount);
    const tipsMesh = new THREE.InstancedMesh(tipGeo, this.crystalMat, spireCount);
    const cuffsMesh = new THREE.InstancedMesh(cuffGeo, this.goldMat, spireCount);
    shaftsMesh.name = 'EastCrystalForestShafts';
    tipsMesh.name = 'EastCrystalForestTips';
    cuffsMesh.name = 'EastCrystalForestGoldCuffs';

    let sIdx = 0;
    for (let i = 0; i < spireCount; i++) {
      // Deterministic golden-angle cluster leaving clear walkable central avenue (|z| > 9.5)
      const side = i % 2 === 0 ? 1 : -1;
      const lane = Math.floor(i / 2);
      const x = 72 + ((lane * 19.7) % 88);
      const z = side * (11.5 + ((lane * 23.3) % 52));
      const h = 9.5 + ((i * 11) % 21);
      const r = 0.72 + ((i * 7) % 10) * 0.085;
      const tiltX = (((i * 13) % 10) - 5) * 0.025;
      const tiltZ = (((i * 17) % 10) - 5) * 0.025;
      const shaftH = h * 0.78;
      const tipH = h * 0.22;

      _dummy.position.set(x, 0, z);
      _dummy.rotation.set(tiltX, i * 0.85, tiltZ);
      _dummy.scale.set(r, shaftH, r);
      _dummy.updateMatrix();
      shaftsMesh.setMatrixAt(sIdx, _dummy.matrix);

      _tipVec.set(0, shaftH, 0).applyEuler(_dummy.rotation);
      _dummy.position.set(x + _tipVec.x, _tipVec.y, z + _tipVec.z);
      _dummy.scale.set(r, tipH, r);
      _dummy.updateMatrix();
      tipsMesh.setMatrixAt(sIdx, _dummy.matrix);

      _dummy.position.set(x, 0, z);
      _dummy.rotation.set(0, i * 0.85, 0);
      _dummy.scale.set(r, 1, r);
      _dummy.updateMatrix();
      cuffsMesh.setMatrixAt(sIdx, _dummy.matrix);

      sIdx++;
    }
    shaftsMesh.instanceMatrix.needsUpdate = true;
    tipsMesh.instanceMatrix.needsUpdate = true;
    cuffsMesh.instanceMatrix.needsUpdate = true;
    eastGroup.add(shaftsMesh, tipsMesh, cuffsMesh);

    // 2) 6 Giant Suspended Multi-Tier Crystal Chandeliers batched into 3 InstancedMeshes
    //    (6 gantries + 18 rings + 108 crystal drops = 3 draw calls total instead of 132!)
    this.chandelierCenters = [
      [88, 0],
      [118, 0],
      [148, 0],
      [104, -34],
      [104, 34],
      [136, -30],
    ];
    const chandelierCount = this.chandelierCenters.length;
    const gantryGeo = new THREE.TorusGeometry(9.2, 0.16, 8, 28, Math.PI);
    const gantryInstanced = new THREE.InstancedMesh(gantryGeo, this.goldMat, chandelierCount);
    gantryInstanced.name = 'EastChandelierGantries';
    for (let c = 0; c < chandelierCount; c++) {
      const [cx, cz] = this.chandelierCenters[c];
      _dummy.position.set(cx, 14.0, cz);
      _dummy.rotation.set(0, c < 3 ? Math.PI / 2 : 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      gantryInstanced.setMatrixAt(c, _dummy.matrix);
    }
    gantryInstanced.instanceMatrix.needsUpdate = true;

    // Unit-radius ring scaled per tier (5.2m, 3.75m, 2.3m) -> 18 instances in 1 draw call
    const unitRingGeo = new THREE.TorusGeometry(1.0, 0.032, 8, 28);
    unitRingGeo.rotateX(Math.PI / 2);
    this.chandelierRingsInstanced = new THREE.InstancedMesh(
      unitRingGeo,
      this.goldMat,
      chandelierCount * 3,
    );
    this.chandelierRingsInstanced.name = 'EastChandelierRings';
    this.chandelierRingsInstanced.frustumCulled = false;

    // 18 crystal drops per chandelier (8 + 6 + 4) * 6 = 108 instances in 1 draw call
    const dropGeo = new THREE.OctahedronGeometry(0.62, 0);
    dropGeo.scale(0.55, 2.2, 0.55);
    this.chandelierDropsInstanced = new THREE.InstancedMesh(
      dropGeo,
      this.crystalMat,
      chandelierCount * 18,
    );
    this.chandelierDropsInstanced.name = 'EastChandelierDrops';
    this.chandelierDropsInstanced.frustumCulled = false;

    this.updateBatchedChandeliers(0);
    eastGroup.add(gantryInstanced, this.chandelierRingsInstanced, this.chandelierDropsInstanced);

    // 3) East Infinity Portal Shrine at (178, 0, 0) facing West (-X)
    const eastShrine = this.createInfinityPortalShrine({
      name: 'EastInfinityPortalShrine',
      position: new THREE.Vector3(178, 0, 0),
      rotationY: -Math.PI / 2,
      terraceHeight: 1.8,
      terraceRadius: 20,
      portalWidth: 20,
      portalHeight: 24,
      archSides: 12,
      accentBias: 0.28,
    });
    eastGroup.add(eastShrine);

    this.group.add(eastGroup);
  }

  /**
   * WEST DISTRICT (x = -62 .. -195m):
   *  - Winding walkable Hexagonal Glowing Mirror Stepping Stones across the West Mirror Sea
   *  - Eclipse Mirror Pavilion at (-168, 0, 0): elevated circular observatory (y = 2.0m, r = 21m)
   *    with giant counter-rotating golden celestial eclipse rings framing a circular 24-layer Infinity Portal!
   */
  private buildWestMirrorSeaAndEclipsePavilion(): void {
    const westGroup = new THREE.Group();
    westGroup.name = 'WestDistrictMirrorSeaAndEclipse';

    // 1) Winding Hexagonal Mirror Stepping Stones from x = -64 to x = -144
    const stoneSpecs: SteppingStoneSpec[] = [];
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const x = -64 - t * 80;
      const z = Math.sin(t * Math.PI * 2.0) * 16.0;
      stoneSpecs.push({ x, z, y: 0.55, radius: 3.4 });
    }
    // Secondary decorative crystal lotus islands flanking the West Mirror Sea
    const flankCoords: Array<[number, number]> = [
      [-88, -38],
      [-122, -44],
      [-88, 38],
      [-122, 44],
      [-146, -28],
      [-146, 28],
    ];
    for (const [fx, fz] of flankCoords) {
      stoneSpecs.push({ x: fx, z: fz, y: 0.65, radius: 5.2 });
    }
    this.steppingStones.push(...stoneSpecs);

    const hexStoneGeo = new THREE.CylinderGeometry(1.0, 1.08, 0.55, 6);
    const hexRimGeo = new THREE.TorusGeometry(1.02, 0.045, 6, 6);
    hexRimGeo.rotateX(Math.PI / 2);

    const stonesMesh = new THREE.InstancedMesh(hexStoneGeo, this.obsidianMat, stoneSpecs.length);
    const stoneRimsMesh = new THREE.InstancedMesh(hexRimGeo, this.goldMat, stoneSpecs.length);
    stonesMesh.name = 'WestMirrorSteppingStones';
    stoneRimsMesh.name = 'WestMirrorSteppingStoneRims';

    for (let i = 0; i < stoneSpecs.length; i++) {
      const s = stoneSpecs[i];
      _dummy.position.set(s.x, s.y * 0.5, s.z);
      _dummy.rotation.set(0, (i % 2) * (Math.PI / 6), 0);
      _dummy.scale.set(s.radius, 1, s.radius);
      _dummy.updateMatrix();
      stonesMesh.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(s.x, s.y + 0.03, s.z);
      _dummy.scale.set(s.radius, 1, s.radius);
      _dummy.updateMatrix();
      stoneRimsMesh.setMatrixAt(i, _dummy.matrix);
    }
    stonesMesh.instanceMatrix.needsUpdate = true;
    stoneRimsMesh.instanceMatrix.needsUpdate = true;
    westGroup.add(stonesMesh, stoneRimsMesh);

    // 2) Eclipse Mirror Pavilion at (-168, 0, 0)
    const pavGroup = new THREE.Group();
    pavGroup.name = 'WestEclipseMirrorPavilion';
    pavGroup.position.set(-168, 0, 0);

    const baseTier = new THREE.Mesh(new THREE.CylinderGeometry(21.5, 24.0, 2.0, 32), this.obsidianMat);
    baseTier.position.y = 1.0;
    pavGroup.add(baseTier);

    const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(21.4, 0.22, 10, 48), this.goldMat);
    rimTorus.rotation.x = Math.PI / 2;
    rimTorus.position.y = 2.06;
    pavGroup.add(rimTorus);

    // Giant counter-rotating celestial golden eclipse rings framing a circular 24-layer Infinity Portal Disc
    const ringCenterY = 17.5;
    const eclipseOuter = new THREE.Mesh(new THREE.TorusGeometry(14.5, 0.32, 12, 64), this.goldMat);
    eclipseOuter.position.y = ringCenterY;
    eclipseOuter.rotation.y = Math.PI / 2;

    const eclipseInner = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.22, 10, 64), this.goldMat);
    eclipseInner.position.y = ringCenterY;
    eclipseInner.rotation.y = Math.PI / 2;

    const eclipsePrismatic = new THREE.Mesh(new THREE.TorusGeometry(13.1, 0.16, 10, 64), this.rimMat);
    eclipsePrismatic.position.y = ringCenterY;
    eclipsePrismatic.rotation.y = Math.PI / 2;

    this.eclipseRings = [eclipseOuter, eclipseInner, eclipsePrismatic];
    pavGroup.add(eclipseOuter, eclipseInner, eclipsePrismatic);

    const circularPortalMat = createInfinityPortalTunnelMaterial(this.uniforms, {
      archSides: 12,
      accentBias: 0.55,
    });
    const circularPortal = new THREE.Mesh(new THREE.CircleGeometry(10.8, 48), circularPortalMat);
    circularPortal.position.set(-3.0, ringCenterY, 0);
    circularPortal.rotation.y = Math.PI / 2;
    circularPortal.name = 'WestEclipseInfinityPortalDisc';
    pavGroup.add(circularPortal);

    westGroup.add(pavGroup);
    this.group.add(westGroup);
  }

  /**
   * 4 CORNER SATELLITE INFINITY WELL PAVILIONS at (Â±108, 0, Â±108):
   * Each quadrant features a walkable glass-floored sanctuary pavilion perched directly over a
   * 10-tier descending mini-Infinity Well (40 instanced glowing well rings in 1 draw call!),
   * framed by 6 prismatic mirror obelisk totems & overhead golden halos â€” eliminating any empty
   * quadrant space in Top-Down Aerial 90Â° view!
   */
  private buildCornerSatelliteInfinityWells(): void {
    const cornerGroup = new THREE.Group();
    cornerGroup.name = 'CornerSatelliteInfinityWells';

    const tiersPerWell = 10;
    const totalWellTiers = CORNER_WELL_CENTERS.length * tiersPerWell;
    const totalTotems = CORNER_WELL_CENTERS.length * 6;

    const wellRingGeo = new THREE.TorusGeometry(10.6, 0.24, 8, 6);
    wellRingGeo.rotateX(Math.PI / 2);
    const wellMat = createInfinityWellLayerMaterial(this.uniforms, {
      baseOpacity: 0.92,
      decayRate: 0.045,
    });
    const wellTiersMesh = new THREE.InstancedMesh(wellRingGeo, wellMat, totalWellTiers);
    wellTiersMesh.name = 'CornerSatelliteWellTiers';
    wellTiersMesh.frustumCulled = false;

    const totemGeo = new THREE.CylinderGeometry(0.55, 1.05, 15.0, 6);
    totemGeo.translate(0, 7.5, 0);
    const totemsMesh = new THREE.InstancedMesh(totemGeo, this.obsidianMat, totalTotems);
    const totemCapsMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1.15, 0),
      this.crystalMat,
      totalTotems,
    );
    totemsMesh.name = 'CornerWellObsidianTotems';
    totemCapsMesh.name = 'CornerWellCrystalCaps';

    const primary = new THREE.Color(this.palette.primaryHex);
    const secondary = new THREE.Color(this.palette.secondaryHex);
    const accent = new THREE.Color(this.palette.accentHex);

    let tierIdx = 0;
    let totemIdx = 0;

    for (let c = 0; c < CORNER_WELL_CENTERS.length; c++) {
      const { x, z, name } = CORNER_WELL_CENTERS[c];

      // Walkable circular tempered glass floor over the corner well + obsidian outer ring walkway
      const glassDeck = new THREE.Mesh(new THREE.CircleGeometry(10.8, 36), this.glassDeckMat);
      glassDeck.rotation.x = -Math.PI / 2;
      glassDeck.position.set(x, 0.35, z);
      glassDeck.name = `CornerWellGlassDeck_${name}`;
      cornerGroup.add(glassDeck);

      const walkwayRing = new THREE.Mesh(
        new THREE.RingGeometry(10.8, 16.0, 36),
        this.obsidianMat,
      );
      walkwayRing.rotation.x = -Math.PI / 2;
      walkwayRing.position.set(x, 0.36, z);
      cornerGroup.add(walkwayRing);

      const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(11.0, 0.22, 10, 48), this.goldMat);
      goldCollar.rotation.x = Math.PI / 2;
      goldCollar.position.set(x, 0.42, z);
      cornerGroup.add(goldCollar);

      // Overhead golden crown ring framing the corner pavilion from above
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(14.6, 0.26, 10, 6), this.goldMat);
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(x, 15.2, z);
      cornerGroup.add(crownRing);

      // 10 descending glowing infinity-well rings per corner well
      for (let t = 0; t < tiersPerWell; t++) {
        const y = -1.6 - t * 3.8;
        const twist = t * 0.14 * (c % 2 === 0 ? 1 : -1);
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0, twist, 0);
        _dummy.scale.setScalar(1.0 - t * 0.02);
        _dummy.updateMatrix();
        wellTiersMesh.setMatrixAt(tierIdx, _dummy.matrix);

        _col.copy(t % 3 === 0 ? primary : t % 3 === 1 ? secondary : accent);
        wellTiersMesh.setColorAt(tierIdx, _col);
        tierIdx++;
      }

      // 6 perimeter prism totems
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        const tx = x + Math.cos(a) * 14.6;
        const tz = z + Math.sin(a) * 14.6;

        _dummy.position.set(tx, 0.35, tz);
        _dummy.rotation.set(0, -a, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        totemsMesh.setMatrixAt(totemIdx, _dummy.matrix);

        _dummy.position.set(tx, 16.5, tz);
        _dummy.rotation.set(0.3, -a, 0.3);
        _dummy.scale.set(1, 1.6, 1);
        _dummy.updateMatrix();
        totemCapsMesh.setMatrixAt(totemIdx, _dummy.matrix);
        totemIdx++;
      }
    }

    wellTiersMesh.instanceMatrix.needsUpdate = true;
    if (wellTiersMesh.instanceColor) wellTiersMesh.instanceColor.needsUpdate = true;
    totemsMesh.instanceMatrix.needsUpdate = true;
    totemCapsMesh.instanceMatrix.needsUpdate = true;

    this.cornerWellTierInstanced = wellTiersMesh;
    cornerGroup.add(wellTiersMesh, totemsMesh, totemCapsMesh);
    this.group.add(cornerGroup);
  }

  /**
   * 180 Floating Kusama-style Suspended Amber-Gold & Emerald Crystal Lanterns (1 InstancedMesh!)
   * shimmering throughout the North Prism Archway, East Crystal Forest, and Corner Pavilions.
   */
  private buildSuspendedKusamaLanterns(): void {
    const lanternCount = this.lanternTotalCount;
    const lanternGeo = new THREE.OctahedronGeometry(0.46, 1);
    const lanternMat = createFloatingOrbShaderMaterial(this.uniforms, {
      bobAmplitude: 0.45,
      pulseScale: 0.35,
      opacity: 0.92,
    });

    const mesh = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternCount);
    mesh.name = 'KusamaSuspendedMirrorLanterns';
    mesh.frustumCulled = false;

    const primary = new THREE.Color(this.palette.primaryHex);
    const secondary = new THREE.Color(this.palette.secondaryHex);
    const accent = new THREE.Color(this.palette.accentHex);

    for (let i = 0; i < lanternCount; i++) {
      let x = 0;
      let y = 5;
      let z = 0;

      if (i < 72) {
        // Lining the North Kaleidoscope Prism Archway in double starry ribbons
        const side = i % 2 === 0 ? 1 : -1;
        const idx = Math.floor(i / 2);
        z = -66 - (idx / 36) * 98;
        x = side * (6.2 + ((idx * 17) % 10) * 1.15);
        y = 3.2 + ((idx * 23) % 14);
      } else if (i < 128) {
        // Drifting through the East Crystal Forest & South Monument Promenade
        const j = i - 72;
        if (j < 32) {
          x = 70 + ((j * 19) % 92);
          z = (((j * 29) % 110) - 55);
          y = 3.5 + ((j * 13) % 16);
        } else {
          const k = j - 32;
          x = (k % 2 === 0 ? 1 : -1) * (10 + ((k * 11) % 34));
          z = 68 + (k / 24) * 95;
          y = 4.2 + ((k * 17) % 16);
        }
      } else {
        // Hovering above the 4 Corner Satellite Infinity Wells & West Mirror Sea
        const j = i - 128;
        if (j < 32) {
          const corner = CORNER_WELL_CENTERS[j % 4];
          const a = (Math.floor(j / 4) / 8) * Math.PI * 2;
          const rad = 5.0 + (j % 3) * 3.5;
          x = corner.x + Math.cos(a) * rad;
          z = corner.z + Math.sin(a) * rad;
          y = 4.0 + ((j * 7) % 12);
        } else {
          const k = j - 32;
          x = -68 - ((k * 17) % 96);
          z = (((k * 31) % 96) - 48);
          y = 3.0 + ((k * 11) % 12);
        }
      }

      const scale = 0.55 + ((i * 19) % 10) * 0.095;
      const phase = ((i * 37) % 100) * 0.0628;

      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, phase, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      const pick = i % 3;
      _col.copy(pick === 0 ? primary : pick === 1 ? secondary : accent);
      mesh.setColorAt(i, _col);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.lanternInstanced = mesh;
    this.group.add(mesh);
  }

  /**
   * 180 Animated Luminous Prismatic Swarm Creatures (teamLab-inspired crystal butterflies
   * & light-mantas in 1 InstancedMesh with GPU wing-flutter shader!) gliding gracefully across
   * the West Mirror Sea, North Prism Archway, East Crystal Forest, South Observatory, and Corner Wells.
   */
  private buildLuminousPrismaticSwarms(): void {
    const swarmCount = 180;
    // Stylized diamond double-wing butterfly / luminous manta silhouette
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.55);
    wingShape.lineTo(0.95, 0.25);
    wingShape.lineTo(0.45, -0.15);
    wingShape.lineTo(0.75, -0.58);
    wingShape.lineTo(0, -0.22);
    wingShape.lineTo(-0.75, -0.58);
    wingShape.lineTo(-0.45, -0.15);
    wingShape.lineTo(-0.95, 0.25);
    wingShape.closePath();

    const wingGeo = new THREE.ShapeGeometry(wingShape);
    wingGeo.rotateX(-Math.PI / 2);

    const swarmMat = createLuminousSwarmMaterial(this.uniforms);
    const mesh = new THREE.InstancedMesh(wingGeo, swarmMat, swarmCount);
    mesh.name = 'LuminousPrismaticSwarms';
    mesh.frustumCulled = false;

    const primary = new THREE.Color(this.palette.primaryHex);
    const secondary = new THREE.Color(this.palette.secondaryHex);
    const accent = new THREE.Color(this.palette.accentHex);

    const zoneCenters: Array<[number, number]> = [
      [-114, 0], // West Mirror Sea school
      [0, -112], // North Prism Archway ribbon
      [118, 0], // East Crystal Forest school
      [0, 142], // South Geodesic Observatory halo
      [108, -108], // NE Corner Well
      [-108, -108], // NW Corner Well
      [108, 108], // SE Corner Well
      [-108, 108], // SW Corner Well
    ];

    this.swarmSpecs = [];
    for (let i = 0; i < swarmCount; i++) {
      const zoneIdx = i % zoneCenters.length;
      const [cx, cz] = zoneCenters[zoneIdx];
      const orbitRadius = 10 + ((i * 17) % 34);
      const baseY = 2.6 + ((i * 11) % 14);
      const speed = (0.18 + ((i * 7) % 9) * 0.025) * (i % 2 === 0 ? 1 : -1);
      const phase = (i / swarmCount) * Math.PI * 2 * 5;
      const scale = 0.72 + ((i * 13) % 10) * 0.095;

      this.swarmSpecs.push({ zone: zoneIdx, orbitRadius, baseY, speed, phase, scale, cx, cz });

      _dummy.position.set(cx + Math.cos(phase) * orbitRadius, baseY, cz + Math.sin(phase) * orbitRadius);
      _dummy.rotation.set(0, -phase, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      const pick = i % 3;
      _col.copy(pick === 0 ? secondary : pick === 1 ? primary : accent);
      mesh.setColorAt(i, _col);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.swarmInstanced = mesh;
    this.group.add(mesh);
  }

  /**
   * Helper: Builds a walkable elevated Obsidian-and-Gold Infinity Portal Shrine housing
   * a monumental 24-layer true-parallax Kusama Infinity Corridor framed by twin crystal beacons.
   */
  private createInfinityPortalShrine(opts: {
    name: string;
    position: THREE.Vector3;
    rotationY: number;
    terraceHeight: number;
    terraceRadius: number;
    portalWidth: number;
    portalHeight: number;
    archSides: number;
    accentBias: number;
  }): THREE.Group {
    const group = new THREE.Group();
    group.name = opts.name;
    group.position.copy(opts.position);
    group.rotation.y = opts.rotationY;

    // Elevated hexagonal obsidian terrace with golden bevel rim
    const terrace = new THREE.Mesh(
      new THREE.CylinderGeometry(opts.terraceRadius, opts.terraceRadius + 2.5, opts.terraceHeight, 6),
      this.obsidianMat,
    );
    terrace.position.y = opts.terraceHeight * 0.5;
    group.add(terrace);

    const terraceRim = new THREE.Mesh(
      new THREE.TorusGeometry(opts.terraceRadius - 0.2, 0.22, 8, 6),
      this.goldMat,
    );
    terraceRim.rotation.x = Math.PI / 2;
    terraceRim.position.y = opts.terraceHeight + 0.06;
    group.add(terraceRim);

    // 24-layer true-parallax Kusama Infinity Portal Mirror Wall
    const portalMat = createInfinityPortalTunnelMaterial(this.uniforms, {
      archSides: opts.archSides,
      accentBias: opts.accentBias,
    });
    const portalMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(opts.portalWidth, opts.portalHeight),
      portalMat,
    );
    portalMesh.position.set(0, opts.terraceHeight + opts.portalHeight * 0.5 + 0.4, -3.5);
    portalMesh.name = `${opts.name}_PortalMirror`;
    group.add(portalMesh);

    // Sculpted brushed-gold portal surround frame
    const halfW = opts.portalWidth * 0.5;
    const frameY = opts.terraceHeight + opts.portalHeight * 0.5 + 0.4;
    const pillarGeo = new THREE.BoxGeometry(1.15, opts.portalHeight + 1.4, 1.35);
    const beamGeo = new THREE.BoxGeometry(opts.portalWidth + 2.4, 1.15, 1.35);

    const leftPillar = new THREE.Mesh(pillarGeo, this.goldMat);
    leftPillar.position.set(-halfW - 0.55, frameY, -3.5);
    const rightPillar = new THREE.Mesh(pillarGeo, this.goldMat);
    rightPillar.position.set(halfW + 0.55, frameY, -3.5);
    const topBeam = new THREE.Mesh(beamGeo, this.goldMat);
    topBeam.position.set(0, frameY + opts.portalHeight * 0.5 + 0.55, -3.5);
    const botBeam = new THREE.Mesh(beamGeo, this.goldMat);
    botBeam.position.set(0, opts.terraceHeight + 0.45, -3.5);
    group.add(leftPillar, rightPillar, topBeam, botBeam);

    // Twin flanking iridescent crystal beacon obelisks
    const beaconShaftGeo = new THREE.CylinderGeometry(0.65, 1.15, 13.5, 6);
    const beaconTipGeo = new THREE.ConeGeometry(0.65, 3.2, 6);
    for (const side of [-1, 1]) {
      const bx = side * (halfW + 4.4);
      const shaft = new THREE.Mesh(beaconShaftGeo, this.crystalMat);
      shaft.position.set(bx, opts.terraceHeight + 6.75, 1.8);
      const tip = new THREE.Mesh(beaconTipGeo, this.crystalMat);
      tip.position.set(bx, opts.terraceHeight + 15.1, 1.8);
      group.add(shaft, tip);
    }

    return group;
  }

  /**
   * Accurate walkable elevation query across every arched crystal bridge, Monument Valley staircase,
   * elevated Geodesic Prism Observatory, Infinity Portal Shrine terrace, hexagonal stepping stone,
   * and Corner Satellite Infinity Well glass floor!
   */
  getGroundHeight(x: number, z: number): number {
    let h = 0.0;

    // 1) 4 Walkable Arched Crystal Bridges (r = 26..62 along N, S, E, W)
    if (Math.abs(x) <= 4.1 && z <= -26 && z >= -62) {
      const t = (-z - 26) / 36;
      h = Math.max(h, Math.sin(t * Math.PI) * 2.6);
    }
    if (Math.abs(x) <= 4.1 && z >= 26 && z <= 62) {
      const t = (z - 26) / 36;
      h = Math.max(h, Math.sin(t * Math.PI) * 2.6);
    }
    if (Math.abs(z) <= 4.1 && x >= 26 && x <= 62) {
      const t = (x - 26) / 36;
      h = Math.max(h, Math.sin(t * Math.PI) * 2.6);
    }
    if (Math.abs(z) <= 4.1 && x <= -26 && x >= -62) {
      const t = (-x - 26) / 36;
      h = Math.max(h, Math.sin(t * Math.PI) * 2.6);
    }

    // 2) North Infinity Portal Shrine Terrace at (0, 0, -178)
    const dNorth = Math.hypot(x, z + 178);
    if (dNorth <= 22.5) {
      const ramp = dNorth <= 19.5 ? 1.0 : Math.max(0, (22.5 - dNorth) / 3.0);
      h = Math.max(h, ramp * 1.8);
    }

    // 3) South Monument Valley Staircase Ramp (z = 108..128) & Geodesic Prism Observatory (0, 0, 152)
    if (Math.abs(x) <= 6.2 && z >= 107 && z <= 130) {
      const t = THREE.MathUtils.clamp((z - 108) / 20, 0, 1);
      h = Math.max(h, t * 4.2);
    }
    const dSouth = Math.hypot(x, z - 152);
    if (dSouth <= 24.0) {
      const ramp = dSouth <= 21.5 ? 1.0 : Math.max(0, (24.0 - dSouth) / 2.5);
      h = Math.max(h, ramp * 4.2);
    }

    // 4) East Infinity Portal Shrine Terrace at (178, 0, 0)
    const dEast = Math.hypot(x - 178, z);
    if (dEast <= 22.5) {
      const ramp = dEast <= 19.5 ? 1.0 : Math.max(0, (22.5 - dEast) / 3.0);
      h = Math.max(h, ramp * 1.8);
    }

    // 5) West Eclipse Mirror Pavilion Terrace at (-168, 0, 0)
    const dWest = Math.hypot(x + 168, z);
    if (dWest <= 24.0) {
      const ramp = dWest <= 21.0 ? 1.0 : Math.max(0, (24.0 - dWest) / 3.0);
      h = Math.max(h, ramp * 2.0);
    }

    // 6) West Mirror Sea Hexagonal Stepping Stones
    for (let i = 0; i < this.steppingStones.length; i++) {
      const s = this.steppingStones[i];
      if (Math.hypot(x - s.x, z - s.z) <= s.radius) {
        h = Math.max(h, s.y);
      }
    }

    // 7) 4 Corner Satellite Infinity Well Pavilions at (Â±108, Â±108)
    for (let c = 0; c < CORNER_WELL_CENTERS.length; c++) {
      const cw = CORNER_WELL_CENTERS[c];
      if (Math.hypot(x - cw.x, z - cw.z) <= 16.0) {
        h = Math.max(h, 0.36);
      }
    }

    return h;
  }

  setReflectionIntensity(intensity: number): void {
    const c = Math.max(0.2, Math.min(1.0, intensity));
    this.goldMat.envMapIntensity = 1.1 + c * 1.5;
    this.crystalMat.envMapIntensity = 1.2 + c * 1.65;
    this.obsidianMat.envMapIntensity = 1.1 + c * 1.4;
    this.glassDeckMat.envMapIntensity = 1.2 + c * 1.5;
  }

  applyPalette(palette: KaleidoscopePalette): void {
    this.goldMat.color.set(palette.metalHex);
    this.crystalMat.color.set(palette.crystalHex);
    this.crystalMat.emissive.set(palette.crystalEmissiveHex);
    this.glassDeckMat.color.set(palette.floorTintHex);
    if (this.geodesicLineMat) {
      this.geodesicLineMat.color.set(palette.primaryHex);
    }

    const primary = new THREE.Color(palette.primaryHex);
    const secondary = new THREE.Color(palette.secondaryHex);
    const accent = new THREE.Color(palette.accentHex);

    if (this.lanternInstanced) {
      for (let i = 0; i < this.lanternTotalCount; i++) {
        const pick = i % 3;
        _col.copy(pick === 0 ? primary : pick === 1 ? secondary : accent);
        this.lanternInstanced.setColorAt(i, _col);
      }
      if (this.lanternInstanced.instanceColor) {
        this.lanternInstanced.instanceColor.needsUpdate = true;
      }
    }

    if (this.swarmInstanced) {
      for (let i = 0; i < this.swarmSpecs.length; i++) {
        const pick = i % 3;
        _col.copy(pick === 0 ? secondary : pick === 1 ? primary : accent);
        this.swarmInstanced.setColorAt(i, _col);
      }
      if (this.swarmInstanced.instanceColor) {
        this.swarmInstanced.instanceColor.needsUpdate = true;
      }
    }

    if (this.cornerWellTierInstanced) {
      for (let i = 0; i < this.cornerWellTierInstanced.count; i++) {
        const t = i % 10;
        _col.copy(t % 3 === 0 ? primary : t % 3 === 1 ? secondary : accent);
        this.cornerWellTierInstanced.setColorAt(i, _col);
      }
      if (this.cornerWellTierInstanced.instanceColor) {
        this.cornerWellTierInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  setQualityTier(tier: QualityTier): void {
    this.activeSwarmCount = tier === 'low' ? 84 : tier === 'medium' ? 132 : this.swarmSpecs.length;
    if (this.swarmInstanced) {
      this.swarmInstanced.count = this.activeSwarmCount;
    }
    if (this.lanternInstanced) {
      this.lanternInstanced.count =
        tier === 'low' ? 96 : tier === 'medium' ? 140 : this.lanternTotalCount;
    }
  }

  private updateBatchedChandeliers(t: number): void {
    if (!this.chandelierRingsInstanced || !this.chandelierDropsInstanced) return;
    let ringIdx = 0;
    let dropIdx = 0;

    for (let c = 0; c < this.chandelierCenters.length; c++) {
      const [cx, cz] = this.chandelierCenters[c];
      const baseY = 19.5 + Math.sin(t * 0.9 + c * 1.1) * 0.45;
      const rotY = t * (c % 2 === 0 ? 0.24 : -0.2);

      for (let tier = 0; tier < 3; tier++) {
        const ringR = 5.2 - tier * 1.45;
        const yOff = baseY - tier * 2.2;
        _dummy.position.set(cx, yOff, cz);
        _dummy.rotation.set(0, rotY, 0);
        _dummy.scale.set(ringR, 1.0, ringR);
        _dummy.updateMatrix();
        this.chandelierRingsInstanced.setMatrixAt(ringIdx++, _dummy.matrix);

        const count = 8 - tier * 2;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + rotY;
          _dummy.position.set(cx + Math.cos(a) * ringR, yOff - 1.35, cz + Math.sin(a) * ringR);
          _dummy.rotation.set(0, -a, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.chandelierDropsInstanced.setMatrixAt(dropIdx++, _dummy.matrix);
        }
      }
    }

    this.chandelierRingsInstanced.instanceMatrix.needsUpdate = true;
    this.chandelierDropsInstanced.instanceMatrix.needsUpdate = true;
  }

  update(elapsed: number, speed: number, pulseIntensity: number): void {
    const t = elapsed * speed;

    // 1) Gently rotate batched Crystal Chandeliers in the East Crystal Forest (2 InstancedMeshes!)
    this.updateBatchedChandeliers(t);

    // 2) Counter-rotate the monumental Eclipse Pavilion celestial rings in the West Mirror Sea
    if (this.eclipseRings.length >= 3) {
      this.eclipseRings[0].rotation.x = t * 0.14;
      this.eclipseRings[1].rotation.z = -t * 0.22;
      this.eclipseRings[2].rotation.x = -t * 0.18;
      this.eclipseRings[2].rotation.z = t * 0.12;
    }

    // 3) Rotate Geodesic Prism Observatory inner dome crown in the South District
    if (this.geodesicCrownGroup) {
      this.geodesicCrownGroup.rotation.y = t * 0.085;
    }

    // 4) Pulse gold/crystal emissive warmth smoothly
    //    (The 180 suspended Kusama lanterns animate 100% on the GPU vertex shader!)
    this.crystalMat.emissiveIntensity = 0.48 + 0.16 * Math.sin(t * 1.3) + pulseIntensity * 0.85;
    this.goldMat.emissiveIntensity = 0.25 + pulseIntensity * 0.72;

    // 5) Glide Luminous Prismatic Swarm butterflies/mantas along curving harmonic trajectories
    if (this.swarmInstanced) {
      const surgeBoost = 1.0 + pulseIntensity * 0.3;
      const limit = Math.min(this.activeSwarmCount, this.swarmSpecs.length);
      for (let i = 0; i < limit; i++) {
        const s = this.swarmSpecs[i];
        const ang = s.phase + t * s.speed;
        const rad = s.orbitRadius + Math.sin(t * 0.65 + s.phase * 2.0) * 4.5;
        const x = s.cx + Math.cos(ang) * rad;
        const z = s.cz + Math.sin(ang) * rad;
        const y = s.baseY + Math.sin(t * 1.35 + s.phase * 3.0) * 1.85;

        // Tangent heading along orbital path
        const dirSign = s.speed >= 0 ? 1 : -1;
        const heading = Math.atan2(Math.cos(ang) * dirSign, -Math.sin(ang) * dirSign);

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(
          Math.sin(t * 1.35 + s.phase * 3.0) * 0.16,
          heading,
          Math.cos(t * 0.8 + s.phase) * 0.22,
        );
        _dummy.scale.setScalar(s.scale * surgeBoost);
        _dummy.updateMatrix();
        this.swarmInstanced.setMatrixAt(i, _dummy.matrix);
      }
      this.swarmInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.lanternInstanced = null;
    this.swarmInstanced = null;
    this.swarmSpecs = [];
    this.chandelierCenters = [];
    this.chandelierRingsInstanced = null;
    this.chandelierDropsInstanced = null;
    this.eclipseRings = [];
    this.geodesicCrownGroup = null;
    this.geodesicLineMat = null;
    this.cornerWellTierInstanced = null;
    this.steppingStones = [];
  }
}
