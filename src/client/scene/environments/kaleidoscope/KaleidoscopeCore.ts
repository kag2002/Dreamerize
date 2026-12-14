import * as THREE from 'three';
import type { QualityTier } from '../../framework/types';
import type { KaleidoscopePalette } from './palettes';
import {
  createBrushedGoldMaterial,
  createHeroCrystalPhysicalMaterial,
  createInstancedCrystalPhysicalMaterial,
  createObsidianCoreMaterial,
  createObsidianStoneMaterial,
  createPrismaticRimMaterial,
  createVolumetricGodRayMaterial,
  type KaleidoscopeSymmetryFolds,
  type KaleidoscopeUniforms,
} from './PrismaticMaterials';

const MAX_SYMMETRY_BRANCHES = 12;
const SPIRES_PER_CLUSTER = 8;
const MAX_CLUSTER_SPIRES = MAX_SYMMETRY_BRANCHES * SPIRES_PER_CLUSTER;
const PARTICLE_COUNT = 720;

const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();
const _tipOffset = new THREE.Vector3();

interface ClusterSpireTemplate {
  dx: number;
  dz: number;
  height: number;
  radius: number;
  tiltX: number;
  tiltZ: number;
  rotY: number;
}

const CLUSTER_SPIRE_TEMPLATES: ClusterSpireTemplate[] = [
  { dx: 0.0, dz: 0.0, height: 11.2, radius: 1.18, tiltX: 0.03, tiltZ: -0.02, rotY: 0.2 },
  { dx: 1.75, dz: 0.55, height: 8.4, radius: 0.88, tiltX: 0.16, tiltZ: -0.18, rotY: 0.9 },
  { dx: -1.65, dz: 0.95, height: 7.9, radius: 0.84, tiltX: 0.15, tiltZ: 0.22, rotY: 1.7 },
  { dx: -0.45, dz: -1.85, height: 8.8, radius: 0.94, tiltX: -0.2, tiltZ: 0.06, rotY: 2.3 },
  { dx: 1.45, dz: -1.55, height: 6.4, radius: 0.72, tiltX: -0.24, tiltZ: -0.18, rotY: 0.6 },
  { dx: -2.35, dz: -1.1, height: 5.9, radius: 0.68, tiltX: -0.18, tiltZ: 0.26, rotY: 1.2 },
  { dx: 0.35, dz: 2.15, height: 5.6, radius: 0.66, tiltX: 0.25, tiltZ: -0.05, rotY: 2.8 },
  { dx: 2.75, dz: -0.35, height: 4.5, radius: 0.56, tiltX: 0.08, tiltZ: -0.32, rotY: 0.4 },
];

interface HelicalParticleSpec {
  streamIndex: number;
  heightFrac: number;
  radialOffset: number;
  speed: number;
  phase: number;
  baseScale: number;
}

export interface KaleidoscopeCoreOptions {
  palette: KaleidoscopePalette;
  uniforms: KaleidoscopeUniforms;
  envMap: THREE.Texture | null;
  coreEnvMap: THREE.Texture | null;
  initialFolds?: KaleidoscopeSymmetryFolds;
}

/**
 * KaleidoscopeCore:
 *  1) Visual Climax Core: 360-degree reflective Obsidian Mirror Core + Prismatic Rim Fresnel shell +
 *     inner pulsing energy heart + 3 counter-rotating brushed-gold armillary gimbal rings +
 *     Volumetric Vertical God-Ray Light Beam piercing from the bottom of the Infinity Well to the ceiling.
 *  2) 3D Radial Symmetry (N = 6 / 8 / 12 live-switchable via InstancedMesh.count):
 *     - Inner Ring (r = 22m): Preserved & mirrored Teal-Emerald Crystal Clusters (hero transmissive
 *       MeshPhysicalMaterial cluster + N-fold mirrored InstancedMesh clusters).
 *     - Mid Ring (r = 46m): Counter-rotating floating mirrored prism pillars & beveled diamond shards.
 *     - Outer Ring (r = 82m): Monumental sacred-geometry crystal monolith arches.
 *  3) Kaleidoscopic Particle Streams: 720 helical orbital light-crystal streaks arranged in N-fold symmetry.
 */
export class KaleidoscopeCore {
  readonly group = new THREE.Group();
  readonly coreCenter = new THREE.Vector3(0, 8.2, 0);

  private activeFolds: KaleidoscopeSymmetryFolds;
  private readonly sharedUniforms: KaleidoscopeUniforms;

