import * as THREE from 'three';
import {
  buildIndependencePalaceComplex,
  buildNotreDameSaigonComplex
} from '../saigonHeritageBuilder';
import {
  buildBenThanhMarketComplex,
  buildCaiRangFloatingMarketComplex
} from '../benThanhCaiRangBuilder';
import {
  VietnamBuilderContext,
  JunkBoatMotion,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBoatSaddleRoofGeometry,
  createChamTowerGeometry,
  createGothicSpireGeometry,
  createHueImperialHipRoofGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  mergeNormalized,
  mulberry32,
  noise2D
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createChamReliefTympanumParts,
  createHistoricalTankParts,
  createAngularTankParts,
  createUH1HelicopterParts,
  createMangroveTreeParts,
  createGuardianBeastParts,
  createSmoothTaperedTubeGeometry,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createBasReliefPanelParts,
  createBambooBriseSoleilParts,
  createLouverShutterParts,
  createCuaVongParts,
  createAncientStoneLanternParts,
  createLotusPetalRingParts,
  createBoatEyeParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  colorizeGeometry,
  createMergedMesh,
  transformGeometryXYZ
} from '../../../vietnam/geometry/PartsBuilder';
import {
  transformGeo,
  makeMergedMesh,
  addBox,
  addCyl,
  addColoredBox,
  addColoredCylinder,
  createHippedRoofGeometry,
  topWidthSafe,
  addClockDial,
  clampVal,
  addColoredSphere,
  addColoredCone,
  addHeritageStreetlampParts,
  createAnimatedFountainJetMaterial
} from './helpers';



export // ============================================================================
// 6. Chợ nổi Cái Răng — Cần Thơ (-72, 365)
//    28 animated Mekong merchant boats spanning 125m, hollow cargo holds,
//    6 produce cây bẹo varieties, long-tail motors, sculpted Hủ Tiếu sampans,
//    readable wharf archway + pitched roof, & 8 riverside wooden stilt shophouses
// ============================================================================
function createDuckweedTexture(renderer?: THREE.WebGLRenderer): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry32(77315);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = noise2D(x * 0.28, y * 0.28, 19.3) * 0.5 + 0.5;
      const speck = rand();
      const cluster = n * 0.65 + speck * 0.35;
      // Vibrant lime-emerald fine duckweed leaves with subtle organic depth (ref 34 & 100)
      const r = Math.round(THREE.MathUtils.lerp(116, 206, cluster));
      const g = Math.round(THREE.MathUtils.lerp(178, 242, cluster));
      const b = Math.round(THREE.MathUtils.lerp(56, 118, cluster));
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (renderer?.capabilities?.getMaxAnisotropy) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  tex.needsUpdate = true;
  return tex;
}


export function createXuongBaLaSampanGeometry(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const len = 5.4;
  const beam = 1.05;
  const hullH = 0.48;

  const hullGeo = new THREE.BoxGeometry(beam, hullH, len, 6, 3, 12);
  const pos = hullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const tz = Math.max(-1, Math.min(1, z / (len * 0.5)));
    const ty = Math.max(0, Math.min(1, (y + hullH * 0.5) / hullH));
    const planW = Math.pow(Math.max(0.06, 1.0 - Math.pow(Math.abs(tz), 1.9)), 0.6);
    const flare = 0.42 + 0.58 * Math.pow(ty, 0.55);
    const sheerLift = 0.28 * Math.pow(Math.abs(tz), 2.2);
    x *= planW * flare;
    y += sheerLift - 0.14;
    pos.setXYZ(i, x, y, z);
  }
  hullGeo.computeVertexNormals();
  parts.push(colorizeGeometry(hullGeo, '#5b3921'));

  // Gunwale trim & 3 wooden thwarts
  addColoredBox(parts, '#7b5231', beam * 0.72, 0.05, 0.24, 0, 0.14, -0.85);
  addColoredBox(parts, '#7b5231', beam * 0.84, 0.05, 0.24, 0, 0.14, 0.0);
  addColoredBox(parts, '#7b5231', beam * 0.72, 0.05, 0.24, 0, 0.14, 0.85);

  // FIX TS-05: Seated Mekong boatwoman wearing traditional áo bà ba & conical nón lá actively rowing each Trà Sư xuồng ba lá
  const áoColor = seed % 2 === 0 ? '#5c3468' : '#2a6b54';
  const rowerTorso = new THREE.CylinderGeometry(0.13, 0.18, 0.58, 7);
  rowerTorso.rotateX(0.16);
  rowerTorso.translate(0.0, 0.45, -0.78);
  parts.push(colorizeGeometry(rowerTorso, áoColor));
  // Draped áo bà ba arms reaching forward to grip the rowing oar
  addColoredCylinder(parts, áoColor, 0.042, 0.052, 0.42, 5, 0.16, 0.54, -0.66, 0.35, 0.92, -0.35);
  addColoredCylinder(parts, áoColor, 0.042, 0.052, 0.44, 5, -0.04, 0.52, -0.60, -0.25, 0.85, 0.42);
  const rowerHead = new THREE.SphereGeometry(0.115, 6, 5);
  rowerHead.translate(0.0, 0.82, -0.74);
  parts.push(colorizeGeometry(rowerHead, '#dfb48e'));
  const nonLa = new THREE.ConeGeometry(0.34, 0.19, 12);
  nonLa.rotateX(-0.10);
  nonLa.translate(0.0, 0.95, -0.76);
  parts.push(colorizeGeometry(nonLa, '#dec98a'));
  // Continuous connected wooden rowing oar from boatwoman's hands cleanly into the duckweed canal
  const oarDir = new THREE.Vector3(0.46, -0.62, 0.42).normalize();
  const oarMid = new THREE.Vector3(0.18, 0.52, -0.62).addScaledVector(oarDir, 0.65);
  const oarQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), oarDir);
  const oarShaft = new THREE.CylinderGeometry(0.020, 0.024, 1.95, 5);
  oarShaft.applyQuaternion(oarQuat);
  oarShaft.translate(oarMid.x, oarMid.y, oarMid.z);
  parts.push(colorizeGeometry(oarShaft, '#b9935a'));
  const bladePos = new THREE.Vector3(0.18, 0.52, -0.62).addScaledVector(oarDir, 1.56);
  const oarBlade = new THREE.BoxGeometry(0.15, 0.44, 0.026);
  oarBlade.applyQuaternion(oarQuat);
  oarBlade.translate(bladePos.x, bladePos.y, bladePos.z);
  parts.push(colorizeGeometry(oarBlade, '#9c733d'));

  // Woven basket of fresh pink lotus buds & emerald leaves at bow
  const basket = new THREE.CylinderGeometry(0.24, 0.18, 0.22, 8);
  basket.translate(-0.06, 0.24, 0.48);
  parts.push(colorizeGeometry(basket, '#c49b56'));
  addColoredCylinder(parts, '#2f6d26', 0.21, 0.19, 0.04, 7, -0.06, 0.35, 0.48);
  for (let lb = 0; lb < 3; lb++) {
    const la = (lb / 3) * Math.PI * 2 + seed * 0.9;
    addColoredCone(parts, lb === 0 ? '#f4e8e0' : '#df6e8c', 0.065, 0.14, 6, -0.06 + Math.cos(la) * 0.08, 0.42, 0.48 + Math.sin(la) * 0.08);
  }

  return mergeNormalized(parts);
}


