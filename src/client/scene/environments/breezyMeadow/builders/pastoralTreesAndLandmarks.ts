import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  applyWorldSpaceWeathering,
  createBotanicalLeafAtlasTexture,
  createCobblestonePbrTextures,
  createGraniteCliffPbrTextures,
  createOakBarkPbrTextures,
  createPlasterWallPbrTextures,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createTimberBeamPbrTextures
} from '../../../textures/pbrTextures';
import {
  BreezyMeadowScene,
  createBranchTubeGeometry,
  getBreezyMeadowHeight,
  getMeadowBrookCenterX,
  getMeadowPathCenterX,
  getWatermillLaneCenterZ,
  mulberry32,
  prepareForMerge
} from '../BreezyMeadowScene';

export function buildPastoralTreesAndLandmarks(this: BreezyMeadowScene, renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
    const oakBark = createOakBarkPbrTextures({ size: 512, seed: 7109, renderer, repeatX: 5, repeatY: 7 });
    for (const tex of [oakBark.map, oakBark.normalMap, oakBark.roughnessMap, oakBark.aoMap]) {
      tex.repeat.set(5, 7);
    }
    const cobblestone = createCobblestonePbrTextures({ size: 512, seed: 4621, renderer });
    const timberWood = createTimberBeamPbrTextures({ size: 512, seed: 5733, renderer });
    const stoneMasonry = createStoneMasonryPbrTextures({ size: 512, seed: 4811, renderer });
    const graniteRocks = createGraniteCliffPbrTextures({ size: 512, seed: 6301, renderer, repeatX: 1, repeatY: 1 });
    const plasterWall = createPlasterWallPbrTextures({ size: 512, seed: 7913, renderer, repeatX: 2, repeatY: 2 });
    const terracottaRoof = createTerracottaRoofPbrTextures({ size: 512, seed: 8429, renderer, repeatX: 4, repeatY: 3 });
    const leafAtlas = createBotanicalLeafAtlasTexture(renderer, 512);

    this.pbrSets.push(oakBark, cobblestone, timberWood, stoneMasonry, graniteRocks, plasterWall, terracottaRoof);
    this.extraTextures.push(leafAtlas);

    // ------------------------------------------------------------------
    // 1. Hero Hilltop Oak (-16.5, -19.5) + 8 Gnarled Horizon Broadleaf Oaks across the hills
    // ------------------------------------------------------------------
    const trunkGeos: THREE.BufferGeometry[] = [];
    const leafAnchors: Array<{ x: number; y: number; z: number; radius: number; crownY: number; isHero: boolean }> = [];

    const heroX = -16.5;
    const heroZ = -19.5;
    const heroGroundY = getBreezyMeadowHeight(heroX, heroZ);
    this.exclusionCircles.push({ x: heroX, z: heroZ, r: 2.4 });

    const heroMat = new THREE.Matrix4().makeTranslation(heroX, heroGroundY - 0.18, heroZ);
    const pushHeroBranch = (
      pts: Array<[number, number, number]>,
      r0: number,
      r1: number,
      radSegs: number,
      tubSegs: number,
      opts: Parameters<typeof createBranchTubeGeometry>[5]
    ) => {
      const geo = createBranchTubeGeometry(
        pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        r0,
        r1,
        radSegs,
        tubSegs,
        opts
      );
      trunkGeos.push(prepareForMerge(geo, heroMat, true));
      geo.dispose();
    };

    // Gnarled main trunk with pronounced twisted root buttress fluting & high-frequency vertical furrow bark tiling (5, 7)
    pushHeroBranch(
      [
        [0, -0.38, 0],
        [-0.24, 1.25, 0.16],
        [0.16, 2.75, -0.14],
        [0.04, 4.35, 0.06]
      ],
      0.80,
      0.42,
      14,
      12,
      {
        furrowAmp: 0.11,
        buttressFluting: 0.48,
        mossHeightRatio: 0.58,
        rootAoRatio: 0.25,
        uvScaleU: 5.0,
        uvScaleV: 0.85,
        seed: 1.7
      }
    );

    // 6 sinuous twisted root buttresses gripping the hilltop terrain
    const rootDefs: Array<{ ang: number; len: number; r0: number; twist: number }> = [
      { ang: 0.25, len: 2.85, r0: 0.28, twist: 0.28 },
      { ang: 1.28, len: 2.45, r0: 0.24, twist: -0.24 },
      { ang: 2.35, len: 2.70, r0: 0.26, twist: 0.26 },
      { ang: 3.35, len: 2.95, r0: 0.29, twist: -0.30 },
      { ang: 4.38, len: 2.50, r0: 0.24, twist: 0.22 },
      { ang: 5.42, len: 2.65, r0: 0.25, twist: -0.25 }
    ];
    rootDefs.forEach((rt, idx) => {
      const ca = Math.cos(rt.ang);
      const sa = Math.sin(rt.ang);
      const midAng = rt.ang + rt.twist;
      const tipAng = rt.ang - rt.twist * 0.45;
      pushHeroBranch(
        [
          [ca * 0.42, 0.84, sa * 0.42],
          [Math.cos(midAng) * (rt.len * 0.44), 0.30, Math.sin(midAng) * (rt.len * 0.44)],
          [Math.cos(tipAng) * (rt.len * 0.78), 0.04, Math.sin(tipAng) * (rt.len * 0.78)],
          [Math.cos(tipAng) * rt.len, -0.36, Math.sin(tipAng) * rt.len]
        ],
        rt.r0,
        0.055,
        8,
        7,
        { furrowAmp: 0.09, mossHeightRatio: 0.85, rootAoRatio: 0.22, uvScaleU: 3.6, uvScaleV: 0.85, seed: 3.1 + idx }
      );
    });

    const rand = mulberry32(4207);
    const primaryLimbs: Array<{ pts: Array<[number, number, number]>; r0: number; r1: number; seed: number }> = [
      { pts: [[0.0, 3.3, 0.0], [-1.3, 4.6, 0.8], [-2.8, 5.7, 1.5], [-4.2, 6.4, 2.1]], r0: 0.32, r1: 0.14, seed: 2.1 },
      { pts: [[0.0, 3.4, 0.0], [1.4, 4.7, 0.9], [2.9, 5.8, 1.7], [4.3, 6.5, 2.2]], r0: 0.3, r1: 0.13, seed: 3.4 },
      { pts: [[0.0, 3.5, 0.0], [1.2, 4.8, -1.1], [2.6, 5.9, -2.2], [3.9, 6.7, -3.1]], r0: 0.31, r1: 0.13, seed: 4.8 },
      { pts: [[0.0, 3.4, 0.0], [-1.2, 4.7, -1.0], [-2.5, 5.8, -2.1], [-3.8, 6.6, -2.9]], r0: 0.29, r1: 0.12, seed: 5.9 },
      { pts: [[0.04, 4.1, 0.06], [0.25, 5.7, 0.2], [0.1, 7.2, -0.15], [0.0, 8.2, 0.0]], r0: 0.34, r1: 0.13, seed: 7.2 }
    ];

    for (const limb of primaryLimbs) {
      pushHeroBranch(limb.pts, limb.r0, limb.r1, 8, 8, {
        furrowAmp: 0.08,
        mossHeightRatio: 0.2,
        rootAoRatio: 0.0,
        uvScaleU: 3.8,
        uvScaleV: 0.85,
        seed: limb.seed
      });

      const innerPt = limb.pts[1];
      const mid = limb.pts[2];
      const tip = limb.pts[3];
      leafAnchors.push({
        x: heroX + tip[0],
        y: heroGroundY - 0.18 + tip[1] + 0.45,
        z: heroZ + tip[2],
        radius: 1.95,
        crownY: heroGroundY + 6.8,
        isHero: true
      });

      const innerTwigAng = limb.seed * 1.7 + 0.8;
      const innerTwigTip: [number, number, number] = [
        innerPt[0] + Math.cos(innerTwigAng) * 1.15,
        innerPt[1] + 0.55,
        innerPt[2] + Math.sin(innerTwigAng) * 1.15
      ];
      pushHeroBranch(
        [
          innerPt,
          [(innerPt[0] + innerTwigTip[0]) * 0.5, (innerPt[1] + innerTwigTip[1]) * 0.5 + 0.18, (innerPt[2] + innerTwigTip[2]) * 0.5],
          innerTwigTip
        ],
        0.075,
        0.022,
        5,
        4,
        { furrowAmp: 0.05, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 2.2, uvScaleV: 0.75, seed: limb.seed + 9.2 }
      );

      for (let s = 0; s < 3; s++) {
        const basePt = s === 0 ? mid : tip;
        const spreadAng = (s - 1) * 0.95 + (rand() - 0.5) * 0.4 + limb.seed;
        const dx = Math.cos(spreadAng) * (1.35 + rand() * 0.65);
        const dz = Math.sin(spreadAng) * (1.35 + rand() * 0.65);
        const dy = 0.65 + rand() * 0.95;
        const subTip: [number, number, number] = [basePt[0] + dx, basePt[1] + dy, basePt[2] + dz];
        const subMid: [number, number, number] = [
          (basePt[0] + subTip[0]) * 0.5,
          (basePt[1] + subTip[1]) * 0.5 + 0.2,
          (basePt[2] + subTip[2]) * 0.5
        ];
        pushHeroBranch(
          [basePt, subMid, subTip],
          limb.r1 * 0.85,
          0.065,
          6,
          5,
          { furrowAmp: 0.06, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 2.6, uvScaleV: 0.8, seed: limb.seed + s * 3.1 }
        );

        for (const forkSign of [-1, 1]) {
          const twigAng = spreadAng + forkSign * (0.55 + rand() * 0.35);
          const twigLen = 0.72 + rand() * 0.42;
          const twigTip: [number, number, number] = [
            subMid[0] + Math.cos(twigAng) * twigLen,
            subMid[1] + 0.32 + rand() * 0.38,
            subMid[2] + Math.sin(twigAng) * twigLen
          ];
          pushHeroBranch(
            [subMid, twigTip],
            0.048,
            0.016,
            5,
            3,
            { furrowAmp: 0.04, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 1.8, uvScaleV: 0.7, seed: limb.seed + s * 5.7 + forkSign }
          );
        }

        leafAnchors.push({
          x: heroX + subTip[0],
          y: heroGroundY - 0.18 + subTip[1] + 0.35,
          z: heroZ + subTip[2],
          radius: 1.65,
          crownY: heroGroundY + 6.8,
          isHero: true
        });
      }
    }
    leafAnchors.push({ x: heroX, y: heroGroundY + 8.6, z: heroZ, radius: 2.05, crownY: heroGroundY + 6.8, isHero: true });

    // 8 Gnarled Horizon Broadleaf Oaks + 14 Outer Oak & Birch Ridge Copses across the doubled valley
    // (merged into the same trunk Mesh & foliage InstancedMesh to keep total renderableMeshes <= 10!)
    const horizonTrees: Array<{ x: number; z: number; scale: number; yaw: number; species?: 'oak' | 'birch' }> = [
      { x: 34.5, z: -29.5, scale: 1.15, yaw: 0.6 },
      { x: -33.5, z: 5.0, scale: 1.18, yaw: 2.1 },
      { x: 31.5, z: 19.0, scale: 1.14, yaw: 3.7 },
      { x: 14.5, z: -36.5, scale: 1.02, yaw: 5.0 },
      { x: -24.0, z: 32.0, scale: 1.14, yaw: 1.2 },
      { x: 38.0, z: -8.5, scale: 1.12, yaw: 2.8 },
      { x: -38.5, z: -27.0, scale: 1.20, yaw: 4.3 },
      { x: 18.5, z: 36.0, scale: 1.08, yaw: 0.9 },
      // Outer NW Birch & Oak Ridge Copse
      { x: -64.0, z: -52.0, scale: 1.28, yaw: 0.4, species: 'birch' },
      { x: -71.5, z: -45.5, scale: 1.16, yaw: 1.9, species: 'birch' },
      { x: -58.5, z: -61.0, scale: 1.32, yaw: 3.1, species: 'oak' },
      { x: -78.0, z: -18.0, scale: 1.24, yaw: 2.5, species: 'oak' },
      // Outer NE Brookside Birch & Oak Copse
      { x: 56.0, z: -64.0, scale: 1.26, yaw: 4.1, species: 'birch' },
      { x: 65.5, z: -56.0, scale: 1.18, yaw: 0.8, species: 'birch' },
      { x: 74.0, z: -38.0, scale: 1.30, yaw: 2.2, species: 'oak' },
      { x: 82.0, z: -12.0, scale: 1.22, yaw: 5.3, species: 'oak' },
      // Outer SE Meadow Copse
      { x: 72.0, z: 34.0, scale: 1.28, yaw: 1.5, species: 'oak' },
      { x: 64.0, z: 54.0, scale: 1.16, yaw: 3.9, species: 'birch' },
      { x: 48.0, z: 68.0, scale: 1.24, yaw: 0.3, species: 'oak' },
      // Outer SW Ridge Copse
      { x: -62.0, z: 48.0, scale: 1.26, yaw: 2.9, species: 'oak' },
      { x: -72.0, z: 36.0, scale: 1.14, yaw: 4.7, species: 'birch' },
      { x: -46.0, z: 72.0, scale: 1.22, yaw: 1.1, species: 'oak' }
    ];

    const pushHorizonBark = (geo: THREE.BufferGeometry, tMat: THREE.Matrix4, isBirch: boolean) => {
      const prepared = prepareForMerge(geo, tMat, true);
      if (isBirch && prepared.attributes.color) {
        const cAttr = prepared.attributes.color;
        const pAttr = prepared.attributes.position;
        for (let vi = 0; vi < cAttr.count; vi++) {
          const wy = pAttr.getY(vi);
          const lenticel = Math.sin(wy * 11.5) > 0.72 ? 0.58 : 1.0;
          cAttr.setXYZ(
            vi,
            Math.min(1.0, cAttr.getX(vi) * 1.62 * lenticel),
            Math.min(1.0, cAttr.getY(vi) * 1.58 * lenticel),
            Math.min(1.0, cAttr.getZ(vi) * 1.50 * lenticel)
          );
        }
        cAttr.needsUpdate = true;
      }
      trunkGeos.push(prepared);
      geo.dispose();
    };

    horizonTrees.forEach((ht, idx) => {
      const isBirch = ht.species === 'birch';
      const hy = getBreezyMeadowHeight(ht.x, ht.z) - 0.15;
      this.exclusionCircles.push({ x: ht.x, z: ht.z, r: 1.65 * ht.scale });

      const tMat = new THREE.Matrix4().compose(
        new THREE.Vector3(ht.x, hy, ht.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ht.yaw),
        new THREE.Vector3(
          isBirch ? ht.scale * 0.78 : ht.scale,
          isBirch ? ht.scale * 1.22 : ht.scale,
          isBirch ? ht.scale * 0.78 : ht.scale
        )
      );

      const mainStem = createBranchTubeGeometry(
        [
          new THREE.Vector3(0, -0.28, 0),
          new THREE.Vector3(-0.08, 1.05, 0.05),
          new THREE.Vector3(0.06, 2.2, -0.04),
          new THREE.Vector3(0, 3.15, 0)
        ],
        0.42,
        0.16,
        9,
        8,
        { furrowAmp: 0.10, buttressFluting: 0.36, mossHeightRatio: 0.55, rootAoRatio: 0.25, uvScaleU: 4.5, uvScaleV: 0.85, seed: 2.1 + idx }
      );
      pushHorizonBark(mainStem, tMat, isBirch);

      // Surface root buttresses for each horizon oak
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const rAng = rIdx * ((Math.PI * 2) / 3) + idx * 0.7;
        const rGeo = createBranchTubeGeometry(
          [
            new THREE.Vector3(Math.cos(rAng) * 0.22, 0.42, Math.sin(rAng) * 0.22),
            new THREE.Vector3(Math.cos(rAng + 0.18) * 0.68, 0.10, Math.sin(rAng + 0.18) * 0.68),
            new THREE.Vector3(Math.cos(rAng) * 1.18, -0.22, Math.sin(rAng) * 1.18)
          ],
          0.14,
          0.04,
          6,
          4,
          { furrowAmp: 0.08, mossHeightRatio: 0.75, rootAoRatio: 0.2, uvScaleU: 3.2, uvScaleV: 0.8, seed: 3.5 + idx + rIdx }
        );
        pushHorizonBark(rGeo, tMat, isBirch);
      }

      const boughs: Array<[number, number, number]> = [
        [-1.35, 4.05, 0.62],
        [1.38, 4.0, -0.58],
        [0.45, 4.18, 1.32],
        [-0.52, 4.12, -1.28],
        [0.05, 4.85, 0.05]
      ];
      boughs.forEach(([bx, by, bz], bIdx) => {
        const bMid = new THREE.Vector3(bx * 0.52, 3.15, bz * 0.52);
        const bGeo = createBranchTubeGeometry(
          [
            new THREE.Vector3(0, 2.2, 0),
            bMid,
            new THREE.Vector3(bx, by, bz)
          ],
          0.15,
          0.05,
          6,
          5,
          { furrowAmp: 0.07, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 3.0, uvScaleV: 0.85, seed: 4.5 + idx + bIdx }
        );
        pushHorizonBark(bGeo, tMat, isBirch);

        const tAng = Math.atan2(bz, bx) + (bIdx % 2 === 0 ? 0.65 : -0.65);
        const twigGeo = createBranchTubeGeometry(
          [
            bMid,
            new THREE.Vector3(bMid.x + Math.cos(tAng) * 0.65, bMid.y + 0.52, bMid.z + Math.sin(tAng) * 0.65)
          ],
          0.055,
          0.018,
          5,
          3,
          { furrowAmp: 0.04, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 2.0, uvScaleV: 0.75, seed: 7.2 + idx + bIdx }
        );
        pushHorizonBark(twigGeo, tMat, isBirch);

        const worldTip = new THREE.Vector3(bx, by + 0.35, bz).applyMatrix4(tMat);
        leafAnchors.push({
          x: worldTip.x,
          y: worldTip.y,
          z: worldTip.z,
          radius: 1.38 * ht.scale,
          crownY: hy + 4.1 * ht.scale,
          isHero: false
        });
      });
    });

    const mergedTrunks = mergeGeometries(trunkGeos, false);
    trunkGeos.forEach((g) => g.dispose());
    let barkMat: THREE.MeshStandardMaterial | null = null;
    if (mergedTrunks) {
      barkMat = new THREE.MeshStandardMaterial({
        map: oakBark.map,
        normalMap: oakBark.normalMap,
        normalScale: new THREE.Vector2(1.75, 1.75),
        roughnessMap: oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: oakBark.aoMap,
        vertexColors: true
      });
      applyWorldSpaceWeathering(barkMat, {
        macroScale: 0.30,
        mossHeight: heroGroundY + 0.85,
        mossColor: '#3a6624',
        dampRoughness: 0.56,
        dirtTint: '#3e3022'
      });
      this.treeTrunksMesh = null;
    }

    // Alpha-tested backlit botanical leaf cards (1 InstancedMesh for Hero Oak + 22 Horizon/Outer Trees)
    const heroCardCount = 1500;
    const horizonCardCount = 2900;
    const totalLeafCards = heroCardCount + horizonCardCount;
    const leafCardGeo = this.createCrossedLeafCardGeometry(1.36);

    this.foliageWindUniform = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: this.currentConfig?.wind?.speed ?? 2.4 },
      uSunDirection: { value: sunDir.clone() },
      uNightFactor: { value: 0.0 }
    };
    const fUniform = this.foliageWindUniform;

    const leafMat = new THREE.MeshStandardMaterial({
      map: leafAtlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0
    });
    leafMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = fUniform.uTime;
      shader.uniforms.uWindSpeed = fUniform.uWindSpeed;
      shader.uniforms.uSunDirection = fUniform.uSunDirection;
      shader.uniforms.uNightFactor = fUniform.uNightFactor;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindSpeed;
          varying vec3 vLeafWorldPos;
          varying vec3 vLeafWorldNormal;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          #ifdef USE_INSTANCING
            vLeafWorldNormal = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
          #else
            vLeafWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
          #endif`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float leafSwayMask = clamp(uv.y, 0.0, 1.0);
          #ifdef USE_INSTANCING
            vec3 instOrigin = vec3(instanceMatrix[3].xyz);
          #else
            vec3 instOrigin = vec3(0.0);
          #endif
          float leafPhase = instOrigin.x * 0.65 + instOrigin.z * 0.55 + instOrigin.y * 0.42;
          float leafGust = sin(uTime * (1.35 + uWindSpeed * 0.55) + leafPhase) * 0.068
                         + cos(uTime * (2.5 + uWindSpeed * 0.75) + leafPhase * 1.6) * 0.028;
          transformed.x += leafGust * leafSwayMask;
          transformed.y += leafGust * 0.32 * leafSwayMask;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          #ifdef USE_INSTANCING
            vLeafWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vLeafWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uSunDirection;
          uniform float uNightFactor;
          varying vec3 vLeafWorldPos;
          varying vec3 vLeafWorldNormal;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float leafLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 moonLeaf = mix(diffuseColor.rgb, vec3(leafLuma * 0.52, leafLuma * 0.72, leafLuma * 1.25), uNightFactor * 0.58);
          diffuseColor.rgb = moonLeaf * mix(vec3(1.0), vec3(0.18, 0.25, 0.52), uNightFactor);`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 leafViewDir = normalize(cameraPosition - vLeafWorldPos);
          vec3 leafSunDir = normalize(uSunDirection);
          float leafBacklit = pow(clamp(dot(leafViewDir, -leafSunDir), 0.0, 1.0), 2.1);
          float leafTopSun = clamp(dot(normalize(vLeafWorldNormal), leafSunDir) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * (leafBacklit * 0.56 + leafTopSun * 0.24) * vec3(1.12, 1.22, 0.68) * (1.0 - uNightFactor * 0.88);
          #include <opaque_fragment>`
        );
    };
    leafMat.customProgramCacheKey = () => 'meadow-botanical-foliage-v2';

    const leafDepthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: leafAtlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(leafDepthMat);

    this.treeFoliageMesh = new THREE.InstancedMesh(leafCardGeo, leafMat, totalLeafCards);
    this.treeFoliageMesh.name = 'PastoralOakFoliage';
    this.treeFoliageMesh.castShadow = true;
    this.treeFoliageMesh.receiveShadow = true;
    this.treeFoliageMesh.customDepthMaterial = leafDepthMat;

    const heroAnchors = leafAnchors.filter((a) => a.isHero);
    const horizonAnchors = leafAnchors.filter((a) => !a.isHero);

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();

    const innerShadowCol = new THREE.Color('#2c5c20');
    const midEmeraldCol = new THREE.Color('#529a32');
    const sunlitGoldCol = new THREE.Color('#9cd64c');

    for (let i = 0; i < totalLeafCards; i++) {
      const isHero = i < heroCardCount;
      const anchor = isHero
        ? heroAnchors[i % heroAnchors.length]
        : horizonAnchors[(i - heroCardCount) % horizonAnchors.length];

      const u1 = rand();
      const u2 = rand();
      const u3 = rand();
      const theta = u1 * Math.PI * 2;
      const phi = Math.acos(2 * u2 - 1);
      // Airy sub-crown clusters with natural sky gaps between boughs
      const r = anchor.radius * (0.22 + 0.68 * Math.cbrt(u3));

      const wx = anchor.x + r * Math.sin(phi) * Math.cos(theta);
      const wy = anchor.y + r * Math.cos(phi) * 0.72;
      const wz = anchor.z + r * Math.sin(phi) * Math.sin(theta);

      pos.set(wx, wy, wz);
      euler.set((rand() - 0.5) * 1.3, rand() * Math.PI * 2, (rand() - 0.5) * 1.3);
      quat.setFromEuler(euler);
      const s = isHero ? 0.74 + rand() * 0.56 : 0.64 + rand() * 0.44;
      scale.set(s, s * (0.9 + rand() * 0.25), s);
      dummy.compose(pos, quat, scale);
      this.treeFoliageMesh.setMatrixAt(i, dummy);

      const heightRatio = Math.max(0, Math.min(1, (wy - (anchor.crownY - 3.2)) / 5.4));
      const sunDot = Math.max(0, ((wx - anchor.x) * sunDir.x + (wy - anchor.crownY) * sunDir.y + (wz - anchor.z) * sunDir.z) / 3.2);
      const lf = Math.max(0, Math.min(1, heightRatio * 0.52 + sunDot * 0.34 + (rand() - 0.5) * 0.16));

      if (lf < 0.45) {
        col.copy(innerShadowCol).lerp(midEmeraldCol, lf / 0.45);
      } else {
        col.copy(midEmeraldCol).lerp(sunlitGoldCol, (lf - 0.45) / 0.55);
      }
      this.treeFoliageMesh.setColorAt(i, col);
    }
    this.treeFoliageMesh.instanceMatrix.needsUpdate = true;
    if (this.treeFoliageMesh.instanceColor) this.treeFoliageMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.treeFoliageMesh);

    // ------------------------------------------------------------------
    // 2. Expanded Pastoral Landmarks:
    //    - Weathered Cobblestone Path + Watermill Lane
    //    - Rustic Stone & Timber Watermill Cottage with Spoked Waterwheel (x = 28, z = -26)
    //    - Stone Arch Footbridge (x = 22.8, z = -22.2) spanning the Meadow Brook
    //    - Extended Winding Post-and-Rail Timber Fences
    //    - Sculpted Stone Bench & Irregular Natural Mossy Fieldstones
    //    (Combined as 1 multi-material Mesh so total scene meshes <= 10!)
    // ------------------------------------------------------------------
    const cobbleParts: THREE.BufferGeometry[] = [];
    {
      const zStart = 28.0;
      const zEnd = -30.0;
      const lenSegs = 104;
      const crossSegs = 6;
      const positions: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];

      let arcDist = 0;
      let prevCx = getMeadowPathCenterX(zStart);
      let prevZ = zStart;
      const tileWorldSize = 2.05;

      for (let i = 0; i <= lenSegs; i++) {
        const t = i / lenSegs;
        const z = zStart + (zEnd - zStart) * t;
        const cx = getMeadowPathCenterX(z);
        if (i > 0) arcDist += Math.hypot(cx - prevCx, z - prevZ);
        prevCx = cx;
        prevZ = z;

        const halfW = 0.94 + 0.16 * Math.sin(z * 0.25) + 0.08 * Math.cos(z * 0.62);
        const edgeJitter = Math.sin(z * 0.85) * 0.08 + Math.cos(z * 1.5) * 0.05;
        const endTaper = t < 0.06 ? (0.06 - t) / 0.06 : t > 0.92 ? (t - 0.92) / 0.08 : 0.0;

        for (let j = 0; j <= crossSegs; j++) {
          const sNorm = (j / crossSegs) * 2 - 1;
          const x = cx + sNorm * (halfW + edgeJitter * Math.abs(sNorm));
          const groundY = getBreezyMeadowHeight(x, z);
          const absS = Math.abs(sNorm);
          const lift = (absS > 0.78 ? 0.028 - (absS - 0.78) * 0.34 : 0.028 + (1 - absS * absS) * 0.015) - endTaper * 0.08;
          positions.push(x, groundY + lift, z);
          uvs.push((sNorm * halfW) / tileWorldSize, arcDist / tileWorldSize);

          const edgeAo = absS > 0.68 ? 1.0 - ((absS - 0.68) / 0.32) * 0.42 : 1.0;
          colors.push(edgeAo, edgeAo * 0.99, edgeAo * 0.94);
        }
      }

      const stride = crossSegs + 1;
      for (let i = 0; i < lenSegs; i++) {
        for (let j = 0; j < crossSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          indices.push(a, d, b, b, d, c);
        }
      }

      const pathGeo = new THREE.BufferGeometry();
      pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      pathGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      pathGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      pathGeo.setIndex(indices);
      pathGeo.computeVertexNormals();
      cobbleParts.push(prepareForMerge(pathGeo, undefined, true));
      pathGeo.dispose();

      // Secondary branch lane curving from main path (-14m) across Stone Arch Bridge to Watermill Cottage (24.4, -27.2)
      const xStart = getMeadowPathCenterX(-14.0);
      const xEnd = 24.4;
      const bSegs = 56;
      const bPos: number[] = [];
      const bUvs: number[] = [];
      const bCols: number[] = [];
      const bIdx: number[] = [];
      let bArc = 0;
      let prevBx = xStart;
      let prevBz = getWatermillLaneCenterZ(xStart);

      for (let i = 0; i <= bSegs; i++) {
        const t = i / bSegs;
        const x = xStart + (xEnd - xStart) * t;
        const cz = getWatermillLaneCenterZ(x);
        if (i > 0) bArc += Math.hypot(x - prevBx, cz - prevBz);
        prevBx = x;
        prevBz = cz;

        const halfW = 0.78 + 0.08 * Math.sin(x * 0.3);
        const bridgeDist = Math.abs(x - getMeadowBrookCenterX(cz));
        const bridgeArchLift = bridgeDist < 3.6 ? Math.cos((bridgeDist / 3.6) * (Math.PI * 0.5)) * 0.82 : 0.0;

        for (let j = 0; j <= crossSegs; j++) {
          const sNorm = (j / crossSegs) * 2 - 1;
          const z = cz + sNorm * halfW;
          const groundY = getBreezyMeadowHeight(x, z);
          const absS = Math.abs(sNorm);
          const lift = (absS > 0.78 ? 0.025 - (absS - 0.78) * 0.28 : 0.028) + bridgeArchLift;
          bPos.push(x, groundY + lift, z);
          bUvs.push((sNorm * halfW) / tileWorldSize, bArc / tileWorldSize);
          const edgeAo = absS > 0.7 ? 1.0 - ((absS - 0.7) / 0.3) * 0.38 : 1.0;
          bCols.push(edgeAo, edgeAo * 0.99, edgeAo * 0.94);
        }
      }
      for (let i = 0; i < bSegs; i++) {
        for (let j = 0; j < crossSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          bIdx.push(a, d, b, b, d, c);
        }
      }
      const branchGeo = new THREE.BufferGeometry();
      branchGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
      branchGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUvs, 2));
      branchGeo.setAttribute('color', new THREE.Float32BufferAttribute(bCols, 3));
      branchGeo.setIndex(bIdx);
      branchGeo.computeVertexNormals();
      cobbleParts.push(prepareForMerge(branchGeo, undefined, true));
      branchGeo.dispose();
    }
    const mergedCobble = mergeGeometries(cobbleParts, false)!;
    cobbleParts.forEach((g) => g.dispose());

    // Extended Winding Post-and-Rail Fences + Watermill Timber Framing & Spoked Waterwheel
    const timberParts: THREE.BufferGeometry[] = [];
    const buildFenceRun = (waypoints: Array<[number, number]>) => {
      for (let i = 0; i < waypoints.length; i++) {
        const [px, pz] = waypoints[i];
        const py = getBreezyMeadowHeight(px, pz);
        this.exclusionCircles.push({ x: px, z: pz, r: 0.42 });

        const postGeo = new THREE.CylinderGeometry(0.085, 0.105, 1.15, 7);
        postGeo.translate(px, py + 0.5, pz);
        timberParts.push(prepareForMerge(postGeo, undefined, true));
        postGeo.dispose();

        const capGeo = new THREE.ConeGeometry(0.095, 0.08, 7);
        capGeo.translate(px, py + 1.11, pz);
        timberParts.push(prepareForMerge(capGeo, undefined, true));
        capGeo.dispose();

        if (i < waypoints.length - 1) {
          const [nx, nz] = waypoints[i + 1];
          const ny = getBreezyMeadowHeight(nx, nz);
          const dx = nx - px;
          const dy = ny - py;
          const dz = nz - pz;
          const span = Math.hypot(dx, dy, dz);
          const yaw = Math.atan2(dx, dz);
          const pitch = -Math.asin(dy / Math.max(0.01, span));

          for (const railH of [0.44, 0.84]) {
            const railGeo = new THREE.BoxGeometry(0.075, 0.11, span + 0.08);
            const rMat = new THREE.Matrix4().compose(
              new THREE.Vector3((px + nx) * 0.5, (py + ny) * 0.5 + railH, (pz + nz) * 0.5),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')),
              new THREE.Vector3(1, 1, 1)
            );
            timberParts.push(prepareForMerge(railGeo, rMat, true));
            railGeo.dispose();
          }
        }
      }
    };

    buildFenceRun([
      [9.8, 22.0],
      [10.2, 16.0],
      [11.4, 11.8],
      [12.0, 7.6],
      [11.5, 3.4],
      [10.6, -0.8],
      [10.2, -5.0],
      [10.8, -9.2],
      [12.0, -13.4],
      [14.2, -16.8],
      [17.4, -19.2]
    ]);
    buildFenceRun([
      [-20.5, -4.0],
      [-20.5, -8.5],
      [-21.8, -12.8],
      [-22.4, -17.2],
      [-21.8, -21.6],
      [-20.4, -26.0],
      [-18.2, -30.2]
    ]);
    buildFenceRun([
      [-8.5, 22.5],
      [-11.2, 18.0],
      [-13.5, 13.5],
      [-15.0, 8.8],
      [-15.8, 4.0]
    ]);
    // Outer pasture fence runs framing the doubled meadow walk
    buildFenceRun([
      [18.5, 36.0],
      [20.2, 42.5],
      [21.5, 49.0],
      [22.4, 55.5],
      [23.2, 62.0]
    ]);
    buildFenceRun([
      [-32.0, -34.0],
      [-37.5, -39.5],
      [-43.0, -45.0],
      [-48.8, -50.2],
      [-55.0, -54.5]
    ]);

    // Stone Bench + Stone Arch Footbridge + Watermill Stone Plinth/Chimney + Outer Stone Field-Walls + Plaster/Roof/Windows + Meadow Brook
    const stoneParts: THREE.BufferGeometry[] = [];
    const plasterParts: THREE.BufferGeometry[] = [];
    const roofParts: THREE.BufferGeometry[] = [];
    const windowParts: THREE.BufferGeometry[] = [];
    const brookParts: THREE.BufferGeometry[] = [];

    // Low weathered drystone field-walls winding across the outer pasture ridges
    const buildStoneFieldWall = (waypoints: Array<[number, number]>) => {
      for (let i = 0; i < waypoints.length - 1; i++) {
        const [x0, z0] = waypoints[i];
        const [x1, z1] = waypoints[i + 1];
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const subSteps = Math.max(1, Math.round(segLen / 2.2));
        for (let s = 0; s < subSteps; s++) {
          const t0 = s / subSteps;
          const t1 = (s + 1) / subSteps;
          const ax = x0 + (x1 - x0) * t0;
          const az = z0 + (z1 - z0) * t0;
          const bx = x0 + (x1 - x0) * t1;
          const bz = z0 + (z1 - z0) * t1;
          const mx = (ax + bx) * 0.5;
          const mz = (az + bz) * 0.5;
          const ay = getBreezyMeadowHeight(ax, az);
          const by = getBreezyMeadowHeight(bx, bz);
          const my = (ay + by) * 0.5;
          const dx = bx - ax;
          const dy = by - ay;
          const dz = bz - az;
          const span = Math.hypot(dx, dy, dz);
          const yaw = Math.atan2(dx, dz);
          const pitch = -Math.asin(dy / Math.max(0.01, span));
          if (s % 2 === 0) {
            this.exclusionCircles.push({ x: mx, z: mz, r: 0.72 });
          }

          const wallMat = new THREE.Matrix4().compose(
            new THREE.Vector3(mx, my, mz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')),
            new THREE.Vector3(1, 1, 1)
          );
          const bodyGeo = new THREE.BoxGeometry(0.54, 0.72, span + 0.14);
          const bUv = bodyGeo.attributes.uv;
          if (bUv) {
            for (let k = 0; k < bUv.count; k++) {
              bUv.setXY(k, bUv.getX(k) * 0.45, bUv.getY(k) * 0.35);
            }
            bUv.needsUpdate = true;
          }
          bodyGeo.translate(0, 0.24, 0);
          stoneParts.push(prepareForMerge(bodyGeo, wallMat, true));
          bodyGeo.dispose();

          const copeGeo = new THREE.BoxGeometry(0.64, 0.12, span + 0.18);
          const cUv = copeGeo.attributes.uv;
          if (cUv) {
            for (let k = 0; k < cUv.count; k++) {
              cUv.setXY(k, cUv.getX(k) * 0.45, cUv.getY(k) * 0.22);
            }
            cUv.needsUpdate = true;
          }
          copeGeo.translate(0, 0.64, 0);
          stoneParts.push(prepareForMerge(copeGeo, wallMat, true));
          copeGeo.dispose();
        }
      }
      for (const [px, pz] of [waypoints[0], waypoints[waypoints.length - 1]]) {
        const py = getBreezyMeadowHeight(px, pz);
        this.exclusionCircles.push({ x: px, z: pz, r: 0.78 });
        const pierGeo = new THREE.BoxGeometry(0.76, 1.02, 0.76);
        pierGeo.translate(px, py + 0.42, pz);
        stoneParts.push(prepareForMerge(pierGeo, undefined, true));
        pierGeo.dispose();
      }
    };

    buildStoneFieldWall([
      [-52.0, 22.0],
      [-57.5, 31.0],
      [-60.5, 41.0],
      [-58.0, 52.0]
    ]);
    buildStoneFieldWall([
      [42.0, -42.0],
      [50.0, -49.0],
      [59.0, -54.0],
      [68.0, -57.0]
    ]);
    buildStoneFieldWall([
      [44.0, 28.0],
      [53.0, 36.0],
      [61.0, 44.0],
      [66.0, 54.0]
    ]);
    buildStoneFieldWall([
      [-48.0, -28.0],
      [-58.0, -35.0],
      [-66.0, -44.0]
    ]);

    // Sculpted Stone Garden Bench (-12.2, -19.8)
    {
      const bx = -12.2;
      const bz = -19.8;
      const by = getBreezyMeadowHeight(bx, bz);
      this.exclusionCircles.push({ x: bx, z: bz, r: 1.5 });
      const benchMat = new THREE.Matrix4().compose(
        new THREE.Vector3(bx, by, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.58, 0)),
        new THREE.Vector3(1, 1, 1)
      );

      const addStonePart = (geo: THREE.BufferGeometry, lx: number, ly: number, lz: number, uvScale = 0.28) => {
        const uv = geo.attributes.uv;
        if (uv) {
          for (let k = 0; k < uv.count; k++) {
            uv.setXY(k, uv.getX(k) * uvScale, uv.getY(k) * uvScale);
          }
          uv.needsUpdate = true;
        }
        geo.translate(lx, ly, lz);
        stoneParts.push(prepareForMerge(geo, benchMat, true));
        geo.dispose();
      };

      addStonePart(new THREE.BoxGeometry(2.14, 0.14, 0.72), 0, 0.04, 0, 0.26);
      addStonePart(new THREE.BoxGeometry(0.28, 0.42, 0.54), -0.72, 0.28, 0, 0.22);
      addStonePart(new THREE.BoxGeometry(0.28, 0.42, 0.54), 0.72, 0.28, 0, 0.22);
      addStonePart(new THREE.BoxGeometry(2.26, 0.13, 0.66), 0, 0.52, 0, 0.28);
      addStonePart(new THREE.BoxGeometry(2.18, 0.04, 0.60), 0, 0.59, 0, 0.26);
      addStonePart(new THREE.BoxGeometry(0.16, 0.44, 0.14), -0.82, 0.76, -0.22, 0.18);
      addStonePart(new THREE.BoxGeometry(0.16, 0.44, 0.14), 0.82, 0.76, -0.22, 0.18);
      addStonePart(new THREE.BoxGeometry(2.12, 0.24, 0.12), 0, 0.84, -0.22, 0.24);
    }

    // Sparkling Meandering Meadow Brook (z = -102 .. +92, passing Watermill at z=-26 and Stone Arch Bridge at z=-22.2)
    {
      const z0 = 92.0;
      const z1 = -102.0;
      const bSegs = 140;
      const crossSegs = 6;
      const bPos: number[] = [];
      const bUvs: number[] = [];
      const bIdx: number[] = [];
      for (let i = 0; i <= bSegs; i++) {
        const t = i / bSegs;
        const z = z0 + (z1 - z0) * t;
        const cx = getMeadowBrookCenterX(z);
        const halfW = 2.02 + 0.24 * Math.sin(z * 0.18);
        const hCenter = getBreezyMeadowHeight(cx, z);
        const hL = getBreezyMeadowHeight(cx - halfW, z);
        const hR = getBreezyMeadowHeight(cx + halfW, z);
        const waterBaseY = Math.min(hCenter, Math.min(hL, hR) + 0.04) - 0.14;
        for (let j = 0; j <= crossSegs; j++) {
          const u = j / crossSegs;
          const sNorm = u * 2.0 - 1.0;
          const wx = cx + sNorm * halfW;
          const edgeDrop = Math.pow(Math.abs(sNorm), 3.0) * 0.05;
          bPos.push(wx, waterBaseY - edgeDrop, z);
          bUvs.push(u, t * 54.0);
        }
      }
      const stride = crossSegs + 1;
      for (let i = 0; i < bSegs; i++) {
        for (let j = 0; j < crossSegs; j++) {
          const a = i * stride + j;
          const b = a + 1;
          const c = (i + 1) * stride + j;
          const d = c + 1;
          bIdx.push(a, b, c, b, d, c);
        }
      }
      const brookGeo = new THREE.BufferGeometry();
      brookGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
      brookGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUvs, 2));
      brookGeo.setIndex(bIdx);
      brookGeo.computeVertexNormals();
      brookParts.push(prepareForMerge(brookGeo, undefined, true));
      brookGeo.dispose();
    }

    // Stone Arch Footbridge spanning the Meadow Brook along the Watermill lane
    {
      const brZ = -21.8;
      const brX = getMeadowBrookCenterX(brZ);
      const brY = getBreezyMeadowHeight(brX, brZ);
      this.exclusionCircles.push({ x: brX, z: brZ, r: 1.8 });
      const bridgeMat = new THREE.Matrix4().compose(
        new THREE.Vector3(brX, brY, brZ),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.22, 0)),
        new THREE.Vector3(1, 1, 1)
      );

      const archSegs = 12;
      const span = 6.2;
      const width = 2.15;
      for (let s = 0; s < archSegs; s++) {
        const u0 = s / archSegs;
        const u1 = (s + 1) / archSegs;
        const um = (u0 + u1) * 0.5;
        const lx = (um - 0.5) * span;
        const archY = Math.sin(um * Math.PI) * 0.86;
        const slope = Math.atan2(
          (Math.sin(u1 * Math.PI) - Math.sin(u0 * Math.PI)) * 0.86,
          (u1 - u0) * span
        );
        const segLen = (span / archSegs) * 1.08;

        // Stone arch barrel voussoirs
        const voussoir = new THREE.BoxGeometry(segLen, 0.24, width);
        voussoir.rotateZ(slope);
        voussoir.translate(lx, archY - 0.04, 0);
        stoneParts.push(prepareForMerge(voussoir, bridgeMat, true));
        voussoir.dispose();

        // Low stone parapets & coping stones on both sides of the bridge
        for (const zSide of [-width * 0.46, width * 0.46]) {
          const parapet = new THREE.BoxGeometry(segLen, 0.52, 0.22);
          parapet.rotateZ(slope);
          parapet.translate(lx, archY + 0.30, zSide);
          stoneParts.push(prepareForMerge(parapet, bridgeMat, true));
          parapet.dispose();

          const coping = new THREE.BoxGeometry(segLen * 1.02, 0.09, 0.28);
          coping.rotateZ(slope);
          coping.translate(lx, archY + 0.58, zSide);
          stoneParts.push(prepareForMerge(coping, bridgeMat, true));
          coping.dispose();
        }
      }

      // 4 carved stone end-piers at the bridge approaches
      for (const endX of [-span * 0.48, span * 0.48]) {
        for (const zSide of [-width * 0.46, width * 0.46]) {
          const pier = new THREE.BoxGeometry(0.42, 0.92, 0.38);
          pier.translate(endX, 0.40, zSide);
          stoneParts.push(prepareForMerge(pier, bridgeMat, true));
          pier.dispose();
        }
      }
    }

    // Rustic Stone & Timber Watermill Cottage with Spoked Waterwheel beside the brook (x = 24.4, z = -27.2)
    const waterwheelWorldXZ = new THREE.Vector2(21.2, -27.2);
    {
      const mx = 24.4;
      const mz = -27.2;
      const my = getBreezyMeadowHeight(mx, mz);
      this.exclusionCircles.push({ x: mx, z: mz, r: 3.55 });
      const millMat = new THREE.Matrix4().compose(
        new THREE.Vector3(mx, my, mz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.26, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      const wheelSplashLocal = new THREE.Vector3(-5.4 * 0.5 - 1.25, 0, -0.25).applyMatrix4(millMat);
      waterwheelWorldXZ.set(wheelSplashLocal.x, wheelSplashLocal.z);

      const addMillGeo = (
        target: THREE.BufferGeometry[],
        geo: THREE.BufferGeometry,
        lx: number,
        ly: number,
        lz: number,
        rx = 0,
        ry = 0,
        rz = 0
      ) => {
        if (rx !== 0 || ry !== 0 || rz !== 0) {
          geo.rotateX(rx);
          geo.rotateY(ry);
          geo.rotateZ(rz);
        }
        geo.translate(lx, ly, lz);
        target.push(prepareForMerge(geo, millMat, true));
        geo.dispose();
      };

      const w = 5.4;
      const d = 4.2;
      const hStone = 1.75;
      const hUpper = 2.15;
      const hTotal = hStone + hUpper;

      // 1. Stone masonry lower story plinth, millrace wall & tall stone chimney
      addMillGeo(stoneParts, new THREE.BoxGeometry(w, hStone + 0.55, d), 0, hStone * 0.5 - 0.25, 0);
      addMillGeo(stoneParts, new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), 0, hStone + 0.02, 0);
      // Millrace stone channel wall on the brook side (-X)
      addMillGeo(stoneParts, new THREE.BoxGeometry(0.45, 1.45, d + 1.4), -w * 0.5 - 0.95, 0.40, 0);
      // Tall stone chimney stack on +X wall
      addMillGeo(stoneParts, new THREE.BoxGeometry(0.78, hTotal + 2.2, 0.78), w * 0.5 + 0.28, (hTotal + 1.8) * 0.5, -0.4);
      addMillGeo(stoneParts, new THREE.BoxGeometry(0.92, 0.18, 0.92), w * 0.5 + 0.28, hTotal + 2.0, -0.4);
      // Stone entrance doorstep on +Z facade
      addMillGeo(stoneParts, new THREE.BoxGeometry(1.45, 0.24, 0.70), 0.4, 0.12, d * 0.5 + 0.30);

      // 2. Warm limewashed plaster upper story + exact triangular prism gables (zero stepped corners!)
      addMillGeo(plasterParts, new THREE.BoxGeometry(w - 0.08, hUpper, d - 0.08), 0, hStone + hUpper * 0.5, 0);
      const roofRise = 1.95;
      {
        const gableShape = new THREE.Shape();
        const gwHalf = (w - 0.16) * 0.5;
        gableShape.moveTo(-gwHalf, 0);
        gableShape.lineTo(gwHalf, 0);
        gableShape.lineTo(0, roofRise - 0.06);
        gableShape.closePath();
        const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
          depth: d - 0.14,
          bevelEnabled: false
        });
        gableGeo.translate(0, hTotal - 0.02, -(d - 0.14) * 0.5);
        plasterParts.push(prepareForMerge(gableGeo, millMat, true));
        gableGeo.dispose();
      }

      // 3. Heavy timber framing posts, horizontal plates, diagonal braces & arched wooden door
      for (const sx of [-w * 0.5, 0, w * 0.5]) {
        for (const sz of [-d * 0.5, d * 0.5]) {
          addMillGeo(timberParts, new THREE.BoxGeometry(0.18, hUpper + 0.1, 0.18), sx, hStone + hUpper * 0.5, sz);
        }
      }
      addMillGeo(timberParts, new THREE.BoxGeometry(w + 0.12, 0.16, d + 0.12), 0, hStone + 0.08, 0);
      addMillGeo(timberParts, new THREE.BoxGeometry(w + 0.12, 0.16, d + 0.12), 0, hTotal - 0.04, 0);
      // Timber door on front facade (+Z)
      addMillGeo(timberParts, new THREE.BoxGeometry(0.96, 1.72, 0.12), 0.4, 1.00, d * 0.5 + 0.03);
      addMillGeo(timberParts, new THREE.BoxGeometry(1.14, 0.14, 0.20), 0.4, 1.90, d * 0.5 + 0.06);

      // 4. Overhanging pitched gable roof with ridge cap & bargeboards (flush ridge joint)
      const overhangX = 0.58;
      const runX = w * 0.5 + overhangX;
      const slopeLen = Math.hypot(runX, roofRise);
      const roofAngle = Math.atan2(roofRise, runX);
      addMillGeo(
        roofParts,
        new THREE.BoxGeometry(slopeLen, 0.18, d + 0.96),
        -(runX * 0.5 - 0.04),
        hTotal + roofRise * 0.5 - 0.02,
        0,
        0,
        0,
        roofAngle
      );
      addMillGeo(
        roofParts,
        new THREE.BoxGeometry(slopeLen, 0.18, d + 0.96),
        runX * 0.5 - 0.04,
        hTotal + roofRise * 0.5 - 0.02,
        0,
        0,
        0,
        -roofAngle
      );
      addMillGeo(roofParts, new THREE.BoxGeometry(0.28, 0.22, d + 1.02), 0, hTotal + roofRise + 0.06, 0);

      // 5. Recessed paned windows with 3D muntin bars, stone sills & warm interior lantern glow
      const addMillWindow = (wx: number, wy: number, wz: number, rotY: number) => {
        const winMat = new THREE.Matrix4().compose(
          new THREE.Vector3(wx, wy, wz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
          new THREE.Vector3(1, 1, 1)
        ).premultiply(millMat);

        const pushW = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
          g.translate(lx, ly, lz);
          arr.push(prepareForMerge(g, winMat, true));
          g.dispose();
        };

        // Warm glowing glass pane
        pushW(windowParts, new THREE.BoxGeometry(0.86, 0.96, 0.06), 0, 0, 0.02);
        // Timber outer casing & 3D muntin cross-bars
        pushW(timberParts, new THREE.BoxGeometry(0.98, 0.09, 0.12), 0, 0.50, 0.04);
        pushW(timberParts, new THREE.BoxGeometry(0.09, 1.02, 0.12), -0.45, 0, 0.04);
        pushW(timberParts, new THREE.BoxGeometry(0.09, 1.02, 0.12), 0.45, 0, 0.04);
        pushW(timberParts, new THREE.BoxGeometry(0.045, 0.94, 0.09), 0, 0, 0.05);
        pushW(timberParts, new THREE.BoxGeometry(0.86, 0.045, 0.09), 0, 0.04, 0.05);
        // Carved stone sill
        pushW(stoneParts, new THREE.BoxGeometry(1.10, 0.11, 0.20), 0, -0.52, 0.07);
      };

      addMillWindow(-1.25, hStone + 1.05, d * 0.5 + 0.02, 0);
      addMillWindow(1.30, hStone + 1.05, d * 0.5 + 0.02, 0);
      addMillWindow(0, hStone + 1.05, -d * 0.5 - 0.02, Math.PI);
      addMillWindow(-w * 0.5 - 0.02, hStone + 1.15, 0.85, -Math.PI * 0.5);

      // 6. Spoked Timber Waterwheel (r = 2.35m, 16 paddles, 8 spokes, twin rims) on brook side (-X)
      const wheelR = 2.35;
      const wheelX = -w * 0.5 - 0.46;
      const wheelY = 1.65;
      const wheelZ = -0.25;
      const wheelW = 0.62;

      // Central timber axle shaft
      addMillGeo(
        timberParts,
        new THREE.CylinderGeometry(0.18, 0.18, 1.35, 10),
        wheelX + 0.15,
        wheelY,
        wheelZ,
        0,
        0,
        Math.PI * 0.5
      );

      // 8 radial timber spokes per side + 16 rim segments & bucket paddles
      const paddleCount = 16;
      for (let p = 0; p < paddleCount; p++) {
        const a0 = (p / paddleCount) * Math.PI * 2;
        const a1 = ((p + 1) / paddleCount) * Math.PI * 2;
        const am = (a0 + a1) * 0.5;
        const cy = wheelY + Math.sin(am) * wheelR;
        const cz = wheelZ + Math.cos(am) * wheelR;
        const segLen = (2 * Math.PI * wheelR) / paddleCount * 1.06;

        // Twin concentric timber rims
        for (const xOff of [-wheelW * 0.44, wheelW * 0.44]) {
          addMillGeo(
            timberParts,
            new THREE.BoxGeometry(0.11, 0.18, segLen),
            wheelX + xOff,
            cy,
            cz,
            am,
            0,
            0
          );
          addMillGeo(
            timberParts,
            new THREE.BoxGeometry(0.09, 0.14, segLen * 0.84),
            wheelX + xOff,
            wheelY + Math.sin(am) * (wheelR * 0.82),
            wheelZ + Math.cos(am) * (wheelR * 0.82),
            am,
            0,
            0
          );
        }

        // Wooden bucket paddle board
        addMillGeo(
          timberParts,
          new THREE.BoxGeometry(wheelW + 0.08, 0.34, 0.07),
          wheelX,
          wheelY + Math.sin(a0) * (wheelR * 0.92),
          wheelZ + Math.cos(a0) * (wheelR * 0.92),
          a0 + 0.25,
          0,
          0
        );

        // 8 radial heavy spokes (every 2nd paddle)
        if (p % 2 === 0) {
          for (const xOff of [-wheelW * 0.40, wheelW * 0.40]) {
            addMillGeo(
              timberParts,
              new THREE.BoxGeometry(0.09, wheelR * 1.96, 0.12),
              wheelX + xOff,
              wheelY,
              wheelZ,
              a0,
              0,
              0
            );
          }
        }
      }
    }

    const mergedTimber = mergeGeometries(timberParts, false)!;
    timberParts.forEach((g) => g.dispose());
    const mergedStone = mergeGeometries(stoneParts, false)!;
    stoneParts.forEach((g) => g.dispose());
    const mergedPlaster = mergeGeometries(plasterParts, false)!;
    plasterParts.forEach((g) => g.dispose());
    const mergedRoof = mergeGeometries(roofParts, false)!;
    roofParts.forEach((g) => g.dispose());
    const mergedWindows = mergeGeometries(windowParts, false)!;
    windowParts.forEach((g) => g.dispose());
    const mergedBrook = mergeGeometries(brookParts, false)!;
    brookParts.forEach((g) => g.dispose());

    // Irregular Natural Mossy Fieldstones (bordering the weathered cobblestone path, brook & oaks — ZERO uniform box blocks!)
    const mossyRockParts: THREE.BufferGeometry[] = [];
    {
      const createFacetedRock = (seed: number): THREE.BufferGeometry => {
        const g = new THREE.IcosahedronGeometry(1.0, 2);
        const p = g.attributes.position;
        const rUv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          let vx = p.getX(i);
          let vy = p.getY(i);
          let vz = p.getZ(i);
          const ridge = 1.0 - Math.abs(Math.sin(vx * 3.1 + seed) * Math.cos(vz * 2.8 - seed * 0.7));
          const facet = Math.sin(vy * 4.2 + vx * 2.5 + seed) * 0.12 + Math.cos(vz * 4.8 - vy * 3.1) * 0.09;
          const disp = 0.86 + ridge * 0.24 + facet;
          vx *= disp;
          vy *= disp * 0.68;
          vz *= disp;
          if (vy < -0.22) vy = -0.22 + (vy + 0.22) * 0.35;
          p.setXYZ(i, vx, vy, vz);
          if (rUv) {
            rUv.setXY(i, rUv.getX(i) * 0.42, rUv.getY(i) * 0.42);
          }
        }
        g.computeVertexNormals();
        return g;
      };

      const rockConfigs: Array<{ x: number; z: number; sx: number; sy: number; sz: number; yaw: number; seed: number }> = [
        // Hero Oak & Stone Bench boulder outcrops
        { x: -18.4, z: -17.6, sx: 0.92, sy: 0.65, sz: 0.78, yaw: 0.4, seed: 1.1 },
        { x: -17.5, z: -17.1, sx: 0.52, sy: 0.40, sz: 0.48, yaw: 1.9, seed: 2.3 },
        { x: -14.3, z: -21.2, sx: 0.78, sy: 0.55, sz: 0.68, yaw: 2.7, seed: 3.4 },
        { x: -10.5, z: -20.6, sx: 0.62, sy: 0.42, sz: 0.54, yaw: 0.9, seed: 4.2 },
        // Scenic fence corners, brook banks & watermill boulders
        { x: 10.6, z: 14.8, sx: 0.74, sy: 0.52, sz: 0.64, yaw: 1.2, seed: 5.1 },
        { x: 11.4, z: 14.0, sx: 0.45, sy: 0.34, sz: 0.42, yaw: 2.4, seed: 6.0 },
        { x: 11.6, z: -1.8, sx: 0.82, sy: 0.56, sz: 0.70, yaw: 3.8, seed: 7.3 },
        { x: -21.2, z: -14.2, sx: 0.88, sy: 0.60, sz: 0.76, yaw: 0.6, seed: 8.5 },
        { x: -8.4, z: 5.6, sx: 0.64, sy: 0.44, sz: 0.56, yaw: 1.7, seed: 9.4 },
        { x: 6.4, z: -16.8, sx: 0.76, sy: 0.50, sz: 0.68, yaw: 2.9, seed: 10.2 },
        { x: 14.5, z: -6.8, sx: 0.95, sy: 0.64, sz: 0.82, yaw: 4.1, seed: 11.6 },
        { x: 13.6, z: -6.0, sx: 0.54, sy: 0.38, sz: 0.50, yaw: 0.8, seed: 12.1 },
        { x: 24.2, z: -28.2, sx: 0.85, sy: 0.55, sz: 0.74, yaw: 1.5, seed: 13.4 },
        { x: 21.2, z: -17.5, sx: 0.78, sy: 0.48, sz: 0.68, yaw: 2.6, seed: 14.8 },
        // Outer pasture & downstream brook boulder outcrops
        { x: 32.5, z: 54.0, sx: 1.05, sy: 0.68, sz: 0.90, yaw: 0.9, seed: 15.2 },
        { x: 31.2, z: 55.2, sx: 0.62, sy: 0.42, sz: 0.56, yaw: 2.3, seed: 16.4 },
        { x: -55.0, z: 34.0, sx: 1.12, sy: 0.72, sz: 0.94, yaw: 3.1, seed: 17.1 },
        { x: -64.0, z: -42.0, sx: 1.18, sy: 0.75, sz: 1.02, yaw: 1.4, seed: 18.6 },
        { x: 58.0, z: -50.0, sx: 1.08, sy: 0.68, sz: 0.92, yaw: 4.5, seed: 19.3 },
        { x: 20.5, z: -76.0, sx: 1.04, sy: 0.66, sz: 0.88, yaw: 0.5, seed: 20.8 }
      ];

      // Irregular natural mossy fieldstones scattered organically along path shoulders (replacing uniform grey curb blocks!)
      const fieldRand = mulberry32(8419);
      let zCursor = 24.5;
      let fieldSeed = 20.0;
      while (zCursor >= -26.5) {
        zCursor -= 1.15 + fieldRand() * 2.25;
        const cx = getMeadowPathCenterX(zCursor);
        const halfW = 0.94 + 0.16 * Math.sin(zCursor * 0.25);
        const side = fieldRand() > 0.48 ? 1 : -1;
        const clusterCount = fieldRand() > 0.62 ? 2 : 1;
        for (let c = 0; c < clusterCount; c++) {
          const sx = 0.16 + fieldRand() * 0.24;
          const sy = 0.09 + fieldRand() * 0.14;
          const sz = 0.18 + fieldRand() * 0.28;
          const kx = cx + side * (halfW + 0.14 + fieldRand() * 0.28) + (c === 1 ? side * 0.24 : 0);
          const kz = zCursor + (fieldRand() - 0.5) * 0.45 + (c === 1 ? 0.32 : 0);
          rockConfigs.push({
            x: kx,
            z: kz,
            sx,
            sy,
            sz,
            yaw: fieldRand() * Math.PI * 2,
            seed: (fieldSeed += 1.37)
          });
        }
      }

      const rMat = new THREE.Matrix4();
      const rPos = new THREE.Vector3();
      const rQuat = new THREE.Quaternion();
      const rScale = new THREE.Vector3();

      for (const rc of rockConfigs) {
        if (rc.sx > 0.4) {
          this.exclusionCircles.push({ x: rc.x, z: rc.z, r: Math.max(rc.sx, rc.sz) * 0.95 });
        }
        const rockGeo = createFacetedRock(rc.seed);
        const ry = getBreezyMeadowHeight(rc.x, rc.z) + rc.sy * 0.14;
        rPos.set(rc.x, ry, rc.z);
        rQuat.setFromEuler(new THREE.Euler(0.08 * Math.sin(rc.seed), rc.yaw, 0.07 * Math.cos(rc.seed)));
        rScale.set(rc.sx, rc.sy, rc.sz);
        rMat.compose(rPos, rQuat, rScale);
        mossyRockParts.push(prepareForMerge(rockGeo, rMat, true));
        rockGeo.dispose();
      }
    }
    const mergedMossyRocks = mergeGeometries(mossyRockParts, false)!;
    mossyRockParts.forEach((g) => g.dispose());

    const landmarkParts: THREE.BufferGeometry[] = [
      mergedCobble,
      mergedTimber,
      mergedStone,
      mergedMossyRocks,
      mergedPlaster,
      mergedRoof,
      mergedWindows,
      mergedBrook
    ];
    if (mergedTrunks) {
      landmarkParts.push(mergedTrunks);
    }
    const mergedLandmarks = mergeGeometries(landmarkParts, true);
    mergedCobble.dispose();
    mergedTimber.dispose();
    mergedStone.dispose();
    mergedMossyRocks.dispose();
    mergedPlaster.dispose();
    mergedRoof.dispose();
    mergedWindows.dispose();
    mergedBrook.dispose();
    mergedTrunks?.dispose();

    if (mergedLandmarks) {
      const cobbleMat = new THREE.MeshStandardMaterial({
        map: cobblestone.map,
        normalMap: cobblestone.normalMap,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: cobblestone.roughnessMap,
        roughness: 0.92,
        aoMap: cobblestone.aoMap,
        aoMapIntensity: 0.52,
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      applyWorldSpaceWeathering(cobbleMat, {
        macroScale: 0.34,
        mossHeight: 2.8,
        mossColor: '#48782c',
        dampRoughness: 0.46,
        dirtTint: '#685946'
      });

      const timberMat = new THREE.MeshStandardMaterial({
        map: timberWood.map,
        normalMap: timberWood.normalMap,
        normalScale: new THREE.Vector2(1.30, 1.30),
        roughnessMap: timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: timberWood.aoMap
      });
      applyWorldSpaceWeathering(timberMat, {
        macroScale: 0.28,
        mossHeight: 2.1,
        mossColor: '#3c6226',
        dampRoughness: 0.52,
        dirtTint: '#3f3224'
      });

      const stoneMat = new THREE.MeshStandardMaterial({
        color: '#ddd7cb',
        map: stoneMasonry.map,
        normalMap: stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.68, 1.68),
        roughnessMap: stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: stoneMasonry.aoMap,
        aoMapIntensity: 0.96
      });
      applyWorldSpaceWeathering(stoneMat, {
        macroScale: 0.34,
        mossHeight: heroGroundY + 0.55,
        mossColor: '#366022',
        dampRoughness: 0.36,
        dirtTint: '#483a2c'
      });

      const mossyRockMat = new THREE.MeshStandardMaterial({
        map: graniteRocks.map,
        normalMap: graniteRocks.normalMap,
        normalScale: new THREE.Vector2(1.55, 1.55),
        roughnessMap: graniteRocks.roughnessMap,
        roughness: 0.92,
        aoMap: graniteRocks.aoMap,
        aoMapIntensity: 0.78
      });
      applyWorldSpaceWeathering(mossyRockMat, {
        macroScale: 0.46,
        mossHeight: heroGroundY + 1.2,
        mossColor: '#3b6e24',
        dampRoughness: 0.42,
        dirtTint: '#4b3e2e'
      });

      const plasterMat = new THREE.MeshStandardMaterial({
        map: plasterWall.map,
        normalMap: plasterWall.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: plasterWall.roughnessMap,
        roughness: 0.92,
        aoMap: plasterWall.aoMap,
        metalness: 0.0
      });
      applyWorldSpaceWeathering(plasterMat, {
        macroScale: 0.26,
        mossHeight: 1.6,
        mossColor: '#486e2c',
        dampRoughness: 0.65,
        dirtTint: '#6e5e4a'
      });

      const roofMat = new THREE.MeshStandardMaterial({
        color: '#bd6543',
        map: terracottaRoof.map,
        normalMap: terracottaRoof.normalMap,
        normalScale: new THREE.Vector2(1.58, 1.58),
        roughnessMap: terracottaRoof.roughnessMap,
        roughness: 0.78,
        aoMap: terracottaRoof.aoMap,
        aoMapIntensity: 1.0,
        metalness: 0.05
      });
      applyWorldSpaceWeathering(roofMat, {
        macroScale: 0.42,
        mossHeight: 5.5,
        mossColor: '#325a1e',
        dampRoughness: 0.50,
        dirtTint: '#463022'
      });

      const windowMat = new THREE.MeshStandardMaterial({
        color: '#ffe49e',
        emissive: new THREE.Color('#ffae42'),
        emissiveIntensity: 1.25,
        roughness: 0.22,
        metalness: 0.15
      });
      this.cottageWindowMat = windowMat;

      this.brookMaterial = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            uTime: { value: 0.0 },
            uSunDirection: { value: sunDir.clone().normalize() },
            uSkyTopColor: { value: new THREE.Color(this.currentConfig?.sky?.topColor ?? '#2563eb') },
            uHorizonColor: { value: new THREE.Color(this.currentConfig?.sky?.horizonColor ?? '#d6ecfe') },
            uWaterwheelPos: { value: waterwheelWorldXZ.clone() },
            uNightFactor: { value: 0.0 }
          }
        ]),
        vertexShader: /* glsl */ `
          #include <fog_pars_vertex>
          uniform float uTime;
          varying vec3 vWorldPos;
          varying vec2 vUv;

          void main() {
            vUv = uv;
            vec3 p = position;
            float centerMask = 1.0 - smoothstep(0.35, 1.0, abs(uv.x - 0.5) * 2.0);
            p.y += (sin(p.z * 1.45 + uTime * 2.6 + p.x * 0.9) * 0.018
                  + cos(p.x * 2.6 - uTime * 2.1) * 0.012) * centerMask;
            vec4 worldPos = modelMatrix * vec4(p, 1.0);
            vWorldPos = worldPos.xyz;
            vec4 mvPosition = viewMatrix * worldPos;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: /* glsl */ `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uSunDirection;
          uniform vec3 uSkyTopColor;
          uniform vec3 uHorizonColor;
          uniform vec2 uWaterwheelPos;
          uniform float uNightFactor;
          varying vec3 vWorldPos;
          varying vec2 vUv;

          float mbHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 19.31);
            return fract(p.x * p.y);
          }

          float mbNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mbHash(i), mbHash(i + vec2(1.0, 0.0)), u.x),
              mix(mbHash(i + vec2(0.0, 1.0)), mbHash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          float mbFbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
            for (int i = 0; i < 3; i++) {
              v += a * mbNoise(p);
              p = rot * p * 2.08 + vec2(11.3, 17.7);
              a *= 0.5;
            }
            return v;
          }

          float brookWaveH(vec2 xz, float t) {
            float w1 = mbFbm(xz * 0.95 + vec2(0.0, t * 1.15));
            float w2 = mbNoise(xz * 2.65 + vec2(t * 0.32, t * 1.95));
            float w3 = mbNoise(xz * 5.8 - vec2(t * 0.45, -t * 2.4));
            return w1 * 0.50 + w2 * 0.34 + w3 * 0.16;
          }

          void main() {
            vec2 xz = vWorldPos.xz;
            float camDist = length(cameraPosition - vWorldPos);
            float nearAtten = 1.0 - smoothstep(24.0, 96.0, camDist);

            // Multi-wave animated micro-normals for crisp sky reflections & sparkles
            float eps = 0.075;
            float hC = brookWaveH(xz, uTime);
            float hX = brookWaveH(xz + vec2(eps, 0.0), uTime);
            float hZ = brookWaveH(xz + vec2(0.0, eps), uTime);
            float nStr = mix(0.26, 0.62, nearAtten);
            vec3 N = normalize(vec3((hC - hX) / eps * nStr, 1.0, (hC - hZ) / eps * nStr));

            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDirection);
            float NdotV = max(dot(N, V), 0.0);
            float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.4);

            float bankFactor = abs(vUv.x - 0.5) * 2.0;

            // Refracted shallow river-pebble bed + animated emerald/amber underwater caustics
            vec2 refractXz = xz + N.xz * 0.28;
            float pebble = mbNoise(refractXz * 4.2) * 0.6 + mbNoise(refractXz * 10.5) * 0.4;
            float caustic = smoothstep(0.60, 0.88, mbNoise(refractXz * 3.1 + vec2(uTime * 0.35, uTime * 0.65)));
            vec3 pebbleBed = mix(vec3(0.075, 0.095, 0.070), vec3(0.21, 0.22, 0.17), pebble);
            pebbleBed += vec3(0.18, 0.28, 0.22) * caustic * nearAtten * 0.65;

            // Crystal emerald-blue stream water absorption (shallow clear banks -> richer sapphire-emerald channel)
            vec3 shallowEmerald = vec3(0.055, 0.30, 0.27);
            vec3 deepChannelBlue = vec3(0.018, 0.175, 0.245);
            vec3 waterCol = mix(deepChannelBlue, shallowEmerald, smoothstep(0.22, 0.82, bankFactor) * 0.65 + hC * 0.35);
            float bedVis = smoothstep(0.18, 0.86, bankFactor) * 0.72 + (1.0 - smoothstep(0.0, 0.35, bankFactor)) * 0.24;
            waterCol = mix(waterCol, pebbleBed, bedVis * 0.62);

            // Sky & meadow-hill Fresnel reflections
            vec3 reflDir = reflect(-V, N);
            float skyMask = smoothstep(-0.04, 0.35, reflDir.y);
            vec3 skyRefl = mix(uHorizonColor * 0.68, uSkyTopColor * 0.76, clamp(reflDir.y * 1.35, 0.0, 1.0));
            vec3 bankRefl = vec3(0.09, 0.18, 0.07);
            waterCol = mix(waterCol, mix(bankRefl, skyRefl, skyMask), clamp(fresnel * 0.72, 0.0, 0.74));

            // Frothy white waterwheel splash foam & downstream aeration wake where the wheel meets the brook
            vec2 wwDiff = xz - uWaterwheelPos;
            float dsScale = wwDiff.y > 0.0 ? 0.28 : 1.05;
            float wwDist = length(vec2(wwDiff.x * 1.05, wwDiff.y * dsScale));
            float wwChurn = mbFbm(xz * 3.4 + vec2(0.0, -uTime * 2.6));
            float wwRipples = sin(wwDist * 5.2 - uTime * 5.4 + wwChurn * 2.0) * 0.5 + 0.5;
            float wwCore = exp(-wwDist * wwDist * 0.26);
            float wwSpray = (1.0 - smoothstep(0.7, 3.8, wwDist)) * smoothstep(0.30, 0.76, wwChurn * 0.68 + wwRipples * 0.32);
            float wheelFoam = clamp(wwCore * (0.72 + 0.28 * wwChurn) + wwSpray * 0.88, 0.0, 0.96);

            // Bank-edge lacy foam & mid-stream riffle crests
            float foamTex = mbFbm(xz * 2.2 + vec2(0.0, uTime * 1.35));
            float bankFoam = smoothstep(0.66, 0.94, bankFactor + (foamTex - 0.5) * 0.28) * 0.46;
            float riffleFoam = smoothstep(0.68, 0.90, hC * 0.62 + foamTex * 0.38) * 0.36;
            float totalFoam = clamp(max(wheelFoam, bankFoam + riffleFoam * 0.6), 0.0, 0.95);
            waterCol = mix(waterCol, vec3(0.92, 0.97, 0.99), totalFoam * 0.88);

            // Crisp solar specular & sunlit water sparkles
            vec3 H = normalize(L + V);
            float NdotH = max(dot(N, H), 0.0);
            float sunSpec = pow(NdotH, 128.0) * 1.65 + pow(NdotH, 24.0) * 0.16;
            float glint = smoothstep(0.83, 0.96, mbNoise(xz * 4.2 + vec2(uTime * 0.8, -uTime * 1.2))) * nearAtten;
            vec3 specCol = mix(vec3(1.16, 1.08, 0.86), vec3(0.45, 0.60, 0.95), uNightFactor);
            waterCol += specCol * (sunSpec + glint * 0.38) * (1.0 - totalFoam * 0.65) * (1.0 - uNightFactor * 0.55);
            waterCol *= mix(vec3(1.0), vec3(0.24, 0.32, 0.58), uNightFactor);

            float alpha = clamp((0.80 + totalFoam * 0.18) * (1.0 - smoothstep(0.84, 1.0, bankFactor)), 0.0, 0.98);
            if (alpha < 0.01) discard;

            gl_FragColor = vec4(waterCol, alpha);
            #include <fog_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });

      const landmarkMaterials: THREE.Material[] = [
        cobbleMat,
        timberMat,
        stoneMat,
        mossyRockMat,
        plasterMat,
        roofMat,
        windowMat,
        this.brookMaterial
      ];
      if (barkMat) {
        landmarkMaterials.push(barkMat);
      }

      const tintableMats: THREE.MeshStandardMaterial[] = [
        cobbleMat,
        timberMat,
        stoneMat,
        mossyRockMat,
        plasterMat,
        roofMat
      ];
      if (barkMat) {
        tintableMats.push(barkMat);
      }
      this.landmarkTintMaterials = tintableMats.map((mat) => ({
        mat,
        baseColor: mat.color.clone()
      }));

      this.landmarksMesh = new THREE.Mesh(mergedLandmarks, landmarkMaterials);
      this.landmarksMesh.name = 'PastoralGardenLandmarks';
      this.landmarksMesh.castShadow = true;
      this.landmarksMesh.receiveShadow = true;
      this.scene.add(this.landmarksMesh);
    }
  }
