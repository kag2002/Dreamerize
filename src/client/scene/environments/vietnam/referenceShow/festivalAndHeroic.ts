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
// Spec 05: Lacquer Garden, Dragon Show, Tường Vân, Nón Quai Thao & Thổ Cẩm
// ---------------------------------------------------------------------------

function buildFestivalArtAndBrocade(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): {
  festivalGroupRefs: THREE.Object3D[];
  fireShowMesh: THREE.Mesh;
} {
  const festTime = { uTime: { value: 0 } };
  animList.push(festTime);
  const festivalGroupRefs: THREE.Object3D[] = [];

  // 1. Lacquer Karst Garden (`LacquerKarstGarden` at (335, 32))
  const lacGroup = new THREE.Group();
  lacGroup.name = 'LacquerKarstGarden';
  const peakParts: THREE.BufferGeometry[] = [];
  const jadeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const px = 318 + i * 5.6;
    const pz = 32 + Math.sin(i * 1.4) * 5;
    const h = 6.5 + (i % 3) * 3.8;
    const peak = createSculptedRockGeometry(505 + i, 2.4, h * 0.55, 2.2, 2);
    peak.translate(px, ctx.getHeight(px, pz) + h * 0.35, pz);
    peakParts.push(peak);
    if (i < 5) {
      const jc = new THREE.SphereGeometry(1.75, 10, 8);
      jc.scale(1.8, 0.75, 1.1);
      jc.translate(px + 1.5, ctx.getHeight(px, pz) + 3.2 + (i % 2) * 1.8, pz + 3.0);
      jadeParts.push(jc);
    }
  }
  const lacquerPeakMat = new THREE.MeshPhysicalMaterial({
    color: '#a4221b',
    roughness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16
  });
  lacquerPeakMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 wBlend = abs(normalize(vWorldNorm));
         wBlend = pow(wBlend, vec3(3.0));
         wBlend /= max(wBlend.x + wBlend.y + wBlend.z, 0.0001);
         float waveY = sin(vWorldPos.x * 0.22 + vWorldPos.z * 0.19) * 0.45;
         float bandY = fract((vWorldPos.y + waveY) * 0.42);
         float bandXZ = fract((vWorldPos.x * 0.18 + vWorldPos.z * 0.18 + vWorldPos.y * 0.35));
         float lineY = 1.0 - smoothstep(0.0, 0.065, abs(bandY - 0.5) - 0.435);
         float lineXZ = 1.0 - smoothstep(0.0, 0.055, abs(bandXZ - 0.5) - 0.445);
         float goldLine = clamp(lineY * (0.72 + 0.28 * wBlend.y) + lineXZ * 0.45 * (1.0 - wBlend.y), 0.0, 1.0);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.64, 0.23), goldLine * 0.85);`
      );
  };
  ctx.extraMaterials.push(lacquerPeakMat);
  lacGroup.add(new THREE.Mesh(mergeNormalized(peakParts), lacquerPeakMat));

  // Round 3 Focal Upgrade: Terraced Crimson-Lacquer Viewing Promenade, Twin Stepped Bridges & Golden Lantern Pedestals framing LacquerKarstGarden
  const lacPromWood: THREE.BufferGeometry[] = [];
  const lacPromGold: THREE.BufferGeometry[] = [];
  const lacPromStone: THREE.BufferGeometry[] = [];
  const lacBaseY = Math.max(ctx.getHeight(335, 42), VIETNAM_WATER_LEVEL + 0.6);
  // Grounded stone retaining terrace skirt plunging -2.4m into slope so zero terrain seam leaks
  addBoxPart(lacPromStone, 34.0, 2.8, 7.6, 335, lacBaseY - 1.2, 42.0);
  addBoxPart(lacPromWood, 33.2, 0.24, 6.8, 335, lacBaseY + 0.28, 42.0);
  // Ceremonial crimson-gold balustrades & 6 golden lotus lantern bollards along the viewing deck
  for (let lb = 0; lb < 6; lb++) {
    const lx = 320.0 + lb * 6.0;
    addBoxPart(lacPromStone, 0.65, 1.15, 0.65, lx, lacBaseY + 0.85, 38.8);
    addBoxPart(lacPromGold, 0.42, 0.48, 0.42, lx, lacBaseY + 1.66, 38.8);
    addBoxPart(lacPromStone, 0.65, 1.15, 0.65, lx, lacBaseY + 0.85, 45.2);
  }
  addBoxPart(lacPromGold, 30.8, 0.14, 0.16, 335, lacBaseY + 1.18, 38.8);
  addBoxPart(lacPromGold, 30.8, 0.14, 0.16, 335, lacBaseY + 1.18, 45.2);
  // Central Lacquer Viewing Gazebo (*Đình Sơn Mài*) overlooking the 7 karst peaks
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.0, 2.0]) {
      addCylPart(lacPromWood, 0.14, 0.16, 3.6, 6, 335 + sx, lacBaseY + 2.1, 42.0 + sz);
    }
  }
  const lacRoof = createVietnameseCurvedRoofGeometry(6.8, 5.8, 2.8, 1.4, 1.75, 0.36, 4, 3);
  lacRoof.translate(335, lacBaseY + 3.9, 42.0);
  lacPromGold.push(lacRoof);
  lacGroup.add(
    new THREE.Mesh(mergeNormalized(lacPromStone), ctx.materials.granite),
    new THREE.Mesh(mergeNormalized(lacPromWood), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(lacPromGold), ctx.materials.gold)
  );

  const jadeCloudMat = new THREE.MeshStandardMaterial({
    color: '#4f7a58',
    emissive: new THREE.Color('#1e3a28'),
    emissiveIntensity: 0.05,
    roughness: 0.58
  });
  ctx.extraMaterials.push(jadeCloudMat);
  lacGroup.add(new THREE.Mesh(mergeNormalized(jadeParts), jadeCloudMat));
  ctx.scene.add(lacGroup);

  // 2. Dragon Bridge Fire Show (`DragonBridgeFireShow` at (335, -35))
  // Artistic Han River night illumination show with architectural spotlights illuminating the golden dragon arches
  const dragonShowGroup = new THREE.Group();
  dragonShowGroup.name = 'DragonBridgeFireShow';
  const dbY = Math.max(ctx.getHeight(335, -35), VIETNAM_WATER_LEVEL);
  const showParts: THREE.BufferGeometry[] = [];
  // Dynamic golden floodlight fixtures mounted on bridge pier pedestals (x = [264, 308, 372, 412])
  for (const px of [264, 308, 372, 412]) {
    for (const sz of [-7.2, 7.2]) {
      addCylPart(showParts, 0.22, 0.26, 0.65, 6, px, dbY + 6.8, -35 + sz);
      addConePart(showParts, 0.32, 0.45, 6, px, dbY + 7.3, -35 + sz, 0, 0, sz > 0 ? -0.32 : 0.32);
    }
  }
  const fireMesh = new THREE.Mesh(mergeNormalized(showParts), ctx.materials.gold);
  dragonShowGroup.add(fireMesh);
  ctx.scene.add(dragonShowGroup);

  // 3. Floating Kinh Bắc Nón Quai Thao (`FestivalNonQuaiThaoDrift`) - flat-crown wide hats with radial ribs & red silk ribbons (HV04-2)
  const nonGroup = new THREE.Group();
  nonGroup.name = 'FestivalNonQuaiThaoDrift';
  const coreHatParts: THREE.BufferGeometry[] = [];
  const hatTop = new THREE.CylinderGeometry(0.68, 0.72, 0.08, 12);
  const hatFlatCrown = new THREE.CylinderGeometry(0.24, 0.26, 0.05, 10);
  hatFlatCrown.translate(0, 0.06, 0);
  const hatRim = new THREE.CylinderGeometry(0.72, 0.68, 0.16, 12, 1, true);
  hatRim.translate(0, -0.09, 0);
  coreHatParts.push(
    paintGeometryVertexColor(hatTop, '#f2d99b'),
    paintGeometryVertexColor(hatFlatCrown, '#e5c172'),
    paintGeometryVertexColor(hatRim, '#d9b568')
  );
  for (let rb = 0; rb < 8; rb++) {
    const a = (rb / 8) * Math.PI;
    const rib = new THREE.BoxGeometry(0.022, 0.018, 1.38);
    rib.rotateY(a);
    rib.translate(0, -0.05, 0);
    coreHatParts.push(paintGeometryVertexColor(rib, '#f7d88a'));
  }
  const coreSling = new THREE.TorusGeometry(0.46, 0.032, 3, 8, Math.PI);
  coreSling.rotateZ(Math.PI);
  coreSling.translate(0, -0.10, 0);
  coreHatParts.push(paintGeometryVertexColor(coreSling, '#dc182c'));
  for (const side of [-1, 1]) {
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.44, -0.12, 0),
      new THREE.Vector3(side * 0.54, -0.75, 0.14),
      new THREE.Vector3(side * 0.36, -1.55, -0.12),
      new THREE.Vector3(side * 0.48, -2.25, 0.08)
    ]);
    const rGeo = new THREE.TubeGeometry(rCurve, 4, 0.044, 3, false);
    rGeo.scale(1.0, 1.0, 0.35);
    coreHatParts.push(paintGeometryVertexColor(rGeo, '#e01828'));
  }
  const hatGeo = mergeNormalized(coreHatParts);
  const nonMat = new THREE.MeshStandardMaterial({
    color: '#d8be84',
    vertexColors: true,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? ctx.pbr.timber.normalMap,
    emissive: new THREE.Color('#ffdca0'),
    emissiveIntensity: 0.06,
    side: THREE.DoubleSide
  });
  nonMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = festTime.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 nPos = vec3(0.0);
       #ifdef USE_INSTANCING
       nPos = vec3(instanceMatrix[3].xyz);
       #endif
       transformed.y += sin(uTime * 0.9 + nPos.x * 0.2 + nPos.z * 0.2) * 1.1;`
    );
  };
  ctx.extraMaterials.push(nonMat);
  const nonInst = new THREE.InstancedMesh(hatGeo, nonMat, 36);
  const rand = mulberry32(50505);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const rad = 14 + rand() * 24;
    setInstanceMatrix(
      nonInst,
      i,
      335 + Math.cos(a) * rad,
      11.5 + rand() * 5.5,
      -35 + Math.sin(a) * rad,
      0.28,
      a,
      0.18,
      0.62,
      0.62,
      0.62
    );
  }
  nonInst.instanceMatrix.needsUpdate = true;
  nonGroup.add(nonInst);
  ctx.scene.add(nonGroup);

  // 4. Sculpted Multi-Scroll Tường Vân Cloud Motifs & Giant Tilted Nón Lá (`FestivalTuongVanClouds`)
  const tvGroup = new THREE.Group();
  tvGroup.name = 'FestivalTuongVanClouds';
  const tvParts: THREE.BufferGeometry[] = [];
  for (const [ox, oy, rad] of [[-1.6, 0.0, 1.4], [0.0, 0.55, 1.8], [1.6, -0.05, 1.35]] as Array<[number, number, number]>) {
    const puff = new THREE.SphereGeometry(rad, 7, 5);
    puff.scale(1.45, 0.52, 0.42);
    puff.translate(ox, oy, 0);
    tvParts.push(puff);
  }
  const scrollGeo = mergeNormalized(tvParts);
  const tvMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#e2cfa0'),
    emissiveIntensity: 0.14,
    roughness: 0.55
  });
  ctx.extraMaterials.push(tvMat);
  const tvInst = new THREE.InstancedMesh(scrollGeo, tvMat, 28);
  const tvColors = [new THREE.Color('#e6dfd0'), new THREE.Color('#d8c7a0'), new THREE.Color('#e2d4b0')];
  for (let i = 0; i < 28; i++) {
    // Elevate high into festival sky well clear of Biển Hồ T'Nưng pine hills & Nhà Rông roof!
    const anchorX = -520;
    const anchorZ = 155;
    const ang = (i / 28) * Math.PI * 2;
    const dist = 28 + (i % 4) * 18;
    setInstanceMatrix(
      tvInst,
      i,
      anchorX + Math.cos(ang) * dist,
      68 + (i % 5) * 4.5,
      anchorZ + Math.sin(ang) * dist,
      0,
      -ang,
      0,
      0.85,
      0.62,
      0.62
    );
    tvInst.setColorAt(i, tvColors[i % tvColors.length]);
  }
  tvInst.instanceMatrix.needsUpdate = true;
  if (tvInst.instanceColor) tvInst.instanceColor.needsUpdate = true;
  tvGroup.add(tvInst);

  // Tilted Giant Conical Nón Lá centerpiece near Tây Nguyên plaza (authentic h = 0.90*r ratio - HV05-1)
  const coreNonLaMat = new THREE.MeshStandardMaterial({
    color: '#ebe3d2',
    map: ctx.pbr.bambooWeave?.map ?? ctx.pbr.timber.map,
    roughness: 0.68,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(coreNonLaMat);
  const giantNon = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 3.8, 28, 1, true),
    coreNonLaMat
  );
  giantNon.position.set(-405, ctx.getHeight(-405, 42) + 12.6, 42);
  giantNon.rotation.set(0.42, 0.3, 0.15);
  tvGroup.add(giantNon);
  ctx.scene.add(tvGroup);
  festivalGroupRefs.push(nonGroup, tvGroup);

  // 5. Tây Nguyên Thổ Cẩm Brocade Banners & Cột Nêu (`TayNguyenBrocadeBanners` at (-405, 42))
  const brocGroup = new THREE.Group();
  brocGroup.name = 'TayNguyenBrocadeBanners';
  const brocTex =
    ctx.cachedTextures?.brocade ??
    (() => {
      const t = createBrocadeTexture(ctx.renderer);
      ctx.extraTextures.push(t);
      return t;
    })();
  const brocMat = new THREE.MeshStandardMaterial({
    map: brocTex,
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(brocMat);
  // FIX HV05-5: Grounded twin wooden support poles & horizontal hanging crossbars + gentle wind-ripple contour on all 14 TayNguyenBrocadeBanners!
  const bannerGeo = new THREE.PlaneGeometry(0.95, 6.2, 2, 10);
  const bp = bannerGeo.attributes.position;
  for (let vi = 0; vi < bp.count; vi++) {
    const yv = (bp.getY(vi) + 3.1) / 6.2;
    bp.setZ(vi, Math.sin(yv * Math.PI * 2.5) * 0.14 * (1.0 - yv * 0.5));
  }
  bannerGeo.computeVertexNormals();
  const bannerInst = new THREE.InstancedMesh(bannerGeo, brocMat, 14);
  const bannerFrameParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const bx = -405 + Math.cos(a) * 18;
    const bz = 42 + Math.sin(a) * 18;
    const by = ctx.getHeight(bx, bz);
    const yaw = -a + Math.PI * 0.5;
    setInstanceMatrix(bannerInst, i, bx, by + 4.2, bz, 0, yaw, 0, 1, 1, 1);
    // Horizontal top & bottom wooden dowel crossbars + grounded upright pole
    const topBar = new THREE.CylinderGeometry(0.04, 0.04, 1.25, 5);
    topBar.rotateZ(Math.PI * 0.5);
    topBar.rotateY(yaw);
    topBar.translate(bx, by + 7.35, bz);
    const botBar = new THREE.CylinderGeometry(0.035, 0.035, 1.15, 5);
    botBar.rotateZ(Math.PI * 0.5);
    botBar.rotateY(yaw);
    botBar.translate(bx, by + 1.08, bz);
    const pole = new THREE.CylinderGeometry(0.055, 0.07, 7.6, 5);
    pole.translate(bx - Math.sin(yaw) * 0.14, by + 3.8, bz - Math.cos(yaw) * 0.14);
    bannerFrameParts.push(topBar, botBar, pole);
  }
  bannerInst.instanceMatrix.needsUpdate = true;
  brocGroup.add(bannerInst, new THREE.Mesh(mergeNormalized(bannerFrameParts), ctx.materials.darkWood));

  // 12m Cột nêu ceremonial pole
  const nx = -396;
  const nz = 42;
  const ny = ctx.getHeight(nx, nz);
  const cotNeu = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 12.0, 10), ctx.materials.darkWood);
  cotNeu.position.set(nx, ny + 6.0, nz);
  brocGroup.add(cotNeu);
  ctx.scene.add(brocGroup);

  return { festivalGroupRefs, fireShowMesh: fireMesh };
}


