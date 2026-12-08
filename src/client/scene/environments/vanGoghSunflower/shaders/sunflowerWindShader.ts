import * as THREE from 'three';

export interface WindShaderUniforms {
  uTime: THREE.IUniform<number>;
  uWindStrength: THREE.IUniform<number>;
  uImpastoIntensity: THREE.IUniform<number>;
  uSunDirection: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
}

export interface WindPatchOptions {
  heightScale: number;
  swayAmplitude: number;
  backlitPetals?: boolean;
  heliotropism?: number;
  isCanopy?: boolean;
}

/**
 * Shared wind-sway + heliotropism + painterly impasto rim/contour shader patch.
 * All smoothstep(a, b, x) strictly enforce a < b (WebGL2 / Apple Metal safe).
 */
export function attachImpastoWindShader(
  material: THREE.MeshStandardMaterial,
  sharedUniforms: WindShaderUniforms,
  options: WindPatchOptions,
): void {
  const {
    heightScale,
    swayAmplitude,
    backlitPetals = false,
    heliotropism = 0,
    isCanopy = false,
  } = options;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uWindStrength = sharedUniforms.uWindStrength;
    shader.uniforms.uImpastoIntensity = sharedUniforms.uImpastoIntensity;
    shader.uniforms.uSunDirection = sharedUniforms.uSunDirection;
    shader.uniforms.uSunColor = sharedUniforms.uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform vec3 uSunDirection;
        varying float vWindFactor;
        varying vec3 vBotWorldNormal;
        varying vec3 vBotWorldPos;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 instOrigin = vec3(0.0);
        #ifdef USE_INSTANCING
          instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          instOrigin = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
        #endif

        float hNorm = clamp(position.y / ${heightScale.toFixed(3)}, 0.0, 1.25);
        float bend = ${isCanopy ? '0.45 + 0.55 * hNorm' : 'hNorm * hNorm'};

        float wavePhase1 = instOrigin.x * 0.14 + instOrigin.z * 0.11 - uTime * 1.45;
        float wavePhase2 = instOrigin.x * 0.31 - instOrigin.z * 0.24 - uTime * 2.35;
        float gust = sin(wavePhase1) * 0.65 + sin(wavePhase2) * 0.35;
        float flutter = sin(uTime * 3.8 + instOrigin.x * 1.3 + instOrigin.z * 1.7 + position.x * 2.5) * 0.14;

        float amp = ${swayAmplitude.toFixed(4)} * uWindStrength * bend;
        transformed.x += (gust * 0.85 + flutter) * amp;
        transformed.z += (gust * 0.55 - flutter * 0.7) * amp;
        transformed.y -= abs(gust) * amp * 0.14;

        ${
          heliotropism > 0
            ? `
            float sunLean = ${heliotropism.toFixed(4)} * smoothstep(0.45, 1.05, hNorm);
            transformed.x += uSunDirection.x * sunLean;
            transformed.z += uSunDirection.z * sunLean;
            `
            : ''
        }

        vWindFactor = gust * 0.5 + 0.5;
        vec4 botWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          botWp = instanceMatrix * botWp;
        #endif
        botWp = modelMatrix * botWp;
        vBotWorldPos = botWp.xyz;

        vec3 botWn = objectNormal;
        #ifdef USE_INSTANCING
          botWn = mat3(instanceMatrix) * botWn;
        #endif
        vBotWorldNormal = normalize(mat3(modelMatrix) * botWn);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uImpastoIntensity;
        uniform vec3 uSunDirection;
        uniform vec3 uSunColor;
        varying float vWindFactor;
        varying vec3 vBotWorldNormal;
        varying vec3 vBotWorldPos;
        `,
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float shimmer = (vWindFactor - 0.5) * 0.12 * uImpastoIntensity;
        diffuseColor.rgb *= (1.0 + shimmer);
        `,
      );

    if (backlitPetals) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        // Warm radiant Van Gogh cadmium-yellow petal translucency & sunlit glow
        vec3 viewDirW = normalize(cameraPosition - vBotWorldPos);
        float backLight = pow(clamp(dot(viewDirW, -uSunDirection), 0.0, 1.0), 2.2);
        float sunUpMask = smoothstep(-0.08, 0.14, uSunDirection.y);
        float rim = pow(1.0 - abs(dot(normalize(vBotWorldNormal), viewDirW)), 2.2);
        // Only brighten yellow petals (high luminance), keeping dark espresso seed discs richly velvety dark!
        float petalMask = smoothstep(0.14, 0.35, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
        vec3 sssTint = diffuseColor.rgb * uSunColor * (0.32 * backLight + 0.22 * rim) * sunUpMask * petalMask * (0.65 + 0.35 * uImpastoIntensity);
        reflectedLight.directDiffuse += sssTint;
        `,
      );
    }
  };
}

/**
 * Attach expressive Van Gogh post-impressionist dark-umber contour edge darkening (Fresnel brushwork)
 * to architectural surfaces (Spire Church, Yellow Farmhouse, Windmill).
 */
export function attachPainterlyContourShader(
  material: THREE.MeshStandardMaterial,
  impastoUniform: THREE.IUniform<number>,
  contourStrength = 0.42,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uImpastoIntensity = impastoUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
        #include <common>
        varying vec3 vArchWorldPos;
        varying vec3 vArchWorldNormal;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 aWp = modelMatrix * vec4(transformed, 1.0);
        vArchWorldPos = aWp.xyz;
        vArchWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
        #include <common>
        uniform float uImpastoIntensity;
        varying vec3 vArchWorldPos;
        varying vec3 vArchWorldNormal;
        `,
      )
      .replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        // Expressive dark sepia-umber painterly contour along grazing architectural silhouettes
        vec3 vDir = normalize(cameraPosition - vArchWorldPos);
        float ndv = abs(dot(normalize(vArchWorldNormal), vDir));
        float edgeMask = 1.0 - smoothstep(0.14, 0.46, ndv);
        float verticalBrush = 0.5 + 0.5 * sin(vArchWorldPos.x * 5.5 + vArchWorldPos.z * 5.5);
        float strokeAmt = edgeMask * ${contourStrength.toFixed(3)} * (0.65 + 0.35 * verticalBrush) * clamp(uImpastoIntensity, 0.0, 1.5);
        vec3 umberInk = vec3(0.08, 0.05, 0.025);
        reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, umberInk, clamp(strokeAmt, 0.0, 0.72));
        reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, umberInk, clamp(strokeAmt * 0.85, 0.0, 0.65));
        `,
      );
  };
}

