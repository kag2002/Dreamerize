import * as THREE from 'three';
import {
  createDongSonBronzeTextures,
  createRedEmblemSailTexture,
  VIETNAM_WATER_LEVEL
} from '../../shaders/vietnamHeritageShader';
import {
  VietnamBuilderContext,
  ExclusionCircle,
  JunkBoatMotion,
  clamp01,
  mulberry32,
  noise2D,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createGableRoofGeometry,
  createHueImperialHipRoofGeometry,
  createNotchedLotusPadGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts
} from './vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createDongSonDrum3DParts,
  createAngularTankParts,
  createMonumentalLotusParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createCuaVongParts,
  createBasReliefPanelParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from './vietnamMotifHelpers';
import {
  buildDienThaiHoaHeroHall,
  buildHoangCungHueMasterCompound,
  addRoyalGardenTree
} from './hueImperialPalaceBuilder';
import {
  registerAnimatedUniform,
  transformGeometryXYZ
} from '../../vietnam/geometry/PartsBuilder';
import { VIETNAM_LANDMARK_REGISTRY } from '../../vietnam/core/LandmarkRegistry';
import type {
  ResourceScopeLike,
  ZoneBuildContext,
  ZoneBuildOutput,
  ZoneDescriptor
} from '../../vietnam/core/types';
import {
  registerAnimUniform,
  radialAlphaCache,
  createSoftRadialAlphaTexture,
  VietnamReferenceShowAtmosphereState,
  MAX_ANISO,
  clampByte,
  addBoxPart,
  addCylPart,
  addConePart,
  addWave3Mesh,
  addW3GroundedCol,
  addW3GroundedPost,
  addW3Plinth,
  addW3HipRoof,
  addThaiHoaInteriorDetails,
  addHuePhamSonMandarinStones,
  addChuaCauInteriorAndGuardians,
  setInstanceMatrix,
  paintGeometryVertexColor,
  createBloomingHoaDangGeometry,
  createTaperedSampanHullParts,
  createBrocadeTexture,
  createFilmstripArchivalTexture,
  createNonLaLatticeGeometry,
  createTuongVanScrollGeometry,
  createWarJunkHullGeometry,
  HOI_AN_LANTERN_PALETTE
} from './referenceShow/helpers';
import {
  buildTrangAnGoldenRiceKarst,
  buildHoiAnLanternUpgrades
} from './referenceShow/trangAnAndHoiAn';
import {
  buildImperialCourtAndLotus,
  buildNorthernBanyanVillage
} from './referenceShow/imperialAndVillage';
import {
  buildFestivalArtAndBrocade,
  buildDongSonReplicaAndMekongGarden,
  buildHeroicReliefAndMemoryGallery,
  buildAtmosphereEffects,
  buildDienBienAndBachDang
} from './referenceShow/festivalAndHeroic';
import {
  buildTamCocMacroValley
} from './referenceShow/tamCocMacro';
import {
  createHoiAnMacroSilkMat,
  buildHoiAnGrandLanternQuarterMacro,
  buildHoaiRiverNightPromenadeMacro
} from './referenceShow/hoiAnMacro';
import {
  buildHueGrandImperialPalaceMacro,
  buildDaiLienHoaLotusSanctuaryMacro
} from './referenceShow/hueAndLotusMacro';
import {
  buildDuongLamVillageMacro,
  buildLongVanLacquerValleyMacro
} from './referenceShow/duongLamAndLongVanMacro';
import {
  buildDongSonSunSanctuaryMacro,
  buildTayNguyenBrocadeSanctuaryMacro
} from './referenceShow/dongSonAndTayNguyenMacro';
import {
  buildDatNuocHeroicCanyonMacro,
  buildHistoricalMemoryColonnadeMacro
} from './referenceShow/datNuocAndMemoryMacro';
import {
  buildTruongSonMonsoonGorgeMacro
} from './referenceShow/truongSonMacro';
import {
  buildDienBienHighlandCitadelMacro,
  buildBachDangGrandArmadaMacro
} from './referenceShow/dienBienAndBachDangMacro';



export interface VietnamReferenceShowController {
  update: (elapsedTime: number, cameraPos?: THREE.Vector3) => void;
  setAtmosphere: (state: VietnamReferenceShowAtmosphereState) => void;
  macroZones?: ZoneDescriptor[];
}


// ---------------------------------------------------------------------------
// Unified Entrypoint
// ---------------------------------------------------------------------------

