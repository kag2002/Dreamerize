import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import {
  getGhibliRillCenterX,
  getGhibliValleyHeight,
} from '../../../shaders/ghibliValleyShader';
import type { GhibliValleyScene, PbrSceneAssets } from '../GhibliValleyScene';

function createSoftSprayTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(244, 253, 255, 0.85)');
  grad.addColorStop(0.55, 'rgba(210, 244, 252, 0.35)');
  grad.addColorStop(1, 'rgba(210, 244, 252, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildVintageBicycle(
  frameColor: string,
  metalMat: THREE.MeshStandardMaterial,
  wickerMat: THREE.MeshStandardMaterial,
  extraMaterials: THREE.Material[],
): THREE.Group {
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.36,
    metalness: 0.45,
  });
  extraMaterials.push(frameMat);

  const wheelGeo = new THREE.TorusGeometry(0.32, 0.04, 6, 16);
  for (const wx of [-0.52, 0.52]) {
    const wheel = new THREE.Mesh(wheelGeo, metalMat);
    wheel.position.set(wx, 0.34, 0);
    bike.add(wheel);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), frameMat);
  topBar.rotation.z = Math.PI * 0.48;
  topBar.position.set(0, 0.68, 0);
  bike.add(topBar);

  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 6), frameMat);
  seatPost.position.set(-0.22, 0.56, 0);
  seatPost.rotation.z = 0.22;
  bike.add(seatPost);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.14), wickerMat);
  saddle.position.set(-0.28, 0.83, 0);
  bike.add(saddle);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 6), frameMat);
  fork.position.set(0.42, 0.64, 0);
  fork.rotation.z = 0.25;
  bike.add(fork);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6), metalMat);
  handlebar.rotation.x = Math.PI * 0.5;
  handlebar.position.set(0.34, 0.96, 0);
  bike.add(handlebar);

  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.32), wickerMat);
  basket.position.set(0.50, 0.82, 0);
  bike.add(basket);

  return bike;
}

/**
 * Adds detailed, grounded Studio Ghibli village life & forest spirit lore (Pass 2):
 * 1. Arrietty Victorian Glass Conservatory: clear MeshPhysicalMaterial glass, glazing bars,
 *    gable mullions, arched doorway, ridge cresting, curved climbing rose vines with layered
 *    cupped petal rosettes (NO floating pink balls!), varied potted herbs & soil discs.
 * 2. Totoro Wooden Waterwheel: grounded trestle-supported flume, curved falling water arc,
 *    near/far A-frame axle piers, and translucent spray sprites.
 * 3. Spirit Forest Shrine: curved flared kasagi Torii with plaque & shimenawa rope/shide,
 *    detailed Hokora with overhanging eaves, slatted doors & warm lantern, sculpted Jizo
 *    statues with draped red bibs, and 7 bobbing Kodama forest spirits.
 * 4. Cozy props: 2 vintage bicycles, red Japanese postbox.
 */
