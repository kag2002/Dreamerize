import * as THREE from 'three';
import { ResourceScope } from '../../framework/ResourceScope';

/**
 * Built-in look-dev mood presets for the Ceramic World surrounding environment.
 * Default: KILN_SUNSET (warm kiln-amber horizon fading into ivory porcelain & misty celadon zenith).
 * Switch `activePreset` to 'CELADON_MIST' for serene pale celadon & cobalt ink-wash atmosphere.
 */
export type CeramicEnvPresetName = 'KILN_SUNSET' | 'CELADON_MIST';

export interface CeramicEnvPreset {
  name: CeramicEnvPresetName;
  sunDirection: [number, number, number];
  // 60-30-10 Terrain Glaze Palette
  terrainIvory: string;
  terrainCeladon: string;
  terrainCeladonDeep: string;
  terrainCobaltDark: string;
  terrainCobaltLight: string;
  terrainCrackleAsh: string;
  terrainKintsugiGold: string;
  // Sky Dome Multi-Stop Ceramic Gradient
  skyHorizon: string;
  skyMidIvory: string;
  skyZenith: string;
  skyCloudInk: string;
  skyCloudIvory: string;
  skySunGlow: string;
  // Distant Sơn Thủy Glazed Mountains
  mountainBaseMist: string;
  mountainMidCeladon: string;
  mountainPeakIvory: string;
  mountainInkShade: string;
  mountainRimTint: string;
  // Synchronized Fog & Environment Lighting
  fogColor: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  rimColor: string;
  rimIntensity: number;
  envMapIntensity: number;
  // Lantern & Kiln Ember Warmth
  lanternCore: string;
  lanternShell: string;
  emberColor: string;
}

export const CERAMIC_ENV_CONFIG: {
  activePreset: CeramicEnvPresetName;
  presets: Record<CeramicEnvPresetName, CeramicEnvPreset>;
} = {
  activePreset: 'KILN_SUNSET',
  presets: {
    KILN_SUNSET: {
      name: 'KILN_SUNSET',
      sunDirection: [0.52, 0.34, 0.78],
      // 60% Dominant Base (Porcelain Ivory -> Pooled Celadon)
      terrainIvory: '#EFE8DC',
      terrainCeladon: '#C3D6C9',
      terrainCeladonDeep: '#9EBBA9',
      // 30% Secondary Motifs (Washed Men Lam Cobalt + Tea-Stained Men Rạn Ash)
      terrainCobaltDark: '#2B4D7E',
      terrainCobaltLight: '#5376A3',
      terrainCrackleAsh: '#7A6E60',
      // 10% Luminous Accent (Antique Kintsugi Gold)
      terrainKintsugiGold: '#C9A352',
      // Sky Dome
      skyHorizon: '#E5A87A',
      skyMidIvory: '#F3ECE0',
      skyZenith: '#9FBAC0',
      skyCloudInk: '#5B7A9E',
      skyCloudIvory: '#F8F2E8',
      skySunGlow: '#F6CC94',
      // Sơn Thủy Glazed Mountains
      mountainBaseMist: '#8EA6AE',
      mountainMidCeladon: '#A8C2B8',
      mountainPeakIvory: '#F2EAE0',
      mountainInkShade: '#4B698C',
      mountainRimTint: '#F5CCA0',
      // Synchronized Atmospheric Fog & Lighting Rig
      fogColor: '#E5A87A',
      fogDensity: 0.00066,
      hemiSky: '#DDE9EE',
      hemiGround: '#CBB8A0',
      hemiIntensity: 0.84,
      sunColor: '#FFE5BD',
      sunIntensity: 1.98,
      rimColor: '#8FB2C9',
      rimIntensity: 0.56,
      envMapIntensity: 0.80,
      // Floating Porcelain Lanterns & Kiln Embers
      lanternCore: '#FFD48C',
      lanternShell: '#F7E7CF',
      emberColor: '#F3C48A',
    },
    CELADON_MIST: {
      name: 'CELADON_MIST',
      sunDirection: [0.46, 0.44, 0.77],
      terrainIvory: '#F3EDE2',
      terrainCeladon: '#C2D7CC',
      terrainCeladonDeep: '#9BB9AB',
      terrainCobaltDark: '#2B4D7E',
      terrainCobaltLight: '#5679A8',
      terrainCrackleAsh: '#7D7469',
      terrainKintsugiGold: '#C9A352',
      skyHorizon: '#C9DBD3',
      skyMidIvory: '#F3EFE6',
      skyZenith: '#8CA8BA',
      skyCloudInk: '#4A6B94',
      skyCloudIvory: '#FAF7F0',
      skySunGlow: '#F6E8CC',
      mountainBaseMist: '#7E9EB0',
      mountainMidCeladon: '#A5C1B6',
      mountainPeakIvory: '#F4EFE6',
      mountainInkShade: '#3E5E86',
      mountainRimTint: '#E9F2EE',
      fogColor: '#C9DBD3',
      fogDensity: 0.00068,
      hemiSky: '#DAE9EC',
      hemiGround: '#B8C4BA',
      hemiIntensity: 0.88,
      sunColor: '#FFF3DF',
      sunIntensity: 1.88,
      rimColor: '#7EA5C4',
      rimIntensity: 0.62,
      envMapIntensity: 0.82,
      lanternCore: '#FFE0A4',
      lanternShell: '#F5EFE2',
      emberColor: '#E9CFA0',
    },
  },
};

