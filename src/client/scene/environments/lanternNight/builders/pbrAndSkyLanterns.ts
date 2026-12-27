import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isMobileOrTabletDevice } from '../../../framework/QualityPreset';
import {
  createBrassLanternMaterial,
  createHoaDangMaterial,
  createHoaDangRippleMaterial,
  createHorizonLanternMaterial,
  createHorizonMountainMaterial,
  createLanternAuraMaterial,
  createOiledPaperParasolMaterial,
  createRecessedLatticeWindowMaterial,
  createSilkLanternGlowMaterial,
  createSkyLanternMaterial,
  createSpiritRootAscensionMaterial,
  createSoftLanternHaloMaterial,
  createWaterColumnReflectionMaterial
} from '../../../shaders/lanternNightShader';
import {
  createGraniteCliffPbrTextures,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createTimberBeamPbrTextures
} from '../../../textures/pbrTextures';
import {
  createHueImperialHipRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  mergeNormalized
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createBrassLanternGeometry,
  createHoaDangGeometry,
  createSkyLanternGeometry,
  mulberry32
} from '../LanternNightScene';

export function initSharedPbrMaterials(this: LanternNightScene, renderer: THREE.WebGLRenderer, texSize: number): void {
    this.pbrSets = [];
    this.sharedShaderMats = [];
    this.sharedMatSet.clear();

    const timberPbr = createTimberBeamPbrTextures({ size: texSize, seed: 301, renderer, repeatX: 2, repeatY: 2 });
    const roofPbr = createTerracottaRoofPbrTextures({ size: texSize, seed: 302, renderer, repeatX: 3, repeatY: 3 });
    const stonePbr = createStoneMasonryPbrTextures({ size: texSize, seed: 303, renderer, repeatX: 2, repeatY: 2 });
    const cliffPbr = createGraniteCliffPbrTextures({ size: texSize, seed: 304, renderer, repeatX: 2, repeatY: 2 });
    this.pbrSets.push(timberPbr, roofPbr, stonePbr, cliffPbr);

    const wetPierWood = new THREE.MeshStandardMaterial({
      color: '#9c6844',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      aoMap: timberPbr.aoMap,
      roughness: 0.72,
      metalness: 0.05,
      emissive: '#261104',
      emissiveIntensity: 0.36,
      envMapIntensity: 0.42
    });
    wetPierWood.customProgramCacheKey = () => 'lantern_wet_pier_v2';
    wetPierWood.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPierWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPierWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPierWorldPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Bevelled plank seam AO + wood-grain plank variation + deck prop & pillar contact AO
          float plankPhase = fract((vPierWorldPos.z - 14.57) / 0.46);
          float plankIdx = floor((vPierWorldPos.z - 14.57) / 0.46);
          float plankTone = 0.90 + 0.14 * sin(plankIdx * 2.37 + vPierWorldPos.x * 0.28);
          float seamAO = smoothstep(0.0, 0.11, plankPhase) * (1.0 - smoothstep(0.89, 1.0, plankPhase));
          float edgeAO = 1.0 - smoothstep(3.15, 4.25, abs(vPierWorldPos.x));
          float waterStepDamp = 1.0 - 0.24 * exp(-max(0.0, vPierWorldPos.z - 14.3) * 0.72);
          float censerAO = 1.0 - 0.56 * exp(-dot(vPierWorldPos.xz - vec2(0.0, 28.4), vPierWorldPos.xz - vec2(0.0, 28.4)) * 2.2);
          float tableAO = 1.0 - 0.46 * exp(-dot((vPierWorldPos.xz - vec2(-2.2, 25.8)) * vec2(0.95, 1.5), (vPierWorldPos.xz - vec2(-2.2, 25.8)) * vec2(0.95, 1.5)) * 1.8);
          float boardAO = 1.0 - 0.42 * exp(-dot(vPierWorldPos.xz - vec2(2.35, 25.4), vPierWorldPos.xz - vec2(2.35, 25.4)) * 2.1);
          float bowlL = 1.0 - 0.50 * exp(-dot(vPierWorldPos.xz - vec2(-2.25, 16.2), vPierWorldPos.xz - vec2(-2.25, 16.2)) * 2.6);
          float bowlR = 1.0 - 0.50 * exp(-dot(vPierWorldPos.xz - vec2(2.35, 16.1), vPierWorldPos.xz - vec2(2.35, 16.1)) * 2.6);
          float bowlM = 1.0 - 0.50 * exp(-dot(vPierWorldPos.xz - vec2(1.10, 17.65), vPierWorldPos.xz - vec2(1.10, 17.65)) * 2.6);
          float gwColL = 1.0 - 0.52 * exp(-dot(vPierWorldPos.xz - vec2(-4.05, 15.2), vPierWorldPos.xz - vec2(-4.05, 15.2)) * 2.4);
          float gwColR = 1.0 - 0.52 * exp(-dot(vPierWorldPos.xz - vec2(4.05, 15.2), vPierWorldPos.xz - vec2(4.05, 15.2)) * 2.4);
          float shColL = 1.0 - 0.48 * exp(-dot(vPierWorldPos.xz - vec2(-3.65, 27.6), vPierWorldPos.xz - vec2(-3.65, 27.6)) * 2.5);
          float shColR = 1.0 - 0.48 * exp(-dot(vPierWorldPos.xz - vec2(3.65, 27.6), vPierWorldPos.xz - vec2(3.65, 27.6)) * 2.5);
          float flLant =
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(-3.35, 16.5), vPierWorldPos.xz - vec2(-3.35, 16.5)) * 4.5)) *
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(3.35, 16.5), vPierWorldPos.xz - vec2(3.35, 16.5)) * 4.5)) *
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(-3.35, 19.6), vPierWorldPos.xz - vec2(-3.35, 19.6)) * 4.5)) *
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(3.35, 19.6), vPierWorldPos.xz - vec2(3.35, 19.6)) * 4.5));
          diffuseColor.rgb *= plankTone * (0.58 + 0.42 * seamAO) * (0.76 + 0.24 * edgeAO) * waterStepDamp *
            censerAO * tableAO * boardAO * bowlL * bowlR * bowlM * gwColL * gwColR * shColL * shColR * flLant;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          // Wet-wood dampness patch roughness variation (eliminates flat mirror smear)
          float wetPatch = 0.5 + 0.5 * sin(vPierWorldPos.x * 1.15 + vPierWorldPos.z * 0.72) * cos(vPierWorldPos.x * 0.65 - vPierWorldPos.z * 1.35);
          float frontWet = exp(-max(0.0, vPierWorldPos.z - 14.3) * 0.35);
          roughnessFactor = clamp(roughnessFactor * mix(0.62, 1.16, wetPatch) * (1.0 - frontWet * 0.22), 0.40, 0.94);`
        );
    };

    const applyWetShoreline = (mat: THREE.MeshStandardMaterial, cacheKey: string): void => {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vShoreWorldPos;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvShoreWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vShoreWorldPos;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float dampBand = (1.0 - smoothstep(-0.04, 0.54, vShoreWorldPos.y)) * smoothstep(-0.85, -0.02, vShoreWorldPos.y);
            diffuseColor.rgb *= (1.0 - dampBand * 0.44);`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float dampBandR = 1.0 - smoothstep(0.0, 0.50, vShoreWorldPos.y);
            roughnessFactor = clamp(mix(roughnessFactor, 0.34, dampBandR * 0.65), 0.30, 0.96);`
          );
      };
    };

    const carvedTimber = new THREE.MeshStandardMaterial({
      color: '#7c4b2c',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      roughness: 0.58,
      metalness: 0.06,
      emissive: '#1e0c03',
      emissiveIntensity: 0.36,
      envMapIntensity: 0.85
    });
    applyWetShoreline(carvedTimber, 'lantern_wet_shore_timber_v1');

    const soffitTimber = new THREE.MeshStandardMaterial({
      color: '#5a351e',
      map: timberPbr.map,
      roughness: 0.82,
      metalness: 0.03,
      emissive: '#381806',
      emissiveIntensity: 0.44,
      envMapIntensity: 0.32,
      side: THREE.DoubleSide
    });

    const applyRoofSpecularAA = (mat: THREE.MeshStandardMaterial, cacheKey: string): void => {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          `// Toksvig / derivative specular anti-aliasing + roughness clamping along distant roof eaves
          vec3 dNdx = dFdx(normal);
          vec3 dNdy = dFdy(normal);
          float aaVar = max(dot(dNdx, dNdx), dot(dNdy, dNdy));
          float aaRough = min(2.6 * aaVar, 0.45);
          roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + aaRough), 0.60, 0.98);
          #include <lights_physical_fragment>`
        );
      };
    };

    const pagodaRoof = new THREE.MeshStandardMaterial({
      color: '#253042',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.78,
      metalness: 0.02,
      emissive: '#060c18',
      emissiveIntensity: 0.16,
      envMapIntensity: 0.24,
      side: THREE.DoubleSide
    });
    applyRoofSpecularAA(pagodaRoof, 'lantern_roof_aa_ds_v1');

    const pagodaRoofOuter = pagodaRoof.clone();
    pagodaRoofOuter.side = THREE.FrontSide;
    applyRoofSpecularAA(pagodaRoofOuter, 'lantern_roof_aa_fs_v1');

    const darkRidgeTile = new THREE.MeshStandardMaterial({
      color: '#1b2230',
      roughness: 0.88,
      metalness: 0.04,
      emissive: '#080e1a',
      emissiveIntensity: 0.16,
      envMapIntensity: 0.18
    });

    const stoneMasonry = new THREE.MeshStandardMaterial({
      color: '#646c7d',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.76,
      metalness: 0.05,
      emissive: '#0c1220',
      emissiveIntensity: 0.32,
      envMapIntensity: 0.75
    });
    applyWetShoreline(stoneMasonry, 'lantern_wet_shore_stone_v1');

    const mossyRock = new THREE.MeshStandardMaterial({
      color: '#465448',
      map: cliffPbr.map,
      normalMap: cliffPbr.normalMap,
      roughnessMap: cliffPbr.roughnessMap,
      roughness: 0.84,
      metalness: 0.04,
      emissive: '#09120e',
      emissiveIntensity: 0.26,
      envMapIntensity: 0.65
    });
    applyWetShoreline(mossyRock, 'lantern_wet_shore_rock_v1');

    const burnishedBrass = new THREE.MeshStandardMaterial({
      color: '#d99c3c',
      roughness: 0.26,
      metalness: 0.84,
      emissive: '#3d1c04',
      emissiveIntensity: 0.36,
      envMapIntensity: 1.35
    });

    const shoreSilhouette = new THREE.MeshStandardMaterial({
      color: '#182034',
      roughness: 0.92,
      metalness: 0.04,
      emissive: '#060a14',
      emissiveIntensity: 0.32
    });

    const foliageNight = new THREE.MeshStandardMaterial({
      color: '#0c1718',
      roughness: 0.94,
      metalness: 0.01,
      emissive: '#040a0a',
      emissiveIntensity: 0.08
    });

    const silkAmber = createSilkLanternGlowMaterial({ hue: 'amber', ribCount: 10 });
    const silkCrimson = createSilkLanternGlowMaterial({ hue: 'crimson', ribCount: 10 });
    const silkIvory = createSilkLanternGlowMaterial({ hue: 'ivory', ribCount: 9 });
    const silkGold = createSilkLanternGlowMaterial({ hue: 'gold', ribCount: 8 });
    const halo = createSoftLanternHaloMaterial({ color: '#ff8a2b', intensity: 0.22 });
    const recessedWindow = createRecessedLatticeWindowMaterial({ warmth: 1.0 });
    const sanctuaryWindow = createRecessedLatticeWindowMaterial({ warmth: 1.95 });
    const waterReflColumn = createWaterColumnReflectionMaterial({ color: '#ff8822', opacity: 0.38 });
    const parasol = createOiledPaperParasolMaterial();
    const horizonMountain = createHorizonMountainMaterial();

    this.sharedShaderMats.push(
      silkAmber,
      silkCrimson,
      silkIvory,
      silkGold,
      halo,
      recessedWindow,
      sanctuaryWindow,
      waterReflColumn,
      parasol,
      horizonMountain
    );

    this.sharedMats = {
      wetPierWood,
      carvedTimber,
      soffitTimber,
      pagodaRoof,
      pagodaRoofOuter,
      darkRidgeTile,
      stoneMasonry,
      mossyRock,
      burnishedBrass,
      shoreSilhouette,
      foliageNight,
      silkAmber,
      silkCrimson,
      silkIvory,
      silkGold,
      halo,
      recessedWindow,
      sanctuaryWindow,
      waterReflColumn,
      parasol,
      horizonMountain
    };

    for (const m of Object.values(this.sharedMats)) {
      this.sharedMatSet.add(m);
    }
  }

