import * as THREE from 'three';
import {
  VietnamBuilderContext,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createGableRoofGeometry,
  createHaLongKarstGeometry,
  createHueImperialHipRoofGeometry,
  createIncenseSmokeSystem,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createRibbedLanternShellGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial,
  mergeNormalized,
  mulberry32
} from '../vietnamGeometryHelpers';
import {
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createCarvedDragonBalustradeParts,
  createCarvedTurtleSteleParts,
  createDongSonDrum3DParts,
  createGuardianBeastParts,
  createPiercedBalustradeParts,
  createRealisticAncientBanyanParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createSignagePlaqueMesh,
  createSmoothTaperedTubeGeometry,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createKhauCutGableParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  createMergedMesh,
  registerAnimatedUniform,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import { buildThangLongCitadelComplex } from '../thangLongCitadelBuilder';



export function registerUniform(
  ctx: VietnamBuilderContext,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>,
  u: { uTime: { value: number }; uWindSpeed?: { value: number } }
): void {
  registerAnimatedUniform(ctx.animatedUniforms, flagUniforms, u, false);
}


export function addIncenseSmoke(
  ctx: VietnamBuilderContext,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>,
  group: THREE.Group,
  sources: Array<{ x: number; y: number; z: number; scale?: number }>,
  name: string
): void {
  if (sources.length === 0) return;
  const smoke = createIncenseSmokeSystem(sources, ctx.sharedShaders?.incenseSmoke);
  smoke.mesh.name = name;
  group.add(smoke.mesh);
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(smoke.mesh.material as THREE.Material);
    registerUniform(ctx, flagUniforms, smoke.uniforms);
  }
}


export function addWavingFlagMat(
  ctx: VietnamBuilderContext,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>,
  opts: { waveScale?: number; color?: THREE.ColorRepresentation; showStar?: boolean }
): THREE.ShaderMaterial {
  if (ctx.sharedShaders) {
    return ctx.sharedShaders.getWavingFlag(opts).material;
  }
  const { material, uniforms } = createWavingSilkFlagMaterial(opts);
  ctx.extraMaterials.push(material);
  registerUniform(ctx, flagUniforms, uniforms);
  return material;
}


export function addMergedMesh(
  group: THREE.Group,
  parts: THREE.BufferGeometry[],
  material: THREE.Material,
  name: string,
  castShadow = true,
  receiveShadow = true,
  worldUvMeters?: number
): void {
  if (parts.length === 0) return;
  const mesh = createMergedMesh(name, parts, material, castShadow, receiveShadow);
  if (worldUvMeters && worldUvMeters > 0) {
    applyWorldBoxUV(mesh.geometry, worldUvMeters);
  }
  group.add(mesh);
}


export function makeBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.BufferGeometry {
  return transformGeometryXZY(
    new THREE.BoxGeometry(Math.max(0.02, w), Math.max(0.02, h), Math.max(0.02, d)),
    x,
    y,
    z,
    0,
    0,
    rotY
  );
}


export function makeCylinder(
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotZ = 0,
  rotY = 0
): THREE.BufferGeometry {
  return transformGeometryXZY(
    new THREE.CylinderGeometry(
      Math.max(0.01, rTop),
      Math.max(0.01, rBot),
      Math.max(0.02, h),
      segs
    ),
    x,
    y,
    z,
    rotX,
    rotZ,
    rotY
  );
}


export /**
 * Adds radiating limestone arch voussoirs, impost caps, and recessed timber doors to a portal.
 */
function addPortalVoussoirsAndDoors(
  stoneParts: THREE.BufferGeometry[],
  woodParts: THREE.BufferGeometry[],
  cx: number,
  wallY: number,
  cz: number,
  gateDepth: number,
  archWidth: number,
  archHeight: number
): void {
  const haw = archWidth * 0.5;
  const springY = Math.max(0.15, archHeight - haw);

  // FIX HT-02: Authentic flush stone jambs & threshold ONLY (removed ahistorical protruding Roman arch voussoirs!)
  for (const side of [-1, 1]) {
    const jx = cx + side * (haw + 0.14);
    stoneParts.push(makeBox(0.28, springY, gateDepth + 0.08, jx, wallY + springY * 0.5, cz));
  }

  stoneParts.push(makeBox(archWidth + 0.56, 0.20, gateDepth + 0.24, cx, wallY + 0.06, cz));

  const doorH = springY * 0.94;
  const leafW = Math.min(haw * 0.85, 1.35);
  for (const side of [-1, 1]) {
    stoneParts.push(
      makeBox(0.18, 0.22, 0.22, cx + side * (haw - 0.14), wallY + 0.15, cz + gateDepth * 0.28)
    );
    woodParts.push(
      makeBox(
        0.16,
        doorH,
        leafW,
        cx + side * (haw - 0.18),
        wallY + doorH * 0.5 + 0.10,
        cz + gateDepth * 0.28 - leafW * 0.5 + 0.12
      )
    );
  }
}
