import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createGrassSwayMaterial } from '../../../shaders/grassSwayShader';
import {
  createFernFrondAtlasTexture,
  createFernMaterial,
  createUnderstoryShrubAtlasTexture,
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
  pseudoRand
} from '../MistyForestScene';

export function createSculptedFernGeometry(this: MistyForestScene): THREE.BufferGeometry {
    const frondCount = 8;
    const segs = 5;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let f = 0; f < frondCount; f++) {
      const angle = (f / frondCount) * Math.PI * 2 + (pseudoRand(f * 3.1) - 0.5) * 0.42;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const perpX = -sinA;
      const perpZ = cosA;

      // Vary inner upright shoots vs outer gracefully arching fronds
      const isInnerFrond = f % 3 === 0;
      const frondLen = (isInnerFrond ? 0.58 : 0.78) + pseudoRand(f * 7.7) * 0.34;
      const archHeight = (isInnerFrond ? 0.52 : 0.34) + pseudoRand(f * 5.3) * 0.18;
      const droopFactor = isInnerFrond ? 0.08 : 0.24;
      const maxWidth = 0.29 + pseudoRand(f * 2.9) * 0.06;
      const baseVertex = positions.length / 3;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const reach = t * frondLen;
        const archY = Math.sin(t * Math.PI * 0.74) * archHeight + t * 0.09 - t * t * droopFactor;
        const cx = cosA * reach;
        const cz = sinA * reach;
        const halfW = maxWidth;

        positions.push(
          cx - perpX * halfW, archY + 0.03, cz - perpZ * halfW,
          cx, archY, cz,
          cx + perpX * halfW, archY + 0.03, cz + perpZ * halfW
        );
        normals.push(
          -perpX * 0.25, 0.96, -perpZ * 0.25,
          0, 1, 0,
          perpX * 0.25, 0.96, perpZ * 0.25
        );
        uvs.push(
          0.0, t,
          0.5, t,
          1.0, t
        );
      }

      for (let s = 0; s < segs; s++) {
        const r0 = baseVertex + s * 3;
        const r1 = baseVertex + (s + 1) * 3;
        indices.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
        indices.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

export function buildFallenNurseLogs(this: MistyForestScene, oakBark: PbrTextureSet): Array<{ x: number; y: number; z: number }> {
    const logSpecs = [
      { x: -6.8, z: 4.5, len: 5.4, r0: 0.38, r1: 0.22, yaw: 0.48 },
      { x: -11.8, z: -14.5, len: 6.2, r0: 0.42, r1: 0.24, yaw: 1.92 },
      { x: 6.2, z: -12.8, len: 5.0, r0: 0.34, r1: 0.20, yaw: -0.75 },
      { x: 7.4, z: -26.5, len: 6.6, r0: 0.44, r1: 0.25, yaw: 2.45 },
      { x: -13.2, z: 18.2, len: 5.6, r0: 0.39, r1: 0.21, yaw: 0.92 },
      // Outer glade mossy nurse logs across the expanded forest belts
      { x: -42.0, z: 48.0, len: 6.4, r0: 0.43, r1: 0.24, yaw: 0.64 },
      { x: 40.5, z: 44.0, len: 5.8, r0: 0.40, r1: 0.22, yaw: 2.18 },
      { x: -38.5, z: -52.0, len: 6.2, r0: 0.41, r1: 0.23, yaw: -0.88 },
      { x: 38.0, z: -58.0, len: 5.6, r0: 0.38, r1: 0.21, yaw: 1.45 },
      { x: -14.0, z: 68.0, len: 6.0, r0: 0.42, r1: 0.23, yaw: 0.32 },
      { x: -58.0, z: -22.0, len: 6.5, r0: 0.44, r1: 0.25, yaw: 1.15 },
      { x: 56.0, z: -28.0, len: 6.2, r0: 0.41, r1: 0.22, yaw: -0.55 },
      { x: -64.0, z: 24.0, len: 6.8, r0: 0.45, r1: 0.24, yaw: 2.05 },
      { x: 62.0, z: 22.0, len: 6.0, r0: 0.40, r1: 0.22, yaw: 0.42 },
      { x: -52.0, z: -76.0, len: 6.4, r0: 0.43, r1: 0.24, yaw: -1.35 },
      { x: 54.0, z: -72.0, len: 6.2, r0: 0.42, r1: 0.23, yaw: 0.85 },
      { x: -24.0, z: -72.0, len: 5.6, r0: 0.38, r1: 0.20, yaw: 2.55 },
      { x: 26.0, z: 66.0, len: 5.9, r0: 0.41, r1: 0.22, yaw: -1.05 },
      // SE Meadow, NW floor & foreground right-45 mossy nurse logs
      { x: 13.5, z: 14.5, len: 5.2, r0: 0.36, r1: 0.19, yaw: 0.72 },
      { x: 22.0, z: 20.5, len: 5.8, r0: 0.40, r1: 0.22, yaw: -0.44 },
      { x: 18.5, z: 32.0, len: 5.4, r0: 0.38, r1: 0.20, yaw: 1.88 },
      { x: -16.8, z: 12.2, len: 4.8, r0: 0.34, r1: 0.18, yaw: 1.15 },
      { x: -34.0, z: -8.0, len: 6.0, r0: 0.42, r1: 0.23, yaw: 0.28 }
    ];

    const logParts: THREE.BufferGeometry[] = [];
    const logAnchors: Array<{ x: number; y: number; z: number }> = [];

    logSpecs.forEach((spec, idx) => {
      const cosY = Math.cos(spec.yaw);
      const sinY = Math.sin(spec.yaw);
      const halfL = spec.len * 0.5;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4;
        const along = (t - 0.5) * spec.len;
        const wx = spec.x + cosY * along;
        const wz = spec.z + sinY * along;
        const wy = getMistyForestHeight(wx, wz) + spec.r0 * (0.52 - t * 0.14);
        pts.push(new THREE.Vector3(wx, wy, wz));
      }

      const logTube = createPineTubeGeometry(pts, spec.r0, spec.r1, 10, 10, {
        furrowAmp: 0.10,
        buttressFluting: 0.35,
        mossHeightRatio: 0.65,
        rootAoRatio: 0.15,
        uvScaleU: 1.8,
        uvScaleV: 2.2,
        seed: 12.4 + idx * 2.1
      });
      logParts.push(prepareForMerge(logTube, undefined, true));
      logTube.dispose();

      // Broken stubby branch & upturned root flare
      const midPt = pts[2];
      const stubYaw = spec.yaw + (idx % 2 === 0 ? 0.85 : -0.85);
      const stubTube = createPineTubeGeometry(
        [
          midPt.clone(),
          new THREE.Vector3(midPt.x + Math.cos(stubYaw) * 0.65, midPt.y + 0.58, midPt.z + Math.sin(stubYaw) * 0.65)
        ],
        0.13,
        0.05,
        6,
        3,
        { furrowAmp: 0.06, mossHeightRatio: 0.3, rootAoRatio: 0.0, uvScaleU: 1.6, uvScaleV: 0.8, seed: 18.2 + idx }
      );
      logParts.push(prepareForMerge(stubTube, undefined, true));
      stubTube.dispose();

      const rootPt = pts[0];
      for (let r = 0; r < 2; r++) {
        const rAng = spec.yaw + Math.PI + (r === 0 ? 0.55 : -0.55);
        const rootGeo = createPineTubeGeometry(
          [
            rootPt.clone(),
            new THREE.Vector3(rootPt.x + Math.cos(rAng) * 0.72, rootPt.y + 0.25 - r * 0.12, rootPt.z + Math.sin(rAng) * 0.72)
          ],
          0.16,
          0.04,
          6,
          3,
          { furrowAmp: 0.08, mossHeightRatio: 0.5, rootAoRatio: 0.0, uvScaleU: 1.8, uvScaleV: 0.8, seed: 22.1 + idx + r }
        );
        logParts.push(prepareForMerge(rootGeo, undefined, true));
        rootGeo.dispose();
      }

      logAnchors.push({ x: spec.x, y: getMistyForestHeight(spec.x, spec.z), z: spec.z });
      logAnchors.push({ x: spec.x + cosY * halfL * 0.6, y: getMistyForestHeight(spec.x, spec.z), z: spec.z + sinY * halfL * 0.6 });
    });

    const mergedLogs = mergeGeometries(logParts, false)!;
    logParts.forEach((g) => g.dispose());

    const logMat = new THREE.MeshStandardMaterial({
      map: oakBark.map,
      normalMap: oakBark.normalMap,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: oakBark.roughnessMap,
      roughness: 1.0,
      aoMap: oakBark.aoMap,
      aoMapIntensity: 0.92,
      vertexColors: true
    });
    this.applyWorldMossAndDampness(logMat, {
      mossAmount: 0.86,
      dampYScale: 1.35,
      wetStreamFactor: 0.60,
      cacheKey: 'misty-nurse-logs-pbr-v1'
    });
    applyWorldSpaceWeathering(logMat, {
      macroScale: 0.35,
      mossHeight: 0.85,
      mossColor: '#2f6422',
      dampRoughness: 0.32,
      dirtTint: '#362a1d'
    });

    const logMesh = new THREE.Mesh(mergedLogs, logMat);
    logMesh.name = 'FallenMossyNurseLogs';
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;
    this.scene.add(logMesh);

    return logAnchors;
  }

