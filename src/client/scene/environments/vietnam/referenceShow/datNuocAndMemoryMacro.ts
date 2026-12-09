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



export function buildDatNuocHeroicCanyonMacro(
  ctx: VietnamBuilderContext,
  dongSonTex: { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }
): THREE.Group {
  // --- M10: DatNuocHeroicCanyonMacro (-560, -640) ---
  const cx = -560;
  const cz = -640;
  ctx.exclusionCircles.push({ x: cx, z: cz + 25, r: 128 });
  const cGroup = new THREE.Group();
  cGroup.name = 'DatNuocHeroicCanyonMacro';
  const floorY = ctx.getHeight(cx, cz + 40);

  // FIX HV06-2: Angular Ridged Multifractal Fractured Rock Canyon Wall with dark plum crevices (#1c141a) & rose-copper beveled facets (#d98d74) (ref 10!)
  const cliffGeo = new THREE.PlaneGeometry(132, 29, 52, 18);
  const cp = cliffGeo.attributes.position;
  const cliffCols = new Float32Array(cp.count * 3);
  const cCrevice = new THREE.Color('#1c141a');
  const cMidRock = new THREE.Color('#6a4542');
  const cCopperEdge = new THREE.Color('#d98d74');
  const cTmp = new THREE.Color();
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const ux = x / 132 + 0.5;
    const uy = y / 29 + 0.5;
    const curveZ = Math.pow(ux - 0.5, 2.0) * 48.0; // deep 180-degree horseshoe rock embrace
    const ridge1 = 1.0 - Math.abs(noise2D(ux * 16.0, uy * 7.5, 1010) * 2.0 - 1.0);
    const ridge2 = 1.0 - Math.abs(noise2D(ux * 34.0, uy * 15.0, 2020) * 2.0 - 1.0);
    const facetZ = Math.pow(ridge1, 1.6) * 2.8 + Math.pow(ridge2, 1.8) * 1.1;
    const heroWaves = Math.max(0, Math.sin(ux * Math.PI * 11.0)) * (uy > 0.15 && uy < 0.80 ? 1.1 : 0.2);
    cp.setXYZ(i, x, y + 14.5, curveZ + heroWaves + facetZ);
    const edgeFactor = clamp01(ridge1 * 0.65 + ridge2 * 0.35);
    if (edgeFactor < 0.45) {
      cTmp.copy(cCrevice).lerp(cMidRock, edgeFactor / 0.45);
    } else {
      cTmp.copy(cMidRock).lerp(cCopperEdge, (edgeFactor - 0.45) / 0.55);
    }
    cliffCols[i * 3] = cTmp.r;
    cliffCols[i * 3 + 1] = cTmp.g;
    cliffCols[i * 3 + 2] = cTmp.b;
  }
  cliffGeo.setAttribute('color', new THREE.BufferAttribute(cliffCols, 3));
  cliffGeo.computeVertexNormals();
  cliffGeo.translate(cx, floorY - 1.5, cz - 46);
  const reliefMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#ffffff',
        vertexColors: true,
        map: ctx.pbr.granite.map,
        normalMap: ctx.pbr.granite.normalMap,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughness: 0.90,
        metalness: 0.05,
        side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        map: ctx.pbr.granite.map,
        normalMap: ctx.pbr.granite.normalMap,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughness: 0.90,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
  if (!ctx.materialLib) ctx.extraMaterials.push(reliefMat);

  // Embedded Central Đông Sơn Drum Medallion + Twin 36m Sculpted Lạc Bird & Dragon Wings + Heroic Monument Statue + Granite Plaza
  const emblemParts: THREE.BufferGeometry[] = [];
  const goldAccentParts: THREE.BufferGeometry[] = [];
  const plazaStoneParts: THREE.BufferGeometry[] = [];

  // Stepped Monumental Granite Plaza & Ceremonial Staircase
  addBoxPart(plazaStoneParts, 68.0, 0.85, 28.0, cx, floorY + 0.25, cz - 18.0);
  for (let st = 0; st < 5; st++) {
    addBoxPart(plazaStoneParts, 26.0, 0.28, 1.4, cx, floorY - 0.1 + st * 0.18, cz - 3.5 - st * 1.1);
  }
  const drum = new THREE.CylinderGeometry(3.2, 3.4, 0.7, 24);
  drum.rotateX(Math.PI * 0.5);
  drum.translate(cx, floorY + 10.5, cz - 39.8);
  emblemParts.push(drum);

  // Twin sweeping 36m Curved Sculpted Lạc Bird & Dragon Wings projecting cleanly IN FRONT OF the curved cliff face (ZERO buried feathers or detached cone tips!)
  const cliffFrontZ = (dxLocal: number): number => {
    const uxLocal = dxLocal / 132 + 0.5;
    return cz - 46.0 + Math.pow(uxLocal - 0.5, 2.0) * 48.0 + 7.2;
  };
  for (const side of [-1, 1]) {
    const sparCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + side * 3.4, floorY + 10.6, cliffFrontZ(side * 3.4)),
      new THREE.Vector3(cx + side * 12.6, floorY + 13.8, cliffFrontZ(side * 12.6) + 0.4),
      new THREE.Vector3(cx + side * 22.0, floorY + 17.5, cliffFrontZ(side * 22.0) + 0.6)
    ]);
    goldAccentParts.push(new THREE.TubeGeometry(sparCurve, 10, 0.44, 6, false));
    for (let f = 0; f < 7; f++) {
      const dxAnchor = side * (4.8 + f * 2.45);
      const anchorX = cx + dxAnchor;
      const anchorY = floorY + 10.2 + f * 1.15;
      const anchorZ = cliffFrontZ(dxAnchor) + 0.2;
      const fLen = 10.6 - f * 0.95;
      const dxTip = dxAnchor + side * fLen;
      const tipZ = cliffFrontZ(dxTip) + 0.55;
      const midZ = cliffFrontZ(dxAnchor + side * fLen * 0.5) + 0.45;
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(anchorX, anchorY, anchorZ),
        new THREE.Vector3(anchorX + side * fLen * 0.50, anchorY + 1.15 - f * 0.08, midZ),
        new THREE.Vector3(cx + dxTip, anchorY + 0.45 - f * 0.14, tipZ)
      ]);
      const feather = new THREE.TubeGeometry(fCurve, 6, 0.42 - f * 0.028, 5, false);
      goldAccentParts.push(feather);
      const goldTip = new THREE.ConeGeometry(0.32, 1.85, 5);
      goldTip.rotateZ(-side * (1.28 - f * 0.06));
      goldTip.translate(cx + dxTip + side * 0.55, anchorY + 0.45 - f * 0.14, tipZ);
      goldAccentParts.push(goldTip);
    }
  }

  // FIX HV06-1: Keep central dx=0 axis 100% clear for the Đông Sơn Drum! Flank symmetrically with Âu Cơ (-11m) & Lạc Long Quân (+11m)!
  const reliefFigParts: THREE.BufferGeometry[] = [];
  const heroClusterSpecs: Array<{ dx: number; h: number; type: 'king' | 'general' | 'soldier' }> = [
    { dx: -44, h: 10.2, type: 'soldier' },
    { dx: -30, h: 11.4, type: 'general' },
    { dx: -11, h: 12.2, type: 'king' },
    { dx: 11, h: 12.2, type: 'king' },
    { dx: 24, h: 11.8, type: 'general' },
    { dx: 36, h: 11.0, type: 'soldier' },
    { dx: 46, h: 10.0, type: 'soldier' }
  ];
  for (let c = 0; c < heroClusterSpecs.length; c++) {
    const spec = heroClusterSpecs[c];
    const ux = spec.dx / 114 + 0.5;
    const wallZ = cz - 46 + Math.pow(ux - 0.5, 2.0) * 38.0 + 3.85;
    const fx = cx + spec.dx;
    const figBaseY = floorY + 1.6;
    const s = spec.h / 10.5;
    const faceYaw = -(ux - 0.5) * 1.15;

    // Stepped granite pedestal grounding every bronze relief cluster solidly to the plaza floor (ZERO floating statues!)
    addBoxPart(plazaStoneParts, 7.2, 2.25, 4.4, fx + (c % 2 === 0 ? 1.1 : -1.1), floorY + 1.02, wallZ + 1.15, faceYaw);
    addBoxPart(plazaStoneParts, 8.0, 0.55, 5.2, fx + (c % 2 === 0 ? 1.1 : -1.1), floorY + 0.25, wallZ + 1.15, faceYaw);

    // 2 Heroic sculpted figures per cluster (primary leader + flanking comrade) emerging in high 3D relief
    for (const sub of [0, 1]) {
      const subScale = sub === 0 ? s : s * 0.84;
      const sx = fx + (sub === 0 ? 0 : (c % 2 === 0 ? 2.6 : -2.6));
      const sz = wallZ + (sub === 0 ? 0.65 : 0.15);
      // Draped lower robe / heroic stride
      const lowerBody = new THREE.CylinderGeometry(1.15 * subScale, 1.55 * subScale, 4.4 * subScale, 8);
      lowerBody.scale(1.0, 1.0, 0.62);
      lowerBody.rotateY(faceYaw);
      lowerBody.translate(sx, figBaseY + 2.2 * subScale, sz);
      // Broad sculpted heroic chest & billowing cloak mantle
      const torso = new THREE.CylinderGeometry(1.52 * subScale, 1.12 * subScale, 3.1 * subScale, 8);
      torso.scale(1.0, 1.0, 0.58);
      torso.rotateY(faceYaw);
      torso.translate(sx, figBaseY + 5.75 * subScale, sz);
      const cloak = new THREE.ConeGeometry(2.15 * subScale, 5.8 * subScale, 6, 1, true);
      cloak.scale(1.0, 1.0, 0.35);
      cloak.rotateY(faceYaw);
      cloak.translate(sx, figBaseY + 4.4 * subScale, sz - 0.55);
      // Sculpted head
      const head = new THREE.SphereGeometry(0.86 * subScale, 8, 6);
      head.translate(sx, figBaseY + 8.15 * subScale, sz + 0.15);
      reliefFigParts.push(lowerBody, torso, cloak, head);

      // Era-specific headgear & heroic weapons/banners projecting boldly in relief
      if (spec.type === 'king') {
        // Lacquered Đông Sơn bird-feather crown (*mũ lông chim Lạc*)
        for (let ft = -2; ft <= 2; ft++) {
          const plume = new THREE.CylinderGeometry(0.03 * subScale, 0.18 * subScale, 1.85 * subScale, 5);
          plume.rotateZ(ft * 0.24);
          plume.translate(sx + ft * 0.36 * subScale, figBaseY + 9.45 * subScale, sz + 0.1);
          goldAccentParts.push(plume);
        }
        // Ceremonial bronze halberd / spear held high
        addCylPart(goldAccentParts, 0.09 * subScale, 0.11 * subScale, 9.6 * subScale, 6, sx + 1.55 * subScale, figBaseY + 5.8 * subScale, sz + 0.45, 0, -0.14);
      } else if (spec.type === 'general') {
        // War helmet crest + raised sword / pointing arm + round bronze shield
        const crest = new THREE.ConeGeometry(0.55 * subScale, 1.35 * subScale, 6);
        crest.translate(sx, figBaseY + 9.25 * subScale, sz + 0.15);
        reliefFigParts.push(crest);
        addCylPart(reliefFigParts, 0.28 * subScale, 0.34 * subScale, 2.8 * subScale, 6, sx - 1.35 * subScale, figBaseY + 7.45 * subScale, sz + 0.55, 0.35, 0.65);
        const shield = new THREE.CylinderGeometry(1.15 * subScale, 1.15 * subScale, 0.28 * subScale, 8);
        shield.rotateX(Math.PI * 0.5);
        shield.rotateY(faceYaw);
        shield.translate(sx + 1.35 * subScale, figBaseY + 5.2 * subScale, sz + 0.72);
        goldAccentParts.push(shield);
      } else {
        // Iconic 20th-century soldier pith helmet (*mũ cối*) + raised rifle / victory banner
        const helmet = new THREE.SphereGeometry(0.95 * subScale, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55);
        helmet.scale(1.12, 0.82, 1.16);
        helmet.translate(sx, figBaseY + 8.38 * subScale, sz + 0.18);
        reliefFigParts.push(helmet);
        addCylPart(goldAccentParts, 0.08 * subScale, 0.10 * subScale, 4.6 * subScale, 5, sx + 1.25 * subScale, figBaseY + 8.6 * subScale, sz + 0.48, 0.15, -0.32);
      }
    }
  }

  // FIX HV06-3: Elevate monumental "ĐẤT NƯỚC" lettering onto the central cliff crown (y = floorY + 19.2m) directly beneath the suspended Nón Lá crown, clearing the central plaza!
  const datNuocPlaque = createSignagePlaqueMesh(
    { text: 'ĐẤT NƯỚC', subText: 'THIÊN HÙNG CA NGÀN NĂM VĂN HIẾN', width: 17.5, height: 3.4, depth: 0.34, style: 'royal' },
    ctx
  );
  datNuocPlaque.position.set(cx, floorY + 19.2, cz - 41.2);
  cGroup.add(datNuocPlaque);

  // FIX HV06-5: Sculpted Two-Legged Heroic Leader Monument Statue pulled cleanly forward of horseshoe cliff face (cz - 31.0)!
  const statX = cx + 44;
  const statZ = cz - 31;
  addBoxPart(plazaStoneParts, 6.2, 1.2, 6.2, statX, floorY + 0.6, statZ);
  addBoxPart(plazaStoneParts, 4.8, 2.4, 4.8, statX, floorY + 2.4, statZ);
  const statBaseY = floorY + 3.6;
  // Two standing striding legs + tailored military coat torso + broad shoulders + sculpted head + high raised waving right arm
  addCylPart(reliefFigParts, 0.36, 0.42, 3.2, 8, statX - 0.48, statBaseY + 1.6, statZ + 0.14, 0.08, 0);
  addCylPart(reliefFigParts, 0.36, 0.42, 3.2, 8, statX + 0.48, statBaseY + 1.6, statZ - 0.14, -0.06, 0);
  // Coat flaps draping cleanly around hips without merging into a single solid skirt cylinder
  addBoxPart(reliefFigParts, 1.65, 1.65, 0.92, statX, statBaseY + 3.35, statZ - 0.10);
  const sChest = new THREE.CylinderGeometry(1.06, 0.84, 2.45, 10);
  sChest.scale(1.14, 1.0, 0.68);
  sChest.translate(statX, statBaseY + 5.15, statZ);
  const sShoulders = new THREE.SphereGeometry(1.14, 10, 7);
  sShoulders.scale(1.18, 0.50, 0.66);
  sShoulders.translate(statX, statBaseY + 6.18, statZ);
  const sHead = new THREE.SphereGeometry(0.62, 10, 8);
  sHead.translate(statX, statBaseY + 7.12, statZ);
  reliefFigParts.push(sChest, sShoulders, sHead);
  // High raised right waving arm & lowered left guiding arm
  addCylPart(reliefFigParts, 0.22, 0.29, 3.25, 7, statX - 1.38, statBaseY + 7.15, statZ + 0.35, 0.28, 0.56);
  addCylPart(reliefFigParts, 0.20, 0.27, 2.45, 7, statX + 1.18, statBaseY + 4.95, statZ + 0.12, 0.08, -0.22);

  const drumMat = new THREE.MeshStandardMaterial({
    map: dongSonTex.map,
    normalMap: dongSonTex.normalMap,
    emissive: new THREE.Color('#ff8a3a'),
    emissiveIntensity: 0.4,
    roughness: 0.4,
    metalness: 0.75
  });
  ctx.extraMaterials.push(drumMat);

  // Suspended 9.6m Bronze Nón Lá Lattice Crown with 4 Tension Suspension Cables anchored into Canyon Cliff Crest + 6 Incense Braziers
  const nonCrown = new THREE.Mesh(createNonLaLatticeGeometry(4.8, 2.4, 16, 6), ctx.materials.gold);
  nonCrown.position.set(cx, floorY + 23.0, cz - 40);
  for (const [ax, az, tx, tz] of [
    [-4.2, -39.5, -18.0, -43.5],
    [4.2, -39.5, 18.0, -43.5],
    [-2.8, -42.5, -10.5, -45.5],
    [2.8, -42.5, 10.5, -45.5]
  ]) {
    goldAccentParts.push(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(cx + ax, floorY + 23.4, cz + az),
          new THREE.Vector3(cx + tx, floorY + 24.4, cz + tz)
        ),
        2,
        0.075,
        5,
        false
      )
    );
  }
  const brazierParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 6; b++) {
    const bx = cx - 38 + b * 15.2;
    const bz = cz + 12;
    addCylPart(brazierParts, 0.75, 0.55, 1.1, 10, bx, floorY + 0.55, bz);
    const e = new THREE.SphereGeometry(0.45, 8, 6);
    e.translate(bx, floorY + 1.15, bz);
    emberParts.push(e);
  }
  const emberMat = ctx.materials.lanternCore ?? ctx.materials.gold;
  // --- 200-Item Macro Visual QC & Expansion (131–144): Đại Tượng Đài Đất Nước ---
  const dnExpStone: THREE.BufferGeometry[] = [];
  const dnExpBronze: THREE.BufferGeometry[] = [];
  const dnExpEmber: THREE.BufferGeometry[] = [];
  const dnFlagParts: THREE.BufferGeometry[] = [];
  const dnBarkParts: THREE.BufferGeometry[] = [];
  const dnCanopyParts: THREE.BufferGeometry[] = [];

  // 131 & 137 & 144: 8 Heroic Trụ Chiến Công victory pillars with bronze relief plaques + entrance gateposts
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const rank = i % 4;
    const px = cx + side * 24.0;
    const pz = cz - 2.0 + rank * 11.5;
    const py = ctx.getHeight(px, pz);
    addBoxPart(dnExpStone, 1.85, 0.85, 1.85, px, py + 0.42, pz);
    addBoxPart(dnExpStone, 1.25, 6.2, 1.25, px, py + 3.9, pz);
    addBoxPart(dnExpBronze, 1.32, 2.2, 0.16, px, py + 3.8, pz + 0.62);
    dnExpEmber.push(new THREE.ConeGeometry(0.32, 0.85, 6).translate(px, py + 7.45, pz));
  }
  for (const side of [-1, 1]) {
    addBoxPart(dnExpStone, 2.6, 5.2, 2.6, cx + side * 14.0, floorY + 2.6, cz + 38.0);
    addBoxPart(dnExpBronze, 2.8, 0.45, 2.8, cx + side * 14.0, floorY + 5.35, cz + 38.0);
  }
  // 132 & 138 & 141: Central Đài Lửa Thiêng eternal flame altar with multi-tongued sculpted flame cluster (replaces single stiff white cone!), wreath pedestals & dragon/cloud curbs
  addBoxPart(dnExpStone, 4.4, 0.85, 4.4, cx, floorY + 0.42, cz + 4.5);
  addCylPart(dnExpBronze, 1.25, 0.88, 1.35, 10, cx, floorY + 1.52, cz + 4.5);
  addCylPart(dnExpBronze, 1.38, 1.18, 0.24, 10, cx, floorY + 2.18, cz + 4.5);
  // Sculpted 6-tongue ceremonial eternal flame cluster (central rising tongue + 5 licking outer flames)
  dnExpEmber.push(new THREE.ConeGeometry(0.46, 1.95, 6).translate(cx, floorY + 3.12, cz + 4.5));
  for (let fl = 0; fl < 5; fl++) {
    const fa = (fl / 5) * Math.PI * 2 + 0.3;
    const fh = 1.15 + (fl % 2) * 0.42;
    const tongue = new THREE.ConeGeometry(0.24 + (fl % 2) * 0.06, fh, 5);
    tongue.rotateZ(Math.cos(fa) * 0.24);
    tongue.rotateX(Math.sin(fa) * 0.24);
    tongue.translate(cx + Math.cos(fa) * 0.38, floorY + 2.38 + fh * 0.42, cz + 4.5 + Math.sin(fa) * 0.38);
    dnExpEmber.push(tongue);
  }
  for (const wx of [-8.5, -4.5, 4.5, 8.5]) {
    addBoxPart(dnExpStone, 1.2, 0.65, 1.2, cx + wx, floorY + 0.32, cz + 1.5);
  }
  // 133 & 135 & 139: Stepped stone Khán Đài amphitheater tiers & balustrades flanking granite plaza
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      addBoxPart(dnExpStone, 4.2, 0.65 + tier * 0.65, 26.0, cx + side * (36.5 + tier * 3.6), floorY + (0.65 + tier * 0.65) * 0.5, cz - 18.0);
    }
    addBoxPart(dnExpStone, 0.55, 0.88, 26.0, cx + side * 33.5, floorY + 1.12, cz - 18.0);
    addBoxPart(dnExpBronze, 0.64, 0.14, 26.1, cx + side * 33.5, floorY + 1.62, cz - 18.0);
  }
  // 134: 2 Bronze Cờ Tổ Quốc / Chim Lạc standards flanking Heroic Leader statue
  for (const sx of [statX - 3.6, statX + 3.6]) {
    addCylPart(dnExpBronze, 0.08, 0.11, 8.5, 6, sx, floorY + 4.25, statZ - 1.5);
    addBoxPart(dnExpBronze, 1.8, 1.1, 0.08, sx + 0.9, floorY + 7.8, statZ - 1.5);
  }
  // 136 & 142: Botanical Trường Sơn highland pines & canyon-rim mountain forest (replaces rock-sphere & tan-cone trees!)
  const dnPinePalette = ['#5f9e54', '#72b063', '#4e8a45', '#82be6f'];
  const addTruongSonPine = (px: number, pz: number, baseY: number, height: number, spread: number, seed: number) => {
    addCylPart(dnBarkParts, 0.14 * (height / 8), 0.28 * (height / 8), height + 1.2, 5, px, baseY + (height - 1.2) * 0.5, pz);
    const tiers = height >= 8.5 ? 3 : 2;
    for (let ti = 0; ti < tiers; ti++) {
      const frac = ti / Math.max(1, tiers - 1);
      const tierY = baseY + height * (0.42 + frac * 0.48);
      const tierW = spread * (1.28 - frac * 0.34);
      const tierH = tierW * 0.78;
      const colHex = dnPinePalette[(Math.abs(Math.round(seed)) + ti) % dnPinePalette.length];
      for (let a = 0; a < 3; a++) {
        const ang = (seed * 0.73 + ti * 0.55 + (a * Math.PI) / 3) % Math.PI;
        const card = new THREE.PlaneGeometry(tierW, tierH);
        card.rotateX(a === 0 ? 0.18 : a === 1 ? -0.15 : 0.08);
        card.rotateY(ang);
        card.translate(px, tierY, pz);
        dnCanopyParts.push(paintGeometryVertexColor(card, colHex));
      }
    }
  };
  // Organic clustered Trường Sơn mountain forest crowning both shoulders and behind the horseshoe canyon crest
  const rimPineOffsets: Array<[number, number, number, number]> = [
    [-65, -35, 16.5, 10.5], [-59, -39, 13.0, 8.8], [-53, -43, 17.5, 11.2], [-48, -45, 11.5, 8.4],
    [-40, -47, 15.2, 10.2], [-34, -49, 12.2, 8.6], [-27, -50, 14.5, 9.6],  [-19, -51, 10.8, 7.8],
    [-13, -53, 12.5, 8.4],  [-7, -55, 14.2, 9.2],  [0, -56, 15.0, 9.6],    [7, -55, 13.8, 9.0],
    [13, -53, 12.2, 8.4],   [18, -51, 11.4, 8.2],  [26, -50, 15.0, 9.8],   [33, -49, 12.0, 8.6],
    [47, -45, 12.4, 8.6],   [54, -42, 17.2, 11.0], [60, -38, 13.8, 9.2],   [66, -34, 16.2, 10.6],
  ];
  for (let i = 0; i < rimPineOffsets.length; i++) {
    const [dx, dz, h, sp] = rimPineOffsets[i];
    const px = cx + dx;
    const pz = cz + dz;
    // Deeply embedded along the cliff rim crest so lush emerald foliage silhouettes organically against the sky
    const crestY = floorY + 21.8 + (Math.abs(dx) / 66) * 2.4;
    addTruongSonPine(px, pz, crestY, h * 0.82, sp, 9100 + i * 7);
  }
  for (let p = 0; p < 16; p++) {
    const side = p < 8 ? -1 : 1;
    const rank = p % 8;
    const px = cx + side * (44 + (rank % 3) * 6.5);
    const pz = cz - 34 + rank * 9.2;
    const py = ctx.getHeight(px, pz);
    addTruongSonPine(px, pz, py, 9.2 + (rank % 3) * 2.2, 6.4 + (rank % 2) * 1.4, 9200 + p);
  }

  // --- Wave 2 Macro Visual QC & Expansion (331–344): Đất Nước Hero Relief Walls & Flame Colonnade ---
  // 331, 338, 344: 2 Sweeping Hero Relief Walls (Tường Phù Điêu Anh Hùng), 8 uplights & angular granite cliff anchors
  for (const side of [-1, 1]) {
    const wx = cx + side * 26.0;
    const wz = cz - 28.0;
    addBoxPart(dnExpStone, 16.0, 5.2, 1.6, wx, floorY + 2.6, wz, side * 0.28);
    addBoxPart(dnExpBronze, 13.5, 3.4, 0.22, wx, floorY + 2.75, wz + 0.85, side * 0.28);
    addBoxPart(dnExpStone, 4.6, 2.8, 3.6, wx + side * 9.2, floorY + 1.4, wz - 1.5, side * 0.4);
    for (let u = 0; u < 4; u++) {
      const ux = wx - 5.2 + u * 3.4;
      addBoxPart(dnExpBronze, 0.45, 0.35, 0.45, ux, floorY + 0.18, wz + 2.8);
      addConePart(dnExpEmber, 0.18, 0.28, 5, ux, floorY + 0.48, wz + 2.8);
    }
  }
  // 332: 8 Monumental Flame Colonnade piers (Hàng Cột Lửa Thiêng) lining grand approach
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const rank = i % 4;
    const px = cx + side * 15.5;
    const pz = cz + 6.0 + rank * 8.2;
    addBoxPart(dnExpStone, 1.45, 4.6, 1.45, px, floorY + 2.3, pz);
    addCylPart(dnExpBronze, 0.62, 0.45, 0.72, 6, px, floorY + 4.95, pz);
    addConePart(dnExpEmber, 0.44, 1.15, 5, px, floorY + 5.85, pz);
  }
  // 333 & 334: Đài Chuông Hòa Bình (east peace bell pavilion) & Đài Trống Đồng Tổ Quốc (west drum plinth)
  const bellX = cx + 30.0;
  const bellZ = cz + 14.0;
  addBoxPart(dnExpStone, 5.2, 0.65, 5.2, bellX, floorY + 0.32, bellZ);
  for (const [ox, oz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) {
    addBoxPart(dnExpStone, 0.38, 4.2, 0.38, bellX + ox, floorY + 2.75, bellZ + oz);
  }
  addConePart(dnExpBronze, 3.8, 1.5, 4, bellX, floorY + 5.55, bellZ, Math.PI * 0.25);
  addCylPart(dnExpBronze, 0.65, 0.92, 1.65, 6, bellX, floorY + 2.85, bellZ);
  const drX = cx - 30.0;
  addBoxPart(dnExpStone, 5.2, 0.85, 5.2, drX, floorY + 0.42, bellZ);
  addCylPart(dnExpBronze, 1.45, 1.25, 1.35, 6, drX, floorY + 1.55, bellZ, 0.25, 0);
  // 335–337 & 339–343: Twin flanking crimson national flagpoles (leaving central Đông Sơn Drum & "ĐẤT NƯỚC" plaque unobstructed!), 2 inscription monoliths, ceremony aprons, 2 incense vessels, 4 flowerbeds, 6 bollards, overlook & twin-beam portal
  for (const fSide of [-1, 1]) {
    addCylPart(dnExpBronze, 0.13, 0.20, 15.0, 6, cx + fSide * 22.0, floorY + 7.5, cz - 32.0);
    addBoxPart(dnFlagParts, 3.2, 2.0, 0.10, cx + fSide * 22.0 + fSide * 1.65, floorY + 13.8, cz - 32.0);
  }
  for (const side of [-1, 1]) {
    addBoxPart(dnExpStone, 2.4, 3.6, 0.55, cx + side * 6.8, floorY + 1.8, cz + 4.5, side * 0.25);
    addBoxPart(dnExpBronze, 1.9, 2.6, 0.62, cx + side * 6.8, floorY + 1.85, cz + 4.5, side * 0.25);
    addCylPart(dnExpBronze, 0.58, 0.42, 0.95, 6, cx + side * 22.0, floorY + 0.48, cz - 18.0);
    for (const fz of [cz + 14.0, cz + 26.0]) {
      addBoxPart(dnExpStone, 2.2, 0.48, 8.2, cx + side * 10.2, floorY + 0.24, fz);
      addBoxPart(dnExpBronze, 2.32, 0.10, 8.32, cx + side * 10.2, floorY + 0.52, fz);
    }
  }
  addBoxPart(dnExpStone, 22.0, 0.26, 6.2, cx, floorY + 0.13, cz - 4.5);
  for (let b = 0; b < 6; b++) {
    addCylPart(dnExpStone, 0.22, 0.26, 0.95, 5, cx - 10.0 + b * 4.0, floorY + 0.48, cz + 42.0);
  }
  addBoxPart(dnExpStone, 14.0, 0.42, 4.8, cx, floorY + 0.21, cz + 46.5);
  addBoxPart(dnExpStone, 28.0, 0.95, 1.8, cx, floorY + 5.75, cz + 38.0);

  // Attach primary Heroic Canyon Monument, Đông Sơn Drum, Lạc Bird Wings, 14 Sculpted Figures, Nón Lá Crown, Braziers & Wave 1-2 Plaza to cGroup!
  const dnBronzeMat = ctx.materials.bronzePatina ?? ctx.materials.bronze;
  const dnLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.74,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.74,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
  if (!ctx.materialLib) ctx.extraMaterials.push(dnLeafMat);

  const cliffMesh = new THREE.Mesh(cliffGeo, reliefMat);
  cliffMesh.castShadow = false;
  cliffMesh.receiveShadow = true;
  cGroup.add(cliffMesh, nonCrown);
  addWave3Mesh(cGroup, emblemParts, drumMat);
  addWave3Mesh(cGroup, goldAccentParts, ctx.materials.gold);
  addWave3Mesh(cGroup, reliefFigParts, dnBronzeMat);
  addWave3Mesh(cGroup, [...plazaStoneParts, ...dnExpStone], ctx.materials.stone);
  addWave3Mesh(cGroup, [...brazierParts, ...dnExpBronze], dnBronzeMat);
  addWave3Mesh(cGroup, [...emberParts, ...dnExpEmber], emberMat);
  addWave3Mesh(cGroup, dnFlagParts, ctx.materials.crimsonLacquer);

  // --- Wave 3 Macro Visual QC & Expansion (659–686): Victory Colonnade, Bronze Relief Alcoves & Pine Terraces ---
  const w3DnStone: THREE.BufferGeometry[] = [];
  const w3DnBronze: THREE.BufferGeometry[] = [];
  const w3DnEmber: THREE.BufferGeometry[] = [];
  // 659–663: Eastern & western Victory Colonnade wings, recessed bronze relief alcoves & floor uplight grates (shifted cleanly outside Trụ Chiến Công pillars at ±24 and Khán Đài at ±36.5!)
  for (const side of [-1, 1]) {
    const colX = cx + side * 21.2;
    for (let p = 0; p < 4; p++) {
      const pz = cz - 2.0 + p * 8.2;
      addW3GroundedPost(w3DnStone, 1.35, 1.35, floorY + 6.4, floorY, colX, pz);
      addBoxPart(w3DnBronze, 1.52, 0.22, 1.52, colX, floorY + 6.1, pz);
    }
    addBoxPart(w3DnStone, 1.65, 0.95, 27.0, colX, floorY + 6.85, cz + 10.3);
    addBoxPart(w3DnBronze, 1.78, 0.18, 27.2, colX, floorY + 7.38, cz + 10.3);
    // 661 & 662: Recessed bronze relief alcoves
    const alX = cx + side * 30.5;
    const alZ = cz - 14.0;
    addW3Plinth(w3DnStone, 2.2, 9.6, floorY + 4.8, floorY, alX, alZ);
    addBoxPart(w3DnBronze, 0.28, 3.2, 7.6, alX - side * 1.15, floorY + 2.6, alZ);
    addBoxPart(w3DnStone, 2.8, 0.55, 10.2, alX - side * 0.3, floorY + 5.05, alZ);
    // 663: 6 Floor uplight grates
    for (let u = -1; u <= 1; u++) {
      addBoxPart(w3DnBronze, 0.55, 0.16, 0.55, alX - side * 2.2, floorY + 0.08, alZ + u * 2.8);
      addConePart(w3DnEmber, 0.18, 0.24, 4, alX - side * 2.2, floorY + 0.24, alZ + u * 2.8);
    }
  }
  // 664–666: Ceremonial stair balustrades (upper & lower flights) + mid-landing dragon-cloud relief curbs
  for (const side of [-1, 1]) {
    addBoxPart(w3DnStone, 0.95, 1.45, 10.5, cx + side * 11.2, floorY + 0.72, cz - 10.5);
    addBoxPart(w3DnBronze, 1.05, 0.16, 10.6, cx + side * 11.2, floorY + 1.5, cz - 10.5);
    addBoxPart(w3DnStone, 0.95, 1.15, 8.2, cx + side * 11.2, floorY + 0.58, cz + 2.0);
    addConePart(w3DnBronze, 0.36, 0.58, 5, cx + side * 11.2, floorY + 1.45, cz + 6.0);
    addBoxPart(w3DnStone, 5.4, 0.52, 0.48, cx + side * 6.8, floorY + 0.26, cz - 4.5);
  }
  // 667–669: Eastern & western 2-tier granite pine terraces + 6 monolithic granite benches (shifted to cz+22 clear of Khán Đài!)
  for (const side of [-1, 1]) {
    for (let t = 0; t < 2; t++) {
      const tx = cx + side * (36.5 + t * 4.5);
      const tz = cz + 22.0;
      const ty = floorY + t * 1.1;
      addW3Plinth(w3DnStone, 4.2, 18.0, ty + 0.85, floorY, tx, tz);
      for (let p = -1; p <= 1; p++) {
        addTruongSonPine(tx, tz + p * 5.5, ty + 0.85, 5.2, 3.6, 9300 + t * 10 + p);
      }
    }
    for (let b = -1; b <= 1; b++) {
      addBoxPart(w3DnStone, 0.72, 0.52, 2.4, cx + side * 32.8, floorY + 0.26, cz + 22.0 + b * 5.2);
    }
  }
  // 670–686: Honor-guard podiums, 4 bronze scroll plaques, bell & drum approach stairs, portal pylons & star medallions, Eternal Flame compass ring, overlook pierced parapet, flag-court plinth, seating cheek-walls, 6 banner masts, wreath tables, 8 lantern bollards, chronology pillars, drainage curbs, 4 planters & orientation stele
  for (const side of [-1, 1]) {
    addBoxPart(w3DnStone, 2.4, 0.65, 2.4, cx + side * 4.8, floorY + 0.32, cz + 8.5);
    addBoxPart(w3DnBronze, 2.52, 0.10, 2.52, cx + side * 4.8, floorY + 0.68, cz + 8.5);
    // 671: Scroll plaques
    for (const pz of [cz + 4.0, cz + 16.0]) {
      addBoxPart(w3DnStone, 1.1, 1.15, 0.55, cx + side * 21.5, floorY + 0.58, pz);
      addBoxPart(w3DnBronze, 0.95, 0.08, 0.62, cx + side * 21.5, floorY + 1.2, pz, 0, 0.35, 0);
    }
    // 672 & 673: Bell & drum pavilion steps
    addBoxPart(w3DnStone, 3.6, 0.36, 2.2, cx + side * 30.0, floorY + 0.18, cz + 17.5);
    // 674 & 675: Grounded portal pylons anchoring Cổng Khải Hoàn lintel + bronze star medallions
    addW3GroundedPost(w3DnStone, 2.4, 2.2, floorY + 5.35, floorY, cx + side * 12.2, cz + 38.0);
    addBoxPart(w3DnBronze, 2.55, 0.28, 2.35, cx + side * 12.2, floorY + 4.95, cz + 38.0);
    addCylPart(w3DnBronze, 0.72, 0.72, 0.16, 5, cx + side * 12.2, floorY + 3.2, cz + 39.15, Math.PI * 0.5, 0);
    // 679, 681, 683, 684: Seating cheek-walls, wreath tables, chronology pillars & drainage curbs
    addBoxPart(w3DnStone, 1.1, 2.2, 4.8, cx + side * 18.5, floorY + 1.1, cz + 28.0);
    addBoxPart(w3DnStone, 2.8, 0.82, 1.2, cx + side * 24.0, floorY + 0.41, cz - 23.0);
    addW3GroundedCol(w3DnBronze, 0.26, 0.32, floorY + 3.6, floorY, 6, cx + side * 17.5, cz - 24.0);
    addBoxPart(w3DnStone, 0.42, 0.14, 38.0, cx + side * 13.8, floorY + 0.07, cz + 18.0);
    for (const pz of [cz + 34.0, cz + 42.0]) {
      addBoxPart(w3DnStone, 2.4, 0.75, 2.4, cx + side * 16.5, floorY + 0.38, pz);
      addTruongSonPine(cx + side * 16.5, pz, floorY + 0.75, 2.8, 2.2, 9400 + side * 10 + pz);
    }
  }
  addCylPart(w3DnStone, 5.6, 5.8, 0.16, 6, cx, floorY + 0.08, cz + 8.5);
  addCylPart(w3DnBronze, 4.8, 4.8, 0.18, 6, cx, floorY + 0.10, cz + 8.5);
  addBoxPart(w3DnStone, 14.0, 0.95, 0.32, cx, floorY + 0.88, cz + 48.7);
  addCylPart(w3DnStone, 2.8, 3.2, 0.85, 6, cx, floorY + 0.42, cz - 34.0);
  for (let m = 0; m < 6; m++) {
    const mx = cx + (m < 3 ? -19.5 : 19.5);
    const mz = cz + 12.0 + (m % 3) * 9.5;
    addW3GroundedCol(w3DnBronze, 0.07, 0.09, floorY + 6.2, floorY, 5, mx, mz);
  }
  for (let l = 0; l < 8; l++) {
    const lx = cx + (l < 4 ? -8.5 : 8.5);
    const lz = cz + 26.0 + (l % 4) * 5.2;
    addBoxPart(w3DnStone, 0.42, 0.95, 0.42, lx, floorY + 0.48, lz);
    addConePart(w3DnEmber, 0.16, 0.26, 4, lx, floorY + 1.08, lz);
  }
  addBoxPart(w3DnStone, 2.2, 2.4, 0.45, cx, floorY + 1.2, cz + 44.5);
  addBoxPart(w3DnBronze, 1.8, 1.6, 0.52, cx, floorY + 1.3, cz + 44.5);

  addWave3Mesh(cGroup, w3DnStone, ctx.materials.stone);
  addWave3Mesh(cGroup, w3DnBronze, dnBronzeMat);
  addWave3Mesh(cGroup, w3DnEmber, emberMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1060–1087): Victory Archways, 4 Regional Plinths, Amphitheater Tiers & Flag Podium ---
  const w4DnStone: THREE.BufferGeometry[] = [];
  const w4DnBronze: THREE.BufferGeometry[] = [];
  const w4DnEmber: THREE.BufferGeometry[] = [];
  // 1060 & 1061: Northern & Southern Granite Victory Archways
  for (const az of [cz - 52, cz + 52]) {
    for (const s of [-1, 1]) addW3GroundedPost(w4DnStone, 1.45, 1.45, floorY + 5.8, floorY, cx + s * 5.2, az);
    addBoxPart(w4DnStone, 12.6, 1.15, 1.65, cx, floorY + 5.8, az);
    addBoxPart(w4DnBronze, 8.4, 0.42, 1.75, cx, floorY + 5.8, az);
  }
  // 1062–1065: 4 Regional Heritage Bronze Relief Plinths (Bắc, Trung, Nam, Biển Đảo)
  for (const [rx, rz] of [[-26, 36], [26, 36], [-26, 46], [26, 46]]) {
    addBoxPart(w4DnStone, 2.4, 1.45, 1.25, cx + rx, floorY + 0.72, cz + rz);
    addBoxPart(w4DnBronze, 1.65, 1.05, 0.22, cx + rx, floorY + 1.15, cz + rz + 0.62);
  }
  // 1066–1072: 4 wreath stands, Vietnam map lectern, 4 veteran bench alcoves, 2 mirror basins, 3 amphitheater tiers, flag-salute podium & 2 eternal-flame braziers
  for (const [wx, wz] of [[-12, 26], [12, 26], [-12, 34], [12, 34]]) addBoxPart(w4DnBronze, 0.72, 1.15, 0.45, cx + wx, floorY + 0.58, cz + wz, 0, -0.25, 0);
  addBoxPart(w4DnStone, 1.45, 0.95, 1.15, cx, floorY + 0.48, cz + 48);
  addBoxPart(w4DnBronze, 1.15, 0.12, 0.88, cx, floorY + 1.02, cz + 48, 0, 0.32, 0);
  for (let b = 0; b < 4; b++) addBoxPart(w4DnStone, 2.6, 0.52, 0.72, cx + (b < 2 ? -20 : 20), floorY + 0.26, cz + 26 + (b % 2) * 14);
  for (const s of [-1, 1]) addBoxPart(w4DnStone, 5.2, 0.38, 2.4, cx + s * 11.5, floorY + 0.19, cz + 46);
  for (let t = 0; t < 3; t++) addBoxPart(w4DnStone, 14.0 - t * 1.6, 0.52, 1.25, cx - 38 - t * 1.4, floorY + 0.26 + t * 0.52, cz + 12, Math.PI * 0.5);
  addBoxPart(w4DnStone, 4.8, 0.65, 3.2, cx, floorY + 0.32, cz + 38);
  addBoxPart(w4DnBronze, 0.95, 1.15, 0.65, cx, floorY + 1.22, cz + 38);
  for (const s of [-1, 1]) {
    addBoxPart(w4DnStone, 1.35, 3.2, 1.35, cx + s * 10.5, floorY + 1.6, cz + 52);
    addCylPart(w4DnBronze, 0.68, 0.45, 0.65, 6, cx + s * 10.5, floorY + 3.52, cz + 52);
    addConePart(w4DnEmber, 0.48, 1.15, 5, cx + s * 10.5, floorY + 4.35, cz + 52);
  }
  // 1073–1087: 4 poetry steles, 8 bollards, bugle/drum pedestal, retaining curbs, echo parapet, 6 flagstaffs, incense altar, visitor canopy, 4 star medallions, drainage channels, 2 lion shields, binocular sight, 6 uplight pillars, steps & epic monolith
  for (let p = 0; p < 4; p++) addBoxPart(w4DnStone, 1.25, 2.25, 0.35, cx + (p < 2 ? -18 : 18), floorY + 1.12, cz + 34 + (p % 2) * 10);
  for (let b = 0; b < 8; b++) addW3GroundedPost(w4DnStone, 0.34, 0.34, floorY + 1.05, floorY, cx - 28 + b * 8, cz + 56);
  addBoxPart(w4DnStone, 1.4, 0.95, 1.4, cx + 38, floorY + 0.48, cz + 14);
  addCylPart(w4DnBronze, 0.45, 0.45, 0.55, 6, cx + 38, floorY + 1.25, cz + 14);
  for (const s of [-1, 1]) addBoxPart(w4DnStone, 1.2, 1.15, 16.0, cx + s * 42, floorY + 0.58, cz + 26);
  addBoxPart(w4DnStone, 1.1, 1.25, 14.0, cx + 44, floorY + 0.62, cz - 8);
  for (let f = 0; f < 6; f++) addW3GroundedCol(w4DnBronze, 0.06, 0.08, floorY + 6.4, floorY, 5, cx + (f < 3 ? -14 - f * 4.5 : 14 + (f - 3) * 4.5), cz + 54);
  addBoxPart(w4DnStone, 2.8, 0.95, 1.25, cx, floorY + 0.48, cz + 32);
  addCylPart(w4DnBronze, 0.42, 0.32, 0.55, 6, cx, floorY + 1.22, cz + 32);
  const vsX = cx + 36;
  const vsZ = cz + 34;
  addW3Plinth(w4DnStone, 4.4, 3.6, floorY + 0.35, floorY, vsX, vsZ);
  for (const [ox, oz] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) addW3GroundedCol(w4DnBronze, 0.09, 0.11, floorY + 2.85, floorY + 0.35, 5, vsX + ox, vsZ + oz);
  addBoxPart(w4DnStone, 4.8, 0.24, 4.0, vsX, floorY + 2.92, vsZ);
  for (let m = 0; m < 4; m++) addCylPart(w4DnBronze, 0.65, 0.65, 0.06, 5, cx, floorY + 0.04, cz + 36 + m * 4.5);
  for (const s of [-1, 1]) addBoxPart(w4DnStone, 0.65, 0.18, 12.0, cx + s * 6.2, floorY + 0.09, cz + 52);
  for (const s of [-1, 1]) addBoxPart(w4DnStone, 1.15, 1.45, 1.15, cx + s * 7.2, floorY + 0.72, cz + 55);
  addW3GroundedCol(w4DnBronze, 0.08, 0.10, floorY + 1.35, floorY, 5, cx + 38, cz - 14);
  for (let l = 0; l < 6; l++) {
    const lx = cx + (l < 3 ? -32 : 32);
    const lz = cz + 22 + (l % 3) * 14;
    addW3GroundedPost(w4DnStone, 0.32, 0.32, floorY + 1.65, floorY, lx, lz);
    addConePart(w4DnEmber, 0.20, 0.32, 4, lx, floorY + 1.82, lz);
  }
  addBoxPart(w4DnStone, 8.8, 0.45, 3.6, cx, floorY + 0.22, cz + 56.5);
  addBoxPart(w4DnStone, 1.8, 5.2, 1.8, cx, floorY + 2.6, cz + 62);
  addConePart(w4DnBronze, 1.15, 1.45, 4, cx, floorY + 5.9, cz + 62);

  addWave3Mesh(cGroup, w4DnStone, ctx.materials.stone);
  addWave3Mesh(cGroup, w4DnBronze, dnBronzeMat);
  addWave3Mesh(cGroup, w4DnEmber, emberMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1460–1487): E/W Guard Pavilions, 4 Dynasty Steles, Peace Bell & Triumphal Stele ---
  const w5DnStone: THREE.BufferGeometry[] = [];
  const w5DnBronze: THREE.BufferGeometry[] = [];
  const w5DnEmber: THREE.BufferGeometry[] = [];
  // 1460 & 1461: Eastern & Western Canyon Granite Guard-Pavilions (cx ± 46, cz + 38)
  for (const s of [-1, 1]) {
    const gx = cx + s * 46;
    const gz = cz + 38;
    addW3Plinth(w5DnStone, 5.2, 4.4, floorY + 0.38, floorY, gx, gz);
    for (const [ox, oz] of [[-2.0, -1.6], [2.0, -1.6], [-2.0, 1.6], [2.0, 1.6]]) addW3GroundedCol(w5DnBronze, 0.11, 0.13, floorY + 3.25, floorY + 0.38, 5, gx + ox, gz + oz);
    addBoxPart(w5DnStone, 5.8, 0.32, 5.0, gx, floorY + 3.35, gz);
  }
  // 1462–1468: 4 Dynasty shield-steles, bronze drum-podium, flag-honor wall, 12 flame-sconce bollards, Heroic Mother niche, eastern observation balcony & northern torch-bearer pedestals
  for (let d = 0; d < 4; d++) {
    const dx = cx + (d < 2 ? -32 : 32);
    const dz = cz + 26 + (d % 2) * 16;
    addBoxPart(w5DnStone, 1.45, 2.65, 0.42, dx, floorY + 1.32, dz);
    addBoxPart(w5DnBronze, 0.95, 1.35, 0.46, dx, floorY + 1.52, dz);
  }
  addCylPart(w5DnStone, 2.4, 2.6, 0.55, 6, cx, floorY + 0.28, cz + 22);
  addCylPart(w5DnBronze, 1.15, 0.95, 0.88, 6, cx, floorY + 0.98, cz + 22);
  addBoxPart(w5DnStone, 11.2, 2.6, 0.65, cx, floorY + 1.3, cz + 42);
  for (let b = 0; b < 12; b++) {
    const bx = cx + (b < 6 ? -24 + b * 4.0 : 4 + (b - 6) * 4.0);
    addW3GroundedPost(w5DnStone, 0.32, 0.32, floorY + 1.15, floorY, bx, cz + 60);
    addConePart(w5DnEmber, 0.18, 0.28, 4, bx, floorY + 1.32, cz + 60);
  }
  addBoxPart(w5DnStone, 2.6, 1.85, 1.25, cx - 36, floorY + 0.92, cz + 30);
  addCylPart(w5DnBronze, 0.38, 0.28, 0.65, 6, cx - 36, floorY + 2.15, cz + 30);
  addBoxPart(w5DnStone, 4.8, 0.38, 7.6, cx + 48, floorY + 0.35, cz + 2);
  for (const s of [-1, 1]) {
    addBoxPart(w5DnStone, 1.25, 3.2, 1.25, cx + s * 9.5, floorY + 1.6, cz - 52);
    addConePart(w5DnEmber, 0.45, 0.95, 5, cx + s * 9.5, floorY + 3.65, cz - 52);
  }
  // 1469–1478: Tiến Quân Ca tablet, 2 water-rills, 4 laurel columns, semicircular veteran bench, 6 acoustic fins, Peace Bell frame, 4 planter cubes, 6 arrival bollards, northern star medallion & candle-lighting terrace
  addBoxPart(w5DnStone, 3.2, 1.15, 0.85, cx, floorY + 0.58, cz + 35);
  for (const s of [-1, 1]) addBoxPart(w5DnStone, 1.15, 0.24, 11.0, cx + s * 8.2, floorY + 0.12, cz + 56);
  for (const [lx, lz] of [[-8.5, 48], [8.5, 48], [-8.5, 56], [8.5, 56]]) addW3GroundedCol(w5DnStone, 0.32, 0.38, floorY + 4.6, floorY, 6, cx + lx, cz + lz);
  addBoxPart(w5DnStone, 6.2, 0.52, 0.85, cx - 32, floorY + 0.26, cz + 12, Math.PI * 0.5);
  for (let f = 0; f < 6; f++) addBoxPart(w5DnStone, 0.42, 3.4, 1.15, cx + 48, floorY + 1.7, cz - 18 + f * 4.5);
  for (const s of [-1, 1]) addW3GroundedPost(w5DnStone, 0.48, 0.48, floorY + 3.8, floorY, cx - 32 + s * 1.6, cz + 46);
  addBoxPart(w5DnStone, 4.2, 0.38, 0.55, cx - 32, floorY + 3.8, cz + 46);
  addCylPart(w5DnBronze, 0.45, 0.58, 1.05, 6, cx - 32, floorY + 2.55, cz + 46);
  for (const [px, pz] of [[-26, 32], [26, 32], [-26, 50], [26, 50]]) {
    addBoxPart(w5DnStone, 1.25, 0.65, 1.25, cx + px, floorY + 0.32, cz + pz);
    addTruongSonPine(cx + px, cz + pz, floorY + 0.65, 2.4, 1.9, 9500 + px + pz);
  }
  for (let gb = 0; gb < 6; gb++) addW3GroundedPost(w5DnStone, 0.36, 0.36, floorY + 1.05, floorY, cx - 15 + gb * 6, cz + 65);
  addBoxPart(w5DnStone, 2.2, 0.95, 2.2, cx, floorY + 0.48, cz - 46);
  addConePart(w5DnBronze, 0.85, 1.15, 5, cx, floorY + 1.52, cz - 46);
  addBoxPart(w5DnStone, 6.8, 0.85, 0.95, cx, floorY + 0.42, cz + 28);
  for (let c = 0; c < 6; c++) addConePart(w5DnEmber, 0.14, 0.28, 4, cx - 2.5 + c * 1.0, floorY + 0.98, cz + 28);
  // 1479–1487: 2 culvert bridges, 4 victory-date mile-blocks, 3 retaining buttresses, sword-shield plinth, 4 wayfinding pylons, 2 flower troughs, 2 north benches, 6 halyard posts & outer southern triumphal stele
  for (const s of [-1, 1]) addBoxPart(w5DnStone, 2.2, 0.24, 1.85, cx + s * 6.2, floorY + 0.18, cz + 54);
  for (let m = 0; m < 4; m++) addBoxPart(w5DnStone, 0.72, 1.35, 0.72, cx + (m < 2 ? -10 : 10), floorY + 0.68, cz + 38 + (m % 2) * 8);
  for (let rb = 0; rb < 3; rb++) addBoxPart(w5DnStone, 1.65, 2.2, 2.4, cx - 44, floorY + 1.1, cz + 2 + rb * 8);
  addBoxPart(w5DnStone, 1.45, 1.15, 1.45, vsX - 5.2, floorY + 0.58, vsZ);
  addConePart(w5DnBronze, 0.42, 0.95, 4, vsX - 5.2, floorY + 1.62, vsZ);
  for (let wp = 0; wp < 4; wp++) {
    const wx = cx + (wp < 2 ? -16 : 16);
    const wz = cz + 48 + (wp % 2) * 12;
    addW3GroundedPost(w5DnStone, 0.34, 0.34, floorY + 2.25, floorY, wx, wz);
    addConePart(w5DnEmber, 0.18, 0.32, 4, wx, floorY + 2.42, wz);
  }
  for (const s of [-1, 1]) addBoxPart(w5DnStone, 1.85, 0.55, 0.78, cx + s * 3.4, floorY + 0.28, cz + 32);
  for (const s of [-1, 1]) addBoxPart(w5DnStone, 2.6, 0.52, 0.72, cx + s * 10, floorY + 0.26, cz - 46);
  for (let hp = 0; hp < 6; hp++) addW3GroundedCol(w5DnBronze, 0.08, 0.10, floorY + 0.95, floorY, 4, cx + (hp < 3 ? -14 - hp * 4.5 : 14 + (hp - 3) * 4.5), cz + 56.5);
  addBoxPart(w5DnStone, 3.6, 4.8, 0.78, cx, floorY + 2.4, cz + 68);
  addBoxPart(w5DnBronze, 2.4, 3.2, 0.84, cx, floorY + 2.55, cz + 68);

  addWave3Mesh(cGroup, w5DnStone, ctx.materials.stone);
  addWave3Mesh(cGroup, w5DnBronze, dnBronzeMat);
  addWave3Mesh(cGroup, w5DnEmber, emberMat);
  addWave3Mesh(cGroup, dnBarkParts, ctx.materials.bark);
  addWave3Mesh(cGroup, dnCanopyParts, dnLeafMat);

  tagMotifIds(cGroup, ['HV-E02', 'HV-NEW-MB-10', 'HV-NEW-MN-12']);
  ctx.scene.add(cGroup);
  return cGroup;
}


