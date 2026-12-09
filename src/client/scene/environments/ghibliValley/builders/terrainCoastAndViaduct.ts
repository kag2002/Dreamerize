import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createGhibliDistantHillMaterial,
  createGhibliValleyTerrainMaterial,
  getCoastlineZ,
  getGhibliRoadCenterX,
  getGhibliValleyHeight,
  GHIBLI_SEA_LEVEL
} from '../../../shaders/ghibliValleyShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  clampByte,
  cragNoise2d,
  createSculptedGraniteBoulderGeometry,
  GhibliValleyScene,
  mulberry32,
  PbrSceneAssets,
  prepareForMerge,
  scaleGeometryUvs
} from '../GhibliValleyScene';

export function createWovenCanvasTextures(this: GhibliValleyScene, renderer?: THREE.WebGLRenderer): {
    map: THREE.Texture;
    normalMap: THREE.Texture;
  } {
    const size = 256;
    const colorData = new Uint8Array(size * size * 4);
    const normData = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Linen/hemp warp & weft weave + stitched sail panel seams
        const warp = Math.sin(u * Math.PI * 128.0) * 0.5 + 0.5;
        const weft = Math.sin(v * Math.PI * 128.0) * 0.5 + 0.5;
        const weave = warp * 0.5 + weft * 0.5;
        const threadNoise = Math.sin(u * 47.0 + v * 13.0) * Math.cos(v * 53.0 - u * 19.0) * 0.5 + 0.5;
        const seamY = Math.abs((v * 4.0) % 1.0 - 0.5) < 0.018 ? 1.0 : 0.0;
        const seamX = Math.abs((u * 3.0) % 1.0 - 0.5) < 0.014 ? 0.7 : 0.0;
        const seam = Math.max(seamY, seamX);
        const stain = (Math.sin(u * 6.28 + 0.8) * Math.cos(v * 6.28 - 0.4) + 1.0) * 0.5;

        const shade = 0.80 + weave * 0.18 + (threadNoise - 0.5) * 0.08 - seam * 0.22 - stain * 0.08;
        const idx = (y * size + x) * 4;
        colorData[idx] = clampByte(228 * shade);
        colorData[idx + 1] = clampByte(216 * shade);
        colorData[idx + 2] = clampByte(188 * shade);
        colorData[idx + 3] = 255;

        const dx = (Math.cos(u * Math.PI * 128.0) * 0.42 + (seamX > 0 ? 0.34 : 0)) * 0.95;
        const dy = (Math.cos(v * Math.PI * 128.0) * 0.42 + (seamY > 0 ? 0.40 : 0)) * 0.95;
        const inv = 1.0 / Math.hypot(dx, dy, 1.0);
        normData[idx] = clampByte(((-dx * inv) * 0.5 + 0.5) * 255);
        normData[idx + 1] = clampByte(((-dy * inv) * 0.5 + 0.5) * 255);
        normData[idx + 2] = clampByte(((1.0 * inv) * 0.5 + 0.5) * 255);
        normData[idx + 3] = 255;
      }
    }

    const map = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 3);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;

    const normalMap = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(2, 3);
    normalMap.magFilter = THREE.LinearFilter;
    normalMap.minFilter = THREE.LinearMipmapLinearFilter;
    normalMap.generateMipmaps = true;
    normalMap.needsUpdate = true;

    this.initTex(renderer, map);
    this.initTex(renderer, normalMap);
    this.extraTextures.push(map, normalMap);
    return { map, normalMap };
  }

