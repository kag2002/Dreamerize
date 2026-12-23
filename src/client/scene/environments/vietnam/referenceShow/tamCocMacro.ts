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



export function buildTamCocMacroValley(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): { group: THREE.Group; lampMat: THREE.MeshStandardMaterial } {
  const cx = 680;
  const cz = -320;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 165 });
  const group = new THREE.Group();
  group.name = 'TamCocMacroKarstValley';
  const rand = mulberry32(11011);

  // 1. 19 Rugged Stratified Tam Cốc Limestone Massifs clad in Lush Sunlit Emerald Jungle Foliage (1:1 Ninh Bình karst!)
  const rockParts: THREE.BufferGeometry[] = [];
  const tcFoliageParts: THREE.BufferGeometry[] = [];
  const tcPalette = ['#387624', '#4e8f2c', '#65a634', '#295b1d', '#79b53e'];
  const pushTcSpray = (sx: number, sy: number, sz: number, cardW: number, cardH: number, seed: number) => {
    const col = new THREE.Color(tcPalette[seed % tcPalette.length]);
    for (let c = 0; c < 3; c++) {
      const plane = new THREE.PlaneGeometry(cardW, cardH);
      plane.rotateX((c % 2 === 0 ? 1 : -1) * (0.28 + c * 0.14));
      plane.rotateZ(((c + seed) % 3 - 1) * 0.22);
      plane.rotateY(seed * 0.7 + (c / 3) * Math.PI);
      plane.translate(sx, sy, sz);
      const cnt = plane.attributes.position.count;
      const arr = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) {
        arr[k * 3] = col.r;
        arr[k * 3 + 1] = col.g;
        arr[k * 3 + 2] = col.b;
      }
      plane.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      tcFoliageParts.push(plane);
    }
  };

  const towerDefs: Array<[number, number, number, number]> = [
    [-125, -45, 24, 62], [-48, -58, 28, 76], [42, -52, 26, 72], [154, -58, 22, 65], // Shifted tower 4 from [132, -40] to [154, -58] to keep Chùa Hạ & Bích Động 100% unburied!
    [-165, -92, 30, 88], [-88, -104, 34, 102], [4, -108, 36, 114], [92, -102, 32, 96], [172, -88, 28, 82],
    [-188, -148, 34, 118], [-115, -162, 38, 134], [-35, -172, 42, 152], [48, -168, 40, 145], [128, -158, 36, 126], [192, -142, 32, 108],
    [-148, 25, 22, 58], [154, 28, 24, 64], [-178, -22, 26, 72], [182, -18, 26, 74]
  ];
  for (let i = 0; i < towerDefs.length; i++) {
    const [dx, dz, rad, h] = towerDefs[i];
    const gx = cx + dx;
    const gz = cz + dz;
    const ty = ctx.getHeight(gx, gz) - 5.0;
    const tower = new THREE.CylinderGeometry(rad * 0.42, rad * 1.15, h * 0.92, 16, 8);
    const pos = tower.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const ang = Math.atan2(vz, vx);
      const yn = clamp01((vy + h * 0.46) / (h * 0.92));
      const cliffFlute =
        0.84 +
        0.18 * Math.sin(ang * 3.0 + i * 1.9) +
        0.11 * Math.cos(ang * 6.0 - i * 1.2) +
        0.07 * noise2D(Math.cos(ang) * 2.2 + yn * 2.5, Math.sin(ang) * 2.2, i);
      const strataLedge = 1.0 + 0.08 * Math.sin(yn * Math.PI * 8.0 + i);
      const crownPinch = yn > 0.72 ? 1.0 - Math.pow((yn - 0.72) / 0.28, 1.35) * 0.48 : 1.0;
      pos.setXYZ(v, vx * cliffFlute * strataLedge * crownPinch, vy + h * 0.46, vz * cliffFlute * strataLedge * crownPinch);
    }
    tower.computeVertexNormals();
    tower.translate(gx, ty, gz);
    rockParts.push(tower);

    for (let s = 0; s < 3; s++) {
      const sa = (s / 3) * Math.PI * 2 + i * 1.3;
      const sr = rad * (s === 0 ? 0.14 : 0.42);
      const sRad = rad * (s === 0 ? 0.32 : 0.38);
      const sH = h * (s === 0 ? 0.12 : 0.20);
      const crag = createSculptedRockGeometry(1050 + i * 11 + s, sRad, sH, sRad * 0.88, 2);
      crag.translate(gx + Math.cos(sa) * sr, ty + h * (s === 0 ? 0.82 : 0.56), gz + Math.sin(sa) * sr);
      rockParts.push(crag);
    }

    // Lush tropical botanical leaf-card jungle foliage seated ON the exact fluted karst exterior (never buried inside rock!)
    for (let cl = 0; cl < 130; cl++) {
      const hFrac = 0.08 + rand() * 0.88;
      const ang = (cl / 130) * Math.PI * 2 + rand() * 0.45;
      if (Math.sin(ang) > 0.56 && Math.abs(Math.cos(ang)) < 0.20 && hFrac > 0.34 && hFrac < 0.58) continue;
      const yn = clamp01(hFrac);
      const baseTaper = 1.15 - (1.15 - 0.42) * yn;
      const cliffFlute =
        0.84 +
        0.18 * Math.sin(ang * 3.0 + i * 1.9) +
        0.11 * Math.cos(ang * 6.0 - i * 1.2) +
        0.07 * noise2D(Math.cos(ang) * 2.2 + yn * 2.5, Math.sin(ang) * 2.2, i);
      const strataLedge = 1.0 + 0.08 * Math.sin(yn * Math.PI * 8.0 + i);
      const crownPinch = yn > 0.72 ? 1.0 - Math.pow((yn - 0.72) / 0.28, 1.35) * 0.48 : 1.0;
      const clR = rad * baseTaper * cliffFlute * strataLedge * crownPinch * (0.98 + rand() * 0.12);
      const cSize = Math.min(16.5, (9.4 + rand() * 5.8) * (1.0 - hFrac * 0.14));
      pushTcSpray(gx + Math.cos(ang) * clR, ty + h * 0.92 * hFrac, gz + Math.sin(ang) * clR, cSize, cSize * 0.88, i * 31 + cl);
    }
    // Dense summit jungle crown eliminating bare grey thumbs on Tam Cốc peaks
    for (let tp = 0; tp < 18; tp++) {
      const ta = (tp / 18) * Math.PI * 2 + i;
      const tr = rad * (0.08 + rand() * 0.32);
      const cSize = 9.5 + rand() * 5.2;
      pushTcSpray(gx + Math.cos(ta) * tr, ty + h * (0.82 + rand() * 0.14), gz + Math.sin(ta) * tr, cSize, cSize * 0.85, i * 73 + tp);
    }
  }
  const rockMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#d4d8ce',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(3.2, 3.2),
      roughnessMap: ctx.pbr.granite.roughnessMap,
      roughness: 0.9
    }),
    'karstLimestone',
    { repeatX: 4, repeatY: 4, bumpScale: 0.42 }
  );
  rockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTcWorldPos;\nvarying vec3 vTcWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTcWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTcWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTcWorldPos;
         varying vec3 vTcWorldNormal;
         float tcHash(vec3 p) {
           p = fract(p * 0.3183099 + 0.1);
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float tcNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(tcHash(i + vec3(0,0,0)), tcHash(i + vec3(1,0,0)), f.x),
                 mix(tcHash(i + vec3(0,1,0)), tcHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(tcHash(i + vec3(0,0,1)), tcHash(i + vec3(1,0,1)), f.x),
                 mix(tcHash(i + vec3(0,1,1)), tcHash(i + vec3(1,1,1)), f.x), f.y), f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Sunlit Ninh Bình karst shader: crisp vertical pale silver-grey limestone streaks + lush sunlit emerald jungle slopes!
         float n1 = tcNoise(vec3(vTcWorldPos.x * 0.22, vTcWorldPos.y * 0.08, vTcWorldPos.z * 0.22));
         float n2 = tcNoise(vTcWorldPos * 0.72 + vec3(7.1, 3.4, 9.2));
         float fbm = n1 * 0.56 + n2 * 0.44;
         float upSlope = smoothstep(-0.18, 0.36, vTcWorldNormal.y);
         float jungleMask = clamp(upSlope * 0.86 + (fbm - 0.28) * 0.90, 0.0, 0.95);
         vec3 paleCliffTint = vec3(0.68, 0.70, 0.65) * (0.68 + 0.38 * fbm);
         vec3 deepJungleTint = mix(vec3(0.14, 0.32, 0.05), vec3(0.28, 0.50, 0.09), fbm);
         diffuseColor.rgb *= mix(paleCliffTint, deepJungleTint, jungleMask);`
      );
  };
  const mossMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#6b855e',
      normalMap: ctx.pbr.granite.normalMap,
      roughness: 0.86
    }),
    'highlandTerrain',
    { repeatX: 3, repeatY: 3, bumpScale: 0.28 }
  );
  const tcFoliageMat = new THREE.MeshStandardMaterial({
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    vertexColors: true,
    roughness: 0.86,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(rockMat, mossMat, tcFoliageMat);
  const rockMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(rockParts), 10.0), rockMat);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  const tcFoliageMesh = new THREE.Mesh(mergeNormalized(tcFoliageParts), tcFoliageMat);
  tcFoliageMesh.castShadow = true;
  tcFoliageMesh.receiveShadow = true;
  group.add(rockMesh, tcFoliageMesh);

  // 2. 3,400 Backlit Golden Rice Clumps - Lush Golden Clumps with 3 Arching Blades + 1 Drooping Grain Panicle & Botanical Vertex Gradient
  const bladeParts: THREE.BufferGeometry[] = [];
  // 2 arching tapered rice blades arranged in a natural spreading clump (6 tris/clump budget-balanced)
  for (let b = 0; b < 2; b++) {
    const blade = new THREE.PlaneGeometry(0.26, 0.94, 1, 1);
    const bp = blade.attributes.position;
    const ang = (b / 2) * Math.PI + (b % 2) * 0.35;
    for (let v = 0; v < bp.count; v++) {
      const yv = bp.getY(v) + 0.47;
      const t = clamp01(yv / 0.94);
      // Natural arching splay outward as height increases
      const splay = 0.26 * t * t;
      const taper = 1.0 - t * 0.72;
      const xLocal = bp.getX(v) * taper + Math.cos(ang) * splay;
      const zLocal = bp.getZ(v) + Math.sin(ang) * splay;
      bp.setXYZ(v, xLocal, yv * (1.0 - t * t * 0.12), zLocal);
    }
    blade.computeVertexNormals();
    // Vertex color gradient: rich chartreuse stalk at base -> warm golden amber at tips
    const bColors: number[] = [];
    const baseCol = new THREE.Color('#789c32');
    const tipCol = new THREE.Color('#f0c446');
    const vCol = new THREE.Color();
    for (let v = 0; v < bp.count; v++) {
      const t = clamp01((bp.getY(v) + 0.05) / 0.94);
      vCol.copy(baseCol).lerp(tipCol, t * 0.9);
      bColors.push(vCol.r, vCol.g, vCol.b);
    }
    blade.setAttribute('color', new THREE.Float32BufferAttribute(bColors, 3));
    bladeParts.push(blade);
  }
  // 1 drooping heavy golden grain panicle (*bông lúa chín uốn cong trĩu hạt*)
  {
    const panicle = new THREE.PlaneGeometry(0.20, 0.46, 1, 1);
    const pPos = panicle.attributes.position;
    const pAng = 0.55;
    for (let v = 0; v < pPos.count; v++) {
      const yv = pPos.getY(v) + 0.23;
      const t = clamp01(yv / 0.46);
      // Classic drooping crescent curve of heavy ripe rice heads
      const archY = 0.72 + Math.sin(t * Math.PI * 0.82) * 0.18 - t * t * 0.20;
      const archOut = 0.10 + t * 0.36;
      const wMod = 0.55 + 0.65 * Math.sin(t * Math.PI);
      const px = pPos.getX(v) * wMod + Math.cos(pAng) * archOut;
      const pz = pPos.getZ(v) + Math.sin(pAng) * archOut;
      pPos.setXYZ(v, px, archY, pz);
    }
    panicle.computeVertexNormals();
    const pColors: number[] = [];
    const grainCol = new THREE.Color('#f5cc4e');
    for (let v = 0; v < pPos.count; v++) {
      pColors.push(grainCol.r, grainCol.g, grainCol.b);
    }
    panicle.setAttribute('color', new THREE.Float32BufferAttribute(pColors, 3));
    bladeParts.push(panicle);
  }
  const riceGeo = mergeNormalized(bladeParts);
  const riceUniform = { uTime: { value: 0 } };
  animList.push(riceUniform);
  const riceMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? ctx.pbr.timber.normalMap,
    roughness: 0.62,
    side: THREE.DoubleSide
  });
  riceMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = riceUniform.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 ip = vec3(0.0);
       #ifdef USE_INSTANCING
       ip = vec3(instanceMatrix[3].xyz);
       #endif
       float ht = clamp(position.y / 0.96, 0.0, 1.0);
       transformed.x += sin(uTime * 1.8 + ip.x * 0.14 + ip.z * 0.12) * ht * ht * 0.15;
       transformed.z += cos(uTime * 1.4 + ip.z * 0.16) * ht * ht * 0.09;`
    );
  };
  ctx.extraMaterials.push(riceMat);
  const riceCount = 9200;
  const riceInst = new THREE.InstancedMesh(riceGeo, riceMat, riceCount);
  const tamCocPaddyPalette = [
    new THREE.Color('#2d7524'), // lush deep emerald paddy
    new THREE.Color('#5a982e'), // vibrant emerald-chartreuse rice
    new THREE.Color('#b59028'), // rich maturing golden-olive paddy
    new THREE.Color('#daa832')  // sunlit warm harvest rice
  ];
  const isInsideKarst = (x: number, z: number): boolean => {
    for (const [dx, dz, rad] of towerDefs) {
      if (Math.hypot(x - (cx + dx), z - (cz + dz)) < rad * 1.12) return true;
    }
    return false;
  };
  let placed = 0;
  for (let i = 0; i < riceCount * 2 && placed < riceCount; i++) {
    // Round 89: Dedicate the first 2,400 instances to dense hero golden-emerald Tam Cốc valley paddies right up to Ngô Đồng banks!
    const isHeroForeground = i < 3200 && placed < 2400;
    const rx = isHeroForeground
      ? cx + (rand() - 0.5) * 165
      : cx + (rand() - 0.5) * 280;
    const rz = isHeroForeground
      ? cz + 14 + (rand() - 0.5) * 110
      : cz + 26 + (rand() - 0.5) * 192;
    const canalZ = -308.0 + 18.0 * Math.sin((rx - cx) * 0.016);
    if (Math.abs(rz - canalZ) < 9.2) continue;
    if (isInsideKarst(rx, rz)) continue;
    // Leave crisp narrow mud-bund lanes every 36m (Z) and 40m (X) for authentic patchwork paddy geometry!
    const localCellX = ((rx - (cx - 140)) % 40 + 40) % 40;
    const localCellZ = ((rz - (cz - 72)) % 36 + 36) % 36;
    if (localCellX < 0.85 || localCellX > 39.15 || localCellZ < 0.85 || localCellZ > 35.15) continue;
    const ry = ctx.getHeight(rx, rz);
    if (ry < 0.05) continue;
    // Natural multi-tone Tam Cốc patchwork harvest plots (emerald + chartreuse + golden harvest bands)
    const plotX = Math.floor((rx - (cx - 140)) / 40);
    const plotZ = Math.floor((rz - (cz - 72)) / 36);
    const plotHash = clamp01(0.5 + 0.5 * Math.sin(plotX * 2.17 + plotZ * 3.41 + 0.6));
    const bandIdx = Math.min(tamCocPaddyPalette.length - 1, Math.floor(plotHash * tamCocPaddyPalette.length));
    const pCol = tamCocPaddyPalette[bandIdx].clone().offsetHSL((rand() - 0.5) * 0.025, 0, (rand() - 0.5) * 0.06);
    // Riper golden plots grow fuller & lusher to blanket Tam Cốc valley without bare mud gaps
    const ripenessBoost = (isHeroForeground ? 1.32 : 1.18) + bandIdx * 0.11;
    const sc = (2.65 + rand() * 1.05) * ripenessBoost;
    setInstanceMatrix(riceInst, placed, rx, ry, rz, (rand() - 0.5) * 0.12, rand() * 6.28, (rand() - 0.5) * 0.12, sc, sc * 0.88, sc);
    riceInst.setColorAt(placed, pCol);
    placed++;
  }
  riceInst.count = placed;
  riceInst.instanceMatrix.needsUpdate = true;
  if (riceInst.instanceColor) riceInst.instanceColor.needsUpdate = true;
  group.add(riceInst);

  // 3. FIX TA-04 + TA-05: 11 Rounded Bell-Shaped Straw Stacks (đống rơm), Grassy Earthen Bunds & 2 Gable-Thatched Watch Huts!
  const strawParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const bundEarthParts: THREE.BufferGeometry[] = [];
  const strawCoords: Array<[number, number]> = [
    [cx - 98, cz + 65], [cx - 88, cz + 72], [cx - 72, cz + 62], [cx - 114, cz + 48],
    [cx - 64, cz + 42], [cx + 88, cz + 68], [cx + 102, cz + 56], [cx + 118, cz + 74],
    [cx + 76, cz + 42], [cx - 42, cz + 82], [cx + 46, cz + 84]
  ];
  // Traditional bell-shaped haystack profile (*đống rơm vàng làng quê Bắc Bộ*)
  const hayProfile = [
    new THREE.Vector2(0.92, 0.0),
    new THREE.Vector2(1.56, 0.48),
    new THREE.Vector2(1.85, 1.22),
    new THREE.Vector2(1.74, 1.88),
    new THREE.Vector2(1.88, 1.98), // Thatch rain-eaves drip overhang
    new THREE.Vector2(1.52, 2.38),
    new THREE.Vector2(1.08, 2.96),
    new THREE.Vector2(0.46, 3.48),
    new THREE.Vector2(0.08, 3.82)
  ];
  for (const [sx, sz] of strawCoords) {
    const sy = Math.max(1.2, ctx.getHeight(sx, sz));
    const haystack = new THREE.LatheGeometry(hayProfile, 8);
    haystack.translate(sx, sy, sz);
    strawParts.push(haystack);
    // Central bamboo retaining pole (*cọc rơm*) poking through the apex
    addCylPart(timberParts, 0.05, 0.065, 4.6, 6, sx, sy + 2.3, sz);
  }
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#ffb347',
    emissive: new THREE.Color('#ff8a2a'),
    emissiveIntensity: 1.8
  });
  lampMat.userData.noDedupe = true;
  ctx.extraMaterials.push(lampMat);
  for (const [hx, hz] of [[cx - 92, cz + 76], [cx + 96, cz + 62]] as Array<[number, number]>) {
    const hy = Math.max(1.2, ctx.getHeight(hx, hz));
    for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      addCylPart(timberParts, 0.10, 0.12, 3.2, 6, hx + ox, hy + 1.6, hz + oz);
    }
    addBoxPart(timberParts, 3.0, 0.16, 3.0, hx, hy + 1.65, hz);
    // Authentic 2-slope thatched gable roof instead of 4-sided pyramid cone (TA-05!)
    const roof = createGableRoofGeometry(3.8, 3.4, 1.45, 0.16, 'x');
    roof.translate(hx, hy + 3.05, hz);
    strawParts.push(roof);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampMat);
    lamp.position.set(hx, hy + 2.35, hz);
    group.add(lamp);
  }
  // FIX TA-04 + Bug B18: Grassy earthen rice bunds (#4d5c2b) in authentic E-W & N-S patchwork grid following terrain height & clipped cleanly at Ngô Đồng banks!
  const canalCenterZ = (x: number): number => -308.0 + 18.0 * Math.sin((x - cx) * 0.016);
  for (let b = -2; b <= 2; b++) {
    const bundZ = cz + b * 36;
    const xMin = cx - 130;
    const xMax = cx + 130;
    const stepX = 4.0;
    let segStart: number | null = null;
    for (let x = xMin; x <= xMax + 0.01; x += stepX) {
      const inCanal = Math.abs(bundZ - canalCenterZ(x)) < 15.0 || ctx.getHeight(x, bundZ) < 0.45 || isInsideKarst(x, bundZ);
      const atEnd = x >= xMax - 0.01;
      if (!inCanal && segStart === null) {
        segStart = x;
      } else if ((inCanal || atEnd) && segStart !== null) {
        const segEnd = inCanal ? x - stepX : xMax;
        const segLen = segEnd - segStart;
        if (segLen >= 3.0) {
          const midX = (segStart + segEnd) * 0.5;
          const bY = Math.max(0.85, ctx.getHeight(midX, bundZ));
          addBoxPart(bundEarthParts, segLen, 0.36, 0.72, midX, bY + 0.12, bundZ);
        }
        segStart = null;
      }
    }
  }
  // Transverse N-S raised mud bunds dividing Tam Cốc paddies into realistic rectangular plots
  for (let bx = -3; bx <= 3; bx++) {
    const bundX = cx - 120 + (bx + 3) * 40;
    const zMin = cz - 72;
    const zMax = cz + 72;
    const stepZ = 4.0;
    let segStartZ: number | null = null;
    for (let z = zMin; z <= zMax + 0.01; z += stepZ) {
      const inCanal = Math.abs(z - canalCenterZ(bundX)) < 15.0 || ctx.getHeight(bundX, z) < 0.45 || isInsideKarst(bundX, z);
      const atEnd = z >= zMax - 0.01;
      if (!inCanal && segStartZ === null) {
        segStartZ = z;
      } else if ((inCanal || atEnd) && segStartZ !== null) {
        const segEndZ = inCanal ? z - stepZ : zMax;
        const segLenZ = segEndZ - segStartZ;
        if (segLenZ >= 3.0) {
          const midZ = (segStartZ + segEndZ) * 0.5;
          const bY = Math.max(0.85, ctx.getHeight(bundX, midZ));
          addBoxPart(bundEarthParts, 0.68, 0.36, segLenZ, bundX, bY + 0.12, midZ);
        }
        segStartZ = null;
      }
    }
  }
  if (bundEarthParts.length > 0) {
    const bundGrassMat = applyVietnamPhotoTexture(
      new THREE.MeshStandardMaterial({ color: '#7e9158', roughness: 0.90 }),
      'highlandTerrain',
      { repeatX: 2, repeatY: 2, bumpScale: 0.22 }
    );
    ctx.extraMaterials.push(bundGrassMat);
    group.add(new THREE.Mesh(mergeNormalized(bundEarthParts), bundGrassMat));
  }

  // FIX Bug B1: Build Bến Đò Tam Cốc landing pier BEFORE mergeNormalized(timberParts) & place stairs in stone!
  const pierStoneParts: THREE.BufferGeometry[] = [];
  const pierX = cx - 115;
  const pierZ = -316.0;
  addBoxPart(timberParts, 9.2, 0.30, 4.4, pierX, 0.42, pierZ);
  for (const [px, pz] of [[-4.0, -1.9], [0, -1.9], [4.0, -1.9], [-4.0, 1.9], [0, 1.9], [4.0, 1.9]]) {
    addCylPart(timberParts, 0.13, 0.15, 2.3, 6, pierX + px, 0.35, pierZ + pz);
  }
  timberParts.push(
    ...createPiercedBalustradeParts(pierX - 4.2, pierZ - 2.0, pierX + 4.2, pierZ - 2.0, 0.56, 0.88, 'bamboo_x')
  );
  for (let st = 0; st < 3; st++) {
    addBoxPart(pierStoneParts, 7.6 - st * 0.4, 0.22, 0.95, pierX, 0.26 - st * 0.16, pierZ + 2.45 + st * 0.75);
  }
  const benDoPlaque = createSignagePlaqueMesh(
    { text: 'BẾN ĐÒ TAM CỐC', subText: 'NINH BÌNH', width: 3.0, height: 0.78, depth: 0.14, style: 'royal' },
    ctx
  );
  benDoPlaque.position.set(pierX, 2.45, pierZ - 2.05);
  group.add(benDoPlaque);
  addCylPart(timberParts, 0.11, 0.13, 2.5, 6, pierX - 1.4, 1.25, pierZ - 2.05);
  addCylPart(timberParts, 0.11, 0.13, 2.5, 6, pierX + 1.4, 1.25, pierZ - 2.05);

  // Natural golden straw thatch material (NO timber wood grain on straw!)
  const strawMat = new THREE.MeshStandardMaterial({
    color: '#d4a144',
    roughness: 0.94,
    metalness: 0.02
  });
  ctx.extraMaterials.push(strawMat);
  group.add(
    new THREE.Mesh(mergeNormalized(strawParts), strawMat),
    new THREE.Mesh(mergeNormalized(timberParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(pierStoneParts), ctx.materials.stone)
  );

  // 4. Hang Cả Xuyên Thủy Tam Cốc (Organic Sculpted 50m Limestone Tunnel + Stalactites) & Foot-Oar Sampans
  const caveParts: THREE.BufferGeometry[] = [];
  const stalactiteParts: THREE.BufferGeometry[] = [];

  // 4.1 Organic 42m-long sculpted limestone arched grotto nestled under the western karst range (cx - 88) - opens sweeping central Tam Cốc valley vista!
  const caveX = cx - 88;
  const caveZ = -308.0 + 18.0 * Math.sin(-88 * 0.016);
  const tunnelLen = 42.0;
  const tunnelOuterHalfW = 24.0;
  const tunnelOuterH = 22.5;
  const archHalfW = 10.6;
  const archCrownY = 11.4;
  const tunnelShape = new THREE.Shape();
  tunnelShape.moveTo(-tunnelOuterHalfW, -1.5);
  tunnelShape.lineTo(tunnelOuterHalfW, -1.5);
  tunnelShape.lineTo(tunnelOuterHalfW * 0.86, tunnelOuterH * 0.65);
  tunnelShape.quadraticCurveTo(tunnelOuterHalfW * 0.45, tunnelOuterH * 1.12, 0, tunnelOuterH);
  tunnelShape.quadraticCurveTo(-tunnelOuterHalfW * 0.45, tunnelOuterH * 1.12, -tunnelOuterHalfW * 0.86, tunnelOuterH * 0.65);
  tunnelShape.closePath();

  const tunnelHole = new THREE.Path();
  tunnelHole.moveTo(-archHalfW, -1.5);
  tunnelHole.lineTo(-archHalfW, 4.2);
  tunnelHole.absarc(0, 4.2, archHalfW, Math.PI, 0, true);
  tunnelHole.lineTo(archHalfW, -1.5);
  tunnelHole.closePath();
  tunnelShape.holes.push(tunnelHole);

  const tunnelGeo = new THREE.ExtrudeGeometry(tunnelShape, {
    depth: tunnelLen,
    steps: 14,
    bevelEnabled: false,
    curveSegments: 18
  });
  tunnelGeo.translate(0, 0, -tunnelLen * 0.5);
  tunnelGeo.rotateY(Math.PI * 0.5); // span 50m along X, arch opening along Z
  // Organically sculpt outer limestone rock walls & craggy arch ceiling while keeping river channel navigable
  const tPos = tunnelGeo.attributes.position;
  for (let v = 0; v < tPos.count; v++) {
    let vx = tPos.getX(v);
    let vy = tPos.getY(v);
    let vz = tPos.getZ(v);
    const distFromCenter = Math.hypot(vz, Math.max(0, vy - 4.2));
    const n1 = noise2D(vx * 0.14 + vy * 0.11, vz * 0.16, 8801);
    const n2 = noise2D(vx * 0.34, vy * 0.28 + vz * 0.22, 8819);
    const isInnerWall = distFromCenter < archHalfW + 1.8 && vy < archCrownY + 2.2;
    const amp = isInnerWall ? 0.65 : 2.35;
    vx += n2 * 0.85;
    vz += n1 * amp;
    if (vy > 2.0) {
      vy += (n1 * 0.7 + n2 * 0.35) * amp;
    }
    tPos.setXYZ(v, vx, vy, vz);
  }
  tunnelGeo.computeVertexNormals();
  tunnelGeo.translate(caveX, 0, caveZ);
  caveParts.push(tunnelGeo);

  // Lush emerald-clad limestone flanking buttresses & vegetated mountain saddle crowning Hang Cả (NO bare grey slabs!)
  const caveMossParts: THREE.BufferGeometry[] = [];
  const hangCaFoliageParts: THREE.BufferGeometry[] = [];
  const addHangCaLeafSpray = (fx: number, fy: number, fz: number, w: number, h: number, seed: number) => {
    for (let c = 0; c < 3; c++) {
      const plane = new THREE.PlaneGeometry(w, h);
      plane.rotateX((c % 2 === 0 ? 1 : -1) * 0.34);
      plane.rotateY(seed * 0.8 + (c / 3) * Math.PI);
      plane.translate(fx, fy, fz);
      const col = new THREE.Color(tcPalette[(seed + c) % tcPalette.length]);
      const arr = new Float32Array(plane.attributes.position.count * 3);
      for (let q = 0; q < plane.attributes.position.count; q++) {
        arr[q * 3] = col.r;
        arr[q * 3 + 1] = col.g;
        arr[q * 3 + 2] = col.b;
      }
      plane.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      hangCaFoliageParts.push(plane);
    }
  };
  for (const [mDx, mDz, mRad, mH] of [
    [-8, -19.5, 13.5, 29],
    [10, -19.0, 12.5, 26],
    [-6, 19.5, 13.5, 28],
    [11, 19.0, 12.5, 26]
  ] as Array<[number, number, number, number]>) {
    const kFlank = createSculptedRockGeometry(8830 + Math.round(mDx + mDz), mRad * 0.92, mH, mRad * 0.85, 2);
    kFlank.translate(caveX + mDx, mH * 0.42 - 2.0, caveZ + mDz);
    caveParts.push(kFlank);
    // Clothe ALL 4 Hang Cả flanking karsts heavily in lush green jungle foliage (facing camera too!)
    for (let fl = 0; fl < 28; fl++) {
      const ang = (fl / 28) * Math.PI * 2 + mDx;
      const hT = 0.14 + (fl % 5) * 0.19;
      const rOut = mRad * (0.95 - hT * 0.48);
      addHangCaLeafSpray(
        caveX + mDx + Math.cos(ang) * rOut,
        mH * hT * 0.86,
        caveZ + mDz + Math.sin(ang) * rOut,
        6.8,
        5.8,
        Math.round(Math.abs(mDx) * 13 + fl)
      );
    }
  }
  // Towering overhead karst saddle crowning Hang Cả above y = 14m bathed in lush green sprays
  for (let pk = -2; pk <= 2; pk++) {
    const pkX = caveX + pk * 9.5;
    const pkH = 21.0 - Math.abs(pk) * 3.0;
    const summitRock = createSculptedRockGeometry(8870 + pk, 11.5, pkH, 13.5, 2);
    summitRock.translate(pkX, 13.5 + pkH * 0.42, caveZ);
    caveParts.push(summitRock);
    for (let fl = 0; fl < 22; fl++) {
      const ang = (fl / 22) * Math.PI * 2 + pk * 0.8;
      const hT = 0.12 + (fl % 4) * 0.24;
      const radOut = 10.8 * (1.0 - hT * 0.42);
      addHangCaLeafSpray(
        pkX + Math.cos(ang) * radOut,
        13.5 + pkH * 0.82 * hT,
        caveZ + Math.sin(ang) * radOut,
        7.0,
        6.0,
        Math.abs(pk) * 17 + fl
      );
    }
  }
  for (let k = -2; k <= 2; k++) {
    const bx = caveX + k * 10.5;
    const topCap = createSculptedRockGeometry(8830 + k, 10.5, 4.2, 14.5, 2);
    topCap.translate(bx, 20.8 + Math.abs(k % 2) * 1.4, caveZ);
    caveMossParts.push(topCap);
    for (let fl = 0; fl < 10; fl++) {
      const ang = (fl / 10) * Math.PI * 2 + k;
      const sx = bx + Math.cos(ang) * (3.5 + (fl % 3) * 2.5);
      const sz = caveZ + Math.sin(ang) * (4.0 + (fl % 4) * 2.2);
      const sy = 21.2 + (fl % 3) * 1.6;
      const cSz = 5.4 + (fl % 3) * 1.6;
      const plane = new THREE.PlaneGeometry(cSz, cSz * 0.85);
      plane.rotateX((fl % 2 === 0 ? 1 : -1) * 0.35);
      plane.rotateY(ang);
      plane.translate(sx, sy, sz);
      const col = new THREE.Color(tcPalette[(k + 2 + fl) % tcPalette.length]);
      const arr = new Float32Array(plane.attributes.position.count * 3);
      for (let q = 0; q < plane.attributes.position.count; q++) {
        arr[q * 3] = col.r;
        arr[q * 3 + 1] = col.g;
        arr[q * 3 + 2] = col.b;
      }
      plane.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      hangCaFoliageParts.push(plane);
    }
    for (const sz of [-1, 1]) {
      const flank = createSculptedRockGeometry(8860 + k * 2 + sz, 6.4, 10.5, 4.2, 2);
      flank.rotateY((k + sz) * 0.45);
      flank.translate(bx + (k % 2 === 0 ? 1.2 : -1.2), 5.6, caveZ + sz * 15.2);
      caveParts.push(flank);
      // Drape botanical jungle foliage over the lower cave tunnel flank rocks (breaks up smooth gray loaves!)
      const fx = bx + (k % 2 === 0 ? 1.2 : -1.2);
      const fz = caveZ + sz * 16.8;
      for (let cf = 0; cf < 4; cf++) {
        const plane = new THREE.PlaneGeometry(5.6, 4.8);
        plane.rotateX((cf % 2 === 0 ? 1 : -1) * 0.32);
        plane.rotateY(cf * 0.9 + k);
        plane.translate(fx + (cf - 1.5) * 1.4, 4.5 + (cf % 2) * 3.2, fz);
        const col = new THREE.Color(tcPalette[(k + 2 + cf) % tcPalette.length]);
        const arr = new Float32Array(plane.attributes.position.count * 3);
        for (let q = 0; q < plane.attributes.position.count; q++) {
          arr[q * 3] = col.r;
          arr[q * 3 + 1] = col.g;
          arr[q * 3 + 2] = col.b;
        }
        plane.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
        hangCaFoliageParts.push(plane);
      }
    }
  }
  // Wave 18 Real-Photo Upgrade: Hang Cả West & East portal undercut limestone ledges, hanging emerald vine curtains & cave-mouth bollards
  for (const portalSign of [-1, 1]) {
    const px = caveX + portalSign * (tunnelLen * 0.5 - 0.6);
    for (const sideZ of [-1, 1]) {
      // Water-level karst undercut ledge & limestone mooring bollard framing the grotto mouth
      addBoxPart(caveParts, 2.2, 1.35, 1.85, px, VIETNAM_WATER_LEVEL + 0.55, caveZ + sideZ * (archHalfW + 0.55));
      addCylPart(caveParts, 0.24, 0.30, 1.25, 6, px + portalSign * 0.6, VIETNAM_WATER_LEVEL + 1.55, caveZ + sideZ * (archHalfW + 0.45));
    }
    // 6 Draping karst vine curtains hanging down from each arch portal lip
    for (let v = 0; v < 6; v++) {
      const vzOff = -6.5 + v * 2.6;
      const archY = 4.2 + Math.sqrt(Math.max(0.08, 1.0 - Math.pow(vzOff / archHalfW, 2))) * archHalfW;
      const vLen = 2.2 + (v % 3) * 0.85;
      const vine = new THREE.CylinderGeometry(0.24, 0.04, vLen, 4);
      vine.translate(px + portalSign * 0.35, archY - vLen * 0.45, caveZ + vzOff);
      caveMossParts.push(vine);
    }
  }
  // Round 70: Lush exterior emerald jungle sprays draping Hang Cả's front limestone cheeks & crown (eliminates bald foreground boulders!)
  for (let hf = 0; hf < 18; hf++) {
    const a = (hf / 18) * Math.PI * 1.5 - Math.PI * 0.75;
    const fx = caveX + Math.sin(a) * (tunnelLen * 0.42 + (hf % 3) * 3.2);
    const fy = VIETNAM_WATER_LEVEL + 6.5 + (hf % 4) * 4.2;
    const fz = caveZ + archHalfW * 0.85 + Math.cos(a) * 6.5;
    const sz = 6.2 + (hf % 3) * 1.8;
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(sz, sz * 0.86);
      card.rotateX((k === 0 ? 1 : -1) * 0.30);
      card.rotateY(a + k * 1.45);
      card.translate(fx, fy, fz);
      const cnt = card.attributes.position.count;
      const col = new THREE.Color(tcPalette[(hf + k) % tcPalette.length]);
      const arr = new Float32Array(cnt * 3);
      for (let vi = 0; vi < cnt; vi++) {
        arr[vi * 3] = col.r;
        arr[vi * 3 + 1] = col.g;
        arr[vi * 3 + 2] = col.b;
      }
      card.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      hangCaFoliageParts.push(card);
    }
  }
  group.add(
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(caveMossParts), 4.0), mossMat),
    new THREE.Mesh(mergeNormalized(hangCaFoliageParts), tcFoliageMat)
  );

  // 36 Clustered Tiered Limestone Speleothems (nhũ đá phân tầng rủ theo cụm) + 10 Warm-Amber Cave Ceiling Lanterns inside Hang Cả
  const randStal = mulberry32(88001);
  const caveLanternOrbParts: THREE.BufferGeometry[] = [];
  const caveLanternCordParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 36; s++) {
    const sx = caveX - 22.0 + randStal() * 44.0;
    const sz = caveZ - 6.8 + randStal() * 13.6;
    const sLen = 1.8 + randStal() * 2.8;
    const radRatio = clamp01(1.0 - Math.abs(sz - caveZ) / archHalfW);
    const ceilY = 4.2 + Math.sqrt(Math.max(0.05, 1.0 - Math.pow((sz - caveZ) / archHalfW, 2))) * archHalfW;
    const topY = ceilY - (1.0 - radRatio) * 0.25;
    // Upper calcite flowstone collar + primary tiered stalactite + 2 flanking icicles
    addCylPart(stalactiteParts, 0.36 + randStal() * 0.20, 0.20, 0.55, 6, sx, topY - 0.15, sz);
    addCylPart(stalactiteParts, 0.22 + randStal() * 0.12, 0.04, sLen, 6, sx, topY - sLen * 0.5, sz);
    for (let sub = 0; sub < 2; sub++) {
      const ang = randStal() * Math.PI * 2;
      const dist = 0.28 + randStal() * 0.35;
      const subLen = sLen * (0.45 + randStal() * 0.35);
      addCylPart(
        stalactiteParts,
        0.13 + randStal() * 0.06,
        0.025,
        subLen,
        5,
        sx + Math.cos(ang) * dist,
        topY - subLen * 0.5,
        sz + Math.sin(ang) * dist
      );
    }
  }
  // 10 Warm-Amber Ceiling Lanterns hung along the 50m Hang Cả tunnel vault illuminating speleothems
  for (let cl = 0; cl < 10; cl++) {
    const lx = caveX - 20.0 + cl * 4.45;
    const lz = caveZ + (cl % 2 === 0 ? -2.2 : 2.2);
    const ceilY = 4.2 + Math.sqrt(Math.max(0.1, 1.0 - Math.pow((lz - caveZ) / archHalfW, 2))) * archHalfW;
    const hangY = ceilY - 1.45;
    addCylPart(caveLanternCordParts, 0.03, 0.03, 1.35, 5, lx, ceilY - 0.65, lz);
    addCylPart(caveLanternCordParts, 0.26, 0.22, 0.10, 6, lx, hangY + 0.26, lz);
    const lOrb = createLanternCoreGeometry(0.24, 0.42);
    lOrb.translate(lx, hangY, lz);
    caveLanternOrbParts.push(lOrb);
  }
  if (caveLanternCordParts.length > 0) {
    group.add(new THREE.Mesh(mergeNormalized(caveLanternCordParts), ctx.materials.darkIronwood ?? ctx.materials.darkWood));
  }
  if (caveLanternOrbParts.length > 0) {
    group.add(new THREE.Mesh(mergeNormalized(caveLanternOrbParts), lampMat));
  }

  // 4.2 4 Photo-Authentic Tapered Tam Cốc Sampans cruising longer stretches (radiusX = 16m) with conical-hat rowers
  const bambooCanopyMat = ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone;
  const rowerCoatMat = ctx.materials.darkRoof;
  const vestMat = ctx.materialLib?.getOrCreateStandard({ color: '#e85a1c', roughness: 0.72 }) ?? new THREE.MeshStandardMaterial({ color: '#e85a1c', roughness: 0.72 });

  const sampanOffsetsX = [-84, -6, 18, 86];
  for (let s = 0; s < sampanOffsetsX.length; s++) {
    const sx = cx + sampanOffsetsX[s];
    const sz = canalCenterZ(sx);
    const boat = new THREE.Group();
    const bParts: THREE.BufferGeometry[] = createTaperedSampanHullParts(6.9, 1.45, 0.48);
    const bBamboo: THREE.BufferGeometry[] = [];
    const bRower: THREE.BufferGeometry[] = [];
    const bVest: THREE.BufferGeometry[] = [];

    // Arched woven bamboo roof awning (mui thuyền đan tre) + twin bamboo support hoops
    const muiRoof = new THREE.CylinderGeometry(0.82, 0.82, 2.5, 8, 1, true, 0, Math.PI);
    muiRoof.rotateZ(Math.PI * 0.5);
    muiRoof.translate(0.15, 0.88, 0);
    bBamboo.push(muiRoof);
    for (const hx of [-1.08, 1.38]) {
      addBoxPart(bParts, 0.06, 0.62, 0.06, hx, 0.64, -0.78);
      addBoxPart(bParts, 0.06, 0.62, 0.06, hx, 0.64, 0.78);
      addBoxPart(bParts, 0.06, 0.06, 1.58, hx, 0.96, 0);
    }
    // Transverse wooden bench planks (*ván ngồi*), woven bamboo floorboard mat & bow mooring peg
    for (const bx of [-1.85, 0.15, 1.55]) {
      addBoxPart(bParts, 0.38, 0.07, 1.12, bx, 0.44, 0);
    }
    addBoxPart(bBamboo, 3.8, 0.04, 0.88, 0.0, 0.14, 0);
    addCylPart(bParts, 0.04, 0.05, 0.42, 5, 3.05, 0.58, 0);

    // Conical-hat foot-oar rower seated at stern with extended legs resting on foot-oars (*chèo chân Tam Cốc*)
    addCylPart(bRower, 0.18, 0.24, 0.68, 7, -1.85, 0.88, 0);
    for (const legZ of [-0.24, 0.24]) {
      addCylPart(bRower, 0.065, 0.08, 0.92, 5, -2.18, 0.58, legZ * 1.65, legZ * 0.55, 1.12);
    }
    const rowerHead = new THREE.SphereGeometry(0.14, 7, 5);
    rowerHead.translate(-1.85, 1.32, 0);
    bRower.push(rowerHead);
    const rowerNonLa = new THREE.ConeGeometry(0.36, 0.22, 8);
    rowerNonLa.translate(-1.85, 1.48, 0);
    bBamboo.push(rowerNonLa);

    // Passenger seated forward wearing orange vest, head & conical hat (grounded onto torso, ZERO floating hat!)
    addCylPart(bVest, 0.19, 0.22, 0.62, 7, 1.55, 0.86, 0);
    const passHead = new THREE.SphereGeometry(0.13, 6, 4);
    passHead.translate(1.55, 1.28, 0);
    bRower.push(passHead);
    const passNonLa = new THREE.ConeGeometry(0.34, 0.20, 8);
    passNonLa.translate(1.55, 1.44, 0);
    bBamboo.push(passNonLa);

    // Signature Pair of Tam Cốc Foot-Oars (cặp mái chèo chân Ninh Bình)
    for (const os of [-0.85, 0.85]) {
      addCylPart(bParts, 0.03, 0.03, 0.35, 4, -2.4, 0.65, os);
      addCylPart(bParts, 0.035, 0.055, 3.2, 5, -3.6, 0.32, os * 1.35, os * 0.25, 0.55);
      addBoxPart(bParts, 0.75, 0.04, 0.22, -4.9, 0.04, os * 1.7, 0, os * 0.2, 0.45);
    }

    boat.add(
      new THREE.Mesh(mergeNormalized(bParts), ctx.materials.darkIronwood ?? ctx.materials.darkWood),
      new THREE.Mesh(mergeNormalized(bBamboo), bambooCanopyMat),
      new THREE.Mesh(mergeNormalized(bRower), rowerCoatMat),
      new THREE.Mesh(mergeNormalized(bVest), vestMat)
    );
    boat.position.set(sx, VIETNAM_WATER_LEVEL + 0.05, sz);
    group.add(boat);
    ctx.junkBoats.push({
      group: boat,
      centerX: sx,
      centerZ: sz,
      radiusX: 16.0,
      radiusZ: 1.8,
      speed: 0.14,
      phase: s * 1.4
    });
  }

  // 4.3 Chùa Bích Động Pagoda Complex on eastern limestone flank (788, -328)
  const bdX = 788;
  const bdZ = -328;
  const bdY = Math.max(1.2, ctx.getHeight(bdX, bdZ));
  ctx.exclusionCircles.push({ x: bdX, z: bdZ, r: 34 });

  const bdStoneParts: THREE.BufferGeometry[] = [];
  const bdRoofParts: THREE.BufferGeometry[] = [];
  const bdIronwoodParts: THREE.BufferGeometry[] = [];
  const bdWhitePlasterParts: THREE.BufferGeometry[] = [];
  const bdPolychromeParts: THREE.BufferGeometry[] = [];
  const bdGoldParts: THREE.BufferGeometry[] = [];
  const bdPadParts: THREE.BufferGeometry[] = [];
  const bdLotusPetalParts: THREE.BufferGeometry[] = [];

  // Lotus Pond fronting Chùa Bích Động
  const bdPondX = bdX - 11.5;
  const bdPondZ = bdZ + 12.0;
  const bdWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;
  const bdPadMat = ctx.materialLib?.getOrCreateStandard({ color: '#3f7236', roughness: 0.80, side: THREE.DoubleSide }) ?? new THREE.MeshStandardMaterial({ color: '#3f7236', roughness: 0.80, side: THREE.DoubleSide });
  const bdLotusMat = new THREE.MeshStandardMaterial({
    color: '#eb79a0',
    emissive: new THREE.Color('#ff6699'),
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(bdLotusMat);
  const bdPond = new THREE.Mesh(new THREE.CircleGeometry(12.5, 16), bdWaterMat);
  bdPond.rotation.x = -Math.PI * 0.5;
  bdPond.position.set(bdPondX, bdY + 0.06, bdPondZ);
  group.add(bdPond);

  const randBd = mulberry32(6363);
  for (let lp = 0; lp < 28; lp++) {
    const a = randBd() * Math.PI * 2;
    const rad = 3.0 + randBd() * 8.2;
    const px = bdPondX + Math.cos(a) * rad;
    const pz = bdPondZ + Math.sin(a) * rad;
    if (Math.abs(px - bdPondX) < 2.6 && Math.abs(pz - bdPondZ) < 8.5) continue; // keep bridge clear
    const pad = createNotchedLotusPadGeometry(0.45 + randBd() * 0.22, 8);
    pad.rotateY(randBd() * Math.PI * 2);
    pad.translate(px, bdY + 0.09, pz);
    bdPadParts.push(pad);
    if (lp % 3 === 0) {
      const fl = createForegroundLotusFlowerParts(px, bdY + 0.08, pz, 0.22, 1.5, 0.9, randBd() * 6.28);
      for (const st of fl.stemParts) st.dispose();
      for (const c of fl.coreParts) c.dispose();
      bdLotusPetalParts.push(...fl.petalParts);
    }
  }

  // 3-Arch Stone Bridge across the lotus pond leading to Tam Quan gate
  const brLen = 16.5;
  const brW = 3.4;
  for (const s of [-1, 1]) {
    for (let aIdx = -1; aIdx <= 1; aIdx++) {
      const archWall = createArchedWallGeometry(5.5, 2.3, 0.42, 3.6, 1.65);
      archWall.rotateY(Math.PI * 0.5);
      archWall.translate(bdPondX + s * (brW * 0.44), bdY - 0.1, bdPondZ + aIdx * 5.4);
      bdStoneParts.push(archWall);
    }
  }
  addBoxPart(bdStoneParts, brW, 0.32, brLen, bdPondX, bdY + 2.18, bdPondZ);
  bdStoneParts.push(
    ...createPiercedBalustradeParts(bdPondX - brW * 0.46, bdPondZ - brLen * 0.48, bdPondX - brW * 0.46, bdPondZ + brLen * 0.48, bdY + 2.34, 0.82, 'lotus_stone'),
    ...createPiercedBalustradeParts(bdPondX + brW * 0.46, bdPondZ - brLen * 0.48, bdPondX + brW * 0.46, bdPondZ + brLen * 0.48, bdY + 2.34, 0.82, 'lotus_stone')
  );
  // Entry stone ramps at both bridge ends
  for (let st = 0; st < 6; st++) {
    addBoxPart(bdStoneParts, brW, 0.36, 0.85, bdPondX, bdY + 0.18 + st * 0.34, bdPondZ + brLen * 0.5 + (5 - st) * 0.72);
    addBoxPart(bdStoneParts, brW, 0.36, 0.85, bdPondX, bdY + 0.18 + st * 0.34, bdPondZ - brLen * 0.5 - (5 - st) * 0.72);
  }

  // Mossy Ancient Tam Quan Gate of Chùa Bích Động (aligned on x = tqX = 776.5)
  const tqX = bdPondX;
  const tqZ = bdZ - 1.5;
  const tqArchCenter = createArchedWallGeometry(4.4, 4.8, 1.4, 2.6, 3.3);
  tqArchCenter.translate(tqX, bdY, tqZ);
  const tqArchLeft = createArchedWallGeometry(2.8, 3.6, 1.2, 1.5, 2.4);
  tqArchLeft.translate(tqX - 3.6, bdY, tqZ);
  const tqArchRight = createArchedWallGeometry(2.8, 3.6, 1.2, 1.5, 2.4);
  tqArchRight.translate(tqX + 3.6, bdY, tqZ);
  bdStoneParts.push(tqArchCenter, tqArchLeft, tqArchRight);

  const tqRoof1 = createVietnameseCurvedRoofGeometry(5.6, 4.2, 3.8, 1.4, 1.85, 0.65);
  tqRoof1.translate(tqX, bdY + 4.72, tqZ);
  const tqRoofLeft = createVietnameseCurvedRoofGeometry(3.8, 3.8, 2.2, 1.2, 1.25, 0.42);
  tqRoofLeft.translate(tqX - 3.6, bdY + 3.55, tqZ);
  const tqRoofRight = createVietnameseCurvedRoofGeometry(3.8, 3.8, 2.2, 1.2, 1.25, 0.42);
  tqRoofRight.translate(tqX + 3.6, bdY + 3.55, tqZ);
  const tqRoof2 = createHueImperialHipRoofGeometry(6.6, 3.4, 3.6, 0.8, 1.95, 0.78);
  tqRoof2.translate(tqX, bdY + 6.50, tqZ);
  bdRoofParts.push(tqRoof1, tqRoofLeft, tqRoofRight, tqRoof2);
  const tqFinial = createRoofFinialSetParts(tqX, bdY + 8.48, tqZ, 3.6, 0, 0.72, true);
  bdWhitePlasterParts.push(...tqFinial.mainParts);
  bdPolychromeParts.push(...tqFinial.goldParts);

  const bdPlaque = createSignagePlaqueMesh(
    { text: 'CHÙA BÍCH ĐỘNG', subText: 'NAM THIÊN ĐỆ NHỊ ĐỘNG', width: 2.9, height: 0.76, depth: 0.14, style: 'stone' },
    ctx
  );
  bdPlaque.position.set(tqX, bdY + 4.15, tqZ + 0.78);
  group.add(bdPlaque);

  // FIX R31: Cave-nestled Chùa Trung aligned DIRECTLY behind Tam Quan along x = tqX (776.5) - zero X-offset!
  const ctX = tqX;
  const ctZ = tqZ - 14.5;
  const ctY = bdY + 5.4;
  // 12-Step Stone Stairway climbing directly along the central Tam Quan -> Chùa Trung axis
  for (let st = 0; st < 12; st++) {
    const frac = st / 11;
    const stepZ = tqZ - 1.6 - frac * 8.6;
    const stepH = 0.45 + frac * 4.95;
    addBoxPart(bdStoneParts, 3.6, stepH, 0.88, ctX, bdY + stepH * 0.5, stepZ);
    // Low stone stair cheek curbing flanking both sides of the staircase
    for (const side of [-1, 1]) {
      addBoxPart(bdStoneParts, 0.34, stepH + 0.55, 0.88, ctX + side * 1.95, bdY + (stepH + 0.55) * 0.5, stepZ);
    }
  }
  // Stone terrace & solid retaining plinth under Chùa Trung
  addBoxPart(bdStoneParts, 14.8, 5.4, 9.2, ctX, bdY + 2.7, ctZ);
  // Carved blue-stone threshold (*bậu đá xanh chạm nổi*) running cleanly across Chùa Trung facade
  addBoxPart(bdStoneParts, 12.2, 0.34, 0.85, ctX, ctY + 0.17, ctZ + 2.15);

  // Towering Jungle-Clad Limestone Cliff & Natural Cavern Grotto Embracing Chùa Trung (replaces flat dark saucer overhang cap!)
  const cavernOchreParts: THREE.BufferGeometry[] = [];
  const bdCaveFoliageParts: THREE.BufferGeometry[] = [];
  // Massive towering Ngũ Nhạc Sơn limestone massif rising organically behind & above Chùa Trung
  const ctCliffBack = createSculptedRockGeometry(6391, 18.5, 22.0, 10.5, 2);
  ctCliffBack.translate(ctX, ctY + 11.5, ctZ - 14.0);
  cavernOchreParts.push(ctCliffBack);
  // Tall arched craggy cliff crown seamlessly connecting into rear massif (never a flat flying saucer!)
  const ctOverhangCrown = createSculptedRockGeometry(6392, 13.5, 9.8, 9.5, 2);
  ctOverhangCrown.translate(ctX, ctY + 13.8, ctZ - 4.2);
  cavernOchreParts.push(ctOverhangCrown);
  const ctOverhangShoulderL = createSculptedRockGeometry(6393, 7.6, 8.2, 7.2, 2);
  ctOverhangShoulderL.translate(ctX - 8.8, ctY + 11.2, ctZ - 1.8);
  const ctOverhangShoulderR = createSculptedRockGeometry(6394, 7.6, 8.2, 7.2, 2);
  ctOverhangShoulderR.translate(ctX + 8.8, ctY + 11.2, ctZ - 1.8);
  cavernOchreParts.push(ctOverhangShoulderL, ctOverhangShoulderR);
  // Flanking left & right cavern limestone cheek walls embracing the sanctuary
  for (const side of [-1, 1]) {
    const cheek = createSculptedRockGeometry(6395 + side, 5.8, 12.0, 7.8, 2);
    cheek.translate(ctX + side * 10.5, ctY + 5.2, ctZ - 1.5);
    cavernOchreParts.push(cheek);
  }
  // Round 70: Lush exterior emerald jungle foliage draping Chùa Bích Động's front cave cheeks, brow & limestone crown!
  for (let bf = 0; bf < 26; bf++) {
    const a = (bf / 26) * Math.PI * 1.5 - Math.PI * 0.75;
    const bx = ctX + Math.sin(a) * (10.8 + (bf % 3) * 2.8);
    const by = ctY + 8.2 + (bf % 5) * 3.4;
    const bz = ctZ + 2.2 + Math.cos(a) * 5.6;
    const sz = 6.4 + (bf % 3) * 1.9;
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(sz, sz * 0.86);
      card.rotateX((k === 0 ? 1 : -1) * 0.28);
      card.rotateY(a + k * 1.4);
      card.translate(bx, by, bz);
      const cnt = card.attributes.position.count;
      const col = new THREE.Color(tcPalette[bf % tcPalette.length]);
      const arr = new Float32Array(cnt * 3);
      for (let vi = 0; vi < cnt; vi++) {
        arr[vi * 3] = col.r;
        arr[vi * 3 + 1] = col.g;
        arr[vi * 3 + 2] = col.b;
      }
      card.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      bdCaveFoliageParts.push(card);
    }
  }
  const cavernOchreMat = rockMat;
  group.add(
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(cavernOchreParts), 5.0), cavernOchreMat),
    new THREE.Mesh(mergeNormalized(bdCaveFoliageParts), tcFoliageMat)
  );

  // Authentic Chùa Trung Sanctuary in RAW DARK IRONWOOD + 3 bays of 4-leaf *cửa bức bàn* doors + square Hán stone columns topped with polychrome Nghê (ref 63b)
  addBoxPart(bdStoneParts, 11.6, 4.0, 4.8, ctX, ctY + 2.0, ctZ - 1.4);
  // Heavy raw dark-ironwood columns & carved front fascia beam
  for (const ox of [-4.8, -1.65, 1.65, 4.8]) {
    addCylPart(bdIronwoodParts, 0.20, 0.22, 4.0, 8, ctX + ox, ctY + 2.0, ctZ + 1.95);
    addCylPart(bdStoneParts, 0.30, 0.36, 0.24, 8, ctX + ox, ctY + 0.12, ctZ + 1.95);
  }
  addBoxPart(bdIronwoodParts, 10.4, 0.34, 0.34, ctX, ctY + 3.85, ctZ + 1.95);
  // 3 bays × 4-leaf wooden *cửa bức bàn* doors (lower solid wood panels + upper vertical *song con tiện* bars)
  for (const bayX of [-3.22, 0, 3.22]) {
    for (let leaf = 0; leaf < 4; leaf++) {
      const lx = ctX + bayX - 1.08 + leaf * 0.72;
      // Lower wooden panel (*pano dưới*)
      addBoxPart(bdIronwoodParts, 0.64, 1.45, 0.12, lx, ctY + 1.05, ctZ + 1.92);
      // Upper lattice frame + 3 vertical spindles (*song con tiện trên*)
      addBoxPart(bdIronwoodParts, 0.64, 0.10, 0.12, lx, ctY + 1.82, ctZ + 1.92);
      addBoxPart(bdIronwoodParts, 0.64, 0.10, 0.12, lx, ctY + 3.45, ctZ + 1.92);
      for (const sp of [-0.20, 0, 0.20]) {
        addCylPart(bdIronwoodParts, 0.025, 0.025, 1.62, 5, lx + sp, ctY + 2.64, ctZ + 1.92);
      }
    }
  }
  // 4 Square Stone Hán-Character Columns (*cột đá vuông khắc Hán tự*) fronting terrace, topped with polychrome Nghê statues
  for (const [colOff, colH] of [[-5.6, 3.1], [-2.5, 3.6], [2.5, 3.6], [5.6, 3.1]] as Array<[number, number]>) {
    const px = ctX + colOff;
    const pz = ctZ + 4.05;
    addBoxPart(bdStoneParts, 0.72, 0.35, 0.72, px, ctY + 0.18, pz);
    addBoxPart(bdStoneParts, 0.46, colH, 0.46, px, ctY + 0.35 + colH * 0.5, pz);
    addBoxPart(bdStoneParts, 0.64, 0.20, 0.64, px, ctY + 0.35 + colH + 0.10, pz);
    // Polychrome sculpted Nghê perched atop each square Hán column
    bdPolychromeParts.push(...createGuardianBeastParts(px, ctY + 0.35 + colH + 0.20, pz, 0, 0.58, 'nghe'));
  }

  // Upturned double curved mossy tile roofs (wide-ridge hip roof on upper tier so ctFinial seats with 0.0m air gap!)
  const ctRoof1 = createVietnameseCurvedRoofGeometry(13.6, 7.6, 9.0, 2.2, 2.25, 0.85);
  ctRoof1.translate(ctX, ctY + 4.05, ctZ + 0.1);
  const ctRoof2 = createHueImperialHipRoofGeometry(9.4, 5.2, 4.8, 1.0, 2.05, 0.92);
  ctRoof2.translate(ctX, ctY + 6.15, ctZ + 0.1);
  bdRoofParts.push(ctRoof1, ctRoof2);
  // FIX TA-01: Hollow coiled dragon-cloud *đầu đao* arches (replacing solid cones) + white pierced *Chữ Thọ* lattice wall & left side annex bay (ref 63, 63b!)
  addBoxPart(bdWhitePlasterParts, 5.0, 0.28, 0.32, ctX, ctY + 8.16, ctZ + 0.1);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const daoArch = new THREE.TorusGeometry(0.46, 0.11, 5, 10, Math.PI * 1.45);
      daoArch.rotateY(sx * sz > 0 ? 0.65 : -0.65);
      daoArch.translate(ctX + sx * 6.45, ctY + 4.72, ctZ + 0.1 + sz * 3.55);
      bdWhitePlasterParts.push(daoArch);
      const daoScroll = new THREE.TorusGeometry(0.24, 0.08, 4, 8, Math.PI * 1.5);
      daoScroll.translate(ctX + sx * 6.82, ctY + 5.10, ctZ + 0.1 + sz * 3.75);
      bdPolychromeParts.push(daoScroll);
    }
  }
  // White plaster *Chữ Thọ* pierced screen wall & low curved-roof left annex tucked against cavern wall
  addBoxPart(bdWhitePlasterParts, 1.55, 2.85, 0.32, ctX - 6.65, ctY + 1.45, ctZ + 1.85);
  const thoRing = new THREE.TorusGeometry(0.42, 0.08, 4, 8);
  thoRing.translate(ctX - 6.65, ctY + 1.65, ctZ + 2.02);
  bdWhitePlasterParts.push(thoRing);
  addBoxPart(bdIronwoodParts, 4.2, 2.75, 3.4, ctX - 8.8, ctY + 1.38, ctZ + 0.35);
  const annexRoof = createVietnameseCurvedRoofGeometry(5.2, 4.4, 2.6, 1.2, 1.35, 0.45);
  annexRoof.translate(ctX - 8.8, ctY + 2.75, ctZ + 0.35);
  bdRoofParts.push(annexRoof);
  const ctFinial = createRoofFinialSetParts(ctX, ctY + 8.18, ctZ + 0.1, 4.8, 0, 0.82, true);
  bdWhitePlasterParts.push(...ctFinial.mainParts);
  bdPolychromeParts.push(...ctFinial.goldParts);

  // Incense tripod in Chùa Trung courtyard
  const bdTripod = createBronzeIncenseTripodParts(ctX, ctY, ctZ + 3.1, 0.82);
  bdStoneParts.push(...bdTripod.limestoneParts);
  bdGoldParts.push(...bdTripod.goldParts);
  if (bdTripod.bronzeParts.length > 0) {
    group.add(new THREE.Mesh(mergeNormalized(bdTripod.bronzeParts), ctx.materials.bronzePatina ?? ctx.materials.bronze));
  }
  const ctLamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lampMat);
  ctLamp.position.set(ctX, ctY + 2.45, ctZ + 2.35);
  group.add(ctLamp);

  const mossyRoofMat = ctx.materials.terracottaRoof;
  group.add(
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(bdStoneParts), 2.2), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(bdRoofParts), mossyRoofMat),
    new THREE.Mesh(mergeNormalized(bdIronwoodParts), ctx.materials.darkIronwood ?? ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(bdWhitePlasterParts), ctx.materials.agedPlaster ?? ctx.materials.whitePlaster),
    new THREE.Mesh(mergeNormalized(bdPolychromeParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(bdGoldParts), ctx.materials.gold)
  );
  if (bdPadParts.length > 0) group.add(new THREE.Mesh(mergeNormalized(bdPadParts), bdPadMat));
  if (bdLotusPetalParts.length > 0) group.add(new THREE.Mesh(mergeNormalized(bdLotusPetalParts), bdLotusMat));

  // --- 200-Item Macro Visual QC & Expansion (001–015): Tam Cốc Valley & Bích Động ---
  const tcExpStone: THREE.BufferGeometry[] = [];
  const tcExpWood: THREE.BufferGeometry[] = [];
  const tcExpRoof: THREE.BufferGeometry[] = [];
  const tcExpGold: THREE.BufferGeometry[] = [];
  const tcExpStraw: THREE.BufferGeometry[] = [];
  const tcExpMoss: THREE.BufferGeometry[] = [];

  // 001: Hang Hai & Hang Ba forested karst bank crags framing river narrows (no bare floating half-cylinders!)
  for (const [hx, hLen, hRad] of [[cx - 72, 22.0, 10.5], [cx + 96, 18.0, 9.5]] as Array<[number, number, number]>) {
    const hz = canalCenterZ(hx);
    for (const side of [-1, 1]) {
      const bankKarst = createSculptedRockGeometry(1290 + Math.round(hx) + side, hLen * 0.45, 22.0, hRad * 0.95, 2);
      bankKarst.translate(hx, 8.5, hz + side * (hRad + 5.8));
      caveParts.push(bankKarst);
    }
    const overCrown = createSculptedRockGeometry(1310 + Math.round(hx), hLen * 0.55, 11.5, hRad + 4.5, 2);
    overCrown.translate(hx, 15.2, hz);
    tcExpMoss.push(overCrown);
  }
  // 002 & 003: Bến Đò Văn Lâm ticket/waiting pavilion, mooring bollards & bamboo gangplanks
  const pavX = pierX - 6.8;
  const pavZ = pierZ - 6.2;
  const pavY = Math.max(0.8, ctx.getHeight(pavX, pavZ));
  addBoxPart(tcExpStone, 6.4, 0.36, 4.4, pavX, pavY + 0.18, pavZ);
  for (const [pxOff, pzOff] of [[-2.6, -1.8], [2.6, -1.8], [-2.6, 1.8], [2.6, 1.8]]) {
    addCylPart(tcExpWood, 0.11, 0.13, 3.0, 6, pavX + pxOff, pavY + 1.65, pavZ + pzOff);
  }
  const pavRoof = createGableRoofGeometry(7.2, 5.2, 1.8, 0.14, 'x');
  pavRoof.translate(pavX, pavY + 3.15, pavZ);
  tcExpRoof.push(pavRoof);
  for (const bxOff of [-3.6, -1.2, 1.2, 3.6]) {
    addCylPart(tcExpWood, 0.14, 0.16, 0.95, 6, pierX + bxOff, 0.85, pierZ + 1.85);
  }
  for (const gxOff of [-2.4, 2.4]) {
    addBoxPart(tcExpWood, 1.15, 0.08, 3.2, pierX + gxOff, 0.25, pierZ + 3.6, 0, -0.14, 0);
  }
  // 004 & 005: 60 riverside reed clumps & 32 floating water-hyacinth pads along Ngô Đồng eddies
  const tcReedGeo = new THREE.ConeGeometry(0.18, 1.45, 4);
  tcReedGeo.translate(0, 0.72, 0);
  const tcReedInst = new THREE.InstancedMesh(tcReedGeo, mossMat, 60);
  for (let i = 0; i < 60; i++) {
    const rx = cx - 125 + (i / 59) * 250;
    const bankSide = i % 2 === 0 ? -1 : 1;
    const rz = canalCenterZ(rx) + bankSide * (10.5 + rand() * 2.5);
    setInstanceMatrix(tcReedInst, i, rx, VIETNAM_WATER_LEVEL + 0.02, rz, (rand() - 0.5) * 0.2, rand() * 6.28, (rand() - 0.5) * 0.2, 0.8 + rand() * 0.6, 0.8 + rand() * 0.7, 0.8 + rand() * 0.6);
  }
  tcReedInst.instanceMatrix.needsUpdate = true;
  tcReedInst.computeBoundingSphere();
  group.add(tcReedInst);
  const tcLilyInst = new THREE.InstancedMesh(createNotchedLotusPadGeometry(0.36, 8), bdPadMat, 32);
  for (let i = 0; i < 32; i++) {
    const lx = cx - 95 + rand() * 190;
    const lz = canalCenterZ(lx) + (i % 2 === 0 ? -1 : 1) * (7.2 + rand() * 2.8);
    setInstanceMatrix(tcLilyInst, i, lx, VIETNAM_WATER_LEVEL + 0.04, lz, 0, rand() * 6.28, 0, 0.8 + rand() * 0.5, 1, 0.8 + rand() * 0.5);
  }
  tcLilyInst.instanceMatrix.needsUpdate = true;
  tcLilyInst.computeBoundingSphere();
  group.add(tcLilyInst);

  // 006, 007, 008, 009, 010: Chùa Hạ, Chùa Thượng, winding Ngũ Nhạc mountain steps, Bia Đá stele & bridgehead lanterns
  // Cleanly aligned with open stone courtyard terrace (100% free of mountain encroachment)
  const chuaHaX = tqX + 11.2;
  const chuaHaZ = tqZ - 1.2;
  addBoxPart(tcExpStone, 7.8, 0.45, 5.4, chuaHaX, bdY + 0.22, chuaHaZ);
  for (const ox of [-3.2, 0, 3.2]) {
    addCylPart(tcExpWood, 0.14, 0.16, 3.1, 6, chuaHaX + ox, bdY + 1.95, chuaHaZ + 2.0);
  }
  addBoxPart(tcExpStone, 6.8, 2.8, 3.8, chuaHaX, bdY + 1.85, chuaHaZ - 0.4);
  const haRoof = createVietnameseCurvedRoofGeometry(8.8, 6.2, 4.8, 1.4, 1.65, 0.55);
  haRoof.translate(chuaHaX, bdY + 3.22, chuaHaZ - 0.2);
  tcExpRoof.push(haRoof);
  const chuaThuongY = ctY + 12.2;
  const chuaThuongZ = ctZ - 8.5;
  addBoxPart(tcExpStone, 7.2, 2.2, 5.6, ctX, chuaThuongY - 1.1, chuaThuongZ);
  addBoxPart(tcExpStone, 5.4, 2.5, 3.8, ctX, chuaThuongY + 1.25, chuaThuongZ);
  const thuongRoof = createVietnameseCurvedRoofGeometry(7.0, 5.0, 3.8, 1.1, 1.5, 0.55);
  thuongRoof.translate(ctX, chuaThuongY + 2.48, chuaThuongZ);
  tcExpRoof.push(thuongRoof);
  for (let st = 0; st < 10; st++) {
    const f = st / 9;
    addBoxPart(tcExpStone, 2.2, 0.5, 0.9, ctX + 5.6 - f * 2.8, ctY + 0.6 + f * 11.2, ctZ - 2.0 - f * 6.5);
  }
  // 009: Bia đá tortoise stele beside Tam Quan
  addBoxPart(tcExpStone, 1.35, 0.45, 1.65, tqX - 7.5, bdY + 0.22, tqZ + 2.8);
  addBoxPart(tcExpStone, 0.92, 1.75, 0.24, tqX - 7.5, bdY + 1.32, tqZ + 2.8);
  // 010: Bridgehead lanterns
  for (const s of [-1, 1]) {
    addCylPart(tcExpWood, 0.08, 0.10, 2.2, 6, bdPondX + s * 2.2, bdY + 1.1, bdPondZ + brLen * 0.5 + 3.8);
    group.add(new THREE.Mesh(createLanternCoreGeometry(0.22, 0.38).translate(bdPondX + s * 2.2, bdY + 2.25, bdPondZ + brLen * 0.5 + 3.8), lampMat));
  }

  // 011, 012, 013, 014, 015: Scarecrows, irrigation waterwheels, bund footbridges & outer karst foothills
  for (const [scx, scz] of [[cx - 56, cz + 48], [cx - 18, cz + 66], [cx + 48, cz + 52], [cx + 92, cz + 38]] as Array<[number, number]>) {
    const scy = Math.max(1.2, ctx.getHeight(scx, scz));
    addCylPart(tcExpWood, 0.05, 0.06, 2.1, 5, scx, scy + 1.05, scz);
    addBoxPart(tcExpWood, 1.35, 0.07, 0.07, scx, scy + 1.45, scz);
    addCylPart(tcExpStraw, 0.22, 0.34, 0.85, 6, scx, scy + 1.15, scz);
    tcExpStraw.push(new THREE.ConeGeometry(0.36, 0.22, 8).translate(scx, scy + 1.92, scz));
  }
  for (const [wx, wz] of [[cx - 78, cz + 28], [cx + 68, cz + 30]] as Array<[number, number]>) {
    const wy = Math.max(0.8, ctx.getHeight(wx, wz));
    addCylPart(tcExpWood, 0.08, 0.10, 2.4, 6, wx, wy + 1.1, wz);
    const wheelRim = new THREE.TorusGeometry(1.45, 0.07, 4, 10);
    wheelRim.translate(wx, wy + 1.65, wz);
    tcExpWood.push(wheelRim);
  }
  for (let fb = -2; fb <= 2; fb++) {
    const fbx = cx + fb * 46;
    const fbz = cz + 36;
    if (Math.abs(fbz - canalCenterZ(fbx)) > 15) {
      addBoxPart(tcExpWood, 2.2, 0.12, 1.4, fbx, 1.48, fbz);
    }
  }
  for (let fh = 0; fh < 8; fh++) {
    const ang = (fh / 8) * Math.PI * 2;
    const fx = cx + Math.cos(ang) * 198;
    const fz = cz + Math.sin(ang) * 145;
    const hill = createSculptedRockGeometry(1410 + fh, 18 + (fh % 3) * 5, 22 + (fh % 2) * 10, 18, 1);
    hill.translate(fx, ctx.getHeight(fx, fz) + 8.0, fz);
    tcExpStone.push(hill);
  }

  // --- Wave 2 Macro Visual QC & Expansion (201–215): Tam Cốc Đền Thái Vi & River Shrines ---
  // 201–205: Đền Thái Vi pulled cleanly outside karst tower [-48, -58, 28, 76] into open valley with deep stone retaining plinth!
  const tvX = cx - 42;
  const tvZ = cz - 24;
  const tvY = Math.max(1.2, ctx.getHeight(tvX, tvZ), ctx.getHeight(tvX - 4, tvZ), ctx.getHeight(tvX + 4, tvZ));
  addBoxPart(tcExpStone, 9.6, 2.55, 6.6, tvX, tvY - 0.72, tvZ);
  addBoxPart(tcExpStone, 7.6, 2.6, 4.4, tvX, tvY + 1.85, tvZ - 0.3);
  for (const ox of [-3.2, -1.1, 1.1, 3.2]) {
    addCylPart(tcExpStone, 0.14, 0.16, 2.7, 5, tvX + ox, tvY + 1.9, tvZ + 2.3);
  }
  addConePart(tcExpRoof, 6.2, 2.1, 4, tvX, tvY + 4.2, tvZ, Math.PI * 0.25);
  // 202: Đền Thái Vi Tam Quan gate
  for (const gx of [-2.8, -1.0, 1.0, 2.8]) {
    addBoxPart(tcExpStone, 0.45, 3.2, 0.45, tvX + gx, tvY + 1.6, tvZ + 8.5);
  }
  addBoxPart(tcExpRoof, 6.8, 0.45, 1.4, tvX, tvY + 3.4, tvZ + 8.5);
  addConePart(tcExpRoof, 2.2, 1.1, 4, tvX, tvY + 4.2, tvZ + 8.5, Math.PI * 0.25);
  // 203: Giếng Ngọc courtyard well
  addBoxPart(tcExpStone, 2.4, 0.65, 2.4, tvX - 6.2, tvY + 0.32, tvZ + 4.8);
  // 204: Twin Lầu Chuông & Lầu Trống pavilions
  for (const side of [-1, 1]) {
    addBoxPart(tcExpStone, 2.4, 0.4, 2.4, tvX + side * 7.8, tvY + 0.2, tvZ + 2.0);
    addBoxPart(tcExpWood, 2.0, 2.2, 2.0, tvX + side * 7.8, tvY + 1.5, tvZ + 2.0);
    addConePart(tcExpRoof, 2.1, 1.15, 4, tvX + side * 7.8, tvY + 3.15, tvZ + 2.0, Math.PI * 0.25);
    addCylPart(tcExpGold, 0.26, 0.32, 0.55, 5, tvX + side * 7.8, tvY + 1.65, tvZ + 2.0);
  }
  // 205: Cây Hương Đá monolithic incense altar
  addCylPart(tcExpStone, 0.16, 0.22, 1.3, 5, tvX, tvY + 0.65, tvZ + 5.2);
  addBoxPart(tcExpStone, 0.72, 0.55, 0.72, tvX, tvY + 1.55, tvZ + 5.2);
  addCylPart(tcExpGold, 0.14, 0.12, 0.22, 5, tvX, tvY + 1.92, tvZ + 5.2);
  // 206: 3 Authentic foot-rowing sampans (Thuyền Chèo Chân) moored along Văn Lâm edge
  for (let s = 0; s < 3; s++) {
    const sx = pierX + 8.5 + s * 6.2;
    const sz = canalCenterZ(sx) - 6.4;
    addBoxPart(tcExpWood, 4.4, 0.34, 1.05, sx, VIETNAM_WATER_LEVEL + 0.18, sz, 0.18);
    addCylPart(tcExpWood, 0.04, 0.04, 2.4, 5, sx - 1.4, VIETNAM_WATER_LEVEL + 0.45, sz + 0.48, 0.55, 0.35);
    addConePart(tcExpStraw, 0.26, 0.18, 5, sx - 1.3, VIETNAM_WATER_LEVEL + 1.15, sz);
  }
  // 207 & 208: Miếu Hang Cả & Miếu Hang Hai cave-mouth limestone guardian shrines
  for (const [mx, mz] of [[cx - 14, canalCenterZ(cx - 14) - 10.5], [cx - 56, canalCenterZ(cx - 56) - 11.0]] as Array<[number, number]>) {
    addBoxPart(tcExpStone, 1.6, 1.4, 1.2, mx, 1.8, mz);
    addConePart(tcExpRoof, 1.35, 0.65, 4, mx, 2.82, mz, Math.PI * 0.25);
    addCylPart(tcExpGold, 0.15, 0.12, 0.24, 5, mx, 2.15, mz + 0.45);
  }
  // 209: Bến Thuyền Văn Lâm ticket booth & grounded queue barrier rails
  addBoxPart(tcExpWood, 2.4, 2.2, 1.6, pavX + 4.8, pavY + 1.1, pavZ + 1.2);
  addConePart(tcExpRoof, 2.0, 0.75, 4, pavX + 4.8, pavY + 2.55, pavZ + 1.2, Math.PI * 0.25);
  addBoxPart(tcExpWood, 4.8, 0.08, 0.08, pierX - 2.2, pavY + 0.9, pierZ - 2.2);
  addCylPart(tcExpWood, 0.04, 0.05, 0.95, 5, pierX - 4.5, pavY + 0.45, pierZ - 2.2);
  addCylPart(tcExpWood, 0.04, 0.05, 0.95, 5, pierX + 0.1, pavY + 0.45, pierZ - 2.2);
  // 210: 3 Narrow bamboo-and-timber irrigation footbridges with grounded handrail posts
  for (const [bx, bz] of [[cx - 32, cz + 46], [cx + 12, cz + 56], [cx + 58, cz + 44]] as Array<[number, number]>) {
    addBoxPart(tcExpWood, 3.2, 0.10, 0.95, bx, 1.52, bz);
    addBoxPart(tcExpWood, 3.2, 0.06, 0.06, bx, 2.25, bz + 0.45);
    addCylPart(tcExpWood, 0.04, 0.05, 1.2, 5, bx - 1.5, 1.72, bz + 0.45);
    addCylPart(tcExpWood, 0.04, 0.05, 1.2, 5, bx + 1.5, 1.72, bz + 0.45);
  }
  // 211: 2 Elevated bamboo harvest watch-huts (Lều Canh Lúa)
  for (const [lx, lz] of [[cx - 72, cz + 52], [cx + 76, cz + 48]] as Array<[number, number]>) {
    const ly = Math.max(1.2, ctx.getHeight(lx, lz));
    addBoxPart(tcExpWood, 1.8, 0.14, 1.8, lx, ly + 1.6, lz);
    for (const [ox, oz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      addCylPart(tcExpWood, 0.05, 0.06, 2.8, 5, lx + ox, ly + 1.4, lz + oz);
    }
    addConePart(tcExpStraw, 1.65, 1.1, 4, lx, ly + 3.25, lz, Math.PI * 0.25);
  }
  // 212: 4 Authentic Bell-shaped harvested rice-straw ricks (Đống Rơm Gặt Mùa Bắc Bộ)
  const rickProfile = [
    new THREE.Vector2(0.85, 0.0),
    new THREE.Vector2(1.42, 0.42),
    new THREE.Vector2(1.68, 1.05),
    new THREE.Vector2(1.56, 1.62),
    new THREE.Vector2(1.70, 1.72), // thatch overhang
    new THREE.Vector2(1.28, 2.15),
    new THREE.Vector2(0.86, 2.65),
    new THREE.Vector2(0.36, 3.10),
    new THREE.Vector2(0.06, 3.38)
  ];
  for (const [rx, rz] of [[cx - 48, cz + 62], [cx - 42, cz + 64], [cx + 38, cz + 60], [cx + 44, cz + 62]] as Array<[number, number]>) {
    const ry = Math.max(1.2, ctx.getHeight(rx, rz));
    const rick = new THREE.LatheGeometry(rickProfile, 8);
    rick.translate(rx, ry, rz);
    tcExpStraw.push(rick);
    addCylPart(tcExpWood, 0.045, 0.055, 4.2, 5, rx, ry + 2.1, rz);
  }
  // 213–215: Heritage trailhead stele, southern stepped stone landing & 8 slanted bamboo mooring stakes
  addBoxPart(tcExpStone, 1.2, 1.8, 0.28, pavX - 4.4, pavY + 0.9, pavZ + 2.6);
  for (let st = 0; st < 3; st++) {
    addBoxPart(tcExpStone, 4.6, 0.26, 0.8, pierX + 2.0, VIETNAM_WATER_LEVEL + 0.2 + st * 0.25, canalCenterZ(pierX + 2.0) + 9.2 + st * 0.7);
  }
  for (let k = 0; k < 8; k++) {
    const kx = cx - 36 + k * 9.5;
    addCylPart(tcExpWood, 0.05, 0.06, 1.85, 5, kx, VIETNAM_WATER_LEVEL + 0.75, canalCenterZ(kx) + (k % 2 === 0 ? -8.2 : 8.2), 0, 0.14);
  }

  // --- Wave 3 Macro Visual QC & Expansion (401–429): Hang Múa Dragon Steps, Đền Thái Vi Courtyard & Ngô Đồng Docks ---
  const w3TcStone: THREE.BufferGeometry[] = [];
  const w3TcWood: THREE.BufferGeometry[] = [];
  const w3TcRoof: THREE.BufferGeometry[] = [];
  const w3TcStraw: THREE.BufferGeometry[] = [];
  const w3TcGold: THREE.BufferGeometry[] = [];
  const w3TcCrimson: THREE.BufferGeometry[] = [];
  // 401–405: Hang Múa overlook zigzag stone steps, Ngọa Long stone dragon crest, Quan Âm shrine, summit bell tower & mid-climb rest landing (cleanly on open SE slope outside karst radii)
  const hmBaseX = cx + 86;
  const hmBaseZ = cz + 26;
  const hmBaseY = Math.max(1.4, ctx.getHeight(hmBaseX, hmBaseZ));
  for (let st = 0; st < 12; st++) {
    const sx = hmBaseX + st * 1.45;
    const sz = hmBaseZ - Math.sin(st * 0.55) * 2.4;
    const sy = hmBaseY + st * 0.55;
    addW3Plinth(w3TcStone, 2.2, 3.0, sy + 0.35, hmBaseY, sx, sz);
    addBoxPart(w3TcStone, 1.8, 0.52, 0.24, sx, sy + 0.62, sz - 1.38);
    addBoxPart(w3TcStone, 1.8, 0.52, 0.24, sx, sy + 0.62, sz + 1.38);
  }
  // 405: Mid-climb rest landing & bench
  const hmMidX = hmBaseX + 8.5;
  const hmMidZ = hmBaseZ + 3.2;
  const hmMidY = hmBaseY + 3.6;
  addW3Plinth(w3TcStone, 4.4, 3.4, hmMidY, hmBaseY, hmMidX, hmMidZ);
  addBoxPart(w3TcStone, 1.8, 0.45, 0.55, hmMidX, hmMidY + 0.22, hmMidZ + 1.1);
  addCylPart(w3TcGold, 0.14, 0.12, 0.28, 5, hmMidX - 1.4, hmMidY + 0.35, hmMidZ);
  // 402–404: Summit ridge plinth, Ngọa Long winding stone dragon crest, Quan Âm shrine & Tháp Ngọa Long stupa
  const hmTopX = hmBaseX + 19.5;
  const hmTopZ = hmBaseZ - 1.2;
  const hmTopY = hmBaseY + 6.9;
  addW3Plinth(w3TcStone, 11.0, 7.6, hmTopY, hmBaseY, hmTopX, hmTopZ);
  for (let seg = 0; seg < 7; seg++) {
    const dx = hmTopX - 4.2 + seg * 1.35;
    const dz = hmTopZ - 2.2 + Math.sin(seg * 0.9) * 0.95;
    const dh = 0.72 + Math.sin(seg * 0.8) * 0.28;
    addBoxPart(w3TcStone, 1.25, dh, 0.68, dx, hmTopY + dh * 0.5, dz, Math.cos(seg * 0.9) * 0.35);
    addConePart(w3TcGold, 0.14, 0.28, 4, dx, hmTopY + dh + 0.12, dz);
  }
  addBoxPart(w3TcStone, 0.95, 0.85, 0.82, hmTopX + 4.8, hmTopY + 1.05, hmTopZ - 2.1); // Dragon head
  // 403: Quan Âm overlook shrine
  addCylPart(w3TcStone, 0.95, 1.15, 0.65, 6, hmTopX - 2.6, hmTopY + 0.32, hmTopZ + 1.8);
  addCylPart(w3TcGold, 0.28, 0.42, 1.55, 6, hmTopX - 2.6, hmTopY + 1.42, hmTopZ + 1.8);
  // 404: Tháp Ngọa Long bell-tower stupa
  addBoxPart(w3TcStone, 2.6, 2.2, 2.6, hmTopX + 2.8, hmTopY + 1.1, hmTopZ + 1.8);
  addW3HipRoof(w3TcRoof, w3TcGold, 3.3, 3.3, hmTopY + 2.2, 1.05, hmTopX + 2.8, hmTopZ + 1.8);
  // 406–411: Đền Thái Vi blue-stone dragon courtyard, twin steles, bronze bell frame, Tả/Hữu Mạc waiting houses, Ngũ Đại Môn pillars & lacquered screen
  addBoxPart(w3TcStone, 12.6, 0.22, 6.2, tvX, tvY + 0.11, tvZ + 5.2);
  for (const side of [-1, 1]) {
    // 407: Courtyard steles on tortoise plinths
    addBoxPart(w3TcStone, 1.1, 0.42, 0.85, tvX + side * 4.4, tvY + 0.21, tvZ + 6.4);
    addBoxPart(w3TcStone, 0.72, 1.45, 0.22, tvX + side * 4.4, tvY + 1.12, tvZ + 6.4);
    // 409: Tả/Hữu Mạc waiting houses
    const mx = tvX + side * 11.4;
    const mz = tvZ + 5.6;
    const my = Math.max(1.2, ctx.getHeight(mx, mz));
    addW3Plinth(w3TcStone, 3.6, 5.4, my + 0.35, my, mx, mz);
    for (const [cxOff, czOff] of [[-1.3, -2.1], [1.3, -2.1], [-1.3, 2.1], [1.3, 2.1]]) {
      addW3GroundedCol(w3TcWood, 0.10, 0.12, my + 2.55, my + 0.35, 5, mx + cxOff, mz + czOff);
    }
    addW3HipRoof(w3TcRoof, w3TcGold, 4.2, 6.0, my + 2.55, 1.05, mx, mz);
  }
  // 408: Ancient bronze bell A-frame & striker inside eastern bell house
  addW3GroundedPost(w3TcWood, 0.12, 0.12, tvY + 2.3, tvY + 0.4, tvX + 7.2, tvZ + 2.0);
  addW3GroundedPost(w3TcWood, 0.12, 0.12, tvY + 2.3, tvY + 0.4, tvX + 8.4, tvZ + 2.0);
  addBoxPart(w3TcWood, 1.5, 0.14, 0.14, tvX + 7.8, tvY + 2.25, tvZ + 2.0);
  addCylPart(w3TcWood, 0.06, 0.06, 1.25, 5, tvX + 7.8, tvY + 1.55, tvZ + 2.75, Math.PI * 0.5, 0);
  // 410 & 411: Ngũ Đại Môn 5 stone pillars & lacquered altar lintel board
  for (let p = -2; p <= 2; p++) {
    addW3GroundedPost(w3TcStone, 0.28, 0.28, tvY + 2.55, tvY + 0.2, tvX + p * 1.45, tvZ + 3.2);
    addConePart(w3TcGold, 0.14, 0.24, 4, tvX + p * 1.45, tvY + 2.68, tvZ + 3.2);
  }
  addBoxPart(w3TcCrimson, 3.2, 0.52, 0.16, tvX, tvY + 3.15, tvZ + 2.35);
  addBoxPart(w3TcGold, 2.8, 0.32, 0.18, tvX, tvY + 3.15, tvZ + 2.38);
  // 412–415: Ngô Đồng boat-dock sun awnings, Văn Lâm embroidery stall, 6 berth posts & oar rack
  for (let a = 0; a < 3; a++) {
    const ax = pierX - 2.6 + a * 3.8;
    const az = pierZ - 3.6;
    const ay = Math.max(0.8, ctx.getHeight(ax, az));
    addW3GroundedCol(w3TcWood, 0.07, 0.08, ay + 2.45, ay, 5, ax - 1.4, az - 1.1);
    addW3GroundedCol(w3TcWood, 0.07, 0.08, ay + 2.45, ay, 5, ax + 1.4, az - 1.1);
    addW3GroundedCol(w3TcWood, 0.07, 0.08, ay + 2.15, ay, 5, ax - 1.4, az + 1.1);
    addW3GroundedCol(w3TcWood, 0.07, 0.08, ay + 2.15, ay, 5, ax + 1.4, az + 1.1);
    addBoxPart(w3TcStraw, 3.3, 0.14, 2.5, ax, ay + 2.35, az, 0, 0.12, 0);
  }
  // 413: Văn Lâm embroidery craft stall
  const embX = pavX - 5.2;
  const embZ = pavZ - 0.8;
  const embY = Math.max(0.8, ctx.getHeight(embX, embZ));
  addBoxPart(w3TcWood, 2.8, 0.82, 1.2, embX, embY + 0.41, embZ);
  addBoxPart(w3TcCrimson, 0.85, 0.65, 0.10, embX - 0.6, embY + 1.15, embZ);
  addBoxPart(w3TcGold, 0.85, 0.65, 0.10, embX + 0.6, embY + 1.15, embZ);
  // 414 & 415: 6 Berth marker posts & oar/cushion rack
  for (let b = 0; b < 6; b++) {
    const bx = pierX + 5.8 + b * 4.2;
    const bz = canalCenterZ(bx) - 8.4;
    addW3GroundedCol(w3TcWood, 0.09, 0.11, VIETNAM_WATER_LEVEL + 1.45, VIETNAM_WATER_LEVEL - 0.4, 5, bx, bz);
    addCylPart(w3TcCrimson, 0.11, 0.11, 0.24, 5, bx, VIETNAM_WATER_LEVEL + 1.38, bz);
  }
  addBoxPart(w3TcWood, 2.4, 1.35, 0.45, pavX + 7.2, pavY + 0.68, pavZ + 1.2);
  addBoxPart(w3TcStraw, 0.9, 0.55, 0.48, pavX + 7.2, pavY + 0.55, pavZ + 1.55);
  // 416–419: Hang Ba shrine niche, Miếu Sơn Thần, Bích Động lotus boardwalk & stone drum stand
  const hbX = cx + 38;
  const hbZ = canalCenterZ(hbX) - 11.2;
  const hbY = Math.max(1.2, ctx.getHeight(hbX, hbZ));
  addW3Plinth(w3TcStone, 1.8, 1.4, hbY + 1.1, hbY, hbX, hbZ);
  addW3HipRoof(w3TcRoof, w3TcGold, 2.1, 1.7, hbY + 1.1, 0.65, hbX, hbZ);
  const stX = cx + 10;
  const stZ = cz - 36;
  const stY = Math.max(1.4, ctx.getHeight(stX, stZ));
  addW3Plinth(w3TcStone, 2.4, 2.2, stY + 1.25, stY, stX, stZ);
  addW3HipRoof(w3TcRoof, w3TcGold, 2.9, 2.6, stY + 1.25, 0.85, stX, stZ);
  const bdWlkX = cx + 52;
  const bdWlkZ = cz - 14;
  addBoxPart(w3TcWood, 12.0, 0.16, 1.8, bdWlkX, VIETNAM_WATER_LEVEL + 0.62, bdWlkZ);
  for (let p = -2; p <= 2; p++) {
    addW3GroundedCol(w3TcWood, 0.08, 0.10, VIETNAM_WATER_LEVEL + 0.58, VIETNAM_WATER_LEVEL - 0.6, 5, bdWlkX + p * 2.6, bdWlkZ - 0.78);
    addW3GroundedCol(w3TcWood, 0.08, 0.10, VIETNAM_WATER_LEVEL + 0.58, VIETNAM_WATER_LEVEL - 0.6, 5, bdWlkX + p * 2.6, bdWlkZ + 0.78);
  }
  const drStX = cx + 76;
  const drStZ = cz - 18;
  const drStY = Math.max(1.2, ctx.getHeight(drStX, drStZ));
  addW3Plinth(w3TcStone, 1.2, 0.9, drStY + 0.65, drStY, drStX, drStZ);
  addCylPart(w3TcCrimson, 0.42, 0.42, 0.65, 6, drStX, drStY + 0.92, drStZ, 0, Math.PI * 0.5);
  // 420–429: Sluice gate, threshing sled, conical-hat rack, buffalo-cart shed, riverbank steps, panorama deck, signpost, water trough, pier lanterns & bamboo village arch
  addBoxPart(w3TcStone, 2.2, 1.1, 0.55, cx - 18, 1.4, cz + 46);
  addBoxPart(w3TcWood, 1.1, 1.5, 0.14, cx - 18, 1.75, cz + 46);
  const thY = Math.max(1.2, ctx.getHeight(cx + 18, cz + 52));
  addBoxPart(w3TcWood, 1.8, 0.85, 1.3, cx + 18, thY + 0.42, cz + 52);
  addBoxPart(w3TcStraw, 3.2, 0.08, 2.4, cx + 21, thY + 0.04, cz + 52);
  const hatY = Math.max(1.2, ctx.getHeight(pavX - 9.5, pavZ + 2.2));
  addW3GroundedPost(w3TcWood, 0.08, 0.08, hatY + 1.8, hatY, pavX - 10.6, pavZ + 2.2);
  addW3GroundedPost(w3TcWood, 0.08, 0.08, hatY + 1.8, hatY, pavX - 8.4, pavZ + 2.2);
  addBoxPart(w3TcWood, 2.4, 0.08, 0.08, pavX - 9.5, hatY + 1.75, pavZ + 2.2);
  for (const hxOff of [-0.6, 0, 0.6]) addConePart(w3TcStraw, 0.24, 0.18, 5, pavX - 9.5 + hxOff, hatY + 1.52, pavZ + 2.2);
  const bcX = cx - 64;
  const bcZ = cz + 38;
  const bcY = Math.max(1.2, ctx.getHeight(bcX, bcZ));
  for (const [ox, oz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) {
    addW3GroundedCol(w3TcWood, 0.08, 0.09, bcY + 2.2, bcY, 5, bcX + ox, bcZ + oz);
  }
  addBoxPart(w3TcStraw, 3.8, 0.18, 3.0, bcX, bcY + 2.28, bcZ, 0, 0.15, 0);
  addCylPart(w3TcWood, 0.46, 0.46, 0.10, 6, bcX, bcY + 0.48, bcZ - 0.72, 0, Math.PI * 0.5);
  addCylPart(w3TcWood, 0.46, 0.46, 0.10, 6, bcX, bcY + 0.48, bcZ + 0.72, 0, Math.PI * 0.5);
  for (let rs = 0; rs < 4; rs++) {
    addBoxPart(w3TcStone, 5.2, 0.24, 0.75, tvX + 18, VIETNAM_WATER_LEVEL + 0.2 + rs * 0.22, canalCenterZ(tvX + 18) - 9.4 - rs * 0.65);
  }
  const dkX = cx + 4;
  const dkZ = cz + 38;
  const dkY = Math.max(1.2, ctx.getHeight(dkX, dkZ));
  addW3Plinth(w3TcStone, 5.8, 4.2, dkY + 0.55, dkY, dkX, dkZ);
  addBoxPart(w3TcWood, 5.6, 0.14, 4.0, dkX, dkY + 0.62, dkZ);
  addBoxPart(w3TcWood, 5.6, 0.10, 0.10, dkX, dkY + 1.52, dkZ + 1.9);
  addW3GroundedPost(w3TcWood, 0.10, 0.10, dkY + 1.55, dkY + 0.55, dkX - 2.6, dkZ + 1.9);
  addW3GroundedPost(w3TcWood, 0.10, 0.10, dkY + 1.55, dkY + 0.55, dkX + 2.6, dkZ + 1.9);
  addW3GroundedPost(w3TcWood, 0.12, 0.12, pavY + 2.4, pavY, pavX + 1.2, pavZ + 4.8);
  addBoxPart(w3TcWood, 1.35, 0.28, 0.08, pavX + 1.8, pavY + 2.15, pavZ + 4.8);
  addBoxPart(w3TcStone, 1.8, 0.55, 0.85, cx + 64, Math.max(1.2, ctx.getHeight(cx + 64, cz + 36)) + 0.28, cz + 36);
  for (const lxOff of [-3.6, 3.6]) {
    addW3GroundedPost(w3TcStone, 0.34, 0.34, 1.85, 0.4, pierX + lxOff, pierZ + 2.1);
    addConePart(w3TcGold, 0.26, 0.32, 4, pierX + lxOff, 2.02, pierZ + 2.1);
  }
  const arX = pavX - 11.5;
  const arZ = pavZ - 5.0;
  const arY = Math.max(0.9, ctx.getHeight(arX, arZ));
  addW3GroundedCol(w3TcWood, 0.12, 0.14, arY + 3.6, arY, 5, arX - 2.2, arZ);
  addW3GroundedCol(w3TcWood, 0.12, 0.14, arY + 3.6, arY, 5, arX + 2.2, arZ);
  addBoxPart(w3TcWood, 5.2, 0.24, 0.32, arX, arY + 3.55, arZ);
  addW3HipRoof(w3TcRoof, null, 5.6, 1.25, arY + 3.65, 0.65, arX, arZ);

  addWave3Mesh(group, w3TcStone, ctx.materials.granite);
  addWave3Mesh(group, w3TcWood, ctx.materials.darkWood);
  addWave3Mesh(group, w3TcRoof, mossyRoofMat);
  addWave3Mesh(group, w3TcStraw, strawMat);
  addWave3Mesh(group, w3TcGold, ctx.materials.gold);
  addWave3Mesh(group, w3TcCrimson, ctx.materials.crimsonLacquer);

  // --- Wave 4 Macro Visual QC & Outer Expansion (801–829): Hang Múa Lotus Walk, Limestone Kiln, Văn Lâm Crafts & Outer Rice Berms ---
  const w4TcStone: THREE.BufferGeometry[] = [];
  const w4TcWood: THREE.BufferGeometry[] = [];
  const w4TcRoof: THREE.BufferGeometry[] = [];
  const w4TcStraw: THREE.BufferGeometry[] = [];
  const w4TcGold: THREE.BufferGeometry[] = [];
  const w4TcCrimson: THREE.BufferGeometry[] = [];
  // 801 & 802: Hang Múa outer lotus-pond zigzag footbridge & octagonal thatched viewing hut
  const hmLPx = cx + 82;
  const hmLPz = cz + 14;
  const hmLPy = Math.max(VIETNAM_WATER_LEVEL + 0.55, ctx.getHeight(hmLPx, hmLPz));
  for (let s = 0; s < 3; s++) {
    const sx = hmLPx + s * 5.2;
    const sz = hmLPz + (s % 2 === 0 ? -1.4 : 1.4);
    addBoxPart(w4TcWood, 5.4, 0.14, 1.5, sx, hmLPy, sz, s % 2 === 0 ? 0.28 : -0.28);
    addW3GroundedCol(w4TcWood, 0.08, 0.10, hmLPy, hmLPy - 1.2, 5, sx - 2.2, sz);
    addW3GroundedCol(w4TcWood, 0.08, 0.10, hmLPy, hmLPy - 1.2, 5, sx + 2.2, sz);
  }
  const vhX = hmLPx + 15.5;
  const vhZ = hmLPz + 2.8;
  const vhY = Math.max(1.0, ctx.getHeight(vhX, vhZ), ctx.getHeight(vhX + 2, vhZ));
  addW3Plinth(w4TcStone, 3.8, 3.8, vhY + 0.32, vhY, vhX, vhZ);
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
    addW3GroundedCol(w4TcWood, 0.08, 0.10, vhY + 2.55, vhY + 0.32, 5, vhX + Math.cos(ca) * 1.4, vhZ + Math.sin(ca) * 1.4);
  }
  addConePart(w4TcStraw, 2.6, 1.25, 6, vhX, vhY + 3.15, vhZ);
  // 803 & 804: Ninh Bình mountain-goat herding pen & traditional limestone lime-kiln ruin (Lò Vôi Cổ)
  const gpX = cx + 114;
  const gpZ = cz + 28;
  const gpY = Math.max(1.2, ctx.getHeight(gpX, gpZ));
  for (const [ox, oz, w, d] of [[0, -2.6, 6.2, 0.35], [0, 2.6, 6.2, 0.35], [-3.0, 0, 0.35, 5.2], [3.0, 0, 0.35, 5.2]] as Array<[number, number, number, number]>) {
    addBoxPart(w4TcStone, w, 0.95, d, gpX + ox, gpY + 0.48, gpZ + oz);
  }
  const lkX = cx + 22;
  const lkZ = cz - 52;
  const lkY = Math.max(1.5, ctx.getHeight(lkX, lkZ));
  addCylPart(w4TcStone, 1.55, 2.05, 4.2, 6, lkX, lkY + 2.1, lkZ);
  addBoxPart(w4TcStone, 1.2, 1.35, 0.9, lkX, lkY + 0.68, lkZ + 1.85);
  // 805 & 806: Paddy bird-scarer bamboo clapper line & 5 harvest rice-sheaf drying stacks (Cây Rơm Vàng)
  for (let p = 0; p < 4; p++) {
    const px = cx - 84 + p * 8.5;
    const pz = cz + 72;
    const py = Math.max(1.0, ctx.getHeight(px, pz));
    addW3GroundedCol(w4TcWood, 0.05, 0.06, py + 2.6, py, 5, px, pz);
    addBoxPart(w4TcStraw, 0.65, 0.14, 0.14, px, py + 2.35, pz);
  }
  for (let r = 0; r < 5; r++) {
    const rx = cx + 52 + r * 6.2;
    const rz = cz + 76;
    const ry = Math.max(1.0, ctx.getHeight(rx, rz));
    addCylPart(w4TcStraw, 1.15, 1.35, 1.25, 6, rx, ry + 0.62, rz);
    addConePart(w4TcStraw, 1.28, 1.35, 6, rx, ry + 1.9, rz);
  }
  // 807–812: River mile-markers, Bích Động lantern niches, Văn Lâm silk rack, stone culvert bridge, mooring bollards & sketcher bench
  for (let m = 0; m < 3; m++) {
    const mx = cx - 95 + m * 95;
    const mz = canalCenterZ(mx) + 12.2;
    addW3GroundedPost(w4TcStone, 0.42, 0.32, Math.max(1.0, ctx.getHeight(mx, mz)) + 1.35, Math.max(1.0, ctx.getHeight(mx, mz)), mx, mz);
  }
  for (const s of [-1, 1]) {
    addW3GroundedPost(w4TcStone, 0.45, 0.45, bdY + 1.65, bdY, tqX + s * 6.8, tqZ + 5.5);
    addConePart(w4TcGold, 0.32, 0.35, 4, tqX + s * 6.8, bdY + 1.82, tqZ + 5.5);
  }
  const dyX = pavX - 18.5;
  const dyZ = pavZ - 4.0;
  const dyY = Math.max(1.0, ctx.getHeight(dyX, dyZ));
  for (const ox of [-1.8, 1.8]) addW3GroundedPost(w4TcWood, 0.09, 0.09, dyY + 2.35, dyY, dyX + ox, dyZ);
  addBoxPart(w4TcCrimson, 3.4, 1.45, 0.08, dyX, dyY + 1.55, dyZ);
  addBoxPart(w4TcStone, 3.6, 0.32, 1.85, cx + 88, Math.max(1.0, ctx.getHeight(cx + 88, cz + 44)) + 0.25, cz + 44);
  for (let b = 0; b < 4; b++) addW3GroundedCol(w4TcStone, 0.18, 0.22, VIETNAM_WATER_LEVEL + 1.25, VIETNAM_WATER_LEVEL - 0.5, 5, pierX - 12 - b * 3.2, pierZ + 1.8);
  const skY = Math.max(1.2, ctx.getHeight(cx - 28, cz + 78));
  addBoxPart(w4TcStone, 2.2, 0.52, 0.68, cx - 28, skY + 0.26, cz + 78);
  addBoxPart(w4TcWood, 0.9, 1.35, 0.14, cx - 26.2, skY + 0.68, cz + 77.6, -0.35);
  // 813–820: Lotus-seed mats, sedge-mat weaving lean-to, village stone well, gầu sòng tripod, Đền Thái Vi spirit screen & flagpoles, Hang Múa kiosk & fountain
  for (let t = 0; t < 3; t++) addCylPart(w4TcStraw, 0.68, 0.68, 0.08, 6, hmLPx - 4.5 + t * 1.8, hmLPy + 0.45, hmLPz + 4.5);
  const smX = pavX - 24;
  const smZ = pavZ - 12;
  const smY = Math.max(1.0, ctx.getHeight(smX, smZ), ctx.getHeight(smX + 2, smZ));
  addW3Plinth(w4TcStone, 4.4, 3.2, smY + 0.25, smY, smX, smZ);
  for (const [ox, oz] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) addW3GroundedCol(w4TcWood, 0.08, 0.10, smY + 2.35, smY + 0.25, 5, smX + ox, smZ + oz);
  addBoxPart(w4TcStraw, 4.8, 0.18, 3.6, smX, smY + 2.42, smZ, 0, 0.16, 0);
  addCylPart(w4TcStone, 0.92, 0.98, 0.78, 6, pavX - 16, dyY + 0.39, pavZ - 14);
  for (let g = 0; g < 3; g++) {
    const ga = (g / 3) * Math.PI * 2;
    addCylPart(w4TcWood, 0.04, 0.05, 2.2, 4, cx + 14 + Math.cos(ga) * 0.45, Math.max(1.0, ctx.getHeight(cx + 14, cz + 68)) + 0.95, cz + 68 + Math.sin(ga) * 0.45, 0.25, ga);
  }
  addBoxPart(w4TcStone, 4.2, 2.1, 0.42, tvX, tvY + 1.05, tvZ + 12.8);
  for (const s of [-1, 1]) {
    addW3GroundedCol(w4TcWood, 0.06, 0.08, tvY + 5.8, tvY, 5, tvX + s * 6.5, tvZ + 12.2);
    addBoxPart(w4TcCrimson, 1.2, 0.78, 0.06, tvX + s * 6.5 + 0.6, tvY + 5.1, tvZ + 12.2);
  }
  const hkX = cx + 98;
  const hkZ = cz - 14;
  const hkY = Math.max(1.4, ctx.getHeight(hkX, hkZ), ctx.getHeight(hkX + 2, hkZ));
  addW3Plinth(w4TcStone, 3.6, 2.8, hkY + 0.32, hkY, hkX, hkZ);
  addBoxPart(w4TcWood, 3.0, 2.1, 2.2, hkX, hkY + 1.37, hkZ);
  addW3HipRoof(w4TcRoof, w4TcGold, 3.8, 3.0, hkY + 2.42, 0.85, hkX, hkZ);
  addCylPart(w4TcStone, 0.68, 0.52, 0.78, 6, hkX - 3.6, hkY + 0.39, hkZ + 1.2);
  // 821–829: Fish-trap stack, rain-cape stand, 4 direction bollards, plough display, bronze gong cradle, riverbank fascine, notice shelter, Miếu Thổ Công & outer lookout tower
  for (let f = 0; f < 3; f++) addConePart(w4TcStraw, 0.32, 0.95, 5, pierX - 18 + f * 0.8, VIETNAM_WATER_LEVEL + 1.15, pierZ - 2.2, 0, 1.3, 0);
  addW3GroundedPost(w4TcWood, 0.10, 0.10, pavY + 1.85, pavY, pavX + 4.8, pavZ - 2.4);
  for (let d = 0; d < 4; d++) addW3GroundedPost(w4TcStone, 0.28, 0.28, Math.max(1.0, ctx.getHeight(cx + 30 + d * 18, cz + 18)) + 0.95, Math.max(1.0, ctx.getHeight(cx + 30 + d * 18, cz + 18)), cx + 30 + d * 18, cz + 18);
  addBoxPart(w4TcWood, 1.9, 0.42, 0.22, cx - 54, Math.max(1.0, ctx.getHeight(cx - 54, cz + 72)) + 0.35, cz + 72, 0.35);
  addW3GroundedPost(w4TcWood, 0.10, 0.10, bdY + 2.2, bdY, tqX - 8.5, tqZ - 2.0);
  addCylPart(w4TcGold, 0.48, 0.48, 0.12, 6, tqX - 8.5, bdY + 1.55, tqZ - 2.0, Math.PI * 0.5, 0);
  addBoxPart(w4TcWood, 14.0, 0.55, 0.45, cx + 108, VIETNAM_WATER_LEVEL + 0.35, canalCenterZ(cx + 108) - 10.2);
  const ntY = Math.max(1.0, ctx.getHeight(pavX - 14, pavZ - 10));
  addW3GroundedPost(w4TcWood, 0.12, 0.12, ntY + 2.2, ntY, pavX - 14, pavZ - 10);
  addBoxPart(w4TcWood, 1.8, 1.1, 0.16, pavX - 14, ntY + 1.55, pavZ - 10);
  addW3HipRoof(w4TcRoof, null, 2.2, 1.1, ntY + 2.2, 0.45, pavX - 14, pavZ - 10);
  const tcMtY = Math.max(1.0, ctx.getHeight(cx - 6, cz + 78));
  addW3Plinth(w4TcStone, 1.1, 1.1, tcMtY + 1.25, tcMtY, cx - 6, cz + 78);
  addW3HipRoof(w4TcRoof, null, 1.4, 1.4, tcMtY + 1.25, 0.42, cx - 6, cz + 78);
  const ltX = cx + 18;
  const ltZ = cz + 86;
  const ltY = Math.max(1.2, ctx.getHeight(ltX, ltZ), ctx.getHeight(ltX + 2, ltZ));
  addW3Plinth(w4TcStone, 4.2, 4.2, ltY + 0.35, ltY, ltX, ltZ);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) addW3GroundedCol(w4TcWood, 0.11, 0.13, ltY + 5.4, ltY + 0.35, 5, ltX + ox, ltZ + oz);
  addBoxPart(w4TcWood, 3.6, 0.22, 3.6, ltX, ltY + 3.2, ltZ);
  addW3HipRoof(w4TcRoof, w4TcGold, 4.4, 4.4, ltY + 5.4, 1.15, ltX, ltZ);

  addWave3Mesh(group, w4TcStone, ctx.materials.granite);
  addWave3Mesh(group, w4TcWood, ctx.materials.darkWood);
  addWave3Mesh(group, w4TcRoof, mossyRoofMat);
  addWave3Mesh(group, w4TcStraw, strawMat);
  addWave3Mesh(group, w4TcGold, ctx.materials.gold);
  addWave3Mesh(group, w4TcCrimson, ctx.materials.crimsonLacquer);

  // --- Wave 5 Macro Visual QC & Heritage Details (1201–1229): Đền Thái Vi Bell-Tower, Stele House, Văn Lâm Crafts & Karst Trail ---
  const w5TcStone: THREE.BufferGeometry[] = [];
  const w5TcWood: THREE.BufferGeometry[] = [];
  const w5TcRoof: THREE.BufferGeometry[] = [];
  const w5TcStraw: THREE.BufferGeometry[] = [];
  const w5TcGold: THREE.BufferGeometry[] = [];
  const w5TcCrimson: THREE.BufferGeometry[] = [];
  // 1201 & 1202: Đền Thái Vi Blue-Stone Bell-Tower Pavilion & Dragon-Carved Stone Stele House
  const tvBtX = tvX - 10.5;
  const tvBtZ = tvZ + 8.5;
  const tvBtY = Math.max(1.0, ctx.getHeight(tvBtX, tvBtZ), ctx.getHeight(tvBtX + 2, tvBtZ));
  addW3Plinth(w5TcStone, 4.2, 4.2, tvBtY + 0.38, tvBtY, tvBtX, tvBtZ);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
    addW3GroundedCol(w5TcWood, 0.10, 0.12, tvBtY + 3.05, tvBtY + 0.38, 5, tvBtX + ox, tvBtZ + oz);
  }
  addCylPart(w5TcGold, 0.38, 0.50, 0.92, 6, tvBtX, tvBtY + 2.05, tvBtZ);
  addW3HipRoof(w5TcRoof, w5TcGold, 5.0, 5.0, tvBtY + 3.05, 1.15, tvBtX, tvBtZ);
  const tvStX = tvX + 10.5;
  const tvStZ = tvZ + 8.5;
  const tvStY = Math.max(1.0, ctx.getHeight(tvStX, tvStZ), ctx.getHeight(tvStX - 2, tvStZ));
  addW3Plinth(w5TcStone, 3.6, 3.6, tvStY + 0.35, tvStY, tvStX, tvStZ);
  for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
    addW3GroundedCol(w5TcWood, 0.09, 0.11, tvStY + 2.75, tvStY + 0.35, 5, tvStX + ox, tvStZ + oz);
  }
  addBoxPart(w5TcStone, 0.95, 1.65, 0.28, tvStX, tvStY + 1.18, tvStZ);
  addW3HipRoof(w5TcRoof, w5TcGold, 4.4, 4.4, tvStY + 2.75, 0.95, tvStX, tvStZ);
  // 1203–1210: Bích Động incense court wall, sampan maintenance pier, 3 lace-embroidery frames, 4 Hang Múa benches, paddy sluice, goat trough, lotus baskets & quarry block-stack
  for (const s of [-1, 1]) addBoxPart(w5TcStone, 5.2, 0.92, 0.38, tqX + s * 9.5, bdY + 0.46, tqZ + 8.2);
  addBoxPart(w5TcWood, 6.4, 0.22, 2.2, pierX - 24, VIETNAM_WATER_LEVEL + 0.68, pierZ + 2.8);
  for (const ox of [-2.4, 2.4]) addW3GroundedCol(w5TcWood, 0.09, 0.11, VIETNAM_WATER_LEVEL + 0.68, VIETNAM_WATER_LEVEL - 0.8, 5, pierX - 24 + ox, pierZ + 2.8);
  for (let f = 0; f < 3; f++) {
    const fx = dyX - 5.2 - f * 2.8;
    const fy = Math.max(1.0, ctx.getHeight(fx, dyZ + 4.5));
    addBoxPart(w5TcWood, 1.85, 1.35, 0.16, fx, fy + 0.72, dyZ + 4.5);
    addBoxPart(w5TcStraw, 1.55, 0.95, 0.20, fx, fy + 0.78, dyZ + 4.5);
  }
  for (let b = 0; b < 4; b++) {
    const bx = hkX - 10 + b * 4.5;
    const bz = hkZ + 6.5;
    addBoxPart(w5TcStone, 1.9, 0.48, 0.58, bx, Math.max(1.2, ctx.getHeight(bx, bz)) + 0.24, bz);
  }
  addBoxPart(w5TcWood, 2.6, 0.95, 0.85, cx + 6, Math.max(1.0, ctx.getHeight(cx + 6, cz + 72)) + 0.48, cz + 72);
  addBoxPart(w5TcStone, 1.85, 0.55, 0.72, gpX - 4.8, gpY + 0.28, gpZ);
  for (let lb = 0; lb < 3; lb++) addCylPart(w5TcStraw, 0.42, 0.34, 0.32, 6, hmLPx - 2.2 + lb * 0.95, hmLPy + 0.24, hmLPz - 3.2);
  for (let q = 0; q < 3; q++) addBoxPart(w5TcStone, 1.25, 0.65, 0.85, lkX + 4.8 + q * 1.45, lkY + 0.32, lkZ);
  // 1211–1220: Bích Động alms-bowl pedestal, 3 rainwater jars, 3 scarecrow frames, Đền Thái Vi dragon-steps balustrades, 5 river buoys, Hang Múa milepost, spool rack, oar stand, rice-sack cart & 6 cave stepping pavers
  addW3GroundedPost(w5TcStone, 0.42, 0.42, bdY + 1.05, bdY, tqX + 4.2, tqZ + 9.2);
  addCylPart(w5TcGold, 0.24, 0.18, 0.22, 5, tqX + 4.2, bdY + 1.16, tqZ + 9.2);
  for (let j = 0; j < 3; j++) addCylPart(w5TcRoof, 0.32, 0.26, 0.68, 6, smX + 4.2 + j * 0.85, smY + 0.34, smZ);
  for (let sc = 0; sc < 3; sc++) {
    const scx = cx - 42 + sc * 14;
    const scz = cz + 82;
    const scy = Math.max(1.0, ctx.getHeight(scx, scz));
    addW3GroundedCol(w5TcWood, 0.05, 0.06, scy + 1.95, scy, 4, scx, scz);
    addBoxPart(w5TcWood, 1.25, 0.08, 0.08, scx, scy + 1.45, scz);
    addConePart(w5TcStraw, 0.32, 0.26, 5, scx, scy + 2.05, scz);
  }
  for (const s of [-1, 1]) addBoxPart(w5TcStone, 0.48, 0.72, 4.6, tvX + s * 3.4, tvY + 0.36, tvZ + 16.2);
  for (let rb = 0; rb < 5; rb++) {
    const rbx = cx + 48 + rb * 16;
    const rbz = canalCenterZ(rbx) - 8.5;
    addW3GroundedCol(w5TcWood, 0.05, 0.06, VIETNAM_WATER_LEVEL + 1.35, VIETNAM_WATER_LEVEL - 0.8, 4, rbx, rbz);
  }
  addW3GroundedPost(w5TcStone, 0.44, 0.44, hkY + 1.75, hkY, hkX + 5.8, hkZ + 4.2);
  addConePart(w5TcGold, 0.26, 0.32, 4, hkX + 5.8, hkY + 1.92, hkZ + 4.2);
  addBoxPart(w5TcWood, 1.45, 1.15, 0.48, dyX + 4.2, dyY + 0.58, dyZ);
  addBoxPart(w5TcWood, 2.2, 1.25, 0.52, pierX - 15, VIETNAM_WATER_LEVEL + 1.25, pierZ - 4.5);
  addBoxPart(w5TcWood, 2.0, 0.62, 1.15, cx + 44, Math.max(1.0, ctx.getHeight(cx + 44, cz + 78)) + 0.45, cz + 78);
  for (let sp = 0; sp < 6; sp++) addBoxPart(w5TcStone, 1.65, 0.14, 0.95, tqX, bdY + 0.07, tqZ + 8.5 + sp * 1.45);
  // 1221–1229: Đền Thái Vi bronze table, 3 crane-perch pillars, Văn Lâm wicket gate, winnowing trestle, boat-painter bench, panorama plaque, 2 stone urns, broom tripod & outer welcome arch
  addBoxPart(w5TcStone, 1.85, 0.88, 0.92, tvX, tvY + 0.44, tvZ + 14.8);
  addCylPart(w5TcGold, 0.28, 0.22, 0.34, 5, tvX, tvY + 1.05, tvZ + 14.8);
  for (let cp = 0; cp < 3; cp++) addW3GroundedCol(w5TcStone, 0.16, 0.20, VIETNAM_WATER_LEVEL + 1.65 + cp * 0.25, VIETNAM_WATER_LEVEL - 0.8, 5, hmLPx + 4 + cp * 4.2, hmLPz - 4.5);
  for (const s of [-1, 1]) addW3GroundedPost(w5TcWood, 0.14, 0.14, dyY + 2.25, dyY, dyX - 14 + s * 1.6, dyZ - 6.5);
  addBoxPart(w5TcWood, 3.6, 0.18, 0.18, dyX - 14, dyY + 2.15, dyZ - 6.5);
  addBoxPart(w5TcWood, 2.2, 0.82, 1.15, ltX - 5.5, ltY + 0.41, ltZ);
  addBoxPart(w5TcWood, 1.85, 0.48, 0.58, pierX - 28, VIETNAM_WATER_LEVEL + 0.92, pierZ + 4.8);
  addBoxPart(w5TcStone, 1.15, 0.95, 0.65, ltX + 5.8, ltY + 0.48, ltZ);
  addBoxPart(w5TcGold, 0.92, 0.10, 0.48, ltX + 5.8, ltY + 1.0, ltZ, 0, 0.32, 0);
  for (const s of [-1, 1]) addCylPart(w5TcStone, 0.42, 0.32, 0.78, 6, tqX + s * 4.8, bdY + 0.39, tqZ + 12.2);
  addConePart(w5TcStraw, 0.52, 1.25, 5, smX - 4.5, smY + 0.62, smZ + 2.5);
  const waX = cx - 18;
  const waZ = cz + 92;
  const waY = Math.max(1.0, ctx.getHeight(waX, waZ));
  for (const s of [-1, 1]) addW3GroundedCol(w5TcWood, 0.14, 0.18, waY + 3.85, waY, 5, waX + s * 3.2, waZ);
  addBoxPart(w5TcCrimson, 7.2, 0.42, 0.35, waX, waY + 3.72, waZ);
  addW3HipRoof(w5TcRoof, w5TcGold, 7.8, 1.6, waY + 3.92, 0.72, waX, waZ);

  addWave3Mesh(group, w5TcStone, ctx.materials.granite);
  addWave3Mesh(group, w5TcWood, ctx.materials.darkWood);
  addWave3Mesh(group, w5TcRoof, mossyRoofMat);
  addWave3Mesh(group, w5TcStraw, strawMat);
  addWave3Mesh(group, w5TcGold, ctx.materials.gold);
  addWave3Mesh(group, w5TcCrimson, ctx.materials.crimsonLacquer);

  if (tcExpStone.length > 0) group.add(new THREE.Mesh(mergeNormalized(tcExpStone), ctx.materials.granite));
  if (tcExpWood.length > 0) group.add(new THREE.Mesh(mergeNormalized(tcExpWood), ctx.materials.darkWood));
  if (tcExpRoof.length > 0) group.add(new THREE.Mesh(mergeNormalized(tcExpRoof), mossyRoofMat));
  if (tcExpStraw.length > 0) group.add(new THREE.Mesh(mergeNormalized(tcExpStraw), strawMat));
  if (tcExpMoss.length > 0) group.add(new THREE.Mesh(mergeNormalized(tcExpMoss), mossMat));
  if (tcExpGold.length > 0) group.add(new THREE.Mesh(mergeNormalized(tcExpGold), ctx.materials.gold));

  const caveMat = rockMat;
  const stalMat = ctx.materials.stone;
  const caveMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(caveParts), 6.0), caveMat);
  caveMesh.castShadow = true;
  caveMesh.receiveShadow = true;
  const stalMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(stalactiteParts), 3.0), stalMat);
  stalMesh.castShadow = true;
  stalMesh.receiveShadow = true;
  group.add(caveMesh, stalMesh);
  tagMotifIds(group, [
    'HV-A06', 'HV-B02', 'HV-C04', 'HV-D15', 'HV-NEW-MB-08', 'HV-NEW-MB-11', 'HV-NEW-MB-12'
  ]);

  ctx.scene.add(group);
  return { group, lampMat };
}