export function buildHistoricalMemoryColonnadeMacro(
  ctx: VietnamBuilderContext,
  filmTex: THREE.DataTexture
): { group: THREE.Group; filmMat: THREE.MeshStandardMaterial; filmMats: THREE.MeshStandardMaterial[] } {
  // --- M11: HistoricalMemoryColonnadeMacro (0, -320) ---
  const mx = 0;
  const mz = -315;
  ctx.exclusionCircles.push({ x: mx, z: mz, r: 108 });
  const mGroup = new THREE.Group();
  mGroup.name = 'HistoricalMemoryColonnadeMacro';
  const filmMat = new THREE.MeshStandardMaterial({
    map: filmTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: filmTex,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    side: THREE.DoubleSide
  });
  filmMat.userData.noDedupe = true;
  const solarMat = new THREE.MeshStandardMaterial({
    color: '#e85a24',
    emissive: new THREE.Color('#ff6a2b'),
    emissiveIntensity: 1.5,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(filmMat, solarMat);

  // 4 distinct archival documentary filmstrip textures distributed across ALL 16 steles + 3 foreground hero frames (all synced in setAtmosphere!)
  const variantTexes = [0, 1, 2, 3].map((v) => {
    if (v === 0) return filmTex;
    const t = createFilmstripArchivalTexture(ctx.renderer, v);
    ctx.extraTextures.push(t);
    return t;
  });
  const variantMats = variantTexes.map((vt, vIdx) => {
    if (vIdx === 0) return filmMat;
    const m = new THREE.MeshStandardMaterial({
      map: vt,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: vt,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      side: THREE.DoubleSide
    });
    m.userData.noDedupe = true;
    ctx.extraMaterials.push(m);
    return m;
  });

  const steleFrame = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 11.5, 0.28), ctx.materials.darkWood, 16);
  const plinthInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.85, 0.9), ctx.materials.stone, 16);
  const panelGeo = new THREE.PlaneGeometry(2.1, 11.0);
  const stelePanels = variantMats.map((vm) => new THREE.InstancedMesh(panelGeo, vm, 4));
  const panelCounts = [0, 0, 0, 0];

  for (let i = 0; i < 16; i++) {
    const side = i < 8 ? -1 : 1;
    const rank = i % 8;
    const sx = side * (24 + (rank % 3) * 14);
    const sz = -282 - rank * 7.2;
    const sy = Math.max(ctx.getHeight(sx, sz), 1.4);
    const yaw = side * -0.22;
    const hScale = 0.85 + (rank % 3) * 0.16;
    setInstanceMatrix(plinthInst, i, sx, sy + 0.42, sz, 0, yaw, 0, 1, 1, 1);
    setInstanceMatrix(steleFrame, i, sx, sy + 0.82 + 5.75 * hScale, sz, 0, yaw, 0, 1, hScale, 1);
    const vIdx = i % 4;
    const pSlot = panelCounts[vIdx]++;
    setInstanceMatrix(
      stelePanels[vIdx],
      pSlot,
      sx + Math.sin(yaw) * 0.16,
      sy + 0.82 + 5.75 * hScale,
      sz + Math.cos(yaw) * 0.16,
      0,
      yaw,
      0,
      1,
      hScale,
      1
    );
  }
  plinthInst.instanceMatrix.needsUpdate = true;
  steleFrame.instanceMatrix.needsUpdate = true;
  for (const sp of stelePanels) sp.instanceMatrix.needsUpdate = true;

  // FIX HV07-3: Elevate Radiant Red Sun Disc (r=6.6m) to y=16.5m ABOVE central film frames & suspend Nón Lá Crown by slender tension cables (ZERO blocking scaffold poles!)
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(6.6, 32), solarMat);
  sunDisc.position.set(0, 16.5, -336);
  const memCrown = new THREE.Mesh(createNonLaLatticeGeometry(3.6, 3.2, 16, 12), ctx.materials.gold);
  memCrown.position.set(0, 17.5, -325);

  const memSupportParts: THREE.BufferGeometry[] = [];
  const fgStoneParts: THREE.BufferGeometry[] = [];
  for (const [cxOff, czOff, tx, tz] of [
    [-3.2, -325, -18.0, -322],
    [3.2, -325, 18.0, -322],
    [-2.4, -327.5, -16.0, -332],
    [2.4, -327.5, 16.0, -332]
  ]) {
    memSupportParts.push(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(cxOff, 17.6, czOff),
          new THREE.Vector3(tx, 16.2, tz)
        ),
        2,
        0.035,
        5,
        false
      )
    );
  }
  // FIX HV07-4: Monumental Exhibition Scale Hierarchy (2 tall foreground film towers + wide central hero frame) + Dark Reflective Basalt Gallery Floor!
  const galleryFloorY = Math.max(ctx.getHeight(0, -308), 1.45);
  const darkFloorMat = new THREE.MeshStandardMaterial({
    color: '#14171c',
    roughness: 0.14,
    metalness: 0.36
  });
  ctx.extraMaterials.push(darkFloorMat);
  const galleryFloor = new THREE.Mesh(new THREE.PlaneGeometry(58, 68), darkFloorMat);
  galleryFloor.rotation.x = -Math.PI * 0.5;
  galleryFloor.position.set(0, galleryFloorY + 0.08, -308);
  galleryFloor.receiveShadow = true;
  mGroup.add(galleryFloor);

  // 2 Monumental Foreground Filmstrip Towers (4.4m × 14.5m) framing the exhibition entry + 3 staggered central hero frames!
  const fgFrames: Array<[number, number, number, number, number, number]> = [
    [-14.5, -296.0, 4.4, 14.2, 0.24, 3],
    [14.5, -296.0, 4.4, 14.2, -0.24, 1],
    [-6.6, -327.0, 2.6, 8.6, 0.14, 1],
    [0.0, -330.5, 6.4, 9.8, 0.0, 0],
    [6.6, -327.0, 2.6, 8.6, -0.14, 2]
  ];
  for (const [fx, fz, fw, fh, fYaw, vIdx] of fgFrames) {
    const fy = Math.max(ctx.getHeight(fx, fz), galleryFloorY);
    addBoxPart(fgStoneParts, fw + 0.85, 0.72, 1.05, fx, fy + 0.36, fz, fYaw);
    addBoxPart(memSupportParts, fw + 0.28, fh + 0.3, 0.24, fx, fy + 0.72 + fh * 0.5, fz, fYaw);
    const fgPanel = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), variantMats[vIdx]);
    fgPanel.rotation.y = fYaw;
    fgPanel.position.set(fx + Math.sin(fYaw) * 0.15, fy + 0.72 + fh * 0.5, fz + Math.cos(fYaw) * 0.15);
    mGroup.add(fgPanel);
  }

  // --- 200-Item Macro Visual QC & Expansion (145–158): Quảng Trường Ký Ức Lịch Sử 35mm ---
  const hmExpStone: THREE.BufferGeometry[] = [];
  const hmExpBronze: THREE.BufferGeometry[] = [];
  const hmExpWood: THREE.BufferGeometry[] = [];
  const hmExpGlow: THREE.BufferGeometry[] = [];

  // 145 & 152: Overhead colonnade portico beams supported on 4 bronze columns per side & Ceremonial Cổng Vòm Ký Ức architrave
  for (const side of [-1, 1]) {
    addBoxPart(hmExpBronze, 0.36, 0.42, 54.0, side * 24.0, galleryFloorY + 10.55, -307.0);
    for (const colZ of [-280.0, -298.0, -316.0, -334.0]) {
      addCylPart(hmExpBronze, 0.18, 0.22, 10.55, 6, side * 24.0, galleryFloorY + 5.28, colZ);
    }
  }
  const archSpan = new THREE.TorusGeometry(14.5, 0.45, 6, 28, Math.PI);
  archSpan.translate(0, galleryFloorY + 13.5, -296.0);
  hmExpBronze.push(archSpan);
  // 146: 2 Sculpted vintage 35mm cinema projector & film-reel monuments at gallery entrance
  for (const side of [-1, 1]) {
    const px = side * 9.5;
    const pz = -282.0;
    addBoxPart(hmExpStone, 2.4, 1.15, 2.4, px, galleryFloorY + 0.58, pz);
    addBoxPart(hmExpBronze, 1.15, 0.95, 1.45, px, galleryFloorY + 1.65, pz);
    for (const rz of [-0.45, 0.45]) {
      const reel = new THREE.CylinderGeometry(0.68, 0.68, 0.18, 12);
      reel.rotateZ(Math.PI * 0.5);
      reel.translate(px, galleryFloorY + 2.55, pz + rz);
      hmExpBronze.push(reel);
    }
    addCylPart(hmExpBronze, 0.14, 0.22, 0.65, 8, px, galleryFloorY + 1.75, pz - 0.95, Math.PI * 0.5, 0);
  }
  // 147 & 150: 2 Dark reflective basalt water channels & 4 minimalist stone museum benches
  for (const side of [-1, 1]) {
    const poolStrip = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 46.0).rotateX(-Math.PI * 0.5), darkFloorMat);
    poolStrip.position.set(side * 10.5, galleryFloorY + 0.12, -304.0);
    mGroup.add(poolStrip);
    addBoxPart(hmExpStone, 4.6, 0.26, 46.4, side * 10.5, galleryFloorY + 0.13, -304.0);
    for (const bz of [-294.0, -314.0]) {
      addBoxPart(hmExpStone, 0.85, 0.48, 2.8, side * 7.2, galleryFloorY + 0.24, bz);
    }
  }
  // 148 & 149 & 153 & 156: 12 Gallery bollard lights, 6 timeline podium plaques, 4 wreath stands & curved viewing step
  for (let i = 0; i < 6; i++) {
    const pz = -284.0 - i * 8.0;
    for (const side of [-1, 1]) {
      addCylPart(hmExpBronze, 0.10, 0.12, 0.85, 6, side * 5.2, galleryFloorY + 0.42, pz);
      hmExpGlow.push(new THREE.SphereGeometry(0.12, 6, 4).translate(side * 5.2, galleryFloorY + 0.92, pz));
      if (i % 2 === 1) {
        addBoxPart(hmExpStone, 0.95, 0.95, 0.55, side * 6.8, galleryFloorY + 0.48, pz);
        addBoxPart(hmExpBronze, 0.88, 0.08, 0.52, side * 6.8, galleryFloorY + 0.98, pz, 0, 0.35, 0);
      }
    }
  }
  for (const wx of [-4.2, -1.8, 1.8, 4.2]) {
    addCylPart(hmExpWood, 0.05, 0.08, 1.35, 5, wx, galleryFloorY + 0.68, -323.5);
    hmExpGlow.push(new THREE.TorusGeometry(0.42, 0.08, 5, 10).translate(wx, galleryFloorY + 1.05, -323.4));
  }
  addBoxPart(hmExpStone, 28.0, 0.32, 2.4, 0, galleryFloorY + 0.16, -274.5);

  // --- Wave 2 Macro Visual QC & Expansion (345–358): Ký Ức 35mm Photo-Exhibition Kiosks & Film-Strip Arches ---
  // 345 & 358: 4 Illuminated 35mm photo-exhibition kiosks & 4 timber-slatted stone museum benches
  for (const side of [-1, 1]) {
    for (const kz of [-290.0, -312.0]) {
      const kx = side * 16.5;
      addBoxPart(hmExpStone, 2.8, 0.45, 1.2, kx, galleryFloorY + 0.22, kz);
      addBoxPart(hmExpBronze, 2.6, 2.6, 0.32, kx, galleryFloorY + 1.75, kz);
      addBoxPart(hmExpGlow, 2.2, 1.85, 0.38, kx, galleryFloorY + 1.8, kz);
      addBoxPart(hmExpWood, 2.4, 0.12, 0.68, kx - side * 2.2, galleryFloorY + 0.48, kz);
      addBoxPart(hmExpStone, 2.2, 0.42, 0.58, kx - side * 2.2, galleryFloorY + 0.21, kz);
    }
  }
  // 346: 3 Sequential bronze ribbed 35mm Film-Strip Portal Arches spanning central walkway
  for (const az of [-288.0, -304.0, -318.0]) {
    for (const side of [-1, 1]) {
      addBoxPart(hmExpBronze, 0.48, 7.6, 0.95, side * 5.6, galleryFloorY + 3.8, az);
      addBoxPart(hmExpGlow, 0.14, 6.4, 0.22, side * 5.32, galleryFloorY + 3.8, az);
    }
    addBoxPart(hmExpBronze, 11.8, 0.65, 1.05, 0, galleryFloorY + 7.75, az);
  }
  // 347 & 348: 2 Archival film light-tables & oversized vintage 35mm rangefinder camera monument
  for (const side of [-1, 1]) {
    addBoxPart(hmExpBronze, 1.6, 0.92, 3.2, side * 3.8, galleryFloorY + 0.46, -300.0);
    addBoxPart(hmExpGlow, 1.32, 0.08, 2.8, side * 3.8, galleryFloorY + 0.95, -300.0);
  }
  addBoxPart(hmExpStone, 3.2, 1.1, 2.4, 0, galleryFloorY + 0.55, -334.0);
  addBoxPart(hmExpBronze, 2.4, 1.35, 1.15, 0, galleryFloorY + 1.78, -334.0);
  addCylPart(hmExpBronze, 0.52, 0.58, 0.85, 6, 0, galleryFloorY + 1.78, -333.1, Math.PI * 0.5, 0);
  // 349–357: 8 Gallery track-light masts, 4 pool stepping-bridges, 4 reading desks, 2 canister stacks, floor beacon strip, viewfinder frame, 4 bamboo planters, pool rails & 1945–2025 monoliths
  for (let i = 0; i < 4; i++) {
    const mz = -286.0 - i * 10.5;
    for (const side of [-1, 1]) {
      addCylPart(hmExpBronze, 0.07, 0.09, 4.4, 5, side * 14.0, galleryFloorY + 2.2, mz);
      addConePart(hmExpGlow, 0.16, 0.24, 5, side * 14.0, galleryFloorY + 4.45, mz);
    }
  }
  for (const side of [-1, 1]) {
    for (const bz of [-290.0, -312.0]) {
      addBoxPart(hmExpStone, 4.8, 0.22, 1.8, side * 10.5, galleryFloorY + 0.18, bz);
    }
    addBoxPart(hmExpStone, 1.1, 0.95, 0.65, side * 4.4, galleryFloorY + 0.48, -320.5);
    addBoxPart(hmExpStone, 1.1, 0.95, 0.65, side * 4.4, galleryFloorY + 0.48, -326.5);
    // 352: Film canister stacks
    addCylPart(hmExpBronze, 0.58, 0.58, 0.45, 6, side * 12.2, galleryFloorY + 0.22, -282.0);
    addCylPart(hmExpBronze, 0.52, 0.52, 0.45, 6, side * 12.2, galleryFloorY + 0.68, -282.0);
    // 355 & 356 & 357: Bamboo planters, pool handrail & 1945–2025 monoliths
    addBoxPart(hmExpStone, 2.2, 0.58, 2.2, side * 19.5, galleryFloorY + 0.29, -278.0);
    addBoxPart(hmExpStone, 2.2, 0.58, 2.2, side * 19.5, galleryFloorY + 0.29, -328.0);
    addBoxPart(hmExpBronze, 0.08, 0.08, 46.0, side * 12.8, galleryFloorY + 0.85, -304.0);
    for (let rp = 0; rp < 6; rp++) {
      addCylPart(hmExpBronze, 0.04, 0.04, 0.85, 5, side * 12.8, galleryFloorY + 0.42, -282.0 - rp * 8.8);
    }
    addBoxPart(hmExpStone, 1.25, 3.6, 0.45, side * 14.5, galleryFloorY + 1.8, -296.0);
  }
  for (let d = 0; d < 6; d++) {
    addBoxPart(hmExpGlow, 0.24, 0.04, 3.2, 0, galleryFloorY + 0.04, -279.0 - d * 7.2);
  }
  // 354: Standing 3:2 35mm camera-viewfinder photo-op frame
  addBoxPart(hmExpBronze, 0.22, 3.2, 0.22, -2.4, galleryFloorY + 1.6, -276.5);
  addBoxPart(hmExpBronze, 0.22, 3.2, 0.22, 2.4, galleryFloorY + 1.6, -276.5);
  addBoxPart(hmExpBronze, 5.0, 0.22, 0.22, 0, galleryFloorY + 3.2, -276.5);

  // --- Wave 3 Macro Visual QC & Expansion (687–714): Open-Air 35mm Cinema, Film-Archive Pavilions & Bronze Cameras ---
  const w3HmStone: THREE.BufferGeometry[] = [];
  const w3HmBronze: THREE.BufferGeometry[] = [];
  const w3HmWood: THREE.BufferGeometry[] = [];
  const w3HmGlow: THREE.BufferGeometry[] = [];
  // 687–689: Open-air 35mm cinema screen monument, projection booth tower & 4 rows of tiered basalt seating
  const scrX = 0;
  const scrZ = -346.0;
  addW3Plinth(w3HmStone, 15.0, 2.2, galleryFloorY + 0.95, galleryFloorY, scrX, scrZ);
  addW3GroundedPost(w3HmBronze, 0.72, 0.72, galleryFloorY + 8.6, galleryFloorY + 0.9, scrX - 6.8, scrZ);
  addW3GroundedPost(w3HmBronze, 0.72, 0.72, galleryFloorY + 8.6, galleryFloorY + 0.9, scrX + 6.8, scrZ);
  addBoxPart(w3HmBronze, 14.4, 0.65, 0.75, scrX, galleryFloorY + 8.65, scrZ);
  addBoxPart(w3HmStone, 12.8, 6.4, 0.28, scrX, galleryFloorY + 4.95, scrZ);
  addBoxPart(w3HmGlow, 12.2, 5.8, 0.34, scrX, galleryFloorY + 4.95, scrZ);
  // 688: Projection booth tower
  addBoxPart(w3HmStone, 3.6, 4.4, 3.2, 0, galleryFloorY + 2.2, -338.5);
  addBoxPart(w3HmBronze, 3.85, 0.35, 3.45, 0, galleryFloorY + 4.5, -338.5);
  addCylPart(w3HmGlow, 0.28, 0.28, 0.35, 6, -0.55, galleryFloorY + 3.4, -340.15, Math.PI * 0.5, 0);
  addCylPart(w3HmGlow, 0.28, 0.28, 0.35, 6, 0.55, galleryFloorY + 3.4, -340.15, Math.PI * 0.5, 0);
  // 689: 4 rows of tiered basalt seating facing cinema screen
  for (let r = 0; r < 4; r++) {
    addBoxPart(w3HmStone, 11.4 + r * 1.4, 0.45 + r * 0.14, 0.85, 0, galleryFloorY + 0.22 + r * 0.07, -341.2 + r * 1.5);
  }
  // 690–692, 706, 709: Eastern & western film-archive pavilions (shifted to side * 31.5 clear of stele row at ±24!), 4 illuminated reel cabinets, film-splicing table & 4 bamboo planters
  for (const side of [-1, 1]) {
    const px = side * 31.5;
    const pz = -302.0;
    addW3Plinth(w3HmStone, 6.4, 12.6, galleryFloorY + 0.42, galleryFloorY, px, pz);
    for (const oz of [-5.2, 0, 5.2]) {
      addW3GroundedPost(w3HmBronze, 0.32, 0.32, galleryFloorY + 4.2, galleryFloorY + 0.42, px - 2.6, pz + oz);
      addW3GroundedPost(w3HmBronze, 0.32, 0.32, galleryFloorY + 4.2, galleryFloorY + 0.42, px + 2.6, pz + oz);
    }
    addBoxPart(w3HmStone, 7.2, 0.48, 13.4, px, galleryFloorY + 4.45, pz);
    addBoxPart(w3HmBronze, 7.35, 0.14, 13.55, px, galleryFloorY + 4.74, pz);
    // 692: 2 Illuminated reel cabinets per pavilion
    for (const czOff of [-2.8, 2.8]) {
      addBoxPart(w3HmBronze, 1.4, 2.2, 0.72, px, galleryFloorY + 1.52, pz + czOff);
      addCylPart(w3HmGlow, 0.34, 0.34, 0.78, 6, px, galleryFloorY + 1.85, pz + czOff, Math.PI * 0.5, 0);
    }
    // 709: 2 Architectural bamboo planters per pavilion
    for (const bzOff of [-7.6, 7.6]) {
      addBoxPart(w3HmStone, 2.4, 0.65, 1.4, px, galleryFloorY + 0.32, pz + bzOff);
      for (const ox of [-0.6, 0, 0.6]) addW3GroundedCol(w3HmWood, 0.06, 0.07, galleryFloorY + 3.2, galleryFloorY + 0.6, 5, px + ox, pz + bzOff);
    }
  }
  addBoxPart(w3HmBronze, 2.2, 0.92, 0.95, 31.5, galleryFloorY + 0.88, -302.0);
  // 693–696: Bronze cinema camera & tripod (east), telephoto camera & tripod (west), track-dolly sculpture & clapperboard monument
  for (const side of [-1, 1]) {
    const cxCam = side * 7.8;
    const czCam = -282.5;
    addBoxPart(w3HmStone, 1.6, 0.45, 1.6, cxCam, galleryFloorY + 0.22, czCam);
    for (let l = 0; l < 3; l++) {
      const la = (l / 3) * Math.PI * 2;
      addCylPart(w3HmBronze, 0.04, 0.05, 1.55, 5, cxCam + Math.cos(la) * 0.32, galleryFloorY + 1.15, czCam + Math.sin(la) * 0.32, Math.sin(la) * 0.28, -Math.cos(la) * 0.28);
    }
    addBoxPart(w3HmBronze, 0.85, 0.58, 0.62, cxCam, galleryFloorY + 2.05, czCam);
    addCylPart(w3HmBronze, 0.16, 0.22, side > 0 ? 0.55 : 0.95, 6, cxCam, galleryFloorY + 2.05, czCam - 0.52, Math.PI * 0.5, 0);
    if (side > 0) {
      addCylPart(w3HmBronze, 0.26, 0.26, 0.14, 6, cxCam - 0.22, galleryFloorY + 2.52, czCam, 0, Math.PI * 0.5);
      addCylPart(w3HmBronze, 0.26, 0.26, 0.14, 6, cxCam + 0.22, galleryFloorY + 2.52, czCam, 0, Math.PI * 0.5);
    }
  }
  // 695 & 696: Track-dolly sculpture & clapperboard monument
  addBoxPart(w3HmBronze, 4.6, 0.08, 0.12, -9.5, galleryFloorY + 0.06, -342.0);
  addBoxPart(w3HmBronze, 4.6, 0.08, 0.12, -9.5, galleryFloorY + 0.06, -343.2);
  addBoxPart(w3HmBronze, 1.4, 0.62, 1.25, -9.5, galleryFloorY + 0.42, -342.6);
  addBoxPart(w3HmStone, 1.8, 0.72, 0.95, 9.5, galleryFloorY + 0.36, -342.6);
  addBoxPart(w3HmBronze, 1.45, 1.15, 0.14, 9.5, galleryFloorY + 1.28, -342.6);
  addBoxPart(w3HmGlow, 1.45, 0.22, 0.16, 9.5, galleryFloorY + 1.98, -342.6, 0, 0, 0.22);
  // 697–705, 707–708, 710–714: Pool spillways, 8 submerged uplights, 6 floating pads, 4 display vitrines, sprocket screen walls, portico louvers, 4 audio-guide lecterns, ticket kiosk, carbon-arc spotlights, wreath rings, 8 curb lights, quote monoliths, amphitheater handrails, hero-frame buttresses, wayfinding totems & filmstrip ground inlays
  for (const side of [-1, 1]) {
    addBoxPart(w3HmStone, 4.4, 0.55, 1.4, side * 10.5, galleryFloorY + 0.28, -327.0);
    for (let u = 0; u < 4; u++) {
      addBoxPart(w3HmBronze, 0.42, 0.22, 0.42, side * 10.5, galleryFloorY + 0.12, -284.0 - u * 12.0);
      addBoxPart(w3HmGlow, 0.32, 0.08, 0.32, side * 10.5, galleryFloorY + 0.25, -284.0 - u * 12.0);
      addBoxPart(w3HmGlow, 0.18, 0.14, 2.2, side * 19.2, galleryFloorY + 0.07, -284.0 - u * 12.0);
    }
    for (let p = 0; p < 3; p++) {
      addBoxPart(w3HmStone, 1.25, 0.18, 1.25, side * 10.5, galleryFloorY + 0.12, -278.5 - p * 2.2);
    }
    for (const vz of [-295.0, -308.0]) {
      addBoxPart(w3HmBronze, 1.6, 0.95, 0.85, side * 5.2, galleryFloorY + 0.48, vz);
      addBoxPart(w3HmGlow, 1.42, 0.12, 0.68, side * 5.2, galleryFloorY + 0.98, vz);
      addW3GroundedCol(w3HmBronze, 0.06, 0.08, galleryFloorY + 1.25, galleryFloorY, 5, side * 3.4, vz);
    }
    addBoxPart(w3HmBronze, 3.2, 3.2, 0.18, side * 4.8, galleryFloorY + 1.6, -334.0);
    addBoxPart(w3HmBronze, 3.6, 0.14, 34.0, side * 16.5, galleryFloorY + 5.65, -302.0);
    for (const lz of [-318.0, -302.0, -286.0]) {
      addW3GroundedCol(w3HmBronze, 0.12, 0.14, galleryFloorY + 5.65, galleryFloorY, 5, side * 16.5, lz);
    }
    addW3GroundedCol(w3HmBronze, 0.08, 0.10, galleryFloorY + 3.2, galleryFloorY, 5, side * 8.2, -345.0);
    addConePart(w3HmGlow, 0.32, 0.55, 5, side * 8.2, galleryFloorY + 3.35, -345.0, 0, Math.PI * 0.4, 0);
    addCylPart(w3HmBronze, 0.45, 0.45, 0.12, 6, side * 2.2, galleryFloorY + 0.85, -323.0, Math.PI * 0.5, 0);
    addCylPart(w3HmBronze, 0.45, 0.45, 0.12, 6, side * 4.2, galleryFloorY + 0.85, -323.0, Math.PI * 0.5, 0);
    addBoxPart(w3HmStone, 1.6, 2.1, 0.35, side * 6.8, galleryFloorY + 1.05, -296.0);
    addBoxPart(w3HmBronze, 0.10, 0.95, 2.4, side * 1.4, galleryFloorY + 0.62, -274.5);
    addBoxPart(w3HmStone, 2.2, 1.45, 2.8, side * 6.2, galleryFloorY + 0.72, -329.5);
    addW3GroundedPost(w3HmBronze, 0.38, 0.24, galleryFloorY + 2.8, galleryFloorY, side * 12.8, -301.0);
    addBoxPart(w3HmBronze, 0.36, 0.06, 42.0, side * 2.6, galleryFloorY + 0.04, -301.0);
  }
  addBoxPart(w3HmWood, 2.6, 1.05, 1.15, -6.8, galleryFloorY + 0.52, -274.5);
  addBoxPart(w3HmBronze, 2.75, 0.12, 1.25, -6.8, galleryFloorY + 1.08, -274.5);

  addWave3Mesh(mGroup, w3HmStone, ctx.materials.stone);
  addWave3Mesh(mGroup, w3HmBronze, ctx.materials.bronze);
  addWave3Mesh(mGroup, w3HmWood, ctx.materials.darkWood);
  addWave3Mesh(mGroup, w3HmGlow, solarMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1088–1115): Open-Air 35mm Projection Booth, Reel Monument, Ticket Kiosk & Cinema Bleachers ---
  const w4HmStone: THREE.BufferGeometry[] = [];
  const w4HmBronze: THREE.BufferGeometry[] = [];
  const w4HmWood: THREE.BufferGeometry[] = [];
  const w4HmGlow: THREE.BufferGeometry[] = [];
  // 1088–1092: Open-air 35mm projection booth (mx, mz + 48), giant reel sculpture, darkroom bench, 4 lightboxes & retro ticket booth
  const pbX = mx;
  const pbZ = mz + 48;
  addW3Plinth(w4HmStone, 5.4, 4.2, galleryFloorY + 0.35, galleryFloorY, pbX, pbZ);
  addBoxPart(w4HmBronze, 4.4, 2.75, 3.2, pbX, galleryFloorY + 1.72, pbZ);
  addBoxPart(w4HmStone, 5.0, 0.24, 3.8, pbX, galleryFloorY + 3.12, pbZ);
  addBoxPart(w4HmGlow, 1.4, 0.45, 0.12, pbX, galleryFloorY + 2.25, pbZ - 1.62);
  addBoxPart(w4HmStone, 2.4, 0.72, 1.4, mx - 16, galleryFloorY + 0.36, mz + 44);
  addCylPart(w4HmBronze, 1.35, 1.35, 0.35, 6, mx - 16, galleryFloorY + 1.95, mz + 44, Math.PI * 0.5, 0);
  addBoxPart(w4HmWood, 3.4, 0.88, 1.15, mx - 28, galleryFloorY + 0.44, mz + 34);
  for (let t = -1; t <= 1; t++) addBoxPart(w4HmGlow, 0.78, 0.14, 0.65, mx - 28 + t * 1.05, galleryFloorY + 0.95, mz + 34);
  for (let k = 0; k < 4; k++) {
    const kx = mx + (k < 2 ? -18 + k * 7 : 11 + (k - 2) * 7);
    addBoxPart(w4HmBronze, 1.25, 2.25, 0.32, kx, galleryFloorY + 1.12, mz + 38);
    addBoxPart(w4HmGlow, 0.98, 1.65, 0.36, kx, galleryFloorY + 1.18, mz + 38);
  }
  const tbX = mx + 18;
  const tbZ = mz + 46;
  addCylPart(w4HmBronze, 1.25, 1.32, 2.45, 6, tbX, galleryFloorY + 1.22, tbZ);
  addConePart(w4HmStone, 1.65, 0.65, 6, tbX, galleryFloorY + 2.75, tbZ);
  addBoxPart(w4HmGlow, 0.85, 0.65, 0.12, tbX, galleryFloorY + 1.55, tbZ + 1.18);
  // 1093–1101: 6 acoustic fins, 8 pool spotlights, 4 timeline benches, camera tripod sculpture, negative light-table, 4 poster vitrines, sprocket screen, 3 bleachers & tape console
  for (let f = 0; f < 6; f++) addBoxPart(w4HmWood, 0.22, 3.4, 1.15, mx + (f < 3 ? -34 : 34), galleryFloorY + 1.7, mz + 16 + (f % 3) * 8);
  for (let s = 0; s < 8; s++) addCylPart(w4HmGlow, 0.16, 0.20, 0.18, 5, mx + (s < 4 ? -12 : 12), galleryFloorY + 0.10, mz - 24 + (s % 4) * 16);
  for (let b = 0; b < 4; b++) addBoxPart(w4HmWood, 2.6, 0.48, 0.68, mx + (b < 2 ? -12 : 12), galleryFloorY + 0.24, mz + 42 + (b % 2) * 6);
  addBoxPart(w4HmStone, 1.1, 0.65, 1.1, mx + 26, galleryFloorY + 0.32, mz + 36);
  addBoxPart(w4HmBronze, 0.72, 0.58, 1.15, mx + 26, galleryFloorY + 1.45, mz + 36);
  addBoxPart(w4HmWood, 1.8, 0.92, 0.95, mx - 32, galleryFloorY + 0.46, mz + 22);
  addBoxPart(w4HmGlow, 1.55, 0.08, 0.72, mx - 32, galleryFloorY + 0.96, mz + 22, 0, 0.22, 0);
  for (let p = 0; p < 4; p++) addBoxPart(w4HmBronze, 1.1, 2.1, 0.22, mx - 18 + p * 12, galleryFloorY + 1.05, mz + 54);
  addBoxPart(w4HmBronze, 8.2, 2.45, 0.24, mx - 28, galleryFloorY + 1.22, mz + 44);
  for (let bl = 0; bl < 3; bl++) addBoxPart(w4HmWood, 9.6, 0.42, 0.95, mx, galleryFloorY + 0.21 + bl * 0.42, mz + 38 + bl * 1.1);
  addBoxPart(w4HmBronze, 1.35, 0.92, 0.75, mx + 32, galleryFloorY + 0.46, mz + 22);
  // 1102–1115: 4 decade bollards, track-light arch, 2 vault cabinets, 4 planter cubes, clapperboard plinth, 6 floor strips, mobile cinema cart, 2 speaker columns, map stand, 2 wind-screens, film-can stack, 4 reed planters, 6 lanterns & title pylon
  for (let d = 0; d < 4; d++) addW3GroundedPost(w4HmBronze, 0.36, 0.36, galleryFloorY + 1.25, galleryFloorY, mx - 9 + d * 6, mz + 58);
  for (const s of [-1, 1]) addW3GroundedCol(w4HmBronze, 0.12, 0.14, galleryFloorY + 4.4, galleryFloorY, 5, mx + s * 6.5, mz + 44);
  addBoxPart(w4HmBronze, 13.8, 0.22, 0.28, mx, galleryFloorY + 4.4, mz + 44);
  for (const s of [-1, 1]) addBoxPart(w4HmBronze, 1.25, 1.95, 0.85, mx + s * 32, galleryFloorY + 0.98, mz + 10);
  for (const [px, pz] of [[-24, 52], [24, 52], [-24, -46], [24, -46]]) addBoxPart(w4HmStone, 1.25, 0.65, 1.25, mx + px, galleryFloorY + 0.32, mz + pz);
  addBoxPart(w4HmStone, 0.85, 0.95, 0.85, mx - 8, galleryFloorY + 0.48, mz + 52);
  addBoxPart(w4HmBronze, 0.65, 0.55, 0.12, mx - 8, galleryFloorY + 1.25, mz + 52);
  for (let f = 0; f < 6; f++) addBoxPart(w4HmGlow, 0.22, 0.06, 2.2, mx + (f < 3 ? -4.5 : 4.5), galleryFloorY + 0.04, mz + 44 + (f % 3) * 5.0);
  addBoxPart(w4HmWood, 1.65, 0.82, 0.95, tbX + 4.2, galleryFloorY + 0.52, tbZ);
  for (const s of [-1, 1]) addW3GroundedCol(w4HmBronze, 0.10, 0.12, galleryFloorY + 3.6, galleryFloorY, 5, mx + s * 8.2, mz + 36);
  addBoxPart(w4HmBronze, 0.82, 1.05, 0.48, mx + 6.5, galleryFloorY + 0.52, mz + 58);
  for (const s of [-1, 1]) addBoxPart(w4HmStone, 0.18, 2.2, 3.8, mx + 36, galleryFloorY + 1.1, mz + s * 14);
  for (let c = 0; c < 5; c++) addCylPart(w4HmBronze, 0.38, 0.38, 0.14, 6, mx - 12, galleryFloorY + 0.15 + c * 0.16, mz + 50);
  for (let p = 0; p < 4; p++) addBoxPart(w4HmStone, 0.85, 0.55, 2.8, mx - 36, galleryFloorY + 0.28, mz - 12 + p * 8);
  for (let l = 0; l < 6; l++) {
    const lx = mx + (l < 3 ? -22 : 22);
    const lz = mz + 30 + (l % 3) * 10;
    addW3GroundedCol(w4HmBronze, 0.06, 0.08, galleryFloorY + 2.8, galleryFloorY, 5, lx, lz);
    addBoxPart(w4HmGlow, 0.28, 0.45, 0.28, lx, galleryFloorY + 2.75, lz);
  }
  addBoxPart(w4HmBronze, 1.45, 4.6, 0.45, mx, galleryFloorY + 2.3, mz + 62);
  addBoxPart(w4HmGlow, 1.15, 3.8, 0.48, mx, galleryFloorY + 2.3, mz + 62);

  addWave3Mesh(mGroup, w4HmStone, ctx.materials.stone);
  addWave3Mesh(mGroup, w4HmBronze, ctx.materials.bronze);
  addWave3Mesh(mGroup, w4HmWood, ctx.materials.darkWood);
  addWave3Mesh(mGroup, w4HmGlow, solarMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1488–1515): E/W Archive Pavilions, 35mm Ribbon Arch, Projector Plinth & Gateway ---
  const w5HmStone: THREE.BufferGeometry[] = [];
  const w5HmBronze: THREE.BufferGeometry[] = [];
  const w5HmWood: THREE.BufferGeometry[] = [];
  const w5HmGlow: THREE.BufferGeometry[] = [];
  // 1488 & 1489: Outer Western Archive Pavilion & Outer Eastern Audio-Gallery Pavilion (mx ± 34, mz + 46)
  for (const s of [-1, 1]) {
    const px = mx + s * 34;
    const pz = mz + 46;
    addW3Plinth(w5HmStone, 5.4, 4.2, galleryFloorY + 0.32, galleryFloorY, px, pz);
    for (const [ox, oz] of [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]]) addW3GroundedCol(w5HmBronze, 0.10, 0.12, galleryFloorY + 3.05, galleryFloorY + 0.32, 5, px + ox, pz + oz);
    addBoxPart(w5HmStone, 5.8, 0.26, 4.6, px, galleryFloorY + 3.12, pz);
    addBoxPart(w5HmGlow, 4.8, 0.16, 0.14, px, galleryFloorY + 2.88, pz + 2.15);
  }
  // 1490–1497: 35mm Film-Strip Ribbon Arch, carbon-arc projector plinth, editing bench, 6 documentary-year pylons, 6 queue stanchions, bleacher acoustic hood, press-camera sculpture & microfilm desk
  for (const s of [-1, 1]) addW3GroundedPost(w5HmBronze, 0.65, 0.65, galleryFloorY + 4.8, galleryFloorY, mx + s * 5.8, mz + 56);
  addBoxPart(w5HmBronze, 13.0, 0.85, 0.68, mx, galleryFloorY + 4.8, mz + 56);
  addBoxPart(w5HmGlow, 10.6, 0.32, 0.74, mx, galleryFloorY + 4.8, mz + 56);
  addBoxPart(w5HmStone, 1.35, 0.85, 1.35, pbX - 6.2, galleryFloorY + 0.42, pbZ);
  addBoxPart(w5HmBronze, 0.85, 0.72, 1.05, pbX - 6.2, galleryFloorY + 1.22, pbZ);
  addBoxPart(w5HmWood, 3.2, 0.88, 1.05, mx - 34, galleryFloorY + 0.44, mz + 36);
  for (const s of [-1, 1]) addBoxPart(w5HmGlow, 0.75, 0.10, 0.62, mx - 34 + s * 0.82, galleryFloorY + 0.94, mz + 36);
  for (let p = 0; p < 6; p++) {
    const px = mx + (p < 3 ? -26 : 26);
    const pz = mz + 38 + (p % 3) * 10;
    addBoxPart(w5HmBronze, 0.48, 2.65, 0.48, px, galleryFloorY + 1.32, pz);
    addBoxPart(w5HmGlow, 0.52, 0.24, 0.52, px, galleryFloorY + 2.25, pz);
  }
  for (let q = 0; q < 6; q++) addW3GroundedCol(w5HmBronze, 0.05, 0.07, galleryFloorY + 1.05, galleryFloorY, 4, tbX - 3.6 + q * 1.4, tbZ + 3.2);
  addBoxPart(w5HmWood, 10.2, 0.22, 3.4, mx, galleryFloorY + 3.15, mz + 39.5, 0, -0.18, 0);
  addBoxPart(w5HmStone, 1.05, 0.82, 1.05, mx + 26, galleryFloorY + 0.41, mz + 48);
  addBoxPart(w5HmBronze, 0.68, 0.62, 0.78, mx + 26, galleryFloorY + 1.15, mz + 48);
  addBoxPart(w5HmBronze, 1.45, 0.95, 0.85, mx + 34, galleryFloorY + 0.48, mz + 36);
  addBoxPart(w5HmGlow, 0.78, 0.58, 0.12, mx + 34, galleryFloorY + 1.25, mz + 36);
  // 1498–1506: 6 stepping blocks, marquee sign, darkroom enlarger, 4 gallery benches, radio-desk plinth, 3 film trunks, 2 amber coping walls, Golden-Lotus trophy vitrine & dynamo stand
  for (let sb = 0; sb < 6; sb++) addBoxPart(w5HmStone, 1.45, 0.14, 0.95, mx - 20 + sb * 8, galleryFloorY + 0.07, mz + 60);
  addBoxPart(w5HmBronze, 2.8, 1.65, 0.34, tbX, galleryFloorY + 1.55, tbZ + 5.8);
  addBoxPart(w5HmGlow, 2.4, 1.15, 0.38, tbX, galleryFloorY + 1.55, tbZ + 5.8);
  addW3GroundedCol(w5HmBronze, 0.06, 0.08, galleryFloorY + 1.95, galleryFloorY + 0.88, 5, mx - 28, mz + 36.2);
  for (let gb = 0; gb < 4; gb++) addBoxPart(w5HmWood, 2.6, 0.48, 0.68, mx + (gb < 2 ? -14 : 14), galleryFloorY + 0.24, mz + 50 + (gb % 2) * 6);
  addBoxPart(w5HmWood, 1.45, 0.88, 0.82, mx + 34, galleryFloorY + 0.44, mz + 46);
  for (let tr = 0; tr < 3; tr++) addBoxPart(w5HmBronze, 0.95, 0.42, 0.68, pbX + 4.8, galleryFloorY + 0.21 + tr * 0.44, pbZ);
  for (const s of [-1, 1]) {
    addBoxPart(w5HmStone, 0.55, 0.72, 12.0, mx + s * 16, galleryFloorY + 0.36, mz + 62);
    addBoxPart(w5HmGlow, 0.58, 0.14, 11.4, mx + s * 16, galleryFloorY + 0.72, mz + 62);
  }
  addBoxPart(w5HmStone, 0.95, 1.05, 0.95, mx + 10, galleryFloorY + 0.52, mz + 54);
  addConePart(w5HmGlow, 0.28, 0.52, 5, mx + 10, galleryFloorY + 1.32, mz + 54);
  addBoxPart(w5HmBronze, 0.85, 0.95, 0.65, tbX + 6.4, galleryFloorY + 0.48, tbZ);
  // 1507–1515: Acoustic louver screen, contact-sheet table, 6 bollard uplights, concession cart, 2 pool weirs, 3 tripod easels, cinema-seat sculpture, 2 wayfinding totems & outer southern gateway frame
  addBoxPart(w5HmWood, 0.24, 2.45, 7.2, mx + 40, galleryFloorY + 1.22, mz + 46);
  addBoxPart(w5HmWood, 1.85, 0.88, 1.05, mx - 34, galleryFloorY + 0.44, mz + 46);
  addBoxPart(w5HmGlow, 1.45, 0.08, 0.78, mx - 34, galleryFloorY + 0.92, mz + 46);
  for (let bu = 0; bu < 6; bu++) {
    const bx = mx - 12.5 + bu * 5.0;
    addW3GroundedPost(w5HmBronze, 0.26, 0.26, galleryFloorY + 0.95, galleryFloorY, bx, mz + 65);
    addBoxPart(w5HmGlow, 0.28, 0.14, 0.28, bx, galleryFloorY + 0.98, mz + 65);
  }
  addBoxPart(w5HmWood, 1.65, 0.92, 0.88, tbX - 4.8, galleryFloorY + 0.46, tbZ);
  for (const s of [-1, 1]) addBoxPart(w5HmBronze, 1.85, 0.28, 0.42, mx + s * 12, galleryFloorY + 0.18, mz + 28);
  for (let te = 0; te < 3; te++) {
    const ex = mx - 24 + te * 3.8;
    addBoxPart(w5HmWood, 1.15, 1.65, 0.14, ex, galleryFloorY + 0.95, mz + 56, 0, -0.18, 0);
    addBoxPart(w5HmGlow, 0.88, 1.15, 0.18, ex, galleryFloorY + 1.02, mz + 56, 0, -0.18, 0);
  }
  addBoxPart(w5HmStone, 2.4, 0.42, 1.15, mx - 10, galleryFloorY + 0.21, mz + 56);
  for (let cs = -1; cs <= 1; cs++) addBoxPart(w5HmBronze, 0.58, 0.78, 0.58, mx - 10 + cs * 0.72, galleryFloorY + 0.81, mz + 56);
  for (const s of [-1, 1]) addBoxPart(w5HmBronze, 0.52, 2.85, 0.28, mx + s * 6.5, galleryFloorY + 1.42, mz + 63);
  for (const s of [-1, 1]) addW3GroundedPost(w5HmBronze, 0.85, 0.85, galleryFloorY + 5.2, galleryFloorY, mx + s * 6.8, mz + 68);
  addBoxPart(w5HmBronze, 15.2, 0.95, 0.92, mx, galleryFloorY + 5.2, mz + 68);
  addBoxPart(w5HmGlow, 12.8, 0.36, 0.96, mx, galleryFloorY + 5.2, mz + 68);

  addWave3Mesh(mGroup, w5HmStone, ctx.materials.stone);
  addWave3Mesh(mGroup, w5HmBronze, ctx.materials.bronze);
  addWave3Mesh(mGroup, w5HmWood, ctx.materials.darkWood);
  addWave3Mesh(mGroup, w5HmGlow, solarMat);

  // --- Wave 23 Real-Photo QC: Historical Memory Archival Lectern Plaque Stands ---
  const w23HmStone: THREE.BufferGeometry[] = [];
  const w23HmBronze: THREE.BufferGeometry[] = [];
  const w23HmWood: THREE.BufferGeometry[] = [];
  const w23HmGlow: THREE.BufferGeometry[] = [];
  const w23Lecterns: Array<[number, number, number]> = [
    [-3.6, -278.5, 0.18],
    [3.6, -278.5, -0.18],
    [-3.6, -291.5, 0.22],
    [3.6, -291.5, -0.22],
    [-3.6, -310.5, 0.22],
    [3.6, -310.5, -0.22],
    [-3.2, -325.8, 0.12],
    [3.2, -325.8, -0.12]
  ];
  for (const [w23Lx, w23Lz, w23Lry] of w23Lecterns) {
    const w23Ly = galleryFloorY + 0.08;
    // Stepped museum stone plinth + bronze pedestal column + collar + angled wood-and-bronze bezel lectern + amber backlit plate
    addBoxPart(w23HmStone, 0.64, 0.14, 0.56, w23Lx, w23Ly + 0.07, w23Lz, w23Lry);
    addBoxPart(w23HmStone, 0.46, 0.10, 0.42, w23Lx, w23Ly + 0.19, w23Lz, w23Lry);
    addCylPart(w23HmBronze, 0.09, 0.12, 0.78, 4, w23Lx, w23Ly + 0.62, w23Lz);
    addBoxPart(w23HmBronze, 0.28, 0.08, 0.24, w23Lx, w23Ly + 0.98, w23Lz, w23Lry);
    addBoxPart(w23HmWood, 0.86, 0.08, 0.54, w23Lx, w23Ly + 1.06, w23Lz, w23Lry, 0.62, 0);
    addBoxPart(w23HmBronze, 0.90, 0.04, 0.58, w23Lx, w23Ly + 1.09, w23Lz, w23Lry, 0.62, 0);
    addBoxPart(w23HmGlow, 0.74, 0.03, 0.42, w23Lx, w23Ly + 1.12, w23Lz, w23Lry, 0.62, 0);
    addBoxPart(w23HmBronze, 0.90, 0.06, 0.06, w23Lx - Math.sin(w23Lry) * 0.20, w23Ly + 1.24, w23Lz - Math.cos(w23Lry) * 0.20, w23Lry);
  }
  addWave3Mesh(mGroup, w23HmStone, ctx.materials.stone);
  addWave3Mesh(mGroup, w23HmBronze, ctx.materials.bronze);
  addWave3Mesh(mGroup, w23HmWood, ctx.materials.darkWood);
  addWave3Mesh(mGroup, w23HmGlow, solarMat);

  mGroup.add(
    plinthInst,
    steleFrame,
    ...stelePanels,
    new THREE.Mesh(mergeNormalized([...fgStoneParts, ...hmExpStone]), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized([...memSupportParts, ...hmExpBronze]), ctx.materials.bronze),
    new THREE.Mesh(mergeNormalized(hmExpWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(hmExpGlow), solarMat),
    sunDisc,
    memCrown
  );
  tagMotifIds(mGroup, ['HV-I04', 'HV-NEW-MB-10', 'HV-NEW-MN-12']);
  ctx.scene.add(mGroup);
  return { group: mGroup, filmMat, filmMats: variantMats };
}
