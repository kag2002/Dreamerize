import * as THREE from 'three';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import type { QualityTier } from '../../framework/types';
import { InfinityReflector, InfinityReflectorScheduler } from './InfinityReflector';
import type { KaleidoscopePalette } from './palettes';
import {
  createBrushedGoldMaterial,
  createFloatingOrbShaderMaterial,
  createInfinityWellLayerMaterial,
  createMirrorPlaneShaderMaterial,
  createObsidianStoneMaterial,
  createPrismChamberWallMaterial,
  createSacredGeometryOverlayMaterial,
  type KaleidoscopeSymmetryFolds,
  type KaleidoscopeUniforms,
} from './PrismaticMaterials';

export const CHAMBER_RADIUS = 232;
// Authentic cathedral height (46m) so the real Ceiling Mirror and Wall Mirrors fill the viewer's sightlines
// while giving ample vertical clearance for 30m crystal spires, chandeliers, and the Geodesic Observatory.
export const CHAMBER_HEIGHT = 46;
const WELL_TIERS_PER_SIDE = 24;
const TOTAL_WELL_TIERS = WELL_TIERS_PER_SIDE * 2;
const CHAMBER_SIDES = 6; // True 6-sided Hexagonal Kaleidoscope Real-Mirror Cathedral
const LIGHT_CURTAIN_COUNT = 600;

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export interface InfinityChamberOptions {
  renderer?: THREE.WebGLRenderer | null;
  palette: KaleidoscopePalette;
  uniforms: KaleidoscopeUniforms;
  envMap: THREE.Texture | null;
}

/**
 * InfinityChamber (Real Multi-Bounce Recursive Infinity Mirror Cathedral):
 *  - REAL Ping-Pong `InfinityReflector` Floor (y = 0, r = 10.6..232m, corner wells cut open).
 *  - REAL Ping-Pong `InfinityReflector` Ceiling (y = 46m, FrontSide facing DOWN so inside you see
 *    crisp real-time upside-down reflections + infinite Floor<->Ceiling ping-pong, while Aerial 90 deg
 *    from above sees cleanly through!).
 *  - REAL Ping-Pong `InfinityReflector` Hexagonal Cathedral Perimeter Walls (6 monumental mirror walls
 *    facing inward, scheduled at 60 FPS via `InfinityReflectorScheduler`).
 *  - REAL Ping-Pong `InfinityReflector` Inner Kusama Mirror Cloister: 4 towering 20m x 30m diagonal
 *    real-mirror monoliths at r = 38m framing the Obsidian Core & Teal Crystals so right from spawn
 *    opposing wall mirrors reflect each other and all 3D geometry into live infinity!
 *  - 600 Suspended Kusama & teamLab Vertical Light-Crystal Curtain Orbs hanging from the 46m mirror
 *    ceiling down into the walkable space, multiplying into thousands of luminous stars across every mirror.
 *  - 48-Tier Instanced Vertical Infinity Well (-96m below floor & +49..+142m above ceiling).
 */
export class InfinityChamber {
  readonly group = new THREE.Group();
  readonly mirrorScheduler: InfinityReflectorScheduler;

  private floorReflector: InfinityReflector | null = null;
  private ceilingReflector: InfinityReflector | null = null;
  private wallReflectors: InfinityReflector[] = [];

  private floorFallbackMesh: THREE.Mesh | null = null;
  private ceilingFallbackMesh: THREE.Mesh | null = null;
  private sacredFloorOverlay: THREE.Mesh | null = null;
  private ceilingSacredOverlay: THREE.Mesh | null = null;

  private wellHaloRings: THREE.InstancedMesh | null = null;
  private wellSacredFrames: THREE.InstancedMesh | null = null;
  private wellCoreEchoes: THREE.InstancedMesh | null = null;
  private wellTierY: number[] = [];

  private neonSeamMat: THREE.MeshBasicMaterial | null = null;
  private outerSkirtMat: THREE.MeshBasicMaterial | null = null;
  private lightCurtainInstanced: THREE.InstancedMesh | null = null;
  private lightCurtainColorSlots: number[] = [];

  private goldMat: THREE.MeshPhysicalMaterial;
  private obsidianMat: THREE.MeshPhysicalMaterial;
  private readonly sharedUniforms: KaleidoscopeUniforms;
  private readonly canUseRealReflectors: boolean;
  private readonly isSoftwareGl: boolean;
  private currentReflectivity = 0.9;

