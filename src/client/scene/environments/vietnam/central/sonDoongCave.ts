import * as THREE from 'three';
import { applyVietnamPhotoTexture } from '../../../textures/vietnamPhotoPbrTextures';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from '../hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from '../mySonTayNguyenBuilder';
import {
  VietnamBuilderContext,
  clamp01,
  mulberry32,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createSteppedCorbelArchWallGeometry,
  createGableRoofGeometry,
  createBoatSaddleRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createChamTowerGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createSculptedDeityParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createChamReliefTympanumParts,
  createUAZ469JeepParts,
  createNhaMoFolkStatueParts,
  createUmbrellaPineParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createArtDecoReliefParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import {
  addBox,
  addCyl,
  addCone,
  addBatteredBox,
  createHeartGeometry,
  createHexCurvedRoofGeometry,
  createNhaRongGableWallsGeometry,
  colorizeForMerge,
  createVariableTubeGeometry,
  createShrubCardCluster,
  createNhaRongRoofSplitGeometries
} from './helpers';



export /**
 * 4. Hang Sơn Đoòng - Quảng Bình (365, -205): Cathedral-scale 115m wide x 65m tall vaulted
 *    limestone karst cavern dome breached by a collapsed Doline Skylight pouring bright
 *    Volumetric Sunbeams onto 14m cave jungle trees, 28m calcite stalagmite spires, and a turquoise cave lake.
 */
function buildSonDoongCave(
  ctx: VietnamBuilderContext,
  animatedUniforms: Array<{ uTime: { value: number } }>,
  foliageCanopyMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SonDoongCaveComplex';

  const cx = 395;
  const cz = -185;
  const floorY = ctx.getHeight(cx, cz); // 3.0m
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 52.0 });

  const rockParts: THREE.BufferGeometry[] = [];
  const mossRockParts: THREE.BufferGeometry[] = [];
  const calciteParts: THREE.BufferGeometry[] = [];
  const pearlParts: THREE.BufferGeometry[] = [];
  const gourWaterParts: THREE.BufferGeometry[] = [];
  const trunkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(88421);

  // 1. Continuous Sculpted Dark-Wet Limestone Cathedral Cavern Dome (DoubleSide, fog: false for true chiaroscuro!)
  //    with a dramatic overhanging cave roof vault curving smoothly into an irregular Doline skylight chimney!
  const shellAz = 40;
  const shellEl = 20;
  const portalAng = Math.PI * 0.88;
  const shellPositions: number[] = [];
  const shellUvs: number[] = [];
  const shellIndices: number[] = [];

  const getSonDoongShellPoint = (ang: number, v: number): { x: number; y: number; z: number; r: number } => {
    const baseY = floorY - 5.0 + v * 33.0;
    // Sweeping cathedral cave dome (33m-wide Doline opening at floorY + 28m, aligned cleanly to camera FOV!)
    const archCurve = Math.cos(v * Math.PI * 0.49);
    const baseR = 16.8 + 41.0 * Math.pow(Math.max(0, archCurve), 0.78);
    const dolineSkew = v * v * (0.20 * Math.cos(ang * 2.0 - 0.55) - 0.12 * Math.sin(ang * 3.0 + 0.75));
    const bump =
      2.6 * Math.sin(ang * 5.0 + v * 6.0) +
      1.6 * Math.cos(ang * 9.0 - v * 10.0) +
      1.0 * Math.sin(v * Math.PI * 8.0);
    const r = baseR * (1.0 + dolineSkew) + bump;
    const shiftX = v * v * 6.0;
    return { x: cx + shiftX + Math.cos(ang) * r, y: baseY, z: cz + Math.sin(ang) * r, r };
  };

  for (let iy = 0; iy <= shellEl; iy++) {
    const v = iy / shellEl; // 0 = floorY - 6m .. 1 = doline collar floorY + 66m
    for (let ix = 0; ix <= shellAz; ix++) {
      const u = ix / shellAz;
      const ang = u * Math.PI * 2;
      const pt = getSonDoongShellPoint(ang, v);
      shellPositions.push(pt.x, pt.y, pt.z);
      shellUvs.push(u * 12.0, v * 8.0);
    }
  }
  const stride = shellAz + 1;
  for (let iy = 0; iy < shellEl; iy++) {
    const vMid = (iy + 0.5) / shellEl;
    for (let ix = 0; ix < shellAz; ix++) {
      const angMid = ((ix + 0.5) / shellAz) * Math.PI * 2;
      const diffP = Math.abs(Math.atan2(Math.sin(angMid - portalAng), Math.cos(angMid - portalAng)));
      // Carve clean arched walk-in entrance portal on SW side (vMid < 0.34)
      const portalHalfAng = 0.22 * Math.sqrt(Math.max(0, 1.0 - Math.pow(vMid / 0.34, 2.0)));
      if (vMid < 0.34 && diffP < portalHalfAng) continue;

      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      shellIndices.push(a, c, b, b, c, d);
    }
  }
  const cavernShellGeo = new THREE.BufferGeometry();
  cavernShellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPositions, 3));
  cavernShellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shellUvs, 2));
  cavernShellGeo.setIndex(shellIndices);
  cavernShellGeo.computeVertexNormals();
  rockParts.push(cavernShellGeo);

  // Low jagged karst Doline lip (14m collar overlapping v=0.80..1.0 rim cleanly - zero sky sliver leak!)
  const chimneyGeo = new THREE.CylinderGeometry(17.4, 20.8, 14.0, 32, 10, true);
  const cPos = chimneyGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const dolineSkew = 0.20 * Math.cos(ang * 2.0 - 0.55) - 0.12 * Math.sin(ang * 3.0 + 0.75);
    const crag = 0.07 * Math.sin(ang * 11.0 + vy * 0.85) + 0.05 * Math.cos(ang * 7.0 - vy * 0.55);
    const strata = 1.0 + dolineSkew + crag + 0.06 * Math.sin(vy * 1.45);
    cPos.setXYZ(i, vx * strata, vy, vz * strata);
  }
  chimneyGeo.computeVertexNormals();
  chimneyGeo.translate(cx + 6.0, floorY + 28.2, cz);
  rockParts.push(chimneyGeo);

  // Solid sculpted karst limestone rim collar capping the Doline skylight aperture
  const dolineRimGeo = new THREE.TorusGeometry(17.6, 3.8, 8, 28);
  dolineRimGeo.rotateX(Math.PI * 0.5);
  dolineRimGeo.scale(1.0, 0.72, 1.0);
  dolineRimGeo.translate(cx + 6.0, floorY + 33.4, cz);
  rockParts.push(dolineRimGeo);

  // Crown of 22 sculpted rugged karst crags encircling the Doline sinkhole rim
  for (let kr = 0; kr < 22; kr++) {
    const ka = (kr / 22) * Math.PI * 2;
    const kDist = 17.4 + (rand() - 0.5) * 2.4;
    const kx = cx + 6.0 + Math.cos(ka) * kDist;
    const kz = cz + Math.sin(ka) * kDist;
    const kRock = createSculptedRockGeometry(4200 + kr * 17, 4.6, 5.2, 4.4, 2);
    kRock.translate(kx, floorY + 33.2, kz);
    rockParts.push(kRock);
  }

  // Hanging jungle vines anchored directly into the real Doline rim rock (no floating mid-air strips!)
  for (let v = 0; v < 28; v++) {
    const va = (v / 28) * Math.PI * 2 + rand() * 0.14;
    const vr = 16.4 + (rand() - 0.5) * 1.0;
    const vx = cx + 6.0 + Math.cos(va) * vr;
    const vz = cz + Math.sin(va) * vr;
    const vLen = 2.6 + rand() * 3.4;
    const vCard = new THREE.PlaneGeometry(1.4 + rand() * 0.9, vLen);
    vCard.rotateY(-va + Math.PI * 0.5);
    vCard.translate(vx, floorY + 32.2 - vLen * 0.42, vz);
    foliageParts.push(vCard);
  }

  // Authentic Sunlit Doline East Karst Cliff & Terraced Jungle Amphitheater (replaces floating leaf wall!)
  // Rising from floorY + 4m up to floorY + 34m on the far east side of the Doline so rainforest foliage roots into REAL rock!
  const dolineCliffTerraces: Array<[number, number, number, number, number, number]> = [
    [cx + 15.5, floorY + 4.8, cz - 7.0, 7.2, 6.2, 7.8],
    [cx + 16.5, floorY + 5.2, cz + 2.5, 7.8, 6.8, 8.2],
    [cx + 15.0, floorY + 4.5, cz + 11.0, 6.8, 5.8, 7.4],
    [cx + 21.0, floorY + 11.8, cz - 10.5, 7.6, 8.8, 7.8],
    [cx + 22.5, floorY + 13.5, cz - 1.5, 8.4, 10.2, 9.0],
    [cx + 21.5, floorY + 12.2, cz + 8.5, 7.8, 9.2, 8.4],
    [cx + 25.5, floorY + 21.0, cz - 6.0, 7.2, 10.5, 8.4],
    [cx + 26.0, floorY + 22.5, cz + 4.0, 7.6, 11.0, 8.8],
    [cx + 22.0, floorY + 28.5, cz - 1.0, 8.5, 7.2, 11.5]
  ];
  dolineCliffTerraces.forEach(([tx, ty, tz, sx, sy, sz], idx) => {
    const ledge = createSculptedRockGeometry(4600 + idx * 31, sx, sy, sz, 2);
    ledge.rotateY(idx * 0.72);
    ledge.translate(tx, ty, tz);
    mossRockParts.push(ledge);
    // Rooted tropical cliff scrub & canopy bursts directly anchored onto the sunlit limestone ledges
    for (let fc = 0; fc < 6; fc++) {
      const ca = (fc / 6) * Math.PI * 2 + idx * 0.9;
      const fPlane = new THREE.PlaneGeometry(4.2 + (fc % 2) * 1.4, 3.6 + (fc % 3) * 0.8);
      fPlane.rotateX((fc % 2 === 0 ? 1 : -1) * 0.34);
      fPlane.rotateY(ca);
      fPlane.translate(
        tx - sx * 0.25 + Math.cos(ca) * (sx * 0.32),
        ty + sy * 0.42 + (fc % 3) * 0.8,
        tz + Math.sin(ca) * (sz * 0.32)
      );
      foliageParts.push(fPlane);
    }
  });

  // Sculpted uneven dark wet rocky cavern floor spanning entire cave interior (irregular hash relief, zero zebra sine waves!)
  const caveFloorGeo = new THREE.CircleGeometry(55.0, 44, 0, Math.PI * 2);
  caveFloorGeo.rotateX(-Math.PI * 0.5);
  const fPos = caveFloorGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const r = Math.hypot(x, z);
    const poolDist = Math.hypot(x - 13.5, z - 9.5);
    const hash2 = (px: number, pz: number, seed: number): number => {
      const n = Math.sin(px * 127.1 + pz * 311.7 + seed * 74.7) * 43758.5453;
      return (n - Math.floor(n)) * 2.0 - 1.0;
    };
    const rough1 = hash2(Math.floor(x * 0.22), Math.floor(z * 0.22), 881) * 0.5 +
      hash2(Math.floor(x * 0.22 + 0.5), Math.floor(z * 0.22 + 0.5), 887) * 0.5;
    const rough2 = hash2(Math.floor(x * 0.65), Math.floor(z * 0.65), 913);
    const slopeUpEast = THREE.MathUtils.clamp((x + 16.0) / 36.0, 0, 1) * 2.4 * Math.max(0, 1.0 - Math.abs(z) / 28.0);
    const yDip = poolDist < 12.0
      ? -1.4
      : slopeUpEast + rough1 * 0.62 + rough2 * 0.24 + 0.16 * (1.0 - r / 55.0);
    fPos.setY(i, yDip);
  }
  caveFloorGeo.computeVertexNormals();
  caveFloorGeo.translate(cx, floorY + 0.14, cz);
  rockParts.push(caveFloorGeo);

  // Dramatic Jagged Cathedral Cave-Arch Silhouette Framing (multi-scale angular limestone buttresses & ragged overhang ribs)
  const archFrameSpecs: Array<[number, number, number, number, number, number]> = [
    // Left (North) dark rugged cave wall buttresses
    [cx - 21.0, floorY + 2.4, cz - 13.8, 5.2, 4.6, 5.2],
    [cx - 17.5, floorY + 5.8, cz - 15.8, 4.8, 5.8, 4.6],
    [cx - 20.0, floorY + 11.8, cz - 15.2, 6.2, 7.4, 5.8],
    [cx - 16.2, floorY + 17.5, cz - 13.4, 5.6, 6.2, 5.4],
    [cx - 19.2, floorY + 22.8, cz - 10.2, 6.4, 4.8, 6.2],
    // Right (South) dark jagged limestone monolith & overhanging cave shoulder
    [cx - 21.5, floorY + 2.8, cz + 13.2, 5.6, 5.2, 5.4],
    [cx - 16.8, floorY + 6.4, cz + 14.6, 5.2, 6.8, 5.0],
    [cx - 19.4, floorY + 12.6, cz + 14.8, 6.4, 7.6, 6.0],
    [cx - 15.4, floorY + 18.2, cz + 12.4, 5.8, 6.0, 5.2],
    [cx - 18.6, floorY + 23.0, cz + 9.6, 6.6, 4.6, 6.0],
    // Crown jagged limestone ceiling ribs framing the upper Doline opening
    [cx - 19.5, floorY + 26.2, cz - 4.2, 6.8, 4.0, 6.2],
    [cx - 18.8, floorY + 26.6, cz + 4.4, 6.6, 4.2, 6.2],
    [cx - 21.2, floorY + 25.0, cz + 0.2, 5.8, 3.6, 5.8],
    [cx - 23.2, floorY + 19.6, cz - 0.5, 5.8, 3.8, 12.2],
    // Seal far-left SW portal gap so bright outdoor terrain never leaks into cavern frame
    [cx - 14.0, floorY + 4.2, cz - 14.2, 5.8, 6.4, 5.4],
    // Foreground dark boulder shoulders on lower-left and lower-right framing the explorer path (widened cleanly outside central sightline)
    [cx - 23.2, floorY + 0.9, cz - 9.4, 3.8, 2.3, 3.6],
    [cx - 22.8, floorY + 1.2, cz + 8.8, 4.1, 2.6, 3.9]
  ];
  archFrameSpecs.forEach(([fx, fy, fz, sx, sy, sz], idx) => {
    const fRock = createSculptedRockGeometry(3100 + idx * 29, sx, sy, sz, 2);
    fRock.rotateY(idx * 0.65);
    fRock.rotateZ((idx % 2 === 0 ? 1 : -1) * 0.14);
    fRock.translate(fx, fy, fz);
    rockParts.push(fRock);
  });

  // Round 57 1:1 Real-Photo Upgrade (ref 22_hang_son_doong.jpg): 14 jagged dark karst stalactite fangs
  // hanging from the upper doline arch silhouette + 12 pale-limestone breakdown slabs in the dark foreground
  for (let df = 0; df < 14; df++) {
    const t = df / 13;
    const fz = cz - 10.5 + t * 21.0;
    const archH = Math.cos((t - 0.5) * Math.PI * 0.92);
    const fx = cx - 18.4 + Math.sin(df * 2.1) * 1.4;
    const fy = floorY + 18.8 + archH * 6.4;
    const fangH = 1.65 + (df % 3) * 0.95;
    const fang = createSculptedRockGeometry(3300 + df * 17, 0.52 + (df % 2) * 0.24, fangH, 0.48, 1);
    const fp = fang.attributes.position;
    for (let vi = 0; vi < fp.count; vi++) {
      const vy = fp.getY(vi);
      const u = clamp01((fangH - vy) / (fangH * 2.0)); // 0 at ceiling root .. 1 at tip
      const taper = 1.0 - u * 0.82;
      fp.setX(vi, fp.getX(vi) * taper);
      fp.setZ(vi, fp.getZ(vi) * taper);
    }
    fang.computeVertexNormals();
    fang.translate(fx, fy - fangH * 0.4, fz);
    rockParts.push(fang);
  }
  for (let rb = 0; rb < 12; rb++) {
    const rx = cx - 25.2 + (rb % 4) * 1.85 + Math.sin(rb * 2.3) * 0.5;
    let rz = cz - 5.2 + Math.floor(rb / 4) * 4.4 + Math.cos(rb * 1.9) * 1.1;
    // Keep the immediate foreground center camera-to-explorer sightline unobstructed
    if (Math.abs(rz - cz) < 2.6) {
      rz += rz >= cz ? 2.9 : -2.9;
    }
    const slab = createSculptedRockGeometry(3410 + rb * 23, 0.72 + (rb % 3) * 0.36, 0.42 + (rb % 2) * 0.20, 0.64 + (rb % 3) * 0.32, 2);
    slab.rotateY(rb * 1.15);
    slab.rotateZ((rb % 2 === 0 ? 1 : -1) * 0.18);
    slab.translate(rx, ctx.getHeight(rx, rz) + 0.16, rz);
    calciteParts.push(slab);
  }

  // Towering flanking dark limestone crags framing the SW cavern entrance portal
  for (const angOff of [-0.28, 0.28]) {
    const ang = portalAng + angOff;
    const px = cx + Math.cos(ang) * 51.0;
    const pz = cz + Math.sin(ang) * 51.0;
    const portalRock = createSculptedRockGeometry(1500 + angOff * 100, 11.5, 24.0, 11.0, 2);
    portalRock.translate(px, floorY + 6.5, pz);
    rockParts.push(portalRock);
  }

  // 42 Ceiling Stalactites rooted strictly into deep dark west/back vault (ZERO cones near Doline skylight!)
  for (let s = 0; s < 42; s++) {
    const a = (s / 42) * Math.PI * 2 + rand() * 0.08;
    const v = 0.36 + rand() * 0.16; // Deep lower-west vault well outside skylight sightline
    const pt = getSonDoongShellPoint(a, v);
    const sx = pt.x - Math.cos(a) * 0.6;
    const sz = pt.z - Math.sin(a) * 0.6;
    if (sx > cx - 10.0 || Math.hypot(sx - (cx + 6.0), sz - cz) < 28.0) continue;
    const drop = 2.0 + rand() * 2.8;
    addCone(calciteParts, 0.34 + rand() * 0.36, drop + 3.0, 7, sx, pt.y + 1.0 - drop * 0.5, sz, Math.PI, rand() * Math.PI);
  }

  // 3 Terraced Cream-Ochre Calcite Rimstone Gour Pools (FIXED: turquoise water assigned to cavePoolMat, NOT calciteParts!)
  for (const [gx, gz, gr] of [
    [cx - 10, cz - 14, 4.2],
    [cx - 16, cz - 22, 3.6],
    [cx - 24, cz - 18, 3.2]
  ]) {
    // 2 terraced ruffled rimstone calcite dams
    const rimOuter = new THREE.TorusGeometry(gr, 0.36, 5, 8);
    rimOuter.rotateX(Math.PI * 0.5);
    rimOuter.scale(1.12, 0.85, 0.92);
    rimOuter.translate(gx, floorY + 0.34, gz);
    calciteParts.push(rimOuter);
    const rimInner = new THREE.TorusGeometry(gr * 0.68, 0.24, 5, 8);
    rimInner.rotateX(Math.PI * 0.5);
    rimInner.translate(gx + 0.25, floorY + 0.54, gz - 0.15);
    calciteParts.push(rimInner);

    // Glowing turquoise water disks routed to cavePoolMat!
    const waterDisk = new THREE.CircleGeometry(gr * 0.95, 8);
    waterDisk.rotateX(-Math.PI * 0.5);
    waterDisk.scale(1.10, 1.0, 0.90);
    waterDisk.translate(gx, floorY + 0.38, gz);
    gourWaterParts.push(waterDisk);

    for (let p = 0; p < 5; p++) {
      const pearl = new THREE.SphereGeometry(0.18, 7, 6);
      pearl.translate(gx + (p - 2) * 0.55, floorY + 0.52, gz + (p % 2 === 0 ? 0.3 : -0.3));
      pearlParts.push(pearl);
    }
  }

  // 2. Massive 28m-tall Honey-Cream Fluted Calcite Stalagmite Spires deeply grounded
  const stalagmites = [
    { ox: -16.5, oz: -16.0, r: 4.0, h: 28.0 },
    { ox: 18.0, oz: -14.5, r: 4.4, h: 26.5 },
    { ox: 16.5, oz: 17.5, r: 3.8, h: 22.0 },
    { ox: -14.0, oz: 18.5, r: 3.5, h: 19.5 },
    { ox: 24.5, oz: 4.5, r: 3.4, h: 18.0 }
  ];
  stalagmites.forEach((st, idx) => {
    const sx = cx + st.ox;
    const sz = cz + st.oz;
    const gy = ctx.getHeight(sx, sz);
    const sinkBase = gy - 4.0;
    const spire = createSculptedRockGeometry(1700 + idx * 31, st.r, st.h * 0.62, st.r * 0.92, 2);
    spire.translate(sx, sinkBase + st.h * 0.45, sz);
    calciteParts.push(spire);

    const collar = createSculptedRockGeometry(1900 + idx * 19, st.r * 1.48, st.h * 0.24, st.r * 1.38, 2);
    collar.translate(sx, sinkBase + st.h * 0.16, sz);
    calciteParts.push(collar);
  });

  // 2.1 Authentic ~38m-tall "Bàn Tay Của Chàng" (Hand of Dog) Blunt Tapering Stalagmite Monolith (ref 22, 58)
  const hodX = cx - 22.0;
  const hodZ = cz - 12.0;
  const hodBase = createSculptedRockGeometry(3301, 7.6, 20.0, 7.2, 3);
  hodBase.translate(hodX, floorY + 10.0, hodZ);
  const hodShaft = createSculptedRockGeometry(3302, 5.2, 18.5, 4.8, 3);
  hodShaft.translate(hodX + 0.8, floorY + 24.5, hodZ + 0.6);
  const hodCrown = createSculptedRockGeometry(3303, 3.2, 8.0, 3.0, 2);
  hodCrown.translate(hodX + 1.5, floorY + 34.0, hodZ + 1.1);
  calciteParts.push(hodBase, hodShaft, hodCrown);

  // 2.2 "Bức Tường Việt Nam" (The Great Wall of Vietnam): Cascading Sculpted Calcite Flowstone Terraces
  //     (Broad overlapping horizontal travertine ledges - zero repeating vertical pipes or bulbous grid!)
  const wallZ = cz + 23.5;
  const numFlowTiers = 8;
  for (let t = 0; t < numFlowTiers; t++) {
    const frac = t / (numFlowTiers - 1);
    const ty = floorY + 2.2 + t * 4.2;
    const tz = wallZ - 4.0 + frac * 5.2;
    const tw = THREE.MathUtils.lerp(26.0, 16.5, frac);
    const td = 4.8 - frac * 0.9;
    const shelf = createSculptedRockGeometry(4450 + t * 17, tw * 0.54, 2.4, td * 0.58, 2);
    shelf.translate(cx, ty, tz);
    calciteParts.push(shelf);
    // Broad overlapping irregular calcite waterfall sheets (wide & flat, never bumpy sphere grids)
    for (let c = -1; c <= 1; c++) {
      const jitterX = (rand() - 0.5) * 2.2;
      const fx = cx + c * (tw * 0.28) + jitterX;
      const drape = createSculptedRockGeometry(4510 + t * 19 + c * 7, tw * 0.22, 3.2, 1.35, 2);
      drape.rotateY((rand() - 0.5) * 0.32);
      drape.translate(fx, ty - 1.5, tz - td * 0.30);
      calciteParts.push(drape);
    }
  }

  // Expedition ladder & safety rope mounted cleanly against the dark eastern flowstone cliff wall (never slicing through the sunlit Vườn Địa Đàng trees!)
  const metalParts: THREE.BufferGeometry[] = [];
  const ladX = cx + 19.5;
  const ladBotZ = wallZ - 6.8;
  const ladTopZ = wallZ - 1.5;
  const ladBotY = floorY + 0.4;
  const ladTopY = floorY + 26.5;
  const ladVec = new THREE.Vector3(0, ladTopY - ladBotY, ladTopZ - ladBotZ);
  const ladLen = ladVec.length();
  const ladTiltX = Math.atan2(ladTopZ - ladBotZ, ladTopY - ladBotY);
  const ladMidY = (ladBotY + ladTopY) * 0.5;
  const ladMidZ = (ladBotZ + ladTopZ) * 0.5;
  addCyl(metalParts, 0.045, 0.045, ladLen, 6, ladX - 0.45, ladMidY, ladMidZ, ladTiltX);
  addCyl(metalParts, 0.045, 0.045, ladLen, 6, ladX + 0.45, ladMidY, ladMidZ, ladTiltX);
  for (let r = 0; r < 48; r++) {
    const rf = (r + 0.5) / 48;
    const ry = THREE.MathUtils.lerp(ladBotY, ladTopY, rf);
    const rz = THREE.MathUtils.lerp(ladBotZ, ladTopZ, rf);
    addCyl(metalParts, 0.026, 0.026, 0.92, 6, ladX, ry, rz, 0, 0, Math.PI * 0.5);
  }
  addCyl(metalParts, 0.022, 0.022, ladLen + 1.2, 6, ladX + 0.95, ladMidY, ladMidZ, ladTiltX);

  // 2.3 Subterranean Expedition Campsite on Fine Sandy Beach Terrace beside Lake
  const sandParts: THREE.BufferGeometry[] = [];
  const campBaseX = cx + 8.5;
  const campBaseZ = cz - 11.0;
  addBox(sandParts, 22.0, 0.55, 16.0, campBaseX, floorY + 0.25, campBaseZ);

  const tentTops: Array<{ parts: THREE.BufferGeometry[]; color: string }> = [
    { parts: [], color: '#f26522' },
    { parts: [], color: '#1e3d59' },
    { parts: [], color: '#f5b041' },
    { parts: [], color: '#27ae60' }
  ];
  const tentConfigs = [
    { x: campBaseX - 5.5, z: campBaseZ - 3.5, yaw: 0.2 },
    { x: campBaseX + 0.5, z: campBaseZ - 4.2, yaw: -0.15 },
    { x: campBaseX + 6.2, z: campBaseZ - 3.2, yaw: 0.35 },
    { x: campBaseX + 0.8, z: campBaseZ + 3.2, yaw: Math.PI * 0.95 }
  ];
  const innerLanternParts: THREE.BufferGeometry[] = [];
  tentConfigs.forEach((tc, idx) => {
    const dome = new THREE.SphereGeometry(1.4, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    dome.scale(1.25, 1.05, 1.45);
    dome.rotateY(tc.yaw);
    dome.translate(tc.x, floorY + 0.5, tc.z);
    tentTops[idx].parts.push(dome);

    const innerLamp = new THREE.SphereGeometry(0.14, 8, 6);
    innerLamp.translate(tc.x, floorY + 0.85, tc.z);
    innerLanternParts.push(innerLamp);

    addBox(metalParts, 0.85, 0.48, 0.65, tc.x + 1.6, floorY + 0.72, tc.z + 0.4, tc.yaw);
  });

  // Expedition central table
  addBox(metalParts, 1.8, 0.08, 0.95, campBaseX - 2.5, floorY + 1.15, campBaseZ + 1.5);
  for (const tx of [-0.75, 0.75]) {
    for (const tz of [-0.38, 0.38]) {
      addCyl(metalParts, 0.03, 0.03, 0.65, 6, campBaseX - 2.5 + tx, floorY + 0.82, campBaseZ + 1.5 + tz);
    }
  }

  // FIX Floating kitchenCanopy: add 4 vertical corner frame poles + eave perimeter rails grounding it to sand terrace!
  const kCanX = campBaseX - 6.8;
  const kCanZ = campBaseZ + 2.5;
  const kCanY = floorY + 2.8;
  for (const kx of [-2.05, 2.05]) {
    for (const kz of [-1.75, 1.75]) {
      addCyl(metalParts, 0.045, 0.055, 2.55, 6, kCanX + kx, floorY + 1.52, kCanZ + kz);
    }
  }
  addBox(metalParts, 4.2, 0.06, 0.06, kCanX, kCanY - 0.08, kCanZ - 1.75);
  addBox(metalParts, 4.2, 0.06, 0.06, kCanX, kCanY - 0.08, kCanZ + 1.75);
  addBox(metalParts, 0.06, 0.06, 3.6, kCanX - 2.05, kCanY - 0.08, kCanZ);
  addBox(metalParts, 0.06, 0.06, 3.6, kCanX + 2.05, kCanY - 0.08, kCanZ);

  // 3. "Vườn Địa Đàng" (Garden of Edam) rugged jagged limestone collapse talus slope + genuine branching rainforest trees!
  const moundX = cx - 2.0;
  const moundZ = cz - 1.5;
  const moundGy = ctx.getHeight(moundX, moundZ);
  // Stepped jagged fractured collapse rock ramp sloping up from dark foreground into sunlit emerald Doline
  const coreSlabs: Array<[number, number, number, number, number, number]> = [
    [-11.5, -0.4, -1.5, 6.2, 2.4, 6.6],
    [-6.5, 0.4, 2.2, 7.4, 3.2, 7.2],
    [0, 1.4, 0, 10.5, 4.6, 10.0],
    [6.8, 2.2, -3.2, 8.2, 4.4, 7.4],
    [-2.4, 1.6, -5.2, 6.4, 3.8, 6.0],
    [4.5, 2.4, 4.6, 6.8, 4.2, 6.4],
    [-9.2, -0.6, -5.8, 5.8, 2.8, 5.4],
    [9.8, 3.6, 1.2, 7.6, 5.2, 7.8]
  ];
  coreSlabs.forEach(([ox, oy, oz, sx, sy, sz], idx) => {
    const slab = createSculptedRockGeometry(2110 + idx * 37, sx, sy, sz, 2);
    slab.rotateY(idx * 0.85);
    slab.translate(moundX + ox, moundGy + oy, moundZ + oz);
    if (ox < -7.5) rockParts.push(slab);
    else mossRockParts.push(slab);
  });

  // 75 Jagged Angular Collapse Rubble & Fractured Talus Rocks across foreground passage & Garden of Edam!
  for (let mb = 0; mb < 75; mb++) {
    const isForeground = mb < 26;
    let mx: number;
    let mz: number;
    if (isForeground) {
      // Foreground dark breakdown boulder field along the explorer entry ramp (keep central explorer sightline corridor clear!)
      mx = cx - 27.0 + rand() * 17.5;
      mz = cz + (rand() - 0.5) * 18.0;
      if (Math.abs(mz - cz) < 3.4 && mx < cx - 13.5) {
        mz += (mz >= cz ? 3.8 : -3.8);
      }
    } else {
      const ma = ((mb - 26) / 49) * Math.PI * 2 + rand() * 0.45;
      const md = mb < 50 ? 11.0 + rand() * 14.0 : 2.5 + rand() * 11.5;
      mx = moundX + Math.cos(ma) * md;
      mz = moundZ + Math.sin(ma) * md;
    }
    if (Math.hypot(mx - campBaseX, mz - campBaseZ) < 10.5) continue;
    const rx = isForeground ? 0.65 + rand() * 1.15 : 0.7 + rand() * 1.55;
    const ry = isForeground ? 0.38 + rand() * 0.82 : 0.5 + rand() * 1.25;
    const rz = isForeground ? 0.65 + rand() * 1.15 : 0.65 + rand() * 1.40;
    const mRock = createSculptedRockGeometry(2200 + mb * 19, rx, ry, rz, 2);
    mRock.rotateX((rand() - 0.5) * 0.65);
    mRock.rotateY(rand() * Math.PI * 2);
    const localDist = Math.hypot(mx - moundX, mz - moundZ);
    const baseRaise = isForeground ? 0.18 : (localDist < 10.0 ? 1.85 : 0.35);
    mRock.translate(mx, ctx.getHeight(mx, mz) + baseRaise, mz);
    if (isForeground && mx > cx - 18.5) {
      mossRockParts.push(mRock);
    } else if (isForeground || localDist > 11.5) {
      rockParts.push(mRock);
    } else {
      mossRockParts.push(mRock);
    }
  }
  // Round 76 (1:1 ref 22_hang_son_doong.jpg): Sunlit emerald mossy limestone ledges flanking the foreground explorer path
  for (const [lx, lz, lrx, lry, lrz, lseed] of [
    [cx - 19.5, cz - 4.8, 2.2, 0.85, 1.9, 6101],
    [cx - 18.8, cz + 4.9, 2.4, 0.92, 2.1, 6102],
    [cx - 15.2, cz - 5.6, 2.6, 1.05, 2.2, 6103],
    [cx - 14.6, cz + 5.4, 2.5, 1.02, 2.1, 6104],
    [cx - 11.8, cz - 3.9, 2.1, 0.95, 1.8, 6105],
    [cx - 11.2, cz + 4.1, 2.3, 0.98, 2.0, 6106]
  ] as const) {
    const ledge = createSculptedRockGeometry(lseed, lrx, lry, lrz, 2);
    ledge.translate(lx, ctx.getHeight(lx, lz) + lry * 0.42, lz);
    mossRockParts.push(ledge);
  }

  // 3 Grounded Oxalis Expedition Explorers with High-Vis Hard-Hats, Crimson Trekking Jackets, Dark Packs & Warm Ground Headlamp Pools
  const explorerParts: THREE.BufferGeometry[] = [];
  const explorerHelmetParts: THREE.BufferGeometry[] = [];
  const explorerJacketParts: THREE.BufferGeometry[] = [];
  const explorerGlowSpots: Array<[number, number, number]> = [
    [cx - 17.8, floorY + 1.15, cz - 1.6],
    [cx - 14.5, floorY + 1.55, cz + 0.5],
    [cx - 11.4, floorY + 2.05, cz - 0.8]
  ];
  for (const [ex, ey, ez] of explorerGlowSpots) {
    // Realistic human-scale caver with tapered boots/legs, sculpted jacket torso, expedition pack, helmet & warm headlamp LED
    addCyl(explorerParts, 0.068, 0.082, 0.74, 6, ex, ey + 0.37, ez - 0.085);
    addCyl(explorerParts, 0.068, 0.082, 0.74, 6, ex, ey + 0.37, ez + 0.085);
    addCyl(explorerJacketParts, 0.16, 0.135, 0.56, 7, ex, ey + 1.02, ez);
    // Natural expedition arms holding trekking stance
    addCyl(explorerJacketParts, 0.048, 0.055, 0.46, 5, ex + 0.04, ey + 1.00, ez - 0.19, 0.18, 0, -0.14);
    addCyl(explorerJacketParts, 0.048, 0.055, 0.46, 5, ex + 0.04, ey + 1.00, ez + 0.19, -0.18, 0, -0.14);
    addBox(explorerParts, 0.18, 0.46, 0.28, ex - 0.18, ey + 1.05, ez); // expedition pack
    const head = new THREE.SphereGeometry(0.11, 7, 6);
    head.translate(ex, ey + 1.41, ez);
    explorerParts.push(head);
    const helmet = new THREE.SphereGeometry(0.14, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
    helmet.translate(ex, ey + 1.45, ez);
    explorerHelmetParts.push(helmet);
    // Crisp tiny warm golden headlamp LED point (never oversized!)
    const headlamp = new THREE.SphereGeometry(0.055, 6, 5);
    headlamp.translate(ex + 0.13, ey + 1.48, ez);
    innerLanternParts.push(headlamp);
  }
  const explorerSilhouetteMesh = new THREE.Mesh(mergeNormalized(explorerParts), ctx.materials.darkVoid);
  explorerSilhouetteMesh.castShadow = false;
  const explorerJacketMesh = new THREE.Mesh(mergeNormalized(explorerJacketParts), ctx.materials.crimsonLacquer);
  explorerJacketMesh.castShadow = false;
  const explorerHelmetMesh = new THREE.Mesh(mergeNormalized(explorerHelmetParts), ctx.materials.gold);
  explorerHelmetMesh.castShadow = false;
  group.add(explorerSilhouetteMesh, explorerJacketMesh, explorerHelmetMesh);

  // Round 109: Removed artificial glaring white additive pancake discs beneath explorer boots;
  // cavers now stand naturally grounded on the dark Sơn Đoòng breakdown gravel with crisp golden headlamp points!

  // Helper to emit rich, scaled, non-clamped botanical leaf-card spray anchored right onto branch tips
  const appendSdCanopySpray = (bx: number, by: number, bz: number, radius: number, seed: number) => {
    const cardCount = 10;
    for (let c = 0; c < cardCount; c++) {
      const ca = (c / cardCount) * Math.PI * 2 + seed * 0.7;
      const dist = (c % 3) * radius * 0.24;
      const cardW = radius * (0.95 + (c % 2) * 0.35);
      const cardH = radius * (0.78 + (c % 3) * 0.22);
      const card = new THREE.PlaneGeometry(cardW, cardH);
      card.rotateX((c % 2 === 0 ? 1 : -1) * (0.35 + (c % 3) * 0.22));
      card.rotateZ(((c % 5) - 2) * 0.22);
      card.rotateY(ca);
      card.translate(
        bx + Math.cos(ca) * dist,
        by + ((c % 3) - 1) * radius * 0.22,
        bz + Math.sin(ca) * dist
      );
      foliageParts.push(card);
    }
  };

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + rand() * 0.3;
    const dist = 2.0 + rand() * 16.5;
    const fx = moundX + Math.cos(a) * dist;
    const fz = moundZ + Math.sin(a) * dist;
    if (Math.hypot(fx - campBaseX, fz - campBaseZ) < 9.8) continue;
    const fy = ctx.getHeight(fx, fz) + (dist < 10.5 ? 2.1 : 0.15);
    const sc = 1.1 + rand() * 0.85;

    if (i % 3 === 0) {
      // Keep central POI 24 sightline corridor clear of tall vertical trunks so the Doline skylight frames cleanly!
      if (Math.abs(fz - cz) < 6.2 && fx < cx + 5.5) continue;
      // Rainforest jungle trees with REAL angled boughs & fuller "Garden of Edam" botanical leaf sprays
      const treeH = 12.5 + rand() * 5.5;
      const leanX = Math.cos(a + 0.5) * 0.85;
      const leanZ = Math.sin(a + 0.5) * 0.85;
      const topX = fx + leanX;
      const topY = fy + treeH;
      const topZ = fz + leanZ;
      addCyl(trunkParts, 0.22, 0.44, treeH + 2.4, 7, fx + leanX * 0.45, fy + treeH * 0.5 - 1.2, fz + leanZ * 0.45, leanZ * 0.04, 0, -leanX * 0.04);
      for (let b = 0; b < 3; b++) {
        const ba = (b / 3) * Math.PI * 2 + a;
        addCyl(
          trunkParts,
          0.09,
          0.22,
          1.4,
          5,
          fx + Math.cos(ba) * 0.20,
          fy - 0.20,
          fz + Math.sin(ba) * 0.20,
          Math.sin(ba) * 0.26,
          0,
          -Math.cos(ba) * 0.26
        );
      }
      // 4 visible upward-sweeping organic boughs oriented with exact Quaternion (ZERO horizontal telephone-pole bars!)
      const upVec = new THREE.Vector3(0, 1, 0);
      for (let br = 0; br < 4; br++) {
        const brAng = (br / 4) * Math.PI * 2 + rand() * 0.7;
        const brStartY = fy + treeH * (0.58 + (br % 2) * 0.14);
        const brLen = (2.3 + rand() * 1.1) * sc;
        const tipX = topX + Math.cos(brAng) * brLen;
        const tipY = brStartY + 2.3 + rand() * 1.3;
        const tipZ = topZ + Math.sin(brAng) * brLen;
        const startPt = new THREE.Vector3(topX, brStartY, topZ);
        const endPt = new THREE.Vector3(tipX, tipY, tipZ);
        const dir = new THREE.Vector3().subVectors(endPt, startPt);
        const bMag = Math.max(0.1, dir.length());
        const bCyl = new THREE.CylinderGeometry(0.07, 0.15, bMag, 5);
        bCyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(upVec, dir.normalize()));
        bCyl.translate((startPt.x + endPt.x) * 0.5, (startPt.y + endPt.y) * 0.5, (startPt.z + endPt.z) * 0.5);
        trunkParts.push(bCyl);
        appendSdCanopySpray(tipX, tipY, tipZ, 2.45 * sc, i * 13 + br);
      }
      // Fuller emerald rainforest crown apex + mid-trunk understory collar cloaking bare trunks
      appendSdCanopySpray(topX, topY + 0.5, topZ, 2.85 * sc, i * 17);
      appendSdCanopySpray(fx + leanX * 0.55, fy + treeH * 0.52, fz + leanZ * 0.55, 1.95 * sc, i * 29);
    } else if (i % 3 === 1) {
      // Round 109: Keep central explorer path & mossy mound crest free of bare vertical foreground banana poles!
      if (Math.abs(fz - cz) < 6.4 && fx < cx + 4.5) continue;
      // Wild Banana Clusters (*Chuối rừng*) with broad arched tropical fronds!
      addCyl(trunkParts, 0.12, 0.18, 2.4 * sc, 6, fx, fy + 1.1 * sc, fz);
      for (let bf = 0; bf < 6; bf++) {
        const ba = (bf / 6) * Math.PI * 2 + rand() * 0.25;
        const frond = new THREE.PlaneGeometry(0.95 * sc, 3.2 * sc, 1, 4);
        const fPos = frond.attributes.position;
        for (let k = 0; k < fPos.count; k++) {
          const ly = fPos.getY(k) + 1.6 * sc; // 0 .. 3.2*sc
          const t = ly / (3.2 * sc);
          fPos.setY(k, Math.sin(t * Math.PI * 0.65) * 1.4 * sc);
          fPos.setZ(k, ly * 0.88);
        }
        frond.computeVertexNormals();
        frond.rotateY(ba);
        frond.translate(fx, fy + 2.1 * sc, fz);
        foliageParts.push(frond);
      }
    } else {
      // Dense cave ferns (true ground fern rosette, rooted onto rock)
      appendSdCanopySpray(fx, fy + 0.35, fz, 1.55 * sc, i * 7);
    }
  }
  // Round 109: Lush trailing tropical fern & hanging canopy drapery framing the upper foreground cave-mouth arch & mossy talus shoulders
  const caveArchFoliageSpots: Array<[number, number, number, number]> = [
    // Left & right upper cavern mouth draping foliage softening the dark faceted limestone overhang
    [cx - 17.2, floorY + 13.8, cz - 10.6, 2.6],
    [cx - 14.8, floorY + 15.2, cz - 7.8, 2.4],
    [cx - 16.5, floorY + 14.4, cz + 10.4, 2.7],
    [cx - 13.8, floorY + 15.6, cz + 7.6, 2.5],
    // Foreground left & right mossy boulder shoulder ferns grounding the cavern entrance
    [cx - 19.6, floorY + 2.2, cz - 7.4, 2.2],
    [cx - 18.8, floorY + 2.4, cz + 6.8, 2.3],
    [cx - 13.2, floorY + 3.4, cz - 6.8, 2.4],
    [cx - 12.6, floorY + 3.2, cz + 6.4, 2.4]
  ];
  caveArchFoliageSpots.forEach(([ax, ay, az, ar], idx) => {
    appendSdCanopySpray(ax, ay, az, ar, 9800 + idx * 19);
  });

  // 4. Glowing Turquoise Underground Cave Lake in sculpted stone basin
  const poolX = cx + 13.5;
  const poolZ = cz + 9.5;
  const poolBaseY = ctx.getHeight(poolX, poolZ);
  const poolRim = new THREE.TorusGeometry(11.5, 1.35, 6, 18);
  poolRim.rotateX(Math.PI * 0.5);
  poolRim.scale(1.18, 0.65, 0.92);
  poolRim.translate(poolX, poolBaseY + 0.25, poolZ);
  calciteParts.push(poolRim);

  const poolDisk = new THREE.CircleGeometry(11.4, 20);
  poolDisk.rotateX(-Math.PI * 0.5);
  poolDisk.scale(1.16, 1.0, 0.9);
  poolDisk.translate(poolX, poolBaseY + 0.45, poolZ);
  gourWaterParts.push(poolDisk);

  const cavePoolMat = new THREE.MeshStandardMaterial({
    color: '#0e857a',
    roughness: 0.12,
    metalness: 0.25
  });
  ctx.extraMaterials.push(cavePoolMat);
  // FIX SD-03: True Cave Chiaroscuro (fog: false, envMapIntensity: 0.015!) - crisp wet fractured cave rock framing bright doline!
  const darkCaveRockMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#3c403e',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(4.2, 4.2),
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.015,
      fog: false,
      side: THREE.DoubleSide
    }),
    'caveStalactite',
    { repeatX: 4, repeatY: 4, bumpScale: 0.45 }
  );
  darkCaveRockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCaveWorldPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vCaveWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vCaveWorldPos;
float caveHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float caveNoise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = caveHash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = caveHash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = caveHash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = caveHash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = caveHash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = caveHash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = caveHash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = caveHash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}
float caveFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * caveNoise3D(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // TRUE LINEAR SPACE COLORS (remember: 0.015 linear = ~#202120 sRGB under sunlit AgX!)
         float strata = caveFbm(vec3(vCaveWorldPos.x * 0.12, vCaveWorldPos.y * 0.34, vCaveWorldPos.z * 0.12));
         float streak = caveFbm(vCaveWorldPos * 0.24 + vec3(13.7, 4.2, 8.9));
         float micro = caveFbm(vCaveWorldPos * 1.45);
         float dSkylight = length(vCaveWorldPos.xz - vec2(401.0, -185.0));
         float rimGlow = (1.0 - smoothstep(11.0, 32.0, dSkylight)) * smoothstep(14.0, 34.0, vCaveWorldPos.y);
         vec3 wetBlack = vec3(0.003, 0.0035, 0.0035);
         vec3 darkSlate = vec3(0.032, 0.031, 0.026);
         vec3 caveCol = mix(wetBlack, darkSlate, smoothstep(0.25, 0.78, strata) * (0.35 + 0.65 * rimGlow)) * (0.65 + 0.35 * micro);
         float mossBand = smoothstep(20.0, 33.5, vCaveWorldPos.y) * smoothstep(0.30, 0.72, streak);
         vec3 dolineMoss = mix(vec3(0.022, 0.068, 0.008), vec3(0.065, 0.145, 0.018), micro);
         // Floor / foreground boulders stay deep dark obsidian basalt, rising into sunlit emerald Hố Sụt cliffs above 18m!
         float sunSplash = 1.0 - smoothstep(5.0, 22.0, dSkylight);
         vec3 floorDark = mix(vec3(0.0018, 0.0020, 0.0020), vec3(0.011, 0.010, 0.008), (strata * 0.75 + micro * 0.25) * (0.25 + 0.75 * sunSplash));
         float texGrain = clamp(0.42 + dot(diffuseColor.rgb, vec3(0.55, 0.95, 0.35)), 0.32, 1.38);
         vec3 litRim = mix(caveCol, dolineMoss, mossBand * 0.85) * texGrain;
         float showLitRim = max(float(!gl_FrontFacing), smoothstep(18.0, 31.0, vCaveWorldPos.y));
         diffuseColor.rgb = mix(floorDark * texGrain, litRim, showLitRim);`
      );
  };
  // Patchy wet dark cave rock + vibrant deep-to-bright emerald moss in LINEAR RGB (0% pale pastel wash!)
  const sunlitMossMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(3.0, 3.0),
    roughnessMap: ctx.pbr.granite.roughnessMap,
    roughness: 0.94,
    metalness: 0.01,
    envMapIntensity: 0.03,
    fog: false
  });
  sunlitMossMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMossWorldPos;\nvarying vec3 vMossWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vMossWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vMossWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vMossWorldPos;
         varying vec3 vMossWorldNormal;
         float mossHash(vec3 p) {
           p = fract(p * 0.3183099 + 0.1);
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float mossNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(mossHash(i + vec3(0,0,0)), mossHash(i + vec3(1,0,0)), f.x),
                 mix(mossHash(i + vec3(0,1,0)), mossHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(mossHash(i + vec3(0,0,1)), mossHash(i + vec3(1,0,1)), f.x),
                 mix(mossHash(i + vec3(0,1,1)), mossHash(i + vec3(1,1,1)), f.x), f.y), f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 mp = vMossWorldPos;
         float n1 = mossNoise(mp * 0.85);
         float n2 = mossNoise(mp * 2.6 + vec3(11.3, 4.7, 8.2));
         float n3 = mossNoise(mp * 7.2 + vec3(3.1, 19.4, 2.5));
         float fbm = n1 * 0.44 + n2 * 0.36 + n3 * 0.20;
         float crevice = smoothstep(0.24, 0.72, n2 * 0.55 + n3 * 0.45);
         float upSlope = smoothstep(0.45, 0.88, vMossWorldNormal.y);
         float dCenter = length(mp.xz - vec2(398.0, -185.0));
         float sunSpot = 1.0 - smoothstep(5.0, 22.0, dCenter);
         // True LINEAR RGB values for dramatic chiaroscuro: obsidian-dark foreground rock vs sunlit bright Doline cliff & emerald moss!
         vec3 wetCaveBasalt = vec3(0.0025, 0.0028, 0.0030);
         vec3 shadedLimestone = vec3(0.036, 0.035, 0.030);
         vec3 sunlitCliffLimestone = vec3(0.32, 0.34, 0.28);
         vec3 deepMoss = vec3(0.015, 0.055, 0.006);
         vec3 emeraldMoss = vec3(0.15, 0.36, 0.025);
         float cliffSun = smoothstep(7.0, 24.0, mp.y) * smoothstep(402.0, 418.0, mp.x);
         vec3 rockTone = mix(shadedLimestone, sunlitCliffLimestone, cliffSun * (0.55 + 0.45 * n1));
         vec3 baseRock = mix(wetCaveBasalt, rockTone, fbm * (0.42 + 0.58 * max(sunSpot, cliffSun))) * (0.38 + 0.62 * crevice);
         vec3 mossCol = mix(deepMoss, emeraldMoss, smoothstep(0.25, 0.72, fbm) * max(sunSpot, cliffSun)) * (0.64 + 0.36 * n3);
         float mossMask = clamp((upSlope * 0.80 + (fbm - 0.46) * 0.88) * (0.18 + 0.82 * max(sunSpot, cliffSun)), 0.0, 0.94);
         diffuseColor.rgb = mix(baseRock, mossCol, mossMask);`
      );
  };
  // Sunlit bright moss rock material adds emissive bounce inside the Doline sun-splash so the cliff glows like daylight!
  sunlitMossMat.emissive = new THREE.Color('#000000');
  sunlitMossMat.onBeforeCompile = ((origCompile) => (shader, renderer) => {
    origCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float dCliffGlow = smoothstep(11.0, 27.0, vMossWorldPos.y) * smoothstep(404.0, 420.0, vMossWorldPos.x);
       float dMossSun = (1.0 - smoothstep(4.0, 17.0, length(vMossWorldPos.xz - vec2(396.0, -185.0)))) * smoothstep(0.35, 0.85, vMossWorldNormal.y);
       totalEmissiveRadiance += diffuseColor.rgb * (dCliffGlow * 0.82 + dMossSun * 0.32);`
    );
  })(sunlitMossMat.onBeforeCompile);
  // Damp dark mineral travertine/calcite inside cave (linear dark tone, fog: false, low env reflection!)
  const calciteMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#4c463d',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(1.8, 1.8),
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.03,
      fog: false
    }),
    'caveStalactite',
    { repeatX: 2, repeatY: 2, bumpScale: 0.34 }
  );
  const pearlMat = ctx.materials.whitePlaster;
  ctx.extraMaterials.push(darkCaveRockMat, sunlitMossMat, calciteMat);

  // 5. Delicate Translucent Golden Sunbeam Shafts (narrower & soft alpha so cave stays crystal-clear dark!)
  const sunbeamUniforms = {
    uTime: { value: 0.0 }
  };
  animatedUniforms.push(sunbeamUniforms);

  const shaftParts: THREE.BufferGeometry[] = [];
  const shaftOffsets = [
    { ox: 2.0, oz: -1.0, rTop: 6.5, rBot: 11.5, h: 52.0 },
    { ox: 7.5, oz: 2.5, rTop: 4.5, rBot: 8.5, h: 50.0 }
  ];
  for (const s of shaftOffsets) {
    const cyl = new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 16, 1, true);
    cyl.translate(0, s.h * 0.5, 0);
    cyl.rotateZ(-0.22);
    cyl.rotateX(0.12);
    cyl.translate(cx + s.ox, floorY + 0.4, cz + s.oz);
    shaftParts.push(cyl);
  }

  const sunbeamMat = new THREE.ShaderMaterial({
    uniforms: sunbeamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        float rim = pow(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 2.2);
        float vertFade = smoothstep(0.05, 0.35, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
        float shimmer = 0.84 + 0.16 * sin(vUv.x * 10.0 + vUv.y * 8.0 - uTime * 1.1);
        vec3 beamCol = mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 0.85, 0.56), vUv.y);
        float alpha = clamp(rim * vertFade * shimmer * 0.020, 0.0, 0.038);
        gl_FragColor = vec4(beamCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(sunbeamMat);

  // Dedicated fog-free cave interior bark & foliage materials so indoor rainforest keeps deep crisp contrast!
  const sdTrunkMat = new THREE.MeshStandardMaterial({
    color: '#483424',
    map: ctx.materials.bark.map,
    normalMap: ctx.materials.bark.normalMap,
    roughness: 0.90,
    fog: false
  });
  const sdFoliageMat = new THREE.MeshStandardMaterial({
    color: '#46842e',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    roughness: 0.84,
    side: THREE.DoubleSide,
    fog: false
  });
  ctx.extraMaterials.push(sdTrunkMat, sdFoliageMat);

  const rockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(rockParts), 2.4), darkCaveRockMat);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  const mossRockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(mossRockParts), 3.2), sunlitMossMat);
  mossRockMesh.castShadow = true;
  mossRockMesh.receiveShadow = true;

  const calciteMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(calciteParts), 4.0), calciteMat);
  calciteMesh.castShadow = true;
  calciteMesh.receiveShadow = true;

  const pearlMesh = new THREE.Mesh(mergeNormalized(pearlParts), pearlMat);

  const trunkMesh = new THREE.Mesh(mergeNormalized(trunkParts), sdTrunkMat);
  trunkMesh.castShadow = true;

  const foliageMesh = new THREE.Mesh(mergeNormalized(foliageParts), sdFoliageMat);
  foliageMesh.castShadow = true;

  const poolMesh = new THREE.Mesh(mergeNormalized(gourWaterParts), cavePoolMat);
  poolMesh.name = 'SonDoongReflectionPool';

  const sunbeamMesh = new THREE.Mesh(mergeNormalized(shaftParts), sunbeamMat);
  sunbeamMesh.name = 'SonDoongVolumetricSunbeams';

  group.add(rockMesh, mossRockMesh, calciteMesh, pearlMesh, trunkMesh, foliageMesh, poolMesh, sunbeamMesh);

  if (sandParts.length > 0) {
    const sandMat = new THREE.MeshStandardMaterial({
      color: '#c8ad7f',
      roughness: 0.94,
      metalness: 0.05
    });
    ctx.extraMaterials.push(sandMat);
    const sandMesh = new THREE.Mesh(mergeNormalized(sandParts), sandMat);
    sandMesh.receiveShadow = true;
    group.add(sandMesh);
  }

  if (metalParts.length > 0) {
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#cfd8dc',
      metalness: 0.88,
      roughness: 0.24
    });
    ctx.extraMaterials.push(metalMat);
    const metalMesh = new THREE.Mesh(mergeNormalized(metalParts), metalMat);
    metalMesh.castShadow = true;
    group.add(metalMesh);
  }

  for (const tt of tentTops) {
    if (tt.parts.length > 0) {
      const tentMat = new THREE.MeshStandardMaterial({
        color: tt.color,
        transparent: true,
        opacity: 0.78,
        roughness: 0.48,
        metalness: 0.06,
        side: THREE.DoubleSide
      });
      ctx.extraMaterials.push(tentMat);
      const tentMesh = new THREE.Mesh(mergeNormalized(tt.parts), tentMat);
      tentMesh.castShadow = true;
      group.add(tentMesh);
    }
  }
  // Rào Thương Subterranean Emerald River Strip + Grounded Camp Kitchen Canopy Shelter
  // + Items 169–175, 184: Vườn Địa Đàng extra jungle palms, Bức Tường Việt Nam stepped flowstone cliff wall & ladder,
  //   Hồ Nước Ngầm wet sandbar, Ngọc Động cave pearl nests, Thạch Nhũ drapery curtains & Doline mist pool!
  const riverGeo = new THREE.PlaneGeometry(5.5, 52.0);
  riverGeo.rotateX(-Math.PI * 0.5);
  riverGeo.rotateY(0.28);
  riverGeo.translate(cx + 21.0, floorY + 0.14, cz);
  const kitchenCanopy = new THREE.BoxGeometry(4.4, 0.12, 3.8);
  kitchenCanopy.translate(kCanX, kCanY, kCanZ);
  const riverStrip = new THREE.Mesh(riverGeo, cavePoolMat);
  const kitchenMesh = new THREE.Mesh(kitchenCanopy, ctx.materials.darkRoof);
  group.add(riverStrip, kitchenMesh);

  // Bức Tường Việt Nam (Great Wall of Vietnam) rear sculpted travertine buttresses at far end (cz - 34)
  const greatWallParts: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 4; tier++) {
    const tierW = (24.0 - tier * 2.5) * 0.5;
    const tierD = (6.0 - tier * 0.8) * 0.5;
    const shelfRock = createSculptedRockGeometry(3801 + tier * 23, tierW, 2.6, tierD, 2);
    shelfRock.translate(cx, floorY + 2.1 + tier * 3.8, cz - 34.0 - tier * 1.4);
    greatWallParts.push(shelfRock);
  }
  // Sculpted Thạch Nhũ drapery buttresses along deep side cavern walls (zero raw cylinders!)
  for (const [idxD, dx] of [-34.0, 34.0].entries()) {
    const curtain = createSculptedRockGeometry(3820 + idxD * 17, 1.9, 8.6, 1.8, 2);
    curtain.translate(cx + dx, floorY + 11.5, cz - 10.0);
    greatWallParts.push(curtain);
  }
  const gwMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(greatWallParts), 3.6), calciteMat);
  gwMesh.castShadow = false;
  gwMesh.receiveShadow = true;
  group.add(gwMesh);

  // Vườn Địa Đàng extra subterranean fern/palm frond clusters inside Doline 1
  const appendSdFernSpray = (out: THREE.BufferGeometry[], fx: number, fy: number, fz: number, rad: number, h: number) => {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + (fx + fz) * 0.17;
      const frond = new THREE.PlaneGeometry(rad * 0.72, h * 0.92, 2, 2);
      const pos = frond.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const ny = pos.getY(v) / Math.max(0.01, h * 0.46);
        pos.setZ(v, (1 - ny * ny) * rad * 0.22);
      }
      frond.computeVertexNormals();
      frond.rotateX(-0.62 - (i % 2) * 0.28);
      frond.rotateY(ang);
      frond.translate(fx + Math.cos(ang) * rad * 0.38, fy + h * 0.32, fz + Math.sin(ang) * rad * 0.38);
      out.push(frond);
    }
  };
  const sdExtraFoliage: THREE.BufferGeometry[] = [];
  for (const [fx, fz, fr, fh] of [
    [cx - 6.0, cz + 4.0, 2.6, 2.2],
    [cx + 5.0, cz - 3.0, 2.6, 2.2],
    [cx - 3.0, cz - 7.0, 2.6, 2.2],
    // Round 86: Lush subterranean giant ferns carpeting the sunlit Doline mossy ledges & foreground boulder skirts
    [cx - 19.2, cz - 4.2, 2.2, 1.8],
    [cx - 16.5, cz + 4.4, 2.4, 2.0],
    [cx - 11.8, cz + 3.8, 2.5, 2.1],
    [cx - 13.4, cz - 5.2, 2.3, 1.9],
    [cx - 8.2, cz - 2.6, 2.8, 2.4],
    [cx - 5.4, cz + 1.6, 2.7, 2.3]
  ] as const) {
    appendSdFernSpray(sdExtraFoliage, fx, floorY + 0.55, fz, fr, fh);
  }
  const sdFoliageMesh = new THREE.Mesh(mergeNormalized(sdExtraFoliage), sdFoliageMat);
  sdFoliageMesh.castShadow = false;
  group.add(sdFoliageMesh);

  if (innerLanternParts.length > 0) {
    const tentLampMesh = new THREE.Mesh(
      mergeNormalized(innerLanternParts),
      ctx.materials.lanternCore ?? ctx.materials.gold
    );
    group.add(tentLampMesh);
  }

  // Wave 2 Upgrades (Items 371–375): Sơn Đoòng Campsite 1 extra expedition dome tents,
  // mess-table & lanterns under kitchen canopy, Bức Tường Việt Nam rope climbing ladder,
  // safety traverse rope stakes & dry-bag gear packs
  const w2SdWood: THREE.BufferGeometry[] = [];
  const w2SdGold: THREE.BufferGeometry[] = [];
  const w2SdCrimson: THREE.BufferGeometry[] = [];
  // 371 & 375: 3 extra expedition tents + dry-bag packs on sandy terrace
  for (const [tx, tz] of [[cx - 11.0, cz + 16.5], [cx - 3.5, cz + 19.0], [cx + 6.5, cz + 17.5]] as const) {
    const ty = ctx.getHeight(tx, tz);
    addCone(w2SdCrimson, 1.35, 1.25, 5, tx, ty + 0.62, tz);
    addBox(w2SdWood, 0.55, 0.35, 0.42, tx + 1.55, ty + 0.18, tz);
  }
  // 372: Folding mess-table with grounded legs, stools & glowing solar lantern under kitchen canopy
  addBox(w2SdWood, 2.4, 0.10, 0.95, kCanX, floorY + 0.78, kCanZ);
  for (const lx of [-1.05, 1.05]) {
    for (const lz of [-0.38, 0.38]) {
      addCyl(w2SdWood, 0.035, 0.04, 0.55, 5, kCanX + lx, floorY + 0.50, kCanZ + lz);
    }
  }
  addBox(w2SdWood, 2.2, 0.42, 0.32, kCanX, floorY + 0.22, kCanZ + 0.85);
  addCyl(w2SdGold, 0.14, 0.14, 0.28, 5, kCanX, kCanY - 0.35, kCanZ);
  // 374: Safety traverse rope-line & anchor stakes along rimstone gour-pool edge (duplicate vertical ladder removed!)
  for (let st = 0; st < 4; st++) {
    addCyl(w2SdGold, 0.04, 0.05, 1.05, 5, cx + 10.5 + st * 2.8, floorY + 0.52, cz - 4.0 + st * 2.2);
  }
  const w2SdWoodM = new THREE.Mesh(mergeNormalized(w2SdWood), ctx.materials.darkWood);
  w2SdWoodM.castShadow = false;
  const w2SdGoldM = new THREE.Mesh(mergeNormalized(w2SdGold), ctx.materials.gold);
  w2SdGoldM.castShadow = false;
  const w2SdCrimM = new THREE.Mesh(mergeNormalized(w2SdCrimson), ctx.materials.crimsonLacquer);
  w2SdCrimM.castShadow = false;
  group.add(w2SdWoodM, w2SdGoldM, w2SdCrimM);

  // Wave 3 Upgrades (Items 741–750): "Watch Out for Dinosaurs" Doline 1 breakdown terrace & prehistoric ferns,
  // dry travertine cave-pearl nests, subterranean river-crossing stepping boulders & rope stakes, camp gear & organ-pipe columns
  const w3SdRock: THREE.BufferGeometry[] = [];
  const w3SdLeaf: THREE.BufferGeometry[] = [];
  const w3SdGold: THREE.BufferGeometry[] = [];
  const w3SdWood: THREE.BufferGeometry[] = [];

  // 741–743: "Watch Out for Dinosaurs" sculpted dark breakdown boulders & prehistoric ferns (ZERO brick boxes or floating cones!)
  const dinoB1 = createSculptedRockGeometry(7410, 4.2, 1.4, 3.6, 2);
  dinoB1.translate(cx - 10.0, floorY + 0.45, cz - 4.0);
  const dinoB2 = createSculptedRockGeometry(7411, 2.8, 1.1, 2.4, 2);
  dinoB2.translate(cx - 10.8, floorY + 1.15, cz - 4.4);
  w3SdRock.push(dinoB1, dinoB2);
  for (const [fx, fz] of [[cx - 12.2, cz - 6.0], [cx - 8.2, cz - 2.2], [cx - 11.4, cz - 2.6], [cx - 7.8, cz - 5.8]] as const) {
    appendSdFernSpray(w3SdLeaf, fx, floorY + 1.25, fz, 1.45, 2.2);
  }

  // 744: Expanded dry travertine Ngọc Động (cave-pearl) rimstone nests at (cx + 12, cz + 6)
  addCyl(w3SdRock, 1.65, 1.85, 0.36, 6, cx + 12.0, floorY + 0.18, cz + 6.0);
  for (const [pxO, pzO] of [[-0.45, -0.35], [0.42, -0.25], [0, 0.45], [-0.25, 0.15]] as const) {
    addCyl(w3SdGold, 0.24, 0.24, 0.28, 6, cx + 12.0 + pxO, floorY + 0.48, cz + 6.0 + pzO);
  }

  // 745–746: Subterranean river crossing stepping boulders & handrail stakes tucked beside river bank (cx + 12)
  for (let sb = 0; sb < 5; sb++) {
    const bx = cx + 10.0 + sb * 1.65;
    const bz = cz + 14.5 + Math.sin(sb * 0.7) * 0.65;
    addCyl(w3SdRock, 0.58, 0.68, 0.48, 6, bx, floorY + 0.18, bz);
    if (sb % 2 === 0) {
      addCyl(w3SdGold, 0.04, 0.05, 1.15, 5, bx, floorY + 0.85, bz + 0.72);
    }
  }
  addBox(w3SdGold, 6.8, 0.05, 0.05, cx + 13.3, floorY + 1.32, cz + 15.2);

  // 747–750: Campsite 1 expedition gear crates, solar camp-lantern posts, Great Wall belay boulders & organ-pipe flowstone columns
  addBox(w3SdWood, 0.85, 0.52, 0.62, cx - 7.5, floorY + 0.26, cz + 17.5);
  addBox(w3SdWood, 0.85, 0.52, 0.62, cx - 6.4, floorY + 0.26, cz + 17.5);
  for (const lx of [cx - 8.5, cx + 2.5]) {
    addCyl(w3SdWood, 0.04, 0.05, 1.95, 5, lx, floorY + 0.95, cz + 15.2);
    addCyl(w3SdGold, 0.12, 0.12, 0.24, 5, lx, floorY + 2.02, cz + 15.2);
  }
  addBox(w3SdRock, 2.8, 1.15, 2.2, cx, floorY + 0.55, cz - 27.8);
  addCyl(w3SdGold, 0.06, 0.07, 1.25, 5, cx + 1.1, floorY + 1.65, cz - 27.8);
  for (let op = 0; op < 3; op++) {
    addCyl(w3SdRock, 0.42, 0.65, 9.5 + op * 1.8, 6, cx + 22.0, floorY + 4.8 + op * 0.9, cz - 14.0 + op * 2.2);
  }

  const w3SdRockM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w3SdRock), 3.0), calciteMat);
  w3SdRockM.castShadow = false;
  const w3SdLeafM = new THREE.Mesh(mergeNormalized(w3SdLeaf), sdFoliageMat);
  w3SdLeafM.castShadow = false;
  const w3SdGoldM = new THREE.Mesh(mergeNormalized(w3SdGold), ctx.materials.gold);
  w3SdGoldM.castShadow = false;
  const w3SdWoodM = new THREE.Mesh(mergeNormalized(w3SdWood), ctx.materials.darkWood);
  w3SdWoodM.castShadow = false;
  group.add(w3SdRockM, w3SdLeafM, w3SdGoldM, w3SdWoodM);

  // Wave 4 Upgrades (Items 1141–1150): Sơn Đoòng Campsite 2 tents, Doline 2 observation deck,
  // joined calcite column, Rào Thương plank bridge & expedition briefing board
  const w4SdRock: THREE.BufferGeometry[] = [];
  const w4SdLeaf: THREE.BufferGeometry[] = [];
  const w4SdGold: THREE.BufferGeometry[] = [];
  const w4SdWood: THREE.BufferGeometry[] = [];
  // 1141: Campsite 2 sandy terrace & 2 expedition dome tents (cx + 16, cz - 2)
  addBox(w4SdRock, 6.8, 0.45, 5.2, cx + 16.0, floorY + 0.22, cz - 2.0);
  addCone(w4SdGold, 1.35, 1.25, 5, cx + 14.2, floorY + 1.05, cz - 2.2);
  addCone(w4SdGold, 1.35, 1.25, 5, cx + 17.8, floorY + 1.05, cz - 1.8);
  // 1142: Doline 2 sunlit timber observation platform tucked neatly beside expedition camp (cx + 6, cz + 14)
  addBox(w4SdWood, 4.4, 0.24, 3.6, cx + 6.0, floorY + 1.45, cz + 14.0);
  for (const ox of [-1.9, 1.9]) {
    for (const oz of [-1.5, 1.5]) {
      addCyl(w4SdWood, 0.09, 0.11, 1.65, 5, cx + 6.0 + ox, floorY + 0.75, cz + 14.0 + oz);
    }
  }
  // 1144–1148: Joined calcite column, Rào Thương plank footbridge & tree-fern cluster
  addCyl(w4SdRock, 1.15, 1.65, 22.0, 6, cx + 26.0, floorY + 11.0, cz + 12.0);
  addBox(w4SdWood, 6.2, 0.22, 1.65, cx + 21.0, floorY + 0.42, cz + 6.0);
  appendSdFernSpray(w4SdLeaf, cx - 5.0, floorY + 0.5, cz + 1.5, 1.85, 2.6);
  const w4SdRockM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w4SdRock), 3.0), calciteMat);
  w4SdRockM.castShadow = false;
  const w4SdLeafM = new THREE.Mesh(mergeNormalized(w4SdLeaf), sdFoliageMat);
  w4SdLeafM.castShadow = false;
  const w4SdGoldM = new THREE.Mesh(mergeNormalized(w4SdGold), ctx.materials.gold);
  w4SdGoldM.castShadow = false;
  const w4SdWoodM = new THREE.Mesh(mergeNormalized(w4SdWood), ctx.materials.darkWood);
  w4SdWoodM.castShadow = false;
  group.add(w4SdRockM, w4SdLeafM, w4SdGoldM, w4SdWoodM);

  // Wave 5 Upgrades (Items 1546–1555): Sơn Đoòng Campsite 2 mess-tent & dining table,
  // solar cave-lantern tripods, Great Wall rope stanchions, kayak rack, cave-pearls & ferns
  const w5SdRock: THREE.BufferGeometry[] = [];
  const w5SdLeaf: THREE.BufferGeometry[] = [];
  const w5SdGold: THREE.BufferGeometry[] = [];
  const w5SdWood: THREE.BufferGeometry[] = [];
  // 1546–1547: Campsite 2 4-post mess-tent canopy (cx + 16, cz - 8) & dining table + benches
  addBox(w5SdGold, 4.4, 0.18, 3.4, cx + 16.0, floorY + 2.65, cz - 8.0);
  for (const ox of [-1.9, 1.9]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(w5SdWood, 0.06, 0.07, 2.75, 5, cx + 16.0 + ox, floorY + 1.32, cz - 8.0 + oz);
    }
  }
  addBox(w5SdWood, 2.6, 0.78, 1.05, cx + 16.0, floorY + 0.45, cz - 8.0);
  addBox(w5SdWood, 2.4, 0.42, 0.38, cx + 16.0, floorY + 0.25, cz - 9.0);
  addBox(w5SdWood, 2.4, 0.42, 0.38, cx + 16.0, floorY + 0.25, cz - 7.0);
  // 1548–1553: 3 solar cave-lantern tripods, safety-rope stanchions, gear crates & kayak rack
  for (const [lx, lz] of [[-12.0, 4.5], [-4.0, 6.5], [8.5, 2.5]] as const) {
    addCyl(w5SdWood, 0.05, 0.07, 1.65, 5, cx + lx, floorY + 0.82, cz + lz);
    addBox(w5SdGold, 0.26, 0.32, 0.26, cx + lx, floorY + 1.75, cz + lz);
  }
  for (let rs = 0; rs < 3; rs++) {
    addCyl(w5SdGold, 0.05, 0.06, 1.45, 5, cx + 22.0 + rs * 2.2, floorY + 0.75 + rs * 0.45, cz + 14.0);
  }
  addBox(w5SdWood, 1.45, 0.65, 1.15, cx + 12.2, floorY + 0.45, cz - 5.2);
  addBox(w5SdGold, 3.2, 0.32, 0.78, cx + 18.5, floorY + 0.38, cz + 3.8);
  // 1554–1555: Giant cave-pearl calcite nest & Doline 2 fern/boulder borders
  for (const [px, pz] of [[4.2, -10.2], [5.1, -9.8], [4.6, -11.0]] as const) {
    addCyl(w5SdRock, 0.26, 0.26, 0.36, 6, cx + px, floorY + 0.28, cz + pz);
  }
  appendSdFernSpray(w5SdLeaf, cx - 12.5, floorY + 0.4, cz + 10.5, 1.65, 2.3);
  appendSdFernSpray(w5SdLeaf, cx - 19.5, floorY + 0.4, cz + 5.5, 1.45, 2.0);
  const w5SdRockM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w5SdRock), 3.0), calciteMat);
  w5SdRockM.castShadow = false;
  const w5SdLeafM = new THREE.Mesh(mergeNormalized(w5SdLeaf), sdFoliageMat);
  w5SdLeafM.castShadow = false;
  const w5SdGoldM = new THREE.Mesh(mergeNormalized(w5SdGold), ctx.materials.gold);
  w5SdGoldM.castShadow = false;
  const w5SdWoodM = new THREE.Mesh(mergeNormalized(w5SdWood), ctx.materials.darkWood);
  w5SdWoodM.castShadow = false;
  group.add(w5SdRockM, w5SdLeafM, w5SdGoldM, w5SdWoodM);

  // Wave 17 Real-Photo QC Upgrades (Hang Sơn Đoòng):
  // "Watch Out for Dinosaurs" Doline 1 hanging karst skylight icicles & sunlit mossy breakdown slabs,
  // plus "Great Wall of Vietnam" stainless-steel climbing ladder belay brackets, rest ledges & flanking organ-pipe stalagmites!
  const w17SdCalcite: THREE.BufferGeometry[] = [];
  const w17SdMoss: THREE.BufferGeometry[] = [];
  const w17SdGold: THREE.BufferGeometry[] = [];

  // Doline 1 skylight collar hanging stalactite icicles ROOTED cleanly into real dolineRimGeo (floorY + 33.4, ZERO floating sky cones!)
  for (let kt = 0; kt < 12; kt++) {
    const ka = (kt / 12) * Math.PI * 2 + 0.15;
    const kr = 16.6 + (kt % 2) * 0.9;
    const dropH = 2.2 + (kt % 3) * 1.15;
    const icicle = createSculptedRockGeometry(4028 + kt * 13, 0.55 + (kt % 2) * 0.18, dropH * 0.65, 0.52, 2);
    icicle.scale(1.0, -1.0, 1.0);
    icicle.translate(cx + 6.0 + Math.cos(ka) * kr, floorY + 32.8 - dropH * 0.35, cz + Math.sin(ka) * kr);
    w17SdCalcite.push(icicle);
  }
  // Sunlit Doline 1 sculpted mossy limestone collapse boulders crowning the central sunbeam landing mound (zero raw boxes!)
  for (let bd = 0; bd < 6; bd++) {
    const ba = (bd / 6) * Math.PI * 2 + 0.3;
    const bx = moundX + Math.cos(ba) * 6.8;
    const bz = moundZ + Math.sin(ba) * 6.2;
    const by = ctx.getHeight(bx, bz);
    const mossyBoulder = createSculptedRockGeometry(4040 + bd * 19, 2.1, 1.15, 1.75, 2);
    mossyBoulder.rotateY(ba * 0.5);
    mossyBoulder.translate(bx, by + 1.55, bz);
    w17SdMoss.push(mossyBoulder);
  }
  // Great Wall of Vietnam (Bức Tường Việt Nam) ladder belay anchor brackets & rest platforms + base organ-pipe stalagmites
  for (const frac of [0.28, 0.54, 0.80]) {
    const py = THREE.MathUtils.lerp(ladBotY, ladTopY, frac);
    const pz = THREE.MathUtils.lerp(ladBotZ, ladTopZ, frac);
    addBox(w17SdGold, 1.35, 0.12, 0.95, cx, py, pz + 0.48);
    addBox(w17SdGold, 0.14, 0.14, 1.45, cx - 0.45, py - 0.15, pz + 0.65);
    addBox(w17SdGold, 0.14, 0.14, 1.45, cx + 0.45, py - 0.15, pz + 0.65);
  }
  for (const side of [-1, 1]) {
    for (let op = 0; op < 3; op++) {
      const oh = 5.5 + op * 2.4;
      addCyl(w17SdCalcite, 0.42, 0.72, oh, 6, cx + side * (11.5 + op * 1.45), floorY + oh * 0.45, wallZ - 6.8 + op * 0.5);
    }
  }
  const w17SdCalciteM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w17SdCalcite), 3.0), calciteMat);
  w17SdCalciteM.castShadow = false;
  w17SdCalciteM.receiveShadow = true;
  const w17SdMossM = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(w17SdMoss), 3.0), sunlitMossMat);
  w17SdMossM.castShadow = false;
  w17SdMossM.receiveShadow = true;
  const w17SdGoldM = new THREE.Mesh(mergeNormalized(w17SdGold), ctx.materials.gold);
  w17SdGoldM.castShadow = false;
  group.add(w17SdCalciteM, w17SdMossM, w17SdGoldM);

  // Wave 23 Real-Photo QC Upgrades (Hang Sơn Đoòng):
  // Subterranean explorer expedition A-frame camp tents (pitched flysheets, ridge poles, groundsheets & stakes)
  // plus stacked reinforced expedition gear crates & waterproof dry-barrels on the Doline sandy terrace!
  const w23SdTent: THREE.BufferGeometry[] = [];
  const w23SdWood: THREE.BufferGeometry[] = [];
  const w23SdGold: THREE.BufferGeometry[] = [];
  const w23SdStone: THREE.BufferGeometry[] = [];
  const w23SdSandY = floorY + 0.52;

  const w23TentSpecs: Array<[number, number, number]> = [
    [campBaseX - 8.0, campBaseZ - 4.2, 0.35],
    [campBaseX - 2.2, campBaseZ - 6.0, -0.18]
  ];
  for (const [w23Tx, w23Tz, w23Tyaw] of w23TentSpecs) {
    const w23Cos = Math.cos(w23Tyaw);
    const w23Sin = Math.sin(w23Tyaw);
    // Waterproof groundsheet pad flush on sand terrace
    addBox(w23SdStone, 2.25, 0.08, 2.75, w23Tx, w23SdSandY + 0.04, w23Tz, w23Tyaw);
    // Pitched A-frame expedition tent flysheet slopes
    addBox(w23SdTent, 1.48, 0.08, 2.65, w23Tx - w23Cos * 0.52, w23SdSandY + 0.68, w23Tz + w23Sin * 0.52, w23Tyaw, 0, 0.72);
    addBox(w23SdTent, 1.48, 0.08, 2.65, w23Tx + w23Cos * 0.52, w23SdSandY + 0.68, w23Tz - w23Sin * 0.52, w23Tyaw, 0, -0.72);
    // Ridge pole & front/rear upright aluminum tent poles
    addCyl(w23SdGold, 0.03, 0.03, 2.72, 4, w23Tx, w23SdSandY + 1.24, w23Tz, Math.PI * 0.5, w23Tyaw);
    for (const w23End of [-1.24, 1.24]) {
      const w23Px = w23Tx + w23Sin * w23End;
      const w23Pz = w23Tz + w23Cos * w23End;
      addCyl(w23SdGold, 0.028, 0.032, 1.26, 4, w23Px, w23SdSandY + 0.63, w23Pz);
    }
    // Corner guy-line stakes anchored into cave sand
    for (const w23Sx of [-1.25, 1.25]) {
      for (const w23Sz of [-1.15, 1.15]) {
        const w23Gx = w23Tx + w23Cos * w23Sx + w23Sin * w23Sz;
        const w23Gz = w23Tz - w23Sin * w23Sx + w23Cos * w23Sz;
        addCyl(w23SdWood, 0.025, 0.02, 0.28, 4, w23Gx, w23SdSandY + 0.10, w23Gz);
      }
    }
  }
  // Stacked reinforced expedition gear crates & waterproof dry-barrels beside the central camp mess area
  for (const [w23Cx, w23Cz, w23Cyaw] of [
    [campBaseX - 4.6, campBaseZ + 0.8, 0.14],
    [campBaseX + 3.8, campBaseZ - 1.2, -0.26]
  ] as const) {
    // Lower large equipment crate + upper stacked supply crate + brass latch trim
    addBox(w23SdWood, 1.05, 0.52, 0.72, w23Cx, w23SdSandY + 0.26, w23Cz, w23Cyaw);
    addBox(w23SdGold, 1.09, 0.07, 0.76, w23Cx, w23SdSandY + 0.50, w23Cz, w23Cyaw);
    addBox(w23SdWood, 0.74, 0.38, 0.56, w23Cx - 0.12, w23SdSandY + 0.72, w23Cz, w23Cyaw + 0.12);
    addBox(w23SdGold, 0.78, 0.06, 0.60, w23Cx - 0.12, w23SdSandY + 0.90, w23Cz, w23Cyaw + 0.12);
    // Waterproof expedition dry-barrel beside crate stack
    addCyl(w23SdTent, 0.24, 0.24, 0.68, 6, w23Cx + 0.82, w23SdSandY + 0.34, w23Cz + 0.18);
    addCyl(w23SdGold, 0.26, 0.26, 0.06, 6, w23Cx + 0.82, w23SdSandY + 0.66, w23Cz + 0.18);
  }
  const w23SdTentM = new THREE.Mesh(mergeNormalized(w23SdTent), ctx.materials.crimsonLacquer);
  w23SdTentM.castShadow = false;
  const w23SdWoodM = new THREE.Mesh(mergeNormalized(w23SdWood), ctx.materials.darkWood);
  w23SdWoodM.castShadow = false;
  const w23SdGoldM = new THREE.Mesh(mergeNormalized(w23SdGold), ctx.materials.gold);
  w23SdGoldM.castShadow = false;
  const w23SdStoneM = new THREE.Mesh(mergeNormalized(w23SdStone), ctx.materials.stone);
  w23SdStoneM.castShadow = false;
  group.add(w23SdTentM, w23SdWoodM, w23SdGoldM, w23SdStoneM);

  // Wave 28 Real-Photo QC Upgrades (Hang Sơn Đoòng - Oxalis Expedition Interior Path):
  // 6 low-impact removable safety rope-posts linked by taut handline rope segments,
  // plus 3 subtle stone-cairn expedition trail markers guiding trekkers from SW portal to Campsite 1!
  const w28SdWood: THREE.BufferGeometry[] = [];
  const w28SdGold: THREE.BufferGeometry[] = [];
  const w28SdCrim: THREE.BufferGeometry[] = [];
  const w28SdStone: THREE.BufferGeometry[] = [];

  const w28TrailPts: Array<[number, number]> = [
    [cx - 24.0, cz + 10.0],
    [cx - 19.5, cz + 5.5],
    [cx - 15.0, cz + 1.0],
    [cx - 12.2, cz - 4.2],
    [cx - 8.2, cz - 8.5],
    [cx - 3.2, cz - 11.2]
  ];
  const w28PostTops: THREE.Vector3[] = [];
  for (const [w28Px, w28Pz] of w28TrailPts) {
    const w28Py = ctx.getHeight(w28Px, w28Pz);
    addCyl(w28SdWood, 0.042, 0.052, 1.28, 5, w28Px, w28Py + 0.44, w28Pz);
    addCyl(w28SdGold, 0.058, 0.058, 0.10, 5, w28Px, w28Py + 0.98, w28Pz);
    w28PostTops.push(new THREE.Vector3(w28Px, w28Py + 0.96, w28Pz));
  }
  for (let w28I = 0; w28I < w28PostTops.length - 1; w28I++) {
    addStrut(w28SdGold, w28PostTops[w28I], w28PostTops[w28I + 1], 0.024, 0.024, 4);
  }
  const w28Markers: Array<[number, number, number]> = [
    [cx - 21.8, cz + 7.2, -0.78],
    [cx - 13.6, cz - 1.8, -0.62],
    [cx - 5.6, cz - 10.0, -0.45]
  ];
  for (const [w28Mx, w28Mz, w28Myaw] of w28Markers) {
    const w28My = ctx.getHeight(w28Mx, w28Mz);
    addBox(w28SdStone, 0.42, 0.34, 0.42, w28Mx, w28My + 0.05, w28Mz, w28Myaw);
    addCyl(w28SdWood, 0.032, 0.038, 0.92, 4, w28Mx, w28My + 0.46, w28Mz);
    addBox(w28SdCrim, 0.28, 0.14, 0.05, w28Mx, w28My + 0.84, w28Mz, w28Myaw);
  }
  const w28SdWoodM = new THREE.Mesh(mergeNormalized(w28SdWood), ctx.materials.darkWood);
  w28SdWoodM.castShadow = false;
  const w28SdGoldM = new THREE.Mesh(mergeNormalized(w28SdGold), ctx.materials.gold);
  w28SdGoldM.castShadow = false;
  const w28SdCrimM = new THREE.Mesh(mergeNormalized(w28SdCrim), ctx.materials.crimsonLacquer);
  w28SdCrimM.castShadow = false;
  const w28SdStoneM = new THREE.Mesh(mergeNormalized(w28SdStone), ctx.materials.stone);
  w28SdStoneM.castShadow = false;
  group.add(w28SdWoodM, w28SdGoldM, w28SdCrimM, w28SdStoneM);

  tagMotifIds(group, ['HV-NEW-MT-04', 'HV-NEW-MB-08']);
  ctx.scene.add(group);
  return group;
}
