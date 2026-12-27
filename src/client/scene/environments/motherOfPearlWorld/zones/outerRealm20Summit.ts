import * as THREE from 'three';
import { SUMMIT_Y, getTerrainHeight } from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

/**
 * Zone 20 (Far-North Imperial Summit - The 400th Masterwork Climax):
 * Contains the final 2 unified whole monumental architectural landmarks (#399 & #400):
 * - #399: DienKinhThien_HoangThanh_LongMach (Thang Long Imperial Hall of Heaven & Dragon Steps)
 * - #400: ThapCuuLong_DaiHoanVu_VinhCuu (Nine-Dragon Golden Observatory & Celestial Pearl Spire)
 */
export function buildOuterRealm20Summit(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const outer = new THREE.Group();
  outer.name = 'OuterRealm_Zone20Summit';

  let celestialRingA: THREE.Object3D | null = null;
  let celestialRingB: THREE.Object3D | null = null;
  let crownOrb: THREE.Object3D | null = null;
  let hallSunPearl: THREE.Object3D | null = null;

  const addWalkway = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    steps: number,
    width = 3.6,
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const yaw = Math.atan2(dx, dz);
    const stepLen = Math.hypot(dx, dz) / steps;
    const slabHeight = 2.0;
    const slabGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(width, slabHeight, stepLen * 0.94));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      const sy = getTerrainHeight(sx, sz);
      const slab = new THREE.Mesh(
        slabGeo,
        i % 3 === 0 ? ctx.materials.rosewoodPolished : ctx.materials.darkStonePlinth,
      );
      slab.position.set(sx, sy + 0.08 - slabHeight * 0.5, sz);
      slab.rotation.y = yaw;
      slab.receiveShadow = true;
      outer.add(slab);
    }
  };

  // Grand ceremonial northern causeway climbing from Zone 10 Citadel -> Zone 20 Summit
  addWalkway(0, -114, 0, -148, 12, 3.8);
  addWalkway(0, -148, -12, -155, 5, 3.2);
  addWalkway(0, -148, 13, -155, 5, 3.2);

  // =========================================================================
  // ZONE 20 - LANDMARK #399: DienKinhThien_HoangThanh_LongMach (Hall of Heaven)
  // =========================================================================
  {
    const hx = -14;
    const hz = -164;
    const hy = SUMMIT_Y;
    ctx.registry.registerBox(hx - 9.2, hx + 9.2, hz - 7.6, hz + 8.6, 'building', 'dien_kinh_thien_thang_long');

    const hall = new THREE.Group();
    hall.name = 'DienKinhThien_HoangThanh_LongMach';
    hall.position.set(hx, hy - 0.1, hz);
    hall.rotation.y = 0.22;

    // Two-tier imperial carved stone & mother-of-pearl foundation terrace with 24K gold moldings
    const base1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(15.4, 1.45, 11.2)),
      ctx.materials.darkStonePlinth,
    );
    base1.position.y = 0.72;
    base1.receiveShadow = true;
    base1.castShadow = true;
    hall.add(base1);

    for (const cy of [0.08, 1.44]) {
      const terraceGoldTrim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(15.66, 0.12, 11.46)),
        ctx.materials.goldLeaf24K,
      );
      terraceGoldTrim.position.y = cy;
      hall.add(terraceGoldTrim);
    }

    const base2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(13.8, 0.65, 9.6)),
      ctx.materials.nacreIridescent,
    );
    base2.position.y = 1.75;
    hall.add(base2);

    // Iconic 3-flight Thang Long Dragon Stairways (Them Rong) flanked by 4 gilded dragon rails
    for (let s = 0; s < 5; s++) {
      const t = s / 4;
      const step = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(9.6, 0.24, 0.65)),
        s % 2 === 0 ? ctx.materials.darkStonePlinth : ctx.materials.rosewoodPolished,
      );
      step.position.set(0, 0.28 + t * 1.55, 7.6 - t * 2.4);
      hall.add(step);
    }

    for (const rx of [-4.6, -1.6, 1.6, 4.6]) {
      const dragonRail = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.46, 1.25, 3.6)),
        ctx.materials.goldLeaf24K,
      );
      dragonRail.position.set(rx, 1.35, 6.45);
      dragonRail.rotation.x = 0.42;
      hall.add(dragonRail);

      const dragonCrest = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 10, 8)),
        ctx.materials.nacreIridescent,
      );
      dragonCrest.position.set(rx, 0.92, 8.15);
      hall.add(dragonCrest);
    }

    // Crimson imperial throne pavilion back wall (360° detailed) & central golden Ngai Vang throne dais
    const backWall = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.6, 4.4, 1.2)),
      ctx.materials.vermilionLacquer,
    );
    backWall.position.set(0, 4.25, -3.4);
    backWall.castShadow = true;
    hall.add(backWall);

    // Rear facade 24K gold-leaf panel frame & mother-of-pearl medallion (eliminates blank rear wall)
    const rearGoldFrame = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.4, 3.1, 0.12)),
      ctx.materials.goldLeaf24K,
    );
    rearGoldFrame.position.set(0, 4.25, -4.02);
    hall.add(rearGoldFrame);

    const rearVermilionInset = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(7.9, 2.65, 0.15)),
      ctx.materials.vermilionLacquer,
    );
    rearVermilionInset.position.set(0, 4.25, -4.03);
    hall.add(rearVermilionInset);

    const rearNacreMedallion = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 20)),
      ctx.materials.nacreIridescent,
    );
    rearNacreMedallion.rotation.x = Math.PI / 2;
    rearNacreMedallion.position.set(0, 4.25, -4.11);
    hall.add(rearNacreMedallion);

    const throneScreen = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(5.8, 3.2, 0.32)),
      ctx.materials.goldLeaf24K,
    );
    throneScreen.position.set(0, 3.85, -2.55);
    hall.add(throneScreen);

    const throneNacreEmblem = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 20)),
      ctx.materials.nacreIridescent,
    );
    throneNacreEmblem.rotation.x = Math.PI / 2;
    throneNacreEmblem.position.set(0, 4.05, -2.37);
    hall.add(throneNacreEmblem);

    const throneDais = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.2, 0.95, 2.2)),
      ctx.materials.goldLeaf24K,
    );
    throneDais.position.set(0, 2.55, -1.1);
    hall.add(throneDais);

    const throneGlow = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.45, 10, 8)),
      ctx.materials.lanternAmberGlow,
    );
    throneGlow.position.set(0, 4.45, -1.1);
    hall.add(throneGlow);

    // 10 Grand Vermilion & 24K Gold Perimeter Pillars
    const pillarXs = [-5.8, -2.9, 0, 2.9, 5.8];
    for (const px of pillarXs) {
      for (const pz of [-3.9, 3.9]) {
        hall.add(
          createTraditionalColumn(ctx, {
            id: `kinhthien_col_${px}_${pz}`,
            x: px,
            z: pz,
            supportY: 2.05,
            height: 4.5,
            radius: 0.22,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    // Imperial gilded signboard under front eave
    const plaque = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(4.8, 0.98, 0.25)),
      ctx.materials.goldLeaf24K,
    );
    plaque.position.set(0, 5.75, 4.05);
    hall.add(plaque);

    // Sweeping Double-Tier Imperial Golden & Mother-of-Pearl Roofs
    hall.add(
      createCurvedRoofAssembly(ctx, {
        id: 'kinhthien_lower_roof',
        width: 14.0,
        depth: 9.8,
        height: 2.1,
        eaveBaseY: 6.5,
        eaveCurveLift: 0.92,
        overhang: 1.25,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    const upperClearstory = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.8, 1.55, 5.8)),
      ctx.materials.vermilionLacquer,
    );
    upperClearstory.position.y = 8.95;
    hall.add(upperClearstory);

    hall.add(
      createCurvedRoofAssembly(ctx, {
        id: 'kinhthien_upper_roof',
        width: 9.6,
        depth: 6.4,
        height: 2.05,
        eaveBaseY: 9.65,
        eaveCurveLift: 0.85,
        overhang: 1.0,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    // Glowing imperial sun pearl crowning the top roof ridge
    const sunOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.55, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    sunOrb.position.y = 12.4;
    hall.add(sunOrb);
    sunOrb.userData.animated = true;
    hallSunPearl = sunOrb;

    outer.add(hall);
    ctx.recordAnchor('dien_kinh_thien_base', 'DienKinhThienThangLong', hy, hy - 0.1, 'downward');
  }

  // =========================================================================
  // ZONE 20 - LANDMARK #400: ThapCuuLong_DaiHoanVu_VinhCuu (Nine-Dragon Crown Spire)
  // =========================================================================
  {
    const tx = 16;
    const tz = -164;
    const ty = SUMMIT_Y;
    ctx.registry.registerBox(tx - 8.2, tx + 8.2, tz - 8.2, tz + 8.2, 'building', 'thap_cuu_long_vinh_cuu');

    const spire = new THREE.Group();
    spire.name = 'ThapCuuLong_DaiHoanVu_VinhCuu';
    spire.position.set(tx, ty - 0.1, tz);
    spire.rotation.y = -0.22;

    // Monumental two-tier octagonal stone & golden lotus altar base
    const altar1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(7.0, 7.6, 1.35, 8)),
      ctx.materials.darkStonePlinth,
    );
    altar1.position.y = 0.68;
    altar1.receiveShadow = true;
    altar1.castShadow = true;
    spire.add(altar1);

    const altar2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(5.6, 6.1, 0.72, 8)),
      ctx.materials.goldLeaf24K,
    );
    altar2.position.y = 1.7;
    spire.add(altar2);

    // 8 Perimeter gilded dragon-lantern balustrade pillars around the octagonal altar
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 6.35;
      const pz = Math.sin(a) * 6.35;
      const post = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.18, 0.22, 1.65, 8)),
        ctx.materials.rosewoodPolished,
      );
      post.position.set(px, 2.0, pz);
      spire.add(post);

      const finial = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.SphereGeometry(0.28, 10, 8)),
        i % 2 === 0 ? ctx.materials.goldLeaf24K : ctx.materials.nacreIridescent,
      );
      finial.position.set(px, 2.95, pz);
      spire.add(finial);
    }

    // 3 Ascending octagonal vermilion, pearl, and 24K gold pavilion tiers
    const tierSpecs: Array<{ r: number; h: number; y: number; roofR: number; mat: THREE.Material }> = [
      { r: 4.1, h: 3.1, y: 3.6, roofR: 5.7, mat: ctx.materials.vermilionLacquer },
      { r: 3.0, h: 2.6, y: 6.75, roofR: 4.5, mat: ctx.materials.nacreIridescent },
      { r: 2.05, h: 2.35, y: 9.5, roofR: 3.3, mat: ctx.materials.vermilionLacquer },
    ];
    for (let i = 0; i < tierSpecs.length; i++) {
      const t = tierSpecs[i];
      const core = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(t.r, t.r * 1.04, t.h, 8)),
        t.mat,
      );
      core.position.y = t.y;
      core.castShadow = true;
      spire.add(core);

      const eaveRoof = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.ConeGeometry(t.roofR, 1.45, 8)),
        i % 2 === 0 ? ctx.materials.goldLeaf24K : ctx.materials.nacreIridescent,
      );
      eaveRoof.position.y = t.y + t.h * 0.5 + 0.52;
      eaveRoof.castShadow = true;
      spire.add(eaveRoof);

      const rimBand = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.TorusGeometry(t.roofR * 0.94, 0.14, 6, 8)),
        ctx.materials.goldLeaf24K,
      );
      rimBand.rotation.x = Math.PI / 2;
      rimBand.position.y = t.y + t.h * 0.5 - 0.12;
      spire.add(rimBand);
    }

    // Gilded lotus pedestal & slowly orbiting Celestial Nine-Dragon Armillary Crown at the summit!
    const mast = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.28, 0.55, 2.8, 8)),
      ctx.materials.goldLeaf24K,
    );
    mast.position.y = 12.6;
    spire.add(mast);

    const ringA = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TorusGeometry(2.15, 0.14, 10, 32)),
      ctx.materials.goldLeaf24K,
    );
    ringA.position.y = 14.8;
    ringA.rotation.x = 0.55;
    spire.add(ringA);
    ringA.userData.animated = true;
    celestialRingA = ringA;

    const ringB = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TorusGeometry(1.65, 0.12, 10, 32)),
      ctx.materials.nacreIridescent,
    );
    ringB.position.y = 14.8;
    ringB.rotation.y = 0.8;
    ringB.rotation.z = 0.65;
    spire.add(ringB);
    ringB.userData.animated = true;
    celestialRingB = ringB;

    const pearlCrown = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.82, 16, 12)),
      ctx.materials.lanternAmberGlow,
    );
    pearlCrown.position.y = 14.8;
    spire.add(pearlCrown);
    pearlCrown.userData.animated = true;
    crownOrb = pearlCrown;

    outer.add(spire);
    ctx.recordAnchor('thap_cuu_long_base', 'ThapCuuLongVinhCuu', ty, ty - 0.1, 'downward');
  }

  parent.add(outer);

  return {
    update: (_delta: number, elapsed: number) => {
      if (celestialRingA) {
        celestialRingA.rotation.y = elapsed * 0.42;
      }
      if (celestialRingB) {
        celestialRingB.rotation.x = elapsed * 0.55;
        celestialRingB.rotation.z = 0.65 + Math.sin(elapsed * 0.7) * 0.25;
      }
      if (crownOrb) {
        crownOrb.scale.setScalar(1.0 + Math.sin(elapsed * 2.1) * 0.06);
      }
      if (hallSunPearl) {
        hallSunPearl.scale.setScalar(1.0 + Math.cos(elapsed * 2.0) * 0.06);
      }
    },
  };
}
