import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createTroutMaterial,
  createTroutRippleMaterial,
  getMistyTrailCenterX
} from '../../../shaders/mistyForestShader';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  MistyForestScene,
  getMistyForestHeight,
  getStreamCenterX,
  prepareForMerge,
  pseudoRand,
  scaleGeometryUvs
} from '../MistyForestScene';

export function buildTrailSteppingStones(this: MistyForestScene, _stoneMasonry: PbrTextureSet, graniteCliff: PbrTextureSet, timberBeam: PbrTextureSet): void {
    const stoneGeo = new THREE.CylinderGeometry(0.42, 0.54, 0.16, 7, 1);
    const posAttr = stoneGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const ang = Math.atan2(vz, vx);
      // Angular split-flagstone profile with gently weathered low-profile top face
      const edgeFacet = 0.92 + Math.sin(ang * 3.0 + 0.4) * 0.14 + Math.cos(ang * 5.0 - 0.2) * 0.09;
      const topUndul = vy > 0 ? (Math.sin(vx * 4.5 + vz * 3.2) * 0.010) : 0.0;
      posAttr.setXYZ(i, vx * edgeFacet, vy + topUndul, vz * edgeFacet);
    }
    stoneGeo.computeVertexNormals();

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#727872',
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: graniteCliff.roughnessMap,
      roughness: 0.78,
      aoMap: graniteCliff.aoMap
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.34,
      dampYScale: 1.65,
      wetStreamFactor: 0.72,
      cacheKey: 'misty-trail-stones-pbr-v4'
    });
    applyWorldSpaceWeathering(stoneMat, {
      macroScale: 0.34,
      mossHeight: 0.35,
      mossColor: '#254e1b',
      dampRoughness: 0.24,
      dirtTint: '#2b2218'
    });

    const stones: Array<{ x: number; z: number; sx: number; sz: number; rot: number }> = [];
    // West trail: from z=13.5 approaching bridge west abutment at z=-3.2
    for (let s = 0; s < 22; s++) {
      const z = 13.2 - s * 0.76;
      const cx = getMistyTrailCenterX(z);
      const lat = (s % 2 === 0 ? -1 : 1) * (0.12 + pseudoRand(s * 3.7) * 0.20);
      const x = cx + lat;
      if (Math.abs(x - getStreamCenterX(z)) < 5.6) continue;
      stones.push({
        x,
        z,
        sx: 0.80 + pseudoRand(s * 5.1) * 0.38,
        sz: 0.72 + pseudoRand(s * 7.3) * 0.36,
        rot: pseudoRand(s * 9.7) * Math.PI * 2
      });
    }
    // West Shrine Branch Trail: connecting west bridgehead (-8.2, -5.6) directly to Torii Shrine steps (-14.6, -12.4)
    for (let s = 0; s < 14; s++) {
      const t = (s + 0.5) / 14;
      const cx = -8.2 + (-14.6 - (-8.2)) * t;
      const cz = -5.6 + (-12.4 - (-5.6)) * t + Math.sin(t * Math.PI) * 0.65;
      const lat = (s % 2 === 0 ? -1 : 1) * 0.16;
      stones.push({
        x: cx + lat * 0.35,
        z: cz + lat,
        sx: 0.78 + pseudoRand(s * 4.7 + 120) * 0.34,
        sz: 0.70 + pseudoRand(s * 6.9 + 120) * 0.32,
        rot: pseudoRand(s * 8.3 + 120) * Math.PI * 2
      });
    }
    // East Cabin Branch Trail: connecting east bridgehead (3.0, -6.5) -> clearing (14.5, -10.5) -> Cabin porch steps (24.6, -14.8)
    for (let s = 0; s < 26; s++) {
      const t = (s + 0.5) / 26;
      const cx = 3.0 + (24.6 - 3.0) * t;
      const cz = -6.5 + (-14.8 - (-6.5)) * t + Math.sin(t * Math.PI) * 1.1;
      const lat = (s % 2 === 0 ? 1 : -1) * 0.16;
      if (Math.abs(cx - getStreamCenterX(cz)) < 5.6) continue;
      stones.push({
        x: cx + lat * 0.35,
        z: cz + lat,
        sx: 0.78 + pseudoRand(s * 5.3 + 210) * 0.36,
        sz: 0.70 + pseudoRand(s * 7.1 + 210) * 0.34,
        rot: pseudoRand(s * 9.5 + 210) * Math.PI * 2
      });
    }
    // East trail: leaving bridge east abutment at z=-9.2 into sunbeam glade
    for (let s = 0; s < 14; s++) {
      const z = -9.6 - s * 0.85;
      const cx = getMistyTrailCenterX(z);
      const lat = (s % 2 === 0 ? 1 : -1) * (0.14 + pseudoRand(s * 4.3 + 20) * 0.22);
      const x = cx + lat;
      if (Math.abs(x - getStreamCenterX(z)) < 5.6) continue;
      stones.push({
        x,
        z,
        sx: 0.82 + pseudoRand(s * 6.1 + 20) * 0.36,
        sz: 0.72 + pseudoRand(s * 8.3 + 20) * 0.34,
        rot: pseudoRand(s * 10.7 + 20) * Math.PI * 2
      });
    }
    // Extended downstream trail: leading south from spawn (z=14) to Downstream Stone Viewing Bridge (z=54) and outer fern glade
    for (let s = 0; s < 38; s++) {
      const z = 15.0 + s * 0.88;
      const cx = getMistyTrailCenterX(z);
      const lat = (s % 2 === 0 ? -1 : 1) * (0.14 + pseudoRand(s * 3.1 + 50) * 0.22);
      const x = cx + lat;
      if (Math.abs(x - getStreamCenterX(z)) < 5.6) continue;
      stones.push({
        x,
        z,
        sx: 0.82 + pseudoRand(s * 5.3 + 50) * 0.38,
        sz: 0.72 + pseudoRand(s * 7.7 + 50) * 0.34,
        rot: pseudoRand(s * 9.1 + 50) * Math.PI * 2
      });
    }
    for (let s = 0; s < 22; s++) {
      const z = 61.5 + s * 0.92;
      const cx = getStreamCenterX(z) + 7.2 + Math.sin(z * 0.08) * 1.4;
      const lat = (s % 2 === 0 ? 1 : -1) * 0.20;
      const x = cx + lat;
      if (Math.abs(x - getStreamCenterX(z)) < 5.6) continue;
      stones.push({
        x,
        z,
        sx: 0.82 + pseudoRand(s * 6.7 + 90) * 0.36,
        sz: 0.72 + pseudoRand(s * 8.9 + 90) * 0.32,
        rot: pseudoRand(s * 11.3 + 90) * Math.PI * 2
      });
    }

    const mesh = new THREE.InstancedMesh(stoneGeo, stoneMat, stones.length);
    mesh.name = 'InstancedTrailSteppingStones';
    mesh.receiveShadow = true;

    const dummy = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();

    const stepEuler = new THREE.Euler();
    stones.forEach((st, idx) => {
      const y = getMistyForestHeight(st.x, st.z);
      // Sink flagstone base deeply into damp trail mud with subtle organic tilt
      p.set(st.x, y - 0.052, st.z);
      stepEuler.set(
        (pseudoRand(idx * 4.1) - 0.5) * 0.055,
        st.rot,
        (pseudoRand(idx * 6.3) - 0.5) * 0.055
      );
      q.setFromEuler(stepEuler);
      sc.set(st.sx, 1.0, st.sz);
      dummy.compose(p, q, sc);
      mesh.setMatrixAt(idx, dummy);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);

    // Outer Stone Tōrō Trail Lanterns along the deeper woodland trails & glade approaches
    const toroSpots: Array<[number, number]> = [
      [-6.5, 28.0],
      [-5.2, 43.0],
      [11.5, 65.0],
      [16.0, 82.0],
      [-36.5, 45.0],
      [34.5, 42.0],
      [-33.0, -48.0],
      [31.5, -52.0]
    ];
    const toroGraniteParts: THREE.BufferGeometry[] = [];
    const toroCedarParts: THREE.BufferGeometry[] = [];
    const toroRoofParts: THREE.BufferGeometry[] = [];
    const toroGlowParts: THREE.BufferGeometry[] = [];
    const toroGroup = new THREE.Group();
    toroGroup.name = 'OuterTrailToroLanterns';

    for (const [tx, tz] of toroSpots) {
      if (this.isExcludedFromShrine(tx, tz)) continue;
      const ty = getMistyForestHeight(tx, tz) - 0.05;
      const tMat = new THREE.Matrix4().makeTranslation(tx, ty, tz);

      const addT = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
        scaleGeometryUvs(g, 0.28, 0.28);
        g.translate(lx, ly, lz);
        arr.push(prepareForMerge(g, tMat, true));
        g.dispose();
      };

      addT(toroGraniteParts, new THREE.CylinderGeometry(0.32, 0.40, 0.22, 6), 0, 0.11, 0);
      addT(toroGraniteParts, new THREE.CylinderGeometry(0.13, 0.16, 0.86, 8), 0, 0.65, 0);
      addT(toroGraniteParts, new THREE.CylinderGeometry(0.28, 0.18, 0.16, 6), 0, 1.16, 0);
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
        addT(toroCedarParts, new THREE.BoxGeometry(0.055, 0.32, 0.055), Math.cos(ang) * 0.16, 1.40, Math.sin(ang) * 0.16);
      }
      addT(toroGlowParts, new THREE.BoxGeometry(0.22, 0.26, 0.22), 0, 1.40, 0);
      addT(toroRoofParts, new THREE.ConeGeometry(0.46, 0.26, 6), 0, 1.69, 0);
      addT(toroRoofParts, new THREE.SphereGeometry(0.08, 8, 6), 0, 1.86, 0);

      const pt = new THREE.PointLight('#ffb15a', 1.15, 9.5, 2.0);
      pt.position.set(tx, ty + 1.45, tz);
      toroGroup.add(pt);
    }

    const toroGraniteMat = new THREE.MeshStandardMaterial({
      color: '#cfd2ce',
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: graniteCliff.roughnessMap,
      roughness: 0.92,
      aoMap: graniteCliff.aoMap,
      aoMapIntensity: 0.9
    });
    this.applyWorldMossAndDampness(toroGraniteMat, {
      mossAmount: 0.72,
      dampYScale: 0.55,
      wetStreamFactor: 0.20,
      cacheKey: 'misty-outer-toro-granite-v1'
    });
    const toroCedarMat = new THREE.MeshStandardMaterial({
      color: '#5c3c27',
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 0.88,
      aoMap: timberBeam.aoMap
    });
    const toroRoofMat = new THREE.MeshStandardMaterial({
      color: '#6e736d',
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: graniteCliff.roughnessMap,
      roughness: 0.88,
      metalness: 0.0
    });
    const toroGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe8b2',
      emissive: new THREE.Color('#ff9d36'),
      emissiveIntensity: 1.95,
      roughness: 0.32
    });

    if (toroGraniteParts.length > 0) {
      const mG = new THREE.Mesh(mergeGeometries(toroGraniteParts, false)!, toroGraniteMat);
      mG.name = 'OuterToroGranitePosts';
      mG.castShadow = true;
      mG.receiveShadow = true;
      toroGroup.add(mG);

      const mC = new THREE.Mesh(mergeGeometries(toroCedarParts, false)!, toroCedarMat);
      mC.name = 'OuterToroCedarFrames';
      toroGroup.add(mC);

      const mR = new THREE.Mesh(mergeGeometries(toroRoofParts, false)!, toroRoofMat);
      mR.name = 'OuterToroBronzeCaps';
      mR.castShadow = true;
      toroGroup.add(mR);

      const mL = new THREE.Mesh(mergeGeometries(toroGlowParts, false)!, toroGlowMat);
      mL.name = 'OuterToroLanternCores';
      toroGroup.add(mL);
    }
    toroGraniteParts.forEach((g) => g.dispose());
    toroCedarParts.forEach((g) => g.dispose());
    toroRoofParts.forEach((g) => g.dispose());
    toroGlowParts.forEach((g) => g.dispose());
    this.scene.add(toroGroup);
  }

