import * as THREE from 'three';
import {
  CHAM_Y,
  NORTHWEST_Y,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

/**
 * Zones 18..19: Far-East Cham Pa Sanctuary & Hoi An Lantern Trading Court
 * and Far-West Hue Imperial Tomb Stele Court & Northwest Highland Stilt Sanctuary.
 * Contains 4 unified whole architectural landmarks (#371..#374).
 */
export function buildOuterRealms18to19(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const outer = new THREE.Group();
  outer.name = 'OuterRealms_Zones18to19';

  const lanternCluster: THREE.Object3D[] = [];
  let chamFinialOrb: THREE.Object3D | null = null;
  let hearthLantern: THREE.Object3D | null = null;

  const addWalkway = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    steps: number,
    width = 3.2,
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const yaw = Math.atan2(dx, dz);
    const stepLen = Math.hypot(dx, dz) / steps;
    const slabHeight = 1.8;
    const slabGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(width, slabHeight, stepLen * 0.94));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      const sy = getTerrainHeight(sx, sz);
      const slab = new THREE.Mesh(
        slabGeo,
        i % 4 === 0 ? ctx.materials.rosewoodPolished : ctx.materials.darkStonePlinth,
      );
      slab.position.set(sx, sy + 0.08 - slabHeight * 0.5, sz);
      slab.rotation.y = yaw;
      slab.receiveShadow = true;
      outer.add(slab);
    }
  };

  // Grounded ceremonial causeways linking Zone 11 -> Zone 18 (East) and Zone 12 -> Zone 19 (West)
  addWalkway(118, 0, 152, 0, 12, 3.4);
  addWalkway(152, 0, 168, -10, 6, 3.0);
  addWalkway(152, 0, 168, 10, 6, 3.0);

  addWalkway(-118, 0, -152, 0, 12, 3.4);
  addWalkway(-152, 0, -168, -10, 6, 3.0);
  addWalkway(-152, 0, -168, 10, 6, 3.0);

  // =========================================================================
  // ZONE 18 - LANDMARK #371: ThapCham_MySon_HoangKim (My Son Cham Pa Kalan Tower)
  // =========================================================================
  {
    const cx = 168;
    const cz = -12;
    const cy = CHAM_Y;
    ctx.registry.registerBox(cx - 7.5, cx + 7.5, cz - 7.5, cz + 7.5, 'building', 'thap_cham_my_son');

    const kalan = new THREE.Group();
    kalan.name = 'ThapCham_MySon_HoangKim';
    kalan.position.set(cx, cy - 0.1, cz);
    kalan.rotation.y = -Math.PI * 0.58;

    // Carved two-tier sandstone, gilded lacquer & mother-of-pearl Cham plinth
    const base1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(10.8, 1.3, 10.8)),
      ctx.materials.darkStonePlinth,
    );
    base1.position.y = 0.65;
    base1.receiveShadow = true;
    base1.castShadow = true;
    kalan.add(base1);

    const base1GoldFoot = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.06, 0.12, 11.06)),
      ctx.materials.goldLeaf24K,
    );
    base1GoldFoot.position.y = 0.08;
    kalan.add(base1GoldFoot);

    const base1NacreBand = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(10.94, 0.26, 10.94)),
      ctx.materials.nacreIridescent,
    );
    base1NacreBand.position.y = 0.72;
    kalan.add(base1NacreBand);

    const base2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(9.2, 0.72, 9.2)),
      ctx.materials.goldLeaf24K,
    );
    base2.position.y = 1.66;
    kalan.add(base2);

    // Main square vermilion-brick Kalan sanctuary body with fluted vertical pilasters
    const body = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.2, 5.4, 7.2)),
      ctx.materials.vermilionLacquer,
    );
    body.position.y = 4.7;
    body.castShadow = true;
    body.receiveShadow = true;
    kalan.add(body);

    for (const px of [-2.8, -1.0, 1.0, 2.8]) {
      for (const side of [-1, 1]) {
        const pilaster = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(0.45, 5.2, 0.25)),
          ctx.materials.goldLeaf24K,
        );
        pilaster.position.set(px, 4.7, side * 3.65);
        kalan.add(pilaster);

        const sidePilaster = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(0.25, 5.2, 0.45)),
          ctx.materials.goldLeaf24K,
        );
        sidePilaster.position.set(side * 3.65, 4.7, px);
        kalan.add(sidePilaster);
      }
    }

    // Projecting Cham corbel vestibule (Mandapa portal) facing the plaza (+Z local)
    const vestibule = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.2, 4.6, 2.4)),
      ctx.materials.vermilionLacquer,
    );
    vestibule.position.set(0, 4.3, 4.5);
    vestibule.castShadow = true;
    kalan.add(vestibule);

    const doorFrame = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(2.8, 3.6, 0.35)),
      ctx.materials.goldLeaf24K,
    );
    doorFrame.position.set(0, 3.78, 5.7);
    kalan.add(doorFrame);

    const doorRecess = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(1.9, 2.9, 0.2)),
      ctx.materials.rosewoodPolished,
    );
    doorRecess.position.set(0, 3.45, 5.84);
    kalan.add(doorRecess);

    // Ornate flame-shaped Makara tympanum arch above doorway
    const tympanum = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(2.1, 2.1, 4)),
      ctx.materials.nacreIridescent,
    );
    tympanum.rotation.y = Math.PI / 4;
    tympanum.scale.set(1.15, 1.0, 0.34);
    tympanum.position.set(0, 6.45, 5.55);
    kalan.add(tympanum);

    // 3 stepped Cham roof tiers flanked by corner flame-spires (Stupika)
    const tiers: Array<[number, number, number]> = [
      [5.8, 2.2, 8.5],
      [4.3, 2.0, 10.6],
      [2.9, 1.85, 12.5],
    ];
    for (let i = 0; i < tiers.length; i++) {
      const [tw, th, ty] = tiers[i];
      const tierBox = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(tw, th, tw)),
        i % 2 === 0 ? ctx.materials.vermilionLacquer : ctx.materials.goldLeaf24K,
      );
      tierBox.position.y = ty;
      tierBox.castShadow = true;
      kalan.add(tierBox);

      const cornice = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(tw + 0.55, 0.28, tw + 0.55)),
        i % 2 === 0 ? ctx.materials.nacreIridescent : ctx.materials.goldLeaf24K,
      );
      cornice.position.y = ty + th * 0.5;
      kalan.add(cornice);

      const cornerOff = tw * 0.48;
      for (const sx of [-cornerOff, cornerOff]) {
        for (const sz of [-cornerOff, cornerOff]) {
          const stupika = new THREE.Mesh(
            ctx.scope.trackGeometry(new THREE.ConeGeometry(0.36, 1.15, 6)),
            i % 2 === 0 ? ctx.materials.goldLeaf24K : ctx.materials.nacreIridescent,
          );
          stupika.position.set(sx, ty + th * 0.5 + 0.55, sz);
          kalan.add(stupika);
        }
      }
    }

    // Sandstone-and-gold lotus finial crown (Amalaka)
    const crownCone = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(1.45, 2.4, 8)),
      ctx.materials.goldLeaf24K,
    );
    crownCone.position.y = 14.6;
    kalan.add(crownCone);

    const orb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    orb.position.y = 16.0;
    kalan.add(orb);
    orb.userData.animated = true;
    chamFinialOrb = orb;

    outer.add(kalan);
    ctx.recordAnchor('thap_cham_base', 'ThapChamMySon', cy, cy - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 18 - LANDMARK #372: CuaBien_HoiAn_DenLong (Hoi An Lantern Guildhall)
  // =========================================================================
  {
    const hx = 168;
    const hz = 12;
    const hy = CHAM_Y;
    ctx.registry.registerBox(hx - 7.8, hx + 7.8, hz - 6.6, hz + 6.6, 'building', 'hoi_quan_den_long_hoi_an');

    const guild = new THREE.Group();
    guild.name = 'CuaBien_HoiAn_DenLong';
    guild.position.set(hx, hy - 0.1, hz);
    guild.rotation.y = -Math.PI * 0.36;

    // Two-step stone courtyard plinth
    const plinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.6, 1.25, 9.8)),
      ctx.materials.darkStonePlinth,
    );
    plinth.position.y = 0.62;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    guild.add(plinth);

    const mosaicFloor = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(12.6, 0.24, 8.8)),
      ctx.materials.nacreIridescent,
    );
    mosaicFloor.position.y = 1.32;
    guild.add(mosaicFloor);

    // Timber & ochre-gold heritage merchant hall body
    const hallBody = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(10.6, 4.1, 6.2)),
      ctx.materials.vermilionLacquer,
    );
    hallBody.position.set(0, 3.45, -0.8);
    hallBody.castShadow = true;
    guild.add(hallBody);

    // Triple carved rosewood & gold archway facade facing the plaza (+Z)
    for (const bx of [-3.2, 0, 3.2]) {
      const archFrame = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(2.35, 3.05, 0.28)),
        ctx.materials.goldLeaf24K,
      );
      archFrame.position.set(bx, 3.05, 2.34);
      guild.add(archFrame);

      const archDoor = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.72, 2.55, 0.16)),
        ctx.materials.rosewoodPolished,
      );
      archDoor.position.set(bx, 2.82, 2.46);
      guild.add(archDoor);
    }

    // Front colonnade porch with 4 gilded columns
    for (const cx of [-5.2, -1.75, 1.75, 5.2]) {
      guild.add(
        createTraditionalColumn(ctx, {
          id: `hoian_col_${cx}`,
          x: cx,
          z: 3.65,
          supportY: 1.4,
          height: 4.1,
          radius: 0.19,
          shaftMaterial: ctx.materials.rosewoodPolished,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Horizontal gilded calligraphy signboard under the front eave
    const plaque = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.6, 0.92, 0.22)),
      ctx.materials.goldLeaf24K,
    );
    plaque.position.set(0, 4.88, 3.68);
    guild.add(plaque);

    // Row of 5 iconic glowing Hoi An silk lanterns hanging beneath the porch eaves
    for (let i = 0; i < 5; i++) {
      const lx = -4.0 + i * 2.0;
      const lantern = new THREE.Group();
      lantern.position.set(lx, 4.42, 4.15);

      const cord = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6)),
        ctx.materials.goldLeaf24K,
      );
      cord.position.y = 0.36;
      lantern.add(cord);

      const globe = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 10, 8)),
        i % 2 === 0 ? ctx.materials.lanternAmberGlow : ctx.materials.nacreFlameRed,
      );
      globe.scale.set(0.88, 1.15, 0.88);
      lantern.add(globe);

      const tassel = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.ConeGeometry(0.12, 0.5, 6)),
        ctx.materials.goldLeaf24K,
      );
      tassel.rotation.x = Math.PI;
      tassel.position.y = -0.62;
      lantern.add(tassel);

      guild.add(lantern);
      lantern.userData.animated = true;
      lanternCluster.push(lantern);
    }

    // Double-tiered curving Hoi An tiled & mother-of-pearl roof assembly
    guild.add(
      createCurvedRoofAssembly(ctx, {
        id: 'hoian_lower_roof',
        width: 12.6,
        depth: 8.6,
        height: 1.85,
        eaveBaseY: 5.45,
        eaveCurveLift: 0.72,
        overhang: 1.15,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    const upperClearstory = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.6, 1.35, 4.8)),
      ctx.materials.rosewoodPolished,
    );
    upperClearstory.position.set(0, 7.6, -0.3);
    guild.add(upperClearstory);

    guild.add(
      createCurvedRoofAssembly(ctx, {
        id: 'hoian_upper_roof',
        width: 8.4,
        depth: 5.4,
        height: 1.65,
        eaveBaseY: 8.2,
        eaveCurveLift: 0.65,
        overhang: 0.85,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    outer.add(guild);
    ctx.recordAnchor('hoi_an_guild_base', 'HoiAnLanternGuildhall', hy, hy - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 19 - LANDMARK #373: LangTam_MinhMang_BiaDinh (Hue Imperial Stele Pavilion)
  // =========================================================================
  {
    const bx = -168;
    const bz = -12;
    const by = NORTHWEST_Y;
    ctx.registry.registerBox(bx - 7.8, bx + 7.8, bz - 7.8, bz + 7.8, 'building', 'bia_dinh_lang_tam_hue');

    const biaDinh = new THREE.Group();
    biaDinh.name = 'LangTam_MinhMang_BiaDinh';
    biaDinh.position.set(bx, by - 0.1, bz);
    biaDinh.rotation.y = Math.PI * 0.58;

    // Monumental square two-tier stone spirit terrace (San Bi Dinh)
    const terrace1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.2, 1.25, 13.2)),
      ctx.materials.darkStonePlinth,
    );
    terrace1.position.y = 0.62;
    terrace1.receiveShadow = true;
    terrace1.castShadow = true;
    biaDinh.add(terrace1);

    const terrace2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(10.8, 0.72, 10.8)),
      ctx.materials.nacreIridescent,
    );
    terrace2.position.y = 1.6;
    biaDinh.add(terrace2);

    // 4 Corner gilded ceremonial lotus balustrade finials
    for (const fx of [-5.8, 5.8]) {
      for (const fz of [-5.8, 5.8]) {
        const post = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(0.55, 1.55, 0.55)),
          ctx.materials.darkStonePlinth,
        );
        post.position.set(fx, 1.95, fz);
        biaDinh.add(post);

        const lotusBulb = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.SphereGeometry(0.32, 10, 8)),
          ctx.materials.goldLeaf24K,
        );
        lotusBulb.position.set(fx, 2.9, fz);
        biaDinh.add(lotusBulb);
      }
    }

    // 8 Perimeter Imperial Vermilion Columns supporting double-tier upturned eaves
    const colRing: Array<[number, number]> = [
      [-4.1, -4.1],
      [0, -4.1],
      [4.1, -4.1],
      [-4.1, 0],
      [4.1, 0],
      [-4.1, 4.1],
      [0, 4.1],
      [4.1, 4.1],
    ];
    for (const [cx, cz] of colRing) {
      biaDinh.add(
        createTraditionalColumn(ctx, {
          id: `biadinh_col_${cx}_${cz}`,
          x: cx,
          z: cz,
          supportY: 1.95,
          height: 4.45,
          radius: 0.22,
          shaftMaterial: ctx.materials.vermilionLacquer,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Central Monumental Imperial Stele (Bia Thanh Duc Than Cong) on carved stone pedestal
    const stelePlinth = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.1, 1.15, 2.2)),
      ctx.materials.darkStonePlinth,
    );
    stelePlinth.position.y = 2.52;
    biaDinh.add(stelePlinth);

    const steleBody = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(2.2, 3.4, 0.65)),
      ctx.materials.nacreIridescent,
    );
    steleBody.position.y = 4.75;
    biaDinh.add(steleBody);

    const steleCrown = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.12, 1.12, 0.72, 14, 1, false, 0, Math.PI)),
      ctx.materials.goldLeaf24K,
    );
    steleCrown.rotation.z = Math.PI / 2;
    steleCrown.rotation.y = Math.PI / 2;
    steleCrown.position.y = 6.42;
    biaDinh.add(steleCrown);

    // Double-tier Imperial Hue yellow-gold & pearl curved roof
    biaDinh.add(
      createCurvedRoofAssembly(ctx, {
        id: 'biadinh_lower_roof',
        width: 10.6,
        depth: 10.6,
        height: 2.0,
        eaveBaseY: 6.35,
        eaveCurveLift: 0.88,
        overhang: 1.15,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    const upperDrum = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(6.2, 1.3, 6.2)),
      ctx.materials.vermilionLacquer,
    );
    upperDrum.position.y = 8.65;
    biaDinh.add(upperDrum);

    biaDinh.add(
      createCurvedRoofAssembly(ctx, {
        id: 'biadinh_upper_roof',
        width: 6.8,
        depth: 6.8,
        height: 1.85,
        eaveBaseY: 9.25,
        eaveCurveLift: 0.78,
        overhang: 0.9,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    outer.add(biaDinh);
    ctx.recordAnchor('bia_dinh_base', 'BiaDinhLangTamHue', by, by - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 19 - LANDMARK #374: NhaSan_TayBac_KhungCui (Northwest Highland Stilt House)
  // =========================================================================
  {
    const nx = -168;
    const nz = 12;
    const ny = NORTHWEST_Y;
    ctx.registry.registerBox(nx - 8.2, nx + 8.2, nz - 6.4, nz + 6.4, 'building', 'nha_san_tay_bac');

    const stiltHouse = new THREE.Group();
    stiltHouse.name = 'NhaSan_TayBac_KhungCui';
    stiltHouse.position.set(nx, ny - 0.1, nz);
    stiltHouse.rotation.y = Math.PI * 0.36;

    // Ground stone footing pad anchored into the Northwest highland terrace
    const groundPad = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.2, 0.75, 9.6)),
      ctx.materials.darkStonePlinth,
    );
    groundPad.position.y = 0.25;
    groundPad.receiveShadow = true;
    stiltHouse.add(groundPad);

    // 12 sturdy rosewood stilts lifting the living floor 2.6m above ground
    for (const sx of [-5.6, -1.9, 1.9, 5.6]) {
      for (const sz of [-3.4, 0, 3.4]) {
        stiltHouse.add(
          createTraditionalColumn(ctx, {
            id: `nhasan_stilt_${sx}_${sz}`,
            x: sx,
            z: sz,
            supportY: 0.6,
            height: 2.55,
            radius: 0.21,
            shaftMaterial: ctx.materials.rosewoodPolished,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Elevated polished rosewood floor deck + golden edge beam + front veranda balustrade
    const floorDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.0, 0.35, 9.2)),
      ctx.materials.rosewoodPolished,
    );
    floorDeck.position.y = 3.22;
    floorDeck.castShadow = true;
    floorDeck.receiveShadow = true;
    stiltHouse.add(floorDeck);

    const floorTrim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(14.3, 0.18, 9.5)),
      ctx.materials.goldLeaf24K,
    );
    floorTrim.position.y = 3.06;
    stiltHouse.add(floorTrim);

    // Front veranda railing with golden diamond slats
    for (const rx of [-5.2, -2.6, 2.6, 5.2]) {
      const railBar = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(2.4, 0.85, 0.16)),
        ctx.materials.goldLeaf24K,
      );
      railBar.position.set(rx, 3.82, 4.42);
      stiltHouse.add(railBar);
    }

    // Stepped wooden entry staircase rising from ground pad to the front veranda (+Z)
    for (let s = 0; s < 7; s++) {
      const t = s / 6;
      const stepMesh = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(2.2, 0.18, 0.55)),
        s % 2 === 0 ? ctx.materials.rosewoodPolished : ctx.materials.goldLeaf24K,
      );
      stepMesh.position.set(0, 0.72 + t * 2.45, 6.95 - t * 2.35);
      stiltHouse.add(stepMesh);
    }

    // Upper living hall walls with woven brocade mother-of-pearl window shutters
    const upperHall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.2, 3.3, 6.2)),
      ctx.materials.vermilionLacquer,
    );
    upperHall.position.set(0, 5.0, -0.75);
    upperHall.castShadow = true;
    stiltHouse.add(upperHall);

    // Central open doorway + glowing warm highland hearth lantern inside
    const stiltDoor = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 2.65, 0.25)),
      ctx.materials.goldLeaf24K,
    );
    stiltDoor.position.set(0, 4.68, 2.42);
    stiltHouse.add(stiltDoor);

    const doorVoid = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(1.9, 2.25, 0.15)),
      ctx.materials.rosewoodPolished,
    );
    doorVoid.position.set(0, 4.52, 2.52);
    stiltHouse.add(doorVoid);

    const hearthOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.45, 10, 8)),
      ctx.materials.lanternAmberGlow,
    );
    hearthOrb.position.set(0, 5.55, 3.25);
    stiltHouse.add(hearthOrb);
    hearthOrb.userData.animated = true;
    hearthLantern = hearthOrb;

    // Pair of mother-of-pearl brocade side windows
    for (const wx of [-3.6, 3.6]) {
      const win = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(1.9, 1.45, 0.2)),
        ctx.materials.nacreIridescent,
      );
      win.position.set(wx, 5.05, 2.4);
      stiltHouse.add(win);
    }

    // Upper porch posts
    for (const px of [-5.6, -1.9, 1.9, 5.6]) {
      stiltHouse.add(
        createTraditionalColumn(ctx, {
          id: `nhasan_porch_${px}`,
          x: px,
          z: 3.7,
          supportY: 3.35,
          height: 3.3,
          radius: 0.17,
          shaftMaterial: ctx.materials.rosewoodPolished,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Sweeping Thai/Tay Bac curved turtle-shell roof with crossed Khau Cut gable horns
    stiltHouse.add(
      createCurvedRoofAssembly(ctx, {
        id: 'nhasan_roof',
        width: 13.8,
        depth: 9.2,
        height: 2.55,
        eaveBaseY: 6.62,
        eaveCurveLift: 0.82,
        overhang: 1.25,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.vermilionLacquer,
        includeFinials: true,
      }),
    );

    // Signature Northwest Thai crossed Khau Cut gilded ridge horns at both roof gables
    for (const gx of [-6.4, 6.4]) {
      for (const tilt of [-0.42, 0.42]) {
        const horn = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(0.18, 2.1, 0.22)),
          ctx.materials.goldLeaf24K,
        );
        horn.position.set(gx, 9.65, 0);
        horn.rotation.x = tilt;
        stiltHouse.add(horn);
      }
    }

    outer.add(stiltHouse);
    ctx.recordAnchor('nha_san_tay_bac_base', 'NhaSanTayBac', ny, ny - 0.1, 'downward');
  }

  parent.add(outer);

  return {
    update: (_delta: number, elapsed: number) => {
      for (let i = 0; i < lanternCluster.length; i++) {
        lanternCluster[i].rotation.z = Math.sin(elapsed * 1.45 + i * 0.9) * 0.055;
      }
      if (chamFinialOrb) {
        chamFinialOrb.scale.setScalar(1.0 + Math.sin(elapsed * 2.2) * 0.07);
      }
      if (hearthLantern) {
        hearthLantern.scale.setScalar(1.0 + Math.cos(elapsed * 2.5) * 0.06);
      }
    },
  };
}