export // ---------------------------------------------------------------------------
// Spec 06: 1:1 Đông Sơn Drum Replica (17, 16) & Mekong Banana Garden (-95, 320)
// ---------------------------------------------------------------------------

function buildDongSonReplicaAndMekongGarden(ctx: VietnamBuilderContext): void {
  // 1. 1:1 Ngọc Lũ Drum Replica (`DongSonDrumReplica`) at (34, 72)
  const dx = 34.0;
  const dz = 72.0;
  const dy = ctx.getHeight(dx, dz);
  const drumGroup = new THREE.Group();
  drumGroup.name = 'DongSonDrumReplica';

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.9, 1.25), ctx.materials.stone);
  plinth.position.set(dx, dy + 0.45, dz);
  drumGroup.add(plinth);

  const profile = [
    new THREE.Vector2(0.40, 0.0),
    new THREE.Vector2(0.32, 0.30),
    new THREE.Vector2(0.43, 0.50),
    new THREE.Vector2(0.395, 0.63)
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 32);
  const bodyMesh = new THREE.Mesh(bodyGeo, ctx.materials.bronze);
  bodyMesh.position.set(dx, dy + 0.9, dz);
  drumGroup.add(bodyMesh);

  const drumTex =
    ctx.cachedTextures?.dongSon ??
    (() => {
      const t = createDongSonBronzeTextures(512, ctx.renderer);
      ctx.extraTextures.push(t.map, t.normalMap, t.roughnessMap);
      return t;
    })();
  const faceMat = new THREE.MeshStandardMaterial({
    map: drumTex.map,
    normalMap: drumTex.normalMap,
    normalScale: new THREE.Vector2(1.6, 1.6),
    roughnessMap: drumTex.roughnessMap,
    roughness: 0.45,
    metalness: 0.85
  });
  ctx.extraMaterials.push(faceMat);
  const faceMesh = new THREE.Mesh(new THREE.CircleGeometry(0.395, 32), faceMat);
  faceMesh.rotation.x = -Math.PI / 2;
  faceMesh.position.set(dx, dy + 1.535, dz);
  drumGroup.add(faceMesh);
  ctx.scene.add(drumGroup);

  // 2. Mekong Banana Garden (`MekongBananaGarden`) & Nipa Thatch Pavilion (`NipaThatchPavilion`) at (-175, 340)
  const mx = -175;
  const mz = 340;
  ctx.exclusionCircles.push({ x: mx, z: mz, r: 18 });

  const bananaGroup = new THREE.Group();
  bananaGroup.name = 'MekongBananaGarden';
  const bananaParts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < 8; l++) {
    const leaf = new THREE.PlaneGeometry(0.46, 2.1, 2, 5);
    const bp = leaf.attributes.position;
    for (let v = 0; v < bp.count; v++) {
      const t = clamp01((bp.getY(v) + 1.05) / 2.1);
      bp.setZ(v, t * t * 0.85);
      bp.setY(v, (bp.getY(v) + 1.05) * 0.82);
    }
    leaf.computeVertexNormals();
    leaf.rotateX(0.42);
    leaf.rotateY((l / 8) * Math.PI * 2);
    leaf.translate(0, 2.7, 0);
    bananaParts.push(leaf);
  }
  const stem = new THREE.CylinderGeometry(0.11, 0.15, 2.8, 7);
  stem.translate(0, 1.4, 0);
  bananaParts.push(stem);
  const bananaGeo = mergeNormalized(bananaParts);
  const bananaMat = new THREE.MeshStandardMaterial({
    color: '#4c7a3a',
    roughness: 0.62,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(bananaMat);
  const bananaInst = new THREE.InstancedMesh(bananaGeo, bananaMat, 36);
  const rand = mulberry32(60606);
  for (let i = 0; i < 36; i++) {
    const bx = mx + (rand() - 0.5) * 26;
    const bz = mz + (rand() - 0.5) * 22;
    const by = Math.max(ctx.getHeight(bx, bz), VIETNAM_WATER_LEVEL + 0.15);
    const sc = 0.85 + rand() * 0.45;
    setInstanceMatrix(bananaInst, i, bx, by, bz, 0, rand() * 6.28, 0, sc, sc, sc);
  }
  bananaInst.instanceMatrix.needsUpdate = true;
  bananaGroup.add(bananaInst);

  // Green banana bunches & purple banana flowers
  const bunchGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.72, 8);
  const bunchMat = ctx.materialLib?.getOrCreateStandard({ color: '#3f7236', roughness: 0.58, side: THREE.DoubleSide }) ?? ctx.materials.darkWood;
  const flowerMat = ctx.materials.crimsonLacquer;
  const bunchInst = new THREE.InstancedMesh(bunchGeo, bunchMat, 18);
  const bFlowerInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.30, 8), flowerMat, 18);
  for (let i = 0; i < 18; i++) {
    const bx = mx + (rand() - 0.5) * 22;
    const bz = mz + (rand() - 0.5) * 18;
    const by = Math.max(ctx.getHeight(bx, bz), VIETNAM_WATER_LEVEL + 0.15) + 2.2;
    setInstanceMatrix(bunchInst, i, bx + 0.25, by, bz, 0, 0, 0, 1, 1, 1);
    setInstanceMatrix(bFlowerInst, i, bx + 0.25, by - 0.48, bz, Math.PI, 0, 0, 1, 1, 1);
  }
  bunchInst.instanceMatrix.needsUpdate = true;
  bFlowerInst.instanceMatrix.needsUpdate = true;
  bananaGroup.add(bunchInst, bFlowerInst);
  ctx.scene.add(bananaGroup);

  // 3. Nipa Thatch Pavilion with 14 concentric ring-shingle ceiling layers (`NipaThatchPavilion`)
  const pavGroup = new THREE.Group();
  pavGroup.name = 'NipaThatchPavilion';
  const px = mx + 6;
  const pz = mz + 6;
  const py = Math.max(ctx.getHeight(px, pz), VIETNAM_WATER_LEVEL + 0.55);
  const pavPosts: THREE.BufferGeometry[] = [];
  const pavThatch: THREE.BufferGeometry[] = [];
  const pavLanterns: THREE.BufferGeometry[] = [];
  // Round 3 Seam & Focal Upgrade: Raised octagonal stilt deck with deep submerged pilings (sealing river/mudflat seam),
  // bamboo perimeter railings, Mekong tea table & benches, timber jetty walkway & moored wooden sampan!
  const deckGeo = new THREE.CylinderGeometry(4.35, 4.45, 0.28, 8);
  deckGeo.translate(px, py + 0.05, pz);
  pavPosts.push(deckGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = px + Math.cos(a) * 3.8;
    const rz = pz + Math.sin(a) * 3.8;
    // Deep piling extending down to VIETNAM_WATER_LEVEL - 2.0 + upper pavilion column
    addCylPart(pavPosts, 0.10, 0.14, 5.2, 6, rx, py + 0.5, rz);
    // Bamboo railing post & hanging warm lantern on alternating columns
    if (i % 2 === 0) {
      addCylPart(pavLanterns, 0.15, 0.15, 0.34, 6, px + Math.cos(a) * 3.35, py + 2.55, pz + Math.sin(a) * 3.35);
    }
  }
  // Central bamboo tea table & 4 low benches inside pavilion
  const teaTable = new THREE.CylinderGeometry(0.95, 0.85, 0.10, 8);
  teaTable.translate(px, py + 0.88, pz);
  pavPosts.push(teaTable);
  addCylPart(pavPosts, 0.14, 0.22, 0.72, 6, px, py + 0.48, pz);
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + 0.4;
    addBoxPart(pavPosts, 1.35, 0.42, 0.45, px + Math.cos(ba) * 1.95, py + 0.38, pz + Math.sin(ba) * 1.95, 0, ba + Math.PI * 0.5);
  }
  // Riverside timber jetty extending +6.5m SE & moored Mekong sampan (*xuồng ba lá*)
  addBoxPart(pavPosts, 1.9, 0.20, 6.8, px, py - 0.02, pz + 7.2);
  for (const jz of [pz + 5.2, pz + 8.0, pz + 10.2]) {
    for (const jx of [-0.75, 0.75]) {
      addCylPart(pavPosts, 0.09, 0.11, 2.8, 5, px + jx, py - 1.35, jz);
    }
  }
  const sampanHull = new THREE.BoxGeometry(1.35, 0.48, 5.2, 3, 1, 6);
  const sp = sampanHull.attributes.position;
  for (let vi = 0; vi < sp.count; vi++) {
    const tz = sp.getZ(vi) / 2.6;
    const pinch = Math.max(0.08, 1.0 - Math.pow(Math.abs(tz), 1.8));
    sp.setX(vi, sp.getX(vi) * pinch);
    sp.setY(vi, sp.getY(vi) + Math.pow(Math.abs(tz), 2.0) * 0.26);
  }
  sampanHull.computeVertexNormals();
  sampanHull.rotateY(0.35);
  sampanHull.translate(px + 2.4, VIETNAM_WATER_LEVEL + 0.18, pz + 9.4);
  pavPosts.push(sampanHull);

  for (let r = 0; r < 14; r++) {
    const radOuter = 4.6 - r * 0.28;
    const radInner = Math.max(0.15, radOuter - 0.32);
    const ringY = py + 2.9 + r * 0.18;
    const cone = new THREE.CylinderGeometry(radInner, radOuter, 0.22, 14, 1, true);
    cone.translate(px, ringY, pz);
    pavThatch.push(cone);
  }
  const thatchMat = ctx.materials.thatchFiber ?? ctx.materials.darkWood;
  pavGroup.add(new THREE.Mesh(mergeNormalized(pavPosts), ctx.materials.darkWood));
  pavGroup.add(new THREE.Mesh(mergeNormalized(pavThatch), thatchMat));
  pavGroup.add(new THREE.Mesh(mergeNormalized(pavLanterns), ctx.materials.lanternCore ?? ctx.materials.gold));
  ctx.scene.add(pavGroup);
}