export function buildForestShrine(this: MistyForestScene, stoneMasonry: PbrTextureSet, graniteCliff: PbrTextureSet, timberBeam: PbrTextureSet): void {
    const sx = -18.0;
    const sz = -15.0;
    const sy = getMistyForestHeight(sx, sz);

    const shrineGroup = new THREE.Group();
    shrineGroup.name = 'AncientForestShrine';
    shrineGroup.position.set(sx, sy, sz);
    shrineGroup.rotation.y = 1.02; // Framed cleanly in left-third sightline facing trail & footbridge

    const stoneParts: THREE.BufferGeometry[] = [];
    const graniteParts: THREE.BufferGeometry[] = [];
    const cedarParts: THREE.BufferGeometry[] = [];
    const bronzeRoofParts: THREE.BufferGeometry[] = [];
    const lanternGlowParts: THREE.BufferGeometry[] = [];

    const addPart = (
      arr: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0,
      uvScale = 0.35
    ) => {
      scaleGeometryUvs(geo, uvScale, uvScale);
      if (rx !== 0 || ry !== 0 || rz !== 0) {
        geo.rotateX(rx);
        geo.rotateY(ry);
        geo.rotateZ(rz);
      }
      geo.translate(lx, ly, lz);
      arr.push(prepareForMerge(geo, undefined, true));
      geo.dispose();
    };

    // 1. Stone Terrace Platform & 7 Ascending Chiseled Stone Steps (+Z approach)
    addPart(stoneParts, new THREE.BoxGeometry(6.8, 0.72, 6.2), 0, -0.08, -0.8, 0, 0, 0, 0.45);
    addPart(stoneParts, new THREE.BoxGeometry(7.05, 0.14, 6.45), 0, 0.28, -0.8, 0, 0, 0, 0.45);

    for (let s = 0; s < 7; s++) {
      const stepZ = 2.65 + s * 0.68;
      const stepY = 0.16 - s * 0.16;
      const stepW = 2.85 + s * 0.08;
      addPart(stoneParts, new THREE.BoxGeometry(stepW, 0.28, 0.72), 0, stepY, stepZ, 0, 0, 0, 0.3);
      for (const side of [-1, 1]) {
        addPart(stoneParts, new THREE.BoxGeometry(0.28, 0.36, 0.76), side * (stepW * 0.5 + 0.12), stepY + 0.08, stepZ, 0, 0, 0, 0.24);
      }
    }

    // 2. Multi-Material Forest Torii Gate (Mossy Granite Plinths/Pillars + Dark Cedar Lintels + Patinated Bronze Cap)
    const toriiZ = 1.45;
    const pillarSpan = 1.85;
    const pillarH = 4.35;
    for (const side of [-1, 1]) {
      const px = side * pillarSpan;
      // Mossy carved granite octagonal plinth base (kamebara) & collar
      addPart(graniteParts, new THREE.CylinderGeometry(0.42, 0.52, 0.46, 8), px, 0.50, toriiZ, 0, 0, 0, 0.32);
      addPart(graniteParts, new THREE.CylinderGeometry(0.30, 0.38, 0.24, 8), px, 0.80, toriiZ, 0, 0, 0, 0.32);
      // Tapered inward-battered granite column (hashira)
      addPart(graniteParts, new THREE.CylinderGeometry(0.22, 0.28, pillarH - 0.30, 12), px * 0.96, 0.64 + (pillarH - 0.30) * 0.5, toriiZ, 0, 0, side * 0.035, 0.42);
      // Patinated dark bronze weather collar ring where pillar meets lower tie-beam
      addPart(bronzeRoofParts, new THREE.CylinderGeometry(0.245, 0.255, 0.14, 12), px * 0.95, 3.82, toriiZ, 0, 0, side * 0.035, 0.28);
    }

    // Dark cedar / weathered cypress lower tie-beam (nuki) with timber wedges (kusabi)
    addPart(cedarParts, new THREE.BoxGeometry(4.85, 0.24, 0.28), 0, 3.82, toriiZ, 0, 0, 0, 0.36);
    for (const side of [-1, 1]) {
      addPart(cedarParts, new THREE.BoxGeometry(0.16, 0.36, 0.34), side * pillarSpan * 0.95, 3.82, toriiZ, 0, 0, 0, 0.25);
    }
    // Dark cedar upper sub-lintel (shimaki) + central cedar tablet (gakuzuka) with bronze plaque frame
    addPart(cedarParts, new THREE.BoxGeometry(5.35, 0.26, 0.38), 0, 4.74, toriiZ, 0, 0, 0, 0.38);
    addPart(cedarParts, new THREE.BoxGeometry(0.48, 0.78, 0.26), 0, 4.26, toriiZ, 0, 0, 0, 0.28);
    addPart(bronzeRoofParts, new THREE.BoxGeometry(0.32, 0.56, 0.30), 0, 4.26, toriiZ, 0, 0, 0, 0.28);
    // Segmented curved upturned cedar top lintel (kasagi) + patinated dark bronze weather roof cap
    for (let k = -2; k <= 2; k++) {
      const kx = k * 1.12;
      const ky = 5.02 + Math.abs(k) * Math.abs(k) * 0.045;
      const kTilt = k * 0.055;
      addPart(cedarParts, new THREE.BoxGeometry(1.18, 0.20, 0.46), kx, ky, toriiZ, 0, 0, kTilt, 0.34);
      addPart(bronzeRoofParts, new THREE.BoxGeometry(1.22, 0.08, 0.54), kx, ky + 0.13, toriiZ, 0, 0, kTilt, 0.34);
    }

    // 3. Pair of Carved Stone Tōrō Lanterns flanking the shrine terrace (bronze caps + glowing shoji paper cores)
    for (const side of [-1, 1]) {
      const lx = side * 2.45;
      const lz = 0.05;
      addPart(graniteParts, new THREE.CylinderGeometry(0.34, 0.42, 0.24, 6), lx, 0.44, lz, 0, 0, 0, 0.28);
      addPart(graniteParts, new THREE.CylinderGeometry(0.14, 0.17, 0.92, 8), lx, 1.02, lz, 0, 0, 0, 0.30);
      addPart(graniteParts, new THREE.CylinderGeometry(0.30, 0.20, 0.18, 6), lx, 1.56, lz, 0, 0, 0, 0.28);
      // Corner mullions & delicate shoji lattice around firebox (hibukuro)
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
        addPart(cedarParts, new THREE.BoxGeometry(0.06, 0.34, 0.06), lx + Math.cos(ang) * 0.17, 1.82, lz + Math.sin(ang) * 0.17, 0, 0, 0, 0.2);
      }
      // Glowing warm shoji paper lantern core
      addPart(lanternGlowParts, new THREE.BoxGeometry(0.24, 0.28, 0.24), lx, 1.82, lz, 0, 0, 0, 1.0);
      // Patinated dark bronze lantern pagoda roof (kasa) & finial (hōju)
      addPart(bronzeRoofParts, new THREE.ConeGeometry(0.48, 0.28, 6), lx, 2.12, lz, 0, 0, 0, 0.32);
      addPart(bronzeRoofParts, new THREE.SphereGeometry(0.09, 8, 6), lx, 2.30, lz, 0, 0, 0, 0.2);
    }

    const shrineLight = new THREE.PointLight('#ffb15a', 2.1, 14.0, 2.0);
    shrineLight.position.set(0, 2.1, -0.3);
    shrineGroup.add(shrineLight);

    // 4. Mossy Carved Granite & Stone Hokora Shrine Sanctuary at rear of terrace (z = -2.25)
    //    with dark cedar framing, patinated dark bronze/slate pitched roof & glowing shoji core
    const hz = -2.25;
    addPart(graniteParts, new THREE.BoxGeometry(1.85, 0.38, 1.65), 0, 0.52, hz, 0, 0, 0, 0.35);
    addPart(stoneParts, new THREE.BoxGeometry(1.28, 1.15, 1.12), 0, 1.28, hz, 0, 0, 0, 0.38);
    // Dark cedar alcove frame & shoji grid mullions over glowing shoji paper core
    addPart(cedarParts, new THREE.BoxGeometry(0.56, 0.64, 0.10), 0, 1.24, hz + 0.54, 0, 0, 0, 0.25);
    addPart(lanternGlowParts, new THREE.BoxGeometry(0.42, 0.52, 0.12), 0, 1.24, hz + 0.55, 0, 0, 0, 1.0);
    addPart(cedarParts, new THREE.BoxGeometry(0.032, 0.52, 0.04), 0, 1.24, hz + 0.61, 0, 0, 0, 0.2);
    addPart(cedarParts, new THREE.BoxGeometry(0.42, 0.032, 0.04), 0, 1.24, hz + 0.61, 0, 0, 0, 0.2);
    addPart(cedarParts, new THREE.BoxGeometry(0.42, 0.028, 0.04), 0, 1.38, hz + 0.61, 0, 0, 0, 0.2);
    // Patinated dark bronze / slate pitched shrine roof + ridge beam & ornamental katsuogi logs
    addPart(bronzeRoofParts, new THREE.BoxGeometry(1.04, 0.22, 1.66), -0.48, 2.08, hz, 0, 0, 0.52, 0.36);
    addPart(bronzeRoofParts, new THREE.BoxGeometry(1.04, 0.22, 1.66), 0.48, 2.08, hz, 0, 0, -0.52, 0.36);
    addPart(bronzeRoofParts, new THREE.BoxGeometry(0.24, 0.18, 1.76), 0, 2.36, hz, 0, 0, 0, 0.30);
    for (const kz of [-0.42, 0.0, 0.42]) {
      addPart(bronzeRoofParts, new THREE.CylinderGeometry(0.065, 0.065, 0.44, 8), 0, 2.48, hz + kz, 0, 0, Math.PI * 0.5, 0.25);
    }

    // 5. Mossy Stone Tsukubai Purification Basin + Bamboo Spout beside the terrace steps
    addPart(graniteParts, new THREE.CylinderGeometry(0.46, 0.54, 0.52, 8), -2.05, 0.54, 2.15, 0, 0, 0, 0.30);
    addPart(cedarParts, new THREE.CylinderGeometry(0.045, 0.055, 0.92, 6), -2.42, 0.62, 2.02, 0, 0, -0.06, 0.25);
    addPart(cedarParts, new THREE.CylinderGeometry(0.032, 0.036, 0.54, 6), -2.20, 0.92, 2.08, 0, 0.2, 1.38, 0.25);

    // 6. Mossy granite shoulder boulders & low stone-bank outcrops blending the terrace slab organically into the knoll
    const shoulderRocks: Array<[number, number, number, number, number, number]> = [
      [-3.55, -0.18, 2.15, 1.25, 0.62, 1.15],
      [3.55, -0.16, 2.05, 1.30, 0.64, 1.10],
      [-3.70, -0.22, -0.45, 1.35, 0.68, 1.45],
      [3.70, -0.20, -0.60, 1.32, 0.66, 1.40],
      [-3.40, -0.18, -3.55, 1.45, 0.72, 1.25],
      [3.35, -0.18, -3.50, 1.40, 0.70, 1.20],
      [0.0, -0.22, -4.15, 2.10, 0.68, 1.05],
      [-1.95, -0.58, 4.10, 0.95, 0.45, 1.45],
      [1.95, -0.58, 4.10, 0.95, 0.45, 1.45],
      [-2.15, -0.92, 6.20, 0.90, 0.42, 1.25],
      [2.15, -0.92, 6.20, 0.90, 0.42, 1.25]
    ];
    const rMat4 = new THREE.Matrix4();
    const rPos = new THREE.Vector3();
    const rQuat = new THREE.Quaternion();
    const rScl = new THREE.Vector3();
    shoulderRocks.forEach(([rx, ry, rz, sxR, syR, szR], rIdx) => {
      const rockGeo = this.createSculptedBoulderGeometry();
      rPos.set(rx, ry, rz);
      rQuat.setFromEuler(new THREE.Euler(0.08 * Math.sin(rIdx), rIdx * 1.1, 0.06 * Math.cos(rIdx)));
      rScl.set(sxR, syR, szR);
      rMat4.compose(rPos, rQuat, rScl);
      graniteParts.push(prepareForMerge(rockGeo, rMat4, true));
      rockGeo.dispose();
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#9aa09a',
      map: stoneMasonry.map,
      normalMap: stoneMasonry.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: stoneMasonry.roughnessMap,
      roughness: 1.0,
      aoMap: stoneMasonry.aoMap,
      aoMapIntensity: 0.92
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.88,
      dampYScale: 0.60,
      wetStreamFactor: 0.22,
      cacheKey: 'misty-shrine-stone-v2'
    });
    applyWorldSpaceWeathering(stoneMat, {
      macroScale: 0.34,
      mossHeight: sy + 1.35,
      mossColor: '#285a1e',
      dampRoughness: 0.36,
      dirtTint: '#322b20'
    });

    const graniteMat = new THREE.MeshStandardMaterial({
      color: '#cfd2ce',
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.58, 1.58),
      roughnessMap: graniteCliff.roughnessMap,
      roughness: 0.92,
      aoMap: graniteCliff.aoMap,
      aoMapIntensity: 0.92
    });
    this.applyWorldMossAndDampness(graniteMat, {
      mossAmount: 0.68,
      dampYScale: 0.42,
      wetStreamFactor: 0.12,
      cacheKey: 'misty-shrine-granite-v2'
    });
    applyWorldSpaceWeathering(graniteMat, {
      macroScale: 0.28,
      mossHeight: sy + 1.8,
      mossColor: '#2b5e20',
      dampRoughness: 0.42,
      dirtTint: '#363026'
    });

    const cedarMat = new THREE.MeshStandardMaterial({
      color: '#5c3c27',
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.42, 1.42),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 0.88,
      aoMap: timberBeam.aoMap,
      aoMapIntensity: 0.92
    });
    this.applyWorldMossAndDampness(cedarMat, {
      mossAmount: 0.28,
      dampYScale: 0.25,
      wetStreamFactor: 0.0,
      cacheKey: 'misty-shrine-cedar-v1'
    });
    applyWorldSpaceWeathering(cedarMat, {
      macroScale: 0.34,
      mossHeight: sy + 1.4,
      mossColor: '#2e5822',
      dampRoughness: 0.48,
      dirtTint: '#2c1e14'
    });

    const bronzeRoofMat = new THREE.MeshStandardMaterial({
      color: '#2c3934',
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.44,
      metalness: 0.48,
      aoMap: graniteCliff.aoMap,
      aoMapIntensity: 0.85
    });
    this.applyWorldMossAndDampness(bronzeRoofMat, {
      mossAmount: 0.34,
      dampYScale: 0.25,
      wetStreamFactor: 0.0,
      cacheKey: 'misty-shrine-bronze-v1'
    });
    applyWorldSpaceWeathering(bronzeRoofMat, {
      macroScale: 0.38,
      mossHeight: sy + 2.5,
      mossColor: '#36643a',
      dampRoughness: 0.36,
      dirtTint: '#1f2824'
    });

    const stoneMesh = new THREE.Mesh(mergeGeometries(stoneParts, false)!, stoneMat);
    stoneMesh.name = 'ForestShrineTerrace';
    stoneMesh.castShadow = true;
    stoneMesh.receiveShadow = true;
    stoneParts.forEach((g) => g.dispose());
    shrineGroup.add(stoneMesh);

    const graniteMesh = new THREE.Mesh(mergeGeometries(graniteParts, false)!, graniteMat);
    graniteMesh.name = 'ForestShrineGraniteBase';
    graniteMesh.castShadow = true;
    graniteMesh.receiveShadow = true;
    graniteParts.forEach((g) => g.dispose());
    shrineGroup.add(graniteMesh);

    const cedarMesh = new THREE.Mesh(mergeGeometries(cedarParts, false)!, cedarMat);
    cedarMesh.name = 'ForestShrineToriiCedar';
    cedarMesh.castShadow = true;
    cedarMesh.receiveShadow = true;
    cedarParts.forEach((g) => g.dispose());
    shrineGroup.add(cedarMesh);

    const bronzeRoofMesh = new THREE.Mesh(mergeGeometries(bronzeRoofParts, false)!, bronzeRoofMat);
    bronzeRoofMesh.name = 'ForestShrineBronzeRoof';
    bronzeRoofMesh.castShadow = true;
    bronzeRoofMesh.receiveShadow = true;
    bronzeRoofParts.forEach((g) => g.dispose());
    shrineGroup.add(bronzeRoofMesh);

    const glowMesh = new THREE.Mesh(
      mergeGeometries(lanternGlowParts, false)!,
      new THREE.MeshStandardMaterial({
        color: '#ffe8b2',
        emissive: new THREE.Color('#ff9d36'),
        emissiveIntensity: 2.05,
        roughness: 0.32
      })
    );
    glowMesh.name = 'ForestShrineLanterns';
    lanternGlowParts.forEach((g) => g.dispose());
    shrineGroup.add(glowMesh);

    this.scene.add(shrineGroup);
  }