export function buildDistantHorizons(this: GhibliValleyScene, sunDir: THREE.Vector3, pbr: PbrSceneAssets): void {
    // 1. Sculpted Multi-Ridge Fractured Sea-Cliff Islands & Granite Sea Stacks across the turquoise bay
    const islandMat = createGhibliDistantHillMaterial('#285e38', '#5a9642', '#cde8f8', sunDir, 1.3, true);
    this.hillMaterials.push(islandMat);
    const islandSpecs = [
      { x: -295, z: -205, rx: 85, h: 62, rz: 46, seed: 1.4 },
      { x: -165, z: -225, rx: 78, h: 58, rz: 40, seed: 0.5 },
      { x: -24, z: -260, rx: 74, h: 52, rz: 36, seed: 2.1 },
      { x: 158, z: -232, rx: 86, h: 64, rz: 42, seed: 3.7 },
      { x: 290, z: -210, rx: 82, h: 56, rz: 44, seed: 4.9 }
    ];

    islandSpecs.forEach((isl, idx) => {
      const geo = new THREE.CylinderGeometry(isl.rx * 0.12, isl.rx, isl.h, 128, 28, true);
      const pos = geo.attributes.position;
      const yRatios = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const ratio = Math.max(0, Math.min(1, (vy + isl.h * 0.5) / isl.h));
        yRatios[i] = ratio;

        const ang = Math.atan2(vz, vx);
        // Ridged-multifractal headland spurs + sharp sea-cliff buttresses + terraced rock ledges
        const spurRidge = Math.pow(1.0 - Math.abs(Math.sin(ang * 3.0 + isl.seed)), 1.45) * 0.34;
        const headlands =
          0.92 +
          spurRidge +
          0.18 * Math.cos(ang * 5.0 - isl.seed * 0.7) +
          (1.0 - Math.abs(Math.sin(ang * 11.0 + ratio * 1.4))) * 0.11;
        const cliffTerrace = Math.sin(ratio * Math.PI * 5.0 + ang * 2.0 + isl.seed) * 0.065 * (1.0 - ratio * 0.4);
        const cragNoise = cragNoise2d(vx * 0.12, vz * 0.12, isl.seed * 7.1 + ratio * 3.1);
        const ridgedCrag = 1.0 - Math.abs(cragNoise);

        const xNorm = vx * headlands * (1.0 + cliffTerrace) + cragNoise * 2.8 * (0.3 + ratio * 0.7);
        const zNorm = vz * (isl.rz / isl.rx) * headlands * (1.0 + cliffTerrace) + cragNoise * 1.6;

        // Sharp twin/triple coastal crag peaks
        const peakAxis = Math.cos(ang + isl.seed * 0.5);
        const twinRidge = Math.pow(Math.abs(peakAxis), 1.35) * 6.4 + Math.abs(Math.sin(ang * 3.0 + isl.seed * 1.9)) * 3.2;
        const cragLift = Math.pow(ridgedCrag, 1.3) * 4.1;
        const ySculpt = vy + (twinRidge + cragLift) * Math.pow(ratio, 0.74);

        pos.setXYZ(i, xNorm, ySculpt, zNorm);
      }
      geo.setAttribute('aYRatio', new THREE.BufferAttribute(yRatios, 1));
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, islandMat);
      mesh.name = `GhibliBayIsland_${idx + 1}`;
      mesh.position.set(isl.x, GHIBLI_SEA_LEVEL + isl.h * 0.42, isl.z);
      this.scene.add(mesh);
    });

    // Rocky Granite Sea Stacks flanking the distant bay islands
    const seaStackGeo = createSculptedGraniteBoulderGeometry(91.3, 4.2, 6.8, 3.6, 3);
    const seaStackMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.14,
        mossHeight: GHIBLI_SEA_LEVEL + 2.4,
        mossColor: '#37592c',
        dampRoughness: 0.22,
        dirtTint: '#2c2f33'
      }
    );
    const seaStackSpecs: Array<[number, number, number, number, number]> = [
      [-212, -206, 1.85, 2.05, 0.4],
      [-192, -198, 1.25, 1.45, 1.8],
      [-92, -214, 1.60, 1.70, 2.7],
      [-76, -242, 1.45, 1.85, 0.9],
      [26, -238, 1.65, 1.80, 3.4],
      [68, -214, 1.85, 2.10, 1.1],
      [88, -206, 1.25, 1.40, 4.2],
      [204, -210, 1.75, 1.95, 2.2],
      [220, -218, 1.35, 1.55, 5.1]
    ];
    const seaStacks = new THREE.InstancedMesh(seaStackGeo, seaStackMat, seaStackSpecs.length);
    seaStacks.name = 'GhibliBaySeaStacks';
    const stackDummy = new THREE.Matrix4();
    const stackQuat = new THREE.Quaternion();
    seaStackSpecs.forEach(([sx, sz, sXZ, sY, yaw], i) => {
      stackQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      stackDummy.compose(
        new THREE.Vector3(sx, GHIBLI_SEA_LEVEL + 1.8 * sY, sz),
        stackQuat,
        new THREE.Vector3(sXZ, sY, sXZ * 0.85)
      );
      seaStacks.setMatrixAt(i, stackDummy);
    });
    seaStacks.instanceMatrix.needsUpdate = true;
    this.scene.add(seaStacks);

    // 2. Dramatic ridged Alpine mountain ridge ring sealing the inland horizon (tapered smoothly into sea at both flanks)
    const rearHillMat = createGhibliDistantHillMaterial('#24451f', '#547b33', '#d4e4f2', sunDir, 4.4, false);
    this.hillMaterials.push(rearHillMat);
    const arcHalfSpan = Math.PI * 0.64;
    const arcGeo = new THREE.CylinderGeometry(235, 315, 92, 240, 32, true, -arcHalfSpan, arcHalfSpan * 2.0);
    const pos = arcGeo.attributes.position;
    const yRatios = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ratio = Math.max(0, Math.min(1, (vy + 46) / 92));

      // Signed angle around +Z (0 = south ridge, ±0.64*PI = coastal flanks dropping into the bay)
      const theta = Math.atan2(vx, vz);
      const edgeDist = Math.max(0, 1.0 - Math.abs(theta) / arcHalfSpan);
      const tEdge = Math.min(1.0, edgeDist / 0.24);
      const endTaper = tEdge * tEdge * (3.0 - 2.0 * tEdge);

      yRatios[i] = ratio * endTaper;

      // Sharp ridged-multifractal Alpine peaks + V-shaped couloirs & craggy coastal spurs (breaks up smooth cone flanks)
      const peakA = Math.pow(1.0 - Math.abs(Math.sin(theta * 5.0 + 0.6)), 1.35) * 19.5;
      const peakB = Math.pow(1.0 - Math.abs(Math.cos(theta * 11.0 - 0.5)), 1.45) * 10.2;
      const ridgeC = Math.pow(1.0 - Math.abs(Math.sin(theta * 21.0 + 1.1)), 1.45) * 6.4;
      const flankCrag = Math.pow(1.0 - Math.abs(Math.cos(theta * 31.0 - ratio * 2.4)), 1.4) * 3.8;
      const crag = cragNoise2d(vx * 0.042, vz * 0.042, 9.2 + ratio * 2.5) * 5.2;
      const crest = peakA + peakB + ridgeC + flankCrag + crag;

      const spurInward =
        (Math.sin(theta * 15.0 + ratio * 2.4) * 7.8 +
         (1.0 - Math.abs(Math.sin(theta * 27.0))) * 4.6 +
         cragNoise2d(vx * 0.055, vz * 0.055, 3.7) * 4.2) *
        Math.sin(ratio * Math.PI) *
        (0.35 + 0.65 * endTaper);
      const radialLen = Math.hypot(vx, vz) || 1;
      pos.setX(i, vx + (vx / radialLen) * spurInward);
      pos.setZ(i, vz + (vz / radialLen) * spurInward);

      // Taper both coastal ends smoothly down to world y = -4.0 (below GHIBLI_SEA_LEVEL) -> zero 90° cliff cutoff
      const yLocal = -32.0 + (vy + 32.0) * endTaper + crest * Math.pow(ratio, 0.78) * Math.max(0.25, endTaper);
      pos.setY(i, yLocal);
    }
    arcGeo.setAttribute('aYRatio', new THREE.BufferAttribute(yRatios, 1));
    arcGeo.computeVertexNormals();
    const rearMesh = new THREE.Mesh(arcGeo, rearHillMat);
    rearMesh.name = 'DistantGhibliHills';
    rearMesh.position.set(0, 25.0, 0);
    this.scene.add(rearMesh);

    // 2b. Secondary Outer Inland Alpine Ridge Tier with rugged ridged-multifractal crags & gullies
    const outerHillMat = createGhibliDistantHillMaterial('#2c4f2a', '#5b7f44', '#d4e4f2', sunDir, 6.2, false);
    this.hillMaterials.push(outerHillMat);
    const outerHalfSpan = Math.PI * 0.66;
    const outerGeo = new THREE.CylinderGeometry(364, 430, 114, 220, 28, true, -outerHalfSpan, outerHalfSpan * 2.0);
    const oPos = outerGeo.attributes.position;
    const oYRatios = new Float32Array(oPos.count);
    for (let i = 0; i < oPos.count; i++) {
      const vx = oPos.getX(i);
      const vy = oPos.getY(i);
      const vz = oPos.getZ(i);
      const ratio = Math.max(0, Math.min(1, (vy + 57) / 114));
      const theta = Math.atan2(vx, vz);
      const edgeDist = Math.max(0, 1.0 - Math.abs(theta) / outerHalfSpan);
      const tEdge = Math.min(1.0, edgeDist / 0.22);
      const endTaper = tEdge * tEdge * (3.0 - 2.0 * tEdge);
      oYRatios[i] = ratio * endTaper;
      const peakA = Math.pow(1.0 - Math.abs(Math.sin(theta * 4.0 + 1.4)), 1.3) * 24.0;
      const peakB = Math.pow(1.0 - Math.abs(Math.cos(theta * 9.0 - 0.8)), 1.45) * 11.5;
      const ridgeC = Math.pow(1.0 - Math.abs(Math.sin(theta * 19.0 + 0.7)), 1.4) * 7.2;
      const flankCrag = Math.pow(1.0 - Math.abs(Math.cos(theta * 29.0 - ratio * 2.2)), 1.4) * 4.6;
      const crag = cragNoise2d(vx * 0.036, vz * 0.036, 13.7 + ratio * 2.1) * 6.4;
      const spurInward =
        (Math.sin(theta * 14.0 + ratio * 2.2) * 8.5 +
         (1.0 - Math.abs(Math.sin(theta * 25.0))) * 5.2 +
         cragNoise2d(vx * 0.048, vz * 0.048, 5.1) * 4.8) *
        Math.sin(ratio * Math.PI) *
        (0.30 + 0.70 * endTaper);
      const radialLen = Math.hypot(vx, vz) || 1;
      oPos.setX(i, vx + (vx / radialLen) * spurInward);
      oPos.setZ(i, vz + (vz / radialLen) * spurInward);
      const yLocal = -36.0 + (vy + 36.0) * endTaper + (peakA + peakB + ridgeC + flankCrag + crag) * Math.pow(ratio, 0.80) * Math.max(0.22, endTaper);
      oPos.setY(i, yLocal);
    }
    outerGeo.setAttribute('aYRatio', new THREE.BufferAttribute(oYRatios, 1));
    outerGeo.computeVertexNormals();
    const outerMesh = new THREE.Mesh(outerGeo, outerHillMat);
    outerMesh.name = 'DistantGhibliOuterPeaks';
    outerMesh.position.set(0, 32.0, 0);
    this.scene.add(outerMesh);

    // 3. Coastal Viaduct Sea-Cliff Tunnel Portals & Low-Profile Craggy Headland Ledges at x = ±248 (no giant striped boulder)
    const tunnelCliffGeos: THREE.BufferGeometry[] = [];
    const tunnelPortalGeos: THREE.BufferGeometry[] = [];
    const tMat4 = new THREE.Matrix4();
    const tQuat = new THREE.Quaternion();
    for (const side of [-1, 1]) {
      const tx = side * 248.0;
      const tz = getCoastlineZ(tx) - 7.2;
      const cragConfigs = [
        { dx: side * 6.5, dy: 2.0, dz: 1.5, rx: 6.2, ry: 4.8, rz: 6.4, seed: side > 0 ? 11.2 : 21.4 },
        { dx: side * 11.5, dy: 3.4, dz: 5.2, rx: 7.5, ry: 5.8, rz: 7.0, seed: side > 0 ? 14.8 : 25.1 },
        { dx: side * 5.0, dy: 1.4, dz: -4.8, rx: 5.4, ry: 3.8, rz: 5.2, seed: side > 0 ? 17.6 : 28.9 }
      ];
      for (const cc of cragConfigs) {
        const cGeo = scaleGeometryUvs(createSculptedGraniteBoulderGeometry(cc.seed, cc.rx, cc.ry, cc.rz, 2), 3.4, 3.4);
        tQuat.setFromEuler(new THREE.Euler(0, cc.seed * 0.4, 0));
        tMat4.compose(new THREE.Vector3(tx + cc.dx, GHIBLI_SEA_LEVEL + cc.dy, tz + cc.dz), tQuat, new THREE.Vector3(1, 1, 1));
        tunnelCliffGeos.push(prepareForMerge(cGeo, tMat4));
        cGeo.dispose();
      }
      // Stone tunnel portal facade framing the viaduct mouth
      const portalParts: Array<[number, number, number, number, number, number]> = [
        [2.2, 5.4, 1.3, tx, 2.7, tz - 2.3],
        [2.2, 5.4, 1.3, tx, 2.7, tz + 2.3],
        [2.4, 1.5, 6.2, tx, 5.5, tz]
      ];
      for (const [w, h, d, px, py, pz] of portalParts) {
        const g = scaleGeometryUvs(new THREE.BoxGeometry(w, h, d), 1.4, 1.4);
        g.translate(px, py, pz);
        tunnelPortalGeos.push(prepareForMerge(g));
        g.dispose();
      }
    }
    const mergedTunnelCliffs = mergeGeometries(tunnelCliffGeos, false);
    tunnelCliffGeos.forEach((g) => g.dispose());
    if (mergedTunnelCliffs) {
      const m = new THREE.Mesh(mergedTunnelCliffs, seaStackMat);
      m.name = 'ViaductTunnelHeadlands';
      this.scene.add(m);
    }
    const mergedPortals = mergeGeometries(tunnelPortalGeos, false);
    tunnelPortalGeos.forEach((g) => g.dispose());
    if (mergedPortals) {
      const portalMat = applyWorldSpaceWeathering(
        new THREE.MeshStandardMaterial({
          map: pbr.stoneMasonry.map,
          normalMap: pbr.stoneMasonry.normalMap,
          normalScale: new THREE.Vector2(1.4, 1.4),
          roughnessMap: pbr.stoneMasonry.roughnessMap,
          roughness: 1.0,
          aoMap: pbr.stoneMasonry.aoMap
        }),
        { macroScale: 0.22, mossHeight: GHIBLI_SEA_LEVEL + 2.0, mossColor: '#365826', dampRoughness: 0.26, dirtTint: '#3d362c' }
      );
      const m = new THREE.Mesh(mergedPortals, portalMat);
      m.name = 'ViaductTunnelPortals';
      this.scene.add(m);
    }
  }

