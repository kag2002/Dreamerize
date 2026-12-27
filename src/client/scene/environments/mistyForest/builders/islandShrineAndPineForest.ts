import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isMobileOrTabletDevice } from '../../../framework/QualityPreset';
import {
  applyPineTrunkWindShader,
  createConiferBoughAtlasTexture,
  createConiferBoughMaterial,
  getMistyTrailCenterX
} from '../../../shaders/mistyForestShader';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  MistyForestScene,
  createPineTubeGeometry,
  distToSegment2D,
  fbm2D,
  getMistyForestHeight,
  getRiverIslandCenter,
  getStreamCenterX,
  prepareForMerge,
  pseudoRand,
  scaleGeometryUvs
} from '../MistyForestScene';

export function buildRiverIslandShrineAndSkiff(this: MistyForestScene, stoneMasonry: PbrTextureSet, graniteCliff: PbrTextureSet, timberBeam: PbrTextureSet): void {
    const group = new THREE.Group();
    group.name = 'RiverIslandShrineAndSkiff';

    const isl = getRiverIslandCenter();
    const sx = isl.x + 0.18;
    const sz = isl.z + 0.35;
    const sy = getMistyForestHeight(sx, sz) - 0.04;

    const stoneParts: THREE.BufferGeometry[] = [];
    const bronzeParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];

    const pushLocal = (
      arr: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      uvU = 0.4,
      uvV = 0.4
    ) => {
      scaleGeometryUvs(geo, uvU, uvV);
      if (rx !== 0) geo.rotateX(rx);
      if (ry !== 0) geo.rotateY(ry);
      if (rz !== 0) geo.rotateZ(rz);
      geo.translate(x, y, z);
      arr.push(prepareForMerge(geo));
      geo.dispose();
    };

    // 1. Rocky Island Stone River-Lantern Shrine (visible straight down the stream from spawn)
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.68, 0.82, 0.28, 8), sx, sy + 0.10, sz);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.24, 0.30, 1.15, 8), sx, sy + 0.80, sz);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.46, 0.30, 0.22, 6), sx, sy + 1.46, sz);
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      pushLocal(stoneParts, new THREE.BoxGeometry(0.08, 0.42, 0.08), sx + Math.cos(ang) * 0.24, sy + 1.78, sz + Math.sin(ang) * 0.24);
    }
    pushLocal(glowParts, new THREE.BoxGeometry(0.32, 0.36, 0.32), sx, sy + 1.78, sz, 0, 0, 0, 1, 1);
    pushLocal(bronzeParts, new THREE.ConeGeometry(0.68, 0.36, 6), sx, sy + 2.16, sz);
    pushLocal(bronzeParts, new THREE.SphereGeometry(0.11, 8, 6), sx, sy + 2.40, sz);

    // Stacked river-stone spirit cairn beside the lantern
    const cairnX = isl.x - 0.88;
    const cairnZ = isl.z + 1.10;
    const cairnY = getMistyForestHeight(cairnX, cairnZ) - 0.05;
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.36, 0.44, 0.22, 7), cairnX, cairnY + 0.10, cairnZ, 0.04, 0.3, -0.03);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.26, 0.32, 0.18, 7), cairnX + 0.02, cairnY + 0.29, cairnZ - 0.01, -0.03, 1.1, 0.04);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.16, 0.21, 0.14, 7), cairnX - 0.01, cairnY + 0.44, cairnZ + 0.02, 0.02, 2.0, -0.02);

    const islandLight = new THREE.PointLight('#ffba62', 2.0, 14.0, 1.9);
    islandLight.position.set(sx, sy + 1.85, sz);
    group.add(islandLight);
    this.lanternPointLights.push(islandLight);

    // 2. Moored Clinker-Planked Wooden River Skiff in clear water + Weathered Timber Dock Post (z = 3.4)
    const boatZ = 3.4;
    const boatX = getStreamCenterX(boatZ) - 1.85;
    const boatY = this.getStreamWaterY(boatZ) + 0.05;
    const boatYaw = 0.24;
    const boatMat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(boatX, boatY, boatZ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.01, boatYaw, -0.02, 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    );
    const pushBoat = (
      arr: THREE.BufferGeometry[],
      g: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0,
      uvU = 1.0,
      uvV = 1.0
    ) => {
      scaleGeometryUvs(g, uvU, uvV);
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(lx, ly, lz);
      arr.push(prepareForMerge(g, boatMat4));
      g.dispose();
    };

    // Tapered planked river skiff hull (keel + tapered floor + curved flared gunwales + transoms + ribs + thwarts + oars)
    pushBoat(woodParts, new THREE.BoxGeometry(0.98, 0.07, 2.75), 0, 0.04, 0, 0, 0, 0, 1.0, 2.2);
    pushBoat(woodParts, new THREE.BoxGeometry(0.10, 0.08, 3.25), 0, 0.01, 0, 0, 0, 0, 0.2, 2.4);
    // Tapered hull sides (midship + bow taper)
    pushBoat(woodParts, new THREE.BoxGeometry(0.07, 0.42, 2.10), -0.56, 0.24, -0.15, 0, 0, 0.24, 1.8, 0.5);
    pushBoat(woodParts, new THREE.BoxGeometry(0.07, 0.42, 2.10), 0.56, 0.24, -0.15, 0, 0, -0.24, 1.8, 0.5);
    pushBoat(woodParts, new THREE.BoxGeometry(0.07, 0.40, 1.05), -0.34, 0.25, 1.24, 0, -0.44, 0.22, 1.0, 0.5);
    pushBoat(woodParts, new THREE.BoxGeometry(0.07, 0.40, 1.05), 0.34, 0.25, 1.24, 0, 0.44, -0.22, 1.0, 0.5);
    // Stern transom & bow stempost
    pushBoat(woodParts, new THREE.BoxGeometry(0.96, 0.40, 0.09), 0, 0.24, -1.25, 0.24, 0, 0, 0.9, 0.4);
    pushBoat(woodParts, new THREE.BoxGeometry(0.11, 0.48, 0.14), 0, 0.28, 1.68, -0.30, 0, 0, 0.2, 0.5);
    // Thwart benches & resting oars
    pushBoat(woodParts, new THREE.BoxGeometry(1.06, 0.06, 0.28), 0, 0.34, -0.42, 0, 0, 0, 1.0, 0.3);
    pushBoat(woodParts, new THREE.BoxGeometry(0.98, 0.06, 0.28), 0, 0.34, 0.52, 0, 0, 0, 1.0, 0.3);
    pushBoat(woodParts, new THREE.CylinderGeometry(0.025, 0.028, 2.15, 6), 0.24, 0.41, 0.06, Math.PI * 0.5, 0.08, 0, 0.3, 1.8);
    pushBoat(woodParts, new THREE.BoxGeometry(0.14, 0.025, 0.48), 0.33, 0.41, -0.98, 0, 0.08, 0, 0.2, 0.5);
    // Warm bow lantern on skiff prow
    pushBoat(bronzeParts, new THREE.CylinderGeometry(0.07, 0.09, 0.22, 6), 0, 0.58, 1.54, 0, 0, 0, 0.3, 0.3);
    pushBoat(glowParts, new THREE.BoxGeometry(0.10, 0.12, 0.10), 0, 0.56, 1.54, 0, 0, 0, 1, 1);

    // Grounded weathered timber landing dock & mooring post on western stream bank beside the skiff
    const dockX = getStreamCenterX(boatZ) - 4.05;
    const dockZ = boatZ + 0.15;
    const dockY = Math.max(this.getStreamWaterY(boatZ) + 0.24, getMistyForestHeight(dockX, dockZ) + 0.12);
    for (let p = 0; p < 5; p++) {
      pushLocal(woodParts, new THREE.BoxGeometry(1.45, 0.07, 0.28), dockX + 0.42, dockY, dockZ - 0.64 + p * 0.32, 0, 0, 0, 1.2, 0.3);
    }
    pushLocal(woodParts, new THREE.BoxGeometry(0.14, 0.12, 1.62), dockX + 0.05, dockY - 0.09, dockZ, 0, 0, 0, 0.2, 1.4);
    pushLocal(woodParts, new THREE.BoxGeometry(0.14, 0.12, 1.62), dockX + 0.92, dockY - 0.09, dockZ, 0, 0, 0, 0.2, 1.4);
    // Sturdy mooring post + rope tie connecting post to skiff bow
    const postX = dockX + 0.98;
    const postZ = dockZ + 0.72;
    pushLocal(woodParts, new THREE.CylinderGeometry(0.09, 0.11, 1.25, 8), postX, dockY + 0.22, postZ, 0.02, 0, -0.02, 0.5, 1.0);
    pushLocal(woodParts, new THREE.CylinderGeometry(0.08, 0.10, 1.05, 8), dockX - 0.15, dockY + 0.12, dockZ - 0.68, 0, 0, 0, 0.5, 0.9);
    const ropeStart = new THREE.Vector3(postX, dockY + 0.68, postZ);
    const ropeEnd = new THREE.Vector3(boatX + Math.sin(boatYaw) * 1.45, boatY + 0.38, boatZ + Math.cos(boatYaw) * 1.45);
    const ropeMid = ropeStart.clone().lerp(ropeEnd, 0.5);
    ropeMid.y -= 0.16;
    const ropeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([ropeStart, ropeMid, ropeEnd]), 8, 0.018, 5, false);
    bronzeParts.push(prepareForMerge(ropeGeo));
    ropeGeo.dispose();

    // 3. Mossy Carved Weathered Granite Trailhead Lantern + Grounded Cedar Viewing Bench on Stone Pad (inland above waterline)
    const signX = -2.25;
    const signZ = 11.15;
    const signY = getMistyForestHeight(signX, signZ) - 0.04;
    // Mossy octagonal granite plinth, fluted shaft & carved lotus platform
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.42, 0.52, 0.24, 8), signX, signY + 0.10, signZ, 0, 0, 0, 0.35, 0.35);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.15, 0.19, 0.98, 8), signX, signY + 0.70, signZ, 0, 0, 0, 0.35, 0.65);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.34, 0.20, 0.18, 6), signX, signY + 1.26, signZ, 0, 0, 0, 0.35, 0.35);
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      pushLocal(stoneParts, new THREE.BoxGeometry(0.06, 0.32, 0.06), signX + Math.cos(ang) * 0.17, signY + 1.50, signZ + Math.sin(ang) * 0.17, 0, 0, 0, 0.2, 0.3);
    }
    pushLocal(glowParts, new THREE.BoxGeometry(0.24, 0.28, 0.24), signX, signY + 1.50, signZ, 0, 0, 0, 1, 1);
    // Carved weathered granite stepped pagoda roof (kasa) + lotus ring + carved stone hōju finial (NO shiny metallic cone!)
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.42, 0.48, 0.08, 6), signX, signY + 1.69, signZ, 0, 0, 0, 0.4, 0.2);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.16, 0.44, 0.18, 6), signX, signY + 1.81, signZ, 0, 0, 0, 0.4, 0.3);
    pushLocal(stoneParts, new THREE.CylinderGeometry(0.11, 0.16, 0.08, 6), signX, signY + 1.93, signZ, 0, 0, 0, 0.25, 0.25);
    pushLocal(stoneParts, new THREE.SphereGeometry(0.075, 8, 6), signX, signY + 2.02, signZ, 0, 0, 0, 0.25, 0.25);

    const trailheadLight = new THREE.PointLight('#ffaa44', 2.2, 11.5, 1.8);
    trailheadLight.position.set(signX, signY + 1.52, signZ);
    group.add(trailheadLight);
    this.lanternPointLights.push(trailheadLight);

    // Grounded weathered cedar & granite viewing bench on a flat flagstone pad overlooking the river (-1.25, 11.65)
    const benchX = -1.25;
    const benchZ = 11.65;
    const benchY = getMistyForestHeight(benchX, benchZ);
    const benchYaw = -0.68; // Facing east-northeast across the river toward skiff & footbridge
    const benchMat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(benchX, benchY, benchZ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, benchYaw, 0, 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    );
    const pushBench = (
      arr: THREE.BufferGeometry[],
      g: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0,
      uvU = 0.6,
      uvV = 0.6
    ) => {
      scaleGeometryUvs(g, uvU, uvV);
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(lx, ly, lz);
      arr.push(prepareForMerge(g, benchMat4));
      g.dispose();
    };
    // Level flagstone gravel base pad embedded cleanly into terrain
    pushBench(stoneParts, new THREE.BoxGeometry(1.95, 0.14, 1.25), 0, 0.01, 0, 0, 0, 0, 0.6, 0.4);
    pushBench(stoneParts, new THREE.BoxGeometry(1.65, 0.10, 0.92), 0, 0.08, 0, 0, 0, 0, 0.5, 0.3);
    // Carved stone bench leg supports
    pushBench(stoneParts, new THREE.BoxGeometry(0.16, 0.36, 0.48), -0.56, 0.27, 0, 0, 0, 0, 0.3, 0.3);
    pushBench(stoneParts, new THREE.BoxGeometry(0.16, 0.36, 0.48), 0.56, 0.27, 0, 0, 0, 0, 0.3, 0.3);
    // 3 thick weathered cedar seat planks + chamfered timber backrest + upright posts
    pushBench(woodParts, new THREE.BoxGeometry(1.52, 0.065, 0.15), 0, 0.48, -0.15, 0, 0, 0, 1.2, 0.25);
    pushBench(woodParts, new THREE.BoxGeometry(1.52, 0.065, 0.15), 0, 0.48, 0.01, 0, 0, 0, 1.2, 0.25);
    pushBench(woodParts, new THREE.BoxGeometry(1.52, 0.065, 0.15), 0, 0.48, 0.17, 0, 0, 0, 1.2, 0.25);
    pushBench(woodParts, new THREE.BoxGeometry(0.09, 0.46, 0.09), -0.56, 0.66, -0.22, -0.14, 0, 0, 0.25, 0.5);
    pushBench(woodParts, new THREE.BoxGeometry(0.09, 0.46, 0.09), 0.56, 0.66, -0.22, -0.14, 0, 0, 0.25, 0.5);
    pushBench(woodParts, new THREE.BoxGeometry(1.50, 0.14, 0.06), 0, 0.78, -0.24, -0.14, 0, 0, 1.2, 0.25);
    pushBench(woodParts, new THREE.BoxGeometry(1.50, 0.11, 0.06), 0, 0.62, -0.21, -0.14, 0, 0, 1.2, 0.25);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneMasonry.map,
      normalMap: stoneMasonry.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: stoneMasonry.roughnessMap,
      roughness: 1.0,
      aoMap: stoneMasonry.aoMap
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.54,
      dampYScale: 1.0,
      wetStreamFactor: 0.72,
      cacheKey: 'misty-island-shrine-stone-v2'
    });

    const bronzeMat = new THREE.MeshStandardMaterial({
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: graniteCliff.roughnessMap,
      color: '#6e726d',
      roughness: 0.88,
      metalness: 0.0
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 1.0,
      aoMap: timberBeam.aoMap
    });
    this.applyWorldMossAndDampness(woodMat, {
      mossAmount: 0.32,
      dampYScale: 1.4,
      wetStreamFactor: 0.9,
      cacheKey: 'misty-river-skiff-wood-v1'
    });

    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe8a8',
      emissive: new THREE.Color('#ffaa38'),
      emissiveIntensity: 2.1,
      roughness: 0.25
    });

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = name;
        mesh.castShadow = shadow;
        mesh.receiveShadow = shadow;
        group.add(mesh);
      }
    };

    attach(stoneParts, stoneMat, 'RiverIslandLanternStone');
    attach(bronzeParts, bronzeMat, 'RiverIslandLanternBronze');
    attach(woodParts, woodMat, 'MooredRiverSkiffTimber');
    attach(glowParts, glowMat, 'RiverIslandAndSkiffGlow', false);

    // 4. Warm Golden Lantern Water Glint Pools shimmering beneath the Island Shrine & Moored Skiff (1 draw call)
    const glintParts: THREE.BufferGeometry[] = [];
    const glintSpots: Array<[number, number, number]> = [
      [isl.x + 1.9, this.getStreamWaterY(isl.z + 1.6) + 0.05, isl.z + 1.6],
      [isl.x - 1.8, this.getStreamWaterY(isl.z - 1.4) + 0.05, isl.z - 1.4],
      [boatX + 0.9, boatY - 0.01, boatZ + 1.4]
    ];
    for (const [gx, gy, gz] of glintSpots) {
      const disc = new THREE.CircleGeometry(1.75, 16);
      disc.rotateX(-Math.PI / 2);
      disc.translate(gx, gy, gz);
      glintParts.push(prepareForMerge(disc));
      disc.dispose();
    }
    const mergedGlint = mergeGeometries(glintParts, false);
    glintParts.forEach((g) => g.dispose());
    if (mergedGlint) {
      const glintMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffbe66'),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const glintMesh = new THREE.Mesh(mergedGlint, glintMat);
      glintMesh.name = 'LanternWaterGlintPools';
      group.add(glintMesh);
    }

    this.scene.add(group);
  }