export function addGatewayRoofWithTimberSoffit(this: LanternNightScene, parent: THREE.Group, baseW: number, baseD: number, topW: number, topD: number, roofH: number, flare: number, yBase: number, zPos: number, rafterCount = 11): void {
    const mats = this.sharedMats!;
    // Outer tiled roof shell (FrontSide only so grazing underside views never suffer barrel-tile moiré)
    const outerGeo = createHueImperialHipRoofGeometry(baseW, baseD, topW, topD, roofH, flare, 8, 6, true);
    const outerRoof = new THREE.Mesh(outerGeo, mats.pagodaRoofOuter);
    outerRoof.position.set(0, yBase, zPos);
    parent.add(outerRoof);

    // Solid dark-timber soffit boards tucked cleanly beneath the outer roof catching warm amber bounce light
    const soffitGeo = createHueImperialHipRoofGeometry(
      baseW - 0.14,
      baseD - 0.14,
      topW - 0.12,
      topD - 0.12,
      roofH - 0.06,
      flare * 0.94,
      8,
      5,
      false
    );
    const soffit = new THREE.Mesh(soffitGeo, mats.soffitTimber);
    soffit.position.set(0, yBase - 0.055, zPos);
    parent.add(soffit);

    // Solid 3D carved timber rafters sloping cleanly from upper lintel to front & back eaves
    const halfSpanZ = baseD * 0.45;
    const rafterLen = Math.hypot(halfSpanZ, roofH * 0.65);
    const rafterAngle = Math.atan2(roofH * 0.55, halfSpanZ);
    const rafterGeo = new THREE.BoxGeometry(0.085, 0.11, rafterLen);
    for (let i = 0; i < rafterCount; i++) {
      const rx = -baseW * 0.42 + (i / (rafterCount - 1)) * (baseW * 0.84);
      for (const side of [-1, 1]) {
        const rafter = new THREE.Mesh(rafterGeo, mats.carvedTimber);
        rafter.position.set(rx, yBase + 0.10, zPos + side * (halfSpanZ * 0.48));
        rafter.rotation.x = side * rafterAngle;
        parent.add(rafter);
      }
    }

    // Front & back solid dark-timber eaves fascia beams framing the overhang
    const fasciaGeo = new THREE.BoxGeometry(baseW - 0.48, 0.10, 0.10);
    for (const side of [-1, 1]) {
      const fascia = new THREE.Mesh(fasciaGeo, mats.carvedTimber);
      fascia.position.set(0, yBase + 0.02, zPos + side * (baseD * 0.475));
      parent.add(fascia);
    }

    // Matte dark-ceramic ridge beam (eliminates bright specular orange ridge glare)
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.14, 0.16, 0.24), mats.darkRidgeTile);
    ridge.position.set(0, yBase + roofH, zPos);
    parent.add(ridge);
  }

