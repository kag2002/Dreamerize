import * as THREE from 'three';
import {
  CERAMIC_COURT_Y,
  HIGHLAND_Y,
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
 * Builds Zones 14 and 15 (Northeast Highland Sanctuary & Southeast Ceramic Conservatory)
 * containing 4 unified whole monumental architectural landmarks (#255..#258):
 * - #255: ChuaDong_YenTu_HoangKim (24K Gilded Bronze Summit Temple of Yen Tu)
 * - #256: NhaRong_DaiNgan_TayNguyen (Central Highlands Axe-Blade Communal Rong House)
 * - #257: LoGom_BatTrang_CoTruyen (Bat Trang Multi-Chambered Dragon Ceramic Kiln Pavilion)
 * - #258: LauNguUyen_HoaVien_HoangGia (Imperial Royal Botanical Octagonal Conservatory)
 */
export function buildOuterRealms14to15(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const outer = new THREE.Group();
  outer.name = 'OuterRealms_Zones14to15';

  let yenTuBrazierGlow: THREE.Mesh | null = null;
  let kilnFireGlow: THREE.Mesh | null = null;
  let conservatoryLotusOrb: THREE.Mesh | null = null;

  // Deeply grounded mountain & courtyard stone walkways connecting to Zones 6, 7, 10, 13
  addGroundedWalkway(ctx, outer, 84, -68, 102, -88, 11, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, 22, -96, 94, -96, 20, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, 104, -92, 122, -86, 8, ctx.materials.darkStonePlinth);

  addGroundedWalkway(ctx, outer, 82, 66, 102, 88, 11, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, 34, 96, 94, 96, 18, ctx.materials.darkStonePlinth);
  addGroundedWalkway(ctx, outer, 104, 92, 122, 86, 8, ctx.materials.darkStonePlinth);

  // =========================================================================
  // ZONE 14 - LANDMARK #255: ChuaDong_YenTu_HoangKim (Yen Tu Golden Bronze Temple)
  // =========================================================================
  {
    const tx = 104;
    const tz = -100;
    const ty = HIGHLAND_Y;
    ctx.registry.registerBox(tx - 8.2, tx + 8.2, tz - 7.0, tz + 7.0, 'building', 'chua_dong_yen_tu');

    const temple = new THREE.Group();
    temple.name = 'ChuaDong_YenTu_HoangKim';
    temple.position.set(tx, ty - 0.1, tz);

    // Three-tier mountain lotus stone, gilded lacquer & mother-of-pearl plinth
    const tier1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.6, 1.35, 11.4)),
      ctx.materials.darkStonePlinth,
    );
    tier1.position.y = 0.68;
    tier1.receiveShadow = true;
    tier1.castShadow = true;
    temple.add(tier1);

    const tier1GoldCornice = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.84, 0.12, 11.64)),
      ctx.materials.goldLeaf24K,
    );
    tier1GoldCornice.position.y = 1.34;
    temple.add(tier1GoldCornice);

    const tier2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.2, 0.85, 9.2)),
      ctx.materials.darkStonePlinth,
    );
    tier2.position.y = 1.76;
    tier2.receiveShadow = true;
    temple.add(tier2);

    const tier2NacreBand = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.34, 0.24, 9.34)),
      ctx.materials.nacreIridescent,
    );
    tier2NacreBand.position.y = 1.76;
    temple.add(tier2NacreBand);

    const lotusBand = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.4, 0.28, 9.4)),
      ctx.materials.goldLeaf24K,
    );
    lotusBand.position.y = 2.22;
    temple.add(lotusBand);

    // Front ceremonial stairs descending south-west toward courtyard
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(4.2, 0.42, 0.9)),
        ctx.materials.darkStonePlinth,
      );
      step.position.set(0, 0.21 + s * 0.48, 5.8 - s * 0.55);
      temple.add(step);
    }

    // Cast-bronze & 24K gilded sanctuary core walls
    const sanctumWall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(6.4, 3.8, 5.2)),
      ctx.materials.goldLeaf24K,
    );
    sanctumWall.position.y = 4.2;
    sanctumWall.castShadow = true;
    temple.add(sanctumWall);

    // Recessed vermilion lacquer doorway with abalone transom
    const doorway = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(2.4, 2.75, 0.32)),
      ctx.materials.vermilionLacquer,
    );
    doorway.position.set(0, 3.65, 2.55);
    temple.add(doorway);

    const plaque = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.2, 0.62, 0.25)),
      ctx.materials.nacreIridescent,
    );
    plaque.position.set(0, 5.42, 2.68);
    temple.add(plaque);

    // Perimeter gilded bronze columns
    for (const cx of [-4.2, -1.6, 1.6, 4.2]) {
      for (const cz of [-3.3, 3.3]) {
        temple.add(
          createTraditionalColumn(ctx, {
            id: `yentu_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 2.22,
            height: 4.1,
            radius: 0.19,
            shaftMaterial: ctx.materials.goldLeaf24K,
            accentMaterial: ctx.materials.nacreIridescent,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Double-tier sweeping gilded-bronze & mother-of-pearl curved sanctuary roofs
    temple.add(
      createCurvedRoofAssembly(ctx, {
        id: 'yentu_lower_roof',
        width: 10.6,
        depth: 8.6,
        height: 1.95,
        eaveBaseY: 6.28,
        eaveCurveLift: 0.78,
        overhang: 1.15,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    temple.add(
      createCurvedRoofAssembly(ctx, {
        id: 'yentu_upper_roof',
        width: 6.8,
        depth: 5.4,
        height: 1.7,
        eaveBaseY: 8.15,
        eaveCurveLift: 0.68,
        overhang: 0.85,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    // Gilded bronze incense tripod & glowing amber ember orb on forecourt
    const brazierBody = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.85, 0.62, 1.05, 10)),
      ctx.materials.goldLeaf24K,
    );
    brazierBody.position.set(0, 2.8, 4.3);
    temple.add(brazierBody);

    const emberOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.54, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    emberOrb.position.set(0, 3.45, 4.3);
    temple.add(emberOrb);
    emberOrb.userData.animated = true;
    yenTuBrazierGlow = emberOrb;

    outer.add(temple);
    ctx.recordAnchor('chua_dong_yen_tu_base', 'ChuaDongYenTu', ty, ty - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 14 - LANDMARK #256: NhaRong_DaiNgan_TayNguyen (Central Highlands Rong House)
  // =========================================================================
  {
    const rx = 126;
    const rz = -84;
    const ry = HIGHLAND_Y;
    ctx.registry.registerBox(rx - 7.8, rx + 7.8, rz - 6.8, rz + 6.8, 'building', 'nha_rong_tay_nguyen');

    const rong = new THREE.Group();
    rong.name = 'NhaRong_DaiNgan_TayNguyen';
    rong.position.set(rx, ry - 0.1, rz);
    rong.rotation.y = -0.32;

    // Grounded stone ceremonial hearth terrace
    const baseDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(12.2, 0.72, 9.4)),
      ctx.materials.darkStonePlinth,
    );
    baseDeck.position.y = 0.36;
    baseDeck.receiveShadow = true;
    rong.add(baseDeck);

    // Tall rosewood stilt columns lifting the communal timber floor
    for (const sx of [-4.4, -1.5, 1.5, 4.4]) {
      for (const sz of [-2.8, 0, 2.8]) {
        const stilt = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.18, 0.22, 3.1, 8)),
          ctx.materials.rosewoodPolished,
        );
        stilt.position.set(sx, 2.15, sz);
        stilt.castShadow = true;
        rong.add(stilt);
      }
    }

    // Elevated communal hardwood stilt platform & open veranda
    const floorDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(10.8, 0.36, 7.6)),
      ctx.materials.rosewoodPolished,
    );
    floorDeck.position.y = 3.72;
    floorDeck.castShadow = true;
    rong.add(floorDeck);

    const floorGoldRim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.0, 0.16, 7.8)),
      ctx.materials.goldLeaf24K,
    );
    floorGoldRim.position.y = 3.92;
    rong.add(floorGoldRim);

    // Carved communal longhouse hall chamber
    const hallCore = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.6, 2.6, 5.2)),
      ctx.materials.vermilionLacquer,
    );
    hallCore.position.y = 5.2;
    rong.add(hallCore);

    // Twin ceremonial notched log staircases climbing up the front veranda
    for (const lx of [-2.4, 2.4]) {
      const stair = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.1, 4.1, 0.32)),
        ctx.materials.rosewoodPolished,
      );
      stair.position.set(lx, 2.05, 4.45);
      stair.rotation.x = -0.58;
      rong.add(stair);

      const stairRail = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.18, 0.24, 0.38)),
        ctx.materials.goldLeaf24K,
      );
      stairRail.position.set(lx, 3.65, 3.6);
      rong.add(stairRail);
    }

    // Iconic towering axe-blade Rong roof (ExtrudeGeometry triangular prism with flared crest)
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-4.4, 0);
    roofShape.quadraticCurveTo(-2.4, 3.6, -0.5, 9.2);
    roofShape.lineTo(0, 9.8);
    roofShape.lineTo(0.5, 9.2);
    roofShape.quadraticCurveTo(2.4, 3.6, 4.4, 0);
    roofShape.closePath();

    const roofGeo = ctx.scope.trackGeometry(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: 11.4,
        bevelEnabled: true,
        bevelThickness: 0.22,
        bevelSize: 0.18,
        bevelSegments: 2,
      }),
    );
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-5.7, 5.95, 0);

    const axeRoof = new THREE.Mesh(roofGeo, ctx.materials.goldLeaf24K);
    axeRoof.castShadow = true;
    rong.add(axeRoof);

    // Iridescent abalone ridge crest & twin carved Sun-horn finials along the high knife-edge
    const crestBar = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(12.6, 0.42, 0.52)),
      ctx.materials.nacreIridescent,
    );
    crestBar.position.y = 15.72;
    rong.add(crestBar);

    for (const gx of [-6.15, 6.15]) {
      const horn = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.ConeGeometry(0.42, 1.85, 6)),
        ctx.materials.nacreFlameRed,
      );
      horn.position.set(gx, 16.4, 0);
      horn.rotation.z = gx < 0 ? 0.35 : -0.35;
      rong.add(horn);
    }

    outer.add(rong);
    ctx.recordAnchor('nha_rong_tay_nguyen_base', 'NhaRongTayNguyen', ry, ry - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 15 - LANDMARK #257: LoGom_BatTrang_CoTruyen (Bat Trang Dragon Ceramic Kiln)
  // =========================================================================
  {
    const kx = 102;
    const kz = 100;
    const ky = CERAMIC_COURT_Y;
    ctx.registry.registerBox(kx - 9.2, kx + 9.2, kz - 6.8, kz + 6.8, 'building', 'lo_gom_bat_trang');

    const kiln = new THREE.Group();
    kiln.name = 'LoGom_BatTrang_CoTruyen';
    kiln.position.set(kx, ky - 0.1, kz);

    // Kiln brick terrace foundation
    const plinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(16.2, 1.05, 11.2)),
      ctx.materials.darkStonePlinth,
    );
    plinth.position.y = 0.52;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    kiln.add(plinth);

    // Stepped 3-chambered traditional Vietnamese Bau/Dragon kiln vaults seated cleanly under the canopy
    const chambers: Array<[number, number, number]> = [
      [-4.2, 2.25, 2.4],
      [-0.4, 2.55, 2.7],
      [3.4, 2.8, 3.0],
    ];
    for (const [cx, radius, height] of chambers) {
      const dome = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(radius * 0.72, radius, height, 12)),
        ctx.materials.vermilionLacquer,
      );
      dome.position.set(cx, 1.05 + height * 0.5, -1.1);
      dome.castShadow = true;
      kiln.add(dome);

      const cap = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.SphereGeometry(radius * 0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        ctx.materials.goldLeaf24K,
      );
      cap.scale.set(1, 0.55, 1);
      cap.position.set(cx, 1.05 + height, -1.1);
      kiln.add(cap);
    }

    // Glowing kiln firebox mouth on the south-facing front chamber
    const fireboxArch = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 2.1, 1.4)),
      ctx.materials.darkStonePlinth,
    );
    fireboxArch.position.set(-4.2, 2.05, 1.4);
    kiln.add(fireboxArch);

    const fireCore = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.86, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    fireCore.scale.set(1.15, 0.9, 0.55);
    fireCore.position.set(-4.2, 1.95, 2.0);
    kiln.add(fireCore);
    kilnFireGlow = fireCore;

    // Tall tapered ceramic brick chimney stack with abalone collar bands positioned clear behind the roof
    const chimney = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.75, 1.35, 11.4, 10)),
      ctx.materials.rosewoodPolished,
    );
    chimney.position.set(6.4, 6.7, -3.6);
    chimney.castShadow = true;
    kiln.add(chimney);

    for (const cy of [4.2, 7.6, 11.2]) {
      const band = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.08, 1.12, 0.34, 10)),
        ctx.materials.nacreIridescent,
      );
      band.position.set(6.4, cy, -3.6);
      kiln.add(band);
    }

    // Open glaze workshop canopy framing the entire kiln & front display porch cleanly above all vaults
    for (const cx of [-6.2, -2.0, 2.2, 6.2]) {
      for (const cz of [-3.2, 3.8]) {
        kiln.add(
          createTraditionalColumn(ctx, {
            id: `kiln_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 1.05,
            height: 4.9,
            radius: 0.19,
            shaftMaterial: ctx.materials.rosewoodPolished,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    kiln.add(
      createCurvedRoofAssembly(ctx, {
        id: 'kiln_porch_roof',
        width: 14.8,
        depth: 7.8,
        height: 1.95,
        eaveBaseY: 5.9,
        eaveCurveLift: 0.68,
        overhang: 0.95,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    outer.add(kiln);
    ctx.recordAnchor('lo_gom_bat_trang_base', 'LoGomBatTrang', ky, ky - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 15 - LANDMARK #258: LauNguUyen_HoaVien_HoangGia (Imperial Botanical Conservatory)
  // =========================================================================
  {
    const cx = 126;
    const cz = 84;
    const cy = CERAMIC_COURT_Y;
    ctx.registry.registerCircle(cx, cz, 8.2, 'building', 'lau_ngu_uyen_hoang_gia');

    const conservatory = new THREE.Group();
    conservatory.name = 'LauNguUyen_HoaVien_HoangGia';
    conservatory.position.set(cx, cy - 0.1, cz);

    // Two-tier octagonal royal garden plinth with corner lotus planters
    const octBase1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(7.2, 7.8, 1.05, 8)),
      ctx.materials.darkStonePlinth,
    );
    octBase1.position.y = 0.52;
    octBase1.receiveShadow = true;
    octBase1.castShadow = true;
    conservatory.add(octBase1);

    const octBase2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(5.6, 6.0, 0.58, 8)),
      ctx.materials.rosewoodPolished,
    );
    octBase2.position.y = 1.34;
    conservatory.add(octBase2);

    // 8 gilded conservatory perimeter columns & carved lattice spandrels
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const colX = Math.cos(ang) * 4.9;
      const colZ = Math.sin(ang) * 4.9;
      conservatory.add(
        createTraditionalColumn(ctx, {
          id: `cons_col_${i}`,
          x: colX,
          z: colZ,
          supportY: 1.62,
          height: 4.6,
          radius: 0.18,
          shaftMaterial: ctx.materials.vermilionLacquer,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );

      // Alternating terraced royal floral planters around outer ring
      if (i % 2 === 0) {
        const planter = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.75, 0.56, 0.85, 8)),
          ctx.materials.nacreIridescent,
        );
        planter.position.set(Math.cos(ang) * 6.45, 1.45, Math.sin(ang) * 6.45);
        conservatory.add(planter);
      }
    }

    // Central luminous Imperial Lotus Lantern Pedestal inside the conservatory
    const pedestal = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.15, 1.45, 1.45, 8)),
      ctx.materials.goldLeaf24K,
    );
    pedestal.position.y = 2.34;
    conservatory.add(pedestal);

    const lotusOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.95, 14, 12)),
      ctx.materials.lanternAmberGlow,
    );
    lotusOrb.position.y = 3.72;
    conservatory.add(lotusOrb);
    lotusOrb.userData.animated = true;
    conservatoryLotusOrb = lotusOrb;

    // Two-tier sweeping royal garden pavilion roofs with abalone dome lantern
    conservatory.add(
      createCurvedRoofAssembly(ctx, {
        id: 'conservatory_lower_roof',
        width: 10.2,
        depth: 10.2,
        height: 2.0,
        eaveBaseY: 6.18,
        eaveCurveLift: 0.72,
        overhang: 1.05,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    const upperDrum = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(2.6, 2.8, 1.6, 8)),
      ctx.materials.vermilionLacquer,
    );
    upperDrum.position.y = 8.45;
    conservatory.add(upperDrum);

    const cupolaDome = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(3.4, 2.55, 8)),
      ctx.materials.nacreIridescent,
    );
    cupolaDome.position.y = 10.45;
    conservatory.add(cupolaDome);

    const finialPearl = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.38, 12, 10)),
      ctx.materials.goldLeaf24K,
    );
    finialPearl.position.y = 11.9;
    conservatory.add(finialPearl);

    outer.add(conservatory);
    ctx.recordAnchor('lau_ngu_uyen_base', 'LauNguUyenHoangGia', cy, cy - 0.1, 'downward');
  }

  parent.add(outer);

  return {
    update: (_delta: number, elapsed: number) => {
      if (yenTuBrazierGlow) {
        yenTuBrazierGlow.scale.setScalar(1.0 + Math.sin(elapsed * 2.6) * 0.07);
      }
      if (kilnFireGlow) {
        const flicker = 1.0 + Math.sin(elapsed * 3.8) * 0.08 + Math.cos(elapsed * 6.1) * 0.04;
        kilnFireGlow.scale.set(1.15 * flicker, 0.9 * flicker, 0.55);
      }
      if (conservatoryLotusOrb) {
        conservatoryLotusOrb.position.y = 3.72 + Math.sin(elapsed * 1.45) * 0.12;
      }
    },
  };
}
