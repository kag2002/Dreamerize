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
 * Builds Landmark (6): Red-Bibbed Jizō Statues & Crimson/Gold Wagasa Paper Umbrellas with Tea Seating.
 */
function buildJizoAndWagasaTeaSeating(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SanctuaryJizoAndWagasaProps';

  // 1. 6 Red-Bibbed Jizō Bosatsu Guardian Statues
  const jizoGroup = new THREE.Group();
  jizoGroup.name = 'SanctuaryJizoStatues';
  const jizoCoords: Array<[number, number, number]> = [
    [-11.5, 25.0, 0.65],
    [-10.6, 26.2, 0.55],
    [11.5, 25.0, -0.65],
    [-9.5, -374.0, 0.35],
    [9.5, -374.0, -0.35],
    [-442.0, -34.0, -1.2],
  ];
  const jizoStoneParts: THREE.BufferGeometry[] = [];
  const jizoRedParts: THREE.BufferGeometry[] = [];

  // Sculpted LatheGeometry profiles for authentic Jizō Bosatsu statues (ZERO basic primitives!)
  const jizoPlinthProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.40, 0.0),
    new THREE.Vector2(0.36, 0.12),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0.35, 0.28),
    new THREE.Vector2(0.31, 0.34),
    new THREE.Vector2(0.01, 0.34),
  ];
  const jizoRobeProfile = [
    new THREE.Vector2(0.01, 0.32),
    new THREE.Vector2(0.28, 0.32),
    new THREE.Vector2(0.26, 0.52),
    new THREE.Vector2(0.23, 0.78),
    new THREE.Vector2(0.18, 0.94),
    new THREE.Vector2(0.11, 0.99),
    new THREE.Vector2(0.145, 1.08),
    new THREE.Vector2(0.155, 1.18),
    new THREE.Vector2(0.12, 1.29),
    new THREE.Vector2(0.01, 1.33),
  ];

  for (const [jx, jz, jRot] of jizoCoords) {
    const jy = ctx.getHeight(jx, jz);
    const localStone: THREE.BufferGeometry[] = [];
    const localRed: THREE.BufferGeometry[] = [];

    const plinth = new THREE.LatheGeometry(jizoPlinthProfile, 12);
    const body = new THREE.LatheGeometry(jizoRobeProfile, 14);
    // Folded sleeves & clasped prayer hands (gasshō)
    const sleeves = new THREE.SphereGeometry(0.19, 10, 8);
    sleeves.scale(1.22, 0.72, 0.85);
    sleeves.translate(0, 0.76, 0.08);
    const hands = new THREE.ConeGeometry(0.055, 0.15, 6);
    hands.translate(0, 0.82, 0.22);
    // Carved lotus-petal halo nimbus (kōhai)
    const haloShape = new THREE.Shape();
    haloShape.moveTo(0, 0.32);
    haloShape.bezierCurveTo(0.38, 0.44, 0.36, 1.15, 0, 1.48);
    haloShape.bezierCurveTo(-0.36, 1.15, -0.38, 0.44, 0, 0.32);
    const halo = new THREE.ExtrudeGeometry(haloShape, { depth: 0.06, bevelEnabled: false });
    halo.translate(0, 0, -0.20);
    localStone.push(plinth, body, sleeves, hands, halo);

    // Draped crimson cloth bib (yodarekake) curving over chest + knitted crimson cap
    const bibCurve = new THREE.SphereGeometry(0.22, 10, 8, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.25, Math.PI * 0.55);
    bibCurve.scale(1.0, 1.25, 0.85);
    bibCurve.translate(0, 0.86, 0.07);
    const cap = new THREE.SphereGeometry(0.162, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54);
    cap.translate(0, 1.17, 0);
    const capRim = new THREE.TorusGeometry(0.156, 0.022, 6, 14);
    capRim.rotateX(Math.PI / 2);
    capRim.translate(0, 1.17, 0);
    localRed.push(bibCurve, cap, capRim);

    for (const g of localStone) {
      g.rotateY(jRot);
      g.translate(jx, jy - 0.04, jz);
      jizoStoneParts.push(g);
    }
    for (const g of localRed) {
      g.rotateY(jRot);
      g.translate(jx, jy - 0.04, jz);
      jizoRedParts.push(g);
    }
  }
  jizoGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(jizoStoneParts, true), mats.mossyStone));
  jizoGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(jizoRedParts, true), mats.cushionRed));
  group.add(jizoGroup);

  // 2. 6 Traditional Crimson & Gold Wagasa Paper Umbrellas + Lacquered Red-Draped Tea Viewing Benches + Contact AO
  const wagasaGroup = new THREE.Group();
  wagasaGroup.name = 'TeaSeatingWagasaUmbrellas';
  const wagasaCoords: Array<[number, number, number, boolean]> = [
    [13.5, 19.5, -0.6, true],
    [-14.5, 19.0, 0.6, false],
    [39.5, -14.0, -1.4, true],
    [445.0, -28.0, 0.8, false],
    [-22.0, 440.0, 0.4, true],
    [22.0, 440.0, -0.4, false],
  ];
  const poleParts: THREE.BufferGeometry[] = [];
  const benchWoodParts: THREE.BufferGeometry[] = [];
  const benchClothParts: THREE.BufferGeometry[] = [];
  const redCanopyParts: THREE.BufferGeometry[] = [];
  const goldCanopyParts: THREE.BufferGeometry[] = [];
  const darkCapParts: THREE.BufferGeometry[] = [];
  const aoDiscGeo = new THREE.PlaneGeometry(1, 1);
  aoDiscGeo.rotateX(-Math.PI / 2);
  const aoMats: THREE.Matrix4[] = [];
  const aoDummy = new THREE.Object3D();

  for (const [wx, wz, wRot, isRed] of wagasaCoords) {
    const wy = ctx.getHeight(wx, wz);

    // Grounded stone umbrella base collar + bamboo shaft + top wooden finial cap
    const baseCollar = new THREE.CylinderGeometry(0.16, 0.22, 0.14, 10);
    baseCollar.translate(wx, wy + 0.07, wz);
    darkCapParts.push(baseCollar);

    const shaft = new THREE.CylinderGeometry(0.036, 0.044, 2.75, 8);
    shaft.translate(wx, wy + 1.38, wz);
    poleParts.push(shaft);

    const apexCap = new THREE.CylinderGeometry(0.06, 0.14, 0.10, 12);
    apexCap.translate(wx, wy + 2.84, wz);
    darkCapParts.push(apexCap);

    // 12 radial inner bamboo strut ribs under the parasol canopy
    for (let r = 0; r < 12; r++) {
      const ra = (r / 12) * Math.PI * 2;
      const rib = new THREE.CylinderGeometry(0.011, 0.014, 1.54, 4);
      rib.rotateZ(Math.PI / 2 + 0.28);
      rib.rotateY(ra);
      rib.translate(wx + Math.cos(ra) * 0.72, wy + 2.52, wz - Math.sin(ra) * 0.72);
      poleParts.push(rib);
    }

    const bx = wx + Math.cos(wRot) * 0.35;
    const bz = wz - Math.sin(wRot) * 0.35;
    // Lacquered slatted cedar tea bench + cross-stretchers
    const benchTop = new THREE.BoxGeometry(2.15, 0.11, 0.84);
    benchTop.rotateY(wRot);
    benchTop.translate(bx, wy + 0.48, bz);
    benchWoodParts.push(benchTop);

    for (const lx of [-0.76, 0.76]) {
      const leg = new THREE.BoxGeometry(0.12, 0.46, 0.70);
      leg.translate(lx, 0.23, 0);
      leg.rotateY(wRot);
      leg.translate(bx, wy, bz);
      benchWoodParts.push(leg);
    }

    // Woven crimson mōsen felt drape over tea bench
    const cloth = new THREE.BoxGeometry(1.98, 0.15, 0.90);
    cloth.rotateY(wRot);
    cloth.translate(bx, wy + 0.51, bz);
    benchClothParts.push(cloth);

    // Soft contact AO shadow beneath umbrella & bench
    aoDummy.position.set(bx, wy + 0.02, bz);
    aoDummy.rotation.set(0, wRot, 0);
    aoDummy.scale.set(3.2, 1, 2.6);
    aoDummy.updateMatrix();
    aoMats.push(aoDummy.matrix.clone());

    // Open 24-ribbed conical Wagasa parasol with radial fabric PBR
    const umbrella = new THREE.ConeGeometry(1.58, 0.50, 24, 1, true);
    umbrella.translate(wx, wy + 2.58, wz);
    if (isRed) {
      redCanopyParts.push(umbrella);
    } else {
      goldCanopyParts.push(umbrella);
    }
  }

  for (const [jx, jz] of jizoCoords) {
    aoDummy.position.set(jx, ctx.getHeight(jx, jz) + 0.02, jz);
    aoDummy.rotation.set(0, 0, 0);
    aoDummy.scale.set(1.25, 1, 1.25);
    aoDummy.updateMatrix();
    aoMats.push(aoDummy.matrix.clone());
  }

  const redMesh = new THREE.Mesh(ctx.mergeNormalizedParts(redCanopyParts, true), mats.wagasaRed);
  const goldMesh = new THREE.Mesh(ctx.mergeNormalizedParts(goldCanopyParts, true), mats.wagasaGold);
  const clothMesh = new THREE.Mesh(ctx.mergeNormalizedParts(benchClothParts, true), mats.cushionRed);
  redMesh.castShadow = !ctx.headless;
  goldMesh.castShadow = !ctx.headless;
  clothMesh.castShadow = !ctx.headless;
  wagasaGroup.add(
    new THREE.Mesh(ctx.mergeNormalizedParts(poleParts, true), mats.bambooCulm),
    new THREE.Mesh(ctx.mergeNormalizedParts(benchWoodParts, true), mats.cedarWood),
    new THREE.Mesh(ctx.mergeNormalizedParts(darkCapParts, true), mats.darkTimber),
    clothMesh,
    redMesh,
    goldMesh,
  );
  if (aoMats.length > 0) {
    const aoInst = new THREE.InstancedMesh(aoDiscGeo, mats.contactShadow, aoMats.length);
    aoInst.name = 'WagasaBenchContactAO';
    for (let i = 0; i < aoMats.length; i++) aoInst.setMatrixAt(i, aoMats[i]);
    aoInst.matrixAutoUpdate = false;
    aoInst.instanceMatrix.needsUpdate = true;
    wagasaGroup.add(aoInst);
  }
  group.add(wagasaGroup);

  return group;
}


