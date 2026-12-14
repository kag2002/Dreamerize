import * as THREE from 'three';
import { DONG_HO_PALETTE } from './dongHoWorldBible';
import {
  createPaperSkyMaterial,
  createWoodblockMaterial,
  createWoodblockPetalMaterial,
  createWoodblockWaterMaterial,
  SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import { AssetRegistry } from './WoodblockStampFactory';

const P = DONG_HO_PALETTE;

export const WATER_LEVEL = -0.35;
export const MOON_REFLECTION_CENTER = new THREE.Vector2(104, -12);

/**
 * Deterministic continuous Giấy Dó–Điệp terrain heightfield seamlessly connecting
 * all 6 expanded Đông Hồ zones with wide open breathing room:
 * - Zone 1 (0, 92): Cổng Làng & Chợ Tết (flat warm courtyard ~0.35)
 * - Zone 2 (0, 0): Sân Đình & Hội Làng (flat central plaza ~0.48)
 * - Zone 3 (-104, -12): Đồng Lúa & Lũy Tre (gentle pastoral terrace ~0.22)
 * - Zone 4 (104, -12): Hồ Sen & Thủy Cung (shallow recessed lotus pond basin beneath WATER_LEVEL)
 * - Zone 5 (-66, -108): Vườn Tứ Bình & Tích Truyện (gentle poetic knoll ~1.25)
 * - Zone 6 (62, -110): Cõi Sử Thi & Linh Vật (elevated heroic plateau ~2.65)
 */
export function groundHeightAt(x: number, z: number): number {
  let h =
    Math.sin(x * 0.021) * Math.cos(z * 0.019) * 0.78 +
    Math.sin(x * 0.048 + z * 0.042) * 0.22;

  // Zone 1 courtyard
  const d1 = Math.hypot(x - 0, z - 92);
  h = THREE.MathUtils.lerp(h, 0.35, Math.exp(-(d1 * d1) / (50 * 50)));

  // Zone 2 festival plaza
  const d2 = Math.hypot(x - 0, z - 0);
  h = THREE.MathUtils.lerp(h, 0.45, Math.exp(-(d2 * d2) / (48 * 48)));

  // Zone 3 rice paddies terrace
  const d3 = Math.hypot(x + 104, z + 12);
  h = THREE.MathUtils.lerp(h, 0.22, Math.exp(-(d3 * d3) / (52 * 52)));

  // Zone 4 lotus lake shallow basin (wider graceful pond)
  const lakeDx = (x - 104) / 46;
  const lakeDz = (z + 12) / 42;
  const lakeR2 = lakeDx * lakeDx + lakeDz * lakeDz;
  h -= Math.exp(-lakeR2 * 1.45) * 2.15;

  // Zone 5 four seasons garden knoll
  const d5 = Math.hypot(x + 66, z + 108);
  h = THREE.MathUtils.lerp(h, 1.25, Math.exp(-(d5 * d5) / (48 * 48)) * 0.88);

  // Zone 6 epic terrace
  const d6 = Math.hypot(x - 62, z + 110);
  h = THREE.MathUtils.lerp(h, 2.55, Math.exp(-(d6 * d6) / (48 * 48)) * 0.9);

  // Gentle outer hills framing the 780x780 village canvas
  const edgeR = Math.hypot(x, z);
  if (edgeR > 205) {
    h += (edgeR - 205) * 0.22;
  }

  return h;
}

export interface BuiltWorldEnvironment {
  worldGroup: THREE.Group;
  petalsSystem: {
    points: THREE.Points;
    velocities: Float32Array;
  };
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

/**
 * Builds a dramatic 360-degree layered Vietnamese Sơn Thủy woodblock mountain ring
 * framing the horizon so the explorer feels transported into a mythic Dong Ho realm.
 */
function buildSonThuyHorizonRing(
  shared: SharedWoodblockUniforms,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'DongHoSonThuyMountains';

  const makeRing = (
    radius: number,
    baseH: number,
    peakH: number,
    phase: number,
    lowHex: string,
    highHex: string,
    mistHex: string,
  ) => {
    const radialSegs = 160;
    const heightSegs = 8;
    const geo = new THREE.CylinderGeometry(radius, radius + 24, 1.0, radialSegs, heightSegs, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(lowHex);
    const cHigh = new THREE.Color(highHex);
    const cMist = new THREE.Color(mistHex);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i) + 0.5;
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);

      const n1 = Math.sin(ang * 5.0 + phase) * 0.5 + 0.5;
      const n2 = Math.sin(ang * 11.0 - phase * 1.3) * 0.5 + 0.5;
      const n3 = Math.cos(ang * 19.0 + phase * 2.4) * 0.5 + 0.5;
      const karst = Math.pow(n1 * 0.48 + n2 * 0.34 + n3 * 0.18, 1.35);
      const h = baseH + karst * peakH;
      const y = -8.0 + vy * h;
      const rNow = Math.hypot(vx, vz) - (1 - vy) * 18.0;
      pos.setXYZ(i, Math.cos(ang) * rNow, y, Math.sin(ang) * rNow);

      if (vy < 0.55) {
        tmp.copy(cLow).lerp(cHigh, vy / 0.55);
      } else {
        tmp.copy(cHigh).lerp(cMist, (vy - 0.55) / 0.45);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const mat = createWoodblockMaterial(shared, {
      color: '#FFFFFF',
      shadowTint: P.ink,
      vertexColors: true,
      hatchStrength: 0.26,
      shimmerStrength: 0.35,
      side: THREE.BackSide,
    });
    disposables.push(geo, mat);
    return new THREE.Mesh(geo, mat);
  };

  grp.add(makeRing(235, 18, 38, 0.6, '#26493E', '#3A6B5C', '#D8A866'));
  grp.add(makeRing(275, 26, 54, 1.9, '#1F3E52', '#3B5C78', '#E7B977'));
  grp.add(makeRing(320, 36, 74, 3.2, '#2B3B54', '#6E5B74', '#F4CC84'));
  return grp;
}

/**
 * Vast, Richly Pigmented Giấy Dó–Điệp Folk-Mythology World Canvas:
 * Expands terrain to 780×780 with vivid mineral-pigment meadows, golden terraced
 * rice washes, imperial crimson-gold courtyards, 360° Sơn Thủy karst horizon,
 * glowing moonlit Hồ Sen, 260 rising festival sky lanterns (Đèn Trời), and 450
 * floating woodblock petals.
 */
export function buildDongHoBiomes(
  shared: SharedWoodblockUniforms,
): BuiltWorldEnvironment {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'DongHoWorldEnvironment';
  const disposables: { dispose: () => void }[] = [];

  // 1. LUMINOUS GOLDEN-FESTIVAL TWILIGHT SKY DOME
  const skyGeo = new THREE.SphereGeometry(520, 36, 28);
  const skyMat = createPaperSkyMaterial(shared);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  worldGroup.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. 360-DEGREE LAYERED SƠN THỦY WOODBLOCK MOUNTAIN PANORAMA
  worldGroup.add(buildSonThuyHorizonRing(shared, disposables));

  // 3. CONTINUOUS VERTEX-COLORED GIẤY DÓ TERRAIN (780 x 780)
  const terrainGeo = new THREE.PlaneGeometry(780, 780, 176, 176);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colorArray = new Float32Array(posAttr.count * 3);

  const cPaperBase = new THREE.Color('#E3CF9E');
  const cSageMeadow = new THREE.Color('#658D65');
  const cMossHint = new THREE.Color('#3F6E56');
  const cRiceGold = new THREE.Color('#E5B53A');
  const cRiceDeep = new THREE.Color('#C48729');
  const cBrickYard = new THREE.Color('#C65A38');
  const cRoyalGold = new THREE.Color('#E8B243');
  const cPathCream = new THREE.Color('#F7E8C4');
  const cLakeBed = new THREE.Color('#193A52');
  const cStoneTerrace = new THREE.Color('#C59F76');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    // Rich mineral-pigment emerald-sage hills that frame bright vermilion & gold artworks
    tmpColor.copy(cPaperBase);
    const meadowWave = Math.sin(x * 0.032) * Math.cos(z * 0.032) * 0.5 + 0.5;
    tmpColor.lerp(cSageMeadow, 0.36 + meadowWave * 0.24);
    if (meadowWave > 0.58) tmpColor.lerp(cMossHint, 0.28);

    // Zone 1 warm imperial festival brick & golden sunburst plaza
    const d1 = Math.hypot(x, z - 92);
    if (d1 < 54) {
      tmpColor.lerp(cPathCream, Math.min(0.88, (54 - d1) / 18));
      if (d1 < 24) tmpColor.lerp(cBrickYard, 0.36);
      if (Math.abs(d1 - 14.5) < 1.8) tmpColor.lerp(cRoyalGold, 0.65);
    }

    // Zone 2 Dinh Lang grand terracotta & gold festival courtyard
    const d2 = Math.hypot(x, z);
    if (d2 < 50) {
      tmpColor.lerp(cBrickYard, Math.min(0.56, (50 - d2) / 20));
      if (d2 < 19) tmpColor.lerp(cPathCream, 0.52);
      if (Math.abs(d2 - 13.0) < 1.6 || Math.abs(d2 - 26.0) < 1.4) {
        tmpColor.lerp(cRoyalGold, 0.62);
      }
    }

    // Zone 3 luminous terraced golden rice fields with stepped contours
    const d3 = Math.hypot(x + 104, z + 12);
    if (d3 < 58) {
      const riceFactor = Math.min(0.84, (58 - d3) / 20);
      const terraceStripe = Math.sin(d3 * 0.72) * 0.5 + 0.5;
      tmpColor.lerp(terraceStripe > 0.5 ? cRiceGold : cRiceDeep, riceFactor);
    }

    // Zone 5 poetic jade-emerald four-seasons garden
    const d5 = Math.hypot(x + 66, z + 108);
    if (d5 < 52) {
      tmpColor.lerp(cMossHint, Math.min(0.56, (52 - d5) / 18));
      if (d5 < 21) tmpColor.lerp(cPathCream, 0.62);
    }

    // Zone 6 dramatic crimson-ochre sandstone epic citadel plateau
    const d6 = Math.hypot(x - 62, z + 110);
    if (d6 < 52) {
      tmpColor.lerp(cStoneTerrace, Math.min(0.82, (52 - d6) / 18));
      if (d6 < 22) tmpColor.lerp(cBrickYard, 0.28);
    }

    // Winding cream-gold processional avenues connecting all 6 realms
    const path12 = Math.abs(x - Math.sin(z * 0.05) * 4.5);
    if (z > -8 && z < 130 && path12 < 4.5) {
      tmpColor.lerp(cPathCream, 0.85);
    }
    const path23 = Math.abs(z + 6 - Math.sin(x * 0.045) * 4.0);
    if (x < 0 && x > -114 && path23 < 4.0) {
      tmpColor.lerp(cPathCream, 0.82);
    }
    const path24 = Math.abs(z + 6 - Math.cos(x * 0.045) * 3.8);
    if (x > 0 && x < 78 && path24 < 4.0) {
      tmpColor.lerp(cPathCream, 0.82);
    }
    const path25 = Math.abs((x + 33) * 0.85 - (z + 54) * 0.52);
    if (z < -6 && z > -114 && x < 6 && x > -74 && path25 < 4.6) {
      tmpColor.lerp(cPathCream, 0.76);
    }
    const path26 = Math.abs((x - 31) * 0.86 + (z + 55) * 0.48);
    if (z < -6 && z > -116 && x > -6 && x < 70 && path26 < 4.6) {
      tmpColor.lerp(cPathCream, 0.76);
    }

    // Zone 4 lotus pond deep indigo basin tint
    if (y < WATER_LEVEL + 0.25) {
      tmpColor.lerp(cLakeBed, 0.88);
    }

    colorArray[i * 3] = tmpColor.r;
    colorArray[i * 3 + 1] = tmpColor.g;
    colorArray[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createWoodblockMaterial(shared, {
    color: '#FFFFFF',
    shadowTint: P.paperShadow,
    vertexColors: true,
    hatchStrength: 0.16,
    shimmerStrength: 0.75,
    paperGrainStrength: 0.068,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  worldGroup.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 4. ZONE 4 WOODBLOCK LOTUS LAKE WATER SURFACE
  const lakeGeo = new THREE.PlaneGeometry(132, 120, 56, 56);
  lakeGeo.rotateX(-Math.PI / 2);
  const waterMat = createWoodblockWaterMaterial(shared, MOON_REFLECTION_CENTER);
  const lakeMesh = new THREE.Mesh(lakeGeo, waterMat);
  lakeMesh.position.set(MOON_REFLECTION_CENTER.x, WATER_LEVEL, MOON_REFLECTION_CENTER.y);
  worldGroup.add(lakeMesh);
  disposables.push(lakeGeo, waterMat);

  // 5. 260 INSTANCED GLOWING RISING SKY LANTERNS (ĐÈN TRỜI HỘI LÀNG)
  const lanternCount = 260;
  const lanternGeo = new THREE.CylinderGeometry(0.42, 0.28, 0.82, 8);
  const lanternMat = new THREE.MeshBasicMaterial({
    color: '#FFE08A',
    transparent: true,
    opacity: 0.92,
  });
  const skyLanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternCount);
  skyLanterns.frustumCulled = false;

  const lanternData = new Float32Array(lanternCount * 5); // x, y, z, speed, phase
  const lanternColors = [
    new THREE.Color('#FFCE5C'),
    new THREE.Color('#FF8C42'),
    new THREE.Color('#F25430'),
    new THREE.Color('#FFE8A3'),
  ];
  const _lDummy = new THREE.Object3D();

  for (let i = 0; i < lanternCount; i++) {
    const ang = (i / lanternCount) * Math.PI * 2 + (i % 11) * 0.43;
    const rad = 18 + ((i * 37) % 168);
    const lx = Math.cos(ang) * rad;
    const lz = Math.sin(ang) * rad;
    const ly = 8 + ((i * 19) % 46);
    const speed = 0.65 + (i % 7) * 0.11;
    const phase = i * 1.17;
    lanternData[i * 5] = lx;
    lanternData[i * 5 + 1] = ly;
    lanternData[i * 5 + 2] = lz;
    lanternData[i * 5 + 3] = speed;
    lanternData[i * 5 + 4] = phase;

    _lDummy.position.set(lx, ly, lz);
    const sc = 0.72 + (i % 5) * 0.22;
    _lDummy.scale.setScalar(sc);
    _lDummy.updateMatrix();
    skyLanterns.setMatrixAt(i, _lDummy.matrix);
    skyLanterns.setColorAt(i, lanternColors[i % lanternColors.length]);
  }
  skyLanterns.instanceMatrix.needsUpdate = true;
  if (skyLanterns.instanceColor) skyLanterns.instanceColor.needsUpdate = true;
  worldGroup.add(skyLanterns);
  disposables.push(lanternGeo, lanternMat);

  // 6. FLOATING WOODBLOCK PAPER PETALS & GOLDEN DIEP SPECKS (450 particles)
  const petalCount = 450;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalColors = new Float32Array(petalCount * 3);
  const petalSeeds = new Float32Array(petalCount);
  const petalVelocities = new Float32Array(petalCount * 3);
  const pCols = [
    new THREE.Color(P.vermilion),
    new THREE.Color(P.marigold),
    new THREE.Color('#FF9EB5'),
    new THREE.Color(P.paperLight),
    new THREE.Color(P.mossGreen),
  ];

  for (let i = 0; i < petalCount; i++) {
    petalPositions[i * 3] = (Math.random() - 0.5) * 460;
    petalPositions[i * 3 + 1] = 2.0 + Math.random() * 32;
    petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 460;

    petalVelocities[i * 3] = 0.35 + Math.random() * 0.55;
    petalVelocities[i * 3 + 1] = -(0.24 + Math.random() * 0.38);
    petalVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    petalSeeds[i] = Math.random();

    const c = pCols[i % pCols.length];
    petalColors[i * 3] = c.r;
    petalColors[i * 3 + 1] = c.g;
    petalColors[i * 3 + 2] = c.b;
  }

  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  petalGeo.setAttribute('color', new THREE.BufferAttribute(petalColors, 3));
  petalGeo.setAttribute('aSeed', new THREE.BufferAttribute(petalSeeds, 1));

  const petalMat = createWoodblockPetalMaterial(shared);
  const petalPoints = new THREE.Points(petalGeo, petalMat);
  worldGroup.add(petalPoints);
  disposables.push(petalGeo, petalMat);

  const update = (elapsed: number, delta: number) => {
    for (let i = 0; i < lanternCount; i++) {
      const idx = i * 5;
      let ly = lanternData[idx + 1] + lanternData[idx + 3] * delta;
      if (ly > 56) ly = 8.0;
      lanternData[idx + 1] = ly;
      const ph = lanternData[idx + 4];
      const lx = lanternData[idx] + Math.sin(elapsed * 0.45 + ph) * 1.15;
      const lz = lanternData[idx + 2] + Math.cos(elapsed * 0.38 + ph) * 1.15;
      const sc = (0.72 + (i % 5) * 0.22) * (0.94 + Math.sin(elapsed * 3.1 + ph) * 0.08);
      _lDummy.position.set(lx, ly, lz);
      _lDummy.rotation.set(
        Math.sin(elapsed * 0.9 + ph) * 0.08,
        elapsed * 0.35 + ph,
        Math.cos(elapsed * 0.8 + ph) * 0.08,
      );
      _lDummy.scale.setScalar(sc);
      _lDummy.updateMatrix();
      skyLanterns.setMatrixAt(i, _lDummy.matrix);
    }
    skyLanterns.instanceMatrix.needsUpdate = true;
  };

  return {
    worldGroup,
    petalsSystem: {
      points: petalPoints,
      velocities: petalVelocities,
    },
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      AssetRegistry.disposeAll();
    },
  };
}

