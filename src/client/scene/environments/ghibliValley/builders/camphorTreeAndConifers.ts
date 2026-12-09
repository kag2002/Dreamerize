import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  getCoastlineZ,
  getGhibliRillCenterX,
  getGhibliRoadCenterX,
  getGhibliValleyHeight,
  GHIBLI_SEA_LEVEL
} from '../../../shaders/ghibliValleyShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  clampByte,
  createBranchTubeGeometry,
  createWoodyTwigSprayGeometry,
  GhibliValleyScene,
  mulberry32,
  PbrSceneAssets,
  prepareForMerge,
  scaleGeometryUvs
} from '../GhibliValleyScene';

export function buildClothesline(this: GhibliValleyScene, parent: THREE.Group, woodMat: THREE.Material, p1: [number, number], p2: [number, number]): void {
    const y1 = getGhibliValleyHeight(p1[0], p1[1]);
    const y2 = getGhibliValleyHeight(p2[0], p2[1]);
    const postH = 2.45;

    const postGeos: THREE.BufferGeometry[] = [];
    for (const [px, py, pz] of [
      [p1[0], y1, p1[1]],
      [p2[0], y2, p2[1]]
    ]) {
      const pole = new THREE.CylinderGeometry(0.06, 0.08, postH + 0.5, 6);
      pole.translate(px, py + postH * 0.5 - 0.25, pz);
      postGeos.push(prepareForMerge(pole));
      pole.dispose();
    }

    const start = new THREE.Vector3(p1[0], y1 + postH - 0.15, p1[1]);
    const end = new THREE.Vector3(p2[0], y2 + postH - 0.15, p2[1]);
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= 0.32;
    const ropeCurve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, 16, 0.02, 4, false);
    postGeos.push(prepareForMerge(ropeGeo));
    ropeGeo.dispose();

    const mergedPosts = mergeGeometries(postGeos, false);
    postGeos.forEach((g) => g.dispose());
    if (mergedPosts) {
      const postMesh = new THREE.Mesh(mergedPosts, woodMat);
      postMesh.name = 'ClotheslinePostsAndRope';
      postMesh.castShadow = true;
      postMesh.frustumCulled = false;
      parent.add(postMesh);
    }

    const clothColors = ['#fef7e4', '#86c5f4', '#f79892', '#f7df79', '#a6d99a', '#e8b6dc'];
    const clothGeos: THREE.BufferGeometry[] = [];
    const tangent = new THREE.Vector3();
    const tmpColor = new THREE.Color();

    for (let i = 0; i < 6; i++) {
      const t = 0.14 + (i / 5) * 0.72;
      const pt = ropeCurve.getPointAt(t);
      ropeCurve.getTangentAt(t, tangent);
      const yaw = Math.atan2(tangent.x, tangent.z) - Math.PI * 0.5;

      const w = i % 2 === 0 ? 0.56 : 0.72;
      const h = i % 3 === 0 ? 0.92 : 0.68;
      const g = new THREE.PlaneGeometry(w, h, 4, 6);
      g.translate(0, -h * 0.5, 0);
      g.rotateY(yaw);
      g.translate(pt.x, pt.y, pt.z);

      const nonIdx = g.index ? g.toNonIndexed() : g.clone();
      g.dispose();
      tmpColor.set(clothColors[i % clothColors.length]);
      const count = nonIdx.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let v = 0; v < count; v++) {
        colors[v * 3] = tmpColor.r;
        colors[v * 3 + 1] = tmpColor.g;
        colors[v * 3 + 2] = tmpColor.b;
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      clothGeos.push(nonIdx);
    }

    const mergedClothes = mergeGeometries(clothGeos, false);
    clothGeos.forEach((g) => g.dispose());
    if (mergedClothes && this.clothMaterial) {
      const clothesMesh = new THREE.Mesh(mergedClothes, this.clothMaterial);
      clothesMesh.name = 'FlutteringLaundryClothes';
      clothesMesh.frustumCulled = false;
      parent.add(clothesMesh);
    }
  }

export function createFoliageCardMaterial(this: GhibliValleyScene, leafAtlas: THREE.Texture, sunDir: THREE.Vector3, windSpeed: number): { material: THREE.MeshStandardMaterial; depthMaterial: THREE.MeshDepthMaterial } {
    const windUniform = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: windSpeed }
    };
    this.foliageWindUniforms.push(windUniform);

    const material = new THREE.MeshStandardMaterial({
      map: leafAtlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0
    });

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniform.uTime;
      shader.uniforms.uWindSpeed = windUniform.uWindSpeed;
      shader.uniforms.uSunDirection = { value: sunDir.clone().normalize() };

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
          float leafGust = sin(uTime * (0.75 + uWindSpeed * 0.35) + leafPhase) * 0.032
                         + cos(uTime * (1.3 + uWindSpeed * 0.45) + leafPhase * 1.6) * 0.014;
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
          varying vec3 vLeafWorldPos;
          varying vec3 vLeafWorldNormal;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 leafViewDir = normalize(cameraPosition - vLeafWorldPos);
          vec3 leafSunDir = normalize(uSunDirection);
          float leafBacklit = pow(clamp(dot(leafViewDir, -leafSunDir), 0.0, 1.0), 2.1);
          float leafTopSun = clamp(dot(normalize(vLeafWorldNormal), leafSunDir) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * (leafBacklit * 0.56 + leafTopSun * 0.24) * vec3(1.12, 1.22, 0.68);
          #include <opaque_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'ghibli-botanical-foliage-v1';

    const depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: leafAtlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(depthMaterial);

    return { material, depthMaterial };
  }