export function buildTerrain(this: GhibliValleyScene, renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    const geo = new THREE.PlaneGeometry(760, 760, 260, 260);
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const sunlitGreen = new THREE.Color('#6ca82e');
    const hollowGreen = new THREE.Color('#2c5819');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getGhibliValleyHeight(x, z);
      posAttr.setY(i, y);

      const patch = Math.sin(x * 0.08 + 0.4) * Math.cos(z * 0.08 - 0.3) * 0.5 + 0.5;
      const elev = Math.max(0, Math.min(1, (y - 0.5) / 6.2));
      tmpCol.copy(hollowGreen).lerp(sunlitGreen, elev * 0.7 + patch * 0.3);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // Procedural 256x256 directional turf blade-stroke & clover micro-variation DataTexture
    const texSize = 256;
    const texData = new Uint8Array(texSize * texSize * 4);
    for (let y = 0; y < texSize; y++) {
      for (let x = 0; x < texSize; x++) {
        const idx = (y * texSize + x) * 4;
        const macro = Math.sin(x * 0.075 + y * 0.045) * Math.cos(y * 0.082 - x * 0.052);
        const bladeStroke = Math.sin(x * 0.62 + Math.sin(y * 0.14) * 2.2) * Math.cos(y * 0.24 - x * 0.11);
        const speckle = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1.0;
        const clover = Math.sin(x * 0.18 + 1.2) * Math.sin(y * 0.19 - 0.7);
        const grain = 0.86 + 0.10 * macro + 0.08 * bladeStroke + 0.06 * (speckle - 0.5);
        const warmShift = clover > 0.35 ? 1.08 : 0.96;
        texData[idx] = clampByte(214 * grain * warmShift);
        texData[idx + 1] = clampByte(226 * grain);
        texData[idx + 2] = clampByte(168 * grain * (clover > 0.35 ? 0.88 : 1.0));
        texData[idx + 3] = 255;
      }
    }
    const detailTex = new THREE.DataTexture(texData, texSize, texSize, THREE.RGBAFormat);
    detailTex.wrapS = THREE.RepeatWrapping;
    detailTex.wrapT = THREE.RepeatWrapping;
    detailTex.magFilter = THREE.LinearFilter;
    detailTex.minFilter = THREE.LinearFilter;
    detailTex.needsUpdate = true;
    this.initTex(renderer, detailTex);
    this.extraTextures.push(detailTex);

    this.terrainMaterial = createGhibliValleyTerrainMaterial(
      sunDir,
      windDir2D,
      this.currentConfig?.wind?.speed ?? 2.2,
      this.currentConfig?.wind?.gustiness ?? 0.55,
      detailTex
    );
    this.terrainMaterial.uniforms.uCloudCoverage.value =
      this.currentConfig?.sky?.cloudCoverage ?? 0.68;

    const mesh = new THREE.Mesh(geo, this.terrainMaterial);
    mesh.name = 'GhibliCoastalTerrain';
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

export function buildCobblestoneWalkway(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const cobbleMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.cobblestone.map,
        normalMap: pbr.cobblestone.normalMap,
        normalScale: new THREE.Vector2(2.15, 2.15),
        roughnessMap: pbr.cobblestone.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.cobblestone.aoMap,
        aoMapIntensity: 0.92,
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      }),
      {
        macroScale: 0.24,
        mossHeight: 2.85,
        mossColor: '#3a5726',
        dampRoughness: 0.34,
        dirtTint: '#524230'
      }
    );

    const parts: THREE.BufferGeometry[] = [];
    const tileWorldSize = 1.55;

    // 1. Winding cobblestone road from upper hillside (+Z) down to seaside promenade (-Z)
    {
      const zStart = 96.0;
      const zEnd = -29.8;
      const lenSegs = 220;
      const crossSegs = 14;
      const positions: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];

      let arcDist = 0;
      let prevCx = getGhibliRoadCenterX(zStart);
      let prevZ = zStart;

      for (let i = 0; i <= lenSegs; i++) {
        const t = i / lenSegs;
        const z = zStart + (zEnd - zStart) * t;
        const cx = getGhibliRoadCenterX(z);
        if (i > 0) {
          arcDist += Math.hypot(cx - prevCx, z - prevZ);
        }
        prevCx = cx;
        prevZ = z;

        const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28));
        const edgeJitter =
          Math.sin(z * 0.85 + 0.4) * 0.14 +
          Math.cos(z * 1.95 - 0.7) * 0.08 +
          Math.sin(z * 3.7) * 0.04;

        for (let j = 0; j <= crossSegs; j++) {
          const sNorm = (j / crossSegs) * 2 - 1; // -1..+1
          const x = cx + sNorm * (fgWiden + edgeJitter * Math.abs(sNorm));
          const groundY = getGhibliValleyHeight(x, z);
          const absS = Math.abs(sNorm);

          // Gentle crown in center; outer shoulder feathers smoothly into the terrain verge
          const shoulderT = Math.max(0, (absS - 0.62) / 0.38);
          const smoothShoulder = shoulderT * shoulderT * (3 - 2 * shoulderT);
          const lift = (1 - smoothShoulder) * (0.026 + (1 - absS * absS) * 0.014) - smoothShoulder * 0.012;
          positions.push(x, groundY + lift, z);
          uvs.push((sNorm * fgWiden) / tileWorldSize, arcDist / tileWorldSize);

          // Blend outer shoulder vertex color into warm earthy loam/moss verge so there is zero cutout seam
          const rCol = 1.0 - smoothShoulder * 0.56;
          const gCol = 0.99 - smoothShoulder * 0.50;
          const bCol = 0.96 - smoothShoulder * 0.66;
          colors.push(rCol, gCol, bCol);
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

      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      roadGeo.setIndex(indices);
      roadGeo.computeVertexNormals();
      parts.push(prepareForMerge(roadGeo, undefined, true));
      roadGeo.dispose();
    }

    // Helper for terrain-hugging rectangular cobblestone plaza/promenade aprons
    const buildGridApron = (
      xMin: number,
      xMax: number,
      zMin: number,
      zMax: number,
      segX: number,
      segZ: number,
      followCoast = false
    ) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];

      for (let iz = 0; iz <= segZ; iz++) {
        const vz = iz / segZ;
        for (let ix = 0; ix <= segX; ix++) {
          const ux = ix / segX;
          const x = xMin + (xMax - xMin) * ux;
          const z = followCoast
            ? getCoastlineZ(x) + 1.05 + vz * (zMax - zMin)
            : zMin + (zMax - zMin) * vz;
          const edgeX = Math.min(ux, 1 - ux) * 2;
          const edgeZ = Math.min(vz, 1 - vz) * 2;
          const border = Math.min(edgeX, edgeZ);
          const lift = border < 0.16 ? -0.015 + (border / 0.16) * 0.042 : 0.027;
          const y = getGhibliValleyHeight(x, z) + lift;

          positions.push(x, y, z);
          uvs.push(x / tileWorldSize, z / tileWorldSize);
          const edgeT = border < 0.22 ? 1.0 - border / 0.22 : 0.0;
          colors.push(1.0 - edgeT * 0.48, 0.99 - edgeT * 0.44, 0.96 - edgeT * 0.56);
        }
      }

      const stride = segX + 1;
      for (let iz = 0; iz < segZ; iz++) {
        for (let ix = 0; ix < segX; ix++) {
          const a = iz * stride + ix;
          const b = a + 1;
          const c = (iz + 1) * stride + ix;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      parts.push(prepareForMerge(g, undefined, true));
      g.dispose();
    };

    // 2. Bakery Terrace Plaza, Curved Organic Spawn Overlook Patio & Expanded Seaside Stone Promenade
    buildGridApron(-4.5, 9.4, -18.5, -8.2, 22, 18, false);
    buildGridApron(-108.0, 104.0, 0, 3.4, 128, 6, true);

    // Curved fan-shaped cobblestone overlook patio at (1.55, 13.85) merging seamlessly into the main road
    {
      const ovCx = 1.55;
      const ovCz = 13.85;
      const ovRx = 2.65;
      const ovRz = 2.35;
      const radialSegs = 28;
      const ringSegs = 6;
      const ovPos: number[] = [];
      const ovUv: number[] = [];
      const ovCol: number[] = [];
      const ovIdx: number[] = [];

      const centerY = getGhibliValleyHeight(ovCx, ovCz) + 0.028;
      ovPos.push(ovCx, centerY, ovCz);
      ovUv.push(ovCx / tileWorldSize, ovCz / tileWorldSize);
      ovCol.push(1.0, 0.99, 0.96);

      for (let r = 1; r <= ringSegs; r++) {
        const rf = r / ringSegs;
        for (let a = 0; a <= radialSegs; a++) {
          const ang = (a / radialSegs) * Math.PI * 2;
          const wobble = 1.0 + Math.sin(ang * 3.0 + 0.6) * 0.03 + Math.cos(ang * 5.0 - 0.4) * 0.02;
          const x = ovCx + Math.cos(ang) * ovRx * rf * wobble;
          const z = ovCz + Math.sin(ang) * ovRz * rf * wobble;
          const lift = rf > 0.85 ? 0.028 - ((rf - 0.85) / 0.15) * 0.038 : 0.028;
          const y = getGhibliValleyHeight(x, z) + lift;
          ovPos.push(x, y, z);
          ovUv.push(x / tileWorldSize, z / tileWorldSize);
          const edgeT = rf > 0.78 ? (rf - 0.78) / 0.22 : 0.0;
          ovCol.push(1.0 - edgeT * 0.44, 0.99 - edgeT * 0.40, 0.96 - edgeT * 0.50);
        }
      }

      const stride = radialSegs + 1;
      for (let a = 0; a < radialSegs; a++) {
        ovIdx.push(0, 1 + a + 1, 1 + a);
      }
      for (let r = 1; r < ringSegs; r++) {
        const row0 = 1 + (r - 1) * stride;
        const row1 = 1 + r * stride;
        for (let a = 0; a < radialSegs; a++) {
          ovIdx.push(row0 + a, row0 + a + 1, row1 + a + 1);
          ovIdx.push(row0 + a, row1 + a + 1, row1 + a);
        }
      }

      const ovGeo = new THREE.BufferGeometry();
      ovGeo.setAttribute('position', new THREE.Float32BufferAttribute(ovPos, 3));
      ovGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ovUv, 2));
      ovGeo.setAttribute('color', new THREE.Float32BufferAttribute(ovCol, 3));
      ovGeo.setIndex(ovIdx);
      ovGeo.computeVertexNormals();
      parts.push(prepareForMerge(ovGeo, undefined, true));
      ovGeo.dispose();
    }

    // Deepen cobblestone normal relief for crisp golden-hour raking highlights
    cobbleMat.normalScale.set(2.85, 2.85);

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    if (merged) {
      const roadMesh = new THREE.Mesh(merged, cobbleMat);
      roadMesh.name = 'CobblestonePbrWalkway';
      roadMesh.receiveShadow = true;
      this.scene.add(roadMesh);
    }

    // 3. Sculpted 3D Stone Edging Curb Boulders along the winding cobblestone road shoulder
    const curbGeo = createSculptedGraniteBoulderGeometry(42.7, 0.28, 0.16, 0.22, 2);
    const curbMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.85
      }),
      {
        macroScale: 0.28,
        mossHeight: 2.55,
        mossColor: '#44682c',
        dampRoughness: 0.40,
        dirtTint: '#4f4333'
      }
    );
    const randCurb = mulberry32(5519);
    const curbTransforms: THREE.Matrix4[] = [];
    const curbColors: THREE.Color[] = [];
    const curbDummy = new THREE.Matrix4();
    const curbQuat = new THREE.Quaternion();
    const curbEuler = new THREE.Euler();
    const curbPos = new THREE.Vector3();
    const curbScale = new THREE.Vector3();

    for (let z = -27.2; z <= 94.0; z += 0.65) {
      const cx = getGhibliRoadCenterX(z);
      const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28));
      for (const side of [-1, 1]) {
        // Leave clean apron opening where the road meets the Bakery terrace plaza or footbridge spur
        if (side === 1 && ((z >= -18.8 && z <= -8.0) || (z >= -3.2 && z <= 0.4))) continue;
        const jitterX = (randCurb() - 0.5) * 0.22;
        const jitterZ = (randCurb() - 0.5) * 0.22;
        const sx = cx + side * (fgWiden - 0.08) + jitterX;
        const sz = z + jitterZ;
        const sy = getGhibliValleyHeight(sx, sz) - 0.025;

        curbPos.set(sx, sy, sz);
        curbEuler.set((randCurb() - 0.5) * 0.22, randCurb() * Math.PI * 2, (randCurb() - 0.5) * 0.22);
        curbQuat.setFromEuler(curbEuler);
        curbScale.set(0.72 + randCurb() * 0.58, 0.68 + randCurb() * 0.44, 0.78 + randCurb() * 0.58);
        curbDummy.compose(curbPos, curbQuat, curbScale);
        curbTransforms.push(curbDummy.clone());

        const tone = 0.84 + randCurb() * 0.22;
        curbColors.push(new THREE.Color(tone, tone * 0.99, tone * 0.94));
      }
    }

    // Curved natural stone curb boulders around the organic Spawn Overlook patio boundary (west/north/south grass margin)
    for (let a = 0; a < 22; a++) {
      const ang = (a / 22) * Math.PI * 2;
      const sx = 1.55 + Math.cos(ang) * 2.58;
      const sz = 13.85 + Math.sin(ang) * 2.28;
      const roadX = getGhibliRoadCenterX(sz);
      const roadHalfW = 1.88 + 0.44 * Math.max(0, Math.min(1, (sz + 8) / 28));
      // Skip curb stones where the curved patio merges directly onto the main cobblestone road
      if (Math.abs(sx - roadX) < roadHalfW - 0.12) continue;
      const sy = getGhibliValleyHeight(sx, sz) - 0.015;
      curbPos.set(sx, sy, sz);
      curbEuler.set((randCurb() - 0.5) * 0.18, ang + Math.PI * 0.5 + (randCurb() - 0.5) * 0.2, (randCurb() - 0.5) * 0.18);
      curbQuat.setFromEuler(curbEuler);
      curbScale.set(0.85 + randCurb() * 0.42, 0.72 + randCurb() * 0.36, 0.92 + randCurb() * 0.42);
      curbDummy.compose(curbPos, curbQuat, curbScale);
      curbTransforms.push(curbDummy.clone());
      const tone = 0.85 + randCurb() * 0.20;
      curbColors.push(new THREE.Color(tone, tone * 0.99, tone * 0.94));
    }

    if (curbTransforms.length > 0) {
      const curbMesh = new THREE.InstancedMesh(curbGeo, curbMat, curbTransforms.length);
      curbMesh.name = 'CobbleRoadCurbStones';
      curbMesh.castShadow = true;
      curbMesh.receiveShadow = true;
      curbTransforms.forEach((m, i) => {
        curbMesh.setMatrixAt(i, m);
        curbMesh.setColorAt(i, curbColors[i]);
      });
      curbMesh.instanceMatrix.needsUpdate = true;
      if (curbMesh.instanceColor) curbMesh.instanceColor.needsUpdate = true;
      this.scene.add(curbMesh);
    }

    // 4. Fine Road-Verge Pebble Scatter & Fallen Oak Leaves along Cobblestone Curbs
    const pebbleGeo = createSculptedGraniteBoulderGeometry(71.3, 0.075, 0.032, 0.065, 1);
    const pebbleCount = 460;
    const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, curbMat, pebbleCount);
    pebbleMesh.name = 'CobbleVergePebbleScatter';
    pebbleMesh.receiveShadow = true;

    let pIdx = 0;
    for (let i = 0; i < pebbleCount; i++) {
      const pz = -26.5 + (i / pebbleCount) * 118.0 + (randCurb() - 0.5) * 0.4;
      const side = i % 2 === 0 ? 1 : -1;
      if (side === 1 && ((pz >= -18.8 && pz <= -8.0) || (pz >= -3.2 && pz <= 0.4))) continue;
      const cx = getGhibliRoadCenterX(pz);
      const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (pz + 8) / 28));
      const px = cx + side * (fgWiden - 0.14 + (randCurb() - 0.3) * 0.52);
      const py = getGhibliValleyHeight(px, pz) + 0.008;

      curbPos.set(px, py, pz);
      curbEuler.set((randCurb() - 0.5) * 0.3, randCurb() * Math.PI * 2, (randCurb() - 0.5) * 0.3);
      curbQuat.setFromEuler(curbEuler);
      const ps = 0.55 + randCurb() * 0.95;
      curbScale.set(ps, ps * (0.65 + randCurb() * 0.5), ps * (0.8 + randCurb() * 0.4));
      curbDummy.compose(curbPos, curbQuat, curbScale);
      pebbleMesh.setMatrixAt(pIdx, curbDummy);

      const tone = 0.72 + randCurb() * 0.32;
      pebbleMesh.setColorAt(pIdx, new THREE.Color(tone * 1.02, tone * 0.99, tone * 0.92));
      pIdx++;
    }
    pebbleMesh.count = pIdx;
    pebbleMesh.instanceMatrix.needsUpdate = true;
    if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
    this.scene.add(pebbleMesh);

    const leafGeo = new THREE.PlaneGeometry(0.11, 0.068, 2, 1);
    leafGeo.rotateX(-Math.PI * 0.5);
    const lPos = leafGeo.attributes.position;
    for (let vi = 0; vi < lPos.count; vi++) {
      const lx = lPos.getX(vi);
      lPos.setY(vi, Math.abs(lx) * 0.22);
    }
    leafGeo.computeVertexNormals();
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    const leafCount = 540;
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafMesh.name = 'CobbleVergeFallenOakLeaves';
    leafMesh.receiveShadow = true;

    const leafPalette = ['#8f5524', '#a86a2b', '#75461e', '#b57b32', '#644a24'];
    let lIdx = 0;
    for (let i = 0; i < leafCount; i++) {
      let lx = 0;
      let lz = 0;
      if (i < 420) {
        lz = -25.0 + (i / 420) * 115.0 + (randCurb() - 0.5) * 0.45;
        const side = i % 2 === 0 ? 1 : -1;
        const cx = getGhibliRoadCenterX(lz);
        const fgWiden = 1.88 + 0.44 * Math.max(0, Math.min(1, (lz + 8) / 28));
        lx = cx + side * (fgWiden - 0.22 + randCurb() * 0.75);
      } else {
        // Scattered fallen oak leaves beneath the Spirit Camphor Tree (-16.5, -10.5)
        const ang = randCurb() * Math.PI * 2;
        const rad = 1.6 + randCurb() * 5.2;
        lx = -16.5 + Math.cos(ang) * rad;
        lz = -10.5 + Math.sin(ang) * rad;
      }
      const ly = getGhibliValleyHeight(lx, lz) + 0.022;
      curbPos.set(lx, ly, lz);
      curbEuler.set((randCurb() - 0.5) * 0.25, randCurb() * Math.PI * 2, (randCurb() - 0.5) * 0.25);
      curbQuat.setFromEuler(curbEuler);
      const ls = 0.75 + randCurb() * 0.75;
      curbScale.set(ls, 1.0, ls * (0.8 + randCurb() * 0.4));
      curbDummy.compose(curbPos, curbQuat, curbScale);
      leafMesh.setMatrixAt(lIdx, curbDummy);
      leafMesh.setColorAt(lIdx, new THREE.Color(leafPalette[i % leafPalette.length]));
      lIdx++;
    }
    leafMesh.count = lIdx;
    leafMesh.instanceMatrix.needsUpdate = true;
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    this.scene.add(leafMesh);
  }

