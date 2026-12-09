import * as THREE from 'three';
import {
  buildIndependencePalaceComplex,
  buildNotreDameSaigonComplex
} from '../saigonHeritageBuilder';
import {
  buildBenThanhMarketComplex,
  buildCaiRangFloatingMarketComplex
} from '../benThanhCaiRangBuilder';
import {
  VietnamBuilderContext,
  JunkBoatMotion,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBoatSaddleRoofGeometry,
  createChamTowerGeometry,
  createGothicSpireGeometry,
  createHueImperialHipRoofGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  mergeNormalized,
  mulberry32,
  noise2D
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createChamReliefTympanumParts,
  createHistoricalTankParts,
  createAngularTankParts,
  createUH1HelicopterParts,
  createMangroveTreeParts,
  createGuardianBeastParts,
  createSmoothTaperedTubeGeometry,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createBasReliefPanelParts,
  createBambooBriseSoleilParts,
  createLouverShutterParts,
  createCuaVongParts,
  createAncientStoneLanternParts,
  createLotusPetalRingParts,
  createBoatEyeParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  colorizeGeometry,
  createMergedMesh,
  transformGeometryXYZ
} from '../../../vietnam/geometry/PartsBuilder';
import {
  transformGeo,
  makeMergedMesh,
  addBox,
  addCyl,
  addColoredBox,
  addColoredCylinder,
  createHippedRoofGeometry,
  topWidthSafe,
  addClockDial,
  clampVal,
  addColoredSphere,
  addColoredCone,
  addHeritageStreetlampParts,
  createAnimatedFountainJetMaterial
} from './helpers';



