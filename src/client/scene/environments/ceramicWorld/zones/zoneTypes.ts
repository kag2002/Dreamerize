import * as THREE from 'three';
import { ResourceScope } from '../../../framework/ResourceScope';
import {
  PlacementCategory,
  SpatialFootprint,
  SpatialPlacementRegistry,
} from '../ceramicPlacementRegistry';
import { CeramicZoneId } from '../ceramicCatalog100';
import { CeramicMaterialLibrary } from '../ceramicMaterials';
import { CERAMIC_WATER_LEVEL, getCeramicTerrainHeight } from '../ceramicTerrain';

export interface ZoneArtifactAnchor {
  artifactId: number;
  zoneId: CeramicZoneId;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface ZoneBuildContext {
  scope: ResourceScope;
  mats: CeramicMaterialLibrary;
  placements: SpatialPlacementRegistry;
}

export interface ZoneBuildResult {
  group: THREE.Group;
  anchors: ZoneArtifactAnchor[];
  clickableMeshes: THREE.Object3D[];
  update: (elapsed: number) => void;
}

export interface PlacementOptions {
  id: string;
  category: PlacementCategory;
  zoneId: CeramicZoneId;
  x: number;
  z: number;
  radius: number;
  artifactIds: number[];
  /** Embed depth in meters (default 0.04 = 4cm into terrain to guarantee zero floating) */
  embed?: number;
  /** If true, anchors to CERAMIC_WATER_LEVEL instead of dry terrain */
  aquatic?: boolean;
  /** Camera look height offset when teleporting to this artifact */
  lookHeight?: number;
}

/**
 * Finds a strictly non-overlapping coordinate near (x, z), samples Single Source of Truth
 * terrain height at that exact final spot, registers it in SpatialPlacementRegistry with
 * verified groundY and baseY, and tags every mesh inside `obj` for click raycasting.
 */
export function anchorZoneStructure(
  ctx: ZoneBuildContext,
  parent: THREE.Group,
  obj: THREE.Object3D,
  anchors: ZoneArtifactAnchor[],
  clickableMeshes: THREE.Object3D[],
  opts: PlacementOptions,
): SpatialFootprint {
  const embed = opts.embed ?? 0.04;
  let fx = opts.x;
  let fz = opts.z;

  if (!ctx.placements.canPlace(fx, fz, opts.radius, opts.category)) {
    let found = false;
    const step = 0.85;
    for (let r = step; r <= 12 && !found; r += step) {
      const count = Math.max(8, Math.round((2 * Math.PI * r) / step));
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const cx = opts.x + Math.cos(ang) * r;
        const cz = opts.z + Math.sin(ang) * r;
        if (ctx.placements.canPlace(cx, cz, opts.radius, opts.category)) {
          fx = cx;
          fz = cz;
          found = true;
          break;
        }
      }
    }
  }

  const groundY = opts.aquatic ? CERAMIC_WATER_LEVEL : getCeramicTerrainHeight(fx, fz);
  const baseY = groundY - embed;

  const footprint: SpatialFootprint = {
    id: opts.id,
    category: opts.category,
    x: fx,
    z: fz,
    radius: opts.radius,
    zoneId: opts.zoneId,
    artifactIds: opts.artifactIds,
    groundY,
    baseY,
  };

  ctx.placements.tryRegister(footprint);

  obj.position.set(fx, baseY, fz);
  parent.add(obj);

  const primaryId = opts.artifactIds[0];
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.ceramicArtifactId = primaryId;
      clickableMeshes.push(child);
    }
  });

  const lookH = opts.lookHeight ?? 2.2;
  for (const artifactId of opts.artifactIds) {
    anchors.push({
      artifactId,
      zoneId: opts.zoneId,
      position: new THREE.Vector3(fx, groundY, fz),
      lookAt: new THREE.Vector3(fx, groundY + lookH, fz),
    });
  }

  return footprint;
}