  // Centerpiece Visual Climax Core
  private coreSphereMesh: THREE.Mesh | null = null;
  private coreShellMesh: THREE.Mesh | null = null;
  private coreEnergyRings: THREE.Object3D[] = [];
  private armillaryRings: THREE.Object3D[] = [];

  // Materials kept for live reflection intensity / envMap updates
  private obsidianCoreMat: THREE.MeshPhysicalMaterial;
  private heroCrystalMat: THREE.MeshPhysicalMaterial;
  private instancedCrystalMat: THREE.MeshPhysicalMaterial;
  private goldMat: THREE.MeshPhysicalMaterial;
  private obsidianStoneMat: THREE.MeshPhysicalMaterial;

  // Radial N-fold InstancedMeshes (pre-allocated to MAX_SYMMETRY_BRANCHES = 12)
  private innerTierGroup = new THREE.Group();
  private midTierGroup = new THREE.Group();
  private outerTierGroup = new THREE.Group();

  private heroCrystalCluster: THREE.Group | null = null;
  private crystalPlinthsInstanced: THREE.InstancedMesh | null = null;
  private crystalShaftsInstanced: THREE.InstancedMesh | null = null;
  private crystalTipsInstanced: THREE.InstancedMesh | null = null;
  private crystalCuffsInstanced: THREE.InstancedMesh | null = null;

  private midShardsInstanced: THREE.InstancedMesh | null = null;
  private midShardRimsInstanced: THREE.InstancedMesh | null = null;
  private midGoldFramesInstanced: THREE.InstancedMesh | null = null;

  private outerPillarsInstanced: THREE.InstancedMesh | null = null;
  private outerCrownsInstanced: THREE.InstancedMesh | null = null;
  private outerGoldArchesInstanced: THREE.InstancedMesh | null = null;

  // Helical Particle Streams
  private particleInstanced: THREE.InstancedMesh | null = null;
  private particleSpecs: HelicalParticleSpec[] = [];
  private activeParticleCount = PARTICLE_COUNT;

  constructor(options: KaleidoscopeCoreOptions) {
    this.group.name = 'KaleidoscopeCoreSystem';
    this.sharedUniforms = options.uniforms;
    this.activeFolds = options.initialFolds ?? 6;

    this.obsidianCoreMat = createObsidianCoreMaterial(options.coreEnvMap ?? options.envMap);
    this.heroCrystalMat = createHeroCrystalPhysicalMaterial(options.envMap);
    this.instancedCrystalMat = createInstancedCrystalPhysicalMaterial(options.envMap);
    this.goldMat = createBrushedGoldMaterial(options.palette, options.envMap);
    this.obsidianStoneMat = createObsidianStoneMaterial(options.envMap);

    this.buildVisualClimaxCore();
    this.buildRadialSymmetryTiers();
    this.buildKaleidoscopicParticleStreams(options.palette);

    this.rebuildSymmetryInstances(this.activeFolds);
  }

  getCoreObjectForProbe(): THREE.Object3D | null {
    return this.coreSphereMesh;
  }

  setCoreEnvMap(texture: THREE.Texture | null): void {
    if (!texture) return;
    this.obsidianCoreMat.envMap = texture;
    this.obsidianCoreMat.needsUpdate = true;
  }

  setReflectionIntensity(intensity: number): void {
    const c = Math.max(0.2, Math.min(1.0, intensity));
    this.obsidianCoreMat.envMapIntensity = 1.2 + c * 1.8;
    this.heroCrystalMat.envMapIntensity = 1.1 + c * 1.6;
    this.instancedCrystalMat.envMapIntensity = 1.2 + c * 1.65;
    this.goldMat.envMapIntensity = 1.1 + c * 1.5;
  }

  setSymmetryFolds(folds: KaleidoscopeSymmetryFolds): void {
    if (this.activeFolds === folds) return;
    this.activeFolds = folds;
    this.rebuildSymmetryInstances(folds);
  }

  setQualityTier(tier: QualityTier): void {
    this.activeParticleCount = tier === 'low' ? 220 : tier === 'medium' ? 420 : PARTICLE_COUNT;
    if (this.particleInstanced) {
      this.particleInstanced.count = this.activeParticleCount;
    }
  }