export // ---------------------------------------------------------------------------
// Spec 07: Heroic Cliff Relief (-195, -210) & Memory Gallery (0, -92)
// ---------------------------------------------------------------------------

function buildHeroicReliefAndMemoryGallery(ctx: VietnamBuilderContext): THREE.MeshStandardMaterial {
  // 1. Đền Hùng Heroic Cliff Bas-Relief (`DenHungHeroicCliffRelief`)
  const rx = -195;
  const rz = -226;
  const ry = ctx.getHeight(rx, rz) - 1.5;
  const reliefGroup = new THREE.Group();
  reliefGroup.name = 'DenHungHeroicCliffRelief';

  const wallGeo = new THREE.PlaneGeometry(38, 16, 48, 22);
  const wPos = wallGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const ux = wPos.getX(i) / 38 + 0.5; // 0..1
    const uy = wPos.getY(i) / 16 + 0.5;
    const figWave = Math.max(0, Math.sin(ux * Math.PI * 7.0)) * (uy > 0.2 && uy < 0.78 ? 1.0 : 0.2);
    const strata = noise2D(ux * 10.0, uy * 6.0, 707);
    const dz = figWave * 0.75 + strata * 0.55;
    wPos.setZ(i, dz);
  }
  wallGeo.computeVertexNormals();
  wallGeo.translate(rx, ry + 8.0, rz);
  const reliefMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#a88a6a',
      normalMap: ctx.pbr.granite.normalMap,
      normalScale: new THREE.Vector2(2.2, 2.2),
      roughness: 0.76,
      metalness: 0.18
    }),
    'mossyAncientStone',
    { repeatX: 3, repeatY: 2, bumpScale: 0.32 }
  );
  ctx.extraMaterials.push(reliefMat);
  reliefGroup.add(new THREE.Mesh(wallGeo, reliefMat));

  // Suspended bronze conical nón lá 16-rib open lattice crest above relief
  const crestParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = new THREE.CylinderGeometry(0.03, 0.04, 2.9, 5);
    rib.rotateZ(0.88);
    rib.rotateY(a);
    rib.translate(rx + Math.cos(a) * 1.15, ry + 15.2, rz + 2.6 + Math.sin(a) * 1.15);
    crestParts.push(rib);
  }
  reliefGroup.add(new THREE.Mesh(mergeNormalized(crestParts), ctx.materials.gold));
  ctx.scene.add(reliefGroup);

  // 2. Historical Memory Gallery (`HoangThanhMemoryGallery`) relocated onto its own level West Exhibition Plaza (-84, -44)
  const galGroup = new THREE.Group();
  galGroup.name = 'HoangThanhMemoryGallery';
  const filmTex =
    ctx.cachedTextures?.filmstrip ??
    (() => {
      const t = createFilmstripArchivalTexture(ctx.renderer);
      ctx.extraTextures.push(t);
      return t;
    })();
  const filmMat = new THREE.MeshStandardMaterial({
    map: filmTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: filmTex,
    emissiveIntensity: 0.36,
    roughness: 0.42
  });
  filmMat.userData.noDedupe = true;
  ctx.extraMaterials.push(filmMat);

  const gx = -84.0;
  const gz = -44.0;
  ctx.exclusionCircles.push({ x: gx, z: gz, r: 13.5 });
  const galBaseY = Math.max(
    ctx.getHeight(gx, gz),
    ctx.getHeight(gx - 8.0, gz - 5.0),
    ctx.getHeight(gx + 8.0, gz + 5.0),
    ctx.getHeight(gx - 8.0, gz + 5.0),
    ctx.getHeight(gx + 8.0, gz - 5.0)
  );
  const galFloorTop = galBaseY + 0.20;

  // Grounded granite exhibition plaza plinth, perimeter curbs, stone stele pedestals & curved bronze/wood weather caps
  const galStoneParts: THREE.BufferGeometry[] = [];
  const galCapParts: THREE.BufferGeometry[] = [];
  addBoxPart(galStoneParts, 18.5, 0.72, 13.5, gx, galBaseY - 0.16, gz);
  addBoxPart(galStoneParts, 18.7, 0.24, 0.36, gx, galFloorTop + 0.10, gz - 6.6);
  addBoxPart(galStoneParts, 18.7, 0.24, 0.36, gx, galFloorTop + 0.10, gz + 6.6);
  addBoxPart(galStoneParts, 0.36, 0.24, 13.5, gx - 9.1, galFloorTop + 0.10, gz);
  addBoxPart(galStoneParts, 0.36, 0.24, 13.5, gx + 9.1, galFloorTop + 0.10, gz);
  for (const cxOff of [-8.8, 8.8]) {
    for (const czOff of [-6.3, 6.3]) {
      addCylPart(galStoneParts, 0.16, 0.20, 0.76, 6, gx + cxOff, galFloorTop + 0.38, gz + czOff);
    }
  }

  const steleFrame = new THREE.InstancedMesh(new THREE.BoxGeometry(1.56, 3.6, 0.22), ctx.materials.darkWood, 8);
  const stelePanel = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.38, 3.2), filmMat, 8);
  const arcR = 6.2;
  for (let i = 0; i < 8; i++) {
    const frac = i / 7;
    const ang = THREE.MathUtils.lerp(-Math.PI * 0.82, -Math.PI * 0.18, frac);
    const sx = gx + Math.cos(ang) * arcR;
    const sz = gz + 2.2 + Math.sin(ang) * arcR;
    const yaw = Math.atan2(gx - sx, gz + 2.5 - sz);
    // Stone base pedestal & slim protective top cap for each museum-scale stele
    addBoxPart(galStoneParts, 1.85, 0.44, 0.58, sx, galFloorTop + 0.22, sz, yaw);
    addBoxPart(galCapParts, 1.88, 0.16, 0.48, sx, galFloorTop + 0.44 + 3.68, sz, yaw);

    setInstanceMatrix(steleFrame, i, sx, galFloorTop + 0.44 + 1.8, sz, 0, yaw, 0, 1, 1, 1);
    setInstanceMatrix(
      stelePanel,
      i,
      sx + Math.sin(yaw) * 0.115,
      galFloorTop + 0.44 + 1.8,
      sz + Math.cos(yaw) * 0.115,
      0,
      yaw,
      0,
      1,
      1,
      1
    );
  }
  steleFrame.instanceMatrix.needsUpdate = true;
  stelePanel.instanceMatrix.needsUpdate = true;
  steleFrame.computeBoundingBox();
  stelePanel.computeBoundingBox();
  galGroup.add(
    new THREE.Mesh(mergeNormalized(galStoneParts), ctx.materials.granite),
    new THREE.Mesh(mergeNormalized(galCapParts), ctx.materials.terracottaRoof),
    steleFrame,
    stelePanel
  );
  ctx.scene.add(galGroup);

  return filmMat;
}


