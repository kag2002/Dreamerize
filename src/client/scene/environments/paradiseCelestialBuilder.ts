import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createFountainWaterJetMaterial,
  createPhotorealCloudPuffMaterial,
  createYourNameShootingStarsMaterial
} from '../shaders/paradiseShader';
import {
  AngelInstanceEntry,
  buildLifelikePrayingAngelCircle
} from './paradiseAngelBuilder';

function pseudoRand(seed: number): number {
  const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!nonIndexed.attributes.normal) {
    nonIndexed.computeVertexNormals();
  }
  const posAttr = nonIndexed.attributes.position;
  if (!nonIndexed.attributes.uv && posAttr) {
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
  }
  for (const attrName of Object.keys(nonIndexed.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      nonIndexed.deleteAttribute(attrName);
    }
  }
  geo.dispose();
  return nonIndexed;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged ?? new THREE.BufferGeometry();
}

export interface ParadiseCelestialHandles {
  shootingStarsMat: THREE.ShaderMaterial;
  photorealCloudMat: THREE.ShaderMaterial;
  fountainJetMat: THREE.ShaderMaterial;
  haloRingMat: THREE.MeshBasicMaterial;
  angelEntries: AngelInstanceEntry[];
  floatingCrystals: THREE.InstancedMesh;
  floatingCrystalData: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    phase: number;
    rotSpeed: number;
  }>;
  sacredHalos: THREE.Mesh[];
  update: (elapsedTime: number) => void;
}

/**
 * Builds the 5 signature heavenly showcase systems for the upgraded Paradise Sanctuary:
 * 1. Billowy 3D cumulus cloud floor cushions blanketing the sanctuary ground & horizon walls
 * 2. "Your Name" (Kimi no Na wa) sparkling shooting stars streaking across the violet sky rift
 * 3. Luminous faceted crystal clusters, levitating shards & sacred golden-violet halo rings
 * 4. Monumental Grand European Baroque Tiered Water Fountain (Versailles Latona inspired) at center (0, 0, 2)
 * 5. Circle of 12 hovering praying angels facing inward toward the fountain with soft halos & feathered wings
 */
