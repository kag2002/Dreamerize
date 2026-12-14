import * as THREE from 'three';
import {
  VietnamBuilderContext,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createGableRoofGeometry,
  createHaLongKarstGeometry,
  createHueImperialHipRoofGeometry,
  createIncenseSmokeSystem,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createRibbedLanternShellGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial,
  mergeNormalized,
  mulberry32
} from '../vietnamGeometryHelpers';
import {
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createCarvedDragonBalustradeParts,
  createCarvedTurtleSteleParts,
  createDongSonDrum3DParts,
  createGuardianBeastParts,
  createPiercedBalustradeParts,
  createRealisticAncientBanyanParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createSignagePlaqueMesh,
  createSmoothTaperedTubeGeometry,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createKhauCutGableParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  createMergedMesh,
  registerAnimatedUniform,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import { buildThangLongCitadelComplex } from '../thangLongCitadelBuilder';
import {
  registerUniform,
  addIncenseSmoke,
  addWavingFlagMat,
  addMergedMesh,
  makeBox,
  makeCylinder,
  addPortalVoussoirsAndDoors
} from './helpers';



export /**
 * Builds an authentic hollow U-section Vietnamese rowboat (*thuyền nan / đò Suối Yến*)
 * with flat bottom planks, sloped port/starboard gunwales, and tapered pointed bow & stern
 * so benches and seated pilgrims sit cleanly inside without hull clipping.
 */
function createHollowSampanHullParts(
  length = 7.2,
  maxBeam = 1.48,
  depth = 0.44
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const segs = 10;
  const wallT = 0.065;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const z0 = (t0 - 0.5) * length;
    const z1 = (t1 - 0.5) * length;
    const zm = (z0 + z1) * 0.5;
    const segLen = Math.abs(z1 - z0) + 0.04;

    const beamFactor = Math.pow(Math.max(0.06, Math.sin(Math.PI * tm)), 0.62);
    const halfTopW = maxBeam * 0.5 * beamFactor;
    const halfBotW = halfTopW * 0.60;
    const u = tm * 2 - 1;
    const rockerY = 0.02 + 0.34 * Math.pow(Math.abs(u), 2.4);
    const sideH = depth * (0.68 + 0.32 * Math.sin(Math.PI * tm));
    const slopeTilt = Math.atan2(halfTopW - halfBotW, sideH);
    const slantH = Math.hypot(halfTopW - halfBotW, sideH);

    // Flat bottom keel plank
    parts.push(makeBox(Math.max(0.12, halfBotW * 2.0 + 0.05), 0.06, segLen, 0, rockerY, zm));

    // Sloped port (-1) & starboard (+1) gunwale walls leaving a hollow interior trough
    const bf0 = Math.pow(Math.max(0.06, Math.sin(Math.PI * t0)), 0.62);
    const bf1 = Math.pow(Math.max(0.06, Math.sin(Math.PI * t1)), 0.62);
    const yawFlare = Math.atan2(maxBeam * 0.5 * (bf1 - bf0), z1 - z0);
    for (const side of [-1, 1]) {
      const midX = side * (halfBotW + halfTopW) * 0.5;
      const wall = new THREE.BoxGeometry(wallT, slantH, segLen + 0.04);
      wall.rotateZ(-side * slopeTilt);
      wall.rotateY(side * yawFlare);
      wall.translate(midX, rockerY + sideH * 0.5, zm);
      parts.push(wall);
    }

    // Small pointed bow & stern deck caps at very tips
    if (i === 0 || i === segs - 1) {
      parts.push(makeBox(Math.max(0.14, halfTopW * 1.8), 0.06, segLen * 0.9, 0, rockerY + sideH - 0.02, zm));
    }
  }
  return parts;
}


export /**
 * 4. Chùa Hương — Suối Yến, Cầu Hội, Chùa Thiên Trù (Tam Quan + Điện Tam Bảo + Bảo Tháp Viên Công)
 *    & Expanded 24m Động Hương Tích Grotto.
 */
