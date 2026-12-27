import * as THREE from 'three';
import {
  WIND_CHIME_DEFAULT_SUN_DIR,
  WIND_CHIME_WATER_LEVEL,
  createWaterfallCascadeMaterial,
  createWhiteDoveMaterial,
  getWindChimeCanalInfo,
  getWindChimeSanctuaryHeight
} from '../../../shaders/windChimeSanctuaryShader';
import {
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  createForegroundLotusFlowerParts,
  createNotchedLotusPadGeometry
} from '../../vietnam/vietnamGeometryHelpers';
import {
  updateWindChimeCanopyFx
} from '../windChimeCanopyFieldBuilder';
import {
  WindChimeAtmosphereMood,
  WindChimeSanctuaryScene,
  createBotanicalCanopyCardClusterGeometry,
  mergeNormalizedParts,
  mulberry32
} from '../WindChimeSanctuaryScene';
import { isMobileOrTabletDevice } from '../../../framework/QualityPreset';

export function buildBambooForestStreamDistrict(this: WindChimeSanctuaryScene, stonePbr: PbrTextureSet, timberPbr: PbrTextureSet): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'BambooForestStreamDistrict';
    const rand = mulberry32(88421);
    const cx = -460;
    const cz = -40;
    const dummy = new THREE.Object3D();

    // 1. Segmented Emerald Bamboo Culms (Ref Image 4: taller 25m culms + arching cathedral lean)
    const mobile = isMobileOrTabletDevice();
    const bambooCount = mobile ? 1200 : 2400;
    const bambooProfile: THREE.Vector2[] = [];
    const totalH = 25.0;
    const segs = mobile ? 4 : 8;
    const radialSegs = mobile ? 5 : 8;
    for (let s = 0; s <= segs; s++) {
      const y = (s / segs) * totalH;
      const taper = 0.28 - (s / segs) * 0.13;
      bambooProfile.push(new THREE.Vector2(taper, y));
      if (!mobile && s < segs) {
        bambooProfile.push(new THREE.Vector2(taper * 1.16, y + 0.12));
        bambooProfile.push(new THREE.Vector2(taper * 0.99, y + 0.25));
      }
    }
    const culmGeo = new THREE.LatheGeometry(bambooProfile, radialSegs);
    const culmMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.bambooCulm.map,
      bumpMap: tex.bambooCulm.bumpMap,
      bumpScale: 0.028,
      roughnessMap: tex.bambooCulm.roughnessMap,
      roughness: 0.34,
    });

    // Two-level Feathery Bamboo Leaf Spray Cards arching overhead (Ref Image 4)
    const upperLeafGeo = createBotanicalCanopyCardClusterGeometry(8.2, 5.6, 22.2);
    const midLeafGeo = createBotanicalCanopyCardClusterGeometry(5.2, 3.8, 13.8);
    const leafCardGeo = mergeNormalizedParts([upperLeafGeo, midLeafGeo], true);
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.bambooLeafSpray,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });

    const culmInst = new THREE.InstancedMesh(culmGeo, culmMat, bambooCount);
    culmInst.name = 'BambooForestCulms';
    const canopyInst = new THREE.InstancedMesh(leafCardGeo, leafMat, Math.floor(bambooCount / 2));
    canopyInst.name = 'BambooCanopyClusters';

    const greenTint = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#d2e8ba'),
      new THREE.Color('#a4c672'),
      new THREE.Color('#7ca45c'),
      new THREE.Color('#cadc7e'),
    ];

    let bPlaced = 0;
    let cPlaced = 0;
    let guard = 0;
    while (bPlaced < bambooCount && guard < 9500) {
      guard++;
      const ang = rand() * Math.PI * 2;
      const rad = 8 + Math.sqrt(rand()) * 225;
      const bx = cx + Math.cos(ang) * rad;
      const bz = cz + Math.sin(ang) * rad;

      const streamCenterX = -460 + Math.sin(bz * 0.015) * 28;
      const dxStream = bx - streamCenterX;
      if (Math.abs(dxStream) < 12.2) continue;
      if (Math.abs(bz - cz) < 7 && bx > cx - 12) continue;
      if (Math.hypot(bx - (-446), bz - (-50)) < 11.0) continue; // Keep Bamboo Stream Tea House & veranda clear

      const by = getWindChimeSanctuaryHeight(bx, bz);
      if (by < WIND_CHIME_WATER_LEVEL + 0.08) continue;

      const hScale = 0.54 + rand() * 0.82;
      const nearBankLean = Math.abs(dxStream) < 26 ? 0.14 : 0.07;
      const leanSign = dxStream > 0 ? nearBankLean : -nearBankLean;
      dummy.position.set(bx, by - 0.12, bz);
      dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, leanSign + (rand() - 0.5) * 0.04);
      dummy.scale.set(0.88 + rand() * 0.36, hScale, 0.88 + rand() * 0.36);
      dummy.updateMatrix();
      culmInst.setMatrixAt(bPlaced, dummy.matrix);
      culmInst.setColorAt(bPlaced, greenTint[bPlaced % greenTint.length]);
      if (bPlaced % 3 === 0 && cPlaced < canopyInst.count) {
        dummy.scale.setScalar(0.68 + rand() * 0.62);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(cPlaced, dummy.matrix);
        cPlaced++;
      }
      bPlaced++;
    }
    culmInst.count = bPlaced;
    canopyInst.count = cPlaced;
    culmInst.matrixAutoUpdate = false;
    canopyInst.matrixAutoUpdate = false;
    culmInst.instanceMatrix.needsUpdate = true;
    if (culmInst.instanceColor) culmInst.instanceColor.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    group.add(culmInst, canopyInst);

    // Warm paper lantern accents peeking between bamboo stalks along the eastern/front grove edge (04-mid-vista depth!)
    const groveLanternPosts: THREE.BufferGeometry[] = [];
    const groveLanternCores: THREE.BufferGeometry[] = [];
    const groveLanternCaps: THREE.BufferGeometry[] = [];
    for (let gl = 0; gl < 18; gl++) {
      const gx = -265 - (gl % 4) * 26 - rand() * 14;
      const gz = -145 + gl * 11.5;
      const gy = getWindChimeSanctuaryHeight(gx, gz);
      if (gy < WIND_CHIME_WATER_LEVEL + 0.25) continue;
      const postH = 2.6 + (gl % 3) * 0.65;
      const post = new THREE.CylinderGeometry(0.055, 0.07, postH, 6);
      post.translate(gx, gy + postH * 0.5, gz);
      const arm = new THREE.CylinderGeometry(0.035, 0.04, 0.65, 6);
      arm.rotateZ(Math.PI / 2);
      arm.translate(gx + 0.28, gy + postH - 0.1, gz);
      groveLanternPosts.push(post, arm);
      const core = new THREE.CylinderGeometry(0.20, 0.18, 0.48, 8);
      core.translate(gx + 0.55, gy + postH - 0.36, gz);
      groveLanternCores.push(core);
      const cap = new THREE.ConeGeometry(0.28, 0.16, 8);
      cap.translate(gx + 0.55, gy + postH - 0.06, gz);
      groveLanternCaps.push(cap);
    }
    if (groveLanternPosts.length > 0) {
      const postMat = new THREE.MeshStandardMaterial({ color: '#422c1b', roughness: 0.72 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#fff0c2',
        emissive: '#ffa63a',
        emissiveIntensity: 1.45,
        roughness: 0.38,
      });
      this.heroEmissiveLanternMaterials.push(glowMat);
      group.add(new THREE.Mesh(mergeNormalizedParts(groveLanternPosts, true), postMat));
      group.add(new THREE.Mesh(mergeNormalizedParts(groveLanternCaps, true), postMat));
      group.add(new THREE.Mesh(mergeNormalizedParts(groveLanternCores, true), glowMat));
    }

    // Terrace geometry helpers & sweeping S-curve boardwalk (defined first so ferns strictly avoid water!)
    const stepZs = [cz + 14, cz + 1, cz - 14, cz - 30]; // -26, -39, -54, -70
    const stepDropH = 0.48;
    const crescentZ = (x: number, wz: number): number => {
      const scx = -460 + Math.sin(wz * 0.015) * 28;
      const u = Math.max(-1, Math.min(1, (x - scx) / 14.5));
      return wz + Math.cos(u * Math.PI * 0.5) * 3.8;
    };
    const getStreamWaterY = (x: number, z: number): number => {
      let tier = 0;
      for (let w = 0; w < stepZs.length; w++) {
        if (z < crescentZ(x, stepZs[w])) tier = w + 1;
      }
      return WIND_CHIME_WATER_LEVEL + 0.04 + tier * stepDropH;
    };
    const getBoardwalkCenterX = (bz: number): number => {
      const streamMid = -460 + Math.sin(bz * 0.015) * 28;
      return streamMid + 6.4 * Math.sin((bz + 28) * 0.045) + 1.8 * Math.cos(bz * 0.028);
    };

    // Dense riverbank emerald ferns grounded smoothly right along the mossy stream banks (ZERO flat polygonal ribbon!)
    const fernGeo = createBotanicalCanopyCardClusterGeometry(2.8, 1.8, 0.52);
    const fernInst = new THREE.InstancedMesh(fernGeo, leafMat, 2000);
    fernInst.name = 'BambooBankFerns';
    let fPlaced = 0;
    for (let f = 0; f < 4400 && fPlaced < 2000; f++) {
      const fz = cz - 160 + rand() * 320;
      const scx = -460 + Math.sin(fz * 0.015) * 28;
      const side = f % 2 === 0 ? 1 : -1;
      const fx = scx + side * (14.4 + rand() * 44);
      const fy = getWindChimeSanctuaryHeight(fx, fz);
      if (fy < getStreamWaterY(fx, fz) - 0.12) continue;
      if (Math.hypot(fx - (-491.0), fz - (-32.0)) < 2.2) continue; // Keep Shot 3 foreground lens clear without leaving bare ground
      if (Math.hypot(fx - (-446), fz - (-50)) < 11.0) continue; // Keep Bamboo Stream Tea House & veranda clear
      dummy.position.set(fx, fy - 0.16, fz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const nearHeroBamboo = Math.hypot(fx - (-492.5), fz - (-34.0)) < 7.5;
      dummy.scale.setScalar((nearHeroBamboo ? 0.55 : 0.85) + rand() * 0.72);
      dummy.updateMatrix();
      fernInst.setMatrixAt(fPlaced, dummy.matrix);
      fPlaced++;
    }
    fernInst.count = fPlaced;
    fernInst.matrixAutoUpdate = false;
    fernInst.instanceMatrix.needsUpdate = true;
    group.add(fernInst);

    // Soft radial golden sunlit mist glow high inside the upper bamboo canopy gap (Ref Image 4)
    const sunMistMat = new THREE.MeshBasicMaterial({
      map: tex.sunGlowSprite,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sunMist = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), sunMistMat);
    sunMist.position.set(-468, 20.5, -108);
    group.add(sunMist);

    // 2. Graceful S-Curved Warm Golden Honey-Bamboo Slatted Boardwalk & Handrails (Ref Image 4)
    const boardwalkMat = new THREE.MeshStandardMaterial({
      color: '#ebc278',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.56,
    });
    const railBambooMat = new THREE.MeshStandardMaterial({
      color: '#dfb26b',
      map: timberPbr.map,
      bumpMap: tex.bambooCulm.bumpMap,
      bumpScale: 0.015,
      roughness: 0.46,
    });
    const boardwalkPts: THREE.Vector3[] = [];
    for (let s = -120; s <= 120; s += 5) {
      const bz = cz + s;
      const bx = getBoardwalkCenterX(bz);
      const smoothTier =
        Math.max(0, Math.min(4, (cz + 22 - bz) / 17.0)) * stepDropH + WIND_CHIME_WATER_LEVEL + 0.72;
      boardwalkPts.push(new THREE.Vector3(bx, Math.max(WIND_CHIME_WATER_LEVEL + 0.72, smoothTier), bz));
    }
    const bwCurve = new THREE.CatmullRomCurve3(boardwalkPts);
    const bwParts: THREE.BufferGeometry[] = [];
    const railParts: THREE.BufferGeometry[] = [];

    const steps = 380;
    const railPtsL: THREE.Vector3[] = [];
    const railPtsR: THREE.Vector3[] = [];
    const stringerPtsL: THREE.Vector3[] = [];
    const stringerPtsR: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const pt = bwCurve.getPoint(u);
      const tang = bwCurve.getTangent(u);
      const normX = -tang.z;
      const normZ = tang.x;

      const slat = new THREE.BoxGeometry(3.2, 0.1, 0.48);
      slat.rotateY(Math.atan2(tang.x, tang.z));
      slat.translate(pt.x, pt.y, pt.z);
      bwParts.push(slat);

      const lx = pt.x + normX * 1.54;
      const lz = pt.z + normZ * 1.54;
      const rx = pt.x - normX * 1.54;
      const rz = pt.z - normZ * 1.54;
      if (i % 10 === 0) {
        for (const [px, pz] of [
          [lx, lz],
          [rx, rz],
        ]) {
          const post = new THREE.CylinderGeometry(0.062, 0.072, 1.5, 7);
          post.translate(px, pt.y + 0.36, pz);
          railParts.push(post);
        }
      }
      railPtsL.push(new THREE.Vector3(lx, pt.y + 0.98, lz));
      railPtsR.push(new THREE.Vector3(rx, pt.y + 0.98, rz));
      stringerPtsL.push(new THREE.Vector3(lx * 0.95 + pt.x * 0.05, pt.y - 0.06, lz * 0.95 + pt.z * 0.05));
      stringerPtsR.push(new THREE.Vector3(rx * 0.95 + pt.x * 0.05, pt.y - 0.06, rz * 0.95 + pt.z * 0.05));
    }
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsL), 140, 0.058, 7, false));
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsR), 140, 0.058, 7, false));
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPtsL), 140, 0.075, 6, false));
    railParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPtsR), 140, 0.075, 6, false));

    const boardwalkMesh = new THREE.Group();
    boardwalkMesh.name = 'BambooStreamBoardwalk';
    boardwalkMesh.add(new THREE.Mesh(mergeNormalizedParts(bwParts, true), boardwalkMat));
    boardwalkMesh.add(new THREE.Mesh(mergeNormalizedParts(railParts, true), railBambooMat));
    group.add(boardwalkMesh);

    // 3. Smooth Continuous 4-Step Crescent Turquoise Waterfalls & Frothy Plunge Curtains (Ref Image 4)
    this.waterfallMaterial = createWaterfallCascadeMaterial();
    const curtainGeos: THREE.BufferGeometry[] = [];
    const weirStoneParts: THREE.BufferGeometry[] = [];
    const bankBoulderParts: THREE.BufferGeometry[] = [];
    const splashFoamMat = new THREE.MeshBasicMaterial({
      color: '#e2f6f3',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const foamParts: THREE.BufferGeometry[] = [];
    const upperWaterParts: THREE.BufferGeometry[] = [];

    const arcSegs = 28;
    const weirHalfW = 11.6;
    for (let w = 0; w < stepZs.length; w++) {
      const wz = stepZs[w];
      const scx = -460 + Math.sin(wz * 0.015) * 28;
      const botY = WIND_CHIME_WATER_LEVEL + 0.04 + w * stepDropH;
      const topY = botY + stepDropH;
      const nextWz = w < stepZs.length - 1 ? stepZs[w + 1] : wz - 42;

      const poolPos: number[] = [];
      const poolUv: number[] = [];
      const poolIdx: number[] = [];
      const curtPos: number[] = [];
      const curtUv: number[] = [];
      const curtIdx: number[] = [];
      const stonePos: number[] = [];
      const stoneUv: number[] = [];
      const stoneIdx: number[] = [];
      const foamPos: number[] = [];
      const foamUv: number[] = [];
      const foamIdx: number[] = [];

      for (let s = 0; s <= arcSegs; s++) {
        const uNorm = s / arcSegs;
        const u = uNorm * 2 - 1;
        const px = scx + u * weirHalfW;
        const frontZ = wz + Math.cos(u * Math.PI * 0.5) * 3.8;
        const backZ = w < stepZs.length - 1 ? nextWz + Math.cos(u * Math.PI * 0.5) * 3.6 : nextWz;

        poolPos.push(px, topY, backZ, px, topY, frontZ);
        poolUv.push(uNorm, 0, uNorm, 1);

        // Smooth continuous curved travertine weir crest tucked cleanly behind the water sheet
        stonePos.push(px, topY - 0.01, frontZ - 0.42, px, botY - 0.02, frontZ + 0.08);
        stoneUv.push(uNorm * 6, 0, uNorm * 6, 1);

        // Continuous curved vertical foaming waterfall curtain pouring clearly over rock face
        curtPos.push(px, topY + 0.03, frontZ - 0.02, px, botY - 0.03, frontZ + 0.48);
        curtUv.push(uNorm, 1, uNorm, 0);

        // Continuous smooth frothy plunge mist ribbon along waterfall base
        foamPos.push(px, botY + 0.025, frontZ + 0.34, px, botY + 0.015, frontZ + 1.45);
        foamUv.push(uNorm, 0, uNorm, 1);

        if (s < arcSegs) {
          const b = s * 2;
          poolIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
          stoneIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
          curtIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
          foamIdx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
        }
      }

      // Mossy riverbank granite boulders anchoring both left & right weir abutments cleanly into the banks
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const bx = scx + side * (weirHalfW + 0.35 + k * 1.15);
          const bz = wz - 1.2 + k * 1.4;
          const by = Math.max(botY - 0.1, getWindChimeSanctuaryHeight(bx, bz));
          const rock = new THREE.SphereGeometry(0.95 + (k % 2) * 0.32, 10, 7);
          rock.scale(1.35, 0.72, 1.15);
          rock.rotateY(w * 0.9 + k * 1.2);
          rock.translate(bx, by + 0.15, bz);
          bankBoulderParts.push(rock);
        }
      }

      const buildRibbon = (pos: number[], uv: number[], idx: number[]) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        return geo;
      };
      upperWaterParts.push(buildRibbon(poolPos, poolUv, poolIdx));
      weirStoneParts.push(buildRibbon(stonePos, stoneUv, stoneIdx));
      curtainGeos.push(buildRibbon(curtPos, curtUv, curtIdx));
      foamParts.push(buildRibbon(foamPos, foamUv, foamIdx));
    }

    const mergedCurtainGeo = mergeNormalizedParts(curtainGeos, true);
    const waterfallInst = new THREE.InstancedMesh(mergedCurtainGeo, this.waterfallMaterial, 1);
    waterfallInst.name = 'TerracedWaterfalls';
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    waterfallInst.setMatrixAt(0, dummy.matrix);
    waterfallInst.instanceMatrix.needsUpdate = true;
    group.add(waterfallInst);

    group.add(new THREE.Mesh(mergeNormalizedParts(upperWaterParts, true), this.waterMaterial!));
    const stoneWeirMat = new THREE.MeshStandardMaterial({
      color: '#6b7060',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    group.add(new THREE.Mesh(mergeNormalizedParts(weirStoneParts, true), stoneWeirMat));
    if (bankBoulderParts.length) {
      group.add(new THREE.Mesh(mergeNormalizedParts(bankBoulderParts, true), stoneWeirMat));
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(foamParts, false), splashFoamMat));

    // 4. Multi-Petal Blooming Pink & White Lotus Flowers on Slender Dark Emerald-Green Stems + Golden Cores
    const padCount = 420;
    const padGeo = createNotchedLotusPadGeometry(0.95, 18);
    const padMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.lotusPad.map,
      bumpMap: tex.lotusPad.bumpMap,
      bumpScale: 0.02,
      roughness: 0.52,
    });
    const padInst = new THREE.InstancedMesh(padGeo, padMat, padCount);
    padInst.name = 'LotusStreamPads';

    const lotusFlowerPrototype = createForegroundLotusFlowerParts(0, 0, 0, 0.58, 1.45, 0.95, 0);
    const lotusStemGeo = mergeNormalizedParts(lotusFlowerPrototype.stemParts, true);
    const lotusBloomGeo = mergeNormalizedParts(lotusFlowerPrototype.petalParts, true);
    const lotusCoreGeo = mergeNormalizedParts(lotusFlowerPrototype.coreParts, true);

    const lotusStemMat = new THREE.MeshStandardMaterial({
      color: '#2c5e30',
      roughness: 0.72,
    });
    const lotusFlowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.lotusPetal,
      roughness: 0.36,
    });
    const lotusCoreMat = new THREE.MeshStandardMaterial({
      color: '#f2c23a',
      roughness: 0.65,
    });
    const lotusStemInst = new THREE.InstancedMesh(lotusStemGeo, lotusStemMat, padCount);
    lotusStemInst.name = 'LotusStreamStems';
    const lotusInst = new THREE.InstancedMesh(lotusBloomGeo, lotusFlowerMat, padCount);
    lotusInst.name = 'LotusStreamFlowers';
    const lotusCoreInst = new THREE.InstancedMesh(lotusCoreGeo, lotusCoreMat, padCount);
    lotusCoreInst.name = 'LotusStreamCores';

    const lotusPalette = [
      new THREE.Color('#ffdce9'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#f9b4cf'),
    ];
    let lPlaced = 0;
    let lGuard = 0;
    while (lPlaced < padCount && lGuard < 6000) {
      lGuard++;
      const isLeftFg = lPlaced < 95;
      const isRightFg = lPlaced >= 95 && lPlaced < 185;
      const isForegroundCluster = isLeftFg || isRightFg;
      const lz = isLeftFg
        ? cz + 17 + rand() * 7.5
        : isRightFg
          ? cz + 18 + rand() * 7.5
          : cz - 125 + rand() * 250;
      const scx = -460 + Math.sin(lz * 0.015) * 28;
      const bwX = getBoardwalkCenterX(lz);
      const lx = isLeftFg
        ? bwX - 2.65 - rand() * 9.5
        : isRightFg
          ? bwX + 2.75 + rand() * 8.5
          : scx + (rand() * 2 - 1) * 12.8;

      if (Math.abs(lx - bwX) < 2.65) continue;
      let nearWeir = false;
      for (const wz of stepZs) {
        if (Math.abs(lz - crescentZ(lx, wz)) < 2.45) {
          nearWeir = true;
          break;
        }
      }
      if (nearWeir) continue;

      const waterY = getStreamWaterY(lx, lz);
      dummy.position.set(lx, waterY + 0.025, lz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar((isForegroundCluster ? 1.05 : 0.85) + rand() * 0.55);
      dummy.updateMatrix();
      padInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusStemInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusCoreInst.setMatrixAt(lPlaced, dummy.matrix);
      lotusInst.setColorAt(lPlaced, lotusPalette[lPlaced % lotusPalette.length]);
      lPlaced++;
    }
    padInst.count = lPlaced;
    lotusStemInst.count = lPlaced;
    lotusInst.count = lPlaced;
    lotusCoreInst.count = lPlaced;
    padInst.matrixAutoUpdate = false;
    lotusStemInst.matrixAutoUpdate = false;
    lotusInst.matrixAutoUpdate = false;
    lotusCoreInst.matrixAutoUpdate = false;
    padInst.instanceMatrix.needsUpdate = true;
    lotusStemInst.instanceMatrix.needsUpdate = true;
    lotusInst.instanceMatrix.needsUpdate = true;
    lotusCoreInst.instanceMatrix.needsUpdate = true;
    if (lotusInst.instanceColor) lotusInst.instanceColor.needsUpdate = true;
    group.add(padInst, lotusStemInst, lotusInst, lotusCoreInst);

    // 5. Dark-Bamboo Tubular Wind Chimes along Grove Banks (clean open stream vista)
    // + Dedicated Hero Ref-3 Chime tucked deep on west hillside (-492.5, y, -34) with sunlit foliage bokeh
    const bambooChimeMatrices: THREE.Matrix4[] = [];
    const frameParts: THREE.BufferGeometry[] = [];
    const darkBambooPostMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.charredBamboo.map,
      bumpMap: tex.charredBamboo.bumpMap,
      roughnessMap: tex.charredBamboo.roughnessMap,
      roughness: 0.3,
    });
    for (let i = 0; i < 24; i++) {
      let bz = cz - 115 + i * 10.0;
      const side = i % 2 === 0 ? -19.5 : 19.5;
      // Keep Hero Bamboo Chime (-492.5, -34) silhouette free of background chime posts
      if (side < 0 && Math.abs(bz - (-34.0)) < 22.0) {
        bz -= 28.0;
      }
      const bx = -460 + Math.sin(bz * 0.015) * 28 + side;
      const groundAtBank = getWindChimeSanctuaryHeight(bx, bz);
      const hookH = groundAtBank + 3.4;
      const post = new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8);
      post.translate(bx, groundAtBank + 1.8, bz);
      frameParts.push(post);
      const arm = new THREE.CylinderGeometry(0.05, 0.055, 1.3, 7);
      arm.rotateZ(Math.PI / 2);
      arm.translate(bx + (side < 0 ? 0.55 : -0.55), hookH, bz);
      frameParts.push(arm);

      dummy.position.set(bx + (side < 0 ? 1.0 : -1.0), hookH - 0.25, bz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      bambooChimeMatrices.push(dummy.matrix.clone());
    }
    // Dedicated Hero Chime Arbor on west hillside (-492.5, y, -34) with bamboo node post & clear hanging cord
    const heroBx = -492.5;
    const heroBz = -34.0;
    const heroBy = getWindChimeSanctuaryHeight(heroBx, heroBz);
    const nodeSegs = 4;
    for (let ns = 0; ns < nodeSegs; ns++) {
      const segY = heroBy + (ns + 0.5) * (4.9 / nodeSegs);
      const seg = new THREE.CylinderGeometry(0.088, 0.095, 4.9 / nodeSegs - 0.03, 9);
      seg.translate(heroBx - 1.5, segY, heroBz);
      const ring = new THREE.TorusGeometry(0.098, 0.014, 6, 12);
      ring.rotateX(Math.PI / 2);
      ring.translate(heroBx - 1.5, heroBy + (ns + 1) * (4.9 / nodeSegs), heroBz);
      frameParts.push(seg, ring);
    }
    const hArm = new THREE.CylinderGeometry(0.048, 0.058, 2.2, 8);
    hArm.rotateZ(Math.PI / 2);
    hArm.translate(heroBx - 0.45, heroBy + 4.78, heroBz);
    const hCord = new THREE.CylinderGeometry(0.005, 0.005, 0.42, 6);
    hCord.translate(heroBx, heroBy + 4.56, heroBz);
    const hRing = new THREE.TorusGeometry(0.032, 0.006, 6, 12);
    hRing.translate(heroBx, heroBy + 4.35, heroBz);
    frameParts.push(hArm, hCord, hRing);
    dummy.position.set(heroBx, heroBy + 4.02, heroBz);
    dummy.rotation.set(0, 0.35, 0);
    dummy.scale.setScalar(1.1);
    dummy.updateMatrix();
    bambooChimeMatrices.push(dummy.matrix.clone());

    // Real grounded bamboo culms + sunlit golden-green bamboo foliage strictly BEHIND Hero Arbor on west hillside
    const heroFoliageGeo = createBotanicalCanopyCardClusterGeometry(1.75, 1.35, 0);
    const heroFoliageMat = new THREE.MeshStandardMaterial({
      color: '#dce872',
      emissive: '#3e4a14',
      emissiveIntensity: 0.22,
      map: tex.bambooLeafSpray,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    const heroFoliageInst = new THREE.InstancedMesh(heroFoliageGeo, heroFoliageMat, 18);
    const heroBgCulmInst = new THREE.InstancedMesh(culmGeo, culmMat, 9);
    for (let hc = 0; hc < 9; hc++) {
      const hx = heroBx - 4.5 + hc * 0.65;
      const hz = heroBz - 4.2 - (hc % 3) * 1.4;
      const hy = getWindChimeSanctuaryHeight(hx, hz);
      dummy.position.set(hx, hy - 0.1, hz);
      dummy.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.06);
      dummy.scale.set(0.65, 0.65, 0.65);
      dummy.updateMatrix();
      heroBgCulmInst.setMatrixAt(hc, dummy.matrix);
    }
    heroBgCulmInst.matrixAutoUpdate = false;
    heroBgCulmInst.instanceMatrix.needsUpdate = true;
    group.add(heroBgCulmInst);

    for (let hf = 0; hf < 18; hf++) {
      const hx = heroBx - 4.5 + (hf % 6) * 0.95 + (rand() - 0.5) * 0.4;
      const hz = heroBz - 4.0 - Math.floor(hf / 6) * 1.4 - rand() * 0.6;
      const hy = getWindChimeSanctuaryHeight(hx, hz) + 2.4 + (hf % 3) * 1.15;
      dummy.position.set(hx, hy, hz);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.45);
      dummy.updateMatrix();
      heroFoliageInst.setMatrixAt(hf, dummy.matrix);
    }
    heroFoliageInst.matrixAutoUpdate = false;
    heroFoliageInst.instanceMatrix.needsUpdate = true;
    group.add(heroFoliageInst);

    group.add(new THREE.Mesh(mergeNormalizedParts(frameParts, true), darkBambooPostMat));

    const bambooChimeGeo = this.createBambooTubularChimeGeometry();
    const bambooChimeMat = new THREE.MeshStandardMaterial({
      color: '#a87d56',
      map: tex.charredBamboo.map,
      bumpMap: tex.charredBamboo.bumpMap,
      bumpScale: 0.03,
      roughnessMap: tex.charredBamboo.roughnessMap,
      roughness: 0.4,
      metalness: 0.08,
    });
    const bambooChimeInst = new THREE.InstancedMesh(
      bambooChimeGeo,
      bambooChimeMat,
      bambooChimeMatrices.length,
    );
    bambooChimeInst.name = 'BambooTubularWindChimes';
    for (let i = 0; i < bambooChimeMatrices.length; i++) {
      bambooChimeInst.setMatrixAt(i, bambooChimeMatrices[i]);
    }
    bambooChimeInst.instanceMatrix.needsUpdate = true;
    group.add(bambooChimeInst);
    this.registerChimeSway(bambooChimeInst, bambooChimeMatrices, 0.09, 3.3, cx, cz);

    // 6. Gliding White Doves above Bamboo Canopy (Ref Image 4)
    const doveBody = new THREE.BoxGeometry(0.18, 0.12, 0.55);
    const wingL = new THREE.PlaneGeometry(0.95, 0.34);
    wingL.rotateX(-Math.PI / 2);
    wingL.translate(-0.52, 0.02, 0);
    const wingR = new THREE.PlaneGeometry(0.95, 0.34);
    wingR.rotateX(-Math.PI / 2);
    wingR.translate(0.52, 0.02, 0);
    const doveGeo = mergeNormalizedParts([doveBody, wingL, wingR]);
    this.doveMaterial = createWhiteDoveMaterial();

    const doveCount = 24;
    const doveInst = new THREE.InstancedMesh(doveGeo, this.doveMaterial, doveCount);
    doveInst.name = 'BambooWhiteDoves';
    doveInst.frustumCulled = false;
    for (let i = 0; i < doveCount; i++) {
      dummy.position.set(cx + (rand() - 0.5) * 140, 22 + rand() * 14, cz + (rand() - 0.5) * 180);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(1.25 + rand() * 0.45);
      dummy.updateMatrix();
      doveInst.setMatrixAt(i, dummy.matrix);
    }
    doveInst.instanceMatrix.needsUpdate = true;
    group.add(doveInst);

    this.scene.add(group);
  }