export // ---------------------------------------------------------------------------
// Spec 08: Festival Volumetric Beams & Tropical Monsoon Rain System
// ---------------------------------------------------------------------------

function buildAtmosphereEffects(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): {
  beamsMat: THREE.ShaderMaterial;
  beamsGroup: THREE.Group;
  rainMat: THREE.ShaderMaterial;
  rainGroup: THREE.Group;
} {
  const fxTime = { uTime: { value: 0 } };
  animList.push(fxTime);

  // 1. Crossed Cobalt & Crimson Volumetric Festival Beams (`VietnamFestivalLightBeams`, physically flaring upward from 0.42m pedestal lens - HV08-1)
  const beamsGroup = new THREE.Group();
  beamsGroup.name = 'VietnamFestivalLightBeams';
  const beamGeo = new THREE.CylinderGeometry(4.8, 0.42, 38.0, 24, 1, true);
  beamGeo.translate(0, 19.0, 0);
  const beamsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: fxTime.uTime,
      uIntensity: { value: 0.0 }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormV;
      varying vec3 vViewP;
      varying vec3 vInstCol;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
        vInstCol = instanceColor;
        #else
        vInstCol = vec3(0.12, 0.36, 1.0);
        #endif
        vec4 mvPos = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
        mvPos = instanceMatrix * mvPos;
        n = mat3(instanceMatrix) * n;
        #endif
        mvPos = modelViewMatrix * mvPos;
        vNormV = normalize(normalMatrix * n);
        vViewP = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormV;
      varying vec3 vViewP;
      varying vec3 vInstCol;
      void main() {
        if (uIntensity <= 0.01) discard;
        vec3 vDir = normalize(vViewP + vec3(0.0, 0.0, 0.0001));
        float edgeFade = pow(clamp(abs(dot(normalize(vNormV), vDir)), 0.0, 1.0), 2.2);
        float vertFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - smoothstep(0.08, 1.0, vUv.y), 1.35);
        float shimmer = 0.85 + 0.15 * sin(vUv.y * 16.0 - uTime * 0.9);
        float alpha = edgeFade * vertFade * shimmer * clamp(uIntensity, 0.0, 1.5) * 0.32;
        gl_FragColor = vec4(vInstCol * uIntensity * edgeFade * vertFade, alpha);
      }
    `
  });
  ctx.extraMaterials.push(beamsMat);
  const beamSlots: Array<[number, number, number]> = [
    [-16, -4, 0.38],
    [16, -4, -0.38],
    [-22, -68, 0.42],
    [22, -68, -0.42],
    [-10, -76, -0.32],
    [10, -76, 0.32],
    // Removed [165, 45] & [185, 45] sci-fi spotlights over Hội An Chùa Cầu (CC-30 & HA-29!)
    // Outer Grand Cultural Sanctuaries (Ref 12 global festival uplight shafts)
    [-660, 56, 0.36],
    [-660, 104, -0.36],
    [624, 140, 0.38],
    [656, 140, -0.38],
    [-34, -560, 0.40],
    [34, -560, -0.40],
    [802, -80, 0.36],
    [838, -80, -0.36],
    [-862, 120, 0.34],
    [-818, 120, -0.34],
    [-698, 420, 0.38],
    [-662, 420, -0.38],
    [-26, -308, 0.34],
    [26, -308, -0.34],
    [-660, -180, 0.35],
    [-620, -180, -0.35]
  ];
  const beamInst = new THREE.InstancedMesh(beamGeo, beamsMat, beamSlots.length);
  const pedGeo = new THREE.CylinderGeometry(0.48, 0.62, 0.45, 10);
  const pedInst = new THREE.InstancedMesh(pedGeo, ctx.materials.bronze, beamSlots.length);
  // FIX HV08-4: Glowing bright spotlight emitter lens cores seated atop all 24 festival stage beam projectors (24-segment cones + bright emitter orbs!)
  const lensGeo = new THREE.SphereGeometry(0.32, 6, 4);
  lensGeo.scale(1.0, 0.55, 1.0);
  const lensInst = new THREE.InstancedMesh(lensGeo, ctx.materials.lanternCore ?? ctx.materials.gold, beamSlots.length);
  const blueCol = new THREE.Color('#1e5bff');
  const redCol = new THREE.Color('#e02424');
  for (let i = 0; i < beamSlots.length; i++) {
    const [bx, bz, tiltZ] = beamSlots[i];
    const by = Math.max(ctx.getHeight(bx, bz), VIETNAM_WATER_LEVEL + 0.15);
    setInstanceMatrix(beamInst, i, bx, by + 0.45, bz, 0, (i % 4) * 0.25, tiltZ, 1, 1.18, 1);
    setInstanceMatrix(pedInst, i, bx, by + 0.22, bz, 0, 0, 0, 1, 1, 1);
    setInstanceMatrix(lensInst, i, bx, by + 0.46, bz, 0, 0, 0, 1, 1, 1);
    beamInst.setColorAt(i, i % 2 === 0 ? blueCol : redCol);
  }
  beamInst.instanceMatrix.needsUpdate = true;
  pedInst.instanceMatrix.needsUpdate = true;
  lensInst.instanceMatrix.needsUpdate = true;
  if (beamInst.instanceColor) beamInst.instanceColor.needsUpdate = true;
  beamsGroup.add(lensInst);

  // FIX HV08-2: Layered volumetric crimson-cobalt stage haze billboards + warm floor light-bounce discs at focal festival plazas (ref 12!)
  const stageHazeAlpha = createSoftRadialAlphaTexture(ctx, 64);
  const stageHazeMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    alphaMap: stageHazeAlpha,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(stageHazeMat);
  const hazeAnchors: Array<[number, number, string]> = [
    [0, -4, '#ff3a66'],
    [-8, -68, '#2868ff'],
    [8, -68, '#ff2848'],
    [175, 45, '#ff4872'],
    [-680, 420, '#ff3c4e'],
    [-660, 80, '#2a6eff'],
    [640, 140, '#ff4c82'],
    [0, -308, '#2466ff'],
    [-840, 120, '#ff3242'],
    [820, -80, '#2872ff'],
    [-640, -180, '#ff5238'],
    [0, -560, '#2e6dff']
  ];
  const hazeInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(18, 10), stageHazeMat, hazeAnchors.length);
  const bounceDiscGeo = new THREE.CircleGeometry(9.0, 20);
  bounceDiscGeo.rotateX(-Math.PI * 0.5);
  const bounceInst = new THREE.InstancedMesh(bounceDiscGeo, stageHazeMat, hazeAnchors.length);
  for (let i = 0; i < hazeAnchors.length; i++) {
    const [hx, hz, hHex] = hazeAnchors[i];
    const hy = Math.max(ctx.getHeight(hx, hz), VIETNAM_WATER_LEVEL + 0.12);
    setInstanceMatrix(hazeInst, i, hx, hy + 5.2, hz, 0, (i % 4) * 0.78, 0, 1, 1, 1);
    setInstanceMatrix(bounceInst, i, hx, hy + 0.08, hz, 0, 0, 0, 1, 1, 1);
    hazeInst.setColorAt(i, new THREE.Color(hHex));
    bounceInst.setColorAt(i, new THREE.Color('#ffe0ec'));
  }
  hazeInst.instanceMatrix.needsUpdate = true;
  bounceInst.instanceMatrix.needsUpdate = true;
  if (hazeInst.instanceColor) hazeInst.instanceColor.needsUpdate = true;
  if (bounceInst.instanceColor) bounceInst.instanceColor.needsUpdate = true;

  beamsGroup.add(beamInst, pedInst, hazeInst, bounceInst);
  ctx.scene.add(beamsGroup);

  // 2. Tropical Monsoon Slanted Rain System (`VietnamMonsoonRainSystem`, 3,500 camera-wrapped streaks)
  const rainGroup = new THREE.Group();
  rainGroup.name = 'VietnamMonsoonRainSystem';
  const rainQuad = new THREE.PlaneGeometry(0.030, 0.78);
  const rainMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: fxTime.uTime,
      uCamPos: { value: new THREE.Vector3(0, 2.2, 58) },
      uRainAlpha: { value: 0.0 }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCamPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 base = vec3(0.0);
        #ifdef USE_INSTANCING
        base = vec3(instanceMatrix[3].xyz);
        #endif
        vec3 wrapped = mod(base - uCamPos + vec3(32.0, 18.0, 32.0), vec3(64.0, 36.0, 64.0)) - vec3(32.0, 18.0, 32.0);
        float drop = mod(uTime * 11.5 + base.x * 0.7 + base.z * 0.5, 36.0);
        wrapped.y = mod(wrapped.y - drop + 18.0, 36.0) - 18.0;
        // 20.8-degree monsoon wind slant
        vec3 worldCenter = uCamPos + wrapped;
        vec3 offset = position;
        offset.x += offset.y * 0.38;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldCenter + offset, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRainAlpha;
      varying vec2 vUv;
      void main() {
        if (uRainAlpha <= 0.01) discard;
        vec2 p = vUv - vec2(0.5, clamp(vUv.y, 0.15, 0.85));
        float dist = length(p * vec2(2.0, 1.0));
        float soft = 1.0 - smoothstep(0.05, 0.5, dist);
        if (soft <= 0.01) discard;
        gl_FragColor = vec4(vec3(0.86, 0.93, 1.0), soft * uRainAlpha * 0.42);
      }
    `
  });
  ctx.extraMaterials.push(rainMat);
  const rainCount = 3500;
  const rainInst = new THREE.InstancedMesh(rainQuad, rainMat, rainCount);
  const rand = mulberry32(80808);
  for (let i = 0; i < rainCount; i++) {
    setInstanceMatrix(rainInst, i, rand() * 64, rand() * 36, rand() * 64, 0, rand() * 3.14, 0, 1, 1, 1);
  }
  rainInst.instanceMatrix.needsUpdate = true;
  rainGroup.add(rainInst);
  ctx.scene.add(rainGroup);

  return { beamsMat, beamsGroup, rainMat, rainGroup };
}


