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
// 1. Chợ Bến Thành — TP. Hồ Chí Minh (-108, 190), facing north -Z
//    Expanded 98m × 66m cruciform open-portal market hall, 28.5m clock tower,
//    Biên Hòa ceramic reliefs, 24 bustling merchant stalls & heritage streetlamps
// ============================================================================
function buildIndependencePalace(ctx: VietnamBuilderContext): void {
  buildIndependencePalaceComplex(ctx);
}


export function buildNotreDameSaigon(ctx: VietnamBuilderContext): void {
  buildNotreDameSaigonComplex(ctx);
}


export // 4. Địa đạo Củ Chi & Đền Tưởng Niệm Bến Dược — TP. Hồ Chí Minh (-255, 270)
//    Authentic 0.55m trapdoors, 40m zigzag trench, cut-away command bunker,
//    wrecked M41 tank, Hoàng Cầm GPU smoke + cassava pot, 9-story 39m Bến Dược
//    octagonal tower with 4-sided stairs (Bug B16 fixed), Tam Quan & Memorial Hall
// ============================================================================
function buildCuChiTunnels(ctx: VietnamBuilderContext): void {
  const cx = -255;
  const cz = 270;
  const yCenter = ctx.getHeight(cx, cz);

  const group = new THREE.Group();
  group.name = 'CuChiTunnelsComplex';
  group.position.set(cx, yCenter, cz);

  const roofParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const creamParts: THREE.BufferGeometry[] = [];
  const ochrePierParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const natureParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const tankArmorParts: THREE.BufferGeometry[] = [];
  const tankDarkParts: THREE.BufferGeometry[] = [];

  const relY = (lx: number, lz: number) => ctx.getHeight(cx + lx, cz + lz) - yCenter;

  // 1. Authentic Flush 0.45m × 0.45m Secret Trapdoors (ref 67_ham_bi_mat_cu_chi_detail.jpg)
  // Removed tall red soil mounds; lids rest cleanly beside the flush ground openings with fixed rotateY/translate!
  const hatchCoords: Array<[number, number, number]> = [
    [-8.5, -9.0, 0.22],
    [1.5, -7.5, -0.35],
    [-3.5, -13.0, 0.08]
  ];
  const leafRand = mulberry32(67551);
  for (const [hx, hz, yaw] of hatchCoords) {
    const hy = relY(hx, hz);

    // FIX CC-04: Organic dry-leaf camouflage discs & fully flush sunken wooden collar (NO bright raised wood border — ref 67!)
    for (let lf = 0; lf < 14; lf++) {
      const la = leafRand() * Math.PI * 2;
      const lr = 0.24 + leafRand() * 0.82;
      const leafDisc = new THREE.CircleGeometry(0.11 + leafRand() * 0.08, 5);
      leafDisc.rotateX(-Math.PI * 0.5);
      leafDisc.rotateY(leafRand() * Math.PI);
      leafDisc.translate(hx + Math.cos(la) * lr, hy + 0.016 + (lf % 3) * 0.004, hz + Math.sin(la) * lr);
      natureParts.push(colorizeGeometry(leafDisc, lf % 2 === 0 ? '#5e4c28' : '#785e32'));
    }

    // Fully flush 0.45m × 0.45m timber collar sunken level with forest soil + dark drop shaft
    addBox(woodParts, 0.50, 0.06, 0.50, hx, hy - 0.015, hz, yaw);
    addBox(voidParts, 0.45, 0.52, 0.45, hx, hy - 0.22, hz, yaw);

    // Leaf-covered removable trapdoor lid resting flat/slightly tilted right beside the hole (fixed transform order!)
    const sideOff = 0.52;
    const lx = hx + Math.cos(yaw) * sideOff;
    const lz = hz - Math.sin(yaw) * sideOff;
    const lid = new THREE.BoxGeometry(0.47, 0.055, 0.47);
    lid.rotateX(0.08);
    lid.rotateY(yaw + 0.24);
    lid.translate(lx, hy + 0.05, lz);
    woodParts.push(lid);

    const leafCover = new THREE.BoxGeometry(0.49, 0.04, 0.49);
    leafCover.rotateX(0.08);
    leafCover.rotateY(yaw + 0.24);
    leafCover.translate(lx, hy + 0.095, lz);
    natureParts.push(colorizeGeometry(leafCover, '#6c5a30'));
  }

  // 1b. Iconic Varnished Wooden Củ Chi Welcome Board at Forest Entry (freestanding, NO fake roof cap — ref 31_dia_dao_cu_chi.jpg)
  const wbx = -3.0;
  const wbz = -22.2;
  const wby = relY(wbx, wbz);
  for (const sx of [-2.25, 2.25]) {
    addCyl(woodParts, 0.11, 0.13, 3.0, 7, wbx + sx, wby + 1.45, wbz);
  }
  const welcomeSign = createSignagePlaqueMesh(
    {
      text: 'Kính chào quý khách!',
      subText: 'WELCOME TO THE CU CHI TUNNELS!',
      style: 'cu_chi_welcome',
      width: 4.8,
      height: 1.72,
      depth: 0.18,
      motifSeed: 3101
    },
    ctx
  );
  welcomeSign.name = 'CuChiWelcomeBoard';
  // [091][092][098] Packed-laterite jungle footpaths, directional trail signposts & rest benches beside Welcome Board
  for (const [fx, fz, fw, fl, fyaw] of [
    [-3.0, -14.5, 1.8, 15.0, 0.0],
    [-11.0, -9.5, 1.6, 15.0, 1.15],
    [-16.5, 3.0, 1.6, 16.0, 0.35],
    [6.5, -13.5, 2.2, 22.0, 1.55]
  ]) {
    addColoredBox(natureParts, '#8f5232', fw, 0.06, fl, fx, relY(fx, fz) + 0.03, fz, fyaw);
  }
  for (const [sxP, szP] of [[-12.5, -12.0], [-4.5, 2.0], [5.5, -15.5]]) {
    const syP = relY(sxP, szP);
    addCyl(woodParts, 0.06, 0.07, 1.85, 6, sxP, syP + 0.92, szP);
    addBox(woodParts, 0.95, 0.24, 0.08, sxP + 0.25, syP + 1.65, szP, 0.25);
  }
  addBox(woodParts, 2.2, 0.42, 0.48, wbx + 4.2, wby + 0.22, wbz + 1.2);
  // [081][082] B-52 Bomb Craters (*Hố Bom*) & Cut-Away 3-Level Underground Tunnel Cross-Section Diorama
  for (const [crX, crZ, crR] of [[-26.0, 2.0, 3.2], [-14.0, 18.0, 2.8]]) {
    const crY = relY(crX, crZ);
    const rim = new THREE.TorusGeometry(crR, 0.48, 5, 8);
    rim.rotateX(Math.PI * 0.5);
    rim.translate(crX, crY + 0.12, crZ);
    natureParts.push(colorizeGeometry(rim, '#7c4528'));
    addColoredCylinder(natureParts, '#3a6658', crR * 0.85, crR * 0.85, 0.08, 8, crX, crY + 0.04, crZ);
  }
  const dioX = -3.5;
  const dioZ = -3.0;
  const dioY = relY(dioX, dioZ);
  addColoredBox(natureParts, '#7a4226', 4.6, 2.8, 1.4, dioX, dioY + 1.4, dioZ);
  for (let lv = 0; lv < 3; lv++) {
    addBox(voidParts, 3.6, 0.55, 0.85, dioX, dioY + 0.45 + lv * 0.85, dioZ - 0.35);
    addBox(woodParts, 3.8, 0.12, 1.0, dioX, dioY + 0.18 + lv * 0.85, dioZ - 0.3);
  }
  addCyl(woodParts, 0.08, 0.08, 3.2, 6, dioX + 1.6, dioY + 1.6, dioZ);

  // 2. Sculpted Organic Clay Termite-Mound Concealed Air Vents
  const ventCoords: Array<[number, number, number]> = [
    [-14.5, 1.5, 2.25],
    [4.5, -13.5, 2.05],
    [-4.5, 10.5, 2.3],
    [-20.0, -14.5, 2.15]
  ];
  for (let i = 0; i < ventCoords.length; i++) {
    const [vx, vz, vh] = ventCoords[i];
    const vy = relY(vx, vz);
    const baseMound = createSculptedRockGeometry(510 + i * 29, 0.95, vh * 0.42, 0.92, 2);
    baseMound.translate(vx, vy + vh * 0.32, vz);
    natureParts.push(colorizeGeometry(baseMound, '#a65d38'));
    const spireMound = createSculptedRockGeometry(610 + i * 23, 0.54, vh * 0.44, 0.50, 2);
    spireMound.translate(vx + 0.12, vy + vh * 0.72, vz - 0.08);
    natureParts.push(colorizeGeometry(spireMound, '#94502f'));
    const sideSpire = createSculptedRockGeometry(710 + i * 19, 0.44, vh * 0.30, 0.42, 1);
    sideSpire.translate(vx + 0.55, vy + vh * 0.26, vz + 0.38);
    natureParts.push(colorizeGeometry(sideSpire, '#884728'));
    addBox(voidParts, 0.22, 0.26, 0.28, vx - 0.52, vy + 0.32, vz - 0.42, 0.5);
  }

  // 3. 40m Sunken Zigzag Earthen Communication Trench (spanning west jungle sector)
  const trenchPts: Array<[number, number]> = [
    [-31.0, -17.0],
    [-23.5, -12.5],
    [-16.0, -17.5],
    [-8.0, -13.0],
    [-1.0, -17.5],
    [5.5, -13.5]
  ];
  for (let i = 0; i < trenchPts.length - 1; i++) {
    const [x0, z0] = trenchPts[i];
    const [x1, z1] = trenchPts[i + 1];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const my = relY(mx, mz);
    const segLen = Math.hypot(x1 - x0, z1 - z0) + 0.45;
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    // Dark recessed laterite trench channel floor + duckboards
    addColoredBox(natureParts, '#593320', 1.35, 0.14, segLen, mx, my + 0.04, mz, yaw);
    // Raised flanking earthen laterite parapet berms & timber revetment logs
    for (const side of [-1, 1]) {
      const ox = Math.cos(yaw) * side * 1.15;
      const oz = -Math.sin(yaw) * side * 1.15;
      addColoredBox(natureParts, '#9c5634', 1.05, 0.78, segLen, mx + ox, my + 0.36, mz + oz, yaw);
      addBox(woodParts, 0.14, 0.65, segLen * 0.96, mx + ox * 0.62, my + 0.32, mz + oz * 0.62, yaw);
    }
  }

  // [087][097] Overhead bamboo camouflage netting & sandbagged trench corner nest
  for (let i = 0; i < trenchPts.length - 1; i += 2) {
    const [x0, z0] = trenchPts[i];
    const [x1, z1] = trenchPts[i + 1];
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const my = relY(mx, mz);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    addColoredBox(natureParts, '#4b722c', 2.4, 0.08, 3.2, mx, my + 0.85, mz, yaw);
  }
  addColoredBox(natureParts, '#bda878', 1.8, 0.55, 1.8, -23.5, relY(-23.5, -12.5) + 0.42, -12.5);

  // 4. Cut-Away Walk-In Underground Command Bunker at (-18.5, -5.0) with Timber/Sandbag Roof
  const bkx = -18.5;
  const bkz = -5.0;
  const bky = relY(bkx, bkz);
  // Excavated earth side walls (front -Z left cut-away open so visitors can see inside!)
  addColoredBox(natureParts, '#7a4226', 6.8, 0.24, 5.4, bkx, bky + 0.08, bkz); // packed-earth floor
  addColoredBox(natureParts, '#8f4f2f', 6.8, 2.3, 0.75, bkx, bky + 1.15, bkz + 2.45); // rear wall
  for (const sx of [-1, 1]) {
    addColoredBox(natureParts, '#8f4f2f', 0.75, 2.3, 5.2, bkx + sx * 3.15, bky + 1.15, bkz);
    for (let p = -2; p <= 2; p++) {
      addCyl(woodParts, 0.12, 0.14, 2.35, 7, bkx + sx * 2.65, bky + 1.18, bkz + p * 1.05);
    }
  }
  // Heavy log timber roof beams + stacked burlap sandbags + camouflaged earth mound atop bunker
  for (let lg = -3; lg <= 3; lg++) {
    addCyl(woodParts, 0.16, 0.16, 5.8, 7, bkx + lg * 0.95, bky + 2.42, bkz, 0, Math.PI * 0.5, 0);
  }
  for (let row = 0; row < 2; row++) {
    for (let sb = -3; sb <= 3; sb++) {
      addColoredBox(natureParts, '#bda878', 0.84, 0.28, 0.52, bkx + sb * 0.88, bky + 2.68 + row * 0.26, bkz - 2.35);
    }
  }
  const bunkerMound = createSculptedRockGeometry(412, 3.8, 0.72, 2.9, 2);
  bunkerMound.translate(bkx, bky + 2.92, bkz + 0.25);
  natureParts.push(colorizeGeometry(bunkerMound, '#4e752c'));
  // Command map table, field benches & campaign map inside cut-away bunker
  addBox(woodParts, 2.6, 0.14, 1.4, bkx, bky + 0.92, bkz + 0.2);
  addColoredBox(natureParts, '#e5d8b2', 1.85, 0.04, 1.05, bkx, bky + 1.01, bkz + 0.2);
  addBox(woodParts, 2.4, 0.45, 0.42, bkx, bky + 0.34, bkz + 1.25);

  // [086] Wrecked M41 Walker Bulldog Tank with road-wheels & muzzle brake at (-23.0, +11.5)
  const tkx = -23.0;
  const tkz = 11.5;
  const tky = relY(tkx, tkz);
  const { armorParts: m41Armor, darkParts: m41Dark } = createAngularTankParts(tkx, tky - 0.12, tkz, 0.72, 0.92, 0.12);
  tankArmorParts.push(...m41Armor);
  tankDarkParts.push(...m41Dark);
  for (let rw = -2; rw <= 2; rw++) {
    for (const side of [-1.05, 1.05]) {
      addCyl(tankDarkParts, 0.28, 0.28, 0.22, 8, tkx + side, tky + 0.28, tkz + rw * 0.72, 0, 0, Math.PI * 0.5);
    }
  }

  // [083][085] Guerrilla Weapon-Making Workshop & Additional Booby-Trap Exhibits at (-7.5, +15.0)
  const wmx = -15.5;
  const wmz = 15.5;
  const wmy = relY(wmx, wmz);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(woodParts, 0.09, 0.11, 2.8, 6, wmx + ox, wmy + 1.4, wmz + oz);
    }
  }
  const wmRoof = createHippedRoofGeometry(4.4, 3.8, 0.2, 2.8, 1.45);
  wmRoof.translate(wmx, wmy + 2.8, wmz);
  natureParts.push(colorizeGeometry(wmRoof, '#b88c4a'));
  addBox(tankDarkParts, 0.65, 0.55, 0.35, wmx - 0.4, wmy + 0.45, wmz);
  addBox(woodParts, 1.2, 0.14, 0.8, wmx + 0.6, wmy + 0.75, wmz);
  // 2 additional booby-trap frames (hầm chông xoay & chông cầu)
  addBox(woodParts, 1.4, 0.18, 1.4, -3.5, relY(-3.5, 15.0) + 0.12, 15.0);
  addColoredSphere(natureParts, '#8f6b3e', 0.32, 6, 5, -3.5, relY(-3.5, 15.0) + 0.45, 15.0);

  // 6. Booby-Trap Exhibit Shelter at (-7.5, +15.0)
  const btx = -7.5;
  const btz = 15.0;
  const bty = relY(btx, btz);
  for (const px of [-2.0, 2.0]) {
    for (const pz of [-1.6, 1.6]) {
      addCyl(woodParts, 0.10, 0.12, 3.2, 7, btx + px, bty + 1.4, btz + pz);
    }
  }
  const btRoof = createHippedRoofGeometry(5.2, 4.4, 0.2, 3.6, 1.65);
  btRoof.translate(btx, bty + 2.95, btz);
  natureParts.push(colorizeGeometry(btRoof, '#b88c4a'));
  // Display trap pit frame with bamboo spikes
  addBox(woodParts, 2.4, 0.22, 1.8, btx, bty + 0.15, btz);
  addBox(voidParts, 1.9, 0.35, 1.3, btx, bty + 0.10, btz);
  for (let sp = -3; sp <= 3; sp++) {
    addColoredCone(natureParts, '#cbb16a', 0.05, 0.55, 5, btx + sp * 0.24, bty + 0.32, btz - 0.25);
    addColoredCone(natureParts, '#cbb16a', 0.05, 0.55, 5, btx + sp * 0.24, bty + 0.32, btz + 0.25);
  }

  // 7. Timber Thatched Hoàng Cầm Field Hearth Pavilion + Steaming Cassava Pot + GPU Ground-Hugging Smoke!
  const sx = -10.5;
  const sz = 4.5;
  const sy = relY(sx, sz);
  for (const px of [-2.6, 0, 2.6]) {
    for (const pz of [-2.1, 2.1]) {
      const post = new THREE.CylinderGeometry(0.13, 0.16, 4.4, 8);
      post.translate(sx + px, sy + 1.1, sz + pz);
      woodParts.push(post);
    }
  }
  // Timber field table with steamed golden cassava (*khoai mì*) platter, sesame-salt bowl & green-tea kettle
  addBox(woodParts, 2.8, 0.14, 1.4, sx - 0.8, sy + 0.88, sz);
  addBox(woodParts, 0.14, 0.88, 1.1, sx - 1.9, sy + 0.44, sz);
  addBox(woodParts, 0.14, 0.88, 1.1, sx + 0.3, sy + 0.44, sz);
  addColoredCylinder(natureParts, '#c49d56', 0.46, 0.42, 0.08, 10, sx - 0.9, sy + 0.98, sz);
  for (let cv = -1; cv <= 1; cv++) {
    addColoredCylinder(natureParts, '#f0d878', 0.08, 0.09, 0.34, 7, sx - 0.9 + cv * 0.16, sy + 1.07, sz, 0.4, 0, Math.PI * 0.5);
  }
  addColoredCylinder(natureParts, '#3a6e4c', 0.14, 0.18, 0.26, 8, sx - 0.1, sy + 1.06, sz - 0.2);

  // Earthen Hoàng Cầm smoke-diffusing stove hearth + steaming cassava pot + underground flue vent pipes
  const stove = new THREE.BoxGeometry(1.45, 0.88, 1.45);
  stove.translate(sx + 1.6, sy + 0.36, sz + 0.4);
  natureParts.push(colorizeGeometry(stove, '#8f5233'));
  // Steaming iron cassava pot resting atop stove
  addColoredCylinder(natureParts, '#3a3d42', 0.38, 0.34, 0.42, 8, sx + 1.6, sy + 0.98, sz + 0.4);
  addColoredCylinder(natureParts, '#c2c7cc', 0.34, 0.36, 0.08, 8, sx + 1.6, sy + 1.22, sz + 0.4);
  // [084] Horizontal Hoàng Cầm smoke-dispersing earthen flues + clay water jar (*lu nước*) & firewood stack
  addColoredCylinder(natureParts, '#7a6345', 0.11, 0.11, 3.2, 7, sx + 3.4, sy + 0.16, sz + 0.4, 0, 0, Math.PI * 0.5);
  addColoredCylinder(natureParts, '#7a6345', 0.11, 0.11, 2.6, 7, sx + 2.8, sy + 0.16, sz - 0.9, 0.55, 0, Math.PI * 0.5);
  addColoredCylinder(natureParts, '#9a5232', 0.34, 0.24, 0.65, 8, sx + 1.8, sy + 0.34, sz - 1.3);
  addBox(woodParts, 0.85, 0.36, 0.55, sx + 0.4, sy + 0.20, sz + 1.4);

  const thatchRoof = createHippedRoofGeometry(6.8, 5.8, 0.2, 5.0, 2.2);
  thatchRoof.translate(sx, sy + 3.15, sz);
  natureParts.push(colorizeGeometry(thatchRoof, '#b88c4a'));

  // 8. Authentic Non-Tapering SQUARE 9-Story Bến Dược Commemorative Tower (~39.2m tall — ref 97_den_ben_duoc_cu_chi.jpg)
  //    2-story square cream base pavilion + 4 continuous massive ochre-brown corner piers running straight up all 9 floors
  //    + 7 projecting chamfered white concrete balconies with red terracotta skirts & green glazed trim
  //    + 2-tier square top roof with pale-blue lotus mosaic gables + pair of monumental dragon-coiled gate pillars!
  const bx = 18.0;
  const bz = 10.0;
  const by = relY(bx, bz);

  // FIX CC-05: Monumental 28m × 28m Two-Tone Alternating Light/Dark Grey Granite Checkerboard Plaza surrounding Bến Dược Tower (ref 97!)
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      const isDark = (gx + gz) % 2 === 0;
      addColoredBox(
        natureParts,
        isDark ? '#70757a' : '#b8bcb9',
        3.94,
        0.16,
        3.94,
        bx + gx * 4.0,
        by + 0.04,
        bz + gz * 4.0
      );
    }
  }
  // Two-tier square granite plinth (grounded deep into soil up to +1.8m)
  addBox(graniteParts, 16.4, 2.2, 16.4, bx, by + 0.1, bz);
  addBox(graniteParts, 13.8, 0.85, 13.8, bx, by + 1.42, bz);

  // 4-Sided Granite Approach Stairs (N/S/E/W) climbing onto the 1.8m memorial plinth
  for (let dir = 0; dir < 4; dir++) {
    const a = (dir / 4) * Math.PI * 2;
    for (let st = 0; st < 6; st++) {
      const dist = 10.6 - st * 0.58;
      const stepH = 0.30 * (st + 1);
      const sxp = bx + Math.sin(a) * dist;
      const szp = bz + Math.cos(a) * dist;
      addBox(graniteParts, 3.8, stepH, 0.68, sxp, by + stepH * 0.5, szp, a);
    }
    for (const side of [-2.05, 2.05]) {
      const chDist = 9.15;
      const chX = bx + Math.sin(a) * chDist + Math.cos(a) * side;
      const chZ = bz + Math.cos(a) * chDist - Math.sin(a) * side;
      addBox(graniteParts, 0.34, 1.35, 3.8, chX, by + 0.92, chZ, a, 0.28, 0);
    }
  }

  // FIX CC-03: Monumental Ceramic Dragon Pillars tucked TIGHT against the 2 front base pavilion corners (bx ± 5.25, bz - 5.15) with arching dragons curving inward toward the tower axis (ref 97!)
  for (const side of [-1, 1]) {
    const px = bx + side * 5.25;
    const pz = bz - 5.15;
    const py = relY(px, pz);
    addBox(graniteParts, 1.55, 1.55, 1.55, px, py + 0.78, pz);
    addCyl(ochrePierParts, 0.44, 0.50, 7.6, 8, px, py + 5.25, pz);
    addBox(creamParts, 1.25, 0.48, 1.25, px, py + 9.25, pz);
    // Helical polychrome ceramic dragon coiling up corner pillar then arching gracefully INWARD toward tower axis!
    const coilPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const ang = t * Math.PI * 3.8 + (side > 0 ? 0 : Math.PI);
      coilPts.push(new THREE.Vector3(px + Math.cos(ang) * 0.54, py + 2.0 + t * 6.4, pz + Math.sin(ang) * 0.54));
    }
    // Arching dragon body sweeping inward toward tower center (y = 9.0 -> 12.6m)
    coilPts.push(
      new THREE.Vector3(bx + side * 4.1, py + 10.6, pz - 0.35),
      new THREE.Vector3(bx + side * 2.4, py + 12.1, pz - 0.45),
      new THREE.Vector3(bx + side * 1.15, py + 11.7, pz - 0.45)
    );
    const dragonTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 18, 0.16, 6, false);
    natureParts.push(colorizeGeometry(dragonTube, '#b8482c'));
    // Dragon head crest facing central tower axis + lotus crown finial
    addColoredSphere(natureParts, '#d9a438', 0.34, 7, 5, bx + side * 0.95, py + 11.7, pz - 0.48);
    addCyl(goldParts, 0.12, 0.34, 0.75, 8, px, py + 9.85, pz);
  }

  // Floors 1–2: Square 2-Story Cream Base Pavilion (10.6m × 10.6m, y = 1.8 .. 9.0m)
  const basePavY0 = by + 1.82;
  addBox(creamParts, 10.4, 3.6, 10.4, bx, basePavY0 + 1.8, bz);
  addBox(voidParts, 3.8, 2.9, 10.65, bx, basePavY0 + 1.45, bz);
  addBox(voidParts, 10.65, 2.9, 3.8, bx, basePavY0 + 1.45, bz);
  const baseRoof1 = createVietnameseCurvedRoofGeometry(13.2, 13.2, 9.8, 9.8, 1.35, 0.32);
  baseRoof1.translate(bx, basePavY0 + 3.55, bz);
  roofParts.push(baseRoof1);
  addColoredBox(natureParts, '#1f7a5c', 13.3, 0.14, 13.3, bx, basePavY0 + 3.52, bz);

  addBox(creamParts, 9.2, 3.4, 9.2, bx, basePavY0 + 5.5, bz);
  addBox(voidParts, 3.2, 2.4, 9.45, bx, basePavY0 + 5.45, bz);
  addBox(voidParts, 9.45, 2.4, 3.2, bx, basePavY0 + 5.45, bz);
  const baseRoof2 = createVietnameseCurvedRoofGeometry(11.8, 11.8, 8.2, 8.2, 1.25, 0.28);
  baseRoof2.translate(bx, basePavY0 + 7.15, bz);
  roofParts.push(baseRoof2);
  addColoredBox(natureParts, '#1f7a5c', 11.9, 0.14, 11.9, bx, basePavY0 + 7.12, bz);

  // Floors 3–9: NON-TAPERING SQUARE Tower Shaft (7.4m × 7.4m, y = 9.0 .. 31.4m)
  const shaftY0 = basePavY0 + 7.2;
  const numBalconyFloors = 7;
  const floorH = 3.18;
  const shaftTotalH = numBalconyFloors * floorH;

  // 4 Continuous Massive Ochre-Brown Corner Piers running straight up ALL 9 floors!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        ochrePierParts,
        1.18,
        shaftTotalH + 7.4,
        1.18,
        bx + sx * 3.45,
        basePavY0 + (shaftTotalH + 7.4) * 0.5,
        bz + sz * 3.45
      );
    }
  }
  // Core white/cream plastered non-tapering square shaft inside the 4 ochre piers
  addBox(creamParts, 6.7, shaftTotalH, 6.7, bx, shaftY0 + shaftTotalH * 0.5, bz);

  // 7 Projecting Chamfered White Concrete Balconies skirted with Red Terracotta Tiles & Green Glazed Trim!
  for (let f = 0; f < numBalconyFloors; f++) {
    const fy = shaftY0 + f * floorH;
    // [088] Recessed dark doorway/window openings on all 4 faces + window lattice & eaves brackets
    addBox(voidParts, 2.6, 2.05, 6.95, bx, fy + 1.45, bz);
    addBox(voidParts, 6.95, 2.05, 2.6, bx, fy + 1.45, bz);
    addBox(goldParts, 2.2, 0.14, 7.02, bx, fy + 1.45, bz);
    addBox(goldParts, 7.02, 0.14, 2.2, bx, fy + 1.45, bz);

    // Projecting chamfered white concrete balcony slab & balustrade parapet
    const balcSlab = new THREE.CylinderGeometry(5.65, 5.65, 0.28, 8);
    balcSlab.rotateY(Math.PI / 8);
    balcSlab.translate(bx, fy + 0.14, bz);
    creamParts.push(balcSlab);

    for (const side of [-1, 1]) {
      addBox(creamParts, 7.6, 0.82, 0.22, bx, fy + 0.65, bz + side * 4.55);
      addBox(creamParts, 0.22, 0.82, 7.6, bx + side * 4.55, fy + 0.65, bz);
    }

    // Red terracotta tile skirt awning + green glazed ceramic trim band at every tier!
    const tierSkirt = createVietnameseCurvedRoofGeometry(9.8, 9.8, 7.2, 7.2, 0.92, 0.22);
    tierSkirt.translate(bx, fy + floorH - 0.55, bz);
    roofParts.push(tierSkirt);
    addColoredBox(natureParts, '#1f7a5c', 9.9, 0.12, 9.9, bx, fy + floorH - 0.58, bz);
  }

  // 2-Tier Square Top Roof Crown (y = 31.4 .. 39.2m) with Pale-Blue Lotus Mosaic Gables!
  const crownY0 = shaftY0 + shaftTotalH;
  const topRoof1 = createVietnameseCurvedRoofGeometry(11.4, 11.4, 7.0, 7.0, 2.35, 0.44);
  topRoof1.translate(bx, crownY0 - 0.15, bz);
  roofParts.push(topRoof1);
  addColoredBox(natureParts, '#1f7a5c', 11.5, 0.16, 11.5, bx, crownY0 - 0.18, bz);

  // Upper Lantern Pavilion & 4 Pale-Blue Lotus Mosaic Triangular Gables
  addBox(creamParts, 6.2, 2.15, 6.2, bx, crownY0 + 2.95, bz);
  for (let face = 0; face < 4; face++) {
    const rot = (face / 4) * Math.PI * 2;
    const gTri = new THREE.CylinderGeometry(0.05, 2.35, 1.95, 3);
    gTri.scale(1.0, 1.0, 0.14);
    gTri.translate(0, crownY0 + 3.05, 3.22);
    gTri.rotateY(rot);
    gTri.translate(bx, 0, bz);
    natureParts.push(colorizeGeometry(gTri, '#72b6de'));
    // Pink sculpted lotus bloom medallion centered inside each pale-blue mosaic gable
    const lBloom = new THREE.SphereGeometry(0.46, 8, 6);
    lBloom.scale(1.0, 0.85, 0.35);
    lBloom.translate(0, crownY0 + 2.85, 3.36);
    lBloom.rotateY(rot);
    lBloom.translate(bx, 0, bz);
    natureParts.push(colorizeGeometry(lBloom, '#e87ca0'));
  }

  const topRoof2 = createVietnameseCurvedRoofGeometry(7.8, 7.8, 0.65, 0.65, 2.65, 0.42);
  topRoof2.translate(bx, crownY0 + 3.95, bz);
  roofParts.push(topRoof2);
  addColoredBox(natureParts, '#1f7a5c', 7.9, 0.14, 7.9, bx, crownY0 + 3.92, bz);

  // Gilded Lotus Finial Spire crowning the 9-story square Bến Dược tower at ~39.2m!
  const finialY = crownY0 + 6.55;
  addCyl(goldParts, 0.18, 0.42, 0.85, 8, bx, finialY + 0.42, bz);
  addCyl(goldParts, 0.04, 0.18, 2.1, 8, bx, finialY + 1.85, bz);
  const towerOrb = new THREE.SphereGeometry(0.28, 10, 8);
  towerOrb.translate(bx, finialY + 1.0, bz);
  goldParts.push(towerOrb);

  // 9. Cổng Tam Quan Bến Dược (3-Bay Memorial Entrance Gate at (18.0, -14.0))
  const tqx = 18.0;
  const tqz = -14.0;
  const tqy = relY(tqx, tqz);
  addBox(graniteParts, 15.2, 0.8, 3.6, tqx, tqy + 0.2, tqz);
  const gateCols = [-6.4, -2.4, 2.4, 6.4];
  for (const gx of gateCols) {
    const isCenter = Math.abs(gx) < 3.0;
    const h = isCenter ? 6.4 : 4.6;
    addBox(graniteParts, 0.95, 0.6, 0.95, tqx + gx, tqy + 0.75, tqz);
    addCyl(crimsonParts, 0.28, 0.34, h, 10, tqx + gx, tqy + 0.8 + h * 0.5, tqz);
  }
  // Central & flanking curved terracotta roofs on Tam Quan
  const tqCenterRoof = createVietnameseCurvedRoofGeometry(7.2, 4.2, 2.2, 0.6, 2.4, 0.45);
  tqCenterRoof.translate(tqx, tqy + 7.1, tqz);
  roofParts.push(tqCenterRoof);
  for (const side of [-1, 1]) {
    const sideRoof = createVietnameseCurvedRoofGeometry(5.0, 3.6, 1.4, 0.5, 1.8, 0.35);
    sideRoof.translate(tqx + side * 4.5, tqy + 5.3, tqz);
    roofParts.push(sideRoof);
  }
  const tqPlaque = createSignagePlaqueMesh(
    {
      text: 'ĐỀN BẾN DƯỢC',
      subText: 'CỦ CHI ĐẤT THÉP',
      style: 'royal',
      width: 4.2,
      height: 0.95,
      depth: 0.16,
      motifSeed: 1995
    },
    ctx
  );
  tqPlaque.name = 'CuChiBenDuocGatePlaque';
  tqPlaque.position.set(tqx, tqy + 6.25, tqz - 0.45);
  tqPlaque.rotation.y = Math.PI;
  group.add(tqPlaque);

  // 10. Main Bến Dược Memorial Temple Hall (*Đền Tưởng Niệm*) at (18.0, +28.5)
  const mhx = 18.0;
  const mhz = 28.5;
  const mhy = relY(mhx, mhz);
  addBox(graniteParts, 20.4, 1.6, 13.6, mhx, mhy + 0.2, mhz);
  for (let st = 0; st < 4; st++) {
    addBox(graniteParts, 6.2, 0.28 * (st + 1), 0.75, mhx, mhy + 0.14 * (st + 1), mhz - 7.8 + st * 0.68);
  }
  for (let i = -3; i <= 3; i++) {
    addCyl(crimsonParts, 0.24, 0.28, 5.2, 8, mhx + i * 2.8, mhy + 3.6, mhz - 5.2);
    addCyl(crimsonParts, 0.24, 0.28, 5.2, 8, mhx + i * 2.8, mhy + 3.6, mhz + 5.2);
  }
  addBox(crimsonParts, 16.4, 4.8, 7.6, mhx, mhy + 3.4, mhz + 1.0);
  addBox(goldParts, 4.4, 1.4, 0.35, mhx, mhy + 2.6, mhz - 2.95);
  const hallRoof1 = createVietnameseCurvedRoofGeometry(21.6, 14.4, 14.2, 7.4, 3.2, 0.58);
  hallRoof1.translate(mhx, mhy + 6.1, mhz);
  const hallRoof2 = createHueImperialHipRoofGeometry(14.8, 7.8, 8.0, 0.8, 2.8, 0.45);
  hallRoof2.translate(mhx, mhy + 9.2, mhz);
  roofParts.push(hallRoof1, hallRoof2);
  const hallFinials = createRoofFinialSetParts(mhx, mhy + 11.98, mhz, 8.0, 0, 1.05, true);
  crimsonParts.push(...hallFinials.mainParts);
  goldParts.push(...hallFinials.goldParts);

  // [093][094][095][099][100] Twin Granite Flagpoles, Trống Đồng Pedestals, Stele Pavilion & Plaza Benches
  for (const side of [-1, 1]) {
    addBox(graniteParts, 1.2, 0.65, 1.2, bx + side * 12.0, by + 0.32, bz - 12.0);
    addCyl(goldParts, 0.06, 0.09, 10.5, 6, bx + side * 12.0, by + 5.8, bz - 12.0);
    addBox(graniteParts, 2.2, 0.45, 0.55, bx + side * 10.5, by + 0.26, bz);
    addCyl(bronzeParts, 0.55, 0.55, 0.58, 10, bx + side * 11.5, by + 0.68, bz + 8.0);
  }
  // Nhà Bia Ghi Danh Liệt Sĩ (Martyrs' Stele Pavilion) west of Memorial Hall
  const stX = bx - 14.5;
  const stZ = mhz - 6.0;
  const stY = relY(stX, stZ);
  addBox(graniteParts, 4.4, 0.5, 4.4, stX, stY + 0.25, stZ);
  for (const px of [-1.6, 1.6]) {
    for (const pz of [-1.6, 1.6]) {
      addCyl(crimsonParts, 0.14, 0.16, 3.2, 7, stX + px, stY + 1.85, stZ + pz);
    }
  }
  const stRoof = createVietnameseCurvedRoofGeometry(5.6, 5.6, 0.6, 0.6, 1.75, 0.32);
  stRoof.translate(stX, stY + 3.45, stZ);
  roofParts.push(stRoof);
  addBox(voidParts, 1.2, 1.8, 0.24, stX, stY + 1.35, stZ);

  // [089] Interior Wooden Altar Table & Golden Hoành Phi inside Memorial Hall
  addBox(woodParts, 4.6, 1.15, 1.25, mhx, mhy + 1.55, mhz - 2.4);
  addBox(goldParts, 3.2, 0.68, 0.14, mhx, mhy + 4.4, mhz - 2.8);

  // [096] Tropical understory ferns & wild banana palms around Củ Chi perimeter
  for (let f = 0; f < 16; f++) {
    const fa = (f / 16) * Math.PI * 2;
    const fx = Math.cos(fa) * 28.0 - 4.0;
    const fz = Math.sin(fa) * 24.0;
    if (fx > 4.0 && fz > -20.0 && fz < 38.0) continue;
    const fy = relY(fx, fz);
    for (let fr = 0; fr < 6; fr++) {
      const ang = (fr / 6) * Math.PI * 2 + f * 0.4;
      const frond = new THREE.BoxGeometry(0.28, 0.06, 1.35);
      frond.rotateX(-0.38);
      frond.rotateY(ang);
      frond.translate(fx + Math.sin(ang) * 0.48, fy + 0.32, fz + Math.cos(ang) * 0.48);
      natureParts.push(colorizeGeometry(frond, fr % 2 === 0 ? '#356f26' : '#43822e'));
    }
  }

  // Bronze incense tripod in front of Bến Dược Memorial Hall
  const hallUrn = createBronzeIncenseTripodParts(mhx, mhy + 0.1, mhz - 10.6, 1.25);
  graniteParts.push(...hallUrn.limestoneParts);
  bronzeParts.push(...hallUrn.bronzeParts);
  goldParts.push(...hallUrn.goldParts);

  // GPU Rising Thin Ground-Hugging Hoàng Cầm Smoke Wisps + Cassava Steam + Memorial Hall Incense Smoke!
  // Note: createIncenseSmokeSystem uses world coordinates directly!
  const cuChiSmoke = createIncenseSmokeSystem(
    [
      { x: cx + sx + 4.9, y: yCenter + sy + 0.22, z: cz + sz + 0.4, scale: 0.52 },
      { x: cx + sx + 3.9, y: yCenter + sy + 0.22, z: cz + sz - 1.5, scale: 0.46 },
      { x: cx + sx + 1.6, y: yCenter + sy + 1.32, z: cz + sz + 0.4, scale: 0.34 },
      { x: cx + mhx, y: yCenter + hallUrn.smokeY, z: cz + mhz - 10.6, scale: 0.92 }
    ],
    ctx.sharedShaders?.incenseSmoke
  );
  cuChiSmoke.mesh.name = 'CuChiHoangCamAndIncenseSmoke';
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(cuChiSmoke.mesh.material as THREE.Material);
    ctx.animatedUniforms?.push(cuChiSmoke.uniforms);
  }
  ctx.scene.add(cuChiSmoke.mesh);

  // 11. Authentic Củ Chi Tropical Rainforest (*Rừng Dầu / Cây Sao*), Feathery Botanical Bamboo Grove
  //     & Forest-Floor Camouflage Ferns (ref 31_dia_dao_cu_chi.jpg & 97_den_ben_duoc_cu_chi.jpg!)
  //     Replaces flat green BoxGeometry windmill sticks with UV-mapped leafAtlas bamboo fronds & towering rainforest trees!
  const rand = mulberry32(44091);
  const ccLeafParts: THREE.BufferGeometry[] = [];
  const ccBarkParts: THREE.BufferGeometry[] = [];
  const ccUp = new THREE.Vector3(0, 1, 0);
  const ccDir = new THREE.Vector3();
  const ccQuat = new THREE.Quaternion();

  const addCcSpray = (lx: number, ly: number, lz: number, w: number, h: number, hex: string, yaw: number, pitch = 0.22) => {
    for (let c = 0; c < 3; c++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.30 + pitch);
      card.rotateY(yaw + (c * Math.PI) / 3 + (rand() - 0.5) * 0.25);
      card.rotateZ((rand() - 0.5) * 0.20);
      card.translate(lx, ly, lz);
      ccLeafParts.push(colorizeGeometry(card, hex));
    }
  };

  const addCuChiJungleTree = (lx: number, lz: number, sc: number) => {
    const ly = relY(lx, lz) - 0.45;
    const trunkH = (6.8 + rand() * 2.4) * sc;
    const baseR = 0.34 * sc;
    const topR = 0.16 * sc;
    const leanX = (rand() - 0.5) * 0.65 * sc;
    const leanZ = (rand() - 0.5) * 0.65 * sc;
    const trunk = new THREE.CylinderGeometry(topR, baseR, trunkH, 6);
    ccDir.set(leanX, trunkH, leanZ).normalize();
    ccQuat.setFromUnitVectors(ccUp, ccDir);
    trunk.applyQuaternion(ccQuat);
    trunk.translate(lx + leanX * 0.5, ly + trunkH * 0.5, lz + leanZ * 0.5);
    ccBarkParts.push(trunk);

    const crownX = lx + leanX;
    const crownY = ly + trunkH * 0.88;
    const crownZ = lz + leanZ;
    const jungleGreens = ['#1d4f24', '#2a642c', '#387734', '#4a8338'];
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + rand() * 0.55;
      const bLen = (2.6 + rand() * 1.1) * sc;
      const bRise = (1.6 + rand() * 0.7) * sc;
      const bx = Math.cos(ba) * bLen;
      const bz = Math.sin(ba) * bLen;
      const bSeg = new THREE.CylinderGeometry(topR * 0.34, topR * 0.68, Math.hypot(bx, bRise, bz), 5);
      ccDir.set(bx, bRise, bz).normalize();
      ccQuat.setFromUnitVectors(ccUp, ccDir);
      bSeg.applyQuaternion(ccQuat);
      bSeg.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
      ccBarkParts.push(bSeg);
      addCcSpray(crownX + bx, crownY + bRise + 0.3 * sc, crownZ + bz, 4.4 * sc, 2.9 * sc, jungleGreens[b % jungleGreens.length], ba);
      addCcSpray(crownX + bx * 0.55, crownY + bRise * 0.68 + 0.4 * sc, crownZ + bz * 0.55, 3.6 * sc, 2.4 * sc, jungleGreens[(b + 2) % jungleGreens.length], ba + 0.7);
    }
    addCcSpray(crownX, crownY + 2.3 * sc, crownZ, 5.2 * sc, 3.4 * sc, jungleGreens[1], rand() * Math.PI, 0.14);
    // Round 98: Add lush mid-trunk lower canopy boughs + ground-level tropical fern understory collar screening eye-level bare horizon gaps
    const midA = rand() * Math.PI * 2;
    addCcSpray(lx + Math.cos(midA) * 1.45 * sc, ly + trunkH * 0.50, lz + Math.sin(midA) * 1.45 * sc, 3.8 * sc, 2.5 * sc, jungleGreens[0], midA, 0.24);
    addCcSpray(lx - Math.cos(midA) * 1.35 * sc, ly + trunkH * 0.36, lz - Math.sin(midA) * 1.35 * sc, 3.5 * sc, 2.3 * sc, jungleGreens[2], midA + 1.4, 0.26);
    addCcSpray(lx + (rand() - 0.5) * 0.9 * sc, ly + 1.35 * sc, lz + (rand() - 0.5) * 0.9 * sc, 2.9 * sc, 1.85 * sc, jungleGreens[3], midA + 0.6, 0.14);
  };

  // Feathery bamboo culms with botanical leafAtlas bamboo frond clusters (cleanly replaces green BoxGeometry sticks!)
  for (let b = 0; b < 68; b++) {
    const ang = THREE.MathUtils.lerp(-0.18 * Math.PI, 1.18 * Math.PI, b / 67);
    const rad = 32.0 + (b % 4) * 3.0 + rand() * 2.5;
    const tx = Math.cos(ang) * rad - 4.0;
    const tz = Math.sin(ang) * rad + 4.0;
    if (tx > 4.0 && tz > -20.0 && tz < 38.0) continue;
    if (Math.hypot(tx + 32.0, tz - 6.0) < 7.5) continue;
    const ty = relY(tx, tz);
    const h = 9.0 + rand() * 4.5;
    const leanX = (rand() - 0.5) * 0.16;
    const leanZ = (rand() - 0.5) * 0.16;

    addColoredCylinder(
      natureParts,
      b % 2 === 0 ? '#5b8f38' : '#4a7b2c',
      0.07,
      0.12,
      h,
      5,
      tx,
      ty + h * 0.45,
      tz,
      0,
      leanX,
      leanZ
    );

    const tipX = tx + leanX * h * 0.55;
    const tipZ = tz + leanZ * h * 0.55;
    addCcSpray(tipX, ty + h - 0.8, tipZ, 3.2, 2.4, b % 2 === 0 ? '#3a722a' : '#4f8936', rand() * Math.PI, 0.28);
    addCcSpray(tipX, ty + h - 2.6, tipZ, 2.8, 2.1, '#2f6125', rand() * Math.PI, 0.30);
  }

  // 38 Towering Củ Chi tropical rainforest trees framing Bến Dược 9-story tower, Memorial Hall & thatched Hoàng Cầm village
  // (Keeps North camera corridor at (-9, -46) -> (+5, +8) 100% unobstructed while screening distant horizon!)
  const cuChiForestCoords: Array<[number, number, number]> = [
    // East & SE rainforest wall behind Bến Dược 9-story tower & Memorial Hall (matching ref 97!)
    [22.0, 28.0, 1.55], [30.0, 22.0, 1.68], [34.0, 12.0, 1.62], [32.0, 2.0, 1.52],
    [28.0, -8.0, 1.44], [36.0, -4.0, 1.64], [38.0, 24.0, 1.82], [24.0, 38.0, 1.75],
    [14.0, 42.0, 1.78], [4.0, 44.0, 1.84], [-6.0, 42.0, 1.82], [-16.0, 40.0, 1.78],
    // Rear South & SW dense Củ Chi jungle behind the thatched Hoàng Cầm huts & bamboo grove
    [-26.0, 38.0, 1.85], [-34.0, 32.0, 1.78], [-38.0, 22.0, 1.72], [-40.0, 12.0, 1.68],
    [-38.0, 2.0, 1.62], [-34.0, -8.0, 1.55], [-28.0, -18.0, 1.48], [-22.0, -26.0, 1.38],
    // Deeper 2nd rainforest layer sealing the southern horizon behind Bến Dược & Củ Chi
    [12.0, 52.0, 2.05], [-2.0, 54.0, 2.10], [-16.0, 52.0, 2.05], [-30.0, 48.0, 2.00],
    [-44.0, 38.0, 1.98], [-48.0, 24.0, 1.96], [-48.0, 8.0, 1.92], [38.0, 38.0, 2.02],
    [44.0, 16.0, 1.95], [42.0, -12.0, 1.78], [30.0, -22.0, 1.48], [22.0, -28.0, 1.38],
    // Mid-ground courtyard shade trees flanking Bến Dược plaza & Hoàng Cầm village (ref 97 potted/flanking greenery!)
    [18.5, -14.5, 1.15], [22.5, 6.5, 1.24], [-18.5, 18.5, 1.18], [-24.5, 24.5, 1.26],
    [10.5, 32.5, 1.28], [-12.5, 30.5, 1.25],
    // Round 98: Dense East (+X, left of POI 42) & West (-X, right of POI 42) Củ Chi rainforest perimeter understory screening distant buildings & water
    [25.5, -20.5, 1.05], [32.0, -14.5, 1.25], [37.5, -18.5, 1.42], [29.5, -29.5, 1.12],
    [39.5, -26.5, 1.38], [41.0, -5.0, 1.55], [44.5, 5.5, 1.62], [35.5, -34.0, 1.22],
    [-25.5, -22.5, 1.12], [-31.5, -15.5, 1.28], [-37.5, -7.5, 1.42], [-42.0, 4.0, 1.52],
    [-41.5, 16.0, 1.55], [-33.5, -25.5, 1.25], [-21.5, -31.5, 1.05], [-38.5, -18.5, 1.36]
  ];
  for (const [fx, fz, sc] of cuChiForestCoords) {
    addCuChiJungleTree(fx, fz, sc);
  }

  // 84 Lush jungle ferns, elephant-ear clusters & tropical undergrowth softening laterite trench walls, huts & foreground clearings
  for (let fn = 0; fn < 84; fn++) {
    const fa = (fn / 84) * Math.PI * 2 + 0.15;
    const fr = 9.5 + (fn % 5) * 4.8 + rand() * 3.0;
    const fx = Math.cos(fa) * fr - 2.0;
    const fz = Math.sin(fa) * fr + 2.0;
    if (fx > 4.0 && fx < 24.0 && fz > -16.0 && fz < 24.0) continue; // keep Bến Dược paved granite court clear
    const fy = relY(fx, fz);
    const fernW = 2.05 + (fn % 3) * 0.45;
    const fernH = 1.25 + (fn % 2) * 0.35;
    addCcSpray(fx, fy + fernH * 0.48, fz, fernW, fernH, fn % 3 === 0 ? '#3f762e' : fn % 3 === 1 ? '#2c5c26' : '#4f8636', fa, 0.12);
  }
  // Dedicated foreground Củ Chi rainforest fern & shrub border framing the left/right lawn edges & thatched entry huts (keeps camera sightline open!)
  const foregroundFernCoords: Array<[number, number, number]> = [
    [16.0, -24.0, 2.6], [21.5, -20.5, 3.0], [26.0, -25.5, 3.2], [19.5, -30.5, 2.8],
    [12.5, -26.5, 2.3], [24.0, -14.0, 2.9], [29.0, -10.5, 3.3], [14.0, -19.5, 2.4],
    [-16.5, -26.0, 2.8], [-22.0, -21.5, 3.1], [-27.5, -16.5, 3.3], [-19.0, -32.0, 2.7],
    [-13.5, -22.5, 2.2], [-25.5, -8.5, 3.0], [-29.0, 1.5, 3.2], [-18.0, -12.5, 2.4]
  ];
  for (let i = 0; i < foregroundFernCoords.length; i++) {
    const [fx, fz, sz] = foregroundFernCoords[i];
    const fy = relY(fx, fz);
    addCcSpray(fx, fy + sz * 0.34, fz, sz, sz * 0.65, i % 2 === 0 ? '#2f6528' : '#437c32', i * 0.9, 0.16);
  }

  const cuChiNatureMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      map: ctx.materials.stone.map ?? ctx.materials.thatchFiber?.map ?? null,
      bumpMap: ctx.materials.stone.bumpMap ?? null,
      bumpScale: 0.035,
      roughness: 0.90,
      metalness: 0.02
    }) ?? ctx.materials.stone;
  const cuChiLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  const m41RustedMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#52573d', roughness: 0.78, metalness: 0.24 }) ??
    ctx.materials.bronze;
  const m41CharredMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#242628', roughness: 0.42, metalness: 0.74 }) ??
    ctx.materials.darkWood;

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (281–300) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW2Roof: THREE.BufferGeometry[] = [];
  const ccW2Crimson: THREE.BufferGeometry[] = [];
  const ccW2Wood: THREE.BufferGeometry[] = [];
  const ccW2Nature: THREE.BufferGeometry[] = [];
  const ccW2Granite: THREE.BufferGeometry[] = [];
  const ccW2Bronze: THREE.BufferGeometry[] = [];
  const ccW2Gold: THREE.BufferGeometry[] = [];

  // [281] Hoàng Cầm Kitchen subterranean smoke-diffusing vent mound & bamboo-slat leaf filter screen
  addColoredCylinder(ccW2Nature, '#7d4d2c', 0.48, 0.85, 0.55, 6, sx + 5.0, relY(sx + 5.0, sz + 0.4) + 0.25, sz + 0.4);
  addBox(ccW2Wood, 0.95, 0.08, 0.95, sx + 5.0, relY(sx + 5.0, sz + 0.4) + 0.56, sz + 0.4);
  // [282] Củ Chi Historical Shooting Range (Trường Bắn Củ Chi) earthen safety berm, backstop posts, firing parapet & targets (far west edge)
  const srX = -32.0;
  const srZ = 6.0;
  const srY = relY(srX, srZ);
  addColoredBox(ccW2Nature, '#8c4c2b', 2.4, 2.2, 11.0, srX - 3.2, srY + 1.1, srZ);
  addColoredBox(ccW2Nature, '#bda878', 1.1, 0.85, 9.5, srX + 3.2, srY + 0.42, srZ);
  for (const tz of [-3.2, 0.0, 3.2]) {
    addCyl(ccW2Wood, 0.06, 0.07, 1.8, 5, srX - 1.6, srY + 0.9, srZ + tz);
    addColoredBox(ccW2Nature, '#e6dcc2', 0.08, 0.95, 0.72, srX - 1.52, srY + 1.25, srZ + tz);
  }
  // [283][284] Bến Dược Memorial Bronze Bell Pavilion (Lầu Chuông, East) & Drum Pavilion (Lầu Trống, West)
  for (const side of [-1, 1]) {
    const pvX = mhx + side * 14.5;
    const pvZ = mhz - 12.5;
    const pvY = relY(pvX, pvZ);
    addBox(ccW2Granite, 4.8, 0.55, 4.8, pvX, pvY + 0.28, pvZ);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addCyl(ccW2Crimson, 0.14, 0.16, 3.6, 6, pvX + ox, pvY + 2.2, pvZ + oz);
      }
    }
    const pvRoof = createHippedRoofGeometry(5.8, 5.8, 1.0, 1.0, 1.75);
    pvRoof.translate(pvX, pvY + 4.0, pvZ);
    ccW2Roof.push(pvRoof);
    if (side > 0) {
      // Suspended giant bronze memorial bell
      addCyl(ccW2Bronze, 0.42, 0.68, 1.45, 6, pvX, pvY + 2.35, pvZ);
    } else {
      // Ceremonial lacquer drum on stand
      addCyl(ccW2Crimson, 0.62, 0.62, 1.15, 6, pvX, pvY + 1.85, pvZ, 0, Math.PI * 0.5, 0);
    }
  }
  // [285] Hoàng Cầm kitchen subterranean water-well & bamboo dipper bucket
  addCyl(ccW2Granite, 0.65, 0.72, 0.65, 6, sx - 2.2, sy + 0.32, sz + 3.4);
  addBox(ccW2Wood, 0.12, 1.4, 0.12, sx - 2.8, sy + 0.85, sz + 3.4);
  addBox(ccW2Wood, 0.12, 1.4, 0.12, sx - 1.6, sy + 0.85, sz + 3.4);
  addBox(ccW2Wood, 1.4, 0.10, 0.10, sx - 2.2, sy + 1.55, sz + 3.4);
  // [286] Underground tunnel ventilation shaft camouflaged under roots beside command bunker
  addCyl(ccW2Wood, 0.18, 0.22, 0.42, 6, bkx + 4.2, relY(bkx + 4.2, bkz - 1.2) + 0.20, bkz - 1.2);
  addColoredBox(ccW2Nature, '#4e752c', 0.52, 0.08, 0.52, bkx + 4.2, relY(bkx + 4.2, bkz - 1.2) + 0.44, bkz - 1.2);
  // [287] Guerrilla Dép Râu (Ho Chi Minh sandal) workbench inside workshop shelter
  addBox(ccW2Wood, 1.4, 0.72, 0.65, wmx + 0.6, wmy + 0.36, wmz - 0.85);
  addColoredBox(ccW2Nature, '#26282b', 0.45, 0.12, 0.24, wmx + 0.6, wmy + 0.78, wmz - 0.85);
  // [288] Wartime Field Medical Bunker (Hầm Quân Y) cut-away dugout with stretcher & medicine cabinet
  const medX = -16.5;
  const medZ = -12.0;
  const medY = relY(medX, medZ);
  addColoredBox(ccW2Nature, '#884c2c', 4.4, 1.8, 3.6, medX, medY + 0.9, medZ);
  addColoredBox(ccW2Nature, '#b88c4a', 5.0, 0.24, 4.2, medX, medY + 1.95, medZ);
  addBox(ccW2Wood, 1.85, 0.12, 0.72, medX, medY + 0.55, medZ - 0.4);
  // [289] Bamboo Cầu Khỉ footbridge crossing rainwater-filled B-52 bomb crater pond (with grounded bamboo posts)
  const cr2Y = relY(-26.0, 2.0);
  addBox(ccW2Wood, 6.2, 0.12, 0.34, -26.0, cr2Y + 0.48, 2.0, 0.35);
  addBox(ccW2Wood, 6.2, 0.06, 0.06, -26.0, cr2Y + 1.25, 2.35, 0.35);
  for (const off of [-2.4, 2.4]) {
    addCyl(ccW2Wood, 0.04, 0.05, 1.45, 5, -26.0 + Math.cos(0.35) * off, cr2Y + 0.55, 2.35 - Math.sin(0.35) * off);
  }
  // [290] M41 Walker Bulldog tank interpretive stone plaque & wooden safety rail (with 2 grounded end posts)
  const rlY = relY(tkx + 3.2, tkz);
  addBox(ccW2Granite, 1.15, 0.95, 0.28, tkx + 3.6, relY(tkx + 3.6, tkz - 2.8) + 0.48, tkz - 2.8, 0.45);
  addBox(ccW2Wood, 4.2, 0.08, 0.08, tkx + 3.2, rlY + 0.82, tkz, Math.PI * 0.5);
  addCyl(ccW2Wood, 0.05, 0.06, 0.92, 5, tkx + 3.2, rlY + 0.40, tkz - 2.0);
  addCyl(ccW2Wood, 0.05, 0.06, 0.92, 5, tkx + 3.2, rlY + 0.40, tkz + 2.0);
  // [291] Tunnel entrance visitor timber awning & 4 corner posts over tourist demo hatch
  const thY = relY(-8.5, -9.0);
  addBox(ccW2Wood, 1.8, 0.10, 1.8, -8.5, thY + 1.85, -9.0);
  for (const ox of [-0.75, 0.75]) {
    for (const oz of [-0.75, 0.75]) {
      addCyl(ccW2Wood, 0.05, 0.06, 1.85, 5, -8.5 + ox, thY + 0.92, -9.0 + oz);
    }
  }
  // [292] Bến Dược Memorial Hall carved granite Thềm Rồng (dragon-ramp steps)
  for (const side of [-3.35, 3.35]) {
    addBox(ccW2Granite, 0.42, 0.95, 2.9, mhx + side, mhy + 0.65, mhz - 6.8, 0, 0.32, 0);
  }
  // [293] Bến Dược Tower 4-corner bronze wind-bells under top-tier eaves
  for (const sxB of [-4.6, 4.6]) {
    for (const szB of [-4.6, 4.6]) {
      addCyl(ccW2Bronze, 0.08, 0.14, 0.32, 5, bx + sxB, crownY0 - 0.55, bz + szB);
    }
  }
  // [294] Memorial Plaza ceremonial stone flower-urns & cycad planters lining approach
  for (const side of [-1, 1]) {
    for (const pz of [-6.0, 2.0]) {
      addCyl(ccW2Granite, 0.48, 0.36, 0.65, 6, bx + side * 6.5, by + 0.35, bz + pz);
      addColoredCone(ccW2Nature, '#2c7028', 0.55, 0.65, 5, bx + side * 6.5, by + 0.95, bz + pz);
    }
  }
  // [295] Củ Chi Bamboo-and-Thatch Visitor Rest Hut (Chòi Nghỉ Chân) near Welcome Board
  const rhX = wbx - 6.8;
  const rhZ = wbz + 1.5;
  const rhY = relY(rhX, rhZ);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(ccW2Wood, 0.08, 0.10, 2.6, 5, rhX + ox, rhY + 1.3, rhZ + oz);
    }
  }
  const rhRoof = createHippedRoofGeometry(4.2, 3.6, 0.4, 2.4, 1.25);
  rhRoof.translate(rhX, rhY + 2.6, rhZ);
  ccW2Nature.push(colorizeGeometry(rhRoof, '#b88c4a'));
  addBox(ccW2Wood, 1.5, 0.72, 0.85, rhX, rhY + 0.36, rhZ);
  // [296] Guerrilla bicycle-generator & field telephone spool inside cut-away Command Bunker
  addCyl(ccW2Bronze, 0.28, 0.28, 0.08, 6, bkx - 1.6, bky + 0.42, bkz + 0.8, 0, 0, Math.PI * 0.5);
  addBox(ccW2Wood, 0.55, 0.38, 0.38, bkx + 1.6, bky + 0.32, bkz + 0.8);
  // [297] Additional wooden booby-trap showcase board beside booby-trap shelter
  addBox(ccW2Wood, 1.8, 1.25, 0.12, btx + 3.2, relY(btx + 3.2, btz) + 0.85, btz, -0.35);
  // [298] Bến Dược Memorial Hall rear lotus reflection pool with granite curb
  addBox(ccW2Granite, 11.2, 0.38, 5.2, mhx, relY(mhx, mhz + 11.2) + 0.19, mhz + 11.2);
  addColoredBox(ccW2Nature, '#2d6e66', 10.2, 0.12, 4.2, mhx, relY(mhx, mhz + 11.2) + 0.34, mhz + 11.2);
  // [299][300] Weathered trail map lectern at junction & granite perimeter bollards framing plaza
  addBox(ccW2Wood, 1.2, 1.15, 0.32, 4.5, relY(4.5, -10.5) + 0.58, -10.5);
  addBox(ccW2Gold, 0.95, 0.65, 0.06, 4.5, relY(4.5, -10.5) + 1.22, -10.5, 0, -0.4, 0);
  for (let pb = -2; pb <= 2; pb++) {
    addCyl(ccW2Granite, 0.14, 0.18, 0.72, 6, bx + pb * 5.2, by + 0.36, bz - 15.2);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (641–668) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW3Roof: THREE.BufferGeometry[] = [];
  const ccW3Crimson: THREE.BufferGeometry[] = [];
  const ccW3Wood: THREE.BufferGeometry[] = [];
  const ccW3Nature: THREE.BufferGeometry[] = [];
  const ccW3Granite: THREE.BufferGeometry[] = [];
  const ccW3Bronze: THREE.BufferGeometry[] = [];
  const ccW3Gold: THREE.BufferGeometry[] = [];

  // [641][642] Cut-Away Underground Meeting Room (Hầm Họp Giao Ban — Phase 1 Fix: flush roof at mtY + 1.98!)
  const mtX = bkx - 8.5;
  const mtZ = bkz + 5.5;
  const mtY = relY(mtX, mtZ);
  addColoredBox(ccW3Nature, '#824729', 5.6, 2.0, 4.4, mtX, mtY + 0.85, mtZ); // earthen bunker walls
  addColoredBox(ccW3Nature, '#b48a48', 6.4, 0.28, 5.2, mtX, mtY + 1.98, mtZ); // thatched roof cover flush on walls
  addBox(ccW3Wood, 3.4, 0.78, 1.25, mtX, mtY + 0.39, mtZ); // long bamboo briefing table
  addBox(ccW3Wood, 3.2, 0.42, 0.38, mtX, mtY + 0.21, mtZ - 1.05); // briefing bench N
  addBox(ccW3Wood, 3.2, 0.42, 0.38, mtX, mtY + 0.21, mtZ + 1.05); // briefing bench S
  addBox(ccW3Gold, 1.6, 1.05, 0.08, mtX - 2.4, mtY + 1.35, mtZ); // tactical map board
  // [643][644][645][659] Tapioca / Cassava Tasting Hut (Chòi Ăn Khoai Mì Củ Chi — Phase 1 Fix: shifted to (-3.5, 3.8) clear of Tunnel Diorama!)
  const tpX = -3.5;
  const tpZ = 3.8;
  const tpY = relY(tpX, tpZ);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(ccW3Wood, 0.08, 0.10, 2.9, 5, tpX + ox, tpY + 1.30, tpZ + oz);
    }
  }
  const tpRoof = createHippedRoofGeometry(5.6, 4.8, 1.2, 0.6, 1.35);
  tpRoof.translate(tpX, tpY + 2.75, tpZ);
  ccW3Nature.push(colorizeGeometry(tpRoof, '#b88c4a'));
  addCyl(ccW3Bronze, 0.36, 0.32, 0.55, 6, tpX - 1.4, tpY + 0.35, tpZ - 0.8); // cassava steaming cauldron
  // Round 4 Focal Upgrade: Bến Dược Memorial Entrance Gate (*Cổng Đền Bến Dược*), 4 Termite-Mound Tunnel Vents & 2 Timber Jungle Lookout Posts
  const gateX = bx;
  const gateZ = bz - 16.5;
  const gateY = by;
  for (const s of [-1, 1]) {
    addBox(ccW3Granite, 1.05, 4.6, 1.05, gateX + s * 3.4, gateY + 2.3, gateZ);
    addBox(ccW3Granite, 1.35, 0.42, 1.35, gateX + s * 3.4, gateY + 0.21, gateZ);
    addBox(ccW3Gold, 0.42, 0.65, 0.42, gateX + s * 3.4, gateY + 4.92, gateZ);
  }
  addBox(ccW3Granite, 8.2, 0.78, 1.15, gateX, gateY + 4.35, gateZ);
  const bdGateRoof = createHippedRoofGeometry(9.4, 2.8, 5.2, 0.8, 1.65);
  bdGateRoof.translate(gateX, gateY + 4.72, gateZ);
  ccW3Roof.push(bdGateRoof);
  addBox(ccW3Gold, 3.6, 0.52, 0.14, gateX, gateY + 4.35, gateZ - 0.62);
  // 4 Camouflaged Termite-Mound Tunnel Ventilation Cones (*Lỗ Thông Hơi Ụ Mối*) along jungle trail
  for (const [vx, vz] of [[-10.5, -3.5], [11.2, -5.0], [-14.2, 4.8], [9.5, 6.2]] as Array<[number, number]>) {
    const vy = relY(vx, vz);
    addColoredCone(ccW3Nature, '#7a4626', 0.85, 1.45, 6, vx, vy + 0.68, vz);
    addColoredCone(ccW3Nature, '#63381d', 0.52, 0.95, 5, vx + 0.42, vy + 0.45, vz + 0.28);
  }
  // 2 Timber Jungle Lookout Watch-Posts framing the guerrilla compound perimeter
  for (const [lx, lz] of [[-16.5, -13.5], [16.5, -13.5]] as Array<[number, number]>) {
    const ly = relY(lx, lz);
    for (const ox of [-1.15, 1.15]) {
      for (const oz of [-1.15, 1.15]) {
        addCyl(ccW3Wood, 0.09, 0.12, 5.8, 5, lx + ox, ly + 2.9, lz + oz);
      }
    }
    addBox(ccW3Wood, 2.9, 0.18, 2.9, lx, ly + 4.1, lz);
    const lpRoof = createHippedRoofGeometry(3.6, 3.6, 0.6, 0.6, 1.15);
    lpRoof.translate(lx, ly + 5.75, lz);
    ccW3Nature.push(colorizeGeometry(lpRoof, '#a88042'));
  }
  addBox(ccW3Wood, 2.2, 0.74, 1.0, tpX + 0.6, tpY + 0.37, tpZ); // tasting picnic table
  addBox(ccW3Wood, 2.2, 0.42, 0.38, tpX + 0.6, tpY + 0.21, tpZ + 0.95); // visitor bench
  addColoredCylinder(ccW3Nature, '#d4c28e', 0.32, 0.24, 0.38, 6, tpX - 1.4, tpY + 0.20, tpZ + 1.0); // cassava basket
  // [646][647][648][649][650][651][652][665][666] Bến Dược Martyrs' Commemorative Wall, Memorial Hall Án Gian altar, Spirit Screen, Tam Quan finials, Bell/Drum plinths & Rear Lotus stepping stones
  const cwZ = mhz + 15.8;
  const cwY = relY(mhx, cwZ);
  addBox(ccW3Granite, 16.0, 2.8, 0.65, mhx, cwY + 1.35, cwZ); // Martyrs' Commemorative Wall
  addBox(ccW3Gold, 13.8, 1.65, 0.12, mhx, cwY + 1.55, cwZ - 0.36); // gilded bronze name tablets
  addCyl(ccW3Bronze, 0.52, 0.44, 0.85, 6, mhx, cwY + 0.45, cwZ - 2.2); // central bronze incense cauldron
  addBox(ccW3Crimson, 3.6, 1.15, 1.1, mhx, mhy + 1.15, mhz + 1.8); // Memorial Hall Án Gian altar
  addBox(ccW3Gold, 0.32, 0.85, 0.32, mhx - 1.4, mhy + 2.05, mhz + 1.8); // brass crane candlestick W
  addBox(ccW3Gold, 0.32, 0.85, 0.32, mhx + 1.4, mhy + 2.05, mhz + 1.8); // brass crane candlestick E
  // Carved granite Bình Phong (spirit screen) on plaza axis
  addBox(ccW3Granite, 4.2, 2.1, 0.45, bx, by + 1.05, bz - 11.5);
  addBox(ccW3Gold, 3.4, 1.35, 0.50, bx, by + 1.15, bz - 11.5);
  // Bell & Drum Pavilion stone corner column plinths & rear lotus stepping stones
  for (const side of [-1, 1]) {
    addBox(ccW3Granite, 0.52, 0.45, 0.52, mhx + side * 14.5, relY(mhx + side * 14.5, mhz - 12.5) + 0.45, mhz - 12.5);
    addBox(ccW3Granite, 0.95, 0.22, 0.95, mhx + side * 2.2, relY(mhx, mhz + 11.2) + 0.36, mhz + 11.2);
  }
  // [653][654][655][656][657][658] Guerrilla Tailoring Hut, Medical Well, Termite-Mound Air-Vent, Bamboo-Spike Bench & B-52 Bomb Casing Exhibit
  const tlX = wmx - 6.2;
  const tlZ = wmz + 4.2;
  const tlY = relY(tlX, tlZ);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(ccW3Wood, 0.07, 0.09, 2.5, 5, tlX + ox, tlY + 1.15, tlZ + oz);
    }
  }
  const tlRoof = createHippedRoofGeometry(4.2, 3.6, 0.8, 0.4, 1.1);
  tlRoof.translate(tlX, tlY + 2.35, tlZ);
  ccW3Nature.push(colorizeGeometry(tlRoof, '#b88c4a'));
  addBox(ccW3Wood, 1.2, 0.78, 0.65, tlX, tlY + 0.39, tlZ); // treadle sewing table
  // Camouflaged Termite-Mound Air-Vent (Ụ Mối Thông Hơi)
  addColoredCone(ccW3Nature, '#8c4e28', 0.85, 1.45, 6, bkx + 6.4, relY(bkx + 6.4, bkz + 2.4) + 0.68, bkz + 2.4);
  // Unexploded B-52 Bomb Casing Exhibit (Vỏ Bom B-52) on timber cradle
  const bmX = tkx - 6.5;
  const bmZ = tkz + 4.2;
  const bmY = relY(bmX, bmZ);
  addBox(ccW3Wood, 2.2, 0.42, 0.85, bmX, bmY + 0.21, bmZ);
  addCyl(ccW3Bronze, 0.34, 0.34, 2.8, 6, bmX, bmY + 0.68, bmZ, 0, 0, Math.PI * 0.5);
  // [660][661][662][663][664][667][668] Shooting Range firing shelter, Documentary Briefing Pavilion, Bamboo Guard Watch-Post & Võng Dù parachute hammock
  for (const oz of [-4.2, 0, 4.2]) {
    addCyl(ccW3Wood, 0.08, 0.10, 2.8, 5, srX + 3.2, srY + 1.25, srZ + oz);
  }
  addColoredBox(ccW3Nature, '#b88c4a', 2.4, 0.18, 9.6, srX + 3.2, srY + 2.65, srZ);
  // Documentary Briefing Pavilion near Welcome Board
  const docX = wbx + 7.2;
  const docZ = wbz + 2.0;
  const docY = relY(docX, docZ);
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(ccW3Wood, 0.09, 0.11, 3.0, 5, docX + ox, docY + 1.35, docZ + oz);
    }
  }
  const docRoof = createHippedRoofGeometry(6.0, 5.2, 1.4, 0.6, 1.4);
  docRoof.translate(docX, docY + 2.8, docZ);
  ccW3Roof.push(docRoof);
  addBox(ccW3Wood, 3.2, 0.42, 0.45, docX, docY + 0.22, docZ + 0.8);
  // Elevated Jungle Bamboo Guard Watch-Post (Chòi Gác Du Kích — Phase 1 Fix: shifted to (-6.5, 22.5) clear of Weapon-Making Workshop!)
  const gpX = -6.5;
  const gpZ = 22.5;
  const gpY = relY(gpX, gpZ);
  for (const ox of [-1.1, 1.1]) {
    for (const oz of [-1.1, 1.1]) {
      addCyl(ccW3Wood, 0.07, 0.09, 5.4, 5, gpX + ox, gpY + 2.5, gpZ + oz);
    }
  }
  addBox(ccW3Wood, 2.5, 0.18, 2.5, gpX, gpY + 3.2, gpZ);
  addColoredCone(ccW3Nature, '#b88c4a', 2.2, 1.15, 4, gpX, gpY + 5.45, gpZ, Math.PI * 0.25);
  // Parachute hammock (Võng Dù) slung between 2 grounded bamboo posts beside Command Bunker
  addCyl(ccW3Wood, 0.06, 0.08, 2.2, 5, bkx - 4.8, relY(bkx - 4.8, bkz - 3.6) + 0.95, bkz - 3.6);
  addCyl(ccW3Wood, 0.06, 0.08, 2.2, 5, bkx - 2.4, relY(bkx - 2.4, bkz - 3.6) + 0.95, bkz - 3.6);
  addColoredBox(ccW3Nature, '#4b6b38', 2.2, 0.14, 0.65, bkx - 3.6, relY(bkx - 3.6, bkz - 3.6) + 1.05, bkz - 3.6);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1041–1068) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW4Roof: THREE.BufferGeometry[] = [];
  const ccW4Crimson: THREE.BufferGeometry[] = [];
  const ccW4Wood: THREE.BufferGeometry[] = [];
  const ccW4Nature: THREE.BufferGeometry[] = [];
  const ccW4Granite: THREE.BufferGeometry[] = [];
  const ccW4Bronze: THREE.BufferGeometry[] = [];
  const ccW4Gold: THREE.BufferGeometry[] = [];

  // [1041–1047] Bến Dược Eastern Memorial Stele Gate, Lotus Walkway, Flanking Incense Pavilions & Tam Quan Lantern Pillars
  const sgX = bx + 18.0;
  const sgZ = bz - 10.0;
  const sgY = relY(sgX, sgZ);
  addBox(ccW4Granite, 7.6, 0.52, 2.8, sgX, sgY + 0.22, sgZ);
  for (const ox of [-3.0, 3.0]) {
    addCyl(ccW4Crimson, 0.18, 0.20, 4.4, 6, sgX + ox, sgY + 2.4, sgZ);
  }
  const sgRoof = createHippedRoofGeometry(8.2, 3.4, 4.8, 0.5, 1.55);
  sgRoof.translate(sgX, sgY + 4.55, sgZ);
  ccW4Roof.push(sgRoof);
  // Flanking twin bronze incense pavilions at Memorial Hall (mhx ± 12, mhz + 2)
  for (const side of [-1, 1]) {
    const ipX = mhx + side * 12.0;
    const ipZ = mhz + 2.0;
    const ipY = relY(ipX, ipZ);
    addBox(ccW4Granite, 3.2, 0.36, 3.2, ipX, ipY + 0.18, ipZ);
    for (const ox of [-1.2, 1.2]) {
      for (const oz of [-1.2, 1.2]) {
        addCyl(ccW4Crimson, 0.10, 0.12, 2.8, 5, ipX + ox, ipY + 1.6, ipZ + oz);
      }
    }
    const ipR = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    ipR.translate(ipX, ipY + 2.95, ipZ);
    ccW4Roof.push(ipR);
    addCyl(ccW4Bronze, 0.32, 0.26, 0.65, 6, ipX, ipY + 0.68, ipZ);
    // Tam Quan flanking granite lantern pillars (framed tightly beside Tam Quan steps with lotus-lantern cap!) & Martyrs' Wall wreath stands
    const lpX = tqx + side * 6.4;
    const lpZ = tqz - 3.2;
    const lpY = relY(lpX, lpZ);
    addBox(ccW4Granite, 0.68, 0.36, 0.68, lpX, lpY + 0.18, lpZ);
    addCyl(ccW4Granite, 0.18, 0.22, 2.2, 6, lpX, lpY + 1.42, lpZ);
    addBox(ccW4Gold, 0.38, 0.36, 0.38, lpX, lpY + 2.68, lpZ);
    addBox(ccW4Granite, 0.64, 0.16, 0.64, lpX, lpY + 2.94, lpZ);
    addBox(ccW4Granite, 1.1, 0.72, 0.65, mhx + side * 6.0, cwY + 0.36, cwZ - 1.5);
  }
  // [1048–1068] Guerrilla Dép Râu Craft Hut (-13, 24), Hoàng Cầm Demo Pit, Field Supply Depot, Munitions Cellar, Souvenir Kiosk & South Gatehouse
  const drX = -13.0;
  const drZ = 24.0;
  const drY = relY(drX, drZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(ccW4Wood, 0.08, 0.10, 2.8, 5, drX + ox, drY + 1.3, drZ + oz);
    }
  }
  const drR = createHippedRoofGeometry(4.6, 4.0, 1.2, 0.4, 1.15);
  drR.translate(drX, drY + 2.65, drZ);
  ccW4Nature.push(colorizeGeometry(drR, '#b88c4a'));
  addBox(ccW4Wood, 1.6, 0.74, 0.85, drX, drY + 0.37, drZ); // sandal workbench
  // Field Kitchen Supply Depot (sx - 6.5, sz + 3.5) & Welcome Plaza Souvenir Kiosk (wbx + 7.5, wbz - 5.5)
  for (const [hx, hz] of [[sx - 6.5, sz + 3.5], [wbx + 7.5, wbz - 5.5], [-3.0, -28.0]]) {
    const hy = relY(hx, hz);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.3, 1.3]) {
        addCyl(ccW4Wood, 0.07, 0.09, 2.7, 5, hx + ox, hy + 1.25, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.2, 3.6, 1.0, 0.4, 1.1);
    hR.translate(hx, hy + 2.55, hz);
    ccW4Nature.push(colorizeGeometry(hR, '#b88c4a'));
  }
  // Hoàng Cầm Demo Pit (sx + 6.5, sz + 4.5), Munitions Cellar (bkx - 8, bkz - 6), Forest Footbridge & Welcome Stone Milestone
  addColoredBox(ccW4Nature, '#7a4226', 3.4, 0.55, 2.4, sx + 6.5, relY(sx + 6.5, sz + 4.5) + 0.25, sz + 4.5);
  addColoredBox(ccW4Nature, '#824729', 4.6, 1.8, 3.6, bkx - 8.0, relY(bkx - 8.0, bkz - 6.0) + 0.85, bkz - 6.0);
  addColoredBox(ccW4Nature, '#b48a48', 5.2, 0.24, 4.2, bkx - 8.0, relY(bkx - 8.0, bkz - 6.0) + 1.82, bkz - 6.0);
  addBox(ccW4Wood, 2.0, 0.16, 4.6, -8.0, relY(-8.0, -18.0) + 0.35, -18.0); // forest trail footbridge
  addBox(ccW4Granite, 1.8, 1.4, 0.42, wbx - 3.5, relY(wbx - 3.5, wbz - 3.0) + 0.7, wbz - 3.0);
  addBox(ccW4Gold, 1.4, 0.72, 0.46, wbx - 3.5, relY(wbx - 3.5, wbz - 3.0) + 0.82, wbz - 3.0);
  addBox(ccW4Wood, 2.8, 0.45, 0.55, srX + 6.8, srY + 0.22, srZ); // shooting range spectator bench

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1441–1468) — Low-Poly, castShadow=false
  // ==========================================================================
  const ccW5Roof: THREE.BufferGeometry[] = [];
  const ccW5Crimson: THREE.BufferGeometry[] = [];
  const ccW5Wood: THREE.BufferGeometry[] = [];
  const ccW5Nature: THREE.BufferGeometry[] = [];
  const ccW5Granite: THREE.BufferGeometry[] = [];
  const ccW5Bronze: THREE.BufferGeometry[] = [];
  const ccW5Gold: THREE.BufferGeometry[] = [];

  // [1441–1444] Wartime Tailoring Hut (-20, 24), Bamboo-Trap Craft Hut (-20, 14) & Cassava-Steaming Hearth Pavilion (sx + 6.5, sz - 5.5)
  for (const [hx, hz] of [[-20.0, 24.0], [-20.0, 14.0], [sx + 6.5, sz - 5.5]]) {
    const hy = relY(hx, hz);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addCyl(ccW5Wood, 0.08, 0.10, 2.8, 5, hx + ox, hy + 1.28, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.4, 3.8, 1.2, 0.4, 1.15);
    hR.translate(hx, hy + 2.62, hz);
    ccW5Nature.push(colorizeGeometry(hR, '#b88c4a'));
    addBox(ccW5Wood, 1.6, 0.72, 0.85, hx, hy + 0.36, hz);
  }
  addCyl(ccW5Granite, 0.45, 0.52, 0.65, 6, sx + 6.5, relY(sx + 6.5, sz - 5.5) + 0.32, sz - 5.5); // cassava steaming stove
  // [1445–1451] Bến Dược Western Ceremonial Gong Pavilion (bx - 18, bz - 10), Western Lotus Bridge, Flanking Stele Houses & 9-Story Tripod Censer
  const gpCcX = bx - 18.0;
  const gpCcZ = bz - 10.0;
  const gpCcY = relY(gpCcX, gpCcZ);
  addBox(ccW5Granite, 5.2, 0.52, 5.2, gpCcX, gpCcY + 0.22, gpCcZ);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(ccW5Crimson, 0.14, 0.16, 3.8, 5, gpCcX + ox, gpCcY + 2.2, gpCcZ + oz);
    }
  }
  const gpCcR = createHippedRoofGeometry(6.0, 6.0, 1.0, 1.0, 1.55);
  gpCcR.translate(gpCcX, gpCcY + 4.05, gpCcZ);
  ccW5Roof.push(gpCcR);
  addCyl(ccW5Bronze, 0.62, 0.62, 0.16, 8, gpCcX, gpCcY + 2.15, gpCcZ, 0, Math.PI * 0.5, 0); // suspended bronze gong
  addBox(ccW5Granite, 2.4, 0.24, 7.6, bx - 22.0, relY(bx - 22.0, bz + 8.0) + 0.28, bz + 8.0); // western lotus bridge
  addCyl(ccW5Bronze, 0.55, 0.42, 0.95, 6, bx, relY(bx, bz - 11.5) + 0.55, bz - 11.5); // 9-story front tripod censer
  for (const side of [-1, 1]) {
    const shX = mhx + side * 16.0;
    const shZ = mhz - 6.0;
    const shY = relY(shX, shZ);
    addBox(ccW5Granite, 3.0, 0.36, 3.0, shX, shY + 0.18, shZ);
    for (const ox of [-1.1, 1.1]) {
      for (const oz of [-1.1, 1.1]) {
        addCyl(ccW5Crimson, 0.10, 0.12, 2.8, 5, shX + ox, shY + 1.55, shZ + oz);
      }
    }
    const shR = createHippedRoofGeometry(3.6, 3.6, 0.6, 0.6, 1.1);
    shR.translate(shX, shY + 2.90, shZ);
    ccW5Roof.push(shR);
    addBox(ccW5Granite, 1.8, 0.46, 0.55, tqx + side * 13.0, relY(tqx + side * 13.0, tqz + 6.0) + 0.23, tqz + 6.0); // plaza benches
    addCyl(ccW5Granite, 0.06, 0.08, 5.2, 5, wbx - 3.5 + side * 2.5, relY(wbx - 3.5 + side * 2.5, wbz - 3.0) + 2.5, wbz - 3.0); // welcome flagpoles
    addBox(ccW5Crimson, 1.2, 0.65, 0.06, wbx - 3.5 + side * 2.5 + 0.6, relY(wbx - 3.5 + side * 2.5, wbz - 3.0) + 4.7, wbz - 3.0);
  }
  // [1452–1468] Elevated Bamboo Guard-Lookout Platform (-26, -4), Xe Đạp Thồ Exhibit, North Footbridge, Mortar Pit & Trail Signposts
  const lkX = -26.0;
  const lkZ = -4.0;
  const lkY = relY(lkX, lkZ);
  addBox(ccW5Wood, 3.0, 0.22, 3.0, lkX, lkY + 3.2, lkZ);
  for (const ox of [-1.3, 1.3]) {
    for (const oz of [-1.3, 1.3]) {
      addCyl(ccW5Wood, 0.09, 0.11, 5.8, 5, lkX + ox, lkY + 2.8, lkZ + oz);
    }
  }
  const lkR = createHippedRoofGeometry(3.8, 3.8, 0.8, 0.8, 1.15);
  lkR.translate(lkX, lkY + 5.65, lkZ);
  ccW5Nature.push(colorizeGeometry(lkR, '#b88c4a'));
  addBox(ccW5Wood, 2.0, 0.16, 4.6, 6.0, relY(6.0, 18.0) + 0.35, 18.0); // north footpath culvert bridge
  addBox(ccW5Wood, 1.8, 0.28, 2.4, wbx - 8.5, relY(wbx - 8.5, wbz - 5.5) + 0.14, wbz - 5.5); // Xe Đạp Thồ plinth
  addBox(ccW5Wood, 2.4, 1.8, 0.18, wbx + 3.5, relY(wbx + 3.5, wbz - 7.5) + 1.1, wbz - 7.5); // briefing map board
  addColoredBox(ccW5Nature, '#7a4226', 3.4, 0.85, 3.4, -16.0, relY(-16.0, -16.0) + 0.42, -16.0); // camouflaged mortar pit

  group.add(
    makeMergedMesh('CuChiPagodaRoofs', roofParts, ctx.materials.terracottaRoof),
    makeMergedMesh('CuChiPagodaColumns', crimsonParts, ctx.materials.crimsonLacquer),
    makeMergedMesh('CuChiBenDuocTowerCream', creamParts, ctx.materials.whitePlaster),
    makeMergedMesh('CuChiBenDuocTowerOchrePiers', ochrePierParts, ctx.materials.ochreSand ?? ctx.materials.yellowOchrePlaster),
    makeMergedMesh('CuChiTrapdoorsAndShelter', woodParts, ctx.materials.darkWood),
    makeMergedMesh('CuChiTunnelVoid', voidParts, ctx.materials.darkVoid, false, false),
    makeMergedMesh('CuChiLateriteThatchBamboo', natureParts, cuChiNatureMat),
    makeMergedMesh('CuChiRainforestTrunks', ccBarkParts, ctx.materials.bark, false, true),
    makeMergedMesh('CuChiRainforestAndBambooFoliage', ccLeafParts, cuChiLeafMat, false, true),
    makeMergedMesh('CuChiPagodaFinial', goldParts, ctx.materials.gold),
    makeMergedMesh('CuChiBenDuocGraniteStairs', graniteParts, ctx.materials.granite),
    makeMergedMesh('CuChiBenDuocBronzeUrn', bronzeParts, ctx.materials.bronze),
    makeMergedMesh('CuChiWreckedM41Armor', tankArmorParts, m41RustedMat),
    makeMergedMesh('CuChiWreckedM41Tracks', tankDarkParts, m41CharredMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave2Roof', ccW2Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave2Crimson', ccW2Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave2Wood', ccW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave2Nature', ccW2Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave2Granite', ccW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave2Bronze', ccW2Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave2Gold', ccW2Gold, ctx.materials.gold, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave3Roof', ccW3Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave3Crimson', ccW3Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave3Wood', ccW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave3Nature', ccW3Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave3Granite', ccW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave3Bronze', ccW3Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave3Gold', ccW3Gold, ctx.materials.gold, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave4Roof', ccW4Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave4Crimson', ccW4Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave4Wood', ccW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave4Nature', ccW4Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave4Granite', ccW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave4Bronze', ccW4Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave4Gold', ccW4Gold, ctx.materials.gold, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('CuChiWave5Roof', ccW5Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave5Crimson', ccW5Crimson, ctx.materials.crimsonLacquer, false, true),
    makeMergedMesh('CuChiWave5Wood', ccW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave5Nature', ccW5Nature, cuChiNatureMat, false, true),
    makeMergedMesh('CuChiWave5Granite', ccW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave5Bronze', ccW5Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave5Gold', ccW5Gold, ctx.materials.gold, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Bến Dược 9-Tier Tower & Trapdoors
  // ==========================================================================
  const ccW18Bronze: THREE.BufferGeometry[] = [];
  const ccW18Granite: THREE.BufferGeometry[] = [];
  const ccW18Roof: THREE.BufferGeometry[] = [];
  const ccW18Wood: THREE.BufferGeometry[] = [];
  // 1. Paired bronze resistance bas-relief panels ("Đất thép thành đồng") flush on all 4 base pavilion faces
  for (const side of [-1, 1]) {
    for (const off of [-3.55, 3.55]) {
      addBox(ccW18Bronze, 1.55, 1.15, 0.08, bx + off, basePavY0 + 1.85, bz + side * 5.24);
      addBox(ccW18Bronze, 0.08, 1.15, 1.55, bx + side * 5.24, basePavY0 + 1.85, bz + off);
    }
  }
  // 2. Molded granite base plinth collars & top cornice capitals on the 4 massive ochre corner piers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(ccW18Granite, 1.42, 0.70, 1.42, bx + sx * 3.45, basePavY0 + 0.35, bz + sz * 3.45);
      addBox(ccW18Granite, 1.42, 0.38, 1.42, bx + sx * 3.45, crownY0 - 0.32, bz + sz * 3.45);
    }
  }
  // 3. Terracotta handrail coping strips crowning all 7 chamfered concrete balcony parapets
  for (let f = 0; f < numBalconyFloors; f++) {
    const fy = shaftY0 + f * floorH;
    for (const side of [-1, 1]) {
      addBox(ccW18Roof, 7.72, 0.08, 0.28, bx, fy + 1.10, bz + side * 4.55);
      addBox(ccW18Roof, 0.28, 0.08, 7.72, bx + side * 4.55, fy + 1.10, bz);
    }
  }
  // 4. Authentic trapdoor underside wooden grip-battens & recessed shaft ladder rungs
  for (const [hx, hz, yaw] of hatchCoords) {
    const hy = relY(hx, hz);
    const sideOff = 0.52;
    const lx = hx + Math.cos(yaw) * sideOff;
    const lz = hz - Math.sin(yaw) * sideOff;
    addBox(ccW18Wood, 0.38, 0.04, 0.06, lx, hy + 0.07, lz, yaw + 0.24);
    addBox(ccW18Wood, 0.40, 0.04, 0.06, hx, hy - 0.14, hz, yaw);
    addBox(ccW18Wood, 0.40, 0.04, 0.06, hx, hy - 0.32, hz, yaw);
  }
  group.add(
    makeMergedMesh('CuChiWave18Bronze', ccW18Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('CuChiWave18Granite', ccW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('CuChiWave18Roof', ccW18Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('CuChiWave18Wood', ccW18Wood, ctx.materials.darkWood, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Bếp Hoàng Cầm Smokeless Flue & Bamboo Shelter
  // ==========================================================================
  const w23CcWood: THREE.BufferGeometry[] = [];
  const w23CcNature: THREE.BufferGeometry[] = [];
  // 1. Bamboo shelter perimeter tie-beams, transverse eaves rafters & corner wind-braces flush under thatch (sy + 3.15)
  for (const w23Pz of [-2.1, 2.1]) {
    addBox(w23CcWood, 5.45, 0.11, 0.11, sx, sy + 3.12, sz + w23Pz);
  }
  for (const w23Px of [-2.6, 0, 2.6]) {
    addBox(w23CcWood, 0.11, 0.11, 4.42, sx + w23Px, sy + 3.12, sz);
  }
  for (const w23Cx of [-2.6, 2.6]) {
    for (const w23Cz of [-2.1, 2.1]) {
      const w23SxSign = w23Cx < 0 ? 1 : -1;
      addBox(w23CcWood, 0.72, 0.08, 0.08, sx + w23Cx + w23SxSign * 0.28, sy + 2.82, sz + w23Cz, 0, 0, w23SxSign * 0.78);
    }
  }
  // 2. Bamboo utensil crossbar & hanging bamboo water flasks on east shelter bay + sunken fire-pit hearth curb
  addBox(w23CcWood, 0.08, 0.08, 4.2, sx + 2.6, sy + 1.88, sz);
  for (const w23Fz of [-0.9, -0.35]) {
    addColoredCylinder(w23CcNature, '#6a8440', 0.07, 0.08, 0.42, 6, sx + 2.52, sy + 1.56, sz + w23Fz);
  }
  addColoredBox(w23CcNature, '#6f3e24', 0.36, 0.22, 1.38, sx + 0.78, sy + 0.11, sz + 0.4);
  // 3. Packed-earth & damp-leaf flue trench camouflage berms + bamboo retention slats over both Hoàng Cầm flues
  addColoredBox(w23CcNature, '#6d4a2b', 3.15, 0.18, 0.56, sx + 3.4, sy + 0.10, sz + 0.4);
  addColoredBox(w23CcNature, '#5a6e32', 2.85, 0.06, 0.48, sx + 3.4, sy + 0.21, sz + 0.4);
  for (let w23Sl = -2; w23Sl <= 2; w23Sl++) {
    addBox(w23CcWood, 0.06, 0.05, 0.58, sx + 3.4 + w23Sl * 0.58, sy + 0.25, sz + 0.4);
  }
  addColoredBox(w23CcNature, '#6d4a2b', 2.45, 0.18, 0.52, sx + 2.8, sy + 0.10, sz - 0.9, 0.55);
  addColoredBox(w23CcNature, '#5a6e32', 2.20, 0.06, 0.44, sx + 2.8, sy + 0.21, sz - 0.9, 0.55);
  // 4. Secondary NE hidden smoke-diffuser mound & bamboo-slat filter cap directly under GPU smoke emitter (sx + 3.9, sz - 1.5)
  const w23Vent2Y = relY(sx + 3.9, sz - 1.5);
  addColoredCylinder(w23CcNature, '#7d4d2c', 0.44, 0.78, 0.48, 6, sx + 3.9, w23Vent2Y + 0.20, sz - 1.5);
  addBox(w23CcWood, 0.82, 0.07, 0.82, sx + 3.9, w23Vent2Y + 0.47, sz - 1.5, 0.35);
  addColoredBox(w23CcNature, '#4f6d2c', 0.72, 0.05, 0.72, sx + 3.9, w23Vent2Y + 0.53, sz - 1.5, 0.35);
  group.add(
    makeMergedMesh('CuChiWave23Wood', w23CcWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('CuChiWave23Nature', w23CcNature, cuChiNatureMat, false, true)
  );
  // P1 Địa Đạo Củ Chi & Đền Bến Dược Motif Upgrades (`MN-043`..`MN-052`) — seated directly on Bến Dược Tower plinth & Memorial Hall facade!
  const ccMotifStone = new THREE.Mesh(
    mergeNormalized([
      ...createAncientStoneLanternParts(bx - 6.2, by + 0.08, bz - 12.5, 0.95),
      ...createAncientStoneLanternParts(bx + 6.2, by + 0.08, bz - 12.5, 0.95),
      ...createMotifBandParts('hoi_van', bx - 6.8, bz - 8.22, bx + 6.8, bz - 8.22, by + 0.85, 0.16, 0.05)
    ]),
    ctx.materials.granite
  );
  ccMotifStone.castShadow = false;
  const ccMotifGold = new THREE.Mesh(
    mergeNormalized([
      ...createLotusPetalRingParts(bx, by + 1.85, bz, 2.8, 12, 1, true),
      ...createBasReliefPanelParts(mhx - 4.5, mhy + 2.6, mhz - 2.85, 1.85, 0.95, Math.PI, 'lich_su'),
      ...createBasReliefPanelParts(mhx + 4.5, mhy + 2.6, mhz - 2.85, 1.85, 0.95, Math.PI, 'lich_su')
    ]),
    ctx.materials.gold
  );
  ccMotifGold.castShadow = false;
  group.add(ccMotifStone, ccMotifGold);
  tagMotifIds(group, [
    'HV-A06', 'HV-C01', 'HV-D01', 'HV-D12', 'HV-E07', 'HV-I01',
    'HV-NEW-MB-10', 'HV-NEW-MB-12', 'HV-NEW-MN-11', 'HV-NEW-MN-12'
  ]);

  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 52.0 });
}