export // ============================================================================
// 9. Phú Quốc — Đảo Ngọc (-335, 515)
//    60m Sunset Pier (z = 472..412), 3 thatched beach pavilions, 10–14m coconut palms
// ============================================================================
function buildPhuQuocIsland(ctx: VietnamBuilderContext): void {
  const cx = -335;
  const cz = 515;

  const group = new THREE.Group();
  group.name = 'PhuQuocIslandComplex';

  const woodParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const lightPoolParts: THREE.BufferGeometry[] = [];
  const boulderParts: THREE.BufferGeometry[] = [];
  const organicParts: THREE.BufferGeometry[] = [];

  // 1. 24m Long Wooden Sunset Pier (*Cầu cảng Hoàng hôn*) elevated +1.1m above sparkling shallow turquoise Bãi Sao cove (y = 1.64m)
  const lagoonY = 1.64;
  const pierX = -335;
  const pierDeckY = 2.75;
  addBox(woodParts, 4.4, 0.24, 24.0, pierX, pierDeckY, 460.0);
  // Sunset viewing deck head at z = 450
  addBox(woodParts, 9.6, 0.28, 7.6, pierX, pierDeckY, 450.0);
  // Beach entry ramp meeting sand at z = 472..476
  const beachY = ctx.getHeight(pierX, 476.0);
  const rampPitch = Math.atan2(pierDeckY - beachY, 4.8);
  addBox(woodParts, 4.4, 0.24, 5.4, pierX, (pierDeckY + beachY) * 0.5, 474.2, 0, -rampPitch, 0);

  // Deep timber pilings down into seabed (y = -3.0m)
  for (let pz = 448.0; pz <= 472.0; pz += 4.8) {
    const halfW = pz < 454.0 ? 4.3 : 1.95;
    for (const sx of [-halfW, halfW]) {
      addCyl(woodParts, 0.16, 0.20, pierDeckY + 3.0, 8, pierX + sx, (pierDeckY - 3.0) * 0.5, pz);
    }
  }
  // Pier railings & warm glowing Sunset Lanterns along the pier
  for (const sx of [-2.05, 2.05]) {
    addBox(woodParts, 0.12, 0.12, 22.0, pierX + sx, pierDeckY + 1.0, 461.0);
    for (let pz = 450.0; pz <= 470.0; pz += 5.0) {
      const isLanternPost = pz <= 466.0;
      const postH = isLanternPost ? 2.85 : 1.05;
      addBox(woodParts, 0.14, postH, 0.14, pierX + sx, pierDeckY + postH * 0.5, pz);
      if (isLanternPost) {
        addBox(woodParts, 0.45, 0.10, 0.10, pierX + sx * 0.88, pierDeckY + 2.8, pz);
        const lx = pierX + sx * 0.78;
        const ly = pierDeckY + 2.42;
        const lantern = createRibbedLanternShellGeometry(0.28, 0.64, 8, 6);
        lantern.translate(lx, ly, pz);
        lanternParts.push(lantern);

        const cap = createLanternCapGeometry(0.28, 0.64);
        cap.translate(lx, ly, pz);
        woodParts.push(cap);

        const core = createLanternCoreGeometry(0.28, 0.64);
        core.translate(lx, ly, pz);
        lanternCoreParts.push(core);

        const pool = new THREE.CircleGeometry(1.9, 8);
        pool.rotateX(-Math.PI * 0.5);
        pool.translate(lx, pierDeckY + 0.14, pz);
        lightPoolParts.push(pool);
      }
    }
  }

  // [161][162] Pier T-head safety perimeter railings + Cầu Hôn (Kiss Bridge) inspired sunset viewing arch & mooring cleats (z = 446.4..453.6)
  addBox(woodParts, 9.6, 0.12, 0.12, pierX, pierDeckY + 1.0, 446.4);
  const kissArch = new THREE.TorusGeometry(1.65, 0.12, 5, 10, Math.PI);
  kissArch.translate(pierX, pierDeckY + 1.15, 446.6);
  organicParts.push(colorizeGeometry(kissArch, '#d84e3a'));
  for (const sx of [-4.65, 4.65]) {
    addBox(woodParts, 0.12, 0.12, 7.6, pierX + sx, pierDeckY + 1.0, 450.0);
    addBox(woodParts, 2.7, 0.12, 0.12, pierX + sx * 0.72, pierDeckY + 1.0, 453.6);
    addBox(woodParts, 0.14, 1.05, 0.14, pierX + sx, pierDeckY + 0.52, 446.4);
    addBox(woodParts, 0.14, 1.05, 0.14, pierX + sx, pierDeckY + 0.52, 453.6);
    const ring = new THREE.TorusGeometry(0.28, 0.07, 5, 10);
    ring.translate(pierX + sx * 0.92, pierDeckY + 0.85, 450.0);
    organicParts.push(colorizeGeometry(ring, '#e85a24'));
  }

  // 2. Three Grounded Thatched Beach Resort Pavilions Furnished with Sun Loungers, Coconuts & Waterfront Beach Swing!
  const pavilions: Array<[number, number, number]> = [
    [-351.0, 477.5, 0.30],
    [-319.0, 478.0, -0.28],
    [-364.0, 489.0, 0.55]
  ];
  for (const [px, pz, pyaw] of pavilions) {
    const py = ctx.getHeight(px, pz);
    for (const ox of [-2.4, 2.4]) {
      for (const oz of [-2.2, 2.2]) {
        const post = new THREE.CylinderGeometry(0.14, 0.17, 6.2, 8);
        post.translate(ox, 0.75, oz);
        post.rotateY(pyaw);
        post.translate(px, py, pz);
        woodParts.push(post);
      }
    }
    addBox(woodParts, 5.8, 2.6, 5.4, px, py - 0.9, pz, pyaw);
    // Sun loungers + white cushions + low table with green coconuts
    for (const lxOff of [-1.25, 1.25]) {
      const lFrame = new THREE.BoxGeometry(0.95, 0.22, 2.2);
      lFrame.translate(lxOff, 0.52, 0);
      lFrame.rotateY(pyaw);
      lFrame.translate(px, py, pz);
      woodParts.push(lFrame);
      const cushion = new THREE.BoxGeometry(0.86, 0.12, 2.0);
      cushion.translate(lxOff, 0.68, 0);
      cushion.rotateY(pyaw);
      cushion.translate(px, py, pz);
      organicParts.push(colorizeGeometry(cushion, '#f5f2ea'));
    }
    const coco = new THREE.SphereGeometry(0.14, 7, 5);
    coco.translate(px, py + 0.72, pz);
    organicParts.push(colorizeGeometry(coco, '#4f8c30'));

    const thatch = createVietnameseCurvedRoofGeometry(7.6, 7.0, 0.4, 0.4, 2.6, 0.28);
    thatch.rotateY(pyaw);
    thatch.translate(px, py + 3.6, pz);
    organicParts.push(colorizeGeometry(thatch, '#c49b52'));
  }
  // FIX PQ-05: Beachfront dark-red tin-roofed seafood pavilion & 6 colorful beach umbrellas with loungers along Phú Quốc Bãi Sao (ref 36!)
  const restX = -318.0;
  const restZ = 492.0;
  const restY = ctx.getHeight(restX, restZ);
  for (const ox of [-5.2, 0, 5.2]) {
    for (const oz of [-2.4, 2.4]) {
      addCyl(woodParts, 0.10, 0.12, 3.0, 6, restX + ox, restY + 1.5, restZ + oz);
    }
  }
  const restRoof = createHippedRoofGeometry(12.2, 6.2, 10.2, 0.4, 1.55);
  restRoof.translate(restX, restY + 3.0, restZ);
  organicParts.push(colorizeGeometry(restRoof, '#7d221c'));
  const umbCols = ['#d92e2e', '#1e74b8', '#e6a822', '#269458', '#d92e2e', '#1e74b8'];
  for (let u = 0; u < 6; u++) {
    const ux = -352.0 + u * 6.8;
    const uz = 478.0 + (u % 2) * 2.2;
    const uy = ctx.getHeight(ux, uz);
    addColoredCylinder(organicParts, '#d4d0c5', 0.03, 0.035, 2.15, 5, ux, uy + 1.05, uz);
    const canopy = new THREE.CylinderGeometry(0.06, 1.18, 0.42, 7);
    canopy.translate(ux, uy + 2.18, uz);
    organicParts.push(colorizeGeometry(canopy, umbCols[u]));
    addColoredBox(organicParts, '#ebe6da', 0.72, 0.24, 1.75, ux + 0.55, uy + 0.22, uz + 0.3);
  }
  // Woven beach hammock slung between 2 sturdy wooden posts & waterfront timber swing with 2 vertical ropes at (-344, 470)
  const hamY = ctx.getHeight(-356, 472);
  for (const hxPost of [-357.75, -354.25]) {
    addCyl(woodParts, 0.10, 0.13, 2.35, 7, hxPost, hamY + 0.95, 472.5);
  }
  const hammock = new THREE.CylinderGeometry(0.42, 0.42, 3.2, 8, 1, true, 0, Math.PI);
  hammock.rotateZ(Math.PI * 0.5);
  hammock.translate(-356.0, hamY + 1.15, 472.5);
  organicParts.push(colorizeGeometry(hammock, '#e8dcc0'));
  for (const sx of [-345.2, -342.8]) {
    addCyl(woodParts, 0.09, 0.11, 3.2, 6, sx, 1.4, 469.5);
  }
  addCyl(woodParts, 0.08, 0.08, 2.8, 6, -344.0, 2.95, 469.5, 0, 0, Math.PI * 0.5);
  // 2 Vertical braided hanging ropes connecting crossbar (y=2.95) down to wooden swing seat (y=0.95)!
  for (const rx of [-344.52, -343.48]) {
    addColoredCylinder(organicParts, '#cbb682', 0.024, 0.024, 2.02, 5, rx, 1.95, 469.5);
  }
  addBox(woodParts, 1.25, 0.10, 0.45, -344.0, 0.95, 469.5);

  // 2b. Authentic Mũi Dinh Cậu Cape Shrine & Dương Đông Lighthouse on NW Granite Headland (-372, 476) (ref 103)
  const dcX = -372.0;
  const dcZ = 476.0;
  // FIXED P0: Lower dcRock top cleanly below dcDeckY = 4.95m so it NEVER clips through Miếu Dinh Cậu!
  const dcRock = createSculptedRockGeometry(905, 8.2, 2.45, 7.6, 2);
  dcRock.translate(dcX, 1.35, dcZ);
  boulderParts.push(dcRock);
  // Iconic sea-stack crag jutting off the western headland tip
  const seaStack = createSculptedRockGeometry(909, 3.2, 3.6, 2.9, 2);
  seaStack.translate(dcX - 8.5, 1.95, dcZ - 4.2);
  boulderParts.push(seaStack);

  const dcDeckY = 4.95;
  const dcStoneParts: THREE.BufferGeometry[] = [];
  // White/weathered-concrete shrine terrace deck supported on 2-STORY EXPOSED GRID COLUMNS & MID-HEIGHT TIE-BEAMS (PQ-02 — ref 103!)
  addColoredBox(organicParts, '#f2efe6', 9.4, 0.48, 8.6, dcX, dcDeckY, dcZ);
  for (const cxOff of [-4.2, -1.4, 1.4, 4.2]) {
    for (const czOff of [-3.8, 0.0, 3.8]) {
      addColoredBox(organicParts, '#c7bbb0', 0.46, 3.9, 0.46, dcX + cxOff, dcDeckY - 2.15, dcZ + czOff);
    }
    // Top & mid-height longitudinal concrete tie-beams
    addColoredBox(organicParts, '#c7bbb0', 0.38, 0.42, 8.0, dcX + cxOff, dcDeckY - 0.45, dcZ);
    addColoredBox(organicParts, '#c7bbb0', 0.38, 0.42, 8.0, dcX + cxOff, dcDeckY - 2.20, dcZ);
  }
  for (const czOff of [-3.8, 3.8]) {
    // Top & mid-height transverse concrete tie-beams forming the iconic 2-story open concrete grid frame!
    addColoredBox(organicParts, '#c7bbb0', 8.8, 0.42, 0.38, dcX, dcDeckY - 0.45, dcZ + czOff);
    addColoredBox(organicParts, '#c7bbb0', 8.8, 0.42, 0.38, dcX, dcDeckY - 2.20, dcZ + czOff);
  }
  // White baluster railing ('con_tien') with bright red top rail framing the Dinh Cậu terrace!
  const balRailingParts: THREE.BufferGeometry[] = [
    ...createPiercedBalustradeParts(dcX - 4.5, dcZ - 4.1, dcX + 4.5, dcZ - 4.1, dcDeckY + 0.24, 0.92, 'con_tien'),
    ...createPiercedBalustradeParts(dcX - 4.5, dcZ + 4.1, dcX + 4.5, dcZ + 4.1, dcDeckY + 0.24, 0.92, 'con_tien'),
    ...createPiercedBalustradeParts(dcX - 4.5, dcZ - 4.1, dcX - 4.5, dcZ + 4.1, dcDeckY + 0.24, 0.92, 'con_tien'),
    ...createPiercedBalustradeParts(dcX + 4.5, dcZ - 4.1, dcX + 4.5, dcZ - 1.2, dcDeckY + 0.24, 0.92, 'con_tien')
  ];
  for (const bp of balRailingParts) {
    organicParts.push(colorizeGeometry(bp, '#f4f2eb'));
  }
  // Bright red top cap rail along Dinh Cậu balustrade
  addColoredBox(organicParts, '#c42822', 9.2, 0.12, 0.18, dcX, dcDeckY + 1.20, dcZ - 4.1);
  addColoredBox(organicParts, '#c42822', 9.2, 0.12, 0.18, dcX, dcDeckY + 1.20, dcZ + 4.1);
  addColoredBox(organicParts, '#c42822', 0.18, 0.12, 8.35, dcX - 4.5, dcDeckY + 1.20, dcZ);
  addColoredBox(organicParts, '#c42822', 0.18, 0.12, 3.05, dcX + 4.5, dcDeckY + 1.20, dcZ - 2.65);

  // FIX PQ-04: Beveled Trapezoidal Sloped Concrete Breakwater Causeway (*Con đê chắn sóng bê tông vát*) leading straight into Dinh Cậu!
  const trapShape = new THREE.Shape();
  trapShape.moveTo(-2.7, 0);
  trapShape.lineTo(2.7, 0);
  trapShape.lineTo(1.75, 1.85);
  trapShape.lineTo(-1.75, 1.85);
  trapShape.closePath();
  const causewayGeo = new THREE.ExtrudeGeometry(trapShape, { depth: 17.5, bevelEnabled: false });
  causewayGeo.rotateY(Math.PI * 0.5 - 0.34);
  causewayGeo.translate(dcX + 4.4, 0.10, dcZ + 1.8);
  dcStoneParts.push(causewayGeo);
  // Low concrete curb parapet edges along both sides of causeway promenade
  for (let st = 0; st < 14; st++) {
    addBox(dcStoneParts, 2.8, 0.35, 0.72, dcX + 5.0 + st * 0.50, dcDeckY - st * 0.28, dcZ + 1.8);
  }
  // Seaward Stone Breakwater Arm (*Đê chắn sóng cảng Dương Đông*) extending West-Northwest with Red-and-White Navigation Beacon
  addBox(dcStoneParts, 22.0, 1.65, 3.4, dcX - 15.5, 0.95, dcZ - 5.5, 0.25);
  addCyl(dcStoneParts, 2.4, 2.9, 1.9, 8, dcX - 25.8, 1.05, dcZ - 8.2);
  addColoredCylinder(organicParts, '#d62828', 0.52, 0.65, 3.6, 8, dcX - 25.8, 3.6, dcZ - 8.2);
  addColoredCylinder(organicParts, '#f4f4f0', 0.68, 0.68, 0.25, 8, dcX - 25.8, 5.45, dcZ - 8.2);
  lanternCoreParts.push(new THREE.SphereGeometry(0.28, 7, 6).translate(dcX - 25.8, 5.82, dcZ - 8.2));

  // Authentic Red-and-White Trimmed Miếu Dinh Cậu Shrine + Twin Gold Dragon Porch Columns + Incense Censer + Stepped Stone Approach
  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-1.8, 1.8]) {
      organicParts.push(
        colorizeGeometry(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 8).translate(dcX + sx, dcDeckY + 1.65, dcZ + sz), '#c89b32')
      );
    }
    // Dragon relief spiral ring wrapping front porch columns
    const dragonWrap = new THREE.TorusGeometry(0.22, 0.045, 5, 10);
    dragonWrap.rotateX(Math.PI * 0.42);
    dragonWrap.translate(dcX + 2.2, dcDeckY + 1.85, dcZ + (sx > 0 ? 1.8 : -1.8));
    organicParts.push(colorizeGeometry(dragonWrap, '#e5b838'));
  }
  addColoredCylinder(organicParts, '#8c867a', 0.28, 0.34, 0.72, 8, dcX + 3.35, dcDeckY + 0.62, dcZ);
  // Incense sticks & fruit offering tray at Miếu Dinh Cậu censer + stone guardrail posts along the rock-cut stairs
  for (const incZ of [-0.08, 0, 0.08]) {
    addColoredCylinder(organicParts, '#d92820', 0.015, 0.015, 0.36, 4, dcX + 3.35, dcDeckY + 1.12, dcZ + incZ);
  }
  addColoredSphere(organicParts, '#e6b828', 0.14, 5, 4, dcX + 2.85, dcDeckY + 0.36, dcZ);
  for (let st = 0; st < 7; st++) {
    addBox(dcStoneParts, 3.2, 0.36, 0.75, dcX + 4.8 + st * 0.58, dcDeckY - st * 0.30, dcZ + 1.45);
    if (st % 2 === 0) {
      addBox(dcStoneParts, 0.22, 0.75, 0.22, dcX + 4.8 + st * 0.58, dcDeckY - st * 0.30 + 0.45, dcZ + 0.15);
      addBox(dcStoneParts, 0.22, 0.75, 0.22, dcX + 4.8 + st * 0.58, dcDeckY - st * 0.30 + 0.45, dcZ + 2.75);
    }
  }
  const dcShrineWall = colorizeGeometry(new THREE.BoxGeometry(4.8, 2.8, 3.6).translate(dcX - 0.3, dcDeckY + 1.65, dcZ), '#f5f1e6');
  const dcRoof = createHueImperialHipRoofGeometry(6.5, 5.3, 2.6, 1.2, 1.65, 0.16);
  dcRoof.translate(dcX, dcDeckY + 3.05, dcZ);
  organicParts.push(dcShrineWall, colorizeGeometry(dcRoof, '#b82820'));
  const dcFinial = createRoofFinialSetParts(dcX, dcDeckY + 4.68, dcZ, 2.6, 0, 0.55, true);
  for (const fp of [...dcFinial.mainParts, ...dcFinial.goldParts]) {
    organicParts.push(colorizeGeometry(fp, '#e5b838'));
  }
  // White molded trim fascia skirting the red shrine roof eaves
  addColoredBox(organicParts, '#f5f4ef', 6.55, 0.14, 5.35, dcX, dcDeckY + 3.06, dcZ);
  // Iconic Slender Octagonal White-and-Red Cupola Pavilion (*Tháp nóc bát giác*, r=0.62m — PQ-03!) crowning Miếu Dinh Cậu!
  addColoredCylinder(organicParts, '#f5f3ec', 0.58, 0.62, 1.05, 8, dcX, dcDeckY + 5.05, dcZ);
  addColoredCylinder(organicParts, '#b82820', 0.12, 0.72, 0.95, 8, dcX, dcDeckY + 6.00, dcZ);
  addColoredCylinder(organicParts, '#f5f3ec', 0.76, 0.76, 0.10, 8, dcX, dcDeckY + 5.56, dcZ);
  addColoredSphere(organicParts, '#2d7a4f', 0.18, 7, 5, dcX, dcDeckY + 6.58, dcZ);

  const dcSign = createSignagePlaqueMesh({ text: 'MIẾU DINH CẬU', subText: 'PHÚ QUỐC', width: 2.6, height: 0.65, style: 'royal' }, ctx);
  dcSign.rotation.y = Math.PI * 0.5;
  dcSign.position.set(dcX + 2.35, dcDeckY + 2.85, dcZ);
  group.add(dcSign);

  // Authentic Dương Đông Lighthouse: 5 Alternating Deep Maritime-Blue (#3988b0) & White (#eff1f2) Bands (PQ-02 — ref 103!)
  const lhX = dcX - 4.0;
  const lhZ = dcZ - 2.3;
  for (let band = 0; band < 5; band++) {
    const rTop = 1.04 - band * 0.03;
    const rBot = 1.07 - band * 0.03;
    const seg = new THREE.CylinderGeometry(rTop, rBot, 2.65, 10);
    seg.translate(lhX, dcDeckY + 1.32 + band * 2.65, lhZ);
    organicParts.push(colorizeGeometry(seg, band % 2 === 0 ? '#eff1f2' : '#3988b0'));
  }
  const lhDeckY = dcDeckY + 13.45;
  const lhGallery = new THREE.CylinderGeometry(1.36, 1.12, 0.42, 10).translate(lhX, lhDeckY, lhZ);
  organicParts.push(colorizeGeometry(lhGallery, '#f4f4f0'));
  // Black iron gallery railing encircling the top lighthouse deck
  const railRing = new THREE.TorusGeometry(1.30, 0.04, 5, 10);
  railRing.rotateX(Math.PI * 0.5);
  railRing.translate(lhX, lhDeckY + 0.92, lhZ);
  organicParts.push(colorizeGeometry(railRing, '#1e2226'));
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * Math.PI * 2;
    addColoredCylinder(organicParts, '#1e2226', 0.03, 0.03, 0.88, 5, lhX + Math.cos(a) * 1.28, lhDeckY + 0.52, lhZ + Math.sin(a) * 1.28);
  }
  // Flat-roofed cylindrical lantern room + slender lightning rod + solar beacon panels & wind anemometer vane!
  lanternCoreParts.push(new THREE.CylinderGeometry(0.68, 0.68, 1.25, 8).translate(lhX, lhDeckY + 0.85, lhZ));
  addColoredCylinder(organicParts, '#f4f4f0', 0.82, 0.82, 0.24, 10, lhX, lhDeckY + 1.58, lhZ);
  addColoredCylinder(organicParts, '#2a2e33', 0.025, 0.045, 2.2, 6, lhX, lhDeckY + 2.80, lhZ);
  addColoredBox(organicParts, '#1c3b64', 0.58, 0.06, 0.42, lhX + 0.95, lhDeckY + 1.05, lhZ, 0.35);
  addColoredBox(organicParts, '#d4a638', 0.48, 0.06, 0.04, lhX, lhDeckY + 3.45, lhZ);

  // Red-and-Gold Entrance Arch Gate (*Cổng Tam Quan Miếu Dinh Cậu*) at the foot of the rock-cut stairs + 3 Phú Quốc Fish-Sauce Wooden Vats (*Nhà Thùng Nước Mắm*)
  const gateFootX = dcX + 8.6;
  const gateFootZ = dcZ + 1.45;
  const gateFootY = dcDeckY - 2.1;
  for (const gzOff of [-1.45, 1.45]) {
    addColoredCylinder(organicParts, '#b82820', 0.16, 0.18, 3.2, 7, gateFootX, gateFootY + 1.6, gateFootZ + gzOff);
  }
  addColoredBox(organicParts, '#e5b838', 0.38, 0.34, 3.4, gateFootX, gateFootY + 3.25, gateFootZ);
  const dcGateRoof = createVietnameseCurvedRoofGeometry(1.4, 3.9, 0.6, 2.2, 0.85, 0.22);
  dcGateRoof.translate(gateFootX, gateFootY + 3.42, gateFootZ);
  organicParts.push(colorizeGeometry(dcGateRoof, '#b82820'));

  // 3 Iconic Braided-Hooped Phú Quốc Fish-Sauce Wooden Vats (*Thùng Gỗ Bời Lời Ủ Nước Mắm Phú Quốc*) on coastal terrace (-356, 488)
  const vatBaseY = ctx.getHeight(-356, 488);
  for (let vIdx = 0; vIdx < 3; vIdx++) {
    const vx = -358.5 + vIdx * 2.4;
    const vz = 488.0;
    addColoredCylinder(organicParts, '#6b3e22', 0.92, 0.84, 2.15, 10, vx, vatBaseY + 1.08, vz);
    for (const hoopY of [0.45, 1.08, 1.72]) {
      const vHoop = new THREE.TorusGeometry(0.90, 0.045, 5, 10);
      vHoop.rotateX(Math.PI * 0.5);
      vHoop.translate(vx, vatBaseY + hoopY, vz);
      organicParts.push(colorizeGeometry(vHoop, '#c89e52'));
    }
  }

  // [171][172][173][174][175][177][180] Phú Quốc Night Market Stalls, Pepper Farm (Vườn Tiêu), Fish-Sauce Shed, Beach Bar & Swim Raft
  // Nhà Thùng Nước Mắm (Fish-Sauce Barrel House) open-sided timber shed sheltering the 3 giant vats
  for (const vxPost of [-359.5, -356.1, -352.7]) {
    for (const vzPost of [486.4, 489.6]) {
      addCyl(woodParts, 0.10, 0.12, 3.4, 6, vxPost, vatBaseY + 1.7, vzPost);
    }
  }
  const vatShedRoof = createHippedRoofGeometry(8.6, 4.4, 6.8, 0.4, 1.35);
  vatShedRoof.translate(-356.1, vatBaseY + 3.4, 488.0);
  organicParts.push(colorizeGeometry(vatShedRoof, '#7d221c'));

  // Vườn Tiêu Phú Quốc (Phu Quoc Pepper Farm) — 12 tall cylindrical green peppercorn vine poles on inland slope
  for (let pr = 0; pr < 3; pr++) {
    for (let pc = 0; pc < 4; pc++) {
      const ptx = -346.0 + pc * 2.2;
      const ptz = 502.0 + pr * 2.4;
      const pty = ctx.getHeight(ptx, ptz);
      addColoredCylinder(organicParts, '#2d6e26', 0.28, 0.34, 2.85, 7, ptx, pty + 1.42, ptz);
    }
  }
  // Chợ Đêm Phú Quốc (Night Market) coastal stalls behind Bãi Sao (with grounded corner posts supporting canopies!) + Beach Bar & Surfboards + Swim Platform
  for (let nm = 0; nm < 4; nm++) {
    const nmx = -345.0 + nm * 5.2;
    const nmz = 493.5;
    const nmy = ctx.getHeight(nmx, nmz);
    addBox(woodParts, 2.8, 0.92, 1.4, nmx, nmy + 0.46, nmz);
    for (const sxP of [-1.35, 1.35]) {
      addCyl(woodParts, 0.04, 0.05, 2.25, 5, nmx + sxP, nmy + 1.12, nmz);
    }
    addColoredBox(organicParts, nm % 2 === 0 ? '#d93829' : '#2678b5', 3.2, 0.12, 1.8, nmx, nmy + 2.25, nmz);
    lanternCoreParts.push(new THREE.SphereGeometry(0.11, 5, 4).translate(nmx, nmy + 2.12, nmz));
  }
  addColoredBox(organicParts, '#e64228', 0.48, 1.85, 0.12, -329.0, beachY + 0.92, 474.0, 0.25); // surfboard
  addColoredBox(organicParts, '#1e88c4', 0.48, 1.85, 0.12, -328.2, beachY + 0.92, 474.2, 0.18);
  addBox(woodParts, 4.2, 0.24, 4.2, -326.0, lagoonY + 0.08, 444.0); // floating swim platform raft

  group.add(makeMergedMesh('PhuQuocDinhCauStone', dcStoneParts, ctx.materials.stone));

  // 2c. 3 Sculpted Pointed-Prow Blue-and-Red Phú Quốc Fishing Boats floating cleanly on the turquoise lagoon (lagoonY = 1.64m!)
  for (const [bx, bz, byaw] of [
    [-324.0, 458.0, 0.14],
    [-347.0, 455.0, -0.18],
    [-318.0, 448.0, 0.26]
  ]) {
    const boatY = lagoonY - 0.14;
    const fLen = 9.2;
    const fBeam = 2.75;
    const fHull = new THREE.BoxGeometry(fBeam, 1.18, fLen, 6, 3, 12);
    const fp = fHull.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      let x = fp.getX(i);
      let y = fp.getY(i);
      const z = fp.getZ(i);
      const tz = z / (fLen * 0.5);
      const ty = (y + 0.59) / 1.18;
      const planW = tz > 0 ? Math.pow(Math.max(0.06, 1.0 - Math.pow(tz, 1.65)), 0.55) : 0.78 + 0.22 * (1.0 + tz);
      const sheer = 0.52 * Math.pow(Math.abs(tz), 2.1) + (tz > 0 ? 0.36 * tz * tz : 0);
      x *= planW * (0.52 + 0.48 * ty);
      y += sheer + 0.16;
      fp.setXYZ(i, x, y, z);
    }
    fHull.computeVertexNormals();
    fHull.rotateY(byaw);
    fHull.translate(bx, boatY, bz);
    organicParts.push(colorizeGeometry(fHull, '#1f5e9c'));
    // Red upper gunwale & wheelhouse cabin with dark glazed pilot windows
    addColoredBox(organicParts, '#b83227', 1.85, 1.38, 3.25, bx, boatY + 1.23, bz - 0.5, byaw);
    addColoredBox(organicParts, '#f2efe6', 1.98, 0.16, 3.55, bx, boatY + 1.97, bz - 0.5, byaw);
    addColoredBox(organicParts, '#1c242b', 1.52, 0.52, 0.12, bx + Math.sin(byaw) * 1.15, boatY + 1.43, bz - 0.5 + Math.cos(byaw) * 1.15, byaw);
    // Outrigger squid-fishing lamp booms (*cần câu mực*) extending port & starboard + glowing lamp row, boat eyes & lifebuoy
    addColoredCylinder(organicParts, '#cfd4da', 0.035, 0.045, 3.8, 6, bx, boatY + 2.70, bz - 0.4, byaw);
    addColoredCylinder(organicParts, '#cfd4da', 0.025, 0.025, 5.4, 5, bx, boatY + 3.80, bz - 0.4, byaw, 0, Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const eyeX = bx + Math.sin(byaw) * 3.1 + Math.cos(byaw) * side * 0.52;
      const eyeZ = bz + Math.cos(byaw) * 3.1 - Math.sin(byaw) * side * 0.52;
      addColoredSphere(organicParts, '#e63228', 0.16, 6, 4, eyeX, boatY + 0.87, eyeZ);
      for (const bOff of [-2.0, -1.2, 1.2, 2.0]) {
        const bulb = new THREE.SphereGeometry(0.12, 5, 4);
        bulb.translate(bx + Math.cos(byaw) * bOff, boatY + 3.63, bz - 0.4 - Math.sin(byaw) * bOff);
        lanternCoreParts.push(bulb);
      }
    }
    const buoy = new THREE.TorusGeometry(0.28, 0.075, 5, 10);
    buoy.rotateY(byaw + Math.PI * 0.5);
    buoy.translate(bx + Math.cos(byaw) * 0.98, 1.48, bz - 0.5 - Math.sin(byaw) * 0.98);
    organicParts.push(colorizeGeometry(buoy, '#e8681c'));
    // Bow anchor winch, coiled mooring rope, cabin radar mast & stern net reel on Phú Quốc squid boats
    addColoredCylinder(organicParts, '#3a4046', 0.18, 0.18, 0.55, 6, bx + Math.sin(byaw) * 2.4, 0.95, bz + Math.cos(byaw) * 2.4, 0, byaw, Math.PI * 0.5);
    addColoredCylinder(organicParts, '#d8c394', 0.28, 0.32, 0.16, 7, bx + Math.sin(byaw) * 1.85, 0.84, bz + Math.cos(byaw) * 1.85);
    addColoredCylinder(organicParts, '#dde2e6', 0.025, 0.035, 1.45, 5, bx, 2.78, bz - 0.5);
    addColoredBox(organicParts, '#eef2f5', 0.65, 0.08, 0.14, bx, 3.48, bz - 0.5, byaw + 0.4);
  }
  for (const [tx, tz] of [
    [-326.0, 474.0],
    [-323.5, 475.5],
    [-346.5, 473.5]
  ]) {
    const ty = ctx.getHeight(tx, tz);
    const thung = new THREE.CylinderGeometry(0.95, 0.65, 0.48, 8);
    thung.translate(tx, ty + 0.24, tz);
    const thungRim = new THREE.TorusGeometry(0.95, 0.055, 5, 8);
    thungRim.rotateX(Math.PI * 0.5);
    thungRim.translate(tx, ty + 0.48, tz);
    const paddle = new THREE.BoxGeometry(0.14, 0.04, 1.65);
    paddle.rotateY(0.45);
    paddle.translate(tx + 0.15, ty + 0.52, tz);
    organicParts.push(
      colorizeGeometry(thung, '#8b6331'),
      colorizeGeometry(thungRim, '#b5894c'),
      colorizeGeometry(paddle, '#6e4b26')
    );
  }

  // 3. 10–14m Tall Smooth Curved Coconut Palms (*dừa biển nghiêng bãi cát*) — Phase 1 Fix: relocated 3 palms clear of Lifeguard Tower, Pearl Gallery & Pepper Hut!
  const rand = mulberry32(124188);
  const palmSpecs: Array<[number, number, number, number]> = [
    [-358, 474, -0.35, -0.55],
    [-354, 471, -0.25, -0.62],
    [-345, 471, -0.15, -0.58],
    [-325, 471, 0.18, -0.60],
    [-310, 473, 0.35, -0.52],
    [-308, 479, 0.55, -0.35],
    [-364, 480, -0.55, -0.25],
    [-371, 492, -0.60, 0.05],
    [-301, 491, 0.58, 0.08],
    [-366, 505, -0.45, 0.35],
    [-304, 506, 0.42, 0.35],
    [-356, 524, -0.40, 0.45],
    [-314, 525, 0.40, 0.45],
    [-335, 536, 0.05, 0.55],
    [-342, 488, -0.20, -0.30],
    [-334, 484, 0.18, -0.28],
    [-355, 499, -0.30, -0.12],
    [-320, 499, 0.28, -0.15],
    [-339, 508, -0.12, 0.15],
    [-330, 512, 0.15, 0.20],
    // Leaning Bãi Sao shoreline coconut palms curving gracefully out over white sand & turquoise surf
    [-341, 470, -0.18, -0.78],
    [-329, 469, 0.12, -0.82],
    [-316, 471, 0.28, -0.74],
    [-350, 472, -0.32, -0.72]
  ];
  for (let p = 0; p < palmSpecs.length; p++) {
    const [px, pz, leanX, leanZ] = palmSpecs[p];
    const py = ctx.getHeight(px, pz) - 0.65;
    const palmH = 9.8 + rand() * 4.2; // 10-14m tall!

    const p0 = new THREE.Vector3(px, py, pz);
    const p1 = new THREE.Vector3(px + leanX * 0.9, py + palmH * 0.34, pz + leanZ * 0.9);
    const p2 = new THREE.Vector3(px + leanX * 2.5, py + palmH * 0.68, pz + leanZ * 2.5);
    const p3 = new THREE.Vector3(px + leanX * 4.4, py + palmH * 0.96, pz + leanZ * 4.4);
    const palmCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const trunkGeo = createSmoothTaperedTubeGeometry(
      palmCurve,
      7,
      5,
      (t) => THREE.MathUtils.lerp(0.38, 0.16, t) * (1.0 + 0.05 * Math.sin(t * Math.PI * 14.0))
    );
    organicParts.push(colorizeGeometry(trunkGeo, p % 2 === 0 ? '#8a7054' : '#7b6248'));

    const curX = p3.x;
    const curY = p3.y;
    const curZ = p3.z;

    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const nut = new THREE.SphereGeometry(0.24, 5, 4);
      nut.translate(curX + Math.cos(ca) * 0.34, curY - 0.25, curZ + Math.sin(ca) * 0.34);
      organicParts.push(colorizeGeometry(nut, c % 2 === 0 ? '#5c8c2a' : '#6a4822'));
    }

    const numFronds = 10;
    for (let f = 0; f < numFronds; f++) {
      const ang = (f / numFronds) * Math.PI * 2 + p * 0.4;
      const frondLen = 4.2 + rand() * 1.1;
      const frondGeo = new THREE.PlaneGeometry(1.36, frondLen, 1, 3);
      const fPos = frondGeo.attributes.position;
      for (let vi = 0; vi < fPos.count; vi++) {
        const fx = fPos.getX(vi);
        const fy = fPos.getY(vi);
        const ft = (fy + frondLen * 0.5) / frondLen;
        const archY = Math.sin(ft * Math.PI * 0.65) * 1.32 - Math.pow(ft, 2.0) * 2.15;
        const archZ = ft * frondLen;
        const taperW = Math.sin(ft * Math.PI) * 1.24 + 0.14;
        fPos.setXYZ(vi, fx * taperW, archY, archZ);
      }
      frondGeo.computeVertexNormals();
      frondGeo.rotateY(ang);
      frondGeo.translate(curX, curY, curZ);
      organicParts.push(colorizeGeometry(frondGeo, f % 3 === 0 ? '#2f7a2c' : f % 3 === 1 ? '#449836' : '#58ac42'));
    }
  }

  // 3b. Hòn Thơm Sea-Crossing Cable Car (*Cáp Treo Hòn Thơm*) & White-Sand Shallow Turquoise Coral Sandbar!
  const htBaseX = -296.0;
  const htBaseZ = 516.0;
  const htBaseY = ctx.getHeight(htBaseX, htBaseZ);
  // Iconic soaring white-concrete coastal A-frame cable car pylon (26m tall) on SE headland
  addColoredBox(organicParts, '#dcdad2', 5.4, 2.2, 4.4, htBaseX, htBaseY + 0.8, htBaseZ);
  addColoredCylinder(organicParts, '#eceae2', 0.52, 0.95, 24.5, 8, htBaseX - 1.4, htBaseY + 13.0, htBaseZ, 0, 0, -0.07);
  addColoredCylinder(organicParts, '#eceae2', 0.52, 0.95, 24.5, 8, htBaseX + 1.4, htBaseY + 13.0, htBaseZ, 0, 0, 0.07);
  addColoredBox(organicParts, '#c42e28', 6.8, 0.65, 1.15, htBaseX, htBaseY + 24.8, htBaseZ);
  addColoredBox(organicParts, '#eceae2', 3.6, 0.55, 0.85, htBaseX, htBaseY + 15.2, htBaseZ);
  for (const braceY of [htBaseY + 6.5, htBaseY + 11.2, htBaseY + 20.0]) {
    addColoredBox(organicParts, '#eceae2', 4.2, 0.42, 0.68, htBaseX, braceY, htBaseZ);
  }
  // Offshore secondary cable tower rising from rocky shoal at (-282, 456) + pulley wheels
  const htSeaX = -282.0;
  const htSeaZ = 456.0;
  addColoredCylinder(organicParts, '#c9c6be', 1.8, 2.4, 3.8, 8, htSeaX, 0.8, htSeaZ);
  addColoredCylinder(organicParts, '#eceae2', 0.48, 0.82, 22.0, 8, htSeaX, 12.6, htSeaZ);
  addColoredBox(organicParts, '#c42e28', 6.4, 0.58, 1.05, htSeaX, 23.4, htSeaZ);
  for (const cOff of [-2.4, 2.4]) {
    const pw = new THREE.CylinderGeometry(0.45, 0.45, 0.22, 8);
    pw.rotateZ(Math.PI * 0.5);
    pw.translate(htSeaX + cOff, 23.5, htSeaZ);
    organicParts.push(colorizeGeometry(pw, '#3b4248'));
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(htBaseX + cOff, htBaseY + 24.8, htBaseZ),
      new THREE.Vector3((htBaseX + htSeaX) * 0.5 + cOff, (htBaseY + 24.8 + 23.4) * 0.5 - 2.6, (htBaseZ + htSeaZ) * 0.5),
      new THREE.Vector3(htSeaX + cOff, 23.4, htSeaZ)
    ]);
    organicParts.push(colorizeGeometry(createSmoothTaperedTubeGeometry(cableCurve, 18, 4, () => 0.065), '#464e56'));
    const gPt = cableCurve.getPoint(cOff < 0 ? 0.36 : 0.64);
    addColoredCylinder(organicParts, '#464e56', 0.06, 0.06, 2.4, 5, gPt.x, gPt.y - 1.2, gPt.z);
    addColoredBox(organicParts, '#464e56', 0.48, 0.28, 0.32, gPt.x, gPt.y, gPt.z);
    addColoredBox(organicParts, cOff < 0 ? '#d93228' : '#1b72b5', 2.4, 1.85, 3.4, gPt.x, gPt.y - 3.1, gPt.z);
    addColoredBox(organicParts, '#9ad8ee', 2.48, 0.72, 2.6, gPt.x, gPt.y - 2.95, gPt.z);
  }
  // Crystal-clear shallow turquoise Bãi Sao lagoon cove (matching 36_dao_phu_quoc.jpg!) + lacy white surf-foam wave ribbons lapping the white-sand shore
  const lagoonShape = new THREE.Shape();
  lagoonShape.absellipse(0, 0, 44.0, 21.5, 0, Math.PI * 2, false, 0);
  const lagoonGeo = new THREE.ShapeGeometry(lagoonShape, 28);
  lagoonGeo.rotateX(-Math.PI * 0.5);
  const lagoonMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#20a8b8',
        emissive: new THREE.Color('#0c4856'),
        emissiveIntensity: 0.14,
        roughness: 0.15,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88
      })
    : new THREE.MeshStandardMaterial({
        color: '#20a8b8',
        roughness: 0.15,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88
      });
  if (!ctx.materialLib) ctx.extraMaterials.push(lagoonMat);
  const lagoonMesh = new THREE.Mesh(lagoonGeo, lagoonMat);
  lagoonMesh.name = 'PhuQuocBaiSaoTurquoiseLagoon';
  lagoonMesh.position.set(-335.0, lagoonY, 452.0);
  lagoonMesh.receiveShadow = true;
  group.add(lagoonMesh);
  for (let wf = 0; wf < 3; wf++) {
    const surfCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-366.0 + wf * 3.5, 0.0, 469.5 - wf * 4.2),
      new THREE.Vector3(-348.0, 0.0, 467.2 - wf * 4.0),
      new THREE.Vector3(-324.0, 0.0, 467.0 - wf * 3.8),
      new THREE.Vector3(-304.0 - wf * 3.0, 0.0, 469.8 - wf * 4.2)
    ]);
    const surfGeo = createSmoothTaperedTubeGeometry(surfCurve, 12, 4, (t) => Math.sin(t * Math.PI) * (0.48 - wf * 0.08) + 0.08);
    surfGeo.scale(1.0, 0.06, 1.0);
    surfGeo.translate(0, lagoonY + 0.05, 0);
    organicParts.push(colorizeGeometry(surfGeo, wf === 0 ? '#f7fbfc' : '#cdeef4'));
  }

  // Lush 42-tree Phú Quốc National Park Tropical Rainforest Canopy blanketing crescent hills (replaces cartoony green rock-dome mushroom blobs!)
  const pqJungleBark: THREE.BufferGeometry[] = [];
  const pqJungleLeaves: THREE.BufferGeometry[] = [];
  const pqLeafPalette = ['#235a2a', '#2e6e32', '#3a7f3a', '#1c4d24', '#4a8e40'];
  const addPhuQuocJungleTree = (tx: number, tz: number, h: number, spread: number, seed: number) => {
    const ty = ctx.getHeight(tx, tz);
    if (ty < 0.35) return;
    addCyl(pqJungleBark, 0.16 * (h / 10), 0.34 * (h / 10), h + 1.4, 5, tx, ty + (h - 1.4) * 0.5, tz);
    const tiers = h >= 11.0 ? 3 : 2;
    for (let ti = 0; ti < tiers; ti++) {
      const frac = ti / Math.max(1, tiers - 1);
      const tierY = ty + h * (0.46 + frac * 0.44);
      const tierW = spread * (1.26 - frac * 0.28);
      const tierH = tierW * 0.74;
      const colHex = pqLeafPalette[(Math.abs(Math.round(seed)) + ti) % pqLeafPalette.length];
      for (let a = 0; a < 3; a++) {
        const ang = (seed * 0.67 + ti * 0.52 + (a * Math.PI) / 3) % Math.PI;
        const card = new THREE.PlaneGeometry(tierW, tierH);
        card.rotateX(a === 0 ? 0.20 : a === 1 ? -0.16 : 0.08);
        card.rotateY(ang);
        card.translate(tx, tierY, tz);
        pqJungleLeaves.push(colorizeGeometry(card, colHex));
      }
    }
  };
  const pqForestRng = mulberry32(474701);
  // Dense crescent rainforest hills wrapping behind Bãi Sao, Dinh Cậu headland & Sunset Town ridge (matching ref 36!)
  for (let i = 0; i < 42; i++) {
    const arcT = (i / 41) * 2.0 - 1.0; // -1..+1 across crescent
    const row = i % 3;
    const fx = -336.0 + arcT * 48.0 + (pqForestRng() - 0.5) * 6.5;
    const fz = 506.0 + (1.0 - arcT * arcT) * 24.0 + row * 11.5 + (pqForestRng() - 0.5) * 5.0;
    const fh = 9.5 + row * 3.2 + pqForestRng() * 5.5;
    const fSpread = 6.8 + row * 1.8 + pqForestRng() * 3.2;
    addPhuQuocJungleTree(fx, fz, fh, fSpread, 7100 + i * 11);
  }
  // Mid-slope rainforest trees clothing the hillside directly behind Clock Tower & Bãi Sao village (continuous jungle canopy!)
  for (const [mx, mz, mh, msp] of [
    [-316, 504, 11.2, 7.6],
    [-324, 507, 12.0, 8.0],
    [-332, 509, 11.5, 7.8],
    [-340, 508, 12.2, 8.2],
    [-348, 506, 10.8, 7.4],
    [-320, 514, 13.0, 8.6],
  ]) {
    addPhuQuocJungleTree(mx, mz, mh, msp, 7600 + mx + mz);
  }
  // Coastal sea-almond & tropical broadleaf rainforest framing Miếu Dinh Cậu headland & West ridge
  addPhuQuocJungleTree(dcX - 4.0, dcZ + 4.8, 6.4, 4.6, 7801);
  addPhuQuocJungleTree(dcX - 7.5, dcZ + 9.0, 8.2, 5.8, 7802);
  addPhuQuocJungleTree(dcX + 8.0, dcZ + 11.0, 7.6, 5.4, 7803);
  for (const [wx, wz, wh, wsp] of [
    [-356, 512, 13.5, 8.8], [-364, 516, 14.2, 9.2], [-372, 512, 13.0, 8.6],
    [-360, 524, 15.0, 9.4], [-370, 524, 14.5, 9.2], [-378, 520, 13.8, 8.8],
    [-352, 522, 14.0, 9.0], [-366, 532, 15.2, 9.6]
  ]) {
    addPhuQuocJungleTree(wx, wz, wh, wsp, 7850 + wx + wz);
  }

  // 4. Granite Cove Boulders along beach points (DELETED duplicate boulder at [-372, 476] clipping Dinh Cậu!)
  const boulderCoords: Array<[number, number, number, number, number]> = [
    [-378, 486, 3.6, 2.4, 3.2],
    [-366, 470, 2.8, 1.9, 2.6],
    [-298, 478, 4.2, 2.7, 3.6],
    [-292, 488, 3.4, 2.2, 3.0],
    [-304, 471, 2.6, 1.8, 2.4],
    [-360, 464, 3.5, 2.2, 3.1]
  ];
  for (let i = 0; i < boulderCoords.length; i++) {
    const [bx, bz, rx, ry, rz] = boulderCoords[i];
    const by = ctx.getHeight(bx, bz);
    const rock = createSculptedRockGeometry(820 + i * 19, rx, ry, rz, 2);
    rock.translate(bx, by + ry * 0.1, bz);
    boulderParts.push(rock);
  }

  const phuQuocOrganicMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        vertexColors: true,
        map: ctx.materials.whitePlaster.map ?? ctx.materials.stone.map ?? null,
        roughness: 0.80,
        metalness: 0.05
      })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: ctx.materials.whitePlaster.map ?? ctx.materials.stone.map ?? null,
        roughness: 0.80,
        metalness: 0.05
      });
  const pqJungleLeafMat = ctx.materialLib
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
  const pierPoolMat = ctx.sharedShaders
    ? ctx.sharedShaders.warmLightPool.material
    : (() => {
      const res = createWarmLightPoolMaterial();
      ctx.extraMaterials.push(res.material);
      ctx.animatedUniforms?.push(res.uniforms);
      return res.material;
    })();
  if (!ctx.materialLib) ctx.extraMaterials.push(phuQuocOrganicMat, pqJungleLeafMat);

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (361–380) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW2Wood: THREE.BufferGeometry[] = [];
  const pqW2Stone: THREE.BufferGeometry[] = [];
  const pqW2Org: THREE.BufferGeometry[] = [];
  const pqW2Glow: THREE.BufferGeometry[] = [];

  // [361][362] Miếu Dinh Cậu interior gilded altar + red silk curtains (botanical broadleaf headland trees added above via addPhuQuocJungleTree!)
  addColoredBox(pqW2Org, '#d8a428', 0.95, 0.92, 1.8, dcX + 1.4, dcDeckY + 0.72, dcZ);
  addColoredBox(pqW2Org, '#b82018', 0.12, 1.85, 2.2, dcX + 2.12, dcDeckY + 1.85, dcZ);
  // [363][364] Dương Đông Lighthouse exterior iron maintenance ladder + steel hatch & Lighthouse Keeper's White Cottage
  addColoredBox(pqW2Org, '#262b30', 0.45, 12.6, 0.14, lhX + 1.12, dcDeckY + 6.5, lhZ);
  addColoredBox(pqW2Org, '#3a424a', 0.65, 1.35, 0.16, lhX, dcDeckY + 0.72, lhZ + 1.12);
  const kcX = dcX + 2.8;
  const kcZ = dcZ + 9.2;
  const kcY = ctx.getHeight(kcX, kcZ);
  addColoredBox(pqW2Org, '#f4f1e8', 5.2, 2.8, 3.8, kcX, kcY + 1.4, kcZ);
  const kcRoof = createHippedRoofGeometry(5.8, 4.4, 3.4, 0.4, 1.25);
  kcRoof.translate(kcX, kcY + 2.8, kcZ);
  pqW2Org.push(colorizeGeometry(kcRoof, '#b82c22'));
  // [365] 2 Additional Offshore Phú Quốc Squid-Fishing Fleet Trawlers anchored off Dinh Cậu breakwater
  for (const [fx, fz, fyaw] of [[-386.0, 456.0, 0.35], [-368.0, 448.0, -0.22]]) {
    addColoredBox(pqW2Org, '#1f5e9c', 2.4, 1.05, 8.2, fx, 0.52, fz, fyaw);
    addColoredBox(pqW2Org, '#b83227', 1.65, 1.25, 2.8, fx, 1.55, fz - 0.4, fyaw);
    addColoredCylinder(pqW2Org, '#cfd4da', 0.03, 0.04, 3.4, 5, fx, 2.6, fz - 0.4, fyaw);
    addColoredCylinder(pqW2Org, '#cfd4da', 0.025, 0.025, 4.8, 5, fx, 3.6, fz - 0.4, fyaw, 0, Math.PI * 0.5);
    pqW2Glow.push(new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(fx - 1.5, 3.5, fz - 0.4));
    pqW2Glow.push(new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(fx + 1.5, 3.5, fz - 0.4));
  }
  // [366] Dương Đông Breakwater concrete fish-unloading jetty with blue fish crates & ice boxes
  addBox(pqW2Stone, 5.4, 0.55, 2.8, dcX - 14.0, 1.85, dcZ - 3.6, 0.25);
  for (let cr = 0; cr < 3; cr++) {
    addColoredBox(pqW2Org, cr % 2 === 0 ? '#1e74b8' : '#e8e6de', 0.72, 0.45, 0.55, dcX - 15.2 + cr * 1.1, 2.35, dcZ - 3.6);
  }
  // [367] Hòn Thơm Cable Car Base Station Mediterranean-style arched arcade & ticket booth
  addColoredBox(pqW2Org, '#e8cfa6', 9.2, 3.6, 4.2, htBaseX, htBaseY + 1.8, htBaseZ + 4.8);
  addColoredBox(pqW2Org, '#b83828', 9.8, 0.45, 4.8, htBaseX, htBaseY + 3.78, htBaseZ + 4.8);
  for (let a = -1; a <= 1; a++) {
    addColoredBox(pqW2Org, '#2a343d', 1.8, 2.4, 0.22, htBaseX + a * 2.8, htBaseY + 1.2, htBaseZ + 2.65);
  }
  // [368] Bãi Sao wooden kayak & paddleboard rental rack with colorful kayaks
  const kyY = ctx.getHeight(-322.0, 474.5);
  addBox(pqW2Wood, 2.6, 1.45, 0.45, -322.0, kyY + 0.72, 474.5);
  addColoredBox(pqW2Org, '#f2b824', 0.65, 0.26, 3.2, -322.6, kyY + 0.42, 474.2, 0.15);
  addColoredBox(pqW2Org, '#229668', 0.65, 0.26, 3.2, -321.4, kyY + 0.92, 474.2, 0.15);
  // [369] Phú Quốc Night Market glowing entrance archway & pearl-jewelry display cases
  const nmArchY = ctx.getHeight(-337.0, 490.2);
  addCyl(pqW2Wood, 0.14, 0.16, 3.6, 6, -340.5, nmArchY + 1.8, 490.2);
  addCyl(pqW2Wood, 0.14, 0.16, 3.6, 6, -333.5, nmArchY + 1.8, 490.2);
  addColoredBox(pqW2Org, '#d93829', 7.6, 0.68, 0.26, -337.0, nmArchY + 3.65, 490.2);
  pqW2Glow.push(
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(-339.0, nmArchY + 3.25, 490.2),
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(-335.0, nmArchY + 3.25, 490.2)
  );
  // [370] Phú Quốc Pepper Farm wooden harvest ladder & sun-drying peppercorn mats
  const pfY = ctx.getHeight(-344.0, 500.0);
  addBox(pqW2Wood, 0.55, 2.6, 0.10, -346.5, pfY + 1.25, 501.4, 0, -0.25, 0);
  addColoredBox(pqW2Org, '#4a3522', 2.4, 0.06, 1.8, -341.0, pfY + 0.05, 500.2);
  // [371] Fish-Sauce Barrel House wooden catwalk ladder & clay bottling jars
  addBox(pqW2Wood, 0.55, 2.2, 0.10, -354.5, vatBaseY + 1.1, 486.8, 0, 0.28, 0);
  for (let jr = 0; jr < 3; jr++) {
    addColoredCylinder(pqW2Org, '#8c4e28', 0.20, 0.16, 0.45, 6, -352.0, vatBaseY + 0.24, 487.2 + jr * 0.7);
  }
  // [372] Bãi Sao beachfront seafood pavilion dining tables, chairs & charcoal grill counter
  for (const tx of [-321.5, -314.5]) {
    addBox(pqW2Wood, 1.6, 0.78, 1.1, tx, restY + 0.42, restZ);
  }
  addColoredBox(pqW2Org, '#42484f', 1.4, 0.85, 0.72, restX, restY + 0.44, restZ - 1.6);
  // [373][379] Sunset Pier timber benches, coiled hawsers & T-Head photo bench under Cầu Hôn arch
  for (const pz of [456.0, 464.0]) {
    addBox(pqW2Wood, 0.52, 0.45, 1.8, pierX - 1.55, pierDeckY + 0.35, pz);
  }
  addBox(pqW2Wood, 2.2, 0.48, 0.58, pierX, pierDeckY + 0.36, 447.6);
  // [374] Floating swim-platform boarding ladder & beach umbrella
  addBox(pqW2Wood, 0.62, 1.1, 0.12, -326.0, 0.12, 446.2);
  addColoredCylinder(pqW2Org, '#d4d0c5', 0.03, 0.03, 2.1, 5, -326.0, 1.25, 444.0);
  addColoredCone(pqW2Org, '#e6a822', 1.15, 0.42, 6, -326.0, 2.35, 444.0);
  // [375][376] Coral-reef conservation signboard & Dinh Cậu breakwater iron safety chain bollards
  addBox(pqW2Wood, 1.4, 1.2, 0.12, -330.0, beachY + 0.95, 471.5);
  for (let b = 0; b < 4; b++) {
    addColoredCylinder(pqW2Org, '#2a2e33', 0.07, 0.09, 0.78, 5, dcX + 7.2 + b * 3.2, 2.2, dcZ + 2.6 + b * 0.9);
  }
  // [377][378][380] Coconut-drink beach kiosk (with 2 roof support posts!), additional Thuyền Thúng basket boat & hibiscus stone planters at Dinh Cậu gate
  const ckY = ctx.getHeight(-348.0, 472.5);
  addBox(pqW2Wood, 2.2, 0.92, 1.2, -348.0, ckY + 0.46, 472.5);
  addCyl(pqW2Wood, 0.05, 0.06, 2.15, 5, -349.0, ckY + 1.08, 472.5);
  addCyl(pqW2Wood, 0.05, 0.06, 2.15, 5, -347.0, ckY + 1.08, 472.5);
  addColoredCone(pqW2Org, '#c49b52', 1.75, 0.88, 5, -348.0, ckY + 2.45, 472.5);
  addColoredCylinder(pqW2Org, '#8b6331', 0.92, 0.62, 0.46, 8, -350.5, ctx.getHeight(-350.5, 473.0) + 0.24, 473.0);
  for (const gz of [-2.2, 2.2]) {
    addBox(pqW2Stone, 0.72, 0.55, 0.72, gateFootX + 0.8, gateFootY + 0.28, gateFootZ + gz);
    addColoredCone(pqW2Org, '#d93268', 0.42, 0.52, 5, gateFootX + 0.8, gateFootY + 0.78, gateFootZ + gz);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (747–773) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW3Wood: THREE.BufferGeometry[] = [];
  const pqW3Stone: THREE.BufferGeometry[] = [];
  const pqW3Org: THREE.BufferGeometry[] = [];
  const pqW3Glow: THREE.BufferGeometry[] = [];

  // [747][748][749][750][773] PHÚ QUỐC SUNSET TOWN (THỊ TRẤN HOÀNG HÔN) — Mediterranean Venetian Clock Tower, Pastel Shophouses, Waterfront Promenade & Café Terrace (with max-corner slope sampling & deep stone retaining skirts!)
  const stX = -304.0;
  const stZ = 486.0;
  const stY = Math.max(
    ctx.getHeight(stX - 2.2, stZ - 2.2),
    ctx.getHeight(stX + 2.2, stZ - 2.2),
    ctx.getHeight(stX - 2.2, stZ + 2.2),
    ctx.getHeight(stX + 2.2, stZ + 2.2)
  );
  // Deep stone retaining skirt grounding Clock Tower cleanly into sloped coastal headland
  addBox(pqW3Stone, 5.2, 4.0, 5.2, stX, stY - 1.9, stZ);
  // Iconic terracotta-brick Venetian Clock Tower (Tháp Đồng Hồ Central Village)
  addColoredBox(pqW3Org, '#b84b34', 4.2, 14.5, 4.2, stX, stY + 7.25, stZ);
  addColoredBox(pqW3Org, '#e8dac2', 4.6, 0.55, 4.6, stX, stY + 14.6, stZ); // cornice molding
  addColoredBox(pqW3Org, '#f2eadc', 3.6, 3.2, 3.6, stX, stY + 16.4, stZ); // arched belfry gallery
  const stSpire = new THREE.ConeGeometry(2.6, 4.2, 4);
  stSpire.rotateY(Math.PI * 0.25);
  stSpire.translate(stX, stY + 20.05, stZ);
  pqW3Org.push(colorizeGeometry(stSpire, '#2b6e68')); // patinated copper spire
  // 4 Clock dials & glowing belfry lamp
  for (let cf = 0; cf < 4; cf++) {
    const a = (cf / 4) * Math.PI * 2;
    addColoredCylinder(pqW3Org, '#f7f4ea', 1.1, 1.1, 0.14, 8, stX + Math.sin(a) * 2.15, stY + 12.2, stZ + Math.cos(a) * 2.15, a, Math.PI * 0.5, 0);
  }
  pqW3Glow.push(new THREE.BoxGeometry(0.65, 0.65, 0.65).translate(stX, stY + 16.5, stZ));
  // [748][749][750][773] 3 Pastel Mediterranean Stepped Villas (with max-corner slope sampling & deep stone retaining skirts!), Waterfront Promenade & Gelato Café Umbrellas
  const villaCols = ['#e6b87a', '#d97a5e', '#efe3cc'];
  for (let v = 0; v < 3; v++) {
    const vx = stX + 7.2 + v * 6.4;
    const vz = stZ - 1.8 + (v % 2) * 2.2;
    const vy = Math.max(
      ctx.getHeight(vx - 2.8, vz - 2.4),
      ctx.getHeight(vx + 2.8, vz - 2.4),
      ctx.getHeight(vx - 2.8, vz + 2.4),
      ctx.getHeight(vx + 2.8, vz + 2.4)
    );
    const vh = 5.4 + (v % 2) * 1.4;
    addBox(pqW3Stone, 6.2, 4.0, 5.4, vx, vy - 1.9, vz); // deep stone retaining skirt
    addColoredBox(pqW3Org, villaCols[v], 5.6, vh, 4.8, vx, vy + vh * 0.5, vz);
    const vRoof = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.5);
    vRoof.translate(vx, vy + vh, vz);
    pqW3Org.push(colorizeGeometry(vRoof, '#b83c28'));
    addColoredCone(pqW3Org, '#d93268', 0.45, 0.55, 5, vx, vy + 0.65, vz - 3.2); // bougainvillea planter
  }
  addBox(pqW3Stone, 24.0, 3.4, 3.2, stX + 10.0, stY - 1.2, stZ - 5.2); // Mediterranean waterfront promenade skirt
  addColoredBox(pqW3Org, '#e8a828', 1.6, 0.25, 1.6, stX - 4.2, stY + 2.3, stZ - 4.2); // gelato terrace parasol
  addCyl(pqW3Wood, 0.04, 0.05, 2.4, 5, stX - 4.2, stY + 1.1, stZ - 4.2);

  // [751][752][753] PHÚ QUỐC PEARL GALLERY (CƠ SỞ NUÔI CẤY NGỌC TRAI — Phase 1 Fix: shifted to (-328.5, 484.5) clear of Seafood Pavilion!) & Offshore Pearl-Oyster Cultivation Rafts
  const pgX = -328.5;
  const pgZ = 484.5;
  const pgY = Math.max(
    ctx.getHeight(pgX - 3.9, pgZ - 2.7),
    ctx.getHeight(pgX + 3.9, pgZ - 2.7),
    ctx.getHeight(pgX - 3.9, pgZ + 2.7),
    ctx.getHeight(pgX + 3.9, pgZ + 2.7)
  );
  addBox(pqW3Stone, 8.6, 3.4, 6.2, pgX, pgY - 1.6, pgZ); // retaining skirt
  addColoredBox(pqW3Org, '#f4f2eb', 7.8, 3.4, 5.4, pgX, pgY + 1.7, pgZ);
  const pgRoof = createHippedRoofGeometry(8.8, 6.4, 4.4, 0.6, 1.45);
  pgRoof.translate(pgX, pgY + 3.4, pgZ);
  pqW3Org.push(colorizeGeometry(pgRoof, '#24668c'));
  // Illuminated pearl-jewelry showcase counter & sculpted pearl shell
  addColoredBox(pqW3Org, '#d8c8a8', 3.4, 1.05, 0.95, pgX, pgY + 0.52, pgZ - 3.2);
  pqW3Glow.push(new THREE.BoxGeometry(0.45, 0.45, 0.45).translate(pgX, pgY + 1.35, pgZ - 3.2));
  // 2 Offshore Floating Pearl-Oyster Cultivation Rafts anchored in turquoise bay
  for (const [rx, rz] of [[-314.0, 444.0], [-302.0, 452.0]]) {
    addBox(pqW3Wood, 4.4, 0.18, 3.6, rx, 0.12, rz);
    for (const ox of [-2.0, 2.0]) {
      for (const oz of [-1.6, 1.6]) {
        addColoredCylinder(pqW3Org, '#f2f2ee', 0.24, 0.24, 0.36, 6, rx + ox, 0.12, rz + oz); // white buoy floats
      }
    }
  }

  // [754][755][756][771] DƯƠNG ĐÔNG FISHING HARBOR Extension, Ice/Weighing Shed, Squid-Drying Racks & Night Squid Boat
  const hbX = dcX - 18.0;
  const hbZ = dcZ - 8.5;
  addBox(pqW3Stone, 7.2, 2.6, 3.6, hbX, 0.5, hbZ); // grounded concrete harbor pier
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(pqW3Wood, 0.08, 0.10, 3.0, 5, hbX + ox, 3.2, hbZ + oz);
    }
  }
  addColoredBox(pqW3Org, '#2268a4', 6.8, 0.20, 3.4, hbX, 4.7, hbZ); // corrugated blue ice-weighing shed roof
  // Squid-drying bamboo racks (Giàn Phơi Mực Một Nắng) along harbor seawall
  for (let sq = 0; sq < 2; sq++) {
    addBox(pqW3Wood, 2.4, 0.08, 1.2, dcX - 10.0 - sq * 3.0, 2.55, dcZ - 2.2);
    addCyl(pqW3Wood, 0.04, 0.05, 1.2, 5, dcX - 10.0 - sq * 3.0, 1.95, dcZ - 2.2);
  }
  // Night squid-fishing boat with glowing squid-lamp booms
  addColoredBox(pqW3Org, '#1d5894', 2.4, 1.0, 7.8, hbX - 6.8, 0.50, hbZ - 6.5, 0.25);
  pqW3Glow.push(
    new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(hbX - 8.8, 3.2, hbZ - 6.5),
    new THREE.BoxGeometry(0.22, 0.22, 0.22).translate(hbX - 4.8, 3.2, hbZ - 6.5)
  );

  // [757][758][759][760] Miếu Dinh Cậu & Keeper's Cottage Sloped Headland Stone Retaining Skirts, Bronze Lư Hương & Hòn Thơm Bell-Gable
  addBox(pqW3Stone, 12.5, 3.8, 11.5, dcX, dcDeckY - 1.9, dcZ); // Miếu Dinh Cậu deep stone retaining skirt
  addBox(pqW3Stone, 6.2, 2.8, 4.8, kcX, kcY - 1.3, kcZ); // Lighthouse Keeper's Cottage stone retaining skirt
  addColoredCylinder(pqW3Org, '#8c6428', 0.42, 0.34, 0.75, 6, dcX + 3.2, dcDeckY + 0.55, dcZ); // bronze Lư Hương
  addColoredBox(pqW3Org, '#e8cfa6', 4.6, 2.2, 0.55, htBaseX, htBaseY + 4.8, htBaseZ + 2.8); // Hòn Thơm Mediterranean bell-gable
  // [761–770][772] Kiss Bridge deck bollards, Bãi Sao palm swing, sun-loungers, Lifeguard Tower, Night Market carts & string-lights, Pepper tasting hut & Sim-Wine casks, Fish-Sauce walkway
  for (const pz of [452.0, 460.0, 468.0]) {
    pqW3Glow.push(new THREE.BoxGeometry(0.16, 0.24, 0.16).translate(pierX + 1.65, pierDeckY + 0.45, pz));
  }
  // Bãi Sao Lifeguard Watch-Tower (Chòi Cứu Hộ) on 4 grounded timber stilts
  const lgX = -314.0;
  const lgZ = 472.0;
  const lgY = ctx.getHeight(lgX, lgZ);
  for (const ox of [-1.0, 1.0]) {
    for (const oz of [-1.0, 1.0]) {
      addCyl(pqW3Wood, 0.08, 0.10, 4.4, 5, lgX + ox, lgY + 2.0, lgZ + oz);
    }
  }
  addColoredBox(pqW3Org, '#f4f4ee', 2.4, 1.4, 2.4, lgX, lgY + 3.4, lgZ);
  addColoredBox(pqW3Org, '#1e68a8', 2.8, 0.24, 2.8, lgX, lgY + 4.25, lgZ);
  // Bãi Sao wooden sun-loungers & striped beach parasols
  for (const lx of [-332.0, -328.5]) {
    const ly = ctx.getHeight(lx, 471.0);
    addBox(pqW3Wood, 0.85, 0.32, 2.0, lx, ly + 0.16, 471.0);
    addCyl(pqW3Wood, 0.03, 0.04, 2.1, 5, lx + 0.75, ly + 1.0, 471.0);
    addColoredCone(pqW3Org, '#e65a32', 1.1, 0.38, 6, lx + 0.75, ly + 2.1, 471.0);
  }
  // Phú Quốc Pepper Farm tasting hut & Sim-Wine wooden casks
  const ptX = -346.0;
  const ptZ = 496.5;
  const ptY = ctx.getHeight(ptX, ptZ);
  for (const ox of [-1.4, 1.4]) {
    for (const oz of [-1.2, 1.2]) {
      addCyl(pqW3Wood, 0.07, 0.09, 2.5, 5, ptX + ox, ptY + 1.15, ptZ + oz);
    }
  }
  addColoredCone(pqW3Org, '#c49b52', 2.2, 1.05, 4, ptX, ptY + 2.85, ptZ, Math.PI * 0.25);
  addCyl(pqW3Wood, 0.36, 0.32, 0.78, 6, ptX + 2.4, ptY + 0.39, ptZ); // Sim-Wine oak cask
  // Fish-Sauce Barrel House overhead catwalk walkway
  addBox(pqW3Wood, 7.2, 0.16, 1.1, -356.0, vatBaseY + 2.25, 487.8);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1147–1173) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW4Wood: THREE.BufferGeometry[] = [];
  const pqW4Stone: THREE.BufferGeometry[] = [];
  const pqW4Org: THREE.BufferGeometry[] = [];
  const pqW4Glow: THREE.BufferGeometry[] = [];

  // [1147][1148][1149] Sunset Town Piazza Fountain & Roman Archway, Pastel Villa #4 & Waterfront Gelato Pergola (max-corner + retaining skirts!)
  const arX = stX + 14.0;
  const arZ = stZ - 9.0;
  const arY = Math.max(ctx.getHeight(arX - 3.0, arZ - 1.5), ctx.getHeight(arX + 3.0, arZ + 1.5));
  addBox(pqW4Stone, 6.8, 3.6, 3.4, arX, arY - 1.7, arZ);
  addColoredBox(pqW4Org, '#efe3cc', 1.4, 4.6, 1.6, arX - 2.2, arY + 2.3, arZ);
  addColoredBox(pqW4Org, '#efe3cc', 1.4, 4.6, 1.6, arX + 2.2, arY + 2.3, arZ);
  addColoredBox(pqW4Org, '#efe3cc', 6.0, 1.2, 1.8, arX, arY + 5.1, arZ);
  // Sunset Town Pastel Villa #4 (stX + 26.5, stZ - 1.5)
  const v4X = stX + 26.5;
  const v4Z = stZ - 1.5;
  const v4Y = Math.max(ctx.getHeight(v4X - 2.8, v4Z - 2.4), ctx.getHeight(v4X + 2.8, v4Z + 2.4));
  addBox(pqW4Stone, 6.2, 4.0, 5.4, v4X, v4Y - 1.9, v4Z);
  addColoredBox(pqW4Org, '#e8c48e', 5.6, 5.8, 4.8, v4X, v4Y + 2.9, v4Z);
  const v4R = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.5);
  v4R.translate(v4X, v4Y + 5.8, v4Z);
  pqW4Org.push(colorizeGeometry(v4R, '#b83c28'));
  // [1150] Kiss Bridge (Cầu Hôn) Twin Sculpted Sunset Pier Arms curving off western bay (pierX - 20, 444)
  for (const side of [-1, 1]) {
    addBox(pqW4Stone, 7.6, 0.36, 2.2, pierX - 20.0 + side * 4.4, 2.2, 444.0, side * 0.18);
    addCyl(pqW4Stone, 0.32, 0.42, 4.6, 6, pierX - 20.0 + side * 5.8, -0.1, 444.0);
  }
  // [1151][1152] Sim-Wine (Rượu Sim) Vineyard Pergola & Tasting Bar (-356, 504) + 6 purple Cây Sim shrub rows
  const swX = -356.0;
  const swZ = 504.0;
  const swY = Math.max(ctx.getHeight(swX - 2.8, swZ - 2.0), ctx.getHeight(swX + 2.8, swZ + 2.0));
  addBox(pqW4Stone, 6.2, 3.0, 4.6, swX, swY - 1.4, swZ);
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(pqW4Wood, 0.09, 0.11, 3.0, 5, swX + ox, swY + 1.4, swZ + oz);
    }
  }
  addBox(pqW4Wood, 5.6, 0.18, 4.0, swX, swY + 2.92, swZ);
  addCyl(pqW4Wood, 0.36, 0.32, 0.78, 6, swX - 1.2, swY + 0.40, swZ);
  for (let sr = 0; sr < 6; sr++) {
    addColoredCone(pqW4Org, '#8a388e', 0.55, 0.75, 5, -362.0 + sr * 2.0, ctx.getHeight(-362.0 + sr * 2.0, 509.0) + 0.42, 509.0);
  }
  // [1153–1173] Keepers' Boathouse (dcX - 2, dcZ + 14), Pearl-Diving Boat, Bãi Sao Hammock Cabana & Volleyball Net, Sunset Pier Welcome Arch & Jet-Skis
  const bhX = dcX - 2.0;
  const bhZ = dcZ + 14.0;
  const bhY = Math.max(ctx.getHeight(bhX - 2.4, bhZ - 1.8), ctx.getHeight(bhX + 2.4, bhZ + 1.8));
  addBox(pqW4Stone, 5.4, 3.2, 4.2, bhX, bhY - 1.5, bhZ);
  addColoredBox(pqW4Org, '#f2efe6', 4.8, 2.6, 3.6, bhX, bhY + 1.3, bhZ);
  const bhR = createHippedRoofGeometry(5.4, 4.2, 2.8, 0.4, 1.2);
  bhR.translate(bhX, bhY + 2.6, bhZ);
  pqW4Org.push(colorizeGeometry(bhR, '#b82c22'));
  // Pearl-diving boat (-308, 444), Sunset Pier Welcome Arch (pierX, 472.5), Jet-ski pontoon (pierX + 7.5, 456) & Bãi Sao Volleyball Net (-325, 478)
  addColoredBox(pqW4Org, '#1e5e9c', 2.0, 0.75, 6.2, -308.0, 0.36, 444.0, 0.25);
  addCyl(pqW4Wood, 0.14, 0.16, 4.2, 5, pierX - 2.2, pierDeckY + 2.0, 472.5);
  addCyl(pqW4Wood, 0.14, 0.16, 4.2, 5, pierX + 2.2, pierDeckY + 2.0, 472.5);
  addColoredBox(pqW4Org, '#d84e3a', 5.0, 0.58, 0.24, pierX, pierDeckY + 4.05, 472.5);
  addBox(pqW4Wood, 4.2, 0.20, 3.4, pierX + 7.5, 0.16, 456.0);
  addColoredBox(pqW4Org, '#e63828', 0.95, 0.48, 2.2, pierX + 6.8, 0.48, 458.5);
  addColoredBox(pqW4Org, '#f0c422', 0.95, 0.48, 2.2, pierX + 8.2, 0.48, 458.5);
  const vbY = ctx.getHeight(-325.0, 478.0);
  addCyl(pqW4Wood, 0.05, 0.06, 2.4, 5, -327.5, vbY + 1.15, 478.0);
  addCyl(pqW4Wood, 0.05, 0.06, 2.4, 5, -322.5, vbY + 1.15, 478.0);
  addColoredBox(pqW4Org, '#f4f4ee', 5.0, 0.85, 0.06, -325.0, vbY + 1.85, 478.0);
  // Sunset Town promenade lamps
  for (let sl = 0; sl < 5; sl++) {
    const lx = stX + sl * 6.0;
    addCyl(pqW4Wood, 0.05, 0.08, 3.6, 5, lx, stY + 1.8, stZ - 5.2);
    pqW4Glow.push(new THREE.BoxGeometry(0.22, 0.26, 0.22).translate(lx, stY + 3.72, stZ - 5.2));
  }

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1547–1573) — Low-Poly, castShadow=false
  // ==========================================================================
  const pqW5Wood: THREE.BufferGeometry[] = [];
  const pqW5Stone: THREE.BufferGeometry[] = [];
  const pqW5Org: THREE.BufferGeometry[] = [];
  const pqW5Glow: THREE.BufferGeometry[] = [];

  // [1547–1553] Sunset Town Pastel Villas #5 & #6 (max-corner + deep stone skirts!), Terraced Alley Archway, Piazza Fountain & Kiss Bridge Lantern Pylons
  for (const [vx, vz, vCol] of [[stX + 33.0, stZ - 1.5, '#e69b7a'], [stX - 7.0, stZ - 1.5, '#f0d486']] as const) {
    const vy = Math.max(ctx.getHeight(vx - 2.8, vz - 2.4), ctx.getHeight(vx + 2.8, vz + 2.4));
    addBox(pqW5Stone, 6.2, 4.0, 5.4, vx, vy - 1.9, vz);
    addColoredBox(pqW5Org, vCol, 5.6, 5.6, 4.8, vx, vy + 2.8, vz);
    const vR = createHippedRoofGeometry(6.2, 5.4, 3.2, 0.6, 1.45);
    vR.translate(vx, vy + 5.6, vz);
    pqW5Org.push(colorizeGeometry(vR, '#b83c28'));
    addColoredBox(pqW5Org, '#d83870', 1.8, 0.42, 0.45, vx, vy + 3.6, vz - 2.55); // Juliet balcony bougainvillea
  }
  // Mediterranean Terraced Alleyway Archway (stX + 20, stZ - 3.5) + Piazza Stone Fountain (stX + 14, stZ - 13.5) + Bistro Terrace
  const alY = Math.max(ctx.getHeight(stX + 18.0, stZ - 3.5), ctx.getHeight(stX + 22.0, stZ - 3.5));
  addBox(pqW5Stone, 4.8, 3.2, 3.2, stX + 20.0, alY - 1.5, stZ - 3.5);
  addColoredBox(pqW5Org, '#efe3cc', 4.2, 0.85, 2.2, stX + 20.0, alY + 3.6, stZ - 3.5);
  addCyl(pqW5Stone, 2.2, 2.4, 0.55, 8, stX + 14.0, ctx.getHeight(stX + 14.0, stZ - 13.5) + 0.28, stZ - 13.5); // Piazza fountain
  addCyl(pqW5Stone, 0.65, 0.45, 1.25, 6, stX + 14.0, ctx.getHeight(stX + 14.0, stZ - 13.5) + 0.95, stZ - 13.5);
  for (const side of [-1, 1]) {
    addCyl(pqW5Stone, 0.16, 0.22, 3.2, 5, pierX - 20.0 + side * 1.2, 3.8, 444.0); // Kiss Bridge lantern pylons
    pqW5Glow.push(new THREE.BoxGeometry(0.32, 0.36, 0.32).translate(pierX - 20.0 + side * 1.2, 5.5, 444.0));
  }
  // [1554–1561] Dương Đông Harbor Fishing Trawlers #1 & #2, Net-Mending Jetty, Offshore Pearl-Farm Grading Pier, Bãi Sao Rope Swing & Cabana #2
  for (const [bx, bz, rot] of [[-368.0, 452.0, 0.18], [-376.0, 458.0, -0.22]] as const) {
    addColoredBox(pqW5Org, '#1e5e9c', 2.6, 0.95, 8.2, bx, 0.42, bz, rot);
    addColoredBox(pqW5Org, '#d8382c', 2.7, 0.28, 8.3, bx, 0.98, bz, rot);
    addColoredBox(pqW5Org, '#f2efe6', 1.8, 1.45, 2.4, bx, 1.65, bz, rot);
  }
  addBox(pqW5Wood, 5.6, 0.22, 3.6, hbX - 8.5, 1.05, hbZ - 6.0); // net-mending jetty
  for (const ox of [-2.4, 2.4]) {
    addCyl(pqW5Wood, 0.12, 0.14, 3.2, 5, hbX - 8.5 + ox, -0.4, hbZ - 6.0);
  }
  // Offshore Pearl-Farm Grading Pier (-302, 446) + 6 Pearl Buoy Lines
  addBox(pqW5Wood, 5.2, 0.24, 4.4, -302.0, 0.22, 446.0);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pqW5Wood, 0.08, 0.10, 2.6, 5, -302.0 + ox, 1.45, 446.0 + oz);
    }
  }
  const pfR = createHippedRoofGeometry(5.8, 5.0, 1.4, 0.4, 1.25);
  pfR.translate(-302.0, 2.72, 446.0);
  pqW5Org.push(colorizeGeometry(pfR, '#c4a462'));
  for (let pb = 0; pb < 6; pb++) {
    addColoredSphere(pqW5Org, '#f4f4ee', 0.28, 5, 4, -312.0 + pb * 3.2, 0.15, 438.0);
  }
  // Bãi Sao Palm Rope Swing (-318, 472), Beachfront Cabana #2 (-336, 476), Beach Bar Hut (-314, 482) & Night-Market Arch (-338, 493)
  const swPqY = ctx.getHeight(-318.0, 472.0);
  addCyl(pqW5Wood, 0.10, 0.14, 3.6, 5, -319.4, swPqY + 1.65, 472.0);
  addCyl(pqW5Wood, 0.10, 0.14, 3.6, 5, -316.6, swPqY + 1.65, 472.0);
  addBox(pqW5Wood, 3.2, 0.14, 0.14, -318.0, swPqY + 3.45, 472.0);
  for (const [cx0, cz0] of [[-336.0, 476.0], [-314.0, 482.0]]) {
    const cy0 = ctx.getHeight(cx0, cz0);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.5, 1.5]) {
        addCyl(pqW5Wood, 0.08, 0.10, 2.8, 5, cx0 + ox, cy0 + 1.25, cz0 + oz);
      }
    }
    const cR = createHippedRoofGeometry(4.4, 3.8, 1.0, 0.4, 1.15);
    cR.translate(cx0, cy0 + 2.60, cz0);
    pqW5Org.push(colorizeGeometry(cR, '#c4a462'));
  }
  // Night-Market Lantern Archway (-338, 493) & Giant Fish-Sauce Barrel Monument (-348, 494.5)
  const nmY = ctx.getHeight(-338.0, 493.0);
  addCyl(pqW5Wood, 0.12, 0.14, 4.0, 5, -340.5, nmY + 1.85, 493.0);
  addCyl(pqW5Wood, 0.12, 0.14, 4.0, 5, -335.5, nmY + 1.85, 493.0);
  addColoredBox(pqW5Org, '#c82820', 5.6, 0.55, 0.24, -338.0, nmY + 3.85, 493.0);
  pqW5Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(-338.0, nmY + 3.45, 493.0));
  addCyl(pqW5Wood, 1.15, 1.05, 2.2, 8, -348.0, ctx.getHeight(-348.0, 494.5) + 1.1, 494.5); // giant Chượp barrel monument

  group.add(
    makeMergedMesh('PhuQuocSunsetPierAndPosts', woodParts, ctx.materials.darkWood),
    makeMergedMesh('PhuQuocPierLanterns', lanternParts, ctx.materials.lanternSilk, false, false),
    makeMergedMesh(
      'PhuQuocPierLanternCores',
      lanternCoreParts,
      ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
      false,
      false
    ),
    makeMergedMesh('PhuQuocPierLightPools', lightPoolParts, pierPoolMat, false, false),
    makeMergedMesh('PhuQuocShoreBoulders', boulderParts, ctx.materials.granite),
    makeMergedMesh('PhuQuocJungleTrunks', pqJungleBark, ctx.materials.bark, false, true),
    makeMergedMesh('PhuQuocJungleCanopy', pqJungleLeaves, pqJungleLeafMat, false, true),
    makeMergedMesh('PhuQuocPalmsAndThatch', organicParts, phuQuocOrganicMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave2Wood', pqW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave2Stone', pqW2Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave2Organic', pqW2Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave2Glow', pqW2Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave3Wood', pqW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave3Stone', pqW3Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave3Organic', pqW3Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave3Glow', pqW3Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave4Wood', pqW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave4Stone', pqW4Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave4Organic', pqW4Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave4Glow', pqW4Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PhuQuocWave5Wood', pqW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave5Stone', pqW5Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave5Organic', pqW5Org, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave5Glow', pqW5Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Dinh Cậu & Nhà Thùng Nước Mắm
  // ==========================================================================
  const pqW18Wood: THREE.BufferGeometry[] = [];
  const pqW18Stone: THREE.BufferGeometry[] = [];
  const pqW18Org: THREE.BufferGeometry[] = [];
  // 1. Miếu Dinh Cậu recessed crimson-framed double sanctuary doorway + gold door-ring bosses on +X facade
  addColoredBox(pqW18Org, '#9e221b', 0.12, 2.05, 1.48, dcX + 2.12, dcDeckY + 1.32, dcZ);
  addColoredBox(pqW18Org, '#e5b838', 0.16, 0.18, 0.18, dcX + 2.16, dcDeckY + 1.32, dcZ - 0.24);
  addColoredBox(pqW18Org, '#e5b838', 0.16, 0.18, 0.18, dcX + 2.16, dcDeckY + 1.32, dcZ + 0.24);
  // 2. Dương Đông Lighthouse vertical dark-steel maintenance ladder on landward +X shaft face
  for (const lzOff of [-0.22, 0.22]) {
    addColoredBox(pqW18Org, '#1e2226', 0.05, 12.2, 0.05, lhX + 1.08, dcDeckY + 7.2, lhZ + lzOff);
  }
  for (let rg = 0; rg < 5; rg++) {
    addColoredBox(pqW18Org, '#1e2226', 0.05, 0.05, 0.46, lhX + 1.08, dcDeckY + 2.4 + rg * 2.4, lhZ);
  }
  // 3. Nhà Thùng Nước Mắm: vat wooden covers + stone fermentation weights, bottom drainage spigots (lù), collection crocks & inspection catwalk
  for (let vIdx = 0; vIdx < 3; vIdx++) {
    const vx = -358.5 + vIdx * 2.4;
    const vz = 488.0;
    addCyl(pqW18Wood, 0.88, 0.88, 0.08, 6, vx, vatBaseY + 2.19, vz);
    addBox(pqW18Stone, 0.48, 0.22, 0.48, vx, vatBaseY + 2.34, vz);
    addBox(pqW18Wood, 0.10, 0.10, 0.36, vx, vatBaseY + 0.36, vz - 0.96);
    addColoredCylinder(pqW18Org, '#9a4e2c', 0.24, 0.18, 0.42, 6, vx, vatBaseY + 0.21, vz - 1.22);
  }
  // Barrel-master raised wooden inspection catwalk & side ladder along rear of the 3 vats
  addBox(pqW18Wood, 6.8, 0.12, 0.78, -356.1, vatBaseY + 1.45, 489.25);
  for (const cxW of [-359.0, -353.2]) {
    addBox(pqW18Wood, 0.12, 1.45, 0.12, cxW, vatBaseY + 0.72, 489.55);
  }
  addBox(pqW18Wood, 0.08, 1.65, 0.08, -352.4, vatBaseY + 0.78, 489.05, 0, 0, -0.32);
  addBox(pqW18Wood, 0.08, 1.65, 0.08, -352.4, vatBaseY + 0.78, 489.45, 0, 0, -0.32);
  group.add(
    makeMergedMesh('PhuQuocWave18Wood', pqW18Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave18Stone', pqW18Stone, ctx.materials.stone, false, true),
    makeMergedMesh('PhuQuocWave18Organic', pqW18Org, phuQuocOrganicMat, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Wooden Waterfront Seafood Stall (Bè Hải Sản Phú Quốc)
  // ==========================================================================
  const w23PqWood: THREE.BufferGeometry[] = [];
  const w23PqOrg: THREE.BufferGeometry[] = [];
  const w23PqGlow: THREE.BufferGeometry[] = [];
  const w23SfX = -326.0;
  const w23SfZ = 468.5;
  const w23SfDeckY = 1.25;
  // Stilt timber deck grounded on 6 deep pilings into seabed (-2.6m) + beach access gangway
  addBox(w23PqWood, 4.6, 0.20, 3.6, w23SfX, w23SfDeckY, w23SfZ);
  for (const w23Ox of [-2.05, 0, 2.05]) {
    for (const w23Oz of [-1.55, 1.55]) {
      addCyl(w23PqWood, 0.11, 0.14, w23SfDeckY + 2.6, 6, w23SfX + w23Ox, (w23SfDeckY - 2.6) * 0.5, w23SfZ + w23Oz);
    }
  }
  const w23SfBeachY = ctx.getHeight(w23SfX, 473.0);
  const w23SfPitch = Math.atan2(w23SfDeckY - w23SfBeachY, 2.8);
  addBox(w23PqWood, 1.55, 0.16, 2.9, w23SfX, (w23SfDeckY + w23SfBeachY) * 0.5, 471.6, 0, -w23SfPitch, 0);
  // 4 corner timber shelter posts + flush hipped palm-thatch roof (seated at w23SfDeckY + 2.50 -> 0.0m air gap)
  for (const w23Ox of [-2.05, 2.05]) {
    for (const w23Oz of [-1.55, 1.55]) {
      addCyl(w23PqWood, 0.09, 0.11, 2.55, 6, w23SfX + w23Ox, w23SfDeckY + 1.28, w23SfZ + w23Oz);
    }
  }
  const w23SfRoof = createHippedRoofGeometry(5.4, 4.4, 2.2, 0.4, 1.25);
  w23SfRoof.translate(w23SfX, w23SfDeckY + 2.50, w23SfZ);
  w23PqOrg.push(colorizeGeometry(w23SfRoof, '#c49b52'));
  // Wooden seafood counter, 3 live-crab/squid aerated tubs, charcoal BBQ grill, dining table & warm eaves bulbs
  addBox(w23PqWood, 2.85, 0.86, 0.74, w23SfX - 0.55, w23SfDeckY + 0.52, w23SfZ - 1.05);
  for (let w23Tub = 0; w23Tub < 3; w23Tub++) {
    addColoredCylinder(
      w23PqOrg,
      w23Tub % 2 === 0 ? '#1e74b8' : '#e8e6de',
      0.32,
      0.26,
      0.24,
      6,
      w23SfX - 1.45 + w23Tub * 0.88,
      w23SfDeckY + 1.07,
      w23SfZ - 1.05
    );
  }
  // Charcoal seafood grill box + glowing ember bed on east side of counter
  addColoredBox(w23PqOrg, '#3c4248', 0.92, 0.82, 0.56, w23SfX + 1.45, w23SfDeckY + 0.50, w23SfZ - 1.05);
  addColoredBox(w23PqOrg, '#d94c24', 0.76, 0.08, 0.42, w23SfX + 1.45, w23SfDeckY + 0.94, w23SfZ - 1.05);
  // Waterfront wooden dining table + 2 stools
  addBox(w23PqWood, 1.55, 0.72, 0.92, w23SfX + 0.35, w23SfDeckY + 0.46, w23SfZ + 0.68);
  for (const w23Stx of [-0.45, 0.45]) {
    addBox(w23PqWood, 0.38, 0.42, 0.38, w23SfX + 0.35 + w23Stx, w23SfDeckY + 0.31, w23SfZ + 1.32);
  }
  // 2 warm coastal eaves bulbs hanging under front thatch eaves
  for (const w23Lx of [-1.1, 1.1]) {
    w23PqGlow.push(new THREE.BoxGeometry(0.14, 0.16, 0.14).translate(w23SfX + w23Lx, w23SfDeckY + 2.32, w23SfZ - 1.55));
  }
  group.add(
    makeMergedMesh('PhuQuocWave23Wood', w23PqWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('PhuQuocWave23Organic', w23PqOrg, phuQuocOrganicMat, false, true),
    makeMergedMesh('PhuQuocWave23Glow', w23PqGlow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false)
  );
  // P1 Phú Quốc Mũi Dinh Cậu Motif Upgrades (`MN-091`..`MN-095`): Mounted directly on Miếu Dinh Cậu front porch & terrace!
  const pqMotifGold = new THREE.Mesh(
    mergeNormalized(createCuaVongParts(dcX + 2.18, dcDeckY + 2.65, dcZ, 2.4, 0.62, Math.PI * 0.5, 'long_phung')),
    ctx.materials.gold
  );
  pqMotifGold.castShadow = false;
  const pqMotifStone = new THREE.Mesh(
    mergeNormalized([
      ...createAncientStoneLanternParts(dcX + 3.6, dcDeckY + 0.24, dcZ - 2.8, 0.9),
      ...createAncientStoneLanternParts(dcX + 3.6, dcDeckY + 0.24, dcZ + 2.8, 0.9)
    ]),
    ctx.materials.granite
  );
  pqMotifStone.castShadow = false;
  group.add(pqMotifGold, pqMotifStone);
  tagMotifIds(group, [
    'HV-A04', 'HV-C03', 'HV-D06', 'HV-D12', 'HV-I01', 'HV-NEW-MB-12', 'HV-NEW-MN-01'
  ]);

  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 48.0 });
}