export // ---------------------------------------------------------------------------
// Spec 09: Điện Biên Mountain Bastion (-300, -255) & Bạch Đằng Estuary (-120, -400)
// ---------------------------------------------------------------------------

function buildDienBienAndBachDang(ctx: VietnamBuilderContext): THREE.MeshStandardMaterial {
  // 1. Điện Biên Highland Bastion (`DienBienMountainBastion`) at (-300, -255)
  const dbx = -300;
  const dbz = -255;
  ctx.exclusionCircles.push({ x: dbx, z: dbz, r: 28 });

  const dbGroup = new THREE.Group();
  dbGroup.name = 'DienBienMountainBastion';
  const cragParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const cragOffsets: Array<[number, number, number]> = [
    [-22, -22, 34],
    [0, -32, 42],
    [24, -20, 32],
    [-34, -8, 26],
    [32, -8, 28]
  ];
  for (let i = 0; i < cragOffsets.length; i++) {
    const [dx, dz, h] = cragOffsets[i];
    const gx = dbx + dx;
    const gz = dbz + dz;
    const rock = createSculptedRockGeometry(900 + i, 14, h * 0.65, 13, 2);
    rock.translate(gx, ctx.getHeight(gx, gz) + h * 0.25, gz);
    cragParts.push(rock);
  }
  // FIX DBP-03: Authentic Northwest red-basalt highland earth-rock (#6b533e) instead of sci-fi navy blue #253658!
  const cragMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#9c7d60',
      normalMap: ctx.pbr.granite.normalMap,
      roughness: 0.90
    }),
    'highlandGranite',
    { repeatX: 3, repeatY: 3, bumpScale: 0.36 }
  );
  ctx.extraMaterials.push(cragMat);
  dbGroup.add(new THREE.Mesh(mergeNormalized(cragParts), cragMat));

  // 2 Timber log-crib command bunkers + Round 2 Highland Observation Watchtower & Zig-Zag Trench Revetments
  for (const [bx, bz] of [[dbx - 7, dbz - 4], [dbx + 8, dbz - 6]]) {
    const by = ctx.getHeight(bx, bz);
    addBoxPart(timberParts, 5.2, 1.8, 3.8, bx, by + 0.9, bz);
    addBoxPart(timberParts, 5.8, 0.55, 4.4, bx, by + 2.05, bz);
  }
  // Observation Watchtower behind central command bunker at (dbx + 1, dbz - 11)
  const wtX = dbx + 1;
  const wtZ = dbz - 11;
  const wtY = ctx.getHeight(wtX, wtZ);
  for (const sx of [-1.55, 1.55]) {
    for (const sz of [-1.55, 1.55]) {
      addCylPart(timberParts, 0.13, 0.17, 7.6, 5, wtX + sx, wtY + 3.8, wtZ + sz);
    }
  }
  addBoxPart(timberParts, 3.8, 0.24, 3.8, wtX, wtY + 5.6, wtZ);
  addBoxPart(timberParts, 4.2, 0.95, 0.16, wtX, wtY + 6.18, wtZ + 1.85);
  addBoxPart(timberParts, 4.2, 0.95, 0.16, wtX, wtY + 6.18, wtZ - 1.85);
  addBoxPart(timberParts, 4.6, 0.22, 4.6, wtX, wtY + 7.75, wtZ);
  // Zig-zag timber-revetted communication trench walls & 2 dug-in field artillery emplacements
  const artilleryStoneParts: THREE.BufferGeometry[] = [];
  const artilleryBronzeParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const gx = dbx + side * 16.5;
    const gz = dbz + 2.5;
    const gy = ctx.getHeight(gx, gz);
    // Log-crib crescent revetment walls
    addBoxPart(timberParts, 5.6, 1.55, 0.65, gx, gy + 0.78, gz + 2.4);
    addBoxPart(timberParts, 0.65, 1.55, 4.2, gx - side * 2.5, gy + 0.78, gz + 0.4);
    addBoxPart(timberParts, 0.65, 1.55, 4.2, gx + side * 2.5, gy + 0.78, gz + 0.4);
    // Zig-zag connecting trench timber wall toward central bunkers
    addBoxPart(timberParts, 7.2, 1.15, 0.32, dbx + side * 10.8, ctx.getHeight(dbx + side * 10.8, dbz - 1.0) + 0.58, dbz - 1.0, 0, side * 0.42);
    // Field howitzer carriage, wheels, blast shield & elevated barrel
    addBoxPart(artilleryStoneParts, 4.8, 0.32, 4.4, gx, gy + 0.16, gz);
    addBoxPart(artilleryBronzeParts, 2.2, 1.45, 0.16, gx, gy + 1.15, gz + 0.9);
    addCylPart(artilleryBronzeParts, 0.12, 0.18, 4.4, 6, gx, gy + 1.85, gz + 1.9, 1.18, 0);
    for (const wx of [-1.05, 1.05]) {
      addCylPart(artilleryBronzeParts, 0.56, 0.56, 0.20, 8, gx + wx, gy + 0.72, gz + 0.7, 0, Math.PI * 0.5);
    }
  }
  // A1 Hill Victory Monument Obelisk (*Tượng Đài Chiến Thắng Điện Biên Phủ*) on central ridge at (dbx, dbz - 18)
  const monX = dbx;
  const monZ = dbz - 18;
  const monY = ctx.getHeight(monX, monZ);
  addBoxPart(artilleryStoneParts, 8.2, 2.4, 8.2, monX, monY + 0.8, monZ);
  addBoxPart(artilleryStoneParts, 5.6, 1.4, 5.6, monX, monY + 2.7, monZ);
  addBoxPart(artilleryStoneParts, 3.2, 1.2, 3.2, monX, monY + 4.0, monZ);
  addCylPart(artilleryBronzeParts, 1.05, 1.55, 8.4, 6, monX, monY + 8.8, monZ);
  addCylPart(artilleryBronzeParts, 0.10, 0.14, 6.2, 5, monX, monY + 15.8, monZ);
  dbGroup.add(
    new THREE.Mesh(mergeNormalized(timberParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(artilleryStoneParts), ctx.materials.granite),
    new THREE.Mesh(mergeNormalized(artilleryBronzeParts), ctx.materials.bronze)
  );

  // FIX DBP-04: Rounded pillow-shaped burlap sandbags along core Điện Biên crescent parapet (replacing sharp bricks!)
  const bagGeo = new THREE.SphereGeometry(0.28, 5, 3);
  bagGeo.scale(1.15, 0.42, 0.72);
  const bagMat = ctx.materials.ochreSand ?? ctx.materials.stone;
  const bagInst = new THREE.InstancedMesh(bagGeo, bagMat, 180);
  const rand = mulberry32(90909);
  for (let i = 0; i < 180; i++) {
    const layer = Math.floor(i / 45);
    const slot = i % 45;
    const ang = -0.95 + (slot / 44) * 1.9;
    const rad = 16.5;
    const sx = dbx + Math.sin(ang) * rad;
    const sz = dbz + Math.cos(ang) * rad;
    const sy = ctx.getHeight(sx, sz) + 0.12 + layer * 0.17;
    setInstanceMatrix(bagInst, i, sx, sy, sz, 0, -ang + (rand() - 0.5) * 0.1, 0, 1, 1, 1);
  }
  bagInst.instanceMatrix.needsUpdate = true;
  dbGroup.add(bagInst);

  // Crimson flare glow marker
  const flareMat = new THREE.MeshStandardMaterial({
    color: '#ff3b2f',
    emissive: new THREE.Color('#ff3b2f'),
    emissiveIntensity: 0.8
  });
  flareMat.userData.noDedupe = true;
  ctx.extraMaterials.push(flareMat);
  const flareOrb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), flareMat);
  flareOrb.position.set(dbx, ctx.getHeight(dbx, dbz) + 1.4, dbz + 6);
  dbGroup.add(flareOrb);
  // Removed DienBienMountainBastion from scene (keeping Bach Dang below intact).

  // 2. Bạch Đằng Naval Estuary & War Junks (`BachDangNavalFleet`) at (-120, -400)
  const bdx = -120;
  const bdz = -400;
  const bdGroup = new THREE.Group();
  bdGroup.name = 'BachDangNavalFleet';

  const redSailTex =
    ctx.cachedTextures?.redEmblemSail ??
    (() => {
      const t = createRedEmblemSailTexture(256, ctx.renderer);
      ctx.extraTextures.push(t);
      return t;
    })();
  const redSailMat = new THREE.MeshStandardMaterial({
    map: redSailTex,
    roughness: 0.80,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(redSailMat);

  const shipOffsets: Array<[number, number, number]> = [
    [0, 0, 1.25], // Hero Flagship War Junk
    [-26, -12, 0.92],
    [28, -14, 0.92],
    [-44, -28, 0.82],
    [46, -26, 0.82]
  ];

  for (let s = 0; s < shipOffsets.length; s++) {
    const [ox, oz, scale] = shipOffsets[s];
    const ship = new THREE.Group();
    const hullParts: THREE.BufferGeometry[] = [];
    // FIX BD-02: Sleek tapered pointed-bow & upswept-stern Đại Việt war junk hull (replacing rectangular brick box!)
    const hullLen = 20 * scale;
    const beam = 4.8 * scale;
    const wHull = new THREE.BoxGeometry(hullLen, 1.85 * scale, beam, 10, 2, 4);
    const wp = wHull.attributes.position;
    for (let vi = 0; vi < wp.count; vi++) {
      const vx = wp.getX(vi);
      const vy = wp.getY(vi);
      const vz = wp.getZ(vi);
      const u = vx / (hullLen * 0.5); // -1 stern .. +1 bow
      const widthPinch = u > 0 ? Math.pow(1.0 - u * 0.92, 0.72) : Math.pow(1.0 + u * 0.55, 0.80);
      const sheerLift = Math.pow(Math.abs(u), 2.1) * (u > 0 ? 1.45 : 1.15) * scale;
      const keelTaper = vy < 0 ? 0.62 : 1.0;
      wp.setXYZ(vi, vx, vy + sheerLift, vz * widthPinch * keelTaper);
    }
    wHull.computeVertexNormals();
    wHull.translate(0, 0.42 * scale, 0);
    hullParts.push(wHull);
    addBoxPart(hullParts, 5.2 * scale, 2.2 * scale, beam * 0.84, -hullLen * 0.28, 2.1 * scale, 0);
    // Round 2 Focal Upgrade: Tiered Stern Command Tower & War Drum Platform on Flagship + Flanking War Shields
    if (s === 0) {
      addBoxPart(hullParts, 3.8 * scale, 1.85 * scale, beam * 0.72, -hullLen * 0.30, 4.05 * scale, 0);
      const cmdRoof = createVietnameseCurvedRoofGeometry(4.8 * scale, beam * 0.92, 2.2 * scale, 0.6 * scale, 1.15 * scale, 0.26 * scale, 4, 3);
      cmdRoof.translate(-hullLen * 0.30, 5.0 * scale, 0);
      hullParts.push(cmdRoof);
      // Iconic Bạch Đằng War Drum (*Trống Trận*) mounted on foredeck
      addCylPart(hullParts, 0.62 * scale, 0.62 * scale, 1.15 * scale, 7, hullLen * 0.14, 2.25 * scale, 0, Math.PI * 0.5, 0);
    }
    for (const szSide of [-1, 1]) {
      for (let sh = -2; sh <= 2; sh++) {
        addBoxPart(hullParts, 0.72 * scale, 0.85 * scale, 0.12 * scale, sh * 2.2 * scale, 1.85 * scale, szSide * (beam * 0.44));
      }
    }
    // Curved dragon prow at bow (+X)
    const prowNeck = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hullLen * 0.44, 1.1 * scale, 0),
      new THREE.Vector3(hullLen * 0.54, 2.2 * scale, 0),
      new THREE.Vector3(hullLen * 0.59, 3.3 * scale, 0)
    ]);
    hullParts.push(new THREE.TubeGeometry(prowNeck, 8, 0.36 * scale, 7, false));
    addBoxPart(hullParts, 1.1 * scale, 0.72 * scale, 0.76 * scale, hullLen * 0.62, 3.45 * scale, 0);
    // 2–3 masts (Hero flagship gets 3 masts; escorts get 2 masts)
    const mastDefs: Array<[number, number, number]> =
      s === 0
        ? [
          [-hullLen * 0.22, 11.2 * scale, 0.72],
          [1.0 * scale, 14.8 * scale, 1.0],
          [hullLen * 0.28, 10.6 * scale, 0.68]
        ]
        : [
          [-hullLen * 0.16, 10.5 * scale, 0.72],
          [2.0 * scale, 13.8 * scale, 0.96]
        ];
    for (const [mx, mh, sScale] of mastDefs) {
      addCylPart(hullParts, 0.14 * scale, 0.21 * scale, mh, 8, mx, mh * 0.52, 0);
      // Horizontal bamboo sail battens (5 battens per sail)
      const sailW = 7.6 * scale * sScale;
      const sailH = mh * 0.74;
      for (let bt = 0; bt < 5; bt++) {
        const by = mh * 0.28 + (bt / 4) * sailH;
        addCylPart(hullParts, 0.045 * scale, 0.055 * scale, sailW * 1.06, 5, mx + 0.26 * scale, by, 0, Math.PI * 0.5, 0);
      }
      // FIX BD-02: Wind-billowed curved warship sail (replacing flat PlaneGeometry!)
      const bSailGeo = new THREE.PlaneGeometry(sailW, sailH, 6, 6);
      const bsp = bSailGeo.attributes.position;
      for (let vi = 0; vi < bsp.count; vi++) {
        const xu = bsp.getX(vi) / (sailW * 0.5);
        const yv = bsp.getY(vi) / (sailH * 0.5);
        const puff = Math.cos(xu * Math.PI * 0.5) * Math.cos(yv * Math.PI * 0.5) * 1.15 * scale;
        bsp.setZ(vi, puff);
      }
      bSailGeo.computeVertexNormals();
      const sail = new THREE.Mesh(bSailGeo, redSailMat);
      sail.position.set(mx + 0.32 * scale, mh * 0.28 + sailH * 0.5, 0);
      sail.rotation.y = Math.PI * 0.5;
      ship.add(sail);
    }
    ship.add(new THREE.Mesh(mergeNormalized(hullParts), ctx.materials.darkWood));

    // FIX BD-03: Iron fire-basket + multi-tongue flame plume at bow (replacing static red sphere!)
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.24 * scale, 0.36 * scale, 7), ctx.materials.bronze);
    basket.position.set(hullLen * 0.48, 1.48 * scale, 0);
    const flameTongues: THREE.BufferGeometry[] = [];
    for (let ft = 0; ft < 3; ft++) {
      const a = (ft / 3) * Math.PI * 2;
      const cone = new THREE.ConeGeometry(0.28 * scale, (0.95 + ft * 0.18) * scale, 5);
      cone.rotateZ((ft - 1) * 0.14);
      cone.translate(Math.cos(a) * 0.10 * scale, (0.45 + ft * 0.08) * scale, Math.sin(a) * 0.10 * scale);
      flameTongues.push(paintGeometryVertexColor(cone, ft === 0 ? '#fff0a0' : ft === 1 ? '#ff7b1a' : '#c92212'));
    }
    const flameMatShip = new THREE.MeshBasicMaterial({ vertexColors: true });
    ctx.extraMaterials.push(flameMatShip);
    const brazier = new THREE.Mesh(mergeNormalized(flameTongues), flameMatShip);
    brazier.position.set(hullLen * 0.48, 1.62 * scale, 0);
    ship.add(basket, brazier);

    ship.position.set(bdx + ox, VIETNAM_WATER_LEVEL, bdz + oz);
    ship.rotation.y = Math.PI * 0.5;
    bdGroup.add(ship);

    ctx.junkBoats.push({
      group: ship,
      centerX: bdx + ox,
      centerZ: bdz + oz,
      radiusX: 1.6,
      radiusZ: 1.4,
      speed: 0.22,
      phase: s * 1.3
    });
  }

  // FIX BD-01: 140 Authentic Hand-Hewn Bạch Đằng Ironwood Stakes (*cọc gỗ lim đẽo vát nhọn 0.95m*, matte mud-stained bark, staggered zigzag heights & angles - ref 15!)
  // Round 2 Focal Upgrade: Twin Bạch Đằng Estuary Timber Tide-Watchtowers (*Chòi Canh Thủy Triều*) flanking the ambush field
  const bdWatchWood: THREE.BufferGeometry[] = [];
  const bdWatchRoof: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const tx = bdx + side * 62.0;
    const tz = bdz + 18.0;
    for (const sx of [-1.8, 1.8]) {
      for (const sz of [-1.8, 1.8]) {
        addCylPart(bdWatchWood, 0.16, 0.22, 11.5, 5, tx + sx, VIETNAM_WATER_LEVEL + 4.2, tz + sz);
      }
    }
    addBoxPart(bdWatchWood, 4.6, 0.34, 4.6, tx, VIETNAM_WATER_LEVEL + 6.4, tz);
    addBoxPart(bdWatchWood, 4.8, 0.92, 0.18, tx, VIETNAM_WATER_LEVEL + 7.02, tz + 2.2);
    addBoxPart(bdWatchWood, 4.8, 0.92, 0.18, tx, VIETNAM_WATER_LEVEL + 7.02, tz - 2.2);
    const twRoof = createVietnameseCurvedRoofGeometry(5.8, 5.8, 1.4, 1.4, 1.85, 0.36, 4, 3);
    twRoof.translate(tx, VIETNAM_WATER_LEVEL + 9.95, tz);
    bdWatchRoof.push(twRoof);
  }
  bdGroup.add(
    new THREE.Mesh(mergeNormalized(bdWatchWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(bdWatchRoof), ctx.materials.terracottaRoof)
  );
  const logPart = new THREE.CylinderGeometry(0.145, 0.21, 3.6, 5, 1, true);
  const bevelTip = new THREE.ConeGeometry(0.145, 0.96, 5);
  // Asymmetrical hand-adzed spear bevel offset slightly off-center
  const tipPos = bevelTip.attributes.position;
  for (let ti = 0; ti < tipPos.count; ti++) {
    if (tipPos.getY(ti) > 0.3) {
      tipPos.setX(ti, tipPos.getX(ti) + 0.06);
    }
  }
  bevelTip.computeVertexNormals();
  bevelTip.translate(0, 2.28, 0);
  const stakeGeo = mergeNormalized([logPart, bevelTip]);
  const stakeMat = ctx.materials.bark;
  const stakeCount = 140;
  const stakeInst = new THREE.InstancedMesh(stakeGeo, stakeMat, stakeCount);

  const foamGeo = new THREE.RingGeometry(0.24, 0.56, 8);
  foamGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#dce6ee',
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  ctx.extraMaterials.push(foamMat);
  const foamInst = new THREE.InstancedMesh(foamGeo, foamMat, stakeCount);

  for (let i = 0; i < stakeCount; i++) {
    const cluster = i % 5;
    const t = i / stakeCount;
    const zigzagZ = Math.sin(t * Math.PI * 5.0) * 6.5;
    const sx = bdx - 52 + t * 104 + (rand() - 0.5) * 5.5;
    const sz = bdz + 18 + cluster * 4.8 + zigzagZ + (rand() - 0.5) * 3.8;
    const tilt = 0.30 + rand() * 0.28; // 18..34 degrees lean against incoming fleet!
    const yVar = -0.35 + rand() * 1.45; // varied tide protrusion heights (0.35m..1.85m above water)
    const scR = 0.84 + rand() * 0.34;
    setInstanceMatrix(stakeInst, i, sx, VIETNAM_WATER_LEVEL + yVar, sz, tilt, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.14, scR, 1.0, scR);
    setInstanceMatrix(foamInst, i, sx, VIETNAM_WATER_LEVEL + 0.05, sz, 0, 0, 0, scR, 1, scR);
  }
  stakeInst.instanceMatrix.needsUpdate = true;
  foamInst.instanceMatrix.needsUpdate = true;
  bdGroup.add(stakeInst, foamInst);

  ctx.scene.add(bdGroup);
  return flareMat;
}
