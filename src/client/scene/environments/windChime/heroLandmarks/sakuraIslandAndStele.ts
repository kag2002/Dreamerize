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
 * Carved granite memorial stele (Sekihi) with pedestal, pitched cap, and gold-incised calligraphy tablet.
 */
function buildInscribedStele(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
): THREE.Group {
  const stele = new THREE.Group();
  stele.position.set(x, y, z);
  stele.rotation.y = rotY;

  const base1 = new THREE.BoxGeometry(1.55, 0.28, 0.88);
  base1.translate(0, 0.14, 0);
  const base2 = new THREE.BoxGeometry(1.25, 0.24, 0.68);
  base2.translate(0, 0.40, 0);
  const body = new THREE.BoxGeometry(0.98, 1.95, 0.34);
  body.translate(0, 1.48, 0);
  const cap = new THREE.ConeGeometry(0.95, 0.38, 4);
  cap.rotateY(Math.PI / 4);
  cap.scale(1.12, 1.0, 0.62);
  cap.translate(0, 2.64, 0);

  stele.add(new THREE.Mesh(ctx.mergeNormalizedParts([base1, base2, body, cap], true), mats.granite));

  const frontPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.62), mats.inscribedFace);
  frontPlaque.position.set(0, 1.48, 0.176);
  const backPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.62), mats.inscribedFace);
  backPlaque.position.set(0, 1.48, -0.176);
  backPlaque.rotation.y = Math.PI;
  stele.add(frontPlaque, backPlaque);

  return stele;
}


export /**
 * Builds a Tsukubai bamboo water basin with flowing kakei spout, wooden ladle, and Shishi-odoshi rocker.
 */
function buildTsukubaiWithShishiOdoshi(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
  shishiPivots: THREE.Object3D[],
): THREE.Group {
  const tsukubai = new THREE.Group();
  tsukubai.name = 'HeroTsukubaiShishiOdoshi';
  tsukubai.position.set(x, y, z);
  tsukubai.rotation.y = rotY;

  const bed = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.48, 0.12, 16), mats.moss);
  bed.position.y = 0.06;
  tsukubai.add(bed);

  const rockParts: THREE.BufferGeometry[] = [];
  const mossParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 1.05 + (i % 2) * 0.14;
    const rock = createSculptedRockGeometry(310 + i * 17, 0.28, 0.16, 0.24, 1);
    rock.rotateY(a);
    rock.translate(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    rockParts.push(rock);
    if (i % 2 === 0) {
      const tuft = new THREE.SphereGeometry(0.24, 7, 5);
      tuft.scale(1.25, 0.36, 1.1);
      tuft.translate(Math.cos(a + 0.22) * 0.78, 0.14, Math.sin(a + 0.22) * 0.78);
      mossParts.push(tuft);
    }
  }
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts(rockParts, true), mats.mossyStone));
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts(mossParts, true), mats.moss));

  const basinProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.54, 0.62),
    new THREE.Vector2(0.46, 0.68),
    new THREE.Vector2(0.36, 0.68),
    new THREE.Vector2(0.32, 0.44),
    new THREE.Vector2(0.01, 0.42),
  ];
  const basinMesh = new THREE.Mesh(new THREE.LatheGeometry(basinProfile, 18), mats.granite);
  basinMesh.position.y = 0.08;
  tsukubai.add(basinMesh);

  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(0.35, 18), mats.waterBasin);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 0.66;
  tsukubai.add(waterSurface);

  // Flowing water trickle from kakei spout into basin
  const trickle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.26, 6), mats.waterfallFoam);
  trickle.position.set(-0.10, 0.76, -0.04);
  tsukubai.add(trickle);

  // Bamboo kakei standpipe, spout & twin shishi-odoshi support stakes
  const standPipe = new THREE.CylinderGeometry(0.045, 0.052, 0.96, 10);
  standPipe.translate(-0.56, 0.54, -0.25);
  const spout = new THREE.CylinderGeometry(0.032, 0.034, 0.54, 10);
  spout.rotateZ(-Math.PI / 2 - 0.14);
  spout.rotateY(-0.38);
  spout.translate(-0.34, 0.90, -0.16);

  const stakeL = new THREE.CylinderGeometry(0.025, 0.028, 0.56, 7);
  stakeL.translate(0.68, 0.34, -0.34);
  const stakeR = new THREE.CylinderGeometry(0.025, 0.028, 0.56, 7);
  stakeR.translate(0.68, 0.34, -0.14);
  const axle = new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6);
  axle.rotateX(Math.PI / 2);
  axle.translate(0.68, 0.56, -0.24);
  tsukubai.add(
    new THREE.Mesh(ctx.mergeNormalizedParts([standPipe, spout, stakeL, stakeR, axle], true), mats.bambooCulm),
  );

  // Shishi-odoshi bamboo rocker tube
  const rockerPivot = new THREE.Group();
  rockerPivot.position.set(0.68, 0.56, -0.24);
  const rockerTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.042, 0.78, 9),
    mats.bambooCulm,
  );
  rockerTube.rotation.z = Math.PI / 2 + 0.18;
  rockerPivot.add(rockerTube);
  tsukubai.add(rockerPivot);
  shishiPivots.push(rockerPivot);

  // Resting wooden ladle (Hishaku)
  const ladleHandle = new THREE.CylinderGeometry(0.012, 0.014, 0.65, 6);
  ladleHandle.rotateZ(Math.PI / 2);
  ladleHandle.rotateY(0.45);
  ladleHandle.translate(0.18, 0.78, 0.08);
  const ladleCup = new THREE.CylinderGeometry(0.048, 0.042, 0.075, 10);
  ladleCup.translate(-0.08, 0.78, -0.04);
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts([ladleHandle, ladleCup], true), mats.cedarWood));

  return tsukubai;
}


export /**
 * Builds Landmark (1): Monumental 30m-tall, 39m-crown-spread Ancient Hero Sakura Tree
 * (`AncientHeroSakuraSanctuaryGrounds`) grounded on the sculpted central koi pond island `(0, 0, -24)`,
 * featuring:
 * - Mossy central boulder island + low bamboo/stone border + warm upward spotlight cones
 * - 9 flared buttress roots gripping mossy boulders + twisted fluted trunk + sacred shimenawa rope & white shide
 * - 4 wooden tsue prop crutches supporting long eye-level weeping boughs
 * - 4 branching levels (trunk -> 7 primary -> 21 secondary -> 48 tertiary -> outer twigs)
 * - Layered 3-tone blossom clusters (snow-white, sakura pink, deep rose heart — ZERO solid spheres)
 * - 144 branch-attached Furin wind chimes with cords & tanzaku + 6 hero close-up Furin chimes
 * - Radial 650-petal fallen blossom carpet
 */