export function buildForestStumps(this: MistyForestScene, pineBark: PbrTextureSet): void {
    const stumpSpots: Array<[number, number, number]> = [
      [-8.5, 16.5, 0.42],
      [6.8, 12.4, 0.38],
      [-15.2, -1.5, 0.48],
      [11.2, -11.8, 0.40],
      [-10.4, -18.5, 0.44],
      [14.8, 17.2, 0.36],
      [-21.5, 8.5, 0.45],
      [19.2, -2.5, 0.42],
      [-34.0, 28.0, 0.46],
      [26.5, 18.0, 0.39],
      [-28.0, -34.0, 0.44],
      [24.0, -38.0, 0.41],
      [-42.0, 42.0, 0.46],
      [38.0, 38.0, 0.42],
      [-36.0, -48.0, 0.45],
      [36.0, -52.0, 0.40],
      [-12.0, 44.0, 0.43],
      [14.0, 46.0, 0.39],
      [-55.0, -18.0, 0.44],
      [54.0, -24.0, 0.42],
      [-60.0, 20.0, 0.46],
      [58.0, 18.0, 0.41],
      [-48.0, -72.0, 0.45],
      [48.0, -68.0, 0.43],
      [-26.0, -68.0, 0.40],
      [24.0, -66.0, 0.38],
      // SE Meadow & foreground right-45 / NW mossy stumps
      [12.2, 8.2, 0.38],
      [21.4, 14.6, 0.41],
      [16.5, 24.5, 0.40],
      [25.2, 29.0, 0.39],
      [-14.5, 11.4, 0.37],
      [-21.0, 4.2, 0.42],
      [-32.5, -14.0, 0.43]
    ];

    const parts: THREE.BufferGeometry[] = [];
    stumpSpots.forEach(([sx, sz, rad], idx) => {
      const sy = getMistyForestHeight(sx, sz);
      const stumpH = 0.65 + pseudoRand(idx * 3.7) * 0.55;
      const trunk = createPineTubeGeometry(
        [
          new THREE.Vector3(sx, sy - 0.25, sz),
          new THREE.Vector3(sx + 0.03, sy + stumpH * 0.5, sz - 0.02),
          new THREE.Vector3(sx - 0.02, sy + stumpH, sz + 0.02)
        ],
        rad * 1.15,
        rad * 0.78,
        10,
        5,
        { furrowAmp: 0.11, buttressFluting: 0.65, mossHeightRatio: 0.85, rootAoRatio: 0.3, uvScaleU: 1.6, uvScaleV: 1.6, seed: 31.2 + idx }
      );
      parts.push(prepareForMerge(trunk, undefined, true));
      trunk.dispose();

      for (let r = 0; r < 4; r++) {
        const ang = (r / 4) * Math.PI * 2 + pseudoRand(idx * 5.1 + r) * 0.7;
        const reach = rad * (1.8 + pseudoRand(idx * 7.3 + r) * 0.7);
        const root = createPineTubeGeometry(
          [
            new THREE.Vector3(sx + Math.cos(ang) * rad * 0.4, sy + 0.28, sz + Math.sin(ang) * rad * 0.4),
            new THREE.Vector3(sx + Math.cos(ang) * reach, sy - 0.22, sz + Math.sin(ang) * reach)
          ],
          rad * 0.36,
          0.04,
          6,
          3,
          { furrowAmp: 0.08, mossHeightRatio: 0.9, rootAoRatio: 0.4, uvScaleU: 1.4, uvScaleV: 1.4, seed: 42.1 + idx + r }
        );
        parts.push(prepareForMerge(root, undefined, true));
        root.dispose();
      }
    });

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    if (!merged) return;

    const stumpMat = new THREE.MeshStandardMaterial({
      map: pineBark.map,
      normalMap: pineBark.normalMap,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: pineBark.roughnessMap,
      roughness: 1.0,
      aoMap: pineBark.aoMap,
      aoMapIntensity: 0.92,
      vertexColors: true
    });
    this.applyWorldMossAndDampness(stumpMat, {
      mossAmount: 0.84,
      dampYScale: 1.4,
      wetStreamFactor: 0.50,
      cacheKey: 'misty-forest-stumps-pbr-v1'
    });
    applyWorldSpaceWeathering(stumpMat, {
      macroScale: 0.35,
      mossHeight: 0.95,
      mossColor: '#285a20',
      dampRoughness: 0.36,
      dirtTint: '#362a1d'
    });

    const mesh = new THREE.Mesh(merged, stumpMat);
    mesh.name = 'MossyForestStumps';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

export function buildSeMeadowCampfireVignette(this: MistyForestScene, riverGranite: PbrTextureSet, timberBeam: PbrTextureSet, pineBark: PbrTextureSet): void {
    const cx = 15.5;
    const cz = 4.5;
    const cy = getMistyForestHeight(cx, cz);

    const group = new THREE.Group();
    group.name = 'SeMeadowCampfireVignette';

    const stoneParts: THREE.BufferGeometry[] = [];
    const barkParts: THREE.BufferGeometry[] = [];
    const timberParts: THREE.BufferGeometry[] = [];
    const emberParts: THREE.BufferGeometry[] = [];

    const rockTemplate = this.createSculptedBoulderGeometry();
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();

    // 1. Ring of 11 angular river stones enclosing the campfire hearth
    for (let i = 0; i < 11; i++) {
      const ang = (i / 11) * Math.PI * 2 + 0.14;
      const rx = cx + Math.cos(ang) * 0.72;
      const rz = cz + Math.sin(ang) * 0.72;
      const ry = getMistyForestHeight(rx, rz) + 0.04;
      pos.set(rx, ry, rz);
      quat.setFromEuler(new THREE.Euler(0.1 * Math.sin(i), ang + 0.5, 0.1 * Math.cos(i)));
      scl.set(0.24, 0.16, 0.22);
      mat4.compose(pos, quat, scl);
      stoneParts.push(prepareForMerge(rockTemplate, mat4));
    }
    rockTemplate.dispose();

    // 2. Hearth gravel pad + glowing ember bed + crossed split campfire logs
    const ashPad = new THREE.CylinderGeometry(0.64, 0.70, 0.08, 12);
    ashPad.translate(cx, cy + 0.02, cz);
    stoneParts.push(prepareForMerge(ashPad));
    ashPad.dispose();

    const emberMound = new THREE.SphereGeometry(0.42, 10, 6);
    emberMound.scale(1.0, 0.28, 1.0);
    emberMound.translate(cx, cy + 0.07, cz);
    emberParts.push(prepareForMerge(emberMound));
    emberMound.dispose();

    for (let l = 0; l < 4; l++) {
      const ang = (l / 4) * Math.PI + 0.28;
      const log = new THREE.CylinderGeometry(0.065, 0.08, 0.88, 7);
      log.rotateZ(Math.PI * 0.43);
      log.rotateY(ang);
      log.translate(cx + Math.cos(ang) * 0.06, cy + 0.18, cz + Math.sin(ang) * 0.06);
      barkParts.push(prepareForMerge(log, undefined, true));
      log.dispose();
    }

    // 3. Three mossy cedar seating stumps + split-log bench + lantern post
    const seats: Array<{ dx: number; dz: number; r: number; h: number }> = [
      { dx: -1.65, dz: 0.75, r: 0.28, h: 0.46 },
      { dx: 0.25, dz: 1.85, r: 0.26, h: 0.44 },
      { dx: 1.75, dz: -0.45, r: 0.30, h: 0.48 }
    ];
    seats.forEach((st, idx) => {
      const sx = cx + st.dx;
      const sz = cz + st.dz;
      const sy = getMistyForestHeight(sx, sz);
      const stump = createPineTubeGeometry(
        [new THREE.Vector3(sx, sy - 0.14, sz), new THREE.Vector3(sx, sy + st.h, sz)],
        st.r * 1.12,
        st.r,
        9,
        3,
        { furrowAmp: 0.09, buttressFluting: 0.35, mossHeightRatio: 0.5, rootAoRatio: 0.3, seed: 61.1 + idx }
      );
      barkParts.push(prepareForMerge(stump, undefined, true));
      stump.dispose();
    });

    // Split-log bench facing the campfire on the north side
    const bx = cx - 0.45;
    const bz = cz - 1.72;
    const by = getMistyForestHeight(bx, bz);
    const benchMat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(bx, by, bz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.22, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const pushB = (g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
      g.translate(lx, ly, lz);
      timberParts.push(prepareForMerge(g, benchMat4));
      g.dispose();
    };
    pushB(new THREE.BoxGeometry(1.75, 0.12, 0.42), 0, 0.42, 0);
    pushB(new THREE.CylinderGeometry(0.12, 0.14, 0.40, 7), -0.62, 0.20, 0);
    pushB(new THREE.CylinderGeometry(0.12, 0.14, 0.40, 7), 0.62, 0.20, 0);

    // Timber camp lantern post beside the rest area
    const px = cx + 2.25;
    const pz = cz + 1.35;
    const py = getMistyForestHeight(px, pz);
    const post = new THREE.CylinderGeometry(0.075, 0.095, 1.95, 7);
    post.translate(px, py + 0.90, pz);
    timberParts.push(prepareForMerge(post));
    post.dispose();
    const arm = new THREE.BoxGeometry(0.46, 0.08, 0.08);
    arm.translate(px - 0.18, py + 1.82, pz);
    timberParts.push(prepareForMerge(arm));
    arm.dispose();
    const lampCore = new THREE.BoxGeometry(0.18, 0.22, 0.18);
    lampCore.translate(px - 0.36, py + 1.62, pz);
    emberParts.push(prepareForMerge(lampCore));
    lampCore.dispose();

    const fireLight = new THREE.PointLight('#ff9238', 2.4, 14.0, 1.8);
    fireLight.position.set(cx, cy + 0.65, cz);
    group.add(fireLight);
    this.lanternPointLights.push(fireLight);

    const campPostLight = new THREE.PointLight('#ffb454', 1.5, 10.5, 1.9);
    campPostLight.position.set(px - 0.36, py + 1.62, pz);
    group.add(campPostLight);
    this.lanternPointLights.push(campPostLight);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: riverGranite.map,
      normalMap: riverGranite.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: riverGranite.roughnessMap,
      roughness: 0.88
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.42,
      dampYScale: 1.2,
      wetStreamFactor: 0.1,
      cacheKey: 'misty-campfire-stone-v1'
    });

    const barkMat = new THREE.MeshStandardMaterial({
      map: pineBark.map,
      normalMap: pineBark.normalMap,
      normalScale: new THREE.Vector2(1.7, 1.7),
      roughnessMap: pineBark.roughnessMap,
      roughness: 1.0,
      aoMap: pineBark.aoMap,
      vertexColors: true
    });

    const timberMat = new THREE.MeshStandardMaterial({
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 0.9
    });

    const emberMat = new THREE.MeshStandardMaterial({
      color: '#ffba52',
      emissive: new THREE.Color('#ff731c'),
      emissiveIntensity: 2.35,
      roughness: 0.35
    });

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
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

    attach(stoneParts, stoneMat, 'CampfireHearthStones');
    attach(barkParts, barkMat, 'CampfireStumpsAndLogs');
    attach(timberParts, timberMat, 'CampfireBenchAndPost');
    attach(emberParts, emberMat, 'CampfireEmbersAndLantern', false);

    this.scene.add(group);
  }