export function createSculptedPineTrunkAndLimbsGeometry(this: MistyForestScene): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];

    const mainTrunk = createPineTubeGeometry(
      [
        new THREE.Vector3(0, -0.45, 0),
        new THREE.Vector3(0.06, 2.3, -0.05),
        new THREE.Vector3(-0.05, 5.1, 0.06),
        new THREE.Vector3(0.04, 7.9, -0.03),
        new THREE.Vector3(0.0, 10.4, 0.0)
      ],
      0.36,
      0.036,
      12,
      14,
      { furrowAmp: 0.085, buttressFluting: 0.56, mossHeightRatio: 0.28, rootAoRatio: 0.20, uvScaleU: 1.6, uvScaleV: 2.2, seed: 2.3 }
    );
    parts.push(prepareForMerge(mainTrunk, undefined, true, true));
    mainTrunk.dispose();

    // 5 flared gnarled buttress roots clawing into the mossy forest floor
    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2 + (pseudoRand(r * 4.3 + 1.1) - 0.5) * 0.35;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rReach = 0.72 + pseudoRand(r * 6.7) * 0.32;
      const rootGeo = createPineTubeGeometry(
        [
          new THREE.Vector3(ca * 0.14, 0.74, sa * 0.14),
          new THREE.Vector3(ca * rReach * 0.56, 0.16, sa * rReach * 0.56),
          new THREE.Vector3(ca * rReach, -0.34, sa * rReach)
        ],
        0.165,
        0.045,
        7,
        5,
        { furrowAmp: 0.08, buttressFluting: 0.0, mossHeightRatio: 0.85, rootAoRatio: 0.45, uvScaleU: 1.4, uvScaleV: 1.6, seed: 9.2 + r }
      );
      parts.push(prepareForMerge(rootGeo, undefined, true, true));
      rootGeo.dispose();
    }

    // 7 staggered conifer limb tiers tucked cleanly inside the dense needle-cluster canopy
    const limbSpecs: Array<{ y: number; ang: number; len: number; arch: number; droop: number; r0: number }> = [
      { y: 1.55, ang: 0.9, len: 0.42, arch: -0.04, droop: -0.16, r0: 0.048 },
      { y: 1.85, ang: 3.9, len: 0.46, arch: -0.04, droop: -0.18, r0: 0.050 },
      // Tier 1 (y ~ 2.15)
      { y: 2.15, ang: 0.00, len: 1.38, arch: 0.04, droop: -0.36, r0: 0.085 },
      { y: 2.22, ang: 1.57, len: 1.34, arch: 0.04, droop: -0.34, r0: 0.082 },
      { y: 2.18, ang: 3.14, len: 1.36, arch: 0.04, droop: -0.35, r0: 0.084 },
      { y: 2.25, ang: 4.71, len: 1.32, arch: 0.04, droop: -0.32, r0: 0.082 },
      // Tier 2 (y ~ 3.25)
      { y: 3.22, ang: 0.78, len: 1.24, arch: 0.05, droop: -0.26, r0: 0.076 },
      { y: 3.30, ang: 2.35, len: 1.20, arch: 0.05, droop: -0.24, r0: 0.074 },
      { y: 3.26, ang: 3.92, len: 1.22, arch: 0.05, droop: -0.25, r0: 0.075 },
      { y: 3.34, ang: 5.50, len: 1.18, arch: 0.05, droop: -0.22, r0: 0.074 },
      // Tier 3 (y ~ 4.35)
      { y: 4.32, ang: 0.35, len: 1.08, arch: 0.06, droop: -0.16, r0: 0.066 },
      { y: 4.40, ang: 1.92, len: 1.05, arch: 0.06, droop: -0.15, r0: 0.064 },
      { y: 4.36, ang: 3.49, len: 1.06, arch: 0.06, droop: -0.16, r0: 0.065 },
      { y: 4.44, ang: 5.06, len: 1.02, arch: 0.06, droop: -0.14, r0: 0.063 },
      // Tier 4 (y ~ 5.50)
      { y: 5.48, ang: 1.05, len: 0.90, arch: 0.07, droop: -0.06, r0: 0.058 },
      { y: 5.56, ang: 2.62, len: 0.88, arch: 0.07, droop: -0.05, r0: 0.056 },
      { y: 5.52, ang: 4.19, len: 0.89, arch: 0.07, droop: -0.06, r0: 0.057 },
      { y: 5.60, ang: 5.76, len: 0.86, arch: 0.07, droop: -0.04, r0: 0.055 },
      // Tier 5 (y ~ 6.75)
      { y: 6.72, ang: 0.48, len: 0.70, arch: 0.08, droop: 0.03, r0: 0.048 },
      { y: 6.80, ang: 2.58, len: 0.68, arch: 0.08, droop: 0.04, r0: 0.046 },
      { y: 6.76, ang: 4.68, len: 0.69, arch: 0.08, droop: 0.03, r0: 0.047 },
      // Tier 6 (y ~ 8.05)
      { y: 8.02, ang: 1.25, len: 0.48, arch: 0.09, droop: 0.12, r0: 0.040 },
      { y: 8.08, ang: 3.35, len: 0.46, arch: 0.09, droop: 0.13, r0: 0.038 },
      { y: 8.05, ang: 5.45, len: 0.47, arch: 0.09, droop: 0.12, r0: 0.039 }
    ];

    limbSpecs.forEach((l, idx) => {
      const ca = Math.cos(l.ang);
      const sa = Math.sin(l.ang);
      const limb = createPineTubeGeometry(
        [
          new THREE.Vector3(0, l.y, 0),
          new THREE.Vector3(ca * l.len * 0.52, l.y + l.arch, sa * l.len * 0.52),
          new THREE.Vector3(ca * l.len, l.y + l.droop, sa * l.len)
        ],
        l.r0,
        0.016,
        5,
        4,
        { furrowAmp: 0.05, buttressFluting: 0, mossHeightRatio: 0.0, rootAoRatio: 0.0, uvScaleU: 1.2, uvScaleV: 1.2, seed: 5.1 + idx }
      );
      const limbPos = limb.attributes.position;
      const limbFlex = new Float32Array(limbPos.count);
      for (let v = 0; v < limbPos.count; v++) {
        const reach = Math.hypot(limbPos.getX(v), limbPos.getZ(v));
        limbFlex[v] = Math.min(1.0, reach / Math.max(0.1, l.len));
      }
      limb.setAttribute('aLimbFlex', new THREE.BufferAttribute(limbFlex, 1));
      parts.push(prepareForMerge(limb, undefined, true, true));
      limb.dispose();
    });

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    return merged ?? new THREE.CylinderGeometry(0.08, 0.34, 10.4, 10);
  }