export // ============================================================================
// 7. Rừng tràm Trà Sư — An Giang (-245, 395)
//    88m emerald/mossy duckweed mat (y = 0.028m), 55m bamboo footbridge, 220+ 13-17m tràm trees
// ============================================================================
function buildTraSuMelaleucaForest(ctx: VietnamBuilderContext): JunkBoatMotion[] {
  const cx = -245;
  const cz = 395;

  const group = new THREE.Group();
  group.name = 'TraSuMelaleucaForestComplex';

  const channelZ = (wx: number) => cz + 5.4 * Math.sin((wx - cx) * 0.055);
  const bridgeZ = (wx: number) => cz + 0.42 * (cx - wx) * 0.42 + 4.2 * Math.sin((wx - cx) * 0.085);

  // 1. Expanded 116m × 94m Granular Emerald-Olive Duckweed Carpet (`bèo tấm`) over Dark Reflective Wetland Water!
  const segX = 84;
  const segZ = 68;
  const spanX = 116.0;
  const spanZ = 94.0;
  const duckPositions: number[] = [];
  const duckColors: number[] = [];
  const duckNormals: number[] = [];
  const duckUvs: number[] = [];

  // Authentic deep Mekong duckweed palette (replaces neon-lime plastic sheet!)
  const c1 = new THREE.Color('#3c6d1e');
  const c2 = new THREE.Color('#64942e');
  const c3 = new THREE.Color('#234614');
  const cSedge = new THREE.Color('#787234');
  const tmpCol = new THREE.Color();

  for (let ix = 0; ix < segX; ix++) {
    for (let iz = 0; iz < segZ; iz++) {
      const u0 = ix / segX;
      const u1 = (ix + 1) / segX;
      const v0 = iz / segZ;
      const v1 = (iz + 1) / segZ;

      const x0 = cx - spanX * 0.5 + u0 * spanX;
      const x1 = cx - spanX * 0.5 + u1 * spanX;
      const z0 = cz - spanZ * 0.5 + v0 * spanZ;
      const z1 = cz - spanZ * 0.5 + v1 * spanZ;

      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      const ellipseR = Math.hypot((mx - cx) / 56.0, (mz - cz) / 45.5);
      if (ellipseR > 1.0) continue;

      const n = noise2D(mx * 0.22, mz * 0.22, 31.7) * 0.5 + 0.5;
      const n2 = noise2D(mx * 0.58, mz * 0.58, 11.2) * 0.5 + 0.5;
      const poolN = noise2D(mx * 0.13, mz * 0.13, 77.3) * 0.5 + 0.5;

      // Round 73: Keep duckweed mesh continuous (eliminate 90-degree grid stair-stepping!) and carve the organic boat wake smoothly per-pixel in duckweedMat shader!
      const distChan = Math.abs(mz - channelZ(mx));
      const chanMargin = 0.62 + 0.38 * n2;
      if (ellipseR > 0.96) continue;

      tmpCol.copy(c1).lerp(c2, clampVal(n * 0.72 + n2 * 0.36));
      if (distChan < chanMargin + 2.4) tmpCol.lerp(c3, 0.24);
      if (poolN > 0.74 && n2 > 0.58) tmpCol.lerp(cSedge, 0.24);

      // Round 73 Fix: Elevate dense emerald bèo cám mat slightly above coastal water & terrain edge so emerald duckweed blankets the flooded forest floor cleanly!
      const yMat = 0.355;
      const verts: Array<[number, number, number, number, number]> = [
        [x0, yMat, z0, u0 * 32.0, v0 * 26.0],
        [x0, yMat, z1, u0 * 32.0, v1 * 26.0],
        [x1, yMat, z0, u1 * 32.0, v0 * 26.0],
        [x1, yMat, z0, u1 * 32.0, v0 * 26.0],
        [x0, yMat, z1, u0 * 32.0, v1 * 26.0],
        [x1, yMat, z1, u1 * 32.0, v1 * 26.0]
      ];
      for (const [vx, vy, vz, vu, vv] of verts) {
        duckPositions.push(vx, vy, vz);
        duckNormals.push(0, 1, 0);
        duckUvs.push(vu, vv);
        duckColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }
  }

  const duckGeo = new THREE.BufferGeometry();
  duckGeo.setAttribute('position', new THREE.Float32BufferAttribute(duckPositions, 3));
  duckGeo.setAttribute('normal', new THREE.Float32BufferAttribute(duckNormals, 3));
  duckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(duckUvs, 2));
  duckGeo.setAttribute('color', new THREE.Float32BufferAttribute(duckColors, 3));

  const duckweedTex = createDuckweedTexture(ctx.renderer);
  ctx.extraTextures.push(duckweedTex);

  // Round 73 Fix: Deep tannin-emerald Trà Sư wetland water (subdued envMapIntensity so narrow boat wake reflects dark forest emerald instead of flat grey sky!)
  const wetlandWaterMat = new THREE.MeshStandardMaterial({
    color: '#071f11',
    roughness: 0.24,
    metalness: 0.06,
    envMapIntensity: 0.42
  });
  ctx.extraMaterials.push(wetlandWaterMat);
  const wetlandWaterGeo = new THREE.CircleGeometry(57.5, 40);
  wetlandWaterGeo.rotateX(-Math.PI * 0.5);
  wetlandWaterGeo.scale(1.02, 1.0, 0.82);
  wetlandWaterGeo.translate(cx, 0.325, cz);
  const wetlandWaterMesh = new THREE.Mesh(wetlandWaterGeo, wetlandWaterMat);
  wetlandWaterMesh.name = 'TraSuWetlandWater';
  wetlandWaterMesh.receiveShadow = true;
  group.add(wetlandWaterMesh);

  // Granular procedural bèo tấm shader with high-frequency micro-frond mottling & dappled forest shadows!
  const duckweedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: duckweedTex,
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  duckweedMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDuckWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDuckWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vDuckWPos;
         float tsHash(vec2 p) {
           return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
         }
         float tsNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(tsHash(i), tsHash(i + vec2(1.0, 0.0)), f.x),
             mix(tsHash(i + vec2(0.0, 1.0)), tsHash(i + vec2(1.0, 1.0)), f.x),
             f.y
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float g1 = tsNoise(vDuckWPos.xz * 1.4);
         float g2 = tsNoise(vDuckWPos.xz * 4.8 + vec2(7.3, 2.9));
         float g3 = tsNoise(vDuckWPos.xz * 14.5 + vec2(3.1, 11.4));
         float dapple = smoothstep(0.28, 0.76, tsNoise(vDuckWPos.xz * 0.28));
         float grain = g1 * 0.35 + g2 * 0.38 + g3 * 0.27;
         vec3 deepWet = vec3(0.048, 0.145, 0.022);
         vec3 lushBeo = vec3(0.185, 0.445, 0.062);
         vec3 dryLeaf = vec3(0.22, 0.19, 0.045);
         vec3 beoCol = mix(deepWet, lushBeo, smoothstep(0.20, 0.78, grain));
         beoCol = mix(beoCol, dryLeaf, smoothstep(0.76, 0.94, g2 * 0.6 + g3 * 0.4) * 0.38);
         vec3 duckRgb = mix(diffuseColor.rgb * 0.48, beoCol, 0.76) * (0.58 + 0.56 * dapple);
         // Sub-pixel organic boat parting wake & dark tannin-emerald wetland mirror pools (0 rectangular stair-step edges!)
         float chanCenterZ = 395.0 + 5.4 * sin((vDuckWPos.x + 245.0) * 0.055);
         float dChan = abs(vDuckWPos.z - chanCenterZ);
         float edgePerturb = (g1 - 0.5) * 1.15 + (g2 - 0.5) * 0.52 + (g3 - 0.5) * 0.22;
         float wakeDuckweed = smoothstep(0.72, 1.78, dChan + edgePerturb);
         float puddleNoise = tsNoise(vDuckWPos.xz * 0.14 + vec2(4.2, 9.1));
         float forestPool = smoothstep(0.18, 0.34, puddleNoise + (g2 - 0.5) * 0.18);
         float beoCoverage = wakeDuckweed * mix(0.22, 1.0, forestPool);
         vec3 darkWater = mix(vec3(0.012, 0.048, 0.026), vec3(0.032, 0.095, 0.058), g1 * 0.6 + dapple * 0.4);
         diffuseColor.rgb = mix(darkWater, duckRgb, beoCoverage);`
      );
  };
  ctx.extraMaterials.push(duckweedMat);

  const duckMesh = new THREE.Mesh(duckGeo, duckweedMat);
  duckMesh.name = 'TraSuDuckweedCarpet';
  duckMesh.receiveShadow = true;
  group.add(duckMesh);

  // 2. Two Traditional *Xuồng Ba Lá* Wooden Sampans in the Open Boat Canal
  const sampanMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: ctx.materials.darkWood.map ?? null,
    bumpMap: ctx.materials.darkWood.bumpMap ?? null,
    bumpScale: 0.06,
    roughness: 0.74,
    metalness: 0.05
  });
  ctx.extraMaterials.push(sampanMat);

  const traSuBoats: JunkBoatMotion[] = [];
  const sampanSpecs: Array<{ x: number; zOff: number; yaw: number; seed: number }> = [
    { x: cx + 10.5, zOff: -0.45, yaw: 1.52, seed: 1 },
    { x: cx - 7.5, zOff: 0.55, yaw: -1.48, seed: 2 },
    { x: cx + 35.8, zOff: -0.35, yaw: 1.48, seed: 3 },
    { x: cx + 25.5, zOff: 0.40, yaw: -1.56, seed: 4 },
    { x: cx - 26.5, zOff: -0.45, yaw: -1.55, seed: 5 }
  ];
  for (let i = 0; i < sampanSpecs.length; i++) {
    const sp = sampanSpecs[i];
    const bz = channelZ(sp.x) + sp.zOff;
    const boatGroup = new THREE.Group();
    boatGroup.name = `TraSuSampan_${i + 1}`;
    // Float hull cleanly atop the y=0.355 emerald duckweed canal surface so prow, gunwales & oar remain fully visible!
    boatGroup.position.set(sp.x, 0.50, bz);
    boatGroup.rotation.y = sp.yaw;

    const sampanMesh = new THREE.Mesh(createXuongBaLaSampanGeometry(sp.seed), sampanMat);
    // Offset child mesh above y=0.355 duckweed carpet so updateJunkBoats() (which animates boatGroup.position.y around VIETNAM_WATER_LEVEL=0) never submerges the hull!
    sampanMesh.position.y = 0.54;
    sampanMesh.castShadow = true;
    sampanMesh.receiveShadow = true;
    boatGroup.add(sampanMesh);

    group.add(boatGroup);
    traSuBoats.push({
      group: boatGroup,
      centerX: sp.x,
      centerZ: bz,
      radiusX: 0.45,
      radiusZ: 0.25,
      speed: 0.22 + i * 0.05,
      phase: i * 1.4
    });
  }

  // 3. Winding Elevated 86m Long Bamboo Footbridge (*Cầu Tre Vạn Bước*) with Woven X-Brace Railings, 2 Rest Pavilions & Entrance Gate
  const bridgeParts: THREE.BufferGeometry[] = [];
  const bridgeStartX = cx + 41.0;
  const bridgeEndX = cx - 41.0;
  const bridgeSteps = 92;

  for (let i = 0; i < bridgeSteps; i++) {
    const t0 = i / bridgeSteps;
    const t1 = (i + 1) / bridgeSteps;
    const x0 = THREE.MathUtils.lerp(bridgeStartX, bridgeEndX, t0);
    const x1 = THREE.MathUtils.lerp(bridgeStartX, bridgeEndX, t1);
    const z0 = bridgeZ(x0);
    const z1 = bridgeZ(x1);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const segLen = Math.hypot(x1 - x0, z1 - z0);

    const distChan = Math.abs(mz - channelZ(mx));
    const archLift = 0.85 * Math.exp(-Math.pow(distChan / 5.5, 2.0));
    const deckY = 1.05 + archLift;

    addColoredBox(bridgeParts, '#c4a462', 2.2, 0.14, segLen * 1.06, mx, deckY, mz, yaw);
    for (const side of [-1.02, 1.02]) {
      const rx = mx + Math.cos(yaw) * side;
      const rz = mz - Math.sin(yaw) * side;
      addColoredBox(bridgeParts, '#d1b574', 0.10, 0.10, segLen * 1.08, rx, deckY + 1.05, rz, yaw);
      // Woven X-brace bamboo railing struts
      addColoredCylinder(bridgeParts, '#b89852', 0.032, 0.032, Math.hypot(segLen, 1.0), 5, rx, deckY + 0.52, rz, yaw, 0.68, 0);
      addColoredCylinder(bridgeParts, '#b89852', 0.032, 0.032, Math.hypot(segLen, 1.0), 5, rx, deckY + 0.52, rz, yaw, -0.68, 0);
      if (i % 3 === 0) {
        addColoredCylinder(bridgeParts, '#6a4c2d', 0.08, 0.10, deckY + 1.65, 6, rx, (deckY - 1.25) * 0.5, rz);
        addColoredCylinder(bridgeParts, '#bfa05c', 0.05, 0.06, 1.1, 6, rx, deckY + 0.55, rz);
      }
    }
  }
  // [121][123][128][130] 2 Thatched Hexagonal Rest Pavilions (*Chòi nghỉ chân*) + Red Lanterns, Benches & East Entry Steps
  const pavThatchParts: THREE.BufferGeometry[] = [];
  for (const pavX of [cx - 18.0, cx + 18.0]) {
    const pavZ = bridgeZ(pavX);
    addColoredCylinder(bridgeParts, '#c4a462', 2.8, 2.8, 0.18, 6, pavX, 1.18, pavZ);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      addColoredCylinder(bridgeParts, '#8f6b3e', 0.09, 0.11, 4.4, 6, pavX + Math.cos(a) * 2.4, 0.95, pavZ + Math.sin(a) * 2.4);
    }
    const pavRoof = new THREE.ConeGeometry(3.45, 1.92, 6);
    pavRoof.translate(pavX, 4.08, pavZ);
    pavThatchParts.push(pavRoof);
    addColoredBox(bridgeParts, '#9e743f', 1.8, 0.42, 0.48, pavX, 1.46, pavZ - 1.4);
    addColoredSphere(pavThatchParts, '#d93228', 0.22, 6, 5, pavX, 3.15, pavZ);
  }
  // [131][132][133][134][135][138][139][140] Bến Xuồng Boat-Landing Pier, 2 Tắc Ráng Tour Boats, Bird-Watching Hide & Channel Markers
  const pierTsX = cx + 22.0;
  const pierTsZ = channelZ(pierTsX) - 3.6;
  addColoredBox(bridgeParts, '#8f6b3e', 7.5, 0.22, 3.2, pierTsX, 0.85, pierTsZ);
  for (const px of [-3.2, 0, 3.2]) {
    addColoredCylinder(bridgeParts, '#6a4c2d', 0.11, 0.13, 2.2, 6, pierTsX + px, 0.15, pierTsZ + 1.2);
  }
  // 2 Tắc Ráng tour boats moored at Bến Xuồng
  for (const bxOff of [-2.2, 2.2]) {
    addColoredBox(bridgeParts, '#5c3b22', 0.95, 0.36, 5.4, pierTsX + bxOff, 0.16, pierTsZ + 3.2, 0.15);
    addColoredCylinder(bridgeParts, '#9aa4ad', 0.025, 0.025, 1.9, 5, pierTsX + bxOff - 0.2, 0.38, pierTsZ + 5.8, 0.15, Math.PI * 0.42, 0);
  }
  // Wooden Bird-Watching Hide (Chòi ngắm chim) grounded on 4 wetland stilts
  const hideX = cx - 4.0;
  const hideZ = cz + 18.0;
  for (const hxOff of [-1.4, 1.4]) {
    for (const hzOff of [-1.2, 1.2]) {
      addColoredCylinder(bridgeParts, '#6a4c2d', 0.10, 0.12, 2.1, 6, hideX + hxOff, -0.25, hideZ + hzOff);
    }
  }
  addColoredBox(bridgeParts, '#7a5832', 3.2, 2.4, 2.8, hideX, 1.8, hideZ);
  const hideRoof = new THREE.ConeGeometry(2.6, 1.35, 4);
  hideRoof.rotateY(Math.PI * 0.25);
  hideRoof.translate(hideX, 3.65, hideZ);
  pavThatchParts.push(hideRoof);
  for (let m = 0; m < 8; m++) {
    const mx = cx - 32 + m * 9.0;
    addColoredCylinder(bridgeParts, '#b89852', 0.04, 0.05, 1.65, 5, mx, 0.45, channelZ(mx) + 2.6);
  }
  // Arched Bamboo Entrance Gate & Readable "RỪNG TRÀM TRÀ SƯ" Plaque at East Entry
  const gateX = bridgeStartX + 1.5;
  const gateZ = bridgeZ(bridgeStartX);
  for (const sz of [-1.45, 1.45]) {
    addColoredCylinder(bridgeParts, '#b89852', 0.12, 0.14, 4.4, 6, gateX, 2.2, gateZ + sz);
  }
  const gateRoof = new THREE.ConeGeometry(2.45, 1.15, 4);
  gateRoof.rotateY(Math.PI * 0.25);
  gateRoof.translate(gateX, 4.65, gateZ);
  pavThatchParts.push(gateRoof);
  const traSuSign = createSignagePlaqueMesh(
    { text: 'RỪNG TRÀM TRÀ SƯ', subText: 'CẦU TRE VẠN BƯỚC', width: 4.4, height: 0.9, style: 'market' },
    ctx
  );
  traSuSign.rotation.y = Math.PI * 0.5;
  traSuSign.position.set(gateX, 3.85, gateZ);
  group.add(traSuSign);

  // 3b. Iconic 23m-Tall Observation Tower (*Đài Quan Sát*) with X-Bracing Struts rising above Melaleuca canopy at (cx - 16, cz - 22)
  const obsX = cx - 16.0;
  const obsZ = cz - 22.0;
  const towerSteelParts: THREE.BufferGeometry[] = [];
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-2.4, 2.4]) {
      // Phase 1 Fix: Extended steel corner legs to h=21.6 (top 20.8m) so obsRoof at 20.6m seats flush with 0.0m air gap!
      addCyl(towerSteelParts, 0.14, 0.22, 21.6, 7, obsX + ox, 10.0, obsZ + oz);
    }
  }
  const braceDiag = Math.hypot(4.8, 4.0);
  const braceTilt = Math.atan2(4.8, 4.0);
  for (let tier = 0; tier < 5; tier++) {
    const ty = 3.2 + tier * 4.0;
    addBox(towerSteelParts, 5.1, 0.22, 5.1, obsX, ty, obsZ);
    // Crossed diagonal steel X-bracing struts on all 4 bay faces!
    const bayMidY = ty - 2.0;
    for (const side of [-2.4, 2.4]) {
      for (const diagSign of [-1, 1]) {
        addCyl(towerSteelParts, 0.055, 0.055, braceDiag, 5, obsX, bayMidY, obsZ + side, 0, 0, diagSign * braceTilt);
        addCyl(towerSteelParts, 0.055, 0.055, braceDiag, 5, obsX + side, bayMidY, obsZ, 0, diagSign * braceTilt, 0);
      }
    }
    if (tier === 4) {
      // [122][137] Top observation deck + safety rails + brass binoculars + ground rest benches at y = 19.2m
      for (const s of [-2.5, 2.5]) {
        addBox(towerSteelParts, 5.2, 0.12, 0.12, obsX, ty + 1.15, obsZ + s);
        addBox(towerSteelParts, 0.12, 0.12, 5.2, obsX + s, ty + 1.15, obsZ);
      }
      addCyl(towerSteelParts, 0.85, 0.95, 19.2, 8, obsX, 9.4, obsZ); // central spiral staircase core
      addCyl(towerSteelParts, 0.06, 0.08, 1.25, 6, obsX + 1.8, ty + 0.65, obsZ + 1.8);
      addBox(towerSteelParts, 0.22, 0.14, 0.36, obsX + 1.8, ty + 1.32, obsZ + 1.8);
      addBox(towerSteelParts, 2.0, 0.45, 0.55, obsX - 1.2, 0.45, obsZ + 2.8);
    }
  }
  // FIX TS-04: Eco-park green corrugated steel hipped roof (flat non-pagoda eaves, #2e573e)
  const obsRoof = createVietnameseCurvedRoofGeometry(6.8, 6.8, 0.6, 0.6, 2.2, 0.02);
  obsRoof.translate(obsX, 20.6, obsZ);
  const obsRoofMat = new THREE.MeshStandardMaterial({ color: '#2e573e', roughness: 0.46, metalness: 0.38 });
  const obsTowerMat = new THREE.MeshStandardMaterial({ color: '#465866', metalness: 0.65, roughness: 0.38 });
  ctx.extraMaterials.push(obsRoofMat, obsTowerMat);
  group.add(
    new THREE.Mesh(mergeNormalized(towerSteelParts), obsTowerMat),
    new THREE.Mesh(obsRoof, obsRoofMat)
  );

  // FIX TS-03: Apply woven bamboo PBR texture to Cầu Tre Vạn Bước & fibrous thatch to rest pavilions!
  const bridgeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: ctx.pbr.bambooWeave?.map,
    normalMap: ctx.pbr.bambooWeave?.normalMap,
    roughnessMap: ctx.pbr.bambooWeave?.roughnessMap,
    roughness: 0.80,
    metalness: 0.04
  });
  ctx.extraMaterials.push(bridgeMat);
  group.add(
    makeMergedMesh('TraSuBambooFootbridge', bridgeParts, bridgeMat),
    makeMergedMesh('TraSuPavilionThatchRoofs', pavThatchParts, ctx.materials.thatchFiber ?? bridgeMat)
  );

  // 4. Dense Instanced 13–17m Tall Organic Melaleuca (*cây tràm*) Trunks & Crowns (openEnded 4-sided cylinders for high density within triangle budget!)
  const trunkParts: THREE.BufferGeometry[] = [];
  const lowerStem = new THREE.CylinderGeometry(0.16, 0.24, 2.8, 4, 1, true);
  lowerStem.translate(0, 1.4, 0);
  const midStem = new THREE.CylinderGeometry(0.13, 0.16, 5.4, 4, 1, true);
  midStem.rotateZ(0.065);
  midStem.translate(-0.18, 5.4, 0.06);
  const upperStem = new THREE.CylinderGeometry(0.09, 0.13, 5.8, 4, 1, true);
  upperStem.rotateZ(-0.07);
  upperStem.rotateX(0.04);
  upperStem.translate(-0.16, 10.7, 0.12);
  const forkA = new THREE.CylinderGeometry(0.06, 0.11, 5.2, 3, 1, true);
  forkA.rotateZ(0.29);
  forkA.translate(-0.82, 10.6, 0.25);
  const forkB = new THREE.CylinderGeometry(0.055, 0.105, 4.9, 3, 1, true);
  forkB.rotateZ(-0.26);
  forkB.rotateX(0.20);
  forkB.translate(0.58, 10.9, -0.32);
  trunkParts.push(lowerStem, midStem, upperStem, forkA, forkB);

  const trunkGeo = mergeNormalized(trunkParts);
  // FIX TS-01: Authentic damp mossy brown-grey Melaleuca paperbark gradient (#1a2212 wet base -> #4b4a32 damp moss-bark -> #6c644f weathered upper, ZERO pale white sticks!)
  const tPos = trunkGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const mossBaseCol = new THREE.Color('#1a2212');
  const midBarkCol = new THREE.Color('#4b4a32');
  const paleBarkCol = new THREE.Color('#6c644f');
  const gradCol = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const py = tPos.getY(i);
    if (py < 2.2) {
      gradCol.copy(mossBaseCol).lerp(midBarkCol, clampVal(py / 2.2));
    } else if (py < 5.4) {
      gradCol.copy(midBarkCol).lerp(paleBarkCol, clampVal((py - 2.2) / 3.2));
    } else {
      gradCol.copy(paleBarkCol);
    }
    tColors[i * 3] = gradCol.r;
    tColors[i * 3 + 1] = gradCol.g;
    tColors[i * 3 + 2] = gradCol.b;
  }
  trunkGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));

  // Lush multi-tiered enveloping Melaleuca cathedral crown spanning lower overhanging boughs (y = 4.1m) to upper crown (y = 13.4m)!
  const canopyParts: THREE.BufferGeometry[] = [];
  const cardOffsets: Array<[number, number, number, number]> = [
    [0.0, 13.3, 0.0, 6.6],
    [-1.65, 11.5, 0.72, 5.6],
    [1.65, 11.2, -0.72, 5.6],
    [-1.55, 8.6, -0.92, 5.1],
    [1.55, 8.1, 0.88, 5.0],
    [-1.35, 6.1, 0.65, 4.6],
    [1.35, 5.7, -0.60, 4.5],
    [0.10, 4.1, -0.15, 4.2]
  ];
  for (let ci = 0; ci < cardOffsets.length; ci++) {
    const [ox, oy, oz, sz] = cardOffsets[ci];
    for (let k = 0; k < 2; k++) {
      const card = new THREE.PlaneGeometry(sz, sz * 0.88);
      card.rotateX((k === 0 ? 1 : -1) * 0.28);
      card.rotateY((k / 2) * Math.PI + 0.4 + ci * 0.55);
      card.translate(ox, oy, oz);
      canopyParts.push(card);
    }
  }
  const canopyGeo = mergeNormalized(canopyParts);

  const melaleucaBarkMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: ctx.pbr.bark.normalMap,
    roughness: 0.90
  });

  const windUniforms = {
    uTime: { value: 0.0 },
    uWindSpeed: { value: 2.0 }
  };
  ctx.foliageWindUniforms.push(windUniforms);

  const melaleucaLeafMat = new THREE.MeshStandardMaterial({
    color: '#3f8432',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.4,
    roughness: 0.74,
    side: THREE.DoubleSide
  });
  melaleucaLeafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindSpeed = windUniforms.uWindSpeed;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWindSpeed;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayH = clamp((position.y - 8.5) / 6.0, 0.0, 1.0);
         vec3 instOrigin = vec3(0.0);
         #ifdef USE_INSTANCING
         instOrigin = vec3(instanceMatrix[3].xyz);
         #endif
         float ph = dot(instOrigin.xz, vec2(0.14, 0.12)) - uTime * (uWindSpeed * 0.85);
         transformed.x += sin(ph) * 0.35 * swayH;
         transformed.z += cos(ph * 0.8) * 0.28 * swayH;`
      );
  };

  ctx.extraMaterials.push(melaleucaBarkMat, melaleucaLeafMat);

  // FIX TS-01: Dense immersive Trà Sư Melaleuca forest (580 closely spaced trees + understory horizon screening + intimate boat canal!)
  const maxTrees = 580;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, melaleucaBarkMat, maxTrees);
  trunkInst.name = 'TraSuMelaleucaTrunks';
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  trunkInst.frustumCulled = false;

  const canopyInst = new THREE.InstancedMesh(canopyGeo, melaleucaLeafMat, maxTrees);
  canopyInst.name = 'TraSuMelaleucaCanopies';
  canopyInst.castShadow = true;
  canopyInst.frustumCulled = false;

  const rand = mulberry32(92146);
  const dummy = new THREE.Matrix4();
  const col = new THREE.Color();
  let treeIdx = 0;
  // Record actual placed Melaleuca crown coordinates so ALL 20 egret nests anchor directly onto real tree crowns!
  const placedTreeCrowns: Array<{ wx: number; wz: number; crownY: number }> = [];

  for (let attempt = 0; attempt < 5400 && treeIdx < maxTrees - 40; attempt++) {
    const rx = (rand() * 2 - 1) * 56.0;
    const rz = (rand() * 2 - 1) * 45.5;
    if (Math.hypot(rx / 56.0, rz / 45.5) > 0.96) continue;

    const wx = cx + rx;
    const wz = cz + rz;

    // Keep narrow 3.6m intimate boat canal, bamboo footbridge, pavilions, Observation Tower, Bird Hide, Lotus Pond & Arrival Clearings unobstructed
    if (Math.abs(wz - channelZ(wx)) < 3.6) continue;
    if (Math.abs(wz - bridgeZ(wx)) < 3.4) continue;
    if (Math.hypot(wx - obsX, wz - obsZ) < 6.5) continue;
    if (Math.hypot(wx - hideX, wz - hideZ) < 5.5) continue;
    if (Math.hypot(wx - (cx - 10.0), wz - (channelZ(cx - 10.0) + 4.2)) < 5.5) continue;
    if (Math.hypot(wx - (cx + 16.0), wz - (channelZ(cx + 16.0) - 7.5)) < 6.8) continue;
    if (Math.hypot(wx - (cx + 30.0), wz - (cz + 18.0)) < 6.0) continue;
    if (Math.hypot(wx - (gateX + 8.0), wz - gateZ) < 12.0) continue;
    if (rx > 22.0 && Math.abs(wz - channelZ(wx)) < 5.4) continue;

    const wy = ctx.getHeight(wx, wz);
    const baseY = Math.min(-0.1, wy - 0.2);
    const sc = 0.90 + rand() * 0.32; // ~13-17m tall!
    const syScale = sc * (0.94 + rand() * 0.22);
    const leanX = (rand() - 0.5) * 0.18;
    const leanZ = (rand() - 0.5) * 0.18;

    dummy.compose(
      new THREE.Vector3(wx, baseY, wz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(leanX, rand() * Math.PI * 2, leanZ)),
      new THREE.Vector3(sc, syScale, sc)
    );
    trunkInst.setMatrixAt(treeIdx, dummy);
    canopyInst.setMatrixAt(treeIdx, dummy);

    placedTreeCrowns.push({
      wx: wx + Math.sin(leanZ) * 12.2 * syScale,
      wz: wz - Math.sin(leanX) * 12.2 * syScale,
      crownY: baseY + 12.6 * syScale
    });

    col.setHSL(0.28 + (rand() - 0.5) * 0.04, 0.52, 0.36 + rand() * 0.14);
    canopyInst.setColorAt(treeIdx, col);
    treeIdx++;
  }

  // Round 97: Dedicated low-canopy Melaleuca understory saplings screening bare bright eye-level horizon gaps on the South-West & North-West flanks
  for (let u = 0; u < 40 && treeIdx < maxTrees; u++) {
    const flankSign = u % 2 === 0 ? 1 : -1;
    const ux = cx - 44.0 + (u / 40) * 76.0 + (rand() - 0.5) * 3.0;
    const uz = channelZ(ux) + flankSign * (11.5 + rand() * 19.0);
    if (Math.abs(uz - bridgeZ(ux)) < 3.6) continue;
    if (Math.hypot((ux - cx) / 55.0, (uz - cz) / 44.5) > 0.95) continue;
    const sc = 0.62 + rand() * 0.24; // mid-height saplings bringing lush foliage down to eye-level y = 1.8..5.5m
    const syScale = 0.46 + rand() * 0.24;
    dummy.compose(
      new THREE.Vector3(ux, -0.35, uz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.15, rand() * Math.PI * 2, (rand() - 0.5) * 0.15)),
      new THREE.Vector3(sc, syScale, sc)
    );
    trunkInst.setMatrixAt(treeIdx, dummy);
    canopyInst.setMatrixAt(treeIdx, dummy);
    col.setHSL(0.27 + (rand() - 0.5) * 0.04, 0.55, 0.30 + rand() * 0.14);
    canopyInst.setColorAt(treeIdx, col);
    treeIdx++;
  }

  trunkInst.count = treeIdx;
  canopyInst.count = treeIdx;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;

  // [124][125][126][136] Lush Floating Water Hyacinth (*Lục Bình*), Gracefully Arching Wetland Sedges (*Cỏ Năn*), Mekong Lotus & Wading White Egrets
  const wildlifeParts: THREE.BufferGeometry[] = [];
  const randWild = mulberry32(99512);
  for (let i = 0; i < 48; i++) {
    const hx = cx + (randWild() - 0.5) * 94;
    const bankSign = randWild() > 0.5 ? 1 : -1;
    const hz = channelZ(hx) + bankSign * (2.3 + randWild() * 2.5);
    // Multi-layered delicate water-hyacinth rosette pads seated naturally into y=0.355 duckweed carpet (NO thick flat hexagonal slabs!)
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + i * 0.45;
      const pr = 0.16 + (p % 2) * 0.09;
      const dist = p === 0 ? 0.0 : 0.18 + (p % 3) * 0.08;
      const padCol = p % 2 === 0 ? '#2f6e22' : '#43842c';
      addColoredCylinder(
        wildlifeParts,
        padCol,
        pr * 0.88,
        pr,
        0.025,
        7,
        hx + Math.cos(pa) * dist,
        0.365 + (p % 2) * 0.012,
        hz + Math.sin(pa) * dist,
        pa,
        0.10,
        0
      );
    }
    // Delicate lavender-lilac *hoa lục bình* blossom spikes or pink Mekong lotus blooms
    if (i % 2 === 0) {
      for (let b = 0; b < 3; b++) {
        const ba = b * 2.1 + i * 0.7;
        addColoredCone(
          wildlifeParts,
          i % 4 === 0 ? '#e87fa0' : '#967ac6',
          0.048,
          0.14 + (b === 0 ? 0.05 : 0.0),
          5,
          hx + Math.cos(ba) * 0.07,
          0.46 + b * 0.02,
          hz + Math.sin(ba) * 0.07
        );
      }
    }
    // Graceful, slender outward-fanning Mekong sedge reed tufts (*cỏ năn / lau sậy*, 7 fine tapered blades per clump!)
    const reedCol = i % 3 === 0 ? '#6e782c' : '#3d6b22';
    for (let r = 0; r < 7; r++) {
      const ra = (r / 7) * Math.PI * 2 + i * 0.65 + (randWild() - 0.5) * 0.28;
      const rh = 0.52 + randWild() * 0.78;
      const archTilt = 0.24 + (r % 3) * 0.14;
      addColoredCylinder(
        wildlifeParts,
        r % 2 === 0 ? reedCol : '#557d2c',
        0.005,
        0.017,
        rh,
        4,
        hx + Math.cos(ra) * 0.22,
        0.35 + rh * 0.42,
        hz + Math.sin(ra) * 0.22,
        ra,
        archTilt,
        0
      );
    }
  }
  // 3 Iconic Wading White Egrets (*Cò Trắng*) along the mid-foreground emerald canal margins (signature Trà Sư Bird Sanctuary life!)
  const wadingEgrets: Array<[number, number, number]> = [
    [cx + 28.0, channelZ(cx + 28.0) + 3.2, -2.1],
    [cx + 16.5, channelZ(cx + 16.5) - 3.3, 0.75],
    [cx + 31.5, channelZ(cx + 31.5) - 4.1, 2.5]
  ];
  for (const [ex, ez, eYaw] of wadingEgrets) {
    // Slender wading legs grounded into wetland water
    addColoredCylinder(wildlifeParts, '#3a352b', 0.014, 0.016, 0.52, 4, ex - 0.05, 0.56, ez);
    addColoredCylinder(wildlifeParts, '#3a352b', 0.014, 0.016, 0.52, 4, ex + 0.05, 0.56, ez);
    // Sculpted white plumage body, slender neck, head & golden beak
    addColoredSphere(wildlifeParts, '#f8f8f2', 0.18, 7, 5, ex, 0.86, ez, 0.82, 0.70, 1.48);
    addColoredCylinder(wildlifeParts, '#f8f8f2', 0.036, 0.050, 0.38, 6, ex + Math.sin(eYaw) * 0.15, 1.08, ez + Math.cos(eYaw) * 0.15, eYaw, 0.24, 0);
    addColoredSphere(wildlifeParts, '#f8f8f2', 0.072, 6, 5, ex + Math.sin(eYaw) * 0.20, 1.28, ez + Math.cos(eYaw) * 0.20);
    addColoredCone(wildlifeParts, '#e09128', 0.035, 0.22, 5, ex + Math.sin(eYaw) * 0.34, 1.26, ez + Math.cos(eYaw) * 0.34, eYaw, Math.PI * 0.52, 0);
  }
  for (let fe = 0; fe < 6; fe++) {
    const fx = cx - 22 + fe * 9.0;
    const fz = cz - 8 + (fe % 2) * 14.0;
    const fy = 16.5 + (fe % 3) * 1.6;
    addColoredSphere(wildlifeParts, '#f8f8f4', 0.20, 6, 4, fx, fy, fz, 0.8, 0.6, 1.6);
    addColoredBox(wildlifeParts, '#f8f8f4', 1.45, 0.05, 0.32, fx, fy + 0.06, fz, 0.2);
  }
  const nestCount = Math.min(20, placedTreeCrowns.length);
  const nestStride = Math.max(1, Math.floor(placedTreeCrowns.length / Math.max(1, nestCount)));
  for (let e = 0; e < nestCount; e++) {
    const crown = placedTreeCrowns[(e * nestStride + 3) % placedTreeCrowns.length];
    const ex = crown.wx;
    const ez = crown.wz;
    const ey = crown.crownY;
    const eYaw = randWild() * Math.PI * 2;
    // Woven twig nest nestled directly inside real Melaleuca crown fork
    addColoredCylinder(wildlifeParts, '#6b4c28', 0.52, 0.34, 0.24, 8, ex, ey - 0.12, ez);
    // Perched white egret: sculpted oval body, slender S-neck, head & golden beak
    addColoredSphere(wildlifeParts, '#f8f8f4', 0.22, 7, 5, ex, ey + 0.16, ez, 0.85, 0.72, 1.45);
    addColoredCylinder(wildlifeParts, '#f8f8f4', 0.045, 0.06, 0.38, 6, ex + Math.sin(eYaw) * 0.16, ey + 0.40, ez + Math.cos(eYaw) * 0.16);
    addColoredSphere(wildlifeParts, '#f8f8f4', 0.085, 6, 5, ex + Math.sin(eYaw) * 0.18, ey + 0.60, ez + Math.cos(eYaw) * 0.18);
    addColoredCone(wildlifeParts, '#e09128', 0.045, 0.24, 5, ex + Math.sin(eYaw) * 0.34, ey + 0.58, ez + Math.cos(eYaw) * 0.34, eYaw, Math.PI * 0.48, 0);
  }
  const wildlifeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: ctx.materials.stone.map ?? null,
    roughness: 0.86,
    metalness: 0.02
  });
  ctx.extraMaterials.push(wildlifeMat);
  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (321–340) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW2Bamboo: THREE.BufferGeometry[] = [];
  const tsW2Thatch: THREE.BufferGeometry[] = [];
  const tsW2Steel: THREE.BufferGeometry[] = [];
  const tsW2Wild: THREE.BufferGeometry[] = [];

  // [321] 3 Iconic Woven-Bamboo Tunnel Arches (Cổng Vòm Tre Vạn Bước) along 86m footbridge
  for (const ax of [cx - 28.0, cx, cx + 28.0]) {
    const az = bridgeZ(ax);
    const ay = 1.15 + 0.85 * Math.exp(-Math.pow(Math.abs(az - channelZ(ax)) / 5.5, 2.0));
    for (const side of [-1.15, 1.15]) {
      addColoredCylinder(tsW2Bamboo, '#c4a462', 0.08, 0.10, 2.9, 5, ax, ay + 1.45, az + side);
    }
    addColoredBox(tsW2Bamboo, '#d1b574', 0.22, 0.18, 2.6, ax, ay + 2.95, az);
    addColoredBox(tsW2Bamboo, '#b89852', 0.22, 0.14, 1.8, ax, ay + 3.22, az);
  }
  // [322][330] Floating Wooden Lotus-Viewing Dock (Bến Sen Trà Sư) with pilings extending up to handrail & Expanded Lotus Lagoon clusters
  const lotX = cx - 10.0;
  const lotZ = channelZ(lotX) + 4.2;
  addColoredBox(tsW2Bamboo, '#8f6b3e', 5.2, 0.20, 3.6, lotX, 0.72, lotZ);
  for (const ox of [-2.4, 2.4]) {
    addColoredCylinder(tsW2Bamboo, '#6a4c2d', 0.09, 0.11, 2.9, 5, lotX + ox, 0.25, lotZ + 1.6);
  }
  addColoredBox(tsW2Bamboo, '#c4a462', 5.2, 0.08, 0.08, lotX, 1.65, lotZ + 1.65);
  for (let l = 0; l < 6; l++) {
    const la = (l / 6) * Math.PI * 2;
    const lx = lotX + Math.cos(la) * 3.8;
    const lz = lotZ + 2.4 + Math.sin(la) * 2.2;
    addColoredCylinder(tsW2Wild, '#2d752a', 0.42, 0.42, 0.04, 6, lx, 0.06, lz);
    addColoredCone(tsW2Wild, l % 2 === 0 ? '#ee6e96' : '#f7f2ea', 0.16, 0.22, 5, lx, 0.18, lz);
  }
  // [323] Heart-shaped Bamboo Photo Frame on scenic bridge bend
  const pfX = cx + 8.0;
  const pfZ = bridgeZ(pfX) - 1.3;
  addColoredBox(tsW2Bamboo, '#d8b468', 2.2, 0.14, 0.14, pfX, 3.45, pfZ);
  addColoredBox(tsW2Bamboo, '#d8b468', 0.14, 2.2, 0.14, pfX - 1.05, 2.35, pfZ);
  addColoredBox(tsW2Bamboo, '#d8b468', 0.14, 2.2, 0.14, pfX + 1.05, 2.35, pfZ);
  // [324][325][335] Thatched Bến Xuồng Ticket & Waiting Pavilion, water-gauge marker & bamboo mooring cleats
  addColoredBox(tsW2Bamboo, '#9e743f', 2.2, 0.92, 1.1, pierTsX - 1.8, 1.38, pierTsZ - 0.6);
  const bqRoof = new THREE.ConeGeometry(3.4, 1.45, 4);
  bqRoof.rotateY(Math.PI * 0.25);
  bqRoof.translate(pierTsX, 3.45, pierTsZ - 0.4);
  tsW2Thatch.push(bqRoof);
  for (const ox of [-2.2, 2.2]) {
    addColoredCylinder(tsW2Bamboo, '#8f6b3e', 0.08, 0.10, 2.6, 5, pierTsX + ox, 2.1, pierTsZ - 0.4);
  }
  addColoredCylinder(tsW2Bamboo, '#6a5030', 0.06, 0.08, 1.35, 6, pierTsX + 4.1, 0.55, pierTsZ + 1.2); // weathered timber water-gauge piling
  addColoredCylinder(tsW2Bamboo, '#c8a662', 0.18, 0.20, 0.18, 6, pierTsX - 2.6, 1.02, pierTsZ + 1.3); // rope coil
  // [326] Floating wooden duckweed-skimming maintenance raft moored near canal bend
  addColoredBox(tsW2Bamboo, '#7a5630', 2.4, 0.18, 3.6, cx - 22.0, 0.12, channelZ(cx - 22.0) - 2.4, 0.35);
  // [327][328] Observation Tower ground-level eco-park info boards, covered rest kiosk & intermediate deck benches
  addBox(tsW2Steel, 2.2, 1.4, 0.14, obsX + 2.6, 1.4, obsZ + 2.8);
  addBox(tsW2Steel, 1.8, 0.42, 0.48, obsX, 11.4, obsZ + 2.1);
  addBox(tsW2Steel, 1.2, 0.35, 0.12, obsX - 1.8, 19.8, obsZ - 2.45);
  // [329][332][336] Traditional fish-trap (Lờ/Lợp) display, perched wetland storks & bird-species boards at bird hide
  addColoredCylinder(tsW2Bamboo, '#c4a462', 0.22, 0.28, 1.15, 6, hideX + 2.4, 0.45, hideZ - 1.2, 0.4, Math.PI * 0.5, 0);
  addColoredBox(tsW2Bamboo, '#d8c598', 1.4, 0.72, 0.08, hideX, 2.1, hideZ - 1.45);
  for (let st = 0; st < 3; st++) {
    addColoredCylinder(tsW2Wild, '#f4f4ee', 0.10, 0.14, 0.55, 5, hideX - 2.6 - st * 1.1, 0.48, hideZ + 1.2);
  }
  // [331] Hanging bamboo lanterns & Nón Lá garland on East Entrance Gate
  for (const lz of [-0.9, 0.0, 0.9]) {
    addColoredCone(tsW2Bamboo, '#dec98a', 0.26, 0.16, 6, gateX, 3.35, gateZ + lz);
  }
  // [333][334][338] Melaleuca honey tasting eco-stall, raised timber walkway spur & grounded 4-post bamboo arrival pergola
  addColoredBox(tsW2Bamboo, '#9c723e', 2.4, 0.88, 1.2, gateX + 4.8, 0.52, gateZ - 2.8);
  addColoredCylinder(tsW2Wild, '#e8a822', 0.12, 0.12, 0.26, 5, gateX + 4.4, 1.10, gateZ - 2.8);
  addColoredBox(tsW2Bamboo, '#8f6b3e', 1.8, 0.16, 14.0, obsX + 4.5, 0.85, obsZ + 10.5, 0.42);
  addColoredBox(tsW2Bamboo, '#c4a462', 3.4, 0.12, 3.4, gateX + 4.8, 2.65, gateZ);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.5, 1.5]) {
      addColoredCylinder(tsW2Bamboo, '#8f6b3e', 0.07, 0.09, 2.85, 5, gateX + 4.8 + ox, 1.22, gateZ + oz);
    }
  }
  // [337][339][340] Mossy fallen-log bridges, weathered dark-bamboo canal guide stakes (NO red brick pillars!) & rest stools
  addColoredCylinder(tsW2Bamboo, '#5c4228', 0.22, 0.26, 4.2, 5, cx + 12.0, 0.18, cz + 14.0, 0.6, Math.PI * 0.5, 0);
  for (const bxM of [cx + 34.0, cx + 42.0]) {
    addColoredCylinder(tsW2Bamboo, '#6a5030', 0.045, 0.06, 1.35, 5, bxM, 0.45, channelZ(bxM) + 2.8);
  }
  for (const pavX of [cx - 18.0, cx + 18.0]) {
    const pavZ = bridgeZ(pavX);
    addColoredCylinder(tsW2Bamboo, '#8a6838', 0.22, 0.18, 0.52, 6, pavX + 1.5, 1.52, pavZ + 1.2);
    addColoredBox(tsW2Bamboo, '#9e743f', 0.45, 0.42, 0.45, pavX - 1.2, 1.48, pavZ + 1.0);
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (695–720) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW3Bamboo: THREE.BufferGeometry[] = [];
  const tsW3Thatch: THREE.BufferGeometry[] = [];
  const tsW3Steel: THREE.BufferGeometry[] = [];
  const tsW3Wild: THREE.BufferGeometry[] = [];

  // [695][696][697] Observation Tower Timber Access Bridge on grounded stilts, 4 cardinal brass binoculars & apex finial
  const brStartX = cx - 12.0;
  const brStartZ = bridgeZ(brStartX);
  const brMidX = (obsX + brStartX) * 0.5;
  const brMidZ = (obsZ + brStartZ) * 0.5;
  const brLen = Math.hypot(obsX - brStartX, obsZ - brStartZ) + 0.6;
  const brYaw = Math.atan2(obsX - brStartX, obsZ - brStartZ);
  addColoredBox(tsW3Bamboo, '#9b7440', 1.65, 0.16, brLen, brMidX, 1.12, brMidZ, brYaw);
  for (let p = -2; p <= 2; p++) {
    const px = brMidX + Math.sin(brYaw) * p * (brLen * 0.2);
    const pz = brMidZ + Math.cos(brYaw) * p * (brLen * 0.2);
    addColoredCylinder(tsW3Bamboo, '#6e4e2a', 0.08, 0.10, 2.8, 5, px - Math.cos(brYaw) * 0.72, -0.2, pz + Math.sin(brYaw) * 0.72);
    addColoredCylinder(tsW3Bamboo, '#6e4e2a', 0.08, 0.10, 2.8, 5, px + Math.cos(brYaw) * 0.72, -0.2, pz - Math.sin(brYaw) * 0.72);
  }
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2;
    addBox(tsW3Steel, 0.22, 0.16, 0.42, obsX + Math.sin(ba) * 2.2, 20.4, obsZ + Math.cos(ba) * 2.2, ba);
  }
  addBox(tsW3Steel, 0.10, 1.85, 0.10, obsX, 23.65, obsZ); // flush lightning finial seated into obsRoof peak (22.8m)
  // [698][699] Expanded Water-Lily & Lotus Pond (Ao Súng & Sen) ringed by low-water timber boardwalk & purple/pink water-lilies
  const lpX = cx + 16.0;
  const lpZ = channelZ(lpX) - 7.5;
  for (let seg = 0; seg < 6; seg++) {
    const a = (seg / 6) * Math.PI * 2;
    const sxP = lpX + Math.cos(a) * 5.2;
    const szP = lpZ + Math.sin(a) * 4.2;
    addColoredBox(tsW3Bamboo, '#8e683a', 3.4, 0.16, 1.2, sxP, 0.65, szP, -a + Math.PI * 0.5);
    addColoredCylinder(tsW3Bamboo, '#6a4b2a', 0.08, 0.10, 2.2, 5, sxP, -0.4, szP);
    // Floating purple/pink water-lily pads & blossoms inside pond
    addColoredCylinder(tsW3Wild, '#2a7228', 0.46, 0.46, 0.04, 6, lpX + Math.cos(a) * 2.6, 0.05, lpZ + Math.sin(a) * 2.1);
    addColoredCone(tsW3Wild, seg % 2 === 0 ? '#d84e9a' : '#f4eef2', 0.16, 0.24, 5, lpX + Math.cos(a) * 2.6, 0.18, lpZ + Math.sin(a) * 2.1);
  }
  // [700][701] 12 Elevated Melaleuca Canopy Bird Nests (Tổ Cò Trắng) anchored directly onto placed Melaleuca tree crowns!
  for (let n = 0; n < 12; n++) {
    const cr = placedTreeCrowns[(n * 19 + 7) % Math.max(1, placedTreeCrowns.length)];
    if (!cr) continue;
    addColoredCylinder(tsW3Bamboo, '#6b4d2a', 0.45, 0.28, 0.22, 6, cr.wx, cr.crownY - 0.12, cr.wz); // woven twig nest bowl
    addColoredCylinder(tsW3Wild, '#f6f6f0', 0.09, 0.14, 0.48, 5, cr.wx, cr.crownY + 0.22, cr.wz); // perched white egret
  }
  // [702][703][704] Mid-span hexagonal resting deck on Cầu Tre (Phase 1 Fix: shifted to cx + 33.0 clear of Core Rest Pavilion #1!), 2 additional woven-rattan tunnel arches & eco-plaques
  const midX = cx + 33.0;
  const midZ = bridgeZ(midX);
  addColoredCylinder(tsW3Bamboo, '#96703d', 2.4, 2.4, 0.22, 6, midX, 1.35, midZ);
  for (let k = 0; k < 6; k++) {
    const ka = (k / 6) * Math.PI * 2;
    addColoredCylinder(tsW3Bamboo, '#75532c', 0.07, 0.09, 4.6, 5, midX + Math.cos(ka) * 2.1, 1.4, midZ + Math.sin(ka) * 2.1);
  }
  const midRoof = new THREE.ConeGeometry(2.8, 1.35, 6);
  midRoof.translate(midX, 4.35, midZ);
  tsW3Thatch.push(midRoof);
  for (const ax of [cx - 36.0, cx - 6.0]) {
    const az = bridgeZ(ax);
    addColoredCylinder(tsW3Bamboo, '#c8a662', 0.07, 0.09, 2.9, 5, ax, 2.5, az - 1.15);
    addColoredCylinder(tsW3Bamboo, '#c8a662', 0.07, 0.09, 2.9, 5, ax, 2.5, az + 1.15);
    addColoredBox(tsW3Bamboo, '#d4b46e', 0.20, 0.16, 2.5, ax, 3.95, az);
  }
  // [705] Pigeon House (Nhà Bồ Câu Trà Sư) tiered wooden dovecote pavilion on grounded stilts near East entrance
  const pgX = gateX + 8.5;
  const pgZ = gateZ + 4.5;
  addColoredCylinder(tsW3Bamboo, '#7a5830', 0.14, 0.18, 3.2, 6, pgX, 1.4, pgZ);
  addColoredBox(tsW3Wild, '#f4f0e4', 1.65, 1.35, 1.65, pgX, 3.55, pgZ);
  const pgRoof = new THREE.ConeGeometry(1.55, 0.95, 4);
  pgRoof.rotateY(Math.PI * 0.25);
  pgRoof.translate(pgX, 4.68, pgZ);
  tsW3Thatch.push(pgRoof);
  // [706–720] Tắc Ráng engine-boat shelter, oar rack, Lotus Tea floating kiosk, 2 hand-paddled sampans, honey beehives, sluice gate, duckweed boom, arrival totem, essential-oil stall & picnic gazebo
  // Tắc Ráng boat shelter at Bến Xuồng
  for (const ox of [-3.2, 3.2]) {
    addColoredCylinder(tsW3Bamboo, '#6e4e2a', 0.10, 0.12, 4.2, 5, pierTsX + ox, 1.1, pierTsZ + 3.4);
  }
  addColoredBox(tsW3Bamboo, '#8e683a', 6.8, 0.16, 3.2, pierTsX, 3.15, pierTsZ + 3.4);
  // Floating Lotus Tea kiosk beside Bến Sen
  addColoredBox(tsW3Bamboo, '#8a6438', 3.4, 0.26, 2.6, lotX + 4.8, 0.16, lotZ);
  addColoredBox(tsW3Bamboo, '#c4a462', 3.2, 0.14, 2.4, lotX + 4.8, 2.15, lotZ);
  for (const ox of [-1.4, 1.4]) {
    addColoredCylinder(tsW3Bamboo, '#70502c', 0.05, 0.06, 2.0, 5, lotX + 4.8 + ox, 1.15, lotZ);
  }
  // Melaleuca honey wooden beehive boxes & essential-oil distillation stall near East Gate
  for (let bh = 0; bh < 3; bh++) {
    addColoredBox(tsW3Bamboo, '#b88e48', 0.65, 0.55, 0.52, gateX + 6.5 + bh * 0.95, 0.68, gateZ - 4.2);
  }
  // Grounded rustic bamboo canal-bend guide pilings tucked neatly beside the North bridge bank (removes floating mid-canal plank & submerged umbrella cones!)
  const jz = channelZ(cx + 32.0) - 5.4;
  for (const jOff of [-0.9, 0.9]) {
    addColoredCylinder(tsW3Bamboo, '#5c4226', 0.055, 0.075, 1.55, 6, cx + 32.0, 0.30, jz + jOff);
  }
  // Eco-Park Picnic Gazebo on grounded stilts at arrival clearing
  const pzX = gateX + 9.2;
  const pzZ = gateZ - 6.8;
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW3Bamboo, '#7a5830', 0.08, 0.10, 2.8, 5, pzX + ox, 1.25, pzZ + oz);
    }
  }
  const gzRoof = new THREE.ConeGeometry(2.8, 1.25, 4);
  gzRoof.rotateY(Math.PI * 0.25);
  gzRoof.translate(pzX, 3.25, pzZ);
  tsW3Thatch.push(gzRoof);
  addColoredBox(tsW3Bamboo, '#96703d', 1.8, 0.72, 0.95, pzX, 0.36, pzZ);

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1095–1120) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW4Bamboo: THREE.BufferGeometry[] = [];
  const tsW4Thatch: THREE.BufferGeometry[] = [];
  const tsW4Steel: THREE.BufferGeometry[] = [];
  const tsW4Wild: THREE.BufferGeometry[] = [];

  // [1095] Trà Sư Eco-Tourism Reception Pier & Ticket House at far East arrival clearing (gateX + 14.5, gateZ + 1.5)
  const rcX = gateX + 14.5;
  const rcZ = gateZ + 1.5;
  addColoredBox(tsW4Bamboo, '#8f6b3e', 6.4, 0.22, 5.2, rcX, 0.85, rcZ);
  for (const ox of [-2.8, 2.8]) {
    for (const oz of [-2.2, 2.2]) {
      addColoredCylinder(tsW4Bamboo, '#6a4c2d', 0.09, 0.11, 4.4, 5, rcX + ox, 1.45, rcZ + oz);
    }
  }
  const rcR = createHippedRoofGeometry(7.2, 6.0, 2.2, 0.5, 1.45);
  rcR.translate(rcX, 3.60, rcZ);
  tsW4Thatch.push(rcR);
  addColoredBox(tsW4Bamboo, '#9e743f', 2.4, 0.92, 1.0, rcX, 1.42, rcZ);
  // [1096] Cầu Tre Western Terminus Viewing Gazebo (cx - 43, bridgeZ(cx - 43))
  const wtTsX = cx - 43.0;
  const wtTsZ = bridgeZ(wtTsX);
  addColoredCylinder(tsW4Bamboo, '#c4a462', 2.6, 2.6, 0.20, 6, wtTsX, 1.15, wtTsZ);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    addColoredCylinder(tsW4Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 5, wtTsX + Math.cos(a) * 2.2, 1.15, wtTsZ + Math.sin(a) * 2.2);
  }
  const wtTsR = new THREE.ConeGeometry(3.2, 1.55, 6);
  wtTsR.translate(wtTsX, 4.02, wtTsZ);
  tsW4Thatch.push(wtTsR);
  // [1097] Open-Sided Thatched Bamboo Wetland Eco-Observation Pavilion on stilts (replaces blank brown box with flat grey roof!)
  const rsX = cx + 30.0;
  const rsZ = cz + 18.0;
  addColoredBox(tsW4Bamboo, '#7a5832', 5.2, 0.22, 4.2, rsX, 0.52, rsZ);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.7, 1.7]) {
      addColoredCylinder(tsW4Bamboo, '#644626', 0.085, 0.105, 3.4, 5, rsX + ox, 1.35, rsZ + oz);
    }
  }
  // Open bamboo safety rails around stilted deck
  addColoredBox(tsW4Bamboo, '#b89852', 4.5, 0.08, 0.08, rsX, 1.32, rsZ - 1.7);
  addColoredBox(tsW4Bamboo, '#b89852', 4.5, 0.08, 0.08, rsX, 1.32, rsZ + 1.7);
  addColoredBox(tsW4Bamboo, '#b89852', 0.08, 0.08, 3.5, rsX - 2.2, 1.32, rsZ);
  addColoredBox(tsW4Bamboo, '#b89852', 0.08, 0.08, 3.5, rsX + 2.2, 1.32, rsZ);
  const rsRoof = createHippedRoofGeometry(5.8, 4.8, 1.6, 0.45, 1.35);
  rsRoof.translate(rsX, 3.05, rsZ);
  tsW4Thatch.push(rsRoof);
  const dsX = gateX + 13.5;
  const dsZ = gateZ - 8.5;
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addColoredCylinder(tsW4Bamboo, '#7a5830', 0.08, 0.10, 2.8, 5, dsX + ox, 1.25, dsZ + oz);
    }
  }
  const dsR = createHippedRoofGeometry(4.4, 3.6, 1.0, 0.4, 1.15);
  dsR.translate(dsX, 2.60, dsZ);
  tsW4Thatch.push(dsR);
  addColoredCylinder(tsW4Wild, '#b8682c', 0.48, 0.52, 1.1, 6, dsX, 0.55, dsZ); // copper essential-oil still
  // [1099–1120] Lotus-Seed Harvest Sampans, Heron Perches, Directional Totems, Vó Kéo Cá Lift-Net, Bicycle Rack & West Canal Marker Arch
  addColoredBox(tsW4Bamboo, '#7a5228', 1.1, 0.34, 4.0, lpX - 4.5, 0.16, lpZ - 4.5, 0.42);
  for (let hp = 0; hp < 6; hp++) {
    const hpx = cx - 26.0 + hp * 11.0;
    const hpz = cz + (hp % 2 === 0 ? 15.0 : -15.0);
    addColoredCylinder(tsW4Bamboo, '#6e4e2a', 0.05, 0.07, 2.4, 5, hpx, 0.85, hpz);
    addColoredCylinder(tsW4Wild, '#f8f8f4', 0.08, 0.12, 0.45, 5, hpx, 2.25, hpz);
  }
  // Traditional Mekong Vó Kéo Cá lift-net frame & West canal bamboo marker arch
  addColoredCylinder(tsW4Bamboo, '#b89852', 0.05, 0.06, 3.4, 5, cx - 28.0, 1.5, channelZ(cx - 28.0) + 4.2, 0, 0.35, 0);
  addColoredBox(tsW4Bamboo, '#c4a462', 2.6, 0.06, 2.6, cx - 28.0, 0.85, channelZ(cx - 28.0) + 2.8);
  const waX = cx - 42.0;
  const waZ = channelZ(waX);
  addColoredCylinder(tsW4Bamboo, '#b89852', 0.10, 0.12, 4.2, 5, waX, 1.8, waZ - 3.6);
  addColoredCylinder(tsW4Bamboo, '#b89852', 0.10, 0.12, 4.2, 5, waX, 1.8, waZ + 3.6);
  addColoredBox(tsW4Bamboo, '#d1b574', 0.24, 0.45, 7.6, waX, 3.95, waZ);

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1495–1520) — Low-Poly, castShadow=false
  // ==========================================================================
  const tsW5Bamboo: THREE.BufferGeometry[] = [];
  const tsW5Thatch: THREE.BufferGeometry[] = [];
  const tsW5Steel: THREE.BufferGeometry[] = [];
  const tsW5Wild: THREE.BufferGeometry[] = [];

  // [1495][1496] Secondary Curved Bamboo Wetland Footbridge Spur (cx - 10..+8, cz + 22) & Floating Chòi Sen Lotus-Tea Pavilion (cx - 12, cz + 22)
  addColoredBox(tsW5Bamboo, '#c4a462', 18.0, 0.18, 1.6, cx - 1.0, 1.15, cz + 22.0);
  for (let bp = -9; bp <= 9; bp += 6) {
    addColoredCylinder(tsW5Bamboo, '#8f6b3e', 0.08, 0.10, 2.8, 5, cx + bp, 0.0, cz + 22.0);
  }
  const csX = cx - 12.0;
  const csZ = cz + 22.0;
  addColoredCylinder(tsW5Bamboo, '#c4a462', 2.8, 2.8, 0.20, 6, csX, 1.15, csZ);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    addColoredCylinder(tsW5Bamboo, '#8f6b3e', 0.08, 0.10, 4.2, 5, csX + Math.cos(a) * 2.3, 1.15, csZ + Math.sin(a) * 2.3);
  }
  const csR = new THREE.ConeGeometry(3.4, 1.60, 6);
  csR.translate(csX, 4.02, csZ);
  tsW5Thatch.push(csR);
  addColoredBox(tsW5Bamboo, '#9e743f', 1.4, 0.65, 1.4, csX, 1.55, csZ); // lotus tea table
  // [1497][1498] Elevated Bird-Watching Hide #2 (cx - 34, cz - 14) + Access Walkway Spur
  const bh2X = cx - 34.0;
  const bh2Z = cz - 14.0;
  addColoredBox(tsW5Bamboo, '#8f6b3e', 4.6, 0.22, 3.8, bh2X, 2.6, bh2Z);
  addColoredBox(tsW5Bamboo, '#7a5832', 4.2, 1.5, 3.4, bh2X, 3.45, bh2Z);
  for (const ox of [-2.0, 2.0]) {
    for (const oz of [-1.6, 1.6]) {
      addColoredCylinder(tsW5Bamboo, '#6a4c2d', 0.10, 0.12, 6.4, 5, bh2X + ox, 1.9, bh2Z + oz);
    }
  }
  const bh2R = createHippedRoofGeometry(5.2, 4.4, 1.4, 0.4, 1.25);
  bh2R.translate(bh2X, 5.05, bh2Z);
  tsW5Thatch.push(bh2R);
  addColoredBox(tsW5Bamboo, '#b89852', 4.6, 0.16, 1.4, cx - 30.0, 1.85, cz - 12.0, 0, 0.25, 0);
  // [1499][1500][1501] Melaleuca Beekeeping Apiary Shed (gateX + 8.5, gateZ - 13.5) & Sampan Maintenance Slipway (pierTsX - 8.5, pierTsZ - 2)
  for (const [hx, hz] of [[gateX + 8.5, gateZ - 13.5], [pierTsX - 8.5, pierTsZ - 2.0], [gateX + 12.0, gateZ + 9.5]]) {
    for (const ox of [-1.8, 1.8]) {
      for (const oz of [-1.4, 1.4]) {
        addColoredCylinder(tsW5Bamboo, '#7a5830', 0.08, 0.10, 3.0, 5, hx + ox, 1.35, hz + oz);
      }
    }
    const hR = createHippedRoofGeometry(4.4, 3.6, 1.2, 0.4, 1.15);
    hR.translate(hx, 2.75, hz);
    tsW5Thatch.push(hR);
  }
  for (let hv = 0; hv < 4; hv++) {
    addColoredBox(tsW5Bamboo, '#d4b462', 0.58, 0.65, 0.58, gateX + 7.2 + hv * 0.85, 0.35, gateZ - 13.5); // beehive boxes
  }
  addColoredBox(tsW5Bamboo, '#7a5228', 1.1, 0.34, 4.0, pierTsX - 8.5, 0.58, pierTsZ - 2.0, 0.12); // overturned sampan
  // [1502–1520] Stork Nesting Platforms, Water-Lily Clusters, Reception Sampans, Mid-Span Rest Alcove & Solar Lantern Posts
  for (let sp = 0; sp < 6; sp++) {
    const spx = cx - 28.0 + sp * 12.0;
    const spz = cz + (sp % 2 === 0 ? 24.0 : -22.0);
    addColoredCylinder(tsW5Bamboo, '#6e4e2a', 0.06, 0.08, 3.4, 5, spx, 1.35, spz);
    addColoredCylinder(tsW5Bamboo, '#b89852', 0.65, 0.55, 0.14, 6, spx, 3.08, spz);
    addColoredCylinder(tsW5Wild, '#f8f8f4', 0.10, 0.14, 0.42, 5, spx, 3.35, spz);
  }
  for (let sb = 0; sb < 3; sb++) {
    addColoredBox(tsW5Bamboo, '#7a5228', 1.05, 0.32, 3.8, gateX + 12.5 + sb * 2.0, 0.16, gateZ + 5.8); // eco-tour sampans
  }
  for (let wl = 0; wl < 4; wl++) {
    addColoredCylinder(tsW5Wild, wl % 2 === 0 ? '#e8588c' : '#3a8c3c', 0.45, 0.45, 0.12, 6, csX - 3.2 + wl * 2.2, 0.10, csZ + 3.8);
  }
  addBox(tsW5Steel, 0.08, 2.8, 0.08, cx + 33.8, 2.6, cz + 18.0); // research solar weather mast

  group.add(
    new THREE.Mesh(mergeNormalized(wildlifeParts), wildlifeMat),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave2Bamboo', tsW2Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave2Thatch', tsW2Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave2Steel', tsW2Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave2Wildlife', tsW2Wild, wildlifeMat, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave3Bamboo', tsW3Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave3Thatch', tsW3Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave3Steel', tsW3Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave3Wildlife', tsW3Wild, wildlifeMat, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave4Bamboo', tsW4Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave4Thatch', tsW4Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave4Steel', tsW4Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave4Wildlife', tsW4Wild, wildlifeMat, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('TraSuWave5Bamboo', tsW5Bamboo, bridgeMat, false, true),
    makeMergedMesh('TraSuWave5Thatch', tsW5Thatch, ctx.materials.thatchFiber ?? bridgeMat, false, true),
    makeMergedMesh('TraSuWave5Steel', tsW5Steel, obsTowerMat, false, true),
    makeMergedMesh('TraSuWave5Wildlife', tsW5Wild, wildlifeMat, false, false)
  );

  group.add(trunkInst, canopyInst);
  tagMotifIds(group, ['HV-C04', 'HV-C06', 'HV-NEW-MN-11']);
  ctx.scene.add(group);
  return traSuBoats;
}
