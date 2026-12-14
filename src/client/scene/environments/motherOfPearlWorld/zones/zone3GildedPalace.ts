import * as THREE from 'three';
import {
  PALACE_CENTER_X,
  PALACE_CENTER_Z,
  PALACE_TERRACE_Y,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

/**
 * Multi-layered openwork gilded Cua Vong valance anchored upward into the palace beam.
 */
function buildCuaVongFiligree(
  ctx: WorldBuildContext,
  id: string,
  width: number,
  height: number,
  beamBottomY: number,
  x: number,
  z: number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = id;
  // Embed 4cm upward into the supporting beam so it never floats
  const topY = beamBottomY + 0.04;
  group.position.set(x, topY, z);

  // Upper carved valance frieze
  const frieze = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(width, height * 0.42, 0.16)),
    ctx.materials.goldLeaf24K,
  );
  frieze.position.y = -height * 0.21;
  frieze.castShadow = true;
  group.add(frieze);

  // Vermilion recessed depth layer behind gold openwork
  const backing = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(width - 0.16, height * 0.3, 0.08)),
    ctx.materials.vermilionLacquer,
  );
  backing.position.set(0, -height * 0.21, -0.06);
  group.add(backing);

  // Scalloped hanging side curtains (canh vong) hugging the flanking columns
  const dropH = height * 0.72;
  const dropW = width * 0.22;
  for (const sx of [-1, 1]) {
    const drop = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(dropW, dropH, 0.14)),
      ctx.materials.goldLeaf24K,
    );
    drop.position.set(sx * (width * 0.5 - dropW * 0.5), -height * 0.35 - dropH * 0.5 + 0.1, 0);
    group.add(drop);

    const dropAccent = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(dropW * 0.48, 0.48, 4)),
      ctx.materials.goldLeaf24K,
    );
    dropAccent.rotation.x = Math.PI;
    dropAccent.position.set(sx * (width * 0.5 - dropW * 0.5), -height * 0.35 - dropH - 0.1, 0);
    group.add(dropAccent);
  }

  // Central carved dragon-pearl medallion (mat nguyet cua vong)
  const medallion = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(0.42, 0.08, 8, 18)),
    ctx.materials.goldLeaf24K,
  );
  medallion.position.set(0, -height * 0.46, 0.08);
  group.add(medallion);

  const pearlCore = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.24, 12, 10)),
    ctx.materials.nacreFlameRed,
  );
  pearlCore.position.set(0, -height * 0.46, 0.09);
  group.add(pearlCore);

  ctx.recordAnchor(`${id}_beam_anchor`, 'CuaVongFiligree', beamBottomY, topY, 'upward');
  return group;
}

/**
 * Gilded ceremonial crane standing on a sacred tortoise pedestal (Hac chau lung Quy).
 */
function buildCraneOnTortoise(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  y: number,
  z: number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, y - 0.04, z);

  // Lotus plinth
  const plinth = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.55, 0.68, 0.32, 10)),
    ctx.materials.vermilionLacquer,
  );
  plinth.position.y = 0.16;
  group.add(plinth);

  // Tortoise shell
  const tortoise = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.45, 12, 8)),
    ctx.materials.ancientBronze,
  );
  tortoise.scale.set(0.9, 0.52, 1.25);
  tortoise.position.y = 0.48;
  group.add(tortoise);

  // Slender gilded crane legs
  for (const sx of [-0.1, 0.1]) {
    const leg = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.03, 0.035, 1.15, 6)),
      ctx.materials.goldLeaf24K,
    );
    leg.position.set(sx, 1.18, 0);
    group.add(leg);
  }

  // Sculpted crane torso & neck
  const torso = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.32, 12, 8)),
    ctx.materials.silverHoangKim,
  );
  torso.scale.set(0.75, 0.85, 1.35);
  torso.position.set(0, 1.85, 0);
  torso.castShadow = true;
  group.add(torso);

  const neck = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.055, 0.08, 0.92, 8)),
    ctx.materials.goldLeaf24K,
  );
  neck.position.set(0, 2.38, 0.22);
  neck.rotation.x = 0.18;
  group.add(neck);

  const head = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.11, 10, 8)),
    ctx.materials.goldLeaf24K,
  );
  head.position.set(0, 2.86, 0.3);
  group.add(head);

  // Beak holding a lotus blossom
  const beak = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(0.04, 0.32, 6)),
    ctx.materials.goldLeaf24K,
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 2.84, 0.5);
  group.add(beak);

  const lotusBud = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.OctahedronGeometry(0.14, 0)),
    ctx.materials.nacreFlameRed,
  );
  lotusBud.position.set(0, 2.94, 0.66);
  group.add(lotusBud);

  ctx.recordAnchor(`${id}_base`, 'CraneTortoiseStatue', y, y - 0.04, 'downward');
  return group;
}

