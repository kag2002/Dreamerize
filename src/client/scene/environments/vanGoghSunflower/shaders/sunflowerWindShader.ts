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
        float shimmer = (vWindFactor - 0.5) * 0.14 * uImpastoIntensity;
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
        vec3 sssTint = diffuseColor.rgb * uSunColor * (0.36 * backLight + 0.24 * rim) * sunUpMask * petalMask * (0.68 + 0.35 * uImpastoIntensity);
        reflectedLight.directDiffuse += sssTint;
        `,
      );
    }
  };
}

/**
 * Full World-Space Van Gogh Oil-Painting Impasto Architectural Shader:
 * - Directional 3D hash-noise palette-knife brushstrokes visible on EVERY face (even dead-on!)
 * - Authentic Van Gogh broken-color pigment modulation (warm sunlit cadmium-ochre ridges vs
 *   cool Prussian-blue/ultramarine shadow dabs)
 * - Bold dark sepia-umber painterly contour strokes along grazing silhouettes & structural ridges
 * - Zero sin(worldPos) banding (pure 3D hash value-noise fBm)
 */
export function attachPainterlyContourShader(
  material: THREE.MeshStandardMaterial,
  impastoUniform: THREE.IUniform<number>,
  contourStrength = 0.48,
  strokeScale = 1.0,
  palette: 'daylight' | 'nocturnal' = 'daylight',
): void {
  const isNocturnal = palette === 'nocturnal';
  const warmCrestHex = isNocturnal ? 'vec3(0.96, 0.80, 0.36)' : 'vec3(0.98, 0.80, 0.34)';
  const coolGrooveHex = isNocturnal ? 'vec3(0.06, 0.14, 0.34)' : 'vec3(0.14, 0.22, 0.34)';
  const inkContourHex = isNocturnal ? 'vec3(0.022, 0.042, 0.105)' : 'vec3(0.07, 0.042, 0.02)';
  const shadowTintHex = isNocturnal ? 'vec3(0.58, 0.72, 1.18)' : 'vec3(0.76, 0.84, 1.08)';
  const ridgeBlend = isNocturnal ? '0.50' : '0.46';
  const grooveBlend = isNocturnal ? '0.48' : '0.42';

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

        float archHash31(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float archNoise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          vec3 u = f * f * (3.0 - 2.0 * f);
          float n000 = archHash31(i + vec3(0.0, 0.0, 0.0));
          float n100 = archHash31(i + vec3(1.0, 0.0, 0.0));
          float n010 = archHash31(i + vec3(0.0, 1.0, 0.0));
          float n110 = archHash31(i + vec3(1.0, 1.0, 0.0));
          float n001 = archHash31(i + vec3(0.0, 0.0, 1.0));
          float n101 = archHash31(i + vec3(1.0, 0.0, 1.0));
          float n011 = archHash31(i + vec3(0.0, 1.0, 1.0));
          float n111 = archHash31(i + vec3(1.0, 1.0, 1.0));
          float nx00 = mix(n000, n100, u.x);
          float nx10 = mix(n010, n110, u.x);
          float nx01 = mix(n001, n101, u.x);
          float nx11 = mix(n011, n111, u.x);
          return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
        }
        `,
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        // Directional Van Gogh impasto palette-knife strokes in world space (vertical on walls, sloped on roofs)
        vec3 nAbs = abs(normalize(vArchWorldNormal));
        float isRoof = smoothstep(0.45, 0.78, nAbs.y);
        vec3 strokeCoord = vArchWorldPos * ${(1.35 * strokeScale).toFixed(3)};
        // Stretch along vertical wall axis or roof-slope axis for authentic elongated oil dabs
        vec3 wallStrokeP = vec3(strokeCoord.x * 2.4, strokeCoord.y * 0.72, strokeCoord.z * 2.4);
        vec3 roofStrokeP = vec3(strokeCoord.x * 1.15, strokeCoord.y * 2.2, strokeCoord.z * 2.1);
        vec3 sP = mix(wallStrokeP, roofStrokeP, isRoof);

        float warpN = archNoise3(sP * 0.65 + vec3(3.1, 1.7, 5.4));
        float dabCoarse = archNoise3(sP + vec3(warpN * 1.6, -warpN * 0.9, warpN * 1.3));
        float dabFine = archNoise3(sP * 2.8 + vec3(dabCoarse * 2.2, 4.1, -dabCoarse * 1.8));
        float ridgeMask = smoothstep(0.56, 0.88, dabCoarse * 0.6 + dabFine * 0.4);
        float grooveMask = 1.0 - smoothstep(0.14, 0.44, dabCoarse * 0.55 + dabFine * 0.45);

        float imp = clamp(uImpastoIntensity, 0.0, 1.5);
        // Broken-color Van Gogh oil pigment dabs: warm golden-ochre impasto crests & cobalt/umber brush troughs
        vec3 warmDab = mix(diffuseColor.rgb * 1.24, ${warmCrestHex}, 0.24);
        vec3 coolGroove = mix(diffuseColor.rgb * 0.62, ${coolGrooveHex}, 0.34);
        diffuseColor.rgb = mix(diffuseColor.rgb, warmDab, ridgeMask * ${ridgeBlend} * imp);
        diffuseColor.rgb = mix(diffuseColor.rgb, coolGroove, grooveMask * ${grooveBlend} * imp);

        // Subtle painterly quantization step for thick hand-applied oil paint feel
        vec3 paintPoster = floor(diffuseColor.rgb * 8.5 + 0.5) / 8.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, paintPoster, 0.16 * imp);
        `,
      )
      .replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        // Expressive Van Gogh warm-key vs cool-Prussian-blue shadow shift + dark painterly contour
        vec3 vDir = normalize(cameraPosition - vArchWorldPos);
        vec3 wN = normalize(vArchWorldNormal);
        float ndv = abs(dot(wN, vDir));
        float edgeMask = 1.0 - smoothstep(0.12, 0.48, ndv);
        float brushBreak = archNoise3(vArchWorldPos * 2.6 + vec3(7.3, 2.1, 4.9));
        float strokeAmt = edgeMask * ${contourStrength.toFixed(3)} * (0.62 + 0.48 * brushBreak) * clamp(uImpastoIntensity, 0.0, 1.5);
        vec3 umberInk = ${inkContourHex};

        // Cool cobalt-ultramarine tint in deep indirect shadow areas (classic Van Gogh broken-color shadows)
        float directLuma = dot(reflectedLight.directDiffuse, vec3(0.3, 0.6, 0.1));
        float shadowZone = 1.0 - smoothstep(0.08, 0.42, directLuma);
        reflectedLight.indirectDiffuse = mix(
          reflectedLight.indirectDiffuse,
          reflectedLight.indirectDiffuse * ${shadowTintHex},
          shadowZone * 0.44 * clamp(uImpastoIntensity, 0.0, 1.5)
        );

        reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, umberInk, clamp(strokeAmt, 0.0, 0.80));
        reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, umberInk, clamp(strokeAmt * 0.92, 0.0, 0.74));
        `,
      );
  };
}
