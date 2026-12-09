import * as THREE from 'three';
import { buildTsukubaiWithShishiOdoshi } from './sakuraIslandAndStele';
import type {
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
  WindChimeHeroLandmarksResult,
} from '../windChimeBuilderTypes';
import {
  createForegroundLotusFlowerParts,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createSculptedRockGeometry,
} from '../../vietnam/vietnamGeometryHelpers';
import {
  KoiSwimPivot,
  HeroMaterials,
  createInscribedSteleTexture,
  createNaturalMossyGraniteTexture,
  createMossyEarthTexture,
  applyBacklitSubsurface,
  createHeroMaterials,
  createTaperedBarkTubeGeometry,
  appendToroLanternParts,
  appendCarvedGranitePillarParts
} from './helpers';



export /**
 * Builds Landmark (5): Pond Life & Edge Naturalism around Central Koi Pond (0, -18) —
 * 24 animated swimming Koi fish (Kohaku, Yamabuki, Sumi), 85 Lotus pads + 38 Pink Lotus flowers,
 * 64 irregular mossy shoreline boulders, 140 reeds/irises, and a 4.5m cascading rocky waterfall!
 */
function buildCentralPondLifeAndWaterfall(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  koiSwimPivots: KoiSwimPivot[],
  shishiPivots: THREE.Object3D[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CentralPondLifeAndNaturalism';
  const rand = ctx.createRng(ctx.seed + 5518);
  const pondX = 0;
  const pondZ = -24;

  // 1. 24 Sculpted Animated Swimming Koi Fish (Kohaku white-red, Yamabuki gold, Sumi black)
  const koiGroup = new THREE.Group();
  koiGroup.name = 'CentralPondKoiFish';

  // Streamlined LatheGeometry Koi torso
  const koiBodyProfile = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.075, -0.22),
    new THREE.Vector2(0.115, -0.05),
    new THREE.Vector2(0.105, 0.14),
    new THREE.Vector2(0.065, 0.30),
    new THREE.Vector2(0.025, 0.42),
  ];
  const koiTorsoGeo = new THREE.LatheGeometry(koiBodyProfile, 10);
  koiTorsoGeo.rotateX(Math.PI / 2); // nose toward -Z, tail toward +Z
  koiTorsoGeo.scale(0.85, 1.05, 1.0);

  const finL = new THREE.PlaneGeometry(0.16, 0.10);
  finL.rotateX(-Math.PI / 2);
  finL.rotateY(0.35);
  finL.translate(-0.11, -0.02, -0.06);
  const finR = new THREE.PlaneGeometry(0.16, 0.10);
  finR.rotateX(-Math.PI / 2);
  finR.rotateY(-0.35);
  finR.translate(0.11, -0.02, -0.06);
  const koiBodyGeo = ctx.mergeNormalizedParts([koiTorsoGeo, finL, finR], true);

  const tailGeo = new THREE.ConeGeometry(0.10, 0.22, 4);
  tailGeo.scale(0.28, 1.0, 1.0);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.translate(0, 0, 0.11);

  const koiMats = [
    new THREE.MeshStandardMaterial({ color: '#f8f6f2', emissive: '#e63a24', emissiveIntensity: 0.22, roughness: 0.28 }), // Kohaku
    new THREE.MeshStandardMaterial({ color: '#f6b830', emissive: '#8a4a06', emissiveIntensity: 0.24, metalness: 0.25, roughness: 0.24 }), // Yamabuki Gold
    new THREE.MeshStandardMaterial({ color: '#26262a', emissive: '#6e2214', emissiveIntensity: 0.14, roughness: 0.32 }), // Sumi/Showa
  ];
  const kohakuSpotMat = new THREE.MeshStandardMaterial({ color: '#e2321e', roughness: 0.3 });

  for (let k = 0; k < 24; k++) {
    const orbitPivot = new THREE.Group();
    orbitPivot.name = `KoiSwimPivot_${k + 1}`;
    const centerOffX = (rand() - 0.5) * 4.5;
    const centerOffZ = (rand() - 0.5) * 4.5;
    const baseY = ctx.waterLevel - 0.12 - (k % 3) * 0.04;
    orbitPivot.position.set(pondX + centerOffX, baseY, pondZ + centerOffZ);

    const radius = 16.5 + (k % 6) * 2.5 + rand() * 1.2;
    const scale = 1.05 + (k % 4) * 0.18;
    const fishMat = koiMats[k % 3];

    const fishHolder = new THREE.Group();
    fishHolder.position.set(radius, 0, 0);
    fishHolder.scale.setScalar(scale);

    const bodyMesh = new THREE.Mesh(koiBodyGeo, fishMat);
    fishHolder.add(bodyMesh);
    if (k % 3 === 0) {
      // Distinctive crimson dorsal saddle on Kohaku koi
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), kohakuSpotMat);
      spot.scale.set(0.9, 0.45, 1.6);
      spot.position.set(0, 0.07, -0.05);
      fishHolder.add(spot);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, 0.40);
    tailPivot.add(new THREE.Mesh(tailGeo, fishMat));
    fishHolder.add(tailPivot);

    orbitPivot.add(fishHolder);
    const dir = k % 2 === 0 ? 1 : -1;
    if (dir < 0) fishHolder.rotation.y = Math.PI;
    koiGroup.add(orbitPivot);

    koiSwimPivots.push({
      pivot: orbitPivot,
      tailPivot,
      speed: dir * (0.11 + (k % 5) * 0.025),
      phase: (k / 24) * Math.PI * 2,
      baseY,
    });
  }
  group.add(koiGroup);

  // 2. Central Pond Lotus Pads & Blooming Pink Lotus Flowers
  const padCount = 85;
  const flowerCount = 38;
  const padGeo = createNotchedLotusPadGeometry(0.82, 16);
  const padMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.lotusPad.map,
    bumpMap: ctx.texPack.lotusPad.bumpMap,
    bumpScale: 0.02,
    roughness: 0.52,
  });
  const lotusProto = createForegroundLotusFlowerParts(0, 0, 0, 0.52, 1.25, 0.85, 0);
  const stemGeo = ctx.mergeNormalizedParts(lotusProto.stemParts, true);
  const bloomGeo = ctx.mergeNormalizedParts(lotusProto.petalParts, true);
  const coreGeo = ctx.mergeNormalizedParts(lotusProto.coreParts, true);

  const padInst = new THREE.InstancedMesh(padGeo, padMat, padCount);
  padInst.name = 'CentralPondLotusPads';
  const stemInst = new THREE.InstancedMesh(stemGeo, mats.reedGreen, flowerCount);
  const bloomInst = new THREE.InstancedMesh(
    bloomGeo,
    new THREE.MeshStandardMaterial({ color: '#ffd6e6', map: ctx.texPack.lotusPetal, roughness: 0.36 }),
    flowerCount,
  );
  bloomInst.name = 'CentralPondLotusFlowers';
  const coreInst = new THREE.InstancedMesh(coreGeo, mats.goldAccent, flowerCount);

  const dummy = new THREE.Object3D();
  const clusterAngles = [0.45, 1.15, 2.15, 2.95, 3.85, 4.95, 5.75];
  let fIdx = 0;
  for (let i = 0; i < padCount; i++) {
    const baseA = clusterAngles[i % clusterAngles.length];
    const a = baseA + (rand() - 0.5) * 0.42;
    const rad = 17.5 + rand() * 15.5;
    const lx = pondX + Math.cos(a) * rad;
    const lz = pondZ + Math.sin(a) * rad;
    // Keep Taiko-bashi bridge lane clear
    if (Math.abs(lx) < 4.0 && lz > -14 && lz < 18) continue;
    dummy.position.set(lx, ctx.waterLevel + 0.03, lz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.55);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);
    if (fIdx < flowerCount && i % 2 === 0) {
      stemInst.setMatrixAt(fIdx, dummy.matrix);
      bloomInst.setMatrixAt(fIdx, dummy.matrix);
      coreInst.setMatrixAt(fIdx, dummy.matrix);
      fIdx++;
    }
  }
  padInst.matrixAutoUpdate = false;
  stemInst.matrixAutoUpdate = false;
  bloomInst.matrixAutoUpdate = false;
  coreInst.matrixAutoUpdate = false;
  padInst.instanceMatrix.needsUpdate = true;
  stemInst.instanceMatrix.needsUpdate = true;
  bloomInst.instanceMatrix.needsUpdate = true;
  coreInst.instanceMatrix.needsUpdate = true;
  group.add(padInst, stemInst, bloomInst, coreInst);

  // 3. Asymmetric Shoreline Boulder Promontories, Reed/Iris Coves & Outer Shore Landscaping
  const shoreGroup = new THREE.Group();
  shoreGroup.name = 'CentralPondShorelineNaturalism';
  const shoreRocks: THREE.BufferGeometry[] = [];

  // 8 asymmetric boulder outcrops around pond rim (varying heights & clusters, leaving open mossy/reed coves!)
  const promontoryAngles = [0.58, 1.08, 2.02, 2.58, 3.38, 4.02, 4.92, 5.72];
  for (let p = 0; p < promontoryAngles.length; p++) {
    const baseA = promontoryAngles[p];
    const clusterCount = 4 + (p % 3) * 2;
    for (let k = 0; k < clusterCount; k++) {
      const a = baseA + (rand() - 0.5) * 0.24;
      const r = 34.4 + rand() * 4.4;
      const bx = pondX + Math.cos(a) * r;
      const bz = pondZ + Math.sin(a) * r;
      if (Math.abs(bx) < 6.0 && bz > 4) continue;
      if (bx > 36 && bz > -14 && bz < 4) continue; // Leave room for right-shore viewing deck
      const isHero = k === 0;
      const rock = createSculptedRockGeometry(
        910 + p * 71 + k * 19,
        isHero ? 1.85 + rand() * 0.95 : 0.75 + rand() * 0.85,
        isHero ? 0.95 + rand() * 0.65 : 0.42 + rand() * 0.48,
        isHero ? 1.65 + rand() * 0.85 : 0.70 + rand() * 0.80,
        2,
      );
      rock.rotateY(rand() * Math.PI * 2);
      rock.translate(bx, ctx.waterLevel + (isHero ? 0.34 : 0.16), bz);
      shoreRocks.push(rock);
    }
  }

  // Additional scattered outer left & right shore boulder outcrops (r = 41..64m, filling bare shore terrain!)
  for (let ob = 0; ob < 36; ob++) {
    const a = (ob / 36) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const r = 42.5 + rand() * 21.0;
    const bx = pondX + Math.cos(a) * r;
    const bz = pondZ + Math.sin(a) * r;
    if (Math.abs(bx) < 12.0) continue; // Keep N/S ceremonial avenues clear
    if (Math.hypot(bx - 48, bz - 22) < 12.0) continue; // Keep East Pavilion clear
    const by = ctx.getHeight(bx, bz);
    if (by < ctx.waterLevel + 0.15) continue;
    const rock = createSculptedRockGeometry(
      1950 + ob * 29,
      1.10 + rand() * 1.35,
      0.55 + rand() * 0.65,
      0.95 + rand() * 1.25,
      2,
    );
    rock.rotateY(rand() * Math.PI * 2);
    rock.translate(bx, by + 0.08, bz);
    shoreRocks.push(rock);
  }
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(shoreRocks, true), mats.mossyStone));

  // Reeds & Purple Japanese Irises nestled in natural coves between rock promontories
  const reedBladeParts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 5; r++) {
    const blade = new THREE.ConeGeometry(0.035, 1.35 + (r % 2) * 0.35, 4);
    blade.rotateZ((r - 2) * 0.14);
    blade.rotateY(r * 1.2);
    blade.translate((r - 2) * 0.08, 0.65, (r % 2 - 0.5) * 0.08);
    reedBladeParts.push(blade);
  }
  const reedGeo = ctx.mergeNormalizedParts(reedBladeParts, true);
  const irisGeo = new THREE.ConeGeometry(0.095, 0.20, 5);
  irisGeo.translate(0, 1.15, 0);

  const coveAngles = [0.32, 0.84, 1.80, 2.32, 2.94, 3.68, 4.46, 5.34, 6.02];
  const reedCount = 190;
  const reedInst = new THREE.InstancedMesh(reedGeo, mats.reedGreen, reedCount);
  reedInst.name = 'CentralPondReeds';
  const irisInst = new THREE.InstancedMesh(irisGeo, mats.irisPurple, 85);
  irisInst.name = 'CentralPondIrises';

  let irisIdx = 0;
  for (let i = 0; i < reedCount; i++) {
    const baseA = coveAngles[i % coveAngles.length];
    const a = baseA + (rand() - 0.5) * 0.28;
    const r = 33.4 + rand() * 4.5;
    const rx = pondX + Math.cos(a) * r;
    const rz = pondZ + Math.sin(a) * r;
    if (Math.abs(rx) < 5.5 && rz > 4) continue;
    dummy.position.set(rx, ctx.waterLevel + 0.05, rz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + rand() * 0.65);
    dummy.updateMatrix();
    reedInst.setMatrixAt(i, dummy.matrix);
    if (irisIdx < 85 && i % 2 === 0) {
      irisInst.setMatrixAt(irisIdx++, dummy.matrix);
    }
  }
  reedInst.matrixAutoUpdate = false;
  irisInst.matrixAutoUpdate = false;
  reedInst.instanceMatrix.needsUpdate = true;
  irisInst.instanceMatrix.needsUpdate = true;
  shoreGroup.add(reedInst, irisInst);

  // Outer Left & Right Pond Shore Botanical Fill + NW/SW/NE/SE Pocket Feathering (eliminates sharp plaza-to-grass border!)
  const shoreLeafGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.1, 1.1, 0.45);
  const shoreBloomGeo = ctx.createBotanicalCanopyCardClusterGeometry(1.85, 0.98, 0.56);
  const shoreFernGeo = ctx.createBotanicalCanopyCardClusterGeometry(1.75, 0.78, 0.28);
  const shoreLeafMat = new THREE.MeshStandardMaterial({
    color: '#3f7634',
    map: ctx.botanicalLeafTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const shoreAzaleaMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.sakuraBlossomSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });
  const shoreFernMat = new THREE.MeshStandardMaterial({
    color: '#528e42',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.80,
  });

  const shoreShrubCount = 240;
  const shoreFernCount = 320;
  const shoreShrubLeafInst = new THREE.InstancedMesh(shoreLeafGeo, shoreLeafMat, shoreShrubCount);
  shoreShrubLeafInst.name = 'OuterPondShoreShrubLeaves';
  const shoreShrubBloomInst = new THREE.InstancedMesh(shoreBloomGeo, shoreAzaleaMat, shoreShrubCount);
  shoreShrubBloomInst.name = 'OuterPondShoreAzaleas';
  const shoreFernInst = new THREE.InstancedMesh(shoreFernGeo, shoreFernMat, shoreFernCount);
  shoreFernInst.name = 'OuterPondShoreFerns';

  const shoreAzaleaColors = [
    new THREE.Color('#f48eb8'),
    new THREE.Color('#ffd6e6'),
    new THREE.Color('#d85a8e'),
    new THREE.Color('#c8b4f4'),
    new THREE.Color('#fff4f8'),
  ];

  let ssPlaced = 0;
  for (let i = 0; i < 640 && ssPlaced < shoreShrubCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = i < 420 ? 40.5 + rand() * 38.0 : 56.0 + rand() * 26.0;
    const sx = pondX + Math.cos(a) * rad;
    const sz = pondZ + Math.sin(a) * rad;
    if (Math.abs(sx) < 13.5) continue;
    if (Math.abs(sz + 40) < 10.5 && Math.abs(sx) > 52) continue;
    if (Math.hypot(sx - 56, sz - 16) < 12.5) continue;
    if (Math.hypot(sx + 25.5, sz - 15.5) < 6.5) continue;
    if (Math.hypot(sx + 46, sz + 14) < 5.5 || Math.hypot(sx - 42, sz + 6) < 6.5) continue;
    const sy = ctx.getHeight(sx, sz);
    if (sy < ctx.waterLevel + 0.25) continue;
    dummy.position.set(sx, sy - 0.06, sz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.72);
    dummy.updateMatrix();
    shoreShrubLeafInst.setMatrixAt(ssPlaced, dummy.matrix);
    shoreShrubBloomInst.setMatrixAt(ssPlaced, dummy.matrix);
    shoreShrubBloomInst.setColorAt(ssPlaced, shoreAzaleaColors[ssPlaced % shoreAzaleaColors.length]);
    ssPlaced++;
  }
  shoreShrubLeafInst.count = ssPlaced;
  shoreShrubBloomInst.count = ssPlaced;

  let sfPlaced = 0;
  for (let i = 0; i < 720 && sfPlaced < shoreFernCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = i < 480 ? 37.5 + rand() * 44.0 : 54.0 + rand() * 28.0;
    const fx = pondX + Math.cos(a) * rad;
    const fz = pondZ + Math.sin(a) * rad;
    if (Math.abs(fx) < 12.5) continue;
    if (Math.abs(fz + 40) < 9.5 && Math.abs(fx) > 52) continue;
    if (Math.hypot(fx - 56, fz - 16) < 11.5) continue;
    if (Math.hypot(fx + 25.5, fz - 15.5) < 6.0) continue;
    const fy = ctx.getHeight(fx, fz);
    if (fy < ctx.waterLevel + 0.12) continue;
    dummy.position.set(fx, fy - 0.05, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.78);
    dummy.updateMatrix();
    shoreFernInst.setMatrixAt(sfPlaced++, dummy.matrix);
  }
  shoreFernInst.count = sfPlaced;
  for (const inst of [shoreShrubLeafInst, shoreShrubBloomInst, shoreFernInst]) {
    inst.matrixAutoUpdate = false;
    inst.instanceMatrix.needsUpdate = true;
  }
  if (shoreShrubBloomInst.instanceColor) shoreShrubBloomInst.instanceColor.needsUpdate = true;
  shoreGroup.add(shoreShrubLeafInst, shoreShrubBloomInst, shoreFernInst);

  // NW, SW, NE, SE Outer Pocket Feathering: mossy boulders, stepping stones & low stone planters (r = 56..82m)
  const pocketBoulderParts: THREE.BufferGeometry[] = [];
  const pocketPlanterStoneParts: THREE.BufferGeometry[] = [];
  const pocketDirs = [
    [-1, -1], // NW
    [1, -1],  // NE
    [-1, 1],  // SW
    [1, 1],   // SE
  ];
  for (let q = 0; q < pocketDirs.length; q++) {
    const [sx, sz] = pocketDirs[q];
    const baseAng = Math.atan2(sz, sx);
    // 2 stone planters + boulder outcrops + stepping stone trails per quadrant pocket
    for (let k = 0; k < 2; k++) {
      const ang = baseAng + (k === 0 ? -0.22 : 0.22);
      const rad = 58.0 + k * 11.5;
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      if (Math.hypot(px - 56, pz - 16) < 13.0) continue;
      const py = ctx.getHeight(px, pz);
      if (py < ctx.waterLevel + 0.3) continue;

      // Sculpted granite planter ring
      const planter = new THREE.CylinderGeometry(1.75, 1.95, 0.44, 10);
      planter.translate(px, py + 0.22, pz);
      pocketPlanterStoneParts.push(planter);

      // Cluster of 3 mossy boulders flanking planter
      for (let b = 0; b < 3; b++) {
        const ba = ang + (b - 1) * 0.14;
        const br = rad + (b - 1) * 3.2;
        const bx = Math.cos(ba) * br + (b - 1) * 2.1;
        const bz = Math.sin(ba) * br + (1 - b) * 1.8;
        const by = ctx.getHeight(bx, bz);
        if (by < ctx.waterLevel + 0.2) continue;
        const rock = createSculptedRockGeometry(3200 + q * 31 + k * 11 + b, 1.35 + b * 0.35, 0.65 + b * 0.18, 1.2 + b * 0.3, 2);
        rock.rotateY(b * 1.1 + q);
        rock.translate(bx, by + 0.08, bz);
        pocketBoulderParts.push(rock);
      }

      // Curved tobi-ishi stepping-stone trail feathering outward into the perimeter grove
      for (let st = 0; st < 7; st++) {
        const stR = 46.0 + st * 4.4;
        const stA = ang + Math.sin(st * 0.65) * 0.08;
        const stx = Math.cos(stA) * stR;
        const stz = Math.sin(stA) * stR;
        const sty = ctx.getHeight(stx, stz);
        if (sty < ctx.waterLevel + 0.25) continue;
        const slab = new THREE.CylinderGeometry(0.52 + (st % 2) * 0.14, 0.60 + (st % 2) * 0.14, 0.16, 7);
        slab.scale(1.2, 1.0, 0.85);
        slab.rotateY(st * 0.75 + q);
        slab.translate(stx, sty + 0.03, stz);
        pocketPlanterStoneParts.push(slab);
      }
    }
  }
  if (pocketBoulderParts.length > 0) {
    shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(pocketBoulderParts, true), mats.mossyStone));
  }
  if (pocketPlanterStoneParts.length > 0) {
    shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(pocketPlanterStoneParts, true), mats.granite));
  }

  // Outer Shore Accent Leaning Sakura & Momiji Maple Trees framing left & right banks in 04 & 05
  const outerTreeWood: THREE.BufferGeometry[] = [];
  const outerTreeCanopy: Array<{ x: number; y: number; z: number; scale: number; isMaple: boolean }> = [];
  const accentSpots: Array<[number, number, boolean]> = [
    [-49, -36, false],
    [-54, -8, true],
    [-47, 14, false],
    [-58, -22, false],
    [49, -34, false],
    [56, -16, true],
    [54, 4, false],
    [-38, -56, true],
    [36, -54, false],
    [-56, 28, true],
    [60, -32, false],
    [-32, 34, false],
  ];
  for (let i = 0; i < accentSpots.length; i++) {
    const [tx, tz, isMaple] = accentSpots[i];
    const ty = ctx.getHeight(tx, tz);
    if (ty < ctx.waterLevel + 0.2) continue;
    const leanX = tx > 0 ? -1.4 : 1.4;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, ty - 0.2, tz),
      new THREE.Vector3(tx + leanX * 0.4, ty + 2.2, tz + 0.2),
      new THREE.Vector3(tx + leanX, ty + 4.4, tz - 0.15),
    ]);
    outerTreeWood.push(createTaperedBarkTubeGeometry(tCurve, 8, 0.26, 0.10, 7));
    const limb = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx + leanX * 0.65, ty + 3.1, tz),
      new THREE.Vector3(tx + leanX * 1.4, ty + 4.8, tz + (i % 2 === 0 ? 1.2 : -1.2)),
    ]);
    outerTreeWood.push(createTaperedBarkTubeGeometry(limb, 5, 0.13, 0.05, 6));
    outerTreeCanopy.push({ x: tx + leanX, y: ty + 5.1, z: tz, scale: 1.55, isMaple });
    outerTreeCanopy.push({
      x: tx + leanX * 1.35,
      y: ty + 4.9,
      z: tz + (i % 2 === 0 ? 1.2 : -1.2),
      scale: 1.25,
      isMaple,
    });
  }
  if (outerTreeWood.length > 0) {
    const owGeo = ctx.mergeNormalizedParts(outerTreeWood, true);
    const owPos = owGeo.attributes.position;
    const owCol = new Float32Array(owPos.count * 3).fill(1.0);
    owGeo.setAttribute('color', new THREE.BufferAttribute(owCol, 3));
    shoreGroup.add(new THREE.Mesh(owGeo, mats.sakuraBark));
  }
  const sakuraAccents = outerTreeCanopy.filter((c) => !c.isMaple);
  if (sakuraAccents.length > 0) {
    const accGeo = ctx.createBotanicalCanopyCardClusterGeometry(4.2, 2.6, 0);
    const accInst = new THREE.InstancedMesh(accGeo, mats.sakuraBlossom, sakuraAccents.length);
    accInst.name = 'OuterPondShoreSakuraCanopies';
    sakuraAccents.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      accInst.setMatrixAt(idx, dummy.matrix);
      accInst.setColorAt(idx, new THREE.Color(idx % 2 === 0 ? '#ffd8e8' : '#fff2f6'));
    });
    accInst.matrixAutoUpdate = false;
    accInst.instanceMatrix.needsUpdate = true;
    if (accInst.instanceColor) accInst.instanceColor.needsUpdate = true;
    shoreGroup.add(accInst);
  }
  const mapleAccents = outerTreeCanopy.filter((c) => c.isMaple);
  if (mapleAccents.length > 0) {
    const mapGeo = ctx.createBotanicalCanopyCardClusterGeometry(4.4, 2.5, 0);
    const mapMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: ctx.botanicalLeafTex,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.74,
    });
    const mapInst = new THREE.InstancedMesh(mapGeo, mapMat, mapleAccents.length);
    mapInst.name = 'OuterPondShoreMapleCanopies';
    mapleAccents.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, idx * 1.4, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      mapInst.setMatrixAt(idx, dummy.matrix);
      mapInst.setColorAt(idx, new THREE.Color(idx % 2 === 0 ? '#c84226' : '#e07a2c'));
    });
    mapInst.matrixAutoUpdate = false;
    mapInst.instanceMatrix.needsUpdate = true;
    if (mapInst.instanceColor) mapInst.instanceColor.needsUpdate = true;
    shoreGroup.add(mapInst);
  }

  // Left Pond Shore Vignette: Sheltered Tsukubai Stone Basin + Cedar Bench + Stone Tōrō Lantern
  const leftTsukubaiX = -45.5;
  const leftTsukubaiZ = -13.5;
  const leftTsukubaiY = ctx.getHeight(leftTsukubaiX, leftTsukubaiZ);
  shoreGroup.add(
    buildTsukubaiWithShishiOdoshi(ctx, mats, leftTsukubaiX, leftTsukubaiY, leftTsukubaiZ, 0.9, shishiPivots),
  );
  const leftBenchParts: THREE.BufferGeometry[] = [];
  const lbx = -46.8;
  const lbz = -8.5;
  const lby = ctx.getHeight(lbx, lbz);
  const lbTop = new THREE.BoxGeometry(2.4, 0.12, 0.78);
  lbTop.rotateY(1.35);
  lbTop.translate(lbx, lby + 0.50, lbz);
  leftBenchParts.push(lbTop);
  for (const sOff of [-0.75, 0.75]) {
    const leg = new THREE.BoxGeometry(0.14, 0.48, 0.64);
    leg.translate(sOff, 0.24, 0);
    leg.rotateY(1.35);
    leg.translate(lbx, lby, lbz);
    leftBenchParts.push(leg);
  }
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(leftBenchParts, true), mats.cedarWood));

  // Right Pond Shore Vignette: Waterside Cedar Viewing Deck (Kawa-doko) + Stepping-Stone Curve to Torii Promenade
  const deckX = 41.2;
  const deckZ = -6.0;
  const deckY = ctx.waterLevel + 0.95;
  const deckWoodParts: THREE.BufferGeometry[] = [];
  const deckStoneParts: THREE.BufferGeometry[] = [];
  const deckBambooParts: THREE.BufferGeometry[] = [];
  const deckGlows: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const deckBasaltParts: THREE.BufferGeometry[] = [];

  for (let p = 0; p < 10; p++) {
    const plank = new THREE.BoxGeometry(5.8, 0.14, 0.82);
    plank.translate(deckX, deckY, deckZ - 4.0 + p * 0.92);
    deckWoodParts.push(plank);
  }
  for (const px of [deckX - 2.4, deckX + 2.4]) {
    for (const pz of [deckZ - 3.8, deckZ + 4.0]) {
      const pile = new THREE.CylinderGeometry(0.15, 0.19, 2.2, 8);
      pile.translate(px, deckY - 1.1, pz);
      deckStoneParts.push(pile);
    }
  }
  // Low rustic bamboo rail along back/sides leaving pond edge & stepping stones open
  const railSide = new THREE.CylinderGeometry(0.05, 0.05, 8.6, 7);
  railSide.rotateX(Math.PI / 2);
  railSide.translate(deckX - 2.7, deckY + 0.78, deckZ + 0.15);
  deckBambooParts.push(railSide);
  for (const rz of [deckZ - 4.0, deckZ, deckZ + 4.2]) {
    const post = new THREE.CylinderGeometry(0.06, 0.07, 0.92, 7);
    post.translate(deckX - 2.7, deckY + 0.42, rz);
    deckBambooParts.push(post);
  }
  // Curved granite stepping-stone path (Tobi-ishi) from viewing deck toward East Torii promenade
  for (let s = 0; s < 12; s++) {
    const t = s / 11;
    const sx = 45.2 + t * 24.0 + Math.sin(t * Math.PI) * 3.2;
    const sz = -6.0 - t * 26.0;
    const sy = ctx.getHeight(sx, sz);
    const slab = new THREE.CylinderGeometry(0.54 + (s % 2) * 0.12, 0.62 + (s % 2) * 0.12, 0.18, 7);
    slab.scale(1.15, 1.0, 0.88);
    slab.rotateY(s * 0.7);
    slab.translate(sx, sy + 0.03, sz);
    deckStoneParts.push(slab);
  }
  // Outer shore stone Tōrō lanterns flanking left & right pond shore vignettes
  for (const [lx, lz] of [
    [-44.5, -17.5],
    [-43.0, 5.5],
    [43.8, -13.5],
    [44.5, 4.5],
  ] as Array<[number, number]>) {
    appendToroLanternParts(deckStoneParts, deckBasaltParts, deckGlows, lx, ctx.getHeight(lx, lz), lz, 0.94);
  }
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckWoodParts, true), mats.cedarWood));
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckStoneParts, true), mats.granite));
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckBambooParts, true), mats.bambooCulm));
  if (deckBasaltParts.length) {
    shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckBasaltParts, true), mats.darkBasalt));
  }
  for (const g of deckGlows) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(g.sx, g.sy, g.sz), mats.lanternGlow);
    glow.position.set(g.x, g.y, g.z);
    shoreGroup.add(glow);
  }
  group.add(shoreGroup);

  // 4. Cascading Rocky Waterfall with Whitewater Plunge on the NW Pond Bank (-29, -50)
  const wf = new THREE.Group();
  wf.name = 'CentralPondWaterfall';
  wf.position.set(-29.0, ctx.waterLevel, -50.0);
  wf.rotation.y = Math.PI * 0.28;

  const wfRockParts: THREE.BufferGeometry[] = [];
  const cliffCoords: Array<[number, number, number, number, number, number]> = [
    [0, 2.2, -2.6, 3.6, 2.8, 2.4],
    [-2.8, 1.8, -1.2, 2.4, 2.2, 2.2],
    [2.8, 1.9, -1.1, 2.5, 2.3, 2.1],
    [-1.8, 0.9, 0.8, 1.8, 1.2, 1.6],
    [1.9, 0.95, 0.9, 1.9, 1.25, 1.6],
    [0, 1.15, -0.8, 2.4, 1.15, 1.5],
  ];
  cliffCoords.forEach(([rx, ry, rz, sx, sy, sz], idx) => {
    const rock = createSculptedRockGeometry(1400 + idx * 37, sx, sy, sz, 2);
    rock.translate(rx, ry, rz);
    wfRockParts.push(rock);
  });
  wf.add(new THREE.Mesh(ctx.mergeNormalizedParts(wfRockParts, true), mats.mossyStone));

  // Stepped glistening whitewater cascades & frothy plunge pool
  const cascadeUpper = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), mats.waterfallFoam);
  cascadeUpper.position.set(0, 2.65, -0.95);
  cascadeUpper.rotation.x = -0.34;
  const cascadeLower = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), mats.waterfallFoam);
  cascadeLower.position.set(0, 1.0, 0.55);
  cascadeLower.rotation.x = -0.32;
  const plungeFoam = new THREE.Mesh(new THREE.CircleGeometry(2.6, 18), mats.waterfallFoam);
  plungeFoam.rotation.x = -Math.PI / 2;
  plungeFoam.position.set(0, 0.06, 2.1);
  wf.add(cascadeUpper, cascadeLower, plungeFoam);
  group.add(wf);

  return group;
}
