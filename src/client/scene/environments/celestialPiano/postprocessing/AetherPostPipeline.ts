import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';


export interface AetherPostPipelineOptions {
  bloomStrength?: number;
  bloomRadius?: number;
  bloomThreshold?: number;
  vignetteStrength?: number;
  chromaticAberration?: number;
  vibrance?: number;
}

/**
 * Lightweight Cinematic Finish ShaderPass:
 * - Soft radial vignette framing the dark-jade abyss
 * - Subtle edge-only chromatic aberration for optical lens feel
 * - Selective highlight vibrance lift so jade, ice-cyan, violet & gold pop without flat whiteout
 * Strictly 7-bit ASCII & ascending smoothstep(low, high, x).
 */
/**
 * Pre-bloom NaN/Infinity sanitizer pass:
 * Prevents any single NaN or Inf HDR pixel from expanding into flickering black
 * rectangles inside UnrealBloomPass's separable Gaussian blur.
 */
const NAN_SANITIZE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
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
    varying vec2 vUv;
    float safeChannel(float v) {
      return (v == v && v >= 0.0 && v < 60000.0) ? min(v, 10.0) : 0.0;
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(safeChannel(c.r), safeChannel(c.g), safeChannel(c.b), 1.0);
    }
  `,
};

const AETHER_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignette: { value: 0.34 },
    uChromatic: { value: 0.0018 },
    uVibrance: { value: 0.16 },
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
    uniform float uVignette;
    uniform float uChromatic;
    uniform float uVibrance;

    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      float edgeMask = smoothstep(0.28, 0.78, dist);

      // Subtle edge-only radial chromatic aberration
      vec2 caOffset = centered * uChromatic * edgeMask;
      float r = texture2D(tDiffuse, clamp(vUv + caOffset, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - caOffset, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // Selective vibrance boost weighted toward midtones & luminous spirit highlights
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float vibWeight = uVibrance * (1.0 - clamp(sat, 0.0, 1.0)) * smoothstep(0.04, 0.55, luma);
      col = mix(vec3(luma), col, 1.0 + vibWeight);

      // Soft cinematic vignette
      float vig = 1.0 - smoothstep(0.42, 0.96, dist) * uVignette;
      col *= vig;

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

/**
 * HDR Selective Bloom + Cinematic Grade Post-Processing Pipeline
 * for the Ethereal Spiritual Aether Realm.
 */
export class AetherPostPipeline {
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly sanitizePass: ShaderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly gradePass: ShaderPass;
  private readonly outputPass: OutputPass;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sizeVec = new THREE.Vector2();
  private lastW = 0;
  private lastH = 0;
  private lastDpr = 0;
  private bloomEnabled = true;
  private savedBloomStrength: number;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    options: AetherPostPipelineOptions = {},
  ) {
    this.renderer = renderer;
    renderer.getSize(this.sizeVec);
    const width = Math.max(1, Math.floor(this.sizeVec.x));
    const height = Math.max(1, Math.floor(this.sizeVec.y));
    this.lastW = width;
    this.lastH = height;
    this.lastDpr = renderer.getPixelRatio();

    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.sanitizePass = new ShaderPass(NAN_SANITIZE_SHADER);
    this.composer.addPass(this.sanitizePass);

    const strength = THREE.MathUtils.clamp(options.bloomStrength ?? 0.34, 0, 1.1);
    const radius = THREE.MathUtils.clamp(options.bloomRadius ?? 0.42, 0, 1.0);
    const threshold = Math.max(0.84, options.bloomThreshold ?? 0.90);
    this.savedBloomStrength = strength;

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      strength,
      radius,
      threshold,
    );
    this.bloomPass.enabled = strength > 0.01;
    this.composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(AETHER_GRADE_SHADER);
    this.gradePass.uniforms.uVignette.value = options.vignetteStrength ?? 0.34;
    this.gradePass.uniforms.uChromatic.value = options.chromaticAberration ?? 0.0018;
    this.gradePass.uniforms.uVibrance.value = options.vibrance ?? 0.16;
    this.composer.addPass(this.gradePass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  updateCamera(camera: THREE.Camera): void {
    this.renderPass.camera = camera;
  }

  setBloomStrength(strength: number): void {
    const clamped = THREE.MathUtils.clamp(strength, 0, 1.1);
    this.savedBloomStrength = clamped;
    this.bloomPass.strength = this.bloomEnabled ? clamped : 0;
    this.bloomPass.enabled = this.bloomEnabled && clamped > 0.01;
  }

  setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled;
    this.bloomPass.strength = enabled ? this.savedBloomStrength : 0;
    this.bloomPass.enabled = enabled && this.savedBloomStrength > 0.01;
  }

  isBloomEnabled(): boolean {
    return this.bloomEnabled;
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  }

  render(dt?: number): void {
    this.renderer.getSize(this.sizeVec);
    const w = Math.max(1, Math.floor(this.sizeVec.x));
    const h = Math.max(1, Math.floor(this.sizeVec.y));
    const dpr = this.renderer.getPixelRatio();
    if (w !== this.lastW || h !== this.lastH || Math.abs(dpr - this.lastDpr) > 0.001) {
      this.lastW = w;
      this.lastH = h;
      this.lastDpr = dpr;
      this.composer.setPixelRatio(dpr);
      this.setSize(w, h);
    }
    this.composer.render(dt);
  }

  dispose(): void {
    this.sanitizePass.dispose();
    this.bloomPass.dispose();
    this.gradePass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
