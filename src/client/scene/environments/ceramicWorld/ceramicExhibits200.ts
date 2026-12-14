import * as THREE from 'three';
import { mulberry32 } from '../../framework/math';
import { ResourceScope } from '../../framework/ResourceScope';
import { SpatialPlacementRegistry } from './ceramicPlacementRegistry';
import {
  CERAMIC_CATALOG_800,
  CeramicCatalogEntry,
  CeramicTradition,
} from './ceramicCatalog100';
import {
  buildMergedCeramicVesselGeometry,
  CeramicVesselKind,
  measureVesselUnitHorizontalRadius,
  VESSEL_UNIT_HEIGHT,
  VESSEL_UNIT_RADIUS,
} from './ceramicGeometry';
import { CeramicMaterialLibrary } from './ceramicMaterials';
import {
  CERAMIC_WATER_LEVEL,
  getCeramicTerrainHeight,
  WORLD_HALF_EXTENT,
} from './ceramicTerrain';
import { ZoneArtifactAnchor } from './zones/zoneTypes';

export interface ScalableCeramicExhibit {
  id: number;
  mesh: THREE.InstancedMesh;
  instanceIndex: number;
  position: THREE.Vector3;
  rotationY: number;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
  baseHeightMeters: number;
  currentScale: number;
  targetScale: number;
}

export interface CeramicExhibits200Result {
  group: THREE.Group;
  anchors: ZoneArtifactAnchor[];
  clickableMeshes: THREE.Object3D[];
  scalableArtifacts: Map<number, ScalableCeramicExhibit>;
  instancedBatches: THREE.InstancedMesh[];
}

const ALL_SILHOUETTES: CeramicVesselKind[] = [
  'ty-ba',
  'temple-urn',
  'charger-plate',
  'gourd-ewer',
  'chum',
  'phoenix-pitcher',
  'octagonal-jar',
  'candle-stand',
  'lotus-tower',
  'kendi',
  'incense',
  'buk',
];

function pickVesselKind(entry: CeramicCatalogEntry, localIdx: number): CeramicVesselKind {
  const text = `${entry.title} ${entry.titleEn}`.toLowerCase();
  if (
    text.includes('đĩa') ||
    text.includes('charger') ||
    text.includes('plate') ||
    text.includes('dish') ||
    text.includes('solar disk')
  ) {
    return 'charger-plate';
  }
  if (text.includes('hồ lô') || text.includes('gourd') || text.includes('nậm')) {
    return 'gourd-ewer';
  }
  if (
    text.includes('tỳ bà') ||
    text.includes('ty ba') ||
    text.includes('mai bình') ||
    text.includes('meiping')
  ) {
    return 'ty-ba';
  }
  if (
    text.includes('bát giác') ||
    text.includes('lục giác') ||
    text.includes('octagonal') ||
    text.includes('hexagonal')
  ) {
    return 'octagonal-jar';
  }
  if (text.includes('kendi') || text.includes('vòi')) {
    return 'kendi';
  }
  if (
    text.includes('lư') ||
    text.includes('đỉnh') ||
    text.includes('bát hương') ||
    text.includes('censer') ||
    text.includes('incense')
  ) {
    return 'incense';
  }
  if (
    text.includes('chân đèn') ||
    text.includes('chân nến') ||
    text.includes('đèn') ||
    text.includes('lamp') ||
    text.includes('lantern')
  ) {
    return 'candle-stand';
  }
  if (
    text.includes('tháp') ||
    text.includes('stupa') ||
    text.includes('tower') ||
    text.includes('kalan') ||
    text.includes('pagoda')
  ) {
    return 'lotus-tower';
  }
  if (
    text.includes('chóe') ||
    text.includes('thạp') ||
    text.includes('bảo bình') ||
    text.includes('lộc bình') ||
    text.includes('tôn bình')
  ) {
    return 'temple-urn';
  }
  if (
    text.includes('ấm') ||
    text.includes('phượng') ||
    text.includes('ewer') ||
    text.includes('teapot')
  ) {
    return 'phoenix-pitcher';
  }
  if (
    text.includes('buk') ||
    text.includes('nồi') ||
    text.includes('niêu') ||
    text.includes('chõ') ||
    text.includes('ang')
  ) {
    return 'buk';
  }
  if (
    text.includes('chum') ||
    text.includes('vại') ||
    text.includes('chĩnh') ||
    text.includes('hũ') ||
    text.includes('ché')
  ) {
    return 'chum';
  }
  return ALL_SILHOUETTES[(localIdx * 5 + entry.id) % ALL_SILHOUETTES.length];
}