export function getActiveCeramicEnvPreset(
  presetName: CeramicEnvPresetName = CERAMIC_ENV_CONFIG.activePreset,
): CeramicEnvPreset {
  return CERAMIC_ENV_CONFIG.presets[presetName];
}

// =============================================================================
// PILLAR 1: GLAZED CERAMIC TERRAIN (MeshPhysicalMaterial + World-Space GLSL)
// =============================================================================

/**
 * Builds the world-space glazed Bat Trang porcelain terrain material:
 *  - Height & slope glaze pooling ("men chảy": warm ivory -> translucent celadon valleys)
 *  - Dual-octave true-edge-distance Voronoi crackle ("men rạn") with micro-groove normal bump & rough fissures
 *  - Domain-warped cobalt "men lam" thủy ba (scalloped waves) + vân mây cổ (cloud scrolls) with 60–70% negative space
 *  - Sparse 5–8% Kintsugi antique gold seams (metalness 0.85, roughness 0.26, clearcoat reduced 70%)
 *  - Faint potter's wheel concentric porcelain basin rim lines
 *  - Derivative-aware (`fwidth`) + distance anti-shimmer filtering
 */
export function createGlazedCeramicTerrainMaterial(
  scope: ResourceScope,
  preset: CeramicEnvPreset = getActiveCeramicEnvPreset(),
): THREE.MeshPhysicalMaterial {
  const mat = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      roughness: 0.40,
      metalness: 0.0,
      clearcoat: 0.72,
      clearcoatRoughness: 0.20,
      reflectivity: 0.86,
      envMapIntensity: preset.envMapIntensity,
    }),
  );

  // Convert sRGB hex stops to Three.js linear colors so shader mixes accurately in linear space
  const uIvory = new THREE.Color(preset.terrainIvory);
  const uCeladon = new THREE.Color(preset.terrainCeladon);
  const uCeladonDeep = new THREE.Color(preset.terrainCeladonDeep);
  const uCobaltDark = new THREE.Color(preset.terrainCobaltDark);
  const uCobaltLight = new THREE.Color(preset.terrainCobaltLight);
  const uCrackleAsh = new THREE.Color(preset.terrainCrackleAsh);
  const uGold = new THREE.Color(preset.terrainKintsugiGold);

  mat.customProgramCacheKey = () => `bat-trang-glazed-porcelain-terrain-${preset.name}-v1`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCerIvory = { value: uIvory };
    shader.uniforms.uCerCeladon = { value: uCeladon };
    shader.uniforms.uCerCeladonDeep = { value: uCeladonDeep };
    shader.uniforms.uCerCobaltDark = { value: uCobaltDark };
    shader.uniforms.uCerCobaltLight = { value: uCobaltLight };
    shader.uniforms.uCerCrackleAsh = { value: uCrackleAsh };
    shader.uniforms.uCerGold = { value: uGold };

    // --- VERTEX SHADER: pass true world-space position & world-space normal ---
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCerWorldPos;
        varying vec3 vCerWorldNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 cerWp = modelMatrix * vec4(transformed, 1.0);
        vCerWorldPos = cerWp.xyz;
        vCerWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    // --- FRAGMENT SHADER: Layered Porcelain Glaze, Men Rạn, Men Lam & Kintsugi Gold ---
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uCerIvory;
        uniform vec3 uCerCeladon;
        uniform vec3 uCerCeladonDeep;
        uniform vec3 uCerCobaltDark;
        uniform vec3 uCerCobaltLight;
        uniform vec3 uCerCrackleAsh;
        uniform vec3 uCerGold;
        varying vec3 vCerWorldPos;
        varying vec3 vCerWorldNormal;

        float cerHash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        vec2 cerHash22(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.xx + p3.yz) * p3.zy);
        }

        float cerNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = cerHash21(i);
          float b = cerHash21(i + vec2(1.0, 0.0));
          float c = cerHash21(i + vec2(0.0, 1.0));
          float d = cerHash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float cerFbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += amp * cerNoise(p);
            p = rot * p * 2.03 + vec2(17.1, 31.7);
            amp *= 0.5;
          }
          return v;
        }

        // Exact-border Voronoi returning:
        //  .x = true perpendicular distance to nearest cell border (uniform crack width!)
        //  .y = cell hash id (0..1)
        //  .zw = unit normal direction across border for crisp micro-groove bump
        vec4 cerVoronoiEdge(vec2 x) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          vec2 mg, mr;
          float md = 8.0;
          vec2 bestCell = vec2(0.0);

          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = cerHash22(n + g);
              vec2 r = g + (0.14 + 0.72 * o) - f;
              float d = dot(r, r);
              if (d < md) {
                md = d;
                mr = r;
                mg = g;
                bestCell = n + g;
              }
            }
          }

          float edgeDist = 8.0;
          vec2 edgeDir = vec2(0.0, 1.0);
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = mg + vec2(float(i), float(j));
              vec2 o = cerHash22(n + g);
              vec2 r = g + (0.14 + 0.72 * o) - f;
              vec2 diff = r - mr;
              float lenDiff = length(diff);
              if (lenDiff > 0.0001) {
                float d = dot(0.5 * (mr + r), diff / lenDiff);
                if (d < edgeDist) {
                  edgeDist = d;
                  edgeDir = diff / lenDiff;
                }
              }
            }
          }
          return vec4(edgeDist, cerHash21(bestCell), edgeDir);
        }

        // Traditional Bat Trang scalloped water-wave pattern (thủy ba / sóng nước)
        float cerThuyBaWaves(vec2 p, float aa) {
          vec2 g = p;
          float row = floor(g.y);
          g.x += mod(row, 2.0) * 0.5;
          vec2 local = fract(g) - vec2(0.5, 0.0);

          float d0 = length(local);
          float d1 = length(local - vec2(0.5, 0.5));
          float d2 = length(local - vec2(-0.5, 0.5));
          float d = min(d0, min(d1, d2));

          // Concentric scalloped porcelain wave arcs (3 delicate rings per scallop)
          float rings = abs(fract(d * 5.2) - 0.5) * 2.0;
          float stroke = 1.0 - smoothstep(0.10, 0.24 + aa * 2.4, rings);
          float softHalo = 1.0 - smoothstep(0.18, 0.58 + aa * 2.0, rings);
          float rimClip = smoothstep(0.62, 0.14, d);
          return (stroke * 0.72 + softHalo * 0.28) * rimClip;
        }

        // Traditional swirling ceramic cloud scroll contours (vân mây cổ)
        float cerCloudScrolls(vec2 p, float aa) {
          vec2 q = vec2(cerFbm(p * 0.85), cerFbm(p * 0.85 + vec2(5.2, 1.3)));
          vec2 r = vec2(cerFbm(p + 1.65 * q + vec2(1.7, 9.2)), cerFbm(p + 1.65 * q + vec2(8.3, 2.8)));
          float field = cerFbm(p * 0.75 + 1.45 * r);
          float contour = abs(fract(field * 5.5) - 0.5) * 2.0;
          float line = 1.0 - smoothstep(0.06, 0.22 + aa * 2.8, contour);
          float wash = smoothstep(0.46, 0.76, field) * 0.34;
          return clamp(line * 0.68 + wash, 0.0, 1.0);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 cerWp = vCerWorldPos.xz;
        float cerCamDist = length(cameraPosition - vCerWorldPos);
        float cerSlope = clamp(1.0 - vCerWorldNormal.y, 0.0, 1.0);

        // Distance attenuation factors (strictly prevent far moire & pixel shimmer)
        float cerFarAtten = smoothstep(235.0, 52.0, cerCamDist);
        float cerMidAtten = smoothstep(165.0, 28.0, cerCamDist);
        float cerNearAtten = smoothstep(54.0, 10.0, cerCamDist);

        // 1. HEIGHT & SLOPE GLAZE POOLING ("MEN CHẢY")
        float cerMacroNoise = cerFbm(cerWp * 0.022);
        float cerMedNoise = cerFbm(cerWp * 0.085 + vec2(11.3, 4.7));
        // Normalized elevation: valleys & riverbanks pool thicker translucent celadon; hills show warm ivory
        float cerValleyPool = 1.0 - smoothstep(-0.35, 2.9, vCerWorldPos.y + (cerMacroNoise - 0.5) * 1.45);
        float cerConcavePool = clamp(cerValleyPool * 0.78 + smoothstep(0.32, 0.78, cerMacroNoise) * 0.34 - cerSlope * 0.30, 0.0, 1.0);
        vec3 cerBase = mix(uCerIvory, uCerCeladon, cerConcavePool);
        // Thicker pooled celadon right along river basins & low depressions
        float cerShorePool = 1.0 - smoothstep(-0.55, 0.55, vCerWorldPos.y);
        cerBase = mix(cerBase, uCerCeladonDeep, cerShorePool * 0.62);
        // Subtle mineral kiln variation across the porcelain body
        cerBase *= (0.955 + cerMedNoise * 0.085);

        // 2. DUAL-OCTAVE PROCEDURAL MEN RẠN (CRACKLE GLAZE)
        vec2 cerWarp = vec2(cerFbm(cerWp * 0.14), cerFbm(cerWp * 0.14 + vec2(7.4, 2.9))) - 0.5;
        vec2 cerCrackUv = cerWp * 0.44 + cerWarp * 0.36; // ~2.25m organic ceramic fracture cells
        vec4 cerV1 = cerVoronoiEdge(cerCrackUv);
        float cerAa1 = max(fwidth(cerV1.x), 0.002);
        float cerPrimaryCrack = (1.0 - smoothstep(0.016, 0.042 + cerAa1 * 1.6, cerV1.x)) * cerFarAtten;

        // Subtle tile-to-tile porcelain glaze thickness nuance
        cerBase *= (0.978 + cerV1.y * 0.044);

        // Secondary fine internal micro-craze visible only near camera
        vec4 cerV2 = cerVoronoiEdge(cerWp * 1.38 + cerWarp * 0.55);
        float cerAa2 = max(fwidth(cerV2.x), 0.004);
        float cerMicroCrack = (1.0 - smoothstep(0.014, 0.036 + cerAa2 * 1.8, cerV2.x)) * cerNearAtten;

        // 3. PROCEDURAL MEN LAM (HAND-PAINTED COBALT MOTIFS WITH 60–70% NEGATIVE SPACE)
        // Domain-warped flowing ink-wash ribbons covering ~32-38% of terrain
        float cerRibbonField = cerFbm(cerWp * 0.024 + cerWarp * 1.25);
        float cerRibbonMask = smoothstep(0.47, 0.69, cerRibbonField);
        // Keep central plaza terrace & steep rocky ridges calmer for architectural legibility
        float cerCenterCalm = smoothstep(10.5, 21.0, length(cerWp));
        float cerCobaltZone = cerRibbonMask * cerCenterCalm * (1.0 - cerSlope * 0.45) * cerMidAtten;

        // Blend scalloped thủy ba waves & swirling vân mây cổ smoothly across regions
        float cerMotifMix = smoothstep(0.36, 0.66, cerFbm(cerWp * 0.016 + vec2(19.2, 8.5)));
        float cerWaveAa = clamp(cerCamDist * 0.0025, 0.005, 0.25);
        float cerWaves = cerThuyBaWaves(cerWp * 0.22 + cerWarp * 0.45, cerWaveAa);
        float cerClouds = cerCloudScrolls(cerWp * 0.075, cerWaveAa);
        float cerMotifPattern = mix(cerWaves, cerClouds, cerMotifMix);

        // Soft kiln ink-bleed feathering (cobalt diffusing gently into molten glaze)
        float cerInkBleed = smoothstep(0.28, 0.78, cerRibbonField) * cerCenterCalm * cerMidAtten * 0.085;
        vec3 cerCobaltCol = mix(uCerCobaltLight, uCerCobaltDark, clamp(cerMotifPattern * 0.85, 0.0, 1.0));
        // Strictly disciplined opacity (0.16–0.26) so exhibition artworks stay undisputed visual heroes!
        float cerCobaltAlpha = clamp(cerCobaltZone * cerMotifPattern * 0.25 + cerInkBleed, 0.0, 0.27);
        cerBase = mix(cerBase, cerCobaltCol, cerCobaltAlpha);

        // 4. SUBTLE ARCHITECTURAL PORCELAIN BASIN RIM RINGS (CONCENTRIC KILN-WHEEL BANDS)
        float cerDistR = length(cerWp);
        float cerRimBand1 = exp(-pow((cerDistR - 15.5) * 1.1, 2.0));
        float cerRimBand2 = exp(-pow((cerDistR - 44.0) * 0.55, 2.0));
        float cerRimBand3 = exp(-pow((cerDistR - 72.0) * 0.35, 2.0));
        float cerWheelFine = (sin(cerDistR * 4.5) * 0.5 + 0.5) * smoothstep(92.0, 16.0, cerDistR) * 0.032 * cerNearAtten;
        float cerRimMask = clamp((cerRimBand1 * 0.16 + cerRimBand2 * 0.11 + cerRimBand3 * 0.08) * cerFarAtten + cerWheelFine, 0.0, 0.20);
        cerBase = mix(cerBase, uCerCobaltLight, cerRimMask);

        // 5. TEA-STAINED MEN RẠN FISSURE TINTING
        float cerCrackTotal = clamp(cerPrimaryCrack * 0.82 + cerMicroCrack * 0.36, 0.0, 1.0);
        cerBase = mix(cerBase, uCerCrackleAsh, cerCrackTotal * 0.42);

        // 6. SPARSE KINTSUGI GOLD SEAMS (~5-8% OF PRIMARY CRACKLE FRACTURES)
        // Curated artistic gold veins masked by low-frequency sinuous ridge noise
        float cerVeinNoise = cerFbm(cerWp * 0.032 + vec2(3.1, 14.7));
        float cerGoldPatch = smoothstep(0.67, 0.78, cerVeinNoise) * step(0.42, cerV1.y);
        float cerGoldLine = (1.0 - smoothstep(0.012, 0.044 + cerAa1 * 1.4, cerV1.x)) * cerFarAtten;
        float cerGoldVein = clamp(cerGoldLine * cerGoldPatch, 0.0, 1.0);
        cerBase = mix(cerBase, uCerGold, cerGoldVein * 0.96);

        // Gentle plaza rim contact grounding shadow
        float cerPlazaAo = smoothstep(9.5, 13.0, cerDistR);
        cerBase *= mix(0.86, 1.0, cerPlazaAo);

        diffuseColor.rgb = cerBase;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Smooth glassy glaze in pooled celadon valleys; higher roughness inside matte crackle fissures;
        // brushed antique satin finish (0.26) inside Kintsugi gold seams.
        roughnessFactor = clamp(roughnessFactor - cerConcavePool * 0.06, 0.28, 0.52);
        roughnessFactor = mix(roughnessFactor, 0.80, clamp(cerPrimaryCrack * 0.88 + cerMicroCrack * 0.35, 0.0, 1.0));
        roughnessFactor = mix(roughnessFactor, 0.26, cerGoldVein);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        // Dielectric glazed porcelain everywhere except authentic metallic Kintsugi gold seams (0.85)
        metalnessFactor = mix(metalnessFactor, 0.85, cerGoldVein);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Analytic Voronoi crack micro-groove normal perturbation (crisp, zero derivative blockiness)
        float cerGrooveSlope = (cerPrimaryCrack * (1.0 - cerGoldVein * 0.75) * 0.22 + cerMicroCrack * 0.09);
        vec3 cerWorldBump = vec3(cerV1.z, 0.0, cerV1.w) * cerGrooveSlope;
        vec3 cerViewBump = normalize(mat3(viewMatrix) * (cerWorldBump + vec3(0.0, 1.0, 0.0))) - normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
        normal = normalize(normal + cerViewBump * 0.65);`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          // Reduce clearcoat by 70% inside Kintsugi gold veins so brushed gold sits flush atop the glaze,
          // and break gloss cleanly inside matte tea-stained crackle fissures.
          material.clearcoat *= (1.0 - cerGoldVein * 0.70) * (1.0 - cerCrackTotal * 0.48);
          material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.48, cerCrackTotal * 0.65);
        #endif`,
      );
  };

  return mat;
}

