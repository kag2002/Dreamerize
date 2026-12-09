import * as THREE from 'three';
import {
  createDongSonBronzeTextures,
  createRedEmblemSailTexture,
  VIETNAM_WATER_LEVEL
} from '../../../shaders/vietnamHeritageShader';
import {
  VietnamBuilderContext,
  ExclusionCircle,
  JunkBoatMotion,
  clamp01,
  mulberry32,
  noise2D,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createGableRoofGeometry,
  createHueImperialHipRoofGeometry,
  createNotchedLotusPadGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createDongSonDrum3DParts,
  createAngularTankParts,
  createMonumentalLotusParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createCuaVongParts,
  createBasReliefPanelParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  buildDienThaiHoaHeroHall,
  buildHoangCungHueMasterCompound,
  addRoyalGardenTree
} from '../hueImperialPalaceBuilder';
import {
  registerAnimatedUniform,
  transformGeometryXYZ
} from '../../../vietnam/geometry/PartsBuilder';
import { VIETNAM_LANDMARK_REGISTRY } from '../../../vietnam/core/LandmarkRegistry';
import type {
  ResourceScopeLike,
  ZoneBuildContext,
  ZoneBuildOutput,
  ZoneDescriptor
} from '../../../vietnam/core/types';
import {
  registerAnimUniform,
  radialAlphaCache,
  createSoftRadialAlphaTexture,
  VietnamReferenceShowAtmosphereState,
  MAX_ANISO,
  clampByte,
  addBoxPart,
  addCylPart,
  addConePart,
  addWave3Mesh,
  addW3GroundedCol,
  addW3GroundedPost,
  addW3Plinth,
  addW3HipRoof,
  addThaiHoaInteriorDetails,
  addHuePhamSonMandarinStones,
  addChuaCauInteriorAndGuardians,
  setInstanceMatrix,
  paintGeometryVertexColor,
  createBloomingHoaDangGeometry,
  createTaperedSampanHullParts,
  createBrocadeTexture,
  createFilmstripArchivalTexture,
  createNonLaLatticeGeometry,
  createTuongVanScrollGeometry,
  createWarJunkHullGeometry,
  HOI_AN_LANTERN_PALETTE
} from './helpers';