export function buildCoastalShorelineBoulders(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const boulderMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.75, 1.75),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.28,
        mossHeight: GHIBLI_SEA_LEVEL + 1.25,
        mossColor: '#3a5e28',
        dampRoughness: 0.22,
        dirtTint: '#363228'
      }
    );

    const boulderGeos = [
      createSculptedGraniteBoulderGeometry(14.3, 1.35, 0.92, 1.15, 3),
      createSculptedGraniteBoulderGeometry(31.7, 1.65, 0.72, 1.35, 3),
      createSculptedGraniteBoulderGeometry(57.9, 1.05, 1.25, 0.95, 3)
    ];

    const rand = mulberry32(6841);
    const placementsByVariant: Array<Array<{ mat: THREE.Matrix4; col: THREE.Color }>> = [[], [], []];
    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();

    // Dense rocky granite shelf below the seawall, around viaduct piers & western/eastern coastal headlands
    for (let i = 0; i < 260; i++) {
      const x = -142 + (i / 259) * 284 + (rand() - 0.5) * 1.4;
      const coastZ = getCoastlineZ(x);
      const band = rand();
      const isHeadland = (x < -46 || x > 34) && band > 0.45;
      const zOff = isHeadland ? 1.5 - rand() * 5.2 : band < 0.68 ? -0.5 - rand() * 3.1 : -5.4 - rand() * 3.2;
      const z = coastZ + zOff;
      const terrainY = getGhibliValleyHeight(x, z);
      const y = isHeadland
        ? terrainY - 0.15 + rand() * 0.45
        : Math.max(GHIBLI_SEA_LEVEL - 0.45, terrainY - 0.12) + (band < 0.68 ? rand() * 0.42 : -0.05);

      pos.set(x, y, z);
      euler.set((rand() - 0.5) * 0.45, rand() * Math.PI * 2, (rand() - 0.5) * 0.45);
      quat.setFromEuler(euler);
      const s = isHeadland ? 1.15 + rand() * 1.55 : 0.72 + rand() * 1.20;
      scale.set(s * (0.85 + rand() * 0.35), s * (0.76 + rand() * 0.48), s * (0.85 + rand() * 0.35));
      dummy.compose(pos, quat, scale);

      const tone = 0.82 + rand() * 0.26;
      placementsByVariant[i % boulderGeos.length].push({
        mat: dummy.clone(),
        col: new THREE.Color(tone, tone * 0.99, tone * 0.96)
      });
    }

    boulderGeos.forEach((geo, vIdx) => {
      const list = placementsByVariant[vIdx];
      if (list.length === 0) {
        geo.dispose();
        return;
      }
      const mesh = new THREE.InstancedMesh(geo, boulderMat, list.length);
      mesh.name = `CoastalGraniteBoulders_${vIdx + 1}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      list.forEach((item, i) => {
        mesh.setMatrixAt(i, item.mat);
        mesh.setColorAt(i, item.col);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.scene.add(mesh);
    });
  }

export function buildSeawallAndViaduct(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.88
      }),
      {
        macroScale: 0.20,
        mossHeight: GHIBLI_SEA_LEVEL + 1.35,
        mossColor: '#365826',
        dampRoughness: 0.24,
        dirtTint: '#3d362c'
      }
    );
    const timberMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap
      }),
      {
        macroScale: 0.30,
        mossHeight: GHIBLI_SEA_LEVEL + 0.5,
        mossColor: '#3d5828',
        dampRoughness: 0.44,
        dirtTint: '#3b2b1d'
      }
    );
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe499') });
    const railIronMat = new THREE.MeshStandardMaterial({ color: '#3b4856', roughness: 0.48, metalness: 0.38 });

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const addBox = (
      list: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rotY = 0,
      rotZ = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (list === stoneParts) {
        scaleGeometryUvs(g, Math.max(0.25, Math.max(w, d) * 0.36), Math.max(0.15, h * 0.36));
      }
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, rotZ, 'YXZ'));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
      list.push(prepareForMerge(g, m));
      g.dispose();
    };

    // 1. Stone Seawall + Coping + Smooth Slope-Aligned Seaside Railing hugging getCoastlineZ(x)
    const wallSegs = 72;
    const xStart = -112;
    const xEnd = 112;
    const stepX = (xEnd - xStart) / wallSegs;
    for (let i = 0; i < wallSegs; i++) {
      const x1 = xStart + i * stepX;
      const x2 = x1 + stepX;
      const xm = (x1 + x2) * 0.5;
      const z1 = getCoastlineZ(x1) + 0.8;
      const z2 = getCoastlineZ(x2) + 0.8;
      const zm = (z1 + z2) * 0.5;
      const horizLen = Math.hypot(x2 - x1, z2 - z1);
      const yaw = -Math.atan2(z2 - z1, x2 - x1);
      const topY1 = getGhibliValleyHeight(x1, z1 + 1.0) + 0.52;
      const topY2 = getGhibliValleyHeight(x2, z2 + 1.0) + 0.52;
      const topY = (topY1 + topY2) * 0.5;
      const slopeLen = Math.hypot(horizLen, topY2 - topY1) + 0.14;
      const slopePitch = Math.atan2(topY2 - topY1, horizLen);
      const baseBottom = GHIBLI_SEA_LEVEL - 1.6;
      const wallH = Math.max(0.6, topY - baseBottom);

      addBox(stoneParts, horizLen + 0.16, wallH, 1.1, xm, baseBottom + wallH * 0.5, zm, yaw);
      addBox(stoneParts, slopeLen, 0.24, 1.34, xm, topY + 0.12, zm, yaw, slopePitch);

      if (Math.abs(xm) <= 92) {
        addBox(ironParts, 0.11, 0.92, 0.11, xm, topY + 0.68, zm, yaw);
        addBox(woodParts, slopeLen, 0.09, 0.14, xm, topY + 1.12, zm, yaw, slopePitch);
        addBox(ironParts, slopeLen, 0.05, 0.05, xm, topY + 0.72, zm, yaw, slopePitch);
      }

      if (i % 6 === 3 && Math.abs(xm) <= 88) {
        addBox(stoneParts, 0.52, 1.1, 0.52, xm, topY + 0.65, zm + 0.15, yaw);
        addBox(glowParts, 0.28, 0.34, 0.28, xm, topY + 1.35, zm + 0.15, yaw);
        addBox(ironParts, 0.38, 0.10, 0.38, xm, topY + 1.56, zm + 0.15, yaw);
      }
    }

    // Cozy seaside wooden benches along the extended seawall promenade
    for (const bx of [-42.0, -7.5, 8.5, 42.0]) {
      const bz = getCoastlineZ(bx) + 2.3;
      const by = getGhibliValleyHeight(bx, bz);
      addBox(woodParts, 1.9, 0.10, 0.52, bx, by + 0.45, bz, 0.05);
      addBox(woodParts, 1.9, 0.42, 0.08, bx, by + 0.72, bz + 0.22, 0.05);
      addBox(ironParts, 0.08, 0.45, 0.46, bx - 0.78, by + 0.22, bz, 0.05);
      addBox(ironParts, 0.08, 0.45, 0.46, bx + 0.78, by + 0.22, bz, 0.05);
      this.contactAoSpots.push({ x: bx, z: bz, rx: 1.25, rz: 0.55, rotY: 0.05, strength: 0.42 });
    }

    // 2. Arched Coastal Stone Viaduct out over the sparkling bay (2x run length, z = getCoastlineZ(x) - 7.2)
    const viaductY = 0.55;
    const vSegs = 112;
    const vxStart = -248;
    const vxEnd = 248;
    const vStep = (vxEnd - vxStart) / vSegs;

    for (let i = 0; i < vSegs; i++) {
      const x1 = vxStart + i * vStep;
      const x2 = x1 + vStep;
      const xm = (x1 + x2) * 0.5;
      const z1 = getCoastlineZ(x1) - 7.2;
      const z2 = getCoastlineZ(x2) - 7.2;
      const zm = (z1 + z2) * 0.5;
      const len = Math.hypot(x2 - x1, z2 - z1) + 0.15;
      const yaw = -Math.atan2(z2 - z1, x2 - x1);

      addBox(stoneParts, len, 0.65, 3.2, xm, viaductY - 0.32, zm, yaw);
      addBox(stoneParts, len, 0.42, 0.28, xm, viaductY + 0.20, zm - 1.48, yaw);
      addBox(stoneParts, len, 0.42, 0.28, xm, viaductY + 0.20, zm + 1.48, yaw);
      addBox(ironParts, len, 0.10, 0.10, xm, viaductY + 0.14, zm - 0.62, yaw);
      addBox(ironParts, len, 0.10, 0.10, xm, viaductY + 0.14, zm + 0.62, yaw);

      for (let s = -0.3; s <= 0.31; s += 0.6) {
        const sx = xm + Math.cos(-yaw) * (s * vStep);
        const sz = zm + Math.sin(-yaw) * (s * vStep);
        addBox(woodParts, 0.24, 0.09, 1.75, sx, viaductY + 0.05, sz, yaw);
      }

      if (i % 2 === 0) {
        const pierBottom = GHIBLI_SEA_LEVEL - 2.0;
        const pierH = viaductY - 0.5 - pierBottom;
        addBox(stoneParts, 1.15, pierH, 2.75, xm, pierBottom + pierH * 0.5, zm, yaw);
      }
    }

    const group = new THREE.Group();
    group.name = 'SeawallAndCoastalViaduct';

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

    attachMerged(stoneParts, stoneMat, 'SeawallViaductMasonry');
    attachMerged(woodParts, timberMat, 'SeawallWoodRails');
    attachMerged(ironParts, railIronMat, 'SeawallAndTrackIron');
    attachMerged(glowParts, lanternGlowMat, 'SeawallBollardLights', false);

    this.scene.add(group);
  }