export function buildUnderstoryShrubs(this: MistyForestScene, renderer: THREE.WebGLRenderer | undefined, treeRoots: Array<{ x: number; y: number; z: number }>, nurseLogs: Array<{ x: number; y: number; z: number }>, sunDir: THREE.Vector3): void {
    const count = 3600;
    const parts: THREE.BufferGeometry[] = [];
    const cards = [
      { ry: 0.0, rx: 0.22, ox: 0.0, oz: 0.0, w: 1.05, h: 0.88 },
      { ry: Math.PI * 0.34, rx: -0.24, ox: 0.12, oz: -0.08, w: 0.98, h: 0.84 },
      { ry: Math.PI * 0.68, rx: 0.20, ox: -0.10, oz: 0.10, w: 1.00, h: 0.82 },
      { ry: Math.PI * 0.16, rx: 0.56, ox: 0.0, oz: 0.08, w: 0.88, h: 0.72 }
    ];
    for (const c of cards) {
      const p = new THREE.PlaneGeometry(c.w, c.h, 1, 2);
      p.translate(0, c.h * 0.45, 0);
      p.rotateX(c.rx);
      p.rotateY(c.ry);
      p.translate(c.ox, 0, c.oz);
      parts.push(prepareForMerge(p));
      p.dispose();
    }
    const shrubGeo = mergeGeometries(parts, false)!;
    parts.forEach((g) => g.dispose());

    const shrubAtlas = createUnderstoryShrubAtlasTexture(renderer, 512);
    this.extraTextures.push(shrubAtlas);

    this.shrubHandle = createFernMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.8,
      windStrength: (this.currentConfig?.wind?.swayIntensity ?? 0.55) * 0.65,
      sunDirection: sunDir,
      fernAtlas: shrubAtlas
    });
    this.shrubHandle.material.alphaTest = 0.42;

    const mesh = new THREE.InstancedMesh(shrubGeo, this.shrubHandle.material, count);
    mesh.name = 'InstancedUnderstoryFoliage';
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();

    let placed = 0;
    const boatZ = 3.4;
    const boatX = getStreamCenterX(boatZ) - 2.6;

    for (let i = 0; placed < count && i < count * 3; i++) {
      let x = 0;
      let z = 0;
      if (i < 120 && !this.isExcludedFromShrine(-18, -15)) {
        // Organic shrub ring hugging the outer perimeter of the Torii Shrine terrace
        const ang = (i / 120) * Math.PI * 2 + pseudoRand(i * 2.13) * 0.3;
        const dist = 4.2 + pseudoRand(i * 4.51) * 3.8;
        x = -18.0 + Math.cos(ang) * dist;
        z = -15.0 + Math.sin(ang) * dist;
      } else if (i < 380) {
        // Dedicated shrub drifts across the hollow SE Meadow & foreground right-45 / NW floor
        const inSe = i % 2 === 0;
        x = inSe ? 9.5 + pseudoRand(i * 2.71) * 31.0 : -11.0 - pseudoRand(i * 2.71) * 36.0;
        z = inSe ? -3.0 + pseudoRand(i * 4.19) * 44.0 : -38.0 + pseudoRand(i * 4.19) * 62.0;
      } else if (i < 2400 && treeRoots.length > 0) {
        const rt = treeRoots[i % treeRoots.length];
        const ang = pseudoRand(i * 3.71 + 2.0) * Math.PI * 2;
        const dist = 1.15 + pseudoRand(i * 5.13) * 3.6;
        x = rt.x + Math.cos(ang) * dist;
        z = rt.z + Math.sin(ang) * dist;
      } else if (i < 2900 && nurseLogs.length > 0) {
        const nl = nurseLogs[i % nurseLogs.length];
        const ang = pseudoRand(i * 4.33 + 5.0) * Math.PI * 2;
        const dist = 0.9 + pseudoRand(i * 6.41) * 2.6;
        x = nl.x + Math.cos(ang) * dist;
        z = nl.z + Math.sin(ang) * dist;
      } else {
        z = -105.0 + pseudoRand(i * 1.91) * 215.0;
        const side = i % 2 === 0 ? -1 : 1;
        x = getStreamCenterX(z) + side * (5.0 + pseudoRand(i * 3.89) * 14.5);
      }

      if (Math.abs(x - getStreamCenterX(z)) < 4.5) continue;
      if (Math.hypot(x - boatX, z - boatZ) < 4.5) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.8) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.6) continue;
      if (z > -10.0 && z < -2.0 && Math.abs(x - getStreamCenterX(-6)) < 8.0) continue;
      if (z > 49.5 && z < 58.5 && Math.abs(x - getStreamCenterX(54.0)) < 9.5) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.8) continue;
      if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 1.8) continue;
      if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 1.8) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 5.0) continue;
      if (Math.hypot(x + 4, z - 14) < 3.6) continue;

      const y = getMistyForestHeight(x, z);
      pos.set(x, y - 0.04, z);
      euler.set(
        (pseudoRand(i * 7.1) - 0.5) * 0.16,
        pseudoRand(i * 8.3) * Math.PI * 2,
        (pseudoRand(i * 9.7) - 0.5) * 0.16
      );
      quat.setFromEuler(euler);
      const s = 0.65 + pseudoRand(i * 10.9) * 0.85;
      scale.set(s * (0.9 + pseudoRand(i * 11.3) * 0.35), s * (0.8 + pseudoRand(i * 12.1) * 0.45), s);
      dummy.compose(pos, quat, scale);
      mesh.setMatrixAt(placed, dummy);

      const tone = 0.72 + pseudoRand(i * 13.7) * 0.42;
      col.setRGB(tone * 0.86, tone * 1.02, tone * 0.82);
      mesh.setColorAt(placed, col);
      placed++;
    }

    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
  }

