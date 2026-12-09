import * as THREE from 'three';
import {
  createCrystalWaterMaterial,
  createFloatingWaterPetalsMaterial,
  createParadiseWaterfallMaterial,
  createSakuraBarkMaterial,
  createSakuraFoliageCardMaterial,
  createWaterfallMistPoolMaterial,
  createWaterfallSprayMaterial
} from '../../../shaders/paradiseShader';
import {
  applyWorldSpaceWeathering,
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  applyBoxPlanarUVs,
  createTaperedBranchGeometry,
  getParadiseHeight,
  mergeNormalizedParts,
  normalizeForMerge,
  ParadiseScene,
  pseudoRand
} from '../ParadiseScene';
import { OUTER_ANGEL_ISLAND_CENTERS } from '../paradiseAngelBuilder';

export function buildCrystalReflectingPool(this: ParadiseScene): void {
    const geo = new THREE.CircleGeometry(8.2, 64);
    geo.rotateX(-Math.PI / 2);

    this.waterMaterial = createCrystalWaterMaterial({
      sunDirection: this.currentConfig!.lighting.directional.position,
      skyTopColor: this.currentConfig!.sky.topColor,
      horizonColor: this.currentConfig!.sky.horizonColor,
      rectMode: false,
      reflectionTexture: this.waterReflectRenderTarget?.texture ?? null
    });

    const poolMesh = new THREE.Mesh(geo, this.waterMaterial);
    poolMesh.name = 'CrystalReflectingPool';
    poolMesh.position.set(0, 0.08, 2.0);
    this.scene.add(poolMesh);

    // Central Mirror-Water Reflecting Canal along Spawn-to-Fountain Axis (x in [-2.85..2.85], z in [10.2..34.4])
    this.canalWaterMaterial = createCrystalWaterMaterial({
      sunDirection: this.currentConfig!.lighting.directional.position,
      skyTopColor: this.currentConfig!.sky.topColor,
      horizonColor: this.currentConfig!.sky.horizonColor,
      rectMode: true,
      reflectionTexture: this.waterReflectRenderTarget?.texture ?? null
    });
    const canalGeo = new THREE.PlaneGeometry(5.8, 24.4, 24, 64);
    canalGeo.rotateX(-Math.PI / 2);
    const canalMesh = new THREE.Mesh(canalGeo, this.canalWaterMaterial);
    canalMesh.name = 'MirrorReflectingCanal';
    canalMesh.position.set(0, 0.04, 22.3);
    this.scene.add(canalMesh);

    // Outer Lotus Sanctuary Reflecting Pools + Canal & Pool Floating Emerald Lotus Pads & Blossoms
    const padParts: THREE.BufferGeometry[] = [];
    const petalParts: THREE.BufferGeometry[] = [];
    const lotusPools = [
      { cx: 0.0, cz: 74.0, waterY: 0.90, r: 5.08 },
      { cx: 0.0, cz: -76.0, waterY: 1.50, r: 4.68 }
    ];
    for (let li = 0; li < lotusPools.length; li++) {
      const lp = lotusPools[li];
      const lpGeo = new THREE.CircleGeometry(lp.r, 56);
      lpGeo.rotateX(-Math.PI / 2);
      const lpMesh = new THREE.Mesh(lpGeo, this.waterMaterial);
      lpMesh.name = li === 0 ? 'SouthLotusReflectingPool' : 'NorthLotusReflectingPool';
      lpMesh.position.set(lp.cx, lp.waterY, lp.cz);
      this.scene.add(lpMesh);

      for (let pi = 0; pi < 18; pi++) {
        const ang = pi * 2.399963 + li * 0.9;
        const rad = 0.75 + Math.sqrt((pi + 0.5) / 18) * (lp.r - 1.35);
        const px = lp.cx + Math.cos(ang) * rad;
        const pz = lp.cz + Math.sin(ang) * rad;
        const padR = 0.28 + (pi % 3) * 0.09;

        const pad = new THREE.CircleGeometry(padR, 14, 0.18, Math.PI * 1.82);
        pad.rotateX(-Math.PI / 2);
        pad.rotateY(ang + pi);
        pad.translate(px, lp.waterY + 0.018, pz);
        padParts.push(normalizeForMerge(pad));

        if (pi % 2 === 0) {
          for (let pk = 0; pk < 6; pk++) {
            const pa = (pk / 6) * Math.PI * 2;
            const pet = new THREE.SphereGeometry(0.085, 6, 5);
            pet.scale(0.55, 0.35, 1.35);
            pet.rotateX(-0.42);
            pet.translate(0, 0.06, 0.08);
            pet.rotateY(pa + pi);
            pet.translate(px, lp.waterY + 0.025, pz);
            petalParts.push(normalizeForMerge(pet));
          }
        }
      }
    }

    // Lotus pads & blossoms tucked gracefully along the mirror-water canal borders (keeping center mirror clear!)
    for (let ci = 0; ci < 18; ci++) {
      const side = ci % 2 === 0 ? -1 : 1;
      const px = side * (1.85 + pseudoRand(ci * 3.1) * 0.55);
      const pz = 11.5 + (ci / 18) * 21.5;
      const padR = 0.24 + (ci % 3) * 0.07;

      const pad = new THREE.CircleGeometry(padR, 14, 0.18, Math.PI * 1.82);
      pad.rotateX(-Math.PI / 2);
      pad.rotateY(ci * 1.7);
      pad.translate(px, 0.052, pz);
      padParts.push(normalizeForMerge(pad));

      if (ci % 3 === 0) {
        for (let pk = 0; pk < 6; pk++) {
          const pa = (pk / 6) * Math.PI * 2;
          const pet = new THREE.SphereGeometry(0.075, 6, 5);
          pet.scale(0.55, 0.35, 1.35);
          pet.rotateX(-0.42);
          pet.translate(0, 0.055, 0.07);
          pet.rotateY(pa + ci);
          pet.translate(px, 0.058, pz);
          petalParts.push(normalizeForMerge(pet));
        }
      }
    }

    if (padParts.length > 0) {
      const padMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2d6b45'),
        roughness: 0.65,
        metalness: 0.04,
        side: THREE.DoubleSide
      });
      const padsMesh = new THREE.Mesh(mergeNormalizedParts(padParts), padMat);
      padsMesh.name = 'OuterLotusPads';
      this.scene.add(padsMesh);
    }
    if (petalParts.length > 0) {
      const lotusPetalMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffd6e4'),
        emissive: new THREE.Color('#ff8cb6'),
        emissiveIntensity: 0.14,
        roughness: 0.42
      });
      const lotusMesh = new THREE.Mesh(mergeNormalizedParts(petalParts), lotusPetalMat);
      lotusMesh.name = 'OuterLotusBlossoms';
      this.scene.add(lotusMesh);
    }

    // Floating Sakura Petals Resting & Drifting Gently on Fountain & Lotus Pool Water
    const waterPetalGeo = new THREE.PlaneGeometry(0.14, 0.19, 2, 2);
    const wpPos = waterPetalGeo.attributes.position;
    for (let i = 0; i < wpPos.count; i++) {
      const wx = wpPos.getX(i);
      const wy = wpPos.getY(i);
      const taper = 0.65 + 0.35 * ((wy + 0.095) / 0.19);
      const cup = (wx * wx * 2.2 + wy * wy * 0.6) * 0.5;
      wpPos.setXYZ(i, wx * taper, wy, cup);
    }
    waterPetalGeo.rotateX(-Math.PI * 0.5);
    waterPetalGeo.computeVertexNormals();

    const waterPetalPools: Array<{ cx: number; cz: number; y: number; maxR: number; count: number }> = [
      { cx: 0.0, cz: 74.0, y: 0.916, maxR: 4.45, count: 45 },
      { cx: 0.0, cz: -76.0, y: 1.516, maxR: 4.05, count: 45 }
    ];
    const totalWaterPetals = waterPetalPools.reduce((acc, p) => acc + p.count, 0);
    const wpPhases = new Float32Array(totalWaterPetals);
    this.floatingWaterPetalsMaterial = createFloatingWaterPetalsMaterial();
    const waterPetalsMesh = new THREE.InstancedMesh(
      waterPetalGeo,
      this.floatingWaterPetalsMaterial,
      totalWaterPetals
    );
    waterPetalsMesh.name = 'FloatingFountainPetals';

    const wpPalette = [
      new THREE.Color('#ffd0e1'),
      new THREE.Color('#fff2f6'),
      new THREE.Color('#ffb8d2'),
      new THREE.Color('#ffe5ef')
    ];
    let wpIdx = 0;
    for (let pi = 0; pi < waterPetalPools.length; pi++) {
      const pool = waterPetalPools[pi];
      for (let k = 0; k < pool.count; k++) {
        const r1 = pseudoRand(wpIdx * 3.17 + 1.1);
        const r2 = pseudoRand(wpIdx * 6.83 + 2.7);
        const rad = 0.45 + Math.sqrt(r1) * (pool.maxR - 0.65);
        const ang = r2 * Math.PI * 2;
        this.tmpPos.set(pool.cx + Math.cos(ang) * rad, pool.y, pool.cz + Math.sin(ang) * rad);
        this.tmpEuler.set((r1 - 0.5) * 0.10, r2 * Math.PI * 2, (r2 - 0.5) * 0.10);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        const sc = 0.78 + r1 * 0.52;
        this.tmpScale.set(sc, sc, sc);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        waterPetalsMesh.setMatrixAt(wpIdx, this.tmpMatrix);
        waterPetalsMesh.setColorAt(wpIdx, wpPalette[wpIdx % wpPalette.length]);
        wpPhases[wpIdx] = pseudoRand(wpIdx * 9.41 + 0.5);
        wpIdx++;
      }
    }
    waterPetalGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(wpPhases, 1));
    waterPetalsMesh.instanceMatrix.needsUpdate = true;
    if (waterPetalsMesh.instanceColor) waterPetalsMesh.instanceColor.needsUpdate = true;
    this.scene.add(waterPetalsMesh);
  }

