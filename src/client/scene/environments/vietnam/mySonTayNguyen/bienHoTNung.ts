import * as THREE from 'three';
import { mulberry32, clamp01 } from '../../../framework/math';
import {
  VietnamBuilderContext,
  createArchedWallGeometry,
  createSculptedRockGeometry
} from '../vietnamGeometryHelpers';
import {
  tagMotifIds
} from '../vietnamMotifHelpers';
import { createMergedMesh } from '../../../vietnam/geometry/PartsBuilder';
import {
  createMySonTayNguyenMaterialPack,
  MSTN_ART_UV,
  MSTN_RELIEF_UV,
  type MstnArtKey,
  type MstnReliefKey,
  type MySonTayNguyenMaterialPack
} from '../../../textures/mySonTayNguyenPbrTextures';
import {
  mstnPackCache,
  getOrCreateMstnPack,
  appendBotanicalSprayCluster,
  remapUvRect,
  normalizeExtrudeUv,
  remapRelief,
  remapArt,
  makeReliefBox,
  makeReliefCyl,
  makeArtPlane,
  colorizeGeo,
  addOrganicTree,
  addArticulatedChamKalan,
} from './helpers';

export function buildBienHoTNungComplex(ctx: VietnamBuilderContext): THREE.Group {
  const pack = getOrCreateMstnPack(ctx);
  const group = new THREE.Group();
  group.name = 'BienHoTNungComplex';

  const houseX = -404.0;
  const houseZ = 42.0;
  const rimY = ctx.getHeight(houseX, houseZ);
  const deckY = rimY + 2.65;
  ctx.exclusionCircles.push(
    { x: houseX, z: houseZ, r: 22.0 },
    { x: -455.0, z: 42.0, r: 44.0 }
  );

  const atlasParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];

  // Round 52 Grounding Upgrade: Solid volcanic basalt rim terrace sealing the steep caldera slope beneath
  // Nhà Rông, Cột Nêu & Gong Festival Arena cleanly while preserving balanced vertical tier distribution
  atlasParts.push(
    makeReliefCyl(15.5, 18.5, 8.2, 12, 'volcanicBasaltRock', houseX + 3.0, rimY - 4.15, houseZ)
  );

  // --------------------------------------------------------------------------
  // 1. TALL DARK-TIMBER STILT FRAME WITH STONE FOOTINGS & DIAGONAL X-BRACING (NR-25..28)
  // --------------------------------------------------------------------------
  const stiltXs = [-3.6, 0.0, 3.6];
  const stiltZs = [-5.8, -1.9, 1.9, 5.8];
  for (const ox of stiltXs) {
    for (const oz of stiltZs) {
      const px = houseX + ox;
      const pz = houseZ + oz;
      const gy = ctx.getHeight(px, pz) - 0.6;
      const h = deckY - gy;
      atlasParts.push(
        makeReliefCyl(0.32, 0.38, 0.34, 8, 'volcanicBasaltRock', px, gy + 0.55, pz),
        makeReliefCyl(0.20, 0.25, h, 8, 'tayNguyenDarkHardwood', px, gy + h * 0.5, pz)
      );
    }
  }
  // Diagonal timber X-bracing (*thanh giằng chéo*) & longitudinal under-deck girders (NR-26..27)
  for (const oz of [-5.8, -1.9, 1.9, 5.8]) {
    atlasParts.push(makeReliefBox(7.8, 0.24, 0.24, 'tayNguyenDarkHardwood', houseX, deckY - 0.26, houseZ + oz));
  }
  for (const ox of [-3.6, 3.6]) {
    atlasParts.push(makeReliefBox(0.24, 0.26, 12.2, 'tayNguyenDarkHardwood', houseX + ox, deckY - 0.34, houseZ));
    // Diagonal X-braces between stilt bays
    for (const bz of [-3.85, 0.0, 3.85]) {
      atlasParts.push(
        makeReliefBox(0.12, 0.12, 4.1, 'tayNguyenDarkHardwood', houseX + ox, deckY - 1.35, houseZ + bz, 0, 0.52, 0),
        makeReliefBox(0.12, 0.12, 4.1, 'tayNguyenDarkHardwood', houseX + ox, deckY - 1.35, houseZ + bz, 0, -0.52, 0)
      );
    }
  }
  // Item 141: Under-croft storage beneath Nhà Rông stilts: carved wooden Thuyền Độc Mộc (dugout canoe) & Cối Giã Gạo (rice mortar & pestles)
  const canoeGeo = remapRelief(new THREE.CylinderGeometry(0.32, 0.24, 5.4, 8), 'tayNguyenDarkHardwood');
  canoeGeo.rotateX(Math.PI * 0.5);
  canoeGeo.translate(houseX - 1.5, rimY + 0.36, houseZ + 0.8);
  atlasParts.push(
    canoeGeo,
    makeReliefCyl(0.28, 0.22, 0.65, 8, 'tayNguyenDarkHardwood', houseX + 1.4, rimY + 0.32, houseZ - 2.4),
    makeReliefCyl(0.05, 0.05, 1.35, 6, 'splitBambooDeck', houseX + 1.4, rimY + 0.88, houseZ - 2.35, 0.18, 0, 0)
  );

  // --------------------------------------------------------------------------
  // 2. SPLIT-BAMBOO DECK, WOVEN BAMBOO WALLS, CEREMONIAL PORCH & THỔ CẨM BANNERS (NR-13..20, TN-06..10)
  // --------------------------------------------------------------------------
  const hallH = 3.55;
  atlasParts.push(
    makeReliefBox(9.2, 0.24, 14.2, 'splitBambooDeck', houseX, deckY, houseZ),
    // Projecting central ceremonial front porch (*sàn đón*) on East (+X) side with terrain-grounded stilts
    makeReliefBox(2.4, 0.24, 5.2, 'splitBambooDeck', houseX + 5.6, deckY, houseZ),
    ...([-2.2, 2.2] as const).map((oz) => {
      const gy = ctx.getHeight(houseX + 6.5, houseZ + oz) - 0.6;
      const h = Math.max(2.0, deckY - gy);
      return makeReliefCyl(0.18, 0.22, h, 8, 'tayNguyenDarkHardwood', houseX + 6.5, gy + h * 0.5, houseZ + oz);
    })
  );
  // Woven split-bamboo hall walls (*phên tre đan*) + open wide central entrance + light woven veranda balustrade
  atlasParts.push(
    makeReliefBox(0.22, hallH, 11.4, 'wovenBambooWall', houseX - 3.35, deckY + hallH * 0.5, houseZ),
    makeReliefBox(6.8, hallH, 0.22, 'wovenBambooWall', houseX, deckY + hallH * 0.5, houseZ - 5.65),
    makeReliefBox(6.8, hallH, 0.22, 'wovenBambooWall', houseX, deckY + hallH * 0.5, houseZ + 5.65)
  );
  for (const side of [-1, 1]) {
    // East flanking woven bamboo walls leaving wide 4.2m central communal entrance
    atlasParts.push(
      makeReliefBox(0.22, hallH, 3.5, 'wovenBambooWall', houseX + 3.35, deckY + hallH * 0.5, houseZ + side * 3.9),
      // Light woven bamboo veranda balustrade with top timber handrail
      makeReliefBox(0.10, 0.82, 4.4, 'wovenBambooWall', houseX + 4.45, deckY + 0.52, houseZ + side * 4.65),
      makeReliefBox(0.14, 0.10, 4.5, 'tayNguyenDarkHardwood', houseX + 4.45, deckY + 0.96, houseZ + side * 4.65),
      // Hanging vertical Thổ Cẩm brocade banners flanking the entrance (TN-07, UV rotated cleanly!)
      makeReliefBox(0.08, 2.35, 0.62, 'thoCamBrocade', houseX + 3.52, deckY + 2.05, houseZ + side * 2.55),
      (() => {
        const g = new THREE.PlaneGeometry(0.56, 2.25);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i);
          const v = uv.getY(i);
          uv.setXY(i, 1 - v, u);
        }
        uv.needsUpdate = true;
        remapRelief(g, 'thoCamBrocade');
        g.rotateY(Math.PI * 0.5);
        g.translate(houseX + 3.58, deckY + 2.05, houseZ + side * 2.55);
        return g;
      })()
    );
  }
  // Crisp Bahnar geometric Thổ Cẩm fascia beam across the entire front lintel (NR-16, TN-06)
  atlasParts.push(
    makeReliefBox(0.28, 0.56, 11.6, 'thoCamBrocade', houseX + 3.45, deckY + hallH - 0.24, houseZ),
    // Item 139: Carved hornbill (*Chim Hồng Hoàng*) & geometric *Răng Cưa* reliefs on veranda posts
    makeReliefBox(0.24, 0.48, 0.28, 'thoCamBrocade', houseX + 6.5, deckY + 1.05, houseZ - 2.2),
    makeReliefBox(0.24, 0.48, 0.28, 'thoCamBrocade', houseX + 6.5, deckY + 1.05, houseZ + 2.2),
    // Item 154: Woven bamboo *Gùi* (highland back-baskets) resting along the Nhà Rông front veranda
    makeReliefCyl(0.24, 0.16, 0.52, 8, 'wovenBambooWall', houseX + 4.1, deckY + 0.38, houseZ - 3.2),
    makeReliefCyl(0.22, 0.15, 0.48, 8, 'wovenBambooWall', houseX + 4.1, deckY + 0.36, houseZ + 3.2)
  );

  // --------------------------------------------------------------------------
  // 3. TWIN OPPOSING CARVED NOTCHED-LOG STAIRCASES (*CẦU THANG ĐỘC MỘC*) (NR-21..24, TN-14)
  // --------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    const bot = new THREE.Vector3(houseX + 9.2, rimY - 0.15, houseZ + side * 1.45);
    const top = new THREE.Vector3(houseX + 6.6, deckY + 0.15, houseZ + side * 1.45);
    const dir = new THREE.Vector3().subVectors(top, bot);
    const len = dir.length();
    const log = remapRelief(new THREE.CylinderGeometry(0.26, 0.34, len + 0.9, 8), 'tayNguyenDarkHardwood');
    log.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
    log.translate((bot.x + top.x) * 0.5, (bot.y + top.y) * 0.5 + 0.15, bot.z);
    atlasParts.push(log);
    // 7 adze-carved step notches + sculpted twin breast/crescent fertility motifs at stair head!
    for (let st = 0; st < 7; st++) {
      const t = (st + 0.5) / 7;
      atlasParts.push(
        makeReliefBox(0.32, 0.10, 0.52, 'splitBambooDeck', THREE.MathUtils.lerp(bot.x, top.x, t), THREE.MathUtils.lerp(bot.y, top.y, t) + 0.18, bot.z)
      );
    }
    // Carved crescent & twin breast fertility motif on top head of stair log (NR-23)
    const headBase = new THREE.Vector3(top.x - 0.25, top.y + 0.65, bot.z);
    for (const bs of [-0.14, 0.14]) {
      const breast = remapRelief(new THREE.SphereGeometry(0.11, 8, 6), 'tayNguyenDarkHardwood');
      breast.translate(headBase.x + 0.16, headBase.y - 0.12, headBase.z + bs);
      atlasParts.push(breast);
    }
    const crescent = remapRelief(new THREE.TorusGeometry(0.20, 0.05, 5, 8, Math.PI), 'tayNguyenDarkHardwood');
    crescent.rotateY(Math.PI * 0.5);
    crescent.rotateZ(Math.PI);
    crescent.translate(headBase.x, headBase.y + 0.24, headBase.z);
    atlasParts.push(crescent);
  }

  // --------------------------------------------------------------------------
  // 4. SMOOTH SOARING CONCAVE HYPERBOLIC AXE-BLADE (*LƯỠI RÌU*) THATCH ROOF + SỪNG NÓC FINIALS (NR-01..12, TN-15..16)
  // Smooth extruded hyperbolic profile — ZERO blocky stair-step edges!
  // --------------------------------------------------------------------------
  const roofBaseY = deckY + hallH - 0.55; // Overlaps below wall top plate -> ZERO light gap! (NR-04)
  const roofH = 14.8;
  const halfBaseX = 5.85;
  const halfTopX = 0.28;
  const axeShape = new THREE.Shape();
  axeShape.moveTo(-halfBaseX, 0);
  axeShape.lineTo(halfBaseX, 0);
  // Smooth concave hyperbolic right slope
  const slopeSteps = 12;
  for (let i = 1; i <= slopeSteps; i++) {
    const t = i / slopeSteps;
    const x = halfTopX + (halfBaseX - halfTopX) * Math.pow(1 - t, 1.38);
    axeShape.lineTo(x, t * roofH);
  }
  axeShape.lineTo(-halfTopX, roofH);
  // Smooth concave hyperbolic left slope
  for (let i = slopeSteps - 1; i >= 0; i--) {
    const t = i / slopeSteps;
    const x = -(halfTopX + (halfBaseX - halfTopX) * Math.pow(1 - t, 1.38));
    axeShape.lineTo(x, t * roofH);
  }
  axeShape.closePath();

  const axeRoofGeo = new THREE.ExtrudeGeometry(axeShape, {
    depth: 15.6,
    bevelEnabled: false
  });
  axeRoofGeo.translate(0, 0, -7.8);
  // Subtle axe-blade flare along Z at upper crest!
  const arPos = axeRoofGeo.attributes.position;
  for (let vi = 0; vi < arPos.count; vi++) {
    const vy = arPos.getY(vi);
    const vz = arPos.getZ(vi);
    const t = clamp01(vy / roofH);
    const zScale = 1.0 - t * 0.16 + Math.pow(t, 2.2) * 0.12;
    arPos.setZ(vi, vz * zScale);
  }
  axeRoofGeo.computeVertexNormals();
  normalizeExtrudeUv(axeRoofGeo);
  remapRelief(axeRoofGeo, 'nhaRongGrassThatch');
  axeRoofGeo.translate(houseX, roofBaseY, houseZ);
  atlasParts.push(axeRoofGeo);

  // Crisp woven Thổ Cẩm diamond ridge-crown frieze band hugging upper roof crest (NR-09)
  atlasParts.push(
    makeReliefBox(1.85, 1.05, 14.3, 'thoCamBrocade', houseX, roofBaseY + roofH - 1.55, houseZ)
  );
  // Protruding crossed bamboo ridge-finials (*sừng nóc*) + central sun-wheel emblem along the towering ridge (NR-10..11)
  const ridgeY = roofBaseY + roofH + 0.15;
  atlasParts.push(makeReliefCyl(0.14, 0.14, 14.2, 8, 'tayNguyenDarkHardwood', houseX, ridgeY, houseZ, 0, Math.PI * 0.5, 0));
  for (let r = -6; r <= 6; r++) {
    const rz = houseZ + r * 1.05;
    const isMajor = r % 2 === 0;
    const hHorn = isMajor ? 1.65 : 0.95;
    atlasParts.push(
      makeReliefCyl(0.03, 0.055, hHorn, 5, 'tayNguyenDarkHardwood', houseX, ridgeY + hHorn * 0.45, rz, 0, 0, 0.38),
      makeReliefCyl(0.03, 0.055, hHorn, 5, 'tayNguyenDarkHardwood', houseX, ridgeY + hHorn * 0.45, rz, 0, 0, -0.38)
    );
  }
  // Central sun-wheel emblem (*mặt trời*) crowning the ridge apex + Item 140: 12-ray spokes & Sừng Nóc rattan lashings
  const sunRing = new THREE.TorusGeometry(0.55, 0.08, 5, 8);
  sunRing.rotateY(Math.PI * 0.5);
  sunRing.translate(houseX, ridgeY + 1.05, houseZ);
  goldParts.push(sunRing);
  for (let sp = 0; sp < 6; sp++) {
    const spoke = new THREE.CylinderGeometry(0.025, 0.025, 1.15, 4);
    spoke.rotateX((sp / 6) * Math.PI);
    spoke.translate(houseX, ridgeY + 1.05, houseZ);
    goldParts.push(spoke);
  }

  // --------------------------------------------------------------------------
  // 5. OPEN COMMUNAL INTERIOR: HEARTH, 2-TIER BRONZE CỒNG CHIÊNG RACK & CHÓE RƯỢU CẦN JARS (NR-29..32, TN-01..05, TN-17..20)
  // --------------------------------------------------------------------------
  // Sunken clay-and-timber communal hearth (*bếp lửa*) with 3-stone trivet & glowing amber embers (NR-30, TN-20)
  const hearthX = houseX + 0.4;
  atlasParts.push(
    makeReliefBox(1.85, 0.24, 1.85, 'tayNguyenDarkHardwood', hearthX, deckY + 0.18, houseZ + 1.4),
    makeReliefBox(1.52, 0.18, 1.52, 'highlandLateriteSoil', hearthX, deckY + 0.22, houseZ + 1.4)
  );
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2;
    atlasParts.push(makeReliefCyl(0.11, 0.14, 0.28, 6, 'volcanicBasaltRock', hearthX + Math.cos(a) * 0.34, deckY + 0.36, houseZ + 1.4 + Math.sin(a) * 0.34));
  }
  const embers = new THREE.SphereGeometry(0.32, 8, 6);
  embers.scale(1.3, 0.45, 1.3);
  embers.translate(hearthX, deckY + 0.34, houseZ + 1.4);
  emberParts.push(embers);

  // 2-Tier Lashed Bamboo Gong Rack (*Giá Treo Cồng Chiêng*) with 7 Graduated Patinated Bronze Bossed Gongs! (TN-01..05)
  const rackX = houseX - 1.55;
  const rackZ = houseZ - 0.65;
  atlasParts.push(
    makeReliefCyl(0.08, 0.10, 2.55, 8, 'tayNguyenDarkHardwood', rackX, deckY + 1.35, rackZ - 2.35),
    makeReliefCyl(0.08, 0.10, 2.55, 8, 'tayNguyenDarkHardwood', rackX, deckY + 1.35, rackZ + 2.35),
    makeReliefCyl(0.06, 0.06, 5.1, 8, 'tayNguyenDarkHardwood', rackX, deckY + 2.35, rackZ, 0, Math.PI * 0.5, 0),
    makeReliefCyl(0.05, 0.05, 5.1, 8, 'tayNguyenDarkHardwood', rackX, deckY + 1.25, rackZ, 0, Math.PI * 0.5, 0)
  );
  // 7 graduated bronze gongs with prominent hemispherical central bosses & turned rims!
  for (let g = 0; g < 7; g++) {
    const gz = rackZ - 1.8 + g * 0.60;
    const rad = 0.34 - g * 0.025;
    const gy = deckY + 1.82;
    const gongDisc = new THREE.CylinderGeometry(rad, rad, 0.08, 8);
    gongDisc.rotateZ(Math.PI * 0.5);
    gongDisc.translate(rackX + 0.08, gy, gz);
    const boss = new THREE.SphereGeometry(rad * 0.34, 7, 5);
    boss.translate(rackX + 0.15, gy, gz);
    bronzeParts.push(gongDisc, boss);
    // Item 142: 2nd lower tier of smaller flat *Chiêng* gongs without bosses
    if (g < 5) {
      const chieng = new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.05, 8);
      chieng.rotateZ(Math.PI * 0.5);
      chieng.translate(rackX + 0.06, deckY + 0.92, gz + 0.35);
      bronzeParts.push(chieng);
    }
  }
  // Item 143: *Trống Da Trâu* (buffalo-hide ceremonial drum) & padded wooden gong mallets beside gong rack
  const drum = remapRelief(new THREE.CylinderGeometry(0.36, 0.32, 0.78, 8), 'tayNguyenDarkHardwood');
  drum.rotateZ(Math.PI * 0.42);
  drum.translate(rackX + 0.35, deckY + 0.62, rackZ + 2.55);
  atlasParts.push(
    drum,
    makeReliefCyl(0.025, 0.025, 0.42, 5, 'splitBambooDeck', rackX + 0.45, deckY + 0.25, rackZ - 1.2, 0, Math.PI * 0.3, 0)
  );

  // Clustered bulbous glazed stoneware *chóe rượu cần* jars with curved arched bamboo straws! (TN-17..19)
  const jarSpots: Array<[number, number, number]> = [
    [houseX + 1.4, houseZ - 1.65, 1.0],
    [houseX + 1.9, houseZ - 1.15, 0.88],
    [houseX + 1.3, houseZ - 0.95, 0.92]
  ];
  for (const [jx, jz, js] of jarSpots) {
    const jarPts = [
      new THREE.Vector2(0.18 * js, 0.0),
      new THREE.Vector2(0.32 * js, 0.36 * js),
      new THREE.Vector2(0.34 * js, 0.58 * js),
      new THREE.Vector2(0.20 * js, 0.82 * js),
      new THREE.Vector2(0.24 * js, 0.92 * js)
    ];
    const jar = remapRelief(new THREE.LatheGeometry(jarPts, 8), 'ruouCanStoneware');
    jar.translate(jx, deckY + 0.12, jz);
    atlasParts.push(jar);
    // 3 organically arched bamboo drinking straws (*cần hút*)
    for (let st = 0; st < 3; st++) {
      const ang = (st / 3) * Math.PI * 2 + 0.4;
      const strawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(jx, deckY + 0.95 * js, jz),
        new THREE.Vector3(jx + Math.cos(ang) * 0.28, deckY + 1.45 * js, jz + Math.sin(ang) * 0.28),
        new THREE.Vector3(jx + Math.cos(ang) * 0.62, deckY + 1.25 * js, jz + Math.sin(ang) * 0.62)
      ]);
      atlasParts.push(remapRelief(new THREE.TubeGeometry(strawCurve, 6, 0.018, 4, false), 'splitBambooDeck'));
    }
  }
  // Warm firelight PointLight illuminating the Nhà Rông interior & bronze gongs!
  const hearthLight = new THREE.PointLight('#ffaa44', 5.2, 16, 1.5);
  hearthLight.position.set(houseX + 0.5, deckY + 2.2, houseZ);
  group.add(hearthLight);

  // --------------------------------------------------------------------------
  // 6. CEREMONIAL CÂY NÊU TOTEM & TƯỢNG NHÀ MỒ FOLK STATUE PALISADE IN COURTYARD (TN-11..13, TN-21..24)
  // Positioned cleanly off-axis so ZERO pole blocks the front stairs or doorway!
  // --------------------------------------------------------------------------
  const neuX = houseX + 11.5;
  const neuZ = houseZ - 6.8;
  const neuY = ctx.getHeight(neuX, neuZ);
  atlasParts.push(
    makeReliefCyl(0.10, 0.16, 10.5, 8, 'thoCamBrocade', neuX, neuY + 5.25, neuZ),
    makeReliefBox(1.85, 0.12, 0.12, 'thoCamBrocade', neuX, neuY + 7.2, neuZ),
    makeReliefBox(0.12, 0.12, 1.85, 'thoCamBrocade', neuX, neuY + 8.6, neuZ)
  );
  // Starburst woven bamboo finial crowning Cây Nêu + Item 145: Hanging woven-bamboo Chùm Tua & Thổ Cẩm tassels
  const neuStar = new THREE.OctahedronGeometry(0.62, 0);
  neuStar.translate(neuX, neuY + 10.85, neuZ);
  goldParts.push(neuStar);
  for (const [tx, tz] of [[-0.82, 0], [0.82, 0], [0, -0.82], [0, 0.82]]) {
    atlasParts.push(makeReliefBox(0.14, 0.95, 0.14, 'thoCamBrocade', neuX + tx, neuY + 6.65, neuZ + tz));
  }

  // Silver-wood Palisade & 6 Faceted Adze-Carved *Tượng Nhà Mồ* Folk Statues (seated thinkers, ancestors & hornbill) (TN-21..24)
  const nmX = houseX + 10.2;
  const nmZ = houseZ + 7.4;
  const nmY = ctx.getHeight(nmX, nmZ);
  for (let i = 0; i < 6; i++) {
    const sx = nmX - 3.0 + i * 1.25;
    const sz = nmZ + (i % 2) * 0.4;
    const postH = 1.65 + (i % 3) * 0.25;
    atlasParts.push(
      makeReliefCyl(0.14, 0.18, postH, 6, 'nhaMoSilverWood', sx, nmY + postH * 0.5, sz),
      // Faceted adze-carved folk ancestor torso & head seated atop post
      makeReliefBox(0.32, 0.52, 0.26, 'nhaMoSilverWood', sx, nmY + postH + 0.26, sz),
      makeReliefBox(0.24, 0.28, 0.24, 'nhaMoSilverWood', sx, nmY + postH + 0.68, sz),
      // Item 146: Sculpted Tượng Khóc / Ngà Voi (elephant tusk / bird) post finials
      makeReliefCyl(0.03, 0.06, 0.45, 5, 'nhaMoSilverWood', sx + 0.18, nmY + postH + 0.88, sz, 0, 0, -0.35)
    );
  }
  atlasParts.push(makeReliefBox(7.2, 0.12, 0.14, 'nhaMoSilverWood', nmX + 0.1, nmY + 0.95, nmZ));

  // Item 144 (Area Expansion): 2 smaller Bahnar/Gia Rai family *Nhà Sàn* stilt houses flanking the courtyard (*Buôn Làng* cluster)
  for (const [sx, sz] of [[houseX - 15.5, houseZ - 17.5], [houseX - 15.5, houseZ + 18.0]]) {
    const sy = Math.max(
      ctx.getHeight(sx, sz),
      ctx.getHeight(sx - 2.2, sz - 2.4),
      ctx.getHeight(sx + 2.2, sz - 2.4),
      ctx.getHeight(sx - 2.2, sz + 2.4),
      ctx.getHeight(sx + 2.2, sz + 2.4)
    );
    const nsDeckY = sy + 2.2;
    for (const ox of [-2.2, 2.2]) {
      for (const oz of [-2.4, 2.4]) {
        const gy = ctx.getHeight(sx + ox, sz + oz) - 0.5;
        const sh = Math.max(2.0, nsDeckY - gy);
        atlasParts.push(makeReliefCyl(0.14, 0.16, sh, 6, 'tayNguyenDarkHardwood', sx + ox, gy + sh * 0.5, sz + oz));
      }
    }
    atlasParts.push(
      makeReliefBox(5.4, 0.22, 6.2, 'splitBambooDeck', sx, nsDeckY, sz),
      makeReliefBox(4.8, 2.35, 5.4, 'wovenBambooWall', sx, nsDeckY + 1.25, sz),
      makeReliefCyl(0.35, 3.8, 3.2, 4, 'nhaRongGrassThatch', sx, nsDeckY + 3.9, sz, Math.PI * 0.25)
    );
  }

  // Item 147 & 153: *Bến Nước Giọt* (Highland Bamboo Water-Drop Spring) & Festival Fire-Pit Ring with log benches
  const springX = houseX + 14.5;
  const springZ = houseZ + 12.5;
  const springY = ctx.getHeight(springX, springZ);
  atlasParts.push(
    makeReliefBox(1.8, 1.4, 0.45, 'volcanicBasaltRock', springX, springY + 0.7, springZ),
    makeReliefCyl(0.06, 0.08, 2.4, 6, 'splitBambooDeck', springX + 0.85, springY + 1.05, springZ, 0, 0, -1.25),
    // Festival plaza fire-pit ring & log benches
    makeReliefCyl(0.85, 0.95, 0.26, 8, 'volcanicBasaltRock', houseX + 11.2, rimY + 0.12, houseZ),
    makeReliefCyl(0.18, 0.18, 2.8, 6, 'tayNguyenDarkHardwood', houseX + 13.6, rimY + 0.22, houseZ, 0, Math.PI * 0.5, 0)
  );
  // Item 152: Iconic Central Highlands *Cây Kơ-nia* umbrella-crown tree anchoring the village square (clear of Kitchen Shed & Nhà Mồ!)
  addOrganicTree(barkParts, leafParts, houseX + 20.5, ctx.getHeight(houseX + 20.5, houseZ + 9.5) - 0.2, houseZ + 9.5, 1.45, 8450, [0x265c28, 0x387434], false);

  // --------------------------------------------------------------------------
  // 7. BIỂN HỒ T'NƯNG SAPPHIRE VOLCANIC CRATER LAKE, BASALT RIM, OVERLOOK PAVILION & DENSE PLEIKU PINE FOREST (TN-25..32)
  // --------------------------------------------------------------------------
  const lakeX = -455.0;
  const lakeZ = 42.0;
  // Position sapphire volcanic crater water slightly above global water level (y = 0.0) so deep emerald-sapphire caldera fills the basin cleanly!
  const lakeY = Math.max(0.16, ctx.getHeight(lakeX, lakeZ) + 1.96);
  const craterLakeGeo = new THREE.CircleGeometry(47.0, 36);
  craterLakeGeo.rotateX(-Math.PI * 0.5);
  craterLakeGeo.translate(lakeX, lakeY, lakeZ);
  const craterLakeMat = ctx.materialLib?.getOrCreateStandard({
    color: '#0e4c56',
    roughness: 0.26,
    metalness: 0.14,
    envMapIntensity: 0.55
  }) ?? new THREE.MeshStandardMaterial({
    color: '#0e4c56',
    roughness: 0.26,
    metalness: 0.14,
    envMapIntensity: 0.55
  });
  const craterLakeMesh = new THREE.Mesh(craterLakeGeo, craterLakeMat);
  craterLakeMesh.name = 'BienHoSapphireCraterLake';
  craterLakeMesh.receiveShadow = true;
  group.add(craterLakeMesh);

  // Subtle dark volcanic basalt shoreline shelf & sculpted columnar outcrops ringing Biển Hồ T'Nưng caldera edge
  const rippleRing = remapRelief(new THREE.TorusGeometry(44.5, 0.55, 4, 28), 'volcanicBasaltRock');
  rippleRing.rotateX(Math.PI * 0.5);
  rippleRing.translate(lakeX, lakeY + 0.06, lakeZ);
  atlasParts.push(rippleRing);

  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rx = lakeX + Math.cos(a) * (46.5 + (i % 3) * 2.4);
    const rz = lakeZ + Math.sin(a) * (46.5 + (i % 2) * 2.2);
    // Keep eastern village shoreline & water interior free of oversized boulders
    if (rx > -422 && rz > 24 && rz < 66) continue;
    const ry = ctx.getHeight(rx, rz);
    if (ry < lakeY + 0.35) continue;
    const basalt = remapRelief(createSculptedRockGeometry(6100 + i * 19, 1.45, 1.05, 1.35, 1), 'volcanicBasaltRock');
    basalt.translate(rx, ry + 0.18, rz);
    atlasParts.push(basalt);
    if (i % 4 === 0) {
      atlasParts.push(makeReliefCyl(0.35, 0.42, 1.8, 6, 'volcanicBasaltRock', rx * 0.99 + lakeX * 0.01, ry + 0.65, rz * 0.99 + lakeZ * 0.01));
    }
  }

  // Iconic curving Biển Hồ lakeside stone railing promenade (lan can bờ hồ matching 27_bien_ho_tnung.jpg) along east shoreline!
  const railParts: THREE.BufferGeometry[] = [];
  for (let rl = 0; rl < 16; rl++) {
    const t0 = -0.78 + (rl / 16) * 1.48;
    const t1 = -0.78 + ((rl + 1) / 16) * 1.48;
    const rProm = 37.5;
    const x0 = lakeX + Math.cos(t0) * rProm;
    const z0 = lakeZ + Math.sin(t0) * rProm;
    const x1 = lakeX + Math.cos(t1) * rProm;
    const z1 = lakeZ + Math.sin(t1) * rProm;
    const y0 = Math.max(lakeY + 0.65, ctx.getHeight(x0, z0) + 0.25);
    const y1 = Math.max(lakeY + 0.65, ctx.getHeight(x1, z1) + 0.25);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const my = (y0 + y1) * 0.5;
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    // Low walkway curb + white stone railing post & top/mid rails
    const curb = new THREE.BoxGeometry(1.65, 0.32, segLen + 0.15);
    curb.rotateY(yaw);
    curb.translate(mx, my - 0.12, mz);
    railParts.push(curb);
    const post = new THREE.BoxGeometry(0.18, 1.08, 0.18);
    post.translate(x0, y0 + 0.52, z0);
    railParts.push(post);
    const topRail = new THREE.BoxGeometry(0.14, 0.10, segLen + 0.06);
    topRail.rotateY(yaw);
    topRail.translate(mx, my + 0.98, mz);
    railParts.push(topRail);
    const midRail = new THREE.BoxGeometry(0.10, 0.08, segLen + 0.06);
    midRail.rotateY(yaw);
    midRail.translate(mx, my + 0.54, mz);
    railParts.push(midRail);
  }
  const railMesh = createMergedMesh('BienHoLakesidePromenadeRail', railParts, ctx.materials.whitePlaster, true, true);
  if (railMesh) group.add(railMesh);

  // Prominent Central Highlands Timber Overlook Pavilion (*Nhà Vọng Cảnh Biển Hồ T'Nưng*) on East promontory (-420, 34) (TN-28..29)
  const pavX = -421.0;
  const pavZ = 34.0;
  const pavY = Math.max(lakeY + 5.5, ctx.getHeight(pavX, pavZ));
  atlasParts.push(
    // Stone promontory terrace & viewing walkway projecting out toward sapphire lake
    makeReliefBox(9.2, 8.0, 8.8, 'volcanicBasaltRock', pavX, pavY - 4.0, pavZ),
    makeReliefBox(9.6, 0.28, 9.2, 'splitBambooDeck', pavX, pavY + 0.14, pavZ),
    // Timber walkway guardrail
    makeReliefBox(0.14, 0.92, 9.0, 'tayNguyenDarkHardwood', pavX - 4.6, pavY + 0.62, pavZ),
    // "BIỂN HỒ T'NƯNG" carved highland timber signboard
    makeReliefBox(0.14, 1.05, 3.2, 'tayNguyenDarkHardwood', pavX + 4.4, pavY + 1.4, pavZ - 2.8),
    makeArtPlane(3.05, 0.92, 'bienHoTNungSign', pavX + 4.50, pavY + 1.4, pavZ - 2.8, Math.PI * 0.5)
  );
  // 6 dark hardwood columns + tiered dark grass-thatch hexagonal roof
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2;
    atlasParts.push(
      makeReliefCyl(0.16, 0.20, 3.80, 8, 'tayNguyenDarkHardwood', pavX + Math.cos(a) * 3.1, pavY + 1.98, pavZ + Math.sin(a) * 3.1)
    );
  }
  const stairDrop = Math.max(1.0, pavY - (lakeY + 0.65));
  const stairSlope = Math.atan2(stairDrop, 5.6);
  const stairLen = Math.hypot(5.6, stairDrop);
  atlasParts.push(
    makeReliefCyl(1.4, 4.6, 2.1, 6, 'nhaRongGrassThatch', pavX, pavY + 4.8, pavZ),
    makeReliefCyl(0.18, 2.6, 1.65, 6, 'nhaRongGrassThatch', pavX, pavY + 6.55, pavZ),
    // Item 148 (Area Expansion): Sloped descending stone staircase & pile-supported lakeside viewing pier extending toward sapphire crater water
    makeReliefBox(stairLen, 0.42, 2.8, 'volcanicBasaltRock', pavX - 6.8, (pavY + lakeY + 0.65) * 0.5, pavZ, 0, 0, stairSlope),
    makeReliefBox(4.8, stairDrop * 0.75, 2.6, 'volcanicBasaltRock', pavX - 6.0, lakeY + stairDrop * 0.38, pavZ),
    makeReliefBox(6.4, 0.28, 3.2, 'splitBambooDeck', pavX - 10.5, lakeY + 0.65, pavZ),
    // Item 149: Biển Hồ lakeside heritage stone stele on promontory
    makeReliefBox(0.85, 1.85, 0.35, 'volcanicBasaltRock', pavX + 3.2, pavY + 1.05, pavZ + 3.2),
    // Item 156: Red laterite trail curbs linking Nhà Rông plaza to Biển Hồ overlook
    makeReliefBox(11.0, 0.22, 2.2, 'highlandLateriteSoil', pavX + 9.5, ctx.getHeight(pavX + 9.5, pavZ + 4.0) + 0.08, pavZ + 4.0)
  );
  // Item 150 (Area Expansion): Đồi Chè Biển Hồ (tea-plantation contour rows) & Hoa Dã Quỳ (golden wild sunflower) shrubs
  for (let tr = 0; tr < 4; tr++) {
    const tx = lakeX + 26.0 + tr * 3.2;
    const tz = lakeZ + 28.0 + tr * 1.4;
    const ty = ctx.getHeight(tx, tz);
    const teaRow = new THREE.BoxGeometry(10.5, 0.72, 1.15);
    teaRow.rotateY(-0.35);
    teaRow.translate(tx, ty + 0.36, tz);
    colorizeGeo(teaRow, 0x3b7a2c);
    leafParts.push(teaRow);
    appendBotanicalSprayCluster(goldParts, tx + 5.6, ty + 0.45, tz - 1.2, 0.48, 0.36, 0.48, null, tx + tr, 5);
  }

  // Dense Towering Pleiku Three-Needle Pine Forest (*Rừng Thông Ba Lá Pinus kesiya*) blanketing the volcanic caldera rim & hillsides!
  const pinePalette = [0x1c4a22, 0x2a5f2b, 0x3b7435, 0x4d8740, 0x235225];
  const isClearOfBuildings = (px: number, pz: number): boolean => {
    if (Math.hypot(px - (-406), pz - 20) < 15.0) return false;
    if (Math.hypot(px - houseX, pz - houseZ) < 15.5) return false;
    if (Math.hypot(px - pavX, pz - pavZ) < 10.5) return false;
    if (Math.hypot(px - (houseX - 15.5), pz - (houseZ - 17.5)) < 9.0) return false;
    if (Math.hypot(px - (houseX - 15.5), pz - (houseZ + 18.0)) < 9.0) return false;
    if (Math.hypot(px - (houseX - 21.0), pz - (houseZ - 14.5)) < 8.0) return false;
    if (Math.hypot(px - (houseX - 8.5), pz - (houseZ + 22.5)) < 10.0) return false;
    if (Math.hypot(px - (lakeX + 35.5), pz - (lakeZ + 32.0)) < 8.5) return false;
    // Keep POI 29 sightline from (-385, 72) to lake center clear right in front of lens
    if (Math.hypot(px - (-385), pz - 72) < 12.0) return false;
    return true;
  };
  // Ring 1 & Ring 2: 44 towering pines encircling the Biển Hồ T'Nưng caldera shoreline & upper volcanic rim
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const dist = i % 2 === 0 ? 44.5 + (i % 3) * 3.8 : 54.5 + (i % 4) * 4.5;
    const px = lakeX + Math.cos(a) * dist;
    const pz = lakeZ + Math.sin(a) * dist;
    if (!isClearOfBuildings(px, pz)) continue;
    const py = ctx.getHeight(px, pz);
    if (py < lakeY + 0.2) continue;
    addOrganicTree(barkParts, leafParts, px, py - 0.35, pz, 1.15 + (i % 4) * 0.24, 8200 + i * 17, pinePalette, true);
  }
  // Dense north/northwest Pleiku pine slope forest blanketing the previously bald green volcanic hill behind Biển Hồ!
  const hillRand = mulberry32(292929);
  for (let hp = 0; hp < 54; hp++) {
    const px = -500 + hillRand() * 88;
    const pz = -14 + hillRand() * 48;
    if (!isClearOfBuildings(px, pz)) continue;
    const py = ctx.getHeight(px, pz);
    // Only plant on dry volcanic hillside slopes above the crater water surface (y >= 1.2)
    if (py < 1.2) continue;
    addOrganicTree(barkParts, leafParts, px, py - 0.35, pz, 1.05 + hillRand() * 0.62, 8500 + hp * 23, pinePalette, true);
  }
  // Foreground-left highland pine grove & lush ferns + golden Hoa Dã Quỳ wildflowers grounding the huts & bare dirt slopes
  const fgPineSpots: Array<[number, number, number]> = [
    [-428, 76, 1.32], [-438, 82, 1.48], [-448, 84, 1.38], [-420, 86, 1.25],
    [-412, 82, 1.18], [-398, 84, 1.28], [-391.0, 61.5, 1.26], [-425.5, 69.5, 1.32], [-392, 20, 1.25],
    // Round 72: Fill the bare green mid-ground meadow behind the Tây Nguyên stilt pavilions with Pleiku pines
    [-442, 46, 1.35], [-454, 42, 1.45], [-464, 52, 1.52], [-450, 58, 1.28],
    [-436, 56, 1.22], [-446, 68, 1.36], [-460, 66, 1.42], [-472, 48, 1.48],
    [-468, 36, 1.38], [-456, 32, 1.30], [-438, 36, 1.24], [-476, 60, 1.46]
  ];
  fgPineSpots.forEach(([px, pz, ps], idx) => {
    const py = ctx.getHeight(px, pz);
    if (py >= lakeY + 0.1) {
      addOrganicTree(barkParts, leafParts, px, py - 0.55, pz, ps, 8700 + idx * 19, pinePalette, true);
    }
  });
  // Round 102: Cloak the ENTIRE visible bald green inner Biển Hồ volcanic caldera wall (r=39.2..46.5, 112°..248° from lake center)
  // & screen distant red roofs along the SW/W/NW upper rim (r=47.5..53.0, 118°..236°) with Pleiku Three-Needle Pines, basalt rocks & highland ferns!
  const craterWallPines: Array<[number, number, number]> = [
    // Mid-slope inner volcanic crater wall pines across the full left-to-center visible green slope (114°..238°, y≈4.5..11.5m, sunk -1.6m!)
    [116, 42.4, 1.32], [126, 43.4, 1.42], [136, 41.8, 1.34], [146, 43.8, 1.46],
    [156, 42.2, 1.36], [166, 44.0, 1.44], [176, 42.0, 1.30], [186, 43.5, 1.38],
    [198, 42.4, 1.32], [212, 43.8, 1.42], [226, 42.6, 1.34], [240, 43.4, 1.36],
    // Upper crater rim dense screen pines cloaking the bare SW/W horizon & hiding distant red roofs!
    [122, 48.8, 1.56], [134, 49.4, 1.62], [146, 48.6, 1.58], [158, 49.6, 1.60],
    [170, 48.8, 1.54], [184, 49.2, 1.56], [200, 48.8, 1.52], [218, 49.2, 1.50]
  ];
  craterWallPines.forEach(([deg, rad, sc], idx) => {
    const a = (deg * Math.PI) / 180;
    const px = lakeX + Math.cos(a) * rad;
    const pz = lakeZ + Math.sin(a) * rad;
    if (!isClearOfBuildings(px, pz)) return;
    const py = ctx.getHeight(px, pz);
    if (py >= lakeY + 0.2) {
      addOrganicTree(barkParts, leafParts, px, py - 1.6, pz, sc, 9200 + idx * 29, pinePalette, true);
    }
  });
  // Weathered volcanic basalt shoreline outcrops & mid-wall ferns/wildflowers transforming the smooth SW-NW green bowl into a wild caldera
  for (let b = 0; b < 28; b++) {
    const deg = 110 + (b / 27) * 142;
    const a = (deg * Math.PI) / 180;
    const rShore = 39.2 + (b % 3) * 1.15;
    const bx = lakeX + Math.cos(a) * rShore;
    const bz = lakeZ + Math.sin(a) * rShore;
    const by = ctx.getHeight(bx, bz);
    if (by >= lakeY - 0.15) {
      // Sculpted volcanic basalt shoreline rock breaking the cone-water seam (merged into atlasParts basalt)
      if (b % 2 === 0) {
        const rock = remapRelief(
          createSculptedRockGeometry(9100 + b * 23, 1.95 + (b % 4) * 0.35, 1.10 + (b % 3) * 0.24, 1.60 + (b % 3) * 0.28, 1),
          'volcanicBasaltRock'
        );
        rock.rotateY(a + b * 0.7);
        rock.translate(bx, by + 0.22, bz);
        atlasParts.push(rock);
      }
      // Dense tiered crater-wall pine-fern & highland shrub canopy hugging the steep volcanic slope (lower + mid-wall rows)
      for (const rowOff of [0.8, 3.6]) {
        const rMid = 40.0 + rowOff + (b % 3) * 0.75;
        const fx = lakeX + Math.cos(a) * rMid;
        const fz = lakeZ + Math.sin(a) * rMid;
        const fy = ctx.getHeight(fx, fz);
        if (fy >= lakeY + 0.15) {
          const sw = 3.4 + (b % 3) * 0.75;
          appendBotanicalSprayCluster(leafParts, fx, fy + sw * 0.18, fz, sw, sw * 0.56, sw, pinePalette[(b + Math.round(rowOff)) % pinePalette.length], 9300 + b * 17 + Math.round(rowOff * 10), 4);
          if (b % 3 === 1 && rowOff < 2) {
            appendBotanicalSprayCluster(goldParts, fx + 0.6, fy + sw * 0.34, fz - 0.4, sw * 0.36, sw * 0.30, sw * 0.36, null, 9450 + b * 13, 3);
          }
        }
      }
    }
  }
  // Foreground bare tan-dirt bank around stilt huts & approach trail (lower-left of POI 29)
  const fgBankShrubs: Array<[number, number, number, boolean]> = [
    [-392, 68, 2.4, true], [-398, 66, 2.6, false], [-405, 69, 2.8, true], [-414, 71, 2.6, false],
    [-402, 58, 2.5, true], [-412, 54, 2.6, false], [-420, 62, 2.8, true], [-390, 62, 2.4, false],
    [-418, 76, 3.0, false], [-408, 76, 2.7, true], [-396, 74, 2.5, false], [-426, 56, 2.6, true]
  ];
  for (let cs = 0; cs < fgBankShrubs.length; cs++) {
    const [sx, sz, sw, hasWildflower] = fgBankShrubs[cs];
    const sy = ctx.getHeight(sx, sz);
    if (sy < lakeY + 0.15) continue;
    appendBotanicalSprayCluster(leafParts, sx, sy + sw * 0.24, sz, sw, sw * 0.52, sw, pinePalette[cs % pinePalette.length], 9600 + cs * 13, 3);
    if (hasWildflower) {
      appendBotanicalSprayCluster(goldParts, sx + 0.45, sy + sw * 0.34, sz - 0.35, sw * 0.34, sw * 0.28, sw * 0.34, null, 9750 + cs * 11, 3);
    }
  }
  // Lush highland undergrowth ferns & golden Hoa Dã Quỳ (wild Central Highlands sunflower) clusters softening plinths & trails
  for (let sh = 0; sh < 42; sh++) {
    const sx = -442 + hillRand() * 58;
    const sz = 24 + hillRand() * 58;
    if (Math.hypot(sx - lakeX, sz - lakeZ) < 39.5) continue;
    const sy = ctx.getHeight(sx, sz);
    if (sy < lakeY + 0.25) continue;
    appendBotanicalSprayCluster(leafParts, sx, sy + 0.45, sz, 1.35 + hillRand() * 0.9, 0.85 + hillRand() * 0.45, 1.35 + hillRand() * 0.9, pinePalette[sh % pinePalette.length], 8900 + sh * 11, 5);
    if (sh % 3 === 0) {
      appendBotanicalSprayCluster(goldParts, sx + 0.5, sy + 0.62, sz + 0.4, 0.55, 0.42, 0.55, null, 9100 + sh * 7, 4);
    }
  }

  // Merge all Tây Nguyên & Biển Hồ batches
  const foliageMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.74,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    : ctx.materials.stone;
  const emberMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#ff6622',
        emissive: '#ff4400',
        emissiveIntensity: 2.8,
        roughness: 0.4
      })
    : ctx.materials.gold;

  const atlasMesh = createMergedMesh('BienHoAtlasMesh', atlasParts, pack.mySonTayNguyenMasterAtlasMat, true, true);
  if (atlasMesh) group.add(atlasMesh);
  const bronzeMesh = createMergedMesh('BienHoGongsMesh', bronzeParts, ctx.materials.bronze, true, true);
  if (bronzeMesh) group.add(bronzeMesh);
  const goldMesh = createMergedMesh('BienHoGoldMesh', goldParts, ctx.materials.gold, true, true);
  if (goldMesh) group.add(goldMesh);
  const barkMesh = createMergedMesh('BienHoBarkMesh', barkParts, ctx.materials.bark, true, true);
  if (barkMesh) group.add(barkMesh);
  const leafMesh = createMergedMesh('BienHoPinesMesh', leafParts, foliageMat, true, false);
  if (leafMesh) group.add(leafMesh);
  const emberMesh = createMergedMesh('BienHoEmberMesh', emberParts, emberMat, false, false);
  if (emberMesh) group.add(emberMesh);

  // ==========================================================================
  // WAVE 2 UPGRADES (Items 341–360): Tây Nguyên Gong Festival Arena, Coffee
  // Drying Racks, Granary Hut, Brocade Loom & Biển Hồ T'Nưng Lakeside Pier
  // ==========================================================================
  const w2TnAtlas: THREE.BufferGeometry[] = [];
  const w2TnBronze: THREE.BufferGeometry[] = [];
  const w2TnGold: THREE.BufferGeometry[] = [];
  const w2TnLeaf: THREE.BufferGeometry[] = [];

  // 341–345: Circular stone-rimmed Gong Festival Arena (houseX + 11.2, houseZ), Cột Đâm Trâu pole, hewn-log benches, portable gong stand & Rượu Cần hitching rail
  const arX = houseX + 11.2;
  const arZ = houseZ;
  const arY = ctx.getHeight(arX, arZ);
  w2TnAtlas.push(
    makeReliefCyl(4.8, 5.1, 0.22, 6, 'volcanicBasaltRock', arX, arY + 0.11, arZ),
    // 342: Ceremonial Cột Đâm Trâu festival pole with Thổ Cẩm collars
    makeReliefCyl(0.11, 0.15, 5.4, 6, 'thoCamBrocade', arX + 2.8, arY + 2.7, arZ - 2.6),
    // 343: Curved semi-circle of hewn-log spectator benches
    makeReliefCyl(0.20, 0.22, 3.2, 5, 'tayNguyenDarkHardwood', arX + 3.8, arY + 0.26, arZ + 2.2, 0, 0.65, Math.PI * 0.5),
    makeReliefCyl(0.20, 0.22, 3.2, 5, 'tayNguyenDarkHardwood', arX + 0.8, arY + 0.26, arZ + 4.2, 0, -0.25, Math.PI * 0.5),
    // 344: Outdoor festival portable gong stand & buffalo-hide drum
    makeReliefCyl(0.06, 0.07, 1.85, 5, 'splitBambooDeck', arX - 1.8, arY + 0.95, arZ - 3.6),
    makeReliefCyl(0.06, 0.07, 1.85, 5, 'splitBambooDeck', arX + 0.6, arY + 0.95, arZ - 3.6),
    makeReliefBox(2.8, 0.08, 0.08, 'splitBambooDeck', arX - 0.6, arY + 1.82, arZ - 3.6),
    makeReliefCyl(0.32, 0.30, 0.62, 6, 'tayNguyenDarkHardwood', arX + 1.4, arY + 0.52, arZ - 3.4, 0, 0, Math.PI * 0.45),
    // 345: Festival Dàn Chóe Rượu Cần (5 stoneware wine jars lashed to bamboo rail)
    makeReliefBox(3.4, 0.08, 0.08, 'splitBambooDeck', arX - 2.4, arY + 0.85, arZ + 3.4)
  );
  w2TnGold.push(new THREE.ConeGeometry(0.42, 0.65, 5).translate(arX + 2.8, arY + 5.72, arZ - 2.6));
  for (let fg = 0; fg < 3; fg++) {
    w2TnBronze.push(
      new THREE.CylinderGeometry(0.28, 0.28, 0.07, 6).rotateX(Math.PI * 0.5).translate(arX - 1.3 + fg * 0.7, arY + 1.35, arZ - 3.6)
    );
  }
  for (let fj = 0; fj < 5; fj++) {
    w2TnAtlas.push(makeReliefCyl(0.18, 0.24, 0.68, 6, 'ruouCanStoneware', arX - 3.6 + fj * 0.6, arY + 0.42, arZ + 3.4));
  }

  // 346–349 (Area Expansion): Sân Phơi Cà Phê Tây Nguyên sun-drying coffee yard, raised bamboo drying racks, bean mats, rakes/sacks & coffee bush rows
  const cfX = houseX - 8.5;
  const cfZ = houseZ + 22.5;
  const cfY = Math.max(
    ctx.getHeight(cfX, cfZ),
    ctx.getHeight(cfX - 4.6, cfZ - 3.4),
    ctx.getHeight(cfX + 4.6, cfZ - 3.4),
    ctx.getHeight(cfX - 4.6, cfZ + 3.4),
    ctx.getHeight(cfX + 4.6, cfZ + 3.4)
  );
  w2TnAtlas.push(
    makeReliefBox(9.2, 8.0, 6.8, 'volcanicBasaltRock', cfX, cfY - 3.74, cfZ),
    // 348: Wooden coffee-raking push-board, burlap sacks & bamboo winnowing trays
    makeReliefCyl(0.30, 0.34, 0.72, 6, 'nhaRongGrassThatch', cfX + 3.8, cfY + 0.52, cfZ - 1.8),
    makeReliefCyl(0.30, 0.34, 0.72, 6, 'nhaRongGrassThatch', cfX + 3.8, cfY + 0.52, cfZ - 0.9),
    makeReliefCyl(0.45, 0.45, 0.08, 6, 'wovenBambooWall', cfX + 3.6, cfY + 0.32, cfZ + 1.4)
  );
  for (let rk = 0; rk < 3; rk++) {
    const rz = cfZ - 2.0 + rk * 2.0;
    w2TnAtlas.push(
      makeReliefBox(5.6, 0.12, 1.35, 'splitBambooDeck', cfX - 0.8, cfY + 0.88, rz),
      makeReliefBox(5.2, 0.10, 1.15, rk === 1 ? 'highlandLateriteSoil' : 'tayNguyenDarkHardwood', cfX - 0.8, cfY + 0.98, rz),
      makeReliefCyl(0.06, 0.06, 0.75, 5, 'tayNguyenDarkHardwood', cfX - 3.2, cfY + 0.50, rz),
      makeReliefCyl(0.06, 0.06, 0.75, 5, 'tayNguyenDarkHardwood', cfX + 1.6, cfY + 0.50, rz)
    );
    // 349: Lush highland coffee bush rows bordering the drying yard
    appendBotanicalSprayCluster(w2TnLeaf, cfX - 6.2, cfY + 0.62, rz, 0.88, 0.68, 0.88, 0x225a24, rz * 7 + rk, 5);
  }

  // 350–354: Elevated Kho Thóc granary hut, Thổ Cẩm weaving loom & drying racks, Bến Nước Giọt water trough & Nhà Rông firewood stacks
  const grX = houseX - 21.0;
  const grZ = houseZ - 14.5;
  const grY = Math.max(
    ctx.getHeight(grX, grZ),
    ctx.getHeight(grX - 1.2, grZ - 1.2),
    ctx.getHeight(grX + 1.2, grZ - 1.2),
    ctx.getHeight(grX - 1.2, grZ + 1.2),
    ctx.getHeight(grX + 1.2, grZ + 1.2)
  );
  w2TnAtlas.push(
    makeReliefBox(2.8, 1.65, 2.8, 'wovenBambooWall', grX, grY + 2.35, grZ),
    makeReliefCyl(0.18, 2.35, 1.85, 4, 'nhaRongGrassThatch', grX, grY + 4.10, grZ, Math.PI * 0.25),
    // 351–352: Weaving loom & dyed Thổ Cẩm textile drying rack
    makeReliefBox(1.45, 0.88, 0.72, 'tayNguyenDarkHardwood', houseX - 12.2, ctx.getHeight(houseX - 12.2, houseZ - 17.5) + 0.45, houseZ - 17.5),
    makeReliefBox(2.2, 1.15, 0.08, 'thoCamBrocade', houseX - 7.5, ctx.getHeight(houseX - 7.5, houseZ - 15.5) + 1.25, houseZ - 15.5),
    // 353: Dugout log water trough & bamboo water tubes at Bến Nước Giọt
    makeReliefBox(1.85, 0.42, 0.58, 'tayNguyenDarkHardwood', springX + 1.65, springY + 0.24, springZ),
    // 354: Firewood stacks neatly piled under Nhà Rông rear stilt bay
    makeReliefBox(2.2, 0.85, 0.85, 'tayNguyenDarkHardwood', houseX - 2.6, rimY + 0.42, houseZ - 3.8)
  );
  for (const ox of [-1.1, 1.1]) {
    for (const oz of [-1.1, 1.1]) {
      const stGy = ctx.getHeight(grX + ox, grZ + oz) - 0.5;
      const stH = Math.max(1.6, grY + 1.6 - stGy);
      w2TnAtlas.push(
        makeReliefCyl(0.10, 0.12, stH, 5, 'tayNguyenDarkHardwood', grX + ox, stGy + stH * 0.5, grZ + oz),
        makeReliefCyl(0.28, 0.28, 0.08, 6, 'tayNguyenDarkHardwood', grX + ox, grY + 1.35, grZ + oz)
      );
    }
  }

  // 355–360: Biển Hồ T'Nưng viewing pier pilings/railings/bench, highland dugout canoe, descending staircase handrails, tea-harvester hut, Bia Đá Đôi Mắt Pleiku & Hoa Dã Quỳ border
  for (const pxOff of [-13.4, -10.5, -7.6]) {
    for (const pzOff of [-1.5, 1.5]) {
      w2TnAtlas.push(
        makeReliefCyl(0.09, 0.11, 3.4, 5, 'tayNguyenDarkHardwood', pavX + pxOff, lakeY - 0.1, pavZ + pzOff)
      );
    }
  }
  const teaHutX = lakeX + 35.5;
  const teaHutZ = lakeZ + 32.0;
  const teaHutY = Math.max(
    ctx.getHeight(teaHutX, teaHutZ),
    ctx.getHeight(teaHutX - 1.4, teaHutZ - 1.2),
    ctx.getHeight(teaHutX + 1.4, teaHutZ + 1.2)
  );
  w2TnAtlas.push(
    // 355: Pier railings & cantilevered bench overlooking crater lake
    makeReliefBox(6.4, 0.10, 0.10, 'tayNguyenDarkHardwood', pavX - 10.5, lakeY + 1.55, pavZ - 1.5),
    makeReliefBox(6.4, 0.10, 0.10, 'tayNguyenDarkHardwood', pavX - 10.5, lakeY + 1.55, pavZ + 1.5),
    makeReliefBox(0.55, 0.45, 2.4, 'tayNguyenDarkHardwood', pavX - 13.2, lakeY + 1.02, pavZ),
    // 356: Highland dugout fishing canoe moored beside Biển Hồ pier
    makeReliefCyl(0.28, 0.20, 4.4, 6, 'tayNguyenDarkHardwood', pavX - 10.2, lakeY + 0.22, pavZ + 2.8, 0, 0.15, Math.PI * 0.5),
    // 357: Descending staircase basalt cheeks matching sloped stair angle
    makeReliefBox(stairLen, 0.55, 0.28, 'volcanicBasaltRock', pavX - 6.8, (pavY + lakeY + 0.65) * 0.5 + 0.32, pavZ - 1.45, 0, 0, stairSlope),
    makeReliefBox(stairLen, 0.55, 0.28, 'volcanicBasaltRock', pavX - 6.8, (pavY + lakeY + 0.65) * 0.5 + 0.32, pavZ + 1.45, 0, 0, stairSlope),
    // 358: Đồi Chè Biển Hồ wooden tea-harvester shelter hut with retaining plinth
    makeReliefBox(3.2, 6.4, 2.8, 'volcanicBasaltRock', teaHutX, teaHutY - 3.2, teaHutZ),
    makeReliefBox(2.8, 2.1, 2.4, 'wovenBambooWall', teaHutX, teaHutY + 1.05, teaHutZ),
    makeReliefCyl(0.15, 2.2, 1.35, 4, 'nhaRongGrassThatch', teaHutX, teaHutY + 2.75, teaHutZ, Math.PI * 0.25),
    // 359: Carved basalt Bia Đá Đôi Mắt Pleiku heritage marker on rim trail
    makeReliefBox(1.15, 1.65, 0.38, 'volcanicBasaltRock', pavX + 7.8, ctx.getHeight(pavX + 7.8, pavZ + 2.2) + 0.82, pavZ + 2.2),
    // 360: Low split-bamboo trail fence framing Biển Hồ overlook entrance
    makeReliefBox(0.10, 0.72, 4.4, 'splitBambooDeck', pavX + 4.8, pavY + 0.45, pavZ + 4.8)
  );
  for (let dq = 0; dq < 4; dq++) {
    w2TnGold.push(new THREE.ConeGeometry(0.42, 0.48, 5).translate(pavX + 5.2 + dq * 1.4, pavY + 0.35, pavZ + 6.4));
  }

  const w2TnAtlasMesh = createMergedMesh('BienHoWave2Atlas', w2TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w2TnAtlasMesh) group.add(w2TnAtlasMesh);
  const w2TnBronzeMesh = createMergedMesh('BienHoWave2Bronze', w2TnBronze, ctx.materials.bronze, false, true);
  if (w2TnBronzeMesh) group.add(w2TnBronzeMesh);
  const w2TnGoldMesh = createMergedMesh('BienHoWave2Gold', w2TnGold, ctx.materials.gold, false, false);
  if (w2TnGoldMesh) group.add(w2TnGoldMesh);
  const w2TnLeafMesh = createMergedMesh('BienHoWave2Leaf', w2TnLeaf, foliageMat, false, false);
  if (w2TnLeafMesh) group.add(w2TnLeafMesh);

  // ==========================================================================
  // WAVE 3 UPGRADES (Items 681–720): Communal Highland Kitchen, Coffee Roasting
  // Shed, 2nd Ceremonial Gong Rack, Biển Hồ Pine Lookout & Village Details
  // ==========================================================================
  const w3TnAtlas: THREE.BufferGeometry[] = [];
  const w3TnBronze: THREE.BufferGeometry[] = [];
  const w3TnGold: THREE.BufferGeometry[] = [];
  const w3TnLeaf: THREE.BufferGeometry[] = [];
  const w3TnEmber: THREE.BufferGeometry[] = [];

  // 681–686: Nhà Bếp Cộng Đồng Tây Nguyên (Communal Highland Kitchen Shed at houseX + 18.5, houseZ - 14.5)
  const kitX = houseX + 18.5;
  const kitZ = houseZ - 14.5;
  const kitY = Math.max(
    ctx.getHeight(kitX, kitZ),
    ctx.getHeight(kitX - 3.2, kitZ - 2.6),
    ctx.getHeight(kitX + 3.2, kitZ - 2.6),
    ctx.getHeight(kitX - 3.2, kitZ + 2.6),
    ctx.getHeight(kitX + 3.2, kitZ + 2.6)
  );
  w3TnAtlas.push(
    makeReliefBox(6.8, 8.4, 5.6, 'volcanicBasaltRock', kitX, kitY - 4.1, kitZ),
    makeReliefBox(6.4, 0.20, 5.2, 'splitBambooDeck', kitX, kitY + 0.14, kitZ),
    // 682: Pitched grass-thatch gable roof & connecting eave tie-beams
    makeReliefBox(5.6, 0.16, 0.16, 'tayNguyenDarkHardwood', kitX, kitY + 3.12, kitZ - 2.1),
    makeReliefBox(5.6, 0.16, 0.16, 'tayNguyenDarkHardwood', kitX, kitY + 3.12, kitZ + 2.1),
    makeReliefBox(0.16, 0.16, 4.4, 'tayNguyenDarkHardwood', kitX - 2.6, kitY + 3.12, kitZ),
    makeReliefBox(0.16, 0.16, 4.4, 'tayNguyenDarkHardwood', kitX + 2.6, kitY + 3.12, kitZ),
    makeReliefCyl(0.18, 4.4, 2.35, 4, 'nhaRongGrassThatch', kitX, kitY + 4.15, kitZ, Math.PI * 0.25),
    // 683–686: Central clay hearth, suspended smoking rack (supported by 2 hearth posts!), stacked clay pots, firewood & chopping block
    makeReliefCyl(0.85, 0.95, 0.34, 6, 'volcanicBasaltRock', kitX, kitY + 0.38, kitZ),
    makeReliefCyl(0.04, 0.05, 2.15, 5, 'tayNguyenDarkHardwood', kitX - 0.85, kitY + 1.12, kitZ),
    makeReliefCyl(0.04, 0.05, 2.15, 5, 'tayNguyenDarkHardwood', kitX + 0.85, kitY + 1.12, kitZ),
    makeReliefBox(1.85, 0.08, 1.25, 'splitBambooDeck', kitX, kitY + 2.15, kitZ),
    makeReliefCyl(0.24, 0.28, 0.36, 6, 'ruouCanStoneware', kitX + 1.8, kitY + 0.42, kitZ - 1.2),
    makeReliefCyl(0.24, 0.28, 0.36, 6, 'ruouCanStoneware', kitX + 1.8, kitY + 0.42, kitZ - 0.5),
    makeReliefBox(1.45, 0.65, 0.65, 'tayNguyenDarkHardwood', kitX - 2.0, kitY + 0.52, kitZ - 1.4),
    makeReliefCyl(0.28, 0.30, 0.48, 6, 'tayNguyenDarkHardwood', kitX - 1.6, kitY + 0.45, kitZ + 1.2)
  );
  for (const kxO of [-2.6, 2.6]) {
    for (const kzO of [-2.1, 2.1]) {
      w3TnAtlas.push(makeReliefCyl(0.11, 0.13, 3.35, 5, 'tayNguyenDarkHardwood', kitX + kxO, kitY + 1.65, kitZ + kzO));
    }
  }
  w3TnEmber.push(new THREE.ConeGeometry(0.45, 0.35, 5).translate(kitX, kitY + 0.65, kitZ));

  // 687–691, 702–703: Nhà Rang Cà Phê Tây Nguyên (Traditional Highland Coffee Roasting Shed at houseX - 2.0, houseZ + 28.5)
  const crX = houseX - 2.0;
  const crZ = houseZ + 28.5;
  const crY = Math.max(
    ctx.getHeight(crX, crZ),
    ctx.getHeight(crX - 3.0, crZ - 2.4),
    ctx.getHeight(crX + 3.0, crZ - 2.4),
    ctx.getHeight(crX - 3.0, crZ + 2.4),
    ctx.getHeight(crX + 3.0, crZ + 2.4)
  );
  w3TnAtlas.push(
    makeReliefBox(6.4, 8.4, 5.2, 'volcanicBasaltRock', crX, crY - 4.1, crZ),
    makeReliefBox(6.0, 0.18, 4.8, 'splitBambooDeck', crX, crY + 0.12, crZ),
    // 688: Pitched thatch roof with connecting eave tie-beams
    makeReliefBox(5.2, 0.16, 0.16, 'tayNguyenDarkHardwood', crX, crY + 3.02, crZ - 1.9),
    makeReliefBox(5.2, 0.16, 0.16, 'tayNguyenDarkHardwood', crX, crY + 3.02, crZ + 1.9),
    makeReliefBox(0.16, 0.16, 4.0, 'tayNguyenDarkHardwood', crX - 2.5, crY + 3.02, crZ),
    makeReliefBox(0.16, 0.16, 4.0, 'tayNguyenDarkHardwood', crX + 2.5, crY + 3.02, crZ),
    makeReliefCyl(0.18, 4.1, 2.15, 4, 'nhaRongGrassThatch', crX, crY + 3.95, crZ, Math.PI * 0.25),
    // 689–691: Basalt firebox, wooden cooling-tray table with roasted beans, burlap sacks & tasting counter
    makeReliefBox(1.25, 0.72, 1.05, 'volcanicBasaltRock', crX - 1.2, crY + 0.55, crZ),
    makeReliefBox(1.65, 0.78, 0.95, 'tayNguyenDarkHardwood', crX + 1.2, crY + 0.58, crZ),
    makeReliefBox(1.50, 0.10, 0.82, 'highlandLateriteSoil', crX + 1.2, crY + 1.02, crZ),
    makeReliefCyl(0.30, 0.34, 0.72, 6, 'nhaRongGrassThatch', crX + 2.2, crY + 0.55, crZ - 1.4),
    makeReliefBox(2.2, 0.85, 0.65, 'tayNguyenDarkHardwood', crX, crY + 0.60, crZ + 1.8)
  );
  for (const rxO of [-2.5, 2.5]) {
    for (const rzO of [-1.9, 1.9]) {
      w3TnAtlas.push(makeReliefCyl(0.10, 0.12, 3.25, 5, 'tayNguyenDarkHardwood', crX + rxO, crY + 1.60, crZ + rzO));
    }
  }
  // 689: Cylindrical bronze hand-crank coffee roaster drum over firebox
  w3TnBronze.push(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 6).rotateZ(Math.PI * 0.5).translate(crX - 1.2, crY + 1.18, crZ));

  // 692–701, 716–718: 2nd Ceremonial Bamboo Gong Rack (5 bronze gongs + buffalo drum), Nhà Rông trims,
  // Buôn Làng festival fence, extra Tượng Nhà Mồ totems, Kho Thóc ladder, Bến Nước Giọt paving & arena torches
  w3TnAtlas.push(
    // 692 & 694: South ceremonial bamboo gong rack & X-frame Trống Da Trâu stand
    makeReliefCyl(0.06, 0.07, 1.95, 5, 'splitBambooDeck', arX - 3.2, arY + 0.98, arZ + 4.8),
    makeReliefCyl(0.06, 0.07, 1.95, 5, 'splitBambooDeck', arX + 0.2, arY + 0.98, arZ + 4.8),
    makeReliefBox(3.8, 0.08, 0.08, 'splitBambooDeck', arX - 1.5, arY + 1.90, arZ + 4.8),
    makeReliefCyl(0.34, 0.32, 0.68, 6, 'tayNguyenDarkHardwood', arX + 1.4, arY + 0.55, arZ + 4.6, 0, 0, Math.PI * 0.45),
    // 695–697: Nhà Rông under-croft weaving bench & staircase hornbill newel posts
    makeReliefBox(2.2, 0.48, 0.72, 'splitBambooDeck', houseX + 2.4, rimY + 0.24, houseZ + 3.4),
    makeReliefCyl(0.11, 0.13, 1.65, 5, 'tayNguyenDarkHardwood', houseX + 5.8, rimY + 0.82, houseZ - 1.4),
    makeReliefCyl(0.11, 0.13, 1.65, 5, 'tayNguyenDarkHardwood', houseX + 5.8, rimY + 0.82, houseZ + 1.4),
    // 698: Buôn Làng festival split-bamboo perimeter fence & totem entrance posts
    makeReliefBox(0.12, 0.92, 8.5, 'splitBambooDeck', arX + 6.4, arY + 0.46, arZ - 6.5),
    makeReliefCyl(0.14, 0.18, 2.85, 5, 'thoCamBrocade', arX + 6.4, arY + 1.42, arZ - 2.2),
    // 700–701: Kho Thóc notched wooden climbing ladder & Bến Nước Giọt stepped basalt paving
    makeReliefBox(0.45, 2.2, 0.14, 'tayNguyenDarkHardwood', grX + 1.6, grY + 1.05, grZ, 0, 0, 0.42),
    makeReliefBox(2.8, 0.24, 2.4, 'volcanicBasaltRock', springX + 1.5, springY + 0.12, springZ)
  );
  // 693: 5 graduated bronze Chiêng gongs suspended on south ceremonial rack
  for (let sg = 0; sg < 5; sg++) {
    const r = 0.28 - sg * 0.025;
    w3TnBronze.push(new THREE.CylinderGeometry(r, r, 0.06, 6).rotateX(Math.PI * 0.5).translate(arX - 2.8 + sg * 0.65, arY + 1.42, arZ + 4.8));
  }
  // 699: 2 additional carved Tượng Nhà Mồ funerary totem posts along north forest edge
  for (const txO of [-14.0, -10.5]) {
    const ty = ctx.getHeight(houseX + txO, houseZ - 22.0);
    w3TnAtlas.push(makeReliefCyl(0.14, 0.18, 2.45, 5, 'tayNguyenDarkHardwood', houseX + txO, ty + 1.20, houseZ - 22.0));
  }
  // 717: 4 corner bamboo torch stands with glowing ember tips around Gong Festival Arena
  for (const [txO, tzO] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]] as const) {
    w3TnAtlas.push(makeReliefCyl(0.05, 0.06, 1.85, 5, 'splitBambooDeck', arX + txO, arY + 0.92, arZ + tzO));
    w3TnEmber.push(new THREE.ConeGeometry(0.14, 0.24, 5).translate(arX + txO, arY + 1.95, arZ + tzO));
  }

  // 704–715, 719–720: Đài Vọng Cảnh Rừng Thông Biển Hồ (Biển Hồ Elevated Pine Lookout Deck at pavX + 12.5, pavZ - 16.5),
  // lakeside pier lanterns, 2nd dugout canoe, basalt cairns, Đồi Chè trail stairs & pine/sunflower borders
  const plX = pavX + 12.5;
  const plZ = pavZ - 16.5;
  const plY = Math.max(
    ctx.getHeight(plX, plZ),
    ctx.getHeight(plX - 4.2, plZ - 3.2),
    ctx.getHeight(plX + 4.2, plZ - 3.2),
    ctx.getHeight(plX - 4.2, plZ + 3.2),
    ctx.getHeight(plX + 4.2, plZ + 3.2)
  );
  w3TnAtlas.push(
    // 704–705: Deep basalt retaining skirt (-3.5m), cantilevered timber deck & handrail posts
    makeReliefBox(8.6, 9.2, 6.6, 'volcanicBasaltRock', plX, plY - 4.5, plZ),
    makeReliefBox(9.0, 0.24, 7.0, 'splitBambooDeck', plX, plY + 0.16, plZ),
    makeReliefBox(8.8, 0.10, 0.10, 'tayNguyenDarkHardwood', plX, plY + 1.15, plZ - 3.3),
    makeReliefBox(8.8, 0.10, 0.10, 'tayNguyenDarkHardwood', plX, plY + 1.15, plZ + 3.3),
    // 706: Shaded timber gable pergola with 4 grounded posts & viewing bench
    makeReliefBox(4.8, 0.18, 3.6, 'tayNguyenDarkHardwood', plX + 1.2, plY + 3.15, plZ),
    makeReliefBox(2.4, 0.46, 0.58, 'tayNguyenDarkHardwood', plX + 1.2, plY + 0.45, plZ),
    // 708: Stepped basalt trail stairs connecting rim path to pine lookout
    makeReliefBox(2.4, 0.45, 4.2, 'volcanicBasaltRock', plX - 2.2, plY - 0.15, plZ + 5.2),
    // 710–712: Pier lantern posts, 2nd highland dugout canoe on shoreline & columnar basalt cairn
    makeReliefCyl(0.05, 0.06, 1.95, 5, 'tayNguyenDarkHardwood', pavX - 13.2, lakeY + 1.45, pavZ - 1.5),
    makeReliefCyl(0.05, 0.06, 1.95, 5, 'tayNguyenDarkHardwood', pavX - 13.2, lakeY + 1.45, pavZ + 1.5),
    makeReliefCyl(0.26, 0.18, 4.2, 6, 'tayNguyenDarkHardwood', pavX - 6.8, lakeY + 0.32, pavZ - 5.2, 0, -0.22, Math.PI * 0.5),
    makeReliefCyl(0.45, 0.58, 1.65, 6, 'volcanicBasaltRock', pavX - 5.2, lakeY + 0.72, pavZ - 8.5),
    // 713–715: Đồi Chè stepped laterite trail & resting bench beside tea shelter
    makeReliefBox(1.85, 0.45, 0.55, 'tayNguyenDarkHardwood', teaHutX + 2.4, teaHutY + 0.24, teaHutZ)
  );
  for (const pxO of [-1.1, 3.5]) {
    for (const pzO of [-1.6, 1.6]) {
      w3TnAtlas.push(makeReliefCyl(0.09, 0.11, 3.15, 5, 'tayNguyenDarkHardwood', plX + pxO, plY + 1.58, plZ + pzO));
    }
  }
  // 707 & 709: Brass panoramic crater-lake map lectern (with grounded post!) & Biển Hồ pavilion gilded sun-crest finial
  w3TnAtlas.push(makeReliefCyl(0.08, 0.10, 1.05, 5, 'tayNguyenDarkHardwood', plX - 3.6, plY + 0.62, plZ));
  w3TnGold.push(
    new THREE.BoxGeometry(0.85, 0.10, 0.55).rotateZ(0.28).translate(plX - 3.6, plY + 1.18, plZ),
    new THREE.BoxGeometry(0.24, 0.30, 0.24).translate(pavX - 13.2, lakeY + 2.52, pavZ - 1.5),
    new THREE.BoxGeometry(0.24, 0.30, 0.24).translate(pavX - 13.2, lakeY + 2.52, pavZ + 1.5)
  );
  // 719–720: Pinus kesiya highland pines & Hoa Dã Quỳ wild sunflower clusters framing Pine Lookout & Coffee Shed (deeply rooted -1.0m & >= 4.5m clear!)
  for (const [tx, tz] of [[plX + 8.5, plZ - 5.0], [plX + 8.2, plZ + 5.2], [crX - 7.5, crZ + 4.2]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w3TnAtlas.push(makeReliefCyl(0.16, 0.22, 5.6, 5, 'tayNguyenDarkHardwood', tx, ty + 1.8, tz));
    appendBotanicalSprayCluster(w3TnLeaf, tx, ty + 5.8, tz, 2.2, 2.0, 2.2, 0x1d4d24, tx + tz, 6);
    appendBotanicalSprayCluster(w3TnGold, tx + 1.8, ty + 0.32, tz + 1.4, 0.48, 0.34, 0.48, null, tx - tz, 5);
  }

  const w3TnAtlasMesh = createMergedMesh('BienHoWave3Atlas', w3TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w3TnAtlasMesh) group.add(w3TnAtlasMesh);
  const w3TnBronzeMesh = createMergedMesh('BienHoWave3Bronze', w3TnBronze, ctx.materials.bronze, false, true);
  if (w3TnBronzeMesh) group.add(w3TnBronzeMesh);
  const w3TnGoldMesh = createMergedMesh('BienHoWave3Gold', w3TnGold, ctx.materials.gold, false, false);
  if (w3TnGoldMesh) group.add(w3TnGoldMesh);
  const w3TnLeafMesh = createMergedMesh('BienHoWave3Leaf', w3TnLeaf, foliageMat, false, false);
  if (w3TnLeafMesh) group.add(w3TnLeafMesh);
  const w3TnEmberMesh = createMergedMesh('BienHoWave3Ember', w3TnEmber, emberMat, false, false);
  if (w3TnEmberMesh) group.add(w3TnEmberMesh);

  // ==========================================================================
  // WAVE 4 UPGRADES (Items 1081–1120): Highland Coffee Tasting Pavilion,
  // Gong Festival Amphitheater, Đồi Chè Watchtower & Buôn Làng Cultural Details
  // ==========================================================================
  const w4TnAtlas: THREE.BufferGeometry[] = [];
  const w4TnBronze: THREE.BufferGeometry[] = [];
  const w4TnGold: THREE.BufferGeometry[] = [];
  const w4TnLeaf: THREE.BufferGeometry[] = [];

  // 1081–1084: Nhà Thưởng Thức Cà Phê Tây Nguyên (Highland Coffee Tasting Stilt Pavilion at houseX + 10.5, houseZ + 24.5)
  const ctPavX = houseX + 10.5;
  const ctPavZ = houseZ + 24.5;
  const ctPavY = Math.max(ctx.getHeight(ctPavX, ctPavZ), ctx.getHeight(ctPavX - 3.2, ctPavZ - 2.6), ctx.getHeight(ctPavX + 3.2, ctPavZ + 2.6));
  w4TnAtlas.push(
    makeReliefBox(6.8, 8.4, 5.4, 'volcanicBasaltRock', ctPavX, ctPavY - 4.1, ctPavZ),
    makeReliefBox(6.4, 0.22, 5.0, 'splitBambooDeck', ctPavX, ctPavY + 0.15, ctPavZ),
    makeReliefBox(5.6, 0.16, 0.16, 'tayNguyenDarkHardwood', ctPavX, ctPavY + 3.12, ctPavZ - 2.1),
    makeReliefBox(5.6, 0.16, 0.16, 'tayNguyenDarkHardwood', ctPavX, ctPavY + 3.12, ctPavZ + 2.1),
    makeReliefCyl(0.18, 4.4, 2.35, 4, 'nhaRongGrassThatch', ctPavX, ctPavY + 4.15, ctPavZ, Math.PI * 0.25),
    // 1083–1084: Brew-bar counter, stools & stepped timber stairs
    makeReliefBox(3.4, 0.92, 0.72, 'tayNguyenDarkHardwood', ctPavX, ctPavY + 0.65, ctPavZ - 0.8),
    makeReliefCyl(0.24, 0.26, 0.52, 6, 'tayNguyenDarkHardwood', ctPavX - 0.9, ctPavY + 0.45, ctPavZ + 0.4),
    makeReliefCyl(0.24, 0.26, 0.52, 6, 'tayNguyenDarkHardwood', ctPavX + 0.9, ctPavY + 0.45, ctPavZ + 0.4),
    makeReliefBox(2.2, 0.35, 1.45, 'splitBambooDeck', ctPavX - 3.8, ctPavY + 0.12, ctPavZ)
  );
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.1, 2.1]) {
      w4TnAtlas.push(makeReliefCyl(0.11, 0.13, 3.25, 5, 'tayNguyenDarkHardwood', ctPavX + ox, ctPavY + 1.62, ctPavZ + oz));
    }
  }
  w4TnBronze.push(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 6).translate(ctPavX, ctPavY + 1.24, ctPavZ - 0.8));

  // 1085–1087: Khán Đài Cồng Chiêng (Semi-Circular Basalt Gong Amphitheater east of Gong Arena at arX + 9.5, arZ)
  const ampX = arX + 9.5;
  const ampZ = arZ;
  const ampY = Math.max(ctx.getHeight(ampX, ampZ), ctx.getHeight(ampX - 2.5, ampZ - 4.5), ctx.getHeight(ampX + 2.5, ampZ + 4.5));
  for (let tier = 0; tier < 3; tier++) {
    w4TnAtlas.push(makeReliefBox(1.45, 0.48 + tier * 0.42, 8.8 - tier * 0.8, 'volcanicBasaltRock', ampX + tier * 1.4, ampY + (0.48 + tier * 0.42) * 0.5, ampZ));
  }
  // 1087: Elders' 4-post thatch canopy crowning upper tier
  w4TnAtlas.push(makeReliefBox(2.8, 0.22, 4.6, 'nhaRongGrassThatch', ampX + 3.2, ampY + 3.85, ampZ));
  for (const ox of [-1.1, 1.1]) {
    for (const oz of [-1.9, 1.9]) {
      w4TnAtlas.push(makeReliefCyl(0.08, 0.10, 2.85, 5, 'tayNguyenDarkHardwood', ampX + 3.2 + ox, ampY + 2.48, ampZ + oz));
    }
  }

  // 1088–1090: Chòi Vọng Cảnh Đồi Chè (Tea-Hill Timber Watchtower Pavilion at lakeX + 42.0, lakeZ + 38.0)
  const twX = lakeX + 42.0;
  const twZ = lakeZ + 38.0;
  const twY = Math.max(ctx.getHeight(twX, twZ), ctx.getHeight(twX - 2.0, twZ - 2.0), ctx.getHeight(twX + 2.0, twZ + 2.0));
  w4TnAtlas.push(
    makeReliefBox(4.4, 8.0, 4.4, 'volcanicBasaltRock', twX, twY - 3.9, twZ),
    makeReliefBox(3.8, 0.22, 3.8, 'splitBambooDeck', twX, twY + 2.2, twZ),
    makeReliefCyl(0.16, 3.0, 1.85, 4, 'nhaRongGrassThatch', twX, twY + 5.75, twZ, Math.PI * 0.25),
    makeReliefBox(0.48, 2.6, 0.14, 'tayNguyenDarkHardwood', twX - 2.2, twY + 1.15, twZ, 0, 0, -0.35)
  );
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.6, 1.6]) {
      w4TnAtlas.push(makeReliefCyl(0.10, 0.12, 5.15, 5, 'tayNguyenDarkHardwood', twX + ox, twY + 2.48, twZ + oz));
    }
  }

  // 1091–1120: Hornbill gateway pillars, Đàn T'rưng xylophone, Bến Nước Giọt 4-post spring canopy, Tượng Nhà Mồ funerary canopy,
  // Dệt Thổ Cẩm 4-post loom shelter, Biển Hồ floating fishing raft, 3rd dugout canoe, Đàn K'lông Pút & outer pines
  w4TnAtlas.push(
    // 1091: Twin hornbill totem gateway pillars
    makeReliefCyl(0.14, 0.18, 3.6, 5, 'thoCamBrocade', houseX + 16.5, rimY + 1.8, houseZ - 3.5),
    makeReliefCyl(0.14, 0.18, 3.6, 5, 'thoCamBrocade', houseX + 16.5, rimY + 1.8, houseZ + 3.5),
    // 1102: Bến Nước Giọt 4-post thatched spring shrine canopy
    makeReliefBox(3.2, 0.18, 3.2, 'nhaRongGrassThatch', springX + 1.5, springY + 2.65, springZ),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', springX + 0.1, springY + 1.32, springZ - 1.4),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', springX + 2.9, springY + 1.32, springZ - 1.4),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', springX + 0.1, springY + 1.32, springZ + 1.4),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', springX + 2.9, springY + 1.32, springZ + 1.4),
    // 1105: Dệt Thổ Cẩm 4-post thatched loom shelter (houseX - 12.2, houseZ - 17.5)
    makeReliefBox(3.4, 0.18, 3.0, 'nhaRongGrassThatch', houseX - 12.2, ctx.getHeight(houseX - 12.2, houseZ - 17.5) + 2.65, houseZ - 17.5),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', houseX - 13.7, ctx.getHeight(houseX - 12.2, houseZ - 17.5) + 1.32, houseZ - 18.8),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', houseX - 10.7, ctx.getHeight(houseX - 12.2, houseZ - 17.5) + 1.32, houseZ - 18.8),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', houseX - 13.7, ctx.getHeight(houseX - 12.2, houseZ - 17.5) + 1.32, houseZ - 16.2),
    makeReliefCyl(0.07, 0.08, 2.75, 5, 'tayNguyenDarkHardwood', houseX - 10.7, ctx.getHeight(houseX - 12.2, houseZ - 17.5) + 1.32, houseZ - 16.2),
    // 1109, 1113, 1115–1116: Biển Hồ floating fishing raft, 3rd dugout canoe, Đàn K'lông Pút rack & Buôn Làng welcome stele
    makeReliefBox(4.8, 0.22, 3.6, 'splitBambooDeck', lakeX + 18.0, lakeY + 0.22, lakeZ - 24.0),
    makeReliefCyl(0.26, 0.18, 4.2, 6, 'tayNguyenDarkHardwood', lakeX + 28.0, lakeY + 0.35, lakeZ + 22.0, 0, 0.28, Math.PI * 0.5),
    makeReliefBox(1.85, 1.35, 0.18, 'splitBambooDeck', arX - 3.6, arY + 0.85, arZ - 1.2),
    makeReliefBox(1.25, 1.85, 0.42, 'volcanicBasaltRock', arX + 15.5, ctx.getHeight(arX + 15.5, arZ) + 0.92, arZ)
  );
  w4TnGold.push(
    new THREE.ConeGeometry(0.28, 0.55, 5).translate(houseX + 16.5, rimY + 3.85, houseZ - 3.5),
    new THREE.ConeGeometry(0.28, 0.55, 5).translate(houseX + 16.5, rimY + 3.85, houseZ + 3.5),
    new THREE.CylinderGeometry(0.06, 0.08, 1.15, 5).translate(plX - 3.6, plY + 0.68, plZ - 2.2)
  );
  // 1118–1120: Outer highland pines & Hoa Dã Quỳ (>= 8.5m clear of all buildings!)
  for (const [tx, tz] of [[ctPavX + 9.0, ctPavZ + 6.0], [twX + 9.0, twZ + 4.5], [ampX + 9.5, ampZ - 8.5]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w4TnAtlas.push(makeReliefCyl(0.18, 0.24, 5.8, 5, 'tayNguyenDarkHardwood', tx, ty + 1.9, tz));
    appendBotanicalSprayCluster(w4TnLeaf, tx, ty + 6.0, tz, 2.3, 2.1, 2.3, 0x1d4d24, tx * 3 + tz, 6);
  }

  const w4TnAtlasMesh = createMergedMesh('BienHoWave4Atlas', w4TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w4TnAtlasMesh) group.add(w4TnAtlasMesh);
  const w4TnBronzeMesh = createMergedMesh('BienHoWave4Bronze', w4TnBronze, ctx.materials.bronze, false, true);
  if (w4TnBronzeMesh) group.add(w4TnBronzeMesh);
  const w4TnGoldMesh = createMergedMesh('BienHoWave4Gold', w4TnGold, ctx.materials.gold, false, false);
  if (w4TnGoldMesh) group.add(w4TnGoldMesh);
  const w4TnLeafMesh = createMergedMesh('BienHoWave4Leaf', w4TnLeaf, foliageMat, false, false);
  if (w4TnLeafMesh) group.add(w4TnLeafMesh);

  // ==========================================================================
  // WAVE 5 UPGRADES (Items 1481–1520): Communal Coffee-Drying Terrace, Gong &
  // Folk Wood-Carving Gallery, Biển Hồ West Sunset Deck & Đồi Chè Shade Hut
  // ==========================================================================
  const w5TnAtlas: THREE.BufferGeometry[] = [];
  const w5TnBronze: THREE.BufferGeometry[] = [];
  const w5TnGold: THREE.BufferGeometry[] = [];
  const w5TnLeaf: THREE.BufferGeometry[] = [];

  // 1481–1486: Sân Phơi Cà Phê Tây Nguyên (Communal Highland Coffee-Drying & Roasting Terrace at houseX - 18.5, houseZ + 18.5)
  const w5CfX = houseX - 18.5;
  const w5CfZ = houseZ + 18.5;
  const w5CfY = Math.max(ctx.getHeight(w5CfX, w5CfZ), ctx.getHeight(w5CfX - 4.5, w5CfZ - 3.8), ctx.getHeight(w5CfX + 4.5, w5CfZ + 3.8));
  w5TnAtlas.push(
    makeReliefBox(9.4, 9.2, 7.8, 'volcanicBasaltRock', w5CfX, w5CfY - 4.5, w5CfZ),
    makeReliefBox(9.0, 0.20, 7.4, 'splitBambooDeck', w5CfX, w5CfY + 0.12, w5CfZ),
    // 1484: 4-post thatched coffee-roasting shelter (grounded columns + flush roof)
    makeReliefBox(3.8, 0.22, 3.2, 'nhaRongGrassThatch', w5CfX - 2.2, w5CfY + 3.05, w5CfZ - 1.6),
    // 1485–1486: Burlap coffee-sack stack & sorting bench
    makeReliefBox(1.45, 0.85, 1.05, 'nhaRongGrassThatch', w5CfX - 2.8, w5CfY + 0.58, w5CfZ + 1.8),
    makeReliefBox(2.2, 0.46, 0.58, 'tayNguyenDarkHardwood', w5CfX + 2.2, w5CfY + 0.42, w5CfZ + 2.4)
  );
  for (const ox of [-3.8, -0.6]) {
    for (const oz of [-2.9, -0.3]) {
      w5TnAtlas.push(makeReliefCyl(0.08, 0.10, 3.05, 5, 'tayNguyenDarkHardwood', w5CfX + ox, w5CfY + 1.52, w5CfZ + oz));
    }
  }
  // 1483: 4 raised split-bamboo coffee-bean drying tables
  for (const [dx, dz] of [[1.4, -2.0], [3.4, -2.0], [1.4, 0.2], [3.4, 0.2]] as const) {
    w5TnAtlas.push(makeReliefBox(1.55, 0.72, 1.55, 'splitBambooDeck', w5CfX + dx, w5CfY + 0.52, w5CfZ + dz));
  }
  w5TnBronze.push(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 6).rotateZ(Math.PI * 0.5).translate(w5CfX - 2.2, w5CfY + 0.95, w5CfZ - 1.6));

  // 1487–1496: Sân Cồng Chiêng & Vườn Tượng Gỗ (Communal Gong Terrace & Folk Wood-Carving Gallery at arX - 9.5, arZ + 10.5)
  const vgX = arX - 9.5;
  const vgZ = arZ + 10.5;
  const vgY = Math.max(ctx.getHeight(vgX, vgZ), ctx.getHeight(vgX - 3.8, vgZ - 3.2), ctx.getHeight(vgX + 3.8, vgZ + 3.2));
  w5TnAtlas.push(
    makeReliefBox(8.2, 8.4, 6.8, 'volcanicBasaltRock', vgX, vgY - 4.1, vgZ),
    // 1494: 3rd ceremonial bamboo gong rack
    makeReliefCyl(0.06, 0.07, 1.95, 5, 'splitBambooDeck', vgX - 1.8, vgY + 0.98, vgZ - 2.2),
    makeReliefCyl(0.06, 0.07, 1.95, 5, 'splitBambooDeck', vgX + 1.8, vgY + 0.98, vgZ - 2.2),
    makeReliefBox(3.8, 0.08, 0.08, 'splitBambooDeck', vgX, vgY + 1.90, vgZ - 2.2),
    // 1495–1496: Rượu Cần wine-jar stands & brocade gallery archway
    makeReliefCyl(0.24, 0.30, 0.72, 6, 'tayNguyenDarkHardwood', vgX - 2.8, vgY + 0.52, vgZ + 1.8),
    makeReliefCyl(0.24, 0.30, 0.72, 6, 'tayNguyenDarkHardwood', vgX + 2.8, vgY + 0.52, vgZ + 1.8),
    makeReliefCyl(0.11, 0.13, 3.25, 5, 'thoCamBrocade', vgX + 3.8, vgY + 1.62, vgZ - 1.6),
    makeReliefCyl(0.11, 0.13, 3.25, 5, 'thoCamBrocade', vgX + 3.8, vgY + 1.62, vgZ + 1.6),
    makeReliefBox(0.22, 0.36, 3.6, 'thoCamBrocade', vgX + 3.8, vgY + 3.25, vgZ)
  );
  // 1488–1493: 6 carved hardwood Tượng Gỗ Tây Nguyên folk statues on basalt plinths
  for (let st = 0; st < 6; st++) {
    const sx = vgX - 2.5 + (st % 3) * 2.5;
    const sz = vgZ + (st < 3 ? -0.4 : 1.8);
    w5TnAtlas.push(
      makeReliefBox(0.65, 0.42, 0.65, 'volcanicBasaltRock', sx, vgY + 0.25, sz),
      makeReliefCyl(0.16, 0.20, 1.55, 5, 'tayNguyenDarkHardwood', sx, vgY + 1.18, sz)
    );
  }
  for (let sg = 0; sg < 4; sg++) {
    const r = 0.26 - sg * 0.02;
    w5TnBronze.push(new THREE.CylinderGeometry(r, r, 0.06, 6).rotateX(Math.PI * 0.5).translate(vgX - 1.15 + sg * 0.76, vgY + 1.42, vgZ - 2.2));
  }

  // 1497–1520: Nhà Rông rice-pounding mortar & Cây Nêu, Biển Hồ West Sunset Deck (lakeX - 24, lakeZ + 22),
  // lotus research pontoon, 4th dugout canoe, Đồi Chè tea-picker shade hut, Hoa Dã Quỳ & outer pines
  const wsX = lakeX - 24.0;
  const wsZ = lakeZ + 22.0;
  const wsY = Math.max(ctx.getHeight(wsX, wsZ), ctx.getHeight(wsX - 3.6, wsZ - 3.0), ctx.getHeight(wsX + 3.6, wsZ + 3.0));
  const thX = lakeX + 36.0;
  const thZ = lakeZ + 30.0;
  const thY = Math.max(ctx.getHeight(thX, thZ), ctx.getHeight(thX - 2.0, thZ - 2.0), ctx.getHeight(thX + 2.0, thZ + 2.0));
  w5TnAtlas.push(
    // 1498–1501: Nhà Rông mortar-and-pestle, basket rack & tall Cây Nêu festival pole
    makeReliefCyl(0.32, 0.24, 0.72, 6, 'tayNguyenDarkHardwood', houseX - 2.8, rimY + 0.36, houseZ + 3.8),
    makeReliefBox(1.85, 1.15, 0.55, 'splitBambooDeck', houseX + 6.4, rimY + 0.58, houseZ + 4.2),
    makeReliefCyl(0.08, 0.12, 7.2, 5, 'thoCamBrocade', arX - 5.2, arY + 3.55, arZ - 5.2),
    // 1505–1508: Biển Hồ West Sunset Viewing Deck (-3.4m basalt skirt, deck, 4-post thatched shelter & bench)
    makeReliefBox(7.8, 9.2, 6.4, 'volcanicBasaltRock', wsX, wsY - 4.5, wsZ),
    makeReliefBox(8.2, 0.24, 6.8, 'splitBambooDeck', wsX, wsY + 0.16, wsZ),
    makeReliefBox(8.0, 0.10, 0.10, 'tayNguyenDarkHardwood', wsX, wsY + 1.15, wsZ - 3.2),
    makeReliefBox(3.6, 0.22, 3.2, 'nhaRongGrassThatch', wsX - 1.6, wsY + 3.05, wsZ + 0.8),
    makeReliefBox(2.2, 0.46, 0.55, 'tayNguyenDarkHardwood', wsX + 1.8, wsY + 0.42, wsZ - 1.2),
    // 1510–1511: Floating lotus-conservation pontoon & 4th highland dugout canoe
    makeReliefBox(4.2, 0.22, 3.2, 'splitBambooDeck', lakeX - 10.0, lakeY + 0.22, lakeZ + 16.0),
    makeReliefCyl(0.26, 0.18, 4.2, 6, 'tayNguyenDarkHardwood', lakeX - 18.0, lakeY + 0.34, lakeZ + 14.0, 0, -0.32, Math.PI * 0.5),
    // 1513–1514: Đồi Chè 4-post bamboo tea-picker shade hut & harvest baskets
    makeReliefBox(4.2, 8.0, 3.8, 'volcanicBasaltRock', thX, thY - 3.9, thZ),
    makeReliefBox(3.6, 0.20, 3.2, 'nhaRongGrassThatch', thX, thY + 2.85, thZ),
    makeReliefCyl(0.32, 0.24, 0.55, 6, 'splitBambooDeck', thX + 2.2, thY + 0.38, thZ),
    // 1516–1517: Buôn Làng welcome archway & Bến Nước Giọt spout plinth
    makeReliefCyl(0.14, 0.18, 3.8, 5, 'tayNguyenDarkHardwood', arX + 15.5, ctx.getHeight(arX + 15.5, arZ + 4.5) + 1.85, arZ + 2.5),
    makeReliefCyl(0.14, 0.18, 3.8, 5, 'tayNguyenDarkHardwood', arX + 15.5, ctx.getHeight(arX + 15.5, arZ + 4.5) + 1.85, arZ + 6.5),
    makeReliefBox(0.28, 0.36, 4.4, 'thoCamBrocade', arX + 15.5, ctx.getHeight(arX + 15.5, arZ + 4.5) + 3.72, arZ + 4.5),
    makeReliefBox(1.15, 0.65, 1.15, 'volcanicBasaltRock', springX - 0.8, springY + 0.32, springZ)
  );
  for (const ox of [-3.1, -0.1]) {
    for (const oz of [-0.5, 2.1]) {
      w5TnAtlas.push(makeReliefCyl(0.08, 0.10, 3.05, 5, 'tayNguyenDarkHardwood', wsX + ox, wsY + 1.52, wsZ + oz));
    }
  }
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.3, 1.3]) {
      w5TnAtlas.push(makeReliefCyl(0.07, 0.08, 2.85, 5, 'tayNguyenDarkHardwood', thX + ox, thY + 1.42, thZ + oz));
    }
  }
  w5TnGold.push(
    new THREE.ConeGeometry(0.30, 0.62, 5).translate(arX - 5.2, arY + 7.45, arZ - 5.2),
    new THREE.CylinderGeometry(0.32, 0.32, 0.12, 6).translate(wsX + 2.4, wsY + 1.05, wsZ - 2.4),
    new THREE.ConeGeometry(0.24, 0.55, 5).translate(twX, twY + 6.95, twZ),
    new THREE.ConeGeometry(0.45, 0.52, 5).translate(w5CfX + 5.2, w5CfY + 0.35, w5CfZ + 3.5),
    new THREE.ConeGeometry(0.45, 0.52, 5).translate(wsX + 4.8, wsY + 0.35, wsZ + 3.2)
  );
  // 1520: Distant outer highland pines (>= 9m clear of all buildings!)
  for (const [tx, tz] of [[w5CfX - 10.0, w5CfZ + 6.0], [wsX - 9.5, wsZ + 5.5], [vgX - 9.5, vgZ + 6.5]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w5TnAtlas.push(makeReliefCyl(0.18, 0.24, 5.8, 5, 'tayNguyenDarkHardwood', tx, ty + 1.9, tz));
    appendBotanicalSprayCluster(w5TnLeaf, tx, ty + 6.0, tz, 2.3, 2.1, 2.3, 0x1d4d24, tx * 5 + tz, 6);
  }

  const w5TnAtlasMesh = createMergedMesh('BienHoWave5Atlas', w5TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w5TnAtlasMesh) group.add(w5TnAtlasMesh);
  const w5TnBronzeMesh = createMergedMesh('BienHoWave5Bronze', w5TnBronze, ctx.materials.bronze, false, true);
  if (w5TnBronzeMesh) group.add(w5TnBronzeMesh);
  const w5TnGoldMesh = createMergedMesh('BienHoWave5Gold', w5TnGold, ctx.materials.gold, false, false);
  if (w5TnGoldMesh) group.add(w5TnGoldMesh);
  const w5TnLeafMesh = createMergedMesh('BienHoWave5Leaf', w5TnLeaf, foliageMat, false, false);
  if (w5TnLeafMesh) group.add(w5TnLeafMesh);

  // ==========================================================================
  // WAVE 16 REAL-PHOTO ARCHITECTURAL UPGRADES (Nhà Rông Tây Nguyên, Cột Nêu,
  // Biển Hồ T'Nưng & Langbiang Highland Overlook)
  // Woven bamboo gable verge-boards & diamond sunbursts, carved ladder handrails,
  // Cột Nêu altar fence & hornbill effigies, Biển Hồ pavilion ring-beams, full
  // balustrades, lotus spire finial, basalt stair treads & grounded compass plinth
  // (castShadow = false, zero new materials, net triangle reduction!)
  // ==========================================================================
  const w16TnAtlas: THREE.BufferGeometry[] = [];
  const w16TnGold: THREE.BufferGeometry[] = [];

  // 1. Nhà Rông Woven Bamboo Gable End Patterns (*mặt đầu hồi đan tre hoa văn*) & Sweeping Verge-Boards
  for (const gzSide of [-1, 1]) {
    const zLower = houseZ + gzSide * 7.58;
    const zUpper = houseZ + gzSide * 7.44;
    // Horizontal woven bamboo eaves-beam collar across each gable base
    w16TnAtlas.push(
      makeReliefBox(11.4, 0.24, 0.22, 'splitBambooDeck', houseX, roofBaseY + 0.35, houseZ + gzSide * 7.82),
      // Woven Thổ Cẩm diamond-pattern gable fascia medallion seated flush on the towering gable
      makeReliefBox(2.35, 2.35, 0.16, 'thoCamBrocade', houseX, roofBaseY + 4.8, houseZ + gzSide * 7.52, 0, 0, Math.PI * 0.25),
      makeReliefBox(1.45, 1.45, 0.20, 'wovenBambooWall', houseX, roofBaseY + 4.8, houseZ + gzSide * 7.54, 0, 0, Math.PI * 0.25)
    );
    // Central gilded sunburst disc crowning the woven bamboo gable diamond
    w16TnGold.push(
      new THREE.CylinderGeometry(0.46, 0.46, 0.08, 6)
        .rotateX(Math.PI * 0.5)
        .translate(houseX, roofBaseY + 4.8, houseZ + gzSide * 7.66)
    );
    // Sweeping concave hyperbolic bamboo verge-boards framing left & right axe-blade gable edges
    for (const sx of [-1, 1]) {
      w16TnAtlas.push(
        makeReliefBox(0.18, 8.16, 0.22, 'tayNguyenDarkHardwood', houseX + sx * 4.135, roofBaseY + 3.7, zLower, 0, 0, sx * 0.434),
        makeReliefBox(0.16, 7.09, 0.20, 'tayNguyenDarkHardwood', houseX + sx * 1.42, roofBaseY + 10.8, zUpper, 0, 0, sx * 0.286)
      );
    }
  }

  // 2. Nhà Rông Carved Notched-Log Ladders (*Cầu Thang Độc Mộc*): basalt threshold slabs & bamboo side handrails
  for (const side of [-1, 1]) {
    const lz = houseZ + side * 1.45;
    const hz = houseZ + side * 1.88;
    const botY = rimY + 0.08;
    const topY = deckY + 0.15;
    const railLen = Math.hypot(2.6, topY - botY);
    const railPitch = Math.atan2(topY - botY, 2.6);
    w16TnAtlas.push(
      // Grounded basalt threshold slab anchoring the foot of each notched-log staircase
      makeReliefBox(0.95, 0.24, 1.05, 'volcanicBasaltRock', houseX + 9.25, rimY + 0.10, lz),
      // Bamboo side handrail lashed to two grounded vertical posts
      makeReliefBox(railLen, 0.09, 0.09, 'splitBambooDeck', houseX + 7.9, (botY + topY) * 0.5 + 0.92, hz, 0, 0, -railPitch),
      makeReliefCyl(0.05, 0.06, 1.15, 6, 'tayNguyenDarkHardwood', houseX + 9.05, rimY + 0.55, hz),
      makeReliefCyl(0.05, 0.06, (topY - rimY) + 0.98, 6, 'tayNguyenDarkHardwood', houseX + 6.75, (rimY + topY + 0.95) * 0.5, hz)
    );
  }

  // 3. Nhà Rông *Cột Nêu* Ceremonial Pole (`neuX, neuZ`): stepped base collar, 4-post ritual altar fence,
  //    carved wooden hornbill/phoenix effigies (*chim kơ-tia*) & woven sunburst collar
  w16TnAtlas.push(
    makeReliefBox(1.15, 0.34, 1.15, 'volcanicBasaltRock', neuX, neuY + 0.17, neuZ),
    makeReliefCyl(0.24, 0.32, 0.65, 6, 'tayNguyenDarkHardwood', neuX, neuY + 0.62, neuZ),
    // Lower woven Thổ Cẩm bamboo sun-ring collar around mid-pole
    makeReliefCyl(0.42, 0.42, 0.16, 6, 'thoCamBrocade', neuX, neuY + 5.15, neuZ),
    // 4-post bamboo ritual altar fence (*hàng rào cúng lễ*) framing the Cột Nêu base
    makeReliefBox(2.2, 0.09, 0.09, 'splitBambooDeck', neuX, neuY + 0.85, neuZ - 1.05),
    makeReliefBox(2.2, 0.09, 0.09, 'splitBambooDeck', neuX, neuY + 0.85, neuZ + 1.05),
    makeReliefBox(0.09, 0.09, 2.2, 'splitBambooDeck', neuX - 1.05, neuY + 0.85, neuZ),
    makeReliefBox(0.09, 0.09, 2.2, 'splitBambooDeck', neuX + 1.05, neuY + 0.85, neuZ)
  );
  for (const ox of [-1.05, 1.05]) {
    for (const oz of [-1.05, 1.05]) {
      w16TnAtlas.push(makeReliefCyl(0.05, 0.06, 1.15, 5, 'tayNguyenDarkHardwood', neuX + ox, neuY + 0.55, neuZ + oz));
    }
  }
  // Twin carved wooden hornbill/phoenix effigies (*chim kơ-tia*) perched on upper Cột Nêu crossbar
  for (const bz of [-0.88, 0.88]) {
    w16TnAtlas.push(
      makeReliefBox(0.18, 0.22, 0.42, 'tayNguyenDarkHardwood', neuX, neuY + 8.82, neuZ + bz)
    );
    w16TnGold.push(
      new THREE.ConeGeometry(0.10, 0.32, 4).rotateX(bz > 0 ? Math.PI * 0.42 : -Math.PI * 0.42).translate(neuX, neuY + 8.92, neuZ + bz + (bz > 0 ? 0.24 : -0.24))
    );
  }

  // 4. Biển Hồ T'Nưng Overlook Pavilion (*Nhà Vọng Cảnh*, `pavX, pavZ`): hexagonal eave ring-beams,
  //    North & South cliff balustrades, crowning lotus spire finial, articulated basalt stair treads & highland marker
  for (let c = 0; c < 6; c++) {
    const a1 = (c / 6) * Math.PI * 2;
    const a2 = ((c + 1) / 6) * Math.PI * 2;
    const x1 = pavX + Math.cos(a1) * 3.1;
    const z1 = pavZ + Math.sin(a1) * 3.1;
    const x2 = pavX + Math.cos(a2) * 3.1;
    const z2 = pavZ + Math.sin(a2) * 3.1;
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const beamYaw = Math.atan2(x2 - x1, z2 - z1);
    w16TnAtlas.push(
      makeReliefBox(0.18, 0.22, 3.15, 'tayNguyenDarkHardwood', mx, pavY + 3.78, mz, beamYaw)
    );
  }
  w16TnAtlas.push(
    // Full North & South promontory cliff timber balustrades + 4 corner newel posts
    makeReliefBox(9.0, 0.92, 0.14, 'tayNguyenDarkHardwood', pavX, pavY + 0.62, pavZ - 4.45),
    makeReliefBox(9.0, 0.92, 0.14, 'tayNguyenDarkHardwood', pavX, pavY + 0.62, pavZ + 4.45),
    makeReliefCyl(0.09, 0.10, 1.15, 5, 'tayNguyenDarkHardwood', pavX - 4.5, pavY + 0.72, pavZ - 4.45),
    makeReliefCyl(0.09, 0.10, 1.15, 5, 'tayNguyenDarkHardwood', pavX + 4.5, pavY + 0.72, pavZ - 4.45),
    makeReliefCyl(0.09, 0.10, 1.15, 5, 'tayNguyenDarkHardwood', pavX - 4.5, pavY + 0.72, pavZ + 4.45),
    makeReliefCyl(0.09, 0.10, 1.15, 5, 'tayNguyenDarkHardwood', pavX + 4.5, pavY + 0.72, pavZ + 4.45),
    // Grounded basalt pedestal supporting the Wave 5 West Sunset Deck brass compass disc (eliminating floating disc!)
    makeReliefCyl(0.28, 0.34, 0.92, 5, 'volcanicBasaltRock', wsX + 2.4, wsY + 0.54, wsZ - 2.4),
    // Highland elevation viewpoint stone-and-timber marker (Pleiku–Langbiang ridge)
    makeReliefBox(0.78, 0.42, 0.78, 'volcanicBasaltRock', pavX + 3.6, pavY + 0.35, pavZ - 3.8),
    makeReliefBox(0.46, 1.25, 0.24, 'tayNguyenDarkHardwood', pavX + 3.6, pavY + 1.15, pavZ - 3.8)
  );
  // Crowning lotus-spire finial atop hexagonal Biển Hồ Overlook Pavilion roof
  w16TnGold.push(
    new THREE.CylinderGeometry(0.04, 0.24, 1.05, 6).translate(pavX, pavY + 7.65, pavZ)
  );
  // 6 articulated stepped volcanic-basalt stair treads along the descending promontory staircase
  for (let st = 0; st < 6; st++) {
    const t = (st + 0.5) / 6;
    const sx = THREE.MathUtils.lerp(pavX - 4.4, pavX - 9.2, t);
    const sy = THREE.MathUtils.lerp(pavY + 0.05, lakeY + 0.72, t);
    w16TnAtlas.push(makeReliefBox(0.75, 0.24, 2.55, 'volcanicBasaltRock', sx, sy + 0.18, pavZ));
  }

  const w16TnAtlasMesh = createMergedMesh('BienHoWave16Atlas', w16TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w16TnAtlasMesh) group.add(w16TnAtlasMesh);
  const w16TnGoldMesh = createMergedMesh('BienHoWave16Gold', w16TnGold, ctx.materials.gold, false, false);
  if (w16TnGoldMesh) group.add(w16TnGoldMesh);

  // ==========================================================================
  // WAVE 22 REAL-PHOTO DETAIL UPGRADES (Nhà Rông Courtyard & Biển Hồ T'Nưng):
  // 1. Nhà Rông Gong Festival courtyard fire-pit (stone ring, crossed firewood
  //    logs, glowing embers) + clustered *chóe rượu cần* stoneware rice-wine
  //    jars with arched bamboo drinking straws (*cần hút*).
  // 2. Biển Hồ T'Nưng lakeside pine-trail carved basalt stone benches &
  //    terrain-following timber-and-stone guardrails.
  // (castShadow = false, zero new materials, crisp 4-7 seg primitives)
  // ==========================================================================
  const w22TnAtlas: THREE.BufferGeometry[] = [];
  const w22TnEmber: THREE.BufferGeometry[] = [];

  // 1A. Nhà Rông Courtyard Gong Festival Fire-Pit (*bếp lửa lễ hội Cồng Chiêng*) at (arX, arZ)
  const fpY = arY + 0.22;
  for (let s = 0; s < 8; s++) {
    const ang = (s / 8) * Math.PI * 2;
    w22TnAtlas.push(
      makeReliefCyl(0.16, 0.20, 0.28, 6, 'volcanicBasaltRock', arX + Math.cos(ang) * 0.88, fpY + 0.14, arZ + Math.sin(ang) * 0.88)
    );
  }
  // 6 crossed charred hardwood firewood logs stacked over glowing festival hearth
  for (let l = 0; l < 6; l++) {
    const ang = (l / 6) * Math.PI * 2 + 0.2;
    const log = remapRelief(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 5), 'tayNguyenDarkHardwood');
    log.rotateZ(0.88);
    log.rotateY(ang);
    log.translate(arX + Math.cos(ang) * 0.24, fpY + 0.34, arZ + Math.sin(ang) * 0.24);
    w22TnAtlas.push(log);
  }
  // Glowing ember bed & twin flame-core cones reusing existing emberMat
  const fpEmberBed = new THREE.SphereGeometry(0.52, 6, 5);
  fpEmberBed.scale(1.15, 0.36, 1.15);
  fpEmberBed.translate(arX, fpY + 0.16, arZ);
  w22TnEmber.push(
    fpEmberBed,
    new THREE.ConeGeometry(0.24, 0.56, 5).translate(arX, fpY + 0.44, arZ),
    new THREE.ConeGeometry(0.16, 0.42, 5).translate(arX + 0.14, fpY + 0.38, arZ - 0.10)
  );

  // 1B. Clustered festival *chóe rượu cần* stoneware rice-wine jars with bamboo stakes & curved drinking straws
  const festivalJars: Array<[number, number, number, number]> = [
    [arX - 2.0, arZ + 1.5, 1.0, 3],
    [arX - 2.55, arZ + 0.9, 0.88, 2],
    [arX - 1.45, arZ + 1.95, 0.92, 2],
    [arX - 2.15, arZ - 1.75, 0.96, 3]
  ];
  for (const [jx, jz, js, strawCount] of festivalJars) {
    const jarPts = [
      new THREE.Vector2(0.15 * js, 0.0),
      new THREE.Vector2(0.28 * js, 0.30 * js),
      new THREE.Vector2(0.30 * js, 0.52 * js),
      new THREE.Vector2(0.17 * js, 0.72 * js),
      new THREE.Vector2(0.21 * js, 0.82 * js)
    ];
    const jar = remapRelief(new THREE.LatheGeometry(jarPts, 7), 'ruouCanStoneware');
    jar.translate(jx, fpY + 0.06, jz);
    w22TnAtlas.push(
      jar,
      // Woven bamboo base collar & lashing stake anchoring the wine jar
      makeReliefCyl(0.20 * js, 0.22 * js, 0.08, 6, 'splitBambooDeck', jx, fpY + 0.04, jz),
      makeReliefCyl(0.035, 0.045, 1.15 * js, 5, 'tayNguyenDarkHardwood', jx - 0.24 * js, fpY + 0.56 * js, jz)
    );
    for (let st = 0; st < strawCount; st++) {
      const ang = (st / strawCount) * Math.PI * 2 + 0.35;
      const strawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(jx, fpY + 0.84 * js, jz),
        new THREE.Vector3(jx + Math.cos(ang) * 0.26, fpY + 1.32 * js, jz + Math.sin(ang) * 0.26),
        new THREE.Vector3(jx + Math.cos(ang) * 0.58, fpY + 1.12 * js, jz + Math.sin(ang) * 0.58)
      ]);
      w22TnAtlas.push(remapRelief(new THREE.TubeGeometry(strawCurve, 5, 0.016, 4, false), 'splitBambooDeck'));
    }
  }
  // Add curved bamboo drinking straws (*cần hút*) to the 5 existing festival hitching-rail wine jars (arZ + 3.4)
  for (let fj = 0; fj < 5; fj++) {
    const fx = arX - 3.6 + fj * 0.6;
    const fz = arZ + 3.4;
    const ang = -Math.PI * 0.5 + (fj - 2) * 0.16;
    const strawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx, arY + 0.76, fz),
      new THREE.Vector3(fx + Math.cos(ang) * 0.22, arY + 1.24, fz + Math.sin(ang) * 0.22),
      new THREE.Vector3(fx + Math.cos(ang) * 0.52, arY + 1.06, fz + Math.sin(ang) * 0.52)
    ]);
    w22TnAtlas.push(remapRelief(new THREE.TubeGeometry(strawCurve, 5, 0.015, 4, false), 'splitBambooDeck'));
  }

  // 2A. Biển Hồ T'Nưng Lakeside Pine-Trail Carved Basalt Stone Benches (*ghế đá bazan ven hồ*)
  const bienHoStoneBenches: Array<[number, number, number]> = [
    [pavX + 10.8, pavZ + 1.8, 0.0],     // Eastern pine approach trail facing south
    [pavX + 5.6, pavZ - 7.8, -1.22],    // North rim pine trail facing sapphire crater lake
    [pavX + 7.8, pavZ - 11.6, -1.30],   // North rim pine trail approaching Pine Lookout
    [pavX + 2.8, pavZ + 6.4, 1.38]      // South-east rim pine verge facing crater lake
  ];
  for (const [bx, bz, bYaw] of bienHoStoneBenches) {
    const by = ctx.getHeight(bx, bz);
    const cosY = Math.cos(bYaw);
    const sinY = Math.sin(bYaw);
    // Twin deeply-grounded volcanic basalt pedestal legs (-0.35m into terrain slope)
    for (const side of [-0.62, 0.62]) {
      w22TnAtlas.push(
        makeReliefBox(0.24, 0.78, 0.48, 'volcanicBasaltRock', bx + cosY * side, by + 0.04, bz - sinY * side, bYaw)
      );
    }
    // Contoured stone slab seat, angled backrest & low stone armrests
    w22TnAtlas.push(
      makeReliefBox(1.78, 0.12, 0.54, 'volcanicBasaltRock', bx, by + 0.46, bz, bYaw),
      makeReliefBox(1.72, 0.36, 0.10, 'volcanicBasaltRock', bx - sinY * 0.24, by + 0.72, bz - cosY * 0.24, bYaw),
      makeReliefBox(0.10, 0.20, 0.46, 'volcanicBasaltRock', bx - cosY * 0.82, by + 0.58, bz + sinY * 0.82, bYaw),
      makeReliefBox(0.10, 0.20, 0.46, 'volcanicBasaltRock', bx + cosY * 0.82, by + 0.58, bz - sinY * 0.82, bYaw)
    );
  }

  // 2B. Biển Hồ T'Nưng Lakeside Pine-Trail Guardrails (*lan can đường thông ven hồ*)
  //     Terrain-following posts embedded -0.45m with dual horizontal top & mid rails
  const guardrailPaths: Array<Array<[number, number]>> = [
    // North crater-rim pine trail from Overlook Pavilion to Pine Lookout stairs
    [
      [pavX + 3.2, pavZ - 5.2],
      [pavX + 4.0, pavZ - 6.6],
      [pavX + 4.8, pavZ - 8.0],
      [pavX + 5.6, pavZ - 9.4],
      [pavX + 6.4, pavZ - 10.8],
      [pavX + 7.2, pavZ - 12.2]
    ],
    // South crater-rim pine verge guardrail
    [
      [pavX - 3.5, pavZ + 5.6],
      [pavX - 1.8, pavZ + 6.3],
      [pavX - 0.1, pavZ + 7.0],
      [pavX + 1.6, pavZ + 7.6],
      [pavX + 3.4, pavZ + 8.2]
    ],
    // Eastern approach trail north guardrail border
    [
      [pavX + 6.2, pavZ + 2.6],
      [pavX + 8.8, pavZ + 2.6],
      [pavX + 11.4, pavZ + 2.6],
      [pavX + 14.0, pavZ + 2.6]
    ]
  ];
  for (const pts of guardrailPaths) {
    const worldPts = pts.map(([px, pz]) => new THREE.Vector3(px, ctx.getHeight(px, pz), pz));
    for (const p of worldPts) {
      w22TnAtlas.push(
        makeReliefCyl(0.08, 0.10, 1.45, 5, 'volcanicBasaltRock', p.x, p.y + 0.275, p.z)
      );
    }
    for (let i = 0; i < worldPts.length - 1; i++) {
      const a = worldPts[i];
      const b = worldPts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const segLen = Math.hypot(dx, dy, dz);
      const horizLen = Math.max(0.001, Math.hypot(dx, dz));
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(dy, horizLen);
      for (const railH of [0.88, 0.52]) {
        const rail = remapRelief(new THREE.BoxGeometry(0.09, 0.08, segLen + 0.06), 'tayNguyenDarkHardwood');
        rail.rotateX(pitch);
        rail.rotateY(yaw);
        rail.translate((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + railH, (a.z + b.z) * 0.5);
        w22TnAtlas.push(rail);
      }
    }
  }
  // Low volcanic basalt trail edge curbs bordering the pine approach walkway
  for (let cb = 0; cb < 4; cb++) {
    const cxCurb = pavX + 7.2 + cb * 2.2;
    const cyCurb = ctx.getHeight(cxCurb, pavZ + 5.2);
    w22TnAtlas.push(makeReliefBox(2.05, 0.24, 0.26, 'volcanicBasaltRock', cxCurb, cyCurb + 0.06, pavZ + 5.2));
  }

  const w22TnAtlasMesh = createMergedMesh('BienHoWave22Atlas', w22TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w22TnAtlasMesh) group.add(w22TnAtlasMesh);
  const w22TnEmberMesh = createMergedMesh('BienHoWave22Ember', w22TnEmber, emberMat, false, false);
  if (w22TnEmberMesh) group.add(w22TnEmberMesh);

  // ==========================================================================
  // WAVE 27 REAL-PHOTO DETAIL UPGRADES (Nhà Rông Courtyard & Biển Hồ T'Nưng):
  // 1. Nhà Rông courtyard carved hourglass wooden rice mortar & pestles
  //    (*cối giã gạo* & *chày*) + woven bamboo winnowing tray (*nia*).
  // 2. Traditional Central Highlands brocade weaving loom frame (*khung cửi
  //    thổ cẩm*) with tensioned brocade cloth, warp threads, shuttle & stool.
  // 3. Biển Hồ T'Nưng lakeside overlook wooden railing bollards (promontory
  //    deck, lakeside viewing pier & eastern approach trail).
  // (castShadow = false, zero new materials, crisp 4-8 seg primitives)
  // ==========================================================================
  const w27TnAtlas: THREE.BufferGeometry[] = [];

  // 1. Nhà Rông Courtyard Carved Wooden Rice Mortar & Pestles (*cối giã gạo*)
  const w27MortX = houseX + 6.2;
  const w27MortZ = houseZ + 5.4;
  const w27MortY = ctx.getHeight(w27MortX, w27MortZ);
  const w27MortPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.15, 0.34),
    new THREE.Vector2(0.28, 0.62),
    new THREE.Vector2(0.30, 0.74),
    new THREE.Vector2(0.22, 0.74),
    new THREE.Vector2(0.16, 0.46),
    new THREE.Vector2(0.0, 0.44)
  ];
  const w27MortarGeo = remapRelief(new THREE.LatheGeometry(w27MortPts, 8), 'tayNguyenDarkHardwood');
  w27MortarGeo.translate(w27MortX, w27MortY + 0.08, w27MortZ);
  w27TnAtlas.push(
    // Grounded volcanic basalt pounding pad
    makeReliefCyl(0.68, 0.76, 0.36, 6, 'volcanicBasaltRock', w27MortX, w27MortY - 0.08, w27MortZ),
    w27MortarGeo,
    // Primary carved hardwood pestle (*chày giã gạo*) resting diagonally inside mortar bowl
    makeReliefCyl(0.048, 0.056, 1.38, 6, 'splitBambooDeck', w27MortX + 0.08, w27MortY + 0.92, w27MortZ, 0, 0, 0.24),
    // Secondary hardwood pestle leaning beside mortar on basalt pad
    makeReliefCyl(0.046, 0.054, 1.32, 6, 'tayNguyenDarkHardwood', w27MortX + 0.36, w27MortY + 0.68, w27MortZ + 0.14, 0.25, 0, -0.34),
    // Woven bamboo winnowing tray (*nia*) & husked rice mound
    makeReliefCyl(0.42, 0.36, 0.08, 6, 'wovenBambooWall', w27MortX - 0.78, w27MortY + 0.06, w27MortZ + 0.38),
    makeReliefCyl(0.06, 0.28, 0.14, 5, 'nhaRongGrassThatch', w27MortX - 0.78, w27MortY + 0.15, w27MortZ + 0.38)
  );

  // 2. Traditional Central Highlands Brocade Weaving Loom Frame (*khung cửi thổ cẩm*)
  const w27LoomX = houseX + 6.2;
  const w27LoomZ = houseZ - 6.2;
  const w27LoomY = Math.max(
    ctx.getHeight(w27LoomX, w27LoomZ),
    ctx.getHeight(w27LoomX - 1.0, w27LoomZ - 0.8),
    ctx.getHeight(w27LoomX + 1.0, w27LoomZ + 0.8)
  );
  w27TnAtlas.push(
    // Grounded basalt leveling plinth & split-bamboo weaving mat
    makeReliefBox(2.25, 0.62, 1.65, 'volcanicBasaltRock', w27LoomX, w27LoomY - 0.28, w27LoomZ),
    makeReliefBox(2.15, 0.06, 1.55, 'splitBambooDeck', w27LoomX, w27LoomY + 0.06, w27LoomZ),
    // Twin far-end anchor posts & horizontal brace
    makeReliefCyl(0.055, 0.07, 1.08, 5, 'tayNguyenDarkHardwood', w27LoomX - 0.82, w27LoomY + 0.56, w27LoomZ - 0.46),
    makeReliefCyl(0.055, 0.07, 1.08, 5, 'tayNguyenDarkHardwood', w27LoomX - 0.82, w27LoomY + 0.56, w27LoomZ + 0.46),
    makeReliefBox(0.08, 0.08, 0.96, 'tayNguyenDarkHardwood', w27LoomX - 0.82, w27LoomY + 0.32, w27LoomZ),
    // Far upper warp beam, heddle rod, beater sword (*thanh dập sợi*) & breast beam on twin pegs
    makeReliefCyl(0.042, 0.042, 1.12, 5, 'tayNguyenDarkHardwood', w27LoomX - 0.80, w27LoomY + 0.94, w27LoomZ, 0, Math.PI * 0.5, 0),
    makeReliefCyl(0.028, 0.028, 1.04, 5, 'splitBambooDeck', w27LoomX - 0.22, w27LoomY + 0.72, w27LoomZ, 0, Math.PI * 0.5, 0),
    makeReliefBox(0.07, 0.025, 1.06, 'tayNguyenDarkHardwood', w27LoomX + 0.04, w27LoomY + 0.62, w27LoomZ, 0, 0, -0.361),
    makeReliefCyl(0.04, 0.04, 1.08, 5, 'tayNguyenDarkHardwood', w27LoomX + 0.42, w27LoomY + 0.48, w27LoomZ, 0, Math.PI * 0.5, 0),
    makeReliefCyl(0.035, 0.042, 0.44, 5, 'tayNguyenDarkHardwood', w27LoomX + 0.42, w27LoomY + 0.28, w27LoomZ - 0.46),
    makeReliefCyl(0.035, 0.042, 0.44, 5, 'tayNguyenDarkHardwood', w27LoomX + 0.42, w27LoomY + 0.28, w27LoomZ + 0.46),
    // Tensioned woven brocade fabric (*thổ cẩm*) & unwoven warp threads stretched across loom
    makeReliefBox(0.68, 0.03, 0.78, 'thoCamBrocade', w27LoomX + 0.11, w27LoomY + 0.59, w27LoomZ, 0, 0, -0.361),
    makeReliefBox(0.64, 0.025, 0.76, 'wovenBambooWall', w27LoomX - 0.49, w27LoomY + 0.82, w27LoomZ, 0, 0, -0.361),
    // Low hardwood weaver's stool
    makeReliefBox(0.36, 0.06, 0.62, 'tayNguyenDarkHardwood', w27LoomX + 0.78, w27LoomY + 0.34, w27LoomZ),
    makeReliefBox(0.32, 0.28, 0.07, 'tayNguyenDarkHardwood', w27LoomX + 0.78, w27LoomY + 0.20, w27LoomZ - 0.24),
    makeReliefBox(0.32, 0.28, 0.07, 'tayNguyenDarkHardwood', w27LoomX + 0.78, w27LoomY + 0.20, w27LoomZ + 0.24),
    // Rolled finished brocade bolt, wooden shuttle (*thoi dệt*) & dye-thread spool rack
    makeReliefCyl(0.08, 0.08, 0.56, 6, 'thoCamBrocade', w27LoomX + 0.18, w27LoomY + 0.17, w27LoomZ + 0.56, 0, Math.PI * 0.5, 0),
    makeReliefBox(0.26, 0.035, 0.06, 'tayNguyenDarkHardwood', w27LoomX + 0.46, w27LoomY + 0.11, w27LoomZ + 0.54, 0.32),
    makeReliefCyl(0.03, 0.035, 0.52, 5, 'splitBambooDeck', w27LoomX - 0.62, w27LoomY + 0.33, w27LoomZ - 0.64),
    makeReliefCyl(0.03, 0.035, 0.52, 5, 'splitBambooDeck', w27LoomX - 0.18, w27LoomY + 0.33, w27LoomZ - 0.64),
    makeReliefCyl(0.022, 0.022, 0.52, 5, 'splitBambooDeck', w27LoomX - 0.40, w27LoomY + 0.54, w27LoomZ - 0.64, 0, 0, Math.PI * 0.5),
    makeReliefCyl(0.065, 0.065, 0.12, 5, 'thoCamBrocade', w27LoomX - 0.48, w27LoomY + 0.54, w27LoomZ - 0.64, 0, 0, Math.PI * 0.5),
    makeReliefCyl(0.065, 0.065, 0.12, 5, 'thoCamBrocade', w27LoomX - 0.32, w27LoomY + 0.54, w27LoomZ - 0.64, 0, 0, Math.PI * 0.5)
  );

  // 3. Biển Hồ T'Nưng Lakeside Overlook Wooden Railing Bollards
  // 3A. Promontory Overlook Deck perimeter bollards (West lakeside edge flanking stair + North & South cliff edges)
  const w27DeckBollards: Array<[number, number]> = [
    [pavX - 4.62, pavZ - 3.6], [pavX - 4.62, pavZ - 2.0],
    [pavX - 4.62, pavZ + 2.0], [pavX - 4.62, pavZ + 3.6],
    [pavX - 2.7, pavZ - 4.45], [pavX - 0.9, pavZ - 4.45], [pavX + 0.9, pavZ - 4.45], [pavX + 2.7, pavZ - 4.45],
    [pavX - 2.7, pavZ + 4.45], [pavX - 0.9, pavZ + 4.45], [pavX + 0.9, pavZ + 4.45], [pavX + 2.7, pavZ + 4.45]
  ];
  for (const [w27Bx, w27Bz] of w27DeckBollards) {
    w27TnAtlas.push(
      makeReliefBox(0.24, 0.16, 0.24, 'volcanicBasaltRock', w27Bx, pavY + 0.34, w27Bz),
      makeReliefCyl(0.085, 0.10, 0.92, 4, 'tayNguyenDarkHardwood', w27Bx, pavY + 0.80, w27Bz, Math.PI * 0.25),
      makeReliefCyl(0.02, 0.12, 0.14, 4, 'tayNguyenDarkHardwood', w27Bx, pavY + 1.32, w27Bz, Math.PI * 0.25)
    );
  }
  w27TnAtlas.push(
    // Continuous molded hardwood top cap rails along promontory deck rim
    makeReliefBox(0.16, 0.08, 2.85, 'tayNguyenDarkHardwood', pavX - 4.62, pavY + 1.12, pavZ - 3.12),
    makeReliefBox(0.16, 0.08, 2.85, 'tayNguyenDarkHardwood', pavX - 4.62, pavY + 1.12, pavZ + 3.12),
    makeReliefBox(9.12, 0.08, 0.16, 'tayNguyenDarkHardwood', pavX, pavY + 1.12, pavZ - 4.45),
    makeReliefBox(9.12, 0.08, 0.16, 'tayNguyenDarkHardwood', pavX, pavY + 1.12, pavZ + 4.45)
  );

  // 3B. Lakeside Viewing Pier wooden railing bollards & mid-rails
  for (const w27PxOff of [-13.4, -11.95, -10.5, -9.05, -7.6]) {
    for (const w27PzOff of [-1.5, 1.5]) {
      w27TnAtlas.push(
        makeReliefCyl(0.08, 0.095, 1.02, 4, 'tayNguyenDarkHardwood', pavX + w27PxOff, lakeY + 1.24, pavZ + w27PzOff, Math.PI * 0.25),
        makeReliefCyl(0.02, 0.11, 0.13, 4, 'tayNguyenDarkHardwood', pavX + w27PxOff, lakeY + 1.81, pavZ + w27PzOff, Math.PI * 0.25)
      );
    }
  }
  for (const w27EndZ of [-0.72, 0.72]) {
    w27TnAtlas.push(
      makeReliefCyl(0.08, 0.095, 1.02, 4, 'tayNguyenDarkHardwood', pavX - 13.4, lakeY + 1.24, pavZ + w27EndZ, Math.PI * 0.25),
      makeReliefCyl(0.02, 0.11, 0.13, 4, 'tayNguyenDarkHardwood', pavX - 13.4, lakeY + 1.81, pavZ + w27EndZ, Math.PI * 0.25)
    );
  }
  w27TnAtlas.push(
    makeReliefBox(6.2, 0.07, 0.07, 'tayNguyenDarkHardwood', pavX - 10.5, lakeY + 1.16, pavZ - 1.5),
    makeReliefBox(6.2, 0.07, 0.07, 'tayNguyenDarkHardwood', pavX - 10.5, lakeY + 1.16, pavZ + 1.5)
  );

  // 3C. Eastern Rim Approach rustic wooden trail bollards (embedded -0.45m into terrain)
  const w27ApproachPts = [pavX + 5.8, pavX + 7.8, pavX + 9.8, pavX + 11.8].map(
    (ax) => new THREE.Vector3(ax, ctx.getHeight(ax, pavZ + 5.0), pavZ + 5.0)
  );
  for (const w27Ap of w27ApproachPts) {
    w27TnAtlas.push(
      makeReliefCyl(0.085, 0.105, 1.48, 4, 'tayNguyenDarkHardwood', w27Ap.x, w27Ap.y + 0.29, w27Ap.z, Math.PI * 0.25),
      makeReliefCyl(0.02, 0.12, 0.13, 4, 'tayNguyenDarkHardwood', w27Ap.x, w27Ap.y + 1.09, w27Ap.z, Math.PI * 0.25)
    );
  }
  for (let w27Ai = 0; w27Ai < w27ApproachPts.length - 1; w27Ai++) {
    const w27A = w27ApproachPts[w27Ai];
    const w27B = w27ApproachPts[w27Ai + 1];
    const w27Dx = w27B.x - w27A.x;
    const w27Dy = w27B.y - w27A.y;
    const w27Len = Math.hypot(w27Dx, w27Dy);
    const w27Pitch = Math.atan2(w27Dy, w27Dx);
    w27TnAtlas.push(
      makeReliefBox(w27Len + 0.06, 0.08, 0.08, 'tayNguyenDarkHardwood', (w27A.x + w27B.x) * 0.5, (w27A.y + w27B.y) * 0.5 + 0.84, w27A.z, 0, 0, w27Pitch)
    );
  }

  // Round 4 Focal Upgrade: Nhà Rông Gong Festival Bonfire Circle & Carved Totem Pillars + 2 Moored Highland Dugout Canoes (*Thuyền Độc Mộc*)
  const gfX = houseX;
  const gfZ = houseZ + 12.2;
  const gfY = ctx.getHeight(gfX, gfZ);
  // Basalt stone fire-ring & 4 carved ceremonial totem pillars (*Cột Lễ Hội Cồng Chiêng*)
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    w27TnAtlas.push(
      makeReliefBox(0.65, 0.36, 0.48, 'volcanicBasaltRock', gfX + Math.cos(a) * 1.85, gfY + 0.16, gfZ + Math.sin(a) * 1.85, a)
    );
  }
  for (let t = 0; t < 4; t++) {
    const ta = (t / 4) * Math.PI * 2 + Math.PI * 0.25;
    const tx = gfX + Math.cos(ta) * 4.4;
    const tz = gfZ + Math.sin(ta) * 4.4;
    const ty = ctx.getHeight(tx, tz);
    w27TnAtlas.push(
      makeReliefBox(0.68, 0.42, 0.68, 'volcanicBasaltRock', tx, ty + 0.16, tz),
      makeReliefCyl(0.14, 0.18, 4.6, 6, 'tayNguyenDarkHardwood', tx, ty + 2.45, tz),
      makeReliefBox(0.56, 0.95, 0.22, 'thoCamBrocade', tx, ty + 3.85, tz, ta),
      makeReliefCyl(0.04, 0.26, 0.58, 5, 'tayNguyenDarkHardwood', tx, ty + 4.95, tz)
    );
  }
  // 2 Moored Highland Dugout Canoes (*Thuyền Độc Mộc*) alongside Biển Hồ T'Nưng lakeside viewing pier
  for (const [cxOff, czOff, cyaw] of [[-11.2, -3.4, 0.18], [-9.8, 3.6, -0.22]] as Array<[number, number, number]>) {
    const canoeX = pavX + cxOff;
    const canoeZ = pavZ + czOff;
    w27TnAtlas.push(
      makeReliefBox(5.4, 0.44, 0.96, 'tayNguyenDarkHardwood', canoeX, lakeY + 0.22, canoeZ, cyaw),
      makeReliefCyl(0.06, 0.44, 0.92, 4, 'tayNguyenDarkHardwood', canoeX + Math.cos(cyaw) * 3.05, lakeY + 0.36, canoeZ - Math.sin(cyaw) * 3.05, cyaw, 0, -Math.PI * 0.45),
      makeReliefCyl(0.06, 0.44, 0.92, 4, 'tayNguyenDarkHardwood', canoeX - Math.cos(cyaw) * 3.05, lakeY + 0.36, canoeZ + Math.sin(cyaw) * 3.05, cyaw, 0, Math.PI * 0.45),
      makeReliefBox(0.28, 0.08, 0.88, 'splitBambooDeck', canoeX, lakeY + 0.46, canoeZ, cyaw)
    );
  }

  const w27TnAtlasMesh = createMergedMesh('BienHoWave27Atlas', w27TnAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w27TnAtlasMesh) group.add(w27TnAtlasMesh);

  tagMotifIds(group, [
    'HV-G01', 'HV-G02', 'HV-G04', 'HV-G05', 'HV-G06', 'HV-G07', 'HV-NEW-MT-10', 'HV-NEW-MT-12'
  ]);
  ctx.scene.add(group);
  return group;
}