export function buildVillageLifeAndForestShrine(
  this: GhibliValleyScene,
  pbr: PbrSceneAssets,
): (dt: number, elapsed: number) => void {
  const root = new THREE.Group();
  root.name = 'GhibliVillageLifeAndShrine';
  const rand = mulberry32(7231);

  const sageIronMat = new THREE.MeshStandardMaterial({
    color: '#2c4f3e',
    roughness: 0.40,
    metalness: 0.58,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#c8eef4',
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.22,
    reflectivity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: pbr.stoneMasonry.map,
    normalMap: pbr.stoneMasonry.normalMap,
    color: '#889084',
    roughness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: pbr.timberWood.map,
    normalMap: pbr.timberWood.normalMap,
    color: '#6b4930',
    roughness: 0.86,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    map: pbr.timberWood.map,
    color: '#9c6842',
    roughness: 0.82,
  });
  const roofShingleMat = new THREE.MeshStandardMaterial({
    color: '#344146',
    roughness: 0.76,
    metalness: 0.12,
  });
  const vermilionMat = new THREE.MeshStandardMaterial({
    map: pbr.timberWood.map,
    color: '#c43a26',
    roughness: 0.62,
    metalness: 0.04,
  });
  const bibRedMat = new THREE.MeshStandardMaterial({
    color: '#c9362e',
    roughness: 0.86,
  });
  const strawMat = new THREE.MeshStandardMaterial({
    color: '#d4b46a',
    roughness: 0.92,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#bfa165',
    roughness: 0.95,
  });
  const shideMat = new THREE.MeshStandardMaterial({
    color: '#f8f5ec',
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: '#c4643f',
    roughness: 0.78,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: '#3a2c22',
    roughness: 0.96,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c9a24c',
    roughness: 0.32,
    metalness: 0.78,
  });
  const vineLeafMat = new THREE.MeshStandardMaterial({
    color: '#2e7c38',
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const vineLeafLitMat = new THREE.MeshStandardMaterial({
    color: '#5ab43c',
    roughness: 0.80,
    side: THREE.DoubleSide,
  });
  const roseDeepMat = new THREE.MeshStandardMaterial({
    color: '#d94d6a',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const roseBlushMat = new THREE.MeshStandardMaterial({
    color: '#f59ab0',
    roughness: 0.70,
    side: THREE.DoubleSide,
  });
  const kodamaMat = new THREE.MeshStandardMaterial({
    color: '#f6faf4',
    emissive: new THREE.Color('#c8f5d6'),
    emissiveIntensity: 0.35,
    roughness: 0.55,
  });
  const hokoraGlowMat = new THREE.MeshBasicMaterial({ color: '#ffdf8c' });
  const darkEyeMat = new THREE.MeshBasicMaterial({ color: '#1c2420' });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#262d32',
    roughness: 0.42,
    metalness: 0.72,
  });
  const waterFlumeMat = new THREE.MeshBasicMaterial({
    color: '#7eddf0',
    transparent: true,
    opacity: 0.76,
    side: THREE.DoubleSide,
  });
  const sprayTex = createSoftSprayTexture();
  if (sprayTex) this.extraTextures.push(sprayTex);
  const sprayMat = new THREE.MeshBasicMaterial({
    map: sprayTex ?? undefined,
    color: '#e8fbff',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wickerMat = new THREE.MeshStandardMaterial({
    color: '#a87e4e',
    roughness: 0.90,
  });

  this.extraMaterials.push(
    sageIronMat,
    glassMat,
    stoneMat,
    woodMat,
    cedarMat,
    roofShingleMat,
    vermilionMat,
    bibRedMat,
    strawMat,
    ropeMat,
    shideMat,
    terracottaMat,
    soilMat,
    brassMat,
    vineLeafMat,
    vineLeafLitMat,
    roseDeepMat,
    roseBlushMat,
    kodamaMat,
    hokoraGlowMat,
    darkEyeMat,
    darkMetalMat,
    waterFlumeMat,
    sprayMat,
    wickerMat,
  );

  // ---------------------------------------------------------------------------
  // 1. Arrietty Victorian Glass Conservatory at (-22.5, 11.5)
  // ---------------------------------------------------------------------------
  const consX = -22.5;
  const consZ = 11.5;
  const consY = getGhibliValleyHeight(consX, consZ) - 0.12;
  const cons = new THREE.Group();
  cons.name = 'GhibliGlassConservatory';
  cons.position.set(consX, consY, consZ);
  cons.rotation.y = 0.62;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.95, 4.1), stoneMat);
  plinth.position.y = 0.45;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  cons.add(plinth);

  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.08, 3.8), stoneMat);
  floorSlab.position.y = 0.95;
  cons.add(floorSlab);

  // Stone entry threshold step on front (+Z) side
  const entryStep = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 0.72), stoneMat);
  entryStep.position.set(0, 0.24, 2.38);
  cons.add(entryStep);

  // Clear low-opacity glass enclosure
  const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(5.3, 2.25, 3.8), glassMat);
  glassWalls.position.y = 2.08;
  cons.add(glassWalls);

  const roofGeo = new THREE.CylinderGeometry(1.92, 1.92, 5.4, 16, 1, false, 0, Math.PI);
  roofGeo.rotateZ(Math.PI * 0.5);
  const roofGlass = new THREE.Mesh(roofGeo, glassMat);
  roofGlass.position.y = 3.16;
  cons.add(roofGlass);

  // Fine Victorian glazing grid: arched ribs, horizontal glazing bars & roof purlins
  for (const fx of [-2.68, -1.78, -0.88, 0.0, 0.88, 1.78, 2.68]) {
    const isMajor = Math.abs(fx) > 2.6 || Math.abs(fx) < 0.05;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(1.94, isMajor ? 0.055 : 0.03, 6, 18, Math.PI),
      sageIronMat,
    );
    rib.rotation.y = Math.PI * 0.5;
    rib.position.set(fx, 3.16, 0);
    cons.add(rib);

    for (const fz of [-1.9, 1.9]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(isMajor ? 0.1 : 0.05, 2.28, isMajor ? 0.1 : 0.05),
        sageIronMat,
      );
      col.position.set(fx, 2.08, fz);
      cons.add(col);
    }
  }
  // Horizontal glazing bars on walls
  for (const hy of [1.45, 2.15, 2.85, 3.18]) {
    for (const fz of [-1.91, 1.91]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(5.42, 0.045, 0.045), sageIronMat);
      hBar.position.set(0, hy, fz);
      cons.add(hBar);
    }
  }
  // Longitudinal roof purlins along barrel vault
  for (const ang of [0.35, 0.72, 1.12, 2.02, 2.42, 2.79]) {
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(5.42, 0.04, 0.04), sageIronMat);
    purlin.position.set(0, 3.16 + Math.sin(ang) * 1.93, Math.cos(ang) * 1.93);
    cons.add(purlin);
  }
  // Gable-end vertical mullions
  for (const gx of [-2.68, 2.68]) {
    for (const gz of [-0.95, 0, 0.95]) {
      const gMul = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.28, 0.05), sageIronMat);
      gMul.position.set(gx, 2.08, gz);
      cons.add(gMul);
    }
  }
  // Decorative ridge cresting
  const ridgeBar = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.1, 0.1), sageIronMat);
  ridgeBar.position.y = 5.10;
  cons.add(ridgeBar);
  for (let i = -5; i <= 5; i++) {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), sageIronMat);
    finial.position.set(i * 0.48, 5.24, 0);
    cons.add(finial);
  }

  // Framed Victorian glass doorway with cross mullions & cedar lower kick panel
  for (const dx of [-0.56, 0.56]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.08, 0.13), sageIronMat);
    jamb.position.set(dx, 2.01, 1.93);
    cons.add(jamb);
  }
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.11, 0.13), sageIronMat);
  doorHeader.position.set(0, 3.00, 1.93);
  cons.add(doorHeader);
  const doorMidRail = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.13), sageIronMat);
  doorMidRail.position.set(0, 1.90, 1.93);
  cons.add(doorMidRail);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.90, 0.12), cedarMat);
  doorPanel.position.set(0, 1.43, 1.92);
  cons.add(doorPanel);
  const doorPane = new THREE.Mesh(new THREE.PlaneGeometry(1.00, 1.00), glassMat);
  doorPane.position.set(0, 2.45, 1.93);
  cons.add(doorPane);
  const doorMullV = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.02, 0.05), sageIronMat);
  doorMullV.position.set(0, 2.45, 1.94);
  cons.add(doorMullV);
  const doorMullH = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.035, 0.05), sageIronMat);
  doorMullH.position.set(0, 2.45, 1.94);
  cons.add(doorMullH);
  const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), brassMat);
  doorHandle.position.set(0.36, 1.88, 2.03);
  cons.add(doorHandle);

  // Varied interior potting bench, pots with rims/soil discs, watering can & wooden crate
  const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.95), woodMat);
  bench.position.set(0, 1.42, -1.15);
  cons.add(bench);
  for (const bx of [-1.85, 1.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.8), woodMat);
    leg.position.set(bx, 1.18, -1.15);
    cons.add(leg);
  }
  const leafCardGeo = new THREE.PlaneGeometry(0.28, 0.46);
  leafCardGeo.translate(0, 0.22, 0);
  for (let i = 0; i < 6; i++) {
    const px = -1.65 + i * 0.64;
    const pz = -1.15 + (rand() - 0.5) * 0.22;
    const pScale = 0.72 + rand() * 0.55;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * pScale, 0.14 * pScale, 0.30 * pScale, 10), terracottaMat);
    pot.position.set(px, 1.48 + 0.15 * pScale, pz);
    cons.add(pot);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * pScale, 0.21 * pScale, 0.06 * pScale, 10), terracottaMat);
    rim.position.set(px, 1.48 + 0.29 * pScale, pz);
    cons.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.18 * pScale, 8), soilMat);
    soil.rotation.x = -Math.PI * 0.5;
    soil.position.set(px, 1.48 + 0.31 * pScale, pz);
    cons.add(soil);

    const frondCount = 4 + Math.floor(rand() * 3);
    for (let f = 0; f < frondCount; f++) {
      const frond = new THREE.Mesh(leafCardGeo, f % 2 === 0 ? vineLeafMat : vineLeafLitMat);
      frond.position.set(px, 1.48 + 0.28 * pScale, pz);
      frond.rotation.set(0.32 + rand() * 0.35, (f / frondCount) * Math.PI * 2 + rand() * 0.3, 0);
      frond.scale.setScalar(0.65 + rand() * 0.65);
      cons.add(frond);
    }
  }
  // Brass watering can & wooden crate beside front bench
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.55), cedarMat);
  crate.position.set(-1.75, 1.23, 0.65);
  crate.rotation.y = 0.24;
  cons.add(crate);
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 10), brassMat);
  canBody.position.set(-1.68, 1.61, 0.62);
  cons.add(canBody);

  // Curved leafy climbing rose vines with delicate cupped petal rosettes (NO floating pink balls!)
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.68, 0.95, 1.94),
    new THREE.Vector3(2.74, 1.85, 1.96),
    new THREE.Vector3(2.66, 2.85, 1.92),
    new THREE.Vector3(2.58, 3.85, 1.45),
    new THREE.Vector3(2.52, 4.65, 0.55),
  ]);
  const vineStem = new THREE.Mesh(new THREE.TubeGeometry(vineCurve, 18, 0.032, 5, false), woodMat);
  cons.add(vineStem);

  const vLeafGeo = new THREE.PlaneGeometry(0.22, 0.30);
  const petalGeo = new THREE.CircleGeometry(0.085, 6);
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const pt = vineCurve.getPoint(t);
    const lf = new THREE.Mesh(vLeafGeo, i % 2 === 0 ? vineLeafMat : vineLeafLitMat);
    lf.position.set(pt.x + (rand() - 0.5) * 0.26, pt.y + (rand() - 0.5) * 0.16, pt.z + (rand() - 0.5) * 0.22);
    lf.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    cons.add(lf);

    if (i % 3 === 1) {
      // Cupped 3-petal rosette cluster
      const rosGrp = new THREE.Group();
      rosGrp.position.set(pt.x + (rand() - 0.5) * 0.24, pt.y + (rand() - 0.5) * 0.12, pt.z + 0.06);
      const pMat = i % 2 === 0 ? roseDeepMat : roseBlushMat;
      for (let p = 0; p < 3; p++) {
        const pet = new THREE.Mesh(petalGeo, pMat);
        pet.rotation.set(0.45, (p / 3) * Math.PI * 2, 0.2);
        rosGrp.add(pet);
      }
      cons.add(rosGrp);
    }
  }
  root.add(cons);
  this.exclusionCircles.push({ x: consX, z: consZ, r: 4.0 });

  // ---------------------------------------------------------------------------
  // 2. Totoro Wooden Waterwheel beside hillside rill at z = -4.2 (grounded trestles + water arc)
  // ---------------------------------------------------------------------------
  const wheelZ = -4.2;
  const rillX = getGhibliRillCenterX(wheelZ);
  const wheelX = rillX + 1.05;
  const wheelY = getGhibliValleyHeight(rillX, wheelZ) + 0.15;

  const wheelRig = new THREE.Group();
  wheelRig.name = 'GhibliWoodenWaterwheel';
  wheelRig.position.set(wheelX, wheelY, wheelZ);
  wheelRig.rotation.y = 0.25;

  // Dual grounded stone axle bearing piers + A-frame timbers (near & far sides)
  for (const side of [-0.52, 0.52]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.55), stoneMat);
    pier.position.set(side, 0.12, 0);
    wheelRig.add(pier);

    const postA = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 2.0, 7), woodMat);
    postA.position.set(side, 0.95, 0.30);
    postA.rotation.x = -0.20;
    wheelRig.add(postA);
    const postB = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 2.0, 7), woodMat);
    postB.position.set(side, 0.95, -0.30);
    postB.rotation.x = 0.20;
    wheelRig.add(postB);
  }

  const spinningWheel = new THREE.Group();
  spinningWheel.position.set(0, 1.38, 0);
  const rimGeo = new THREE.TorusGeometry(1.38, 0.08, 6, 20);
  for (const side of [-0.26, 0.26]) {
    const rim = new THREE.Mesh(rimGeo, cedarMat);
    rim.rotation.y = Math.PI * 0.5;
    rim.position.x = side;
    spinningWheel.add(rim);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.18, 8), darkMetalMat);
  hub.rotation.z = Math.PI * 0.5;
  spinningWheel.add(hub);

  const paddleGeo = new THREE.BoxGeometry(0.62, 0.06, 0.36);
  const spokeGeo = new THREE.BoxGeometry(0.08, 2.72, 0.08);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(spokeGeo, woodMat);
    spoke.rotation.x = (i / 6) * Math.PI;
    spinningWheel.add(spoke);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const pad = new THREE.Mesh(paddleGeo, cedarMat);
    pad.position.set(0, Math.sin(a) * 1.42, Math.cos(a) * 1.42);
    pad.rotation.x = -a;
    spinningWheel.add(pad);
  }
  wheelRig.add(spinningWheel);

  // Grounded timber flume sluice with trestle legs extending neatly past cottage corner
  const flume = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 4.4), woodMat);
  flume.position.set(0, 2.94, 2.38);
  flume.rotation.x = 0.06;
  wheelRig.add(flume);
  for (const tz of [1.45, 3.6]) {
    const legH = 3.05 + (tz - 1.45) * 0.12;
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, legH, 6), woodMat);
    tLeg.position.set(0, 2.92 - legH * 0.5, tz);
    wheelRig.add(tLeg);
  }
  const flumeWater = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 4.3), waterFlumeMat);
  flumeWater.position.set(0, 3.04, 2.38);
  flumeWater.rotation.x = 0.06;
  wheelRig.add(flumeWater);

  // Translucent cascading water sheet hugging the OUTER rim of the wheel (r = 1.56)
  const cascadeGeo = new THREE.PlaneGeometry(0.38, 2.85, 2, 14);
  const cPos = cascadeGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const cy = cPos.getY(i); // +1.425 top -> -1.425 bottom
    const t = (1.425 - cy) / 2.85; // 0 at flume exit, 1 at rill splash
    const ang = Math.PI * 0.5 + t * (Math.PI * 0.58);
    const rr = 1.54 + t * 0.22;
    const wy = t < 0.72 ? 1.38 + Math.sin(ang) * rr : 1.38 + Math.sin(Math.PI * 0.5 + 0.72 * Math.PI * 0.58) * rr - (t - 0.72) * 3.8;
    const wz = Math.cos(ang) * rr + 0.20;
    const widen = 1 + t * 0.55;
    cPos.setXYZ(i, cPos.getX(i) * widen, wy, wz);
  }
  cascadeGeo.computeVertexNormals();
  const cascadeMat = new THREE.MeshBasicMaterial({
    map: sprayTex ?? undefined,
    color: '#d8f6ff',
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  this.extraMaterials.push(cascadeMat);
  const pourStream = new THREE.Mesh(cascadeGeo, cascadeMat);
  wheelRig.add(pourStream);

  // Layered soft translucent spray cards right under the outer cascading drop
  const sprayCards: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.9), sprayMat);
    sp.position.set((i - 1.5) * 0.22, 0.34 + (i % 2) * 0.16, -1.25 - (i % 2) * 0.24);
    sp.rotation.y = i * 0.55;
    wheelRig.add(sp);
    sprayCards.push(sp);
  }

  root.add(wheelRig);
  this.exclusionCircles.push({ x: wheelX, z: wheelZ, r: 2.2 });

  // ---------------------------------------------------------------------------
  // 3. Spirit Forest Shrine under Camphor Tree shade at (-13.8, -5.0)
  // ---------------------------------------------------------------------------
  const shrineX = -13.8;
  const shrineZ = -5.0;
  const shrineY = getGhibliValleyHeight(shrineX, shrineZ) - 0.04;
  const shrine = new THREE.Group();
  shrine.name = 'GhibliSpiritForestShrine';
  shrine.position.set(shrineX, shrineY, shrineZ);
  shrine.rotation.y = 0.72;

  // Traditional Torii gate with inward pillar batter, upward-flared kasagi, plaque & shimenawa rope
  const torii = new THREE.Group();
  torii.position.set(0, 0, 2.1);
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.145, 2.85, 10), vermilionMat);
    col.position.set(sx * 1.06, 1.42, 0);
    col.rotation.z = sx * 0.045;
    col.castShadow = true;
    torii.add(col);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 10), stoneMat);
    base.position.set(sx * 1.12, 0.19, 0);
    torii.add(base);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.15, 0.14), vermilionMat);
  nuki.position.set(0, 2.26, 0);
  torii.add(nuki);

  // Curved upward-flared kasagi lintel (centered at y = 0 so scale never shifts beam height!)
  const kasagiCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-1.82, 0.24, 0),
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(1.82, 0.24, 0),
  );
  const kasagiTube = new THREE.Mesh(new THREE.TubeGeometry(kasagiCurve, 16, 0.13, 6, false), vermilionMat);
  kasagiTube.position.y = 2.76;
  kasagiTube.scale.set(1, 0.85, 1.45);
  torii.add(kasagiTube);
  const kasagiCap = new THREE.Mesh(new THREE.TubeGeometry(kasagiCurve, 16, 0.095, 6, false), roofShingleMat);
  kasagiCap.position.y = 2.88;
  kasagiCap.scale.set(1.02, 0.62, 1.58);
  torii.add(kasagiCap);

  // Central dark name plaque (gakuzuka) centered cleanly between nuki (2.26) & kasagi (2.76)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.12), darkMetalMat);
  plaque.position.set(0, 2.51, 0.02);
  torii.add(plaque);

  // Braided shimenawa rope + hanging white paper shide zigzags
  const ropeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-1.0, 2.20, 0.11),
    new THREE.Vector3(0, 1.98, 0.14),
    new THREE.Vector3(1.0, 2.20, 0.11),
  );
  torii.add(new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 12, 0.045, 6, false), ropeMat));
  for (const sx of [-0.52, 0, 0.52]) {
    const shide = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.24), shideMat);
    shide.position.set(sx, 1.92 - Math.abs(sx) * -0.1, 0.15);
    shide.rotation.z = sx * 0.2;
    torii.add(shide);
  }
  shrine.add(torii);

  // Detailed Hokora cedar shrine (stepped stone plinth, corner posts, slatted double doors, flared gable roof, warm lantern glow)
  const hPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.44, 1.45), stoneMat);
  hPlinth.position.set(0, 0.22, -0.5);
  shrine.add(hPlinth);
  const hStep = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.42), stoneMat);
  hStep.position.set(0, 0.11, 0.36);
  shrine.add(hStep);
  const hBody = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.12, 0.92), cedarMat);
  hBody.position.set(0, 0.98, -0.5);
  shrine.add(hBody);
  for (const cx of [-0.52, 0.52]) {
    for (const cz of [-0.96, -0.04]) {
      const cp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.18, 0.11), woodMat);
      cp.position.set(cx, 1.0, cz);
      shrine.add(cp);
    }
  }
  const hGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.58), hokoraGlowMat);
  hGlow.position.set(0, 0.96, -0.03);
  shrine.add(hGlow);
  for (const dx of [-0.26, 0.26]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.05), woodMat);
    door.position.set(dx, 0.96, 0.02);
    door.rotation.y = dx < 0 ? -0.45 : 0.45;
    shrine.add(door);
  }
  // Overhanging shingled gable roof
  for (const side of [-1, 1]) {
    const rPlane = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 1.55), roofShingleMat);
    rPlane.position.set(side * 0.40, 1.72, -0.5);
    rPlane.rotation.z = -side * 0.52;
    shrine.add(rPlane);
  }
  const hRidge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.62), darkMetalMat);
  hRidge.position.set(0, 2.02, -0.5);
  shrine.add(hRidge);

  // 3 sculpted mossy Jizo stone statues with draped red bibs & curved straw hats
  const jizoXs = [-1.65, 1.65, 2.35];
  for (let i = 0; i < jizoXs.length; i++) {
    const jz = new THREE.Group();
    jz.position.set(jizoXs[i], 0, -0.25 + (i % 2) * 0.45);
    const jBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 10), stoneMat);
    jBase.position.y = 0.09;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 6, 10), stoneMat);
    body.position.y = 0.44;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), stoneMat);
    shoulder.position.y = 0.62;
    shoulder.scale.set(1.08, 0.72, 0.92);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 10), stoneMat);
    head.position.y = 0.86;
    const bib = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6, 0, Math.PI, 0, Math.PI * 0.7), bibRedMat);
    bib.position.set(0, 0.65, 0.06);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.15, 12), strawMat);
    hat.position.y = 1.02;
    jz.add(jBase, body, shoulder, head, bib, hat);
    shrine.add(jz);
  }

  // 7 Kodama white forest spirits with gentle idle head-bob
  const kodamaHeads: THREE.Group[] = [];
  const kodamaCoords: Array<[number, number]> = [
    [-2.4, 0.8],
    [-1.1, 1.2],
    [1.1, 1.0],
    [2.6, 0.3],
    [-0.5, -1.6],
    [0.9, -1.7],
    [-1.9, -1.2],
  ];
  for (let i = 0; i < kodamaCoords.length; i++) {
    const [kx, kz] = kodamaCoords[i];
    const kd = new THREE.Group();
    kd.position.set(kx, 0, kz);
    const kBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 4, 8), kodamaMat);
    kBody.position.y = 0.20;
    const kHeadGrp = new THREE.Group();
    kHeadGrp.position.y = 0.44;
    const kHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), kodamaMat);
    kHead.scale.set(1.05, 0.95, 0.92);
    kHeadGrp.add(kHead);
    for (const ex of [-0.036, 0.036]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), darkEyeMat);
      eye.position.set(ex, 0.01, 0.098);
      kHeadGrp.add(eye);
    }
    kd.add(kBody, kHeadGrp);
    shrine.add(kd);
    kodamaHeads.push(kHeadGrp);
  }

  root.add(shrine);
  this.exclusionCircles.push({ x: shrineX, z: shrineZ, r: 2.8 });

  // ---------------------------------------------------------------------------
  // 4. Cozy Lived-In Props: 2 Vintage Bicycles & Red Postbox
  // ---------------------------------------------------------------------------
  const bike1 = buildVintageBicycle('#4eb2a6', darkMetalMat, wickerMat, this.extraMaterials);
  const b1x = 9.4;
  const b1z = -12.2;
  bike1.position.set(b1x, getGhibliValleyHeight(b1x, b1z), b1z);
  bike1.rotation.y = 0.55;
  root.add(bike1);

  const bike2 = buildVintageBicycle('#d94b43', darkMetalMat, wickerMat, this.extraMaterials);
  const b2x = -8.4;
  const b2z = -14.2;
  bike2.position.set(b2x, getGhibliValleyHeight(b2x, b2z), b2z);
  bike2.rotation.y = -0.82;
  root.add(bike2);

  const pbX = 6.2;
  const pbZ = -9.6;
  const postbox = new THREE.Group();
  postbox.position.set(pbX, getGhibliValleyHeight(pbX, pbZ), pbZ);
  const pbPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), vermilionMat);
  pbPedestal.position.y = 0.28;
  const pbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12), vermilionMat);
  pbBody.position.y = 0.88;
  const pbCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), vermilionMat);
  pbCap.position.y = 1.24;
  const pbSlot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), darkMetalMat);
  pbSlot.position.set(0, 1.05, 0.23);
  postbox.add(pbPedestal, pbBody, pbCap, pbSlot);
  root.add(postbox);

  this.scene.add(root);

  return (dt: number, elapsed: number) => {
    spinningWheel.rotation.x += dt * 0.55;
    for (let i = 0; i < sprayCards.length; i++) {
      const s = 0.88 + Math.sin(elapsed * 4.0 + i * 1.6) * 0.2;
      sprayCards[i].scale.set(s, s * 0.9, 1);
    }
    for (let i = 0; i < kodamaHeads.length; i++) {
      kodamaHeads[i].rotation.z = Math.sin(elapsed * 1.4 + i * 1.7) * 0.26;
      kodamaHeads[i].rotation.y = Math.cos(elapsed * 0.8 + i * 2.1) * 0.20;
    }
  };
}