export function buildSpiritCamphorTree(this: GhibliValleyScene, pbr: PbrSceneAssets, sunDir: THREE.Vector3, _windDir2D: THREE.Vector2): void {
    const tx = -16.5;
    const tz = -10.5;
    const ty = getGhibliValleyHeight(tx, tz) - 0.35;
    // Only exclude the solid inner trunk core so grass, moss, and wildflowers weave naturally between buttress roots
    this.exclusionCircles.push({ x: tx, z: tz, r: 1.85 });
    this.contactAoSpots.push({ x: tx, z: tz, rx: 4.2, rz: 4.2, rotY: 0, strength: 0.68 });

    const treeGroup = new THREE.Group();
    treeGroup.name = 'SpiritCamphorTree';

    const barkMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.9, 1.9),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap,
        aoMapIntensity: 0.92,
        vertexColors: true
      }),
      {
        macroScale: 0.38,
        mossHeight: ty + 1.85,
        mossColor: '#3a5926',
        dampRoughness: 0.48,
        dirtTint: '#3e2d1e'
      }
    );

    // 1. Gnarled Crooked Trunk, Mossy Buttress Roots & Multi-Tier Spreading Oak/Camphor Limbs
    const trunkGeos: THREE.BufferGeometry[] = [];
    const pushBranch = (
      pts: Array<[number, number, number]>,
      rStart: number,
      rEnd: number,
      rSegs: number,
      tSegs: number,
      opts: Parameters<typeof createBranchTubeGeometry>[5]
    ) => {
      const vecPts = pts.map(([x, y, z]) => new THREE.Vector3(tx + x, ty + y, tz + z));
      const g = createBranchTubeGeometry(vecPts, rStart, rEnd, rSegs, tSegs, opts);
      trunkGeos.push(prepareForMerge(g, undefined, true));
      g.dispose();
    };

    // Core ancient crooked trunk (uvScale tuned for oakBark repeat 5x7)
    pushBranch(
      [
        [0, -0.5, 0],
        [-0.18, 1.4, 0.12],
        [0.14, 3.2, -0.10],
        [0.05, 5.2, 0.06],
        [-0.12, 6.9, 0.0]
      ],
      1.95,
      0.92,
      14,
      14,
      { furrowAmp: 0.11, buttressFluting: 0.36, mossHeightRatio: 0.52, rootAoRatio: 0.22, uvScaleU: 0.85, uvScaleV: 7.2, seed: 1.7 }
    );

    // 9 twisted sinuous buttress root extensions & forked tendrils gripping the hillside knoll
    for (let r = 0; r < 9; r++) {
      const ang = (r / 9) * Math.PI * 2 + 0.24;
      const twistAng1 = ang + ((r % 2 === 0 ? 1 : -1) * 0.14);
      const twistAng2 = ang + ((r % 2 === 0 ? -1 : 1) * 0.18);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const reach = 4.2 + (r % 3) * 0.45;
      const midX = tx + Math.cos(twistAng1) * (reach * 0.55);
      const midZ = tz + Math.sin(twistAng1) * (reach * 0.55);
      const endX = tx + Math.cos(twistAng2) * reach;
      const endZ = tz + Math.sin(twistAng2) * reach;
      const groundAtMid = getGhibliValleyHeight(midX, midZ) - ty + 0.06;
      const groundAtTip = getGhibliValleyHeight(endX, endZ) - ty - 0.28;
      pushBranch(
        [
          [ca * 0.72, 2.15, sa * 0.72],
          [Math.cos(twistAng1) * 1.65, 0.96, Math.sin(twistAng1) * 1.65],
          [midX - tx, groundAtMid, midZ - tz],
          [endX - tx, groundAtTip, endZ - tz]
        ],
        0.78,
        0.16,
        8,
        10,
        { furrowAmp: 0.10, mossHeightRatio: 0.88, rootAoRatio: 0.12, uvScaleU: 0.75, uvScaleV: 3.4, seed: r * 2.3 }
      );

      // Secondary root tendril branching laterally across the mossy turf
      const forkAng = twistAng2 + (r % 2 === 0 ? 0.48 : -0.48);
      const forkReach = reach * 0.95;
      const fx = tx + Math.cos(forkAng) * forkReach;
      const fz = tz + Math.sin(forkAng) * forkReach;
      const groundAtFork = getGhibliValleyHeight(fx, fz) - ty - 0.25;
      pushBranch(
        [
          [midX - tx, groundAtMid + 0.05, midZ - tz],
          [(midX - tx + fx - tx) * 0.5, (groundAtMid + groundAtFork) * 0.5 + 0.08, (midZ - tz + fz - tz) * 0.5],
          [fx - tx, groundAtFork, fz - tz]
        ],
        0.28,
        0.08,
        6,
        6,
        { furrowAmp: 0.08, mossHeightRatio: 0.92, rootAoRatio: 0.10, uvScaleU: 0.6, uvScaleV: 2.8, seed: r * 4.1 + 1.2 }
      );
    }

    // Crooked primary limbs + wide-spreading forked boughs creating airy sub-crowns with visible sky gaps
    const primaryLimbs: Array<{ pts: Array<[number, number, number]>; r0: number; r1: number; seed: number }> = [
      { pts: [[0.0, 4.8, 0.0], [-1.5, 6.2, 0.4], [-3.4, 7.8, 0.9], [-5.2, 9.2, 1.3]], r0: 0.86, r1: 0.30, seed: 3.1 },
      { pts: [[0.0, 5.0, 0.0], [1.6, 6.3, -0.4], [3.5, 7.9, -0.9], [5.3, 9.3, -1.2]], r0: 0.84, r1: 0.28, seed: 5.4 },
      { pts: [[0.0, 5.2, 0.0], [0.4, 6.6, 1.5], [1.0, 8.2, 3.2], [1.4, 9.6, 4.8]], r0: 0.80, r1: 0.26, seed: 7.2 },
      { pts: [[0.0, 5.0, 0.0], [-0.4, 6.4, -1.6], [-1.0, 8.0, -3.3], [-1.5, 9.5, -4.9]], r0: 0.80, r1: 0.26, seed: 9.8 },
      { pts: [[-0.1, 6.1, 0.0], [-1.3, 8.0, -1.4], [-2.7, 10.1, -2.4], [-3.8, 11.9, -3.1]], r0: 0.68, r1: 0.22, seed: 11.4 },
      { pts: [[0.1, 6.2, 0.0], [1.2, 8.2, 1.4], [2.6, 10.2, 2.3], [3.7, 12.1, 2.9]], r0: 0.68, r1: 0.22, seed: 13.9 },
      { pts: [[-0.08, 6.5, 0.05], [0.22, 8.8, -0.18], [-0.18, 11.2, 0.14], [0.06, 13.4, -0.08]], r0: 0.72, r1: 0.20, seed: 15.2 }
    ];

    const boughLeafAnchors: Array<{ x: number; y: number; z: number; radius: number }> = [];
    const rand = mulberry32(8421);

    for (const limb of primaryLimbs) {
      pushBranch(limb.pts, limb.r0, limb.r1, 9, 10, {
        furrowAmp: 0.08,
        mossHeightRatio: 0.22,
        rootAoRatio: 0.0,
        uvScaleU: 0.68,
        uvScaleV: 4.2,
        seed: limb.seed
      });

      // Secondary & tertiary forked sub-boughs radiating outward so interior branches and sky gaps remain visible
      const mid = limb.pts[2];
      const tip = limb.pts[3];
      boughLeafAnchors.push({ x: tip[0], y: tip[1] + 0.55, z: tip[2], radius: 1.82 });

      for (let s = 0; s < 3; s++) {
        const basePt = s === 0 ? mid : tip;
        const spreadAng = (s - 1) * 1.12 + (rand() - 0.5) * 0.42 + limb.seed;
        const dx = Math.cos(spreadAng) * (1.75 + rand() * 0.85);
        const dz = Math.sin(spreadAng) * (1.75 + rand() * 0.85);
        const dy = 0.75 + rand() * 1.15;
        const subTip: [number, number, number] = [basePt[0] + dx, basePt[1] + dy, basePt[2] + dz];
        pushBranch(
          [basePt, [(basePt[0] + subTip[0]) * 0.5, (basePt[1] + subTip[1]) * 0.5 + 0.28, (basePt[2] + subTip[2]) * 0.5], subTip],
          limb.r1 * 0.85,
          0.085,
          6,
          6,
          { furrowAmp: 0.06, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.58, uvScaleV: 3.4, seed: limb.seed + s * 3.1 }
        );
        boughLeafAnchors.push({ x: subTip[0], y: subTip[1] + 0.35, z: subTip[2], radius: 1.48 });
      }
    }

    // Distinct upper crown sub-canopies
    boughLeafAnchors.push({ x: 0.0, y: 13.8, z: 0.0, radius: 1.95 });
    boughLeafAnchors.push({ x: -2.1, y: 12.9, z: 1.8, radius: 1.65 });
    boughLeafAnchors.push({ x: 2.2, y: 12.8, z: -1.7, radius: 1.65 });

    const mergedTrunk = mergeGeometries(trunkGeos, false);
    trunkGeos.forEach((g) => g.dispose());
    if (mergedTrunk) {
      const trunkMesh = new THREE.Mesh(mergedTrunk, barkMat);
      trunkMesh.name = 'SpiritCamphorTrunk';
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      treeGroup.add(trunkMesh);
    }

    // Fine interior woody twigs (InstancedMesh) peeking inside the Spirit Camphor crown gaps
    const camphorTwigCount = 340;
    const camphorTwigGeo = createWoodyTwigSprayGeometry(2.7);
    const camphorTwigs = new THREE.InstancedMesh(camphorTwigGeo, barkMat, camphorTwigCount);
    camphorTwigs.name = 'SpiritCamphorTwigs';
    camphorTwigs.castShadow = true;
    camphorTwigs.receiveShadow = true;
    const twigDummy = new THREE.Matrix4();
    const twigPos = new THREE.Vector3();
    const twigQuat = new THREE.Quaternion();
    const twigEuler = new THREE.Euler();
    const twigScale = new THREE.Vector3();
    for (let t = 0; t < camphorTwigCount; t++) {
      const anchor = boughLeafAnchors[t % boughLeafAnchors.length];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = anchor.radius * (0.20 + 0.65 * Math.cbrt(rand()));
      const lx = anchor.x + rad * Math.sin(phi) * Math.cos(theta);
      const ly = anchor.y + rad * Math.cos(phi) * 0.72;
      const lz = anchor.z + rad * Math.sin(phi) * Math.sin(theta);
      twigPos.set(tx + lx, ty + ly, tz + lz);
      twigEuler.set((rand() - 0.5) * 1.4, rand() * Math.PI * 2, (rand() - 0.5) * 1.4);
      twigQuat.setFromEuler(twigEuler);
      const ts = 0.85 + rand() * 0.65;
      twigScale.set(ts, ts, ts);
      twigDummy.compose(twigPos, twigQuat, twigScale);
      camphorTwigs.setMatrixAt(t, twigDummy);
    }
    camphorTwigs.instanceMatrix.needsUpdate = true;
    treeGroup.add(camphorTwigs);

    // 2. Thousands of Airy Alpha-Tested Botanical Leaf-Card Sub-Crowns (deep core AO -> sunlit top shell)
    const leafCount = 2200;
    const leafCardGeo = this.createCrossedLeafCardGeometry(1.18);
    const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );

    const foliageMesh = new THREE.InstancedMesh(leafCardGeo, leafMat, leafCount);
    foliageMesh.name = 'SpiritCamphorFoliage';
    foliageMesh.castShadow = true;
    foliageMesh.receiveShadow = true;
    foliageMesh.customDepthMaterial = leafDepthMat;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();

    const innerShadowCol = new THREE.Color('#143010');
    const midEmeraldCol = new THREE.Color('#346624');
    const sunlitGoldCol = new THREE.Color('#729e3a');

    const crownCenterY = 10.6;
    for (let i = 0; i < leafCount; i++) {
      const anchor = boughLeafAnchors[i % boughLeafAnchors.length];
      // Outer bough-shell clustering leaves open sky gaps and visible forked limbs in the interior
      const u1 = rand();
      const u2 = rand();
      const u3 = rand();
      const theta = u1 * Math.PI * 2;
      const phi = Math.acos(2 * u2 - 1);
      const r = anchor.radius * (0.42 + 0.58 * Math.cbrt(u3));

      const lx = anchor.x + r * Math.sin(phi) * Math.cos(theta);
      const ly = anchor.y + r * Math.cos(phi) * 0.72;
      const lz = anchor.z + r * Math.sin(phi) * Math.sin(theta);

      pos.set(tx + lx, ty + ly, tz + lz);
      euler.set((rand() - 0.5) * 1.3, rand() * Math.PI * 2, (rand() - 0.5) * 1.3);
      quat.setFromEuler(euler);
      const s = 0.72 + rand() * 0.52;
      scale.set(s, s * (0.9 + rand() * 0.25), s);
      dummy.compose(pos, quat, scale);
      foliageMesh.setMatrixAt(i, dummy);

      // Deep interior crown core AO + sunlit top-shell highlight
      const distFromCore = Math.hypot(lx, (ly - crownCenterY) * 1.15, lz) / 6.8;
      const subShellRatio = r / Math.max(0.1, anchor.radius);
      const heightRatio = Math.max(0, Math.min(1, (ly - 7.4) / 7.4));
      const sunDot = Math.max(0, (lx * sunDir.x + (ly - crownCenterY) * sunDir.y + lz * sunDir.z) / 5.5);
      const lightFactor = Math.max(0, Math.min(1, distFromCore * 0.34 + subShellRatio * 0.24 + heightRatio * 0.38 + sunDot * 0.24 + (rand() - 0.5) * 0.12));

      if (lightFactor < 0.44) {
        col.copy(innerShadowCol).lerp(midEmeraldCol, lightFactor / 0.44);
      } else {
        col.copy(midEmeraldCol).lerp(sunlitGoldCol, (lightFactor - 0.44) / 0.56);
      }
      foliageMesh.setColorAt(i, col);
    }
    foliageMesh.instanceMatrix.needsUpdate = true;
    if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
    treeGroup.add(foliageMesh);

    // 3. Mossy Stone Shrine Lantern & Wooden Shrine Gate beside the Camphor Tree
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap
      }),
      {
        macroScale: 0.45,
        mossHeight: getGhibliValleyHeight(-12.5, -10.0) + 0.65,
        mossColor: '#3f6428',
        dampRoughness: 0.42,
        dirtTint: '#483f30'
      }
    );
    const lanternCoreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdf8a') });

    const lx = -12.5;
    const lz = -10.0;
    const ly = getGhibliValleyHeight(lx, lz);
    this.contactAoSpots.push({ x: lx, z: lz, rx: 0.78, rz: 0.78, rotY: 0, strength: 0.52 });
    const lanternGeos: THREE.BufferGeometry[] = [];
    const addLanternPart = (g: THREE.BufferGeometry, yOff: number) => {
      g.translate(lx, ly + yOff, lz);
      lanternGeos.push(prepareForMerge(g));
      g.dispose();
    };
    addLanternPart(new THREE.BoxGeometry(0.7, 0.25, 0.7), 0.12);
    addLanternPart(new THREE.CylinderGeometry(0.18, 0.22, 0.95, 6), 0.72);
    addLanternPart(new THREE.BoxGeometry(0.55, 0.12, 0.55), 1.24);
    addLanternPart(new THREE.ConeGeometry(0.56, 0.36, 4), 1.88);

    const mergedLantern = mergeGeometries(lanternGeos, false);
    lanternGeos.forEach((g) => g.dispose());
    if (mergedLantern) {
      const lanternMesh = new THREE.Mesh(mergedLantern, stoneMat);
      lanternMesh.name = 'MossyStoneLantern';
      lanternMesh.castShadow = true;
      lanternMesh.receiveShadow = true;
      treeGroup.add(lanternMesh);
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), lanternCoreMat);
    core.position.set(lx, ly + 1.48, lz);
    treeGroup.add(core);

    // Stepped Stone Approach Path from the cobblestone road/plaza up to the Spirit Camphor Knoll
    const gateYaw = 0.68;
    const gateBaseGeos: THREE.BufferGeometry[] = [];
    const addGateStone = (g: THREE.BufferGeometry, wx: number, wy: number, wz: number, yaw = 0) => {
      g.rotateY(yaw);
      g.translate(wx, wy, wz);
      gateBaseGeos.push(prepareForMerge(g));
      g.dispose();
    };
    const approachStart = new THREE.Vector2(-5.2, -3.2);
    const approachEnd = new THREE.Vector2(-13.2, -8.2);
    const approachSteps = 14;
    for (let st = 0; st <= approachSteps; st++) {
      const t = st / approachSteps;
      const sx = approachStart.x + (approachEnd.x - approachStart.x) * t;
      const sz = approachStart.y + (approachEnd.y - approachStart.y) * t;
      const sy = getGhibliValleyHeight(sx, sz) + 0.02;
      this.exclusionCircles.push({ x: sx, z: sz, r: 0.95 });
      const stepW = st === approachSteps ? 2.6 : 1.75;
      const stepD = st === approachSteps ? 2.2 : 0.72;
      addGateStone(
        scaleGeometryUvs(new THREE.BoxGeometry(stepW, 0.20, stepD), 1.0, 0.5),
        sx,
        sy,
        sz,
        gateYaw
      );
    }
    const mergedApproach = mergeGeometries(gateBaseGeos, false);
    gateBaseGeos.forEach((g) => g.dispose());
    if (mergedApproach) {
      const approachMesh = new THREE.Mesh(mergedApproach, stoneMat);
      approachMesh.name = 'SpiritShrineSteppedApproach';
      approachMesh.castShadow = true;
      approachMesh.receiveShadow = true;
      treeGroup.add(approachMesh);
    }

    this.scene.add(treeGroup);
  }