export /**
 * Builds Landmark (7): Carved Wooden Temple Bell Tower (Shōrō) with suspended Cast-Bronze
 * Bonshō temple bell, Shumoku striking log, dougong brackets, and corner chimes at (-19.5, -396.5).
 */
function buildTempleBellTowerShoro(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const cx = -19.5;
  const cz = -396.5;
  const baseY = ctx.getHeight(cx, cz);

  const shoro = new THREE.Group();
  shoro.name = 'TempleBellTowerShoro';
  shoro.position.set(cx, baseY, cz);

  const podium1 = new THREE.BoxGeometry(7.2, 0.72, 7.2);
  podium1.translate(0, 0.36, 0);
  const podium2 = new THREE.BoxGeometry(6.2, 0.68, 6.2);
  podium2.translate(0, 1.06, 0);
  const stoneParts: THREE.BufferGeometry[] = [podium1, podium2];
  for (let s = 0; s < 4; s++) {
    const step = new THREE.BoxGeometry(0.55, 0.32, 2.8);
    step.translate(3.55 + s * 0.42, 1.24 - s * 0.30, 0);
    stoneParts.push(step);
  }
  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));

  const deckY = 1.40;
  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 5.8), mats.cedarWood);
  floorDeck.position.y = deckY + 0.11;
  shoro.add(floorDeck);

  const vermParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 2.25, deckY + 0.18, sz * 2.25),
        new THREE.Vector3(sx * 1.92, deckY + 4.25, sz * 1.92),
      ]);
      vermParts.push(createTaperedBarkTubeGeometry(pCurve, 4, 0.22, 0.19, 10));

      const braceX = new THREE.BoxGeometry(0.16, 1.05, 0.16);
      braceX.rotateZ(sx * 0.72);
      braceX.translate(sx * 1.62, deckY + 3.55, sz * 1.92);
      timberParts.push(braceX);

      // Corner dougong bracket block
      const dougong = new THREE.BoxGeometry(0.56, 0.28, 0.56);
      dougong.translate(sx * 1.92, deckY + 4.28, sz * 1.92);
      vermParts.push(dougong);
    }
  }

  for (const sz of [-1.92, 1.92]) {
    const beamX = new THREE.BoxGeometry(4.5, 0.28, 0.24);
    beamX.translate(0, deckY + 4.15, sz);
    vermParts.push(beamX);
  }
  for (const sx of [-1.92, 1.92]) {
    const beamZ = new THREE.BoxGeometry(0.24, 0.28, 4.5);
    beamZ.translate(sx, deckY + 4.15, 0);
    vermParts.push(beamZ);
  }
  const bellBeam = new THREE.BoxGeometry(4.2, 0.36, 0.34);
  bellBeam.translate(0, deckY + 4.35, 0);
  timberParts.push(bellBeam);

  for (const side of [-2.45, 2.45]) {
    const railX = new THREE.BoxGeometry(5.1, 0.12, 0.14);
    railX.translate(0, deckY + 0.92, side);
    const railZ = new THREE.BoxGeometry(0.14, 0.12, 5.1);
    railZ.translate(side, deckY + 0.92, 0);
    timberParts.push(railX, railZ);
  }

  for (let r = 0; r < 16; r++) {
    const ra = (r / 16) * Math.PI * 2;
    const rafter = new THREE.BoxGeometry(0.12, 0.14, 3.8);
    rafter.rotateX(0.26);
    rafter.rotateY(ra);
    rafter.translate(Math.sin(ra) * 2.1, deckY + 4.72, Math.cos(ra) * 2.1);
    timberParts.push(rafter);
  }

  const vermMesh = new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion);
  vermMesh.castShadow = !ctx.headless;
  shoro.add(vermMesh);
  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(timberParts, true), mats.darkTimber));

  const roofMesh = new THREE.Mesh(
    ctx.createSolidPagodaRoofGeometry(8.8, 8.8, 2.2, 2.2, 2.25, 0.56, 0.24, 8, 8),
    mats.darkRoof,
  );
  roofMesh.position.y = deckY + 4.30;
  roofMesh.castShadow = !ctx.headless;
  shoro.add(roofMesh);

  for (const part of createLotusFinialParts(0, deckY + 6.52, 0, 1.05)) {
    goldParts.push(part);
  }

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, deckY + 4.20, 0);
  const bonshoProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.48, -0.05),
    new THREE.Vector2(0.62, -0.35),
    new THREE.Vector2(0.66, -1.05),
    new THREE.Vector2(0.72, -1.55),
    new THREE.Vector2(0.80, -1.85),
    new THREE.Vector2(0.70, -1.88),
    new THREE.Vector2(0.60, -1.60),
  ];
  const bonshoGeo = new THREE.LatheGeometry(bonshoProfile, 28);
  const dragonLoop = new THREE.TorusGeometry(0.14, 0.045, 8, 16);
  dragonLoop.translate(0, 0.05, 0);
  const bellParts: THREE.BufferGeometry[] = [bonshoGeo, dragonLoop];
  for (const ry of [-0.45, -1.10, -1.68]) {
    const band = new THREE.TorusGeometry(0.66 - ry * 0.06, 0.024, 6, 24);
    band.rotateX(Math.PI / 2);
    band.translate(0, ry, 0);
    bellParts.push(band);
  }
  bellPivot.add(new THREE.Mesh(ctx.mergeNormalizedParts(bellParts, true), mats.bronzeBell));

  const shumoku = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.25, 10), mats.cedarWood);
  shumoku.rotation.z = Math.PI / 2;
  shumoku.position.set(1.65, -1.48, 0);
  bellPivot.add(shumoku);
  for (const rx of [1.15, 2.15]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.55, 6), mats.cord);
    rope.position.set(rx, -0.72, 0);
    bellPivot.add(rope);
  }
  shoro.add(bellPivot);
  heroAnimatedPivots.push({ pivot: bellPivot, phase: 0.7, amp: 0.022 });

  const cornerChimeGeo = ctx.createBronzePagodaChimeGeometry();
  for (let c = 0; c < 4; c++) {
    const sx = c < 2 ? -1 : 1;
    const sz = c % 2 === 0 ? -1 : 1;
    const chimePivot = new THREE.Group();
    chimePivot.position.set(sx * 3.85, deckY + 4.36, sz * 3.85);
    const chimeMesh = new THREE.Mesh(cornerChimeGeo, mats.goldAccent);
    chimeMesh.scale.setScalar(1.35);
    chimePivot.add(chimeMesh);
    shoro.add(chimePivot);
    heroAnimatedPivots.push({ pivot: chimePivot, phase: 1.9 + c * 0.7, amp: 0.065 });
  }

  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
  return shoro;
}


