import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export interface DualKawaseBloomOptions {
  strength?: number;
  threshold?: number;
  radius?: number;
  resolutionScale?: number;
}

const VERT_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOWNSAMPLE_THRESHOLD_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;

  vec3 applySoftThreshold(vec3 col) {
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp(lum - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = (soft * soft) / max(4.0 * uKnee + 0.00001, 0.00001);
    float contrib = max(soft, lum - uThreshold) / max(lum, 0.0001);
    return col * max(0.0, contrib);
  }

  void main() {
    vec3 sum = texture2D(tDiffuse, vUv).rgb * 4.0;
    sum += texture2D(tDiffuse, vUv - uHalfPixel).rgb;
    sum += texture2D(tDiffuse, vUv + uHalfPixel).rgb;
    sum += texture2D(tDiffuse, vUv + vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
    sum += texture2D(tDiffuse, vUv - vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
    vec3 avg = min(sum / 8.0, vec3(8.0));
    gl_FragColor = vec4(applySoftThreshold(avg), 1.0);
  }
`;

const DOWNSAMPLE_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  varying vec2 vUv;

  void main() {
    vec3 sum = texture2D(tDiffuse, vUv).rgb * 4.0;
    sum += texture2D(tDiffuse, vUv - uHalfPixel).rgb;
    sum += texture2D(tDiffuse, vUv + uHalfPixel).rgb;
    sum += texture2D(tDiffuse, vUv + vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
    sum += texture2D(tDiffuse, vUv - vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
    gl_FragColor = vec4(sum / 8.0, 1.0);
  }
`;

const UPSAMPLE_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uHalfPixel;
  uniform float uRadius;
  varying vec2 vUv;

  void main() {
    vec2 hp = uHalfPixel * uRadius;
    vec3 sum = texture2D(tDiffuse, vUv + vec2(-hp.x * 2.0, 0.0)).rgb;
    sum += texture2D(tDiffuse, vUv + vec2(-hp.x, hp.y)).rgb * 2.0;
    sum += texture2D(tDiffuse, vUv + vec2(0.0, hp.y * 2.0)).rgb;
    sum += texture2D(tDiffuse, vUv + vec2(hp.x, hp.y)).rgb * 2.0;
    sum += texture2D(tDiffuse, vUv + vec2(hp.x * 2.0, 0.0)).rgb;
    sum += texture2D(tDiffuse, vUv + vec2(hp.x, -hp.y)).rgb * 2.0;
    sum += texture2D(tDiffuse, vUv + vec2(0.0, -hp.y * 2.0)).rgb;
    sum += texture2D(tDiffuse, vUv + vec2(-hp.x, -hp.y)).rgb * 2.0;
    gl_FragColor = vec4(sum / 12.0, 1.0);
  }
`;

const COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tBloom;
  uniform float uStrength;
  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(tDiffuse, vUv);
    vec3 bloom = texture2D(tBloom, vUv).rgb;
    gl_FragColor = vec4(base.rgb + bloom * uStrength, base.a);
  }
`;

/**
 * Lightweight 2-level Dual-Kawase bloom pass designed for tile-based mobile GPUs.
 * Runs at reduced resolution (default 0.4x) with far fewer texture taps than
 * 5-mip separable UnrealBloomPass, bringing smooth cinematic glow to phones.
 */
export class DualKawaseBloomPass extends Pass {
  public strength: number;
  public threshold: number;
  public radius: number;
  public readonly resolutionScale: number;

  private width: number;
  private height: number;
  private rtDown1: THREE.WebGLRenderTarget;
  private rtDown2: THREE.WebGLRenderTarget;
  private rtUp1: THREE.WebGLRenderTarget;

  private readonly matDownThreshold: THREE.ShaderMaterial;
  private readonly matDown: THREE.ShaderMaterial;
  private readonly matUp: THREE.ShaderMaterial;
  private readonly matComposite: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private disposed = false;

  constructor(width: number, height: number, options: DualKawaseBloomOptions = {}) {
    super();
    this.strength = options.strength ?? 0.25;
    this.threshold = options.threshold ?? 1.05;
    this.radius = options.radius ?? 1.15;
    this.resolutionScale = Math.max(0.2, Math.min(1.0, options.resolutionScale ?? 0.4));
    this.needsSwap = true;

    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));

    const rtOpts: THREE.RenderTargetOptions = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    };

    const w1 = Math.max(2, Math.round(this.width * this.resolutionScale));
    const h1 = Math.max(2, Math.round(this.height * this.resolutionScale));
    const w2 = Math.max(2, Math.round(w1 * 0.5));
    const h2 = Math.max(2, Math.round(h1 * 0.5));

    this.rtDown1 = new THREE.WebGLRenderTarget(w1, h1, rtOpts);
    this.rtDown2 = new THREE.WebGLRenderTarget(w2, h2, rtOpts);
    this.rtUp1 = new THREE.WebGLRenderTarget(w1, h1, rtOpts);

    this.matDownThreshold = new THREE.ShaderMaterial({
      name: 'DualKawase.DownThreshold',
      uniforms: {
        tDiffuse: { value: null },
        uHalfPixel: { value: new THREE.Vector2(0.5 / this.width, 0.5 / this.height) },
        uThreshold: { value: this.threshold },
        uKnee: { value: 0.35 },
      },
      vertexShader: VERT_SHADER,
      fragmentShader: DOWNSAMPLE_THRESHOLD_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    this.matDown = new THREE.ShaderMaterial({
      name: 'DualKawase.Down',
      uniforms: {
        tDiffuse: { value: null },
        uHalfPixel: { value: new THREE.Vector2(0.5 / w1, 0.5 / h1) },
      },
      vertexShader: VERT_SHADER,
      fragmentShader: DOWNSAMPLE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    this.matUp = new THREE.ShaderMaterial({
      name: 'DualKawase.Up',
      uniforms: {
        tDiffuse: { value: null },
        uHalfPixel: { value: new THREE.Vector2(0.5 / w2, 0.5 / h2) },
        uRadius: { value: this.radius },
      },
      vertexShader: VERT_SHADER,
      fragmentShader: UPSAMPLE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    this.matComposite = new THREE.ShaderMaterial({
      name: 'DualKawase.Composite',
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        uStrength: { value: this.strength },
      },
      vertexShader: VERT_SHADER,
      fragmentShader: COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    this.quad = new FullScreenQuad(this.matDownThreshold);
  }

  public override setSize(width: number, height: number): void {
    if (this.disposed) return;
    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    if (safeW === this.width && safeH === this.height) return;

    this.width = safeW;
    this.height = safeH;

    const w1 = Math.max(2, Math.round(safeW * this.resolutionScale));
    const h1 = Math.max(2, Math.round(safeH * this.resolutionScale));
    const w2 = Math.max(2, Math.round(w1 * 0.5));
    const h2 = Math.max(2, Math.round(h1 * 0.5));

    this.rtDown1.setSize(w1, h1);
    this.rtDown2.setSize(w2, h2);
    this.rtUp1.setSize(w1, h1);

    this.matDownThreshold.uniforms.uHalfPixel.value.set(0.5 / safeW, 0.5 / safeH);
    this.matDown.uniforms.uHalfPixel.value.set(0.5 / w1, 0.5 / h1);
    this.matUp.uniforms.uHalfPixel.value.set(0.5 / w2, 0.5 / h2);
  }

  public getTargetSizes(): { down1: [number, number]; down2: [number, number] } {
    return {
      down1: [this.rtDown1.width, this.rtDown1.height],
      down2: [this.rtDown2.width, this.rtDown2.height],
    };
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    if (this.disposed || this.strength <= 0.001) return;

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    // 1. Threshold + downsample full -> 1/2
    this.matDownThreshold.uniforms.tDiffuse.value = readBuffer.texture;
    this.matDownThreshold.uniforms.uThreshold.value = this.threshold;
    this.quad.material = this.matDownThreshold;
    renderer.setRenderTarget(this.rtDown1);
    this.quad.render(renderer);

    // 2. Downsample 1/2 -> 1/4
    this.matDown.uniforms.tDiffuse.value = this.rtDown1.texture;
    this.quad.material = this.matDown;
    renderer.setRenderTarget(this.rtDown2);
    this.quad.render(renderer);

    // 3. Upsample 1/4 -> 1/2
    this.matUp.uniforms.tDiffuse.value = this.rtDown2.texture;
    this.matUp.uniforms.uRadius.value = this.radius;
    this.quad.material = this.matUp;
    renderer.setRenderTarget(this.rtUp1);
    this.quad.render(renderer);

    // 4. Composite bloom onto scene buffer
    this.matComposite.uniforms.tDiffuse.value = readBuffer.texture;
    this.matComposite.uniforms.tBloom.value = this.rtUp1.texture;
    this.matComposite.uniforms.uStrength.value = this.strength;
    this.quad.material = this.matComposite;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);

    renderer.autoClear = prevAutoClear;
    renderer.setRenderTarget(prevTarget);
  }

  public override dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.rtDown1.dispose();
    this.rtDown2.dispose();
    this.rtUp1.dispose();
    this.matDownThreshold.dispose();
    this.matDown.dispose();
    this.matUp.dispose();
    this.matComposite.dispose();
    this.quad.dispose();
  }
}
