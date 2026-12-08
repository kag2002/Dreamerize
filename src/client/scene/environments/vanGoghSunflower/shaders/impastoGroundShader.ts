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
 * Impasto Painterly Ground Material styled with deep Van Gogh olive-ochre-umber soil,
 * swirling brushstroke flow fields, dry dirt footpaths, and dark slate-olive & verdigris
 * distant horizon ridges.
 */
export function createImpastoGroundMaterial(
  brushAlbedo: THREE.Texture,
  brushNormal: THREE.Texture,
  brushRoughness: THREE.Texture,
  pathMask: THREE.DataTexture,
): { material: THREE.MeshStandardMaterial; uniforms: ImpastoGroundUniforms } {
  const uniforms: ImpastoGroundUniforms = {
    uTime: { value: 0 },
    uImpastoIntensity: { value: 1.0 },
    uTimeOfDay: { value: 0.38 },
    uPathMask: { value: pathMask },
    uTerrainExtent: { value: WORLD_TERRAIN_RADIUS },
  };

  brushAlbedo.repeat.set(34, 34);
  brushNormal.repeat.set(34, 34);
  brushRoughness.repeat.set(34, 34);

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brushAlbedo,
    normalMap: brushNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: brushRoughness,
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
            gNoise(p * 0.08 + vec2(1.3, 4.7)),
            gNoise(p * 0.08 + vec2(8.1, 2.9))
          );
          vec2 q = p * 0.32 + (warp - 0.5) * 4.5;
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

        float flow = gBrushField(wp);
        float fineDab = gNoise(wp * 1.45 + vec2(flow * 3.1, -flow * 2.4));
        float slope = 1.0 - clamp(vGroundWorldNormal.y, 0.0, 1.0);

        // Deep expressive Van Gogh olive, mustard-ochre & dark raw-umber soil bed under the golden sunflowers
        vec3 oliveBase = vec3(0.20, 0.30, 0.11);
        vec3 wheatOchre = vec3(0.56, 0.40, 0.09);
        vec3 rawUmber = vec3(0.24, 0.14, 0.06);
        vec3 sunGoldDab = vec3(0.76, 0.55, 0.11);
        vec3 dirtPath = vec3(0.58, 0.42, 0.20);
        vec3 dirtPathDark = vec3(0.36, 0.24, 0.11);

        vec3 meadow = mix(oliveBase, wheatOchre, smoothstep(0.28, 0.72, flow));
        meadow = mix(meadow, rawUmber, smoothstep(0.56, 0.88, fineDab) * 0.48);
        meadow = mix(meadow, sunGoldDab, smoothstep(0.62, 0.92, flow * 0.65 + fineDab * 0.35) * 0.38);
        meadow = mix(meadow, vec3(0.16, 0.28, 0.11), shoulderWeight * 0.45);

        vec3 pathCol = mix(dirtPathDark, dirtPath, smoothstep(0.25, 0.78, fineDab));
        vec3 courtCol = mix(vec3(0.46, 0.38, 0.24), vec3(0.60, 0.49, 0.31), fineDab);
        vec3 surfaceCol = mix(meadow, pathCol, pathWeight);
        surfaceCol = mix(surfaceCol, courtCol, courtyardWeight * 0.62);

        // Distant 360-degree Provençal / Auvers ridge skirt: dark slate-teal, olive & warm ochre brushwork
        float mtnBlend = smoothstep(74.0, 126.0, radialDist);
        if (mtnBlend > 0.001) {
          float rockHeight = smoothstep(4.0, 22.0, vGroundWorldPos.y);
          float mtnSwirl = gBrushField(wp * 0.35 + vec2(vGroundWorldPos.y * 0.25, -vGroundWorldPos.y * 0.18));
          vec3 foothillDark = vec3(0.11, 0.18, 0.12);
          vec3 ochreRidge = vec3(0.46, 0.36, 0.16);
          vec3 slateTeal = vec3(0.20, 0.32, 0.34);

          vec3 mtnCol = mix(foothillDark, ochreRidge, smoothstep(0.18, 0.62, slope * 1.3 + mtnSwirl * 0.4));
          mtnCol = mix(mtnCol, slateTeal, smoothstep(0.22, 0.78, rockHeight * 0.7 + mtnBlend * 0.45));
          float nightTint = smoothstep(0.65, 0.96, uTimeOfDay);
          mtnCol = mix(mtnCol, vec3(0.06, 0.12, 0.26), nightTint * 0.72);
          surfaceCol = mix(surfaceCol, mtnCol, mtnBlend);
        }

        float brushLift = (fineDab - 0.5) * 0.26 * uImpastoIntensity;
        diffuseColor.rgb *= surfaceCol * (1.0 + brushLift);
        `,
      );
  };

  return { material, uniforms };
}

