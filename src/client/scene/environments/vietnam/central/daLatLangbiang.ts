import * as THREE from 'three';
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
 * 8. Thung lũng Tình Yêu / Đồi Langbiang (-375, 165): Real scale pine summit ridge (y = 34m)
 *    with 9.5m tall timber overlook gazebo pavilion, stone lookout terrace (clear East entrance),
 *    hydrangea/cosmos flowerbeds & 16m-tall highland pines.
 */
function buildDaLatLangbiang(ctx: VietnamBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DaLatLangbiangComplex';

  const cx = -375;
  const cz = 165;
  const yBase = ctx.getHeight(cx, cz); // 34.0m
  ctx.exclusionCircles.push(
    { x: cx, z: cz, r: 58.0 },
    { x: cx + 28, z: cz + 18, r: 22.0 },
    { x: cx - 34, z: cz - 14, r: 20.0 },
    { x: cx + 4, z: cz + 38, r: 22.0 }
  );

  const stoneParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const pineParts: THREE.BufferGeometry[] = [];
  const flowerParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];

  // 1. Stone Lookout Terrace (r = 14.5m, grounded deeply) + Connected Overlook Balustrade (clear East corridor!)
  addCyl(stoneParts, 14.2, 15.2, 2.2, 28, cx, yBase - 0.65, cz);
  const terraceY = yBase + 0.45;
  let prevPx: number | null = null;
  let prevPz: number | null = null;
  for (let i = -7; i <= 7; i++) {
    const ang = Math.PI * 0.22 + ((i + 7) / 14) * Math.PI * 1.56;
    const px = cx + Math.cos(ang) * 13.5;
    const pz = cz + Math.sin(ang) * 13.5;
    addBox(stoneParts, 0.55, 1.15, 0.55, px, terraceY + 0.58, pz, -ang);
    if (prevPx !== null && prevPz !== null) {
      stoneParts.push(...createPiercedBalustradeParts(prevPx, prevPz, px, pz, terraceY, 0.96, 'lotus_stone'));
    }
    prevPx = px;
    prevPz = pz;
  }

  // 2. 9.5m-tall Timber Overlook Gazebo Pavilion with Curved Upturned Hexagonal Roofs
  addCyl(stoneParts, 5.8, 6.2, 0.55, 8, cx, terraceY + 0.275, cz);
  const pavY = terraceY + 0.55;
  const postR = 4.6;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const px = cx + Math.cos(ang) * postR;
    const pz = cz + Math.sin(ang) * postR;
    addCyl(woodParts, 0.18, 0.22, 4.95, 8, px, pavY + 2.325, pz);
    if (i > 0 && i < 5) {
      const nAng = ((i + 1) / 6) * Math.PI * 2;
      const mx = cx + (Math.cos(ang) + Math.cos(nAng)) * 0.5 * postR;
      const mz = cz + (Math.sin(ang) + Math.sin(nAng)) * 0.5 * postR;
      addBox(woodParts, 4.4, 0.22, 0.24, mx, pavY + 1.15, mz, -ang - Math.PI / 6);
      addBox(woodParts, 4.4, 0.18, 0.65, mx, pavY + 0.58, mz, -ang - Math.PI / 6);
    }
  }
  const gazeboRoof1 = createHexCurvedRoofGeometry(6.8, 2.8, 0.35);
  gazeboRoof1.translate(cx, pavY + 4.75, cz);
  roofParts.push(gazeboRoof1);

  const gazeboRoof2 = createHexCurvedRoofGeometry(4.2, 2.6, 0.32);
  gazeboRoof2.translate(cx, pavY + 6.65, cz);
  roofParts.push(gazeboRoof2);

  addCyl(woodParts, 0.12, 0.22, 0.75, 6, cx, pavY + 9.35, cz);
  // FIX DL-03: Keep Langbiang timber lookout pavilion authentic without ahistorical Hội An silk lantern (ref 26)!

  // 2b. Sculpted Embracing K'Lang & H'Biang Lovers Statue + Freestanding 3D White "LANGBIANG" Hillside Letters + Trapezoidal Heritage Pedestal + 2 UAZ-469 Jeeps + Đa Thiện Lake & Swan Boats
  const statX = cx - 6.5;
  const statZ = cz - 5.5;
  addBatteredBox(stoneParts, 2.3, 2.7, 2.3, 2.7, 1.4, statX, terraceY + 0.7, statZ);
  // K'Lang (left, taller) & H'Biang (right, leaning inward in embrace)
  addCyl(bronzeParts, 0.24, 0.44, 1.38, 10, statX - 0.30, terraceY + 2.09, statZ, 0, 0, -0.08);
  addCyl(bronzeParts, 0.28, 0.22, 0.96, 10, statX - 0.24, terraceY + 3.22, statZ, 0, 0, -0.10);
  addCyl(bronzeParts, 0.22, 0.48, 1.30, 10, statX + 0.30, terraceY + 2.05, statZ, 0, 0, 0.08);
  addCyl(bronzeParts, 0.24, 0.20, 0.88, 10, statX + 0.22, terraceY + 3.10, statZ, 0, 0, 0.12);
  bronzeParts.push(new THREE.SphereGeometry(0.24, 8, 6).translate(statX - 0.16, terraceY + 3.90, statZ + 0.04));
  bronzeParts.push(new THREE.SphereGeometry(0.22, 8, 6).translate(statX + 0.16, terraceY + 3.74, statZ - 0.02));
  // Embracing arms wrapping across both figures
  addCyl(bronzeParts, 0.08, 0.09, 0.78, 7, statX, terraceY + 3.32, statZ + 0.18, 0.25, 0, Math.PI * 0.46);
  addCyl(bronzeParts, 0.07, 0.08, 0.74, 7, statX, terraceY + 3.18, statZ - 0.16, -0.25, 0, -Math.PI * 0.44);

  // Iconic Freestanding 3D White Hillside Letters "LANGBIANG" (with tall mountain-peak triangles for the two 'A's & pink cherry-blossom dot on 'I') + Trapezoidal National Heritage Rubble Pedestal
  const whiteLetterParts: THREE.BufferGeometry[] = [];
  const letterBaseX = cx + 11.2;
  const letterBaseZ = cz - 9.4;
  const letterBaseY = ctx.getHeight(letterBaseX, letterBaseZ) + 0.15;
  // Trapezoidal dark stone pedestal with blue heritage plaque
  addBatteredBox(stoneParts, 3.6, 4.4, 0.85, 1.25, 1.35, letterBaseX - 3.6, letterBaseY + 0.65, letterBaseZ + 1.5, -0.25);
  const heritagePlaque = createSignagePlaqueMesh(
    { text: 'DI TÍCH QUỐC GIA', subText: 'THẮNG CẢNH LANGBIANG', width: 2.8, height: 0.72, style: 'blue_plaque' },
    ctx
  );
  heritagePlaque.rotation.y = 0.25;
  heritagePlaque.position.set(letterBaseX - 3.45, letterBaseY + 0.72, letterBaseZ + 2.02);
  group.add(heritagePlaque);

  const letterGlyphs = ['L', 'A', 'N', 'G', 'B', 'I', 'A', 'N', 'G'];
  for (let li = 0; li < letterGlyphs.length; li++) {
    const ch = letterGlyphs[li];
    const lx = letterBaseX + (li - 4) * 1.15;
    const lz = letterBaseZ + (li - 4) * 0.28;
    const ly = ctx.getHeight(lx, lz) + 0.18;
    addBox(stoneParts, 0.96, 0.28, 0.56, lx, ly + 0.14, lz, -0.24);
    if (ch === 'A') {
      // Iconic tall pointed mountain-peak triangle 'A' reaching higher than other letters (ref 26)
      addBox(whiteLetterParts, 0.24, 2.65, 0.30, lx - 0.26, ly + 1.48, lz - 0.06, -0.24, 0, -0.21);
      addBox(whiteLetterParts, 0.24, 2.65, 0.30, lx + 0.26, ly + 1.48, lz + 0.06, -0.24, 0, 0.21);
      addBox(whiteLetterParts, 0.24, 0.26, 0.30, lx, ly + 2.72, lz, -0.24);
      addBox(whiteLetterParts, 0.62, 0.22, 0.30, lx, ly + 1.12, lz, -0.24);
    } else if (ch === 'I') {
      addBox(whiteLetterParts, 0.24, 1.48, 0.28, lx, ly + 1.02, lz, -0.24);
      // 5-petal pink Mai Anh Đào cherry blossom crowning the 'I'
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.SphereGeometry(0.12, 6, 5);
        pet.translate(lx + Math.cos(pa) * 0.14, ly + 2.04 + Math.sin(pa) * 0.14, lz);
        flowerParts.push(colorizeForMerge(pet, '#f78fb3'));
      }
    } else if (ch === 'L') {
      addBox(whiteLetterParts, 0.22, 1.68, 0.28, lx - 0.24, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.68, 0.22, 0.28, lx, ly + 0.39, lz, -0.24);
    } else if (ch === 'N') {
      // Clean open 'N': twin verticals + single diagonal stroke (no top/bottom box closure!)
      addBox(whiteLetterParts, 0.20, 1.68, 0.28, lx - 0.28, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.20, 1.68, 0.28, lx + 0.28, ly + 1.12, lz + 0.06, -0.24);
      addBox(whiteLetterParts, 0.19, 1.78, 0.26, lx, ly + 1.12, lz, -0.24, 0, 0.34);
    } else if (ch === 'G') {
      // Clean open 'G': left stem + top/bottom bars + lower-right half stem + inward spur (no upper-right wall!)
      addBox(whiteLetterParts, 0.20, 1.68, 0.28, lx - 0.28, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.68, 0.20, 0.28, lx, ly + 1.86, lz, -0.24);
      addBox(whiteLetterParts, 0.68, 0.20, 0.28, lx, ly + 0.39, lz, -0.24);
      addBox(whiteLetterParts, 0.20, 0.84, 0.28, lx + 0.28, ly + 0.72, lz + 0.06, -0.24);
      addBox(whiteLetterParts, 0.36, 0.18, 0.28, lx + 0.16, ly + 1.06, lz + 0.04, -0.24);
    } else {
      // Sculpted 'B': straight left stem + top/mid/bottom bars + twin distinct upper/lower right bowls
      addBox(whiteLetterParts, 0.22, 1.68, 0.28, lx - 0.28, ly + 1.12, lz - 0.06, -0.24);
      addBox(whiteLetterParts, 0.62, 0.20, 0.28, lx - 0.02, ly + 1.86, lz, -0.24);
      addBox(whiteLetterParts, 0.58, 0.18, 0.28, lx - 0.02, ly + 1.14, lz, -0.24);
      addBox(whiteLetterParts, 0.66, 0.20, 0.28, lx, ly + 0.39, lz, -0.24);
      addBox(whiteLetterParts, 0.20, 0.66, 0.28, lx + 0.22, ly + 1.50, lz + 0.05, -0.24);
      addBox(whiteLetterParts, 0.20, 0.68, 0.28, lx + 0.26, ly + 0.76, lz + 0.06, -0.24);
    }
  }

  // "LANGBIANG 1.929m" Welcome Archway on East entrance
  for (const sz of [-2.4, 2.4]) {
    addCyl(woodParts, 0.14, 0.16, 3.95, 7, cx + 13.8, terraceY + 1.825, cz + sz);
  }
  const lbSign = createSignagePlaqueMesh(
    { text: 'LANGBIANG 1.929m', subText: 'ĐÀ LẠT — THUNG LŨNG TÌNH YÊU', width: 5.2, height: 1.0, style: 'market' },
    ctx
  );
  lbSign.rotation.y = Math.PI * 0.5;
  lbSign.position.set(cx + 13.8, terraceY + 3.75, cz);
  group.add(lbSign);

  // 2 Authentic Emerald-Teal Langbiang UAZ-469 Summit Jeeps (with Spare Tire, Roll-Cage & Hood Grille)
  const jeepBodyParts: THREE.BufferGeometry[] = [];
  const jeepDarkParts: THREE.BufferGeometry[] = [];
  for (const [jx, jz, jyaw] of [
    [cx + 16.5, cz - 8.5, -0.45],
    [cx + 15.5, cz + 9.2, 0.38]
  ]) {
    const jy = Math.max(
      ctx.getHeight(jx, jz),
      ctx.getHeight(jx - 1.6, jz - 1.6),
      ctx.getHeight(jx + 1.6, jz + 1.6)
    ) + 0.14;
    const j = createUAZ469JeepParts(jx, jy, jz, jyaw);
    jeepBodyParts.push(...j.bodyParts);
    jeepDarkParts.push(...j.darkParts);
    whiteLetterParts.push(...j.lightParts);
  }
  const jeepMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#107c64', roughness: 0.45, metalness: 0.25 }) ??
    ctx.materials.bronze;
  group.add(
    new THREE.Mesh(mergeNormalized(jeepBodyParts), jeepMat),
    new THREE.Mesh(mergeNormalized(jeepDarkParts), ctx.materials.darkVoid)
  );

  // 3 Floral Heart Archways + Đa Thiện Mini-Lake (16×12m) with 2 Sculpted White Swan Pedal Boats
  for (const [hx, hz, hyaw] of [
    [cx + 9.5, cz - 6.8, 0.5],
    [cx + 9.5, cz + 6.8, -0.5],
    [cx - 16.0, cz + 9.5, 0.8]
  ]) {
    const hy = ctx.getHeight(hx, hz);
    const hArch = createHeartGeometry(2.1, 0.24);
    hArch.rotateY(hyaw);
    hArch.translate(hx, hy + 2.1, hz);
    flowerParts.push(colorizeForMerge(hArch, '#e84393'));
  }
  const lakeX = cx - 22.0;
  const lakeZ = cz + 14.0;
  const lakeY = ctx.getHeight(lakeX, lakeZ);
  const lakeRim = new THREE.TorusGeometry(7.2, 0.55, 5, 14);
  lakeRim.rotateX(Math.PI * 0.5);
  lakeRim.scale(1.15, 1.0, 0.85);
  lakeRim.translate(lakeX, lakeY + 0.18, lakeZ);
  stoneParts.push(lakeRim);
  const lakeWater = new THREE.CircleGeometry(7.0, 14);
  lakeWater.rotateX(-Math.PI * 0.5);
  lakeWater.scale(1.15, 1.0, 0.85);
  lakeWater.translate(lakeX, lakeY + 0.24, lakeZ);
  const lakeWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;
  const swanMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;
  const swanParts: THREE.BufferGeometry[] = [...whiteLetterParts];
  for (const [sx, sz] of [
    [lakeX - 2.2, lakeZ - 1.0],
    [lakeX + 2.0, lakeZ + 1.2]
  ]) {
    const hull = new THREE.SphereGeometry(0.65, 8, 6);
    hull.scale(0.85, 0.55, 1.45);
    hull.translate(sx, lakeY + 0.42, sz);
    const neck = new THREE.CylinderGeometry(0.08, 0.12, 0.85, 6);
    neck.rotateX(0.32);
    neck.translate(sx, lakeY + 0.92, sz + 0.65);
    const head = new THREE.SphereGeometry(0.13, 7, 6);
    head.translate(sx, lakeY + 1.32, sz + 0.82);
    const beak = new THREE.ConeGeometry(0.06, 0.24, 5);
    beak.rotateX(Math.PI * 0.58);
    beak.translate(sx, lakeY + 1.30, sz + 0.98);
    flowerParts.push(colorizeForMerge(beak, '#f39c12'));
    for (const side of [-1, 1]) {
      const wing = new THREE.SphereGeometry(0.45, 7, 5);
      wing.scale(0.28, 0.52, 1.25);
      wing.translate(sx + side * 0.48, lakeY + 0.62, sz - 0.05);
      swanParts.push(wing);
    }
    swanParts.push(hull, neck, head);
  }
  group.add(
    new THREE.Mesh(lakeWater, lakeWaterMat),
    new THREE.Mesh(mergeNormalized(swanParts), swanMat)
  );

  // 3 & 4. Botanical Đà Lạt Highland Pine Forest (*Rừng Thông Ba Lá — Pinus kesiya*),
  //        Slender Langbiang Ridge Cypresses (*Cây Tùng*), Pink *Mai Anh Đào* Cherry Blossoms,
  //        & Terraced Hydrangea (*Cẩm Tú Cầu*) / Golden *Hoa Dã Quỳ* Wildflower Sprays (ref 26 & 88!)
  //        Completely replaces solid-green pancake umbrella pines, sharp cone trees & pastel Easter-egg spheres!
  const rand = mulberry32(99123);
  const dlLeafParts: THREE.BufferGeometry[] = [];
  const dlUp = new THREE.Vector3(0, 1, 0);
  const dlDir = new THREE.Vector3();
  const dlQuat = new THREE.Quaternion();

  const addDlLeafSpray = (
    sx: number,
    sy: number,
    sz: number,
    w: number,
    h: number,
    hex: string,
    yaw: number,
    pitch = 0.20
  ) => {
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.28 + pitch);
      card.rotateY(yaw + (k * Math.PI) / 3 + (rand() - 0.5) * 0.24);
      card.rotateZ((rand() - 0.5) * 0.18);
      card.translate(sx, sy, sz);
      dlLeafParts.push(colorizeForMerge(card, hex));
    }
  };

  const addDaLatPineOrCherry = (
    px: number,
    pz: number,
    sc: number,
    kind: 'pine' | 'cherry' | 'cypress'
  ) => {
    const py = ctx.getHeight(px, pz) - 0.85;
    if (kind === 'cypress') {
      // Slender tapering highland Langbiang ridge cypress (*cây tùng* lining the hillside below LANGBIANG letters — ref 26!)
      const h = 4.6 * sc;
      addCyl(barkParts, 0.06 * sc, 0.13 * sc, h * 0.72, 5, px, py + h * 0.36, pz);
      for (let t = 0; t < 4; t++) {
        const tf = t / 3;
        const cw = THREE.MathUtils.lerp(1.45, 0.52, tf) * sc;
        addDlLeafSpray(
          px,
          py + h * (0.28 + tf * 0.68),
          pz,
          cw,
          h * 0.36,
          t % 2 === 0 ? '#1f4f26' : '#2d6630',
          t * 0.85 + rand(),
          0.08
        );
      }
      return;
    }

    const trunkH = (kind === 'cherry' ? 5.2 : 11.4) * sc;
    const baseR = (kind === 'cherry' ? 0.22 : 0.34) * sc;
    const leanX = (rand() - 0.5) * 0.75 * sc;
    const leanZ = (rand() - 0.5) * 0.75 * sc;
    const trunk = new THREE.CylinderGeometry(baseR * 0.44, baseR, trunkH, 6);
    dlDir.set(leanX, trunkH, leanZ).normalize();
    dlQuat.setFromUnitVectors(dlUp, dlDir);
    trunk.applyQuaternion(dlQuat);
    trunk.translate(px + leanX * 0.5, py + trunkH * 0.5, pz + leanZ * 0.5);
    barkParts.push(trunk);

    if (kind === 'cherry') {
      // Romantic Đà Lạt *Mai Anh Đào* pink cherry blossom tree with spreading gnarled boughs
      const crownX = px + leanX;
      const crownY = py + trunkH * 0.90;
      const crownZ = pz + leanZ;
      const blossomPalette = ['#f28fb1', '#f7adc6', '#e8789e', '#3c6e35'];
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + rand() * 0.5;
        const bLen = (2.6 + rand() * 0.85) * sc;
        const bRise = (1.55 + rand() * 0.55) * sc;
        const bx = Math.cos(ba) * bLen;
        const bz = Math.sin(ba) * bLen;
        const bSeg = new THREE.CylinderGeometry(baseR * 0.24, baseR * 0.50, Math.hypot(bx, bRise, bz), 5);
        dlDir.set(bx, bRise, bz).normalize();
        dlQuat.setFromUnitVectors(dlUp, dlDir);
        bSeg.applyQuaternion(dlQuat);
        bSeg.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
        barkParts.push(bSeg);
        addDlLeafSpray(crownX + bx, crownY + bRise, crownZ + bz, 3.1 * sc, 2.0 * sc, blossomPalette[b % 3], ba);
        addDlLeafSpray(
          crownX + bx * 0.58,
          crownY + bRise * 0.72,
          crownZ + bz * 0.58,
          2.2 * sc,
          1.45 * sc,
          blossomPalette[(b + 1) % blossomPalette.length],
          ba + 0.7
        );
      }
      addDlLeafSpray(crownX, crownY + 2.05 * sc, crownZ, 3.6 * sc, 2.2 * sc, '#f59cb8', rand() * Math.PI);
    } else {
      // Towering Đà Lạt *Thông Ba Lá* (Pinus kesiya): 5 layered broad fanning needle tiers
      const pinePalette = ['#1d4a26', '#265c2e', '#306d35', '#3b793b'];
      for (let tier = 0; tier < 5; tier++) {
        const tf = tier / 4;
        const ty = py + trunkH * (0.48 + tf * 0.56);
        const rad = THREE.MathUtils.lerp(3.6, 1.15, tf) * sc;
        const sprays = tier < 4 ? 4 : 2;
        for (let s = 0; s < sprays; s++) {
          const sa = (s / sprays) * Math.PI * 2 + tier * 0.72 + rand() * 0.28;
          const sx = px + leanX * (0.48 + tf * 0.52) + Math.cos(sa) * rad * 0.66;
          const sz = pz + leanZ * (0.48 + tf * 0.52) + Math.sin(sa) * rad * 0.66;
          addDlLeafSpray(sx, ty, sz, rad * 1.48, rad * 0.78, pinePalette[(tier + s) % pinePalette.length], sa, 0.25);
        }
      }
      addDlLeafSpray(px + leanX, py + trunkH * 1.07, pz + leanZ, 2.6 * sc, 1.85 * sc, '#2b6131', rand() * Math.PI, 0.10);
    }
  };

  // Vibrant terrace Hydrangea (*Cẩm Tú Cầu*), Rose & Golden *Dã Quỳ* botanical floral beds around the lookout terrace
  const flowerHexes = ['#6c8ae8', '#986ae0', '#f08db4', '#f2c12e', '#4f78d8'];
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + rand() * 0.12;
    const dist = 7.2 + rand() * 4.8;
    const fx = cx + Math.cos(ang) * dist;
    const fz = cz + Math.sin(ang) * dist;
    if (Math.abs(fz - cz) < 3.6 && fx > cx + 2.5) continue;
    const fy = terraceY + 0.12;
    addDlLeafSpray(fx, fy + 0.42, fz, 1.35 + rand() * 0.45, 0.82 + rand() * 0.28, '#2f6532', ang, 0.12);
    addDlLeafSpray(fx, fy + 0.74, fz, 0.95 + rand() * 0.35, 0.62 + rand() * 0.22, flowerHexes[i % flowerHexes.length], ang + 0.6, 0.16);
  }

  // 42 Towering Đà Lạt *Thông Ba Lá* Pines, Pink *Mai Anh Đào* Cherry Blossoms & Slender Langbiang Ridge Cypresses
  // (Envelops West, NW, North, SW & distant valley slopes to completely screen the distant flat sea horizon!)
  const dalatForestSpecs: Array<[number, number, number, 'pine' | 'cherry' | 'cypress']> = [
    // Slender highland cypresses lining the grassy slope in front of LANGBIANG letters (ref 26 & 88!)
    [cx + 6.5, cz - 14.0, 0.95, 'cypress'],
    [cx + 10.5, cz - 14.5, 1.05, 'cypress'],
    [cx + 14.5, cz - 14.0, 0.98, 'cypress'],
    [cx + 18.5, cz - 13.0, 1.08, 'cypress'],
    [cx + 22.0, cz - 11.5, 0.96, 'cypress'],
    // Romantic pink Mai Anh Đào cherry blossoms framing the terrace & Langbiang ridge
    [cx + 15.5, cz - 18.5, 1.05, 'cherry'],
    [cx - 12.0, cz - 24.5, 1.15, 'cherry'],
    [cx - 26.5, cz - 5.5, 1.12, 'cherry'],
    [cx - 14.5, cz + 18.5, 1.08, 'cherry'],
    [cx + 2.5, cz - 21.0, 1.10, 'cherry'],
    // Towering West & SW pine-forest horizon screen behind Langbiang Pavilion, K'Ho & Crazy-House
    [cx - 46.0, cz + 28.0, 1.85, 'pine'],
    [cx - 48.0, cz + 16.0, 1.95, 'pine'],
    [cx - 50.0, cz + 4.0, 2.05, 'pine'],
    [cx - 49.0, cz - 8.0, 1.95, 'pine'],
    [cx - 48.0, cz - 22.0, 1.98, 'pine'],
    [cx - 42.0, cz - 32.0, 1.92, 'pine'],
    [cx - 34.0, cz + 34.0, 1.78, 'pine'],
    [cx - 22.0, cz + 38.0, 1.72, 'pine'],
    [cx - 56.0, cz + 22.0, 2.25, 'pine'],
    [cx - 58.0, cz + 8.0, 2.30, 'pine'],
    [cx - 56.0, cz - 10.0, 2.25, 'pine'],
    [cx - 54.0, cz - 26.0, 2.20, 'pine'],
    // Towering NW & North pine-forest screen behind Nhà Thờ Con Gà & Radar Hill (screens right-side flat sea!)
    [cx - 32.0, cz - 34.0, 1.88, 'pine'],
    [cx - 22.0, cz - 32.0, 1.82, 'pine'],
    [cx - 10.0, cz - 31.0, 1.78, 'pine'],
    [cx + 2.0, cz - 30.0, 1.76, 'pine'],
    [cx + 14.0, cz - 28.0, 1.72, 'pine'],
    [cx + 24.0, cz - 26.0, 1.68, 'pine'],
    [cx - 28.0, cz - 44.0, 2.18, 'pine'],
    [cx - 14.0, cz - 42.0, 2.15, 'pine'],
    [cx + 0.0, cz - 40.0, 2.12, 'pine'],
    [cx + 14.0, cz - 38.0, 2.08, 'pine'],
    [cx + 26.0, cz - 35.0, 2.02, 'pine'],
    // Mid-ground iconic Đà Lạt pines framing both sides of the overlook valley
    [cx - 24.0, cz - 19.0, 1.38, 'pine'],
    [cx - 17.5, cz - 25.0, 1.34, 'pine'],
    [cx + 26.5, cz - 18.0, 1.32, 'pine'],
    [cx - 34.0, cz + 14.0, 1.42, 'pine'],
    [cx - 18.0, cz + 29.0, 1.36, 'pine'],
    [cx - 42.0, cz + 19.0, 1.56, 'pine'],
    [cx - 44.0, cz - 2.0, 1.62, 'pine'],
    [cx + 35.0, cz - 22.0, 1.64, 'pine'],
    [cx + 42.0, cz - 15.0, 1.70, 'pine'],
    // Round 82: Dense mid-height understory Đà Lạt pine & cherry-blossom screen closing eye-level trunk gaps
    // on the North/Right & SW rim so distant ocean/sand never peeks through the 1,929m Langbiang highland forest!
    [cx + 4.0, cz - 22.5, 0.92, 'pine'],
    [cx - 4.0, cz - 24.0, 0.96, 'pine'],
    [cx - 12.5, cz - 25.5, 0.98, 'cherry'],
    [cx - 21.0, cz - 26.0, 0.94, 'pine'],
    [cx - 29.0, cz - 25.0, 1.02, 'pine'],
    [cx + 12.0, cz - 21.0, 0.88, 'pine'],
    [cx + 19.0, cz - 19.5, 0.92, 'cherry'],
    [cx + 8.0, cz - 28.0, 1.15, 'pine'],
    [cx - 6.0, cz - 30.5, 1.18, 'pine'],
    [cx - 18.0, cz - 31.0, 1.16, 'pine'],
    [cx - 32.0, cz + 22.0, 0.96, 'pine'],
    [cx - 25.0, cz + 26.0, 0.94, 'cherry']
  ];
  for (const [px, pz, sc, kind] of dalatForestSpecs) {
    addDaLatPineOrCherry(px, pz, sc, kind);
  }

  // 5. ICONIC ĐÀ LẠT FAMOUS LANDMARKS PANORAMA:
  //    (a) Quảng Trường Lâm Viên: Nụ Hoa Atisô Khổng Lồ (Emerald Glass Artichoke) & Bông Hoa Dã Quỳ Khổng Lồ (Golden Sunflower)
  //    (b) Nhà Thờ Con Gà (Đà Lạt Romanesque Pink Cathedral with 21m Bell Tower & Golden Rooster Weathervane)
  //    (c) Ga Đà Lạt (Art Deco 3-Peak Roof Railway Station + Vintage Steam Locomotive on Steel Tracks)
  const dalatArchParts: THREE.BufferGeometry[] = [];
  const dalatGlassParts: THREE.BufferGeometry[] = [];

  // (a) Quảng Trường Lâm Viên waterfront plaza at (cx + 26, cz + 18) with deep mountain retaining skirt
  const sqX = cx + 26.0;
  const sqZ = cz + 18.0;
  const sqY = Math.max(
    ctx.getHeight(sqX, sqZ),
    ctx.getHeight(sqX - 13.0, sqZ - 10.0),
    ctx.getHeight(sqX + 13.0, sqZ - 10.0),
    ctx.getHeight(sqX - 13.0, sqZ + 10.0),
    ctx.getHeight(sqX + 13.0, sqZ + 10.0)
  );
  addBox(stoneParts, 28.0, 8.0, 22.0, sqX, sqY - 3.7, sqZ, -0.18);
  const sqTopY = sqY + 0.30;

  // (a1) Nụ Hoa Atisô Khổng Lồ (13m spiral-petal emerald glass artichoke bud with white diagrid steel ribs)
  const artX = sqX - 6.5;
  const artZ = sqZ - 3.5;
  addCyl(stoneParts, 5.2, 5.6, 0.55, 12, artX, sqTopY + 0.25, artZ);
  for (let tier = 0; tier < 4; tier++) {
    const petalCount = 8 - tier;
    const tY = sqTopY + 1.6 + tier * 2.55;
    const ringR = 4.2 - tier * 0.85;
    const tilt = 0.22 + tier * 0.16;
    for (let p = 0; p < petalCount; p++) {
      const a = (p / petalCount) * Math.PI * 2 + tier * 0.42;
      const petH = 3.6 - tier * 0.38;
      const petW = 2.6 - tier * 0.24;
      const pet = new THREE.ConeGeometry(petW * 0.58, petH, 4);
      pet.scale(1.0, 1.0, 0.32);
      pet.rotateX(-tilt);
      pet.rotateY(a);
      pet.translate(artX + Math.sin(a) * ringR * 0.72, tY + petH * 0.35, artZ + Math.cos(a) * ringR * 0.72);
      dalatGlassParts.push(colorizeForMerge(pet, tier % 2 === 0 ? '#27a86b' : '#4ec978'));
      // Crisp white geometric rib framing each artichoke glass leaf
      const rib = new THREE.CylinderGeometry(0.06, 0.08, petH * 1.04, 5);
      rib.rotateX(-tilt);
      rib.rotateY(a);
      rib.translate(artX + Math.sin(a) * (ringR * 0.72 + 0.28), tY + petH * 0.35, artZ + Math.cos(a) * (ringR * 0.72 + 0.28));
      dalatArchParts.push(colorizeForMerge(rib, '#f2f4f0'));
    }
  }
  // Golden spiral apex bud + 2 helical white diagrid space-frame ring hoops + warm amber inner café core
  const artApex = new THREE.ConeGeometry(1.15, 2.4, 6);
  artApex.translate(artX, sqTopY + 12.2, artZ);
  dalatGlassParts.push(colorizeForMerge(artApex, '#e2b938'));
  dalatGlassParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(1.85, 2.15, 5.2, 10).translate(artX, sqTopY + 3.2, artZ), '#f4c55c')
  );
  for (const [hr, hy] of [[4.35, sqTopY + 2.4], [3.15, sqTopY + 5.6], [1.95, sqTopY + 8.6]] as const) {
    const hoop = new THREE.TorusGeometry(hr, 0.09, 5, 10);
    hoop.rotateX(Math.PI * 0.5);
    hoop.translate(artX, hy, artZ);
    dalatArchParts.push(colorizeForMerge(hoop, '#f2f4f0'));
  }
  // Curved Lâm Viên Amphitheater Seating Tiers (*Bậc Khán Đài Vòng Cung*) with green grass strips + interior Artichoke café tables & lakeside bollards
  for (let step = 0; step < 3; step++) {
    const stepR = 11.2 + step * 1.45;
    const stepY = sqTopY + 0.22 + step * 0.36;
    const arcStep = new THREE.TorusGeometry(stepR, 0.34, 5, 12, Math.PI * 0.85);
    arcStep.rotateX(Math.PI * 0.5);
    arcStep.rotateZ(0.25);
    arcStep.translate(sqX, stepY, sqZ + 1.5);
    dalatArchParts.push(colorizeForMerge(arcStep, step % 2 === 0 ? '#dcd8ce' : '#3a843b'));
  }
  for (let tb = 0; tb < 4; tb++) {
    const ta = (tb / 4) * Math.PI * 2;
    const tx = artX + Math.cos(ta) * 2.85;
    const tz = artZ + Math.sin(ta) * 2.85;
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 8).translate(tx, sqTopY + 1.32, tz), '#f5efe2'),
      colorizeForMerge(new THREE.CylinderGeometry(0.06, 0.08, 0.74, 5).translate(tx, sqTopY + 0.92, tz), '#3b322c')
    );
  }
  for (let bl = -3; bl <= 3; bl++) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.11, 0.14, 0.88, 6).translate(sqX + bl * 3.6, sqTopY + 0.44, sqZ - 9.4), '#485058')
    );
  }
  // Ornamental Lâm Viên Plaza Musical Fountain (*Đài Phun Nước Nghệ Thuật*) + 4 Blue-Violet Dalat Hydrangea Planters (*Bồn Hoa Cẩm Tú Cầu*)
  dalatArchParts.push(
    colorizeForMerge(new THREE.TorusGeometry(2.4, 0.18, 5, 10).rotateX(Math.PI * 0.5).translate(sqX + 0.4, sqTopY + 0.14, sqZ - 4.2), '#dcd8ce')
  );
  for (let fj = 0; fj < 8; fj++) {
    const fa = (fj / 8) * Math.PI * 2;
    dalatGlassParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.05, 0.08, 1.35, 5).translate(sqX + 0.4 + Math.cos(fa) * 1.4, sqTopY + 0.72, sqZ - 4.2 + Math.sin(fa) * 1.4), '#c4eef8')
    );
  }
  for (const [hxP, hzP] of [[-10.5, -7.5], [10.5, -7.5], [-10.5, 7.5], [10.5, 7.5]]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.95, 0.82, 0.45, 8).translate(sqX + hxP, sqTopY + 0.22, sqZ + hzP), '#d4cfc4'),
      colorizeForMerge(new THREE.SphereGeometry(0.76, 7, 5).scale(1.15, 0.65, 1.15).translate(sqX + hxP, sqTopY + 0.62, sqZ + hzP), '#5b82d6')
    );
  }

  // (a2) Bông Hoa Dã Quỳ Khổng Lồ (14m tilted golden faceted glass wild-sunflower dome!)
  const sunX = sqX + 6.8;
  const sunZ = sqZ + 2.8;
  addCyl(stoneParts, 6.2, 6.8, 0.55, 12, sunX, sqTopY + 0.25, sunZ);
  // Tilted dark-amber glass floral heart disk + concentric golden stamen rings + green calyx rear cradle + glass entrance
  const heartDisk = new THREE.CylinderGeometry(3.4, 3.8, 2.2, 10);
  heartDisk.rotateZ(-0.34);
  heartDisk.translate(sunX, sqTopY + 5.2, sunZ);
  dalatGlassParts.push(colorizeForMerge(heartDisk, '#5c3a14'));
  for (const sr of [2.1, 1.1]) {
    const stamen = new THREE.TorusGeometry(sr, 0.14, 5, 10);
    stamen.rotateX(Math.PI * 0.5);
    stamen.rotateZ(-0.34);
    stamen.translate(sunX + 0.38, sqTopY + 6.25, sunZ);
    dalatGlassParts.push(colorizeForMerge(stamen, '#f2b824'));
  }
  const calyxCup = new THREE.ConeGeometry(4.4, 3.8, 10, 1, true);
  calyxCup.rotateX(Math.PI);
  calyxCup.rotateZ(-0.34);
  calyxCup.translate(sunX - 0.85, sqTopY + 3.3, sunZ);
  dalatGlassParts.push(colorizeForMerge(calyxCup, '#256e3f'));
  dalatGlassParts.push(
    colorizeForMerge(new THREE.BoxGeometry(2.8, 2.4, 1.2).translate(sunX + 1.8, sqTopY + 1.45, sunZ - 2.6), '#f2d37a')
  );
  // 14 Iconic faceted golden-yellow glass wild-sunflower petals radiating around the tilted dome
  for (let p = 0; p < 14; p++) {
    const a = (p / 14) * Math.PI * 2;
    const blade = new THREE.ConeGeometry(1.55, 6.8, 4);
    blade.scale(1.0, 1.0, 0.26);
    blade.rotateX(Math.PI * 0.38);
    blade.rotateY(a);
    blade.rotateZ(-0.34);
    blade.translate(sunX + Math.cos(a) * 3.8, sqTopY + 5.6 + Math.sin(a) * 1.15, sunZ + Math.sin(a) * 3.8);
    dalatGlassParts.push(colorizeForMerge(blade, p % 2 === 0 ? '#f4c526' : '#e6a817'));
  }
  const lvSign = createSignagePlaqueMesh(
    { text: 'QUẢNG TRƯỜNG LÂM VIÊN', subText: 'ĐÀ LẠT · HỒ XUÂN HƯƠNG', width: 4.8, height: 0.92, style: 'blue_plaque' },
    ctx
  );
  lvSign.position.set(sqX, sqTopY + 1.65, sqZ - 9.8);
  group.add(lvSign);

  // (b) Nhà Thờ Con Gà (Đà Lạt Cathedral) at (cx - 34, cz - 14) — salmon-pink Romanesque nave + 21m spire + golden rooster!
  const chX = cx - 34.0;
  const chZ = cz - 14.0;
  const chY = Math.max(
    ctx.getHeight(chX, chZ),
    ctx.getHeight(chX - 6.0, chZ - 8.5),
    ctx.getHeight(chX + 6.0, chZ - 8.5),
    ctx.getHeight(chX - 6.0, chZ + 8.5),
    ctx.getHeight(chX + 6.0, chZ + 8.5)
  );
  const chRot = 0.38;
  const chPink = '#df8d7f';
  const chTrim = '#f6ece6';
  const chLocal: THREE.BufferGeometry[] = [];
  const chRoofLocal: THREE.BufferGeometry[] = [];
  const chGoldLocal: THREE.BufferGeometry[] = [];
  const chGlassLocal: THREE.BufferGeometry[] = [];

  // Deep beveled stone retaining foundation plinth + nave body (8.4m wide × 6.8m high × 16.5m long)
  const makeBeveledBlock = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w * 0.5, -h * 0.5);
    sh.lineTo(w * 0.5, -h * 0.5);
    sh.lineTo(w * 0.5, h * 0.5);
    sh.lineTo(-w * 0.5, h * 0.5);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2
    });
    g.translate(x, y, z - d * 0.5);
    return g;
  };
  chLocal.push(
    colorizeForMerge(makeBeveledBlock(9.4, 7.2, 17.6, 0, -3.2, 0), '#9a948c'),
    colorizeForMerge(makeBeveledBlock(8.4, 6.8, 16.2, 0, 3.8, 0), chPink)
  );
  // Cruciform transept wings + semicircular rear apse + stepped Romanesque wall buttresses + rose spokes
  chLocal.push(
    colorizeForMerge(makeBeveledBlock(12.8, 6.2, 4.4, 0, 3.5, -1.6), chPink),
    colorizeForMerge(new THREE.CylinderGeometry(3.8, 3.8, 5.8, 8, 1, false, -Math.PI * 0.5, Math.PI).translate(0, 3.3, -8.1), chPink)
  );
  const transeptRoof = createGableRoofGeometry(13.2, 4.8, 2.6, 0.18, 'x');
  transeptRoof.translate(0, 6.6, -1.6);
  const apseRoof = new THREE.ConeGeometry(4.1, 2.8, 8);
  apseRoof.translate(0, 7.6, -8.1);
  chRoofLocal.push(transeptRoof, apseRoof);
  for (let w = -2; w <= 2; w++) {
    for (const side of [-1, 1]) {
      const pil = colorizeForMerge(new THREE.BoxGeometry(0.32, 6.8, 0.42).translate(side * 4.25, 3.8, w * 3.1), chTrim);
      const but = colorizeForMerge(new THREE.BoxGeometry(0.45, 3.2, 0.52).translate(side * 4.38, 2.0, w * 3.1), chPink);
      const win = colorizeForMerge(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 10).rotateZ(Math.PI * 0.5).translate(side * 4.22, 4.4, w * 3.1 + 1.5), '#3c5e8c');
      chLocal.push(pil, but);
      chGlassLocal.push(win);
    }
  }
  // Front Romanesque rose window with 8 radial white wheel-tracery spokes & arched entrance portal
  const roseWin = new THREE.CylinderGeometry(1.15, 1.15, 0.26, 8);
  roseWin.rotateX(Math.PI * 0.5);
  roseWin.translate(0, 5.6, 8.12);
  chGlassLocal.push(colorizeForMerge(roseWin, '#d9534f'));
  for (let sp = 0; sp < 4; sp++) {
    chLocal.push(
      colorizeForMerge(
        new THREE.BoxGeometry(2.2, 0.08, 0.30).rotateZ((sp * Math.PI) / 4).translate(0, 5.6, 8.12),
        chTrim
      )
    );
  }
  const portal = colorizeForMerge(new THREE.BoxGeometry(2.4, 3.2, 0.32).translate(0, 2.0, 8.12), '#3b2419');
  chLocal.push(portal);
  // 6-step stone cathedral entrance stairway + recessed arched portal tympanum, double door mullion & brass door rings + 3 rear apse windows!
  for (let st = 0; st < 6; st++) {
    chLocal.push(
      colorizeForMerge(new THREE.BoxGeometry(3.8 + st * 0.25, 0.26, 0.52).translate(0, 0.35 - st * 0.22, 9.15 + st * 0.42), '#9a948c')
    );
  }
  chLocal.push(
    colorizeForMerge(new THREE.TorusGeometry(1.22, 0.16, 5, 8, Math.PI).translate(0, 3.55, 8.24), chTrim),
    colorizeForMerge(new THREE.BoxGeometry(0.08, 3.15, 0.38).translate(0, 2.0, 8.16), chTrim)
  );
  for (const dSide of [-0.45, 0.45]) {
    addCyl(chGoldLocal, 0.11, 0.11, 0.08, 6, dSide, 1.85, 8.32, Math.PI * 0.5);
  }
  for (const apAng of [-0.65, 0, 0.65]) {
    chGlassLocal.push(
      colorizeForMerge(
        new THREE.BoxGeometry(0.55, 1.85, 0.22).rotateY(apAng).translate(Math.sin(apAng) * 3.76, 3.8, -8.1 - Math.cos(apAng) * 3.76),
        '#3c5e8c'
      )
    );
    // Rear apse vertical Romanesque pilaster buttress ribs (enriching 180° Rear view!)
    chLocal.push(
      colorizeForMerge(
        new THREE.BoxGeometry(0.28, 5.6, 0.32).rotateY(apAng + 0.32).translate(Math.sin(apAng + 0.32) * 3.82, 3.2, -8.1 - Math.cos(apAng + 0.32) * 3.82),
        chTrim
      )
    );
  }
  // Side Transept Circular Rose Windows, Side Portal Doors & Stone Rainwater Gargoyle Spouts (enriching ±90° Side views!)
  for (const tSide of [-1, 1]) {
    chGlassLocal.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.78, 0.78, 0.24, 10).rotateZ(Math.PI * 0.5).translate(tSide * 6.42, 4.85, -1.6), '#e67e22')
    );
    chLocal.push(
      colorizeForMerge(new THREE.BoxGeometry(0.26, 2.45, 1.45).translate(tSide * 6.42, 1.45, -1.6), '#3b2419'),
      colorizeForMerge(new THREE.BoxGeometry(0.55, 0.16, 0.16).translate(tSide * 4.55, 6.72, 1.5), '#9a948c'),
      colorizeForMerge(new THREE.BoxGeometry(0.55, 0.16, 0.16).translate(tSide * 4.55, 6.72, -4.5), '#9a948c')
    );
  }
  // Steep Romanesque pitched terracotta nave roof + 4 roof dormer vents
  const naveRoof = createGableRoofGeometry(9.2, 17.0, 3.6, 0.22, 'z');
  naveRoof.translate(0, 7.2, 0);
  chRoofLocal.push(naveRoof);
  for (const dz of [-4.5, 2.5]) {
    for (const dx of [-2.4, 2.4]) {
      chRoofLocal.push(new THREE.ConeGeometry(0.52, 0.85, 4).rotateY(Math.PI * 0.25).translate(dx, 9.1, dz));
    }
  }

  // Iconic 21m Square Salmon-Pink Bell Tower rising on front-center facade
  chLocal.push(
    colorizeForMerge(makeBeveledBlock(3.6, 14.5, 3.6, 0, 7.6, 7.2), chPink),
    colorizeForMerge(new THREE.BoxGeometry(3.95, 0.35, 3.95).translate(0, 11.4, 7.2), chTrim),
    colorizeForMerge(new THREE.BoxGeometry(3.95, 0.35, 3.95).translate(0, 14.9, 7.2), chTrim)
  );
  // 4 corner spire pinnacle turrets at belfry parapet corners
  for (const cxP of [-1.62, 1.62]) {
    for (const czP of [5.58, 8.82]) {
      chLocal.push(colorizeForMerge(new THREE.ConeGeometry(0.28, 1.45, 4).rotateY(Math.PI * 0.25).translate(cxP, 15.8, czP), chTrim));
    }
  }
  // Arched belfry louver openings with horizontal acoustic louver slats on all 4 sides of tower
  for (const [bx, bz] of [[0, 9.02], [0, 5.38], [1.82, 7.2], [-1.82, 7.2]]) {
    chLocal.push(colorizeForMerge(new THREE.BoxGeometry(bx === 0 ? 1.1 : 0.16, 2.4, bz === 7.2 ? 1.1 : 0.16).translate(bx, 13.1, bz), '#2d2320'));
    for (let lv = -2; lv <= 2; lv++) {
      chLocal.push(
        colorizeForMerge(
          new THREE.BoxGeometry(bx === 0 ? 1.06 : 0.20, 0.06, bz === 7.2 ? 1.06 : 0.20).translate(bx, 13.1 + lv * 0.38, bz),
          chTrim
        )
      );
    }
  }
  // Steep pyramidal tiled spire + Cross + Cardinal N-S-E-W Arms + Detailed Golden Rooster (*Con Gà Đồng*) with comb, wattle, legs & sickle tail!
  const spire = new THREE.ConeGeometry(2.55, 6.2, 4);
  spire.rotateY(Math.PI * 0.25);
  spire.translate(0, 18.0, 7.2);
  chRoofLocal.push(spire);
  addCyl(chGoldLocal, 0.06, 0.08, 2.2, 6, 0, 22.0, 7.2);
  addBox(chGoldLocal, 1.1, 0.10, 0.10, 0, 22.2, 7.2);
  addBox(chGoldLocal, 0.08, 0.08, 1.1, 0, 22.2, 7.2);
  chGoldLocal.push(
    new THREE.SphereGeometry(0.28, 8, 6).scale(1.45, 0.9, 0.72).translate(0, 23.25, 7.2),
    new THREE.ConeGeometry(0.18, 0.62, 5).rotateZ(-0.55).translate(-0.42, 23.54, 7.2),
    new THREE.ConeGeometry(0.14, 0.44, 5).rotateZ(-0.92).translate(-0.46, 23.38, 7.2),
    new THREE.SphereGeometry(0.12, 6, 4).translate(0.32, 23.48, 7.2),
    new THREE.BoxGeometry(0.22, 0.16, 0.06).translate(0.34, 23.62, 7.2),
    new THREE.BoxGeometry(0.10, 0.12, 0.05).translate(0.38, 23.34, 7.2),
    new THREE.ConeGeometry(0.09, 0.26, 5).rotateZ(Math.PI * 0.5).translate(0.46, 23.44, 7.2)
  );
  for (const g of chLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    dalatArchParts.push(g);
  }
  for (const g of chRoofLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    roofParts.push(g);
  }
  for (const g of chGoldLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    bronzeParts.push(g);
  }
  for (const g of chGlassLocal) {
    g.rotateY(chRot);
    g.translate(chX, chY, chZ);
    dalatGlassParts.push(g);
  }

  // (c) Ga Đà Lạt (Art Deco 3-Peak Railway Station + Vintage Steam Locomotive!) at (cx + 4, cz + 38)
  const gaX = cx + 4.0;
  const gaZ = cz + 38.0;
  const gaY = Math.max(
    ctx.getHeight(gaX, gaZ),
    ctx.getHeight(gaX - 10.5, gaZ - 6.5),
    ctx.getHeight(gaX + 10.5, gaZ - 6.5),
    ctx.getHeight(gaX - 10.5, gaZ + 6.5),
    ctx.getHeight(gaX + 10.5, gaZ + 6.5)
  );
  addBox(stoneParts, 22.0, 8.0, 14.0, gaX, gaY - 3.7, gaZ);
  const gaTopY = gaY + 0.30;
  // Bright ochre-yellow Art Deco station hall with 3 iconic triangular Langbiang roof peaks!
  dalatArchParts.push(
    colorizeForMerge(new THREE.BoxGeometry(18.0, 4.8, 7.8).translate(gaX, gaTopY + 2.4, gaZ - 1.2), '#e8b948'),
    colorizeForMerge(new THREE.BoxGeometry(18.6, 0.35, 8.4).translate(gaX, gaTopY + 4.9, gaZ - 1.2), '#f5f2ea')
  );
  for (const pxOff of [-5.6, 0, 5.6]) {
    const peakRoof = createGableRoofGeometry(5.8, 8.6, 4.4, 0.24, 'z');
    peakRoof.translate(gaX + pxOff, gaTopY + 4.95, gaZ - 1.2);
    roofParts.push(peakRoof);
    // Colorful Art Deco stained-glass arch beneath each of the 3 peaks + mullion grille + white stepped pilasters
    const archGlass = new THREE.CylinderGeometry(1.55, 1.55, 0.25, 8, 1, false, 0, Math.PI);
    archGlass.rotateZ(Math.PI * 0.5);
    archGlass.rotateY(Math.PI * 0.5);
    archGlass.translate(gaX + pxOff, gaTopY + 4.95, gaZ + 2.75);
    dalatGlassParts.push(colorizeForMerge(archGlass, pxOff === 0 ? '#e67e22' : '#2e86c1'));
    for (const mx of [-0.55, 0, 0.55]) {
      dalatArchParts.push(colorizeForMerge(new THREE.BoxGeometry(0.08, 1.35, 0.30).translate(gaX + pxOff + mx, gaTopY + 5.45, gaZ + 2.76), '#f5f2ea'));
    }
    // Open colonial station doorway + white Art Deco corner pilasters
    dalatArchParts.push(
      colorizeForMerge(new THREE.BoxGeometry(2.1, 3.0, 0.28).translate(gaX + pxOff, gaTopY + 1.5, gaZ + 2.72), '#33241c'),
      colorizeForMerge(new THREE.BoxGeometry(0.42, 5.2, 0.42).translate(gaX + pxOff - 2.6, gaTopY + 2.6, gaZ + 2.74), '#f5f2ea')
    );
  }
  // Iconic Round Station Clock Face with 12 hour tick-marks on central gable pediment + Cantilevered entrance marquee with 4 iron posts
  dalatArchParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 8).rotateX(Math.PI * 0.5).translate(gaX, gaTopY + 6.95, gaZ + 2.86), '#f6f3ea'),
    colorizeForMerge(new THREE.BoxGeometry(0.07, 0.44, 0.26).translate(gaX, gaTopY + 7.12, gaZ + 2.90), '#1f2328'),
    colorizeForMerge(new THREE.BoxGeometry(0.36, 0.07, 0.26).translate(gaX + 0.14, gaTopY + 6.95, gaZ + 2.90), '#1f2328'),
    colorizeForMerge(new THREE.BoxGeometry(10.2, 0.22, 2.4).translate(gaX, gaTopY + 3.25, gaZ + 3.8), '#d9483b')
  );
  for (let hr = 0; hr < 12; hr++) {
    const ha = (hr / 12) * Math.PI * 2;
    dalatArchParts.push(
      colorizeForMerge(
        new THREE.BoxGeometry(0.04, 0.11, 0.26).rotateZ(ha).translate(gaX + Math.sin(ha) * 0.48, gaTopY + 6.95 + Math.cos(ha) * 0.48, gaZ + 2.90),
        '#1f2328'
      )
    );
  }
  for (const mxPost of [-4.4, -1.5, 1.5, 4.4]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.07, 0.09, 3.35, 6).translate(gaX + mxPost, gaTopY + 1.525, gaZ + 4.75), '#2b3036')
    );
  }
  for (const bxBench of [-4.8, 4.8]) {
    addBox(woodParts, 2.2, 0.12, 0.55, gaX + bxBench, gaTopY + 0.48, gaZ + 3.4);
    addBox(woodParts, 2.2, 0.52, 0.10, gaX + bxBench, gaTopY + 0.78, gaZ + 3.15);
  }
  const gaSign = createSignagePlaqueMesh(
    { text: 'GA ĐÀ LẠT', subText: 'NHÀ GA CỔ ĐÔNG DƯƠNG · 1938', width: 4.4, height: 0.85, style: 'royal' },
    ctx
  );
  gaSign.position.set(gaX, gaTopY + 4.35, gaZ + 2.95);
  group.add(gaSign);

  // Twin steel railway tracks + Iconic Center Cog-Rail Rack Track (*Đường Ray Răng Cưa*) + Vintage Semaphore Signal Post!
  const trackZ = gaZ + 5.8;
  for (const rzOff of [-0.65, 0.65]) {
    dalatArchParts.push(colorizeForMerge(new THREE.BoxGeometry(22.0, 0.10, 0.10).translate(gaX, gaTopY + 0.08, trackZ + rzOff), '#565c62'));
  }
  dalatArchParts.push(
    colorizeForMerge(new THREE.BoxGeometry(22.0, 0.09, 0.14).translate(gaX, gaTopY + 0.09, trackZ), '#3b4046'),
    colorizeForMerge(new THREE.CylinderGeometry(0.08, 0.10, 4.8, 6).translate(gaX - 9.6, gaTopY + 2.4, trackZ - 1.55), '#d8dce0'),
    colorizeForMerge(new THREE.BoxGeometry(1.15, 0.22, 0.08).rotateZ(0.32).translate(gaX - 9.15, gaTopY + 4.45, trackZ - 1.55), '#c92a22'),
    colorizeForMerge(new THREE.SphereGeometry(0.14, 6, 4).translate(gaX - 9.6, gaTopY + 4.15, trackZ - 1.45), '#27ae60')
  );
  for (let sl = -10; sl <= 10; sl++) {
    addBox(woodParts, 0.22, 0.08, 1.85, gaX + sl * 1.0, gaTopY + 0.04, trackZ);
    // Cog teeth along center rack rail
    dalatArchParts.push(colorizeForMerge(new THREE.BoxGeometry(0.10, 0.05, 0.16).translate(gaX + sl * 1.0 + 0.35, gaTopY + 0.14, trackZ), '#6e767e'));
  }
  // Steam locomotive boiler, smokestack, brass steam dome/headlamp, piston cylinders, drive rods & cowcatcher
  const locoX = gaX - 4.2;
  dalatArchParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(0.88, 0.92, 5.2, 8).rotateZ(Math.PI * 0.5).translate(locoX + 0.4, gaTopY + 1.75, trackZ), '#22262b'),
    colorizeForMerge(new THREE.CylinderGeometry(0.28, 0.22, 1.45, 10).translate(locoX - 1.5, gaTopY + 3.05, trackZ), '#1b1e22'),
    colorizeForMerge(new THREE.SphereGeometry(0.52, 8, 6).translate(locoX + 0.4, gaTopY + 2.68, trackZ), '#c89b38'),
    colorizeForMerge(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 8).rotateZ(Math.PI * 0.5).translate(locoX - 2.3, gaTopY + 1.88, trackZ), '#e6b83e'),
    colorizeForMerge(new THREE.BoxGeometry(2.4, 2.85, 2.35).translate(locoX + 3.6, gaTopY + 2.15, trackZ), '#2b3036'),
    colorizeForMerge(new THREE.BoxGeometry(2.75, 0.22, 2.65).translate(locoX + 3.6, gaTopY + 3.65, trackZ), '#9e2620'),
    colorizeForMerge(new THREE.BoxGeometry(6.8, 0.42, 2.25).translate(locoX + 1.2, gaTopY + 0.72, trackZ), '#9e2620'),
    colorizeForMerge(new THREE.ConeGeometry(1.05, 1.15, 4).rotateZ(Math.PI * 0.5).rotateX(Math.PI * 0.25).translate(locoX - 2.55, gaTopY + 0.42, trackZ), '#9e2620')
  );
  for (const wz of [-1.05, 1.05]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.CylinderGeometry(0.32, 0.32, 1.25, 8).rotateZ(Math.PI * 0.5).translate(locoX - 1.4, gaTopY + 0.65, trackZ + wz), '#32373d'),
      colorizeForMerge(new THREE.BoxGeometry(5.2, 0.12, 0.10).translate(locoX + 1.1, gaTopY + 0.56, trackZ + wz * 1.02), '#cfd4da')
    );
  }
  for (const wx of [-1.4, 0.2, 1.8, 3.6]) {
    for (const wz of [-0.95, 0.95]) {
      dalatArchParts.push(
        colorizeForMerge(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 10).rotateX(Math.PI * 0.5).translate(locoX + wx, gaTopY + 0.56, trackZ + wz), '#b02e26'),
        colorizeForMerge(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 6).rotateX(Math.PI * 0.5).translate(locoX + wx, gaTopY + 0.56, trackZ + wz), '#d4a638')
      );
    }
  }
  // Brass steam whistle, safety valve, 3 brass riveted boiler bands, cab side windows & coal tender mound on the vintage steam locomotive
  for (const bBandX of [-0.9, 0.4, 1.7]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.TorusGeometry(0.91, 0.035, 4, 8).rotateY(Math.PI * 0.5).translate(locoX + bBandX, gaTopY + 1.75, trackZ), '#d4a638')
    );
  }
  dalatGlassParts.push(
    colorizeForMerge(new THREE.BoxGeometry(0.95, 0.72, 2.42).translate(locoX + 3.4, gaTopY + 2.75, trackZ), '#f5d98c')
  );
  dalatArchParts.push(
    colorizeForMerge(new THREE.CylinderGeometry(0.08, 0.10, 0.42, 6).translate(locoX + 1.5, gaTopY + 2.82, trackZ), '#e6b83e'),
    colorizeForMerge(new THREE.SphereGeometry(0.65, 6, 4).scale(1.4, 0.55, 1.2).translate(locoX + 4.1, gaTopY + 2.55, trackZ), '#1a1d20')
  );
  // Vintage mahogany-wood Đà Lạt passenger carriage with clerestory roof monitor & end boarding handrails + step ladders
  const carX = gaX + 4.4;
  dalatArchParts.push(
    colorizeForMerge(new THREE.BoxGeometry(7.2, 2.35, 2.25).translate(carX, gaTopY + 1.95, trackZ), '#7a3b22'),
    colorizeForMerge(new THREE.BoxGeometry(7.6, 0.36, 2.48).translate(carX, gaTopY + 3.25, trackZ), '#32383e'),
    colorizeForMerge(new THREE.BoxGeometry(6.4, 0.28, 1.25).translate(carX, gaTopY + 3.55, trackZ), '#444b52')
  );
  for (const endSide of [-3.68, 3.68]) {
    dalatArchParts.push(
      colorizeForMerge(new THREE.BoxGeometry(0.12, 1.15, 2.15).translate(carX + endSide, gaTopY + 1.35, trackZ), '#282c30'),
      colorizeForMerge(new THREE.BoxGeometry(0.32, 0.08, 0.55).translate(carX + endSide, gaTopY + 0.55, trackZ + 1.15), '#282c30')
    );
  }
  for (let cw = -2; cw <= 2; cw++) {
    dalatGlassParts.push(
      colorizeForMerge(new THREE.BoxGeometry(0.85, 0.92, 2.32).translate(carX + cw * 1.28, gaTopY + 2.12, trackZ), '#f5d98c')
    );
  }

  const dlLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  const pineMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      normalMap: ctx.pbr.stone.normalMap,
      roughnessMap: ctx.pbr.stone.roughnessMap,
      roughness: 0.82,
      side: THREE.DoubleSide
    }) ?? ctx.materials.stone;
  const flowerMat = pineMat;
  const dalatGlassMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      normalMap: ctx.pbr.stone.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.2,
      metalness: 0.4
    }) ?? ctx.materials.stone;
  const dalatArchMesh = new THREE.Mesh(mergeNormalized(dalatArchParts), flowerMat);
  dalatArchMesh.name = 'DaLatIconicArchitecture';
  dalatArchMesh.castShadow = true;
  dalatArchMesh.receiveShadow = true;
  const dalatGlassMesh = new THREE.Mesh(mergeNormalized(dalatGlassParts), dalatGlassMat);
  dalatGlassMesh.name = 'DaLatLamVienGlassPavilions';
  // P1 Đà Lạt Art Deco Stepped Relief Panels (`HV-NEW-MT-10`) mounted flush onto Ga Đà Lạt Art Deco facade (NOT floating over Hồ Đa Thiện!)
  const dalatArtDecoMesh = new THREE.Mesh(
    mergeNormalized([
      ...createArtDecoReliefParts(gaX - 5.6, gaTopY + 3.85, gaZ + 2.78, 2.2, 1.15, 0),
      ...createArtDecoReliefParts(gaX + 5.6, gaTopY + 3.85, gaZ + 2.78, 2.2, 1.15, 0)
    ]),
    ctx.materials.whitePlaster
  );
  dalatArtDecoMesh.castShadow = false;
  group.add(dalatArchMesh, dalatGlassMesh, dalatArtDecoMesh);
  tagMotifIds(group, [
    'HV-H04', 'HV-H05', 'HV-I04', 'HV-NEW-MT-09', 'HV-NEW-MT-10'
  ]);

  const stoneMesh = new THREE.Mesh(mergeNormalized(stoneParts), ctx.materials.stone);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  const woodMesh = new THREE.Mesh(mergeNormalized(woodParts), ctx.materials.darkWood);
  woodMesh.castShadow = true;
  const roofMesh = new THREE.Mesh(mergeNormalized(roofParts), ctx.materials.terracottaRoof);
  roofMesh.castShadow = true;
  if (lanternParts.length > 0) {
    group.add(new THREE.Mesh(mergeNormalized(lanternParts), ctx.materials.lanternSilk));
  }
  const barkMesh = new THREE.Mesh(mergeNormalized(barkParts), ctx.materials.bark);
  barkMesh.castShadow = false;
  if (pineParts.length > 0) {
    const pineMesh = new THREE.Mesh(mergeNormalized(pineParts), pineMat);
    pineMesh.castShadow = false;
    group.add(pineMesh);
  }
  const dlForestMesh = new THREE.Mesh(mergeNormalized(dlLeafParts), dlLeafMat);
  dlForestMesh.name = 'DaLatHighlandPineAndFlowerFoliage';
  dlForestMesh.castShadow = false;
  dlForestMesh.receiveShadow = true;
  group.add(dlForestMesh);
  const flowerMesh = new THREE.Mesh(mergeNormalized(flowerParts), flowerMat);
  const bronzeMesh = new THREE.Mesh(mergeNormalized(bronzeParts), ctx.materials.bronze);

  // Items 189–194 (Area Expansion): Đà Lạt Langbiang Nhà Sàn K'Ho stilt-house cultural pavilion (terrain-grounded stilts!),
  // terraced Vườn Hoa Cẩm Tú Cầu & Dã Quỳ flowerbeds, Hoa Mai Anh Đào cherry blossoms framing LANGBIANG letters,
  // Đồi Thông Ba Lá mossy trail steps & Hồ Đa Thiện wooden swan-boat pier (correctly at lakeX = cx - 22)!
  const dlExtraWood: THREE.BufferGeometry[] = [];
  // Relocated cleanly onto dry highland slope clear of Hồ Đa Thiện lake (cx-22, cz+14) & Ga Đà Lạt (cx+4, cz+38)!
  const khX = cx - 6.0;
  const khZ = cz + 23.0;
  const khY = Math.max(
    ctx.getHeight(khX, khZ),
    ctx.getHeight(khX - 2.4, khZ - 2.8),
    ctx.getHeight(khX + 2.4, khZ - 2.8),
    ctx.getHeight(khX - 2.4, khZ + 2.8),
    ctx.getHeight(khX + 2.4, khZ + 2.8)
  );
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-2.8, 2.8]) {
      const gy = ctx.getHeight(khX + ox, khZ + oz) - 0.5;
      const sh = Math.max(2.0, khY + 2.2 - gy);
      dlExtraWood.push(new THREE.CylinderGeometry(0.14, 0.16, sh, 6).translate(khX + ox, gy + sh * 0.5, khZ + oz));
    }
  }
  const dtPierX = lakeX + 5.8;
  const dtPierZ = lakeZ;
  dlExtraWood.push(
    new THREE.BoxGeometry(6.2, 0.24, 7.2).translate(khX, khY + 2.2, khZ),
    new THREE.BoxGeometry(5.2, 2.4, 6.0).translate(khX, khY + 3.4, khZ),
    // Hồ Đa Thiện wooden swan-boat pier seated cleanly on lake shore
    new THREE.BoxGeometry(5.2, 0.24, 2.2).translate(dtPierX, lakeY + 0.42, dtPierZ)
  );
  for (const pxOff of [-2.2, 0, 2.2]) {
    for (const pzOff of [-0.98, 0.98]) {
      dlExtraWood.push(new THREE.CylinderGeometry(0.08, 0.10, 2.2, 5).translate(dtPierX + pxOff, lakeY + 0.30, dtPierZ + pzOff));
    }
  }
  // Mossy wooden trail steps descending toward Thung Lũng Tình Yêu
  for (let st = 0; st < 6; st++) {
    dlExtraWood.push(new THREE.BoxGeometry(2.2, 0.18, 0.65).translate(cx + 15.5 + st * 0.9, terraceY - 0.35 - st * 0.22, cz));
  }
  const dlExtraWoodMesh = new THREE.Mesh(mergeNormalized(dlExtraWood), ctx.materials.darkWood);
  dlExtraWoodMesh.castShadow = false;
  group.add(dlExtraWoodMesh);

  // Terraced Vườn Hoa Cẩm Tú Cầu (hydrangea blue/purple) & Dã Quỳ (yellow) botanical leafAtlas beds (replaces giant pastel spheres!)
  const dlHillsideFlora: THREE.BufferGeometry[] = [];
  const flowerCols = ['#5c88da', '#8e6bd6', '#f2c12e', '#f78fb3'];
  for (let fi = 0; fi < 16; fi++) {
    const fx = cx - 10.0 + (fi % 8) * 3.4;
    const fz = cz - 14.5 - Math.floor(fi / 8) * 3.2;
    const fy = ctx.getHeight(fx, fz);
    for (let k = 0; k < 3; k++) {
      const leafCard = new THREE.PlaneGeometry(1.55, 0.92);
      leafCard.rotateX(0.14);
      leafCard.rotateY(fi * 0.7 + (k * Math.PI) / 3);
      leafCard.translate(fx, fy + 0.42, fz);
      dlHillsideFlora.push(colorizeForMerge(leafCard, '#2f6532'));
      const petalCard = new THREE.PlaneGeometry(1.05, 0.68);
      petalCard.rotateX(0.22);
      petalCard.rotateY(fi * 0.7 + 0.4 + (k * Math.PI) / 3);
      petalCard.translate(fx, fy + 0.76, fz);
      dlHillsideFlora.push(colorizeForMerge(petalCard, flowerCols[fi % 4]));
    }
  }
  const dlExtraFlowerMesh = new THREE.Mesh(mergeNormalized(dlHillsideFlora), dlLeafMat);
  dlExtraFlowerMesh.castShadow = false;
  group.add(dlExtraFlowerMesh);

  // Wave 2 Upgrades (Items 387–396): 3 Đà Lạt Flower Greenhouses with grow troughs, Extended Wooden
  // Railway Trestle Track, Ga Đà Lạt Steam Water-Tower & Luggage Trolley, Nhà Sàn K'Ho Roof,
  // Hồ Đa Thiện Pier Railings, Lâm Viên Flower Carts, Cathedral Grotto & Langbiang Milestone
  const w2DlGlass: THREE.BufferGeometry[] = [];
  const w2DlWood: THREE.BufferGeometry[] = [];
  const w2DlStone: THREE.BufferGeometry[] = [];
  const w2DlArch: THREE.BufferGeometry[] = [];
  // 387–388 (Area Expansion): 3 arched-roof Đà Lạt translucent flower & strawberry greenhouses east of Ga Đà Lạt (clear NORTH of railway trestle trackZ = gaZ + 5.8!)
  for (let gh = 0; gh < 3; gh++) {
    const gx = gaX + 16.5;
    const gz = gaZ - 12.5 + gh * 6.5;
    const gy = Math.max(
      ctx.getHeight(gx, gz),
      ctx.getHeight(gx - 4.2, gz - 2.2),
      ctx.getHeight(gx + 4.2, gz - 2.2),
      ctx.getHeight(gx - 4.2, gz + 2.2),
      ctx.getHeight(gx + 4.2, gz + 2.2)
    );
    w2DlStone.push(new THREE.BoxGeometry(8.8, 4.4, 4.8).translate(gx, gy - 2.2, gz));
    w2DlGlass.push(
      colorizeForMerge(new THREE.BoxGeometry(8.4, 2.2, 4.4).translate(gx, gy + 1.1, gz), '#d8eef2'),
      colorizeForMerge(new THREE.CylinderGeometry(2.2, 2.2, 8.4, 6, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).translate(gx, gy + 2.2, gz), '#e4f6fa')
    );
    // Interior raised strawberry/hydrangea troughs & warm grow-lamp bar
    w2DlWood.push(
      new THREE.BoxGeometry(7.2, 0.58, 0.95).translate(gx, gy + 0.35, gz - 1.1),
      new THREE.BoxGeometry(7.2, 0.58, 0.95).translate(gx, gy + 0.35, gz + 1.1)
    );
    w2DlArch.push(colorizeForMerge(new THREE.BoxGeometry(7.0, 0.12, 0.14).translate(gx, gy + 2.85, gz), '#ffda66'));
  }
  // 389 (Area Expansion): Extended timber-trestle wooden railway track east of Ga Đà Lạt (grounded piers & handrail posts!)
  w2DlWood.push(
    new THREE.BoxGeometry(14.0, 0.24, 2.2).translate(gaX + 18.0, gaTopY + 0.12, trackZ),
    new THREE.BoxGeometry(14.0, 0.10, 0.10).translate(gaX + 18.0, gaTopY + 0.95, trackZ - 1.05),
    new THREE.BoxGeometry(14.0, 0.10, 0.10).translate(gaX + 18.0, gaTopY + 0.95, trackZ + 1.05)
  );
  for (let tr = 0; tr < 4; tr++) {
    const tx = gaX + 13.0 + tr * 3.4;
    const tGy = ctx.getHeight(tx, trackZ) - 0.5;
    const pierH = Math.max(2.0, gaTopY - tGy);
    w2DlWood.push(
      new THREE.CylinderGeometry(0.14, 0.16, pierH, 5).translate(tx, tGy + pierH * 0.5, trackZ),
      new THREE.CylinderGeometry(0.05, 0.06, 0.92, 5).translate(tx, gaTopY + 0.52, trackZ - 1.05),
      new THREE.CylinderGeometry(0.05, 0.06, 0.92, 5).translate(tx, gaTopY + 0.52, trackZ + 1.05)
    );
  }
  // 390–391: Ga Đà Lạt steam water-tower tank & platform luggage trolley
  w2DlWood.push(
    new THREE.CylinderGeometry(0.14, 0.16, 3.8, 5).translate(gaX - 11.5, gaTopY + 1.9, trackZ - 3.5),
    new THREE.CylinderGeometry(1.15, 1.15, 1.85, 6).translate(gaX - 11.5, gaTopY + 4.45, trackZ - 3.5),
    new THREE.BoxGeometry(1.35, 0.55, 0.78).translate(gaX + 1.8, gaTopY + 0.45, gaZ + 3.8)
  );
  // 392–393: Nhà Sàn K'Ho pitched roof & notched ladder + Hồ Đa Thiện pier handrails
  w2DlWood.push(
    new THREE.ConeGeometry(4.6, 2.6, 4).rotateY(Math.PI * 0.25).translate(khX, khY + 5.85, khZ),
    new THREE.BoxGeometry(0.55, 2.4, 0.14).rotateZ(0.45).translate(khX + 3.4, khY + 1.15, khZ),
    new THREE.BoxGeometry(5.2, 0.10, 0.10).translate(dtPierX, lakeY + 1.38, dtPierZ - 0.98),
    new THREE.BoxGeometry(5.2, 0.10, 0.10).translate(dtPierX, lakeY + 1.38, dtPierZ + 0.98)
  );
  // 394–396: Lâm Viên flower-cart kiosk (with 4 canopy posts!), Nhà Thờ Con Gà stone grotto shrine & Langbiang hitching post (with 2 grounded legs!)
  w2DlArch.push(
    colorizeForMerge(new THREE.BoxGeometry(1.85, 0.95, 1.05).translate(sqX - 10.2, sqTopY + 0.55, sqZ + 2.5), '#d9534f'),
    colorizeForMerge(new THREE.BoxGeometry(1.95, 0.14, 1.25).translate(sqX - 10.2, sqTopY + 2.05, sqZ + 2.5), '#f4c526')
  );
  for (const cxO of [-0.85, 0.85]) {
    for (const czO of [-0.48, 0.48]) {
      w2DlWood.push(new THREE.CylinderGeometry(0.04, 0.045, 1.15, 5).translate(sqX - 10.2 + cxO, sqTopY + 1.50, sqZ + 2.5 + czO));
    }
  }
  w2DlStone.push(
    new THREE.ConeGeometry(1.65, 2.4, 5).translate(chX + 7.5, ctx.getHeight(chX + 7.5, chZ + 4.5) + 1.2, chZ + 4.5),
    new THREE.BoxGeometry(0.65, 1.45, 0.28).translate(cx + 12.2, terraceY + 0.72, cz - 7.5)
  );
  const hpY = ctx.getHeight(cx + 18.5, cz - 5.0);
  w2DlWood.push(
    new THREE.BoxGeometry(2.6, 0.12, 0.12).translate(cx + 18.5, hpY + 1.05, cz - 5.0),
    new THREE.CylinderGeometry(0.07, 0.08, 1.30, 5).translate(cx + 17.3, hpY + 0.45, cz - 5.0),
    new THREE.CylinderGeometry(0.07, 0.08, 1.30, 5).translate(cx + 19.7, hpY + 0.45, cz - 5.0)
  );

  const w2DlGlassM = new THREE.Mesh(mergeNormalized(w2DlGlass), dalatGlassMat);
  w2DlGlassM.castShadow = false;
  const w2DlWoodM = new THREE.Mesh(mergeNormalized(w2DlWood), ctx.materials.darkWood);
  w2DlWoodM.castShadow = false;
  const w2DlStoneM = new THREE.Mesh(mergeNormalized(w2DlStone), ctx.materials.stone);
  w2DlStoneM.castShadow = false;
  const w2DlArchM = new THREE.Mesh(mergeNormalized(w2DlArch), flowerMat);
  w2DlArchM.castShadow = false;
  group.add(w2DlGlassM, w2DlWoodM, w2DlStoneM, w2DlArchM);

  // Wave 3 Upgrades (Items 777–800): Đà Lạt Crazy-House Organic Pine Villas & Sky-Bridge,
  // Langbiang Radar Hill 1,929m Radome Bastion, Stepped Hydrangea Terraces, Ga Đà Lạt Semaphore & Lake Pergola
  const w3DlWood: THREE.BufferGeometry[] = [];
  const w3DlStone: THREE.BufferGeometry[] = [];
  const w3DlFlower: THREE.BufferGeometry[] = [];
  const w3DlPlaster: THREE.BufferGeometry[] = [];
  const w3DlGold: THREE.BufferGeometry[] = [];

  // 777–781: Crazy-House-inspired whimsical organic pine villas 1 & 2 linked by curved timber sky-bridge (cx - 28, cz + 22)
  const ch1X = cx - 28.0;
  const ch1Z = cz + 22.0;
  const ch1Y = Math.max(
    ctx.getHeight(ch1X, ch1Z),
    ctx.getHeight(ch1X - 3.2, ch1Z - 3.2),
    ctx.getHeight(ch1X + 3.2, ch1Z + 3.2)
  );
  const ch2X = cx - 20.5;
  const ch2Z = cz + 25.5;
  const ch2Y = Math.max(
    ctx.getHeight(ch2X, ch2Z),
    ctx.getHeight(ch2X - 2.6, ch2Z - 2.6),
    ctx.getHeight(ch2X + 2.6, ch2Z + 2.6)
  );
  // 777–778: Villa 1 deep retaining skirt (-3.2m), gnarled-bark cylindrical turret, tilted conical roof & round window frames
  w3DlStone.push(new THREE.BoxGeometry(6.8, 6.4, 6.8).translate(ch1X, ch1Y - 3.0, ch1Z));
  w3DlWood.push(
    new THREE.CylinderGeometry(2.15, 2.65, 5.2, 6).translate(ch1X, ch1Y + 2.6, ch1Z),
    new THREE.CylinderGeometry(0.18, 2.95, 3.4, 6).rotateZ(0.14).translate(ch1X + 0.18, ch1Y + 6.75, ch1Z)
  );
  w3DlGold.push(new THREE.CylinderGeometry(0.58, 0.58, 0.24, 6).rotateZ(Math.PI * 0.5).translate(ch1X + 2.35, ch1Y + 3.2, ch1Z));
  // 779–781: Villa 2 companion organic treehouse, elevated timber sky-bridge with grounded piers & stone mushroom stools
  const sbX = (ch1X + ch2X) * 0.5;
  const sbZ = (ch1Z + ch2Z) * 0.5;
  const sbTopY = Math.max(ch1Y, ch2Y) + 2.45;
  const sbGroundY = ctx.getHeight(sbX, sbZ) - 1.2;
  const sbPierH = Math.max(3.6, sbTopY - sbGroundY);
  w3DlStone.push(new THREE.BoxGeometry(5.4, 6.0, 5.4).translate(ch2X, ch2Y - 2.8, ch2Z));
  w3DlWood.push(
    new THREE.CylinderGeometry(1.75, 2.15, 4.4, 6).translate(ch2X, ch2Y + 2.2, ch2Z),
    new THREE.ConeGeometry(2.45, 2.8, 6).rotateZ(-0.12).translate(ch2X - 0.14, ch2Y + 5.65, ch2Z),
    // Elevated sky-bridge & deeply grounded mid-span support pier
    new THREE.BoxGeometry(8.4, 0.26, 1.45).rotateY(-0.42).translate(sbX, sbTopY, sbZ),
    new THREE.CylinderGeometry(0.18, 0.24, sbPierH, 5).translate(sbX, sbGroundY + sbPierH * 0.5, sbZ)
  );
  w3DlStone.push(
    new THREE.CylinderGeometry(0.45, 0.18, 0.58, 6).translate(ch1X + 3.6, ch1Y + 0.32, ch1Z - 2.4),
    new THREE.CylinderGeometry(0.45, 0.18, 0.58, 6).translate(ch1X + 4.8, ch1Y + 0.32, ch1Z - 1.6)
  );

  // 782–786: Đỉnh Radar Langbiang 1,929m octagonal concrete bastion, white radome cupola, steel antenna mast & viewing deck (cx - 16, cz - 14)
  const rdX = cx - 16.0;
  const rdZ = cz - 14.0;
  const rdY = Math.max(
    ctx.getHeight(rdX, rdZ),
    ctx.getHeight(rdX - 4.2, rdZ - 4.2),
    ctx.getHeight(rdX + 4.2, rdZ + 4.2),
    ctx.getHeight(rdX - 4.2, rdZ + 4.2),
    ctx.getHeight(rdX + 4.2, rdZ - 4.2)
  );
  w3DlStone.push(
    new THREE.CylinderGeometry(4.6, 5.0, 7.2, 6).translate(rdX, rdY - 3.3, rdZ),
    new THREE.CylinderGeometry(3.4, 3.6, 2.2, 6).translate(rdX, rdY + 1.35, rdZ),
    // 786: Stepped stone summit trail linking to overlook terrace
    new THREE.BoxGeometry(2.6, 0.45, 5.4).translate(rdX + 4.2, rdY - 0.15, rdZ + 4.2)
  );
  // 783: Iconic white cylindrical/geodesic radome cupola seated flush atop bastion
  w3DlPlaster.push(
    new THREE.CylinderGeometry(2.35, 2.55, 2.15, 6).translate(rdX, rdY + 3.45, rdZ),
    new THREE.ConeGeometry(2.35, 1.35, 6).translate(rdX, rdY + 5.15, rdZ)
  );
  // 784–785: Tall steel radar lattice antenna mast, twin parabolic dishes, timber viewing deck & brass elevation plaque
  w3DlGold.push(
    new THREE.CylinderGeometry(0.10, 0.24, 9.2, 5).translate(rdX - 3.2, rdY + 4.85, rdZ - 2.6),
    new THREE.CylinderGeometry(0.85, 0.18, 0.35, 6).rotateZ(Math.PI * 0.45).translate(rdX - 2.6, rdY + 7.2, rdZ - 2.6),
    new THREE.BoxGeometry(0.95, 0.55, 0.12).translate(rdX + 4.2, rdY + 1.35, rdZ)
  );
  w3DlWood.push(
    new THREE.BoxGeometry(3.4, 0.24, 5.2).translate(rdX + 4.4, rdY + 0.35, rdZ),
    new THREE.BoxGeometry(0.10, 0.95, 5.2).translate(rdX + 6.0, rdY + 0.88, rdZ)
  );

  // 787–790: 3 stepped stone-retained Vườn Hoa Cẩm Tú Cầu (Hydrangea) terraces, multi-tone blossoms, white photo arch & Hoa Dã Quỳ borders (cx + 12, cz + 26)
  const hyColors = ['#5fa8e6', '#8a7be0', '#e37ba8'];
  for (let tr = 0; tr < 3; tr++) {
    const tx = cx + 12.0;
    const tz = cz + 24.0 + tr * 3.8;
    const ty = Math.max(ctx.getHeight(tx, tz), ctx.getHeight(tx - 4.5, tz), ctx.getHeight(tx + 4.5, tz));
    w3DlStone.push(new THREE.BoxGeometry(9.6, 3.2, 3.2).translate(tx, ty - 1.4, tz));
    for (let fl = 0; fl < 5; fl++) {
      w3DlFlower.push(
        colorizeForMerge(new THREE.ConeGeometry(0.72, 0.65, 5).translate(tx - 3.6 + fl * 1.8, ty + 0.48, tz), hyColors[(tr + fl) % 3])
      );
    }
  }
  // 789: White photo-frame arch & stairs on hydrangea terrace
  const hyArchY = ctx.getHeight(cx + 12.0, cz + 27.8);
  w3DlPlaster.push(
    new THREE.BoxGeometry(0.22, 2.8, 0.22).translate(cx + 10.6, hyArchY + 1.4, cz + 27.8),
    new THREE.BoxGeometry(0.22, 2.8, 0.22).translate(cx + 13.4, hyArchY + 1.4, cz + 27.8),
    new THREE.BoxGeometry(3.1, 0.28, 0.28).translate(cx + 12.0, hyArchY + 2.85, cz + 27.8)
  );
  // 790: Hoa Dã Quỳ wild sunflower borders flanking Jeep apron (organic leafy bushes + golden blossom clusters)
  for (let dq = 0; dq < 4; dq++) {
    const dqz = cz - 9.0 + dq * 2.2;
    const dqy = ctx.getHeight(cx + 16.5, dqz);
    const bush = new THREE.IcosahedronGeometry(0.48, 1);
    bush.scale(1.15, 0.62, 1.15);
    bush.translate(cx + 16.5, dqy + 0.24, dqz);
    w3DlFlower.push(colorizeForMerge(bush, '#3a6b28'));
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + dq * 0.7;
      const bloom = new THREE.IcosahedronGeometry(0.18, 0);
      bloom.translate(cx + 16.5 + Math.cos(ba) * 0.24, dqy + 0.52 + (b % 2) * 0.08, dqz + Math.sin(ba) * 0.24);
      w3DlFlower.push(colorizeForMerge(bloom, '#f5c71a'));
    }
  }

  // 791–800: Ga Đà Lạt semaphore signal & platform benches, greenhouse cisterns, Hồ Đa Thiện 4-post pergola & swan boat,
  // Lâm Viên artichoke lamps, Nhà Thờ Con Gà steps, Nhà Sàn K'Ho gong rack, K'Lang & H'Biang floral ring & pine clusters
  const dtPergX = lakeX + 5.8;
  const dtPergZ = lakeZ - 5.2;
  const dtPergY = Math.max(
    ctx.getHeight(dtPergX, dtPergZ),
    ctx.getHeight(dtPergX - 1.8, dtPergZ - 1.5),
    ctx.getHeight(dtPergX + 1.8, dtPergZ + 1.5)
  );
  w3DlStone.push(new THREE.BoxGeometry(4.4, 3.6, 3.6).translate(dtPergX, dtPergY - 1.7, dtPergZ));
  w3DlWood.push(
    // 791–792: Ga Đà Lạt semaphore signal post & platform benches
    new THREE.CylinderGeometry(0.08, 0.10, 4.6, 5).translate(gaX + 11.2, gaTopY + 2.3, trackZ - 1.8),
    new THREE.BoxGeometry(1.85, 0.45, 0.55).translate(gaX - 3.5, gaTopY + 0.35, gaZ + 4.2),
    new THREE.BoxGeometry(1.85, 0.45, 0.55).translate(gaX + 4.5, gaTopY + 0.35, gaZ + 4.2),
    // 793: Greenhouse rainwater cistern barrels
    new THREE.CylinderGeometry(0.42, 0.42, 1.15, 6).translate(gaX + 11.6, ctx.getHeight(gaX + 11.6, gaZ) + 0.58, gaZ),
    // 794: Hồ Đa Thiện lakeside 4-post timber pine pergola (seated cleanly on Hồ Đa Thiện shore at lakeX + 5.8, lakeZ - 5.2!)
    new THREE.BoxGeometry(4.2, 0.18, 3.4).translate(dtPergX, dtPergY + 2.85, dtPergZ),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX - 1.8, dtPergY + 1.40, dtPergZ - 1.5),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX + 1.8, dtPergY + 1.40, dtPergZ - 1.5),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX - 1.8, dtPergY + 1.40, dtPergZ + 1.5),
    new THREE.CylinderGeometry(0.09, 0.11, 2.95, 5).translate(dtPergX + 1.8, dtPergY + 1.40, dtPergZ + 1.5),
    // 797–799: Nhà Thờ Con Gà benches, Nhà Sàn K'Ho outdoor gong rack & K'Lang/H'Biang totem posts
    new THREE.BoxGeometry(1.85, 0.45, 0.55).translate(chX + 5.2, ctx.getHeight(chX + 5.2, chZ + 6.5) + 0.25, chZ + 6.5),
    new THREE.CylinderGeometry(0.06, 0.07, 2.25, 5).translate(khX + 5.2, khY + 0.72, khZ - 1.2),
    new THREE.CylinderGeometry(0.06, 0.07, 2.25, 5).translate(khX + 5.2, khY + 0.72, khZ + 1.2),
    new THREE.BoxGeometry(0.08, 0.08, 2.6).translate(khX + 5.2, khY + 1.80, khZ)
  );
  // 791 semaphore blade, 795 white swan-boat silhouette on Hồ Đa Thiện, 796 Lâm Viên artichoke lamps & 798 K'Ho bronze gongs
  w3DlGold.push(
    new THREE.BoxGeometry(1.15, 0.24, 0.08).rotateZ(0.28).translate(gaX + 11.7, gaTopY + 4.25, trackZ - 1.8),
    new THREE.CylinderGeometry(0.28, 0.28, 0.06, 6).rotateZ(Math.PI * 0.5).translate(khX + 5.2, khY + 1.35, khZ - 0.55),
    new THREE.CylinderGeometry(0.28, 0.28, 0.06, 6).rotateZ(Math.PI * 0.5).translate(khX + 5.2, khY + 1.35, khZ + 0.55)
  );
  w3DlPlaster.push(
    new THREE.BoxGeometry(2.2, 0.58, 1.15).translate(dtPierX + 1.8, lakeY + 0.35, dtPierZ + 2.4),
    new THREE.CylinderGeometry(0.14, 0.22, 1.15, 5).translate(dtPierX + 2.6, lakeY + 0.95, dtPierZ + 2.4)
  );
  for (const s of [-1, 1]) {
    w3DlWood.push(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 5).translate(sqX + s * 8.5, sqTopY + 1.6, sqZ + 6.5));
    for (let k = 0; k < 2; k++) {
      w3DlFlower.push(
        colorizeForMerge(
          new THREE.PlaneGeometry(0.92, 0.72).rotateY(k * Math.PI * 0.5).translate(sqX + s * 8.5, sqTopY + 3.45, sqZ + 6.5),
          '#3ea862'
        )
      );
    }
  }
  // 800: Replaced legacy cones with botanical canopy already integrated in DaLatHighlandPineAndFlowerFoliage.

  const w3DlWoodM = new THREE.Mesh(mergeNormalized(w3DlWood), ctx.materials.darkWood);
  w3DlWoodM.castShadow = false;
  const w3DlStoneM = new THREE.Mesh(mergeNormalized(w3DlStone), ctx.materials.stone);
  w3DlStoneM.castShadow = false;
  const w3DlFlowerM = new THREE.Mesh(mergeNormalized(w3DlFlower), flowerMat);
  w3DlFlowerM.castShadow = false;
  const w3DlPlasterM = new THREE.Mesh(mergeNormalized(w3DlPlaster), ctx.materials.whitePlaster);
  w3DlPlasterM.castShadow = false;
  const w3DlGoldM = new THREE.Mesh(mergeNormalized(w3DlGold), ctx.materials.gold);
  w3DlGoldM.castShadow = false;
  group.add(w3DlWoodM, w3DlStoneM, w3DlFlowerM, w3DlPlasterM, w3DlGoldM);

  // Wave 4 Upgrades (Items 1175–1200): French Colonial Pine Villa, Đồi Chè Cầu Đất Tea Sky-Deck
  // & Windmill, 4th Rose Greenhouse, Ga Đà Lạt 2nd Carriage, Stairway to Heaven & Đà Lạt Horse Carriage
  const w4DlWood: THREE.BufferGeometry[] = [];
  const w4DlStone: THREE.BufferGeometry[] = [];
  const w4DlFlower: THREE.BufferGeometry[] = [];
  const w4DlPlaster: THREE.BufferGeometry[] = [];
  const w4DlGold: THREE.BufferGeometry[] = [];
  const w4DlGlass: THREE.BufferGeometry[] = [];

  // 1175–1178: Biệt Thự Pháp Cổ Đà Lạt (French Colonial Pine Villa at cx - 38.0, cz + 6.0)
  const fvDlX = cx - 38.0;
  const fvDlZ = cz + 6.0;
  const fvDlY = Math.max(ctx.getHeight(fvDlX, fvDlZ), ctx.getHeight(fvDlX - 4.5, fvDlZ - 4.0), ctx.getHeight(fvDlX + 4.5, fvDlZ + 4.0));
  w4DlStone.push(new THREE.BoxGeometry(9.2, 6.8, 8.2).translate(fvDlX, fvDlY - 3.2, fvDlZ));
  w4DlFlower.push(
    colorizeForMerge(new THREE.BoxGeometry(7.2, 5.4, 6.2).translate(fvDlX - 0.5, fvDlY + 2.85, fvDlZ), '#e6b85c'),
    colorizeForMerge(new THREE.ConeGeometry(5.6, 2.8, 4).rotateY(Math.PI * 0.25).translate(fvDlX - 0.5, fvDlY + 6.90, fvDlZ), '#b8422a')
  );
  w4DlPlaster.push(new THREE.BoxGeometry(0.95, 7.6, 0.95).translate(fvDlX - 3.6, fvDlY + 4.0, fvDlZ - 2.2));
  w4DlWood.push(new THREE.BoxGeometry(2.2, 0.22, 6.0).translate(fvDlX + 3.8, fvDlY + 3.25, fvDlZ));
  for (const pzO of [-2.6, -0.85, 0.85, 2.6]) {
    w4DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.25, 5).translate(fvDlX + 4.6, fvDlY + 1.65, fvDlZ + pzO));
  }

  // 1179–1181: Đồi Chè Cầu Đất (Cầu Đất Tea-Hill Wooden Sky-Deck, tea rows & iconic windmill at cx + 34.0, cz - 8.0)
  const cdX = cx + 34.0;
  const cdZ = cz - 8.0;
  const cdY = Math.max(ctx.getHeight(cdX, cdZ), ctx.getHeight(cdX - 5.0, cdZ - 4.0), ctx.getHeight(cdX + 5.0, cdZ + 4.0));
  w4DlStone.push(new THREE.BoxGeometry(9.6, 6.2, 7.6).translate(cdX, cdY - 2.9, cdZ));
  w4DlWood.push(
    new THREE.BoxGeometry(10.0, 0.26, 8.0).translate(cdX, cdY + 0.25, cdZ),
    new THREE.BoxGeometry(10.0, 0.10, 0.10).translate(cdX, cdY + 1.25, cdZ + 3.8),
    new THREE.BoxGeometry(3.6, 0.18, 3.2).translate(cdX - 2.2, cdY + 3.05, cdZ - 1.2)
  );
  for (const ox of [-3.8, -0.6]) {
    for (const oz of [-2.6, 0.2]) {
      w4DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.0, 5).translate(cdX + ox, cdY + 1.55, cdZ + oz));
    }
  }
  for (let tr = 0; tr < 4; tr++) {
    w4DlFlower.push(
      colorizeForMerge(new THREE.BoxGeometry(8.5, 0.65, 0.95).translate(cdX, cdY + 0.45, cdZ - 5.5 - tr * 1.8), '#2d7430')
    );
  }
  // 1181: Iconic white-and-gold highland wind-turbine / windmill tower
  w4DlPlaster.push(new THREE.CylinderGeometry(0.24, 0.48, 12.5, 6).translate(cdX + 4.2, cdY + 6.4, cdZ - 3.2));
  for (let bl = 0; bl < 3; bl++) {
    w4DlGold.push(new THREE.BoxGeometry(0.32, 4.2, 0.10).rotateZ((bl * Math.PI * 2) / 3).translate(cdX + 4.2, cdY + 12.6, cdZ - 2.8));
  }

  // 1182–1185: 4th Rose Greenhouse, Ga Đà Lạt switch-house, 2nd mahogany carriage & clock post
  const gh4X = gaX + 26.5;
  const gh4Z = gaZ - 6.0;
  const gh4Y = Math.max(ctx.getHeight(gh4X, gh4Z), ctx.getHeight(gh4X - 4.2, gh4Z - 2.2), ctx.getHeight(gh4X + 4.2, gh4Z + 2.2));
  w4DlStone.push(new THREE.BoxGeometry(8.8, 4.4, 4.8).translate(gh4X, gh4Y - 2.2, gh4Z));
  w4DlGlass.push(
    colorizeForMerge(new THREE.BoxGeometry(8.4, 2.2, 4.4).translate(gh4X, gh4Y + 1.1, gh4Z), '#f5d8e2'),
    colorizeForMerge(new THREE.CylinderGeometry(2.2, 2.2, 8.4, 6, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).translate(gh4X, gh4Y + 2.2, gh4Z), '#fae6ee')
  );
  w4DlWood.push(
    new THREE.BoxGeometry(2.6, 2.4, 2.2).translate(gaX + 12.5, gaTopY + 1.2, trackZ + 3.2),
    new THREE.ConeGeometry(2.1, 1.05, 4).rotateY(Math.PI * 0.25).translate(gaX + 12.5, gaTopY + 2.88, trackZ + 3.2),
    new THREE.BoxGeometry(7.0, 2.35, 2.25).translate(gaX + 16.5, gaTopY + 1.45, trackZ)
  );

  // 1186–1200: Lâm Viên boardwalk, Crazy-House mushroom gazebo, Hồ Đa Thiện ticket booth & heart raft,
  // K'Ho Cây Nêu, Stairway to Heaven photo prop, Đà Lạt horse carriage & outer pines
  w4DlWood.push(
    new THREE.BoxGeometry(8.2, 0.24, 3.2).translate(sqX + 12.5, sqTopY + 0.15, sqZ - 9.5),
    // 1191: Crazy-House mushroom gazebo
    new THREE.CylinderGeometry(0.09, 0.11, 2.8, 5).translate(ch2X + 4.5, ch2Y + 1.4, ch2Z),
    // 1194: Hồ Đa Thiện pedalo ticket booth (4 grounded posts + roof)
    new THREE.BoxGeometry(2.6, 0.18, 2.2).translate(dtPierX + 1.8, lakeY + 2.65, dtPierZ - 2.4),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 0.65, lakeY + 1.32, dtPierZ - 3.35),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 2.95, lakeY + 1.32, dtPierZ - 3.35),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 0.65, lakeY + 1.32, dtPierZ - 1.45),
    new THREE.CylinderGeometry(0.06, 0.08, 2.75, 5).translate(dtPierX + 2.95, lakeY + 1.32, dtPierZ - 1.45),
    // 1196: Nhà Sàn K'Ho outdoor Cây Nêu pole & fire-pit
    new THREE.CylinderGeometry(0.08, 0.12, 6.8, 5).translate(khX + 5.8, khY + 3.4, khZ + 3.2)
  );
  // 1195: Cafe sunshade umbrella roof (moved to terracotta/ceramic trim rather than flower mesh)
  w4DlWood.push(
    new THREE.CylinderGeometry(0.05, 0.06, 2.5, 6).translate(ch2X + 4.5, ch2Y + 1.85, ch2Z)
  );
  w4DlPlaster.push(
    new THREE.CylinderGeometry(0.18, 2.05, 0.92, 8).translate(ch2X + 4.5, ch2Y + 3.15, ch2Z)
  );
  w4DlFlower.push(
    colorizeForMerge(new THREE.CylinderGeometry(1.85, 1.85, 0.24, 6).translate(lakeX, lakeY + 0.32, lakeZ), '#e84393')
  );
  // 1197: White "Stairway to Heaven" (Nấc Thang Lên Thiên Đường) photo-prop on Hydrangea Terraces
  for (let st = 0; st < 7; st++) {
    w4DlPlaster.push(new THREE.BoxGeometry(1.45, 0.18, 0.42).translate(cx + 18.5, ctx.getHeight(cx + 18.5, cz + 26.0) + 0.35 + st * 0.42, cz + 26.0 - st * 0.38));
  }
  w4DlGold.push(new THREE.CylinderGeometry(0.04, 0.30, 0.65, 6).translate(khX + 5.8, khY + 7.1, khZ + 3.2));
  // 1200: Scenic outer highland canopy upgraded in DaLatHighlandPineAndFlowerFoliage.

  const w4DlWoodM = new THREE.Mesh(mergeNormalized(w4DlWood), ctx.materials.darkWood);
  w4DlWoodM.castShadow = false;
  const w4DlStoneM = new THREE.Mesh(mergeNormalized(w4DlStone), ctx.materials.stone);
  w4DlStoneM.castShadow = false;
  const w4DlFlowerM = new THREE.Mesh(mergeNormalized(w4DlFlower), flowerMat);
  w4DlFlowerM.castShadow = false;
  const w4DlPlasterM = new THREE.Mesh(mergeNormalized(w4DlPlaster), ctx.materials.whitePlaster);
  w4DlPlasterM.castShadow = false;
  const w4DlGoldM = new THREE.Mesh(mergeNormalized(w4DlGold), ctx.materials.gold);
  w4DlGoldM.castShadow = false;
  const w4DlGlassM = new THREE.Mesh(mergeNormalized(w4DlGlass), dalatGlassMat);
  w4DlGlassM.castShadow = false;
  group.add(w4DlWoodM, w4DlStoneM, w4DlFlowerM, w4DlPlasterM, w4DlGoldM, w4DlGlassM);

  // Wave 5 Upgrades (Items 1576–1598, 1600): 2nd French Colonial Pine Villa, Đà Lạt Flower Garden
  // Pergola & Seasonal Parterres, Ga Đà Lạt Steam Water-Tower Crane, Baggage Cart & Langbiang Coffee Kiosk
  const w5DlWood: THREE.BufferGeometry[] = [];
  const w5DlStone: THREE.BufferGeometry[] = [];
  const w5DlFlower: THREE.BufferGeometry[] = [];
  const w5DlPlaster: THREE.BufferGeometry[] = [];
  const w5DlGold: THREE.BufferGeometry[] = [];

  // 1576–1581: Biệt Thự Pháp Cổ #2 (2nd French Colonial Pine Villa at cx - 38.0, cz - 14.0)
  const fv2X = cx - 38.0;
  const fv2Z = cz - 14.0;
  const fv2Y = Math.max(ctx.getHeight(fv2X, fv2Z), ctx.getHeight(fv2X - 4.5, fv2Z - 4.0), ctx.getHeight(fv2X + 4.5, fv2Z + 4.0));
  w5DlStone.push(new THREE.BoxGeometry(9.2, 6.8, 8.2).translate(fv2X, fv2Y - 3.25, fv2Z));
  w5DlFlower.push(
    colorizeForMerge(new THREE.BoxGeometry(7.0, 5.2, 6.0).translate(fv2X - 0.5, fv2Y + 2.75, fv2Z), '#eed6a0'),
    colorizeForMerge(new THREE.ConeGeometry(5.5, 2.7, 4).rotateY(Math.PI * 0.25).translate(fv2X - 0.5, fv2Y + 6.65, fv2Z), '#a93b28'),
    // 1581: Hydrangea & mimosa flowerbed borders
    colorizeForMerge(new THREE.BoxGeometry(5.8, 0.58, 1.15).translate(fv2X + 4.8, fv2Y + 0.42, fv2Z - 2.4), '#5c92e8'),
    colorizeForMerge(new THREE.BoxGeometry(5.8, 0.58, 1.15).translate(fv2X + 4.8, fv2Y + 0.42, fv2Z + 2.4), '#f4c430')
  );
  // 1578–1580: Dormer, stone chimney, 4-post covered veranda & stone gate pillars
  w5DlPlaster.push(
    new THREE.BoxGeometry(1.45, 1.25, 1.65).translate(fv2X + 1.8, fv2Y + 5.85, fv2Z),
    new THREE.BoxGeometry(0.95, 7.4, 0.95).translate(fv2X - 3.5, fv2Y + 3.9, fv2Z + 2.2)
  );
  w5DlWood.push(new THREE.BoxGeometry(2.2, 0.22, 5.8).translate(fv2X + 3.8, fv2Y + 3.18, fv2Z));
  for (const pzO of [-2.5, -0.85, 0.85, 2.5]) {
    w5DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.20, 5).translate(fv2X + 4.6, fv2Y + 1.60, fv2Z + pzO));
  }
  w5DlStone.push(
    new THREE.BoxGeometry(0.75, 2.1, 0.75).translate(fv2X + 6.8, fv2Y + 1.05, fv2Z - 1.8),
    new THREE.BoxGeometry(0.75, 2.1, 0.75).translate(fv2X + 6.8, fv2Y + 1.05, fv2Z + 1.8)
  );
  w5DlGold.push(new THREE.BoxGeometry(0.16, 0.28, 3.4).translate(fv2X + 6.8, fv2Y + 2.25, fv2Z));

  // 1582–1590: Vườn Hoa Thành Phố Đà Lạt (Flower Garden Terrace, Pergola & Seasonal Parterres at cx + 20.0, cz + 16.0)
  const fgX = cx + 20.0;
  const fgZ = cz + 16.0;
  const fgY = Math.max(ctx.getHeight(fgX, fgZ), ctx.getHeight(fgX - 4.8, fgZ - 4.2), ctx.getHeight(fgX + 4.8, fgZ + 4.2));
  w5DlStone.push(new THREE.BoxGeometry(10.0, 5.6, 8.8).translate(fgX, fgY - 2.65, fgZ));
  // 1583–1584: Whitewashed floral archway & 4-post hydrangea pergola
  w5DlPlaster.push(
    new THREE.CylinderGeometry(0.10, 0.12, 3.4, 5).translate(fgX - 4.6, fgY + 1.70, fgZ - 1.5),
    new THREE.CylinderGeometry(0.10, 0.12, 3.4, 5).translate(fgX - 4.6, fgY + 1.70, fgZ + 1.5),
    new THREE.BoxGeometry(0.28, 0.34, 3.4).translate(fgX - 4.6, fgY + 3.42, fgZ)
  );
  w5DlWood.push(
    new THREE.BoxGeometry(4.2, 0.18, 3.4).translate(fgX + 1.8, fgY + 3.05, fgZ),
    new THREE.BoxGeometry(2.2, 0.46, 0.56).translate(fgX + 1.8, fgY + 0.42, fgZ),
    new THREE.BoxGeometry(1.85, 0.46, 0.54).translate(fgX - 1.8, fgY + 0.42, fgZ + 3.2),
    // 1589: Decorative garden windmill ornament
    new THREE.CylinderGeometry(0.45, 0.72, 3.2, 6).translate(fgX - 1.8, fgY + 1.72, fgZ - 2.6)
  );
  for (const ox of [-0.1, 3.7]) {
    for (const oz of [-1.4, 1.4]) {
      w5DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 3.05, 5).translate(fgX + ox, fgY + 1.52, fgZ + oz));
    }
  }
  for (let bl = 0; bl < 4; bl++) {
    w5DlGold.push(new THREE.BoxGeometry(0.22, 2.2, 0.08).rotateZ((bl * Math.PI) / 2).translate(fgX - 1.8, fgY + 3.25, fgZ - 2.0));
  }
  // 1585–1588: 4 stepped circular seasonal flowerbed parterres
  const parterreSpecs: Array<[number, number, string]> = [
    [-2.4, 0.6, '#5c92e8'],
    [-0.2, 2.6, '#f4c430'],
    [2.8, -2.8, '#f28db2'],
    [3.2, 2.8, '#8e6bd6']
  ];
  for (const [px, pz, col] of parterreSpecs) {
    w5DlFlower.push(colorizeForMerge(new THREE.CylinderGeometry(1.05, 1.25, 0.52, 6).translate(fgX + px, fgY + 0.42, fgZ + pz), col));
  }

  // 1591–1598, 1600: Ga Đà Lạt steam water-tower crane, baggage cart, clock-arch gantry, cog-rail buffer stop,
  // Hồ Đa Thiện 2nd swan-boat & floral heart-arch, Langbiang summit coffee kiosk, Lâm Viên artichoke bollards & outer pines
  w5DlWood.push(
    // 1591–1594: Steam water-tower crane, baggage handcart, clock-arch gantry & cog-rail buffer stop
    new THREE.CylinderGeometry(0.18, 0.24, 4.4, 6).translate(gaX + 18.5, gaTopY + 2.2, trackZ - 3.2),
    new THREE.BoxGeometry(1.85, 0.18, 0.18).translate(gaX + 18.5, gaTopY + 4.2, trackZ - 2.4),
    new THREE.BoxGeometry(1.35, 0.52, 0.85).translate(gaX + 1.2, gaTopY + 0.42, gaZ + 4.4),
    new THREE.CylinderGeometry(0.08, 0.10, 3.8, 5).translate(gaX + 6.5, gaTopY + 1.9, gaZ + 4.2),
    new THREE.CylinderGeometry(0.08, 0.10, 3.8, 5).translate(gaX + 10.5, gaTopY + 1.9, gaZ + 4.2),
    new THREE.BoxGeometry(4.4, 0.32, 0.24).translate(gaX + 8.5, gaTopY + 3.78, gaZ + 4.2),
    new THREE.BoxGeometry(0.55, 1.15, 2.2).translate(gaX + 21.5, gaTopY + 0.62, trackZ)
  );
  w5DlGold.push(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 6).rotateX(Math.PI * 0.5).translate(gaX + 8.5, gaTopY + 4.18, gaZ + 4.2));
  // 1595–1596: Hồ Đa Thiện 2nd white swan-boat & lakeside floral heart-arch
  w5DlPlaster.push(
    new THREE.BoxGeometry(2.2, 0.58, 1.15).translate(dtPierX - 2.4, lakeY + 0.35, dtPierZ + 2.2),
    new THREE.CylinderGeometry(0.14, 0.22, 1.15, 5).translate(dtPierX - 1.6, lakeY + 0.95, dtPierZ + 2.2),
    new THREE.BoxGeometry(2.6, 2.8, 0.28).translate(dtPierX - 2.8, lakeY + 1.55, dtPierZ - 2.2)
  );
  // 1597–1598: Đỉnh Langbiang 4-post summit coffee kiosk & Lâm Viên artichoke bollards
  const lkX = cx - 10.5;
  const lkZ = cz - 14.5;
  const lkY = Math.max(ctx.getHeight(lkX, lkZ), ctx.getHeight(lkX - 2.0, lkZ - 1.8), ctx.getHeight(lkX + 2.0, lkZ + 1.8));
  w5DlStone.push(new THREE.BoxGeometry(4.4, 4.8, 3.8).translate(lkX, lkY - 2.25, lkZ));
  w5DlWood.push(
    new THREE.BoxGeometry(3.8, 0.20, 3.2).translate(lkX, lkY + 2.95, lkZ),
    new THREE.BoxGeometry(2.6, 0.88, 0.72).translate(lkX, lkY + 0.58, lkZ)
  );
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.3, 1.3]) {
      w5DlWood.push(new THREE.CylinderGeometry(0.08, 0.10, 2.95, 5).translate(lkX + ox, lkY + 1.48, lkZ + oz));
    }
  }
  for (const s of [-1, 1]) {
    w5DlGold.push(new THREE.CylinderGeometry(0.16, 0.22, 0.95, 6).translate(sqX + s * 11.5, sqTopY + 0.55, sqZ - 5.5));
    for (let k = 0; k < 2; k++) {
      w5DlFlower.push(
        colorizeForMerge(
          new THREE.PlaneGeometry(0.68, 0.54).rotateY(k * Math.PI * 0.5).translate(sqX + s * 11.5, sqTopY + 1.25, sqZ - 5.5),
          '#3ea862'
        )
      );
    }
  }
  // 1600: Distant outer highland canopy upgraded in DaLatHighlandPineAndFlowerFoliage.

  const w5DlWoodM = new THREE.Mesh(mergeNormalized(w5DlWood), ctx.materials.darkWood);
  w5DlWoodM.castShadow = false;
  const w5DlStoneM = new THREE.Mesh(mergeNormalized(w5DlStone), ctx.materials.stone);
  w5DlStoneM.castShadow = false;
  const w5DlFlowerM = new THREE.Mesh(mergeNormalized(w5DlFlower), flowerMat);
  w5DlFlowerM.castShadow = false;
  const w5DlPlasterM = new THREE.Mesh(mergeNormalized(w5DlPlaster), ctx.materials.whitePlaster);
  w5DlPlasterM.castShadow = false;
  const w5DlGoldM = new THREE.Mesh(mergeNormalized(w5DlGold), ctx.materials.gold);
  w5DlGoldM.castShadow = false;
  group.add(w5DlWoodM, w5DlStoneM, w5DlFlowerM, w5DlPlasterM, w5DlGoldM);

  // Wave 17 Real-Photo QC Upgrades (Đà Lạt Langbiang):
  // Radar Hill panoramic coin-operated viewing binoculars along the overlook terrace,
  // K'Lang & H'Biang statue Tây Nguyên ethnic headwear/sash & stepped stone flower-curb border,
  // and carved summit directional trail signpost near the East archway!
  const w17DlBronze: THREE.BufferGeometry[] = [];
  const w17DlStone: THREE.BufferGeometry[] = [];
  const w17DlWood: THREE.BufferGeometry[] = [];
  const w17DlGold: THREE.BufferGeometry[] = [];

  // 2 Radar Hill coin-operated panoramic viewing binoculars along the southern/SW overlook balustrade
  for (const bAng of [Math.PI * 0.58, Math.PI * 0.88]) {
    const bx = cx + Math.cos(bAng) * 12.2;
    const bz = cz + Math.sin(bAng) * 12.2;
    addCyl(w17DlBronze, 0.16, 0.22, 0.18, 6, bx, terraceY + 0.09, bz);
    addCyl(w17DlBronze, 0.07, 0.08, 1.25, 6, bx, terraceY + 0.78, bz);
    for (const side of [-0.08, 0.08]) {
      const rx = bx + Math.cos(bAng + Math.PI * 0.5) * side;
      const rz = bz + Math.sin(bAng + Math.PI * 0.5) * side;
      addCyl(w17DlGold, 0.055, 0.045, 0.44, 6, rx, terraceY + 1.48, rz, 0, -bAng, Math.PI * 0.46);
    }
  }
  // K'Lang & H'Biang statue stepped stone flower-bed border + ethnic Central Highlands headwear & woven sash relief
  addCyl(w17DlStone, 2.25, 2.42, 0.28, 8, statX, terraceY + 0.14, statZ);
  addBox(w17DlGold, 2.42, 0.10, 2.42, statX, terraceY + 1.42, statZ);
  addCone(w17DlBronze, 0.22, 0.20, 6, statX - 0.16, terraceY + 4.18, statZ + 0.04);
  addCyl(w17DlGold, 0.28, 0.26, 0.14, 6, statX - 0.24, terraceY + 2.86, statZ, 0, 0, -0.10);
  addCyl(w17DlGold, 0.25, 0.24, 0.14, 6, statX + 0.22, terraceY + 2.76, statZ, 0, 0, 0.12);
  // Langbiang summit directional trail signpost grounded on East terrace approach
  addCyl(w17DlWood, 0.08, 0.10, 2.65, 6, cx + 11.8, terraceY + 1.32, cz + 4.2);
  addBox(w17DlWood, 0.95, 0.22, 0.08, cx + 12.22, terraceY + 2.38, cz + 4.2, 0.25);
  addBox(w17DlWood, 0.90, 0.22, 0.08, cx + 11.42, terraceY + 2.02, cz + 4.2, -0.35);

  const w17DlBronzeM = new THREE.Mesh(mergeNormalized(w17DlBronze), ctx.materials.bronze);
  w17DlBronzeM.castShadow = false;
  const w17DlStoneM = new THREE.Mesh(mergeNormalized(w17DlStone), ctx.materials.stone);
  w17DlStoneM.castShadow = false;
  w17DlStoneM.receiveShadow = true;
  const w17DlWoodM = new THREE.Mesh(mergeNormalized(w17DlWood), ctx.materials.darkWood);
  w17DlWoodM.castShadow = false;
  const w17DlGoldM = new THREE.Mesh(mergeNormalized(w17DlGold), ctx.materials.gold);
  w17DlGoldM.castShadow = false;
  group.add(w17DlBronzeM, w17DlStoneM, w17DlWoodM, w17DlGoldM);

  // Wave 23 Real-Photo QC Upgrades (Đà Lạt Langbiang):
  // Rustic highland-pine wooden trailhead arch framing the East summit approach corridor
  // plus a slatted pine-ridge panoramic viewing bench & trail-map lectern on the NE overlook terrace!
  const w23DlWood: THREE.BufferGeometry[] = [];
  const w23DlStone: THREE.BufferGeometry[] = [];
  const w23DlGold: THREE.BufferGeometry[] = [];

  // Wooden trailhead arch at (cx + 19.2, cz) — pine-free East corridor, grounded deeply on ridge slope
  const w23ArchX = cx + 19.2;
  const w23ArchZ = cz;
  const w23ArchY = Math.min(ctx.getHeight(w23ArchX, w23ArchZ - 2.3), ctx.getHeight(w23ArchX, w23ArchZ + 2.3));
  for (const w23Side of [-1, 1]) {
    const w23Pz = w23ArchZ + w23Side * 2.3;
    // Deep stone post footing + heavy highland-pine log column + diagonal knee brace
    addBox(w23DlStone, 0.72, 1.45, 0.72, w23ArchX, w23ArchY - 0.35, w23Pz);
    addCyl(w23DlWood, 0.16, 0.20, 4.15, 6, w23ArchX, w23ArchY + 2.35, w23Pz);
    addBox(w23DlWood, 0.16, 0.16, 1.15, w23ArchX, w23ArchY + 3.62, w23Pz - w23Side * 0.52, 0, w23Side * 0.72, 0);
    // Flanking low trailhead log bollards
    addCyl(w23DlWood, 0.12, 0.14, 1.25, 5, w23ArchX + 1.45, w23ArchY + 0.45, w23Pz + w23Side * 0.85);
  }
  // Double timber cross-lintel beams, pitched gable shingle canopy roof & brass crest plaque
  addBox(w23DlWood, 0.28, 0.26, 5.4, w23ArchX, w23ArchY + 4.15, w23ArchZ);
  addBox(w23DlWood, 0.22, 0.18, 5.0, w23ArchX, w23ArchY + 3.58, w23ArchZ);
  addBox(w23DlWood, 0.92, 0.10, 5.7, w23ArchX - 0.36, w23ArchY + 4.54, w23ArchZ, 0, 0, 0.36);
  addBox(w23DlWood, 0.92, 0.10, 5.7, w23ArchX + 0.36, w23ArchY + 4.54, w23ArchZ, 0, 0, -0.36);
  addBox(w23DlWood, 0.18, 0.18, 5.8, w23ArchX, w23ArchY + 4.74, w23ArchZ);
  addBox(w23DlGold, 0.34, 0.42, 1.85, w23ArchX, w23ArchY + 3.86, w23ArchZ);

  // Pine-ridge panoramic viewing bench & trail-map lectern on the NE overlook terrace (r = 13.04m < 14.2m)
  const w23BenchX = cx + 12.2;
  const w23BenchZ = cz - 4.6;
  const w23BenchYaw = 0.36;
  const w23BCos = Math.cos(w23BenchYaw);
  const w23BSin = Math.sin(w23BenchYaw);
  // 3 grounded timber bench leg trestles
  for (const w23Bo of [-0.95, 0.0, 0.95]) {
    const w23Lx = w23BenchX + w23BSin * w23Bo;
    const w23Lz = w23BenchZ + w23BCos * w23Bo;
    addBox(w23DlWood, 0.56, 0.44, 0.12, w23Lx, terraceY + 0.22, w23Lz, w23BenchYaw);
    // Backrest support uprights
    addBox(w23DlWood, 0.10, 0.58, 0.10, w23Lx - w23BCos * 0.24, terraceY + 0.68, w23Lz + w23BSin * 0.24, w23BenchYaw, 0, 0.18);
  }
  // 3 contoured seat slats + 2 angled backrest slats + twin armrests
  for (const w23So of [-0.18, 0.0, 0.18]) {
    addBox(w23DlWood, 0.14, 0.06, 2.35, w23BenchX + w23BCos * w23So, terraceY + 0.46, w23BenchZ - w23BSin * w23So, w23BenchYaw);
  }
  for (const w23Bh of [0.68, 0.88]) {
    addBox(w23DlWood, 0.06, 0.14, 2.35, w23BenchX - w23BCos * 0.26, terraceY + w23Bh, w23BenchZ + w23BSin * 0.26, w23BenchYaw, 0, 0.18);
  }
  for (const w23Ao of [-1.14, 1.14]) {
    addBox(w23DlWood, 0.52, 0.08, 0.10, w23BenchX + w23BSin * w23Ao, terraceY + 0.66, w23BenchZ + w23BCos * w23Ao, w23BenchYaw);
  }
  // Trail-map lectern stand beside the viewing bench
  const w23MapX = w23BenchX + w23BSin * 1.65;
  const w23MapZ = w23BenchZ + w23BCos * 1.65;
  addBox(w23DlStone, 0.48, 0.16, 0.48, w23MapX, terraceY + 0.08, w23MapZ, w23BenchYaw);
  addCyl(w23DlWood, 0.06, 0.075, 1.05, 5, w23MapX, terraceY + 0.62, w23MapZ);
  addBox(w23DlGold, 0.56, 0.06, 0.78, w23MapX, terraceY + 1.16, w23MapZ, w23BenchYaw, 0, -0.42);

  const w23DlWoodM = new THREE.Mesh(mergeNormalized(w23DlWood), ctx.materials.darkWood);
  w23DlWoodM.castShadow = false;
  const w23DlStoneM = new THREE.Mesh(mergeNormalized(w23DlStone), ctx.materials.stone);
  w23DlStoneM.castShadow = false;
  w23DlStoneM.receiveShadow = true;
  const w23DlGoldM = new THREE.Mesh(mergeNormalized(w23DlGold), ctx.materials.gold);
  w23DlGoldM.castShadow = false;
  group.add(w23DlWoodM, w23DlStoneM, w23DlGoldM);

  group.add(stoneMesh, woodMesh, roofMesh, barkMesh, flowerMesh, bronzeMesh);
  ctx.scene.add(group);
  return group;
}
