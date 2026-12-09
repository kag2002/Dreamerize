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
// 8. Mũi Cà Mau (0, 485)
//    Mangrove boardwalk (z = 445..502), 19m Km 2436 / GPS 0001 stela, 18m Con Tàu prow & sail
// ============================================================================
function buildMuiCaMau(ctx: VietnamBuilderContext): void {
  const cx = 0;
  const cz = 485;
  const yBase = ctx.getHeight(cx, cz);

  const group = new THREE.Group();
  group.name = 'MuiCaMauComplex';

  const woodParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const shipParts: THREE.BufferGeometry[] = [];

  // 1. Elevated Coastal Concrete/Timber Mangrove Boardwalk (z = 445..502, pilings to y = -3.0m)
  const deckY = 1.85;
  addBox(woodParts, 8.2, 0.28, 36.0, 0, deckY, 463.0);
  // Broad southern viewing terrace at cape tip (z = 480..502)
  addBox(woodParts, 22.0, 0.32, 22.0, 0, deckY, 491.0);

  // Smooth north approach ramp meeting embankment ground at z = 443..445
  const rampGroundY = ctx.getHeight(0, 442.5);
  const rampMidY = (deckY + rampGroundY) * 0.5;
  const rampPitch = Math.atan2(deckY - rampGroundY, 3.0);
  addBox(woodParts, 8.2, 0.32, 3.4, 0, rampMidY, 444.0, 0, -rampPitch, 0);
  addBox(woodParts, 8.0, 1.8, 2.0, 0, rampGroundY - 0.3, 442.8);

  // Deep pilings grounded down to y = -3.0m (4.85m long)
  for (let pz = 446; pz <= 501; pz += 4.5) {
    const xs = pz >= 480 ? [-10.2, -4.0, 4.0, 10.2] : [-3.8, 3.8];
    for (const px of xs) {
      addCyl(woodParts, 0.18, 0.22, deckY + 3.0, 8, px, (deckY - 3.0) * 0.5, pz);
    }
  }

  // Boardwalk & 22×22m Viewing Terrace complete connected safety railings (Fixes Bug B15!)
  addBox(woodParts, 0.14, 0.12, 35.0, -3.95, deckY + 1.05, 462.5);
  addBox(woodParts, 0.14, 0.12, 35.0, 3.95, deckY + 1.05, 462.5);
  for (let pz = 446; pz <= 501; pz += 3.5) {
    const rx = pz >= 480 ? 10.8 : 3.95;
    addBox(woodParts, 0.16, 1.15, 0.16, -rx, deckY + 0.58, pz);
    addBox(woodParts, 0.16, 1.15, 0.16, rx, deckY + 0.58, pz);
  }
  for (const hOff of [0.55, 1.08]) {
    addBox(woodParts, 0.14, 0.10, 22.0, -10.8, deckY + hOff, 491.0);
    addBox(woodParts, 0.14, 0.10, 22.0, 10.8, deckY + hOff, 491.0);
    addBox(woodParts, 21.8, 0.10, 0.14, 0, deckY + hOff, 501.8);
    addBox(woodParts, 6.8, 0.10, 0.14, -7.4, deckY + hOff, 480.2);
    addBox(woodParts, 6.8, 0.10, 0.14, 7.4, deckY + hOff, 480.2);
  }

  // 2. FIX CM-03: Authentic Flat Beveled 4-Point Granite Compass-Star Plinth (ExtrudeGeometry — NO spiky horizontal cones!) + GPS 0001 Stele
  const gpsZ = 465.0;
  addCyl(graniteParts, 4.8, 5.1, 0.36, 16, 0, deckY + 0.18, gpsZ);
  const starShape = new THREE.Shape();
  const rOuter = 3.85;
  const rInner = 1.25;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? rOuter : rInner;
    const sx = Math.sin(a) * rad;
    const sy = Math.cos(a) * rad;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();
  const starPlinth = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2
  });
  starPlinth.rotateX(-Math.PI * 0.5);
  starPlinth.translate(0, deckY + 0.36, gpsZ);
  graniteParts.push(starPlinth);
  // Crisp tapered granite GPS 0001 stele rising cleanly from compass-star center
  addCyl(graniteParts, 0.78, 1.02, 2.75, 4, 0, deckY + 2.15, gpsZ, Math.PI * 0.25, 0, 0);
  addCyl(graniteParts, 0.08, 0.80, 0.58, 4, 0, deckY + 3.80, gpsZ, Math.PI * 0.25, 0, 0);

  const gpsSign = createSignagePlaqueMesh(
    { text: 'GPS 0001 — KM 2436', subText: 'MŨI CÀ MAU — CỰC NAM', width: 2.2, height: 0.95, style: 'stone' },
    ctx
  );
  gpsSign.rotation.y = Math.PI;
  gpsSign.position.set(0, deckY + 1.85, gpsZ - 0.78);
  group.add(gpsSign);

  // Km 2436 — Điểm cuối Đường Hồ Chí Minh stone milestone beside GPS 0001
  addBox(graniteParts, 0.92, 1.65, 0.36, -3.1, deckY + 0.95, gpsZ - 0.4);
  const kmSign = createSignagePlaqueMesh(
    { text: 'KM 2436', subText: 'ĐƯỜNG HỒ CHÍ MINH', width: 1.05, height: 0.68, style: 'stone', motifSeed: 2436 },
    ctx
  );
  kmSign.rotation.y = Math.PI;
  kmSign.position.set(-3.1, deckY + 1.15, gpsZ - 0.60);
  group.add(kmSign);

  // [146][147][154] Boardwalk viewing benches, solar coastal lampposts & mangrove Cầu Khỉ spur trail
  for (let bz = 450; bz <= 474; bz += 8) {
    for (const side of [-1, 1]) {
      addBox(woodParts, 0.55, 0.44, 1.8, side * 3.3, deckY + 0.22, bz);
      addCyl(graniteParts, 0.05, 0.07, 3.2, 6, side * 3.85, deckY + 1.6, bz);
      addColoredBox(shipParts, '#234a78', 0.45, 0.05, 0.35, side * 3.85, deckY + 3.25, bz);
    }
  }
  // Mangrove Cầu Khỉ observation spur trail branching west into Cây Đước roots
  for (let sp = 0; sp < 5; sp++) {
    addBox(woodParts, 2.2, 0.14, 1.2, -5.0 - sp * 2.2, deckY - 0.1, 458.0);
    addCyl(woodParts, 0.10, 0.12, 3.8, 6, -5.0 - sp * 2.2, 0.1, 458.0);
  }
  // [141][148] GPS 0001 corner granite bollards & Km 2436 protective curb
  for (const bxS of [-4.2, 4.2]) {
    for (const bzS of [-4.2, 4.2]) {
      addCyl(graniteParts, 0.16, 0.20, 0.85, 6, bxS, deckY + 0.42, gpsZ + bzS);
    }
  }
  addBox(graniteParts, 1.45, 0.24, 0.85, -3.1, deckY + 0.12, gpsZ - 0.4);

  // [143][144] Cột Cờ Hà Nội tại Mũi Cà Mau entrance stairs & bronze relief panels (36m-tall at (20, 474))
  addBox(graniteParts, 4.4, 1.1, 2.2, 20.0, ctx.getHeight(20.0, 474.0) + 0.55, 467.8);
  addColoredBox(shipParts, '#7a5228', 2.4, 1.2, 0.14, 20.0, ctx.getHeight(20.0, 474.0) + 1.6, 468.25);
  const fcx = 20.0;
  const fcz = 474.0;
  const fcy = ctx.getHeight(fcx, fcz);
  const brickFlagParts: THREE.BufferGeometry[] = [];
  const flagVoidParts: THREE.BufferGeometry[] = [];
  const tierSpecs: Array<[number, number, number]> = [
    [11.4, 3.2, fcy + 1.1],
    [8.2, 2.8, fcy + 4.1],
    [5.4, 2.4, fcy + 6.7]
  ];
  for (let t = 0; t < tierSpecs.length; t++) {
    const [tw, th, ty] = tierSpecs[t];
    addBox(brickFlagParts, tw, th, tw, fcx, ty, fcz);
    // Low brick parapet framing each stepped terrace deck
    const topY = ty + th * 0.5 + 0.32;
    const half = tw * 0.5 - 0.16;
    for (const s of [-1, 1]) {
      addBox(brickFlagParts, tw, 0.62, 0.30, fcx, topY, fcz + s * half);
      addBox(brickFlagParts, 0.30, 0.62, tw, fcx + s * half, topY, fcz);
    }
    // Arched masonry portal on cardinal front/side faces of each base tier!
    const archW = Math.max(1.4, tw * 0.24);
    const archH = th * 0.72;
    const portalWall = createArchedWallGeometry(archW + 1.2, th * 0.88, 0.45, archW, archH);
    portalWall.translate(fcx, ty - th * 0.48, fcz - tw * 0.5 - 0.18);
    brickFlagParts.push(portalWall);
    addBox(flagVoidParts, archW * 0.86, archH * 0.84, 0.42, fcx, ty - th * 0.48 + archH * 0.42, fcz - tw * 0.5 - 0.04);
  }
  // Octagonal brick shaft + rosette ventilation windows + top octagonal watch-lantern!
  addCyl(brickFlagParts, 1.85, 2.55, 16.5, 8, fcx, fcy + 16.1, fcz);
  for (let rv = 0; rv < 5; rv++) {
    const ry = fcy + 10.2 + rv * 2.65;
    const ra = rv * (Math.PI * 0.5);
    const rDist = THREE.MathUtils.lerp(2.35, 1.90, rv / 4);
    const rx = fcx + Math.cos(ra) * rDist;
    const rz = fcz + Math.sin(ra) * rDist;
    const ring = new THREE.TorusGeometry(0.32, 0.07, 5, 8);
    ring.rotateY(-ra + Math.PI * 0.5);
    ring.translate(rx, ry, rz);
    graniteParts.push(ring);
    const hole = new THREE.CylinderGeometry(0.26, 0.26, 0.35, 8);
    hole.rotateZ(Math.PI * 0.5);
    hole.rotateY(-ra);
    hole.translate(rx, ry, rz);
    flagVoidParts.push(hole);
  }
  addCyl(brickFlagParts, 2.35, 2.35, 1.8, 8, fcx, fcy + 25.1, fcz);
  addCyl(graniteParts, 0.14, 0.22, 10.2, 8, fcx, fcy + 31.0, fcz);
  const cmFlagMaterial = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 0.45, showStar: true }).material
    : (() => {
      const res = createWavingSilkFlagMaterial({ waveScale: 0.45, showStar: true });
      ctx.extraMaterials.push(res.material);
      ctx.foliageWindUniforms.push(res.uniforms);
      return res.material;
    })();
  const cmFlagGeo = new THREE.PlaneGeometry(5.2, 3.4, 14, 6);
  cmFlagGeo.translate(2.6, 0, 0);
  const cmFlagMesh = new THREE.Mesh(cmFlagGeo, cmFlagMaterial);
  cmFlagMesh.position.set(fcx, fcy + 34.4, fcz);
  group.add(cmFlagMesh);

  const cmFlagBrickMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(brickFlagParts), 2.2),
    ctx.materials.weatheredImperialBrick ?? ctx.materials.chamBrick
  );
  cmFlagBrickMesh.name = 'MuiCaMauHanoiFlagTower';
  cmFlagBrickMesh.castShadow = true;
  cmFlagBrickMesh.receiveShadow = true;
  group.add(
    cmFlagBrickMesh,
    makeMergedMesh('MuiCaMauFlagTowerVoids', flagVoidParts, ctx.materials.darkVoid, false, false)
  );

  // 3. Iconic 18m-Long Con Tàu Mũi Cà Mau Prow & Sculpted White Concrete Sail Monument at (0, 491) (ref 35 & 101)
  const shipZ = 491.0;
  // FIX CM-05: Bright granite paving plaza & red-brick-curbed manicured tropical garden beds flanking Con Tàu Mũi Cà Mau (ref 35 & 101!)
  addBox(graniteParts, 20.5, 0.16, 20.5, 0, deckY + 0.08, shipZ);
  for (const sx of [-7.6, 7.6]) {
    addColoredBox(shipParts, '#a44634', 2.4, 0.38, 13.5, sx, deckY + 0.28, shipZ);
    addColoredBox(shipParts, '#387832', 2.0, 0.52, 13.0, sx, deckY + 0.56, shipZ);
    for (let fl = -2; fl <= 2; fl++) {
      addColoredSphere(shipParts, fl % 2 === 0 ? '#e64242' : '#f2c230', 0.36, 5, 4, sx, deckY + 0.92, shipZ + fl * 2.4);
    }
  }
  // Deep masonry pedestal with sky-blue wave trim grounded to y = -2.0m & boarding steps on North stern
  addColoredBox(shipParts, '#c6bfb0', 9.2, 4.0, 17.5, 0, 0.0, shipZ);
  addColoredBox(shipParts, '#5fa8c9', 9.6, 0.58, 18.0, 0, 2.08, shipZ);
  for (let st = 0; st < 5; st++) {
    addColoredBox(shipParts, '#cfc8b8', 3.6, 0.45, 0.75, 0, deckY + 0.35 + st * 0.42, shipZ - 9.8 + st * 0.75);
  }

  // Burnt Terracotta-Orange (#a85a3b) 18.0m-long sculptural ship hull & sweeping prow pointing +Z south
  const hullGeo = new THREE.BoxGeometry(7.6, 3.8, 18.0, 8, 4, 16);
  const hPos = hullGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    const z = hPos.getZ(i);
    const tz = Math.max(-1, Math.min(1, z / 9.0));
    const ty = Math.max(0, Math.min(1, (y + 1.9) / 3.8));
    const prowTaper = tz > 0 ? Math.max(0.05, 1.0 - Math.pow(tz, 1.45)) : 0.82 + 0.18 * (1.0 + tz);
    const flare = 0.55 + 0.45 * ty;
    const prowLift = tz > 0 ? 3.2 * Math.pow(tz, 2.05) : 0.0;
    x *= prowTaper * flare;
    y += prowLift + deckY + 2.1;
    hPos.setXYZ(i, x, y, z + shipZ);
  }
  hullGeo.computeVertexNormals();
  shipParts.push(colorizeGeometry(hullGeo, '#a85a3b'));

  // Sky-Blue (#5fa8c9) Sculpted Gunwale Rim & Sweeping Wave Trim along both sides of hull!
  const gunwaleGeo = new THREE.BoxGeometry(7.85, 0.38, 18.1, 4, 2, 16);
  const gPos = gunwaleGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    let x = gPos.getX(i);
    let y = gPos.getY(i);
    const z = gPos.getZ(i);
    const tz = Math.max(-1, Math.min(1, z / 9.0));
    const prowTaper = tz > 0 ? Math.max(0.05, 1.0 - Math.pow(tz, 1.45)) : 0.82 + 0.18 * (1.0 + tz);
    const prowLift = tz > 0 ? 3.2 * Math.pow(tz, 2.05) : 0.0;
    x *= prowTaper;
    y += prowLift + deckY + 4.05;
    gPos.setXYZ(i, x, y, z + shipZ);
  }
  gunwaleGeo.computeVertexNormals();
  shipParts.push(colorizeGeometry(gunwaleGeo, '#5fa8c9'));

  // [142][149][150] Sculpted anchor, ship's wheel & wave-deflector coping on Con Tàu Mũi Cà Mau
  addBox(graniteParts, 0.45, 1.15, 0.22, -2.2, deckY + 3.4, shipZ + 6.2); // starboard anchor
  addBox(graniteParts, 0.95, 0.22, 0.22, -2.2, deckY + 2.9, shipZ + 6.2);
  addColoredCylinder(shipParts, '#d4a638', 0.45, 0.45, 0.12, 8, 0, deckY + 5.2, shipZ - 3.6, 0, Math.PI * 0.5, 0); // helm wheel

  // [151][152][153][159][160] Giant Terracotta Ca Mau Mud Crab Monument, Đền Thờ Lạc Long Quân, Đất Mũi Stilt Restaurant & Hòn Khoai Finder
  // Giant sculpted Ca Mau Crab (*Biểu tượng Cua Cà Mau*) on east plaza (15.5, 492) — granite pier grounded to seabed (-2.5m) + walkway link!
  const crabX = 15.5;
  const crabZ = 492.0;
  addBox(graniteParts, 5.2, deckY + 2.8, 5.2, crabX, (deckY + 0.55 - 2.25) * 0.5, crabZ);
  addBox(woodParts, 4.2, 0.28, 3.6, 12.2, deckY, crabZ);
  addColoredSphere(shipParts, '#c43e22', 1.55, 10, 6, crabX, deckY + 1.35, crabZ, 1.25, 0.55, 0.95);
  for (const side of [-1, 1]) {
    addColoredSphere(shipParts, '#d64c2a', 0.58, 7, 5, crabX + side * 1.65, deckY + 1.65, crabZ - 1.15, 1.3, 0.75, 0.85);
    for (let leg = 0; leg < 3; leg++) {
      addColoredCylinder(shipParts, '#b8381e', 0.10, 0.14, 1.45, 5, crabX + side * 1.75, deckY + 0.95, crabZ - 0.15 + leg * 0.55, 0, 0, side * 0.65);
    }
  }
  // Đền Thờ Lạc Long Quân & Tượng Mẹ Âu Cơ curved-roof coastal pavilion (-16.5, 492) — grounded deep to seabed (-2.5m) + walkway link!
  const llqX = -16.5;
  const llqZ = 492.0;
  addBox(graniteParts, 7.2, deckY + 2.9, 6.6, llqX, (deckY + 0.65 - 2.25) * 0.5, llqZ);
  addBox(woodParts, 4.4, 0.28, 3.8, -12.4, deckY, llqZ);
  for (const px of [-2.4, 2.4]) {
    for (const pz of [-2.2, 2.2]) {
      addColoredCylinder(shipParts, '#9c241c', 0.16, 0.18, 3.2, 7, llqX + px, deckY + 2.2, llqZ + pz);
    }
  }
  const llqRoof = createVietnameseCurvedRoofGeometry(7.6, 7.0, 2.4, 0.5, 1.85, 0.34);
  llqRoof.translate(llqX, deckY + 3.8, llqZ);
  shipParts.push(colorizeGeometry(llqRoof, '#a83628'));
  // Đất Mũi stilt-house seafood restaurant (*nhà hàng thủy tạ*) at (-16.5, 474) with 6 full-height timber stilts from seabed (-2.5m) to roof eaves!
  addBox(woodParts, 8.6, 0.24, 6.8, -16.5, deckY + 0.1, 474.0);
  for (const rxOff of [-3.8, 0, 3.8]) {
    for (const rzOff of [-2.9, 2.9]) {
      addCyl(woodParts, 0.14, 0.18, deckY + 5.4, 6, -16.5 + rxOff, (deckY + 2.9 - 2.5) * 0.5, 474.0 + rzOff);
    }
  }
  const restCmRoof = createHippedRoofGeometry(9.4, 7.6, 6.8, 0.4, 1.6);
  restCmRoof.translate(-16.5, deckY + 2.8, 474.0);
  shipParts.push(colorizeGeometry(restCmRoof, '#2b6a8a'));
  // Hòn Khoai granite direction-finder plinth at south terrace edge
  addCyl(graniteParts, 0.48, 0.55, 1.15, 8, 6.5, deckY + 0.58, 500.5);

  // Authentic Sharp Swept Triangular White Concrete Sail Monument (#f2ede2) with Deep Concave Cutout Arch at Stern Foot!
  const sailShape = new THREE.Shape();
  sailShape.moveTo(-4.8, 0);
  sailShape.quadraticCurveTo(-3.4, 8.6, 0.2, 16.8); // sharp swept leading edge to high apex
  sailShape.lineTo(1.2, 15.8);
  sailShape.quadraticCurveTo(3.8, 8.4, 4.9, 1.8); // sweeping trailing edge toward stern
  // Deep concave cutout arch at the stern foot (ref 101_mui_ca_mau_con_tau_gps0001.jpg)
  sailShape.quadraticCurveTo(2.4, 3.6, 0.4, 0.0);
  sailShape.closePath();

  const sailGeo = new THREE.ExtrudeGeometry(sailShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2
  });
  sailGeo.translate(0, 0, -0.36);
  sailGeo.rotateY(Math.PI * 0.5);
  sailGeo.translate(0, deckY + 4.4, shipZ - 0.6);
  shipParts.push(colorizeGeometry(sailGeo, '#f2ede2'));

  // 4 Shortened Raised Horizontal White Relief Tabs toward trailing edge of concrete sail (NEVER cutting across "MŨI CÀ MAU" text — ref 35, 101!)
  const ribSpecs: Array<[number, number, number]> = [
    [deckY + 7.4, 1.85, shipZ - 2.15],
    [deckY + 10.2, 1.65, shipZ - 2.05],
    [deckY + 13.0, 1.40, shipZ - 1.95],
    [deckY + 15.8, 1.15, shipZ - 1.85]
  ];
  for (const [ry, rLen, rz] of ribSpecs) {
    addColoredBox(shipParts, '#fbf8f0', 0.96, 0.24, rLen, 0, ry, rz);
  }

  // Waving Vietnam Flag atop Sail Peak + Readable Red "MŨI CÀ MAU" Plaques Facing Outward on BOTH Sides of Sail!
  const sailPeakFlagMat = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 0.25, showStar: true }).material
    : (() => {
      const res = createWavingSilkFlagMaterial({ waveScale: 0.25, showStar: true });
      ctx.extraMaterials.push(res.material);
      ctx.foliageWindUniforms.push(res.uniforms);
      return res.material;
    })();
  const spFlagGeo = new THREE.PlaneGeometry(3.0, 2.0, 10, 4);
  spFlagGeo.translate(1.5, 0, 0);
  const spFlagMesh = new THREE.Mesh(spFlagGeo, sailPeakFlagMat);
  spFlagMesh.position.set(0, deckY + 22.0, shipZ - 0.6);
  group.add(spFlagMesh);

  // FIXED P0: Mount red "MŨI CÀ MAU" lettering correctly facing OUTWARD on BOTH West (-X) and East (+X) sail faces!
  for (const sx of [-1, 1]) {
    const conTauSign = createSignagePlaqueMesh(
      {
        text: 'MŨI CÀ MAU',
        subText: '8°37\'30" Bắc 104°43\' Đông',
        width: 4.3,
        height: 1.55,
        style: 'stone',
        bgColor: '#f2ede2',
        textColor: '#b82018',
        borderColor: '#f2ede2',
        motifSeed: 1010
      },
      ctx
    );
    conTauSign.name = sx < 0 ? 'MuiCaMauSailSignWest' : 'MuiCaMauSailSignEast';
    conTauSign.rotation.y = sx < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    conTauSign.position.set(sx * 0.48, deckY + 11.6, shipZ - 0.5);
    group.add(conTauSign);
  }

  // 4. 64 Arching-Root Coastal Mangrove Trees (*Cây Đước*) + Dark Tidal Mudflats & Pneumatophore Breathing Roots (*Rễ Thở*)!
  const mangBarkParts: THREE.BufferGeometry[] = [];
  const mangLeafParts: THREE.BufferGeometry[] = [];
  const randMang = mulberry32(44109);
  let mangCount = 0;
  for (let a = 0; a < 220 && mangCount < 64; a++) {
    const side = a % 2 === 0 ? -1 : 1;
    const mx = side * (6.8 + randMang() * 24.0);
    const mz = 445.0 + randMang() * 58.0;
    // Phase 1 Fix: Keep ALL buildings, museums, restaurants, watchtower, pavilions & monuments cleanly clear of mangroves!
    if (Math.hypot(mx - fcx, mz - fcz) < 11.0) continue;
    if (Math.hypot(mx, mz - 491.0) < 13.0) continue;
    if (Math.hypot(mx - 11.5, mz - 452.0) < 8.5) continue; // Ecology Museum
    if (Math.hypot(mx + 16.5, mz - 463.5) < 6.5) continue; // Watchtower
    if (Math.hypot(mx + 16.5, mz - 474.0) < 8.0) continue; // Stilt Restaurant #1
    if (Math.hypot(mx + 27.2, mz - 474.0) < 7.5) continue; // Stilt Restaurant #2
    if (Math.hypot(mx + 16.5, mz - 492.0) < 8.0) continue; // Đền Lạc Long Quân
    if (Math.hypot(mx - 15.5, mz - 492.0) < 7.5) continue; // Ca Mau Mud Crab
    if (Math.hypot(mx + 5.6, mz - 456.0) < 5.5) continue; // Rest Pavilion W
    if (Math.hypot(mx - 5.6, mz - 476.0) < 5.5) continue; // Rest Pavilion E
    if (Math.hypot(mx - 31.7, mz - 480.0) < 5.5) continue; // Oyster Watch-Hut
    if (Math.hypot(mx + 32.0, mz - 484.0) < 6.5) continue; // Dried-Shrimp Pier
    if (Math.hypot(mx - (fcx + 10.0), mz - (fcz + 4.0)) < 6.0) continue; // Drum Pavilion
    if (Math.hypot(mx + 10.5, mz - 468.0) < 8.5) continue; // Keep POI 46 boardwalk camera corridor unobstructed
    if (mx > -14.0 && mx < 6.0 && mz > 466.0 && mz < 484.0) continue; // Keep clear sightline to GPS 0001 & Con Tàu
    const m = createMangroveTreeParts(mx, 0.25, mz, 0.85 + randMang() * 0.45, 300 + a);
    mangBarkParts.push(...m.barkParts);
    mangLeafParts.push(...m.leafParts);
    // Dark alluvial tidal mudflat mound + spiky pneumatophore breathing roots (*rễ thở*) poking through mud (ref 102)
    if (mangCount % 2 === 0) {
      const mud = new THREE.CylinderGeometry(1.75 + randMang() * 0.9, 2.35 + randMang() * 1.1, 0.36, 9);
      mud.translate(mx, -0.04, mz);
      shipParts.push(colorizeGeometry(mud, '#463d34'));
      for (let br = 0; br < 6; br++) {
        const ba = (br / 6) * Math.PI * 2 + randMang() * 0.5;
        const bd = 0.85 + randMang() * 1.15;
        addCyl(mangBarkParts, 0.018, 0.036, 0.55 + randMang() * 0.35, 5, mx + Math.cos(ba) * bd, 0.24, mz + Math.sin(ba) * bd);
      }
    }
    mangCount++;
  }
  // [155][156][157] Offshore coastal tetrapod wave-breakers, crab-trap stakes & 2 additional thatched-canopy Vỏ Lãi boats
  for (let s = -4; s <= 4; s++) {
    addBox(graniteParts, 4.8, 1.35, 1.2, s * 6.2, 0.45, 512.0 + Math.abs(s) * 0.6);
    addCyl(graniteParts, 0.25, 0.42, 0.95, 4, s * 6.2 + 1.8, 0.62, 513.4);
  }
  for (const [tx, tz] of [[-13, 466], [-11, 468], [13, 464], [15, 467]]) {
    addCyl(woodParts, 0.04, 0.05, 1.8, 4, tx, 0.5, tz);
  }
  for (const [vx, vz, vyaw] of [
    [-22.0, 518.0, 0.32],
    [24.0, 516.0, -0.38]
  ]) {
    const vlLen = 8.4;
    const vlBeam = 1.45;
    const vlHull = new THREE.BoxGeometry(vlBeam, 0.52, vlLen, 4, 2, 12);
    const vp = vlHull.attributes.position;
    for (let i = 0; i < vp.count; i++) {
      let x = vp.getX(i);
      let y = vp.getY(i);
      const z = vp.getZ(i);
      const tz = z / (vlLen * 0.5);
      const planW = Math.pow(Math.max(0.05, 1.0 - Math.pow(Math.abs(tz), 1.75)), 0.62);
      const sheer = 0.32 * Math.pow(Math.abs(tz), 2.1);
      x *= planW;
      y += sheer + 0.16;
      vp.setXYZ(i, x, y, z);
    }
    vlHull.computeVertexNormals();
    vlHull.rotateY(vyaw);
    vlHull.translate(vx, 0.04, vz);
    shipParts.push(colorizeGeometry(vlHull, '#2972a6'));
    // Wooden gunwale benches & long-tail motor shaft on each Vỏ Lãi
    addColoredBox(shipParts, '#7a4d28', 0.95, 0.08, 0.32, vx, 0.46, vz, vyaw);
    addColoredCylinder(shipParts, '#b8bec4', 0.028, 0.028, 2.6, 5, vx - Math.sin(vyaw) * 4.5, 0.36, vz - Math.cos(vyaw) * 4.5, vyaw, Math.PI * 0.5 + 0.22, 0);
  }
  // Dense coastal mangrove backdrop curving behind Con Tàu Mũi Cà Mau (matching 35_mui_ca_mau.jpg!)
  const backdropMangroves: Array<[number, number, number]> = [
    [-22.0, 502.5, 1.18], [-14.5, 504.5, 1.12], [-7.5, 506.0, 1.05],
    [8.5, 505.5, 1.10], [15.5, 504.0, 1.18], [23.0, 501.5, 1.15],
    [29.5, 495.0, 1.20], [32.0, 486.0, 1.12], [28.0, 463.0, 1.15],
    [-26.0, 486.0, 1.16], [-24.0, 464.0, 1.10], [14.5, 498.5, 1.08]
  ];
  for (let bm = 0; bm < backdropMangroves.length; bm++) {
    const [bmx, bmz, bmSc] = backdropMangroves[bm];
    const m = createMangroveTreeParts(bmx, 0.25, bmz, bmSc, 900 + bm * 13);
    mangBarkParts.push(...m.barkParts);
    mangLeafParts.push(...m.leafParts);
  }
  const mangLeafMat = ctx.materialLib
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
  if (!ctx.materialLib) ctx.extraMaterials.push(mangLeafMat);
  group.add(
    makeMergedMesh('MuiCaMauMangroveRootsAndTrunks', mangBarkParts, ctx.materials.bark, false, true),
    makeMergedMesh('MuiCaMauMangroveCanopies', mangLeafParts, mangLeafMat, false, true)
  );

  const conTauMat = ctx.materialLib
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
  if (!ctx.materialLib) ctx.extraMaterials.push(conTauMat);

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (341–360) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW2Wood: THREE.BufferGeometry[] = [];
  const cmW2Granite: THREE.BufferGeometry[] = [];
  const cmW2Ship: THREE.BufferGeometry[] = [];

  // [341] Mũi Cà Mau Mangrove Ecology Museum (Nhà Trưng Bày Sinh Thái Rừng Ngập Mặn) flanking boardwalk entry
  const musX = 11.5;
  const musZ = 452.0;
  addBox(cmW2Wood, 9.2, 0.26, 7.2, musX, deckY, musZ);
  for (const ox of [-4.0, 4.0]) {
    for (const oz of [-3.0, 3.0]) {
      addCyl(cmW2Wood, 0.16, 0.18, 4.2, 6, musX + ox, 0.1, musZ + oz);
    }
  }
  addColoredBox(cmW2Ship, '#e6dfd0', 8.2, 3.2, 6.2, musX, deckY + 1.72, musZ);
  // Corner timber pilasters, dark eave fascia & multi-facade recessed gallery windows
  for (const px of [-4.08, 4.08]) {
    for (const pz of [-3.08, 3.08]) {
      addBox(cmW2Wood, 0.24, 3.3, 0.24, musX + px, deckY + 1.74, musZ + pz);
    }
  }
  addBox(cmW2Wood, 8.5, 0.22, 6.5, musX, deckY + 3.28, musZ);
  addColoredBox(cmW2Ship, '#243a4d', 6.4, 1.5, 0.18, musX - 4.15, deckY + 1.85, musZ);
  addColoredBox(cmW2Ship, '#243a4d', 0.18, 1.5, 4.2, musX + 4.15, deckY + 1.85, musZ);
  for (const wz of [-3.14, 3.14]) {
    for (const wx of [-2.4, 0.0, 2.4]) {
      addBox(cmW2Wood, 1.65, 1.55, 0.14, musX + wx, deckY + 1.85, musZ + wz);
      addColoredBox(cmW2Ship, '#243a4d', 1.42, 1.32, 0.18, musX + wx, deckY + 1.85, musZ + wz);
    }
  }
  const musRoof = createHippedRoofGeometry(10.2, 8.2, 6.4, 0.6, 1.85);
  musRoof.translate(musX, deckY + 3.28, musZ);
  cmW2Ship.push(colorizeGeometry(musRoof, '#2b6a8a'));

  // [342] Coastal Wooden Mangrove Watchtower (Đài Quan Sát Đất Mũi — Phase 1 Fix: moved to (-16.5, 463.5) clear of Spur Viewing Platform!)
  const wtX = -16.5;
  const wtZ = 463.5;
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(cmW2Wood, 0.14, 0.18, 15.6, 6, wtX + ox, 6.0, wtZ + oz);
    }
  }
  for (const ty of [4.2, 8.2, 12.2]) {
    addBox(cmW2Wood, 4.2, 0.22, 4.2, wtX, ty, wtZ);
  }
  const cmWtRoof = createHippedRoofGeometry(5.2, 5.2, 0.4, 0.4, 1.55);
  cmWtRoof.translate(wtX, 13.8, wtZ);
  cmW2Ship.push(colorizeGeometry(cmWtRoof, '#9c3628'));

  // [343] GPS 0001 Monument perimeter bronze chain-railings linking 4 corner bollards
  for (const s of [-4.2, 4.2]) {
    addColoredBox(cmW2Ship, '#8c6828', 8.4, 0.06, 0.06, 0, deckY + 0.68, gpsZ + s);
    addColoredBox(cmW2Ship, '#8c6828', 0.06, 0.06, 8.4, s, deckY + 0.68, gpsZ);
  }
  // [344] Hanoi Flag Tower bronze plaque gallery & ceremonial red-carpet entrance steps
  addColoredBox(cmW2Ship, '#a8241e', 2.4, 0.06, 2.6, fcx, fcy + 1.14, 467.8);
  for (const sx of [-3.2, 3.2]) {
    addColoredBox(cmW2Ship, '#7a5228', 1.4, 0.85, 0.12, fcx + sx, fcy + 1.4, 468.25);
  }
  // [345][346] Đền Thờ Lạc Long Quân interior altar + bronze drums & Monumental Tượng Mẹ Âu Cơ sculpture
  addBox(cmW2Wood, 2.4, 0.92, 0.95, llqX, deckY + 1.12, llqZ + 1.2);
  addColoredCylinder(cmW2Ship, '#7a5426', 0.36, 0.36, 0.55, 6, llqX - 1.8, deckY + 0.95, llqZ + 0.8);
  addColoredCylinder(cmW2Ship, '#7a5426', 0.36, 0.36, 0.55, 6, llqX + 1.8, deckY + 0.95, llqZ + 0.8);
  // Tượng Mẹ Âu Cơ granite-pedestal sculpture beside Đền Thờ Lạc Long Quân (foundation grounded to seabed!)
  addBox(cmW2Granite, 2.4, deckY + 3.6, 2.4, llqX, (deckY + 1.35 - 2.25) * 0.5, llqZ - 5.2);
  addCyl(cmW2Granite, 0.42, 0.62, 2.65, 6, llqX, deckY + 2.68, llqZ - 5.2);
  // [347] Ca Mau Mud Crab Monument perimeter stone bench ring & bilingual info plaque
  for (const side of [-3.2, 3.2]) {
    addBox(cmW2Granite, 0.55, 0.45, 2.2, crabX + side, deckY + 0.24, crabZ);
  }
  addBox(cmW2Granite, 1.1, 1.05, 0.28, crabX, deckY + 0.52, crabZ - 3.2);
  // [348][349][358] Stilt-House Seafood Restaurant tables/stools, live-crab holding cages & mudflat boat-landing steps
  for (const tx of [-18.5, -14.5]) {
    addBox(cmW2Wood, 1.5, 0.76, 1.0, tx, deckY + 0.58, 474.0);
    addColoredBox(cmW2Ship, '#2678b5', 0.38, 0.42, 0.38, tx, deckY + 0.40, 475.1);
  }
  addBox(cmW2Wood, 1.4, 0.65, 1.4, -20.5, 0.35, 474.0); // crab holding cage
  addBox(cmW2Wood, 1.6, 0.18, 3.2, -16.5, 1.1, 479.0, 0, 0.38, 0); // boat-landing steps
  // [350] Mangrove ecology spur trail end viewing platform (grounded on 4 pilings)
  addBox(cmW2Wood, 3.6, 0.20, 3.6, -16.5, deckY - 0.1, 458.0);
  addBox(cmW2Wood, 0.12, 0.95, 3.6, -18.2, deckY + 0.42, 458.0);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cmW2Wood, 0.10, 0.12, deckY + 2.0, 5, -16.5 + ox, (deckY - 2.1) * 0.5, 458.0 + oz);
    }
  }
  // [351][352] Seaward concrete embankment breakwater promenade & tidal-gauge wind-vane mast
  addBox(cmW2Granite, 26.0, 0.45, 2.6, 0, 1.25, 510.2);
  addCyl(cmW2Granite, 0.08, 0.12, 6.2, 5, 26.0, 3.4, 512.0);
  addColoredBox(cmW2Ship, '#e64232', 0.95, 0.18, 0.08, 26.0, 6.3, 512.0);
  // [353][354] Con Tàu Mũi Cà Mau gangway handrails, life-ring buoys & bow-wave white foam crest
  for (const sx of [-1.85, 1.85]) {
    addBox(cmW2Wood, 0.10, 0.85, 3.6, sx, deckY + 1.45, shipZ - 8.2);
    addColoredCylinder(cmW2Ship, '#e85a24', 0.32, 0.32, 0.12, 6, sx * 1.9, deckY + 3.8, shipZ - 2.0, 0, 0, Math.PI * 0.5);
  }
  addColoredCone(cmW2Ship, '#f4f6f8', 2.4, 1.2, 6, 0, deckY + 1.8, shipZ + 9.2);
  // [355] Southern viewing terrace brass coastal binoculars overlooking Hòn Khoai Island
  for (const bxB of [-4.5, 4.5]) {
    addCyl(cmW2Granite, 0.07, 0.10, 1.35, 5, bxB, deckY + 0.68, 501.2);
    addColoredBox(cmW2Ship, '#d4a638', 0.26, 0.16, 0.42, bxB, deckY + 1.42, 501.2);
  }
  // [356] Traditional Cà Mau Đáy Hàng Khơi tidal stake-net fishing rig in western mudflat
  for (const ox of [-26.0, -22.0]) {
    addCyl(cmW2Wood, 0.06, 0.08, 3.4, 5, ox, 1.4, 488.0);
  }
  addBox(cmW2Wood, 4.2, 0.08, 0.08, -24.0, 2.8, 488.0);
  // [357] Boardwalk Entry Welcome Archway at z = 444
  for (const sx of [-4.1, 4.1]) {
    addCyl(cmW2Wood, 0.18, 0.22, 4.8, 6, sx, deckY + 2.2, 445.2);
  }
  addColoredBox(cmW2Ship, '#b82820', 8.8, 0.85, 0.32, 0, deckY + 4.45, 445.2);
  // [359][360] Granite coastal km marker, solar weather station & coastal flower planter boxes near Flag Tower
  addBox(cmW2Granite, 0.72, 1.15, 0.32, fcx - 8.5, fcy + 0.58, 468.0);
  addCyl(cmW2Granite, 0.05, 0.07, 2.6, 5, fcx + 8.5, fcy + 1.3, 468.0);
  addColoredBox(cmW2Ship, '#234a78', 0.65, 0.06, 0.45, fcx + 8.5, fcy + 2.65, 468.0);
  for (const sx of [-4.2, 4.2]) {
    addBox(cmW2Granite, 1.8, 0.48, 0.85, fcx + sx, fcy + 0.24, 464.5);
    addColoredCone(cmW2Ship, '#d83878', 0.45, 0.55, 5, fcx + sx, fcy + 0.72, 464.5);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (721–746) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW3Wood: THREE.BufferGeometry[] = [];
  const cmW3Granite: THREE.BufferGeometry[] = [];
  const cmW3Ship: THREE.BufferGeometry[] = [];

  // [721] 2 Elevated Mangrove Boardwalk Rest Pavilions (Chòi Nghỉ Rừng Đước) with pilings grounded to -2.0m seabed
  for (const [px, pz] of [[-5.6, 456.0], [5.6, 476.0]]) {
    addBox(cmW3Wood, 4.4, 0.22, 4.4, px, deckY, pz);
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.8, 1.8]) {
        addCyl(cmW3Wood, 0.10, 0.12, deckY + 5.0, 5, px + ox, (deckY + 3.0 - 2.0) * 0.5, pz + oz);
      }
    }
    const pvR = createHippedRoofGeometry(5.2, 5.2, 0.6, 0.6, 1.35);
    pvR.translate(px, deckY + 3.0, pz);
    cmW3Ship.push(colorizeGeometry(pvR, '#9e3b2a'));
    addBox(cmW3Wood, 2.2, 0.45, 0.52, px, deckY + 0.34, pz);
  }
  // [722][723][724] Tidal Oyster & Blood-Cockle Farm (Bãi Nuôi Hàu & Sò Huyết) + Watch-Hut on tall stilts + Harvest Vỏ Lãi skiff
  const oyX = 24.5;
  const oyZ = 478.0;
  for (let gx = 0; gx < 4; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const sxO = oyX - 4.5 + gx * 3.0;
      const szO = oyZ - 4.5 + gz * 3.0;
      addCyl(cmW3Wood, 0.05, 0.07, 2.8, 5, sxO, 0.2, szO); // grounded bamboo oyster stake
    }
    addBox(cmW3Wood, 9.6, 0.08, 0.08, oyX, 1.25, oyZ - 4.5 + gx * 3.0);
  }
  // Oyster farm watch-hut (Chòi Canh Hàu) on 4 tall grounded pilings
  const ohX = oyX + 7.2;
  const ohZ = oyZ + 2.0;
  for (const ox of [-1.4, 1.4]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cmW3Wood, 0.09, 0.11, 6.2, 5, ohX + ox, 1.3, ohZ + oz);
    }
  }
  addBox(cmW3Wood, 3.2, 0.18, 3.2, ohX, 2.2, ohZ);
  const ohR = createHippedRoofGeometry(3.8, 3.8, 0.5, 0.5, 1.1);
  ohR.translate(ohX, 4.35, ohZ);
  cmW3Ship.push(colorizeGeometry(ohR, '#2c6b8e'));
  // Moored oyster harvest Vỏ Lãi skiff
  addColoredBox(cmW3Ship, '#266c9e', 1.15, 0.38, 5.2, oyX - 6.5, 0.18, oyZ + 4.5, 0.35);
  // [725][726][727][728][729][744][745] GPS 0001 cardinal plaques, Km 2436 step-ring, Con Tàu promenade & captain's wheel, Flag Tower lanterns, Southernmost Stone Marker & Archway finial
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2;
    addColoredBox(cmW3Ship, '#c4962c', 0.85, 0.12, 0.45, Math.sin(ca) * 3.6, deckY + 0.08, gpsZ + Math.cos(ca) * 3.6, ca);
  }
  addCyl(cmW3Granite, 2.6, 2.8, 0.28, 8, 0, deckY + 0.14, gpsZ - 9.5); // Km 2436 step-ring
  addBox(cmW3Wood, 0.65, 1.15, 0.45, 0, deckY + 4.2, shipZ + 1.5); // Con Tàu captain's wheel pedestal
  addColoredCylinder(cmW3Ship, '#d4a638', 0.42, 0.42, 0.08, 6, 0, deckY + 4.85, shipZ + 1.2, 0, Math.PI * 0.5, 0);
  // Southernmost Land-Point Stone Marker ("ĐIỂM CỰC NAM TỔ QUỐC")
  addBox(cmW3Granite, 2.4, 2.2, 0.55, -8.5, deckY + 1.1, 500.5);
  addColoredBox(cmW3Ship, '#c82820', 1.9, 1.15, 0.60, -8.5, deckY + 1.25, 500.5);
  // Welcome Archway gilded roof-crest finial seated flush on top beam
  addColoredCone(cmW3Ship, '#d8a828', 0.35, 0.65, 5, 0, deckY + 5.15, 445.2);
  // [730][731][732][733][734][735][736][737][738][739][740][741][742][743][746] Đền Lạc Long Quân Tam Quan gate, incense tripod, Crab deck extension, 2nd Stilt Seafood Pavilion, Drying-shrimp racks, Watchtower cross-bracing, Western Beacon Tower & Pier lanterns
  for (const sx of [-2.4, 2.4]) {
    addCyl(cmW3Wood, 0.14, 0.16, deckY + 5.2, 5, llqX + sx, (deckY + 3.2 - 2.0) * 0.5, llqZ - 8.2);
  }
  addColoredBox(cmW3Ship, '#a8261e', 5.8, 0.65, 0.36, llqX, deckY + 3.35, llqZ - 8.2);
  addColoredCylinder(cmW3Ship, '#8c6428', 0.38, 0.32, 0.72, 6, llqX, deckY + 0.65, llqZ - 2.4); // bronze incense tripod
  // Second Đất Mũi Stilt Seafood Pavilion + drying-shrimp bamboo racks (Phase 1 Fix: shifted west to -27.2 clear of First Restaurant!)
  const sfX = -27.2;
  const sfZ = 474.0;
  addBox(cmW3Wood, 6.4, 0.22, 5.4, sfX, deckY, sfZ);
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-2.3, 2.3]) {
      addCyl(cmW3Wood, 0.12, 0.14, deckY + 5.2, 5, sfX + ox, (deckY + 3.2 - 2.0) * 0.5, sfZ + oz);
    }
  }
  const sfR = createHippedRoofGeometry(7.2, 6.2, 1.4, 0.6, 1.45);
  sfR.translate(sfX, deckY + 3.2, sfZ);
  cmW3Ship.push(colorizeGeometry(sfR, '#9e3826'));
  addColoredBox(cmW3Ship, '#e07a52', 2.4, 0.08, 1.4, sfX + 4.4, deckY + 0.85, sfZ + 1.5); // drying-shrimp rack
  // Red-and-white coastal navigation beacon on western breakwater spur
  addCyl(cmW3Granite, 0.85, 1.15, 2.4, 6, -24.0, 0.8, 511.5);
  addColoredCylinder(cmW3Ship, '#d43228', 0.38, 0.52, 4.8, 6, -24.0, 4.4, 511.5);
  addColoredCylinder(cmW3Ship, '#f4f4ee', 0.32, 0.38, 2.2, 6, -24.0, 7.9, 511.5);
  // Mangrove Ecology Museum entrance porch & Watchtower top binoculars
  addBox(cmW3Wood, 3.2, 0.22, 2.4, musX - 5.6, deckY, musZ);
  addColoredBox(cmW3Ship, '#d4a638', 0.28, 0.18, 0.45, wtX, 13.1, wtZ + 1.9);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1121–1146) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW4Wood: THREE.BufferGeometry[] = [];
  const cmW4Granite: THREE.BufferGeometry[] = [];
  const cmW4Ship: THREE.BufferGeometry[] = [];

  // [1121] Đất Mũi East Mangrove Eco-Walkway Loop (x = 18..28, z = 456..466) on deep seabed pilings
  addBox(cmW4Wood, 10.5, 0.20, 2.0, 22.0, deckY, 456.0);
  addBox(cmW4Wood, 2.0, 0.20, 12.0, 27.2, deckY, 461.5);
  for (const [px, pz] of [[18.0, 456.0], [27.2, 456.0], [27.2, 462.0], [27.2, 467.0]]) {
    addCyl(cmW4Wood, 0.12, 0.14, deckY + 2.4, 5, px, (deckY - 2.4) * 0.5, pz);
  }
  // [1122] Traditional Cà Mau Dried-Shrimp (Tôm Khô) Drying Pier (-32, 484) with grounded stilts & 4 crimson trays
  const dsCmX = -32.0;
  const dsCmZ = 484.0;
  addBox(cmW4Wood, 7.6, 0.22, 5.4, dsCmX, deckY, dsCmZ);
  for (const ox of [-3.4, 3.4]) {
    for (const oz of [-2.4, 2.4]) {
      addCyl(cmW4Wood, 0.12, 0.14, deckY + 2.4, 5, dsCmX + ox, (deckY - 2.4) * 0.5, dsCmZ + oz);
    }
  }
  for (let tr = 0; tr < 4; tr++) {
    addColoredBox(cmW4Ship, '#e05c38', 1.4, 0.08, 2.0, dsCmX - 2.4 + tr * 1.6, deckY + 0.85, dsCmZ);
  }
  // [1123] Hòn Khoai Offshore Lookout Deck (14, 508) & [1124][1125] Cột Cờ Hà Nội Drum Pavilion & Ceremonial Cannons
  addBox(cmW4Granite, 5.4, 2.2, 4.2, 14.0, 0.8, 508.0);
  addBox(cmW4Wood, 5.4, 0.85, 0.16, 14.0, 2.35, 510.0);
  const dpX = fcx + 10.0;
  const dpZ = fcz + 4.0;
  const dpY = ctx.getHeight(dpX, dpZ);
  addBox(cmW4Granite, 4.6, 0.52, 4.6, dpX, dpY + 0.26, dpZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addColoredCylinder(cmW4Ship, '#9c241c', 0.14, 0.16, 3.4, 5, dpX + ox, dpY + 2.05, dpZ + oz);
    }
  }
  const dpR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
  dpR.translate(dpX, dpY + 3.70, dpZ);
  cmW4Ship.push(colorizeGeometry(dpR, '#a83628'));
  addColoredCylinder(cmW4Ship, '#b82820', 0.58, 0.58, 1.05, 6, dpX, dpY + 1.65, dpZ, 0, Math.PI * 0.5, 0);
  for (const sx of [-5.5, 5.5]) {
    addBox(cmW4Granite, 1.6, 0.65, 1.2, fcx + sx, fcy + 0.32, fcz - 7.5);
    addColoredCylinder(cmW4Ship, '#5a4426', 0.14, 0.22, 2.2, 6, fcx + sx, fcy + 0.92, fcz - 7.5, 0, Math.PI * 0.5, 0);
  }
  // [1126–1146] Con Tàu Floodlights, Mangrove Nursery Beds (-12, 448), Stilt Restaurant Link, Ba Khía Kiosk (10.5, 445) & East Tidal Beacon (30, 514)
  addBox(cmW4Wood, 4.8, 0.22, 2.4, -21.8, deckY, 474.0); // link bridge between stilt restaurants
  addBox(cmW4Wood, 5.2, 0.45, 3.2, -12.0, 0.45, 448.0); // mangrove nursery bed
  addColoredBox(cmW4Ship, '#2f7a2e', 4.6, 0.42, 2.6, -12.0, 0.85, 448.0);
  // Souvenir & Ba Khía Kiosk (10.5, 445) on grounded stilts
  addBox(cmW4Wood, 4.4, 0.22, 3.6, 10.5, deckY, 445.0);
  for (const ox of [-1.9, 1.9]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(cmW4Wood, 0.09, 0.11, deckY + 4.6, 5, 10.5 + ox, (deckY + 2.8 - 1.8) * 0.5, 445.0 + oz);
    }
  }
  const bkR = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bkR.translate(10.5, deckY + 2.75, 445.0);
  cmW4Ship.push(colorizeGeometry(bkR, '#2b6a8a'));
  // East Tidal-Depth Marker Tower (30, 514) & North Boardwalk Twin Flagpoles
  addCyl(cmW4Granite, 0.85, 1.15, 2.2, 6, 30.0, 0.7, 514.0);
  addColoredCylinder(cmW4Ship, '#d43228', 0.32, 0.45, 4.6, 6, 30.0, 4.1, 514.0);
  for (const sx of [-5.5, 5.5]) {
    addCyl(cmW4Granite, 0.06, 0.09, 6.2, 5, sx, deckY + 3.0, 443.5);
    addColoredBox(cmW4Ship, '#c82820', 1.4, 0.75, 0.08, sx + 0.7, deckY + 5.6, 443.5);
  }

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1521–1546) — Low-Poly, castShadow=false
  // ==========================================================================
  const cmW5Wood: THREE.BufferGeometry[] = [];
  const cmW5Granite: THREE.BufferGeometry[] = [];
  const cmW5Ship: THREE.BufferGeometry[] = [];

  // [1521][1522] Mangrove Boardwalk Rain-Shelter Gazebos #1 (-26, 460) & #2 (27.2, 462) on deep seabed pilings
  for (const [gx, gz] of [[-26.0, 460.0], [27.2, 462.0]]) {
    addBox(cmW5Wood, 4.6, 0.22, 4.6, gx, deckY, gz);
    for (const ox of [-1.9, 1.9]) {
      for (const oz of [-1.9, 1.9]) {
        addCyl(cmW5Wood, 0.10, 0.12, deckY + 5.0, 5, gx + ox, (deckY + 2.8 - 2.2) * 0.5, gz + oz);
      }
    }
    const gR = createHippedRoofGeometry(5.4, 5.4, 1.2, 1.2, 1.35);
    gR.translate(gx, deckY + 2.75, gz);
    cmW5Ship.push(colorizeGeometry(gR, '#a83628'));
    addBox(cmW5Wood, 2.6, 0.45, 0.55, gx, deckY + 0.25, gz);
  }
  // [1523–1525] Đất Mũi Coastal Seafood-Landing Pier (-38, 474), Crab Cages & Moored Coastal Fishing Boat (-42.5, 476)
  addBox(cmW5Wood, 6.8, 0.22, 5.2, -38.0, deckY, 474.0);
  for (const ox of [-3.0, 3.0]) {
    for (const oz of [-2.2, 2.2]) {
      addCyl(cmW5Wood, 0.12, 0.14, deckY + 2.4, 5, -38.0 + ox, (deckY - 2.4) * 0.5, 474.0 + oz);
    }
  }
  for (let cg = 0; cg < 4; cg++) {
    addColoredBox(cmW5Ship, '#c4a462', 0.95, 0.45, 0.95, -39.5 + cg * 1.1, 0.18, 477.5); // mud-crab cages
  }
  addColoredBox(cmW5Ship, '#1e5e9c', 2.4, 0.85, 7.6, -42.5, 0.42, 476.0, 0.12); // fishing boat hull
  addColoredBox(cmW5Ship, '#f0ece0', 1.6, 1.25, 2.2, -42.5, 1.42, 476.0, 0.12); // wheelhouse
  // [1526][1527] Cột Cờ Hà Nội Ceremonial Incense Pavilion (fcx - 10, fcz + 4) & Western Compass-Rose Stone Terrace (-14, 508)
  const ipCmX = fcx - 10.0;
  const ipCmZ = fcz + 4.0;
  const ipCmY = ctx.getHeight(ipCmX, ipCmZ);
  addBox(cmW5Granite, 4.6, 0.52, 4.6, ipCmX, ipCmY + 0.26, ipCmZ);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      addColoredCylinder(cmW5Ship, '#9c241c', 0.14, 0.16, 3.4, 5, ipCmX + ox, ipCmY + 2.05, ipCmZ + oz);
    }
  }
  const ipCmR = createHippedRoofGeometry(5.4, 5.4, 1.0, 1.0, 1.55);
  ipCmR.translate(ipCmX, ipCmY + 3.70, ipCmZ);
  cmW5Ship.push(colorizeGeometry(ipCmR, '#a83628'));
  addColoredCylinder(cmW5Ship, '#5a4426', 0.42, 0.34, 0.78, 6, ipCmX, ipCmY + 0.85, ipCmZ); // bronze censer
  addBox(cmW5Granite, 5.4, 2.2, 4.2, -14.0, 0.8, 508.0); // Western compass terrace
  addBox(cmW5Wood, 5.4, 0.85, 0.16, -14.0, 2.35, 510.0);
  // [1528–1546] Coastal Armor Blocks, Solar Lamp Posts, Mangrove Nursery Bed #2, Oyster Sorting Shed, Kayaks & Western Tidal Buoy
  for (let tb = 0; tb < 6; tb++) {
    addCyl(cmW5Granite, 0.65, 0.95, 1.1, 5, -20.0 + tb * 8.0, 0.45, 513.5); // coastal erosion armor blocks
  }
  for (const [lx, lz] of [[-4.5, 450.0], [4.5, 450.0], [-4.5, 458.0], [4.5, 458.0], [27.2, 456.0], [27.2, 466.0]]) {
    addCyl(cmW5Wood, 0.05, 0.07, 3.4, 5, lx, deckY + 1.65, lz);
    addColoredBox(cmW5Ship, '#ffe89a', 0.24, 0.22, 0.24, lx, deckY + 3.40, lz);
  }
  addBox(cmW5Wood, 5.2, 0.45, 3.2, -18.0, 0.45, 448.0); // mangrove nursery bed #2
  addColoredBox(cmW5Ship, '#2f7a2e', 4.6, 0.42, 2.6, -18.0, 0.85, 448.0);
  addBox(cmW5Wood, 4.8, 0.24, 3.8, oyX + 6.5, 0.22, oyZ + 11.5); // oyster floating sorting deck
  addColoredBox(cmW5Ship, '#d43228', 0.85, 0.35, 3.2, -18.0, 0.24, 456.0); // kayak #1
  addColoredBox(cmW5Ship, '#f0c422', 0.85, 0.35, 3.2, -16.5, 0.24, 456.0); // kayak #2
  addColoredCylinder(cmW5Ship, '#2e8b42', 0.32, 0.42, 1.4, 6, -36.0, 0.65, 510.0); // western green channel buoy

  group.add(
    makeMergedMesh('MuiCaMauMangroveBoardwalk', woodParts, ctx.materials.darkWood),
    makeMergedMesh('MuiCaMauGPS0001Granite', graniteParts, ctx.materials.granite),
    makeMergedMesh('MuiCaMauConTauSculpture', shipParts, conTauMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave2Wood', cmW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave2Granite', cmW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave2Sculpture', cmW2Ship, conTauMat, false, true),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave3Wood', cmW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave3Granite', cmW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave3Sculpture', cmW3Ship, conTauMat, false, true),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave4Wood', cmW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave4Granite', cmW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave4Sculpture', cmW4Ship, conTauMat, false, true),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('MuiCaMauWave5Wood', cmW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave5Granite', cmW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave5Sculpture', cmW5Ship, conTauMat, false, true)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — GPS 0001, Con Tàu & Cột Cờ Hà Nội
  // ==========================================================================
  const cmW18Bronze: THREE.BufferGeometry[] = [];
  const cmW18Granite: THREE.BufferGeometry[] = [];
  const cmW18Ship: THREE.BufferGeometry[] = [];
  const cmW18Wood: THREE.BufferGeometry[] = [];
  // 1. GPS 0001: 4 bronze cardinal compass-point markers on star plinth tips + bronze spire cap collar
  for (const [dx, dz] of [[0, -2.75], [0, 2.75], [-2.75, 0], [2.75, 0]]) {
    addBox(cmW18Bronze, 0.42, 0.08, 0.42, dx, deckY + 0.86, gpsZ + dz);
  }
  addBox(cmW18Bronze, 0.26, 0.14, 0.26, 0, deckY + 4.10, gpsZ);
  // 2. Con Tàu Mũi Cà Mau: stylized wave-crest fins hugging prow pedestal & stern boarding-step handrails
  for (const side of [-1, 1]) {
    addColoredBox(cmW18Ship, '#e6f0f5', 0.36, 0.95, 2.4, side * 4.85, 1.35, shipZ + 5.8, side * 0.18);
    addColoredBox(cmW18Ship, '#5fa8c9', 0.32, 0.78, 2.1, side * 4.45, 1.45, shipZ + 8.0, side * 0.28);
    addBox(cmW18Wood, 0.10, 0.92, 0.10, side * 1.85, deckY + 0.85, shipZ - 9.8);
    addBox(cmW18Wood, 0.10, 0.92, 0.10, side * 1.85, deckY + 2.45, shipZ - 6.8);
    addBox(cmW18Wood, 0.10, 0.10, 3.45, side * 1.85, deckY + 2.08, shipZ - 8.3, 0, -0.48, 0);
  }
  // 3. Cột Cờ Hà Nội tại Mũi Cà Mau: stone terrace corner coping piers, portal lintels & watch-lantern coping ring
  for (const [halfC, pierY] of [[5.54, fcy + 3.42], [3.94, fcy + 6.22]] as Array<[number, number]>) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(cmW18Granite, 0.56, 0.78, 0.56, fcx + sx * halfC, pierY, fcz + sz * halfC);
      }
    }
  }
  addCyl(cmW18Granite, 2.48, 2.48, 0.28, 8, fcx, fcy + 26.08, fcz);
  for (const [tw, th, ty] of tierSpecs) {
    addBox(cmW18Granite, Math.max(1.8, tw * 0.30), 0.32, 0.52, fcx, ty + th * 0.34, fcz - tw * 0.5 - 0.18);
  }
  group.add(
    makeMergedMesh('MuiCaMauWave18Bronze', cmW18Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('MuiCaMauWave18Granite', cmW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave18Sculpture', cmW18Ship, conTauMat, false, true),
    makeMergedMesh('MuiCaMauWave18Wood', cmW18Wood, ctx.materials.darkWood, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Mangrove Boardwalk Benches & GPS-0001 Info Stand
  // ==========================================================================
  const w23CmWood: THREE.BufferGeometry[] = [];
  const w23CmGranite: THREE.BufferGeometry[] = [];
  const w23CmShip: THREE.BufferGeometry[] = [];
  // 1. Slatted timber backrests, stanchions & armrests upgrading the mangrove boardwalk resting benches
  for (const w23Bz of [450, 458, 474]) {
    for (const w23Side of [-1, 1]) {
      for (const w23Dz of [-0.72, 0.72]) {
        addBox(w23CmWood, 0.08, 0.56, 0.08, w23Side * 3.55, deckY + 0.68, w23Bz + w23Dz);
        addBox(w23CmWood, 0.54, 0.07, 0.08, w23Side * 3.30, deckY + 0.64, w23Bz + w23Dz * 1.18);
      }
      addBox(w23CmWood, 0.07, 0.14, 1.76, w23Side * 3.55, deckY + 0.72, w23Bz);
      addBox(w23CmWood, 0.07, 0.14, 1.76, w23Side * 3.55, deckY + 0.90, w23Bz);
    }
  }
  // 2. Two dedicated slatted resting benches on the broad viewing terrace overlooking the mangroves (x = ±9.85, z = 482.5)
  for (const w23Side of [-1, 1]) {
    const w23Bx = w23Side * 9.85;
    const w23BzT = 482.5;
    const w23BaseY = deckY + 0.16;
    addBox(w23CmWood, 0.52, 0.08, 1.85, w23Bx, w23BaseY + 0.44, w23BzT);
    for (const w23Lz of [-0.75, 0.75]) {
      addBox(w23CmWood, 0.46, 0.44, 0.09, w23Bx, w23BaseY + 0.22, w23BzT + w23Lz);
      addBox(w23CmWood, 0.08, 0.52, 0.08, w23Bx + w23Side * 0.23, w23BaseY + 0.68, w23BzT + w23Lz);
    }
    addBox(w23CmWood, 0.07, 0.14, 1.82, w23Bx + w23Side * 0.23, w23BaseY + 0.74, w23BzT);
    addBox(w23CmWood, 0.07, 0.14, 1.82, w23Bx + w23Side * 0.23, w23BaseY + 0.92, w23BzT);
  }
  // 3. GPS-0001 Visitor Info Stand (Bảng Thông Tin Mốc Tọa Độ Quốc Gia) on east boardwalk approach (x = 3.15, z = 460.35)
  const w23InfoX = 3.15;
  const w23InfoZ = gpsZ - 4.65;
  for (const w23Ox of [-0.62, 0.62]) {
    addBox(w23CmGranite, 0.28, 0.22, 0.28, w23InfoX + w23Ox, deckY + 0.25, w23InfoZ);
    addCyl(w23CmWood, 0.055, 0.065, 1.92, 6, w23InfoX + w23Ox, deckY + 1.24, w23InfoZ);
  }
  addBox(w23CmWood, 1.38, 0.88, 0.10, w23InfoX, deckY + 1.52, w23InfoZ);
  addColoredBox(w23CmShip, '#f2ede2', 1.24, 0.74, 0.12, w23InfoX, deckY + 1.52, w23InfoZ);
  addColoredBox(w23CmShip, '#a8241e', 1.26, 0.14, 0.13, w23InfoX, deckY + 1.82, w23InfoZ);
  addColoredBox(w23CmShip, '#2b6a8a', 0.56, 0.42, 0.13, w23InfoX - 0.28, deckY + 1.46, w23InfoZ);
  addColoredBox(w23CmShip, '#a83628', 1.58, 0.10, 0.56, w23InfoX, deckY + 2.18, w23InfoZ, 0, -0.18, 0);
  group.add(
    makeMergedMesh('MuiCaMauWave23Wood', w23CmWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('MuiCaMauWave23Granite', w23CmGranite, ctx.materials.granite, false, true),
    makeMergedMesh('MuiCaMauWave23Sculpture', w23CmShip, conTauMat, false, true)
  );
  // P1 Đất Mũi Cà Mau Motif Upgrades (`MN-083`..`MN-090`): Key-fret (`HV-D01`) & wave crest (`HV-D06`) seated cleanly around GPS 0001 plinth (gpsZ = 465.0)
  const cmMotifMesh = new THREE.Mesh(
    mergeNormalized([
      ...createMotifBandParts('hoi_van', cx - 3.8, gpsZ + 4.2, cx + 3.8, gpsZ + 4.2, deckY + 0.26, 0.16, 0.05),
      ...createMotifBandParts('song_nuoc', cx - 3.8, gpsZ - 4.2, cx + 3.8, gpsZ - 4.2, deckY + 0.26, 0.15, 0.05),
      ...createLotusPetalRingParts(cx, deckY + 0.78, gpsZ, 1.35, 10, 1, true)
    ]),
    ctx.materials.granite
  );
  cmMotifMesh.castShadow = false;
  group.add(cmMotifMesh);
  tagMotifIds(group, [
    'HV-C01', 'HV-C13', 'HV-D01', 'HV-D06', 'HV-I04', 'HV-NEW-MN-12'
  ]);

  void yBase;
  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: 475, r: 34.0 });
}