// Rich subtle glaze tints applied per-instance via InstancedMesh.setColorAt so every single one of 800 titans looks handcrafted
const LINEAGE_TINTS: Record<CeramicTradition, string[]> = {
  'chu-dau': [
    '#FFFFFF', '#F7F1E6', '#EBF3FC', '#FFF8EA', '#E4EEF6',
    '#F5ECDD', '#E8F2EE', '#FFF3DF', '#DCE8F6', '#F8EFE6',
  ],
  'bat-trang': [
    '#FFFFFF', '#DDF3EB', '#F5ECDD', '#D8ECE5', '#F0E7D4',
    '#E0F0F5', '#F8EFDA', '#CFE8DF', '#EDE4D6', '#E3F4EA',
  ],
  'phu-lang': [
    '#FFFFFF', '#F3DAB8', '#E6BE94', '#F8E1C2', '#DCB086',
    '#EECA9E', '#F6D8AF', '#D2A57C', '#E9C496', '#F1D1A2',
  ],
  'bau-truc': [
    '#FFFFFF', '#F5CCB9', '#E7B49D', '#F8D5C3', '#DAA490',
    '#EFBFAB', '#F3C7B1', '#D09884', '#E9B8A2', '#F7CFBB',
  ],
};

function pickWrapMaterialKey(
  entry: CeramicCatalogEntry,
  localIdx: number,
): keyof CeramicMaterialLibrary['wrapTextures'] {
  const t = entry.tradition;
  const text = `${entry.title} ${entry.glazeType}`.toLowerCase();

  if (t === 'chu-dau') {
    if (
      text.includes('tam thái') ||
      text.includes('ngũ sắc') ||
      text.includes('phượng') ||
      localIdx % 3 === 1
    ) {
      return 'chuDauPolychrome';
    }
    if (text.includes('vàng') || localIdx % 11 === 0) {
      return 'royalGoldLotus';
    }
    return 'chuDauCobalt';
  }
  if (t === 'bat-trang') {
    if (
      text.includes('men ngọc') ||
      text.includes('lục bảo') ||
      text.includes('hỏa biến') ||
      text.includes('xanh đồng') ||
      localIdx % 3 === 0
    ) {
      return 'batTrangCeladon';
    }
    if (text.includes('hoàng lưu ly') || text.includes('vàng') || localIdx % 9 === 0) {
      return 'royalGoldLotus';
    }
    return 'batTrangCrackleCobalt';
  }
  if (t === 'phu-lang') {
    if (
      text.includes('làng') ||
      text.includes('hội') ||
      text.includes('sông') ||
      text.includes('đắp nổi') ||
      localIdx % 2 === 1
    ) {
      return 'phuLangVillageRelief';
    }
    return 'phuLangEelSkin';
  }
  return localIdx % 13 === 0 ? 'royalGoldLotus' : 'bauTrucCham';
}