export function buildForestFerns(this: MistyForestScene, renderer: THREE.WebGLRenderer | undefined, treeRoots: Array<{ x: number; y: number; z: number }>, nurseLogs: Array<{ x: number; y: number; z: number }>, sunDir: THREE.Vector3, islandFloraTargets: Array<{ x: number; y: number; z: number }> = []): void {
    const count = 10400;
    const fernGeo = this.createSculptedFernGeometry();
    const fernAtlas = createFernFrondAtlasTexture(renderer, 512);
    this.extraTextures.push(fernAtlas);

    this.fernHandle = createFernMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.8,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.55,
      sunDirection: sunDir,
      fernAtlas
    });

    const fernMesh = new THREE.InstancedMesh(fernGeo, this.fernHandle.material, count);
    fernMesh.name = 'InstancedForestFerns';
    fernMesh.receiveShadow = true;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const fEuler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();

    let placed = 0;

    const placeFern = (x: number, z: number, seedIdx: number, sMin = 0.66, sRange = 0.78) => {
      const y = getMistyForestHeight(x, z);
      pos.set(x, y - 0.03, z);
      fEuler.set(
        (pseudoRand(seedIdx * 1.97) - 0.5) * 0.22,
        pseudoRand(seedIdx * 2.71) * Math.PI * 2,
        (pseudoRand(seedIdx * 3.43) - 0.5) * 0.22
      );
      quat.setFromEuler(fEuler);
      const s = sMin + pseudoRand(seedIdx * 6.13) * sRange;
      scale.set(
        s * (0.85 + pseudoRand(seedIdx * 4.9) * 0.34),
        s * (0.76 + pseudoRand(seedIdx * 8.4) * 0.56),
        s * (0.85 + pseudoRand(seedIdx * 7.1) * 0.34)
      );
      dummy.compose(pos, quat, scale);
      fernMesh.setMatrixAt(placed, dummy);

      const shade = 0.66 + pseudoRand(seedIdx * 9.7) * 0.42;
      const goldTip = pseudoRand(seedIdx * 11.3);
      col.setRGB(
        shade * (0.72 + goldTip * 0.16),
        shade * (0.86 + goldTip * 0.08),
        shade * (0.58 - goldTip * 0.10)
      );
      fernMesh.setColorAt(placed, col);
      placed++;
    };

    // 0. Lush ferns nestled on the Rocky Island & around the Forest Shrine steps
    const isl = getRiverIslandCenter();
    for (let i = 0; i < 24 && placed < count && islandFloraTargets.length > 0; i++) {
      const ang = (i / 24) * Math.PI * 2 + pseudoRand(i * 3.1) * 0.4;
      const rad = 0.55 + pseudoRand(i * 5.7) * 1.25;
      placeFern(isl.x + Math.cos(ang) * rad * 0.85, isl.z + Math.sin(ang) * rad * 1.75, 5000 + i, 0.55, 0.55);
    }

    // 1. ~1,850 lush ferns nestled along the extended mossy stream banks (z = -126..+154, keeping plunge pool clear)
    const bankTarget = 1850;
    const wfCenterX = getStreamCenterX(-137.5);
    for (let i = 0; placed < bankTarget && i < bankTarget * 4; i++) {
      const z = -126.0 + pseudoRand(i * 1.91) * 280.0;
      const side = i % 2 === 0 ? -1 : 1;
      const offset = 3.85 + Math.pow(pseudoRand(i * 4.37), 0.75) * 6.2;
      const x = getStreamCenterX(z) + side * offset;

      if (z < -126.0 && Math.abs(x - wfCenterX) < 9.0) continue;

      if (z > -8.5 && z < -3.5 && Math.abs(x - getStreamCenterX(-6)) < 6.0) continue;
      if (z > 50.0 && z < 58.0 && Math.abs(x - getStreamCenterX(54.0)) < 7.8) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.55) continue;
      if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 1.45) continue;
      if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 1.35) continue;
      if (Math.hypot(x - (getStreamCenterX(3.4) - 2.6), z - 3.4) < 3.6) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.8) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.5) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 4.8) continue;

      placeFern(x, z, i);
    }

    // 2. ~700 lush ferns clustered right around the fallen mossy nurse logs
    const nurseTarget = bankTarget + 700;
    for (let i = 0; placed < nurseTarget && i < 2400 && nurseLogs.length > 0; i++) {
      const nl = nurseLogs[i % nurseLogs.length];
      const ang = pseudoRand(i * 4.13 + 7.0) * Math.PI * 2;
      const dist = 0.65 + pseudoRand(i * 6.89) * 1.85;
      const x = nl.x + Math.cos(ang) * dist;
      const z = nl.z + Math.sin(ang) * dist;

      if (Math.abs(x - getStreamCenterX(z)) < 3.6) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.55) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.8) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.5) continue;
      if (this.isExcludedFromShrine(x, z)) continue;

      placeFern(x, z, 2000 + i, 0.72, 0.72);
    }

    // 2b. ~1,100 lush ferns sweeping through the SE Meadow, bare NW/outer-left floor & foreground right-45 lawn
    const meadowTarget = nurseTarget + 1100;
    for (let i = 0; placed < meadowTarget && i < 3600; i++) {
      const mode = i % 3;
      let x = 0;
      let z = 0;
      if (mode === 0) {
        // Hollow SE meadow (east riverbank south of cabin trail)
        x = 7.5 + pseudoRand(i * 2.13 + 0.7) * 34.0;
        z = -4.0 + pseudoRand(i * 3.81 + 1.1) * 48.0;
      } else if (mode === 1) {
        // Bare outer-left / NW forest floor strips
        x = -24.0 - pseudoRand(i * 2.57 + 0.3) * 48.0;
        z = -52.0 + pseudoRand(i * 4.11 + 2.3) * 88.0;
      } else {
        // Foreground right-45 lawn
        x = -9.5 - pseudoRand(i * 3.17 + 0.9) * 16.0;
        z = 0.5 + pseudoRand(i * 5.03 + 1.7) * 21.0;
      }
      if (Math.abs(x - getStreamCenterX(z)) < 3.8) continue;
      if (z > -8.5 && z < -3.5 && Math.abs(x - getStreamCenterX(-6)) < 6.0) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.55) continue;
      if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 1.45) continue;
      if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 1.35) continue;
      if (Math.hypot(x + 4, z - 14) < 3.2) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.8) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.5) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 4.8) continue;
      placeFern(x, z, 8200 + i, 0.68, 0.76);
    }

    // 2c. ~1,400 lush ferns flowing in natural FBM woodland drifts across the expanded forest floor
    const driftTarget = meadowTarget + 1400;
    for (let i = 0; placed < driftTarget && i < 6500; i++) {
      const r = 10.0 + Math.sqrt(pseudoRand(i * 3.13 + 1.7)) * 120.0;
      const ang = i * 2.39996 + (pseudoRand(i * 5.77) - 0.5) * 0.4;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const driftNoise = fbm2D(x * 0.045 + 2.3, z * 0.045 - 1.9, 3, 619);
      if (driftNoise < 0.44) continue;
      if (Math.abs(x - getStreamCenterX(z)) < 3.8) continue;
      if (z > -8.5 && z < -3.5 && Math.abs(x - getStreamCenterX(-6)) < 6.0) continue;
      if (z > 50.0 && z < 58.0 && Math.abs(x - getStreamCenterX(54.0)) < 7.8) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.55) continue;
      if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 1.45) continue;
      if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 1.35) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.8) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.5) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 4.8) continue;
      placeFern(x, z, 6500 + i, 0.66, 0.78);
    }

    // 3. Remaining ferns clustered around pine tree roots & shaded forest hollows across the doubled valley
    for (let i = 0; placed < count && i < count * 3; i++) {
      let x = 0;
      let z = 0;
      if (treeRoots.length > 0 && i < count * 2) {
        const root = treeRoots[i % treeRoots.length];
        const ang = pseudoRand(i * 3.19 + 11.0) * Math.PI * 2;
        const dist = 0.95 + pseudoRand(i * 5.41) * 2.6;
        x = root.x + Math.cos(ang) * dist;
        z = root.z + Math.sin(ang) * dist;
      } else {
        const r = 8.0 + pseudoRand(i * 2.13) * 124.0;
        const ang = i * 2.39996;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
      }

      if (Math.abs(x - getStreamCenterX(z)) < 3.8) continue;
      if (z > -8.5 && z < -3.5 && Math.abs(x - getStreamCenterX(-6)) < 6.0) continue;
      if (z > 50.0 && z < 58.0 && Math.abs(x - getStreamCenterX(54.0)) < 7.8) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.55) continue;
      if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 1.45) continue;
      if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 1.35) continue;
      if (Math.hypot(x - (getStreamCenterX(3.4) - 2.6), z - 3.4) < 3.6) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.8) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.5) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 4.8) continue;

      placeFern(x, z, 4000 + i, 0.64, 0.78);
    }

    fernMesh.count = placed;
    fernMesh.instanceMatrix.needsUpdate = true;
    if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
    this.scene.add(fernMesh);
  }