export function buildHeavenlyWaterfalls(this: ParadiseScene): void {
    const waterfallAngles = [-0.44, -2.65, 0.85];
    const wfParts: THREE.BufferGeometry[] = [];
    const weirMarbleParts: THREE.BufferGeometry[] = [];
    const sprayPositions: number[] = [];
    const sprayPhases: number[] = [];
    const spraySizes: number[] = [];

    for (let wi = 0; wi < waterfallAngles.length; wi++) {
      const a = waterfallAngles[wi];
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const tangX = -sinA;
      const tangZ = cosA;
      const rimR = 41.2;
      const topX = cosA * rimR;
      const topZ = sinA * rimR;
      const topY = getParadiseHeight(topX, topZ);

      // Low garden-side stone threshold piers flanking the recessed natural limestone weir channel
      for (const side of [-1, 1]) {
        const pierX = cosA * 34.8 + tangX * side * 2.55;
        const pierZ = sinA * 34.8 + tangZ * side * 2.55;
        const pierY = getParadiseHeight(pierX, pierZ);
        const pier = applyBoxPlanarUVs(new THREE.BoxGeometry(0.62, 0.95, 0.62), 0.50);
        pier.rotateY(-a);
        pier.translate(pierX, pierY + 0.24, pierZ);
        weirMarbleParts.push(normalizeForMerge(pier));

        const pierCap = applyBoxPlanarUVs(new THREE.BoxGeometry(0.76, 0.12, 0.76), 0.50);
        pierCap.rotateY(-a);
        pierCap.translate(pierX, pierY + 0.76, pierZ);
        weirMarbleParts.push(normalizeForMerge(pierCap));
      }

      // Recessed natural spring head sheet descending gently through the limestone weir channel
      const upperSheet = new THREE.PlaneGeometry(4.2, 6.2, 10, 14);
      const uPos = upperSheet.attributes.position;
      const uUv = upperSheet.attributes.uv;
      for (let i = 0; i < uPos.count; i++) {
        const lx = uPos.getX(i);
        const ly = uPos.getY(i);
        const t = Math.max(0, Math.min(1, (ly + 3.1) / 6.2));
        const rHere = 35.1 + (1.0 - t) * 5.5;
        const gx = cosA * rHere + tangX * lx;
        const gz = sinA * rHere + tangZ * lx;
        const recess = (1.0 - t) * 0.24;
        const yHere = getParadiseHeight(gx, gz) + 0.03 - recess;
        uPos.setXYZ(i, gx, yHere, gz);
        if (uUv) uUv.setY(i, 0.72 + t * 0.28);
      }
      upperSheet.computeVertexNormals();
      wfParts.push(normalizeForMerge(upperSheet));

      // Split natural rock-tumbling cascade curtains plunging past the sculpted limestone lip boulders
      for (const cascadeLayer of [
        { width: 4.5, latOff: 0.0, rStart: 40.4, outMax: 2.3, drop: 14.8, yOff: -0.22 },
        { width: 2.6, latOff: 0.85, rStart: 40.7, outMax: 2.9, drop: 14.4, yOff: -0.45 }
      ]) {
        const ribbon = new THREE.PlaneGeometry(cascadeLayer.width, 15.4, 12, 24);
        const pos = ribbon.attributes.position;
        const rUv = ribbon.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const lx = pos.getX(i) + cascadeLayer.latOff;
          const ly = pos.getY(i);
          const vNorm = Math.max(0, Math.min(1, (ly + 7.7) / 15.4));
          const dropFrac = Math.max(0, Math.min(1, 1.0 - vNorm));
          const rockBump = Math.sin(dropFrac * Math.PI * 3.0 + lx * 0.9 + wi) * 0.24 * Math.sin(dropFrac * Math.PI);
          const outward = Math.pow(dropFrac, 1.22) * cascadeLayer.outMax + rockBump;
          const worldY = topY + cascadeLayer.yOff - dropFrac * cascadeLayer.drop;
          const rHere = cascadeLayer.rStart + outward;

          const wx = cosA * rHere + tangX * lx;
          const wz = sinA * rHere + tangZ * lx;
          pos.setXYZ(i, wx, worldY, wz);
          if (rUv) rUv.setY(i, vNorm * 0.72);
        }
        ribbon.computeVertexNormals();
        wfParts.push(normalizeForMerge(ribbon));
      }

      const plungeR = rimR + 2.0;
      const px = cosA * plungeR;
      const pz = sinA * plungeR;
      for (let s = 0; s < 34; s++) {
        const j1 = pseudoRand(wi * 100 + s * 3.1) - 0.5;
        const j2 = pseudoRand(wi * 100 + s * 7.3) - 0.5;
        sprayPositions.push(px + j1 * 4.8, -12.4 + j2 * 1.3, pz + j2 * 4.8);
        sprayPhases.push(pseudoRand(wi * 50 + s * 11.7));
        spraySizes.push(2.6 + pseudoRand(s * 5.9) * 3.2);
      }
      // Foamy mist spray billowing over the stepped limestone weir lip boulders & mid-cliff ledges
      for (let s = 0; s < 24; s++) {
        const j1 = pseudoRand(wi * 200 + s * 4.3) - 0.5;
        const j2 = pseudoRand(wi * 200 + s * 9.1) - 0.5;
        const ledgeDrop = s < 14 ? -0.9 + j2 * 0.6 : -4.2 + j2 * 1.4;
        const outShift = s < 14 ? 0.3 : 1.1;
        sprayPositions.push(
          topX + cosA * outShift + tangX * j1 * 4.0,
          topY + ledgeDrop,
          topZ + sinA * outShift + tangZ * j1 * 4.0
        );
        sprayPhases.push(pseudoRand(wi * 77 + s * 6.3));
        spraySizes.push(2.0 + pseudoRand(s * 4.1) * 2.2);
      }
    }

    // Cascading silver-aqua waterfalls plunging from the Floating Sanctuary Islets into the Cloud Sea
    for (let ii = 0; ii < this.isletConfigs.length; ii++) {
      const cfg = this.isletConfigs[ii];
      const toCenterAng = Math.atan2(-cfg.z, -cfg.x);
      const cosA = Math.cos(toCenterAng);
      const sinA = Math.sin(toCenterAng);
      const tangX = -sinA;
      const tangZ = cosA;
      const rimX = cfg.x + cosA * (cfg.r * 0.88);
      const rimZ = cfg.z + sinA * (cfg.r * 0.88);
      const topY = cfg.y - 0.05;
      const dropH = topY + 13.0;

      const iRibbon = new THREE.PlaneGeometry(2.4, dropH, 8, 16);
      const iPos = iRibbon.attributes.position;
      const iUv = iRibbon.attributes.uv;
      for (let k = 0; k < iPos.count; k++) {
        const lx = iPos.getX(k);
        const ly = iPos.getY(k);
        const vNorm = Math.max(0, Math.min(1, (ly + dropH * 0.5) / dropH));
        const dropFrac = 1.0 - vNorm;
        const out = Math.pow(dropFrac, 1.2) * 1.8;
        const wx = rimX + cosA * out + tangX * lx;
        const wz = rimZ + sinA * out + tangZ * lx;
        const wy = topY - dropFrac * dropH;
        iPos.setXYZ(k, wx, wy, wz);
        if (iUv) iUv.setY(k, vNorm * 0.72);
      }
      iRibbon.computeVertexNormals();
      wfParts.push(normalizeForMerge(iRibbon));

      for (let s = 0; s < 10; s++) {
        const j1 = pseudoRand(ii * 300 + s * 5.1) - 0.5;
        const j2 = pseudoRand(ii * 300 + s * 8.7) - 0.5;
        sprayPositions.push(rimX + cosA * 1.5 + j1 * 2.8, -12.2 + j2 * 1.0, rimZ + sinA * 1.5 + j2 * 2.8);
        sprayPhases.push(pseudoRand(ii * 91 + s * 7.3));
        spraySizes.push(2.0 + pseudoRand(s * 3.7) * 2.2);
      }
    }

    if (this.carraraMarbleMaterial && weirMarbleParts.length > 0) {
      const weirsMesh = new THREE.Mesh(mergeNormalizedParts(weirMarbleParts), this.carraraMarbleMaterial);
      weirsMesh.name = 'WaterfallMarbleWeirs';
      weirsMesh.castShadow = true;
      weirsMesh.receiveShadow = true;
      this.scene.add(weirsMesh);
    } else {
      for (const wp of weirMarbleParts) wp.dispose();
    }

    this.waterfallMaterial = createParadiseWaterfallMaterial({
      sunDirection: this.currentConfig!.lighting.directional.position
    });
    const wfMesh = new THREE.Mesh(mergeNormalizedParts(wfParts), this.waterfallMaterial);
    wfMesh.name = 'HeavenlyWaterfalls';
    this.scene.add(wfMesh);

    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(sprayPositions, 3));
    sprayGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(sprayPhases, 1));
    sprayGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(spraySizes, 1));

    this.sprayMaterial = createWaterfallSprayMaterial();
    const sprayPoints = new THREE.Points(sprayGeo, this.sprayMaterial);
    sprayPoints.name = 'WaterfallSprayMist';
    this.scene.add(sprayPoints);

    // Swirling Frothy Plunge Mist Pools where waterfalls meet the cloud sea & weir lips
    const mistPoolParts: THREE.BufferGeometry[] = [];
    for (let wi = 0; wi < waterfallAngles.length; wi++) {
      const a = waterfallAngles[wi];
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const plungeR = 43.2;
      const poolDisc = new THREE.CircleGeometry(6.4, 28);
      poolDisc.rotateX(-Math.PI / 2);
      poolDisc.translate(cosA * plungeR, -11.2, sinA * plungeR);
      mistPoolParts.push(normalizeForMerge(poolDisc));

      const crestMist = new THREE.CircleGeometry(3.2, 20);
      crestMist.rotateX(-Math.PI / 2);
      const lipY = getParadiseHeight(cosA * 41.0, sinA * 41.0);
      crestMist.translate(cosA * 41.2, lipY - 0.65, sinA * 41.2);
      mistPoolParts.push(normalizeForMerge(crestMist));
    }
    for (let ii = 0; ii < this.isletConfigs.length; ii++) {
      const cfg = this.isletConfigs[ii];
      const toCenterAng = Math.atan2(-cfg.z, -cfg.x);
      const cosA = Math.cos(toCenterAng);
      const sinA = Math.sin(toCenterAng);
      const rimX = cfg.x + cosA * (cfg.r * 0.88 + 1.6);
      const rimZ = cfg.z + sinA * (cfg.r * 0.88 + 1.6);
      const iPool = new THREE.CircleGeometry(3.8, 20);
      iPool.rotateX(-Math.PI / 2);
      iPool.translate(rimX, -11.3, rimZ);
      mistPoolParts.push(normalizeForMerge(iPool));
    }
    if (mistPoolParts.length > 0) {
      this.mistPoolMaterial = createWaterfallMistPoolMaterial();
      const mistPoolsMesh = new THREE.Mesh(mergeNormalizedParts(mistPoolParts), this.mistPoolMaterial);
      mistPoolsMesh.name = 'WaterfallMistPools';
      this.scene.add(mistPoolsMesh);
    }
  }