export function buildGrandSerenityParkDistrict(this: WindChimeSanctuaryScene, stonePbr: PbrTextureSet, roofPbr: PbrTextureSet, barkPbr: PbrTextureSet, timberPbr: PbrTextureSet): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'GrandSerenityParkDistrict';
    const rand = mulberry32(9900460);
    const cx = 0;
    const cz = 460;
    const baseY = getWindChimeSanctuaryHeight(cx, cz);
    const dummy = new THREE.Object3D();

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#d4cec2',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.85,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      roughnessMap: tex.bronzePagoda.roughnessMap,
      metalness: 0.84,
      roughness: 0.24,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#323c4e',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughness: 0.64,
    });
    const barkMat = new THREE.MeshStandardMaterial({
      color: '#5a3d2f',
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      roughness: 0.9,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#784c32',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.74,
    });

    // Concentric Amphitheater Promenade Rings sized for 100K crowds
    for (const ringR of [48, 92, 136]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(ringR - 3.2, ringR, 64), stoneMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, baseY + 0.06, cz);
      group.add(ring);
    }

    // Botanical Shade Trees (Alpha-cutout Leaf Cards + Bark Trunks - ZERO dodecahedrons!)
    const treeCount = 360;
    const tTrunk = new THREE.CylinderGeometry(0.28, 0.52, 5.2, 8);
    tTrunk.translate(0, 2.6, 0);
    const tBranch = new THREE.CylinderGeometry(0.12, 0.22, 3.0, 6);
    tBranch.rotateZ(0.55);
    tBranch.translate(-0.9, 4.9, 0);
    const trunkGeo = mergeNormalizedParts([tTrunk, tBranch], true);
    const crownGeo = createBotanicalCanopyCardClusterGeometry(6.8, 4.4, 6.4);
    const crownMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: this.botanicalLeafTex,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
    trunkInst.name = 'ParkShadeTrunks';
    const treeInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    treeInst.name = 'ParkShadeTrees';

    const parkPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#e3f4d8'),
      new THREE.Color('#cde6c2'),
    ];
    let tPlaced = 0;
    for (let i = 0; i < 2400 && tPlaced < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const rad = 110 + rand() * 195;
      const tx = cx + Math.cos(a) * rad;
      const tz = cz + Math.sin(a) * rad;
      if (Math.hypot(tx, tz - 535) < 38) continue;
      if (Math.hypot(tx - 84, tz - 166) < 38 || Math.hypot(tx + 97, tz - 191) < 38) continue;
      if (Math.abs(tx) < 12.5) continue;
      if (
        Math.abs(Math.hypot(tx, tz + 20) - 280) < 10 ||
        Math.abs(Math.hypot(tx, tz) - 635) < 10
      ) {
        continue;
      }
      const canalInfo = getWindChimeCanalInfo(tx, tz);
      if (canalInfo.canalMask > 0.01 || canalInfo.bankMask > 0.45) continue;
      const ty = getWindChimeSanctuaryHeight(tx, tz);
      if (ty < WIND_CHIME_WATER_LEVEL + 0.45) continue;
      dummy.position.set(tx, ty - 0.1, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.88 + rand() * 0.65);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(tPlaced, dummy.matrix);
      treeInst.setMatrixAt(tPlaced, dummy.matrix);
      treeInst.setColorAt(tPlaced, parkPalette[tPlaced % parkPalette.length]);
      tPlaced++;
    }
    trunkInst.count = tPlaced;
    treeInst.count = tPlaced;
    trunkInst.instanceMatrix.needsUpdate = true;
    treeInst.instanceMatrix.needsUpdate = true;
    if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, treeInst);

    // Sculpted Solid Curved-Roof Wind Chime Gazebos Ring (12 Monumental Gazebos)
    const gPillarL = new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8);
    gPillarL.translate(-2.4, 2.2, 0);
    const gPillarR = new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8);
    gPillarR.translate(2.4, 2.2, 0);
    const gTop = this.createSolidPagodaRoofGeometry(6.8, 2.8, 1.8, 0.6, 1.35, 0.3, 0.18, 4, 4);
    gTop.translate(0, 4.35, 0);
    const gazeboGeo = mergeNormalizedParts([gPillarL, gPillarR, gTop], true);
    const gazeboInst = new THREE.InstancedMesh(gazeboGeo, woodMat, 12);
    gazeboInst.name = 'ParkChimeGazebos';

    const parkChimeMatrices: THREE.Matrix4[] = [];
    for (let g = 0; g < 12; g++) {
      const a = (g / 12) * Math.PI * 2;
      const gx = cx + Math.cos(a) * 72;
      const gz = cz + Math.sin(a) * 72;
      const gy = getWindChimeSanctuaryHeight(gx, gz);
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      gazeboInst.setMatrixAt(g, dummy.matrix);

      for (let c = -1; c <= 1; c++) {
        const localX = c * 1.4;
        dummy.position.set(gx + localX * Math.cos(-a), gy + 3.85, gz - localX * Math.sin(-a));
        dummy.rotation.set(0, -a, 0);
        dummy.scale.setScalar(1.5);
        dummy.updateMatrix();
        parkChimeMatrices.push(dummy.matrix.clone());
      }
    }
    gazeboInst.instanceMatrix.needsUpdate = true;
    group.add(gazeboInst);

    const parkChimeInst = new THREE.InstancedMesh(
      this.createBronzePagodaChimeGeometry(),
      brassMat,
      parkChimeMatrices.length,
    );
    parkChimeInst.name = 'ParkPavilionWindChimes';
    for (let i = 0; i < parkChimeMatrices.length; i++) parkChimeInst.setMatrixAt(i, parkChimeMatrices[i]);
    parkChimeInst.instanceMatrix.needsUpdate = true;
    group.add(parkChimeInst);
    this.registerChimeSway(parkChimeInst, parkChimeMatrices, 0.08, 4.7, cx, cz);

    // Park Timber/Stone Benches
    const benchSeat = new THREE.BoxGeometry(2.6, 0.2, 0.72);
    benchSeat.translate(0, 0.52, 0);
    const benchBack = new THREE.BoxGeometry(2.6, 0.48, 0.14);
    benchBack.rotateX(-0.18);
    benchBack.translate(0, 0.85, -0.34);
    const benchInst = new THREE.InstancedMesh(
      mergeNormalizedParts([benchSeat, benchBack], true),
      stoneMat,
      24,
    );
    benchInst.name = 'ParkBenches';
    for (let b = 0; b < 24; b++) {
      const a = (b / 24) * Math.PI * 2;
      const bx = cx + Math.cos(a) * 52;
      const bz = cz + Math.sin(a) * 52;
      const by = getWindChimeSanctuaryHeight(bx, bz);
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchInst.setMatrixAt(b, dummy.matrix);
    }
    benchInst.instanceMatrix.needsUpdate = true;
    group.add(benchInst);

    // Wildflowers rendered via crossed floral petal sprites rather than bare octahedrons
    const flowerGeo = createBotanicalCanopyCardClusterGeometry(0.65, 0.45, 0.25);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, 650);
    flowerInst.name = 'ParkWildflowers';
    const flowerPalette = [
      new THREE.Color('#fde047'),
      new THREE.Color('#fbcfe8'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#c4b5fd'),
    ];
    let fPlaced = 0;
    for (let f = 0; f < 1400 && fPlaced < 650; f++) {
      const a = rand() * Math.PI * 2;
      const rad = 22 + Math.sqrt(rand()) * 175;
      const fx = cx + Math.cos(a) * rad;
      const fz = cz + Math.sin(a) * rad;
      const canalInfo = getWindChimeCanalInfo(fx, fz);
      if (canalInfo.canalMask > 0.01) continue;
      const fy = getWindChimeSanctuaryHeight(fx, fz);
      if (fy < WIND_CHIME_WATER_LEVEL + 0.15) continue;
      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.65);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(fPlaced, dummy.matrix);
      flowerInst.setColorAt(fPlaced, flowerPalette[fPlaced % flowerPalette.length]);
      fPlaced++;
    }
    flowerInst.count = fPlaced;
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    group.add(flowerInst);

    this.scene.add(group);
  }

