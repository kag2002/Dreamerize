import * as THREE from 'three';
import { applyVietnamPhotoTexture } from '../../../textures/vietnamPhotoPbrTextures';
import {
  buildChunkedTerrainGroup
} from '../../../framework/TerrainChunkBuilder';
import {
  createVietnamTerrainMaterial,
  getVietnamHeritageHeight
} from '../../../shaders/vietnamHeritageShader';
import {
  isHeadlessRenderer
} from '../../../textures/hueImperialPbrTextures';
import {
  createBotanicalLeafAtlasTexture,
  createGraniteCliffPbrTextures,
  createOakBarkPbrTextures,
  createPlasterWallPbrTextures,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createTimberBeamPbrTextures
} from '../../../textures/pbrTextures';
import {
  createAgedVietnamesePlasterPbrTextures,
  createBambooWeavePbrTextures,
  createBatTrangFloorPbrTextures,
  createBronzeVerdigrisPbrTextures,
  createChamRubbedBrickPbrTextures,
  createImperialBrickPbrTextures,
  createLateriteHoneycombPbrTextures,
  createMarseilleBrickPbrTextures,
  createThatchFiberPbrTextures
} from '../../../textures/vietnamBrickPbrTextures';
import {
  VietnamHeritageScene
} from '../VietnamHeritageScene';
import { buildVanMieuQuocTuGiamComplex } from '../vanMieuQuocTuGiamBuilder';
import {
  VietnamSharedMaterials,
  createJadeTileMaterial,
  createOchreSandMaterial,
  createWhiteMarbleMaterial,
  mergeNormalized
} from '../vietnamGeometryHelpers';

export function createPbrAssets(this: VietnamHeritageScene, renderer?: THREE.WebGLRenderer, texSize = 512) {
    const stone = createStoneMasonryPbrTextures({ size: texSize, seed: 3101, renderer, repeatX: 2, repeatY: 2 });
    const terracotta = createTerracottaRoofPbrTextures({ size: texSize, seed: 4207, variant: 'terracotta', renderer });
    const darkRoof = createTerracottaRoofPbrTextures({ size: texSize, seed: 5311, variant: 'teal', renderer });
    const timber = createTimberBeamPbrTextures({ size: texSize, seed: 6421, renderer });
    const plaster = createPlasterWallPbrTextures({ size: texSize, seed: 7537, renderer, repeatX: 2, repeatY: 2 });
    const granite = createGraniteCliffPbrTextures({ size: texSize, seed: 8641, renderer, repeatX: 3, repeatY: 3 });
    const bark = createOakBarkPbrTextures({ size: texSize, seed: 9743, renderer, repeatX: 4, repeatY: 6 });
    const leafAtlas = createBotanicalLeafAtlasTexture(renderer, texSize);

    // 9 dedicated Vietnamese heritage architectural PBR texture sets (scales to 1024px on ultra, 512px high, 64px headless)
    const archSize = isHeadlessRenderer(renderer) ? 64 : texSize;
    const chamBrick = createChamRubbedBrickPbrTextures({ size: archSize, seed: 1103, renderer, repeatX: 2, repeatY: 2 });
    const marseilleBrick = createMarseilleBrickPbrTextures({ size: archSize, seed: 1207, renderer, repeatX: 2, repeatY: 2 });
    const imperialBrick = createImperialBrickPbrTextures({ size: archSize, seed: 1319, renderer, repeatX: 2, repeatY: 2 });
    const laterite = createLateriteHoneycombPbrTextures({ size: archSize, seed: 1429, renderer, repeatX: 2, repeatY: 2 });
    const agedPlaster = createAgedVietnamesePlasterPbrTextures({ size: archSize, seed: 1543, renderer, repeatX: 2, repeatY: 2 });
    const batTrangFloor = createBatTrangFloorPbrTextures({ size: archSize, seed: 1657, renderer, repeatX: 3, repeatY: 3 });
    const thatch = createThatchFiberPbrTextures({ size: archSize, seed: 1777, renderer, repeatX: 3, repeatY: 3 });
    const bambooWeave = createBambooWeavePbrTextures({ size: archSize, seed: 1889, renderer, repeatX: 3, repeatY: 3 });
    const bronzePatina = createBronzeVerdigrisPbrTextures({ size: archSize, seed: 1997, renderer, repeatX: 2, repeatY: 2 });

    this.pbrSets.push(
      stone,
      terracotta,
      darkRoof,
      timber,
      plaster,
      granite,
      bark,
      chamBrick,
      marseilleBrick,
      imperialBrick,
      laterite,
      agedPlaster,
      batTrangFloor,
      thatch,
      bambooWeave,
      bronzePatina
    );
    this.extraTextures.push(leafAtlas);

    return {
      stone,
      terracotta,
      darkRoof,
      timber,
      plaster,
      granite,
      bark,
      leafAtlas,
      chamBrick,
      marseilleBrick,
      imperialBrick,
      laterite,
      agedPlaster,
      batTrangFloor,
      thatch,
      bambooWeave,
      bronzePatina
    };
  }

