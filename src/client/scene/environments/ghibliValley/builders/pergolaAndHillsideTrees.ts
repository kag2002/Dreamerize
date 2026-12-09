import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  getGhibliRoadCenterX,
  getGhibliValleyHeight
} from '../../../shaders/ghibliValleyShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  createBranchTubeGeometry,
  createSculptedGraniteBoulderGeometry,
  createWoodyTwigSprayGeometry,
  GhibliValleyScene,
  mulberry32,
  PbrSceneAssets,
  prepareForMerge,
  scaleGeometryUvs
} from '../GhibliValleyScene';

export function createBlossomCardMaterial(this: GhibliValleyScene, blossomAtlas: THREE.Texture, sunDir: THREE.Vector3, windSpeed: number): { material: THREE.MeshStandardMaterial; depthMaterial: THREE.MeshDepthMaterial } {
    const windUniform = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: windSpeed }
    };
    this.foliageWindUniforms.push(windUniform);

    const material = new THREE.MeshStandardMaterial({
      map: blossomAtlas,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.62,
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
          varying vec3 vBlossomWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float drapeMask = clamp(1.0 - uv.y, 0.0, 1.0);
          #ifdef USE_INSTANCING
            vec3 bOrigin = vec3(instanceMatrix[3].xyz);
          #else
            vec3 bOrigin = vec3(0.0);
          #endif
          float bPhase = bOrigin.x * 1.15 + bOrigin.z * 0.95 + bOrigin.y * 0.6;
          float bSway = sin(uTime * (0.8 + uWindSpeed * 0.35) + bPhase) * 0.022
                      + cos(uTime * (1.4 + uWindSpeed * 0.4) + bPhase * 1.7) * 0.010;
          transformed.x += bSway * drapeMask;
          transformed.z += bSway * 0.55 * drapeMask;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          #ifdef USE_INSTANCING
            vBlossomWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vBlossomWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uSunDirection;
          varying vec3 vBlossomWorldPos;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 bViewDir = normalize(cameraPosition - vBlossomWorldPos);
          vec3 bSunDir = normalize(uSunDirection);
          float bBacklit = pow(clamp(dot(bViewDir, -bSunDir), 0.0, 1.0), 1.9);
          float bDiffuse = clamp(dot(normal, bSunDir) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * (bBacklit * 0.68 + bDiffuse * 0.24) * vec3(1.18, 1.04, 0.94);
          #include <opaque_fragment>`
        );
    };
    material.customProgramCacheKey = () => 'ghibli-wisteria-blossom-sss-v1';

    const depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: blossomAtlas,
      alphaTest: 0.36,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(depthMaterial);

    return { material, depthMaterial };
  }