export /**
 * Builds Landmark (8): Pair of Komainu Stone Guardian Pillars flanking Temple Courtyard entrance.
 */
function buildKomainuGuardianPillars(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const guardians = new THREE.Group();
  guardians.name = 'TempleKomainuGuardianPillars';

  for (const side of [-1, 1]) {
    const px = side * 7.2;
    const pz = -378.0;
    const py = ctx.getHeight(px, pz);
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    g.rotation.y = side < 0 ? 0.22 : -0.22;

    const parts: THREE.BufferGeometry[] = [];
    const p1 = new THREE.BoxGeometry(1.85, 0.34, 1.85);
    p1.translate(0, 0.17, 0);
    const p2 = new THREE.BoxGeometry(1.42, 1.05, 1.42);
    p2.translate(0, 0.86, 0);
    const pWaist = new THREE.BoxGeometry(1.24, 0.24, 1.24);
    pWaist.translate(0, 1.50, 0);
    const pTop = new THREE.BoxGeometry(1.56, 0.26, 1.56);
    pTop.translate(0, 1.75, 0);
    parts.push(p1, p2, pWaist, pTop);

    const yb = 1.88;
    const haunches = new THREE.SphereGeometry(0.42, 10, 8);
    haunches.scale(1.05, 0.92, 1.15);
    haunches.translate(0, yb + 0.36, -0.18);
    const chest = new THREE.SphereGeometry(0.46, 10, 8);
    chest.scale(1.02, 1.18, 0.96);
    chest.translate(0, yb + 0.78, 0.12);
    const head = new THREE.SphereGeometry(0.32, 10, 8);
    head.translate(0, yb + 1.24, 0.26);
    const muzzle = new THREE.BoxGeometry(0.32, 0.20, 0.30);
    muzzle.translate(0, yb + 1.16, 0.48);

    if (side > 0) {
      const lowerJaw = new THREE.BoxGeometry(0.26, 0.10, 0.26);
      lowerJaw.rotateX(0.35);
      lowerJaw.translate(0, yb + 1.02, 0.46);
      parts.push(lowerJaw);
    }

    for (const fx of [-0.24, 0.24]) {
      const foreLeg = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 8);
      foreLeg.translate(fx, yb + 0.36, 0.34);
      const ear = new THREE.ConeGeometry(0.10, 0.22, 5);
      ear.rotateZ(fx < 0 ? 0.3 : -0.3);
      ear.translate(fx * 0.95, yb + 1.52, 0.22);
      const maneCurl = new THREE.SphereGeometry(0.16, 7, 6);
      maneCurl.translate(fx * 1.25, yb + 1.12, 0.16);
      parts.push(foreLeg, ear, maneCurl);
    }

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, yb + 0.40, -0.50),
      new THREE.Vector3(0, yb + 0.82, -0.68),
      new THREE.Vector3(0, yb + 1.15, -0.45),
    ]);
    parts.push(createTaperedBarkTubeGeometry(tailCurve, 10, 0.13, 0.18, 7));
    parts.push(haunches, chest, head, muzzle);

    g.add(new THREE.Mesh(ctx.mergeNormalizedParts(parts, true), mats.granite));
    guardians.add(g);
  }

  return guardians;
}