/**
 * Ceremonial Gilded Palanquin (Kieu Bat Cong / Kieu Long Dinh).
 */
function buildCeremonialPalanquin(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  bodyMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.04, z);

  // Low stone display stand
  const stand = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 0.36, 3.0)),
    ctx.materials.darkStonePlinth,
  );
  stand.position.y = 0.18;
  stand.receiveShadow = true;
  group.add(stand);

  // Carrying poles extending front and back
  for (const sx of [-0.95, 0.95]) {
    const pole = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 8)),
      ctx.materials.vermilionLacquer,
    );
    pole.rotation.x = Math.PI / 2;
    pole.position.set(sx, 0.62, 0);
    group.add(pole);
  }

  // Palanquin cabin platform
  const deck = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.0, 0.45, 2.0)),
    ctx.materials.vermilionLacquer,
  );
  deck.position.y = 0.62;
  deck.castShadow = true;
  group.add(deck);

  // Four gilded corner pillars
  for (const [cx, cz] of [
    [-0.82, -0.82],
    [0.82, -0.82],
    [-0.82, 0.82],
    [0.82, 0.82],
  ]) {
    const post = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.065, 0.075, 1.75, 8)),
      bodyMat,
    );
    post.position.set(cx, 1.7, cz);
    group.add(post);
  }

  // Curved gilded palanquin canopy roof
  const canopy = createCurvedRoofAssembly(ctx, {
    id: `${id}_roof`,
    width: 2.0,
    depth: 2.0,
    height: 1.05,
    eaveBaseY: 2.52,
    eaveCurveLift: 0.38,
    overhang: 0.42,
    roofMaterial: roofMat,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: bodyMat,
    includeFinials: true,
  });
  group.add(canopy);

  ctx.recordAnchor(`${id}_base`, 'CeremonialPalanquin', gy, gy - 0.04, 'downward');
  return group;
}

/**
 * Zone 3: Dien Son Son Thep Vang & Cua Vong Cuu Long (Catalog IDs 41..60)
 */
