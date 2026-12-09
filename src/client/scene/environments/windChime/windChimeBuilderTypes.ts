import * as THREE from 'three';
import type { PbrTextureSet } from '../../textures/pbrTextures';
import type { WindChimeTexturePack } from '../../textures/windChimePbrTextures';

export type FurinBellVariant = 'dome' | 'ribbed' | 'pinecone' | 'cone' | 'bowl';

export interface ChimeSwayInstance {
  mesh: THREE.InstancedMesh;
  baseMatrices: THREE.Matrix4[];
  phases: Float32Array;
  swayAmp: number;
  centerX: number;
  centerZ: number;
  maxActiveDistSq: number;
}

export interface HeroAnimatedPivot {
  pivot: THREE.Object3D;
  phase: number;
  amp: number;
}

export interface WindChimeBuilderContext {
  scene: THREE.Scene;
  headless: boolean;
  seed: number;
  createRng: (seed: number) => () => number;

  // Texture packs & PBR materials inputs
  texPack: WindChimeTexturePack;
  stonePbr: PbrTextureSet;
  roofPbr: PbrTextureSet;
  barkPbr: PbrTextureSet;
  timberPbr: PbrTextureSet;
  botanicalLeafTex: THREE.Texture;

  // Terrain & water queries
  waterLevel: number;
  getHeight: (x: number, z: number) => number;

  // Shared geometry & mesh utilities
  mergeNormalizedParts: (parts: THREE.BufferGeometry[], preserveUv?: boolean) => THREE.BufferGeometry;
  createBotanicalCanopyCardClusterGeometry: (
    width: number,
    height: number,
    centerY: number,
  ) => THREE.BufferGeometry;
  createSolidPagodaRoofGeometry: (
    baseWidth: number,
    baseDepth: number,
    topWidth: number,
    topDepth: number,
    height: number,
    eaveFlare?: number,
    thickness?: number,
    segX?: number,
    segZ?: number,
  ) => THREE.BufferGeometry;
  createFurinBellGeometry: (variant?: FurinBellVariant) => THREE.BufferGeometry;
  createFurinRibbonGeometry: () => THREE.BufferGeometry;
  createBronzePagodaChimeGeometry: () => THREE.BufferGeometry;
  createBambooTubularChimeGeometry: () => THREE.BufferGeometry;

  // Animation registries (builders may push here and/or return entries)
  chimeSwayEntries: ChimeSwayInstance[];
  heroAnimatedPivots: HeroAnimatedPivot[];
  registerChimeSway: (
    mesh: THREE.InstancedMesh,
    matrices: THREE.Matrix4[],
    swayAmp: number,
    seedOffset: number,
    centerX: number,
    centerZ: number,
    maxActiveDist?: number,
  ) => ChimeSwayInstance;
}

export interface WindChimeHeroLandmarksResult {
  group: THREE.Group;
  heroAnimatedPivots: HeroAnimatedPivot[];
}

export interface WindChimeCanopyFieldResult {
  group: THREE.Group;
  chimeSwayEntries: ChimeSwayInstance[];
}