export function createSharedMaterials(this: VietnamHeritageScene, pbr: ReturnType<typeof this.createPbrAssets>): VietnamSharedMaterials {
    const stone = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#ebe4d6',
        normalMap: pbr.stone.normalMap,
        roughnessMap: pbr.stone.roughnessMap,
        aoMap: pbr.stone.aoMap,
        roughness: 0.78,
        metalness: 0.04
      }),
      'mossyAncientStone',
      { repeatX: 2, repeatY: 2, bumpScale: 0.26 }
    );
    const whitePlaster = new THREE.MeshStandardMaterial({
      color: '#f2eadc',
      map: pbr.plaster.map,
      normalMap: pbr.plaster.normalMap,
      roughnessMap: pbr.plaster.roughnessMap,
      roughness: 0.82
    });
    const yellowOchrePlaster = new THREE.MeshStandardMaterial({
      color: '#e0b14b',
      map: pbr.agedPlaster.map,
      normalMap: pbr.agedPlaster.normalMap,
      roughnessMap: pbr.agedPlaster.roughnessMap,
      roughness: 0.80
    });
    const crimsonLacquer = new THREE.MeshStandardMaterial({
      color: '#8e1b14',
      map: pbr.timber.map,
      normalMap: pbr.timber.normalMap,
      roughnessMap: pbr.timber.roughnessMap,
      roughness: 0.42,
      metalness: 0.08
    });
    const darkWood = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#c29876',
        normalMap: pbr.timber.normalMap,
        roughnessMap: pbr.timber.roughnessMap,
        roughness: 0.64,
        metalness: 0.04
      }),
      'darkIronwood',
      { repeatX: 2, repeatY: 2, bumpScale: 0.22 }
    );
    const darkIronwood = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#b08666',
        normalMap: pbr.timber.normalMap,
        roughnessMap: pbr.timber.roughnessMap,
        roughness: 0.66,
        metalness: 0.04
      }),
      'darkIronwood',
      { repeatX: 2, repeatY: 2, bumpScale: 0.24 }
    );
    const terracottaRoof = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#d47456',
        normalMap: pbr.terracotta.normalMap,
        roughnessMap: pbr.terracotta.roughnessMap,
        roughness: 0.7,
        side: THREE.DoubleSide
      }),
      'terracottaRoof',
      { repeatX: 2, repeatY: 2, bumpScale: 0.24 }
    );
    const darkRoof = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#526264',
        normalMap: pbr.darkRoof.normalMap,
        roughnessMap: pbr.darkRoof.roughnessMap,
        roughness: 0.68,
        side: THREE.DoubleSide
      }),
      'terracottaRoof',
      { repeatX: 2, repeatY: 2, bumpScale: 0.24 }
    );
    // Fixes S1: authentic mortarless rubbed Chăm brick instead of barrel roof tiles!
    const chamBrick = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#dfa78f',
        normalMap: pbr.chamBrick.normalMap,
        roughnessMap: pbr.chamBrick.roughnessMap,
        aoMap: pbr.chamBrick.aoMap,
        roughness: 0.84,
        metalness: 0.03
      }),
      'agedBrick',
      { repeatX: 2, repeatY: 2, bumpScale: 0.28 }
    );
    const marseilleBrick = new THREE.MeshStandardMaterial({
      color: '#f2ded4',
      map: pbr.marseilleBrick.map,
      normalMap: pbr.marseilleBrick.normalMap,
      roughnessMap: pbr.marseilleBrick.roughnessMap,
      aoMap: pbr.marseilleBrick.aoMap,
      roughness: 0.78,
      metalness: 0.03
    });
    // FIX CCHN-04: Warm weathered terracotta-brick tone (#d4a88e) for Hanoi Flag Tower, Đoan Môn & Khuê Văn Các (not cold grey!)
    const weatheredImperialBrick = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#dfb79e',
        normalMap: pbr.imperialBrick.normalMap,
        roughnessMap: pbr.imperialBrick.roughnessMap,
        aoMap: pbr.imperialBrick.aoMap,
        roughness: 0.86,
        metalness: 0.03
      }),
      'agedBrick',
      { repeatX: 2, repeatY: 2, bumpScale: 0.26 }
    );
    // FIX DL-05: Authentic rich rust-red honeycomb laterite (*đá ong đỏ nâu rỉ sắt*, #b87354) for Đường Lâm & Đền Hùng!
    const lateriteHoneycomb = new THREE.MeshStandardMaterial({
      color: '#b87354',
      map: pbr.laterite.map,
      normalMap: pbr.laterite.normalMap,
      roughnessMap: pbr.laterite.roughnessMap,
      aoMap: pbr.laterite.aoMap,
      roughness: 0.90,
      metalness: 0.02
    });
    const agedPlaster = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#e6e2d8',
        normalMap: pbr.agedPlaster.normalMap,
        roughnessMap: pbr.agedPlaster.roughnessMap,
        roughness: 0.88
      }),
      'agedPlaster',
      { repeatX: 2, repeatY: 2, bumpScale: 0.18 }
    );
    const agedYellowPlaster = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#f5e4b8',
        normalMap: pbr.agedPlaster.normalMap,
        roughnessMap: pbr.agedPlaster.roughnessMap,
        roughness: 0.84
      }),
      'agedPlaster',
      { repeatX: 2, repeatY: 2, bumpScale: 0.16 }
    );
    const mossyPlaster = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#cbc8bc',
        normalMap: pbr.agedPlaster.normalMap,
        roughnessMap: pbr.agedPlaster.roughnessMap,
        roughness: 0.92
      }),
      'agedPlaster',
      { repeatX: 2, repeatY: 2, bumpScale: 0.22 }
    );
    const batTrangFloor = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#ebd8cf',
        normalMap: pbr.batTrangFloor.normalMap,
        roughnessMap: pbr.batTrangFloor.roughnessMap,
        aoMap: pbr.batTrangFloor.aoMap,
        roughness: 0.80,
        metalness: 0.02
      }),
      'heritagePaver',
      { repeatX: 2, repeatY: 2, bumpScale: 0.24 }
    );
    const thatchFiber = new THREE.MeshStandardMaterial({
      color: '#e8d9be',
      map: pbr.thatch.map,
      normalMap: pbr.thatch.normalMap,
      roughnessMap: pbr.thatch.roughnessMap,
      roughness: 0.94,
      side: THREE.DoubleSide
    });
    const bambooWeave = new THREE.MeshStandardMaterial({
      color: '#ebd9be',
      map: pbr.bambooWeave.map,
      normalMap: pbr.bambooWeave.normalMap,
      roughnessMap: pbr.bambooWeave.roughnessMap,
      roughness: 0.82,
      side: THREE.DoubleSide
    });
    const bronzePatina = new THREE.MeshStandardMaterial({
      color: '#c2924c',
      map: pbr.bronzePatina.map,
      normalMap: pbr.bronzePatina.normalMap,
      roughnessMap: pbr.bronzePatina.roughnessMap,
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.85
    });
    const stainedGlass = new THREE.MeshStandardMaterial({
      color: '#f2cf8d',
      emissive: '#d89a42',
      emissiveIntensity: 0.95,
      roughness: 0.24,
      metalness: 0.12
    });
    const granite = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#b8b3aa',
        normalMap: pbr.granite.normalMap,
        roughnessMap: pbr.granite.roughnessMap,
        roughness: 0.86,
        metalness: 0.04
      }),
      'highlandGranite',
      { repeatX: 3, repeatY: 3, bumpScale: 0.36 }
    );
    const gold = new THREE.MeshStandardMaterial({
      color: '#e8b642',
      normalMap: pbr.bronzePatina.normalMap,
      roughnessMap: pbr.bronzePatina.roughnessMap,
      roughness: 0.28,
      metalness: 0.86
    });
    const bronze = new THREE.MeshStandardMaterial({
      color: '#b07f3e',
      normalMap: pbr.bronzePatina.normalMap,
      roughnessMap: pbr.bronzePatina.roughnessMap,
      roughness: 0.30,
      metalness: 0.86,
      envMapIntensity: 1.90
    });
    const darkVoid = new THREE.MeshStandardMaterial({
      color: '#1b110f',
      roughness: 0.92
    });
    const lanternSilk = new THREE.MeshStandardMaterial({
      color: '#e6301f',
      emissive: '#ff5218',
      emissiveIntensity: 1.75,
      roughness: 0.36
    });
    lanternSilk.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.lanternAnimUniform.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           varying vec3 vLanternWorld;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vLanternWorld = position;
           float sway = sin(uTime * 1.55 + position.x * 0.42 + position.z * 0.31) * 0.032;
           transformed.x += sway;
           transformed.z += cos(uTime * 1.2 + position.z * 0.38) * 0.022;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vLanternWorld;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float ribShade = 0.72 + 0.28 * abs(sin(atan(vLanternWorld.z, vLanternWorld.x) * 8.0));
           float ringShade = 0.78 + 0.22 * pow(abs(sin(vLanternWorld.y * 24.0)), 0.7);
           float viewFacing = pow(clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 1.35);
           vec3 innerFilament = vec3(1.15, 0.76, 0.24) * viewFacing * 0.90;
           totalEmissiveRadiance = totalEmissiveRadiance * ribShade * ringShade + innerFilament;`
        );
    };
    const lanternCore = new THREE.MeshStandardMaterial({
      color: '#fff6cc',
      emissive: '#ffd56b',
      emissiveIntensity: 2.55,
      roughness: 0.25
    });
    lanternSilk.userData.noDedupe = true;
    lanternCore.userData.noDedupe = true;
    this.lanternSilkMaterial = lanternSilk;
    this.lanternCoreMaterial = lanternCore;
    const bark = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({
        color: '#9c846e',
        normalMap: pbr.bark.normalMap,
        normalScale: new THREE.Vector2(2.4, 2.4),
        roughnessMap: pbr.bark.roughnessMap,
        roughness: 0.90
      }),
      'treeBark',
      { repeatX: 2, repeatY: 3, bumpScale: 0.34 }
    );
    const jadeRoof = createJadeTileMaterial(darkRoof);
    const whiteMarble = createWhiteMarbleMaterial(pbr.plaster);
    const ochreSand = createOchreSandMaterial(pbr.stone);

    const materials: VietnamSharedMaterials = {
      stone,
      whitePlaster,
      yellowOchrePlaster,
      crimsonLacquer,
      darkWood,
      darkIronwood,
      terracottaRoof,
      darkRoof,
      chamBrick,
      marseilleBrick,
      weatheredImperialBrick,
      lateriteHoneycomb,
      agedPlaster,
      agedYellowPlaster,
      mossyPlaster,
      batTrangFloor,
      thatchFiber,
      bambooWeave,
      bronzePatina,
      stainedGlass,
      granite,
      gold,
      bronze,
      darkVoid,
      lanternSilk,
      lanternCore,
      bark,
      jadeRoof,
      whiteMarble,
      ochreSand
    };

    this.extraMaterials.push(
      stone,
      whitePlaster,
      yellowOchrePlaster,
      crimsonLacquer,
      darkWood,
      darkIronwood,
      terracottaRoof,
      darkRoof,
      chamBrick,
      marseilleBrick,
      weatheredImperialBrick,
      lateriteHoneycomb,
      agedPlaster,
      agedYellowPlaster,
      mossyPlaster,
      batTrangFloor,
      thatchFiber,
      bambooWeave,
      bronzePatina,
      stainedGlass,
      granite,
      gold,
      bronze,
      darkVoid,
      lanternSilk,
      lanternCore,
      bark,
      jadeRoof,
      whiteMarble,
      ochreSand
    );

    for (const mat of Object.values(materials)) {
      if (mat) (mat as THREE.Material).userData.sharedProtected = true;
    }

    return materials;
  }

export function buildTerrain(this: VietnamHeritageScene, sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    this.terrainMaterial = createVietnamTerrainMaterial(sunDir);
    this.terrainMaterial.polygonOffset = true;
    this.terrainMaterial.polygonOffsetFactor = 2;
    this.terrainMaterial.polygonOffsetUnits = 2;
    this.terrainMaterial.uniforms.uWindDirection.value.copy(windDir2D);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.terrainMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.terrainMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    const terrainGroup = buildChunkedTerrainGroup({
      groupName: 'VietnamHeritageTerrain',
      halfSpan: 1400,
      chunksPerAxis: 4,
      chunkSegs: 64,
      material: this.terrainMaterial,
      getHeight: getVietnamHeritageHeight,
      warp: true,
      warpLinearWeight: 0.42
    });
    this.scene.add(terrainGroup);

    // Shadow-catcher overlay across Thần Đạo & Văn Miếu flagstones so PCFSoftShadowMap directional sun
    // shadows from Tứ Trụ, Đại Trung Môn, Khuê Văn Các, and trees fall crisply onto the terrain pavers
    const shadowCatchGeo = new THREE.PlaneGeometry(54, 114, 24, 48);
    shadowCatchGeo.rotateX(-Math.PI * 0.5);
    shadowCatchGeo.translate(0, 0, 7); // covers x in [-27, +27], z in [-50, +64]
    const scPos = shadowCatchGeo.attributes.position;
    for (let i = 0; i < scPos.count; i++) {
      const sx = scPos.getX(i);
      const sz = scPos.getZ(i);
      scPos.setY(i, getVietnamHeritageHeight(sx, sz) + 0.02);
    }
    shadowCatchGeo.computeVertexNormals();
    shadowCatchGeo.computeBoundingSphere();
    const shadowCatchMat = new THREE.ShadowMaterial({
      color: '#0e1729',
      opacity: 0.56,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.extraMaterials.push(shadowCatchMat);
    const shadowCatchMesh = new THREE.Mesh(shadowCatchGeo, shadowCatchMat);
    shadowCatchMesh.name = 'ThanDaoShadowCatcher';
    shadowCatchMesh.receiveShadow = true;
    shadowCatchMesh.castShadow = false;
    this.scene.add(shadowCatchMesh);
  }

export function buildKhueVanCacAndPlaza(this: VietnamHeritageScene, pbr: ReturnType<typeof this.createPbrAssets>, renderer?: THREE.WebGLRenderer): void {
    buildVanMieuQuocTuGiamComplex({
      scene: this.scene,
      renderer,
      sharedMaterials: this.sharedMaterials!,
      leafAtlas: pbr.leafAtlas,
      cachedDongSon: this.cachedTextures?.dongSon,
      lanternSilkMaterial: this.lanternSilkMaterial!,
      lanternCoreMaterial: this.lanternCoreMaterial!,
      sharedShaders: this.sharedShaders,
      signageAtlas: this.signageAtlas,
      exclusionCircles: this.exclusionCircles,
      incenseSources: this.incenseSources,
      extraMaterials: this.extraMaterials,
      extraTextures: this.extraTextures,
      extraAnimatedUniforms: this.extraAnimatedUniforms
    });

    // Warm golden courtyard PointLights (harvested automatically by WorldRuntime LightBudgetManager <= 4 active)
    const courtLights: Array<[number, number, number, string, number, number]> = [
      [0, 4.4, 50.2, '#ffb65c', 4.2, 30],
      [0, 4.9, 44.2, '#ffad4c', 4.8, 34],
      [0, 5.4, 0.0, '#ffc46a', 6.8, 42],
      [0, 4.6, -37.2, '#ffae50', 3.8, 32],
      [0, 6.6, 0.0, '#ffaa42', 5.5, 18]
    ];
    for (let i = 0; i < courtLights.length; i++) {
      const [lx, ly, lz, hex, intensity, dist] = courtLights[i];
      const pl = new THREE.PointLight(hex, intensity, dist, 1.45);
      pl.position.set(lx, ly, lz);
      pl.name = `VanMieuCourtyardWarmLight_${i + 1}`;
      this.scene.add(pl);
    }

    // Subtle volumetric sun shafts pouring through Đại Trung Môn archway toward Khuê Văn Các
    const shaftParts: THREE.BufferGeometry[] = [];
    const shaftSpecs = [
      { x: -1.1, y: 4.3, z: 40.5, rx: 1.06, ry: -0.22, w: 3.4, len: 24 },
      { x: 0.2, y: 4.6, z: 39.2, rx: 1.04, ry: -0.18, w: 4.0, len: 26 },
      { x: 1.4, y: 4.2, z: 41.0, rx: 1.08, ry: -0.24, w: 3.2, len: 22 }
    ];
    for (const s of shaftSpecs) {
      const g = new THREE.PlaneGeometry(s.w, s.len);
      const count = g.attributes.position.count;
      const cols = new Float32Array(count * 3);
      for (let vi = 0; vi < count; vi++) {
        // Subtle warm golden tint for additive shaft glow
        cols[vi * 3] = 0.32;
        cols[vi * 3 + 1] = 0.21;
        cols[vi * 3 + 2] = 0.08;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      g.rotateX(s.rx);
      g.rotateY(s.ry);
      g.translate(s.x, s.y, s.z);
      shaftParts.push(g);
    }
    if (this.sharedShaders?.warmLightPool) {
      const shaftMesh = new THREE.Mesh(mergeNormalized(shaftParts), this.sharedShaders.warmLightPool.material);
      shaftMesh.name = 'DaiTrungMonGoldenSunShafts';
      shaftMesh.renderOrder = 3;
      this.scene.add(shaftMesh);
    }
  }