export function buildBotanicalConifers(this: GhibliValleyScene, pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    // Organic clustered groves with varied scales & natural gaps (never a rigid picket-fence row!)
    const spots: Array<[number, number, number]> = [
      // Clustered Headland Lighthouse & Keeper's Garden pines
      [-55.5, -17.0, 1.24], [-53.2, -14.8, 0.82], [-50.2, -15.6, 1.08],
      [-70.5, -23.0, 1.30], [-67.8, -20.5, 0.78], [-65.2, -17.2, 1.04],
      [-45.8, -19.5, 0.92], [-42.6, -16.8, 1.18],
      // Framing Windmill Bakery & Coastal Cove Clusters
      [19.4, -14.4, 1.22], [22.2, -11.8, 0.84], [-19.8, -19.8, 1.18], [-22.6, -16.8, 0.76],
      [34.2, -18.8, 1.32], [37.4, -15.6, 0.88], [39.8, -17.8, 1.05],
      // Upper Cobblestone Road & Milestone Archway flanking clusters
      [getGhibliRoadCenterX(62) - 5.8, 61.5, 1.18], [getGhibliRoadCenterX(62) + 6.0, 63.2, 0.92],
      [getGhibliRoadCenterX(74) - 6.4, 73.0, 0.84], [getGhibliRoadCenterX(74) + 5.6, 75.5, 1.26],
      [getGhibliRoadCenterX(86) - 5.8, 86.8, 1.30], [getGhibliRoadCenterX(86) + 6.2, 85.0, 0.86],
      [getGhibliRoadCenterX(96) - 5.9, 97.5, 1.36], [getGhibliRoadCenterX(96) + 6.0, 98.2, 1.14],
      // East & West Bell-Tower focal silhouettes (varied pairs/trios)
      [66.2, -18.8, 1.28], [69.0, -17.2, 0.78], [74.2, -19.2, 1.10],
      [-80.4, -16.2, 1.24], [-83.0, -18.4, 0.80], [-88.2, -17.0, 1.12],
      // Natural clustered mountain-foothill & ridge groves (breaking up silhouettes organically)
      [-76, 15, 1.28], [-79, 18, 0.84], [-89, 27, 1.36], [-92, 31, 0.90],
      [-99, 43, 1.18], [-112, 34, 1.38], [-115, 37, 0.82],
      [-120, 56, 1.35], [-104, 72, 1.24], [-132, 74, 1.40], [-86, 88, 1.22],
      [-64, 52, 1.16], [-136, 18, 1.32], [84, 16, 1.26], [87, 19, 0.82],
      [96, 36, 1.32], [114, 58, 1.30], [102, 78, 1.22], [126, 74, 1.38],
      // NW & W Foothill Clustered Conifers (irregular heights & clusters, no straight fence line)
      [-122, -14, 1.34], [-125, -17, 0.86], [-137, -10, 1.42], [-141, -13, 0.94],
      [-149, -4, 1.28], [-156, 7, 1.44], [-143, 5, 1.12], [-152, 22, 1.34],
      [-164, 14, 1.38], [-167, 0, 1.06],
      // Clustered coastal pines across W/SW, NW, E/SE & NE flanks
      [-75, -21, 1.22], [-72, -18, 0.74], [-83, -7, 1.30], [-95, 6, 1.18],
      [-108, -5, 1.26], [-111, -2, 0.82], [-58, 32, 1.15], [-66, 46, 1.28], [-48, 66, 1.24],
      [52, -15, 1.24], [55, -18, 0.78], [61, -7, 1.18], [72, 5, 1.26],
      [91, -11, 1.30], [94, -14, 0.82], [106, -9, 1.18], [109, -6, 0.76],
      [104, 14, 1.26], [58, 36, 1.18], [76, 52, 1.28]
    ];

    const trunkParts: THREE.BufferGeometry[] = [];
    const mainTrunk = createBranchTubeGeometry(
      [
        new THREE.Vector3(0, -0.30, 0),
        new THREE.Vector3(-0.06, 2.2, 0.04),
        new THREE.Vector3(0.05, 5.1, -0.04),
        new THREE.Vector3(-0.03, 7.6, 0.02),
        new THREE.Vector3(0.0, 9.4, 0.0)
      ],
      0.34,
      0.06,
      8,
      10,
      { furrowAmp: 0.09, buttressFluting: 0.26, mossHeightRatio: 0.42, rootAoRatio: 0.22, uvScaleU: 0.45, uvScaleV: 6.5, seed: 3.4 }
    );
    trunkParts.push(prepareForMerge(mainTrunk, undefined, true));
    mainTrunk.dispose();

    // Flared root buttresses
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.35;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rootGeo = createBranchTubeGeometry(
        [
          new THREE.Vector3(ca * 0.14, 0.48, sa * 0.14),
          new THREE.Vector3(ca * 0.46, 0.10, sa * 0.46),
          new THREE.Vector3(ca * 0.78, -0.24, sa * 0.78)
        ],
        0.13,
        0.04,
        5,
        4,
        { furrowAmp: 0.06, mossHeightRatio: 0.85, rootAoRatio: 0.12, uvScaleU: 0.4, uvScaleV: 3.2, seed: 6.1 + r }
      );
      trunkParts.push(prepareForMerge(rootGeo, undefined, true));
      rootGeo.dispose();
    }

    // Organic ascending conifer bough whorls tapering naturally toward an irregular spire
    const boughAnchors: Array<{ x: number; y: number; z: number; r: number }> = [];
    const whorls = 7;
    for (let w = 0; w < whorls; w++) {
      const t = w / (whorls - 1);
      const yBase = 1.9 + t * 6.7;
      const limbLen = 2.05 - t * 1.52;
      const limbsInWhorl = w < 4 ? 4 : 3;
      for (let l = 0; l < limbsInWhorl; l++) {
        const ang = (l / limbsInWhorl) * Math.PI * 2 + w * 0.85;
        const tipX = Math.cos(ang) * limbLen;
        const tipZ = Math.sin(ang) * limbLen;
        const tipY = yBase + 0.55 + t * 0.45;
        const bough = createBranchTubeGeometry(
          [
            new THREE.Vector3(0, yBase, 0),
            new THREE.Vector3(tipX * 0.52, yBase + 0.22, tipZ * 0.52),
            new THREE.Vector3(tipX, tipY, tipZ)
          ],
          0.085 * (1 - t * 0.55),
          0.024,
          5,
          4,
          { furrowAmp: 0.05, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.4, uvScaleV: 3.0, seed: w * 3.1 + l }
        );
        trunkParts.push(prepareForMerge(bough, undefined, true));
        bough.dispose();
        boughAnchors.push({ x: tipX * 0.52, y: yBase + 0.24, z: tipZ * 0.52, r: 0.86 - t * 0.38 });
        boughAnchors.push({ x: tipX * 0.86, y: tipY + 0.14, z: tipZ * 0.86, r: 0.94 - t * 0.42 });
      }
    }
    boughAnchors.push({ x: 0, y: 9.75, z: 0, r: 0.44 });
    boughAnchors.push({ x: 0, y: 8.95, z: 0, r: 0.56 });
    boughAnchors.push({ x: 0, y: 7.55, z: 0, r: 0.72 });

    const trunkGeo = mergeGeometries(trunkParts, false)!;
    trunkParts.forEach((g) => g.dispose());

    const barkMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap,
        vertexColors: true
      }),
      { macroScale: 0.40, mossHeight: 1.4, mossColor: '#355424', dampRoughness: 0.48, dirtTint: '#3a2a1c' }
    );

    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, spots.length);
    trunks.name = 'BotanicalConiferTrunks';
    trunks.castShadow = true;
    trunks.receiveShadow = true;

    const twigsPerTree = 14;
    const twigGeo = createWoodyTwigSprayGeometry(7.3);
    const twigs = new THREE.InstancedMesh(twigGeo, barkMat, spots.length * twigsPerTree);
    twigs.name = 'BotanicalConiferTwigs';
    twigs.castShadow = true;

    const cardsPerTree = 220;
    const leafGeo = this.createCrossedLeafCardGeometry(1.52);
    const { material: needleMat, depthMaterial: needleDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const foliage = new THREE.InstancedMesh(leafGeo, needleMat, spots.length * cardsPerTree);
    foliage.name = 'BotanicalConiferFoliage';
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    foliage.customDepthMaterial = needleDepthMat;

    const rand = mulberry32(6143);
    const treeMat = new THREE.Matrix4();
    const cardMat = new THREE.Matrix4();
    const combinedMat = new THREE.Matrix4();
    const pVec = new THREE.Vector3();
    const qQuat = new THREE.Quaternion();
    const eEuler = new THREE.Euler();
    const sVec = new THREE.Vector3();
    const col = new THREE.Color();

    const innerConifer = new THREE.Color('#102812');
    const midConifer = new THREE.Color('#285426');
    const tipConifer = new THREE.Color('#4d7d34');

    let cardIdx = 0;
    let twigIdx = 0;
    spots.forEach(([x, z, s], i) => {
      const y = getGhibliValleyHeight(x, z) - 0.14;
      // Trunk core only so grass, clover, and woodland wildflowers hug conifer roots with zero circular halo
      this.exclusionCircles.push({ x, z, r: 0.34 * s });
      this.contactAoSpots.push({ x, z, rx: 1.35 * s, rz: 1.35 * s, rotY: 0, strength: 0.56 });

      const leanX = (rand() - 0.5) * 0.14;
      const leanZ = (rand() - 0.5) * 0.14;
      const hStretch = 0.82 + rand() * 0.44;
      eEuler.set(leanX, rand() * Math.PI * 2, leanZ);
      qQuat.setFromEuler(eEuler);
      treeMat.compose(
        new THREE.Vector3(x, y, z),
        qQuat,
        new THREE.Vector3(s * (0.90 + rand() * 0.24), s * hStretch, s * (0.90 + rand() * 0.24))
      );
      trunks.setMatrixAt(i, treeMat);

      for (let t = 0; t < twigsPerTree; t++) {
        const anchor = boughAnchors[t % boughAnchors.length];
        const ang = rand() * Math.PI * 2;
        const rad = anchor.r * (0.25 + 0.55 * rand());
        pVec.set(anchor.x + Math.cos(ang) * rad, anchor.y + (rand() - 0.5) * 0.4, anchor.z + Math.sin(ang) * rad);
        eEuler.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
        qQuat.setFromEuler(eEuler);
        const ts = 0.52 + rand() * 0.38;
        sVec.set(ts, ts, ts);
        cardMat.compose(pVec, qQuat, sVec);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        twigs.setMatrixAt(twigIdx++, combinedMat);
      }

      for (let k = 0; k < cardsPerTree; k++) {
        const anchor = boughAnchors[k % boughAnchors.length];
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const shell = 0.35 + 0.65 * Math.cbrt(rand());
        const rad = anchor.r * shell;
        const lx = anchor.x + rad * Math.sin(phi) * Math.cos(theta);
        const ly = anchor.y + rad * Math.cos(phi) * 0.62;
        const lz = anchor.z + rad * Math.sin(phi) * Math.sin(theta);

        pVec.set(lx, ly, lz);
        eEuler.set((rand() - 0.5) * 1.1, rand() * Math.PI * 2, (rand() - 0.5) * 1.1);
        qQuat.setFromEuler(eEuler);
        const cs = 0.92 + rand() * 0.52;
        sVec.set(cs, cs * 0.88, cs);
        cardMat.compose(pVec, qQuat, sVec);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        foliage.setMatrixAt(cardIdx, combinedMat);

        const hNorm = Math.max(0, Math.min(1, (ly - 1.8) / 8.2));
        const lf = Math.max(0, Math.min(1, shell * 0.45 + hNorm * 0.42 + (rand() - 0.5) * 0.14));
        if (lf < 0.45) {
          col.copy(innerConifer).lerp(midConifer, lf / 0.45);
        } else {
          col.copy(midConifer).lerp(tipConifer, (lf - 0.45) / 0.55);
        }
        foliage.setColorAt(cardIdx, col);
        cardIdx++;
      }
    });

    trunks.instanceMatrix.needsUpdate = true;
    twigs.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;

    this.scene.add(trunks);
    this.scene.add(twigs);
    this.scene.add(foliage);
  }