function buildMonumentalHeroSakuraIsland(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
  shishiPivots: THREE.Object3D[],
  wishAnchors: THREE.Vector3[],
): { group: THREE.Group; uplightGroup: THREE.Group } {
  const { texPack } = ctx;
  const rand = ctx.createRng(ctx.seed + 2026);
  const group = new THREE.Group();
  group.name = 'AncientHeroSakuraSanctuaryGrounds';

  const treeX = 0;
  const treeZ = -24;
  const islandTopY = ctx.waterLevel + 1.32;

  const applyBarkMossVertexColors = (geo: THREE.BufferGeometry, minY: number, maxY: number): void => {
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const hT = Math.max(0, Math.min(1, (vy - minY) / Math.max(0.1, maxY - minY)));
      const mossNoise = 0.5 + 0.5 * Math.sin(vx * 2.4 + vz * 2.1 + vy * 1.3);
      const mossWeight = (1.0 - hT) * (0.55 + 0.45 * mossNoise);
      colors[i * 3] = 1.0 * (1.0 - mossWeight) + 0.34 * mossWeight;
      colors[i * 3 + 1] = 1.0 * (1.0 - mossWeight) + 0.52 * mossWeight;
      colors[i * 3 + 2] = 1.0 * (1.0 - mossWeight) + 0.28 * mossWeight;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };

  // 1. Sculpted Organic-Contour Central Pond Island (dissolves circular disc edge!)
  const islandGroup = new THREE.Group();
  islandGroup.name = 'HeroSakuraCentralIsland';

  const getIslandContourR = (ang: number): number =>
    10.4 + 0.95 * Math.sin(ang * 3.0 + 0.4) + 0.55 * Math.cos(ang * 5.0 - 1.1);

  const getIslandSurfaceY = (r: number, ang = 0): number => {
    const edgeR = getIslandContourR(ang);
    const t = Math.min(1, r / edgeR);
    return islandTopY + (1.0 - t * t) * 0.44 - Math.pow(t, 4.0) * 0.32;
  };

  // Submerged & shoreline irregular rocky base
  const baseGeo = new THREE.CylinderGeometry(10.0, 12.8, 3.2, 36, 3);
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const contourScale = getIslandContourR(ang) / 10.4;
    const rockNoise = 1.0 + 0.08 * Math.sin(ang * 7.0 + vy * 1.4);
    bPos.setX(i, vx * contourScale * rockNoise);
    bPos.setZ(i, vz * contourScale * rockNoise);
  }
  baseGeo.computeVertexNormals();
  const islandBase = new THREE.Mesh(baseGeo, mats.mossyStone);
  islandBase.position.set(treeX, islandTopY - 1.68, treeZ);
  islandBase.receiveShadow = !ctx.headless;
  islandGroup.add(islandBase);

  // Organic lobed mossy earth mound tapering gracefully down into boulder ledges
  const moundGeo = new THREE.CylinderGeometry(10.2, 11.4, 0.55, 42, 6);
  const mPos = moundGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const vx = mPos.getX(i);
    const vy = mPos.getY(i);
    const vz = mPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const contourScale = getIslandContourR(ang) / 10.4;
    const sx = vx * contourScale;
    const sz = vz * contourScale;
    const r = Math.hypot(sx, sz);
    mPos.setX(i, sx);
    mPos.setZ(i, sz);
    if (vy > 0) {
      const bump = Math.sin(sx * 0.85 + sz * 0.65) * 0.07 + Math.cos(sx * 1.5 - sz * 1.2) * 0.045;
      mPos.setY(i, getIslandSurfaceY(r, ang) - islandTopY + bump);
    } else {
      mPos.setY(i, -0.58);
    }
  }
  moundGeo.computeVertexNormals();
  const islandCrown = new THREE.Mesh(moundGeo, mats.moss);
  islandCrown.position.set(treeX, islandTopY, treeZ);
  islandCrown.receiveShadow = !ctx.headless;
  islandGroup.add(islandCrown);

  // 42 Sculpted mossy boulder ledges dissolving the shoreline & cradling roots
  const islandBoulderParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 42; b++) {
    const a = (b / 42) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const isInner = b % 4 === 0;
    const contourR = getIslandContourR(a);
    const r = isInner ? 2.6 + rand() * 1.6 : contourR - 0.9 + rand() * 1.85;
    const bx = treeX + Math.cos(a) * r;
    const bz = treeZ + Math.sin(a) * r;
    // Leave south bridge landing clear
    if (!isInner && bz > treeZ + 6.8 && Math.abs(bx - treeX) < 3.4) continue;
    const rock = createSculptedRockGeometry(
      700 + b * 23,
      isInner ? 0.85 + rand() * 0.5 : 1.15 + rand() * 1.05,
      isInner ? 0.55 + rand() * 0.35 : 0.62 + rand() * 0.58,
      isInner ? 0.8 + rand() * 0.45 : 1.05 + rand() * 0.95,
      2,
    );
    rock.rotateY(rand() * Math.PI * 2);
    rock.translate(bx, isInner ? islandTopY + 0.24 : ctx.waterLevel + 0.34 + (b % 3) * 0.16, bz);
    islandBoulderParts.push(rock);
  }
  const islandBouldersMesh = new THREE.Mesh(
    ctx.mergeNormalizedParts(islandBoulderParts, true),
    mats.mossyStone,
  );
  islandBouldersMesh.receiveShadow = !ctx.headless;
  islandGroup.add(islandBouldersMesh);

  // Overhanging island edge grass & fern tufts spilling softly over the boulder ledges
  const islandTuftGeo = ctx.createBotanicalCanopyCardClusterGeometry(1.55, 0.72, 0.24);
  const islandTuftMat = new THREE.MeshStandardMaterial({
    color: '#4f853c',
    map: texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });
  const islandTuftInst = new THREE.InstancedMesh(islandTuftGeo, islandTuftMat, 56);
  islandTuftInst.name = 'HeroIslandEdgeGrassTufts';
  const tuftDummy = new THREE.Object3D();
  let tPlaced = 0;
  for (let t = 0; t < 72 && tPlaced < 56; t++) {
    const a = (t / 72) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const contourR = getIslandContourR(a);
    const rad = contourR - 1.3 + rand() * 1.25;
    const tx = treeX + Math.cos(a) * rad;
    const tz = treeZ + Math.sin(a) * rad;
    if (tz > treeZ + 6.5 && Math.abs(tx - treeX) < 3.6) continue;
    tuftDummy.position.set(tx, getIslandSurfaceY(rad, a) - 0.06, tz);
    tuftDummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    tuftDummy.scale.setScalar(0.75 + rand() * 0.55);
    tuftDummy.updateMatrix();
    islandTuftInst.setMatrixAt(tPlaced++, tuftDummy.matrix);
  }
  islandTuftInst.count = tPlaced;
  islandTuftInst.matrixAutoUpdate = false;
  islandTuftInst.instanceMatrix.needsUpdate = true;
  islandGroup.add(islandTuftInst);

  // Low woven Kyoto bamboo border fence (Takegaki) around root zone (leaving South bridge entry open)
  const fenceParts: THREE.BufferGeometry[] = [];
  const fenceCount = 24;
  const fenceR = 6.4;
  for (let f = 0; f < fenceCount; f++) {
    const a = (f / fenceCount) * Math.PI * 2;
    // Leave wide south entry opening (z > treeZ + 4.5, |x| < 2.8) for Taiko-bashi bridge walkway
    const fx = treeX + Math.cos(a) * fenceR;
    const fz = treeZ + Math.sin(a) * fenceR;
    if (fz > treeZ + 4.0 && Math.abs(fx - treeX) < 3.0) continue;

    const post = new THREE.CylinderGeometry(0.055, 0.065, 0.92, 7);
    post.translate(fx, islandTopY + 0.42, fz);
    fenceParts.push(post);

    const nextA = ((f + 1) / fenceCount) * Math.PI * 2;
    const nfx = treeX + Math.cos(nextA) * fenceR;
    const nfz = treeZ + Math.sin(nextA) * fenceR;
    if (nfz > treeZ + 4.0 && Math.abs(nfx - treeX) < 3.0) continue;

    const segLen = Math.hypot(nfx - fx, nfz - fz);
    const mx = (fx + nfx) * 0.5;
    const mz = (fz + nfz) * 0.5;
    const ang = Math.atan2(nfx - fx, nfz - fz);
    for (const ry of [0.30, 0.68]) {
      const rail = new THREE.CylinderGeometry(0.036, 0.036, segLen, 6);
      rail.rotateX(Math.PI / 2);
      rail.rotateY(ang);
      rail.translate(mx, islandTopY + ry, mz);
      fenceParts.push(rail);
    }
  }
  islandGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(fenceParts, true), mats.bambooCulm));
  group.add(islandGroup);

  // 2. Monumental 30m-tall, 39m-spread Twisted Ancient Hero Sakura Tree (4+ Branching Levels)
  const treeGroup = new THREE.Group();
  treeGroup.name = 'MonumentalHeroSakuraTree';
  const woodParts: THREE.BufferGeometry[] = [];
  const rootY = islandTopY + 0.15;

  // Level 0a: 9 massive gnarled buttress roots radiating & gripping mossy boulders
  for (let r = 0; r < 9; r++) {
    const a = (r / 9) * Math.PI * 2 + 0.15;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(treeX + Math.cos(a) * 0.85, rootY + 2.4, treeZ + Math.sin(a) * 0.85),
      new THREE.Vector3(treeX + Math.cos(a + 0.14) * 2.15, rootY + 1.05, treeZ + Math.sin(a + 0.14) * 2.15),
      new THREE.Vector3(treeX + Math.cos(a - 0.08) * 3.85, rootY + 0.25, treeZ + Math.sin(a - 0.08) * 3.85),
      new THREE.Vector3(treeX + Math.cos(a + 0.04) * 5.2, rootY - 0.22, treeZ + Math.sin(a + 0.04) * 5.2),
    ]);
    woodParts.push(createTaperedBarkTubeGeometry(rootCurve, 14, 0.62, 0.12, 8, 0.06, 4));
  }

  // Level 0b: Monumental twisted fluted ancient trunk rising to y ≈ 11.2m
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(treeX, rootY - 0.2, treeZ),
    new THREE.Vector3(treeX - 0.35, rootY + 3.0, treeZ + 0.30),
    new THREE.Vector3(treeX + 0.42, rootY + 6.4, treeZ - 0.25),
    new THREE.Vector3(treeX + 0.15, rootY + 9.6, treeZ - 0.10),
    new THREE.Vector3(treeX - 0.18, rootY + 11.8, treeZ + 0.15),
  ]);
  woodParts.push(createTaperedBarkTubeGeometry(trunkCurve, 26, 1.55, 0.82, 16, 0.16, 7));

  // Sacred coiled Shimenawa hemp rope & 5 white Shide zigzag paper streamers around trunk (y ≈ 3.8m)
  const shimeCenter = trunkCurve.getPointAt(0.32);
  const shimeGroup = new THREE.Group();
  shimeGroup.name = 'HeroSakuraShimenawa';
  const ropeParts: THREE.BufferGeometry[] = [];
  for (let strand = 0; strand < 2; strand++) {
    const torus = new THREE.TorusGeometry(1.42, 0.13, 8, 28);
    torus.rotateX(Math.PI / 2 + (strand === 0 ? 0.05 : -0.05));
    torus.translate(shimeCenter.x, shimeCenter.y + strand * 0.16, shimeCenter.z);
    ropeParts.push(torus);
  }
  shimeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(ropeParts, true), mats.hempRope));

  const shideParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const sa = (s / 5) * Math.PI * 2 + 0.35;
    const sx = shimeCenter.x + Math.cos(sa) * 1.52;
    const sz = shimeCenter.z + Math.sin(sa) * 1.52;
    for (let zf = 0; zf < 3; zf++) {
      const seg = new THREE.PlaneGeometry(0.18, 0.22);
      seg.rotateZ(zf % 2 === 0 ? 0.38 : -0.38);
      seg.rotateY(-sa + Math.PI / 2);
      seg.translate(
        sx + Math.cos(sa) * 0.04,
        shimeCenter.y - 0.18 - zf * 0.19,
        sz + Math.sin(sa) * 0.04,
      );
      shideParts.push(seg);
    }
  }
  shimeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(shideParts, true), mats.shidePaper));
  treeGroup.add(shimeGroup);

  // Level 1 -> Level 2 -> Level 3 -> Level 4 Multi-Tier Spreading & Weeping Limbs (Height ~30m, Crown Span ~39m!)
  const blossomAnchors: Array<{ pos: THREE.Vector3; scale: number; tone: number }> = [];
  const branchChimeAnchors: Array<{ pos: THREE.Vector3; dropLen: number }> = [];
  const tsueParts: THREE.BufferGeometry[] = [];
  const tsueStoneParts: THREE.BufferGeometry[] = [];

  const primaryCount = 7;
  for (let p = 0; p < primaryCount; p++) {
    const az = (p / primaryCount) * Math.PI * 2 + 0.38;
    const isLowWeeping = p === 0 || p === 1 || p === 3 || p === 5;
    const startT = 0.58 + (p % 3) * 0.14;
    const pStart = trunkCurve.getPointAt(startT);

    // Primary limb reaches r = 10..15m, height = 16..24m (or arches outward & dips for low weeping limbs)
    const reach1 = isLowWeeping ? 14.5 : 12.2 + (p % 2) * 2.2;
    const peakY = isLowWeeping ? rootY + 11.2 : rootY + 19.5 + (p % 3) * 2.2;
    const endY = isLowWeeping ? rootY + 6.2 : rootY + 23.2 + (p % 2) * 2.6;

    const pPts = [
      pStart.clone(),
      new THREE.Vector3(
        treeX + Math.cos(az) * (reach1 * 0.38),
        (pStart.y + peakY) * 0.52,
        treeZ + Math.sin(az) * (reach1 * 0.38),
      ),
      new THREE.Vector3(
        treeX + Math.cos(az + 0.12) * (reach1 * 0.72),
        peakY,
        treeZ + Math.sin(az + 0.12) * (reach1 * 0.72),
      ),
      new THREE.Vector3(
        treeX + Math.cos(az - 0.06) * reach1,
        endY,
        treeZ + Math.sin(az - 0.06) * reach1,
      ),
    ];
    const pCurve = new THREE.CatmullRomCurve3(pPts);
    woodParts.push(createTaperedBarkTubeGeometry(pCurve, 18, 0.58, 0.22, 10, 0.04, 5));

    // Angled wooden Tsue prop crutches strictly grounded on dry island boulders (never dropping vertical rods into water!)
    if (isLowWeeping) {
      const propPt = pCurve.getPointAt(0.42);
      const distFromTree = Math.hypot(propPt.x - treeX, propPt.z - treeZ);
      if (distFromTree < 8.4) {
        const angProp = Math.atan2(propPt.z - treeZ, propPt.x - treeX);
        const groundAtProp = getIslandSurfaceY(distFromTree, angProp);
        const spreadX = -Math.sin(az) * 0.44;
        const spreadZ = Math.cos(az) * 0.44;
        const radialOutX = Math.cos(angProp) * 0.65;
        const radialOutZ = Math.sin(angProp) * 0.65;

        for (const sgn of [-1, 1]) {
          const fx = propPt.x + spreadX * sgn + radialOutX;
          const fz = propPt.z + spreadZ * sgn + radialOutZ;
          const legCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(fx, groundAtProp - 0.18, fz),
            new THREE.Vector3(
              propPt.x + spreadX * sgn * 0.35 + radialOutX * 0.45,
              (groundAtProp + propPt.y) * 0.5,
              propPt.z + spreadZ * sgn * 0.35 + radialOutZ * 0.45,
            ),
            new THREE.Vector3(propPt.x + spreadX * sgn * 0.14, propPt.y + 0.12, propPt.z + spreadZ * sgn * 0.14),
          ]);
          tsueParts.push(createTaperedBarkTubeGeometry(legCurve, 6, 0.10, 0.08, 7));

          const pad = new THREE.CylinderGeometry(0.24, 0.32, 0.32, 7);
          pad.translate(fx, groundAtProp - 0.02, fz);
          tsueStoneParts.push(pad);
        }
        const cradleBar = new THREE.BoxGeometry(0.16, 0.12, 0.92);
        cradleBar.rotateY(-az);
        cradleBar.translate(propPt.x, propPt.y - 0.10, propPt.z);
        tsueParts.push(cradleBar);
      }

      // Add low-hanging Furin chimes along the weeping primary limb
      for (let c = 0; c < 6; c++) {
        const ct = 0.36 + (c / 5) * 0.58;
        const cpt = pCurve.getPointAt(ct);
        branchChimeAnchors.push({ pos: cpt, dropLen: 0.48 + (c % 3) * 0.14 });
        if (p === 1 && c < 3) {
          wishAnchors.push(cpt.clone().add(new THREE.Vector3(0, -0.55, 0)));
        }
      }
    }

    // Level 2: 3 secondary limbs per primary limb (21 total)
    for (let s = 0; s < 3; s++) {
      const sBaseT = 0.42 + s * 0.24;
      const sStart = pCurve.getPointAt(sBaseT);
      const sAz = az + (s - 1) * 0.52 + (rand() - 0.5) * 0.18;
      const sLen = isLowWeeping ? 5.6 + rand() * 2.4 : 6.4 + rand() * 2.8;
      const sRise = isLowWeeping ? (s === 2 ? -1.4 : 2.8) : 3.2 + (s === 1 ? 2.8 : 0.8);

      const sEnd = new THREE.Vector3(
        sStart.x + Math.cos(sAz) * sLen,
        Math.max(rootY + 4.4, sStart.y + sRise),
        sStart.z + Math.sin(sAz) * sLen,
      );
      const sMid = sStart.clone().lerp(sEnd, 0.52);
      sMid.y += isLowWeeping ? 1.15 : 1.35;

      const sCurve = new THREE.CatmullRomCurve3([sStart, sMid, sEnd]);
      woodParts.push(createTaperedBarkTubeGeometry(sCurve, 10, 0.22, 0.09, 7));

      // Attach Furin chimes directly to secondary limbs
      for (let sc = 0; sc < 4; sc++) {
        const cpt = sCurve.getPointAt(0.32 + sc * 0.21);
        branchChimeAnchors.push({ pos: cpt, dropLen: 0.42 + (sc % 3) * 0.12 });
      }

      // Level 3: 2-3 tertiary branches per secondary limb (~52 total)
      const tertCount = s === 1 ? 3 : 2;
      for (let t = 0; t < tertCount; t++) {
        const tStart = sCurve.getPointAt(0.46 + (t / tertCount) * 0.48);
        const tAz = sAz + (t - (tertCount - 1) * 0.5) * 0.65;
        const tLen = 3.2 + rand() * 1.9;
        const tEnd = new THREE.Vector3(
          tStart.x + Math.cos(tAz) * tLen,
          Math.max(rootY + 4.1, tStart.y + (isLowWeeping && t === 0 ? -0.4 : 1.4 + rand() * 1.5)),
          tStart.z + Math.sin(tAz) * tLen,
        );
        const tCurve = new THREE.CatmullRomCurve3([
          tStart,
          tStart.clone().lerp(tEnd, 0.5).add(new THREE.Vector3(0, 0.55, 0)),
          tEnd,
        ]);
        woodParts.push(createTaperedBarkTubeGeometry(tCurve, 7, 0.09, 0.032, 6));

        // Level 4: 2 fine blossom twigs per tertiary branch (~104 twigs) + layered 3-tone blossom clusters
        for (let tw = 0; tw < 2; tw++) {
          const twStart = tCurve.getPointAt(0.52 + tw * 0.42);
          const twAz = tAz + (tw === 0 ? -0.45 : 0.45);
          const twEnd = new THREE.Vector3(
            twStart.x + Math.cos(twAz) * (1.8 + rand() * 0.9),
            twStart.y + (rand() - 0.35) * 1.2,
            twStart.z + Math.sin(twAz) * (1.8 + rand() * 0.9),
          );
          const twCurve = new THREE.CatmullRomCurve3([twStart, twEnd]);
          woodParts.push(createTaperedBarkTubeGeometry(twCurve, 4, 0.035, 0.015, 5));

          const pushCanopyAnchor = (pPos: THREE.Vector3, scale: number, tone: number) => {
            // Trim/raise lower frontal canopy cards along the South spawn-to-island sightline
            if (pPos.z > treeZ + 0.5 && Math.abs(pPos.x - treeX) < 10.8 && pPos.y < rootY + 9.2) {
              const lifted = pPos.clone();
              lifted.y = rootY + 9.4 + rand() * 2.2;
              lifted.x += (pPos.x >= treeX ? 1 : -1) * (2.6 + rand() * 1.8);
              blossomAnchors.push({ pos: lifted, scale: scale * 0.92, tone });
              return;
            }
            blossomAnchors.push({ pos: pPos, scale, tone });
          };

          // 3-tone blossom clusters: deep rose heart near branch interior, classic sakura pink mid, snow-white outer tips
          pushCanopyAnchor(twStart.clone(), 1.60 + rand() * 0.50, 2);
          pushCanopyAnchor(twEnd.clone(), 1.85 + rand() * 0.70, tw % 2);
          pushCanopyAnchor(
            twEnd.clone().add(new THREE.Vector3((rand() - 0.5) * 1.6, 0.65 + rand() * 0.7, (rand() - 0.5) * 1.6)),
            1.70 + rand() * 0.60,
            0,
          );

          if (branchChimeAnchors.length < 156 && tw === 1) {
            branchChimeAnchors.push({ pos: twStart.clone(), dropLen: 0.38 + rand() * 0.22 });
          }
        }
      }
    }
  }

  // Tall central upper crown apex limbs reaching 29–31m height
  const apexTrunk = trunkCurve.getPointAt(1.0);
  for (let a = 0; a < 4; a++) {
    const az = (a / 4) * Math.PI * 2 + 0.55;
    const apexCurve = new THREE.CatmullRomCurve3([
      apexTrunk.clone(),
      new THREE.Vector3(treeX + Math.cos(az) * 3.8, rootY + 18.5, treeZ + Math.sin(az) * 3.8),
      new THREE.Vector3(treeX + Math.cos(az + 0.2) * 7.2, rootY + 25.4, treeZ + Math.sin(az + 0.2) * 7.2),
      new THREE.Vector3(treeX + Math.cos(az - 0.1) * 9.8, rootY + 28.8 + (a % 2) * 1.4, treeZ + Math.sin(az - 0.1) * 9.8),
    ]);
    woodParts.push(createTaperedBarkTubeGeometry(apexCurve, 14, 0.44, 0.12, 8));
    for (const tu of [0.45, 0.68, 0.86, 1.0]) {
      const pt = apexCurve.getPointAt(tu);
      blossomAnchors.push({ pos: pt, scale: 2.35 + rand() * 0.65, tone: tu < 0.65 ? 2 : 1 });
      for (let ox = 0; ox < 2; ox++) {
        blossomAnchors.push({
          pos: pt.clone().add(new THREE.Vector3((rand() - 0.5) * 3.2, 0.4 + rand() * 1.2, (rand() - 0.5) * 3.2)),
          scale: 2.15 + rand() * 0.75,
          tone: ox,
        });
      }
    }
  }

  const barkGeo = ctx.mergeNormalizedParts(woodParts, true);
  applyBarkMossVertexColors(barkGeo, rootY - 0.25, rootY + 2.75);
  const barkMesh = new THREE.Mesh(barkGeo, mats.sakuraBark);
  barkMesh.castShadow = !ctx.headless;
  barkMesh.receiveShadow = !ctx.headless;
  treeGroup.add(barkMesh);

  if (tsueParts.length) {
    const tsueMesh = new THREE.Mesh(ctx.mergeNormalizedParts(tsueParts, true), mats.cedarWood);
    tsueMesh.castShadow = !ctx.headless;
    treeGroup.add(tsueMesh);
  }
  if (tsueStoneParts.length) {
    treeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(tsueStoneParts, true), mats.granite));
  }

  // Organic curved/tapered Wisteria (Fuji) blossom raceme clusters draping from outer lateral boughs
  const wisteriaVines: THREE.BufferGeometry[] = [];
  const wisteriaClusterProtoParts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 5; f++) {
    const fy = -0.25 - f * 0.24;
    const fRad = 0.28 * (1.0 - f * 0.17);
    const tier = new THREE.ConeGeometry(fRad, 0.42, 7);
    tier.rotateX(Math.PI);
    tier.translate(Math.sin(f * 1.7) * 0.03, fy, Math.cos(f * 1.3) * 0.03);
    wisteriaClusterProtoParts.push(tier);
  }
  const wisteriaRacemeGeo = ctx.mergeNormalizedParts(wisteriaClusterProtoParts, true);
  const wisteriaMats: THREE.Matrix4[] = [];
  const wisteriaColors: THREE.Color[] = [];
  const wisteriaPalette = [
    new THREE.Color('#d8b8f4'),
    new THREE.Color('#f0c8ea'),
    new THREE.Color('#c49ef0'),
  ];
  const wDummy = new THREE.Object3D();
  for (let w = 0; w < 18; w++) {
    const ang = (w / 18) * Math.PI * 2 + 0.25;
    // Keep south center bridge sightline (x near 0, z > treeZ + 2) open
    if (Math.sin(ang) > 0.35 && Math.abs(Math.cos(ang)) < 0.55) continue;
    const rad = 8.2 + (w % 3) * 2.1;
    const wx = treeX + Math.cos(ang) * rad;
    const wz = treeZ + Math.sin(ang) * rad;
    const wy = rootY + 6.4 + (w % 4) * 1.1;
    const vineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wx - Math.cos(ang) * 0.8, wy + 0.85, wz - Math.sin(ang) * 0.8),
      new THREE.Vector3(wx, wy + 0.15, wz),
      new THREE.Vector3(wx + Math.cos(ang) * 0.25, wy - 0.95, wz + Math.sin(ang) * 0.25),
    ]);
    wisteriaVines.push(createTaperedBarkTubeGeometry(vineCurve, 6, 0.045, 0.014, 5));

    for (let r = 0; r < 2; r++) {
      wDummy.position.set(wx + (r - 0.5) * 0.42, wy - 0.2 - r * 0.25, wz + (r - 0.5) * 0.35);
      wDummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      wDummy.scale.set(0.85 + rand() * 0.35, 1.05 + rand() * 0.45, 0.85 + rand() * 0.35);
      wDummy.updateMatrix();
      wisteriaMats.push(wDummy.matrix.clone());
      wisteriaColors.push(wisteriaPalette[(w + r) % wisteriaPalette.length]);
    }
  }
  if (wisteriaVines.length > 0) {
    const vineGeo = ctx.mergeNormalizedParts(wisteriaVines, true);
    applyBarkMossVertexColors(vineGeo, 999, 1000);
    treeGroup.add(new THREE.Mesh(vineGeo, mats.sakuraBark));
  }
  if (wisteriaMats.length > 0) {
    const wisteriaInst = new THREE.InstancedMesh(wisteriaRacemeGeo, mats.wisteriaBlossom, wisteriaMats.length);
    wisteriaInst.name = 'HeroSakuraWisteriaClusters';
    for (let i = 0; i < wisteriaMats.length; i++) {
      wisteriaInst.setMatrixAt(i, wisteriaMats[i]);
      wisteriaInst.setColorAt(i, wisteriaColors[i]);
    }
    wisteriaInst.matrixAutoUpdate = false;
    wisteriaInst.instanceMatrix.needsUpdate = true;
    if (wisteriaInst.instanceColor) wisteriaInst.instanceColor.needsUpdate = true;
    treeGroup.add(wisteriaInst);
  }

  // 3. Layered 3-Tone Sakura Blossom Canopy (InstancedMesh — ZERO solid spheres!)
  const crownSprayGeo = ctx.createBotanicalCanopyCardClusterGeometry(3.15, 2.25, 0);
  const crownInst = new THREE.InstancedMesh(crownSprayGeo, mats.sakuraBlossom, blossomAnchors.length);
  crownInst.name = 'HeroSakuraCanopyBlossoms';
  const threeToneSakura = [
    new THREE.Color('#fff5f8'), // Snow white-pink outer highlights
    new THREE.Color('#ffc9dd'), // Classic sakura blush pink
    new THREE.Color('#f08aae'), // Deep rose blossom heart
  ];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < blossomAnchors.length; i++) {
    const a = blossomAnchors[i];
    dummy.position.copy(a.pos);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    dummy.scale.setScalar(a.scale);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    crownInst.setColorAt(i, threeToneSakura[a.tone % 3]);
  }
  crownInst.matrixAutoUpdate = false;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  treeGroup.add(crownInst);

  // 4. ≥ 120 Branch-Attached Furin Wind Chimes with Visible Cords & Swaying Tanzaku Strips
  const chimeCount = Math.max(128, Math.min(156, branchChimeAnchors.length));
  const chimeBellMatrices: THREE.Matrix4[] = [];
  const chimeCordParts: THREE.BufferGeometry[] = [];
  const furinColors = [
    new THREE.Color('#ffbfd4'),
    new THREE.Color('#a8e4ee'),
    new THREE.Color('#fce28c'),
    new THREE.Color('#f688a8'),
    new THREE.Color('#80d4c4'),
    new THREE.Color('#ffffff'),
  ];

  const heroFurinGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    bumpMap: texPack.furinIron.bumpMap,
    bumpScale: 0.015,
    metalness: 0.25,
    roughness: 0.14,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 1.75,
  });
  const heroTanzakuMat = new THREE.MeshStandardMaterial({
    map: texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });

  const branchFurinBellInst = new THREE.InstancedMesh(
    ctx.createFurinBellGeometry('dome'),
    heroFurinGlassMat,
    chimeCount,
  );
  branchFurinBellInst.name = 'HeroSakuraBranchFurinBells';
  const branchFurinRibbonInst = new THREE.InstancedMesh(
    ctx.createFurinRibbonGeometry(),
    heroTanzakuMat,
    chimeCount,
  );
  branchFurinRibbonInst.name = 'HeroSakuraBranchFurinRibbons';

  for (let i = 0; i < chimeCount; i++) {
    const ch = branchChimeAnchors[i % branchChimeAnchors.length];
    const cord = new THREE.CylinderGeometry(0.008, 0.008, ch.dropLen, 5);
    cord.translate(ch.pos.x, ch.pos.y - ch.dropLen * 0.5, ch.pos.z);
    chimeCordParts.push(cord);

    dummy.position.set(ch.pos.x, ch.pos.y - ch.dropLen, ch.pos.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.45);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();
    chimeBellMatrices.push(mat);
    branchFurinBellInst.setMatrixAt(i, mat);
    branchFurinBellInst.setColorAt(i, furinColors[i % furinColors.length]);
    branchFurinRibbonInst.setMatrixAt(i, mat);
    branchFurinRibbonInst.setColorAt(i, furinColors[(i + 2) % furinColors.length]);
  }
  branchFurinBellInst.instanceMatrix.needsUpdate = true;
  if (branchFurinBellInst.instanceColor) branchFurinBellInst.instanceColor.needsUpdate = true;
  branchFurinRibbonInst.instanceMatrix.needsUpdate = true;
  if (branchFurinRibbonInst.instanceColor) branchFurinRibbonInst.instanceColor.needsUpdate = true;
  treeGroup.add(
    new THREE.Mesh(ctx.mergeNormalizedParts(chimeCordParts, false), mats.cord),
    branchFurinBellInst,
    branchFurinRibbonInst,
  );
  ctx.registerChimeSway(branchFurinBellInst, chimeBellMatrices, 0.09, 0.4, treeX, treeZ, 360);
  ctx.registerChimeSway(branchFurinRibbonInst, chimeBellMatrices, 0.22, 0.4, treeX, treeZ, 360);

  // 6 Signature Hero Showcase Cast-Iron & Ceramic Furin Bells on right-front weeping bough (keeps shimenawa view clear!)
  const showcaseBoughCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(treeX + 0.6, rootY + 5.9, treeZ + 1.8),
    new THREE.Vector3(treeX + 2.8, rootY + 5.1, treeZ + 5.2),
    new THREE.Vector3(treeX + 4.9, rootY + 4.7, treeZ + 7.6),
    new THREE.Vector3(treeX + 7.1, rootY + 4.9, treeZ + 8.4),
  ]);
  const showcaseBarkGeo = createTaperedBarkTubeGeometry(showcaseBoughCurve, 18, 0.22, 0.045, 9);
  applyBarkMossVertexColors(showcaseBarkGeo, 999, 1000);
  const showcaseBark = new THREE.Mesh(showcaseBarkGeo, mats.sakuraBark);
  showcaseBark.castShadow = !ctx.headless;
  treeGroup.add(showcaseBark);

  const showcaseSpecs: Array<{
    t: number;
    dropLen: number;
    variant: FurinBellVariant;
    color: string;
    ribbonTex: THREE.DataTexture;
  }> = [
    { t: 0.36, dropLen: 0.56, variant: 'dome', color: '#f3d248', ribbonTex: texPack.tanzakuPink },
    { t: 0.48, dropLen: 0.48, variant: 'ribbed', color: '#5b2d19', ribbonTex: texPack.tanzakuBlack },
    { t: 0.60, dropLen: 0.44, variant: 'pinecone', color: '#1b6d42', ribbonTex: texPack.tanzakuBlack },
    { t: 0.72, dropLen: 0.50, variant: 'dome', color: '#49291d', ribbonTex: texPack.tanzakuBlack },
    { t: 0.83, dropLen: 0.42, variant: 'cone', color: '#2b6b88', ribbonTex: texPack.tanzakuNight },
    { t: 0.94, dropLen: 0.46, variant: 'bowl', color: '#182848', ribbonTex: texPack.tanzakuPink },
  ];
  const showcaseRibbonGeo = ctx.createFurinRibbonGeometry();
  showcaseSpecs.forEach((spec, idx) => {
    const anchor = showcaseBoughCurve.getPointAt(spec.t);
    wishAnchors.push(anchor.clone().add(new THREE.Vector3(0, -0.45, 0)));

    const pivot = new THREE.Group();
    pivot.name = `HeroShowcaseFurin_${idx + 1}`;
    pivot.position.set(anchor.x, anchor.y - 0.02, anchor.z);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, spec.dropLen, 6),
      mats.cord,
    );
    cord.position.y = -spec.dropLen * 0.5;
    pivot.add(cord);

    const bellMat = new THREE.MeshStandardMaterial({
      color: idx === 0 ? '#ffffff' : spec.color,
      ...(idx === 0 ? { map: texPack.yellowCeramicMap } : {}),
      bumpMap: texPack.furinIron.bumpMap,
      bumpScale: 0.045,
      roughnessMap: texPack.furinIron.roughnessMap,
      metalness: 0.42,
      roughness: 0.24,
      envMapIntensity: 1.35,
    });
    const bellMesh = new THREE.Mesh(ctx.createFurinBellGeometry(spec.variant), bellMat);
    bellMesh.position.y = -spec.dropLen - 0.06;
    bellMesh.scale.setScalar(1.48);
    pivot.add(bellMesh);

    const ribbonMesh = new THREE.Mesh(
      showcaseRibbonGeo,
      new THREE.MeshStandardMaterial({
        map: spec.ribbonTex,
        side: THREE.DoubleSide,
        roughness: 0.62,
      }),
    );
    ribbonMesh.position.y = -spec.dropLen - 0.12;
    ribbonMesh.scale.setScalar(1.38);
    pivot.add(ribbonMesh);

    treeGroup.add(pivot);
    heroAnimatedPivots.push({ pivot, phase: idx * 0.95, amp: 0.088 });
  });

  group.add(treeGroup);

  // 5. Radial Fallen-Petal Carpet underneath the 39m Crown + Forecourt Flagstone Petals & Moss Tufts
  const petalCount = 920;
  const petalGeo = new THREE.PlaneGeometry(0.105, 0.075);
  petalGeo.rotateX(-Math.PI / 2);
  const petalInst = new THREE.InstancedMesh(
    petalGeo,
    new THREE.MeshStandardMaterial({
      color: '#ffd6e8',
      emissive: '#421628',
      emissiveIntensity: 0.12,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
    petalCount,
  );
  petalInst.name = 'HeroSakuraFallenPetals';
  for (let i = 0; i < petalCount; i++) {
    let px = 0;
    let py = 0;
    let pz = 0;
    if (i < 650) {
      const a = rand() * Math.PI * 2;
      const rad = i < 450 ? 1.5 + Math.pow(rand(), 1.35) * 7.8 : 10.2 + rand() * 11.5;
      px = treeX + Math.cos(a) * rad;
      pz = treeZ + Math.sin(a) * rad;
      py = rad < 9.5 ? getIslandSurfaceY(rad, a) + 0.08 : ctx.waterLevel + 0.04;
    } else {
      // Scattered fallen sakura petals across forecourt cobblestones (z = 16..42, x = -13..13)
      px = (rand() - 0.5) * 26.0;
      pz = 16.0 + rand() * 26.0;
      py = ctx.getHeight(px, pz) + 0.025;
    }
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.72);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
  }
  petalInst.matrixAutoUpdate = false;
  petalInst.instanceMatrix.needsUpdate = true;
  group.add(petalInst);

  // Small organic moss tufts nestled strictly outside the forecourt cobble curbs along garden lawn borders
  const curbTuftGeo = ctx.createBotanicalCanopyCardClusterGeometry(0.64, 0.28, 0.10);
  const curbTuftMat = new THREE.MeshStandardMaterial({
    color: '#487d38',
    map: texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.86,
  });
  const curbTuftInst = new THREE.InstancedMesh(curbTuftGeo, curbTuftMat, 36);
  curbTuftInst.name = 'ForecourtCurbMossTufts';
  for (let i = 0; i < 36; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (12.2 + rand() * 3.8);
    const tz = 16.5 + rand() * 23.0;
    const ty = ctx.getHeight(tx, tz);
    dummy.position.set(tx, ty - 0.02, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.55 + rand() * 0.55);
    dummy.updateMatrix();
    curbTuftInst.setMatrixAt(i, dummy.matrix);
  }
  curbTuftInst.matrixAutoUpdate = false;
  curbTuftInst.instanceMatrix.needsUpdate = true;
  group.add(curbTuftInst);

  // 6. Ground-Mounted Basalt Uplight Fixtures + Soft Radial Night Glow Halos (ZERO hard opaque cones!)
  const lampHousingParts: THREE.BufferGeometry[] = [];
  const uplightGroup = new THREE.Group();
  uplightGroup.name = 'HeroSakuraUplights';
  const softHaloMat = new THREE.MeshBasicMaterial({
    map: texPack.sunGlowSprite,
    color: '#ffbe70',
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (let u = 0; u < 6; u++) {
    const a = (u / 6) * Math.PI * 2 + 0.4;
    const ux = treeX + Math.cos(a) * 5.2;
    const uz = treeZ + Math.sin(a) * 5.2;
    const uy = getIslandSurfaceY(5.2, a);
    const housing = new THREE.CylinderGeometry(0.20, 0.26, 0.32, 8);
    housing.translate(ux, uy + 0.14, uz);
    lampHousingParts.push(housing);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), mats.lanternGlow);
    bulb.rotation.x = -Math.PI / 2;
    bulb.position.set(ux, uy + 0.31, uz);
    islandGroup.add(bulb);

    // Ultra-soft radial halo sprite (toggled visible in night mode only; never washes out sunset bark!)
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), softHaloMat);
    halo.position.set(ux, uy + 1.35, uz);
    halo.rotation.y = a + Math.PI / 2;
    uplightGroup.add(halo);
  }
  islandGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(lampHousingParts, true), mats.darkBasalt));
  uplightGroup.visible = false;
  group.add(uplightGroup);

  // 7. Carved Japanese Granite Pillars, Inscribed Steles, 5-Part Stone Tōrō Lanterns, Bridge Approach & Contact AO
  const graniteParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const basaltParts: THREE.BufferGeometry[] = [];
  const toroGlows: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const aoDiscGeo = new THREE.PlaneGeometry(1, 1);
  aoDiscGeo.rotateX(-Math.PI / 2);
  const aoMatrices: THREE.Matrix4[] = [];
  const pushAo = (ax: number, ay: number, az: number, radius: number) => {
    dummy.position.set(ax, ay + 0.018, az);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(radius * 2, 1, radius * 2);
    dummy.updateMatrix();
    aoMatrices.push(dummy.matrix.clone());
  };

  // Stone-paved stepped bridge approach apron & flanking granite curbs on the near bank (z = 16.5..27)
  for (let st = 0; st < 4; st++) {
    const az = 16.8 + st * 2.1;
    const ay = ctx.getHeight(0, az);
    const slab = new THREE.BoxGeometry(5.6 + st * 0.35, 0.14, 1.75);
    slab.translate(0, ay + 0.04, az);
    graniteParts.push(slab);
  }
  for (const sx of [-3.3, 3.3]) {
    const curb = new THREE.BoxGeometry(0.42, 0.24, 11.5);
    curb.translate(sx, ctx.getHeight(sx, 22.0) + 0.10, 22.0);
    graniteParts.push(curb);
  }

  // Flanking carved granite pillars widened slightly so Mirror Pond & floating lanterns frame cleanly beside bridge arch
  const pillarCoords: Array<[number, number, number]> = [
    [-8.4, 20.5, 4.0],
    [8.4, 20.5, 4.0],
    [-8.0, 28.5, 4.0],
    [8.0, 28.5, 4.0],
  ];
  for (const [px, pz, ph] of pillarCoords) {
    const py = ctx.getHeight(px, pz);
    appendCarvedGranitePillarParts(graniteParts, goldParts, px, py, pz, ph, 0.30);
    pushAo(px, py, pz, 1.45);
  }

  // 12 Five-part stone Tōrō lanterns along near bridge bank, approach, island shore & pond promenade
  const toroCoords: Array<[number, number, number, number?]> = [
    [-3.8, 16.8, 1.02],
    [3.8, 16.8, 1.02],
    [-4.2, 20.2, 0.96],
    [4.2, 20.2, 0.96],
    [-4.6, 30.0, 0.95],
    [4.6, 30.0, 0.95],
    [-16.5, 13.5, 0.95],
    [16.5, 13.5, 0.95],
    [-39.5, -24.0, 1.0],
    [39.5, -24.0, 1.0],
    [-5.8, -16.2, 0.92, islandTopY + 0.04],
    [5.8, -16.2, 0.92, islandTopY + 0.04],
  ];
  for (const [lx, lz, ls, yOverride] of toroCoords) {
    const ly = yOverride ?? ctx.getHeight(lx, lz);
    appendToroLanternParts(graniteParts, basaltParts, toroGlows, lx, ly, lz, ls);
    pushAo(lx, ly, lz, 1.38 * ls);
  }

  const graniteMesh = new THREE.Mesh(ctx.mergeNormalizedParts(graniteParts, true), mats.granite);
  graniteMesh.castShadow = !ctx.headless;
  graniteMesh.receiveShadow = !ctx.headless;
  group.add(graniteMesh);
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
  if (basaltParts.length > 0) {
    const basaltMesh = new THREE.Mesh(ctx.mergeNormalizedParts(basaltParts, true), mats.darkBasalt);
    basaltMesh.castShadow = !ctx.headless;
    basaltMesh.receiveShadow = !ctx.headless;
    group.add(basaltMesh);
  }

  const toroGlowGroup = new THREE.Group();
  toroGlowGroup.name = 'HeroSanctuaryToroLanternGlows';
  for (const g of toroGlows) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(g.sx, g.sy, g.sz), mats.lanternGlow);
    glow.position.set(g.x, g.y, g.z);
    toroGlowGroup.add(glow);
  }
  group.add(toroGlowGroup);

  // Two Inscribed Memorial Steles + contact AO (shifted slightly outward so pond corridor opens cleanly)
  for (const [sx, sz, sRot] of [
    [10.8, 22.5, -0.45],
    [-10.8, 22.5, 0.45],
  ] as Array<[number, number, number]>) {
    const sy = ctx.getHeight(sx, sz);
    const stele = buildInscribedStele(ctx, mats, sx, sy, sz, sRot);
    stele.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        (c as THREE.Mesh).castShadow = !ctx.headless;
      }
    });
    group.add(stele);
    pushAo(sx, sy, sz, 1.55);
  }

  if (aoMatrices.length > 0) {
    const aoInst = new THREE.InstancedMesh(aoDiscGeo, mats.contactShadow, aoMatrices.length);
    aoInst.name = 'HeroForecourtContactAO';
    for (let i = 0; i < aoMatrices.length; i++) aoInst.setMatrixAt(i, aoMatrices[i]);
    aoInst.matrixAutoUpdate = false;
    aoInst.instanceMatrix.needsUpdate = true;
    group.add(aoInst);
  }

  // Two Tsukubai Water Basins + Shishi-odoshi (one on pond shore, one on Hero Sakura island)
  group.add(buildTsukubaiWithShishiOdoshi(ctx, mats, -8.5, ctx.getHeight(-8.5, 16.5), 16.5, 0.5, shishiPivots));
  group.add(buildTsukubaiWithShishiOdoshi(ctx, mats, 4.8, islandTopY + 0.05, -19.5, -0.9, shishiPivots));

  return { group, uplightGroup };
}