export function buildPineForest(this: MistyForestScene, renderer: THREE.WebGLRenderer | undefined, pineBark: PbrTextureSet, sunDir: THREE.Vector3, islandFloraTargets: Array<{ x: number; y: number; z: number }> = []): Array<{ x: number; y: number; z: number }> {
    const mobile = isMobileOrTabletDevice();
    const coreTreeCount = mobile ? 880 : 1380;
    const foothillTreeCount = mobile ? 200 : 360;
    const treeCount = coreTreeCount + foothillTreeCount;
    const boughsPerTree = mobile ? 30 : 44;

    const trunkGeo = this.createSculptedPineTrunkAndLimbsGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({
      map: pineBark.map,
      normalMap: pineBark.normalMap,
      normalScale: new THREE.Vector2(1.95, 1.95),
      roughnessMap: pineBark.roughnessMap,
      roughness: 1.0,
      aoMap: pineBark.aoMap,
      aoMapIntensity: 0.94,
      vertexColors: true
    });
    this.pineTrunkWindUniforms = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: this.currentConfig?.wind?.speed ?? 1.8 },
      uWindStrength: { value: this.currentConfig?.wind?.swayIntensity ?? 0.55 },
      uAudioBass: { value: 0.0 }
    };
    applyPineTrunkWindShader(trunkMat, this.pineTrunkWindUniforms, 'misty-pine-trunk-wind-v3');
    this.applyWorldMossAndDampness(trunkMat, {
      mossAmount: 0.58,
      dampYScale: 1.05,
      wetStreamFactor: 0.30,
      cacheKey: 'misty-pine-trunk-pbr-v5'
    });
    applyWorldSpaceWeathering(trunkMat, {
      macroScale: 0.24,
      mossHeight: 1.25,
      mossColor: '#24521c',
      dampRoughness: 0.52,
      dirtTint: '#352a1e'
    });

    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    trunkMesh.name = 'InstancedPineTrunks';
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;

    const coniferAtlas = createConiferBoughAtlasTexture(renderer, 512);
    this.extraTextures.push(coniferAtlas);

    this.coniferBoughHandle = createConiferBoughMaterial(coniferAtlas, {
      windSpeed: this.currentConfig?.wind?.speed ?? 1.8,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.55,
      sunDirection: sunDir
    });
    this.coniferBoughHandle.material.alphaTest = 0.42;
    this.coniferBoughHandle.depthMaterial.alphaTest = 0.42;
    this.extraMaterials.push(this.coniferBoughHandle.depthMaterial);

    const boughGeo = this.createConiferBoughCardGeometry(1.56, 1.78);
    const boughMesh = new THREE.InstancedMesh(
      boughGeo,
      this.coniferBoughHandle.material,
      treeCount * boughsPerTree
    );
    boughMesh.name = 'InstancedPineCanopy';
    boughMesh.castShadow = true;
    boughMesh.receiveShadow = true;
    boughMesh.customDepthMaterial = this.coniferBoughHandle.depthMaterial;

    // 11 densely overlapping spiral conifer tiers + full conical crown spire (44 volumetric bough clusters per tree - zero bottle-brush gaps!)
    const boughAnchors: Array<{
      y: number;
      rOff: number;
      angOff: number;
      scaleW: number;
      scaleL: number;
      pitch: number;
      tier: number;
      reachNorm: number;
      light: number;
    }> = [
      // Tier 1 (low sweeping skirt: 5 overlapping boughs)
      { y: 1.78, rOff: 0.14, angOff: 0.00, scaleW: 1.46, scaleL: 1.52, pitch: 0.30, tier: 1, reachNorm: 1.00, light: 0.20 },
      { y: 1.88, rOff: 0.14, angOff: 1.26, scaleW: 1.42, scaleL: 1.48, pitch: 0.28, tier: 1, reachNorm: 0.96, light: 0.22 },
      { y: 1.82, rOff: 0.14, angOff: 2.51, scaleW: 1.44, scaleL: 1.50, pitch: 0.29, tier: 1, reachNorm: 0.98, light: 0.19 },
      { y: 1.92, rOff: 0.14, angOff: 3.77, scaleW: 1.40, scaleL: 1.46, pitch: 0.27, tier: 1, reachNorm: 0.94, light: 0.23 },
      { y: 1.86, rOff: 0.14, angOff: 5.03, scaleW: 1.42, scaleL: 1.48, pitch: 0.28, tier: 1, reachNorm: 0.96, light: 0.21 },
      // Tier 2 (lower whorl: 5 staggered boughs)
      { y: 2.48, rOff: 0.13, angOff: 0.63, scaleW: 1.36, scaleL: 1.40, pitch: 0.25, tier: 2, reachNorm: 0.92, light: 0.29 },
      { y: 2.56, rOff: 0.13, angOff: 1.88, scaleW: 1.32, scaleL: 1.36, pitch: 0.24, tier: 2, reachNorm: 0.89, light: 0.31 },
      { y: 2.52, rOff: 0.13, angOff: 3.14, scaleW: 1.34, scaleL: 1.38, pitch: 0.25, tier: 2, reachNorm: 0.90, light: 0.28 },
      { y: 2.60, rOff: 0.13, angOff: 4.40, scaleW: 1.30, scaleL: 1.34, pitch: 0.23, tier: 2, reachNorm: 0.87, light: 0.33 },
      { y: 2.54, rOff: 0.13, angOff: 5.65, scaleW: 1.32, scaleL: 1.36, pitch: 0.24, tier: 2, reachNorm: 0.89, light: 0.30 },
      // Tier 3 (lower-mid whorl: 5 boughs)
      { y: 3.22, rOff: 0.12, angOff: 0.24, scaleW: 1.24, scaleL: 1.28, pitch: 0.20, tier: 3, reachNorm: 0.82, light: 0.39 },
      { y: 3.30, rOff: 0.12, angOff: 1.50, scaleW: 1.20, scaleL: 1.24, pitch: 0.19, tier: 3, reachNorm: 0.80, light: 0.41 },
      { y: 3.26, rOff: 0.12, angOff: 2.75, scaleW: 1.22, scaleL: 1.26, pitch: 0.20, tier: 3, reachNorm: 0.81, light: 0.38 },
      { y: 3.34, rOff: 0.12, angOff: 4.01, scaleW: 1.18, scaleL: 1.22, pitch: 0.18, tier: 3, reachNorm: 0.78, light: 0.43 },
      { y: 3.28, rOff: 0.12, angOff: 5.27, scaleW: 1.20, scaleL: 1.24, pitch: 0.19, tier: 3, reachNorm: 0.80, light: 0.40 },
      // Tier 4 (mid-skirt whorl: 4 boughs)
      { y: 4.00, rOff: 0.11, angOff: 0.88, scaleW: 1.12, scaleL: 1.14, pitch: 0.14, tier: 4, reachNorm: 0.72, light: 0.50 },
      { y: 4.08, rOff: 0.11, angOff: 2.45, scaleW: 1.09, scaleL: 1.11, pitch: 0.13, tier: 4, reachNorm: 0.70, light: 0.52 },
      { y: 4.04, rOff: 0.11, angOff: 4.02, scaleW: 1.11, scaleL: 1.13, pitch: 0.14, tier: 4, reachNorm: 0.71, light: 0.49 },
      { y: 4.12, rOff: 0.11, angOff: 5.59, scaleW: 1.08, scaleL: 1.10, pitch: 0.12, tier: 4, reachNorm: 0.69, light: 0.54 },
      // Tier 5 (mid-crown whorl: 4 boughs)
      { y: 4.78, rOff: 0.10, angOff: 0.18, scaleW: 1.00, scaleL: 1.02, pitch: 0.08, tier: 5, reachNorm: 0.62, light: 0.60 },
      { y: 4.86, rOff: 0.10, angOff: 1.75, scaleW: 0.97, scaleL: 0.99, pitch: 0.07, tier: 5, reachNorm: 0.60, light: 0.62 },
      { y: 4.82, rOff: 0.10, angOff: 3.32, scaleW: 0.99, scaleL: 1.01, pitch: 0.08, tier: 5, reachNorm: 0.61, light: 0.59 },
      { y: 4.90, rOff: 0.10, angOff: 4.89, scaleW: 0.96, scaleL: 0.98, pitch: 0.06, tier: 5, reachNorm: 0.58, light: 0.64 },
      // Tier 6 (upper-mid crown: 4 boughs)
      { y: 5.56, rOff: 0.09, angOff: 0.95, scaleW: 0.88, scaleL: 0.90, pitch: 0.02, tier: 6, reachNorm: 0.54, light: 0.68 },
      { y: 5.64, rOff: 0.09, angOff: 2.52, scaleW: 0.85, scaleL: 0.87, pitch: 0.01, tier: 6, reachNorm: 0.52, light: 0.70 },
      { y: 5.60, rOff: 0.09, angOff: 4.09, scaleW: 0.87, scaleL: 0.89, pitch: 0.02, tier: 6, reachNorm: 0.53, light: 0.67 },
      { y: 5.68, rOff: 0.09, angOff: 5.66, scaleW: 0.84, scaleL: 0.86, pitch: 0.00, tier: 6, reachNorm: 0.50, light: 0.72 },
      // Tier 7 (upper crown: 4 boughs)
      { y: 6.34, rOff: 0.07, angOff: 0.40, scaleW: 0.76, scaleL: 0.78, pitch: -0.05, tier: 7, reachNorm: 0.44, light: 0.77 },
      { y: 6.42, rOff: 0.07, angOff: 1.97, scaleW: 0.74, scaleL: 0.76, pitch: -0.06, tier: 7, reachNorm: 0.42, light: 0.79 },
      { y: 6.38, rOff: 0.07, angOff: 3.54, scaleW: 0.75, scaleL: 0.77, pitch: -0.05, tier: 7, reachNorm: 0.43, light: 0.76 },
      { y: 6.46, rOff: 0.07, angOff: 5.11, scaleW: 0.72, scaleL: 0.74, pitch: -0.07, tier: 7, reachNorm: 0.41, light: 0.81 },
      // Tier 8 (high crown: 4 ascending boughs)
      { y: 7.12, rOff: 0.06, angOff: 1.15, scaleW: 0.64, scaleL: 0.66, pitch: -0.12, tier: 8, reachNorm: 0.35, light: 0.85 },
      { y: 7.20, rOff: 0.06, angOff: 2.72, scaleW: 0.62, scaleL: 0.64, pitch: -0.13, tier: 8, reachNorm: 0.34, light: 0.87 },
      { y: 7.16, rOff: 0.06, angOff: 4.29, scaleW: 0.63, scaleL: 0.65, pitch: -0.12, tier: 8, reachNorm: 0.35, light: 0.84 },
      { y: 7.24, rOff: 0.06, angOff: 5.86, scaleW: 0.60, scaleL: 0.62, pitch: -0.14, tier: 8, reachNorm: 0.33, light: 0.88 },
      // Tier 9 (sub-apex whorl: 3 ascending boughs)
      { y: 7.92, rOff: 0.04, angOff: 0.55, scaleW: 0.52, scaleL: 0.56, pitch: -0.22, tier: 9, reachNorm: 0.27, light: 0.91 },
      { y: 8.00, rOff: 0.04, angOff: 2.65, scaleW: 0.50, scaleL: 0.54, pitch: -0.24, tier: 9, reachNorm: 0.25, light: 0.93 },
      { y: 7.96, rOff: 0.04, angOff: 4.75, scaleW: 0.51, scaleL: 0.55, pitch: -0.23, tier: 9, reachNorm: 0.26, light: 0.92 },
      // Tier 10 (upper leader whorl: 3 tight conical boughs)
      { y: 8.70, rOff: 0.025, angOff: 1.55, scaleW: 0.42, scaleL: 0.48, pitch: -0.40, tier: 10, reachNorm: 0.20, light: 0.95 },
      { y: 8.76, rOff: 0.025, angOff: 3.65, scaleW: 0.40, scaleL: 0.46, pitch: -0.42, tier: 10, reachNorm: 0.19, light: 0.96 },
      { y: 8.73, rOff: 0.025, angOff: 5.75, scaleW: 0.41, scaleL: 0.47, pitch: -0.41, tier: 10, reachNorm: 0.19, light: 0.95 },
      // Tier 11 (conical apex leader spire: 3 upright overlapping needle plumes enclosing trunk tip)
      { y: 9.40, rOff: 0.01, angOff: 0.40, scaleW: 0.34, scaleL: 0.54, pitch: -0.78, tier: 11, reachNorm: 0.14, light: 0.98 },
      { y: 9.48, rOff: 0.01, angOff: 2.50, scaleW: 0.34, scaleL: 0.54, pitch: -0.82, tier: 11, reachNorm: 0.14, light: 0.99 },
      { y: 9.56, rOff: 0.01, angOff: 4.60, scaleW: 0.32, scaleL: 0.52, pitch: -0.86, tier: 11, reachNorm: 0.12, light: 1.00 }
    ];

    const trunkTreeData = new Float32Array(treeCount * 4);
    const boughTreeData = new Float32Array(treeCount * boughsPerTree * 4);
    const boughMetaData = new Float32Array(treeCount * boughsPerTree * 4);

    const treeMat = new THREE.Matrix4();
    const boughLocalMat = new THREE.Matrix4();
    const combinedMat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const treeEuler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const bPos = new THREE.Vector3();
    const bQuat = new THREE.Quaternion();
    const bEuler = new THREE.Euler();
    const bScale = new THREE.Vector3();

    const col = new THREE.Color();
    const deepShadowPine = new THREE.Color('#0f341b');
    const midSpruceCol = new THREE.Color('#1c5c26');
    const sunlitPineTip = new THREE.Color('#2e782e');
    const goldenAngle = 2.399963229728653;
    const treeRoots: Array<{ x: number; y: number; z: number }> = [];

    let placed = 0;
    let boughIdx = 0;

    const wfX = getStreamCenterX(-137.5);
    const boatZ = 3.4;
    const boatX = getStreamCenterX(boatZ) - 2.6;

    const isTreeAllowed = (x: number, z: number, allowMidVista = false): boolean => {
      const streamCenterX = getStreamCenterX(z);
      const streamClear = z < -26.0 ? 8.2 : 6.0;
      if (Math.abs(x - streamCenterX) < streamClear) return false;
      if (Math.hypot(x + 4, z - 14) < 7.0) return false;
      if (Math.hypot(x + 1.75, z - 11.45) < 4.5) return false;
      if (Math.hypot(x - 15.5, z - 4.5) < 4.8) return false;
      if (Math.hypot(x - boatX, z - boatZ) < 5.4) return false;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 3.4) return false;
      if (z > -10.5 && z < -1.5 && x > -11.0 && x < 5.0) return false;
      if (z > 49.0 && z < 59.0 && Math.abs(x - getStreamCenterX(54.0)) < 11.5) return false;
      if (Math.hypot(x - wfX, z + 136.0) < 15.5) return false;
      // Natural sunlit clearings around the Torii Shrine (-18, -15) and Ranger Cabin (28, -18)
      if (Math.hypot(x + 18.0, z + 15.0) < 8.8) return false;
      if (Math.hypot(x - 28.0, z + 18.0) < 10.5) return false;
      if (Math.hypot(x + 46.0, z - 52.0) < 7.5) return false;
      if (Math.hypot(x - 44.0, z - 48.0) < 7.5) return false;
      if (Math.hypot(x + 42.0, z + 56.0) < 7.5) return false;

      // Keep bridge-to-shrine and bridge-to-cabin trails & sightlines clear
      if (distToSegment2D(x, z, -8.2, -5.6, -18.0, -15.0) < 4.4) return false;
      if (distToSegment2D(x, z, 3.0, -6.5, 28.0, -18.0) < 4.8) return false;

      // Keep 01-entry-spawn, 02-left-45, 03-right-45, and 06-poi-closeup sightlines unobstructed
      if (distToSegment2D(x, z, -4.0, 14.0, 0.0, -28.0) < 4.8) return false;
      if (distToSegment2D(x, z, -4.0, 14.0, 28.0, -18.0) < 4.5) return false;
      if (distToSegment2D(x, z, -4.0, 14.0, -18.0, -15.0) < 3.6) return false;

      // Tight lens-cone clearance right in front of the elevated 04-mid-vista camera ([30.68, y+16, 30.68] -> [0, y+6, 0])
      // while allowing staggered mid-height pines & saplings throughout the SE meadow!
      if (!allowMidVista) {
        const mvDx = x - 30.68;
        const mvDz = z - 30.68;
        if (Math.hypot(mvDx, mvDz) < 10.2) return false;
        const mvDistAlong = -(mvDx * 0.70710678 + mvDz * 0.70710678);
        const mvLat = Math.abs(mvDx * 0.70710678 - mvDz * 0.70710678);
        if (mvDistAlong >= -2.0 && mvDistAlong <= 15.0 && mvLat < 4.5 + Math.max(0.0, mvDistAlong) * 0.25) {
          return false;
        }
      }
      return true;
    };

    const placeSinglePine = (
      x: number,
      z: number,
      seedIdx: number,
      hScale: number,
      wScale: number,
      leanAmp = 0.085,
      explicitLeanX?: number,
      explicitLeanZ?: number
    ) => {
      if (placed >= treeCount) return;
      const y = getMistyForestHeight(x, z);
      // Cap tree heights smoothly near the 04-mid-vista elevated camera sightline over the SE meadow
      const mvDx = x - 30.68;
      const mvDz = z - 30.68;
      const mvDistAlong = -(mvDx * 0.70710678 + mvDz * 0.70710678);
      const mvLat = Math.abs(mvDx * 0.70710678 - mvDz * 0.70710678);
      if (mvDistAlong > 6.0 && mvDistAlong < 36.0 && mvLat < 14.0) {
        const rayFloorClear = 0.42 + (mvLat / 14.0) * 0.34;
        hScale = Math.min(hScale, rayFloorClear);
        wScale = Math.min(wScale, 0.78 + (mvLat / 14.0) * 0.24);
      }
      const treeYaw = (seedIdx * 1.618) % (Math.PI * 2);
      const leanX = explicitLeanX ?? (pseudoRand(seedIdx * 2.13) - 0.5) * leanAmp;
      const leanZ = explicitLeanZ ?? (pseudoRand(seedIdx * 4.71) - 0.5) * leanAmp;
      const treePhase = x * 0.14 + z * 0.11 + pseudoRand(seedIdx * 1.9) * 3.1;

      pos.set(x, y - 0.16, z);
      treeEuler.set(leanX, treeYaw, leanZ, 'YXZ');
      quat.setFromEuler(treeEuler);
      scale.set(wScale, hScale, wScale);
      treeMat.compose(pos, quat, scale);
      trunkMesh.setMatrixAt(placed, treeMat);

      trunkTreeData[placed * 4] = x;
      trunkTreeData[placed * 4 + 1] = z;
      trunkTreeData[placed * 4 + 2] = hScale;
      trunkTreeData[placed * 4 + 3] = treePhase;

      const speciesShift = pseudoRand(seedIdx * 7.9);
      const treeToneMul = 0.84 + pseudoRand(seedIdx * 11.3) * 0.30;

      for (let b = 0; b < boughsPerTree; b++) {
        const anchor = boughAnchors[b];
        const jA = (pseudoRand(seedIdx * 17.3 + b * 3.7) - 0.5) * 0.38;
        const jY = (pseudoRand(seedIdx * 29.7 + b * 7.3) - 0.5) * 0.24;
        const ang = anchor.angOff + jA;

        bPos.set(Math.cos(ang) * anchor.rOff, anchor.y + jY, Math.sin(ang) * anchor.rOff);
        bEuler.set(
          anchor.pitch + (pseudoRand(seedIdx * 19.1 + b) - 0.5) * 0.12,
          Math.PI * 0.5 - ang,
          (pseudoRand(seedIdx * 13.7 + b) - 0.5) * 0.24,
          'YXZ'
        );
        bQuat.setFromEuler(bEuler);
        const sRandW = 0.80 + pseudoRand(seedIdx * 31.3 + b) * 0.38;
        const sRandL = 0.82 + pseudoRand(seedIdx * 43.7 + b) * 0.36;
        bScale.set(anchor.scaleW * sRandW, anchor.scaleW * sRandW, anchor.scaleL * sRandL);
        boughLocalMat.compose(bPos, bQuat, bScale);
        combinedMat.multiplyMatrices(treeMat, boughLocalMat);

        boughMesh.setMatrixAt(boughIdx, combinedMat);

        boughTreeData[boughIdx * 4] = x;
        boughTreeData[boughIdx * 4 + 1] = z;
        boughTreeData[boughIdx * 4 + 2] = hScale;
        boughTreeData[boughIdx * 4 + 3] = treePhase;

        boughMetaData[boughIdx * 4] = Math.min(1.0, (anchor.y + jY) / 10.5);
        boughMetaData[boughIdx * 4 + 1] = anchor.reachNorm;
        boughMetaData[boughIdx * 4 + 2] = anchor.tier;
        boughMetaData[boughIdx * 4 + 3] = treePhase + ang * 0.8 + b * 0.43;

        const lightT = Math.max(0, Math.min(1, anchor.light + (pseudoRand(seedIdx * 37.9 + b) - 0.5) * 0.14));
        if (lightT < 0.5) {
          col.copy(deepShadowPine).lerp(midSpruceCol, lightT / 0.5);
        } else {
          col.copy(midSpruceCol).lerp(sunlitPineTip, (lightT - 0.5) / 0.5);
        }
        col.multiplyScalar(treeToneMul);
        if (speciesShift > 0.65) {
          col.offsetHSL(-0.025, 0.05, 0.02);
        } else if (speciesShift < 0.3) {
          col.offsetHSL(0.032, -0.05, -0.02);
        }
        boughMesh.setColorAt(boughIdx, col);
        boughIdx++;
      }

      treeRoots.push({ x, y, z });
      placed++;
    };

    // 1. Place 2 gnarled wind-bent pines atop the Rocky Island
    islandFloraTargets.forEach((islPt, idx) => {
      placeSinglePine(islPt.x, islPt.z, 900 + idx * 17, 0.72 + idx * 0.14, 0.84, 0.14);
    });

    // 2. Ancient Mossy Hero Cedars framing the spawn clearing into an arching cathedral portal (01-entry-spawn.png)
    const cathedralCedars: Array<{ x: number; z: number; h: number; w: number; lx: number; lz: number }> = [
      { x: -14.8, z: 12.2, h: 1.56, w: 1.32, lx: 0.03, lz: -0.04 },
      { x: -11.4, z: 6.2, h: 1.78, w: 1.48, lx: 0.02, lz: -0.04 },
      { x: -15.8, z: -2.2, h: 1.85, w: 1.54, lx: -0.02, lz: -0.05 },
      { x: 7.8, z: 3.2, h: 1.68, w: 1.42, lx: 0.02, lz: 0.04 },
      { x: 11.4, z: 4.5, h: 1.75, w: 1.48, lx: 0.02, lz: 0.055 },
      { x: 14.2, z: -1.8, h: 1.82, w: 1.54, lx: -0.02, lz: 0.05 }
    ];
    cathedralCedars.forEach((cc, idx) => {
      if (idx === 1 || idx === 3 || isTreeAllowed(cc.x, cc.z)) {
        placeSinglePine(cc.x, cc.z, 940 + idx * 13, cc.h, cc.w, 0.06, cc.lx, cc.lz);
      }
    });

    // 3. Continuous Layered Conifer Forest Belts enclosing the entire NW/NE/SW/SE valley plains
    //    modulated by multi-octave FBM so natural winding sunlit glades emerge inside lush forest (zero barren plains!)
    const placedTrees: Array<{ x: number; z: number; minSpace: number }> = [];
    const hasSpace = (x: number, z: number, minD: number): boolean => {
      for (let k = 0; k < placedTrees.length; k++) {
        const pt = placedTrees[k];
        if (Math.hypot(x - pt.x, z - pt.z) < Math.max(minD, pt.minSpace)) return false;
      }
      return true;
    };

    for (let i = 0; placed < coreTreeCount && i < coreTreeCount * 6; i++) {
      const seedIdx = 100 + i;
      const r = 13.5 + Math.pow(pseudoRand(seedIdx * 1.93 + 0.3), 0.62) * 129.0;
      const theta = i * goldenAngle + (pseudoRand(seedIdx * 3.17) - 0.5) * 0.44;
      const x = Math.cos(theta) * r + (pseudoRand(seedIdx * 5.21) - 0.5) * 4.5;
      const z = Math.sin(theta) * r + (pseudoRand(seedIdx * 6.83) - 0.5) * 4.5;

      if (Math.hypot(x, z) > 144.0) continue;
      if (!isTreeAllowed(x, z)) continue;

      // Organic FBM forest-belt density creates winding natural sunlit clearings without leaving barren plains
      const beltDensity = fbm2D(x * 0.028 + 3.1, z * 0.028 - 1.7, 3, 411);
      const gladeOpen = beltDensity < 0.30 && pseudoRand(seedIdx * 7.11) > 0.22;
      if (gladeOpen) continue;

      // 3 distinct age classes: Ancient Hero (20%), Mature (54%), Young Sapling (26%)
      const ageRoll = pseudoRand(seedIdx * 6.73);
      let hScale: number;
      let wScale: number;
      let minSep: number;
      if (ageRoll > 0.80) {
        hScale = 1.48 + pseudoRand(seedIdx * 3.1) * 0.58;
        wScale = 1.24 + pseudoRand(seedIdx * 5.7) * 0.44;
        minSep = 3.2;
      } else if (ageRoll > 0.26) {
        hScale = 0.94 + pseudoRand(seedIdx * 3.1) * 0.50;
        wScale = 0.92 + pseudoRand(seedIdx * 5.7) * 0.34;
        minSep = 2.4;
      } else {
        hScale = 0.44 + pseudoRand(seedIdx * 3.1) * 0.36;
        wScale = 0.70 + pseudoRand(seedIdx * 5.7) * 0.26;
        minSep = 1.85;
      }

      if (!hasSpace(x, z, minSep)) continue;
      placeSinglePine(x, z, seedIdx, hScale, wScale, 0.11);
      placedTrees.push({ x, z, minSpace: minSep * 0.78 });
    }

    // 3b. Dedicated Staggered Mid-Height Pines & Saplings filling the SE Meadow (east riverbank south of cabin path)
    //     plus bare NW/outer-left floor strips & foreground right-45 flanks
    const fillGroves: Array<{ x: number; z: number; h: number; w: number }> = [
      // SE Meadow staggered mid-height pines & saplings (x: 11..38, z: -2..38)
      { x: 11.5, z: -1.5, h: 0.56, w: 0.76 },
      { x: 14.8, z: -3.2, h: 0.72, w: 0.88 },
      { x: 19.6, z: -1.8, h: 0.64, w: 0.82 },
      { x: 24.4, z: 0.5, h: 0.76, w: 0.92 },
      { x: 21.8, z: 5.8, h: 0.54, w: 0.74 },
      { x: 11.2, z: 9.8, h: 0.52, w: 0.72 },
      { x: 18.6, z: 11.2, h: 0.62, w: 0.80 },
      { x: 25.5, z: 10.6, h: 0.68, w: 0.84 },
      { x: 31.2, z: 7.4, h: 0.82, w: 0.94 },
      { x: 35.8, z: 3.5, h: 0.96, w: 1.02 },
      { x: 14.2, z: 16.4, h: 0.58, w: 0.78 },
      { x: 21.2, z: 17.8, h: 0.60, w: 0.80 },
      { x: 16.8, z: 23.2, h: 0.64, w: 0.82 },
      { x: 24.8, z: 25.4, h: 0.62, w: 0.80 },
      { x: 12.6, z: 28.4, h: 0.70, w: 0.86 },
      { x: 19.4, z: 31.8, h: 0.66, w: 0.84 },
      { x: 14.5, z: 36.5, h: 0.74, w: 0.88 },
      { x: 26.2, z: 37.8, h: 0.78, w: 0.92 },
      { x: 34.4, z: 15.2, h: 0.84, w: 0.94 },
      { x: 38.6, z: 21.4, h: 0.92, w: 1.00 },
      // Foreground right-45 lawn & NW floor edge saplings (visible in 03 & 05)
      { x: -12.8, z: 15.6, h: 0.52, w: 0.74 },
      { x: -16.4, z: 11.8, h: 0.66, w: 0.82 },
      { x: -19.8, z: 6.4, h: 0.74, w: 0.88 },
      { x: -21.5, z: 16.8, h: 0.82, w: 0.92 },
      { x: -24.2, z: 2.5, h: 0.62, w: 0.80 },
      { x: -29.5, z: -2.4, h: 0.88, w: 0.96 },
      { x: -32.0, z: 11.5, h: 0.76, w: 0.88 },
      { x: -36.5, z: -24.5, h: 0.84, w: 0.94 },
      { x: -42.5, z: -12.0, h: 0.92, w: 0.98 }
    ];
    fillGroves.forEach((fg, idx) => {
      if (placed < coreTreeCount && isTreeAllowed(fg.x, fg.z, true) && hasSpace(fg.x, fg.z, 1.8)) {
        placeSinglePine(fg.x, fg.z, 7900 + idx * 19, fg.h, fg.w, 0.09);
        placedTrees.push({ x: fg.x, z: fg.z, minSpace: 1.8 });
      }
    });

    // 4. Dense Waterfall-Flanking & Outer Foothill Conifer Belt (r = 136..192m)
    //    bridging the valley floor smoothly onto the mountain foothill ridges
    for (let f = 0; placed < treeCount && f < foothillTreeCount * 4; f++) {
      const seedIdx = 6200 + f;
      let x = 0;
      let z = 0;
      if (f < 80) {
        const side = f % 2 === 0 ? -1 : 1;
        x = wfX + side * (13.5 + pseudoRand(seedIdx * 2.13) * 44.0);
        z = -102.0 - pseudoRand(seedIdx * 4.71) * 42.0;
      } else {
        const tRing = pseudoRand(seedIdx * 2.37);
        const r = 136.0 + tRing * 56.0;
        const theta = f * goldenAngle + (pseudoRand(seedIdx * 1.71) - 0.5) * 0.52;
        x = r * Math.cos(theta);
        z = r * Math.sin(theta);
      }

      if (Math.hypot(x - wfX, z + 138.0) < 15.5) continue;
      if (Math.abs(x - getStreamCenterX(z)) < 8.5) continue;
      if (!isTreeAllowed(x, z)) continue;

      const hScale = 1.05 + pseudoRand(seedIdx * 3.9) * 1.02;
      const wScale = 0.96 + pseudoRand(seedIdx * 6.1) * 0.44;
      placeSinglePine(x, z, seedIdx, hScale, wScale, 0.08);
    }

    trunkGeo.setAttribute('aTreeData', new THREE.InstancedBufferAttribute(trunkTreeData, 4));
    boughGeo.setAttribute('aTreeData', new THREE.InstancedBufferAttribute(boughTreeData, 4));
    boughGeo.setAttribute('aBoughData', new THREE.InstancedBufferAttribute(boughMetaData, 4));

    trunkMesh.count = placed;
    boughMesh.count = boughIdx;
    trunkMesh.instanceMatrix.needsUpdate = true;
    boughMesh.instanceMatrix.needsUpdate = true;
    if (boughMesh.instanceColor) boughMesh.instanceColor.needsUpdate = true;

    this.scene.add(trunkMesh);
    this.scene.add(boughMesh);
    return treeRoots;
  }

