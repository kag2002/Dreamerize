import * as THREE from 'three';
import {
  VietnamBuilderContext,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts,
  createGableRoofGeometry,
  createHueImperialHipRoofGeometry,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createRibbedLanternShellGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  mergeNormalized,
  mulberry32
} from './vietnamGeometryHelpers';
import { createAncientStoneLanternParts } from './vietnamMotifHelpers';
import {
  LivingBoidsHandle,
  createLivingBoidsSystem
} from '../shaders/livingNatureSystem';
import { getVietnamHeritageHeight } from '../shaders/vietnamHeritageShader';

export interface VietnamWorldCraftResult {
  group: THREE.Group;
  boidsHandles: LivingBoidsHandle[];
  extraDisposables: Array<{ dispose: () => void }>;
}

const WATER_Y = 0.0;

function colorizeGeo(geo: THREE.BufferGeometry, hex: THREE.ColorRepresentation): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  if (!pos) return geo;
  const col = new THREE.Color(hex);
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function addBoxPart(
  arr: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0,
  colorHex?: THREE.ColorRepresentation
): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  if (colorHex !== undefined) colorizeGeo(g, colorHex);
  arr.push(g);
}

function addCylPart(
  arr: THREE.BufferGeometry[],
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0,
  colorHex?: THREE.ColorRepresentation
): void {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  if (colorHex !== undefined) colorizeGeo(g, colorHex);
  arr.push(g);
}

function makeMergedMesh(
  name: string,
  parts: THREE.BufferGeometry[],
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true
): THREE.Mesh | null {
  if (parts.length === 0) return null;
  const merged = mergeNormalized(parts);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/** Superellipse distance metric matching vietnamHeritageShader.ts Hồ Hoàn Kiếm */
function getHoanKiemLakeR(x: number, z: number): number {
  const dx = Math.abs(x - 62.0) / 40.0;
  const dz = Math.abs(z - 22.0) / 40.0;
  return Math.pow(Math.pow(dx, 3.2) + Math.pow(dz, 3.2), 1.0 / 3.2);
}

/** Point on the Hồ Hoàn Kiếm superellipse boundary scaled by rScale */
function hoanKiemBoundaryPoint(theta: number, rScale: number): { x: number; z: number } {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const norm = Math.pow(
    Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(s), 3.2),
    1.0 / 3.2
  );
  const radius = (40.0 * rScale) / Math.max(norm, 1e-4);
  return {
    x: 62.0 + c * radius,
    z: 22.0 + s * radius
  };
}

/**
 * Builds curated creative world-craft upgrades across Spawn/Văn Miếu, Hồ Hoàn Kiếm,
 * the East-shore Old Quarter, and Sông Hoài water reflections.
 */
