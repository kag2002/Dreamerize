import * as THREE from 'three';
import { WORLD_TERRAIN_RADIUS } from '../sunflowerTerrain';

export interface ImpastoGroundUniforms {
  uTime: THREE.IUniform<number>;
  uImpastoIntensity: THREE.IUniform<number>;
  uTimeOfDay: THREE.IUniform<number>;
  uPathMask: THREE.IUniform<THREE.DataTexture>;
  uTerrainExtent: THREE.IUniform<number>;
}

/**
 * Full-Valley Van Gogh Provençal Patchwork Tapestry Ground Shader:
 * - Central valley: deep emerald-olive, cadmium-gold & raw-umber swirling oil brushstrokes under sunflowers
 * - Western slopes: rich Provençal lavender rows (ultramarine-violet & sage-green furrowed dabs)
 * - Eastern fields: golden harvested wheat waves (warm ochre, amber & sienna strokes)
 * - Winding Arles Canal bed: deep wet mossy-slate banks
 * - Outer 360° Alpilles hills (r = 85..250m): layered patchwork agricultural terraces,
 *   deep cypress-emerald groves, ochre ridges & cobalt-teal distant mountains (ZERO barren void!)
 */
export function createImpastoGroundMaterial(
  terrainBrushAlbedo: THREE.Texture,
  terrainBrushNormal: THREE.Texture,
  terrainBrushRoughness: THREE.Texture,
  pathMask: THREE.DataTexture,
): { material: THREE.MeshStandardMaterial; uniforms: ImpastoGroundUniforms } {
  const uniforms: ImpastoGroundUniforms = {
    uTime: { value: 0 },
    uImpastoIntensity: { value: 1.0 },
    uTimeOfDay: { value: 0.38 },
    uPathMask: { value: pathMask },
    uTerrainExtent: { value: WORLD_TERRAIN_RADIUS },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: terrainBrushAlbedo,
    normalMap: terrainBrushNormal,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: terrainBrushRoughness,
    roughness: 0.9,
    metalness: 0.0,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uImpastoIntensity = uniforms.uImpastoIntensity;
    shader.uniforms.uTimeOfDay = uniforms.uTimeOfDay;
    shader.uniforms.uPathMask = uniforms.uPathMask;
    shader.uniforms.uTerrainExtent = uniforms.uTerrainExtent;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
        #include <common>
        varying vec3 vGroundWorldPos;
        varying vec3 vGroundWorldNormal;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 gWorldPos = modelMatrix * vec4(transformed, 1.0);
        vGroundWorldPos = gWorldPos.xyz;
        vGroundWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uTime;
        uniform float uImpastoIntensity;
        uniform float uTimeOfDay;
        uniform sampler2D uPathMask;
        uniform float uTerrainExtent;

        varying vec3 vGroundWorldPos;
        varying vec3 vGroundWorldNormal;

        float gHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.12);
          return fract(p.x * p.y);
        }

        float gNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x),
            mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float gBrushField(vec2 p) {
          vec2 warp = vec2(
            gNoise(p * 0.075 + vec2(1.3, 4.7)),
            gNoise(p * 0.075 + vec2(8.1, 2.9))
          );
          vec2 q = p * 0.28 + (warp - 0.5) * 4.8;
          float n1 = gNoise(q);
          float n2 = gNoise(q * 2.4 + vec2(n1 * 2.2, -n1 * 1.8));
          return n1 * 0.62 + n2 * 0.38;
        }
        `,
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 wp = vGroundWorldPos.xz;
        float radialDist = length(wp);

        vec2 maskUV = (wp / (uTerrainExtent * 2.0)) + 0.5;
        vec4 maskSample = texture2D(uPathMask, clamp(maskUV, 0.002, 0.998));
        float pathWeight = maskSample.r;
        float shoulderWeight = maskSample.g;
        float courtyardWeight = maskSample.b;
        float canalWeight = maskSample.a;

        float flow = gBrushField(wp);
        float fineDab = gNoise(wp * 1.35 + vec2(flow * 3.1, -flow * 2.4));
        float slope = 1.0 - clamp(vGroundWorldNormal.y, 0.0, 1.0);

        // 1. Rich Van Gogh Central Sunflower Meadow (lush emerald-olive & radiant cadmium-gold underpainting for aerial fullness!)
        vec3 oliveBase = vec3(0.16, 0.32, 0.10);
        vec3 emeraldBed = vec3(0.10, 0.24, 0.11);
        vec3 wheatOchre = vec3(0.72, 0.52, 0.09);
        vec3 rawUmber = vec3(0.24, 0.14, 0.05);
        vec3 sunGoldDab = vec3(0.94, 0.72, 0.12);

        vec3 meadow = mix(emeraldBed, oliveBase, smoothstep(0.18, 0.58, flow));
        meadow = mix(meadow, wheatOchre, smoothstep(0.32, 0.74, flow));
        meadow = mix(meadow, rawUmber, smoothstep(0.62, 0.90, fineDab) * 0.36);
        meadow = mix(meadow, sunGoldDab, smoothstep(0.52, 0.86, flow * 0.58 + fineDab * 0.42) * 0.62);

        // 2. Western Provençal Lavender Field Rows (visible & stunning from aerial & eye-level!)
        float lavZoneX = 1.0 - smoothstep(-28.0, -18.0, wp.x);
        float lavZoneZ = smoothstep(-22.0, -10.0, wp.y) * (1.0 - smoothstep(42.0, 56.0, wp.y));
        float lavMask = lavZoneX * lavZoneZ * (1.0 - canalWeight);
        if (lavMask > 0.01) {
          float furrow = gNoise(vec2(wp.x * 0.14 + flow * 0.8, wp.y * 0.75));
          float rowBand = smoothstep(0.32, 0.68, furrow);
          vec3 lavDeep = vec3(0.24, 0.18, 0.48);
          vec3 lavBright = vec3(0.42, 0.32, 0.68);
          vec3 lavSoil = vec3(0.26, 0.24, 0.16);
          vec3 lavCol = mix(lavSoil, mix(lavDeep, lavBright, fineDab), rowBand);
          meadow = mix(meadow, lavCol, lavMask * 0.78);
        }

        // 3. Eastern Golden Wheat Waves & Harvested Furrows
        float wheatZoneX = smoothstep(32.0, 46.0, wp.x);
        float wheatMask = wheatZoneX * (1.0 - smoothstep(70.0, 125.0, radialDist));
        if (wheatMask > 0.01) {
          float wRow = gNoise(vec2(wp.x * 0.52, wp.y * 0.16 + flow * 0.9));
          vec3 wheatGold = vec3(0.84, 0.60, 0.14);
          vec3 wheatAmber = vec3(0.64, 0.38, 0.09);
          vec3 wheatCol = mix(wheatAmber, wheatGold, smoothstep(0.28, 0.74, wRow));
          meadow = mix(meadow, wheatCol, wheatMask * 0.74);
        }

        // Lush dark-emerald shoulder framing footpaths
        meadow = mix(meadow, vec3(0.14, 0.28, 0.10), shoulderWeight * 0.50);

        // Warm Provençal ochre dirt footpath & cobblestone courtyard
        vec3 dirtPath = vec3(0.64, 0.46, 0.22);
        vec3 dirtPathDark = vec3(0.38, 0.25, 0.11);
        vec3 pathCol = mix(dirtPathDark, dirtPath, smoothstep(0.24, 0.76, fineDab));
        vec3 courtCol = mix(vec3(0.48, 0.39, 0.24), vec3(0.66, 0.53, 0.33), fineDab);
        vec3 surfaceCol = mix(meadow, pathCol, pathWeight);
        surfaceCol = mix(surfaceCol, courtCol, courtyardWeight * 0.65);

        // Canal bed & mossy banks
        vec3 canalBed = mix(vec3(0.08, 0.22, 0.28), vec3(0.16, 0.34, 0.32), fineDab);
        surfaceCol = mix(surfaceCol, canalBed, canalWeight * 0.88);

        // 4. Outer Valley Provençal Patchwork Fields & Alpilles Mountains (r = 78..250m — ZERO barren void!)
        float outerBlend = smoothstep(78.0, 122.0, radialDist);
        if (outerBlend > 0.001) {
          // Organic Voronoi-like agricultural plot grid in world space
          vec2 plotUV = wp * 0.022 + vec2(flow * 0.35, -flow * 0.28);
          vec2 plotCell = floor(plotUV);
          float plotId = gHash(plotCell);
          float plotFurrow = gNoise(wp * 0.22 + vec2(plotId * 12.0, flow * 1.4));

          vec3 plotSunflower = mix(vec3(0.76, 0.56, 0.10), vec3(0.92, 0.74, 0.16), plotFurrow);
          vec3 plotOlive = mix(vec3(0.14, 0.28, 0.14), vec3(0.28, 0.42, 0.18), plotFurrow);
          vec3 plotLavender = mix(vec3(0.26, 0.22, 0.48), vec3(0.40, 0.34, 0.62), plotFurrow);
          vec3 plotOchre = mix(vec3(0.62, 0.38, 0.12), vec3(0.78, 0.54, 0.18), plotFurrow);

          vec3 patchwork = plotSunflower;
          if (plotId < 0.28) {
            patchwork = plotOlive;
          } else if (plotId < 0.48) {
            patchwork = plotLavender;
          } else if (plotId < 0.72) {
            patchwork = plotOchre;
          }

          // Blend patchwork into dramatic Van Gogh cobalt-teal & deep-emerald Alpilles mountain ridges at higher elevation
          float rockHeight = smoothstep(6.0, 26.0, vGroundWorldPos.y);
          float mtnSwirl = gBrushField(wp * 0.30 + vec2(vGroundWorldPos.y * 0.22, -vGroundWorldPos.y * 0.16));
          vec3 foothillPine = vec3(0.10, 0.22, 0.15);
          vec3 alpillesTeal = vec3(0.16, 0.34, 0.42);
          vec3 alpillesCobalt = vec3(0.18, 0.30, 0.48);

          vec3 outerCol = mix(patchwork, foothillPine, smoothstep(0.15, 0.55, slope * 1.4));
          outerCol = mix(outerCol, alpillesTeal, smoothstep(0.25, 0.72, rockHeight * 0.75 + mtnSwirl * 0.35));
          outerCol = mix(outerCol, alpillesCobalt, smoothstep(0.55, 0.95, rockHeight));

          float nightTint = smoothstep(0.65, 0.96, uTimeOfDay);
          outerCol = mix(outerCol, vec3(0.06, 0.12, 0.26), nightTint * 0.72);
          surfaceCol = mix(surfaceCol, outerCol, outerBlend);
        }

        float brushLift = (fineDab - 0.5) * 0.34 * uImpastoIntensity;
        diffuseColor.rgb *= surfaceCol * (1.0 + brushLift);
        `,
      );
  };

  return { material, uniforms };
}