export function buildDongSonSunSanctuaryMacro(
  ctx: VietnamBuilderContext,
  dongSonTex: { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }
): { group: THREE.Group; drumFaceMat: THREE.MeshStandardMaterial } {
  const cx = -680;
  const cz = 420;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 150 });
  const group = new THREE.Group();
  group.name = 'DongSonSunSanctuaryMacro';
  const baseY = ctx.getHeight(cx, cz);

  // 1. Colossal Upright 22m Radiant Đông Sơn Bronze Drum Sun Monument + Full 3D Waisted Ngọc Lũ Drum Centerpiece
  const drumFaceMat = new THREE.MeshStandardMaterial({
    map: dongSonTex.map,
    normalMap: dongSonTex.normalMap,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughnessMap: dongSonTex.roughnessMap,
    emissive: new THREE.Color('#ff6a2b'),
    emissiveMap: dongSonTex.map,
    emissiveIntensity: 0.65,
    roughness: 0.38,
    metalness: 0.72
  });
  drumFaceMat.userData.noDedupe = true;
  ctx.extraMaterials.push(drumFaceMat);
  const bronzeDrumMat = ctx.materials.bronzePatina ?? ctx.materials.bronze;
  // FIX HV01-2: Rising half-sun Đông Sơn Drum monument emerging directly from the plaza floor (r=12.2m, center at baseY+3.2m) — NO floating disc!
  const giantDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(12.2, 12.2, 1.2, 64),
    [bronzeDrumMat, drumFaceMat, drumFaceMat]
  );
  giantDrum.rotation.x = Math.PI * 0.5;
  giantDrum.position.set(cx, baseY + 3.2, cz - 46);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(13.1, 0.65, 10, 64), ctx.materials.crimsonLacquer);
  haloRing.position.set(cx, baseY + 3.2, cz - 46);

  // Full 3D Waisted Ngọc Lũ Bronze Drum placed cleanly OFF-AXIS at (cx + 15.5, cz - 18) so the central drum-sun view stays 100% unobstructed!
  const drum3dRadius = 3.8;
  const drum3dX = cx + 15.5;
  const drum3dY = baseY + 1.45;
  const drum3dZ = cz - 18;
  const drum3dParts = createDongSonDrum3DParts(drum3dX, drum3dY, drum3dZ, drum3dRadius);
  const uprightWaist = createDongSonDrum3DParts(0, 0, 0, 11.6);
  const uprightDepth = 11.6 * 1.56 * 0.50;
  for (const g of uprightWaist) {
    g.rotateX(Math.PI * 0.5);
    g.scale(1.0, 1.0, 0.50);
    g.translate(cx, baseY + 3.2, cz - 46.2 - uprightDepth);
  }
  drum3dParts.push(...uprightWaist);
  const drumPlinthParts: THREE.BufferGeometry[] = [];
  addCylPart(drumPlinthParts, 5.2, 5.8, 0.75, 24, drum3dX, baseY + 0.38, drum3dZ);
  addCylPart(drumPlinthParts, 4.4, 4.9, 0.70, 24, drum3dX, baseY + 1.10, drum3dZ);
  const topTympanum = new THREE.Mesh(new THREE.CircleGeometry(drum3dRadius * 0.96, 36), drumFaceMat);
  topTympanum.rotation.x = -Math.PI * 0.5;
  topTympanum.position.set(drum3dX, drum3dY + drum3dRadius * 1.56 + 0.04, drum3dZ);

  // Glowing Woven Bamboo Nơm Pyramid Centerpiece at (cx, baseY, cz - 10) + 2 Flanking Red-Gold Ceremonial Pyramids (ref 08 — HV01-2!)
  const nomPyramidParts: THREE.BufferGeometry[] = [];
  const nomCenterZ = cz - 10.0;
  for (let tier = 0; tier < 4; tier++) {
    const t0 = tier / 4;
    const t1 = (tier + 1) / 4;
    const w0 = THREE.MathUtils.lerp(7.4, 0.9, t0);
    const w1 = THREE.MathUtils.lerp(7.4, 0.9, t1);
    const y0 = baseY + t0 * 4.2;
    const y1 = baseY + t1 * 4.2;
    // Horizontal bamboo square frame at each tier
    for (const s of [-1, 1]) {
      addBoxPart(nomPyramidParts, w0, 0.11, 0.11, cx, y0 + 0.08, nomCenterZ + s * w0 * 0.5);
      addBoxPart(nomPyramidParts, 0.11, 0.11, w0, cx + s * w0 * 0.5, y0 + 0.08, nomCenterZ);
    }
    // 16 Interwoven bamboo slats sloping up each pyramid face
    for (let sl = -2; sl <= 2; sl++) {
      const f = sl / 2.4;
      for (const face of [0, 1, 2, 3]) {
        const p0 =
          face === 0 ? new THREE.Vector3(cx + f * w0 * 0.5, y0, nomCenterZ + w0 * 0.5)
            : face === 1 ? new THREE.Vector3(cx + f * w0 * 0.5, y0, nomCenterZ - w0 * 0.5)
              : face === 2 ? new THREE.Vector3(cx + w0 * 0.5, y0, nomCenterZ + f * w0 * 0.5)
                : new THREE.Vector3(cx - w0 * 0.5, y0, nomCenterZ + f * w0 * 0.5);
        const p1 =
          face === 0 ? new THREE.Vector3(cx + f * w1 * 0.5, y1, nomCenterZ + w1 * 0.5)
            : face === 1 ? new THREE.Vector3(cx + f * w1 * 0.5, y1, nomCenterZ - w1 * 0.5)
              : face === 2 ? new THREE.Vector3(cx + w1 * 0.5, y1, nomCenterZ + f * w1 * 0.5)
                : new THREE.Vector3(cx - w1 * 0.5, y1, nomCenterZ + f * w1 * 0.5);
        nomPyramidParts.push(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, 0.045, 5, false));
      }
    }
  }
  const nomPyramidMat = new THREE.MeshStandardMaterial({
    color: '#c9984a',
    emissive: new THREE.Color('#a86418'),
    emissiveIntensity: 0.18,
    roughness: 0.82
  });
  ctx.extraMaterials.push(nomPyramidMat);
  const sidePyramids: THREE.BufferGeometry[] = [];
  for (const dx of [-16.0, 16.0]) {
    const pyr = new THREE.ConeGeometry(3.8, 3.6, 4);
    pyr.rotateY(Math.PI * 0.25);
    pyr.translate(cx + dx, baseY + 1.8, cz - 14.0);
    sidePyramids.push(pyr);
  }

  group.add(
    giantDrum,
    haloRing,
    new THREE.Mesh(mergeNormalized(drumPlinthParts), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(drum3dParts), bronzeDrumMat),
    new THREE.Mesh(mergeNormalized(nomPyramidParts), nomPyramidMat),
    new THREE.Mesh(mergeNormalized(sidePyramids), ctx.materials.crimsonLacquer),
    topTympanum
  );

  // 2. Overarching 5-Tier Wide Radiant Đông Sơn Ribbon Bands (HV01-3: open conical bands with glowing bronze-red motif, replacing thin torus tubes!)
  const canopyParts: THREE.BufferGeometry[] = [];
  const canopyRibbonParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const thatchParts: THREE.BufferGeometry[] = [];
  const pavLanternParts: THREE.BufferGeometry[] = [];
  const canopyTilt = 0.12;
  for (let r = 0; r < 5; r++) {
    const rad = 13.5 + r * 4.8;
    const band = new THREE.CylinderGeometry(rad, rad + 0.85, 2.15, 56, 1, true);
    band.rotateX(canopyTilt);
    band.translate(cx, baseY + 17.8 + r * 1.65, cz - 6);
    canopyRibbonParts.push(band);
  }
  const canopyRibbonMat = new THREE.MeshStandardMaterial({
    color: '#d4421a',
    map: dongSonTex.map,
    emissive: new THREE.Color('#e84a18'),
    emissiveMap: dongSonTex.map,
    emissiveIntensity: 1.25,
    roughness: 0.35,
    metalness: 0.42,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(canopyRibbonMat);
  group.add(new THREE.Mesh(mergeNormalized(canopyRibbonParts), canopyRibbonMat));
  // Extend all 8 wooden support posts cleanly up to touch the outer ring & link ALL 5 golden rings with radial tie-beams!
  // Offset by PI/8 so no post ever bisects the central Ngọc Lũ Bronze Drum sightline!
  for (let p = 0; p < 8; p++) {
    const a = ((p + 0.5) / 8) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const outerR = 30.0;
    const innerR = 12.0;
    const postX = cx + cosA * outerR;
    const postZ = cz - 6 + sinA * outerR * Math.cos(canopyTilt);
    const outerRingY = baseY + 17.5 + 4 * 1.4 - sinA * outerR * Math.sin(canopyTilt);
    const innerRingY = baseY + 17.5 - sinA * innerR * Math.sin(canopyTilt);
    const postBaseY = ctx.getHeight(postX, postZ);
    const postH = Math.max(16.0, outerRingY - postBaseY + 0.35);
    addCylPart(woodParts, 0.24, 0.32, postH, 8, postX, postBaseY + postH * 0.5, postZ);
    // Radial timber-and-gold roof spoke connecting post directly across all 5 concentric golden canopy rings
    const spokeCurve = new THREE.LineCurve3(
      new THREE.Vector3(cx + cosA * innerR, innerRingY, cz - 6 + sinA * innerR * Math.cos(canopyTilt)),
      new THREE.Vector3(postX, outerRingY, postZ)
    );
    canopyParts.push(new THREE.TubeGeometry(spokeCurve, 4, 0.18, 6, false));
  }
  // Open Ceremonial Approach Axis (*Thảm Đá Hoàng Kim & Đôi Trụ Đuốc Trống Đồng*) leading unobstructed to the Ngọc Lũ Bronze Drum
  addBoxPart(drumPlinthParts, 5.4, 0.14, 34.0, cx, baseY + 0.18, cz + 12.0);
  addBoxPart(canopyParts, 3.8, 0.16, 33.6, cx, baseY + 0.20, cz + 12.0);
  for (const sx of [-5.2, 5.2]) {
    addCylPart(drumPlinthParts, 0.65, 0.82, 1.2, 8, cx + sx, baseY + 0.60, cz + 4.0);
    addCylPart(woodParts, 0.22, 0.28, 4.2, 8, cx + sx, baseY + 3.2, cz + 4.0);
    addCylPart(canopyParts, 0.68, 0.52, 0.55, 10, cx + sx, baseY + 5.45, cz + 4.0);
    const flame = createLanternCoreGeometry(0.32, 0.56);
    flame.translate(cx + sx, baseY + 5.95, cz + 4.0);
    pavLanternParts.push(flame);
  }
  // 4 Upgraded 8-Post Thatch Pavilions with wooden benches & hanging warm lanterns
  for (const [tx, tz] of [[-28, -28], [28, -28], [-34, 18], [34, 18]]) {
    const px = cx + tx;
    const pz = cz + tz;
    const py = ctx.getHeight(px, pz);
    const pavR = 4.2;
    addCylPart(woodParts, pavR + 0.4, pavR + 0.5, 0.24, 16, px, py + 0.12, pz); // raised wooden floor deck
    for (let post = 0; post < 8; post++) {
      const a = (post / 8) * Math.PI * 2;
      const ox = Math.cos(a) * pavR;
      const oz = Math.sin(a) * pavR;
      addCylPart(woodParts, 0.11, 0.14, 3.8, 7, px + ox, py + 2.0, pz + oz);
      // Wooden benches between alternating perimeter bays
      if (post % 2 === 0) {
        const ba = a + Math.PI / 8;
        const bx = px + Math.cos(ba) * (pavR - 0.65);
        const bz = pz + Math.sin(ba) * (pavR - 0.65);
        addBoxPart(woodParts, 2.2, 0.12, 0.55, bx, py + 0.68, bz, -ba + Math.PI * 0.5);
        addBoxPart(woodParts, 0.12, 0.46, 0.48, bx, py + 0.42, bz, -ba + Math.PI * 0.5);
      }
      // Hanging warm eave lanterns on 4 cardinal posts
      if (post % 2 === 0) {
        const lan = createLanternCoreGeometry(0.22, 0.42);
        lan.translate(px + ox * 0.86, py + 3.35, pz + oz * 0.86);
        pavLanternParts.push(lan);
      }
    }
    // Circular eave ring beam & tiered conical thatch roof
    const ringBeam = new THREE.TorusGeometry(pavR, 0.14, 4, 10);
    ringBeam.rotateX(Math.PI * 0.5);
    ringBeam.translate(px, py + 3.85, pz);
    woodParts.push(ringBeam);
    for (let layer = 0; layer < 4; layer++) {
      const rOut = 5.6 - layer * 1.15;
      const rIn = Math.max(0.18, rOut - 1.25);
      const skirt = new THREE.CylinderGeometry(rIn, rOut, 0.72, 16, 1, true);
      skirt.translate(px, py + 4.1 + layer * 0.65, pz);
      thatchParts.push(skirt);
    }
  }
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#d99a3a',
    emissive: new THREE.Color('#ff8a2a'),
    emissiveIntensity: 0.35,
    roughness: 0.7
  });
  const thatchMat = new THREE.MeshStandardMaterial({ color: '#b98a4a', roughness: 0.88, side: THREE.DoubleSide });
  const pavLanternMat = new THREE.MeshStandardMaterial({
    color: '#ffd68a',
    emissive: new THREE.Color('#ff9428'),
    emissiveIntensity: 1.6
  });
  ctx.extraMaterials.push(ringMat, thatchMat, pavLanternMat);
  group.add(
    new THREE.Mesh(mergeNormalized(canopyParts), ringMat),
    new THREE.Mesh(mergeNormalized(woodParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(thatchParts), thatchMat),
    new THREE.Mesh(mergeNormalized(pavLanternParts), pavLanternMat)
  );

  // 3. 110 Tropical Banana Plants with 64 Green Bunches & Purple Flowers
  const bParts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < 8; l++) {
    const leaf = new THREE.PlaneGeometry(0.50, 2.3, 2, 5);
    const bp = leaf.attributes.position;
    for (let v = 0; v < bp.count; v++) {
      const t = clamp01((bp.getY(v) + 1.15) / 2.3);
      bp.setZ(v, t * t * 0.9);
      bp.setY(v, (bp.getY(v) + 1.15) * 0.82);
    }
    leaf.computeVertexNormals();
    leaf.rotateX(0.42);
    leaf.rotateY((l / 8) * Math.PI * 2);
    leaf.translate(0, 2.9, 0);
    bParts.push(leaf);
  }
  const stem = new THREE.CylinderGeometry(0.12, 0.17, 3.0, 7);
  stem.translate(0, 1.5, 0);
  bParts.push(stem);
  const bMat = new THREE.MeshStandardMaterial({ color: '#457635', roughness: 0.84, side: THREE.DoubleSide });
  const bunchMat = new THREE.MeshStandardMaterial({ color: '#789e36', roughness: 0.78 });
  const flMat = new THREE.MeshStandardMaterial({ color: '#7a223e', roughness: 0.78 });
  ctx.extraMaterials.push(bMat, bunchMat, flMat);
  const bInst = new THREE.InstancedMesh(mergeNormalized(bParts), bMat, 110);
  const bunchInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.19, 0.14, 0.85, 8), bunchMat, 64);
  const flInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.34, 8), flMat, 64);
  const rand = mulberry32(88088);
  const bananaCol = new THREE.Color();
  for (let i = 0; i < 110; i++) {
    const side = i < 55 ? -1 : 1;
    // First 36 banana trees form a lush inner Vườn Chuối Lạc Việt flanking grove (13..22m from axis, clear of central red carpet!); remaining 74 fill outer groves
    const isInner = (i % 55) < 18;
    const bx = cx + side * (isInner ? 13.5 + rand() * 8.5 : 22.0 + rand() * 32.0);
    const bz = isInner ? cz - 34 + rand() * 62 : cz - 38 + rand() * 88;
    const by = ctx.getHeight(bx, bz);
    const sc = isInner ? 1.15 + rand() * 0.45 : 0.95 + rand() * 0.50;
    setInstanceMatrix(bInst, i, bx, by, bz, 0, rand() * 6.28, 0, sc, sc, sc);
    bananaCol.setHSL(0.28 + rand() * 0.06, 0.44 + rand() * 0.14, 0.28 + rand() * 0.12);
    bInst.setColorAt(i, bananaCol);
    if (i < 64) {
      setInstanceMatrix(bunchInst, i, bx + 0.3, by + 2.4 * sc, bz, 0, 0, 0, 1, 1, 1);
      setInstanceMatrix(flInst, i, bx + 0.3, by + 1.85 * sc, bz, Math.PI, 0, 0, 1, 1, 1);
    }
  }
  bInst.instanceMatrix.needsUpdate = true;
  if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
  bunchInst.instanceMatrix.needsUpdate = true;
  flInst.instanceMatrix.needsUpdate = true;
  // --- 200-Item Macro Visual QC & Expansion (103–116): Quảng Trường Trống Đồng Đông Sơn ---
  const dsExpStone: THREE.BufferGeometry[] = [];
  const dsExpBronze: THREE.BufferGeometry[] = [];
  const dsExpGold: THREE.BufferGeometry[] = [];
  const dsExpWood: THREE.BufferGeometry[] = [];
  const dsExpThatch: THREE.BufferGeometry[] = [];
  const dsExpOrb: THREE.BufferGeometry[] = [];

  // 103 & 108: Outer ring of 12 Trụ Biểu Chim Lạc totem steles & circular amphitheater curb
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sx = cx + Math.cos(a) * 44.0;
    const sz = cz - 6 + Math.sin(a) * 44.0;
    const sy = ctx.getHeight(sx, sz);
    addBoxPart(dsExpStone, 1.65, 0.85, 1.65, sx, sy + 0.42, sz);
    addCylPart(dsExpBronze, 0.34, 0.42, 6.2, 8, sx, sy + 3.9, sz);
    const birdCrest = new THREE.ConeGeometry(0.65, 1.45, 4);
    birdCrest.rotateZ(Math.PI * 0.28);
    birdCrest.translate(sx, sy + 7.45, sz);
    dsExpGold.push(birdCrest);
    addBoxPart(dsExpStone, 14.5, 0.65, 1.45, cx + Math.cos(a) * 49.0, baseY + 0.32, cz - 6 + Math.sin(a) * 49.0, -a + Math.PI * 0.5);
  }
  // 104 & 109: 2 Nhà Sàn Đông Sơn stilt pavilions & 4 rice-pounding mortar vignettes
  for (const side of [-1, 1]) {
    const nx = cx + side * 38.0;
    const nz = cz - 36.0;
    const ny = ctx.getHeight(nx, nz);
    for (const [ox, oz] of [[-3.2, -2.2], [3.2, -2.2], [-3.2, 2.2], [3.2, 2.2]]) {
      addCylPart(dsExpWood, 0.14, 0.16, 4.4, 6, nx + ox, ny + 2.2, nz + oz);
    }
    addBoxPart(dsExpWood, 7.6, 0.24, 5.4, nx, ny + 1.85, nz);
    const sRoof = createGableRoofGeometry(9.2, 6.8, 2.6, 0.16, 'x');
    sRoof.translate(nx, ny + 4.35, nz);
    dsExpThatch.push(sRoof);
    // 109: Rice-pounding mortar
    addCylPart(dsExpStone, 0.45, 0.38, 0.62, 8, nx, ny + 0.31, nz + 4.2);
    addCylPart(dsExpWood, 0.05, 0.06, 1.5, 5, nx, ny + 0.95, nz + 4.2, 0.3, 0);
  }
  // 105, 106, 111, 112: 4 Bronze Thạp Đồng vessels, halberd racks, Lạc Long Quân/Âu Cơ steles & tripod braziers
  for (const [tx, tz] of [[-7.5, -14], [7.5, -14], [-7.5, -22], [7.5, -22]] as Array<[number, number]>) {
    addBoxPart(dsExpStone, 1.35, 0.55, 1.35, cx + tx, baseY + 0.28, cz + tz);
    addCylPart(dsExpBronze, 0.55, 0.48, 1.15, 10, cx + tx, baseY + 1.12, cz + tz);
    dsExpOrb.push(new THREE.SphereGeometry(0.32, 6, 5).translate(cx + tx, baseY + 1.82, cz + tz));
  }
  for (const side of [-1, 1]) {
    addBoxPart(dsExpWood, 2.2, 0.24, 0.45, cx + side * 8.2, baseY + 0.12, cz + 4.0);
    for (let h = -1; h <= 1; h++) {
      addCylPart(dsExpBronze, 0.04, 0.05, 2.8, 5, cx + side * 8.2 + h * 0.65, baseY + 1.5, cz + 4.0);
    }
    addBoxPart(dsExpStone, 1.4, 2.6, 0.38, cx + side * 6.5, baseY + 1.3, cz + 28.0);
  }
  // 107 & 110 & 116: Radial stone sun-ray paving inlays, bamboo palisade fence & drum plinth steps
  for (let r = 0; r < 12; r++) {
    const ra = (r / 12) * Math.PI * 2;
    addBoxPart(dsExpGold, 0.45, 0.06, 14.0, cx + Math.sin(ra) * 18, baseY + 0.12, cz - 10 + Math.cos(ra) * 18, ra);
  }
  for (let st = 0; st < 3; st++) {
    addBoxPart(dsExpStone, 6.4, 0.28, 0.85, drum3dX, baseY + 0.14 + st * 0.26, drum3dZ + 5.8 - st * 0.72);
  }

  // --- Wave 2 Macro Visual QC & Expansion (303–316): Đông Sơn Bronze-Casting Kilns & Ceremonial Barges ---
  // 303, 304, 307, 313, 316: 2 Domed bronze-casting kilns, clay drum molds, charcoal hearth, fuel stack & foundry thatch shelter
  const kilnBaseX = cx - 34;
  const kilnBaseZ = cz + 12;
  const kilnY = ctx.getHeight(kilnBaseX, kilnBaseZ);
  for (const kzOff of [-4.2, 4.2]) {
    addCylPart(dsExpStone, 1.4, 1.9, 1.5, 6, kilnBaseX, kilnY + 0.75, kilnBaseZ + kzOff);
    addConePart(dsExpStone, 1.45, 1.25, 6, kilnBaseX, kilnY + 2.1, kilnBaseZ + kzOff);
    addCylPart(dsExpOrb, 0.42, 0.45, 0.45, 5, kilnBaseX + 1.45, kilnY + 0.45, kilnBaseZ + kzOff);
    addCylPart(dsExpBronze, 0.72, 0.78, 0.65, 6, kilnBaseX + 3.2, kilnY + 0.32, kilnBaseZ + kzOff);
  }
  addCylPart(dsExpStone, 1.15, 1.25, 0.42, 6, kilnBaseX + 1.5, kilnY + 0.21, kilnBaseZ);
  addCylPart(dsExpBronze, 0.48, 0.35, 0.55, 6, kilnBaseX + 1.5, kilnY + 0.65, kilnBaseZ);
  addBoxPart(dsExpWood, 2.8, 0.85, 1.4, kilnBaseX - 3.6, kilnY + 0.42, kilnBaseZ);
  for (const [ox, oz] of [[-2.6, -2.4], [2.6, -2.4], [-2.6, 2.4], [2.6, 2.4]]) {
    addCylPart(dsExpWood, 0.10, 0.12, 3.2, 5, kilnBaseX + 4.8 + ox, kilnY + 1.6, kilnBaseZ + oz);
  }
  addConePart(dsExpThatch, 4.4, 1.55, 4, kilnBaseX + 4.8, kilnY + 3.9, kilnBaseZ, Math.PI * 0.25);
  // 305: 2 Sculpted Lạc Việt curved-prow bronze-and-timber ceremonial barges (Thuyền Nghi Lễ Đông Sơn)
  for (const side of [-1, 1]) {
    const bx = cx + side * 26;
    const bz = cz + 14;
    const by = ctx.getHeight(bx, bz);
    addBoxPart(dsExpStone, 9.6, 0.45, 2.2, bx, by + 0.22, bz);
    addBoxPart(dsExpWood, 8.8, 0.75, 1.55, bx, by + 0.85, bz);
    addConePart(dsExpBronze, 0.55, 2.4, 5, bx - 4.8, by + 1.65, bz, 0, 0, 0.68);
    addConePart(dsExpBronze, 0.55, 2.4, 5, bx + 4.8, by + 1.65, bz, 0, 0, -0.68);
  }
  // 306, 308, 309, 310, 311, 312, 314, 315: Axe/halberd plinths, Lạc-bird entry pylons, drumming deck, drum racks, banner poles, viewing steps, oil lamps & sun-motif stele
  for (const side of [-1, 1]) {
    addBoxPart(dsExpStone, 1.4, 0.95, 1.1, cx + side * 14, baseY + 0.48, cz + 18);
    addBoxPart(dsExpBronze, 0.72, 0.35, 0.14, cx + side * 14, baseY + 1.15, cz + 18);
    // 308: Entrance pylons
    addBoxPart(dsExpStone, 1.8, 5.4, 1.8, cx + side * 9.5, baseY + 2.7, cz + 36);
    addConePart(dsExpGold, 1.1, 1.6, 4, cx + side * 9.5, baseY + 6.1, cz + 36, Math.PI * 0.25);
    // 310: Auxiliary drum A-frame racks
    addBoxPart(dsExpWood, 0.14, 2.4, 2.2, cx + side * 16, baseY + 1.2, cz - 14);
    addCylPart(dsExpBronze, 0.65, 0.55, 0.82, 6, cx + side * 16, baseY + 1.35, cz - 14, 0, Math.PI * 0.5);
  }
  addBoxPart(dsExpWood, 12.0, 0.32, 4.4, cx, baseY + 0.16, cz + 8.5);
  for (const [fx, fz] of [[-24, -24], [24, -24], [-24, 24], [24, 24]] as Array<[number, number]>) {
    addCylPart(dsExpWood, 0.08, 0.11, 7.2, 5, cx + fx, baseY + 3.6, cz + fz);
    addCylPart(dsExpGold, 0.55, 0.55, 0.10, 6, cx + fx, baseY + 7.4, cz + fz, Math.PI * 0.5, 0);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addBoxPart(dsExpStone, 11.0, 0.38, 1.2, cx + Math.cos(a) * 35.0, baseY + 0.19, cz - 6 + Math.sin(a) * 35.0, -a + Math.PI * 0.5);
    const lx = cx + (i < 3 ? -4.8 : 4.8);
    const lz = cz + 20 + (i % 3) * 5.2;
    addCylPart(dsExpBronze, 0.14, 0.18, 0.95, 5, lx, baseY + 0.48, lz);
    addConePart(dsExpOrb, 0.16, 0.28, 5, lx, baseY + 1.1, lz);
  }
  addBoxPart(dsExpStone, 2.2, 2.8, 0.42, cx, baseY + 1.4, cz - 38);
  addCylPart(dsExpGold, 0.78, 0.78, 0.12, 6, cx, baseY + 1.6, cz - 37.72, Math.PI * 0.5, 0);

  // --- Wave 3 Macro Visual QC & Expansion (601–629): Lạc Việt Stilt Village, Bronze Foundry & Sun-Ray Plaza ---
  const w3DsStone: THREE.BufferGeometry[] = [];
  const w3DsBronze: THREE.BufferGeometry[] = [];
  const w3DsGold: THREE.BufferGeometry[] = [];
  const w3DsWood: THREE.BufferGeometry[] = [];
  const w3DsThatch: THREE.BufferGeometry[] = [];
  const w3DsOrb: THREE.BufferGeometry[] = [];
  // 601–604: Eastern & western Lạc Việt saddle-roof stilt houses, notched-log ladders & veranda looms/pottery (shifted cleanly away from thatch pavilions at ±28,-28 & houses 104 at ±38,-36!)
  for (const side of [-1, 1]) {
    const sx = cx + side * 42;
    const sz = cz - 14;
    const sy = Math.max(ctx.getHeight(sx, sz), ctx.getHeight(sx - 3.4, sz), ctx.getHeight(sx + 3.4, sz));
    for (const [ox, oz] of [[-3.4, -2.0], [0, -2.0], [3.4, -2.0], [-3.4, 2.0], [0, 2.0], [3.4, 2.0]]) {
      addW3GroundedCol(w3DsWood, 0.11, 0.13, sy + 2.2, ctx.getHeight(sx + ox, sz + oz) - 0.6, 5, sx + ox, sz + oz);
    }
    addBoxPart(w3DsWood, 7.6, 0.22, 4.8, sx, sy + 2.2, sz);
    addBoxPart(w3DsThatch, 6.8, 1.85, 3.8, sx, sy + 3.22, sz);
    addW3HipRoof(w3DsThatch, w3DsGold, 8.8, 5.4, sy + 4.15, 2.15, sx, sz);
    // 603: Notched-log entry ladder
    addBoxPart(w3DsWood, 0.62, 2.65, 0.18, sx, sy + 1.15, sz + 3.1, 0, -0.52, 0);
    // 604: Veranda loom & pottery jars
    addBoxPart(w3DsWood, 1.6, 1.05, 0.72, sx - side * 2.2, sy + 0.52, sz);
    addCylPart(w3DsBronze, 0.26, 0.22, 0.55, 5, sx + side * 2.2, sy + 0.28, sz);
  }
  // 605–607, 623: Double-piston bamboo bellows, slag pit/ingots, wax-carving workbench & clay pottery kiln
  for (const kzOff of [-4.2, 4.2]) {
    addW3GroundedCol(w3DsWood, 0.16, 0.18, kilnY + 1.65, kilnY, 5, kilnBaseX - 2.2, kilnBaseZ + kzOff - 0.3);
    addW3GroundedCol(w3DsWood, 0.16, 0.18, kilnY + 1.65, kilnY, 5, kilnBaseX - 2.2, kilnBaseZ + kzOff + 0.3);
  }
  addBoxPart(w3DsStone, 2.4, 0.42, 1.6, kilnBaseX + 2.4, kilnY + 0.21, kilnBaseZ + 7.2);
  addBoxPart(w3DsBronze, 1.6, 0.22, 0.65, kilnBaseX + 2.4, kilnY + 0.52, kilnBaseZ + 7.2);
  addBoxPart(w3DsWood, 2.4, 0.85, 1.1, kilnBaseX + 4.8, kilnY + 0.42, kilnBaseZ);
  addCylPart(w3DsStone, 0.45, 0.48, 0.65, 6, kilnBaseX + 4.8, kilnY + 1.18, kilnBaseZ);
  addCylPart(w3DsStone, 1.25, 1.55, 1.15, 6, kilnBaseX - 5.2, kilnY + 0.58, kilnBaseZ + 5.8);
  addConePart(w3DsStone, 1.28, 0.95, 6, kilnBaseX - 5.2, kilnY + 1.62, kilnBaseZ + 5.8);
  // 608–610, 628: War-canoe prow crests/decks, timber oar racks & stone mooring bollards
  for (const side of [-1, 1]) {
    const bx = cx + side * 26;
    const bz = cz + 14;
    const by = ctx.getHeight(bx, bz);
    addBoxPart(w3DsBronze, 2.4, 0.95, 1.25, bx, by + 1.55, bz);
    addConePart(w3DsGold, 0.42, 1.25, 4, bx - 5.4, by + 2.75, bz);
    addConePart(w3DsGold, 0.42, 1.25, 4, bx + 5.4, by + 2.75, bz);
    addBoxPart(w3DsWood, 2.6, 1.15, 0.42, bx, by + 0.58, bz + 2.6);
    addW3GroundedCol(w3DsStone, 0.28, 0.34, by + 1.15, by, 5, bx - 5.2, bz + 2.2);
  }
  // 611–612: 14-Ray bronze sun inlays & 4 cardinal solstice obelisks
  for (let r = 0; r < 14; r++) {
    const a = (r / 14) * Math.PI * 2;
    addBoxPart(w3DsBronze, 0.42, 0.10, 5.2, cx + Math.cos(a) * 16.5, baseY + 0.06, cz - 6 + Math.sin(a) * 16.5, -a + Math.PI * 0.5);
  }
  for (const [ox, oz] of [[0, -32], [0, 26], [-32, -6], [32, -6]] as Array<[number, number]>) {
    addW3GroundedPost(w3DsStone, 0.85, 0.85, baseY + 3.8, baseY, cx + ox, cz + oz);
    addConePart(w3DsBronze, 0.55, 0.95, 4, cx + ox, baseY + 4.25, cz + oz, Math.PI * 0.25);
  }
  // 613–629: Lạc-bird entry lintel, 4 situla pedestals, 4 feather-banner stands, stone rice conduit, fishing-trap rack, weapon display altar, mallet stands, amphitheater stair cheeks, Hùng King braziers, village granary, grinding quern, bronze bell-chime frame, palisade watch-platform, 6 perimeter torch posts & heritage bronze map
  addBoxPart(w3DsBronze, 20.6, 0.95, 1.45, cx, baseY + 5.65, cz + 36);
  addCylPart(w3DsGold, 1.15, 1.15, 0.18, 6, cx, baseY + 6.95, cz + 36, Math.PI * 0.5, 0);
  for (const side of [-1, 1]) {
    for (const pzOff of [5.5, 11.5]) {
      addBoxPart(w3DsStone, 1.1, 0.85, 1.1, cx + side * 7.8, baseY + 0.42, cz + pzOff);
      addCylPart(w3DsBronze, 0.36, 0.28, 0.68, 6, cx + side * 7.8, baseY + 1.18, cz + pzOff);
    }
    addW3GroundedCol(w3DsBronze, 0.06, 0.08, baseY + 4.4, baseY, 5, cx + side * 20, cz - 20);
    addConePart(w3DsGold, 0.42, 0.85, 4, cx + side * 20, baseY + 4.75, cz - 20);
    addW3GroundedCol(w3DsBronze, 0.06, 0.08, baseY + 4.4, baseY, 5, cx + side * 20, cz + 18);
    addConePart(w3DsGold, 0.42, 0.85, 4, cx + side * 20, baseY + 4.75, cz + 18);
    addBoxPart(w3DsWood, 1.2, 0.95, 0.38, cx + side * 5.2, baseY + 0.48, cz + 8.5);
    addBoxPart(w3DsStone, 1.1, 1.25, 5.4, cx + side * 6.8, baseY + 0.62, cz + 32.0);
    addCylPart(w3DsBronze, 0.55, 0.42, 1.15, 6, cx + side * 3.8, baseY + 0.58, cz - 35.5);
    addConePart(w3DsOrb, 0.34, 0.55, 5, cx + side * 3.8, baseY + 1.42, cz - 35.5);
  }
  addBoxPart(w3DsStone, 14.0, 0.35, 0.72, cx, baseY + 0.18, cz + 29.0);
  addBoxPart(w3DsWood, 2.8, 1.25, 0.45, cx + 22, baseY + 0.62, cz - 32);
  for (const fxOff of [-0.7, 0, 0.7]) addConePart(w3DsThatch, 0.28, 0.68, 5, cx + 22 + fxOff, baseY + 0.92, cz - 31.6);
  addBoxPart(w3DsStone, 2.4, 0.85, 1.2, cx, baseY + 0.42, cz + 14.5);
  addBoxPart(w3DsBronze, 1.8, 0.18, 0.45, cx, baseY + 0.95, cz + 14.5);
  const grX = cx - 42;
  const grZ = cz - 24;
  const grY = Math.max(ctx.getHeight(grX, grZ), ctx.getHeight(grX - 1.1, grZ), ctx.getHeight(grX + 1.1, grZ));
  for (const [ox, oz] of [[-1.1, -1.0], [1.1, -1.0], [-1.1, 1.0], [1.1, 1.0]]) {
    addW3GroundedCol(w3DsWood, 0.08, 0.10, grY + 1.65, ctx.getHeight(grX + ox, grZ + oz) - 0.6, 5, grX + ox, grZ + oz);
  }
  addBoxPart(w3DsWood, 2.6, 1.45, 2.2, grX, grY + 2.35, grZ);
  addW3HipRoof(w3DsThatch, null, 3.2, 2.8, grY + 3.08, 0.95, grX, grZ);
  addBoxPart(w3DsStone, 1.1, 0.32, 0.75, cx - 22, baseY + 0.16, cz - 30);
  addW3GroundedPost(w3DsWood, 0.12, 0.12, baseY + 2.45, baseY, cx + 12.2, cz - 28);
  addW3GroundedPost(w3DsWood, 0.12, 0.12, baseY + 2.45, baseY, cx + 15.8, cz - 28);
  addBoxPart(w3DsWood, 4.0, 0.14, 0.14, cx + 14.0, baseY + 2.42, cz - 28);
  for (let b = 0; b < 4; b++) addCylPart(w3DsBronze, 0.16, 0.24, 0.52, 5, cx + 12.8 + b * 0.8, baseY + 1.95, cz - 28);
  for (const [ox, oz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
    addW3GroundedCol(w3DsWood, 0.09, 0.11, baseY + 3.6, baseY, 5, cx + ox, cz - 38 + oz);
  }
  addBoxPart(w3DsWood, 2.8, 0.22, 2.8, cx, baseY + 3.55, cz - 38);
  for (let t = 0; t < 6; t++) {
    const a = (t / 6) * Math.PI * 2 + 0.5;
    addW3GroundedCol(w3DsBronze, 0.10, 0.14, baseY + 1.65, baseY, 5, cx + Math.cos(a) * 37.5, cz - 6 + Math.sin(a) * 37.5);
    addConePart(w3DsOrb, 0.16, 0.32, 5, cx + Math.cos(a) * 37.5, baseY + 1.85, cz - 6 + Math.sin(a) * 37.5);
  }
  addBoxPart(w3DsStone, 1.8, 0.92, 1.1, cx, baseY + 0.46, cz + 40.5);
  addBoxPart(w3DsBronze, 1.6, 0.08, 0.95, cx, baseY + 0.96, cz + 40.5, 0, 0.3, 0);

  addWave3Mesh(group, w3DsStone, ctx.materials.stone);
  addWave3Mesh(group, w3DsBronze, bronzeDrumMat);
  addWave3Mesh(group, w3DsGold, ctx.materials.gold);
  addWave3Mesh(group, w3DsWood, ctx.materials.darkWood);
  addWave3Mesh(group, w3DsThatch, thatchMat);
  addWave3Mesh(group, w3DsOrb, pavLanternMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1002–1030): Lost-Wax Casting Pit, Bellows Hut, War-Canoe Slipway & Elder Pavilion ---
  const w4DsStone: THREE.BufferGeometry[] = [];
  const w4DsBronze: THREE.BufferGeometry[] = [];
  const w4DsGold: THREE.BufferGeometry[] = [];
  const w4DsWood: THREE.BufferGeometry[] = [];
  const w4DsThatch: THREE.BufferGeometry[] = [];
  const w4DsOrb: THREE.BufferGeometry[] = [];
  // 1002–1004: Lost-wax casting pit, twin-piston bamboo bellows hut (cx + 46, cz + 14) & charcoal earth kiln
  const cpX = cx + 46;
  const cpZ = cz + 14;
  const cpY = Math.max(ctx.getHeight(cpX, cpZ), ctx.getHeight(cpX + 3, cpZ));
  addCylPart(w4DsStone, 2.2, 2.4, 0.45, 6, cpX, cpY + 0.22, cpZ);
  addCylPart(w4DsBronze, 0.95, 1.05, 0.85, 6, cpX, cpY + 0.65, cpZ);
  const bhX = cpX + 8.5;
  const bhZ = cpZ;
  const bhY = Math.max(ctx.getHeight(bhX, bhZ), ctx.getHeight(bhX + 2, bhZ));
  addW3Plinth(w4DsStone, 4.6, 3.8, bhY + 0.28, bhY, bhX, bhZ);
  for (const [ox, oz] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) addW3GroundedCol(w4DsWood, 0.09, 0.11, bhY + 2.65, bhY + 0.28, 5, bhX + ox, bhZ + oz);
  addW3HipRoof(w4DsThatch, null, 5.4, 4.4, bhY + 2.65, 1.15, bhX, bhZ);
  for (const ox of [-0.45, 0.45]) addCylPart(w4DsWood, 0.16, 0.18, 1.45, 5, bhX + ox, bhY + 1.0, bhZ);
  addConePart(w4DsStone, 2.2, 1.85, 6, bhX + 6.5, bhY + 0.92, bhZ);
  // 1005–1011: Dugout war-canoe slipway, deer-antler rack, dagger forge anvil, 4 fish traps, hearth circle, 6 Lạc-bird standards & grinding slab
  const cnX = cx - 44;
  const cnZ = cz + 26;
  const cnY = ctx.getHeight(cnX, cnZ);
  addBoxPart(w4DsWood, 6.8, 0.42, 1.15, cnX, cnY + 0.48, cnZ, 0.22);
  addBoxPart(w4DsWood, 1.8, 1.45, 0.35, cnX + 6.2, cnY + 0.72, cnZ);
  addBoxPart(w4DsStone, 0.85, 0.68, 0.65, cpX - 4.2, cpY + 0.34, cpZ + 2.2);
  for (let f = 0; f < 4; f++) addConePart(w4DsThatch, 0.28, 0.82, 5, cnX - 4.5 + f * 0.9, cnY + 0.42, cnZ + 2.8, 0, 1.2, 0);
  for (let h = 0; h < 6; h++) {
    const ha = (h / 6) * Math.PI * 2;
    addBoxPart(w4DsStone, 0.55, 0.42, 0.55, cx - 34 + Math.cos(ha) * 1.8, baseY + 0.21, cz + 34 + Math.sin(ha) * 1.8);
  }
  addConePart(w4DsOrb, 0.45, 0.65, 5, cx - 34, baseY + 0.42, cz + 34);
  for (let l = 0; l < 6; l++) {
    const la = (l / 6) * Math.PI * 2 + 0.4;
    const lx = cx + Math.cos(la) * 48;
    const lz = cz + Math.sin(la) * 44;
    const ly = ctx.getHeight(lx, lz);
    addW3GroundedCol(w4DsWood, 0.08, 0.10, ly + 4.4, ly, 5, lx, lz);
    addConePart(w4DsGold, 0.32, 0.45, 4, lx, ly + 4.62, lz);
  }
  addBoxPart(w4DsStone, 1.4, 0.42, 0.95, cpX, cpY + 0.21, cpZ - 4.5);
  // 1012–1020: Water-jar rack, ploughshare stand, sun-wheel stele, elder council pavilion (cx, cz - 46), situla pair, signal-drum cradle, 4 palisade posts, pottery hearth & spear rack
  addBoxPart(w4DsWood, 2.2, 0.85, 0.85, cx - 44, baseY + 0.42, cz + 4);
  for (let j = -1; j <= 1; j++) addCylPart(w4DsBronze, 0.22, 0.18, 0.48, 5, cx - 44 + j * 0.65, baseY + 1.05, cz + 4);
  addBoxPart(w4DsWood, 1.8, 1.15, 0.55, cx + 32, baseY + 0.58, cz + 32);
  addCylPart(w4DsStone, 1.35, 1.35, 0.32, 6, cx - 50, ctx.getHeight(cx - 50, cz - 4) + 1.45, cz - 4, Math.PI * 0.5, 0);
  const epX = cx;
  const epZ = cz - 48;
  const epY = Math.max(ctx.getHeight(epX, epZ), ctx.getHeight(epX - 3, epZ), ctx.getHeight(epX + 3, epZ));
  addW3Plinth(w4DsStone, 7.6, 5.2, epY + 0.38, epY, epX, epZ);
  for (const [ox, oz] of [[-3.0, -1.9], [3.0, -1.9], [-3.0, 1.9], [3.0, 1.9]]) addW3GroundedCol(w4DsWood, 0.11, 0.13, epY + 3.05, epY + 0.38, 5, epX + ox, epZ + oz);
  addW3HipRoof(w4DsThatch, w4DsGold, 8.6, 6.0, epY + 3.05, 1.45, epX, epZ);
  for (const s of [-1, 1]) {
    addBoxPart(w4DsStone, 0.95, 0.65, 0.95, epX + s * 6.5, epY + 0.32, epZ + 2.5);
    addCylPart(w4DsBronze, 0.34, 0.30, 0.68, 6, epX + s * 6.5, epY + 0.98, epZ + 2.5);
  }
  addCylPart(w4DsWood, 0.35, 0.35, 2.2, 6, cx + 22, baseY + 1.05, cz + 38, 0, Math.PI * 0.5);
  for (const ox of [-6, -2.5, 2.5, 6]) addW3GroundedCol(w4DsWood, 0.16, 0.20, baseY + 3.2, baseY, 5, cx + ox, cz + 46);
  addCylPart(w4DsStone, 1.45, 1.55, 0.35, 6, cx + 38, baseY + 0.18, cz + 26);
  addBoxPart(w4DsWood, 2.2, 1.45, 0.45, cx - 22, baseY + 0.72, cz + 40);
  // 1021–1030: 3-tier stone amphitheater, bell-chime frame, 3 winnowing baskets, 6 torch tripods, boat-prow stone, hemp frame, trap model, ingot stack, 4 cairns & heritage monolith
  for (let t = 0; t < 3; t++) addBoxPart(w4DsStone, 14.0 - t * 1.4, 0.45, 1.15, cx, baseY + 0.22 + t * 0.45, cz + 49 + t * 1.25);
  addBoxPart(w4DsWood, 2.4, 1.85, 0.22, cx + 12, baseY + 0.92, cz + 42);
  for (let w = 0; w < 3; w++) addCylPart(w4DsThatch, 0.55, 0.55, 0.08, 6, cx - 12 + w * 1.4, baseY + 0.45, cz + 42);
  for (let t = 0; t < 6; t++) {
    const tx = cx + 44;
    const tz = cz - 28 + t * 10;
    addW3GroundedCol(w4DsBronze, 0.08, 0.12, ctx.getHeight(tx, tz) + 1.65, ctx.getHeight(tx, tz), 5, tx, tz);
    addConePart(w4DsOrb, 0.22, 0.36, 4, tx, ctx.getHeight(tx, tz) + 1.85, tz);
  }
  addBoxPart(w4DsStone, 1.25, 2.4, 0.65, cnX - 5.2, cnY + 1.2, cnZ, 0.25);
  addBoxPart(w4DsWood, 1.8, 1.65, 0.18, cx - 38, baseY + 0.82, cz + 14);
  addBoxPart(w4DsWood, 1.4, 1.15, 1.15, cx + 38, baseY + 0.58, cz + 36);
  addBoxPart(w4DsBronze, 1.4, 0.52, 0.85, cpX + 4.2, cpY + 0.26, cpZ + 2.8);
  for (const [bx, bz] of [[-52, -38], [52, -38], [-52, 42], [52, 42]]) addConePart(w4DsStone, 0.95, 1.25, 5, cx + bx, ctx.getHeight(cx + bx, cz + bz) + 0.62, cz + bz);
  addBoxPart(w4DsStone, 1.65, 2.55, 0.42, cx, baseY + 1.28, cz + 55);

  addWave3Mesh(group, w4DsStone, ctx.materials.stone);
  addWave3Mesh(group, w4DsBronze, bronzeDrumMat);
  addWave3Mesh(group, w4DsGold, ctx.materials.gold);
  addWave3Mesh(group, w4DsWood, ctx.materials.darkWood);
  addWave3Mesh(group, w4DsThatch, thatchMat);
  addWave3Mesh(group, w4DsOrb, pavLanternMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1402–1430): Ngọc Lũ Drum Pavilion, Clay Blast Furnace, Warrior Totems & Sun-Disc ---
  const w5DsStone: THREE.BufferGeometry[] = [];
  const w5DsBronze: THREE.BufferGeometry[] = [];
  const w5DsGold: THREE.BufferGeometry[] = [];
  const w5DsWood: THREE.BufferGeometry[] = [];
  const w5DsThatch: THREE.BufferGeometry[] = [];
  const w5DsOrb: THREE.BufferGeometry[] = [];
  // 1402–1404: Ngọc Lũ bronze-drum replica pavilion (cx - 46, cz - 26), clay blast furnace & copper-ore crushing anvil
  const nlX = cx - 46;
  const nlZ = cz - 26;
  const nlY = Math.max(ctx.getHeight(nlX, nlZ), ctx.getHeight(nlX - 2, nlZ));
  addW3Plinth(w5DsStone, 5.2, 5.2, nlY + 0.38, nlY, nlX, nlZ);
  for (const [ox, oz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) addW3GroundedCol(w5DsWood, 0.10, 0.12, nlY + 2.95, nlY + 0.38, 5, nlX + ox, nlZ + oz);
  addCylPart(w5DsBronze, 0.85, 0.72, 0.78, 6, nlX, nlY + 0.78, nlZ);
  addW3HipRoof(w5DsThatch, w5DsGold, 6.0, 6.0, nlY + 2.95, 1.25, nlX, nlZ);
  addCylPart(w5DsStone, 0.95, 1.45, 3.2, 6, cpX + 4.8, cpY + 1.6, cpZ - 5.2);
  addBoxPart(w5DsStone, 1.35, 0.72, 1.15, bhX, bhY + 0.36, bhZ + 4.8);
  // 1405–1412: Twin warrior totems, concentric-sun disc, canoe oar stand, pediform-axe rack, 3-tier ritual altar, clay-mold shelf, 4 frog bollards & panpipe cradle
  for (const s of [-1, 1]) {
    addW3GroundedCol(w5DsWood, 0.16, 0.20, baseY + 4.4, baseY, 5, cx + s * 8.5, cz + 54);
    addConePart(w5DsGold, 0.38, 0.65, 4, cx + s * 8.5, baseY + 4.72, cz + 54);
  }
  addCylPart(w5DsStone, 1.45, 1.45, 0.32, 6, cx + 52, ctx.getHeight(cx + 52, cz - 14) + 1.55, cz - 14, Math.PI * 0.5, 0);
  addBoxPart(w5DsWood, 2.2, 1.35, 0.48, cnX, cnY + 0.68, cnZ - 4.2);
  addBoxPart(w5DsWood, 1.85, 1.05, 0.52, cx + 26, baseY + 0.52, cz + 38);
  for (let t = 0; t < 3; t++) addBoxPart(w5DsStone, 5.2 - t * 0.9, 0.32, 2.6 - t * 0.4, epX, epY + 0.16 + t * 0.32, epZ + 5.8);
  addBoxPart(w5DsWood, 2.4, 1.25, 0.65, cpX - 4.8, cpY + 0.62, cpZ - 3.6);
  for (const [bx, bz] of [[-42, -32], [42, -32], [-42, 42], [42, 42]]) {
    const by = ctx.getHeight(cx + bx, cz + bz);
    addW3GroundedPost(w5DsStone, 0.42, 0.42, by + 1.15, by, cx + bx, cz + bz);
    addConePart(w5DsBronze, 0.24, 0.28, 4, cx + bx, by + 1.28, cz + bz);
  }
  addBoxPart(w5DsWood, 1.45, 0.88, 0.52, epX - 6.8, epY + 0.44, epZ);
  // 1413–1421: Western watch-platform, rice-pounding log mortar, crucible rack, palisade watch-gate, fishing-spear bench, stag-antler altar, 6 north fire-bowls, loom-weight bench & bell-cluster arch
  const wpDsX = cx - 54;
  const wpDsZ = cz + 10;
  const wpDsY = Math.max(ctx.getHeight(wpDsX, wpDsZ), ctx.getHeight(wpDsX - 2, wpDsZ));
  for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) addW3GroundedCol(w5DsWood, 0.10, 0.12, wpDsY + 3.4, wpDsY, 5, wpDsX + ox, wpDsZ + oz);
  addBoxPart(w5DsWood, 3.2, 0.22, 3.2, wpDsX, wpDsY + 2.85, wpDsZ);
  addCylPart(w5DsWood, 0.45, 0.38, 0.72, 6, cx - 28, baseY + 0.36, cz + 38);
  addBoxPart(w5DsStone, 1.65, 0.65, 0.85, cpX + 4.5, cpY + 0.32, cpZ + 5.8);
  for (const s of [-1, 1]) addW3GroundedCol(w5DsWood, 0.16, 0.20, baseY + 3.85, baseY, 5, cx + s * 3.8, cz + 52);
  addBoxPart(w5DsWood, 8.6, 0.28, 0.28, cx, baseY + 3.78, cz + 52);
  addBoxPart(w5DsWood, 1.85, 0.72, 0.75, cnX - 5.2, cnY + 0.36, cnZ + 4.8);
  addBoxPart(w5DsStone, 2.2, 0.88, 1.05, nlX, nlY + 0.44, nlZ + 5.8);
  for (let fb = 0; fb < 6; fb++) {
    const fx = cx - 25 + fb * 10;
    const fy = ctx.getHeight(fx, cz - 54);
    addCylPart(w5DsStone, 0.42, 0.34, 0.78, 6, fx, fy + 0.39, cz - 54);
    addConePart(w5DsOrb, 0.24, 0.38, 4, fx, fy + 0.96, cz - 54);
  }
  addBoxPart(w5DsWood, 1.65, 0.72, 0.72, cx - 38, baseY + 0.36, cz + 18);
  for (const s of [-1, 1]) addW3GroundedCol(w5DsWood, 0.08, 0.10, baseY + 2.65, baseY, 5, cx + 16 + s * 1.4, cz + 44);
  addBoxPart(w5DsGold, 3.2, 0.16, 0.16, cx + 16, baseY + 2.58, cz + 44);
  // 1422–1430: Amphitheater access stairs, dugout grain-trough, 4 egret pillars, clay soaking pit, 4 clan benches, shield-boss post, solar sighting stones, torch-brazier arch & Hùng Vương timeline stele
  addBoxPart(w5DsStone, 3.2, 0.95, 3.8, cx, baseY + 0.48, cz + 52.5);
  addBoxPart(w5DsWood, 2.4, 0.78, 1.15, epX + 7.2, epY + 0.39, epZ);
  for (const [ex, ez] of [[-48, -46], [48, -46], [-48, 48], [48, 48]]) {
    const ey = ctx.getHeight(cx + ex, cz + ez);
    addW3GroundedPost(w5DsStone, 0.34, 0.34, ey + 2.25, ey, cx + ex, cz + ez);
    addConePart(w5DsGold, 0.24, 0.38, 4, cx + ex, ey + 2.45, cz + ez);
  }
  addCylPart(w5DsStone, 1.35, 1.45, 0.38, 6, cx + 42, baseY + 0.19, cz + 26);
  for (let cb = 0; cb < 4; cb++) addBoxPart(w5DsWood, 2.6, 0.48, 0.62, cx + (cb < 2 ? -18 + cb * 6 : 12 + (cb - 2) * 6), baseY + 0.24, cz + 45);
  addW3GroundedCol(w5DsWood, 0.10, 0.12, baseY + 2.45, baseY, 5, cx - 22, cz + 44);
  for (const s of [-1, 1]) addBoxPart(w5DsStone, 0.68, 2.1, 0.42, cx + 52, ctx.getHeight(cx + 52, cz - 2 + s * 3.5) + 1.05, cz - 2 + s * 3.5);
  for (const s of [-1, 1]) {
    addW3GroundedCol(w5DsWood, 0.10, 0.12, baseY + 3.4, baseY, 5, cx + s * 5.5, cz + 58);
    addConePart(w5DsOrb, 0.26, 0.42, 4, cx + s * 5.5, baseY + 3.62, cz + 58);
  }
  addBoxPart(w5DsStone, 1.85, 2.85, 0.44, cx, baseY + 1.42, cz + 62);
  addBoxPart(w5DsGold, 1.25, 1.85, 0.48, cx, baseY + 1.52, cz + 62);

  addWave3Mesh(group, w5DsStone, ctx.materials.stone);
  addWave3Mesh(group, w5DsBronze, bronzeDrumMat);
  addWave3Mesh(group, w5DsGold, ctx.materials.gold);
  addWave3Mesh(group, w5DsWood, ctx.materials.darkWood);
  addWave3Mesh(group, w5DsThatch, thatchMat);
  addWave3Mesh(group, w5DsOrb, pavLanternMat);

  // --- Wave 23 Real-Photo QC: Đông Sơn Ceremonial Bronze Gong Racks & Drum Viewing Pedestals ---
  const w23DsStone: THREE.BufferGeometry[] = [];
  const w23DsBronze: THREE.BufferGeometry[] = [];
  const w23DsGold: THREE.BufferGeometry[] = [];
  const w23DsWood: THREE.BufferGeometry[] = [];
  for (const w23Gs of [-1, 1]) {
    const w23Gx = cx + w23Gs * 10.2;
    const w23Gz = cz + 10.2;
    const w23Gy = ctx.getHeight(w23Gx, w23Gz);
    // Stepped stone plinth + carved timber gong-rack uprights + lintel beam + gilded Lạc-bird finials + 2 bossed bronze gongs
    addW3Plinth(w23DsStone, 3.2, 1.05, w23Gy + 0.28, w23Gy, w23Gx, w23Gz);
    for (const w23Po of [-1.22, 1.22]) {
      addW3GroundedCol(w23DsWood, 0.10, 0.13, w23Gy + 2.48, w23Gy + 0.28, 4, w23Gx + w23Po, w23Gz);
      addBoxPart(w23DsWood, 0.26, 0.22, 0.72, w23Gx + w23Po, w23Gy + 0.39, w23Gz);
      addConePart(w23DsGold, 0.14, 0.30, 4, w23Gx + w23Po * 1.18, w23Gy + 2.66, w23Gz);
    }
    addBoxPart(w23DsWood, 3.15, 0.20, 0.22, w23Gx, w23Gy + 2.48, w23Gz);
    for (const w23Go of [-0.58, 0.58]) {
      addBoxPart(w23DsGold, 0.05, 0.42, 0.05, w23Gx + w23Go, w23Gy + 2.18, w23Gz);
      addCylPart(w23DsBronze, 0.46, 0.46, 0.10, 6, w23Gx + w23Go, w23Gy + 1.56, w23Gz, Math.PI * 0.5, 0);
      addConePart(w23DsGold, 0.16, 0.14, 6, w23Gx + w23Go, w23Gy + 1.56, w23Gz + 0.08, 0, Math.PI * 0.5);
    }
    addBoxPart(w23DsWood, 0.56, 0.34, 0.36, w23Gx + w23Gs * 1.55, w23Gy + 0.45, w23Gz);
  }
  const w23DrumPeds: Array<[number, number]> = [
    [cx - 11.5, cz - 2.0],
    [cx + 11.5, cz - 2.0],
    [cx - 11.5, cz + 20.5],
    [cx + 11.5, cz + 20.5]
  ];
  for (const [w23Px, w23Pz] of w23DrumPeds) {
    const w23Py = ctx.getHeight(w23Px, w23Pz);
    // 2-tier museum stone pedestal + wooden exhibition collar + waisted Đông Sơn bronze drum + front plaque stand
    addW3Plinth(w23DsStone, 1.95, 1.95, w23Py + 0.32, w23Py, w23Px, w23Pz);
    addBoxPart(w23DsStone, 1.48, 0.48, 1.48, w23Px, w23Py + 0.56, w23Pz);
    addCylPart(w23DsWood, 0.62, 0.68, 0.18, 6, w23Px, w23Py + 0.89, w23Pz);
    addCylPart(w23DsBronze, 0.38, 0.52, 0.36, 6, w23Px, w23Py + 1.16, w23Pz);
    addCylPart(w23DsBronze, 0.48, 0.38, 0.28, 6, w23Px, w23Py + 1.48, w23Pz);
    addCylPart(w23DsBronze, 0.54, 0.48, 0.22, 6, w23Px, w23Py + 1.73, w23Pz);
    addCylPart(w23DsGold, 0.56, 0.56, 0.06, 6, w23Px, w23Py + 1.86, w23Pz);
    addW3GroundedPost(w23DsStone, 0.18, 0.18, w23Py + 0.88, w23Py, w23Px, w23Pz + 1.24);
    addBoxPart(w23DsBronze, 0.62, 0.06, 0.42, w23Px, w23Py + 0.92, w23Pz + 1.24, 0, 0.52, 0);
  }
  addWave3Mesh(group, w23DsStone, ctx.materials.stone);
  addWave3Mesh(group, w23DsBronze, bronzeDrumMat);
  addWave3Mesh(group, w23DsGold, ctx.materials.gold);
  addWave3Mesh(group, w23DsWood, ctx.materials.darkWood);

  group.add(
    new THREE.Mesh(mergeNormalized(dsExpStone), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(dsExpBronze), bronzeDrumMat),
    new THREE.Mesh(mergeNormalized(dsExpGold), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(dsExpWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(dsExpThatch), thatchMat),
    new THREE.Mesh(mergeNormalized(dsExpOrb), pavLanternMat),
    bInst,
    bunchInst,
    flInst
  );
  tagMotifIds(group, ['HV-B07', 'HV-D01', 'HV-E01', 'HV-E02', 'HV-E03', 'HV-E04']);

  ctx.scene.add(group);
  return { group, drumFaceMat };
}


export function buildTayNguyenBrocadeSanctuaryMacro(
  ctx: VietnamBuilderContext,
  brocTex: THREE.DataTexture
): THREE.Group {
  const cx = -1160;
  const cz = 480;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 125 });
  const group = new THREE.Group();
  group.name = 'TayNguyenBrocadeSanctuaryMacro';
  const baseY = ctx.getHeight(cx, cz);

  // 1. 16 Towering Thổ Cẩm Brocade Totem Pillars with Scroll Bases
  const brocMat = new THREE.MeshStandardMaterial({ map: brocTex, roughness: 0.68 });
  ctx.extraMaterials.push(brocMat);
  // FIX HV05-4: Sculpted flared rolled-textile double-scroll pedestals cradling all 16 Thổ Cẩm brocade totem columns (ref 09!)
  const pillarSegParts: THREE.BufferGeometry[] = [];
  for (let seg = 0; seg < 3; seg++) {
    const segBox = new THREE.BoxGeometry(1.8, 4.42, 0.55);
    segBox.translate(0, -4.5 + seg * 4.5, 0);
    pillarSegParts.push(segBox);
    const band = new THREE.BoxGeometry(1.94, 0.16, 0.64);
    band.translate(0, -2.25 + seg * 4.5, 0);
    pillarSegParts.push(band);
  }
  const pillarGeo = mergeNormalized(pillarSegParts);
  const scrollParts: THREE.BufferGeometry[] = [];
  const scrollBase = new THREE.BoxGeometry(2.35, 0.42, 1.35);
  scrollBase.translate(0, -0.35, 0);
  scrollParts.push(scrollBase);
  for (const sx of [-0.95, 0.95]) {
    const endRoll = new THREE.CylinderGeometry(0.46, 0.46, 1.25, 7);
    endRoll.rotateX(Math.PI * 0.5);
    endRoll.translate(sx, 0.15, 0);
    const innerCoil = new THREE.TorusGeometry(0.28, 0.08, 4, 7);
    innerCoil.translate(sx, 0.15, 0.64);
    scrollParts.push(endRoll, innerCoil);
  }
  const scrollGeo = mergeNormalized(scrollParts);
  const pilInst = new THREE.InstancedMesh(pillarGeo, brocMat, 16);
  const baseInst = new THREE.InstancedMesh(scrollGeo, ctx.materials.crimsonLacquer, 16);
  for (let i = 0; i < 16; i++) {
    const side = i < 8 ? -1 : 1;
    const k = i % 8;
    const px = cx + side * (16 + (k % 2) * 14);
    const pz = cz - 38 + k * 12;
    const py = ctx.getHeight(px, pz);
    setInstanceMatrix(pilInst, i, px, py + 7.2, pz, 0, side * 0.2, 0, 1, 1, 1);
    setInstanceMatrix(baseInst, i, px, py + 0.65, pz, 0, side * 0.2, 0, 1.4, 1.4, 1.4);
  }
  pilInst.instanceMatrix.needsUpdate = true;
  baseInst.instanceMatrix.needsUpdate = true;

  // 2. Central Tilted Giant 14m Conical Nón Lá Dome (with synced inner lattice truss + large flowing red silk ribbon + 4 columns) + Smooth Continuous 21m Nhà Rông + Bronze Gong Circle + Campfire + Decorated Cột Nêu
  const nonMat = new THREE.MeshStandardMaterial({
    color: '#ebe3d2',
    map: ctx.pbr.bambooWeave?.map ?? ctx.pbr.timber.map,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? null,
    emissive: new THREE.Color('#6b3c1c'),
    emissiveIntensity: 0.14,
    roughness: 0.68,
    side: THREE.DoubleSide
  });
  const rosetteMat = new THREE.MeshStandardMaterial({
    color: '#c828c2',
    map: brocTex,
    emissive: new THREE.Color('#7a1c78'),
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(nonMat, rosetteMat);
  // FIX HV05-1: Authentic Nón Lá h = 0.90*r ratio (r=7.0m -> h=6.3m), 16 concentric bamboo rings, ZERO columns piercing through hat, plus smaller golden wireframe crown above!
  const giantNon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 7.0, 6.3, 36, 1, true), nonMat);
  giantNon.position.set(cx, baseY + 14.8, cz - 14);
  giantNon.rotation.set(0.42, 0.2, 0.14);
  const trussGeo = createNonLaLatticeGeometry(6.85, 6.15, 16, 16);
  trussGeo.translate(0, -3.08, 0);
  const truss = new THREE.Mesh(trussGeo, ctx.materials.gold);
  truss.position.copy(giantNon.position);
  truss.rotation.copy(giantNon.rotation);
  // Suspended Golden Wireframe Nón Lá Crown floating above the main tilted Nón Lá peak (ref 09)
  const smallCrown = new THREE.Mesh(createNonLaLatticeGeometry(2.4, 2.15, 16, 8), ctx.materials.gold);
  smallCrown.position.set(cx + 0.6, baseY + 21.8, cz - 12.6);
  smallCrown.rotation.set(0.12, 0.2, 0.06);
  group.add(smallCrown);

  // Large flowing red silk ribbon (*dải lụa đỏ*) cascading gracefully from the tilted Nón Lá rim (ref 09)
  const ribbonParts: THREE.BufferGeometry[] = [];
  for (const rSide of [-1, 1]) {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + rSide * 4.4, baseY + 12.2, cz - 14 + rSide * 0.6),
      new THREE.Vector3(cx + rSide * 5.8, baseY + 9.2, cz - 12.4),
      new THREE.Vector3(cx + rSide * 4.2, baseY + 6.4, cz - 10.6),
      new THREE.Vector3(cx + rSide * 6.4, baseY + 3.6, cz - 8.2)
    ]);
    const ribGeo = new THREE.TubeGeometry(ribCurve, 14, 0.34, 5, false);
    ribGeo.scale(1.0, 1.0, 0.32);
    ribbonParts.push(ribGeo);
  }
  const nonChinRibbon = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx - 4.4, baseY + 12.2, cz - 14.4),
      new THREE.Vector3(cx, baseY + 9.6, cz - 12.2),
      new THREE.Vector3(cx + 4.4, baseY + 12.2, cz - 13.6)
    ]),
    14,
    0.26,
    6,
    false
  );
  ribbonParts.push(nonChinRibbon);
  group.add(new THREE.Mesh(mergeNormalized(ribbonParts), ctx.materials.crimsonLacquer));

  // 4 Slender Outer Tension Suspension Anchors touching ONLY the outer rim underside (ZERO columns piercing through Nón Lá surface!)
  const supportTimberParts: THREE.BufferGeometry[] = [];
  const supportGoldParts: THREE.BufferGeometry[] = [];
  const supportStoneParts: THREE.BufferGeometry[] = [];
  for (const [ox, oz] of [[-7.2, -5.8], [7.2, -5.8], [-7.2, 5.8], [7.2, 5.8]]) {
    const sx = cx + ox;
    const sz = cz - 14 + oz;
    const sy = ctx.getHeight(sx, sz);
    addCylPart(supportStoneParts, 0.42, 0.54, 0.55, 8, sx, sy + 0.28, sz);
    const cableCurve = new THREE.LineCurve3(
      new THREE.Vector3(sx, sy + 0.55, sz),
      new THREE.Vector3(cx + ox * 0.72, baseY + 11.4 + oz * Math.sin(0.42) * 0.42, cz - 14 + oz * 0.72)
    );
    supportGoldParts.push(new THREE.TubeGeometry(cableCurve, 2, 0.045, 5, false));
  }

  // Authentic 21m-Tall Tây Nguyên Nhà Rông Centerpiece at (cx, nrY, cz - 46) — sample max terrain height & extend stilts deep into slope!
  const nrX = cx;
  const nrZ = cz - 46;
  const nrY = Math.max(
    ctx.getHeight(nrX, nrZ),
    ctx.getHeight(nrX - 7.2, nrZ - 3.4),
    ctx.getHeight(nrX + 7.2, nrZ - 3.4),
    ctx.getHeight(nrX - 7.2, nrZ + 3.4),
    ctx.getHeight(nrX + 7.2, nrZ + 3.4)
  );
  const nrThatchParts: THREE.BufferGeometry[] = [];
  const nrWovenParts: THREE.BufferGeometry[] = [];
  const deckH = 2.5;
  const nrDeckY = nrY + deckH;
  // 15 Elevated timber stilt posts grounded deep below local terrain (-0.8m) so downhill stilts never float!
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      const pxS = nrX + ix * 3.6;
      const pzS = nrZ + iz * 3.4;
      const footY = ctx.getHeight(pxS, pzS) - 0.8;
      const postH = Math.max(deckH + 0.8, nrDeckY - footY);
      addCylPart(supportTimberParts, 0.18, 0.22, postH, 8, pxS, footY + postH * 0.5, pzS);
    }
  }
  addBoxPart(supportTimberParts, 16.4, 0.34, 8.8, nrX, nrDeckY, nrZ); // elevated floor deck
  addBoxPart(supportTimberParts, 16.0, 0.28, 2.4, nrX, nrDeckY, nrZ + 5.2); // front verandah landing
  // Twin notched-log ceremonial staircases leading up to the Nhà Rông verandah
  for (const stSide of [-2.4, 2.4]) {
    addCylPart(supportTimberParts, 0.22, 0.26, 3.9, 8, nrX + stSide, nrY + 1.35, nrZ + 7.6, 0.82, 0);
    for (let k = 0; k < 6; k++) {
      addBoxPart(supportTimberParts, 0.72, 0.14, 0.35, nrX + stSide, nrY + 0.35 + k * 0.38, nrZ + 8.8 - k * 0.46);
    }
  }
  // Woven bamboo perimeter walls + Smooth Continuous 18.5m Axe-Blade Roof (lower thatchFiber skirt + upper bambooWeave panels — ZERO stepped slices!)
  addBoxPart(nrWovenParts, 15.2, 2.35, 7.6, nrX, nrDeckY + 1.25, nrZ - 0.2);
  const roofH = 18.5;
  const roofBaseW = 18.6;
  const roofTopW = 14.2;
  const roofBaseD = 10.6;
  const roofBaseY = nrDeckY + 2.15;
  const buildSmoothAxeBladeBand = (vStart: number, vEnd: number): THREE.BufferGeometry => {
    const segU = 20;
    const segV = 10;
    const parts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(1, 1, segU, segV);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) * 2.0; // -1..1 along length X
        const vNorm = pos.getY(i) + 0.5; // 0..1 within band
        const v = vStart + vNorm * (vEnd - vStart); // 0 at eave .. 1 at ridge
        // Classic Ba Na / Kon Tum axe-blade taper: narrows smoothly near top while flaring up slightly at gables
        const halfW = (roofBaseW * 0.5) * (1.0 - 0.18 * Math.pow(v, 1.35));
        const halfZ = (roofBaseD * 0.5) * Math.pow(1.0 - v, 1.22) + 0.22;
        const gableSweep = Math.pow(Math.abs(u), 2.1) * 1.15 * v;
        const px = nrX + u * halfW;
        const py = roofBaseY + v * roofH + gableSweep;
        const pz = nrZ + side * halfZ;
        pos.setXYZ(i, px, py, pz);
      }
      geo.computeVertexNormals();
      parts.push(geo);
    }
    return applyWorldBoxUV(mergeNormalized(parts), 2.8);
  };
  // Lower 1/3 skirt in thick fibrous thatch + upper 2/3 steep blade in woven bamboo lattice
  nrThatchParts.push(buildSmoothAxeBladeBand(0.0, 0.36));
  nrWovenParts.push(buildSmoothAxeBladeBand(0.35, 1.0));

  // Solid woven bamboo triangular gable end-walls closing both ends of the smooth axe-blade roof
  const roofGableShape = new THREE.Shape();
  roofGableShape.moveTo(-roofBaseD * 0.5, 0);
  for (let k = 1; k <= 10; k++) {
    const v = k / 10;
    const halfZ = (roofBaseD * 0.5) * Math.pow(1.0 - v, 1.22) + 0.22;
    roofGableShape.lineTo(-halfZ, v * roofH + 1.15 * v);
  }
  for (let k = 10; k >= 0; k--) {
    const v = k / 10;
    const halfZ = (roofBaseD * 0.5) * Math.pow(1.0 - v, 1.22) + 0.22;
    roofGableShape.lineTo(halfZ, v * roofH + 1.15 * v);
  }
  roofGableShape.closePath();
  for (const endSide of [-1, 1]) {
    const endWall = new THREE.ShapeGeometry(roofGableShape, 10);
    endWall.rotateY(endSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    endWall.translate(nrX + endSide * (roofBaseW * 0.44), roofBaseY, nrZ);
    nrWovenParts.push(endWall);
    // Carved wooden buffalo-horn & sun crest finial atop gable peaks
    addCylPart(supportGoldParts, 0.08, 0.14, 2.2, 6, nrX + endSide * (roofTopW * 0.5 + 0.6), roofBaseY + roofH + 1.45, nrZ, 0, -endSide * 0.42);
  }
  addBoxPart(supportTimberParts, roofTopW + 2.4, 0.34, 0.48, nrX, roofBaseY + roofH + 0.55, nrZ); // timber ridge beam

  const nrThatchMat = ctx.materials.thatchFiber ?? ctx.materials.ochreSand ?? ctx.materials.darkWood;
  const nrWovenMat = ctx.materials.bambooWeave ?? ctx.materials.darkWood;

  // Bronze Gong Circle (10 hanging bossed bronze gongs on wooden frames) + Glowing Ceremonial Campfire
  const fireX = cx;
  const fireZ = cz + 14;
  const fireY = ctx.getHeight(fireX, fireZ);
  const gongBronzeParts: THREE.BufferGeometry[] = [];
  const fireFlameParts: THREE.BufferGeometry[] = [];
  for (let gIdx = 0; gIdx < 10; gIdx++) {
    const a = -Math.PI * 0.82 + (gIdx / 9) * Math.PI * 1.64;
    const gx = fireX + Math.cos(a) * 11.5;
    const gz = fireZ + Math.sin(a) * 11.5;
    const gy = ctx.getHeight(gx, gz);
    const faceY = -a - Math.PI * 0.5;
    // Timber gong suspension frame
    for (const s of [-0.95, 0.95]) {
      addCylPart(supportTimberParts, 0.06, 0.08, 2.4, 6, gx + Math.cos(faceY) * s, gy + 1.2, gz - Math.sin(faceY) * s);
    }
    addBoxPart(supportTimberParts, 2.2, 0.12, 0.12, gx, gy + 2.35, gz, faceY);
    // Hammered bronze gong disc + raised central sound boss (*núm cồng*)
    const gongR = 0.58 - (gIdx % 3) * 0.08;
    const disc = new THREE.CylinderGeometry(gongR, gongR, 0.08, 8);
    disc.rotateX(Math.PI * 0.5);
    disc.rotateY(faceY);
    disc.translate(gx, gy + 1.45, gz);
    const boss = new THREE.SphereGeometry(gongR * 0.34, 8, 6);
    boss.translate(gx + Math.sin(faceY) * 0.08, gy + 1.45, gz + Math.cos(faceY) * 0.08);
    gongBronzeParts.push(disc, boss);
  }
  // Campfire stone ring, crossed firewood logs & layered glowing flame cones
  for (let st = 0; st < 12; st++) {
    const a = (st / 12) * Math.PI * 2;
    const rock = createSculptedRockGeometry(9200 + st, 0.42, 0.28, 0.38, 1);
    rock.translate(fireX + Math.cos(a) * 2.1, fireY + 0.18, fireZ + Math.sin(a) * 2.1);
    supportStoneParts.push(rock);
  }
  for (let lg = 0; lg < 6; lg++) {
    const a = (lg / 6) * Math.PI * 2;
    addCylPart(supportTimberParts, 0.12, 0.15, 2.6, 6, fireX + Math.cos(a) * 0.45, fireY + 0.55, fireZ + Math.sin(a) * 0.45, 0.95, a);
  }
  for (const [ox, oz, rad, fh] of [[0, 0, 0.95, 2.9], [-0.45, 0.32, 0.62, 2.0], [0.48, -0.25, 0.68, 2.2], [0.15, 0.45, 0.55, 1.8]] as Array<[number, number, number, number]>) {
    const cone = new THREE.ConeGeometry(rad, fh, 8);
    cone.translate(fireX + ox, fireY + 0.35 + fh * 0.5, fireZ + oz);
    fireFlameParts.push(cone);
  }
  const campFlameMat = new THREE.MeshStandardMaterial({
    color: '#ff9632',
    emissive: new THREE.Color('#ff5a14'),
    emissiveIntensity: 2.2,
    roughness: 0.35
  });
  ctx.extraMaterials.push(campFlameMat);
  const campLight = new THREE.PointLight('#ff8432', 2.4, 34, 1.6);
  campLight.position.set(fireX, fireY + 2.8, fireZ);

  // 3 Concentric Brocade Rosette Discs with Gilded Rings & 8-Point Central Star Motifs (ref 09)
  const rosetteParts: THREE.BufferGeometry[] = [];
  for (const [ox, oz, rad] of [[-12, -26, 3.6], [0, -28, 4.4], [12, -26, 3.6]]) {
    const rx = cx + ox;
    const ry = baseY + 6.5;
    const rz = cz + oz;
    const disc = new THREE.CircleGeometry(rad, 12);
    disc.translate(rx, ry, rz);
    rosetteParts.push(disc);
    // Concentric gilded rosette rings & 8-point brocade star rays
    for (const frac of [0.96, 0.68, 0.36]) {
      const rRing = new THREE.TorusGeometry(rad * frac, 0.14, 5, 12);
      rRing.translate(rx, ry, rz + 0.08);
      supportGoldParts.push(rRing);
    }
    for (let st = 0; st < 8; st++) {
      const a = (st / 8) * Math.PI * 2;
      const ray = new THREE.ConeGeometry(rad * 0.12, rad * 0.62, 4);
      ray.rotateZ(a - Math.PI * 0.5);
      ray.translate(rx + Math.cos(a) * rad * 0.34, ry + Math.sin(a) * rad * 0.34, rz + 0.10);
      supportGoldParts.push(ray);
    }
  }
  const archBackdrop = new THREE.Mesh(new THREE.TorusGeometry(13.0, 0.9, 8, 32, Math.PI), ctx.materials.crimsonLacquer);
  archBackdrop.position.set(cx, baseY + 1.0, cz - 24);

  // Decorated Cột Nêu with crown bamboo fronds, sun-bird apex & hanging chimes
  const neuX = cx + 22;
  const neuZ = cz + 4;
  const neuY = ctx.getHeight(neuX, neuZ);
  const cotNeu = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 15.5, 7), ctx.materials.darkWood);
  cotNeu.position.set(neuX, neuY + 7.75, neuZ);
  // 8 Arching crown bamboo fronds + hanging chime pendants + golden sun-bird apex
  for (let fr = 0; fr < 8; fr++) {
    const a = (fr / 8) * Math.PI * 2;
    const frondCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(neuX, neuY + 14.2, neuZ),
      new THREE.Vector3(neuX + Math.cos(a) * 1.9, neuY + 15.2, neuZ + Math.sin(a) * 1.9),
      new THREE.Vector3(neuX + Math.cos(a) * 3.2, neuY + 13.6, neuZ + Math.sin(a) * 3.2)
    ]);
    supportGoldParts.push(new THREE.TubeGeometry(frondCurve, 8, 0.055, 5, false));
    // Hanging tubular bamboo/bronze chimes dangling from each frond tip
    const chimeX = neuX + Math.cos(a) * 2.85;
    const chimeZ = neuZ + Math.sin(a) * 2.85;
    addCylPart(gongBronzeParts, 0.05, 0.05, 1.35, 6, chimeX, neuY + 12.9, chimeZ);
    const chimeCone = new THREE.ConeGeometry(0.18, 0.42, 6);
    chimeCone.translate(chimeX, neuY + 12.15, chimeZ);
    supportGoldParts.push(chimeCone);
  }
  // Cross-arms & brocade spirit-ring halfway up Cột Nêu
  const neuRing = new THREE.TorusGeometry(1.15, 0.08, 5, 8);
  neuRing.rotateX(Math.PI * 0.5);
  neuRing.translate(neuX, neuY + 10.6, neuZ);
  supportGoldParts.push(neuRing);
  const sunBird = new THREE.ConeGeometry(0.42, 1.45, 6);
  sunBird.translate(neuX, neuY + 16.2, neuZ);
  supportGoldParts.push(sunBird);

  // 3. FIX HV05-3: 48 Multi-Colored 3D Tường Vân Auspicious Clouds preserving true bi-polar crimson-to-cobalt & golden border vertex colors!
  const tvMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.plaster?.normalMap ?? ctx.pbr.stone.normalMap,
    emissive: new THREE.Color('#28201e'),
    emissiveIntensity: 0.25,
    roughness: 0.38
  });
  ctx.extraMaterials.push(tvMat);
  const tvInst = new THREE.InstancedMesh(createTuongVanScrollGeometry(), tvMat, 48);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rad = 26 + (i % 5) * 16;
    setInstanceMatrix(tvInst, i, cx + Math.cos(a) * rad, baseY + 12 + (i % 6) * 3.8, cz + Math.sin(a) * rad, 0, -a, 0, 1.5, 1.2, 1.0);
  }
  tvInst.instanceMatrix.needsUpdate = true;

  // --- 200-Item Macro Visual QC & Expansion (117–130): Tây Nguyên Thổ Cẩm ---
  const tnExpWood: THREE.BufferGeometry[] = [];
  const tnExpThatch: THREE.BufferGeometry[] = [];
  const tnExpWoven: THREE.BufferGeometry[] = [];
  const tnExpStone: THREE.BufferGeometry[] = [];
  const tnExpUrn: THREE.BufferGeometry[] = [];
  const tnExpBroc: THREE.BufferGeometry[] = [];

  // 117 & 128: 2 Flanking Nhà Dài Ê Đê longhouses on stilts (extended 1.8m deeper into sloped highland terrain!)
  for (const side of [-1, 1]) {
    const lx = cx + side * 34.0;
    const lz = cz - 24.0;
    const ly = Math.max(ctx.getHeight(lx, lz), ctx.getHeight(lx - 6, lz), ctx.getHeight(lx + 6, lz));
    for (let pxOff = -6; pxOff <= 6; pxOff += 3) {
      for (const pzOff of [-2.4, 2.4]) {
        addCylPart(tnExpWood, 0.14, 0.16, 4.0, 6, lx + pxOff, ly + 0.2, lz + pzOff);
      }
    }
    addBoxPart(tnExpWood, 15.2, 0.26, 6.2, lx, ly + 2.2, lz);
    addBoxPart(tnExpWoven, 14.0, 2.2, 5.2, lx, ly + 3.4, lz);
    const lRoof = createGableRoofGeometry(16.4, 7.2, 3.2, 0.18, 'x');
    lRoof.translate(lx, ly + 4.5, lz);
    tnExpThatch.push(lRoof);
    addBoxPart(tnExpWood, 4.6, 0.45, 0.72, lx, ly + 2.55, lz + 3.6); // Kpan bench
  }
  // 118 & 122: 6 Carved wooden Tượng Nhà Mồ sculptures & buffalo-horn totems
  for (let t = 0; t < 6; t++) {
    const ta = -Math.PI * 0.75 + (t / 5) * Math.PI * 1.5;
    const tx = cx + Math.cos(ta) * 32.0;
    const tz = cz + 6.0 + Math.sin(ta) * 26.0;
    const ty = ctx.getHeight(tx, tz);
    addCylPart(tnExpWood, 0.22, 0.26, 2.2, 6, tx, ty + 1.1, tz);
    tnExpWood.push(new THREE.SphereGeometry(0.28, 6, 5).translate(tx, ty + 2.45, tz));
    addBoxPart(tnExpWood, 1.35, 0.14, 0.14, tx, ty + 2.78, tz);
  }
  // 119: 2 Khung Cửi Dệt Thổ Cẩm weaving looms & brocade drying racks
  for (const side of [-1, 1]) {
    const wx = cx + side * 20.0;
    const wz = cz + 22.0;
    const wy = ctx.getHeight(wx, wz);
    addCylPart(tnExpWood, 0.08, 0.09, 2.6, 5, wx - 1.2, wy + 1.3, wz);
    addCylPart(tnExpWood, 0.08, 0.09, 2.6, 5, wx + 1.2, wy + 1.3, wz);
    addBoxPart(tnExpWood, 2.8, 0.12, 0.12, wx, wy + 2.55, wz);
    addBoxPart(tnExpBroc, 2.2, 1.85, 0.08, wx, wy + 1.55, wz);
  }
  // 120 & 123: 12 Ché Rượu Cần rice-wine jars & stone gong festival dance floor
  addCylPart(tnExpStone, 10.5, 11.2, 0.16, 16, fireX, fireY + 0.08, fireZ);
  for (let j = 0; j < 12; j++) {
    const ja = (j / 12) * Math.PI * 2;
    const jx = fireX + Math.cos(ja) * 7.8;
    const jz = fireZ + Math.sin(ja) * 7.8;
    const jy = ctx.getHeight(jx, jz);
    addCylPart(tnExpUrn, 0.26, 0.20, 0.68, 8, jx, jy + 0.34, jz);
  }
  // 121 & 124 & 127: Máng Nước Giọt bamboo water-trough, basalt boulders & 2 Chòi Canh Rẫy watch-huts
  addBoxPart(tnExpStone, 3.2, 0.55, 2.4, cx - 28, baseY + 0.28, cz + 14);
  addCylPart(tnExpWoven, 0.12, 0.14, 4.2, 6, cx - 29.5, baseY + 1.45, cz + 14, 0, 0.28);
  for (const [hx, hz] of [[-44, 18], [44, 18]] as Array<[number, number]>) {
    const hy = ctx.getHeight(cx + hx, cz + hz);
    for (const [ox, oz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
      addCylPart(tnExpWood, 0.09, 0.11, 4.2, 5, cx + hx + ox, hy + 2.1, cz + hz + oz);
    }
    const hRoof = createGableRoofGeometry(3.4, 3.4, 1.6, 0.12, 'x');
    hRoof.translate(cx + hx, hy + 4.2, cz + hz);
    tnExpThatch.push(hRoof);
  }

  // --- Wave 2 Macro Visual QC & Expansion (317–330): Tây Nguyên Buffalo-Post, Coffee Terrace & Highland Craft ---
  // 317: Cột Đâm Trâu / Cây Nêu Lễ Hội (Ceremonial Buffalo-Post) in the gong plaza
  const bpX = fireX + 6.5;
  const bpZ = fireZ - 5.5;
  const bpY = ctx.getHeight(bpX, bpZ);
  addCylPart(tnExpWood, 0.14, 0.22, 6.8, 6, bpX, bpY + 3.4, bpZ);
  addBoxPart(tnExpWood, 2.4, 0.18, 0.18, bpX, bpY + 4.6, bpZ);
  addConePart(tnExpBroc, 0.85, 0.95, 5, bpX, bpY + 6.2, bpZ);
  addConePart(tnExpWoven, 0.55, 0.65, 5, bpX, bpY + 7.1, bpZ);
  // 318, 319, 330: Vườn Cà Phê Bậc Thang (3 stepped coffee terraces with deep retaining walls), sun-drying bean platform & grounded shade hut!
  const cfX = cx + 38;
  const cfZ = cz + 6;
  const cfY = ctx.getHeight(cfX, cfZ);
  for (let tier = 0; tier < 3; tier++) {
    const tx = cfX + tier * 3.8;
    const ty = cfY + tier * 0.75;
    addBoxPart(tnExpStone, 3.4, 2.72, 14.0, tx, ty - 0.64, cfZ);
    for (let s = -2; s <= 2; s++) {
      addConePart(tnExpWoven, 0.58, 0.95, 5, tx, ty + 1.15, cfZ + s * 2.6);
    }
  }
  addBoxPart(tnExpWood, 5.2, 0.22, 4.2, cfX - 5.5, cfY + 0.22, cfZ + 8.5);
  addBoxPart(tnExpUrn, 4.4, 0.10, 3.4, cfX - 5.5, cfY + 0.38, cfZ + 8.5);
  const shY = ctx.getHeight(cfX + 7.5, cfZ - 8.5);
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    addCylPart(tnExpWood, 0.06, 0.08, 2.8, 5, cfX + 7.5 + ox, shY + 1.0, cfZ - 8.5 + oz);
  }
  addConePart(tnExpThatch, 2.2, 1.25, 4, cfX + 7.5, shY + 2.95, cfZ - 8.5, Math.PI * 0.25);
  // 320, 321, 325, 327: Notched log stairs on Nhà Dài, 2 elevated rice granaries (Chòi Lúa), maize racks & basket/shield stands
  for (const side of [-1, 1]) {
    const lx = cx + side * 34.0;
    const lz = cz - 24.0;
    const ly = ctx.getHeight(lx, lz);
    addBoxPart(tnExpWood, 0.65, 2.8, 0.24, lx, ly + 1.15, lz + 4.4, 0, -0.58, 0);
    // 321: Elevated rice granary
    const gx = cx + side * 42.0;
    const gz = cz - 8.0;
    const gy = ctx.getHeight(gx, gz);
    addBoxPart(tnExpWoven, 3.4, 2.0, 2.8, gx, gy + 2.6, gz);
    addConePart(tnExpThatch, 2.9, 1.5, 4, gx, gy + 4.3, gz, Math.PI * 0.25);
    for (const [ox, oz] of [[-1.3, -1.0], [1.3, -1.0], [-1.3, 1.0], [1.3, 1.0]]) {
      addCylPart(tnExpWood, 0.08, 0.10, 1.6, 5, gx + ox, gy + 0.8, gz + oz);
    }
    // 325 & 327: Maize-drying rack & rattan basket/shield stand
    addBoxPart(tnExpWood, 2.4, 1.4, 0.12, lx - side * 8.5, ly + 0.7, lz + 2.5);
    addBoxPart(tnExpWoven, 1.8, 1.1, 0.25, lx - side * 8.5, ly + 1.1, lz - 2.5);
  }
  // 322, 323, 324, 326, 328, 329: T'rưng & lithophone racks, H'gơr giant drum, village entrance arch, water-spring basin, 4 boundary stones & 6 fire-circle log seats
  for (const side of [-1, 1]) {
    addBoxPart(tnExpWood, 1.8, 1.4, 0.35, fireX + side * 9.5, fireY + 0.7, fireZ - 4.2);
  }
  addCylPart(tnExpWood, 0.58, 0.58, 2.2, 6, fireX - 6.8, fireY + 0.85, fireZ + 4.5, 0, Math.PI * 0.5);
  const gateZ = cz + 34;
  const gateY = ctx.getHeight(cx, gateZ);
  addCylPart(tnExpWood, 0.18, 0.22, 5.2, 6, cx - 3.8, gateY + 2.6, gateZ);
  addCylPart(tnExpWood, 0.18, 0.22, 5.2, 6, cx + 3.8, gateY + 2.6, gateZ);
  addBoxPart(tnExpWood, 8.8, 0.35, 0.35, cx, gateY + 5.1, gateZ);
  addBoxPart(tnExpBroc, 5.4, 0.95, 0.10, cx, gateY + 4.45, gateZ);
  addBoxPart(tnExpStone, 2.2, 0.22, 1.6, cx - 26.5, baseY + 0.11, cz + 16.5);
  for (let i = 0; i < 6; i++) {
    const sa = (i / 6) * Math.PI * 2;
    addBoxPart(tnExpWood, 1.65, 0.38, 0.48, fireX + Math.cos(sa) * 5.2, fireY + 0.19, fireZ + Math.sin(sa) * 5.2, -sa + Math.PI * 0.5);
  }
  for (const [bx, bz] of [[-18, 30], [18, 30], [-28, -4], [28, -4]] as Array<[number, number]>) {
    addCylPart(tnExpStone, 0.26, 0.32, 1.25, 5, cx + bx, ctx.getHeight(cx + bx, cz + bz) + 0.62, cz + bz);
  }

  // --- Wave 3 Macro Visual QC & Expansion (630–658): Brocade Weaving Courtyard, Nhà Dài Gong Gallery & Totem Avenue ---
  const w3TnWood: THREE.BufferGeometry[] = [];
  const w3TnThatch: THREE.BufferGeometry[] = [];
  const w3TnWoven: THREE.BufferGeometry[] = [];
  const w3TnStone: THREE.BufferGeometry[] = [];
  const w3TnUrn: THREE.BufferGeometry[] = [];
  const w3TnBroc: THREE.BufferGeometry[] = [];
  const w3TnBronze: THREE.BufferGeometry[] = [];
  const w3TnFlame: THREE.BufferGeometry[] = [];
  // 630–633: Brocade weaving courtyard pergola, 4 indigo dye vats, spinning wheel/skein rack & 3 textile display frames
  const wcX = cx - 34;
  const wcZ = cz + 6;
  const wcY = Math.max(ctx.getHeight(wcX, wcZ), ctx.getHeight(wcX - 4.6, wcZ), ctx.getHeight(wcX + 4.6, wcZ));
  addW3Plinth(w3TnStone, 9.2, 6.4, wcY + 0.28, wcY, wcX, wcZ);
  for (const [ox, oz] of [[-3.8, -2.4], [3.8, -2.4], [-3.8, 2.4], [3.8, 2.4]]) {
    addW3GroundedCol(w3TnWood, 0.10, 0.12, wcY + 3.05, wcY + 0.28, 5, wcX + ox, wcZ + oz);
  }
  addW3HipRoof(w3TnThatch, null, 10.0, 7.2, wcY + 3.05, 1.45, wcX, wcZ);
  for (let d = 0; d < 4; d++) {
    addCylPart(w3TnUrn, 0.36, 0.30, 0.68, 6, wcX - 5.8, wcY + 0.34, wcZ - 2.2 + d * 1.45);
  }
  addBoxPart(w3TnWood, 1.8, 1.25, 0.55, wcX + 2.4, wcY + 0.9, wcZ - 1.2);
  addCylPart(w3TnWood, 0.48, 0.48, 0.10, 6, wcX + 2.4, wcY + 1.25, wcZ - 1.2, 0, Math.PI * 0.5);
  for (let f = 0; f < 3; f++) {
    const fx = wcX - 2.6 + f * 2.6;
    addW3GroundedPost(w3TnWood, 0.08, 0.08, wcY + 2.35, wcY + 0.28, fx - 0.85, wcZ + 4.4);
    addW3GroundedPost(w3TnWood, 0.08, 0.08, wcY + 2.35, wcY + 0.28, fx + 0.85, wcZ + 4.4);
    addBoxPart(w3TnBroc, 1.6, 1.45, 0.08, fx, wcY + 1.45, wcZ + 4.4);
  }
  // 634–637: Nhà Dài ceremonial hearth, 6-gong gallery rack, carved Kpan bench dais & 6 ancestral rượu cần jars (on deep stone terrace!)
  const ndX = cx + 34;
  const ndZ = cz - 14;
  const ndY = Math.max(ctx.getHeight(ndX, ndZ), ctx.getHeight(ndX - 4, ndZ), ctx.getHeight(ndX + 4, ndZ));
  addW3Plinth(w3TnStone, 14.2, 11.2, ndY + 0.08, ndY, ndX - 1.2, ndZ + 3.4);
  addBoxPart(w3TnStone, 1.8, 0.45, 1.6, ndX - 6.2, ndY + 0.22, ndZ);
  addConePart(w3TnFlame, 0.32, 0.58, 5, ndX - 6.2, ndY + 0.72, ndZ);
  addW3GroundedPost(w3TnWood, 0.12, 0.12, ndY + 2.45, ndY, ndX - 3.6, ndZ + 2.8);
  addW3GroundedPost(w3TnWood, 0.12, 0.12, ndY + 2.45, ndY, ndX + 3.6, ndZ + 2.8);
  addBoxPart(w3TnWood, 7.6, 0.16, 0.16, ndX, ndY + 2.42, ndZ + 2.8);
  for (let g = 0; g < 6; g++) {
    const gr = 0.28 + (5 - g) * 0.04;
    addCylPart(w3TnBronze, gr, gr, 0.14, 6, ndX - 2.5 + g * 1.0, ndY + 1.65, ndZ + 2.8, Math.PI * 0.5, 0);
  }
  addBoxPart(w3TnWood, 5.8, 0.42, 1.45, ndX, ndY + 0.21, ndZ + 5.2);
  addBoxPart(w3TnWood, 4.8, 0.38, 0.65, ndX, ndY + 0.62, ndZ + 5.2);
  for (let j = 0; j < 6; j++) {
    addCylPart(w3TnUrn, 0.22, 0.18, 0.65, 5, ndX - 2.5 + j * 1.0, ndY + 0.32, ndZ + 6.8);
  }
  // 638–641, 655, 658: 3 coffee parchment drying beds, pulping trough, shade pergola, rattan harvest baskets, pepper rack & basalt retaining walls
  for (let b = 0; b < 3; b++) {
    const bx = cfX - 11.5;
    const bz = cfZ + 2.0 + b * 3.4;
    const by = ctx.getHeight(bx, bz);
    addW3Plinth(w3TnStone, 4.4, 2.6, by + 0.12, by, bx, bz);
    addBoxPart(w3TnWood, 4.2, 0.65, 2.4, bx, by + 0.38, bz);
    addBoxPart(w3TnWoven, 3.8, 0.10, 2.1, bx, by + 0.76, bz);
  }
  const cfShedY = Math.max(cfY, ctx.getHeight(cfX + 12.0, cfZ + 10.0));
  addW3Plinth(w3TnStone, 5.2, 4.2, cfShedY + 0.18, cfShedY, cfX + 12.0, cfZ + 10.0);
  addBoxPart(w3TnWood, 2.4, 0.72, 0.95, cfX - 4.2, cfY + 0.36, cfZ + 13.0);
  addBoxPart(w3TnStone, 1.4, 0.55, 1.2, cfX - 1.8, cfY + 0.28, cfZ + 13.0);
  for (const [ox, oz] of [[-2.0, -1.6], [2.0, -1.6], [-2.0, 1.6], [2.0, 1.6]]) {
    addW3GroundedCol(w3TnWood, 0.07, 0.08, cfShedY + 2.52, cfShedY + 0.18, 5, cfX + 12.0 + ox, cfZ + 10.0 + oz);
  }
  addBoxPart(w3TnWoven, 4.6, 0.12, 3.6, cfX + 12.0, cfShedY + 2.55, cfZ + 10.0);
  for (let k = 0; k < 4; k++) addConePart(w3TnWoven, 0.34, 0.68, 5, cfX - 8.5 + k * 0.72, cfY + 0.34, cfZ + 11.2);
  addBoxPart(w3TnWoven, 2.8, 0.65, 1.4, cfX + 4.5, cfY + 0.32, cfZ + 13.5);
  addW3Plinth(w3TnStone, 1.2, 16.0, cfY + 2.4, cfY, cfX + 13.5, cfZ);
  // 642–645: Carved totem avenue (elephant posts, hornbill posts, fertility/drum statues & basalt curbs)
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const tx = cx + side * 6.2;
      const tz = cz + 18 + t * 5.2;
      const ty = ctx.getHeight(tx, tz);
      addW3GroundedCol(w3TnWood, 0.22, 0.28, ty + 3.4, ty, 5, tx, tz);
      addBoxPart(t === 1 ? w3TnBroc : w3TnWood, 1.25, 0.35, 0.35, tx, ty + 3.05, tz);
      addConePart(w3TnWood, 0.32, 0.65, 4, tx, ty + 3.72, tz);
    }
    addBoxPart(w3TnStone, 0.55, 0.32, 15.0, cx + side * 5.2, baseY + 0.16, cz + 23.0);
  }
  // 646–654, 656–657: Nhà Rông landing, bamboo water-tube rack, crossbow display, wind-organ stand, radial fire-ring, offering tray, 6 resin torches, basalt gate boulders, buffalo-horn gables, rice-pounding shed & welcome totem
  addBoxPart(w3TnWood, 6.4, 0.45, 3.2, cx, baseY + 0.22, cz - 8.5);
  addBoxPart(w3TnWood, 2.2, 1.4, 0.55, cx - 28.5, baseY + 0.7, cz + 16.5);
  addBoxPart(w3TnWood, 1.8, 1.1, 0.22, cx + 34, ctx.getHeight(cx + 34, cz - 24) + 1.4, cz - 20.5);
  addBoxPart(w3TnWood, 1.6, 0.78, 0.85, fireX + 9.5, fireY + 0.39, fireZ + 3.5);
  addCylPart(w3TnStone, 2.8, 3.1, 0.36, 6, fireX, fireY + 0.18, fireZ);
  addBoxPart(w3TnWoven, 1.4, 0.62, 1.1, bpX, bpY + 0.31, bpZ + 1.4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const tx = fireX + Math.cos(a) * 11.5;
    const tz = fireZ + Math.sin(a) * 11.5;
    const ty = ctx.getHeight(tx, tz);
    addW3GroundedCol(w3TnWood, 0.06, 0.08, ty + 2.45, ty, 5, tx, tz);
    addConePart(w3TnFlame, 0.18, 0.38, 5, tx, ty + 2.68, tz);
  }
  for (const side of [-1, 1]) {
    addConePart(w3TnStone, 1.15, 1.65, 5, cx + side * 5.6, gateY + 0.82, gateZ);
    const lx = cx + side * 34.0;
    const lz = cz - 24.0;
    const ly = ctx.getHeight(lx, lz);
    addBoxPart(w3TnWood, 1.6, 0.14, 0.14, lx, ly + 5.6, lz - 3.6, 0, 0, 0.45);
    addBoxPart(w3TnWood, 1.6, 0.14, 0.14, lx, ly + 5.6, lz - 3.6, 0, 0, -0.45);
  }
  const mpX = cx - 44;
  const mpZ = cz + 25;
  const mpY = Math.max(ctx.getHeight(mpX, mpZ), ctx.getHeight(mpX - 1.5, mpZ), ctx.getHeight(mpX + 1.5, mpZ));
  addW3Plinth(w3TnStone, 3.6, 3.0, mpY + 0.18, mpY, mpX, mpZ);
  for (const [ox, oz] of [[-1.3, -1.0], [1.3, -1.0], [-1.3, 1.0], [1.3, 1.0]]) {
    addW3GroundedCol(w3TnWood, 0.08, 0.09, mpY + 2.42, mpY + 0.18, 5, mpX + ox, mpZ + oz);
  }
  addW3HipRoof(w3TnThatch, null, 3.4, 2.8, mpY + 2.42, 0.95, mpX, mpZ);
  addBoxPart(w3TnWood, 1.8, 0.55, 0.55, mpX, mpY + 0.45, mpZ);
  addW3GroundedCol(w3TnWood, 0.14, 0.18, gateY + 3.2, gateY, 5, cx + 6.8, gateZ + 3.5);
  addBoxPart(w3TnBroc, 1.25, 0.42, 0.12, cx + 7.4, gateY + 2.65, gateZ + 3.5);

  addWave3Mesh(group, w3TnWood, ctx.materials.darkWood);
  addWave3Mesh(group, w3TnThatch, nrThatchMat);
  addWave3Mesh(group, w3TnWoven, nrWovenMat);
  addWave3Mesh(group, w3TnStone, ctx.materials.stone);
  addWave3Mesh(group, w3TnUrn, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w3TnBroc, brocMat);
  addWave3Mesh(group, w3TnBronze, ctx.materials.bronze);
  addWave3Mesh(group, w3TnFlame, campFlameMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1031–1059): Coffee Drying Terrace, Bahnar Rice-Granary, Elephant Platform & T'rưng Pavilion ---
  const w4TnWood: THREE.BufferGeometry[] = [];
  const w4TnThatch: THREE.BufferGeometry[] = [];
  const w4TnWoven: THREE.BufferGeometry[] = [];
  const w4TnStone: THREE.BufferGeometry[] = [];
  const w4TnUrn: THREE.BufferGeometry[] = [];
  const w4TnBroc: THREE.BufferGeometry[] = [];
  const w4TnBronze: THREE.BufferGeometry[] = [];
  const w4TnFlame: THREE.BufferGeometry[] = [];
  // 1031–1034: Coffee-bean drying terrace, stone gong-tuning bench, Bahnar stilt rice-granary (cx + 48, cz - 6) & elephant-mounting platform (cx - 50, cz - 8)
  const cfW4X = cx + 48;
  const cfW4Z = cz + 12;
  const cfW4Y = Math.max(ctx.getHeight(cfW4X, cfW4Z), ctx.getHeight(cfW4X + 3, cfW4Z));
  addW3Plinth(w4TnStone, 9.2, 6.2, cfW4Y + 0.35, cfW4Y, cfW4X, cfW4Z);
  for (let r = -2; r <= 2; r++) addBoxPart(w4TnWood, 7.6, 0.12, 0.55, cfW4X, cfW4Y + 0.42, cfW4Z + r * 1.05);
  addBoxPart(w4TnWood, 4.2, 0.52, 0.72, cx + 22, baseY + 0.26, cz + 30);
  addCylPart(w4TnBronze, 0.45, 0.45, 0.10, 6, cx + 22, baseY + 0.95, cz + 28.5, Math.PI * 0.5, 0);
  const grTnX = cx + 48;
  const grTnZ = cz - 8;
  const grTnY = Math.max(ctx.getHeight(grTnX, grTnZ), ctx.getHeight(grTnX + 2, grTnZ));
  for (const [ox, oz] of [[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]]) addW3GroundedCol(w4TnWood, 0.10, 0.12, grTnY + 1.65, grTnY - 0.5, 5, grTnX + ox, grTnZ + oz);
  addBoxPart(w4TnWoven, 3.8, 1.75, 3.0, grTnX, grTnY + 2.52, grTnZ);
  addW3HipRoof(w4TnThatch, null, 4.8, 4.0, grTnY + 3.4, 1.35, grTnX, grTnZ);
  addBoxPart(w4TnWood, 0.55, 2.2, 0.16, grTnX, grTnY + 0.95, grTnZ + 2.0, 0, -0.45, 0);
  const elX = cx - 50;
  const elZ = cz - 8;
  const elY = Math.max(ctx.getHeight(elX, elZ), ctx.getHeight(elX - 2, elZ));
  for (const [ox, oz] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) addW3GroundedCol(w4TnWood, 0.12, 0.14, elY + 2.2, elY, 5, elX + ox, elZ + oz);
  addBoxPart(w4TnWood, 3.6, 0.22, 2.8, elX, elY + 2.25, elZ);
  // 1035–1042: Crossbow archery range, T'rưng pavilion (cx - 18, cz + 38), buffalo-skull gate, cơm lam hearth, gùi basket stall, Đàn Đá lithophone, rượu cần shed & Nhà Mồ canopy
  for (const s of [-1, 1]) addCylPart(w4TnWoven, 0.68, 0.68, 0.18, 6, cx + s * 4.5, ctx.getHeight(cx, cz - 46) + 1.25, cz - 46, Math.PI * 0.5, 0);
  const trX = cx - 18;
  const trZ = cz + 38;
  const trY = Math.max(ctx.getHeight(trX, trZ), ctx.getHeight(trX - 2, trZ));
  addW3Plinth(w4TnStone, 5.2, 4.2, trY + 0.28, trY, trX, trZ);
  for (const [ox, oz] of [[-2.0, -1.5], [2.0, -1.5], [-2.0, 1.5], [2.0, 1.5]]) addW3GroundedCol(w4TnWood, 0.09, 0.11, trY + 2.75, trY + 0.28, 5, trX + ox, trZ + oz);
  addW3HipRoof(w4TnThatch, null, 6.0, 4.8, trY + 2.75, 1.15, trX, trZ);
  addBoxPart(w4TnWoven, 1.8, 1.15, 0.55, trX, trY + 0.85, trZ);
  for (const s of [-1, 1]) addW3GroundedCol(w4TnWood, 0.16, 0.20, gateY + 3.8, gateY, 5, cx + s * 4.2, gateZ + 8.0);
  addBoxPart(w4TnWood, 9.2, 0.26, 0.28, cx, gateY + 3.75, gateZ + 8.0);
  addCylPart(w4TnStone, 1.15, 1.25, 0.35, 6, cx + 18, baseY + 0.18, cz + 38);
  addConePart(w4TnFlame, 0.38, 0.58, 5, cx + 18, baseY + 0.58, cz + 38);
  addBoxPart(w4TnWood, 2.8, 1.35, 0.85, cx + 28, baseY + 0.68, cz + 34);
  addBoxPart(w4TnWood, 2.2, 0.85, 0.65, trX + 5.2, trY + 0.42, trZ);
  for (let d = 0; d < 5; d++) addBoxPart(w4TnStone, 0.28, 0.12, 0.65, trX + 4.4 + d * 0.38, trY + 0.92, trZ);
  const rcX = cx + 36;
  const rcZ = cz + 26;
  const rcY = ctx.getHeight(rcX, rcZ);
  for (const [ox, oz] of [[-1.6, -1.0], [1.6, -1.0], [-1.6, 1.0], [1.6, 1.0]]) addW3GroundedCol(w4TnWood, 0.08, 0.10, rcY + 2.15, rcY, 5, rcX + ox, rcZ + oz);
  addW3HipRoof(w4TnThatch, null, 4.0, 2.8, rcY + 2.15, 0.82, rcX, rcZ);
  for (let j = -1; j <= 1; j++) addCylPart(w4TnUrn, 0.24, 0.18, 0.62, 5, rcX + j * 0.9, rcY + 0.31, rcZ);
  const nmTnX = cx - 48;
  const nmTnZ = cz - 28;
  const nmTnY = ctx.getHeight(nmTnX, nmTnZ);
  for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) addW3GroundedCol(w4TnWood, 0.10, 0.12, nmTnY + 2.45, nmTnY, 5, nmTnX + ox, nmTnZ + oz);
  addW3HipRoof(w4TnThatch, null, 3.6, 3.6, nmTnY + 2.45, 1.25, nmTnX, nmTnZ);
  // 1043–1059: 6 pepper poles, indigo trough, coffee mortar, bamboo aqueduct, 6 torch standards, elder bench, 4 brocade masts, 8 campfire stones, đing năm stand, ox-cart, perimeter fence, coffee roaster, 4 bird-totems, yarn line, spring niche, directional totem & UNESCO stele
  for (let p = 0; p < 6; p++) addW3GroundedCol(w4TnWood, 0.08, 0.10, cfW4Y + 2.4, cfW4Y, 4, cfW4X - 3.5 + (p % 3) * 3.5, cfW4Z + 6.5 + Math.floor(p / 3) * 3.2);
  addBoxPart(w4TnWood, 2.4, 0.58, 0.85, wcX + 6.5, wcY + 0.29, wcZ);
  addCylPart(w4TnWood, 0.42, 0.36, 0.72, 6, cfW4X - 6.2, cfW4Y + 0.36, cfW4Z);
  addBoxPart(w4TnWoven, 8.4, 0.16, 0.24, cx - 36, baseY + 1.45, cz + 22);
  for (let t = 0; t < 6; t++) {
    const ta = (t / 6) * Math.PI * 2 + 0.25;
    const tx = cx + Math.cos(ta) * 44;
    const tz = cz + Math.sin(ta) * 36;
    addW3GroundedCol(w4TnWood, 0.07, 0.09, ctx.getHeight(tx, tz) + 2.6, ctx.getHeight(tx, tz), 4, tx, tz);
    addConePart(w4TnFlame, 0.20, 0.38, 4, tx, ctx.getHeight(tx, tz) + 2.8, tz);
  }
  addBoxPart(w4TnWood, 3.2, 0.48, 0.65, cx, baseY + 0.24, cz + 36);
  for (let m = 0; m < 4; m++) {
    const mx = cx + (m < 2 ? -14 + m * 6 : 8 + (m - 2) * 6);
    addW3GroundedCol(w4TnWood, 0.06, 0.08, gateY + 5.2, gateY, 5, mx, gateZ + 6.0);
    addBoxPart(w4TnBroc, 0.68, 1.85, 0.08, mx, gateY + 4.1, gateZ + 6.0);
  }
  for (let s = 0; s < 8; s++) {
    const sa = (s / 8) * Math.PI * 2;
    addBoxPart(w4TnStone, 0.58, 0.38, 0.48, cx + 18 + Math.cos(sa) * 2.6, baseY + 0.19, cz + 38 + Math.sin(sa) * 2.6);
  }
  addBoxPart(w4TnWood, 1.4, 0.95, 0.42, trX - 4.2, trY + 0.48, trZ);
  addBoxPart(w4TnWood, 2.2, 0.58, 1.25, grTnX + 5.2, grTnY + 0.62, grTnZ);
  addBoxPart(w4TnWoven, 0.24, 1.45, 16.0, cx + 56, baseY + 0.72, cz + 4);
  addCylPart(w4TnBronze, 0.55, 0.42, 0.45, 6, cfW4X + 6.2, cfW4Y + 0.45, cfW4Z);
  for (const [tx, tz] of [[-54, -36], [54, -36], [-54, 38], [54, 38]]) addW3GroundedCol(w4TnWood, 0.14, 0.18, ctx.getHeight(cx + tx, cz + tz) + 3.2, ctx.getHeight(cx + tx, cz + tz), 5, cx + tx, cz + tz);
  addBoxPart(w4TnBroc, 3.6, 0.95, 0.10, wcX, wcY + 1.45, wcZ + 5.5);
  addBoxPart(w4TnStone, 0.85, 0.95, 0.65, cx - 42, baseY + 0.48, cz + 22);
  addW3GroundedCol(w4TnWood, 0.12, 0.16, gateY + 2.8, gateY, 5, cx - 8.5, gateZ + 6.5);
  addBoxPart(w4TnStone, 1.55, 2.35, 0.38, cx, gateY + 1.18, gateZ + 12.0);

  addWave3Mesh(group, w4TnWood, ctx.materials.darkWood);
  addWave3Mesh(group, w4TnThatch, nrThatchMat);
  addWave3Mesh(group, w4TnWoven, nrWovenMat);
  addWave3Mesh(group, w4TnStone, ctx.materials.stone);
  addWave3Mesh(group, w4TnUrn, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w4TnBroc, brocMat);
  addWave3Mesh(group, w4TnBronze, ctx.materials.bronze);
  addWave3Mesh(group, w4TnFlame, campFlameMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1431–1459): Ede Brocade Porch, Backstrap Loom, Cây Nêu Trio & Gong Frame ---
  const w5TnWood: THREE.BufferGeometry[] = [];
  const w5TnThatch: THREE.BufferGeometry[] = [];
  const w5TnWoven: THREE.BufferGeometry[] = [];
  const w5TnStone: THREE.BufferGeometry[] = [];
  const w5TnUrn: THREE.BufferGeometry[] = [];
  const w5TnBroc: THREE.BufferGeometry[] = [];
  const w5TnBronze: THREE.BufferGeometry[] = [];
  const w5TnFlame: THREE.BufferGeometry[] = [];
  // 1431–1433: Ede Longhouse-style brocade exhibition porch (cx - 48, cz + 18), backstrap loom bench & dye-boiling hearth
  const edX = cx - 48;
  const edZ = cz + 18;
  const edY = Math.max(ctx.getHeight(edX, edZ), ctx.getHeight(edX - 2, edZ));
  for (const [ox, oz] of [[-2.2, -1.5], [2.2, -1.5], [-2.2, 1.5], [2.2, 1.5]]) addW3GroundedCol(w5TnWood, 0.11, 0.13, edY + 3.4, edY - 0.3, 5, edX + ox, edZ + oz);
  addBoxPart(w5TnWood, 5.2, 0.22, 3.6, edX, edY + 1.15, edZ);
  addW3HipRoof(w5TnThatch, null, 6.2, 4.6, edY + 3.4, 1.45, edX, edZ);
  addBoxPart(w5TnWood, 2.0, 0.65, 0.95, edX, edY + 1.58, edZ);
  addBoxPart(w5TnBroc, 1.65, 0.14, 0.72, edX, edY + 1.98, edZ);
  addCylPart(w5TnStone, 0.95, 1.05, 0.35, 6, wcX + 10.2, wcY + 0.18, wcZ);
  addCylPart(w5TnBronze, 0.45, 0.36, 0.48, 6, wcX + 10.2, wcY + 0.58, wcZ);
  // 1434–1442: 3 Cây Nêu festival poles, woodcarver yard, bamboo water-tube rack, 5-gong frame, coffee pulping trough, Ede twin-staircase, rattan bench, Bến Nước spring basin & rượu cần straw stand
  for (let cn = -1; cn <= 1; cn++) {
    const cnx = cx + cn * 14;
    const cny = ctx.getHeight(cnx, gateZ + 10.5);
    addW3GroundedCol(w5TnWood, 0.08, 0.11, cny + 6.4, cny, 5, cnx, gateZ + 10.5);
    addBoxPart(w5TnBroc, 0.75, 1.95, 0.08, cnx, cny + 5.1, gateZ + 10.5);
  }
  addBoxPart(w5TnWood, 2.8, 0.78, 1.15, nmTnX + 4.8, nmTnY + 0.39, nmTnZ);
  addBoxPart(w5TnWoven, 2.0, 1.25, 0.48, cx - 36, baseY + 0.62, cz + 26);
  for (const s of [-1, 1]) addW3GroundedCol(w5TnWood, 0.09, 0.11, trY + 2.45, trY, 5, trX + 9.5 + s * 1.8, trZ);
  addBoxPart(w5TnWood, 4.0, 0.16, 0.16, trX + 9.5, trY + 2.38, trZ);
  for (let g = -2; g <= 2; g++) addCylPart(w5TnBronze, 0.24, 0.24, 0.08, 6, trX + 9.5 + g * 0.68, trY + 1.65, trZ, Math.PI * 0.5, 0);
  addBoxPart(w5TnWood, 3.2, 0.65, 1.05, cfW4X, cfW4Y + 0.32, cfW4Z - 5.2);
  addBoxPart(w5TnWood, 1.15, 2.2, 0.24, edX, edY + 0.95, edZ + 2.6, 0, -0.45, 0);
  addBoxPart(w5TnWood, 2.0, 0.72, 0.85, cx + 28, baseY + 0.36, cz + 38);
  addBoxPart(w5TnStone, 2.2, 0.85, 1.25, cx - 44, baseY + 0.42, cz + 28);
  addBoxPart(w5TnWoven, 1.45, 1.15, 0.42, rcX - 4.2, rcY + 0.58, rcZ);
  // 1443–1451: Wind-organ frame, eastern watch-shelter (cx + 58, cz - 14), cinnamon drying table, buffalo-tethering totem, 6 southern fire-braziers, spear/crossbow rack, brocade stamp bench, cattle trough & cotton-gin stand
  addBoxPart(w5TnWoven, 1.65, 2.6, 0.28, cx + 10, ctx.getHeight(cx + 10, cz - 46) + 1.3, cz - 46);
  const wsTnX = cx + 58;
  const wsTnZ = cz - 14;
  const wsTnY = Math.max(ctx.getHeight(wsTnX, wsTnZ), ctx.getHeight(wsTnX + 2, wsTnZ));
  for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) addW3GroundedCol(w5TnWood, 0.10, 0.12, wsTnY + 3.2, wsTnY, 5, wsTnX + ox, wsTnZ + oz);
  addW3HipRoof(w5TnThatch, null, 3.8, 3.8, wsTnY + 3.2, 1.15, wsTnX, wsTnZ);
  addBoxPart(w5TnWoven, 2.6, 0.85, 1.15, cfW4X + 7.2, cfW4Y + 0.42, cfW4Z + 4.5);
  addW3GroundedCol(w5TnWood, 0.16, 0.22, baseY + 4.6, baseY, 5, cx + 14, cz + 44);
  for (let fb = 0; fb < 6; fb++) {
    const fx = cx - 20 + fb * 8;
    addCylPart(w5TnStone, 0.38, 0.32, 0.72, 6, fx, gateY + 0.36, gateZ + 14.5);
    addConePart(w5TnFlame, 0.22, 0.38, 4, fx, gateY + 0.92, gateZ + 14.5);
  }
  addBoxPart(w5TnWood, 2.0, 1.35, 0.45, cx - 10, ctx.getHeight(cx - 10, cz - 46) + 0.68, cz - 46);
  addBoxPart(w5TnWood, 1.85, 0.72, 0.82, edX + 5.2, edY + 0.36, edZ);
  addBoxPart(w5TnWood, 2.4, 0.62, 0.85, grTnX + 5.2, grTnY + 0.31, grTnZ + 3.8);
  addBoxPart(w5TnWood, 1.45, 1.05, 0.72, edX - 5.2, edY + 0.52, edZ);
  // 1452–1459: H'gơr festival drum cradle, basalt retaining curb, smoking-torch rack, 4 story-benches, brocade entry arch, basalt mile-cairn, gong medallion plinth & welcome totem stele
  addCylPart(w5TnWood, 0.52, 0.52, 1.45, 6, trX - 5.2, trY + 0.92, trZ + 4.2, 0, Math.PI * 0.5);
  addBoxPart(w5TnStone, 0.85, 0.65, 14.0, cx + 62, baseY + 0.32, cz + 8);
  addBoxPart(w5TnWood, 1.45, 1.15, 0.42, cx + 22, baseY + 0.58, cz + 42);
  for (let sb = 0; sb < 4; sb++) addBoxPart(w5TnWood, 2.8, 0.48, 0.62, cx + (sb < 2 ? -10 : 10), baseY + 0.24, cz + 30 + (sb % 2) * 5.0);
  for (const s of [-1, 1]) addW3GroundedCol(w5TnWood, 0.14, 0.18, baseY + 3.8, baseY, 5, cx + 58, cz + 22 + s * 2.4);
  addBoxPart(w5TnBroc, 0.24, 0.95, 5.4, cx + 58, baseY + 3.45, cz + 22);
  addConePart(w5TnStone, 0.85, 1.35, 5, cx - 18, gateY + 0.68, gateZ + 14.0);
  addBoxPart(w5TnStone, 1.35, 0.95, 1.35, cx + 18, gateY + 0.48, gateZ + 14.0);
  addCylPart(w5TnBronze, 0.55, 0.55, 0.12, 6, cx + 18, gateY + 1.05, gateZ + 14.0);
  addBoxPart(w5TnStone, 1.75, 2.75, 0.42, cx, gateY + 1.38, gateZ + 18.0);

  addWave3Mesh(group, w5TnWood, ctx.materials.darkWood);
  addWave3Mesh(group, w5TnThatch, nrThatchMat);
  addWave3Mesh(group, w5TnWoven, nrWovenMat);
  addWave3Mesh(group, w5TnStone, ctx.materials.stone);
  addWave3Mesh(group, w5TnUrn, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w5TnBroc, brocMat);
  addWave3Mesh(group, w5TnBronze, ctx.materials.bronze);
  addWave3Mesh(group, w5TnFlame, campFlameMat);

  // --- Wave 25 Real-Photo QC: Tây Nguyên Carved Wooden Gong-Stage & Woven Gùi Baskets ---
  const w25TnStone: THREE.BufferGeometry[] = [];
  const w25TnWood: THREE.BufferGeometry[] = [];
  const w25TnWoven: THREE.BufferGeometry[] = [];
  const w25TnBroc: THREE.BufferGeometry[] = [];
  const w25TnBronze: THREE.BufferGeometry[] = [];
  const w25GsX = fireX - 13.5;
  const w25GsZ = fireZ + 4.5;
  const w25GsY = Math.max(
    ctx.getHeight(w25GsX, w25GsZ),
    ctx.getHeight(w25GsX - 2.2, w25GsZ),
    ctx.getHeight(w25GsX + 2.2, w25GsZ)
  );
  // Grounded stone plinth, raised stilt wooden gong-stage deck & front notched-log step
  addW3Plinth(w25TnStone, 4.6, 3.0, w25GsY + 0.24, w25GsY, w25GsX, w25GsZ);
  addBoxPart(w25TnWood, 4.4, 0.24, 2.8, w25GsX, w25GsY + 0.56, w25GsZ);
  for (const [w25Ox, w25Oz] of [[-1.9, -1.1], [1.9, -1.1], [-1.9, 1.1], [1.9, 1.1]]) {
    addW3GroundedCol(w25TnWood, 0.10, 0.12, w25GsY + 0.56, w25GsY + 0.24, 4, w25GsX + w25Ox, w25GsZ + w25Oz);
  }
  addBoxPart(w25TnWood, 1.8, 0.24, 0.52, w25GsX, w25GsY + 0.36, w25GsZ + 1.62);
  // Carved twin wooden totem uprights, buffalo-horn crossbar, woven brocade runner & 3 graduated bossed bronze gongs
  for (const w25Side of [-1, 1]) {
    addW3GroundedCol(w25TnWood, 0.12, 0.16, w25GsY + 3.05, w25GsY + 0.56, 6, w25GsX + w25Side * 1.75, w25GsZ - 0.85);
    addConePart(w25TnWood, 0.15, 0.48, 4, w25GsX + w25Side * 2.15, w25GsY + 3.12, w25GsZ - 0.85, 0, 0, -w25Side * 0.65);
  }
  addBoxPart(w25TnWood, 4.2, 0.18, 0.18, w25GsX, w25GsY + 2.95, w25GsZ - 0.85);
  addBoxPart(w25TnBroc, 3.3, 0.42, 0.08, w25GsX, w25GsY + 2.66, w25GsZ - 0.92);
  for (let w25G = -1; w25G <= 1; w25G++) {
    const w25Gr = 0.42 - Math.abs(w25G) * 0.07;
    const w25Gx = w25GsX + w25G * 1.02;
    addCylPart(w25TnBronze, w25Gr, w25Gr, 0.09, 6, w25Gx, w25GsY + 1.92, w25GsZ - 0.82, Math.PI * 0.5, 0);
    addConePart(w25TnBronze, w25Gr * 0.34, 0.12, 4, w25Gx, w25GsY + 1.92, w25GsZ - 0.74, 0, Math.PI * 0.5, 0);
  }
  // 4 Authentic handwoven bamboo/rattan Gùi Tây Nguyên conical-tapered baskets with rim hoops
  const w25GuiCoords: Array<[number, number, number]> = [
    [w25GsX - 1.55, w25GsY + 0.68, w25GsZ + 0.72],
    [w25GsX + 1.55, w25GsY + 0.68, w25GsZ + 0.72],
    [w25GsX - 2.65, ctx.getHeight(w25GsX - 2.65, w25GsZ + 1.15), w25GsZ + 1.15],
    [w25GsX + 2.65, ctx.getHeight(w25GsX + 2.65, w25GsZ + 1.15), w25GsZ + 1.15]
  ];
  for (const [w25Bx, w25By, w25Bz] of w25GuiCoords) {
    addCylPart(w25TnWoven, 0.24, 0.14, 0.48, 6, w25Bx, w25By + 0.24, w25Bz);
    addCylPart(w25TnWood, 0.25, 0.25, 0.06, 6, w25Bx, w25By + 0.48, w25Bz);
  }
  addWave3Mesh(group, w25TnStone, ctx.materials.stone);
  addWave3Mesh(group, w25TnWood, ctx.materials.darkWood);
  addWave3Mesh(group, w25TnWoven, nrWovenMat);
  addWave3Mesh(group, w25TnBroc, brocMat);
  addWave3Mesh(group, w25TnBronze, ctx.materials.bronze);

  group.add(
    new THREE.Mesh(mergeNormalized(tnExpWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(tnExpThatch), nrThatchMat),
    new THREE.Mesh(mergeNormalized(tnExpWoven), nrWovenMat),
    new THREE.Mesh(mergeNormalized(tnExpStone), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(tnExpUrn), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized(tnExpBroc), brocMat),
    pilInst,
    baseInst,
    giantNon,
    truss,
    new THREE.Mesh(mergeNormalized(supportTimberParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(supportGoldParts), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(supportStoneParts), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(nrThatchParts), nrThatchMat),
    new THREE.Mesh(mergeNormalized(nrWovenParts), nrWovenMat),
    new THREE.Mesh(mergeNormalized(gongBronzeParts), ctx.materials.bronze),
    new THREE.Mesh(mergeNormalized(fireFlameParts), campFlameMat),
    campLight,
    new THREE.Mesh(mergeNormalized(rosetteParts), rosetteMat),
    archBackdrop,
    cotNeu,
    tvInst
  );
  tagMotifIds(group, [
    'HV-G01', 'HV-G02', 'HV-G03', 'HV-G05', 'HV-G07', 'HV-NEW-MT-12', 'HV-NEW-MT-13'
  ]);
  ctx.scene.add(group);
  return group;
}
