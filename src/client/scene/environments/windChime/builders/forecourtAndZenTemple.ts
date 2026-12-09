import * as THREE from 'three';
import {
  WIND_CHIME_WATER_LEVEL,
  getWindChimeSanctuaryHeight
} from '../../../shaders/windChimeSanctuaryShader';
import {
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createLotusFinialParts
} from '../../vietnam/vietnamGeometryHelpers';
import {
  WindChimeSanctuaryScene,
  createBotanicalCanopyCardClusterGeometry,
  mergeNormalizedParts,
  mulberry32
} from '../WindChimeSanctuaryScene';

export function buildSpawnForecourtAndPondReflections(this: WindChimeSanctuaryScene, stonePbr: PbrTextureSet, timberPbr: PbrTextureSet): void {
    const tex = this.texPack!;
    const rand = mulberry32(99123);

    // 1. Spawn Ceremonial Forecourt guiding the eye down x=0 into the Furin Komichi tunnel & Mirror Koi Pond
    const forecourt = new THREE.Group();
    forecourt.name = 'SpawnCeremonialForecourt';

    const stoneParts: THREE.BufferGeometry[] = [];
    const bronzeParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const pushG = (
      arr: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
    ) => {
      geo.translate(x, y, z);
      arr.push(geo);
    };

    // Twin pairs of carved granite guardian Tōrō lanterns flanking spawn (z=39.5 & z=49.5)
    const guardianSpots: Array<[number, number]> = [
      [-5.2, 39.5],
      [5.2, 39.5],
      [-6.4, 49.5],
      [6.4, 49.5],
    ];
    for (const [lx, lz] of guardianSpots) {
      const ly = getWindChimeSanctuaryHeight(lx, lz);
      pushG(stoneParts, new THREE.CylinderGeometry(0.56, 0.68, 0.28, 6), lx, ly + 0.14, lz);
      pushG(stoneParts, new THREE.CylinderGeometry(0.20, 0.26, 1.38, 8), lx, ly + 0.96, lz);
      pushG(stoneParts, new THREE.CylinderGeometry(0.46, 0.28, 0.22, 6), lx, ly + 1.74, lz);
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
        pushG(
          stoneParts,
          new THREE.BoxGeometry(0.07, 0.44, 0.07),
          lx + Math.cos(ang) * 0.22,
          ly + 2.08,
          lz + Math.sin(ang) * 0.22,
        );
      }
      pushG(glowParts, new THREE.BoxGeometry(0.32, 0.36, 0.32), lx, ly + 2.08, lz);
      pushG(bronzeParts, new THREE.ConeGeometry(0.66, 0.36, 6), lx, ly + 2.48, lz);
      pushG(bronzeParts, new THREE.SphereGeometry(0.10, 8, 6), lx, ly + 2.72, lz);
    }

    // Broad stepped granite welcome threshold paving stones at spawn (z = 41..48)
    for (let s = 0; s < 5; s++) {
      const sz = 41.2 + s * 1.65;
      const sy = getWindChimeSanctuaryHeight(0, sz);
      pushG(stoneParts, new THREE.BoxGeometry(4.6 + (s % 2) * 0.45, 0.14, 1.25), 0, sy + 0.04, sz);
    }

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#cbc5b8',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.86,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#48524a',
      metalness: 0.45,
      roughness: 0.48,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: new THREE.Color('#ffaa44'),
      emissiveIntensity: 1.85,
      roughness: 0.42,
    });
    this.heroEmissiveLanternMaterials.push(lanternGlowMat);

    const sMesh = new THREE.Mesh(mergeNormalizedParts(stoneParts, true), stoneMat);
    sMesh.name = 'ForecourtStoneLanternsAndSteps';
    sMesh.castShadow = true;
    sMesh.receiveShadow = true;
    const bMesh = new THREE.Mesh(mergeNormalizedParts(bronzeParts, true), bronzeMat);
    bMesh.name = 'ForecourtLanternCaps';
    bMesh.castShadow = true;
    const gMesh = new THREE.Mesh(mergeNormalizedParts(glowParts, true), lanternGlowMat);
    gMesh.name = 'ForecourtLanternGlowCores';
    forecourt.add(sMesh, bMesh, gMesh);

    // Grounded dark contact AO discs under the 4 guardian forecourt Tōrō lanterns
    const guardianAoGeo = new THREE.PlaneGeometry(2.6, 2.6);
    guardianAoGeo.rotateX(-Math.PI / 2);
    const guardianAoMat = new THREE.MeshBasicMaterial({
      map: tex.contactShadowDisc,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (const [lx, lz] of guardianSpots) {
      const ly = getWindChimeSanctuaryHeight(lx, lz);
      const ao = new THREE.Mesh(guardianAoGeo, guardianAoMat);
      ao.name = 'ForecourtGuardianContactAO';
      ao.position.set(lx, ly + 0.02, lz);
      forecourt.add(ao);
    }
    this.scene.add(forecourt);

    // 2. Instanced Ring of 150 Floating Sakura Petal Drifts on the Mirror Koi Pond (1 draw call)
    const petalDriftCount = 150;
    const petalGeo = new THREE.PlaneGeometry(0.58, 0.58);
    petalGeo.rotateX(-Math.PI / 2);
    const petalDriftMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.34,
      emissive: '#5e283b',
      emissiveIntensity: 0.22,
      roughness: 0.55,
    });
    const petalInst = new THREE.InstancedMesh(petalGeo, petalDriftMat, petalDriftCount);
    petalInst.name = 'MirrorPondPetalDrifts';
    const pDummy = new THREE.Object3D();
    const petalCols = [
      new THREE.Color('#fff1f5'),
      new THREE.Color('#ffc4da'),
      new THREE.Color('#f79ebc'),
    ];
    for (let i = 0; i < petalDriftCount; i++) {
      const ang = (i / petalDriftCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const rad = 15.2 + Math.pow(rand(), 0.75) * 18.0;
      const px = Math.cos(ang) * rad;
      const pz = -24 + Math.sin(ang) * rad;
      pDummy.position.set(px, WIND_CHIME_WATER_LEVEL + 0.032 + (i % 3) * 0.004, pz);
      pDummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.45 + rand() * 0.5;
      pDummy.scale.set(sc, 1, sc);
      pDummy.updateMatrix();
      petalInst.setMatrixAt(i, pDummy.matrix);
      petalInst.setColorAt(i, petalCols[i % petalCols.length]);
    }
    petalInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
    petalInst.matrixAutoUpdate = false;
    this.scene.add(petalInst);

    // 3. Pre-seed 14 Drifting Glowing Tōrō Nagashi Floating Lotus Lanterns on the Mirror Koi Pond
    const sharedBaseGeo = new THREE.BoxGeometry(0.58, 0.07, 0.58);
    const sharedLotusGeo = new THREE.CylinderGeometry(0.46, 0.34, 0.09, 8);
    const sharedShadeGeo = new THREE.BoxGeometry(0.38, 0.46, 0.38);
    const sharedCapGeo = new THREE.BoxGeometry(0.46, 0.045, 0.46);
    const sharedWoodMat = new THREE.MeshStandardMaterial({
      color: '#5c3a24',
      map: timberPbr.map,
      roughness: 0.82,
    });
    const sharedLotusMat = new THREE.MeshStandardMaterial({
      color: '#ffd1e0',
      emissive: '#ff8cb4',
      emissiveIntensity: 0.32,
      roughness: 0.58,
    });
    const sharedCapMat = new THREE.MeshStandardMaterial({ color: '#46291a', roughness: 0.80 });
    const sharedReflGeo = new THREE.CircleGeometry(1.55, 16);
    sharedReflGeo.rotateX(-Math.PI / 2);
    this.pondLanternReflMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffbe6a'),
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Front-left & front-right mirror pond coves biased first so warm floating lanterns glow beside the bridge arch on frame 1!
    const preSeedAngles = [
      Math.PI * 0.24,
      Math.PI * 0.32,
      Math.PI * 0.39,
      Math.PI * 0.61,
      Math.PI * 0.68,
      Math.PI * 0.76,
    ];
    const preSeedCount = 18;
    for (let i = 0; i < preSeedCount; i++) {
      const angle =
        i < preSeedAngles.length
          ? preSeedAngles[i]
          : (i / preSeedCount) * Math.PI * 2 + 0.28;
      const radius = i < preSeedAngles.length ? 21.0 + (i % 3) * 3.1 : 19.2 + (i % 4) * 3.3;
      const lx = Math.cos(angle) * radius;
      const lz = -24 + Math.sin(angle) * radius;
      const ly = WIND_CHIME_WATER_LEVEL + 0.04;

      const lantern = new THREE.Group();
      lantern.name = `AmbientToroNagashi_${i + 1}`;
      lantern.position.set(lx, ly, lz);

      const baseMesh = new THREE.Mesh(sharedBaseGeo, sharedWoodMat);
      baseMesh.position.y = 0.035;
      lantern.add(baseMesh);

      const lotusMesh = new THREE.Mesh(sharedLotusGeo, sharedLotusMat);
      lotusMesh.position.y = 0.09;
      lantern.add(lotusMesh);

      const shadeMesh = new THREE.Mesh(sharedShadeGeo, lanternGlowMat);
      shadeMesh.position.y = 0.33;
      lantern.add(shadeMesh);

      const capMesh = new THREE.Mesh(sharedCapGeo, sharedCapMat);
      capMesh.position.y = 0.57;
      lantern.add(capMesh);

      // Orbit-locked water reflection shimmer disc directly beneath each floating lantern
      const reflMesh = new THREE.Mesh(sharedReflGeo, this.pondLanternReflMat);
      reflMesh.position.y = -0.016;
      lantern.add(reflMesh);

      this.scene.add(lantern);
      this.pondLanterns.push({
        group: lantern,
        angle,
        radius,
        speed: 0.028 + (i % 3) * 0.006,
        phase: i * 1.15,
      });
    }

    // 4. Curved Pond Stepping-Stone (Sawatari-ishi) Water-Walk Arcs along West & East Mirror Koi Pond (1 merged mesh)
    const stepStoneParts: THREE.BufferGeometry[] = [];
    const arcAngles = [
      // West stepping-stone arc
      Math.PI * 0.72, Math.PI * 0.79, Math.PI * 0.86, Math.PI * 0.93, Math.PI * 1.00,
      Math.PI * 1.07, Math.PI * 1.14, Math.PI * 1.21, Math.PI * 1.28,
      // East stepping-stone arc
      -Math.PI * 0.28, -Math.PI * 0.21, -Math.PI * 0.14, -Math.PI * 0.07, 0.0,
      Math.PI * 0.07, Math.PI * 0.14, Math.PI * 0.21, Math.PI * 0.28,
    ];
    arcAngles.forEach((ang, idx) => {
      const rad = 25.5 + Math.sin(idx * 1.15) * 1.35;
      const sx = Math.cos(ang) * rad;
      const sz = -24 + Math.sin(ang) * rad;
      const slabR = 0.78 + (idx % 3) * 0.14;
      const slab = new THREE.CylinderGeometry(slabR, slabR * 1.12, 0.72, 7);
      slab.rotateY(idx * 0.85);
      slab.translate(sx, WIND_CHIME_WATER_LEVEL - 0.26, sz);
      stepStoneParts.push(slab);
    });
    const stepStoneMesh = new THREE.Mesh(mergeNormalizedParts(stepStoneParts, true), stoneMat);
    stepStoneMesh.name = 'MirrorPondSteppingStones';
    this.scene.add(stepStoneMesh);

    // 5. Twinkling Furin Chime Sun-Shimmer & Blossom Glint Field (1 draw call)
    const glintCount = 120;
    const glintPos = new Float32Array(glintCount * 3);
    const glintPhase = new Float32Array(glintCount);
    for (let i = 0; i < glintCount; i++) {
      if (i < 60) {
        // Along Furin Komichi chime tunnel corridor (z = 12..52)
        glintPos[i * 3] = (rand() - 0.5) * 7.6;
        glintPos[i * 3 + 1] = 2.6 + rand() * 2.8;
        glintPos[i * 3 + 2] = 12.0 + rand() * 40.0;
      } else {
        // Encircling Hero Sakura crown & branch furin bells at (0, -24)
        const ang = rand() * Math.PI * 2;
        const rad = 3.2 + rand() * 11.5;
        glintPos[i * 3] = Math.cos(ang) * rad;
        glintPos[i * 3 + 1] = 3.2 + rand() * 9.5;
        glintPos[i * 3 + 2] = -24.0 + Math.sin(ang) * rad;
      }
      glintPhase[i] = rand() * Math.PI * 2;
    }
    const glintGeo = new THREE.BufferGeometry();
    glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
    glintGeo.setAttribute('aPhase', new THREE.BufferAttribute(glintPhase, 1));
    this.chimeShimmerMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uMood: { value: 1.0 },
        uNightAmount: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 1.15 + aPhase) * 0.22;
          p.x += cos(uTime * 0.85 + aPhase * 1.3) * 0.16;
          vTwinkle = 0.5 + 0.5 * sin(uTime * 3.4 + aPhase * 2.7);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((36.0 + 26.0 * vTwinkle) / max(1.0, -mv.z), 2.0, 14.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNightAmount;
        varying float vTwinkle;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          float star = exp(-d * d * 4.5);
          vec3 warmCol = mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.78, 0.92), uNightAmount * 0.45);
          gl_FragColor = vec4(warmCol, star * (0.35 + 0.55 * vTwinkle));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glintPts = new THREE.Points(glintGeo, this.chimeShimmerMaterial);
    glintPts.name = 'WindChimeShimmerGlints';
    this.scene.add(glintPts);

    // 6. Instanced Golden Lakeside Stone-Lantern Reflection Shimmers on Mirror Koi Pond (1 draw call)
    const reflCount = 8;
    const reflInst = new THREE.InstancedMesh(sharedReflGeo, this.pondLanternReflMat, reflCount);
    reflInst.name = 'MirrorPondLanternReflections';
    const rDummy = new THREE.Object3D();
    for (let i = 0; i < reflCount; i++) {
      const ang = (i / reflCount) * Math.PI * 2 + 0.14;
      const rad = 33.8 + (i % 3) * 1.4;
      rDummy.position.set(
        Math.cos(ang) * rad,
        WIND_CHIME_WATER_LEVEL + 0.024,
        -24 + Math.sin(ang) * rad,
      );
      const sc = 1.15 + (i % 2) * 0.25;
      rDummy.scale.set(sc, 1, sc * 1.25);
      rDummy.rotation.set(0, ang, 0);
      rDummy.updateMatrix();
      reflInst.setMatrixAt(i, rDummy.matrix);
    }
    reflInst.instanceMatrix.needsUpdate = true;
    reflInst.matrixAutoUpdate = false;
    this.scene.add(reflInst);

    // 7. Twin Monumental East & West Ridge Ceremonial Torii Gates framing the central basin from +35m..+60m views
    const toriiGroup = new THREE.Group();
    toriiGroup.name = 'RidgeCeremonialToriiGates';
    const toriiRedParts: THREE.BufferGeometry[] = [];
    const toriiCapParts: THREE.BufferGeometry[] = [];
    const toriiSpecs: Array<{ x: number; z: number; yaw: number }> = [
      { x: 92, z: -24, yaw: Math.PI * 0.5 },
      { x: -92, z: -24, yaw: -Math.PI * 0.5 },
    ];
    for (const ts of toriiSpecs) {
      const ty = getWindChimeSanctuaryHeight(ts.x, ts.z);
      const tMat = new THREE.Matrix4().compose(
        new THREE.Vector3(ts.x, ty, ts.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ts.yaw, 0)),
        new THREE.Vector3(1, 1, 1),
      );
      const pushTorii = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number, rz = 0) => {
        if (rz !== 0) g.rotateZ(rz);
        g.translate(lx, ly, lz);
        g.applyMatrix4(tMat);
        arr.push(g);
      };
      // Tapered inward-battered vermilion pillars + tie-beam (nuki) + upper lintel (shimaki)
      for (const side of [-1, 1]) {
        pushTorii(toriiRedParts, new THREE.CylinderGeometry(0.32, 0.42, 7.6, 10), side * 3.1, 3.7, 0, side * 0.035);
        pushTorii(toriiCapParts, new THREE.CylinderGeometry(0.52, 0.62, 0.72, 8), side * 3.22, 0.28, 0);
      }
      pushTorii(toriiRedParts, new THREE.BoxGeometry(8.2, 0.36, 0.38), 0, 6.1, 0);
      pushTorii(toriiRedParts, new THREE.BoxGeometry(8.8, 0.42, 0.52), 0, 7.35, 0);
      pushTorii(toriiRedParts, new THREE.BoxGeometry(0.62, 1.15, 0.34), 0, 6.72, 0);
      // Curved upturned dark-slate kasagi roof cap
      pushTorii(toriiCapParts, new THREE.BoxGeometry(9.6, 0.24, 0.72), 0, 7.72, 0);
      pushTorii(toriiCapParts, new THREE.BoxGeometry(2.0, 0.22, 0.74), -4.65, 7.90, 0, -0.18);
      pushTorii(toriiCapParts, new THREE.BoxGeometry(2.0, 0.22, 0.74), 4.65, 7.90, 0, 0.18);
    }
    const toriiVermilionMat = new THREE.MeshStandardMaterial({
      color: '#b22c20',
      normalMap: timberPbr.normalMap,
      roughness: 0.52,
    });
    const toriiSlateMat = new THREE.MeshStandardMaterial({
      color: '#2c343d',
      roughness: 0.78,
    });
    const redMesh = new THREE.Mesh(mergeNormalizedParts(toriiRedParts, true), toriiVermilionMat);
    redMesh.name = 'RidgeToriiVermilionFrames';
    const capMesh = new THREE.Mesh(mergeNormalizedParts(toriiCapParts, true), toriiSlateMat);
    capMesh.name = 'RidgeToriiSlateCaps';
    toriiGroup.add(redMesh, capMesh);
    this.scene.add(toriiGroup);
  }