export function buildFloweringShrubs(this: GhibliValleyScene, pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    const shrubSpecs: Array<{ x: number; z: number; s: number; hasFlowers: boolean }> = [];
    const rand = mulberry32(5521);

    const pushIfClear = (x: number, z: number, s: number, hasFlowers: boolean) => {
      if (this.isExcludedFromFlora(x, z)) return;
      const roadDist = Math.abs(x - getGhibliRoadCenterX(z));
      if (roadDist < 2.65 && z < 97.0) return;
      if (x > -5.5 && x < 10.5 && z > -19.5 && z < -7.5) return;
      const y = getGhibliValleyHeight(x, z);
      if (y < GHIBLI_SEA_LEVEL + 0.75) return;
      shrubSpecs.push({ x, z, s, hasFlowers });
    };

    // 1. Flowering garden shrubs around Headland Lighthouse, Bakery terrace edge, Archway, Pier & Spring Pond
    const gardenClusters: Array<{ cx: number; cz: number; rMin: number; rMax: number; count: number }> = [
      { cx: -62.0, cz: -26.0, rMin: 6.2, rMax: 11.5, count: 22 },
      { cx: 12.8, cz: -10.5, rMin: 6.8, rMax: 11.8, count: 16 },
      { cx: getGhibliRoadCenterX(96), cz: 96.0, rMin: 3.8, rMax: 10.5, count: 18 },
      { cx: 24.5, cz: getCoastlineZ(24.5) + 4.8, rMin: 2.2, rMax: 7.5, count: 12 },
      { cx: getGhibliRillCenterX(27.5), cz: 27.5, rMin: 3.6, rMax: 6.5, count: 14 },
      { cx: -10.2, cz: -5.6, rMin: 2.8, rMax: 5.5, count: 10 },
      { cx: 1.5, cz: 13.8, rMin: 2.9, rMax: 6.2, count: 16 } // Spawn Hillcrest Overlook floral border
    ];
    for (const cl of gardenClusters) {
      for (let i = 0; i < cl.count; i++) {
        const ang = (i / cl.count) * Math.PI * 2 + (rand() - 0.5) * 0.45;
        const rad = cl.rMin + rand() * (cl.rMax - cl.rMin);
        pushIfClear(cl.cx + Math.cos(ang) * rad, cl.cz + Math.sin(ang) * rad, 0.75 + rand() * 0.52, true);
      }
    }

    // 2. Natural Pasture Hedgerows & Outer Hillside Scrub (especially enriching W/SW, E/SE & NW/NE flanks!)
    const hedgerowRuns: Array<[number, number, number, number, number]> = [
      [-54, 18, -88, 36, 14],
      [-76, 48, -118, 64, 15],
      [-95, 12, -134, 24, 14],
      [-42, 68, -78, 86, 14],
      [-40, 26, -66, 52, 12],
      [-62, -6, -92, 8, 12],
      [48, 22, 84, 38, 14],
      [68, 52, 112, 66, 14],
      [40, 32, 68, 56, 12],
      [60, -8, 94, 10, 12],
      [-32, -8, -46, 4, 9],
      [34, 18, 48, 28, 9],
      // Extra W/SW & NE Meadow Shrub Islands + Conifer Understory Shrub Skirts
      [-28, 18, -50, 34, 11],
      [-46, 42, -72, 58, 12],
      [-62, 6, -84, 22, 11],
      [-44, -18, -88, -16, 14],
      [-92, -16, -138, -8, 14],
      [78, -18, 124, -6, 16],
      [88, 2, 128, 22, 14],
      [52, -16, 76, -12, 10]
    ];
    for (const [x1, z1, x2, z2, n] of hedgerowRuns) {
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n - 1);
        const hx = x1 + (x2 - x1) * t + (rand() - 0.5) * 2.2;
        const hz = z1 + (z2 - z1) * t + (rand() - 0.5) * 2.2;
        pushIfClear(hx, hz, 0.85 + rand() * 0.55, i % 3 === 0);
      }
    }

    // 3. Foundation Garden Hedges & Flower Shrubs hugging cottage corners & yard borders
    const cottageHedgeAnchors: Array<[number, number]> = [
      [-10.5, -16.5], [-14.2, -22.5], [18.2, -21.2], [24.5, -2.2],
      [-12.5, 27.0], [18.5, 28.5], [31.5, -12.5], [34.0, 8.5],
      [26.5, 36.0], [-24.5, 38.0], [16.5, 58.0], [-18.5, 72.0],
      [76.0, -15.5], [-91.0, -13.5]
    ];
    for (const [cx, cz] of cottageHedgeAnchors) {
      for (let h = 0; h < 5; h++) {
        const ang = (h / 5) * Math.PI * 2 + 0.5;
        const rad = 2.85 + rand() * 0.85;
        pushIfClear(cx + Math.cos(ang) * rad, cz + Math.sin(ang) * rad, 0.62 + rand() * 0.34, h % 2 === 0);
      }
    }

    if (shrubSpecs.length === 0) return;

    const twigGeo = createWoodyTwigSprayGeometry(4.2);
    const twigMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap
      }),
      { macroScale: 0.45, mossHeight: 1.5, mossColor: '#3a5926', dampRoughness: 0.5, dirtTint: '#3e2d1e' }
    );
    const twigsPerShrub = 4;
    const twigInst = new THREE.InstancedMesh(twigGeo, twigMat, shrubSpecs.length * twigsPerShrub);
    twigInst.name = 'BotanicalShrubTwigs';
    twigInst.castShadow = true;

    const leafGeo = this.createCrossedLeafCardGeometry(0.46);
    const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const leavesPerShrub = 22;
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, shrubSpecs.length * leavesPerShrub);
    leafInst.name = 'BotanicalShrubLeaves';
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;
    leafInst.customDepthMaterial = leafDepthMat;

    // Delicate 4-petal crossed botanical blossom clusters (NO smooth clay spheres!)
    const blossomGeoParts: THREE.BufferGeometry[] = [];
    for (let p = 0; p < 4; p++) {
      const pAng = (p / 4) * Math.PI * 2;
      const petal = new THREE.PlaneGeometry(0.11, 0.14);
      petal.translate(0, 0.06, 0);
      petal.rotateX(0.75);
      petal.rotateY(pAng);
      blossomGeoParts.push(prepareForMerge(petal));
      petal.dispose();
    }
    const blossomGeo = mergeGeometries(blossomGeoParts, false)!;
    blossomGeoParts.forEach((g) => g.dispose());
    const blossomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      side: THREE.DoubleSide
    });
    const floweringShrubs = shrubSpecs.filter((sh) => sh.hasFlowers);
    const blossomsPerShrub = 18;
    const blossomInst = new THREE.InstancedMesh(
      blossomGeo,
      blossomMat,
      Math.max(1, floweringShrubs.length * blossomsPerShrub)
    );
    blossomInst.name = 'BotanicalShrubBlossoms';
    blossomInst.receiveShadow = true;

    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    const innerLeaf = new THREE.Color('#142e12');
    const outerLeaf = new THREE.Color('#42742c');
    const blossomPalette = ['#6e8ac4', '#8695c6', '#c96f88', '#ede4d2', '#d9967a'];

    let tIdx = 0;
    let lIdx = 0;
    let bIdx = 0;

    shrubSpecs.forEach((sh, i) => {
      const sy = getGhibliValleyHeight(sh.x, sh.z) - 0.06;
      // Keep shrub exclusion minimal so grass weaves organically into the bush skirt
      this.exclusionCircles.push({ x: sh.x, z: sh.z, r: 0.24 * sh.s });
      this.contactAoSpots.push({ x: sh.x, z: sh.z, rx: 0.85 * sh.s, rz: 0.85 * sh.s, rotY: 0, strength: 0.50 });

      for (let t = 0; t < twigsPerShrub; t++) {
        const ang = (t / twigsPerShrub) * Math.PI * 2 + rand() * 0.8;
        const r = (0.12 + rand() * 0.24) * sh.s;
        pos.set(sh.x + Math.cos(ang) * r, sy + 0.18 * sh.s, sh.z + Math.sin(ang) * r);
        eul.set((rand() - 0.5) * 0.65, ang, (rand() - 0.5) * 0.65);
        quat.setFromEuler(eul);
        const ts = (0.55 + rand() * 0.35) * sh.s;
        scl.set(ts, ts * 0.8, ts);
        m4.compose(pos, quat, scl);
        twigInst.setMatrixAt(tIdx++, m4);
      }

      for (let k = 0; k < leavesPerShrub; k++) {
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(rand()); // upper hemisphere
        const r = (0.18 + 0.58 * Math.cbrt(rand())) * sh.s;
        const lx = Math.sin(phi) * Math.cos(theta) * r;
        const ly = Math.cos(phi) * r * 0.72 + 0.22 * sh.s;
        const lz = Math.sin(phi) * Math.sin(theta) * r;
        pos.set(sh.x + lx, sy + ly, sh.z + lz);
        eul.set((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2);
        quat.setFromEuler(eul);
        const ls = (0.68 + rand() * 0.45) * sh.s;
        scl.set(ls, ls, ls);
        m4.compose(pos, quat, scl);
        leafInst.setMatrixAt(lIdx, m4);

        const aoRatio = Math.min(1, (r / Math.max(0.1, sh.s)) * 0.65 + (ly / Math.max(0.1, sh.s)) * 0.45);
        col.copy(innerLeaf).lerp(outerLeaf, aoRatio);
        leafInst.setColorAt(lIdx, col);
        lIdx++;
      }

      if (sh.hasFlowers) {
        const baseColor = blossomPalette[i % blossomPalette.length];
        for (let b = 0; b < blossomsPerShrub; b++) {
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(0.15 + 0.85 * rand());
          const r = (0.38 + 0.38 * rand()) * sh.s;
          pos.set(
            sh.x + Math.sin(phi) * Math.cos(theta) * r,
            sy + Math.cos(phi) * r * 0.72 + 0.26 * sh.s,
            sh.z + Math.sin(phi) * Math.sin(theta) * r
          );
          eul.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
          quat.setFromEuler(eul);
          const bs = (0.78 + rand() * 0.52) * sh.s;
          scl.set(bs, bs, bs);
          m4.compose(pos, quat, scl);
          blossomInst.setMatrixAt(bIdx, m4);
          const shade = 0.82 + rand() * 0.24;
          col.set(baseColor).multiplyScalar(shade);
          blossomInst.setColorAt(bIdx, col);
          bIdx++;
        }
      }
    });

    twigInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    blossomInst.count = bIdx;
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;

    this.scene.add(twigInst);
    this.scene.add(leafInst);
    if (bIdx > 0) this.scene.add(blossomInst);
  }