// =============================================================================
// PILLAR 2: ENCLOSING PORCELAIN SKY DOME ("Inside a Vast Fired Vessel")
// =============================================================================

/**
 * Custom GLSL inverted-sphere Porcelain Sky Dome:
 *  - Multi-stop ceramic glaze gradient (kiln-amber/apricot horizon -> ivory mid-sky -> misty celadon zenith)
 *  - Slow-drifting domain-warped painted ink-wash cloud scrolls ("mây cổ")
 *  - Ultra-faint potter's wheel concentric throwing rings ("vân bàn xoay") near the zenith
 *  - Feathered watercolor-glaze sun halo matching primary directional sunlight
 */
export function createPorcelainSkyDomeMaterial(
  scope: ResourceScope,
  timeUniform: { value: number },
  preset: CeramicEnvPreset = getActiveCeramicEnvPreset(),
): THREE.ShaderMaterial {
  const sunDir = new THREE.Vector3(...preset.sunDirection).normalize();

  return scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: timeUniform,
        uHorizon: { value: new THREE.Color(preset.skyHorizon) },
        uMidIvory: { value: new THREE.Color(preset.skyMidIvory) },
        uZenith: { value: new THREE.Color(preset.skyZenith) },
        uCloudInk: { value: new THREE.Color(preset.skyCloudInk) },
        uCloudIvory: { value: new THREE.Color(preset.skyCloudIvory) },
        uSunGlow: { value: new THREE.Color(preset.skySunGlow) },
        uSunDir: { value: sunDir },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uHorizon;
        uniform vec3 uMidIvory;
        uniform vec3 uZenith;
        uniform vec3 uCloudInk;
        uniform vec3 uCloudIvory;
        uniform vec3 uSunGlow;
        uniform vec3 uSunDir;
        varying vec3 vDir;

        float skyHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float skyNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), f.x),
            mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float skyFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += a * skyNoise(p);
            p = m * p * 2.04 + vec2(9.2, 4.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);

          // 1. Multi-stop ceramic atmospheric gradient (horizon -> ivory mid-sky -> misty celadon zenith)
          vec3 col = mix(uHorizon, uMidIvory, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.24, 0.84, h));

          // 2. Feathered painted watercolor-glaze sun halo (zero harsh geometric circle)
          float sunDot = max(0.0, dot(d, normalize(uSunDir)));
          float broadCorona = pow(sunDot, 3.2) * 0.24;
          float warmWash = pow(sunDot, 14.0) * 0.34;
          float softDisc = smoothstep(0.986, 0.9992, sunDot) * 0.42;
          col = mix(col, uSunGlow, clamp(broadCorona + warmWash, 0.0, 0.68));
          col += vec3(1.0, 0.96, 0.88) * softDisc;

          // 3. Slow-drifting painted ink-wash cloud scrolls ("Mây Cổ")
          if (d.y > 0.02) {
            vec2 drift = vec2(uTime * 0.012, uTime * 0.005);
            vec2 skyUv = d.xz / (d.y + 0.34) * 1.15 + drift;
            vec2 warp = vec2(skyFbm(skyUv * 0.9), skyFbm(skyUv * 0.9 + vec2(4.3, 1.9)));
            float cloudField = skyFbm(skyUv + warp * 1.35);
            float scrollRibbon = smoothstep(0.46, 0.74, cloudField);
            float brushEdge = smoothstep(0.42, 0.58, cloudField) * (1.0 - smoothstep(0.62, 0.80, cloudField));
            float horizonFade = smoothstep(0.02, 0.22, d.y) * smoothstep(0.96, 0.36, d.y);

            // Diluted cobalt brushwork shadow + sunlit ivory glaze cloud crest
            vec3 paintedCloud = mix(uCloudInk, uCloudIvory, 0.56 + pow(sunDot, 1.8) * 0.34);
            col = mix(col, paintedCloud, scrollRibbon * horizonFade * 0.34);
            col = mix(col, uCloudInk, brushEdge * horizonFade * 0.14);
          }

          // 4. Ultra-faint concentric potter's wheel throwing rings ("Vân Bàn Xoay") & porcelain sheen at zenith
          if (d.y > 0.18) {
            float polarR = acos(clamp(d.y, 0.0, 1.0)); // 0 at zenith
            float rings = sin(polarR * 68.0) * 0.5 + 0.5;
            float fineRings = sin(polarR * 155.0 + 1.2) * 0.5 + 0.5;
            float zenithMask = smoothstep(0.22, 0.82, d.y);
            float wheelSheen = (rings * 0.65 + fineRings * 0.35) * zenithMask;
            col = mix(col, uMidIvory, wheelSheen * 0.048);
          }

          // Seamless lower-hemisphere blend locked strictly to exact horizon color
          if (d.y < 0.0) {
            col = mix(uHorizon, uHorizon * 0.94, smoothstep(0.0, -0.25, d.y));
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
}

