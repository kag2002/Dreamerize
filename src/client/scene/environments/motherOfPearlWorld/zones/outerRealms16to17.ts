import * as THREE from 'three';
import {
  ACADEMY_Y,
  MEKONG_CANAL_RADIUS,
  MEKONG_CANAL_X,
  MEKONG_CANAL_Z,
  MEKONG_Y,
  WATER_LEVEL_Y,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

function addGroundedWalkway(
  ctx: WorldBuildContext,
  parent: THREE.Group,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  steps: number,
  stoneMat: THREE.Material,
): void {
  const slabHeight = 1.8;
  const slabGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(3.2, slabHeight, 2.4));
  const inst = new THREE.InstancedMesh(slabGeo, stoneMat, steps);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const yaw = Math.atan2(endX - startX, endZ - startZ);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const x = startX + (endX - startX) * t;
    const z = startZ + (endZ - startZ) * t;
    const y = getTerrainHeight(x, z);
    const topY = Math.max(y, WATER_LEVEL_Y + 0.14) + 0.08;
    dummy.position.set(x, topY - slabHeight * 0.5, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

/**
 * Builds Zones 16 and 17 (Northwest Imperial Academy & Southwest Mekong Floating Market)
 * containing 4 unified whole monumental architectural landmarks (#313..#316):
 * - #313: DaiThanhMon_VanMieu_HoangKim (Grand Imperial Temple of Literature Gate Hall)
 * - #314: ThapBut_DaiNghien_HoanKiem (Monumental Stone Pen Tower & Ink-Slab Pavilion)
 * - #315: ChoNoi_NamBo_BenThuyen (Mekong Floating Market Timber Wharf & Merchant Sampans)
 * - #316: ChuaKhmer_NamBo_ThapVang (Southern Mekong 24K Golden Spire Temple)
 */
export function buildOuterRealms16to17(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const outer = new THREE.Group();
  outer.name = 'OuterRealms_Zones16to17';

  let penTipGlow: THREE.Mesh | null = null;
  let marketBoatA: THREE.Group | null = null;
  let marketBoatB: THREE.Group | null = null;
  let spireCrownOrb: THREE.Mesh | null = null;
  const boatBaseY = WATER_LEVEL_Y + 0.1;

  // Deeply grounded walkways linking Zone 9 / Zone 10 -> Zone 16, and Zone 8 / Zone 13 -> Zone 17
  addGroundedWalkway(ctx, outer, -82, -68, -102, -88, 11, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, -22, -96, -94, -96, 20, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, -104, -92, -122, -86, 8, ctx.materials.darkStonePlinth);

  addGroundedWalkway(ctx, outer, -80, 66, -102, 86, 11, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, -36, 96, -94, 92, 17, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, -104, 90, -122, 84, 8, ctx.materials.darkStonePlinth);

  // Mirror lacquer water surface for Zone 17 Mekong Floating Market Canal Basin
  const canalWater = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CircleGeometry(MEKONG_CANAL_RADIUS + 1.0, 38)),
    ctx.materials.mirrorWater,
  );
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(MEKONG_CANAL_X, WATER_LEVEL_Y, MEKONG_CANAL_Z);
  outer.add(canalWater);

  // =========================================================================
  // ZONE 16 - LANDMARK #313: DaiThanhMon_VanMieu_HoangKim
  // =========================================================================
  {
    const gx = -104;
    const gz = -100;
    const gy = ACADEMY_Y;
    ctx.registry.registerBox(gx - 9.2, gx + 9.2, gz - 6.2, gz + 6.2, 'building', 'dai_thanh_mon');

    const gate = new THREE.Group();
    gate.name = 'DaiThanhMon_VanMieu_HoangKim';
    gate.position.set(gx, gy - 0.1, gz);

    // Wide imperial academy stone terrace & triple stair approach
    const plinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(16.6, 1.25, 10.2)),
      ctx.materials.darkStonePlinth,
    );
    plinth.position.y = 0.62;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    gate.add(plinth);

    const plinthGoldBase = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(16.92, 0.14, 10.52)),
      ctx.materials.goldLeaf24K,
    );
    plinthGoldBase.position.y = 0.08;
    gate.add(plinthGoldBase);

    const nacreTrim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(16.8, 0.24, 10.4)),
      ctx.materials.nacreIridescent,
    );
    nacreTrim.position.y = 1.26;
    gate.add(nacreTrim);

    // Flanking vermilion lacquer walls leaving three grand ceremonial bays open
    for (const wx of [-6.8, 6.8]) {
      const sideWall = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 4.4, 5.4)),
        ctx.materials.vermilionLacquer,
      );
      sideWall.position.set(wx, 3.45, 0);
      sideWall.castShadow = true;
      gate.add(sideWall);

      for (const zSign of [-1, 1]) {
        const wallGoldFrame = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(1.75, 2.5, 0.1)),
          ctx.materials.goldLeaf24K,
        );
        wallGoldFrame.position.set(wx, 3.45, zSign * 2.72);
        gate.add(wallGoldFrame);

        const wallMedallion = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 16)),
          ctx.materials.nacreIridescent,
        );
        wallMedallion.rotation.x = Math.PI / 2;
        wallMedallion.position.set(wx, 3.45, zSign * 2.78);
        gate.add(wallMedallion);
      }
    }

    // Grand horizontal imperial "Dai Thanh Mon" gilded plaque over the center portal
    const plaqueFrame = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.8, 1.2, 0.32)),
      ctx.materials.rosewoodPolished,
    );
    plaqueFrame.position.set(0, 5.2, 3.4);
    gate.add(plaqueFrame);

    const plaqueGold = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.2, 0.82, 0.36)),
      ctx.materials.goldLeaf24K,
    );
    plaqueGold.position.set(0, 5.2, 3.42);
    gate.add(plaqueGold);

    // Three-bay colonnade of tall vermilion-and-gold columns
    for (const cx of [-4.6, -1.6, 1.6, 4.6]) {
      for (const cz of [-3.1, 3.1]) {
        gate.add(
          createTraditionalColumn(ctx, {
            id: `daithanh_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 1.3,
            height: 4.6,
            radius: 0.22,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Sweeping double-tier imperial crimson & abalone roofs
    gate.add(
      createCurvedRoofAssembly(ctx, {
        id: 'daithanh_lower_roof',
        width: 15.8,
        depth: 8.6,
        height: 2.1,
        eaveBaseY: 5.85,
        eaveCurveLift: 0.78,
        overhang: 1.15,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    gate.add(
      createCurvedRoofAssembly(ctx, {
        id: 'daithanh_upper_roof',
        width: 9.8,
        depth: 5.2,
        height: 1.8,
        eaveBaseY: 7.82,
        eaveCurveLift: 0.65,
        overhang: 0.85,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    outer.add(gate);
    ctx.recordAnchor('dai_thanh_mon_base', 'DaiThanhMon', gy, gy - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 16 - LANDMARK #314: ThapBut_DaiNghien_HoanKiem (Stone Pen Tower & Ink-Slab)
  // =========================================================================
  {
    const px = -126;
    const pz = -84;
    const py = ACADEMY_Y;
    ctx.registry.registerCircle(px, pz, 7.6, 'building', 'thap_but_dai_nghien');

    const penComplex = new THREE.Group();
    penComplex.name = 'ThapBut_DaiNghien_HoanKiem';
    penComplex.position.set(px, py - 0.1, pz);

    // Sculpted layered lotus rock mound supporting Thap But
    const mound1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(5.6, 6.6, 1.35, 10)),
      ctx.materials.darkStonePlinth,
    );
    mound1.position.y = 0.68;
    mound1.receiveShadow = true;
    penComplex.add(mound1);

    const mound2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(3.8, 4.9, 1.3, 9)),
      ctx.materials.rosewoodPolished,
    );
    mound2.position.y = 1.98;
    penComplex.add(mound2);

    // 5-tier tapering square stone Pen Tower (Thap But - "Ta Thanh Thien")
    const tiers: Array<[number, number, number]> = [
      [3.1, 2.3, 3.65],
      [2.6, 2.1, 5.8],
      [2.15, 1.95, 7.8],
      [1.75, 1.8, 9.6],
      [1.4, 1.65, 11.25],
    ];
    for (let i = 0; i < tiers.length; i++) {
      const [w, h, cy] = tiers[i];
      const block = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(w, h, w)),
        i % 2 === 0 ? ctx.materials.darkStonePlinth : ctx.materials.vermilionLacquer,
      );
      block.position.y = cy;
      block.castShadow = true;
      penComplex.add(block);

      const cornice = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(w + 0.45, 0.24, w + 0.45)),
        i % 2 === 0 ? ctx.materials.goldLeaf24K : ctx.materials.nacreIridescent,
      );
      cornice.position.y = cy + h * 0.5;
      penComplex.add(cornice);
    }

    // Iconic upturned celestial brush-pen nib (Ngoi But) gleaming at the summit
    const brushCollar = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.68, 0.82, 0.85, 8)),
      ctx.materials.goldLeaf24K,
    );
    brushCollar.position.y = 12.6;
    penComplex.add(brushCollar);

    const brushNib = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(0.74, 3.1, 10)),
      ctx.materials.lanternAmberGlow,
    );
    brushNib.position.y = 14.55;
    penComplex.add(brushNib);
    penTipGlow = brushNib;

    // Companion Imperial Ink-Slab Gate (Dai Nghien) perched beside the tower plinth
    const inkGate = new THREE.Group();
    inkGate.position.set(5.4, 0, 2.6);
    for (const sx of [-1.4, 1.4]) {
      const pillar = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.55, 3.4, 0.55)),
        ctx.materials.darkStonePlinth,
      );
      pillar.position.set(sx, 1.7, 0);
      inkGate.add(pillar);
    }
    const lintel = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.8, 0.48, 0.85)),
      ctx.materials.goldLeaf24K,
    );
    lintel.position.y = 3.55;
    inkGate.add(lintel);

    const inkSlab = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(1.1, 12, 10)),
      ctx.materials.nacreIridescent,
    );
    inkSlab.scale.set(1.25, 0.52, 0.92);
    inkSlab.position.y = 4.25;
    inkGate.add(inkSlab);

    penComplex.add(inkGate);

    outer.add(penComplex);
    ctx.recordAnchor('thap_but_base', 'ThapButDaiNghien', py, py - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 17 - LANDMARK #315: ChoNoi_NamBo_BenThuyen (Mekong Floating Market Wharf & Sampans)
  // =========================================================================
  {
    const mx = -102;
    const mz = 92;
    const my = MEKONG_Y;
    ctx.registry.registerBox(mx - 8.2, mx + 8.2, mz - 5.5, mz + 6.5, 'building', 'cho_noi_nam_bo');

    const market = new THREE.Group();
    market.name = 'ChoNoi_NamBo_BenThuyen';
    market.position.set(mx, my - 0.1, mz);

    // Timber market wharf deck & stone river-wall embankment with gilded lacquer & nacre inlay trims
    const wharfBase = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.8, 1.45, 7.6)),
      ctx.materials.darkStonePlinth,
    );
    wharfBase.position.y = 0.25;
    wharfBase.receiveShadow = true;
    market.add(wharfBase);

    const wharfNacreBand = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.94, 0.24, 7.74)),
      ctx.materials.nacreIridescent,
    );
    wharfNacreBand.position.y = 0.55;
    market.add(wharfNacreBand);

    const wharfGoldCornice = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.34, 0.11, 8.14)),
      ctx.materials.goldLeaf24K,
    );
    wharfGoldCornice.position.y = 0.92;
    market.add(wharfGoldCornice);

    const timberDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.2, 0.28, 8.0)),
      ctx.materials.rosewoodPolished,
    );
    timberDeck.position.y = 1.05;
    market.add(timberDeck);

    // Wooden pier jetty stepping south into the Mekong Floating Market canal
    const jetty = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.4, 0.35, 7.4)),
      ctx.materials.rosewoodPolished,
    );
    jetty.position.set(0, 0.72, 7.2);
    market.add(jetty);

    for (const jx of [-1.7, 1.7]) {
      for (const jz of [5.0, 8.0, 10.4]) {
        const pile = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.18, 0.22, 3.2, 8)),
          ctx.materials.darkStonePlinth,
        );
        pile.position.set(jx, -0.9, jz);
        market.add(pile);
      }
    }

    // Open-air riverside market colonnade & glowing hanging silk lanterns
    for (const cx of [-5.4, -1.8, 1.8, 5.4]) {
      for (const cz of [-2.8, 2.8]) {
        market.add(
          createTraditionalColumn(ctx, {
            id: `chonoi_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 1.15,
            height: 4.1,
            radius: 0.19,
            shaftMaterial: ctx.materials.rosewoodPolished,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    for (const lx of [-3.6, 0, 3.6]) {
      const lantern = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 10, 8)),
        ctx.materials.lanternAmberGlow,
      );
      lantern.position.set(lx, 4.65, 3.35);
      market.add(lantern);
    }

    market.add(
      createCurvedRoofAssembly(ctx, {
        id: 'chonoi_wharf_roof',
        width: 13.4,
        depth: 7.4,
        height: 1.95,
        eaveBaseY: 5.2,
        eaveCurveLift: 0.68,
        overhang: 1.0,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    // Pair of moored Mekong Wooden Merchant Sampans with bamboo market poles (Cay Beo)
    const buildSampan = (xOff: number, zOff: number, yaw: number): THREE.Group => {
      const boat = new THREE.Group();
      boat.position.set(xOff, boatBaseY - (my - 0.1), zOff);
      boat.rotation.y = yaw;

      const hull = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(6.8, 0.85, 2.15)),
        ctx.materials.rosewoodPolished,
      );
      hull.position.y = 0.32;
      boat.add(hull);

      const trim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(7.2, 0.18, 2.28)),
        ctx.materials.goldLeaf24K,
      );
      trim.position.y = 0.76;
      boat.add(trim);

      const canopy = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.15, 1.15, 3.4, 10, 1, false, 0, Math.PI)),
        ctx.materials.nacreIridescent,
      );
      canopy.rotation.z = Math.PI / 2;
      canopy.rotation.y = Math.PI / 2;
      canopy.position.set(-0.6, 0.88, 0);
      boat.add(canopy);

      // Iconic tall bamboo pole (Cay Beo) hanging golden produce orb
      const pole = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6)),
        ctx.materials.goldLeaf24K,
      );
      pole.position.set(2.4, 2.6, 0);
      pole.rotation.z = -0.18;
      boat.add(pole);

      const fruitLantern = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.SphereGeometry(0.36, 10, 8)),
        ctx.materials.lanternAmberGlow,
      );
      fruitLantern.position.set(2.85, 4.55, 0);
      boat.add(fruitLantern);

      return boat;
    };

    marketBoatA = buildSampan(-4.5, 13.5, 0.35);
    marketBoatB = buildSampan(3.8, 16.5, -0.42);
    marketBoatA.userData.animated = true;
    marketBoatB.userData.animated = true;
    market.add(marketBoatA);
    market.add(marketBoatB);

    outer.add(market);
    ctx.recordAnchor('cho_noi_nam_bo_base', 'ChoNoiNamBo', my, my - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 17 - LANDMARK #316: ChuaKhmer_NamBo_ThapVang (Southern Golden Spire Temple)
  // =========================================================================
  {
    const sx = -126;
    const sz = 82;
    const sy = MEKONG_Y;
    ctx.registry.registerBox(sx - 8.4, sx + 8.4, sz - 7.4, sz + 7.4, 'building', 'chua_thap_vang_nam_bo');

    const temple = new THREE.Group();
    temple.name = 'ChuaKhmer_NamBo_ThapVang';
    temple.position.set(sx, sy - 0.1, sz);
    temple.rotation.y = 1.65;

    // Two-tier carved stone sanctuary base
    const base1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.8, 1.15, 11.4)),
      ctx.materials.darkStonePlinth,
    );
    base1.position.y = 0.58;
    base1.receiveShadow = true;
    base1.castShadow = true;
    temple.add(base1);

    const base2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.4, 0.72, 9.2)),
      ctx.materials.goldLeaf24K,
    );
    base2.position.y = 1.5;
    temple.add(base2);

    // Vermilion & gold-trimmed sanctuary hall
    const hall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.8, 4.2, 6.4)),
      ctx.materials.vermilionLacquer,
    );
    hall.position.y = 3.92;
    hall.castShadow = true;
    temple.add(hall);

    // Ornate golden doorway arch, recessed dark-lacquer threshold & carved side pilasters
    const portal = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.1, 3.3, 0.38)),
      ctx.materials.goldLeaf24K,
    );
    portal.position.set(0, 3.52, 3.22);
    temple.add(portal);

    const portalRecess = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(2.15, 2.7, 0.16)),
      ctx.materials.rosewoodPolished,
    );
    portalRecess.position.set(0, 3.28, 3.38);
    temple.add(portalRecess);

    const portalPediment = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(1.85, 1.25, 4)),
      ctx.materials.nacreIridescent,
    );
    portalPediment.rotation.y = Math.PI / 4;
    portalPediment.scale.set(1.1, 1.0, 0.28);
    portalPediment.position.set(0, 5.45, 3.32);
    temple.add(portalPediment);

    // Decorative golden wall framing & mother-of-pearl plaques on side walls
    for (const side of [-1, 1]) {
      const sideFrame = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.18, 2.6, 4.2)),
        ctx.materials.goldLeaf24K,
      );
      sideFrame.position.set(side * 3.95, 3.9, 0);
      temple.add(sideFrame);

      const sidePlaque = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.12, 1.8, 3.2)),
        ctx.materials.nacreIridescent,
      );
      sidePlaque.position.set(side * 4.02, 3.9, 0);
      temple.add(sidePlaque);
    }

    for (const nx of [-2.2, 2.2]) {
      const nagaRail = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.45, 1.35, 3.6)),
        ctx.materials.goldLeaf24K,
      );
      nagaRail.position.set(nx, 1.2, 5.2);
      nagaRail.rotation.x = 0.35;
      temple.add(nagaRail);

      const nagaCrest = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.ConeGeometry(0.55, 1.45, 6)),
        ctx.materials.nacreIridescent,
      );
      nagaCrest.position.set(nx, 1.85, 6.75);
      temple.add(nagaCrest);
    }

    // Perimeter gilded columns
    for (const cx of [-4.6, -1.6, 1.6, 4.6]) {
      for (const cz of [-3.7, 3.7]) {
        temple.add(
          createTraditionalColumn(ctx, {
            id: `khmer_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 1.85,
            height: 4.3,
            radius: 0.19,
            shaftMaterial: ctx.materials.goldLeaf24K,
            accentMaterial: ctx.materials.nacreIridescent,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Double sweeping roof assembly crowned by a multi-tier 24K golden Mekong spire (Thap Vang)
    temple.add(
      createCurvedRoofAssembly(ctx, {
        id: 'khmer_lower_roof',
        width: 11.4,
        depth: 9.2,
        height: 2.0,
        eaveBaseY: 6.1,
        eaveCurveLift: 0.85,
        overhang: 1.15,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    const spireTiers: Array<[number, number, number]> = [
      [2.6, 1.65, 8.75],
      [1.85, 1.5, 10.25],
      [1.2, 1.4, 11.65],
      [0.65, 2.3, 13.4],
    ];
    for (let i = 0; i < spireTiers.length; i++) {
      const [rad, h, y] = spireTiers[i];
      const cone = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.ConeGeometry(rad, h, 8)),
        i % 2 === 0 ? ctx.materials.goldLeaf24K : ctx.materials.nacreIridescent,
      );
      cone.position.y = y;
      cone.castShadow = true;
      temple.add(cone);
    }

    const crownOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    crownOrb.position.y = 14.85;
    temple.add(crownOrb);
    crownOrb.userData.animated = true;
    spireCrownOrb = crownOrb;

    outer.add(temple);
    ctx.recordAnchor('chua_thap_vang_base', 'ChuaKhmerThapVang', sy, sy - 0.1, 'downward');
  }

  parent.add(outer);

  return {
    update: (_delta: number, elapsed: number) => {
      if (penTipGlow) {
        const s = 1.0 + Math.sin(elapsed * 2.1) * 0.05;
        penTipGlow.scale.set(s, 1.0, s);
      }
      if (marketBoatA) {
        marketBoatA.position.y = boatBaseY - (MEKONG_Y - 0.1) + Math.sin(elapsed * 1.25) * 0.11;
        marketBoatA.rotation.z = Math.sin(elapsed * 0.9) * 0.028;
      }
      if (marketBoatB) {
        marketBoatB.position.y =
          boatBaseY - (MEKONG_Y - 0.1) + Math.cos(elapsed * 1.15 + 1.1) * 0.12;
        marketBoatB.rotation.z = Math.cos(elapsed * 0.85) * 0.025;
      }
      if (spireCrownOrb) {
        spireCrownOrb.scale.setScalar(1.0 + Math.sin(elapsed * 2.4) * 0.08);
      }
    },
  };
}