export function buildZenTemplePagodaDistrict(this: WindChimeSanctuaryScene, stonePbr: PbrTextureSet, roofPbr: PbrTextureSet, timberPbr: PbrTextureSet): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'ZenTemplePagodaDistrict';
    const centerZ = -420;
    const groundY = getWindChimeSanctuaryHeight(0, centerZ);

    const templeStoneMat = new THREE.MeshStandardMaterial({
      color: '#ccc4b6',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.85,
    });
    const vermilionMat = new THREE.MeshStandardMaterial({
      color: '#9e2820',
      normalMap: timberPbr.normalMap,
      roughness: 0.54,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: '#2e3846',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const bronzeGoldMat = new THREE.MeshStandardMaterial({
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.022,
      roughnessMap: tex.bronzePagoda.roughnessMap,
      metalness: 0.88,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });
    const gravelMat = new THREE.MeshStandardMaterial({ color: '#ddd8ce', roughness: 0.94 });

    // 1. Grand 5-Tier Solid Curved-Eave Pagoda ("Chùa Cổ Thanh Tịnh")
    const pagoda = new THREE.Group();
    pagoda.name = 'MainZenPagoda';
    pagoda.position.set(0, groundY, centerZ);

    const stepTier = new THREE.Mesh(new THREE.BoxGeometry(33, 1.0, 33), templeStoneMat);
    stepTier.position.y = 0.5;
    pagoda.add(stepTier);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(27, 2.2, 27), templeStoneMat);
    podium.position.y = 1.6;
    pagoda.add(podium);

    const shojiGlowMat = new THREE.MeshStandardMaterial({
      color: '#e6c280',
      emissive: '#b56a24',
      emissiveIntensity: 0.24,
      roughness: 0.62,
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: '#3a2216',
      map: timberPbr.map,
      roughness: 0.78,
    });

    let curY = 2.7;
    for (let tier = 0; tier < 5; tier++) {
      const span = 17.5 - tier * 2.5;
      const storyH = 3.9 - tier * 0.26;

      const core = new THREE.Mesh(new THREE.BoxGeometry(span, storyH, span), vermilionMat);
      core.position.y = curY + storyH * 0.5;
      pagoda.add(core);

      // Corner dark timber pilasters + glowing shoji window panels + kumiko lattice muntins
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.48, storyH, 0.48), darkTimberMat);
          pilaster.position.set(sx * span * 0.49, curY + storyH * 0.5, sz * span * 0.49);
          pagoda.add(pilaster);
        }
      }
      const winW = span * 0.45;
      const winH = storyH * 0.54;
      const winCenterY = curY + storyH * 0.5;
      const shojiF = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, span + 0.08), shojiGlowMat);
      shojiF.position.y = winCenterY;
      const shojiS = new THREE.Mesh(new THREE.BoxGeometry(span + 0.08, winH, winW), shojiGlowMat);
      shojiS.position.y = winCenterY;
      pagoda.add(shojiF, shojiS);

      // Wooden lattice kumiko muntin bars over every glowing shoji screen (zero plain white rectangles!)
      for (const frac of [-0.25, 0, 0.25]) {
        const vBarF = new THREE.Mesh(new THREE.BoxGeometry(0.14, winH + 0.06, span + 0.16), darkTimberMat);
        vBarF.position.set(frac * winW, winCenterY, 0);
        const vBarS = new THREE.Mesh(new THREE.BoxGeometry(span + 0.16, winH + 0.06, 0.14), darkTimberMat);
        vBarS.position.set(0, winCenterY, frac * winW);
        pagoda.add(vBarF, vBarS);
      }
      for (const yFrac of [-0.28, 0.28]) {
        const hBarF = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, 0.14, span + 0.16), darkTimberMat);
        hBarF.position.set(0, winCenterY + yFrac * winH, 0);
        const hBarS = new THREE.Mesh(new THREE.BoxGeometry(span + 0.16, 0.14, winW + 0.12), darkTimberMat);
        hBarS.position.set(0, winCenterY + yFrac * winH, 0);
        pagoda.add(hBarF, hBarS);
      }

      const balconyRail = new THREE.Mesh(
        new THREE.BoxGeometry(span + 1.8, 0.55, span + 1.8),
        darkTimberMat,
      );
      balconyRail.position.y = curY + 0.32;
      pagoda.add(balconyRail);

      const roofGeo = this.createSolidPagodaRoofGeometry(
        span + 6.8 - tier * 0.45,
        span + 6.8 - tier * 0.45,
        span * 0.52,
        span * 0.52,
        2.15,
        0.58,
        0.26,
        6,
        6,
      );
      const roofMesh = new THREE.Mesh(roofGeo, darkRoofMat);
      roofMesh.position.y = curY + storyH - 0.1;
      pagoda.add(roofMesh);

      curY += storyH + 1.0;
    }

    const spireMat = new THREE.MeshStandardMaterial({
      color: '#ebd078',
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.03,
      metalness: 0.84,
      roughness: 0.18,
      envMapIntensity: 1.45,
    });
    const spireFinial = createLotusFinialParts(0, curY + 1.15, 0, 2.8);
    pagoda.add(new THREE.Mesh(mergeNormalizedParts(spireFinial, true), spireMat));
    group.add(pagoda);

    // Flanking Sanctuary Courtyard Multi-Tier Japanese Black Pines & Weathered Stone Lanterns
    const courtyardPineBarkMat = new THREE.MeshStandardMaterial({ color: '#473022', roughness: 0.92 });
    const courtyardPineLeafMat = new THREE.MeshStandardMaterial({
      color: '#2a5f2e',
      map: tex.bambooLeafSpray,
      alphaTest: 0.26,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const pineTopGeo = createBotanicalCanopyCardClusterGeometry(6.8, 3.8, 5.8);
    const pineMidGeo = createBotanicalCanopyCardClusterGeometry(8.2, 3.4, 3.9);
    const pineLowGeo = createBotanicalCanopyCardClusterGeometry(5.6, 2.8, 2.5);
    const mergedPineCanopy = mergeNormalizedParts([pineTopGeo, pineMidGeo, pineLowGeo], true);
    const pineOffsets = [
      [-17, -14],
      [17, -14],
      [-28, 4],
      [23, 6],
      [-31, 14],
      [18, 24],
      [-32, 34],
      [28, 36],
    ];
    const pinePlanterParts: THREE.BufferGeometry[] = [];
    const pineSoilParts: THREE.BufferGeometry[] = [];
    for (const [pxOff, pzOff] of pineOffsets) {
      const tx = pxOff;
      const tz = centerZ + pzOff;
      const ty = getWindChimeSanctuaryHeight(tx, tz);
      const tMain = new THREE.CylinderGeometry(0.24, 0.48, 5.4, 8);
      tMain.translate(0, 2.7, 0);
      const tBranch = new THREE.CylinderGeometry(0.12, 0.22, 3.2, 6);
      tBranch.rotateZ(pxOff > 0 ? 0.55 : -0.55);
      tBranch.translate(pxOff > 0 ? -1.1 : 1.1, 3.8, 0);
      const trunkMesh = new THREE.Mesh(mergeNormalizedParts([tMain, tBranch], true), courtyardPineBarkMat);
      trunkMesh.position.set(tx, ty + 0.18, tz);
      const foliage = new THREE.Mesh(mergedPineCanopy, courtyardPineLeafMat);
      foliage.position.set(tx, ty + 0.18, tz);
      foliage.rotation.y = (pxOff + pzOff) * 0.35;
      group.add(trunkMesh, foliage);

      // Carved Mikage-ishi circular stone planter & mossy bed beneath each courtyard pine
      const planterRim = new THREE.CylinderGeometry(1.45, 1.62, 0.42, 10);
      planterRim.translate(tx, ty + 0.21, tz);
      pinePlanterParts.push(planterRim);
      const mossBed = new THREE.CylinderGeometry(1.28, 1.32, 0.46, 10);
      mossBed.translate(tx, ty + 0.23, tz);
      pineSoilParts.push(mossBed);
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(pinePlanterParts, true), templeStoneMat));
    const pineMossMat = new THREE.MeshStandardMaterial({ color: '#355c33', roughness: 0.92 });
    group.add(new THREE.Mesh(mergeNormalizedParts(pineSoilParts, true), pineMossMat));

    // 2. Sculpted Bronze Incense Tripod + Rising Smoke offset to side courtyard (keeps center chime clean)
    const tripodParts = createBronzeIncenseTripodParts(5.4, groundY, centerZ + 28, 1.45);
    if (tripodParts.limestoneParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(tripodParts.limestoneParts, true), templeStoneMat));
    }
    if (tripodParts.bronzeParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(tripodParts.bronzeParts, true), bronzeGoldMat));
    }
    if (tripodParts.goldParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(tripodParts.goldParts, true), bronzeGoldMat));
    }
    this.incenseSmoke = createIncenseSmokeSystem([
      { x: 5.4, y: tripodParts.smokeY, z: centerZ + 28, scale: 1.1 },
    ]);
    this.scene.add(this.incenseSmoke.mesh);

    // 3. Hero Bronze Dragon Pagoda Wind Chimes Showcase Arch right at Temple Entrance (Ref Image 2)
    const heroArchGroup = new THREE.Group();
    const archY = groundY;
    const archZ = centerZ + 38;
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.9, 10), vermilionMat);
    postL.position.set(-2.9, archY + 2.45, archZ);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.9, 10), vermilionMat);
    postR.position.set(2.9, archY + 2.45, archZ);
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.34, 0.38), vermilionMat);
    crossBeam.position.set(0, archY + 4.85, archZ);
    heroArchGroup.add(postL, postR, crossBeam);

    // Mikage-ishi stone plinth collars under Hero Arch & Rack posts
    const templeGatePlinths: THREE.BufferGeometry[] = [];
    for (const gx of [-2.9, 2.9]) {
      const pBase = new THREE.CylinderGeometry(0.46, 0.56, 0.54, 8);
      pBase.translate(gx, archY + 0.27, archZ);
      templeGatePlinths.push(pBase);
    }
    for (const rx of [-33, -23, 23, 33]) {
      const rBase = new THREE.CylinderGeometry(0.44, 0.52, 0.5, 8);
      rBase.translate(rx, groundY + 0.25, centerZ + 32);
      templeGatePlinths.push(rBase);
    }
    heroArchGroup.add(new THREE.Mesh(mergeNormalizedParts(templeGatePlinths, true), templeStoneMat));

    for (let h = -1; h <= 1; h++) {
      const heroChime = this.buildHeroBronzeDragonChimeGroup(h === 0 ? 1.38 : 1.05);
      heroChime.position.set(h * 1.75, archY + 3.92, archZ);
      heroArchGroup.add(heroChime);
      this.heroAnimatedPivots.push({ pivot: heroChime, phase: 1.5 + h * 0.8, amp: 0.06 });
    }
    group.add(heroArchGroup);

    // 4. Instanced Bronze Dragon Pagoda Chimes on Pagoda Eaves & Flanking Racks
    const chimeRacks = new THREE.Group();
    const beamGeo = new THREE.BoxGeometry(12, 0.35, 0.35);
    const postGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.8, 10);
    const rackL = new THREE.Mesh(beamGeo, vermilionMat);
    rackL.position.set(-28, groundY + 4.4, centerZ + 32);
    const rackR = new THREE.Mesh(beamGeo, vermilionMat);
    rackR.position.set(28, groundY + 4.4, centerZ + 32);
    chimeRacks.add(rackL, rackR);
    for (const rx of [-33, -23, 23, 33]) {
      const p = new THREE.Mesh(postGeo, vermilionMat);
      p.position.set(rx, groundY + 2.4, centerZ + 32);
      chimeRacks.add(p);
    }
    group.add(chimeRacks);

    const bronzeChimeMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const eaveSpans = [
      { y: groundY + 6.8, r: 10.6 },
      { y: groundY + 11.8, r: 9.2 },
      { y: groundY + 16.4, r: 7.8 },
    ];
    for (const e of eaveSpans) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          dummy.position.set(sx * e.r, e.y, centerZ + sz * e.r);
          dummy.rotation.set(0, Math.atan2(sz, sx), 0);
          dummy.scale.setScalar(1.55);
          dummy.updateMatrix();
          bronzeChimeMatrices.push(dummy.matrix.clone());
        }
      }
    }
    for (const baseX of [-28, 28]) {
      for (let k = -3; k <= 3; k++) {
        dummy.position.set(baseX + k * 1.45, groundY + 3.9, centerZ + 32);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1.75);
        dummy.updateMatrix();
        bronzeChimeMatrices.push(dummy.matrix.clone());
      }
    }

    const bronzeChimeInst = new THREE.InstancedMesh(
      this.createBronzePagodaChimeGeometry(),
      bronzeGoldMat,
      bronzeChimeMatrices.length,
    );
    bronzeChimeInst.name = 'BronzePagodaWindChimes';
    for (let i = 0; i < bronzeChimeMatrices.length; i++) {
      bronzeChimeInst.setMatrixAt(i, bronzeChimeMatrices[i]);
    }
    bronzeChimeInst.instanceMatrix.needsUpdate = true;
    group.add(bronzeChimeInst);
    this.registerChimeSway(bronzeChimeInst, bronzeChimeMatrices, 0.065, 1.4, 0, centerZ);

    // 5. Temple Stone Tōrō Lanterns (Instanced)
    const lanternStem = new THREE.CylinderGeometry(0.32, 0.48, 1.6, 8);
    lanternStem.translate(0, 0.8, 0);
    const lanternBox = new THREE.BoxGeometry(0.65, 0.65, 0.65);
    lanternBox.translate(0, 1.9, 0);
    const lanternRoof = this.createSolidPagodaRoofGeometry(1.4, 1.4, 0.2, 0.2, 0.55, 0.14, 0.1, 4, 4);
    lanternRoof.translate(0, 2.24, 0);
    const lanternGeo = mergeNormalizedParts([lanternStem, lanternBox, lanternRoof], true);
    const lanternMatrices: THREE.Matrix4[] = [];
    for (let s = 0; s < 28; s++) {
      const side = s % 2 === 0 ? -12 : 12;
      const lz = centerZ + 70 + Math.floor(s / 2) * 14;
      const ly = getWindChimeSanctuaryHeight(side, lz);
      dummy.position.set(side, ly, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      lanternMatrices.push(dummy.matrix.clone());
    }
    const lanternInst = new THREE.InstancedMesh(lanternGeo, templeStoneMat, lanternMatrices.length);
    lanternInst.name = 'TempleStoneLanterns';
    for (let i = 0; i < lanternMatrices.length; i++) lanternInst.setMatrixAt(i, lanternMatrices[i]);
    lanternInst.instanceMatrix.needsUpdate = true;
    group.add(lanternInst);

    this.scene.add(group);
  }