function buildChuaHuongAndSuoiYen(
  ctx: VietnamBuilderContext,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): void {
  ctx.exclusionCircles.push(
    { x: 215, z: -188, r: 28.0 },
    { x: 234, z: -176, r: 17.0 },
    { x: 224, z: -166, r: 7.5 },
    { x: 226, z: -206, r: 20.0 },
    { x: 204, z: -170, r: 9.0 },
    { x: 182, z: -152, r: 9.0 },
    { x: 186, z: -135, r: 11.0 }
  );

  const group = new THREE.Group();
  group.name = 'ChuaHuongComplex';

  const stoneParts: THREE.BufferGeometry[] = [];
  const batTrangParts: THREE.BufferGeometry[] = [];
  const whitePlasterParts: THREE.BufferGeometry[] = [];
  const brickParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const mossyRockParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const apricotBlossomParts: THREE.BufferGeometry[] = [];
  const smokeSources: Array<{ x: number; y: number; z: number; scale?: number }> = [];

  const lilyPadMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#2b5e28', roughness: 0.80, side: THREE.DoubleSide }) ??
    ctx.materials.darkWood;
  const lilyFlowerMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#d93c8f', roughness: 0.48, metalness: 0.02, side: THREE.DoubleSide }) ??
    ctx.materials.crimsonLacquer;
  const mossyKarstMat = ctx.materials.granite;
  const apricotMat =
    ctx.materialLib?.getOrCreateStandard({
      color: '#ffffff',
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.38,
      roughness: 0.85,
      side: THREE.DoubleSide,
      vertexColors: true
    }) ?? ctx.materials.whitePlaster;

  // 1. Winding emerald Suối Yến boat dock at (184, -152)
  const pierX = 184.0;
  const pierZ = -152.0;
  woodParts.push(makeBox(9.5, 0.28, 4.8, pierX, 0.31, pierZ));
  stoneParts.push(makeBox(9.8, 0.34, 5.1, pierX, 0.08, pierZ));
  for (const px of [180.0, 182.6, 185.4, 188.0]) {
    for (const pz of [pierZ - 2.1, pierZ + 2.1]) {
      woodParts.push(makeCylinder(0.16, 0.20, 2.75, 8, px, -0.45, pz));
      woodParts.push(makeCylinder(0.18, 0.18, 0.72, 8, px, 0.75, pz));
    }
  }
  for (let s = 0; s < 6; s++) {
    const sx = 179.0 - s * 0.85;
    const gy = ctx.getHeight(sx, pierZ);
    const sy = Math.max(0.45, gy + 0.25);
    stoneParts.push(makeBox(1.0, sy + 1.8, 4.4, sx, (sy - 1.8) * 0.5, pierZ));
  }

  // 1b. Cầu Hội — Vermilion & Stone Arched Footbridge crossing Suối Yến at (186, -135)
  const bridgeX = 186.0;
  const bridgeZ = -135.0;
  const bridgeSpan = 20.0;
  const bridgeSegs = 14;
  for (let i = 0; i < bridgeSegs; i++) {
    const t0 = i / bridgeSegs;
    const t1 = (i + 1) / bridgeSegs;
    const tm = (t0 + t1) * 0.5;
    const bx = bridgeX + (tm - 0.5) * bridgeSpan;
    const archY = 0.75 + Math.sin(tm * Math.PI) * 2.55;
    const slope = Math.atan2(Math.cos(tm * Math.PI) * 2.55 * Math.PI, bridgeSpan);
    const segLen = bridgeSpan / bridgeSegs + 0.22;

    const deck = makeBox(segLen, 0.36, 3.6, 0, 0, 0);
    deck.rotateZ(slope);
    deck.translate(bx, archY, bridgeZ);
    stoneParts.push(deck);

    // Structural stone arch ribs curving beneath Cầu Hội deck + spandrel stone struts
    const ribY = 0.22 + Math.sin(tm * Math.PI) * 2.48;
    const ribSlope = Math.atan2(Math.cos(tm * Math.PI) * 2.48 * Math.PI, bridgeSpan);
    for (const side of [-1, 1]) {
      const archRib = makeBox(segLen + 0.08, 0.42, 0.44, 0, 0, 0);
      archRib.rotateZ(ribSlope);
      archRib.translate(bx, ribY, bridgeZ + side * 1.46);
      stoneParts.push(archRib);
      const strutH = Math.max(0.24, archY - ribY);
      stoneParts.push(makeBox(0.28, strutH, 0.34, bx, ribY + strutH * 0.5, bridgeZ + side * 1.46));

      // Vermilion arched timber side parapet rails & balusters
      const rail = makeBox(segLen + 0.08, 0.14, 0.16, 0, 0, 0);
      rail.rotateZ(slope);
      rail.translate(bx, archY + 1.02, bridgeZ + side * 1.65);
      crimsonParts.push(rail);

      const midRail = makeBox(segLen + 0.08, 0.10, 0.12, 0, 0, 0);
      midRail.rotateZ(slope);
      midRail.translate(bx, archY + 0.54, bridgeZ + side * 1.65);
      crimsonParts.push(midRail);

      crimsonParts.push(makeBox(0.14, 1.05, 0.14, bx, archY + 0.52, bridgeZ + side * 1.65));
      // Carved golden lotus-bud finial cap crowning every bridge balustrade post
      goldParts.push(
        makeCylinder(0.015, 0.10, 0.22, 6, bx, archY + 1.15, bridgeZ + side * 1.65)
      );
      // Central arch projecting carved stone dragon-head gargoyle water-spouts & spandrel rosette relief medallions
      if (i === Math.floor(bridgeSegs / 2)) {
        const garg = new THREE.BoxGeometry(0.42, 0.34, 0.68);
        garg.translate(bx, archY - 0.12, bridgeZ + side * 1.92);
        const gargSnout = new THREE.ConeGeometry(0.18, 0.42, 5);
        gargSnout.rotateX(side * Math.PI * 0.48);
        gargSnout.translate(bx, archY - 0.10, bridgeZ + side * 2.34);
        stoneParts.push(garg, gargSnout);
      } else if (i % 3 === 1) {
        const rosette = new THREE.TorusGeometry(0.18, 0.045, 5, 8);
        rosette.translate(bx, archY - 0.15, bridgeZ + side * 1.78);
        stoneParts.push(rosette);
      }
    }
  }
  // Arched stone abutment piers anchored deep into East & West banks + stepped cutwaters & glowing bridge lanterns with crimson silk tassels
  for (const side of [-1, 1]) {
    const ax = bridgeX + side * (bridgeSpan * 0.5 + 0.6);
    const agy = ctx.getHeight(ax, bridgeZ);
    const ah = Math.max(2.6, 0.85 - (agy - 2.4));
    stoneParts.push(
      makeBox(2.4, ah, 4.4, ax, agy - 2.4 + ah * 0.5, bridgeZ),
      new THREE.ConeGeometry(0.65, 1.35, 4).rotateY(Math.PI * 0.25).translate(ax - side * 1.15, 0.35, bridgeZ - 2.15),
      new THREE.ConeGeometry(0.65, 1.35, 4).rotateY(Math.PI * 0.25).translate(ax - side * 1.15, 0.35, bridgeZ + 2.15)
    );
    // Bank approach stone steps
    for (let st = 0; st < 4; st++) {
      const sx = ax + side * (1.4 + st * 0.75);
      const sy = Math.max(ctx.getHeight(sx, bridgeZ) + 0.12, 0.75 - st * 0.18);
      stoneParts.push(makeBox(0.85, sy + 2.0, 3.8, sx, (sy - 2.0) * 0.5, bridgeZ));
    }
    for (const zSide of [-1, 1]) {
      const px = bridgeX + side * (bridgeSpan * 0.44);
      const pz = bridgeZ + zSide * 1.68;
      crimsonParts.push(
        makeCylinder(0.12, 0.14, 2.35, 8, px, 2.35, pz),
        new THREE.ConeGeometry(0.045, 0.24, 5).translate(px, 3.16, pz)
      );
      lanternParts.push(createRibbedLanternShellGeometry(0.20, 0.30, 8, 6).translate(px, 3.55, pz));
      lanternCoreParts.push(createLanternCoreGeometry(0.12, 0.19).translate(px, 3.55, pz));
    }
  }
  // Waterside Timber Mooring Jetty (*Bến Đò Suối Yến*) with bamboo mooring stakes & Turtle-Borne Stone Stele Pavilion (*Nhà Bia Bến Đục*) near Cầu Hội
  const jettyX = 194.2;
  const jettyZ = -138.0;
  woodParts.push(makeBox(3.4, 0.18, 6.2, jettyX, 0.42, jettyZ));
  for (const jz of [-2.4, 0, 2.4]) {
    woodParts.push(makeCylinder(0.09, 0.11, 2.1, 5, jettyX - 1.4, 0.15, jettyZ + jz));
    crimsonParts.push(makeBox(0.18, 0.06, 0.18, jettyX - 1.4, 1.15, jettyZ + jz));
  }
  const steleX = 198.8;
  const steleZ = -141.5;
  const steleY = ctx.getHeight(steleX, steleZ);
  stoneParts.push(
    makeBox(3.2, 0.45, 3.2, steleX, steleY + 0.22, steleZ),
    ...createCarvedTurtleSteleParts(steleX, steleY + 0.45, steleZ, -0.45, 0.92)
  );
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-1.2, 1.2]) {
      crimsonParts.push(makeCylinder(0.11, 0.13, 2.6, 6, steleX + sx, steleY + 1.75, steleZ + sz));
    }
  }
  const steleRoof = createVietnameseCurvedRoofGeometry(3.8, 3.8, 1.2, 1.2, 1.25, 0.28);
  steleRoof.translate(steleX, steleY + 3.05, steleZ);
  roofParts.push(steleRoof);

  // 2. FIX CH-05: 14 Authentic ~5.2m Open Dark-Hulled *Thuyền nan* Rowboats bobbing along Suối Yến
  //    carrying 5 multi-colored pilgrims in nón lá with splayed ±45° paddling oars dipping into the water (ref 107!)
  const nonLaMat = ctx.materials.bambooWeave ?? ctx.materials.yellowOchrePlaster;
  const pilgrimRobeMat =
    ctx.materialLib?.getOrCreateStandard({ vertexColors: true, roughness: 0.75 }) ?? ctx.materials.stone;
  const outfitColors = ['#d6548a', '#eceae4', '#d97834', '#28966b', '#3b4a62', '#e0b838'];
  const paintPart = (g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const c = new THREE.Color(hex);
    const cnt = g.attributes.position.count;
    const arr = new Float32Array(cnt * 3);
    for (let vi = 0; vi < cnt; vi++) {
      arr[vi * 3] = c.r;
      arr[vi * 3 + 1] = c.g;
      arr[vi * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  };

  const sampanZs = [
    -210.0, -204.0, -198.0, -192.5, -187.0, -181.5, -176.0,
    -170.5, -165.0, -159.5, -154.0, -148.5, -143.5, -139.0
  ];
  for (let idx = 0; idx < sampanZs.length; idx++) {
    const sz = sampanZs[idx];
    const riverCx = 186.0 + 5.5 * Math.sin((sz + 180.0) * 0.045);
    const offset = idx % 2 === 0 ? -1.15 : 1.15;
    const sx = THREE.MathUtils.clamp(riverCx + offset, 180.2, 191.8);
    const dxdz = 5.5 * 0.045 * Math.cos((sz + 180.0) * 0.045);
    const yaw = Math.atan2(dxdz, 1.0) + (idx % 2 === 0 ? 0.07 : -0.07);

    const boatGroup = new THREE.Group();
    boatGroup.name = `SuoiYenSampan_${idx + 1}`;
    boatGroup.position.set(sx, 0.04, sz);
    boatGroup.rotation.y = yaw;

    const bWood: THREE.BufferGeometry[] = [];
    const bRobe: THREE.BufferGeometry[] = [];
    const bHat: THREE.BufferGeometry[] = [];

    // Authentic 5.2m × 1.36m hollow U-section dark-wood sampan hull (ref 107_thuyen_nan_suoi_yen.jpg)
    bWood.push(...createHollowSampanHullParts(5.2, 1.36, 0.40));

    // Recessed wooden thwart benches sized to fit cleanly inside the 5.2m tapered U-hull
    for (const [tz, bw] of [
      [-1.42, 0.86],
      [-0.45, 1.06],
      [0.52, 1.04],
      [1.42, 0.84]
    ]) {
      bWood.push(makeBox(bw, 0.06, 0.26, 0, 0.23, tz));
    }
    // Pair of rowing oars splayed outward ±48° with wide oar blades dipping actively into the water + curved interior hull ribs & bow offering basket!
    for (const side of [-1, 1]) {
      const oar = makeCylinder(0.024, 0.034, 2.6, 5, 0, 0, 0);
      oar.rotateZ(side * 1.18);
      oar.rotateY(side * 0.34);
      oar.translate(side * 1.18, 0.24, -0.35);
      const blade = makeBox(0.45, 0.03, 0.14, 0, 0, 0);
      blade.rotateZ(side * 1.18);
      blade.rotateY(side * 0.34);
      blade.translate(side * 2.15, -0.22, 0.02);
      bWood.push(oar, blade);
    }
    for (const ribZ of [-0.95, 0.0, 0.95]) {
      bWood.push(makeBox(1.08, 0.05, 0.06, 0, 0.09, ribZ));
    }
    bRobe.push(
      paintPart(makeCylinder(0.18, 0.14, 0.16, 6, 0, 0.24, 1.85), '#b8863e'),
      paintPart(new THREE.SphereGeometry(0.12, 5, 4).translate(0, 0.34, 1.85), '#e84c3d')
    );

    // 1 Boat rower + 4 colorful pilgrims seated inside wearing nón lá (ref 107!)
    const seats: Array<[number, number, number]> = [
      [0, -1.42, 0.27],
      [-0.24, -0.45, 0.26],
      [0.24, -0.45, 0.26],
      [-0.22, 0.55, 0.26],
      [0.22, 1.32, 0.26]
    ];
    for (let pIdx = 0; pIdx < seats.length; pIdx++) {
      const [px, pz, pyOff] = seats[pIdx];
      const hex = outfitColors[(idx * 3 + pIdx) % outfitColors.length];
      bRobe.push(paintPart(makeCylinder(0.13, 0.17, 0.54, 6, px, pyOff + 0.27, pz), hex));
      bRobe.push(paintPart(new THREE.SphereGeometry(0.105, 6, 4).translate(px, pyOff + 0.64, pz), '#d8b094'));
      bHat.push(new THREE.ConeGeometry(0.29, 0.19, 8).translate(px, pyOff + 0.78, pz));
    }

    addMergedMesh(boatGroup, bWood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, `SuoiYenSampanHull_${idx + 1}`);
    addMergedMesh(boatGroup, bRobe, pilgrimRobeMat, `SuoiYenSampanPilgrims_${idx + 1}`);
    addMergedMesh(boatGroup, bHat, nonLaMat, `SuoiYenSampanNonLa_${idx + 1}`);

    group.add(boatGroup);
    ctx.junkBoats.push({
      group: boatGroup,
      centerX: sx,
      centerZ: sz,
      radiusX: 0.42,
      radiusZ: 1.55,
      speed: 0.24 + (idx % 3) * 0.06,
      phase: idx * 0.95
    });
  }

  // 3. True-Scale 14m-Tall Multi-Tier Thiên Trù *Tam Quan* Gate & Bell Tower at (214, -184)
  const gateX = 214.0;
  const gateZ = -184.0;
  const gateY = ctx.getHeight(gateX, gateZ);
  const gateRotY = Math.atan2(214 - 226, -184 - -202); // ≈ -0.588 rad

  const gStone: THREE.BufferGeometry[] = [];
  const gCrimson: THREE.BufferGeometry[] = [];
  const gWood: THREE.BufferGeometry[] = [];
  const gRoof: THREE.BufferGeometry[] = [];
  const gGold: THREE.BufferGeometry[] = [];
  const gBronze: THREE.BufferGeometry[] = [];
  const gLantern: THREE.BufferGeometry[] = [];
  const gLanternCore: THREE.BufferGeometry[] = [];

  gStone.push(makeBox(17.4, 5.7, 6.8, 0, -1.65, 0));
  const chuaSteps = 22;
  const sinG = Math.sin(gateRotY);
  const cosG = Math.cos(gateRotY);
  for (let s = 0; s < chuaSteps; s++) {
    const t = s / (chuaSteps - 1);
    const lz = THREE.MathUtils.lerp(3.85, 22.6, t);
    const wx = gateX + lz * sinG;
    const wz = gateZ + lz * cosG;
    const perpX = cosG * 3.8;
    const perpZ = -sinG * 3.8;
    const groundMax = Math.max(
      ctx.getHeight(wx, wz),
      ctx.getHeight(wx + perpX, wz + perpZ),
      ctx.getHeight(wx - perpX, wz - perpZ)
    );
    const groundMin = Math.min(
      ctx.getHeight(wx, wz),
      ctx.getHeight(wx + perpX, wz + perpZ),
      ctx.getHeight(wx - perpX, wz - perpZ)
    );
    const topWorldY = Math.max(groundMax + 0.55, THREE.MathUtils.lerp(gateY + 1.0, 0.45, t));
    const botWorldY = groundMin - 2.5;
    const h = Math.max(1.2, topWorldY - botWorldY);
    const localCenterY = botWorldY + h * 0.5 - gateY;
    gStone.push(makeBox(8.4, h, 1.15, 0, localCenterY, lz));
  }
  for (let s = 0; s < 4; s++) {
    gStone.push(makeBox(7.2, 2.5, 0.90, 0, -0.2 - s * 0.30, -3.75 - s * 0.78));
  }

  const pDeckY = 1.20;
  for (const px of [-6.8, -2.9, 2.9, 6.8]) {
    const colH = Math.abs(px) < 3.5 ? 6.0 : 4.4;
    for (const pz of [-2.0, 2.0]) {
      gCrimson.push(makeCylinder(0.22, 0.26, colH, 10, px, pDeckY + colH * 0.5, pz));
      gStone.push(makeCylinder(0.36, 0.42, 0.32, 10, px, pDeckY + 0.16, pz));
    }
  }
  gCrimson.push(makeBox(14.4, 0.52, 4.6, 0, pDeckY + 4.35, 0));
  gWood.push(makeBox(5.6, 0.45, 3.8, 0, pDeckY + 5.85, 0));

  for (const sx of [-4.85, 4.85]) {
    const sideRoof = createVietnameseCurvedRoofGeometry(5.2, 6.4, 2.4, 2.2, 1.85, 0.38);
    sideRoof.translate(sx, pDeckY + 4.52, 0);
    gRoof.push(sideRoof);
  }
  const midRoof = createVietnameseCurvedRoofGeometry(8.8, 7.2, 5.4, 4.2, 2.05, 0.42);
  midRoof.translate(0, pDeckY + 6.0, 0);
  gRoof.push(midRoof);

  const bellY = pDeckY + 7.45;
  const bellH = 2.85;
  for (const bx of [-1.95, 1.95]) {
    for (const bz of [-1.55, 1.55]) {
      gCrimson.push(makeCylinder(0.17, 0.19, bellH, 10, bx, bellY + bellH * 0.5, bz));
    }
  }
  gCrimson.push(makeBox(4.3, 0.36, 3.5, 0, bellY + bellH - 0.1, 0));
  // Detailed Đại Hồng Chung bell inside upper pavilion + suspended wooden bell-striking beam (*chày kình gỗ treo dây đồng*)
  gBronze.push(...createBronzeBellParts(0, bellY + 0.85, 0, 1.15));
  gWood.push(makeCylinder(0.09, 0.09, 1.45, 6, 0.95, bellY + 1.35, 0, 0, 0, Math.PI * 0.5));
  for (const chainX of [0.55, 1.35]) {
    gBronze.push(makeCylinder(0.016, 0.016, 1.35, 4, chainX, bellY + 2.05, 0));
  }

  const topRoof = createHueImperialHipRoofGeometry(6.8, 5.8, 2.2, 0.34, 2.45, 0.38, 8, 5, false);
  topRoof.translate(0, bellY + bellH, 0);
  gRoof.push(topRoof);
  gStone.push(makeBox(2.35, 0.20, 0.24, 0, bellY + bellH + 2.50, 0));
  const tqFinials = createRoofFinialSetParts(0, bellY + bellH + 2.55, 0, 2.15, 0, 0.58, false);
  gCrimson.push(...tqFinials.mainParts);
  gGold.push(...tqFinials.goldParts);

  for (const [lx, ly, lz, lr, lh] of [
    [0, pDeckY + 4.85, 2.15, 0.25, 0.58],
    [-4.85, pDeckY + 3.65, 2.15, 0.19, 0.46],
    [4.85, pDeckY + 3.65, 2.15, 0.19, 0.46]
  ]) {
    gLantern.push(createRibbedLanternShellGeometry(lr, lh, 8, 6).translate(lx, ly, lz));
    gWood.push(createLanternCapGeometry(lr, lh).translate(lx, ly, lz));
    gLanternCore.push(createLanternCoreGeometry(lr, lh).translate(lx, ly, lz));
  }

  const applyGateTransform = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(gateRotY);
      g.translate(gateX, gateY, gateZ);
      dst.push(g);
    }
  };
  applyGateTransform(gStone, stoneParts);
  applyGateTransform(gCrimson, crimsonParts);
  applyGateTransform(gWood, woodParts);
  applyGateTransform(gRoof, roofParts);
  applyGateTransform(gGold, goldParts);
  applyGateTransform(gBronze, bronzeParts);
  applyGateTransform(gLantern, lanternParts);
  applyGateTransform(gLanternCore, lanternCoreParts);

  // Readable "CHÙA THIÊN TRÙ" plaque on Tam Quan Gate
  const tqPlaquePos = new THREE.Vector3(0, pDeckY + 5.32, 2.32)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), gateRotY)
    .add(new THREE.Vector3(gateX, gateY, gateZ));
  const tqPlaque = createSignagePlaqueMesh(
    { text: 'CHÙA THIÊN TRÙ', subText: '天 廚 寺', style: 'royal', width: 2.9, height: 0.78, depth: 0.16 },
    ctx
  );
  tqPlaque.name = 'ThienTruTamQuanPlaque';
  tqPlaque.position.copy(tqPlaquePos);
  tqPlaque.rotation.y = gateRotY;
  group.add(tqPlaque);

  // 3b. Điện Tam Bảo (Chùa Thiên Trù Main Hall 20m x 13m x 12.5m) + Bảo Tháp Viên Công brick stupa
  const tbX = 234.0;
  const tbZ = -176.0;
  const tbY = Math.max(
    ctx.getHeight(tbX, tbZ),
    ctx.getHeight(tbX - 9.0, tbZ - 6.0),
    ctx.getHeight(tbX + 9.0, tbZ - 6.0),
    ctx.getHeight(tbX - 9.0, tbZ + 6.0),
    ctx.getHeight(tbX + 9.0, tbZ + 6.0)
  );
  const tbRotY = -Math.PI * 0.45; // facing SW-W toward Tam Quan & Suối Yến

  const tbStone: THREE.BufferGeometry[] = [];
  const tbBatTrang: THREE.BufferGeometry[] = [];
  const tbWhite: THREE.BufferGeometry[] = [];
  const tbCrimson: THREE.BufferGeometry[] = [];
  const tbWood: THREE.BufferGeometry[] = [];
  const tbRoof: THREE.BufferGeometry[] = [];
  const tbGold: THREE.BufferGeometry[] = [];
  const tbBronze: THREE.BufferGeometry[] = [];
  const tbLantern: THREE.BufferGeometry[] = [];
  const tbCore: THREE.BufferGeometry[] = [];
  const tbVoid: THREE.BufferGeometry[] = [];

  // Broad skirted stone temple dais + open red Bát Tràng brick courtyard apron (top local y = 1.45m)
  const tbFloorY = 1.45;
  tbStone.push(makeBox(21.6, tbFloorY + 5.5, 14.6, 0, -5.5 + (tbFloorY + 5.5) * 0.5, 0));
  tbBatTrang.push(makeBox(21.0, 0.08, 14.0, 0, tbFloorY + 0.04, 0));
  // Open red Bát Tràng brick forecourt apron extending cleanly in front of stairs (z = 7.2..13.0)
  tbStone.push(makeBox(20.0, 5.2, 6.2, 0, -2.55, 10.2));
  tbBatTrang.push(makeBox(19.6, 0.10, 5.8, 0, 0.08, 10.2));
  // FIX CH-02: Wide 18.2m (9-step) open ceremonial entrance stairs spanning nearly the full facade (ref 09, 78!)
  for (let s = 0; s < 9; s++) {
    tbStone.push(makeBox(18.2, 1.8, 0.52, 0, -0.35 + s * 0.18, 8.25 - s * 0.36));
  }
  // Keep side balustrades only; leave entire front facade wide open
  tbStone.push(
    ...createPiercedBalustradeParts(-10.4, -7.0, -10.4, 7.0, tbFloorY, 0.88, 'lotus_stone'),
    ...createPiercedBalustradeParts(10.4, -7.0, 10.4, 7.0, tbFloorY, 0.88, 'lotus_stone')
  );

  // FIX CH-01: Pair of golden reclining lions facing INWARD toward center axis (±90°) on red-white pedestals flanking the wide stairs!
  for (const side of [-1, 1]) {
    const lx = side * 7.85;
    const lz = 9.15;
    tbCrimson.push(makeBox(1.55, 0.86, 1.85, lx, 0.56, lz));
    tbWhite.push(
      makeBox(1.68, 0.14, 1.98, lx, 0.18, lz),
      makeBox(1.68, 0.14, 1.98, lx, 1.00, lz)
    );
    tbStone.push(makeBox(1.48, 0.12, 1.76, lx, 1.12, lz));
    tbGold.push(...createGuardianBeastParts(lx, 1.18, lz, -side * Math.PI * 0.5, 1.24, 'kylan'));
  }

  // FIX CH-01: Authentic 3-Tier Dark Cast-Bronze Pagoda Incense Tower (*Tháp hương đồng đen 3 tầng*) atop Terracotta Lotus Basin (ref 09!)
  const towerZ = 11.4;
  tbBatTrang.push(
    makeCylinder(1.18, 1.32, 0.42, 10, 0, 0.28, towerZ),
    makeCylinder(1.04, 1.18, 0.36, 10, 0, 0.66, towerZ)
  );
  // Pair of small white stone guardian elephants flanking the lotus basin foot
  for (const es of [-1, 1]) {
    tbWhite.push(makeBox(0.42, 0.55, 0.68, es * 1.48, 0.36, towerZ + 0.15));
    tbWhite.push(makeCylinder(0.16, 0.18, 0.38, 8, es * 1.48, 0.68, towerZ + 0.45, 0.35));
  }
  // 3-Tier dark bronze incense tower shaft + 3 stacked curved bronze pagoda eaves + gourd finial (NO glowing orb!)
  tbBronze.push(makeCylinder(0.46, 0.58, 2.85, 8, 0, 2.25, towerZ));
  for (let tier = 0; tier < 3; tier++) {
    const eaveW = 1.65 - tier * 0.26;
    const eaveY = 1.85 + tier * 0.78;
    const tCap = createVietnameseCurvedRoofGeometry(eaveW, eaveW, eaveW * 0.48, eaveW * 0.48, 0.46, 0.18);
    tCap.translate(0, eaveY, towerZ);
    tbBronze.push(tCap);
  }
  tbBronze.push(...createLotusFinialParts(0, 3.88, towerZ, 0.85));
  const towerSmokePos = new THREE.Vector3(0, 4.45, towerZ)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), tbRotY)
    .add(new THREE.Vector3(tbX, tbY, tbZ));
  smokeSources.push({ x: towerSmokePos.x, y: towerSmokePos.y, z: towerSmokePos.z, scale: 1.15 });

  // 5-bay 20m x 13m crimson columned hall (lowerH = 4.4m) with open front *cửa bức bàn* doors
  const tbH = 4.4;
  for (const colX of [-8.8, -5.2, -1.8, 1.8, 5.2, 8.8]) {
    for (const colZ of [-5.2, 5.2]) {
      tbCrimson.push(makeCylinder(0.22, 0.26, tbH, 10, colX, tbFloorY + tbH * 0.5, colZ));
      tbStone.push(makeCylinder(0.36, 0.42, 0.30, 10, colX, tbFloorY + 0.15, colZ));
    }
  }
  tbWood.push(makeBox(0.32, tbH * 0.88, 10.0, -8.5, tbFloorY + tbH * 0.44, 0));
  tbWood.push(makeBox(0.32, tbH * 0.88, 10.0, 8.5, tbFloorY + tbH * 0.44, 0));
  tbWood.push(makeBox(17.4, tbH * 0.88, 0.34, 0, tbFloorY + tbH * 0.44, -4.9));
  for (const side of [-1, 1]) {
    tbWood.push(makeBox(5.2, tbH * 0.86, 0.24, side * 5.8, tbFloorY + tbH * 0.43, 4.75));
    // Swinging open *cửa bức bàn* sanctuary doors with carved frame rails, vertical lattice mullions & embossed golden Thọ medallion
    tbWood.push(makeBox(1.45, tbH * 0.78, 0.14, side * 2.55, tbFloorY + tbH * 0.39, 5.25, side * -0.58));
    for (const railY of [tbFloorY + 0.65, tbFloorY + 1.75, tbFloorY + 2.85]) {
      tbWood.push(makeBox(1.48, 0.10, 0.20, side * 2.55, railY, 5.25, side * -0.58));
    }
    for (let m = -2; m <= 2; m++) {
      tbWood.push(makeBox(0.05, 1.02, 0.18, side * 2.55 + m * 0.24, tbFloorY + 2.30, 5.25, side * -0.58));
    }
    tbGold.push(makeCylinder(0.18, 0.18, 0.06, 8, side * 2.55, tbFloorY + 2.05, 5.33, Math.PI * 0.5, 0, side * -0.58));
    // Eave lanterns
    tbLantern.push(createRibbedLanternShellGeometry(0.24, 0.36, 10, 6).translate(side * 4.2, tbFloorY + tbH - 0.52, 5.45));
    tbCore.push(createLanternCoreGeometry(0.14, 0.22).translate(side * 4.2, tbFloorY + tbH - 0.52, 5.45));
  }
  // Interior Three-Jewels golden Buddhist altar + 3 Seated Golden Tam Thế Phật Statues on Lotus Thrones + Hanging Pierced Cửa Võng (`HV-D12`) & Ancient Stone Lanterns (`HV-NEW-MB-12`)
  tbGold.push(...createCuaVongParts(0, tbFloorY + tbH - 0.68, 2.2, 3.6, 0.88, 0, 'long_phung'));
  tbStone.push(
    ...createAncientStoneLanternParts(-6.2, 0.15, 9.8, 0.92),
    ...createAncientStoneLanternParts(6.2, 0.15, 9.8, 0.92)
  );
  tagMotifIds(group, [
    'HV-A04', 'HV-A06', 'HV-B03', 'HV-C01', 'HV-C02', 'HV-C03', 'HV-C06',
    'HV-D01', 'HV-D02', 'HV-D12', 'HV-D13', 'HV-D15', 'HV-E07', 'HV-I01',
    'HV-I02', 'HV-J04', 'HV-NEW-MB-08', 'HV-NEW-MB-11', 'HV-NEW-MB-12'
  ]);
  // + Sculpted Nine-Dragon Tòa Cửu Long Shrine, Fore-Altar Hương Án, Bronze Gia Trì Bell & Kneeling Mats (ref 121_chua_viet_nam_chinh_dien_tam_bao.jpg!)
  tbCrimson.push(makeBox(6.8, 1.25, 1.65, 0, tbFloorY + 0.625, -2.8));
  tbGold.push(makeBox(7.0, 0.18, 1.82, 0, tbFloorY + 1.28, -2.8));
  for (const bx of [-2.1, 0, 2.1]) {
    tbGold.push(
      makeCylinder(0.46, 0.54, 0.24, 8, bx, tbFloorY + 1.48, -2.8),
      new THREE.ConeGeometry(0.38, 0.92, 7).translate(bx, tbFloorY + 2.05, -2.8),
      new THREE.SphereGeometry(0.18, 7, 5).translate(bx, tbFloorY + 2.62, -2.8)
    );
  }
  // Fore-altar *Hương Án* table + sculpted circular Nine-Dragon *Tòa Cửu Long* canopy + kneeling meditation cushions (*bồ đoàn*)
  tbCrimson.push(makeBox(3.4, 0.96, 1.15, 0, tbFloorY + 0.48, -0.85));
  tbGold.push(
    makeBox(3.55, 0.12, 1.26, 0, tbFloorY + 0.98, -0.85),
    new THREE.TorusGeometry(0.54, 0.085, 5, 8, Math.PI * 1.4).translate(0, tbFloorY + 1.56, -0.85),
    makeCylinder(0.08, 0.10, 0.46, 6, 0, tbFloorY + 1.32, -0.85)
  );
  for (const mx of [-1.6, 0.0, 1.6]) {
    tbCrimson.push(makeCylinder(0.42, 0.44, 0.12, 10, mx, tbFloorY + 0.06, 1.25));
  }
  // Pierced golden Cửa Võng valance draped across central front columns + vertical gilded Câu Đối couplet boards + 2 Stone Cây Hương Pillars & Eave Brackets
  tbGold.push(makeBox(3.4, 0.58, 0.12, 0, tbFloorY + tbH - 0.55, 5.22));
  for (const cdX of [-1.8, 1.8]) {
    tbCrimson.push(makeBox(0.34, 2.75, 0.08, cdX, tbFloorY + 2.25, 5.48));
    tbGold.push(makeBox(0.22, 2.45, 0.10, cdX, tbFloorY + 2.25, 5.50));
  }
  for (const chSide of [-4.8, 4.8]) {
    tbStone.push(
      makeBox(0.65, 0.28, 0.65, chSide, 0.22, 11.4),
      makeCylinder(0.14, 0.18, 1.85, 6, chSide, 1.28, 11.4),
      makeBox(0.58, 0.42, 0.58, chSide, 2.38, 11.4)
    );
  }
  for (const colX of [-8.8, -5.2, -1.8, 1.8, 5.2, 8.8]) {
    tbWood.push(makeBox(0.16, 0.38, 0.95, colX, tbFloorY + tbH - 0.28, 5.65, 0.35));
  }
  tbWood.push(makeBox(18.6, 0.32, 10.8, 0, tbFloorY + tbH - 0.08, 0));

  // Double-tier curved mossy terracotta roof (*ngói mũi hài*) reaching ~12.5m total height
  const tbRoof1 = createVietnameseCurvedRoofGeometry(21.4, 14.2, 14.8, 7.6, 2.65, 0.46);
  tbRoof1.translate(0, tbFloorY + tbH + 0.02, 0);
  tbRoof.push(tbRoof1);

  // Open dark-wood vertical slatted louver *cổ diêm* (replaces solid red box!) + centered Hương Thiên Bảo Sát plaque
  const tbUpY = tbFloorY + tbH + 1.85;
  const tbUpH = 1.95;
  tbVoid.push(makeBox(12.9, tbUpH * 0.88, 5.5, 0, tbUpY + tbUpH * 0.5, 0));
  tbWood.push(
    makeBox(13.8, 0.20, 6.4, 0, tbUpY + 0.10, 0),
    makeBox(14.0, 0.24, 6.6, 0, tbUpY + tbUpH - 0.08, 0)
  );
  // Corner & bay dark-wood posts + dense vertical slatted timber louvers on all 4 sides
  for (const cxOff of [-6.7, -3.35, 3.35, 6.7]) {
    for (const czOff of [-3.05, 3.05]) {
      tbWood.push(makeBox(0.24, tbUpH, 0.24, cxOff, tbUpY + tbUpH * 0.5, czOff));
    }
  }
  for (let lx = -6.3; lx <= 6.31; lx += 0.42) {
    // Keep front center open for the "香天寶刹 — HƯƠNG THIÊN BẢO SÁT" plaque
    if (Math.abs(lx) > 2.05) {
      tbWood.push(makeBox(0.09, tbUpH * 0.86, 0.12, lx, tbUpY + tbUpH * 0.5, 3.06));
    }
    tbWood.push(makeBox(0.09, tbUpH * 0.86, 0.12, lx, tbUpY + tbUpH * 0.5, -3.06));
  }
  for (let lz = -2.7; lz <= 2.71; lz += 0.45) {
    for (const xSide of [-1, 1]) {
      tbWood.push(makeBox(0.12, tbUpH * 0.86, 0.09, xSide * 6.72, tbUpY + tbUpH * 0.5, lz));
    }
  }

  const tbRoof2 = createHueImperialHipRoofGeometry(16.6, 9.8, 8.2, 0.38, 2.85, 0.40, 10, 6, false);
  tbRoof2.translate(0, tbUpY + tbUpH + 0.02, 0);
  tbRoof.push(tbRoof2);

  // FIX CH-02: Plain mossy grey plaster roof ridge with twin curved *kìm nóc* scrolls ONLY (NO golden dragons atop Thiên Trù — ref 09, 78!)
  const tbRidgeY = tbUpY + tbUpH + 2.90;
  tbStone.push(makeBox(8.2, 0.28, 0.28, 0, tbRidgeY, 0));
  for (const ks of [-1, 1]) {
    const kim = new THREE.TorusGeometry(0.32, 0.10, 5, 8, Math.PI * 1.4);
    kim.rotateZ(ks > 0 ? 0.3 : Math.PI - 0.3);
    kim.translate(ks * 4.02, tbRidgeY + 0.26, 0);
    tbStone.push(kim);
  }

  // Courtyard bronze censer on upper dais + GPU incense smoke
  const tbCenserLocal = new THREE.Vector3(0, tbFloorY, 6.1);
  const tbCenser = createBronzeIncenseTripodParts(tbCenserLocal.x, tbCenserLocal.y, tbCenserLocal.z, 1.15);
  tbStone.push(...tbCenser.limestoneParts);
  tbBronze.push(...tbCenser.bronzeParts);
  tbGold.push(...tbCenser.goldParts);
  const tbSmokePos = new THREE.Vector3(tbCenserLocal.x, tbCenser.smokeY, tbCenserLocal.z)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), tbRotY)
    .add(new THREE.Vector3(tbX, tbY, tbZ));
  smokeSources.push({ x: tbSmokePos.x, y: tbSmokePos.y, z: tbSmokePos.z, scale: 1.05 });

  const applyTb = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(tbRotY);
      g.translate(tbX, tbY, tbZ);
      dst.push(g);
    }
  };
  applyTb(tbStone, stoneParts);
  applyTb(tbBatTrang, batTrangParts);
  applyTb(tbWhite, whitePlasterParts);
  applyTb(tbCrimson, crimsonParts);
  applyTb(tbWood, woodParts);
  applyTb(tbRoof, roofParts);
  applyTb(tbGold, goldParts);
  applyTb(tbBronze, bronzeParts);
  applyTb(tbLantern, lanternParts);
  applyTb(tbCore, lanternCoreParts);
  applyTb(tbVoid, voidParts);

  // FIX CH-02: Traditional right-to-left Han calligraphy "刹 寶 天 香" on aged gold plaque (ref 09!)
  const tbPlaquePos = new THREE.Vector3(0, tbUpY + tbUpH * 0.52, 3.16)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), tbRotY)
    .add(new THREE.Vector3(tbX, tbY, tbZ));
  const tbPlaque = createSignagePlaqueMesh(
    { text: '刹 寶 天 香', subText: 'HƯƠNG THIÊN BẢO SÁT', style: 'stone', bgColor: '#d4a62a', textColor: '#1a1510', borderColor: '#6e4e18', width: 3.9, height: 1.15, depth: 0.16 },
    ctx
  );
  tbPlaque.name = 'ThienTruTamBaoPlaque';
  tbPlaque.position.copy(tbPlaquePos);
  tbPlaque.rotation.y = tbRotY;
  group.add(tbPlaque);

  // Bảo Tháp Viên Công (17th-century carved terracotta brick stupa beside Điện Tam Bảo)
  const vcX = 224.0;
  const vcZ = -166.0;
  const vcY = ctx.getHeight(vcX, vcZ);
  stoneParts.push(makeBox(4.4, 3.8, 4.4, vcX, vcY - 1.2, vcZ));
  let vcCurY = vcY + 0.7;
  for (let tier = 0; tier < 5; tier++) {
    const tw = THREE.MathUtils.lerp(2.85, 1.35, tier / 4);
    const th = THREE.MathUtils.lerp(1.75, 1.15, tier / 4);
    brickParts.push(makeBox(tw, th * 0.72, tw, vcX, vcCurY + th * 0.36, vcZ));
    // Stepped terracotta lotus-petal base moulding + 4 cardinal recessed Buddha niches on tiers 0..2
    brickParts.push(makeBox(tw * 1.10, 0.14, tw * 1.10, vcX, vcCurY + 0.08, vcZ));
    if (tier < 3) {
      const halfSpan = tw * 0.5;
      for (const [nx, nz] of [
        [0, halfSpan + 0.02],
        [0, -halfSpan - 0.02],
        [halfSpan + 0.02, 0],
        [-halfSpan - 0.02, 0]
      ]) {
        const isZ = Math.abs(nz) > Math.abs(nx);
        voidParts.push(
          makeBox(isZ ? tw * 0.32 : 0.10, th * 0.42, isZ ? 0.10 : tw * 0.32, vcX + nx, vcCurY + th * 0.36, vcZ + nz)
        );
        goldParts.push(
          new THREE.ConeGeometry(0.14, 0.28, 6).translate(vcX + nx, vcCurY + th * 0.32, vcZ + nz),
          new THREE.SphereGeometry(0.08, 6, 4).translate(vcX + nx, vcCurY + th * 0.48, vcZ + nz)
        );
      }
    }
    const eave = createVietnameseCurvedRoofGeometry(tw * 1.36, tw * 1.36, tw * 0.92, tw * 0.92, th * 0.42, 0.18);
    eave.translate(vcX, vcCurY + th * 0.70, vcZ);
    brickParts.push(eave);
    // 4 Miniature bronze wind-bells (*phong linh đồng*) hanging from the upturned corners of each stupa eave tier
    const cornerOff = tw * 0.64;
    for (const cxB of [-cornerOff, cornerOff]) {
      for (const czB of [-cornerOff, cornerOff]) {
        bronzeParts.push(new THREE.ConeGeometry(0.055, 0.14, 5).translate(vcX + cxB, vcCurY + th * 0.66, vcZ + czB));
      }
    }
    vcCurY += th;
  }
  goldParts.push(...createLotusFinialParts(vcX, vcCurY, vcZ, 1.25));

  // 4. EXPANDED Động Hương Tích (24m deep cavernous limestone grotto at (226, -202))
  const caveX = 226.0;
  const caveZ = -202.0;
  const caveY = ctx.getHeight(caveX, caveZ);
  const caveRotY = gateRotY;

  const cStone: THREE.BufferGeometry[] = [];
  const cMossy: THREE.BufferGeometry[] = [];
  const cWood: THREE.BufferGeometry[] = [];
  const cVoid: THREE.BufferGeometry[] = [];
  const cLantern: THREE.BufferGeometry[] = [];
  const cLanternCore: THREE.BufferGeometry[] = [];
  const cGold: THREE.BufferGeometry[] = [];
  const cBronze: THREE.BufferGeometry[] = [];
  const cCrimson: THREE.BufferGeometry[] = [];

  // Towering 26m-wide x 18m-high mouth + 24m deep cavernous limestone rock chamber (tight rz = 7.6m overlap, ZERO sky leaks!)
  cStone.push(
    createSculptedRockGeometry(511, 6.8, 10.6, 7.6, 3).translate(-8.4, 7.2, 0.0),
    createSculptedRockGeometry(512, 6.9, 10.8, 7.6, 3).translate(8.6, 7.4, 0.0),
    createSculptedRockGeometry(513, 14.5, 5.5, 8.2, 3).translate(0, 15.0, -0.8)
  );
  // Deep vaulted side & ceiling cavern rock ribs with generous rz = 7.6m overlap to seal all sky gaps
  for (let seg = 1; seg <= 3; seg++) {
    const zOff = -seg * 6.4;
    const wShrink = 1.0 - seg * 0.07;
    cStone.push(
      createSculptedRockGeometry(520 + seg * 3, 5.8, 10.2, 7.6, 2).translate(-9.0 * wShrink, 6.4, zOff),
      createSculptedRockGeometry(521 + seg * 3, 5.8, 10.2, 7.6, 2).translate(9.0 * wShrink, 6.4, zOff),
      createSculptedRockGeometry(522 + seg * 3, 14.0 * wShrink, 5.0, 7.6, 2).translate(0, 13.5 - seg * 0.65, zOff)
    );
  }
  cStone.push(createSculptedRockGeometry(540, 13.6, 11.8, 7.8, 3).translate(0, 6.8, -23.2));
  // Cavern floor extending deeply to z = -22m
  cStone.push(makeBox(16.5, 2.4, 24.0, 0, -0.95, -10.5));
  cVoid.push(makeBox(12.8, 10.2, 0.45, 0, 5.4, -21.8));

  // Sculpted organic stalactites hanging from the cavern arch & vaulted ceiling
  const stalSpecs = [
    [-4.2, 12.4, 1.4, 0.72, 3.2],
    [-1.8, 13.0, 1.6, 0.62, 3.6],
    [1.9, 12.8, 1.5, 0.68, 3.3],
    [4.4, 12.1, 1.3, 0.75, 2.9],
    [-5.2, 11.8, -5.8, 0.82, 3.8],
    [5.4, 11.6, -6.2, 0.78, 3.5],
    [-3.6, 10.8, -12.4, 0.85, 3.9],
    [3.8, 10.6, -13.0, 0.80, 3.6],
    [0.2, 11.2, -16.5, 0.92, 4.1]
  ];
  for (let i = 0; i < stalSpecs.length; i++) {
    const [sx, sy, sz, sr, sh] = stalSpecs[i];
    const stal = createSculptedRockGeometry(550 + i * 7, sr, sh * 0.55, sr, 1);
    stal.translate(sx, sy - sh * 0.45, sz);
    (i % 2 === 0 ? cMossy : cStone).push(stal);
  }

  // FIX CH-03: Towering 6.8m Mossy *Đụn Gạo* (Sacred Rice Mound) conical stalagmite with dense hanging stalactite skirts & lush green vine foliage (ref 52!)
  const dunGaoZ = -6.6;
  cMossy.push(createSculptedRockGeometry(571, 2.75, 3.85, 2.65, 3).translate(0, 3.55, dunGaoZ));
  cMossy.push(createSculptedRockGeometry(574, 1.55, 2.35, 1.48, 2).translate(0, 5.85, dunGaoZ));
  // 16 Hanging limestone stalactite curtains around the lower skirt of Đụn Gạo + lush cascading green vine strands
  for (let v = 0; v < 16; v++) {
    const va = (v / 16) * Math.PI * 2;
    const vineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(va) * 0.65, 6.45, dunGaoZ + Math.sin(va) * 0.65),
      new THREE.Vector3(Math.cos(va) * 1.75, 4.4, dunGaoZ + Math.sin(va) * 1.75),
      new THREE.Vector3(Math.cos(va) * 2.45, 2.3, dunGaoZ + Math.sin(va) * 2.45),
      new THREE.Vector3(Math.cos(va) * 2.60, 0.55, dunGaoZ + Math.sin(va) * 2.60)
    ]);
    cMossy.push(new THREE.TubeGeometry(vineCurve, 8, 0.11, 5, false));
    // Hanging stalactite tip along base rim
    cStone.push(new THREE.ConeGeometry(0.20, 0.95, 5).rotateX(Math.PI).translate(Math.cos(va) * 2.55, 1.45, dunGaoZ + Math.sin(va) * 2.55));
  }
  cMossy.push(createSculptedRockGeometry(572, 1.4, 3.2, 1.3, 2).translate(-5.4, 1.9, -9.2));
  cStone.push(createSculptedRockGeometry(573, 1.3, 2.9, 1.3, 2).translate(5.4, 1.8, -9.6));

  // Pilgrim stone stairs descending into the cavern sanctuary flanked by smooth carved dragon balustrades
  for (let s = 0; s < 10; s++) {
    cStone.push(makeBox(8.8, 1.4, 1.15, 0, -0.25 + (s < 5 ? s * 0.14 : (9 - s) * 0.12), 5.6 - s * 0.95));
  }
  cStone.push(
    ...createCarvedDragonBalustradeParts(-4.2, 0.25, 5.4, -4.2, 0.72, 1.2, 0.82),
    ...createCarvedDragonBalustradeParts(4.2, 0.25, 5.4, 4.2, 0.72, 1.2, 0.82)
  );
  // Hanging mossy karst curtain vines framing the gaping dragon-mouth cave entrance
  for (let cv = 0; cv < 10; cv++) {
    const vx = -5.8 + cv * 1.28;
    const dropLen = 2.6 + (cv % 3) * 1.25;
    const vCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, 12.6 - Math.abs(vx) * 0.18, 2.1),
      new THREE.Vector3(vx + (cv % 2 === 0 ? 0.22 : -0.22), 12.6 - dropLen * 0.5, 2.35),
      new THREE.Vector3(vx, 12.6 - dropLen, 2.18)
    ]);
    cMossy.push(createSmoothTaperedTubeGeometry(vCurve, 7, 4, (t) => 0.11 * (1.0 - t * 0.65)));
  }
  // Iconic named Động Hương Tích calcite formations: Cây Vàng (Golden Pillar), Cây Bạc (Silver-White Pillar) & Bầu Sữa Mẹ + Stone Oil-Lamp Stands & Gold Offerings
  cGold.push(
    createSculptedRockGeometry(581, 0.88, 3.1, 0.85, 2).translate(-4.2, 2.3, -11.8),
    new THREE.CylinderGeometry(0.45, 0.55, 0.16, 8).translate(-4.2, 0.42, -11.2),
    new THREE.CylinderGeometry(0.45, 0.55, 0.16, 8).translate(4.3, 0.42, -11.4)
  );
  for (const lampX of [-4.6, 4.6]) {
    cStone.push(
      makeCylinder(0.16, 0.24, 1.35, 6, lampX, 0.95, 1.4),
      makeCylinder(0.32, 0.18, 0.22, 6, lampX, 1.72, 1.4)
    );
    cLanternCore.push(new THREE.SphereGeometry(0.11, 5, 4).translate(lampX, 1.92, 1.4));
  }
  cStone.push(
    createSculptedRockGeometry(582, 0.82, 2.9, 0.82, 2).translate(4.3, 2.2, -12.0),
    createSculptedRockGeometry(583, 1.25, 1.65, 1.20, 2).translate(-1.4, 10.6, -8.8),
    // Overhanging Lưỡi Rồng (Dragon-Tongue Central Stalactite) & Twin Flanking Dragon-Fang Stalactites at cave mouth
    createSculptedRockGeometry(584, 1.15, 2.85, 1.05, 2).translate(0.0, 12.1, 0.6),
    new THREE.ConeGeometry(0.45, 2.15, 6).rotateX(Math.PI).translate(-2.4, 12.3, 1.1),
    new THREE.ConeGeometry(0.45, 2.15, 6).rotateX(Math.PI).translate(2.4, 12.3, 1.1)
  );
  // Crimson sanctuary pillars with golden bands & vertical *câu đối / cửa võng* filigree panels framing the inner Quan Âm shrine
  for (const ps of [-3.6, 3.6]) {
    cCrimson.push(
      makeCylinder(0.18, 0.20, 5.4, 8, ps, 2.8, -11.6),
      makeBox(0.38, 3.2, 0.10, ps, 3.1, -11.32)
    );
    cGold.push(
      makeCylinder(0.22, 0.22, 0.16, 8, ps, 4.6, -11.6),
      makeCylinder(0.22, 0.22, 0.16, 8, ps, 1.4, -11.6),
      makeBox(0.22, 2.85, 0.12, ps, 3.1, -11.29)
    );
  }

  // Sculpted Green-Stone Quan Âm Bodhisattva (simpleQuanAm + skipHalo — authentic serene stone silhouette!)
  const quanAm = createSculptedDeityParts(0, 0.85, -13.2, 0, 1.65, 'quanam', {
    skipHalo: true,
    simpleQuanAm: true
  });
  cMossy.push(...quanAm.bodyParts);
  cGold.push(...quanAm.accentParts);

  // Dragon-carved wood altar with pierced golden dragon-lotus scrollwork, cabriole legs, 5-cup stand & offerings!
  const dgAltarZ = -3.65;
  cWood.push(makeBox(4.1, 1.15, 1.28, 0, 0.85, dgAltarZ));
  for (const lx of [-1.85, 1.85]) {
    for (const lz of [-0.52, 0.52]) {
      cGold.push(makeCylinder(0.11, 0.14, 1.05, 6, lx, 0.65, dgAltarZ + lz));
    }
  }
  cGold.push(
    makeBox(4.32, 0.14, 1.42, 0, 1.45, dgAltarZ),
    new THREE.TorusGeometry(0.28, 0.045, 5, 8).translate(0, 1.02, dgAltarZ + 0.66),
    new THREE.SphereGeometry(0.12, 6, 4).translate(0, 1.02, dgAltarZ + 0.67),
    new THREE.TorusGeometry(0.22, 0.04, 5, 8, Math.PI * 1.4).translate(-0.78, 1.02, dgAltarZ + 0.66),
    new THREE.TorusGeometry(0.22, 0.04, 5, 8, Math.PI * 1.4).translate(0.78, 1.02, dgAltarZ + 0.66)
  );
  // 5-cup golden ceremonial water stand (*ngai 5 chén nước thờ*) centered on altar top
  cGold.push(makeBox(1.12, 0.08, 0.24, 0, 1.56, dgAltarZ + 0.36));
  for (let cup = -2; cup <= 2; cup++) {
    cGold.push(makeCylinder(0.065, 0.045, 0.11, 6, cup * 0.22, 1.65, dgAltarZ + 0.36));
  }
  // Fruit trays (golden pomelo / oản mounds), red votive candles & ritual flower vases atop Đụn Gạo altar
  for (const side of [-1, 1]) {
    cGold.push(makeCylinder(0.22, 0.30, 0.12, 8, side * 1.25, 1.58, dgAltarZ));
    cGold.push(new THREE.SphereGeometry(0.16, 7, 5).translate(side * 1.25, 1.78, dgAltarZ));
    cCrimson.push(makeCylinder(0.06, 0.07, 0.50, 6, side * 0.72, 1.76, dgAltarZ + 0.24));
    cLanternCore.push(new THREE.SphereGeometry(0.075, 6, 5).translate(side * 0.72, 2.06, dgAltarZ + 0.24));
    cBronze.push(makeCylinder(0.11, 0.14, 0.42, 8, side * 1.72, 1.72, dgAltarZ - 0.18));
  }
  const caveCenser = createBronzeIncenseTripodParts(0, 0.25, -1.85, 1.12);
  cStone.push(...caveCenser.limestoneParts);
  cBronze.push(...caveCenser.bronzeParts);
  cGold.push(...caveCenser.goldParts);
  const caveSmokeWorld = new THREE.Vector3(0, caveCenser.smokeY, -1.85)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), caveRotY)
    .add(new THREE.Vector3(caveX, caveY, caveZ));
  smokeSources.push({ x: caveSmokeWorld.x, y: caveSmokeWorld.y, z: caveSmokeWorld.z, scale: 1.15 });

  // Warm interior shrine PointLight illuminating Đụn Gạo, altar & Quan Âm statue
  const caveLightPos = new THREE.Vector3(0, 4.8, -7.2)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), caveRotY)
    .add(new THREE.Vector3(caveX, caveY, caveZ));
  const caveLight = new THREE.PointLight('#ffbd62', 2.6, 28, 1.4);
  caveLight.position.copy(caveLightPos);
  group.add(caveLight);

  // FIX CH-04: Flush understated limestone rock inscription "洞 一 第 天 南" incised naturally on the left cave wall
  // (removed bulky protruding 3.75×1.82m cliffRockPad box — ref 52_dong_huong_tich_chua_huong.jpg!)
  const cliffLocalPos = new THREE.Vector3(-4.95, 3.95, 1.85);
  const cliffRotLocal = 0.88;
  const browPlaquePos = cliffLocalPos
    .clone()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), caveRotY)
    .add(new THREE.Vector3(caveX, caveY, caveZ));
  const browPlaque = createSignagePlaqueMesh(
    {
      text: '洞 一 第 天 南',
      subText: '佛 陀 彌 阿',
      style: 'stone',
      width: 1.85,
      height: 0.94,
      depth: 0.04
    },
    ctx
  );
  browPlaque.name = 'NamThienDeNhatDongPlaque';
  browPlaque.position.copy(browPlaquePos);
  browPlaque.rotation.y = caveRotY + cliffRotLocal;
  group.add(browPlaque);

  // FIX CH-03: Removed all 7 ahistorical red Hội An lanterns inside Động Hương Tích -> natural warm rear sanctuary rock wash light!
  const rearSanctLightPos = new THREE.Vector3(2.4, 3.8, -14.5)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), caveRotY)
    .add(new THREE.Vector3(caveX, caveY, caveZ));
  const rearSanctLight = new THREE.PointLight('#ffaa4a', 2.4, 24, 1.5);
  rearSanctLight.position.copy(rearSanctLightPos);
  group.add(rearSanctLight);

  const applyCaveTransform = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(caveRotY);
      g.translate(caveX, caveY, caveZ);
      dst.push(g);
    }
  };
  applyCaveTransform(cStone, stoneParts);
  applyCaveTransform(cMossy, mossyRockParts);
  applyCaveTransform(cWood, woodParts);
  applyCaveTransform(cVoid, voidParts);
  applyCaveTransform(cLantern, lanternParts);
  applyCaveTransform(cLanternCore, lanternCoreParts);
  applyCaveTransform(cGold, goldParts);
  applyCaveTransform(cBronze, bronzeParts);
  applyCaveTransform(cCrimson, crimsonParts);

  // 5. White *Hoa Mơ* Apricot Blossom Trees flanking the pilgrim stairs between Tam Quan & Động Hương Tích
  const apricotPositions = [
    [206.5, -173.0],
    [216.0, -175.0],
    [209.5, -193.0],
    [223.5, -187.0],
    [217.5, -197.5],
    [231.0, -191.5]
  ];
  for (let i = 0; i < apricotPositions.length; i++) {
    const [ax, az] = apricotPositions[i];
    const ay = ctx.getHeight(ax, az);
    const trunkH = 3.2 + (i % 3) * 0.55;
    barkParts.push(makeCylinder(0.14, 0.24, trunkH, 7, ax, ay + trunkH * 0.5, az));
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + i * 0.6;
      const bx = ax + Math.cos(ba) * 1.25;
      const bz = az + Math.sin(ba) * 1.25;
      const by = ay + trunkH + 0.55 + (b % 2) * 0.45;
      const limb = makeCylinder(0.06, 0.10, 1.5, 5, 0, 0, 0);
      limb.rotateZ(-0.85);
      limb.rotateY(ba);
      limb.translate(ax + Math.cos(ba) * 0.65, ay + trunkH - 0.15, az + Math.sin(ba) * 0.65);
      barkParts.push(limb);
      // Round 64: Delicate crossed botanical leafAtlas apricot-blossom sprays (replaces solid white plaster blobs!)
      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2 + b * 0.7 + i * 0.5;
        const card = new THREE.PlaneGeometry(1.55 + (c % 2) * 0.35, 1.35 + (c % 2) * 0.28);
        card.rotateX((c % 2 === 0 ? 1 : -1) * 0.32);
        card.rotateZ(((c % 3) - 1) * 0.18);
        card.rotateY(ca);
        card.translate(bx + Math.cos(ca) * 0.28, by + ((c % 3) - 1) * 0.22, bz + Math.sin(ca) * 0.28);
        apricotBlossomParts.push(paintPart(card, '#f8ece6'));
      }
    }
    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2 + i * 0.8;
      const card = new THREE.PlaneGeometry(1.95 + (c % 3) * 0.28, 1.65 + (c % 2) * 0.25);
      card.rotateX((c % 2 === 0 ? 1 : -1) * 0.28);
      card.rotateZ(((c % 3) - 1) * 0.16);
      card.rotateY(ca);
      card.translate(ax + Math.cos(ca) * 0.36, ay + trunkH + 1.15 + ((c % 3) - 1) * 0.25, az + Math.sin(ca) * 0.36);
      apricotBlossomParts.push(paintPart(card, '#f8ece6'));
    }
  }

  // 6. FIX Bug B5: 48 Green Notched Water Lily Pads + Multi-Petal Magenta/Pink Water Lilies along Suối Yến
  const lilyPadParts: THREE.BufferGeometry[] = [];
  const lilyFlowerParts: THREE.BufferGeometry[] = [];
  const randLily = mulberry32(195180);
  for (let i = 0; i < 48; i++) {
    const lz = -212.0 + randLily() * 75.0;
    const riverCx = 186.0 + 5.5 * Math.sin((lz + 180.0) * 0.045);
    const side = randLily() > 0.5 ? 1 : -1;
    const lx = riverCx + side * (3.6 + randLily() * 3.6);
    const padRot = randLily() * Math.PI * 2;
    const padScale = 0.85 + randLily() * 0.35;

    // Dedicated green notched lotus/lily pad (no longer pushed to woodParts!)
    const pad = createNotchedLotusPadGeometry(0.42 * padScale, 8);
    pad.rotateY(padRot);
    pad.translate(lx, 0.025, lz);
    lilyPadParts.push(pad);

    // Multi-petal blooming water lily (outer 6 splayed petals + inner 5 upright petals + golden center)
    const fScale = 0.85 + randLily() * 0.32;
    for (let p = 0; p < 6; p++) {
      const pa = padRot + (p / 6) * Math.PI * 2;
      const pet = new THREE.ConeGeometry(0.065 * fScale, 0.22 * fScale, 4);
      pet.scale(1.0, 1.0, 0.42);
      pet.rotateX(0.95);
      pet.rotateY(pa);
      pet.translate(lx + Math.sin(pa) * 0.10 * fScale, 0.10, lz + Math.cos(pa) * 0.10 * fScale);
      lilyFlowerParts.push(pet);
    }
    for (let p = 0; p < 5; p++) {
      const pa = padRot + 0.35 + (p / 5) * Math.PI * 2;
      const pet = new THREE.ConeGeometry(0.052 * fScale, 0.19 * fScale, 4);
      pet.scale(1.0, 1.0, 0.42);
      pet.rotateX(0.45);
      pet.rotateY(pa);
      pet.translate(lx + Math.sin(pa) * 0.05 * fScale, 0.14, lz + Math.cos(pa) * 0.05 * fScale);
      lilyFlowerParts.push(pet);
    }
    goldParts.push(new THREE.SphereGeometry(0.05 * fScale, 6, 5).translate(lx, 0.14, lz));
  }

  // 7. Major Chùa Hương Scenic Landscape Overhaul:
  //    (a) Hương Sơn Limestone Karst Amphitheater (*99 Ngọn Núi Hương Sơn*) framing Suối Yến & Động Hương Tích
  //    (b) Blooming Crimson *Hoa Gạo* (Kapok) Trees overhanging Suối Yến & Cầu Hội
  //    (c) Ancient Mossy Village Banyan (*Cây Đa Bến Đục / Thiên Trù*)
  //    (d) Hương Sơn Scenic Cable Car (*Cáp Treo Chùa Hương*) linking Thiên Trù valley up to Động Hương Tích ridge
  //    (e) Suối Yến Emerald Riverbank Reed Clumps
  const scenicColoredParts: THREE.BufferGeometry[] = [];
  const cableSteelParts: THREE.BufferGeometry[] = [];
  const karstAmphitheater: Array<[number, number, number, number, number]> = [
    [160, -186, 13.5, 38, 1.8],
    [165, -236, 14.5, 44, -1.5],
    [208, -252, 16.0, 52, 1.2],
    [252, -244, 14.0, 46, -1.2],
    [278, -188, 13.0, 40, -1.0]
  ];
  for (let k = 0; k < karstAmphitheater.length; k++) {
    const [kx, kz, kr, kh, lean] = karstAmphitheater[k];
    const ky = ctx.getHeight(kx, kz) - 3.2;
    // Stratified limestone karst spire with rugged craggy ledges (replaces smooth pill rock)
    const rockH = kh * 1.18;
    const peak = createHaLongKarstGeometry(740 + k * 23, kr * 0.92, rockH, lean * 1.4, (k % 2 === 0 ? 1 : -1) * 1.1);
    peak.translate(kx, ky, kz);
    mossyRockParts.push(peak);
    // Flanking craggy limestone shoulder buttresses for authentic multi-tiered Hương Sơn silhouettes
    for (let s = 0; s < 2; s++) {
      const sa = k * 1.7 + s * 2.4;
      const buttressH = rockH * (0.42 + s * 0.16);
      const buttress = createHaLongKarstGeometry(760 + k * 13 + s * 5, kr * 0.52, buttressH, Math.cos(sa) * 1.2, Math.sin(sa) * 1.2);
      buttress.translate(kx + Math.cos(sa) * kr * 0.55, ky - 0.8, kz + Math.sin(sa) * kr * 0.55);
      mossyRockParts.push(buttress);
    }
  }

  // Iconic Crimson-Blossoming *Hoa Gạo* (Kapok) Trees flanking dry Suối Yến banks & Cầu Hội Bridge (100% clear of river water & POI 09 sightline!)
  const kapokCoords: Array<[number, number, number]> = [
    [168.5, -148.0, 1.05],
    [197.5, -134.5, 1.02],
    [173.5, -162.0, 0.98],
    [223.5, -168.5, 1.08],
    [174.5, -188.0, 1.04],
    [196.5, -196.0, 1.00]
  ];
  for (let i = 0; i < kapokCoords.length; i++) {
    const [kx, kz, ks] = kapokCoords[i];
    const ky = ctx.getHeight(kx, kz) - 0.2;
    const h = 8.4 * ks;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(kx, ky, kz),
      new THREE.Vector3(kx + (i % 2 === 0 ? 0.45 : -0.45), ky + h * 0.45, kz + 0.25),
      new THREE.Vector3(kx + (i % 2 === 0 ? 0.95 : -0.95), ky + h, kz - 0.15)
    ]);
    barkParts.push(createSmoothTaperedTubeGeometry(tCurve, 10, 7, (t) => (0.42 * (1.0 - t * 0.62)) * ks));
    // Characteristic tiered horizontal kapok limbs loaded with blazing red *hoa gạo* flower clusters
    for (let tier = 0; tier < 2; tier++) {
      const origin = tCurve.getPoint(0.62 + tier * 0.30);
      const count = 4;
      for (let b = 0; b < count; b++) {
        const ba = (b / count) * Math.PI * 2 + tier * 0.78 + i * 0.5;
        const bLen = (3.4 - tier * 0.75) * ks;
        const bCurve = new THREE.CatmullRomCurve3([
          origin.clone(),
          new THREE.Vector3(origin.x + Math.cos(ba) * bLen * 0.55, origin.y + 0.35 * ks, origin.z + Math.sin(ba) * bLen * 0.55),
          new THREE.Vector3(origin.x + Math.cos(ba) * bLen, origin.y + 0.75 * ks, origin.z + Math.sin(ba) * bLen)
        ]);
        barkParts.push(createSmoothTaperedTubeGeometry(bCurve, 6, 5, (t) => (0.14 * (1.0 - t * 0.7)) * ks));
        const tip = bCurve.getPoint(0.88);
        const midPt = bCurve.getPoint(0.62);
        // Refined organic blossom & botanical leaf-card spray (replaces chunky flat blobs!)
        const palette = ['#c4261c', '#d83e28', '#b01e18', '#2a5422', '#35682a'];
        for (let cl = 0; cl < 5; cl++) {
          const ca = (cl / 5) * Math.PI * 2 + b * 0.9 + tier * 1.3;
          const cr = (cl === 0 ? 0.12 : 0.30 + (cl % 3) * 0.18) * ks;
          const cy = (cl === 0 ? 0.24 : 0.08 + (cl % 3) * 0.10) * ks;
          const rCluster = (cl === 0 ? 0.32 : 0.20 + (cl % 2) * 0.08) * ks;
          const anchor = cl >= 4 ? midPt : tip;
          const bloom = createSculptedRockGeometry(
            850 + i * 29 + tier * 11 + b * 7 + cl,
            rCluster,
            rCluster * 0.58,
            rCluster * 0.85,
            0
          );
          bloom.translate(
            anchor.x + Math.cos(ca) * cr,
            anchor.y + cy,
            anchor.z + Math.sin(ca) * cr
          );
          scenicColoredParts.push(paintPart(bloom, palette[(cl + b + tier) % palette.length]));
        }
      }
    }
    // Note: Kapok botanical leaf-atlas cards are appended below after hsFoliageParts is initialized (alpha-tested, zero opaque planes!)
  }

  // Monumental Ancient Banyan tucked to West flank of Thiên Trù steps (clear of grand temple facade!)
  const chuaBanyan = createRealisticAncientBanyanParts(195.8, ctx.getHeight(195.8, -178.0), -178.0, 0.78, 6102, {
    boughCount: 5,
    propRootCount: 5,
    danglingRootCount: 12,
    canopyDensity: 0.92,
    getHeight: ctx.getHeight
  });
  barkParts.push(...chuaBanyan.barkParts);
  scenicColoredParts.push(...chuaBanyan.canopyParts);

  // Lush Botanical Hương Sơn Mountain Forest (*Rừng Hương Sơn*) cloaking the smooth bare hillside around Chùa Thiên Trù & Động Hương Tích!
  const hsFoliageParts: THREE.BufferGeometry[] = [];
  const appendHsCanopyCluster = (fx: number, fy: number, fz: number, rad: number, count: number, seed: number) => {
    for (let c = 0; c < count; c++) {
      const ca = (c / count) * Math.PI * 2 + seed * 0.7;
      const cardW = rad * (0.90 + (c % 3) * 0.24);
      const cardH = rad * (0.82 + (c % 2) * 0.22);
      const card = new THREE.PlaneGeometry(cardW, cardH);
      card.rotateX((c % 2 === 0 ? 1 : -1) * (0.30 + (c % 3) * 0.16));
      card.rotateZ(((c % 5) - 2) * 0.16);
      card.rotateY(ca);
      card.translate(
        fx + Math.cos(ca) * rad * 0.30,
        fy + ((c % 3) - 1) * rad * 0.24,
        fz + Math.sin(ca) * rad * 0.30
      );
      hsFoliageParts.push(paintPart(card, c % 2 === 0 ? '#3f7c2c' : '#326824'));
    }
  };
  const hsForestTrees: Array<[number, number, number]> = [
    // Round 84: Relocated all Suối Yến water-submerged & POI-09 sightline-blocking trees onto dry West Hương Sơn bank (x=172..180) & East temple hillside flanks (x=220..235), opening an unobstructed emerald water-mirror view of Chùa Thiên Trù!
    [173.5, -158.0, 1.15],
    [175.0, -168.5, 1.20],
    [176.5, -179.0, 1.25],
    [196.0, -186.5, 1.30],
    [199.5, -194.0, 1.35],
    [221.5, -161.0, 1.15],
    [225.5, -165.5, 1.25],
    [228.5, -172.0, 1.30],
    [231.0, -181.0, 1.35],
    [227.5, -190.5, 1.40],
    [219.5, -157.5, 0.95],
    [178.0, -152.5, 0.95],
    // Dense green forest collar behind Chùa Thiên Trù climbing up toward Động Hương Tích karst ridge!
    [204.0, -196.0, 1.45],
    [214.0, -199.0, 1.50],
    [223.5, -197.0, 1.45],
    [234.0, -192.0, 1.40],
    [177.5, -191.0, 1.35],
    [175.5, -174.0, 1.25],
    // Clinging hillside bushes & mossy karst outcrops along the dry East temple hill face
    [221.0, -166.5, 0.78],
    [225.0, -158.5, 0.85],
    [232.0, -162.5, 0.95]
  ];
  hsForestTrees.forEach(([tx, tz, ts], idx) => {
    const rawY = ctx.getHeight(tx, tz);
    if (rawY < 0.35) return; // Never plant forest trees inside Suối Yến stream water (y = 0)
    const ty = rawY - 0.35;
    const h = 4.6 * ts;
    barkParts.push(makeCylinder(0.14 * ts, 0.24 * ts, h, 5, tx, ty + h * 0.5, tz, (idx % 2 === 0 ? 1 : -1) * 0.06, 0, (idx % 3 - 1) * 0.05));
    appendHsCanopyCluster(tx, ty + h * 0.92, tz, 2.9 * ts, 7, 920 + idx * 17);
    if (ts > 1.1) {
      appendHsCanopyCluster(tx + (idx % 2 === 0 ? 1.1 : -1.1), ty + h * 0.62, tz + 0.6, 2.2 * ts, 5, 970 + idx * 13);
    }
  });
  // Round 64 1:1 Real-Photo Upgrade (ref 09_chua_huong_suoi_yen.jpg): Dense emerald mountain jungle
  // carpeting the 5 Hương Sơn limestone karst peaks from lower slopes to summit crowns (replaces sparse grey cones!)
  for (let k = 0; k < karstAmphitheater.length; k++) {
    const [kx, kz, kr, kh, lean] = karstAmphitheater[k];
    const ky = ctx.getHeight(kx, kz) - 3.2;
    const rockH = kh * 1.18;
    for (let f = 0; f < 14; f++) {
      const fa = (f / 14) * Math.PI * 2 + k * 0.9;
      const fracH = 0.22 + (f / 13) * 0.72;
      const taper = Math.max(0.24, 1.0 - fracH * 0.72);
      const rOff = kr * taper * (0.58 + (f % 2) * 0.16);
      appendHsCanopyCluster(
        kx + Math.cos(fa) * rOff + lean * fracH,
        ky + rockH * fracH,
        kz + Math.sin(fa) * rOff,
        4.6 + (f % 3) * 1.15,
        5,
        1100 + k * 23 + f * 7
      );
    }
    // Summit emerald jungle crest
    appendHsCanopyCluster(kx + lean * 0.92, ky + rockH * 0.96, kz, kr * 0.42, 6, 1300 + k * 19);
  }
  // Round 77 1:1 Craft Upgrade: Clothe the bare Động Hương Tích limestone dome (226, -202) behind Gác Chuông
  // in lush Hương Sơn emerald mountain jungle + frame the foreground Thiên Trù hillside with tropical shrubs & stone steps
  const caveTopY = ctx.getHeight(caveX, caveZ);
  for (let d = 0; d < 18; d++) {
    const da = (d / 18) * Math.PI * 2 + 0.35;
    const ringFrac = d < 6 ? 0.38 : d < 12 ? 0.72 : 1.02;
    const dr = 12.8 * ringFrac;
    const dy = caveTopY + (d < 6 ? 18.5 : d < 12 ? 14.2 : 9.8) + (d % 3) * 1.15;
    appendHsCanopyCluster(
      caveX + Math.cos(da) * dr,
      dy,
      caveZ + Math.sin(da) * dr,
      3.9 + (d % 3) * 0.85,
      5,
      1420 + d * 13
    );
  }
  // Summit emerald crown directly capping Động Hương Tích behind Gác Chuông
  appendHsCanopyCluster(caveX - 1.5, caveTopY + 21.0, caveZ + 1.2, 5.4, 6, 1690);
  appendHsCanopyCluster(caveX + 3.2, caveTopY + 20.2, caveZ - 1.8, 4.8, 6, 1707);

  // Foreground hillside lush tropical shrubs flanking the Thiên Trù pilgrimage approach (keeping center sightline open)
  const fgHillShrubs: Array<[number, number, number]> = [
    [194.2, -157.5, 1.85],
    [195.4, -159.5, 2.05],
    [196.8, -161.8, 2.15],
    [198.4, -164.2, 2.25],
    [193.5, -161.0, 2.35],
    [195.2, -164.5, 2.45],
    [201.5, -157.2, 1.95],
    [203.2, -159.0, 2.15],
    [205.4, -161.2, 2.25],
    [207.8, -163.0, 2.35],
    [210.8, -164.4, 2.40],
    [214.5, -165.5, 2.50],
    [200.5, -155.8, 1.85],
    [204.2, -156.8, 2.15],
    // Round 106: Cloak the bald dark-green Tam Quan staircase hillside slopes (along lz=7..22, offset ±5.8..10.5 from gateX/gateZ)
  ];
  // Compute exact world coordinates along BOTH flanks of the grand Tam Quan pilgrimage staircase (strictly outside stair width!)
  for (let side of [-1, 1] as const) {
    for (let row = 0; row < 5; row++) {
      const lz = 8.5 + row * 3.1;
      const lat = side * (6.2 + (row % 2) * 2.1);
      const sx = gateX + lz * sinG + lat * cosG;
      const sz = gateZ + lz * cosG - lat * sinG;
      fgHillShrubs.push([sx, sz, 2.75 + (row % 3) * 0.45]);
      // Secondary outer hillside bush filling the wide lower dark-green flank
      const latOut = side * (9.2 + (row % 2) * 1.6);
      const ox = gateX + (lz + 1.2) * sinG + latOut * cosG;
      const oz = gateZ + (lz + 1.2) * cosG - latOut * sinG;
      fgHillShrubs.push([ox, oz, 3.15 + (row % 2) * 0.45]);
    }
  }
  fgHillShrubs.forEach(([sx, sz, sRad], idx) => {
    const sy = ctx.getHeight(sx, sz) + 0.85;
    appendHsCanopyCluster(sx, sy, sz, sRad, 5, 1740 + idx * 17);
  });
  // Round 106: Lush botanical leaf-atlas foliage & crimson Hoa Gạo blossoms on all Kapok tree crowns (alpha-tested hsFoliageParts!)
  kapokCoords.forEach(([kx, kz, ks], idx) => {
    const ky = ctx.getHeight(kx, kz) + 8.0 * ks;
    const crownX = kx + (idx % 2 === 0 ? 0.95 : -0.95);
    const crownZ = kz - 0.15;
    for (let kc = 0; kc < 7; kc++) {
      const ka = (kc / 7) * Math.PI * 2 + idx * 0.7;
      const kCard = new THREE.PlaneGeometry(2.55 * ks, 2.05 * ks);
      kCard.rotateX((kc % 2 === 0 ? 1 : -1) * 0.32);
      kCard.rotateY(ka);
      kCard.translate(
        crownX + Math.cos(ka) * 1.65 * ks,
        ky + (kc % 2 === 0 ? 0.45 : -0.35) * ks,
        crownZ + Math.sin(ka) * 1.65 * ks
      );
      hsFoliageParts.push(paintPart(kCard, kc % 2 === 0 ? '#c83424' : '#35682a'));
    }
  });
  // Round 106: Mossy Hương Sơn limestone hillside outcrops & 4 flanking mountain forest saplings along the Tam Quan stair embankments
  for (let side of [-1, 1] as const) {
    for (let bi = 0; bi < 4; bi++) {
      const lz = 9.5 + bi * 3.8;
      const lat = side * (6.6 + (bi % 2) * 2.2);
      const bx = gateX + lz * sinG + lat * cosG;
      const bz = gateZ + lz * cosG - lat * sinG;
      const by = ctx.getHeight(bx, bz);
      const bs = 1.35 + (bi % 2) * 0.30;
      const rock = createSculptedRockGeometry(9810 + (side > 0 ? 50 : 0) + bi * 19, bs * 1.4, bs * 0.82, bs * 1.2, 2);
      rock.rotateY(bi * 0.85 + side);
      rock.translate(bx, by + bs * 0.22, bz);
      stoneParts.push(rock);
    }
    for (let ti = 0; ti < 2; ti++) {
      const lz = 11.0 + ti * 6.5;
      const lat = side * (9.4 + ti * 1.1);
      const tx = gateX + lz * sinG + lat * cosG;
      const tz = gateZ + lz * cosG - lat * sinG;
      const ts = 0.88 + ti * 0.12;
      const ty = ctx.getHeight(tx, tz) - 0.65;
      const h = 4.1 * ts;
      barkParts.push(makeCylinder(0.12 * ts, 0.22 * ts, h, 5, tx, ty + h * 0.5, tz, 0.05 * side, 0, -0.05));
      appendHsCanopyCluster(tx, ty + h * 0.90, tz, 2.75 * ts, 6, 9910 + (side > 0 ? 30 : 0) + ti * 13);
      appendHsCanopyCluster(tx + 0.7 * side, ty + h * 0.58, tz - 0.4, 2.05 * ts, 4, 9960 + (side > 0 ? 30 : 0) + ti * 17);
    }
  }

  // Historic stepped stone pilgrimage walkway climbing the foreground approach hill toward Chùa Thiên Trù
  for (let st = 0; st < 14; st++) {
    const frac = st / 13;
    const sx = THREE.MathUtils.lerp(196.2, 204.8, frac);
    const sz = THREE.MathUtils.lerp(-157.2, -167.4, frac);
    const sy = ctx.getHeight(sx, sz);
    stoneParts.push(makeBox(3.2, 0.72, 1.25, sx, sy + 0.08, sz, -0.62));
    // Low mossy curb stones flanking each pilgrimage step
    stoneParts.push(
      makeBox(0.36, 0.85, 1.28, sx - 1.38, sy + 0.24, sz - 0.88, -0.62),
      makeBox(0.36, 0.85, 1.28, sx + 1.38, sy + 0.24, sz + 0.88, -0.62)
    );
  }

  const hsFoliageMat = apricotMat;
  addMergedMesh(group, hsFoliageParts, hsFoliageMat, 'ChuaHuongBotanicalForestCanopy', false, true);

  // Riverbank Emerald Reeds & Grass Tufts lining Suối Yến edges (slender fanned blades, no blocky icosahedron blobs)
  const randReed = mulberry32(195999);
  for (let r = 0; r < 42; r++) {
    const rz = -212 + (r / 41) * 76;
    const riverCx = 186.0 + 5.5 * Math.sin((rz + 180.0) * 0.045);
    const side = r % 2 === 0 ? -1 : 1;
    const rx = riverCx + side * (8.2 + randReed() * 2.2);
    const ry = Math.max(-0.08, ctx.getHeight(rx, rz));
    const bladeCount = 5 + (r % 3);
    for (let b = 0; b < bladeCount; b++) {
      const ba = (b / bladeCount) * Math.PI * 2 + randReed() * 0.6;
      const bh = 0.85 + randReed() * 0.75;
      const tilt = 0.12 + randReed() * 0.24;
      const blade = new THREE.ConeGeometry(0.055, bh, 4);
      blade.translate(0, bh * 0.5, 0);
      blade.rotateZ(Math.cos(ba) * tilt);
      blade.rotateX(Math.sin(ba) * tilt);
      blade.translate(
        rx + Math.cos(ba) * (0.12 + randReed() * 0.22),
        ry - 0.12,
        rz + Math.sin(ba) * (0.12 + randReed() * 0.22)
      );
      scenicColoredParts.push(paintPart(blade, (r + b) % 3 === 0 ? '#3c7a30' : '#2a5f26'));
    }
  }

  // Hương Sơn Scenic Cable Car (*Cáp Treo Chùa Hương*) — relocated cleanly onto East valley flank so pylons never block Chùa Thiên Trù!
  const ccPylons: Array<[number, number, number]> = [
    [234.0, -162.0, 14.5],
    [248.0, -212.0, 15.5]
  ];
  const cableTopPts: THREE.Vector3[] = [];
  for (const [px, pz, ph] of ccPylons) {
    const py = ctx.getHeight(px, pz) - 0.5;
    for (const sx of [-1.1, 1.1]) {
      cableSteelParts.push(makeCylinder(0.16, 0.28, ph, 6, px + sx * 0.55, py + ph * 0.5, pz));
    }
    cableSteelParts.push(makeBox(4.8, 0.36, 0.42, px, py + ph - 0.25, pz, -0.58));
    // Twin rotary sheave-wheel pulley banks at pylon crossbeam ends
    for (const pwOff of [-1.9, 1.9]) {
      const wheel = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 8);
      wheel.rotateZ(Math.PI * 0.5);
      wheel.rotateY(-0.58);
      wheel.translate(px + pwOff * Math.cos(-0.58), py + ph - 0.15, pz - pwOff * Math.sin(-0.58));
      cableSteelParts.push(wheel);
    }
    cableTopPts.push(new THREE.Vector3(px, py + ph - 0.1, pz));
  }
  const ccDir = new THREE.Vector3().subVectors(cableTopPts[1], cableTopPts[0]).normalize();
  const ccSide = new THREE.Vector3(-ccDir.z, 0, ccDir.x).normalize();
  for (const sOff of [-1.9, 1.9]) {
    const pA = cableTopPts[0].clone().addScaledVector(ccSide, sOff);
    const pB = cableTopPts[1].clone().addScaledVector(ccSide, sOff);
    const pMid = pA.clone().lerp(pB, 0.5).add(new THREE.Vector3(0, -1.8, 0));
    const cCurve = new THREE.CatmullRomCurve3([pA, pMid, pB]);
    cableSteelParts.push(createSmoothTaperedTubeGeometry(cCurve, 18, 4, () => 0.055));
    // Suspended panoramic cable-car cabins with cable grip clamp & curved hanger arm
    const cabTs = sOff < 0 ? [0.28, 0.72] : [0.50];
    for (const ct of cabTs) {
      const cp = cCurve.getPoint(ct);
      cableSteelParts.push(
        makeBox(0.36, 0.22, 0.26, cp.x, cp.y, cp.z, -0.58),
        makeCylinder(0.05, 0.05, 1.65, 5, cp.x, cp.y - 0.82, cp.z),
        makeBox(0.85, 0.10, 0.14, cp.x, cp.y - 1.56, cp.z, -0.58)
      );
      scenicColoredParts.push(
        paintPart(makeBox(1.85, 1.55, 1.45, cp.x, cp.y - 2.35, cp.z, -0.58), sOff < 0 ? '#c82824' : '#1c6ea4'),
        paintPart(makeBox(1.92, 0.52, 1.52, cp.x, cp.y - 2.15, cp.z, -0.58), '#9cd4e8')
      );
    }
  }
  addMergedMesh(group, scenicColoredParts, pilgrimRobeMat, 'ChuaHuongKapokBanyanAndKarstFoliage', true, true);
  addMergedMesh(group, cableSteelParts, ctx.materials.bronzePatina ?? ctx.materials.darkVoid, 'ChuaHuongCableCarSystem', true, true);

  // 8. CHÙA HƯƠNG & SUỐI YẾN QC EXPANSIONS (Items 170..182 — grounded with retaining skirts on sloped karst!)
  // 170-173. Bến Đục expanded boat-pier pavilion (184, -155.5), mooring bollards & Đền Trình riverside shrine
  const bdY = Math.max(0.45, ctx.getHeight(184, -155.5));
  stoneParts.push(makeBox(5.6, 2.4, 3.8, 184, bdY - 0.88, -155.5));
  for (const dx of [-2.2, 2.2]) {
    for (const dz of [-1.4, 1.4]) {
      woodParts.push(makeCylinder(0.10, 0.12, 2.65, 6, 184 + dx, bdY + 1.6, -155.5 + dz));
    }
    woodParts.push(makeCylinder(0.11, 0.11, 0.72, 6, 184 + dx * 1.4, bdY + 0.36, -151.8));
  }
  roofParts.push(createVietnameseCurvedRoofGeometry(6.4, 4.6, 2.2, 1.0, 1.25, 0.28).translate(184, bdY + 2.9, -155.5));
  // Đền Trình Ngũ Nhạc riverside shrine along Suối Yến bend (198, -166)
  const dtShrineY = Math.max(
    ctx.getHeight(198, -166),
    ctx.getHeight(196, -168),
    ctx.getHeight(200, -168),
    ctx.getHeight(196, -164),
    ctx.getHeight(200, -164)
  );
  stoneParts.push(makeBox(4.4, 3.2, 4.0, 198, dtShrineY - 1.24, -166));
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.4, 1.4]) {
      crimsonParts.push(makeCylinder(0.11, 0.12, 2.75, 6, 198 + dx, dtShrineY + 1.7, -166 + dz));
    }
  }
  roofParts.push(createVietnameseCurvedRoofGeometry(5.2, 4.8, 1.4, 1.0, 1.25, 0.28).translate(198, dtShrineY + 3.05, -166));

  // Wave 17 Real-Photo Architectural Details for Chùa Hương & Suối Yến (castShadow = false, 0 new materials):
  // 1) Đền Trình paired kneeling stone elephants (*Voi đá quỳ chầu*) flanking the riverside entrance
  // 2) Động Hương Tích *Bầu Sữa Mẹ* stone water-catching purification basin & Mountain Guardian stone altar
  // 3) Bến Đục / Suối Yến dock timber mooring cleats with bronze tie-rings
  const chW17Stone: THREE.BufferGeometry[] = [];
  const chW17Wood: THREE.BufferGeometry[] = [];
  const chW17Bronze: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const ex = 198 + side * 2.45;
    const ez = -163.15;
    const ey = Math.max(ctx.getHeight(ex, ez), dtShrineY - 0.15);
    // Skirted pedestal + kneeling stone elephant body, head, curved trunk & ears
    chW17Stone.push(
      makeBox(1.05, 1.6, 1.45, ex, ey - 0.52, ez),
      makeBox(0.68, 0.62, 1.02, ex, ey + 0.58, ez),
      makeBox(0.56, 0.44, 0.46, ex, ey + 0.86, ez + 0.42),
      makeCylinder(0.08, 0.11, 0.56, 6, ex, ey + 0.58, ez + 0.68, 0.32),
      makeBox(0.08, 0.34, 0.26, ex - 0.30, ey + 0.86, ez + 0.36),
      makeBox(0.08, 0.34, 0.26, ex + 0.30, ey + 0.86, ez + 0.36)
    );
  }
  // Động Hương Tích Bầu Sữa Mẹ water-catching stone basin & Sơn Thần offering pedestal (in cave-local space)
  const chW17CaveStone: THREE.BufferGeometry[] = [
    makeCylinder(0.76, 0.62, 0.42, 8, -1.4, 0.42, -8.8),
    new THREE.TorusGeometry(0.72, 0.08, 5, 8).rotateX(Math.PI * 0.5).translate(-1.4, 0.64, -8.8),
    makeBox(1.25, 0.82, 0.72, 4.4, 0.66, 2.2),
    makeBox(1.38, 0.12, 0.84, 4.4, 1.12, 2.2)
  ];
  const chW17CaveBronze: THREE.BufferGeometry[] = [
    makeCylinder(0.20, 0.16, 0.26, 6, 4.4, 1.31, 2.2)
  ];
  for (const g of chW17CaveStone) {
    g.rotateY(caveRotY);
    g.translate(caveX, caveY, caveZ);
    chW17Stone.push(g);
  }
  for (const g of chW17CaveBronze) {
    g.rotateY(caveRotY);
    g.translate(caveX, caveY, caveZ);
    chW17Bronze.push(g);
  }
  // Bến Đục dock mooring bollards & bronze tie-rings
  for (const mx of [180.6, 184.0, 187.4]) {
    chW17Wood.push(makeCylinder(0.11, 0.13, 0.58, 6, mx, 0.74, pierZ + 2.22));
    chW17Bronze.push(new THREE.TorusGeometry(0.13, 0.025, 4, 8).rotateX(Math.PI * 0.5).translate(mx, 0.86, pierZ + 2.22));
  }
  addMergedMesh(group, chW17Stone, ctx.materials.stone, 'ChuaHuongWave17Stone', false, true);
  addMergedMesh(group, chW17Wood, ctx.materials.darkWood, 'ChuaHuongWave17Wood', false, true);
  addMergedMesh(group, chW17Bronze, ctx.materials.bronze, 'ChuaHuongWave17Bronze', false, true);

  // 174-182. Thiên Trù Nhà Tổ West wing, Pilgrim Tea Stall (4 columns!), Động Hương Tích stalagmites, Bia Công Đức & pilgrim benches
  const ttY = Math.max(
    ctx.getHeight(203.5, -186),
    ctx.getHeight(201, -190),
    ctx.getHeight(206, -190),
    ctx.getHeight(201, -182),
    ctx.getHeight(206, -182)
  );
  stoneParts.push(makeBox(5.2, 3.6, 8.2, 203.5, ttY - 1.44, -186));
  for (const dx of [-2.0, 2.0]) {
    for (const dz of [-3.4, 0, 3.4]) {
      crimsonParts.push(makeCylinder(0.11, 0.12, 2.85, 6, 203.5 + dx, ttY + 1.75, -186 + dz));
    }
  }
  roofParts.push(createVietnameseCurvedRoofGeometry(6.0, 9.2, 1.8, 4.2, 1.35, 0.28).translate(203.5, ttY + 3.15, -186));
  // Pilgrim rest tea stall along ascent trail (218, -193 — 4 grounded posts + retaining stone pad!)
  const teaStallY = Math.max(
    ctx.getHeight(218, -193),
    ctx.getHeight(216.5, -194),
    ctx.getHeight(219.5, -194),
    ctx.getHeight(216.5, -192),
    ctx.getHeight(219.5, -192)
  );
  stoneParts.push(makeBox(3.8, 2.6, 3.0, 218, teaStallY - 1.25, -193));
  woodParts.push(
    makeBox(3.6, 0.18, 2.8, 218, teaStallY + 0.10, -193),
    makeCylinder(0.09, 0.10, 2.35, 6, 216.5, teaStallY + 1.25, -192),
    makeCylinder(0.09, 0.10, 2.35, 6, 219.5, teaStallY + 1.25, -192),
    makeCylinder(0.09, 0.10, 2.35, 6, 216.5, teaStallY + 1.25, -194),
    makeCylinder(0.09, 0.10, 2.35, 6, 219.5, teaStallY + 1.25, -194)
  );
  roofParts.push(createGableRoofGeometry(4.2, 3.4, 1.05).translate(218, teaStallY + 2.4, -193));
  // Động Hương Tích stalagmites & Bia Công Đức stele kiosk
  const htY = ctx.getHeight(226, -202);
  mossyRockParts.push(
    makeCylinder(0.18, 0.42, 2.4, 7, 224.2, htY + 1.2, -201.0),
    makeCylinder(0.14, 0.36, 1.9, 7, 227.8, htY + 0.95, -201.5)
  );
  stoneParts.push(
    makeBox(0.95, 1.45, 0.24, 210.5, ttY + 0.72, -181.5),
    makeBox(1.85, 0.42, 0.55, 217.5, ttY + 0.21, -181.5)
  );

  addMergedMesh(group, stoneParts, ctx.materials.stone, 'ChuaHuongStoneAndKarst', true, true, 2.6);
  addMergedMesh(
    group,
    batTrangParts,
    ctx.materials.batTrangFloor ?? ctx.materials.stone,
    'ThienTruBatTrangCourtyard',
    false,
    true,
    1.6
  );
  addMergedMesh(group, whitePlasterParts, ctx.materials.whitePlaster, 'ThienTruWhitePedestalTrim');
  addMergedMesh(group, mossyRockParts, mossyKarstMat, 'HuongTichMossyGrottoAndQuanAm');
  addMergedMesh(
    group,
    brickParts,
    ctx.materials.weatheredImperialBrick ?? ctx.materials.chamBrick,
    'ThienTruVienCongBrickStupa',
    true,
    true,
    2.2
  );
  addMergedMesh(group, woodParts, ctx.materials.darkWood, 'SuoiYenSampanBoats');
  addMergedMesh(group, crimsonParts, ctx.materials.crimsonLacquer, 'ThienTruTamQuanPillars');
  addMergedMesh(group, roofParts, ctx.materials.terracottaRoof, 'ThienTruTerracottaRoofs');
  addMergedMesh(group, goldParts, ctx.materials.gold, 'ChuaHuongGoldShrine');
  addMergedMesh(
    group,
    bronzeParts,
    ctx.materials.bronzePatina ?? ctx.materials.bronze,
    'ChuaHuongBronzeBellAndUrn'
  );
  addMergedMesh(group, barkParts, ctx.materials.bark, 'ChuaHuongApricotTrunks');
  addMergedMesh(group, apricotBlossomParts, apricotMat, 'ChuaHuongApricotBlossoms');
  addMergedMesh(group, lanternParts, ctx.materials.lanternSilk, 'HuongTichShrineLanterns', false, false);

  // 8B. CHÙA HƯƠNG & SUỐI YẾN WAVE 2 REAL-WORLD DETAILS (Items 371..380, castShadow = false, 0 new materials)
  const chW2Stone: THREE.BufferGeometry[] = [];
  const chW2Wood: THREE.BufferGeometry[] = [];
  const chW2Crimson: THREE.BufferGeometry[] = [];
  const chW2Roof: THREE.BufferGeometry[] = [];
  const chW2Bronze: THREE.BufferGeometry[] = [];
  const chW2Gold: THREE.BufferGeometry[] = [];
  // 371. 2 bamboo-and-thatch pilgrim specialty stalls along Thiên Trù trail (with deep stone retaining skirts!)
  for (const [sx, sz] of [[211.0, -177.0], [214.5, -174.0]] as const) {
    const sy = Math.max(ctx.getHeight(sx, sz), ctx.getHeight(sx - 1.1, sz - 0.8), ctx.getHeight(sx + 1.1, sz + 0.8));
    chW2Stone.push(makeBox(2.6, 2.4, 2.0, sx, sy - 1.15, sz));
    chW2Wood.push(
      makeBox(0.09, 2.25, 0.09, sx - 1.1, sy + 1.05, sz - 0.8),
      makeBox(0.09, 2.25, 0.09, sx + 1.1, sy + 1.05, sz - 0.8),
      makeBox(0.09, 2.25, 0.09, sx - 1.1, sy + 1.05, sz + 0.8),
      makeBox(0.09, 2.25, 0.09, sx + 1.1, sy + 1.05, sz + 0.8),
      makeBox(1.9, 0.68, 0.65, sx, sy + 0.34, sz)
    );
    chW2Roof.push(makeBox(2.6, 0.22, 2.1, sx, sy + 2.2, sz));
  }
  // 372-373. Đền Trình inner altar, bronze censer, 2-pillar Tam Quan gate & river landing steps
  chW2Crimson.push(makeBox(1.85, 0.92, 0.85, 198, dtShrineY + 0.82, -166.8));
  chW2Bronze.push(makeCylinder(0.18, 0.14, 0.36, 6, 198, dtShrineY + 1.46, -166.8));
  chW2Stone.push(
    makeBox(0.45, 2.65, 0.45, 196.2, dtShrineY + 1.32, -162.8),
    makeBox(0.45, 2.65, 0.45, 199.8, dtShrineY + 1.32, -162.8),
    makeBox(4.2, 0.36, 0.55, 198.0, dtShrineY + 2.72, -162.8),
    makeBox(2.6, 0.24, 1.45, 198.0, dtShrineY - 0.15, -160.8)
  );
  // 374-376. Suối Yến bamboo mooring stakes & fish-traps, Thiên Trù gong & drum stands, incense vendor table
  for (let ms = 0; ms < 5; ms++) {
    const mz = -168.0 - ms * 3.8;
    chW2Wood.push(makeCylinder(0.06, 0.07, 1.45, 5, 192.2, 0.55, mz));
  }
  chW2Wood.push(
    makeBox(0.12, 1.95, 0.12, 200.2, ttY + 0.98, -184.5),
    makeBox(0.12, 1.95, 0.12, 200.2, ttY + 0.98, -187.5),
    makeBox(0.14, 0.14, 3.2, 200.2, ttY + 1.98, -186.0),
    makeBox(1.85, 0.72, 0.78, 210.0, ttY + 0.36, -188.2),
    makeBox(0.75, 0.58, 0.58, 203.5, ttY + 0.65, -191.2)
  );
  chW2Bronze.push(makeBox(0.08, 0.58, 0.95, 200.2, ttY + 1.38, -186.0));
  chW2Crimson.push(makeCylinder(0.42, 0.42, 0.78, 6, 203.5, ttY + 1.25, -191.2, 0, Math.PI * 0.5));
  // 377-380. 4 Thiên Trù lotus bowls, 17th-century Viên Công stele, 4 mossy ascent trail lanterns & halfway pilgrim rest shelter (with 4 corner posts & hillside skirt!)
  for (const [lx, lz] of [[224.0, -172.0], [228.0, -170.0], [224.0, -180.0], [228.0, -182.0]] as const) {
    chW2Stone.push(makeCylinder(0.36, 0.24, 0.38, 6, lx, ctx.getHeight(lx, lz) + 0.19, lz));
  }
  chW2Stone.push(makeBox(0.88, 1.38, 0.22, vcX + 2.8, vcY + 0.69, vcZ + 1.5));
  for (let tl = 0; tl < 4; tl++) {
    const tx = 216.0 + tl * 2.5;
    const tz = -188.0 - tl * 3.2;
    const ty = ctx.getHeight(tx, tz);
    chW2Stone.push(
      makeBox(0.36, 0.85, 0.36, tx, ty + 0.42, tz),
      makeBox(0.48, 0.16, 0.48, tx, ty + 0.95, tz)
    );
    chW2Gold.push(makeBox(0.18, 0.18, 0.18, tx, ty + 0.76, tz));
  }
  const restY = Math.max(ctx.getHeight(221.0, -195.5), ctx.getHeight(219.8, -196.2), ctx.getHeight(222.2, -194.8));
  chW2Stone.push(
    makeBox(2.8, 2.4, 1.8, 221.0, restY - 1.15, -195.5),
    makeBox(2.2, 0.42, 0.58, 221.0, restY + 0.21, -195.5)
  );
  for (const rx of [219.8, 222.2]) {
    for (const rz of [-196.1, -194.9]) {
      chW2Wood.push(makeBox(0.10, 2.35, 0.10, rx, restY + 1.05, rz));
    }
  }
  chW2Roof.push(makeBox(2.8, 0.22, 1.65, 221.0, restY + 2.28, -195.5));

  addMergedMesh(group, chW2Stone, ctx.materials.stone, 'ChuaHuongWave2Stone', false, true);
  addMergedMesh(group, chW2Wood, ctx.materials.darkWood, 'ChuaHuongWave2Wood', false, true);
  addMergedMesh(group, chW2Crimson, ctx.materials.crimsonLacquer, 'ChuaHuongWave2Crimson', false, true);
  addMergedMesh(group, chW2Roof, ctx.materials.terracottaRoof, 'ChuaHuongWave2Roof', false, true);
  addMergedMesh(group, chW2Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'ChuaHuongWave2Bronze', false, true);
  addMergedMesh(group, chW2Gold, ctx.materials.gold, 'ChuaHuongWave2Gold', false, false);

  // 8C. CHÙA HƯƠNG & SUỐI YẾN WAVE 3 REAL-WORLD DETAILS (Items 741..760, castShadow = false, 0 new materials)
  const chW3Stone: THREE.BufferGeometry[] = [];
  const chW3Wood: THREE.BufferGeometry[] = [];
  const chW3Crimson: THREE.BufferGeometry[] = [];
  const chW3Roof: THREE.BufferGeometry[] = [];
  const chW3Bronze: THREE.BufferGeometry[] = [];
  const chW3Gold: THREE.BufferGeometry[] = [];

  // 741-742. Arched stone-and-timber Suối Yến pilgrim bridge (189.2, -178.0 — spanning true riverCx = 186.5 without blocking sampan lanes!) & 4 lanterns
  chW3Stone.push(
    makeBox(2.2, 2.6, 2.8, 180.5, 0.15, -178.0),
    makeBox(2.2, 2.6, 2.8, 196.5, 0.15, -178.0),
    makeBox(16.6, 0.32, 2.4, 188.5, 1.52, -178.0)
  );
  for (const sz of [-1.1, 1.1]) {
    chW3Stone.push(makeBox(16.6, 0.65, 0.16, 188.5, 1.96, -178.0 + sz));
    for (const bx of [183.2, 193.8]) {
      chW3Wood.push(makeCylinder(0.05, 0.06, 1.65, 5, bx, 2.25, -178.0 + sz));
      chW3Crimson.push(makeCylinder(0.14, 0.14, 0.30, 6, bx, 2.95, -178.0 + sz));
    }
  }
  // 743-744, 748-749, 759. 3 Suối Yến pilgrim boats with canopies (moored at East bank x = 191.8, clear of animated sampans!), expanded Bến Thiên Trù jetty, welcome arch, riverside tea-hut & tributary bamboo bridge
  for (const bz of [-167.5, -173.2, -184.2]) {
    chW3Wood.push(
      makeBox(1.15, 0.34, 4.2, 191.8, 0.18, bz, 0.14),
      makeBox(0.95, 0.08, 1.45, 191.8, 1.02, bz, 0.14),
      makeBox(0.08, 0.78, 0.08, 191.4, 0.56, bz - 0.6),
      makeBox(0.08, 0.78, 0.08, 192.2, 0.56, bz - 0.6),
      makeBox(0.08, 0.78, 0.08, 191.4, 0.56, bz + 0.6),
      makeBox(0.08, 0.78, 0.08, 192.2, 0.56, bz + 0.6)
    );
  }
  chW3Wood.push(
    makeBox(3.4, 0.22, 4.6, 194.2, 0.45, -172.0),
    makeCylinder(0.10, 0.11, 3.0, 5, 193.0, 1.05, -173.8),
    makeCylinder(0.10, 0.11, 3.0, 5, 193.0, 1.05, -170.2),
    makeCylinder(0.10, 0.11, 3.0, 5, 195.4, 1.05, -173.8),
    makeCylinder(0.10, 0.11, 3.0, 5, 195.4, 1.05, -170.2),
    // 759. Bamboo tributary footbridge beside Đền Trình (with 4 bank posts!)
    makeBox(3.8, 0.16, 1.15, 196.0, 0.52, -160.5),
    makeCylinder(0.07, 0.08, 1.25, 5, 194.3, 0.15, -161.0),
    makeCylinder(0.07, 0.08, 1.25, 5, 194.3, 0.15, -160.0),
    makeCylinder(0.07, 0.08, 1.25, 5, 197.7, 0.15, -161.0),
    makeCylinder(0.07, 0.08, 1.25, 5, 197.7, 0.15, -160.0)
  );
  chW3Roof.push(makeBox(3.8, 0.24, 5.0, 194.2, 2.52, -172.0));
  const waY = Math.max(ctx.getHeight(198.5, -174.0), ctx.getHeight(198.5, -175.8), ctx.getHeight(198.5, -172.2));
  chW3Stone.push(
    makeBox(0.85, 2.2, 4.6, 198.5, waY - 1.05, -174.0),
    makeBox(0.55, 2.95, 0.55, 198.5, waY + 1.38, -175.8),
    makeBox(0.55, 2.95, 0.55, 198.5, waY + 1.38, -172.2),
    makeBox(0.68, 0.42, 4.4, 198.5, waY + 2.92, -174.0)
  );
  chW3Roof.push(makeBox(1.45, 0.34, 4.9, 198.5, waY + 3.28, -174.0));
  const thY = Math.max(ctx.getHeight(202.5, -175.5), ctx.getHeight(201.3, -176.5), ctx.getHeight(203.7, -174.5));
  chW3Stone.push(makeBox(3.0, 2.6, 2.6, 202.5, thY - 1.25, -175.5));
  for (const dx of [-1.2, 1.2]) {
    for (const dz of [-1.0, 1.0]) {
      chW3Wood.push(makeBox(0.10, 2.40, 0.10, 202.5 + dx, thY + 1.05, -175.5 + dz));
    }
  }
  chW3Wood.push(makeBox(1.45, 0.62, 0.68, 202.5, thY + 0.31, -175.5));
  chW3Roof.push(makeBox(2.9, 0.24, 2.5, 202.5, thY + 2.24, -175.5));

  // 745-747, 755. 2 Cliffside hermitage shrines (Miếu Sơn Thần & Am Thờ Mẫu — positioned clear of Động Hương Tích cave mouth!) + mid-climb rest hut (all with deep hillside skirts!)
  for (const [csX, csZ] of [[226.5, -191.5], [234.8, -199.5]] as const) {
    const csY = Math.max(ctx.getHeight(csX, csZ), ctx.getHeight(csX - 1.5, csZ - 1.5), ctx.getHeight(csX + 1.5, csZ + 1.5));
    chW3Stone.push(
      makeBox(3.4, 3.8, 3.0, csX, csY - 1.65, csZ),
      makeBox(2.6, 1.95, 2.2, csX, csY + 1.20, csZ)
    );
    chW3Roof.push(makeBox(3.4, 0.38, 3.0, csX, csY + 2.32, csZ));
    chW3Crimson.push(makeBox(1.25, 0.72, 0.55, csX, csY + 0.62, csZ + 0.95));
    chW3Bronze.push(makeCylinder(0.14, 0.11, 0.28, 6, csX, csY + 1.12, csZ + 0.95));
  }
  const r3Y = Math.max(ctx.getHeight(224.5, -198.5), ctx.getHeight(223.0, -197.0), ctx.getHeight(226.0, -200.0));
  chW3Stone.push(makeBox(3.4, 3.6, 2.8, 224.5, r3Y - 1.55, -198.5));
  for (const dx of [-1.3, 1.3]) {
    for (const dz of [-1.0, 1.0]) {
      chW3Wood.push(makeBox(0.10, 2.35, 0.10, 224.5 + dx, r3Y + 1.32, -198.5 + dz));
    }
  }
  chW3Roof.push(makeBox(3.9, 0.28, 3.3, 224.5, r3Y + 2.58, -198.5));

  // 750-754, 756-758, 760. Thiên Trù brackets/couplets, stair cheeks, votive burner, merit desk, 6 ascent flags, 8 mossy steps, Hương Tích cave censer/guardians & 1770 stele
  chW3Crimson.push(
    makeBox(0.32, 0.26, 4.2, 203.5, ttY + 3.15, -188.0),
    makeBox(0.45, 0.42, 0.36, 213.5, ttY + 0.96, -185.0)
  );
  chW3Wood.push(makeBox(1.35, 0.75, 0.65, 213.5, ttY + 0.38, -185.0));
  const vbY = ctx.getHeight(206.0, -182.0);
  chW3Stone.push(
    makeBox(1.15, 1.55, 1.15, 206.0, vbY + 0.78, -182.0),
    makeBox(0.42, 0.55, 1.85, 224.2, ctx.getHeight(224.2, -176.0) + 0.28, -176.0),
    makeBox(0.42, 0.55, 1.85, 227.8, ctx.getHeight(227.8, -176.0) + 0.28, -176.0)
  );
  chW3Roof.push(makeBox(1.42, 0.28, 1.42, 206.0, vbY + 1.68, -182.0));
  for (let st = 0; st < 8; st++) {
    const sx = 216.5 + st * 1.45;
    const sz = -189.0 - st * 1.85;
    const sy = ctx.getHeight(sx, sz);
    chW3Stone.push(makeBox(2.4, 0.65, 1.15, sx, sy + 0.08, sz, 0.65));
    if (st < 6) {
      chW3Wood.push(makeCylinder(0.04, 0.05, 2.65, 5, sx - 1.4, sy + 1.25, sz));
      chW3Crimson.push(makeBox(0.05, 0.95, 0.45, sx - 1.4, sy + 2.15, sz + 0.25));
    }
  }
  const cvY = ctx.getHeight(231.5, -196.5);
  chW3Stone.push(
    makeBox(2.4, 2.6, 1.4, 231.5, cvY - 1.15, -196.5),
    makeBox(1.85, 0.78, 0.85, 231.5, cvY + 0.39, -196.5),
    makeBox(0.95, 1.45, 0.24, 232.8, ctx.getHeight(232.8, -194.5) + 0.72, -194.5)
  );
  chW3Roof.push(makeBox(1.25, 0.22, 0.65, 232.8, ctx.getHeight(232.8, -194.5) + 1.54, -194.5));
  chW3Bronze.push(makeCylinder(0.26, 0.18, 0.52, 6, 231.5, cvY + 1.04, -196.5));
  for (const side of [-1, 1]) {
    const gy = ctx.getHeight(231.5 + side * 2.2, -195.8);
    chW3Stone.push(
      makeBox(0.65, 0.48, 0.65, 231.5 + side * 2.2, gy + 0.24, -195.8),
      makeCylinder(0.20, 0.26, 1.15, 6, 231.5 + side * 2.2, gy + 1.05, -195.8)
    );
  }

  addMergedMesh(group, chW3Stone, ctx.materials.stone, 'ChuaHuongWave3Stone', false, true);
  addMergedMesh(group, chW3Wood, ctx.materials.darkWood, 'ChuaHuongWave3Wood', false, true);
  addMergedMesh(group, chW3Crimson, ctx.materials.crimsonLacquer, 'ChuaHuongWave3Crimson', false, true);
  addMergedMesh(group, chW3Roof, ctx.materials.terracottaRoof, 'ChuaHuongWave3Roof', false, true);
  addMergedMesh(group, chW3Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'ChuaHuongWave3Bronze', false, true);
  addMergedMesh(group, chW3Gold, ctx.materials.gold, 'ChuaHuongWave3Gold', false, false);

  // 8D. CHÙA HƯƠNG & SUỐI YẾN WAVE 4 PILGRIMAGE VALLEY EXPANSION (Items 1151..1175, castShadow = false, 0 new materials)
  const chW4Stone: THREE.BufferGeometry[] = [];
  const chW4Wood: THREE.BufferGeometry[] = [];
  const chW4Crimson: THREE.BufferGeometry[] = [];
  const chW4Roof: THREE.BufferGeometry[] = [];
  const chW4Bronze: THREE.BufferGeometry[] = [];
  const chW4Gold: THREE.BufferGeometry[] = [];

  // 1151-1152, 1162-1164, 1168. West Bank Lotus Pier (177.5, -168.0), bamboo flower raft, lanterns, Bến Đục dispatcher & mooring stakes
  chW4Wood.push(
    makeBox(3.6, 0.20, 4.2, 177.5, 0.42, -168.0),
    makeCylinder(0.09, 0.11, 1.45, 5, 179.0, 0.05, -169.8),
    makeCylinder(0.09, 0.11, 1.45, 5, 179.0, 0.05, -166.2),
    makeBox(1.45, 0.14, 3.6, 179.8, 0.12, -168.0, 0.12),
    makeBox(0.10, 2.25, 0.10, 179.6, bdY + 1.05, -159.3),
    makeBox(0.10, 2.25, 0.10, 181.4, bdY + 1.05, -159.3),
    makeBox(0.10, 2.25, 0.10, 179.6, bdY + 1.05, -157.7),
    makeBox(0.10, 2.25, 0.10, 181.4, bdY + 1.05, -157.7),
    makeBox(1.25, 1.45, 0.16, 186.5, bdY + 0.72, -155.5)
  );
  chW4Roof.push(makeBox(2.4, 0.24, 2.2, 180.5, bdY + 2.24, -158.5));
  for (let m = 0; m < 5; m++) {
    chW4Wood.push(makeCylinder(0.06, 0.07, 1.35, 5, 180.5, 0.48, -162.0 - m * 3.0));
  }
  for (const lz of [-166.5, -169.5]) {
    const ly = ctx.getHeight(176.2, lz);
    chW4Stone.push(
      makeBox(0.40, 0.98, 0.40, 176.2, ly + 0.49, lz),
      makeBox(0.54, 0.16, 0.54, 176.2, ly + 1.06, lz)
    );
  }
  // 1153-1155, 1173. Giải Oan stone footbridge (212.5, -192.5), Spring Pavilion (215.5, -195.5) & walking-stick rack
  const goY = Math.max(ctx.getHeight(215.5, -195.5), ctx.getHeight(213.8, -197.0), ctx.getHeight(217.2, -194.0));
  chW4Stone.push(
    makeBox(3.8, 0.34, 1.85, 212.5, ctx.getHeight(212.5, -192.5) + 0.25, -192.5, 0.42),
    makeBox(4.0, 3.8, 4.0, 215.5, goY - 1.65, -195.5),
    makeCylinder(0.88, 0.98, 0.62, 6, 215.5, goY + 0.52, -195.5)
  );
  for (const dx of [-1.5, 1.5]) {
    for (const dz of [-1.5, 1.5]) {
      chW4Crimson.push(makeCylinder(0.10, 0.12, 2.65, 6, 215.5 + dx, goY + 1.50, -195.5 + dz));
    }
  }
  chW4Roof.push(makeBox(4.6, 0.36, 4.6, 215.5, goY + 2.92, -195.5));
  chW4Wood.push(makeBox(1.15, 1.15, 0.32, 213.2, goY + 0.58, -195.5));
  // 1156-1158. Thiên Trù Pilgrim Tea-House (207.5, -179.5) & 2 mountain herb stalls (208.5, -172.5 & 211.5, -170.0)
  const pthY = Math.max(ctx.getHeight(207.5, -179.5), ctx.getHeight(205.5, -181.0), ctx.getHeight(209.5, -178.0));
  chW4Stone.push(makeBox(4.4, 3.4, 3.6, 207.5, pthY - 1.45, -179.5));
  for (const dx of [-1.75, 1.75]) {
    for (const dz of [-1.35, 1.35]) {
      chW4Wood.push(makeBox(0.11, 2.55, 0.11, 207.5 + dx, pthY + 1.40, -179.5 + dz));
    }
  }
  chW4Wood.push(
    makeBox(1.15, 0.58, 0.68, 206.6, pthY + 0.54, -179.5),
    makeBox(1.15, 0.58, 0.68, 208.4, pthY + 0.54, -179.5)
  );
  chW4Roof.push(makeBox(5.0, 0.32, 4.2, 207.5, pthY + 2.78, -179.5));
  for (const [hx, hz] of [[208.5, -172.5], [211.5, -170.0]] as const) {
    const hy = Math.max(ctx.getHeight(hx, hz), ctx.getHeight(hx - 1.1, hz - 0.9), ctx.getHeight(hx + 1.1, hz + 0.9));
    chW4Stone.push(makeBox(2.6, 2.6, 2.0, hx, hy - 1.25, hz));
    for (const dx of [-1.05, 1.05]) {
      for (const dz of [-0.78, 0.78]) {
        chW4Wood.push(makeBox(0.09, 2.20, 0.09, hx + dx, hy + 1.05, hz + dz));
      }
    }
    chW4Wood.push(makeBox(1.85, 0.62, 0.62, hx, hy + 0.31, hz));
    chW4Roof.push(makeBox(2.6, 0.22, 2.0, hx, hy + 2.20, hz));
  }
  // 1159-1161, 1165-1167, 1169-1172, 1174-1175. Trail milestones, incense bowls, benches, Suối Yến stele, Đền Trình cranes/urns, welcome lanterns, cave table, Viên Công lanterns, flags, water jar & signpost
  for (let i = 0; i < 4; i++) {
    const mx = 214.0 + i * 3.6;
    const mz = -184.0 - i * 3.6;
    const my = ctx.getHeight(mx, mz);
    chW4Stone.push(
      makeBox(0.38, 0.92, 0.24, mx, my + 0.46, mz),
      makeBox(1.55, 0.42, 0.48, mx - 1.2, my + 0.21, mz + 1.6)
    );
    chW4Wood.push(makeCylinder(0.04, 0.05, 2.85, 5, mx + 1.5, my + 1.38, mz));
    chW4Crimson.push(makeBox(0.05, 1.05, 0.48, mx + 1.5, my + 2.35, mz + 0.28));
    if (i < 3) {
      chW4Stone.push(makeCylinder(0.28, 0.22, 0.56, 6, mx + 0.6, my + 0.28, mz - 1.2));
    }
  }
  chW4Stone.push(
    makeBox(0.92, 1.42, 0.22, 198.5, waY + 0.71, -170.8),
    makeBox(1.65, 0.76, 0.78, 229.2, ctx.getHeight(229.2, -198.2) + 0.38, -198.2)
  );
  chW4Wood.push(makeCylinder(0.06, 0.08, 2.15, 6, 209.5, ctx.getHeight(209.5, -183.5) + 1.08, -183.5));
  chW4Bronze.push(makeCylinder(0.22, 0.26, 0.52, 6, 221.0, restY + 0.26, -194.2));
  for (const side of [-1, 1]) {
    chW4Bronze.push(makeCylinder(0.04, 0.08, 0.78, 5, 198.0 + side * 0.9, dtShrineY + 0.82, -166.8));
    chW4Crimson.push(makeCylinder(0.14, 0.14, 0.28, 6, 198.5, waY + 2.65, -174.0 + side * 1.1));
    chW4Stone.push(
      makeBox(0.42, 0.98, 0.42, vcX + side * 2.8, vcY + 0.49, vcZ - 1.8),
      makeBox(0.56, 0.16, 0.56, vcX + side * 2.8, vcY + 1.06, vcZ - 1.8),
      makeCylinder(0.32, 0.24, 0.38, 6, 198.0 + side * 2.2, dtShrineY + 0.19, -161.5)
    );
  }
  addMergedMesh(group, chW4Stone, ctx.materials.stone, 'ChuaHuongWave4Stone', false, true);
  addMergedMesh(group, chW4Wood, ctx.materials.darkWood, 'ChuaHuongWave4Wood', false, true);
  addMergedMesh(group, chW4Crimson, ctx.materials.crimsonLacquer, 'ChuaHuongWave4Crimson', false, true);
  addMergedMesh(group, chW4Roof, ctx.materials.terracottaRoof, 'ChuaHuongWave4Roof', false, true);
  addMergedMesh(group, chW4Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'ChuaHuongWave4Bronze', false, true);
  addMergedMesh(group, chW4Gold, ctx.materials.gold, 'ChuaHuongWave4Gold', false, false);

  // 8E. CHÙA HƯƠNG & SUỐI YẾN WAVE 5 LOTUS DOCKS & TRAIL SHRINES (Items 1541..1560, castShadow = false, 0 new materials)
  const chW5Stone: THREE.BufferGeometry[] = [];
  const chW5Wood: THREE.BufferGeometry[] = [];
  const chW5Crimson: THREE.BufferGeometry[] = [];
  const chW5Roof: THREE.BufferGeometry[] = [];
  const chW5Bronze: THREE.BufferGeometry[] = [];
  const chW5Gold: THREE.BufferGeometry[] = [];

  // 1541-1546, 1553, 1557. 2nd Suối Yến Lotus Dock (177.5, -178.0), 2 wooden rowboats, warden shelter, lanterns, stele & offering stand
  const wdY = ctx.getHeight(175.0, -178.0);
  chW5Wood.push(
    makeBox(3.6, 0.20, 4.8, 177.5, 0.42, -178.0),
    makeCylinder(0.09, 0.11, 1.45, 5, 179.0, 0.05, -175.8),
    makeCylinder(0.09, 0.11, 1.45, 5, 179.0, 0.05, -180.2),
    makeBox(1.15, 0.34, 3.4, 181.2, 0.12, -176.5, 0.16),
    makeBox(1.15, 0.34, 3.4, 181.5, 0.12, -180.5, -0.14),
    makeBox(1.25, 0.68, 0.62, 175.5, ctx.getHeight(175.5, -174.5) + 0.34, -174.5)
  );
  for (const dx of [-0.95, 0.95]) {
    for (const dz of [-0.85, 0.85]) {
      chW5Wood.push(makeBox(0.10, 2.25, 0.10, 175.0 + dx, wdY + 1.05, -178.0 + dz));
    }
  }
  chW5Roof.push(makeBox(2.4, 0.24, 2.2, 175.0, wdY + 2.24, -178.0));
  for (let m = 0; m < 4; m++) {
    chW5Wood.push(makeCylinder(0.06, 0.07, 1.35, 5, 179.5, 0.48, -175.0 - m * 2.0));
  }
  for (const lz of [-176.0, -180.0]) {
    const ly = ctx.getHeight(176.0, lz);
    chW5Stone.push(
      makeBox(0.40, 0.98, 0.40, 176.0, ly + 0.49, lz),
      makeBox(0.54, 0.16, 0.54, 176.0, ly + 1.06, lz)
    );
  }
  chW5Stone.push(makeBox(0.92, 1.42, 0.22, 176.0, ctx.getHeight(176.0, -173.0) + 0.71, -173.0));

  // 1547-1552, 1554-1556, 1558-1560. Am Thờ Sơn Thần Trail Shrine (222.5, -184.5), bridge, apricot stall & mountain trail props
  const amX = 222.5;
  const amZ = -184.5;
  const amY = Math.max(ctx.getHeight(amX, amZ), ctx.getHeight(amX - 1.8, amZ - 1.8), ctx.getHeight(amX + 1.8, amZ + 1.8));
  chW5Stone.push(
    makeBox(3.8, 3.8, 3.8, amX, amY - 1.65, amZ),
    makeBox(1.25, 0.78, 0.68, amX, amY + 0.62, amZ - 0.55),
    makeBox(1.35, 0.36, 2.0, 220.0, amY + 0.12, amZ),
    makeBox(3.2, 0.32, 1.65, 217.5, ctx.getHeight(217.5, -181.5) + 0.22, -181.5, 0.38)
  );
  for (const dx of [-1.4, 1.4]) {
    for (const dz of [-1.4, 1.4]) {
      chW5Crimson.push(makeCylinder(0.10, 0.12, 2.65, 6, amX + dx, amY + 1.50, amZ + dz));
    }
  }
  chW5Roof.push(makeBox(4.4, 0.34, 4.4, amX, amY + 2.92, amZ));
  chW5Bronze.push(
    makeCylinder(0.18, 0.14, 0.34, 6, amX, amY + 1.18, amZ - 0.55),
    makeCylinder(0.24, 0.28, 0.52, 6, 214.5, ctx.getHeight(214.5, -178.0) + 0.26, -177.5),
    makeCylinder(0.24, 0.28, 0.52, 6, 214.5, ctx.getHeight(214.5, -178.0) + 0.26, -178.5)
  );
  chW5Crimson.push(
    makeCylinder(0.12, 0.12, 0.26, 6, amX - 1.4, amY + 2.55, amZ + 1.4),
    makeCylinder(0.12, 0.12, 0.26, 6, amX + 1.4, amY + 2.55, amZ + 1.4)
  );
  // 1551, 1558, 1560. Apricot-drink stall (214.5, -175.5), walking-stick rack & signpost
  const apY = Math.max(ctx.getHeight(214.5, -175.5), ctx.getHeight(213.2, -176.5), ctx.getHeight(215.8, -174.5));
  chW5Stone.push(makeBox(2.8, 2.8, 2.2, 214.5, apY - 1.35, -175.5));
  for (const dx of [-1.1, 1.1]) {
    for (const dz of [-0.8, 0.8]) {
      chW5Wood.push(makeBox(0.09, 2.20, 0.09, 214.5 + dx, apY + 1.05, -175.5 + dz));
    }
  }
  chW5Wood.push(
    makeBox(1.85, 0.62, 0.62, 214.5, apY + 0.31, -175.5),
    makeBox(1.15, 1.15, 0.32, 213.2, apY + 0.58, -175.5),
    makeCylinder(0.06, 0.08, 2.15, 6, 219.5, ctx.getHeight(219.5, -182.5) + 1.08, -182.5)
  );
  chW5Gold.push(makeBox(0.88, 0.24, 0.10, 219.9, ctx.getHeight(219.5, -182.5) + 1.85, -182.5));
  chW5Roof.push(makeBox(2.8, 0.22, 2.2, 214.5, apY + 2.20, -175.5));
  for (let i = 0; i < 4; i++) {
    const tx = 216.0 + i * 3.0;
    const tz = -178.0 - i * 3.0;
    const ty = ctx.getHeight(tx, tz);
    chW5Stone.push(
      makeBox(0.40, 0.96, 0.40, tx, ty + 0.48, tz),
      makeBox(0.54, 0.16, 0.54, tx, ty + 1.04, tz)
    );
    chW5Wood.push(makeCylinder(0.04, 0.05, 2.85, 5, tx + 1.4, ty + 1.38, tz - 1.4));
    chW5Crimson.push(makeBox(0.05, 1.05, 0.48, tx + 1.4, ty + 2.35, tz - 1.12));
    if (i < 3) {
      chW5Stone.push(makeBox(1.55, 0.42, 0.48, tx - 1.2, ty + 0.21, tz + 1.2));
    }
  }
  addMergedMesh(group, chW5Stone, ctx.materials.stone, 'ChuaHuongWave5Stone', false, true);
  addMergedMesh(group, chW5Wood, ctx.materials.darkWood, 'ChuaHuongWave5Wood', false, true);
  addMergedMesh(group, chW5Crimson, ctx.materials.crimsonLacquer, 'ChuaHuongWave5Crimson', false, true);
  addMergedMesh(group, chW5Roof, ctx.materials.terracottaRoof, 'ChuaHuongWave5Roof', false, true);
  addMergedMesh(group, chW5Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'ChuaHuongWave5Bronze', false, true);
  addMergedMesh(group, chW5Gold, ctx.materials.gold, 'ChuaHuongWave5Gold', false, false);

  // Wave 23 Real-Photo Architectural Details for Chùa Hương – Suối Yến (castShadow = false, 0 new materials):
  // 1) 4 carved riverside stone lantern posts (*đèn đá ven suối*) flanking the main Suối Yến boat dock & East jetty
  // 2) 4 riverside & pier-deck waiting benches for pilgrims boarding *thuyền nan* rowboats
  const w23ChStone: THREE.BufferGeometry[] = [];
  const w23ChWood: THREE.BufferGeometry[] = [];
  const w23ChCore: THREE.BufferGeometry[] = [];

  const w23ChLanternCoords: Array<[number, number]> = [
    [178.4, -155.2],
    [178.4, -148.8],
    [196.4, -140.4],
    [196.4, -135.4]
  ];
  for (const [w23Lx, w23Lz] of w23ChLanternCoords) {
    const w23Ly = Math.max(0.35, ctx.getHeight(w23Lx, w23Lz));
    w23ChStone.push(
      makeBox(0.72, 1.42, 0.72, w23Lx, w23Ly - 0.52, w23Lz),
      makeBox(0.56, 0.16, 0.56, w23Lx, w23Ly + 0.27, w23Lz),
      makeCylinder(0.14, 0.19, 1.15, 6, w23Lx, w23Ly + 0.92, w23Lz),
      makeCylinder(0.34, 0.20, 0.16, 6, w23Lx, w23Ly + 1.58, w23Lz)
    );
    for (let w23K = 0; w23K < 4; w23K++) {
      const w23Ka = (w23K / 4) * Math.PI * 2 + Math.PI * 0.25;
      w23ChStone.push(
        makeBox(0.06, 0.42, 0.06, w23Lx + Math.cos(w23Ka) * 0.22, w23Ly + 1.87, w23Lz + Math.sin(w23Ka) * 0.22)
      );
    }
    w23ChCore.push(new THREE.SphereGeometry(0.12, 6, 4).translate(w23Lx, w23Ly + 1.87, w23Lz));
    w23ChStone.push(
      new THREE.ConeGeometry(0.54, 0.36, 4).rotateY(Math.PI * 0.25).translate(w23Lx, w23Ly + 2.26, w23Lz),
      new THREE.ConeGeometry(0.10, 0.20, 4).translate(w23Lx, w23Ly + 2.54, w23Lz)
    );
  }

  // 2 pier-deck benches on main Suối Yến dock (y = 0.45) + 2 riverside shore waiting benches on West bank
  const w23ChPierBenches: Array<[number, number, number, number]> = [
    [181.4, 0.45, -153.65, 0],
    [181.4, 0.45, -150.35, Math.PI]
  ];
  for (const [w23Bx, w23By, w23Bz, w23Rot] of w23ChPierBenches) {
    const w23LegL = makeBox(0.14, 0.40, 0.42, -0.58, 0.20, 0);
    const w23LegR = makeBox(0.14, 0.40, 0.42, 0.58, 0.20, 0);
    const w23Seat = makeBox(1.56, 0.09, 0.46, 0, 0.44, 0);
    const w23Back = makeBox(1.56, 0.28, 0.08, 0, 0.68, -0.20);
    for (const w23G of [w23LegL, w23LegR]) {
      w23G.rotateY(w23Rot);
      w23G.translate(w23Bx, w23By, w23Bz);
      w23ChStone.push(w23G);
    }
    for (const w23G of [w23Seat, w23Back]) {
      w23G.rotateY(w23Rot);
      w23G.translate(w23Bx, w23By, w23Bz);
      w23ChWood.push(w23G);
    }
  }
  for (const w23Sbz of [-155.6, -148.4]) {
    const w23Sbx = 176.6;
    const w23Sby = ctx.getHeight(w23Sbx, w23Sbz);
    w23ChStone.push(
      makeBox(0.18, 0.88, 0.44, w23Sbx - 0.58, w23Sby - 0.04, w23Sbz),
      makeBox(0.18, 0.88, 0.44, w23Sbx + 0.58, w23Sby - 0.04, w23Sbz),
      makeBox(1.62, 0.12, 0.48, w23Sbx, w23Sby + 0.46, w23Sbz),
      makeBox(1.62, 0.26, 0.10, w23Sbx, w23Sby + 0.68, w23Sbz + (w23Sbz < -152 ? -0.18 : 0.18))
    );
  }

  addMergedMesh(group, w23ChStone, ctx.materials.stone, 'ChuaHuongWave23Stone', false, true);
  addMergedMesh(group, w23ChWood, ctx.materials.darkWood, 'ChuaHuongWave23Wood', false, true);

  // Wave 28 Real-Photo Architectural Upgrade for Chùa Hương – Bến Đục (castShadow = false, 0 new materials):
  // Wooden oar storage rack (*Giá để mái chèo Bến Đục*) with 6 hand-carved rowing oars & dock tally box on the pier deck
  const w28ChWood: THREE.BufferGeometry[] = [];
  const w28ChBamboo: THREE.BufferGeometry[] = [];
  const w28OarRackX = 186.6;
  const w28OarRackY = 0.45;
  const w28OarRackZ = -153.45;
  for (const w28Side of [-0.95, 0.95]) {
    w28ChWood.push(
      makeBox(0.10, 0.10, 0.62, w28OarRackX + w28Side, w28OarRackY + 0.05, w28OarRackZ),
      makeBox(0.09, 1.26, 0.09, w28OarRackX + w28Side, w28OarRackY + 0.68, w28OarRackZ - 0.22),
      makeBox(0.09, 0.96, 0.09, w28OarRackX + w28Side, w28OarRackY + 0.53, w28OarRackZ + 0.22)
    );
  }
  w28ChWood.push(
    makeBox(2.12, 0.08, 0.09, w28OarRackX, w28OarRackY + 1.24, w28OarRackZ - 0.22),
    makeBox(2.12, 0.08, 0.09, w28OarRackX, w28OarRackY + 0.88, w28OarRackZ + 0.22),
    // Wooden boat-dispatch tally box seated flush beside the oar rack
    makeBox(0.46, 0.54, 0.36, w28OarRackX - 1.38, w28OarRackY + 0.27, w28OarRackZ)
  );
  for (let w28Oi = 0; w28Oi < 6; w28Oi++) {
    const w28Ox = w28OarRackX - 0.75 + w28Oi * 0.30;
    const w28OarShaft = makeCylinder(0.022, 0.028, 1.95, 5, 0, 0, 0);
    w28OarShaft.rotateX(0.30);
    w28OarShaft.translate(w28Ox, w28OarRackY + 0.96, w28OarRackZ);
    const w28OarBlade = makeBox(0.13, 0.44, 0.028, 0, 0, 0);
    w28OarBlade.rotateX(0.30);
    w28OarBlade.translate(w28Ox, w28OarRackY + 1.72, w28OarRackZ - 0.24);
    w28ChBamboo.push(w28OarShaft, w28OarBlade);
  }
  addMergedMesh(group, w28ChWood, ctx.materials.darkWood, 'ChuaHuongWave28OarRackFrame', false, true);
  addMergedMesh(group, w28ChBamboo, nonLaMat, 'ChuaHuongWave28OarRackOars', false, true);
  addMergedMesh(
    group,
    w23ChCore,
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
    'ChuaHuongWave23LanternCores',
    false,
    false
  );
  addMergedMesh(
    group,
    lanternCoreParts,
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
    'HuongTichShrineLanternCores',
    false,
    false
  );
  addMergedMesh(group, voidParts, ctx.materials.darkVoid, 'HuongTichCaveMouthVoid', false, true);
  addMergedMesh(group, lilyPadParts, lilyPadMat, 'SuoiYenWaterLilyPads', false, true);
  addMergedMesh(group, lilyFlowerParts, lilyFlowerMat, 'SuoiYenWaterLilies', false, false);

  addIncenseSmoke(ctx, flagUniforms, group, smokeSources, 'ChuaHuongIncenseSmoke');
  ctx.scene.add(group);
}
