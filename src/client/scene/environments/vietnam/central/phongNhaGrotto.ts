import * as THREE from 'three';
import { applyVietnamPhotoTexture } from '../../../textures/vietnamPhotoPbrTextures';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from '../hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from '../mySonTayNguyenBuilder';
import {
  VietnamBuilderContext,
  clamp01,
  mulberry32,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createSteppedCorbelArchWallGeometry,
  createGableRoofGeometry,
  createBoatSaddleRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createChamTowerGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createSculptedDeityParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createChamReliefTympanumParts,
  createUAZ469JeepParts,
  createNhaMoFolkStatueParts,
  createUmbrellaPineParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createArtDecoReliefParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import {
  addBox,
  addCyl,
  addCone,
  addBatteredBox,
  createHeartGeometry,
  createHexCurvedRoofGeometry,
  createNhaRongGableWallsGeometry,
  colorizeForMerge,
  createVariableTubeGeometry,
  createShrubCardCluster,
  createNhaRongRoofSplitGeometries
} from './helpers';



export /**
 * 5. Phong Nha - Kẻ Bàng (275, -255): Monumental 38m wide x 24m tall vaulted subterranean
 *    river cavern portal spanning the emerald water inlet (x in [255..295]), hung with 4-9m
 *    limestone stalactites, riverbank stalagmites, timber sightseeing dock (275, -225) & moored boat.
 */
function buildPhongNhaGrotto(ctx: VietnamBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PhongNhaGrottoComplex';

  const cx = 292;
  const cz = -268;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 24.0 }, { x: 292, z: -236, r: 10.0 });

  const cliffParts: THREE.BufferGeometry[] = [];
  const calciteParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(55193);

  // 1. Fractured Pale-Grey-and-Ochre Vertical Limestone Cliff with Asymmetrical Low Slanted Cave Mouth hugging Son River!
  //    Cave mouth spans x in [-13.5 .. +12.5] relative to cx, left ceiling ~11.8m sloping down to ~6.2m on right!
  const cliffShape = new THREE.Shape();
  cliffShape.moveTo(-29.0, -3.0);
  cliffShape.lineTo(29.0, -3.0);
  cliffShape.lineTo(28.0, 26.0);
  cliffShape.lineTo(18.0, 36.5);
  cliffShape.lineTo(6.0, 41.0);
  cliffShape.lineTo(-9.0, 39.5);
  cliffShape.lineTo(-22.0, 34.0);
  cliffShape.lineTo(-28.5, 22.0);
  cliffShape.closePath();

  // FIX PN-01: Authentic Động Phong Nha cave mouth (ref 23): low near water on the LEFT (~2.2m) sloping diagonally UP to ~11.8m on the RIGHT!
  const mouthHole = new THREE.Path();
  mouthHole.moveTo(-13.6, -2.5);
  mouthHole.lineTo(-13.4, 2.2);
  mouthHole.quadraticCurveTo(-8.8, 5.4, -1.5, 8.6);
  mouthHole.quadraticCurveTo(5.8, 11.8, 11.4, 11.6);
  mouthHole.quadraticCurveTo(13.2, 8.8, 12.8, -2.5);
  mouthHole.closePath();
  cliffShape.holes.push(mouthHole);

  const mainCliffGeo = new THREE.ExtrudeGeometry(cliffShape, {
    depth: 10.5,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.35,
    bevelSegments: 2,
    curveSegments: 14
  });
  mainCliffGeo.translate(cx, 0, cz + 3.5);
  cliffParts.push(colorizeForMerge(mainCliffGeo, '#9e9c94'));

  // Natural weathered & vertically fissured limestone karst cliff face across portal facade
  const slabPalette = ['#e6e4dc', '#f2efe6', '#d4d2c9', '#ece9df', '#dedcd2'];
  for (let k = 0; k < 16; k++) {
    const sx = cx - 26.0 + k * 3.45 + (rand() - 0.5) * 1.1;
    const isOverMouth = sx > cx - 13.5 && sx < cx + 13.0;
    const mouthArcY = isOverMouth
      ? THREE.MathUtils.lerp(5.5, 13.2, clamp01((sx - (cx - 13.5)) / 26.5))
      : -1.5;
    const baseY = isOverMouth ? mouthArcY + 2.2 + (rand() - 0.3) * 1.8 : -1.5;
    const slabH = isOverMouth ? 16.5 + rand() * 10.5 : 24.0 + rand() * 13.0;
    const slabW = 3.6 + rand() * 2.1;
    const slabD = 3.2 + rand() * 1.8;
    const slab = createSculptedRockGeometry(8200 + k, slabW, slabH, slabD, 2);
    slab.rotateY((rand() - 0.5) * 0.42);
    slab.translate(sx, baseY + slabH * 0.5, cz + 13.2 + (rand() - 0.5) * 1.5);
    cliffParts.push(colorizeForMerge(slab, slabPalette[k % slabPalette.length]));
  }

  // Deep enclosed slanted limestone cavern tunnel walls & sculpted arched rock ceiling ribs (replaces flat triangular roof slab!)
  const tunnelSpan = 52.0;
  const tunnelMidZ = cz - 21.0;
  const leftWall = new THREE.BoxGeometry(8.0, 22.0, tunnelSpan);
  leftWall.translate(cx - 18.2, 8.0, tunnelMidZ);
  cliffParts.push(colorizeForMerge(leftWall, '#2a2b29'));

  const rightWall = new THREE.BoxGeometry(8.0, 20.0, tunnelSpan);
  rightWall.translate(cx + 17.8, 7.0, tunnelMidZ);
  cliffParts.push(colorizeForMerge(rightWall, '#292a28'));

  // Outer sealing ceiling slab + organic sculpted overhanging interior ceiling rock ribs (zero flat diagonal ceiling!)
  const caveRoof = new THREE.BoxGeometry(34.0, 5.5, tunnelSpan);
  caveRoof.rotateZ(0.16);
  caveRoof.translate(cx, 13.4, tunnelMidZ);
  cliffParts.push(colorizeForMerge(caveRoof, '#242523'));

  for (let rib = 0; rib < 9; rib++) {
    const rz = cz + 11.5 - rib * 5.8;
    for (let seg = -2; seg <= 2; seg++) {
      const rx = cx + seg * 5.4 + (rand() - 0.5) * 1.1;
      const archY = THREE.MathUtils.lerp(4.6, 12.2, clamp01((rx - (cx - 13.5)) / 26.5));
      const ribRock = createSculptedRockGeometry(8310 + rib * 13 + seg * 5, 4.4, 2.4 + rand() * 1.1, 4.6, 2);
      ribRock.rotateZ(0.18 + (rand() - 0.5) * 0.14);
      ribRock.translate(rx, archY + 1.35, rz);
      cliffParts.push(colorizeForMerge(ribRock, rib === 0 ? '#787770' : '#1d1f1e'));
    }
  }

  // Flanking pale-grey striated limestone cliffs hugging Sông Son riverbanks (hiding bare terrain slope on left/right!)
  for (const bankSide of [-1, 1]) {
    for (let bk = 0; bk < 5; bk++) {
      const bankCliff = createSculptedRockGeometry(8260 + bk * 7 + (bankSide > 0 ? 10 : 0), 8.2, 22.0 - bk * 2.2, 10.5, 2);
      bankCliff.translate(cx + bankSide * (18.5 + bk * 1.4), 9.0 - bk * 0.8, cz + 14.0 + bk * 7.5);
      cliffParts.push(colorizeForMerge(bankCliff, slabPalette[(bk + 1) % slabPalette.length]));
    }
  }

  // Lush Tropical Jungle Foliage & Overhanging Branches Framing Left/Right Waterline Banks & Cliff Crevices (1:1 real Phong Nha photo!)
  const vineParts: THREE.BufferGeometry[] = [];
  const appendPnFoliageCluster = (fx: number, fy: number, fz: number, rad: number, count: number, seedBase: number) => {
    for (let lc = 0; lc < count; lc++) {
      const ang = (lc / count) * Math.PI * 2 + seedBase * 0.7;
      const cardW = rad * (0.85 + (lc % 3) * 0.25);
      const cardH = rad * (0.78 + (lc % 2) * 0.24);
      const lCard = new THREE.PlaneGeometry(cardW, cardH);
      lCard.rotateX((lc % 2 === 0 ? 1 : -1) * (0.32 + (lc % 3) * 0.16));
      lCard.rotateZ(((lc % 5) - 2) * 0.18);
      lCard.rotateY(ang);
      lCard.translate(
        fx + Math.cos(ang) * rad * 0.28,
        fy + ((lc % 3) - 1) * rad * 0.22,
        fz + Math.sin(ang) * rad * 0.28
      );
      vineParts.push(lCard);
    }
  };
  // 1) Dense bright-green overhanging tree canopy sitting IN FRONT OF the LEFT waterline cliff & bank (framing left 22% of cave mouth!)
  const leftBankCanopies: Array<[number, number, number, number]> = [
    [cx - 11.8, 1.8, cz + 20.5, 3.6],
    [cx - 13.5, 4.4, cz + 23.2, 4.2],
    [cx - 11.2, 5.2, cz + 18.2, 3.2],
    [cx - 14.8, 7.6, cz + 25.8, 4.4],
    [cx - 12.6, 10.2, cz + 19.5, 3.6],
    [cx - 9.8, 8.2, cz + 16.6, 2.9],
    [cx - 13.8, 2.6, cz + 28.5, 4.2],
    [cx - 15.6, 5.6, cz + 31.8, 4.5]
  ];
  leftBankCanopies.forEach(([lx, ly, lz, lr], idx) => {
    addCyl(woodParts, 0.14, 0.26, 3.6, 5, lx - 0.9, ly - 1.3, lz - 0.3, 0.25, 0, -0.42);
    appendPnFoliageCluster(lx, ly, lz, lr * 1.15, 9, 100 + idx * 13);
  });
  // 2) Dense lush overhanging jungle foliage sitting IN FRONT OF the RIGHT rocky bank & cave shoulder
  const rightBankCanopies: Array<[number, number, number, number]> = [
    [cx + 10.8, 2.0, cz + 19.8, 3.4],
    [cx + 12.6, 4.8, cz + 22.4, 4.0],
    [cx + 10.6, 8.0, cz + 17.8, 3.2],
    [cx + 14.0, 9.2, cz + 24.0, 4.2],
    [cx + 12.0, 12.6, cz + 18.8, 3.5],
    [cx + 13.8, 3.2, cz + 27.2, 4.0],
    [cx + 15.2, 6.2, cz + 30.8, 4.4]
  ];
  rightBankCanopies.forEach(([rx, ry, rz, rr], idx) => {
    addCyl(woodParts, 0.14, 0.26, 3.6, 5, rx + 0.9, ry - 1.3, rz - 0.3, 0.25, 0, 0.42);
    appendPnFoliageCluster(rx, ry, rz, rr * 1.15, 9, 200 + idx * 17);
  });
  // Round 63 + Round 104 1:1 Real-Photo Upgrade (ref 23_dong_phong_nha.jpg): Seal the upper-right cave arch rock junction,
  // sculpt multi-tiered organic calcite drapery stalactites along the diagonal cave mouth lintel,
  // and dress the dark right interior cavern wall with fluted limestone flowstone columns!
  const archSealRock = createSculptedRockGeometry(3891, 3.2, 3.4, 2.8, 2);
  archSealRock.rotateZ(-0.28);
  archSealRock.translate(cx + 9.2, 11.4, cz + 14.8);
  cliffParts.push(colorizeForMerge(archSealRock, '#7d7b74'));
  for (let kf = 0; kf < 11; kf++) {
    const t = kf / 10;
    const fx = cx - 7.4 + t * 15.8;
    const fy = 4.8 + t * 6.0;
    const fz = cz + 12.2 - Math.sin(t * Math.PI) * 2.2;
    // Multi-tiered organic calcite stalactite drapery clusters (fluted upper root collar + tapered mineral shaft + side drip)
    const fangH = 1.45 + (kf % 3) * 0.56;
    const rootCollar = new THREE.CylinderGeometry(0.42 + (kf % 2) * 0.14, 0.24 + (kf % 2) * 0.08, fangH * 0.42, 6);
    rootCollar.translate(fx, fy - fangH * 0.16, fz);
    cliffParts.push(colorizeForMerge(rootCollar, kf % 2 === 0 ? '#786d5e' : '#5f5950'));
    const fang = new THREE.ConeGeometry(0.24 + (kf % 2) * 0.10, fangH, 6);
    fang.rotateX(Math.PI);
    fang.rotateZ((kf % 2 === 0 ? 1 : -1) * 0.05);
    fang.translate(fx, fy - fangH * 0.50, fz);
    cliffParts.push(colorizeForMerge(fang, kf % 3 === 0 ? '#9c8a70' : kf % 2 === 0 ? '#7e7363' : '#615b52'));
    if (kf % 2 === 0) {
      const sideDrip = new THREE.ConeGeometry(0.15, fangH * 0.72, 5);
      sideDrip.rotateX(Math.PI);
      sideDrip.translate(fx + 0.36, fy - fangH * 0.34, fz - 0.35);
      cliffParts.push(colorizeForMerge(sideDrip, '#736858'));
    }
  }
  // Round 104: Sculpted fluted calcite flowstone columns & karst wall ribs dressing the dark right interior cavern wall
  for (let fc = 0; fc < 6; fc++) {
    const fz = cz + 7.5 - fc * 5.2;
    const fx = cx + 12.6 + (fc % 2) * 1.1;
    const colH = 9.2 - fc * 0.35;
    const flowCol = new THREE.CylinderGeometry(0.62 + (fc % 2) * 0.22, 1.18 + (fc % 3) * 0.24, colH, 6);
    flowCol.scale(0.85, 1.0, 1.35);
    flowCol.translate(fx, colH * 0.5 - 0.4, fz);
    cliffParts.push(colorizeForMerge(flowCol, fc % 2 === 0 ? '#5c5346' : '#4a453e'));
    const capitalRock = createSculptedRockGeometry(9600 + fc * 17, 1.65, 2.2, 1.85, 2);
    capitalRock.translate(fx - 0.5, colH - 0.8, fz);
    cliffParts.push(colorizeForMerge(capitalRock, '#6f6454'));
  }
  // Round 104: Trailing tropical lianas & cascading karst brow ferns softening the diagonal cave mouth arch lip
  for (let vl = 0; vl < 9; vl++) {
    const vt = vl / 8;
    const vx = cx - 7.8 + vt * 16.4;
    const vy = 5.4 + vt * 6.0;
    const vz = cz + 14.4 - Math.sin(vt * Math.PI) * 1.4;
    appendPnFoliageCluster(vx, vy, vz, 1.35 + (vl % 3) * 0.32, 4, 620 + vl * 19);
    if (vl % 2 === 0) {
      appendPnFoliageCluster(vx + 0.2, vy - 0.95, vz - 0.15, 0.95, 3, 720 + vl * 13);
    }
  }
  // Round 81: Sunlit rocky limestone shoreline boulder shelf hugging right portal bank at water level (1:1 ref 23_dong_phong_nha.jpg)
  for (const [rx, ry, rz, sx, sy, sz, seed, hex] of [
    [cx + 10.6, 0.35, cz + 16.2, 2.8, 1.35, 2.4, 8811, '#857b68'],
    [cx + 12.8, 0.65, cz + 18.8, 3.2, 1.75, 2.8, 8812, '#787265'],
    [cx + 14.5, 0.95, cz + 21.8, 3.5, 2.05, 3.0, 8813, '#6c685e'],
    [cx - 10.8, 0.28, cz + 17.5, 2.4, 1.15, 2.2, 8814, '#7a7364']
  ] as const) {
    const shoreRock = createSculptedRockGeometry(seed, sx, sy, sz, 2);
    shoreRock.translate(rx, ry, rz);
    cliffParts.push(colorizeForMerge(shoreRock, hex));
  }
  // Round 80: Lush hanging karst ferns & jungle vine curtains draping the bare upper-center cave arch brow
  for (let br = 0; br < 10; br++) {
    const bt = br / 9;
    const bx = cx - 8.6 + bt * 17.6;
    const by = 10.6 + bt * 3.4 + (br % 2) * 1.8;
    const bz = cz + 15.8 - Math.sin(bt * Math.PI) * 0.6;
    appendPnFoliageCluster(bx, by, bz, 2.25 + (br % 3) * 0.55, 5, 420 + br * 13);
  }
  // 3) Clinging cliff-crevice shrubs & crown jungle crest projecting clearly in front of the upper Phong Nha limestone cliff
  for (let v = 0; v < 26; v++) {
    const vx = cx - 22.0 + v * 1.80 + (rand() - 0.5) * 0.7;
    const isCenter = Math.abs(vx - cx) < 12.5;
    const vy = isCenter ? 14.5 + (v % 4) * 3.4 : 12.5 + (v % 3) * 4.0;
    const vz = cz + 16.4 + (isCenter ? 0.4 : 2.8);
    appendPnFoliageCluster(vx, vy, vz, 2.6 + (v % 3) * 0.75, 5, 300 + v * 11);
  }
  const vineMat = new THREE.MeshStandardMaterial({
    color: '#529c2e',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.40,
    roughness: 0.80,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(vineMat);
  group.add(new THREE.Mesh(mergeNormalized(vineParts), vineMat));

  // Deep recessed cavern back closure at cz - 46 + UNCLIPPED Hang Bi Ký sandy beach & wooden boardwalk
  const backWall = createSculptedRockGeometry(3900, 22.0, 16.0, 8.0, 2);
  backWall.translate(cx, 5.0, cz - 47.0);
  cliffParts.push(colorizeForMerge(backWall, '#5a5955'));
  addBox(voidParts, 32.0, 16.0, 1.5, cx, 5.0, cz - 44.0);

  // FIX Hang Bi Ký boardwalk (previously extended to cx-17, clipping 6.7m into left wall!):
  // Now cleanly seated INSIDE open left cavern chamber (x in [cx-11.2 .. cx-5.8], clear of left wall at cx-14.2!)
  const bwX = cx - 8.5;
  const bwZ = cz - 24.0;
  const bwW = 5.4;
  const bwL = 14.5;
  addBox(woodParts, bwW, 0.30, bwL, bwX, 0.85, bwZ);
  for (let pz = -6.2; pz <= 6.2; pz += 3.1) {
    for (const px of [-2.3, 2.3]) {
      addCyl(woodParts, 0.11, 0.14, 2.2, 6, bwX + px, -0.25, bwZ + pz);
    }
  }
  woodParts.push(
    ...createPiercedBalustradeParts(bwX + 2.55, bwZ - 6.8, bwX + 2.55, bwZ + 6.8, 1.0, 0.88, 'bamboo_x')
  );

  // 2. Sculpted Deep-Cavern Limestone Stalactites & Wall-Anchored Bank Formations (ZERO orange cones in open river water!)
  for (let i = 0; i < 18; i++) {
    const sx = cx - 10.5 + rand() * 20.5;
    const sz = cz - 8.0 - rand() * 32.0; // Deep inside shadowed grotto vault, never cluttering entrance portal
    const ceilY = THREE.MathUtils.lerp(5.8, 12.4, clamp01((sx - (cx - 13.5)) / 26.5));
    const dropLen = 1.6 + rand() * 2.6;
    const r = 0.36 + rand() * 0.38;
    const stal = createSculptedRockGeometry(8360 + i * 19, r, dropLen * 0.65, r * 0.9, 2);
    stal.scale(1.0, -1.0, 1.0);
    stal.translate(sx, ceilY - dropLen * 0.25, sz);
    calciteParts.push(stal);
  }
  // Bank-hugging interior travertine formations seated strictly on rocky cavern ledges deep inside (sz < cz - 14)
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sx = cx + side * (11.6 + rand() * 1.6);
    const sz = cz - 15.0 - rand() * 24.0;
    if (side < 0 && sz < cz - 15.5 && sz > cz - 32.5) continue;
    const riseH = 2.2 + rand() * 3.2;
    const baseRock = createSculptedRockGeometry(8440 + i * 23, 1.8, 1.2, 1.9, 2);
    baseRock.translate(sx + side * 0.4, 0.35, sz);
    cliffParts.push(colorizeForMerge(baseRock, '#282927'));
    const spire = createSculptedRockGeometry(8400 + i * 17, 0.48 + rand() * 0.36, riseH, 0.44 + rand() * 0.36, 2);
    spire.translate(sx, 0.85 + riseH * 0.38, sz);
    calciteParts.push(spire);
  }

  // 3. Weathered timber sightseeing dock tucked cleanly onto far east bank (dockX = 320.5) leaving open river cliff hero vista!
  const dockX = 320.5;
  const dockZ = -236.0;
  addBox(woodParts, 10.5, 0.28, 4.2, dockX, 0.72, dockZ);
  addBox(woodParts, 3.6, 0.28, 8.5, dockX - 3.4, 0.72, dockZ + 5.8);
  for (let px = -4.5; px <= 4.5; px += 2.25) {
    for (const pzOff of [-1.8, 1.8]) {
      addCyl(woodParts, 0.14, 0.18, 3.6, 8, dockX + px, -0.8, dockZ + pzOff);
    }
  }
  const pnSign = createSignagePlaqueMesh(
    { text: 'ĐỘNG PHONG NHA', subText: 'KẺ BÀNG - QUẢNG BÌNH', width: 4.8, height: 0.95, style: 'market' },
    ctx
  );
  pnSign.position.set(dockX - 3.4, 2.85, dockZ + 5.8);
  group.add(pnSign);

  const coreParts: THREE.BufferGeometry[] = [];
  for (const lx of [dockX - 4.4, dockX, dockX + 4.4]) {
    addCyl(woodParts, 0.08, 0.1, 2.2, 6, lx, 1.85, dockZ - 1.8);
    const lOrb = createRibbedLanternShellGeometry(0.28, 0.62, 8, 6);
    lOrb.translate(lx, 3.05, dockZ - 1.8);
    lanternParts.push(lOrb);

    const cap = createLanternCapGeometry(0.28, 0.62);
    cap.translate(lx, 3.05, dockZ - 1.8);
    woodParts.push(cap);

    const core = createLanternCoreGeometry(0.28, 0.62);
    core.translate(lx, 3.05, dockZ - 1.8);
    coreParts.push(core);
  }

  // 3 Rebuilt Authentic Phong Nha Dragon-Painted Wooden Tour Boats:
  // slender double-ended upturned wooden hull, red-gold-teal dragon gunwale trim, open-sided blue canopy timber frame
  // revealing interior wooden benches, orange life-ring & long wooden rowing oars!
  const pnBoatParts: THREE.BufferGeometry[] = [];
  for (const [bx, bz, byaw] of [
    [cx - 3.5, cz + 23.0, 1.38],
    [cx + 6.5, cz + 14.5, 1.62],
    [cx + 1.2, cz - 14.0, 1.52]
  ]) {
    const pushBoatGeo = (g: THREE.BufferGeometry, hex: string): void => {
      g.rotateY(byaw);
      g.translate(bx, 0, bz);
      pnBoatParts.push(colorizeForMerge(g, hex));
    };

    // FIX PN-03: Authentic slender 10.2m × 1.85m open-hull Phong Nha dragon tour boats (removed closed 4-sided ConeGeometry prow blocks!)
    const floor = new THREE.BoxGeometry(8.6, 0.14, 1.65);
    floor.translate(0, 0.08, 0);
    pushBoatGeo(floor, '#6e4526');

    for (const sz of [-1, 1]) {
      const sidePlank = new THREE.BoxGeometry(8.8, 0.56, 0.11);
      sidePlank.rotateX(sz * -0.22);
      sidePlank.translate(0, 0.34, sz * 0.88);
      pushBoatGeo(sidePlank, '#1e5b96');

      // Colorful dragon-painted gunwale trim (crimson red + golden yellow stripe)
      const redTrim = new THREE.BoxGeometry(9.0, 0.12, 0.14);
      redTrim.translate(0, 0.62, sz * 0.94);
      pushBoatGeo(redTrim, '#d12c20');
      const goldTrim = new THREE.BoxGeometry(8.8, 0.08, 0.15);
      goldTrim.translate(0, 0.48, sz * 0.93);
      pushBoatGeo(goldTrim, '#f2c628');

      // Open U-profile upturned tapered bow (+X) & stern (-X) side planks (NO closed cone pyramid!)
      for (const sx of [-1, 1]) {
        const endSide = new THREE.BoxGeometry(1.65, 0.46, 0.10);
        endSide.rotateY(-sx * sz * 0.34);
        endSide.rotateZ(sx * 0.38);
        endSide.translate(sx * 4.95, 0.62, sz * 0.56);
        pushBoatGeo(endSide, '#1e5b96');
        const endGold = new THREE.BoxGeometry(1.65, 0.08, 0.12);
        endGold.rotateY(-sx * sz * 0.34);
        endGold.rotateZ(sx * 0.38);
        endGold.translate(sx * 4.95, 0.84, sz * 0.57);
        pushBoatGeo(endGold, '#f2c628');
      }
    }

    // Upturned open U-profile bow/stern floor ramps: dark weathered timber stern transom (-X, eliminating blocky red Lego slab!) + sculpted crimson-gold Dragon-Head Bow (+X)
    for (const sx of [-1, 1]) {
      const endFloor = new THREE.BoxGeometry(1.55, 0.12, 0.92);
      endFloor.rotateZ(sx * 0.40);
      endFloor.translate(sx * 4.85, 0.36, 0);
      pushBoatGeo(endFloor, '#5e3c22');
      if (sx > 0) {
        const prowTip = new THREE.BoxGeometry(0.16, 0.34, 0.46);
        prowTip.rotateZ(0.26);
        prowTip.translate(5.65, 0.96, 0);
        pushBoatGeo(prowTip, '#c42e22');
      } else {
        // Sloped weathered timber stern plank & carved gunwale cap matching real ref 23_dong_phong_nha.jpg
        const sternBoard = new THREE.BoxGeometry(0.12, 0.34, 0.96);
        sternBoard.rotateZ(-0.34);
        sternBoard.translate(-5.52, 0.72, 0);
        pushBoatGeo(sternBoard, '#4b311d');
      }
    }
    // Seated Phong Nha boatman & passengers with sculpted shoulders, dark hair & traditional conical nón lá hats (zero chess-pawn silhouettes!)
    for (const [px, pz, shirtHex, hasHat] of [
      [-3.35, -0.32, '#2d5c8a', true],
      [-2.15, 0.28, '#e8edf2', true],
      [0.85, -0.26, '#3b82c4', true]
    ] as const) {
      const torso = new THREE.CylinderGeometry(0.14, 0.18, 0.50, 6);
      torso.translate(px, 0.78, pz);
      pushBoatGeo(torso, shirtHex);
      const shoulders = new THREE.BoxGeometry(0.18, 0.14, 0.36);
      shoulders.translate(px, 0.96, pz);
      pushBoatGeo(shoulders, shirtHex);
      const head = new THREE.SphereGeometry(0.11, 6, 5);
      head.translate(px, 1.15, pz);
      pushBoatGeo(head, '#deb28c');
      const hair = new THREE.SphereGeometry(0.115, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
      hair.translate(px, 1.17, pz);
      pushBoatGeo(hair, '#1c1816');
      if (hasHat) {
        const hat = new THREE.ConeGeometry(0.28, 0.16, 10);
        hat.translate(px, 1.31, pz);
        pushBoatGeo(hat, '#e5d4a1');
      }
    }
    // Classic white-and-coral safety life-buoy ring propped beside stern cabin (1:1 ref 23_dong_phong_nha.jpg)
    const sternBuoy = new THREE.TorusGeometry(0.25, 0.072, 6, 10);
    sternBuoy.rotateY(Math.PI * 0.45);
    sternBuoy.translate(-2.45, 0.86, 0.62);
    pushBoatGeo(sternBuoy, '#f2eee6');
    // Carved upward-sweeping golden-crimson Dragon-Head ornament on the +X bow
    const dragNeck = new THREE.BoxGeometry(0.32, 0.68, 0.28);
    dragNeck.rotateZ(-0.24);
    dragNeck.translate(5.78, 1.32, 0);
    pushBoatGeo(dragNeck, '#d12c20');
    const dragSnout = new THREE.BoxGeometry(0.62, 0.28, 0.30);
    dragSnout.rotateZ(0.16);
    dragSnout.translate(6.02, 1.62, 0);
    pushBoatGeo(dragSnout, '#f2c628');
    const dragCrest = new THREE.ConeGeometry(0.14, 0.46, 4);
    dragCrest.rotateZ(0.55);
    dragCrest.translate(5.65, 1.78, 0);
    pushBoatGeo(dragCrest, '#f2c628');

    // 7 Interior transverse wooden passenger benches clearly visible through open-sided canopy!
    for (let b = -3; b <= 3; b++) {
      const bench = new THREE.BoxGeometry(0.36, 0.08, 1.62);
      bench.translate(b * 1.12, 0.44, 0);
      pushBoatGeo(bench, '#9c6838');
    }

    // Open-sided timber canopy frame (8 slender posts + 4 arched wooden canopy ribs + curved blue tarp roof spanning 6.4m)
    for (const px of [-3.0, -1.0, 1.0, 3.0]) {
      for (const pz of [-0.86, 0.86]) {
        const post = new THREE.CylinderGeometry(0.036, 0.040, 1.48, 5);
        post.translate(px, 1.32, pz);
        pushBoatGeo(post, '#5a3820');
      }
      const canopyRib = new THREE.TorusGeometry(0.96, 0.032, 4, 8, Math.PI * 0.72);
      canopyRib.rotateZ(Math.PI * 0.14);
      canopyRib.rotateY(Math.PI * 0.5);
      canopyRib.scale(1.0, 0.46, 1.08);
      canopyRib.translate(px, 1.78, 0);
      pushBoatGeo(canopyRib, '#5a3820');
    }
    // Properly oriented overhead arched blue sun-canopy tarp spanning symmetrically across all 4 wooden canopy ribs!
    const canopyRoof = new THREE.CylinderGeometry(0.98, 0.98, 6.3, 8, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    canopyRoof.rotateY(Math.PI * 0.5);
    canopyRoof.rotateZ(Math.PI * 0.5);
    canopyRoof.scale(1.0, 0.46, 1.08);
    canopyRoof.translate(0, 1.80, 0);
    pushBoatGeo(canopyRoof, '#2474bc');
    const canopyTrim = new THREE.BoxGeometry(6.32, 0.08, 0.05);
    canopyTrim.translate(0, 2.02, 0.89);
    pushBoatGeo(canopyTrim, '#e9eff6');
    const canopyTrimL = new THREE.BoxGeometry(6.32, 0.08, 0.05);
    canopyTrimL.translate(0, 2.02, -0.89);
    pushBoatGeo(canopyTrimL, '#e9eff6');

    // Bright orange safety life-ring hanging on starboard side + 2 long wooden rowing oars
    const lifeRing = new THREE.TorusGeometry(0.24, 0.065, 5, 8);
    lifeRing.translate(1.2, 1.35, 0.92);
    pushBoatGeo(lifeRing, '#f45d1e');
    for (const oz of [-0.96, 0.96]) {
      const oar = new THREE.CylinderGeometry(0.026, 0.032, 3.2, 5);
      oar.rotateZ(Math.PI * 0.46);
      oar.rotateY(oz > 0 ? 0.14 : -0.14);
      oar.translate(-2.4, 0.56, oz);
      pushBoatGeo(oar, '#b5824a');
    }
  }
  const pnBoatMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      normalMap: ctx.pbr.timber.normalMap,
      roughnessMap: ctx.pbr.timber.roughnessMap,
      roughness: 0.78,
      side: THREE.DoubleSide
    }) ??
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: ctx.pbr.timber.normalMap,
      roughnessMap: ctx.pbr.timber.roughnessMap,
      roughness: 0.78,
      side: THREE.DoubleSide
    });
  const cliffMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(4.4, 4.4),
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.9,
      metalness: 0.01,
      envMapIntensity: 0.12,
      vertexColors: true
    }),
    'karstLimestone',
    { repeatX: 4, repeatY: 4, bumpScale: 0.42 }
  );
  cliffMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPnWorldPos;\nvarying vec3 vPnWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vPnWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vPnWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vPnWorldPos;
         varying vec3 vPnWorldNormal;
         float pnHash(vec3 p) {
           p = fract(p * 0.3183099 + 0.1);
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float pnNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(pnHash(i + vec3(0,0,0)), pnHash(i + vec3(1,0,0)), f.x),
                 mix(pnHash(i + vec3(0,1,0)), pnHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(pnHash(i + vec3(0,0,1)), pnHash(i + vec3(1,0,1)), f.x),
                 mix(pnHash(i + vec3(0,1,1)), pnHash(i + vec3(1,1,1)), f.x), f.y), f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Authentic Phong Nha vertical karst limestone striations: high-contrast fractured silver-grey + dark rain fissures + warm ochre + pitch-black cave mouth!
         float innerMask = 1.0 - smoothstep(-261.0, -253.5, vPnWorldPos.z);
         float vertFissure = pnNoise(vec3(vPnWorldPos.x * 1.45, vPnWorldPos.y * 0.16, vPnWorldPos.z * 1.10));
         float crackDetail = pnNoise(vec3(vPnWorldPos.x * 4.2, vPnWorldPos.y * 1.15, vPnWorldPos.z * 3.4));
         float micro = pnNoise(vPnWorldPos * 8.2);
         float fbm = vertFissure * 0.46 + crackDetail * 0.34 + micro * 0.20;
         float sharpCrack = 1.0 - smoothstep(0.06, 0.24, abs(crackDetail - 0.5) * 2.0);
         // Sunlit pale-grey / chalky white karst cliff with sharp vertical charcoal water streaks & warm golden-ochre mineral wash
         vec3 paleKarst = vec3(0.46, 0.45, 0.41);
         vec3 chalkHighlight = vec3(0.86, 0.84, 0.78);
         vec3 darkRunoff = vec3(0.025, 0.028, 0.026);
         vec3 ochreMineral = vec3(0.76, 0.46, 0.12);
         vec3 exteriorCol = mix(paleKarst, chalkHighlight, smoothstep(0.38, 0.78, fbm));
         float runoffStreak = (1.0 - smoothstep(0.16, 0.46, vertFissure)) * (0.50 + 0.50 * crackDetail);
         exteriorCol = mix(exteriorCol, darkRunoff, clamp(runoffStreak * 0.82 + sharpCrack * 0.45, 0.0, 0.88));
         float ochreBand = smoothstep(0.60, 0.84, pnNoise(vec3(vPnWorldPos.x * 0.38 + 4.2, vPnWorldPos.y * 0.16, vPnWorldPos.z * 0.38)));
         exteriorCol = mix(exteriorCol, ochreMineral, ochreBand * 0.58);
         // Mossy damp patina near waterline & upward ledges
         float waterMoss = (1.0 - smoothstep(0.5, 4.8, vPnWorldPos.y)) * smoothstep(0.32, 0.70, crackDetail);
         exteriorCol = mix(exteriorCol, vec3(0.04, 0.11, 0.02), waterMoss * 0.72);
         // Deep pitch-black chiaroscuro inside cave arch!
         vec3 deepCave = vec3(0.001, 0.0015, 0.0015);
         diffuseColor.rgb = mix(exteriorCol, deepCave, innerMask * 0.99);`
      );
  };
  ctx.extraMaterials.push(cliffMat);
  // Damp dark mineral travertine for interior Phong Nha formations (never bright orange-tan!)
  const pnCalciteMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#564e40',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(2.0, 2.0),
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.04,
      fog: false
    }),
    'caveStalactite',
    { repeatX: 2, repeatY: 2, bumpScale: 0.36 }
  );
  ctx.extraMaterials.push(pnCalciteMat);

  // Shaded Jade-Emerald Sông Son Grotto River Overlay (deep rich green water reflecting cave shadow, zero glare!)
  const sonRiverMat = new THREE.MeshStandardMaterial({
    color: '#11442a',
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.48,
    metalness: 0.04,
    envMapIntensity: 0.14,
    transparent: true,
    opacity: 0.96
  });
  sonRiverMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSonPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSonPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSonPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float inCave = 1.0 - smoothstep(-264.0, -246.0, vSonPos.z);
         float bankShade = smoothstep(6.0, 18.0, abs(vSonPos.x - 292.0));
         vec3 emeraldLit = vec3(0.035, 0.155, 0.072);
         vec3 emeraldDeep = vec3(0.010, 0.048, 0.024);
         vec3 caveAbyss = vec3(0.002, 0.012, 0.008);
         vec3 col = mix(emeraldLit, emeraldDeep, bankShade * 0.78);
         diffuseColor.rgb = mix(col, caveAbyss, inCave * 0.92);`
      );
  };
  ctx.extraMaterials.push(sonRiverMat);
  const sonRiverGeo = new THREE.PlaneGeometry(46.0, 88.0, 12, 16);
  sonRiverGeo.rotateX(-Math.PI * 0.5);
  sonRiverGeo.translate(cx, 0.09, cz + 2.0);
  const sonRiverMesh = new THREE.Mesh(sonRiverGeo, sonRiverMat);
  sonRiverMesh.receiveShadow = true;
  group.add(
    sonRiverMesh,
    new THREE.Mesh(mergeNormalized(pnBoatParts), pnBoatMat),
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(calciteParts), 3.0), pnCalciteMat)
  );

  // FIX PN-04: Subtle realistic cave lighting illuminating amber-cream stalactites without neon disco wash (ref 23_dong_phong_nha.jpg)
  const grottoLight = new THREE.PointLight('#f5c07a', 14.0, 42.0, 1.8);
  grottoLight.position.set(cx, 7.5, cz - 8.0);
  const innerEmeraldLight = new THREE.PointLight('#3f8e7e', 10.0, 38.0, 1.8);
  innerEmeraldLight.position.set(cx, 5.5, cz - 26.0);
  const dockLanternLight = new THREE.PointLight('#ffbe66', 6.5, 28.0, 1.8);
  dockLanternLight.position.set(dockX - 4.0, 3.6, dockZ + 4.0);
  group.add(grottoLight, innerEmeraldLight, dockLanternLight);

  const rockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(cliffParts), 6.0), cliffMat);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  const voidMesh = new THREE.Mesh(mergeNormalized(voidParts), ctx.materials.darkVoid);

  const woodMesh = new THREE.Mesh(mergeNormalized(woodParts), ctx.materials.darkWood);
  woodMesh.castShadow = true;

  const lanternMesh = new THREE.Mesh(mergeNormalized(lanternParts), ctx.materials.lanternSilk);
  const coreMesh = new THREE.Mesh(
    mergeNormalized(coreParts),
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk
  );

  group.add(rockMesh, voidMesh, woodMesh, lanternMesh, coreMesh);
  // Items 176–183: Động Phong Nha sculpted karst overhang crags, Hang Bi Ký Chăm inscription tablet,
  // Sông Son karst riverbanks with limestone talus boulders & mooring bollards (zero raw ConeGeometry teeth!)
  const pnExtraStone: THREE.BufferGeometry[] = [];
  for (let t = -8; t <= 8; t += 4) {
    const crag = createSculptedRockGeometry(4719 + t * 7, 0.72, 1.15, 0.68, 2);
    crag.translate(cx + t, 10.6 + t * 0.22, cz + 13.0);
    pnExtraStone.push(crag);
  }
  // Hang Bi Ký Chăm inscription tablet on interior left cliff wall
  pnExtraStone.push(new THREE.BoxGeometry(0.35, 1.85, 1.45).translate(cx - 13.8, 3.2, cz - 18.0));
  // Sông Son flanking limestone talus boulders (detail=2, zero low-poly octo-blobs!) & mooring bollards
  for (const sx of [cx - 24.0, cx + 24.0]) {
    pnExtraStone.push(createSculptedRockGeometry(2780 + Math.round(sx), 4.2, 2.8, 4.5, 2).translate(sx, 0.6, cz + 16.0));
  }
  for (const bx of [dockX - 4.8, dockX + 4.8]) {
    pnExtraStone.push(new THREE.CylinderGeometry(0.14, 0.16, 0.65, 6).translate(bx, 1.15, dockZ + 2.0));
  }
  const pnExtraMesh = new THREE.Mesh(mergeNormalized(pnExtraStone), ctx.materials.stone);
  pnExtraMesh.castShadow = false;
  pnExtraMesh.receiveShadow = true;
  group.add(pnExtraMesh);

  // Động Phong Nha thatched-tile waiting pavilion beside timber dock (dockX - 9.5, dockZ + 4.5) with grounded deck & pilings
  const pnPavParts: THREE.BufferGeometry[] = [];
  pnPavParts.push(new THREE.BoxGeometry(5.2, 0.24, 4.4).translate(dockX - 9.5, 0.72, dockZ + 4.5));
  for (const px of [-2.2, 2.2]) {
    for (const pz of [-1.8, 1.8]) {
      pnPavParts.push(
        new THREE.CylinderGeometry(0.12, 0.15, 2.4, 6).translate(dockX - 9.5 + px, -0.45, dockZ + 4.5 + pz),
        new THREE.CylinderGeometry(0.11, 0.13, 2.85, 6).translate(dockX - 9.5 + px, 2.12, dockZ + 4.5 + pz)
      );
    }
  }
  pnPavParts.push(new THREE.ConeGeometry(3.6, 1.65, 4).rotateY(Math.PI * 0.25).translate(dockX - 9.5, 4.3, dockZ + 4.5));
  const pnPavMesh = new THREE.Mesh(mergeNormalized(pnPavParts), ctx.materials.darkWood);
  pnPavMesh.castShadow = false;
  group.add(pnPavMesh);

  // Wave 2 Upgrades (Items 376–380): Động Phong Nha dry-cave tourist walkway (with pilings & posts!), interior stalagmite
  // shrine uplights, Bến Thuyền ticket booth & grounded umbrella, 2nd Thuyền Rồng tour boat & riverbank bamboo
  const w2PnWood: THREE.BufferGeometry[] = [];
  const w2PnStone: THREE.BufferGeometry[] = [];
  const w2PnGold: THREE.BufferGeometry[] = [];
  // 376: Dry-cave timber-and-stone tourist walkway with pilings & supported handrail on right cavern ledge
  addBox(w2PnWood, 1.85, 0.22, 16.0, cx + 12.5, 1.85, cz - 14.0);
  addBox(w2PnGold, 0.08, 0.08, 16.0, cx + 11.6, 2.75, cz - 14.0);
  for (let wp = 0; wp < 5; wp++) {
    const wz = cz - 21.2 + wp * 3.6;
    addCyl(w2PnWood, 0.09, 0.11, 3.4, 5, cx + 11.7, 0.2, wz);
    addCyl(w2PnWood, 0.09, 0.11, 3.4, 5, cx + 13.3, 0.2, wz);
    addCyl(w2PnGold, 0.04, 0.045, 0.96, 5, cx + 11.6, 2.30, wz);
  }
  // 377: Interior calcite Cung Đình stalagmite shrine cluster & uplight housings
  addCone(w2PnStone, 1.15, 3.8, 5, cx - 8.5, 2.1, cz - 22.0);
  addBox(w2PnGold, 0.35, 0.24, 0.35, cx - 7.0, 0.65, cz - 20.5);
  // 378: Ticket-counter booth, life-vest rack & grounded bamboo shade umbrella beside waiting pavilion
  addBox(w2PnWood, 2.2, 2.0, 1.4, dockX - 6.2, 1.65, dockZ + 5.2);
  addCyl(w2PnWood, 0.05, 0.06, 2.2, 6, dockX - 3.6, 1.75, dockZ + 4.8);
  addCone(w2PnGold, 1.25, 0.45, 6, dockX - 3.6, 2.85, dockZ + 4.8);
  // 379: 2nd Thuyền Rồng Phong Nha open wooden tour boat canopy frame moored at dock (no giant shiny gold brick!)
  addBox(w2PnWood, 1.85, 0.36, 6.2, dockX + 5.8, 0.30, dockZ - 2.5);
  for (const rzOff of [-1.4, 0.0, 1.4]) {
    for (const rxOff of [-0.78, 0.78]) {
      addCyl(w2PnWood, 0.04, 0.05, 1.15, 5, dockX + 5.8 + rxOff, 0.95, dockZ - 2.5 + rzOff);
    }
  }
  addBox(w2PnWood, 1.65, 0.08, 3.4, dockX + 5.8, 1.54, dockZ - 2.5);
  // 380: Sông Son karst riverbank bamboo stalks & stepping-stones flanking cave mouth
  for (const sx of [cx - 21.5, cx + 21.5]) {
    for (let bm = 0; bm < 3; bm++) {
      addCyl(w2PnWood, 0.06, 0.08, 4.8, 5, sx + bm * 0.45, 2.6, cz + 14.5 + bm * 0.35);
    }
    addBox(w2PnStone, 1.45, 0.28, 1.25, sx, 0.35, cz + 17.5);
  }
  const w2PnWoodM = new THREE.Mesh(mergeNormalized(w2PnWood), ctx.materials.darkWood);
  w2PnWoodM.castShadow = false;
  const w2PnStoneM = new THREE.Mesh(mergeNormalized(w2PnStone), ctx.materials.stone);
  w2PnStoneM.castShadow = false;
  const w2PnGoldM = new THREE.Mesh(mergeNormalized(w2PnGold), ctx.materials.gold);
  w2PnGoldM.castShadow = false;
  group.add(w2PnWoodM, w2PnStoneM, w2PnGoldM);

  // Wave 3 Upgrades (Items 751–760): Động Phong Nha Hang Bi Ký ledge, Cung Đình spires, dry-cave viewing bump-out,
  // Bến Thuyền Sông Son fenders/cleats, waiting benches/lanterns, boarding gangplanks & western cliff solar beacon
  const w3PnWood: THREE.BufferGeometry[] = [];
  const w3PnStone: THREE.BufferGeometry[] = [];
  const w3PnGold: THREE.BufferGeometry[] = [];
  // 751–754: Interior Hang Bi Ký ledge & spotlight, Cung Đình spires, dry-cave viewing bump-out & waterline cave ledges
  addBox(w3PnStone, 2.4, 0.85, 1.85, cx - 10.5, 1.25, cz - 18.0);
  addBox(w3PnGold, 0.32, 0.22, 0.32, cx - 9.2, 1.78, cz - 17.5);
  addCone(w3PnStone, 0.85, 3.2, 5, cx - 6.5, 1.8, cz - 24.5);
  addBox(w3PnWood, 2.4, 0.22, 3.4, cx + 10.8, 1.85, cz - 14.0);
  addBox(w3PnStone, 3.2, 0.95, 2.4, cx - 16.5, 0.55, cz + 4.5);
  // 755–760: Bến Thuyền boat fenders/cleats, waiting pavilion benches & lanterns (inside waiting pavilion at dockX - 9.5, dockZ + 4.5!), gangplanks, UNESCO welcome stele & cliff solar beacon
  addBox(w3PnWood, 0.28, 0.32, 6.2, dockX + 4.6, 0.62, dockZ - 2.5);
  addCyl(w3PnGold, 0.10, 0.12, 0.32, 5, dockX + 4.2, 0.92, dockZ - 4.5);
  addBox(w3PnWood, 2.2, 0.45, 0.55, dockX - 9.5, 0.95, dockZ + 4.5);
  addBox(w3PnGold, 0.24, 0.32, 0.24, dockX - 9.5, 3.35, dockZ + 4.5);
  addBox(w3PnWood, 2.4, 0.14, 1.05, dockX + 3.6, 0.68, dockZ - 1.2, 0, 0, -0.15);
  addBox(w3PnStone, 1.25, 2.45, 0.35, dockX - 8.5, 1.05, dockZ + 6.5);
  addCyl(w3PnGold, 0.08, 0.10, 2.8, 5, cx - 19.5, 2.2, cz + 11.5);
  addCone(w3PnGold, 0.28, 0.42, 5, cx - 19.5, 3.75, cz + 11.5);
  // Round 2 Focal Upgrade: Twin Sông Son Karst Portal Buttresses (detail=2!) & UNESCO Timber Welcome Archway
  for (const side of [-1, 1]) {
    const bx = cx + side * 23.5;
    const bz = cz + 14.5;
    w3PnStone.push(
      createSculptedRockGeometry(3120 + side * 19, 6.2, 11.5, 5.8, 2).translate(bx, 8.8, bz),
      createSculptedRockGeometry(3140 + side * 23, 4.4, 7.2, 4.2, 2).translate(bx - side * 2.2, 17.6, bz - 1.2)
    );
  }
  // Recessed interior sculpted karst overhang ribs (replaces raw 5-sided ConeGeometry spikes!)
  for (let sc = 0; sc < 6; sc++) {
    const t = sc / 5;
    const sx = cx - 8.5 + t * 17.0;
    const sz = cz - 10.0 - (sc % 3) * 7.5;
    const archH = THREE.MathUtils.lerp(6.4, 12.0, t);
    const ribDrop = createSculptedRockGeometry(4825 + sc * 17, 0.65, 1.35, 0.62, 2);
    ribDrop.translate(sx, archH, sz);
    w3PnStone.push(ribDrop);
  }
  // UNESCO Timber Welcome Archway (*Cổng Chào Động Phong Nha*) spanning embarkation pier
  const archX = dockX - 4.5;
  const archZ = dockZ + 6.5;
  for (const s of [-1, 1]) {
    addCyl(w3PnWood, 0.16, 0.20, 4.6, 6, archX + s * 2.6, 2.55, archZ);
    addBox(w3PnStone, 0.58, 0.45, 0.58, archX + s * 2.6, 0.45, archZ);
    // Vertical hanging rod connecting each lantern cleanly to the crossbeam at y = 4.75
    addCyl(w3PnWood, 0.025, 0.025, 0.72, 5, archX + s * 1.9, 4.39, archZ);
    addBox(w3PnGold, 0.26, 0.36, 0.26, archX + s * 1.9, 3.85, archZ);
  }
  addBox(w3PnWood, 6.2, 0.34, 0.48, archX, 4.75, archZ);
  addBox(w3PnWood, 6.9, 0.24, 1.35, archX, 5.22, archZ);
  addBox(w3PnGold, 3.2, 0.56, 0.16, archX, 4.68, archZ + 0.26);

  const w3PnWoodM = new THREE.Mesh(mergeNormalized(w3PnWood), ctx.materials.darkWood);
  w3PnWoodM.castShadow = false;
  const w3PnStoneM = new THREE.Mesh(mergeNormalized(w3PnStone), ctx.materials.stone);
  w3PnStoneM.castShadow = false;
  const w3PnGoldM = new THREE.Mesh(mergeNormalized(w3PnGold), ctx.materials.gold);
  w3PnGoldM.castShadow = false;
  group.add(w3PnWoodM, w3PnStoneM, w3PnGoldM);

  // Wave 4 Upgrades (Items 1151–1160): Bến Phà Sông Son ferry wharf, shaded ticket pavilion,
  // 3rd Thuyền Rồng boat, Hang Bi Ký altar replica & Sông Son bamboo bench
  const w4PnWood: THREE.BufferGeometry[] = [];
  const w4PnStone: THREE.BufferGeometry[] = [];
  const w4PnGold: THREE.BufferGeometry[] = [];
  // 1151–1152: Bến Phà Sông Son ferry wharf (dockX + 12.5, dockZ + 2.0) & 4-post ticket pavilion
  addBox(w4PnWood, 7.6, 0.26, 4.2, dockX + 12.5, 0.72, dockZ + 2.0);
  addBox(w4PnWood, 3.8, 0.20, 3.0, dockX + 12.5, 3.55, dockZ + 2.0);
  for (const pxO of [-1.6, 1.6]) {
    for (const pzO of [-1.2, 1.2]) {
      addCyl(w4PnWood, 0.11, 0.13, 2.4, 5, dockX + 12.5 + pxO, -0.45, dockZ + 2.0 + pzO);
      addCyl(w4PnWood, 0.08, 0.10, 2.95, 5, dockX + 12.5 + pxO, 2.15, dockZ + 2.0 + pzO);
    }
  }
  // 1153–1160: Riverside bamboo bench & Hang Bi Ký Cham altar stone (removed solid-gold brick blocks obstructing river!)
  addBox(w4PnStone, 1.45, 0.92, 1.15, cx - 10.5, 1.75, cz - 18.0);
  addBox(w4PnWood, 2.2, 0.45, 0.58, cx + 19.5, 0.55, cz + 18.0);
  const w4PnWoodM = new THREE.Mesh(mergeNormalized(w4PnWood), ctx.materials.darkWood);
  w4PnWoodM.castShadow = false;
  const w4PnStoneM = new THREE.Mesh(mergeNormalized(w4PnStone), ctx.materials.stone);
  w4PnStoneM.castShadow = false;
  const w4PnGoldM = new THREE.Mesh(mergeNormalized(w4PnGold), ctx.materials.gold);
  w4PnGoldM.castShadow = false;
  group.add(w4PnWoodM, w4PnStoneM, w4PnGoldM);

  // Wave 5 Upgrades (Items 1556–1565): Phong Nha cave-mouth uplight sconces, Sông Son balustrade,
  // 4th Thuyền Rồng boat, oar rack, karst viewing deck, UNESCO stele & depth-gauge buoy
  const w5PnWood: THREE.BufferGeometry[] = [];
  const w5PnStone: THREE.BufferGeometry[] = [];
  const w5PnGold: THREE.BufferGeometry[] = [];
  // 1556–1558: 3 warm amber cave-mouth uplight sconces on interior ledges
  for (const [ux, uy, uz] of [[-9.5, 2.4, -2.5], [8.5, 2.2, -3.5], [0.0, 2.8, -10.0]] as const) {
    addBox(w5PnStone, 0.55, 0.45, 0.55, cx + ux, uy, cz + uz);
    addBox(w5PnGold, 0.34, 0.34, 0.34, cx + ux, uy + 0.42, cz + uz);
  }
  // 1559–1565: Balustrade & solar lanterns, 4th Thuyền Rồng boat, oar rack, viewing deck & UNESCO stele
  addBox(w5PnStone, 8.2, 0.65, 0.36, dockX + 12.5, 1.05, dockZ + 4.4);
  for (const s of [-1, 1]) {
    addCyl(w5PnWood, 0.06, 0.08, 2.8, 5, dockX + 12.5 + s * 3.8, 2.1, dockZ + 4.4);
    addBox(w5PnGold, 0.28, 0.32, 0.28, dockX + 12.5 + s * 3.8, 3.62, dockZ + 4.4);
  }
  // Open timber viewing platform beside east wharf (zero fake solid-gold boat blocks or yellow cylinder buoy in mid-channel!)
  addBox(w5PnWood, 1.85, 1.25, 0.52, dockX + 15.2, 1.42, dockZ + 2.0);
  addBox(w5PnWood, 5.2, 0.26, 3.6, cx + 22.0, 0.72, cz + 24.0);
  addBox(w5PnWood, 2.0, 0.45, 0.55, cx + 22.0, 1.08, cz + 24.8);
  addBox(w5PnStone, 1.15, 2.1, 0.42, dockX + 5.8, 1.55, dockZ + 5.2);
  const w5PnWoodM = new THREE.Mesh(mergeNormalized(w5PnWood), ctx.materials.darkWood);
  w5PnWoodM.castShadow = false;
  const w5PnStoneM = new THREE.Mesh(mergeNormalized(w5PnStone), ctx.materials.stone);
  w5PnStoneM.castShadow = false;
  const w5PnGoldM = new THREE.Mesh(mergeNormalized(w5PnGold), ctx.materials.gold);
  w5PnGoldM.castShadow = false;
  group.add(w5PnWoodM, w5PnStoneM, w5PnGoldM);

  // Wave 17 Real-Photo QC Upgrades (Động Phong Nha – Kẻ Bàng):
  // Sculpted waterline limestone erosion ledges flanking the asymmetrical Sông Son cave mouth (zero raw boxes or hanging cones!)
  const w17PnStone: THREE.BufferGeometry[] = [];
  const w17PnCalcite: THREE.BufferGeometry[] = [];
  for (const [idxL, [lx, ly, lw]] of ([[-14.6, 1.35, 2.2], [13.8, 1.55, 2.4], [-15.2, 3.25, 1.9], [14.4, 4.10, 2.1]] as const).entries()) {
    const ledgeRock = createSculptedRockGeometry(4914 + idxL * 19, lw, 0.85, 2.2, 2);
    ledgeRock.translate(cx + lx, ly, cz + 13.8);
    w17PnStone.push(ledgeRock);
  }
  for (let dr = 0; dr < 5; dr++) {
    const dx = cx + 1.5 + dr * 2.1;
    const drop = 1.1 + (dr % 3) * 0.45;
    const icicle = createSculptedRockGeometry(4920 + dr * 11, 0.42, drop, 0.40, 2);
    icicle.translate(dx, 11.6 - drop * 0.35, cz + 11.8);
    w17PnCalcite.push(icicle);
  }
  const w17PnStoneM = new THREE.Mesh(mergeNormalized(w17PnStone), ctx.materials.stone);
  w17PnStoneM.castShadow = false;
  w17PnStoneM.receiveShadow = true;
  const w17PnCalciteM = new THREE.Mesh(mergeNormalized(w17PnCalcite), pnCalciteMat);
  w17PnCalciteM.castShadow = false;
  group.add(w17PnStoneM, w17PnCalciteM);

  // Wave 23 Real-Photo QC Upgrades (Động Phong Nha - Bến Thuyền Sông Son):
  // Riverside dressed-limestone ticket steps descending from the upper ticket quay to the timber dock,
  // plus heavy mushroom-head mooring bollards with cross-cleat pins & coiled ropes along the boat pier!
  const w23PnStone: THREE.BufferGeometry[] = [];
  const w23PnWood: THREE.BufferGeometry[] = [];
  const w23PnGold: THREE.BufferGeometry[] = [];
  const w23PnStepX = dockX + 1.5;

  // 6 grounded riverside limestone ticket steps descending from z = dockZ + 6.3 (y = 1.96) to dock edge z = dockZ + 2.1 (y = 0.86)
  // Deeply skirted into the Sông Son riverbed (y = -2.5) so they never hover above the turquoise water!
  for (let w23St = 0; w23St < 6; w23St++) {
    const w23Frac = w23St / 5;
    const w23TopY = THREE.MathUtils.lerp(0.86, 1.96, w23Frac);
    const w23Sz = dockZ + 2.45 + w23St * 0.72;
    const w23H = w23TopY + 2.5;
    addBox(w23PnStone, 4.2, w23H, 0.76, w23PnStepX, w23TopY - w23H * 0.5, w23Sz);
  }
  // Flanking stepped stone cheek walls (deeply grounded to y = -2.5), corner newel posts & sloped timber handrails
  for (const w23Side of [-1, 1]) {
    const w23Cx = w23PnStepX + w23Side * 2.28;
    addBox(w23PnStone, 0.42, 4.30, 4.55, w23Cx, -0.35, dockZ + 4.25);
    addBox(w23PnStone, 0.52, 0.92, 0.52, w23Cx, 1.32, dockZ + 2.18);
    addBox(w23PnStone, 0.52, 0.96, 0.52, w23Cx, 2.38, dockZ + 6.32);
    addBox(w23PnWood, 0.12, 0.10, 4.35, w23Cx, 2.24, dockZ + 4.25, 0, -0.25, 0);
  }
  // 4 heavy boat-pier mooring bollards along the Son River water-facing dock edge (y = 0.86)
  for (const w23Bx of [dockX - 4.2, dockX - 1.4, dockX + 1.4, dockX + 4.2]) {
    const w23Bz = dockZ - 1.92;
    addCyl(w23PnStone, 0.20, 0.22, 0.10, 5, w23Bx, 0.91, w23Bz);
    addCyl(w23PnStone, 0.11, 0.13, 0.56, 5, w23Bx, 1.24, w23Bz);
    addCyl(w23PnGold, 0.15, 0.11, 0.14, 5, w23Bx, 1.56, w23Bz);
    addBox(w23PnGold, 0.38, 0.06, 0.07, w23Bx, 1.40, w23Bz);
    addCyl(w23PnWood, 0.145, 0.145, 0.14, 5, w23Bx, 1.12, w23Bz);
  }
  const w23PnStoneM = new THREE.Mesh(mergeNormalized(w23PnStone), ctx.materials.stone);
  w23PnStoneM.castShadow = false;
  w23PnStoneM.receiveShadow = true;
  const w23PnWoodM = new THREE.Mesh(mergeNormalized(w23PnWood), ctx.materials.darkWood);
  w23PnWoodM.castShadow = false;
  const w23PnGoldM = new THREE.Mesh(mergeNormalized(w23PnGold), ctx.materials.gold);
  w23PnGoldM.castShadow = false;
  group.add(w23PnStoneM, w23PnWoodM, w23PnGoldM);

  // Wave 28 Real-Photo QC Upgrades (Động Phong Nha - Cave-Mouth & Bến Thuyền Stone Lantern Bollards):
  // 6 grounded carved-stone lantern bollards with recessed warm-amber lantern chambers & pyramid stone caps
  // flanking the asymmetrical Sông Son cave-mouth ledges and the limestone boat-landing walkway!
  const w28PnStone: THREE.BufferGeometry[] = [];
  const w28PnGlow: THREE.BufferGeometry[] = [];
  const w28BollardSpecs: Array<[number, number, number, number]> = [
    [cx - 15.6, 1.45, cz + 14.8, 3.85],
    [cx + 14.8, 1.65, cz + 14.8, 4.05],
    [dockX - 2.2, 0.86, dockZ + 2.0, 3.24],
    [dockX + 5.2, 0.86, dockZ + 2.0, 3.24],
    [dockX - 1.5, 1.96, dockZ + 7.2, 4.36],
    [dockX + 4.5, 1.96, dockZ + 7.2, 4.36]
  ];
  for (const [w28Bx, w28By, w28Bz, w28SkirtH] of w28BollardSpecs) {
    addBox(w28PnStone, 0.46, w28SkirtH, 0.46, w28Bx, w28By - w28SkirtH * 0.5 + 0.12, w28Bz);
    addBox(w28PnStone, 0.30, 0.72, 0.30, w28Bx, w28By + 0.48, w28Bz);
    addBox(w28PnGlow, 0.24, 0.24, 0.24, w28Bx, w28By + 0.96, w28Bz);
    addCone(w28PnStone, 0.36, 0.26, 4, w28Bx, w28By + 1.21, w28Bz, 0, Math.PI * 0.25);
  }
  const w28PnStoneM = new THREE.Mesh(mergeNormalized(w28PnStone), ctx.materials.stone);
  w28PnStoneM.castShadow = false;
  w28PnStoneM.receiveShadow = true;
  const w28PnGlowM = new THREE.Mesh(
    mergeNormalized(w28PnGlow),
    ctx.materials.lanternCore ?? ctx.materials.gold
  );
  w28PnGlowM.castShadow = false;
  group.add(w28PnStoneM, w28PnGlowM);

  tagMotifIds(group, ['HV-NEW-MT-04', 'HV-NEW-MT-05', 'HV-NEW-MB-08', 'HV-NEW-MB-11']);
  ctx.scene.add(group);
  return group;
}
