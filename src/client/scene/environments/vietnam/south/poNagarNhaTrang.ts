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
// 5. Tháp Bà Ponagar — Nha Trang (265, 275), Mandapa at (250, 255)
//    4 Cham Towers (23m Main Kalan + 15m + 11.5m + 9.5m NW saddle-roof tower),
//    22 Mandapa columns (10×6.2m + 12×4.0m), Durga tympanum, Po Nagar statue,
//    GPU incense smoke, Nandi bull, ruined brick wall & frangipani trees
// ============================================================================
function buildPoNagarNhaTrang(ctx: VietnamBuilderContext): void {
  const cx = 265;
  const cz = 275;
  const yHillTop = ctx.getHeight(cx, cz);

  // Rotate group so local -Z (0, 0, -25) lands exactly on Mandapa world coordinates (250, 255)
  const axisYaw = Math.atan2(15, 20);
  const cosA = Math.cos(axisYaw);
  const sinA = Math.sin(axisYaw);

  const group = new THREE.Group();
  group.name = 'PoNagarNhaTrangComplex';
  group.position.set(cx, yHillTop, cz);
  group.rotation.y = axisYaw;

  const brickParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const sandstoneParts: THREE.BufferGeometry[] = [];
  const blackStoneParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const lampCoreParts: THREE.BufferGeometry[] = [];
  const floraParts: THREE.BufferGeometry[] = [];

  const localToWorld = (lx: number, ly: number, lz: number): { x: number; y: number; z: number } => ({
    x: cx + lx * cosA + lz * sinA,
    y: yHillTop + ly,
    z: cz - lx * sinA + lz * cosA
  });

  const relY = (lx: number, lz: number): number => {
    const w = localToWorld(lx, 0, lz);
    return ctx.getHeight(w.x, w.z) - yHillTop;
  };

  // 1. Expanded Upper Sanctuary Stepped Granite Podium (accommodating all 4 Cham towers + ruined wall)
  addBox(graniteParts, 38.0, 5.8, 30.0, 0, -2.65, 3.0);
  addBox(graniteParts, 39.2, 0.65, 31.2, 0, 0.28, 3.0);

  // Ruined Ancient Cham Red-Brick Sanctuary Perimeter Wall around Upper Terrace
  const wallY = 0.6;
  // North front parapet segments flanking upper stair entry
  addBox(brickParts, 14.5, 1.45, 0.85, -11.5, wallY + 0.72, -11.6);
  addBox(brickParts, 14.5, 1.35, 0.85, 11.5, wallY + 0.68, -11.6);
  // West, East & South ruined perimeter brick wall segments with weathered stepped breaks
  addBox(brickParts, 0.85, 1.75, 14.0, -18.8, wallY + 0.88, -4.2);
  addBox(brickParts, 0.85, 1.15, 13.0, -18.8, wallY + 0.58, 11.0);
  addBox(brickParts, 0.85, 1.65, 16.0, 18.8, wallY + 0.82, -2.5);
  addBox(brickParts, 0.85, 1.25, 10.5, 18.8, wallY + 0.62, 12.2);
  addBox(brickParts, 18.0, 1.55, 0.85, -8.5, wallY + 0.78, 17.6);
  addBox(brickParts, 14.5, 1.25, 0.85, 10.8, wallY + 0.62, 17.6);

  // 2. Grand 23.0m Main Kalan (*Tháp Bắc*) + 15.0m South + 11.5m SE + 9.5m 4th NW Saddle-Roof Tower
  // FIX PN-06: 3-tier sculpted ogee leaf-arch false doors (via createChamTowerGeometry) + carved sandstone cornice moldings & corner flame pinnacles!
  const mainKalan = createChamTowerGeometry(8.2, 23.0, 4, { skipBuiltInVestibule: true });
  mainKalan.rotateY(Math.PI);
  mainKalan.translate(0, 0.55, 1.5);
  brickParts.push(mainKalan);
  // [101][102][103][104][105][106][107] Carved sandstone frieze, Somasutra spout, Dvarapala guardians, 5th NE shrine foundation & courtyard slabs
  addBox(sandstoneParts, 8.5, 0.28, 8.5, 0, 9.65, 1.5);
  addBox(sandstoneParts, 8.5, 0.24, 8.5, 0, 14.2, 1.5);
  addBox(sandstoneParts, 1.45, 0.26, 0.42, 4.45, 1.25, 1.5); // Somasutra north-wall drainage spout
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      sandstoneParts.push(new THREE.ConeGeometry(0.32, 0.85, 4).translate(sx * 3.85, 10.22, 1.5 + sz * 3.85));
    }
    // Dvarapala guardian pedestals flanking Main Kalan vestibule steps
    addBox(sandstoneParts, 0.72, 1.35, 0.72, sx * 2.45, 1.28, -5.2);
    addBox(crimsonParts, 0.95, 0.14, 0.95, sx * 1.15, 3.65, -3.72); // ceremonial brocade canopy
  }
  // 5th NE shrine brick foundation & weathered courtyard paving slabs
  addBox(brickParts, 4.2, 0.65, 4.2, 11.2, 0.92, 11.2);
  addBox(sandstoneParts, 1.6, 1.4, 0.35, 11.2, 1.65, 11.2);
  for (let pxS = -14; pxS <= 14; pxS += 7) {
    addBox(graniteParts, 6.6, 0.08, 12.0, pxS, 0.62, -4.5);
  }

  // Projecting *Tiền Sảnh* Vestibule + Upgraded Durga Relief Tympanum + Sculpted Goddess Po Nagar (*Thiên Y A Na*)
  addBox(brickParts, 4.6, 0.42, 3.4, 0, 0.76, -3.55);
  for (const side of [-1, 1]) {
    addBox(brickParts, 0.72, 4.45, 3.1, side * 1.88, 3.0, -3.55);
    addBox(sandstoneParts, 0.54, 4.35, 0.54, side * 1.38, 2.95, -4.92);
    addBox(sandstoneParts, 0.76, 0.34, 0.76, side * 1.38, 0.92, -4.92);
  }
  addBox(sandstoneParts, 4.6, 0.55, 0.78, 0, 5.32, -4.92);
  addBox(brickParts, 4.8, 0.62, 3.4, 0, 5.45, -3.45);
  // Sculpted Leaf-Arch Sandstone Dancing 4-Armed Durga Tympanum via createChamReliefTympanumParts
  sandstoneParts.push(...createChamReliefTympanumParts(0, 5.55, -5.06, Math.PI, 1.48, 'durga'));

  // Interior Sculpted Black-Sandstone Statue of Goddess Po Nagar (10 arms + Mukuta crown) via createSculptedDeityParts
  addBox(sandstoneParts, 2.25, 0.62, 1.65, 0, 1.28, -3.72);
  const { bodyParts: poBody, accentParts: poAccent } = createSculptedDeityParts(
    0,
    1.59,
    -3.70,
    Math.PI,
    0.72,
    'ponagar'
  );
  blackStoneParts.push(...poBody);
  goldParts.push(...poAccent);
  // Ceremonial crimson silk offering drape around lower pedestal
  addCyl(crimsonParts, 0.54, 0.66, 0.44, 8, 0, 2.02, -3.70);

  for (const side of [-1, 1]) {
    addCyl(bronzeParts, 0.10, 0.16, 0.72, 8, side * 0.92, 1.32, -4.42);
    lampCoreParts.push(new THREE.SphereGeometry(0.14, 8, 8).translate(side * 0.92, 1.78, -4.42));
  }
  // 4 Bronze Incense Censers (with GPU Incense Smoke wired in world coords!)
  const censer1 = createBronzeIncenseTripodParts(0, 0.60, -6.2, 0.95);
  graniteParts.push(...censer1.limestoneParts);
  bronzeParts.push(...censer1.bronzeParts);
  goldParts.push(...censer1.goldParts);

  const poNagarSanctumLight = new THREE.PointLight('#ffb85c', 2.4, 15, 1.4);
  poNagarSanctumLight.position.set(0, 3.25, -4.15);
  group.add(poNagarSanctumLight);

  // Carved Sandstone Sacred *Nandi* Bull resting on a pedestal before Main Kalan (-3.8, -7.8)
  const nandiX = -4.2;
  const nandiZ = -7.6;
  addBox(sandstoneParts, 2.2, 0.58, 1.45, nandiX, 0.88, nandiZ);
  sandstoneParts.push(...createGuardianBeastParts(nandiX, 1.18, nandiZ, Math.PI * 0.5, 0.92, 'nghe'));
  // Characteristic Nandi bull swept crescent horns & sacred hump
  addBox(sandstoneParts, 0.32, 0.24, 0.36, nandiX - 0.18, 1.88, nandiZ);
  for (const hs of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.055, 0.34, 6);
    horn.rotateZ(hs * 0.55);
    horn.translate(nandiX + 0.25, 2.15, nandiZ + hs * 0.20);
    sandstoneParts.push(horn);
  }

  // West/South Tower (*Tháp Trung / Nam*, 15.0m) with Carved Lintel & Open *Linga-Yoni* Shrine Niche
  const westTower = createChamTowerGeometry(5.6, 15.0, 3, { skipBuiltInVestibule: true });
  westTower.rotateY(Math.PI);
  westTower.translate(-11.2, 0.55, -0.5);
  brickParts.push(westTower);
  addBox(brickParts, 3.1, 0.35, 2.2, -11.2, 0.72, -3.8);
  for (const side of [-1, 1]) {
    addBox(brickParts, 0.54, 3.25, 2.1, -11.2 + side * 1.25, 2.35, -3.8);
  }
  addBox(sandstoneParts, 3.2, 0.52, 0.62, -11.2, 4.18, -4.82);
  addBox(sandstoneParts, 2.2, 0.48, 0.52, -11.2, 4.66, -4.76);
  addBox(brickParts, 3.2, 0.48, 2.3, -11.2, 4.15, -3.72);
  addBox(sandstoneParts, 1.15, 0.46, 1.15, -11.2, 1.12, -3.85);
  addBox(sandstoneParts, 0.34, 0.18, 0.56, -11.2 + 0.75, 1.22, -3.85);
  addCyl(sandstoneParts, 0.20, 0.24, 0.85, 8, -11.2, 1.72, -3.85);
  const censer2 = createBronzeIncenseTripodParts(-11.2, 0.60, -5.6, 0.78);
  graniteParts.push(...censer2.limestoneParts);
  bronzeParts.push(...censer2.bronzeParts);
  goldParts.push(...censer2.goldParts);

  // East Tower (*Tháp Đông Nam*, 11.5m) with Carved Lintel & Open *Linga-Yoni* Shrine Niche
  const eastTower = createChamTowerGeometry(4.6, 11.5, 3, { skipBuiltInVestibule: true });
  eastTower.rotateY(Math.PI);
  eastTower.translate(10.8, 0.55, 0.8);
  brickParts.push(eastTower);
  addBox(brickParts, 2.7, 0.32, 1.9, 10.8, 0.70, -2.0);
  for (const side of [-1, 1]) {
    addBox(brickParts, 0.48, 2.75, 1.8, 10.8 + side * 1.08, 2.08, -2.0);
  }
  addBox(sandstoneParts, 2.8, 0.46, 0.54, 10.8, 3.65, -2.86);
  addBox(brickParts, 2.8, 0.42, 1.9, 10.8, 3.62, -1.96);
  addBox(sandstoneParts, 0.98, 0.42, 0.98, 10.8, 1.06, -2.05);
  addCyl(sandstoneParts, 0.18, 0.22, 0.72, 10, 10.8, 1.60, -2.05);
  const censer3 = createBronzeIncenseTripodParts(10.8, 0.60, -3.8, 0.72);
  graniteParts.push(...censer3.limestoneParts);
  bronzeParts.push(...censer3.bronzeParts);
  goldParts.push(...censer3.goldParts);

  // 4th Northwest Tower (*Tháp Tây Bắc* — Smooth *mái hình thuyền* boat/saddle-roofed Cham Kosa tower — ref 32)
  const nwX = -11.4;
  const nwZ = 10.6;
  addBox(brickParts, 6.4, 0.75, 5.0, nwX, 0.92, nwZ);
  addBox(brickParts, 5.6, 4.3, 4.2, nwX, 3.45, nwZ);
  // Corner & intermediate fluted brick pilasters on NW tower
  for (const px of [-2.55, -0.95, 0.95, 2.55]) {
    addBox(brickParts, 0.44, 4.3, 4.42, nwX + px, 3.45, nwZ);
  }
  // 3-Tier projecting brick leaf-arch portal on -Z face of NW tower
  for (let tier = 0; tier < 3; tier++) {
    const f = 1.0 - tier * 0.24;
    addBox(brickParts, 2.35 * f, 2.85 * f, 0.28, nwX, 2.25 + tier * 0.48, nwZ - 2.18 - tier * 0.14);
    const leafPeak = new THREE.CylinderGeometry(0.04, 1.18 * f, 1.05 * f, 3);
    leafPeak.scale(1.0, 1.0, 0.22);
    leafPeak.translate(nwX, 3.65 + tier * 0.48, nwZ - 2.20 - tier * 0.14);
    brickParts.push(leafPeak);
  }
  addBox(sandstoneParts, 1.85, 0.38, 0.42, nwX, 3.85, nwZ - 2.22);
  // Lotus-petal eaves frieze wrapping the cornice of the NW boat-roof tower (y = 5.48m)
  for (let p = -5; p <= 5; p++) {
    addBox(brickParts, 0.34, 0.28, 4.55, nwX + p * 0.52, 5.48, nwZ);
  }
  for (let p = -3; p <= 3; p++) {
    addBox(brickParts, 5.95, 0.28, 0.34, nwX, 5.48, nwZ + p * 0.56);
  }
  // Smooth Curved Chăm Boat/Saddle Vaulted Brick Roof (*createBoatSaddleRoofGeometry* — NO jagged slices, NO gold finials!)
  const nwBoatRoof = createBoatSaddleRoofGeometry(6.3, 4.35, 3.35, 0.88);
  nwBoatRoof.translate(nwX, 5.58, nwZ);
  brickParts.push(nwBoatRoof);
  // 2 Miniature Brick Corner Turrets framing the boat-roof eaves
  for (const sx of [-1, 1]) {
    const txTur = nwX + sx * 2.45;
    const tzTur = nwZ - 1.78;
    addBox(brickParts, 0.78, 1.25, 0.78, txTur, 6.20, tzTur);
    const tCap = new THREE.ConeGeometry(0.46, 0.78, 4);
    tCap.rotateY(Math.PI * 0.25);
    tCap.translate(txTur, 7.20, tzTur);
    brickParts.push(tCap);
  }

  // 3. Lower Mandapa Meditation Terrace at world (250, 255) => local (0, y, -25.0)
  const mandapaZ = -25.0;
  const mandapaGroundY = relY(0, mandapaZ);
  const mandapaTopY = Math.max(mandapaGroundY + 0.75, -3.6);

  addBox(graniteParts, 22.0, 8.5, 18.0, 0, mandapaTopY - 4.25, mandapaZ);
  addBox(graniteParts, 23.0, 0.55, 18.8, 0, mandapaTopY, mandapaZ);

  // FIX PN-03: Authentic Stocky Monumental 22 Mandapa Octagonal Brick Columns (ref 98_ponagar_mandapa_cot.jpg):
  // 10 Massive Inner Columns (r = 0.82m, h = 5.5m) + 12 Stocky Outer Columns (r = 0.62m, h = 3.6m) with 3-tier octagonal stepped bases!
  for (const rowX of [-2.55, 2.55]) {
    for (let i = 0; i < 5; i++) {
      const pz = mandapaZ - 5.6 + i * 2.8;
      // 3-tier chamfered octagonal rubbed-brick base plinth
      addCyl(brickParts, 1.06, 1.18, 0.28, 8, rowX, mandapaTopY + 0.18, pz);
      addCyl(brickParts, 0.94, 1.06, 0.28, 8, rowX, mandapaTopY + 0.46, pz);
      addCyl(brickParts, 0.84, 0.94, 0.26, 8, rowX, mandapaTopY + 0.72, pz);
      // Monumental stocky octagonal rubbed-brick shaft (r = 0.82m)
      addCyl(brickParts, 0.80, 0.84, 3.72, 8, rowX, mandapaTopY + 2.71, pz);
      // 3-Tier Flared Octagonal Brick Capital crowning the column (up to +5.55m)
      addCyl(brickParts, 0.88, 0.80, 0.30, 8, rowX, mandapaTopY + 4.72, pz);
      addCyl(brickParts, 0.98, 0.88, 0.32, 8, rowX, mandapaTopY + 5.03, pz);
      addCyl(brickParts, 1.08, 0.98, 0.30, 8, rowX, mandapaTopY + 5.34, pz);
      // Recessed dark square mortise beam holes (*lỗ mộng xà gỗ*) near upper shaft!
      addBox(voidParts, 1.66, 0.32, 0.28, rowX, mandapaTopY + 4.02, pz);
      addBox(voidParts, 0.28, 0.32, 1.66, rowX, mandapaTopY + 4.02, pz);
    }
  }
  for (const rowX of [-7.6, 7.6]) {
    for (let i = 0; i < 6; i++) {
      const pz = mandapaZ - 6.75 + i * 2.7;
      // 3-tier chamfered octagonal rubbed-brick base plinth
      addCyl(brickParts, 0.82, 0.92, 0.22, 8, rowX, mandapaTopY + 0.15, pz);
      addCyl(brickParts, 0.72, 0.82, 0.22, 8, rowX, mandapaTopY + 0.37, pz);
      addCyl(brickParts, 0.64, 0.72, 0.20, 8, rowX, mandapaTopY + 0.58, pz);
      // Stocky octagonal outer column shaft (r = 0.62m)
      addCyl(brickParts, 0.60, 0.64, 2.34, 8, rowX, mandapaTopY + 1.85, pz);
      // 3-Tier Flared Octagonal Brick Capital (up to +3.65m)
      addCyl(brickParts, 0.68, 0.60, 0.22, 8, rowX, mandapaTopY + 3.13, pz);
      addCyl(brickParts, 0.76, 0.68, 0.22, 8, rowX, mandapaTopY + 3.35, pz);
      addCyl(brickParts, 0.84, 0.76, 0.22, 8, rowX, mandapaTopY + 3.57, pz);
      // Recessed dark square mortise beam holes on upper shaft
      addBox(voidParts, 1.26, 0.26, 0.24, rowX, mandapaTopY + 2.62, pz);
      addBox(voidParts, 0.24, 0.26, 1.26, rowX, mandapaTopY + 2.62, pz);
    }
  }

  // Natural Engraved Granite Boulder Plaque "THÁP BÀ PONAGAR — Nha Trang" flanking Mandapa entrance (ref 98)
  const bldX = 6.2;
  const bldZ = mandapaZ - 10.6;
  const bldY = relY(bldX, bldZ);
  const nameBoulder = createSculptedRockGeometry(9825, 1.95, 1.35, 1.15, 2);
  nameBoulder.translate(bldX, bldY + 0.85, bldZ);
  graniteParts.push(nameBoulder);
  const poNagarBoulderPlaque = createSignagePlaqueMesh(
    {
      text: 'THÁP BÀ PONAGAR',
      subText: 'Nha Trang',
      style: 'stone',
      width: 2.35,
      height: 0.92,
      depth: 0.14,
      motifSeed: 9801
    },
    ctx
  );
  poNagarBoulderPlaque.name = 'PoNagarEngravedBoulderPlaque';
  poNagarBoulderPlaque.position.set(bldX, bldY + 1.15, bldZ - 1.26);
  poNagarBoulderPlaque.rotation.y = Math.PI;
  group.add(poNagarBoulderPlaque);

  // [108][109][110][111][115][116][120] Mandapa offering bowls, Cham pottery/weaving pavilion, stone benches & marigold pots
  addBox(sandstoneParts, 2.2, 0.88, 1.45, 0, mandapaTopY + 0.68, mandapaZ);
  addCyl(bronzeParts, 0.24, 0.18, 0.18, 8, -0.65, mandapaTopY + 1.21, mandapaZ);
  addCyl(bronzeParts, 0.24, 0.18, 0.18, 8, 0.65, mandapaTopY + 1.21, mandapaZ);
  // Cham pottery & brocade weaving demonstration pavilion on west Mandapa flank (Phase 1 Fix: shifted to x = -10.8 clear of Mandapa outer columns!)
  for (const px of [-12.2, -9.4]) {
    for (const pz of [mandapaZ - 1.6, mandapaZ + 1.6]) {
      addCyl(brickParts, 0.10, 0.12, 2.6, 6, px, mandapaTopY + 1.3, pz);
    }
  }
  addBox(crimsonParts, 3.4, 0.16, 3.8, -10.8, mandapaTopY + 2.65, mandapaZ);
  addCyl(brickParts, 0.24, 0.18, 0.55, 8, -11.2, mandapaTopY + 0.55, mandapaZ);
  addCyl(brickParts, 0.22, 0.16, 0.48, 8, -10.4, mandapaTopY + 0.52, mandapaZ + 0.4);
  // Stone benches & terracotta marigold pots along Mandapa terrace
  for (const side of [-1, 1]) {
    addBox(graniteParts, 0.65, 0.46, 2.4, side * 9.8, mandapaTopY + 0.45, mandapaZ - 5.5);
    addCyl(brickParts, 0.26, 0.18, 0.38, 7, side * 10.6, mandapaTopY + 0.42, mandapaZ - 8.0);
  }
  // [112][113][114][118] Lower Cù Lao Hill entrance gate pillars, Cái River embankment & moored fishing sampans
  const lowerGateY = relY(0, -44.2) - 0.4;
  for (const sx of [-3.6, 3.6]) {
    addBox(graniteParts, 0.85, 2.4, 0.85, sx, lowerGateY + 1.2, -45.7);
  }
  const poLeafParts: THREE.BufferGeometry[] = [];
  const poBarkParts: THREE.BufferGeometry[] = [];
  const pushPoLeafCluster = (lx: number, ly: number, lz: number, cardW: number, cardH: number, hex: string, seed: number, count = 4) => {
    for (let c = 0; c < count; c++) {
      const card = new THREE.PlaneGeometry(cardW, cardH);
      card.rotateX((c % 2 === 0 ? 1 : -1) * (0.28 + (c % 3) * 0.10));
      card.rotateY((c / count) * Math.PI + seed * 0.7);
      card.translate(lx, ly, lz);
      poLeafParts.push(colorizeGeometry(card, hex));
    }
  };
  for (const [rx, rz] of [[-12, -48], [12, -48]]) {
    const ry = relY(rx, rz);
    addBox(brickParts, 3.8, 0.48, 1.15, rx, ry + 0.24, rz, 0.35);
    // Replace floating magenta spheres with grounded bougainvillea floral leaf sprays!
    pushPoLeafCluster(rx * 0.8, ry + 0.65, rz + 2.5, 1.45, 1.05, '#2b6628', rx, 3);
    pushPoLeafCluster(rx * 0.8, ry + 1.05, rz + 2.5, 1.15, 0.82, '#c8346e', rx + 5, 3);
  }
  const censer4 = createBronzeIncenseTripodParts(0, mandapaTopY + 1.12, mandapaZ, 0.68);
  graniteParts.push(...censer4.limestoneParts);
  bronzeParts.push(...censer4.bronzeParts);
  goldParts.push(...censer4.goldParts);

  // Wire GPU Incense Smoke to all 4 Bronze Censers (transformed to WORLD coordinates!)
  const wC1 = localToWorld(0, censer1.smokeY, -6.2);
  const wC2 = localToWorld(-11.2, censer2.smokeY, -5.6);
  const wC3 = localToWorld(10.8, censer3.smokeY, -3.8);
  const wC4 = localToWorld(0, censer4.smokeY, mandapaZ);
  const poSmoke = createIncenseSmokeSystem(
    [
      { ...wC1, scale: 0.92 },
      { ...wC2, scale: 0.76 },
      { ...wC3, scale: 0.72 },
      { ...wC4, scale: 0.78 }
    ],
    ctx.sharedShaders?.incenseSmoke
  );
  poSmoke.mesh.name = 'PoNagarIncenseSmoke';
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(poSmoke.mesh.material as THREE.Material);
    ctx.animatedUniforms?.push(poSmoke.uniforms);
  }
  ctx.scene.add(poSmoke.mesh);

  addBox(sandstoneParts, 1.05, 1.85, 0.26, -5.2, mandapaTopY + 1.22, mandapaZ - 7.4);
  for (const side of [-1, 1]) {
    for (const lz of [mandapaZ - 8.4, mandapaZ + 8.4]) {
      addBox(graniteParts, 0.72, 0.52, 0.72, side * 4.4, mandapaTopY + 0.52, lz);
      addCyl(bronzeParts, 0.08, 0.11, 1.85, 8, side * 4.4, mandapaTopY + 1.70, lz);
      lampCoreParts.push(new THREE.SphereGeometry(0.22, 8, 8).translate(side * 4.4, mandapaTopY + 2.75, lz));
    }
  }

  // 4. Steep Carved Granite Pilgrim Stairways (Hill Base -> Mandapa -> Upper Sanctuary)
  const lowerSteps = 20;
  const startZ1 = -44.2;
  const endZ1 = mandapaZ - 9.0;
  const startY1 = relY(0, startZ1) - 0.4;
  for (let s = 0; s < lowerSteps; s++) {
    const t = s / (lowerSteps - 1);
    const sz = THREE.MathUtils.lerp(startZ1, endZ1, t);
    const sy = THREE.MathUtils.lerp(startY1, mandapaTopY, t);
    const groundY = relY(0, sz) - 3.2;
    const stepH = Math.max(1.8, sy - groundY);
    addBox(graniteParts, 6.2, stepH, 0.8, 0, sy - stepH * 0.5, sz);
  }
  for (const sx of [-3.4, 3.4]) {
    const midZ = (startZ1 + endZ1) * 0.5;
    const midY = (startY1 + mandapaTopY) * 0.5 + 0.55;
    const len = Math.hypot(endZ1 - startZ1, mandapaTopY - startY1);
    const pitch = Math.atan2(mandapaTopY - startY1, endZ1 - startZ1);
    addBox(graniteParts, 0.65, 1.25, len + 0.6, sx, midY, midZ, 0, -pitch, 0);
  }

  const upperSteps = 14;
  const startZ2 = mandapaZ + 9.0;
  const endZ2 = -12.0;
  for (let s = 0; s < upperSteps; s++) {
    const t = s / (upperSteps - 1);
    const sz = THREE.MathUtils.lerp(startZ2, endZ2, t);
    const sy = THREE.MathUtils.lerp(mandapaTopY, 0.4, t);
    const groundY = relY(0, sz) - 2.0;
    const stepH = Math.max(1.4, sy - groundY);
    addBox(graniteParts, 5.8, stepH, 0.72, 0, sy - stepH * 0.5, sz);
  }
  for (const sx of [-3.2, 3.2]) {
    const midZ = (startZ2 + endZ2) * 0.5;
    const midY = (mandapaTopY + 0.4) * 0.5 + 0.55;
    const len = Math.hypot(endZ2 - startZ2, 0.4 - mandapaTopY);
    const pitch = Math.atan2(0.4 - mandapaTopY, endZ2 - startZ2);
    addBox(graniteParts, 0.65, 1.25, len + 0.6, sx, midY, midZ, 0, -pitch, 0);
  }

  // 5. Lush Botanical Frangipani (*Hoa Sứ / Cây Đại*) & Towering Cù Lao Tropical Sanctuary Trees (ZERO green rock saucers!)
  // Envelops Cù Lao hilltop flanks & backdrop (matching 32_thap_ba_ponagar.jpg!) while keeping pilgrim stairway sightline 100% open!
  const poLeafPalette = ['#225924', '#2e6c2b', '#3d7d34', '#1b4b1e', '#4c8b3c'];
  const frangCoords: Array<[number, number, number, boolean]> = [
    // Classic flowering frangipani trees flanking upper & lower terraces
    [-21.5, -8.0, 1.18, true], [-22.0, 4.0, 1.12, true], [-19.5, 16.5, 1.25, true],
    [21.5, -7.5, 1.15, true], [22.5, 5.5, 1.22, true], [19.0, 16.8, 1.18, true],
    [-14.5, -20.5, 1.05, true], [14.5, -20.5, 1.08, true],
    [-21.5, -33.0, 1.12, true], [19.5, -31.0, 1.08, true],
    [-14.5, -41.5, 1.10, true], [11.5, -40.5, 1.12, true],
    // Towering Cù Lao Hill coastal banyan/tamarind grove masking distant Saigon skyline & framing red Cham towers!
    [28.5, -18.0, 1.85, false], [32.0, -6.0, 2.05, false], [30.5, 8.0, 2.15, false],
    [27.5, 20.5, 2.10, false], [16.0, 26.5, 1.95, false], [4.0, 29.0, 1.85, false],
    [-8.0, 28.5, 1.90, false], [-22.5, 25.0, 2.05, false], [-30.0, 14.0, 1.95, false],
    [-31.5, -2.0, 1.85, false], [-28.5, -18.5, 1.75, false], [26.0, -32.0, 1.65, false],
    [35.0, -24.0, 2.25, false], [36.5, -10.0, 2.35, false], [34.5, 4.0, 2.20, false],
    [23.5, -42.0, 1.55, false], [-24.0, -42.5, 1.50, false], [-18.5, -49.0, 1.45, false]
  ];
  for (let f = 0; f < frangCoords.length; f++) {
    const [fx, fz, fs, isFrangipani] = frangCoords[f];
    const fy = relY(fx, fz) - 0.35;
    const trunkH = (isFrangipani ? 3.2 : 5.8) * fs;
    addCyl(poBarkParts, 0.16 * fs, 0.30 * fs, trunkH, 6, fx, fy + trunkH * 0.5, fz);
    const boughs = isFrangipani ? 4 : 5;
    for (let br = 0; br < boughs; br++) {
      const ba = (br / boughs) * Math.PI * 2 + f * 0.7;
      const reach = (isFrangipani ? 1.45 : 2.15) * fs;
      const bx = fx + Math.cos(ba) * reach;
      const bz = fz + Math.sin(ba) * reach;
      const by = fy + trunkH * 0.94 + (br % 2) * 0.45 * fs;
      const bStart = new THREE.Vector3(fx, fy + trunkH * 0.70, fz);
      const bEnd = new THREE.Vector3(bx, by, bz);
      const bDir = new THREE.Vector3().subVectors(bEnd, bStart);
      const bGeo = new THREE.CylinderGeometry(0.08 * fs, 0.15 * fs, bDir.length(), 5);
      bGeo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir.clone().normalize()));
      bGeo.translate((bStart.x + bEnd.x) * 0.5, (bStart.y + bEnd.y) * 0.5, (bStart.z + bEnd.z) * 0.5);
      poBarkParts.push(bGeo);
      const colHex = poLeafPalette[(f + br) % poLeafPalette.length];
      pushPoLeafCluster(bx, by + 0.45 * fs, bz, (isFrangipani ? 2.7 : 4.0) * fs, (isFrangipani ? 2.1 : 3.2) * fs, colHex, f * 17 + br, 4);
      if (isFrangipani && br % 2 === 0) {
        // Subtle creamy-gold frangipani blossom accents on leafAtlas cards
        pushPoLeafCluster(bx, by + 0.95 * fs, bz, 1.05 * fs, 0.72 * fs, '#f7ecc8', f * 31 + br, 2);
      }
    }
    // Upper crown cap
    pushPoLeafCluster(fx, fy + trunkH + 1.15 * fs, fz, (isFrangipani ? 3.0 : 4.4) * fs, (isFrangipani ? 2.2 : 3.3) * fs, poLeafPalette[f % poLeafPalette.length], f * 43, 4);
  }
  // Round 91: Replace all smooth hot-pink spheres with genuine botanical leafAtlas Nha Trang bougainvillea sprays
  // & frame the front Cù Lao granite retaining wall & lower slope corners with lush tropical shrubs (0 new materials!)
  const poBougainvilleaSpots: Array<[number, number, number, number]> = [
    [-13.5, mandapaTopY + 0.72, mandapaZ - 3.0, 1.35],
    [13.5, mandapaTopY + 0.72, mandapaZ - 3.0, 1.35],
    [18.0, relY(18.0, -26.0) + 0.78, -26.0, 1.45],
    [-15.5, relY(-15.5, -35.5) + 0.55, -35.5, 1.65],
    [-10.5, relY(-10.5, -37.2) + 0.55, -37.2, 1.45],
    [10.5, relY(10.5, -37.2) + 0.55, -37.2, 1.45],
    [15.8, relY(15.8, -35.5) + 0.55, -35.5, 1.65],
    [-17.2, relY(-17.2, -29.5) + 0.65, -29.5, 1.85],
    [17.2, relY(17.2, -29.5) + 0.65, -29.5, 1.85],
    [-7.8, relY(-7.8, -38.5) + 0.45, -38.5, 1.25],
    [7.8, relY(7.8, -38.5) + 0.45, -38.5, 1.25]
  ];
  for (let bIdx = 0; bIdx < poBougainvilleaSpots.length; bIdx++) {
    const [bx, by, bz, bs] = poBougainvilleaSpots[bIdx];
    pushPoLeafCluster(bx, by, bz, 1.45 * bs, 1.05 * bs, poLeafPalette[bIdx % poLeafPalette.length], 910 + bIdx * 13, 4);
    if (bIdx % 2 === 0) {
      pushPoLeafCluster(bx, by + 0.45 * bs, bz, 0.95 * bs, 0.72 * bs, '#c8346e', 990 + bIdx * 11, 3);
    }
  }
  const poLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    : ctx.materials.bark;
  group.add(
    makeMergedMesh('PoNagarSanctuaryBark', poBarkParts, ctx.materials.bark, false, true),
    makeMergedMesh('PoNagarSanctuaryFoliage', poLeafParts, poLeafMat, false, false)
  );

  const blackStoneMat = new THREE.MeshStandardMaterial({
    color: '#25262b',
    map: ctx.materials.granite.map ?? ctx.materials.stone.map ?? null,
    roughness: 0.72,
    metalness: 0.08
  });
  const poFloraMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: ctx.materials.stone.map ?? null,
    bumpMap: ctx.materials.stone.bumpMap ?? null,
    bumpScale: 0.06,
    roughness: 0.80,
    metalness: 0.03
  });
  ctx.extraMaterials.push(blackStoneMat, poFloraMat);

  const poNagarBrickMat = ctx.materials.chamBrick;
  const poBrickMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(brickParts), 1.9), poNagarBrickMat);
  poBrickMesh.name = 'PoNagarBrickTowers';
  poBrickMesh.castShadow = true;
  poBrickMesh.receiveShadow = true;

  // P0/P1 Tháp Bà Ponagar Chăm Kauthara Motif Upgrades (MOTIF_PLAN_MIEN_NAM.md MN-053..MN-062):
  // Chăm acanthus scroll band (`HV-C10`) & Apsara bas-relief panels (`HV-F06`) seated flush on Main Kalan rear wall (z = 5.62)!
  sandstoneParts.push(
    ...createMotifBandParts('day_la_cham', -4.0, 5.62, 4.0, 5.62, 2.25, 0.22, 0.06),
    ...createBasReliefPanelParts(-2.4, 2.85, 5.64, 0.95, 1.18, 0, 'apsara'),
    ...createBasReliefPanelParts(2.4, 2.85, 5.64, 0.95, 1.18, 0, 'apsara')
  );
  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (301–320) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW2Brick: THREE.BufferGeometry[] = [];
  const pnW2Granite: THREE.BufferGeometry[] = [];
  const pnW2Sandstone: THREE.BufferGeometry[] = [];
  const pnW2Gold: THREE.BufferGeometry[] = [];
  const pnW2Crimson: THREE.BufferGeometry[] = [];
  const pnW2Bronze: THREE.BufferGeometry[] = [];
  const pnW2Flora: THREE.BufferGeometry[] = [];

  // [301][305] Traditional Cham Múa Apsara Dance Pavilion (Sân Khấu Múa Chăm) with canopy roof & Ghinăng musician platform on east Mandapa terrace
  const stgX = 11.2;
  const stgZ = mandapaZ;
  addBox(pnW2Sandstone, 5.2, 0.55, 6.2, stgX, mandapaTopY + 0.28, stgZ);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-2.6, 2.6]) {
      addCyl(pnW2Brick, 0.14, 0.16, 3.2, 6, stgX + ox, mandapaTopY + 2.1, stgZ + oz);
    }
  }
  addBox(pnW2Crimson, 5.4, 0.22, 6.4, stgX, mandapaTopY + 3.75, stgZ); // canopy roof connecting all 4 pavilion columns
  addBox(pnW2Crimson, 0.16, 2.4, 4.8, stgX + 2.35, mandapaTopY + 1.85, stgZ); // brocade backdrop banner
  addBox(pnW2Gold, 0.18, 0.24, 4.8, stgX + 2.35, mandapaTopY + 3.15, stgZ);
  addBox(pnW2Sandstone, 1.4, 0.42, 2.4, stgX - 1.2, mandapaTopY + 0.72, stgZ + 3.8); // musician bench
  addCyl(pnW2Crimson, 0.24, 0.24, 0.72, 6, stgX - 1.2, mandapaTopY + 1.15, stgZ + 3.4, 0, Math.PI * 0.5, 0); // Ghinăng drum

  // [302] Ornate Bronze & Ceramic Incense-Offering Stands (Bàn Cắm Nhang) flanking Mandapa & Main Kalan forecourt
  for (const [ix, iy, iz] of [[-2.6, 0.62, -6.2], [2.6, 0.62, -6.2], [-2.2, mandapaTopY + 0.3, mandapaZ - 3.6], [2.2, mandapaTopY + 0.3, mandapaZ - 3.6]]) {
    addBox(pnW2Sandstone, 1.25, 0.85, 0.65, ix, iy + 0.42, iz);
    addCyl(pnW2Bronze, 0.26, 0.20, 0.28, 6, ix, iy + 0.98, iz);
    addCyl(pnW2Crimson, 0.08, 0.06, 0.34, 5, ix, iy + 1.26, iz);
  }
  // [303] Main Kalan upper-story corner flame-finial sandstone sculptures (2nd & 3rd tiers)
  for (const [ty, tr] of [[14.55, 3.15], [18.4, 2.25]] as const) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pnW2Sandstone.push(new THREE.ConeGeometry(0.24, 0.68, 4).translate(sx * tr, ty, 1.5 + sz * tr));
      }
    }
  }
  // [304] Sandstone Kala monster-mask relief plaques above West/South & East tower false-door arches
  addBox(pnW2Sandstone, 1.35, 0.65, 0.22, -11.2, 5.2, -4.85);
  addBox(pnW2Sandstone, 1.15, 0.55, 0.20, 10.8, 4.15, -2.92);
  // [306] Sacred frangipani prayer-ribbon altar & miniature stone shrine on upper sanctuary flank
  addBox(pnW2Sandstone, 1.4, 1.25, 0.95, 14.5, 1.22, -6.8);
  addBox(pnW2Crimson, 0.14, 1.45, 0.85, 14.5, 2.25, -6.8);
  // [307] Po Nagar Archaeological Exhibition Pavilion tucked along NW lower terrace
  const exX = -15.5;
  const exZ = mandapaZ - 4.0;
  const exY = relY(exX, exZ);
  addBox(pnW2Granite, 6.4, 0.55, 4.6, exX, exY + 0.28, exZ);
  addBox(pnW2Brick, 5.8, 2.8, 4.0, exX, exY + 1.9, exZ);
  const exRoof = createHippedRoofGeometry(6.8, 5.0, 4.2, 0.6, 1.35);
  exRoof.translate(exX, exY + 3.3, exZ);
  pnW2Crimson.push(exRoof);
  // [308] Weathered sandstone Yoni & Cham lintel lapidary display pedestals along stele gallery
  for (let lp = 0; lp < 3; lp++) {
    addBox(pnW2Sandstone, 0.85, 0.72, 0.85, -5.2 - lp * 1.4, mandapaTopY + 0.62, mandapaZ - 5.2);
    addCyl(pnW2Sandstone, 0.22, 0.26, 0.45, 6, -5.2 - lp * 1.4, mandapaTopY + 1.18, mandapaZ - 5.2);
  }
  // [309] Pilgrim incense & lotus-offering vendor kiosks flanking lower Cù Lao Hill entrance gate (deep retaining plinth for hill slope)
  for (const sx of [-6.4, 6.4]) {
    const ky = relY(sx, -44.8);
    addBox(pnW2Brick, 2.6, 3.0, 1.6, sx, ky - 0.62, -44.8);
    addBox(pnW2Crimson, 3.0, 0.16, 2.0, sx, ky + 2.35, -44.8);
    addCyl(pnW2Bronze, 0.14, 0.14, 2.3, 5, sx - 1.1, ky + 1.15, -44.8);
    addCyl(pnW2Bronze, 0.14, 0.14, 2.3, 5, sx + 1.1, ky + 1.15, -44.8);
  }
  // [310] Carved sandstone Naga handrail terminations at foot of lower & upper pilgrim stairways
  for (const sx of [-3.4, 3.4]) {
    addBox(pnW2Sandstone, 0.85, 1.15, 0.95, sx, startY1 + 0.58, startZ1 - 0.6);
    addBox(pnW2Sandstone, 0.75, 1.05, 0.85, sx, mandapaTopY + 0.52, startZ2 - 0.4);
  }
  // [311] Mandapa brick-terrace rainwater drainage gargoyle spouts projecting from podium
  for (const sx of [-11.6, 11.6]) {
    addBox(pnW2Sandstone, 1.1, 0.24, 0.28, sx, mandapaTopY - 0.25, mandapaZ - 4.0);
    addBox(pnW2Sandstone, 1.1, 0.24, 0.28, sx, mandapaTopY - 0.25, mandapaZ + 4.0);
  }
  // [312] Ceremonial golden parasol (lọng vàng) stands flanking Goddess Po Nagar vestibule doorway
  for (const sx of [-1.75, 1.75]) {
    addCyl(pnW2Gold, 0.04, 0.05, 2.4, 5, sx, 1.95, -5.35);
    pnW2Gold.push(new THREE.ConeGeometry(0.58, 0.36, 6).translate(sx, 3.25, -5.35));
  }
  // [313] Upper sanctuary brick altar tables in front of South (15m) & SE (11.5m) towers
  addBox(pnW2Brick, 1.9, 0.85, 0.95, -11.2, 1.02, -6.8);
  addBox(pnW2Brick, 1.6, 0.82, 0.85, 10.8, 1.00, -4.9);
  addCyl(pnW2Gold, 0.26, 0.18, 0.14, 6, -11.2, 1.52, -6.8);
  addCyl(pnW2Gold, 0.24, 0.16, 0.14, 6, 10.8, 1.48, -4.9);
  // [314] Cái River wooden boat-landing jetty extending from foot of Cù Lao Hill
  const jetY = relY(0, -49.5);
  addBox(pnW2Granite, 3.2, 0.26, 6.5, 0, jetY + 0.25, -50.2);
  // [315][316] Traditional Cham brocade hanging display rack & Bàu Trúc pottery amphorae beside craft pavilion
  addBox(pnW2Crimson, 2.2, 1.45, 0.10, -9.0, mandapaTopY + 1.45, mandapaZ + 1.5);
  addBox(pnW2Gold, 2.3, 0.10, 0.14, -9.0, mandapaTopY + 2.22, mandapaZ + 1.5);
  for (let pt = 0; pt < 3; pt++) {
    addCyl(pnW2Brick, 0.18, 0.24, 0.52, 6, -10.8, mandapaTopY + 0.52, mandapaZ - 0.8 + pt * 0.8);
  }
  // [317] Granite directional heritage signpost & bilingual history lectern at top of lower stairway
  addBox(pnW2Granite, 1.1, 1.15, 0.38, 4.2, mandapaTopY + 0.58, mandapaZ - 8.2);
  addBox(pnW2Gold, 0.92, 0.62, 0.06, 4.2, mandapaTopY + 1.22, mandapaZ - 8.2, 0, -0.42, 0);
  // [318] Low mossy brick retaining garden walls enclosing frangipani beds (botanical bougainvillea emitted via poLeafParts above!)
  for (const sx of [-13.5, 13.5]) {
    addBox(pnW2Brick, 0.45, 0.65, 10.5, sx, mandapaTopY + 0.32, mandapaZ - 1.0);
  }
  // [319] Bronze temple gong (chiêng đồng) suspended in grounded 2-post frame beside Mandapa altar
  addCyl(pnW2Bronze, 0.52, 0.52, 0.10, 6, 3.6, mandapaTopY + 1.45, mandapaZ, 0, Math.PI * 0.5, 0);
  addBox(pnW2Sandstone, 1.45, 0.12, 0.12, 3.6, mandapaTopY + 2.15, mandapaZ);
  addBox(pnW2Sandstone, 0.12, 2.0, 0.12, 3.6 - 0.66, mandapaTopY + 1.15, mandapaZ);
  addBox(pnW2Sandstone, 0.12, 2.0, 0.12, 3.6 + 0.66, mandapaTopY + 1.15, mandapaZ);
  // [320] Carved stone oil-lamp pillars flanking upper stairway landing into 4-tower sanctuary
  for (const sx of [-3.6, 3.6]) {
    addCyl(pnW2Sandstone, 0.22, 0.28, 1.65, 6, sx, 1.42, -11.4);
    addCyl(pnW2Bronze, 0.28, 0.18, 0.24, 6, sx, 2.35, -11.4);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (669–694) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW3Brick: THREE.BufferGeometry[] = [];
  const pnW3Granite: THREE.BufferGeometry[] = [];
  const pnW3Sandstone: THREE.BufferGeometry[] = [];
  const pnW3Gold: THREE.BufferGeometry[] = [];
  const pnW3Crimson: THREE.BufferGeometry[] = [];
  const pnW3Bronze: THREE.BufferGeometry[] = [];
  const pnW3Flora: THREE.BufferGeometry[] = [];

  // [669][670][673] Po Nagar Cham Sculpture Museum stone retaining skirt (grounding sloped NW terrace!), colonnaded porch & artifact pedestals
  addBox(pnW3Granite, 7.0, 2.2, 5.2, exX, exY - 0.95, exZ); // deep stone retaining skirt into Cù Lao Hill slope
  for (const ox of [-2.8, 0, 2.8]) {
    addCyl(pnW3Brick, 0.14, 0.16, 2.9, 5, exX + ox, exY + 1.65, exZ + 2.65);
  }
  addBox(pnW3Sandstone, 6.2, 0.22, 1.4, exX, exY + 3.12, exZ + 2.55);
  for (let ar = -1; ar <= 1; ar++) {
    addBox(pnW3Sandstone, 0.72, 0.85, 0.72, exX + ar * 1.8, exY + 0.95, exZ + 2.65);
    addCyl(pnW3Sandstone, 0.18, 0.22, 0.55, 6, exX + ar * 1.8, exY + 1.65, exZ + 2.65);
  }
  // [673] Sloped Cù Lao Hill headland stone retaining skirts reinforcing upper & middle terrace edges
  addBox(pnW3Granite, 32.0, 2.8, 1.2, 0, -1.2, 11.2); // upper rear retaining skirt
  addBox(pnW3Granite, 26.0, 2.6, 1.2, 0, mandapaTopY - 1.4, mandapaZ - 10.6); // Mandapa front retaining skirt
  // [671][672] Upper Sanctuary & Middle Mandapa Incense Offering Pavilions (Phase 1 Fix: moved Middle pavilion to (12.2, mandapaZ + 6.5) clear of Mandapa outer columns!)
  for (const [ix, iy, iz] of [[-7.6, 0.62, -9.2], [12.2, mandapaTopY, mandapaZ + 6.5]]) {
    addBox(pnW3Granite, 4.0, 0.35, 3.2, ix, iy + 0.12, iz);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.2, 1.2]) {
        addCyl(pnW3Brick, 0.12, 0.14, 3.1, 5, ix + ox, iy + 1.65, iz + oz);
      }
    }
    const incRoof = createHippedRoofGeometry(4.6, 3.8, 1.2, 0.5, 1.15);
    incRoof.translate(ix, iy + 3.15, iz);
    pnW3Crimson.push(incRoof);
    addCyl(pnW3Bronze, 0.38, 0.32, 0.72, 6, ix, iy + 0.65, iz);
  }
  // [674][675][676] Brick pilgrimage step cheek-walls, upper stairway finials & Mandapa brick-column plinth collars
  for (const sx of [-3.6, 3.6]) {
    addBox(pnW3Brick, 0.45, 1.25, 11.5, sx, (startY1 + mandapaTopY) * 0.5 + 0.35, (startZ1 + mandapaZ - 9.0) * 0.5, 0, -0.22, 0);
    pnW3Sandstone.push(new THREE.ConeGeometry(0.28, 0.68, 4).translate(sx, 1.55, -10.8));
  }
  for (const mx of [-4.2, -1.4, 1.4, 4.2]) {
    addBox(pnW3Sandstone, 1.05, 0.28, 1.05, mx, mandapaTopY + 0.14, mandapaZ - 2.4);
    addBox(pnW3Sandstone, 1.05, 0.28, 1.05, mx, mandapaTopY + 0.14, mandapaZ + 2.4);
  }
  // [677][678][679][680][681] Main Kalan lotus frieze & Makara colonnettes, South/SE/NW tower sandstone details & flush apex finial
  addBox(pnW3Sandstone, 8.8, 0.38, 0.32, 0, 1.65, -4.65);
  for (const sx of [-1.35, 1.35]) {
    addCyl(pnW3Sandstone, 0.16, 0.18, 3.4, 6, sx, 2.35, -5.25);
  }
  addBox(pnW3Sandstone, 2.2, 0.48, 0.28, -11.2, 4.4, -4.75); // South tower false-door pediment
  pnW3Sandstone.push(new THREE.ConeGeometry(0.32, 0.85, 4).translate(10.8, 12.1, 0.8)); // SE tower flush apex finial centered on (10.8, 0.8)
  addBox(pnW3Sandstone, 2.6, 0.28, 1.2, -11.4, 0.72, 8.1); // NW tower entrance threshold slab centered on (-11.4, 10.6)
  // [682][683][684][685][686] Cham weaving loom, Bàu Trúc pottery cluster, Apsara stage lantern posts, Nandi curb & Stele pedestals
  addBox(pnW3Brick, 1.6, 1.15, 0.85, -10.2, mandapaTopY + 0.58, mandapaZ + 3.2); // backstrap loom frame
  addBox(pnW3Crimson, 1.35, 0.10, 0.65, -10.2, mandapaTopY + 1.02, mandapaZ + 3.2); // crimson warp threads
  for (const oz of [-2.6, 2.6]) {
    addCyl(pnW3Bronze, 0.06, 0.08, 2.2, 5, stgX - 2.5, mandapaTopY + 1.15, stgZ + oz);
    addCyl(pnW3Gold, 0.18, 0.14, 0.28, 6, stgX - 2.5, mandapaTopY + 2.35, stgZ + oz);
  }
  // [687][688][689][690][691][692][693][694] Lower ticket-booth brick kiosk (with retaining skirt!), Cái River viewpoint balcony + binoculars, timber jetty pilings, hand-washing basin, marigold pots & Simha lion pedestals
  const tkpX = -8.6;
  const tkpZ = -41.5;
  const tkpY = relY(tkpX, tkpZ);
  addBox(pnW3Granite, 4.2, 2.0, 3.4, tkpX, tkpY - 0.85, tkpZ); // retaining skirt
  addBox(pnW3Brick, 3.6, 2.6, 2.8, tkpX, tkpY + 1.3, tkpZ);
  const tkpRoof = createHippedRoofGeometry(4.4, 3.6, 1.6, 0.4, 1.15);
  tkpRoof.translate(tkpX, tkpY + 2.6, tkpZ);
  pnW3Crimson.push(tkpRoof);
  // Cái River viewpoint balcony on east slope with retaining skirt & brass binoculars
  const vpX = 14.5;
  const vpZ = mandapaZ - 9.5;
  const vpY = mandapaTopY;
  addBox(pnW3Granite, 4.8, 3.2, 3.6, vpX, vpY - 1.5, vpZ);
  addBox(pnW3Sandstone, 4.8, 0.85, 0.24, vpX, vpY + 0.52, vpZ - 1.7);
  addCyl(pnW3Bronze, 0.06, 0.08, 1.25, 5, vpX, vpY + 0.72, vpZ - 1.1);
  addBox(pnW3Gold, 0.26, 0.16, 0.42, vpX, vpY + 1.40, vpZ - 1.1);
  // Cái River jetty pilings grounded to seabed
  for (const ox of [-1.3, 1.3]) {
    addCyl(pnW3Granite, 0.14, 0.16, 3.2, 5, ox, relY(0, -49.5) - 1.3, -52.8);
  }
  // Pilgrim wash-basin, marigold pots, granite benches & Simha guardian pedestals
  addCyl(pnW3Sandstone, 0.52, 0.36, 0.85, 6, 4.8, 1.05, -10.2);
  for (const sx of [-5.2, 5.2]) {
    addBox(pnW3Granite, 1.8, 0.46, 0.55, sx, 0.85, -8.5);
    addBox(pnW3Sandstone, 0.95, 1.15, 0.95, sx * 0.75, mandapaTopY + 0.58, mandapaZ - 8.8);
    addColoredCone(pnW3Flora, '#f0b822', 0.35, 0.42, 5, sx * 0.95, mandapaTopY + 0.65, mandapaZ - 4.5);
  }

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1069–1094) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW4Brick: THREE.BufferGeometry[] = [];
  const pnW4Granite: THREE.BufferGeometry[] = [];
  const pnW4Sandstone: THREE.BufferGeometry[] = [];
  const pnW4Gold: THREE.BufferGeometry[] = [];
  const pnW4Crimson: THREE.BufferGeometry[] = [];
  const pnW4Bronze: THREE.BufferGeometry[] = [];
  const pnW4Flora: THREE.BufferGeometry[] = [];

  // [1069][1070] Cái River Cham Fishing Wharf & 2 Moored Thuyền Thúng Basket Boats (-16, -50)
  const cwX = -16.0;
  const cwZ = -50.0;
  const cwY = relY(cwX, cwZ);
  addBox(pnW4Granite, 6.4, 0.28, 4.2, cwX, cwY + 0.35, cwZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW4Granite, 0.14, 0.16, 2.6, 5, cwX + ox, cwY - 0.9, cwZ - 1.8);
  }
  addCyl(pnW4Brick, 0.85, 0.58, 0.45, 7, cwX - 2.6, cwY + 0.18, cwZ - 3.6);
  addCyl(pnW4Brick, 0.85, 0.58, 0.45, 7, cwX + 2.4, cwY + 0.18, cwZ - 3.6);
  // [1071] Cham Royal Pottery Kiln Exhibit (Lò Gốm Bàu Trúc) on west slope (-24, -26) with deep stone retaining skirt
  const klX = -24.0;
  const klZ = -26.0;
  const klY = Math.max(relY(klX - 2.4, klZ - 2.4), relY(klX + 2.4, klZ + 2.4));
  addBox(pnW4Granite, 5.6, 3.2, 5.6, klX, klY - 1.5, klZ);
  addCyl(pnW4Brick, 1.4, 2.2, 2.4, 7, klX, klY + 1.2, klZ);
  addCyl(pnW4Brick, 0.35, 0.45, 1.2, 6, klX, klY + 2.8, klZ);
  // [1072] Pilgrim Rest Colonnade & Sandalwood Incense Kiosk (16, -42) with deep stone retaining skirt
  const pkX = 16.0;
  const pkZ = -42.0;
  const pkY = Math.max(relY(pkX - 2.8, pkZ - 2.0), relY(pkX + 2.8, pkZ + 2.0));
  addBox(pnW4Granite, 6.2, 3.0, 4.6, pkX, pkY - 1.4, pkZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(pnW4Brick, 0.12, 0.14, 3.0, 5, pkX + ox, pkY + 1.5, pkZ + oz);
    }
  }
  const pkR = createHippedRoofGeometry(6.8, 5.0, 3.6, 0.5, 1.35);
  pkR.translate(pkX, pkY + 2.95, pkZ);
  pnW4Crimson.push(pkR);
  // [1073–1080] Kauthara Bronze Stele Shelter (-14, -14), Upper Linga-Yoni Courtyard (12, 10), Lower Pergola & Rear Meditation Pavilion (0, 14.5)
  const ksX = -14.0;
  const ksZ = -14.0;
  const ksY = relY(ksX, ksZ);
  addBox(pnW4Granite, 3.6, 2.2, 3.6, ksX, ksY - 0.9, ksZ);
  for (const ox of [-1.4, 1.4]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(pnW4Sandstone, 0.12, 0.14, 2.8, 5, ksX + ox, ksY + 1.4, ksZ + oz);
    }
  }
  const ksR = createHippedRoofGeometry(4.2, 4.2, 0.6, 0.6, 1.15);
  ksR.translate(ksX, ksY + 2.75, ksZ);
  pnW4Crimson.push(ksR);
  addBox(pnW4Bronze, 0.95, 1.45, 0.24, ksX, ksY + 0.92, ksZ);
  // Upper Sanctuary rear meditation pavilion (0, 14.5)
  addBox(pnW4Granite, 4.8, 0.36, 3.8, 0, 0.72, 14.5);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(pnW4Brick, 0.12, 0.14, 3.0, 5, ox, 2.35, 14.5 + oz);
    }
  }
  const mpR = createHippedRoofGeometry(5.4, 4.4, 1.8, 0.5, 1.25);
  mpR.translate(0, 3.80, 14.5);
  pnW4Crimson.push(mpR);
  // Lower Bougainvillea Pergola (0, -47.5), Forecourt oil-lamp tripods, Mandapa bell frame & Ganesha shrine niche
  addBox(pnW4Brick, 6.8, 0.24, 2.2, 0, lowerGateY + 3.25, -47.5);
  for (const sx of [-3.1, 3.1]) {
    addCyl(pnW4Brick, 0.14, 0.16, 3.4, 5, sx, lowerGateY + 1.55, -47.5);
    addCyl(pnW4Bronze, 0.16, 0.22, 1.15, 5, sx * 1.8, 1.18, -8.5);
  }
  addCyl(pnW4Bronze, 0.42, 0.52, 0.85, 6, -3.6, mandapaTopY + 1.45, mandapaZ); // Mandapa east/west bronze bell
  addBox(pnW4Sandstone, 1.2, 1.65, 0.85, 17.5, 1.42, 5.5); // Ganesha shrine niche

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1469–1494) — Low-Poly, castShadow=false
  // ==========================================================================
  const pnW5Brick: THREE.BufferGeometry[] = [];
  const pnW5Granite: THREE.BufferGeometry[] = [];
  const pnW5Sandstone: THREE.BufferGeometry[] = [];
  const pnW5Gold: THREE.BufferGeometry[] = [];
  const pnW5Crimson: THREE.BufferGeometry[] = [];
  const pnW5Bronze: THREE.BufferGeometry[] = [];
  const pnW5Flora: THREE.BufferGeometry[] = [];

  // [1469][1470] Cái River Eastern Cham Coracle Landing Pier (14, -50) & 2 Thuyền Thúng Basket Boats
  const epX = 14.0;
  const epZ = -50.0;
  const epY = relY(epX, epZ);
  addBox(pnW5Granite, 6.4, 0.28, 4.2, epX, epY + 0.35, epZ);
  for (const ox of [-2.8, 2.8]) {
    addCyl(pnW5Granite, 0.14, 0.16, 2.6, 5, epX + ox, epY - 0.9, epZ - 1.8);
  }
  addCyl(pnW5Brick, 0.85, 0.58, 0.45, 7, epX - 2.4, epY + 0.18, epZ - 3.6);
  addCyl(pnW5Brick, 0.85, 0.58, 0.45, 7, epX + 2.4, epY + 0.18, epZ - 3.6);
  // [1471][1472] Cham Brocade-Weaving Terrace Pavilion (24, -26) with max(getHeight) + deep stone retaining skirt
  const wvX = 24.0;
  const wvZ = -26.0;
  const wvY = Math.max(relY(wvX - 2.8, wvZ - 2.2), relY(wvX + 2.8, wvZ + 2.2));
  addBox(pnW5Granite, 6.4, 3.4, 5.2, wvX, wvY - 1.6, wvZ);
  for (const ox of [-2.4, 0, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(pnW5Brick, 0.12, 0.14, 3.0, 5, wvX + ox, wvY + 1.45, wvZ + oz);
    }
  }
  const wvR = createHippedRoofGeometry(7.0, 5.6, 3.6, 0.5, 1.35);
  wvR.translate(wvX, wvY + 2.92, wvZ);
  pnW5Crimson.push(wvR);
  addBox(pnW5Crimson, 2.2, 0.72, 1.1, wvX, wvY + 0.36, wvZ); // brocade loom & cloth rolls
  // [1473–1494] Upper Nandi Bull Shrine (8.5, -12), Kala Lapidary Wall (-14, 10), Twin Rear Brick Incense Shrines (±6.5, 10.5), Simha Guardians & Waterfront Balustrade
  addBox(pnW5Brick, 2.2, 0.75, 2.2, 8.5, 0.95, -12.0);
  addBox(pnW5Sandstone, 1.4, 0.85, 1.6, 8.5, 1.72, -12.0); // Sacred Nandi pedestal
  addBox(pnW5Granite, 4.6, 0.42, 1.2, -14.0, 0.75, 10.0);
  addBox(pnW5Sandstone, 3.8, 1.85, 0.45, -14.0, 1.85, 10.0); // Kala & Apsara lapidary stele wall
  for (const side of [-1, 1]) {
    addBox(pnW5Brick, 2.0, 2.2, 2.0, side * 6.5, 1.65, 10.5); // Twin rear terrace brick shrines
    addCyl(pnW5Bronze, 0.28, 0.22, 0.58, 6, side * 6.5, 1.15, 9.0);
    addBox(pnW5Sandstone, 0.85, 1.25, 0.85, side * 3.8, mandapaTopY + 0.62, mandapaZ + 9.5); // Simha guardian plinths
    addBox(pnW5Sandstone, 1.2, 0.65, 0.85, side * 5.5, lowerGateY + 0.35, -43.5); // ablution troughs
    addCyl(pnW5Bronze, 0.14, 0.18, 1.1, 5, stgX + side * 3.2, relY(stgX + side * 3.2, stgZ - 2.8) + 0.55, stgZ - 2.8);
    addBox(pnW5Sandstone, 0.95, 0.85, 0.95, side * 4.8, 0.95, -4.2); // Main Kalan offering pedestals
  }
  addBox(pnW5Granite, 14.0, 0.85, 0.42, 0, lowerGateY + 0.42, -49.5); // Cái River waterfront balustrade
  for (const lx of [-12.0, -4.0, 4.0, 12.0]) {
    addCyl(pnW5Bronze, 0.08, 0.12, 2.8, 5, lx, lowerGateY + 1.35, -49.2); // waterfront pilgrim lanterns
  }
  addBox(pnW5Crimson, 6.2, 2.4, 0.24, stgX, relY(stgX, stgZ + 3.4) + 1.2, stgZ + 3.4); // Apsara stage backdrop

  group.add(
    poBrickMesh,
    makeMergedMesh('PoNagarGraniteTerracesAndSteps', graniteParts, ctx.materials.granite),
    makeMergedMesh('PoNagarSandstoneReliefs', sandstoneParts, ctx.materials.stone),
    makeMergedMesh('PoNagarGoddessBlackStone', blackStoneParts, blackStoneMat),
    makeMergedMesh('PoNagarGoldAccents', goldParts, ctx.materials.gold),
    makeMergedMesh('PoNagarCrimsonOfferings', crimsonParts, ctx.materials.crimsonLacquer),
    makeMergedMesh('PoNagarBronzeCensers', bronzeParts, ctx.materials.bronze),
    makeMergedMesh('PoNagarMortiseHoles', voidParts, ctx.materials.darkVoid, false, false),
    makeMergedMesh('PoNagarFrangipaniTrees', floraParts, poFloraMat),
    makeMergedMesh(
      'PoNagarSanctuaryLamps',
      lampCoreParts,
      ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
      false,
      false
    ),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave2Brick', pnW2Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave2Granite', pnW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave2Sandstone', pnW2Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave2Gold', pnW2Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave2Crimson', pnW2Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave2Bronze', pnW2Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave2Flora', pnW2Flora, poFloraMat, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave3Brick', pnW3Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave3Granite', pnW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave3Sandstone', pnW3Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave3Gold', pnW3Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave3Crimson', pnW3Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave3Bronze', pnW3Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave3Flora', pnW3Flora, poFloraMat, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave4Brick', pnW4Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave4Granite', pnW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave4Sandstone', pnW4Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave4Gold', pnW4Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave4Crimson', pnW4Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave4Bronze', pnW4Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave4Flora', pnW4Flora, poFloraMat, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('PoNagarWave5Brick', pnW5Brick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave5Granite', pnW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave5Sandstone', pnW5Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave5Gold', pnW5Gold, ctx.materials.gold, false, false),
    makeMergedMesh('PoNagarWave5Crimson', pnW5Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('PoNagarWave5Bronze', pnW5Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave5Flora', pnW5Flora, poFloraMat, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Cham Brick Towers & Mandapa
  // ==========================================================================
  const pnW18Sandstone: THREE.BufferGeometry[] = [];
  const pnW18Granite: THREE.BufferGeometry[] = [];
  const pnW18Brick: THREE.BufferGeometry[] = [];
  // 1. 2nd & 3rd tier sandstone corner flame-pinnacles (antefixes) on 23m Main Kalan
  for (const [tierY, halfSpan, cR, cH] of [
    [14.55, 3.15, 0.28, 0.72],
    [18.15, 2.35, 0.24, 0.62]
  ] as Array<[number, number, number, number]>) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pnW18Sandstone.push(new THREE.ConeGeometry(cR, cH, 4).translate(sx * halfSpan, tierY, 1.5 + sz * halfSpan));
      }
    }
  }
  // 2. Sandstone 1st-tier cornice bands & corner antefixes on West (15m) & East (11.5m) Cham towers
  addBox(pnW18Sandstone, 5.85, 0.22, 5.85, -11.2, 6.85, -0.5);
  addBox(pnW18Sandstone, 4.82, 0.20, 4.82, 10.8, 5.45, 0.8);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pnW18Sandstone.push(new THREE.ConeGeometry(0.24, 0.62, 4).translate(-11.2 + sx * 2.65, 7.26, -0.5 + sz * 2.65));
      pnW18Sandstone.push(new THREE.ConeGeometry(0.20, 0.52, 4).translate(10.8 + sx * 2.18, 5.80, 0.8 + sz * 2.18));
    }
  }
  // 3. East Tower Somasutra spout & NW Boat-Roof Tower stepped brick altar sill
  addBox(pnW18Sandstone, 0.30, 0.16, 0.48, 10.8 + 0.64, 1.18, -2.05);
  addBox(pnW18Brick, 2.4, 0.36, 0.75, nwX, 0.92, nwZ - 2.42);
  // 4. Mandapa central ceremonial granite aisle threshold sills & East Cham inscription stele
  for (const szOff of [-7.8, 0.0, 7.8]) {
    addBox(pnW18Granite, 3.4, 0.10, 0.85, 0, mandapaTopY + 0.32, mandapaZ + szOff);
  }
  addBox(pnW18Sandstone, 1.35, 0.32, 0.65, 5.2, mandapaTopY + 0.42, mandapaZ - 7.4);
  addBox(pnW18Sandstone, 1.05, 1.85, 0.26, 5.2, mandapaTopY + 1.48, mandapaZ - 7.4);
  group.add(
    makeMergedMesh('PoNagarWave18Sandstone', pnW18Sandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave18Granite', pnW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('PoNagarWave18Brick', pnW18Brick, poNagarBrickMat, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Lower Stone Stair Handrails & Cham Pottery Table
  // ==========================================================================
  const w23PnSandstone: THREE.BufferGeometry[] = [];
  const w23PnBrick: THREE.BufferGeometry[] = [];
  const w23PnBronze: THREE.BufferGeometry[] = [];
  const w23PnCrimson: THREE.BufferGeometry[] = [];
  // 1. Lower stone stairway molded sandstone coping handrails, carved Naga/Makara crest finials & central pilgrim assist rail
  const w23LoMidZ = (startZ1 + endZ1) * 0.5;
  const w23LoMidY = (startY1 + mandapaTopY) * 0.5;
  const w23LoLen = Math.hypot(endZ1 - startZ1, mandapaTopY - startY1);
  const w23LoPitch = Math.atan2(mandapaTopY - startY1, endZ1 - startZ1);
  for (const w23Sx of [-3.4, 3.4]) {
    // Sloped molded sandstone coping cap along top of both lower stair cheek walls
    addBox(w23PnSandstone, 0.78, 0.16, w23LoLen + 0.72, w23Sx, w23LoMidY + 1.24, w23LoMidZ, 0, -w23LoPitch, 0);
    // Stepped carved sandstone Naga crest finials crowning bottom & top newel piers
    addBox(w23PnSandstone, 0.62, 0.32, 0.72, w23Sx, startY1 + 1.30, startZ1 - 0.6);
    addBox(w23PnSandstone, 0.40, 0.36, 0.44, w23Sx, startY1 + 1.62, startZ1 - 0.65);
    addBox(w23PnSandstone, 0.76, 0.96, 0.76, w23Sx, mandapaTopY + 0.48, endZ1 + 0.15);
    addBox(w23PnSandstone, 0.56, 0.30, 0.56, w23Sx, mandapaTopY + 1.10, endZ1 + 0.15);
  }
  // Central bronze pilgrim assist handrail along lower stone steps (4 grounded stanchions + sloped rail)
  for (let w23St = 0; w23St < 4; w23St++) {
    const w23T = w23St / 3;
    const w23Sz = THREE.MathUtils.lerp(startZ1 + 0.5, endZ1 - 0.4, w23T);
    const w23Sy = THREE.MathUtils.lerp(startY1, mandapaTopY, w23T);
    addCyl(w23PnBronze, 0.035, 0.045, 0.96, 6, 0, w23Sy + 0.48, w23Sz);
  }
  addBox(w23PnBronze, 0.07, 0.07, w23LoLen - 0.6, 0, w23LoMidY + 0.96, w23LoMidZ, 0, -w23LoPitch, 0);
  // 2. Cham Bàu Trúc Pottery Display Table inside west Mandapa craft pavilion (clear of existing pots & columns!)
  const w23PtX = -9.85;
  const w23PtZ = mandapaZ - 0.45;
  addBox(w23PnSandstone, 0.62, 0.09, 1.56, w23PtX, mandapaTopY + 0.80, w23PtZ);
  addBox(w23PnCrimson, 0.54, 0.03, 1.44, w23PtX, mandapaTopY + 0.86, w23PtZ);
  for (const w23Lx of [-0.24, 0.24]) {
    for (const w23Lz of [-0.66, 0.66]) {
      addBox(w23PnSandstone, 0.09, 0.54, 0.09, w23PtX + w23Lx, mandapaTopY + 0.52, w23PtZ + w23Lz);
    }
  }
  // 4 Hand-coiled Cham unglazed terracotta vessels resting cleanly on display table top (mandapaTopY + 0.875)
  addCyl(w23PnBrick, 0.10, 0.16, 0.34, 6, w23PtX, mandapaTopY + 1.04, w23PtZ - 0.50);
  addCyl(w23PnBrick, 0.14, 0.09, 0.10, 6, w23PtX, mandapaTopY + 1.24, w23PtZ - 0.50);
  addCyl(w23PnBrick, 0.15, 0.12, 0.26, 6, w23PtX, mandapaTopY + 1.00, w23PtZ - 0.14);
  addCyl(w23PnSandstone, 0.17, 0.11, 0.16, 6, w23PtX, mandapaTopY + 0.95, w23PtZ + 0.22);
  addCyl(w23PnBrick, 0.08, 0.13, 0.38, 6, w23PtX, mandapaTopY + 1.06, w23PtZ + 0.54);
  group.add(
    makeMergedMesh('PoNagarWave23Sandstone', w23PnSandstone, ctx.materials.stone, false, true),
    makeMergedMesh('PoNagarWave23Brick', w23PnBrick, poNagarBrickMat, false, true),
    makeMergedMesh('PoNagarWave23Bronze', w23PnBronze, ctx.materials.bronze, false, true),
    makeMergedMesh('PoNagarWave23Crimson', w23PnCrimson, ctx.materials.crimsonLacquer, false, true)
  );
  tagMotifIds(group, [
    'HV-C09', 'HV-C10', 'HV-F01', 'HV-F03', 'HV-F04', 'HV-F06', 'HV-F08',
    'HV-F09', 'HV-F10', 'HV-F11', 'HV-NEW-MN-05', 'HV-NEW-MN-06', 'HV-NEW-MN-07', 'HV-NEW-MN-08'
  ]);

  ctx.scene.add(group);
  // Add missing exclusion circle for Mandapa & lower stairs at (250, 255)!
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 34.0 }, { x: 250, z: 255, r: 24.0 });
}
