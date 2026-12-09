import * as THREE from 'three';

export interface KatawareSkyEventOptions {
  scene: THREE.Scene;
  blackHoleDir?: THREE.Vector3;
}

/**
 * MODULE 3: KatawareSkyEvent
 * - Custom Procedural SkyDome GLSL overlay blending:
 *   State 0: DeepVoid (indigo-black + 3-layer smoothstep starfield + Milky Way band)
 *   State 1: KatawareTwilight ("Your Name" indigo -> violet -> rose -> peach-orange horizon)
 *   State 2: NebulaSurge (domain-warped FBM cyan & deep violet nebula clouds)
 * - DualCometRibbon: Tiamat-inspired splitting comet arc across the upper sky
 * - StarlightAsh: 300 glowing embers drifting across the world when uTwilightMix > 0.35
 */
export class KatawareSkyEvent {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private skyMat: THREE.ShaderMaterial | null = null;
  private cometMainMat: THREE.ShaderMaterial | null = null;
  private cometSplitMat: THREE.ShaderMaterial | null = null;
  private ashMat: THREE.ShaderMaterial | null = null;
  private ashPoints: THREE.Points | null = null;

  private twilightMix = 0;
  private nebulaMix = 0;
  private cometProgress = 0;
  private cometActive = false;
  private cometSpeed = 0.085; // ~12s full sweep across the sky

  constructor(options: KatawareSkyEventOptions) {
    this.scene = options.scene;
    this.root.name = 'CosmicUpgrade_KatawareSkyEvent';
    this.scene.add(this.root);

    const bhDir = (options.blackHoleDir ?? new THREE.Vector3(-46, 50, -182)).clone().normalize();
    this.buildSkyOverlay(bhDir);
    this.buildDualCometRibbon();
    this.buildStarlightAsh();
  }