export function buildRangerWatchtower(this: MistyForestScene, timberBeam: PbrTextureSet, stoneMasonry: PbrTextureSet, graniteCliff: PbrTextureSet): void {
    const wx = 28.0;
    const wz = -18.0;
    const wy = getMistyForestHeight(wx, wz);

    const towerGroup = new THREE.Group();
    towerGroup.name = 'EasternRangerWatchtower';
    towerGroup.position.set(wx, wy, wz);
    towerGroup.rotation.y = -0.78; // Oriented toward the stream, footbridge & western shrine

    const stoneParts: THREE.BufferGeometry[] = [];
    const timberParts: THREE.BufferGeometry[] = [];
    const roofParts: THREE.BufferGeometry[] = [];
    const windowParts: THREE.BufferGeometry[] = [];

    const addPart = (
      arr: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0,
      uvScaleU = 0.5,
      uvScaleV = 0.5
    ) => {
      scaleGeometryUvs(geo, uvScaleU, uvScaleV);
      if (rx !== 0 || ry !== 0 || rz !== 0) {
        geo.rotateX(rx);
        geo.rotateY(ry);
        geo.rotateZ(rz);
      }
      geo.translate(lx, ly, lz);
      arr.push(prepareForMerge(geo, undefined, true));
      geo.dispose();
    };

    // 1. Stone Masonry Foundation Piers & Exterior Stone Chimney
    const deckW = 5.4;
    const deckD = 5.0;
    for (const px of [-deckW * 0.44, 0, deckW * 0.44]) {
      for (const pz of [-deckD * 0.44, deckD * 0.44]) {
        addPart(stoneParts, new THREE.BoxGeometry(0.68, 1.65, 0.68), px, 0.25, pz, 0, 0, 0, 0.35, 0.35);
      }
    }
    // Tall stone chimney stack on +X side
    addPart(stoneParts, new THREE.BoxGeometry(0.88, 7.6, 0.88), 2.15, 3.6, -0.6, 0, 0, 0, 0.4, 1.2);
    addPart(stoneParts, new THREE.BoxGeometry(1.04, 0.20, 1.04), 2.15, 7.45, -0.6, 0, 0, 0, 0.35, 0.35);

    // 2. Elevated Timber Porch Deck (y = 1.05m) & Exterior Wooden Steps (+Z)
    const deckY = 1.05;
    addPart(timberParts, new THREE.BoxGeometry(deckW, 0.22, deckD), 0, deckY, 0, 0, 0, 0, 1.4, 1.4);
    for (let s = 0; s < 5; s++) {
      addPart(timberParts, new THREE.BoxGeometry(1.65, 0.16, 0.42), 0, deckY - 0.16 - s * 0.20, deckD * 0.5 + 0.24 + s * 0.38, 0, 0, 0, 0.8, 0.4);
    }

    // Porch & Upper Lookout Deck Railings
    const addRailingRun = (x0: number, z0: number, x1: number, z1: number, baseY: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const midX = (x0 + x1) * 0.5;
      const midZ = (z0 + z1) * 0.5;
      addPart(timberParts, new THREE.BoxGeometry(0.09, 0.08, len), midX, baseY + 0.88, midZ, 0, yaw, 0, 1.2, 0.2);
      addPart(timberParts, new THREE.BoxGeometry(0.07, 0.06, len), midX, baseY + 0.46, midZ, 0, yaw, 0, 1.2, 0.2);
    };

    // Lower porch posts & railings (leaving center stairs open)
    for (const px of [-deckW * 0.46, -0.85, 0.85, deckW * 0.46]) {
      addPart(timberParts, new THREE.BoxGeometry(0.14, 0.96, 0.14), px, deckY + 0.52, deckD * 0.46, 0, 0, 0, 0.4, 0.9);
    }
    addRailingRun(-deckW * 0.46, deckD * 0.46, -0.85, deckD * 0.46, deckY);
    addRailingRun(0.85, deckD * 0.46, deckW * 0.46, deckD * 0.46, deckY);
    addRailingRun(-deckW * 0.46, -deckD * 0.46, -deckW * 0.46, deckD * 0.46, deckY);
    addRailingRun(deckW * 0.46, -deckD * 0.46, deckW * 0.46, deckD * 0.46, deckY);

    // 3. Main Ranger Cabin Body (3.8m x 3.6m, height 2.55m) + Upper Watchtower Observation Deck (y = 3.7m)
    const cabW = 3.8;
    const cabD = 3.6;
    const cabH = 2.55;
    const cabZ = -0.35;
    addPart(timberParts, new THREE.BoxGeometry(cabW, cabH, cabD), 0, deckY + cabH * 0.5 + 0.08, cabZ, 0, 0, 0, 1.8, 1.4);

    // Upper Watchtower Observation Platform + 4 Corner Watchtower Posts
    const upperY = deckY + cabH + 0.18;
    const upperW = 4.5;
    const upperD = 4.3;
    addPart(timberParts, new THREE.BoxGeometry(upperW, 0.20, upperD), 0, upperY, cabZ, 0, 0, 0, 1.4, 1.4);

    for (const px of [-upperW * 0.45, upperW * 0.45]) {
      for (const pz of [cabZ - upperD * 0.45, cabZ + upperD * 0.45]) {
        addPart(timberParts, new THREE.BoxGeometry(0.16, 2.15, 0.16), px, upperY + 1.05, pz, 0, 0, 0, 0.4, 1.4);
      }
    }
    addRailingRun(-upperW * 0.45, cabZ + upperD * 0.45, upperW * 0.45, cabZ + upperD * 0.45, upperY);
    addRailingRun(-upperW * 0.45, cabZ - upperD * 0.45, upperW * 0.45, cabZ - upperD * 0.45, upperY);
    addRailingRun(-upperW * 0.45, cabZ - upperD * 0.45, -upperW * 0.45, cabZ + upperD * 0.45, upperY);
    addRailingRun(upperW * 0.45, cabZ - upperD * 0.45, upperW * 0.45, cabZ + upperD * 0.45, upperY);

    // Upper lookout glass-walled watchroom core (2.6m x 2.5m) with warm beacon glow
    addPart(timberParts, new THREE.BoxGeometry(2.6, 1.55, 2.5), 0, upperY + 0.85, cabZ, 0, 0, 0, 1.2, 1.0);

    // 4. Steep Pitched Watchtower Gable Roof
    const roofBaseY = upperY + 1.85;
    const roofRise = 1.45;
    const slopeLen = Math.hypot(upperW * 0.56, roofRise);
    const roofAngle = Math.atan2(roofRise, upperW * 0.56);
    addPart(roofParts, new THREE.BoxGeometry(slopeLen, 0.16, upperD + 0.85), -upperW * 0.27, roofBaseY + roofRise * 0.45, cabZ, 0, 0, roofAngle, 1.8, 1.8);
    addPart(roofParts, new THREE.BoxGeometry(slopeLen, 0.16, upperD + 0.85), upperW * 0.27, roofBaseY + roofRise * 0.45, cabZ, 0, 0, -roofAngle, 1.8, 1.8);
    addPart(timberParts, new THREE.BoxGeometry(0.20, 0.22, upperD + 0.95), 0, roofBaseY + roofRise - 0.04, cabZ, 0, 0, 0, 0.4, 1.4);

    // 5. Recessed Warm Glowing Windows with 3D Timber Muntin Bars & Sills
    const addCabinWindow = (lx: number, ly: number, lz: number, rotY: number, winW = 0.88, winH = 0.84) => {
      const winMat = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      const pushW = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, tx: number, ty: number, tz: number) => {
        g.translate(tx, ty, tz);
        arr.push(prepareForMerge(g, winMat, true));
        g.dispose();
      };
      pushW(windowParts, new THREE.BoxGeometry(winW, winH, 0.06), 0, 0, 0.02);
      pushW(timberParts, new THREE.BoxGeometry(winW + 0.14, 0.09, 0.12), 0, winH * 0.52, 0.05);
      pushW(timberParts, new THREE.BoxGeometry(0.09, winH + 0.08, 0.12), -winW * 0.52, 0, 0.05);
      pushW(timberParts, new THREE.BoxGeometry(0.09, winH + 0.08, 0.12), winW * 0.52, 0, 0.05);
      pushW(timberParts, new THREE.BoxGeometry(0.045, winH, 0.09), 0, 0, 0.06);
      pushW(timberParts, new THREE.BoxGeometry(winW, 0.045, 0.09), 0, 0.02, 0.06);
      pushW(stoneParts, new THREE.BoxGeometry(winW + 0.22, 0.10, 0.18), 0, -winH * 0.54, 0.07);
    };

    // Lower cabin windows
    addCabinWindow(-1.05, deckY + 1.48, cabZ + cabD * 0.5 + 0.02, 0);
    addCabinWindow(1.05, deckY + 1.48, cabZ + cabD * 0.5 + 0.02, 0);
    addCabinWindow(-cabW * 0.5 - 0.02, deckY + 1.48, cabZ, -Math.PI * 0.5);
    addCabinWindow(0, deckY + 1.48, cabZ - cabD * 0.5 - 0.02, Math.PI);
    // Upper lookout observation windows on all 4 faces
    addCabinWindow(0, upperY + 0.96, cabZ + 1.27, 0, 1.35, 0.72);
    addCabinWindow(-1.32, upperY + 0.96, cabZ, -Math.PI * 0.5, 1.35, 0.72);
    addCabinWindow(1.32, upperY + 0.96, cabZ, Math.PI * 0.5, 1.35, 0.72);
    addCabinWindow(0, upperY + 0.96, cabZ - 1.27, Math.PI, 1.35, 0.72);

    const cabinLight = new THREE.PointLight('#ffad4d', 2.4, 16.0, 1.8);
    cabinLight.position.set(0, deckY + 1.65, cabZ + cabD * 0.5 + 0.8);
    towerGroup.add(cabinLight);

    // 6. Cabin Storytelling Vignettes: Hanging Porch Lantern, Stacked Firewood Rack, Timber Bench & Mossy Water Barrel
    // Hanging warm porch lantern beside cabin front door
    addPart(timberParts, new THREE.BoxGeometry(0.08, 0.08, 0.48), -1.65, deckY + 2.18, cabZ + cabD * 0.5 + 0.24, 0, 0, 0, 0.3, 0.3);
    addPart(windowParts, new THREE.BoxGeometry(0.20, 0.28, 0.20), -1.65, deckY + 1.94, cabZ + cabD * 0.5 + 0.42, 0, 0, 0, 1, 1);
    const porchLight = new THREE.PointLight('#ffb860', 1.65, 11.0, 1.9);
    porchLight.position.set(-1.65, deckY + 1.94, cabZ + cabD * 0.5 + 0.48);
    towerGroup.add(porchLight);
    this.lanternPointLights.push(porchLight);

    // Weathered timber porch bench looking out toward the stream & mountain valley
    addPart(timberParts, new THREE.BoxGeometry(1.55, 0.08, 0.44), 1.45, deckY + 0.54, deckD * 0.34, 0, 0, 0, 1.0, 0.3);
    addPart(timberParts, new THREE.BoxGeometry(0.10, 0.44, 0.40), 0.82, deckY + 0.30, deckD * 0.34, 0, 0, 0, 0.3, 0.4);
    addPart(timberParts, new THREE.BoxGeometry(0.10, 0.44, 0.40), 2.08, deckY + 0.30, deckD * 0.34, 0, 0, 0, 0.3, 0.4);

    // Stacked firewood log pile under lean-to shelter on -X flank of cabin
    const wpX = -3.35;
    const wpZ = -0.35;
    addPart(timberParts, new THREE.BoxGeometry(0.10, 1.25, 0.10), wpX - 0.38, 0.62, wpZ - 0.78, 0, 0, 0, 0.3, 0.8);
    addPart(timberParts, new THREE.BoxGeometry(0.10, 1.25, 0.10), wpX - 0.38, 0.62, wpZ + 0.78, 0, 0, 0, 0.3, 0.8);
    addPart(roofParts, new THREE.BoxGeometry(1.05, 0.08, 1.85), wpX, 1.28, wpZ, 0, 0, 0.24, 0.8, 1.2);
    for (let row = 0; row < 4; row++) {
      for (let colLog = 0; colLog < 4; colLog++) {
        const lxLog = wpX - 0.04 + (pseudoRand(row * 7 + colLog) - 0.5) * 0.06;
        const lyLog = 0.16 + row * 0.18;
        const lzLog = wpZ - 0.52 + colLog * 0.34 + (row % 2) * 0.12;
        addPart(timberParts, new THREE.CylinderGeometry(0.085, 0.095, 0.74, 7), lxLog, lyLog, lzLog, 0, 0, Math.PI * 0.5, 0.4, 0.5);
      }
    }

    // Mossy cedar rain barrel beside front porch stairs
    addPart(timberParts, new THREE.CylinderGeometry(0.32, 0.34, 0.82, 10), -1.45, 0.38, deckD * 0.5 + 0.42, 0, 0, 0, 1.0, 0.7);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneMasonry.map,
      normalMap: stoneMasonry.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: stoneMasonry.roughnessMap,
      roughness: 1.0,
      aoMap: stoneMasonry.aoMap
    });
    applyWorldSpaceWeathering(stoneMat, {
      macroScale: 0.30,
      mossHeight: wy + 0.9,
      mossColor: '#2d5c22',
      dampRoughness: 0.38,
      dirtTint: '#3a3228'
    });

    const timberMat = new THREE.MeshStandardMaterial({
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 1.0,
      aoMap: timberBeam.aoMap
    });
    applyWorldSpaceWeathering(timberMat, {
      macroScale: 0.28,
      mossHeight: wy + 1.2,
      mossColor: '#315e24',
      dampRoughness: 0.45,
      dirtTint: '#382c20'
    });

    const roofMat = new THREE.MeshStandardMaterial({
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: graniteCliff.roughnessMap,
      color: '#5a5048',
      roughness: 0.88
    });
    applyWorldSpaceWeathering(roofMat, {
      macroScale: 0.35,
      mossHeight: wy + 6.5,
      mossColor: '#345e24',
      dampRoughness: 0.52,
      dirtTint: '#362e26'
    });

    const windowMat = new THREE.MeshStandardMaterial({
      color: '#ffe39c',
      emissive: new THREE.Color('#ffaa38'),
      emissiveIntensity: 1.85,
      roughness: 0.22,
      metalness: 0.15
    });

    const stoneMesh = new THREE.Mesh(mergeGeometries(stoneParts, false)!, stoneMat);
    stoneMesh.name = 'WatchtowerStoneBase';
    stoneMesh.castShadow = true;
    stoneMesh.receiveShadow = true;
    stoneParts.forEach((g) => g.dispose());
    towerGroup.add(stoneMesh);

    const timberMesh = new THREE.Mesh(mergeGeometries(timberParts, false)!, timberMat);
    timberMesh.name = 'WatchtowerTimber';
    timberMesh.castShadow = true;
    timberMesh.receiveShadow = true;
    timberParts.forEach((g) => g.dispose());
    towerGroup.add(timberMesh);

    const roofMesh = new THREE.Mesh(mergeGeometries(roofParts, false)!, roofMat);
    roofMesh.name = 'WatchtowerRoof';
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    roofParts.forEach((g) => g.dispose());
    towerGroup.add(roofMesh);

    const winMesh = new THREE.Mesh(mergeGeometries(windowParts, false)!, windowMat);
    winMesh.name = 'WatchtowerGlowWindows';
    windowParts.forEach((g) => g.dispose());
    towerGroup.add(winMesh);

    this.scene.add(towerGroup);
  }