// =============================================================================
// PILLAR 3: DISTANT "SƠN THỦY" GLAZED PORCELAIN MOUNTAINS
// =============================================================================

/**
 * Transforms distant karst ridge rings into 3D Vietnamese "Tranh Sơn Thủy trên gốm":
 *  - Vertical height + world-noise gradient (washed cobalt-celadon base -> sunlit ivory porcelain peaks)
 *  - Soft painterly ridge ink-wash shading (normal-dot-up modulation, zero comic outlines)
 *  - Smooth fired-porcelain Fresnel rim glow (`pow(1.0 - NdotV, 3.0)`)
 *  - Exact `FogExp2` aerial perspective matching `scene.fog` for zero hard horizon seam
 */
export function createSonThuyMountainMaterial(
  scope: ResourceScope,
  layerFactor: number, // 0.0 = near ridge, 0.45 = mid ridge, 0.85 = distant horizon ridge
  preset: CeramicEnvPreset = getActiveCeramicEnvPreset(),
): THREE.ShaderMaterial {
  const sunDir = new THREE.Vector3(...preset.sunDirection).normalize();

  return scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: {
        uBaseMist: { value: new THREE.Color(preset.mountainBaseMist) },
        uMidCeladon: { value: new THREE.Color(preset.mountainMidCeladon) },
        uPeakIvory: { value: new THREE.Color(preset.mountainPeakIvory) },
        uInkShade: { value: new THREE.Color(preset.mountainInkShade) },
        uRimTint: { value: new THREE.Color(preset.mountainRimTint) },
        uFogColor: { value: new THREE.Color(preset.fogColor) },
        uFogDensity: { value: preset.fogDensity },
        uSunDir: { value: sunDir },
        uLayerFactor: { value: layerFactor },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vRidgeHeight;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          // Geometry Y spans roughly -5.5 .. ~210m across the 3 rings; uv.y carries clean 0..1 ridge height
          vRidgeHeight = clamp(uv.y, 0.0, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uBaseMist;
        uniform vec3 uMidCeladon;
        uniform vec3 uPeakIvory;
        uniform vec3 uInkShade;
        uniform vec3 uRimTint;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uSunDir;
        uniform float uLayerFactor;

        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vRidgeHeight;

        float mHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float mNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float mFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * mNoise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          // Mountain rings use BackSide so flip normal to face inward toward the viewer
          vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          float h = vRidgeHeight;
          float brushNoise = mFbm(vWorldPos.xz * 0.0085 + vec2(0.0, vWorldPos.y * 0.015));

          // 1. Sơn Thủy vertical glaze wash: indigo/celadon mist base -> sunlit ivory porcelain peaks
          float gradH = clamp(h + (brushNoise - 0.5) * 0.18, 0.0, 1.0);
          vec3 glazeCol = mix(uBaseMist, uMidCeladon, smoothstep(0.06, 0.46, gradH));
          glazeCol = mix(glazeCol, uPeakIvory, smoothstep(0.42, 0.90, gradH));

          // 2. Soft painterly brushwork contour shading along steeper slopes (normal-dot-up modulation)
          float slopeFactor = 1.0 - clamp(abs(N.y), 0.0, 1.0);
          float diffuseSun = dot(N, L) * 0.5 + 0.5;
          float inkWash = smoothstep(0.32, 0.84, slopeFactor) * (1.0 - diffuseSun * 0.55) * (0.55 + brushNoise * 0.45);
          // Nearer ridges show slightly crisper Sơn Thủy cobalt wash; outer ridges stay misty & serene
          glazeCol = mix(glazeCol, uInkShade, inkWash * mix(0.42, 0.20, uLayerFactor));

          // Gentle directional sunlight glaze lift on sun-facing slopes
          glazeCol *= (0.86 + diffuseSun * 0.24);

          // 3. Smooth fired-porcelain Fresnel rim gleam along ridges
          float ndotv = max(dot(N, V), 0.0);
          float fresnel = pow(1.0 - ndotv, 3.0);
          float sunAlign = 0.45 + 0.55 * max(dot(-V, L), 0.0);
          glazeCol += uRimTint * fresnel * (0.28 + 0.22 * h) * sunAlign;

          // 4. Seamless horizon fusion: base mist + exact FogExp2 aerial perspective matching scene.fog
          float baseMelt = 1.0 - smoothstep(0.0, 0.26, h);
          glazeCol = mix(glazeCol, uFogColor, baseMelt * 0.72);

          float fogDepth = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(fogDepth * uFogDensity * 0.92, 2.0));
          float aerialBlend = clamp(fogFactor + uLayerFactor * 0.16, 0.0, 0.84);
          glazeCol = mix(glazeCol, uFogColor, aerialBlend);

          gl_FragColor = vec4(glazeCol, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      fog: false,
    }),
  );
}

