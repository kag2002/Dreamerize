import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createFountainDropletSprayMaterial,
  createFountainSplashRingMaterial,
  createFountainWaterJetMaterial,
  createPhotorealCloudPuffMaterial,
  createWaterfallSprayMaterial,
  createYourNameShootingStarsMaterial
} from '../../shaders/paradiseShader';
import { applyWorldSpaceWeathering } from '../../textures/pbrTextures';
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

function applyBoxPlanarUVs(geo: THREE.BufferGeometry, tileScale = 0.65): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return geo;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = px * tileScale;
      uvs[i * 2 + 1] = pz * tileScale;
    } else if (nx >= nz) {
      uvs[i * 2] = pz * tileScale;
      uvs[i * 2 + 1] = py * tileScale;
    } else {
      uvs[i * 2] = px * tileScale;
      uvs[i * 2 + 1] = py * tileScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function applyLatheCylindricalUVs(
  geo: THREE.BufferGeometry,
  uTiles: number,
  vScale: number
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return geo;

  // Compute continuous profile arc-length along Y/R so horizontal mortar courses stay perfectly level
  // while preserving LatheGeometry's seamless u wrapping around 360 degrees.
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const rad = Math.hypot(px, pz);
    const uOrig = uv.getX(i);
    uv.setXY(i, uOrig * uTiles, (py * 0.78 + rad * 0.36) * vScale);
  }
  uv.needsUpdate = true;
  return geo;
}

const SATELLITE_EXCLUSION_DISCS: ReadonlyArray<[number, number, number]> = [
  [64, -36, 13.0],
  [-64, -34, 14.0],
  [52, 44, 12.0],
  [-54, 38, 12.5],
  [-46, -74, 14.0],
  [48, -70, 13.0],
  [0, -118, 16.0],
  [0, 114, 13.5],
  [126, 24, 15.0],
  [-128, 22, 15.0],
  [114, -78, 15.0],
  [-116, -76, 14.5],
  [-64, -58, 11.0],
  [-34, -94, 11.5],
  [32, -96, 11.5],
  [68, -56, 11.0],
  [-98, 16, 11.5],
  [96, 22, 11.0]
];

function isOverWalkablePlatform(x: number, z: number, pad = 0): boolean {
  const absX = Math.abs(x);
  if (Math.hypot(x, z) < 46.5 + pad) return true;
  if (Math.hypot(absX - 48.0, z + 10.0) < 15.5 + pad) return true;
  if (Math.hypot(absX - 84.0, z + 10.0) < 21.5 + pad) return true;
  if (Math.hypot(x, z - 74.0) < 22.5 + pad) return true;
  if (Math.hypot(x, z + 76.0) < 21.5 + pad) return true;
  if (Math.abs(z + 10.0) < 8.5 + pad && absX < 74.0 + pad) return true;
  if (absX < 8.5 + pad && z > -72.0 - pad && z < 68.0 + pad) return true;
  for (let i = 0; i < SATELLITE_EXCLUSION_DISCS.length; i++) {
    const [sx, sz, sr] = SATELLITE_EXCLUSION_DISCS[i];
    if (Math.hypot(x - sx, z - sz) < sr + pad) return true;
  }
  return false;
}