export function buildForestMushrooms(this: MistyForestScene, treeRoots: Array<{ x: number; y: number; z: number }>, nurseLogs: Array<{ x: number; y: number; z: number }>): void {
    const parts: THREE.BufferGeometry[] = [];
    const specs = [
      { ox: 0.0, oz: 0.0, h: 0.22, r: 0.14 },
      { ox: 0.14, oz: 0.08, h: 0.15, r: 0.10 },
      { ox: -0.11, oz: 0.11, h: 0.12, r: 0.085 }
    ];
    for (const sp of specs) {
      const stem = new THREE.CylinderGeometry(sp.r * 0.24, sp.r * 0.34, sp.h, 6);
      stem.translate(sp.ox, sp.h * 0.5, sp.oz);
      parts.push(prepareForMerge(stem));
      stem.dispose();

      const cap = new THREE.SphereGeometry(sp.r, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
      cap.scale(1.0, 0.58, 1.0);
      cap.translate(sp.ox, sp.h * 0.92, sp.oz);
      parts.push(prepareForMerge(cap));
      cap.dispose();
    }
    const mergedGeo = mergeGeometries(parts, false)!;
    parts.forEach((g) => g.dispose());

    const mat = new THREE.MeshStandardMaterial({
      color: '#f2e0c4',
      emissive: new THREE.Color('#5a3b18'),
      emissiveIntensity: 0.18,
      roughness: 0.62
    });

    const maxCount = 120;
    const mesh = new THREE.InstancedMesh(mergedGeo, mat, maxCount);
    mesh.name = 'InstancedForestMushrooms';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    const palette = [
      new THREE.Color('#f4dec0'),
      new THREE.Color('#e2a264'),
      new THREE.Color('#d8784a'),
      new THREE.Color('#e8d6a8')
    ];

    const anchors = [...nurseLogs, ...treeRoots.filter((r) => Math.hypot(r.x, r.z) < 58)];
    let placed = 0;
    for (let i = 0; i < maxCount && anchors.length > 0; i++) {
      const base = anchors[i % anchors.length];
      const ang = pseudoRand(i * 5.71 + 1.2) * Math.PI * 2;
      const dist = 0.55 + pseudoRand(i * 3.19 + 0.7) * 1.65;
      const mx = base.x + Math.cos(ang) * dist;
      const mz = base.z + Math.sin(ang) * dist;
      if (Math.abs(mx - getStreamCenterX(mz)) < 4.5) continue;
      const my = getMistyForestHeight(mx, mz) - 0.02;

      pos.set(mx, my, mz);
      quat.setFromEuler(new THREE.Euler(0, pseudoRand(i * 9.31) * Math.PI * 2, (pseudoRand(i * 4.13) - 0.5) * 0.14));
      const sc = 0.75 + pseudoRand(i * 7.47) * 0.95;
      scl.set(sc, sc, sc);
      dummy.compose(pos, quat, scl);
      mesh.setMatrixAt(placed, dummy);
      col.copy(palette[placed % palette.length]);
      mesh.setColorAt(placed, col);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
  }

export function buildStreamTroutAndRipples(this: MistyForestScene, sunDir: THREE.Vector3): void {
    // Sculpted fusiform brook trout geometry oriented along +Z (nose at +Z, forked tail at -Z)
    const fishSections: Array<{ z: number; rx: number; ry: number; color: [number, number, number] }> = [
      { z: 0.24, rx: 0.008, ry: 0.012, color: [0.36, 0.44, 0.40] },
      { z: 0.16, rx: 0.038, ry: 0.052, color: [0.42, 0.54, 0.48] },
      { z: 0.04, rx: 0.056, ry: 0.074, color: [0.58, 0.68, 0.64] },
      { z: -0.08, rx: 0.044, ry: 0.060, color: [0.64, 0.62, 0.56] },
      { z: -0.20, rx: 0.018, ry: 0.030, color: [0.44, 0.48, 0.46] },
      { z: -0.30, rx: 0.006, ry: 0.068, color: [0.32, 0.36, 0.34] }
    ];
    const radialSegs = 8;
    const fPos: number[] = [];
    const fCol: number[] = [];
    const fIdx: number[] = [];

    for (let s = 0; s < fishSections.length; s++) {
      const sec = fishSections[s];
      for (let j = 0; j < radialSegs; j++) {
        const ang = (j / radialSegs) * Math.PI * 2;
        const x = Math.cos(ang) * sec.rx;
        const y = Math.sin(ang) * sec.ry;
        fPos.push(x, y, sec.z);
        // Silver-salmon belly below, olive-iridescent back above
        const bellyT = y < 0 ? 1.0 : 0.0;
        fCol.push(
          sec.color[0] * (1.0 - bellyT * 0.15) + bellyT * 0.25,
          sec.color[1] * (1.0 - bellyT * 0.1) + bellyT * 0.22,
          sec.color[2] + bellyT * 0.20
        );
      }
    }
    for (let s = 0; s < fishSections.length - 1; s++) {
      const r0 = s * radialSegs;
      const r1 = (s + 1) * radialSegs;
      for (let j = 0; j < radialSegs; j++) {
        const jn = (j + 1) % radialSegs;
        fIdx.push(r0 + j, r1 + j, r1 + jn, r0 + j, r1 + jn, r0 + jn);
      }
    }
    const troutGeo = new THREE.BufferGeometry();
    troutGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
    troutGeo.setAttribute('color', new THREE.Float32BufferAttribute(fCol, 3));
    troutGeo.setIndex(fIdx);
    troutGeo.computeVertexNormals();

    this.troutMaterial = createTroutMaterial({ sunDirection: sunDir });

    const spots = [
      { z: 2.0, xOff: -0.8, period: 4.4, phase: 0.06, arcH: 0.72, arcS: 1.45, yaw: 0.45, scale: 1.15 },
      { z: -13.5, xOff: 0.9, period: 4.8, phase: 0.14, arcH: 0.78, arcS: 1.55, yaw: -0.60, scale: 1.20 },
      { z: -20.5, xOff: -1.1, period: 5.2, phase: 0.42, arcH: 0.68, arcS: 1.35, yaw: 0.85, scale: 1.05 },
      { z: -32.5, xOff: 1.2, period: 4.6, phase: 0.68, arcH: 0.74, arcS: 1.40, yaw: -0.35, scale: 1.10 },
      { z: -44.0, xOff: -0.6, period: 5.6, phase: 0.25, arcH: 0.80, arcS: 1.50, yaw: 0.30, scale: 1.25 },
      { z: 12.0, xOff: 0.7, period: 5.0, phase: 0.55, arcH: 0.66, arcS: 1.30, yaw: -0.95, scale: 1.05 },
      { z: 28.0, xOff: -0.9, period: 4.9, phase: 0.82, arcH: 0.70, arcS: 1.40, yaw: 0.70, scale: 1.12 },
      { z: 43.0, xOff: 0.5, period: 5.4, phase: 0.33, arcH: 0.75, arcS: 1.48, yaw: -0.50, scale: 1.18 }
    ];

    this.troutJumpSpecs = spots.map((sp) => ({
      x: getStreamCenterX(sp.z) + sp.xOff,
      z: sp.z,
      waterY: this.getStreamWaterY(sp.z),
      period: sp.period,
      phase: sp.phase,
      arcHeight: sp.arcH,
      arcSpan: sp.arcS,
      yaw: sp.yaw,
      scale: sp.scale
    }));

    this.troutMesh = new THREE.InstancedMesh(troutGeo, this.troutMaterial, this.troutJumpSpecs.length);
    this.troutMesh.name = 'InstancedStreamTrout';
    this.troutMesh.castShadow = true;

    const rippleGeo = new THREE.PlaneGeometry(2.6, 2.6);
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleCount = this.troutJumpSpecs.length * 2;
    const rippleAges = new Float32Array(rippleCount);
    this.troutRippleAgeAttr = new THREE.InstancedBufferAttribute(rippleAges, 1);
    rippleGeo.setAttribute('aRippleAge', this.troutRippleAgeAttr);

    this.troutRippleMaterial = createTroutRippleMaterial();
    this.troutRippleMesh = new THREE.InstancedMesh(rippleGeo, this.troutRippleMaterial, rippleCount);
    this.troutRippleMesh.name = 'InstancedStreamTroutRipples';

    this.updateStreamTrout(0);
    this.scene.add(this.troutMesh);
    this.scene.add(this.troutRippleMesh);
  }

export function updateStreamTrout(this: MistyForestScene, elapsedTime: number): void {
    if (!this.troutMesh || !this.troutRippleMesh || !this.troutRippleAgeAttr || this.troutJumpSpecs.length === 0) {
      return;
    }

    const leapFrac = 0.24;
    for (let i = 0; i < this.troutJumpSpecs.length; i++) {
      const sp = this.troutJumpSpecs[i];
      const rawCycle = (elapsedTime / sp.period + sp.phase) % 1.0;
      const cycle = rawCycle < 0 ? rawCycle + 1.0 : rawCycle;

      const sinY = Math.sin(sp.yaw);
      const cosY = Math.cos(sp.yaw);

      if (cycle <= leapFrac) {
        const u = cycle / leapFrac;
        const arcY = 4.0 * u * (1.0 - u) * sp.arcHeight;
        const fwd = (u - 0.5) * sp.arcSpan;
        const dyDt = (4.0 * (1.0 - 2.0 * u) * sp.arcHeight) / sp.arcSpan;
        const pitch = -Math.atan(dyDt);

        this.tmpPos.set(sp.x + sinY * fwd, sp.waterY + arcY - 0.04, sp.z + cosY * fwd);
        this.tmpEuler.set(pitch, sp.yaw, 0.0, 'YXZ');
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(sp.scale);
      } else {
        this.tmpPos.set(sp.x, sp.waterY - 0.85, sp.z);
        this.tmpQuat.identity();
        this.tmpScale.setScalar(0.0001);
      }
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.troutMesh.setMatrixAt(i, this.tmpMatrix);

      // Exit ripple (starts at cycle = 0) & Splashdown ripple (starts at cycle = leapFrac)
      const exitAge = cycle / 0.42;
      const splashCycle = cycle >= leapFrac ? cycle - leapFrac : cycle + 1.0 - leapFrac;
      const splashAge = splashCycle / 0.48;

      const rIdx0 = i * 2;
      const rIdx1 = i * 2 + 1;
      this.tmpQuat.identity();
      this.tmpScale.setScalar(1.0);

      this.tmpPos.set(sp.x - sinY * sp.arcSpan * 0.5, sp.waterY + 0.035, sp.z - cosY * sp.arcSpan * 0.5);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.troutRippleMesh.setMatrixAt(rIdx0, this.tmpMatrix);
      this.troutRippleAgeAttr.setX(rIdx0, exitAge <= 1.0 ? exitAge : 0.0);

      this.tmpPos.set(sp.x + sinY * sp.arcSpan * 0.5, sp.waterY + 0.035, sp.z + cosY * sp.arcSpan * 0.5);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.troutRippleMesh.setMatrixAt(rIdx1, this.tmpMatrix);
      this.troutRippleAgeAttr.setX(rIdx1, splashAge <= 1.0 ? splashAge : 0.0);
    }

    this.troutMesh.instanceMatrix.needsUpdate = true;
    this.troutRippleMesh.instanceMatrix.needsUpdate = true;
    this.troutRippleAgeAttr.needsUpdate = true;
  }