export function buildEntryFramingBoughsAndLanterns(this: MistyForestScene, pineBark: PbrTextureSet, riverGranite: PbrTextureSet, timberBeam: PbrTextureSet): void {
    const group = new THREE.Group();
    group.name = 'EntryFramingBoughsAndLanterns';

    const barkParts: THREE.BufferGeometry[] = [];
    const cedarParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];
    const boughCards: THREE.BufferGeometry[] = [];

    const spawnGroundY = getMistyForestHeight(-4, 14);
    const frameSides: Array<{
      pts: THREE.Vector3[];
      lanternPos: THREE.Vector3;
      boughYaw: number;
      seed: number;
    }> = [
      {
        // Upper-left corner overhanging cedar bough emerging directly from grounded cathedral cedar (-11.4, 6.2)
        pts: [
          new THREE.Vector3(-11.4, getMistyForestHeight(-11.4, 6.2) + 5.9, 6.2),
          new THREE.Vector3(-9.8, spawnGroundY + 5.15, 6.6),
          new THREE.Vector3(-8.2, spawnGroundY + 4.78, 7.0),
          new THREE.Vector3(-7.0, spawnGroundY + 4.92, 7.1)
        ],
        lanternPos: new THREE.Vector3(-8.2, spawnGroundY + 4.14, 7.0),
        boughYaw: 1.95,
        seed: 71.3
      },
      {
        // Upper-right corner overhanging cedar bough emerging directly from grounded cathedral cedar (7.8, 3.2)
        pts: [
          new THREE.Vector3(7.8, getMistyForestHeight(7.8, 3.2) + 6.4, 3.2),
          new THREE.Vector3(6.2, spawnGroundY + 5.85, 3.9),
          new THREE.Vector3(4.6, spawnGroundY + 5.42, 4.6),
          new THREE.Vector3(3.6, spawnGroundY + 5.56, 4.9)
        ],
        lanternPos: new THREE.Vector3(4.6, spawnGroundY + 4.78, 4.6),
        boughYaw: -2.18,
        seed: 83.9
      }
    ];

    const bCardBase = this.createConiferBoughCardGeometry(1.45, 1.85);
    const bMat4 = new THREE.Matrix4();
    const bPos = new THREE.Vector3();
    const bQuat = new THREE.Quaternion();
    const bScl = new THREE.Vector3();

    frameSides.forEach((side, idx) => {
      // Anchor each overhanging bough directly to a real grounded cedar trunk at pts[0]
      // so it can never appear as a severed/floating branch from any camera angle.
      const anchorX = side.pts[0].x;
      const anchorZ = side.pts[0].z;
      const anchorGroundY = getMistyForestHeight(anchorX, anchorZ);
      const trunkTopY = Math.max(side.pts[0].y + 3.8, anchorGroundY + 9.5);
      const trunkPts = [
        new THREE.Vector3(anchorX, anchorGroundY - 0.6, anchorZ),
        new THREE.Vector3(anchorX + (idx === 0 ? -0.08 : 0.08), anchorGroundY + (trunkTopY - anchorGroundY) * 0.35, anchorZ),
        new THREE.Vector3(anchorX, side.pts[0].y, anchorZ),
        new THREE.Vector3(anchorX + (idx === 0 ? 0.06 : -0.06), trunkTopY, anchorZ)
      ];
      const anchorTrunk = createPineTubeGeometry(trunkPts, 0.34, 0.08, 10, 8, {
        furrowAmp: 0.12,
        mossHeightRatio: 0.55,
        rootAoRatio: 0.25,
        uvScaleU: 1.8,
        uvScaleV: 3.2,
        seed: side.seed + 17.1
      });
      barkParts.push(anchorTrunk);

      const boughTube = createPineTubeGeometry(side.pts, 0.14, 0.04, 8, 8, {
        furrowAmp: 0.09,
        mossHeightRatio: 0.92,
        rootAoRatio: 0.12,
        uvScaleU: 1.5,
        uvScaleV: 1.8,
        seed: side.seed
      });
      barkParts.push(prepareForMerge(boughTube, undefined, true));
      boughTube.dispose();

      // Wispy needle sprays draping along the overhanging limb
      for (let k = 0; k < 5; k++) {
        const t = 0.25 + k * 0.17;
        const pt = new THREE.CatmullRomCurve3(side.pts).getPointAt(t);
        const sideSign = k % 2 === 0 ? 1 : -1;
        bPos.set(pt.x, pt.y - 0.06, pt.z);
        bQuat.setFromEuler(
          new THREE.Euler(0.28 + (k % 2) * 0.14, side.boughYaw + sideSign * 0.55, sideSign * 0.18, 'YXZ')
        );
        const s = 0.85 + (4 - k) * 0.14;
        bScl.set(s, s, s * 1.15);
        bMat4.compose(bPos, bQuat, bScl);
        const card = prepareForMerge(bCardBase, bMat4);
        const vCount = card.attributes.position.count;
        const treeAttr = new Float32Array(vCount * 4);
        const metaAttr = new Float32Array(vCount * 4);
        for (let v = 0; v < vCount; v++) {
          treeAttr[v * 4] = side.pts[0].x;
          treeAttr[v * 4 + 1] = side.pts[0].z;
          treeAttr[v * 4 + 2] = 1.1;
          treeAttr[v * 4 + 3] = idx * 2.1;
          metaAttr[v * 4] = 0.65;
          metaAttr[v * 4 + 1] = 0.72;
          metaAttr[v * 4 + 2] = 5;
          metaAttr[v * 4 + 3] = k * 0.9;
        }
        card.setAttribute('aTreeData', new THREE.BufferAttribute(treeAttr, 4));
        card.setAttribute('aBoughData', new THREE.BufferAttribute(metaAttr, 4));
        boughCards.push(card);
      }

      // Hanging warm timber/stone lantern suspended beneath the overhanging bough
      const lp = side.lanternPos;
      const chainTopY = lp.y + 0.66;
      const chain = new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6);
      chain.translate(lp.x, (chainTopY + lp.y + 0.22) * 0.5, lp.z);
      stoneParts.push(prepareForMerge(chain));
      chain.dispose();

      // Carved granite pagoda cap & base collar
      const capA = new THREE.CylinderGeometry(0.14, 0.34, 0.15, 6);
      capA.translate(lp.x, lp.y + 0.23, lp.z);
      stoneParts.push(prepareForMerge(capA));
      capA.dispose();

      const capB = new THREE.CylinderGeometry(0.32, 0.36, 0.06, 6);
      capB.translate(lp.x, lp.y + 0.14, lp.z);
      stoneParts.push(prepareForMerge(capB));
      capB.dispose();

      const base = new THREE.CylinderGeometry(0.24, 0.18, 0.10, 6);
      base.translate(lp.x, lp.y - 0.18, lp.z);
      stoneParts.push(prepareForMerge(base));
      base.dispose();

      // 4 dark cedar lantern struts + glowing amber shoji core
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
        const post = new THREE.BoxGeometry(0.04, 0.28, 0.04);
        post.translate(lp.x + Math.cos(ang) * 0.14, lp.y, lp.z + Math.sin(ang) * 0.14);
        cedarParts.push(prepareForMerge(post));
        post.dispose();
      }

      const glow = new THREE.BoxGeometry(0.20, 0.24, 0.20);
      glow.translate(lp.x, lp.y, lp.z);
      glowParts.push(prepareForMerge(glow));
      glow.dispose();

      const pt = new THREE.PointLight('#ffb658', 1.85, 11.0, 1.8);
      pt.position.copy(lp);
      group.add(pt);
      this.lanternPointLights.push(pt);
    });
    bCardBase.dispose();

    const barkMat = new THREE.MeshStandardMaterial({
      map: pineBark.map,
      normalMap: pineBark.normalMap,
      normalScale: new THREE.Vector2(1.75, 1.75),
      roughnessMap: pineBark.roughnessMap,
      roughness: 1.0,
      aoMap: pineBark.aoMap,
      vertexColors: true
    });
    this.applyWorldMossAndDampness(barkMat, {
      mossAmount: 0.78,
      dampYScale: 0.2,
      wetStreamFactor: 0.1,
      cacheKey: 'misty-entry-bough-bark-v1'
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      map: riverGranite.map,
      normalMap: riverGranite.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: riverGranite.roughnessMap,
      color: '#6e726c',
      roughness: 0.88,
      metalness: 0.0
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.5,
      dampYScale: 0.3,
      wetStreamFactor: 0.0,
      cacheKey: 'misty-entry-hanging-stone-v1'
    });

    const cedarMat = new THREE.MeshStandardMaterial({
      color: '#5a3a24',
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 0.86
    });

    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe8ad',
      emissive: new THREE.Color('#ffaa36'),
      emissiveIntensity: 2.35,
      roughness: 0.25
    });

    const attachMerged = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attachMerged(barkParts, barkMat, 'EntryOverhangingCedarLimbs');
    attachMerged(stoneParts, stoneMat, 'EntryHangingLanternStone');
    attachMerged(cedarParts, cedarMat, 'EntryHangingLanternCedar');
    attachMerged(glowParts, glowMat, 'EntryHangingLanternGlow', false);

    if (boughCards.length > 0 && this.coniferBoughHandle) {
      const mergedFoliage = mergeGeometries(boughCards, false);
      boughCards.forEach((g) => g.dispose());
      if (mergedFoliage) {
        const fMesh = new THREE.Mesh(mergedFoliage, this.coniferBoughHandle.material);
        fMesh.name = 'EntryOverhangingCedarFoliage';
        fMesh.castShadow = true;
        fMesh.receiveShadow = true;
        group.add(fMesh);
      }
    }

    this.scene.add(group);
  }