function buildCraggyRockOutcropBase(seed: number, rx: number, ry: number, rz: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 22, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const shelf = Math.sin(vy * 9.0 + seed) * 0.08 + Math.cos(ang * 3.0 + seed * 1.4) * 0.14;
    const facet = 1.0 - Math.abs(Math.sin(ang * 5.0 - vy * 2.1 + seed)) * 0.18;
    const scaleR = 0.85 + shelf * 0.5 + (facet - 0.85) * 0.6;
    vx *= rx * scaleR;
    vz *= rz * scaleR;
    vy = vy < 0 ? vy * ry * 0.45 : Math.min(0.68, vy) * ry;
    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return applyBoxPlanarUVs(geo, 0.35);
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
 * 1. Perimeter & horizon cumulus cloud decks strictly below walkable sanctuary platforms
 * 2. Sparkling shooting stars streaking across the celestial sky
 * 3. Grounded stepped marble-and-quartz crystal outcrops in weathered mossy rock bases + sacred halo rings
 * 4. Monumental Grand European Baroque Tiered Water Fountain with >=48-seg Corinthian columns & tarnished bronze
 * 5. Sculpted classical alabaster/marble & gilded-bronze celestial angel statues in varied poses
 */
export function buildParadiseCelestialUpgrades(
  scene: THREE.Scene,
  carraraMarbleMat: THREE.MeshStandardMaterial,
  polishedGoldMat: THREE.MeshStandardMaterial,
  waterMat: THREE.ShaderMaterial,
  cloudBillowMat: THREE.ShaderMaterial,
  getHeight: (x: number, z: number) => number,
  extraMaterials: THREE.Material[],
  gildedBronzeMat?: THREE.MeshStandardMaterial,
  angelIslandCliffMat?: THREE.Material
): ParadiseCelestialHandles {
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const bronzeMat = gildedBronzeMat ?? polishedGoldMat;

  // =========================================================================
  // 1. PHOTOREALISTIC VOLUMETRIC FBM CUMULUS CLOUD DECK & CATHEDRAL BANKS
  //    (Placed strictly OUTSIDE and BELOW walkable platforms — zero floor slicing!)
  // =========================================================================
  void cloudBillowMat;
  const photorealCloudMat = createPhotorealCloudPuffMaterial([52, 33, -78], '#b8cbe8');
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
      // Soft cumulus cushions hugging the cliff underside strictly BELOW walkable rim (y = -13.2..-9.8)
      ang = (i / 110) * Math.PI * 2 + (r1 - 0.5) * 0.14;
      dist = 49.0 + r2 * 22.0;
      let px = Math.cos(ang) * dist;
      let pz = Math.sin(ang) * dist;
      let attempts = 0;
      while (isOverWalkablePlatform(px, pz, 5.5) && attempts < 8) {
        ang += 0.24;
        dist += 10.0;
        px = Math.cos(ang) * dist;
        pz = Math.sin(ang) * dist;
        attempts++;
      }
      sx = 11.5 + r3 * 8.0;
      sy = 4.6 + r1 * 3.0;
      py = -13.0 + r1 * 2.4;
    } else if (i < 245) {
      // Billowing cumulus ramparts ringing the floating sanctuary strictly BELOW island & bridge decks
      ang = ((i - 110) / 135) * Math.PI * 2 + (r1 - 0.5) * 0.16;
      dist = 62.0 + r2 * 76.0;
      sx = 22.0 + r3 * 18.0;
      sy = 9.5 + r1 * 6.5;
      const cloudPad = sx * 0.45;
      let px = Math.cos(ang) * dist;
      let pz = Math.sin(ang) * dist;
      let attempts = 0;
      while (isOverWalkablePlatform(px, pz, cloudPad) && attempts < 12) {
        ang += 0.28;
        dist += 14.0;
        px = Math.cos(ang) * dist;
        pz = Math.sin(ang) * dist;
        attempts++;
      }
      py = isOverWalkablePlatform(px, pz, cloudPad) ? -14.5 : -11.2 + r1 * 2.8;
    } else {
      // Towering golden-hour cumulus horizon banks framing the distant sky (r = 152..268m)
      ang = ((i - 245) / 115) * Math.PI * 2 + (r1 - 0.5) * 0.14;
      dist = 152.0 + r2 * 116.0;
      sx = 48.0 + r3 * 44.0;
      sy = 30.0 + r1 * 30.0;
      py = 1.0 + r1 * 22.0;
    }

    const px = Math.cos(ang) * dist;
    const pz = Math.sin(ang) * dist;
    tmpPos.set(px, py, pz);
    tmpQuat.identity();
    tmpScale.set(sx, sy, 1.0);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    floorClouds.setMatrixAt(i, tmpMat);

    cCol.setRGB(0.96 + r1 * 0.04, 0.93 + r2 * 0.05, 0.95 + r3 * 0.05);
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

  const starCount = 44;
  const streakGeo = new THREE.PlaneGeometry(18.0, 0.72, 1, 1);
  const phases = new Float32Array(starCount);
  const speeds = new Float32Array(starCount);
  const shootingStars = new THREE.InstancedMesh(streakGeo, shootingStarsMat, starCount);
  shootingStars.name = 'YourNameShootingStars';
  shootingStars.frustumCulled = false;

  const meteorPalette = [
    new THREE.Color('#c084fc'),
    new THREE.Color('#f472b6'),
    new THREE.Color('#38bdf8'),
    new THREE.Color('#fde047'),
    new THREE.Color('#e9d5ff')
  ];

  for (let i = 0; i < starCount; i++) {
    const r1 = pseudoRand(i * 5.13 + 2.1);
    const r2 = pseudoRand(i * 9.37 + 4.7);
    const r3 = pseudoRand(i * 13.71 + 8.3);
    const ang = -Math.PI * 0.5 + (r1 - 0.5) * Math.PI * 1.45;
    const dist = 125 + r2 * 135;
    const py = 52 + r3 * 98;
    tmpPos.set(Math.cos(ang) * dist, py, Math.sin(ang) * dist);
    tmpEuler.set(0.12 + (r1 - 0.5) * 0.25, -ang + Math.PI * 0.5, -0.38 + (r2 - 0.5) * 0.14);
    tmpQuat.setFromEuler(tmpEuler);
    const sc = 0.75 + r3 * 1.35;
    tmpScale.set(sc, 0.65 + r1 * 0.75, 1.0);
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
  // 3. GROUNDED STEPPED MARBLE-AND-QUARTZ CRYSTAL OUTCROPS IN MOSSY ROCK BASES
  //    (Transmission + IOR 1.55 + Contact AO — ZERO stray floating mid-air crystals!)
  // =========================================================================
  const buildSingleCrystalGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const shaft = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.16, 0.30, 1.35, 6, 1), 0.5);
    shaft.translate(0, 0.675, 0);
    const tip = applyBoxPlanarUVs(new THREE.ConeGeometry(0.16, 0.48, 6, 1), 0.5);
    tip.translate(0, 1.59, 0);
    parts.push(normalizeForMerge(shaft), normalizeForMerge(tip));
    const merged = mergeParts(parts);
    merged.computeVertexNormals();
    return merged;
  };

  const singleCrystalGeo = buildSingleCrystalGeo();
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cceeff'),
    emissive: new THREE.Color('#256d9c'),
    emissiveIntensity: 0.28,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.84,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.55,
    iridescenceIOR: 1.33,
    envMapIntensity: 1.75,
    flatShading: true
  });
  extraMaterials.push(crystalMat);

  const mossyOutcropMat = applyWorldSpaceWeathering(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7b766c'),
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.55
    }),
    {
      macroScale: 0.45,
      mossHeight: 0.55,
      mossColor: '#3f6e38',
      dampRoughness: 0.48,
      dirtTint: '#4d463c'
    }
  );
  extraMaterials.push(mossyOutcropMat);

  // 14 Thoughtfully placed grounded quartz outcrops in garden beds, waterfall heads & bridge landings
  const outcropSites: Array<{ x: number; z: number; scale: number }> = [
    { x: -12.5, z: 24.5, scale: 1.05 },
    { x: 13.0, z: 24.0, scale: 1.08 },
    { x: -26.5, z: 12.5, scale: 1.15 },
    { x: 26.5, z: 12.0, scale: 1.12 },
    { x: -16.0, z: 9.5, scale: 0.95 },
    { x: 16.5, z: 9.0, scale: 0.95 },
    { x: -27.5, z: -2.0, scale: 1.18 },
    { x: 27.5, z: -3.5, scale: 1.14 },
    { x: -21.0, z: -24.0, scale: 1.10 },
    { x: 21.5, z: -23.5, scale: 1.12 },
    { x: -33.0, z: -16.5, scale: 1.22 },
    { x: 33.5, z: -17.0, scale: 1.20 },
    { x: -50.5, z: -16.5, scale: 1.05 },
    { x: 50.5, z: -16.5, scale: 1.05 }
  ];

  const rockBaseParts: THREE.BufferGeometry[] = [];
  const stepMarbleParts: THREE.BufferGeometry[] = [];
  const spiresPerOutcrop = 7;
  const totalOutcropCrystals = outcropSites.length * spiresPerOutcrop;
  const groundedCrystals = new THREE.InstancedMesh(singleCrystalGeo, crystalMat, totalOutcropCrystals);
  groundedCrystals.name = 'CelestialCloudCrystals';

  const crystalPalette = [
    new THREE.Color('#dff4ff'),
    new THREE.Color('#e9d5ff'),
    new THREE.Color('#e0f7fa'),
    new THREE.Color('#fef3c7')
  ];

  let cIdx = 0;
  for (let cl = 0; cl < outcropSites.length; cl++) {
    const site = outcropSites[cl];
    const r1 = pseudoRand(cl * 3.7 + 1.1);
    const r2 = pseudoRand(cl * 6.3 + 2.5);
    const baseY = getHeight(site.x, site.z);
    const sc = site.scale;

    // Weathered mossy craggy rock base + dark contact skirt
    const mainBoulder = buildCraggyRockOutcropBase(cl * 4.3 + 1.2, 1.55 * sc, 0.78 * sc, 1.42 * sc);
    mainBoulder.rotateY(r1 * Math.PI * 2);
    mainBoulder.translate(site.x, baseY + 0.14 * sc, site.z);
    rockBaseParts.push(normalizeForMerge(mainBoulder));

    for (let sb = 0; sb < 2; sb++) {
      const sAng = r2 * Math.PI * 2 + sb * 2.4;
      const sideBoulder = buildCraggyRockOutcropBase(cl * 9.1 + sb * 3.7, 0.92 * sc, 0.52 * sc, 0.85 * sc);
      sideBoulder.rotateY(sAng);
      sideBoulder.translate(
        site.x + Math.cos(sAng) * 0.95 * sc,
        baseY + 0.06 * sc,
        site.z + Math.sin(sAng) * 0.95 * sc
      );
      rockBaseParts.push(normalizeForMerge(sideBoulder));
    }

    // Stepped hexagonal Carrara marble mineral cradle slabs anchoring the crystal cluster
    const stepA = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.95 * sc, 1.12 * sc, 0.24 * sc, 6), 0.7);
    stepA.rotateY(r1 * Math.PI);
    stepA.translate(site.x, baseY + 0.42 * sc, site.z);
    stepMarbleParts.push(normalizeForMerge(stepA));

    const stepB = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.62 * sc, 0.78 * sc, 0.22 * sc, 6), 0.7);
    stepB.rotateY(r1 * Math.PI + 0.4);
    stepB.translate(site.x, baseY + 0.62 * sc, site.z);
    stepMarbleParts.push(normalizeForMerge(stepB));

    // 7 faceted quartz crystal spires emerging cleanly from inside the marble-and-moss cradle
    for (let s = 0; s < spiresPerOutcrop; s++) {
      const sr = pseudoRand(cIdx * 5.9 + 0.7);
      const sa = (s / spiresPerOutcrop) * Math.PI * 2 + cl * 0.85;
      const isCenter = s === 0;
      const radOff = isCenter ? 0.0 : (0.34 + sr * 0.36) * sc;
      const tilt = isCenter ? 0.06 : 0.22 + sr * 0.32;
      const sx = (isCenter ? 1.05 + r1 * 0.35 : 0.48 + sr * 0.42) * sc;
      const sy = (isCenter ? 1.45 + r2 * 0.65 : 0.68 + sr * 0.65) * sc;

      tmpPos.set(
        site.x + Math.cos(sa) * radOff,
        baseY + (isCenter ? 0.55 : 0.42) * sc,
        site.z + Math.sin(sa) * radOff
      );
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

  const outcropRocksMesh = new THREE.Mesh(mergeParts(rockBaseParts), mossyOutcropMat);
  outcropRocksMesh.name = 'CrystalOutcropMossyRocks';
  outcropRocksMesh.castShadow = true;
  outcropRocksMesh.receiveShadow = true;
  scene.add(outcropRocksMesh);

  const outcropMarbleMesh = new THREE.Mesh(mergeParts(stepMarbleParts), carraraMarbleMat);
  outcropMarbleMesh.name = 'CrystalOutcropMarblePlinths';
  outcropMarbleMesh.castShadow = true;
  outcropMarbleMesh.receiveShadow = true;
  scene.add(outcropMarbleMesh);

  // Zero mid-air stray floating crystals (interface handle kept empty cleanly)
  const floatingCrystalData: ParadiseCelestialHandles['floatingCrystalData'] = [];
  const floatingCrystals = new THREE.InstancedMesh(singleCrystalGeo, crystalMat, 1);
  floatingCrystals.count = 0;
  floatingCrystals.visible = false;

  // Sacred Celestial Halo Rings framing the grand fountain & sanctuary sky
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fde68a'),
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  extraMaterials.push(haloRingMat);

  const violetHaloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#c4b5fd'),
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  extraMaterials.push(violetHaloMat);

  const sacredHalos: THREE.Mesh[] = [];
  const haloSpecs = [
    { r: 10.2, tube: 0.065, y: 12.6, tiltX: Math.PI * 0.5, mat: haloRingMat, name: 'FountainCrownHalo' },
    { r: 36.0, tube: 0.11, y: 46.0, tiltX: Math.PI * 0.5 + 0.08, mat: violetHaloMat, name: 'SanctuaryOuterHalo' },
    { r: 54.0, tube: 0.13, y: 66.0, tiltX: Math.PI * 0.5 - 0.06, mat: haloRingMat, name: 'SkyCelestialHalo' }
  ];
  for (const hs of haloSpecs) {
    const ringGeo = new THREE.TorusGeometry(hs.r, hs.tube, 12, 96);
    const ringMesh = new THREE.Mesh(ringGeo, hs.mat);
    ringMesh.name = hs.name;
    ringMesh.position.set(0, hs.y, 2.0);
    ringMesh.rotation.x = hs.tiltX;
    scene.add(ringMesh);
    sacredHalos.push(ringMesh);
  }

  // =========================================================================
  // 4. GRAND EUROPEAN BAROQUE TIERED WATER FOUNTAIN AT CENTER (0, 0, 2.0)
  //    (>=48 radial segments, fluted Corinthian columns, flared capitals & plinths,
  //     crisp box-planar Carrara UVs, tarnished anisotropic gilded bronze!)
  // =========================================================================
  const fCx = 0.0;
  const fCz = 2.0;
  const marbleParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const jetParts: THREE.BufferGeometry[] = [];

  // 4a. Wide circular Carrara marble coping basin wall (r = 8.4m, 64 segs, seamless cylindrical UVs)
  const outerRimWall = applyLatheCylindricalUVs(new THREE.CylinderGeometry(8.55, 8.78, 0.74, 64, 1, true), 28, 0.62);
  outerRimWall.translate(fCx, 0.34, fCz);
  marbleParts.push(normalizeForMerge(outerRimWall));

  const innerRimWall = applyLatheCylindricalUVs(new THREE.CylinderGeometry(8.10, 8.10, 0.74, 64, 1, true), 26, 0.62);
  innerRimWall.translate(fCx, 0.34, fCz);
  marbleParts.push(normalizeForMerge(innerRimWall));

  const copingCap = new THREE.TorusGeometry(8.32, 0.28, 16, 64);
  const cCapUv = copingCap.attributes.uv;
  if (cCapUv) {
    for (let i = 0; i < cCapUv.count; i++) {
      cCapUv.setXY(i, cCapUv.getX(i) * 24, cCapUv.getY(i) * 2);
    }
  }
  copingCap.rotateX(Math.PI * 0.5);
  copingCap.translate(fCx, 0.70, fCz);
  marbleParts.push(normalizeForMerge(copingCap));

  const copingBronzeTrim = new THREE.TorusGeometry(8.58, 0.062, 12, 64);
  copingBronzeTrim.rotateX(Math.PI * 0.5);
  copingBronzeTrim.translate(fCx, 0.68, fCz);
  goldParts.push(normalizeForMerge(copingBronzeTrim));

  // 8 Sculpted Classical Urn Pedestals around outer coping (48 radial segs, stepped plinths & gadrooned bronze urns)
  const urnBowlProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.28, 0.06),
    new THREE.Vector2(0.14, 0.14),
    new THREE.Vector2(0.32, 0.32),
    new THREE.Vector2(0.36, 0.44),
    new THREE.Vector2(0.24, 0.54),
    new THREE.Vector2(0.34, 0.62),
    new THREE.Vector2(0.28, 0.66),
    new THREE.Vector2(0.14, 0.74),
    new THREE.Vector2(0.0, 0.84)
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const px = fCx + Math.cos(a) * 8.35;
    const pz = fCz + Math.sin(a) * 8.35;

    const pBase = applyBoxPlanarUVs(new THREE.BoxGeometry(1.02, 0.22, 1.02), 0.65);
    pBase.rotateY(-a);
    pBase.translate(px, 0.11, pz);
    marbleParts.push(normalizeForMerge(pBase));

    const ped = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.38, 0.46, 0.78, 48), 0.65);
    ped.translate(px, 0.61, pz);
    marbleParts.push(normalizeForMerge(ped));

    const pedCap = applyBoxPlanarUVs(new THREE.BoxGeometry(0.92, 0.14, 0.92), 0.65);
    pedCap.rotateY(-a);
    pedCap.translate(px, 1.07, pz);
    marbleParts.push(normalizeForMerge(pedCap));

    const urn = new THREE.LatheGeometry(urnBowlProfile, 48);
    urn.translate(px, 1.14, pz);
    goldParts.push(normalizeForMerge(urn));
  }

  // 4b. Grand Multi-Tiered Baroque Sculpted Fountain Core (64-seg Lathe + fluted stem + sharp UVs)
  const tier1Profile = [
    new THREE.Vector2(4.78, 0.0),
    new THREE.Vector2(4.52, 0.48),
    new THREE.Vector2(3.92, 0.82),
    new THREE.Vector2(3.58, 1.52),
    new THREE.Vector2(4.48, 1.94),
    new THREE.Vector2(4.68, 2.22),
    new THREE.Vector2(4.28, 2.28),
    new THREE.Vector2(3.95, 2.02),
    new THREE.Vector2(0.0, 1.98)
  ];
  const tier1Geo = applyLatheCylindricalUVs(new THREE.LatheGeometry(tier1Profile, 64), 16, 0.54);
  tier1Geo.translate(fCx, 0.0, fCz);
  marbleParts.push(normalizeForMerge(tier1Geo));

  const tier1BronzeRing = new THREE.TorusGeometry(4.64, 0.075, 12, 64);
  tier1BronzeRing.rotateX(Math.PI * 0.5);
  tier1BronzeRing.translate(fCx, 2.20, fCz);
  goldParts.push(normalizeForMerge(tier1BronzeRing));

  // Tier 2 Fluted Classical Column & Carved Shell Basin (64 segs + 24 vertical flutes on stem!)
  const tier2Profile = [
    new THREE.Vector2(2.38, 1.96),
    new THREE.Vector2(2.05, 2.38),
    new THREE.Vector2(1.48, 3.30),
    new THREE.Vector2(1.78, 4.12),
    new THREE.Vector2(2.96, 4.62),
    new THREE.Vector2(3.16, 4.92),
    new THREE.Vector2(2.80, 4.96),
    new THREE.Vector2(2.45, 4.68),
    new THREE.Vector2(0.0, 4.62)
  ];
  const tier2Geo = new THREE.LatheGeometry(tier2Profile, 64);
  const t2Pos = tier2Geo.attributes.position;
  for (let vi = 0; vi < t2Pos.count; vi++) {
    const vx = t2Pos.getX(vi);
    const vy = t2Pos.getY(vi);
    const vz = t2Pos.getZ(vi);
    if (vy > 2.45 && vy < 4.05) {
      const ang = Math.atan2(vz, vx);
      const env = Math.sin(((vy - 2.45) / 1.60) * Math.PI);
      const flute = 1.0 - 0.032 * env * (0.5 + 0.5 * Math.cos(ang * 24.0));
      t2Pos.setX(vi, vx * flute);
      t2Pos.setZ(vi, vz * flute);
    }
  }
  tier2Geo.computeVertexNormals();
  applyLatheCylindricalUVs(tier2Geo, 10, 0.56);
  tier2Geo.translate(fCx, 0.0, fCz);
  marbleParts.push(normalizeForMerge(tier2Geo));

  const tier2BronzeRing = new THREE.TorusGeometry(3.13, 0.068, 12, 64);
  tier2BronzeRing.rotateX(Math.PI * 0.5);
  tier2BronzeRing.translate(fCx, 4.90, fCz);
  goldParts.push(normalizeForMerge(tier2BronzeRing));

  // 8 Sculpted Classical Corinthian Baluster Columns ringing Tier 1 & Tier 2 (48 radial segs, flared capitals & plinths!)
  const balAtticProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.29, 0.05),
    new THREE.Vector2(0.24, 0.09),
    new THREE.Vector2(0.22, 0.13),
    new THREE.Vector2(0.24, 0.17),
    new THREE.Vector2(0.195, 0.21),
    new THREE.Vector2(0.0, 0.21)
  ];
  const corinthianBellProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.175, 0.0),
    new THREE.Vector2(0.195, 0.05),
    new THREE.Vector2(0.215, 0.14),
    new THREE.Vector2(0.265, 0.26),
    new THREE.Vector2(0.320, 0.34),
    new THREE.Vector2(0.295, 0.38),
    new THREE.Vector2(0.0, 0.38)
  ];

  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const bx = fCx + Math.cos(ba) * 2.55;
    const bz = fCz + Math.sin(ba) * 2.55;

    // 1. Stepped Carrara marble square plinth + Attic base molding (y = 2.00..2.43)
    const plinth = applyBoxPlanarUVs(new THREE.BoxGeometry(0.58, 0.14, 0.58), 0.72);
    plinth.rotateY(-ba);
    plinth.translate(bx, 2.07, bz);
    marbleParts.push(normalizeForMerge(plinth));

    const subPlinth = applyBoxPlanarUVs(new THREE.BoxGeometry(0.50, 0.08, 0.50), 0.72);
    subPlinth.rotateY(-ba);
    subPlinth.translate(bx, 2.18, bz);
    marbleParts.push(normalizeForMerge(subPlinth));

    const attic = applyBoxPlanarUVs(new THREE.LatheGeometry(balAtticProfile, 48), 0.72);
    attic.translate(bx, 2.22, bz);
    marbleParts.push(normalizeForMerge(attic));

    const baseAstragal = new THREE.TorusGeometry(0.205, 0.022, 12, 48);
    baseAstragal.rotateX(Math.PI * 0.5);
    baseAstragal.translate(bx, 2.43, bz);
    goldParts.push(normalizeForMerge(baseAstragal));

    // 2. Smooth 48-seg Fluted Classical Entasis Marble Shaft (y = 2.43..3.91)
    const shaftH = 1.48;
    const shaft = new THREE.CylinderGeometry(0.168, 0.196, shaftH, 48, 4, false);
    const sPos = shaft.attributes.position;
    for (let vi = 0; vi < sPos.count; vi++) {
      const vx = sPos.getX(vi);
      const vy = sPos.getY(vi);
      const vz = sPos.getZ(vi);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.04) {
        const theta = Math.atan2(vz, vx);
        const yNorm = (vy + shaftH * 0.5) / shaftH;
        const fluteEnv = Math.sin(Math.max(0, Math.min(1, yNorm)) * Math.PI);
        const flute = 1.0 - 0.042 * fluteEnv * (0.5 + 0.5 * Math.cos(theta * 16.0));
        const entasis = 1.0 + 0.025 * Math.sin(yNorm * Math.PI);
        sPos.setX(vi, vx * flute * entasis);
        sPos.setZ(vi, vz * flute * entasis);
      }
    }
    shaft.computeVertexNormals();
    applyBoxPlanarUVs(shaft, 0.78);
    shaft.translate(bx, 2.43 + shaftH * 0.5, bz);
    marbleParts.push(normalizeForMerge(shaft));

    // 3. Tarnished Gilded-Bronze Necking Astragal + Flared Corinthian Bell Capital + Corner Volutes (y = 3.91..4.30)
    const neckAstragal = new THREE.TorusGeometry(0.180, 0.026, 12, 48);
    neckAstragal.rotateX(Math.PI * 0.5);
    neckAstragal.translate(bx, 3.92, bz);
    goldParts.push(normalizeForMerge(neckAstragal));

    const capBell = new THREE.LatheGeometry(corinthianBellProfile, 48);
    capBell.translate(bx, 3.93, bz);
    goldParts.push(normalizeForMerge(capBell));

    const acanthusRing = new THREE.TorusGeometry(0.245, 0.026, 10, 48);
    acanthusRing.rotateX(Math.PI * 0.5);
    acanthusRing.translate(bx, 4.11, bz);
    goldParts.push(normalizeForMerge(acanthusRing));

    for (let v = 0; v < 4; v++) {
      const va = ba + (v * Math.PI) / 2 + Math.PI / 4;
      const vol = new THREE.TorusGeometry(0.055, 0.018, 10, 20);
      vol.rotateY(-va);
      vol.translate(bx + Math.cos(va) * 0.255, 4.24, bz + Math.sin(va) * 0.255);
      goldParts.push(normalizeForMerge(vol));
    }

    // 4. Sculpted Square Carrara Marble Abacus Slab seated cleanly against Tier 2 bowl soffit (y = 4.30..4.46)
    const abacus = applyBoxPlanarUVs(new THREE.BoxGeometry(0.58, 0.14, 0.58), 0.72);
    abacus.rotateY(-ba);
    abacus.translate(bx, 4.37, bz);
    marbleParts.push(normalizeForMerge(abacus));

    const abacusMold = applyBoxPlanarUVs(new THREE.BoxGeometry(0.64, 0.07, 0.64), 0.72);
    abacusMold.rotateY(-ba);
    abacusMold.translate(bx, 4.46, bz);
    marbleParts.push(normalizeForMerge(abacusMold));
  }

  // Tier 3 Ornate Chalice Basin (48 segs + crisp UVs)
  const tier3Profile = [
    new THREE.Vector2(1.26, 4.6),
    new THREE.Vector2(0.96, 5.25),
    new THREE.Vector2(0.80, 6.25),
    new THREE.Vector2(1.76, 6.95),
    new THREE.Vector2(1.94, 7.26),
    new THREE.Vector2(1.66, 7.30),
    new THREE.Vector2(1.36, 7.04),
    new THREE.Vector2(0.0, 7.0)
  ];
  const tier3Geo = applyLatheCylindricalUVs(new THREE.LatheGeometry(tier3Profile, 48), 8, 0.60);
  tier3Geo.translate(fCx, 0.0, fCz);
  marbleParts.push(normalizeForMerge(tier3Geo));

  const tier3BronzeRing = new THREE.TorusGeometry(1.91, 0.062, 12, 48);
  tier3BronzeRing.rotateX(Math.PI * 0.5);
  tier3BronzeRing.translate(fCx, 7.24, fCz);
  goldParts.push(normalizeForMerge(tier3BronzeRing));

  // Tier 4 Tarnished Gilded-Bronze Crown Finial (48 segs, sculpted acorn/chalice finial)
  const spireProfile = [
    new THREE.Vector2(0.70, 7.0),
    new THREE.Vector2(0.48, 7.8),
    new THREE.Vector2(0.64, 8.35),
    new THREE.Vector2(0.32, 9.2),
    new THREE.Vector2(0.16, 10.05),
    new THREE.Vector2(0.38, 10.35),
    new THREE.Vector2(0.42, 10.65),
    new THREE.Vector2(0.24, 10.95),
    new THREE.Vector2(0.0, 11.25)
  ];
  const spireGeo = new THREE.LatheGeometry(spireProfile, 48);
  spireGeo.translate(fCx, 0.0, fCz);
  goldParts.push(normalizeForMerge(spireGeo));

  // Gilded-bronze spout rosettes on Tier 1
  for (let s = 0; s < 12; s++) {
    const sa = (s / 12) * Math.PI * 2;
    const sp1 = new THREE.ConeGeometry(0.15, 0.36, 16);
    sp1.rotateZ(-Math.PI * 0.5);
    sp1.rotateY(-sa);
    sp1.translate(fCx + Math.cos(sa) * 4.56, 2.08, fCz + Math.sin(sa) * 4.56);
    goldParts.push(normalizeForMerge(sp1));
  }

  const fountainMarbleMesh = new THREE.Mesh(mergeParts(marbleParts), carraraMarbleMat);
  fountainMarbleMesh.name = 'GrandEuropeanFountainMarble';
  fountainMarbleMesh.castShadow = true;
  fountainMarbleMesh.receiveShadow = true;
  scene.add(fountainMarbleMesh);

  const fountainGoldMesh = new THREE.Mesh(mergeParts(goldParts), bronzeMat);
  fountainGoldMesh.name = 'GrandEuropeanFountainGold';
  fountainGoldMesh.castShadow = true;
  fountainGoldMesh.receiveShadow = true;
  scene.add(fountainGoldMesh);

  // Shimmering tiered water discs inside Tier 1, Tier 2, Tier 3 bowls
  const tierWaters = [
    { r: 4.18, y: 2.14, name: 'FountainWaterTier1' },
    { r: 2.72, y: 4.84, name: 'FountainWaterTier2' },
    { r: 1.56, y: 7.18, name: 'FountainWaterTier3' }
  ];
  for (const tw of tierWaters) {
    const wGeo = new THREE.CircleGeometry(tw.r, 48);
    wGeo.rotateX(-Math.PI * 0.5);
    const wMesh = new THREE.Mesh(wGeo, waterMat);
    wMesh.name = tw.name;
    wMesh.position.set(fCx, tw.y, fCz);
    scene.add(wMesh);
  }

  // 4c. Fine Layered Misty Fountain Waterfall Sheets, Ribbon Arcs & Particle Splash Rings
  const addWaterArcRibbon = (
    start: THREE.Vector3,
    apex: THREE.Vector3,
    end: THREE.Vector3,
    wStart: number,
    wEnd: number,
    segs = 22
  ) => {
    const curve = new THREE.QuadraticBezierCurve3(start, apex, end);
    const tangent = new THREE.Vector3();
    const sideDir = new THREE.Vector3();
    const perpDir = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);

    // Build two crossed tapered water-mist ribbon sheets along the curve for airy 3D depth
    for (let planeIdx = 0; planeIdx < 2; planeIdx++) {
      const positions: number[] = [];
      const normals: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const pt = curve.getPointAt(t);
        curve.getTangentAt(t, tangent).normalize();
        sideDir.crossVectors(tangent, worldUp);
        if (sideDir.lengthSq() < 1e-4) {
          sideDir.set(1, 0, 0);
        } else {
          sideDir.normalize();
        }
        perpDir.crossVectors(sideDir, tangent).normalize();

        const axis = planeIdx === 0 ? sideDir : perpDir;
        const nrm = planeIdx === 0 ? perpDir : sideDir;
        const halfW = (wStart + (wEnd - wStart) * Math.pow(t, 0.85)) * 0.5;

        positions.push(
          pt.x - axis.x * halfW, pt.y - axis.y * halfW, pt.z - axis.z * halfW,
          pt.x + axis.x * halfW, pt.y + axis.y * halfW, pt.z + axis.z * halfW
        );
        normals.push(nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z);
        uvs.push(0.0, t, 1.0, t);
      }
      for (let s = 0; s < segs; s++) {
        const a = s * 2;
        const b = s * 2 + 1;
        const c = (s + 1) * 2;
        const d = (s + 1) * 2 + 1;
        indices.push(a, c, b, b, c, d);
      }
      const ribGeo = new THREE.BufferGeometry();
      ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      ribGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      ribGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      ribGeo.setIndex(indices);
      jetParts.push(normalizeForMerge(ribGeo));
    }
  };

  // Delicate outer basin inward-arching droplet streams -> Tier 1
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 7.65, 0.22, fCz + Math.sin(a) * 7.65);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 5.65, 3.55, fCz + Math.sin(a) * 5.65);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 3.65, 2.15, fCz + Math.sin(a) * 3.65);
    addWaterArcRibbon(p0, pMid, p1, 0.045, 0.16);
  }

  // Tier 1 bronze spout -> Main Basin parabolic droplet streams
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 4.58, 2.12, fCz + Math.sin(a) * 4.58);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 5.75, 2.68, fCz + Math.sin(a) * 5.75);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 6.52, 0.08, fCz + Math.sin(a) * 6.52);
    addWaterArcRibbon(p0, pMid, p1, 0.06, 0.22);
  }

  // Tier 2 rim -> Tier 1 parabolic droplet streams
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 3.06, 4.86, fCz + Math.sin(a) * 3.06);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 3.74, 5.28, fCz + Math.sin(a) * 3.74);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 4.08, 2.14, fCz + Math.sin(a) * 4.08);
    addWaterArcRibbon(p0, pMid, p1, 0.055, 0.20);
  }

  // Crown spire -> Tier 2 parabolic misty streams
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p0 = new THREE.Vector3(fCx + Math.cos(a) * 0.45, 9.85, fCz + Math.sin(a) * 0.45);
    const pMid = new THREE.Vector3(fCx + Math.cos(a) * 1.85, 11.15, fCz + Math.sin(a) * 1.85);
    const p1 = new THREE.Vector3(fCx + Math.cos(a) * 2.55, 4.85, fCz + Math.sin(a) * 2.55);
    addWaterArcRibbon(p0, pMid, p1, 0.05, 0.19);
  }

  // Discrete translucent curved cascade spout veils (NO closed opaque cylinder curtain skirts!)
  const addSpoutCascadeVeils = (
    count: number,
    rTop: number,
    rBot: number,
    yTop: number,
    yBot: number,
    wTop: number,
    wBot: number,
    angleOffset: number
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + angleOffset;
      const p0 = new THREE.Vector3(fCx + Math.cos(a) * rTop, yTop, fCz + Math.sin(a) * rTop);
      const pMid = new THREE.Vector3(
        fCx + Math.cos(a) * (rTop + (rBot - rTop) * 0.42),
        yTop - (yTop - yBot) * 0.28,
        fCz + Math.sin(a) * (rTop + (rBot - rTop) * 0.42)
      );
      const p1 = new THREE.Vector3(fCx + Math.cos(a) * rBot, yBot, fCz + Math.sin(a) * rBot);
      addWaterArcRibbon(p0, pMid, p1, wTop, wBot, 14);
    }
  };

  addSpoutCascadeVeils(10, 1.90, 2.38, 7.22, 4.86, 0.14, 0.34, 0.0);
  addSpoutCascadeVeils(14, 3.12, 3.78, 4.88, 2.16, 0.16, 0.40, 0.22);
  addSpoutCascadeVeils(18, 4.64, 5.42, 2.18, 0.10, 0.18, 0.44, 0.12);

  const fountainJetMat = createFountainWaterJetMaterial();
  extraMaterials.push(fountainJetMat);
  const fountainJetsMesh = new THREE.Mesh(mergeParts(jetParts), fountainJetMat);
  fountainJetsMesh.name = 'GrandEuropeanFountainWaterJets';
  scene.add(fountainJetsMesh);

  // Parabolic cascading water droplet spray jets (crown plume + 6 outer basin jets + tier splash droplets!)
  const dropCount = 560;
  const dropPos = new Float32Array(dropCount * 3);
  const dropVel = new Float32Array(dropCount * 3);
  const dropPhase = new Float32Array(dropCount);
  const dropSize = new Float32Array(dropCount);
  for (let i = 0; i < dropCount; i++) {
    const r1 = pseudoRand(i * 3.17 + 0.5);
    const r2 = pseudoRand(i * 6.41 + 1.3);
    const r3 = pseudoRand(i * 9.83 + 2.1);
    dropPhase[i] = r1;

    if (i < 160) {
      // Crown spire vertical aerated fountain plume arcing out and falling into Tier 3 & Tier 2
      const a = r2 * Math.PI * 2;
      const spread = 0.25 + r3 * 1.15;
      dropPos[i * 3] = fCx + Math.cos(a) * 0.14;
      dropPos[i * 3 + 1] = 11.15;
      dropPos[i * 3 + 2] = fCz + Math.sin(a) * 0.14;
      dropVel[i * 3] = Math.cos(a) * spread;
      dropVel[i * 3 + 1] = 4.2 + r3 * 2.4;
      dropVel[i * 3 + 2] = Math.sin(a) * spread;
      dropSize[i] = 0.22 + r2 * 0.22;
    } else if (i < 340) {
      // 6 Outer basin upward-arcing droplet jets
      const jetIdx = (i - 160) % 6;
      const ja = (jetIdx / 6) * Math.PI * 2 + Math.PI / 6;
      const jx = fCx + Math.cos(ja) * 6.95;
      const jz = fCz + Math.sin(ja) * 6.95;
      const scatterA = r2 * Math.PI * 2;
      const scatterR = 0.18 + r3 * 0.65;
      dropPos[i * 3] = jx;
      dropPos[i * 3 + 1] = 0.18;
      dropPos[i * 3 + 2] = jz;
      dropVel[i * 3] = Math.cos(scatterA) * scatterR - Math.cos(ja) * 0.75;
      dropVel[i * 3 + 1] = 4.6 + r3 * 2.1;
      dropVel[i * 3 + 2] = Math.sin(scatterA) * scatterR - Math.sin(ja) * 0.75;
      dropSize[i] = 0.20 + r2 * 0.20;
    } else {
      // Tier 1, Tier 2, Tier 3 & Main Basin impact splash droplets
      const ringChoice = i % 3;
      const rRing = ringChoice === 0 ? 6.25 : ringChoice === 1 ? 5.30 : 3.95;
      const yRing = ringChoice === 2 ? 2.18 : 0.14;
      const a = r2 * Math.PI * 2;
      dropPos[i * 3] = fCx + Math.cos(a) * rRing;
      dropPos[i * 3 + 1] = yRing;
      dropPos[i * 3 + 2] = fCz + Math.sin(a) * rRing;
      dropVel[i * 3] = Math.cos(a) * (0.45 + r3 * 0.85);
      dropVel[i * 3 + 1] = 1.6 + r3 * 1.4;
      dropVel[i * 3 + 2] = Math.sin(a) * (0.45 + r3 * 0.85);
      dropSize[i] = 0.18 + r1 * 0.18;
    }
  }
  const dropletGeo = new THREE.BufferGeometry();
  dropletGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  dropletGeo.setAttribute('aVel', new THREE.BufferAttribute(dropVel, 3));
  dropletGeo.setAttribute('aPhase', new THREE.BufferAttribute(dropPhase, 1));
  dropletGeo.setAttribute('aSize', new THREE.BufferAttribute(dropSize, 1));
  const dropletMat = createFountainDropletSprayMaterial();
  extraMaterials.push(dropletMat);
  const dropletMesh = new THREE.Points(dropletGeo, dropletMat);
  dropletMesh.name = 'FountainDropletSprayJets';
  scene.add(dropletMesh);

  // Concentric misty splash rings where water curtains & arcs meet each tier basin
  const splashRingParts: THREE.BufferGeometry[] = [];
  const splashRings: Array<{ rIn: number; rOut: number; y: number }> = [
    { rIn: 2.05, rOut: 2.85, y: 4.86 },
    { rIn: 3.45, rOut: 4.35, y: 2.16 },
    { rIn: 5.15, rOut: 6.95, y: 0.11 }
  ];
  for (const sr of splashRings) {
    const rGeo = new THREE.RingGeometry(sr.rIn, sr.rOut, 64, 1);
    const rPos = rGeo.attributes.position;
    const rUv = rGeo.attributes.uv;
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const ry = rPos.getY(i);
      const rad = Math.hypot(rx, ry);
      const ang = (Math.atan2(ry, rx) / (Math.PI * 2)) + 0.5;
      const vRad = (rad - sr.rIn) / Math.max(sr.rOut - sr.rIn, 0.01);
      if (rUv) rUv.setXY(i, ang, vRad);
    }
    rGeo.rotateX(-Math.PI * 0.5);
    rGeo.translate(fCx, sr.y, fCz);
    splashRingParts.push(normalizeForMerge(rGeo));
  }
  const splashRingMat = createFountainSplashRingMaterial();
  extraMaterials.push(splashRingMat);
  const splashRingsMesh = new THREE.Mesh(mergeParts(splashRingParts), splashRingMat);
  splashRingsMesh.name = 'FountainSplashRings';
  scene.add(splashRingsMesh);

  // Fine aerated fountain splash mist particles around Tier 1, Tier 2 & Main Basin (zero giant spheres!)
  const fSprayPos: number[] = [];
  const fSprayPhase: number[] = [];
  const fSpraySize: number[] = [];
  for (let i = 0; i < 220; i++) {
    const a = (i / 220) * Math.PI * 2 + pseudoRand(i * 1.9) * 0.12;
    const tierPick = i % 3;
    const ringR = tierPick === 0 ? 6.35 : tierPick === 1 ? 5.35 : 3.95;
    const ringY = tierPick === 2 ? 2.18 : 0.14;
    fSprayPos.push(fCx + Math.cos(a) * ringR, ringY, fCz + Math.sin(a) * ringR);
    fSprayPhase.push(pseudoRand(i * 4.7 + 0.9));
    fSpraySize.push(0.28 + pseudoRand(i * 3.1) * 0.28);
  }
  const fSprayGeo = new THREE.BufferGeometry();
  fSprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(fSprayPos, 3));
  fSprayGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(fSprayPhase, 1));
  fSprayGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(fSpraySize, 1));
  const fSprayMat = createWaterfallSprayMaterial();
  extraMaterials.push(fSprayMat);
  const fSprayMesh = new THREE.Points(fSprayGeo, fSprayMat);
  fSprayMesh.name = 'FountainSplashSpray';
  scene.add(fSprayMesh);

  // =========================================================================
  // 5. SCULPTED CLASSICAL ALABASTER & GILDED-BRONZE CELESTIAL STATUES
  // =========================================================================
  const angelCircle = buildLifelikePrayingAngelCircle(
    scene,
    fCx,
    fCz,
    polishedGoldMat,
    extraMaterials,
    carraraMarbleMat,
    bronzeMat,
    getHeight,
    { cliffMat: angelIslandCliffMat ?? mossyOutcropMat, cloudPuffMat: photorealCloudMat }
  );

  // =========================================================================
  // ZERO-ALLOCATION PER-FRAME UPDATE HANDLE
  // =========================================================================
  const update = (elapsedTime: number) => {
    photorealCloudMat.uniforms.uTime.value = elapsedTime;
    shootingStarsMat.uniforms.uTime.value = elapsedTime;
    fountainJetMat.uniforms.uTime.value = elapsedTime;
    dropletMat.uniforms.uTime.value = elapsedTime;
    splashRingMat.uniforms.uTime.value = elapsedTime;
    fSprayMat.uniforms.uTime.value = elapsedTime;
    angelCircle.update(elapsedTime);

    for (let i = 0; i < sacredHalos.length; i++) {
      sacredHalos[i].rotation.z = elapsedTime * (i % 2 === 0 ? 0.08 : -0.06);
    }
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