export function setAtmosphereMood(this: WindChimeSanctuaryScene, mood: WindChimeAtmosphereMood): void {
    this.atmosphereMood = mood;
    const moodValue = this.getMoodValue(mood);
    const duskAmount = mood === 'sunset' ? 1.0 : 0.0;
    const nightAmount = mood === 'night' ? 1.0 : 0.0;
    this.atmosphereState.timeOfDay = mood === 'day' ? 13.0 : mood === 'night' ? 22.0 : 17.5;

    if (mood === 'sunset') {
      this.sunDirection.copy(WIND_CHIME_DEFAULT_SUN_DIR);
    } else if (mood === 'day') {
      this.sunDirection.set(-0.32, 0.72, -0.62).normalize();
    } else {
      this.sunDirection.set(0.28, 0.55, -0.78).normalize();
    }

    if (this.directionalLight) {
      this.directionalLight.position.copy(this.sunDirection).multiplyScalar(220);
      this.directionalLight.target.position.set(0, 0, -6);
      this.directionalLight.target.updateMatrixWorld();
      if (mood === 'sunset') {
        this.directionalLight.color.set('#ffd28e');
        this.directionalLight.intensity = 2.75;
      } else if (mood === 'day') {
        this.directionalLight.color.set('#fff6e2');
        this.directionalLight.intensity = 2.15;
      } else {
        this.directionalLight.color.set('#8ab4f8');
        this.directionalLight.intensity = 0.52;
      }
    }

    if (this.ambientLight) {
      if (mood === 'sunset') {
        this.ambientLight.color.set('#ffd8be');
        this.ambientLight.intensity = 0.30;
      } else if (mood === 'day') {
        this.ambientLight.color.set('#f4f8ff');
        this.ambientLight.intensity = 0.58;
      } else {
        this.ambientLight.color.set('#28365c');
        this.ambientLight.intensity = 0.24;
      }
    }

    if (this.hemiLight) {
      if (mood === 'sunset') {
        this.hemiLight.color.set('#ffc9a8');
        this.hemiLight.groundColor.set('#344233');
        this.hemiLight.intensity = 0.48;
      } else if (mood === 'day') {
        this.hemiLight.color.set('#cce8ff');
        this.hemiLight.groundColor.set('#4b6b45');
        this.hemiLight.intensity = 0.68;
      } else {
        this.hemiLight.color.set('#2a3b68');
        this.hemiLight.groundColor.set('#141c24');
        this.hemiLight.intensity = 0.34;
      }
    }

    if (this.frontBounceLight) {
      if (mood === 'sunset') {
        this.frontBounceLight.color.set('#ffcfab');
        this.frontBounceLight.intensity = 0.36;
      } else if (mood === 'day') {
        this.frontBounceLight.color.set('#fff5e0');
        this.frontBounceLight.intensity = 0.55;
      } else {
        this.frontBounceLight.color.set('#ffb870');
        this.frontBounceLight.intensity = 0.22;
      }
    }

    const fogColor = new THREE.Color(
      mood === 'sunset' ? '#e0aca0' : mood === 'day' ? '#d4ebf9' : '#0f162c',
    );
    const baseDensity = mood === 'sunset' ? 0.00038 : mood === 'day' ? 0.00028 : 0.00062;
    const weather = this.atmosphereState.weather;
    const fogDensity =
      weather === 'mist' ? Math.max(baseDensity, 0.0013) : weather === 'rain' ? Math.max(baseDensity, 0.00095) : baseDensity;

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogColor);
      this.scene.fog.density = fogDensity;
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(fogColor);
    }

    const syncUniforms = (mat: THREE.ShaderMaterial | null) => {
      if (!mat) return;
      if (mat.uniforms.uMood) mat.uniforms.uMood.value = moodValue;
      if (mat.uniforms.uSunDir) mat.uniforms.uSunDir.value.copy(this.sunDirection);
      if (mat.uniforms.uSunDirection) mat.uniforms.uSunDirection.value.copy(this.sunDirection);
      if (mat.uniforms.uNightAmount) mat.uniforms.uNightAmount.value = nightAmount;
      if (mat.uniforms.uDuskAmount) mat.uniforms.uDuskAmount.value = duskAmount;
      if (mat.uniforms.uFogColor) mat.uniforms.uFogColor.value.copy(fogColor);
      if (mat.uniforms.uFogDensity) mat.uniforms.uFogDensity.value = fogDensity;
    };

    syncUniforms(this.skyMaterial);
    syncUniforms(this.horizonMountainMaterial);
    syncUniforms(this.chimeShimmerMaterial);
    syncUniforms(this.terrainMaterial);
    if (this.pondLanternReflMat) {
      this.pondLanternReflMat.opacity = mood === 'night' ? 0.42 : mood === 'sunset' ? 0.30 : 0.08;
    }
    syncUniforms(this.waterMaterial);
    syncUniforms(this.sakuraPetalMaterial);
    syncUniforms(this.doveMaterial);
    syncUniforms(this.waterfallMaterial);

    // Lantern point lights & emissive stone/paper lanterns glow warmly at sunset and brightly at night
    const lanternLightIntensity = mood === 'night' ? 3.8 : mood === 'sunset' ? 1.4 : 0.0;
    for (const pl of this.nightPointLights) {
      pl.intensity = lanternLightIntensity;
    }
    const emissiveStrength = mood === 'night' ? 2.2 : mood === 'sunset' ? 1.15 : 0.35;
    for (const mat of this.heroEmissiveLanternMaterials) {
      mat.emissiveIntensity = emissiveStrength;
    }
    if (this.heroUplightGroup) {
      this.heroUplightGroup.visible = mood === 'night';
    }

    if (this.canopyFieldGroup) {
      updateWindChimeCanopyFx(this.canopyFieldGroup, this.lastElapsedTime, moodValue);
    }
  }

