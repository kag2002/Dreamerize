import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SpaceConfig } from '../../../../../shared/types/space';
import { createGrassSwayMaterial } from '../../../shaders/grassSwayShader';
import { createStarryGroundMaterial } from '../../../shaders/starryGroundShader';
import {
  StarryNightScene,
  getStarryNightLandscapeHeight
} from '../StarryNightScene';
import {
  getDistanceToCarriageLane,
  getDistanceToDryStoneWalls,
  getDistanceToMoulinPath,
  getStreamCenterX,
  getTownRoadCenterX
} from '../starryNightTownBuilder';

export function buildTerrain(this: StarryNightScene, renderer?: THREE.WebGLRenderer): void {
    const width = 220;
    const depth = 220;
    const segments = 128;

    const terrainGeo = new THREE.PlaneGeometry(width, depth, segments, segments);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const R_TERRAIN = 114.0;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const maxAbs = Math.max(Math.abs(x), Math.abs(z));
      let wx = x;
      let wz = z;
      if (maxAbs > 74) {
        const tEdge = Math.min(1, (maxAbs - 74) / (110 - 74));
        const smoothT = tEdge * tEdge * (3 - 2 * tEdge);
        const rEuclid = Math.hypot(x, z) || 1;
        const scaleToCircle = (maxAbs * (R_TERRAIN / 110)) / rEuclid;
        wx = THREE.MathUtils.lerp(x, x * scaleToCircle, smoothT);
        wz = THREE.MathUtils.lerp(z, z * scaleToCircle, smoothT);
      }
      const y = getStarryNightLandscapeHeight(wx, wz);
      posAttr.setXYZ(i, wx, y, wz);
    }
    terrainGeo.computeVertexNormals();

    // 256x256 procedural PBR soil, turf, dry pine-straw litter & limestone grit micro-detail texture
    const hasDom = typeof document !== 'undefined';
    const dSize = hasDom ? 256 : 32;
    const texData = new Uint8Array(dSize * dSize * 4);
    let ds = 7919;
    const dRand = () => {
      ds = (ds * 1664525 + 1013904223) >>> 0;
      return ds / 4294967296;
    };
    for (let y = 0; y < dSize; y++) {
      for (let x = 0; x < dSize; x++) {
        const idx = (y * dSize + x) * 4;
        const nCoarse = Math.sin((x / dSize) * Math.PI * 6.0) * Math.cos((y / dSize) * Math.PI * 6.0);
        const nMid = Math.sin((x / dSize) * Math.PI * 18.0 + nCoarse) * Math.cos((y / dSize) * Math.PI * 16.0);
        const grain = dRand();
        const strawFlecks = grain > 0.92 ? 28 : grain < 0.10 ? -28 : 0;
        const base = 185 + nCoarse * 18 + nMid * 14 + (grain - 0.5) * 44 + strawFlecks;
        const val = Math.max(85, Math.min(255, Math.round(base)));
        texData[idx] = val;
        texData[idx + 1] = Math.max(85, Math.min(255, val + (strawFlecks > 0 ? 6 : 0)));
        texData[idx + 2] = Math.max(80, Math.min(255, val - (strawFlecks > 0 ? 10 : 0)));
        texData[idx + 3] = 255;
      }
    }
    const detailTex = new THREE.DataTexture(texData, dSize, dSize, THREE.RGBAFormat);
    detailTex.wrapS = THREE.RepeatWrapping;
    detailTex.wrapT = THREE.RepeatWrapping;
    detailTex.magFilter = THREE.LinearFilter;
    detailTex.minFilter = THREE.LinearMipmapLinearFilter;
    detailTex.generateMipmaps = true;
    detailTex.needsUpdate = true;
    if (renderer && typeof renderer.initTexture === 'function') {
      try {
        renderer.initTexture(detailTex);
      } catch { }
    }

    this.groundMaterial = createStarryGroundMaterial(
      new THREE.Vector3(115, 125, -165),
      detailTex,
      this.sharedCobblePbr ?? undefined
    );

    const terrainMesh = new THREE.Mesh(terrainGeo, this.groundMaterial);
    terrainMesh.name = 'UndulatingHillTerrain';
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // Seamless 360° rolling Provençal foothill skirt closing circular perimeter r=114 smoothly to r=296
    const angSegs = 128;
    const radSegs = 14;
    const stride = radSegs + 1;
    const skirtPositions: number[] = [];
    const skirtUvs: number[] = [];
    const skirtIndices: number[] = [];

    for (let ia = 0; ia <= angSegs; ia++) {
      const theta = (ia / angSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const rInner = R_TERRAIN - 0.8;
      const rEdge = R_TERRAIN;
      const rOuter = 296.0;
      const yEdge = getStarryNightLandscapeHeight(rEdge * cosT, rEdge * sinT);
      const az = Math.atan2(cosT, -sinT);
      const northBias = 0.5 + 0.5 * Math.cos(az);
      const hillRoll =
        10.5 +
        northBias * 11.0 +
        4.2 * Math.sin(az * 3.0 + 0.5) +
        2.8 * Math.cos(az * 5.0 - 1.1) +
        1.6 * Math.sin(az * 9.0 + 0.3);

      for (let ir = 0; ir <= radSegs; ir++) {
        const t = ir / radSegs;
        let r: number;
        let y: number;
        if (ir === 0) {
          r = rInner;
          y = getStarryNightLandscapeHeight(r * cosT, r * sinT) - 0.16;
        } else if (ir === 1) {
          r = rEdge;
          y = yEdge;
        } else {
          const u = (ir - 1) / (radSegs - 1);
          const smoothU = u * u * (3 - 2 * u);
          r = rEdge + (rOuter - rEdge) * (0.35 * smoothU + 0.65 * u);
          const risePhase = Math.sin(Math.min(1, u * 1.18) * Math.PI * 0.65);
          const outerDrop = Math.pow(Math.max(0, (u - 0.72) / 0.28), 1.6) * 16.0;
          y = yEdge * (1.0 - smoothU) + hillRoll * risePhase - outerDrop;
        }
        skirtPositions.push(r * cosT, y, r * sinT);
        skirtUvs.push(ia / angSegs, t);
      }
    }

    for (let ia = 0; ia < angSegs; ia++) {
      for (let ir = 0; ir < radSegs; ir++) {
        const a = ia * stride + ir;
        const b = (ia + 1) * stride + ir;
        const c = (ia + 1) * stride + ir + 1;
        const d = ia * stride + ir + 1;
        skirtIndices.push(a, b, c, a, c, d);
      }
    }

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
    skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();
    skirtGeo.computeBoundingSphere();

    const skirtMesh = new THREE.Mesh(skirtGeo, this.groundMaterial);
    skirtMesh.name = 'TerrainHorizonSkirt';
    skirtMesh.receiveShadow = true;
    this.scene.add(skirtMesh);
  }