// =============================================================================
// PILLAR 4: REFINED FLOATING PORCELAIN LANTERNS & KILN EMBER ATMOSPHERE
// =============================================================================

interface RefinedLanternParticle {
  x: number;
  z: number;
  baseY: number;
  speed: number;
  swayRadius: number;
  phase: number;
  scale: number;
}

export interface RefinedCeramicAtmosphere {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

function createSoftEmberSpriteTexture(scope: ResourceScope): THREE.Texture {
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([255, 224, 175, 255]), 1, 1);
    dt.colorSpace = THREE.SRGBColorSpace;
    dt.needsUpdate = true;
    return scope.trackTexture(dt);
  }
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 248, 232, 1.0)');
    grad.addColorStop(0.28, 'rgba(255, 218, 155, 0.85)');
    grad.addColorStop(0.65, 'rgba(235, 168, 108, 0.25)');
    grad.addColorStop(1.0, 'rgba(235, 168, 108, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return scope.trackTexture(tex);
}

/**
 * Builds sculpted translucent glazed-porcelain floating sky lanterns (InstancedMesh)
 * plus a lightweight drifting golden kiln-ember shimmer layer (THREE.Points),
 * 100% tracked in `scope` for zero memory leaks on map switch/dispose.
 */
export function buildRefinedCeramicAtmosphere(
  scope: ResourceScope,
  timeUniform: { value: number },
  preset: CeramicEnvPreset = getActiveCeramicEnvPreset(),
): RefinedCeramicAtmosphere {
  const group = new THREE.Group();
  group.name = 'PorcelainLanternsAndKilnEmbers';

  // --- 1. Sculpted Translucent Glazed-Porcelain Lantern Profile (LatheGeometry) ---
  const lanternProfile = [
    new THREE.Vector2(0.01, -0.78),
    new THREE.Vector2(0.18, -0.74),
    new THREE.Vector2(0.24, -0.60), // Lower bronze collar
    new THREE.Vector2(0.36, -0.44),
    new THREE.Vector2(0.52, -0.10),
    new THREE.Vector2(0.54, 0.16), // Graceful translucent porcelain lantern belly
    new THREE.Vector2(0.42, 0.48),
    new THREE.Vector2(0.26, 0.64), // Upper collar
    new THREE.Vector2(0.28, 0.72),
    new THREE.Vector2(0.10, 0.82),
    new THREE.Vector2(0.01, 0.90), // Lotus finial tip
  ];
  const lanternGeo = scope.trackGeometry(new THREE.LatheGeometry(lanternProfile, 16));
  lanternGeo.computeVertexNormals();

  // Translucent porcelain lantern shader: warm candlelit core + smooth glossy ivory rim + dark bronze caps
  const lanternMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: timeUniform,
        uCoreColor: { value: new THREE.Color(preset.lanternCore) },
        uShellColor: { value: new THREE.Color(preset.lanternShell) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vInstTint;
        void main() {
          vLocalPos = position;
          #ifdef USE_INSTANCING_COLOR
            vInstTint = instanceColor;
          #else
            vInstTint = vec3(1.0);
          #endif
          vec4 mvPosition = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
            mat3 instNormalMat = mat3(instanceMatrix);
            vNormalView = normalize(normalMatrix * instNormalMat * normal);
          #else
            vNormalView = normalize(normalMatrix * normal);
          #endif
          mvPosition = modelViewMatrix * mvPosition;
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uCoreColor;
        uniform vec3 uShellColor;
        varying vec3 vLocalPos;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vInstTint;

        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewPos);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

          // Top & bottom bronze/ironwood caps vs translucent porcelain lantern body
          float capMask = smoothstep(0.56, 0.64, abs(vLocalPos.y));
          // Warm candlelit translucency brightest in the center of the porcelain belly
          float centerGlow = pow(ndotv, 1.35) * (1.0 - smoothstep(0.0, 0.62, abs(vLocalPos.y)));
          float porcelainRim = pow(1.0 - ndotv, 2.4);
          float pulse = 0.92 + 0.08 * sin(uTime * 2.2 + vLocalPos.y * 3.0);

          vec3 porcelainBody = mix(uShellColor, uCoreColor * 1.18, centerGlow * 0.78) * vInstTint * pulse;
          porcelainBody += uShellColor * porcelainRim * 0.28;
          vec3 bronzeCap = vec3(0.32, 0.22, 0.14);

          vec3 col = mix(porcelainBody, bronzeCap, capMask);
          gl_FragColor = vec4(col, 0.94);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
    }),
  );

  const lanternCount = 280;
  const lanternMesh = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternCount);
  lanternMesh.name = 'PorcelainSkyLanterns';
  lanternMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lanternMesh.frustumCulled = false;

  // Disciplined porcelain lantern tints harmonized with the 60-30-10 ceramic palette
  const lanternPalette = [
    new THREE.Color('#FFF2DC'), // Warm ivory porcelain
    new THREE.Color('#FFE0B2'), // Kiln amber glow
    new THREE.Color('#F5D3A8'), // Soft apricot glaze
    new THREE.Color('#DCECE4'), // Pale celadon lantern
    new THREE.Color('#DAE6F5'), // Diluted cobalt porcelain
  ];

  const particles: RefinedLanternParticle[] = [];
  for (let i = 0; i < lanternCount; i++) {
    const angle = (i / lanternCount) * Math.PI * 2 * 13.0 + (i % 17) * 0.37;
    const radius = 26 + ((i * 97) % 428);
    const baseY = 14 + ((i * 31) % 86);
    particles.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      baseY,
      speed: 0.72 + (i % 7) * 0.16,
      swayRadius: 1.6 + (i % 5) * 0.65,
      phase: i * 0.79,
      scale: 0.92 + (i % 6) * 0.24,
    });
    lanternMesh.setColorAt(i, lanternPalette[i % lanternPalette.length]);
  }
  if (lanternMesh.instanceColor) lanternMesh.instanceColor.needsUpdate = true;
  group.add(lanternMesh);

  // --- 2. Lightweight Drifting Kiln Embers & Porcelain Glaze Shimmer Motes (THREE.Points) ---
  const emberCount = 320;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount * 3); // x: phase, y: speed, z: size
  for (let i = 0; i < emberCount; i++) {
    const ang = (i * 2.399963) % (Math.PI * 2);
    const rad = 14 + Math.sqrt((i + 0.5) / emberCount) * 320;
    emberPositions[i * 3] = Math.cos(ang) * rad;
    emberPositions[i * 3 + 1] = 2 + ((i * 19.7) % 58);
    emberPositions[i * 3 + 2] = Math.sin(ang) * rad;

    emberSeeds[i * 3] = i * 0.618;
    emberSeeds[i * 3 + 1] = 0.45 + (i % 9) * 0.11;
    emberSeeds[i * 3 + 2] = 0.75 + (i % 5) * 0.32;
  }

  const emberGeo = scope.trackGeometry(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds, 3));

  const emberSprite = createSoftEmberSpriteTexture(scope);
  const emberMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: timeUniform,
        uMap: { value: emberSprite },
        uColor: { value: new THREE.Color(preset.emberColor) },
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float cycle = mod(p.y + uTime * aSeed.y * 1.45, 62.0);
          p.y = 2.0 + cycle;
          p.x += sin(uTime * 0.42 + aSeed.x * 6.2831) * 2.4;
          p.z += cos(uTime * 0.36 + aSeed.x * 4.7123) * 2.4;

          float fade = smoothstep(0.0, 7.0, cycle) * smoothstep(62.0, 50.0, cycle);
          float twinkle = 0.62 + 0.38 * sin(uTime * 2.4 + aSeed.x * 19.0);
          vAlpha = fade * twinkle * 0.72;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((135.0 * aSeed.z) / max(1.0, -mvPos.z), 2.0, 14.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(tex.rgb * uColor * 1.15, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.name = 'KilnEmberShimmerMotes';
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  const dummy = new THREE.Object3D();
  const update = (elapsed: number) => {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const rise = (elapsed * p.speed + p.phase * 7.5) % 78.0;
      const y = 11.0 + rise;
      const swayX = Math.sin(elapsed * 0.48 + p.phase) * p.swayRadius;
      const swayZ = Math.cos(elapsed * 0.42 + p.phase * 1.25) * p.swayRadius;
      const edgeFade = Math.min(1, rise / 7.0) * Math.min(1, (78.0 - rise) / 9.0);
      const s = p.scale * (0.28 + 0.72 * edgeFade);

      dummy.position.set(p.x + swayX, y, p.z + swayZ);
      dummy.rotation.set(
        Math.sin(elapsed * 0.7 + p.phase) * 0.05,
        elapsed * 0.26 + p.phase,
        Math.cos(elapsed * 0.65 + p.phase) * 0.06,
      );
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      lanternMesh.setMatrixAt(i, dummy.matrix);
    }
    lanternMesh.instanceMatrix.needsUpdate = true;
  };

  // Seed frame 0 matrices immediately so lanterns are gracefully positioned on initial paint
  update(0);

  return { group, update };
}
