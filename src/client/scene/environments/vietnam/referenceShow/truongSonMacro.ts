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



export function buildTruongSonMonsoonGorgeMacro(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): THREE.Group {
  const cx = 740;
  const cz = -560;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 165 });
  const group = new THREE.Group();
  group.name = 'TruongSonMonsoonJungleGorge';

  // 1. 14 Towering Wet Limestone Gorge Cliffs + FIX R37: 3-Tier Stepped Wet Limestone Cliff Backdrop directly behind all 4 Waterfalls (z = cz - 82) + Emerald Plunge Pool & Stream!
  const rockParts: THREE.BufferGeometry[] = [];
  const waterParts: THREE.BufferGeometry[] = [];
  const foamParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const side = i < 7 ? -1 : 1;
    const k = i % 7;
    const kx = cx + side * (74 + (k % 2) * 32);
    const kz = cz - 110 + k * 34;
    const h = 38 + (k % 3) * 18;
    const cliff = createSculptedRockGeometry(1300 + i, 22, h * 0.55, 22, 2);
    cliff.translate(kx, ctx.getHeight(kx, kz) + h * 0.25, kz);
    rockParts.push(cliff);
  }
  // 3-Tier Stepped Wet Limestone Headwall Cliff Backdrop spanning behind all waterfalls (x = cx - 48 .. cx + 48, z = cz - 82 .. cz - 98)
  const headwallBaseY = ctx.getHeight(cx, cz - 82);
  for (let tier = 0; tier < 3; tier++) {
    const tierZ = cz - 83.5 - tier * 6.5;
    const tierH = 12.0 + tier * 10.5;
    for (let seg = -3; seg <= 3; seg++) {
      const rx = cx + seg * 14.5;
      const ledge = createSculptedRockGeometry(1340 + tier * 10 + seg, 12.8, tierH * 0.62, 8.2, 1);
      ledge.translate(rx, headwallBaseY + tierH * 0.42, tierZ);
      rockParts.push(ledge);
    }
  }
  // Round 100: Organic mossy riverside boulders breaking up straight stream borders & grounding the canyon banks
  for (let rb = 0; rb < 16; rb++) {
    const side = rb % 2 === 0 ? -1 : 1;
    const rbz = cz - 56 + Math.floor(rb / 2) * 8.2 + (rb % 3) * 1.4;
    const rbx = cx + side * (7.8 + (rb % 3) * 1.5);
    const rby = Math.max(VIETNAM_WATER_LEVEL + 0.12, ctx.getHeight(rbx, rbz));
    const boulder = createSculptedRockGeometry(1490 + rb * 7, 2.2 + (rb % 3) * 0.9, 1.15 + (rb % 2) * 0.55, 2.4 + (rb % 3) * 0.7, 1);
    boulder.translate(rbx, rby + 0.25, rbz);
    rockParts.push(boulder);
  }
  const getTsMat = (params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    if (ctx.materialLib) return ctx.materialLib.getOrCreateStandard(params);
    const mat = new THREE.MeshStandardMaterial(params);
    ctx.extraMaterials.push(mat);
    return mat;
  };
  // Emerald Plunge Pool & Gorge Stream with animated whitewater rapids & dark mossy bank ripples (eliminates flat cyan strip!)
  const poolBaseY = Math.max(VIETNAM_WATER_LEVEL + 0.12, ctx.getHeight(cx, cz - 70) + 0.16);
  const wfUniforms = { uTime: { value: 0.0 } };
  registerAnimUniform(ctx, animList, wfUniforms);
  const plungePoolMat = new THREE.MeshStandardMaterial({
    color: '#17524c',
    emissive: new THREE.Color('#092826'),
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.22,
    transparent: true,
    opacity: 0.92
  });
  plungePoolMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wfUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTsWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTsWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec3 vTsWPos;
         float tsStreamHash(vec2 p) {
           p = fract(p * vec2(123.34, 456.21));
           p += dot(p, p + 45.32);
           return fract(p.x * p.y);
         }
         float tsStreamNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           f = f * f * (3.0 - 2.0 * f);
           float a = tsStreamHash(i);
           float b = tsStreamHash(i + vec2(1.0, 0.0));
           float c = tsStreamHash(i + vec2(0.0, 1.0));
           float d = tsStreamHash(i + vec2(1.0, 1.0));
           return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float bankDist = abs(vTsWPos.x - ${cx.toFixed(1)});
         float bankShade = smoothstep(4.6, 9.2, bankDist);
         vec2 flowUv = vec2(vTsWPos.x * 0.55, vTsWPos.z * 0.16 - uTime * 0.55);
         float fbm = tsStreamNoise(flowUv) * 0.55 + tsStreamNoise(flowUv * 2.4 + vec2(3.1, -uTime * 0.7)) * 0.30 + tsStreamNoise(flowUv * 5.2 + vec2(1.7, 4.3)) * 0.15;
         float rapids = smoothstep(0.62, 0.88, fbm) * (1.0 - bankShade * 0.70);
         vec3 deepJade = vec3(0.036, 0.148, 0.128);
         vec3 mossEdge = vec3(0.022, 0.082, 0.052);
         vec3 foamCol = vec3(0.48, 0.70, 0.72);
         diffuseColor.rgb = mix(deepJade, mossEdge, bankShade * 0.80);
         diffuseColor.rgb = mix(diffuseColor.rgb, foamCol, rapids * 0.36);`
      );
  };
  ctx.extraMaterials.push(plungePoolMat);
  const plungePool = new THREE.Mesh(
    new THREE.CircleGeometry(28.0, 20).scale(1.15, 0.72, 1.0).rotateX(-Math.PI * 0.5),
    plungePoolMat
  );
  plungePool.position.set(cx, poolBaseY, cz - 64);
  const gorgeStream = new THREE.Mesh(
    new THREE.PlaneGeometry(18.0, 96.0).rotateX(-Math.PI * 0.5),
    plungePoolMat
  );
  gorgeStream.position.set(cx, poolBaseY - 0.04, cz - 24);
  group.add(plungePool, gorgeStream);

  // Round 100: Organic asymmetric multi-tiered Trường Sơn waterfalls (varied widths/heights/depths replacing 4 uniform white prison-bar strips!)
  const cascadeSpecs: Array<[number, number, number, number, number]> = [
    [-22.5, 9.2, 19.5, -80.4, 11.8],
    [-8.5, 13.8, 24.5, -79.4, 13.8],
    [7.0, 11.4, 22.0, -80.2, 12.8],
    [21.0, 8.0, 18.5, -80.8, 11.4]
  ];
  for (let w = 0; w < cascadeSpecs.length; w++) {
    const [xOff, wfW, wfH, zOff, midY] = cascadeSpecs[w];
    const wx = cx + xOff;
    const wfPlane = new THREE.PlaneGeometry(wfW, wfH, 2, 8);
    wfPlane.rotateX(-0.22);
    wfPlane.translate(wx, midY, cz + zOff);
    waterParts.push(wfPlane);

    const wy = Math.max(poolBaseY, ctx.getHeight(wx, cz - 76.5));
    const splash = new THREE.CylinderGeometry(wfW * 0.45, wfW * 0.62, 0.55, 7);
    splash.translate(wx, wy + 0.35, cz - 76.5);
    foamParts.push(splash);
  }
  const wetKarstMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#5a6b70',
      normalMap: ctx.pbr.granite.normalMap,
      roughness: 0.72
    }),
    'highlandGranite',
    { repeatX: 3, repeatY: 3, bumpScale: 0.38 }
  );
  ctx.extraMaterials.push(wetKarstMat);
  const cascadeMat = new THREE.MeshStandardMaterial({
    color: '#dce6ee',
    emissive: new THREE.Color('#6a98b8'),
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.80,
    roughness: 0.14,
    side: THREE.DoubleSide
  });
  cascadeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wfUniforms.uTime;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec2 vWfUv;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float stream1 = sin(vWfUv.x * 24.0 + vWfUv.y * 10.0 + uTime * 7.5);
         float stream2 = cos(vWfUv.x * 38.0 - vWfUv.y * 16.0 - uTime * 9.5);
         float streak = clamp(0.45 + 0.35 * stream1 + 0.25 * stream2, 0.0, 1.0);
         totalEmissiveRadiance += vec3(0.45, 0.72, 0.88) * streak;`
      );
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vWfUv;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvWfUv = uv;`);
  };
  const foamMat = getTsMat({
    color: '#eaf4fa',
    emissive: new THREE.Color('#7eb8d6'),
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.72,
    roughness: 0.35
  });
  ctx.extraMaterials.push(cascadeMat);

  // FIX R37: Trường Sơn Bamboo & Cable Suspension Bridge anchored into BOTH gorge cliffs with Rock Abutments, Twin Timber-and-Steel Cable Pylons, Backstay Anchor Cables & Side Rope Netting!
  const bridgeWoodParts: THREE.BufferGeometry[] = [];
  const bridgeCableParts: THREE.BufferGeometry[] = [];
  const brZ = cz - 28;
  const brSpan = 116.0;
  const brSegs = 28;
  const brEndY = 14.5;
  for (let b = 0; b < brSegs; b++) {
    const t = (b + 0.5) / brSegs;
    const bx = cx - 58 + t * brSpan;
    const sag = -1.4 * Math.sin(t * Math.PI);
    const by = brEndY + sag;
    addBoxPart(bridgeWoodParts, 3.9, 0.16, 2.4, bx, by, brZ);
    // Vertical suspender hangers + diagonal X rope-netting cross-lacing along both bridge sides
    for (const sz of [-1.25, 1.25]) {
      if (b % 2 === 0) {
        addCylPart(bridgeCableParts, 0.035, 0.035, 1.65, 5, bx, by + 0.82, brZ + sz);
      }
      // Side safety rope netting diagonal cross-strands
      addCylPart(bridgeCableParts, 0.02, 0.02, 1.95, 4, bx, by + 0.72, brZ + sz, 0, 0.78);
      addCylPart(bridgeCableParts, 0.02, 0.02, 1.95, 4, bx, by + 0.72, brZ + sz, 0, -0.78);
    }
  }
  // Upper suspension cables + lower safety handrail cables spanning pylon-to-pylon
  for (const sz of [-1.25, 1.25]) {
    const mainCablePts: THREE.Vector3[] = [];
    const midRailPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const sx = cx - 58 + t * brSpan;
      // Main suspension cable dips smoothly from pylon crest (brEndY + 7.2) down to mid-span handrail (brEndY + 1.4)
      const mainY = brEndY + 1.6 + 5.6 * Math.pow(2.0 * t - 1.0, 2.0);
      mainCablePts.push(new THREE.Vector3(sx, mainY, brZ + sz));
      midRailPts.push(new THREE.Vector3(sx, brEndY + 1.35 - 1.4 * Math.sin(t * Math.PI), brZ + sz));
    }
    bridgeCableParts.push(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mainCablePts), 20, 0.085, 6, false),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midRailPts), 18, 0.045, 5, false)
    );
  }
  // Massive Grounded Wet-Limestone Rock Abutments, Stepped Approach Decks, Twin Timber-and-Steel Cable Pylons & Backstay Anchors at BOTH Cliffs!
  for (const endSide of [-1, 1]) {
    const pylonX = cx + endSide * 58.0;
    const cliffX = cx + endSide * 72.0;
    const groundAtEnd = ctx.getHeight(pylonX, brZ);
    // Solid wet-limestone rock cliff abutment bridging the 16m gap cleanly into the gorge cliffs!
    const rockAbut = createSculptedRockGeometry(1380 + endSide, 14.5, brEndY * 0.78, 10.5, 2);
    rockAbut.translate(cx + endSide * 66.5, brEndY * 0.48, brZ);
    rockParts.push(rockAbut);
    // Approach timber walkway deck anchoring bridge head solidly onto the rock abutment
    addBoxPart(bridgeWoodParts, 16.0, 0.34, 2.6, cx + endSide * 66.0, brEndY, brZ);
    // Heavy stone-and-timber abutment pier foundation down to ground
    const pierH = Math.max(6.0, brEndY - groundAtEnd + 1.2);
    addBoxPart(rockParts, 4.6, pierH, 4.2, pylonX, brEndY - pierH * 0.5, brZ);
    // Twin Timber-and-Steel Cable Pylons (7.5m tall above deck) + upper & lower cross-girders
    const pylonTopY = brEndY + 7.2;
    for (const sz of [-1.42, 1.42]) {
      addCylPart(bridgeWoodParts, 0.24, 0.30, 7.6, 8, pylonX, brEndY + 3.6, brZ + sz);
      // Steel cable saddle bracket on pylon top
      addBoxPart(bridgeCableParts, 0.55, 0.35, 0.55, pylonX, pylonTopY + 0.15, brZ + sz);
      // Tensioned backstay anchor cable plunging diagonally into rock anchor block on cliff
      const anchorX = cliffX + endSide * 3.5;
      const anchorY = brEndY + 0.35;
      bridgeCableParts.push(
        new THREE.TubeGeometry(
          new THREE.LineCurve3(
            new THREE.Vector3(pylonX, pylonTopY, brZ + sz),
            new THREE.Vector3(anchorX, anchorY, brZ + sz * 1.15)
          ),
          2,
          0.085,
          6,
          false
        )
      );
      addBoxPart(rockParts, 1.8, 1.4, 1.4, anchorX, anchorY, brZ + sz * 1.15);
    }
    // Pylon portal crossbeams
    addBoxPart(bridgeWoodParts, 0.32, 0.38, 3.4, pylonX, pylonTopY - 0.35, brZ);
    addBoxPart(bridgeCableParts, 0.24, 0.24, 3.2, pylonX, brEndY + 4.4, brZ);
  }
  const cableMat = getTsMat({
    color: '#475059',
    metalness: 0.72,
    roughness: 0.38
  });

  // 3. 96 Wet Jungle Palms (gracefully arching outward tropical fronds, strictly excluded from gorge stream, plunge pool & bridge corridor - HV09-3!)
  const palmParts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.11, 0.22, 6.2, 6)];
  palmParts[0].translate(0, 3.1, 0);
  for (let f = 0; f < 9; f++) {
    const frond = new THREE.PlaneGeometry(0.56, 3.2, 1, 6);
    const fPos = frond.attributes.position;
    for (let vi = 0; vi < fPos.count; vi++) {
      const t = (fPos.getY(vi) + 1.6) / 3.2; // 0..1 from stem to tip
      const archY = Math.sin(t * Math.PI * 0.72) * 0.95 - t * t * 1.15;
      const taper = Math.sin(Math.max(0.06, t) * Math.PI * 0.94);
      fPos.setX(vi, fPos.getX(vi) * (0.25 + 0.75 * taper));
      fPos.setY(vi, archY);
      fPos.setZ(vi, t * 3.05);
    }
    frond.computeVertexNormals();
    frond.rotateX((f % 2) * 0.14 - 0.08);
    frond.rotateY((f / 9) * Math.PI * 2);
    frond.translate(0, 6.1, 0);
    palmParts.push(frond);
  }
  const palmMat = getTsMat({
    color: '#215434',
    roughness: 0.62,
    side: THREE.DoubleSide
  });
  const gorgeMistAlpha = createSoftRadialAlphaTexture(ctx, 64);
  const mistMat = new THREE.MeshBasicMaterial({
    color: '#dce6ee',
    alphaMap: gorgeMistAlpha,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  // FIX HV09-4: Soft Fresnel-faded volumetric storm light shafts (no hard cylinder borders!)
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        float vFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float edge = pow(abs(dot(normalize(vNorm), normalize(vView))), 1.75);
        gl_FragColor = vec4(0.68, 0.80, 1.0, vFade * edge * 0.24);
      }
    `
  });
  ctx.extraMaterials.push(mistMat, shaftMat);

  // FIX HV09-4: Iconic Trường Sơn 105mm Artillery Hauling Vignette on wet right gorge incline (ref 13_stormy_rain_jungle.jpg)
  const artRockParts: THREE.BufferGeometry[] = [];
  const artBronzeParts: THREE.BufferGeometry[] = [];
  const artX = cx + 26;
  const artZ = cz + 6;
  const artBaseY = ctx.getHeight(artX, artZ);
  // Wet stepped stone incline slope
  for (let st = 0; st < 5; st++) {
    addBoxPart(artRockParts, 7.2, 0.8 + st * 0.65, 2.4, artX, artBaseY + (0.8 + st * 0.65) * 0.5 - 0.3, artZ - st * 1.9);
  }
  const gunY = artBaseY + 2.5;
  const gunZ = artZ - 3.6;
  // 105mm field howitzer carriage, twin spoked wheels, gun shield & inclined barrel
  addCylPart(artBronzeParts, 0.14, 0.20, 4.4, 8, artX, gunY + 1.15, gunZ - 0.8, 1.25, 0);
  addBoxPart(artBronzeParts, 2.2, 1.15, 0.16, artX, gunY + 0.95, gunZ - 0.2, 0, -0.25, 0);
  for (const side of [-1, 1]) {
    const wheel = new THREE.TorusGeometry(0.68, 0.11, 5, 8);
    wheel.rotateY(Math.PI * 0.5);
    wheel.translate(artX + side * 1.15, gunY + 0.68, gunZ);
    artBronzeParts.push(wheel);
    // Split trail legs
    addCylPart(artBronzeParts, 0.08, 0.10, 2.8, 6, artX + side * 0.52, gunY + 0.35, gunZ + 1.2, 1.32, side * 0.22);
    // Haul ropes & 2 straining soldiers leaning uphill on each side
    for (let s = 0; s < 2; s++) {
      const sx = artX + side * (1.55 + s * 0.45);
      const sz = gunZ - 2.1 - s * 1.75;
      const sy = gunY + 0.55 + s * 0.55;
      addCylPart(artBronzeParts, 0.16, 0.22, 1.05, 6, sx, sy + 0.72, sz, -0.35, 0);
      addCylPart(artBronzeParts, 0.09, 0.11, 0.75, 5, sx - 0.12, sy + 0.28, sz + 0.2, 0.22, 0);
      addCylPart(artBronzeParts, 0.09, 0.11, 0.75, 5, sx + 0.12, sy + 0.28, sz - 0.15, -0.25, 0);
      const sh = new THREE.SphereGeometry(0.18, 6, 5);
      sh.translate(sx, sy + 1.38, sz - 0.22);
      artBronzeParts.push(sh);
    }
  }
  const wetSlopeMat = getTsMat({
    color: '#3b433c',
    roughness: 0.48,
    metalness: 0.08
  });
  group.add(
    new THREE.Mesh(mergeNormalized(artRockParts), wetSlopeMat),
    new THREE.Mesh(mergeNormalized(artBronzeParts), ctx.materials.bronzePatina ?? ctx.materials.bronze)
  );

  const palmInst = new THREE.InstancedMesh(mergeNormalized(palmParts), palmMat, 96);
  const mistInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(46, 12), mistMat, 28);
  const shaftInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.8, 7.5, 65, 8, 1, true), shaftMat, 6);
  const rand = mulberry32(13013);
  for (let i = 0; i < 96; i++) {
    let px = cx + (rand() - 0.5) * 190;
    let pz = cz + (rand() - 0.5) * 185;
    // Strictly keep jungle palms out of gorge stream, plunge pool, suspension bridge, bunkers, medical tent, convoy shelter & Wave 25 memorial stele!
    for (let tries = 0; tries < 20; tries++) {
      const inStream = Math.abs(px - cx) < 13.5 && pz < cz + 26 && pz > cz - 76;
      const inPool = Math.hypot(px - cx, pz - (cz - 64)) < 31.5;
      const onBridge = Math.abs(pz - (cz - 10)) < 6.5 && Math.abs(px - cx) < 36;
      const nearBunker = Math.hypot(px - (cx - 12), pz - (cz + 38)) < 8.5 || Math.hypot(px - (cx - 20.5), pz - (cz + 33.5)) < 8.0;
      const nearMed = Math.hypot(px - (cx + 18), pz - (cz + 37.5)) < 9.5;
      const nearConvoy = Math.hypot(px - (cx - 26), pz - (cz + 18)) < 10.5 || Math.hypot(px - (cx + 16), pz - (cz - 36)) < 9.5;
      const nearW25Stele = Math.hypot(px - (cx - 32.0), pz - (cz + 22.0)) < 7.5;
      if (!inStream && !inPool && !onBridge && !nearBunker && !nearMed && !nearConvoy && !nearW25Stele) break;
      px = cx + (rand() < 0.5 ? -1 : 1) * (24 + rand() * 72);
      pz = cz + (rand() - 0.5) * 180;
    }
    const py = ctx.getHeight(px, pz);
    const sc = 0.85 + rand() * 0.65;
    setInstanceMatrix(palmInst, i, px, py, pz, (rand() - 0.5) * 0.14, rand() * 6.28, 0.16, sc, sc, sc);
  }
  for (let i = 0; i < 28; i++) {
    // Lift monsoon canyon mist into upper cliff walls & high canopy (y = 14..30m) instead of an opaque grey band blocking the waterfall & bridge!
    const mistSide = i % 2 === 0 ? -1 : 1;
    const mx = cx + mistSide * (18 + rand() * 54);
    setInstanceMatrix(mistInst, i, mx, 14 + rand() * 16, cz - 10 + (rand() - 0.5) * 140, 0, (rand() - 0.5) * 0.4, 0, 1, 1, 1);
  }
  for (let i = 0; i < 6; i++) {
    setInstanceMatrix(shaftInst, i, cx - 35 + i * 14, 34, cz - 42, 0.25, 0, -0.34, 1, 1, 1);
  }
  palmInst.instanceMatrix.needsUpdate = true;
  mistInst.instanceMatrix.needsUpdate = true;
  shaftInst.instanceMatrix.needsUpdate = true;

  // FIX HV09-2: Always-On Permanent Local Monsoon Rain Curtain (1,200 slanted 21° rain streaks) dedicated to TruongSonMonsoonJungleGorge (ref 13!)
  const localRainUni = { uTime: { value: 0.0 } };
  registerAnimUniform(ctx, animList, localRainUni);
  const localRainGeo = new THREE.PlaneGeometry(0.045, 2.15);
  const localRainMat = new THREE.ShaderMaterial({
    uniforms: { uTime: localRainUni.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 instPos = vec3(0.0);
        #ifdef USE_INSTANCING
        instPos = vec3(instanceMatrix[3].xyz);
        #endif
        float fall = mod(uTime * 16.5 + instPos.x * 0.43 + instPos.z * 0.37, 34.0);
        vec3 p = position;
        p.x += p.y * 0.38; // 21-degree monsoon wind slant
        vec3 worldP = instPos + p + vec3(0.0, 34.0 - fall, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        gl_FragColor = vec4(0.83, 0.93, 1.0, fade * 0.55);
      }
    `
  });
  ctx.extraMaterials.push(localRainMat);
  const localRainCount = 1200;
  const localRainInst = new THREE.InstancedMesh(localRainGeo, localRainMat, localRainCount);
  for (let i = 0; i < localRainCount; i++) {
    setInstanceMatrix(
      localRainInst,
      i,
      cx + (rand() - 0.5) * 160,
      poolBaseY,
      cz + (rand() - 0.5) * 160,
      0,
      rand() * Math.PI,
      0,
      1,
      1,
      1
    );
  }
  localRainInst.instanceMatrix.needsUpdate = true;

  // 4. MAJOR ĐƯỜNG TRƯỜNG SƠN (HỒ CHÍ MINH TRAIL) SCENIC OVERHAUL:
  //    (a) Winding red-basalt highland supply road (*Đường Trường Sơn*) with log retaining cribbing (*kè gỗ taluy*) & red-white mileposts (*cọc tiêu*)
  //    (b) 2 Camouflaged *Xe Tải Trường Sơn (Zil-157 / Giải Phóng)* covered in leafy jungle camouflage branches!
  //    (c) A-Frame Timber Bunker & Field Radio Comm Shelter (*Hầm Chữ A / Lán Trại Bộ Đội*) with oil-lamp glow & sandbags
  //    (d) Iconic Historical Signboard ("XẺ DỌC TRƯỜNG SƠN ĐI CỨU NƯỚC" + Cột Mốc Km0)
  //    (e) Giant Tropical Rainforest Ferns & Hanging Liana Vines draping across cliffs & road edges
  const trailColoredParts: THREE.BufferGeometry[] = [];
  const trailRoadPts: THREE.Vector3[] = [
    new THREE.Vector3(cx - 72, ctx.getHeight(cx - 72, cz + 68) + 0.25, cz + 68),
    new THREE.Vector3(cx - 46, ctx.getHeight(cx - 46, cz + 46) + 0.28, cz + 46),
    new THREE.Vector3(cx - 24, ctx.getHeight(cx - 24, cz + 26) + 0.30, cz + 26),
    new THREE.Vector3(cx + 6, ctx.getHeight(cx + 6, cz + 30) + 0.30, cz + 30),
    new THREE.Vector3(cx + 38, ctx.getHeight(cx + 38, cz + 20) + 0.32, cz + 20),
    new THREE.Vector3(cx + 66, ctx.getHeight(cx + 66, cz - 10) + 0.35, cz - 10)
  ];
  const trailCurve = new THREE.CatmullRomCurve3(trailRoadPts);
  const roadSamples = 36;
  const roadPoints = trailCurve.getSpacedPoints(roadSamples);
  for (let i = 0; i < roadSamples; i++) {
    const p0 = roadPoints[i];
    const p1 = roadPoints[i + 1];
    const mid = p0.clone().lerp(p1, 0.5);
    const segLen = p0.distanceTo(p1) + 0.65;
    const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    // Red-basalt highland dirt roadbed + dark muddy wheel ruts
    const slab = new THREE.BoxGeometry(6.8, 0.52, segLen);
    slab.rotateY(yaw);
    slab.translate(mid.x, mid.y - 0.12, mid.z);
    trailColoredParts.push(paintGeometryVertexColor(slab, i % 2 === 0 ? '#7e3c24' : '#73351f'));

    for (const rOff of [-1.45, 1.45]) {
      const rut = new THREE.BoxGeometry(0.95, 0.08, segLen);
      rut.translate(rOff, 0.16, 0);
      rut.rotateY(yaw);
      rut.translate(mid.x, mid.y, mid.z);
      trailColoredParts.push(paintGeometryVertexColor(rut, '#4d2515'));
    }

    // Wooden retaining cribbing logs (*kè gỗ taluy*) & white-red mileposts (*cọc tiêu Trường Sơn*) every 3 segments
    if (i % 3 === 0) {
      const perpX = Math.cos(yaw);
      const perpZ = -Math.sin(yaw);
      const postX = mid.x + perpX * 3.65;
      const postZ = mid.z + perpZ * 3.65;
      const postY = mid.y + 0.15;
      addCylPart(bridgeWoodParts, 0.11, 0.13, 1.85, 6, postX, postY - 0.35, postZ);
      trailColoredParts.push(
        paintGeometryVertexColor(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6).translate(postX, postY + 0.55, postZ), '#f0efe8'),
        paintGeometryVertexColor(new THREE.CylinderGeometry(0.082, 0.082, 0.28, 6).translate(postX, postY + 0.88, postZ), '#c92a22')
      );
      // Horizontal retaining log braced on slope side
      const log = new THREE.CylinderGeometry(0.14, 0.16, 4.2, 6);
      log.rotateX(Math.PI * 0.5);
      log.rotateY(yaw);
      log.translate(postX, postY - 0.25, postZ);
      bridgeWoodParts.push(log);
    }
  }

  // 2 Camouflaged *Xe Tải Trường Sơn (Zil-157 / Giải Phóng)* Military Supply Trucks climbing the red-basalt trail!
  const truckTs = [0.34, 0.68];
  for (let ti = 0; ti < truckTs.length; ti++) {
    const tp = trailCurve.getPoint(truckTs[ti]);
    const tt = trailCurve.getTangent(truckTs[ti]).normalize();
    const tyaw = Math.atan2(tt.x, tt.z);
    const tParts: THREE.BufferGeometry[] = [];
    const olive = '#3c4f2e';
    const canvas = '#4e5b3a';
    const tire = '#1d2022';
    // Chassis, rounded engine hood, 7-slat radiator grille, armored bumper, blackout lights, side mirrors & hooped cargo bed
    tParts.push(
      paintGeometryVertexColor(new THREE.BoxGeometry(2.35, 0.45, 6.6).translate(0, 0.78, 0), '#2b3622'),
      paintGeometryVertexColor(new THREE.BoxGeometry(2.42, 0.26, 0.28).translate(0, 0.84, 3.24), '#222628'),
      paintGeometryVertexColor(new THREE.BoxGeometry(1.75, 1.05, 1.85).translate(0, 1.48, 2.15), olive),
      paintGeometryVertexColor(new THREE.BoxGeometry(2.22, 1.55, 1.55).translate(0, 1.78, 0.65), olive),
      paintGeometryVertexColor(new THREE.BoxGeometry(1.88, 0.58, 0.12).translate(0, 2.02, 1.42), '#98b4c2'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.06, 0.62, 0.14).translate(0, 2.02, 1.43), olive),
      paintGeometryVertexColor(new THREE.BoxGeometry(2.38, 1.85, 3.65).translate(0, 2.02, -1.55), canvas),
      paintGeometryVertexColor(new THREE.CylinderGeometry(1.18, 1.18, 3.65, 7, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).rotateY(Math.PI * 0.5).translate(0, 2.88, -1.55), canvas)
    );
    // 7-slat radiator grille + hooded blackout headlights + cab door red star + side mirrors + wooden cargo slats
    for (let g = -3; g <= 3; g++) {
      tParts.push(paintGeometryVertexColor(new THREE.BoxGeometry(0.08, 0.74, 0.10).translate(g * 0.20, 1.48, 3.08), '#1c2219'));
    }
    for (const sx of [-1, 1]) {
      tParts.push(
        paintGeometryVertexColor(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 7).rotateX(Math.PI * 0.5).translate(sx * 0.88, 1.38, 3.06), '#2a3324'),
        paintGeometryVertexColor(new THREE.BoxGeometry(0.30, 0.14, 0.20).translate(sx * 0.88, 1.46, 3.12), olive),
        paintGeometryVertexColor(new THREE.BoxGeometry(0.42, 0.06, 0.06).translate(sx * 1.24, 1.98, 1.12), '#2b3236'),
        paintGeometryVertexColor(new THREE.BoxGeometry(0.10, 0.24, 0.16).translate(sx * 1.42, 2.02, 1.12), '#d0d6dc'),
        paintGeometryVertexColor(new THREE.BoxGeometry(0.32, 0.10, 0.75).translate(sx * 1.22, 0.82, 0.68), '#343a3e'),
        paintGeometryVertexColor(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 8).rotateZ(Math.PI * 0.5).translate(sx * 1.12, 1.46, 0.65), '#c92a22'),
        // Wooden slatted lower cargo-bed side planks + canvas tie-down rope ribs + side jerrycan fuel tank & tool box
        paintGeometryVertexColor(new THREE.BoxGeometry(0.08, 0.42, 3.55).translate(sx * 1.21, 1.32, -1.55), '#5b4228'),
        paintGeometryVertexColor(new THREE.BoxGeometry(0.45, 0.36, 0.72).translate(sx * 0.96, 0.74, -0.15), '#2e3b23')
      );
      for (const ribZ of [-0.25, -1.15, -2.05, -2.95]) {
        tParts.push(
          paintGeometryVertexColor(new THREE.BoxGeometry(0.05, 1.55, 0.06).translate(sx * 1.21, 2.02, ribZ), '#353e28')
        );
      }
    }
    // Vertical exhaust pipe stack behind cab + under-chassis spare tire + front winch drum + windshield wipers + rear tail lamps & supply crates
    tParts.push(
      paintGeometryVertexColor(new THREE.CylinderGeometry(0.055, 0.065, 2.15, 6).translate(-1.16, 2.15, -0.05), '#262b2e'),
      paintGeometryVertexColor(new THREE.CylinderGeometry(0.16, 0.16, 0.48, 7).rotateZ(Math.PI * 0.5).translate(0, 0.88, 3.38), '#2c3236'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.03, 0.34, 0.03).rotateZ(0.28).translate(-0.48, 2.02, 1.49), '#1b1f22'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.03, 0.34, 0.03).rotateZ(0.28).translate(0.48, 2.02, 1.49), '#1b1f22'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.18, 0.10, 0.06).translate(-0.98, 0.92, -3.35), '#d92820'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.18, 0.10, 0.06).translate(0.98, 0.92, -3.35), '#d92820'),
      paintGeometryVertexColor(new THREE.CylinderGeometry(0.50, 0.50, 0.30, 8).translate(0, 0.58, -3.15), tire),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.92, 0.68, 0.85).translate(-0.52, 1.45, -2.85), '#8c6b3f'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.88, 0.62, 0.82).translate(0.52, 1.42, -2.88), '#7a5c34')
    );
    // 6 Heavy off-road military tires (front axle + dual rear axles) with raised steel wheel hubcaps & lug rings
    for (const wz of [2.15, -1.05, -2.35]) {
      for (const wx of [-1.18, 1.18]) {
        tParts.push(
          paintGeometryVertexColor(new THREE.CylinderGeometry(0.54, 0.54, 0.34, 7).rotateZ(Math.PI * 0.5).translate(wx, 0.54, wz), tire),
          paintGeometryVertexColor(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 8).rotateZ(Math.PI * 0.5).translate(wx, 0.54, wz), '#48523c')
        );
      }
    }
    // Iconic leafy jungle camouflage branches (*ngụy trang lá rừng Trường Sơn*) tied across cab roof & cargo hoops!
    for (let cf = 0; cf < 6; cf++) {
      const camLeaf = createSculptedRockGeometry(1420 + ti * 20 + cf, 0.82, 0.44, 0.92, 1);
      camLeaf.translate((cf % 2 === 0 ? -0.68 : 0.68), 3.35 + (cf % 3) * 0.22, 1.1 - cf * 0.78);
      tParts.push(paintGeometryVertexColor(camLeaf, cf % 2 === 0 ? '#2b5e29' : '#3d7832'));
    }
    for (const p of tParts) {
      p.rotateY(tyaw);
      p.translate(tp.x, tp.y + 0.15, tp.z);
      trailColoredParts.push(p);
    }
  }

  // A-Frame Timber Bunker & Field Comm Post (*Hầm Chữ A / Lán Trại Trường Sơn*) beside trail at (cx - 12, cz + 38)
  const bnkX = cx - 12.0;
  const bnkZ = cz + 38.0;
  const bnkY = ctx.getHeight(bnkX, bnkZ);
  for (let r = -3; r <= 3; r++) {
    const rz = bnkZ + r * 1.1;
    addCylPart(bridgeWoodParts, 0.14, 0.16, 4.4, 6, bnkX - 1.35, bnkY + 1.65, rz, 0, -0.58);
    addCylPart(bridgeWoodParts, 0.14, 0.16, 4.4, 6, bnkX + 1.35, bnkY + 1.65, rz, 0, 0.58);
  }
  const bnkRoof = createGableRoofGeometry(5.6, 8.0, 2.8, 0.25, 'z');
  bnkRoof.translate(bnkX, bnkY + 0.85, bnkZ);
  trailColoredParts.push(paintGeometryVertexColor(bnkRoof, '#5d6b34'));
  // Stacked sandbag parapet + olive ammo crates + slender radio whip antenna
  for (let sb = 0; sb < 10; sb++) {
    const bag = new THREE.SphereGeometry(0.42, 6, 5);
    bag.scale(1.4, 0.55, 0.85);
    bag.translate(bnkX - 2.4 + (sb % 5) * 1.2, bnkY + 0.35 + Math.floor(sb / 5) * 0.42, bnkZ - 4.4);
    trailColoredParts.push(paintGeometryVertexColor(bag, '#9b8d68'));
  }
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.BoxGeometry(1.1, 0.65, 0.72).translate(bnkX + 2.8, bnkY + 0.35, bnkZ - 2.4), '#3d4c2c'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.025, 0.035, 6.2, 5).translate(bnkX + 2.4, bnkY + 3.2, bnkZ + 2.5), '#3c4248'),
    // Woven bamboo bunker blast-screen & suspended glowing hurricane oil lamp (*đèn bão Trường Sơn*)
    paintGeometryVertexColor(new THREE.BoxGeometry(1.85, 1.45, 0.12).translate(bnkX + 0.55, bnkY + 0.75, bnkZ - 3.95), '#9b7b46'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 7).translate(bnkX, bnkY + 1.82, bnkZ - 3.55), '#ffae38'),
    // Smokeless Bếp Hoàng Cầm field stove mound + copper kettle + radiating smoke-dissipation earth trenches + field radio transceiver + 3 steel fuel drums
    paintGeometryVertexColor(new THREE.BoxGeometry(1.35, 0.55, 1.65).translate(bnkX - 3.4, bnkY + 0.28, bnkZ - 1.2), '#695238'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 8).translate(bnkX - 3.4, bnkY + 0.68, bnkZ - 1.2), '#2e3236'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.95, 0.18, 0.26).rotateY(0.42).translate(bnkX - 4.4, bnkY + 0.10, bnkZ - 1.6), '#543f29'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.95, 0.18, 0.26).rotateY(-0.38).translate(bnkX - 4.3, bnkY + 0.10, bnkZ - 0.7), '#543f29'),
    paintGeometryVertexColor(new THREE.BoxGeometry(0.48, 0.34, 0.36).translate(bnkX + 2.8, bnkY + 0.84, bnkZ - 2.4), '#2d3824'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 6).rotateX(Math.PI * 0.5).translate(bnkX + 2.68, bnkY + 0.86, bnkZ - 2.2), '#cfd4da'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.36, 0.36, 0.92, 8).translate(bnkX + 3.2, bnkY + 0.46, bnkZ - 0.8), '#3b522c'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.36, 0.36, 0.92, 8).translate(bnkX + 3.95, bnkY + 0.46, bnkZ - 1.1), '#445a30'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.36, 0.36, 0.92, 8).translate(bnkX + 3.5, bnkY + 0.46, bnkZ - 1.85), '#2e4226'),
    // Iconic Trường Sơn Defused Bomb-Casing Air-Raid Warning Gong (*Kẻng Báo Động Vỏ Bom*) on Timber Tripod + Stacked Rice Sacks (*Bao Gạo Quân Lương*)
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.045, 0.055, 2.35, 5).rotateZ(0.24).translate(bnkX - 2.9, bnkY + 1.12, bnkZ - 3.2), '#5c4328'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.045, 0.055, 2.35, 5).rotateZ(-0.24).translate(bnkX - 2.0, bnkY + 1.12, bnkZ - 3.2), '#5c4328'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.14, 0.11, 0.95, 7).translate(bnkX - 2.45, bnkY + 1.35, bnkZ - 3.2), '#3b4238'),
    paintGeometryVertexColor(new THREE.SphereGeometry(0.38, 6, 4).scale(1.3, 0.55, 0.85).translate(bnkX + 1.2, bnkY + 0.35, bnkZ - 1.8), '#d6c8a4'),
    paintGeometryVertexColor(new THREE.SphereGeometry(0.38, 6, 4).scale(1.3, 0.55, 0.85).translate(bnkX + 1.2, bnkY + 0.72, bnkZ - 1.8), '#dfd2b0')
  );
  // 3 Marching Trường Sơn Liberation Soldiers (with pith helmets *mũ cối*, backpacks *ba lô con cóc* & walking sticks) crossing the bamboo suspension bridge!
  for (const sFrac of [0.35, 0.50, 0.65]) {
    const sx = cx - 58 + sFrac * brSpan;
    const sy = brEndY - 1.4 * Math.sin(sFrac * Math.PI) + 0.08;
    trailColoredParts.push(
      paintGeometryVertexColor(new THREE.CylinderGeometry(0.16, 0.20, 1.18, 6).translate(sx, sy + 0.62, brZ), '#3b522e'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.28, 0.44, 0.32).translate(sx - 0.18, sy + 0.82, brZ), '#4d5d36'),
      paintGeometryVertexColor(new THREE.SphereGeometry(0.13, 6, 4).translate(sx, sy + 1.32, brZ), '#d8b094'),
      paintGeometryVertexColor(new THREE.ConeGeometry(0.24, 0.15, 7).translate(sx, sy + 1.45, brZ), '#4e6338'),
      paintGeometryVertexColor(new THREE.CylinderGeometry(0.02, 0.02, 1.32, 4).rotateZ(-0.18).translate(sx + 0.22, sy + 0.66, brZ + 0.22), '#6e4e2e')
    );
  }

  // Iconic Trường Sơn Km0 Milestone & Historical Wooden Signboard + Pointed Directional Arrows
  const kmX = cx - 26.0;
  const kmZ = cz + 34.0;
  const kmY = ctx.getHeight(kmX, kmZ);
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.BoxGeometry(0.75, 1.65, 0.42).translate(kmX, kmY + 0.82, kmZ), '#f0eee6'),
    paintGeometryVertexColor(new THREE.BoxGeometry(0.77, 0.45, 0.44).translate(kmX, kmY + 1.52, kmZ), '#c82820'),
    // Pointed East/West Truong Son Trail route directional arrows
    paintGeometryVertexColor(new THREE.BoxGeometry(1.35, 0.26, 0.08).rotateY(0.18).translate(kmX + 0.68, kmY + 1.15, kmZ), '#f0eee6'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.35, 0.26, 0.08).rotateY(-0.22).translate(kmX - 0.68, kmY + 0.86, kmZ), '#c82820')
  );
  for (const sx of [-2.2, 2.2]) {
    addCylPart(bridgeWoodParts, 0.11, 0.13, 3.6, 6, kmX + 4.5 + sx, kmY + 1.8, kmZ + 0.4);
  }
  const tsSign = createSignagePlaqueMesh(
    { text: 'ĐƯỜNG TRƯỜNG SƠN', subText: 'XẺ DỌC TRƯỜNG SƠN ĐI CỨU NƯỚC', width: 4.8, height: 1.05, style: 'royal' },
    ctx
  );
  tsSign.position.set(kmX + 4.5, kmY + 3.1, kmZ + 0.4);
  group.add(tsSign);

  // Giant Tropical Rainforest Ferns (leafAtlas crossed fronds) & Primeval Trường Sơn Jungle Canopy draping gorge cliffs & headwall
  const tsCanopyTrunkParts: THREE.BufferGeometry[] = [];
  const tsCanopyLeafParts: THREE.BufferGeometry[] = [];
  const tsForestLeafMat = getTsMat({
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const tsCanopyRand = mulberry32(13088);
  const tsLeafPalette = ['#1d4f28', '#266332', '#2f7539', '#3b8440', '#184322'];
  const tsUpAxis = new THREE.Vector3(0, 1, 0);
  const tsTmpDir = new THREE.Vector3();
  const tsTmpQuat = new THREE.Quaternion();
  const tsTmpMat = new THREE.Matrix4();
  const addTsLeafSpray = (sx: number, sy: number, sz: number, size: number, colHex: string, tilt = 0.25): void => {
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(size * 1.24, size * 1.04);
      card.rotateX((tsCanopyRand() - 0.5) * tilt);
      card.rotateY((k * Math.PI) / 3 + tsCanopyRand() * 0.8);
      card.translate(sx, sy, sz);
      tsCanopyLeafParts.push(paintGeometryVertexColor(card, colHex));
    }
  };
  // Botanical crossed leafAtlas rainforest ferns along wet Trường Sơn roadbanks
  for (let f = 0; f < 36; f++) {
    const ft = (f + 0.5) / 36;
    const fp = trailCurve.getPoint(ft);
    const side = f % 2 === 0 ? -1 : 1;
    const fx = fp.x + side * (4.6 + (f % 3) * 2.2);
    const fz = fp.z + (f % 2 === 0 ? 1.8 : -1.8);
    const fy = ctx.getHeight(fx, fz);
    for (let fr = 0; fr < 3; fr++) {
      const fa = (fr / 3) * Math.PI + f * 0.6;
      const frond = new THREE.PlaneGeometry(2.1, 1.55);
      frond.rotateX(-0.28);
      frond.rotateY(fa);
      frond.translate(fx, fy + 0.65, fz);
      tsCanopyLeafParts.push(paintGeometryVertexColor(frond, fr % 2 === 0 ? '#2b6a2e' : '#3e8438'));
    }
  }
  // 48 Primeval Trường Sơn Rainforest Trees & Cliff-Draping Jungle Clusters grounded solidly into gorge banks, cliff tops & waterfall headwall
  const addTsJungleTree = (tx: number, ty: number, tz: number, height: number, crownRad: number, rootDepth = 1.6): void => {
    const trunkR = Math.max(0.24, height * 0.032);
    const totalH = height + rootDepth;
    addCylPart(tsCanopyTrunkParts, trunkR * 0.52, trunkR * 1.32, totalH, 6, tx, ty - rootDepth + totalH * 0.5, tz);
    // 3 diagonal upper boughs aligned cleanly via quaternion
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + tsCanopyRand() * 0.6;
      const bLen = crownRad * (0.72 + tsCanopyRand() * 0.35);
      const startY = ty + height * (0.62 + b * 0.09);
      const endX = tx + Math.cos(ba) * bLen;
      const endY = startY + bLen * 0.42;
      const endZ = tz + Math.sin(ba) * bLen;
      tsTmpDir.set(endX - tx, endY - startY, endZ - tz);
      const len = tsTmpDir.length();
      tsTmpDir.normalize();
      tsTmpQuat.setFromUnitVectors(tsUpAxis, tsTmpDir);
      const branch = new THREE.CylinderGeometry(trunkR * 0.24, trunkR * 0.52, len, 5);
      tsTmpMat.compose(
        new THREE.Vector3((tx + endX) * 0.5, (startY + endY) * 0.5, (tz + endZ) * 0.5),
        tsTmpQuat,
        new THREE.Vector3(1, 1, 1)
      );
      branch.applyMatrix4(tsTmpMat);
      tsCanopyTrunkParts.push(branch);
      const cCol = tsLeafPalette[Math.floor(tsCanopyRand() * tsLeafPalette.length)];
      addTsLeafSpray(endX, endY + 0.6, endZ, crownRad * 1.28, cCol, 0.35);
    }
    // Layered broad rainforest crown at apex
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + tsCanopyRand() * 0.5;
      const cr = c === 0 ? 0 : crownRad * 0.52;
      const cCol = tsLeafPalette[Math.floor(tsCanopyRand() * tsLeafPalette.length)];
      addTsLeafSpray(
        tx + Math.cos(ca) * cr,
        ty + height + (c === 0 ? 1.2 : 0.2 + tsCanopyRand() * 0.9),
        tz + Math.sin(ca) * cr,
        crownRad * (c === 0 ? 1.6 : 1.28),
        cCol,
        0.32
      );
    }
  };
  // Overhanging lush riverbank fern & jungle-shrub clusters breaking up straight gorgeStream borders
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? -1 : 1;
    for (let rb = 0; rb < 14; rb++) {
      const rbz = cz - 54 + rb * 5.8 + (tsCanopyRand() - 0.5) * 2.0;
      const rbx = cx + side * (8.2 + (rb % 3) * 1.8 + tsCanopyRand() * 1.4);
      const rby = Math.max(poolBaseY + 0.15, ctx.getHeight(rbx, rbz));
      addTsLeafSpray(rbx, rby + 0.9, rbz, 3.2 + tsCanopyRand() * 1.6, tsLeafPalette[rb % tsLeafPalette.length], 0.42);
    }
    // 10 valley-bank & lower-cliff rainforest giants per side
    for (let t = 0; t < 10; t++) {
      const tz = cz - 72 + t * 11.2;
      const tx = cx + side * (26 + (t % 3) * 11.5 + tsCanopyRand() * 6.0);
      // Skip right around artillery slope (cx + 26, cz + 6)
      if (side > 0 && Math.hypot(tx - (cx + 26), tz - (cz + 6)) < 13.0) continue;
      const ty = ctx.getHeight(tx, tz);
      addTsJungleTree(tx, ty, tz, 10.5 + tsCanopyRand() * 6.5, 4.8 + tsCanopyRand() * 2.2, 2.2);
    }
    // 7 cliff-crest trees + lush mid-cliff overhanging jungle drapery cloaking the smooth limestone cliff shoulders!
    for (let k = 0; k < 7; k++) {
      const kx = cx + side * (74 + (k % 2) * 32);
      const kz = cz - 110 + k * 34;
      const cliffH = 38 + (k % 3) * 18;
      // Top surface of sculpted rock sits around getHeight + cliffH * 0.25 + cliffH * 0.42; seat roots deep inside rock mass!
      const crestY = ctx.getHeight(kx, kz) + cliffH * 0.58;
      const col = tsLeafPalette[k % tsLeafPalette.length];
      addTsJungleTree(kx - side * 5.0, crestY, kz, 7.5 + tsCanopyRand() * 4.0, 6.2 + tsCanopyRand() * 2.0, 6.5);
      addTsLeafSpray(kx - side * 14.0, crestY - 4.0, kz + 3.0, 11.5, col, 0.45);
      addTsLeafSpray(kx - side * 18.0, crestY - 12.0, kz + 8.0, 12.8, tsLeafPalette[(k + 2) % tsLeafPalette.length], 0.38);
      addTsLeafSpray(kx - side * 10.0, crestY - 2.0, kz - 6.0, 10.5, tsLeafPalette[(k + 1) % tsLeafPalette.length], 0.42);
    }
  }
  // 26 dense emerald jungle crowns & rock-clinging foliage sprays solidly anchored across the 3-tier waterfall headwall ledges & flanks
  for (let h = 0; h < 26; h++) {
    const hx = cx - 48 + h * 3.8 + (tsCanopyRand() - 0.5) * 1.4;
    const tier = h % 3;
    const tierH = 12.0 + tier * 10.5;
    const hz = cz - 83.5 - tier * 6.5;
    const ledgeTopY = headwallBaseY + tierH * 0.68;
    const col = tsLeafPalette[h % tsLeafPalette.length];
    addTsLeafSpray(hx, ledgeTopY + 1.2, hz + 4.2, 9.6 + tsCanopyRand() * 3.2, col, 0.45);
    if (tier === 2 && h % 2 === 0) {
      addTsJungleTree(hx, ledgeTopY - 0.5, hz, 7.5 + tsCanopyRand() * 3.5, 5.8 + tsCanopyRand() * 1.8, 6.0);
    }
  }
  // Round 100: Lush foreground riverbank fern & jungle-shrub clusters grounding both banks and screening the stepped artillery plinth!
  const tsFgShrubs: Array<[number, number, number]> = [
    [-16.0, 14.0, 4.6], [-21.5, 8.0, 5.2], [-12.5, 22.0, 4.2], [-26.0, 18.0, 5.6],
    [15.0, 12.0, 4.5], [19.5, 16.0, 4.8], [13.0, 24.0, 4.2], [29.5, 13.5, 5.4],
    [22.0, 1.5, 4.4], [-14.5, -2.0, 4.8], [14.5, -4.0, 4.8], [-19.0, -14.0, 5.2]
  ];
  for (let fs = 0; fs < tsFgShrubs.length; fs++) {
    const [dx, dz, sz] = tsFgShrubs[fs];
    const fx = cx + dx;
    const fz = cz + dz;
    const fy = ctx.getHeight(fx, fz);
    addTsLeafSpray(fx, fy + sz * 0.34, fz, sz, tsLeafPalette[fs % tsLeafPalette.length], 0.34);
  }
  for (let v = 0; v < 12; v++) {
    const vx = cx - 44 + v * 8.0;
    const vz = cz - 28 + (v % 2 === 0 ? -1.4 : 1.4);
    const lCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, brEndY + 1.2, vz),
      new THREE.Vector3(vx + (v % 2 === 0 ? 0.65 : -0.65), brEndY - 3.2, vz + 0.4),
      new THREE.Vector3(vx, brEndY - 7.8, vz - 0.3)
    ]);
    trailColoredParts.push(
      paintGeometryVertexColor(createSmoothTaperedTubeGeometry(lCurve, 8, 4, (t) => 0.08 * (1.0 - t * 0.55)), '#295726')
    );
  }

  // --- 200-Item Macro Visual QC & Expansion (159–172): Hẻm Núi Trường Sơn ---
  // 159: 3 Xe Đạp Thồ Trường Sơn reinforced pack-bicycles loaded with rice sacks & ammo crates
  for (let b = 0; b < 3; b++) {
    const bx = bnkX + 4.8 + b * 2.1;
    const bz = bnkZ + 2.2 + (b % 2) * 1.4;
    const by = ctx.getHeight(bx, bz);
    for (const wz of [-0.55, 0.55]) {
      const wheel = new THREE.TorusGeometry(0.36, 0.05, 4, 8);
      wheel.rotateY(Math.PI * 0.5);
      wheel.translate(bx, by + 0.36, bz + wz);
      trailColoredParts.push(paintGeometryVertexColor(wheel, '#1f2326'));
    }
    trailColoredParts.push(
      paintGeometryVertexColor(new THREE.BoxGeometry(0.18, 0.38, 1.35).translate(bx, by + 0.68, bz), '#3d4f2e'),
      paintGeometryVertexColor(new THREE.SphereGeometry(0.38, 6, 4).scale(1.4, 0.75, 1.1).translate(bx, by + 1.05, bz), '#d6c8a4')
    );
  }
  // 160 & 162 & 167: Lán Quân Y / Thông Tin camouflaged medical tent, ammo crates & bamboo lean-tos
  const medX = cx + 18.0;
  const medZ = cz + 40.0;
  const medY = ctx.getHeight(medX, medZ);
  for (const [ox, oz] of [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.6], [2.2, 1.6]]) {
    addCylPart(bridgeWoodParts, 0.08, 0.09, 2.4, 5, medX + ox, medY + 1.2, medZ + oz);
  }
  const medRoof = createGableRoofGeometry(5.2, 4.0, 1.4, 0.14, 'x');
  medRoof.translate(medX, medY + 2.4, medZ);
  trailColoredParts.push(
    paintGeometryVertexColor(medRoof, '#4b5b34'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.1, 0.72, 0.82).translate(medX + 1.4, medY + 0.36, medZ + 2.4), '#d8dcd8'),
    paintGeometryVertexColor(new THREE.BoxGeometry(0.45, 0.12, 0.06).translate(medX + 1.4, medY + 0.42, medZ + 2.84), '#c92a22'),
    paintGeometryVertexColor(new THREE.BoxGeometry(0.12, 0.45, 0.06).translate(medX + 1.4, medY + 0.42, medZ + 2.84), '#c92a22')
  );
  // 161 & 169: Đường Lát Gỗ Chống Lầy corduroy log causeway & timber road guardrails
  for (let l = 0; l < 14; l++) {
    const lp = trailCurve.getPoint(0.74 + l * 0.016);
    const log = new THREE.CylinderGeometry(0.14, 0.15, 6.4, 5);
    log.rotateZ(Math.PI * 0.5);
    log.translate(lp.x, lp.y + 0.14, lp.z);
    bridgeWoodParts.push(log);
  }
  // 163: Bia Tưởng Niệm Thanh Niên Xung Phong stone memorial stele beside Km0
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.BoxGeometry(1.4, 2.4, 0.38).translate(kmX - 3.6, kmY + 1.2, kmZ), '#7b7c74'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.8, 0.45, 0.95).translate(kmX - 3.6, kmY + 0.22, kmZ), '#5a5b54')
  );
  // 164 & 165 & 171: 24 Mossy gorge boulders, cliff ferns & secondary side-rill waterfall
  for (let b = 0; b < 24; b++) {
    const side = b % 2 === 0 ? -1 : 1;
    const bx = cx + side * (12 + (b % 4) * 3.5);
    const bz = cz - 62 + b * 3.2;
    const rock = createSculptedRockGeometry(1490 + b, 1.4 + (b % 3) * 0.5, 1.0, 1.3, 1);
    rock.translate(bx, poolBaseY + 0.35, bz);
    rockParts.push(rock);
  }
  const sideWf = new THREE.PlaneGeometry(3.8, 18.0, 1, 6);
  sideWf.rotateX(-0.22);
  sideWf.translate(cx + 32, 11.5, cz - 78.0);
  waterParts.push(sideWf);

  // --- Wave 2 Macro Visual QC & Expansion (359–372): Trường Sơn Ammo Depot, Rope Bridge & Milestones ---
  // 359: Kho Đạn Ngụy Trang (Camouflaged Ammo Depot dugout bunker & stacked ammo crates)
  const depX = bnkX - 8.5;
  const depZ = bnkZ - 4.5;
  const depY = ctx.getHeight(depX, depZ);
  addBoxPart(bridgeWoodParts, 5.4, 2.2, 3.8, depX, depY + 1.1, depZ);
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.BoxGeometry(6.4, 0.38, 4.6).translate(depX, depY + 2.35, depZ), '#3d522c'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.4, 0.72, 0.95).translate(depX + 3.4, depY + 0.36, depZ + 1.2), '#485a32'),
    paintGeometryVertexColor(new THREE.BoxGeometry(1.4, 0.72, 0.95).translate(depX + 3.4, depY + 1.08, depZ + 1.2), '#52643a')
  );
  // 360: Cầu Treo Dây Thép Phụ (Secondary Jungle Suspension Rope Bridge with 4 end posts grounded down into gorge banks!)
  const rbrX = cx + 16;
  const rbrZ = cz - 36;
  const rbrY = poolBaseY + 3.6;
  addBoxPart(bridgeWoodParts, 14.0, 0.16, 1.45, rbrX, rbrY, rbrZ);
  for (const sx of [-7.0, 7.0]) {
    addCylPart(bridgeWoodParts, 0.12, 0.16, 6.2, 5, rbrX + sx, rbrY - 1.1, rbrZ - 0.85);
    addCylPart(bridgeWoodParts, 0.12, 0.16, 6.2, 5, rbrX + sx, rbrY - 1.1, rbrZ + 0.85);
  }
  for (const sz of [-0.85, 0.85]) {
    addBoxPart(bridgeCableParts, 14.2, 0.06, 0.06, rbrX, rbrY + 1.45, rbrZ + sz);
  }
  // 361: 4 Authentic White-and-Red Trường Sơn Kilometer Milestone Markers (Km 0, Km 12, Km 25, Km 40)
  for (let m = 0; m < 4; m++) {
    const mp = trailCurve.getPoint(0.18 + m * 0.22);
    trailColoredParts.push(
      paintGeometryVertexColor(new THREE.BoxGeometry(0.48, 0.92, 0.24).translate(mp.x + 3.4, mp.y + 0.46, mp.z), '#e6e4dc'),
      paintGeometryVertexColor(new THREE.BoxGeometry(0.50, 0.26, 0.26).translate(mp.x + 3.4, mp.y + 0.98, mp.z), '#c42b22')
    );
  }
  // 362, 363, 364, 365: Trail signpost, Bếp Hoàng Cầm smokeless kitchen, 6 fuel drums & field radio antenna
  addCylPart(bridgeWoodParts, 0.08, 0.09, 2.8, 5, kmX + 3.2, kmY + 1.4, kmZ + 2.4);
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.BoxGeometry(1.4, 0.32, 0.08).translate(kmX + 3.8, kmY + 2.35, kmZ + 2.4), '#d8d2bc'),
    // 363: Bếp Hoàng Cầm earthen stove & smoke trench
    paintGeometryVertexColor(new THREE.BoxGeometry(2.8, 0.55, 1.4).translate(medX - 4.2, medY + 0.28, medZ + 2.6), '#6b533b'),
    paintGeometryVertexColor(new THREE.CylinderGeometry(0.32, 0.28, 0.36, 6).translate(medX - 4.8, medY + 0.72, medZ + 2.6), '#2a2c2e')
  );
  for (let d = 0; d < 6; d++) {
    trailColoredParts.push(
      paintGeometryVertexColor(
        new THREE.CylinderGeometry(0.28, 0.28, 0.85, 6).translate(depX - 3.6 + (d % 3) * 0.68, depY + 0.42, depZ + 2.8 + Math.floor(d / 3) * 0.68),
        '#465436'
      )
    );
  }
  addCylPart(bridgeCableParts, 0.04, 0.06, 7.6, 5, medX + 3.6, medY + 3.8, medZ - 1.8);
  // 366–372: 2 A-frame shelters, 2 hammock posts, submerged log ford, AA watch-pit, warning signs, timber retaining wall & 4 storm lanterns
  for (let s = 0; s < 2; s++) {
    const sp = trailCurve.getPoint(0.35 + s * 0.3);
    addBoxPart(bridgeWoodParts, 2.2, 1.5, 2.4, sp.x - 4.4, sp.y + 0.75, sp.z, 0, 0, 0.25);
    addCylPart(bridgeWoodParts, 0.07, 0.08, 2.2, 5, medX - 4.2 + s * 2.8, medY + 1.1, medZ - 3.2);
  }
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.BoxGeometry(2.6, 0.16, 0.85).translate(medX - 2.8, medY + 0.95, medZ - 3.2), '#4e5d38')
  );
  addBoxPart(bridgeWoodParts, 6.2, 0.18, 2.6, cx - 2.0, poolBaseY + 0.12, cz - 14.0);
  addCylPart(rockParts, 2.8, 3.2, 0.85, 6, depX - 6.0, depY + 0.42, depZ - 6.0);
  for (let k = 0; k < 4; k++) {
    const lp = trailCurve.getPoint(0.68 + k * 0.06);
    addBoxPart(bridgeWoodParts, 4.8, 1.1, 0.35, lp.x - 3.8, lp.y + 0.55, lp.z);
    addCylPart(bridgeWoodParts, 0.04, 0.05, 1.25, 4, lp.x + 2.8, lp.y + 0.62, lp.z);
    trailColoredParts.push(
      paintGeometryVertexColor(new THREE.ConeGeometry(0.14, 0.28, 5).translate(lp.x + 2.8, lp.y + 1.25, lp.z), '#ffaa44')
    );
  }
  addCylPart(bridgeWoodParts, 0.04, 0.05, 1.25, 4, kmX + 5.2, kmY + 0.62, kmZ - 2.2);
  trailColoredParts.push(
    paintGeometryVertexColor(new THREE.ConeGeometry(0.35, 0.55, 3).translate(kmX + 5.2, kmY + 1.4, kmZ - 2.2), '#c42b22')
  );

  const trailMat = getTsMat({
    vertexColors: true,
    normalMap: ctx.pbr.granite.normalMap,
    roughness: 0.8
  });

  // --- Wave 3 Macro Visual QC & Expansion (715–743): Convoy Truck Shelter, Field Hospital Dugout & Bamboo Bridges ---
  const w3TsWood: THREE.BufferGeometry[] = [];
  const w3TsRock: THREE.BufferGeometry[] = [];
  const w3TsCable: THREE.BufferGeometry[] = [];
  const w3TsColored: THREE.BufferGeometry[] = [];
  const pushTsColorBox = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, ry = 0, rx = 0, rz = 0): void => {
    w3TsColored.push(paintGeometryVertexColor(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz), hex));
  };
  const pushTsColorCyl = (rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, hex: string, rx = 0, rz = 0): void => {
    w3TsColored.push(paintGeometryVertexColor(transformGeometryXYZ(new THREE.CylinderGeometry(rt, rb, h, segs), x, y, z, 0, rx, rz), hex));
  };
  // 715–717: Trường Sơn truck convoy shelter, Zil-130 supply truck silhouette & spare-tire rack (grounded on deep stone-and-earth plinth!)
  const cvP = trailCurve.getPoint(0.52);
  const cvX = cvP.x - 6.8;
  const cvZ = cvP.z + 2.2;
  const cvY = Math.max(ctx.getHeight(cvX, cvZ), ctx.getHeight(cvX - 3.4, cvZ), ctx.getHeight(cvX + 3.4, cvZ));
  addW3Plinth(w3TsRock, 8.4, 5.8, cvY + 0.12, cvY, cvX, cvZ);
  for (const [ox, oz] of [[-3.4, -2.2], [3.4, -2.2], [-3.4, 2.2], [3.4, 2.2]]) {
    addW3GroundedCol(w3TsWood, 0.14, 0.16, cvY + 3.45, cvY + 0.12, 5, cvX + ox, cvZ + oz);
  }
  addBoxPart(w3TsWood, 7.6, 0.24, 5.2, cvX, cvY + 3.45, cvZ);
  pushTsColorBox(8.2, 0.28, 5.8, cvX, cvY + 3.7, cvZ, '#3c512b');
  // 716: Zil-130 supply truck inside convoy shelter
  pushTsColorBox(2.2, 1.45, 2.1, cvX - 1.6, cvY + 1.25, cvZ, '#4a5a34');
  pushTsColorBox(3.6, 1.85, 2.25, cvX + 1.2, cvY + 1.55, cvZ, '#56643c');
  for (const wxOff of [-2.1, 0.6, 2.1]) {
    pushTsColorCyl(0.45, 0.45, 0.26, 6, cvX + wxOff, cvY + 0.45, cvZ - 1.12, '#222424', Math.PI * 0.5, 0);
    pushTsColorCyl(0.45, 0.45, 0.26, 6, cvX + wxOff, cvY + 0.45, cvZ + 1.12, '#222424', Math.PI * 0.5, 0);
  }
  // 717: Spare-tire & maintenance rack
  addBoxPart(w3TsWood, 2.2, 1.1, 0.65, cvX + 5.2, cvY + 0.55, cvZ);
  pushTsColorCyl(0.42, 0.42, 0.26, 6, cvX + 5.2, cvY + 0.45, cvZ + 0.48, '#242626', Math.PI * 0.5, 0);
  // 718–721, 730, 732, 741: Field hospital dugout annex, bamboo triage beds, red-cross chest, surgical lantern gallows, smoke-diffusion flue, rain-catcher & radio desk
  const medAnnexY = Math.max(medY, ctx.getHeight(medX, medZ - 5.2));
  addW3Plinth(w3TsRock, 5.0, 4.0, medAnnexY + 0.12, medAnnexY, medX, medZ - 5.2);
  addBoxPart(w3TsWood, 4.4, 2.0, 3.4, medX, medAnnexY + 1.12, medZ - 5.2);
  pushTsColorBox(5.2, 0.35, 4.2, medX, medAnnexY + 2.25, medZ - 5.2, '#415430');
  for (const bxOff of [-1.2, 1.2]) addBoxPart(w3TsWood, 0.85, 0.52, 2.1, medX + bxOff, medY + 0.26, medZ + 1.4);
  pushTsColorBox(0.95, 0.62, 0.65, medX + 2.8, medY + 0.31, medZ + 1.2, '#e2e0d6');
  pushTsColorBox(0.42, 0.14, 0.68, medX + 2.8, medY + 0.36, medZ + 1.2, '#c82820');
  addW3GroundedPost(w3TsWood, 0.08, 0.08, medY + 2.6, medY, medX - 2.6, medZ + 2.4);
  addBoxPart(w3TsWood, 0.85, 0.08, 0.08, medX - 2.2, medY + 2.55, medZ + 2.4);
  pushTsColorCyl(0.14, 0.16, 0.32, 5, medX - 1.85, medY + 2.32, medZ + 2.4, '#ffaa44');
  pushTsColorBox(4.8, 0.35, 0.65, medX - 7.8, medY + 0.18, medZ + 2.6, '#5c4632');
  for (const [ox, oz] of [[-0.95, -0.75], [0.95, -0.75], [-0.95, 0.75], [0.95, 0.75]]) {
    addW3GroundedCol(w3TsWood, 0.06, 0.07, medY + 1.85, medY, 4, medX + 4.4 + ox, medZ + 2.4 + oz);
  }
  pushTsColorBox(2.2, 0.12, 1.8, medX + 4.4, medY + 1.85, medZ + 2.4, '#4c5e36', 0, 0.22, 0);
  addCylPart(w3TsWood, 0.38, 0.42, 0.85, 6, medX + 4.4, medY + 0.42, medZ + 3.4);
  addBoxPart(w3TsWood, 1.4, 0.82, 0.85, medX + 3.6, medY + 0.41, medZ - 0.5);
  pushTsColorBox(0.55, 0.42, 0.38, medX + 3.6, medY + 1.02, medZ - 0.5, '#3b4534');
  // 722–723: Upper gorge lashed-bamboo monkey bridge & lower stream stepping-log bridge (centered across gorgeStream x=cx and grounded into stream bed!)
  const mbX = cx;
  const mbZ = cz - 20;
  const mbY = poolBaseY + 1.85;
  addBoxPart(w3TsWood, 16.4, 0.18, 0.48, mbX, mbY, mbZ);
  addBoxPart(w3TsWood, 16.4, 0.08, 0.08, mbX, mbY + 1.05, mbZ + 0.35);
  for (const sx of [-7.6, -3.8, 0, 3.8, 7.6]) {
    addW3GroundedCol(w3TsWood, 0.07, 0.09, mbY + 1.1, poolBaseY - 0.6, 5, mbX + sx, mbZ + 0.35);
    addW3GroundedCol(w3TsWood, 0.07, 0.09, mbY, poolBaseY - 0.6, 5, mbX + sx, mbZ - 0.35);
  }
  addBoxPart(w3TsWood, 16.0, 0.24, 1.1, cx, poolBaseY + 0.52, cz - 16.0);
  for (const sx of [-7.2, -2.4, 2.4, 7.2]) {
    addW3GroundedCol(w3TsWood, 0.10, 0.12, poolBaseY + 0.52, poolBaseY - 0.6, 5, cx + sx, cz - 16.0);
  }
  // 724–729, 731, 733–740, 742–743: 4 milestone cairns, road-roller/tool rack, fuel hand-pump, jungle tree-blind, crater planks, bicycle repair bench, wire-spool cart, cliff ammo stack, TNXP incense shelf, wheel-track rut-boards, bridge anchor logs, canteen rest-rack, AA rangefinder tripod, fingerpost cluster, bamboo fish-weir, culvert logs & 6 white-painted night-convoy guide rocks
  for (let c = 0; c < 4; c++) {
    const cp = trailCurve.getPoint(0.12 + c * 0.24);
    addConePart(w3TsRock, 0.65, 1.05, 5, cp.x - 3.6, cp.y + 0.52, cp.z);
  }
  const rrP = trailCurve.getPoint(0.28);
  addCylPart(w3TsRock, 0.52, 0.52, 1.45, 6, rrP.x + 4.2, rrP.y + 0.52, rrP.z, Math.PI * 0.5, 0);
  addBoxPart(w3TsWood, 1.8, 0.12, 1.55, rrP.x + 4.2, rrP.y + 0.58, rrP.z);
  pushTsColorBox(0.85, 1.25, 0.65, depX - 1.2, depY + 0.62, depZ + 3.4, '#445234');
  // 727: Jungle observation tree-blind
  const tbX = cx + 26;
  const tbZ = cz - 18;
  const tbY = ctx.getHeight(tbX, tbZ);
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    addW3GroundedCol(w3TsWood, 0.09, 0.11, tbY + 4.2, tbY, 5, tbX + ox, tbZ + oz);
  }
  addBoxPart(w3TsWood, 2.6, 0.22, 2.6, tbX, tbY + 3.4, tbZ);
  pushTsColorBox(3.2, 0.25, 3.2, tbX, tbY + 4.3, tbZ, '#3a4f28');
  const crP = trailCurve.getPoint(0.44);
  addBoxPart(w3TsWood, 4.4, 0.14, 1.8, crP.x, crP.y + 0.08, crP.z);
  addBoxPart(w3TsWood, 1.9, 0.78, 0.85, kmX - 4.2, kmY + 0.39, kmZ + 2.4);
  addBoxPart(w3TsWood, 1.1, 0.55, 0.95, medX + 5.2, medY + 0.42, medZ - 2.2);
  pushTsColorBox(2.2, 1.15, 1.4, bnkX + 4.8, ctx.getHeight(bnkX + 4.8, bnkZ) + 0.58, bnkZ, '#4a5c32');
  addBoxPart(w3TsRock, 1.2, 0.48, 0.65, kmX, kmY + 0.24, kmZ + 1.4);
  const rtP = trailCurve.getPoint(0.62);
  addBoxPart(w3TsWood, 5.4, 0.10, 0.52, rtP.x - 0.8, rtP.y + 0.05, rtP.z);
  addBoxPart(w3TsWood, 5.4, 0.10, 0.52, rtP.x + 0.8, rtP.y + 0.05, rtP.z);
  for (const sx of [-8.2, 8.2]) addCylPart(w3TsWood, 0.24, 0.26, 2.8, 5, rbrX + sx, rbrY - 1.2, rbrZ, Math.PI * 0.5, 0);
  addBoxPart(w3TsWood, 2.2, 0.45, 0.55, kmX - 2.2, kmY + 0.22, kmZ - 3.2);
  addW3GroundedCol(w3TsCable, 0.05, 0.07, depY + 1.85, depY + 0.4, 5, depX - 6.0, depZ - 6.0);
  addW3GroundedPost(w3TsWood, 0.10, 0.10, kmY + 2.8, kmY, kmX + 4.2, kmZ - 3.6);
  pushTsColorBox(1.6, 0.28, 0.08, kmX + 4.8, kmY + 2.5, kmZ - 3.6, '#dfd8c0');
  pushTsColorBox(1.6, 0.28, 0.08, kmX + 3.6, kmY + 2.1, kmZ - 3.6, '#dfd8c0', 0.4);
  addBoxPart(w3TsWood, 3.6, 0.65, 0.14, cx + 3.2, poolBaseY + 0.25, cz - 12.5);
  addCylPart(w3TsWood, 0.26, 0.28, 3.8, 5, crP.x, crP.y - 0.15, crP.z + 3.5, 0, Math.PI * 0.5);
  for (let g = 0; g < 6; g++) {
    const gp = trailCurve.getPoint(0.15 + g * 0.14);
    pushTsColorBox(0.45, 0.38, 0.45, gp.x + 3.2, gp.y + 0.19, gp.z, '#eceae2');
  }

  addWave3Mesh(group, w3TsWood, ctx.materials.darkWood);
  addWave3Mesh(group, w3TsRock, wetKarstMat);
  addWave3Mesh(group, w3TsCable, cableMat);
  addWave3Mesh(group, w3TsColored, trailMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1116–1144): Fuel-Pipeline Pump Station, Bicycle-Pack Depot, Field Bakery & Binh Trạm Gate ---
  const w4TsWood: THREE.BufferGeometry[] = [];
  const w4TsRock: THREE.BufferGeometry[] = [];
  const w4TsCable: THREE.BufferGeometry[] = [];
  const w4TsColored: THREE.BufferGeometry[] = [];
  const pushW4TsBox = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, ry = 0, rx = 0, rz = 0): void => {
    w4TsColored.push(paintGeometryVertexColor(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz), hex));
  };
  // 1116 & 1117: Fuel-pipeline booster pump station (cx - 34, cz + 46) & elevated steel pipeline trestles
  const fpX = cx - 34;
  const fpZ = cz + 46;
  const fpY = Math.max(ctx.getHeight(fpX, fpZ), ctx.getHeight(fpX - 2, fpZ), ctx.getHeight(fpX + 2, fpZ));
  addW3Plinth(w4TsRock, 5.2, 4.0, fpY + 0.25, fpY, fpX, fpZ);
  for (const [ox, oz] of [[-2.0, -1.4], [2.0, -1.4], [-2.0, 1.4], [2.0, 1.4]]) addW3GroundedCol(w4TsWood, 0.10, 0.12, fpY + 2.65, fpY + 0.25, 5, fpX + ox, fpZ + oz);
  pushW4TsBox(5.6, 0.22, 4.4, fpX, fpY + 2.72, fpZ, '#4a5a34');
  addCylPart(w4TsCable, 0.32, 0.32, 1.8, 6, fpX, fpY + 0.85, fpZ, 0, Math.PI * 0.5);
  for (let t = 0; t < 3; t++) {
    const tx = fpX + 4.5 + t * 5.2;
    const ty = ctx.getHeight(tx, fpZ);
    addW3GroundedCol(w4TsWood, 0.08, 0.10, ty + 1.35, ty, 4, tx, fpZ);
  }
  addCylPart(w4TsCable, 0.12, 0.12, 16.0, 5, fpX + 9.5, fpY + 1.38, fpZ, 0, Math.PI * 0.5);
  // 1118–1125: Bicycle-pack depot (cx + 30, cz + 46), pontoon stack, field bakery, 5 telegraph poles, crater well, sapper tool-crib, poncho line & sign-tree
  const bpTsX = cx + 30;
  const bpTsZ = cz + 46;
  const bpTsY = Math.max(ctx.getHeight(bpTsX, bpTsZ), ctx.getHeight(bpTsX + 2, bpTsZ));
  addW3Plinth(w4TsRock, 5.4, 3.6, bpTsY + 0.22, bpTsY, bpTsX, bpTsZ);
  for (const [ox, oz] of [[-2.2, -1.3], [2.2, -1.3], [-2.2, 1.3], [2.2, 1.3]]) addW3GroundedCol(w4TsWood, 0.09, 0.11, bpTsY + 2.35, bpTsY + 0.22, 5, bpTsX + ox, bpTsZ + oz);
  pushW4TsBox(5.8, 0.20, 4.0, bpTsX, bpTsY + 2.42, bpTsZ, '#4e5d38', 0, 0.12, 0);
  for (let b = -1; b <= 1; b++) pushW4TsBox(1.4, 0.88, 0.52, bpTsX + b * 1.45, bpTsY + 0.68, bpTsZ, '#6e6448');
  for (let p = 0; p < 3; p++) addBoxPart(w4TsWood, 4.2, 0.48, 1.25, cx + 16, ctx.getHeight(cx + 16, cz + 26) + 0.24 + p * 0.5, cz + 26);
  const bkX = cx - 26;
  const bkZ = cz + 56;
  const bkY = ctx.getHeight(bkX, bkZ);
  addBoxPart(w4TsRock, 3.2, 1.65, 2.4, bkX, bkY + 0.82, bkZ);
  addCylPart(w4TsRock, 0.24, 0.30, 2.2, 5, bkX + 1.0, bkY + 1.85, bkZ);
  for (let p = 0; p < 5; p++) {
    const px = cx - 18 + p * 9.5;
    const pz = cz + 52;
    addW3GroundedCol(w4TsWood, 0.06, 0.08, ctx.getHeight(px, pz) + 4.4, ctx.getHeight(px, pz), 4, px, pz);
  }
  addCylPart(w4TsRock, 1.85, 2.15, 0.55, 6, fpX - 6.5, fpY + 0.28, fpZ + 4.0);
  addBoxPart(w4TsWood, 2.0, 1.25, 0.55, bpTsX - 4.8, bpTsY + 0.62, bpTsZ);
  for (const ox of [-1.8, 1.8]) addW3GroundedCol(w4TsWood, 0.06, 0.08, medY + 2.0, medY, 4, medX + 8.2 + ox, medZ);
  pushW4TsBox(3.2, 0.95, 0.08, medX + 8.2, medY + 1.45, medZ, '#4a5a34');
  addW3GroundedCol(w4TsWood, 0.09, 0.11, bpTsY + 3.2, bpTsY, 5, cx + 6, cz + 56);
  // 1126–1144: AA watch-tower (cx + 38, cz + 26), axle rack, log stockpile, mail-box, hammock canopy, depth-gauge, campfire, ammo pallet, drum bench, water trough, wheelbarrow, stretcher rack, air-raid gong, 6 guard-posts, culvert, battery crate, mud-grate, shrine & Binh Trạm gate
  const aaX = cx + 38;
  const aaZ = cz + 26;
  const aaY = Math.max(ctx.getHeight(aaX, aaZ), ctx.getHeight(aaX + 2, aaZ));
  for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) addW3GroundedCol(w4TsWood, 0.11, 0.13, aaY + 4.2, aaY, 5, aaX + ox, aaZ + oz);
  addBoxPart(w4TsWood, 3.4, 0.22, 3.4, aaX, aaY + 3.6, aaZ);
  pushW4TsBox(3.4, 0.72, 0.35, aaX, aaY + 4.05, aaZ + 1.55, '#8a7e5c');
  addBoxPart(w4TsWood, 2.2, 0.95, 0.75, fpX + 4.5, fpY + 0.48, fpZ + 5.2);
  addBoxPart(w4TsWood, 3.6, 0.78, 1.65, cx - 16, ctx.getHeight(cx - 16, cz + 58) + 0.39, cz + 58);
  addW3GroundedPost(w4TsWood, 0.09, 0.09, bpTsY + 1.45, bpTsY, cx + 10, cz + 54);
  pushW4TsBox(0.55, 0.42, 0.38, cx + 10, bpTsY + 1.45, cz + 54, '#4d6038');
  for (const [ox, oz] of [[-1.5, -1.0], [1.5, -1.0], [-1.5, 1.0], [1.5, 1.0]]) addW3GroundedCol(w4TsWood, 0.06, 0.07, medY + 2.1, medY, 4, medX + 9.0 + ox, medZ + 6.0 + oz);
  pushW4TsBox(3.4, 0.12, 2.4, medX + 9.0, medY + 2.12, medZ + 6.0, '#465632');
  addW3GroundedCol(w4TsWood, 0.06, 0.08, poolBaseY + 2.1, poolBaseY - 0.6, 4, cx + 8.5, cz + 4);
  addBoxPart(w4TsRock, 0.95, 0.35, 0.95, bkX + 4.2, bkY + 0.18, bkZ);
  pushW4TsBox(1.8, 0.85, 1.15, fpX - 4.8, fpY + 0.42, fpZ - 3.5, '#556338');
  addBoxPart(w4TsWood, 2.2, 0.14, 0.85, fpX + 4.8, fpY + 0.92, fpZ - 2.8);
  addBoxPart(w4TsWood, 2.6, 0.35, 0.42, medX + 6.5, medY + 0.85, medZ - 4.2);
  addBoxPart(w4TsWood, 1.35, 0.52, 0.68, cx - 8, ctx.getHeight(cx - 8, cz + 58) + 0.35, cz + 58);
  addBoxPart(w4TsWood, 2.1, 0.65, 0.72, medX - 4.8, medY + 0.32, medZ - 4.5);
  addW3GroundedCol(w4TsWood, 0.08, 0.10, aaY + 2.6, aaY, 5, aaX - 4.2, aaZ);
  for (let g = 0; g < 6; g++) pushW4TsBox(0.16, 0.95, 0.16, cx - 12 + g * 5.2, ctx.getHeight(cx - 12 + g * 5.2, cz + 62) + 0.48, cz + 62, '#e6e4dc');
  addBoxPart(w4TsWood, 3.8, 0.28, 2.2, cx + 4, ctx.getHeight(cx + 4, cz + 62) + 0.18, cz + 62);
  pushW4TsBox(0.95, 0.65, 0.62, bnkX + 4.8, bnkY + 0.32, bnkZ + 4.2, '#4d5d38');
  addBoxPart(w4TsWood, 2.2, 0.12, 1.25, medX, medY + 0.06, medZ + 3.4);
  addW3GroundedPost(w4TsWood, 0.22, 0.22, bpTsY + 1.35, bpTsY, cx - 4, cz + 54);
  for (const s of [-1, 1]) addW3GroundedCol(w4TsWood, 0.14, 0.18, ctx.getHeight(cx, cz + 66) + 4.2, ctx.getHeight(cx, cz + 66), 5, cx + s * 3.6, cz + 66);
  pushW4TsBox(8.2, 0.78, 0.26, cx, ctx.getHeight(cx, cz + 66) + 3.95, cz + 66, '#b82a20');

  addWave3Mesh(group, w4TsWood, ctx.materials.darkWood);
  addWave3Mesh(group, w4TsRock, wetKarstMat);
  addWave3Mesh(group, w4TsCable, cableMat);
  addWave3Mesh(group, w4TsColored, trailMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1516–1544): Radio-Relay Hut, TNXP Rest Shelter, Km-14 Milestone & Commemorative Arch ---
  const w5TsWood: THREE.BufferGeometry[] = [];
  const w5TsRock: THREE.BufferGeometry[] = [];
  const w5TsCable: THREE.BufferGeometry[] = [];
  const w5TsColored: THREE.BufferGeometry[] = [];
  const pushW5TsBox = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, ry = 0, rx = 0, rz = 0): void => {
    w5TsColored.push(paintGeometryVertexColor(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz), hex));
  };
  // 1516 & 1517: Radio-Relay Hut (cx - 42, cz + 36) & TNXP Road-Crew Rest Shelter (cx + 42, cz + 46)
  const rrX = cx - 42;
  const rrZ = cz + 36;
  const rrY = Math.max(ctx.getHeight(rrX, rrZ), ctx.getHeight(rrX - 2, rrZ));
  addW3Plinth(w5TsRock, 4.6, 3.6, rrY + 0.25, rrY, rrX, rrZ);
  for (const [ox, oz] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) addW3GroundedCol(w5TsWood, 0.09, 0.11, rrY + 2.55, rrY + 0.25, 5, rrX + ox, rrZ + oz);
  pushW5TsBox(5.0, 0.20, 4.0, rrX, rrY + 2.62, rrZ, '#4a5a34');
  addW3GroundedCol(w5TsCable, 0.04, 0.06, rrY + 5.8, rrY + 2.6, 4, rrX + 1.8, rrZ - 1.2);
  const tnX = cx + 42;
  const tnZ = cz + 46;
  const tnY = Math.max(ctx.getHeight(tnX, tnZ), ctx.getHeight(tnX + 2, tnZ));
  addW3Plinth(w5TsRock, 5.2, 3.8, tnY + 0.25, tnY, tnX, tnZ);
  for (const [ox, oz] of [[-2.0, -1.4], [2.0, -1.4], [-2.0, 1.4], [2.0, 1.4]]) addW3GroundedCol(w5TsWood, 0.09, 0.11, tnY + 2.55, tnY + 0.25, 5, tnX + ox, tnZ + oz);
  pushW5TsBox(5.6, 0.20, 4.2, tnX, tnY + 2.62, tnZ, '#4e5d38', 0, 0.12, 0);
  // 1518–1525: Pipeline valve manifold, spare-tire/jerrycan rack, rope-bridge anchor-crib, hospital sterilizer hearth, Km-14 milestone, sapper sandbag shield, bicycle cargo-frame rack & telegraph cable-spool horse
  addBoxPart(w5TsWood, 2.2, 0.85, 1.25, fpX + 6.5, fpY + 0.42, fpZ + 3.2);
  addCylPart(w5TsCable, 0.18, 0.18, 1.45, 5, fpX + 6.5, fpY + 1.05, fpZ + 3.2);
  pushW5TsBox(2.2, 1.05, 0.85, fpX - 5.2, fpY + 0.52, fpZ + 4.2, '#556338');
  addBoxPart(w5TsRock, 2.4, 1.15, 2.2, cx + 18, ctx.getHeight(cx + 18, cz + 18) + 0.58, cz + 18);
  addBoxPart(w5TsRock, 1.35, 0.72, 1.05, medX - 5.2, medY + 0.36, medZ + 3.2);
  pushW5TsBox(0.45, 1.25, 0.32, cx - 6.5, ctx.getHeight(cx - 6.5, cz + 64) + 0.62, cz + 64, '#e6e4dc');
  pushW5TsBox(0.48, 0.28, 0.34, cx - 6.5, ctx.getHeight(cx - 6.5, cz + 64) + 1.18, cz + 64, '#b82a20');
  pushW5TsBox(2.8, 1.15, 0.85, bpTsX - 8.2, bpTsY + 0.58, bpTsZ, '#8a7e5c');
  addBoxPart(w5TsWood, 2.2, 1.35, 0.65, bpTsX + 5.2, bpTsY + 0.68, bpTsZ);
  addBoxPart(w5TsWood, 1.85, 0.95, 0.78, rrX + 4.8, rrY + 0.48, rrZ);
  // 1526–1535: Corduroy repair deck, jungle observation blind, log rest-bench, bakery firewood stack, AA rangefinder tripod, cable-ferry winch, herb-drying frame, 4 red-lantern guide posts, gravel stockpile & ration-sack platform
  addBoxPart(w5TsWood, 4.8, 0.22, 3.2, cx - 10, ctx.getHeight(cx - 10, cz + 64) + 0.14, cz + 64);
  pushW5TsBox(2.8, 1.35, 2.2, rrX - 5.8, rrY + 0.68, rrZ + 4.2, '#4a5a34');
  addBoxPart(w5TsWood, 2.4, 0.48, 0.55, tnX, tnY + 0.24, tnZ + 3.8);
  addBoxPart(w5TsWood, 2.2, 0.85, 1.15, bkX - 4.2, bkY + 0.42, bkZ);
  addW3GroundedCol(w5TsWood, 0.06, 0.08, aaY + 1.55, aaY, 4, aaX + 4.5, aaZ);
  addW3GroundedCol(w5TsWood, 0.16, 0.20, poolBaseY + 1.65, poolBaseY - 0.5, 5, cx - 9.5, cz + 6);
  addBoxPart(w5TsWood, 2.0, 1.25, 0.48, medX + 5.2, medY + 0.62, medZ + 4.2);
  for (let rl = 0; rl < 4; rl++) {
    const rx = cx + 10 + rl * 6.5;
    const ry = ctx.getHeight(rx, cz + 66);
    addW3GroundedPost(w5TsWood, 0.12, 0.12, ry + 1.35, ry, rx, cz + 66);
    pushW5TsBox(0.24, 0.28, 0.24, rx, ry + 1.42, cz + 66, '#c82820');
  }
  addConePart(w5TsRock, 1.45, 0.95, 5, cx - 12, ctx.getHeight(cx - 12, cz + 60) + 0.48, cz + 60);
  addBoxPart(w5TsWood, 2.8, 0.42, 1.85, tnX - 5.2, tnY + 0.21, tnZ + 4.5);
  pushW5TsBox(2.2, 0.72, 1.35, tnX - 5.2, tnY + 0.78, tnZ + 4.5, '#c8b88c');
  // 1536–1544: Bamboo handrail, vehicle-inspection ramp, 3 campfire logs, air-raid trench entrance, rainwater gutter drum, red-star guideboard, semaphore stand, fallen-drivers stele & Đường Hồ Chí Minh outer southern arch
  addBoxPart(w5TsWood, 10.0, 0.14, 0.14, tnX + 5.2, tnY + 1.05, tnZ, Math.PI * 0.5);
  for (const s of [-1, 1]) addBoxPart(w5TsWood, 3.6, 0.52, 0.58, fpX + 8.5, fpY + 0.26, fpZ + 6.2 + s * 0.9, 0, 0, 0.18);
  for (let cl = 0; cl < 3; cl++) addCylPart(w5TsWood, 0.22, 0.22, 1.85, 5, bkX + 4.2 + (cl - 1) * 1.6, bkY + 0.22, bkZ + 2.8, 0, Math.PI * 0.5);
  pushW5TsBox(2.6, 1.45, 2.2, bnkX - 5.5, bnkY + 0.72, bnkZ + 5.2, '#625642');
  addCylPart(w5TsCable, 0.34, 0.34, 0.92, 6, fpX - 3.6, fpY + 0.46, fpZ + 2.6);
  addW3GroundedPost(w5TsWood, 0.10, 0.10, bpTsY + 2.25, bpTsY, cx + 14, cz + 62);
  pushW5TsBox(1.85, 0.85, 0.14, cx + 14, bpTsY + 1.95, cz + 62, '#b82a20');
  addBoxPart(w5TsWood, 1.35, 1.15, 0.42, aaX + 4.8, aaY + 0.58, aaZ + 3.8);
  addBoxPart(w5TsRock, 1.15, 1.85, 0.36, cx - 7.5, bpTsY + 0.92, cz + 56);
  const haTsY = ctx.getHeight(cx, cz + 72);
  for (const s of [-1, 1]) addW3GroundedCol(w5TsWood, 0.16, 0.20, haTsY + 4.4, haTsY, 5, cx + s * 4.2, cz + 72);
  pushW5TsBox(9.6, 0.92, 0.32, cx, haTsY + 4.15, cz + 72, '#b82a20');

  addWave3Mesh(group, w5TsWood, ctx.materials.darkWood);
  addWave3Mesh(group, w5TsRock, wetKarstMat);
  addWave3Mesh(group, w5TsCable, cableMat);
  addWave3Mesh(group, w5TsColored, trailMat);

  // --- Wave 25 Real-Photo QC: Trường Sơn Historic Trailhead Memorial Stele (Bia Di Tích) & Stone Steps ---
  const w25TsRock: THREE.BufferGeometry[] = [];
  const w25TsColored: THREE.BufferGeometry[] = [];
  const pushW25TsBox = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string): void => {
    w25TsColored.push(paintGeometryVertexColor(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, 0, 0, 0), hex));
  };
  const w25StX = cx - 32.0;
  const w25StZ = cz + 22.0;
  const w25StY = Math.max(
    ctx.getHeight(w25StX, w25StZ),
    ctx.getHeight(w25StX - 2.6, w25StZ),
    ctx.getHeight(w25StX + 2.6, w25StZ)
  );
  // Deep grounded stone terrace plinth + 4 ascending dressed-stone ceremonial steps + flanking low stone cheek-walls
  addW3Plinth(w25TsRock, 5.2, 4.4, w25StY + 0.72, w25StY, w25StX, w25StZ);
  for (let w25S = 0; w25S < 4; w25S++) {
    const w25StepZ = w25StZ + 2.45 + w25S * 0.62;
    const w25TopY = w25StY + 0.60 - w25S * 0.16;
    const w25FootY = Math.min(w25StY, ctx.getHeight(w25StX, w25StepZ)) - 0.35;
    const w25StepH = Math.max(0.32, w25TopY - w25FootY);
    addBoxPart(w25TsRock, 2.8, w25StepH, 0.66, w25StX, w25FootY + w25StepH * 0.5, w25StepZ);
  }
  for (const w25Side of [-1, 1]) {
    addBoxPart(w25TsRock, 0.34, 0.92, 2.55, w25StX + w25Side * 1.56, w25StY + 0.42, w25StZ + 3.4);
    addW3GroundedPost(w25TsRock, 0.30, 0.30, w25StY + 1.55, w25StY + 0.72, w25StX + w25Side * 2.15, w25StZ + 1.65);
  }
  // White-stone winged Trường Sơn commemorative stele (Bia Di Tích) + red-ochre header plaque + gold star emblem + stone incense urn
  pushW25TsBox(2.4, 0.34, 1.05, w25StX, w25StY + 0.89, w25StZ - 0.65, '#dcd9ce');
  pushW25TsBox(1.55, 2.65, 0.42, w25StX, w25StY + 2.38, w25StZ - 0.65, '#eceae0');
  pushW25TsBox(1.68, 0.46, 0.46, w25StX, w25StY + 3.68, w25StZ - 0.65, '#b82a20');
  pushW25TsBox(0.34, 0.34, 0.48, w25StX, w25StY + 3.68, w25StZ - 0.65, '#e6b83a');
  for (const w25Side of [-1, 1]) {
    pushW25TsBox(0.72, 1.55, 0.34, w25StX + w25Side * 1.12, w25StY + 1.82, w25StZ - 0.65, '#d6d2c6');
  }
  addCylPart(w25TsRock, 0.28, 0.22, 0.44, 6, w25StX, w25StY + 0.94, w25StZ + 0.55);
  addWave3Mesh(group, w25TsRock, wetKarstMat);
  addWave3Mesh(group, w25TsColored, trailMat);

  group.add(
    new THREE.Mesh(mergeNormalized(rockParts), wetKarstMat),
    new THREE.Mesh(mergeNormalized(waterParts), cascadeMat),
    new THREE.Mesh(mergeNormalized(foamParts), foamMat),
    new THREE.Mesh(mergeNormalized(bridgeWoodParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(bridgeCableParts), cableMat),
    new THREE.Mesh(mergeNormalized(trailColoredParts), trailMat),
    new THREE.Mesh(mergeNormalized(tsCanopyTrunkParts), ctx.materials.bark),
    new THREE.Mesh(mergeNormalized(tsCanopyLeafParts), tsForestLeafMat),
    palmInst,
    mistInst,
    shaftInst,
    localRainInst
  );
  ctx.scene.add(group);
  return group;
}
