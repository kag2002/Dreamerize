import * as THREE from 'three';
import {
  COVE_CENTER_X,
  COVE_CENTER_Z,
  COVE_RADIUS,
  CRAFT_VILLAGE_CENTER_X,
  CRAFT_VILLAGE_CENTER_Z,
  CRAFT_VILLAGE_Y,
  KHUE_VAN_CENTER_X,
  KHUE_VAN_CENTER_Z,
  KHUE_VAN_TERRACE_Y,
  PAGODA_CENTER_X,
  PAGODA_CENTER_Z,
  PAGODA_TERRACE_Y,
  WATER_LEVEL_Y,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

/**
 * Helper to lay a gently curved stone & rosewood connecting avenue between two
 * realm points so players can visually navigate from the inner core to Zones 6..9.
 */
function addConnectingPathway(
  ctx: WorldBuildContext,
  parent: THREE.Group,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  steps: number,
  stoneMat: THREE.Material,
): void {
  const slabGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(2.8, 0.14, 2.2));
  const inst = new THREE.InstancedMesh(slabGeo, stoneMat, steps);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const yaw = Math.atan2(endX - startX, endZ - startZ);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const x = startX + (endX - startX) * t;
    const z = startZ + (endZ - startZ) * t;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, Math.max(y, WATER_LEVEL_Y + 0.1) + 0.02, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

/**
 * Builds the 4 monumental outer realms (Zones 6..9) and their 8 unified whole
 * architectural landmarks (each multi-part composition strictly counted as 1):
 * - Zone 6 (NE): BaoThap_CuuPhamLienHoa (9-tier lotus pagoda) & CauDa_ThanhLongKhamOc
 * - Zone 7 (SE): NhaBaoTang_LangNgheChuonNgo (5-bay exhibition hall) & LauChuong_SonSonThepVang
 * - Zone 8 (SW): CauNgoi_ThanhToanKhamTrai (covered tile bridge) & ThuyenRong_NguDungHoangGia
 * - Zone 9 (NW): KhueVanCac_KhamOc (iconic sunburst pavilion) & BinhPhong_LongMaTuTru
 */
export function buildOuterRealms6to9(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const outerGroup = new THREE.Group();
  outerGroup.name = 'ExpandedOuterRealms_Zones6to9';

  let swingingBell: THREE.Group | null = null;
  let dragonBarge: THREE.Group | null = null;
  const bargeBaseY = WATER_LEVEL_Y + 0.14;

  // Connecting rosewood-stone walkways radiating from the 5 inner realms to Zones 6..9
  addConnectingPathway(ctx, outerGroup, 18, -32, 44, -36, 9, ctx.materials.darkStonePlinth);
  addConnectingPathway(ctx, outerGroup, 42, -12, 62, -38, 10, ctx.materials.darkStonePlinth);
  addConnectingPathway(ctx, outerGroup, 44, 18, 62, 44, 10, ctx.materials.darkStonePlinth);
  addConnectingPathway(ctx, outerGroup, 12, 48, 52, 52, 13, ctx.materials.darkStonePlinth);
  addConnectingPathway(ctx, outerGroup, -12, 48, -46, 52, 11, ctx.materials.darkStonePlinth);
  addConnectingPathway(ctx, outerGroup, -44, -18, -58, -42, 9, ctx.materials.darkStonePlinth);
  addConnectingPathway(ctx, outerGroup, -18, -34, -52, -46, 11, ctx.materials.darkStonePlinth);

  // =========================================================================
  // ZONE 6 (NE): BAO THAP CUU PHAM LIEN HOA & CAU DA THANH LONG
  // =========================================================================
  {
    const z6 = new THREE.Group();
    z6.name = 'Zone6_NineTierPagodaRealm';

    // 1. Unified Landmark: BaoThap_CuuPhamLienHoa (9-story octagonal lotus pagoda)
    const px = PAGODA_CENTER_X;
    const pz = PAGODA_CENTER_Z;
    const py = PAGODA_TERRACE_Y;
    ctx.registry.registerCircle(px, pz, 9.2, 'building', 'bao_thap_cuu_pham');

    const pagoda = new THREE.Group();
    pagoda.name = 'BaoThap_CuuPhamLienHoa';
    pagoda.position.set(px, py - 0.06, pz);

    // Three-tier carved stone, gilded lacquer & mother-of-pearl octagonal plinth
    for (let s = 0; s < 3; s++) {
      const rad = 7.4 - s * 1.1;
      const stepMesh = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(rad * 0.96, rad, 0.52, 8)),
        s === 1 ? ctx.materials.rosewoodPolished : ctx.materials.darkStonePlinth,
      );
      stepMesh.position.y = 0.26 + s * 0.5;
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      pagoda.add(stepMesh);

      const tierGoldRim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(rad * 0.975, rad * 0.985, 0.09, 8)),
        ctx.materials.goldLeaf24K,
      );
      tierGoldRim.position.y = 0.5 + s * 0.5;
      pagoda.add(tierGoldRim);

      if (s === 1) {
        const tierNacreBand = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(rad * 0.99, rad * 1.005, 0.22, 8)),
          ctx.materials.nacreIridescent,
        );
        tierNacreBand.position.y = 0.26 + s * 0.5;
        pagoda.add(tierNacreBand);
      }
    }

    // 9 diminishing stories with octagonal carved walls, gilded windows & curved eave roofs
    let curY = 1.5;
    for (let tier = 0; tier < 9; tier++) {
      const f = tier / 8;
      const bodyR = 3.85 * (1 - f * 0.54);
      const bodyH = 2.05 * (1 - f * 0.34);
      const eaveR = bodyR * 1.48;

      // Octagonal lacquer story shaft
      const shaft = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(bodyR * 0.96, bodyR, bodyH, 8)),
        tier % 2 === 0 ? ctx.materials.vermilionLacquer : ctx.materials.mahoganyDark,
      );
      shaft.position.y = curY + bodyH * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pagoda.add(shaft);

      // Gold collar trim ring
      const collar = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(bodyR * 1.03, bodyR * 1.03, 0.14, 8)),
        ctx.materials.goldLeaf24K,
      );
      collar.position.y = curY + bodyH * 0.94;
      pagoda.add(collar);

      // Curved flaring octagonal roof eave
      const roofCone = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.ConeGeometry(eaveR, bodyH * 0.56, 8, 1, false)),
        tier % 3 === 0 ? ctx.materials.nacreIridescent : ctx.materials.rosewoodPolished,
      );
      roofCone.position.y = curY + bodyH + bodyH * 0.22;
      roofCone.castShadow = true;
      pagoda.add(roofCone);

      // Upturned gilded corner tips on all 8 octagonal corners
      const tipGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(0.11 * (1 - f * 0.35), 0.42, 5));
      for (let c = 0; c < 8; c++) {
        const ang = (c / 8) * Math.PI * 2 + Math.PI / 8;
        const tip = new THREE.Mesh(tipGeo, ctx.materials.goldLeaf24K);
        tip.position.set(
          Math.cos(ang) * eaveR * 0.96,
          curY + bodyH + 0.08,
          Math.sin(ang) * eaveR * 0.96,
        );
        tip.rotation.z = -Math.cos(ang) * 0.45;
        tip.rotation.x = Math.sin(ang) * 0.45;
        pagoda.add(tip);
      }

      curY += bodyH + bodyH * 0.26;
    }

    // Lotus spire & luminous mother-of-pearl celestial orb at pagoda apex
    const spire = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.08, 0.28, 2.2, 8)),
      ctx.materials.goldLeaf24K,
    );
    spire.position.y = curY + 1.0;
    pagoda.add(spire);
    const orb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.45, 14, 12)),
      ctx.materials.nacreIridescent,
    );
    orb.position.y = curY + 2.25;
    pagoda.add(orb);

    z6.add(pagoda);
    ctx.recordAnchor('bao_thap_base', 'BaoThapCuuPham', py, py - 0.06, 'downward');

    // 2. Unified Landmark: CauDa_ThanhLongKhamOc (Arched Stone Bridge over Dragon Canal)
    const bx = 52;
    const bz = -40;
    ctx.registry.registerCircle(bx, bz, 6.2, 'building', 'cau_da_thanh_long');

    // Canal black-lacquer mirror water disc underneath
    const canalWater = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CircleGeometry(10.5, 28)),
      ctx.materials.mirrorWater,
    );
    canalWater.rotation.x = -Math.PI / 2;
    canalWater.position.set(bx, WATER_LEVEL_Y, bz);
    z6.add(canalWater);

    const stoneBridge = new THREE.Group();
    stoneBridge.name = 'CauDa_ThanhLongKhamOc';
    stoneBridge.position.set(bx, 0, bz);
    stoneBridge.rotation.y = Math.PI / 4; // aligns with diagonal walkway

    // Arched bridge deck segments + balustrades + lotus finials
    const spanLen = 14.4;
    const deckSegs = 12;
    for (let i = 0; i < deckSegs; i++) {
      const t0 = i / deckSegs;
      const t1 = (i + 1) / deckSegs;
      const tm = (t0 + t1) * 0.5;
      const lx = -spanLen * 0.5 + tm * spanLen;
      const ly = 0.9 + tm * 1.35 + Math.sin(tm * Math.PI) * 1.05;
      const nextY = 0.9 + t1 * 1.35 + Math.sin(t1 * Math.PI) * 1.05;
      const prevY = 0.9 + t0 * 1.35 + Math.sin(t0 * Math.PI) * 1.05;
      const pitch = Math.atan2(nextY - prevY, spanLen / deckSegs);

      const plank = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(spanLen / deckSegs + 0.14, 0.34, 4.4)),
        i % 2 === 0 ? ctx.materials.darkStonePlinth : ctx.materials.rosewoodPolished,
      );
      plank.position.set(lx, ly - 0.16, 0);
      plank.rotation.z = pitch;
      plank.receiveShadow = true;
      plank.castShadow = true;
      stoneBridge.add(plank);

      if (i % 2 === 0) {
        for (const sideZ of [-2.0, 2.0]) {
          const post = new THREE.Mesh(
            ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.14, 0.17, 1.15, 8)),
            ctx.materials.rosewoodPolished,
          );
          post.position.set(lx, ly + 0.45, sideZ);
          stoneBridge.add(post);

          const lotusBud = new THREE.Mesh(
            ctx.scope.trackGeometry(new THREE.SphereGeometry(0.18, 8, 8)),
            ctx.materials.nacreIridescent,
          );
          lotusBud.position.set(lx, ly + 1.08, sideZ);
          stoneBridge.add(lotusBud);
        }
      }
    }
    // Two bridge arch stone piers anchored into canal bed
    for (const pierX of [-3.6, 3.6]) {
      const pier = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.1, 3.8, 4.1)),
        ctx.materials.darkStonePlinth,
      );
      pier.position.set(pierX, 0.25, 0);
      stoneBridge.add(pier);
    }
    z6.add(stoneBridge);
    ctx.recordAnchor('cau_da_pier', 'CauDaThanhLong', -1.4, -1.65, 'downward');

    outerGroup.add(z6);
  }

  // =========================================================================
  // ZONE 7 (SE): CHUON NGO CRAFT MUSEUM HALL & GILDED BELL TOWER
  // =========================================================================
  {
    const z7 = new THREE.Group();
    z7.name = 'Zone7_ChuonNgoCraftVillage';

    // 3. Unified Landmark: NhaBaoTang_LangNgheChuonNgo (Grand 5-bay Heritage Hall)
    const mx = CRAFT_VILLAGE_CENTER_X + 6;
    const mz = CRAFT_VILLAGE_CENTER_Z + 4;
    const my = CRAFT_VILLAGE_Y;
    ctx.registry.registerBox(mx - 9.25, mx + 9.25, mz - 5.25, mz + 5.25, 'building', 'nha_bao_tang_chuon_ngo');

    const museum = new THREE.Group();
    museum.name = 'NhaBaoTang_LangNgheChuonNgo';
    museum.position.set(mx, my - 0.06, mz);
    museum.rotation.y = -Math.PI * 0.22;

    const plinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(17.6, 0.72, 9.6)),
      ctx.materials.darkStonePlinth,
    );
    plinth.position.y = 0.36;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    museum.add(plinth);

    // Front entry stairs
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(5.2, 0.22, 0.55)),
        ctx.materials.rosewoodPolished,
      );
      step.position.set(0, 0.11 + st * 0.22, 5.2 - st * 0.45);
      museum.add(step);
    }

    // 12 traditional carved rosewood columns forming 5 grand exhibition bays
    for (const cx of [-7.4, -4.4, -1.5, 1.5, 4.4, 7.4]) {
      for (const cz of [-3.6, 3.6]) {
        museum.add(
          createTraditionalColumn(ctx, {
            id: `museum_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 0.72,
            height: 4.5,
            radius: 0.24,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Rear lacquer display screen wall & gold-inlaid frieze
    const backWall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(15.2, 4.2, 0.36)),
      ctx.materials.mahoganyDark,
    );
    backWall.position.set(0, 2.82, -3.55);
    backWall.castShadow = true;
    museum.add(backWall);

    const friezeBand = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.8, 0.75, 0.24)),
      ctx.materials.nacreIridescent,
    );
    friezeBand.position.set(0, 4.78, 3.6);
    museum.add(friezeBand);

    // Double-tiered Vietnamese curved roof
    museum.add(
      createCurvedRoofAssembly(ctx, {
        id: 'chuon_ngo_museum_lower_roof',
        width: 16.4,
        depth: 8.6,
        height: 2.35,
        eaveBaseY: 5.15,
        eaveCurveLift: 0.78,
        overhang: 1.25,
        roofMaterial: ctx.materials.rosewoodPolished,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    museum.add(
      createCurvedRoofAssembly(ctx, {
        id: 'chuon_ngo_museum_upper_roof',
        width: 10.6,
        depth: 4.8,
        height: 1.85,
        eaveBaseY: 7.22,
        eaveCurveLift: 0.62,
        overhang: 0.85,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreFlameRed,
        includeFinials: true,
      }),
    );

    z7.add(museum);
    ctx.recordAnchor('chuon_ngo_museum_base', 'ChuonNgoMuseumHall', my, my - 0.06, 'downward');

    // 4. Unified Landmark: LauChuong_SonSonThepVang (2-Tier Bell & Drum Tower)
    const bx = CRAFT_VILLAGE_CENTER_X - 14;
    const bz = CRAFT_VILLAGE_CENTER_Z - 10;
    const by = getTerrainHeight(bx, bz);
    ctx.registry.registerCircle(bx, bz, 5.4, 'building', 'lau_chuong_son_son');

    const bellTower = new THREE.Group();
    bellTower.name = 'LauChuong_SonSonThepVang';
    bellTower.position.set(bx, by - 0.06, bz);

    const bPlinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.2, 0.8, 7.2)),
      ctx.materials.darkStonePlinth,
    );
    bPlinth.position.y = 0.4;
    bPlinth.receiveShadow = true;
    bellTower.add(bPlinth);

    for (const [cx, cz] of [
      [-2.5, -2.5],
      [2.5, -2.5],
      [-2.5, 2.5],
      [2.5, 2.5],
    ]) {
      bellTower.add(
        createTraditionalColumn(ctx, {
          id: `bell_col_${cx}_${cz}`,
          x: cx,
          z: cz,
          supportY: 0.8,
          height: 4.8,
          radius: 0.28,
          shaftMaterial: ctx.materials.vermilionLacquer,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Upper belfry timber frame + hanging gilded bronze bell (animated gently)
    const beam = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.4, 0.34, 0.36)),
      ctx.materials.mahoganyDark,
    );
    beam.position.set(0, 5.15, 0);
    bellTower.add(beam);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 5.05, 0);
    const bellChain = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8)),
      ctx.materials.goldLeaf24K,
    );
    bellChain.position.y = -0.58;
    bellPivot.add(bellChain);

    const bellBody = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.62, 1.02, 1.85, 16)),
      ctx.materials.goldLeaf24K,
    );
    bellBody.position.y = -1.95;
    bellBody.castShadow = true;
    bellPivot.add(bellBody);

    const bellRim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TorusGeometry(1.02, 0.11, 8, 16)),
      ctx.materials.nacreIridescent,
    );
    bellRim.rotation.x = Math.PI / 2;
    bellRim.position.y = -2.85;
    bellPivot.add(bellRim);

    bellTower.add(bellPivot);
    bellPivot.userData.animated = true;
    swingingBell = bellPivot;

    // Two-tier curved bell tower roofs
    bellTower.add(
      createCurvedRoofAssembly(ctx, {
        id: 'belltower_lower_roof',
        width: 6.2,
        depth: 6.2,
        height: 2.1,
        eaveBaseY: 5.55,
        eaveCurveLift: 0.72,
        overhang: 1.0,
        roofMaterial: ctx.materials.rosewoodPolished,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    // Upper pavilion drum level
    const upperBox = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.6, 2.0, 3.6)),
      ctx.materials.vermilionLacquer,
    );
    upperBox.position.y = 8.1;
    bellTower.add(upperBox);

    bellTower.add(
      createCurvedRoofAssembly(ctx, {
        id: 'belltower_upper_roof',
        width: 4.1,
        depth: 4.1,
        height: 1.9,
        eaveBaseY: 9.05,
        eaveCurveLift: 0.65,
        overhang: 0.8,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    z7.add(bellTower);
    ctx.recordAnchor('lau_chuong_base', 'LauChuongTower', by, by - 0.06, 'downward');

    outerGroup.add(z7);
  }

  // =========================================================================
  // ZONE 8 (SW): CAU NGOI THANH TOAN & THUYEN RONG NGU DUNG HOANG GIA
  // =========================================================================
  {
    const z8 = new THREE.Group();
    z8.name = 'Zone8_CoveredBridgeAndDragonCove';

    // Black lacquer mirror cove water surface
    const coveWater = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CircleGeometry(COVE_RADIUS + 1.2, 40)),
      ctx.materials.mirrorWater,
    );
    coveWater.rotation.x = -Math.PI / 2;
    coveWater.position.set(COVE_CENTER_X, WATER_LEVEL_Y, COVE_CENTER_Z);
    z8.add(coveWater);

    // 5. Unified Landmark: CauNgoi_ThanhToanKhamTrai (Iconic Vietnamese Covered Tile Bridge)
    ctx.registry.registerBox(
      COVE_CENTER_X - 10.75,
      COVE_CENTER_X + 10.75,
      COVE_CENTER_Z - 2.7,
      COVE_CENTER_Z + 2.7,
      'building',
      'cau_ngoi_thanh_toan',
    );

    const coveredBridge = new THREE.Group();
    coveredBridge.name = 'CauNgoi_ThanhToanKhamTrai';
    coveredBridge.position.set(COVE_CENTER_X, 0, COVE_CENTER_Z);

    const span = 21.0;
    const segs = 14;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const lx = -span * 0.5 + t * span;
      const ly = 0.38 + Math.sin(t * Math.PI) * 1.12;
      const deck = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(span / segs + 0.18, 0.28, 4.6)),
        ctx.materials.rosewoodPolished,
      );
      deck.position.set(lx, ly - 0.14, 0);
      deck.receiveShadow = true;
      coveredBridge.add(deck);
    }

    // Timber foundation piers + covered bridge columns + side benches
    for (const px of [-8.4, -4.2, 0, 4.2, 8.4]) {
      const t = (px + span * 0.5) / span;
      const deckY = 0.38 + Math.sin(t * Math.PI) * 1.12;
      for (const sideZ of [-2.05, 2.05]) {
        const subPier = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.22, 0.26, deckY + 1.9, 8)),
          ctx.materials.darkStonePlinth,
        );
        subPier.position.set(px, (deckY - 1.9) * 0.5, sideZ);
        coveredBridge.add(subPier);

        coveredBridge.add(
          createTraditionalColumn(ctx, {
            id: `caungoi_col_${px}_${sideZ}`,
            x: px,
            z: sideZ,
            supportY: deckY,
            height: 3.15,
            radius: 0.17,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Sweeping covered abalone-and-rosewood roof spanning the bridge
    coveredBridge.add(
      createCurvedRoofAssembly(ctx, {
        id: 'cau_ngoi_bridge_roof',
        width: 19.6,
        depth: 4.5,
        height: 2.15,
        eaveBaseY: 4.35,
        eaveCurveLift: 0.72,
        overhang: 1.05,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.vermilionLacquer,
        includeFinials: true,
      }),
    );

    z8.add(coveredBridge);
    ctx.recordAnchor('cau_ngoi_pier', 'CauNgoiThanhToan', -1.5, -1.85, 'downward');

    // 6. Unified Landmark: ThuyenRong_NguDungHoangGia (Imperial Dragon Barge at Pier)
    const bx = COVE_CENTER_X + 2.5;
    const bz = COVE_CENTER_Z + 10.5;
    ctx.registry.registerBox(bx - 6.1, bx + 6.1, bz - 2.2, bz + 2.2, 'building', 'thuyen_rong_hoang_gia');

    const barge = new THREE.Group();
    barge.name = 'ThuyenRong_NguDungHoangGia';
    barge.position.set(bx, bargeBaseY, bz);
    barge.rotation.y = 0.24;

    // Tapered gilded lacquer dragon hull
    const hullMain = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.8, 0.85, 2.7)),
      ctx.materials.vermilionLacquer,
    );
    hullMain.position.y = 0.28;
    hullMain.castShadow = true;
    barge.add(hullMain);

    const hullTrim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(9.1, 0.22, 2.86)),
      ctx.materials.goldLeaf24K,
    );
    hullTrim.position.y = 0.68;
    barge.add(hullTrim);

    // Sculpted curving Dragon Neck & Head Prow
    const prowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.1, 0.45, 0),
      new THREE.Vector3(5.3, 1.35, 0),
      new THREE.Vector3(5.8, 2.55, 0),
      new THREE.Vector3(6.35, 2.95, 0),
    ]);
    const dragonNeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TubeGeometry(prowCurve, 14, 0.34, 8, false)),
      ctx.materials.goldLeaf24K,
    );
    barge.add(dragonNeck);

    const dragonHead = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.DodecahedronGeometry(0.62, 0)),
      ctx.materials.goldLeaf24K,
    );
    dragonHead.position.set(6.5, 3.05, 0);
    dragonHead.scale.set(1.4, 0.9, 0.85);
    barge.add(dragonHead);

    // Upturned iridescent dragon tail stern
    const sternCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.1, 0.45, 0),
      new THREE.Vector3(-5.2, 1.4, 0),
      new THREE.Vector3(-5.6, 2.45, 0),
    ]);
    const dragonTail = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TubeGeometry(sternCurve, 10, 0.26, 8, false)),
      ctx.materials.nacreIridescent,
    );
    barge.add(dragonTail);

    // Imperial cabin pavilion midship
    for (const [cx, cz] of [
      [-2.1, -1.0],
      [2.1, -1.0],
      [-2.1, 1.0],
      [2.1, 1.0],
    ]) {
      const col = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.11, 0.13, 2.15, 8)),
        ctx.materials.vermilionLacquer,
      );
      col.position.set(cx, 1.75, cz);
      barge.add(col);
    }
    barge.add(
      createCurvedRoofAssembly(ctx, {
        id: 'dragon_barge_cabin_roof',
        width: 4.5,
        depth: 2.35,
        height: 1.25,
        eaveBaseY: 2.82,
        eaveCurveLift: 0.48,
        overhang: 0.55,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    z8.add(barge);
    barge.userData.animated = true;
    dragonBarge = barge;

    outerGroup.add(z8);
  }

  // =========================================================================
  // ZONE 9 (NW): KHUE VAN CAC & BINH PHONG LONG MA TU TRU
  // =========================================================================
  {
    const z9 = new THREE.Group();
    z9.name = 'Zone9_KhueVanCacScholarsRealm';

    // Square Thien Quang reflection pool in front of Khue Van Cac
    const poolX = KHUE_VAN_CENTER_X;
    const poolZ = KHUE_VAN_CENTER_Z + 12.5;
    const poolRim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(12.8, 0.36, 12.8)),
      ctx.materials.darkStonePlinth,
    );
    poolRim.position.set(poolX, KHUE_VAN_TERRACE_Y + 0.12, poolZ);
    z9.add(poolRim);

    const poolWater = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.PlaneGeometry(11.4, 11.4)),
      ctx.materials.mirrorWater,
    );
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(poolX, KHUE_VAN_TERRACE_Y + 0.32, poolZ);
    z9.add(poolWater);

    // 7. Unified Landmark: KhueVanCac_KhamOc (Iconic 2-tier Sunburst Pavilion)
    const kx = KHUE_VAN_CENTER_X;
    const kz = KHUE_VAN_CENTER_Z - 4;
    const ky = KHUE_VAN_TERRACE_Y;
    ctx.registry.registerBox(kx - 4.8, kx + 4.8, kz - 4.8, kz + 4.8, 'building', 'khue_van_cac_kham_oc');

    const khueVan = new THREE.Group();
    khueVan.name = 'KhueVanCac_KhamOc';
    khueVan.position.set(kx, ky - 0.06, kz);

    const kPlinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.8, 0.65, 8.8)),
      ctx.materials.darkStonePlinth,
    );
    kPlinth.position.y = 0.325;
    kPlinth.receiveShadow = true;
    khueVan.add(kPlinth);

    // Four monumental lower square brick-and-pearl piers
    for (const [px, pz] of [
      [-2.8, -2.8],
      [2.8, -2.8],
      [-2.8, 2.8],
      [2.8, 2.8],
    ]) {
      const pier = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.35, 3.85, 1.35)),
        ctx.materials.rosewoodPolished,
      );
      pier.position.set(px, 2.55, pz);
      pier.castShadow = true;
      khueVan.add(pier);

      const pierInlay = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.42, 0.35, 1.42)),
        ctx.materials.nacreIridescent,
      );
      pierInlay.position.set(px, 4.25, pz);
      khueVan.add(pierInlay);
    }

    // Lower deck balcony & crimson vermilion upper chamber
    const midDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.8, 0.42, 7.8)),
      ctx.materials.vermilionLacquer,
    );
    midDeck.position.y = 4.65;
    khueVan.add(midDeck);

    // Lower skirt roof eave
    khueVan.add(
      createCurvedRoofAssembly(ctx, {
        id: 'khuevan_lower_roof',
        width: 7.4,
        depth: 7.4,
        height: 1.55,
        eaveBaseY: 4.82,
        eaveCurveLift: 0.62,
        overhang: 1.1,
        roofMaterial: ctx.materials.rosewoodPolished,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: false,
      }),
    );

    const upperChamber = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.0, 2.85, 5.0)),
      ctx.materials.vermilionLacquer,
    );
    upperChamber.position.y = 6.95;
    upperChamber.castShadow = true;
    khueVan.add(upperChamber);

    // Iconic circular golden Sunburst Window (Khue Van Star) on all 4 facades
    const sunRingGeo = ctx.scope.trackGeometry(new THREE.TorusGeometry(0.92, 0.14, 10, 24));
    const sunRayGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(0.12, 0.52, 0.12));
    const sunFaces: Array<[number, number, number]> = [
      [0, 2.58, 0],
      [0, -2.58, Math.PI],
      [2.58, 0, Math.PI / 2],
      [-2.58, 0, -Math.PI / 2],
    ];
    for (const [fx, fz, rotY] of sunFaces) {
      const sunGroup = new THREE.Group();
      sunGroup.position.set(fx, 7.05, fz);
      sunGroup.rotation.y = rotY;

      const ring = new THREE.Mesh(sunRingGeo, ctx.materials.goldLeaf24K);
      sunGroup.add(ring);

      const core = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CircleGeometry(0.76, 20)),
        ctx.materials.lanternAmberGlow,
      );
      sunGroup.add(core);

      for (let r = 0; r < 8; r++) {
        const a = (r / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(sunRayGeo, ctx.materials.goldLeaf24K);
        ray.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
        ray.rotation.z = a - Math.PI / 2;
        sunGroup.add(ray);
      }
      khueVan.add(sunGroup);
    }

    // Upper sweeping double-eave curved roof
    khueVan.add(
      createCurvedRoofAssembly(ctx, {
        id: 'khuevan_upper_roof',
        width: 5.5,
        depth: 5.5,
        height: 2.35,
        eaveBaseY: 8.35,
        eaveCurveLift: 0.78,
        overhang: 1.05,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    z9.add(khueVan);
    ctx.recordAnchor('khue_van_cac_base', 'KhueVanCacPavilion', ky, ky - 0.06, 'downward');

    // 8. Unified Landmark: BinhPhong_LongMaTuTru (Monumental Imperial Spirit Screen & Four Pillars)
    const sx = KHUE_VAN_CENTER_X + 20;
    const sz = KHUE_VAN_CENTER_Z + 12;
    const sy = getTerrainHeight(sx, sz);
    ctx.registry.registerBox(sx - 5.75, sx + 5.75, sz - 2.1, sz + 2.1, 'building', 'binh_phong_long_ma');

    const spiritScreen = new THREE.Group();
    spiritScreen.name = 'BinhPhong_LongMaTuTru';
    spiritScreen.position.set(sx, sy - 0.06, sz);
    spiritScreen.rotation.y = Math.PI * 0.25;

    const sBase = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.8, 0.65, 2.2)),
      ctx.materials.darkStonePlinth,
    );
    sBase.position.y = 0.325;
    spiritScreen.add(sBase);

    const sWall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.6, 3.8, 0.75)),
      ctx.materials.rosewoodPolished,
    );
    sWall.position.y = 2.52;
    sWall.castShadow = true;
    spiritScreen.add(sWall);

    const sRelief = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.4, 2.6, 0.86)),
      ctx.materials.nacreIridescent,
    );
    sRelief.position.y = 2.58;
    spiritScreen.add(sRelief);

    spiritScreen.add(
      createCurvedRoofAssembly(ctx, {
        id: 'binh_phong_roof',
        width: 6.2,
        depth: 1.5,
        height: 1.25,
        eaveBaseY: 4.38,
        eaveCurveLift: 0.45,
        overhang: 0.6,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    // Four flanking ceremonial Tu Tru stone-and-gold pillars with lotus finials
    for (const [tx, h] of [
      [-4.6, 5.4],
      [-3.4, 4.5],
      [3.4, 4.5],
      [4.6, 5.4],
    ]) {
      const col = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.68, h, 0.68)),
        ctx.materials.rosewoodPolished,
      );
      col.position.set(tx, h * 0.5 + 0.2, 0);
      col.castShadow = true;
      spiritScreen.add(col);

      const crown = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.OctahedronGeometry(0.42, 0)),
        ctx.materials.goldLeaf24K,
      );
      crown.position.set(tx, h + 0.55, 0);
      spiritScreen.add(crown);
    }

    z9.add(spiritScreen);
    ctx.recordAnchor('binh_phong_base', 'BinhPhongLongMaTuTru', sy, sy - 0.06, 'downward');

    outerGroup.add(z9);
  }

  parent.add(outerGroup);

  return {
    update: (_delta: number, elapsed: number) => {
      if (swingingBell) {
        swingingBell.rotation.z = Math.sin(elapsed * 0.72) * 0.065;
      }
      if (dragonBarge) {
        dragonBarge.position.y = bargeBaseY + Math.sin(elapsed * 1.1) * 0.08;
        dragonBarge.rotation.z = Math.sin(elapsed * 0.85) * 0.018;
      }
    },
  };
}