export function buildNightGrass(this: StarryNightScene, config?: SpaceConfig): void {
    const count = 36000;
    // Supple 8-blade curved botanical meadow tuft (4-segment arching blades with natural droop — zero stiff V-spikes!)
    const bladeParts: THREE.BufferGeometry[] = [];
    const bladeSpecs: Array<{ ox: number; oz: number; rotY: number; lean: number; droop: number; h: number; w: number }> = [
      { ox: 0.0, oz: 0.0, rotY: 0.15, lean: 0.18, droop: 0.03, h: 0.44, w: 0.048 },
      { ox: -0.05, oz: 0.04, rotY: 1.05, lean: 0.24, droop: 0.05, h: 0.38, w: 0.044 },
      { ox: 0.06, oz: 0.03, rotY: 1.95, lean: 0.21, droop: 0.04, h: 0.42, w: 0.046 },
      { ox: -0.04, oz: -0.05, rotY: 2.85, lean: 0.26, droop: 0.06, h: 0.34, w: 0.042 },
      { ox: 0.05, oz: -0.04, rotY: 3.75, lean: 0.20, droop: 0.04, h: 0.40, w: 0.045 },
      { ox: -0.07, oz: -0.01, rotY: 4.55, lean: 0.28, droop: 0.07, h: 0.30, w: 0.040 },
      { ox: 0.02, oz: 0.07, rotY: 5.35, lean: 0.23, droop: 0.05, h: 0.36, w: 0.042 },
      { ox: -0.01, oz: -0.07, rotY: 5.95, lean: 0.17, droop: 0.03, h: 0.46, w: 0.046 }
    ];
    for (const sp of bladeSpecs) {
      const w0 = sp.w;
      const w1 = sp.w * 0.78;
      const w2 = sp.w * 0.50;
      const w3 = sp.w * 0.22;
      const h = sp.h;
      const l1 = sp.lean * 0.16;
      const l2 = sp.lean * 0.46;
      const l3 = sp.lean * 0.80;
      const l4 = sp.lean;
      const pos = new Float32Array([
        -w0 * 0.5, 0.0, 0.0,
         w0 * 0.5, 0.0, 0.0,
        -w1 * 0.5, 0.28 * h, l1,
         w1 * 0.5, 0.28 * h, l1,
        -w2 * 0.5, 0.58 * h, l2,
         w2 * 0.5, 0.58 * h, l2,
        -w3 * 0.5, 0.84 * h - sp.droop * 0.4, l3,
         w3 * 0.5, 0.84 * h - sp.droop * 0.4, l3,
        0.0, h - sp.droop, l4
      ]);
      const nrm = new Float32Array([
        0, 0.28, 0.96, 0, 0.28, 0.96,
        0, 0.40, 0.92, 0, 0.40, 0.92,
        0, 0.55, 0.84, 0, 0.55, 0.84,
        0, 0.72, 0.69, 0, 0.72, 0.69,
        0, 0.84, 0.54
      ]);
      const uvs = new Float32Array([
        0.0, 0.0, 1.0, 0.0,
        0.06, 0.28, 0.94, 0.28,
        0.16, 0.58, 0.84, 0.58,
        0.30, 0.84, 0.70, 0.84,
        0.5, 1.0
      ]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 7, 4, 7, 6, 6, 7, 8]);
      g.rotateY(sp.rotY);
      g.translate(sp.ox, 0, sp.oz);
      bladeParts.push(g.toNonIndexed());
      g.dispose();
    }
    const bladeGeo = mergeGeometries(bladeParts, false)!;
    bladeParts.forEach((g) => g.dispose());
    bladeGeo.computeBoundingSphere();

    this.nightGrassMaterial = createGrassSwayMaterial({
      windSpeed: config?.wind?.speed ?? 1.5,
      windDirection: [0.8, 0.5],
      windStrength: (config?.wind?.swayIntensity ?? 0.4) * 0.85,
      gustiness: config?.wind?.gustiness ?? 0.35,
      baseColor: '#091b18',
      tipColor: '#215442',
      sunDirection: [115, 125, -165]
    });

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.nightGrassMaterial, count);
    grassMesh.name = 'InstancedNightGrass';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    for (let i = 0; placed < count && i < count * 2.8; i++) {
      const j1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1.0;
      const j2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1.0;

      // Dense inner/midground meadow (0.6..64m) + noise-feathered outer meadow clumps to 100m (zero cutoff ring!)
      const isOuterFeathered = i % 5 === 0;
      const rRatio = Math.pow((i + j1) / (count * 1.6), isOuterFeathered ? 0.52 : 0.72);
      const r = 0.6 + rRatio * (isOuterFeathered ? 98.0 : 64.0);
      const theta = i * goldenAngle + (j2 - 0.5) * 0.45;
      const x = r * Math.cos(theta) + (j1 - 0.5) * 1.1;
      const z = r * Math.sin(theta) + (j2 - 0.5) * 1.1;

      // Clear cobblestone path, plaza, church forecourt, Moulin courtyard/path, carriage boulevard, dry-stone walls, cypresses, bories & stream
      if (Math.abs(x - getTownRoadCenterX(z)) < 2.45) continue;
      if (Math.abs(x - getStreamCenterX(z)) < 3.35) continue;
      if (getDistanceToDryStoneWalls(x, z) < 0.95) continue;
      if (getDistanceToCarriageLane(x, z) < 2.50) continue;
      if (getDistanceToMoulinPath(x, z) < 1.85) continue;
      const viaductZ = -66.5 - 3.5 * Math.cos(x * 0.025);
      if (Math.abs(z - viaductZ) < 2.4) continue;
      if (x >= -17.0 && x <= 11.5 && z >= -32.8 && z <= -16.4) continue;
      if (x >= 3.4 && x <= 14.6 && z >= -57.8 && z <= -38.8) continue;
      if (Math.hypot(x - 32.5, z + 10.5) < 5.5) continue;
      if (Math.hypot(x + 32.0, z - 12.0) < 3.4) continue;
      if (Math.hypot(x - 38.0, z + 36.0) < 3.4) continue;
      if (Math.hypot(x + 62.0, z - 26.0) < 3.4) continue;
      if (Math.hypot(x - 64.0, z + 52.0) < 3.4) continue;
      if (Math.hypot(x - (getTownRoadCenterX(7.2) + 2.55), z - 7.2) < 1.2) continue;
      if (Math.hypot(x + 16.0, z - 14.0) < 2.4) continue;
      if (Math.hypot(x - 29.0, z - 14.0) < 2.4) continue;
      if (Math.hypot(x + 19.0, z + 14.5) < 2.6) continue;
      if (Math.hypot(x + 34.5, z + 5.5) < 2.1) continue;
      if (Math.hypot(x + 45.0, z + 16.0) < 1.9) continue;

      const y = getStarryNightLandscapeHeight(x, z);
      pos.set(x, y - 0.03, z);
      quat.setFromAxisAngle(upAxis, j1 * Math.PI * 2);
      const patchScale = 0.80 + 0.42 * (0.5 + 0.5 * Math.sin(x * 0.14 + z * 0.11));
      const sy = (0.64 + j2 * 0.58) * patchScale;
      scale.set(1.05 + j1 * 0.45, sy, 1.05 + j2 * 0.45);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);

      if (placed % 8 === 0) {
        col.set('#647644'); // moonlit dry-sage olive glint
      } else if (placed % 4 === 0) {
        col.set('#3e6a92'); // cool moonlight cobalt reflection
      } else if (placed % 5 === 0) {
        col.set('#345f58'); // deep teal-sage turf
      } else {
        col.set('#467858'); // lush nocturnal viridian-meadow
      }
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);
  }