export function upgradeLegacyMaterials(this: LanternNightScene): void {
    if (!this.sharedMats) return;
    const mats = this.sharedMats;
    const toDispose = new Set<THREE.Material>();

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) return;
      if (
        mesh.name === 'LanternInkSkyDome' ||
        mesh.name === 'LanternMirrorWater' ||
        mesh.name === 'FestivalHorizonMountainEnclosure' ||
        mesh.name === 'SubmergedCrescentReflection'
      ) {
        return;
      }
      const m = mesh.material;
      if (!m || Array.isArray(m) || this.sharedMatSet.has(m)) return;
      if ((m as THREE.ShaderMaterial).isShaderMaterial) return;

      if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        const bm = m as THREE.MeshBasicMaterial;
        if (bm.transparent && bm.blending === THREE.AdditiveBlending) {
          mesh.material = mats.waterReflColumn;
          toDispose.add(bm);
        } else {
          // Warm glowing lantern / ornament / flame
          const r = bm.color.r;
          const g = bm.color.g;
          if (r > 0.4 && g > 0.15) {
            const hash = Math.abs(Math.round((mesh.position.x * 3.1 + mesh.position.z * 5.7) * 10)) % 3;
            mesh.material = hash === 0 ? mats.silkAmber : hash === 1 ? mats.silkGold : mats.silkCrimson;
            toDispose.add(bm);
          }
        }
        return;
      }

      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const sm = m as THREE.MeshStandardMaterial;
        const lum = sm.color.r * 0.2126 + sm.color.g * 0.7152 + sm.color.b * 0.0722;
        if (sm.metalness > 0.45) {
          mesh.material = mats.burnishedBrass;
          toDispose.add(sm);
        } else if (lum < 0.05) {
          const isConeRoof = mesh.geometry instanceof THREE.ConeGeometry;
          const isStone = sm.color.b >= sm.color.r * 0.9 && sm.roughness >= 0.9;
          mesh.material = isConeRoof ? mats.pagodaRoof : isStone ? mats.stoneMasonry : mats.carvedTimber;
          toDispose.add(sm);
        }
      }
    });

    for (const oldMat of toDispose) {
      oldMat.dispose();
    }
  }

export function buildSkyLanternsAndReflections(this: LanternNightScene): void {
    const count = 420;
    const rng = mulberry32(20261129);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Choreography: 76% flow along an ascending diagonal / S-curve river streaming
      // upward from the lantern harbor toward the glowing Moon; 24% provide gentle 360° wings.
      let x: number;
      let z: number;
      let startY: number;
      let travelH: number;

      if (i < 320) {
        const u = i / 320;
        const riverCurveX = Math.sin(u * Math.PI * 1.9 - 0.55) * 28.0 + (u - 0.35) * 18.0;
        const spreadX = (rng() - 0.5) * (16.0 + u * 26.0);
        x = riverCurveX + spreadX;
        z = -18.0 - u * 108.0 + (rng() - 0.5) * 26.0;
        startY = 2.0 + u * 54.0 + rng() * 34.0;
        travelH = 68.0 + rng() * 28.0;
      } else {
        // Gentle 360-degree East / West / South horizon sky closure outside spawn camera cone
        let attempts = 0;
        do {
          const ang = rng() * Math.PI * 2;
          const rad = 28 + Math.pow(rng(), 0.72) * 125;
          x = Math.cos(ang) * rad;
          z = Math.sin(ang) * rad;
          attempts++;
        } while (Math.abs(x) < 12.0 && z > 6.0 && z < 36.0 && attempts < 8);
        startY = 4.0 + rng() * 78.0;
        travelH = 72.0 + rng() * 26.0;
      }

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = startY;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = travelH;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;       // phase
      paramsArr[i * 4 + 1] = 0.50 + rng() * 0.85;       // rise speed (m/s)
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.85;       // horizontal breeze sway
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.64;       // natural refined lantern scale

      tintArr[i] = rng();
    }

    const createInstancedLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const geo = baseGeo.clone();
      geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));

      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.skyLanternReflMaterial = mat;
      } else {
        this.skyLanternMaterial = mat;
      }

      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.name = isReflection ? 'SkyLanternReflections' : 'RisingSkyLanterns';
      const identity = new THREE.Matrix4();
      for (let i = 0; i < count; i++) {
        inst.setMatrixAt(i, identity);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    const skyLayer = createInstancedLayer(false);
    const reflLayer = createInstancedLayer(true);
    baseGeo.dispose();

    this.scene.add(reflLayer);
    this.scene.add(skyLayer);
  }

