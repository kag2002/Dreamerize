import * as THREE from 'three';
import {
  CITADEL_CENTER_X,
  CITADEL_CENTER_Z,
  CITADEL_TERRACE_Y,
  OLD_QUARTER_CENTER_X,
  OLD_QUARTER_CENTER_Z,
  OLD_QUARTER_Y,
  PUPPET_POND_RADIUS,
  PUPPET_POND_X,
  PUPPET_POND_Z,
  WATER_LEVEL_Y,
  ZEN_TEMPLE_CENTER_X,
  ZEN_TEMPLE_CENTER_Z,
  ZEN_TEMPLE_Y,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

function addCardinalWalkway(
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
  const slabGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(3.0, slabHeight, 2.3));
  const inst = new THREE.InstancedMesh(slabGeo, stoneMat, steps);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const yaw = Math.atan2(endX - startX, endZ - startZ);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const x = startX + (endX - startX) * t;
    const z = startZ + (endZ - startZ) * t;
    const y = getTerrainHeight(x, z);
    const topY = Math.max(y, WATER_LEVEL_Y + 0.12) + 0.08;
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
 * Builds the 3 expanded outer cardinal realms (Zones 10..12) and their 6 unified
 * monumental Vietnamese architectural landmarks (each complete multi-part structure
 * counted strictly as 1):
 * - Zone 10 (North): NgoMon_DaiNoi_KhamOc & KyDai_CotCo_HoangThanh
 * - Zone 11 (East): HoiQuan_PhoCo_DenLong & ThuyDinh_MuaRoiNuoc
 * - Zone 12 (West): NhaBia_TienSi_VanMieu & ThienVien_TrucLam_TamBao
 */
export function buildOuterRealms10to12(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const cardinalGroup = new THREE.Group();
  cardinalGroup.name = 'ExpandedCardinalRealms_Zones10to12';

  let imperialFlag: THREE.Mesh | null = null;
  const swayingLanterns: THREE.Group[] = [];

  // Connecting stone walkways linking the inner realms & Zones 6..9 into Zones 10..12
  addCardinalWalkway(ctx, cardinalGroup, 0, -48, 0, -76, 10, ctx.materials.darkStonePlinth);
  addCardinalWalkway(ctx, cardinalGroup, 58, -66, 20, -88, 12, ctx.materials.darkStonePlinth);
  addCardinalWalkway(ctx, cardinalGroup, -56, -66, -20, -88, 12, ctx.materials.darkStonePlinth);
  addCardinalWalkway(ctx, cardinalGroup, 50, 2, 82, 0, 11, ctx.materials.darkStonePlinth);
  addCardinalWalkway(ctx, cardinalGroup, -52, -2, -82, 0, 11, ctx.materials.darkStonePlinth);

  // =========================================================================
  // ZONE 10 (NORTH): IMPERIAL CITADEL NGO MON & FLAG TOWER KY DAI
  // =========================================================================
  {
    const z10 = new THREE.Group();
    z10.name = 'Zone10_ImperialCitadelRealm';

    // 1. Unified Landmark: NgoMon_DaiNoi_KhamOc (3-arch stone citadel gate + Five-Phoenix pavilion)
    const gx = CITADEL_CENTER_X;
    const gz = CITADEL_CENTER_Z + 12; // (0, -84)
    const gy = getTerrainHeight(gx, gz);
    ctx.registry.registerBox(gx - 11.5, gx + 11.5, gz - 4.6, gz + 4.6, 'building', 'ngo_mon_dai_noi');

    const ngoMon = new THREE.Group();
    ngoMon.name = 'NgoMon_DaiNoi_KhamOc';
    ngoMon.position.set(gx, gy - 0.08, gz);

    // Massive U-shaped stone & crimson lacquer fortress bastion leaving 3 walk-through arch bays
    const pierConfigs: Array<[number, number]> = [
      [-8.8, 3.6],
      [-3.4, 2.4],
      [3.4, 2.4],
      [8.8, 3.6],
    ];
    for (const [px, pw] of pierConfigs) {
      // Stepped lacquer base plinth (Đế) with 24K gold-leaf trim
      const pierBase = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw + 0.36, 0.52, 6.56)),
        ctx.materials.darkStonePlinth,
      );
      pierBase.position.set(px, 0.26, 0);
      pierBase.receiveShadow = true;
      ngoMon.add(pierBase);

      const baseGoldTrim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw + 0.42, 0.11, 6.62)),
        ctx.materials.goldLeaf24K,
      );
      baseGoldTrim.position.set(px, 0.54, 0);
      ngoMon.add(baseGoldTrim);

      const pier = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw, 4.4, 6.2)),
        ctx.materials.darkStonePlinth,
      );
      pier.position.set(px, 2.2, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      ngoMon.add(pier);

      // Ornate vermilion lacquer & 24K gold-framed facade panels + nacre medallions (North & South)
      const panelW = Math.max(1.2, pw - 0.72);
      const medallionR = Math.min(0.58, panelW * 0.28);
      for (const zSign of [-1, 1]) {
        const goldFrame = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(panelW, 2.55, 0.12)),
          ctx.materials.goldLeaf24K,
        );
        goldFrame.position.set(px, 2.35, zSign * 3.12);
        ngoMon.add(goldFrame);

        const vermilionPanel = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(panelW - 0.24, 2.28, 0.15)),
          ctx.materials.vermilionLacquer,
        );
        vermilionPanel.position.set(px, 2.35, zSign * 3.13);
        ngoMon.add(vermilionPanel);

        const nacreMedallion = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(medallionR, medallionR, 0.08, 16)),
          ctx.materials.nacreIridescent,
        );
        nacreMedallion.rotation.x = Math.PI / 2;
        nacreMedallion.position.set(px, 2.35, zSign * 3.21);
        ngoMon.add(nacreMedallion);
      }

      const pearlTrim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw + 0.12, 0.36, 6.34)),
        ctx.materials.nacreIridescent,
      );
      pearlTrim.position.set(px, 4.18, 0);
      ngoMon.add(pearlTrim);
    }

    // Upper stone lintel deck & battlements crowning all 3 arches + gilded cornices
    const deckSlab = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(21.4, 1.05, 6.8)),
      ctx.materials.darkStonePlinth,
    );
    deckSlab.position.y = 4.92;
    deckSlab.castShadow = true;
    ngoMon.add(deckSlab);

    for (const cy of [4.44, 5.44]) {
      const deckGoldCornice = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(21.66, 0.12, 7.02)),
        ctx.materials.goldLeaf24K,
      );
      deckGoldCornice.position.y = cy;
      ngoMon.add(deckGoldCornice);
    }

    // Gilded imperial horizontal front signboard plaque ("NGO MON") crowning the central arch
    const ngoMonPlaqueFrame = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.8, 1.15, 0.28)),
      ctx.materials.vermilionLacquer,
    );
    ngoMonPlaqueFrame.position.set(0, 4.95, 3.45);
    ngoMon.add(ngoMonPlaqueFrame);

    const ngoMonPlaqueGold = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.35, 0.78, 0.32)),
      ctx.materials.goldLeaf24K,
    );
    ngoMonPlaqueGold.position.set(0, 4.95, 3.48);
    ngoMon.add(ngoMonPlaqueGold);

    for (let bx = -9.6; bx <= 9.6; bx += 2.4) {
      const merlon = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.1, 0.72, 0.45)),
        ctx.materials.rosewoodPolished,
      );
      merlon.position.set(bx, 5.78, 3.18);
      ngoMon.add(merlon);
    }

    // Elevated Lau Ngu Phung (Five-Phoenix Pavilion) atop Ngo Mon bastion
    for (const cx of [-6.8, -3.4, 0, 3.4, 6.8]) {
      for (const cz of [-2.1, 2.1]) {
        ngoMon.add(
          createTraditionalColumn(ctx, {
            id: `ngomon_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 5.45,
            height: 3.85,
            radius: 0.21,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    const upperWall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.0, 3.4, 0.32)),
      ctx.materials.vermilionLacquer,
    );
    upperWall.position.set(0, 7.18, -1.9);
    ngoMon.add(upperWall);

    // Sweeping double-tier imperial yellow-gold & abalone Five-Phoenix roofs
    ngoMon.add(
      createCurvedRoofAssembly(ctx, {
        id: 'ngomon_lower_roof',
        width: 17.6,
        depth: 6.2,
        height: 2.15,
        eaveBaseY: 9.25,
        eaveCurveLift: 0.78,
        overhang: 1.15,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    ngoMon.add(
      createCurvedRoofAssembly(ctx, {
        id: 'ngomon_upper_roof',
        width: 10.4,
        depth: 4.1,
        height: 1.85,
        eaveBaseY: 11.2,
        eaveCurveLift: 0.68,
        overhang: 0.85,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    z10.add(ngoMon);
    ctx.recordAnchor('ngo_mon_base', 'NgoMonDaiNoi', gy, gy - 0.08, 'downward');

    // 2. Unified Landmark: KyDai_CotCo_HoangThanh (3-tier pyramidal Citadel Flag Tower)
    const fx = CITADEL_CENTER_X;
    const fz = CITADEL_CENTER_Z - 12; // (0, -108)
    const fy = CITADEL_TERRACE_Y;
    ctx.registry.registerBox(fx - 7.8, fx + 7.8, fz - 7.8, fz + 7.8, 'building', 'ky_dai_cot_co');

    const kyDai = new THREE.Group();
    kyDai.name = 'KyDai_CotCo_HoangThanh';
    kyDai.position.set(fx, fy - 0.08, fz);

    // 3 tiered stepped fortress terraces
    const tierSpecs: Array<[number, number, number]> = [
      [13.6, 12.2, 2.2],
      [10.0, 8.8, 2.0],
      [6.6, 5.8, 1.8],
    ];
    let curY = 0;
    for (let i = 0; i < tierSpecs.length; i++) {
      const [botW, topW, h] = tierSpecs[i];
      const tier = new THREE.Mesh(
        ctx.scope.trackGeometry(
          new THREE.CylinderGeometry(topW * 0.707, botW * 0.707, h, 4),
        ),
        i === 1 ? ctx.materials.rosewoodPolished : ctx.materials.darkStonePlinth,
      );
      tier.rotation.y = Math.PI / 4;
      tier.position.y = curY + h * 0.5;
      tier.castShadow = true;
      tier.receiveShadow = true;
      kyDai.add(tier);

      const trim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(topW + 0.16, 0.22, topW + 0.16)),
        ctx.materials.goldLeaf24K,
      );
      trim.position.y = curY + h - 0.05;
      kyDai.add(trim);
      curY += h;
    }

    // Hexagonal inlaid watchtower shaft + towering gilded flagstaff & crimson banner
    const shaft = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.65, 2.15, 7.2, 6)),
      ctx.materials.vermilionLacquer,
    );
    shaft.position.y = curY + 3.6;
    shaft.castShadow = true;
    kyDai.add(shaft);

    const watchCrown = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(2.1, 1.72, 0.75, 6)),
      ctx.materials.nacreIridescent,
    );
    watchCrown.position.y = curY + 7.4;
    kyDai.add(watchCrown);

    const mast = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.11, 0.18, 7.6, 8)),
      ctx.materials.goldLeaf24K,
    );
    mast.position.y = curY + 11.4;
    kyDai.add(mast);

    const flagGeo = ctx.scope.trackGeometry(new THREE.PlaneGeometry(4.4, 2.6, 6, 2));
    flagGeo.translate(2.2, 0, 0);
    const flagMesh = new THREE.Mesh(flagGeo, ctx.materials.nacreFlameRed);
    flagMesh.position.set(0.1, curY + 13.7, 0);
    kyDai.add(flagMesh);
    flagMesh.userData.animated = true;
    imperialFlag = flagMesh;

    const finial = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.36, 12, 10)),
      ctx.materials.goldLeaf24K,
    );
    finial.position.y = curY + 15.35;
    kyDai.add(finial);

    z10.add(kyDai);
    ctx.recordAnchor('ky_dai_base', 'KyDaiCotCo', fy, fy - 0.08, 'downward');

    cardinalGroup.add(z10);
  }

  // =========================================================================
  // ZONE 11 (EAST): OLD QUARTER HERITAGE HALL & WATER PUPPET PAVILION
  // =========================================================================
  {
    const z11 = new THREE.Group();
    z11.name = 'Zone11_OldQuarterAndPuppetStage';

    // 3. Unified Landmark: HoiQuan_PhoCo_DenLong (Old Quarter Assembly Hall with Lantern Portico)
    const hx = OLD_QUARTER_CENTER_X + 8; // (108, 4)
    const hz = OLD_QUARTER_CENTER_Z + 4;
    const hy = getTerrainHeight(hx, hz);
    ctx.registry.registerBox(hx - 6.0, hx + 6.0, hz - 8.8, hz + 8.8, 'building', 'hoi_quan_pho_co');

    const hoiQuan = new THREE.Group();
    hoiQuan.name = 'HoiQuan_PhoCo_DenLong';
    hoiQuan.position.set(hx, hy - 0.06, hz);
    hoiQuan.rotation.y = -Math.PI * 0.5; // faces west toward the sanctuary

    const hPlinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(16.2, 0.72, 10.2)),
      ctx.materials.darkStonePlinth,
    );
    hPlinth.position.y = 0.36;
    hPlinth.receiveShadow = true;
    hPlinth.castShadow = true;
    hoiQuan.add(hPlinth);

    // Front colonnade + crimson festival wall
    for (const cx of [-6.6, -3.3, 0, 3.3, 6.6]) {
      for (const cz of [-3.8, 3.8]) {
        hoiQuan.add(
          createTraditionalColumn(ctx, {
            id: `hoiquan_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 0.72,
            height: 4.4,
            radius: 0.22,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    const hWall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.8, 4.1, 0.42)),
      ctx.materials.rosewoodPolished,
    );
    hWall.position.set(0, 2.77, -3.65);
    hoiQuan.add(hWall);

    // Ornate golden front signboard plaque
    const plaque = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.8, 1.05, 0.24)),
      ctx.materials.goldLeaf24K,
    );
    plaque.position.set(0, 4.55, 3.92);
    hoiQuan.add(plaque);

    // 4 glowing traditional silk lanterns hanging gracefully under the front eave
    const lanternGeo = ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 12, 10));
    const capGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10));
    for (const lx of [-5.0, -1.7, 1.7, 5.0]) {
      const lPivot = new THREE.Group();
      lPivot.position.set(lx, 5.0, 4.35);

      const cord = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6)),
        ctx.materials.goldLeaf24K,
      );
      cord.position.y = -0.32;
      lPivot.add(cord);

      const globe = new THREE.Mesh(lanternGeo, ctx.materials.lanternAmberGlow);
      globe.scale.set(1, 1.25, 1);
      globe.position.y = -1.0;
      lPivot.add(globe);

      const cap = new THREE.Mesh(capGeo, ctx.materials.goldLeaf24K);
      cap.position.y = -0.52;
      lPivot.add(cap);

      hoiQuan.add(lPivot);
      lPivot.userData.animated = true;
      swayingLanterns.push(lPivot);
    }

    hoiQuan.add(
      createCurvedRoofAssembly(ctx, {
        id: 'hoiquan_lower_roof',
        width: 15.2,
        depth: 8.8,
        height: 2.25,
        eaveBaseY: 5.05,
        eaveCurveLift: 0.8,
        overhang: 1.25,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );
    hoiQuan.add(
      createCurvedRoofAssembly(ctx, {
        id: 'hoiquan_upper_roof',
        width: 9.2,
        depth: 4.5,
        height: 1.8,
        eaveBaseY: 7.05,
        eaveCurveLift: 0.65,
        overhang: 0.85,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    z11.add(hoiQuan);
    ctx.recordAnchor('hoi_quan_base', 'HoiQuanPhoCo', hy, hy - 0.06, 'downward');

    // 4. Unified Landmark: ThuyDinh_MuaRoiNuoc (Water Puppet Theater rising from Mirror Stage Pond)
    const pondDisc = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CircleGeometry(PUPPET_POND_RADIUS + 0.8, 36)),
      ctx.materials.mirrorWater,
    );
    pondDisc.rotation.x = -Math.PI / 2;
    pondDisc.position.set(PUPPET_POND_X, WATER_LEVEL_Y, PUPPET_POND_Z);
    z11.add(pondDisc);

    ctx.registry.registerCircle(PUPPET_POND_X, PUPPET_POND_Z, 7.6, 'building', 'thuy_dinh_mua_roi_nuoc');

    const puppetStage = new THREE.Group();
    puppetStage.name = 'ThuyDinh_MuaRoiNuoc';
    puppetStage.position.set(PUPPET_POND_X, WATER_LEVEL_Y, PUPPET_POND_Z);
    puppetStage.rotation.y = -Math.PI * 0.25;

    // Submerged timber pilings + raised stage platform
    for (const [sx, sz] of [
      [-3.8, -2.6],
      [3.8, -2.6],
      [-3.8, 2.6],
      [3.8, 2.6],
    ]) {
      const piling = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.24, 0.28, 2.4, 8)),
        ctx.materials.darkStonePlinth,
      );
      piling.position.set(sx, -0.5, sz);
      puppetStage.add(piling);
    }

    const stageDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(9.2, 0.55, 6.4)),
      ctx.materials.rosewoodPolished,
    );
    stageDeck.position.y = 0.72;
    stageDeck.receiveShadow = true;
    puppetStage.add(stageDeck);

    for (const [cx, cz] of [
      [-3.7, -2.4],
      [0, -2.4],
      [3.7, -2.4],
      [-3.7, 2.4],
      [3.7, 2.4],
    ]) {
      puppetStage.add(
        createTraditionalColumn(ctx, {
          id: `puppet_col_${cx}_${cz}`,
          x: cx,
          z: cz,
          supportY: 0.99,
          height: 3.65,
          radius: 0.19,
          shaftMaterial: ctx.materials.vermilionLacquer,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Iconic gilded bamboo stage curtain (Manh Tre) & crimson backdrop
    const bambooBlind = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(6.8, 2.6, 0.18)),
      ctx.materials.goldLeaf24K,
    );
    bambooBlind.position.set(0, 2.6, 0.35);
    puppetStage.add(bambooBlind);

    // Double curved tiled water-puppet roofs
    puppetStage.add(
      createCurvedRoofAssembly(ctx, {
        id: 'puppet_lower_roof',
        width: 8.8,
        depth: 5.6,
        height: 1.75,
        eaveBaseY: 4.58,
        eaveCurveLift: 0.72,
        overhang: 1.05,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    puppetStage.add(
      createCurvedRoofAssembly(ctx, {
        id: 'puppet_upper_roof',
        width: 5.2,
        depth: 3.1,
        height: 1.45,
        eaveBaseY: 6.18,
        eaveCurveLift: 0.56,
        overhang: 0.72,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    z11.add(puppetStage);
    ctx.recordAnchor('puppet_stage_piling', 'ThuyDinhMuaRoiNuoc', -1.5, -1.7, 'downward');

    cardinalGroup.add(z11);
  }

  // =========================================================================
  // ZONE 12 (WEST): DOCTOR STELE PAVILION & TRUC LAM ZEN TEMPLE
  // =========================================================================
  {
    const z12 = new THREE.Group();
    z12.name = 'Zone12_SteleAndZenTempleRealm';

    // 5. Unified Landmark: NhaBia_TienSi_VanMieu (Doctor Stele Pavilion housing Tortoise-Borne Stele)
    const bx = ZEN_TEMPLE_CENTER_X + 6; // (-94, -12)
    const bz = ZEN_TEMPLE_CENTER_Z - 12;
    const by = getTerrainHeight(bx, bz);
    ctx.registry.registerBox(bx - 4.4, bx + 4.4, bz - 4.4, bz + 4.4, 'building', 'nha_bia_tien_si');

    const stelePav = new THREE.Group();
    stelePav.name = 'NhaBia_TienSi_VanMieu';
    stelePav.position.set(bx, by - 0.06, bz);

    const bPlinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.6, 0.56, 7.6)),
      ctx.materials.darkStonePlinth,
    );
    bPlinth.position.y = 0.28;
    bPlinth.receiveShadow = true;
    stelePav.add(bPlinth);

    for (const [cx, cz] of [
      [-2.7, -2.7],
      [2.7, -2.7],
      [-2.7, 2.7],
      [2.7, 2.7],
    ]) {
      stelePav.add(
        createTraditionalColumn(ctx, {
          id: `stele_col_${cx}_${cz}`,
          x: cx,
          z: cz,
          supportY: 0.56,
          height: 3.85,
          radius: 0.22,
          shaftMaterial: ctx.materials.rosewoodPolished,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Sculpted Sacred Stone Tortoise bearing the inlaid Mother-of-Pearl Doctor Stele
    const tortoiseShell = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(1.15, 14, 10)),
      ctx.materials.darkStonePlinth,
    );
    tortoiseShell.scale.set(1.05, 0.48, 1.38);
    tortoiseShell.position.set(0, 0.96, 0);
    stelePav.add(tortoiseShell);

    const tortoiseHead = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.32, 10, 8)),
      ctx.materials.goldLeaf24K,
    );
    tortoiseHead.position.set(0, 1.05, 1.62);
    stelePav.add(tortoiseHead);

    const steleSlab = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(1.48, 2.45, 0.34)),
      ctx.materials.nacreIridescent,
    );
    steleSlab.position.set(0, 2.35, 0);
    steleSlab.castShadow = true;
    stelePav.add(steleSlab);

    const steleCap = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.74, 0.74, 0.36, 16, 1, false, 0, Math.PI)),
      ctx.materials.goldLeaf24K,
    );
    steleCap.rotation.z = Math.PI / 2;
    steleCap.rotation.y = Math.PI / 2;
    steleCap.position.set(0, 3.55, 0);
    stelePav.add(steleCap);

    stelePav.add(
      createCurvedRoofAssembly(ctx, {
        id: 'stele_pavilion_roof',
        width: 6.4,
        depth: 6.4,
        height: 2.1,
        eaveBaseY: 4.35,
        eaveCurveLift: 0.72,
        overhang: 1.05,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    z12.add(stelePav);
    ctx.recordAnchor('nha_bia_base', 'NhaBiaTienSi', by, by - 0.06, 'downward');

    // 6. Unified Landmark: ThienVien_TrucLam_TamBao (Grand Mountain Zen Temple Hall)
    const tx = ZEN_TEMPLE_CENTER_X - 8; // (-108, 9)
    const tz = ZEN_TEMPLE_CENTER_Z + 9;
    const ty = getTerrainHeight(tx, tz);
    ctx.registry.registerBox(tx - 6.2, tx + 6.2, tz - 9.4, tz + 9.4, 'building', 'thien_vien_truc_lam');

    const zenHall = new THREE.Group();
    zenHall.name = 'ThienVien_TrucLam_TamBao';
    zenHall.position.set(tx, ty - 0.08, tz);
    zenHall.rotation.y = Math.PI * 0.5; // faces east toward sanctuary

    const zPlinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(17.8, 0.88, 10.6)),
      ctx.materials.darkStonePlinth,
    );
    zPlinth.position.y = 0.44;
    zPlinth.receiveShadow = true;
    zPlinth.castShadow = true;
    zenHall.add(zPlinth);

    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(5.6, 0.25, 0.56)),
        ctx.materials.darkStonePlinth,
      );
      step.position.set(0, 0.13 + s * 0.25, 5.75 - s * 0.48);
      zenHall.add(step);
    }

    for (const cx of [-7.4, -4.4, -1.5, 1.5, 4.4, 7.4]) {
      for (const cz of [-3.9, 3.9]) {
        zenHall.add(
          createTraditionalColumn(ctx, {
            id: `zen_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 0.88,
            height: 4.55,
            radius: 0.25,
            shaftMaterial: ctx.materials.rosewoodPolished,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    const sanctuaryCore = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.8, 4.2, 6.2)),
      ctx.materials.mahoganyDark,
    );
    sanctuaryCore.position.set(0, 2.98, -0.5);
    sanctuaryCore.castShadow = true;
    zenHall.add(sanctuaryCore);

    // Gilded entrance doors & lotus transom frieze
    const goldDoors = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.2, 3.2, 0.2)),
      ctx.materials.goldLeaf24K,
    );
    goldDoors.position.set(0, 2.48, 2.66);
    zenHall.add(goldDoors);

    zenHall.add(
      createCurvedRoofAssembly(ctx, {
        id: 'zen_hall_lower_roof',
        width: 17.2,
        depth: 9.2,
        height: 2.45,
        eaveBaseY: 5.38,
        eaveCurveLift: 0.82,
        overhang: 1.35,
        roofMaterial: ctx.materials.rosewoodPolished,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    zenHall.add(
      createCurvedRoofAssembly(ctx, {
        id: 'zen_hall_upper_roof',
        width: 11.2,
        depth: 5.0,
        height: 1.95,
        eaveBaseY: 7.55,
        eaveCurveLift: 0.68,
        overhang: 0.9,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    z12.add(zenHall);
    ctx.recordAnchor('thien_vien_base', 'ThienVienTrucLam', ty, ty - 0.08, 'downward');

    cardinalGroup.add(z12);
  }

  parent.add(cardinalGroup);

  return {
    update: (_delta: number, elapsed: number) => {
      if (imperialFlag) {
        imperialFlag.rotation.y = Math.sin(elapsed * 1.65) * 0.14;
      }
      for (let i = 0; i < swayingLanterns.length; i++) {
        swayingLanterns[i].rotation.z = Math.sin(elapsed * 1.15 + i * 0.9) * 0.06;
      }
    },
  };
}