export function playKoshiFurinNote(this: WindChimeSanctuaryScene, pan = 0): number {
    // Japanese Hirajoshi / Koshi pentatonic chime frequencies (Hz)
    const scale = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];
    const freq = scale[this.chimeNoteIndex % scale.length];
    this.chimeNoteIndex++;

    try {
      if (typeof window === 'undefined') return freq;
      const sharedCtx = (window as unknown as { __audioContext?: AudioContext | null }).__audioContext ?? null;
      if (!this.webAudioCtx || (this.webAudioCtx.state as string) === 'closed') {
        if (sharedCtx && (sharedCtx.state as string) !== 'closed') {
          this.webAudioCtx = sharedCtx;
          this.ownsWebAudioCtx = false;
        } else {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!AudioCtx) return freq;
          this.webAudioCtx = new AudioCtx();
          this.ownsWebAudioCtx = true;
        }
      }
      const ctxState = this.webAudioCtx.state as string;
      if (ctxState === 'suspended' || ctxState === 'interrupted') {
        void this.webAudioCtx.resume().catch(() => {});
      }
      const ctx = this.webAudioCtx;
      const now = ctx.currentTime;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.756, now); // glassy furin bell overtone
      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.045, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

      let outputNode: AudioNode = gain;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        outputNode.connect(ctx.destination);
      }

      osc1.connect(gain);
      osc2.connect(overtoneGain);
      overtoneGain.connect(gain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 2.7);
      osc2.stop(now + 1.2);
    } catch {
      // Headless / WebAudio restricted environment
    }
    return freq;
  }