export function buildVietnamReferenceShowUpgrades(
  ctx: VietnamBuilderContext,
  options?: { deferMacrosToZones?: boolean }
): VietnamReferenceShowController {
  const baseAnims: Array<{ uTime: { value: number } }> = [];

  const trangAnLampMat = buildTrangAnGoldenRiceKarst(ctx, baseAnims);
  const hoiAnHandles = buildHoiAnLanternUpgrades(ctx, baseAnims);
  const courtHandles = buildImperialCourtAndLotus(ctx);
  const banyanGlowMat = buildNorthernBanyanVillage(ctx);
  const festHandles = buildFestivalArtAndBrocade(ctx, baseAnims);
  buildDongSonReplicaAndMekongGarden(ctx);
  const filmMat = buildHeroicReliefAndMemoryGallery(ctx);
  const atmoHandles = buildAtmosphereEffects(ctx, baseAnims);
  const flareMat = buildDienBienAndBachDang(ctx);

  const animSet = new Set<{ uTime: { value: number } }>(baseAnims);
  let lastAtmoState: VietnamReferenceShowAtmosphereState | null = null;
  type MacroAtmoListener = (
    state: VietnamReferenceShowAtmosphereState,
    glow: number,
    darkNight: number
  ) => void;
  const macroAtmoListeners = new Set<MacroAtmoListener>();

  // Outer Macro Cultural Sanctuary Ring (v2.0 4800m × 4800m expansion)
  const sharedDongSonTex =
    ctx.cachedTextures?.dongSon ??
    (() => {
      const t = createDongSonBronzeTextures(512, ctx.renderer);
      ctx.extraTextures.push(t.map, t.normalMap, t.roughnessMap);
      if (ctx.cachedTextures) ctx.cachedTextures.dongSon = t;
      return t;
    })();
  const sharedBrocTex =
    ctx.cachedTextures?.brocade ??
    (() => {
      const t = createBrocadeTexture(ctx.renderer);
      ctx.extraTextures.push(t);
      if (ctx.cachedTextures) ctx.cachedTextures.brocade = t;
      return t;
    })();
  const sharedFilmTex =
    ctx.cachedTextures?.filmstrip ??
    (() => {
      const t = createFilmstripArchivalTexture(ctx.renderer);
      ctx.extraTextures.push(t);
      if (ctx.cachedTextures) ctx.cachedTextures.filmstrip = t;
      return t;
    })();

  const makeMacroZoneDescriptor = (
    groupName: string,
    exclusions: ExclusionCircle[],
    priority: number,
    buildFn: (
      zoneBuilderCtx: VietnamBuilderContext,
      localAnims: Array<{ uTime: { value: number } }>
    ) => { group: THREE.Group; onAtmosphere?: MacroAtmoListener },
    pullOffset: [number, number] = [0, 0]
  ): ZoneDescriptor => {
    const spec = VIETNAM_LANDMARK_REGISTRY.byGroupName(groupName);
    if (!spec) {
      throw new Error(`Missing landmark spec for macro zone: ${groupName}`);
    }
    const [dx, dz] = pullOffset;
    const shiftedExclusions =
      dx === 0 && dz === 0
        ? exclusions
        : exclusions.map((e) => ({ ...e, x: e.x + dx, z: e.z + dz }));
    return {
      id: spec.id,
      groupName: spec.groupName,
      region: spec.region,
      center: { x: spec.center[0], z: spec.center[1] },
      radius: spec.radius,
      priority,
      exclusions: shiftedExclusions,
      build: (zoneCtx: ZoneBuildContext): ZoneBuildOutput => {
        const localAnims: Array<{ uTime: { value: number } }> = [];
        const localExtraMaterials: THREE.Material[] = [];
        const localExtraTextures: THREE.Texture[] = [];
        const localFoliageWindUniforms: Array<{ uTime: { value: number }; uWindSpeed: { value: number } }> = [];
        const localAnimatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }> = [];
        const localJunkBoats: JunkBoatMotion[] = [];
        const zoneBuilderCtx: VietnamBuilderContext = {
          ...ctx,
          scene: zoneCtx.scene,
          exclusionCircles: [],
          junkBoats: localJunkBoats,
          extraMaterials: localExtraMaterials,
          extraTextures: localExtraTextures,
          foliageWindUniforms: localFoliageWindUniforms,
          animatedUniforms: localAnimatedUniforms,
          getHeight: dx === 0 && dz === 0 ? ctx.getHeight : (x, z) => ctx.getHeight(x + dx, z + dz),
          getNormal: dx === 0 && dz === 0 ? ctx.getNormal : (x, z) => ctx.getNormal(x + dx, z + dz)
        };
        const built = buildFn(zoneBuilderCtx, localAnims);
        if (dx !== 0 || dz !== 0) {
          built.group.position.x += dx;
          built.group.position.z += dz;
        }
        for (const m of localExtraMaterials) zoneCtx.scope.trackMaterial(m);
        for (const t of localExtraTextures) zoneCtx.scope.trackTexture(t);
        for (const u of localFoliageWindUniforms) ctx.foliageWindUniforms.push(u);
        for (const u of localAnimatedUniforms) ctx.animatedUniforms?.push(u);
        for (const a of localAnims) animSet.add(a);

        let listener: MacroAtmoListener | undefined;
        if (built.onAtmosphere) {
          listener = built.onAtmosphere;
          macroAtmoListeners.add(listener);
          if (lastAtmoState) {
            const darkNight = clamp01((lastAtmoState.nightAmount - 0.60) / 0.40);
            const glow = 0.15 + lastAtmoState.duskAmount * 1.1 + darkNight * 2.7;
            listener(lastAtmoState, glow, darkNight);
          }
        }

        zoneCtx.scope.trackDisposable(() => {
          for (const a of localAnims) animSet.delete(a);
          if (listener) macroAtmoListeners.delete(listener);
          if (localFoliageWindUniforms.length > 0) {
            const rm = new Set(localFoliageWindUniforms);
            for (let i = ctx.foliageWindUniforms.length - 1; i >= 0; i--) {
              if (rm.has(ctx.foliageWindUniforms[i])) ctx.foliageWindUniforms.splice(i, 1);
            }
          }
          if (localAnimatedUniforms.length > 0 && ctx.animatedUniforms) {
            const rm = new Set(localAnimatedUniforms);
            for (let i = ctx.animatedUniforms.length - 1; i >= 0; i--) {
              if (rm.has(ctx.animatedUniforms[i])) ctx.animatedUniforms.splice(i, 1);
            }
          }
        });

        return {
          group: built.group,
          movers: localJunkBoats.length > 0 ? localJunkBoats : undefined,
          exclusions: shiftedExclusions
        };
      }
    };
  };

  const macroZones: ZoneDescriptor[] = [
    makeMacroZoneDescriptor(
      'TamCocMacroKarstValley',
      [
        { x: 680, z: -320, r: 165 },
        { x: 788, z: -328, r: 34 }
      ],
      10,
      (zCtx, localAnims) => {
        const res = buildTamCocMacroValley(zCtx, localAnims);
        return {
          group: res.group,
          onAtmosphere: (_s, _glow, darkNight) => {
            res.lampMat.emissiveIntensity = 0.4 + _s.duskAmount * 1.4 + darkNight * 2.0;
          }
        };
      },
      [-140, 70]
    ),
    makeMacroZoneDescriptor(
      'HoiAnGrandLanternQuarter',
      [{ x: 640, z: 130, r: 118 }],
      11,
      (zCtx, localAnims) => {
        const res = buildHoiAnGrandLanternQuarterMacro(zCtx, localAnims);
        return {
          group: res.group,
          onAtmosphere: (_s, glow) => {
            res.silkMat.emissiveIntensity = glow;
          }
        };
      },
      [-165, -75]
    ),
    makeMacroZoneDescriptor(
      'HoaiRiverNightPromenade',
      [{ x: 760, z: 260, r: 135 }],
      12,
      (zCtx, localAnims) => {
        const res = buildHoaiRiverNightPromenadeMacro(zCtx, localAnims);
        return {
          group: res.group,
          onAtmosphere: (s, glow, darkNight) => {
            res.silkMat.emissiveIntensity = glow;
            res.skyMat.emissiveIntensity = 0.25 + s.duskAmount * 1.0 + darkNight * 2.2;
            res.flowerMat.emissiveIntensity = 0.25 + s.duskAmount * 1.1 + darkNight * 2.4;
          }
        };
      },
      [-200, -135]
    ),
    makeMacroZoneDescriptor(
      'HueGrandImperialPalace',
      [{ x: -660, z: 80, r: 108 }],
      13,
      (zCtx) => {
        const res = buildHueGrandImperialPalaceMacro(zCtx);
        return {
          group: res.group,
          onAtmosphere: (s, _glow, darkNight) => {
            res.palMat.emissiveIntensity = 0.2 + s.duskAmount * 0.9 + darkNight * 2.5;
          }
        };
      },
      [210, -15]
    ),
    makeMacroZoneDescriptor(
      'DaiLienHoaLotusSanctuary',
      [{ x: 0, z: -560, r: 108 }],
      14,
      (zCtx) => {
        const res = buildDaiLienHoaLotusSanctuaryMacro(zCtx);
        return {
          group: res.group,
          onAtmosphere: (s, _glow, darkNight) => {
            res.daiSenMat.emissiveIntensity = 0.2 + s.duskAmount * 0.8 + darkNight * 2.1;
          }
        };
      },
      [0, 135]
    ),
    makeMacroZoneDescriptor(
      'DuongLamAncientVillageMacro',
      [{ x: -640, z: -180, r: 140 }],
      15,
      (zCtx, localAnims) => {
        const res = buildDuongLamVillageMacro(zCtx, localAnims);
        return {
          group: res.group,
          onAtmosphere: (s, _glow, darkNight) => {
            res.warmDoorMat.emissiveIntensity = 0.2 + s.duskAmount * 0.8 + darkNight * 1.9;
          }
        };
      },
      [190, 40]
    ),
    makeMacroZoneDescriptor(
      'LongVanLacquerValleyMacro',
      [{ x: 820, z: -80, r: 145 }],
      16,
      (zCtx, localAnims) => ({
        group: buildLongVanLacquerValleyMacro(zCtx, localAnims)
      }),
      [-240, 20]
    ),
    makeMacroZoneDescriptor(
      'DongSonSunSanctuaryMacro',
      [{ x: -680, z: 420, r: 150 }],
      17,
      (zCtx) => {
        const res = buildDongSonSunSanctuaryMacro(zCtx, sharedDongSonTex);
        return {
          group: res.group,
          onAtmosphere: (s, _glow, darkNight) => {
            res.drumFaceMat.emissiveIntensity = 0.35 + s.duskAmount * 0.8 + darkNight * 1.1;
          }
        };
      },
      [210, -110]
    ),
    makeMacroZoneDescriptor(
      'TayNguyenBrocadeSanctuaryMacro',
      [{ x: -1160, z: 480, r: 125 }],
      18,
      (zCtx) => ({
        group: buildTayNguyenBrocadeSanctuaryMacro(zCtx, sharedBrocTex)
      }),
      [460, -140]
    ),
    makeMacroZoneDescriptor(
      'DatNuocHeroicCanyonMacro',
      [{ x: -560, z: -615, r: 128 }],
      19,
      (zCtx) => ({
        group: buildDatNuocHeroicCanyonMacro(zCtx, sharedDongSonTex)
      }),
      [160, 185]
    ),
    makeMacroZoneDescriptor(
      'HistoricalMemoryColonnadeMacro',
      [{ x: 0, z: -315, r: 108 }],
      20,
      (zCtx) => {
        const res = buildHistoricalMemoryColonnadeMacro(zCtx, sharedFilmTex);
        return {
          group: res.group,
          onAtmosphere: (s, _glow, darkNight) => {
            // FIX HV07-1: Sync ALL 4 filmstrip variant materials so all 19 archival frames glow uniformly at night!
            const filmEmissive = 0.35 + s.duskAmount * 1.1 + darkNight * 1.5;
            for (const m of res.filmMats) {
              m.emissiveIntensity = filmEmissive;
            }
          }
        };
      }
    ),
    makeMacroZoneDescriptor(
      'TruongSonMonsoonJungleGorge',
      [{ x: 740, z: -560, r: 165 }],
      21,
      (zCtx, localAnims) => ({
        group: buildTruongSonMonsoonGorgeMacro(zCtx, localAnims)
      }),
      [-200, 140]
    ),
    makeMacroZoneDescriptor(
      'DienBienHighlandCitadelMacro',
      [{ x: -820, z: -485, r: 148 }],
      22,
      (zCtx) => {
        const res = buildDienBienHighlandCitadelMacro(zCtx);
        return {
          group: res.group,
          onAtmosphere: (_s, _glow, darkNight) => {
            res.flareMat.emissiveIntensity = 0.6 + darkNight * 2.2;
          }
        };
      },
      [220, 135]
    ),
    makeMacroZoneDescriptor(
      'BachDangGrandArmadaMacro',
      [],
      23,
      (zCtx) => {
        const res = buildBachDangGrandArmadaMacro(zCtx);
        return {
          group: res.group,
          onAtmosphere: (_s, _glow, darkNight) => {
            res.flareMat.emissiveIntensity = 0.6 + darkNight * 2.2;
          }
        };
      },
      [40, 240]
    )
  ];

  if (!options?.deferMacrosToZones) {
    const inlineScope: ResourceScopeLike = {
      trackObject: <T extends THREE.Object3D>(obj: T) => obj,
      trackGeometry: <T extends THREE.BufferGeometry>(geo: T) => geo,
      trackMaterial: <T extends THREE.Material>(mat: T) => {
        ctx.extraMaterials.push(mat);
        return mat;
      },
      trackTexture: <T extends THREE.Texture>(tex: T) => {
        ctx.extraTextures.push(tex);
        return tex;
      },
      trackDisposable: () => { },
      dispose: () => { }
    };
    const inlineZoneCtx: ZoneBuildContext = {
      scene: ctx.scene,
      renderer: ctx.renderer,
      scope: inlineScope,
      parts: {
        create: () => {
          throw new Error('inlineZoneCtx parts factory unused');
        }
      },
      materials: ctx.materialLib ?? {
        shared: ctx.materials,
        getOrCreateStandard: (p) => new THREE.MeshStandardMaterial(p),
        dispose: () => { }
      },
      anim: {
        register: () => { },
        registerMany: () => { },
        update: () => { },
        setWindSpeed: () => { },
        clear: () => { }
      },
      terrain: { height: ctx.getHeight, normal: ctx.getNormal },
      rng: mulberry32
    };
    for (const desc of macroZones) {
      if (desc.exclusions) ctx.exclusionCircles.push(...desc.exclusions);
      const out = desc.build(inlineZoneCtx);
      if (out.movers) ctx.junkBoats.push(...out.movers);
    }
  }

  return {
    macroZones,
    update: (elapsedTime: number, cameraPos?: THREE.Vector3) => {
      for (const a of animSet) {
        a.uTime.value = elapsedTime;
      }
      if (cameraPos && atmoHandles.rainGroup.visible) {
        atmoHandles.rainMat.uniforms.uCamPos.value.copy(cameraPos);
      }
      if (festHandles.fireShowMesh.visible) {
        festHandles.fireShowMesh.scale.y = 0.85 + Math.sin(elapsedTime * 7.5) * 0.25;
      }
    },
    setAtmosphere: (state) => {
      lastAtmoState = state;
      const { timeOfDay, weather, nightAmount, duskAmount } = state;
      const isTrueNight = timeOfDay >= 19.0 || timeOfDay < 5.0 || nightAmount > 0.68;
      const isRain = weather === 'rain';
      const darkNight = clamp01((nightAmount - 0.60) / 0.40);
      const glow = 0.15 + duskAmount * 1.1 + darkNight * 2.7;

      for (const m of hoiAnHandles.silkGlowMats) m.emissiveIntensity = glow;
      hoiAnHandles.skyMat.emissiveIntensity = 0.25 + duskAmount * 1.0 + darkNight * 2.2;
      hoiAnHandles.flowerMat.emissiveIntensity = 0.25 + duskAmount * 1.1 + darkNight * 2.4;
      courtHandles.palaceLanternMat.emissiveIntensity = 0.2 + duskAmount * 0.9 + darkNight * 2.5;
      courtHandles.daiSenMat.emissiveIntensity = 0.2 + duskAmount * 0.8 + darkNight * 2.1;
      banyanGlowMat.emissiveIntensity = 0.2 + duskAmount * 0.8 + darkNight * 1.9;
      trangAnLampMat.emissiveIntensity = 0.4 + duskAmount * 1.4 + darkNight * 2.0;
      filmMat.emissiveIntensity = 0.35 + duskAmount * 1.1 + darkNight * 1.5;
      flareMat.emissiveIntensity = 0.6 + darkNight * 2.2;

      for (const listener of macroAtmoListeners) {
        listener(state, glow, darkNight);
      }

      for (const grp of festHandles.festivalGroupRefs) {
        grp.visible = isTrueNight && !isRain;
      }

      // FIX HV08-3: Smooth twilight-to-night ramp for festival light beams (no abrupt pop-on at 19:00!)
      const beamBoost = !isRain ? clamp01(duskAmount * 0.55 + darkNight * 1.25) * 1.35 : 0.0;
      atmoHandles.beamsMat.uniforms.uIntensity.value = beamBoost;
      atmoHandles.beamsGroup.visible = beamBoost > 0.02;

      atmoHandles.rainMat.uniforms.uRainAlpha.value = isRain ? 1.0 : 0.0;
      atmoHandles.rainGroup.visible = isRain;
    }
  };
}
