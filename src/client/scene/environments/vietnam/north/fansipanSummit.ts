import * as THREE from 'three';
import {
  VietnamBuilderContext,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createGableRoofGeometry,
  createHaLongKarstGeometry,
  createHueImperialHipRoofGeometry,
  createIncenseSmokeSystem,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createRibbedLanternShellGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial,
  mergeNormalized,
  mulberry32
} from '../vietnamGeometryHelpers';
import {
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createCarvedDragonBalustradeParts,
  createCarvedTurtleSteleParts,
  createDongSonDrum3DParts,
  createGuardianBeastParts,
  createPiercedBalustradeParts,
  createRealisticAncientBanyanParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createSignagePlaqueMesh,
  createSmoothTaperedTubeGeometry,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createKhauCutGableParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  createMergedMesh,
  registerAnimatedUniform,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import { buildThangLongCitadelComplex } from '../thangLongCitadelBuilder';
import {
  registerUniform,
  addIncenseSmoke,
  addWavingFlagMat,
  addMergedMesh,
  makeBox,
  makeCylinder,
  addPortalVoussoirsAndDoors
} from './helpers';



export /**
 * Creates swirling ethereal summit cloud mist ShaderMaterial for Fansipan.
 */
function createSummitMistMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = {
    uTime: { value: 0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float ang = uv.x * 6.2831853;
        pos.y += sin(ang * 3.0 + uTime * 0.45) * 0.42 + cos(ang * 5.0 - uTime * 0.3) * 0.24;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float ang = vUv.x * 6.2831853;
        float drift1 = sin(ang * 3.0 - uTime * 0.35 + vUv.y * 2.5);
        float drift2 = cos(ang * 5.0 + uTime * 0.24 - vUv.y * 3.2);
        float drift3 = sin(ang * 9.0 - uTime * 0.48 + 1.4);
        float wisp = 0.52 + 0.26 * drift1 + 0.16 * drift2 + 0.08 * drift3;

        float edgeFade = smoothstep(0.0, 0.38, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float alpha = clamp(wisp * edgeFade * 0.38, 0.0, 0.44);
        vec3 mistCol = mix(vec3(0.86, 0.91, 0.96), vec3(1.0, 0.98, 0.94), 0.35 + 0.25 * drift1);

        gl_FragColor = vec4(mistCol, alpha);
      }
    `
  });

  return { material, uniforms };
}


export /**
 * 3. Đỉnh Fansipan — Nóc Nhà Đông Dương at (400, -330).
 * Expanded 34x32m multi-level sanctuary, 21.5m Đại Tượng Phật A Di Đà (7.5m chapel pedestal + 14.0m bronze Buddha),
 * 25.0m Summit Flagpole (6.5x4.3m flag), Kim Sơn Bảo Thắng Pagoda, 18.0m 11-story Bảo Tháp Stupa,
 * Vọng Lĩnh Cao Đài Bell Tower, "FANSIPAN 3.143m" plaques, and alpine red rhododendron shrubs.
 */
function buildFansipanSummit(
  ctx: VietnamBuilderContext,
  stainlessMat: THREE.MeshStandardMaterial,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): void {
  const cx = 412;
  const cz = -360;
  const yBase = ctx.getHeight(cx, cz);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 34.0 });

  const group = new THREE.Group();
  group.name = 'FansipanSummitComplex';

  // Monumental cast dark-oxidized bronze (ref 08b & 75: clean deep bronze without stretched white verdigris stripes!)
  const darkBuddhaBronzeMat =
    ctx.materialLib?.getOrCreateStandard({
      color: '#2b241d',
      roughness: 0.44,
      metalness: 0.72
    }) ??
    ctx.materials.bronzePatina ??
    ctx.materials.bronze;
  const warmRedBuddhaBronzeMat = ctx.materials.bronze;
  const alpineLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  const alpineBarkParts: THREE.BufferGeometry[] = [];

  const graniteParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const stainlessParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const buddhaBronzeParts: THREE.BufferGeometry[] = [];
  const warmRedBuddhaParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const rhodoLeafParts: THREE.BufferGeometry[] = [];
  const rhodoFlowerParts: THREE.BufferGeometry[] = [];
  const smokeSources: Array<{ x: number; y: number; z: number; scale?: number }> = [];

  // 1. Grand Multi-Level Granite Sanctuary Deck (34m x 32m, skirted -9.0m into summit crown)
  const deckW = 34.0;
  const deckD = 32.0;
  const halfW = deckW * 0.5; // 17.0
  const halfD = deckD * 0.5; // 16.0
  const deckTopY = yBase + 0.85;
  const skirtBot = yBase - 9.0;
  const deckH = deckTopY - skirtBot;

  stoneParts.push(makeBox(deckW, deckH, deckD, cx, skirtBot + deckH * 0.5, cz));
  graniteParts.push(makeBox(deckW + 1.6, 6.8, deckD + 1.6, cx, yBase - 5.6, cz));

  // Upper Rear Sacred Terrace (+1.0m step-up for Buddha, Pagoda & 11-Story Stupa, z in [cz-16, cz+0.5])
  const upperDeckY = deckTopY + 1.0;
  stoneParts.push(makeBox(deckW - 0.6, 1.0, 16.5, cx, deckTopY + 0.5, cz - 7.75));
  // Broad central transition steps between front plaza and upper sanctuary terrace
  for (let s = 0; s < 4; s++) {
    graniteParts.push(makeBox(7.2, 0.25 + s * 0.25, 0.55, cx, deckTopY + (0.25 + s * 0.25) * 0.5, cz + 2.1 - s * 0.45));
  }

  // Connected `lotus_stone` perimeter balustrades around 34m x 32m sanctuary
  const balW = halfW - 0.4;
  const balD = halfD - 0.4;
  stoneParts.push(
    ...createPiercedBalustradeParts(cx - balW, cz - balD, cx + balW, cz - balD, upperDeckY, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(cx - balW, cz - balD, cx - balW, cz + 0.4, upperDeckY, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(cx + balW, cz - balD, cx + balW, cz + 0.4, upperDeckY, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(cx - balW, cz + 0.4, cx - balW, cz + balD, deckTopY, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(cx + balW, cz + 0.4, cx + balW, cz + balD, deckTopY, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(cx - balW, cz + balD, cx - 3.0, cz + balD, deckTopY, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(cx + 3.0, cz + balD, cx + balW, cz + balD, deckTopY, 1.05, 'lotus_stone')
  );

  // South approach granite stairs descending -9m skirted
  for (let s = 0; s < 8; s++) {
    const sz = cz + halfD + 0.4 + s * 0.85;
    const sy = deckTopY - 0.16 - s * 0.28;
    const h = sy - skirtBot;
    graniteParts.push(makeBox(5.8, h, 0.94, cx, skirtBot + h * 0.5, sz));
  }

  // 2. Rugged granite cliff crags & authentic Hoàng Liên Sơn alpine flora (ref 08b & 74):
  //    Botanical leafAtlas crimson Đỗ Quyên cổ thụ (alpine rhododendron), towering Thiết Sam / Pơ Mu cloud-forest pines,
  //    & alpine Trúc Lùn dwarf bamboo blanketing the summit slopes (replaces smooth rock-blob spheres!)
  const rand = mulberry32(314302);
  const fspUp = new THREE.Vector3(0, 1, 0);
  const fspDir = new THREE.Vector3();
  const fspQuat = new THREE.Quaternion();

  const paintCard = (geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const c = new THREE.Color(hex);
    const cnt = geo.attributes.position.count;
    const cols = new Float32Array(cnt * 3);
    for (let vi = 0; vi < cnt; vi++) {
      cols[vi * 3] = c.r;
      cols[vi * 3 + 1] = c.g;
      cols[vi * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return geo;
  };

  const addAlpineSpray = (
    sx: number,
    sy: number,
    sz: number,
    w: number,
    h: number,
    hex: string,
    yaw: number,
    pitch = 0.16
  ) => {
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.30 + pitch);
      card.rotateY(yaw + (k * Math.PI) / 3 + (rand() - 0.5) * 0.25);
      card.rotateZ((rand() - 0.5) * 0.20);
      card.translate(sx, sy, sz);
      rhodoLeafParts.push(paintCard(card, hex));
    }
  };

  const addAlpinePine = (px: number, pz: number, sc: number, isRhodoTree = false) => {
    const py = ctx.getHeight(px, pz) - 0.85;
    const trunkH = (isRhodoTree ? 3.8 : 9.6) * sc;
    const baseR = (isRhodoTree ? 0.19 : 0.34) * sc;
    const leanX = (rand() - 0.5) * (isRhodoTree ? 0.9 : 0.65) * sc;
    const leanZ = (rand() - 0.5) * (isRhodoTree ? 0.9 : 0.65) * sc;
    const trunk = new THREE.CylinderGeometry(baseR * 0.45, baseR, trunkH, 6);
    fspDir.set(leanX, trunkH, leanZ).normalize();
    fspQuat.setFromUnitVectors(fspUp, fspDir);
    trunk.applyQuaternion(fspQuat);
    trunk.translate(px + leanX * 0.5, py + trunkH * 0.5, pz + leanZ * 0.5);
    alpineBarkParts.push(trunk);

    if (isRhodoTree) {
      // Twisted Hoàng Liên Sơn Red Rhododendron (*Đỗ quyên cổ thụ*) with vibrant crimson-rose blooms
      const crownX = px + leanX;
      const crownY = py + trunkH * 0.92;
      const crownZ = pz + leanZ;
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + rand() * 0.5;
        const bLen = (1.85 + rand() * 0.7) * sc;
        const bRise = (1.15 + rand() * 0.55) * sc;
        const bx = Math.cos(ba) * bLen;
        const bz = Math.sin(ba) * bLen;
        const bSeg = new THREE.CylinderGeometry(baseR * 0.24, baseR * 0.48, Math.hypot(bx, bRise, bz), 5);
        fspDir.set(bx, bRise, bz).normalize();
        fspQuat.setFromUnitVectors(fspUp, fspDir);
        bSeg.applyQuaternion(fspQuat);
        bSeg.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
        alpineBarkParts.push(bSeg);
        addAlpineSpray(crownX + bx, crownY + bRise, crownZ + bz, 2.2 * sc, 1.55 * sc, b % 2 === 0 ? '#244b24' : '#2e5c2b', ba);
        addAlpineSpray(crownX + bx * 0.92, crownY + bRise + 0.35 * sc, crownZ + bz * 0.92, 1.45 * sc, 1.05 * sc, b % 2 === 0 ? '#c92a38' : '#df4954', ba + 0.6);
      }
      addAlpineSpray(crownX, crownY + 1.5 * sc, crownZ, 2.4 * sc, 1.55 * sc, '#d63340', rand() * Math.PI);
    } else {
      // Tiered highland Fansipan cloud-forest Thiết Sam / Pơ Mu conifer (4 lush fanning tiers)
      const pinePalette = ['#1d4222', '#265229', '#2f6130', '#386c34'];
      for (let tier = 0; tier < 4; tier++) {
        const tf = tier / 3;
        const ty = py + trunkH * (0.46 + tf * 0.56);
        const rad = THREE.MathUtils.lerp(3.2, 1.05, tf) * sc;
        const sprays = tier < 3 ? 4 : 2;
        for (let s = 0; s < sprays; s++) {
          const sa = (s / sprays) * Math.PI * 2 + tier * 0.78 + rand() * 0.3;
          const sx = px + leanX * (0.46 + tf * 0.54) + Math.cos(sa) * rad * 0.65;
          const sz = pz + leanZ * (0.46 + tf * 0.54) + Math.sin(sa) * rad * 0.65;
          addAlpineSpray(sx, ty, sz, rad * 1.42, rad * 0.78, pinePalette[(tier + s) % pinePalette.length], sa, 0.24);
        }
      }
      addAlpineSpray(px + leanX, py + trunkH * 1.06, pz + leanZ, 2.2 * sc, 1.85 * sc, '#2d5c2d', rand() * Math.PI, 0.08);
    }
  };

  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const rad = 21.5 + rand() * 7.2;
    const rx = cx + Math.cos(ang) * rad;
    const rz = cz + Math.sin(ang) * rad;
    const ry = ctx.getHeight(rx, rz);
    const sx = 2.6 + rand() * 2.4;
    const sy = 2.4 + rand() * 2.8;
    const sz = 2.6 + rand() * 2.4;
    const rock = createSculptedRockGeometry(3143 + i * 23, sx, sy, sz, 2);
    rock.rotateY(rand() * Math.PI * 2);
    rock.translate(rx, ry - sy * 0.28, rz);
    graniteParts.push(rock);

    // Botanical alpine Red Rhododendron (*hoa đỗ quyên*) & dwarf bamboo (*trúc lùn*) clinging to granite crags
    const shX = rx - Math.cos(ang) * 1.35;
    const shZ = rz - Math.sin(ang) * 1.35;
    const shY = Math.max(ry, yBase - 4.2);
    addAlpineSpray(shX, shY + 0.75, shZ, 2.35 + rand() * 0.9, 1.55 + rand() * 0.5, i % 3 === 0 ? '#2b5928' : '#356630', ang);
    if (i % 2 === 0) {
      addAlpineSpray(shX, shY + 1.25, shZ, 1.45 + rand() * 0.5, 1.05 + rand() * 0.35, i % 4 === 0 ? '#cf2b3b' : '#e04856', ang + 0.8);
    }
  }

  // 34 Hoàng Liên Sơn cloud-forest pines & twisted alpine Rhododendron trees blanketing summit ridges
  // (keeps SW camera sightline cone around (382, -324) -> (409, -363) completely open while screening distant flat sea on the West!)
  const fansipanForestSpecs: Array<[number, number, number, boolean]> = [
    // West & NW cloud-forest pine ridge behind/left of Đại Tượng Phật (replaces flat blue sea on left!)
    [cx - 24.5, cz - 14.0, 1.55, false],
    [cx - 28.0, cz - 22.0, 1.72, false],
    [cx - 32.0, cz - 11.0, 1.85, false],
    [cx - 35.5, cz - 20.0, 1.98, false],
    [cx - 27.0, cz - 3.5, 1.48, false],
    [cx - 34.5, cz - 2.0, 1.76, false],
    [cx - 40.0, cz - 12.0, 2.15, false],
    [cx - 42.0, cz - 24.0, 2.20, false],
    [cx - 31.0, cz + 6.5, 1.32, true],
    [cx - 26.5, cz + 11.0, 1.18, true],
    [cx - 36.5, cz + 7.5, 1.64, false],
    [cx - 22.0, cz - 25.0, 1.58, false],
    [cx - 14.0, cz - 26.5, 1.46, false],
    [cx - 5.0, cz - 26.0, 1.42, false],
    // North & NE alpine ridge behind Bảo Tháp & Chùa Kim Sơn Bảo Thắng
    [cx + 6.0, cz - 25.5, 1.48, false],
    [cx + 16.0, cz - 24.0, 1.54, false],
    [cx + 24.5, cz - 19.5, 1.62, false],
    [cx + 27.0, cz - 9.0, 1.56, false],
    [cx + 28.5, cz + 2.5, 1.45, false],
    [cx + 25.0, cz + 12.5, 1.24, true],
    [cx + 32.0, cz - 16.0, 1.82, false],
    [cx + 34.0, cz - 4.0, 1.76, false],
    [cx + 31.5, cz + 9.5, 1.58, false],
    // Near-perimeter twisted flowering Đỗ Quyên cổ thụ flanking left & right granite crags
    [cx - 22.5, cz + 1.5, 1.08, true],
    [cx - 21.5, cz - 8.0, 1.12, true],
    [cx + 21.5, cz - 14.0, 1.15, true],
    [cx + 22.5, cz - 2.0, 1.06, true],
    [cx + 19.0, cz + 18.5, 1.05, true],
    [cx + 11.0, cz + 21.5, 1.18, false],
    [cx + 3.5, cz + 23.0, 1.10, true],
    // Outer SW lower-slope pines flanking foreground edges nicely without blocking camera
    [cx - 36.0, cz + 18.0, 1.45, false],
    [cx - 29.0, cz + 22.5, 1.12, true],
    [cx + 24.0, cz + 22.5, 1.38, false],
    [cx + 16.5, cz + 26.0, 1.44, false]
  ];
  for (const [tx, tz, sc, isRhodo] of fansipanForestSpecs) {
    addAlpinePine(tx, tz, sc, isRhodo);
  }

  // 3. FIX FSP-01: Authentic Brushed Stainless Fansipan 3.143m Pyramid Monument (r=0.82m, h=1.75m)
  //    anchored naturally on a sculpted dark granite summit boulder outcrop (replacing oversized 5.5m hex plinth!)
  const pyrX = cx - 6.8;
  const pyrZ = cz + 8.5;
  const summitBoulder = createSculptedRockGeometry(3143, 2.2, 1.15, 1.95, 2);
  summitBoulder.translate(pyrX, deckTopY + 0.45, pyrZ);
  graniteParts.push(summitBoulder);
  const pyrBaseY = deckTopY + 1.15;
  const pyrH = 1.75;
  const pyramid = new THREE.ConeGeometry(0.82, pyrH, 3);
  pyramid.translate(pyrX, pyrBaseY + pyrH * 0.5, pyrZ);
  stainlessParts.push(pyramid);

  // Compact brushed plaques seated cleanly on the 3 sloped stainless pyramid faces
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 3;
    const plaque = createSignagePlaqueMesh(
      {
        text: 'FANSIPAN 3.143m',
        subText: 'NÓC NHÀ ĐÔNG DƯƠNG',
        style: 'stone',
        width: 0.56,
        height: 0.42,
        depth: 0.03
      },
      ctx
    );
    plaque.name = `Fansipan3143Plaque_${i + 1}`;
    plaque.position.set(pyrX + Math.sin(ang) * 0.28, pyrBaseY + 0.64, pyrZ + Math.cos(ang) * 0.28);
    plaque.rotation.set(0, ang, 0);
    plaque.rotateX(-0.26);
    group.add(plaque);
  }

  // 4. TRUE 1:1 21.5m-TALL Đại Tượng Phật A Di Đà at (cx - 8.5, cz - 8.5)
  //    Octagonal dark-bronze 2-tier Trần-dynasty pedestal with 8 warm red-bronze relief panels
  //    + 14.0m split-tone bronze Amitabha Buddha (NO gold halo!) + twin bronze cranes + 4 bronze guardians
  const bX = cx - 8.5;
  const bZ = cz - 8.5;
  const bBaseY = upperDeckY;
  const bOctRot = Math.PI / 8;

  // Stepped octagonal granite plaza foundation (2.0m) + front granite steps
  graniteParts.push(makeCylinder(6.6, 7.1, 1.15, 8, bX, bBaseY + 0.575, bZ, 0, 0, bOctRot));
  stoneParts.push(makeCylinder(5.9, 6.25, 0.85, 8, bX, bBaseY + 1.575, bZ, 0, 0, bOctRot));
  for (let s = 0; s < 5; s++) {
    graniteParts.push(
      makeBox(4.0, 0.40 + s * 0.40, 0.54, bX, bBaseY + (0.40 + s * 0.40) * 0.5, bZ + 7.2 - s * 0.46)
    );
  }

  // Octagonal dark-bronze 2-tier pedestal (Tier 1 chapel drum 3.2m + Tier 2 Trần relief plinth 2.3m = 7.5m total)
  const chapY = bBaseY + 2.0;
  const chapH = 3.2;
  buddhaBronzeParts.push(makeCylinder(5.40, 5.65, chapH, 8, bX, chapY + chapH * 0.5, bZ, 0, 0, bOctRot));
  // Arched South chapel sanctuary doorway recessed into the South octagonal face (+Z)
  const chapApothem = 5.52 * Math.cos(Math.PI / 8);
  const chapFront = createArchedWallGeometry(3.6, chapH, 0.85, 2.35, 2.65);
  chapFront.translate(bX, chapY, bZ + chapApothem);
  stoneParts.push(chapFront);
  voidParts.push(makeBox(2.25, 2.55, 0.42, bX, chapY + 1.28, bZ + chapApothem - 0.16));
  const chapelLight = new THREE.PointLight('#ffbf62', 1.6, 12, 1.5);
  chapelLight.position.set(bX, chapY + 1.75, bZ + chapApothem + 0.4);
  group.add(chapelLight);

  // Stepped dark-bronze Trần-style octagonal cornice + Tier 2 octagonal pedestal with 8 warm red-bronze relief panels
  const tier2PedY = chapY + chapH; // bBaseY + 5.2m
  buddhaBronzeParts.push(makeCylinder(5.72, 5.55, 0.34, 8, bX, tier2PedY + 0.17, bZ, 0, 0, bOctRot));
  const tier2H = 1.65;
  const tier2BotR = 5.22;
  const tier2TopR = 4.92;
  buddhaBronzeParts.push(
    makeCylinder(tier2TopR, tier2BotR, tier2H, 8, bX, tier2PedY + 0.34 + tier2H * 0.5, bZ, 0, 0, bOctRot)
  );
  const tier2Apothem = ((tier2BotR + tier2TopR) * 0.5) * Math.cos(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = bX + Math.sin(a) * (tier2Apothem + 0.06);
    const rz = bZ + Math.cos(a) * (tier2Apothem + 0.06);
    const ry = tier2PedY + 0.34 + tier2H * 0.5;
    // Warm red-bronze Trần-dynasty relief panel + sculpted central dragon/lotus boss on each of 8 faces
    const panel = makeBox(2.85, 1.24, 0.12, 0, 0, 0);
    panel.rotateY(a);
    panel.translate(rx, ry, rz);
    warmRedBuddhaParts.push(panel);
    const boss = new THREE.TorusGeometry(0.40, 0.075, 5, 8);
    boss.rotateY(a);
    boss.translate(bX + Math.sin(a) * (tier2Apothem + 0.14), ry, bZ + Math.cos(a) * (tier2Apothem + 0.14));
    warmRedBuddhaParts.push(boss);
  }
  // Plump rounded dark-bronze lower lotus petal collar directly supporting the 14.0m Amitabha Buddha
  const lotusCollarY = tier2PedY + 0.34 + tier2H; // bBaseY + 7.19m
  buddhaBronzeParts.push(makeCylinder(4.65, 5.05, 0.42, 16, bX, lotusCollarY + 0.21, bZ));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const pet = new THREE.SphereGeometry(0.68, 7, 5);
    pet.scale(0.95, 1.25, 0.44);
    pet.rotateX(0.45);
    pet.rotateY(a);
    pet.translate(bX + Math.sin(a) * 4.78, lotusCollarY + 0.38, bZ + Math.cos(a) * 4.78);
    buddhaBronzeParts.push(pet);
  }

  // 14.0m-tall sculpted bronze Amitabha Buddha (skipHalo: true — NO giant gold halo!)
  // Split bronze tones: dark antique bronze for robe & outer petals vs warm reddish-gold bronze for inner petals/chest/hands/face
  const buddhaSeatY = bBaseY + 7.5;
  const bScale = 5.05;
  const bRotY = 0.18;
  const amitabha = createSculptedDeityParts(bX, buddhaSeatY, bZ, bRotY, bScale, 'amitabha', { skipHalo: true });
  buddhaBronzeParts.push(...amitabha.bodyParts);
  warmRedBuddhaParts.push(...amitabha.accentParts);

  // Warm reddish-gold bronze face glow, chest *chữ Vạn 卍*, and meditation mudra hands
  const warmAccents: THREE.BufferGeometry[] = [];
  const faceMask = new THREE.SphereGeometry(0.285 * bScale, 8, 6, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.18, Math.PI * 0.68);
  faceMask.scale(0.95, 1.08, 0.98);
  faceMask.rotateY(Math.PI * 0.5);
  faceMask.translate(0, (0.58 + 1.84) * bScale, 0.06 * bScale);
  warmAccents.push(faceMask);
  // FIX FSP-02: Authentic refined flush chest *chữ Vạn 卍* emblem (0.62m instead of protruding 1.62m box!)
  const chestY = (0.58 + 1.08) * bScale;
  const chestZ = 0.45 * bScale;
  const swS = bScale * 0.40;
  warmAccents.push(
    makeBox(0.32 * swS, 0.042 * swS, 0.03 * swS, 0, chestY, chestZ),
    makeBox(0.042 * swS, 0.32 * swS, 0.03 * swS, 0, chestY, chestZ),
    makeBox(0.16 * swS, 0.04 * swS, 0.03 * swS, 0.08 * swS, chestY + 0.14 * swS, chestZ),
    makeBox(0.16 * swS, 0.04 * swS, 0.03 * swS, -0.08 * swS, chestY - 0.14 * swS, chestZ),
    makeBox(0.04 * swS, 0.16 * swS, 0.03 * swS, -0.14 * swS, chestY + 0.08 * swS, chestZ),
    makeBox(0.04 * swS, 0.16 * swS, 0.03 * swS, 0.14 * swS, chestY - 0.08 * swS, chestZ)
  );
  // Warm red-bronze cupped meditation hands (*ấn thiền định*)
  const mudraHands = new THREE.SphereGeometry(0.22 * bScale, 8, 6);
  mudraHands.scale(1.35, 0.58, 0.95);
  mudraHands.translate(0, (0.58 + 0.58) * bScale, 0.42 * bScale);
  warmAccents.push(mudraHands);
  for (const g of warmAccents) {
    g.rotateY(bRotY);
    g.translate(bX, buddhaSeatY, bZ);
    warmRedBuddhaParts.push(g);
  }

  // Monumental bronze censer + Twin bronze cranes on tortoises (*Hạc chầu quy*) + 4 dark-bronze Guardian Statues
  const fanCenser = createBronzeIncenseTripodParts(bX, bBaseY, bZ + 8.3, 1.25);
  stoneParts.push(...fanCenser.limestoneParts);
  bronzeParts.push(...fanCenser.bronzeParts);
  goldParts.push(...fanCenser.goldParts);
  smokeSources.push({ x: bX, y: fanCenser.smokeY, z: bZ + 8.3, scale: 1.25 });

  for (const side of [-1, 1]) {
    bronzeParts.push(
      ...createBronzeCraneOnTortoiseParts(bX + side * 3.1, bBaseY, bZ + 7.6, side > 0 ? -0.32 : 0.32, 1.38)
    );
  }
  for (const gx of [-1, 1]) {
    for (const gz of [-1, 1]) {
      const px = bX + gx * 6.4;
      const pz = bZ + gz * 6.2;
      const gRot = Math.atan2(gx, gz);
      graniteParts.push(makeCylinder(0.85, 0.98, 0.92, 8, px, bBaseY + 0.46, pz));
      buddhaBronzeParts.push(...createGuardianBeastParts(px, bBaseY + 0.92, pz, gRot, 1.55, 'dvarapala'));
    }
  }

  // 5. AUTHENTIC Kim Sơn Bảo Thắng Summit Pagoda at (cx + 1.5, cz - 7.5):
  //    Raw dark ironwood (NO crimson lacquer / bright gold!) + cut grey-blue stone perimeter wall
  //    + stone circular-arch gate with stepped stone roof + orange-red terracotta roofs
  const pagX = cx + 1.5;
  const pagZ = cz - 7.5;
  const pagBaseY = upperDeckY;
  graniteParts.push(makeBox(8.4, 0.72, 8.4, pagX, pagBaseY + 0.36, pagZ));
  stoneParts.push(makeBox(7.2, 0.68, 7.2, pagX, pagBaseY + 1.06, pagZ));
  for (let s = 0; s < 4; s++) {
    graniteParts.push(makeBox(3.2, 0.34, 0.55, pagX, pagBaseY + 0.17 + s * 0.32, pagZ + 4.45 - s * 0.42));
  }

  // Cut grey-blue stone perimeter precinct wall + circular-arch stone gate with stepped stone roof on South
  const wallHalf = 4.95;
  const pWallH = 2.05;
  graniteParts.push(
    makeBox(wallHalf * 2 + 0.45, pWallH, 0.48, pagX, pagBaseY + pWallH * 0.5, pagZ - wallHalf),
    makeBox(0.48, pWallH, wallHalf * 2, pagX - wallHalf, pagBaseY + pWallH * 0.5, pagZ),
    makeBox(0.48, pWallH, wallHalf * 2, pagX + wallHalf, pagBaseY + pWallH * 0.5, pagZ),
    makeBox(2.9, pWallH, 0.48, pagX - 3.5, pagBaseY + pWallH * 0.5, pagZ + wallHalf),
    makeBox(2.9, pWallH, 0.48, pagX + 3.5, pagBaseY + pWallH * 0.5, pagZ + wallHalf)
  );
  // Stone circular-arch gate centered at South entry (pagZ + wallHalf) + 2-tier stepped stone roof
  const sGateWall = createArchedWallGeometry(4.2, 3.25, 0.78, 2.25, 2.55);
  sGateWall.translate(pagX, pagBaseY, pagZ + wallHalf);
  graniteParts.push(sGateWall);
  stoneParts.push(
    makeBox(4.85, 0.28, 1.35, pagX, pagBaseY + 3.35, pagZ + wallHalf),
    makeBox(4.15, 0.28, 1.12, pagX, pagBaseY + 3.63, pagZ + wallHalf),
    makeBox(3.35, 0.26, 0.90, pagX, pagBaseY + 3.90, pagZ + wallHalf),
    makeBox(2.45, 0.24, 0.68, pagX, pagBaseY + 4.15, pagZ + wallHalf)
  );

  const pagFloorY = pagBaseY + 1.40;
  const t1H = 3.45;
  for (const ox of [-2.45, 0, 2.45]) {
    for (const oz of [-2.45, 0, 2.45]) {
      if (ox === 0 && oz === 0) continue;
      if (ox === 0 && oz > 0) continue; // keep open front doorway clear
      woodParts.push(makeCylinder(0.17, 0.20, t1H, 8, pagX + ox, pagFloorY + t1H * 0.5, pagZ + oz));
      stoneParts.push(makeCylinder(0.26, 0.30, 0.22, 8, pagX + ox, pagFloorY + 0.11, pagZ + oz));
    }
  }
  // Raw dark ironwood carved walls, open swinging doors, rafters & interior altar
  woodParts.push(makeBox(0.28, t1H * 0.86, 4.4, pagX - 2.15, pagFloorY + t1H * 0.43, pagZ));
  woodParts.push(makeBox(0.28, t1H * 0.86, 4.4, pagX + 2.15, pagFloorY + t1H * 0.43, pagZ));
  woodParts.push(makeBox(4.5, t1H * 0.86, 0.28, pagX, pagFloorY + t1H * 0.43, pagZ - 2.15));
  for (const side of [-1, 1]) {
    woodParts.push(makeBox(0.95, t1H * 0.80, 0.20, pagX + side * 1.65, pagFloorY + t1H * 0.40, pagZ + 2.15));
    woodParts.push(
      makeBox(0.76, t1H * 0.74, 0.12, pagX + side * 0.92, pagFloorY + t1H * 0.37, pagZ + 2.46, side * -0.58)
    );
    lanternParts.push(
      createRibbedLanternShellGeometry(0.20, 0.30, 8, 5).translate(pagX + side * 2.45, pagFloorY + t1H - 0.48, pagZ + 2.75)
    );
    lanternCoreParts.push(
      createLanternCoreGeometry(0.12, 0.19).translate(pagX + side * 2.45, pagFloorY + t1H - 0.48, pagZ + 2.75)
    );
  }
  woodParts.push(makeBox(2.4, 0.92, 0.95, pagX, pagFloorY + 0.46, pagZ - 1.25));
  // Thượng Điện Tam Bảo Interior inside Chùa Kim Sơn Bảo Thắng (ref 121_chua_viet_nam_chinh_dien_tam_bao.jpg):
  // 3 Seated Golden Tam Thế Phật statues, sculpted Nine-Dragon Birth Shrine (*Tòa Cửu Long*), gilded *Cửa Võng* valance & bronze bell/wooden fish!
  for (const bxOff of [-0.72, 0.0, 0.72]) {
    goldParts.push(
      makeCylinder(0.22, 0.28, 0.16, 8, pagX + bxOff, pagFloorY + 1.00, pagZ - 1.25),
      new THREE.ConeGeometry(0.18, 0.52, 7).translate(pagX + bxOff, pagFloorY + 1.34, pagZ - 1.25),
      new THREE.SphereGeometry(0.10, 6, 5).translate(pagX + bxOff, pagFloorY + 1.66, pagZ - 1.25)
    );
  }
  const cuuLongRing = new THREE.TorusGeometry(0.32, 0.055, 5, 8, Math.PI * 1.35);
  cuuLongRing.translate(pagX, pagFloorY + 1.22, pagZ - 0.55);
  goldParts.push(cuuLongRing, makeBox(2.2, 0.36, 0.08, pagX, pagFloorY + t1H - 0.42, pagZ + 1.95));
  woodParts.push(makeBox(5.5, 0.26, 5.5, pagX, pagFloorY + t1H - 0.06, pagZ));

  const pagRoof1 = createVietnameseCurvedRoofGeometry(8.4, 8.4, 4.6, 4.6, 1.95, 0.40);
  pagRoof1.translate(pagX, pagFloorY + t1H + 0.02, pagZ);
  roofParts.push(pagRoof1);

  const t2Y = pagFloorY + t1H + 1.45;
  const t2H = 2.35;
  for (const ox of [-1.45, 1.45]) {
    for (const oz of [-1.45, 1.45]) {
      woodParts.push(makeCylinder(0.13, 0.15, t2H, 8, pagX + ox, t2Y + t2H * 0.5, pagZ + oz));
    }
  }
  woodParts.push(makeBox(2.4, t2H * 0.84, 2.4, pagX, t2Y + t2H * 0.44, pagZ));
  woodParts.push(makeBox(3.4, 0.22, 3.4, pagX, t2Y + t2H - 0.05, pagZ));

  const pagRoof2 = createHueImperialHipRoofGeometry(5.8, 5.8, 2.2, 0.36, 2.25, 0.36, 8, 5, false);
  pagRoof2.translate(pagX, t2Y + t2H + 0.02, pagZ);
  roofParts.push(pagRoof2);

  // Weathered grey-stone / terracotta Trần-dynasty ridge beam & finials seated flush on flat hip ridge
  stoneParts.push(makeBox(2.35, 0.20, 0.24, pagX, t2Y + t2H + 2.30, pagZ));
  const pagFinials = createRoofFinialSetParts(pagX, t2Y + t2H + 2.35, pagZ, 2.15, 0, 0.58, false);
  stoneParts.push(...pagFinials.mainParts, ...pagFinials.goldParts);

  // FIX FSP-03: Flanking Tả Vu & Hữu Vu side cloister wings expanding Chùa Kim Sơn Bảo Thắng into authentic chữ Công monastery complex (ref 08b!)
  for (const wSide of [-1, 1]) {
    const wx = pagX + wSide * 5.65;
    const wz = pagZ + 1.2;
    stoneParts.push(makeBox(3.4, 0.72, 7.6, wx, pagFloorY - 0.36, wz));
    woodParts.push(makeBox(2.8, 2.65, 6.8, wx, pagFloorY + 1.32, wz));
    for (const wzp of [-2.8, 0.0, 2.8]) {
      woodParts.push(makeCylinder(0.12, 0.14, 2.75, 6, wx - wSide * 1.45, pagFloorY + 1.38, wz + wzp));
    }
    const wingRoof = createVietnameseCurvedRoofGeometry(4.4, 8.6, 1.4, 5.2, 1.65, 0.36);
    wingRoof.translate(wx, pagFloorY + 2.68, wz);
    roofParts.push(wingRoof);
  }

  // 6. 11-Story OCTAGONAL Grey-Stone Bảo Tháp Stupa (18.0m tall) at (cx + 10.5, cz - 8.5)
  //    topped with a gleaming GOLDEN lotus-bud spire!
  const stuX = cx + 10.5;
  const stuZ = cz - 8.5;
  // FIX FSP-04: Authentic 11-Tier SQUARE Grey-Blue Stone Bảo Tháp (4-sided rotated PI/4 with thin crisp stone eaves per ref 74!)
  const stuBaseY = upperDeckY;
  graniteParts.push(makeBox(4.8, 0.95, 4.8, stuX, stuBaseY + 0.475, stuZ));
  stoneParts.push(makeBox(4.0, 0.85, 4.0, stuX, stuBaseY + 1.375, stuZ));

  let stuCurY = stuBaseY + 1.80;
  for (let tier = 0; tier < 11; tier++) {
    const frac = tier / 10;
    const tierW = THREE.MathUtils.lerp(3.55, 1.42, frac);
    const tierH = THREE.MathUtils.lerp(1.48, 0.98, frac);
    const bodyH = tierH * 0.72;
    const eaveH = tierH * 0.28;

    graniteParts.push(makeBox(tierW, bodyH, tierW, stuX, stuCurY + bodyH * 0.5, stuZ));
    if (tier < 6) {
      const nw = tierW * 0.28;
      const nh = bodyH * 0.64;
      for (let f = 0; f < 4; f++) {
        const fa = (f / 4) * Math.PI * 2;
        const niche = makeBox(nw, nh, 0.08, 0, 0, 0);
        niche.rotateY(fa);
        niche.translate(stuX + Math.sin(fa) * (tierW * 0.5 + 0.01), stuCurY + nh * 0.54, stuZ + Math.cos(fa) * (tierW * 0.5 + 0.01));
        voidParts.push(niche);
      }
    }
    // Crisp thin 4-slope square stone eave skirt & upturned cornice lip
    const eaveR = (tierW * 1.34) / Math.SQRT2;
    const topR = (tierW * 0.96) / Math.SQRT2;
    stoneParts.push(
      makeCylinder(topR, eaveR, eaveH, 4, stuX, stuCurY + bodyH + eaveH * 0.5, stuZ, 0, 0, Math.PI * 0.25)
    );
    stuCurY += tierH;
  }
  // Gleaming GOLDEN lotus-bud spire crowning the 11-tier Bảo Tháp!
  goldParts.push(...createLotusFinialParts(stuX, stuCurY, stuZ, 1.65));
  goldParts.push(makeCylinder(0.08, 0.30, 1.55, 8, stuX, stuCurY + 1.55, stuZ));
  goldParts.push(new THREE.SphereGeometry(0.24, 8, 6).translate(stuX, stuCurY + 2.38, stuZ));
  goldParts.push(new THREE.ConeGeometry(0.18, 0.55, 8).translate(stuX, stuCurY + 2.75, stuZ));

  // 7. Vọng Lĩnh Cao Đài Bell Tower at (cx + 10.0, cz + 4.5) in raw dark ironwood & grey stone
  const bellX = cx + 10.0;
  const bellZ = cz + 4.5;
  const bellBaseY = deckTopY;
  graniteParts.push(makeBox(6.0, 0.85, 6.0, bellX, bellBaseY + 0.425, bellZ));
  const bfY = bellBaseY + 0.85;
  const bt1H = 3.2;
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-2.1, 2.1]) {
      woodParts.push(makeCylinder(0.17, 0.20, bt1H, 8, bellX + ox, bfY + bt1H * 0.5, bellZ + oz));
      stoneParts.push(makeCylinder(0.26, 0.30, 0.24, 8, bellX + ox, bfY + 0.12, bellZ + oz));
    }
  }
  woodParts.push(
    ...createPiercedBalustradeParts(bellX - 2.1, bellZ - 2.1, bellX + 2.1, bellZ - 2.1, bfY + 0.08, 0.76, 'con_tien'),
    ...createPiercedBalustradeParts(bellX - 2.1, bellZ - 2.1, bellX - 2.1, bellZ + 2.1, bfY + 0.08, 0.76, 'con_tien'),
    ...createPiercedBalustradeParts(bellX + 2.1, bellZ - 2.1, bellX + 2.1, bellZ + 2.1, bfY + 0.08, 0.76, 'con_tien')
  );
  // Hanging Đại Hồng Chung bronze bell suspended inside the open chamber
  woodParts.push(makeBox(4.4, 0.26, 0.28, bellX, bfY + bt1H - 0.25, bellZ));
  bronzeParts.push(...createBronzeBellParts(bellX, bfY + 0.95, bellZ, 1.38));

  const btRoof1 = createVietnameseCurvedRoofGeometry(6.8, 6.8, 3.6, 3.6, 1.55, 0.36);
  btRoof1.translate(bellX, bfY + bt1H, bellZ);
  roofParts.push(btRoof1);

  const bt2Y = bfY + bt1H + 1.12;
  const bt2H = 2.05;
  for (const ox of [-1.25, 1.25]) {
    for (const oz of [-1.25, 1.25]) {
      woodParts.push(makeCylinder(0.12, 0.14, bt2H, 8, bellX + ox, bt2Y + bt2H * 0.5, bellZ + oz));
    }
  }
  const btRoof2 = createHueImperialHipRoofGeometry(4.8, 4.8, 1.8, 0.32, 1.85, 0.34, 8, 5, false);
  btRoof2.translate(bellX, bt2Y + bt2H, bellZ);
  roofParts.push(btRoof2);

  stoneParts.push(makeBox(1.95, 0.18, 0.22, bellX, bt2Y + bt2H + 1.89, bellZ));
  const btFinials = createRoofFinialSetParts(bellX, bt2Y + bt2H + 1.93, bellZ, 1.75, 0, 0.52, false);
  stoneParts.push(...btFinials.mainParts, ...btFinials.goldParts);

  // 8. UPGRADED 25.0m Ceremonial Summit Flagpole on SE Quadrant with 6.5m x 4.3m Waving Flag
  const poleX = cx + 11.2;
  const poleZ = cz + 11.8;
  stoneParts.push(makeCylinder(1.85, 2.25, 1.45, 8, poleX, deckTopY + 0.725, poleZ));
  graniteParts.push(makeCylinder(1.25, 1.55, 1.25, 8, poleX, deckTopY + 2.075, poleZ));
  const fPoleBaseY = deckTopY + 2.70;
  const fPoleH = 22.3; // 2.70 + 22.3 = 25.0m total flagpole height!
  bronzeParts.push(makeCylinder(0.32, 0.46, 0.85, 8, poleX, fPoleBaseY + 0.42, poleZ));
  stainlessParts.push(makeCylinder(0.09, 0.22, fPoleH, 8, poleX, fPoleBaseY + fPoleH * 0.5, poleZ));
  goldParts.push(
    makeCylinder(0.015, 0.18, 0.58, 8, poleX, fPoleBaseY + fPoleH + 0.29, poleZ)
  );

  // FIX FSP-05: 5-Color Buddhist Festival Flags, Red Temple Banners & Alpine Reed Tufts flanking Chùa Kim Sơn Bảo Thắng (ref 08b & 74!)
  const fspFlagColors = ['#1e5fa8', '#f2c738', '#cf2b24', '#f4f2ec', '#e66c22'];
  const fspFlagParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const side = i < 5 ? -1 : 1;
    const k = i % 5;
    const fx = pagX + side * (4.6 + k * 0.9);
    const fz = pagZ + 5.8 + k * 1.4;
    woodParts.push(makeCylinder(0.03, 0.04, 3.2, 5, fx, pagBaseY + 1.6, fz));
    const flagPane = makeBox(0.72, 0.56, 0.03, fx + side * 0.36, pagBaseY + 2.85, fz);
    const fc = new THREE.Color(fspFlagColors[k % fspFlagColors.length]);
    const pCnt = flagPane.attributes.position.count;
    const pCol = new Float32Array(pCnt * 3);
    for (let vi = 0; vi < pCnt; vi++) {
      pCol[vi * 3] = fc.r;
      pCol[vi * 3 + 1] = fc.g;
      pCol[vi * 3 + 2] = fc.b;
    }
    flagPane.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    fspFlagParts.push(flagPane);
  }
  const fspFlagMat = ctx.materialLib?.getOrCreateStandard({
    vertexColors: true,
    roughness: 0.82,
    bumpMap: ctx.materials.whitePlaster?.bumpMap ?? ctx.materials.stone?.bumpMap ?? null,
    bumpScale: 0.02
  }) ?? new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    bumpMap: ctx.materials.whitePlaster?.bumpMap ?? ctx.materials.stone?.bumpMap ?? null,
    bumpScale: 0.02
  });
  ctx.extraMaterials.push(fspFlagMat);
  group.add(new THREE.Mesh(mergeNormalized(fspFlagParts), fspFlagMat));

  addMergedMesh(group, graniteParts, ctx.materials.granite, 'FansipanGraniteCrags', true, true, 2.4);
  addMergedMesh(group, stoneParts, ctx.materials.stone, 'FansipanSummitStonePlaza', true, true, 2.4);
  addMergedMesh(group, stainlessParts, stainlessMat, 'Fansipan3143Milestone');
  addMergedMesh(
    group,
    bronzeParts,
    ctx.materials.bronzePatina ?? ctx.materials.bronze,
    'FansipanBronzeTrim'
  );
  addMergedMesh(group, buddhaBronzeParts, darkBuddhaBronzeMat, 'FansipanAmitabhaBuddhaStatue');
  addMergedMesh(group, warmRedBuddhaParts, warmRedBuddhaBronzeMat, 'FansipanBuddhaWarmRedBronze');
  addMergedMesh(group, crimsonParts, ctx.materials.crimsonLacquer, 'FansipanSummitPagoda');
  addMergedMesh(
    group,
    woodParts,
    ctx.materials.darkIronwood ?? ctx.materials.darkWood,
    'FansipanPagodaTimber'
  );
  addMergedMesh(group, roofParts, ctx.materials.terracottaRoof, 'FansipanPagodaRoofs');
  addMergedMesh(group, goldParts, ctx.materials.gold, 'FansipanPagodaGold');
  addMergedMesh(group, voidParts, ctx.materials.darkVoid, 'FansipanChapelVoids', false, false);
  addMergedMesh(group, lanternParts, ctx.materials.lanternSilk, 'FansipanPagodaLanterns', false, false);
  addMergedMesh(
    group,
    lanternCoreParts,
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
    'FansipanPagodaLanternCores',
    false,
    false
  );
  addMergedMesh(group, alpineBarkParts, ctx.materials.bark, 'FansipanAlpineForestTrunks', false, true);
  addMergedMesh(group, rhodoLeafParts, alpineLeafMat, 'FansipanAlpineRhododendronAndPines', false, true);
  if (rhodoFlowerParts.length > 0) {
    addMergedMesh(group, rhodoFlowerParts, alpineLeafMat, 'FansipanRhododendronBlossoms', false, false);
  }

  // Wave 17 Real-Photo Architectural Details for Đỉnh Fansipan (castShadow = false, 0 new materials):
  // 1) 3,143m steel pyramid stepped triangular base plate, 3 corner anchor lugs & SE granite summit photo-step
  // 2) 11-tier Bảo Tháp front stone incense altar table, bronze censer & upturned corner stone acroteria on tiers 0..5
  // 3) Kim Sơn Bảo Thắng Tự circular-arch stone gate ridge lotus finial, twin corner scrolls & flanking stone burners
  const fspW17Stone: THREE.BufferGeometry[] = [];
  const fspW17Bronze: THREE.BufferGeometry[] = [];
  const fspW17Steel: THREE.BufferGeometry[] = [];
  fspW17Steel.push(makeCylinder(0.96, 1.02, 0.14, 3, pyrX, pyrBaseY + 0.05, pyrZ));
  for (let i = 0; i < 3; i++) {
    const ba = (i / 3) * Math.PI * 2;
    fspW17Steel.push(makeCylinder(0.06, 0.07, 0.18, 6, pyrX + Math.sin(ba) * 0.88, pyrBaseY + 0.10, pyrZ + Math.cos(ba) * 0.88));
  }
  fspW17Stone.push(
    makeBox(2.4, 0.34, 1.15, pyrX + 0.4, deckTopY + 0.17, pyrZ + 1.85),
    makeBox(1.85, 0.22, 0.85, pyrX + 0.4, deckTopY + 0.42, pyrZ + 1.65)
  );
  // Bảo Tháp front stone incense altar + bronze incense bowl + corner eave acroteria on tiers 0..5
  fspW17Stone.push(
    makeBox(1.75, 0.78, 0.82, stuX, stuBaseY + 0.39, stuZ + 3.15),
    makeBox(1.92, 0.12, 0.94, stuX, stuBaseY + 0.84, stuZ + 3.15)
  );
  fspW17Bronze.push(makeCylinder(0.28, 0.22, 0.34, 8, stuX, stuBaseY + 1.07, stuZ + 3.15));
  let acY = stuBaseY + 1.80;
  for (let tier = 0; tier < 6; tier++) {
    const frac = tier / 10;
    const tierW = THREE.MathUtils.lerp(3.55, 1.42, frac);
    const tierH = THREE.MathUtils.lerp(1.48, 0.98, frac);
    const cOff = tierW * 0.64;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        fspW17Stone.push(new THREE.ConeGeometry(0.11, 0.26, 4).translate(stuX + sx * cOff, acY + tierH * 0.82, stuZ + sz * cOff));
      }
    }
    acY += tierH;
  }
  // Kim Sơn Bảo Thắng Tự South circular-arch gate ridge finial + twin scrolls + flanking stone courtyard burners
  fspW17Stone.push(
    makeBox(2.35, 0.16, 0.20, pagX, pagBaseY + 4.35, pagZ + wallHalf),
    new THREE.ConeGeometry(0.18, 0.46, 6).translate(pagX, pagBaseY + 4.65, pagZ + wallHalf),
    makeBox(0.24, 0.34, 0.24, pagX - 1.15, pagBaseY + 4.46, pagZ + wallHalf),
    makeBox(0.24, 0.34, 0.24, pagX + 1.15, pagBaseY + 4.46, pagZ + wallHalf)
  );
  for (const side of [-1, 1]) {
    fspW17Stone.push(makeCylinder(0.32, 0.38, 0.68, 6, pagX + side * 2.2, pagBaseY + 0.34, pagZ + wallHalf + 1.15));
    fspW17Bronze.push(makeCylinder(0.24, 0.20, 0.26, 6, pagX + side * 2.2, pagBaseY + 0.80, pagZ + wallHalf + 1.15));
  }
  addMergedMesh(group, fspW17Stone, ctx.materials.stone, 'FansipanWave17Stone', false, true);
  addMergedMesh(group, fspW17Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave17Bronze', false, true);
  addMergedMesh(group, fspW17Steel, stainlessMat, 'FansipanWave17Steel', false, false);

  // Wave 23 Real-Photo Architectural Details for Đỉnh Fansipan (castShadow = false, 0 new materials):
  // 1) Vọng Lĩnh Cao Đài summit stone bell-stand, suspended ironwood bell-striker beam & flanking stone bell stele
  // 2) Brushed stainless photo-queue guardrails wrapping the 3.143m summit boulder monument
  const w23FspStone: THREE.BufferGeometry[] = [];
  const w23FspWood: THREE.BufferGeometry[] = [];
  const w23FspBronze: THREE.BufferGeometry[] = [];
  const w23FspGold: THREE.BufferGeometry[] = [];
  const w23FspSteel: THREE.BufferGeometry[] = [];

  // 1) Vọng Lĩnh Cao Đài stone striker plinth, suspended striker log & bell-chronicle stele
  w23FspStone.push(
    makeBox(1.48, 0.14, 0.74, bellX, bfY + 0.07, bellZ + 1.95),
    makeBox(1.18, 0.10, 0.54, bellX, bfY + 0.19, bellZ + 1.95),
    // Flanking stone bell-chronicle stele west of bell tower dais
    makeBox(1.24, 0.28, 0.72, bellX - 3.65, deckTopY + 0.14, bellZ + 2.2),
    makeBox(0.96, 1.38, 0.26, bellX - 3.65, deckTopY + 0.97, bellZ + 2.2),
    makeBox(1.14, 0.18, 0.42, bellX - 3.65, deckTopY + 1.75, bellZ + 2.2)
  );
  w23FspGold.push(makeBox(0.68, 0.96, 0.06, bellX - 3.65, deckTopY + 0.98, bellZ + 2.35));
  w23FspWood.push(
    makeBox(0.12, 1.85, 0.12, bellX - 0.46, bfY + 0.925, bellZ + 1.55),
    makeBox(0.12, 1.85, 0.12, bellX + 0.46, bfY + 0.925, bellZ + 1.55),
    makeBox(1.18, 0.12, 0.14, bellX, bfY + 1.88, bellZ + 1.55),
    makeCylinder(0.085, 0.085, 1.45, 6, bellX, bfY + 1.32, bellZ + 1.55, Math.PI * 0.5)
  );
  w23FspBronze.push(
    makeCylinder(0.022, 0.022, 0.52, 4, bellX, bfY + 1.60, bellZ + 1.28),
    makeCylinder(0.022, 0.022, 0.52, 4, bellX, bfY + 1.60, bellZ + 1.82),
    makeCylinder(0.095, 0.095, 0.12, 6, bellX, bfY + 1.32, bellZ + 0.86, Math.PI * 0.5)
  );

  // 2) Brushed stainless photo-queue guardrail arc around Bia 3.143m summit boulder (SE photo-step side open)
  const w23RailR = 2.02;
  const w23PostCount = 7;
  let w23PrevRx = 0;
  let w23PrevRz = 0;
  for (let w23Pi = 0; w23Pi < w23PostCount; w23Pi++) {
    const w23T = w23Pi / (w23PostCount - 1);
    const w23Ang = THREE.MathUtils.lerp(Math.PI * 0.55, Math.PI * 1.95, w23T);
    const w23Rx = pyrX + Math.sin(w23Ang) * w23RailR;
    const w23Rz = pyrZ + Math.cos(w23Ang) * w23RailR;
    w23FspSteel.push(
      makeCylinder(0.085, 0.095, 0.08, 6, w23Rx, deckTopY + 0.04, w23Rz),
      makeCylinder(0.032, 0.036, 0.92, 5, w23Rx, deckTopY + 0.46, w23Rz),
      new THREE.ConeGeometry(0.046, 0.09, 4).translate(w23Rx, deckTopY + 0.96, w23Rz)
    );
    if (w23Pi > 0) {
      const w23Dx = w23Rx - w23PrevRx;
      const w23Dz = w23Rz - w23PrevRz;
      const w23Span = Math.hypot(w23Dx, w23Dz);
      const w23RotY = Math.atan2(w23Dx, w23Dz);
      const w23Mx = (w23PrevRx + w23Rx) * 0.5;
      const w23Mz = (w23PrevRz + w23Rz) * 0.5;
      w23FspSteel.push(
        makeBox(0.045, 0.045, w23Span + 0.04, w23Mx, deckTopY + 0.86, w23Mz, w23RotY),
        makeBox(0.036, 0.036, w23Span + 0.04, w23Mx, deckTopY + 0.48, w23Mz, w23RotY)
      );
    }
    w23PrevRx = w23Rx;
    w23PrevRz = w23Rz;
  }

  addMergedMesh(group, w23FspStone, ctx.materials.stone, 'FansipanWave23Stone', false, true);
  addMergedMesh(group, w23FspWood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'FansipanWave23Wood', false, true);
  addMergedMesh(group, w23FspBronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave23Bronze', false, true);
  addMergedMesh(group, w23FspGold, ctx.materials.gold, 'FansipanWave23Gold', false, false);
  addMergedMesh(group, w23FspSteel, stainlessMat, 'FansipanWave23Steel', false, false);

  // Wave 28 Real-Photo Architectural Upgrade for Đỉnh Fansipan (castShadow = false, 0 new materials):
  // 1) 2 weathered ironwood summit timber deck benches on stone supports flanking the South plaza viewing edge
  // 2) Tibetan-Vietnamese prayer bell rack (*Giá chuông cầu an*) with 5 suspended bronze prayer bells on upperDeckY
  const w28FspStone: THREE.BufferGeometry[] = [];
  const w28FspWood: THREE.BufferGeometry[] = [];
  const w28FspBronze: THREE.BufferGeometry[] = [];
  const w28FspGold: THREE.BufferGeometry[] = [];

  for (const w28BenchSide of [-1, 1]) {
    const w28Bx = cx + w28BenchSide * 5.6;
    const w28Bz = cz + 13.4;
    w28FspStone.push(
      makeBox(0.16, 0.42, 0.44, w28Bx - 0.68, deckTopY + 0.21, w28Bz),
      makeBox(0.16, 0.42, 0.44, w28Bx + 0.68, deckTopY + 0.21, w28Bz)
    );
    w28FspWood.push(
      makeBox(1.85, 0.10, 0.50, w28Bx, deckTopY + 0.47, w28Bz),
      makeBox(1.85, 0.30, 0.08, w28Bx, deckTopY + 0.74, w28Bz + 0.22),
      makeBox(0.10, 0.16, 0.46, w28Bx - 0.86, deckTopY + 0.60, w28Bz),
      makeBox(0.10, 0.16, 0.46, w28Bx + 0.86, deckTopY + 0.60, w28Bz)
    );
  }

  const w28RackX = cx + 10.6;
  const w28RackZ = cz - 0.6;
  w28FspStone.push(
    makeBox(0.46, 0.26, 0.46, w28RackX - 1.35, upperDeckY + 0.13, w28RackZ),
    makeBox(0.46, 0.26, 0.46, w28RackX + 1.35, upperDeckY + 0.13, w28RackZ)
  );
  w28FspWood.push(
    makeCylinder(0.085, 0.10, 1.95, 6, w28RackX - 1.35, upperDeckY + 1.23, w28RackZ),
    makeCylinder(0.085, 0.10, 1.95, 6, w28RackX + 1.35, upperDeckY + 1.23, w28RackZ),
    makeBox(3.15, 0.14, 0.18, w28RackX, upperDeckY + 2.15, w28RackZ),
    makeBox(2.70, 0.10, 0.14, w28RackX, upperDeckY + 1.72, w28RackZ),
    makeBox(3.45, 0.16, 0.62, w28RackX, upperDeckY + 2.34, w28RackZ)
  );
  for (let w28Bi = -2; w28Bi <= 2; w28Bi++) {
    const w28BellX = w28RackX + w28Bi * 0.52;
    w28FspGold.push(makeCylinder(0.018, 0.018, 0.14, 4, w28BellX, upperDeckY + 1.62, w28RackZ));
    w28FspBronze.push(makeCylinder(0.06, 0.11, 0.24, 6, w28BellX, upperDeckY + 1.44, w28RackZ));
  }
  addMergedMesh(group, w28FspStone, ctx.materials.stone, 'FansipanWave28Stone', false, true);
  addMergedMesh(group, w28FspWood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'FansipanWave28Wood', false, true);
  addMergedMesh(group, w28FspBronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave28Bronze', false, true);
  addMergedMesh(group, w28FspGold, ctx.materials.gold, 'FansipanWave28Gold', false, false);

  const sumFlagMat = addWavingFlagMat(ctx, flagUniforms, {
    waveScale: 1.35,
    showStar: true
  });
  const sFlagW = 6.5;
  const sFlagH = 4.3;
  const sFlagGeo = new THREE.PlaneGeometry(sFlagW, sFlagH, 22, 12);
  sFlagGeo.translate(sFlagW * 0.5 + 0.12, 0, 0);
  const sFlagMesh = new THREE.Mesh(sFlagGeo, sumFlagMat);
  sFlagMesh.name = 'FansipanCeremonialFlag';
  sFlagMesh.position.set(poleX, fPoleBaseY + fPoleH - sFlagH * 0.5 - 0.22, poleZ);
  sFlagMesh.rotation.y = -0.45;
  sFlagMesh.castShadow = true;
  group.add(sFlagMesh);
  // P1 Fansipan Motif Upgrades (`MB-037`..`MB-042`): Seated cleanly on deckTopY / upperDeckY!
  const fspMotifStone = new THREE.Mesh(
    mergeNormalized([
      ...createAncientStoneLanternParts(cx - 5.2, deckTopY, cz + 6.5, 0.92),
      ...createAncientStoneLanternParts(cx + 5.2, deckTopY, cz + 6.5, 0.92)
    ]),
    ctx.materials.stone
  );
  fspMotifStone.castShadow = false;
  const fspMotifGold = new THREE.Mesh(
    mergeNormalized(createLotusPetalRingParts(cx, upperDeckY + 0.05, cz - 14.5, 2.2, 12, 1, true)),
    ctx.materials.gold
  );
  fspMotifGold.castShadow = false;
  group.add(fspMotifStone, fspMotifGold);
  // 9. ĐỈNH FANSIPAN QC & AREA EXPANSIONS (Items 158..169 — seated on deckTopY / upperDeckY!)
  const fspExStone: THREE.BufferGeometry[] = [];
  const fspExWood: THREE.BufferGeometry[] = [];
  const fspExRoof: THREE.BufferGeometry[] = [];
  const fspExBronze: THREE.BufferGeometry[] = [];
  const fspExCrimson: THREE.BufferGeometry[] = [];
  const fspExGold: THREE.BufferGeometry[] = [];
  // 158-159. Cổng Trời Thanh Vân Đắc Lộ blue-stone gate & Đường La Hán Arhat Path parapet
  fspExStone.push(
    makeBox(1.1, 4.2, 1.1, cx - 2.2, deckTopY + 2.1, cz + 15.2),
    makeBox(1.1, 4.2, 1.1, cx + 2.2, deckTopY + 2.1, cz + 15.2),
    makeBox(6.2, 0.75, 1.35, cx, deckTopY + 4.4, cz + 15.2),
    ...createPiercedBalustradeParts(cx - 16.5, cz - 14.0, cx - 16.5, cz + 0.2, upperDeckY + 0.04, 0.85, 'chu_van')
  );
  // 160-161. Tàu Hỏa Leo Núi Mường Hoa funicular railcar & Ga Tàu station canopy (SE terrace, seated on deckTopY!)
  fspExStone.push(makeBox(5.6, 0.36, 7.2, cx + 15.5, deckTopY + 0.18, cz + 12.0));
  for (const px of [-2.2, 2.2]) {
    for (const pz of [-2.8, 2.8]) {
      fspExWood.push(makeCylinder(0.11, 0.12, 2.95, 6, cx + 15.5 + px, deckTopY + 1.80, cz + 12.0 + pz));
    }
  }
  fspExRoof.push(createGableRoofGeometry(6.4, 7.8, 1.35).translate(cx + 15.5, deckTopY + 3.25, cz + 12.0));
  fspExCrimson.push(makeBox(2.2, 1.65, 4.2, cx + 15.5, deckTopY + 1.25, cz + 12.0));
  fspExGold.push(makeBox(2.28, 0.18, 4.28, cx + 15.5, deckTopY + 1.15, cz + 12.0));
  // 162-164. Sàn Ngắm Mây Cloud-Viewing Deck (clean dressed stone), brass telescope & Miếu Sơn Thần stone shrine
  fspExStone.push(makeBox(6.4, 0.26, 4.8, cx - 15.5, deckTopY + 0.18, cz + 12.5));
  fspExBronze.push(
    makeCylinder(0.06, 0.08, 1.25, 6, cx - 16.8, deckTopY + 0.92, cz + 13.8),
    makeCylinder(0.08, 0.05, 0.65, 6, cx - 16.8, deckTopY + 1.56, cz + 13.9, Math.PI * 0.42, 0, 0)
  );
  fspExStone.push(makeBox(1.85, 2.2, 1.65, cx + 15.2, upperDeckY + 1.1, cz - 14.2));
  fspExRoof.push(createVietnameseCurvedRoofGeometry(2.4, 2.2, 0.4, 0.4, 0.85, 0.25).translate(cx + 15.2, upperDeckY + 2.2, cz - 14.2));
  // 166-169. Connecting stair balustrade, prayer wheels on grounded timber rack, rhododendrons & summit Bình Phong
  fspExStone.push(
    makeBox(3.6, 1.85, 0.36, cx, deckTopY + 0.92, cz + 12.2)
  );
  fspExWood.push(
    makeBox(3.6, 0.12, 0.24, cx + 5.2, upperDeckY + 1.15, cz - 0.1),
    makeBox(3.6, 0.12, 0.24, cx + 5.2, upperDeckY + 0.55, cz - 0.1),
    makeBox(0.14, 1.25, 0.24, cx + 3.4, upperDeckY + 0.62, cz - 0.1),
    makeBox(0.14, 1.25, 0.24, cx + 7.0, upperDeckY + 0.62, cz - 0.1)
  );
  for (let pw = -2; pw <= 2; pw++) {
    fspExGold.push(makeCylinder(0.16, 0.16, 0.48, 8, cx + 5.2 + pw * 0.68, upperDeckY + 0.85, cz - 0.1));
  }
  addMergedMesh(group, fspExStone, ctx.materials.stone, 'FansipanExpansionStone', false, true);
  addMergedMesh(group, fspExWood, ctx.materials.darkWood, 'FansipanExpansionWood', false, true);
  addMergedMesh(group, fspExRoof, ctx.materials.terracottaRoof, 'FansipanExpansionRoof', false, true);
  addMergedMesh(group, fspExBronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanExpansionBronze', false, true);
  addMergedMesh(group, fspExCrimson, ctx.materials.crimsonLacquer, 'FansipanExpansionCrimson', false, true);
  addMergedMesh(group, fspExGold, ctx.materials.gold, 'FansipanExpansionGold', false, false);

  // 9B. ĐỈNH FANSIPAN WAVE 2 REAL-WORLD DETAILS (Items 361..370, castShadow = false, 0 new materials)
  const fspW2Stone: THREE.BufferGeometry[] = [];
  const fspW2Wood: THREE.BufferGeometry[] = [];
  const fspW2Bronze: THREE.BufferGeometry[] = [];
  const fspW2Crimson: THREE.BufferGeometry[] = [];
  const fspW2Gold: THREE.BufferGeometry[] = [];
  const fspW2Steel: THREE.BufferGeometry[] = [];
  // 361-363. Fansipan 3S cable-car arrival terrace (deep hillside skirt!), monumental 3S pylon & red-and-gold suspended cabin (SE ridge)
  const ccX = cx + 21.5;
  const ccZ = cz + 16.5;
  const ccY = Math.max(
    ctx.getHeight(ccX, ccZ),
    ctx.getHeight(ccX - 3.4, ccZ - 2.8),
    ctx.getHeight(ccX + 3.4, ccZ - 2.8),
    ctx.getHeight(ccX - 3.4, ccZ + 2.8),
    ctx.getHeight(ccX + 3.4, ccZ + 2.8)
  );
  fspW2Stone.push(makeBox(6.8, 5.2, 5.6, ccX, ccY - 1.32, ccZ));
  fspW2Wood.push(makeBox(6.4, 1.35, 0.18, ccX, ccY + 1.95, ccZ - 2.6));
  fspW2Steel.push(
    makeCylinder(0.20, 0.34, 10.5, 6, ccX + 3.8, ccY + 5.2, ccZ + 2.2),
    makeBox(4.8, 0.36, 0.42, ccX + 3.8, ccY + 10.2, ccZ + 2.2, 0.45),
    makeCylinder(0.05, 0.05, 2.2, 5, ccX + 2.2, ccY + 8.8, ccZ + 1.2)
  );
  fspW2Crimson.push(makeBox(2.4, 1.75, 1.65, ccX + 2.2, ccY + 6.9, ccZ + 1.2, 0.45));
  fspW2Gold.push(makeBox(2.48, 0.22, 1.72, ccX + 2.2, ccY + 7.75, ccZ + 1.2, 0.45));
  // 364. 6 bronze Arhat statues on stone plinths along Đường La Hán West ridge (seated cleanly on upperDeckY / deckTopY!)
  for (let ar = 0; ar < 6; ar++) {
    const az = cz - 12.0 + ar * 4.2;
    const arY = az <= cz + 0.5 ? upperDeckY : deckTopY;
    fspW2Stone.push(makeBox(0.75, 0.65, 0.75, cx - 15.6, arY + 0.32, az));
    fspW2Bronze.push(
      makeCylinder(0.18, 0.24, 1.15, 6, cx - 15.6, arY + 1.22, az),
      new THREE.ConeGeometry(0.16, 0.32, 5).translate(cx - 15.6, arY + 1.95, az)
    );
  }
  // 365-370. 4 alpine bronze lanterns, Quán Cà Phê Mây kiosk, Mường Hoa lookout balcony, Buddhist prayer banners on poles, Buddha altar table & 3143m geodesic marker
  for (const sx of [-6.8, 6.8]) {
    for (const sz of [-6.8, 6.8]) {
      const ly = sz <= 0.5 ? upperDeckY : deckTopY;
      fspW2Bronze.push(
        makeCylinder(0.08, 0.14, 1.95, 5, cx + sx, ly + 0.98, cz + sz),
        makeBox(0.36, 0.42, 0.36, cx + sx, ly + 2.15, cz + sz)
      );
    }
  }
  fspW2Stone.push(
    makeBox(3.4, 2.35, 2.6, cx + 15.2, deckTopY + 1.18, cz + 5.2),
    makeBox(4.8, 0.36, 3.2, cx - 12.5, deckTopY + 0.18, cz + 16.2),
    makeBox(2.2, 0.85, 0.95, cx, upperDeckY + 0.42, cz - 10.8)
  );
  fspW2Wood.push(
    makeBox(3.8, 0.28, 3.0, cx + 15.2, deckTopY + 2.48, cz + 5.2),
    makeBox(0.95, 0.65, 0.95, cx + 12.6, deckTopY + 0.32, cz + 5.2)
  );
  fspW2Steel.push(makeBox(4.6, 0.92, 0.10, cx - 12.5, deckTopY + 0.82, cz + 17.7));
  for (const side of [-1, 1]) {
    fspW2Wood.push(makeCylinder(0.04, 0.05, 3.4, 5, cx + side * 4.2, deckTopY + 1.7, cz + 3.2));
    fspW2Crimson.push(makeBox(0.06, 1.85, 0.52, cx + side * 4.2, deckTopY + 2.55, cz + 3.5));
    fspW2Bronze.push(makeCylinder(0.05, 0.10, 0.55, 5, cx + side * 0.82, upperDeckY + 1.12, cz - 10.8));
  }
  fspW2Gold.push(makeCylinder(0.32, 0.38, 0.42, 6, cx + 2.4, deckTopY + 0.21, cz + 2.4));

  addMergedMesh(group, fspW2Stone, ctx.materials.stone, 'FansipanWave2Stone', false, true);
  addMergedMesh(group, fspW2Wood, ctx.materials.darkWood, 'FansipanWave2Wood', false, true);
  addMergedMesh(group, fspW2Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave2Bronze', false, true);
  addMergedMesh(group, fspW2Crimson, ctx.materials.crimsonLacquer, 'FansipanWave2Crimson', false, true);
  addMergedMesh(group, fspW2Gold, ctx.materials.gold, 'FansipanWave2Gold', false, false);
  addMergedMesh(group, fspW2Steel, stainlessMat, 'FansipanWave2Steel', false, false);

  // 9C. ĐỈNH FANSIPAN WAVE 3 REAL-WORLD DETAILS (Items 721..740, castShadow = false, 0 new materials)
  const fspW3Stone: THREE.BufferGeometry[] = [];
  const fspW3Wood: THREE.BufferGeometry[] = [];
  const fspW3Roof: THREE.BufferGeometry[] = [];
  const fspW3Bronze: THREE.BufferGeometry[] = [];
  const fspW3Crimson: THREE.BufferGeometry[] = [];
  const fspW3Gold: THREE.BufferGeometry[] = [];
  const fspW3Steel: THREE.BufferGeometry[] = [];

  // 721-724. Bích Vân Thiền Tự Trần-dynasty alpine temple (cx - 10.5, deckTopY, cz + 2.8 — clear of 21.5m Amitabha Buddha!), Tam Bảo altar, brackets & stone parapet
  const bvX = cx - 10.5;
  const bvZ = cz + 2.8;
  fspW3Stone.push(
    makeBox(6.8, 0.65, 5.2, bvX, deckTopY + 0.32, bvZ),
    makeBox(7.2, 0.55, 0.24, bvX, deckTopY + 0.28, bvZ + 3.2)
  );
  for (const dx of [-2.7, -0.9, 0.9, 2.7]) {
    for (const dz of [-1.9, 1.9]) {
      fspW3Wood.push(makeCylinder(0.13, 0.15, 3.15, 6, bvX + dx, deckTopY + 2.08, bvZ + dz));
    }
  }
  fspW3Wood.push(
    makeBox(5.6, 2.75, 0.24, bvX, deckTopY + 2.02, bvZ - 1.85),
    makeBox(0.24, 2.75, 3.8, bvX - 2.65, deckTopY + 2.02, bvZ),
    makeBox(0.24, 2.75, 3.8, bvX + 2.65, deckTopY + 2.02, bvZ),
    makeBox(6.0, 0.26, 0.38, bvX, deckTopY + 3.48, bvZ + 1.95)
  );
  fspW3Roof.push(
    createHueImperialHipRoofGeometry(7.8, 6.2, 3.8, 0.32, 1.85, 0.28, 6, 4, false).translate(bvX, deckTopY + 3.60, bvZ)
  );
  fspW3Stone.push(makeBox(3.9, 0.16, 0.22, bvX, deckTopY + 5.48, bvZ));
  fspW3Crimson.push(makeBox(2.2, 0.88, 0.82, bvX, deckTopY + 1.09, bvZ - 1.1));
  fspW3Bronze.push(makeCylinder(0.16, 0.12, 0.30, 6, bvX, deckTopY + 1.68, bvZ - 1.1));
  for (const gx of [-0.65, 0, 0.65]) {
    fspW3Gold.push(new THREE.ConeGeometry(0.16, 0.48, 5).translate(bvX + gx, deckTopY + 1.85, bvZ - 1.25));
  }

  // 725-726. Vọng Lĩnh Cao Đài Great Bell timber striker beam (chày kình with suspension rods!) & front stone incense altar
  fspW3Wood.push(
    makeCylinder(0.08, 0.08, 2.2, 5, bellX, deckTopY + 2.25, bellZ + 1.45, Math.PI * 0.5),
    makeCylinder(0.03, 0.03, 1.85, 4, bellX, deckTopY + 3.15, bellZ + 0.85),
    makeCylinder(0.03, 0.03, 1.85, 4, bellX, deckTopY + 3.15, bellZ + 2.05)
  );
  fspW3Stone.push(makeBox(1.85, 0.78, 0.82, bellX, deckTopY + 0.39, bellZ + 3.8));
  fspW3Bronze.push(
    makeCylinder(0.05, 0.09, 0.44, 5, bellX - 0.62, deckTopY + 1.00, bellZ + 3.8),
    makeCylinder(0.05, 0.09, 0.44, 5, bellX + 0.62, deckTopY + 1.00, bellZ + 3.8)
  );

  // 727-728. 6 additional bronze Arhat statues along North-West Đường La Hán + 2 Arhat stone shrine canopies
  for (let ar = 0; ar < 6; ar++) {
    const ax = cx - 13.5 + ar * 1.8;
    fspW3Stone.push(makeBox(0.72, 0.62, 0.72, ax, upperDeckY + 0.31, cz - 14.5));
    fspW3Bronze.push(
      makeCylinder(0.16, 0.22, 1.10, 6, ax, upperDeckY + 1.18, cz - 14.5),
      new THREE.ConeGeometry(0.15, 0.30, 5).translate(ax, upperDeckY + 1.88, cz - 14.5)
    );
  }
  for (const az of [cz - 10.0, cz - 1.6]) {
    fspW3Stone.push(
      makeBox(0.14, 2.15, 0.14, cx - 16.3, upperDeckY + 1.00, az - 0.75),
      makeBox(0.14, 2.15, 0.14, cx - 16.3, upperDeckY + 1.00, az + 0.75),
      makeBox(0.14, 2.15, 0.14, cx - 14.9, upperDeckY + 1.00, az - 0.75),
      makeBox(0.14, 2.15, 0.14, cx - 14.9, upperDeckY + 1.00, az + 0.75)
    );
    fspW3Roof.push(makeBox(1.95, 0.28, 1.95, cx - 15.6, upperDeckY + 2.15, az));
  }

  // 729-740. Kim Sơn Bảo Thắng pillars & butter-lamp rack, Cổng Trời guardians, 3143m viewing ring, summit flagpoles, café tables, funicular tracks, 3S steel cables, cloud-deck bench, Bảo Tháp lanterns, Buddha dedication stele & trail signpost
  for (const side of [-1, 1]) {
    fspW3Stone.push(
      makeBox(0.55, 2.45, 0.55, pagX + side * 3.2, pagBaseY + 1.18, pagZ + 6.8),
      makeBox(0.68, 0.52, 0.68, cx + side * 3.6, deckTopY + 0.26, cz + 15.2),
      makeCylinder(0.22, 0.28, 1.15, 6, cx + side * 3.6, deckTopY + 1.08, cz + 15.2)
    );
    fspW3Steel.push(makeCylinder(0.04, 0.06, 4.2, 5, cx + side * 8.5, upperDeckY + 2.02, cz - 1.5));
    fspW3Crimson.push(makeBox(0.05, 1.35, 0.62, cx + side * 8.5, upperDeckY + 3.45, cz - 1.15));
    // 735. Twin funicular rails entering station
    fspW3Steel.push(makeBox(0.12, 0.12, 5.2, cx + 15.5 + side * 0.65, deckTopY + 0.26, cz + 16.5));
  }
  fspW3Stone.push(
    makeBox(1.55, 0.72, 0.45, pagX + 3.6, pagBaseY + 0.36, pagZ + 4.8),
    makeCylinder(2.6, 2.75, 0.24, 8, cx, deckTopY + 0.12, cz + 5.5),
    makeBox(1.95, 0.44, 0.55, cx - 15.5, deckTopY + 0.40, cz + 10.5),
    makeBox(1.05, 1.55, 0.24, cx - 4.2, upperDeckY + 0.78, cz - 10.8)
  );
  fspW3Roof.push(makeBox(1.35, 0.22, 0.65, cx - 4.2, upperDeckY + 1.65, cz - 10.8));
  for (let bl = -2; bl <= 2; bl++) {
    fspW3Gold.push(makeCylinder(0.07, 0.05, 0.12, 5, pagX + 3.6 + bl * 0.28, pagBaseY + 0.78, pagZ + 4.8));
  }
  for (const czC of [cz + 2.8, cz + 7.5]) {
    fspW3Wood.push(
      makeBox(0.95, 0.68, 0.95, cx + 12.2, deckTopY + 0.34, czC),
      makeBox(0.32, 0.36, 0.32, cx + 11.4, deckTopY + 0.18, czC),
      makeBox(0.32, 0.36, 0.32, cx + 13.0, deckTopY + 0.18, czC)
    );
  }
  // 736. 3 tensioned steel 3S cable-car ropes descending from pylon
  for (const co of [-1.2, 0, 1.2]) {
    fspW3Steel.push(makeCylinder(0.04, 0.04, 14.0, 4, ccX + 7.8 + co * 0.4, ccY + 8.2, ccZ + 6.5, 0.35, 0, 0.45));
  }
  // 738. 4 stone alpine lanterns guarding Bảo Tháp corners
  for (const sx of [-3.2, 3.2]) {
    for (const sz of [-3.2, 3.2]) {
      fspW3Stone.push(
        makeBox(0.42, 1.05, 0.42, stuX + sx, stuBaseY + 0.52, stuZ + sz),
        makeBox(0.56, 0.18, 0.56, stuX + sx, stuBaseY + 1.14, stuZ + sz)
      );
    }
  }
  // 740. Bronze alpine directional signpost
  fspW3Bronze.push(
    makeCylinder(0.06, 0.08, 2.25, 6, cx + 4.5, deckTopY + 1.12, cz + 8.5),
    makeBox(0.85, 0.22, 0.08, cx + 4.9, deckTopY + 1.98, cz + 8.5)
  );

  addMergedMesh(group, fspW3Stone, ctx.materials.stone, 'FansipanWave3Stone', false, true);
  addMergedMesh(group, fspW3Wood, ctx.materials.darkWood, 'FansipanWave3Wood', false, true);
  addMergedMesh(group, fspW3Roof, ctx.materials.terracottaRoof, 'FansipanWave3Roof', false, true);
  addMergedMesh(group, fspW3Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave3Bronze', false, true);
  addMergedMesh(group, fspW3Crimson, ctx.materials.crimsonLacquer, 'FansipanWave3Crimson', false, true);
  addMergedMesh(group, fspW3Gold, ctx.materials.gold, 'FansipanWave3Gold', false, false);
  addMergedMesh(group, fspW3Steel, stainlessMat, 'FansipanWave3Steel', false, false);

  // 9D. ĐỈNH FANSIPAN WAVE 4 ALPINE SANCTUARY EXPANSION (Items 1126..1150, castShadow = false, 0 new materials)
  const fspW4Stone: THREE.BufferGeometry[] = [];
  const fspW4Wood: THREE.BufferGeometry[] = [];
  const fspW4Roof: THREE.BufferGeometry[] = [];
  const fspW4Bronze: THREE.BufferGeometry[] = [];
  const fspW4Crimson: THREE.BufferGeometry[] = [];
  const fspW4Gold: THREE.BufferGeometry[] = [];
  const fspW4Steel: THREE.BufferGeometry[] = [];

  // 1126, 1130, 1136, 1141. Bảo An Thiền Tự lower-ridge gate (cx - 18.5, cz + 15.5), cloud parapet, guardian lions & photo dais
  const baX = cx - 18.5;
  const baZ = cz + 15.5;
  const baY = Math.max(ctx.getHeight(baX, baZ), ctx.getHeight(baX - 2.2, baZ - 1.2), ctx.getHeight(baX + 2.2, baZ + 1.2));
  fspW4Stone.push(
    makeBox(5.2, 3.8, 2.4, baX, baY - 1.65, baZ),
    makeBox(0.68, 3.35, 0.68, baX - 1.85, baY + 1.75, baZ),
    makeBox(0.68, 3.35, 0.68, baX + 1.85, baY + 1.75, baZ),
    makeBox(4.8, 0.48, 0.82, baX, baY + 3.55, baZ),
    makeBox(0.24, 0.78, 7.2, cx - 18.5, deckTopY + 0.39, cz + 9.5),
    makeBox(2.4, 0.36, 2.4, cx - 16.5, deckTopY + 0.36, cz + 12.5)
  );
  fspW4Roof.push(makeBox(5.4, 0.42, 1.65, baX, baY + 3.98, baZ));
  for (const side of [-1, 1]) {
    fspW4Stone.push(
      makeBox(0.55, 0.46, 0.65, baX + side * 2.0, baY + 0.42, baZ + 1.3),
      makeBox(0.38, 0.52, 0.45, baX + side * 2.0, baY + 0.88, baZ + 1.3)
    );
  }
  // 1127-1129, 1137, 1143-1144. Quan Âm Shrine Pavilion (cx + 18.5, cz - 8.5), bronze statue, altar, steps & planters
  const qaX = cx + 18.5;
  const qaZ = cz - 8.5;
  const qaY = Math.max(ctx.getHeight(qaX, qaZ), ctx.getHeight(qaX - 2.2, qaZ - 2.2), ctx.getHeight(qaX + 2.2, qaZ + 2.2));
  fspW4Stone.push(
    makeBox(4.8, 4.2, 4.8, qaX, qaY - 1.85, qaZ),
    makeBox(1.45, 0.42, 2.4, cx + 15.8, qaY + 0.16, qaZ)
  );
  for (const dx of [-1.75, 1.75]) {
    for (const dz of [-1.75, 1.75]) {
      fspW4Crimson.push(makeCylinder(0.11, 0.13, 2.95, 6, qaX + dx, qaY + 1.65, qaZ + dz));
    }
  }
  fspW4Roof.push(
    makeBox(5.6, 0.38, 5.6, qaX, qaY + 3.22, qaZ),
    makeBox(3.4, 0.44, 3.4, qaX, qaY + 3.64, qaZ)
  );
  fspW4Crimson.push(
    makeBox(1.45, 0.85, 0.72, qaX, qaY + 0.68, qaZ + 0.85),
    makeCylinder(0.14, 0.14, 0.28, 6, qaX - 1.75, qaY + 2.85, qaZ + 1.75),
    makeCylinder(0.14, 0.14, 0.28, 6, qaX + 1.75, qaY + 2.85, qaZ + 1.75)
  );
  fspW4Bronze.push(
    makeCylinder(0.32, 0.42, 1.65, 6, qaX, qaY + 1.08, qaZ - 0.45),
    makeCylinder(0.16, 0.12, 0.28, 6, qaX, qaY + 1.24, qaZ + 0.85)
  );
  // 1131-1135, 1138-1140, 1142, 1145-1150. Prayer wheels, weather mast, benches, oil lamps, history stele, flags, café tables, Arhat lanterns, telescope, votive burner, Bích Vân bell, stanchions, info board, Bảo Tháp censer & compass marker
  for (let i = 0; i < 4; i++) {
    const pz = cz - 4.0 - i * 2.6;
    for (const side of [-1, 1]) {
      fspW4Stone.push(makeBox(0.36, 0.82, 0.36, cx + side * 9.5, upperDeckY + 0.41, pz));
      fspW4Gold.push(makeCylinder(0.14, 0.14, 0.38, 6, cx + side * 9.5, upperDeckY + 1.02, pz));
    }
    const alz = cz - 12.0 + i * 3.8;
    const aly = alz <= cz + 0.5 ? upperDeckY : deckTopY;
    fspW4Stone.push(
      makeBox(0.40, 0.98, 0.40, cx - 14.2, aly + 0.49, alz),
      makeBox(0.52, 0.16, 0.52, cx - 14.2, aly + 1.06, alz)
    );
  }
  fspW4Steel.push(
    makeCylinder(0.05, 0.08, 4.6, 5, cx + 16.5, upperDeckY + 2.25, cz - 14.5),
    makeBox(1.35, 0.08, 0.08, cx + 16.5, upperDeckY + 4.25, cz - 14.5),
    makeBox(0.12, 0.92, 4.4, ccX - 3.2, ccY + 1.72, ccZ),
    makeBox(1.25, 1.45, 0.14, cx + 12.5, deckTopY + 0.72, cz + 15.5)
  );
  fspW4Stone.push(
    makeBox(0.95, 1.48, 0.24, cx + 6.5, deckTopY + 0.74, cz + 14.5),
    makeBox(1.15, 1.45, 1.15, bvX - 4.2, deckTopY + 0.72, bvZ - 1.5)
  );
  fspW4Roof.push(makeBox(1.38, 0.24, 1.38, bvX - 4.2, deckTopY + 1.56, bvZ - 1.5));
  fspW4Wood.push(
    makeBox(0.12, 1.95, 0.12, bvX + 3.6, deckTopY + 0.92, bvZ + 1.5),
    makeBox(0.12, 1.95, 0.12, bvX + 4.8, deckTopY + 0.92, bvZ + 1.5),
    makeBox(1.45, 0.14, 0.14, bvX + 4.2, deckTopY + 1.92, bvZ + 1.5),
    makeBox(0.92, 0.65, 0.92, cx + 15.2, deckTopY + 0.32, cz + 8.5),
    makeBox(0.92, 0.65, 0.92, cx + 15.2, deckTopY + 0.32, cz + 10.2)
  );
  fspW4Bronze.push(
    makeCylinder(0.20, 0.28, 0.62, 6, bvX + 4.2, deckTopY + 1.42, bvZ + 1.5),
    makeCylinder(0.06, 0.08, 1.25, 6, cx + 16.5, deckTopY + 0.62, cz + 1.5),
    makeCylinder(0.08, 0.05, 0.62, 6, cx + 16.5, deckTopY + 1.28, cz + 1.5, Math.PI * 0.42),
    makeCylinder(0.24, 0.18, 0.46, 6, stuX, stuBaseY + 0.23, stuZ + 3.8),
    makeCylinder(0.32, 0.38, 0.85, 6, cx, upperDeckY + 0.42, cz - 17.5)
  );
  for (const side of [-1, 1]) {
    fspW4Stone.push(
      makeBox(1.65, 0.42, 0.52, cx + side * 14.5, deckTopY + 0.21, cz + 8.5),
      makeBox(1.65, 0.42, 0.52, cx + side * 14.5, upperDeckY + 0.21, cz - 11.5),
      makeBox(0.62, 0.45, 0.62, bvX + side * 3.4, deckTopY + 0.22, bvZ + 2.8),
      makeBox(0.62, 0.45, 0.62, qaX - 2.4, qaY + 0.42, qaZ + side * 1.6)
    );
    fspW4Bronze.push(makeCylinder(0.06, 0.10, 1.15, 5, bvX + side * 2.2, deckTopY + 0.58, bvZ + 2.8));
    fspW4Steel.push(makeCylinder(0.04, 0.05, 3.6, 5, cx + side * 6.5, deckTopY + 1.75, cz + 14.5));
    fspW4Crimson.push(makeBox(0.05, 1.25, 0.55, cx + side * 6.5, deckTopY + 2.95, cz + 14.85));
  }
  addMergedMesh(group, fspW4Stone, ctx.materials.stone, 'FansipanWave4Stone', false, true);
  addMergedMesh(group, fspW4Wood, ctx.materials.darkWood, 'FansipanWave4Wood', false, true);
  addMergedMesh(group, fspW4Roof, ctx.materials.terracottaRoof, 'FansipanWave4Roof', false, true);
  addMergedMesh(group, fspW4Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave4Bronze', false, true);
  addMergedMesh(group, fspW4Crimson, ctx.materials.crimsonLacquer, 'FansipanWave4Crimson', false, true);
  addMergedMesh(group, fspW4Gold, ctx.materials.gold, 'FansipanWave4Gold', false, false);
  addMergedMesh(group, fspW4Steel, stainlessMat, 'FansipanWave4Steel', false, false);

  // 9E. ĐỈNH FANSIPAN WAVE 5 KIM SƠN BẢO THẮNG BELL & DRUM PAVILIONS (Items 1521..1540, castShadow = false, 0 new materials)
  const fspW5Stone: THREE.BufferGeometry[] = [];
  const fspW5Wood: THREE.BufferGeometry[] = [];
  const fspW5Roof: THREE.BufferGeometry[] = [];
  const fspW5Bronze: THREE.BufferGeometry[] = [];
  const fspW5Crimson: THREE.BufferGeometry[] = [];
  const fspW5Gold: THREE.BufferGeometry[] = [];
  const fspW5Steel: THREE.BufferGeometry[] = [];

  // 1521-1527, 1531, 1534, 1536-1537. Lầu Chuông (cx - 18.5, cz - 14.5) & Lầu Trống (cx + 18.5, cz + 6.5)
  for (const [px, pz, isBell] of [[cx - 18.5, cz - 14.5, true], [cx + 18.5, cz + 6.5, false]] as const) {
    const py = Math.max(ctx.getHeight(px, pz), ctx.getHeight(px - 2.2, pz - 2.2), ctx.getHeight(px + 2.2, pz + 2.2));
    fspW5Stone.push(
      makeBox(4.8, 4.2, 4.8, px, py - 1.85, pz),
      makeBox(1.35, 0.42, 2.2, isBell ? px + 2.8 : px - 2.8, py + 0.16, pz),
      makeBox(1.55, 0.42, 0.50, px, py + 0.46, pz + 3.0),
      makeBox(0.58, 0.44, 0.58, isBell ? px + 2.4 : px - 2.4, py + 0.46, pz - 1.6),
      makeBox(0.58, 0.44, 0.58, isBell ? px + 2.4 : px - 2.4, py + 0.46, pz + 1.6)
    );
    for (const dx of [-1.75, 1.75]) {
      for (const dz of [-1.75, 1.75]) {
        fspW5Crimson.push(makeCylinder(0.11, 0.13, 2.95, 6, px + dx, py + 1.65, pz + dz));
      }
    }
    fspW5Roof.push(
      makeBox(5.6, 0.38, 5.6, px, py + 3.22, pz),
      makeBox(3.4, 0.42, 3.4, px, py + 3.62, pz)
    );
    fspW5Crimson.push(makeCylinder(0.14, 0.14, 0.28, 6, px, py + 2.85, pz));
    if (isBell) {
      fspW5Bronze.push(makeCylinder(0.32, 0.44, 1.15, 6, px, py + 1.65, pz));
    } else {
      fspW5Wood.push(makeBox(0.95, 0.68, 0.68, px, py + 0.58, pz));
      fspW5Crimson.push(makeCylinder(0.46, 0.46, 0.78, 6, px, py + 1.28, pz, 0, 0, Math.PI * 0.5));
    }
  }
  fspW5Stone.push(
    makeBox(1.45, 0.82, 0.72, cx - 15.5, upperDeckY + 0.41, cz - 14.5),
    makeBox(0.95, 1.48, 0.24, cx - 15.5, upperDeckY + 0.74, cz - 11.5),
    makeBox(0.24, 0.78, 6.4, cx + 18.5, deckTopY + 0.39, cz + 12.0),
    // 1532-1533, 1538-1539. SE Cloud Viewing Deck (cx + 18.5, cz + 15.5), telescope, tea tables & elevation board
    makeBox(4.2, 3.8, 3.6, cx + 18.5, deckTopY - 1.65, cz + 15.5)
  );
  fspW5Bronze.push(
    makeCylinder(0.22, 0.16, 0.42, 6, cx - 15.5, upperDeckY + 1.02, cz - 14.5),
    makeCylinder(0.06, 0.08, 1.25, 6, cx + 18.5, deckTopY + 0.85, cz + 16.2),
    makeCylinder(0.08, 0.05, 0.62, 6, cx + 18.5, deckTopY + 1.50, cz + 16.2, Math.PI * 0.42)
  );
  fspW5Steel.push(
    makeBox(4.2, 0.88, 0.10, cx + 18.5, deckTopY + 0.68, cz + 17.2),
    makeBox(1.25, 1.42, 0.14, cx + 16.5, deckTopY + 0.71, cz + 15.5)
  );
  fspW5Wood.push(
    makeBox(0.92, 0.65, 0.92, cx + 14.5, deckTopY + 0.32, cz + 12.6),
    makeBox(0.92, 0.65, 0.92, cx + 14.5, deckTopY + 0.32, cz + 14.4)
  );
  // 1528-1529, 1535, 1540. Wind-resistant lanterns, prayer wheels, Buddhist flags & bollards
  for (let i = 0; i < 4; i++) {
    const lx = cx - 12.0 + i * 8.0;
    fspW5Stone.push(
      makeBox(0.42, 0.98, 0.42, lx, upperDeckY + 0.49, cz - 16.5),
      makeBox(0.56, 0.16, 0.56, lx, upperDeckY + 1.06, cz - 16.5),
      makeBox(0.36, 0.82, 0.36, cx + 15.5, deckTopY + 0.41, cz + 3.0 + i * 2.0)
    );
    fspW5Gold.push(makeCylinder(0.14, 0.14, 0.38, 6, cx + 15.5, deckTopY + 1.02, cz + 3.0 + i * 2.0));
  }
  for (const side of [-1, 1]) {
    fspW5Steel.push(
      makeCylinder(0.04, 0.05, 3.6, 5, cx + side * 12.5, upperDeckY + 1.75, cz - 16.5),
      makeCylinder(0.04, 0.05, 3.6, 5, cx + side * 12.5, deckTopY + 1.75, cz + 12.5)
    );
    fspW5Gold.push(
      makeBox(0.05, 1.15, 0.52, cx + side * 12.5, upperDeckY + 2.95, cz - 16.15),
      makeBox(0.05, 1.15, 0.52, cx + side * 12.5, deckTopY + 2.95, cz + 12.85)
    );
    fspW5Stone.push(
      makeCylinder(0.14, 0.18, 0.68, 5, cx + side * 8.5, upperDeckY + 0.34, cz - 16.5),
      makeCylinder(0.14, 0.18, 0.68, 5, cx + side * 8.5, upperDeckY + 0.34, cz - 13.5)
    );
  }
  addMergedMesh(group, fspW5Stone, ctx.materials.stone, 'FansipanWave5Stone', false, true);
  addMergedMesh(group, fspW5Wood, ctx.materials.darkWood, 'FansipanWave5Wood', false, true);
  addMergedMesh(group, fspW5Roof, ctx.materials.terracottaRoof, 'FansipanWave5Roof', false, true);
  addMergedMesh(group, fspW5Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'FansipanWave5Bronze', false, true);
  addMergedMesh(group, fspW5Crimson, ctx.materials.crimsonLacquer, 'FansipanWave5Crimson', false, true);
  addMergedMesh(group, fspW5Gold, ctx.materials.gold, 'FansipanWave5Gold', false, false);
  addMergedMesh(group, fspW5Steel, stainlessMat, 'FansipanWave5Steel', false, false);

  tagMotifIds(group, [
    'HV-A04', 'HV-A06', 'HV-C01', 'HV-C02', 'HV-C09', 'HV-D01', 'HV-D12',
    'HV-I04', 'HV-J04', 'HV-NEW-MB-12'
  ]);

  // FIX FSP-06: Horizontal layered undulating Sea-of-Clouds blanket rings (replacing 3 vertical "shower-curtain" cylinders — ref 08b!)
  const { material: mistMat, uniforms: mistU } = createSummitMistMaterial();
  ctx.extraMaterials.push(mistMat);
  registerUniform(ctx, flagUniforms, mistU);

  const cloudRingLayers: THREE.BufferGeometry[] = [];
  for (const [rIn, rOut, yOff, tiltX] of [
    [16.5, 30.0, -2.4, 0.05],
    [19.5, 35.0, -4.2, -0.04],
    [22.5, 40.0, -6.4, 0.03]
  ]) {
    const ring = new THREE.RingGeometry(rIn, rOut, 24, 2);
    ring.rotateX(-Math.PI * 0.5 + tiltX);
    const rp = ring.attributes.position;
    for (let vi = 0; vi < rp.count; vi++) {
      const rx = rp.getX(vi);
      const rz = rp.getZ(vi);
      rp.setY(vi, rp.getY(vi) + Math.sin(rx * 0.14) * Math.cos(rz * 0.14) * 1.15);
    }
    ring.computeVertexNormals();
    ring.translate(cx, yBase + yOff, cz);
    cloudRingLayers.push(ring);
  }
  const mistMesh = new THREE.Mesh(mergeNormalized(cloudRingLayers), mistMat);
  mistMesh.name = 'FansipanSummitCloudMist';
  group.add(mistMesh);

  addIncenseSmoke(ctx, flagUniforms, group, smokeSources, 'FansipanIncenseSmoke');
  ctx.scene.add(group);
}