export function buildParadiseCelestialUpgrades(
  scene: THREE.Scene,
  carraraMarbleMat: THREE.MeshStandardMaterial,
  polishedGoldMat: THREE.MeshStandardMaterial,
  waterMat: THREE.ShaderMaterial,
  cloudBillowMat: THREE.ShaderMaterial,
  getHeight: (x: number, z: number) => number,
  extraMaterials: THREE.Material[]
): ParadiseCelestialHandles {
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  // =========================================================================
  // 1. PHOTOREALISTIC VOLUMETRIC FBM CUMULUS CLOUD DECK & CATHEDRAL BANKS
  //    (True cauliflower ridges, Beer-Lambert self-shadowing, Henyey-Greenstein silver-lining!)
  // =========================================================================
  void cloudBillowMat;
  const photorealCloudMat = createPhotorealCloudPuffMaterial([38, 44, -90], '#f7d6b5');
  extraMaterials.push(photorealCloudMat);

  const puffQuadGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
  const floorCloudCount = 360;
  const cloudSeeds = new Float32Array(floorCloudCount);
  const floorClouds = new THREE.InstancedMesh(puffQuadGeo, photorealCloudMat, floorCloudCount);
  floorClouds.name = 'PhotorealCumulusDeck';
  floorClouds.frustumCulled = false;
  const cCol = new THREE.Color();

  for (let i = 0; i < floorCloudCount; i++) {
    const r1 = pseudoRand(i * 4.31 + 1.7);
    const r2 = pseudoRand(i * 7.19 + 3.1);
    const r3 = pseudoRand(i * 11.43 + 5.9);
    cloudSeeds[i] = r1 * 17.3 + r2 * 9.1;
    let ang = (i / floorCloudCount) * Math.PI * 2 + (r1 - 0.5) * 0.22;
    let dist: number;
    let sx: number;
    let sy: number;
    let py: number;

    if (i < 110) {
      // Crisp low-profile sunlit cumulus cloud mounds around the plaza perimeter (kept strictly low near spawn so camera is NEVER inside fog!)
      dist = 14.5 + r2 * 28.0;
      const px = Math.cos(ang) * dist;
      const pz = 2.0 + Math.sin(ang) * dist;
      const inSpawnLane = Math.abs(px) < 9.5 && pz > 8.0 && pz < 34.0;
      sx = inSpawnLane ? 4.8 + r3 * 2.5 : 8.5 + r3 * 6.5;
      sy = inSpawnLane ? 1.4 + r1 * 0.6 : 2.8 + r1 * 2.2;
      py = getHeight(px, pz) + (inSpawnLane ? -0.85 : -0.15 + r1 * 0.75);
    } else if (i < 245) {
      // Dramatic sunlit billowing cumulus ramparts ringing the floating sanctuary (r = 46..118m)
      ang = ((i - 110) / 135) * Math.PI * 2 + (r1 - 0.5) * 0.16;
      dist = 46.0 + r2 * 72.0;
      sx = 22.0 + r3 * 26.0;
      sy = 14.0 + r1 * 18.0;
      py = -3.5 + r1 * 13.0;
    } else {
      // Towering photographic cathedral cumulus cloud towers framing the sky & 10x angel circle (r = 128..235m)
      ang = ((i - 245) / 115) * Math.PI * 2 + (r1 - 0.5) * 0.14;
      dist = 128.0 + r2 * 108.0;
      sx = 48.0 + r3 * 46.0;
      sy = 34.0 + r1 * 38.0;
      py = 10.0 + r1 * 32.0;
    }

    const px = Math.cos(ang) * dist;
    const pz = 2.0 + Math.sin(ang) * dist;
    tmpPos.set(px, py, pz);
    tmpQuat.identity();
    tmpScale.set(sx, sy, 1.0);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    floorClouds.setMatrixAt(i, tmpMat);

    // Subtle atmospheric sunlight variation (warm ivory-gold sunlit tops + pearlescent lavender glow)
    cCol.setRGB(0.97 + r1 * 0.03, 0.94 + r2 * 0.05, 0.96 + r3 * 0.04);
    floorClouds.setColorAt(i, cCol);
  }
  puffQuadGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(cloudSeeds, 1));
  floorClouds.instanceMatrix.needsUpdate = true;
  if (floorClouds.instanceColor) floorClouds.instanceColor.needsUpdate = true;
  scene.add(floorClouds);

  // =========================================================================
  // 2. "YOUR NAME" SPARKLING SHOOTING STARS & COMET STREAKS
  // =========================================================================
  const shootingStarsMat = createYourNameShootingStarsMaterial();
  extraMaterials.push(shootingStarsMat);

  const starCount = 52;
  const streakGeo = new THREE.PlaneGeometry(18.0, 0.85, 1, 1);
  const phases = new Float32Array(starCount);
  const speeds = new Float32Array(starCount);
  const shootingStars = new THREE.InstancedMesh(streakGeo, shootingStarsMat, starCount);
  shootingStars.name = 'YourNameShootingStars';
  shootingStars.frustumCulled = false;

  const meteorPalette = [
    new THREE.Color('#c084fc'), // luminous violet
    new THREE.Color('#f472b6'), // magenta-rose
    new THREE.Color('#38bdf8'), // electric comet cyan
    new THREE.Color('#fde047'), // golden starlight
    new THREE.Color('#e9d5ff')  // pearl lavender
  ];

  for (let i = 0; i < starCount; i++) {
    const r1 = pseudoRand(i * 5.13 + 2.1);
    const r2 = pseudoRand(i * 9.37 + 4.7);
    const r3 = pseudoRand(i * 13.71 + 8.3);
    // Concentrate shooting stars in front/above the sanctuary along the violet rift
    const ang = -Math.PI * 0.5 + (r1 - 0.5) * Math.PI * 1.45;
    const dist = 115 + r2 * 135;
    const py = 46 + r3 * 98;
    tmpPos.set(Math.cos(ang) * dist, py, Math.sin(ang) * dist);
    // Tilt cleanly downward-diagonal matching Makoto Shinkai comet angle
    tmpEuler.set(0.12 + (r1 - 0.5) * 0.25, -ang + Math.PI * 0.5, -0.38 + (r2 - 0.5) * 0.14);
    tmpQuat.setFromEuler(tmpEuler);
    const sc = 0.75 + r3 * 1.45;
    tmpScale.set(sc, 0.65 + r1 * 0.85, 1.0);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    shootingStars.setMatrixAt(i, tmpMat);
    shootingStars.setColorAt(i, meteorPalette[i % meteorPalette.length]);
    phases[i] = r1;
    speeds[i] = 0.08 + r2 * 0.14;
  }
  streakGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  streakGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
  shootingStars.instanceMatrix.needsUpdate = true;
  if (shootingStars.instanceColor) shootingStars.instanceColor.needsUpdate = true;
  scene.add(shootingStars);

  // =========================================================================
  // 3. LUMINOUS CELESTIAL CRYSTALS (pha lê) & SACRED HALO RINGS (hào quang)
  // =========================================================================
  const buildSingleCrystalGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const shaft = new THREE.CylinderGeometry(0.18, 0.34, 1.45, 6, 1);
    shaft.translate(0, 0.725, 0);
    const tip = new THREE.ConeGeometry(0.18, 0.55, 6, 1);
    tip.translate(0, 1.725, 0);
    const baseTip = new THREE.ConeGeometry(0.34, 0.42, 6, 1);
    baseTip.rotateX(Math.PI);
    baseTip.translate(0, -0.21, 0);
    parts.push(normalizeForMerge(shaft), normalizeForMerge(tip), normalizeForMerge(baseTip));
    return mergeParts(parts);
  };

  const singleCrystalGeo = buildSingleCrystalGeo();
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8ecff'),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.28,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.2,
    transparent: true,
    opacity: 0.76,
    flatShading: true
  });
  extraMaterials.push(crystalMat);

  // 28 Grounded multi-spire crystal clusters emerging from the clouds around the fountain & angel circle
  const clusterCount = 112; // 28 clusters x 4 crystal spires each
  const groundedCrystals = new THREE.InstancedMesh(singleCrystalGeo, crystalMat, clusterCount);
  groundedCrystals.name = 'CelestialCloudCrystals';
  const crystalPalette = [
    new THREE.Color('#e0f2fe'), // diamond ice-cyan
    new THREE.Color('#e9d5ff'), // celestial amethyst
    new THREE.Color('#fce7f3'), // rose-quartz pearl
    new THREE.Color('#fef3c7')  // sunlit golden quartz
  ];

  let cIdx = 0;
  for (let cl = 0; cl < 28; cl++) {
    const r1 = pseudoRand(cl * 3.7 + 1.1);
    const r2 = pseudoRand(cl * 6.3 + 2.5);
    const ang = (cl / 28) * Math.PI * 2 + (r1 - 0.5) * 0.14;
    const dist = 11.4 + (cl % 3) * 6.2 + r2 * 3.8;
    let cx = Math.cos(ang) * dist;
    const cz = 2.0 + Math.sin(ang) * dist;
    // Keep the central spawn vista corridor clear of tall crystals
    if (cz > 10.5 && Math.abs(cx) < 7.2) {
      cx = (cx >= 0 ? 1 : -1) * (7.8 + r1 * 4.2);
    }
    const baseY = getHeight(cx, cz) - 0.15;

    for (let s = 0; s < 4; s++) {
      const sr = pseudoRand(cIdx * 5.9 + 0.7);
      const sa = (s / 4) * Math.PI * 2 + cl * 0.7;
      const tilt = s === 0 ? 0.08 : 0.24 + sr * 0.28;
      const sx = s === 0 ? 1.05 + r1 * 0.6 : 0.55 + sr * 0.5;
      const sy = s === 0 ? 1.35 + r2 * 1.1 : 0.72 + sr * 0.78;
      tmpPos.set(cx + Math.cos(sa) * (s === 0 ? 0 : 0.45), baseY, cz + Math.sin(sa) * (s === 0 ? 0 : 0.45));
      tmpEuler.set(Math.cos(sa) * tilt, sa, Math.sin(sa) * tilt);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(sx, sy, sx);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      groundedCrystals.setMatrixAt(cIdx, tmpMat);
      groundedCrystals.setColorAt(cIdx, crystalPalette[(cl + s) % crystalPalette.length]);
      cIdx++;
    }
  }
  groundedCrystals.instanceMatrix.needsUpdate = true;
  if (groundedCrystals.instanceColor) groundedCrystals.instanceColor.needsUpdate = true;
  scene.add(groundedCrystals);

  // 32 Levitating slowly spinning crystal shards drifting in the aura around the sanctuary
  const floatCount = 32;
  const floatingCrystals = new THREE.InstancedMesh(singleCrystalGeo, crystalMat, floatCount);
  floatingCrystals.name = 'LevitatingCelestialCrystals';
  const floatingCrystalData: ParadiseCelestialHandles['floatingCrystalData'] = [];
  for (let i = 0; i < floatCount; i++) {
    const r1 = pseudoRand(i * 4.7 + 19.1);
    const r2 = pseudoRand(i * 8.3 + 23.7);
    const ang = (i / floatCount) * Math.PI * 2 + r1 * 0.2;
    const dist = 10.5 + r2 * 22.0;
    const fx = Math.cos(ang) * dist;
    const fz = 2.0 + Math.sin(ang) * dist;
    const fy = 2.4 + r1 * 5.2;
    const sc = 0.28 + r2 * 0.34;
    floatingCrystalData.push({
      x: fx,
      y: fy,
      z: fz,
      sx: sc,
      sy: sc * (1.25 + r1 * 0.45),
      sz: sc,
      phase: r1 * Math.PI * 2,
      rotSpeed: 0.45 + r2 * 0.65
    });
    tmpPos.set(fx, fy, fz);
    tmpQuat.identity();
    tmpScale.set(sc, sc * 1.35, sc);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    floatingCrystals.setMatrixAt(i, tmpMat);
    floatingCrystals.setColorAt(i, crystalPalette[i % crystalPalette.length]);
  }
  floatingCrystals.instanceMatrix.needsUpdate = true;
  if (floatingCrystals.instanceColor) floatingCrystals.instanceColor.needsUpdate = true;
  scene.add(floatingCrystals);

  // Sacred Celestial Halo Rings framing the grand fountain & sanctuary sky
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fde68a'),
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  extraMaterials.push(haloRingMat);

  const violetHaloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#c4b5fd'),
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  extraMaterials.push(violetHaloMat);

  const sacredHalos: THREE.Mesh[] = [];
  const haloSpecs = [
    { r: 10.2, tube: 0.07, y: 12.6, tiltX: Math.PI * 0.5, mat: haloRingMat, name: 'FountainCrownHalo' },
    { r: 36.0, tube: 0.12, y: 46.0, tiltX: Math.PI * 0.5 + 0.08, mat: violetHaloMat, name: 'SanctuaryOuterHalo' },
    { r: 54.0, tube: 0.14, y: 66.0, tiltX: Math.PI * 0.5 - 0.06, mat: haloRingMat, name: 'SkyCelestialHalo' }
  ];
  for (const hs of haloSpecs) {
    const ringGeo = new THREE.TorusGeometry(hs.r, hs.tube, 10, 96);
    const ringMesh = new THREE.Mesh(ringGeo, hs.mat);
    ringMesh.name = hs.name;
    ringMesh.position.set(0, hs.y, 2.0);
    ringMesh.rotation.x = hs.tiltX;
    scene.add(ringMesh);
    sacredHalos.push(ringMesh);
  }

  // =========================================================================
  // 4. GRAND EUROPEAN BAROQUE TIERED WATER FOUNTAIN AT CENTER (0, 0, 2.0)
  // =========================================================================
  const fCx = 0.0;
  const fCz = 2.0;
  const marbleParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const jetParts: THREE.BufferGeometry[] = [];

  // 4a. Wide circular Carrara marble coping basin wall (r = 8.4m) + 8 carved corner pedestals
  const outerRimWall = new THREE.CylinderGeometry(8.55, 8.75, 0.72, 48, 1, true);
  outerRimWall.translate(fCx, 0.34, fCz);
  marbleParts.push(normalizeForMerge(outerRimWall));

  const innerRimWall = new THREE.CylinderGeometry(8.10, 8.10, 0.72, 48, 1, true);
  innerRimWall.translate(fCx, 0.34, fCz);
  marbleParts.push(normalizeForMerge(innerRimWall));

  const copingCap = new THREE.TorusGeometry(8.32, 0.28, 10, 64);
  copingCap.rotateX(Math.PI * 0.5);
  copingCap.translate(fCx, 0.70, fCz);
  marbleParts.push(normalizeForMerge(copingCap));

  const copingGoldTrim = new THREE.TorusGeometry(8.58, 0.065, 8, 64);
  copingGoldTrim.rotateX(Math.PI * 0.5);
  copingGoldTrim.translate(fCx, 0.68, fCz);
  goldParts.push(normalizeForMerge(copingGoldTrim));

  // 8 European baroque urn pedestals around outer coping
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const px = fCx + Math.cos(a) * 8.35;
    const pz = fCz + Math.sin(a) * 8.35;
    const ped = new THREE.CylinderGeometry(0.42, 0.52, 1.05, 8);
    ped.translate(px, 0.52, pz);
    marbleParts.push(normalizeForMerge(ped));
    const finial = new THREE.SphereGeometry(0.24, 12, 8);
    finial.translate(px, 1.24, pz);
    goldParts.push(normalizeForMerge(finial));
  }

  // 4b. Grand Multi-Tiered Baroque Sculpted Fountain Core (Lathe profile + scalloped bowls)
  // Tier 1 Broad Pedestal Drum (y = 0..2.1m, r = 4.2m -> 4.6m scalloped bowl)
  const tier1Profile = [
    new THREE.Vector2(4.75, 0.0),
    new THREE.Vector2(4.45, 0.55),
    new THREE.Vector2(3.85, 0.85),
    new THREE.Vector2(3.55, 1.55),
    new THREE.Vector2(4.45, 1.95),
    new THREE.Vector2(4.65, 2.22),
    new THREE.Vector2(4.25, 2.28),
    new THREE.Vector2(3.95, 2.02),
    new THREE.Vector2(0.0, 1.98)
  ];
  const tier1Geo = new THREE.LatheGeometry(tier1Profile, 36);
  tier1Geo.translate(fCx, 0.0, fCz);
  marbleParts.push(normalizeForMerge(tier1Geo));

  const tier1GoldRing = new THREE.TorusGeometry(4.62, 0.08, 8, 48);
  tier1GoldRing.rotateX(Math.PI * 0.5);
  tier1GoldRing.translate(fCx, 2.20, fCz);
  goldParts.push(normalizeForMerge(tier1GoldRing));

  // Tier 2 Fluted Classical Column & Carved Shell Basin (y = 2.0..4.9m, r = 3.05m bowl)
  const tier2Profile = [
    new THREE.Vector2(2.35, 2.0),
    new THREE.Vector2(1.95, 2.45),
    new THREE.Vector2(1.45, 3.35),
    new THREE.Vector2(1.75, 4.15),
    new THREE.Vector2(2.95, 4.62),
    new THREE.Vector2(3.15, 4.92),
    new THREE.Vector2(2.80, 4.96),
    new THREE.Vector2(2.45, 4.68),
    new THREE.Vector2(0.0, 4.62)
  ];
  const tier2Geo = new THREE.LatheGeometry(tier2Profile, 32);
  tier2Geo.translate(fCx, 0.0, fCz);
  marbleParts.push(normalizeForMerge(tier2Geo));

  const tier2GoldRing = new THREE.TorusGeometry(3.12, 0.07, 8, 40);
  tier2GoldRing.rotateX(Math.PI * 0.5);
  tier2GoldRing.translate(fCx, 4.90, fCz);
  goldParts.push(normalizeForMerge(tier2GoldRing));

  // 8 Sculpted Classical Balusters ringing Tier 1 & Tier 2
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const bx = fCx + Math.cos(ba) * 2.55;
    const bz = fCz + Math.sin(ba) * 2.55;
    const baluster = new THREE.CylinderGeometry(0.18, 0.24, 1.95, 10);
    baluster.translate(bx, 3.15, bz);
    marbleParts.push(normalizeForMerge(baluster));
    const cap = new THREE.SphereGeometry(0.24, 10, 8);
    cap.translate(bx, 4.22, bz);
    goldParts.push(normalizeForMerge(cap));
  }

  // Tier 3 Ornate Chalice Basin (y = 4.6..7.3m, r = 1.85m bowl)
  const tier3Profile = [
    new THREE.Vector2(1.25, 4.6),
    new THREE.Vector2(0.95, 5.25),
    new THREE.Vector2(0.80, 6.25),
    new THREE.Vector2(1.75, 6.95),
    new THREE.Vector2(1.92, 7.26),
    new THREE.Vector2(1.65, 7.30),
    new THREE.Vector2(1.35, 7.04),
    new THREE.Vector2(0.0, 7.0)
  ];
  const tier3Geo = new THREE.LatheGeometry(tier3Profile, 28);
  tier3Geo.translate(fCx, 0.0, fCz);
  marbleParts.push(normalizeForMerge(tier3Geo));

  const tier3GoldRing = new THREE.TorusGeometry(1.90, 0.06, 8, 36);
  tier3GoldRing.rotateX(Math.PI * 0.5);
  tier3GoldRing.translate(fCx, 7.24, fCz);
  goldParts.push(normalizeForMerge(tier3GoldRing));

  // Tier 4 Gilded European Crown Spire Finial & Radiant Celestial Orb (y = 7.0..10.6m)
  const spireProfile = [
    new THREE.Vector2(0.68, 7.0),
    new THREE.Vector2(0.48, 7.8),
    new THREE.Vector2(0.62, 8.35),
    new THREE.Vector2(0.32, 9.2),
    new THREE.Vector2(0.14, 10.1),
    new THREE.Vector2(0.0, 10.45)
  ];
  const spireGeo = new THREE.LatheGeometry(spireProfile, 20);
  spireGeo.translate(fCx, 0.0, fCz);
  goldParts.push(normalizeForMerge(spireGeo));

  const crownOrb = new THREE.SphereGeometry(0.42, 16, 12);
  crownOrb.translate(fCx, 10.65, fCz);
  goldParts.push(normalizeForMerge(crownOrb));

  // Gilded spout rosettes on Tier 1 & Tier 2
  for (let s = 0; s < 12; s++) {
    const sa = (s / 12) * Math.PI * 2;
    const sp1 = new THREE.ConeGeometry(0.16, 0.38, 8);
    sp1.rotateZ(-Math.PI * 0.5);
    sp1.rotateY(-sa);
    sp1.translate(fCx + Math.cos(sa) * 4.55, 2.08, fCz + Math.sin(sa) * 4.55);
    goldParts.push(normalizeForMerge(sp1));
  }

  const fountainMarbleMesh = new THREE.Mesh(mergeParts(marbleParts), carraraMarbleMat);
  fountainMarbleMesh.name = 'GrandEuropeanFountainMarble';
  fountainMarbleMesh.castShadow = true;
  fountainMarbleMesh.receiveShadow = true;
  scene.add(fountainMarbleMesh);

  const fountainGoldMesh = new THREE.Mesh(mergeParts(goldParts), polishedGoldMat);
  fountainGoldMesh.name = 'GrandEuropeanFountainGold';
  fountainGoldMesh.castShadow = true;
  scene.add(fountainGoldMesh);

  // Shimmering tiered water discs inside Tier 1, Tier 2, Tier 3 bowls
  const tierWaters = [
    { r: 4.18, y: 2.14, name: 'FountainWaterTier1' },
    { r: 2.72, y: 4.84, name: 'FountainWaterTier2' },
    { r: 1.56, y: 7.18, name: 'FountainWaterTier3' }
  ];
  for (const tw of tierWaters) {
    const wGeo = new THREE.CircleGeometry(tw.r, 36);
    wGeo.rotateX(-Math.PI * 0.5);
    const wMesh = new THREE.Mesh(wGeo, waterMat);
    wMesh.name = tw.name;
    wMesh.position.set(fCx, tw.y, fCz);
    scene.add(wMesh);
  }

  // 4c. Animated Parabolic Sparkling Water Jet Arcs & Dramatic Vertical Plumes (Versailles Latona style!)
  const addWaterArc = (
    start: THREE.Vector3,
    apex: THREE.Vector3,
    end: THREE.Vector3,
    radius: number,
    segs = 18
  ) => {
    const curve = new THREE.QuadraticBezierCurve3(start, apex, end);
    const tube = new THREE.TubeGeometry(curve, segs, radius, 6, false);
    jetParts.push(normalizeForMerge(tube));
  };

  // 16 outer inward-arching jets springing from basin perimeter into Tier 1!
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 7.65, 0.25, fCz + Math.sin(a) * 7.65);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 5.65, 3.65, fCz + Math.sin(a) * 5.65);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 3.65, 2.15, fCz + Math.sin(a) * 3.65);
    addWaterArc(p0, pMid, p1, 0.085);
  }

  // 12 Tier-1 outward cascading arcs -> main basin
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 4.55, 2.12, fCz + Math.sin(a) * 4.55);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 5.75, 2.85, fCz + Math.sin(a) * 5.75);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 6.55, 0.10, fCz + Math.sin(a) * 6.55);
    addWaterArc(p0, pMid, p1, 0.08);
  }

  // 10 Tier-2 outward cascading arcs -> Tier 1
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 3.02, 4.86, fCz + Math.sin(a) * 3.02);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 3.75, 5.42, fCz + Math.sin(a) * 3.75);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 4.08, 2.14, fCz + Math.sin(a) * 4.08);
    addWaterArc(p0, pMid, p1, 0.07);
  }

  // 8 Crown Tier-3 high fountain arcs arching down into Tier 2
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 0.45, 9.85, fCz + Math.sin(a) * 0.45);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 1.95, 11.45, fCz + Math.sin(a) * 1.95);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 2.55, 4.85, fCz + Math.sin(a) * 2.55);
    addWaterArc(p0, pMid, p1, 0.075);
  }

  // Dramatic tall central European spire plume (y = 10.6 -> 14.4m) + 6 outer vertical plumes!
  const centralPlume = new THREE.CylinderGeometry(0.45, 0.14, 3.85, 12, 1, true);
  centralPlume.translate(fCx, 12.55, fCz);
  jetParts.push(normalizeForMerge(centralPlume));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const pl = new THREE.CylinderGeometry(0.32, 0.10, 4.4, 10, 1, true);
    pl.translate(fCx + Math.cos(a) * 6.95, 2.25, fCz + Math.sin(a) * 6.95);
    jetParts.push(normalizeForMerge(pl));
  }

  const fountainJetMat = createFountainWaterJetMaterial();
  extraMaterials.push(fountainJetMat);
  const fountainJetsMesh = new THREE.Mesh(mergeParts(jetParts), fountainJetMat);
  fountainJetsMesh.name = 'GrandEuropeanFountainWaterJets';
  scene.add(fountainJetsMesh);

  // =========================================================================
  // 5. COLOSSAL 10x CIRCLE OF 24 LIFELIKE DAZZLING PRAYING SERAPH ANGELS
  //    (r = 142..170m, sculpted human anatomy, flowing hair, pleated silk gown,
  //     3-tier feathered wings, blinding HDR sunburst & radiant halos!)
  // =========================================================================
  const angelCircle = buildLifelikePrayingAngelCircle(
    scene,
    fCx,
    fCz,
    polishedGoldMat,
    extraMaterials
  );

  // =========================================================================
  // ZERO-ALLOCATION PER-FRAME UPDATE HANDLE
  // =========================================================================
  const update = (elapsedTime: number) => {
    photorealCloudMat.uniforms.uTime.value = elapsedTime;
    shootingStarsMat.uniforms.uTime.value = elapsedTime;
    fountainJetMat.uniforms.uTime.value = elapsedTime;
    angelCircle.update(elapsedTime);

    // Slow majestic rotation of sacred heavenly halo rings
    for (let i = 0; i < sacredHalos.length; i++) {
      sacredHalos[i].rotation.z = elapsedTime * (i % 2 === 0 ? 0.08 : -0.06);
    }

    // Levitating crystal shards hovering & rotating softly
    for (let i = 0; i < floatingCrystalData.length; i++) {
      const c = floatingCrystalData[i];
      tmpPos.set(c.x, c.y + Math.sin(elapsedTime * 1.2 + c.phase) * 0.42, c.z);
      tmpEuler.set(0.18 * Math.sin(elapsedTime * 0.7 + c.phase), elapsedTime * c.rotSpeed + c.phase, 0.12);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(c.sx, c.sy, c.sz);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      floatingCrystals.setMatrixAt(i, tmpMat);
    }
    floatingCrystals.instanceMatrix.needsUpdate = true;
  };

  return {
    shootingStarsMat,
    photorealCloudMat,
    fountainJetMat,
    haloRingMat,
    angelEntries: angelCircle.entries,
    floatingCrystals,
    floatingCrystalData,
    sacredHalos,
    update
  };
}
