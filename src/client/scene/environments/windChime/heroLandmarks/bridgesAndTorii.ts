import * as THREE from 'three';
import type {
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
  WindChimeHeroLandmarksResult,
} from '../windChimeBuilderTypes';
import {
  createForegroundLotusFlowerParts,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createSculptedRockGeometry,
} from '../../vietnam/vietnamGeometryHelpers';
import {
  KoiSwimPivot,
  HeroMaterials,
  createInscribedSteleTexture,
  createNaturalMossyGraniteTexture,
  createMossyEarthTexture,
  applyBacklitSubsurface,
  createHeroMaterials,
  createTaperedBarkTubeGeometry,
  appendToroLanternParts,
  appendCarvedGranitePillarParts
} from './helpers';



export /**
 * Builds Landmark (2): Arched Vermilion Taiko-bashi Drum Bridge spanning the mirror Koi Pond
 * from the South Plaza Shore (z=+16) directly onto the Hero Sakura Central Island (z=-13).
 */
function buildTaikoBashiVermilionBridge(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const bridge = new THREE.Group();
  bridge.name = 'TaikoBashiVermilionBridge';

  const zStart = 16.5;
  const zEnd = -13.5;
  const span = zStart - zEnd;
  const width = 4.2;
  const baseY = ctx.waterLevel + 1.02;
  const archRise = 2.18;

  const getArchY = (t: number): number => baseY + Math.sin(t * Math.PI) * archRise;

  const deckParts: THREE.BufferGeometry[] = [];
  const vermParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  // 1. Curved wooden plank deck (42 stepped planks)
  const plankCount = 42;
  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount;
    const z = zStart - t * span;
    const y = getArchY(t);
    const dyDt = Math.cos(t * Math.PI) * Math.PI * archRise;
    const pitch = Math.atan2(dyDt, -span);

    const plank = new THREE.BoxGeometry(width, 0.16, (span / plankCount) * 0.92);
    plank.rotateX(pitch);
    plank.translate(0, y, z);
    deckParts.push(plank);
  }

  // 2. Twin curved vermilion arch stringer beams & curved Kōran handrails
  for (const sx of [-width * 0.48, width * 0.48]) {
    const stringerPts: THREE.Vector3[] = [];
    const railTopPts: THREE.Vector3[] = [];
    const railMidPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const z = zStart - t * span;
      const y = getArchY(t);
      stringerPts.push(new THREE.Vector3(sx, y - 0.22, z));
      railTopPts.push(new THREE.Vector3(sx, y + 1.05, z));
      railMidPts.push(new THREE.Vector3(sx, y + 0.56, z));
    }
    vermParts.push(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPts), 24, 0.22, 8, false),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railTopPts), 24, 0.085, 8, false),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railMidPts), 24, 0.055, 6, false),
    );

    // 7 Vermilion newel posts per side crowned with gleaming bronze Giboshi onion finials
    for (let p = 0; p < 7; p++) {
      const t = p / 6;
      const z = zStart - t * span;
      const y = getArchY(t);
      const post = new THREE.CylinderGeometry(0.11, 0.125, 1.24, 8);
      post.translate(sx, y + 0.58, z);
      vermParts.push(post);

      const collar = new THREE.CylinderGeometry(0.12, 0.14, 0.14, 8);
      collar.translate(sx, y + 1.22, z);
      const bulb = new THREE.SphereGeometry(0.135, 10, 8);
      bulb.scale(1, 1.38, 1);
      bulb.translate(sx, y + 1.38, z);
      goldParts.push(collar, bulb);
    }
  }

  // 3. Submerged granite bridge piers descending below pond bed
  const pierBottom = ctx.waterLevel - 2.2;
  for (const t of [0.22, 0.78]) {
    const z = zStart - t * span;
    const yTop = getArchY(t) - 0.25;
    const pH = yTop - pierBottom;
    for (const sx of [-1.65, 1.65]) {
      const pier = new THREE.CylinderGeometry(0.28, 0.36, pH, 10);
      pier.translate(sx, pierBottom + pH * 0.5, z);
      stoneParts.push(pier);
    }
    const crossTie = new THREE.BoxGeometry(3.8, 0.28, 0.34);
    crossTie.translate(0, ctx.waterLevel + 0.55, z);
    stoneParts.push(crossTie);
  }

  const deckMesh = new THREE.Mesh(ctx.mergeNormalizedParts(deckParts, true), mats.cedarWood);
  const vermMesh = new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion);
  const stoneMesh = new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite);
  const goldMesh = new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent);
  deckMesh.castShadow = !ctx.headless;
  deckMesh.receiveShadow = !ctx.headless;
  vermMesh.castShadow = !ctx.headless;

  bridge.add(deckMesh, vermMesh, stoneMesh, goldMesh);
  return bridge;
}


export /**
 * Builds Landmark (3): Fushimi Inari Torii Tunnel — 48 closely spaced authentic vermilion torii gates
 * (kasagi, shimaki, nuki, gakuzuka plaque, black basalt kamebara bases) leading up to the 5-Story Pagoda.
 */
