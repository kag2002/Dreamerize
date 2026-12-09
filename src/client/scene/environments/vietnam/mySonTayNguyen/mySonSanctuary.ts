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

export function buildMySonSanctuaryComplex(ctx: VietnamBuilderContext): THREE.Group {
  const pack = getOrCreateMstnPack(ctx);
  const group = new THREE.Group();
  group.name = 'MySonSanctuaryComplex';

  const cx = -350.0;
  const cz = -155.0;
  const yBase = ctx.getHeight(cx, cz);
  const courtY = yBase + 0.12;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 44.0 });

  const atlasParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  // --------------------------------------------------------------------------
  // 1. COMPACTED RED-OCHRE QUẢNG NAM LATERITE SANCTUARY PATH & CRUMBLED ENCLOSURE (MS-24..27, MR-30)
  // --------------------------------------------------------------------------
  for (let ix = -3; ix <= 3; ix++) {
    for (let iz = -2; iz <= 2; iz++) {
      const tile = remapRelief(new THREE.PlaneGeometry(7.2, 7.6), 'quangNamLateritePath');
      tile.rotateX(-Math.PI * 0.5);
      tile.translate(cx + ix * 7.2, courtY + 0.02, cz + iz * 7.6);
      atlasParts.push(tile);
    }
  }
  // Low weathered ruined brick enclosure walls with stepped broken top courses (MS-25)
  for (const sideZ of [-1, 1]) {
    for (let wx = -22; wx <= 18; wx += 8) {
      const h = 0.85 + ((Math.abs(wx) * 7) % 5) * 0.16;
      atlasParts.push(makeReliefBox(7.6, h, 0.72, 'chamRubbedBrick', cx + wx, courtY + h * 0.5, cz + sideZ * 21.5));
    }
  }
  atlasParts.push(makeReliefBox(0.75, 1.35, 42.0, 'chamRubbedBrick', cx - 24.0, courtY + 0.68, cz));

  // --------------------------------------------------------------------------
  // 2. TOWER A1 KALAN (24m) + SUBSIDIARY TOWERS + STEPPED VESTIBULE, KALA-MAKARA TYMPANUM & LINGA-YONI (MS-07..18, MR-06..22)
  // --------------------------------------------------------------------------
  addArticulatedChamKalan(atlasParts, leafParts, cx - 7.0, courtY, cz, 8.2, 23.5, 4, true);
  addArticulatedChamKalan(atlasParts, leafParts, cx - 10.5, courtY, cz - 12.2, 5.2, 15.0, 3, false);
  addArticulatedChamKalan(atlasParts, leafParts, cx - 10.0, courtY, cz + 11.8, 4.6, 12.2, 3, false);
  // Item 123 (Area Expansion): Tháp B1 subsidiary brick Kalan + Kosa Grha (Tower B5) Fire-House with boat-shaped saddle roof (Item 125)
  addArticulatedChamKalan(atlasParts, leafParts, cx + 6.5, courtY, cz - 14.5, 4.4, 11.8, 3, false);
  const kosaX = cx + 6.5;
  const kosaZ = cz + 13.5;
  atlasParts.push(
    makeReliefBox(6.2, 0.75, 4.4, 'chamSandstoneMonolith', kosaX, courtY + 0.375, kosaZ),
    makeReliefBox(5.4, 3.2, 3.6, 'chamRubbedBrick', kosaX, courtY + 2.35, kosaZ),
    makeReliefBox(1.8, 2.2, 0.45, 'chamFalseDoorArch', kosaX, courtY + 1.85, kosaZ - 1.82)
  );
  // Boat-shaped saddle roof (*Mái Hình Thuyền*) on Kosa Grha
  for (let sr = 0; sr < 5; sr++) {
    const f = sr / 4;
    atlasParts.push(
      makeReliefBox(5.8 + f * 0.85, 0.42, 3.9 - f * 2.6, 'chamRubbedBrick', kosaX, courtY + 4.15 + sr * 0.42, kosaZ)
    );
  }
  // Item 124 (Area Expansion): Group G / B4 ruined brick temple plinth with exposed sandstone Yoni pedestal (cx + 15.5, cz + 14.5)
  atlasParts.push(
    makeReliefBox(5.2, 0.85, 5.2, 'chamRubbedBrick', cx + 15.5, courtY + 0.425, cz + 14.5),
    makeReliefBox(1.35, 0.65, 1.35, 'chamSandstoneMonolith', cx + 15.5, courtY + 1.15, cz + 14.5)
  );
  // Item 133 (Area Expansion): Khe Thẻ sacred stream stone-banked creek bed & wooden footbridge along southern valley edge
  atlasParts.push(
    makeReliefBox(36.0, 0.25, 3.4, 'chamSandstoneMonolith', cx + 2.0, courtY - 0.15, cz + 23.5),
    makeReliefBox(2.8, 0.22, 4.4, 'tayNguyenDarkHardwood', cx + 8.5, courtY + 0.25, cz + 23.5)
  );

  // Unified projecting corbelled brick East Vestibule (*tiền sảnh*) for Tower A1 (MS-16..18, MR-11..18)
  const vestX = cx - 0.8;
  const vestW = 4.6;
  const vestD = 5.2;
  const vestH = 4.9;
  // Stepped brick vestibule plinth + side walls + shadowed garbhagriha interior (NO glowing orbs, NO fake smoke!)
  atlasParts.push(
    makeReliefBox(vestW + 0.8, 1.15, vestD + 0.8, 'chamRubbedBrick', vestX, courtY + 0.58, cz),
    makeReliefBox(vestW, vestH, 0.85, 'chamRubbedBrick', vestX, courtY + 1.15 + vestH * 0.5, cz - vestD * 0.5 + 0.42),
    makeReliefBox(vestW, vestH, 0.85, 'chamRubbedBrick', vestX, courtY + 1.15 + vestH * 0.5, cz + vestD * 0.5 - 0.42),
    // Deep dark recessed inner sanctum chamber
    makeReliefBox(0.35, vestH - 0.4, vestD - 1.5, 'chamDarkInterior', vestX - 1.85, courtY + 1.15 + (vestH - 0.4) * 0.5, cz)
  );
  // Stepped corbelled terracotta brick barrel-vault vestibule roof (ZERO raw salmon triangle! MR-11)
  for (let r = 0; r < 5; r++) {
    const rw = vestW + 0.4 - r * 0.22;
    const rd = vestD + 0.5 - r * 0.78;
    atlasParts.push(makeReliefBox(rw, 0.46, Math.max(0.8, rd), 'chamRubbedBrick', vestX, courtY + 1.15 + vestH + 0.23 + r * 0.44, cz));
  }
  // Monolithic grey-buff sandstone post-and-lintel doorway frame + high-relief Kala-Makara & Apsara tympanum! (MS-15, MR-12..17)
  const portalX = vestX + vestW * 0.5 + 0.12;
  atlasParts.push(
    makeReliefBox(0.68, 3.65, 0.58, 'chamSandstoneMonolith', portalX, courtY + 1.15 + 1.82, cz - 1.32),
    makeReliefBox(0.68, 3.65, 0.58, 'chamSandstoneMonolith', portalX, courtY + 1.15 + 1.82, cz + 1.32),
    makeReliefBox(0.86, 0.68, 3.65, 'chamSandstoneMonolith', portalX, courtY + 1.15 + 3.85, cz),
    // Horseshoe monolithic sandstone Kala-Makara & Dancing Apsara relief tympanum
    makeReliefBox(0.36, 1.95, 2.85, 'chamSandstoneMonolith', portalX, courtY + 1.15 + 5.15, cz),
    makeArtPlane(2.65, 1.78, 'kalaMakaraTympanum', portalX + 0.20, courtY + 1.15 + 5.15, cz, Math.PI * 0.5)
  );
  // Stepped brick entrance stairs flanked by stepped cheek walls (MS-17, MR-18)
  for (let s = 0; s < 5; s++) {
    const sx = portalX + 0.55 + s * 0.45;
    const sh = 1.12 - s * 0.20;
    atlasParts.push(
      makeReliefBox(0.48, sh, 2.6, 'chamSandstoneMonolith', sx, courtY + sh * 0.5, cz),
      makeReliefBox(0.52, sh + 0.35, 0.42, 'chamRubbedBrick', sx, courtY + (sh + 0.35) * 0.5, cz - 1.52),
      makeReliefBox(0.52, sh + 0.35, 0.42, 'chamRubbedBrick', sx, courtY + (sh + 0.35) * 0.5, cz + 1.52)
    );
  }
  // Authentic carved dark sandstone Linga-Yoni altar pedestal cleanly seated inside vestibule (MR-20..21)
  const lyX = vestX - 0.45;
  const lyY = courtY + 1.18;
  atlasParts.push(
    makeReliefBox(1.55, 0.58, 1.55, 'chamSandstoneMonolith', lyX, lyY + 0.29, cz),
    makeReliefBox(1.25, 0.24, 1.25, 'chamSandstoneMonolith', lyX, lyY + 0.68, cz),
    makeReliefBox(1.62, 0.28, 1.62, 'chamSandstoneMonolith', lyX, lyY + 0.92, cz),
    // Projecting Yoni drainage spout (somasutra)
    makeReliefBox(0.28, 0.22, 0.85, 'chamSandstoneMonolith', lyX, lyY + 0.92, cz - 1.15),
    // Tripartite Linga (octagonal base collar + rounded domed cylinder — trimmed to 8 segs for zero-loss perf)
    makeReliefCyl(0.26, 0.28, 0.38, 8, 'chamSandstoneMonolith', lyX, lyY + 1.25, cz),
    makeReliefCyl(0.24, 0.25, 0.52, 8, 'chamSandstoneMonolith', lyX, lyY + 1.68, cz)
  );
  const lingaDome = remapRelief(new THREE.SphereGeometry(0.24, 8, 6), 'chamSandstoneMonolith');
  lingaDome.translate(lyX, lyY + 1.94, cz);
  atlasParts.push(lingaDome);

  // Item 136: Warm amber oil-lamp niche PointLight inside Tower A1 Garbhagriha vestibule
  const mySonSanctumLight = new THREE.PointLight('#ffaa44', 3.4, 11, 1.5);
  mySonSanctumLight.position.set(lyX + 0.8, lyY + 1.85, cz);
  group.add(mySonSanctumLight);

  // --------------------------------------------------------------------------
  // 3. UNOBSTRUCTED AXIAL MANDAPA PILLARED BRICK HALL AT (-312, -135) (MR-23..26)
  // Twin symmetrical rows of articulated fluted brick pillars flanking the open central processional axis!
  // --------------------------------------------------------------------------
  const mX = cx + 8.5;
  atlasParts.push(
    makeReliefBox(10.4, 0.82, 8.6, 'chamRubbedBrick', mX, courtY + 0.41, cz),
    makeReliefBox(10.8, 0.22, 9.0, 'chamSandstoneMonolith', mX, courtY + 0.11, cz)
  );
  // 2 symmetrical rows × 3 articulated fluted brick columns (z = -2.85 and +2.85 -> wide unobstructed central axis!)
  for (const mxOff of [-3.4, 0, 3.4]) {
    for (const mzOff of [-2.85, 2.85]) {
      atlasParts.push(
        makeReliefBox(1.28, 0.36, 1.28, 'chamSandstoneMonolith', mX + mxOff, courtY + 1.0, cz + mzOff),
        makeReliefBox(0.96, 3.45, 0.96, 'chamCarvedPilaster', mX + mxOff, courtY + 2.90, cz + mzOff),
        makeReliefBox(1.24, 0.32, 1.24, 'chamSandstoneMonolith', mX + mxOff, courtY + 4.78, cz + mzOff)
      );
    }
  }
  // Low ruined brick perimeter curb along Mandapa flanks
  for (const mzOff of [-4.05, 4.05]) {
    atlasParts.push(
      makeReliefBox(9.8, 0.72, 0.48, 'chamRubbedBrick', mX, courtY + 1.18, cz + mzOff),
      // Item 127: Cham Bổ Trụ floral Giun Xoắn terracotta relief bands along Mandapa flanks
      makeReliefBox(9.6, 0.24, 0.56, 'chamCarvedPilaster', mX, courtY + 1.62, cz + mzOff)
    );
  }
  // Item 126 & 131: Carved sandstone Nandi bull pedestal & Bia Ký Chăm inscription stele beside Mandapa
  atlasParts.push(
    makeReliefBox(1.55, 0.58, 1.05, 'chamSandstoneMonolith', mX + 6.2, courtY + 0.29, cz - 2.6),
    makeReliefBox(0.95, 0.55, 0.55, 'chamSandstoneMonolith', mX + 6.2, courtY + 0.85, cz - 2.6),
    makeReliefBox(0.85, 0.35, 0.55, 'chamSandstoneMonolith', mX + 4.2, courtY + 0.18, cz + 5.8),
    makeReliefBox(0.65, 1.45, 0.22, 'chamSandstoneMonolith', mX + 4.2, courtY + 1.08, cz + 5.8)
  );
  // Item 132: Timber-framed archaeological protective shelter over delicate sandstone fragments
  const shX = cx + 12.5;
  const shZ = cz - 14.5;
  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-1.1, 1.1]) {
      atlasParts.push(makeReliefCyl(0.08, 0.09, 2.75, 6, 'tayNguyenDarkHardwood', shX + sx, courtY + 1.225, shZ + sz));
    }
  }
  atlasParts.push(
    makeReliefBox(3.4, 0.16, 2.8, 'nhaRongGrassThatch', shX, courtY + 2.58, shZ),
    makeReliefBox(1.2, 0.75, 0.9, 'chamSandstoneMonolith', shX, courtY + 0.38, shZ)
  );

  // --------------------------------------------------------------------------
  // 4. COHESIVE UNIFIED CHAM RUBBED-BRICK GOPURA ENTRANCE AT (-300, -135) (MS-19..23)
  // --------------------------------------------------------------------------
  const gopX = cx + 19.5;
  const gopWall = remapRelief(
    normalizeExtrudeUv(createArchedWallGeometry(9.6, 5.8, 3.4, 3.0, 3.9)),
    'chamRubbedBrick'
  );
  gopWall.rotateY(Math.PI * 0.5);
  gopWall.translate(gopX, courtY, cz);
  atlasParts.push(
    gopWall,
    // Monolithic sandstone doorway jambs & lintel framing the Gopura passage
    makeReliefBox(3.6, 3.8, 0.46, 'chamSandstoneMonolith', gopX, courtY + 1.9, cz - 1.55),
    makeReliefBox(3.6, 3.8, 0.46, 'chamSandstoneMonolith', gopX, courtY + 1.9, cz + 1.55),
    makeReliefBox(3.75, 0.55, 3.95, 'chamSandstoneMonolith', gopX, courtY + 4.05, cz),
    // Fluted Cham pilasters & stepped diminishing brick superstructure with corner tháp góc!
    makeReliefBox(3.85, 0.42, 10.1, 'chamCarvedPilaster', gopX, courtY + 5.95, cz),
    makeReliefBox(3.1, 1.95, 7.6, 'chamRubbedBrick', gopX, courtY + 7.12, cz),
    makeReliefBox(3.5, 0.36, 8.1, 'chamCarvedPilaster', gopX, courtY + 8.25, cz),
    makeReliefBox(2.3, 1.65, 5.4, 'chamRubbedBrick', gopX, courtY + 9.25, cz),
    makeReliefCyl(0.16, 0.55, 1.1, 8, 'chamSandstoneMonolith', gopX, courtY + 10.6, cz),
    // Item 128: Gopura miniature corner Tháp Góc spires on superstructure
    makeReliefBox(0.55, 0.95, 0.55, 'chamRubbedBrick', gopX, courtY + 8.85, cz - 3.6),
    makeReliefBox(0.55, 0.95, 0.55, 'chamRubbedBrick', gopX, courtY + 8.85, cz + 3.6),
    // Item 130 & 137: Laterite stone kerbs & UNESCO trail markers along eastern approach path
    makeReliefBox(12.0, 0.24, 0.35, 'chamSandstoneMonolith', gopX + 8.5, courtY + 0.12, cz - 2.8),
    makeReliefBox(12.0, 0.24, 0.35, 'chamSandstoneMonolith', gopX + 8.5, courtY + 0.12, cz + 2.8),
    makeReliefCyl(0.14, 0.16, 1.1, 6, 'chamSandstoneMonolith', gopX + 6.5, courtY + 0.55, cz + 3.3),
    // Grounded carved sandstone pedestals & UNESCO heritage sign
    makeReliefBox(1.15, 0.92, 1.15, 'chamSandstoneMonolith', gopX + 2.6, courtY + 0.46, cz - 2.4),
    makeReliefBox(1.15, 0.92, 1.15, 'chamSandstoneMonolith', gopX + 2.6, courtY + 0.46, cz + 2.4),
    makeReliefBox(0.16, 1.12, 2.85, 'chamRubbedBrick', gopX + 2.9, courtY + 1.25, cz + 4.8),
    makeArtPlane(2.7, 0.98, 'mySonHeritageSign', gopX + 3.02, courtY + 1.25, cz + 4.8, Math.PI * 0.5)
  );

  // Foreground carved sandstone relic fragments & brick rubble (replacing generic grey boulders! MS-26, MR-27..28)
  for (const [rx, rz, rot] of [
    [cx + 12.5, cz + 10.2, 0.4], [cx + 2.5, cz - 13.5, -0.6], [cx + 15.2, cz - 9.8, 0.9],
    // Item 135: Additional fallen carved sandstone architraves & mossy brick mounds in Khu A/B ruin field
    [cx - 3.5, cz + 16.5, 0.25], [cx - 15.5, cz - 17.5, -0.45]
  ]) {
    atlasParts.push(
      makeReliefBox(2.2, 0.58, 0.72, 'chamSandstoneMonolith', rx, courtY + 0.29, rz, rot),
      makeReliefBox(1.1, 0.45, 0.85, 'chamRubbedBrick', rx + 1.2, courtY + 0.22, rz - 0.6, rot + 0.5)
    );
  }
  // Item 134 + Round 94: Tropical Dương Xỉ (tree ferns) & wild jungle clumps around ruined brick enclosure walls, walkway edges & Mandapa plinth corners
  for (const [fx, fz, sc] of [
    [cx - 21.5, cz + 18.5, 1.0], [cx - 21.5, cz - 18.5, 1.0], [cx + 4.5, cz + 20.0, 1.0], [cx - 17.0, cz + 20.0, 1.0],
    [cx - 8.5, cz + 21.5, 1.0], [cx + 12.0, cz + 19.5, 1.0], [cx - 2.0, cz + 22.0, 1.0], [cx + 18.5, cz + 17.5, 1.0],
    [cx - 14.0, cz + 23.0, 1.0], [cx + 8.0, cz + 22.5, 1.0],
    // Round 94: Inner courtyard ruin-rooted ferns beside brick walkways, Kalan plinth bases & Mandapa walls
    [cx - 13.8, cz + 7.2, 0.78], [cx - 13.5, cz + 15.6, 0.85], [cx - 6.2, cz + 14.5, 0.72],
    [cx - 1.5, cz + 7.5, 0.68], [cx + 2.8, cz + 8.2, 0.72], [cx + 6.4, cz + 6.8, 0.68],
    [cx - 12.5, cz - 6.2, 0.76], [cx - 2.8, cz - 6.4, 0.68], [cx + 3.2, cz - 8.8, 0.74],
    [cx + 11.2, cz + 4.8, 0.72], [cx + 11.2, cz - 5.2, 0.72], [cx - 16.5, cz + 3.5, 0.92],
    // Round 100: Lush eye-level NE/North understory jungle shrubs sealing the right-hand distant water/horizon gap under tree trunks
    [cx + 10.5, cz - 18.5, 2.25], [cx + 15.5, cz - 19.5, 2.40], [cx + 20.5, cz - 18.0, 2.50],
    [cx + 25.0, cz - 16.5, 2.55], [cx + 13.5, cz - 23.0, 2.65], [cx + 19.5, cz - 22.5, 2.75],
    [cx + 24.5, cz - 21.5, 2.65], [cx + 29.0, cz - 19.5, 2.50],
    // Courtyard-edge & Mandapa brick-pillar base tropical ferns for authentic 1,000-year-old Cham ruin texture
    [cx + 15.8, cz + 1.8, 0.76], [cx + 16.8, cz - 2.4, 0.74], [cx + 9.2, cz + 9.8, 0.72], [cx + 13.8, cz + 8.6, 0.78]
  ] as const) {
    appendBotanicalSprayCluster(leafParts, fx, courtY + 0.45 * sc, fz, 1.55 * sc, 0.85 * sc, 1.55 * sc, 0x2c6622, fx * 7 + fz, 6);
  }

  // --------------------------------------------------------------------------
  // 5. DENSE QUẢNG NAM TROPICAL RAINFOREST VALLEY AMPHITHEATER FRAMING MỸ SƠN (MS-28..30, MR-31)
  // Envelops the ancient Cham Kalan valley in towering multi-tiered tropical jungle & masks distant horizon clutter!
  // --------------------------------------------------------------------------
  const valleyPalette = [0x1c4d20, 0x296326, 0x387830, 0x22551e, 0x458438];
  const jungleSpots: Array<[number, number, number, number]> = [
    // Inner sanctuary forest ring (strictly clear of POI 26 lens at -322, -130!)
    [cx - 32, cz - 24, 1.65, 101], [cx - 34, cz - 6, 1.75, 102], [cx - 33, cz + 12, 1.60, 103],
    [cx - 28, cz + 26, 1.68, 104], [cx - 12, cz + 28, 1.58, 105], [cx + 6, cz + 27, 1.48, 106],
    [cx - 16, cz - 27, 1.72, 107], [cx + 2, cz - 26, 1.68, 108], [cx + 18, cz - 24, 1.62, 109],
    [cx - 24, cz - 18, 1.48, 110], [cx - 22, cz + 18, 1.46, 111], [cx + 31, cz + 10, 1.54, 112],
    // Towering Chò Chỉ dipterocarp & mountain rainforest curtain sweeping across West, NW, North & NE valley rim!
    [cx - 42, cz - 14, 2.05, 113], [cx - 44, cz + 14, 2.00, 114], [cx - 38, cz + 32, 1.88, 115],
    [cx - 44, cz - 30, 2.25, 116], [cx - 30, cz - 36, 2.35, 117], [cx - 16, cz - 38, 2.40, 118],
    [cx - 2, cz - 38, 2.45, 119], [cx + 12, cz - 36, 2.55, 120], [cx + 26, cz - 34, 2.45, 121],
    [cx - 38, cz - 46, 2.55, 122], [cx - 22, cz - 48, 2.65, 123], [cx - 6, cz - 48, 2.60, 124],
    [cx + 10, cz - 46, 2.75, 125], [cx + 24, cz - 44, 2.70, 126], [cx + 38, cz - 36, 2.40, 127],
    [cx - 50, cz - 22, 2.30, 128], [cx - 52, cz - 4, 2.20, 129], [cx - 50, cz + 22, 2.15, 130],
    // Extra tall rainforest canopy wall on North-East / North-Center ridge framing the Cham towers against emerald jungle
    [cx + 4, cz - 58, 2.85, 131], [cx + 20, cz - 56, 2.95, 132], [cx + 34, cz - 50, 2.75, 133],
    [cx - 12, cz - 58, 2.75, 134], [cx - 28, cz - 56, 2.65, 135], [cx + 44, cz - 22, 2.15, 136],
    // Round 94: Towering SW & West Quảng Nam dipterocarp mountain jungle framing the previously bare left sky behind Tháp B3/B4!
    [cx - 24, cz + 24, 2.35, 137], [cx - 32, cz + 22, 2.55, 138], [cx - 38, cz + 16, 2.65, 139],
    [cx - 42, cz + 26, 2.75, 140], [cx - 30, cz + 34, 2.60, 141], [cx - 18, cz + 36, 2.45, 142],
    [cx - 46, cz + 6, 2.70, 143], [cx - 48, cz + 34, 2.85, 144], [cx - 36, cz + 44, 2.80, 145],
    [cx - 22, cz + 46, 2.65, 146]
  ];
  for (const [tx, tz, ts, tSeed] of jungleSpots) {
    const ty = ctx.getHeight(tx, tz);
    addOrganicTree(barkParts, leafParts, tx, ty - 0.35, tz, ts, tSeed, valleyPalette, ts > 2.2);
  }

  // Merge all Mỹ Sơn batches
  const foliageMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    : ctx.materials.stone;

  const atlasMesh = createMergedMesh('MySonAtlasMesh', atlasParts, pack.mySonTayNguyenMasterAtlasMat, true, true);
  if (atlasMesh) group.add(atlasMesh);
  const barkMesh = createMergedMesh('MySonBarkMesh', barkParts, ctx.materials.bark, true, true);
  if (barkMesh) group.add(barkMesh);
  const leafMesh = createMergedMesh('MySonJungleMesh', leafParts, foliageMat, true, false);
  if (leafMesh) group.add(leafMesh);

  // ==========================================================================
  // WAVE 2 UPGRADES (Items 321–340): Mỹ Sơn A10 Linga-Yoni Shrine, E1 Altar,
  // Archaeology Dig Walkways, Excavation Trench, Sculpture Garden & Khe Thẻ
  // ==========================================================================
  const w2MsAtlas: THREE.BufferGeometry[] = [];
  const w2MsLeaf: THREE.BufferGeometry[] = [];

  // 321: Đài Thờ Linga-Yoni Khu A10 exposed monolithic sandstone shrine on stepped brick platform (cx + 1.5, cz - 14.5)
  const a10X = cx + 1.5;
  const a10Z = cz - 14.5;
  w2MsAtlas.push(
    makeReliefBox(4.4, 0.65, 4.4, 'chamRubbedBrick', a10X, courtY + 0.32, a10Z),
    makeReliefBox(1.85, 0.68, 1.85, 'chamSandstoneMonolith', a10X, courtY + 0.98, a10Z),
    makeReliefBox(0.32, 0.22, 0.95, 'chamSandstoneMonolith', a10X, courtY + 1.15, a10Z - 1.25),
    makeReliefCyl(0.28, 0.30, 0.85, 6, 'chamSandstoneMonolith', a10X, courtY + 1.72, a10Z)
  );
  // 322: Carved sandstone Bệ Thờ Mỹ Sơn E1 pedestal beside Group B/C (cx - 1.0, cz + 14.2)
  w2MsAtlas.push(
    makeReliefBox(3.2, 0.85, 3.2, 'chamSandstoneMonolith', cx - 1.0, courtY + 0.42, cz + 14.2),
    makeReliefBox(2.4, 0.65, 2.4, 'chamCarvedPilaster', cx - 1.0, courtY + 1.15, cz + 14.2)
  );
  // 323–324: Elevated timber-planked Archaeology Dig Walkways & viewing deck with sleepers & interpretive lectern facing Tower A1
  w2MsAtlas.push(
    makeReliefBox(14.5, 0.32, 1.65, 'splitBambooDeck', cx + 3.5, courtY + 0.16, cz + 7.2),
    makeReliefBox(1.65, 0.32, 16.0, 'splitBambooDeck', cx - 2.8, courtY + 0.16, cz - 6.8),
    makeReliefBox(3.6, 0.36, 2.8, 'splitBambooDeck', cx + 3.8, courtY + 0.18, cz + 5.8),
    makeReliefBox(0.65, 0.95, 0.48, 'tayNguyenDarkHardwood', cx + 2.4, courtY + 0.85, cz + 5.8)
  );
  for (let wp = 0; wp < 5; wp++) {
    w2MsAtlas.push(
      makeReliefCyl(0.05, 0.06, 1.25, 5, 'tayNguyenDarkHardwood', cx - 2.5 + wp * 3.2, courtY + 0.48, cz + 8.1)
    );
  }
  // 325: Active archaeological excavation grid trench with timber shoring & exposed ancient brick courses (cx + 14.2, cz - 7.5)
  const trX = cx + 14.2;
  const trZ = cz - 7.5;
  w2MsAtlas.push(
    makeReliefBox(4.2, 0.28, 0.22, 'tayNguyenDarkHardwood', trX, courtY + 0.18, trZ - 1.8),
    makeReliefBox(4.2, 0.28, 0.22, 'tayNguyenDarkHardwood', trX, courtY + 0.18, trZ + 1.8),
    makeReliefBox(3.4, 0.32, 2.8, 'chamRubbedBrick', trX, courtY + 0.08, trZ)
  );
  // 326–327: Open-air sandstone Vườn Điêu Khắc Chăm relic plinths & inventory tags along eastern path (cx + 15.8, cz + 5.5)
  for (let rs = 0; rs < 3; rs++) {
    const rz = cz + 3.2 + rs * 2.4;
    w2MsAtlas.push(
      makeReliefBox(1.15, 0.45, 1.15, 'chamSandstoneMonolith', cx + 15.8, courtY + 0.22, rz),
      makeReliefCyl(0.28, 0.34, 0.88, 6, 'chamCarvedPilaster', cx + 15.8, courtY + 0.88, rz),
      makeReliefBox(0.22, 0.35, 0.14, 'tayNguyenDarkHardwood', cx + 16.6, courtY + 0.18, rz)
    );
  }
  // 328–331: Tháp B3/B6 ruined subsidiary brick walls, A1 sacred water-drainage basin, Mandapa guardian pedestals & Kosa Grha moonstone ramp
  w2MsAtlas.push(
    makeReliefBox(4.8, 2.2, 0.72, 'chamRubbedBrick', cx - 2.0, courtY + 1.1, cz - 17.5),
    makeReliefBox(0.72, 1.85, 4.2, 'chamRubbedBrick', cx - 4.2, courtY + 0.92, cz - 15.6),
    // 329: Ancient brick-lined Chăm sacred water-drainage basin beside A1 north Somasutra
    makeReliefBox(1.85, 0.38, 1.85, 'chamRubbedBrick', cx - 1.2, courtY + 0.18, cz - 4.2),
    // 330: Sandstone Ganesha/Dvarapala guardian pedestals flanking Mandapa steps
    makeReliefBox(0.95, 1.15, 0.95, 'chamSandstoneMonolith', mX + 5.8, courtY + 0.58, cz - 1.8),
    makeReliefBox(0.95, 1.15, 0.95, 'chamSandstoneMonolith', mX + 5.8, courtY + 0.58, cz + 1.8),
    // 331: Stepped laterite ramp & sandstone moonstone leading into Kosa Grha (Tower B5)
    makeReliefCyl(1.15, 1.25, 0.24, 6, 'chamSandstoneMonolith', kosaX, courtY + 0.14, kosaZ - 2.8)
  );
  // 332–333, 339: Khe Thẻ stream footbridge handrails/abutments, mossy river boulders & purple Hoa Mua clumps
  for (const s of [-1, 1]) {
    w2MsAtlas.push(
      makeReliefBox(0.14, 0.92, 4.4, 'tayNguyenDarkHardwood', cx + 8.5 + s * 1.32, courtY + 0.78, cz + 23.5),
      makeReliefBox(2.2, 0.85, 1.65, 'volcanicBasaltRock', cx + 3.5 + s * 8.5, courtY + 0.18, cz + 22.0)
    );
    appendBotanicalSprayCluster(w2MsLeaf, cx + 8.5 + s * 3.8, courtY + 0.38, cz + 21.5, 0.95, 0.55, 0.95, 0x6c3a82, s * 19 + 41, 5);
  }
  // 334–338, 340: UNESCO visitor rest-shelter (all 4 corner posts!), site-museum kiosk, conservation table, drainage crossing, uplight boxes & trail posts
  w2MsAtlas.push(
    // 334: Visitor rest-shelter outside eastern Gopura (cx + 26.5, cz - 7.5)
    makeReliefBox(4.8, 0.24, 3.6, 'chamSandstoneMonolith', cx + 26.5, courtY + 0.12, cz - 7.5),
    makeReliefCyl(0.10, 0.12, 2.95, 5, 'tayNguyenDarkHardwood', cx + 24.4, courtY + 1.48, cz - 9.0),
    makeReliefCyl(0.10, 0.12, 2.95, 5, 'tayNguyenDarkHardwood', cx + 28.6, courtY + 1.48, cz - 9.0),
    makeReliefCyl(0.10, 0.12, 2.95, 5, 'tayNguyenDarkHardwood', cx + 24.4, courtY + 1.48, cz - 6.0),
    makeReliefCyl(0.10, 0.12, 2.95, 5, 'tayNguyenDarkHardwood', cx + 28.6, courtY + 1.48, cz - 6.0),
    makeReliefBox(5.4, 0.24, 4.2, 'nhaRongGrassThatch', cx + 26.5, courtY + 2.88, cz - 7.5),
    // 335: Site-museum information kiosk (cx + 27.5, cz + 7.5)
    makeReliefBox(4.4, 2.6, 3.2, 'tayNguyenDarkHardwood', cx + 27.5, courtY + 1.35, cz + 7.5),
    makeReliefBox(5.0, 0.35, 3.8, 'nhaRongGrassThatch', cx + 27.5, courtY + 2.82, cz + 7.5),
    // 336: Sandstone conservation table under protective shelter
    makeReliefBox(1.85, 0.72, 1.05, 'chamSandstoneMonolith', shX + 0.6, courtY + 0.36, shZ),
    // 337–338, 340: Causeway stepping crossing, angled uplight housings at A1 portal & directional trail posts
    makeReliefBox(1.85, 0.16, 4.8, 'chamSandstoneMonolith', gopX + 4.5, courtY + 0.08, cz),
    makeReliefBox(0.38, 0.26, 0.38, 'chamSandstoneMonolith', portalX + 3.2, courtY + 0.14, cz - 2.2),
    makeReliefBox(0.38, 0.26, 0.38, 'chamSandstoneMonolith', portalX + 3.2, courtY + 0.14, cz + 2.2),
    makeReliefCyl(0.08, 0.09, 1.55, 5, 'tayNguyenDarkHardwood', cx + 14.5, courtY + 0.78, cz + 2.8)
  );

  const w2MsAtlasMesh = createMergedMesh('MySonWave2Atlas', w2MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w2MsAtlasMesh) group.add(w2MsAtlasMesh);
  const w2MsLeafMesh = createMergedMesh('MySonWave2Leaf', w2MsLeaf, foliageMat, false, false);
  if (w2MsLeafMesh) group.add(w2MsLeafMesh);

  // ==========================================================================
  // WAVE 3 UPGRADES (Items 641–680): Group C1 Kalan, Group D Brick Colonnade
  // & Sandstone Lintels, Group B Enclosure, Walkway Spurs & Jungle Canopy
  // ==========================================================================
  const w3MsAtlas: THREE.BufferGeometry[] = [];
  const w3MsLeaf: THREE.BufferGeometry[] = [];

  // 641–644: Khu C (Group C1 Sanctuary Kalan) at (cx - 17.5, cz + 6.2 — clear of subsidiary towers!) with deep retaining skirt, sandstone lintel, tiered Sikhara & interior Yoni
  const c1X = cx - 17.5;
  const c1Z = cz + 6.2;
  const c1Y = Math.max(
    ctx.getHeight(c1X, c1Z),
    ctx.getHeight(c1X - 3.6, c1Z - 3.6),
    ctx.getHeight(c1X + 3.6, c1Z - 3.6),
    ctx.getHeight(c1X - 3.6, c1Z + 3.6),
    ctx.getHeight(c1X + 3.6, c1Z + 3.6)
  );
  w3MsAtlas.push(
    makeReliefBox(7.2, 6.2, 7.2, 'chamRubbedBrick', c1X, c1Y - 2.9, c1Z),
    makeReliefBox(5.8, 4.4, 5.8, 'chamRubbedBrick', c1X, c1Y + 2.35, c1Z),
    // 642: East corbelled portal & carved sandstone lintel slab
    makeReliefBox(2.0, 3.2, 2.6, 'chamRubbedBrick', c1X + 3.2, c1Y + 1.75, c1Z),
    makeReliefBox(0.65, 0.58, 2.8, 'chamSandstoneMonolith', c1X + 4.15, c1Y + 2.95, c1Z),
    // 643: Tiered brick Sikhara upper stories & 4 corner Tháp Góc spires
    makeReliefBox(4.6, 2.4, 4.6, 'chamRubbedBrick', c1X, c1Y + 5.65, c1Z),
    makeReliefBox(3.2, 2.0, 3.2, 'chamRubbedBrick', c1X, c1Y + 7.75, c1Z),
    makeReliefCyl(0.18, 1.45, 2.2, 4, 'chamCarvedPilaster', c1X, c1Y + 9.75, c1Z, Math.PI * 0.25),
    // 644: Interior sandstone Yoni pedestal visible at east portal
    makeReliefBox(1.15, 0.55, 1.15, 'chamSandstoneMonolith', c1X + 2.4, c1Y + 0.45, c1Z)
  );
  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-2.2, 2.2]) {
      w3MsAtlas.push(makeReliefCyl(0.12, 0.45, 1.35, 4, 'chamRubbedBrick', c1X + sx, c1Y + 5.15, c1Z + sz, Math.PI * 0.25));
    }
  }

  // 645–648: Khu D (Group D Long Mandapa) ruined brick colonnade hall (cx - 17.5, cz - 5.5 — clear of subsidiary towers!) with 8 fluted brick pillars & sandstone architrave lintels
  const d1X = cx - 17.5;
  const d1Z = cz - 5.5;
  const d1Y = Math.max(
    ctx.getHeight(d1X, d1Z),
    ctx.getHeight(d1X - 4.4, d1Z - 3.0),
    ctx.getHeight(d1X + 4.4, d1Z - 3.0),
    ctx.getHeight(d1X - 4.4, d1Z + 3.0),
    ctx.getHeight(d1X + 4.4, d1Z + 3.0)
  );
  w3MsAtlas.push(
    makeReliefBox(9.6, 6.2, 6.2, 'chamRubbedBrick', d1X, d1Y - 2.9, d1Z),
    // 647: Carved sandstone architrave lintel beams spanning across brick colonnade bays
    makeReliefBox(8.6, 0.48, 0.65, 'chamSandstoneMonolith', d1X, d1Y + 3.45, d1Z - 2.0),
    makeReliefBox(8.6, 0.48, 0.65, 'chamSandstoneMonolith', d1X, d1Y + 3.45, d1Z + 2.0),
    // 648: Carved sandstone Tympanum relief slab on conservation cradle
    makeReliefBox(1.65, 1.15, 0.42, 'chamCarvedPilaster', d1X + 5.4, d1Y + 0.72, d1Z)
  );
  // 646: 8 fluted brick colonnade pillars embedded -0.15m into plinth & connecting cleanly to sandstone lintels
  for (let cp = 0; cp < 4; cp++) {
    const px = d1X - 3.3 + cp * 2.2;
    w3MsAtlas.push(
      makeReliefBox(0.58, 3.55, 0.58, 'chamRubbedBrick', px, d1Y + 1.65, d1Z - 2.0),
      makeReliefBox(0.58, 3.55, 0.58, 'chamRubbedBrick', px, d1Y + 1.65, d1Z + 2.0)
    );
  }

  // 649–663: Group B enclosure wall & Gopura, A1 sandstone Kala tympanum/lintels/Makara spouts, A10 steles,
  // Group A west wall, Mandapa piers/lintel, Kosa Grha ridge crest, Gopura jambs/stairs & Group E1 stupa ruins
  w3MsAtlas.push(
    // 649–651: Group B brick enclosure wall, Gopura gateway & B4 Somasutra catch basin
    makeReliefBox(8.6, 1.85, 0.68, 'chamRubbedBrick', cx + 12.0, courtY + 0.92, cz + 17.2),
    makeReliefBox(2.4, 2.85, 1.15, 'chamRubbedBrick', cx + 12.0, courtY + 1.42, cz + 17.2),
    makeReliefBox(2.6, 0.42, 1.25, 'chamSandstoneMonolith', cx + 12.0, courtY + 2.85, cz + 17.2),
    makeReliefBox(1.15, 0.36, 1.15, 'chamSandstoneMonolith', cx + 14.8, courtY + 0.18, cz + 11.8),
    // 652–654: Tower A1 sandstone Kala lintel relief, blind-doorway lintels & corner Makara spouts (aligned to Tower A1 at cx - 7.0!)
    makeReliefBox(0.36, 0.56, 2.8, 'chamCarvedPilaster', portalX + 0.32, courtY + 5.00, cz),
    makeReliefBox(3.75, 0.44, 0.46, 'chamSandstoneMonolith', cx - 7.0, courtY + 9.00, cz - 4.24),
    makeReliefBox(3.75, 0.44, 0.46, 'chamSandstoneMonolith', cx - 7.0, courtY + 9.00, cz + 4.24),
    makeReliefBox(0.65, 0.32, 0.45, 'chamSandstoneMonolith', cx - 7.0 + 4.35, courtY + 11.88, cz - 4.35),
    makeReliefBox(0.65, 0.32, 0.45, 'chamSandstoneMonolith', cx - 7.0 + 4.35, courtY + 11.88, cz + 4.35),
    // 655–656: Group A10 brick curb + 4 corner steles & Group A west ruined brick enclosure wall
    makeReliefBox(5.2, 0.28, 5.2, 'chamRubbedBrick', a10X, courtY + 0.14, a10Z),
    makeReliefBox(0.68, 1.65, 9.6, 'chamRubbedBrick', cx - 10.2, courtY + 0.82, cz),
    // 657–658: Mandapa entrance sandstone threshold slab & flanking cheek walls (grounded on Mandapa plinth!)
    makeReliefBox(0.65, 0.24, 2.6, 'chamSandstoneMonolith', mX + 4.85, courtY + 0.88, cz),
    makeReliefBox(1.65, 0.65, 0.38, 'chamSandstoneMonolith', mX + 5.2, courtY + 0.32, cz - 1.35),
    makeReliefBox(1.65, 0.65, 0.38, 'chamSandstoneMonolith', mX + 5.2, courtY + 0.32, cz + 1.35),
    // 659–660: Kosa Grha (Tower B5) boat-shaped ridge cresting seated cleanly on roof apex
    makeReliefBox(4.2, 0.26, 0.26, 'chamCarvedPilaster', kosaX, courtY + 6.14, kosaZ),
    // 661–663: Gopura carved sandstone east architrave relief, stairs & Group E1 miniature brick stupa ruins
    makeReliefBox(0.42, 0.48, 3.6, 'chamSandstoneMonolith', gopX + 1.72, courtY + 4.05, cz),
    makeReliefBox(1.85, 0.42, 3.2, 'chamRubbedBrick', gopX + 2.4, courtY + 0.21, cz),
    makeReliefBox(1.45, 1.65, 1.45, 'chamRubbedBrick', cx - 3.6, courtY + 0.82, cz + 14.2)
  );
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.4, 2.4]) {
      w3MsAtlas.push(makeReliefCyl(0.14, 0.18, 0.88, 5, 'chamSandstoneMonolith', a10X + sx, courtY + 0.44, a10Z + sz));
    }
  }

  // 664–680: Archaeological wooden walkway spurs to Group C1 & D1, Sculpture Garden extra plinths & 4-post awning,
  // Bia Ký Chăm canopy, Khe Thẻ stepping-stone ford, benches, uplights & jungle canopy trees
  w3MsAtlas.push(
    // 664–665: Elevated wooden walkway spurs connecting to Group C1 & Group D colonnade
    makeReliefBox(8.2, 0.28, 1.55, 'splitBambooDeck', cx - 7.5, courtY + 0.14, cz + 8.0),
    makeReliefBox(8.2, 0.28, 1.55, 'splitBambooDeck', cx - 7.5, courtY + 0.14, cz - 8.0),
    // 668: Sculpture Garden 4-post timber shade awning protecting delicate sandstone lintels
    makeReliefBox(3.4, 0.16, 4.6, 'nhaRongGrassThatch', cx + 15.8, courtY + 2.68, cz + 5.5),
    makeReliefCyl(0.08, 0.09, 2.75, 5, 'tayNguyenDarkHardwood', cx + 14.3, courtY + 1.32, cz + 3.4),
    makeReliefCyl(0.08, 0.09, 2.75, 5, 'tayNguyenDarkHardwood', cx + 17.3, courtY + 1.32, cz + 3.4),
    makeReliefCyl(0.08, 0.09, 2.75, 5, 'tayNguyenDarkHardwood', cx + 14.3, courtY + 1.32, cz + 7.6),
    makeReliefCyl(0.08, 0.09, 2.75, 5, 'tayNguyenDarkHardwood', cx + 17.3, courtY + 1.32, cz + 7.6),
    // 669: Excavation trench corner stakes & shade frame
    makeReliefCyl(0.05, 0.06, 1.85, 5, 'tayNguyenDarkHardwood', trX - 1.8, courtY + 0.92, trZ - 1.6),
    makeReliefCyl(0.05, 0.06, 1.85, 5, 'tayNguyenDarkHardwood', trX + 1.8, courtY + 0.92, trZ - 1.6),
    // 670: Bia Ký Chăm protective 4-post thatched canopy beside Mandapa
    makeReliefBox(2.2, 0.16, 2.2, 'nhaRongGrassThatch', mX + 1.2, courtY + 2.45, cz - 4.8),
    makeReliefCyl(0.07, 0.08, 2.55, 5, 'tayNguyenDarkHardwood', mX + 0.2, courtY + 1.20, cz - 5.8),
    makeReliefCyl(0.07, 0.08, 2.55, 5, 'tayNguyenDarkHardwood', mX + 2.2, courtY + 1.20, cz - 5.8),
    makeReliefCyl(0.07, 0.08, 2.55, 5, 'tayNguyenDarkHardwood', mX + 0.2, courtY + 1.20, cz - 3.8),
    makeReliefCyl(0.07, 0.08, 2.55, 5, 'tayNguyenDarkHardwood', mX + 2.2, courtY + 1.20, cz - 3.8),
    // 673–678: Rest-shelter benches, site-museum stone entry, causeway curbs, fallen fragments, UNESCO benches & uplights
    makeReliefBox(2.4, 0.45, 0.55, 'tayNguyenDarkHardwood', cx + 26.5, courtY + 0.45, cz - 8.8),
    makeReliefBox(2.2, 0.32, 1.45, 'chamSandstoneMonolith', cx + 24.8, courtY + 0.16, cz + 7.5),
    makeReliefBox(1.85, 0.46, 0.52, 'tayNguyenDarkHardwood', cx - 6.8, courtY + 0.23, cz + 2.2),
    makeReliefBox(1.15, 0.48, 0.85, 'chamSandstoneMonolith', cx - 12.2, courtY + 0.24, cz + 1.8),
    makeReliefBox(0.38, 0.26, 0.38, 'chamSandstoneMonolith', c1X + 5.2, c1Y + 0.14, c1Z),
    makeReliefBox(0.38, 0.26, 0.38, 'chamSandstoneMonolith', d1X + 5.2, d1Y + 0.14, d1Z)
  );
  // 666: Rope barrier posts along C/D spurs & 671 Khe Thẻ stepping-stone ford
  for (let sp = 0; sp < 3; sp++) {
    w3MsAtlas.push(
      makeReliefCyl(0.05, 0.06, 1.15, 5, 'tayNguyenDarkHardwood', cx - 10.5 + sp * 3.0, courtY + 0.48, cz + 8.9),
      makeReliefCyl(0.05, 0.06, 1.15, 5, 'tayNguyenDarkHardwood', cx - 10.5 + sp * 3.0, courtY + 0.48, cz - 8.9),
      makeReliefCyl(0.45, 0.52, 0.28, 6, 'volcanicBasaltRock', cx + 14.5 + sp * 1.15, courtY + 0.12, cz + 23.5)
    );
  }
  // 679–680: Giant tree ferns & towering Chò Chỉ jungle canopy trees framing Group C/D valley backdrop (deeply rooted -1.2m into slope & >= 6m clear of ruins!)
  for (const [tx, tz] of [[cx - 29.5, cz + 14.0], [cx - 29.5, cz - 13.0], [cx - 29.0, cz]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w3MsAtlas.push(makeReliefCyl(0.24, 0.34, 7.4, 5, 'tayNguyenDarkHardwood', tx, ty + 2.5, tz));
    appendBotanicalSprayCluster(w3MsLeaf, tx, ty + 7.2, tz, 3.2, 2.2, 3.2, 0x1d4e20, tx + tz, 7);
    appendBotanicalSprayCluster(w3MsLeaf, tx + 1.8, ty + 0.42, tz, 1.15, 0.62, 1.15, 0x2f6b2a, tx - tz, 5);
  }

  const w3MsAtlasMesh = createMergedMesh('MySonWave3Atlas', w3MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w3MsAtlasMesh) group.add(w3MsAtlasMesh);
  const w3MsLeafMesh = createMergedMesh('MySonWave3Leaf', w3MsLeaf, foliageMat, false, false);
  if (w3MsLeafMesh) group.add(w3MsLeafMesh);

  // ==========================================================================
  // WAVE 4 UPGRADES (Items 1041–1080): Group H & Group K Ruin Clusters,
  // Conservation Lapidarium, Khe Thẻ West Bridge & Cham Cultural Stage
  // ==========================================================================
  const w4MsAtlas: THREE.BufferGeometry[] = [];
  const w4MsLeaf: THREE.BufferGeometry[] = [];

  // 1041–1043: Khu Tháp H (Group H Ruined Brick Sanctuary) south-west of Group C1 (cx - 17.5, cz + 16.8)
  const hX = cx - 17.5;
  const hZ = cz + 16.8;
  const hY = Math.max(ctx.getHeight(hX, hZ), ctx.getHeight(hX - 3.2, hZ - 3.2), ctx.getHeight(hX + 3.2, hZ + 3.2));
  w4MsAtlas.push(
    makeReliefBox(6.4, 5.8, 6.4, 'chamRubbedBrick', hX, hY - 2.7, hZ),
    makeReliefBox(1.25, 3.6, 1.25, 'chamRubbedBrick', hX - 2.1, hY + 2.0, hZ - 2.1),
    makeReliefBox(1.25, 3.2, 1.25, 'chamRubbedBrick', hX - 2.1, hY + 1.8, hZ + 2.1),
    makeReliefBox(0.65, 2.8, 0.55, 'chamSandstoneMonolith', hX + 2.2, hY + 1.6, hZ - 1.0),
    makeReliefBox(0.65, 2.8, 0.55, 'chamSandstoneMonolith', hX + 2.2, hY + 1.6, hZ + 1.0),
    makeReliefBox(1.25, 0.58, 1.25, 'chamSandstoneMonolith', hX, hY + 0.48, hZ)
  );

  // 1044–1046: Khu Tháp K (Group K Entrance Sanctuary Gate-Tower at cx + 31.5, cz - 1.5)
  const kX = cx + 31.5;
  const kZ = cz - 1.5;
  const kY = Math.max(ctx.getHeight(kX, kZ), ctx.getHeight(kX - 2.8, kZ - 2.8), ctx.getHeight(kX + 2.8, kZ + 2.8));
  w4MsAtlas.push(
    makeReliefBox(5.6, 5.6, 5.6, 'chamRubbedBrick', kX, kY - 2.6, kZ),
    makeReliefBox(4.4, 3.6, 1.15, 'chamRubbedBrick', kX, kY + 2.0, kZ - 1.6),
    makeReliefBox(4.4, 3.6, 1.15, 'chamRubbedBrick', kX, kY + 2.0, kZ + 1.6),
    makeReliefBox(4.6, 0.52, 4.6, 'chamSandstoneMonolith', kX, kY + 3.95, kZ),
    makeReliefBox(3.4, 1.65, 3.4, 'chamRubbedBrick', kX, kY + 4.95, kZ),
    makeReliefCyl(0.16, 1.45, 1.65, 4, 'chamCarvedPilaster', kX, kY + 6.55, kZ, Math.PI * 0.25),
    makeReliefBox(0.85, 0.85, 0.85, 'chamSandstoneMonolith', kX + 3.6, kY + 0.45, kZ - 2.2),
    makeReliefBox(0.85, 0.85, 0.85, 'chamSandstoneMonolith', kX + 3.6, kY + 0.45, kZ + 2.2)
  );

  // 1047–1049: Nhà Trưng Bày Điêu Khắc Mỹ Sơn (Open-Air Conservation Lapidarium Pavilion at cx + 27.5, cz - 15.5)
  const lapX = cx + 27.5;
  const lapZ = cz - 15.5;
  const lapY = Math.max(ctx.getHeight(lapX, lapZ), ctx.getHeight(lapX - 4.0, lapZ - 2.8), ctx.getHeight(lapX + 4.0, lapZ + 2.8));
  w4MsAtlas.push(
    makeReliefBox(8.4, 5.4, 5.8, 'chamSandstoneMonolith', lapX, lapY - 2.5, lapZ),
    makeReliefBox(8.2, 0.26, 5.6, 'nhaRongGrassThatch', lapX, lapY + 3.25, lapZ)
  );
  for (const lxO of [-3.6, 0, 3.6]) {
    for (const lzO of [-2.4, 2.4]) {
      w4MsAtlas.push(makeReliefCyl(0.09, 0.11, 3.25, 5, 'tayNguyenDarkHardwood', lapX + lxO, lapY + 1.62, lapZ + lzO));
    }
  }
  for (let st = 0; st < 4; st++) {
    w4MsAtlas.push(
      makeReliefBox(0.95, 0.55, 0.95, 'chamSandstoneMonolith', lapX - 2.7 + st * 1.8, lapY + 0.45, lapZ),
      makeReliefBox(0.65, 1.15, 0.32, 'chamCarvedPilaster', lapX - 2.7 + st * 1.8, lapY + 1.25, lapZ)
    );
  }

  // 1050–1080: Group A2/C2 pedestals, Group D conservation awning, Khe Thẻ west bridge, boardwalk loop,
  // Cham cultural stage, brick restoration worktable, UNESCO granite monument & distant dipterocarp trees
  w4MsAtlas.push(
    // 1050 & 1054: Subsidiary A2 & C2 brick altar pedestals
    makeReliefBox(2.8, 0.75, 2.8, 'chamRubbedBrick', cx - 13.5, courtY + 0.38, cz + 0.2),
    makeReliefBox(2.6, 0.72, 2.6, 'chamRubbedBrick', cx - 17.5, courtY + 0.36, cz + 11.8),
    // 1056: Group D central protective timber awning (4 grounded posts)
    makeReliefBox(4.8, 0.18, 4.4, 'nhaRongGrassThatch', d1X, d1Y + 4.35, d1Z),
    makeReliefCyl(0.08, 0.09, 4.35, 5, 'tayNguyenDarkHardwood', d1X - 2.2, d1Y + 2.15, d1Z - 2.0),
    makeReliefCyl(0.08, 0.09, 4.35, 5, 'tayNguyenDarkHardwood', d1X + 2.2, d1Y + 2.15, d1Z - 2.0),
    makeReliefCyl(0.08, 0.09, 4.35, 5, 'tayNguyenDarkHardwood', d1X - 2.2, d1Y + 2.15, d1Z + 2.0),
    makeReliefCyl(0.08, 0.09, 4.35, 5, 'tayNguyenDarkHardwood', d1X + 2.2, d1Y + 2.15, d1Z + 2.0),
    // 1062–1063: UNESCO granite monument stele & Khe Thẻ western timber footbridge (cx - 8.5, cz + 23.5)
    makeReliefBox(1.35, 2.1, 0.42, 'chamSandstoneMonolith', cx + 24.5, courtY + 1.05, cz + 3.2),
    makeReliefBox(2.8, 0.22, 4.4, 'tayNguyenDarkHardwood', cx - 8.5, courtY + 0.25, cz + 23.5),
    makeReliefBox(0.14, 0.92, 4.4, 'tayNguyenDarkHardwood', cx - 9.8, courtY + 0.78, cz + 23.5),
    makeReliefBox(0.14, 0.92, 4.4, 'tayNguyenDarkHardwood', cx - 7.2, courtY + 0.78, cz + 23.5),
    // 1066 & 1068: Boardwalk loop to Group H & restoration brick worktable
    makeReliefBox(1.55, 0.24, 9.2, 'splitBambooDeck', cx - 12.5, courtY + 0.12, cz + 12.5),
    makeReliefBox(2.2, 0.78, 1.15, 'tayNguyenDarkHardwood', cx + 18.5, courtY + 0.42, cz - 12.5),
    makeReliefBox(1.25, 0.55, 0.85, 'chamRubbedBrick', cx + 18.5, courtY + 1.05, cz - 12.5),
    // 1075–1076: Cham Cultural Stage timber platform & 4-post thatched awning outside eastern gate (cx + 31.5, cz + 10.5)
    makeReliefBox(6.8, 0.42, 5.2, 'splitBambooDeck', cx + 31.5, courtY + 0.22, cz + 10.5),
    makeReliefBox(6.4, 0.22, 4.6, 'nhaRongGrassThatch', cx + 31.5, courtY + 3.25, cz + 10.5),
    makeReliefCyl(0.09, 0.11, 3.15, 5, 'tayNguyenDarkHardwood', cx + 28.5, courtY + 1.72, cz + 8.4),
    makeReliefCyl(0.09, 0.11, 3.15, 5, 'tayNguyenDarkHardwood', cx + 34.5, courtY + 1.72, cz + 8.4),
    makeReliefCyl(0.09, 0.11, 3.15, 5, 'tayNguyenDarkHardwood', cx + 28.5, courtY + 1.72, cz + 12.6),
    makeReliefCyl(0.09, 0.11, 3.15, 5, 'tayNguyenDarkHardwood', cx + 34.5, courtY + 1.72, cz + 12.6)
  );
  // 1079–1080: Outer valley tree ferns & dipterocarp canopy trees (>= 7m clear of all ruins!)
  for (const [tx, tz] of [[cx - 28.5, cz + 22.0], [cx + 38.5, cz - 16.0], [cx + 39.0, cz + 15.0]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w4MsAtlas.push(makeReliefCyl(0.24, 0.34, 7.6, 5, 'tayNguyenDarkHardwood', tx, ty + 2.6, tz));
    appendBotanicalSprayCluster(w4MsLeaf, tx, ty + 7.4, tz, 3.2, 2.2, 3.2, 0x1d4e20, tx * 3 + tz, 7);
  }

  const w4MsAtlasMesh = createMergedMesh('MySonWave4Atlas', w4MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w4MsAtlasMesh) group.add(w4MsAtlasMesh);
  const w4MsLeafMesh = createMergedMesh('MySonWave4Leaf', w4MsLeaf, foliageMat, false, false);
  if (w4MsLeafMesh) group.add(w4MsLeafMesh);

  // ==========================================================================
  // WAVE 5 UPGRADES (Items 1441–1480): Group B–C Brick Gopura Gateway,
  // Cham Sanskrit Sandstone Stele Sanctuary, Museum Boardwalk & Shuttle Pergola
  // ==========================================================================
  const w5MsAtlas: THREE.BufferGeometry[] = [];
  const w5MsLeaf: THREE.BufferGeometry[] = [];

  // 1441–1446: Cổng Gopura Nhóm B–C (Restored Cham Brick Gateway Arch at cx + 12.5, cz - 4.5)
  const w5GopX = cx + 12.5;
  const w5GopZ = cz - 4.5;
  const w5GopY = Math.max(ctx.getHeight(w5GopX, w5GopZ), ctx.getHeight(w5GopX - 2.6, w5GopZ - 2.6), ctx.getHeight(w5GopX + 2.6, w5GopZ + 2.6));
  w5MsAtlas.push(
    makeReliefBox(5.4, 5.2, 5.4, 'chamRubbedBrick', w5GopX, w5GopY - 2.45, w5GopZ),
    makeReliefBox(1.25, 3.6, 1.35, 'chamRubbedBrick', w5GopX, w5GopY + 1.95, w5GopZ - 1.55),
    makeReliefBox(1.25, 3.6, 1.35, 'chamRubbedBrick', w5GopX, w5GopY + 1.95, w5GopZ + 1.55),
    makeReliefBox(1.65, 0.58, 4.6, 'chamSandstoneMonolith', w5GopX, w5GopY + 3.98, w5GopZ),
    makeReliefBox(3.4, 1.55, 3.4, 'chamRubbedBrick', w5GopX, w5GopY + 4.95, w5GopZ),
    makeReliefCyl(0.18, 1.45, 1.65, 4, 'chamCarvedPilaster', w5GopX, w5GopY + 6.50, w5GopZ, Math.PI * 0.25),
    makeReliefBox(0.75, 0.85, 0.75, 'chamSandstoneMonolith', w5GopX + 2.4, w5GopY + 0.52, w5GopZ - 2.0),
    makeReliefBox(0.75, 0.85, 0.75, 'chamSandstoneMonolith', w5GopX + 2.4, w5GopY + 0.52, w5GopZ + 2.0)
  );

  // 1447–1451: Khu Bia Ký Chăm Pa (Cham Sanskrit Sandstone Stele Sanctuary at cx + 21.0, cz - 14.5)
  const stX = cx + 21.0;
  const stZ = cz - 14.5;
  const stY = Math.max(ctx.getHeight(stX, stZ), ctx.getHeight(stX - 3.0, stZ - 2.5), ctx.getHeight(stX + 3.0, stZ + 2.5));
  w5MsAtlas.push(
    makeReliefBox(6.4, 5.2, 5.4, 'chamSandstoneMonolith', stX, stY - 2.45, stZ),
    makeReliefBox(6.0, 0.24, 5.0, 'nhaRongGrassThatch', stX, stY + 3.25, stZ),
    // 1449–1450: 3 carved Sanskrit sandstone steles & central Yoni-Linga altar
    makeReliefBox(0.65, 1.85, 0.26, 'chamCarvedPilaster', stX - 1.8, stY + 1.05, stZ - 0.8),
    makeReliefBox(0.65, 2.05, 0.26, 'chamCarvedPilaster', stX, stY + 1.15, stZ - 0.8),
    makeReliefBox(0.65, 1.85, 0.26, 'chamCarvedPilaster', stX + 1.8, stY + 1.05, stZ - 0.8),
    makeReliefBox(1.15, 0.52, 1.15, 'chamSandstoneMonolith', stX, stY + 0.40, stZ + 1.0),
    makeReliefCyl(0.18, 0.22, 0.75, 6, 'chamSandstoneMonolith', stX, stY + 0.95, stZ + 1.0)
  );
  for (const ox of [-2.6, 2.6]) {
    for (const oz of [-2.1, 2.1]) {
      w5MsAtlas.push(makeReliefCyl(0.09, 0.11, 3.25, 5, 'tayNguyenDarkHardwood', stX + ox, stY + 1.62, stZ + oz));
    }
  }

  // 1452–1456: Lối Đi Bảo Tàng & Shaded Rest-Bench Pavilion (cx + 22.0, cz + 14.5 .. 20.5)
  const mbX = cx + 22.0;
  const mbZ = cz + 14.5;
  w5MsAtlas.push(
    makeReliefBox(1.85, 0.24, 10.5, 'splitBambooDeck', mbX, courtY + 0.24, mbZ),
    makeReliefBox(0.10, 0.92, 10.5, 'tayNguyenDarkHardwood', mbX - 0.88, courtY + 0.78, mbZ),
    makeReliefBox(0.10, 0.92, 10.5, 'tayNguyenDarkHardwood', mbX + 0.88, courtY + 0.78, mbZ),
    // 1454: 4-post visitor rest-bench pavilion at boardwalk south end
    makeReliefBox(4.2, 0.22, 3.4, 'nhaRongGrassThatch', mbX, courtY + 3.10, mbZ + 6.2),
    makeReliefBox(2.4, 0.46, 0.58, 'tayNguyenDarkHardwood', mbX, courtY + 0.45, mbZ + 6.2),
    // 1455–1456: Interpretive lectern posts & Khe Thẻ stepping-stone ford
    makeReliefBox(0.65, 1.15, 0.22, 'chamSandstoneMonolith', mbX - 1.8, courtY + 0.65, mbZ - 3.2),
    makeReliefBox(0.65, 1.15, 0.22, 'chamSandstoneMonolith', mbX - 1.8, courtY + 0.65, mbZ + 1.5),
    makeReliefCyl(0.55, 0.62, 0.35, 6, 'volcanicBasaltRock', cx - 4.5, courtY + 0.12, cz + 23.5),
    makeReliefCyl(0.55, 0.62, 0.35, 6, 'volcanicBasaltRock', cx - 2.5, courtY + 0.12, cz + 23.5)
  );
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      w5MsAtlas.push(makeReliefCyl(0.08, 0.10, 3.10, 5, 'tayNguyenDarkHardwood', mbX + ox, courtY + 1.55, mbZ + 6.2 + oz));
    }
  }

  // 1457–1480: Group A/B/C/D/G/H/K conservation details, Shuttle Waiting Pergola (cx + 35.5, cz + 2.5),
  // Lapidarium pillar capitals, trail milestones & distant dipterocarp valley trees
  const w5ShX = cx + 35.5;
  const w5ShZ = cz + 2.5;
  const w5ShY = Math.max(ctx.getHeight(w5ShX, w5ShZ), ctx.getHeight(w5ShX - 2.6, w5ShZ - 2.0), ctx.getHeight(w5ShX + 2.6, w5ShZ + 2.0));
  w5MsAtlas.push(
    makeReliefBox(5.6, 5.2, 4.4, 'chamSandstoneMonolith', w5ShX, w5ShY - 2.45, w5ShZ),
    makeReliefBox(5.4, 0.24, 4.2, 'nhaRongGrassThatch', w5ShX, w5ShY + 3.15, w5ShZ),
    makeReliefBox(2.8, 0.46, 0.56, 'tayNguyenDarkHardwood', w5ShX, w5ShY + 0.45, w5ShZ - 0.8),
    makeReliefBox(2.8, 0.46, 0.56, 'tayNguyenDarkHardwood', w5ShX, w5ShY + 0.45, w5ShZ + 0.8),
    // 1457–1464: Kala tympanum plinth, B5 offering table, C1 Nandi pedestal, H survey bench & K flagstones
    makeReliefBox(1.15, 1.25, 0.42, 'chamCarvedPilaster', cx - 10.2, courtY + 0.68, cz - 3.5),
    makeReliefBox(1.35, 0.68, 0.95, 'chamSandstoneMonolith', cx + 4.5, courtY + 0.36, cz + 6.2),
    makeReliefBox(1.45, 0.72, 1.05, 'chamSandstoneMonolith', cx - 12.2, courtY + 0.38, cz + 8.5),
    makeReliefBox(1.85, 0.75, 0.85, 'tayNguyenDarkHardwood', hX + 4.6, hY + 0.42, hZ),
    makeReliefBox(2.4, 0.24, 2.4, 'chamSandstoneMonolith', kX + 4.8, kY + 0.14, kZ),
    // 1467–1470: Cultural stage lamp pedestals, Lapidarium lotus capitals & site-map monolith
    makeReliefCyl(0.28, 0.34, 1.15, 6, 'chamRubbedBrick', cx + 27.5, courtY + 0.58, cz + 10.5),
    makeReliefCyl(0.28, 0.34, 1.15, 6, 'chamRubbedBrick', cx + 35.5, courtY + 0.58, cz + 10.5),
    makeReliefBox(1.25, 1.75, 0.38, 'chamSandstoneMonolith', lapX - 5.2, lapY + 0.95, lapZ + 2.2),
    // 1471–1474: 4 sandstone trail milestone markers
    makeReliefBox(0.45, 1.05, 0.45, 'chamSandstoneMonolith', cx + 26.0, courtY + 0.52, cz - 2.5),
    makeReliefBox(0.45, 1.05, 0.45, 'chamSandstoneMonolith', cx + 16.5, courtY + 0.52, cz + 4.5),
    makeReliefBox(0.45, 1.05, 0.45, 'chamSandstoneMonolith', cx - 6.5, courtY + 0.52, cz + 16.5),
    makeReliefBox(0.45, 1.05, 0.45, 'chamSandstoneMonolith', cx + 8.5, courtY + 0.52, cz - 12.5)
  );
  for (const ox of [-2.3, 2.3]) {
    for (const oz of [-1.7, 1.7]) {
      w5MsAtlas.push(makeReliefCyl(0.09, 0.11, 3.15, 5, 'tayNguyenDarkHardwood', w5ShX + ox, w5ShY + 1.58, w5ShZ + oz));
    }
  }
  for (let lc = 0; lc < 4; lc++) {
    w5MsAtlas.push(makeReliefCyl(0.36, 0.28, 0.58, 6, 'chamCarvedPilaster', lapX - 2.7 + lc * 1.8, lapY + 0.42, lapZ + 3.6));
  }
  // 1480: Distant outer dipterocarp valley canopy trees (>= 9m clear of all ruins!)
  for (const [tx, tz] of [[cx + 44.0, cz - 6.0], [cx - 29.0, cz + 6.0], [cx + 28.0, cz + 26.0]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w5MsAtlas.push(makeReliefCyl(0.24, 0.34, 7.6, 5, 'tayNguyenDarkHardwood', tx, ty + 2.6, tz));
    appendBotanicalSprayCluster(w5MsLeaf, tx, ty + 7.4, tz, 3.2, 2.2, 3.2, 0x1d4e20, tx * 5 + tz, 7);
  }

  const w5MsAtlasMesh = createMergedMesh('MySonWave5Atlas', w5MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w5MsAtlasMesh) group.add(w5MsAtlasMesh);
  const w5MsLeafMesh = createMergedMesh('MySonWave5Leaf', w5MsLeaf, foliageMat, false, false);
  if (w5MsLeafMesh) group.add(w5MsLeafMesh);

  // ==========================================================================
  // WAVE 16 REAL-PHOTO ARCHITECTURAL UPGRADES (Mỹ Sơn & Poshanư Cham Towers)
  // Flame-arch false-door pediments, pilaster capitals/bases, Kala-Makara portal
  // colonnettes, Yoni basin curbs, Kosa Grha flared saddle horns & Gopura frame
  // (castShadow = false, zero new materials, net triangle reduction!)
  // ==========================================================================
  const w16MsAtlas: THREE.BufferGeometry[] = [];
  const a1X = cx - 7.0;
  const a1W = 8.2;
  const a1BodyY = courtY + 1.34;
  const a1BodyH = 23.5 * 0.44;
  const a1FdW = a1W * 0.42;
  // 1. Tower A1 West false-door sandstone lintel + 2-tier stepped brick flame-arch hoods (*vòm cuốn hình ngọn lửa*) on N/S/W faces
  w16MsAtlas.push(
    makeReliefBox(0.46, 0.44, a1FdW + 0.35, 'chamSandstoneMonolith', a1X - (a1W * 0.5 + 0.14), courtY + 9.00, cz),
    makeReliefBox(0.42, 0.48, a1FdW * 0.72, 'chamRubbedBrick', a1X - (a1W * 0.5 + 0.14), courtY + 9.46, cz),
    makeReliefBox(0.38, 0.44, a1FdW * 0.46, 'chamCarvedPilaster', a1X - (a1W * 0.5 + 0.14), courtY + 9.92, cz),
    makeReliefBox(0.34, 0.38, a1FdW * 0.24, 'chamSandstoneMonolith', a1X - (a1W * 0.5 + 0.14), courtY + 10.33, cz),
    // Tower A1 molded pilaster base & capital frieze collar bands
    makeReliefBox(a1W + 0.48, 0.24, a1W + 0.48, 'chamSandstoneMonolith', a1X, a1BodyY + 0.12, cz),
    makeReliefBox(a1W + 0.52, 0.26, a1W + 0.52, 'chamCarvedPilaster', a1X, a1BodyY + a1BodyH - 0.13, cz)
  );
  for (const sz of [-1, 1]) {
    const fz = cz + sz * (a1W * 0.5 + 0.14);
    w16MsAtlas.push(
      makeReliefBox(a1FdW * 0.72, 0.48, 0.42, 'chamRubbedBrick', a1X, courtY + 9.46, fz),
      makeReliefBox(a1FdW * 0.46, 0.44, 0.38, 'chamCarvedPilaster', a1X, courtY + 9.92, fz),
      makeReliefBox(a1FdW * 0.24, 0.38, 0.34, 'chamSandstoneMonolith', a1X, courtY + 10.33, fz)
    );
  }
  // 2. Subsidiary Kalan towers (Poshanư / Mỹ Sơn B1 & flanks): sandstone lintels + stepped brick flame-arch hoods on front & flank blind doors
  const subKalans: Array<[number, number, number, number]> = [
    [cx - 10.5, cz - 12.2, 5.2, 15.0],
    [cx - 10.0, cz + 11.8, 4.6, 12.2],
    [cx + 6.5, cz - 14.5, 4.4, 11.8]
  ];
  for (const [sx, sz, sw, sh] of subKalans) {
    const sFdW = sw * 0.42;
    const sTopY = courtY + 1.34 + sh * 0.44 * 0.72;
    const sideSign = sz < cz ? 1 : -1;
    w16MsAtlas.push(
      // East facade false-door lintel & flame-arch pediment
      makeReliefBox(0.38, 0.34, sFdW + 0.28, 'chamSandstoneMonolith', sx + sw * 0.5 + 0.14, sTopY + 0.17, sz),
      makeReliefBox(0.34, 0.42, sFdW * 0.64, 'chamCarvedPilaster', sx + sw * 0.5 + 0.14, sTopY + 0.55, sz),
      // Courtyard-facing flank false-door lintel & flame-arch pediment
      makeReliefBox(sFdW + 0.28, 0.34, 0.38, 'chamSandstoneMonolith', sx, sTopY + 0.17, sz + sideSign * (sw * 0.5 + 0.14)),
      makeReliefBox(sFdW * 0.64, 0.42, 0.34, 'chamCarvedPilaster', sx, sTopY + 0.55, sz + sideSign * (sw * 0.5 + 0.14))
    );
  }
  // 3. Tower A1 East Vestibule: twin octagonal sandstone doorway colonnettes, stepped Kala-Makara tympanum crown & Yoni basin curbs
  w16MsAtlas.push(
    makeReliefCyl(0.14, 0.16, 3.64, 6, 'chamSandstoneMonolith', portalX + 0.28, courtY + 1.15 + 1.82, cz - 1.04),
    makeReliefCyl(0.14, 0.16, 3.64, 6, 'chamSandstoneMonolith', portalX + 0.28, courtY + 1.15 + 1.82, cz + 1.04),
    makeReliefBox(0.48, 0.36, 2.15, 'chamRubbedBrick', portalX - 0.04, courtY + 7.45, cz),
    makeReliefBox(0.44, 0.34, 1.25, 'chamCarvedPilaster', portalX - 0.04, courtY + 7.80, cz),
    // Recessed Yoni basin rim curbs framing the Linga altar
    makeReliefBox(1.58, 0.12, 0.12, 'chamSandstoneMonolith', lyX, lyY + 1.12, cz - 0.74),
    makeReliefBox(1.58, 0.12, 0.12, 'chamSandstoneMonolith', lyX, lyY + 1.12, cz + 0.74),
    makeReliefBox(0.12, 0.12, 1.36, 'chamSandstoneMonolith', lyX - 0.74, lyY + 1.12, cz),
    makeReliefBox(0.12, 0.12, 1.36, 'chamSandstoneMonolith', lyX + 0.74, lyY + 1.12, cz)
  );
  // 4. Kosa Grha (Tower B5) flared boat-roof gable horns (*đầu mái hình thuyền*) + sandstone entrance lintel & pilasters
  w16MsAtlas.push(
    makeReliefBox(0.62, 0.75, 0.42, 'chamCarvedPilaster', kosaX - 3.35, courtY + 6.18, kosaZ, 0, 0, 0.28),
    makeReliefBox(0.62, 0.75, 0.42, 'chamCarvedPilaster', kosaX + 3.35, courtY + 6.18, kosaZ, 0, 0, -0.28),
    makeReliefBox(2.15, 0.34, 0.52, 'chamSandstoneMonolith', kosaX, courtY + 3.12, kosaZ - 1.86),
    makeReliefBox(0.26, 2.25, 0.32, 'chamCarvedPilaster', kosaX - 1.05, courtY + 1.85, kosaZ - 1.84),
    makeReliefBox(0.26, 2.25, 0.32, 'chamCarvedPilaster', kosaX + 1.05, courtY + 1.85, kosaZ - 1.84)
  );
  // 5. Gopura Entrance: fluted east facade corner pilasters & stepped brick pediment crowning doorway lintel
  for (const gzOff of [-4.4, -2.2, 2.2, 4.4]) {
    w16MsAtlas.push(makeReliefBox(0.26, 5.75, 0.46, 'chamCarvedPilaster', gopX + 1.72, courtY + 2.88, cz + gzOff));
  }
  w16MsAtlas.push(
    makeReliefBox(0.38, 0.44, 2.55, 'chamRubbedBrick', gopX + 1.72, courtY + 4.52, cz),
    makeReliefBox(0.34, 0.38, 1.45, 'chamCarvedPilaster', gopX + 1.72, courtY + 4.92, cz)
  );

  const w16MsAtlasMesh = createMergedMesh('MySonWave16Atlas', w16MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w16MsAtlasMesh) group.add(w16MsAtlasMesh);

  // ==========================================================================
  // WAVE 22 REAL-PHOTO DETAIL UPGRADES (Thánh Địa Mỹ Sơn):
  // Open-air Cham sandstone sculpture display plinths (stepped cyma bases,
  // carved lotus/makara relief capitals & steles) + mossy weathered brick
  // ruin curbs framing Tower A1, processional court & sculpture terrace.
  // (castShadow = false, zero new materials, crisp 5-6 seg primitives)
  // ==========================================================================
  const w22MsAtlas: THREE.BufferGeometry[] = [];
  const w22MsLeaf: THREE.BufferGeometry[] = [];

  // 1. Enrich the 3 existing open-air Vườn Điêu Khắc Chăm plinths (cx + 15.8, cz + 3.2 / 5.6 / 8.0)
  //    with stepped sandstone cyma-molded bases, chamfered caps & carved Cham lotus/makara finials
  for (let rs = 0; rs < 3; rs++) {
    const rz = cz + 3.2 + rs * 2.4;
    w22MsAtlas.push(
      makeReliefBox(1.45, 0.16, 1.45, 'chamSandstoneMonolith', cx + 15.8, courtY + 0.08, rz),
      makeReliefBox(1.28, 0.12, 1.28, 'chamCarvedPilaster', cx + 15.8, courtY + 0.48, rz),
      makeReliefCyl(0.18, 0.34, 0.28, 6, 'chamSandstoneMonolith', cx + 15.8, courtY + 1.42, rz)
    );
  }

  // 2. Two additional open-air Cham sandstone sculpture display plinths on the clear north forecourt
  //    flank outside the Gopura (between the north approach kerb at cz - 2.8 and rest-shelter at cz - 5.7)
  for (const [px, pz, hasStele] of [
    [cx + 23.2, cz - 4.4, true],
    [cx + 25.4, cz - 4.4, false]
  ] as const) {
    w22MsAtlas.push(
      makeReliefBox(1.48, 0.18, 1.48, 'chamSandstoneMonolith', px, courtY + 0.09, pz),
      makeReliefBox(1.16, 0.44, 1.16, 'chamRubbedBrick', px, courtY + 0.38, pz),
      makeReliefBox(1.26, 0.14, 1.26, 'chamSandstoneMonolith', px, courtY + 0.66, pz)
    );
    if (hasStele) {
      // Carved sandstone Apsara/pediment relief fragment mounted upright on plinth
      w22MsAtlas.push(
        makeReliefBox(0.76, 0.96, 0.28, 'chamCarvedPilaster', px, courtY + 1.20, pz),
        makeReliefCyl(0.10, 0.24, 0.24, 5, 'chamSandstoneMonolith', px, courtY + 1.78, pz)
      );
    } else {
      // Carved sandstone Yoni-lotus pedestal fragment seated on plinth
      w22MsAtlas.push(
        makeReliefBox(0.82, 0.34, 0.82, 'chamSandstoneMonolith', px, courtY + 0.90, pz),
        makeReliefBox(0.22, 0.18, 0.46, 'chamSandstoneMonolith', px, courtY + 0.92, pz - 0.56),
        makeReliefCyl(0.16, 0.20, 0.42, 6, 'chamCarvedPilaster', px, courtY + 1.26, pz)
      );
    }
  }

  // 3. Mossy weathered Cham rubbed-brick ruin curbs framing Tower A1 perimeter,
  //    the axial processional court between Mandapa & Gopura, and the sculpture terrace
  const brickCurbs: Array<[number, number, number, number, number]> = [
    // Tower A1 north & south foundation ruin curbs (1.0m clear of A1 stepped plinth)
    [cx - 7.0, cz - 5.8, 7.2, 0.36, 0.48],
    [cx - 7.0, cz + 5.8, 7.2, 0.34, 0.48],
    // Stepped broken upper brick courses along Tower A1 ruin curbs
    [cx - 8.6, cz - 5.8, 2.4, 0.24, 0.44],
    [cx - 5.2, cz + 5.8, 2.2, 0.22, 0.44],
    // Processional court flanks between Mandapa & Gopura (clear of guardian pedestals & sculpture plinths)
    [cx + 16.3, cz - 2.25, 2.2, 0.32, 0.42],
    [cx + 16.3, cz + 2.25, 2.2, 0.32, 0.42],
    // Weathered brick edging curb along south & west margins of the Vườn Điêu Khắc Chăm terrace
    [cx + 15.8, cz + 9.35, 3.2, 0.30, 0.42],
    [cx + 14.1, cz + 5.6, 0.42, 0.30, 5.8]
  ];
  for (const [bx, bz, bw, bh, bd] of brickCurbs) {
    const by = bh < 0.28 ? courtY + 0.46 : courtY + bh * 0.5;
    w22MsAtlas.push(makeReliefBox(bw, bh, bd, 'chamRubbedBrick', bx, by, bz));
  }
  // Velvet-green moss & damp lichen tufts nestled along weathered brick ruin curb joints
  const mossCurbSpots: Array<[number, number, number, number]> = [
    [cx - 9.4, courtY + 0.34, cz - 5.8, 0x2f5c22],
    [cx - 4.8, courtY + 0.34, cz - 5.7, 0x3b6b28],
    [cx - 8.2, courtY + 0.32, cz + 5.8, 0x356424],
    [cx - 4.4, courtY + 0.32, cz + 5.7, 0x2d5820],
    [cx + 15.8, courtY + 0.30, cz - 2.25, 0x386826],
    [cx + 16.8, courtY + 0.30, cz + 2.25, 0x315e22],
    [cx + 15.2, courtY + 0.28, cz + 9.35, 0x3b6b28],
    [cx + 14.1, courtY + 0.28, cz + 4.4, 0x2f5c22],
    [cx + 14.1, courtY + 0.28, cz + 7.2, 0x366525],
    [cx + 24.3, courtY + 0.16, cz - 4.4, 0x336024]
  ];
  for (const [mx, my, mz, mCol] of mossCurbSpots) {
    appendBotanicalSprayCluster(w22MsLeaf, mx, my, mz, 0.42, 0.16, 0.34, mCol, mx + mz, 4);
  }

  const w22MsAtlasMesh = createMergedMesh('MySonWave22Atlas', w22MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w22MsAtlasMesh) group.add(w22MsAtlasMesh);
  const w22MsLeafMesh = createMergedMesh('MySonWave22Leaf', w22MsLeaf, foliageMat, false, false);
  if (w22MsLeafMesh) group.add(w22MsLeafMesh);

  // ==========================================================================
  // WAVE 27 REAL-PHOTO DETAIL UPGRADES (Thánh Địa Mỹ Sơn):
  // 1. Timber heritage site-map lecterns (*bảng sơ đồ di sản Mỹ Sơn*) with
  //    angled map boards, sandstone footing pads & pitched thatch mini-canopies.
  // 2. Shaded visitor rest bench (*ghế nghỉ chân có mái che*) with slatted
  //    hardwood seat/backrest/armrests & 4-post timber-and-thatch pergola.
  // (castShadow = false, zero new materials, crisp 4-6 seg primitives)
  // ==========================================================================
  const w27MsAtlas: THREE.BufferGeometry[] = [];

  const addW27MySonLectern = (lx: number, ly: number, lz: number, yaw: number): void => {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    // Grounded sandstone footing pad
    w27MsAtlas.push(
      makeReliefBox(1.36, 0.18, 0.88, 'chamSandstoneMonolith', lx, ly + 0.09, lz, yaw),
      // Twin dark hardwood support posts & lower cross-stretcher
      makeReliefBox(0.10, 1.06, 0.10, 'tayNguyenDarkHardwood', lx - cosY * 0.44, ly + 0.62, lz + sinY * 0.44, yaw),
      makeReliefBox(0.10, 1.06, 0.10, 'tayNguyenDarkHardwood', lx + cosY * 0.44, ly + 0.62, lz - sinY * 0.44, yaw),
      makeReliefBox(0.86, 0.08, 0.08, 'tayNguyenDarkHardwood', lx, ly + 0.42, lz, yaw),
      // Angled timber site-map frame & backing board (tilted upward toward visitor)
      makeReliefBox(1.18, 0.74, 0.08, 'tayNguyenDarkHardwood', lx, ly + 1.18, lz, yaw, -0.52, 0),
      makeArtPlane(1.06, 0.62, 'mySonHeritageSign', lx + sinY * 0.044, ly + 1.205, lz + cosY * 0.044, yaw, -0.52),
      // Twin upright canopy stanchions + pitched grass-thatch protective mini-roof
      makeReliefBox(0.08, 0.94, 0.08, 'tayNguyenDarkHardwood', lx - cosY * 0.54 - sinY * 0.14, ly + 1.56, lz + sinY * 0.54 - cosY * 0.14, yaw),
      makeReliefBox(0.08, 0.94, 0.08, 'tayNguyenDarkHardwood', lx + cosY * 0.54 - sinY * 0.14, ly + 1.56, lz - sinY * 0.54 - cosY * 0.14, yaw),
      makeReliefBox(1.44, 0.08, 0.54, 'nhaRongGrassThatch', lx + sinY * 0.08, ly + 2.02, lz + cosY * 0.08, yaw, 0.28, 0),
      makeReliefBox(1.44, 0.08, 0.54, 'nhaRongGrassThatch', lx - sinY * 0.36, ly + 2.02, lz - cosY * 0.36, yaw, -0.28, 0),
      makeReliefBox(1.48, 0.10, 0.12, 'tayNguyenDarkHardwood', lx - sinY * 0.14, ly + 2.11, lz - cosY * 0.14, yaw)
    );
  };
  // Lectern 1: Main sanctuary processional courtyard north flank (facing south toward A1/Mandapa axis)
  addW27MySonLectern(cx + 2.6, courtY, cz - 5.8, 0);
  // Lectern 2: Eastern Gopura forecourt visitor entry (facing east toward arriving visitors)
  addW27MySonLectern(cx + 22.8, courtY, cz - 6.6, Math.PI * 0.5);

  // Shaded Visitor Rest Bench beside archaeology walkway facing Tower A1 & Mandapa
  const w27BenchX = cx + 0.2;
  const w27BenchZ = cz + 10.2;
  w27MsAtlas.push(
    // Grounded sandstone paver terrace pad
    makeReliefBox(3.2, 0.16, 2.2, 'chamSandstoneMonolith', w27BenchX, courtY + 0.08, w27BenchZ),
    // Perimeter eave beams & 3 transverse pergola rafters
    makeReliefBox(2.96, 0.12, 0.12, 'tayNguyenDarkHardwood', w27BenchX, courtY + 2.58, w27BenchZ - 0.86),
    makeReliefBox(2.96, 0.12, 0.12, 'tayNguyenDarkHardwood', w27BenchX, courtY + 2.58, w27BenchZ + 0.86),
    makeReliefBox(0.12, 0.12, 1.88, 'tayNguyenDarkHardwood', w27BenchX - 1.32, courtY + 2.58, w27BenchZ),
    makeReliefBox(0.12, 0.12, 1.88, 'tayNguyenDarkHardwood', w27BenchX + 1.32, courtY + 2.58, w27BenchZ),
    makeReliefBox(0.10, 0.10, 1.84, 'tayNguyenDarkHardwood', w27BenchX, courtY + 2.62, w27BenchZ),
    // Pitched dual-slope grass-thatch shade roof & timber ridge beam
    makeReliefBox(3.48, 0.14, 1.32, 'nhaRongGrassThatch', w27BenchX, courtY + 2.84, w27BenchZ - 0.54, 0, -0.26, 0),
    makeReliefBox(3.48, 0.14, 1.32, 'nhaRongGrassThatch', w27BenchX, courtY + 2.84, w27BenchZ + 0.54, 0, 0.26, 0),
    makeReliefBox(3.52, 0.14, 0.16, 'tayNguyenDarkHardwood', w27BenchX, courtY + 3.04, w27BenchZ),
    // Slatted hardwood visitor bench (3 leg frames, 3 seat slats, 2 backrest stiles/slats, 2 armrests)
    makeReliefBox(0.10, 0.44, 0.54, 'tayNguyenDarkHardwood', w27BenchX - 0.92, courtY + 0.36, w27BenchZ + 0.15),
    makeReliefBox(0.10, 0.44, 0.54, 'tayNguyenDarkHardwood', w27BenchX, courtY + 0.36, w27BenchZ + 0.15),
    makeReliefBox(0.10, 0.44, 0.54, 'tayNguyenDarkHardwood', w27BenchX + 0.92, courtY + 0.36, w27BenchZ + 0.15),
    makeReliefBox(2.22, 0.06, 0.15, 'splitBambooDeck', w27BenchX, courtY + 0.58, w27BenchZ - 0.02),
    makeReliefBox(2.22, 0.06, 0.15, 'splitBambooDeck', w27BenchX, courtY + 0.58, w27BenchZ + 0.15),
    makeReliefBox(2.22, 0.06, 0.15, 'splitBambooDeck', w27BenchX, courtY + 0.58, w27BenchZ + 0.32),
    makeReliefBox(0.08, 0.52, 0.08, 'tayNguyenDarkHardwood', w27BenchX - 0.92, courtY + 0.80, w27BenchZ + 0.40, 0, 0.18, 0),
    makeReliefBox(0.08, 0.52, 0.08, 'tayNguyenDarkHardwood', w27BenchX + 0.92, courtY + 0.80, w27BenchZ + 0.40, 0, 0.18, 0),
    makeReliefBox(2.22, 0.12, 0.05, 'splitBambooDeck', w27BenchX, courtY + 0.82, w27BenchZ + 0.42, 0, 0.18, 0),
    makeReliefBox(2.22, 0.12, 0.05, 'splitBambooDeck', w27BenchX, courtY + 0.98, w27BenchZ + 0.45, 0, 0.18, 0),
    makeReliefBox(0.09, 0.06, 0.52, 'tayNguyenDarkHardwood', w27BenchX - 1.06, courtY + 0.74, w27BenchZ + 0.16),
    makeReliefBox(0.09, 0.06, 0.52, 'tayNguyenDarkHardwood', w27BenchX + 1.06, courtY + 0.74, w27BenchZ + 0.16)
  );
  for (const w27Px of [-1.32, 1.32]) {
    for (const w27Pz of [-0.86, 0.86]) {
      w27MsAtlas.push(
        makeReliefBox(0.28, 0.22, 0.28, 'chamSandstoneMonolith', w27BenchX + w27Px, courtY + 0.22, w27BenchZ + w27Pz),
        makeReliefCyl(0.08, 0.09, 2.38, 4, 'tayNguyenDarkHardwood', w27BenchX + w27Px, courtY + 1.42, w27BenchZ + w27Pz, Math.PI * 0.25)
      );
    }
  }

  // Round 2 Focal Upgrade: Sacred Valley Ruin Columns, Forecourt Yoni-Linga Ceremonial Altar & 2 Eastern Archaeological Exhibition Gazebos
  // 1) 6 weathered Cham brick/sandstone ruin columns & fallen pediment blocks flanking processional approaches
  for (const [rx, rz, rh] of [
    [cx - 14.5, cz - 14.2, 4.6],
    [cx - 11.2, cz - 15.8, 3.4],
    [cx + 8.5, cz - 14.5, 4.2],
    [cx - 13.8, cz + 14.6, 3.9],
    [cx + 6.8, cz + 15.2, 4.8],
    [cx + 12.4, cz + 14.2, 3.2]
  ] as Array<[number, number, number]>) {
    w27MsAtlas.push(
      makeReliefBox(1.45, 0.55, 1.45, 'chamSandstoneMonolith', rx, courtY + 0.28, rz),
      makeReliefBox(0.92, rh, 0.92, 'chamRubbedBrick', rx, courtY + 0.55 + rh * 0.5, rz),
      makeReliefBox(1.18, 0.28, 1.18, 'chamSandstoneMonolith', rx, courtY + 0.55 + rh + 0.14, rz)
    );
  }
  // 2) Forecourt Sandstone Yoni-Linga Ceremonial Altar & flanking inscribed Bia Ký Chăm stelae at (cx + 11.5, cz + 4.8)
  const altX = cx + 11.5;
  const altZ = cz + 4.8;
  w27MsAtlas.push(
    makeReliefBox(3.8, 0.42, 3.8, 'chamSandstoneMonolith', altX, courtY + 0.21, altZ),
    makeReliefBox(2.4, 0.55, 2.4, 'chamSandstoneMonolith', altX, courtY + 0.69, altZ),
    makeReliefBox(1.35, 0.36, 1.55, 'chamSandstoneMonolith', altX, courtY + 1.15, altZ),
    makeReliefCyl(0.24, 0.28, 1.05, 8, 'chamSandstoneMonolith', altX, courtY + 1.85, altZ)
  );
  for (const sz of [-2.4, 2.4]) {
    w27MsAtlas.push(
      makeReliefBox(0.95, 0.35, 0.65, 'chamSandstoneMonolith', altX + 2.6, courtY + 0.18, altZ + sz),
      makeReliefBox(0.76, 1.85, 0.24, 'chamSandstoneMonolith', altX + 2.6, courtY + 1.25, altZ + sz)
    );
  }
  // 3) 2 Eastern Archaeological Exhibition Gazebos framing the visitor entry at (cx + 26.5, cz ± 9.5)
  for (const gSide of [-1, 1]) {
    const gx = cx + 26.5;
    const gz = cz + gSide * 9.5;
    const gy = Math.max(courtY - 0.15, ctx.getHeight(gx, gz));
    w27MsAtlas.push(
      makeReliefBox(4.8, 0.65, 4.0, 'chamSandstoneMonolith', gx, gy + 0.15, gz),
      makeReliefBox(5.4, 0.18, 2.35, 'nhaRongGrassThatch', gx, gy + 3.42, gz - 0.98, 0, -0.28, 0),
      makeReliefBox(5.4, 0.18, 2.35, 'nhaRongGrassThatch', gx, gy + 3.42, gz + 0.98, 0, 0.28, 0),
      makeReliefBox(5.5, 0.16, 0.20, 'tayNguyenDarkHardwood', gx, gy + 3.74, gz),
      makeReliefBox(1.85, 0.85, 1.15, 'chamSandstoneMonolith', gx, gy + 0.90, gz)
    );
    for (const px of [-1.95, 1.95]) {
      for (const pz of [-1.55, 1.55]) {
        w27MsAtlas.push(makeReliefCyl(0.11, 0.13, 2.85, 5, 'tayNguyenDarkHardwood', gx + px, gy + 1.90, gz + pz));
      }
    }
  }

  const w27MsAtlasMesh = createMergedMesh('MySonWave27Atlas', w27MsAtlas, pack.mySonTayNguyenMasterAtlasMat, false, true);
  if (w27MsAtlasMesh) group.add(w27MsAtlasMesh);

  tagMotifIds(group, [
    'HV-C09', 'HV-C10', 'HV-F01', 'HV-F02', 'HV-F03', 'HV-F04', 'HV-F05',
    'HV-F06', 'HV-F07', 'HV-F09', 'HV-F10', 'HV-F11',
    'HV-NEW-MT-05', 'HV-NEW-MT-06', 'HV-NEW-MT-07'
  ]);
  ctx.scene.add(group);
  return group;
}

/**
 * ============================================================================
 * PART 2: NHÀ RÔNG TÂY NGUYÊN — CỒNG CHIÊNG — TƯỢNG NHÀ MỒ & BIỂN HỒ T'NƯNG
 * Implements NR-01..NR-32 & TN-01..TN-32
 * ============================================================================
 */