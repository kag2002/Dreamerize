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
 * 6. Northern Landscape Accents:
 * - 4 distant towering Hạ Long Bay karst islands with weathered mossy tint & tropical jungle foliage crowns
 * - 4-house Mù Cang Chải highland timber stilt hamlet with slatted walls, shuttered windows, bamboo_x veranda
 *   railings, palm-thatch pitched roofs crowned with crossed Khau Cút gable finials, wooden looms & golden corn racks.
 */
function buildNorthernLandscapeAccents(ctx: VietnamBuilderContext): void {
  const group = new THREE.Group();
  group.name = 'NorthernLandscapeAccents';

  const mossyKarstMat = ctx.materials.granite;

  const karstJungleMat =
    ctx.materialLib?.getOrCreateStandard({ color: '#2b5e28', roughness: 0.80, side: THREE.DoubleSide }) ??
    ctx.materials.darkWood;

  const goldenCornMat = ctx.materials.yellowOchrePlaster;
  const brocadeClothMat = ctx.materials.crimsonLacquer;

  const karstParts: THREE.BufferGeometry[] = [];
  const karstFoliageParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const cornParts: THREE.BufferGeometry[] = [];
  const brocadeParts: THREE.BufferGeometry[] = [];

  // 1. 4 distant towering Hạ Long Bay karst islands with weathered mossy stone & lush tropical jungle crowns
  const isletSpecs = [
    { seed: 811, r: 25.0, h: 74.0, x: -245, z: -480, lx: 3.2, lz: -1.4 },
    { seed: 812, r: 29.0, h: 88.0, x: 185, z: -515, lx: -3.5, lz: 1.6 },
    { seed: 813, r: 27.0, h: 82.0, x: -75, z: -590, lx: 2.2, lz: 2.4 },
    { seed: 814, r: 23.0, h: 68.0, x: 345, z: -625, lx: -2.4, lz: -1.8 }
  ];
  for (const k of isletSpecs) {
    const geo = createHaLongKarstGeometry(k.seed, k.r, k.h, k.lx, k.lz);
    geo.translate(k.x, -2.4, k.z);
    karstParts.push(geo);

    // Fix floating shrubs on Ha Long archType === 0 spire by keeping radial placement tightly inside spire taper (rad * 0.40)
    const isSpire = Math.abs(Math.floor(k.seed)) % 3 === 0;
    const topX = k.x + k.lx;
    const topZ = k.z + k.lz;
    const topY = k.h - (isSpire ? 6.2 : 4.2);
    const crownR = isSpire ? k.r * 0.36 : k.r * 0.60;
    const crown = createSculptedRockGeometry(k.seed + 50, crownR, k.h * 0.13, crownR, 2);
    crown.translate(topX, topY, topZ);
    karstFoliageParts.push(crown);

    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2 + k.seed * 0.4;
      const fracH = 0.56 + (c % 3) * 0.14;
      const baseRad = k.r * (0.72 - fracH * 0.25);
      const rad = isSpire ? baseRad * 0.40 : baseRad * 0.92;
      const puffR = isSpire ? k.r * 0.20 : k.r * 0.27;
      const puff = createSculptedRockGeometry(
        k.seed + 70 + c * 11,
        puffR,
        k.h * 0.075,
        puffR,
        1
      );
      puff.translate(
        k.x + k.lx * fracH + Math.cos(ca) * rad,
        k.h * fracH - 2.4,
        k.z + k.lz * fracH + Math.sin(ca) * rad
      );
      karstFoliageParts.push(puff);
    }
  }

  // 2. 4-House Mù Cang Chải Highland Timber Stilt Hamlet (*Bản Nhà Sàn Thái / H'Mông*)
  const stiltSpecs = [
    { x: -155, z: -25, rotY: 0.35, scaleXZ: 1.0, deckH: 2.25 },
    { x: -225, z: -62, rotY: -0.25, scaleXZ: 0.86, deckH: 2.65 },
    { x: -178, z: -42, rotY: 0.18, scaleXZ: 1.12, deckH: 2.15 },
    { x: -202, z: -30, rotY: -0.42, scaleXZ: 0.92, deckH: 2.55 }
  ];
  for (let hi = 0; hi < stiltSpecs.length; hi++) {
    const sh = stiltSpecs[hi];
    ctx.exclusionCircles.push({ x: sh.x, z: sh.z, r: 11.5 });

    const postXs = [-4.0 * sh.scaleXZ, -1.35 * sh.scaleXZ, 1.35 * sh.scaleXZ, 4.0 * sh.scaleXZ];
    const postZs = [-2.9 * sh.scaleXZ, 0, 2.9 * sh.scaleXZ];
    let maxGroundY = -Infinity;
    const cornerGrounds: Array<{ ox: number; oz: number; gy: number }> = [];

    for (const ox of postXs) {
      for (const oz of postZs) {
        const wx = sh.x + ox * Math.cos(sh.rotY) + oz * Math.sin(sh.rotY);
        const wz = sh.z - ox * Math.sin(sh.rotY) + oz * Math.cos(sh.rotY);
        const gy = ctx.getHeight(wx, wz);
        if (gy > maxGroundY) maxGroundY = gy;
        cornerGrounds.push({ ox: ox / sh.scaleXZ, oz: oz / sh.scaleXZ, gy });
      }
    }

    const deckY = maxGroundY + sh.deckH;
    const localStone: THREE.BufferGeometry[] = [];
    const localWood: THREE.BufferGeometry[] = [];
    const localRoof: THREE.BufferGeometry[] = [];
    const localVoid: THREE.BufferGeometry[] = [];
    const localCorn: THREE.BufferGeometry[] = [];
    const localBrocade: THREE.BufferGeometry[] = [];

    // 12 timber stilts seated firmly on carved SQUARE STONE FOOTING PADS (*đá kê chân cột*)
    for (const p of cornerGrounds) {
      localStone.push(makeBox(0.56, 1.45, 0.56, p.ox, p.gy - 0.50, p.oz));
      localStone.push(makeBox(0.46, 0.16, 0.46, p.ox, p.gy + 0.28, p.oz));
      const postBot = p.gy + 0.24;
      const postTop = deckY + 2.85;
      const postH = Math.max(1.5, postTop - postBot);
      localWood.push(makeCylinder(0.15, 0.18, postH, 8, p.ox, postBot + postH * 0.5, p.oz));
    }

    // Under-deck horizontal tie beams
    for (const oz of postZs) {
      localWood.push(makeBox(8.4, 0.22, 0.22, 0, deckY - 0.35, oz));
    }
    for (const ox of postXs) {
      localWood.push(makeBox(0.22, 0.22, 6.2, ox, deckY - 0.55, 0));
    }

    // Raised timber plank floor deck
    localWood.push(makeBox(9.4, 0.26, 7.2, 0, deckY, 0));

    // Slatted wooden walls (vertical plank relief) with open doorway & shuttered windows
    const wallH = 2.65;
    const houseZ = -0.55;
    const houseW = 8.2;
    const houseD = 4.8;
    // Inner structural shell recessed slightly + vertical wooden plank slats on all 4 sides
    localWood.push(makeBox(houseW - 0.16, wallH, houseD - 0.16, 0, deckY + 0.13 + wallH * 0.5, houseZ));
    for (let sx = -3.85; sx <= 3.85; sx += 0.55) {
      // Skip doorway & window slots on front wall (+Z = houseZ + 2.4 = 1.85)
      const inDoor = Math.abs(sx - 1.35) < 0.72;
      const inWinL = Math.abs(sx + 1.85) < 0.65;
      if (!inDoor && !inWinL) {
        localWood.push(makeBox(0.18, wallH, 0.10, sx, deckY + 0.13 + wallH * 0.5, houseZ + houseD * 0.5 + 0.02));
      }
      localWood.push(makeBox(0.18, wallH, 0.10, sx, deckY + 0.13 + wallH * 0.5, houseZ - houseD * 0.5 - 0.02));
    }
    for (let sz = houseZ - 2.1; sz <= houseZ + 2.1; sz += 0.55) {
      localWood.push(makeBox(0.10, wallH, 0.18, -houseW * 0.5 - 0.02, deckY + 0.13 + wallH * 0.5, sz));
      localWood.push(makeBox(0.10, wallH, 0.18, houseW * 0.5 + 0.02, deckY + 0.13 + wallH * 0.5, sz));
    }

    // Front recessed doorway with open timber door leaf
    const doorX = 1.35;
    const frontZ = houseZ + houseD * 0.5;
    localVoid.push(makeBox(1.18, 1.92, 0.18, doorX, deckY + 1.12, frontZ + 0.02));
    localWood.push(makeBox(0.14, 2.02, 0.22, doorX - 0.64, deckY + 1.15, frontZ + 0.05));
    localWood.push(makeBox(0.14, 2.02, 0.22, doorX + 0.64, deckY + 1.15, frontZ + 0.05));
    localWood.push(makeBox(1.42, 0.16, 0.22, doorX, deckY + 2.18, frontZ + 0.05));
    localWood.push(makeBox(0.95, 1.88, 0.10, doorX - 0.92, deckY + 1.12, frontZ + 0.42, 0.68));

    // FIX MCC-03: Louvered shuttered windows with lower vertical wooden balusters (*chấn song*) & wide-open 75° shutters (ref 77!)
    const winX = -1.85;
    localVoid.push(makeBox(1.15, 1.05, 0.18, winX, deckY + 1.58, frontZ + 0.02));
    localWood.push(makeBox(1.32, 0.12, 0.22, winX, deckY + 1.04, frontZ + 0.06));
    localWood.push(makeBox(1.32, 0.12, 0.22, winX, deckY + 2.12, frontZ + 0.06));
    // Lower half vertical wooden window balusters (*chấn song gỗ*)
    for (let wb = -2; wb <= 2; wb++) {
      localWood.push(makeBox(0.055, 0.56, 0.06, winX + wb * 0.22, deckY + 1.34, frontZ + 0.05));
    }
    localWood.push(makeBox(1.22, 0.06, 0.08, winX, deckY + 1.62, frontZ + 0.06));
    for (const sSide of [-1, 1]) {
      localWood.push(
        makeBox(0.54, 1.02, 0.08, winX + sSide * 0.78, deckY + 1.58, frontZ + 0.26, sSide * -1.15)
      );
    }
    // Side shuttered window
    localVoid.push(makeBox(0.18, 0.92, 1.08, houseW * 0.5 + 0.02, deckY + 1.62, houseZ));
    localWood.push(makeBox(0.22, 0.12, 1.24, houseW * 0.5 + 0.05, deckY + 1.14, houseZ));
    localWood.push(makeBox(0.22, 0.12, 1.24, houseW * 0.5 + 0.05, deckY + 2.10, houseZ));

    // Authentic `bamboo_x` veranda railings around open front & side deck (leaving stair opening at x in [1.4..3.0])
    localWood.push(
      ...createPiercedBalustradeParts(-4.5, 3.45, 1.35, 3.45, deckY + 0.13, 0.92, 'bamboo_x'),
      ...createPiercedBalustradeParts(3.05, 3.45, 4.5, 3.45, deckY + 0.13, 0.92, 'bamboo_x'),
      ...createPiercedBalustradeParts(-4.5, 1.85, -4.5, 3.45, deckY + 0.13, 0.92, 'bamboo_x'),
      ...createPiercedBalustradeParts(4.5, 1.85, 4.5, 3.45, deckY + 0.13, 0.92, 'bamboo_x')
    );

    // Downhill access stair with timber handrail anchored continuously to terrain
    const stairTopZ = 3.55;
    const stairBotZ = 7.40;
    const stairMidX = 2.2;
    const getLocalGround = (ox: number, oz: number) => {
      const wx = sh.x + ox * Math.cos(sh.rotY) + oz * Math.sin(sh.rotY);
      const wz = sh.z - ox * Math.sin(sh.rotY) + oz * Math.cos(sh.rotY);
      return ctx.getHeight(wx, wz);
    };
    const botGroundY =
      Math.min(
        getLocalGround(stairMidX - 0.7, stairBotZ),
        getLocalGround(stairMidX, stairBotZ),
        getLocalGround(stairMidX + 0.7, stairBotZ)
      ) - 0.8;
    const dropY = Math.max(1.0, deckY - botGroundY);
    const runZ = stairBotZ - stairTopZ;
    const numSteps = Math.max(8, Math.ceil(dropY / 0.32));
    for (let s = 0; s < numSteps; s++) {
      const t = s / (numSteps - 1);
      const sy = THREE.MathUtils.lerp(deckY - 0.12, botGroundY + 0.15, t);
      const sz = THREE.MathUtils.lerp(stairTopZ + 0.2, stairBotZ - 0.2, t);
      localWood.push(makeBox(1.45, 0.16, 0.44, stairMidX, sy, sz));
    }
    localWood.push(makeBox(1.8, 1.4, 1.2, stairMidX, botGroundY + 0.1, stairBotZ));
    // FIX MCC-04: Levelled earthen/stone under-stilt courtyard pad, 2-step concrete landing, low bamboo yard fence & crimson celosia blooms (ref 77!)
    const yardPadY = maxGroundY - 0.18;
    localStone.push(makeBox(10.6, 0.85, 8.2, 0, yardPadY - 0.32, 0.4));
    // 2-step concrete landing pad at bottom of timber staircase
    localStone.push(
      makeBox(2.15, 0.34, 1.35, stairMidX, botGroundY + 0.42, stairBotZ + 0.55),
      makeBox(2.35, 0.24, 0.75, stairMidX, botGroundY + 0.20, stairBotZ + 1.38)
    );
    // Low woven bamboo fence bordering front-left yard + crimson celosia (*hoa mào gà*) flower clusters
    localWood.push(
      ...createPiercedBalustradeParts(-5.2, 4.8, 0.8, 4.8, yardPadY + 0.08, 0.78, 'bamboo_x')
    );
    for (const fx of [-4.4, -3.1, -1.6, -0.2]) {
      localBrocade.push(new THREE.SphereGeometry(0.24, 5, 4).translate(fx, yardPadY + 0.36, 4.35));
    }

    const stringerLen = Math.hypot(runZ, dropY) + 0.4;
    const stringerAngle = -Math.atan2(runZ, dropY);
    const midY = (deckY + botGroundY) * 0.5;
    const midZ = (stairTopZ + stairBotZ) * 0.5;
    for (const sx of [1.45, 2.95]) {
      const stringer = makeBox(0.15, stringerLen, 0.22, 0, 0, 0);
      stringer.rotateX(stringerAngle);
      stringer.translate(sx, midY, midZ);
      localWood.push(stringer);
      // Inclined stair handrail
      const handrail = makeBox(0.08, stringerLen, 0.08, 0, 0, 0);
      handrail.rotateX(stringerAngle);
      handrail.translate(sx, midY + 0.85, midZ);
      localWood.push(handrail);
    }

    // FIX MCC-03: Authentic Thai 4-slope Turtle-Shell Hipped-Gambrel Thatch Roof (*mái mai rùa*) with true flat 6.2m ridge!
    const roofBaseY = deckY + 2.65;
    const roofH = 3.35;
    const roofCenterZ = -0.20;
    const roof = createHueImperialHipRoofGeometry(11.6, 9.6, 6.2, 0.36, roofH, 0.06, 8, 5, false);
    roof.translate(0, roofBaseY, roofCenterZ);
    localRoof.push(roof);

    // Horizontal wood gable plank triangles closing both -X & +X triangular gable ends
    const gableCourses = 8;
    const courseH = roofH / gableCourses;
    for (const side of [-1, 1]) {
      const gxWall = side * (houseW * 0.5 - 0.06);
      for (let c = 0; c < gableCourses; c++) {
        const frac = (c + 0.5) / gableCourses;
        const plankD = Math.max(0.32, (1.0 - frac) * 8.4);
        localWood.push(makeBox(0.16, courseH * 0.96, plankD, gxWall, roofBaseY + (c + 0.5) * courseH, roofCenterZ));
      }
    }

    // Authentic crossed **Khau Cút** wooden gable finials seated FLUSH on both ends of the 6.2m ridge (`x = ±3.05, y = ridgeTopY - 0.05`)!
    const ridgeTopY = roofBaseY + roofH;
    localWood.push(
      ...createKhauCutGableParts(-3.05, ridgeTopY - 0.05, roofCenterZ, 0.92, Math.PI * 0.5),
      ...createKhauCutGableParts(3.05, ridgeTopY - 0.05, roofCenterZ, 0.92, Math.PI * 0.5)
    );

    // Under-stilt cultural life: Traditional Wooden Weaving Loom (*Khung Cửi*) grounded accurately via getLocalGround!
    const loomX = -2.4;
    const loomZ = 0.6;
    const loomGroundY = getLocalGround(loomX, loomZ);
    const loomTopY = loomGroundY + 1.18;
    for (const lx of [-0.65, 0.65]) {
      for (const lz of [-0.95, 0.95]) {
        const legGround = getLocalGround(loomX + lx, loomZ + lz) - 0.15;
        const legH = Math.max(0.65, loomTopY - legGround);
        localWood.push(makeBox(0.10, legH, 0.10, loomX + lx, legGround + legH * 0.5, loomZ + lz));
      }
      localWood.push(makeBox(0.10, 0.10, 2.05, loomX + lx, loomTopY - 0.06, loomZ));
    }
    localWood.push(makeBox(1.42, 0.10, 0.10, loomX, loomGroundY + 0.85, loomZ - 0.85));
    localWood.push(makeBox(1.42, 0.10, 0.10, loomX, loomGroundY + 0.85, loomZ + 0.85));
    // Woven crimson highland brocade cloth stretched across loom
    localBrocade.push(makeBox(1.05, 0.06, 1.55, loomX, loomGroundY + 0.88, loomZ));

    // Golden drying corn cob racks hanging under front veranda beam & stilts
    for (let r = 0; r < 2; r++) {
      const rackX = r === 0 ? -2.2 : 0.4;
      const rackZ = 2.95;
      const rackY = deckY - 0.62;
      localWood.push(makeCylinder(0.04, 0.04, 1.9, 6, rackX, rackY, rackZ, 0, Math.PI * 0.5));
      for (let c = 0; c < 7; c++) {
        const cxOff = rackX - 0.78 + c * 0.26;
        localCorn.push(makeCylinder(0.055, 0.04, 0.34, 6, cxOff, rackY - 0.22, rackZ));
      }
    }

    const applyHouse = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
      for (const g of src) {
        g.scale(sh.scaleXZ, 1.0, sh.scaleXZ);
        g.rotateY(sh.rotY);
        g.translate(sh.x, 0, sh.z);
        dst.push(g);
      }
    };
    applyHouse(localStone, stoneParts);
    applyHouse(localWood, timberParts);
    applyHouse(localRoof, roofParts);
    applyHouse(localVoid, voidParts);
    applyHouse(localCorn, cornParts);
    applyHouse(localBrocade, brocadeParts);
  }
  // 3. MÙ CANG CHẢI & HẠ LONG QC EXPANSIONS (Items 194..200)
  // 194. Two iconic Hmong Chòi Canh Lúa thatched bamboo lookout huts on terraced ridges (deep downhill stilts reaching roof eaves!)
  for (const [hx, hz] of [[-128, -262], [-152, -284]] as const) {
    const hy = Math.max(
      ctx.getHeight(hx, hz),
      ctx.getHeight(hx - 1.1, hz - 1.1),
      ctx.getHeight(hx + 1.1, hz - 1.1),
      ctx.getHeight(hx - 1.1, hz + 1.1),
      ctx.getHeight(hx + 1.1, hz + 1.1)
    );
    for (const dx of [-1.1, 1.1]) {
      for (const dz of [-1.1, 1.1]) {
        timberParts.push(makeCylinder(0.07, 0.08, 5.2, 6, hx + dx, hy + 0.25, hz + dz));
      }
    }
    timberParts.push(makeBox(2.8, 0.14, 2.8, hx, hy + 1.45, hz));
    roofParts.push(createGableRoofGeometry(3.4, 3.4, 1.25).translate(hx, hy + 2.75, hz));
  }
  // 195-198. Guồng Nước Tre bamboo waterwheel, Cổng Chào Bản Thái (own ground height!), Cầu Tre bamboo bridge (with bank support posts!), Đống Rơm Vàng haystacks
  const gwX = -142.0;
  const gwZ = -246.0;
  const gwY = ctx.getHeight(gwX, gwZ);
  const gateThaiY = ctx.getHeight(-133, -238);
  const brTreY = ctx.getHeight(-138, -252);
  timberParts.push(
    makeCylinder(1.45, 1.45, 0.28, 8, gwX, gwY + 1.55, gwZ, 0, 0, Math.PI * 0.5),
    makeBox(0.22, 2.8, 0.22, gwX - 0.35, gwY + 0.8, gwZ),
    makeBox(0.22, 2.8, 0.22, gwX + 0.35, gwY + 0.8, gwZ),
    // Cổng Chào Bản Thái
    makeBox(0.22, 3.8, 0.22, -135, gateThaiY + 1.55, -238),
    makeBox(0.22, 3.8, 0.22, -131, gateThaiY + 1.55, -238),
    makeBox(4.6, 0.32, 0.32, -133, gateThaiY + 3.45, -238),
    // Cầu Tre bamboo footbridge with 4 bank support posts
    makeBox(4.8, 0.14, 1.15, -138, brTreY + 0.35, -252),
    makeCylinder(0.08, 0.09, 2.2, 5, -140.1, brTreY - 0.65, -252.5),
    makeCylinder(0.08, 0.09, 2.2, 5, -140.1, brTreY - 0.65, -251.5),
    makeCylinder(0.08, 0.09, 2.2, 5, -135.9, brTreY - 0.65, -252.5),
    makeCylinder(0.08, 0.09, 2.2, 5, -135.9, brTreY - 0.65, -251.5)
  );
  // Đống Rơm Vàng haystacks & woven thúng mủng baskets
  for (const [rx, rz] of [[-126, -242], [-122, -245]] as const) {
    const ry = ctx.getHeight(rx, rz);
    cornParts.push(makeCylinder(0.25, 1.15, 1.65, 8, rx, ry + 0.72, rz));
  }
  // 199-200. Thuyền Buồm Cánh Dơi Hạ Long bat-wing junk boats (with wooden masts!) & floating Làng Chài fishing raft hut (with 4 corner posts supporting roof!)
  for (const [jx, jz] of [[245, -365], [275, -385]] as const) {
    timberParts.push(
      makeBox(1.8, 0.65, 5.2, jx, 0.35, jz, 0.35),
      makeCylinder(0.07, 0.10, 4.1, 6, jx, 2.25, jz)
    );
    roofParts.push(makeBox(0.08, 3.6, 2.8, jx, 2.4, jz, 0.35));
  }
  timberParts.push(makeBox(4.4, 0.24, 3.6, 258, 0.22, -352));
  for (const dx of [-1.65, 1.65]) {
    for (const dz of [-1.35, 1.35]) {
      timberParts.push(makeBox(0.14, 1.85, 0.14, 258 + dx, 1.12, -352 + dz));
    }
  }
  roofParts.push(createGableRoofGeometry(3.8, 3.2, 1.05).translate(258, 1.95, -352));

  tagMotifIds(group, ['HV-NEW-MB-06', 'HV-NEW-MB-07', 'HV-NEW-MB-08']);

  addMergedMesh(group, karstParts, mossyKarstMat, 'NorthernDistantKarstIslets');
  addMergedMesh(group, karstFoliageParts, karstJungleMat, 'NorthernDistantKarstFoliage');
  addMergedMesh(group, stoneParts, ctx.materials.stone, 'MuCangChaiStiltFootingStones');
  addMergedMesh(group, timberParts, ctx.materials.darkWood, 'MuCangChaiStiltHousesTimber');
  addMergedMesh(
    group,
    roofParts,
    ctx.materials.thatchFiber ?? ctx.materials.darkRoof,
    'MuCangChaiStiltHousesRoofs'
  );
  addMergedMesh(group, voidParts, ctx.materials.darkVoid, 'MuCangChaiStiltHouseOpenings', false, false);
  addMergedMesh(group, cornParts, goldenCornMat, 'MuCangChaiDryingCornRacks');
  addMergedMesh(group, brocadeParts, brocadeClothMat, 'MuCangChaiWeavingLoomBrocade');

  // 3B. MÙ CANG CHẢI & HẠ LONG WAVE 2 REAL-WORLD DETAILS (Items 391..400, castShadow = false, 0 new materials)
  const nlW2Stone: THREE.BufferGeometry[] = [];
  const nlW2Wood: THREE.BufferGeometry[] = [];
  const nlW2Roof: THREE.BufferGeometry[] = [];
  const nlW2Corn: THREE.BufferGeometry[] = [];
  const nlW2Brocade: THREE.BufferGeometry[] = [];
  // 391-392. Split-bamboo terraced irrigation channels (máng tre) & water-powered rice-pounding tilt-hammer (cối giã gạo nước)
  for (let ch = 0; ch < 3; ch++) {
    const cxCh = gwX - 2.5 - ch * 2.8;
    const czCh = gwZ - 1.5 - ch * 2.2;
    const cyCh = ctx.getHeight(cxCh, czCh);
    nlW2Wood.push(
      makeCylinder(0.08, 0.08, 3.2, 5, cxCh, cyCh + 0.65, czCh, 0, Math.PI * 0.45, 0.42),
      makeBox(0.08, 0.85, 0.08, cxCh, cyCh + 0.35, czCh)
    );
  }
  nlW2Wood.push(
    makeBox(2.4, 0.14, 0.14, gwX + 2.2, gwY + 0.85, gwZ, 0.15),
    makeBox(0.16, 0.95, 0.16, gwX + 2.2, gwY + 0.48, gwZ)
  );
  nlW2Stone.push(makeCylinder(0.32, 0.36, 0.42, 6, gwX + 3.2, gwY + 0.21, gwZ));
  // 393-396. Bản Thái brocade stall (with stone skirt!), tripod harvest-drying racks, buffalo pen & stone trough (with skirt!), stepped fieldstone footpath
  const stY = Math.max(ctx.getHeight(-129.0, -238.0), ctx.getHeight(-130.0, -238.8), ctx.getHeight(-128.0, -237.2));
  nlW2Stone.push(makeBox(2.4, 2.4, 2.0, -129.0, stY - 1.15, -238.0));
  nlW2Wood.push(
    makeBox(0.09, 2.25, 0.09, -130.0, stY + 1.05, -238.8),
    makeBox(0.09, 2.25, 0.09, -128.0, stY + 1.05, -238.8),
    makeBox(0.09, 2.25, 0.09, -130.0, stY + 1.05, -237.2),
    makeBox(0.09, 2.25, 0.09, -128.0, stY + 1.05, -237.2),
    makeBox(1.85, 0.65, 0.65, -129.0, stY + 0.32, -238.0)
  );
  nlW2Brocade.push(makeBox(2.2, 0.16, 1.9, -129.0, stY + 2.15, -238.0));
  for (const [rx, rz] of [[-132, -256], [-145, -264]] as const) {
    const ry = ctx.getHeight(rx, rz);
    nlW2Wood.push(
      makeBox(2.2, 0.10, 0.10, rx, ry + 1.35, rz),
      makeBox(0.10, 1.85, 0.10, rx - 1.05, ry + 0.50, rz),
      makeBox(0.10, 1.85, 0.10, rx + 1.05, ry + 0.50, rz)
    );
    nlW2Corn.push(makeBox(1.9, 0.52, 0.38, rx, ry + 1.12, rz));
  }
  const bpY = Math.max(ctx.getHeight(-148.0, -236.0), ctx.getHeight(-150.1, -234.5), ctx.getHeight(-145.9, -237.5));
  nlW2Stone.push(makeBox(4.6, 2.8, 3.4, -148.0, bpY - 1.35, -236.0));
  nlW2Wood.push(
    makeBox(4.2, 0.95, 0.14, -148.0, bpY + 0.48, -234.5),
    makeBox(4.2, 0.95, 0.14, -148.0, bpY + 0.48, -237.5),
    makeBox(0.14, 0.95, 3.0, -150.1, bpY + 0.48, -236.0)
  );
  nlW2Stone.push(makeBox(1.35, 0.45, 0.62, -147.2, bpY + 0.22, -236.0));
  for (let st = 0; st < 5; st++) {
    const fx = -139.0 - st * 1.6;
    const fz = -249.0 + st * 1.8;
    nlW2Stone.push(makeBox(1.45, 0.65, 0.85, fx, ctx.getHeight(fx, fz) - 0.15, fz, 0.45));
  }
  // 397-400. Hạ Long floating pearl-farming cages, Làng Chài timber gangplank, 2 moored fishing sampans & mini karst navigation beacon
  for (const [cxF, czF] of [[264.0, -352.0], [264.0, -357.0]] as const) {
    nlW2Wood.push(makeBox(3.4, 0.16, 2.8, cxF, 0.16, czF));
    nlW2Corn.push(makeCylinder(0.18, 0.18, 0.32, 5, cxF - 1.5, 0.24, czF - 1.2));
  }
  nlW2Wood.push(
    makeBox(3.6, 0.14, 0.95, 260.8, 0.24, -352.0),
    makeBox(1.15, 0.36, 3.2, 253.5, 0.22, -352.5, 0.22),
    makeBox(1.15, 0.36, 3.2, 254.2, 0.22, -356.2, -0.18)
  );
  nlW2Stone.push(makeCylinder(0.65, 0.85, 2.6, 6, -245.0 + 18.0, 2.3, -480.0 + 16.0));
  nlW2Roof.push(new THREE.ConeGeometry(0.75, 0.95, 6).translate(-245.0 + 18.0, 4.00, -480.0 + 16.0));

  addMergedMesh(group, nlW2Stone, ctx.materials.stone, 'NorthLandscapeWave2Stone', false, true);
  addMergedMesh(group, nlW2Wood, ctx.materials.darkWood, 'NorthLandscapeWave2Wood', false, true);
  addMergedMesh(group, nlW2Roof, ctx.materials.thatchFiber ?? ctx.materials.darkRoof, 'NorthLandscapeWave2Roof', false, true);
  addMergedMesh(group, nlW2Corn, goldenCornMat, 'NorthLandscapeWave2Corn', false, true);
  addMergedMesh(group, nlW2Brocade, brocadeClothMat, 'NorthLandscapeWave2Brocade', false, true);

  // 3C. MÙ CANG CHẢI HMONG VILLAGE CLUSTER, WATERMILLS & HẠ LONG WAVE 3 DETAILS (Items 781..800, castShadow = false, 0 new materials)
  const nlW3Stone: THREE.BufferGeometry[] = [];
  const nlW3Wood: THREE.BufferGeometry[] = [];
  const nlW3Roof: THREE.BufferGeometry[] = [];
  const nlW3Corn: THREE.BufferGeometry[] = [];
  const nlW3Brocade: THREE.BufferGeometry[] = [];

  // 781-782. 2 H'Mong highland rammed-earth cottages (-158, -252 & -164, -244, deep hillside skirts!) & dry-stone yard fences
  for (const [hx, hz, rot] of [[-158.0, -252.0, 0.28], [-164.0, -244.0, -0.35]] as const) {
    const hy = Math.max(
      ctx.getHeight(hx, hz),
      ctx.getHeight(hx - 2.8, hz - 2.2),
      ctx.getHeight(hx + 2.8, hz - 2.2),
      ctx.getHeight(hx - 2.8, hz + 2.2),
      ctx.getHeight(hx + 2.8, hz + 2.2)
    );
    nlW3Stone.push(
      makeBox(6.2, 4.0, 4.8, hx, hy - 1.75, hz, rot),
      makeBox(7.2, 0.85, 0.36, hx, hy + 0.65, hz + 3.2, rot)
    );
    nlW3Corn.push(makeBox(5.4, 2.55, 4.0, hx, hy + 1.52, hz, rot));
    nlW3Roof.push(createGableRoofGeometry(6.4, 5.0, 1.65).rotateY(rot).translate(hx, hy + 2.82, hz));
  }

  // 783-785. Twin bamboo waterwheel, watermill shelter hut (deep hillside skirt!) & elevated bamboo aqueduct
  const gw2X = gwX + 4.8;
  const gw2Z = gwZ - 3.5;
  const gw2Y = ctx.getHeight(gw2X, gw2Z);
  nlW3Wood.push(
    makeCylinder(1.25, 1.25, 0.24, 8, gw2X, gw2Y + 1.35, gw2Z, 0, 0, Math.PI * 0.5),
    makeBox(0.18, 2.6, 0.18, gw2X - 0.32, gw2Y + 0.75, gw2Z),
    makeBox(0.18, 2.6, 0.18, gw2X + 0.32, gw2Y + 0.75, gw2Z)
  );
  const wmY = Math.max(ctx.getHeight(gwX + 2.6, gwZ), ctx.getHeight(gwX + 1.2, gwZ - 1.2), ctx.getHeight(gwX + 4.0, gwZ + 1.2));
  nlW3Stone.push(makeBox(3.4, 3.2, 2.8, gwX + 2.6, wmY - 1.45, gwZ));
  for (const dx of [-1.25, 1.25]) {
    for (const dz of [-1.05, 1.05]) {
      nlW3Wood.push(makeBox(0.10, 2.35, 0.10, gwX + 2.6 + dx, wmY + 1.25, gwZ + dz));
    }
  }
  nlW3Roof.push(makeBox(3.9, 0.28, 3.3, gwX + 2.6, wmY + 2.42, gwZ));
  const aqMidY = ctx.getHeight(gwX - 6.5, gwZ - 5.0);
  nlW3Wood.push(
    makeCylinder(0.08, 0.08, 5.2, 5, gwX - 6.5, aqMidY + 1.25, gwZ - 5.0, 0, Math.PI * 0.48, 0.32),
    makeBox(0.10, 2.4, 0.10, gwX - 8.2, aqMidY + 0.20, gwZ - 5.5),
    makeBox(0.10, 2.4, 0.10, gwX - 4.8, aqMidY + 0.20, gwZ - 4.5)
  );

  // 786-789. 8 stepped fieldstone terraced walkways + bamboo handrail + Golden Harvest lookout deck (deep stilts reaching roof!) & bamboo bench
  for (let tw = 0; tw < 8; tw++) {
    const tx = -148.0 + tw * 2.1;
    const tz = -256.0 - tw * 1.1;
    const ty = ctx.getHeight(tx, tz);
    nlW3Stone.push(makeBox(1.65, 0.72, 1.05, tx, ty - 0.10, tz, -0.45));
    if (tw % 2 === 0) {
      nlW3Wood.push(makeCylinder(0.04, 0.05, 1.45, 5, tx, ty + 0.42, tz + 0.68));
    }
  }
  const lkX = -140.0;
  const lkZ = -274.0;
  const lkY = Math.max(ctx.getHeight(lkX, lkZ), ctx.getHeight(lkX - 1.8, lkZ - 1.8), ctx.getHeight(lkX + 1.8, lkZ + 1.8));
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.4, 1.4]) {
      nlW3Wood.push(makeCylinder(0.09, 0.11, 5.8, 6, lkX + dx, lkY + 0.45, lkZ + dz));
    }
  }
  nlW3Wood.push(
    makeBox(3.8, 0.18, 3.4, lkX, lkY + 1.35, lkZ),
    makeBox(1.45, 0.44, 0.52, lkX, lkY + 1.66, lkZ)
  );
  nlW3Roof.push(createGableRoofGeometry(4.4, 4.0, 1.35).translate(lkX, lkY + 3.25, lkZ));

  // 790-796. Elevated rice granary (deep stilts reaching roof!), brocade drying rack, outdoor village hearth, entrance shade tree, 2nd bamboo footbridge (with bank posts!), winnowing trays & scenic monument marker
  const grX = -153.0;
  const grZ = -246.0;
  const grY = Math.max(ctx.getHeight(grX, grZ), ctx.getHeight(grX - 1.2, grZ - 1.2), ctx.getHeight(grX + 1.2, grZ + 1.2));
  for (const dx of [-1.1, 1.1]) {
    for (const dz of [-0.95, 0.95]) {
      nlW3Wood.push(makeBox(0.11, 4.6, 0.11, grX + dx, grY + 0.15, grZ + dz));
    }
  }
  nlW3Wood.push(makeBox(2.6, 1.65, 2.2, grX, grY + 1.55, grZ));
  nlW3Roof.push(createGableRoofGeometry(3.2, 2.8, 0.95).translate(grX, grY + 2.38, grZ));
  const brkY = ctx.getHeight(-160.0, -248.0);
  const br2Y = ctx.getHeight(-146.0, -247.0);
  nlW3Wood.push(
    makeBox(0.08, 1.95, 0.08, -161.1, brkY + 0.72, -248.0),
    makeBox(0.08, 1.95, 0.08, -158.9, brkY + 0.72, -248.0),
    makeBox(2.4, 0.08, 0.08, -160.0, brkY + 1.68, -248.0),
    // 793-794. Entrance shade tree trunk & 2nd bamboo footbridge with bank support posts
    makeCylinder(0.14, 0.22, 3.1, 6, -127.0, ctx.getHeight(-127.0, -236.0) + 1.25, -236.0),
    makeBox(4.4, 0.16, 1.15, -146.0, br2Y + 0.32, -247.0, 0.25),
    makeCylinder(0.08, 0.09, 2.2, 5, -147.8, br2Y - 0.65, -247.5),
    makeCylinder(0.08, 0.09, 2.2, 5, -144.2, br2Y - 0.65, -246.5)
  );
  nlW3Brocade.push(
    makeBox(1.95, 0.88, 0.06, -160.0, brkY + 1.18, -248.0),
    new THREE.DodecahedronGeometry(1.15, 0).translate(-127.0, ctx.getHeight(-127.0, -236.0) + 2.95, -236.0)
  );
  nlW3Stone.push(
    makeCylinder(0.48, 0.56, 0.36, 6, -134.0, ctx.getHeight(-134.0, -242.0) + 0.18, -242.0),
    makeBox(1.05, 1.85, 0.28, -136.0, ctx.getHeight(-136.0, -240.0) + 0.52, -240.0)
  );
  for (let tr = 0; tr < 4; tr++) {
    const tx = -156.5 + (tr % 2) * 1.1;
    const tz = -249.5 + Math.floor(tr / 2) * 1.1;
    const trY = ctx.getHeight(tx, tz);
    nlW3Wood.push(makeCylinder(0.16, 0.22, 0.55, 5, tx, trY + 0.08, tz));
    nlW3Corn.push(makeCylinder(0.44, 0.40, 0.10, 6, tx, trY + 0.38, tz));
  }

  // 797-800. Hạ Long 2nd floating fishing raft house, pontoon catwalk, net-drying frame & twin channel marker buoys
  nlW3Wood.push(
    makeBox(4.2, 0.24, 3.4, 264.5, 0.22, -346.5),
    makeBox(3.8, 0.16, 0.95, 261.2, 0.24, -349.2, -0.68),
    makeBox(0.09, 1.65, 0.09, 256.8, 1.02, -350.8),
    makeBox(0.09, 1.65, 0.09, 259.2, 1.02, -350.8),
    makeBox(2.6, 0.09, 0.09, 258.0, 1.82, -350.8)
  );
  for (const dx of [-1.55, 1.55]) {
    for (const dz of [-1.25, 1.25]) {
      nlW3Wood.push(makeBox(0.13, 1.85, 0.13, 264.5 + dx, 1.12, -346.5 + dz));
    }
  }
  nlW3Roof.push(createGableRoofGeometry(3.6, 3.0, 1.00).translate(264.5, 1.96, -346.5));
  nlW3Brocade.push(makeBox(2.2, 1.05, 0.06, 258.0, 1.28, -350.8));
  for (const [bx, bz] of [[248.0, -358.0], [268.0, -362.0]] as const) {
    nlW3Stone.push(makeCylinder(0.42, 0.52, 0.65, 6, bx, 0.25, bz));
    nlW3Brocade.push(new THREE.ConeGeometry(0.32, 0.85, 5).translate(bx, 0.92, bz));
  }

  addMergedMesh(group, nlW3Stone, ctx.materials.stone, 'NorthLandscapeWave3Stone', false, true);
  addMergedMesh(group, nlW3Wood, ctx.materials.darkWood, 'NorthLandscapeWave3Wood', false, true);
  addMergedMesh(group, nlW3Roof, ctx.materials.thatchFiber ?? ctx.materials.darkRoof, 'NorthLandscapeWave3Roof', false, true);
  addMergedMesh(group, nlW3Corn, goldenCornMat, 'NorthLandscapeWave3Corn', false, true);
  addMergedMesh(group, nlW3Brocade, brocadeClothMat, 'NorthLandscapeWave3Brocade', false, true);

  // 3D. MÙ CANG CHẢI & HẠ LONG BAY WAVE 4 EXPANSION (Items 1186..1200, castShadow = false, 0 new materials)
  const nlW4Stone: THREE.BufferGeometry[] = [];
  const nlW4Wood: THREE.BufferGeometry[] = [];
  const nlW4Roof: THREE.BufferGeometry[] = [];
  const nlW4Corn: THREE.BufferGeometry[] = [];
  const nlW4Brocade: THREE.BufferGeometry[] = [];

  // 1186-1187, 1191-1192. 3rd Hmong rammed-earth cottage (-170.5, -252.0), grain-winnowing terrace, haystacks & stone curb
  const h3X = -170.5;
  const h3Z = -252.0;
  const h3Y = Math.max(ctx.getHeight(h3X, h3Z), ctx.getHeight(h3X - 2.8, h3Z - 2.2), ctx.getHeight(h3X + 2.8, h3Z + 2.2));
  nlW4Stone.push(
    makeBox(6.2, 4.0, 4.8, h3X, h3Y - 1.75, h3Z, 0.22),
    makeBox(5.2, 3.2, 4.2, h3X, h3Y - 1.45, -246.5),
    makeBox(5.4, 0.52, 0.28, h3X, h3Y + 0.36, -244.4)
  );
  nlW4Corn.push(
    makeBox(5.4, 2.55, 4.0, h3X, h3Y + 1.52, h3Z, 0.22),
    makeCylinder(0.24, 1.05, 1.55, 7, -167.5, ctx.getHeight(-167.5, -255.5) + 0.68, -255.5),
    makeCylinder(0.24, 1.05, 1.55, 7, -173.5, ctx.getHeight(-173.5, -255.5) + 0.68, -255.5)
  );
  nlW4Roof.push(createGableRoofGeometry(6.4, 5.0, 1.65).rotateY(0.22).translate(h3X, h3Y + 2.82, h3Z));
  // 1188-1190, 1193. 3-tier bamboo water cascade, mountain trail rest arbor (-134.0, -268.0) & wooden rice mortar
  for (let b = 0; b < 3; b++) {
    const bx = -148.5 - b * 2.2;
    const bz = -251.5 - b * 1.4;
    const by = ctx.getHeight(bx, bz);
    nlW4Wood.push(
      makeCylinder(0.08, 0.08, 2.8, 5, bx, by + 0.95 - b * 0.15, bz, 0, Math.PI * 0.46, 0.38),
      makeBox(0.09, 1.65, 0.09, bx, by + 0.25, bz)
    );
  }
  const arX = -134.0;
  const arZ = -268.0;
  const arY = Math.max(ctx.getHeight(arX, arZ), ctx.getHeight(arX - 1.4, arZ - 1.4), ctx.getHeight(arX + 1.4, arZ + 1.4));
  for (const dx of [-1.35, 1.35]) {
    for (const dz of [-1.25, 1.25]) {
      nlW4Wood.push(makeCylinder(0.08, 0.10, 5.2, 6, arX + dx, arY + 0.35, arZ + dz));
    }
  }
  nlW4Wood.push(
    makeBox(3.2, 0.16, 2.9, arX, arY + 1.25, arZ),
    makeBox(1.35, 0.44, 0.48, arX, arY + 1.56, arZ),
    makeCylinder(0.26, 0.22, 0.62, 6, -130.5, ctx.getHeight(-130.5, -242.5) + 0.31, -242.5)
  );
  nlW4Roof.push(createGableRoofGeometry(3.8, 3.4, 1.15).translate(arX, arY + 2.88, arZ));
  // 1194-1200. Hạ Long Bay Oyster-Farm Raft Pier (271.5, -350.5), Pearl-Shop Raft House (271.5, -356.5), pontoon catwalk, 2 sampans, net rack, channel buoys & float drums
  nlW4Wood.push(
    makeBox(4.6, 0.22, 3.8, 271.5, 0.22, -350.5),
    makeBox(4.4, 0.24, 3.6, 271.5, 0.22, -356.5),
    makeBox(3.8, 0.16, 0.95, 268.0, 0.24, -351.5),
    makeBox(1.15, 0.34, 3.2, 275.2, 0.20, -352.0, 0.18),
    makeBox(1.15, 0.34, 3.2, 275.2, 0.20, -356.5, -0.22),
    makeBox(0.09, 1.65, 0.09, 270.2, 1.02, -347.8),
    makeBox(0.09, 1.65, 0.09, 272.8, 1.02, -347.8),
    makeBox(2.8, 0.09, 0.09, 271.5, 1.82, -347.8)
  );
  for (const dx of [-1.65, 1.65]) {
    for (const dz of [-1.35, 1.35]) {
      nlW4Wood.push(makeBox(0.13, 1.85, 0.13, 271.5 + dx, 1.12, -356.5 + dz));
      nlW4Corn.push(makeCylinder(0.20, 0.20, 0.36, 5, 271.5 + dx * 1.15, 0.18, -350.5 + dz * 1.15));
    }
  }
  nlW4Roof.push(createGableRoofGeometry(3.8, 3.2, 1.02).translate(271.5, 1.96, -356.5));
  nlW4Brocade.push(makeBox(2.4, 1.05, 0.06, 271.5, 1.28, -347.8));
  for (const [bx, bz] of [[252.0, -344.0], [274.0, -344.0]] as const) {
    nlW4Stone.push(makeCylinder(0.40, 0.50, 0.62, 6, bx, 0.24, bz));
    nlW4Brocade.push(new THREE.ConeGeometry(0.30, 0.82, 5).translate(bx, 0.88, bz));
  }
  addMergedMesh(group, nlW4Stone, ctx.materials.stone, 'NorthLandscapeWave4Stone', false, true);
  addMergedMesh(group, nlW4Wood, ctx.materials.darkWood, 'NorthLandscapeWave4Wood', false, true);
  addMergedMesh(group, nlW4Roof, ctx.materials.thatchFiber ?? ctx.materials.darkRoof, 'NorthLandscapeWave4Roof', false, true);
  addMergedMesh(group, nlW4Corn, goldenCornMat, 'NorthLandscapeWave4Corn', false, true);
  addMergedMesh(group, nlW4Brocade, brocadeClothMat, 'NorthLandscapeWave4Brocade', false, true);

  // 3E. MÙ CANG CHẢI IRRIGATION HUTS & HẠ LONG FLOATING VILLAGE WAVE 5 (Items 1581..1600, castShadow = false, 0 new materials)
  const nlW5Stone: THREE.BufferGeometry[] = [];
  const nlW5Wood: THREE.BufferGeometry[] = [];
  const nlW5Roof: THREE.BufferGeometry[] = [];
  const nlW5Corn: THREE.BufferGeometry[] = [];
  const nlW5Brocade: THREE.BufferGeometry[] = [];

  // 1581-1590. Mù Cang Chải Stilt Irrigation Watch-Hut (-154.0, -264.0), 3rd Bamboo Bridge, Chutes, Mini Waterwheel, Haystacks & Loom
  const ihX = -154.0;
  const ihZ = -264.0;
  const ihY = Math.max(ctx.getHeight(ihX, ihZ), ctx.getHeight(ihX - 1.5, ihZ - 1.5), ctx.getHeight(ihX + 1.5, ihZ + 1.5));
  for (const dx of [-1.35, 1.35]) {
    for (const dz of [-1.25, 1.25]) {
      nlW5Wood.push(makeCylinder(0.08, 0.10, 5.4, 6, ihX + dx, ihY + 0.40, ihZ + dz));
    }
  }
  nlW5Wood.push(
    makeBox(3.2, 0.18, 2.9, ihX, ihY + 1.30, ihZ),
    // 1582. 3rd Bamboo Footbridge (-142.0, -260.0)
    makeBox(4.2, 0.16, 1.15, -142.0, ctx.getHeight(-142.0, -260.0) + 0.32, -260.0, 0.22),
    makeCylinder(0.08, 0.09, 2.2, 5, -143.8, ctx.getHeight(-142.0, -260.0) - 0.65, -260.5),
    makeCylinder(0.08, 0.09, 2.2, 5, -140.2, ctx.getHeight(-142.0, -260.0) - 0.65, -259.5),
    // 1584. Mini Bamboo Waterwheel (-144.5, -258.5)
    makeCylinder(1.05, 1.05, 0.20, 6, -144.5, ctx.getHeight(-144.5, -258.5) + 1.15, -258.5, 0, 0, Math.PI * 0.5),
    makeBox(0.14, 2.2, 0.14, -144.8, ctx.getHeight(-144.5, -258.5) + 0.65, -258.5),
    makeBox(0.14, 2.2, 0.14, -144.2, ctx.getHeight(-144.5, -258.5) + 0.65, -258.5),
    // 1586, 1588, 1590. Grain drying rack, bamboo bench & H'Mong weaving loom
    makeBox(0.08, 1.80, 0.08, -157.5, ctx.getHeight(-156.5, -261.5) + 0.85, -261.5),
    makeBox(0.08, 1.80, 0.08, -155.5, ctx.getHeight(-156.5, -261.5) + 0.85, -261.5),
    makeBox(1.55, 0.42, 0.48, -140.5, ctx.getHeight(-140.5, -262.5) + 0.21, -262.5),
    makeBox(1.45, 1.25, 0.85, -167.5, ctx.getHeight(-167.5, -249.0) + 0.62, -249.0)
  );
  nlW5Roof.push(createGableRoofGeometry(3.8, 3.4, 1.20).translate(ihX, ihY + 3.05, ihZ));
  nlW5Corn.push(
    makeCylinder(0.24, 1.02, 1.50, 6, -157.5, ctx.getHeight(-157.5, -265.5) + 0.68, -265.5),
    makeCylinder(0.24, 1.02, 1.50, 6, -151.0, ctx.getHeight(-151.0, -267.0) + 0.68, -267.0),
    makeBox(1.90, 0.42, 0.24, -156.5, ctx.getHeight(-156.5, -261.5) + 1.42, -261.5)
  );
  nlW5Brocade.push(makeBox(1.15, 0.68, 0.08, -167.5, ctx.getHeight(-167.5, -249.0) + 0.95, -249.0));
  nlW5Stone.push(makeBox(0.95, 1.55, 0.24, -138.5, ctx.getHeight(-138.5, -261.0) + 0.78, -261.0));
  for (let b = 0; b < 3; b++) {
    const bx = -150.0 - b * 2.2;
    const bz = -260.0 - b * 1.2;
    const by = ctx.getHeight(bx, bz);
    nlW5Wood.push(
      makeCylinder(0.08, 0.08, 2.6, 5, bx, by + 0.90, bz, 0, Math.PI * 0.46, 0.35),
      makeBox(0.08, 1.55, 0.08, bx, by + 0.25, bz)
    );
  }
  for (let c = 0; c < 4; c++) {
    const cx2 = -148.0 - c * 2.0;
    const cz2 = -266.0 - c * 1.0;
    nlW5Stone.push(makeBox(2.2, 0.55, 0.36, cx2, ctx.getHeight(cx2, cz2) + 0.12, cz2, -0.32));
  }

  // 1591-1600. Hạ Long Cửa Vạn Cultural Raft House (264.5, -339.5), Catwalk, Fish Pens, Stone Beacon Pier (244.0, -352.0), Sampans & Buoys
  nlW5Wood.push(
    makeBox(4.8, 0.24, 3.8, 264.5, 0.22, -339.5),
    makeBox(1.05, 0.16, 4.2, 264.5, 0.24, -343.2),
    makeBox(3.4, 0.16, 2.8, 258.5, 0.16, -339.5),
    makeBox(3.4, 0.16, 2.8, 258.5, 0.16, -344.0),
    makeBox(1.15, 0.34, 3.2, 269.2, 0.20, -338.5, 0.16),
    makeBox(1.15, 0.34, 3.2, 269.5, 0.20, -342.0, -0.18),
    makeBox(0.09, 1.65, 0.09, 260.4, 1.02, -338.0),
    makeBox(0.09, 1.65, 0.09, 262.6, 1.02, -338.0),
    makeBox(2.4, 0.09, 0.09, 261.5, 1.82, -338.0)
  );
  for (const dx of [-1.85, 1.85]) {
    for (const dz of [-1.45, 1.45]) {
      nlW5Wood.push(
        makeBox(0.13, 1.90, 0.13, 264.5 + dx, 1.15, -339.5 + dz),
        makeCylinder(0.08, 0.09, 0.95, 5, 264.5 + dx * 1.25, 0.55, -339.5 + dz * 1.25)
      );
      nlW5Corn.push(makeCylinder(0.20, 0.20, 0.36, 5, 264.5 + dx * 1.15, 0.18, -339.5 + dz * 1.15));
    }
  }
  nlW5Corn.push(
    makeCylinder(0.20, 0.20, 0.36, 5, 264.5, 0.18, -337.6),
    makeCylinder(0.20, 0.20, 0.36, 5, 264.5, 0.18, -341.4)
  );
  nlW5Roof.push(
    createGableRoofGeometry(4.2, 3.4, 1.10).translate(264.5, 2.02, -339.5),
    new THREE.ConeGeometry(0.72, 0.95, 6).translate(244.0, 3.25, -352.0)
  );
  nlW5Brocade.push(makeBox(2.0, 1.00, 0.06, 261.5, 1.28, -338.0));
  // 1594. Stone Marine Beacon Pier (244.0, -352.0)
  nlW5Stone.push(
    makeCylinder(1.65, 1.85, 1.25, 6, 244.0, 0.45, -352.0),
    makeCylinder(0.55, 0.72, 2.25, 6, 244.0, 1.85, -352.0)
  );
  for (const [bx, bz] of [[246.0, -342.0], [270.0, -334.0]] as const) {
    nlW5Stone.push(makeCylinder(0.40, 0.50, 0.62, 6, bx, 0.24, bz));
    nlW5Brocade.push(new THREE.ConeGeometry(0.30, 0.82, 5).translate(bx, 0.88, bz));
  }
  addMergedMesh(group, nlW5Stone, ctx.materials.stone, 'NorthLandscapeWave5Stone', false, true);
  addMergedMesh(group, nlW5Wood, ctx.materials.darkWood, 'NorthLandscapeWave5Wood', false, true);
  addMergedMesh(group, nlW5Roof, ctx.materials.thatchFiber ?? ctx.materials.darkRoof, 'NorthLandscapeWave5Roof', false, true);
  addMergedMesh(group, nlW5Corn, goldenCornMat, 'NorthLandscapeWave5Corn', false, true);
  addMergedMesh(group, nlW5Brocade, brocadeClothMat, 'NorthLandscapeWave5Brocade', false, true);

  // 3. Mù Cang Chải Hoàng Liên Sơn Mountain Forest Ridge, Flanking Woods & Stilt-Hamlet Shade Groves (42 botanical leafAtlas trees)
  const mccBarkParts: THREE.BufferGeometry[] = [];
  const mccLeafParts: THREE.BufferGeometry[] = [];
  const mccRand = mulberry32(50505);
  const mccPalette = ['#1d4f25', '#28642f', '#357838', '#44873e', '#17421e'];
  const mccUp = new THREE.Vector3(0, 1, 0);
  const mccDir = new THREE.Vector3();
  const mccQuat = new THREE.Quaternion();
  const mccMat4 = new THREE.Matrix4();
  const paintMccLeaf = (g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const col = new THREE.Color(hex);
    const cnt = g.attributes.position.count;
    const cols = new Float32Array(cnt * 3);
    for (let vi = 0; vi < cnt; vi++) {
      cols[vi * 3] = col.r;
      cols[vi * 3 + 1] = col.g;
      cols[vi * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  };
  const addMccSpray = (sx: number, sy: number, sz: number, size: number, hex: string): void => {
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(size, size * 0.86);
      card.rotateX((mccRand() - 0.5) * 0.34);
      card.rotateY(k * Math.PI * 0.5 + mccRand() * 0.9);
      card.translate(sx, sy, sz);
      mccLeafParts.push(paintMccLeaf(card, hex));
    }
  };
  const addMccMountainTree = (tx: number, tz: number, height: number, crownRad: number, isPine: boolean): void => {
    const ty = ctx.getHeight(tx, tz);
    const rootDepth = 2.6;
    const trunkR = Math.max(0.24, height * 0.028);
    const totalH = height + rootDepth;
    mccBarkParts.push(makeCylinder(trunkR * 0.45, trunkR * 1.25, totalH, 5, tx, ty - rootDepth + totalH * 0.5, tz));
    if (isPine) {
      // Tiered Northwest Hoàng Liên Sơn Pơ Mu / Thông Tây Bắc highland pine
      for (let tier = 0; tier < 3; tier++) {
        const tierFrac = 0.52 + tier * 0.22;
        const tierRad = crownRad * (1.18 - tier * 0.24);
        const tierY = ty + height * tierFrac;
        for (let b = 0; b < 3; b++) {
          const ba = (b / 3) * Math.PI * 2 + tier * 1.1 + mccRand() * 0.4;
          const ox = Math.cos(ba) * tierRad * 0.48;
          const oz = Math.sin(ba) * tierRad * 0.48;
          addMccSpray(tx + ox, tierY, tz + oz, tierRad * 1.15, mccPalette[(tier + b) % mccPalette.length]);
        }
      }
      addMccSpray(tx, ty + height + 0.9, tz, crownRad * 0.95, mccPalette[1]);
    } else {
      // Broad-crowned subtropical mountain canopy with 3 quaternion-aligned boughs
      for (let b = 0; b < 3; b++) {
        const ba = (b / 3) * Math.PI * 2 + mccRand() * 0.6;
        const bLen = crownRad * (0.72 + mccRand() * 0.28);
        const startY = ty + height * (0.62 + b * 0.08);
        const endX = tx + Math.cos(ba) * bLen;
        const endY = startY + bLen * 0.42;
        const endZ = tz + Math.sin(ba) * bLen;
        mccDir.set(endX - tx, endY - startY, endZ - tz);
        const len = mccDir.length();
        mccDir.normalize();
        mccQuat.setFromUnitVectors(mccUp, mccDir);
        const br = new THREE.CylinderGeometry(trunkR * 0.22, trunkR * 0.50, len, 4);
        mccMat4.compose(
          new THREE.Vector3((tx + endX) * 0.5, (startY + endY) * 0.5, (tz + endZ) * 0.5),
          mccQuat,
          new THREE.Vector3(1, 1, 1)
        );
        br.applyMatrix4(mccMat4);
        mccBarkParts.push(br);
        addMccSpray(endX, endY + 0.5, endZ, crownRad * 1.35, mccPalette[Math.floor(mccRand() * mccPalette.length)]);
      }
      addMccSpray(tx, ty + height + 1.1, tz, crownRad * 1.55, mccPalette[Math.floor(mccRand() * mccPalette.length)]);
    }
  };
  // 22 Towering mountain ridge-crest trees + 14 Round 107 Hoàng Liên Sơn understory/ridge-fill pines blanketing the upper Mù Cang Chải skyline (x in [-302..-260], z in [-118..-8])
  for (let i = 0; i < 22; i++) {
    const tz = -116.0 + i * 5.2 + (mccRand() - 0.5) * 2.2;
    const tx = -274.0 - (i % 3) * 11.0 + (mccRand() - 0.5) * 4.5;
    addMccMountainTree(tx, tz, 11.5 + mccRand() * 6.5, 5.2 + mccRand() * 2.4, i % 2 === 0);
  }
  for (let r = 0; r < 14; r++) {
    const tz = -112.0 + r * 7.6 + (mccRand() - 0.5) * 2.0;
    const tx = -265.0 - (r % 2) * 8.5 + (mccRand() - 0.5) * 3.0;
    // Lower-stature ridge-crest pines & broad mountain shrubs sealing bare trunk sky gaps along the golden terrace summit!
    addMccMountainTree(tx, tz, 7.6 + mccRand() * 3.8, 4.6 + mccRand() * 1.8, r % 2 === 1);
  }
  // 12 Flanking hillside trees on South & North terrace shoulders screening distant zones cleanly
  const mccShoulderCoords: Array<[number, number, number, number, boolean]> = [
    [-198, -10, 12.5, 5.4, false], [-222, -8, 14.0, 5.8, true], [-246, -11, 13.5, 5.6, false],
    [-264, -14, 15.0, 6.2, true], [-174, -12, 11.0, 4.8, false], [-285, -22, 16.0, 6.4, true],
    [-204, -106, 13.5, 5.8, true], [-226, -112, 15.0, 6.2, false], [-248, -116, 15.5, 6.4, true],
    [-270, -118, 16.5, 6.6, false], [-186, -108, 12.0, 5.2, true], [-292, -96, 15.0, 6.0, true]
  ];
  for (const [sx, sz, sh, sr, isP] of mccShoulderCoords) {
    addMccMountainTree(sx, sz, sh, sr, isP);
  }
  // 8 Hamlet shade trees & lush emerald hillside shrubs nestling the 4 stilt houses into the terraced slopes
  const mccHamletGroves: Array<[number, number, number, number]> = [
    [-162.5, -18.5, 7.8, 3.6], [-186.5, -35.5, 8.2, 3.8],
    [-210.5, -24.0, 8.6, 4.0], [-233.5, -55.5, 8.5, 3.8],
    [-168.0, -49.5, 7.5, 3.5], [-216.0, -70.5, 9.0, 4.2],
    [-147.0, -33.0, 6.8, 3.2], [-238.0, -36.0, 9.2, 4.2]
  ];
  for (let h = 0; h < mccHamletGroves.length; h++) {
    const [hx, hz, hh, hr] = mccHamletGroves[h];
    addMccMountainTree(hx, hz, hh, hr, h % 3 === 0);
  }
  const mccLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
      })
    : ctx.materials.bark;
  addMergedMesh(group, mccBarkParts, ctx.materials.bark, 'MuCangChaiMountainForestTrunks', false, true);
  addMergedMesh(group, mccLeafParts, mccLeafMat, 'MuCangChaiMountainForestCanopy', false, true);

  ctx.scene.add(group);
}