export function buildAngelIslandSkyBridges(this: ParadiseScene): void {
    const marbleMat = this.carraraMarbleMaterial!;
    const bronzeMat = this.gildedBronzeMaterial!;

    const stoneParts: THREE.BufferGeometry[] = [];
    const crystalParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const cloudSpots: Array<{ x: number; y: number; z: number; sx: number; sy: number; seed: number }> = [];

    // Connect all 6 outer floating angel islands across empty sky gaps with delicate stepping-stone sky-bridges
    const spans: Array<{ a: [number, number, number]; b: [number, number, number]; steps: number }> = [
      {
        a: [-36.0, getParadiseHeight(-36.0, -31.0), -31.0],
        b: [OUTER_ANGEL_ISLAND_CENTERS[0].x + 3.8, OUTER_ANGEL_ISLAND_CENTERS[0].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[0].z + 3.4],
        steps: 13
      },
      {
        a: [OUTER_ANGEL_ISLAND_CENTERS[0].x + 3.4, OUTER_ANGEL_ISLAND_CENTERS[0].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[0].z - 3.8],
        b: [OUTER_ANGEL_ISLAND_CENTERS[1].x - 3.6, OUTER_ANGEL_ISLAND_CENTERS[1].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[1].z + 3.8],
        steps: 14
      },
      {
        a: [OUTER_ANGEL_ISLAND_CENTERS[1].x + 4.4, OUTER_ANGEL_ISLAND_CENTERS[1].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[1].z + 2.2],
        b: [-12.5, getParadiseHeight(-12.5, -76.0), -76.0],
        steps: 11
      },
      {
        a: [12.5, getParadiseHeight(12.5, -76.0), -76.0],
        b: [OUTER_ANGEL_ISLAND_CENTERS[2].x - 4.2, OUTER_ANGEL_ISLAND_CENTERS[2].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[2].z + 2.4],
        steps: 11
      },
      {
        a: [OUTER_ANGEL_ISLAND_CENTERS[2].x + 3.6, OUTER_ANGEL_ISLAND_CENTERS[2].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[2].z + 3.8],
        b: [OUTER_ANGEL_ISLAND_CENTERS[3].x - 3.2, OUTER_ANGEL_ISLAND_CENTERS[3].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[3].z - 3.8],
        steps: 15
      },
      {
        a: [OUTER_ANGEL_ISLAND_CENTERS[3].x - 2.6, OUTER_ANGEL_ISLAND_CENTERS[3].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[3].z + 4.4],
        b: [52.0, getParadiseHeight(52.0, -19.5), -19.5],
        steps: 13
      },
      {
        a: [-89.5, getParadiseHeight(-89.5, 4.0), 4.0],
        b: [OUTER_ANGEL_ISLAND_CENTERS[4].x + 3.4, OUTER_ANGEL_ISLAND_CENTERS[4].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[4].z - 4.0],
        steps: 10
      },
      {
        a: [89.5, getParadiseHeight(89.5, 4.0), 4.0],
        b: [OUTER_ANGEL_ISLAND_CENTERS[5].x - 2.8, OUTER_ANGEL_ISLAND_CENTERS[5].y + 0.15, OUTER_ANGEL_ISLAND_CENTERS[5].z - 4.4],
        steps: 11
      }
    ];

    for (let si = 0; si < spans.length; si++) {
      const sp = spans[si];
      const dx = sp.b[0] - sp.a[0];
      const dy = sp.b[1] - sp.a[1];
      const dz = sp.b[2] - sp.a[2];
      const yaw = Math.atan2(dx, dz);
      const archCurvePts: THREE.Vector3[] = [];

      for (let k = 0; k <= sp.steps; k++) {
        const t = k / sp.steps;
        const arcLift = Math.sin(t * Math.PI) * 1.45;
        const lateralSway = Math.sin(t * Math.PI * 2.0 + si) * 0.45;
        const perpX = -Math.cos(yaw);
        const perpZ = Math.sin(yaw);
        const sx = sp.a[0] + dx * t + perpX * lateralSway;
        const sy = sp.a[1] + dy * t + arcLift;
        const sz = sp.a[2] + dz * t + perpZ * lateralSway;
        archCurvePts.push(new THREE.Vector3(sx, sy, sz));

        if (k > 0 && k < sp.steps) {
          const w = 1.65 + (k % 2) * 0.25;
          const slab = applyBoxPlanarUVs(new THREE.CylinderGeometry(w * 0.62, w * 0.56, 0.24, 8), 0.7);
          slab.rotateY(yaw + (k % 2) * 0.22);
          slab.translate(sx, sy - 0.10, sz);
          stoneParts.push(normalizeForMerge(slab));

          const crystalRim = new THREE.TorusGeometry(w * 0.58, 0.045, 8, 16);
          crystalRim.rotateX(Math.PI * 0.5);
          crystalRim.translate(sx, sy - 0.12, sz);
          crystalParts.push(normalizeForMerge(crystalRim));

          if (k % 3 === 0) {
            // Delicate golden light arch framing every 3rd stepping-stone
            const archPts: THREE.Vector3[] = [];
            for (let a = 0; a <= 12; a++) {
              const theta = (a / 12) * Math.PI;
              const rx = Math.cos(theta) * (w * 0.85);
              const ry = Math.sin(theta) * 2.15;
              archPts.push(
                new THREE.Vector3(
                  sx + Math.cos(yaw) * rx,
                  sy + ry,
                  sz - Math.sin(yaw) * rx
                )
              );
            }
            goldParts.push(normalizeForMerge(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 14, 0.042, 8, false)));

            const gem = new THREE.OctahedronGeometry(0.16, 0);
            gem.translate(sx, sy + 2.28, sz);
            crystalParts.push(normalizeForMerge(gem));
          }

          if (k % 4 === 2) {
            cloudSpots.push({
              x: sx,
              y: sy - 2.6,
              z: sz,
              sx: 6.8 + (k % 3) * 1.4,
              sy: 3.1,
              seed: si * 23.7 + k * 5.3
            });
          }
        }
      }

      // Continuous luminous golden light filament beneath stepping-stones
      const filamentCurve = new THREE.CatmullRomCurve3(
        archCurvePts.map((p) => new THREE.Vector3(p.x, p.y - 0.34, p.z))
      );
      goldParts.push(normalizeForMerge(new THREE.TubeGeometry(filamentCurve, 28, 0.055, 8, false)));
    }

    if (stoneParts.length > 0) {
      const bridgeStoneMesh = new THREE.Mesh(mergeNormalizedParts(stoneParts), marbleMat);
      bridgeStoneMesh.name = 'AngelIslandSkyBridgeStones';
      bridgeStoneMesh.castShadow = true;
      bridgeStoneMesh.receiveShadow = true;
      this.scene.add(bridgeStoneMesh);
    }
    if (goldParts.length > 0) {
      const bridgeGoldMesh = new THREE.Mesh(mergeNormalizedParts(goldParts), bronzeMat);
      bridgeGoldMesh.name = 'AngelIslandSkyBridgeArches';
      bridgeGoldMesh.castShadow = true;
      this.scene.add(bridgeGoldMesh);
    }
    if (crystalParts.length > 0) {
      const skyCrystalMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#cffafe'),
        emissive: new THREE.Color('#fde68a'),
        emissiveIntensity: 0.72,
        roughness: 0.10,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88,
        clearcoat: 1.0,
        iridescence: 0.65
      });
      this.extraMaterials.push(skyCrystalMat);
      const bridgeCrystalMesh = new THREE.Mesh(mergeNormalizedParts(crystalParts), skyCrystalMat);
      bridgeCrystalMesh.name = 'AngelIslandSkyBridgeCrystals';
      this.scene.add(bridgeCrystalMesh);
    }
    if (cloudSpots.length > 0 && this.celestialHandles?.photorealCloudMat) {
      const quad = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
      const seeds = new Float32Array(cloudSpots.length);
      const bridgeClouds = new THREE.InstancedMesh(quad, this.celestialHandles.photorealCloudMat, cloudSpots.length);
      bridgeClouds.name = 'SkyBridgeTrailingClouds';
      bridgeClouds.frustumCulled = false;
      const cCol = new THREE.Color('#faf6f2');
      for (let i = 0; i < cloudSpots.length; i++) {
        const cs = cloudSpots[i];
        this.tmpPos.set(cs.x, cs.y, cs.z);
        this.tmpQuat.identity();
        this.tmpScale.set(cs.sx, cs.sy, 1.0);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        bridgeClouds.setMatrixAt(i, this.tmpMatrix);
        bridgeClouds.setColorAt(i, cCol);
        seeds[i] = cs.seed;
      }
      quad.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
      bridgeClouds.instanceMatrix.needsUpdate = true;
      if (bridgeClouds.instanceColor) bridgeClouds.instanceColor.needsUpdate = true;
      this.scene.add(bridgeClouds);
    }
  }