export function buildHeroBrassLanternsAndReflections(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(29002026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Cluster hero brass lanterns along graceful S-curve ascent while keeping center spawn clear
      if (i < 60) {
        const u = i / 60;
        const sCurve = Math.sin(u * Math.PI * 1.8 - 0.45) * 20.0 + (rng() - 0.5) * 14.0;
        basePosArr[i * 4 + 0] = sCurve;
        basePosArr[i * 4 + 1] = 3.0 + u * 26.0 + rng() * 18.0;
        basePosArr[i * 4 + 2] = -14.0 - u * 68.0 + (rng() - 0.5) * 16.0;
      } else {
        const side = i % 2 === 0 ? -1 : 1;
        const ang = (rng() - 0.5) * Math.PI * 0.85;
        const rad = 24 + rng() * 44;
        basePosArr[i * 4 + 0] = side * (16 + Math.abs(Math.sin(ang)) * rad * 0.65);
        basePosArr[i * 4 + 1] = 4.0 + rng() * 38.0;
        basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 8.0;
      }
      basePosArr[i * 4 + 3] = 52 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.52; // majestic slower rise
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.84 + rng() * 0.56; // refined silhouette without giant blobs

      tintArr[i] = rng();
    }

    const createLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const geo = baseGeo.clone();
      geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));

      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.brassLanternReflMaterial = mat;
      } else {
        this.brassLanternMaterial = mat;
      }

      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.name = isReflection ? 'HeroBrassLanternReflections' : 'HeroBrassSkyLanterns';
      const identity = new THREE.Matrix4();
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    const skyLayer = createLayer(false);
    const reflLayer = createLayer(true);
    baseGeo.dispose();

    this.scene.add(reflLayer);
    this.scene.add(skyLayer);

    // Wave 6: Soft volumetric golden-amber halos & vertical water shimmer columns around hero brass lanterns
    const makeAuraLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const quad = new THREE.PlaneGeometry(1, 1);
      quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createLanternAuraMaterial(isReflection);
      if (isReflection) {
        this.lanternAuraReflMaterial = mat;
      } else {
        this.lanternAuraMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(quad, mat, count);
      inst.name = isReflection ? 'SkyLanternAuraReflections' : 'SkyLanternAuras';
      const identity = new THREE.Matrix4();
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeAuraLayer(true));
    this.scene.add(makeAuraLayer(false));
  }

/**
 * Builds a tapered organic tube along a 3D curve with gnarl variation.
 * Stores uv.x = normalized distance from lantern base (0..1) and uv.y = radial angle (0..1)
 * so the spirit-root shader can render longitudinal glowing sap veins & upward absorption pulses.
 */
function createTaperedRootTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radiusStart: number,
  radiusEnd: number,
  radialSegments: number,
  uStart: number,
  uEnd: number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    normal.copy(frames.normals[i]);
    binormal.copy(frames.binormals[i]);

    // Smooth organic taper with subtle gnarled knot swells along the root
    const knot = 1.0 + 0.16 * Math.sin(t * Math.PI * 3.0) * (1.0 - t);
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85)) * knot;
    const uDepth = THREE.MathUtils.lerp(uStart, uEnd, t);

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const vx = pt.x + radius * (cosT * normal.x + sinT * binormal.x);
      const vy = pt.y + radius * (cosT * normal.y + sinT * binormal.y);
      const vz = pt.z + radius * (cosT * normal.z + sinT * binormal.z);
      positions.push(vx, vy, vz);
      uvs.push(uDepth, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createIntertwinedSpiritRootGeometry(): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const rng = mulberry32(8842109);

  // 1. Three thick intertwined helical primary roots braided tightly under the lantern tail then flaring wide
  for (let i = 0; i < 3; i++) {
    const baseAng = (i / 3) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      // Tight braid near the lantern collar (t = 0..0.45), then dramatic sinuous flare outward (t = 0.45..1.0)
      const twistAng = baseAng + t * 2.85 + Math.sin(t * Math.PI * 2.0 + i) * 0.35;
      const rad = t < 0.45
        ? 0.08 + Math.sin((t / 0.45) * Math.PI) * 0.14
        : 0.12 + Math.pow((t - 0.45) / 0.55, 1.15) * (0.98 + (i % 2) * 0.18);
      const y = -0.38 - t * 2.48;
      pts.push(new THREE.Vector3(Math.cos(twistAng) * rad, y, Math.sin(twistAng) * rad));
    }
    const primaryCurve = new THREE.CatmullRomCurve3(pts);
    parts.push(createTaperedRootTube(primaryCurve, 12, 0.056, 0.005, 5, 0.0, 1.0));

    // Forked secondary branches splitting off each primary root at two heights
    for (let f = 0; f < 2; f++) {
      const splitT = f === 0 ? 0.42 : 0.66;
      const splitPt = primaryCurve.getPointAt(splitT);
      const side = f === 0 ? 1 : -1;
      const outAng = Math.atan2(splitPt.z, splitPt.x) + side * (0.55 + rng() * 0.25);
      const rMid = Math.hypot(splitPt.x, splitPt.z) + 0.36;
      const rTip = rMid + 0.42 + rng() * 0.18;
      const forkCurve = new THREE.CatmullRomCurve3([
        splitPt.clone(),
        new THREE.Vector3(Math.cos(outAng) * rMid, splitPt.y - 0.42, Math.sin(outAng) * rMid),
        new THREE.Vector3(
          Math.cos(outAng + side * 0.32) * rTip,
          splitPt.y - 0.78 - rng() * 0.25,
          Math.sin(outAng + side * 0.32) * rTip
        ),
      ]);
      parts.push(createTaperedRootTube(forkCurve, 7, 0.026, 0.004, 4, splitT, 1.0));
    }
  }

  // 2. Three outer arching spirit-root tendrils emerging from the collar with curled whip tips
  for (let i = 0; i < 3; i++) {
    const ang = ((i + 0.5) / 3) * Math.PI * 2;
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.11, -0.44, Math.sin(ang) * 0.11),
      new THREE.Vector3(Math.cos(ang + 0.28) * 0.36, -0.95, Math.sin(ang + 0.28) * 0.36),
      new THREE.Vector3(Math.cos(ang - 0.22) * 0.78, -1.68, Math.sin(ang - 0.22) * 0.78),
      new THREE.Vector3(Math.cos(ang + 0.16) * 1.12, -2.35, Math.sin(ang + 0.16) * 1.12),
    ]);
    parts.push(createTaperedRootTube(archCurve, 9, 0.036, 0.004, 4, 0.08, 1.0));

    // Fine curled tertiary rootlet off each outer arch
    const pMid = archCurve.getPointAt(0.55);
    const tAng = ang - 0.48;
    const tertiary = new THREE.CatmullRomCurve3([
      pMid.clone(),
      new THREE.Vector3(Math.cos(tAng) * 0.86, pMid.y - 0.32, Math.sin(tAng) * 0.86),
      new THREE.Vector3(Math.cos(tAng - 0.25) * 1.18, pMid.y - 0.52, Math.sin(tAng - 0.25) * 1.18),
    ]);
    parts.push(createTaperedRootTube(tertiary, 5, 0.016, 0.003, 4, 0.55, 1.0));
  }

  // 3. Rising golden spirit-essence droplets around the roots (tagged with uv.x = 2.0 + phaseSeed)
  for (let d = 0; d < 10; d++) {
    const drop = new THREE.OctahedronGeometry(0.032 + (d % 3) * 0.008, 0);
    drop.scale(0.85, 1.45, 0.85);
    const dAng = (d / 10) * Math.PI * 2 + rng() * 0.4;
    const dRad = 0.24 + rng() * 0.62;
    drop.translate(Math.cos(dAng) * dRad, -1.4, Math.sin(dAng) * dRad);
    const uvAttr = drop.attributes.uv as THREE.BufferAttribute;
    const seedVal = 2.0 + (d / 10) * 0.92;
    for (let vi = 0; vi < uvAttr.count; vi++) {
      uvAttr.setXY(vi, seedVal, 0.5);
    }
    const nonIdx = drop.index ? drop.toNonIndexed() : drop;
    if (nonIdx !== drop) drop.dispose();
    // Ensure index & attributes match tapered tubes (position + uv only)
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', nonIdx.attributes.position.clone());
    clean.setAttribute('uv', nonIdx.attributes.uv.clone());
    const idxArr: number[] = [];
    for (let k = 0; k < clean.attributes.position.count; k++) idxArr.push(k);
    clean.setIndex(idxArr);
    nonIdx.dispose();
    parts.push(clean);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Attaches intertwined spirit-root emergence geometry universally to EVERY rising sky lantern
 * across the entire map in a single GPU-instanced draw call.
 */
export function buildUniversalLanternSpiritRoots(this: LanternNightScene): void {
  const sources: Array<{ basePos: THREE.InstancedBufferAttribute; params: THREE.InstancedBufferAttribute; count: number; kind: number }> = [];
  let totalCount = 0;

  this.scene.traverse((obj) => {
    const inst = obj as THREE.InstancedMesh;
    if (!inst.isInstancedMesh || !inst.visible || Array.isArray(inst.material)) return;
    const mat = inst.material as THREE.ShaderMaterial;
    const kind = mat?.userData?.lanternRootKind;
    if (typeof kind !== 'number') return;
    const basePos = inst.geometry?.attributes?.aBasePos as THREE.InstancedBufferAttribute | undefined;
    const params = inst.geometry?.attributes?.aParams as THREE.InstancedBufferAttribute | undefined;
    if (!basePos || !params || inst.count <= 0) return;
    sources.push({ basePos, params, count: inst.count, kind });
    totalCount += inst.count;
  });

  if (totalCount === 0) return;

  const rootGeo = createIntertwinedSpiritRootGeometry();
  if (!rootGeo) return;

  // On mobile, cap spirit-root geometry to a balanced 1,100-lantern subset (~3.6M tris saved)
  // while keeping all 4,000+ glowing sky lanterns and full desktop spirit roots intact.
  const effectiveTotal = isMobileOrTabletDevice() ? Math.min(totalCount, 1100) : totalCount;
  const allBasePos = new Float32Array(effectiveTotal * 4);
  const allParams = new Float32Array(effectiveTotal * 4);
  const allKind = new Float32Array(effectiveTotal);

  let offset = 0;
  for (const src of sources) {
    if (offset >= effectiveTotal) break;
    const n = Math.min(src.count, effectiveTotal - offset);
    allBasePos.set((src.basePos.array as Float32Array).subarray(0, n * 4), offset * 4);
    allParams.set((src.params.array as Float32Array).subarray(0, n * 4), offset * 4);
    allKind.fill(src.kind, offset, offset + n);
    offset += n;
  }

  rootGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(allBasePos, 4));
  rootGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(allParams, 4));
  rootGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(allKind, 1));

  const rootMat = createSpiritRootAscensionMaterial();
  this.spiritRootMaterial = rootMat;

  const rootInst = new THREE.InstancedMesh(rootGeo, rootMat, effectiveTotal);
  rootInst.name = 'UniversalLanternSpiritRoots';
  const idMat = new THREE.Matrix4();
  for (let i = 0; i < effectiveTotal; i++) rootInst.setMatrixAt(i, idMat);
  rootInst.instanceMatrix.needsUpdate = true;
  rootInst.frustumCulled = false;
  rootInst.renderOrder = 3;
  this.scene.add(rootInst);
}

