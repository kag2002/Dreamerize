import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import type { KaleidoscopeSymmetryFolds, KaleidoscopeViewMode } from './PrismaticMaterials';

/**
 * Custom GLSL Kaleidoscope & Chromatic Aberration Post-Processing Shader.
 * Supports smooth transitions across 3 visual modes:
 *  - Mode 1 (Infinity Room): Full 3D view with subtle radial edge chromatic aberration.
 *  - Mode 2 (Prism Frame): Sharp unwarped center window framed by mirrored N-fold kaleidoscope borders.
 *  - Mode 3 (Full Kaleidoscope Vortex): Full-screen polar mirror folding (N = 6 / 8 / 12).
 * Strict 7-bit ASCII GLSL, guarded pow(), and valid smoothstep(low < high).
 */
export const KaleidoscopeOpticsShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uAspect: { value: 16 / 9 },
    uTime: { value: 0.0 },
    uSymmetryFolds: { value: 6.0 },
    uKaleidoscopeMix: { value: 0.0 },
    uFrameMode: { value: 0.0 },
    uChromaticStrength: { value: 0.0024 },
    uPulseIntensity: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uAspect;
    uniform float uTime;
    uniform float uSymmetryFolds;
    uniform float uKaleidoscopeMix;
    uniform float uFrameMode;
    uniform float uChromaticStrength;
    uniform float uPulseIntensity;

    varying vec2 vUv;

    vec3 sanitizeRgb(vec3 c) {
      return vec3(
        (c.r >= 0.0 && c.r <= 12.0) ? c.r : 0.0,
        (c.g >= 0.0 && c.g <= 12.0) ? c.g : 0.0,
        (c.b >= 0.0 && c.b <= 12.0) ? c.b : 0.0
      );
    }

    vec2 foldKaleidoscopeUv(vec2 uv, float folds, float rotOffset) {
      vec2 centered = uv - 0.5;
      centered.x *= uAspect;

      float r = length(centered);
      float angle = atan(centered.y, centered.x) + rotOffset;

      float tau = 6.2831853;
      float sector = tau / max(folds, 3.0);
      angle = mod(angle, sector);
      angle = abs(angle - sector * 0.5);

      vec2 folded = vec2(cos(angle), sin(angle)) * r;
      folded.x /= max(uAspect, 0.1);
      return clamp(folded + 0.5, vec2(0.002), vec2(0.998));
    }

    void main() {
      vec2 centered = vUv - 0.5;
      vec2 aspectCentered = vec2(centered.x * uAspect, centered.y);
      float radial = length(aspectCentered);

      // Compute effective kaleidoscope blend factor
      // Frame mode preserves crisp central 3D lens and folds the outer prismatic border
      float frameMask = smoothstep(0.32, 0.72, radial);
      float effectiveFoldMix = uKaleidoscopeMix * mix(1.0, frameMask, uFrameMode);

      vec2 foldedUv = foldKaleidoscopeUv(vUv, uSymmetryFolds, uTime * 0.055);
      vec2 sampleUv = mix(vUv, foldedUv, effectiveFoldMix);

      // Subtle radial edge Chromatic Aberration (amplified smoothly during Pulse Surge)
      vec2 caDir = radial > 0.0001 ? (centered / max(radial, 0.001)) : vec2(0.0);
      float caAmount = (uChromaticStrength + uPulseIntensity * 0.0095 + effectiveFoldMix * 0.0032)
        * smoothstep(0.14, 0.95, radial);

      vec2 uvR = clamp(sampleUv + caDir * caAmount, vec2(0.001), vec2(0.999));
      vec2 uvG = clamp(sampleUv, vec2(0.001), vec2(0.999));
      vec2 uvB = clamp(sampleUv - caDir * caAmount, vec2(0.001), vec2(0.999));

      float rCh = sanitizeRgb(texture2D(tDiffuse, uvR).rgb).r;
      float gCh = sanitizeRgb(texture2D(tDiffuse, uvG).rgb).g;
      float bCh = sanitizeRgb(texture2D(tDiffuse, uvB).rgb).b;
      vec3 col = vec3(rCh, gCh, bCh);

      // Subtle luminous prism bevel ring where the central lens meets the Prismatic Frame
      if (uFrameMode > 0.05 && uKaleidoscopeMix > 0.05) {
        float seam = exp(-abs(radial - 0.48) * 32.0) * uFrameMode * uKaleidoscopeMix;
        vec3 seamCol = mix(vec3(0.16, 0.82, 0.79), vec3(0.95, 0.82, 0.55), 0.5 + 0.5 * sin(atan(aspectCentered.y, aspectCentered.x) * uSymmetryFolds));
        col += seamCol * seam * 0.28;
      }

      // Delicate dark optical vignette to anchor the infinity chamber contrast
      float vig = 1.0 - smoothstep(0.55, 1.32, radial) * 0.24;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export interface KaleidoscopePostOptions {
  bloomStrength?: number;
  bloomRadius?: number;
  bloomThreshold?: number;
  symmetryFolds?: KaleidoscopeSymmetryFolds;
}

/**
 * Post-Processing Pipeline for Kaleidoscope & Infinity Mirror Chamber:
 *  1. RenderPass
 *  2. UnrealBloomPass (high threshold, lush radius, restrained strength)
 *  3. KaleidoscopeOpticsShader (3 modes + Chromatic Aberration + Pulse Surge)
 *  4. OutputPass (ACESFilmicToneMapping + sRGB)
 */
export class KaleidoscopePostPipeline  {
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly opticsPass: ShaderPass;
  private readonly outputPass: OutputPass;
  private readonly sizeVec = new THREE.Vector2();

  private targetViewMode: KaleidoscopeViewMode = 'infinity';
  private baseBloomStrength: number;
  private lowPowerMode = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    options: KaleidoscopePostOptions = {},
  ) {
    renderer.getSize(this.sizeVec);
    const width = Math.max(1, Math.floor(this.sizeVec.x));
    const height = Math.max(1, Math.floor(this.sizeVec.y));

    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.baseBloomStrength = Math.max(0, Math.min(1.4, options.bloomStrength ?? 0.44));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      this.baseBloomStrength,
      options.bloomRadius ?? 0.56,
      options.bloomThreshold ?? 0.8,
    );
    this.bloomPass.enabled = this.baseBloomStrength > 0.005;
    this.composer.addPass(this.bloomPass);

    this.opticsPass = new ShaderPass(KaleidoscopeOpticsShader);
    this.opticsPass.uniforms.uAspect.value = width / Math.max(1, height);
    this.opticsPass.uniforms.uSymmetryFolds.value = options.symmetryFolds ?? 6;
    this.composer.addPass(this.opticsPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  updateCamera(camera: THREE.Camera): void {
    this.renderPass.camera = camera;
  }

  setViewMode(mode: KaleidoscopeViewMode): void {
    this.targetViewMode = mode;
  }

  setSymmetryFolds(folds: KaleidoscopeSymmetryFolds): void {
    this.opticsPass.uniforms.uSymmetryFolds.value = folds;
  }

  setBloomStrength(strength: number): void {
    this.baseBloomStrength = Math.max(0, Math.min(1.4, strength));
    this.bloomPass.strength = this.baseBloomStrength;
    this.bloomPass.enabled = !this.lowPowerMode && this.baseBloomStrength > 0.005;
  }

  setLowPowerMode(lowPower: boolean): void {
    this.lowPowerMode = lowPower;
    this.bloomPass.enabled = !lowPower && this.baseBloomStrength > 0.005;
  }

  updateUniforms(dt: number, elapsed: number, pulseIntensity: number): void {
    const u = this.opticsPass.uniforms;
    u.uTime.value = elapsed;
    u.uPulseIntensity.value = pulseIntensity;

    // Smoothly transition kaleidoscope mix & frame mode over ~0.45s
    const targetMix = this.targetViewMode === 'infinity' ? 0.0 : 1.0;
    const targetFrame = this.targetViewMode === 'prism-frame' ? 1.0 : 0.0;
    u.uKaleidoscopeMix.value = THREE.MathUtils.damp(u.uKaleidoscopeMix.value, targetMix, 6.5, dt);
    u.uFrameMode.value = THREE.MathUtils.damp(u.uFrameMode.value, targetFrame, 6.5, dt);

    // Subtle bloom surge during the 1.5s Pulse Surge (disabled in low power tier)
    const dynamicBloom = Math.min(1.5, this.baseBloomStrength + pulseIntensity * 0.24);
    this.bloomPass.strength = dynamicBloom;
    this.bloomPass.enabled = !this.lowPowerMode && dynamicBloom > 0.005;
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    this.opticsPass.uniforms.uAspect.value = w / Math.max(1, h);
  }

  render(dt?: number): void {
    this.composer.render(dt);
  }

  dispose(): void {
    this.renderPass.dispose();
    this.bloomPass.dispose();
    this.opticsPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