export function buildZone3GildedPalace(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone3_GildedPalace';

  const baseY = PALACE_TERRACE_Y;

  // Broad ceremonial stone terrace slab covering the palace forecourt & hall
  const terraceSlab = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(33.5, 0.65, 27.0)),
    ctx.materials.darkStonePlinth,
  );
  terraceSlab.position.set(PALACE_CENTER_X, baseY - 0.34, PALACE_CENTER_Z + 2.5);
  terraceSlab.receiveShadow = true;
  zoneGroup.add(terraceSlab);

  // Ceremonial gilded stairs rising smoothly from north bridge (-11.6) to terrace (-19.4)
  const stepCount = 12;
  const stepGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(7.2, 0.32, 0.78));
  const rampGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(1.6, 0.05, 0.72));
  const stepsInst = new THREE.InstancedMesh(stepGeo, ctx.materials.darkStonePlinth, stepCount);
  stepsInst.receiveShadow = true;
  const rampInst = new THREE.InstancedMesh(rampGeo, ctx.materials.goldLeaf24K, stepCount);
  const stepDummy = new THREE.Object3D();
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const sz = -11.8 - t * 7.4;
    const sy = 0.25 + t * (baseY - 0.25);
    stepDummy.position.set(0, sy - 0.16, sz);
    stepDummy.updateMatrix();
    stepsInst.setMatrixAt(i, stepDummy.matrix);

    stepDummy.position.set(0, sy + 0.02, sz);
    stepDummy.updateMatrix();
    rampInst.setMatrixAt(i, stepDummy.matrix);
  }
  stepsInst.instanceMatrix.needsUpdate = true;
  rampInst.instanceMatrix.needsUpdate = true;
  stepsInst.computeBoundingSphere();
  rampInst.computeBoundingSphere();
  zoneGroup.add(stepsInst, rampInst);

  // =========================================================================
  // ID 41: Main Imperial Vermilion & 24K Gold Palace Hall (Chinh Dien)
  // =========================================================================
  const hallGroup = new THREE.Group();
  hallGroup.name = 'ChinhDien_GildedPalace';
  hallGroup.position.set(PALACE_CENTER_X, baseY, PALACE_CENTER_Z);

  // Elevated vermilion dais (2 tiers)
  const dais1 = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(22.4, 0.55, 11.8)),
    ctx.materials.darkStonePlinth,
  );
  dais1.position.y = 0.24;
  dais1.receiveShadow = true;
  hallGroup.add(dais1);

  const dais2 = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(20.6, 0.42, 10.2)),
    ctx.materials.vermilionLacquer,
  );
  dais2.position.y = 0.68;
  dais2.receiveShadow = true;
  hallGroup.add(dais2);

  const floorY = 0.89;
  const colHeight = 6.35;
  const colXs = [-8.6, -3.2, 3.2, 8.6];
  const colZs = [-3.8, 3.8];

  for (const cx of colXs) {
    for (const cz of colZs) {
      const col = createTraditionalColumn(ctx, {
        id: `palace_col_${cx}_${cz}`,
        x: cx,
        z: cz,
        supportY: floorY,
        height: colHeight,
        radius: 0.36,
        shaftMaterial: ctx.materials.vermilionLacquer,
        accentMaterial: ctx.materials.goldLeaf24K,
        stoneMaterial: ctx.materials.darkStonePlinth,
      });
      hallGroup.add(col);
    }
  }

  // Solid lacquered rear sanctuary wall anchoring the throne backdrop
  const backWall = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(17.8, colHeight - 0.2, 0.45)),
    ctx.materials.vermilionLacquer,
  );
  backWall.position.set(0, floorY + (colHeight - 0.2) * 0.5 - 0.04, -4.15);
  backWall.receiveShadow = true;
  hallGroup.add(backWall);

  // Gilded dragon halo relief recessed onto the rear sanctuary wall
  const wallHalo = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(2.6, 0.14, 10, 28)),
    ctx.materials.goldLeaf24K,
  );
  wallHalo.position.set(0, floorY + 3.4, -3.88);
  hallGroup.add(wallHalo);

  // Main upper longitudinal & transverse beams
  const beamY = floorY + colHeight - 0.18;
  const beamBottomY = beamY - 0.24;
  for (const cz of colZs) {
    const longBeam = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(18.6, 0.48, 0.56)),
      ctx.materials.vermilionLacquer,
    );
    longBeam.position.set(0, beamY, cz);
    hallGroup.add(longBeam);
  }
  for (const cx of colXs) {
    const crossBeam = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(0.52, 0.48, 8.4)),
      ctx.materials.vermilionLacquer,
    );
    crossBeam.position.set(cx, beamY, 0);
    hallGroup.add(crossBeam);
  }

  // Two-tier grand curved gilded palace roof (SSOT curved surface)
  const palaceLowerRoof = createCurvedRoofAssembly(ctx, {
    id: 'palace_lower_roof',
    width: 19.2,
    depth: 9.2,
    height: 3.1,
    eaveBaseY: beamY + 0.22,
    eaveCurveLift: 0.92,
    overhang: 1.5,
    roofMaterial: ctx.materials.vermilionLacquer,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.goldLeaf24K,
    includeFinials: false,
  });
  hallGroup.add(palaceLowerRoof);

  const upperClerestory = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(12.8, 1.85, 5.4)),
    ctx.materials.vermilionLacquer,
  );
  upperClerestory.position.set(0, beamY + 3.65, 0);
  upperClerestory.castShadow = true;
  hallGroup.add(upperClerestory);

  // Gilded clerestory fretwork band
  const clereTrim = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(13.0, 0.32, 5.56)),
    ctx.materials.goldLeaf24K,
  );
  clereTrim.position.set(0, beamY + 3.65, 0);
  hallGroup.add(clereTrim);

  const palaceUpperRoof = createCurvedRoofAssembly(ctx, {
    id: 'palace_upper_roof',
    width: 13.4,
    depth: 5.8,
    height: 2.95,
    eaveBaseY: beamY + 4.5,
    eaveCurveLift: 1.05,
    overhang: 1.3,
    roofMaterial: ctx.materials.goldLeaf24K,
    ridgeMaterial: ctx.materials.nacreFlameRed,
    trimMaterial: ctx.materials.vermilionLacquer,
    includeFinials: true,
  });
  hallGroup.add(palaceUpperRoof);

  // IDs 42, 43, 44: Three Openwork Gilded Cua Vong Curtains anchored into front beam
  const centralCuaVong = buildCuaVongFiligree(ctx, 'cua_vong_cuu_long', 5.8, 2.35, beamBottomY, 0, 3.8);
  hallGroup.add(centralCuaVong);
  ctx.registerCatalogObject(42, centralCuaVong);

  const westCuaVong = buildCuaVongFiligree(ctx, 'cua_vong_mai_dieu', 4.7, 2.05, beamBottomY, -5.9, 3.8);
  hallGroup.add(westCuaVong);
  ctx.registerCatalogObject(43, westCuaVong);

  const eastCuaVong = buildCuaVongFiligree(ctx, 'cua_vong_tu_linh', 4.7, 2.05, beamBottomY, 5.9, 3.8);
  hallGroup.add(eastCuaVong);
  ctx.registerCatalogObject(44, eastCuaVong);

  // ID 45: Grand Horizontal Hoanh Phi Plaque mounted 4cm into front beam face (z = 4.08)
  const hoanhPhi = new THREE.Group();
  hoanhPhi.name = 'Palace_HoanhPhi';
  const hpY = beamY + 0.02;
  const hpFrame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(5.2, 1.25, 0.24)),
    ctx.materials.goldLeaf24K,
  );
  hpFrame.position.set(0, hpY, 4.16);
  hoanhPhi.add(hpFrame);
  const hpPlate = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(4.75, 0.96, 0.05)),
    ctx.materials.hoanhPhiPlaque,
  );
  hpPlate.position.set(0, hpY, 4.29);
  hoanhPhi.add(hpPlate);
  hallGroup.add(hoanhPhi);
  ctx.recordAnchor('palace_hoanh_phi', 'PalaceHoanhPhi', 4.08, 4.04, 'downward');
  ctx.registerCatalogObject(45, hoanhPhi);

  // ID 46: Carved Gilded Cuon Thu Scroll emblem suspended inside the sanctum beam
  const cuonThu = new THREE.Group();
  cuonThu.name = 'Palace_CuonThu';
  const ctY = beamBottomY - 0.45;
  const ctBody = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.6, 1.05, 0.18)),
    ctx.materials.goldLeaf24K,
  );
  ctBody.position.set(0, ctY, 0.4);
  cuonThu.add(ctBody);
  for (const sx of [-1, 1]) {
    const scrollRoll = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.18, 0.18, 1.22, 10)),
      ctx.materials.vermilionLacquer,
    );
    scrollRoll.position.set(sx * 1.85, ctY, 0.4);
    cuonThu.add(scrollRoll);
  }
  hallGroup.add(cuonThu);
  ctx.recordAnchor('palace_cuon_thu', 'PalaceCuonThu', beamBottomY, ctY + 0.525, 'upward');
  ctx.registerCatalogObject(46, cuonThu);

  // IDs 47, 48: Curved Gilded Cau Doi Couplet Boards hugging the central columns
  const cauDoiSpecs: Array<{ id: number; x: number; name: string }> = [
    { id: 47, x: -3.2, name: 'cau_doi_west' },
    { id: 48, x: 3.2, name: 'cau_doi_east' },
  ];
  for (const cd of cauDoiSpecs) {
    const board = new THREE.Mesh(
      ctx.scope.trackGeometry(
        new THREE.CylinderGeometry(0.41, 0.41, 3.85, 10, 1, true, -Math.PI * 0.28, Math.PI * 0.56),
      ),
      ctx.materials.goldLeaf24K,
    );
    board.name = cd.name;
    board.position.set(cd.x, floorY + 3.05, 3.8);
    hallGroup.add(board);
    ctx.registerCatalogObject(cd.id, board);
  }

  // ID 49: Imperial Dragon-Carved Gilded Throne (Ngai Vang)
  const throne = new THREE.Group();
  throne.name = 'Imperial_NgaiVang';
  throne.position.set(0, floorY, -1.9);

  const thronePlinth = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.4, 0.55, 2.6)),
    ctx.materials.vermilionLacquer,
  );
  thronePlinth.position.y = 0.25;
  throne.add(thronePlinth);

  const seat = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.1, 0.85, 1.55)),
    ctx.materials.goldLeaf24K,
  );
  seat.position.y = 0.92;
  seat.castShadow = true;
  throne.add(seat);

  const backrest = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.2, 2.35, 0.26)),
    ctx.materials.goldLeaf24K,
  );
  backrest.position.set(0, 2.18, -0.64);
  backrest.castShadow = true;
  throne.add(backrest);

  const throneCrest = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(0.65, 0.12, 8, 18, Math.PI)),
    ctx.materials.nacreFlameRed,
  );
  throneCrest.position.set(0, 3.32, -0.64);
  throne.add(throneCrest);

  for (const sx of [-1, 1]) {
    const armrest = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(0.24, 0.9, 1.4)),
      ctx.materials.goldLeaf24K,
    );
    armrest.position.set(sx * 1.02, 1.65, 0);
    throne.add(armrest);
  }
  hallGroup.add(throne);
  ctx.registerCatalogObject(49, throne);

  // ID 50: Three-Tier Gilded Vermilion Incense Altar (Huong An Tam Cap)
  const altar = new THREE.Group();
  altar.name = 'HuongAn_TamCap';
  altar.position.set(0, floorY, 1.15);

  const altarBase = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(4.2, 1.15, 1.55)),
    ctx.materials.vermilionLacquer,
  );
  altarBase.position.y = 0.56;
  altarBase.castShadow = true;
  altar.add(altarBase);

  const altarGoldFront = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.75, 0.78, 0.08)),
    ctx.materials.goldLeaf24K,
  );
  altarGoldFront.position.set(0, 0.58, 0.78);
  altar.add(altarGoldFront);

  const altarTier2 = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.4, 0.34, 1.05)),
    ctx.materials.goldLeaf24K,
  );
  altarTier2.position.set(0, 1.28, -0.15);
  altar.add(altarTier2);

  // Incense urn & warm candles atop altar
  const urn = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.32, 0.24, 0.48, 12)),
    ctx.materials.ancientBronze,
  );
  urn.position.set(0, 1.66, -0.15);
  altar.add(urn);

  for (const sx of [-1.2, 1.2]) {
    const candle = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.08, 0.1, 0.52, 8)),
      ctx.materials.lanternAmberGlow,
    );
    candle.position.set(sx, 1.7, -0.15);
    altar.add(candle);
  }
  hallGroup.add(altar);
  ctx.registerCatalogObject(50, altar);

  // IDs 51, 52: Pair of Gilded Cranes on Sacred Tortoises flanking the altar
  const westCrane = buildCraneOnTortoise(ctx, 'crane_tortoise_west', -3.35, floorY, 0.85);
  hallGroup.add(westCrane);
  ctx.registerCatalogObject(51, westCrane);

  const eastCrane = buildCraneOnTortoise(ctx, 'crane_tortoise_east', 3.35, floorY, 0.85);
  hallGroup.add(eastCrane);
  ctx.registerCatalogObject(52, eastCrane);

  zoneGroup.add(hallGroup);
  ctx.registry.registerBox(
    PALACE_CENTER_X - 11.4,
    PALACE_CENTER_X + 11.4,
    PALACE_CENTER_Z - 6.2,
    PALACE_CENTER_Z + 6.2,
    'building',
    'chinh_dien_palace',
  );
  ctx.registerCatalogObject(41, hallGroup);

  // =========================================================================
  // FORECOURT & FLANKING RITUAL ARCHITECTURE (IDs 53..60)
  // =========================================================================
  // ID 53: Kieu Bat Cong (West Forecourt)
  const kieuWest = buildCeremonialPalanquin(
    ctx,
    'kieu_bat_cong',
    -8.4,
    -21.5,
    ctx.materials.goldLeaf24K,
    ctx.materials.vermilionLacquer,
  );
  zoneGroup.add(kieuWest);
  ctx.registry.registerCircle(-8.4, -21.5, 2.2, 'prop', 'kieu_bat_cong');
  ctx.registerCatalogObject(53, kieuWest);

  // ID 54: Kieu Long Dinh (East Forecourt)
  const kieuEast = buildCeremonialPalanquin(
    ctx,
    'kieu_long_dinh',
    8.4,
    -21.5,
    ctx.materials.silverHoangKim,
    ctx.materials.goldLeaf24K,
  );
  zoneGroup.add(kieuEast);
  ctx.registry.registerCircle(8.4, -21.5, 2.2, 'prop', 'kieu_long_dinh');
  ctx.registerCatalogObject(54, kieuEast);

  // IDs 55, 56: Gilded Guardian Statues on Lotus Pedestals
  for (const [id, gx, name] of [
    [55, -5.2, 'guardian_lotus_west'],
    [56, 5.2, 'guardian_lotus_east'],
  ] as const) {
    const stat = new THREE.Group();
    stat.name = name;
    stat.position.set(gx, baseY - 0.04, -24.2);

    const lotusBase = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.82, 1.02, 0.72, 10)),
      ctx.materials.vermilionLacquer,
    );
    lotusBase.position.y = 0.36;
    stat.add(lotusBase);

    const body = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.38, 0.56, 1.75, 10)),
      ctx.materials.silverHoangKim,
    );
    body.position.y = 1.56;
    body.castShadow = true;
    stat.add(body);

    const head = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.32, 12, 10)),
      ctx.materials.goldLeaf24K,
    );
    head.position.y = 2.68;
    stat.add(head);

    const nimbus = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TorusGeometry(0.62, 0.07, 8, 20)),
      ctx.materials.goldLeaf24K,
    );
    nimbus.position.set(0, 2.68, -0.22);
    stat.add(nimbus);

    zoneGroup.add(stat);
    ctx.registry.registerCircle(gx, -24.2, 1.15, 'prop', name);
    ctx.recordAnchor(`${name}_base`, 'GuardianLotusStatue', baseY, baseY - 0.04, 'downward');
    ctx.registerCatalogObject(id, stat);
  }

  // ID 57: Ceremonial Bat Buu Halberd Racks flanking the palace stair landing
  const batBuuGroup = new THREE.Group();
  batBuuGroup.name = 'BatBuu_HalberdRacks';
  for (const sx of [-1, 1]) {
    const rx = sx * 4.4;
    const rz = -18.8;
    const rack = new THREE.Group();
    rack.position.set(rx, baseY - 0.04, rz);

    const stand = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(1.5, 0.45, 0.5)),
      ctx.materials.vermilionLacquer,
    );
    stand.position.y = 0.225;
    rack.add(stand);

    for (let k = -1; k <= 1; k++) {
      const pole = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.035, 0.04, 2.65, 6)),
        ctx.materials.vermilionLacquer,
      );
      pole.position.set(k * 0.42, 1.55, 0);
      rack.add(pole);

      const emblem = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.OctahedronGeometry(0.18, 0)),
        ctx.materials.goldLeaf24K,
      );
      emblem.position.set(k * 0.42, 2.96, 0);
      rack.add(emblem);
    }

    batBuuGroup.add(rack);
    ctx.registry.registerCircle(rx, rz, 0.9, 'prop', `bat_buu_${sx < 0 ? 'w' : 'e'}`);
  }
  zoneGroup.add(batBuuGroup);
  ctx.registerCatalogObject(57, batBuuGroup);

  // ID 58: Monumental Gilded Bronze Incense Cauldron (Dinh Huong) at forecourt center
  const cauldron = new THREE.Group();
  cauldron.name = 'DinhHuong_Cauldron';
  cauldron.position.set(0, baseY - 0.04, -21.2);

  const cBase = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.25, 1.48, 0.42, 12)),
    ctx.materials.darkStonePlinth,
  );
  cBase.position.y = 0.21;
  cauldron.add(cBase);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.14, 0.18, 0.85, 8)),
      ctx.materials.ancientBronze,
    );
    leg.position.set(Math.cos(a) * 0.62, 0.78, Math.sin(a) * 0.62);
    cauldron.add(leg);
  }

  const bowl = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.92, 16, 12)),
    ctx.materials.goldLeaf24K,
  );
  bowl.scale.set(1, 0.72, 1);
  bowl.position.y = 1.48;
  bowl.castShadow = true;
  cauldron.add(bowl);

  const emberGlow = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.68, 0.68, 0.12, 12)),
    ctx.materials.lanternAmberGlow,
  );
  emberGlow.position.y = 1.98;
  cauldron.add(emberGlow);

  zoneGroup.add(cauldron);
  ctx.registry.registerCircle(0, -21.2, 1.6, 'prop', 'dinh_huong_cauldron');
  ctx.recordAnchor('dinh_huong_base', 'IncenseCauldron', baseY, baseY - 0.04, 'downward');
  ctx.registerCatalogObject(58, cauldron);

  // IDs 59, 60: Flanking Illuminated Colonnade Archways (West & East wings)
  for (const [id, ax, label] of [
    [59, -14.2, 'west'],
    [60, 14.2, 'east'],
  ] as const) {
    const arch = new THREE.Group();
    arch.name = `colonnade_arch_${label}`;
    arch.position.set(ax, baseY, -28.0);
    arch.rotation.y = label === 'west' ? Math.PI / 2 : -Math.PI / 2;

    for (const sx of [-1.45, 1.45]) {
      const col = createTraditionalColumn(ctx, {
        id: `colonnade_${label}_col_${sx}`,
        x: sx,
        z: 0,
        supportY: 0,
        height: 4.4,
        radius: 0.24,
        shaftMaterial: ctx.materials.vermilionLacquer,
        accentMaterial: ctx.materials.nacreFlameRed,
        stoneMaterial: ctx.materials.darkStonePlinth,
      });
      arch.add(col);
    }

    const beam = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.6, 0.34, 0.45)),
      ctx.materials.goldLeaf24K,
    );
    beam.position.y = 4.32;
    arch.add(beam);

    const archRoof = createCurvedRoofAssembly(ctx, {
      id: `colonnade_${label}_roof`,
      width: 3.4,
      depth: 1.75,
      height: 1.35,
      eaveBaseY: 4.48,
      eaveCurveLift: 0.42,
      overhang: 0.6,
      roofMaterial: ctx.materials.vermilionLacquer,
      ridgeMaterial: ctx.materials.goldLeaf24K,
      trimMaterial: ctx.materials.nacreIridescent,
      includeFinials: true,
    });
    arch.add(archRoof);

    zoneGroup.add(arch);
    ctx.registry.registerCircle(ax, -28.0, 2.35, 'building', `colonnade_arch_${label}`);
    ctx.registerCatalogObject(id, arch);
  }

  parent.add(zoneGroup);

  return {
    update: () => {
      // Palace lighting glows steadily with warm amber & 24K hammered reflections
    },
  };
}