  constructor(options: InfinityChamberOptions) {
    this.group.name = 'InfinityMirrorChamber';
    this.sharedUniforms = options.uniforms;
    this.canUseRealReflectors = Boolean(options.renderer && !isHeadlessRenderer(options.renderer));
    this.isSoftwareGl = typeof document !== 'undefined' ? false : false;
    this.mirrorScheduler = new InfinityReflectorScheduler(this.isSoftwareGl ? 2 : 4);

    this.goldMat = createBrushedGoldMaterial(options.palette, options.envMap);
    this.obsidianMat = createObsidianStoneMaterial(options.envMap);

    this.buildDualMirrorPlanes(options.palette);
    this.buildCentralSanctuaryWalkway();
    this.buildInnerKusamaMirrorCloister(options.palette);
    this.buildVerticalInfinityWell(options.palette);
    this.buildHexagonalCathedralMirrorWalls(options.palette);
    this.buildHangingCrystalLightCurtains(options.palette);
  }

  private buildDualMirrorPlanes(palette: KaleidoscopePalette): void {
    const floorTexSize = this.isSoftwareGl ? 320 : 640;
    const ceilTexSize = this.isSoftwareGl ? 320 : 576;

    // 1) REAL Ping-Pong Mirror Floor (y = 0, r = 10.6..232m, corner wells cut open)
    const floorRingGeo = new THREE.RingGeometry(10.6, CHAMBER_RADIUS, 72, 1);

    if (this.canUseRealReflectors) {
      const floorRefl = new InfinityReflector(floorRingGeo, {
        textureWidth: floorTexSize,
        textureHeight: floorTexSize,
        multisample: 0,
        textureType: THREE.UnsignedByteType,
        clipBias: 0.004,
        mirrorTint: palette.mirrorTintHex,
        bgTint: palette.bgHex,
        reflectivity: this.currentReflectivity,
        holeRadius: 10.55,
        cutCornerWells: true,
        priority: 'always',
        cameraPosUniform: this.sharedUniforms.uCameraPos,
      });
      floorRefl.rotation.x = -Math.PI / 2;
      floorRefl.position.y = 0.0;
      floorRefl.name = 'ObsidianReflectorFloor';
      this.floorReflector = floorRefl;
      this.mirrorScheduler.register(floorRefl);
      this.group.add(floorRefl);
    } else {
      const fallbackMat = createMirrorPlaneShaderMaterial(this.sharedUniforms, {
        isCeiling: false,
        maxRadius: CHAMBER_RADIUS,
      });
      const fallbackMesh = new THREE.Mesh(floorRingGeo, fallbackMat);
      fallbackMesh.rotation.x = -Math.PI / 2;
      fallbackMesh.position.y = 0.0;
      fallbackMesh.name = 'ObsidianMirrorFloorFallback';
      this.floorFallbackMesh = fallbackMesh;
      this.group.add(fallbackMesh);
    }

    // Outer perimeter skirt (r = 231..265m)
    const outerSkirtGeo = new THREE.RingGeometry(CHAMBER_RADIUS - 1.0, 265, 48, 1);
    this.outerSkirtMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.bgHex),
    });
    const outerSkirt = new THREE.Mesh(outerSkirtGeo, this.outerSkirtMat);
    outerSkirt.rotation.x = -Math.PI / 2;
    outerSkirt.position.y = -0.05;
    this.group.add(outerSkirt);

    // 2) Floating Emissive Sacred Geometry Floor Overlay at y = 0.03 (with live footstep ripples!)
    const sacredFloorGeo = new THREE.CircleGeometry(CHAMBER_RADIUS - 1.5, 72);
    const sacredFloorMat = createSacredGeometryOverlayMaterial(this.sharedUniforms, {
      radius: CHAMBER_RADIUS - 1.5,
    });
    this.sacredFloorOverlay = new THREE.Mesh(sacredFloorGeo, sacredFloorMat);
    this.sacredFloorOverlay.rotation.x = -Math.PI / 2;
    this.sacredFloorOverlay.position.y = 0.03;
    this.sacredFloorOverlay.name = 'SacredGeometryFloorOverlay';
    this.group.add(this.sacredFloorOverlay);

    // 3) REAL Ping-Pong Symmetrical Ceiling Mirror (y = 46m, FrontSide pointing DOWN so Aerial 90 deg sees straight through!)
    const ceilingRingGeo = new THREE.RingGeometry(10.6, CHAMBER_RADIUS, 72, 1);

    if (this.canUseRealReflectors) {
      const ceilRefl = new InfinityReflector(ceilingRingGeo, {
        textureWidth: ceilTexSize,
        textureHeight: ceilTexSize,
        multisample: 0,
        textureType: THREE.UnsignedByteType,
        clipBias: 0.004,
        mirrorTint: palette.mirrorTintHex,
        bgTint: palette.bgHex,
        reflectivity: this.currentReflectivity,
        holeRadius: 10.55,
        cutCornerWells: false,
        priority: 'always',
        cameraPosUniform: this.sharedUniforms.uCameraPos,
      });
      ceilRefl.rotation.x = Math.PI / 2; // Normal points -Y (DOWNWARD)
      ceilRefl.position.y = CHAMBER_HEIGHT;
      ceilRefl.name = 'SymmetricalCeilingMirror';
      this.ceilingReflector = ceilRefl;
      this.mirrorScheduler.register(ceilRefl);
      this.group.add(ceilRefl);
    } else {
      const ceilingMat = createMirrorPlaneShaderMaterial(this.sharedUniforms, {
        isCeiling: true,
        maxRadius: CHAMBER_RADIUS,
      });
      const ceilingFallback = new THREE.Mesh(ceilingRingGeo, ceilingMat);
      ceilingFallback.rotation.x = Math.PI / 2;
      ceilingFallback.position.y = CHAMBER_HEIGHT;
      ceilingFallback.name = 'SymmetricalCeilingMirror';
      this.ceilingFallbackMesh = ceilingFallback;
      this.group.add(ceilingFallback);
    }

    // Subtle sacred geometry ceiling halo just below the mirror ceiling (y = 45.82m, facing down)
    const ceilingSacredGeo = new THREE.CircleGeometry(CHAMBER_RADIUS - 2.0, 72);
    const ceilingSacredMat = createSacredGeometryOverlayMaterial(this.sharedUniforms, {
      radius: CHAMBER_RADIUS - 2.0,
    });
    this.ceilingSacredOverlay = new THREE.Mesh(ceilingSacredGeo, ceilingSacredMat);
    this.ceilingSacredOverlay.rotation.x = Math.PI / 2;
    this.ceilingSacredOverlay.position.y = CHAMBER_HEIGHT - 0.18;
    this.ceilingSacredOverlay.name = 'SacredGeometryCeilingOverlay';
    this.group.add(this.ceilingSacredOverlay);
  }

  private buildCentralSanctuaryWalkway(): void {
    const walkwayGroup = new THREE.Group();
    walkwayGroup.name = 'CentralSanctuaryRingWalkway';

    // Polished dark obsidian gallery ring framing the Vertical Infinity Well (r = 10.6..14.8m)
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 14.8, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 10.6, 0, Math.PI * 2, true);
    ringShape.holes.push(hole);

    const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.08,
      bevelSegments: 2,
      curveSegments: 36,
    });
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, this.obsidianMat);
    ringMesh.position.y = 0.02;
    walkwayGroup.add(ringMesh);

    const innerCollarGeo = new THREE.TorusGeometry(10.65, 0.12, 12, 64);
    const innerCollar = new THREE.Mesh(innerCollarGeo, this.goldMat);
    innerCollar.rotation.x = Math.PI / 2;
    innerCollar.position.y = 0.29;
    walkwayGroup.add(innerCollar);

    const outerCollarGeo = new THREE.TorusGeometry(14.8, 0.11, 10, 64);
    const outerCollar = new THREE.Mesh(outerCollarGeo, this.goldMat);
    outerCollar.rotation.x = Math.PI / 2;
    outerCollar.position.y = 0.27;
    walkwayGroup.add(outerCollar);

    // Upper ceiling well aperture golden collar framing the opening into the upper infinity well
    const ceilingCollar = new THREE.Mesh(new THREE.TorusGeometry(10.65, 0.2, 12, 64), this.goldMat);
    ceilingCollar.rotation.x = Math.PI / 2;
    ceilingCollar.position.y = CHAMBER_HEIGHT - 0.15;
    walkwayGroup.add(ceilingCollar);

    // Translucent tempered mirror glass disc spanning the central well
    const glassDiscGeo = new THREE.CircleGeometry(10.55, 48);
    const glassDiscMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c2830'),
      metalness: 0.12,
      roughness: 0.04,
      transparent: true,
      opacity: 0.14,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const glassDisc = new THREE.Mesh(glassDiscGeo, glassDiscMat);
    glassDisc.rotation.x = -Math.PI / 2;
    glassDisc.position.y = 0.18;
    walkwayGroup.add(glassDisc);

    // 8 brushed-gold radial compass inlays radiating across the 464m chamber
    const stripGeo = new THREE.BoxGeometry(0.48, 0.03, 198.0);
    const stripInstanced = new THREE.InstancedMesh(stripGeo, this.goldMat, 8);
    stripInstanced.name = 'GoldCompassWalkways';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      _dummy.position.set(Math.sin(a) * 114, 0.025, Math.cos(a) * 114);
      _dummy.rotation.set(0, a, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      stripInstanced.setMatrixAt(i, _dummy.matrix);
    }
    stripInstanced.instanceMatrix.needsUpdate = true;
    walkwayGroup.add(stripInstanced);

    this.group.add(walkwayGroup);
  }

  /**
   * Inner Kusama Mirror Cloister:
   * 4 monumental diagonal real-mirror monolith walls standing at r = 38m along 45, 135, 225, 315 deg
   * (between the 4 cardinal bridges so walkable pathways remain 100% open!).
   * Each monolith has a 20m x 30m real double-buffered `InfinityReflector` facing inward toward the
   * Obsidian Core & opposing mirrors â€” creating immediate, vivid, multi-bounce real-scene wall
   * reflections right in front of the explorer!
   */
  private buildInnerKusamaMirrorCloister(palette: KaleidoscopePalette): void {
    const cloisterGroup = new THREE.Group();
    cloisterGroup.name = 'InnerKusamaMirrorCloister';

    const wallW = 20.0;
    const wallH = 30.0;
    const radius = 38.0;
    const mirrorTexW = this.isSoftwareGl ? 224 : 320;
    const mirrorTexH = this.isSoftwareGl ? 288 : 448;
    const diagonalAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    const fallbackWallMat = this.canUseRealReflectors
      ? null
      : createPrismChamberWallMaterial(this.sharedUniforms);

    const backingGeo = new THREE.BoxGeometry(wallW + 1.2, wallH + 1.2, 0.9);
    const frameSideGeo = new THREE.BoxGeometry(0.65, wallH + 1.6, 1.35);
    const frameTopGeo = new THREE.BoxGeometry(wallW + 2.0, 0.72, 1.35);
    const plinthGeo = new THREE.BoxGeometry(wallW + 2.8, 0.85, 2.8);

    for (let i = 0; i < diagonalAngles.length; i++) {
      const angle = diagonalAngles[i];
      const holder = new THREE.Group();
      holder.name = `KusamaCloisterMirrorWall_${i}`;
      holder.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      holder.lookAt(0, 0, 0);

      // Grounded obsidian stone plinth
      const plinth = new THREE.Mesh(plinthGeo, this.obsidianMat);
      plinth.position.set(0, 0.425, -0.3);
      holder.add(plinth);

      // Solid dark obsidian backing so the rear face looks architectural when walking around behind it
      const backing = new THREE.Mesh(backingGeo, this.obsidianMat);
      backing.position.set(0, wallH * 0.5 + 0.85, -0.55);
      holder.add(backing);

      // Brushed gold / chrome architectural surround frame
      const leftBar = new THREE.Mesh(frameSideGeo, this.goldMat);
      leftBar.position.set(-wallW * 0.5 - 0.35, wallH * 0.5 + 0.85, -0.1);
      const rightBar = new THREE.Mesh(frameSideGeo, this.goldMat);
      rightBar.position.set(wallW * 0.5 + 0.35, wallH * 0.5 + 0.85, -0.1);
      const topBar = new THREE.Mesh(frameTopGeo, this.goldMat);
      topBar.position.set(0, wallH + 1.2, -0.1);
      const botBar = new THREE.Mesh(frameTopGeo, this.goldMat);
      botBar.position.set(0, 0.95, -0.1);
      holder.add(leftBar, rightBar, topBar, botBar);

      // Front real-time Ping-Pong Mirror sheet facing inward (+Z in local lookAt space)
      const mirrorGeo = new THREE.PlaneGeometry(wallW, wallH);
      if (this.canUseRealReflectors) {
        const refl = new InfinityReflector(mirrorGeo, {
          textureWidth: mirrorTexW,
          textureHeight: mirrorTexH,
          multisample: 0,
          textureType: THREE.UnsignedByteType,
          clipBias: 0.005,
          mirrorTint: palette.mirrorTintHex,
          bgTint: palette.bgHex,
          reflectivity: this.currentReflectivity,
          bevelStrength: 0.35,
          priority: 'budgeted',
          cameraPosUniform: this.sharedUniforms.uCameraPos,
        });
        refl.position.set(0, wallH * 0.5 + 0.85, 0.04);
        refl.name = `KusamaCloisterReflector_${i}`;
        this.wallReflectors.push(refl);
        this.mirrorScheduler.register(refl);
        holder.add(refl);
      } else if (fallbackWallMat) {
        const fallback = new THREE.Mesh(mirrorGeo, fallbackWallMat);
        fallback.position.set(0, wallH * 0.5 + 0.85, 0.04);
        fallback.name = `KusamaCloisterReflectorFallback_${i}`;
        holder.add(fallback);
      }

      cloisterGroup.add(holder);
    }

    this.group.add(cloisterGroup);
  }

  private buildVerticalInfinityWell(palette: KaleidoscopePalette): void {
    // 24 tiers descending below y = 0 (-3.0m .. -96m) + 24 tiers ascending above the 46m ceiling (+49m .. +142m)
    const haloGeo = new THREE.TorusGeometry(10.4, 0.17, 10, 48);
    const haloMat = createInfinityWellLayerMaterial(this.sharedUniforms, {
      baseOpacity: 0.94,
      isCoreEcho: false,
      decayRate: 0.025,
    });

    const frameGeo = new THREE.TorusGeometry(8.2, 0.1, 6, 6);
    const frameMat = createInfinityWellLayerMaterial(this.sharedUniforms, {
      baseOpacity: 0.86,
      isCoreEcho: false,
      decayRate: 0.025,
    });

    const echoGeo = new THREE.IcosahedronGeometry(2.8, 2);
    const echoMat = createInfinityWellLayerMaterial(this.sharedUniforms, {
      baseOpacity: 0.56,
      isCoreEcho: true,
      decayRate: 0.026,
    });

    this.wellHaloRings = new THREE.InstancedMesh(haloGeo, haloMat, TOTAL_WELL_TIERS);
    this.wellHaloRings.name = 'VerticalInfinityWellHalos';
    this.wellHaloRings.frustumCulled = false;

    this.wellSacredFrames = new THREE.InstancedMesh(frameGeo, frameMat, TOTAL_WELL_TIERS);
    this.wellSacredFrames.name = 'VerticalInfinityWellFrames';
    this.wellSacredFrames.frustumCulled = false;

    this.wellCoreEchoes = new THREE.InstancedMesh(echoGeo, echoMat, TOTAL_WELL_TIERS);
    this.wellCoreEchoes.name = 'VerticalInfinityWellCoreEchoes';
    this.wellCoreEchoes.frustumCulled = false;

    this.wellTierY = [];
    for (let i = 0; i < TOTAL_WELL_TIERS; i++) {
      const isUpper = i >= WELL_TIERS_PER_SIDE;
      const tierIdx = isUpper ? i - WELL_TIERS_PER_SIDE : i;
      const y = isUpper ? CHAMBER_HEIGHT + 3.2 + tierIdx * 3.9 : -3.0 - tierIdx * 3.9;
      this.wellTierY.push(y);

      const scaleFactor = Math.max(0.38, 1.0 - tierIdx * 0.012);

      _dummy.position.set(0, y, 0);
      _dummy.rotation.set(Math.PI / 2, 0, tierIdx * 0.14);
      _dummy.scale.setScalar(scaleFactor);
      _dummy.updateMatrix();
      this.wellHaloRings.setMatrixAt(i, _dummy.matrix);

      _dummy.rotation.set(Math.PI / 2, 0, -tierIdx * 0.24);
      _dummy.scale.setScalar(scaleFactor * 0.96);
      _dummy.updateMatrix();
      this.wellSacredFrames.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(0, y, 0);
      _dummy.rotation.set(tierIdx * 0.2, tierIdx * 0.3, 0);
      _dummy.scale.setScalar(Math.max(0.3, 0.95 - tierIdx * 0.022));
      _dummy.updateMatrix();
      this.wellCoreEchoes.setMatrixAt(i, _dummy.matrix);
    }

    this.wellHaloRings.instanceMatrix.needsUpdate = true;
    this.wellSacredFrames.instanceMatrix.needsUpdate = true;
    this.wellCoreEchoes.instanceMatrix.needsUpdate = true;

    this.recolorVerticalWell(palette);
    this.group.add(this.wellHaloRings, this.wellSacredFrames, this.wellCoreEchoes);
  }

  private recolorVerticalWell(palette: KaleidoscopePalette): void {
    if (!this.wellHaloRings || !this.wellSacredFrames || !this.wellCoreEchoes) return;
    const primaryCol = new THREE.Color(palette.primaryHex);
    const secondaryCol = new THREE.Color(palette.secondaryHex);
    const accentCol = new THREE.Color(palette.accentHex);

    for (let i = 0; i < TOTAL_WELL_TIERS; i++) {
      const isUpper = i >= WELL_TIERS_PER_SIDE;
      const tierIdx = isUpper ? i - WELL_TIERS_PER_SIDE : i;
      const blendT = tierIdx % 2 === 0 ? 0.12 : 0.88;

      _tmpColor.copy(primaryCol).lerp(secondaryCol, blendT);
      if (tierIdx > 12) {
        _tmpColor.lerp(accentCol, 0.35);
      }
      this.wellHaloRings.setColorAt(i, _tmpColor);

      _tmpColor.copy(secondaryCol).lerp(primaryCol, tierIdx % 2 === 0 ? 0.85 : 0.15);
      this.wellSacredFrames.setColorAt(i, _tmpColor);
      this.wellCoreEchoes.setColorAt(i, _tmpColor);
    }

    if (this.wellHaloRings.instanceColor) this.wellHaloRings.instanceColor.needsUpdate = true;
    if (this.wellSacredFrames.instanceColor) this.wellSacredFrames.instanceColor.needsUpdate = true;
    if (this.wellCoreEchoes.instanceColor) this.wellCoreEchoes.instanceColor.needsUpdate = true;
  }

  /**
   * 6-Sided Hexagonal Kaleidoscope Real-Mirror Perimeter Walls (r = 228m, h = 46m):
   * Every single outer wall is a REAL double-buffered `InfinityReflector` planar mirror!
   * Scheduled by `InfinityReflectorScheduler` so visible walls reflect the entire 464m cathedral
   * and bounce reflections across the chamber with crisp brushed-gold corner ribs and neon seams.
   */
  private buildHexagonalCathedralMirrorWalls(palette: KaleidoscopePalette): void {
    const wallsGroup = new THREE.Group();
    wallsGroup.name = 'DodecagonalPrismChamberWalls'; // Preserved name for compatibility

    const wallRadius = CHAMBER_RADIUS - 2.0;
    const panelWidth = 2 * wallRadius * Math.sin(Math.PI / CHAMBER_SIDES) + 1.2;
    const apothem = wallRadius * Math.cos(Math.PI / CHAMBER_SIDES);
    const panelGeo = new THREE.PlaneGeometry(panelWidth, CHAMBER_HEIGHT, 1, 1);

    const wallTexW = this.isSoftwareGl ? 224 : 320;
    const wallTexH = this.isSoftwareGl ? 160 : 224;
    const fallbackMat = this.canUseRealReflectors
      ? null
      : createPrismChamberWallMaterial(this.sharedUniforms);

    for (let i = 0; i < CHAMBER_SIDES; i++) {
      const angle = (i / CHAMBER_SIDES) * Math.PI * 2;
      if (this.canUseRealReflectors) {
        const refl = new InfinityReflector(panelGeo, {
          textureWidth: wallTexW,
          textureHeight: wallTexH,
          multisample: 0,
          textureType: THREE.UnsignedByteType,
          clipBias: 0.008,
          mirrorTint: palette.mirrorTintHex,
          bgTint: palette.bgHex,
          reflectivity: this.currentReflectivity,
          bevelStrength: 0.25,
          priority: 'budgeted',
          cameraPosUniform: this.sharedUniforms.uCameraPos,
        });
        refl.position.set(Math.sin(angle) * apothem, CHAMBER_HEIGHT * 0.5, Math.cos(angle) * apothem);
        refl.lookAt(0, CHAMBER_HEIGHT * 0.5, 0);
        refl.name = `PerimeterMirrorWall_${i}`;
        this.wallReflectors.push(refl);
        this.mirrorScheduler.register(refl);
        wallsGroup.add(refl);
      } else if (fallbackMat) {
        const panel = new THREE.Mesh(panelGeo, fallbackMat);
        panel.position.set(Math.sin(angle) * apothem, CHAMBER_HEIGHT * 0.5, Math.cos(angle) * apothem);
        panel.lookAt(0, CHAMBER_HEIGHT * 0.5, 0);
        panel.name = `PerimeterMirrorWallFallback_${i}`;
        wallsGroup.add(panel);
      }
    }

    // Corner golden structural ribs & theme-tinted luminous neon light seams
    const ribGeo = new THREE.CylinderGeometry(0.85, 0.85, CHAMBER_HEIGHT, 6);
    const ribsInstanced = new THREE.InstancedMesh(ribGeo, this.goldMat, CHAMBER_SIDES);
    ribsInstanced.name = 'PrismWallGoldRibs';

    const neonStripGeo = new THREE.BoxGeometry(0.36, CHAMBER_HEIGHT - 1.0, 0.36);
    this.neonSeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.secondaryHex),
    });
    const neonInstanced = new THREE.InstancedMesh(neonStripGeo, this.neonSeamMat, CHAMBER_SIDES);
    neonInstanced.name = 'PrismWallNeonSeams';

    for (let i = 0; i < CHAMBER_SIDES; i++) {
      const cornerAngle = ((i + 0.5) / CHAMBER_SIDES) * Math.PI * 2;
      const cx = Math.sin(cornerAngle) * (wallRadius - 0.5);
      const cz = Math.cos(cornerAngle) * (wallRadius - 0.5);

      _dummy.position.set(cx, CHAMBER_HEIGHT * 0.5, cz);
      _dummy.rotation.set(0, cornerAngle, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ribsInstanced.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(
        Math.sin(cornerAngle) * (wallRadius - 1.5),
        CHAMBER_HEIGHT * 0.5,
        Math.cos(cornerAngle) * (wallRadius - 1.5),
      );
      _dummy.updateMatrix();
      neonInstanced.setMatrixAt(i, _dummy.matrix);
    }
    ribsInstanced.instanceMatrix.needsUpdate = true;
    neonInstanced.instanceMatrix.needsUpdate = true;
    wallsGroup.add(ribsInstanced, neonInstanced);

    // Lower, mid-gallery, and upper hexagonal cornice rings
    const corniceGeo = new THREE.TorusGeometry(wallRadius - 0.8, 0.82, 8, CHAMBER_SIDES);
    for (const y of [0.82, CHAMBER_HEIGHT * 0.5, CHAMBER_HEIGHT - 0.82]) {
      const cornice = new THREE.Mesh(corniceGeo, this.goldMat);
      cornice.rotation.x = Math.PI / 2;
      cornice.rotation.z = Math.PI / CHAMBER_SIDES;
      cornice.position.y = y;
      wallsGroup.add(cornice);
    }

    this.group.add(wallsGroup);
  }

  /**
   * 600 Suspended Kusama & teamLab Vertical Light-Crystal Curtain Orbs (1 InstancedMesh!):
   * Hanging in luminous vertical strings from the 46m Ceiling Mirror down to y = 3.2m across the
   * central cloister and diagonal mirror galleries â€” so when reflected in the Floor, Ceiling, and
   * 4 Cloister Wall Mirrors, they multiply into an endless 3D cosmos of glowing orbs!
   */
  private buildHangingCrystalLightCurtains(palette: KaleidoscopePalette): void {
    const orbGeo = new THREE.IcosahedronGeometry(0.24, 1);
    const orbMat = createFloatingOrbShaderMaterial(this.sharedUniforms, {
      bobAmplitude: 0.3,
      pulseScale: 0.45,
      opacity: 0.94,
    });

    const mesh = new THREE.InstancedMesh(orbGeo, orbMat, LIGHT_CURTAIN_COUNT);
    mesh.name = 'KusamaHangingLightCurtains';
    mesh.frustumCulled = false;

    this.lightCurtainColorSlots = [];
    // 75 vertical light strands x 8 glowing crystal beads per strand = 600 suspended orbs
    const strandCount = 75;
    const beadsPerStrand = LIGHT_CURTAIN_COUNT / strandCount;

    let idx = 0;
    for (let s = 0; s < strandCount; s++) {
      // Arrange strands in concentric Kusama constellations around the central hall (r = 16..76m)
      // keeping the 4 cardinal walkable avenues clear of low head-height orbs
      const goldenA = s * 2.3999632;
      const r = 17.0 + Math.sqrt(s / strandCount) * 62.0;
      const x = Math.cos(goldenA) * r;
      const z = Math.sin(goldenA) * r;

      // Avoid placing low beads directly on the 4 cardinal walkways
      const onWalkway = Math.abs(x) < 6.5 || Math.abs(z) < 6.5;
      const minY = onWalkway ? 10.5 : 3.4;

      for (let b = 0; b < beadsPerStrand; b++) {
        const frac = (b + 0.5) / beadsPerStrand;
        const baseY = minY + frac * (CHAMBER_HEIGHT - minY - 2.2);
        const scale = 0.65 + ((idx * 17) % 10) * 0.085;
        const phase = ((s * 29 + b * 43) % 100) * 0.0628;
        const colorSlot = (s + b) % 3;

        this.lightCurtainColorSlots.push(colorSlot);

        _dummy.position.set(x, baseY, z);
        _dummy.rotation.set(0, phase, 0);
        _dummy.scale.setScalar(scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(idx, _dummy.matrix);
        idx++;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    this.lightCurtainInstanced = mesh;
    this.recolorLightCurtains(palette);
    this.group.add(mesh);
  }

  private recolorLightCurtains(palette: KaleidoscopePalette): void {
    if (!this.lightCurtainInstanced) return;
    const primary = new THREE.Color(palette.primaryHex);
    const secondary = new THREE.Color(palette.secondaryHex);
    const accent = new THREE.Color(palette.accentHex);

    for (let i = 0; i < this.lightCurtainColorSlots.length; i++) {
      const slot = this.lightCurtainColorSlots[i];
      _tmpColor.copy(slot === 0 ? primary : slot === 1 ? secondary : accent);
      this.lightCurtainInstanced.setColorAt(i, _tmpColor);
    }
    if (this.lightCurtainInstanced.instanceColor) {
      this.lightCurtainInstanced.instanceColor.needsUpdate = true;
    }
  }

  prepareMirrorsForFrame(camera: THREE.Camera): void {
    this.mirrorScheduler.prepareFrame(camera);
  }

  applyPalette(palette: KaleidoscopePalette): void {
    this.goldMat.color.set(palette.metalHex);
    if (this.neonSeamMat) {
      this.neonSeamMat.color.set(palette.secondaryHex);
    }
    if (this.outerSkirtMat) {
      this.outerSkirtMat.color.set(palette.bgHex);
    }
    this.mirrorScheduler.applyAppearance({
      mirrorTint: palette.mirrorTintHex,
      bgTint: palette.bgHex,
      reflectivity: this.currentReflectivity,
    });
    this.recolorVerticalWell(palette);
    this.recolorLightCurtains(palette);
  }

  setReflectionIntensity(intensity: number): void {
    const clamped = Math.max(0.2, Math.min(1.0, intensity));
    this.currentReflectivity = 0.5 + clamped * 0.46;
    this.sharedUniforms.uReflectionIntensity.value = clamped;
    this.goldMat.envMapIntensity = 1.1 + clamped * 1.45;
    this.obsidianMat.envMapIntensity = 0.95 + clamped * 1.3;
    this.mirrorScheduler.applyAppearance({
      reflectivity: this.currentReflectivity,
    });
  }

  setSymmetryFolds(folds: KaleidoscopeSymmetryFolds): void {
    this.sharedUniforms.uSymmetryFolds.value = folds;
  }

  setQualityTier(tier: QualityTier): void {
    this.mirrorScheduler.setQualityTier(tier);
    if (this.lightCurtainInstanced) {
      this.lightCurtainInstanced.count =
        tier === 'low' ? 300 : tier === 'medium' ? 480 : LIGHT_CURTAIN_COUNT;
    }
  }

  getEstimatedMirrorVramBytes(): number {
    return this.mirrorScheduler.getEstimatedTotalVramBytes();
  }

  update(elapsed: number, speed: number): void {
    const t = elapsed * speed;

    // Gentle opposing harmonic rotation descending down & ascending up the 48-tier Vertical Infinity Well
    // (The 600 Kusama light curtain orbs animate 100% on the GPU vertex shader with zero CPU overhead!)
    if (this.wellSacredFrames && this.wellCoreEchoes) {
      for (let i = 0; i < TOTAL_WELL_TIERS; i++) {
        const isUpper = i >= WELL_TIERS_PER_SIDE;
        const tierIdx = isUpper ? i - WELL_TIERS_PER_SIDE : i;
        const y = this.wellTierY[i];
        const scaleFactor = Math.max(0.45, 1.0 - tierIdx * 0.014);
        const dir = tierIdx % 2 === 0 ? 1 : -1;

        _dummy.position.set(0, y, 0);
        _dummy.rotation.set(Math.PI / 2, 0, t * 0.18 * dir + tierIdx * 0.24);
        _dummy.scale.setScalar(scaleFactor * 0.96);
        _dummy.updateMatrix();
        this.wellSacredFrames.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(0, y + Math.sin(t * 0.9 + tierIdx * 0.45) * 0.24, 0);
        _dummy.rotation.set(t * 0.2 + tierIdx * 0.2, -t * 0.25 + tierIdx * 0.3, 0);
        _dummy.scale.setScalar(Math.max(0.35, 0.95 - tierIdx * 0.028));
        _dummy.updateMatrix();
        this.wellCoreEchoes.setMatrixAt(i, _dummy.matrix);
      }

      this.wellSacredFrames.instanceMatrix.needsUpdate = true;
      this.wellCoreEchoes.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mirrorScheduler.disposeAll();
    this.floorReflector = null;
    this.ceilingReflector = null;
    this.wallReflectors = [];
    this.floorFallbackMesh = null;
    this.ceilingFallbackMesh = null;
    this.sacredFloorOverlay = null;
    this.ceilingSacredOverlay = null;
    this.wellHaloRings = null;
    this.wellSacredFrames = null;
    this.wellCoreEchoes = null;
    this.lightCurtainInstanced = null;
    this.lightCurtainColorSlots = [];
    this.neonSeamMat = null;
    this.outerSkirtMat = null;
  }
}