  applyPalette(palette: KaleidoscopePalette): void {
    this.goldMat.color.set(palette.metalHex);
    this.heroCrystalMat.color.set(palette.crystalHex);
    this.heroCrystalMat.emissive.set(palette.crystalEmissiveHex);
    this.heroCrystalMat.attenuationColor.set(palette.crystalEmissiveHex);
    this.instancedCrystalMat.color.set(palette.crystalHex);
    this.instancedCrystalMat.emissive.set(palette.crystalEmissiveHex);

    if (this.particleInstanced) {
      const primary = new THREE.Color(palette.primaryHex);
      const secondary = new THREE.Color(palette.secondaryHex);
      const accent = new THREE.Color(palette.accentHex);
      for (let i = 0; i < this.particleSpecs.length; i++) {
        const pick = i % 3;
        _tmpCol.copy(pick === 0 ? primary : pick === 1 ? secondary : accent);
        this.particleInstanced.setColorAt(i, _tmpCol);
      }
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private buildVisualClimaxCore(): void {
    const coreGroup = new THREE.Group();
    coreGroup.name = 'VisualClimaxObsidianCore';
    coreGroup.position.copy(this.coreCenter);

    // 1) 360-degree reflective Obsidian Mirror Core sphere
    const coreGeo = new THREE.SphereGeometry(4.1, 64, 48);
    this.coreSphereMesh = new THREE.Mesh(coreGeo, this.obsidianCoreMat);
    this.coreSphereMesh.name = 'ObsidianMirrorCoreSphere';
    coreGroup.add(this.coreSphereMesh);

    // 2) Prismatic Rim Fresnel Halo Shell wrapping the obsidian core (cyan - gold - aurora violet)
    const rimShellGeo = new THREE.SphereGeometry(4.24, 48, 36);
    const rimShellMat = createPrismaticRimMaterial(this.sharedUniforms, {
      opacity: 0.85,
      power: 2.35,
      isCoreShell: true,
    });
    this.coreShellMesh = new THREE.Mesh(rimShellGeo, rimShellMat);
    this.coreShellMesh.name = 'CorePrismaticRimShell';
    coreGroup.add(this.coreShellMesh);

    // 3) Inner pulsing luminous energy rings orbiting tight around the core equator
    const energyRingMat = createPrismaticRimMaterial(this.sharedUniforms, {
      opacity: 0.95,
      power: 1.5,
      isCoreShell: false,
    });
    this.coreEnergyRings = [];
    for (let i = 0; i < 2; i++) {
      const eGeo = new THREE.TorusGeometry(4.75 + i * 0.45, 0.06, 10, 64);
      const eRing = new THREE.Mesh(eGeo, energyRingMat);
      eRing.rotation.set(i === 0 ? Math.PI / 3 : -Math.PI / 3, 0, i * 0.7);
      coreGroup.add(eRing);
      this.coreEnergyRings.push(eRing);
    }

    // 4) 3 Counter-Rotating Brushed-Gold Armillary Gimbal Rings (preserving original signature silhouette)
    const jewelGeo = new THREE.OctahedronGeometry(0.48, 0);
    const ringPrismaticRimMat = createPrismaticRimMaterial(this.sharedUniforms, {
      opacity: 0.65,
      power: 2.1,
    });
    const ringSpecs = [
      { radius: 6.3, tube: 0.14, tiltX: 0.44, tiltZ: 0.2, nodes: 6 },
      { radius: 7.9, tube: 0.12, tiltX: -0.56, tiltZ: 0.64, nodes: 8 },
      { radius: 9.5, tube: 0.105, tiltX: 1.04, tiltZ: -0.34, nodes: 12 },
    ];

    this.armillaryRings = [];
    for (let rIdx = 0; rIdx < ringSpecs.length; rIdx++) {
      const cfg = ringSpecs[rIdx];
      const holder = new THREE.Group();
      holder.rotation.set(cfg.tiltX, rIdx * 0.9, cfg.tiltZ);

      const goldTorus = new THREE.Mesh(new THREE.TorusGeometry(cfg.radius, cfg.tube, 12, 72), this.goldMat);
      holder.add(goldTorus);

      const innerFiligree = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius - 0.34, cfg.tube * 0.35, 8, 72),
        this.goldMat,
      );
      holder.add(innerFiligree);

      // Subtle prismatic dispersion sheen halo along the outer bevel of each golden ring
      const prismEdge = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius + 0.04, cfg.tube * 1.12, 8, 64),
        ringPrismaticRimMat,
      );
      holder.add(prismEdge);

      for (let n = 0; n < cfg.nodes; n++) {
        const theta = (n / cfg.nodes) * Math.PI * 2;
        const jewel = new THREE.Mesh(jewelGeo, this.instancedCrystalMat);
        jewel.position.set(Math.cos(theta) * cfg.radius, Math.sin(theta) * cfg.radius, 0);
        jewel.rotation.z = theta;
        holder.add(jewel);
      }