export function buildTreePits(this: ParadiseScene, turfPbr: PbrTextureSet): void {
    if (this.treePitLocations.length === 0 || !this.carraraMarbleMaterial) return;

    // Carved octagonal Carrara marble/limestone tree-pit curb ring (hollow rim around trunk)
    const curbOuter = new THREE.CylinderGeometry(0.96, 1.06, 0.24, 8, 1, true);
    const curbInner = new THREE.CylinderGeometry(0.76, 0.76, 0.24, 8, 1, true);
    curbInner.scale(-1, 1, 1);
    curbInner.computeVertexNormals();
    const curbTop = new THREE.RingGeometry(0.75, 0.98, 8);
    curbTop.rotateX(-Math.PI * 0.5);
    curbTop.translate(0, 0.12, 0);

    const curbGeo = mergeNormalizedParts([
      normalizeForMerge(applyBoxPlanarUVs(curbOuter, 0.72)),
      normalizeForMerge(applyBoxPlanarUVs(curbInner, 0.72)),
      normalizeForMerge(applyBoxPlanarUVs(curbTop, 0.72))
    ]);

    const curbsMesh = new THREE.InstancedMesh(curbGeo, this.carraraMarbleMaterial, this.treePitLocations.length);
    curbsMesh.name = 'CarvedStoneTreePitCurbs';
    curbsMesh.castShadow = true;
    curbsMesh.receiveShadow = true;

    // Rich dark mossy garden soil bed seated inside every stone tree-pit
    const soilGeo = new THREE.CylinderGeometry(0.78, 0.84, 0.16, 12);
    const soilPos = soilGeo.attributes.position;
    for (let i = 0; i < soilPos.count; i++) {
      const vx = soilPos.getX(i);
      const vy = soilPos.getY(i);
      const vz = soilPos.getZ(i);
      if (vy > 0) {
        const r = Math.hypot(vx, vz);
        const mound = (1.0 - Math.min(1, r / 0.8)) * 0.06;
        soilPos.setY(i, vy + mound);
      }
    }
    soilGeo.computeVertexNormals();

    const soilMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#352c22'),
        map: turfPbr.map,
        normalMap: turfPbr.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.94,
        metalness: 0.02
      }),
      {
        macroScale: 0.65,
        mossHeight: 8.0,
        mossColor: '#36582a',
        dampRoughness: 0.75,
        dirtTint: '#2b221a'
      }
    );
    this.extraMaterials.push(soilMat);

    const soilsMesh = new THREE.InstancedMesh(soilGeo, soilMat, this.treePitLocations.length);
    soilsMesh.name = 'TreePitMossySoilBeds';
    soilsMesh.receiveShadow = true;

    for (let i = 0; i < this.treePitLocations.length; i++) {
      const [tx, tz, sc] = this.treePitLocations[i];
      const ty = getParadiseHeight(tx, tz) - 0.02;
      const pitScale = Math.max(0.82, Math.min(1.22, sc));
      this.tmpPos.set(tx, ty, tz);
      this.tmpEuler.set(0, pseudoRand(i * 4.7) * Math.PI, 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(pitScale, 1.0, pitScale);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      curbsMesh.setMatrixAt(i, this.tmpMatrix);

      this.tmpPos.set(tx, ty + 0.02, tz);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      soilsMesh.setMatrixAt(i, this.tmpMatrix);
    }
    curbsMesh.instanceMatrix.needsUpdate = true;
    soilsMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(curbsMesh);
    this.scene.add(soilsMesh);
  }