  private buildSkyOverlay(blackHoleDir: THREE.Vector3): void {
    // Large dome rendered smoothly inside existing skybox with additive/alpha blend
    const geo = new THREE.SphereGeometry(460, 48, 32);
    this.geometries.push(geo);

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uTwilightMix: { value: 0 },
        uNebulaMix: { value: 0 },
        uBlackHoleDir: { value: blackHoleDir },
        uCometProgress: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uTwilightMix;
        uniform float uNebulaMix;
        uniform vec3 uBlackHoleDir;
        uniform float uCometProgress;

        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.04 + vec2(11.3, 5.7);
            a *= 0.5;
          }
          return v;
        }

        float starField(vec2 uv, float scale, float thresh) {
          vec2 gv = fract(uv * scale) - 0.5;
          vec2 id = floor(uv * scale);
          float h = hash21(id);
          if (h < thresh) return 0.0;
          vec2 off = (vec2(fract(h * 19.7), fract(h * 43.1)) - 0.5) * 0.7;
          float d = length(gv - off);
          float tw = 0.65 + 0.35 * sin(uTime * (1.5 + h * 3.5) + h * 62.8);
          return smoothstep(0.14, 0.02, d) * tw;
        }

        void main() {
          vec3 dir = normalize(vWorldDir + vec3(1e-6));
          float elev = clamp(dir.y, 0.0, 1.0);
          vec2 skyUv = vec2(atan(dir.z, dir.x) / 6.2831853 + 0.5, elev);

          // State 0: DeepVoid
          vec3 deepZenith = vec3(0.012, 0.020, 0.051); // #03050d
          vec3 deepHorizon = vec3(0.047, 0.078, 0.173); // #0c142c
          vec3 colVoid = mix(deepHorizon, deepZenith, pow(max(elev, 0.0001), 0.55));

          // 3-layer procedural stars + diagonal Milky Way band
          float s1 = starField(skyUv, 140.0, 0.965);
          float s2 = starField(skyUv + 0.31, 240.0, 0.975) * 0.7;
          float s3 = starField(skyUv + 0.67, 360.0, 0.985) * 0.45;
          float mwBand = exp(-pow(abs(dir.y - dir.x * 0.42 - 0.15) * 4.2, 2.0));
          float mwTex = fbm(skyUv * vec2(12.0, 5.0));
          colVoid += vec3(0.16, 0.22, 0.42) * mwBand * mwTex * 0.35;
          colVoid += vec3(0.88, 0.93, 1.0) * (s1 + s2 + s3) * smoothstep(0.02, 0.22, elev);

          // State 1: KatawareTwilight ("Your Name" gradient)
          vec3 twZenith = vec3(0.047, 0.071, 0.212);  // #0c1236
          vec3 twViolet = vec3(0.298, 0.114, 0.451);  // #4c1d73
          vec3 twRose   = vec3(0.878, 0.310, 0.533);  // #e04f88
          vec3 twPeach  = vec3(1.000, 0.624, 0.353);  // #ff9f5a

          vec3 colTwilight = mix(twPeach, twRose, smoothstep(0.0, 0.18, elev));
          colTwilight = mix(colTwilight, twViolet, smoothstep(0.16, 0.45, elev));
          colTwilight = mix(colTwilight, twZenith, smoothstep(0.42, 0.85, elev));

          // Smooth scattering halo near Black Hole horizon direction
          float bhAlign = max(dot(dir, normalize(uBlackHoleDir + vec3(1e-6))), 0.0);
          float scatterHalo = pow(max(bhAlign, 0.0001), 4.0) * (1.0 - smoothstep(0.1, 0.65, elev));
          colTwilight += vec3(1.1, 0.68, 0.42) * scatterHalo * 0.55;

          // State 2: NebulaSurge (domain-warped FBM cyan & deep violet)
          vec2 nebUv = skyUv * vec2(8.0, 4.0) + vec2(uTime * 0.012, 0.0);
          float warp = fbm(nebUv + vec2(uTime * 0.015, -uTime * 0.01));
          float cloud = fbm(nebUv * 1.4 + vec2(warp * 1.6, -warp * 1.2));
          vec3 nebCyan = vec3(0.055, 0.647, 0.914);   // #0ea5e9
          vec3 nebViolet = vec3(0.427, 0.157, 0.851); // #6d28d9
          vec3 colNebula = mix(colVoid, nebViolet * 0.65, smoothstep(0.32, 0.72, cloud));
          colNebula = mix(colNebula, nebCyan * 0.85, smoothstep(0.52, 0.86, warp) * smoothstep(0.3, 0.75, cloud));

          vec3 finalCol = mix(colVoid, colTwilight, uTwilightMix);
          finalCol = mix(finalCol, colNebula, uNebulaMix);

          // Blend smoothly over existing sky only when twilight or nebula is active,
          // while keeping subtle star/Milky Way enhancement in DeepVoid
          float overlayAlpha = clamp(0.18 + uTwilightMix * 0.76 + uNebulaMix * 0.68, 0.0, 0.94);
          gl_FragColor = vec4(finalCol, overlayAlpha);
        }
      `
    });
    this.materials.push(this.skyMat);

    const mesh = new THREE.Mesh(geo, this.skyMat);
    mesh.name = 'CosmicUpgrade_KatawareSkyDome';
    mesh.renderOrder = -5;
    this.root.add(mesh);
  }

  private createRibbonGeometry(curve: THREE.CatmullRomCurve3, width: number, segments: number): THREE.BufferGeometry {
    const pts = curve.getPoints(segments);
    const positions = new Float32Array((segments + 1) * 2 * 3);
    const uvs = new Float32Array((segments + 1) * 2 * 2);
    const indices: number[] = [];

    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      curve.getTangent(t, tangent);
      side.crossVectors(tangent, up);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
      side.normalize();

      // Taper toward the tail (t = 0) and swell slightly near the comet head (t = 1)
      const halfW = width * 0.5 * (0.18 + 0.82 * Math.sin(t * Math.PI));
      const p = pts[i];

      positions[i * 6] = p.x - side.x * halfW;
      positions[i * 6 + 1] = p.y - side.y * halfW;
      positions[i * 6 + 2] = p.z - side.z * halfW;

      positions[i * 6 + 3] = p.x + side.x * halfW;
      positions[i * 6 + 4] = p.y + side.y * halfW;
      positions[i * 6 + 5] = p.z + side.z * halfW;

      uvs[i * 4] = t;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = t;
      uvs[i * 4 + 3] = 1;

      if (i < segments) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  private createCometShaderMaterial(headColor: THREE.Color, tailColor: THREE.Color, splitStart: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uHeadColor: { value: headColor },
        uTailColor: { value: tailColor },
        uSplitStart: { value: splitStart }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uProgress;
        uniform vec3 uHeadColor;
        uniform vec3 uTailColor;
        uniform float uSplitStart;
        varying vec2 vUv;

        void main() {
          if (uProgress <= 0.001 || vUv.x < uSplitStart) discard;

          // Map head position along [0..1.25] so tail dissolves cleanly at end
          float headPos = uProgress * 1.25;
          float tailLen = 0.42;
          float distBehindHead = headPos - vUv.x;

          if (distBehindHead < 0.0 || distBehindHead > tailLen) discard;

          float longitudinal = 1.0 - (distBehindHead / tailLen);
          float crossMask = 1.0 - abs(vUv.y - 0.5) * 2.0;
          crossMask = pow(max(crossMask, 0.0001), 1.6);

          // Flowing plasma streak
          float streak = 0.72 + 0.28 * sin(vUv.x * 42.0 - uTime * 9.0 + vUv.y * 6.0);
          float headFlash = smoothstep(0.86, 1.0, longitudinal) * 2.2;

          vec3 col = mix(uTailColor, uHeadColor, smoothstep(0.25, 0.95, longitudinal));
          col *= (1.25 + headFlash) * streak;

          // Dissolve smoothly at end of flight
          float endFade = 1.0 - smoothstep(0.82, 1.0, uProgress);
          float alpha = longitudinal * crossMask * endFade;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  private buildDualCometRibbon(): void {
    // Primary Tiamat-style comet arc sweeping across the upper sky
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(185, 185, -245),
      new THREE.Vector3(75, 165, -225),
      new THREE.Vector3(-15, 138, -205),
      new THREE.Vector3(-105, 106, -185),
      new THREE.Vector3(-185, 72, -165)
    ]);

    // Secondary fragment branching smoothly off at ~60% of the arc
    const splitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(185, 185, -245),
      new THREE.Vector3(75, 165, -225),
      new THREE.Vector3(-15, 138, -205),
      new THREE.Vector3(-92, 86, -172),
      new THREE.Vector3(-158, 38, -148)
    ]);

    const mainGeo = this.createRibbonGeometry(mainCurve, 7.5, 64);
    const splitGeo = this.createRibbonGeometry(splitCurve, 5.2, 64);
    this.geometries.push(mainGeo, splitGeo);

    this.cometMainMat = this.createCometShaderMaterial(
      new THREE.Color(0xe6fbff), // pure cyan-white head
      new THREE.Color(0x38bdf8), // azure plasma tail
      0.0
    );
    this.cometSplitMat = this.createCometShaderMaterial(
      new THREE.Color(0xffedd5), // warm gold-white fragment head
      new THREE.Color(0xf43f5e), // rose-amber split tail
      0.56
    );
    this.materials.push(this.cometMainMat, this.cometSplitMat);

    const mainMesh = new THREE.Mesh(mainGeo, this.cometMainMat);
    mainMesh.name = 'CosmicUpgrade_DualCometMain';
    mainMesh.renderOrder = -2;
    this.root.add(mainMesh);

    const splitMesh = new THREE.Mesh(splitGeo, this.cometSplitMat);
    splitMesh.name = 'CosmicUpgrade_DualCometSplit';
    splitMesh.renderOrder = -2;
    this.root.add(splitMesh);
  }

  private buildStarlightAsh(): void {
    const count = 300;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
      const h3 = Math.abs(Math.sin(i * 39.425) * 43758.5453) % 1;
      positions[i * 3] = (h1 - 0.5) * 160;
      positions[i * 3 + 1] = h2 * 55;
      positions[i * 3 + 2] = (h3 - 0.5) * 160;
      seeds[i] = h1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    this.geometries.push(geo);

    this.ashMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uPlayerPos: { value: new THREE.Vector3() }
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uPlayerPos;
        varying float vAlpha;
        varying float vSeed;

        void main() {
          vSeed = aSeed;
          // Wrap around player position in a 160x55x160 volume
          vec3 p = position;
          p.y = mod(p.y - uTime * (1.2 + aSeed * 1.4), 55.0);
          p.x = mod(p.x + uTime * (0.9 + aSeed * 0.8) - uPlayerPos.x + 80.0, 160.0) - 80.0 + uPlayerPos.x;
          p.z = mod(p.z + sin(uTime * 0.4 + aSeed * 6.28) * 3.0 - uPlayerPos.z + 80.0, 160.0) - 80.0 + uPlayerPos.z;

          float heightFade = smoothstep(0.0, 6.0, p.y) * (1.0 - smoothstep(45.0, 55.0, p.y));
          vAlpha = heightFade * uIntensity * (0.55 + 0.45 * sin(uTime * 2.5 + aSeed * 25.0));

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((24.0 + aSeed * 18.0) / max(-mvPos.z, 1.0), 2.0, 12.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vSeed;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float glow = smoothstep(0.5, 0.04, d);
          vec3 col = mix(vec3(1.0, 0.65, 0.45), vec3(0.95, 0.45, 0.78), vSeed);
          gl_FragColor = vec4(col * 1.35, glow * vAlpha);
        }
      `
    });
    this.materials.push(this.ashMat);

    this.ashPoints = new THREE.Points(geo, this.ashMat);
    this.ashPoints.name = 'CosmicUpgrade_StarlightAsh';
    this.ashPoints.frustumCulled = false;
    this.root.add(this.ashPoints);
  }

  public setSkyWeights(twilightMix: number, nebulaMix: number): void {
    this.twilightMix = THREE.MathUtils.clamp(twilightMix, 0, 1);
    this.nebulaMix = THREE.MathUtils.clamp(nebulaMix, 0, 1);
  }

  public triggerComet(): void {
    this.cometActive = true;
    this.cometProgress = 0.001;
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    if (this.cometActive) {
      this.cometProgress += dt * this.cometSpeed;
      if (this.cometProgress >= 1.0) {
        this.cometProgress = 0;
        this.cometActive = false;
      }
    }

    if (this.skyMat) {
      this.skyMat.uniforms.uTime.value = elapsedTime;
      this.skyMat.uniforms.uTwilightMix.value = this.twilightMix;
      this.skyMat.uniforms.uNebulaMix.value = this.nebulaMix;
      this.skyMat.uniforms.uCometProgress.value = this.cometProgress;
    }

    if (this.cometMainMat && this.cometSplitMat) {
      this.cometMainMat.uniforms.uTime.value = elapsedTime;
      this.cometMainMat.uniforms.uProgress.value = this.cometProgress;
      this.cometSplitMat.uniforms.uTime.value = elapsedTime;
      this.cometSplitMat.uniforms.uProgress.value = this.cometProgress;
    }

    if (this.ashMat && this.ashPoints) {
      const ashIntensity = THREE.MathUtils.smoothstep(this.twilightMix, 0.35, 0.75);
      this.ashPoints.visible = ashIntensity > 0.005;
      if (this.ashPoints.visible) {
        this.ashMat.uniforms.uTime.value = elapsedTime;
        this.ashMat.uniforms.uIntensity.value = ashIntensity;
        this.ashMat.uniforms.uPlayerPos.value.copy(playerPosition);
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.scene.remove(this.root);
  }
}