export function buildDiamondSkyLanterns(this: LanternNightScene): void {
    const count = 40;
    const rng = mulberry32(22222026);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.18, -0.52),
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.22, 0.48),
      new THREE.Vector2(0.01, 0.56)
    ];
    const baseGeo = new THREE.LatheGeometry(pts, 8);
    baseGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.45;
      const rad = 14 + rng() * 68;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 62;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 6;
      basePosArr[i * 4 + 3] = 64 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.58;
      paramsArr[i * 4 + 2] = 0.7 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeDiamond = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.diamondLanternReflMat = mat;
      } else {
        this.diamondLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiamondSkyLanternRefls' : 'DiamondSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDiamond(true));
    this.scene.add(makeDiamond(false));
    baseGeo.dispose();
  }

export function buildLanternReleaseSpirals(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(12122026);
    const baseGeo = createSkyLanternGeometry();

    const centers: Array<[number, number]> = [
      [-22, -52],
      [0, -56],
      [24, -50]
    ];

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const [cx, cz] = centers[i % centers.length];
      const idxInSpiral = Math.floor(i / centers.length);
      const ang = idxInSpiral * 0.65 + (rng() - 0.5) * 0.35;
      const rad = 1.8 + (idxInSpiral % 5) * 1.15 + rng() * 1.2;

      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = (idxInSpiral / 20) * 64.0 + rng() * 3.0;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 68 + rng() * 18;

      paramsArr[i * 4 + 0] = ang;
      paramsArr[i * 4 + 1] = 0.72 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 1.2 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.55;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSpiral = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.spiralLanternReflMaterial = mat;
      } else {
        this.spiralLanternMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LanternReleaseSpiralRefls' : 'LanternReleaseSpirals';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSpiral(true));
    this.scene.add(makeSpiral(false));
    baseGeo.dispose();
  }

