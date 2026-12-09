import * as THREE from 'three';
import { mulberry32, clamp01 } from '../../../framework/math';
import {
  VietnamBuilderContext,
  JunkBoatMotion,
  createArchedWallGeometry,
  createGableRoofGeometry,
  createSculptedRockGeometry
} from '../vietnamGeometryHelpers';
import {
  createSmoothTaperedTubeGeometry,
  tagMotifIds
} from '../vietnamMotifHelpers';
import { createMergedMesh } from '../../../vietnam/geometry/PartsBuilder';
import {
  createBenThanhCaiRangMaterialPack,
  BTCR_ART_UV,
  BTCR_RELIEF_UV,
  type BenThanhCaiRangMaterialPack,
  type BtcrArtKey,
  type BtcrReliefKey
} from '../../../textures/benThanhCaiRangPbrTextures';
import {
  btcrPackCache,
  getOrCreateBtcrPack,
  makeBotanicalClusterGeo,
  remapUvRect,
  normalizeExtrudeUv,
  remapRelief,
  makeReliefBox,
  makeReliefCyl,
  makeArtSubPlane,
  colorizeGeo,
} from './helpers';

export function buildCaiRangFloatingMarketComplex(ctx: VietnamBuilderContext): JunkBoatMotion[] {
  const pack = getOrCreateBtcrPack(ctx);
  const cx = -72.0;
  const group = new THREE.Group();
  group.name = 'CaiRangFloatingMarketComplex';

  const atlasParts: THREE.BufferGeometry[] = [];
  const darkIronParts: THREE.BufferGeometry[] = [];
  const warmGlowParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const southernBoats: JunkBoatMotion[] = [];

  // --------------------------------------------------------------------------
  // 1. CẦN THƠ TIMBER RIVER WHARF, CORRUGATED SHED, UNOBSTRUCTED ARCHWAY & STACKED CẦN XÉ BASKETS (CW-01..14)
  // --------------------------------------------------------------------------
  const bankY = ctx.getHeight(cx, 334.0);
  const dockY = Math.max(1.25, bankY + 0.35);

  // Distinct 16cm weathered timber deck planks (ZERO wavy zebra stripes! CW-01)
  atlasParts.push(
    makeReliefBox(8.2, 0.28, 13.5, 'wharfWeatheredPlank', cx, dockY, 339.5),
    makeReliefBox(18.6, 0.32, 6.4, 'wharfWeatheredPlank', cx, dockY, 346.6)
  );
  // [030] Support pilings + diagonal cross-bracing + rubber tire dock fenders (CW-03)
  for (const px of [cx - 8.2, cx - 3.6, cx, cx + 3.6, cx + 8.2]) {
    for (const pz of [334.5, 340.5, 344.2, 348.8]) {
      if (Math.abs(px - cx) > 4.5 && pz < 343.0) continue;
      atlasParts.push(makeReliefCyl(0.18, 0.22, dockY + 2.4, 8, 'wharfWeatheredPlank', px, (dockY - 2.2) * 0.5, pz));
      if (pz > 348.0) {
        const tire = new THREE.TorusGeometry(0.36, 0.12, 5, 8);
        tire.translate(px, dockY - 0.15, pz + 0.35);
        darkIronParts.push(tire);
      }
    }
  }
  for (const px of [cx - 5.9, cx - 1.8, cx + 1.8, cx + 5.9]) {
    atlasParts.push(
      makeReliefBox(4.2, 0.14, 0.14, 'wharfWeatheredPlank', px, dockY - 0.65, 348.8, 0, 0, 0.45),
      makeReliefBox(4.2, 0.14, 0.14, 'wharfWeatheredPlank', px, dockY - 0.65, 348.8, 0, 0, -0.45)
    );
  }
  // Riverside landing stairs with timber side-stringers & galvanized handrails (CW-05)
  for (let s = 0; s < 3; s++) {
    atlasParts.push(makeReliefBox(4.4, 0.22, 0.85, 'wharfWeatheredPlank', cx, dockY - 0.22 - s * 0.25, 350.0 + s * 0.72));
  }
  for (const sx of [-2.25, 2.25]) {
    const rail = new THREE.BoxGeometry(0.08, 0.08, 2.4);
    rail.rotateX(0.32);
    rail.translate(cx + sx, dockY + 0.45, 350.6);
    darkIronParts.push(rail);
  }

  // Ribbed corrugated teal-blue tin wharf shed roof + timber trusses + enamel pendant lamps (CW-02, CW-04)
  for (const px of [cx - 7.4, cx - 2.5, cx + 2.5, cx + 7.4]) {
    for (const pz of [344.0, 348.8]) {
      atlasParts.push(makeReliefCyl(0.12, 0.15, 3.4, 8, 'wharfWeatheredPlank', px, dockY + 1.7, pz));
    }
  }
  const shedRoof = remapRelief(createGableRoofGeometry(17.6, 6.8, 1.85, 0.18, 'x'), 'corrugatedTinBlue');
  shedRoof.translate(cx, dockY + 3.35, 346.4);
  atlasParts.push(shedRoof);
  for (let lx = cx - 6.0; lx <= cx + 6.0; lx += 3.0) {
    const shade = remapRelief(new THREE.ConeGeometry(0.28, 0.18, 8), 'benThanhGreenShutter');
    shade.translate(lx, dockY + 3.15, 348.8);
    atlasParts.push(shade);
    const bulb = new THREE.SphereGeometry(0.13, 6, 4);
    bulb.translate(lx, dockY + 3.04, 348.8);
    warmGlowParts.push(bulb);
  }

  // HIGH, UNOBSTRUCTED "CHỢ NỔI CÁI RĂNG — CẦN THƠ" RIVERFRONT ARCHWAY (CW-07..10)
  // Raised to dockY + 5.65m above the wharf shed ridge so it is 100% visible from both river and shore!
  for (const side of [-1, 1]) {
    atlasParts.push(makeReliefCyl(0.18, 0.22, 6.2, 8, 'corrugatedTinRust', cx + side * 4.4, dockY + 3.1, 346.4));
  }
  atlasParts.push(
    makeReliefBox(9.4, 1.65, 0.26, 'corrugatedTinRust', cx, dockY + 5.75, 346.4),
    makeArtSubPlane(9.0, 1.48, 'caiRangWharfArchSign', 0.02, 0.04, 0.98, 0.96, cx, dockY + 5.75, 346.56, 0),
    makeArtSubPlane(9.0, 1.48, 'caiRangWharfArchSign', 0.02, 0.04, 0.98, 0.96, cx, dockY + 5.75, 346.24, Math.PI)
  );

  // [029][039][040] Stacked multi-tier pyramids of woven bamboo wholesale fruit baskets (*cần xé*), wooden crates, bollards & wharf benches (CW-11..14)
  const basketClusters: Array<[number, number]> = [
    [cx - 5.6, 345.8], [cx - 4.4, 346.5], [cx - 4.9, 345.5],
    [cx + 4.4, 345.8], [cx + 5.6, 346.5], [cx + 4.9, 345.5]
  ];
  basketClusters.forEach(([bx, bz], idx) => {
    const by = dockY + 0.16 + (idx % 3 === 2 ? 0.55 : 0);
    atlasParts.push(
      makeReliefCyl(0.56, 0.42, 0.58, 7, 'wovenBambooBasket', bx, by + 0.29, bz),
      // Mound of dark-green striped watermelons & golden pineapples inside basket
      makeReliefCyl(0.48, 0.52, 0.24, 7, idx % 2 === 0 ? 'watermelonStripedSkin' : 'benThanhSpiceDryGoods', bx, by + 0.62, bz)
    );
  });
  for (const wx of [cx - 7.8, cx - 2.8, cx + 2.8, cx + 7.8]) {
    darkIronParts.push(new THREE.CylinderGeometry(0.14, 0.18, 0.52, 7).translate(wx, dockY + 0.42, 349.4));
  }
  for (const side of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(1.15, 0.55, 0.95, 'wharfWeatheredPlank', cx + side * 6.8, dockY + 0.42, 347.2),
      makeReliefBox(1.15, 0.55, 0.95, 'wharfWeatheredPlank', cx + side * 6.8, dockY + 0.97, 347.2),
      makeReliefBox(2.2, 0.46, 0.52, 'wharfWeatheredPlank', cx + side * 5.2, dockY + 0.38, 344.6),
      makeReliefBox(2.4, 0.10, 0.55, 'wharfWeatheredPlank', cx + side * 2.2, dockY + 0.18, 351.2, 0, 0.18, 0)
    );
  }
  // [025][031][035][036] Concrete embankment retaining wall, water hyacinth (*lục bình*) clusters & floating wholesale ice/fuel pontoon
  atlasParts.push(makeReliefBox(84.0, 2.2, 1.4, 'benThanhCreamStucco', cx, 0.4, 333.2));
  const pontoonX = cx + 18.0;
  const pontoonZ = 357.5;
  atlasParts.push(
    makeReliefBox(7.2, 0.65, 3.8, 'wharfWeatheredPlank', pontoonX, 0.24, pontoonZ),
    makeReliefBox(5.8, 0.18, 3.2, 'corrugatedTinBlue', pontoonX, 2.35, pontoonZ),
    makeReliefBox(1.4, 0.95, 1.2, 'benThanhCreamStucco', pontoonX - 1.6, 0.98, pontoonZ),
    makeReliefBox(1.1, 0.72, 1.1, 'corrugatedTinRust', pontoonX + 1.4, 0.88, pontoonZ)
  );
  for (const px of [-2.6, 2.6]) {
    for (const pz of [-1.4, 1.4]) {
      darkIronParts.push(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 5).translate(pontoonX + px, 1.42, pontoonZ + pz));
    }
  }
  for (let h = 0; h < 14; h++) {
    const hx = cx - 34 + h * 5.2;
    const hz = 350.5 + (h % 3) * 1.4;
    const hyLeaf = createSculptedRockGeometry(2038, 0.45, 0.45, 0.45, 2);
    hyLeaf.scale(1.4, 0.4, 1.2);
    hyLeaf.translate(hx, 0.08, hz);
    colorizeGeo(hyLeaf, 0x3b8c32);
    leafParts.push(hyLeaf);
  }

  // --------------------------------------------------------------------------
  // 2. CONTINUOUS STAGGERED ROW OF MEKONG STILT SHOPHOUSES + 2-STORY CẦN THƠ TOWN BACKDROP & PALMS (CW-23..32)
  // --------------------------------------------------------------------------
  for (let i = 0; i < 10; i++) {
    const sx = cx - 44.0 + i * 9.8;
    if (Math.abs(sx - cx) < 7.5) continue; // Keep wharf entrance clear
    const sz = 330.5 + (i % 2) * 1.4;
    const sy = Math.max(1.3, ctx.getHeight(sx, sz) + 0.3);
    const hw = 8.6;
    const hd = 6.8;
    const hh = 3.4 + (i % 3) * 0.45;
    // Timber stilts + deck + weathered Mekong shophouse wall + cantilevered striped awning + corrugated gable roof!
    for (const px of [-3.6, 0, 3.6]) {
      atlasParts.push(makeReliefCyl(0.14, 0.16, sy + 1.8, 6, 'wharfWeatheredPlank', sx + px, (sy - 1.5) * 0.5, sz + 3.2));
    }
    atlasParts.push(
      makeReliefBox(hw + 0.8, 0.22, hd + 1.6, 'wharfWeatheredPlank', sx, sy, sz),
      makeReliefBox(hw, hh, hd, 'mekongShophouseWall', sx, sy + hh * 0.5, sz),
      // Projecting cantilevered corrugated/striped awning over river balcony (CW-25)
      makeReliefBox(hw + 0.6, 0.14, 1.85, i % 2 === 0 ? 'corrugatedTinRust' : 'corrugatedTinBlue', sx, sy + 2.45, sz + hd * 0.5 + 0.75, 0, 0.22, 0)
    );
    const sRoof = remapRelief(
      createGableRoofGeometry(hw + 1.0, hd + 1.2, 1.45, 0.16, 'x'),
      i % 2 === 0 ? 'corrugatedTinBlue' : 'corrugatedTinRust'
    );
    sRoof.translate(sx, sy + hh, sz);
    atlasParts.push(sRoof);

    // [032][033][037][038] Rear veranda solid balustrade, water-access ladders, water jars, drying racks & 2nd-row shophouse signboards
    atlasParts.push(
      makeReliefBox(hw + 0.6, 0.95, 0.10, 'wharfWeatheredPlank', sx, sy + 0.48, sz + hd * 0.5 + 0.72),
      makeReliefBox(0.65, 2.2, 0.12, 'wharfWeatheredPlank', sx + 2.2, sy - 0.85, sz + hd * 0.5 + 0.75, 0, -0.25, 0),
      makeReliefCyl(0.28, 0.22, 0.58, 7, 'benThanhTerracottaRoof', sx - 2.6, sy + 0.35, sz + hd * 0.5 + 0.35),
      makeReliefBox(2.2, 0.08, 0.95, 'wovenBambooBasket', sx, sy + 0.75, sz + hd * 0.5 + 0.35),
      // Second-row 2-story Cần Thơ town shophouse backdrop + signboard & awning (CW-27..28)
      makeReliefBox(8.8, 6.8, 7.2, 'benThanhCreamStucco', sx + 1.2, sy + 3.4, sz - 9.5),
      makeReliefBox(9.2, 0.45, 7.6, 'corrugatedTinRust', sx + 1.2, sy + 6.95, sz - 9.5),
      makeReliefBox(4.8, 0.85, 0.14, i % 2 === 0 ? 'corrugatedTinBlue' : 'benThanhTerracottaRoof', sx + 1.2, sy + 4.4, sz - 5.82)
    );
    warmGlowParts.push(new THREE.SphereGeometry(0.12, 6, 5).translate(sx, sy + 2.25, sz + hd * 0.5 + 0.85));
  }
  // [034] Traditional Mekong Cầu Khỉ (bamboo monkey bridge with grounded X-braced bamboo stilts) & moored dinghy
  atlasParts.push(
    makeReliefBox(0.32, 0.12, 9.5, 'wovenBambooBasket', cx - 18.5, 1.45, 338.5, 0.35),
    makeReliefBox(0.08, 0.08, 9.5, 'wovenBambooBasket', cx - 18.1, 2.32, 338.5, 0.35),
    makeReliefBox(1.1, 0.32, 3.6, 'wharfWeatheredPlank', cx - 25.0, 0.16, 339.5, 0.4)
  );
  for (const tOff of [-3.2, 0.0, 3.2]) {
    const pxB = cx - 18.5 + Math.sin(0.35) * tOff;
    const pzB = 338.5 + Math.cos(0.35) * tOff;
    atlasParts.push(
      makeReliefCyl(0.045, 0.055, 3.1, 5, 'wovenBambooBasket', pxB - 0.18, 0.78, pzB, 0.35, 0, -0.18),
      makeReliefCyl(0.045, 0.055, 3.1, 5, 'wovenBambooBasket', pxB + 0.22, 0.78, pzB, 0.35, 0, 0.18)
    );
  }

  // Dense multi-frond Water-Coconut (*Dừa Nước*) clumps & leaning Mekong Coconut Palms (*Dừa Xiêm*) along shoreline (CW-29..30)
  // Phase 1 Audit Fix: Relocated north-bank palms cleanly outside shophouses & craft workshops (>= 5m clearance!)
  const palmSpots: Array<[number, number, number]> = [
    [cx - 66, 333, 0.3], [cx - 52, 322, 0.25], [cx - 24, 313, 0.25],
    [cx + 24, 313, -0.25], [cx + 55, 333, -0.25], [cx + 52, 322, -0.2],
    [cx - 48, 387, -0.28], [cx - 18, 388, -0.22], [cx + 8, 387, 0.25], [cx + 42, 387, 0.3]
  ];
  for (const [px, pz, lean] of palmSpots) {
    const py = Math.max(0.2, ctx.getHeight(px, pz));
    // Leaning Mekong coconut palm trunk
    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, py, pz),
      new THREE.Vector3(px + lean * 2.5, py + 4.5, pz + (pz < 350 ? 1.8 : -1.8)),
      new THREE.Vector3(px + lean * 4.5, py + 8.8, pz + (pz < 350 ? 3.4 : -3.4))
    ]);
    barkParts.push(createSmoothTaperedTubeGeometry(pCurve, 8, 6, (t) => 0.24 - t * 0.11));
    const top = pCurve.getPoint(1);
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2;
      const frond = new THREE.PlaneGeometry(0.95, 3.4);
      frond.rotateX(1.08);
      frond.rotateY(a);
      frond.translate(top.x + Math.sin(a) * 1.25, top.y - 0.15, top.z + Math.cos(a) * 1.25);
      colorizeGeo(frond, f % 2 === 0 ? 0x2e7d32 : 0x459c3e);
      leafParts.push(frond);
    }
    // Lower riverside Water-Coconut (*Dừa Nước*) frond cluster at water edge
    for (let nf = 0; nf < 6; nf++) {
      const na = (nf / 6) * Math.PI * 2 + 0.3;
      const nFrond = new THREE.PlaneGeometry(0.85, 2.6);
      nFrond.rotateX(0.75);
      nFrond.rotateY(na);
      nFrond.translate(px + Math.sin(na) * 0.9, 0.85, pz + (pz < 350 ? 2.2 : -2.2) + Math.cos(na) * 0.9);
      colorizeGeo(nFrond, 0x36822f);
      leafParts.push(nFrond);
    }
  }

  // --------------------------------------------------------------------------
  // 3. FLEET OF 28 AUTHENTIC MEKONG GHE BẦU MERCHANT BOATS WITH PAINTED BOW EYES & CÂY BẸO POLES (CR-01..32, CW-21..22)
  // --------------------------------------------------------------------------
  const createGheBauMeshGroup = (idx: number, bLen: number, bBeam: number, yaw: number): THREE.Group => {
    const bGroup = new THREE.Group();
    bGroup.name = `CaiRangMarketBoat_${idx + 1}`;
    const bAtlas: THREE.BufferGeometry[] = [];
    const bIron: THREE.BufferGeometry[] = [];

    // Deep-bellied planked wooden Ghe Bầu cargo hull + raised painted prow with expressive folk bow eyes (*mắt thuyền* on side cheeks ONLY!) (CR-01..05)
    bAtlas.push(
      makeReliefBox(bBeam, 1.05, bLen * 0.68, 'gheBauPlankedHull', 0, 0.36, -bLen * 0.06),
      // Clean tapered wooden stern counter flush with hull
      makeReliefBox(bBeam * 0.72, 1.02, bLen * 0.20, 'gheBauPlankedHull', 0, 0.44, -bLen * 0.44),
      // [021][022][023][028] Upturned painted red-and-green prow + 3D folk bow eyes (*mắt thuyền*) + cabin ribs + fish trap
      makeReliefBox(bBeam * 0.74, 1.04, bLen * 0.28, 'gheBauPaintedProw', 0, 0.50, bLen * 0.34),
      makeReliefBox(bBeam * 0.76, 0.10, bLen * 0.29, 'wharfWeatheredPlank', 0, 1.05, bLen * 0.34),
      // 3D Almond folk bow eyes (*mắt thuyền*) on port & starboard prow cheeks
      makeReliefBox(0.08, 0.26, 0.44, 'benThanhCreamStucco', -bBeam * 0.38, 0.72, bLen * 0.38),
      makeReliefBox(0.08, 0.26, 0.44, 'benThanhCreamStucco', bBeam * 0.38, 0.72, bLen * 0.38),
      // Enclosed mid/aft wooden living cabin with shuttered windows + pitched corrugated *mui thuyền* roof! (CR-06..08)
      makeReliefBox(bBeam * 0.86, 1.18, bLen * 0.42, 'mekongShophouseWall', 0, 1.24, -bLen * 0.16),
      makeReliefBox(bBeam * 0.90, 0.56, 0.75, 'benThanhGreenShutter', 0, 1.32, -bLen * 0.16),
      (() => {
        const roofGable = remapRelief(
          createGableRoofGeometry(bBeam * 0.98, bLen * 0.46, 0.52, 0.10, 'z'),
          idx % 2 === 0 ? 'corrugatedTinBlue' : 'corrugatedTinRust'
        );
        roofGable.translate(0, 1.82, -bLen * 0.16);
        return roofGable;
      })(),
      // Recessed wooden foredeck cargo hold + woven bamboo baskets & fish trap (*lờ*) (CR-16..17)
      makeReliefBox(bBeam * 0.76, 0.38, bLen * 0.26, 'wharfWeatheredPlank', 0, 0.78, bLen * 0.12),
      makeReliefCyl(0.38, 0.28, 0.44, 8, 'wovenBambooBasket', -bBeam * 0.22, 1.15, bLen * 0.22),
      makeReliefCyl(0.18, 0.22, 0.65, 6, 'wovenBambooBasket', -bBeam * 0.24, 1.12, bLen * 0.35, 0, Math.PI * 0.5, 0),
      // Scalloped foredeck sun umbrella (*dù che nắng*, CR-10)
      makeReliefCyl(0.03, 0.04, 1.8, 6, 'wharfWeatheredPlank', bBeam * 0.22, 1.65, bLen * 0.12),
      makeReliefCyl(0.08, 1.05, 0.38, 8, idx % 2 === 0 ? 'corrugatedTinRust' : 'corrugatedTinBlue', bBeam * 0.22, 2.62, bLen * 0.12)
    );
    // Stern long-tail outboard motor (*máy đuôi tôm*) & propeller shaft + Wave 16 dark-iron folk bow-eye pupils (*tròng mắt thuyền*)
    bIron.push(
      new THREE.BoxGeometry(0.42, 0.38, 0.52).translate(0, 1.05, -bLen * 0.48),
      new THREE.CylinderGeometry(0.025, 0.025, 2.8, 5).rotateX(Math.PI * 0.5 - 0.24).translate(0, 0.68, -bLen * 0.60),
      new THREE.BoxGeometry(0.10, 0.13, 0.18).translate(-bBeam * 0.385, 0.72, bLen * 0.39),
      new THREE.BoxGeometry(0.10, 0.13, 0.18).translate(bBeam * 0.385, 0.72, bLen * 0.39)
    );
    // 3D mound of dark-green striped watermelons & golden pineapples heaped on foredeck!
    for (let mx = -1; mx <= 1; mx++) {
      for (let mz = -1; mz <= 1; mz++) {
        const melon = remapRelief(
          new THREE.SphereGeometry(0.24, 6, 4),
          idx % 2 === 0 ? 'watermelonStripedSkin' : 'wovenBambooBasket'
        );
        melon.scale(1.15, 0.9, 1.0);
        melon.translate(mx * 0.42, 1.08 + ((mx + mz) & 1) * 0.12, bLen * 0.12 + mz * 0.38);
        bAtlas.push(melon);
      }
    }

    // Thick black rubber bow-bumper tire & side fender tires (CR-03)
    const bowTire = new THREE.TorusGeometry(0.28, 0.09, 4, 6);
    bowTire.translate(0, 0.65, bLen * 0.58);
    bIron.push(bowTire);
    for (const side of [-1, 1]) {
      for (const tz of [-bLen * 0.15, bLen * 0.18]) {
        const sTire = new THREE.TorusGeometry(0.24, 0.08, 4, 6);
        sTire.rotateY(Math.PI * 0.5);
        sTire.translate(side * (bBeam * 0.5 + 0.05), 0.48, tz);
        bIron.push(sTire);
      }
    }

    // Slender, slightly curved bamboo *Cây Bẹo* sample pole at the bow dangling realistic-scale produce! (CR-12..15, CW-22)
    const poleX = 0.15;
    const poleZ = bLen * 0.42;
    bAtlas.push(
      makeReliefCyl(0.022, 0.038, 4.8, 6, 'wovenBambooBasket', poleX, 3.05, poleZ, 0, 0.08, -0.05)
    );
    // [024] 6 Distinct Realistic-scale dangling produce varieties on Cây Bẹo (watermelons, pineapples, pumpkins, cabbages, taro, sugarcane)
    const produceSkins: BtcrReliefKey[] = [
      'watermelonStripedSkin', 'benThanhSpiceDryGoods', 'corrugatedTinRust',
      'benThanhGreenShutter', 'wovenBambooBasket', 'benThanhCreamStucco'
    ];
    const pSkin = produceSkins[idx % produceSkins.length];
    for (let p = 0; p < 4; p++) {
      const py = 3.25 + p * 0.52;
      const pz = poleZ + 0.12 + p * 0.04;
      const sample = idx % 6 === 5
        ? new THREE.CylinderGeometry(0.05, 0.05, 0.85, 5)
        : new THREE.SphereGeometry(0.16, 6, 4);
      remapRelief(sample, pSkin);
      sample.scale(1.0, idx % 6 === 5 ? 1.0 : 1.25, 1.0);
      sample.translate(poleX - 0.12, py, pz);
      bAtlas.push(sample);
    }

    const mAtlas = createMergedMesh(`GheBauAtlas_${idx}`, bAtlas, pack.benThanhCaiRangMasterAtlasMat, true, true);
    if (mAtlas) bGroup.add(mAtlas);
    const mIron = createMergedMesh(`GheBauTires_${idx}`, bIron, ctx.materials.granite, false, false);
    if (mIron) bGroup.add(mIron);

    // Wave 16 real-photo Ghe Bầu details (castShadow = false): bamboo Cây Bẹo cross-bar & colorful striped tarpaulin foredeck sun-shade on hero/foreground boats
    if (idx < 8) {
      const bW16Atlas: THREE.BufferGeometry[] = [
        // Horizontal bamboo cross-arm near top of Cây Bẹo pole for side-by-side hanging produce
        makeReliefBox(0.76, 0.045, 0.045, 'wovenBambooBasket', poleX, 4.92, poleZ + 0.16),
        // Extra woven Cần Xé fruit basket heaped with produce on starboard foredeck
        makeReliefCyl(0.34, 0.26, 0.40, 7, 'wovenBambooBasket', bBeam * 0.24, 1.12, bLen * 0.24),
        makeReliefCyl(0.30, 0.32, 0.16, 7, idx % 2 === 0 ? 'benThanhSpiceDryGoods' : 'watermelonStripedSkin', bBeam * 0.24, 1.36, bLen * 0.24)
      ];
      if (idx % 2 === 1) {
        // Sloped colorful tarpaulin sun-shade (*bạt che nắng*) over foredeck cargo hold + 2 grounded bamboo poles
        bW16Atlas.push(
          makeReliefBox(bBeam * 0.86, 0.06, bLen * 0.24, idx % 4 === 1 ? 'corrugatedTinBlue' : 'corrugatedTinRust', 0, 2.28, bLen * 0.14, 0, 0.08, 0),
          makeReliefCyl(0.03, 0.035, 1.48, 5, 'wovenBambooBasket', -bBeam * 0.36, 1.54, bLen * 0.22),
          makeReliefCyl(0.03, 0.035, 1.48, 5, 'wovenBambooBasket', bBeam * 0.36, 1.54, bLen * 0.22)
        );
      }
      const mW16 = createMergedMesh(`GheBauWave16_${idx}`, bW16Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
      if (mW16) bGroup.add(mW16);
    }

    bGroup.rotation.y = yaw;
    return bGroup;
  };

  const rand = mulberry32(336499);
  for (let i = 0; i < 28; i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    let bx = -124.0 + col * 16.5 + (rand() - 0.5) * 4.5;
    let bz = 355.5 + row * 8.2 + (rand() - 0.5) * 2.8;
    // Strict Mekong deep-channel water containment (h <= -1.45m, keeping 100% of fleet off riverbanks)
    bx = Math.min(-28.5, Math.max(-122.0, bx));
    bz = Math.min(373.0, Math.max(352.0, bz));
    // Hero Ghe Bầu #0 positioned cleanly for Shot 05 close-up (-73.5, 360.5)!
    if (i === 0) {
      bx = -73.0;
      bz = 360.5;
    }
    const bLen = 10.2 + (i % 3) * 1.4;
    const bBeam = 2.55 + (i % 2) * 0.35;
    const yaw = i === 0 ? 1.45 : (i % 2 === 0 ? 1.15 : -1.25) + (rand() - 0.5) * 0.35;

    const bGroup = createGheBauMeshGroup(i, bLen, bBeam, yaw);
    bGroup.position.set(bx, 0.04, bz);
    group.add(bGroup);
    southernBoats.push({
      group: bGroup,
      centerX: bx,
      centerZ: bz,
      radiusX: 1.2,
      radiusZ: 0.85,
      speed: 0.16 + (i % 4) * 0.03,
      phase: i * 0.75
    });
  }

  // --------------------------------------------------------------------------
  // 4. 6 AGILE XUỒNG BA LÁ RETAIL SAMPANS (HỦ TIẾU GHE, CÀ PHÊ KHO & KHÓM GỌT) (CW-15..20)
  // --------------------------------------------------------------------------
  const retailSpots: Array<[number, number, number]> = [
    [-112.0, 358.0, 0.85],
    [-92.0, 363.0, -1.10],
    [-77.5, 355.5, 0.95],
    [-64.5, 353.5, -0.82],
    [-46.0, 362.0, 1.12],
    [-28.0, 359.0, -1.25]
  ];
  retailSpots.forEach(([rx, rz, ryaw], rIdx) => {
    const rGroup = new THREE.Group();
    rGroup.name = `CaiRangRetailSampan_${rIdx + 1}`;
    const rParts: THREE.BufferGeometry[] = [];

    // Streamlined planked wooden xuồng ba lá hull + floorboards + posed vendor with nón lá + scalloped umbrella + hủ tiếu / coffee gear
    rParts.push(
      makeReliefBox(1.28, 0.42, 4.6, 'wharfWeatheredPlank', 0, 0.18, 0),
      makeReliefCyl(0.06, 0.62, 1.1, 6, 'gheBauPaintedProw', 0, 0.28, 2.65, 0, Math.PI * 0.45, 0),
      makeReliefCyl(0.06, 0.58, 1.0, 6, 'wharfWeatheredPlank', 0, 0.26, -2.6, 0, -Math.PI * 0.45, 0),
      // Posed vendor in colorful đồ bộ & woven nón lá hat
      makeReliefCyl(0.16, 0.22, 0.72, 8, rIdx % 2 === 0 ? 'corrugatedTinBlue' : 'corrugatedTinRust', 0, 0.68, -1.25),
      makeReliefCyl(0.02, 0.34, 0.22, 7, 'wovenBambooBasket', 0, 1.22, -1.25),
      // [026][027] Hủ tiếu broth pot, noodle cabinet / Cà Phê Kho cooler box & scalloped striped market parasol
      makeReliefBox(0.76, 0.68, 0.92, rIdx % 2 === 0 ? 'benThanhCreamStucco' : 'corrugatedTinBlue', 0, 0.62, 0.55),
      makeReliefCyl(0.24, 0.22, 0.38, 7, 'benThanhRollShutter', 0, 0.58, -0.25),
      makeReliefCyl(0.14, 0.14, 0.22, 7, 'benThanhTerracottaRoof', -0.22, 0.52, 0.18),
      makeReliefBox(0.28, 0.26, 0.28, 'corrugatedTinRust', 0.25, 0.54, -0.65),
      makeReliefCyl(0.03, 0.04, 1.85, 6, 'wharfWeatheredPlank', 0.25, 1.25, 0.15),
      makeReliefCyl(0.08, 1.15, 0.38, 8, rIdx % 2 === 0 ? 'corrugatedTinRust' : 'corrugatedTinBlue', 0.25, 2.25, 0.15)
    );

    const rMesh = createMergedMesh(`RetailSampanMesh_${rIdx}`, rParts, pack.benThanhCaiRangMasterAtlasMat, true, true);
    if (rMesh) rGroup.add(rMesh);
    rGroup.position.set(rx, 0.03, rz);
    rGroup.rotation.y = ryaw;
    group.add(rGroup);
    southernBoats.push({
      group: rGroup,
      centerX: rx,
      centerZ: rz,
      radiusX: 1.5,
      radiusZ: 1.1,
      speed: 0.25 + (rIdx % 3) * 0.04,
      phase: rIdx * 1.1
    });
  });

  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (221–240) — Low-Poly, castShadow=false
  // ==========================================================================
  const crW2Atlas: THREE.BufferGeometry[] = [];
  const crW2Iron: THREE.BufferGeometry[] = [];
  const crW2Bark: THREE.BufferGeometry[] = [];
  const crW2Leaf: THREE.BufferGeometry[] = [];
  const crW2Glow: THREE.BufferGeometry[] = [];

  // [221] Floating Hủ Tiếu noodle-boat arched tarpaulin canopies with hanging lanterns on moored kitchen rafts
  for (const [kx, kz] of [[cx - 11.5, 353.0], [cx + 11.5, 353.0]]) {
    crW2Atlas.push(
      makeReliefBox(3.4, 0.36, 5.2, 'wharfWeatheredPlank', kx, 0.16, kz),
      makeReliefBox(3.2, 0.12, 4.6, 'corrugatedTinBlue', kx, 2.05, kz),
      makeReliefBox(1.1, 0.72, 1.4, 'benThanhCreamStucco', kx, 0.72, kz + 0.6)
    );
    for (const px of [-1.4, 1.4]) {
      for (const pz of [-2.0, 2.0]) {
        crW2Iron.push(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 5).translate(kx + px, 1.12, kz + pz));
      }
    }
    crW2Glow.push(new THREE.BoxGeometry(0.16, 0.16, 0.16).translate(kx, 1.92, kz));
  }
  // [222] Floating wholesale fruit-sorting timber rafts moored mid-market with bamboo sorting tables & produce sacks
  for (const [rx, rz] of [[cx - 32.0, 366.0], [cx + 28.0, 364.0]]) {
    crW2Atlas.push(
      makeReliefBox(5.6, 0.32, 4.2, 'wharfWeatheredPlank', rx, 0.14, rz),
      makeReliefBox(2.4, 0.65, 1.2, 'wovenBambooBasket', rx - 1.0, 0.62, rz),
      makeReliefCyl(0.36, 0.42, 0.65, 6, 'watermelonStripedSkin', rx + 1.2, 0.62, rz - 0.8),
      makeReliefCyl(0.36, 0.42, 0.65, 6, 'benThanhSpiceDryGoods', rx + 1.2, 0.62, rz + 0.8)
    );
  }
  // [223] Riverbank Mekong tropical orchard behind stilt village (rambutan/mango trees + harvest ladders)
  for (let ot = 0; ot < 6; ot++) {
    const ox = cx - 36.0 + ot * 14.5;
    const oz = 315.5 + (ot % 2) * 2.5;
    const oy = Math.max(1.2, ctx.getHeight(ox, oz));
    crW2Bark.push(new THREE.CylinderGeometry(0.14, 0.20, 2.8, 5).translate(ox, oy + 1.4, oz));
    crW2Leaf.push(...makeBotanicalClusterGeo(2.1, 2.4, ot % 2 === 0 ? 0x2f7a2c : 0x3e8d34, ox, oy + 3.4, oz));
    if (ot % 2 === 0) {
      crW2Atlas.push(makeReliefBox(0.55, 2.4, 0.08, 'wovenBambooBasket', ox + 0.9, oy + 1.2, oz + 0.6, 0, -0.22, 0));
    }
  }
  // [224][225] Wharfside Bánh Tét & grilled-banana stall + wholesale beam-scale (cân tạ) tripod
  crW2Atlas.push(
    makeReliefBox(1.8, 0.82, 0.95, 'wharfWeatheredPlank', cx - 6.8, dockY + 0.56, 344.2),
    makeReliefCyl(0.24, 0.22, 0.28, 6, 'benThanhTerracottaRoof', cx - 7.3, dockY + 1.10, 344.2),
    makeReliefCyl(0.42, 0.34, 0.42, 6, 'wovenBambooBasket', cx + 3.2, dockY + 0.65, 347.8)
  );
  for (let lg = 0; lg < 3; lg++) {
    const la = (lg / 3) * Math.PI * 2;
    crW2Iron.push(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5).rotateZ(0.28).rotateY(la).translate(cx + 3.2 + Math.cos(la) * 0.35, dockY + 1.1, 347.8 + Math.sin(la) * 0.35));
  }
  // [226] Floating wooden fuel-drum & ice-crusher shed off eastern end of wholesale pontoon (with 4 corner posts!)
  crW2Atlas.push(
    makeReliefBox(3.4, 0.42, 2.8, 'wharfWeatheredPlank', pontoonX + 5.6, 0.20, pontoonZ),
    makeReliefBox(3.2, 0.14, 2.6, 'corrugatedTinRust', pontoonX + 5.6, 2.1, pontoonZ),
    makeReliefCyl(0.32, 0.32, 0.88, 6, 'corrugatedTinBlue', pontoonX + 4.8, 0.85, pontoonZ),
    makeReliefCyl(0.32, 0.32, 0.88, 6, 'benThanhTerracottaRoof', pontoonX + 6.2, 0.85, pontoonZ)
  );
  for (const px of [-1.4, 1.4]) {
    for (const pz of [-1.1, 1.1]) {
      crW2Iron.push(new THREE.CylinderGeometry(0.04, 0.04, 1.75, 5).translate(pontoonX + 5.6 + px, 1.22, pontoonZ + pz));
    }
  }
  // [227] Stilt-house timber boat-repair slipway (ụ sửa ghe) along western mudbank
  crW2Atlas.push(
    makeReliefBox(2.2, 0.24, 7.2, 'wharfWeatheredPlank', cx - 34.0, 0.65, 338.0, 0, 0.18, 0),
    makeReliefBox(1.5, 0.65, 5.4, 'gheBauPlankedHull', cx - 34.0, 1.15, 337.5, 0, 0.18, 0)
  );
  // [228] Hanging fishing nets draped over bamboo drying poles along riverfront
  for (const nx of [cx - 12.5, cx + 12.5]) {
    crW2Atlas.push(
      makeReliefCyl(0.04, 0.05, 2.4, 5, 'wovenBambooBasket', nx - 1.6, 1.4, 334.2),
      makeReliefCyl(0.04, 0.05, 2.4, 5, 'wovenBambooBasket', nx + 1.6, 1.4, 334.2),
      makeReliefBox(3.2, 1.35, 0.06, 'wovenBambooBasket', nx, 1.75, 334.2)
    );
  }
  // [229] Riverside Quán Cà Phê Võng (hammock coffee pavilion — Phase 1 Fix: moved forward to z = 339.8 clear of Shophouse #6!)
  const cfX = cx + 14.5;
  const cfZ = 339.8;
  const cfY = Math.max(1.25, ctx.getHeight(cfX, cfZ));
  crW2Atlas.push(
    makeReliefBox(5.2, 0.20, 4.2, 'wharfWeatheredPlank', cfX, cfY + 0.10, cfZ),
    makeReliefBox(5.6, 0.16, 4.6, 'corrugatedTinBlue', cfX, cfY + 2.75, cfZ),
    makeReliefBox(2.0, 0.14, 0.72, 'benThanhSilkTextile', cfX - 0.8, cfY + 0.95, cfZ),
    makeReliefBox(2.0, 0.14, 0.72, 'benThanhSilkTextile', cfX + 1.1, cfY + 0.95, cfZ + 0.8)
  );
  for (const px of [-2.4, 2.4]) {
    for (const pz of [-1.9, 1.9]) {
      crW2Atlas.push(makeReliefCyl(0.08, 0.10, cfY + 4.4, 5, 'wharfWeatheredPlank', cfX + px, (cfY + 2.75 - 1.65) * 0.5, cfZ + pz));
    }
  }
  // [230] Timber river-depth gauge post (thước đo mực nước) beside wharf pilings
  crW2Atlas.push(
    makeReliefBox(0.18, 3.2, 0.18, 'benThanhCreamStucco', cx - 8.8, 1.2, 349.6),
    makeReliefBox(0.20, 0.55, 0.20, 'corrugatedTinRust', cx - 8.8, 1.6, 349.6),
    makeReliefBox(0.20, 0.55, 0.20, 'corrugatedTinBlue', cx - 8.8, 0.6, 349.6)
  );
  // [231] Stacked sugarcane & coconut wholesale piles under striped tarps (with 4 bamboo corner poles!)
  crW2Atlas.push(
    makeReliefCyl(0.38, 0.45, 1.6, 6, 'benThanhGreenShutter', cx - 2.6, dockY + 0.42, 340.5, 0, Math.PI * 0.5, 0),
    makeReliefBox(2.2, 0.62, 1.4, 'watermelonStripedSkin', cx + 2.6, dockY + 0.45, 340.5),
    makeReliefBox(2.6, 0.10, 1.8, 'corrugatedTinRust', cx + 2.6, dockY + 1.65, 340.5)
  );
  for (const px of [-1.15, 1.15]) {
    for (const pz of [-0.75, 0.75]) {
      crW2Atlas.push(makeReliefCyl(0.03, 0.04, 1.52, 5, 'wovenBambooBasket', cx + 2.6 + px, dockY + 0.89, 340.5 + pz));
    }
  }
  // [232] Mekong wooden footbridge stairs & mud-bank retaining timber palisades east of wharf
  for (let p = 0; p < 8; p++) {
    crW2Atlas.push(makeReliefCyl(0.10, 0.12, 2.2, 5, 'wharfWeatheredPlank', cx + 10.5 + p * 1.4, 0.65, 336.5));
  }
  // [233] Miniature River God Shrine (Miếu Thổ Địa / Miếu Bà Sông Nước) at wharf corner
  crW2Atlas.push(
    makeReliefCyl(0.10, 0.12, 1.4, 6, 'wharfWeatheredPlank', cx + 8.4, dockY + 0.70, 344.2),
    makeReliefBox(0.95, 0.85, 0.85, 'benThanhTerracottaRoof', cx + 8.4, dockY + 1.75, 344.2),
    makeReliefCyl(0.06, 0.82, 0.48, 4, 'benThanhTerracottaRoof', cx + 8.4, dockY + 2.42, 344.2, Math.PI * 0.25)
  );
  // [234] Wooden hand-carts & bicycle cargo trailers parked behind wharf archway
  for (const hx of [cx - 2.2, cx + 2.2]) {
    crW2Atlas.push(makeReliefBox(1.1, 0.42, 1.6, 'wharfWeatheredPlank', hx, dockY + 0.56, 335.2));
    crW2Iron.push(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 6).rotateZ(Math.PI * 0.5).translate(hx - 0.62, dockY + 0.34, 335.2),
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 6).rotateZ(Math.PI * 0.5).translate(hx + 0.62, dockY + 0.34, 335.2)
    );
  }
  // [235] Floating bamboo mooring-boom clusters (cọc neo ghe) tied in tripod bundles
  for (const [mx, mz] of [[cx - 46.0, 354.0], [cx - 16.0, 372.0], [cx + 22.0, 374.0], [cx + 42.0, 356.0]]) {
    for (let k = 0; k < 3; k++) {
      const ka = (k / 3) * Math.PI * 2;
      crW2Atlas.push(makeReliefCyl(0.06, 0.08, 3.2, 5, 'wovenBambooBasket', mx + Math.cos(ka) * 0.25, 1.1, mz + Math.sin(ka) * 0.25, ka, 0.14, 0));
    }
  }
  // [236][237] Stilt-house roof vents, rainwater gutters & painted wooden trade signboards
  for (let i = 0; i < 6; i++) {
    const sx = cx - 44.0 + i * 16.0;
    if (Math.abs(sx - cx) < 8.0) continue;
    const sz = 330.5;
    const sy = Math.max(1.3, ctx.getHeight(sx, sz) + 0.3);
    crW2Atlas.push(
      makeReliefBox(3.4, 0.55, 0.12, i % 2 === 0 ? 'benThanhTerracottaRoof' : 'corrugatedTinBlue', sx, sy + 2.85, sz + 3.55),
      makeReliefBox(8.2, 0.12, 0.16, 'benThanhRollShutter', sx, sy + 3.35, sz + 3.45)
    );
  }
  // [238] Moored floating coconut-husk & pineapple-peeling work sampan beside sorting raft
  crW2Atlas.push(
    makeReliefBox(1.2, 0.38, 4.4, 'wharfWeatheredPlank', cx - 26.5, 0.16, 366.5, 0.45),
    makeReliefCyl(0.32, 0.26, 0.36, 6, 'wovenBambooBasket', cx - 26.5, 0.52, 366.5)
  );
  // [239] Warm festoon string-lights draped from wharf archway posts to flanking eaves
  for (const sx of [-1, 1]) {
    for (let f = 1; f <= 4; f++) {
      crW2Glow.push(new THREE.BoxGeometry(0.14, 0.14, 0.14).translate(cx + sx * (4.4 + f * 1.8), dockY + 5.2 - f * 0.35, 344.5 - f * 1.4));
    }
  }
  // [240] Southern riverbank reed beds & wooden mooring stakes framing far bank of Cần Thơ River
  for (let r = 0; r < 10; r++) {
    const rx = cx - 40.0 + r * 9.0;
    const rz = 384.5 + (r % 2) * 1.5;
    crW2Leaf.push(...makeBotanicalClusterGeo(0.65, 1.45, 0x3b8430, rx, 0.65, rz));
    if (r % 2 === 0) {
      crW2Atlas.push(makeReliefCyl(0.06, 0.08, 1.8, 5, 'wharfWeatheredPlank', rx + 0.8, 0.65, rz - 1.2));
    }
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (461–520) — Low-Poly, castShadow=false
  // ==========================================================================
  const crW3Atlas: THREE.BufferGeometry[] = [];
  const crW3Iron: THREE.BufferGeometry[] = [];
  const crW3Bark: THREE.BufferGeometry[] = [];
  const crW3Leaf: THREE.BufferGeometry[] = [];
  const crW3Glow: THREE.BufferGeometry[] = [];

  // [461–476] TRADITIONAL LÒ HỦ TIẾU (CÁI RĂNG RICE-NOODLE FACTORY & WORKSHOP) on Eastern Riverbank (Phase 1 Fix: z = 341.2 clear of Shophouse #7!)
  const htX = cx + 29.0;
  const htZ = 341.2;
  const htY = Math.max(1.35, ctx.getHeight(htX, htZ) + 0.25);
  // Stilt deck + grounded pilings into seabed + corrugated gable workshop roof
  crW3Atlas.push(makeReliefBox(11.6, 0.24, 7.6, 'wharfWeatheredPlank', htX, htY, htZ));
  for (const ox of [-5.2, 0, 5.2]) {
    for (const oz of [-3.4, 3.4]) {
      crW3Atlas.push(
        makeReliefCyl(0.14, 0.16, htY + 2.0, 5, 'wharfWeatheredPlank', htX + ox, (htY - 2.0) * 0.5, htZ + oz),
        makeReliefCyl(0.10, 0.12, 3.65, 5, 'wharfWeatheredPlank', htX + ox, htY + 1.72, htZ + oz)
      );
    }
  }
  const htRoof = remapRelief(createGableRoofGeometry(12.6, 8.4, 1.75, 0.16, 'x'), 'corrugatedTinRust');
  htRoof.translate(htX, htY + 3.45, htZ);
  crW3Atlas.push(htRoof);
  // [462][463][465][466][467][468][470][471][472][473] Steaming hearth, millstone, cutter table, rice-husk sacks, tasting table, signboard, lu jars, mẹt trays & bulbs
  crW3Atlas.push(
    makeReliefCyl(0.65, 0.72, 0.92, 6, 'benThanhTerracottaRoof', htX - 3.2, htY + 0.52, htZ - 1.2), // steaming hearth
    makeReliefCyl(0.42, 0.42, 0.16, 6, 'benThanhCreamStucco', htX - 3.2, htY + 1.04, htZ - 1.2), // cloth steamer drum
    makeReliefCyl(0.36, 0.42, 0.65, 6, 'benThanhCreamStucco', htX - 1.4, htY + 0.42, htZ - 1.4), // stone rice mill
    makeReliefBox(2.4, 0.82, 1.1, 'wharfWeatheredPlank', htX + 1.4, htY + 0.52, htZ - 1.2), // noodle-cutting table
    makeReliefCyl(0.32, 0.36, 0.65, 6, 'wovenBambooBasket', htX - 4.4, htY + 0.42, htZ + 1.2), // rice-husk sack
    makeReliefBox(2.2, 0.74, 1.15, 'wharfWeatheredPlank', htX + 3.6, htY + 0.48, htZ + 1.4), // tasting table
    makeReliefBox(5.6, 0.75, 0.14, 'corrugatedTinBlue', htX, htY + 3.15, htZ + 3.62), // workshop signboard
    makeReliefCyl(0.30, 0.24, 0.62, 6, 'benThanhTerracottaRoof', htX - 5.2, htY + 0.42, htZ + 2.4), // lu water jar
    makeReliefCyl(0.42, 0.42, 0.08, 6, 'wovenBambooBasket', htX + 4.8, htY + 1.15, htZ + 3.35, 0, Math.PI * 0.5, 0), // mẹt drying tray
    makeReliefBox(1.2, 0.52, 0.85, 'wharfWeatheredPlank', htX - 4.6, htY + 0.36, htZ - 2.6) // firewood stack
  );
  for (const bx of [-3.0, 0, 3.0]) {
    crW3Glow.push(new THREE.BoxGeometry(0.16, 0.16, 0.16).translate(htX + bx, htY + 3.25, htZ));
  }
  // [464] 4 Sloped bamboo vỉ phơi hủ tiếu sun-drying racks (white, pandan-green, gac-red noodle sheets)
  for (let dr = 0; dr < 4; dr++) {
    const dx = htX - 4.2 + dr * 2.8;
    const dz = htZ + 5.6;
    crW3Atlas.push(
      makeReliefBox(2.2, 0.08, 1.4, dr === 1 ? 'benThanhGreenShutter' : dr === 2 ? 'benThanhTerracottaRoof' : 'benThanhCreamStucco', dx, htY + 0.92, dz, 0, 0.32, 0),
      makeReliefCyl(0.04, 0.05, htY + 2.2, 5, 'wovenBambooBasket', dx - 0.9, (htY + 0.8 - 1.4) * 0.5, dz),
      makeReliefCyl(0.04, 0.05, htY + 2.2, 5, 'wovenBambooBasket', dx + 0.9, (htY + 0.8 - 1.4) * 0.5, dz)
    );
  }
  // [469][474][475][476] Hủ Tiếu jetty, connecting walkway, moored tourist sampan & timber steps
  crW3Atlas.push(
    makeReliefBox(4.2, 0.22, 4.8, 'wharfWeatheredPlank', htX, htY - 0.15, htZ + 6.4),
    makeReliefBox(7.2, 0.20, 1.8, 'wharfWeatheredPlank', htX - 9.2, htY - 0.05, htZ - 1.2),
    makeReliefBox(1.25, 0.38, 4.4, 'wharfWeatheredPlank', htX + 3.4, 0.16, htZ + 9.2, 0.35),
    makeReliefBox(1.8, 0.16, 2.2, 'wharfWeatheredPlank', htX, htY - 0.62, htZ + 9.4, 0, 0.38, 0)
  );
  for (const ox of [-1.8, 1.8]) {
    crW3Atlas.push(makeReliefCyl(0.10, 0.12, htY + 1.8, 5, 'wharfWeatheredPlank', htX + ox, (htY - 1.9) * 0.5, htZ + 8.5));
  }

  // [477–490] TRADITIONAL LÒ KẸO DỪA (COCONUT CANDY WORKSHOP & MEKONG CRAFT PIER) on Western Riverbank (Phase 1 Fix: z = 340.5 clear of Shophouse #0!)
  const kdX = cx - 44.0;
  const kdZ = 340.5;
  const kdY = Math.max(1.3, ctx.getHeight(kdX, kdZ) + 0.25);
  crW3Atlas.push(makeReliefBox(10.4, 0.24, 6.8, 'wharfWeatheredPlank', kdX, kdY, kdZ));
  for (const ox of [-4.6, 0, 4.6]) {
    for (const oz of [-3.0, 3.0]) {
      crW3Atlas.push(
        makeReliefCyl(0.14, 0.16, kdY + 2.0, 5, 'wharfWeatheredPlank', kdX + ox, (kdY - 2.0) * 0.5, kdZ + oz),
        makeReliefCyl(0.10, 0.12, 3.55, 5, 'wharfWeatheredPlank', kdX + ox, kdY + 1.65, kdZ + oz)
      );
    }
  }
  const kdRoof = remapRelief(createGableRoofGeometry(11.4, 7.6, 1.65, 0.16, 'x'), 'corrugatedTinBlue');
  kdRoof.translate(kdX, kdY + 3.35, kdZ);
  crW3Atlas.push(kdRoof);
  // [478–490] Boiling wok stove, grating bench, molding slab, souvenir counter, signboard, drying mats, coconut husks, tea veranda, jetty, wheelbarrow, mai pots & lanterns
  crW3Atlas.push(
    makeReliefCyl(0.62, 0.68, 0.88, 6, 'benThanhTerracottaRoof', kdX - 2.8, kdY + 0.52, kdZ - 1.0), // boiling stove
    makeReliefBox(1.8, 0.72, 0.95, 'wharfWeatheredPlank', kdX - 0.6, kdY + 0.48, kdZ - 1.2), // grating bench
    makeReliefBox(2.2, 0.78, 1.15, 'benThanhCreamStucco', kdX + 1.8, kdY + 0.50, kdZ - 1.0), // candy molding slab
    makeReliefBox(2.6, 0.95, 0.95, 'wharfWeatheredPlank', kdX + 2.8, kdY + 0.58, kdZ + 1.4), // souvenir showcase
    makeReliefBox(5.2, 0.72, 0.14, 'benThanhTerracottaRoof', kdX, kdY + 3.05, kdZ + 3.25), // craft-pier signboard
    makeReliefBox(2.6, 0.06, 1.6, 'wovenBambooBasket', kdX - 2.6, kdY + 0.15, kdZ + 2.0), // coconut drying mat
    makeReliefCyl(0.68, 0.85, 0.72, 6, 'benThanhSpiceDryGoods', kdX - 4.4, kdY + 0.45, kdZ - 2.0), // husk pile
    makeReliefBox(3.8, 0.22, 4.4, 'wharfWeatheredPlank', kdX, kdY - 0.15, kdZ + 5.6), // craft jetty
    makeReliefCyl(0.28, 0.22, 0.48, 6, 'benThanhTerracottaRoof', kdX + 4.4, kdY + 0.36, kdZ + 2.8) // mai vàng pot
  );
  crW3Iron.push(new THREE.CylinderGeometry(0.58, 0.38, 0.28, 6).translate(kdX - 2.8, kdY + 1.02, kdZ - 1.0)); // cast-iron wok
  crW3Leaf.push(...makeBotanicalClusterGeo(0.52, 0.85, 0xf0c422, kdX + 4.4, kdY + 0.95, kdZ + 2.8));
  for (const bx of [-2.4, 2.4]) {
    crW3Atlas.push(makeReliefCyl(0.10, 0.12, kdY + 1.8, 5, 'wharfWeatheredPlank', kdX + bx * 0.7, (kdY - 1.9) * 0.5, kdZ + 7.4));
    crW3Glow.push(new THREE.BoxGeometry(0.16, 0.16, 0.16).translate(kdX + bx, kdY + 2.95, kdZ + 3.1));
  }

  // [491][492][493][494] 2 Large Wholesale Fruit Barges (Ghe Chành Trái Cây) with dual Cây Bẹo poles, cabins & supply boat
  for (const [bx, bz, byaw, idx] of [[cx - 22.0, 376.5, 0.18, 0], [cx + 22.0, 376.0, -0.22, 1]] as const) {
    const sinY = Math.sin(byaw);
    const cosY = Math.cos(byaw);
    const cabX = bx - sinY * 3.2;
    const cabZ = bz - cosY * 3.2;
    const prowX = bx + sinY * 4.4;
    const prowZ = bz + cosY * 4.4;
    crW3Atlas.push(
      makeReliefBox(3.6, 1.15, 11.4, 'gheBauPlankedHull', bx, 0.45, bz, byaw),
      makeReliefBox(3.2, 0.55, 5.2, idx === 0 ? 'watermelonStripedSkin' : 'benThanhSpiceDryGoods', bx + sinY * 1.8, 1.25, bz + cosY * 1.8, byaw),
      makeReliefBox(3.1, 1.35, 3.8, 'mekongShophouseWall', cabX, 1.65, cabZ, byaw),
      makeReliefBox(3.4, 0.18, 4.2, idx === 0 ? 'corrugatedTinBlue' : 'corrugatedTinRust', cabX, 2.42, cabZ, byaw),
      // Tall dual Cây Bẹo produce poles seated flush on rotated prow deck
      makeReliefCyl(0.03, 0.04, 5.2, 5, 'wovenBambooBasket', prowX - cosY * 0.6, 3.1, prowZ + sinY * 0.6, byaw),
      makeReliefCyl(0.03, 0.04, 4.8, 5, 'wovenBambooBasket', prowX + cosY * 0.6, 2.9, prowZ - sinY * 0.6, byaw),
      makeReliefCyl(0.24, 0.24, 0.34, 6, 'watermelonStripedSkin', prowX - cosY * 0.6, 5.2, prowZ + sinY * 0.6),
      makeReliefCyl(0.22, 0.22, 0.34, 6, 'benThanhSpiceDryGoods', prowX + cosY * 0.6, 4.8, prowZ - sinY * 0.6)
    );
  }
  // [495] Floating Mekong Bè Nuôi Cá (fish-cage houseboat) along far bank
  const fcX = cx + 42.0;
  const fcZ = 378.0;
  crW3Atlas.push(
    makeReliefBox(7.2, 0.36, 5.4, 'wharfWeatheredPlank', fcX, 0.18, fcZ),
    makeReliefBox(4.8, 2.2, 3.8, 'mekongShophouseWall', fcX, 1.45, fcZ - 0.4),
    makeReliefBox(5.6, 0.22, 4.4, 'corrugatedTinBlue', fcX, 2.68, fcZ - 0.4)
  );
  // [496][497][498][499][500][501] Shophouse stilt-piers, produce chutes, pineapple carving table, chalkboard, floating petrol raft & Đờn Ca Tài Tử music boat
  for (const spX of [cx - 24.0, cx - 14.0, cx + 39.0]) {
    crW3Atlas.push(
      makeReliefBox(2.6, 0.20, 4.2, 'wharfWeatheredPlank', spX, 1.35, 336.5),
      makeReliefCyl(0.10, 0.12, 3.2, 5, 'wharfWeatheredPlank', spX - 1.1, -0.25, 338.2),
      makeReliefCyl(0.10, 0.12, 3.2, 5, 'wharfWeatheredPlank', spX + 1.1, -0.25, 338.2)
    );
  }
  crW3Atlas.push(
    makeReliefBox(1.8, 0.82, 0.95, 'wharfWeatheredPlank', cx + 6.4, dockY + 0.56, 344.2), // pineapple carving table
    makeReliefBox(1.8, 1.15, 0.10, 'benThanhGreenShutter', cx - 6.8, dockY + 2.35, 344.2), // price chalkboard
    // Floating petrol pump raft (Cây Xăng Nổi)
    makeReliefBox(4.2, 0.38, 3.6, 'wharfWeatheredPlank', cx + 34.0, 0.18, 358.0),
    makeReliefBox(0.85, 1.55, 0.65, 'benThanhTerracottaRoof', cx + 34.0, 1.12, 358.0),
    // Đờn Ca Tài Tử cultural music boat
    makeReliefBox(2.6, 0.58, 7.6, 'gheBauPlankedHull', cx - 2.0, 0.28, 369.0, 0.15),
    makeReliefBox(2.5, 0.16, 5.2, 'benThanhTerracottaRoof', cx - 2.0, 2.15, 369.0, 0.15)
  );
  for (const ox of [-1.1, 1.1]) {
    for (const oz of [-2.2, 2.2]) {
      const mpx = cx - 2.0 + Math.cos(0.15) * ox + Math.sin(0.15) * oz;
      const mpz = 369.0 - Math.sin(0.15) * ox + Math.cos(0.15) * oz;
      crW3Iron.push(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 5).translate(mpx, 1.35, mpz));
    }
  }
  // [502–520] Riverfront laundry/planters, utility poles, duck pen, navigation buoys, photo-frame arch, southern gazebos, river-taxi booth, nón lá tree, riprap, life-jacket rack, flower sampan & floodlights
  for (let up = 0; up < 4; up++) {
    const ux = cx - 36.0 + up * 24.0;
    const uy = Math.max(1.2, ctx.getHeight(ux, 326.5));
    crW3Bark.push(new THREE.CylinderGeometry(0.10, 0.14, 7.2, 5).translate(ux, uy + 3.4, 326.5));
  }
  // Red-and-white river navigation buoys
  for (const [bx, bz] of [[cx - 48.0, 368.0], [cx + 46.0, 368.0]]) {
    crW3Atlas.push(makeReliefCyl(0.28, 0.36, 1.1, 6, 'benThanhTerracottaRoof', bx, 0.45, bz));
    crW3Glow.push(new THREE.BoxGeometry(0.16, 0.16, 0.16).translate(bx, 1.12, bz));
  }
  // Tourist photo-frame archway on eastern wharf deck & river-taxi ticket booth
  crW3Atlas.push(
    makeReliefCyl(0.08, 0.10, 2.8, 5, 'wovenBambooBasket', cx + 7.8, dockY + 1.4, 348.2),
    makeReliefCyl(0.08, 0.10, 2.8, 5, 'wovenBambooBasket', cx + 7.8, dockY + 1.4, 345.2),
    makeReliefBox(0.24, 0.52, 3.4, 'benThanhTerracottaRoof', cx + 7.8, dockY + 2.85, 346.7),
    // Landward river-taxi ticket booth (Phase 1 Fix: flush roof seating at bankY + 2.28!)
    makeReliefBox(2.6, 2.2, 2.2, 'mekongShophouseWall', cx - 6.2, bankY + 1.1, 333.8),
    makeReliefBox(3.2, 0.18, 2.8, 'corrugatedTinBlue', cx - 6.2, bankY + 2.28, 333.8),
    // Life-jacket rack & flower-delivery sampan
    makeReliefBox(1.8, 1.25, 0.24, 'corrugatedTinRust', cx - 3.6, dockY + 0.72, 349.0),
    makeReliefBox(1.25, 0.36, 4.4, 'wharfWeatheredPlank', cx + 8.5, 0.16, 362.0, -0.45)
  );
  crW3Leaf.push(...makeBotanicalClusterGeo(0.55, 0.55, 0xf0c224, cx + 8.5, 0.58, 362.0));
  // Southern riverbank thatched resting gazebo on grounded stilts
  const gzX = cx - 4.0;
  const gzZ = 385.0;
  crW3Atlas.push(makeReliefBox(4.2, 0.22, 4.2, 'wharfWeatheredPlank', gzX, 1.15, gzZ));
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.8, 1.8]) {
      crW3Atlas.push(makeReliefCyl(0.09, 0.11, 4.4, 5, 'wharfWeatheredPlank', gzX + ox, 1.35, gzZ + oz));
    }
  }
  crW3Atlas.push(makeReliefCyl(0.18, 3.2, 1.35, 4, 'wovenBambooBasket', gzX, 4.15, gzZ, Math.PI * 0.25));
  // Wharf corner floodlight poles (grounded into wharf deck)
  for (const fx of [cx - 8.6, cx + 8.6]) {
    crW3Iron.push(new THREE.CylinderGeometry(0.06, 0.08, 4.8, 5).translate(fx, dockY + 2.4, 349.2));
    crW3Glow.push(new THREE.BoxGeometry(0.32, 0.22, 0.18).translate(fx, dockY + 4.85, 349.3));
  }

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (861–920) — Low-Poly, castShadow=false
  // ==========================================================================
  const crW4Atlas: THREE.BufferGeometry[] = [];
  const crW4Iron: THREE.BufferGeometry[] = [];
  const crW4Bark: THREE.BufferGeometry[] = [];
  const crW4Leaf: THREE.BufferGeometry[] = [];
  const crW4Glow: THREE.BufferGeometry[] = [];

  // [861–880] EASTERN RIVERBANK LÒ BÁNH TRÁNG (RICE-PAPER CRAFT VILLAGE) at (cx + 46, 342)
  const btX = cx + 46.0;
  const btZ = 342.0;
  const btY = Math.max(1.35, ctx.getHeight(btX, btZ) + 0.25);
  crW4Atlas.push(makeReliefBox(10.8, 0.24, 6.8, 'wharfWeatheredPlank', btX, btY, btZ));
  for (const ox of [-4.8, 0, 4.8]) {
    for (const oz of [-3.0, 3.0]) {
      crW4Atlas.push(
        makeReliefCyl(0.14, 0.16, btY + 2.0, 5, 'wharfWeatheredPlank', btX + ox, (btY - 2.0) * 0.5, btZ + oz),
        makeReliefCyl(0.10, 0.12, 3.55, 5, 'wharfWeatheredPlank', btX + ox, btY + 1.65, btZ + oz)
      );
    }
  }
  const btRoof = remapRelief(createGableRoofGeometry(11.8, 7.6, 1.65, 0.16, 'x'), 'corrugatedTinBlue');
  btRoof.translate(btX, btY + 3.35, btZ);
  crW4Atlas.push(
    btRoof,
    makeReliefCyl(0.62, 0.68, 0.88, 6, 'benThanhTerracottaRoof', btX - 3.0, btY + 0.50, btZ - 1.0), // steaming hearth
    makeReliefCyl(0.42, 0.42, 0.14, 6, 'benThanhCreamStucco', btX - 3.0, btY + 1.00, btZ - 1.0), // cotton steamer drum
    makeReliefBox(1.8, 0.72, 0.95, 'wharfWeatheredPlank', btX - 0.6, btY + 0.44, btZ - 1.0), // mortar bench
    makeReliefBox(2.4, 0.78, 1.15, 'wharfWeatheredPlank', btX + 2.4, btY + 0.46, btZ - 1.0), // packing table
    makeReliefBox(5.4, 0.72, 0.14, 'benThanhTerracottaRoof', btX, btY + 3.05, btZ + 3.25), // workshop signboard
    makeReliefCyl(0.28, 0.22, 0.58, 6, 'benThanhTerracottaRoof', btX - 4.4, btY + 0.38, btZ + 2.2), // rainwater lu jar
    makeReliefBox(7.2, 0.20, 1.8, 'wharfWeatheredPlank', btX - 8.8, btY - 0.05, btZ - 0.4), // catwalk linking Lò Hủ Tiếu
    makeReliefBox(3.8, 0.22, 4.4, 'wharfWeatheredPlank', btX, btY - 0.15, btZ + 5.6), // boat jetty
    makeReliefBox(1.25, 0.36, 4.4, 'wharfWeatheredPlank', btX + 3.6, 0.16, btZ + 8.6, 0.35) // moored rice sampan
  );
  for (let dr = 0; dr < 5; dr++) {
    const dx = btX - 4.4 + dr * 2.2;
    const dz = btZ + 4.8;
    crW4Atlas.push(
      makeReliefBox(1.8, 0.08, 1.2, 'benThanhCreamStucco', dx, btY + 0.88, dz, 0, 0.32, 0),
      makeReliefCyl(0.04, 0.05, btY + 2.2, 5, 'wovenBambooBasket', dx, (btY + 0.8 - 1.4) * 0.5, dz)
    );
  }
  for (const bx of [-2.4, 2.4]) {
    crW4Glow.push(new THREE.BoxGeometry(0.16, 0.16, 0.16).translate(btX + bx, btY + 3.10, btZ));
  }
  // [881–900] WESTERN RIVERBANK TRẠI ĐÓNG GHE (MEKONG BOAT-BUILDING YARD) at (cx - 58, 342)
  const bgX = cx - 58.0;
  const bgZ = 342.0;
  const bgY = Math.max(1.3, ctx.getHeight(bgX, bgZ) + 0.25);
  crW4Atlas.push(makeReliefBox(11.2, 0.24, 7.2, 'wharfWeatheredPlank', bgX, bgY, bgZ));
  for (const ox of [-5.0, 0, 5.0]) {
    for (const oz of [-3.2, 3.2]) {
      crW4Atlas.push(
        makeReliefCyl(0.14, 0.16, bgY + 2.0, 5, 'wharfWeatheredPlank', bgX + ox, (bgY - 2.0) * 0.5, bgZ + oz),
        makeReliefCyl(0.10, 0.12, 3.75, 5, 'wharfWeatheredPlank', bgX + ox, bgY + 1.75, bgZ + oz)
      );
    }
  }
  const bgRoof = remapRelief(createGableRoofGeometry(12.2, 8.0, 1.75, 0.16, 'x'), 'corrugatedTinRust');
  bgRoof.translate(bgX, bgY + 3.55, bgZ);
  crW4Atlas.push(
    bgRoof,
    makeReliefBox(2.2, 0.85, 6.2, 'gheBauPlankedHull', bgX - 1.2, bgY + 0.72, bgZ), // half-built Ghe Bầu hull
    makeReliefBox(1.8, 0.76, 0.85, 'wharfWeatheredPlank', bgX + 2.8, bgY + 0.46, bgZ - 1.0), // carpenter workbench
    makeReliefBox(2.2, 0.18, 6.8, 'wharfWeatheredPlank', bgX - 1.2, 0.65, bgZ + 6.4, 0, 0.18, 0), // launching slipway
    makeReliefBox(1.2, 0.36, 4.2, 'gheBauPlankedHull', bgX - 1.2, 0.18, bgZ + 11.2, 0.12), // newly launched sampan
    makeReliefBox(6.8, 0.20, 1.8, 'wharfWeatheredPlank', bgX + 7.8, bgY - 0.05, bgZ - 0.8), // walkway to Lò Kẹo Dừa
    // Elevated Mekong water-tank tower behind west shophouses (cx - 34, 324)
    makeReliefCyl(0.95, 0.95, 1.8, 6, 'benThanhRollShutter', cx - 34.0, 6.2, 324.0)
  );
  for (const ox of [-0.65, 0.65]) {
    for (const oz of [-0.65, 0.65]) {
      crW4Iron.push(new THREE.CylinderGeometry(0.06, 0.08, 5.4, 5).translate(cx - 34.0 + ox, 2.7, 324.0 + oz));
    }
  }
  crW4Glow.push(new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(bgX, bgY + 3.25, bgZ + 3.4));
  // [901–920] SOUTHERN FAR BANK VƯỜN TRÁI CÂY ORCHARD PIER & NEW FLOATING MARKET BOATS
  const orX = cx + 22.0;
  const orZ = 385.0;
  crW4Atlas.push(
    makeReliefBox(7.2, 0.24, 5.4, 'wharfWeatheredPlank', orX, 1.15, orZ),
    makeReliefBox(2.2, 0.72, 1.1, 'wharfWeatheredPlank', orX, 1.62, orZ), // fruit tasting table
    makeReliefBox(4.8, 0.62, 0.14, 'benThanhTerracottaRoof', orX, 3.65, orZ - 2.6), // orchard signboard
    makeReliefBox(0.32, 0.12, 7.2, 'wovenBambooBasket', cx + 34.0, 1.35, 387.0, 0.25) // south bank cầu khỉ
  );
  for (const ox of [-3.2, 3.2]) {
    for (const oz of [-2.4, 2.4]) {
      crW4Atlas.push(makeReliefCyl(0.10, 0.12, 4.6, 5, 'wharfWeatheredPlank', orX + ox, 1.45, orZ + oz));
    }
  }
  const orRoof = remapRelief(createGableRoofGeometry(8.2, 6.2, 1.45, 0.16, 'x'), 'wovenBambooBasket');
  orRoof.translate(orX, 3.70, orZ);
  crW4Atlas.push(orRoof);
  for (let ot = 0; ot < 4; ot++) {
    const tx = cx + 10.0 + ot * 9.5;
    crW4Bark.push(new THREE.CylinderGeometry(0.14, 0.18, 2.6, 5).translate(tx, 1.3, 392.0));
    crW4Leaf.push(...makeBotanicalClusterGeo(2.0, 2.2, ot % 2 === 0 ? 0x2f7a2c : 0x3f8f34, tx, 3.1, 392.0));
  }
  // Floating Convenience Store Boat, Durian Barge, Gas/Ice Sampan, Breakfast Sampan & River-Bus Sightseeing Boat
  crW4Atlas.push(
    // Tạp Hóa Nổi (cx - 38, 372)
    makeReliefBox(2.6, 0.72, 7.2, 'gheBauPlankedHull', cx - 38.0, 0.34, 372.0, 0.22),
    makeReliefBox(2.4, 0.14, 4.8, 'corrugatedTinBlue', cx - 38.0, 2.05, 372.0, 0.22),
    // Durian & Rambutan Wholesale Barge (cx + 4, 378)
    makeReliefBox(3.4, 1.05, 10.6, 'gheBauPlankedHull', cx + 4.0, 0.42, 378.0, -0.15),
    makeReliefBox(3.0, 0.58, 4.8, 'benThanhSpiceDryGoods', cx + 4.0, 1.18, 379.5, -0.15),
    makeReliefCyl(0.03, 0.04, 4.8, 5, 'wovenBambooBasket', cx + 3.4, 2.9, 382.2),
    // Gas-Bottle & Ice Sampan (cx + 30, 368) & Breakfast Sampan (cx - 14, 356)
    makeReliefBox(1.5, 0.42, 5.2, 'wharfWeatheredPlank', cx + 30.0, 0.20, 368.0, -0.35),
    makeReliefCyl(0.18, 0.18, 0.62, 6, 'corrugatedTinBlue', cx + 30.0, 0.65, 368.0),
    makeReliefBox(1.3, 0.38, 4.6, 'wharfWeatheredPlank', cx - 14.0, 0.18, 356.0, 0.28),
    // Mekong River-Bus Sightseeing Boat (cx + 10, 374)
    makeReliefBox(3.2, 0.92, 9.6, 'gheBauPlankedHull', cx + 10.0, 0.42, 374.0, 0.12),
    makeReliefBox(3.0, 0.16, 7.6, 'corrugatedTinBlue', cx + 10.0, 2.35, 374.0, 0.12),
    // West Cargo Pontoon, Wharf Chute, Loudspeaker Pole & Far-West Buoy
    makeReliefBox(5.2, 0.32, 3.6, 'wharfWeatheredPlank', cx - 18.0, 0.16, 350.0),
    makeReliefBox(1.2, 0.14, 2.8, 'wharfWeatheredPlank', cx - 5.2, dockY + 0.18, 349.8, 0, 0.25, 0),
    makeReliefCyl(0.28, 0.36, 1.1, 6, 'benThanhTerracottaRoof', cx - 56.0, 0.45, 364.0)
  );
  crW4Iron.push(new THREE.CylinderGeometry(0.05, 0.06, 4.6, 5).translate(cx + 8.6, dockY + 2.3, 344.2));
  crW4Glow.push(new THREE.BoxGeometry(0.16, 0.16, 0.16).translate(cx - 56.0, 1.12, 364.0));

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1261–1320) — Low-Poly, castShadow=false
  // ==========================================================================
  const crW5Atlas: THREE.BufferGeometry[] = [];
  const crW5Iron: THREE.BufferGeometry[] = [];
  const crW5Bark: THREE.BufferGeometry[] = [];
  const crW5Leaf: THREE.BufferGeometry[] = [];
  const crW5Glow: THREE.BufferGeometry[] = [];

  // [1261–1280] RIVERFRONT WHOLESALE FRUIT WAREHOUSE #1 (cx + 60, 342) & RICE-MILL WAREHOUSE (cx - 72, 342)
  const fwX = cx + 60.0;
  const fwZ = 342.0;
  const fwY = Math.max(1.35, ctx.getHeight(fwX, fwZ) + 0.25);
  crW5Atlas.push(
    makeReliefBox(11.6, 0.24, 7.6, 'wharfWeatheredPlank', fwX, fwY, fwZ),
    makeReliefBox(10.6, 3.6, 6.4, 'corrugatedTinBlue', fwX, fwY + 1.85, fwZ - 0.3),
    makeReliefBox(1.8, 1.05, 1.4, 'wovenBambooBasket', fwX - 3.0, fwY + 0.62, fwZ + 3.0), // pineapple crate stack
    makeReliefBox(1.8, 1.05, 1.4, 'benThanhSpiceDryGoods', fwX + 2.8, fwY + 0.62, fwZ + 3.0),
    makeReliefBox(7.2, 0.20, 1.8, 'wharfWeatheredPlank', fwX - 8.8, fwY - 0.05, fwZ - 0.4), // catwalk to Lò Bánh Tráng
    makeReliefBox(5.6, 0.68, 0.16, 'benThanhTerracottaRoof', fwX, fwY + 3.35, fwZ + 3.2), // warehouse signboard
    makeReliefBox(3.4, 0.95, 9.2, 'gheBauPlankedHull', fwX, 0.42, 351.0, 0.08), // moored fruit barge
    makeReliefCyl(0.30, 0.24, 0.60, 6, 'benThanhTerracottaRoof', fwX + 4.5, fwY + 0.38, 335.0) // clay lu jar
  );
  for (const ox of [-5.2, 0, 5.2]) {
    for (const oz of [-3.4, 3.4]) {
      crW5Atlas.push(makeReliefCyl(0.14, 0.16, fwY + 2.0, 5, 'wharfWeatheredPlank', fwX + ox, (fwY - 2.0) * 0.5, fwZ + oz));
    }
  }
  const fwRoof = remapRelief(createGableRoofGeometry(12.2, 8.2, 1.85, 0.16, 'x'), 'corrugatedTinBlue');
  fwRoof.translate(fwX, fwY + 3.62, fwZ - 0.2);
  crW5Atlas.push(fwRoof);
  crW5Glow.push(new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(fwX, fwY + 3.35, fwZ + 3.5));

  // Western Mekong Brick Rice-Mill Warehouse (cx - 72, 342) + Chute + Jetty + Cargo Barge
  const rmX = cx - 72.0;
  const rmZ = 342.0;
  const rmY = Math.max(1.35, ctx.getHeight(rmX, rmZ) + 0.25);
  crW5Atlas.push(
    makeReliefBox(12.0, 0.24, 7.8, 'wharfWeatheredPlank', rmX, rmY, rmZ),
    makeReliefBox(10.8, 4.0, 6.6, 'benThanhCreamStucco', rmX, rmY + 2.05, rmZ - 0.3),
    makeReliefCyl(0.42, 0.48, 3.2, 6, 'benThanhRollShutter', rmX - 3.5, rmY + 5.6, rmZ - 1.2), // grain hopper chimney
    makeReliefBox(1.4, 0.16, 4.8, 'wharfWeatheredPlank', rmX, rmY - 0.25, rmZ + 5.2, 0, 0.22, 0), // rice-sack chute
    makeReliefBox(4.4, 0.22, 4.8, 'wharfWeatheredPlank', rmX, rmY - 0.18, 349.5), // rice-mill jetty
    makeReliefBox(3.6, 1.02, 9.8, 'gheBauPlankedHull', rmX, 0.44, 354.5, -0.06), // rice cargo barge
    makeReliefBox(7.2, 0.20, 1.8, 'wharfWeatheredPlank', rmX + 8.8, rmY - 0.05, rmZ - 0.4), // catwalk to boatyard
    makeReliefBox(2.8, 2.2, 2.4, 'corrugatedTinRust', cx - 64.0, rmY + 1.1, 335.0) // fuel-drum shed
  );
  for (const ox of [-5.4, 0, 5.4]) {
    for (const oz of [-3.5, 3.5]) {
      crW5Atlas.push(makeReliefCyl(0.14, 0.16, rmY + 2.0, 5, 'wharfWeatheredPlank', rmX + ox, (rmY - 2.0) * 0.5, rmZ + oz));
    }
  }
  const rmRoof = remapRelief(createGableRoofGeometry(12.4, 8.4, 1.95, 0.16, 'x'), 'corrugatedTinRust');
  rmRoof.translate(rmX, rmY + 4.02, rmZ - 0.2);
  crW5Atlas.push(rmRoof);
  crW5Glow.push(
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(rmX, rmY + 3.55, rmZ + 3.5),
    new THREE.BoxGeometry(0.20, 0.22, 0.20).translate(cx + 68.0, 3.6, 348.0) // East headland solar beacon
  );
  crW5Iron.push(new THREE.CylinderGeometry(0.06, 0.08, 3.8, 5).translate(cx + 68.0, 1.7, 348.0));

  // [1281–1300] MEKONG ORCHARD BRIDGES, GRADING SHED, HAMMOCK HUT & COCONUT GROVES (South Bank z = 385..394)
  // SE Arched Orchard Footbridge (cx + 46, 386) + SW Bamboo Monkey Bridge (cx - 30, 386)
  crW5Atlas.push(
    makeReliefBox(8.4, 0.24, 1.8, 'benThanhCreamStucco', cx + 46.0, 1.95, 386.0),
    makeReliefBox(0.32, 0.12, 7.6, 'wovenBambooBasket', cx - 30.0, 1.35, 386.0, -0.22),
    // South Bank Durian & Rambutan Grading Shed (cx - 18, 386)
    makeReliefBox(7.6, 0.24, 5.4, 'wharfWeatheredPlank', cx - 18.0, 1.15, 386.0),
    makeReliefBox(2.4, 0.74, 1.1, 'wharfWeatheredPlank', cx - 18.0, 1.62, 386.0),
    makeReliefBox(1.3, 0.36, 4.4, 'gheBauPlankedHull', cx - 18.0, 0.18, 378.5, 0.18), // orchard harvest sampan
    // Orchard Hammock Rest Hut (cx + 38, 392)
    makeReliefBox(4.2, 0.20, 3.8, 'wharfWeatheredPlank', cx + 38.0, 1.05, 392.0),
    makeReliefBox(2.4, 0.45, 0.55, 'wharfWeatheredPlank', cx + 10.0, 1.35, 384.5), // viewing bench
    makeReliefBox(1.6, 0.85, 0.18, 'benThanhTerracottaRoof', cx - 40.0, 1.65, 385.0) // KM 06 marker board
  );
  for (const ox of [-3.4, 3.4]) {
    for (const oz of [-2.4, 2.4]) {
      crW5Atlas.push(makeReliefCyl(0.10, 0.12, 4.4, 5, 'wharfWeatheredPlank', cx - 18.0 + ox, 1.45, 386.0 + oz));
    }
  }
  const gsRoof = remapRelief(createGableRoofGeometry(8.4, 6.2, 1.45, 0.16, 'x'), 'wovenBambooBasket');
  gsRoof.translate(cx - 18.0, 3.60, 386.0);
  crW5Atlas.push(gsRoof);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.6, 1.6]) {
      crW5Atlas.push(makeReliefCyl(0.08, 0.10, 3.4, 5, 'wharfWeatheredPlank', cx + 38.0 + ox, 2.15, 392.0 + oz));
    }
  }
  const hhRoof = remapRelief(new THREE.ConeGeometry(3.2, 1.45, 6), 'wovenBambooBasket');
  hhRoof.translate(cx + 38.0, 4.45, 392.0);
  crW5Atlas.push(hhRoof);
  for (let ot = 0; ot < 6; ot++) {
    const tx = cx - 36.0 + ot * 18.0;
    crW5Bark.push(new THREE.CylinderGeometry(0.13, 0.18, 3.4, 5).translate(tx, 1.7, 394.0));
    crW5Leaf.push(...makeBotanicalClusterGeo(2.1, 2.2, ot % 2 === 0 ? 0x2d7a2b : 0x3e8f34, tx, 3.8, 394.0));
  }

  // [1301–1320] FLOATING ICED-COFFEE & HỦ TIẾU SAMPANS, PINEAPPLE GHE BẦU, MOORING FINGER-PIERS & RIVER-CONTROL PONTOON
  crW5Atlas.push(
    // Floating Iced-Coffee Sampan (cx - 26, 360)
    makeReliefBox(1.4, 0.40, 4.8, 'gheBauPlankedHull', cx - 26.0, 0.18, 360.0, 0.25),
    makeReliefCyl(0.08, 1.05, 0.34, 6, 'corrugatedTinRust', cx - 26.0, 1.95, 360.0),
    // Floating Hủ Tiếu Noodle-Soup Boat (cx + 18, 360)
    makeReliefBox(1.6, 0.44, 5.4, 'gheBauPlankedHull', cx + 18.0, 0.20, 360.0, -0.22),
    makeReliefBox(1.2, 0.72, 1.2, 'benThanhCreamStucco', cx + 18.0, 0.72, 360.0, -0.22),
    // Floating Pineapple Wholesale Ghe Bầu (cx - 48, 366) & Watermelon Ghe Bầu #2 (cx + 42, 364)
    makeReliefBox(3.2, 1.02, 10.2, 'gheBauPlankedHull', cx - 48.0, 0.42, 366.0, 0.16),
    makeReliefBox(2.6, 0.55, 4.4, 'benThanhSpiceDryGoods', cx - 48.0, 1.15, 367.0, 0.16),
    makeReliefCyl(0.03, 0.04, 4.8, 5, 'wovenBambooBasket', cx - 47.4, 2.85, 370.2),
    makeReliefBox(3.0, 0.96, 9.6, 'gheBauPlankedHull', cx + 42.0, 0.40, 364.0, -0.18),
    makeReliefBox(2.8, 0.14, 5.2, 'corrugatedTinBlue', cx + 42.0, 2.15, 364.0, -0.18),
    // Floating Flower-Seller Sampan (cx - 4, 368)
    makeReliefBox(1.4, 0.40, 4.8, 'wharfWeatheredPlank', cx - 4.0, 0.18, 368.0, 0.12),
    // Wooden Sampan Mooring Finger-Piers #1 (cx + 38, 349.5) & #2 (cx - 32, 349.5) + Moored Sampans
    makeReliefBox(2.4, 0.22, 6.2, 'wharfWeatheredPlank', cx + 38.0, 0.95, 349.5),
    makeReliefBox(2.4, 0.22, 6.2, 'wharfWeatheredPlank', cx - 32.0, 0.95, 349.5),
    makeReliefBox(1.15, 0.34, 4.2, 'wharfWeatheredPlank', cx + 36.2, 0.16, 352.5),
    makeReliefBox(1.15, 0.34, 4.2, 'wharfWeatheredPlank', cx + 39.8, 0.16, 352.5),
    // Floating River-Safety & Market-Control Pontoon (cx + 50, 372) + Fish Cage (cx + 54, 358)
    makeReliefBox(4.8, 0.32, 6.2, 'wharfWeatheredPlank', cx + 50.0, 0.18, 372.0),
    makeReliefBox(3.4, 2.2, 4.2, 'corrugatedTinBlue', cx + 50.0, 1.42, 372.0),
    makeReliefBox(4.2, 0.28, 3.6, 'wovenBambooBasket', cx + 54.0, 0.14, 358.0),
    // Floating River-Taxi Boarding Raft (cx + 12, 351) & Channel Spar Buoy (cx + 62, 368)
    makeReliefBox(4.8, 0.26, 3.2, 'wharfWeatheredPlank', cx + 12.0, 0.16, 351.0),
    makeReliefCyl(0.24, 0.32, 1.15, 6, 'benThanhTerracottaRoof', cx + 62.0, 0.48, 368.0)
  );
  crW5Leaf.push(
    ...makeBotanicalClusterGeo(0.65, 0.55, 0xf0b820, cx - 4.0, 0.65, 368.0), // marigold blossoms
    ...makeBotanicalClusterGeo(0.85, 0.35, 0x3b8a36, cx + 34.0, 0.18, 378.0) // emerald hyacinth
  );
  for (const fx of [cx + 38.0, cx - 32.0]) {
    crW5Atlas.push(makeReliefCyl(0.12, 0.14, 3.2, 5, 'wharfWeatheredPlank', fx, 0.2, 352.4));
    crW5Glow.push(new THREE.BoxGeometry(0.18, 0.20, 0.18).translate(fx, 2.0, 352.4));
  }
  crW5Glow.push(
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(cx + 18.0, 2.05, 358.2), // Hủ tiếu bow lantern
    new THREE.BoxGeometry(0.18, 0.18, 0.18).translate(cx + 62.0, 1.15, 368.0) // East buoy beacon
  );

  // ==========================================================================
  // WAVE 16 REAL-PHOTO QC & DETAIL UPGRADES — Ultra-Lean, castShadow=false
  // Cái Răng wharf tarpaulin produce awnings & Cần Xé baskets + Rừng Tràm Trà Sư
  // emerald duckweed (bèo cám) eco-cove, zigzag bamboo bridge (cầu tre), hand-rowed
  // wooden sampan, slender cajuput grove & timber canopy observation tower (Đài Quan Sát).
  // ==========================================================================
  const crW16Atlas: THREE.BufferGeometry[] = [];
  const crW16Iron: THREE.BufferGeometry[] = [];
  const crW16Bark: THREE.BufferGeometry[] = [];
  const crW16Leaf: THREE.BufferGeometry[] = [];
  const crW16Glow: THREE.BufferGeometry[] = [];

  // [W16-CR-01] Wharf approach terraced woven Cần Xé fruit baskets & colorful striped tarpaulin sun-canopies
  for (const side of [-1, 1]) {
    const ax = cx + side * 4.8;
    const az = 341.8;
    crW16Atlas.push(
      makeReliefBox(2.4, 0.08, 2.6, side < 0 ? 'corrugatedTinBlue' : 'corrugatedTinRust', ax, dockY + 2.15, az, 0, 0.12, 0),
      makeReliefCyl(0.42, 0.32, 0.48, 7, 'wovenBambooBasket', ax - 0.45, dockY + 0.38, az + 0.35),
      makeReliefCyl(0.38, 0.40, 0.18, 7, side < 0 ? 'watermelonStripedSkin' : 'benThanhSpiceDryGoods', ax - 0.45, dockY + 0.68, az + 0.35),
      makeReliefCyl(0.42, 0.32, 0.48, 7, 'wovenBambooBasket', ax + 0.45, dockY + 0.38, az - 0.35),
      makeReliefCyl(0.38, 0.40, 0.18, 7, side < 0 ? 'benThanhSpiceDryGoods' : 'watermelonStripedSkin', ax + 0.45, dockY + 0.68, az - 0.35)
    );
    for (const ox of [-1.05, 1.05]) {
      for (const oz of [-1.15, 1.15]) {
        crW16Atlas.push(makeReliefCyl(0.035, 0.04, 2.05, 5, 'wovenBambooBasket', ax + ox, dockY + 1.12, az + oz));
      }
    }
  }

  // [W16-TS-01] Rừng Tràm Trà Sư-inspired Emerald Duckweed (*Bèo Cám*) Water Carpet Cove (x = cx - 58..cx - 49, z = 380.5..386.5)
  const duckweedPatches: Array<[number, number, number, number, number]> = [
    [cx - 57.2, 381.4, 3.2, 2.6, 0x4cc43b],
    [cx - 57.5, 384.2, 3.4, 2.8, 0x3fa832],
    [cx - 55.6, 385.8, 3.0, 2.4, 0x56d141],
    [cx - 50.8, 381.2, 3.0, 2.5, 0x4cc43b],
    [cx - 50.5, 383.8, 3.2, 2.6, 0x58d444],
    [cx - 52.0, 386.0, 3.4, 2.2, 0x45b536],
    [cx - 54.0, 384.8, 2.6, 2.0, 0x4ec93d],
    [cx - 56.2, 382.8, 2.2, 2.0, 0x56d141]
  ];
  for (const [dx, dz, dw, dd, hex] of duckweedPatches) {
    const matGeo = new THREE.PlaneGeometry(dw, dd);
    matGeo.rotateX(-Math.PI * 0.5);
    matGeo.translate(dx, 0.07, dz);
    colorizeGeo(matGeo, hex);
    crW16Leaf.push(matGeo);
  }

  // [W16-TS-02] Zigzag Bamboo Walking Bridge (*Cầu Tre Vạn Bước*) over the emerald duckweed cove (grounded stilts!)
  const bridgeSegs: Array<[number, number, number, number]> = [
    [cx - 56.2, 386.2, 5.2, 0.35],
    [cx - 53.5, 384.2, 4.8, -0.45],
    [cx - 51.2, 386.2, 4.6, 0.30]
  ];
  for (const [bx, bz, blen, byaw] of bridgeSegs) {
    crW16Atlas.push(
      makeReliefBox(1.15, 0.10, blen, 'wovenBambooBasket', bx, 0.96, bz, byaw),
      // Slim bamboo handrails on both sides
      makeReliefBox(0.06, 0.06, blen, 'wovenBambooBasket', bx - Math.cos(byaw) * 0.52, 1.72, bz + Math.sin(byaw) * 0.52, byaw),
      makeReliefBox(0.06, 0.06, blen, 'wovenBambooBasket', bx + Math.cos(byaw) * 0.52, 1.72, bz - Math.sin(byaw) * 0.52, byaw)
    );
    for (const tOff of [-blen * 0.42, 0, blen * 0.42]) {
      const sx0 = bx + Math.sin(byaw) * tOff;
      const sz0 = bz + Math.cos(byaw) * tOff;
      for (const side of [-0.52, 0.52]) {
        const px = sx0 + Math.cos(byaw) * side;
        const pz = sz0 - Math.sin(byaw) * side;
        // Grounded bamboo stilts extending from y = -0.55 up to handrail y = 1.75
        crW16Atlas.push(makeReliefCyl(0.04, 0.05, 2.30, 4, 'wovenBambooBasket', px, 0.60, pz));
      }
    }
  }

  // [W16-TS-03] Hand-rowed wooden Trà Sư eco-sampan gliding through the emerald duckweed channel
  crW16Atlas.push(
    makeReliefBox(1.05, 0.34, 4.2, 'wharfWeatheredPlank', cx - 53.5, 0.16, 381.8, 0.18),
    makeReliefCyl(0.02, 0.32, 0.20, 7, 'wovenBambooBasket', cx - 53.7, 1.05, 380.6), // guide's conical nón lá
    makeReliefBox(0.06, 0.06, 2.2, 'wharfWeatheredPlank', cx - 52.9, 0.58, 381.4, 0.55, 0.35, 0) // wooden rowing paddle
  );
  // Round 6 Focal Upgrade: Iconic Cái Răng Cây Bẹo bamboo produce-display poles + moored Ghe Hủ Tiếu Nổi floating noodle-boat kiosk
  const nkX = cx - 47.5;
  const nkZ = 384.5;
  crW16Atlas.push(
    makeReliefBox(2.2, 0.52, 6.2, 'wharfWeatheredPlank', nkX, 0.24, nkZ, -0.15),
    makeReliefBox(2.4, 0.18, 4.2, 'wovenBambooBasket', nkX, 2.38, nkZ, -0.15),
    makeReliefBox(0.85, 0.65, 1.45, 'wharfWeatheredPlank', nkX, 0.82, nkZ - 0.8, -0.15)
  );
  for (const ox of [-0.95, 0.95]) {
    for (const oz of [-1.75, 1.75]) {
      crW16Bark.push(new THREE.CylinderGeometry(0.055, 0.065, 2.05, 5).translate(nkX + ox, 1.38, nkZ + oz));
    }
  }
  // 3 Tall Cái Răng Cây Bẹo bamboo advertising poles with hung tropical fruit displays
  for (const [bx, bz, tilt] of [[nkX + 0.6, nkZ + 2.6, 0.14], [cx - 57.8, 388.2, -0.12], [cx - 49.2, 388.6, 0.16]] as Array<[number, number, number]>) {
    const pole = new THREE.CylinderGeometry(0.04, 0.065, 5.2, 5);
    pole.rotateZ(tilt);
    pole.translate(bx, 2.65, bz);
    crW16Bark.push(pole);
    const fruitCluster = createSculptedRockGeometry(3066, 0.32, 0.32, 0.32, 2);
    fruitCluster.translate(bx - tilt * 2.2, 4.85, bz);
    colorizeGeo(fruitCluster, 0xe8a825);
    crW16Leaf.push(fruitCluster);
  }

  // [W16-TS-04] Timber Cajuput Canopy Observation Tower (*Đài Quan Sát Rừng Tràm*) at (cx - 54.0, 391.5) — grounded cleanly!
  const twX = cx - 54.0;
  const twZCr = 391.5;
  const twY = Math.max(0.95, ctx.getHeight(twX, twZCr));
  // 4 grounded corner timber columns extending from twY - 0.5m up to roof eaves twY + 9.2m
  for (const ox of [-1.45, 1.45]) {
    for (const oz of [-1.45, 1.45]) {
      crW16Bark.push(new THREE.CylinderGeometry(0.11, 0.14, 9.7, 5).translate(twX + ox, twY + 4.35, twZCr + oz));
    }
  }
  // Mid-level landing deck (twY + 4.2m), upper observation deck (twY + 7.6m), wooden railings & pyramidal thatch roof
  const twRoof = remapRelief(new THREE.ConeGeometry(2.85, 1.55, 4), 'wovenBambooBasket');
  twRoof.rotateY(Math.PI * 0.25);
  twRoof.translate(twX, twY + 9.85, twZCr);
  crW16Atlas.push(
    makeReliefBox(3.3, 0.18, 3.3, 'wharfWeatheredPlank', twX, twY + 4.20, twZCr),
    makeReliefBox(3.6, 0.20, 3.6, 'wharfWeatheredPlank', twX, twY + 7.60, twZCr),
    // Upper deck perimeter safety railings
    makeReliefBox(3.5, 0.10, 0.10, 'wharfWeatheredPlank', twX, twY + 8.55, twZCr - 1.65),
    makeReliefBox(3.5, 0.10, 0.10, 'wharfWeatheredPlank', twX, twY + 8.55, twZCr + 1.65),
    makeReliefBox(0.10, 0.10, 3.5, 'wharfWeatheredPlank', twX - 1.65, twY + 8.55, twZCr),
    makeReliefBox(0.10, 0.10, 3.5, 'wharfWeatheredPlank', twX + 1.65, twY + 8.55, twZCr),
    // Diagonal timber stair flight connecting ground -> mid deck -> upper deck
    makeReliefBox(0.85, 0.12, 4.8, 'wharfWeatheredPlank', twX - 0.65, twY + 2.10, twZCr, 0, 0.85, 0),
    makeReliefBox(0.85, 0.12, 4.4, 'wharfWeatheredPlank', twX + 0.65, twY + 5.90, twZCr, 0, -0.82, 0),
    twRoof
  );
  // Cross-bracing iron tie rods & warm observation lantern under tower eaves
  crW16Iron.push(
    new THREE.BoxGeometry(3.2, 0.08, 0.08).rotateZ(0.62).translate(twX, twY + 2.4, twZCr - 1.45),
    new THREE.BoxGeometry(3.2, 0.08, 0.08).rotateZ(-0.62).translate(twX, twY + 2.4, twZCr + 1.45)
  );
  crW16Glow.push(new THREE.BoxGeometry(0.22, 0.26, 0.22).translate(twX, twY + 8.95, twZCr));

  // [W16-TS-05] Slender Cajuput Forest Grove (*Rừng Tràm*) framing the observation tower & duckweed cove (clear of all structures!)
  const cajuputSpots: Array<[number, number, number]> = [
    [cx - 58.2, 393.5, 6.2],
    [cx - 56.0, 395.8, 6.8],
    [cx - 51.2, 395.2, 6.4],
    [cx - 47.2, 394.2, 5.8],
    [cx - 43.2, 393.8, 6.5],
    [cx - 59.0, 390.2, 5.6]
  ];
  for (let ct = 0; ct < cajuputSpots.length; ct++) {
    const [tx, tz, th] = cajuputSpots[ct];
    const ty = Math.max(0.8, ctx.getHeight(tx, tz));
    crW16Bark.push(new THREE.CylinderGeometry(0.09, 0.15, th, 5).translate(tx, ty + th * 0.5 - 0.2, tz));
    crW16Leaf.push(
      ...makeBotanicalClusterGeo(1.45, 2.6, ct % 2 === 0 ? 0x388532 : 0x4a9a3c, tx, ty + th + 0.4, tz),
      ...makeBotanicalClusterGeo(1.10, 1.9, 0x4ca33e, tx, ty + th + 1.5, tz)
    );
  }

  // ==========================================================================
  // WAVE 22 REAL-PHOTO QC & DETAIL UPGRADES — Ultra-Lean, castShadow=false
  // Chợ Nổi Cái Răng floating hủ tiếu noodle-soup breakfast boat with simmering
  // charcoal broth pot & plastic stools + Rừng Tràm Trà Sư wooden bird-watching
  // signboards & eco-dock mooring posts.
  // ==========================================================================
  const crW22Atlas: THREE.BufferGeometry[] = [];
  const crW22Iron: THREE.BufferGeometry[] = [];
  const crW22Bark: THREE.BufferGeometry[] = [];
  const crW22Glow: THREE.BufferGeometry[] = [];

  // [W22-CR-01] Floating Hủ Tiếu Noodle-Soup Breakfast Boat (Ghe Hủ Tiếu) off Cái Răng wharf stairs
  const w22HtX = cx + 2.5;
  const w22HtZ = 354.5;
  const w22HtYaw = 0.26;
  const placeHt = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    g.rotateY(w22HtYaw);
    g.translate(w22HtX, 0, w22HtZ);
    return g;
  };
  // Planked wooden hull, painted prow, stern counter & flat dining floorboards
  crW22Atlas.push(
    placeHt(makeReliefBox(1.95, 0.54, 5.2, 'gheBauPlankedHull', 0, 0.22, 0)),
    placeHt(makeReliefBox(1.45, 0.52, 1.10, 'gheBauPaintedProw', 0, 0.28, 2.95)),
    placeHt(makeReliefBox(1.40, 0.50, 0.95, 'gheBauPlankedHull', 0, 0.27, -2.90)),
    placeHt(makeReliefBox(1.72, 0.08, 4.90, 'wharfWeatheredPlank', 0, 0.49, 0)),
    // Simmering charcoal brazier stove (bếp than) + tall stainless broth cauldron (nồi nước lèo)
    placeHt(makeReliefCyl(0.22, 0.26, 0.38, 7, 'benThanhTerracottaRoof', -0.36, 0.72, 1.05)),
    placeHt(makeReliefCyl(0.24, 0.23, 0.44, 8, 'benThanhRollShutter', -0.36, 1.13, 1.05)),
    // Glass-front noodle & topping cabinet (tủ hủ tiếu) + condiment jars
    placeHt(makeReliefBox(0.72, 0.62, 0.95, 'wharfWeatheredPlank', 0.34, 0.84, 1.05)),
    placeHt(makeReliefBox(0.64, 0.56, 0.85, 'benThanhCreamStucco', 0.34, 1.43, 1.05)),
    placeHt(makeReliefCyl(0.055, 0.055, 0.14, 5, 'benThanhTerracottaRoof', 0.22, 1.22, 0.48)),
    placeHt(makeReliefCyl(0.055, 0.055, 0.14, 5, 'benThanhGreenShutter', 0.36, 1.22, 0.48)),
    placeHt(makeReliefCyl(0.055, 0.055, 0.14, 5, 'benThanhCreamStucco', 0.50, 1.22, 0.48)),
    // Striped tarpaulin breakfast canopy + short bow Cây Bẹo pole with hanging Hủ Tiếu signboard
    placeHt(makeReliefBox(0.95, 0.08, 3.80, 'corrugatedTinRust', -0.475, 2.08, -0.25)),
    placeHt(makeReliefBox(0.95, 0.08, 3.80, 'corrugatedTinBlue', 0.475, 2.08, -0.25)),
    placeHt(makeReliefCyl(0.025, 0.032, 2.20, 5, 'wovenBambooBasket', 0.0, 1.55, 2.35)),
    placeHt(makeReliefBox(0.72, 0.36, 0.06, 'benThanhTerracottaRoof', 0.0, 2.35, 2.35))
  );
  // 4 grounded bamboo canopy corner poles
  for (const ox of [-0.82, 0.82]) {
    for (const oz of [-2.0, 1.5]) {
      crW22Atlas.push(placeHt(makeReliefCyl(0.03, 0.035, 1.58, 5, 'wovenBambooBasket', ox, 1.32, oz)));
    }
  }
  // 2 low breakfast tables, 4 ceramic hủ tiếu soup bowls & 4 red/blue plastic stools (ghế nhựa)
  for (const [ti, tz] of [[-0.45], [-1.55]].map((v, i) => [i, v[0]] as const)) {
    crW22Atlas.push(
      placeHt(makeReliefBox(0.68, 0.36, 0.54, 'wharfWeatheredPlank', 0.0, 0.71, tz)),
      placeHt(makeReliefCyl(0.11, 0.07, 0.10, 6, 'benThanhCreamStucco', -0.16, 0.94, tz)),
      placeHt(makeReliefCyl(0.11, 0.07, 0.10, 6, 'benThanhCreamStucco', 0.16, 0.94, tz)),
      placeHt(makeReliefBox(0.28, 0.32, 0.28, ti % 2 === 0 ? 'corrugatedTinRust' : 'corrugatedTinBlue', -0.54, 0.69, tz)),
      placeHt(makeReliefBox(0.28, 0.32, 0.28, ti % 2 === 0 ? 'corrugatedTinBlue' : 'corrugatedTinRust', 0.54, 0.69, tz))
    );
  }
  // Side rubber fender tires + broth ladle + glowing charcoal ember vent & overhead breakfast lantern
  for (const side of [-1, 1]) {
    const fTire = new THREE.TorusGeometry(0.20, 0.06, 4, 6);
    fTire.rotateY(Math.PI * 0.5);
    fTire.translate(side * 1.0, 0.38, 0.1);
    crW22Iron.push(placeHt(fTire));
  }
  crW22Iron.push(placeHt(new THREE.BoxGeometry(0.04, 0.42, 0.04).rotateZ(0.35).translate(-0.22, 1.38, 1.05)));
  crW22Glow.push(
    placeHt(new THREE.BoxGeometry(0.16, 0.10, 0.12).translate(-0.36, 0.64, 0.83)),
    placeHt(new THREE.BoxGeometry(0.15, 0.18, 0.15).translate(0.0, 1.94, 0.45))
  );

  // [W22-TS-01] Rừng Tràm Trà Sư Wooden Bird-Watching Signboards (Bảng Thông Tin Chim Nước)
  const birdSignSpots: Array<[number, number, number]> = [
    [cx - 50.8, 389.6, -0.25],
    [cx - 58.0, 387.8, 0.35]
  ];
  for (const [sx, sz, syaw] of birdSignSpots) {
    const sy = Math.max(0.85, ctx.getHeight(sx, sz));
    const placeSign = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
      g.rotateY(syaw);
      g.translate(sx, sy, sz);
      return g;
    };
    crW22Bark.push(
      placeSign(new THREE.CylinderGeometry(0.065, 0.08, 2.45, 5).translate(-0.74, 0.90, 0)),
      placeSign(new THREE.CylinderGeometry(0.065, 0.08, 2.45, 5).translate(0.74, 0.90, 0))
    );
    crW22Atlas.push(
      placeSign(makeReliefBox(1.65, 0.92, 0.10, 'wharfWeatheredPlank', 0, 1.48, 0)),
      placeSign(makeReliefBox(1.48, 0.64, 0.12, 'benThanhCreamStucco', 0, 1.42, 0)),
      placeSign(makeReliefBox(1.48, 0.18, 0.13, 'benThanhGreenShutter', 0, 1.84, 0)),
      // Pitched bamboo rain-hood gable eaves
      placeSign(makeReliefBox(1.88, 0.08, 0.46, 'wovenBambooBasket', 0, 2.18, -0.18, 0, -0.38, 0)),
      placeSign(makeReliefBox(1.88, 0.08, 0.46, 'wovenBambooBasket', 0, 2.18, 0.18, 0, 0.38, 0)),
      // Timber knee-braces
      placeSign(makeReliefBox(0.08, 0.48, 0.08, 'wharfWeatheredPlank', -0.58, 0.86, 0, 0, 0, -0.55)),
      placeSign(makeReliefBox(0.08, 0.48, 0.08, 'wharfWeatheredPlank', 0.58, 0.86, 0, 0, 0, 0.55))
    );
  }

  // [W22-TS-02] Trà Sư Wooden Eco-Dock (Bến Xuồng Sinh Thái) & 6 Cajuput Mooring Posts (Cọc Neo Xuồng)
  const ecoDockX = cx - 49.4;
  const ecoDockZ = 383.2;
  crW22Atlas.push(makeReliefBox(3.6, 0.16, 1.8, 'wharfWeatheredPlank', ecoDockX, 0.62, ecoDockZ));
  for (const ox of [-1.55, 0, 1.55]) {
    for (const oz of [-0.72, 0.72]) {
      crW22Bark.push(new THREE.CylinderGeometry(0.07, 0.09, 1.35, 5).translate(ecoDockX + ox, 0.05, ecoDockZ + oz));
    }
  }
  for (const ox of [-1.2, 1.2]) {
    crW22Iron.push(new THREE.BoxGeometry(0.22, 0.08, 0.08).translate(ecoDockX + ox, 0.74, ecoDockZ - 0.78));
  }
  const mooringPosts: Array<[number, number]> = [
    [cx - 48.4, 382.2], [cx - 48.4, 384.2], [cx - 50.6, 382.2],
    [cx - 52.0, 380.6], [cx - 55.2, 380.6], [cx - 57.6, 382.6]
  ];
  for (const [mx, mz] of mooringPosts) {
    crW22Bark.push(new THREE.CylinderGeometry(0.085, 0.115, 1.80, 6).translate(mx, 0.35, mz));
    crW22Atlas.push(
      makeReliefCyl(0.11, 0.11, 0.22, 6, 'wovenBambooBasket', mx, 0.92, mz),
      makeReliefBox(0.20, 0.07, 0.20, 'wharfWeatheredPlank', mx, 1.27, mz)
    );
  }

  // ==========================================================================
  // WAVE 28 REAL-PHOTO QC & DETAIL UPGRADES — Ultra-Lean, castShadow=false
  // Cái Răng floating iced-coffee boat (ghe cà phê đá) with thermos flasks,
  // aluminum phin drip filters & ice cooler + timber wharf produce hanging
  // spring-dial scale station (trạm cân móc treo nông sản).
  // ==========================================================================
  const crW28Atlas: THREE.BufferGeometry[] = [];
  const crW28Iron: THREE.BufferGeometry[] = [];
  const crW28Glow: THREE.BufferGeometry[] = [];

  // [W28-CR-01] Floating Coffee Boat (Ghe Cà Phê Đá) moored alongside western Cái Răng wharf
  const w28CfX = cx - 6.6;
  const w28CfZ = 351.6;
  const w28CfYaw = 1.45;
  const w28PlaceCf = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    g.rotateY(w28CfYaw);
    g.translate(w28CfX, 0, w28CfZ);
    return g;
  };
  crW28Atlas.push(
    // Planked wooden sampan hull, upturned painted prow, stern counter & flat floorboards
    w28PlaceCf(makeReliefBox(1.55, 0.44, 4.60, 'gheBauPlankedHull', 0, 0.18, 0)),
    w28PlaceCf(makeReliefBox(1.15, 0.42, 0.88, 'gheBauPaintedProw', 0, 0.24, 2.65)),
    w28PlaceCf(makeReliefBox(1.10, 0.40, 0.80, 'gheBauPlankedHull', 0, 0.22, -2.60)),
    w28PlaceCf(makeReliefBox(1.38, 0.06, 4.20, 'wharfWeatheredPlank', 0, 0.43, 0)),
    // Blue insulated ice cooler box (thùng đá) & wooden coffee-brewing counter
    w28PlaceCf(makeReliefBox(0.62, 0.52, 0.54, 'corrugatedTinBlue', -0.28, 0.72, 0.95)),
    w28PlaceCf(makeReliefBox(0.68, 0.56, 0.92, 'wharfWeatheredPlank', 0.22, 0.74, 0.65)),
    // 2 tall vintage thermos flasks (bình thủy nước sôi) seated flush on counter top y = 1.02
    w28PlaceCf(makeReliefCyl(0.08, 0.085, 0.34, 6, 'corrugatedTinRust', 0.12, 1.19, 0.90)),
    w28PlaceCf(makeReliefCyl(0.08, 0.085, 0.34, 6, 'benThanhRollShutter', 0.34, 1.19, 0.90)),
    // Sweetened condensed-milk tin (sữa đặc)
    w28PlaceCf(makeReliefCyl(0.045, 0.045, 0.10, 5, 'benThanhCreamStucco', 0.38, 1.07, 0.38)),
    // Scalloped sun-umbrella (dù che nắng) anchored in deck floorboards + customer plastic stool + bow mooring post
    w28PlaceCf(makeReliefCyl(0.03, 0.035, 1.72, 5, 'wharfWeatheredPlank', -0.34, 1.32, 0.05)),
    w28PlaceCf(makeReliefCyl(0.08, 1.05, 0.34, 6, 'corrugatedTinRust', -0.34, 2.22, 0.05)),
    w28PlaceCf(makeReliefBox(0.28, 0.32, 0.28, 'corrugatedTinBlue', 0.0, 0.62, -0.85)),
    w28PlaceCf(makeReliefCyl(0.04, 0.045, 0.54, 5, 'wharfWeatheredPlank', 0.0, 0.72, 2.15))
  );
  // 3 aluminum Vietnamese phin drip-coffee filters on glasses along serving counter
  for (const w28Ph of [0.48, 0.34, 0.20]) {
    crW28Atlas.push(w28PlaceCf(makeReliefCyl(0.045, 0.04, 0.14, 5, 'benThanhRollShutter', 0.12, 1.09, w28Ph)));
  }
  const w28Tire = new THREE.TorusGeometry(0.18, 0.055, 4, 6);
  w28Tire.rotateY(Math.PI * 0.5);
  w28Tire.translate(-0.80, 0.34, 0.20);
  crW28Iron.push(w28PlaceCf(w28Tire));
  crW28Glow.push(w28PlaceCf(new THREE.BoxGeometry(0.13, 0.15, 0.13).translate(-0.34, 2.02, 0.05)));

  // [W28-CR-02] Wharf Produce Hanging Scale Station (Trạm Cân Móc Treo Nông Sản) on main timber wharf deck
  const w28ScX = cx - 2.4;
  const w28ScZ = 346.4;
  const w28DeckTop = dockY + 0.16;
  crW28Atlas.push(
    // Grounded timber gantry uprights, top crossbeam & diagonal knee-braces
    makeReliefBox(0.12, 2.10, 0.12, 'wharfWeatheredPlank', w28ScX - 0.68, w28DeckTop + 1.05, w28ScZ),
    makeReliefBox(0.12, 2.10, 0.12, 'wharfWeatheredPlank', w28ScX + 0.68, w28DeckTop + 1.05, w28ScZ),
    makeReliefBox(1.64, 0.14, 0.16, 'wharfWeatheredPlank', w28ScX, w28DeckTop + 2.12, w28ScZ),
    makeReliefBox(0.08, 0.52, 0.08, 'wharfWeatheredPlank', w28ScX - 0.48, w28DeckTop + 1.88, w28ScZ, 0, 0, -0.78),
    makeReliefBox(0.08, 0.52, 0.08, 'wharfWeatheredPlank', w28ScX + 0.48, w28DeckTop + 1.88, w28ScZ, 0, 0, 0.78),
    // Double-faced analog spring-dial scale body (cân đồng hồ treo)
    makeReliefCyl(0.19, 0.19, 0.09, 8, 'benThanhCreamStucco', w28ScX, w28DeckTop + 1.66, w28ScZ, 0, Math.PI * 0.5, 0),
    // Suspended woven Cần Xé produce basket heaped with striped watermelons
    makeReliefCyl(0.40, 0.32, 0.46, 6, 'wovenBambooBasket', w28ScX, w28DeckTop + 0.72, w28ScZ),
    makeReliefCyl(0.36, 0.38, 0.16, 6, 'watermelonStripedSkin', w28ScX, w28DeckTop + 0.99, w28ScZ),
    // Merchant tally stool & stacked pair of weighed produce crates flush on wharf deck
    makeReliefBox(0.36, 0.40, 0.36, 'wharfWeatheredPlank', w28ScX + 1.05, w28DeckTop + 0.20, w28ScZ),
    makeReliefBox(0.78, 0.44, 0.64, 'wharfWeatheredPlank', w28ScX - 1.12, w28DeckTop + 0.22, w28ScZ),
    makeReliefBox(0.72, 0.40, 0.60, 'wovenBambooBasket', w28ScX - 1.12, w28DeckTop + 0.64, w28ScZ)
  );
  // Iron suspension hook, scale rim pointer & lower basket-sling chains
  crW28Iron.push(
    new THREE.BoxGeometry(0.04, 0.30, 0.04).translate(w28ScX, w28DeckTop + 1.94, w28ScZ),
    new THREE.BoxGeometry(0.04, 0.50, 0.04).translate(w28ScX, w28DeckTop + 1.24, w28ScZ),
    new THREE.BoxGeometry(0.03, 0.16, 0.12).translate(w28ScX, w28DeckTop + 1.68, w28ScZ)
  );

  // Merge all static Cái Răng batches
  const foliageMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    : ctx.materials.stone;
  const glowMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#fff2be',
        emissive: '#ffaa33',
        emissiveIntensity: 2.5,
        roughness: 0.25
      })
    : ctx.materials.gold;

  const crAtlasMesh = createMergedMesh('CaiRangAtlasMesh', atlasParts, pack.benThanhCaiRangMasterAtlasMat, true, true);
  if (crAtlasMesh) group.add(crAtlasMesh);
  const crIronMesh = createMergedMesh('CaiRangIronMesh', darkIronParts, ctx.materials.granite, true, true);
  if (crIronMesh) group.add(crIronMesh);
  const crBarkMesh = createMergedMesh('CaiRangBarkMesh', barkParts, ctx.materials.bark, true, true);
  if (crBarkMesh) group.add(crBarkMesh);
  const crLeafMesh = createMergedMesh('CaiRangLeafMesh', leafParts, foliageMat, true, false);
  if (crLeafMesh) group.add(crLeafMesh);
  const crGlowMesh = createMergedMesh('CaiRangGlowMesh', warmGlowParts, glowMat, false, false);
  if (crGlowMesh) group.add(crGlowMesh);

  // Wave 2 merged meshes (castShadow = false, zero new materials!)
  const crW2AtlasM = createMergedMesh('CaiRangWave2Atlas', crW2Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW2AtlasM) group.add(crW2AtlasM);
  const crW2IronM = createMergedMesh('CaiRangWave2Iron', crW2Iron, ctx.materials.granite, false, true);
  if (crW2IronM) group.add(crW2IronM);
  const crW2BarkM = createMergedMesh('CaiRangWave2Bark', crW2Bark, ctx.materials.bark, false, true);
  if (crW2BarkM) group.add(crW2BarkM);
  const crW2LeafM = createMergedMesh('CaiRangWave2Leaf', crW2Leaf, foliageMat, false, false);
  if (crW2LeafM) group.add(crW2LeafM);
  const crW2GlowM = createMergedMesh('CaiRangWave2Glow', crW2Glow, glowMat, false, false);
  if (crW2GlowM) group.add(crW2GlowM);

  // Wave 3 merged meshes (castShadow = false, zero new materials!)
  const crW3AtlasM = createMergedMesh('CaiRangWave3Atlas', crW3Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW3AtlasM) group.add(crW3AtlasM);
  const crW3IronM = createMergedMesh('CaiRangWave3Iron', crW3Iron, ctx.materials.granite, false, true);
  if (crW3IronM) group.add(crW3IronM);
  const crW3BarkM = createMergedMesh('CaiRangWave3Bark', crW3Bark, ctx.materials.bark, false, true);
  if (crW3BarkM) group.add(crW3BarkM);
  const crW3LeafM = createMergedMesh('CaiRangWave3Leaf', crW3Leaf, foliageMat, false, false);
  if (crW3LeafM) group.add(crW3LeafM);
  const crW3GlowM = createMergedMesh('CaiRangWave3Glow', crW3Glow, glowMat, false, false);
  if (crW3GlowM) group.add(crW3GlowM);

  // Wave 4 merged meshes (castShadow = false, zero new materials!)
  const crW4AtlasM = createMergedMesh('CaiRangWave4Atlas', crW4Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW4AtlasM) group.add(crW4AtlasM);
  const crW4IronM = createMergedMesh('CaiRangWave4Iron', crW4Iron, ctx.materials.granite, false, true);
  if (crW4IronM) group.add(crW4IronM);
  const crW4BarkM = createMergedMesh('CaiRangWave4Bark', crW4Bark, ctx.materials.bark, false, true);
  if (crW4BarkM) group.add(crW4BarkM);
  const crW4LeafM = createMergedMesh('CaiRangWave4Leaf', crW4Leaf, foliageMat, false, false);
  if (crW4LeafM) group.add(crW4LeafM);
  const crW4GlowM = createMergedMesh('CaiRangWave4Glow', crW4Glow, glowMat, false, false);
  if (crW4GlowM) group.add(crW4GlowM);

  // Wave 5 merged meshes (castShadow = false, zero new materials!)
  const crW5AtlasM = createMergedMesh('CaiRangWave5Atlas', crW5Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW5AtlasM) group.add(crW5AtlasM);
  const crW5IronM = createMergedMesh('CaiRangWave5Iron', crW5Iron, ctx.materials.granite, false, true);
  if (crW5IronM) group.add(crW5IronM);
  const crW5BarkM = createMergedMesh('CaiRangWave5Bark', crW5Bark, ctx.materials.bark, false, true);
  if (crW5BarkM) group.add(crW5BarkM);
  const crW5LeafM = createMergedMesh('CaiRangWave5Leaf', crW5Leaf, foliageMat, false, false);
  if (crW5LeafM) group.add(crW5LeafM);
  const crW5GlowM = createMergedMesh('CaiRangWave5Glow', crW5Glow, glowMat, false, false);
  if (crW5GlowM) group.add(crW5GlowM);

  // Wave 16 merged meshes (castShadow = false, zero new materials!)
  const crW16AtlasM = createMergedMesh('CaiRangWave16Atlas', crW16Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW16AtlasM) group.add(crW16AtlasM);
  const crW16IronM = createMergedMesh('CaiRangWave16Iron', crW16Iron, ctx.materials.granite, false, true);
  if (crW16IronM) group.add(crW16IronM);
  const crW16BarkM = createMergedMesh('CaiRangWave16Bark', crW16Bark, ctx.materials.bark, false, true);
  if (crW16BarkM) group.add(crW16BarkM);
  const crW16LeafM = createMergedMesh('CaiRangWave16Leaf', crW16Leaf, foliageMat, false, false);
  if (crW16LeafM) group.add(crW16LeafM);
  const crW16GlowM = createMergedMesh('CaiRangWave16Glow', crW16Glow, glowMat, false, false);
  if (crW16GlowM) group.add(crW16GlowM);

  // Wave 22 merged meshes (castShadow = false, zero new materials!)
  const crW22AtlasM = createMergedMesh('CaiRangWave22Atlas', crW22Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW22AtlasM) group.add(crW22AtlasM);
  const crW22IronM = createMergedMesh('CaiRangWave22Iron', crW22Iron, ctx.materials.granite, false, true);
  if (crW22IronM) group.add(crW22IronM);
  const crW22BarkM = createMergedMesh('CaiRangWave22Bark', crW22Bark, ctx.materials.bark, false, true);
  if (crW22BarkM) group.add(crW22BarkM);
  const crW22GlowM = createMergedMesh('CaiRangWave22Glow', crW22Glow, glowMat, false, false);
  if (crW22GlowM) group.add(crW22GlowM);

  // Wave 28 merged meshes (castShadow = false, zero new materials!)
  const crW28AtlasM = createMergedMesh('CaiRangWave28Atlas', crW28Atlas, pack.benThanhCaiRangMasterAtlasMat, false, true);
  if (crW28AtlasM) group.add(crW28AtlasM);
  const crW28IronM = createMergedMesh('CaiRangWave28Iron', crW28Iron, ctx.materials.granite, false, true);
  if (crW28IronM) group.add(crW28IronM);
  const crW28GlowM = createMergedMesh('CaiRangWave28Glow', crW28Glow, glowMat, false, false);
  if (crW28GlowM) group.add(crW28GlowM);

  tagMotifIds(group, ['HV-C06', 'HV-I04', 'HV-NEW-MN-01', 'HV-NEW-MN-11']);
  ctx.scene.add(group);
  return southernBoats;
}