export function buildSacredBlossomTrees(this: ParadiseScene, sakuraBarkPbr: PbrTextureSet, sakuraAtlas: THREE.Texture): void {
    // 1. Sculpted Silver-Cherry Trunk + Flared Buttresses + Multi-Tier Forked Branching Limbs
    const trunkParts: THREE.BufferGeometry[] = [];
    const mainTrunkPts = [
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(0.14, 1.35, 0.08),
      new THREE.Vector3(-0.08, 2.85, -0.06),
      new THREE.Vector3(0.06, 4.15, 0.10)
    ];
    const trunkCurve = new THREE.CatmullRomCurve3(mainTrunkPts);
    trunkParts.push(normalizeForMerge(createTaperedBranchGeometry(trunkCurve, 0.30, 0.14, 12, 10, 1.6, 2.2)));

    // 4 gnarled root buttresses anchoring into the mossy turf
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.45;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ca * 0.14, 0.72, sa * 0.14),
        new THREE.Vector3(ca * 0.36, 0.22, sa * 0.36),
        new THREE.Vector3(ca * 0.58, -0.08, sa * 0.58)
      ]);
      trunkParts.push(normalizeForMerge(createTaperedBranchGeometry(rootCurve, 0.12, 0.04, 5, 6, 1.0, 1.0)));
    }

    // Primary spreading limbs anchored cleanly inside trunk centerline + forked secondary boughs + blossom anchor points
    const trunkAnchor = (t: number) => trunkCurve.getPointAt(t);
    const primaryDefs: Array<{ pts: THREE.Vector3[]; r0: number; r1: number }> = [
      {
        pts: [trunkAnchor(0.62), new THREE.Vector3(1.15, 3.85, 0.55), new THREE.Vector3(1.95, 4.72, 0.98)],
        r0: 0.11,
        r1: 0.052
      },
      {
        pts: [trunkAnchor(0.68), new THREE.Vector3(-1.25, 3.95, 0.35), new THREE.Vector3(-2.08, 4.76, 0.65)],
        r0: 0.11,
        r1: 0.052
      },
      {
        pts: [trunkAnchor(0.75), new THREE.Vector3(0.35, 4.25, -1.25), new THREE.Vector3(0.68, 4.95, -2.02)],
        r0: 0.105,
        r1: 0.048
      },
      {
        pts: [trunkAnchor(0.84), new THREE.Vector3(-0.45, 4.75, -0.95), new THREE.Vector3(-0.88, 5.52, -1.42)],
        r0: 0.10,
        r1: 0.044
      },
      {
        pts: [trunkAnchor(0.82), new THREE.Vector3(0.28, 4.45, 1.08), new THREE.Vector3(0.42, 5.05, 1.72)],
        r0: 0.10,
        r1: 0.044
      },
      {
        pts: [trunkAnchor(0.94), new THREE.Vector3(0.02, 5.10, 0.04), new THREE.Vector3(0.08, 5.85, -0.10)],
        r0: 0.095,
        r1: 0.04
      }
    ];

    const boughAnchors: Array<{ x: number; y: number; z: number; radius: number }> = [];

    for (let bi = 0; bi < primaryDefs.length; bi++) {
      const def = primaryDefs[bi];
      const pCurve = new THREE.CatmullRomCurve3(def.pts);
      trunkParts.push(normalizeForMerge(createTaperedBranchGeometry(pCurve, def.r0, def.r1, 8, 7, 1.2, 1.5)));

      const mid = def.pts[1];
      const tip = def.pts[2];
      boughAnchors.push({ x: tip.x, y: tip.y + 0.18, z: tip.z, radius: 1.28 });
      boughAnchors.push({ x: mid.x, y: mid.y + 0.25, z: mid.z, radius: 1.05 });

      // 2 secondary forked limbs + fine tertiary inner cherry twigs per primary limb
      for (let f = 0; f < 2; f++) {
        const ang = bi * 1.45 + (f === 0 ? -0.75 : 0.85);
        const startPt = f === 0 ? mid.clone().lerp(tip, 0.45) : tip.clone();
        const subTip = new THREE.Vector3(
          startPt.x + Math.cos(ang) * 0.96,
          startPt.y + 0.50 + f * 0.22,
          startPt.z + Math.sin(ang) * 0.96
        );
        const subMid = startPt.clone().lerp(subTip, 0.5).add(new THREE.Vector3(0, 0.14, 0));
        const subCurve = new THREE.CatmullRomCurve3([startPt, subMid, subTip]);
        trunkParts.push(normalizeForMerge(createTaperedBranchGeometry(subCurve, def.r1 * 0.84, 0.022, 5, 5, 0.8, 1.0)));
        boughAnchors.push({ x: subTip.x, y: subTip.y + 0.10, z: subTip.z, radius: 1.02 });

        // Fine tertiary cherry twigs fanning inside the blossom spray
        for (let tw = 0; tw < 2; tw++) {
          const twAng = ang + (tw === 0 ? -0.68 : 0.72);
          const twOrigin = subMid.clone().lerp(subTip, 0.5 + tw * 0.35);
          const twEnd = new THREE.Vector3(
            twOrigin.x + Math.cos(twAng) * 0.62,
            twOrigin.y + 0.26 + tw * 0.12,
            twOrigin.z + Math.sin(twAng) * 0.62
          );
          const twMid = twOrigin.clone().lerp(twEnd, 0.5).add(new THREE.Vector3(0, 0.08, 0));
          const twCurve = new THREE.CatmullRomCurve3([twOrigin, twMid, twEnd]);
          trunkParts.push(normalizeForMerge(createTaperedBranchGeometry(twCurve, 0.024, 0.009, 4, 4, 0.6, 0.8)));
          boughAnchors.push({ x: twEnd.x, y: twEnd.y + 0.05, z: twEnd.z, radius: 0.78 });
        }
      }
    }

    const trunkGeo = mergeNormalizedParts(trunkParts);

    const windSpeed = this.currentConfig!.wind.speed;
    const windStrength = this.currentConfig!.wind.swayIntensity;
    const sunDir = new THREE.Vector3(...this.currentConfig!.lighting.directional.position).normalize();

    const barkRes = createSakuraBarkMaterial(sakuraBarkPbr, windSpeed, windStrength);
    this.sakuraBarkMaterial = barkRes.material;
    this.sakuraBarkUniforms = barkRes.uniforms;

    const foliageRes = createSakuraFoliageCardMaterial(sakuraAtlas, sunDir, windSpeed, windStrength);
    this.sakuraFoliageMaterial = foliageRes.material;
    this.sakuraFoliageUniforms = foliageRes.uniforms;
    this.extraMaterials.push(foliageRes.depthMaterial);

    const treePlacements: Array<[number, number, number]> = [
      [-15.5, -14.0, 1.15],
      [-23.5, -8.5, 1.02],
      [-28.0, 1.0, 1.18],
      [-26.5, 13.5, 1.08],
      [-12.2, 14.0, 1.02],
      [-14.2, 26.8, 1.12],
      [-27.5, 22.8, 1.08],
      [-9.8, 30.2, 1.05],
      [16.2, -13.8, 1.12],
      [21.8, -22.2, 1.02],
      [25.5, -4.6, 1.10],
      [28.5, 5.5, 1.16],
      [13.4, 12.6, 1.06],
      [12.8, 28.4, 0.95],
      [29.0, 21.2, 1.14],
      [10.8, 28.2, 0.92],
      [-11.0, -28.0, 1.12],
      [12.4, -27.6, 1.04],
      [-27.5, -20.5, 1.06],
      [29.5, -24.5, 1.02],
      [-31.5, 7.5, 0.98],
      [18.0, 28.5, 1.06],
      // Walkable East & West Outer Celestial Terrace Sakura Trees
      [53.5, -4.5, 1.05],
      [52.8, -16.2, 1.02],
      [-53.5, -4.5, 1.06],
      [-52.8, -16.2, 1.02],
      // Far East & Far West Cherry-Blossom Sanctuaries (±84, -10)
      [78.0, -2.5, 1.18],
      [89.5, -3.0, 1.12],
      [91.0, -17.5, 1.16],
      [78.5, -18.5, 1.08],
      [-78.0, -2.5, 1.18],
      [-89.5, -3.0, 1.12],
      [-91.0, -17.5, 1.16],
      [-78.5, -18.5, 1.08],
      // South Sky-Harbor & North Celestial Lotus Sanctuaries
      [-9.8, 71.5, 1.12],
      [10.2, 72.0, 1.14],
      [-7.5, 84.5, 1.06],
      [8.0, 84.0, 1.08],
      [-9.2, -73.0, 1.12],
      [9.4, -73.5, 1.10],
      [0.0, -86.5, 1.16]
    ];
    for (const tp of treePlacements) {
      this.treePitLocations.push([tp[0], tp[1], tp[2] * 0.96]);
    }

    const trunksMesh = new THREE.InstancedMesh(trunkGeo, this.sakuraBarkMaterial, treePlacements.length);
    trunksMesh.name = 'SacredBlossomTrunks';
    trunksMesh.castShadow = true;
    trunksMesh.receiveShadow = true;

    const cardsPerTree = 210;
    const totalCards = treePlacements.length * cardsPerTree;
    const cardGeo = this.createCrossedBlossomCardGeometry(0.90);
    const cardsMesh = new THREE.InstancedMesh(cardGeo, this.sakuraFoliageMaterial, totalCards);
    cardsMesh.name = 'SacredBlossomCanopyCards';
    cardsMesh.castShadow = true;
    cardsMesh.receiveShadow = true;
    cardsMesh.customDepthMaterial = foliageRes.depthMaterial;

    const sunlitBlossomTints = [
      new THREE.Color('#fff5f8'),
      new THREE.Color('#ffe8f0'),
      new THREE.Color('#ffead6'),
      new THREE.Color('#ffdce8')
    ];
    const blushBlossomTints = [
      new THREE.Color('#ffb8d2'),
      new THREE.Color('#f49cbe'),
      new THREE.Color('#f8c2da'),
      new THREE.Color('#e888ae')
    ];

    const localVec = new THREE.Vector3();
    const treeQuat = new THREE.Quaternion();
    const cardQuat = new THREE.Quaternion();
    const cardCol = new THREE.Color();
    const blushTmp = new THREE.Color();
    let cardIdx = 0;

    for (let i = 0; i < treePlacements.length; i++) {
      const [tx, tz, scale] = treePlacements[i];
      const ty = getParadiseHeight(tx, tz) - 0.12;
      const yaw = pseudoRand(i * 7.3) * Math.PI * 2;

      this.tmpPos.set(tx, ty, tz);
      this.tmpEuler.set(0, yaw, 0);
      treeQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(scale, scale, scale);
      this.tmpMatrix.compose(this.tmpPos, treeQuat, this.tmpScale);
      trunksMesh.setMatrixAt(i, this.tmpMatrix);

      for (let c = 0; c < cardsPerTree; c++) {
        const anchor = boughAnchors[c % boughAnchors.length];
        const r1 = pseudoRand(i * 317 + c * 3.1 + 1.0);
        const r2 = pseudoRand(i * 317 + c * 7.7 + 2.0);
        const r3 = pseudoRand(i * 317 + c * 11.3 + 3.0);

        const phi = r1 * Math.PI * 2;
        const cosTheta = r2 * 2.0 - 1.0;
        const sinTheta = Math.sqrt(Math.max(0, 1.0 - cosTheta * cosTheta));
        // Flattened horizontal bough pads with clear vertical sky gaps exposing interior cherry limbs
        const rad = Math.pow(r3, 0.65) * anchor.radius * 0.88;
        const tierStep = ((c % 3) - 1) * 0.24;

        const lx = anchor.x + Math.cos(phi) * sinTheta * rad * 1.12;
        const ly = anchor.y + tierStep + cosTheta * rad * 0.28;
        const lz = anchor.z + Math.sin(phi) * sinTheta * rad * 1.12;

        localVec.set(lx, ly, lz);
        localVec.multiplyScalar(scale).applyQuaternion(treeQuat).add(this.tmpPos);

        this.tmpEuler.set((r1 - 0.5) * 0.58, r2 * Math.PI * 2, (r3 - 0.5) * 0.58);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = (0.62 + r1 * 0.48) * scale;
        this.tmpScale.set(cs, cs, cs);
        this.tmpMatrix.compose(localVec, cardQuat, this.tmpScale);
        cardsMesh.setMatrixAt(cardIdx, this.tmpMatrix);

        // Multi-toned sunlit crown (warm ivory-cream/peach) vs shaded inner blush-rose blossoms
        const crownHeightT = Math.max(0, Math.min(1, (ly - 3.6) / 2.6));
        const outerRadT = Math.max(0, Math.min(1, r3));
        const sunMix = Math.max(0, Math.min(1, crownHeightT * 0.65 + outerRadT * 0.35));

        const sunlitCol = sunlitBlossomTints[(i + c) % sunlitBlossomTints.length];
        const blushCol = blushBlossomTints[(i * 3 + c) % blushBlossomTints.length];
        blushTmp.copy(blushCol);
        cardCol.copy(blushTmp).lerp(sunlitCol, sunMix);
        const shade = 0.84 + sunMix * 0.20 + r2 * 0.08;
        cardCol.multiplyScalar(shade);
        cardsMesh.setColorAt(cardIdx, cardCol);
        cardIdx++;
      }
    }

    trunksMesh.instanceMatrix.needsUpdate = true;
    cardsMesh.instanceMatrix.needsUpdate = true;
    if (cardsMesh.instanceColor) cardsMesh.instanceColor.needsUpdate = true;

    this.scene.add(trunksMesh);
    this.scene.add(cardsMesh);

    // 2. Cascading Sakura & Wisteria Blossom Garlands draping the Spawn Entry Pergola & Garden Gazebos
    const garlandCount = 1040;
    const garlandGeo = this.createCrossedBlossomCardGeometry(0.68);
    const garlandMesh = new THREE.InstancedMesh(garlandGeo, this.sakuraFoliageMaterial, garlandCount);
    garlandMesh.name = 'PergolaWisteriaCanopyCards';
    garlandMesh.castShadow = true;
    garlandMesh.receiveShadow = true;
    garlandMesh.customDepthMaterial = foliageRes.depthMaterial;

    const wisteriaTints = [
      new THREE.Color('#fff1f7'),
      new THREE.Color('#ffd8ea'),
      new THREE.Color('#ecd2ff'),
      new THREE.Color('#d7b6f8'),
      new THREE.Color('#ffe6d8')
    ];

    const rafterZs = [24.4, 23.1, 21.8, 20.5, 19.2];
    const pergolaTopBase = getParadiseHeight(4.25, 21.8) + 4.84;
    let gIdx = 0;

    // 2a. Vaulted Pergola Arch Frame: blossoms drape richly over left/right eaves (2.25 <= |x| <= 4.95)
    //     while raising the center span (+1.65m) & clearing |x| < 2.25 so the golden sky, rainbow & islands shine through!
    for (let ri = 0; ri < rafterZs.length && gIdx < 620; ri++) {
      const rz = rafterZs[ri];
      for (let k = 0; k < 124 && gIdx < garlandCount; k++) {
        const s1 = pseudoRand(ri * 211 + k * 5.7 + 0.3);
        const s2 = pseudoRand(ri * 211 + k * 9.3 + 1.1);
        const s3 = pseudoRand(ri * 211 + k * 13.7 + 2.4);

        // Place 84% of cards on left/right corner frames (2.25..4.95m), 16% high on the vaulted arch crown
        const isSideFrame = (k % 6) !== 0;
        const sideSign = k % 2 === 0 ? 1 : -1;
        const gx = isSideFrame
          ? sideSign * (2.25 + s1 * 2.70)
          : (s1 - 0.5) * 4.20;
        const absGx = Math.abs(gx);
        const archProgress = Math.min(1.0, absGx / 4.35);
        const vaultLift = Math.sqrt(Math.max(0.0, 1.0 - archProgress * archProgress)) * 1.65;
        const dropAllowance = absGx > 2.55 ? 1.55 : 0.24;
        const drop = Math.pow(s2, 1.30) * dropAllowance;
        const gy = pergolaTopBase + 0.38 + vaultLift - drop;
        const gz = rz + (s3 - 0.5) * 0.56;

        this.tmpPos.set(gx, gy, gz);
        this.tmpEuler.set((s2 - 0.5) * 0.45, s1 * Math.PI * 2, (s3 - 0.5) * 0.45);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = 0.52 + s3 * 0.40 - (drop / Math.max(dropAllowance, 0.1)) * 0.12;
        this.tmpScale.set(cs, cs * 1.16, cs);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        garlandMesh.setMatrixAt(gIdx, this.tmpMatrix);

        cardCol.copy(wisteriaTints[(ri + k) % wisteriaTints.length]);
        cardCol.multiplyScalar(0.88 + s1 * 0.20);
        garlandMesh.setColorAt(gIdx, cardCol);
        gIdx++;
      }
    }

    // 2b. Twining blossoms climbing all 6 pergola column shafts & crowning the z=19.2 arch
    const colAnchors = [
      [-4.25, 24.4],
      [4.25, 24.4],
      [-4.25, 21.8],
      [4.25, 21.8],
      [-4.25, 19.2],
      [4.25, 19.2]
    ];
    for (let ci = 0; ci < colAnchors.length && gIdx < 800; ci++) {
      const [cx, cz] = colAnchors[ci];
      const cy = getParadiseHeight(cx, cz);
      for (let k = 0; k < 30 && gIdx < garlandCount; k++) {
        const s1 = pseudoRand(ci * 149 + k * 4.3 + 0.8);
        const s2 = pseudoRand(ci * 149 + k * 8.1 + 1.9);
        const hFrac = k / 30;
        const ang = hFrac * Math.PI * 5.0 + ci * 1.2;
        const rad = 0.34 + s1 * 0.24;
        const gx = cx + Math.cos(ang) * rad;
        const gz = cz + Math.sin(ang) * rad;
        const gy = cy + 1.85 + hFrac * 3.15 + (s2 - 0.5) * 0.25;

        this.tmpPos.set(gx, gy, gz);
        this.tmpEuler.set((s1 - 0.5) * 0.5, s2 * Math.PI * 2, (s2 - 0.5) * 0.5);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = 0.48 + s1 * 0.36;
        this.tmpScale.set(cs, cs, cs);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        garlandMesh.setMatrixAt(gIdx, this.tmpMatrix);

        cardCol.copy(wisteriaTints[(ci + k) % wisteriaTints.length]);
        cardCol.multiplyScalar(0.86 + hFrac * 0.18);
        garlandMesh.setColorAt(gIdx, cardCol);
        gIdx++;
      }
    }

    // 2c. Gazebo eaves & shrine cornices draped with trailing blossoms
    const gazeboGarlandSites: Array<{ cx: number; cz: number; radius: number; heightOffset: number; count: number }> = [
      { cx: -20.5, cz: 18.0, radius: 3.15, heightOffset: 3.72, count: 65 },
      { cx: 20.5, cz: 18.0, radius: 3.15, heightOffset: 3.72, count: 65 },
      { cx: 48.0, cz: -10.0, radius: 4.10, heightOffset: 4.18, count: 55 },
      { cx: -48.0, cz: -10.0, radius: 4.10, heightOffset: 4.18, count: 55 }
    ];
    for (let gi = 0; gi < gazeboGarlandSites.length && gIdx < garlandCount; gi++) {
      const site = gazeboGarlandSites[gi];
      const baseH = getParadiseHeight(site.cx, site.cz) + site.heightOffset;
      for (let k = 0; k < site.count && gIdx < garlandCount; k++) {
        const s1 = pseudoRand(gi * 197 + k * 6.1 + 0.5);
        const s2 = pseudoRand(gi * 197 + k * 10.7 + 1.4);
        const ang = (k / site.count) * Math.PI * 2 + (s1 - 0.5) * 0.25;
        const rad = site.radius + (s2 - 0.5) * 0.48;
        const gx = site.cx + Math.cos(ang) * rad;
        const gz = site.cz + Math.sin(ang) * rad;
        const gy = baseH - s2 * 0.68 + Math.sin(ang * 4.0) * 0.18;

        this.tmpPos.set(gx, gy, gz);
        this.tmpEuler.set((s1 - 0.5) * 0.5, ang + s2, (s2 - 0.5) * 0.5);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = 0.50 + s1 * 0.34;
        this.tmpScale.set(cs, cs * 1.12, cs);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        garlandMesh.setMatrixAt(gIdx, this.tmpMatrix);

        cardCol.copy(wisteriaTints[(gi + k) % wisteriaTints.length]);
        cardCol.multiplyScalar(0.88 + s1 * 0.18);
        garlandMesh.setColorAt(gIdx, cardCol);
        gIdx++;
      }
    }

    garlandMesh.count = gIdx;
    garlandMesh.instanceMatrix.needsUpdate = true;
    if (garlandMesh.instanceColor) garlandMesh.instanceColor.needsUpdate = true;
    this.scene.add(garlandMesh);
  }