export function createWisteriaBlossomAtlasTexture(this: GhibliValleyScene, renderer?: THREE.WebGLRenderer): THREE.Texture {
    const size = 256;
    const data = new Uint8Array(size * size * 4);

    // 14 overlapping soft organic flowerets forming a natural tapered botanical raceme cluster
    const florets: Array<{ cx: number; cy: number; rx: number; ry: number; rot: number; shade: number }> = [
      { cx: 0.50, cy: 0.14, rx: 0.18, ry: 0.14, rot: 0.0, shade: 0.90 },
      { cx: 0.36, cy: 0.22, rx: 0.17, ry: 0.13, rot: -0.35, shade: 0.86 },
      { cx: 0.64, cy: 0.22, rx: 0.17, ry: 0.13, rot: 0.35, shade: 0.94 },
      { cx: 0.50, cy: 0.31, rx: 0.19, ry: 0.14, rot: 0.1, shade: 1.00 },
      { cx: 0.33, cy: 0.38, rx: 0.16, ry: 0.13, rot: -0.42, shade: 0.88 },
      { cx: 0.67, cy: 0.38, rx: 0.16, ry: 0.13, rot: 0.42, shade: 0.96 },
      { cx: 0.48, cy: 0.48, rx: 0.17, ry: 0.14, rot: -0.15, shade: 0.98 },
      { cx: 0.38, cy: 0.56, rx: 0.14, ry: 0.12, rot: -0.28, shade: 0.92 },
      { cx: 0.62, cy: 0.56, rx: 0.14, ry: 0.12, rot: 0.28, shade: 0.98 },
      { cx: 0.50, cy: 0.65, rx: 0.15, ry: 0.13, rot: 0.08, shade: 1.02 },
      { cx: 0.42, cy: 0.74, rx: 0.12, ry: 0.11, rot: -0.22, shade: 0.96 },
      { cx: 0.58, cy: 0.74, rx: 0.12, ry: 0.11, rot: 0.22, shade: 1.04 },
      { cx: 0.50, cy: 0.83, rx: 0.11, ry: 0.11, rot: 0.0, shade: 1.05 },
      { cx: 0.50, cy: 0.91, rx: 0.08, ry: 0.08, rot: 0.0, shade: 1.08 }
    ];

    for (let y = 0; y < size; y++) {
      const v = 1.0 - y / (size - 1); // v=1 at top stem, v=0 at hanging tip
      for (let x = 0; x < size; x++) {
        const u = x / (size - 1);
        let bestAlpha = 0.0;
        let bestShade = 0.95;
        let petalCore = 0.0;

        for (let f = 0; f < florets.length; f++) {
          const fl = florets[f];
          const dx = u - fl.cx;
          const dy = (1.0 - v) - fl.cy;
          const cr = Math.cos(fl.rot);
          const sr = Math.sin(fl.rot);
          const lx = (dx * cr + dy * sr) / fl.rx;
          const ly = (-dx * sr + dy * cr) / fl.ry;
          const ang = Math.atan2(ly, lx);
          // 5-lobed organic petal ruffle around each floret
          const lobe = 1.0 + 0.16 * Math.cos(ang * 5.0 + f * 1.1) + 0.06 * Math.sin(ang * 3.0);
          const dist = Math.hypot(lx, ly) / lobe;
          if (dist < 1.0) {
            const a = 1.0 - Math.pow(Math.max(0, (dist - 0.62) / 0.38), 1.6);
            if (a > bestAlpha) {
              bestAlpha = a;
              bestShade = fl.shade * (0.86 + 0.18 * (1.0 - dist));
              petalCore = Math.max(0, 1.0 - dist * 1.45);
            }
          }
        }

        const idx = (y * size + x) * 4;
        const vein = 0.94 + 0.06 * Math.sin((u * 42.0 + v * 28.0));
        const val = Math.min(255, Math.round((234 + petalCore * 21) * bestShade * vein));
        data[idx] = val;
        data[idx + 1] = Math.min(255, Math.round((224 + petalCore * 26) * bestShade * vein));
        data[idx + 2] = Math.min(255, Math.round((242 + petalCore * 13) * bestShade * vein));
        data[idx + 3] = clampByte(bestAlpha * 255);
      }
    }

    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    this.initTex(renderer, tex);
    this.extraTextures.push(tex);
    return tex;
  }