export function getInnerRingCanalRadius(theta: number): number {
  return 215 + 16 * Math.sin(4 * theta + 0.35) + 8 * Math.cos(8 * theta - 0.5);
}


export /**
 * Builds Landmark (9): 2 Floating Water Tea Pavilions (Ukimidō) over the Inner Ring Canal.
 */
function buildFloatingWaterTeaPavilionsUkimido(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'FloatingWaterTeaPavilionsUkimido';
  const furinGeo = ctx.createFurinBellGeometry('dome');
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const tanzakuMat = new THREE.MeshStandardMaterial({
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });

  const thetas = [1.15, 2.00];
  thetas.forEach((theta, idx) => {
    const rCenter = getInnerRingCanalRadius(theta);
    const cx = Math.cos(theta) * rCenter;
    const cz = -20 + Math.sin(theta) * rCenter;
    const deckY = ctx.waterLevel + 1.05;

    const uki = new THREE.Group();
    uki.name = `UkimidoFloatingPavilion_${idx + 1}`;
    uki.position.set(cx, 0, cz);
    uki.rotation.y = -theta + Math.PI / 2;

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const vermParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];

    const pileBottom = ctx.waterLevel - 2.35;
    const pileH = deckY - pileBottom;
    for (const sx of [-3.4, 0, 3.4]) {
      for (const sz of [-3.4, 0, 3.4]) {
        const pile = new THREE.CylinderGeometry(0.18, 0.22, pileH, 8);
        pile.translate(sx, pileBottom + pileH * 0.5, sz);
        stoneParts.push(pile);
      }
    }

    const deck = new THREE.BoxGeometry(8.8, 0.26, 8.8);
    deck.translate(0, deckY, 0);
    woodParts.push(deck);

    for (const side of [-4.2, 4.2]) {
      const railF = new THREE.BoxGeometry(8.6, 0.12, 0.14);
      railF.translate(0, deckY + 0.88, side);
      vermParts.push(railF);
      if (side < 0) {
        const railS = new THREE.BoxGeometry(0.14, 0.12, 8.6);
        railS.translate(side, deckY + 0.88, 0);
        vermParts.push(railS);
      } else {
        for (const gz of [-2.85, 2.85]) {
          const seg = new THREE.BoxGeometry(0.14, 0.12, 2.9);
          seg.translate(side, deckY + 0.88, gz);
          vermParts.push(seg);
        }
      }
    }

    const pierLen = 17.5;
    const pierDeck = new THREE.BoxGeometry(2.6, 0.22, pierLen);
    pierDeck.translate(0, deckY - 0.04, 4.4 + pierLen * 0.5);
    woodParts.push(pierDeck);
    for (const pzOff of [7.5, 12.5, 17.5, 21.0]) {
      for (const pxOff of [-1.1, 1.1]) {
        const pierPile = new THREE.CylinderGeometry(0.14, 0.17, pileH, 8);
        pierPile.translate(pxOff, pileBottom + pileH * 0.5, pzOff);
        stoneParts.push(pierPile);
      }
      for (const pxOff of [-1.22, 1.22]) {
        const post = new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8);
        post.translate(pxOff, deckY + 0.45, pzOff);
        vermParts.push(post);
        const cap = new THREE.SphereGeometry(0.11, 8, 6);
        cap.translate(pxOff, deckY + 1.02, pzOff);
        goldParts.push(cap);
      }
    }
    for (const pxOff of [-1.22, 1.22]) {
      const pierRail = new THREE.BoxGeometry(0.10, 0.10, pierLen);
      pierRail.translate(pxOff, deckY + 0.82, 4.4 + pierLen * 0.5);
      vermParts.push(pierRail);
    }

    for (const sx of [-2.9, 2.9]) {
      for (const sz of [-2.9, 2.9]) {
        const col = new THREE.CylinderGeometry(0.19, 0.22, 3.6, 10);
        col.translate(sx, deckY + 1.85, sz);
        vermParts.push(col);

        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.17, 0.44, 10),
          mats.lanternGlow,
        );
        lantern.position.set(sx * 1.15, deckY + 3.15, sz * 1.15);
        uki.add(lantern);
      }
    }

    const tatamiMatMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 4.4), mats.tatami);
    tatamiMatMesh.position.set(0, deckY + 0.18, 0);
    uki.add(tatamiMatMesh);

    const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.36, 12), mats.darkTimber);
    teaTable.position.set(0, deckY + 0.42, 0);
    uki.add(teaTable);

    for (let r = 0; r < 16; r++) {
      const ra = (r / 16) * Math.PI * 2;
      const rafter = new THREE.BoxGeometry(0.11, 0.13, 4.8);
      rafter.rotateX(0.26);
      rafter.rotateY(ra);
      rafter.translate(Math.sin(ra) * 2.5, deckY + 3.92, Math.cos(ra) * 2.5);
      woodParts.push(rafter);
    }

    const roof1 = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(10.6, 10.6, 3.8, 3.8, 1.8, 0.48, 0.22, 8, 8),
      mats.darkRoof,
    );
    roof1.position.y = deckY + 3.55;
    roof1.castShadow = !ctx.headless;
    const roof2 = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(6.2, 6.2, 0.6, 0.6, 1.5, 0.36, 0.18, 6, 6),
      mats.darkRoof,
    );
    roof2.position.y = deckY + 5.10;
    uki.add(roof1, roof2);

    for (const part of createLotusFinialParts(0, deckY + 6.58, 0, 0.95)) {
      goldParts.push(part);
    }

    for (let c = 0; c < 4; c++) {
      const sx = c < 2 ? -1 : 1;
      const sz = c % 2 === 0 ? -1 : 1;
      const pivot = new THREE.Group();
      pivot.position.set(sx * 4.55, deckY + 3.60, sz * 4.55);
      const bell = new THREE.Mesh(furinGeo, mats.goldAccent);
      bell.scale.setScalar(1.45);
      bell.position.y = -0.22;
      const ribbon = new THREE.Mesh(ribbonGeo, tanzakuMat);
      ribbon.scale.setScalar(1.35);
      ribbon.position.y = -0.28;
      pivot.add(bell, ribbon);
      uki.add(pivot);
      heroAnimatedPivots.push({ pivot, phase: 2.4 + idx * 1.1 + c * 0.6, amp: 0.08 });
    }

    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.mossyStone));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
    group.add(uki);
  });

  return group;
}