      coreGroup.add(holder);
      this.armillaryRings.push(holder);
    }

    this.group.add(coreGroup);

    // 5) Volumetric Vertical Light Beam (God Rays) piercing from bottom of 48-tier Well (-96m) to Ceiling (+96m)
    const innerBeamGeo = new THREE.CylinderGeometry(1.15, 2.55, 192, 24, 1, true);
    const innerBeamMat = createVolumetricGodRayMaterial(this.sharedUniforms, {
      opacity: 0.32,
      useSecondary: false,
    });
    const innerBeam = new THREE.Mesh(innerBeamGeo, innerBeamMat);
    innerBeam.position.set(0, 0, 0);
    innerBeam.name = 'CoreVolumetricGodRayInner';
    this.group.add(innerBeam);

    const outerBeamGeo = new THREE.CylinderGeometry(2.9, 6.4, 192, 24, 1, true);
    const outerBeamMat = createVolumetricGodRayMaterial(this.sharedUniforms, {
      opacity: 0.17,
      useSecondary: true,
    });
    const outerBeam = new THREE.Mesh(outerBeamGeo, outerBeamMat);
    outerBeam.position.set(0, 0, 0);
    outerBeam.name = 'CoreVolumetricGodRayOuter';
    this.group.add(outerBeam);
  }

  private buildRadialSymmetryTiers(): void {
    this.innerTierGroup.name = 'RadialInnerCrystalTier';
    this.midTierGroup.name = 'RadialMidPrismTier';
    this.outerTierGroup.name = 'RadialOuterMonolithTier';

    // --- TIER 1 (r = 22m): Preserved Hero Transmissive Teal Crystal Cluster + N-fold Mirrored Clusters ---
    // Branch 0 uses true transmissive MeshPhysicalMaterial (transmission: 0.9, ior: 2.2, thickness: 1.5, iridescence: 1.0)
    const heroCluster = new THREE.Group();
    heroCluster.name = 'HeroTransmissiveCrystalCluster';
    heroCluster.position.set(0, 0, -22);

    const heroPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 5.2, 0.48, 6),
      this.obsidianStoneMat,
    );
    heroPlinth.position.y = 0.24;
    heroCluster.add(heroPlinth);

    const heroRimMat = createPrismaticRimMaterial(this.sharedUniforms, {
      opacity: 0.62,
      power: 2.8,
    });

    for (const tpl of CLUSTER_SPIRE_TEMPLATES) {
      const obelisk = new THREE.Group();
      obelisk.position.set(tpl.dx, 0.45, tpl.dz);
      obelisk.rotation.set(tpl.tiltX, tpl.rotY, tpl.tiltZ);

      const shaftH = tpl.height * 0.78;
      const tipH = tpl.height * 0.22;

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(tpl.radius * 0.76, tpl.radius, shaftH, 6),
        this.heroCrystalMat,
      );
      shaft.position.y = shaftH * 0.5;
      obelisk.add(shaft);

      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(tpl.radius * 0.76, tipH, 6),
        this.heroCrystalMat,
      );
      tip.position.y = shaftH + tipH * 0.5;
      obelisk.add(tip);

      // Prismatic dispersion shell hugging the hero crystal facets
      const rimShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(tpl.radius * 0.79, tpl.radius * 1.03, shaftH, 6),
        heroRimMat,
      );
      rimShaft.position.y = shaftH * 0.5;
      obelisk.add(rimShaft);

      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(tpl.radius * 1.08, tpl.radius * 1.18, 0.26, 6),
        this.goldMat,
      );
      cuff.position.y = 0.12;
      obelisk.add(cuff);

      heroCluster.add(obelisk);
    }
    this.heroCrystalCluster = heroCluster;
    this.innerTierGroup.add(heroCluster);

    // Remaining N-1 mirrored branches via InstancedMesh (max 11 mirrored clusters * 8 spires = 88 spires)
    const plinthGeo = new THREE.CylinderGeometry(4.6, 5.2, 0.48, 6);
    const unitShaftGeo = new THREE.CylinderGeometry(0.76, 1.0, 1.0, 6);
    unitShaftGeo.translate(0, 0.5, 0);
    const unitTipGeo = new THREE.ConeGeometry(0.76, 1.0, 6);
    unitTipGeo.translate(0, 0.5, 0);
    const unitCuffGeo = new THREE.CylinderGeometry(1.08, 1.18, 0.28, 6);
    unitCuffGeo.translate(0, 0.14, 0);

    this.crystalPlinthsInstanced = new THREE.InstancedMesh(
      plinthGeo,
      this.obsidianStoneMat,
      MAX_SYMMETRY_BRANCHES,
    );
    this.crystalShaftsInstanced = new THREE.InstancedMesh(
      unitShaftGeo,
      this.instancedCrystalMat,
      MAX_CLUSTER_SPIRES,
    );
    this.crystalTipsInstanced = new THREE.InstancedMesh(
      unitTipGeo,
      this.instancedCrystalMat,
      MAX_CLUSTER_SPIRES,
    );
    this.crystalCuffsInstanced = new THREE.InstancedMesh(
      unitCuffGeo,
      this.goldMat,
      MAX_CLUSTER_SPIRES,
    );

    this.crystalPlinthsInstanced.name = 'RadialCrystalPlinths';
    this.crystalShaftsInstanced.name = 'RadialCrystalShafts';
    this.crystalTipsInstanced.name = 'RadialCrystalTips';
    this.crystalCuffsInstanced.name = 'RadialCrystalCuffs';

    this.innerTierGroup.add(
      this.crystalPlinthsInstanced,
      this.crystalShaftsInstanced,
      this.crystalTipsInstanced,
      this.crystalCuffsInstanced,
    );

    // --- TIER 2 (r = 46m): Counter-Rotating Floating Mirrored Prism Pillars & Beveled Shards ---
    const shardGeo = new THREE.OctahedronGeometry(2.6, 0);
    shardGeo.scale(0.68, 2.35, 0.42);
    const shardRimGeo = shardGeo.clone();
    shardRimGeo.scale(1.04, 1.02, 1.06);

    const frameRingGeo = new THREE.TorusGeometry(4.2, 0.14, 8, 6);
    const midRimMat = createPrismaticRimMaterial(this.sharedUniforms, {
      opacity: 0.72,
      power: 2.2,
    });

    this.midShardsInstanced = new THREE.InstancedMesh(
      shardGeo,
      this.instancedCrystalMat,
      MAX_SYMMETRY_BRANCHES * 2,
    );
    this.midShardRimsInstanced = new THREE.InstancedMesh(
      shardRimGeo,
      midRimMat,
      MAX_SYMMETRY_BRANCHES * 2,
    );
    this.midGoldFramesInstanced = new THREE.InstancedMesh(
      frameRingGeo,
      this.goldMat,
      MAX_SYMMETRY_BRANCHES,
    );
    this.midShardsInstanced.name = 'RadialFloatingPrismShards';
    this.midShardRimsInstanced.name = 'RadialFloatingPrismShardRims';
    this.midGoldFramesInstanced.name = 'RadialMidGoldOrbitalFrames';

    this.midTierGroup.add(
      this.midShardsInstanced,
      this.midShardRimsInstanced,
      this.midGoldFramesInstanced,
    );

    // --- TIER 3 (r = 82m): Monumental Sacred-Geometry Crystal Monolith Arches ---
    const outerPillarGeo = new THREE.CylinderGeometry(0.85, 1.35, 24.0, 6);
    outerPillarGeo.translate(0, 12.0, 0);
    const outerCrownGeo = new THREE.OctahedronGeometry(2.2, 0);
    const outerArchGeo = new THREE.TorusGeometry(7.2, 0.24, 8, 6, Math.PI);

    this.outerPillarsInstanced = new THREE.InstancedMesh(
      outerPillarGeo,
      this.obsidianStoneMat,
      MAX_SYMMETRY_BRANCHES * 2,
    );
    this.outerCrownsInstanced = new THREE.InstancedMesh(
      outerCrownGeo,
      this.instancedCrystalMat,
      MAX_SYMMETRY_BRANCHES,
    );
    this.outerGoldArchesInstanced = new THREE.InstancedMesh(
      outerArchGeo,
      this.goldMat,
      MAX_SYMMETRY_BRANCHES,
    );
    this.outerPillarsInstanced.name = 'RadialOuterMonolithPillars';
    this.outerCrownsInstanced.name = 'RadialOuterCrownCrystals';
    this.outerGoldArchesInstanced.name = 'RadialOuterGoldArches';

    this.outerTierGroup.add(
      this.outerPillarsInstanced,
      this.outerCrownsInstanced,
      this.outerGoldArchesInstanced,
    );

    this.group.add(this.innerTierGroup, this.midTierGroup, this.outerTierGroup);
  }

  private rebuildSymmetryInstances(folds: KaleidoscopeSymmetryFolds): void {
    const sector = (Math.PI * 2) / folds;

    // 1) Inner Crystal Clusters (Branch 0 is the real transmissive hero cluster; 1..folds-1 are instanced mirrors)
    if (
      this.crystalPlinthsInstanced &&
      this.crystalShaftsInstanced &&
      this.crystalTipsInstanced &&
      this.crystalCuffsInstanced
    ) {
      let plinthIdx = 0;
      let spireIdx = 0;

      for (let b = 1; b < folds; b++) {
        const angle = b * sector;
        const mirrorSign = b % 2 === 1 ? -1 : 1; // Odd branches mirror-flipped relative to even branches
        const cx = Math.sin(angle) * 22.0;
        const cz = -Math.cos(angle) * 22.0;

        _dummy.position.set(cx, 0.24, cz);
        _dummy.rotation.set(0, -angle, 0);
        _dummy.scale.set(mirrorSign, 1, 1);
        _dummy.updateMatrix();
        this.crystalPlinthsInstanced.setMatrixAt(plinthIdx++, _dummy.matrix);

        const cosA = Math.cos(-angle);
        const sinA = Math.sin(-angle);

        for (const tpl of CLUSTER_SPIRE_TEMPLATES) {
          const lx = tpl.dx * mirrorSign;
          const lz = tpl.dz;
          const wx = cx + lx * cosA - lz * sinA;
          const wz = cz + lx * sinA + lz * cosA;
          const shaftH = tpl.height * 0.78;
          const tipH = tpl.height * 0.22;

          _dummy.position.set(wx, 0.45, wz);
          _dummy.rotation.set(tpl.tiltX, -angle + tpl.rotY * mirrorSign, tpl.tiltZ * mirrorSign);
          _dummy.scale.set(tpl.radius, shaftH, tpl.radius);
          _dummy.updateMatrix();
          this.crystalShaftsInstanced.setMatrixAt(spireIdx, _dummy.matrix);

          // Tip sits atop the tilted shaft along its local +Y axis
          _tipOffset.set(0, shaftH, 0).applyEuler(_dummy.rotation);
          _dummy.position.set(wx + _tipOffset.x, 0.45 + _tipOffset.y, wz + _tipOffset.z);
          _dummy.scale.set(tpl.radius, tipH, tpl.radius);
          _dummy.updateMatrix();
          this.crystalTipsInstanced.setMatrixAt(spireIdx, _dummy.matrix);

          _dummy.position.set(wx, 0.45, wz);
          _dummy.scale.set(tpl.radius, 1.0, tpl.radius);
          _dummy.updateMatrix();
          this.crystalCuffsInstanced.setMatrixAt(spireIdx, _dummy.matrix);

          spireIdx++;
        }
      }

      this.crystalPlinthsInstanced.count = plinthIdx;
      this.crystalShaftsInstanced.count = spireIdx;
      this.crystalTipsInstanced.count = spireIdx;
      this.crystalCuffsInstanced.count = spireIdx;

      this.crystalPlinthsInstanced.instanceMatrix.needsUpdate = true;
      this.crystalShaftsInstanced.instanceMatrix.needsUpdate = true;
      this.crystalTipsInstanced.instanceMatrix.needsUpdate = true;
      this.crystalCuffsInstanced.instanceMatrix.needsUpdate = true;
    }

    // 2) Mid-Ring Floating Mirror Prism Shards & Orbital Gold Frames (r = 46m)
    if (this.midShardsInstanced && this.midShardRimsInstanced && this.midGoldFramesInstanced) {
      let shardIdx = 0;
      for (let b = 0; b < folds; b++) {
        const angle = b * sector + sector * 0.5;
        const mirrorSign = b % 2 === 1 ? -1 : 1;
        const r = 46.0;
        const cx = Math.sin(angle) * r;
        const cz = -Math.cos(angle) * r;

        // Lower & upper mirrored levitating crystal shards
        for (let k = 0; k < 2; k++) {
          const y = k === 0 ? 11.5 : 27.5;
          const s = k === 0 ? 1.15 : 0.85;
          _dummy.position.set(cx, y, cz);
          _dummy.rotation.set(0.18 * mirrorSign, -angle + k * 0.5, 0.14 * mirrorSign);
          _dummy.scale.set(s * mirrorSign, s, s);
          _dummy.updateMatrix();
          this.midShardsInstanced.setMatrixAt(shardIdx, _dummy.matrix);
          this.midShardRimsInstanced.setMatrixAt(shardIdx, _dummy.matrix);
          shardIdx++;
        }

        _dummy.position.set(cx, 11.5, cz);
        _dummy.rotation.set(0.15 * mirrorSign, -angle, Math.PI / 6);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.midGoldFramesInstanced.setMatrixAt(b, _dummy.matrix);
      }

      this.midShardsInstanced.count = shardIdx;
      this.midShardRimsInstanced.count = shardIdx;
      this.midGoldFramesInstanced.count = folds;
      this.midShardsInstanced.instanceMatrix.needsUpdate = true;
      this.midShardRimsInstanced.instanceMatrix.needsUpdate = true;
      this.midGoldFramesInstanced.instanceMatrix.needsUpdate = true;
    }

    // 3) Outer-Ring Sacred Geometry Crystal Monolith Arches (r = 82m)
    if (this.outerPillarsInstanced && this.outerCrownsInstanced && this.outerGoldArchesInstanced) {
      let pillarIdx = 0;
      for (let b = 0; b < folds; b++) {
        const angle = b * sector;
        const r = 82.0;
        const cx = Math.sin(angle) * r;
        const cz = -Math.cos(angle) * r;
        const tangentX = Math.cos(angle);
        const tangentZ = Math.sin(angle);

        // Twin obsidian monolith pillars flanking each arch
        for (const side of [-1, 1]) {
          _dummy.position.set(cx + tangentX * 7.2 * side, 0, cz + tangentZ * 7.2 * side);
          _dummy.rotation.set(0, -angle, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.outerPillarsInstanced.setMatrixAt(pillarIdx++, _dummy.matrix);
        }

        // Gold arch bridging the twin pillars
        _dummy.position.set(cx, 22.0, cz);
        _dummy.rotation.set(0, -angle, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.outerGoldArchesInstanced.setMatrixAt(b, _dummy.matrix);

        // Floating iridescent octahedral crown crystal centered in the arch
        _dummy.position.set(cx, 25.5, cz);
        _dummy.rotation.set(0.35, -angle, 0.35);
        _dummy.scale.set(1.15, 1.85, 1.15);
        _dummy.updateMatrix();
        this.outerCrownsInstanced.setMatrixAt(b, _dummy.matrix);
      }

      this.outerPillarsInstanced.count = pillarIdx;
      this.outerGoldArchesInstanced.count = folds;
      this.outerCrownsInstanced.count = folds;
      this.outerPillarsInstanced.instanceMatrix.needsUpdate = true;
      this.outerGoldArchesInstanced.instanceMatrix.needsUpdate = true;
      this.outerCrownsInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private buildKaleidoscopicParticleStreams(palette: KaleidoscopePalette): void {
    // Elongated crystal-streak octahedra forming N-fold symmetrical helical orbital light ribbons
    const geo = new THREE.OctahedronGeometry(0.16, 0);
    geo.scale(0.55, 2.8, 0.55);

    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const instanced = new THREE.InstancedMesh(geo, mat, PARTICLE_COUNT);
    instanced.name = 'KaleidoscopicHelicalParticleStreams';
    instanced.frustumCulled = false;

    const primary = new THREE.Color(palette.primaryHex);
    const secondary = new THREE.Color(palette.secondaryHex);
    const accent = new THREE.Color(palette.accentHex);

    this.particleSpecs = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const streamIndex = i % MAX_SYMMETRY_BRANCHES;
      const heightFrac = (i / PARTICLE_COUNT);
      const radialOffset = ((i * 29) % 100) / 100;
      const speed = 0.24 + ((i * 13) % 9) * 0.032;
      const phase = ((i * 47) % 100) * 0.0628;
      const baseScale = 0.65 + ((i * 17) % 10) * 0.11;

      this.particleSpecs.push({
        streamIndex,
        heightFrac,
        radialOffset,
        speed,
        phase,
        baseScale,
      });

      const pick = i % 3;
      _tmpCol.copy(pick === 0 ? primary : pick === 1 ? secondary : accent);
      instanced.setColorAt(i, _tmpCol);
    }

    if (instanced.instanceColor) {
      instanced.instanceColor.needsUpdate = true;
    }

    this.particleInstanced = instanced;
    this.group.add(instanced);
  }

  update(elapsed: number, speed: number, pulseIntensity: number): void {
    const t = elapsed * speed;
    const pulseScale = 1.0 + pulseIntensity * 0.14;

    // 1) Central Obsidian Core breathing & energy rings
    if (this.coreSphereMesh && this.coreShellMesh) {
      const bobY = Math.sin(t * 0.72) * 0.34;
      this.coreSphereMesh.position.y = bobY;
      this.coreSphereMesh.rotation.y = t * 0.16;
      this.coreSphereMesh.scale.setScalar(1.0 + pulseIntensity * 0.06);

      this.coreShellMesh.position.y = bobY;
      this.coreShellMesh.rotation.y = -t * 0.22;
      this.coreShellMesh.scale.setScalar(1.0 + pulseIntensity * 0.11);
    }

    for (let i = 0; i < this.coreEnergyRings.length; i++) {
      const r = this.coreEnergyRings[i];
      r.rotation.z = t * (i === 0 ? 0.65 : -0.52);
      r.rotation.y = t * (i === 0 ? 0.4 : -0.35);
      r.scale.setScalar(pulseScale);
    }

    // 2) Counter-rotating brushed-gold armillary gimbal rings
    if (this.armillaryRings.length >= 3) {
      this.armillaryRings[0].rotation.y = t * 0.24;
      this.armillaryRings[0].rotation.x = 0.44 + Math.sin(t * 0.32) * 0.14;
      this.armillaryRings[0].scale.setScalar(1.0 + pulseIntensity * 0.04);

      this.armillaryRings[1].rotation.y = -t * 0.19;
      this.armillaryRings[1].rotation.z = 0.64 + Math.cos(t * 0.28) * 0.16;
      this.armillaryRings[1].scale.setScalar(1.0 + pulseIntensity * 0.06);

      this.armillaryRings[2].rotation.x = 1.04 + t * 0.12;
      this.armillaryRings[2].rotation.y = t * 0.1;
      this.armillaryRings[2].scale.setScalar(1.0 + pulseIntensity * 0.08);
    }

    // 3) Counter-rotating 3D Radial Symmetry Tiers (living sacred-geometry kaleidoscope machine!)
    this.innerTierGroup.rotation.y = t * 0.055;
    this.midTierGroup.rotation.y = -t * 0.085;
    this.midTierGroup.position.y = Math.sin(t * 0.65) * 0.85;
    this.outerTierGroup.rotation.y = t * 0.032;

    // Gentle crystal emission breathing + Pulse Surge flare
    const emissiveBreath = 0.42 + 0.18 * Math.sin(t * 1.4) + pulseIntensity * 0.95;
    this.heroCrystalMat.emissiveIntensity = emissiveBreath;
    this.instancedCrystalMat.emissiveIntensity = emissiveBreath * 1.1;
    this.goldMat.emissiveIntensity = 0.25 + pulseIntensity * 0.85;

    // 4) Kaleidoscopic Helical Orbital Particle Streams aligned to active N-fold symmetry
    if (this.particleInstanced) {
      const folds = this.activeFolds;
      const sector = (Math.PI * 2) / folds;
      const surgeStretch = 1.0 + pulseIntensity * 1.65;
      const limit = Math.min(this.activeParticleCount, this.particleSpecs.length);

      for (let i = 0; i < limit; i++) {
        const spec = this.particleSpecs[i];
        const branch = spec.streamIndex % folds;
        const mirrorDir = branch % 2 === 0 ? 1 : -1;

        // Vertical travel looping seamlessly from deep well (-32m) up to the 46m Ceiling Mirror (+44m)
        const loopT = (spec.heightFrac + t * spec.speed * 0.12) % 1.0;
        const y = -32.0 + loopT * 76.0;

        // Hourglass vortex radius: narrow through the vertical well & core, blooming gracefully outward mid-chamber
        const distFromCoreY = Math.abs(y - 8.2);
        const radius = 5.6 + Math.pow(Math.min(distFromCoreY / 36.0, 1.35), 1.35) * 34.0 + spec.radialOffset * 18.0;

        const swirlAngle = branch * sector + (loopT * 4.2 + t * 0.22) * mirrorDir + spec.phase * 0.15;
        const x = Math.sin(swirlAngle) * radius;
        const z = -Math.cos(swirlAngle) * radius;

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0.35 * mirrorDir, -swirlAngle, 0.25 * mirrorDir);
        _dummy.scale.set(
          spec.baseScale,
          spec.baseScale * surgeStretch,
          spec.baseScale,
        );
        _dummy.updateMatrix();
        this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      }
      this.particleInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.coreSphereMesh = null;
    this.coreShellMesh = null;
    this.coreEnergyRings = [];
    this.armillaryRings = [];
    this.heroCrystalCluster = null;
    this.crystalPlinthsInstanced = null;
    this.crystalShaftsInstanced = null;
    this.crystalTipsInstanced = null;
    this.crystalCuffsInstanced = null;
    this.midShardsInstanced = null;
    this.midShardRimsInstanced = null;
    this.midGoldFramesInstanced = null;
    this.outerPillarsInstanced = null;
    this.outerCrownsInstanced = null;
    this.outerGoldArchesInstanced = null;
    this.particleInstanced = null;
    this.particleSpecs = [];
  }
}