function buildFushimiInariToriiTunnel(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const tunnel = new THREE.Group();
  tunnel.name = 'FushimiInariToriiTunnel';

  const gateCount = 44;
  const zStart = -264;
  const zEnd = -360;
  const stepZ = (zEnd - zStart) / (gateCount - 1);

  // Reusable authentic single-Torii merged sub-geometries (instanced across all 44 gates!)
  const vermParts: THREE.BufferGeometry[] = [];
  const baseParts: THREE.BufferGeometry[] = [];

  // Slightly battered vermilion columns (hashira) with deep-anchored black basalt kamebara bases
  for (const sx of [-1, 1]) {
    const colCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 2.38, 0.55, 0),
      new THREE.Vector3(sx * 2.18, 4.95, 0),
    ]);
    vermParts.push(createTaperedBarkTubeGeometry(colCurve, 4, 0.21, 0.18, 10));

    // Deep-extending black basalt stone kamebara plinth base (extends -1.45m below origin -> ZERO hover on slopes!)
    const baseSub = new THREE.CylinderGeometry(0.35, 0.42, 1.88, 8);
    baseSub.translate(sx * 2.38, -0.52, 0);
    const base2 = new THREE.CylinderGeometry(0.24, 0.32, 0.34, 8);
    base2.translate(sx * 2.38, 0.56, 0);
    baseParts.push(baseSub, base2);

    // Nuki wedge blocks (kusabi)
    const kusabi = new THREE.BoxGeometry(0.18, 0.32, 0.28);
    kusabi.translate(sx * 2.22, 4.02, 0);
    baseParts.push(kusabi);
  }

  // Nuki lower crossbeam + Shimaki upper beam
  const nuki = new THREE.BoxGeometry(5.8, 0.22, 0.20);
  nuki.translate(0, 4.02, 0);
  const shimaki = new THREE.BoxGeometry(6.3, 0.24, 0.28);
  shimaki.translate(0, 4.86, 0);
  vermParts.push(nuki, shimaki);

  // Curved upturned Kasagi top lintel (vermilion core + dark charcoal roof cap)
  const kasagiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.55, 5.26, 0),
    new THREE.Vector3(-1.80, 5.04, 0),
    new THREE.Vector3(0.0, 4.98, 0),
    new THREE.Vector3(1.80, 5.04, 0),
    new THREE.Vector3(3.55, 5.26, 0),
  ]);
  vermParts.push(new THREE.TubeGeometry(kasagiCurve, 16, 0.17, 6, false));

  const kasagiCapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.68, 5.42, 0),
    new THREE.Vector3(-1.80, 5.18, 0),
    new THREE.Vector3(0.0, 5.12, 0),
    new THREE.Vector3(1.80, 5.18, 0),
    new THREE.Vector3(3.68, 5.42, 0),
  ]);
  baseParts.push(new THREE.TubeGeometry(kasagiCapCurve, 16, 0.14, 6, false));

  const vermGeo = ctx.mergeNormalizedParts(vermParts, true);
  const baseGeo = ctx.mergeNormalizedParts(baseParts, true);
  const plaqueGeo = new THREE.BoxGeometry(0.54, 0.72, 0.10);
  plaqueGeo.translate(0, 4.44, 0);
  const chochinGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.42, 10);

  const vermInst = new THREE.InstancedMesh(vermGeo, mats.vermilion, gateCount);
  vermInst.name = 'FushimiInariToriiFrames';
  vermInst.castShadow = !ctx.headless;
  const baseInst = new THREE.InstancedMesh(baseGeo, mats.darkBasalt, gateCount);
  baseInst.name = 'FushimiInariToriiBases';
  const plaqueInst = new THREE.InstancedMesh(plaqueGeo, mats.inscribedFace, gateCount);
  plaqueInst.name = 'FushimiInariToriiPlaques';

  const chochinCount = Math.floor(gateCount / 4) * 2;
  const chochinInst = new THREE.InstancedMesh(chochinGeo, mats.chochinRedGlow, chochinCount);
  chochinInst.name = 'FushimiInariToriiLanterns';

  const dummy = new THREE.Object3D();
  let lanternIdx = 0;

  for (let i = 0; i < gateCount; i++) {
    const gz = zStart + i * stepZ;
    const gy = Math.min(ctx.getHeight(-2.4, gz), ctx.getHeight(2.4, gz), ctx.getHeight(0, gz)) - 0.12;
    dummy.position.set(0, gy, gz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    vermInst.setMatrixAt(i, dummy.matrix);
    baseInst.setMatrixAt(i, dummy.matrix);
    plaqueInst.setMatrixAt(i, dummy.matrix);

    if (i % 4 === 0 && lanternIdx + 1 < chochinCount) {
      for (const sx of [-1.75, 1.75]) {
        dummy.position.set(sx, gy + 3.55, gz);
        dummy.updateMatrix();
        chochinInst.setMatrixAt(lanternIdx++, dummy.matrix);
      }
    }
  }

  vermInst.matrixAutoUpdate = false;
  baseInst.matrixAutoUpdate = false;
  plaqueInst.matrixAutoUpdate = false;
  chochinInst.matrixAutoUpdate = false;
  vermInst.instanceMatrix.needsUpdate = true;
  baseInst.instanceMatrix.needsUpdate = true;
  plaqueInst.instanceMatrix.needsUpdate = true;
  chochinInst.instanceMatrix.needsUpdate = true;

  tunnel.add(vermInst, baseInst, plaqueInst, chochinInst);
  return tunnel;
}