export /**
 * Builds Landmark (10): 4 Ema Wish & Wind-Chime Arbors (Ema-kake) distributed across the sanctuary.
 */
function buildEmaWishArbors(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
  wishAnchors: THREE.Vector3[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SanctuaryEmaWishArbors';
  const furinGeo = ctx.createFurinBellGeometry('ribbed');
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const tanzakuMat = new THREE.MeshStandardMaterial({
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });

  const emaShape = new THREE.Shape();
  emaShape.moveTo(-0.11, -0.11);
  emaShape.lineTo(0.11, -0.11);
  emaShape.lineTo(0.11, 0.04);
  emaShape.lineTo(0, 0.13);
  emaShape.lineTo(-0.11, 0.04);
  emaShape.closePath();
  const emaPlaqueGeo = new THREE.ExtrudeGeometry(emaShape, { depth: 0.018, bevelEnabled: false });

  const emaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
  const emaPalette = [
    new THREE.Color('#f4d8a8'),
    new THREE.Color('#fde8ef'),
    new THREE.Color('#e8d2a6'),
    new THREE.Color('#f8f2e2'),
  ];

  const arborSpecs: Array<{ x: number; z: number; rotY: number }> = [
    { x: -30.5, z: 13.5, rotY: 0.72 },
    { x: 24.5, z: -402.0, rotY: -Math.PI / 2 },
    { x: 437.5, z: -16.5, rotY: 0.78 },
    { x: -32.0, z: 434.0, rotY: 0.45 },
  ];

  const dummy = new THREE.Object3D();

  arborSpecs.forEach((spec, idx) => {
    const ay = ctx.getHeight(spec.x, spec.z);
    const arbor = new THREE.Group();
    arbor.name = `EmaWishArbor_${idx + 1}`;
    arbor.position.set(spec.x, ay, spec.z);
    arbor.rotation.y = spec.rotY;

    if (idx === 0) {
      wishAnchors.push(new THREE.Vector3(spec.x, ay + 2.4, spec.z));
    }

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];

    for (const px of [-2.4, 2.4]) {
      for (const pz of [-0.65, 0.65]) {
        const plinth = new THREE.BoxGeometry(0.46, 0.28, 0.46);
        plinth.translate(px, 0.14, pz);
        stoneParts.push(plinth);
        const post = new THREE.CylinderGeometry(0.11, 0.13, 3.3, 8);
        post.translate(px, 1.88, pz);
        woodParts.push(post);
      }
      const crossZ = new THREE.BoxGeometry(0.14, 0.18, 1.5);
      crossZ.translate(px, 3.28, 0);
      woodParts.push(crossZ);
    }

    for (const ry of [1.45, 2.25, 2.95]) {
      const rail = new THREE.BoxGeometry(4.9, 0.10, 0.12);
      rail.translate(0, ry, 0);
      woodParts.push(rail);
    }

    arbor.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));
    arbor.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));

    const roof = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(6.4, 2.5, 4.6, 0.35, 1.05, 0.24, 0.16, 6, 4),
      mats.darkRoof,
    );
    roof.position.y = 3.40;
    arbor.add(roof);

    const emaInst = new THREE.InstancedMesh(emaPlaqueGeo, emaMat, 28);
    for (let e = 0; e < 28; e++) {
      const row = e < 14 ? 0 : 1;
      const col = e % 14;
      const ex = -2.05 + col * 0.315;
      const ey = row === 0 ? 2.02 : 1.22;
      dummy.position.set(ex, ey, row === 0 ? 0.08 : -0.08);
      dummy.rotation.set(row === 0 ? 0.06 : -0.06, 0, ((e % 3) - 1) * 0.05);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      emaInst.setMatrixAt(e, dummy.matrix);
      emaInst.setColorAt(e, emaPalette[(e + idx) % emaPalette.length]);
    }
    emaInst.matrixAutoUpdate = false;
    emaInst.instanceMatrix.needsUpdate = true;
    if (emaInst.instanceColor) emaInst.instanceColor.needsUpdate = true;
    arbor.add(emaInst);

    for (let c = 0; c < 6; c++) {
      const cx = -2.0 + c * 0.8;
      const pivot = new THREE.Group();
      pivot.position.set(cx, 3.25, 0.92);
      const bell = new THREE.Mesh(furinGeo, mats.goldAccent);
      bell.scale.setScalar(1.25);
      bell.position.y = -0.18;
      const ribbon = new THREE.Mesh(ribbonGeo, tanzakuMat);
      ribbon.scale.setScalar(1.15);
      ribbon.position.y = -0.24;
      pivot.add(bell, ribbon);
      arbor.add(pivot);
      heroAnimatedPivots.push({ pivot, phase: idx * 1.3 + c * 0.65, amp: 0.09 });
    }
    for (const lx of [-2.45, 2.45]) {
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.13, 0.36, 8),
        mats.lanternGlow,
      );
      lantern.position.set(lx, 2.92, 0.82);
      arbor.add(lantern);
    }

    group.add(arbor);
  });

  return group;
}