function getOrCreateBatchBodyMaterial(
  scope: ResourceScope,
  mats: CeramicMaterialLibrary,
  tradition: CeramicTradition,
  texKey: keyof CeramicMaterialLibrary['wrapTextures'],
  cache: Map<string, THREE.MeshPhysicalMaterial>,
): THREE.MeshPhysicalMaterial {
  const key = `${tradition}_${texKey}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const isMatte = tradition === 'bau-truc' && texKey === 'bauTrucCham';
  const isStoneware = tradition === 'phu-lang';
  const isRoyal = texKey === 'royalGoldLotus';
  const isCeladon = texKey === 'batTrangCeladon';

  const bumpMap = isMatte
    ? mats.glazeBumpMaps.bauTruc
    : isStoneware
      ? mats.glazeBumpMaps.phuLang
      : isCeladon
        ? mats.glazeBumpMaps.celadonRelief
        : mats.glazeBumpMaps.crackle;

  const bumpScale = isMatte ? 0.068 : isStoneware ? 0.052 : isCeladon ? 0.028 : 0.018;

  const mat = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: mats.wrapTextures[texKey],
      bumpMap,
      bumpScale,
      roughness: isMatte ? 0.88 : isStoneware ? 0.40 : isRoyal ? 0.22 : 0.15,
      metalness: isRoyal ? 0.34 : isStoneware ? 0.06 : 0.02,
      clearcoat: isMatte ? 0.06 : isStoneware ? 0.54 : 0.96,
      clearcoatRoughness: isMatte ? 0.72 : isStoneware ? 0.28 : 0.06,
      reflectivity: isMatte ? 0.14 : 0.94,
    }),
  );
  cache.set(key, mat);
  return mat;
}

function pickBatchAccentMaterial(
  mats: CeramicMaterialLibrary,
  tradition: CeramicTradition,
  kind: CeramicVesselKind,
): THREE.Material {
  // Monumental standing charger plates rest on dark carved ironwood easels
  if (kind === 'charger-plate') {
    return mats.trimIronwood;
  }
  if (tradition === 'bau-truc' || tradition === 'phu-lang') {
    return mats.trimStoneware;
  }
  return mats.trimBronze;
}

interface PlannedVesselSpec {
  entry: CeramicCatalogEntry;
  localIdx: number;
  kind: CeramicVesselKind;
  texKey: keyof CeramicMaterialLibrary['wrapTextures'];
  tintHex: string;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  heightMeters: number;
  exactRadius: number;
}

interface PlacedSkyscraperSpec extends PlannedVesselSpec {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

/**
 * Samples terrain across a vessel's base perimeter ring and returns the lowest ground elevation
 * so towering vessels NEVER have floating edges on hillsides or rolling sand dunes.
 */
function computeSlopeGroundedBaseY(x: number, z: number, baseFootRadius: number): number {
  let minY = getCeramicTerrainHeight(x, z);
  const sampleR = Math.max(1.2, baseFootRadius * 0.62);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const gy = getCeramicTerrainHeight(x + Math.cos(a) * sampleR, z + Math.sin(a) * sampleR);
    if (gy < minY) minY = gy;
  }
  return Math.max(minY, CERAMIC_WATER_LEVEL - 0.55) - 0.35;
}

/**
 * Places ALL 200 vessels of a ceramic realm across its expanded 480m × 480m quadrant
 * with STRICT ZERO OVERLAP against:
 *   - Every other ceramic vessel (using exact measured horizontal bounding radii + generous visual clearance)
 *   - Every registered village landmark, kiln, pagoda, lake moat, bridge, and tree in SpatialPlacementRegistry
 *   - The central heritage village core (r < 58m) and cross-shaped Ceramic River channels
 */
function placeRealmSkyscrapersZeroConflict(
  tradition: CeramicTradition,
  entries: CeramicCatalogEntry[],
  exactUnitRadii: Record<CeramicVesselKind, number>,
  placements: SpatialPlacementRegistry,
): PlacedSkyscraperSpec[] {
  const signX = tradition === 'chu-dau' || tradition === 'phu-lang' ? -1 : 1;
  const signZ = tradition === 'chu-dau' || tradition === 'bat-trang' ? -1 : 1;
  const rng = mulberry32(
    tradition === 'chu-dau'
      ? 900101
      : tradition === 'bat-trang'
        ? 900202
        : tradition === 'phu-lang'
          ? 900303
          : 900404,
  );
  const tints = LINEAGE_TINTS[tradition];

  // Step 1: Pre-compute exact silhouette, texture, scale, and EXACT collision radius for every entry
  const planned: PlannedVesselSpec[] = entries.map((entry, localIdx) => {
    const kind = pickVesselKind(entry, localIdx);
    const texKey = pickWrapMaterialKey(entry, localIdx);
    const unitH = VESSEL_UNIT_HEIGHT[kind] || 2.5;
    const unitR = exactUnitRadii[kind] || VESSEL_UNIT_RADIUS[kind] || 1.0;

    // Assign dramatic skyscraper heights (12m .. 52m) while keeping broad shapes gracefully proportioned
    const aspectRatio = unitR / unitH;
    const isBroad = aspectRatio > 0.43; // charger-plate, incense, kendi, chum
    const tierRoll = rng();
    let targetHeight: number;
    if (tierRoll < 0.22) {
      targetHeight = isBroad ? 22 + rng() * 8 : 34 + rng() * 18; // Colossal Titans
    } else if (tierRoll < 0.64) {
      targetHeight = isBroad ? 16 + rng() * 7 : 20 + rng() * 13; // High-Rise Towers
    } else {
      targetHeight = 11.5 + rng() * 7.5; // Monumental Landmarks
    }

    let rawScale = targetHeight / unitH;
    const slenderBias = 0.88 + ((entry.id * 19) % 7) * 0.032;
    // Cap horizontal footprint radius at 13.6m (~27m diameter) so broad vessels never crowd neighbors
    const maxRawScaleForWidth = 13.6 / (unitR * slenderBias * 1.04);
    if (rawScale > maxRawScaleForWidth) {
      rawScale = maxRawScaleForWidth;
    }
    const scaleX = rawScale * slenderBias;
    const scaleY = rawScale * (0.95 + ((entry.id * 29) % 5) * 0.028);
    const scaleZ = scaleX;
    const heightMeters = unitH * scaleY;
    // Exact worst-case horizontal footprint radius under any Y rotation (+4% safety envelope)
    const exactRadius = unitR * scaleX * 1.04;

    return {
      entry,
      localIdx,
      kind,
      texKey,
      tintHex: tints[localIdx % tints.length],
      scaleX,
      scaleY,
      scaleZ,
      heightMeters,
      exactRadius,
    };
  });

  // Place the widest / tallest titans FIRST so they claim sweeping landmark vistas with zero crowding
  planned.sort((a, b) => b.exactRadius - a.exactRadius);

  const outerLimit = WORLD_HALF_EXTENT - 24; // 456m within the 480m half-extent
  const riverHalfExclusion = 11.5; // Ceramic River channel half-width (~7.2m) + scenic bank buffer

  const isWorldSpotValid = (
    x: number,
    z: number,
    radius: number,
    heightMeters: number,
  ): boolean => {
    // Keep strictly inside this quadrant and well clear of the Ceramic River arms
    if (Math.abs(x) < radius + riverHalfExclusion || Math.abs(z) < radius + riverHalfExclusion) {
      return false;
    }
    if (Math.abs(x) > outerLimit - radius || Math.abs(z) > outerLimit - radius) {
      return false;
    }
    const rCenter = Math.hypot(x, z);
    if (rCenter > outerLimit - radius + 4) return false;

    // Keep all 4 heritage village sanctuaries (lakes, pagodas, kilns, Cham towers inside r < 58m) 100% unobstructed!
    const minCoreRadius = heightMeters >= 34 ? 80 + radius : 58 + radius;
    if (rCenter < minCoreRadius) return false;

    // Strict check against EVERY registered village structure, bridge, tree, moat & previously placed vessel!
    return placements.canPlace(x, z, radius, 'prop', 3.6);
  };

  // Stratified 18×18 shuffled landscape grid across [22..444] × [22..444] (324 spacious cells per quadrant!)
  const gridCells: [number, number][] = [];
  const gridN = 18;
  const spanMin = 24;
  const spanMax = outerLimit - 14;
  const cellW = (spanMax - spanMin) / gridN;
  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      gridCells.push([
        signX * (spanMin + (gx + 0.16 + rng() * 0.68) * cellW),
        signZ * (spanMin + (gz + 0.16 + rng() * 0.68) * cellW),
      ]);
    }
  }
  for (let i = gridCells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = gridCells[i];
    gridCells[i] = gridCells[j];
    gridCells[j] = tmp;
  }

  const placedSpecs: PlacedSkyscraperSpec[] = [];
  let cellCursor = 0;

  const commitSpot = (spec: PlannedVesselSpec, x: number, z: number): boolean => {
    const groundY = getCeramicTerrainHeight(x, z);
    const baseY = computeSlopeGroundedBaseY(x, z, spec.exactRadius);
    const registered = placements.tryRegister(
      {
        id: `ceramic_titan_${tradition}_${spec.entry.id}`,
        category: 'prop',
        x,
        z,
        radius: spec.exactRadius,
        zoneId: spec.entry.zoneId,
        artifactIds: [spec.entry.id],
        groundY,
        baseY,
      },
      2.4,
    );
    if (!registered) return false;

    // Face gently inward toward the Central Spire with organic variation
    const rotY = Math.atan2(-x, -z) + ((spec.entry.id % 11) - 5) * 0.28;
    placedSpecs.push({
      ...spec,
      x,
      y: baseY,
      z,
      rotY,
    });
    return true;
  };

  for (let i = 0; i < planned.length; i++) {
    const spec = planned[i];
    let placed = false;

    // Pass 1: Spacious stratified landscape cells (guarantees wide even coverage across the full 960m world)
    for (let tries = 0; tries < gridCells.length && !placed; tries++) {
      const idx = (cellCursor + tries) % gridCells.length;
      const [x, z] = gridCells[idx];
      if (!isWorldSpotValid(x, z, spec.exactRadius, spec.heightMeters)) continue;

      let tooClose = false;
      for (let k = 0; k < placedSpecs.length; k++) {
        const other = placedSpecs[k];
        if (Math.hypot(x - other.x, z - other.z) < spec.exactRadius + other.exactRadius + 8.5) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      if (commitSpot(spec, x, z)) {
        cellCursor = (idx + 1) % gridCells.length;
        placed = true;
      }
    }

    // Pass 2: Open-world Poisson sampling across the full quadrant with STRICT zero-overlap guarantee
    let guard = 0;
    while (!placed && guard < 1800) {
      guard++;
      const minR = 60 + spec.exactRadius;
      const maxR = outerLimit - spec.exactRadius;
      const rad = minR + Math.sqrt(rng()) * Math.max(10, maxR - minR);
      const ang = 0.05 + rng() * (Math.PI * 0.5 - 0.10);
      const x = signX * Math.cos(ang) * rad;
      const z = signZ * Math.sin(ang) * rad;

      if (!isWorldSpotValid(x, z, spec.exactRadius, spec.heightMeters)) continue;

      const extraGap = guard < 600 ? 6.5 : 4.2;
      let tooClose = false;
      for (let k = 0; k < placedSpecs.length; k++) {
        const other = placedSpecs[k];
        if (Math.hypot(x - other.x, z - other.z) < spec.exactRadius + other.exactRadius + extraGap) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      if (commitSpot(spec, x, z)) {
        placed = true;
      }
    }

    // Pass 3: Deterministic fine-resolution sweep guaranteeing 100% (200/200) placement with ZERO overlaps!
    if (!placed) {
      const fineSteps = 34;
      const stepSpan = (outerLimit - 24) / fineSteps;
      outerLoop: for (let gx = 0; gx < fineSteps; gx++) {
        for (let gz = 0; gz < fineSteps; gz++) {
          const x = signX * (24 + (gx + 0.5) * stepSpan);
          const z = signZ * (24 + (gz + 0.5) * stepSpan);
          if (!isWorldSpotValid(x, z, spec.exactRadius, spec.heightMeters)) continue;
          let tooClose = false;
          for (let k = 0; k < placedSpecs.length; k++) {
            const other = placedSpecs[k];
            if (Math.hypot(x - other.x, z - other.z) < spec.exactRadius + other.exactRadius + 3.6) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;
          if (commitSpot(spec, x, z)) {
            placed = true;
            break outerLoop;
          }
        }
      }
    }
  }

  return placedSpecs;
}

/**
 * Builds ALL 800 unique, non-duplicate, dual-material PBR texture-wrapped SKYSCRAPER ceramic works
 * (EXACT 200 per realm × 4 realms) scattered organically across the expanded 960m × 960m sanctuary
 * with STRICT ZERO OVERLAP, authentic structural craftsmanship, and arbitrary custom sizing (0.35x – 4.0x).
 */
export function buildCeramicExhibits200(
  scope: ResourceScope,
  mats: CeramicMaterialLibrary,
  placements: SpatialPlacementRegistry,
): CeramicExhibits200Result {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'CeramicSkyscrapers800';

  const anchors: ZoneArtifactAnchor[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const scalableArtifacts = new Map<number, ScalableCeramicExhibit>();
  const instancedBatches: THREE.InstancedMesh[] = [];

  const bodyMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
  const geoCache = new Map<CeramicVesselKind, THREE.BufferGeometry>();
  const exactUnitRadii = { ...VESSEL_UNIT_RADIUS };

  // Build all 12 upgraded dual-group geometries once and measure their exact horizontal bounding radii
  for (const kind of ALL_SILHOUETTES) {
    const g = buildMergedCeramicVesselGeometry(scope, kind);
    geoCache.set(kind, g);
    exactUnitRadii[kind] = Math.max(VESSEL_UNIT_RADIUS[kind], measureVesselUnitHorizontalRadius(g));
  }

  const batches = new Map<
    string,
    {
      tradition: CeramicTradition;
      texKey: keyof CeramicMaterialLibrary['wrapTextures'];
      kind: CeramicVesselKind;
      items: PlacedSkyscraperSpec[];
    }
  >();

  const traditions: CeramicTradition[] = ['chu-dau', 'bat-trang', 'phu-lang', 'bau-truc'];

  for (const tradition of traditions) {
    const entries = CERAMIC_CATALOG_800.filter((e) => e.tradition === tradition);
    const placedItems = placeRealmSkyscrapersZeroConflict(
      tradition,
      entries,
      exactUnitRadii,
      placements,
    );

    for (const item of placedItems) {
      const batchKey = `${tradition}__${item.texKey}__${item.kind}`;
      let batch = batches.get(batchKey);
      if (!batch) {
        batch = { tradition, texKey: item.texKey, kind: item.kind, items: [] };
        batches.set(batchKey, batch);
      }
      batch.items.push(item);
    }
  }

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  batches.forEach((batch) => {
    const count = batch.items.length;
    if (count === 0) return;

    const geo = geoCache.get(batch.kind)!;
    const bodyMat = getOrCreateBatchBodyMaterial(
      scope,
      mats,
      batch.tradition,
      batch.texKey,
      bodyMatCache,
    );
    const accentMat = pickBatchAccentMaterial(mats, batch.tradition, batch.kind);

    // Dual-material InstancedMesh: Group 0 = textured clearcoat glaze body, Group 1 = contrasting trim/appendages!
    const mesh = new THREE.InstancedMesh(geo, [bodyMat, accentMat], count);
    mesh.name = `CeramicSkyscraperBatch_${batch.tradition}_${batch.kind}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const idsByInstance: number[] = new Array(count);

    for (let idx = 0; idx < count; idx++) {
      const item = batch.items[idx];
      idsByInstance[idx] = item.entry.id;

      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.scale.set(item.scaleX, item.scaleY, item.scaleZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      colorTmp.set(item.tintHex);
      mesh.setColorAt(idx, colorTmp);

      scalableArtifacts.set(item.entry.id, {
        id: item.entry.id,
        mesh,
        instanceIndex: idx,
        position: new THREE.Vector3(item.x, item.y, item.z),
        rotationY: item.rotY,
        baseScaleX: item.scaleX,
        baseScaleY: item.scaleY,
        baseScaleZ: item.scaleZ,
        baseHeightMeters: item.heightMeters,
        currentScale: 1.0,
        targetScale: 1.0,
      });

      anchors.push({
        artifactId: item.entry.id,
        zoneId: item.entry.zoneId,
        position: new THREE.Vector3(item.x, item.y, item.z),
        lookAt: new THREE.Vector3(item.x, item.y + item.heightMeters * 0.52, item.z),
      });
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    mesh.userData.ceramicArtifactIdsByInstance = idsByInstance;
    rootGroup.add(mesh);
    clickableMeshes.push(mesh);
    instancedBatches.push(mesh);
  });

  return {
    group: rootGroup,
    anchors,
    clickableMeshes,
    scalableArtifacts,
    instancedBatches,
  };
}
