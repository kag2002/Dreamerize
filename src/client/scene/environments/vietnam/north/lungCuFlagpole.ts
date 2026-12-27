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
 * 1. Hoàng Thành Thăng Long - Đoan Môn, Expanded 46x28m Nền Điện Kính Thiên,
 *    Cột Cờ Hà Nội (33.4m) at (38, -76), and 18 Hoàng Diệu Archaeological Shelter at (-36, -80).
 */
function buildHoangThanhThangLong(
  ctx: VietnamBuilderContext,
  stainlessMat: THREE.MeshStandardMaterial,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): void {
  buildThangLongCitadelComplex(ctx, stainlessMat, flagUniforms);
}


export /**
 * 2. Cột cờ Lũng Cú - Hà Giang at (-380, -340).
 * Real-world scale: 34.0m total height + expanded r=14m citadel terrace with connected lotus_stone
 * balustrades (Bug B15), embossed Đông Sơn drum medallions, Twin Hồ Mắt Rồng ponds, 3 Lô Lô Chải
 * earthen cottages, and pink buckwheat (*tam giác mạch*) blossom clusters.
 */
function buildLungCuFlagpole(
  ctx: VietnamBuilderContext,
  stainlessMat: THREE.MeshStandardMaterial,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): void {
  const cx = -410;
  const cz = -360;
  const yBase = ctx.getHeight(cx, cz);
  ctx.exclusionCircles.push(
    { x: cx, z: cz, r: 24.0 },
    { x: -378, z: -345, r: 12.0 },
    { x: -440, z: -335, r: 11.0 },
    { x: -362, z: -336, r: 14.0 }
  );

  const group = new THREE.Group();
  group.name = 'LungCuFlagpoleComplex';

  const greenStoneMat = ctx.materials.stone;
  const lungCuRedBandMat = ctx.materials.crimsonLacquer;

  const dongSonMedallionMat = ctx.materials.bronzePatina ?? ctx.materials.bronze;

  const whiteGlobeMat = ctx.materials.lanternCore ?? ctx.materials.whitePlaster;
  const pondWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;

  const buckwheatMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#e6bfd1', roughness: 0.88, metalness: 0.0, side: THREE.DoubleSide }) ??
    ctx.materials.whitePlaster;

  const highlandFoliageMat = ctx.materialLib?.getOrCreateStandard({ color: '#2b5e28', roughness: 0.80, side: THREE.DoubleSide }) ?? ctx.materials.darkWood;

  const stoneParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const greenStoneParts: THREE.BufferGeometry[] = [];
  const redBandParts: THREE.BufferGeometry[] = [];
  const dongSonDiscParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const steelParts: THREE.BufferGeometry[] = [];
  const globeLampParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const pondWaterParts: THREE.BufferGeometry[] = [];
  const ochreParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const darkRoofParts: THREE.BufferGeometry[] = [];
  const buckwheatParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  // 1. Expanded 3-tier octagonal limestone citadel base (rotated PI/8 so face i=0 aligns directly to 45 deg SE stair!)
  const octRotY = Math.PI / 8;
  const skirtDepth = 6.5;
  const tier1H = 1.25;
  const tier2H = 1.05;
  const tier3H = 0.90;

  stoneParts.push(
    makeCylinder(13.4, 14.0, tier1H + skirtDepth, 8, cx, yBase + (tier1H - skirtDepth) * 0.5, cz, 0, 0, octRotY)
  );
  graniteParts.push(
    makeCylinder(10.0, 10.6, tier2H, 8, cx, yBase + tier1H + tier2H * 0.5, cz, 0, 0, octRotY)
  );
  stoneParts.push(
    makeCylinder(6.8, 7.25, tier3H, 8, cx, yBase + tier1H + tier2H + tier3H * 0.5, cz, 0, 0, octRotY)
  );

  // Clean modern grey-stone parapet + white globe lamps around Tier 1 terrace (replaces anachronistic lotus_stone)
  const balR = 12.75;
  const balY = yBase + tier1H;
  const addModernParapetSeg = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) return;
    const rot = Math.atan2(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    stoneParts.push(makeBox(0.32, 0.86, len, mx, balY + 0.43, mz, rot));
    graniteParts.push(makeBox(0.40, 0.12, len + 0.06, mx, balY + 0.90, mz, rot));
  };
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const x0 = cx + Math.cos(a0) * balR;
    const z0 = cz + Math.sin(a0) * balR;
    const x1 = cx + Math.cos(a1) * balR;
    const z1 = cz + Math.sin(a1) * balR;
    // Modern grey-stone corner lamp pier + glowing white globe lamp
    graniteParts.push(makeBox(0.54, 1.24, 0.54, x0, balY + 0.62, z0, -a0));
    steelParts.push(makeCylinder(0.05, 0.06, 0.26, 8, x0, balY + 1.35, z0));
    globeLampParts.push(new THREE.SphereGeometry(0.24, 7, 5).translate(x0, balY + 1.62, z0));

    // Leave SE staircase entrance edge (i === 0, centered at +PI/4) cleanly open
    if (i === 0) {
      const mx0 = THREE.MathUtils.lerp(x0, x1, 0.24);
      const mz0 = THREE.MathUtils.lerp(z0, z1, 0.24);
      const mx1 = THREE.MathUtils.lerp(x0, x1, 0.76);
      const mz1 = THREE.MathUtils.lerp(z0, z1, 0.76);
      addModernParapetSeg(x0, z0, mx0, mz0);
      addModernParapetSeg(mx1, mz1, x1, z1);
    } else {
      addModernParapetSeg(x0, z0, x1, z1);
    }
  }

  // Stepped granite approach stairway descending SE slope (-6.5m skirt) with flanking white globe lamps
  const stairDirX = 0.7071;
  const stairDirZ = 0.7071;
  const stairRotY = Math.atan2(stairDirX, stairDirZ); // Math.PI / 4
  const stairSteps = 20;
  for (let s = 0; s < stairSteps; s++) {
    const dist = 6.8 + s * 0.94;
    const sx = cx + stairDirX * dist;
    const sz = cz + stairDirZ * dist;
    const sy = THREE.MathUtils.lerp(
      yBase + 3.05,
      Math.max(yBase - 4.2, ctx.getHeight(sx, sz) + 0.35),
      s / (stairSteps - 1)
    );
    const terrainY = ctx.getHeight(sx, sz);
    const bot = Math.min(sy - 1.2, terrainY - skirtDepth);
    const h = Math.max(0.6, sy - bot);
    graniteParts.push(makeBox(5.0, h, 1.08, sx, bot + h * 0.5, sz, stairRotY));
    for (const side of [-1, 1]) {
      const cxOff = Math.cos(stairRotY) * 2.68 * side;
      const czOff = -Math.sin(stairRotY) * 2.68 * side;
      stoneParts.push(
        makeBox(0.46, h + 0.72, 1.12, sx + cxOff, bot + (h + 0.72) * 0.5, sz + czOff, stairRotY)
      );
      if (s === 4 || s === 10 || s === 16) {
        const lx = sx + cxOff;
        const lz = sz + czOff;
        const ly = sy + 0.72;
        steelParts.push(makeCylinder(0.045, 0.055, 0.42, 8, lx, ly + 0.21, lz));
        globeLampParts.push(new THREE.SphereGeometry(0.21, 8, 6).translate(lx, ly + 0.54, lz));
      }
    }
  }

  // Grounded green-stone sovereignty stele with golden National Emblem right at the SE stair landing
  const steleDist = 11.4;
  const steleSide = -3.45; // perched on Tier-1 terrace left of SE stair landing
  const steleX = cx + stairDirX * steleDist + Math.cos(stairRotY) * steleSide;
  const steleZ = cz + stairDirZ * steleDist - Math.sin(stairRotY) * steleSide;
  const steleY = balY;
  const steleBaseBot = Math.min(steleY - 1.2, ctx.getHeight(steleX, steleZ) - 1.5);
  const steleBaseH = steleY - steleBaseBot + 0.45;
  greenStoneParts.push(
    makeBox(2.85, steleBaseH, 1.15, steleX, steleBaseBot + steleBaseH * 0.5, steleZ, stairRotY)
  );
  greenStoneParts.push(makeBox(2.45, 2.55, 0.48, steleX, steleY + 1.72, steleZ, stairRotY));
  graniteParts.push(makeBox(2.68, 0.22, 0.64, steleX, steleY + 3.08, steleZ, stairRotY));
  // Golden circular National Emblem (*Quốc huy*) mounted at crown of sovereignty stele
  const embPos = new THREE.Vector3(0, steleY + 2.58, 0.28)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), stairRotY)
    .add(new THREE.Vector3(steleX, 0, steleZ));
  const embDisc = makeCylinder(0.36, 0.36, 0.08, 8, 0, 0, 0);
  embDisc.rotateX(Math.PI * 0.5);
  embDisc.rotateY(stairRotY);
  embDisc.translate(embPos.x, embPos.y, embPos.z);
  goldParts.push(embDisc);
  const embRim = new THREE.TorusGeometry(0.38, 0.045, 5, 8);
  embRim.rotateY(stairRotY);
  embRim.translate(embPos.x, embPos.y, embPos.z);
  goldParts.push(embRim);
  const lcPlaque = createSignagePlaqueMesh(
    {
      text: 'CỘT CỜ LŨNG CÚ',
      subText: 'CỰC BẮC TỔ QUỐC - HÀ GIANG',
      style: 'stone_relief',
      width: 2.25,
      height: 1.15,
      depth: 0.08
    },
    ctx
  );
  lcPlaque.name = 'LungCuSovereigntyPlaque';
  const stelePlaquePos = new THREE.Vector3(0, steleY + 1.48, 0.26)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), stairRotY)
    .add(new THREE.Vector3(steleX, 0, steleZ));
  lcPlaque.position.copy(stelePlaquePos);
  lcPlaque.rotation.y = stairRotY;
  group.add(lcPlaque);

  // 2. Authentic 45-degree sloped octagonal frustum pedestal clad with 8 green-stone bas-relief panels
  //    -> topped by deep terracotta-red octagonal band (#7a261f) with 8 Đông Sơn bronze drum medallions!
  const pedTopY = yBase + tier1H + tier2H + tier3H; // yBase + 3.2m
  const frustumH = 2.80;
  const frustumBotR = 6.30;
  const frustumTopR = 3.55;
  const frustumTopY = pedTopY + frustumH;
  const frustumMidApothem = ((frustumBotR + frustumTopR) * 0.5) * Math.cos(Math.PI / 8);
  const frustumTilt = Math.atan2((frustumBotR - frustumTopR) * Math.cos(Math.PI / 8), frustumH);

  greenStoneParts.push(
    makeCylinder(frustumTopR, frustumBotR, frustumH, 8, cx, pedTopY + frustumH * 0.5, cz, 0, 0, octRotY)
  );
  // Crisp stone cornice cap separating the 45-degree frustum from the red Đông Sơn band
  stoneParts.push(
    makeCylinder(frustumTopR + 0.14, frustumTopR + 0.22, 0.28, 8, cx, frustumTopY + 0.10, cz, 0, 0, octRotY)
  );

  // Deep terracotta-red octagonal band (#7a261f) wrapping the lower shaft
  const redBandY0 = frustumTopY + 0.22;
  const redBandH = 2.40;
  const redBandTopY = redBandY0 + redBandH;
  const redBandBotR = 3.38;
  const redBandTopR = 3.26;
  redBandParts.push(
    makeCylinder(redBandTopR, redBandBotR, redBandH, 8, cx, redBandY0 + redBandH * 0.5, cz, 0, 0, octRotY)
  );
  stoneParts.push(
    makeCylinder(redBandTopR + 0.10, redBandTopR + 0.14, 0.20, 8, cx, redBandTopY + 0.08, cz, 0, 0, octRotY)
  );

  const redBandApothem = ((redBandBotR + redBandTopR) * 0.5) * Math.cos(Math.PI / 8);

  for (let i = 0; i < 8; i++) {
    // Face i = 0 aligns directly to 45 deg (Math.PI / 4) SE stair axis!
    const ang = Math.PI * 0.25 + (i / 8) * Math.PI * 2;
    const rot = Math.PI * 0.5 - ang;

    // 8 Đông Sơn bronze drum medallions mounted on every face of the terracotta-red octagonal band
    const mx = cx + Math.cos(ang) * (redBandApothem + 0.05);
    const mz = cz + Math.sin(ang) * (redBandApothem + 0.05);
    const my = redBandY0 + redBandH * 0.5;
    const drumDisc = new THREE.CylinderGeometry(0.84, 0.84, 0.12, 8);
    drumDisc.rotateX(Math.PI * 0.5);
    drumDisc.rotateY(rot);
    drumDisc.translate(mx, my, mz);
    dongSonDiscParts.push(drumDisc);

    const drumRim = new THREE.TorusGeometry(0.84, 0.055, 5, 8);
    drumRim.rotateY(rot);
    drumRim.translate(cx + Math.cos(ang) * (redBandApothem + 0.10), my, cz + Math.sin(ang) * (redBandApothem + 0.10));
    bronzeParts.push(drumRim);

    if (i === 0) {
      // Ground-floor arched entrance portal aligned straight to the 45 deg SE staircase!
      const doorDist = frustumMidApothem + 0.45;
      const doorX = cx + Math.cos(ang) * doorDist;
      const doorZ = cz + Math.sin(ang) * doorDist;
      const doorFrame = createArchedWallGeometry(2.35, 2.75, 0.85, 1.42, 2.15);
      doorFrame.rotateY(rot);
      doorFrame.translate(doorX, pedTopY, doorZ);
      stoneParts.push(doorFrame);
      const doorVoid = makeBox(1.36, 2.08, 0.36, 0, 1.04, 0);
      doorVoid.rotateY(rot);
      doorVoid.translate(cx + Math.cos(ang) * (doorDist - 0.14), pedTopY, cz + Math.sin(ang) * (doorDist - 0.14));
      voidParts.push(doorVoid);
      continue;
    }

    // Green-stone historical bas-relief panel tilted flush onto each sloped frustum face
    const reliefPanel = createSignagePlaqueMesh(
      {
        text: '',
        style: 'stone_relief',
        motifSeed: 700 + i * 17,
        width: 2.65,
        height: 2.25,
        depth: 0.10
      },
      ctx
    );
    reliefPanel.name = `LungCuStoneRelief_${i}`;
    reliefPanel.position.set(
      cx + Math.cos(ang) * (frustumMidApothem + 0.04),
      pedTopY + frustumH * 0.5,
      cz + Math.sin(ang) * (frustumMidApothem + 0.04)
    );
    reliefPanel.rotation.set(0, rot, 0);
    reliefPanel.rotateX(-frustumTilt);
    group.add(reliefPanel);
  }

  // 3. FIX LC-01: Authentic Tall Slender Octagonal Granite Tower Shaft (slender 18m shaft, rBot 2.08m -> rTop 1.62m per ref 07 & 62!)
  const shaftBotY = redBandTopY + 0.16;
  const shaftTopY = yBase + 25.2;
  const shaftH = shaftTopY - shaftBotY;
  const shaftBotR = 2.08;
  const shaftTopR = 1.62;
  graniteParts.push(
    makeCylinder(shaftTopR, shaftBotR, shaftH, 8, cx, shaftBotY + shaftH * 0.5, cz, 0, 0, octRotY)
  );

  // FIX LC-02: Continuous tall vertical ventilation slit channel along all 8 octagonal shaft faces with 14 horizontal louver bars (ref 07, 62!)
  const slitH = shaftH * 0.78;
  const slitMidY = shaftBotY + shaftH * 0.50;
  const slitMidR = ((shaftBotR + shaftTopR) * 0.5) * Math.cos(Math.PI / 8);
  const shaftBatterTilt = Math.atan2((shaftBotR - shaftTopR) * Math.cos(Math.PI / 8), shaftH);
  for (let f = 0; f < 8; f++) {
    const ang = Math.PI * 0.25 + (f / 8) * Math.PI * 2;
    const rot = Math.PI * 0.5 - ang;
    const vx = cx + Math.cos(ang) * (slitMidR + 0.03);
    const vz = cz + Math.sin(ang) * (slitMidR + 0.03);

    const slotVoid = makeBox(0.36, slitH, 0.08, 0, 0, 0);
    slotVoid.rotateX(-shaftBatterTilt);
    slotVoid.rotateY(rot);
    slotVoid.translate(vx, slitMidY, vz);
    voidParts.push(slotVoid);

    // Flush stone trim surround framing the continuous vertical slit
    for (const sx of [-0.22, 0.22]) {
      const jamb = makeBox(0.08, slitH + 0.12, 0.12, sx, 0, 0.02);
      jamb.rotateX(-shaftBatterTilt);
      jamb.rotateY(rot);
      jamb.translate(vx, slitMidY, vz);
      stoneParts.push(jamb);
    }
    // 14 Horizontal stone louver bars dividing the continuous vertical ventilation channel
    for (let lb = 0; lb < 14; lb++) {
      const ly = THREE.MathUtils.lerp(-slitH * 0.48, slitH * 0.48, lb / 13);
      const hBar = makeBox(0.40, 0.07, 0.10, 0, ly, 0.03);
      hBar.rotateX(-shaftBatterTilt);
      hBar.rotateY(rot);
      hBar.translate(vx, slitMidY, vz);
      stoneParts.push(hBar);
    }
  }

  // Authentic 24-sided CIRCULAR concrete observation deck & white/stainless circular pipe railing at +21.0m
  stoneParts.push(makeCylinder(4.35, 3.65, 0.62, 24, cx, shaftTopY - 0.15, cz));
  graniteParts.push(makeCylinder(4.42, 4.38, 0.14, 24, cx, shaftTopY + 0.14, cz));
  const railY = shaftTopY + 0.20;
  const railR = 4.10;
  for (const hOff of [0.34, 0.72, 1.12]) {
    const pipeRing = new THREE.TorusGeometry(railR, 0.038, 5, 20);
    pipeRing.rotateX(Math.PI * 0.5);
    pipeRing.translate(cx, railY + hOff, cz);
    steelParts.push(pipeRing);
  }
  // FIX LC-04: Dense 32 stainless vertical pickets around the circular Lũng Cú observation deck (ref 62!)
  for (let p = 0; p < 32; p++) {
    const a = (p / 32) * Math.PI * 2;
    steelParts.push(
      makeCylinder(0.028, 0.032, 1.14, 5, cx + Math.cos(a) * railR, railY + 0.57, cz + Math.sin(a) * railR)
    );
  }
  // Twin sightseeing binoculars on circular observation deck
  for (const bAng of [0.35, -1.2]) {
    const bx = cx + Math.cos(bAng) * 3.35;
    const bz = cz + Math.sin(bAng) * 3.35;
    steelParts.push(makeCylinder(0.06, 0.09, 1.25, 8, bx, railY + 0.62, bz));
    bronzeParts.push(makeCylinder(0.09, 0.09, 0.45, 8, bx, railY + 1.32, bz, Math.PI * 0.5, 0, -bAng));
  }

  // 3. 13.0m Stainless Flagstaff reaching 34.0m total height
  const poleH = 13.0;
  const poleBaseY = shaftTopY;
  bronzeParts.push(makeCylinder(0.42, 0.58, 0.9, 8, cx, poleBaseY + 0.45, cz));
  steelParts.push(makeCylinder(0.11, 0.24, poleH, 8, cx, poleBaseY + poleH * 0.5, cz));
  bronzeParts.push(
    new THREE.ConeGeometry(0.20, 0.65, 8).translate(cx, poleBaseY + poleH + 0.32, cz)
  );

  // 4. Twin Hồ Mắt Rồng (Dragon Eye Ponds) on lower flanks (-378, -345) & (-440, -335)
  const dragonPonds = [
    { x: -378, z: -345, r: 9.2 },
    { x: -440, z: -335, r: 8.4 }
  ];
  for (let pi = 0; pi < dragonPonds.length; pi++) {
    const pond = dragonPonds[pi];
    const py = Math.max(
      ctx.getHeight(pond.x, pond.z),
      ctx.getHeight(pond.x - pond.r, pond.z - pond.r),
      ctx.getHeight(pond.x + pond.r, pond.z - pond.r),
      ctx.getHeight(pond.x, pond.z - pond.r)
    );
    // Deeply skirted terraced stone basin so Dragon Eye ponds anchor solidly into the steep Lung Cu hillside.
    stoneParts.push(makeCylinder(pond.r + 1.35, pond.r + 3.2, 18.0, 16, pond.x, py - 8.75, pond.z));
    // Raised stone embankment rim
    const rim = new THREE.TorusGeometry(pond.r + 0.45, 0.52, 6, 18);
    rim.rotateX(Math.PI * 0.5);
    rim.translate(pond.x, py + 0.36, pond.z);
    stoneParts.push(rim);
    // Round emerald Dragon Eye water surface
    pondWaterParts.push(makeCylinder(pond.r, pond.r, 0.16, 18, pond.x, py + 0.24, pond.z));
    // Natural limestone boulders & alpine shrubs along pond shore
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2 + pi * 0.5;
      const bx = pond.x + Math.cos(ba) * (pond.r + 0.95);
      const bz = pond.z + Math.sin(ba) * (pond.r + 0.95);
      const rock = createSculptedRockGeometry(620 + pi * 20 + b, 0.75, 0.55, 0.72, 1);
      rock.translate(bx, py + 0.35, bz);
      graniteParts.push(rock);
    }
  }

  // 5. 3 Lô Lô Chải Earthen-Wall Cottages (*Nhà trình tường đất vàng mái ngói âm dương*)
  const cottages = [
    { x: -364, z: -339, rotY: -0.65, w: 6.4, d: 4.6 },
    { x: -354, z: -347, rotY: -0.95, w: 5.8, d: 4.4 },
    { x: -366, z: -325, rotY: -0.35, w: 6.0, d: 4.5 }
  ];
  for (const cot of cottages) {
    const cCos = Math.cos(cot.rotY);
    const cSin = Math.sin(cot.rotY);
    const gy = Math.max(
      ctx.getHeight(cot.x, cot.z),
      ctx.getHeight(cot.x + cot.w * 0.5 * cCos + cot.d * 0.5 * cSin, cot.z - cot.w * 0.5 * cSin + cot.d * 0.5 * cCos),
      ctx.getHeight(cot.x - cot.w * 0.5 * cCos + cot.d * 0.5 * cSin, cot.z + cot.w * 0.5 * cSin + cot.d * 0.5 * cCos),
      ctx.getHeight(cot.x + cot.w * 0.5 * cCos - cot.d * 0.5 * cSin, cot.z - cot.w * 0.5 * cSin - cot.d * 0.5 * cCos),
      ctx.getHeight(cot.x - cot.w * 0.5 * cCos - cot.d * 0.5 * cSin, cot.z + cot.w * 0.5 * cSin - cot.d * 0.5 * cCos)
    );
    const cStone: THREE.BufferGeometry[] = [];
    const cOchre: THREE.BufferGeometry[] = [];
    const cWood: THREE.BufferGeometry[] = [];
    const cRoof: THREE.BufferGeometry[] = [];
    const cVoid: THREE.BufferGeometry[] = [];

    // Skirted dry-stone foundation pad
    cStone.push(makeBox(cot.w + 0.8, 4.2, cot.d + 0.8, 0, -1.75, 0));
    // Thick ochre rammed-earth walls (2.8m tall)
    cOchre.push(makeBox(cot.w, 2.8, cot.d, 0, 1.75, 0));
    // Recessed doorway & windows: cVoid sits strictly BEHIND protruding 4-sided cWood frames (zero clip!)
    const fz = cot.d * 0.5;
    cVoid.push(makeBox(1.06, 1.86, 0.06, 0, 1.32, fz + 0.02));
    cWood.push(
      makeBox(0.14, 2.02, 0.16, -0.60, 1.38, fz + 0.06),
      makeBox(0.14, 2.02, 0.16, 0.60, 1.38, fz + 0.06),
      makeBox(1.38, 0.16, 0.18, 0, 2.34, fz + 0.07),
      makeBox(1.34, 0.10, 0.16, 0, 0.40, fz + 0.06)
    );
    for (const sx of [-1, 1]) {
      const wx = sx * (cot.w * 0.30);
      cVoid.push(makeBox(0.68, 0.68, 0.06, wx, 1.82, fz + 0.02));
      cWood.push(
        makeBox(0.11, 0.88, 0.14, wx - 0.39, 1.82, fz + 0.05),
        makeBox(0.11, 0.88, 0.14, wx + 0.39, 1.82, fz + 0.05),
        makeBox(0.92, 0.11, 0.16, wx, 2.24, fz + 0.06),
        makeBox(0.92, 0.11, 0.16, wx, 1.40, fz + 0.06),
        makeBox(0.05, 0.68, 0.08, wx, 1.82, fz + 0.06)
      );
    }
    // Exposed timber eave purlins & rafter tail brackets supporting the roof overhang
    for (const zSide of [-1, 1]) {
      cWood.push(makeBox(cot.w + 1.1, 0.14, 0.16, 0, 3.08, zSide * (fz + 0.32)));
      for (let rx = -cot.w * 0.45; rx <= cot.w * 0.46; rx += 0.95) {
        cWood.push(makeBox(0.10, 0.12, 0.72, rx, 3.12, zSide * (fz + 0.22)));
      }
    }
    // Dark yin-yang tiled pitched roof with gentle overhang
    const cotRoof = createGableRoofGeometry(cot.w + 1.45, cot.d + 1.55, 1.78, 0.18, 'x');
    cotRoof.translate(0, 3.16, 0);
    cRoof.push(cotRoof);
    // Uneven jagged cat-ear stacked-stone boundary wall (*tường đá tai mèo*) flanking yard
    const wallSpan = cot.w + 2.8;
    const rockCount = 11;
    for (let r = 0; r < rockCount; r++) {
      const t = r / (rockCount - 1);
      const rx = THREE.MathUtils.lerp(-wallSpan * 0.5, wallSpan * 0.5, t);
      const rh = 0.72 + ((r * 37) % 5) * 0.09;
      const rw = 0.46 + ((r * 19) % 3) * 0.08;
      const rd = 0.24 + ((r * 13) % 3) * 0.06;
      const rockBlock = createSculptedRockGeometry(
        900 + r * 17 + Math.round(cot.x * 3),
        rw,
        rh * 0.55,
        rd,
        1
      );
      rockBlock.translate(rx, 0.38 + rh * 0.38, fz + 1.65 + ((r % 3) - 1) * 0.05);
      cStone.push(rockBlock);
    }

    const applyCot = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
      for (const g of src) {
        g.rotateY(cot.rotY);
        g.translate(cot.x, gy, cot.z);
        dst.push(g);
      }
    };
    applyCot(cStone, stoneParts);
    applyCot(cOchre, ochreParts);
    applyCot(cWood, woodParts);
    applyCot(cRoof, darkRoofParts);
    applyCot(cVoid, voidParts);
  }

  // 6. Clusters of Pink Buckwheat (*Hoa Tam Giác Mạch*) Blossoms flanking stairs & cottages
  const randBw = mulberry32(380340);
  const bwCenters = [
    { x: cx + 10.5, z: cz + 14.5 },
    { x: cx + 15.0, z: cz + 10.5 },
    { x: cx + 17.5, z: cz + 19.5 },
    { x: cx + 11.5, z: cz + 21.5 },
    { x: -372, z: -336 },
    { x: -385, z: -338 },
    { x: -360, z: -332 },
    { x: -428, z: -338 }
  ];
  for (let ci = 0; ci < bwCenters.length; ci++) {
    const bc = bwCenters[ci];
    for (let k = 0; k < 10; k++) {
      const fx = bc.x + (randBw() - 0.5) * 6.5;
      const fz = bc.z + (randBw() - 0.5) * 6.5;
      const fy = ctx.getHeight(fx, fz);
      const rBush = 0.45 + randBw() * 0.38;
      const leaf = createSculptedRockGeometry(710 + ci * 13 + k, rBush, 0.32, rBush, 1);
      leaf.translate(fx, fy + 0.16, fz);
      foliageParts.push(leaf);
      const bloom = createSculptedRockGeometry(810 + ci * 13 + k, rBush * 0.82, 0.24, rBush * 0.82, 1);
      bloom.translate(fx, fy + 0.42, fz);
      buckwheatParts.push(bloom);
    }
  }

  // FIX LC-05: Dragon Mountain blue-tiled stop-over pavilion (*Nhà dừng chân mái ngói xanh lam*) & extended approach stair steps below Lũng Cú (ref 07!)
  const stopX = cx + 8.5;
  const stopZ = cz + 28.0;
  const stopY = Math.max(
    ctx.getHeight(stopX, stopZ),
    ctx.getHeight(stopX - 3.6, stopZ - 2.7),
    ctx.getHeight(stopX + 3.6, stopZ - 2.7),
    ctx.getHeight(stopX - 3.6, stopZ + 2.7),
    ctx.getHeight(stopX + 3.6, stopZ + 2.7)
  );
  stoneParts.push(makeBox(7.2, 4.2, 5.4, stopX, stopY - 1.2, stopZ));
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-2.0, 2.0]) {
      woodParts.push(makeCylinder(0.14, 0.16, 3.25, 6, stopX + ox, stopY + 2.42, stopZ + oz));
    }
  }
  const stopRoof = createVietnameseCurvedRoofGeometry(8.4, 6.6, 4.2, 1.2, 1.85, 0.24);
  stopRoof.translate(stopX, stopY + 4.0, stopZ);
  const btCol = new THREE.Color('#2b5e8c');
  const btArr = new Float32Array(stopRoof.attributes.position.count * 3);
  for (let vi = 0; vi < stopRoof.attributes.position.count; vi++) {
    btArr[vi * 3] = btCol.r;
    btArr[vi * 3 + 1] = btCol.g;
    btArr[vi * 3 + 2] = btCol.b;
  }
  stopRoof.setAttribute('color', new THREE.BufferAttribute(btArr, 3));
  const blueTileMat = ctx.materialLib?.getOrCreateStandard({
    vertexColors: true,
    roughness: 0.78,
    bumpMap: ctx.materials.stone?.bumpMap ?? ctx.materials.terracottaRoof?.bumpMap ?? null,
    bumpScale: 0.035
  }) ?? new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    bumpMap: ctx.materials.stone?.bumpMap ?? ctx.materials.terracottaRoof?.bumpMap ?? null,
    bumpScale: 0.035
  });
  if (!ctx.materialLib) ctx.extraMaterials.push(blueTileMat);
  group.add(new THREE.Mesh(stopRoof, blueTileMat));
  // Extended winding stone stairway descending Dragon Mountain slope + white-globe mountain stair lamps (ref 07_cot_co_lung_cu.jpg!)
  for (let st = 0; st < 20; st++) {
    const sx = cx + 2.5 + st * 0.55;
    const sz = cz + 14.5 + st * 1.25;
    const sy = ctx.getHeight(sx, sz);
    stoneParts.push(makeBox(3.6, 1.85, 1.25, sx, sy - 0.35, sz));
    if (st % 3 === 1 && st <= 16) {
      for (const sSide of [-1, 1]) {
        const lx = sx + sSide * 1.75;
        const lz = sz;
        woodParts.push(makeCylinder(0.05, 0.07, 2.35, 5, lx, sy + 1.45, lz));
        bronzeParts.push(makeCylinder(0.18, 0.14, 0.24, 6, lx, sy + 2.68, lz));
      }
    }
  }

  // Lush 54-tree Núi Rồng (Dragon Mountain) Subtropical Highland Forest & Limestone Pines blanketing slopes & framing blue-tiled pavilion (ref 07!)
  const lcForestBark: THREE.BufferGeometry[] = [];
  const lcForestLeaves: THREE.BufferGeometry[] = [];
  const lcLeafPalette = ['#1f5527', '#2b6a2e', '#387b35', '#1a4722', '#47863b'];
  const addLungCuMountainTree = (tx: number, tz: number, h: number, spread: number, seed: number) => {
    const ty = ctx.getHeight(tx, tz);
    if (ty < 3.0) return;
    lcForestBark.push(makeCylinder(0.14 * (h / 9), 0.30 * (h / 9), h + 1.8, 5, tx, ty + (h - 1.2) * 0.5, tz));
    const tiers = h >= 9.0 ? 3 : 2;
    for (let ti = 0; ti < tiers; ti++) {
      const frac = ti / Math.max(1, tiers - 1);
      const tierY = ty + h * (0.44 + frac * 0.44);
      const tierW = spread * (1.22 - frac * 0.28);
      const tierH = tierW * 0.72;
      const col = new THREE.Color(lcLeafPalette[(Math.abs(Math.round(seed)) + ti) % lcLeafPalette.length]);
      for (let a = 0; a < 3; a++) {
        const ang = (seed * 0.67 + ti * 0.58 + (a * Math.PI) / 3) % Math.PI;
        const card = new THREE.PlaneGeometry(tierW, tierH);
        card.rotateX(a === 0 ? 0.20 : a === 1 ? -0.16 : 0.05);
        card.rotateY(ang);
        card.translate(tx, tierY, tz);
        const cnt = card.attributes.position.count;
        const cols = new Float32Array(cnt * 3);
        for (let ci = 0; ci < cnt; ci++) {
          cols[ci * 3] = col.r;
          cols[ci * 3 + 1] = col.g;
          cols[ci * 3 + 2] = col.b;
        }
        card.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        lcForestLeaves.push(card);
      }
    }
  };
  // Dense emerald canopy ringing Núi Rồng slopes below summit terrace & framing the blue-tiled pavilion & staircase (keeping central stair clear!)
  const lcMtnSpots: Array<[number, number, number, number]> = [
    // Left (SW/W) hillside beside staircase & behind blue-tiled pavilion (central staircase sightline kept 100% unobstructed!)
    [-408, -336, 7.6, 5.8], [-416, -342, 8.8, 6.4], [-424, -346, 9.5, 6.8],
    [-428, -356, 10.2, 7.2], [-426, -368, 9.6, 6.8], [-420, -376, 9.0, 6.5], [-410, -379, 9.4, 6.8],
    [-399, -377, 9.2, 6.6], [-392, -370, 9.8, 7.0], [-391, -358, 8.6, 6.2], [-392, -348, 8.0, 5.8],
    // Mid-slope forest flanking staircase & blue-tiled stop-over pavilion (ref 07 framing!)
    [-412, -333, 8.5, 6.4], [-419, -334, 9.4, 6.8], [-426, -336, 10.2, 7.4], [-408, -326, 8.0, 6.0],
    [-416, -324, 9.2, 6.8], [-423, -326, 9.6, 7.0], [-387, -342, 8.4, 6.0], [-385, -348, 9.4, 6.8],
    [-384, -358, 10.0, 7.2], [-385, -369, 9.6, 7.0], [-386, -334, 7.8, 5.8],
    [-382, -338, 8.8, 6.4], [-384, -328, 8.2, 6.0], [-403, -320, 7.6, 5.8],
    [-409, -319, 8.4, 6.2], [-414, -317, 9.0, 6.6], [-379, -322, 8.0, 6.0],
    // Lower Dragon Mountain slopes & outer limestone hills clothing bare clay contours
    [-434, -348, 11.2, 8.0], [-436, -362, 11.8, 8.4], [-432, -376, 11.0, 7.8], [-422, -386, 10.8, 7.6],
    [-408, -388, 11.4, 8.0], [-394, -384, 10.6, 7.6], [-382, -376, 10.2, 7.4], [-378, -362, 10.6, 7.6],
    [-376, -348, 10.0, 7.2], [-376, -334, 9.2, 6.8], [-426, -318, 9.6, 7.0], [-433, -330, 10.4, 7.4],
    [-418, -349, 7.8, 5.8], [-411, -344, 7.2, 5.4], [-420, -362, 8.6, 6.2],
    [-390, -364, 8.4, 6.0], [-405, -381, 8.8, 6.4], [-416, -378, 8.6, 6.2], [-398, -379, 8.5, 6.2]
  ];
  for (let ti = 0; ti < lcMtnSpots.length; ti++) {
    const [tx, tz, th, tsp] = lcMtnSpots[ti];
    addLungCuMountainTree(tx, tz, th, tsp, 7070 + ti * 13);
  }
  const lcLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
      });
  if (!ctx.materialLib) ctx.extraMaterials.push(lcLeafMat);
  addMergedMesh(group, lcForestBark, ctx.materials.bark, 'LungCuNuiRongForestBark', false, true);
  addMergedMesh(group, lcForestLeaves, lcLeafMat, 'LungCuNuiRongForestCanopy', false, true);

  // Stone Lanterns seated cleanly on Tier-1 terrace flanking SE approach (`HV-NEW-MB-12`)
  graniteParts.push(
    ...createAncientStoneLanternParts(cx + 5.8, balY, cz + 9.5, 0.95),
    ...createAncientStoneLanternParts(cx + 9.5, balY, cz + 5.8, 0.95)
  );
  // 7. LŨNG CÚ & LÔ LÔ CHẢI QC EXPANSIONS (Items 146..157)
  // 146-149. Stepped stone pilgrimage stairway, Đài Vọng Cảnh overlook terrace (with deep hillside skirt!), Trống Đồng display & Sovereignty Stele
  for (let st = 0; st < 8; st++) {
    const sx = cx + 10.5 + st * 1.65;
    const sz = cz + 10.5 + st * 1.65;
    const sy = ctx.getHeight(sx, sz);
    stoneParts.push(makeBox(2.8, 1.45, 2.2, sx, sy - 0.38, sz, -Math.PI * 0.25));
  }
  const ovX = cx + 14.5;
  const ovZ = cz - 6.0;
  const ovY = Math.max(
    ctx.getHeight(ovX, ovZ),
    ctx.getHeight(ovX - 2.6, ovZ - 2.6),
    ctx.getHeight(ovX + 2.6, ovZ - 2.6),
    ctx.getHeight(ovX - 2.6, ovZ + 2.6),
    ctx.getHeight(ovX + 2.6, ovZ + 2.6)
  );
  stoneParts.push(
    makeBox(5.2, 4.2, 5.2, ovX, ovY - 1.45, ovZ),
    ...createPiercedBalustradeParts(ovX - 2.4, ovZ - 2.4, ovX + 2.4, ovZ - 2.4, ovY + 0.65, 0.82, 'chu_van'),
    ...createPiercedBalustradeParts(ovX + 2.4, ovZ - 2.4, ovX + 2.4, ovZ + 2.4, ovY + 0.65, 0.82, 'chu_van')
  );
  bronzeParts.push(...createDongSonDrum3DParts(cx + 9.2, balY, cz + 8.8, 0.72));
  stoneParts.push(makeBox(1.15, 1.55, 0.28, cx + 6.5, balY + 0.78, cz + 11.0));

  // 150-157. Lô Lô Chải dry-stacked stone fences, corn mill, granary shed, Cultural Pavilion (with hillside skirt!), plum/peach blossoms, village gate & Hồ Mắt Rồng pier
  const llcX = cx - 22.0;
  const llcZ = cz + 26.0;
  const llcY = Math.max(
    ctx.getHeight(llcX, llcZ),
    ctx.getHeight(llcX + 5.5, llcZ - 2.5),
    ctx.getHeight(llcX - 4.2, llcZ + 2.5),
    ctx.getHeight(llcX + 8.0, llcZ - 4.5)
  );
  stoneParts.push(
    makeBox(14.0, 1.65, 0.42, llcX, llcY + 0.02, llcZ - 5.5),
    makeBox(0.42, 1.65, 11.0, llcX - 7.0, llcY + 0.02, llcZ),
    makeCylinder(0.48, 0.52, 0.55, 8, llcX + 2.5, llcY + 0.28, llcZ + 1.5),
    makeBox(5.6, 3.6, 4.2, llcX + 5.5, llcY - 1.52, llcZ - 2.5),
    makeBox(3.0, 3.2, 2.6, llcX - 4.2, llcY - 1.45, llcZ + 2.5)
  );
  // 152-153. Timber granary shed & Nhà Văn Hóa Lô Lô Chải community pavilion
  woodParts.push(
    makeBox(2.6, 2.1, 2.2, llcX - 4.2, llcY + 1.15, llcZ + 2.5),
    makeBox(5.2, 0.28, 3.8, llcX + 5.5, llcY + 0.28, llcZ - 2.5)
  );
  darkRoofParts.push(
    makeBox(3.1, 0.35, 2.7, llcX - 4.2, llcY + 2.38, llcZ + 2.5),
    createGableRoofGeometry(5.8, 4.4, 1.35).translate(llcX + 5.5, llcY + 2.75, llcZ - 2.5)
  );
  for (const dx of [-2.2, 2.2]) {
    for (const dz of [-1.5, 1.5]) {
      woodParts.push(makeCylinder(0.11, 0.12, 2.55, 6, llcX + 5.5 + dx, llcY + 1.52, llcZ - 2.5 + dz));
    }
  }
  // 154-155. Peach/plum blossom trees (crossed botanical blossom sprays, cleanly clear of market stalls!) & village entrance arch
  for (const bxOff of [-5.8, 5.8]) {
    const by = ctx.getHeight(llcX + bxOff, llcZ + 5.2);
    woodParts.push(makeCylinder(0.12, 0.18, 2.2, 6, llcX + bxOff, by + 1.1, llcZ + 5.2));
    for (let pCard = 0; pCard < 3; pCard++) {
      const pc = new THREE.PlaneGeometry(2.1, 1.5);
      pc.rotateX(pCard === 0 ? 0.18 : -0.14);
      pc.rotateY((pCard * Math.PI) / 3);
      pc.translate(llcX + bxOff, by + 2.45, llcZ + 5.2);
      buckwheatParts.push(pc);
    }
  }
  const archBaseY = ctx.getHeight(llcX, llcZ + 6.5);
  woodParts.push(
    makeBox(0.24, 3.4, 0.24, llcX - 1.6, archBaseY + 1.5, llcZ + 6.5),
    makeBox(0.24, 3.4, 0.24, llcX + 1.6, archBaseY + 1.5, llcZ + 6.5),
    makeBox(3.8, 0.32, 0.32, llcX, archBaseY + 3.25, llcZ + 6.5)
  );
  // 156-157. Hồ Mắt Rồng viewing pier & terraced retaining wall (aligned to pond rim top!)
  const mrY = Math.max(
    ctx.getHeight(-378, -345),
    ctx.getHeight(-378 - 9.2, -345 - 9.2),
    ctx.getHeight(-378 + 9.2, -345 - 9.2),
    ctx.getHeight(-378, -345 - 9.2)
  );
  woodParts.push(
    makeBox(2.2, 0.24, 3.6, -378, mrY + 0.45, -335.0),
    makeCylinder(0.10, 0.12, 1.85, 5, -378.9, mrY - 0.35, -336.5),
    makeCylinder(0.10, 0.12, 1.85, 5, -377.1, mrY - 0.35, -336.5)
  );
  stoneParts.push(makeBox(12.0, 2.25, 0.65, cx - 16.0, ctx.getHeight(cx - 16.0, cz + 14.0) - 0.20, cz + 14.0));

  addMergedMesh(group, stoneParts, ctx.materials.stone, 'LungCuCitadelStone', true, true, 2.6);
  addMergedMesh(group, graniteParts, ctx.materials.granite, 'LungCuTowerGranite', true, true, 2.4);
  addMergedMesh(group, greenStoneParts, greenStoneMat, 'LungCuDongSonStoneReliefs', true, true, 2.2);
  addMergedMesh(group, redBandParts, lungCuRedBandMat, 'LungCuTerracottaRedBand');
  addMergedMesh(group, dongSonDiscParts, dongSonMedallionMat, 'LungCuDongSonDrumMedallions');

  addMergedMesh(group, bronzeParts, ctx.materials.bronze, 'LungCuDongSonBronze');
  addMergedMesh(group, goldParts, ctx.materials.gold, 'LungCuNationalEmblemGold');
  addMergedMesh(group, steelParts, stainlessMat, 'LungCuFlagstaff');
  addMergedMesh(group, globeLampParts, whiteGlobeMat, 'LungCuGlobeLamps', false, false);
  addMergedMesh(group, voidParts, ctx.materials.darkVoid, 'LungCuShaftVentsVoid', false, false);
  addMergedMesh(group, pondWaterParts, pondWaterMat, 'LungCuDragonEyePonds', false, true);
  addMergedMesh(
    group,
    ochreParts,
    ctx.materials.agedYellowPlaster ?? ctx.materials.yellowOchrePlaster,
    'LoLoChaiEarthenWalls',
    true,
    true,
    2.4
  );
  addMergedMesh(group, woodParts, ctx.materials.darkWood, 'LoLoChaiTimberTrim');
  addMergedMesh(group, darkRoofParts, ctx.materials.darkRoof, 'LoLoChaiYinYangRoofs');
  addMergedMesh(group, foliageParts, highlandFoliageMat, 'LungCuBuckwheatFoliage');
  addMergedMesh(group, buckwheatParts, buckwheatMat, 'LungCuBuckwheatBlossoms');

  // 7B. LŨNG CÚ & LÔ LÔ CHẢI WAVE 2 REAL-WORLD DETAILS (Items 351..360, castShadow = false, 0 new materials)
  const lcW2Stone: THREE.BufferGeometry[] = [];
  const lcW2Wood: THREE.BufferGeometry[] = [];
  const lcW2Crimson: THREE.BufferGeometry[] = [];
  const lcW2Gold: THREE.BufferGeometry[] = [];
  const lcW2Steel: THREE.BufferGeometry[] = [];
  // 351. Chợ Phiên Cao Nguyên (3 highland market stalls with brocade canopies near Lô Lô Chải)
  for (let ms = 0; ms < 3; ms++) {
    const mx = llcX + 9.5 + ms * 3.4;
    const mz = llcZ + 4.5;
    const my = ctx.getHeight(mx, mz);
    lcW2Wood.push(
      makeBox(0.10, 2.2, 0.10, mx - 1.1, my + 1.1, mz - 0.9),
      makeBox(0.10, 2.2, 0.10, mx + 1.1, my + 1.1, mz - 0.9),
      makeBox(0.10, 2.2, 0.10, mx - 1.1, my + 1.1, mz + 0.9),
      makeBox(0.10, 2.2, 0.10, mx + 1.1, my + 1.1, mz + 0.9),
      makeBox(2.0, 0.68, 0.72, mx, my + 0.34, mz)
    );
    lcW2Crimson.push(makeBox(2.55, 0.18, 2.2, mx, my + 2.28, mz));
  }
  // 352-354. Corn-cob drying rack, highland rainwater stone cistern & outdoor hearth with firewood pile
  lcW2Wood.push(
    makeBox(0.10, 1.85, 0.10, llcX - 1.2, llcY + 0.92, llcZ - 2.2),
    makeBox(0.10, 1.85, 0.10, llcX + 1.2, llcY + 0.92, llcZ - 2.2),
    makeBox(2.6, 0.10, 0.10, llcX, llcY + 1.75, llcZ - 2.2),
    makeBox(1.45, 0.62, 0.65, llcX + 4.8, llcY + 0.31, llcZ + 3.2)
  );
  lcW2Gold.push(makeBox(2.2, 0.42, 0.24, llcX, llcY + 1.48, llcZ - 2.2));
  lcW2Stone.push(
    makeBox(1.55, 1.05, 1.15, llcX - 5.2, llcY + 0.52, llcZ - 2.5),
    makeCylinder(0.45, 0.52, 0.32, 6, llcX + 3.2, llcY + 0.16, llcZ + 3.2)
  );
  // 355-360. Northern-frontier milestone bollard, stainless trail lamps, Đài Vọng Cảnh benches, Sơn Thần pedestal, Hồ Mắt Rồng skiff & 54-ethnic-groups plaque
  lcW2Stone.push(
    makeBox(0.48, 1.35, 0.36, ovX + 1.8, ovY + 1.32, ovZ - 1.8),
    makeBox(1.65, 0.44, 0.48, ovX - 0.8, ovY + 0.88, ovZ + 1.5),
    makeBox(0.68, 0.95, 0.58, cx + 12.8, ctx.getHeight(cx + 12.8, cz + 14.5) + 0.48, cz + 14.5),
    makeBox(1.25, 1.45, 0.26, cx - 7.5, yBase + tier1H + 0.72, cz + 8.5)
  );
  lcW2Gold.push(makeBox(0.32, 0.32, 0.40, ovX + 1.8, ovY + 1.72, ovZ - 1.8));
  for (let tl = 0; tl < 4; tl++) {
    const tx = cx + 11.5 + tl * 2.8;
    const tz = cz + 11.5 + tl * 2.8;
    lcW2Steel.push(makeCylinder(0.04, 0.06, 2.2, 5, tx + 1.8, ctx.getHeight(tx + 1.8, tz) + 1.1, tz));
  }
  lcW2Wood.push(makeBox(2.8, 0.34, 0.85, -376.5, mrY + 0.22, -339.2, 0.42));

  addMergedMesh(group, lcW2Stone, ctx.materials.stone, 'LungCuWave2Stone', false, true);
  addMergedMesh(group, lcW2Wood, ctx.materials.darkWood, 'LungCuWave2Wood', false, true);
  addMergedMesh(group, lcW2Crimson, ctx.materials.crimsonLacquer, 'LungCuWave2Crimson', false, true);
  addMergedMesh(group, lcW2Gold, ctx.materials.gold, 'LungCuWave2Gold', false, false);
  addMergedMesh(group, lcW2Steel, stainlessMat, 'LungCuWave2Steel', false, false);

  // 7C. LŨNG CÚ & LÔ LÔ CHẢI WAVE 3 REAL-WORLD DETAILS (Items 701..720, castShadow = false, 0 new materials)
  const lcW3Stone: THREE.BufferGeometry[] = [];
  const lcW3Wood: THREE.BufferGeometry[] = [];
  const lcW3Roof: THREE.BufferGeometry[] = [];
  const lcW3Crimson: THREE.BufferGeometry[] = [];
  const lcW3Bronze: THREE.BufferGeometry[] = [];
  const lcW3Gold: THREE.BufferGeometry[] = [];
  const lcW3Steel: THREE.BufferGeometry[] = [];
  // 701-702. H'Mong/Lô Lô weaving shed (deep hillside skirt!) & wooden weaving loom with brocade
  const wvX = llcX - 8.5;
  const wvZ = llcZ - 1.5;
  const wvY = Math.max(ctx.getHeight(wvX, wvZ), ctx.getHeight(wvX - 2.2, wvZ - 1.8), ctx.getHeight(wvX + 2.2, wvZ + 1.8));
  lcW3Stone.push(makeBox(4.6, 3.6, 3.8, wvX, wvY - 1.55, wvZ));
  for (const dx of [-1.8, 1.8]) {
    for (const dz of [-1.4, 1.4]) {
      lcW3Wood.push(makeCylinder(0.10, 0.12, 2.55, 6, wvX + dx, wvY + 1.38, wvZ + dz));
    }
  }
  lcW3Roof.push(createGableRoofGeometry(5.2, 4.4, 1.25).translate(wvX, wvY + 2.65, wvZ));
  lcW3Wood.push(makeBox(1.55, 1.05, 1.15, wvX, wvY + 0.78, wvZ));
  lcW3Crimson.push(makeBox(1.25, 0.08, 0.95, wvX, wvY + 1.08, wvZ));
  // 703-704. H'Mong blacksmith forge (deep hillside skirt!), anvil & tool rack
  const fgX = llcX + 9.2;
  const fgZ = llcZ - 5.5;
  const fgY = Math.max(ctx.getHeight(fgX, fgZ), ctx.getHeight(fgX - 1.8, fgZ - 1.6), ctx.getHeight(fgX + 1.8, fgZ + 1.6));
  lcW3Stone.push(
    makeBox(3.8, 3.4, 3.4, fgX, fgY - 1.45, fgZ),
    makeBox(0.95, 0.85, 0.75, fgX - 0.6, fgY + 0.68, fgZ),
    makeBox(0.55, 0.52, 0.42, fgX + 0.6, fgY + 0.52, fgZ)
  );
  for (const dx of [-1.5, 1.5]) {
    for (const dz of [-1.3, 1.3]) {
      lcW3Wood.push(makeBox(0.11, 2.45, 0.11, fgX + dx, fgY + 1.35, fgZ + dz));
    }
  }
  lcW3Roof.push(makeBox(4.4, 0.28, 3.9, fgX, fgY + 2.62, fgZ));
  lcW3Wood.push(makeBox(1.35, 1.25, 0.14, fgX + 2.1, fgY + 0.88, fgZ));
  // 705-714. 3 dry-stacked limestone terraces (deep hillside skirts!), pony stable (with roof!), corn-wine jars, Lô Lô bronze drums, 2nd corn millstone, brocade drying rack, West Dragon Eye pier, benches, village lanterns & buckwheat beds
  for (let tr = 0; tr < 3; tr++) {
    const tz = llcZ - 9.5 - tr * 2.4;
    const ty = Math.max(ctx.getHeight(llcX, tz), ctx.getHeight(llcX - 6.0, tz), ctx.getHeight(llcX + 6.0, tz));
    lcW3Stone.push(makeBox(16.0, 2.85, 0.65, llcX, ty - 0.55, tz));
  }
  const stblY = Math.max(ctx.getHeight(llcX - 10.5, llcZ + 4.5), ctx.getHeight(llcX - 12.2, llcZ + 3.0));
  lcW3Stone.push(makeBox(3.8, 3.2, 3.0, llcX - 10.5, stblY - 1.45, llcZ + 4.5));
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.25, 1.25]) {
      lcW3Wood.push(makeBox(0.11, 2.35, 0.11, llcX - 10.5 + dx, stblY + 1.15, llcZ + 4.5 + dz));
    }
  }
  lcW3Wood.push(
    makeBox(3.4, 1.15, 0.14, llcX - 10.5, stblY + 0.72, llcZ + 5.8),
    makeBox(0.14, 1.15, 2.6, llcX - 12.1, stblY + 0.72, llcZ + 4.5),
    makeBox(0.14, 1.15, 2.6, llcX - 8.9, stblY + 0.72, llcZ + 4.5)
  );
  lcW3Roof.push(makeBox(4.2, 0.28, 3.4, llcX - 10.5, stblY + 2.38, llcZ + 4.5));
  for (let j = 0; j < 4; j++) {
    lcW3Bronze.push(makeCylinder(0.18, 0.24, 0.52, 6, llcX + 2.8 + j * 0.65, llcY + 0.26, llcZ - 0.5));
  }
  lcW3Bronze.push(
    makeCylinder(0.32, 0.36, 0.42, 6, llcX + 4.6, llcY + 0.62, llcZ - 2.5),
    makeCylinder(0.32, 0.36, 0.42, 6, llcX + 6.4, llcY + 0.62, llcZ - 2.5)
  );
  lcW3Stone.push(makeCylinder(0.45, 0.48, 0.48, 6, -360.5, ctx.getHeight(-360.5, -335.5) + 0.24, -335.5));
  lcW3Wood.push(
    makeBox(0.08, 1.85, 0.08, llcX + 1.5, llcY + 0.88, llcZ + 4.8),
    makeBox(0.08, 1.85, 0.08, llcX + 3.5, llcY + 0.88, llcZ + 4.8),
    makeBox(2.2, 0.08, 0.08, llcX + 2.5, llcY + 1.75, llcZ + 4.8)
  );
  lcW3Crimson.push(makeBox(1.85, 0.92, 0.06, llcX + 2.5, llcY + 1.25, llcZ + 4.8));
  const wmrY = Math.max(
    ctx.getHeight(-440.0, -335.0),
    ctx.getHeight(-440.0 - 8.4, -335.0 - 8.4),
    ctx.getHeight(-440.0 + 8.4, -335.0 - 8.4),
    ctx.getHeight(-440.0, -335.0 - 8.4)
  );
  lcW3Stone.push(
    makeBox(2.4, 2.85, 3.2, -440.0, wmrY - 0.85, -326.2),
    makeBox(1.65, 0.42, 0.52, -371.5, ctx.getHeight(-371.5, -340.5) + 0.21, -340.5)
  );
  // Round 4 Focal Upgrade: Hà Giang Panoramic Stone Viewing Balcony & Compass Rose Plinth + Lô Lô Bronze Drum Pavilion
  const r4BalX = llcX;
  const r4BalZ = llcZ + 12.5;
  const r4BalY = Math.max(
    ctx.getHeight(r4BalX, r4BalZ),
    ctx.getHeight(r4BalX - 4.5, r4BalZ),
    ctx.getHeight(r4BalX + 4.5, r4BalZ)
  );
  // Deep hillside retaining skirt (-3.5m) sealing stone viewing terrace into slope
  lcW3Stone.push(makeBox(10.8, 4.2, 5.6, r4BalX, r4BalY - 1.85, r4BalZ));
  lcW3Bronze.push(makeCylinder(1.45, 1.55, 0.22, 8, r4BalX, r4BalY + 0.36, r4BalZ));
  lcW3Gold.push(makeBox(2.4, 0.08, 0.16, r4BalX, r4BalY + 0.50, r4BalZ), makeBox(0.16, 0.08, 2.4, r4BalX, r4BalY + 0.50, r4BalZ));
  for (let b = -2; b <= 2; b++) {
    lcW3Stone.push(makeBox(0.45, 1.05, 0.45, r4BalX + b * 2.4, r4BalY + 0.78, r4BalZ + 2.55));
  }
  lcW3Stone.push(makeBox(10.2, 0.16, 0.28, r4BalX, r4BalY + 1.24, r4BalZ + 2.55));
  // Ceremonial Lô Lô Bronze Drum Pavilion flanking Lô Lô Chải village square
  const dpX = llcX + 11.5;
  const dpZ = llcZ + 4.0;
  const dpY = Math.max(ctx.getHeight(dpX, dpZ), ctx.getHeight(dpX - 2.0, dpZ - 2.0), ctx.getHeight(dpX + 2.0, dpZ + 2.0));
  lcW3Stone.push(makeBox(4.8, 3.2, 4.8, dpX, dpY - 1.35, dpZ));
  for (const dx of [-1.85, 1.85]) {
    for (const dz of [-1.85, 1.85]) {
      lcW3Crimson.push(makeCylinder(0.13, 0.15, 3.2, 6, dpX + dx, dpY + 1.85, dpZ + dz));
    }
  }
  lcW3Roof.push(createVietnameseCurvedRoofGeometry(5.8, 5.8, 1.4, 1.4, 1.65, 0.34, 4, 3).translate(dpX, dpY + 3.45, dpZ));
  lcW3Bronze.push(makeCylinder(0.75, 0.68, 0.92, 8, dpX, dpY + 0.72, dpZ));
  lcW3Gold.push(makeCylinder(0.78, 0.78, 0.08, 8, dpX, dpY + 1.18, dpZ));
  for (let lp = 0; lp < 4; lp++) {
    const lx = llcX - 4.0 + lp * 4.0;
    const ly = ctx.getHeight(lx, llcZ + 6.0);
    lcW3Wood.push(makeCylinder(0.05, 0.06, 2.35, 5, lx, ly + 1.12, llcZ + 6.0));
    lcW3Crimson.push(makeCylinder(0.14, 0.14, 0.30, 6, lx, ly + 2.15, llcZ + 6.0));
  }
  for (const side of [-1, 1]) {
    lcW3Stone.push(makeBox(2.2, 0.42, 1.25, llcX + side * 3.2, archBaseY + 0.21, llcZ + 7.2));
  }
  // 715-720. Mid-climb 2nd rest shelter (deep hillside skirt!), tea counter in stop-over pavilion, Tier 1 history stele, extra binoculars, 6 stair flags & 23°23' compass plinth
  const r2X = cx + 15.8;
  const r2Z = cz + 18.5;
  const r2Y = Math.max(ctx.getHeight(r2X, r2Z), ctx.getHeight(r2X - 1.8, r2Z - 1.6), ctx.getHeight(r2X + 1.8, r2Z + 1.6));
  lcW3Stone.push(makeBox(3.8, 3.8, 3.4, r2X, r2Y - 1.65, r2Z));
  for (const dx of [-1.45, 1.45]) {
    for (const dz of [-1.25, 1.25]) {
      lcW3Wood.push(makeBox(0.11, 2.45, 0.11, r2X + dx, r2Y + 1.35, r2Z + dz));
    }
  }
  lcW3Roof.push(makeBox(4.4, 0.32, 3.9, r2X, r2Y + 2.65, r2Z));
  lcW3Wood.push(makeBox(1.85, 0.78, 0.65, stopX, stopY + 1.25, stopZ));
  lcW3Stone.push(
    makeBox(1.15, 1.55, 0.24, cx - 9.5, balY + 0.78, cz - 3.5),
    makeCylinder(1.15, 1.25, 0.26, 8, cx + 3.5, balY + 0.13, cz - 10.5)
  );
  lcW3Gold.push(makeCylinder(0.65, 0.65, 0.06, 6, cx + 3.5, balY + 0.28, cz - 10.5));
  for (const side of [-1, 1]) {
    lcW3Steel.push(makeCylinder(0.05, 0.07, 1.15, 5, ovX + side * 1.4, ovY + 1.22, ovZ - 2.0));
    lcW3Bronze.push(makeCylinder(0.07, 0.07, 0.38, 6, ovX + side * 1.4, ovY + 1.82, ovZ - 2.0, Math.PI * 0.5));
  }
  for (let sf = 0; sf < 6; sf++) {
    const sDist = 9.0 + sf * 2.6;
    const side = sf % 2 === 0 ? -1 : 1;
    const fx = cx + 0.7071 * sDist + 0.7071 * 3.2 * side;
    const fz = cz + 0.7071 * sDist - 0.7071 * 3.2 * side;
    const fy = ctx.getHeight(fx, fz);
    lcW3Steel.push(makeCylinder(0.03, 0.04, 2.65, 5, fx, fy + 1.28, fz));
    lcW3Crimson.push(makeBox(0.75, 0.52, 0.04, fx + 0.38, fy + 2.35, fz));
  }

  addMergedMesh(group, lcW3Stone, ctx.materials.stone, 'LungCuWave3Stone', false, true);
  addMergedMesh(group, lcW3Wood, ctx.materials.darkWood, 'LungCuWave3Wood', false, true);
  addMergedMesh(group, lcW3Roof, ctx.materials.darkRoof, 'LungCuWave3Roof', false, true);
  addMergedMesh(group, lcW3Crimson, ctx.materials.crimsonLacquer, 'LungCuWave3Crimson', false, true);
  addMergedMesh(group, lcW3Bronze, ctx.materials.bronze, 'LungCuWave3Bronze', false, true);
  addMergedMesh(group, lcW3Gold, ctx.materials.gold, 'LungCuWave3Gold', false, false);

  // 7D. LŨNG CÚ & LÔ LÔ CHẢI WAVE 4 HIGHLAND EXPANSION (Items 1101..1125, castShadow = false, 0 new materials)
  const lcW4Stone: THREE.BufferGeometry[] = [];
  const lcW4Wood: THREE.BufferGeometry[] = [];
  const lcW4Roof: THREE.BufferGeometry[] = [];
  const lcW4Crimson: THREE.BufferGeometry[] = [];
  const lcW4Bronze: THREE.BufferGeometry[] = [];
  const lcW4Gold: THREE.BufferGeometry[] = [];
  const lcW4Steel: THREE.BufferGeometry[] = [];
  // 1101-1103, 1109, 1113-1114, 1120, 1124. 4th Lô Lô Chải homestead (llcX - 15.5, llcZ - 3.5), goat pen, corn racks, mill, jars, cistern & firewood
  const hm4X = llcX - 15.5;
  const hm4Z = llcZ - 3.5;
  const hm4Y = Math.max(ctx.getHeight(hm4X, hm4Z), ctx.getHeight(hm4X - 2.6, hm4Z - 2.0), ctx.getHeight(hm4X + 2.6, hm4Z + 2.0));
  lcW4Stone.push(
    makeBox(5.8, 4.0, 4.4, hm4X, hm4Y - 1.75, hm4Z),
    makeBox(6.8, 0.85, 0.36, hm4X, hm4Y + 0.65, hm4Z + 3.0),
    makeCylinder(0.42, 0.46, 0.46, 6, llcX - 13.0, ctx.getHeight(llcX - 13.0, llcZ - 2.0) + 0.23, llcZ - 2.0),
    makeBox(1.55, 1.05, 1.25, llcX - 10.5, ctx.getHeight(llcX - 10.5, llcZ - 5.5) + 0.52, llcZ - 5.5)
  );
  lcW4Gold.push(makeBox(5.0, 2.45, 3.6, hm4X, hm4Y + 1.48, hm4Z));
  lcW4Roof.push(createGableRoofGeometry(5.9, 4.5, 1.45).translate(hm4X, hm4Y + 2.72, hm4Z));
  lcW4Wood.push(makeBox(1.35, 0.55, 0.55, hm4X + 2.7, hm4Y + 0.52, hm4Z - 0.8));
  for (let j = 0; j < 4; j++) {
    lcW4Bronze.push(makeCylinder(0.16, 0.22, 0.48, 6, hm4X - 1.5 + j * 0.65, hm4Y + 0.48, hm4Z + 2.0));
  }
  const gpY = Math.max(ctx.getHeight(llcX - 16.5, llcZ + 2.5), ctx.getHeight(llcX - 18.0, llcZ + 1.2));
  lcW4Stone.push(
    makeBox(3.4, 3.4, 2.8, llcX - 16.5, gpY - 1.45, llcZ + 2.5),
    makeBox(3.2, 1.05, 0.28, llcX - 16.5, gpY + 0.72, llcZ + 3.8)
  );
  for (const dx of [-1.4, 1.4]) {
    for (const dz of [-1.1, 1.1]) {
      lcW4Wood.push(makeBox(0.10, 2.25, 0.10, llcX - 16.5 + dx, gpY + 1.18, llcZ + 2.5 + dz));
    }
  }
  lcW4Roof.push(makeBox(3.8, 0.26, 3.2, llcX - 16.5, gpY + 2.38, llcZ + 2.5));
  for (const crz of [llcZ - 7.5, llcZ - 9.2]) {
    const cry = ctx.getHeight(llcX - 14.5, crz);
    lcW4Wood.push(
      makeBox(0.08, 1.85, 0.08, llcX - 15.5, cry + 0.88, crz),
      makeBox(0.08, 1.85, 0.08, llcX - 13.5, cry + 0.88, crz),
      makeBox(2.2, 0.08, 0.08, llcX - 14.5, cry + 1.75, crz)
    );
    lcW4Gold.push(makeBox(1.85, 0.44, 0.24, llcX - 14.5, cry + 1.42, crz));
  }
  // 1104-1105, 1115, 1117-1119, 1121-1123, 1125. Buckwheat stall, water trough, khèn table, buckwheat fence, steps, lanterns, benches, Geopark stele, slab & signpost
  const bwStY = Math.max(ctx.getHeight(llcX + 6.5, llcZ + 8.5), ctx.getHeight(llcX + 5.3, llcZ + 7.5));
  lcW4Stone.push(
    makeBox(2.8, 2.6, 2.2, llcX + 6.5, bwStY - 1.25, llcZ + 8.5),
    makeBox(1.45, 0.55, 0.72, llcX - 6.5, ctx.getHeight(llcX - 6.5, llcZ + 7.5) + 0.28, llcZ + 7.5),
    makeBox(0.88, 1.38, 0.22, ovX - 1.8, ovY + 1.32, ovZ - 1.8),
    makeBox(1.85, 0.18, 1.15, llcX - 2.5, ctx.getHeight(llcX - 2.5, llcZ + 8.5) + 0.10, llcZ + 8.5)
  );
  for (const dx of [-1.1, 1.1]) {
    for (const dz of [-0.85, 0.85]) {
      lcW4Wood.push(makeBox(0.10, 2.25, 0.10, llcX + 6.5 + dx, bwStY + 1.05, llcZ + 8.5 + dz));
    }
  }
  lcW4Crimson.push(
    makeBox(2.6, 0.20, 2.1, llcX + 6.5, bwStY + 2.24, llcZ + 8.5),
    makeCylinder(0.14, 0.14, 0.30, 6, llcX - 1.1, archBaseY + 2.95, llcZ + 6.5),
    makeCylinder(0.14, 0.14, 0.30, 6, llcX + 1.1, archBaseY + 2.95, llcZ + 6.5)
  );
  lcW4Wood.push(
    makeBox(1.95, 0.65, 0.65, llcX + 6.5, bwStY + 0.32, llcZ + 8.5),
    makeBox(1.45, 0.68, 0.62, llcX + 12.8, ctx.getHeight(llcX + 12.8, llcZ + 7.5) + 0.34, llcZ + 7.5),
    makeBox(5.2, 0.72, 0.12, cx + 12.5, ctx.getHeight(cx + 12.5, cz + 15.5) + 0.36, cz + 15.5),
    makeBox(1.85, 0.44, 0.48, stopX - 1.6, stopY + 1.12, stopZ + 1.2),
    makeBox(1.85, 0.44, 0.48, stopX + 1.6, stopY + 1.12, stopZ + 1.2)
  );
  lcW4Bronze.push(makeCylinder(0.06, 0.08, 2.15, 6, stopX - 4.2, ctx.getHeight(stopX - 4.2, stopZ) + 1.08, stopZ));
  for (let st = 0; st < 4; st++) {
    const sy = ctx.getHeight(llcX, llcZ + 7.8 + st * 0.7);
    lcW4Stone.push(makeBox(3.4, 0.52, 0.68, llcX, sy - 0.08, llcZ + 7.8 + st * 0.7));
  }
  // 1106-1108, 1110-1112, 1116. North-Ridge Border Overlook (cx - 16.5, cz - 14.5), Milestone 428, stair lanterns, cairns & flagpole
  const nrX = cx - 16.5;
  const nrZ = cz - 14.5;
  const nrY = Math.max(ctx.getHeight(nrX, nrZ), ctx.getHeight(nrX - 2.2, nrZ - 2.2), ctx.getHeight(nrX + 2.2, nrZ + 2.2));
  lcW4Stone.push(
    makeBox(4.8, 4.2, 4.8, nrX, nrY - 1.85, nrZ),
    makeBox(4.6, 0.72, 0.22, nrX, nrY + 0.62, nrZ - 2.2),
    makeBox(0.55, 1.48, 0.38, nrX, nrY + 0.95, nrZ + 2.3),
    makeCylinder(0.52, 0.34, 0.62, 6, nrX, nrY + 0.56, nrZ)
  );
  lcW4Gold.push(makeBox(0.32, 0.32, 0.42, nrX, nrY + 1.38, nrZ + 2.3));
  for (const dx of [-1.85, 1.85]) {
    for (const dz of [-1.85, 1.85]) {
      lcW4Wood.push(makeCylinder(0.11, 0.13, 2.65, 6, nrX + dx, nrY + 1.50, nrZ + dz));
    }
  }
  lcW4Roof.push(makeBox(5.4, 0.36, 5.4, nrX, nrY + 2.92, nrZ));
  lcW4Steel.push(makeCylinder(0.04, 0.05, 3.6, 5, nrX + 2.8, nrY + 1.72, nrZ));
  lcW4Crimson.push(makeBox(0.85, 0.55, 0.04, nrX + 3.25, nrY + 3.15, nrZ));
  for (let i = 0; i < 4; i++) {
    const lx = cx + 4.5 + i * 1.8;
    const lz = cz + 18.0 + i * 2.4;
    const ly = ctx.getHeight(lx, lz);
    lcW4Stone.push(
      makeBox(0.40, 0.98, 0.40, lx, ly + 0.49, lz),
      makeBox(0.54, 0.16, 0.54, lx, ly + 1.06, lz),
      makeCylinder(0.32, 0.48, 0.65, 5, cx - 12.0 - i * 1.8, ctx.getHeight(cx - 12.0 - i * 1.8, cz - 6.0 - i * 2.0) + 0.32, cz - 6.0 - i * 2.0)
    );
  }
  addMergedMesh(group, lcW4Stone, ctx.materials.stone, 'LungCuWave4Stone', false, true);
  addMergedMesh(group, lcW4Wood, ctx.materials.darkWood, 'LungCuWave4Wood', false, true);
  addMergedMesh(group, lcW4Roof, ctx.materials.darkRoof, 'LungCuWave4Roof', false, true);
  addMergedMesh(group, lcW4Crimson, ctx.materials.crimsonLacquer, 'LungCuWave4Crimson', false, true);
  addMergedMesh(group, lcW4Bronze, ctx.materials.bronze, 'LungCuWave4Bronze', false, true);
  addMergedMesh(group, lcW4Gold, ctx.materials.gold, 'LungCuWave4Gold', false, false);
  addMergedMesh(group, lcW4Steel, stainlessMat, 'LungCuWave4Steel', false, false);
  addMergedMesh(group, lcW3Steel, stainlessMat, 'LungCuWave3Steel', false, false);

  // 7E. LŨNG CÚ & LÔ LÔ CHẢI WAVE 5 STONE ALLEYS & TERRACED GARDENS (Items 1501..1520, castShadow = false, 0 new materials)
  const lcW5Stone: THREE.BufferGeometry[] = [];
  const lcW5Wood: THREE.BufferGeometry[] = [];
  const lcW5Roof: THREE.BufferGeometry[] = [];
  const lcW5Crimson: THREE.BufferGeometry[] = [];
  const lcW5Bronze: THREE.BufferGeometry[] = [];
  const lcW5Gold: THREE.BufferGeometry[] = [];
  const lcW5Steel: THREE.BufferGeometry[] = [];

  // 1501-1515. 5th Lô Lô Chải Rammed-Earth House (llcX + 16.5, llcZ - 2.5), stone alley, terraced buckwheat garden, corn-watch shelter & village props
  const hm5X = llcX + 16.5;
  const hm5Z = llcZ - 2.5;
  const hm5Y = Math.max(ctx.getHeight(hm5X, hm5Z), ctx.getHeight(hm5X - 2.6, hm5Z - 2.0), ctx.getHeight(hm5X + 2.6, hm5Z + 2.0));
  lcW5Stone.push(
    makeBox(5.8, 4.0, 4.4, hm5X, hm5Y - 1.75, hm5Z),
    makeBox(0.38, 0.92, 8.2, llcX + 12.5, ctx.getHeight(llcX + 12.5, llcZ - 1.0) + 0.46, llcZ - 1.0),
    makeCylinder(0.42, 0.46, 0.46, 6, llcX + 14.0, ctx.getHeight(llcX + 14.0, llcZ - 0.5) + 0.23, llcZ - 0.5),
    makeBox(1.55, 1.05, 1.25, llcX + 19.5, ctx.getHeight(llcX + 19.5, llcZ - 2.5) + 0.52, llcZ - 2.5),
    makeBox(1.65, 1.05, 1.45, llcX + 21.0, ctx.getHeight(llcX + 21.0, llcZ - 5.5) + 0.52, llcZ - 5.5),
    makeBox(0.88, 1.42, 0.22, llcX + 10.5, ctx.getHeight(llcX + 10.5, llcZ + 7.5) + 0.71, llcZ + 7.5)
  );
  lcW5Gold.push(makeBox(5.0, 2.45, 3.6, hm5X, hm5Y + 1.48, hm5Z));
  lcW5Roof.push(
    createGableRoofGeometry(5.9, 4.5, 1.45).translate(hm5X, hm5Y + 2.72, hm5Z),
    makeBox(2.0, 0.24, 1.8, llcX + 21.0, ctx.getHeight(llcX + 21.0, llcZ - 5.5) + 1.15, llcZ - 5.5)
  );
  lcW5Wood.push(
    makeBox(1.35, 0.55, 0.55, hm5X, hm5Y + 0.52, hm5Z - 2.5),
    // 1507. Brocade drying rack
    makeBox(0.08, 1.85, 0.08, llcX + 17.6, ctx.getHeight(llcX + 18.5, llcZ - 6.0) + 0.88, llcZ - 6.0),
    makeBox(0.08, 1.85, 0.08, llcX + 19.4, ctx.getHeight(llcX + 18.5, llcZ - 6.0) + 0.88, llcZ - 6.0),
    makeBox(2.0, 0.08, 0.08, llcX + 18.5, ctx.getHeight(llcX + 18.5, llcZ - 6.0) + 1.75, llcZ - 6.0)
  );
  lcW5Crimson.push(makeBox(1.65, 0.82, 0.06, llcX + 18.5, ctx.getHeight(llcX + 18.5, llcZ - 6.0) + 1.22, llcZ - 6.0));
  for (let st = 0; st < 5; st++) {
    const sy = ctx.getHeight(llcX + 13.5, llcZ - 5.0 + st * 1.4);
    lcW5Stone.push(makeBox(1.65, 0.52, 0.82, llcX + 13.5, sy - 0.08, llcZ - 5.0 + st * 1.4));
  }
  for (let t = 0; t < 3; t++) {
    const tz = llcZ + 3.5 + t * 1.8;
    const ty = ctx.getHeight(llcX + 16.5, tz);
    lcW5Stone.push(makeBox(4.2, 0.55, 1.35, llcX + 16.5, ty + 0.15, tz));
    lcW5Bronze.push(makeCylinder(0.16, 0.22, 0.46, 6, llcX + 14.6 + t * 0.6, hm5Y + 0.46, llcZ + 0.2));
  }
  // 1505. Elevated Corn-Watch Shelter (llcX + 20.5, llcZ + 2.5)
  const cwX = llcX + 20.5;
  const cwZ = llcZ + 2.5;
  const cwY = Math.max(ctx.getHeight(cwX, cwZ), ctx.getHeight(cwX - 1.4, cwZ - 1.4), ctx.getHeight(cwX + 1.4, cwZ + 1.4));
  lcW5Stone.push(makeBox(3.0, 3.4, 3.0, cwX, cwY - 1.45, cwZ));
  for (const dx of [-1.15, 1.15]) {
    for (const dz of [-1.15, 1.15]) {
      lcW5Wood.push(makeBox(0.10, 2.45, 0.10, cwX + dx, cwY + 1.32, cwZ + dz));
    }
  }
  lcW5Roof.push(makeBox(3.6, 0.28, 3.6, cwX, cwY + 2.62, cwZ));
  for (const lz of [llcZ - 4.0, llcZ, llcZ + 4.0]) {
    const ly = ctx.getHeight(llcX + 12.5, lz);
    lcW5Stone.push(
      makeBox(0.38, 0.92, 0.38, llcX + 12.5, ly + 0.46, lz),
      makeBox(0.52, 0.16, 0.52, llcX + 12.5, ly + 1.00, lz)
    );
  }
  for (const bz of [llcZ + 5.5, llcZ + 7.5]) {
    lcW5Stone.push(makeBox(1.55, 0.42, 0.48, llcX + 14.5, ctx.getHeight(llcX + 14.5, bz) + 0.21, bz));
  }
  for (const rz of [llcZ + 5.2, llcZ + 6.8]) {
    const ry = ctx.getHeight(llcX + 18.5, rz);
    lcW5Wood.push(
      makeBox(0.08, 1.80, 0.08, llcX + 17.6, ry + 0.85, rz),
      makeBox(0.08, 1.80, 0.08, llcX + 19.4, ry + 0.85, rz)
    );
    lcW5Gold.push(makeBox(1.80, 0.42, 0.22, llcX + 18.5, ry + 1.38, rz));
  }
  // 1516-1520. East-Ridge Lookout Terrace (cx + 15.5, cz - 12.5), flagpole, cairns, stone tea table & signpost
  const erX = cx + 15.5;
  const erZ = cz - 12.5;
  const erY = Math.max(ctx.getHeight(erX, erZ), ctx.getHeight(erX - 2.0, erZ - 2.0), ctx.getHeight(erX + 2.0, erZ + 2.0));
  lcW5Stone.push(
    makeBox(4.4, 4.0, 4.4, erX, erY - 1.75, erZ),
    makeCylinder(0.52, 0.34, 0.62, 6, erX, erY + 0.56, erZ)
  );
  lcW5Wood.push(makeBox(4.2, 0.78, 0.16, erX, erY + 0.62, erZ - 2.0));
  lcW5Steel.push(makeCylinder(0.04, 0.05, 3.6, 5, erX + 2.0, erY + 1.85, erZ));
  lcW5Crimson.push(makeBox(0.85, 0.55, 0.04, erX + 2.45, erY + 3.25, erZ));
  lcW5Bronze.push(makeCylinder(0.06, 0.08, 2.15, 6, cx + 13.5, ctx.getHeight(cx + 13.5, cz - 11.5) + 1.08, cz - 11.5));
  for (let i = 0; i < 3; i++) {
    const cx2 = cx + 12.0 + i * 2.0;
    const cz2 = cz - 6.0 - i * 2.0;
    lcW5Stone.push(makeCylinder(0.30, 0.46, 0.62, 5, cx2, ctx.getHeight(cx2, cz2) + 0.31, cz2));
  }
  addMergedMesh(group, lcW5Stone, ctx.materials.stone, 'LungCuWave5Stone', false, true);
  addMergedMesh(group, lcW5Wood, ctx.materials.darkWood, 'LungCuWave5Wood', false, true);
  addMergedMesh(group, lcW5Roof, ctx.materials.darkRoof, 'LungCuWave5Roof', false, true);
  addMergedMesh(group, lcW5Crimson, ctx.materials.crimsonLacquer, 'LungCuWave5Crimson', false, true);
  addMergedMesh(group, lcW5Bronze, ctx.materials.bronze, 'LungCuWave5Bronze', false, true);
  addMergedMesh(group, lcW5Gold, ctx.materials.gold, 'LungCuWave5Gold', false, false);
  addMergedMesh(group, lcW5Steel, stainlessMat, 'LungCuWave5Steel', false, false);

  // Wave 17 Real-Photo Architectural Details for Cột Cờ Lũng Cú (castShadow = false, 0 new materials):
  // 1) Central Đông Sơn solar-star bosses, inner concentric relief rings & cardinal frog-studs on all 8 bronze drum medallions
  // 2) Molded stone pediment lintel & stepped threshold framing the SE arched entrance portal to the 140-step spiral stair
  // 3) Stainless halyard pulley crown ring, cleat bar & bolted base flange collar on the 13m flagstaff
  const lcW17Stone: THREE.BufferGeometry[] = [];
  const lcW17Gold: THREE.BufferGeometry[] = [];
  const lcW17Steel: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = Math.PI * 0.25 + (i / 8) * Math.PI * 2;
    const rot = Math.PI * 0.5 - ang;
    const bx = cx + Math.cos(ang) * (redBandApothem + 0.12);
    const bz = cz + Math.sin(ang) * (redBandApothem + 0.12);
    const by = redBandY0 + redBandH * 0.5;
    // Raised central Đông Sơn solar-star boss + 4-ray relief star
    const starHub = makeCylinder(0.18, 0.22, 0.06, 8, 0, 0, 0);
    starHub.rotateX(Math.PI * 0.5);
    starHub.rotateY(rot);
    starHub.translate(bx, by, bz);
    lcW17Gold.push(starHub);
    for (let r = 0; r < 2; r++) {
      const ray = makeBox(0.92, 0.065, 0.04, 0, 0, 0);
      ray.rotateZ(r * Math.PI * 0.5);
      ray.rotateY(rot);
      ray.translate(bx, by, bz);
      lcW17Gold.push(ray);
    }
    const innerRing = new THREE.TorusGeometry(0.52, 0.032, 4, 8);
    innerRing.rotateY(rot);
    innerRing.translate(bx, by, bz);
    lcW17Gold.push(innerRing);
  }
  // SE portal (i === 0) molded lintel pediment & threshold step
  const seAng = Math.PI * 0.25;
  const seRot = Math.PI * 0.5 - seAng;
  const seDist = frustumMidApothem + 0.48;
  const seLint = makeBox(2.68, 0.24, 0.98, 0, 2.84, 0);
  seLint.rotateY(seRot);
  seLint.translate(cx + Math.cos(seAng) * seDist, pedTopY, cz + Math.sin(seAng) * seDist);
  const seStep = makeBox(2.55, 0.18, 1.15, 0, 0.09, 0.22);
  seStep.rotateY(seRot);
  seStep.translate(cx + Math.cos(seAng) * seDist, pedTopY, cz + Math.sin(seAng) * seDist);
  lcW17Stone.push(seLint, seStep);
  // Flagstaff halyard pulley bracket, cleat collar & bolted base flange
  lcW17Steel.push(
    makeCylinder(0.64, 0.68, 0.12, 8, cx, poleBaseY + 0.06, cz),
    makeCylinder(0.24, 0.24, 0.14, 8, cx, poleBaseY + poleH - 0.12, cz),
    makeBox(0.62, 0.06, 0.06, cx + 0.14, poleBaseY + 1.45, cz)
  );
  addMergedMesh(group, lcW17Stone, ctx.materials.stone, 'LungCuWave17Stone', false, true);
  addMergedMesh(group, lcW17Gold, ctx.materials.gold, 'LungCuWave17Gold', false, false);
  addMergedMesh(group, lcW17Steel, stainlessMat, 'LungCuWave17Steel', false, false);

  // Wave 23 Real-Photo Architectural Details for Cột Cờ Lũng Cú (castShadow = false, 0 new materials):
  // 1) 4 carved granite summit terrace viewing benches with twin leg pedestals & armrests on Tier-1 terrace
  // 2) Continuous brushed stainless handrail stanchions & twin tubular safety rails flanking the SE granite approach stairway
  const w23LcStone: THREE.BufferGeometry[] = [];
  const w23LcGranite: THREE.BufferGeometry[] = [];
  const w23LcSteel: THREE.BufferGeometry[] = [];
  const w23LcBenchFaces = [3, 4, 6, 7];
  const w23LcBenchR = 11.75;
  for (const w23Face of w23LcBenchFaces) {
    const w23Ang = Math.PI * 0.25 + (w23Face / 8) * Math.PI * 2;
    const w23Rot = Math.PI * 0.5 - w23Ang;
    const w23Bx = cx + Math.cos(w23Ang) * w23LcBenchR;
    const w23Bz = cz + Math.sin(w23Ang) * w23LcBenchR;
    const w23BenchParts: THREE.BufferGeometry[] = [
      makeBox(0.18, 0.42, 0.44, -0.62, 0.21, 0),
      makeBox(0.18, 0.42, 0.44, 0.62, 0.21, 0),
      makeBox(1.68, 0.12, 0.50, 0, 0.48, 0),
      makeBox(0.10, 0.16, 0.46, -0.78, 0.62, 0),
      makeBox(0.10, 0.16, 0.46, 0.78, 0.62, 0)
    ];
    for (let w23Bi = 0; w23Bi < w23BenchParts.length; w23Bi++) {
      const w23Bg = w23BenchParts[w23Bi];
      w23Bg.rotateY(w23Rot);
      w23Bg.translate(w23Bx, balY, w23Bz);
      if (w23Bi === 2) {
        w23LcGranite.push(w23Bg);
      } else {
        w23LcStone.push(w23Bg);
      }
    }
  }
  const w23LcStairIdx = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  for (const w23Side of [-1, 1]) {
    const w23OffX = Math.cos(stairRotY) * 2.32 * w23Side;
    const w23OffZ = -Math.sin(stairRotY) * 2.32 * w23Side;
    let w23PrevX = 0;
    let w23PrevY = 0;
    let w23PrevZ = 0;
    for (let w23Si = 0; w23Si < w23LcStairIdx.length; w23Si++) {
      const w23S = w23LcStairIdx[w23Si];
      const w23Dist = 6.8 + w23S * 0.94;
      const w23Sx = cx + stairDirX * w23Dist + w23OffX;
      const w23Sz = cz + stairDirZ * w23Dist + w23OffZ;
      const w23StepCenterX = cx + stairDirX * w23Dist;
      const w23StepCenterZ = cz + stairDirZ * w23Dist;
      const w23Sy = THREE.MathUtils.lerp(
        yBase + 3.05,
        Math.max(yBase - 4.2, ctx.getHeight(w23StepCenterX, w23StepCenterZ) + 0.35),
        w23S / (stairSteps - 1)
      );
      w23LcSteel.push(makeCylinder(0.03, 0.036, 0.92, 5, w23Sx, w23Sy + 0.46, w23Sz));
      if (w23Si > 0) {
        const w23Dx = w23Sx - w23PrevX;
        const w23Dy = w23Sy - w23PrevY;
        const w23Dz = w23Sz - w23PrevZ;
        const w23Horiz = Math.hypot(w23Dx, w23Dz);
        const w23Len = Math.hypot(w23Horiz, w23Dy);
        const w23Pitch = Math.atan2(-w23Dy, w23Horiz);
        const w23Mx = (w23PrevX + w23Sx) * 0.5;
        const w23My = (w23PrevY + w23Sy) * 0.5;
        const w23Mz = (w23PrevZ + w23Sz) * 0.5;
        for (const w23Rh of [0.88, 0.48]) {
          const w23Rail = makeBox(0.045, 0.045, w23Len + 0.04, 0, 0, 0);
          w23Rail.rotateX(w23Pitch);
          w23Rail.rotateY(stairRotY);
          w23Rail.translate(w23Mx, w23My + w23Rh, w23Mz);
          w23LcSteel.push(w23Rail);
        }
      }
      w23PrevX = w23Sx;
      w23PrevY = w23Sy;
      w23PrevZ = w23Sz;
    }
  }
  addMergedMesh(group, w23LcStone, ctx.materials.stone, 'LungCuWave23Stone', false, true);
  addMergedMesh(group, w23LcGranite, ctx.materials.granite, 'LungCuWave23Granite', false, true);
  addMergedMesh(group, w23LcSteel, stainlessMat, 'LungCuWave23Steel', false, false);

  // Wave 28 Real-Photo Architectural Upgrade for Cột Cờ Lũng Cú (castShadow = false, 0 new materials):
  // Summit bronze geographic compass plaque pedestal on the NW circular observation deck
  const w28LcStone: THREE.BufferGeometry[] = [];
  const w28LcBronze: THREE.BufferGeometry[] = [];
  const w28LcGold: THREE.BufferGeometry[] = [];
  const w28CompAng = Math.PI * 0.75;
  const w28CompRot = Math.PI * 0.5 - w28CompAng;
  const w28CompX = cx + Math.cos(w28CompAng) * 2.65;
  const w28CompZ = cz + Math.sin(w28CompAng) * 2.65;
  w28LcStone.push(
    makeCylinder(0.62, 0.72, 0.16, 8, w28CompX, railY + 0.08, w28CompZ),
    makeCylinder(0.46, 0.54, 0.76, 8, w28CompX, railY + 0.54, w28CompZ)
  );
  const w28CompTilt = -0.28;
  const w28Lectern = makeBox(0.92, 0.10, 0.68, 0, 0, 0);
  w28Lectern.rotateX(w28CompTilt);
  w28Lectern.rotateY(w28CompRot);
  w28Lectern.translate(w28CompX, railY + 0.96, w28CompZ);
  w28LcStone.push(w28Lectern);

  const w28PlaqueBase = makeBox(0.78, 0.04, 0.56, 0, 0.06, 0);
  w28PlaqueBase.rotateX(w28CompTilt);
  w28PlaqueBase.rotateY(w28CompRot);
  w28PlaqueBase.translate(w28CompX, railY + 0.96, w28CompZ);
  w28LcBronze.push(w28PlaqueBase);

  const w28CompassRing = new THREE.TorusGeometry(0.20, 0.02, 4, 8);
  w28CompassRing.rotateX(Math.PI * 0.5 + w28CompTilt);
  w28CompassRing.rotateY(w28CompRot);
  w28CompassRing.translate(w28CompX, railY + 1.05, w28CompZ);
  w28LcBronze.push(w28CompassRing);

  const w28CompassHub = makeCylinder(0.055, 0.065, 0.035, 6, 0, 0.09, 0);
  w28CompassHub.rotateX(w28CompTilt);
  w28CompassHub.rotateY(w28CompRot);
  w28CompassHub.translate(w28CompX, railY + 0.96, w28CompZ);
  w28LcGold.push(w28CompassHub);
  for (let w28Ray = 0; w28Ray < 2; w28Ray++) {
    const w28Needle = makeBox(0.36, 0.025, 0.035, 0, 0.09, 0);
    w28Needle.rotateY(w28Ray * Math.PI * 0.5);
    w28Needle.rotateX(w28CompTilt);
    w28Needle.rotateY(w28CompRot);
    w28Needle.translate(w28CompX, railY + 0.96, w28CompZ);
    w28LcGold.push(w28Needle);
  }
  addMergedMesh(group, w28LcStone, ctx.materials.granite, 'LungCuWave28CompassPedestalStone', false, true);
  addMergedMesh(group, w28LcBronze, ctx.materials.bronze, 'LungCuWave28CompassPlaqueBronze', false, true);
  addMergedMesh(group, w28LcGold, ctx.materials.gold, 'LungCuWave28CompassStarGold', false, false);

  // Monumental 54 m² (9.0m x 6.0m) Animated Waving Crimson Flag with Golden 5-Pointed Star
  const flagW = 9.0;
  const flagH = 6.0;
  const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 24, 14);
  flagGeo.translate(flagW * 0.5 + 0.14, 0, 0);
  const flagMat = addWavingFlagMat(ctx, flagUniforms, {
    waveScale: 1.45,
    showStar: true
  });

  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.name = 'LungCuNationalFlag';
  flagMesh.position.set(cx, poleBaseY + poleH - flagH * 0.5 - 0.25, cz);
  flagMesh.rotation.y = -0.35;
  flagMesh.castShadow = true;
  group.add(flagMesh);
  tagMotifIds(group, [
    'HV-E01', 'HV-E02', 'HV-E03', 'HV-E04', 'HV-I04',
    'HV-NEW-MB-07', 'HV-NEW-MB-08', 'HV-NEW-MB-10', 'HV-NEW-MB-12'
  ]);

  ctx.scene.add(group);
}
