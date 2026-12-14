import * as THREE from 'three';
import {
  BranchLeafAnchor,
  buildOrganicBotanicalTree,
  createBranchLeafSprayGeometry
} from '../../../framework/BotanicalTreeBuilder';
import { createGrassSwayMaterial } from '../../../shaders/grassSwayShader';
import {
  WeatherMode
} from '../../../shaders/livingNatureSystem';
import {
  VIETNAM_WATER_LEVEL,
  createEgretMaterial,
  getVietnamHeritageHeight
} from '../../../shaders/vietnamHeritageShader';
import {
  VietnamHeritageScene,
  _vnAtmosSunDir,
  _vnFogDuskTint,
  _vnHorizDay,
  _vnHorizDusk,
  _vnHorizNight,
  _vnSunDay,
  _vnSunDusk,
  _vnSunNight,
  _vnTmpFogCol,
  _vnTmpHorizCol,
  _vnTmpMidCol,
  _vnTmpSunCol,
  _vnTmpTopCol,
  _vnZenithDay,
  _vnZenithDusk,
  _vnZenithNight
} from '../VietnamHeritageScene';
import {
  clamp01,
  mergeNormalized,
  mulberry32
} from '../vietnamGeometryHelpers';

export function buildFlameAndBanyanTrees(this: VietnamHeritageScene, pbr: ReturnType<typeof this.createPbrAssets>): void {
    const group = new THREE.Group();
    group.name = 'VietnameseFlameAndBanyanTrees';

    const barkMat = this.sharedMaterials!.bark;
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#7ec852',
      map: pbr.leafAtlas,
      alphaTest: 0.28,
      roughness: 0.78,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    this.canopyLeafMaterial = canopyMat;
    const blossomMat = new THREE.MeshStandardMaterial({
      color: '#d95830',
      map: pbr.leafAtlas,
      alphaTest: 0.28,
      roughness: 0.76,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    const banglangMat = new THREE.MeshStandardMaterial({
      color: '#b480e0',
      map: pbr.leafAtlas,
      alphaTest: 0.28,
      roughness: 0.76,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    const pineMat = new THREE.MeshStandardMaterial({
      color: '#5ca256',
      map: pbr.leafAtlas,
      alphaTest: 0.28,
      roughness: 0.80,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    const palmMat = new THREE.MeshStandardMaterial({
      color: '#8cd058',
      map: pbr.leafAtlas,
      alphaTest: 0.28,
      roughness: 0.76,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(canopyMat, blossomMat, banglangMat, pineMat, palmMat);

    // Apply anti-shimmer Mip Coverage Boost + Sunlit Tropical Crown Shading to all 5 foliage materials
    for (const leafMat of [canopyMat, blossomMat, banglangMat, pineMat, palmMat]) {
      leafMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
             varying float vCrownShade;`
          )
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
             // Sunlit tropical crown shading: warm inner bounce + bright sunlit outer crown tips
             float crownRadial = clamp(length(position.xz) * 0.55 + (position.y * 0.35 + 0.5), 0.0, 1.0);
             vCrownShade = mix(0.64, 1.24, smoothstep(0.10, 0.90, crownRadial));`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
             varying float vCrownShade;`
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             #ifdef USE_MAP
               // Mip coverage boost prevents distant alpha-tested leaves from thinning out into dark dots
               vec2 leafDx = dFdx(vMapUv * 512.0);
               vec2 leafDy = dFdy(vMapUv * 512.0);
               float leafMip = max(0.0, 0.5 * log2(max(dot(leafDx, leafDx), dot(leafDy, leafDy))));
               diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + leafMip * 0.38));
             #endif`
          )
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
             reflectedLight.directDiffuse *= vCrownShade;
             reflectedLight.indirectDiffuse *= mix(0.84, 1.15, clamp(vCrownShade, 0.0, 1.0));`
          );
      };
      leafMat.customProgramCacheKey = () => 'vn-foliage-crown-mip-v2';
    }

    type TreeSpecies = 'banyan' | 'flame' | 'banglang' | 'pine' | 'palm' | 'xacu';
    interface TreePlacement {
      x: number;
      z: number;
      scale: number;
      species: TreeSpecies;
      isHeroFramed?: boolean;
    }

    const baseCoords: TreePlacement[] = [
      // 6 Hero Spawn Framing Trees along Văn Miếu Forecourt (isHeroFramed bypasses broad circle check)
      { x: -14.8, z: 55.2, scale: 1.45, species: 'flame', isHeroFramed: true },
      { x: 14.8, z: 55.2, scale: 1.45, species: 'flame', isHeroFramed: true },
      { x: -18.5, z: 49.0, scale: 1.48, species: 'banglang', isHeroFramed: true },
      { x: 18.5, z: 49.0, scale: 1.48, species: 'banglang', isHeroFramed: true },
      { x: -16.2, z: 41.2, scale: 1.52, species: 'banyan', isHeroFramed: true },
      { x: 16.2, z: 41.2, scale: 1.52, species: 'banyan', isHeroFramed: true },
      // Curated inner & regional landmarks
      { x: -28, z: -26, scale: 1.9, species: 'banyan' },
      { x: 28, z: -26, scale: 1.95, species: 'xacu' },
      { x: -96, z: -58, scale: 1.9, species: 'flame' },
      { x: 64, z: -56, scale: 1.95, species: 'banglang' },
      { x: -26, z: 86, scale: 1.8, species: 'banyan' },
      { x: 28, z: 88, scale: 1.9, species: 'flame' },
      { x: 118, z: -18, scale: 1.9, species: 'xacu' },
      { x: -82, z: -88, scale: 1.85, species: 'banyan' },
      { x: 92, z: -92, scale: 1.95, species: 'banglang' },
      { x: -112, z: 68, scale: 1.9, species: 'flame' },
      { x: -242, z: 42, scale: 1.85, species: 'banyan' },
      { x: 235, z: 45, scale: 1.9, species: 'flame' },
      { x: 215, z: -72, scale: 1.85, species: 'banglang' },
      { x: -255, z: 115, scale: 1.95, species: 'pine' },
      { x: 285, z: 68, scale: 1.85, species: 'flame' },
      { x: -58, z: 122, scale: 1.8, species: 'flame' },
      { x: 58, z: 122, scale: 1.85, species: 'banglang' },
      { x: -175, z: 190, scale: 1.95, species: 'xacu' },
      { x: 175, z: 190, scale: 1.9, species: 'flame' },
      { x: -175, z: 265, scale: 1.85, species: 'palm' },
      { x: 175, z: 265, scale: 1.9, species: 'flame' },
      { x: -72, z: 292, scale: 1.85, species: 'palm' },
      { x: 72, z: 292, scale: 1.9, species: 'flame' },
      { x: -120, z: 330, scale: 1.8, species: 'palm' },
      { x: 92, z: 345, scale: 1.85, species: 'palm' },
      { x: -280, z: 185, scale: 1.9, species: 'banyan' },
      { x: 310, z: 165, scale: 1.85, species: 'flame' },
      { x: -145, z: -135, scale: 1.9, species: 'pine' },
      { x: 145, z: -135, scale: 1.9, species: 'banyan' },
      { x: -275, z: -195, scale: 2.0, species: 'pine' },
      { x: 255, z: -185, scale: 1.9, species: 'banyan' },
      { x: -65, z: -215, scale: 1.95, species: 'flame' },
      { x: 65, z: -215, scale: 1.95, species: 'xacu' },
      { x: 24, z: 365, scale: 1.8, species: 'palm' },
      { x: -32, z: 410, scale: 1.85, species: 'palm' },
      { x: 38, z: 415, scale: 1.8, species: 'palm' },
      { x: -490, z: -20, scale: 1.9, species: 'pine' },
      { x: -505, z: 180, scale: 1.95, species: 'flame' },
      { x: -520, z: 310, scale: 1.9, species: 'palm' },
      { x: 505, z: -85, scale: 1.9, species: 'pine' },
      { x: 525, z: 210, scale: 1.9, species: 'flame' },
      { x: 565, z: 360, scale: 1.85, species: 'palm' },
      { x: -420, z: 295, scale: 1.9, species: 'banglang' },
      { x: 430, z: 295, scale: 1.9, species: 'banyan' },
      { x: 920, z: 140, scale: 1.95, species: 'flame' },
      { x: -910, z: 280, scale: 1.9, species: 'banyan' },
      { x: 895, z: -235, scale: 1.95, species: 'pine' },
      // Structured North-South Heritage Boulevard avenue trees (Văn Miếu -> Sài Gòn Grand Park)
      { x: -13.5, z: 82, scale: 1.75, species: 'xacu' },
      { x: 13.5, z: 82, scale: 1.75, species: 'xacu' },
      { x: -13.5, z: 108, scale: 1.8, species: 'flame' },
      { x: 13.5, z: 108, scale: 1.8, species: 'banglang' },
      { x: -13.5, z: 134, scale: 1.8, species: 'xacu' },
      { x: 13.5, z: 134, scale: 1.8, species: 'xacu' },
      // Saigon East-West Boulevard (Bến Thành <-> Nhà thờ Đức Bà <-> Dinh Độc Lập)
      { x: -64, z: 175, scale: 1.75, species: 'xacu' },
      { x: -34, z: 175, scale: 1.8, species: 'flame' },
      { x: 34, z: 175, scale: 1.8, species: 'banglang' },
      { x: 64, z: 175, scale: 1.75, species: 'xacu' },
      { x: -64, z: 205, scale: 1.75, species: 'banglang' },
      { x: 64, z: 205, scale: 1.75, species: 'flame' },
      // Hoàn Kiếm -> Hội An Heritage Avenue
      { x: 112, z: 26, scale: 1.75, species: 'flame' },
      { x: 112, z: 46, scale: 1.75, species: 'banyan' },
      { x: 134, z: 32, scale: 1.75, species: 'banglang' },
      { x: 134, z: 52, scale: 1.75, species: 'flame' },
      // Văn Miếu -> Huế Imperial Avenue
      { x: -88, z: 28, scale: 1.8, species: 'banyan' },
      { x: -88, z: 50, scale: 1.8, species: 'flame' },
      { x: -126, z: 30, scale: 1.8, species: 'xacu' },
      { x: -126, z: 52, scale: 1.8, species: 'banglang' }
    ];

    const randGen = mulberry32(773199);
    const regionClusters: Array<{
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      target: number;
      speciesPool: TreeSpecies[];
    }> = [
        // Tight lush woodland groves framing Hanoi Core & Hoàn Kiếm parkland (no sparse random dots)
        { cx: -68, cz: 72, rx: 38, rz: 32, target: 14, speciesPool: ['banyan', 'flame', 'banglang', 'xacu'] },
        { cx: 118, cz: -18, rx: 42, rz: 36, target: 14, speciesPool: ['banyan', 'flame', 'xacu'] },
        // North highlands pine groves (Fansipan / Sapa / Yên Tử / Đền Hùng)
        { cx: -210, cz: -175, rx: 110, rz: 65, target: 22, speciesPool: ['pine', 'banyan'] },
        { cx: 215, cz: -180, rx: 110, rz: 65, target: 18, speciesPool: ['pine', 'flame', 'banyan'] },
        // Central highlands & heritage woodland belts (Biển Hồ, Huế, Hội An)
        { cx: -280, cz: 85, rx: 95, rz: 65, target: 20, speciesPool: ['pine', 'banglang', 'xacu'] },
        { cx: 255, cz: 88, rx: 85, rz: 60, target: 18, speciesPool: ['flame', 'banglang', 'banyan', 'xacu'] },
        // South Saigon Park groves & Mekong palms (tight clusters framing Dinh Độc Lập & Nhà thờ Đức Bà)
        { cx: -165, cz: 225, rx: 55, rz: 45, target: 12, speciesPool: ['palm', 'flame', 'banyan'] },
        { cx: 165, cz: 225, rx: 55, rz: 45, target: 12, speciesPool: ['palm', 'flame', 'banyan'] },
        { cx: 0, cz: 335, rx: 160, rz: 70, target: 16, speciesPool: ['palm', 'flame', 'banyan'] }
      ];

    const trunkParts: THREE.BufferGeometry[] = [];
    const leafAnchors: BranchLeafAnchor[] = [];
    const rand = mulberry32(314159);
    const placedPositions: Array<[number, number]> = [];
    let totalPlacedTrees = 0;

    const tryPlaceTree = (tc: TreePlacement): boolean => {
      const canopyClearance = Math.max(8.5, 5.5 * tc.scale);
      const treeReservationRadius = tc.isHeroFramed
        ? Math.max(3.2, 2.4 * tc.scale)
        : Math.max(4.5, 3.8 * tc.scale);
      if (tc.isHeroFramed) {
        if (Math.abs(tc.x) < 11.5) return false;
        // Even hero-framed trees must not clip into buildings, mountains, or other trees
        if (this.placementRegistry.hasOverlap(tc.x, tc.z, treeReservationRadius, ['building', 'mountain', 'tree'])) {
          return false;
        }
      } else {
        if (this.isInsideArchitecturalFootprint(tc.x, tc.z, canopyClearance)) return false;
      }
      const gy = getVietnamHeritageHeight(tc.x, tc.z);
      const minY = tc.isHeroFramed ? 0.40 : 0.72;
      if (gy < minY || gy > 42.0) return false;

      if (!tc.isHeroFramed) {
        const n1 = getVietnamHeritageHeight(tc.x + 3.5, tc.z);
        const n2 = getVietnamHeritageHeight(tc.x - 3.5, tc.z);
        const n3 = getVietnamHeritageHeight(tc.x, tc.z + 3.5);
        const n4 = getVietnamHeritageHeight(tc.x, tc.z - 3.5);
        if (Math.min(n1, n2, n3, n4) < 0.42) return false;
        const maxDiff = Math.max(Math.abs(n1 - gy), Math.abs(n2 - gy), Math.abs(n3 - gy), Math.abs(n4 - gy));
        if (maxDiff > 1.85) return false;
        for (let k = 0; k < placedPositions.length; k++) {
          const dx = tc.x - placedPositions[k][0];
          const dz = tc.z - placedPositions[k][1];
          if (dx * dx + dz * dz < 64.0) return false;
        }
      }

      if (!this.placementRegistry.tryReserveCircle(tc.x, tc.z, treeReservationRadius, 'tree', ['building', 'mountain', 'tree'])) {
        return false;
      }

      placedPositions.push([tc.x, tc.z]);
      this.exclusionCircles.push({ x: tc.x, z: tc.z, r: 3.0 });
      totalPlacedTrees++;

      const inHanoiCore = Math.hypot(tc.x, tc.z) < 160;
      buildOrganicBotanicalTree({
        x: tc.x,
        groundY: gy,
        z: tc.z,
        scale: tc.scale,
        species: tc.species,
        isHero: Boolean(tc.isHeroFramed),
        castShadow: inHanoiCore,
        rand,
        getHeight: getVietnamHeritageHeight,
        outTrunkParts: trunkParts,
        outLeafAnchors: leafAnchors
      });
      return true;
    };

    for (const tc of baseCoords) {
      tryPlaceTree(tc);
    }

    for (const cluster of regionClusters) {
      let added = 0;
      let attempts = 0;
      while (added < cluster.target && attempts < cluster.target * 24 && totalPlacedTrees < 292) {
        attempts++;
        const tx = cluster.cx + (randGen() * 2 - 1) * cluster.rx;
        const tz = cluster.cz + (randGen() * 2 - 1) * cluster.rz;
        const sp = cluster.speciesPool[attempts % cluster.speciesPool.length];
        const sc = 1.15 + randGen() * 0.75;
        if (tryPlaceTree({ x: tx, z: tz, scale: sc, species: sp })) {
          added++;
        }
      }
    }

    if (trunkParts.length > 0) {
      const trunkMesh = new THREE.Mesh(mergeNormalized(trunkParts), barkMat);
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      group.add(trunkMesh);
    }

    const clusterGeo = createBranchLeafSprayGeometry();

    const leafTint = new THREE.Color();
    const branchDir = new THREE.Vector3();
    const twistQuat = new THREE.Quaternion();
    const populateLeaves = (
      anchors: BranchLeafAnchor[],
      mat: THREE.MeshStandardMaterial,
      name: string,
      allowShadow: boolean,
      paletteHexes: string[]
    ) => {
      if (anchors.length === 0) return;
      const im = new THREE.InstancedMesh(clusterGeo, mat, anchors.length);
      im.name = name;
      im.castShadow = allowShadow;
      const dummy = this.tmpMat;
      const pos = this.tmpPos;
      const quat = this.tmpQuat;
      const scale = this.tmpScale;
      const upAxis = new THREE.Vector3(0, 1, 0);
      anchors.forEach((a, i) => {
        pos.set(a.x, a.y, a.z);
        // Orient each leaf spray outward along its parent branch/twig growth direction
        branchDir.set(a.dirX, a.dirY, a.dirZ);
        if (branchDir.lengthSq() < 1e-4) branchDir.set(0, 1, 0);
        else branchDir.normalize();
        quat.setFromUnitVectors(upAxis, branchDir);
        twistQuat.setFromAxisAngle(branchDir, rand() * Math.PI * 2);
        quat.premultiply(twistQuat);
        scale.set(a.scale, a.scale * 0.88, a.scale);
        dummy.compose(pos, quat, scale);
        im.setMatrixAt(i, dummy);
        leafTint.set(paletteHexes[i % paletteHexes.length]);
        im.setColorAt(i, leafTint);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      group.add(im);
    };

    populateLeaves(
      leafAnchors.filter((a) => a.species === 'banyan' || a.species === 'xacu'),
      canopyMat,
      'BanyanTreeCanopies',
      true,
      ['#789868', '#98b478', '#5e7e52', '#a8bc7a']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'flame'),
      blossomMat,
      'RoyalPoincianaFlameCanopies',
      true,
      ['#829c64', '#9eb470', '#c86a42', '#708c58']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'banglang'),
      banglangMat,
      'BangLangVioletCanopies',
      false,
      ['#9888b2', '#7a8a78', '#ad9ac8', '#688068']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'pine'),
      pineMat,
      'HighlandPineCanopies',
      false,
      ['#7a9678', '#94b08c', '#627c62']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'palm'),
      palmMat,
      'SouthernPalmCanopies',
      false,
      ['#86a870', '#a4be7c', '#6e905a']
    );
    this.scene.add(group);
  }

export function buildMeadowGrass(this: VietnamHeritageScene, sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    const count = 2800;
    // Multi-blade natural grass tuft (2 fuller crossed blades -> 6 tris/tuft)
    // with roots extending to y = -0.22 so blades NEVER float on sloped or tessellated terrain.
    const bladePositions: number[] = [];
    const bladeUvs: number[] = [];
    const bladeIndices: number[] = [];
    const tuftBlades: Array<{ angle: number; ox: number; oz: number; h: number; w: number; lean: number }> = [
      { angle: 0.0, ox: 0.0, oz: 0.0, h: 0.78, w: 0.122, lean: 0.16 },
      { angle: 1.57, ox: -0.04, oz: 0.04, h: 0.68, w: 0.114, lean: 0.17 }
    ];
    for (let b = 0; b < tuftBlades.length; b++) {
      const tb = tuftBlades[b];
      const c = Math.cos(tb.angle);
      const s = Math.sin(tb.angle);
      const baseIdx = b * 5;
      const hw0 = tb.w;
      const hw1 = tb.w * 0.56;
      const yRoot = -0.22;
      const yMid = tb.h * 0.48;
      const yTip = tb.h;
      const lMid = tb.lean * 0.30;
      const lTip = tb.lean;
      // Rotate local blade (x across width, z along lean) around Y by tb.angle
      const pts: Array<[number, number, number]> = [
        [-hw0, yRoot, 0],
        [hw0, yRoot, 0],
        [-hw1, yMid, lMid],
        [hw1, yMid, lMid],
        [0, yTip, lTip]
      ];
      for (const [lx, ly, lz] of pts) {
        bladePositions.push(tb.ox + lx * c - lz * s, ly, tb.oz + lx * s + lz * c);
      }
      bladeUvs.push(0, 0, 1, 0, 0, 0.5, 1, 0.5, 0.5, 1);
      bladeIndices.push(
        baseIdx + 0, baseIdx + 1, baseIdx + 2,
        baseIdx + 1, baseIdx + 3, baseIdx + 2,
        baseIdx + 2, baseIdx + 3, baseIdx + 4
      );
    }
    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladePositions, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bladeUvs, 2));
    bladeGeo.setIndex(bladeIndices);
    bladeGeo.computeVertexNormals();

    this.grassMaterial = createGrassSwayMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 2.0,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.85,
      gustiness: this.currentConfig?.wind?.gustiness ?? 0.52,
      windDirection: windDir2D,
      sunDirection: sunDir,
      baseColor: '#144216',
      tipColor: '#58962e'
    });
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.grassMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.grassMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, count);
    grassMesh.name = 'InstancedGrass';

    const rand = mulberry32(552211);
    const dummy = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const scale = this.tmpScale;
    const upAxis = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();

    const parkCenters: Array<[number, number, number]> = [
      [0, 12, 165],       // Hanoi Core parks & Văn Miếu outer lawns
      [-64, -26, 42],     // NW Văn Miếu outer botanical flank
      [68, -38, 42],      // NE Văn Miếu outer botanical flank
      [130, 22, 36],      // East Hoàn Kiếm / Old Quarter park flank
      [-210, 52, 95],     // Huế Imperial gardens
      [175, 45, 85],      // Hội An outskirts
      [-340, 260, 125],   // Đà Lạt pine meadows
      [0, 240, 130],      // Sài Gòn parklands
      [-185, -55, 85],    // Sapa foothills
      [45, -210, 115],    // Hạ Long green karsts
      [-350, -155, 90],   // Mỹ Sơn jungle glades
      [-455, 42, 110],    // Tây Nguyên highlands
      [-115, 345, 95],    // Cần Thơ riverbanks
      [-185, -195, 90],   // Đền Hùng slopes
      [186, -175, 95]     // Chùa Hương valley
    ];

    let placed = 0;
    const focusQuota = Math.round(count * 0.70);
    for (let i = 0; i < count * 8 && placed < count; i++) {
      let gx: number;
      let gz: number;
      if (placed < focusQuota) {
        const park = parkCenters[i % parkCenters.length];
        const rad = Math.sqrt(rand()) * park[2];
        const ang = rand() * Math.PI * 2;
        gx = park[0] + Math.cos(ang) * rad;
        gz = park[1] + Math.sin(ang) * rad;
      } else {
        gx = (rand() - 0.5) * 2040;
        gz = -660 + rand() * 1420;
      }

      if (this.isInsideArchitecturalFootprint(gx, gz, 2.0)) continue;
      const gy = getVietnamHeritageHeight(gx, gz);
      if (gy <= 0.72 || gy >= 32.0) continue;
      const eps = 1.5;
      const hL = getVietnamHeritageHeight(gx - eps, gz);
      const hR = getVietnamHeritageHeight(gx + eps, gz);
      const hD = getVietnamHeritageHeight(gx, gz - eps);
      const hU = getVietnamHeritageHeight(gx, gz + eps);
      const dHx = (hR - hL) / (2.0 * eps);
      const dHz = (hU - hD) / (2.0 * eps);
      const normalY = 1.0 / Math.sqrt(dHx * dHx + 1.0 + dHz * dHz);
      if (normalY < 0.78) continue;
      if (
        gy < 3.5 &&
        (getVietnamHeritageHeight(gx + 4.5, gz) <= 0.25 ||
          getVietnamHeritageHeight(gx - 4.5, gz) <= 0.25 ||
          getVietnamHeritageHeight(gx, gz + 4.5) <= 0.25 ||
          getVietnamHeritageHeight(gx, gz - 4.5) <= 0.25)
      ) {
        continue;
      }

      const sc = 0.72 + rand() * 0.68;
      // Anchor to the lowest neighbor sample so tufts never float above convex terrain triangles
      const seatedY = Math.min(gy, hL, hR, hD, hU) - 0.04;
      pos.set(gx, seatedY, gz);
      quat.setFromAxisAngle(upAxis, rand() * Math.PI * 2);
      scale.set(sc, sc, sc);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);
      col.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.60, 0.30 + rand() * 0.14);
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    this.worldRuntime.registerScalableFoliage(grassMesh, placed);
    grassMesh.count = Math.max(
      1,
      Math.round(placed * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);

    // 2,200 Shoreline Reeds along wet/dry transitions & Hoàn Kiếm / Gò Rùa / Đảo Ngọc banks (reusing grassMaterial for 0 extra materials)
    const reedTarget = 1500;
    const reedMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, reedTarget);
    reedMesh.name = 'InstancedShorelineReeds';
    let reedPlaced = 0;
    const randReed = mulberry32(991144);
    for (let i = 0; i < reedTarget * 18 && reedPlaced < reedTarget; i++) {
      let rx: number;
      let rz: number;
      if (i % 4 === 0 && reedPlaced < 450) {
        // Curated shoreline reed clusters ringing Hồ Hoàn Kiếm banks, Gò Rùa & Đảo Ngọc (strictly outside central water)
        const ang = randReed() * Math.PI * 2;
        if (i % 8 === 0) {
          // Gò Rùa shallow rim - delicate low lakeside grass tufts (0.30..0.50m, muted olive-emerald, never giant neon spikes!)
          const rad = 9.4 + randReed() * 0.85;
          rx = 52.0 + Math.cos(ang) * rad;
          rz = 22.0 + Math.sin(ang) * rad;
          const rSc = 0.72 + randReed() * 0.36;
          pos.set(rx, VIETNAM_WATER_LEVEL + 0.08, rz);
          quat.setFromAxisAngle(upAxis, randReed() * Math.PI * 2);
          scale.set(rSc * 0.38, rSc * 0.44, rSc * 0.38);
          dummy.compose(pos, quat, scale);
          reedMesh.setMatrixAt(reedPlaced, dummy);
          col.setHSL(0.24 + randReed() * 0.05, 0.36, 0.22 + randReed() * 0.07);
          reedMesh.setColorAt(reedPlaced, col);
          reedPlaced++;
          continue;
        } else {
          // Hoàn Kiếm superellipse inner bank (strictly in shallow water, inside stone wall)
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const norm = Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(s), 3.2), 1.0 / 3.2);
          const rScale = 0.865 + randReed() * 0.045;
          const rad = (40.0 * rScale) / Math.max(norm, 1e-4);
          rx = 62.0 + c * rad;
          rz = 22.0 + s * rad;
        }
        if (Math.hypot(rx, rz) < 25.5) continue;
        if (rx > 79.0 && Math.abs(rz - 3.0) < 3.6) continue;
        if (rx > 82.0 && rz >= 18.0 && rz <= 24.4) continue;
        const rSc = 1.15 + randReed() * 0.75;
        pos.set(rx, VIETNAM_WATER_LEVEL - 0.24, rz);
        quat.setFromAxisAngle(upAxis, randReed() * Math.PI * 2);
        scale.set(rSc * 0.85, rSc * 1.55, rSc * 0.85);
        dummy.compose(pos, quat, scale);
        reedMesh.setMatrixAt(reedPlaced, dummy);
        col.setHSL(0.25 + randReed() * 0.06, 0.54, 0.26 + randReed() * 0.10);
        reedMesh.setColorAt(reedPlaced, col);
        reedPlaced++;
        continue;
      }
      rx = (randReed() - 0.5) * 900;
      rz = -350 + randReed() * 880;
      if (this.isExcluded(rx, rz, 1.5)) continue;
      const ry = getVietnamHeritageHeight(rx, rz);
      if (ry < 0.04 || ry > 0.58) continue;
      const rSc = 1.35 + randReed() * 0.95;
      pos.set(rx, ry - 0.06, rz);
      quat.setFromAxisAngle(upAxis, randReed() * Math.PI * 2);
      scale.set(rSc * 0.75, rSc * 1.45, rSc * 0.75);
      dummy.compose(pos, quat, scale);
      reedMesh.setMatrixAt(reedPlaced, dummy);
      col.setHSL(0.25 + randReed() * 0.06, 0.52, 0.28 + randReed() * 0.10);
      reedMesh.setColorAt(reedPlaced, col);
      reedPlaced++;
    }
    this.worldRuntime.registerScalableFoliage(reedMesh, reedPlaced);
    reedMesh.count = Math.max(
      1,
      Math.round(reedPlaced * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    reedMesh.instanceMatrix.needsUpdate = true;
    if (reedMesh.instanceColor) reedMesh.instanceColor.needsUpdate = true;
    this.scene.add(reedMesh);

    // 2,400 Meadow Wildflowers clustered in Hanoi & highland park meadows
    const flowerCount = 1600;
    const flowerGeo = new THREE.BufferGeometry();
    flowerGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -0.11, 0.22, 0.0, 0.11, 0.22, 0.0, 0.0, 0.28, 0.11,
          0.0, 0.22, -0.11, 0.0, 0.22, 0.11, 0.11, 0.28, 0.0
        ],
        3
      )
    );
    flowerGeo.setIndex([0, 1, 2, 3, 4, 5]);
    flowerGeo.computeVertexNormals();
    const flowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(flowerMat);

    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    flowerMesh.name = 'InstancedMeadowWildflowers';
    flowerMesh.castShadow = false;
    flowerMesh.receiveShadow = false;
    const flowerColors = [
      new THREE.Color('#ffd84d'),
      new THREE.Color('#ff8aa6'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#c28dff'),
      new THREE.Color('#ff9d3b')
    ];
    let flowerPlaced = 0;
    const randFlower = mulberry32(337722);
    for (let i = 0; i < flowerCount * 10 && flowerPlaced < flowerCount; i++) {
      const park = parkCenters[i % parkCenters.length];
      const rad = Math.sqrt(randFlower()) * park[2];
      const ang = randFlower() * Math.PI * 2;
      const fx = park[0] + Math.cos(ang) * rad;
      const fz = park[1] + Math.sin(ang) * rad;
      if (this.isInsideArchitecturalFootprint(fx, fz, 2.5)) continue;
      const fy = getVietnamHeritageHeight(fx, fz);
      if (fy <= 0.72 || fy >= 28.0) continue;
      const fDx = (getVietnamHeritageHeight(fx + 1.5, fz) - getVietnamHeritageHeight(fx - 1.5, fz)) / 3.0;
      const fDz = (getVietnamHeritageHeight(fx, fz + 1.5) - getVietnamHeritageHeight(fx, fz - 1.5)) / 3.0;
      if (1.0 / Math.sqrt(fDx * fDx + 1.0 + fDz * fDz) < 0.78) continue;
      const fSc = 0.75 + randFlower() * 0.75;
      pos.set(fx, fy - 0.05, fz);
      quat.setFromAxisAngle(upAxis, randFlower() * Math.PI * 2);
      scale.set(fSc, fSc, fSc);
      dummy.compose(pos, quat, scale);
      flowerMesh.setMatrixAt(flowerPlaced, dummy);
      flowerMesh.setColorAt(flowerPlaced, flowerColors[flowerPlaced % flowerColors.length]);
      flowerPlaced++;
    }
    this.worldRuntime.registerScalableFoliage(flowerMesh, flowerPlaced);
    flowerMesh.count = Math.max(
      1,
      Math.round(flowerPlaced * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.scene.add(flowerMesh);

    // 720 Instanced Botanical Fern & Shrub Tufts closing outer NW, NE & E lawn voids (0 extra materials!)
    if (this.canopyLeafMaterial) {
      const shrubParts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.PlaneGeometry(1.15, 0.78);
        sp.rotateX(0.32);
        sp.rotateY((k / 3) * Math.PI);
        sp.translate(0, 0.34, 0);
        shrubParts.push(sp);
      }
      const shrubGeo = mergeNormalized(shrubParts);
      const shrubTarget = 580;
      const shrubMesh = new THREE.InstancedMesh(shrubGeo, this.canopyLeafMaterial, shrubTarget);
      shrubMesh.name = 'InstancedParkShrubs';
      shrubMesh.castShadow = false;
      shrubMesh.receiveShadow = true;
      const shrubZones: Array<[number, number, number]> = [
        [-64, -24, 34],
        [-78, -50, 28],
        [-84, 8, 26],
        [66, -42, 34],
        [94, -36, 28],
        [130, 24, 32],
        [124, 52, 24]
      ];
      let shrubPlaced = 0;
      const randShrub = mulberry32(448822);
      for (let i = 0; i < shrubTarget * 10 && shrubPlaced < shrubTarget; i++) {
        const z = shrubZones[i % shrubZones.length];
        const rad = Math.sqrt(randShrub()) * z[2];
        const ang = randShrub() * Math.PI * 2;
        const sx = z[0] + Math.cos(ang) * rad;
        const sz = z[1] + Math.sin(ang) * rad;
        if (this.isInsideArchitecturalFootprint(sx, sz, 2.5)) continue;
        const sy = getVietnamHeritageHeight(sx, sz);
        if (sy <= 0.72 || sy >= 26.0) continue;
        const sc = 0.65 + randShrub() * 0.68;
        pos.set(sx, sy - 0.05, sz);
        quat.setFromAxisAngle(upAxis, randShrub() * Math.PI * 2);
        scale.set(sc, sc * (0.85 + randShrub() * 0.35), sc);
        dummy.compose(pos, quat, scale);
        shrubMesh.setMatrixAt(shrubPlaced, dummy);
        col.setHSL(0.28 + (randShrub() - 0.5) * 0.05, 0.55, 0.38 + randShrub() * 0.16);
        shrubMesh.setColorAt(shrubPlaced, col);
        shrubPlaced++;
      }
      this.worldRuntime.registerScalableFoliage(shrubMesh, shrubPlaced);
      shrubMesh.count = Math.max(
        1,
        Math.round(shrubPlaced * this.worldRuntime.getQualitySettings().foliageDensityScale)
      );
      shrubMesh.instanceMatrix.needsUpdate = true;
      if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
      shrubMesh.computeBoundingSphere();
      this.scene.add(shrubMesh);
    }
  }

export function buildWhiteEgrets(this: VietnamHeritageScene, sunDir: THREE.Vector3): void {
    const count = 24;
    const positions = new Float32Array([
      // Sleek elongated egret neck/body/tail spine
      0.0, 0.01, 0.44, -0.05, 0.0, 0.08, 0.05, 0.0, 0.08,
      -0.05, 0.0, 0.08, 0.0, 0.0, -0.34, 0.05, 0.0, 0.08,
      // Left inner wing
      -0.04, 0.0, 0.14, -0.44, 0.05, 0.06, -0.42, 0.03, -0.10,
      -0.04, 0.0, 0.14, -0.42, 0.03, -0.10, -0.04, 0.0, -0.18,
      // Left tapered outer wingtip
      -0.44, 0.05, 0.06, -0.92, 0.02, -0.12, -0.42, 0.03, -0.10,
      // Right inner wing
      0.04, 0.0, 0.14, 0.42, 0.03, -0.10, 0.44, 0.05, 0.06,
      0.04, 0.0, 0.14, 0.04, 0.0, -0.18, 0.42, 0.03, -0.10,
      // Right tapered outer wingtip
      0.44, 0.05, 0.06, 0.42, 0.03, -0.10, 0.92, 0.02, -0.12
    ]);
    const uvs = new Float32Array([
      0.5, 0.95, 0.48, 0.6, 0.52, 0.6,
      0.48, 0.6, 0.5, 0.05, 0.52, 0.6,
      0.48, 0.78, 0.25, 0.6, 0.25, 0.2,
      0.48, 0.78, 0.25, 0.2, 0.48, 0.14,
      0.25, 0.6, 0.0, 0.28, 0.25, 0.2,
      0.52, 0.78, 0.75, 0.2, 0.75, 0.6,
      0.52, 0.78, 0.52, 0.14, 0.75, 0.2,
      0.75, 0.6, 0.75, 0.2, 1.0, 0.28
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    this.egretMaterial = createEgretMaterial(sunDir);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.egretMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.egretMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    this.egretsMesh = new THREE.InstancedMesh(geo, this.egretMaterial, count);
    this.egretsMesh.name = 'SoaringWhiteEgrets';

    const rand = mulberry32(808080);
    for (let i = 0; i < count; i++) {
      const isHanoiGlide = i < 8;
      this.egretOrbits.push({
        centerX: isHanoiGlide ? -10 + rand() * 95 : (rand() - 0.5) * 440,
        centerZ: isHanoiGlide ? -10 + rand() * 58 : -120 + (rand() - 0.5) * 460,
        radiusX: isHanoiGlide ? 18 + rand() * 16 : 42 + rand() * 88,
        radiusZ: isHanoiGlide ? 18 + rand() * 16 : 38 + rand() * 78,
        altitude: isHanoiGlide ? 14.5 + rand() * 13.0 : 24 + rand() * 30,
        angularSpeed: (0.06 + rand() * 0.08) * (i % 2 === 0 ? 1 : -1),
        phase: rand() * Math.PI * 2,
        scale: 0.42 + rand() * 0.18
      });
    }

    this.updateEgrets(0);
    this.scene.add(this.egretsMesh);
  }

export function updateJunkBoats(this: VietnamHeritageScene, elapsedTime: number, cameraPos?: THREE.Vector3): void {
    const maxDistSq = 750 * 750;
    for (const jb of this.junkBoats) {
      if (elapsedTime > 0) {
        if (!jb.group.visible || (jb.group.parent && !jb.group.parent.visible)) {
          continue;
        }
        if (cameraPos) {
          const dx = jb.centerX - cameraPos.x;
          const dz = jb.centerZ - cameraPos.z;
          if (dx * dx + dz * dz > maxDistSq) {
            continue;
          }
        }
      }
      const ang = jb.phase + elapsedTime * jb.speed;
      const bob = Math.sin(elapsedTime * 1.45 + jb.phase) * 0.085;
      const roll = Math.sin(elapsedTime * 1.15 + jb.phase * 2.0) * 0.038;
      const pitch = Math.cos(elapsedTime * 0.95 + jb.phase * 1.3) * 0.026;

      if (jb.radiusX > 3.0) {
        // Hạ Long Bay sailing junk boats with graceful orbital tacking & ocean swell pitch/roll
        let x = jb.centerX + Math.cos(ang) * jb.radiusX;
        let z = jb.centerZ + Math.sin(ang) * jb.radiusZ;
        // Runtime shoreline collision guard: if dynamic trajectory ever approaches land (height > -0.35m),
        // gently clamp orbit toward center so the boat remains strictly in navigable water!
        const terrainH = getVietnamHeritageHeight(x, z);
        if (terrainH > -0.35) {
          x = jb.centerX + Math.cos(ang) * (jb.radiusX * 0.5);
          z = jb.centerZ + Math.sin(ang) * (jb.radiusZ * 0.5);
        }
        const vx = -Math.sin(ang) * jb.radiusX * jb.speed;
        const vz = Math.cos(ang) * jb.radiusZ * jb.speed;
        const heading = Math.atan2(-vz, vx);

        jb.group.position.set(x, VIETNAM_WATER_LEVEL + bob, z);
        jb.group.rotation.set(roll, heading, pitch);
      } else {
        // Cái Răng floating market boats & Trà Sư sampans: gentle oar-stroke drift + wave rock
        const oarSurge = Math.sin(elapsedTime * 1.1 + jb.phase) * 0.35;
        const x = jb.centerX + Math.sin(ang) * jb.radiusX * 0.45 + oarSurge * 0.25;
        const z = jb.centerZ + Math.cos(ang * 0.85) * jb.radiusZ * 0.45;
        const baseYaw = this.boatBaseYaws.get(jb.group) ?? 0;
        const yawSway = Math.sin(elapsedTime * 0.65 + jb.phase) * 0.055;

        jb.group.position.set(x, VIETNAM_WATER_LEVEL + bob * 0.78, z);
        jb.group.rotation.set(roll * 0.85, baseYaw + yawSway, pitch * 0.9);
      }
    }
  }

export function setAtmosphereState(this: VietnamHeritageScene, state: { timeOfDay: number; weather: WeatherMode }): void {
    if (!this.isInitialized) return;
    const rawHour = Number.isFinite(state?.timeOfDay) ? state.timeOfDay : 17.0;
    const hour = ((rawHour % 24) + 24) % 24;
    const weather: WeatherMode = state?.weather ?? 'clear';

    // Map timeOfDay (0..24) to physical sun elevation & color mood
    const solarAngle = ((hour - 6.0) / 12.0) * Math.PI;
    const sunY = Math.sin(solarAngle);
    const dayAmount = clamp01((sunY + 0.14) / 0.62);
    const duskAmount = clamp01(1.0 - Math.abs(sunY - 0.12) / 0.34);
    const nightAmount = clamp01(1.0 - dayAmount);

    const sunAz = (hour - 12.0) * 0.24;
    const elevY = Math.max(0.12, sunY * 0.85 + 0.18);
    const sunDir = _vnAtmosSunDir.set(Math.sin(sunAz), elevY, -Math.cos(sunAz) * 0.85).normalize();
    if (nightAmount > 0.7) {
      sunDir.set(0.35, 0.58, -0.72).normalize();
    }

    // Colors across night -> golden sunset -> sunlit noon (zero per-call THREE.Color allocations)
    const darkNight = clamp01((nightAmount - 0.60) / 0.40);
    const topCol = _vnTmpTopCol.copy(_vnZenithDay).lerp(_vnZenithDusk, duskAmount).lerp(_vnZenithNight, darkNight);
    const horizCol = _vnTmpHorizCol.copy(_vnHorizDay).lerp(_vnHorizDusk, duskAmount).lerp(_vnHorizNight, darkNight);
    const midCol = _vnTmpMidCol.copy(topCol).lerp(horizCol, 0.55);
    const fogCol = _vnTmpFogCol.copy(horizCol).lerp(_vnFogDuskTint, duskAmount * 0.72);

    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.skyMaterial.uniforms.uTopColor.value.copy(topCol);
      this.skyMaterial.uniforms.uBottomColor.value.copy(midCol);
      this.skyMaterial.uniforms.uHorizonColor.value.copy(horizCol);
      this.skyMaterial.uniforms.uNightFactor.value = darkNight;
      this.skyMaterial.uniforms.uDuskFactor.value = duskAmount;
      this.skyMaterial.uniforms.uCloudCoverage.value =
        weather === 'rain' ? 0.84 : (this.currentConfig?.sky?.cloudCoverage ?? 0.62);
    }
    if (this.hueMoatUniforms) {
      this.hueMoatUniforms.uNightAmount.value = darkNight;
      this.hueMoatUniforms.uDuskAmount.value = duskAmount;
    }

    if (this.directionalLight) {
      this.sunDirection.copy(sunDir);
      this.worldRuntime.visibilityShadowController.setSunDirection(this.sunDirection);
      const focus =
        this.boundCamera && this.boundCamera.position.lengthSq() >= 1e-6
          ? this.boundCamera.position
          : this.getSpawnPoint().position;
      this.directionalLight.position.copy(focus).addScaledVector(sunDir, 150);
      const sunCol = _vnTmpSunCol
        .copy(_vnSunDay)
        .lerp(_vnSunDusk, duskAmount)
        .lerp(_vnSunNight, nightAmount);
      this.directionalLight.color.copy(sunCol);
      this.directionalLight.intensity = 3.85 * dayAmount + 0.65 * nightAmount;
    }

    if (this.ambientLight) {
      this.ambientLight.color.set('#2f446b');
      this.ambientLight.intensity = 0.09 * dayAmount + 0.10 * nightAmount;
    }
    if (this.hemiLight) {
      this.hemiLight.color.set('#ffb060');
      this.hemiLight.groundColor.set('#141e2c');
      this.hemiLight.intensity = 0.24 * dayAmount + 0.18 * nightAmount;
    }

    const baseMist = weather === 'mist' ? 0.64 : weather === 'rain' ? 0.46 : 0.28;
    const fogDens = weather === 'mist' ? 0.00028 : weather === 'rain' ? 0.00022 : 0.00016;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = fogDens;
    }

    if (this.terrainMaterial) {
      this.terrainMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.terrainMaterial.uniforms.uSunColor.value.setRGB(
        1.18 * dayAmount + 0.35 * nightAmount,
        0.90 * dayAmount + 0.42 * nightAmount,
        0.60 * dayAmount + 0.62 * nightAmount
      );
      this.terrainMaterial.uniforms.uAmbientScale.value = 1.0 * dayAmount + 0.55 * nightAmount;
      this.terrainMaterial.uniforms.uMistIntensity.value = baseMist;
      this.terrainMaterial.uniforms.uMistColor.value.copy(fogCol);
      this.terrainMaterial.uniforms.fogColor.value.copy(fogCol);
      this.terrainMaterial.uniforms.fogDensity.value = fogDens;
    }

    if (this.waterMaterial) {
      this.waterMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.waterMaterial.uniforms.uHorizonColor.value.copy(horizCol);
      this.waterMaterial.uniforms.uSkyTopColor.value.copy(topCol);
      this.waterMaterial.uniforms.uMistIntensity.value = baseMist * 0.8;
      this.waterMaterial.uniforms.uMistColor.value.copy(fogCol);
      this.waterMaterial.uniforms.fogColor.value.copy(fogCol);
      this.waterMaterial.uniforms.fogDensity.value = fogDens;
    }

    if (this.grassMaterial) {
      this.grassMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.grassMaterial.uniforms.fogColor.value.copy(fogCol);
      this.grassMaterial.uniforms.fogDensity.value = fogDens;
    }

    if (this.egretMaterial) {
      this.egretMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.egretMaterial.uniforms.fogColor.value.copy(fogCol);
      this.egretMaterial.uniforms.fogDensity.value = fogDens;
    }

    // Boost glowing silk lanterns & inner candle cores at dusk and night
    this.baseLanternIntensity = 1.90 + duskAmount * 0.25 + nightAmount * 0.95;
    if (this.lanternSilkMaterial) {
      this.lanternSilkMaterial.emissiveIntensity = this.baseLanternIntensity;
    }
    if (this.lanternCoreMaterial) {
      this.lanternCoreMaterial.emissiveIntensity = 2.45 + nightAmount * 0.85;
    }

    if (this.sharedMaterials) {
      const wetScale = weather === 'rain' ? 0.52 : 1.0;
      this.sharedMaterials.stone.roughness = 0.72 * wetScale;
      this.sharedMaterials.terracottaRoof.roughness = 0.66 * wetScale;
      this.sharedMaterials.darkRoof.roughness = 0.66 * wetScale;
      this.sharedMaterials.whitePlaster.roughness = 0.82 * wetScale;
    }

    if (this.weatherParticles) {
      this.weatherParticles.setMode(weather);
    }
    this.referenceShowController?.setAtmosphere({
      timeOfDay: hour,
      weather,
      nightAmount,
      duskAmount
    });
  }