export function buildFestivalHorizonShore(this: LanternNightScene): void {
    const rng = mulberry32(773311);
    const mats = this.sharedMats!;
    const shoreGroup = new THREE.Group();
    shoreGroup.name = 'FestivalHorizonShore';

    // 1. 360-degree 3-ring layered rugged FBM mountain ridges & limestone karsts veiled in valley mist
    const mountainPositions: number[] = [];
    const mountainUvs: number[] = [];
    const mountainIndices: number[] = [];
    let vOffset = 0;

    const mountainFbm1D = (theta: number, seedOff: number): number => {
      let val = 0;
      let amp = 0.52;
      let freq = 4.0;
      for (let oct = 0; oct < 5; oct++) {
        const s1 = Math.sin(theta * freq + seedOff * (oct + 1.3));
        const c1 = Math.cos(theta * (freq * 1.37) - seedOff * (oct * 0.8 + 0.7));
        const ridged = 1.0 - Math.abs(s1 * 0.65 + c1 * 0.35);
        val += amp * ridged;
        freq *= 2.05;
        amp *= 0.5;
      }
      return val;
    };

    const addMountainRing = (
      rInner: number,
      rCrest: number,
      rOuter: number,
      basePeakH: number,
      ampH: number,
      seedOff: number
    ): void => {
      const segs = 256;
      const radialSteps = 6; // 7 vertices from inner foothill to craggy crest to outer slope
      const stride = radialSteps + 1;
      for (let s = 0; s <= segs; s++) {
        const theta = ((s % segs) / segs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Scenic saddle directly north (-Z, theta ≈ -PI/2) behind the Grand Moon Pagoda so the full moon frames cleanly
        const northAlign = Math.max(0, -sinT);
        const moonValleySaddle = 1.0 - 0.50 * Math.pow(northAlign, 6.0);

        const cragVal = mountainFbm1D(theta, seedOff);
        const spire = Math.pow(Math.max(0, Math.sin(theta * 7.0 + seedOff * 1.4) * 0.5 + 0.5), 2.4) * 0.45;
        const peakH = (basePeakH + ampH * (cragVal * 0.85 + spire)) * moonValleySaddle;
        const rCrestVar = rCrest + (cragVal - 0.5) * 18.0 + Math.sin(theta * 6.0 + seedOff) * 7.5;

        for (let k = 0; k < stride; k++) {
          const t = k / radialSteps; // 0 = inner base, 0.6 = crest, 1.0 = outer base
          let rr: number;
          let yy: number;
          let vv: number;
          if (t <= 0.6) {
            const u = t / 0.6; // 0..1 ascending inner slope
            rr = THREE.MathUtils.lerp(rInner, rCrestVar, u);
            const shoulderJut = Math.sin(u * Math.PI) * (mountainFbm1D(theta + u * 0.14, seedOff + 4.1) - 0.5) * 4.5;
            yy = THREE.MathUtils.lerp(-4.5, peakH, Math.pow(u, 1.18)) + shoulderJut * u;
            vv = u;
          } else {
            const u = (t - 0.6) / 0.4; // 0..1 descending backslope
            rr = THREE.MathUtils.lerp(rCrestVar, rOuter, u);
            yy = THREE.MathUtils.lerp(peakH, -11.5, Math.pow(u, 0.92));
            vv = 1.0 - u * 0.85;
          }
          mountainPositions.push(cosT * rr, yy, sinT * rr);
          mountainUvs.push(s / segs, vv);
        }
      }

      for (let s = 0; s < segs; s++) {
        const row0 = vOffset + s * stride;
        const row1 = vOffset + (s + 1) * stride;
        for (let k = 0; k < stride - 1; k++) {
          const a = row0 + k;
          const b = row0 + k + 1;
          const c = row1 + k;
          const d = row1 + k + 1;
          mountainIndices.push(a, c, b, b, c, d);
        }
      }
      vOffset += (segs + 1) * stride;
    };

    addMountainRing(140, 190, 246, 15, 26, 0.9);
    addMountainRing(212, 282, 355, 26, 38, 2.7);
    addMountainRing(292, 382, 458, 42, 46, 5.1);

    const mountainGeo = new THREE.BufferGeometry();
    mountainGeo.setAttribute('position', new THREE.Float32BufferAttribute(mountainPositions, 3));
    mountainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(mountainUvs, 2));
    mountainGeo.setIndex(mountainIndices);
    mountainGeo.computeVertexNormals();
    const mountainMesh = new THREE.Mesh(mountainGeo, mats.horizonMountain);
    mountainMesh.name = 'FestivalHorizonMountainEnclosure';
    shoreGroup.add(mountainMesh);

    // 2. 360-degree continuous wooded earthen riverbanks (closes horizon behind E/W/S/N)
    const bankGeo = new THREE.RingGeometry(98, 152, 128, 4);
    bankGeo.rotateX(-Math.PI / 2);
    const bankPos = bankGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bankPos.count; i++) {
      const vx = bankPos.getX(i);
      const vz = bankPos.getZ(i);
      const r = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);
      const t = THREE.MathUtils.clamp((r - 98) / 54, 0, 1);
      const slope = Math.sin(t * Math.PI * 0.65) * 3.8;
      const undulation = (Math.sin(ang * 9.0) * 0.65 + Math.cos(ang * 15.0) * 0.4) * t;
      bankPos.setY(i, -0.45 + slope + undulation);
    }
    bankGeo.computeVertexNormals();
    const bankMesh = new THREE.Mesh(bankGeo, mats.mossyRock);
    bankMesh.name = 'FestivalHorizonRiverbank';
    shoreGroup.add(bankMesh);

    // 3. 360-degree multi-scale organic mountain cloud pines, drooping shoreline willows & ridge cypresses
    // 3a. Gnarled asymmetric Mountain Cloud Pines (FestivalHorizonTreeline) - layered tiered foliage cards attached to full-height trunk & limbs
    const pineParts: THREE.BufferGeometry[] = [];
    const pineTrunk = new THREE.CylinderGeometry(0.14, 0.42, 5.4, 6);
    pineTrunk.rotateZ(0.06);
    pineTrunk.translate(0, 2.6, 0);
    pineParts.push(pineTrunk);

    const pineCanopySpecs: Array<[number, number, number, number, number]> = [
      // [radius, height, cx, cy, cz] - asymmetric layered bough pads connected by limbs to the trunk
      [2.35, 1.15, -0.55, 3.3, 0.35],
      [1.95, 1.05, 0.75, 4.3, -0.30],
      [1.55, 0.95, -0.15, 5.15, 0.25],
      [2.10, 1.05, 0.25, 2.55, -0.55]
    ];
    for (let pi = 0; pi < pineCanopySpecs.length; pi++) {
      const [rad, h, cx, cy, cz] = pineCanopySpecs[pi];
      // Limb connecting trunk to bough center
      const trunkAttachY = Math.max(1.8, cy - 0.35);
      const limbVec = new THREE.Vector3(cx, cy - trunkAttachY, cz);
      const limbLen = Math.max(0.4, limbVec.length());
      const limb = new THREE.CylinderGeometry(0.06, 0.12, limbLen, 5);
      limb.translate(0, limbLen * 0.5, 0);
      const limbQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        limbVec.clone().normalize()
      );
      limb.applyQuaternion(limbQuat);
      limb.translate(0, trunkAttachY, 0);
      pineParts.push(limb);

      // 3 crossed, gently arched botanical bough cards per tier (no blocky icosahedrons)
      for (let ci = 0; ci < 3; ci++) {
        const card = new THREE.PlaneGeometry(rad * 1.85, h * 1.15, 2, 2);
        const cPos = card.attributes.position as THREE.BufferAttribute;
        for (let vi = 0; vi < cPos.count; vi++) {
          const vx = cPos.getX(vi);
          const vy = cPos.getY(vi);
          const distN = Math.abs(vx) / Math.max(0.01, rad * 0.925);
          // Arch downward slightly toward tips for natural pine-bough silhouette
          cPos.setXYZ(vi, vx, vy - distN * distN * h * 0.24, cPos.getZ(vi));
        }
        card.rotateX((ci === 0 ? -0.22 : 0.18) * (pi % 2 === 0 ? 1 : -1));
        card.rotateY((ci / 3) * Math.PI + pi * 0.55);
        card.translate(cx, cy, cz);
        card.computeVertexNormals();
        pineParts.push(card);
      }
    }
    const treeGeo = mergeNormalized(pineParts);
    for (const tp of pineParts) tp.dispose();

    const treeCount = 135;
    const treeInst = new THREE.InstancedMesh(treeGeo, mats.foliageNight, treeCount);
    treeInst.name = 'FestivalHorizonTreeline';
    const treeDummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const clumpAngle = Math.floor(i / 3) * ((Math.PI * 2) / 45) + (rng() - 0.5) * 0.08;
      const rad = 99 + rng() * 28;
      const tx = Math.cos(clumpAngle) * rad + (rng() - 0.5) * 3.5;
      const tz = Math.sin(clumpAngle) * rad + (rng() - 0.5) * 3.5;
      const nearNorthAxis = Math.abs(tx) < 18 && tz < -85;
      const scaleY = nearNorthAxis ? 0.45 : 0.65 + rng() * 1.15;
      const scaleXZ = 0.78 + rng() * 0.95;
      treeDummy.position.set(tx, -0.15 + rng() * 0.65, tz);
      treeDummy.scale.set(scaleXZ, scaleY, scaleXZ * (0.80 + rng() * 0.40));
      treeDummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      treeDummy.updateMatrix();
      treeInst.setMatrixAt(i, treeDummy.matrix);
    }
    treeInst.instanceMatrix.needsUpdate = true;
    treeInst.computeBoundingSphere();
    shoreGroup.add(treeInst);

    // 3b. Lakeside Weeping Willow Silhouettes along low coves & promontories - arched branches + crossed crown cards
    const willowParts: THREE.BufferGeometry[] = [];
    const wTrunk = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 6);
    wTrunk.rotateZ(0.16);
    wTrunk.translate(0, 1.5, 0);
    willowParts.push(wTrunk);
    const wCrownX = -Math.sin(0.16) * 1.5;
    const wCrownY = 1.5 + Math.cos(0.16) * 1.5;
    // Crossed botanical crown cards seated directly on the trunk fork (replaces blocky dodecahedron)
    for (let ci = 0; ci < 3; ci++) {
      const crownCard = new THREE.PlaneGeometry(3.8, 1.85, 2, 2);
      crownCard.rotateX(-0.18);
      crownCard.rotateY((ci / 3) * Math.PI);
      crownCard.translate(wCrownX, wCrownY + 0.55, 0);
      crownCard.computeVertexNormals();
      willowParts.push(crownCard);
    }
    for (let fi = 0; fi < 7; fi++) {
      const fang = (fi / 7) * Math.PI * 2;
      const fx = wCrownX + Math.cos(fang) * 1.55;
      const fz = Math.sin(fang) * 1.55;
      // Primary bough connecting trunk crown directly to drooping frond top
      const boughVec = new THREE.Vector3(fx - wCrownX, 0.65, fz);
      const boughLen = boughVec.length();
      const bough = new THREE.CylinderGeometry(0.05, 0.10, boughLen, 5);
      bough.translate(0, boughLen * 0.5, 0);
      bough.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), boughVec.clone().normalize())
      );
      bough.translate(wCrownX, wCrownY, 0);
      willowParts.push(bough);

      const frond = new THREE.CylinderGeometry(0.14, 0.04, 3.2, 4);
      frond.translate(fx, wCrownY + 0.65 - 1.55, fz);
      willowParts.push(frond);
    }
    const willowGeo = mergeNormalized(willowParts);
    for (const wp of willowParts) wp.dispose();

    const willowCount = 60;
    const willowInst = new THREE.InstancedMesh(willowGeo, mats.foliageNight, willowCount);
    willowInst.name = 'FestivalShoreWillows';
    for (let i = 0; i < willowCount; i++) {
      const theta = (i / willowCount) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 94 + rng() * 14;
      const wx = Math.cos(theta) * rad;
      const wz = Math.sin(theta) * rad;
      const nearNorth = Math.abs(wx) < 18 && wz < -84;
      const sc = nearNorth ? 0.5 : 0.78 + rng() * 0.65;
      treeDummy.position.set(wx, -0.15 + rng() * 0.35, wz);
      treeDummy.scale.set(sc * (0.9 + rng() * 0.25), sc, sc * (0.9 + rng() * 0.25));
      treeDummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
      treeDummy.updateMatrix();
      willowInst.setMatrixAt(i, treeDummy.matrix);
    }
    willowInst.instanceMatrix.needsUpdate = true;
    willowInst.computeBoundingSphere();
    shoreGroup.add(willowInst);

    // 3c. Asymmetric Ridge Cypress / Crag Pines on upper rocky foothills
    const cyParts: THREE.BufferGeometry[] = [];
    const cyBoughs: Array<[number, number, number, number]> = [
      [1.35, 3.2, -0.22, 2.2],
      [1.10, 3.0, 0.25, 4.1],
      [0.75, 2.6, -0.12, 5.8]
    ];
    for (let ci = 0; ci < cyBoughs.length; ci++) {
      const [r, h, ox, cy] = cyBoughs[ci];
      const cg = new THREE.ConeGeometry(r, h, 6, 1);
      cg.translate(ox, cy, (ci % 2 === 0 ? 1 : -1) * 0.14);
      cyParts.push(cg);
    }
    const cyGeo = mergeNormalized(cyParts);
    for (const cp of cyParts) cp.dispose();

    const cyCount = 65;
    const cyInst = new THREE.InstancedMesh(cyGeo, mats.foliageNight, cyCount);
    cyInst.name = 'FestivalRidgeCypress';
    for (let i = 0; i < cyCount; i++) {
      const theta = (i / cyCount) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      const rad = 110 + rng() * 26;
      const cx = Math.cos(theta) * rad;
      const cz = Math.sin(theta) * rad;
      const nearNorth = Math.abs(cx) < 20 && cz < -90;
      const sy = nearNorth ? 0.45 : 0.8 + rng() * 0.95;
      treeDummy.position.set(cx, 0.55 + rng() * 1.9, cz);
      treeDummy.scale.set(0.85 + rng() * 0.45, sy, 0.85 + rng() * 0.45);
      treeDummy.rotation.set((rng() - 0.5) * 0.10, rng() * Math.PI * 2, (rng() - 0.5) * 0.10);
      treeDummy.updateMatrix();
      cyInst.setMatrixAt(i, treeDummy.matrix);
    }
    cyInst.instanceMatrix.needsUpdate = true;
    cyInst.computeBoundingSphere();
    shoreGroup.add(cyInst);

    // 4. Far-off warm-lit riverside shophouses & small shoreline pagodas across NE/NW/E/W/S banks
    const riversideGroup = new THREE.Group();
    riversideGroup.name = 'DistantRiversideTownHouses';
    for (let i = 0; i < 24; i++) {
      const sectorAng = (i / 24) * Math.PI * 2 + 0.14 + (rng() - 0.5) * 0.08;
      const rad = 102 + rng() * 12;
      const hx = Math.cos(sectorAng) * rad;
      const hz = Math.sin(sectorAng) * rad;
      // Keep directly behind center hero moon pagoda clear
      if (Math.abs(hx) < 15 && hz < -90) continue;

      const house = new THREE.Group();
      house.position.set(hx, 0.35, hz);
      house.lookAt(0, 0.35, 0);

      const w = 4.2 + rng() * 2.4;
      const h = 3.2 + rng() * 1.8;
      const d = 3.4 + rng() * 1.4;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.carvedTimber);
      body.position.y = h * 0.5;
      house.add(body);

      const roof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(w + 1.1, d + 1.1, 0.4, 0.4, 1.55 + rng() * 0.55, 0.36, 4, 4),
        mats.pagodaRoof
      );
      roof.position.y = h + 0.1;
      house.add(roof);

      const win = this.createRecessedLatticeWindowGroup(w * 0.58, h * 0.42, 3, 2);
      win.position.set(0, h * 0.56, d * 0.5 + 0.04);
      house.add(win);

      const townRefl = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.52, 8.5),
        mats.waterReflColumn
      );
      townRefl.rotation.x = -Math.PI / 2;
      townRefl.position.set(0, -0.31, d * 0.5 + 5.2);
      house.add(townRefl);

      riversideGroup.add(house);
    }
    shoreGroup.add(riversideGroup);

    // 5. Silhouetted festival-goers along the far water bank (keep frustumCulled = true & valid boundingSphere)
    const silhouetteCount = 110;
    const personGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.65, 6);
    const peopleInst = new THREE.InstancedMesh(personGeo, mats.shoreSilhouette, silhouetteCount);
    peopleInst.name = 'FestivalShoreSilhouettes';
    const dummy = new THREE.Object3D();

    for (let i = 0; i < silhouetteCount; i++) {
      const t = (i / (silhouetteCount - 1)) * 2 - 1; // -1 .. +1
      const x = t * 88 + (rng() - 0.5) * 2.2;
      const z = -74 - Math.abs(t) * 14 + (rng() - 0.5) * 3.0;
      const hScale = 0.85 + rng() * 0.35;
      dummy.position.set(x, 0.82 * hScale, z);
      dummy.scale.set(0.9 + rng() * 0.3, hScale, 0.9 + rng() * 0.3);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.updateMatrix();
      peopleInst.setMatrixAt(i, dummy.matrix);
    }
    peopleInst.instanceMatrix.needsUpdate = true;
    peopleInst.computeBoundingSphere();
    peopleInst.renderOrder = 4;
    shoreGroup.add(peopleInst);

    // 6. Dense warm golden horizon release lanterns + live rippled water reflections (Wave 5 GPU shader)
    const lanternCount = 120;
    const bulbBaseGeo = new THREE.CylinderGeometry(0.42, 0.30, 0.96, 7);
    const basePosArr = new Float32Array(lanternCount * 4);
    const scaleTintArr = new Float32Array(lanternCount * 2);

    for (let i = 0; i < lanternCount; i++) {
      const t = (rng() - 0.5) * 2;
      basePosArr[i * 4 + 0] = t * 84;
      basePosArr[i * 4 + 1] = 1.45 + Math.pow(rng(), 1.6) * 4.2;
      basePosArr[i * 4 + 2] = -72.5 - Math.abs(t) * 14 + (rng() - 0.5) * 4.5;
      basePosArr[i * 4 + 3] = rng() * Math.PI * 2;

      scaleTintArr[i * 2 + 0] = 0.78 + rng() * 0.85;
      scaleTintArr[i * 2 + 1] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeHorizonLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = bulbBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aScaleTint', new THREE.InstancedBufferAttribute(scaleTintArr, 2));
      const mat = createHorizonLanternMaterial(isReflection);
      if (isReflection) {
        this.horizonLanternReflMaterial = mat;
      } else {
        this.horizonLanternMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, lanternCount);
      inst.name = isReflection ? 'FestivalHorizonReflections' : 'FestivalHorizonLanterns';
      for (let i = 0; i < lanternCount; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    shoreGroup.add(makeHorizonLayer(true));
    shoreGroup.add(makeHorizonLayer(false));
    bulbBaseGeo.dispose();
    this.scene.add(shoreGroup);
  }

export function buildFloatingHoaDangAndRipples(this: LanternNightScene): void {
    // 180 classic drifting lotus hoa đăng + 36 larger foreground royal hoa đăng = 216 total
    const count = 216;
    const rng = mulberry32(99002026);

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isRoyal = i >= 180;
      let x: number;
      let z: number;

      // Carve clear dark reflective mirror water channel down central vista & avoid pier footprint
      let attempts = 0;
      do {
        const ang = isRoyal ? (rng() - 0.5) * Math.PI * 1.1 : rng() * Math.PI * 2;
        const rad = isRoyal
          ? 8.5 + rng() * 28
          : 5.5 + Math.pow(rng(), 0.78) * 98;
        x = isRoyal ? Math.sin(ang) * rad : Math.cos(ang) * rad;
        z = isRoyal ? -Math.cos(ang) * rad + 10 : Math.sin(ang) * rad;
        attempts++;
      } while (
        attempts < 24 &&
        ((Math.abs(x) <= 5.8 && z >= 11.5 && z <= 32.5) ||
          (Math.abs(x) <= 5.0 && z >= -46.0 && z <= 11.5))
      );

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = isRoyal ? 0.35 + rng() * 0.95 : 0.45 + rng() * 1.65;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = isRoyal ? 0.03 + rng() * 0.045 : 0.045 + rng() * 0.075;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = isRoyal ? 0.66 + rng() * 0.28 : 0.44 + rng() * 0.24;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const lotusBaseGeo = createHoaDangGeometry();
    const identity = new THREE.Matrix4();

    // 1. Floating Hoa Đăng above water
    const lotusGeo = lotusBaseGeo.clone();
    lotusGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    lotusGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.hoaDangMaterial = createHoaDangMaterial(false);
    const lotusMesh = new THREE.InstancedMesh(lotusGeo, this.hoaDangMaterial, count);
    lotusMesh.name = 'FloatingHoaDangLanterns';
    for (let i = 0; i < count; i++) lotusMesh.setMatrixAt(i, identity);
    lotusMesh.instanceMatrix.needsUpdate = true;
    lotusMesh.frustumCulled = false;
    lotusMesh.renderOrder = 4;
    this.scene.add(lotusMesh);

    // 2. Mirrored Hoa Đăng underwater reflections
    const lotusReflGeo = lotusBaseGeo.clone();
    lotusReflGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    lotusReflGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.hoaDangReflMaterial = createHoaDangMaterial(true);
    const lotusReflMesh = new THREE.InstancedMesh(lotusReflGeo, this.hoaDangReflMaterial, count);
    lotusReflMesh.name = 'HoaDangWaterReflections';
    for (let i = 0; i < count; i++) lotusReflMesh.setMatrixAt(i, identity);
    lotusReflMesh.instanceMatrix.needsUpdate = true;
    lotusReflMesh.frustumCulled = false;
    lotusReflMesh.renderOrder = 1;
    this.scene.add(lotusReflMesh);
    lotusBaseGeo.dispose();

    // 3. Concentric expanding glowing ripple rings on water around each Hoa Đăng
    const rippleQuad = new THREE.PlaneGeometry(1, 1);
    rippleQuad.rotateX(-Math.PI / 2);
    rippleQuad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    rippleQuad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.rippleMaterial = createHoaDangRippleMaterial();
    const rippleMesh = new THREE.InstancedMesh(rippleQuad, this.rippleMaterial, count);
    rippleMesh.name = 'HoaDangConcentricRipples';
    for (let i = 0; i < count; i++) rippleMesh.setMatrixAt(i, identity);
    rippleMesh.instanceMatrix.needsUpdate = true;
    rippleMesh.frustumCulled = false;
    rippleMesh.renderOrder = 3;
    this.scene.add(rippleMesh);
  }