export function buildVietnamWorldCraftUpgrades(
  ctx: VietnamBuilderContext,
  incenseSources: Array<{ x: number; y: number; z: number; scale?: number }>,
  protectedMaterials: Set<THREE.Material>
): VietnamWorldCraftResult {
  const group = new THREE.Group();
  group.name = 'VietnamWorldCraftUpgrades';

  const boidsHandles: LivingBoidsHandle[] = [];
  const extraDisposables: Array<{ dispose: () => void }> = [];

  const stoneParts: THREE.BufferGeometry[] = [];
  const graniteParts: THREE.BufferGeometry[] = [];
  const plasterParts: THREE.BufferGeometry[] = [];
  const ochreParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const darkWoodParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const darkRoofParts: THREE.BufferGeometry[] = [];
  const lanternSilkParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const foliageBarkParts: THREE.BufferGeometry[] = [];
  const foliageLeafParts: THREE.BufferGeometry[] = [];
  const paintedFacadeParts: THREE.BufferGeometry[] = [];
  const shoreLotusParts: THREE.BufferGeometry[] = [];
  const glowPoolParts: THREE.BufferGeometry[] = [];

  const coloredMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      roughnessMap: ctx.pbr.timber.roughnessMap,
      roughness: 0.80,
      metalness: 0.04
    }) ??
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughnessMap: ctx.pbr.timber.roughnessMap,
      roughness: 0.80,
      metalness: 0.04
    });

  const leafAtlasMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.02,
      side: THREE.DoubleSide
    }) ??
    new THREE.MeshStandardMaterial({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.76,
      side: THREE.DoubleSide
    });

  const paintedMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      roughnessMap: ctx.pbr.plaster.roughnessMap,
      roughness: 0.76,
      metalness: 0.04
    }) ??
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughnessMap: ctx.pbr.plaster.roughnessMap,
      roughness: 0.76,
      metalness: 0.04
    });

  const silkCoreMat = ctx.materials.lanternCore ?? ctx.materials.lanternSilk;
  const silkLanternMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughnessMap: ctx.pbr.plaster.roughnessMap,
    emissive: '#ff6418',
    emissiveIntensity: 1.08,
    roughness: 0.34,
    metalness: 0.04
  });
  silkLanternMat.userData.noDedupe = true;
  silkLanternMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vSilkLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vSilkLocalPos = position;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vSilkLocalPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float ribAngle = abs(sin(atan(vSilkLocalPos.z, vSilkLocalPos.x) * 8.0));
         float ribRing = abs(sin(vSilkLocalPos.y * 24.0));
         float ribMask = (0.70 + 0.30 * ribAngle) * (0.76 + 0.24 * pow(ribRing, 0.7));
         float viewFacing = pow(clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 1.35);
         vec3 filamentCore = vec3(1.15, 0.78, 0.28) * viewFacing * 0.85;
         totalEmissiveRadiance = totalEmissiveRadiance * ribMask + filamentCore;`
      );
  };
  ctx.extraMaterials.push(silkLanternMat);
  protectedMaterials.add(silkLanternMat);

  // ==========================================================================
  // 1. SPAWN INSTANT-HIT WELCOME PORTAL, GARLAND, INCENSE & BOLLARDS (Thần Đạo)
  // ==========================================================================
  const portalZ = 50.2;
  const portalHalfSpan = 4.55;
  for (const side of [-1, 1]) {
    const px = side * portalHalfSpan;
    const py = getVietnamHeritageHeight(px, portalZ);
    // Stepped granite & limestone plinths rooted below grade
    addBoxPart(graniteParts, 1.48, 0.72, 1.48, px, py + 0.12, portalZ);
    addBoxPart(stoneParts, 1.18, 0.36, 1.18, px, py + 0.64, portalZ);
    // Carved plaster pier shaft with recessed crimson calligraphy panels
    addBoxPart(plasterParts, 0.76, 3.85, 0.76, px, py + 2.74, portalZ);
    addBoxPart(crimsonParts, 0.80, 2.35, 0.36, px, py + 2.74, portalZ);
    addBoxPart(goldParts, 0.82, 0.14, 0.42, px, py + 4.52, portalZ);
    // Curved ceremonial canopy cap & Nghê/Lotus finial at y ~ 5.3m
    const cap = createVietnameseCurvedRoofGeometry(1.32, 1.32, 0.45, 0.45, 0.48, 0.14);
    cap.translate(px, py + 4.66, portalZ);
    roofParts.push(cap);
    stoneParts.push(...createLotusFinialParts(px, py + 5.14, portalZ, 0.82));

    // Inward-facing bracket arm & glowing welcome lantern well clear of center sightline
    const armX = px - side * 0.62;
    addBoxPart(crimsonParts, 0.92, 0.12, 0.12, armX, py + 4.18, portalZ);
    const lShell = createRibbedLanternShellGeometry(0.24, 0.46, 8, 5, 'pumpkin');
    lShell.translate(px - side * 0.96, py + 3.74, portalZ);
    lanternSilkParts.push(colorizeGeo(lShell, '#e8382c'));
    const lCore = createLanternCoreGeometry(0.24, 0.46);
    lCore.translate(px - side * 0.96, py + 3.74, portalZ);
    lanternCoreParts.push(lCore);
    const lCap = createLanternCapGeometry(0.24, 0.46, true);
    lCap.translate(px - side * 0.96, py + 3.74, portalZ);
    goldParts.push(lCap);
    const portalPool = new THREE.PlaneGeometry(7.2, 7.2);
    portalPool.rotateX(-Math.PI * 0.5);
    portalPool.translate(px - side * 0.96, py + 0.04, portalZ);
    glowPoolParts.push(colorizeGeo(portalPool, '#ffae44'));
  }
  const garlandPool = new THREE.PlaneGeometry(8.8, 8.8);
  garlandPool.rotateX(-Math.PI * 0.5);
  garlandPool.translate(0, getVietnamHeritageHeight(0, portalZ) + 0.045, portalZ);
  glowPoolParts.push(colorizeGeo(garlandPool, '#ffba52'));

  // Overhead catenary crimson rope & 11-lantern garland cresting cleanly above ĐẠI TRUNG MÔN plaque
  const portalBaseY = getVietnamHeritageHeight(0, portalZ);
  const garlandPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = THREE.MathUtils.lerp(-portalHalfSpan, portalHalfSpan, u);
    const sag = 4.0 * u * (1.0 - u); // 1 at midpoint
    const y = portalBaseY + 6.10 - 0.68 * sag;
    garlandPts.push(new THREE.Vector3(x, y, portalZ));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPts);
  crimsonParts.push(new THREE.TubeGeometry(garlandCurve, 18, 0.045, 5, false));

  for (let idx = 0; idx < 11; idx++) {
    const t = (idx + 1) / 12;
    const pt = garlandCurve.getPoint(t);
    const profile = idx % 2 === 0 ? 'pumpkin' : 'garlic';
    const r = idx === 5 ? 0.24 : 0.18;
    const h = idx === 5 ? 0.44 : 0.34;
    const hex = idx % 3 === 0 ? '#ffd04d' : idx % 2 === 0 ? '#e62e25' : '#ff7b29';
    const sh = createRibbedLanternShellGeometry(r, h, 8, 5, profile);
    sh.translate(pt.x, pt.y - h * 0.65, pt.z);
    lanternSilkParts.push(colorizeGeo(sh, hex));
    const core = createLanternCoreGeometry(r, h);
    core.translate(pt.x, pt.y - h * 0.65, pt.z);
    lanternCoreParts.push(core);
    const cap = createLanternCapGeometry(r, h, true);
    cap.translate(pt.x, pt.y - h * 0.65, pt.z);
    goldParts.push(cap);
  }

  // 6 Bronze Lotus Incense Tripods (`Đỉnh đồng`) on crisp carved Thanh Hóa granite tiered plinths + contact AO
  for (const [tx, tz] of [
    [-3.35, 55.8],
    [3.35, 55.8],
    [-3.35, 38.6],
    [3.35, 38.6],
    [-3.35, 29.2],
    [3.35, 29.2]
  ] as const) {
    const ty = getVietnamHeritageHeight(tx, tz);
    const s = 0.92;
    const tripod = createBronzeIncenseTripodParts(tx, ty, tz, s);
    for (const lp of tripod.limestoneParts) lp.dispose();

    // Recessed dark contact-AO base pad + 3-tier carved Thanh Hóa granite stepped plinth (total height = 0.44 * s)
    addCylPart(foliageBarkParts, 0.84 * s, 0.88 * s, 0.025, 8, tx, ty + 0.012, tz, 0, 0, 0, '#1f2225');
    addBoxPart(graniteParts, 1.54 * s, 0.14 * s, 1.54 * s, tx, ty + 0.07 * s, tz);
    addCylPart(graniteParts, 0.65 * s, 0.71 * s, 0.16 * s, 8, tx, ty + 0.22 * s, tz);
    addCylPart(graniteParts, 0.55 * s, 0.59 * s, 0.14 * s, 8, tx, ty + 0.37 * s, tz);
    bronzeParts.push(...tripod.bronzeParts, ...tripod.goldParts);
    incenseSources.push({ x: tx, y: tripod.smokeY, z: tz, scale: 0.56 });
  }

  // 10 Stone & Ribbed Silk Hội An Lantern Bollards guiding the eye from Spawn -> Đại Trung Môn -> Khuê Văn Các
  for (const bz of [53.6, 51.0, 39.2, 33.4, 26.8]) {
    for (const side of [-1, 1]) {
      const lx = side * 4.15;
      const ly = getVietnamHeritageHeight(lx, bz);
      addBoxPart(graniteParts, 0.68, 0.022, 0.68, lx, ly + 0.011, bz);
      addBoxPart(graniteParts, 0.56, 0.34, 0.56, lx, ly + 0.14, bz);
      addCylPart(graniteParts, 0.15, 0.19, 1.15, 6, lx, ly + 0.85, bz);
      addBoxPart(darkWoodParts, 0.38, 0.08, 0.38, lx, ly + 1.46, bz);
      const profile = bz > 40 ? 'pumpkin' : 'garlic';
      const bShell = createRibbedLanternShellGeometry(0.19, 0.36, 8, 5, profile);
      bShell.translate(lx, ly + 1.68, bz);
      lanternSilkParts.push(colorizeGeo(bShell, '#ff9838'));
      const bCore = createLanternCoreGeometry(0.19, 0.36);
      bCore.translate(lx, ly + 1.68, bz);
      lanternCoreParts.push(bCore);
      const bCap = createLanternCapGeometry(0.19, 0.36, true);
      bCap.translate(lx, ly + 1.68, bz);
      goldParts.push(bCap);
      const bRoof = createVietnameseCurvedRoofGeometry(0.58, 0.58, 0.18, 0.18, 0.24, 0.08);
      bRoof.translate(lx, ly + 1.84, bz);
      roofParts.push(bRoof);
      const bPool = new THREE.PlaneGeometry(6.2, 6.2);
      bPool.rotateX(-Math.PI * 0.5);
      bPool.translate(lx, ly + 0.035, bz);
      glowPoolParts.push(colorizeGeo(bPool, '#ffaa42'));
    }
  }

  // ==========================================================================
  // 2. IMMEDIATE LIVING MOTION — DRIFTING PETALS & GOLDEN FIREFLIES
  // ==========================================================================
  const petals = createLivingBoidsSystem({
    kind: 'petal',
    count: 140,
    boundsRadius: 58,
    minY: 0.9,
    maxY: 8.5,
    colorA: 0xf47a94,
    colorB: 0xfac2d0
  });
  petals.mesh.geometry.scale(0.46, 0.46, 0.46);
  petals.mesh.name = 'SpawnDriftingPetals';
  petals.mesh.position.set(0, 0, 30);
  petals.update(0.016, 0.0);
  group.add(petals.mesh);
  protectedMaterials.add(petals.mesh.material as THREE.Material);
  boidsHandles.push(petals);
  extraDisposables.push(petals);

  const fireflies = createLivingBoidsSystem({
    kind: 'firefly',
    count: 140,
    boundsRadius: 26,
    minY: 0.35,
    maxY: 3.0,
    colorA: 0xffe57f,
    colorB: 0xffae38
  });
  fireflies.mesh.geometry.scale(0.18, 0.18, 0.18);
  fireflies.mesh.name = 'HoanKiemGoldenFireflies';
  fireflies.mesh.position.set(62, 0, 22);
  fireflies.update(0.016, 0.0);
  group.add(fireflies.mesh);
  protectedMaterials.add(fireflies.mesh.material as THREE.Material);
  boidsHandles.push(fireflies);
  extraDisposables.push(fireflies);

  // ==========================================================================
  // 3. HỒ HOÀN KIẾM CONTINUOUS GRANITE EMBANKMENT (`Kè Đá`), WILLOWS & HOA ĐĂNG
  // ==========================================================================
  const SEGMENTS = 96;
  const isEmbankmentGap = (x: number, z: number): boolean => {
    // Cầu Thê Húc eastern landing (x > 82, z around 3.0)
    if (x > 82.0 && Math.abs(z - 3.0) < 3.6) return true;
    // Bến Thuyền eastern boat landing
    if (x > 82.0 && z >= 18.0 && z <= 24.4) return true;
    // Western Văn Miếu waterfront terrace approach
    if (x < 30.0 && z >= 17.2 && z <= 26.8) return true;
    return false;
  };

  for (let i = 0; i < SEGMENTS; i++) {
    const t0 = (i / SEGMENTS) * Math.PI * 2;
    const t1 = ((i + 1) / SEGMENTS) * Math.PI * 2;
    const tMid = (t0 + t1) * 0.5;
    const pMid = hoanKiemBoundaryPoint(tMid, 0.99);
    if (isEmbankmentGap(pMid.x, pMid.z)) continue;

    // Keep West shoreline north/south edges flush with terrain if Văn Miếu terrace rises above 0.3m
    const p0 = hoanKiemBoundaryPoint(t0, 0.985);
    const p1 = hoanKiemBoundaryPoint(t1, 0.985);
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const segLen = Math.hypot(dx, dz) + 0.14;
    const tangentYaw = Math.atan2(dx, dz);

    // Submerged-toe cut granite seawall (y = -0.85..+0.28)
    const wallPt = hoanKiemBoundaryPoint(tMid, 0.976);
    addBoxPart(graniteParts, 0.95, 1.15, segLen, wallPt.x, -0.28, wallPt.z, tangentYaw);
    // Pale stone coping lip
    addBoxPart(stoneParts, 1.12, 0.14, segLen, wallPt.x, 0.30, wallPt.z, tangentYaw);

    // Outer granite walkway curb collar (`r ~ 1.02`)
    const apronPt = hoanKiemBoundaryPoint(tMid, 1.018);
    const apronGround = Math.max(0.18, getVietnamHeritageHeight(apronPt.x, apronPt.z));
    addBoxPart(graniteParts, 2.45, 0.16, segLen + 0.12, apronPt.x, Math.min(0.45, apronGround - 0.04), apronPt.z, tangentYaw);

    // Shoreline stone bollard every 2nd segment (~8m spacing) + low carved pierced stone balustrade & bronze swag chain
    if (i % 2 === 0) {
      const bPt = hoanKiemBoundaryPoint(tMid, 0.994);
      addCylPart(graniteParts, 0.13, 0.16, 0.72, 6, bPt.x, 0.56, bPt.z);
      addCylPart(goldParts, 0.11, 0.13, 0.10, 6, bPt.x, 0.94, bPt.z);

      const tNextMid = ((i + 2 + 0.5) / SEGMENTS) * Math.PI * 2;
      const bNext = hoanKiemBoundaryPoint(tNextMid, 0.994);
      if (!isEmbankmentGap(bNext.x, bNext.z)) {
        const midX = (bPt.x + bNext.x) * 0.5;
        const midZ = (bPt.z + bNext.z) * 0.5;
        const railDx = bNext.x - bPt.x;
        const railDz = bNext.z - bPt.z;
        const railLen = Math.max(0.4, Math.hypot(railDx, railDz) - 0.18);
        const railYaw = Math.atan2(railDx, railDz);
        // Low carved stone shoreline balustrade curb + top stone rail (dLake >= 0.99)
        addBoxPart(stoneParts, 0.14, 0.12, railLen, midX, 0.36, midZ, railYaw);
        addBoxPart(stoneParts, 0.16, 0.10, railLen, midX, 0.78, midZ, railYaw);
        for (const frac of [-0.3, 0.0, 0.3]) {
          addCylPart(stoneParts, 0.045, 0.055, 0.36, 5, midX + railDx * frac, 0.56, midZ + railDz * frac);
        }
        const cCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(bPt.x, 0.80, bPt.z),
          new THREE.Vector3(midX, 0.54, midZ),
          new THREE.Vector3(bNext.x, 0.80, bNext.z)
        ]);
        bronzeParts.push(new THREE.TubeGeometry(cCurve, 6, 0.025, 4, false));
      }
    }
  }

  // 16 Curved Weeping Willows (`Liễu Rủ`) & Leaning `Lộc Vừng` around Gò Rùa (rear/flanks!), Đảo Ngọc & Outer Rim
  const lakeTrees: Array<{ x: number; z: number; yaw: number; scale: number; willow: boolean }> = [
    // Gò Rùa rear rim (keeps front South/West facade of Tháp Rùa 100% unobstructed)
    { x: 44.8, z: 17.5, yaw: 1.8, scale: 0.92, willow: true },
    { x: 59.2, z: 17.2, yaw: 1.4, scale: 0.90, willow: true },
    // Đảo Ngọc rim
    { x: 71.2, z: -2.4, yaw: -0.6, scale: 0.98, willow: false },
    { x: 84.0, z: -2.8, yaw: -2.1, scale: 0.95, willow: true },
    // Outer Hồ Hoàn Kiếm rim (verified dLake >= 1.044)
    { x: 18.6, z: 6.2, yaw: 0.4, scale: 1.15, willow: true },
    { x: 20.4, z: 38.5, yaw: -0.3, scale: 1.10, willow: true },
    { x: 34.5, z: 62.6, yaw: -1.1, scale: 1.18, willow: false },
    { x: 60.0, z: 64.4, yaw: -1.5, scale: 1.12, willow: true },
    { x: 88.0, z: 62.4, yaw: -2.0, scale: 1.16, willow: true },
    { x: 103.8, z: 46.2, yaw: 3.1, scale: 1.08, willow: false },
    { x: 104.2, z: 28.4, yaw: 2.9, scale: 1.05, willow: true },
    { x: 103.6, z: 12.6, yaw: 2.7, scale: 1.06, willow: true },
    { x: 93.2, z: -15.5, yaw: 2.2, scale: 1.15, willow: false },
    { x: 64.5, z: -20.5, yaw: 1.6, scale: 1.22, willow: true },
    { x: 36.8, z: -18.2, yaw: 1.1, scale: 1.14, willow: false },
    { x: 22.8, z: -8.5, yaw: 0.6, scale: 1.10, willow: true }
  ];

  const pushLeafCard = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    ry: number,
    rx: number,
    colorHex: THREE.ColorRepresentation
  ) => {
    const p = new THREE.PlaneGeometry(w, h);
    p.rotateX(rx);
    p.rotateY(ry);
    p.translate(cx, cy, cz);
    colorizeGeo(p, colorHex);
    foliageLeafParts.push(p);
  };

  const randTree = mulberry32(88421);
  for (const t of lakeTrees) {
    const ty = Math.max(WATER_Y + 0.18, getVietnamHeritageHeight(t.x, t.z));
    const leanX = Math.cos(t.yaw) * 1.45 * t.scale;
    const leanZ = Math.sin(t.yaw) * 1.45 * t.scale;
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(t.x, ty - 0.15, t.z),
      new THREE.Vector3(t.x + leanX * 0.45, ty + 2.2 * t.scale, t.z + leanZ * 0.45),
      new THREE.Vector3(t.x + leanX, ty + 4.4 * t.scale, t.z + leanZ)
    ]);
    foliageBarkParts.push(
      colorizeGeo(
        new THREE.TubeGeometry(trunkCurve, 6, 0.21 * t.scale, 5, false),
        t.willow ? '#524030' : '#4a3525'
      )
    );

    const crownX = t.x + leanX;
    const crownY = ty + 4.5 * t.scale;
    const crownZ = t.z + leanZ;
    if (t.willow) {
      // Organic alpha-tested leafAtlas weeping willow frond curtains & layered crown cards (botanical leaf scale)
      const greens = ['#488938', '#3a742f', '#579a42', '#306427'];
      for (let k = 0; k < 5; k++) {
        pushLeafCard(
          crownX,
          crownY + 0.42 * t.scale,
          crownZ,
          2.05 * t.scale,
          1.60 * t.scale,
          (k / 5) * Math.PI,
          (k % 2 === 0 ? 1 : -1) * 0.25,
          greens[k % greens.length]
        );
      }
      for (let s = 0; s < 10; s++) {
        const ang = (s / 10) * Math.PI * 2 + randTree() * 0.35;
        const rad = (1.10 + randTree() * 0.62) * t.scale;
        const fx = crownX + Math.cos(ang) * rad;
        const fz = crownZ + Math.sin(ang) * rad;
        const frondH = (2.1 + randTree() * 0.85) * t.scale;
        pushLeafCard(fx, crownY - frondH * 0.36, fz, 0.92 * t.scale, frondH, ang, 0.14, greens[s % greens.length]);
        pushLeafCard(fx, crownY - frondH * 0.36, fz, 0.86 * t.scale, frondH, ang + Math.PI * 0.5, -0.14, greens[(s + 1) % greens.length]);
      }
    } else {
      // Lộc Vừng spreading alpha-tested broadleaf clusters + crimson blossom accents
      const lushGreens = ['#286826', '#337930', '#21541f'];
      for (let b = 0; b < 5; b++) {
        const ba = (b / 5) * Math.PI * 2 + randTree() * 0.45;
        const dist = (b === 4 ? 0 : 1.15) * t.scale;
        const bx = crownX + Math.cos(ba) * dist;
        const bz = crownZ + Math.sin(ba) * dist;
        const by = crownY + (b === 4 ? 0.65 : (b % 2) * 0.32) * t.scale;
        for (let k = 0; k < 3; k++) {
          pushLeafCard(bx, by, bz, 1.65 * t.scale, 1.32 * t.scale, ba + (k / 3) * Math.PI, (k % 2 === 0 ? 1 : -1) * 0.32, lushGreens[(b + k) % lushGreens.length]);
        }
        if (b < 4) {
          pushLeafCard(bx, by - 0.55 * t.scale, bz, 0.48 * t.scale, 0.72 * t.scale, ba, 0.1, '#d63348');
        }
      }
    }
  }

  // 116 Instanced Sculpted 3D Curved Lotus `Hoa Đăng` Lanterns + Soft Water-Glow Pools in Hồ Hoàn Kiếm
  const HOA_COUNT = 116;
  const hoaPetalParts: THREE.BufferGeometry[] = [];
  const hoaBasePad = new THREE.CylinderGeometry(0.24, 0.22, 0.03, 8);
  hoaBasePad.translate(0, -0.02, 0);
  hoaPetalParts.push(hoaBasePad);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.16, 3, 2, 0, Math.PI * 0.65, 0.35, Math.PI * 0.58);
    petal.scale(0.95, 0.68, 1.35);
    petal.rotateX(-0.46);
    petal.rotateY(a);
    petal.translate(Math.sin(a) * 0.12, 0.05, Math.cos(a) * 0.12);
    hoaPetalParts.push(petal);
  }
  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2 + 0.35;
    const petal = new THREE.SphereGeometry(0.12, 2, 2, 0, Math.PI * 0.65, 0.3, Math.PI * 0.55);
    petal.scale(0.9, 0.82, 1.15);
    petal.rotateX(-0.22);
    petal.rotateY(a);
    petal.translate(Math.sin(a) * 0.07, 0.09, Math.cos(a) * 0.07);
    hoaPetalParts.push(petal);
  }
  const hoaBud = new THREE.SphereGeometry(0.065, 4, 2);
  hoaBud.translate(0, 0.10, 0);
  hoaPetalParts.push(hoaBud);
  const hoaGeo = mergeNormalized(hoaPetalParts);
  for (const hp of hoaPetalParts) hp.dispose();
  const hoaMat =
    ctx.materialLib?.getOrCreateStandard({
      vertexColors: false,
      color: '#ffffff',
      emissive: '#ff8a28',
      emissiveIntensity: 0.48,
      roughness: 0.46,
      metalness: 0.04
    }) ?? silkCoreMat;
  const hoaInst = new THREE.InstancedMesh(hoaGeo, hoaMat, HOA_COUNT);
  hoaInst.name = 'HoanKiemHoaDang';
  hoaInst.castShadow = false;
  hoaInst.receiveShadow = false;

  const randHoa = mulberry32(44991);
  const hoaPalette = [
    new THREE.Color('#ff6a3d'),
    new THREE.Color('#ffd24d'),
    new THREE.Color('#ff7aa8'),
    new THREE.Color('#ffa238')
  ];
  const hoaDummy = new THREE.Object3D();
  let placedHoa = 0;
  let hoaAttempts = 0;
  while (placedHoa < HOA_COUNT && hoaAttempts < 1200) {
    hoaAttempts++;
    const x = 62.0 + (randHoa() * 2.0 - 1.0) * 35.5;
    const z = 22.0 + (randHoa() * 2.0 - 1.0) * 35.5;
    const dLake = getHoanKiemLakeR(x, z);
    if (dLake > 0.90) continue;
    // Stay strictly off Gò Rùa (52, 22) & Đảo Ngọc (78, 3) & Văn Miếu causeway
    if (Math.hypot(x - 52.0, z - 22.0) < 13.5) continue;
    if (Math.hypot(x - 78.0, z - 3.0) < 13.0) continue;
    if (Math.hypot(x, z) < 25.5) continue;
    // Stay clear of Cầu Thê Húc corridor
    if (x > 79.0 && x < 103.0 && Math.abs(z - 3.0) < 3.2) continue;

    hoaDummy.position.set(x, WATER_Y + 0.06, z);
    hoaDummy.rotation.set(0, randHoa() * Math.PI * 2, 0);
    const s = 0.85 + randHoa() * 0.45;
    hoaDummy.scale.set(s, 1.0, s);
    hoaDummy.updateMatrix();
    hoaInst.setMatrixAt(placedHoa, hoaDummy.matrix);
    hoaInst.setColorAt(placedHoa, hoaPalette[placedHoa % hoaPalette.length]);

    // Soft circular water glow pool around every 2nd lantern (radial UV shader falloff, zero octagon facets)
    if (placedHoa % 2 === 0) {
      const pool = new THREE.PlaneGeometry(1.65 * s, 1.65 * s);
      pool.rotateX(-Math.PI * 0.5);
      pool.translate(x, WATER_Y + 0.028, z);
      glowPoolParts.push(colorizeGeo(pool, placedHoa % 4 === 0 ? '#d8822e' : '#d65864'));
    }
    placedHoa++;
  }
  hoaInst.count = placedHoa;
  hoaInst.instanceMatrix.needsUpdate = true;
  if (hoaInst.instanceColor) hoaInst.instanceColor.needsUpdate = true;
  group.add(hoaInst);

  // Add subtle additive water-glow pools beneath Cầu Thê Húc & Tháp Rùa + Hội An Sông Hoài eddies
  const accentPools: Array<[number, number, number, string]> = [
    [90.5, 3.0, 4.2, '#ff683b'], // Cầu Thê Húc reflection shimmer
    [52.0, 22.0, 14.5, '#ffbb55'], // Tháp Rùa island reflection halo
    [78.0, 3.0, 13.5, '#ff9c42'], // Đảo Ngọc reflection halo
    // Inner Hội An Sông Hoài eddy glow pools
    [172.0, 24.0, 2.4, '#ff9940'],
    [177.5, 36.0, 2.4, '#ff667a'],
    [173.0, 56.0, 2.5, '#ffbd4a'],
    [177.0, 68.0, 2.3, '#ff8838']
  ];
  for (const [px, pz, rad, hex] of accentPools) {
    const p = new THREE.CircleGeometry(rad, 10);
    p.rotateX(-Math.PI * 0.5);
    p.translate(px, WATER_Y + 0.025, pz);
    glowPoolParts.push(colorizeGeo(p, hex));
  }

  // ==========================================================================
  // 4. EAST-SHORE CURATED OLD QUARTER HERITAGE FACADES (9 Bespoke Buildings)
  // ==========================================================================
  interface ShopSpec {
    z: number;
    xFront: number;
    w: number;
    d: number;
    h: number;
    floors: number;
    archetype: 'ochre_villa' | 'stepped_tube' | 'curved_atelier' | 'merchant_slim' | 'art_deco_tea';
    wallColor: string;
    trimColor: string;
  }

  const oldQuarterSpecs: ShopSpec[] = [
    { z: -12.5, xFront: 108.6, w: 6.8, d: 6.4, h: 7.4, floors: 2, archetype: 'ochre_villa', wallColor: '#e4b856', trimColor: '#f3ebd8' },
    { z: -4.2, xFront: 112.8, w: 4.8, d: 7.2, h: 8.6, floors: 3, archetype: 'stepped_tube', wallColor: '#f2ead9', trimColor: '#7a4a24' },
    { z: 3.4, xFront: 113.4, w: 6.6, d: 6.2, h: 6.8, floors: 2, archetype: 'curved_atelier', wallColor: '#d9a44b', trimColor: '#8d241c' }, // recessed framing behind Water Puppet Pavilion!
    { z: 11.2, xFront: 108.2, w: 4.4, d: 6.8, h: 9.2, floors: 3, archetype: 'merchant_slim', wallColor: '#cfe0c8', trimColor: '#365e46' },
    { z: 18.6, xFront: 109.2, w: 6.4, d: 7.0, h: 8.0, floors: 2, archetype: 'art_deco_tea', wallColor: '#f4ece0', trimColor: '#2d5c48' },
    { z: 26.2, xFront: 108.0, w: 4.6, d: 6.6, h: 7.6, floors: 2, archetype: 'stepped_tube', wallColor: '#dfb054', trimColor: '#5a321a' },
    { z: 33.4, xFront: 109.5, w: 5.8, d: 6.8, h: 8.4, floors: 3, archetype: 'ochre_villa', wallColor: '#e8c474', trimColor: '#fbf6ec' },
    { z: 40.6, xFront: 107.8, w: 4.5, d: 6.5, h: 7.0, floors: 2, archetype: 'curved_atelier', wallColor: '#e5d8c2', trimColor: '#8d2b22' },
    { z: 47.4, xFront: 108.9, w: 6.5, d: 6.6, h: 7.8, floors: 2, archetype: 'art_deco_tea', wallColor: '#d6a54b', trimColor: '#f4ecd8' }
  ];

  // Continuous granite promenade sidewalk along the Old Quarter edge
  addBoxPart(graniteParts, 4.4, 0.24, 68.0, 106.2, getVietnamHeritageHeight(106.2, 18.0) + 0.08, 17.5);

  for (let i = 0; i < oldQuarterSpecs.length; i++) {
    const s = oldQuarterSpecs[i];
    const cx = s.xFront + s.d * 0.5;
    const baseY = Math.max(0.25, getVietnamHeritageHeight(cx, s.z));

    // -1.5m grounded foundation plinth skirt so hills never expose an undercut gap
    addBoxPart(graniteParts, s.d + 0.5, 1.85, s.w + 0.5, cx, baseY - 0.58, s.z);

    // Main facade massing (box oriented facing West toward -X lake)
    addBoxPart(paintedFacadeParts, s.d, s.h, s.w, cx, baseY + 0.34 + s.h * 0.5, s.z, 0, 0, 0, s.wallColor);

    // Horizontal belt courses & French louvered shutters on upper floors
    for (let fl = 1; fl <= s.floors; fl++) {
      const floorY = baseY + 0.34 + (s.h / s.floors) * fl;
      addBoxPart(plasterParts, s.d + 0.24, 0.18, s.w + 0.24, cx, floorY, s.z);
      if (fl < s.floors) {
        // Slim balcony deck + wrought-iron balusters & teak shutters facing the lake
        addBoxPart(darkWoodParts, 0.68, 0.08, s.w * 0.74, s.xFront - 0.34, floorY + 0.04, s.z);
        addBoxPart(bronzeParts, 0.68, 0.06, 0.05, s.xFront - 0.34, floorY + 0.76, s.z - s.w * 0.35);
        addBoxPart(bronzeParts, 0.68, 0.06, 0.05, s.xFront - 0.34, floorY + 0.76, s.z + s.w * 0.35);
        addBoxPart(bronzeParts, 0.05, 0.06, s.w * 0.72, s.xFront - 0.67, floorY + 0.76, s.z);
        addBoxPart(bronzeParts, 0.04, 0.04, s.w * 0.72, s.xFront - 0.67, floorY + 0.42, s.z);
        const balCount = Math.max(4, Math.round(s.w * 1.1));
        for (let bi = 0; bi <= balCount; bi++) {
          const bz = s.z - s.w * 0.34 + (bi / balCount) * (s.w * 0.68);
          addBoxPart(bronzeParts, 0.04, 0.70, 0.04, s.xFront - 0.67, floorY + 0.40, bz);
        }

        const winCount = s.w > 5.5 ? 2 : 1;
        for (let wi = 0; wi < winCount; wi++) {
          const wz = s.z + (winCount === 1 ? 0 : (wi === 0 ? -1.4 : 1.4));
          addBoxPart(paintedFacadeParts, 0.14, 1.45, 0.96, s.xFront - 0.05, floorY + 1.05, wz, 0, 0, 0, '#2a5640');
          addBoxPart(paintedFacadeParts, 0.18, 1.52, 0.12, s.xFront - 0.07, floorY + 1.05, wz, 0, 0, 0, s.trimColor);
        }
      }
    }

    // Ground-floor wooden shopfront archway + fabric awning canopy
    addBoxPart(darkWoodParts, 0.16, 2.35, s.w * 0.66, s.xFront - 0.04, baseY + 1.52, s.z);
    addBoxPart(
      paintedFacadeParts,
      1.35,
      0.16,
      s.w * 0.78,
      s.xFront - 0.62,
      baseY + 2.75,
      s.z,
      0,
      0,
      0.24,
      i % 2 === 0 ? '#9e2620' : '#2a5a44'
    );
    // Illuminated ground shopfront glow sign
    addBoxPart(lanternCoreParts, 0.12, 0.42, s.w * 0.54, s.xFront - 0.14, baseY + 3.05, s.z);

    // Distinct roof silhouette per archetype
    const roofY = baseY + 0.34 + s.h;
    if (s.archetype === 'ochre_villa') {
      const r = createHueImperialHipRoofGeometry(s.d + 0.9, s.w + 0.9, s.d * 0.42, s.w * 0.42, 1.85, 0.14, 6, 6, true);
      r.translate(cx, roofY, s.z);
      roofParts.push(r);
    } else if (s.archetype === 'stepped_tube') {
      // Three-stepped Hanoi heritage parapet gable (`Hồi Tường Bậc Thang`)
      addBoxPart(paintedFacadeParts, 0.36, 1.35, s.w + 0.16, s.xFront + 0.16, roofY + 0.68, s.z, 0, 0, 0, s.wallColor);
      addBoxPart(paintedFacadeParts, 0.40, 0.75, s.w * 0.68, s.xFront + 0.16, roofY + 1.55, s.z, 0, 0, 0, s.trimColor);
      addBoxPart(paintedFacadeParts, 0.42, 0.45, s.w * 0.34, s.xFront + 0.16, roofY + 2.05, s.z, 0, 0, 0, s.wallColor);
      const r = createGableRoofGeometry(s.d + 0.2, s.w + 0.3, 1.45, 0.2, 'x');
      r.translate(cx, roofY, s.z);
      darkRoofParts.push(r);
    } else if (s.archetype === 'curved_atelier') {
      const r = createVietnameseCurvedRoofGeometry(s.d + 1.1, s.w + 1.1, s.d * 0.45, s.w * 0.45, 1.65, 0.26);
      r.translate(cx, roofY, s.z);
      roofParts.push(r);
    } else if (s.archetype === 'art_deco_tea') {
      addBoxPart(paintedFacadeParts, 0.44, 1.15, s.w + 0.2, s.xFront + 0.18, roofY + 0.58, s.z, 0, 0, 0, s.trimColor);
      addBoxPart(goldParts, 0.48, 0.22, s.w * 0.52, s.xFront + 0.18, roofY + 1.24, s.z);
      const r = createGableRoofGeometry(s.d - 0.2, s.w - 0.1, 1.15, 0.15, 'z');
      r.translate(cx, roofY + 0.1, s.z);
      darkRoofParts.push(r);
    } else {
      const r = createGableRoofGeometry(s.d + 0.6, s.w + 0.5, 1.6, 0.3, 'x');
      r.translate(cx, roofY, s.z);
      roofParts.push(r);
    }
  }

  // 7 Staggered Old Quarter Street Trees (`Bằng Lăng` / `Hoa Sữa` / `Sấu`) & Ribbed Lantern Heritage Streetlamps
  const streetTreeCoords: Array<[number, number, string]> = [
    [104.8, -10.0, '#7e52b2'],
    [105.0, -0.8, '#367c33'],
    [105.2, 8.2, '#43883a'],
    [104.6, 16.2, '#8b57bd'],
    [105.0, 24.4, '#347630'],
    [104.8, 32.0, '#448a3b'],
    [104.9, 43.2, '#7e52b2']
  ];
  for (let i = 0; i < streetTreeCoords.length; i++) {
    const [tx, tz, leafHex] = streetTreeCoords[i];
    const ty = Math.max(0.25, getVietnamHeritageHeight(tx, tz));
    addCylPart(graniteParts, 0.72, 0.78, 0.30, 6, tx, ty + 0.10, tz);
    addCylPart(foliageBarkParts, 0.14, 0.21, 3.2, 5, tx, ty + 1.68, tz, 0, 0, 0, '#4d3929');
    // Multi-layered alpha-tested leafAtlas foliage clusters instead of solid sphere blobs
    for (let k = 0; k < 5; k++) {
      pushLeafCard(tx, ty + 3.65 + (k % 2) * 0.32, tz, 1.98, 1.54, (k / 5) * Math.PI, (k % 2 === 0 ? 1 : -1) * 0.34, leafHex);
    }

    // Heritage curved-bracket streetlamp with ribbed silk lantern + bronze cap
    if (i % 2 === 0) {
      const lx = tx - 0.9;
      const lz = tz + 3.6;
      const ly = Math.max(0.25, getVietnamHeritageHeight(lx, lz));
      addCylPart(bronzeParts, 0.08, 0.12, 3.65, 6, lx, ly + 1.80, lz);
      addBoxPart(bronzeParts, 0.10, 0.10, 0.92, lx, ly + 3.55, lz);
      for (const gs of [-0.42, 0.42]) {
        const sh = createRibbedLanternShellGeometry(0.15, 0.28, 6, 4, 'pumpkin');
        sh.translate(lx, ly + 3.38, lz + gs);
        lanternSilkParts.push(colorizeGeo(sh, '#ffbe58'));
        const core = createLanternCoreGeometry(0.15, 0.28);
        core.translate(lx, ly + 3.38, lz + gs);
        lanternCoreParts.push(core);
        const cap = createLanternCapGeometry(0.15, 0.28, true);
        cap.translate(lx, ly + 3.38, lz + gs);
        bronzeParts.push(cap);
      }
    }
  }

  // ==========================================================================
  // 5. SAIGON REAR RIVERBANK PALM GROVE & MOORED MEKONG RIVERBOATS (Zero new materials!)
  // ==========================================================================
  const saigonShoreTrees: Array<[number, number, string]> = [
    [-110, 298, '#286b24'],
    [-94, 304, '#367d2e'],
    [-76, 302, '#2d7228'],
    [-58, 306, '#3e8834'],
    [-42, 308, '#296b23'],
    [-26, 310, '#367e2d'],
    [-10, 312, '#2b6f26'],
    [14, 312, '#3a8432'],
    [28, 308, '#2d7327'],
    [44, 304, '#357b2d'],
    [60, 298, '#276822'],
    [76, 295, '#3b8233'],
    [-86, 318, '#2a6c25'],
    [22, 322, '#317629']
  ];
  for (let i = 0; i < saigonShoreTrees.length; i++) {
    const [tx, tz, leafHex] = saigonShoreTrees[i];
    const ty = getVietnamHeritageHeight(tx, tz);
    if (ty <= 0.25) continue;
    const tH = 5.4 + (i % 3) * 1.1;
    addCylPart(foliageBarkParts, 0.14, 0.24, tH, 5, tx, ty + tH * 0.48, tz, (i % 2 === 0 ? 1 : -1) * 0.08, 0, 0, '#4f3b2a');
    for (let k = 0; k < 6; k++) {
      pushLeafCard(
        tx,
        ty + tH + 0.35 + (k % 2) * 0.45,
        tz,
        2.25,
        1.58,
        (k / 6) * Math.PI * 2 + i * 0.4,
        (k % 2 === 0 ? 1 : -1) * 0.38,
        leafHex
      );
    }
  }

  const saigonRiverBoats: Array<[number, number, number]> = [
    [-132, 362, 0.14],
    [-102, 358, -0.18],
    [-78, 366, 0.10],
    [-54, 360, -0.12],
    [-32, 372, 0.22],
    [16, 448, 0.08]
  ];
  for (const [bx, bz, yaw] of saigonRiverBoats) {
    if (getVietnamHeritageHeight(bx, bz) >= -0.25) continue;
    // Wooden sampan hull + curved woven canopy + glowing amber bow lantern (seated cleanly at WATER_Y)
    addBoxPart(darkWoodParts, 5.4, 0.56, 1.55, bx, WATER_Y + 0.14, bz, yaw);
    const cabin = new THREE.CylinderGeometry(0.76, 0.76, 2.3, 6, 1, false, -Math.PI * 0.4, Math.PI * 0.8);
    cabin.rotateZ(Math.PI * 0.5);
    cabin.rotateY(yaw);
    cabin.translate(bx, WATER_Y + 0.58, bz);
    roofParts.push(cabin);
    const lanternPt = new THREE.SphereGeometry(0.14, 5, 4);
    lanternPt.translate(bx + Math.cos(yaw) * 2.4, WATER_Y + 0.72, bz - Math.sin(yaw) * 2.4);
    lanternCoreParts.push(lanternPt);
  }

  // ==========================================================================
  // 6. HỒ HOÀN KIẾM BANKSIDE LOTUS CLUSTERS & NW / NE / E BOTANICAL GARDENS
  // (Closes outer grass voids in top-down while keeping open central lake clean!)
  // ==========================================================================
  const randShore = mulberry32(661923);
  const shoreLotusAngles = [0.55, 0.95, 1.38, 1.88, 2.38, 3.68, 4.18, 4.65, 5.20, 5.75];
  for (let cIdx = 0; cIdx < shoreLotusAngles.length; cIdx++) {
    const baseTheta = shoreLotusAngles[cIdx];
    const centerPt = hoanKiemBoundaryPoint(baseTheta, 0.935);
    if (Math.hypot(centerPt.x, centerPt.z) < 25.5) continue;
    if (centerPt.x > 79.0 && Math.abs(centerPt.z - 3.0) < 4.5) continue;
    if (centerPt.x > 80.0 && centerPt.z >= 17.0 && centerPt.z <= 25.5) continue;

    for (let k = 0; k < 6; k++) {
      const lx = centerPt.x + (randShore() - 0.5) * 3.4;
      const lz = centerPt.z + (randShore() - 0.5) * 3.4;
      const dl = getHoanKiemLakeR(lx, lz);
      if (dl < 0.895 || dl > 0.968) continue;
      const padR = 0.30 + randShore() * 0.18;
      const pad = createNotchedLotusPadGeometry(padR, 24);
      pad.rotateY(randShore() * Math.PI * 2);
      pad.translate(lx, WATER_Y + 0.025 + randShore() * 0.02, lz);
      shoreLotusParts.push(colorizeGeo(pad, k % 2 === 0 ? '#286430' : '#367838'));
      if (k % 2 === 0) {
        const fl = createForegroundLotusFlowerParts(
          lx,
          WATER_Y,
          lz,
          0.14 + randShore() * 0.16,
          0.95 + randShore() * 0.3,
          0.5 + randShore() * 0.4,
          randShore() * Math.PI * 2
        );
        for (const g of fl.stemParts) shoreLotusParts.push(colorizeGeo(g, '#2d5e22'));
        for (const g of fl.petalParts) shoreLotusParts.push(g);
        for (const g of fl.coreParts) shoreLotusParts.push(g);
      }
    }
  }

  // Continuous Curved Brick Garden Walkways (replaces dotted stepping stones!), Mossy Rockeries, Gazebos & Blossoming Orchards in NW/NE/E Lawns
  const gardenWalkways: Array<{ pts: Array<[number, number]>; hedgeSide: number }> = [
    // NW Botanical Walk linking Văn Miếu NW garden toward Chùa Một Cột / Sapa foothill
    {
      pts: [
        [-38, -28],
        [-52, -34],
        [-68, -28],
        [-84, -16],
        [-92, -2]
      ],
      hedgeSide: 1
    },
    // NW Cross-walk north of Hồ Linh Chiểu
    {
      pts: [
        [-40, -6],
        [-54, -12],
        [-68, -10],
        [-80, -3]
      ],
      hedgeSide: -1
    },
    // NE Scholar's Garden Walk linking Văn Miếu NE flank toward Hoàn Kiếm North
    {
      pts: [
        [38, -32],
        [54, -38],
        [72, -34],
        [92, -26],
        [108, -24]
      ],
      hedgeSide: -1
    },
    // East Parkland Walk east of Old Quarter
    {
      pts: [
        [120, -4],
        [128, 12],
        [132, 28],
        [128, 46]
      ],
      hedgeSide: 1
    }
  ];

  const randPark = mulberry32(903412);
  for (const walk of gardenWalkways) {
    const curvePts = walk.pts.map(([wx, wz]) => new THREE.Vector3(wx, getVietnamHeritageHeight(wx, wz), wz));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const totalLen = curve.getLength();
    const steps = Math.max(12, Math.round(totalLen / 1.65));
    for (let st = 0; st <= steps; st++) {
      const u = st / steps;
      const pt = curve.getPoint(u);
      const tan = curve.getTangent(u);
      const sy = getVietnamHeritageHeight(pt.x, pt.z);
      if (sy < 0.45) continue;
      const yaw = Math.atan2(tan.x, tan.z);
      // Overlapping continuous terracotta brick paver + left/right granite stone curbs
      addBoxPart(roofParts, 1.48, 0.11, 1.88, pt.x, sy + 0.035, pt.z, yaw);
      for (const side of [-1, 1]) {
        const cx = pt.x + Math.cos(yaw) * 0.84 * side;
        const cz = pt.z - Math.sin(yaw) * 0.84 * side;
        const cy = getVietnamHeritageHeight(cx, cz);
        addBoxPart(graniteParts, 0.18, 0.14, 1.90, cx, cy + 0.05, cz, yaw);
      }
      // Trimmed botanical hedge row alongside path
      if (st % 2 === 0) {
        const nx = Math.cos(yaw) * 1.55 * walk.hedgeSide;
        const nz = -Math.sin(yaw) * 1.55 * walk.hedgeSide;
        const hx = pt.x + nx;
        const hz = pt.z + nz;
        const hy = getVietnamHeritageHeight(hx, hz);
        if (hy > 0.5) {
          pushLeafCard(hx, hy + 0.42, hz, 1.65, 0.95, yaw, 0.25, '#2b6a24');
          pushLeafCard(hx, hy + 0.42, hz, 1.65, 0.95, yaw + Math.PI * 0.5, -0.22, '#387e2e');
        }
      }
      // Carved stone lantern & ground warm light pool periodically along curved paths
      if (st > 2 && st < steps - 2 && st % 10 === 0) {
        const mx = pt.x - Math.cos(yaw) * 1.45 * walk.hedgeSide;
        const mz = pt.z + Math.sin(yaw) * 1.45 * walk.hedgeSide;
        const my = getVietnamHeritageHeight(mx, mz);
        if (my > 0.55) {
          graniteParts.push(...createAncientStoneLanternParts(mx, my, mz, 0.85));
          const pCore = createLanternCoreGeometry(0.12, 0.20);
          pCore.translate(mx, my + 1.02, mz);
          lanternCoreParts.push(pCore);
          const lPool = new THREE.PlaneGeometry(5.6, 5.6);
          lPool.rotateX(-Math.PI * 0.5);
          lPool.translate(mx, my + 0.04, mz);
          glowPoolParts.push(colorizeGeo(lPool, '#ffaa44'));
        }
      }
    }
  }

  // 4 Carved Stone & Curved-Roof Garden Gazebos (*Đình Nghỉ Chân*) + Tea Tables across bare NW & NE Lawns
  for (const [gx, gz, gyaw] of [
    [-64, -38, 0.35],
    [-80, 6, -0.45],
    [64, -40, -0.35],
    [92, -30, 0.45]
  ] as const) {
    const gy = getVietnamHeritageHeight(gx, gz);
    if (gy < 0.65) continue;
    addBoxPart(graniteParts, 4.4, 0.38, 4.4, gx, gy + 0.19, gz, gyaw);
    addBoxPart(stoneParts, 3.8, 0.18, 3.8, gx, gy + 0.44, gz, gyaw);
    for (const cx of [-1.45, 1.45]) {
      for (const cz of [-1.45, 1.45]) {
        const px = gx + cx * Math.cos(gyaw) - cz * Math.sin(gyaw);
        const pz = gz + cx * Math.sin(gyaw) + cz * Math.cos(gyaw);
        addCylPart(crimsonParts, 0.11, 0.13, 2.75, 7, px, gy + 1.90, pz);
        addCylPart(stoneParts, 0.16, 0.18, 0.14, 6, px, gy + 0.58, pz);
      }
    }
    const gRoof = createHueImperialHipRoofGeometry(5.1, 5.1, 1.65, 1.65, 1.45, 0.36, 6, 4, true);
    gRoof.rotateY(gyaw);
    gRoof.translate(gx, gy + 3.25, gz);
    roofParts.push(gRoof);
    addCylPart(stoneParts, 0.46, 0.36, 0.72, 8, gx, gy + 0.88, gz);
    addBoxPart(stoneParts, 1.25, 0.36, 0.45, gx, gy + 0.70, gz + 1.05, gyaw);
    addBoxPart(stoneParts, 1.25, 0.36, 0.45, gx, gy + 0.70, gz - 1.05, gyaw);
    const gLan = createRibbedLanternShellGeometry(0.20, 0.44, 8, 5, 'pumpkin');
    gLan.translate(gx, gy + 2.78, gz);
    lanternSilkParts.push(colorizeGeo(gLan, '#ff9838'));
    const gCore = createLanternCoreGeometry(0.20, 0.44);
    gCore.translate(gx, gy + 2.78, gz);
    lanternCoreParts.push(gCore);
    const gPool = new THREE.PlaneGeometry(6.8, 6.8);
    gPool.rotateX(-Math.PI * 0.5);
    gPool.translate(gx, gy + 0.54, gz);
    glowPoolParts.push(colorizeGeo(gPool, '#ffb248'));
  }

  // Blossoming Peach (*Hoa Đào*), Yellow Apricot (*Hoa Mai*) & Bonsai Garden Groves populating NW & NE Lawns
  const orchardSpots: Array<[number, number, string, number]> = [
    [-46, -24, '#f07898', 1.05], [-54, -46, '#f6c844', 1.12], [-70, -24, '#f07898', 1.08],
    [-78, -46, '#f6c844', 1.15], [-86, -24, '#367d30', 1.18], [-50, -16, '#f07898', 0.96],
    [-64, -18, '#367d30', 1.05], [-86, -8, '#f6c844', 1.10], [-44, -48, '#367d30', 1.12],
    [-68, -52, '#f07898', 1.16], [-92, -38, '#367d30', 1.20], [-74, 16, '#f6c844', 1.04],
    [-58, -52, '#367d30', 1.14], [-82, -52, '#f07898', 1.08], [-94, -18, '#3a7f32', 1.16],
    [46, -24, '#f6c844', 1.08], [52, -48, '#f07898', 1.14], [66, -26, '#367d30', 1.12],
    [76, -48, '#f6c844', 1.16], [86, -22, '#f07898', 1.06], [96, -44, '#367d30', 1.18],
    [42, -42, '#f07898', 1.02], [60, -54, '#367d30', 1.15], [84, -54, '#f07898', 1.12],
    [104, -36, '#f6c844', 1.10], [48, -18, '#367d30', 0.98], [74, -22, '#f6c844', 1.05],
    [54, -34, '#3a7f32', 1.10], [72, -38, '#f07898', 1.06], [96, -18, '#367d30', 1.14]
  ];
  for (let oi = 0; oi < orchardSpots.length; oi++) {
    const [ox, oz, crownHex, os] = orchardSpots[oi];
    const oy = getVietnamHeritageHeight(ox, oz);
    if (oy < 0.65) continue;
    const leanX = ((oi % 3) - 1) * 0.42 * os;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ox, oy - 0.1, oz),
      new THREE.Vector3(ox + leanX * 0.45, oy + 1.35 * os, oz + ((oi % 2) - 0.5) * 0.35),
      new THREE.Vector3(ox + leanX, oy + 2.65 * os, oz)
    ]);
    foliageBarkParts.push(colorizeGeo(new THREE.TubeGeometry(tCurve, 5, 0.14 * os, 5, false), '#58412f'));
    for (let k = 0; k < 5; k++) {
      const ba = (k / 5) * Math.PI * 2 + oi * 0.7;
      const dist = k === 4 ? 0 : 0.85 * os;
      pushLeafCard(
        ox + leanX + Math.cos(ba) * dist,
        oy + (2.75 + (k % 2) * 0.35) * os,
        oz + Math.sin(ba) * dist,
        1.38 * os,
        1.14 * os,
        ba,
        (k % 2 === 0 ? 1 : -1) * 0.32,
        crownHex
      );
      pushLeafCard(
        ox + leanX + Math.cos(ba) * dist,
        oy + (2.65 + (k % 2) * 0.35) * os,
        oz + Math.sin(ba) * dist,
        1.26 * os,
        1.04 * os,
        ba + 1.1,
        (k % 2 === 0 ? -1 : 1) * 0.28,
        oi % 3 === 0 ? '#3a7e32' : crownHex
      );
    }
  }

  // Curated Mossy Garden Rockeries (`Hòn Non Bộ`) & Ornamental Clusters in NW, NE & E lawns
  const parkRockeries: Array<[number, number, number]> = [
    [-58, -18, 1.15],
    [-76, -34, 1.25],
    [-86, 10, 1.10],
    [-48, -44, 1.05],
    [56, -42, 1.20],
    [82, -44, 1.25],
    [102, -32, 1.10],
    [126, 6, 1.15],
    [134, 34, 1.20],
    [124, 52, 1.05]
  ];
  for (let ri = 0; ri < parkRockeries.length; ri++) {
    const [rx, rz, rs] = parkRockeries[ri];
    const ry = getVietnamHeritageHeight(rx, rz);
    if (ry < 0.65) continue;
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + randPark() * 0.6;
      const rad = k === 0 ? 0.0 : (0.95 + randPark() * 0.7) * rs;
      const ox = rx + Math.cos(ang) * rad;
      const oz = rz + Math.sin(ang) * rad;
      const oy = getVietnamHeritageHeight(ox, oz);
      const rock = createSculptedRockGeometry(
        7200 + ri * 17 + k,
        (k === 0 ? 1.55 : 0.95) * rs,
        (k === 0 ? 1.10 : 0.62) * rs,
        (k === 0 ? 1.40 : 0.88) * rs,
        1
      );
      rock.rotateY(randPark() * Math.PI * 2);
      rock.translate(ox, oy + 0.16 * rs, oz);
      graniteParts.push(rock);
    }
    for (let f = 0; f < 5; f++) {
      const fa = (f / 5) * Math.PI * 2;
      const fx = rx + Math.cos(fa) * 1.45 * rs;
      const fz = rz + Math.sin(fa) * 1.45 * rs;
      const fy = getVietnamHeritageHeight(fx, fz);
      pushLeafCard(fx, fy + 0.42, fz, 1.45 * rs, 0.95 * rs, fa, 0.35, f % 2 === 0 ? '#2f7228' : '#438938');
    }
  }

  // Merge all batched World-Craft geometries (preserving tight draw-call budget!)
  const batches: Array<THREE.Mesh | null> = [
    makeMergedMesh('WorldCraftStone', stoneParts, ctx.materials.stone, true, true),
    makeMergedMesh('WorldCraftGranite', graniteParts, ctx.materials.granite, false, true),
    makeMergedMesh('WorldCraftPlaster', plasterParts, ctx.materials.whitePlaster, true, true),
    makeMergedMesh('WorldCraftOchre', ochreParts, ctx.materials.yellowOchrePlaster, true, true),
    makeMergedMesh('WorldCraftCrimson', crimsonParts, ctx.materials.crimsonLacquer, true, true),
    makeMergedMesh('WorldCraftDarkWood', darkWoodParts, ctx.materials.darkWood, false, true),
    makeMergedMesh('WorldCraftBronze', bronzeParts, ctx.materials.bronze, false, true),
    makeMergedMesh('WorldCraftGold', goldParts, ctx.materials.gold, false, false),
    makeMergedMesh('WorldCraftTerracottaRoof', roofParts, ctx.materials.terracottaRoof, true, true),
    makeMergedMesh('WorldCraftDarkRoof', darkRoofParts, ctx.materials.darkRoof, true, true),
    makeMergedMesh('WorldCraftSilkLanterns', lanternSilkParts, silkLanternMat, false, false),
    makeMergedMesh('WorldCraftLanternCores', lanternCoreParts, silkCoreMat, false, false),
    makeMergedMesh('WorldCraftWillowBark', foliageBarkParts, ctx.materials.bark, false, true),
    makeMergedMesh('WorldCraftWillowLeaves', foliageLeafParts, leafAtlasMat, false, true),
    makeMergedMesh('WorldCraftShoreLotus', shoreLotusParts, paintedMat, false, true),
    makeMergedMesh('WorldCraftOldQuarterFacades', paintedFacadeParts, paintedMat, true, true)
  ];

  for (const m of batches) {
    if (m) group.add(m);
  }

  const warmPoolMesh = makeMergedMesh(
    'WorldCraftWaterGlowPools',
    glowPoolParts,
    ctx.sharedShaders?.warmLightPool.material ?? silkCoreMat,
    false,
    false
  );
  if (warmPoolMesh) group.add(warmPoolMesh);

  ctx.scene.add(group);
  return {
    group,
    boidsHandles,
    extraDisposables
  };
}