export /**
 * Builds Landmark (4): Architectural enrichment for the 5-Story Pagoda at (0, -420) —
 * Dougong bracket clusters under all 5 tiers, hanging Chochin eaves lanterns,
 * carved Hengaku nameplate, ceremonial stone steps, and Saisen-bako offering box.
 */
function buildPagodaArchitecturalEnrichment(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'TemplePagodaArchitecturalDetails';
  const centerZ = -420;
  const groundY = ctx.getHeight(0, centerZ);
  group.position.set(0, groundY, centerZ);

  const dougongParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const chochinParts: THREE.BufferGeometry[] = [];
  const darkCapParts: THREE.BufferGeometry[] = [];

  // 1. Dougong bracket clusters & hanging chochin lanterns under all 5 pagoda tiers
  let curY = 2.7;
  for (let tier = 0; tier < 5; tier++) {
    const span = 17.5 - tier * 2.5;
    const storyH = 3.9 - tier * 0.26;
    const eaveY = curY + storyH - 0.25;
    const half = span * 0.5;
    const perSide = Math.max(3, 6 - tier);

    for (let s = 0; s < perSide; s++) {
      const u = ((s + 0.5) / perSide - 0.5) * (span * 0.88);
      for (const dir of [
        [u, half + 0.25],
        [u, -half - 0.25],
        [half + 0.25, u],
        [-half - 0.25, u],
      ]) {
        // Stepped 2-tier dougong bracket (masu + hijiki)
        const b1 = new THREE.BoxGeometry(0.42, 0.22, 0.42);
        b1.translate(dir[0], eaveY - 0.22, dir[1]);
        const b2 = new THREE.BoxGeometry(0.68, 0.18, 0.68);
        b2.translate(dir[0], eaveY - 0.02, dir[1]);
        dougongParts.push(b1, b2);
      }
    }

    // 4 Corner hanging Chochin paper lanterns
    const cOff = half + 1.55 - tier * 0.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lantern = new THREE.CylinderGeometry(0.24, 0.22, 0.56, 10);
        lantern.translate(sx * cOff, eaveY - 0.52, sz * cOff);
        chochinParts.push(lantern);
        const capTop = new THREE.CylinderGeometry(0.25, 0.25, 0.08, 10);
        capTop.translate(sx * cOff, eaveY - 0.22, sz * cOff);
        const capBot = new THREE.CylinderGeometry(0.23, 0.23, 0.08, 10);
        capBot.translate(sx * cOff, eaveY - 0.82, sz * cOff);
        darkCapParts.push(capTop, capBot);
      }
    }

    curY += storyH + 1.0;
  }

  // 2. Ceremonial South Stone Staircase ascending the 2.7m Pagoda podium (slope-aligned balustrades!)
  for (let st = 0; st < 8; st++) {
    const step = new THREE.BoxGeometry(6.8, 0.34, 0.62);
    step.translate(0, 0.17 + st * 0.32, 18.8 - st * 0.56);
    stoneParts.push(step);
  }
  const stairSlope = Math.atan2(8 * 0.32, 8 * 0.56);
  for (const sx of [-3.65, 3.65]) {
    const cheek = new THREE.BoxGeometry(0.46, 0.56, 5.15);
    cheek.rotateX(stairSlope);
    cheek.translate(sx, 1.46, 16.8);
    const footNewel = new THREE.BoxGeometry(0.56, 0.88, 0.56);
    footNewel.translate(sx, 0.44, 19.15);
    const topNewel = new THREE.BoxGeometry(0.56, 0.88, 0.56);
    topNewel.translate(sx, 2.94, 14.55);
    stoneParts.push(cheek, footNewel, topNewel);
  }

  // 3. Carved wooden Hengaku nameplate over South Pagoda entrance
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.18), mats.darkTimber);
  frame.position.set(0, 6.05, 8.92);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.78), mats.inscribedFace);
  plaque.position.set(0, 6.05, 9.02);
  group.add(frame, plaque);

  // 4. Traditional wooden Saisen-bako offering box at foot of temple stairs
  const saisen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.05), mats.cedarWood);
  saisen.position.set(0, 0.52, 22.5);
  group.add(saisen);

  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(dougongParts, true), mats.vermilion));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(chochinParts, true), mats.chochinRedGlow));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(darkCapParts, true), mats.darkTimber));

  return group;
}
