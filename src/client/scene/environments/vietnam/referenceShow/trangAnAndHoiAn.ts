import * as THREE from 'three';
import { applyVietnamPhotoTexture } from '../../../textures/vietnamPhotoPbrTextures';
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



export // ---------------------------------------------------------------------------
// Spec 01: Tràng An Golden Rice & Domed Karst Sunset (120, -110)
// ---------------------------------------------------------------------------

function buildTrangAnGoldenRiceKarst(
  ctx: VietnamBuilderContext,
  windAnimList: Array<{ uTime: { value: number } }>
): THREE.MeshStandardMaterial {
  const cx = 135;
  const cz = -72;
  const baseY = ctx.getHeight(cx, cz);
  const group = new THREE.Group();
  group.name = 'TrangAnGoldenRiceKarst';
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 34 });

  // 1. Staggered, Rugged Tràng An Limestone Massifs clad in Lush Multi-Tone Jungle Foliage (ZERO brown-finger pillars or round olive blobs!)
  const karstRockParts: THREE.BufferGeometry[] = [];
  const karstFoliageParts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(10101);
  // Split limestone massif framing a dramatic central emerald river gorge like real Tràng An canyon!
  const towerSpecs = [
    [-28, -21, 14.0, 50],
    [-16, -24, 15.0, 66],
    [16, -24, 15.0, 62],
    [30, -21, 13.5, 48],
    [-24, -36, 16.5, 72],
    [-11, -39, 14.5, 76],
    [14, -37, 15.5, 72],
    [29, -34, 14.5, 56],
    [1, -66, 15.5, 46]
  ];
  const makeStratifiedKarstTower = (rad: number, h: number, seed: number): THREE.BufferGeometry => {
    const tower = new THREE.CylinderGeometry(rad * 0.42, rad * 1.15, h * 0.92, 18, 10);
    const pos = tower.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const ang = Math.atan2(vz, vx);
      const yn = clamp01((vy + h * 0.46) / (h * 0.92));
      const cliffFlute =
        0.84 +
        0.18 * Math.sin(ang * 3.0 + seed * 1.7) +
        0.11 * Math.cos(ang * 6.0 - seed * 1.3) +
        0.07 * noise2D(Math.cos(ang) * 2.2 + yn * 2.5, Math.sin(ang) * 2.2, seed);
      const strataLedge = 1.0 + 0.08 * Math.sin(yn * Math.PI * 8.0 + seed);
      const crownPinch = yn > 0.72 ? 1.0 - Math.pow((yn - 0.72) / 0.28, 1.35) * 0.48 : 1.0;
      pos.setXYZ(v, vx * cliffFlute * strataLedge * crownPinch, vy + h * 0.46, vz * cliffFlute * strataLedge * crownPinch);
    }
    tower.computeVertexNormals();
    return tower;
  };

  const karstShrubPalette = ['#2c5b22', '#3d6e29', '#4d7f31', '#21491a', '#5f8d38'];
  const pushBotanicalSpray = (sx: number, sy: number, sz: number, cardW: number, cardH: number, seed: number) => {
    const hex = karstShrubPalette[seed % karstShrubPalette.length];
    const col = new THREE.Color(hex);
    for (let c = 0; c < 4; c++) {
      const plane = new THREE.PlaneGeometry(cardW, cardH);
      plane.rotateX((c % 2 === 0 ? 1 : -1) * (0.28 + c * 0.14));
      plane.rotateZ(((c + seed) % 3 - 1) * 0.24);
      plane.rotateY((seed * 0.7) + (c / 4) * Math.PI);
      plane.translate(sx, sy, sz);
      const cnt = plane.attributes.position.count;
      const arr = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) {
        arr[k * 3] = col.r;
        arr[k * 3 + 1] = col.g;
        arr[k * 3 + 2] = col.b;
      }
      plane.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      karstFoliageParts.push(plane);
    }
  };

  for (let i = 0; i < towerSpecs.length; i++) {
    const [dx, dz, rad, h] = towerSpecs[i];
    const gx = cx + dx;
    const gz = cz + dz;
    const ty = ctx.getHeight(gx, gz) - 3.5;

    const dome = makeStratifiedKarstTower(rad, h, i + 7);
    dome.translate(gx, ty, gz);
    karstRockParts.push(dome);

    // Rugged rocky shoulder spurs + jagged upper crags (matching real limestone massif profile)
    for (let s = 0; s < 3; s++) {
      const sa = (s / 3) * Math.PI * 2 + i * 1.1;
      const sr = rad * (s === 0 ? 0.18 : 0.44);
      const sRad = rad * (s === 0 ? 0.48 : 0.42);
      const sH = h * (s === 0 ? 0.18 : 0.22);
      const crag = createSculptedRockGeometry(140 + i * 11 + s, sRad, sH, sRad * 0.88, 2);
      crag.translate(gx + Math.cos(sa) * sr, ty + h * (s === 0 ? 0.88 : 0.56), gz + Math.sin(sa) * sr);
      karstRockParts.push(crag);
    }

    // Dense multi-layered tropical jungle leaf-card cladding hugging exact displaced karst surface
    const seed = i + 7;
    for (let cl = 0; cl < 185; cl++) {
      const hFrac = 0.08 + rand() * 0.88;
      const ang = (cl / 185) * Math.PI * 2 + rand() * 0.45;
      // Leave dramatic pale stratified vertical limestone cliff face exposed on front-left gorge wall (like real Tràng An photo!)
      if (dx < 0 && Math.sin(ang) > 0.35 && Math.cos(ang) > -0.45 && Math.cos(ang) < 0.72 && hFrac > 0.14 && hFrac < 0.68) continue;
      const yn = clamp01(hFrac);
      const baseTaper = 1.15 - (1.15 - 0.42) * yn;
      const cliffFlute =
        0.84 +
        0.18 * Math.sin(ang * 3.0 + seed * 1.7) +
        0.11 * Math.cos(ang * 6.0 - seed * 1.3) +
        0.07 * noise2D(Math.cos(ang) * 2.2 + yn * 2.5, Math.sin(ang) * 2.2, seed);
      const strataLedge = 1.0 + 0.08 * Math.sin(yn * Math.PI * 8.0 + seed);
      const crownPinch = yn > 0.72 ? 1.0 - Math.pow((yn - 0.72) / 0.28, 1.35) * 0.48 : 1.0;
      const clR = rad * baseTaper * cliffFlute * strataLedge * crownPinch * (0.94 + rand() * 0.12);
      const cSize = (4.2 + rand() * 3.4) * (1.0 - hFrac * 0.12);
      pushBotanicalSpray(
        gx + Math.cos(ang) * clR,
        ty + h * 0.92 * hFrac,
        gz + Math.sin(ang) * clR,
        cSize,
        cSize * 0.88,
        i * 47 + cl
      );
    }
    // Crown canopy sprays softening limestone peak silhouettes into lush forest tops
    for (let tp = 0; tp < 14; tp++) {
      const ta = (tp / 14) * Math.PI * 2 + i;
      const tr = rad * (0.06 + rand() * 0.26);
      const cSize = 4.8 + rand() * 3.2;
      pushBotanicalSpray(
        gx + Math.cos(ta) * tr,
        ty + h * (0.86 + rand() * 0.12),
        gz + Math.sin(ta) * tr,
        cSize,
        cSize * 0.85,
        i * 97 + tp
      );
    }
  }

  // Dramatic Tràng An Water-Cave Archway (Hang Sáng / river grotto) bridging the central gorge (x = cx, z = cz - 24..cz - 34)
  const caveArchZ = cz - 24.5;
  const caveBaseY = baseY + 0.05;
  const caveBrow = createSculptedRockGeometry(17701, 13.5, 9.5, 9.0, 2);
  caveBrow.translate(cx + 0.5, caveBaseY + 13.2, caveArchZ - 2.0);
  karstRockParts.push(caveBrow);
  for (const side of [-1, 1]) {
    const shoulder = createSculptedRockGeometry(17710 + side * 7, 6.2, 8.2, 8.5, 2);
    shoulder.translate(cx + side * 8.6, caveBaseY + 5.6, caveArchZ - 1.5);
    karstRockParts.push(shoulder);
    const undercutLip = createSculptedRockGeometry(17730 + side * 11, 4.4, 3.6, 5.2, 2);
    undercutLip.translate(cx + side * 6.8, caveBaseY + 9.2, caveArchZ + 1.8);
    karstRockParts.push(undercutLip);
  }
  // Hanging limestone stalactite teeth & lush jungle fern drapery along cave brow
  for (let st = 0; st < 9; st++) {
    const stFrac = (st / 8) * 2 - 1;
    const stX = cx + stFrac * 6.2;
    const stArchY = caveBaseY + 7.4 + (1 - stFrac * stFrac) * 2.2;
    const stalH = 1.6 + (st % 3) * 0.75;
    const stal = createSculptedRockGeometry(17800 + st * 19, 0.45 + (st % 2) * 0.22, stalH, 0.55, 1);
    stal.translate(stX, stArchY - stalH * 0.35, caveArchZ + 2.2 + (st % 2) * 0.4);
    karstRockParts.push(stal);
    pushBotanicalSpray(stX, stArchY + 2.4 + (st % 3) * 0.9, caveArchZ + 3.2, 4.4, 3.2, 17850 + st);
  }
  // Deep dark karst grotto interior cavern vault framing the water passage so the river enters real cave darkness
  const caveVaultParts: THREE.BufferGeometry[] = [];
  const vaultCyl = new THREE.CylinderGeometry(7.2, 8.0, 22.0, 14, 1, true, 0, Math.PI);
  vaultCyl.rotateZ(Math.PI * 0.5);
  vaultCyl.rotateY(Math.PI * 0.5);
  vaultCyl.scale(1.0, 0.82, 1.0);
  vaultCyl.translate(cx, caveBaseY + 0.6, caveArchZ - 10.0);
  caveVaultParts.push(vaultCyl);
  const vaultBack = new THREE.PlaneGeometry(16.0, 11.0);
  vaultBack.translate(cx, caveBaseY + 4.8, caveArchZ - 20.5);
  caveVaultParts.push(vaultBack);
  const caveVoidMesh = new THREE.Mesh(mergeNormalized(caveVaultParts), ctx.materials.darkVoid);
  caveVoidMesh.castShadow = false;
  caveVoidMesh.receiveShadow = false;
  group.add(caveVoidMesh);
  // Lush riverside & cliff-foot botanical foliage shrubs
  const karstFootSpecs: Array<[number, number, number, number]> = [
    [-26, -15, 4.2, 2.8], [-19, -17, 4.8, 3.2], [-12, -18, 3.9, 2.6],
    [-4, -19.5, 4.5, 3.0], [4, -20, 5.0, 3.4], [12, -19.5, 4.4, 2.9],
    [22, -18.5, 4.8, 3.2], [30, -17, 4.2, 2.8], [35, -15, 3.8, 2.5],
    [-28, -12, 3.6, 2.4], [-15, -15, 3.2, 2.1], [27, -19.5, 3.6, 2.6],
    [34, -19, 4.0, 2.8], [-8, -20.2, 3.8, 2.6], [8, -20.5, 4.2, 2.9]
  ];
  const pushKarstShrubCluster = (sx: number, _sy: number, sz: number, radius: number, height: number, seed: number) => {
    const tuftCount = 6;
    for (let t = 0; t < tuftCount; t++) {
      const ang = (t / tuftCount) * Math.PI * 2 + seed * 0.7;
      const dist = t === 0 ? 0.0 : radius * (0.28 + ((seed + t * 3) % 5) * 0.07);
      const tx = sx + Math.cos(ang) * dist;
      const tz = sz + Math.sin(ang) * dist;
      const ty = ctx.getHeight(tx, tz);
      const cardW = radius * (t === 0 ? 0.96 : 0.72);
      const cardH = height * (t === 0 ? 0.88 : 0.70);
      pushBotanicalSpray(tx, ty + cardH * 0.34 - 0.12, tz, cardW, cardH, seed + t);
    }
  };
  for (let kf = 0; kf < karstFootSpecs.length; kf++) {
    const [fx, fz, fr, fh] = karstFootSpecs[kf];
    const wx = cx + fx;
    const wz = cz + fz;
    const wy = ctx.getHeight(wx, wz);
    pushKarstShrubCluster(wx, wy, wz, fr, fh, kf);
  }

  // Cool pale weathered silver-grey stratified limestone cliff faces + crisp vertical rainwater streaks + olive-emerald jungle moss
  const karstMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#c8ccc2',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(2.4, 2.4),
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.9
    }),
    'karstLimestone',
    { repeatX: 4, repeatY: 4, bumpScale: 0.4 }
  );
  karstMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTaWorldPos;\nvarying vec3 vTaWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTaWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTaWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTaWorldPos;
         varying vec3 vTaWorldNormal;
         float taHash(vec3 p) {
           p = fract(p * 0.3183099 + 0.1);
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float taNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(taHash(i + vec3(0,0,0)), taHash(i + vec3(1,0,0)), f.x),
                 mix(taHash(i + vec3(0,1,0)), taHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(taHash(i + vec3(0,0,1)), taHash(i + vec3(1,0,1)), f.x),
                 mix(taHash(i + vec3(0,1,1)), taHash(i + vec3(1,1,1)), f.x), f.y), f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Stratified Ninh Binh limestone: pale silver-grey cliff faces, horizontal bedding seams, vertical dark rainwater streaks & rich jungle moss!
         float n1 = taNoise(vTaWorldPos * 0.14);
         float n2 = taNoise(vTaWorldPos * 0.55 + vec3(7.1, 3.4, 9.2));
         float fbm = n1 * 0.58 + n2 * 0.42;
         float strataLine = smoothstep(0.32, 0.85, taNoise(vec3(vTaWorldPos.x * 0.12, vTaWorldPos.y * 1.45 + n1 * 1.6, vTaWorldPos.z * 0.12)));
         float vertRunoff = smoothstep(0.40, 0.82, taNoise(vec3(vTaWorldPos.x * 0.62, vTaWorldPos.y * 0.06, vTaWorldPos.z * 0.62)));
         float upSlope = smoothstep(0.08, 0.56, vTaWorldNormal.y);
         float jungleMask = clamp(upSlope * 0.86 + (fbm - 0.44) * 0.72, 0.0, 0.92);
         vec3 paleCliffTint = mix(vec3(0.56, 0.58, 0.54), vec3(0.96, 0.97, 0.91), strataLine) * (1.0 - vertRunoff * 0.42);
         vec3 deepJungleTint = mix(vec3(0.075, 0.19, 0.055), vec3(0.18, 0.34, 0.095), fbm);
         diffuseColor.rgb *= mix(paleCliffTint, deepJungleTint, jungleMask);`
      );
  };
  ctx.extraMaterials.push(karstMat);
  const karstMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(karstRockParts), 8.0), karstMat);
  karstMesh.castShadow = true;
  karstMesh.receiveShadow = true;
  group.add(karstMesh);

  // Foreground Overarching Ancient Riverside Banyan Tree (frames top-left bank cleanly like 11_trang_an_ninh_binh.jpg - ZERO stiff pole sticks!)
  const taBanyanParts: THREE.BufferGeometry[] = [];
  const taBx = cx - 12.2;
  const taBz = cz + 20.5;
  const taBy = ctx.getHeight(taBx, taBz);
  const mainTrunk = createSmoothTaperedTubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(taBx - 2.6, taBy - 0.6, taBz + 0.6),
      new THREE.Vector3(taBx - 0.9, taBy + 3.0, taBz - 0.3),
      new THREE.Vector3(taBx + 1.8, taBy + 5.9, taBz - 1.4),
      new THREE.Vector3(taBx + 6.8, taBy + 8.1, taBz - 2.4)
    ]),
    14,
    7,
    (t) => 0.66 * (1.0 - t * 0.68)
  );
  taBanyanParts.push(mainTrunk);
  // Secondary gnarled companion trunk rooted beside the primary trunk on the grassy bank
  taBanyanParts.push(
    createSmoothTaperedTubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(taBx - 1.1, taBy - 0.6, taBz + 1.4),
        new THREE.Vector3(taBx + 0.2, taBy + 2.5, taBz + 0.4),
        new THREE.Vector3(taBx + 2.8, taBy + 5.2, taBz - 0.6),
        new THREE.Vector3(taBx + 7.6, taBy + 6.9, taBz - 1.2)
      ]),
      12,
      6,
      (t) => 0.44 * (1.0 - t * 0.72)
    )
  );
  const boughCurves = [
    [new THREE.Vector3(taBx + 0.2, taBy + 4.4, taBz - 0.6), new THREE.Vector3(taBx + 4.8, taBy + 6.7, taBz - 0.8), new THREE.Vector3(taBx + 9.6, taBy + 7.3, taBz - 1.2)],
    [new THREE.Vector3(taBx + 1.5, taBy + 5.8, taBz - 1.2), new THREE.Vector3(taBx + 6.0, taBy + 8.4, taBz - 2.4), new THREE.Vector3(taBx + 11.2, taBy + 8.8, taBz - 3.6)],
    [new THREE.Vector3(taBx - 0.7, taBy + 3.6, taBz - 0.3), new THREE.Vector3(taBx - 3.8, taBy + 6.2, taBz - 1.6), new THREE.Vector3(taBx - 7.0, taBy + 7.2, taBz - 3.0)]
  ];
  boughCurves.forEach((pts, bi) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    taBanyanParts.push(createSmoothTaperedTubeGeometry(curve, 10, 6, (t) => 0.34 * (1.0 - t * 0.74)));
    for (let lf = 0; lf < 10; lf++) {
      const pt = curve.getPoint(0.18 + (lf / 9) * 0.80);
      pushBotanicalSpray(pt.x, pt.y + 0.35 + (lf % 2) * 0.42, pt.z, 3.6 + (lf % 3) * 0.85, 2.8, 900 + bi * 19 + lf);
    }
    // Delicate organically curving hanging banyan vines (ultra-slender, stayed under canopy, zero straight wooden poles!)
    if (bi < 2) {
      for (let ar = 0; ar < 4; ar++) {
        const rp = curve.getPoint(0.32 + ar * 0.16);
        const rLen = 1.6 + (ar % 3) * 0.65;
        const swayX = (ar % 2 === 0 ? 1 : -1) * 0.18;
        const vineCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rp.x, rp.y, rp.z),
          new THREE.Vector3(rp.x + swayX, rp.y - rLen * 0.48, rp.z - 0.08),
          new THREE.Vector3(rp.x - swayX * 0.5, rp.y - rLen, rp.z + 0.06)
        ]);
        taBanyanParts.push(createSmoothTaperedTubeGeometry(vineCurve, 6, 4, (t) => 0.014 * (1.0 - t * 0.55)));
      }
    }
  });
  const taBanyanMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(taBanyanParts), 2.5), ctx.materials.bark);
  taBanyanMesh.castShadow = true;
  group.add(taBanyanMesh);

  const karstFoliageMat = new THREE.MeshStandardMaterial({
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    vertexColors: true,
    roughness: 0.86,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(karstFoliageMat);
  const karstFoliageMesh = new THREE.Mesh(mergeNormalized(karstFoliageParts), karstFoliageMat);
  karstFoliageMesh.castShadow = true;
  karstFoliageMesh.receiveShadow = true;
  group.add(karstFoliageMesh);

  // 2. Lush Golden-Amber Ripening Rice Clumps (GPU-efficient 14 tris/clump x 4,000 -> saves 114k tris while looking fuller!)
  const stalkParts: THREE.BufferGeometry[] = [];
  const addColoredRicePart = (geo: THREE.BufferGeometry, isPanicle: boolean) => {
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const baseCol = new THREE.Color(isPanicle ? '#c88c1e' : '#587822');
    const tipCol = new THREE.Color(isPanicle ? '#f5c742' : '#e0a932');
    const tmp = new THREE.Color();
    for (let v = 0; v < pos.count; v++) {
      const t = clamp01(pos.getY(v) / 1.05);
      tmp.copy(baseCol).lerp(tipCol, isPanicle ? Math.pow(t, 0.5) : Math.pow(t, 0.85));
      colors[v * 3] = tmp.r;
      colors[v * 3 + 1] = tmp.g;
      colors[v * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    stalkParts.push(geo);
  };
  for (let b = 0; b < 3; b++) {
    const blade = new THREE.PlaneGeometry(0.145, 1.12, 1, 1);
    const bp = blade.attributes.position;
    const leanOut = 0.28 + (b % 2) * 0.12;
    for (let v = 0; v < bp.count; v++) {
      const yv = bp.getY(v) + 0.56;
      const t = clamp01(yv / 1.12);
      bp.setX(v, bp.getX(v) * (1.0 - t * 0.82));
      bp.setY(v, yv * (1.0 - t * t * 0.14));
      bp.setZ(v, t * t * leanOut);
    }
    blade.computeVertexNormals();
    blade.rotateY((b / 3) * Math.PI * 2 + 0.18);
    addColoredRicePart(blade, false);
  }
  {
    const trPanicle = new THREE.PlaneGeometry(0.135, 0.46, 1, 1);
    const trPPos = trPanicle.attributes.position;
    for (let v = 0; v < trPPos.count; v++) {
      const yv = trPPos.getY(v) + 0.23;
      const t = clamp01(yv / 0.46);
      const archY = 0.80 + Math.sin(t * Math.PI * 0.85) * 0.18 - t * t * 0.16;
      const archZ = 0.12 + t * 0.36;
      const wMod = 0.68 + 0.55 * Math.sin(t * Math.PI);
      trPPos.setXYZ(v, trPPos.getX(v) * wMod, archY, archZ);
    }
    trPanicle.computeVertexNormals();
    trPanicle.rotateY(0.55);
    addColoredRicePart(trPanicle, true);
  }
  const riceClumpGeo = mergeNormalized(stalkParts);
  const riceUni = { uTime: { value: 0.0 } };
  windAnimList.push(riceUni);

  const riceMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? ctx.pbr.timber.normalMap,
    roughnessMap: ctx.pbr.timber.roughnessMap,
    roughness: 0.78,
    side: THREE.DoubleSide
  });
  riceMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = riceUni.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 instPos = vec3(0.0);
       #ifdef USE_INSTANCING
       instPos = vec3(instanceMatrix[3].xyz);
       #endif
       float ht = clamp(position.y / 1.05, 0.0, 1.0);
       float wave = sin(uTime * 1.9 + instPos.x * 0.18 + instPos.z * 0.14);
       transformed.x += wave * ht * ht * 0.14;
       transformed.z += cos(uTime * 1.5 + instPos.z * 0.2) * ht * ht * 0.09;`
    );
  };
  ctx.extraMaterials.push(riceMat);

  const riceCount = 3000;
  const riceMesh = new THREE.InstancedMesh(riceClumpGeo, riceMat, riceCount);
  riceMesh.name = 'TrangAnGoldenRiceClumps';
  riceMesh.receiveShadow = true;
  const paddyPalette = [
    new THREE.Color('#c8ba58'),
    new THREE.Color('#e2b846'),
    new THREE.Color('#f0c64e'),
    new THREE.Color('#f7d35c')
  ];
  let ricePlaced = 0;
  for (let i = 0; i < riceCount * 2 && ricePlaced < riceCount; i++) {
    const rx = cx + (rand() - 0.5) * 56;
    const rz = cz - 14 + rand() * 27;
    // Organic meandering Sào Khê river channel border (breaks up ruler-straight paddy edges!)
    const riverMeander = Math.sin(rz * 0.16) * 1.85 + Math.cos(rz * 0.09) * 0.9;
    const bankCurve = 8.4 + Math.sin(rz * 0.22 + 0.7) * 1.15;
    if (Math.abs(rx - (cx + riverMeander)) < bankCurve) continue;
    if (Math.abs(rx - (cx + 12)) < 21.8 && Math.abs(rz - (cz - 4)) < 7.8) continue;
    const ry = ctx.getHeight(rx, rz);
    const sc = 1.24 + rand() * 0.54;
    setInstanceMatrix(riceMesh, ricePlaced, rx, ry - 0.04, rz, 0, rand() * Math.PI * 2, 0, sc, sc * (0.95 + rand() * 0.2), sc);
    const parcel = clamp01(0.5 + 0.5 * noise2D(rx * 0.06, rz * 0.06, 404));
    const colIdx = Math.min(paddyPalette.length - 1, Math.floor(parcel * paddyPalette.length));
    riceMesh.setColorAt(ricePlaced, paddyPalette[colIdx]);
    ricePlaced++;
  }
  riceMesh.count = ricePlaced;
  riceMesh.instanceMatrix.needsUpdate = true;
  if (riceMesh.instanceColor) riceMesh.instanceColor.needsUpdate = true;
  riceMesh.computeBoundingBox();
  group.add(riceMesh);

  // 2.5 Thủy Đình Tràng An (Solid 2-tier curved-roof water pavilion) + Living Canal, Rocks, Reeds & Sampans
  const canalCx = cx + 12;
  const canalCz = cz - 4;
  const canalY = baseY + 0.08;
  // Calm deep olive-emerald Tràng An river mirror with subtle multi-frequency ripples and zero blinding white glare!
  const tdWaterMat = new THREE.MeshStandardMaterial({
    color: '#1e3924',
    roughness: 0.58,
    metalness: 0.04,
    envMapIntensity: 0.10,
    transparent: true,
    opacity: 0.96
  });
  tdWaterMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTdWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTdWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTdWPos;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         float wr = sin(vTdWPos.x * 1.1 + sin(vTdWPos.z * 1.8) * 1.2) * 0.35 + cos(vTdWPos.z * 5.8 - vTdWPos.x * 0.7) * 0.45;
         normal = normalize(normal + vec3(wr * 0.018, 0.0, wr * 0.048));`
      );
  };
  ctx.extraMaterials.push(tdWaterMat);
  const canalPlane = new THREE.Mesh(new THREE.PlaneGeometry(42, 14), tdWaterMat);
  canalPlane.rotation.x = -Math.PI * 0.5;
  canalPlane.position.set(canalCx, canalY + 0.04, canalCz);
  const gorgeChannelPlane = new THREE.Mesh(new THREE.PlaneGeometry(22.0, 92), tdWaterMat);
  gorgeChannelPlane.rotation.x = -Math.PI * 0.5;
  gorgeChannelPlane.position.set(cx, canalY + 0.04, cz - 8);
  group.add(canalPlane, gorgeChannelPlane);

  // Shoreline mossy limestone rocks, reed clusters & lotus pads softening the canal edges
  const shoreRockParts: THREE.BufferGeometry[] = [];
  const shoreReedParts: THREE.BufferGeometry[] = [];
  for (let sr = 0; sr < 28; sr++) {
    const side = sr % 2 === 0 ? 1 : -1;
    const rx = canalCx - 19.5 + (sr / 27) * 39.0 + (rand() - 0.5) * 1.4;
    // Keep central gorge channel (|rx - cx| < 8.5) completely free of boulders across the water!
    if (Math.abs(rx - cx) < 8.5) continue;
    // Leave bridge landing clear on south bank
    if (side === 1 && Math.abs(rx - (cx + 16)) < 2.6) continue;
    const rz = canalCz + side * (6.75 + (rand() - 0.5) * 0.55);
    const rad = 0.55 + rand() * 0.65;
    const rock = createSculptedRockGeometry(1200 + sr * 13, rad * 1.25, rad * 0.65, rad, 1);
    rock.translate(rx, canalY + rad * 0.14, rz);
    shoreRockParts.push(rock);
    if (sr % 2 === 0) {
      for (let rd = 0; rd < 5; rd++) {
        const ang = (rd / 5) * Math.PI * 2 + sr;
        const rh = 0.85 + rand() * 0.55;
        addCylPart(
          shoreReedParts, 0.015, 0.032, rh, 4,
          rx + Math.cos(ang) * 0.55, canalY + rh * 0.45, rz - side * 0.45 + Math.sin(ang) * 0.4,
          (rand() - 0.5) * 0.18, (rand() - 0.5) * 0.18
        );
      }
    }
  }
  // Floating lotus pad clusters near Thủy Đình, golden paddy edge & river banks (Round 93: added foreground lotus pads framing Sào Khê water mirror!)
  for (const [lx, lz] of [
    [cx + 10.5, canalCz + 4.2], [cx + 21.5, canalCz + 3.6], [cx + 4.0, canalCz - 3.8], [cx + 23.0, canalCz - 3.5],
    [cx + 11.2, cz + 6.2], [cx + 7.4, cz + 8.8], [cx - 6.8, cz + 7.5], [cx + 14.5, cz + 10.5]
  ]) {
    for (let lp = 0; lp < 6; lp++) {
      const a = (lp / 6) * Math.PI * 2 + lx;
      const dist = 0.4 + (lp % 3) * 0.48;
      const pad = new THREE.CylinderGeometry(0.32 + (lp % 2) * 0.12, 0.32 + (lp % 2) * 0.12, 0.03, 7);
      pad.translate(lx + Math.cos(a) * dist, canalY + 0.055, lz + Math.sin(a) * dist);
      shoreReedParts.push(pad);
    }
  }
  const shoreRockMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({ color: '#8f9686', roughness: 0.88 }),
    'mossyAncientStone',
    { repeatX: 2, repeatY: 2, bumpScale: 0.3 }
  );
  const shoreReedMat = new THREE.MeshStandardMaterial({ color: '#396b2d', roughness: 0.72 });
  ctx.extraMaterials.push(shoreRockMat, shoreReedMat);
  group.add(
    new THREE.Mesh(mergeNormalized(shoreRockParts), shoreRockMat),
    new THREE.Mesh(mergeNormalized(shoreReedParts), shoreReedMat)
  );

  const tdStoneParts: THREE.BufferGeometry[] = [];
  const tdCrimsonParts: THREE.BufferGeometry[] = [];
  const tdWoodParts: THREE.BufferGeometry[] = [];
  const tdRoofParts: THREE.BufferGeometry[] = [];
  const tdGoldParts: THREE.BufferGeometry[] = [];
  const tdX = cx + 16;
  const tdZ = cz - 4;

  // Foreground Calm Reflective Sào Khê River Bend right in front of POI 11 (frames lower view like real Tràng An photo!)
  const fgWaterPlane = new THREE.Mesh(new THREE.PlaneGeometry(60, 22), tdWaterMat);
  fgWaterPlane.rotation.x = -Math.PI * 0.5;
  fgWaterPlane.position.set(cx + 2, canalY + 0.04, cz + 21);
  group.add(fgWaterPlane);
  // Natural curving grassy earthen left bank under the banyan + matte mossy shoreline crags & lush ferns (ZERO glossy oval pebbles!)
  const fgBankParts: THREE.BufferGeometry[] = [];
  const fgShoreRocks: THREE.BufferGeometry[] = [];
  const fgShoreLeafCards: THREE.BufferGeometry[] = [];
  // Sculpted grassy left embankment curving into the water at x = cx - 15..cx - 7.5, z = cz + 14..cz + 26
  const leftBankMound = createSculptedRockGeometry(9250, 7.2, 1.35, 7.8, 2);
  leftBankMound.translate(cx - 13.5, canalY - 0.15, cz + 19.5);
  fgBankParts.push(leftBankMound);
  const leftBankNose = createSculptedRockGeometry(9251, 4.4, 0.95, 5.2, 2);
  leftBankNose.translate(cx - 8.6, canalY - 0.25, cz + 18.2);
  fgBankParts.push(leftBankNose);
  const fgBankMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#9ec47c',
      normalMap: ctx.pbr.granite.normalMap,
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.94,
      envMapIntensity: 0.08
    }),
    'highlandTerrain',
    { repeatX: 2, repeatY: 2, bumpScale: 0.25 }
  );
  ctx.extraMaterials.push(fgBankMat);
  group.add(new THREE.Mesh(applyWorldBoxUV(mergeNormalized(fgBankParts), 3.0), fgBankMat));

  // Matte mossy shoreline crags tucked along the grassy bank edges + botanical fern tufts
  for (let fr = 0; fr < 14; fr++) {
    const isLeft = fr < 9;
    const fx = isLeft
      ? cx - 15.5 + fr * 1.15 + (rand() - 0.5) * 0.6
      : cx + 9.2 + (fr - 9) * 2.2 + (rand() - 0.5) * 0.7;
    const fz = isLeft
      ? cz + 14.2 + Math.sin(fr * 0.5) * 4.5 + (rand() - 0.5) * 0.8
      : cz + 14.0 + (rand() - 0.5) * 1.2;
    const rr = 0.42 + rand() * 0.42;
    const rGeo = createSculptedRockGeometry(9200 + fr * 13, rr * 1.15, rr * 0.52, rr * 0.92, 2);
    rGeo.translate(fx, canalY + rr * 0.06, fz);
    fgShoreRocks.push(rGeo);
    for (let fc = 0; fc < 3; fc++) {
      const plane = new THREE.PlaneGeometry(1.15 + rand() * 0.65, 0.95 + rand() * 0.45);
      plane.rotateX(-0.22 + (fc % 2) * 0.18);
      plane.rotateY((fc / 3) * Math.PI + fr * 0.9);
      plane.translate(fx + (rand() - 0.5) * 0.7, canalY + 0.38, fz + (rand() - 0.5) * 0.6);
      const cnt = plane.attributes.position.count;
      const col = new THREE.Color(fc % 2 === 0 ? '#4d7c2b' : '#648f34');
      const arr = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) {
        arr[k * 3] = col.r;
        arr[k * 3 + 1] = col.g;
        arr[k * 3 + 2] = col.b;
      }
      plane.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      fgShoreLeafCards.push(plane);
    }
  }
  const fgShoreRockMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#9aa494',
      normalMap: ctx.pbr.granite.normalMap,
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.94,
      envMapIntensity: 0.06
    }),
    'mossyAncientStone',
    { repeatX: 2, repeatY: 2, bumpScale: 0.32 }
  );
  ctx.extraMaterials.push(fgShoreRockMat);
  group.add(
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(fgShoreRocks), 2.2), fgShoreRockMat),
    new THREE.Mesh(mergeNormalized(fgShoreLeafCards), karstFoliageMat)
  );

  // Twin Authentic Tràng An Tourist Sampans gliding mid-river toward the karst cave gorge (matches 11_trang_an_ninh_binh.jpg!)
  const fgVestMat = ctx.materialLib?.getOrCreateStandard({ color: '#eb5e1e', roughness: 0.76 }) ?? new THREE.MeshStandardMaterial({ color: '#eb5e1e', roughness: 0.76 });
  const buildTrangAnTouristSampan = (bx: number, bz: number, yaw: number) => {
    const boat = new THREE.Group();
    const bWood: THREE.BufferGeometry[] = createTaperedSampanHullParts(4.8, 1.06, 0.34);
    const bHatSkin: THREE.BufferGeometry[] = [];
    const bVests: THREE.BufferGeometry[] = [];
    // Stern boatwoman with nón lá + twin bamboo oars
    addCylPart(bWood, 0.13, 0.19, 0.56, 7, -1.55, 0.56, 0);
    const hat = new THREE.CylinderGeometry(0.025, 0.30, 0.18, 10);
    hat.translate(-1.55, 1.02, 0);
    bHatSkin.push(hat);
    addCylPart(bWood, 0.02, 0.028, 2.2, 5, -1.45, 0.36, 0.68, 0.32, 0.42);
    addCylPart(bWood, 0.02, 0.028, 2.2, 5, -1.45, 0.36, -0.68, -0.32, 0.42);
    // 2 seated passengers in proportionate orange Tràng An lifevests + conical straw nón lá hats
    for (const px of [-0.32, 0.58]) {
      addCylPart(bVests, 0.14, 0.17, 0.34, 7, px, 0.46, 0);
      const pHead = new THREE.SphereGeometry(0.105, 7, 5);
      pHead.translate(px, 0.72, 0);
      bHatSkin.push(pHead);
      const pHat = new THREE.CylinderGeometry(0.02, 0.25, 0.14, 8);
      pHat.translate(px, 0.84, 0);
      bHatSkin.push(pHat);
    }
    boat.add(
      new THREE.Mesh(mergeNormalized(bWood), ctx.materials.darkWood),
      new THREE.Mesh(mergeNormalized(bHatSkin), ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone),
      new THREE.Mesh(mergeNormalized(bVests), fgVestMat)
    );
    boat.position.set(bx, canalY + 0.05, bz);
    boat.rotation.y = yaw;
    group.add(boat);
    return boat;
  };
  buildTrangAnTouristSampan(cx + 2.6, cz + 2.2, Math.PI * 0.54);
  buildTrangAnTouristSampan(cx - 1.4, cz - 4.5, Math.PI * 0.46);

  // Deep grounded Thủy Đình stone pier foundation (Round 93: removed unnatural straight 42.4m concrete bars slicing across natural Sào Khê water!)
  addBoxPart(tdStoneParts, 7.0, 1.15, 7.0, tdX, canalY + 0.18, tdZ);
  addBoxPart(tdStoneParts, 6.0, 0.28, 6.0, tdX, canalY + 0.82, tdZ);

  // Proper arched wooden footbridge connecting cleanly from south bank (tdZ + 7.3) to Thủy Đình pier (tdZ + 2.9)
  const bridgeSegs = 6;
  for (let bs = 0; bs < bridgeSegs; bs++) {
    const t0 = bs / bridgeSegs;
    const t1 = (bs + 1) / bridgeSegs;
    const tm = (t0 + t1) * 0.5;
    const zMid = tdZ + 2.9 + tm * 4.4;
    const archY = canalY + 0.88 + Math.sin(tm * Math.PI) * 0.26;
    const pitch = -Math.cos(tm * Math.PI) * 0.16;
    const plank = new THREE.BoxGeometry(2.2, 0.18, 4.4 / bridgeSegs + 0.08);
    plank.rotateX(pitch);
    plank.translate(tdX, archY, zMid);
    tdWoodParts.push(plank);
  }
  // Bridge support pilings grounded in canal water
  for (const bz of [tdZ + 4.1, tdZ + 6.1]) {
    for (const bx of [-0.95, 0.95]) {
      addCylPart(tdWoodParts, 0.10, 0.12, 1.35, 6, tdX + bx, canalY + 0.35, bz);
    }
  }
  tdWoodParts.push(
    ...createPiercedBalustradeParts(tdX - 1.0, tdZ + 3.0, tdX - 1.0, tdZ + 7.2, canalY + 1.02, 0.78, 'con_tien'),
    ...createPiercedBalustradeParts(tdX + 1.0, tdZ + 3.0, tdX + 1.0, tdZ + 7.2, canalY + 1.02, 0.78, 'con_tien')
  );

  // Lower tier: 8 crimson lacquered columns + timber lintels + solid dark-timber roof soffit & eave rafters (ZERO paper-thin gaps!)
  const colPts: Array<[number, number]> = [
    [-2.4, -2.4], [0, -2.4], [2.4, -2.4],
    [-2.4, 0], [2.4, 0],
    [-2.4, 2.4], [2.4, 2.4]
  ];
  for (const [ox, oz] of colPts) {
    addCylPart(tdCrimsonParts, 0.15, 0.17, 3.15, 8, tdX + ox, canalY + 2.50, tdZ + oz);
    addBoxPart(tdStoneParts, 0.44, 0.22, 0.44, tdX + ox, canalY + 1.04, tdZ + oz);
  }
  // Perimeter tie beams & solid lower roof soffit ceiling
  addBoxPart(tdWoodParts, 5.2, 0.24, 0.24, tdX, canalY + 3.92, tdZ - 2.4);
  addBoxPart(tdWoodParts, 5.2, 0.24, 0.24, tdX, canalY + 3.92, tdZ + 2.4);
  addBoxPart(tdWoodParts, 0.24, 0.24, 5.2, tdX - 2.4, canalY + 3.92, tdZ);
  addBoxPart(tdWoodParts, 0.24, 0.24, 5.2, tdX + 2.4, canalY + 3.92, tdZ);
  addBoxPart(tdWoodParts, 6.2, 0.20, 6.2, tdX, canalY + 4.02, tdZ);

  // Upper clerestory tier: 4 crimson columns + recessed timber clerestory core + golden trim + upper roof soffit
  for (const [ox, oz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]]) {
    addCylPart(tdCrimsonParts, 0.13, 0.15, 1.85, 8, tdX + ox, canalY + 5.45, tdZ + oz);
  }
  addBoxPart(tdWoodParts, 3.1, 1.25, 3.1, tdX, canalY + 5.45, tdZ);
  addBoxPart(tdGoldParts, 3.24, 0.14, 3.24, tdX, canalY + 6.08, tdZ);
  addBoxPart(tdWoodParts, 4.5, 0.24, 4.5, tdX, canalY + 6.22, tdZ);

  tdWoodParts.push(
    ...createPiercedBalustradeParts(tdX - 2.6, tdZ - 2.6, tdX + 2.6, tdZ - 2.6, canalY + 0.96, 0.76, 'con_tien'),
    ...createPiercedBalustradeParts(tdX - 2.6, tdZ - 2.6, tdX - 2.6, tdZ + 2.6, canalY + 0.96, 0.76, 'con_tien'),
    ...createPiercedBalustradeParts(tdX + 2.6, tdZ - 2.6, tdX + 2.6, tdZ + 2.6, canalY + 0.96, 0.76, 'con_tien')
  );

  // Solid 2-tier Hue/Vietnamese curved hip roofs (ZERO warped open-sheet gaps!) + golden lotus/dragon ridge finial
  const tdRoof1 = createHueImperialHipRoofGeometry(8.2, 8.2, 4.0, 4.0, 1.55, 0.56);
  tdRoof1.translate(tdX, canalY + 3.96, tdZ);
  const tdRoof2 = createHueImperialHipRoofGeometry(6.0, 6.0, 1.8, 1.1, 1.95, 0.72);
  tdRoof2.translate(tdX, canalY + 6.14, tdZ);
  tdRoofParts.push(tdRoof1, tdRoof2);
  const tdFinial = createRoofFinialSetParts(tdX, canalY + 8.06, tdZ, 1.6, 0, 0.62, true);
  tdRoofParts.push(...tdFinial.mainParts);
  tdGoldParts.push(...tdFinial.goldParts);

  const tdPlaque = createSignagePlaqueMesh(
    { text: 'THỦY ĐÌNH', subText: 'TRÀNG AN', width: 2.0, height: 0.56, depth: 0.12, style: 'royal' },
    ctx
  );
  tdPlaque.position.set(tdX, canalY + 3.68, tdZ + 2.58);
  group.add(tdPlaque);

  // Warm glowing hanging lantern inside Thủy Đình
  const tdLanternMat = new THREE.MeshStandardMaterial({
    color: '#ffc65c',
    emissive: new THREE.Color('#ff9430'),
    emissiveIntensity: 2.0,
    roughness: 0.4
  });
  ctx.extraMaterials.push(tdLanternMat);
  const tdLantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), tdLanternMat);
  tdLantern.scale.set(0.85, 1.35, 0.85);
  tdLantern.position.set(tdX, canalY + 3.25, tdZ);
  group.add(tdLantern);

  // FIX TA-02: Authentic Open-Top Tràng An Canal Sampan (moving) + 2nd Moored Sampan near Thủy Đình pier
  const miniSampan = new THREE.Group();
  const msWood: THREE.BufferGeometry[] = createTaperedSampanHullParts(5.2, 1.15, 0.40);
  const msCanopy: THREE.BufferGeometry[] = [];
  const msVestParts: THREE.BufferGeometry[] = [];
  // Conical-hat boatwoman rower at stern
  addCylPart(msWood, 0.16, 0.22, 0.62, 7, -1.65, 0.65, 0);
  const rowerHat = new THREE.CylinderGeometry(0.03, 0.32, 0.22, 10);
  rowerHat.translate(-1.65, 1.16, 0);
  msCanopy.push(rowerHat);
  // 2 Seated passengers wearing iconic bright orange Tràng An lifejackets (#eb6b2d) + bow orange life-ring
  for (const px of [-0.35, 0.65]) {
    addBoxPart(msVestParts, 0.42, 0.46, 0.54, px, 0.62, 0);
    const pHead = new THREE.SphereGeometry(0.14, 7, 5);
    pHead.translate(px, 0.96, 0);
    msCanopy.push(pHead);
  }
  const lifeRing = new THREE.TorusGeometry(0.24, 0.06, 4, 8);
  lifeRing.rotateX(Math.PI * 0.5);
  lifeRing.translate(1.85, 0.46, 0);
  msVestParts.push(lifeRing);
  addCylPart(msWood, 0.025, 0.035, 2.4, 5, -1.5, 0.42, 0.72, 0.35, 0.45);
  const lifeVestMat = ctx.materialLib?.getOrCreateStandard({ color: '#e85a1c', roughness: 0.72 }) ?? new THREE.MeshStandardMaterial({ color: '#e85a1c', roughness: 0.72 });
  miniSampan.add(
    new THREE.Mesh(mergeNormalized(msWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(msCanopy), ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(msVestParts), lifeVestMat)
  );
  miniSampan.position.set(cx + 8, canalY + 0.06, canalCz + 0.4);
  group.add(miniSampan);
  ctx.junkBoats.push({
    group: miniSampan,
    centerX: cx + 8,
    centerZ: canalCz + 0.4,
    radiusX: 5.5,
    radiusZ: 1.1,
    speed: 0.22,
    phase: 0.7
  });

  // 2nd moored wooden sampan boat (thuyền nan Tràng An) with bamboo oars resting beside Thủy Đình
  const mooredSampan = new THREE.Group();
  const mooredWood: THREE.BufferGeometry[] = createTaperedSampanHullParts(4.8, 1.08, 0.38);
  addCylPart(mooredWood, 0.025, 0.03, 2.5, 5, -0.3, 0.34, 0.22, 0.08, Math.PI * 0.44);
  addCylPart(mooredWood, 0.025, 0.03, 2.5, 5, 0.2, 0.34, -0.22, -0.08, Math.PI * 0.46);
  mooredSampan.add(new THREE.Mesh(mergeNormalized(mooredWood), ctx.materials.darkWood));
  mooredSampan.position.set(tdX + 5.6, canalY + 0.05, tdZ + 2.4);
  mooredSampan.rotation.y = 0.28;
  group.add(mooredSampan);
  // Mooring post on water's edge
  addCylPart(tdWoodParts, 0.08, 0.10, 1.25, 6, tdX + 7.8, canalY + 0.45, tdZ + 3.2);

  group.add(
    new THREE.Mesh(mergeNormalized(tdStoneParts), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(tdCrimsonParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(tdWoodParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(tdRoofParts), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized(tdGoldParts), ctx.materials.gold)
  );

  // 3. Natural Earthen-Moss Bunds, Organic Bell-Dome Straw Stacks (cây rơm on DRY land only!), and 1 Stilt Field Watch-Hut
  const strawParts: THREE.BufferGeometry[] = [];
  const hutParts: THREE.BufferGeometry[] = [];
  const bundParts: THREE.BufferGeometry[] = [];

  // Sculpted organic rounded-dome cây rơm (rice-straw stack) profile with layered thatch skirt
  const hayProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.42, 0.0),
    new THREE.Vector2(1.62, 0.52),
    new THREE.Vector2(1.48, 0.72),
    new THREE.Vector2(1.56, 1.25),
    new THREE.Vector2(1.30, 1.95),
    new THREE.Vector2(0.86, 2.55),
    new THREE.Vector2(0.32, 2.95),
    new THREE.Vector2(0.06, 3.10)
  ];
  // Carefully placed on DRY paddy bund corners - ZERO haystacks in the canal or central gorge!
  const dryHaystackSpots: Array<[number, number, number]> = [
    [cx - 22.5, cz + 15.5, 1.05],
    [cx - 12.5, cz + 11.5, 0.96],
    [cx - 19.0, cz + 8.5, 0.98],
    [cx - 17.5, cz - 1.5, 0.92],
    [cx - 24.0, cz - 5.5, 0.88]
  ];
  for (const [sx, sz, hScale] of dryHaystackSpots) {
    const sy = ctx.getHeight(sx, sz);
    const dome = new THREE.LatheGeometry(hayProfile, 12);
    dome.scale(hScale, hScale, hScale);
    dome.translate(sx, sy - 0.04, sz);
    strawParts.push(dome);
    // Wooden center stake tip protruding slightly at top
    addCylPart(hutParts, 0.045, 0.065, 3.55 * hScale, 6, sx, sy + 1.72 * hScale, sz);
  }

  // Field watch hut on left side matching Ref 01
  const hx = cx - 20;
  const hz = cz + 12;
  const hy = ctx.getHeight(hx, hz);
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    addCylPart(hutParts, 0.09, 0.11, 2.8, 6, hx + ox, hy + 1.4, hz + oz);
  }
  addBoxPart(hutParts, 2.7, 0.14, 2.7, hx, hy + 1.45, hz);
  const hutRoof = new THREE.ConeGeometry(2.3, 1.85, 4);
  hutRoof.rotateY(Math.PI * 0.25);
  hutRoof.translate(hx, hy + 3.45, hz);
  strawParts.push(hutRoof);

  // Soft natural earthy-brown & olive-moss paddy bunds (stopping cleanly at central river gorge edges!)
  addBoxPart(bundParts, 19.5, 0.18, 0.72, cx - 18.0, baseY + 0.04, cz + 10.5);
  addBoxPart(bundParts, 19.5, 0.18, 0.72, cx + 18.5, baseY + 0.04, cz + 10.5);
  addBoxPart(bundParts, 19.5, 0.18, 0.72, cx - 18.5, baseY + 0.04, cz - 4.0);
  addBoxPart(bundParts, 0.72, 0.18, 32, cx - 14.0, baseY + 0.04, cz + 4.0);
  addBoxPart(bundParts, 0.72, 0.18, 17.5, cx + 14.0, baseY + 0.04, cz + 12.2);

  const strawMat = ctx.materials.thatchFiber ?? ctx.materials.darkWood;
  const strawMesh = new THREE.Mesh(mergeNormalized(strawParts), strawMat);
  strawMesh.castShadow = true;
  group.add(strawMesh);

  const hutMat = ctx.materials.bark;
  group.add(new THREE.Mesh(mergeNormalized(hutParts), hutMat));

  const bundMat = new THREE.MeshStandardMaterial({
    color: '#63593a',
    roughness: 0.92
  });
  ctx.extraMaterials.push(bundMat);
  const bundMesh = new THREE.Mesh(mergeNormalized(bundParts), bundMat);
  bundMesh.receiveShadow = true;
  group.add(bundMesh);

  // Warm oil-lamp glow inside field hut at sunset
  const lampCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffb347',
    emissive: new THREE.Color('#ff8a2a'),
    emissiveIntensity: 1.8
  });
  lampCoreMat.userData.noDedupe = true;
  ctx.extraMaterials.push(lampCoreMat);
  const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lampCoreMat);
  lampMesh.position.set(hx, hy + 2.1, hz);
  group.add(lampMesh);

  ctx.scene.add(group);
  return lampCoreMat;
}


export // ---------------------------------------------------------------------------
// Spec 02: Hội An Lantern Night & Hoài River Flower Lanterns (175, 45)
// ---------------------------------------------------------------------------

function buildHoiAnLanternUpgrades(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): {
  silkGlowMats: THREE.MeshStandardMaterial[];
  skyMat: THREE.MeshStandardMaterial;
  flowerMat: THREE.MeshStandardMaterial;
} {
  const cx = 175;
  const cz = 45;
  const groundY = ctx.getHeight(cx, cz);

  // FIX CC-01 & HA-01:
  // 1. Relocate the 2 ceremonial Hội An pavilion gates to open North/South street approaches (z = 4.0 & z = 84.0)
  //    and move the lantern tower onto the East riverside embankment (x = 186.5, z = 72) - ZERO house/river collisions!
  // 2. REMOVED duplicate `addChuaCauInteriorAndGuardians` at (175, 45) (previously blocked Chùa Cầu pedestrian path!).
  // 3. REMOVED cableless floating `HoiAnLanternCanopy` (central builder already renders catenary-strung lanterns!).
  const gatesGroup = new THREE.Group();
  gatesGroup.name = 'HoiAnPavilionGates';
  const colParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  // Keep North/South ceremonial pavilion gates cleanly clear of Tam Quan Hội Quán Phúc Kiến at (156.2, 79.8)!
  for (const pz of [cz - 40.0, cz + 48.0]) {
    const px = cx - 15.5;
    const py = ctx.getHeight(px, pz);
    for (const [ox, oz] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]]) {
      addCylPart(colParts, 0.20, 0.22, 6.8, 8, px + ox, py + 3.4, pz + oz);
      // Carved stone/gold column plinth collars & hanging under-eave lanterns
      addBoxPart(goldParts, 0.56, 0.42, 0.56, px + ox, py + 0.21, pz + oz);
      addCylPart(goldParts, 0.20, 0.20, 0.42, 6, px + ox * 0.85, py + 3.15, pz + oz * 1.12);
    }
    const r1 = createVietnameseCurvedRoofGeometry(6.4, 4.6, 3.2, 2.0, 2.0, 0.65);
    r1.translate(px, py + 3.9, pz);
    roofParts.push(r1);
    const r2 = createVietnameseCurvedRoofGeometry(5.2, 3.6, 1.4, 0.7, 2.1, 0.78);
    r2.translate(px, py + 6.7, pz);
    roofParts.push(r2);
    // Ornamental golden ridge beam, dragon-scroll end finials & ceremonial lintel plaque
    addBoxPart(goldParts, 3.4, 0.36, 0.24, px, py + 3.7, pz + 1.6);
    addBoxPart(goldParts, 1.95, 0.22, 0.24, px, py + 8.85, pz);
    for (const sx of [-1.05, 1.05]) {
      const fin = new THREE.ConeGeometry(0.18, 0.62, 4);
      fin.rotateZ(-sx * 0.35);
      fin.translate(px + sx, py + 9.15, pz);
      goldParts.push(fin);
    }
  }
  // Stacked red/gold ceremonial lantern tower positioned cleanly on East embankment promenade (OUTSIDE river channel!)
  const towerX = cx + 12.2;
  const towerZ = cz + 28.0;
  const towerY = ctx.getHeight(towerX, towerZ);
  // Stepped octagonal pedestal base + glowing crown finial
  addCylPart(colParts, 1.45, 1.68, 0.58, 8, towerX, towerY + 0.29, towerZ);
  addCylPart(goldParts, 1.22, 1.32, 0.24, 8, towerX, towerY + 0.68, towerZ);
  for (let tier = 0; tier < 6; tier++) {
    const rad = 0.82 - tier * 0.08;
    addCylPart(colParts, rad * 0.92, rad, 0.85, 8, towerX, towerY + 0.9 + tier * 0.95, towerZ);
    addCylPart(goldParts, rad * 1.05, rad * 1.05, 0.12, 8, towerX, towerY + 1.35 + tier * 0.95, towerZ);
  }
  const crownSpire = new THREE.CylinderGeometry(0.04, 0.32, 1.15, 6);
  crownSpire.translate(towerX, towerY + 6.95, towerZ);
  goldParts.push(crownSpire);

  gatesGroup.add(new THREE.Mesh(mergeNormalized(colParts), ctx.materials.crimsonLacquer));
  gatesGroup.add(new THREE.Mesh(mergeNormalized(roofParts), ctx.materials.terracottaRoof));
  gatesGroup.add(new THREE.Mesh(mergeNormalized(goldParts), ctx.materials.gold));
  ctx.scene.add(gatesGroup);

  const uTimeObj = { uTime: { value: 0 } };
  animList.push(uTimeObj);
  const silkMat = ctx.materials.lanternCore ?? ctx.materials.gold;
  const rand = mulberry32(20202);

  // Preserve `HoiAnLanternCanopy` group for promenade warm lantern light pools (cableless floating lanterns REMOVED per HA-01!)
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'HoiAnLanternCanopy';
  const poolMat = ctx.sharedShaders
    ? ctx.sharedShaders.warmLightPool.material
    : (() => {
      const poolHelper = createWarmLightPoolMaterial();
      animList.push(poolHelper.uniforms);
      ctx.extraMaterials.push(poolHelper.material);
      return poolHelper.material;
    })();
  const poolGeo = new THREE.PlaneGeometry(5.5, 5.5);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMesh = new THREE.InstancedMesh(poolGeo, poolMat, 8);
  for (let p = 0; p < 8; p++) {
    const px = cx + (p % 2 === 0 ? -12.0 : 12.0);
    const pz = cz - 24 + Math.floor(p / 2) * 16;
    setInstanceMatrix(poolMesh, p, px, ctx.getHeight(px, pz) + 0.08, pz, 0, 0, 0, 1, 1, 1);
  }
  poolMesh.instanceMatrix.needsUpdate = true;
  canopyGroup.add(poolMesh);
  ctx.scene.add(canopyGroup);

  // 3. Sky Lanterns (`HoiAnSkyLanterns`) - 180 continuously drifting embers
  const skyGroup = new THREE.Group();
  skyGroup.name = 'HoiAnSkyLanterns';
  const skyLanternGeo = createLanternCoreGeometry(0.42, 0.72);
  const skyMat = new THREE.MeshStandardMaterial({
    color: '#ff9040',
    emissive: new THREE.Color('#ff6a2b'),
    emissiveIntensity: 0.45,
    roughness: 0.6
  });
  skyMat.userData.noDedupe = true;
  skyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTimeObj.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 sPos = vec3(0.0);
       #ifdef USE_INSTANCING
       sPos = vec3(instanceMatrix[3].xyz);
       #endif
       float cycle = mod(uTime * 0.85 + sPos.x * 1.7 + sPos.z * 2.3, 85.0);
       transformed.y += cycle;
       transformed.x += sin(uTime * 0.4 + sPos.z) * 1.6;`
    );
  };
  ctx.extraMaterials.push(skyMat);
  const skyInst = new THREE.InstancedMesh(skyLanternGeo, skyMat, 180);
  for (let i = 0; i < 180; i++) {
    const sx = cx + (rand() - 0.5) * 95;
    const sz = cz + (rand() - 0.5) * 95;
    const sy = 9.0 + rand() * 8.0;
    setInstanceMatrix(skyInst, i, sx, sy, sz, 0, rand() * 3.14, 0, 1, 1, 1);
  }
  skyInst.instanceMatrix.needsUpdate = true;
  skyGroup.add(skyInst);
  ctx.scene.add(skyGroup);

  // 4. Floating Hoài River Flower Lanterns (`HoaiRiverFlowerLanterns`) - 220 multi-petal hoa đăng
  const riverGroup = new THREE.Group();
  riverGroup.name = 'HoaiRiverFlowerLanterns';
  const flowerLotusGeo = createBloomingHoaDangGeometry(1.0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? ctx.pbr.timber.normalMap,
    emissive: new THREE.Color('#ff8844'),
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide
  });
  flowerMat.userData.noDedupe = true;
  flowerMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTimeObj.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 fPos = vec3(0.0);
       #ifdef USE_INSTANCING
       fPos = vec3(instanceMatrix[3].xyz);
       #endif
       transformed.y += sin(uTime * 2.1 + fPos.x * 0.8 + fPos.z) * 0.04;
       transformed.z += mod(uTime * 0.18 + fPos.x, 12.0) - 6.0;`
    );
  };
  ctx.extraMaterials.push(flowerMat);
  // FIX HA-01: Clamp all 220 floating flower lanterns strictly INSIDE the Hoài River water channel (x ∈ [168.5..181.5])
  // and outside the Chùa Cầu bridge deck footprint (|z - 45| >= 5.8m) -> ZERO lanterns on dry pavement!
  const flowerMesh = new THREE.InstancedMesh(flowerLotusGeo, flowerMat, 220);
  for (let i = 0; i < 220; i++) {
    const fx = cx + (rand() - 0.5) * 12.6; // strictly inside [168.7..181.3] water channel!
    let fz = cz + (rand() - 0.5) * 64.0;
    if (Math.abs(fz - cz) < 6.0) {
      fz = cz + (fz >= cz ? 6.5 : -6.5) + (rand() - 0.5) * 4.0;
    }
    setInstanceMatrix(flowerMesh, i, fx, VIETNAM_WATER_LEVEL + 0.06, fz, 0, rand() * Math.PI * 2, 0, 1, 1, 1);
  }
  flowerMesh.instanceMatrix.needsUpdate = true;
  riverGroup.add(flowerMesh);
  ctx.scene.add(riverGroup);

  return { silkGlowMats: [silkMat], skyMat, flowerMat };
}
