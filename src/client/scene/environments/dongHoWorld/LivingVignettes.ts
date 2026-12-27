import * as THREE from 'three';
import {
  BiomeId,
  DONG_HO_BIOMES,
  dongHoArtworks200,
  DongHoArtworkEntry,
} from './dongHoWorldBible';
import {
  createWoodblockShadowMaterial,
  SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import { WoodblockPopUpActor } from './WoodblockStampFactory';
import { classifyDongHoArtworkRole } from './DongHoArtworkRoles';
import { groundHeightAt, WATER_LEVEL } from './BiomesBuilder';

export interface VignetteProximityAnchor {
  id: string;
  artworkIds: string[];
  position: THREE.Vector3;
  radius: number;
}

export interface BuiltLivingVignettes {
  vignettesGroup: THREE.Group;
  actors: WoodblockPopUpActor[];
  clickableMeshes: THREE.Object3D[];
  proximityAnchors: VignetteProximityAnchor[];
  artworkLocations: Map<string, THREE.Vector3>;
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Architectural landmark clearance circles (x, z, radius) so NO artwork
 * ever clips into the Village Gate, Đình Làng Pavilion, Lotus Bridge, Moon Gate,
 * or Epic Mountain Screen!
 */
const ARCHITECTURAL_EXCLUSIONS: { x: number; z: number; r: number }[] = [
  { x: 0, z: 108.0, r: 10.5 }, // Zone 1: Cổng Làng Đông Hồ
  { x: 0, z: 92.0, r: 9.5 }, // Zone 1: Chợ Tết Plaza core
  { x: 0, z: -4.2, r: 13.5 }, // Zone 2: Mái Đình Làng & Trống Hội
  { x: 0, z: 19.0, r: 12.5 }, // Zone 2: POI camera & front courtyard sightline
  { x: 80.0, z: -12.0, r: 11.0 }, // Zone 4: Cầu Gỗ Cong Hồ Sen
  { x: -66.0, z: -116.0, r: 10.5 }, // Zone 5: Cổng Tròn Tứ Bình
  // Zone 6: Núi Bình Phong Sử Thi (full 3-peak footprint so zero scrolls clip into mountains!)
  { x: 62.0, z: -132.0, r: 24.0 },
  { x: 40.0, z: -132.0, r: 18.0 },
  { x: 84.0, z: -132.0, r: 18.0 },
  // Keep every zone's POI camera approach corridor clear of scroll stands & tall actors
  { x: 0, z: 116.0, r: 9.5 },
  { x: -104.0, z: 12.0, r: 9.5 },
  { x: 104.0, z: 12.0, r: 9.5 },
  { x: -66.0, z: -84.0, r: 9.5 },
  { x: 62.0, z: -86.0, r: 10.5 },
];

/**
 * Places ALL 200 authentic Dong Ho woodblock artworks across all 6 interconnected
 * village biomes in spacious, breathing concentric courtyard & meadow rings
 * (zero overlap with living creatures or village architecture).
 *
 * Scenery/inanimate objects blend into the map as borderless 2D double-sided props
 * at natural world scale; living creatures/people animate with action-specific motion!
 */
export function buildLivingVignettes(
  shared: SharedWoodblockUniforms,
  maxAnisotropy: number,
): BuiltLivingVignettes {
  const vignettesGroup = new THREE.Group();
  vignettesGroup.name = 'DongHo200LivingVignettes';

  const actors: WoodblockPopUpActor[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const proximityAnchors: VignetteProximityAnchor[] = [];
  const artworkLocations = new Map<string, THREE.Vector3>();
  const sharedShadowMat = createWoodblockShadowMaterial(shared);

  const byZone = new Map<BiomeId, DongHoArtworkEntry[]>();
  for (const b of DONG_HO_BIOMES) byZone.set(b.id, []);
  for (const art of dongHoArtworks200) {
    byZone.get(art.zone)?.push(art);
  }

  const globalPlaced: { x: number; z: number; pad: number }[] = [];

  for (const biome of DONG_HO_BIOMES) {
    const list = byZone.get(biome.id) ?? [];
    const [cx, cz] = biome.center;

    // Distribute artworks across 3 spacious organic rings around each biome center
    // Inner ring (r ~ 20-23m), Mid ring (r ~ 33-37m), Outer meadow ring (r ~ 47-53m)
    const ringCapacities = [
      Math.min(11, Math.ceil(list.length * 0.3)),
      Math.min(16, Math.ceil(list.length * 0.4)),
      Math.max(1, list.length),
    ];
    const ringRadii = [21.5, 35.5, 49.5];

    let placedInBiome = 0;

    for (let ringIdx = 0; ringIdx < 3 && placedInBiome < list.length; ringIdx++) {
      const cap =
        ringIdx === 2
          ? list.length - placedInBiome
          : Math.min(ringCapacities[ringIdx], list.length - placedInBiome);
      const baseR = ringRadii[ringIdx];
      const angleOffset = biome.id * 0.72 + ringIdx * 0.45;

      for (let slot = 0; slot < cap && placedInBiome < list.length; slot++) {
        const art = list[placedInBiome++];
        const roleProfile = classifyDongHoArtworkRole(art);
        const isScenery = roleProfile.role === 'scenery';
        const clampedAspect = THREE.MathUtils.clamp(art.aspect || 1.0, 0.58, 1.85);
        const baseHeight =
          (ringIdx === 0 ? 4.25 : ringIdx === 1 ? 4.55 : 4.95) *
          roleProfile.worldScale;
        const aspectScale = clampedAspect < 0.85 ? 1.06 : clampedAspect > 1.45 ? 0.88 : 1.0;
        const height = baseHeight * aspectScale;
        const width = height * clampedAspect;
        const pad = Math.max(isScenery ? 5.0 : 4.4, width * 0.62);

        const baseAng = angleOffset + (slot / Math.max(1, cap)) * Math.PI * 2;
        let x = cx + Math.cos(baseAng) * baseR;
        let z = cz + Math.sin(baseAng) * baseR;

        // Nudge organically away from architectural exclusions or nearby placed artworks
        for (let attempt = 0; attempt < 24; attempt++) {
          const angShift = attempt === 0 ? 0 : (attempt % 2 === 0 ? 1 : -1) * Math.ceil(attempt / 2) * 0.14;
          const rShift = (Math.sin(art.index * 1.7 + attempt) * 2.4) + Math.floor(attempt / 8) * 4.5;
          const candAng = baseAng + angShift;
          const candR = baseR + rShift;
          const px = cx + Math.cos(candAng) * candR;
          const pz = cz + Math.sin(candAng) * candR;

          let blocked = false;
          for (const ex of ARCHITECTURAL_EXCLUSIONS) {
            if (Math.hypot(px - ex.x, pz - ex.z) < ex.r + 3.0) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            for (let k = 0; k < globalPlaced.length; k++) {
              const gp = globalPlaced[k];
              if (Math.hypot(px - gp.x, pz - gp.z) < Math.max(6.8, (pad + gp.pad) * 0.92)) {
                blocked = true;
                break;
              }
            }
          }
          if (!blocked) {
            x = px;
            z = pz;
            break;
          }
        }

        globalPlaced.push({ x, z, pad });

        const terrainY = groundHeightAt(x, z);
        const isOverWater = biome.id === 4 && terrainY < WATER_LEVEL + 0.05;
        // Never sink feet/plinths below ground heightfield
        const y = isOverWater ? WATER_LEVEL + 0.14 : terrainY + 0.02;

        const facingYaw = Math.atan2(cx - x, cz - z);

        const actor = new WoodblockPopUpActor(shared, {
          motifType: art.motifType,
          imageUrl: art.imageUrl,
          artworkIds: [art.id],
          width,
          height,
          priority: biome.id - 1 + ringIdx,
          waveAmp: isScenery ? 0.032 : isOverWater ? 0.035 : 0.022,
          waveFreq: isScenery ? 1.15 : isOverWater ? 1.45 : 1.2,
          includeGroundShadow: !isOverWater,
          maxAnisotropy,
          sharedShadowMat,
          choreographyMode: roleProfile.action,
          role: roleProfile.role,
          altitudeOffset: roleProfile.altitudeOffset,
        });

        actor.group.position.set(x, y, z);
        actor.basePosition.set(x, y, z);
        actor.baseRotationY = facingYaw;
        actor.group.rotation.y = facingYaw;
        actor.swayPhase = art.index * 0.618;
        actor.group.userData = { isOverWater };

        vignettesGroup.add(actor.group);
        actors.push(actor);
        clickableMeshes.push(actor.hitProxy);

        const anchorPos = new THREE.Vector3(x, y + height * 0.45, z);
        artworkLocations.set(art.id, anchorPos);
        proximityAnchors.push({
          id: art.id,
          artworkIds: [art.id],
          position: anchorPos,
          radius: 7.2,
        });
      }
    }
  }

  const update = (elapsed: number, delta: number, cameraPos: THREE.Vector3) => {
    for (let i = 0; i < actors.length; i++) {
      actors[i].updateMotion(elapsed, delta, cameraPos);
    }
  };

  const dispose = () => {
    sharedShadowMat.dispose();
    for (const actor of actors) {
      actor.dispose();
    }
  };

  return {
    vignettesGroup,
    actors,
    clickableMeshes,
    proximityAnchors,
    artworkLocations,
    update,
    dispose,
  };
}