export function buildSpawnOverlookAndPergola(this: GhibliValleyScene, pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    const archZ = 11.4;
    const archCx = getGhibliRoadCenterX(archZ); // ~4.0
    const baseY = getGhibliValleyHeight(archCx, archZ);
    const halfSpan = 3.05; // Wide open vista so Windmill Tower & Hero Tree frame heroically inside/beside the arch
    const leftPostX = archCx - halfSpan;
    const rightPostX = archCx + halfSpan;

    // Overlook bench tucked cleanly to the west outside the bottom-left edge of spawn framing (no clipped corner block)
    const benchX = -1.85;
    const benchZ = 12.6;
    const benchRot = 0.36;
    this.exclusionCircles.push({ x: benchX, z: benchZ, r: 1.55 });
    this.exclusionCircles.push({ x: leftPostX, z: archZ, r: 0.52 });
    this.exclusionCircles.push({ x: rightPostX, z: archZ, r: 0.52 });

    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.92
      }),
      { macroScale: 0.35, mossHeight: baseY + 0.6, mossColor: '#3d5b28', dampRoughness: 0.44, dirtTint: '#3d2c1e' }
    );
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.92
      }),
      { macroScale: 0.3, mossHeight: baseY + 0.75, mossColor: '#3e6228', dampRoughness: 0.36, dirtTint: '#483e30' }
    );
    const lanternIronMat = new THREE.MeshStandardMaterial({ color: '#242b33', roughness: 0.44, metalness: 0.62 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe59e') });
    this.extraMaterials.push(lanternIronMat, lanternGlowMat);

    const woodParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];
    const pushBox = (
      arr: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (arr === stoneParts) scaleGeometryUvs(g, Math.max(0.35, Math.max(w, d) * 0.4), Math.max(0.25, h * 0.4));
      if (arr === woodParts) scaleGeometryUvs(g, Math.max(0.45, Math.max(w, d) * 0.65), Math.max(0.45, h * 0.65));
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(prepareForMerge(g));
      g.dispose();
    };

    // 1. Tall Double-Post Cedar Archway Pillars at z = 10.68 & 12.12 (high crown keeps windmill unobstructed!)
    const beamY = baseY + 3.85;
    const archRise = 0.68;
    const archDepthZs = [archZ - 0.72, archZ + 0.72];
    for (const px of [leftPostX, rightPostX]) {
      for (const pz of archDepthZs) {
        const py = getGhibliValleyHeight(px, pz);
        const h = beamY - py + 0.16;
        pushBox(stoneParts, 0.48, 0.40, 0.48, px, py + 0.12, pz);
        pushBox(woodParts, 0.20, h, 0.20, px, py + h * 0.5, pz);
        this.contactAoSpots.push({ x: px, z: pz, rx: 0.48, rz: 0.48, rotY: 0, strength: 0.58 });
      }
      // Side longitudinal lintels, lattice trellis slats & diagonal corner knee braces
      pushBox(woodParts, 0.16, 0.20, 2.35, px, beamY, archZ);
      pushBox(woodParts, 0.08, 0.08, 1.44, px, beamY - 0.85, archZ);
      pushBox(woodParts, 0.08, 0.08, 1.44, px, beamY - 1.65, archZ);
      const sideSign = px < archCx ? 1 : -1;
      for (const pz of archDepthZs) {
        pushBox(woodParts, 0.13, 1.08, 0.13, px + sideSign * 0.42, beamY - 0.24, pz, 0, 0, sideSign * -0.78);
      }
      // Warm hanging timber-bracket lantern on the inner shoulder of each archway pillar
      const lanX = px + sideSign * 0.34;
      const lanY = beamY - 0.62;
      pushBox(ironParts, 0.42, 0.04, 0.04, px + sideSign * 0.21, lanY + 0.28, archZ);
      pushBox(ironParts, 0.03, 0.16, 0.03, lanX, lanY + 0.18, archZ);
      pushBox(ironParts, 0.22, 0.05, 0.22, lanX, lanY + 0.09, archZ);
      pushBox(glowParts, 0.16, 0.20, 0.16, lanX, lanY - 0.03, archZ);
      pushBox(ironParts, 0.20, 0.04, 0.20, lanX, lanY - 0.14, archZ);
    }

    // Sculpted Curved Laminated Wooden Arch Rib + Overhead Pergola Purlins (zero horizontal tie-bar obstructing vista!)
    const archSegs = 14;
    for (let s = 0; s < archSegs; s++) {
      const t0 = s / archSegs;
      const t1 = (s + 1) / archSegs;
      const tm = (t0 + t1) * 0.5;
      const x0 = leftPostX + t0 * halfSpan * 2;
      const x1 = leftPostX + t1 * halfSpan * 2;
      const y0 = beamY + Math.sin(t0 * Math.PI) * archRise;
      const y1 = beamY + Math.sin(t1 * Math.PI) * archRise;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.05;
      const slope = Math.atan2(y1 - y0, x1 - x0);
      for (const pz of archDepthZs) {
        pushBox(woodParts, segLen, 0.18, 0.16, (x0 + x1) * 0.5, (y0 + y1) * 0.5, pz, 0, 0, slope);
      }
      // Curved lattice purlin cross-slats spanning front-to-back across the arch crown
      const xm = (x0 + x1) * 0.5;
      const ym = beamY + Math.sin(tm * Math.PI) * archRise + 0.14;
      pushBox(woodParts, 0.10, 0.11, 2.35, xm, ym, archZ);
    }

    // 2. Properly Aligned Rustic Cedar Bench seated on a Flat Flagstone Pad (zero crooked block, zero grass clipping!)
    const by = getGhibliValleyHeight(benchX, benchZ);
    const benchMat = new THREE.Matrix4().compose(
      new THREE.Vector3(benchX, by, benchZ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, benchRot, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const pushBenchBox = (
      arr: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      lx: number,
      ly: number,
      lz: number
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (arr === stoneParts) scaleGeometryUvs(g, Math.max(0.35, Math.max(w, d) * 0.4), Math.max(0.25, h * 0.4));
      if (arr === woodParts) scaleGeometryUvs(g, Math.max(0.45, Math.max(w, d) * 0.65), Math.max(0.45, h * 0.65));
      g.translate(lx, ly, lz);
      arr.push(prepareForMerge(g, benchMat));
      g.dispose();
    };
    pushBenchBox(stoneParts, 1.15, 0.14, 2.15, 0.04, 0.02, 0);
    // 3 slatted seat planks + 2 backrest planks + 2 symmetrical A-frame leg trestles + rear uprights
    pushBenchBox(woodParts, 0.15, 0.06, 1.62, -0.14, 0.46, 0);
    pushBenchBox(woodParts, 0.15, 0.06, 1.62, 0.03, 0.46, 0);
    pushBenchBox(woodParts, 0.15, 0.06, 1.62, 0.20, 0.46, 0);
    pushBenchBox(woodParts, 0.06, 0.16, 1.62, -0.22, 0.68, 0);
    pushBenchBox(woodParts, 0.06, 0.16, 1.62, -0.22, 0.88, 0);
    for (const lz of [-0.62, 0.62]) {
      pushBenchBox(woodParts, 0.46, 0.40, 0.09, 0.02, 0.24, lz);
      pushBenchBox(woodParts, 0.08, 0.56, 0.09, -0.22, 0.72, lz);
    }
    this.contactAoSpots.push({ x: benchX, z: benchZ, rx: 0.75, rz: 1.25, rotY: benchRot, strength: 0.56 });

    const group = new THREE.Group();
    group.name = 'SpawnHillcrestOverlookPergola';

    const mWood = mergeGeometries(woodParts, false);
    woodParts.forEach((g) => g.dispose());
    if (mWood) {
      const mesh = new THREE.Mesh(mWood, woodMat);
      mesh.name = 'SpawnPergolaTimber';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const mStone = mergeGeometries(stoneParts, false);
    stoneParts.forEach((g) => g.dispose());
    if (mStone) {
      const mesh = new THREE.Mesh(mStone, stoneMat);
      mesh.name = 'SpawnOverlookStoneWalls';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const mIron = mergeGeometries(ironParts, false);
    ironParts.forEach((g) => g.dispose());
    if (mIron) {
      const mesh = new THREE.Mesh(mIron, lanternIronMat);
      mesh.name = 'SpawnPergolaLanternIron';
      mesh.castShadow = true;
      group.add(mesh);
    }

    const mGlow = mergeGeometries(glowParts, false);
    glowParts.forEach((g) => g.dispose());
    if (mGlow) {
      const mesh = new THREE.Mesh(mGlow, lanternGlowMat);
      mesh.name = 'SpawnPergolaLanternGlow';
      group.add(mesh);
    }

    const archPointLight = new THREE.PointLight('#ffb85c', 1.85, 11.0, 1.6);
    archPointLight.position.set(archCx, beamY - 0.5, archZ);
    group.add(archPointLight);

    // 3. Climbing Botanical Vines + Soft Alpha-Textured Layered Wisteria Drapes & Rose Clusters with SSS
    const vineGeo = this.createCrossedLeafCardGeometry(0.42);
    const { material: vineMat, depthMaterial: vineDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const vineCount = 156;
    const vineInst = new THREE.InstancedMesh(vineGeo, vineMat, vineCount);
    vineInst.name = 'SpawnPergolaClimbingVines';
    vineInst.castShadow = true;
    vineInst.customDepthMaterial = vineDepthMat;

    const vRand = mulberry32(7319);
    const vm = new THREE.Matrix4();
    const vp = new THREE.Vector3();
    const vq = new THREE.Quaternion();
    const ve = new THREE.Euler();
    const vs = new THREE.Vector3();
    const vCol = new THREE.Color();

    // Soft alpha-textured intersecting botanical raceme cards (replaces blocky faceted cones!)
    const racemeGeo = this.createCrossedLeafCardGeometry(0.42);
    const blossomAtlas = this.createWisteriaBlossomAtlasTexture(this.boundRenderer ?? undefined);
    const { material: blossomMat, depthMaterial: blossomDepthMat } = this.createBlossomCardMaterial(
      blossomAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );
    const blossomCount = 240;
    const blossomInst = new THREE.InstancedMesh(racemeGeo, blossomMat, blossomCount);
    blossomInst.name = 'SpawnArchwayRosesAndWisteria';
    blossomInst.castShadow = true;
    blossomInst.receiveShadow = true;
    blossomInst.customDepthMaterial = blossomDepthMat;

    for (let i = 0; i < vineCount; i++) {
      if (i < 88) {
        // Lush foliage weaving across the curved overhead arch crown
        const t = i / 87;
        const px = leftPostX - 0.3 + t * (halfSpan * 2 + 0.6);
        const archLift = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * archRise;
        const pz = archZ + (vRand() - 0.5) * 1.75;
        vp.set(px + (vRand() - 0.5) * 0.25, beamY + archLift + 0.06 + (vRand() - 0.5) * 0.28, pz);
      } else {
        // Climbing vines spiraling up both left & right archway pillars
        const sidePostX = i % 2 === 0 ? leftPostX : rightPostX;
        const pz = archZ + (i % 4 < 2 ? -0.72 : 0.72);
        const py = getGhibliValleyHeight(sidePostX, pz);
        vp.set(
          sidePostX + (vRand() - 0.5) * 0.34,
          py + 0.45 + vRand() * (beamY - py - 0.2),
          pz + (vRand() - 0.5) * 0.34
        );
      }
      ve.set((vRand() - 0.5) * 1.1, vRand() * Math.PI * 2, (vRand() - 0.5) * 1.1);
      vq.setFromEuler(ve);
      const s = 0.68 + vRand() * 0.52;
      vs.set(s, s, s);
      vm.compose(vp, vq, vs);
      vineInst.setMatrixAt(i, vm);
      vCol.set(i % 3 === 0 ? '#2b5820' : i % 3 === 1 ? '#3e722a' : '#5e8f38');
      vineInst.setColorAt(i, vCol);
    }
    vineInst.instanceMatrix.needsUpdate = true;
    if (vineInst.instanceColor) vineInst.instanceColor.needsUpdate = true;
    group.add(vineInst);

    const rosePalette = ['#e87492', '#f2a4b8', '#d64e6e', '#f7d0dc'];
    const wisteriaPalette = ['#9a7cd6', '#b69ce6', '#8567c7', '#ccb9f2'];
    let bIdx = 0;
    for (let i = 0; i < 116 && bIdx < blossomCount; i++) {
      // Soft climbing rose clusters along posts & upper arch shoulders
      const onArch = i < 62;
      if (onArch) {
        const t = i / 61;
        const px = leftPostX + t * halfSpan * 2;
        const archLift = Math.sin(t * Math.PI) * archRise;
        vp.set(
          px + (vRand() - 0.5) * 0.28,
          beamY + archLift + (vRand() - 0.5) * 0.34,
          archZ + (vRand() - 0.5) * 1.55
        );
      } else {
        const sidePostX = i % 2 === 0 ? leftPostX : rightPostX;
        const pz = archZ + (i % 4 < 2 ? -0.72 : 0.72);
        const py = getGhibliValleyHeight(sidePostX, pz);
        vp.set(
          sidePostX + (vRand() - 0.5) * 0.36,
          py + 0.55 + vRand() * (beamY - py - 0.15),
          pz + (vRand() - 0.5) * 0.36
        );
      }
      ve.set((vRand() - 0.5) * 0.9, vRand() * Math.PI * 2, (vRand() - 0.5) * 0.9);
      vq.setFromEuler(ve);
      const bs = 0.72 + vRand() * 0.45;
      vs.set(bs, bs * 0.85, bs);
      vm.compose(vp, vq, vs);
      blossomInst.setMatrixAt(bIdx, vm);
      blossomInst.setColorAt(bIdx, vCol.set(rosePalette[i % rosePalette.length]));
      bIdx++;
    }
    // Soft alpha-textured pendulous wisteria petal-cluster racemes draping gracefully along the raised arch
    for (let r = 0; r < 34 && bIdx < blossomCount; r++) {
      const t = 0.05 + (r / 33) * 0.90;
      const rx = leftPostX + t * halfSpan * 2 + (vRand() - 0.5) * 0.22;
      const archLift = Math.sin(t * Math.PI) * archRise;
      const rz = archZ + (r % 2 === 0 ? 0.66 : -0.66) + (vRand() - 0.5) * 0.32;
      const layers = 2 + (r % 2);
      for (let c = 0; c < layers && bIdx < blossomCount; c++) {
        vp.set(
          rx + (vRand() - 0.5) * 0.08,
          beamY + archLift - 0.18 - c * 0.24,
          rz + (vRand() - 0.5) * 0.08
        );
        ve.set((vRand() - 0.5) * 0.24, vRand() * Math.PI * 2, (vRand() - 0.5) * 0.24);
        vq.setFromEuler(ve);
        const ws = (0.95 - c * 0.18) * (0.85 + vRand() * 0.30);
        vs.set(ws * 0.85, ws * 1.45, ws * 0.85);
        vm.compose(vp, vq, vs);
        blossomInst.setMatrixAt(bIdx, vm);
        blossomInst.setColorAt(bIdx, vCol.set(wisteriaPalette[(r + c) % wisteriaPalette.length]));
        bIdx++;
      }
    }
    blossomInst.count = bIdx;
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
    group.add(blossomInst);

    this.scene.add(group);
  }

export function buildHillsideTrees(this: GhibliValleyScene, pbr: PbrSceneAssets, sunDir: THREE.Vector3, _windDir2D: THREE.Vector2): void {
    const rawSpots: Array<[number, number, number]> = [
      [-26, -18, 1.15],
      [-28, -4, 1.05],
      [-25, 10, 1.2],
      [-28, 24, 1.1],
      [-22, 34, 1.0],
      [-6, 36, 0.95],
      [22, 32, 1.15],
      [27, 16, 1.2],
      [25, -4, 1.05],
      [26, -16, 1.15],
      [31, -24, 0.95],
      [-24, -25, 0.95],
      [34, 4, 1.25],
      [-34, 2, 1.2],
      [36, -12, 1.1],
      [-36, 18, 1.15],
      [20, 18, 0.95],
      [-18, 18, 1.0],
      [8, 42, 1.25],
      [-16, 44, 1.15],
      [24, 52, 1.3],
      [-28, 54, 1.25],
      [2, 58, 1.35],
      [-10, 62, 1.2],
      [36, 46, 1.2],
      // Additional grove framing the Western Headland Lighthouse & Eastern/Upper Village
      [-48, -14, 1.15],
      [-52, 6, 1.22],
      [-44, 26, 1.15],
      [44, -20, 1.18],
      [46, 14, 1.25],
      [42, 32, 1.20],
      // Extended Doubled Hillside & Coastal Bay Trees (R = 55..122m)
      [-74, -8, 1.20],
      [-80, 14, 1.26],
      [-72, 38, 1.22],
      [-58, 58, 1.30],
      [-34, 76, 1.24],
      [-8, 86, 1.28],
      [22, 82, 1.25],
      [48, 68, 1.32],
      [66, 44, 1.24],
      [76, 18, 1.20],
      [66, -10, 1.18],
      [94, -4, 1.22],
      [98, 22, 1.28],
      [88, 48, 1.25],
      [64, 76, 1.32],
      [34, 96, 1.30],
      [0, 104, 1.35],
      [-36, 98, 1.26],
      [-68, 82, 1.28],
      [-92, 54, 1.24],
      [-104, 26, 1.22],
      [-108, -2, 1.16],
      [112, 10, 1.20],
      [106, 40, 1.26],
      [-114, 40, 1.20],
      // Upper hillside woodland groves (z = 66..126m) & coastal headland flanks for rich top-down canopy hierarchy
      [-86, 72, 1.28],
      [-52, 92, 1.32],
      [-22, 108, 1.30],
      [14, 114, 1.34],
      [48, 104, 1.28],
      [78, 86, 1.30],
      [104, 66, 1.26],
      [-108, 64, 1.24],
      [-74, 106, 1.32],
      [-40, 118, 1.35],
      [-6, 124, 1.38],
      [32, 120, 1.34],
      [66, 110, 1.32],
      [94, 92, 1.28],
      [122, 30, 1.24],
      [126, 54, 1.26],
      [-124, 22, 1.22],
      [-126, 48, 1.26],
      [-94, -14, 1.18],
      [-118, -12, 1.16],
      [84, -12, 1.18],
      [118, -10, 1.20],
      [-14, 96, 1.25],
      [14, 98, 1.26],
      [-64, 44, 1.22],
      [62, 28, 1.20],
      [-48, 72, 1.26],
      [42, 82, 1.28],
      [-24, 86, 1.24],
      [26, 66, 1.22],
      [-82, 26, 1.20],
      [86, 32, 1.22],
      // Orchard & Woodland Groves across the barren W/SW, E/SE & NW/NE hillside flanks
      [-68, 12, 1.05], [-74, 20, 1.02], [-66, 26, 1.08], [-92, 18, 1.15],
      [-104, 12, 1.18], [-116, 36, 1.24], [-132, 32, 1.28], [-142, 54, 1.30],
      [-128, 78, 1.32], [-108, 88, 1.26], [-94, 68, 1.24], [-78, 58, 1.18],
      [-146, 14, 1.22], [-152, 42, 1.26], [-138, 96, 1.30], [-112, 112, 1.32],
      // W/SW & E/SE Orchard rows
      [-56, 24, 0.96], [-62, 24, 0.94], [-56, 32, 0.98], [-62, 32, 0.95], [-56, 40, 1.00],
      [-46, 46, 0.96], [-52, 48, 0.98], [-44, 72, 1.10], [-60, 70, 1.12],
      [54, 14, 0.98], [60, 14, 0.95], [54, 24, 1.00], [60, 24, 0.96], [54, 34, 1.02],
      [68, 28, 1.04], [74, 34, 1.06], [82, 56, 1.16], [52, 74, 1.15],
      // NW & NE coastal edge groves
      [-76, -18, 1.08], [-86, -10, 1.12], [-96, -2, 1.14],
      [72, 8, 1.04], [78, 20, 1.06], [96, 14, 1.14], [116, 28, 1.22],
      [134, 42, 1.26], [142, 68, 1.30], [118, 86, 1.28], [132, 98, 1.32],
      [88, -6, 1.10], [102, -14, 1.12], [110, 4, 1.14],
      // Dense outer woodland framing groves (W/SW & E/SE) replacing mid-meadow scatter
      [-64, 14, 1.24], [-68, 19, 0.92], [-73, 15, 1.18], [-84, 34, 1.32], [-88, 39, 0.95],
      [-78, 48, 1.26], [-83, 52, 0.88], [-66, 62, 1.30], [-71, 66, 0.96],
      [62, 18, 1.24], [67, 23, 0.92], [72, 17, 1.18], [76, 38, 1.30], [81, 42, 0.94],
      [68, 56, 1.26], [73, 60, 0.90], [58, 72, 1.32], [63, 76, 0.96]
    ];
    // Keep open sunlit wildflower meadows clear in mid-slope while framing with dense groves
    const spots = rawSpots.filter(([sx, sz]) => {
      const inWestMeadow = sx > -54 && sx < -14 && sz > 14 && sz < 66;
      const inEastMeadow = sx > 14 && sx < 54 && sz > 14 && sz < 66;
      return !inWestMeadow && !inEastMeadow;
    });

    // Sculpted gnarled multi-limb skeletal trunk with root buttresses & interior forked branches (shared geometry)
    const trunkParts: THREE.BufferGeometry[] = [];
    const mainTrunk = createBranchTubeGeometry(
      [
        new THREE.Vector3(0, -0.25, 0),
        new THREE.Vector3(-0.08, 0.95, 0.05),
        new THREE.Vector3(0.06, 2.05, -0.04),
        new THREE.Vector3(0.0, 2.95, 0.0)
      ],
      0.38,
      0.16,
      8,
      7,
      { furrowAmp: 0.09, buttressFluting: 0.28, mossHeightRatio: 0.55, rootAoRatio: 0.25, uvScaleU: 0.45, uvScaleV: 5.5, seed: 2.1 }
    );
    trunkParts.push(prepareForMerge(mainTrunk, undefined, true));
    mainTrunk.dispose();

    // 4 flared root buttresses gripping the hillside
    for (let r = 0; r < 4; r++) {
      const rAng = (r / 4) * Math.PI * 2 + 0.4;
      const rca = Math.cos(rAng);
      const rsa = Math.sin(rAng);
      const rootGeo = createBranchTubeGeometry(
        [
          new THREE.Vector3(rca * 0.16, 0.55, rsa * 0.16),
          new THREE.Vector3(rca * 0.48, 0.14, rsa * 0.48),
          new THREE.Vector3(rca * 0.85, -0.22, rsa * 0.85)
        ],
        0.16,
        0.05,
        6,
        4,
        { furrowAmp: 0.07, mossHeightRatio: 0.85, rootAoRatio: 0.12, uvScaleU: 0.42, uvScaleV: 3.8, seed: 7.5 + r }
      );
      trunkParts.push(prepareForMerge(rootGeo, undefined, true));
      rootGeo.dispose();
    }

    const boughTips: Array<[number, number, number]> = [
      [-1.32, 3.92, 0.52],
      [1.36, 3.88, -0.48],
      [0.38, 4.05, 1.32],
      [-0.44, 3.98, -1.28],
      [0.06, 4.78, 0.06]
    ];
    boughTips.forEach(([bx, by, bz], idx) => {
      const branch = createBranchTubeGeometry(
        [
          new THREE.Vector3(0, 2.1, 0),
          new THREE.Vector3(bx * 0.52, 3.05, bz * 0.52),
          new THREE.Vector3(bx, by, bz)
        ],
        0.15,
        0.05,
        6,
        5,
        { furrowAmp: 0.07, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.48, uvScaleV: 4.0, seed: 4.5 + idx }
      );
      trunkParts.push(prepareForMerge(branch, undefined, true));
      branch.dispose();

      // Secondary interior forked branchlet off each bough tip
      const forkX = bx * 1.24 + (idx % 2 === 0 ? 0.36 : -0.36);
      const forkZ = bz * 1.24 + (idx % 2 === 0 ? -0.32 : 0.32);
      const forkY = by + 0.42;
      const fork = createBranchTubeGeometry(
        [
          new THREE.Vector3(bx * 0.72, (by + 2.9) * 0.52, bz * 0.72),
          new THREE.Vector3(forkX, forkY, forkZ)
        ],
        0.075,
        0.025,
        5,
        3,
        { furrowAmp: 0.05, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 0.45, uvScaleV: 3.5, seed: 9.1 + idx }
      );
      trunkParts.push(prepareForMerge(fork, undefined, true));
      fork.dispose();
    });

    const trunkGeo = mergeGeometries(trunkParts, false)!;
    trunkParts.forEach((g) => g.dispose());

    const trunkMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.oakBark.map,
        normalMap: pbr.oakBark.normalMap,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughnessMap: pbr.oakBark.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.oakBark.aoMap,
        vertexColors: true
      }),
      {
        macroScale: 0.38,
        mossHeight: 1.5,
        mossColor: '#3a5926',
        dampRoughness: 0.48,
        dirtTint: '#3e2d1e'
      }
    );

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    trunks.name = 'HillsideTreeTrunks';
    trunks.castShadow = true;
    trunks.receiveShadow = true;

    // Fine interior woody twigs (InstancedMesh) peeking inside the airy broadleaf sub-crowns
    const twigsPerTree = 16;
    const twigGeo = createWoodyTwigSprayGeometry(5.1);
    const twigs = new THREE.InstancedMesh(twigGeo, trunkMat, spots.length * twigsPerTree);
    twigs.name = 'HillsideTreeTwigs';
    twigs.castShadow = true;
    twigs.receiveShadow = true;

    // Airy alpha-tested leaf-card sub-crowns (135 cards * 31 trees = 4,185)
    const cardsPerTree = 135;
    const totalLeafCards = spots.length * cardsPerTree;
    const leafGeo = this.createCrossedLeafCardGeometry(0.98);
    const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
      pbr.leafAtlas,
      sunDir,
      this.currentConfig?.wind?.speed ?? 2.2
    );

    const foliage = new THREE.InstancedMesh(leafGeo, leafMat, totalLeafCards);
    foliage.name = 'HillsideTreeFoliage';
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    foliage.customDepthMaterial = leafDepthMat;

    const treeMat = new THREE.Matrix4();
    const cardMat = new THREE.Matrix4();
    const combinedMat = new THREE.Matrix4();
    const cardPos = new THREE.Vector3();
    const cardQuat = new THREE.Quaternion();
    const cardEuler = new THREE.Euler();
    const cardScale = new THREE.Vector3();
    const col = new THREE.Color();

    const innerCol = new THREE.Color('#143010');
    const midCol = new THREE.Color('#346624');
    const tipCol = new THREE.Color('#729e3a');
    const rand = mulberry32(3197);

    let cardIdx = 0;
    let twigIdx = 0;
    spots.forEach(([x, z, s], i) => {
      const y = getGhibliValleyHeight(x, z) - 0.15;
      const yaw = i * 1.3;
      // Trunk core only so grass, clover, and moss/wildflowers hug roots with zero circular halo
      this.exclusionCircles.push({ x, z, r: 0.36 * s });
      this.contactAoSpots.push({ x, z, rx: 1.55 * s, rz: 1.55 * s, rotY: 0, strength: 0.52 });

      treeMat.compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
        new THREE.Vector3(s, s, s)
      );
      trunks.setMatrixAt(i, treeMat);

      for (let t = 0; t < twigsPerTree; t++) {
        const anchor = boughTips[t % boughTips.length];
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const rad = (0.20 + 0.65 * Math.cbrt(rand())) * 0.95;
        cardPos.set(
          anchor[0] + rad * Math.sin(phi) * Math.cos(theta),
          anchor[1] + rad * Math.cos(phi) * 0.72,
          anchor[2] + rad * Math.sin(phi) * Math.sin(theta)
        );
        cardEuler.set((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2);
        cardQuat.setFromEuler(cardEuler);
        const ts = 0.58 + rand() * 0.42;
        cardScale.set(ts, ts, ts);
        cardMat.compose(cardPos, cardQuat, cardScale);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        twigs.setMatrixAt(twigIdx++, combinedMat);
      }

      const treeHueJitter = (rand() - 0.5) * 0.08;
      for (let k = 0; k < cardsPerTree; k++) {
        const anchor = boughTips[k % boughTips.length];
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        // Tight bough sub-crown shell preserves airy sky gaps between the 5 distinct bough lobes
        const subShell = 0.40 + 0.60 * Math.cbrt(rand());
        const rad = subShell * 0.98;

        const lx = anchor[0] + rad * Math.sin(phi) * Math.cos(theta);
        const ly = anchor[1] + rad * Math.cos(phi) * 0.74;
        const lz = anchor[2] + rad * Math.sin(phi) * Math.sin(theta);

        cardPos.set(lx, ly, lz);
        cardEuler.set((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2);
        cardQuat.setFromEuler(cardEuler);
        const cs = 0.70 + rand() * 0.48;
        cardScale.set(cs, cs, cs);
        cardMat.compose(cardPos, cardQuat, cardScale);
        combinedMat.multiplyMatrices(treeMat, cardMat);
        foliage.setMatrixAt(cardIdx, combinedMat);

        const distCore = Math.hypot(lx, ly - 3.9, lz) / 2.45;
        const hRatio = Math.max(0, Math.min(1, (ly - 2.8) / 2.9));
        const lf = Math.max(0, Math.min(1, distCore * 0.38 + subShell * 0.22 + hRatio * 0.40 + treeHueJitter + (rand() - 0.5) * 0.12));
        if (lf < 0.44) {
          col.copy(innerCol).lerp(midCol, lf / 0.44);
        } else {
          col.copy(midCol).lerp(tipCol, (lf - 0.44) / 0.56);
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

    // Mossy granite boulder outcrops across the western mound, NW foothills & outer hillside flanks
    const outcropGeo = createSculptedGraniteBoulderGeometry(83.7, 1.45, 0.92, 1.25, 2);
    const outcropMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap
      }),
      { macroScale: 0.28, mossHeight: 4.5, mossColor: '#3e5e26', dampRoughness: 0.42, dirtTint: '#3e3528' }
    );
    const outcropSpots: Array<[number, number, number]> = [
      [-64, 14, 1.3], [-78, 22, 1.6], [-96, 36, 1.8], [-114, 48, 2.0],
      [-86, 56, 1.5], [-108, 24, 1.7], [-128, 66, 2.1], [-140, 34, 1.9],
      [-148, 12, 1.8], [-158, -8, 1.7], [-134, -14, 1.5],
      [-52, 42, 1.3], [-72, 74, 1.6], [-44, 62, 1.4],
      [-42, 18, 1.2], [-56, 26, 1.4], [-68, 36, 1.5],
      [62, 18, 1.4], [84, 34, 1.6], [104, 46, 1.8], [124, 62, 1.9],
      [74, 64, 1.5], [94, 78, 1.7], [56, 48, 1.3],
      [92, -10, 1.5], [106, -4, 1.7], [116, 10, 1.8], [122, -14, 1.4]
    ];
    const outcropMesh = new THREE.InstancedMesh(outcropGeo, outcropMat, outcropSpots.length);
    outcropMesh.name = 'HillsideGraniteOutcrops';
    outcropMesh.castShadow = true;
    outcropMesh.receiveShadow = true;
    const oMat = new THREE.Matrix4();
    const oQuat = new THREE.Quaternion();
    outcropSpots.forEach(([ox, oz, os], idx) => {
      const oy = getGhibliValleyHeight(ox, oz) - 0.12;
      this.exclusionCircles.push({ x: ox, z: oz, r: 0.78 * os });
      this.contactAoSpots.push({ x: ox, z: oz, rx: 1.65 * os, rz: 1.45 * os, rotY: idx * 0.7, strength: 0.56 });
      oQuat.setFromEuler(new THREE.Euler(0.08, idx * 1.15, -0.06));
      oMat.compose(new THREE.Vector3(ox, oy, oz), oQuat, new THREE.Vector3(os, os * 0.85, os * 1.1));
      outcropMesh.setMatrixAt(idx, oMat);
    });
    outcropMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(outcropMesh);
  }

export function buildContactAoSkirts(this: GhibliValleyScene): void {
    if (this.contactAoSpots.length === 0) return;

    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const ringSegs = 16;
    let vOff = 0;

    for (const spot of this.contactAoSpots) {
      const cosR = Math.cos(spot.rotY);
      const sinR = Math.sin(spot.rotY);
      const centerIdx = vOff;

      const cy = getGhibliValleyHeight(spot.x, spot.z) + 0.025;
      positions.push(spot.x, cy, spot.z);
      colors.push(0.05, 0.08, 0.03, spot.strength);
      vOff++;

      // Inner dark ring (45% radius) + outer feathered fade ring (100% radius, alpha=0)
      for (const [ringFrac, alphaFrac] of [
        [0.48, spot.strength * 0.72],
        [1.0, 0.0]
      ]) {
        for (let s = 0; s < ringSegs; s++) {
          const ang = (s / ringSegs) * Math.PI * 2;
          const lx = Math.cos(ang) * spot.rx * ringFrac;
          const lz = Math.sin(ang) * spot.rz * ringFrac;
          const wx = spot.x + lx * cosR + lz * sinR;
          const wz = spot.z - lx * sinR + lz * cosR;
          const wy = getGhibliValleyHeight(wx, wz) + 0.025;
          positions.push(wx, wy, wz);
          colors.push(0.05, 0.08, 0.03, alphaFrac);
          vOff++;
        }
      }

      const innerStart = centerIdx + 1;
      const outerStart = centerIdx + 1 + ringSegs;
      for (let s = 0; s < ringSegs; s++) {
        const sNext = (s + 1) % ringSegs;
        indices.push(centerIdx, innerStart + sNext, innerStart + s);
        indices.push(innerStart + s, innerStart + sNext, outerStart + sNext);
        indices.push(innerStart + s, outerStart + sNext, outerStart + s);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geo.setIndex(indices);

    const aoMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    const mesh = new THREE.Mesh(geo, aoMat);
    mesh.name = 'ContactAoGrounding';
    mesh.renderOrder = 1;
    this.scene.add(mesh);
  }