export /**
 * Builds Landmark (11): Bamboo Stream Tea House (Chashitsu) overlooking the terraced lotus stream
 * at (-446, -50).
 */
function buildBambooStreamTeaHouse(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const cx = -446.0;
  const cz = -50.0;
  const groundY = ctx.getHeight(cx, cz);

  const teaHouse = new THREE.Group();
  teaHouse.name = 'BambooStreamTeaHouse';
  teaHouse.position.set(cx, groundY, cz);
  teaHouse.rotation.y = -Math.PI * 0.58;

  const stoneParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const bambooParts: THREE.BufferGeometry[] = [];

  for (const sx of [-4.4, 0, 4.4]) {
    for (const sz of [-3.2, 0, 3.2]) {
      const pier = new THREE.CylinderGeometry(0.24, 0.30, 1.35, 8);
      pier.translate(sx, 0.15, sz);
      stoneParts.push(pier);
    }
  }
  for (let s = 0; s < 5; s++) {
    const step = new THREE.CylinderGeometry(0.55, 0.62, 0.18, 9);
    step.translate(s % 2 === 0 ? -0.35 : 0.35, 0.10 + s * 0.06, 4.2 + s * 1.15);
    stoneParts.push(step);
  }

  const deckY = 0.82;
  const engawa = new THREE.BoxGeometry(9.8, 0.24, 7.4);
  engawa.translate(0, deckY, 0);
  woodParts.push(engawa);

  const tatamiDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 4.8), mats.tatami);
  tatamiDeck.position.set(0, deckY + 0.18, -0.45);
  teaHouse.add(tatamiDeck);

  for (const sx of [-4.4, -3.2, 3.2, 4.4]) {
    for (const sz of [-3.1, 3.1]) {
      if (Math.abs(sx) === 4.4 && sz === -3.1) continue;
      const post = new THREE.CylinderGeometry(0.13, 0.15, 3.55, 8);
      post.translate(sx, deckY + 1.85, sz);
      darkParts.push(post);
    }
  }
  for (const sx of [-4.4, 4.4]) {
    const rail = new THREE.CylinderGeometry(0.05, 0.05, 6.2, 8);
    rail.rotateX(Math.PI / 2);
    rail.translate(sx, deckY + 0.92, 0);
    bambooParts.push(rail);
  }
  const backRail = new THREE.CylinderGeometry(0.05, 0.05, 8.8, 8);
  backRail.rotateZ(Math.PI / 2);
  backRail.translate(0, deckY + 0.92, -3.1);
  bambooParts.push(backRail);

  const shojiCore = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.75, 4.0), mats.shojiGlow);
  shojiCore.position.set(0, deckY + 1.62, -0.45);
  teaHouse.add(shojiCore);
  for (const mx of [-2.0, -0.7, 0.7, 2.0]) {
    const vBar = new THREE.BoxGeometry(0.10, 2.8, 4.12);
    vBar.translate(mx, deckY + 1.62, -0.45);
    darkParts.push(vBar);
  }
  for (const my of [0.85, 1.65, 2.45]) {
    const hBar = new THREE.BoxGeometry(6.12, 0.10, 4.12);
    hBar.translate(0, deckY + my, -0.45);
    darkParts.push(hBar);
  }

  const teaTable = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.34, 0.92), mats.darkTimber);
  teaTable.position.set(0, deckY + 0.38, 2.25);
  teaHouse.add(teaTable);
  for (const cxOff of [-1.05, 1.05]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 0.68), mats.cushionRed);
    cushion.position.set(cxOff, deckY + 0.22, 2.25);
    teaHouse.add(cushion);
  }

  for (let r = -5; r <= 5; r++) {
    const rafter = new THREE.BoxGeometry(0.10, 0.12, 9.2);
    rafter.translate(r * 0.95, deckY + 3.68, 0);
    darkParts.push(rafter);
  }

  const roof = new THREE.Mesh(
    ctx.createSolidPagodaRoofGeometry(12.2, 9.8, 4.4, 2.0, 2.45, 0.50, 0.24, 8, 6),
    mats.darkRoof,
  );
  roof.position.y = deckY + 3.42;
  teaHouse.add(roof);

  const bambooChimeGeo = ctx.createBambooTubularChimeGeometry();
  for (let c = 0; c < 6; c++) {
    const bx = -3.2 + c * 1.28;
    const pivot = new THREE.Group();
    pivot.position.set(bx, deckY + 3.32, 3.85);
    const chimeMesh = new THREE.Mesh(bambooChimeGeo, mats.charredBamboo);
    chimeMesh.scale.setScalar(0.92);
    chimeMesh.position.y = -0.25;
    pivot.add(chimeMesh);
    teaHouse.add(pivot);
    heroAnimatedPivots.push({ pivot, phase: 3.1 + c * 0.72, amp: 0.085 });
  }
  for (const lx of [-4.2, 4.2]) {
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.15, 0.42, 8),
      mats.lanternGlow,
    );
    lantern.position.set(lx, deckY + 3.02, 3.35);
    teaHouse.add(lantern);
  }

  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.mossyStone));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(darkParts, true), mats.darkTimber));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(bambooParts, true), mats.bambooCulm));

  return teaHouse;
}