export function buildForestGrass(this: MistyForestScene, sunDir: THREE.Vector3): void {
    // 68,000 fine 9-blade natural woodland sedge/fescue tufts with darkened roots (zero plastic spikes)
    const count = 68000;
    const tPos: number[] = [];
    const tNorm: number[] = [];
    const tUv: number[] = [];
    const tIdx: number[] = [];

    const bladesPerTuft = 9;
    for (let b = 0; b < bladesPerTuft; b++) {
      const ang = (b / bladesPerTuft) * Math.PI * 2 + (pseudoRand(b * 3.17) - 0.5) * 0.55;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = 0.012 + (b % 3) * 0.014;
      const bx = ca * radOff;
      const bz = sa * radOff;
      const px = -sa;
      const pz = ca;
      const h = 0.19 + pseudoRand(b * 7.31) * 0.25;
      const w0 = 0.011 + (b % 2) * 0.003;
      const w1 = w0 * 0.48;
      const midLean = 0.04 + pseudoRand(b * 5.13) * 0.06;
      const tipLean = midLean * (2.2 + pseudoRand(b * 9.7) * 1.1);
      const baseV = tPos.length / 3;

      tPos.push(
        bx - px * w0, 0.0, bz - pz * w0,
        bx + px * w0, 0.0, bz + pz * w0,
        bx + ca * midLean - px * w1, 0.52 * h, bz + sa * midLean - pz * w1,
        bx + ca * midLean + px * w1, 0.52 * h, bz + sa * midLean + pz * w1,
        bx + ca * tipLean, h, bz + sa * tipLean
      );
      tNorm.push(
        ca * 0.25, 0.94, sa * 0.25,
        ca * 0.25, 0.94, sa * 0.25,
        ca * 0.42, 0.86, sa * 0.42,
        ca * 0.42, 0.86, sa * 0.42,
        ca * 0.62, 0.76, sa * 0.62
      );
      tUv.push(0.0, 0.0, 1.0, 0.0, 0.1, 0.52, 0.9, 0.52, 0.5, 1.0);
      tIdx.push(
        baseV + 0, baseV + 1, baseV + 3,
        baseV + 0, baseV + 3, baseV + 2,
        baseV + 2, baseV + 3, baseV + 4
      );
    }

    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
    bladeGeo.setIndex(tIdx);

    this.grassMaterial = createGrassSwayMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.8,
      windDirection: [0.8, 0.5],
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.55,
      gustiness: 0.45,
      baseColor: '#0e2410',
      tipColor: '#4c7828',
      sunDirection: sunDir
    });

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, count);
    grassMesh.name = 'InstancedForestGrass';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    for (let i = 0; placed < count && i < count * 2; i++) {
      const j1 = pseudoRand(i * 1.13 + 0.5);
      const j2 = pseudoRand(i * 2.79 + 3.1);
      const j3 = pseudoRand(i * 4.41 + 7.7);

      // 58% concentrated densely inside r <= 42m (clearing, stream banks & glade) + 42% across doubled outer forest (r = 32..130m)
      const isInner = placed < count * 0.58;
      const r = isInner
        ? 1.5 + Math.sqrt(pseudoRand(i * 6.17 + 1.9)) * 40.5
        : 32.0 + Math.sqrt(pseudoRand(i * 6.17 + 1.9)) * 98.0;
      const theta = i * goldenAngle + (j2 - 0.5) * 0.52;
      const x = (isInner ? -2.0 : 0.0) + r * Math.cos(theta) + (j1 - 0.5) * 0.85;
      const z = (isInner ? 6.0 : 0.0) + r * Math.sin(theta) + (j3 - 0.5) * 0.85;

      const streamCenterX = getStreamCenterX(z);
      if (Math.abs(x - streamCenterX) < 4.0) continue;
      if (z > -8.8 && z < -3.2 && Math.abs(x - getStreamCenterX(-6)) < 9.2) continue;
      if (z > 49.5 && z < 58.5 && Math.abs(x - getStreamCenterX(54.0)) < 10.5) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.25) continue;
      if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 1.25) continue;
      if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 1.25) continue;
      if (Math.hypot(x - (getStreamCenterX(3.4) - 3.6), z - 3.4) < 2.4) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.6) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.1) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 5.2) continue;

      const y = getMistyForestHeight(x, z);
      pos.set(x, y - 0.02, z);
      euler.set((j2 - 0.5) * 0.16, j1 * Math.PI * 2, (j3 - 0.5) * 0.16);
      quat.setFromEuler(euler);
      const sy = 0.58 + j2 * 0.78;
      scale.set(0.75 + j3 * 0.40, sy, 0.75 + j1 * 0.40);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);

      // Rich deep forest emerald to muted olive-gold tips (no neon/pastel green)
      col.setHSL(0.24 + (j1 - 0.5) * 0.05, 0.28 + j2 * 0.14, 0.44 + j3 * 0.20);
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);
  }
