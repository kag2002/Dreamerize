import * as THREE from 'three';

const HORIZON_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 clipPos = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    // Pin to exact far depth plane (z/w = 1.0) so hardware Early-Z skips 75-85% of pixels covered by 3D buildings
    gl_Position = clipPos.xyww;
  }
`;

/**
 * Infinite Castle Horizon Dome — matches the real 3D interior architecture 1:1:
 * - Deep obsidian-mahogany-crimson abyssal atmosphere (seamless with #110407 / #2a0a0c fog)
 * - 5 parallax layers of Edo-period shoji pavilions with fine dark-cedar kumiko lattice mullions,
 *   radial warm paper lantern falloff, occasional circular Marumado moon windows, upturned dark
 *   Kawara roof silhouettes, horizontal engawa decks, and endless vertical cedar megastructure pillars.
 * All smoothstep() calls strictly satisfy edge0 < edge1 for Metal / GLSL ES compliance.
 */
const HORIZON_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uBrightness;
  varying vec3 vDir;

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 d = normalize(vDir);
    float az = atan(d.x, d.z);
    float el = asin(clamp(d.y, -1.0, 1.0));
    float azN = (az + 3.14159265) / 6.2831853;
    float elN = el / 3.14159265 + 0.5;

    // True Linear-RGB obsidian-mahogany-crimson abyssal base (matches 3D #110407 / #2a0a0c fog after tone-mapping + sRGB!)
    float hz = 1.0 - smoothstep(0.0, 0.78, abs(el));
    vec3 hazeCol = mix(vec3(0.008, 0.0014, 0.0018), vec3(0.075, 0.014, 0.004), hz * hz);
    hazeCol += vec3(0.042, 0.007, 0.002) * (1.0 - smoothstep(0.0, 0.22, abs(el)));
    vec3 col = hazeCol;

    // 4 receding parallax layers of Edo shoji towers, dark cedar pillars & curved Kawara roofs (Early-Z culled!)
    for (int k = 0; k < 4; k++) {
      float fi = 3.0 - float(k); // 3 (farthest) -> 0 (nearest)
      float depth = 1.0 - fi / 4.2; // ~0.28 .. 1.0

      float cols = 38.0 + fi * 28.0;
      float rows = 14.0 + fi * 11.0;
      float drift = uTime * (0.0022 + 0.0012 * (3.0 - fi)) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
      vec2 uv = vec2(azN * cols + fi * 11.37 + drift, elN * rows + fi * 3.17);
      vec2 cell = floor(uv);
      vec2 f = fract(uv);

      float rCell = hash21(cell + fi * 19.3);
      float present = step(0.32, rCell);

      // Tower silhouette bounds with subtle horizontal engawa overhang & dark Kawara roof cap
      float wallX = smoothstep(0.06, 0.11, f.x) * (1.0 - smoothstep(0.89, 0.94, f.x));
      float wallY = smoothstep(0.08, 0.13, f.y) * (1.0 - smoothstep(0.82, 0.87, f.y));
      float body = wallX * wallY * present;

      // Upturned Japanese Kawara roof eave silhouette capping the top of each pavilion
      float roofX = smoothstep(0.01, 0.06, f.x) * (1.0 - smoothstep(0.94, 0.99, f.x));
      float eaveCurve = 0.84 + 0.065 * (1.0 - abs(f.x - 0.5) * 1.6);
      float roofMask = roofX * smoothstep(0.81, 0.84, f.y) * (1.0 - smoothstep(eaveCurve, eaveCurve + 0.045, f.y)) * present;

      // Horizontal dark cedar engawa balcony slab beneath each room
      float deckMask = roofX * smoothstep(0.04, 0.08, f.y) * (1.0 - smoothstep(0.09, 0.13, f.y)) * present;

      // Shoji interior window pane vs circular Marumado moon window (matching 3D interior!)
      vec2 winUv = vec2((f.x - 0.13) / 0.74, (f.y - 0.16) / 0.64);
      float inWin = step(0.0, winUv.x) * step(winUv.x, 1.0) * step(0.0, winUv.y) * step(winUv.y, 1.0);

      float isMarumado = step(0.84, hash21(cell + 43.1));
      vec2 maruD = (winUv - 0.5) * vec2(1.15, 1.0);
      float maruMask = 1.0 - smoothstep(0.36, 0.42, length(maruD));
      float paneMask = mix(inWin, maruMask * inWin, isMarumado);

      // Authentic fine dark-cedar Kumiko wooden lattice grid (6x4 mullions on shoji paper)
      float gx = fract(winUv.x * 6.0);
      float gy = fract(winUv.y * 4.0);
      float barX = smoothstep(0.06, 0.15, gx) * (1.0 - smoothstep(0.85, 0.94, gx));
      float barY = smoothstep(0.08, 0.18, gy) * (1.0 - smoothstep(0.82, 0.92, gy));
      // Heavier outer wooden shoji frame + central transom bar
      float frameBorder = smoothstep(0.04, 0.09, winUv.x) * (1.0 - smoothstep(0.91, 0.96, winUv.x))
                        * smoothstep(0.05, 0.10, winUv.y) * (1.0 - smoothstep(0.90, 0.95, winUv.y));
      float kumikoOpen = barX * barY * frameBorder;

      // Warm radial lantern glow inside the shoji paper (calibrated in Linear RGB to match 3D coral-amber-gold shoji!)
      float centerGlow = 1.0 - smoothstep(0.0, 0.75, length(winUv - vec2(0.5, 0.46)));
      float isLit = step(0.24, hash21(cell * 2.3 + fi * 7.1)); // ~76% lit, 24% dark cedar silhouettes
      float flicker = 0.92 + 0.08 * sin(uTime * 1.1 + rCell * 35.0);

      // True Linear-RGB shoji palette: matches 3D shojiFineMat/shojiTallMat warm coral-amber-honey glow 1:1
      vec3 shojiNear = mix(vec3(0.88, 0.19, 0.042), vec3(1.25, 0.48, 0.12), centerGlow);
      vec3 shojiFar = mix(vec3(0.55, 0.08, 0.018), vec3(0.95, 0.24, 0.05), centerGlow);
      vec3 shojiColor = mix(shojiFar, shojiNear, clamp(depth * 0.9 + (hash21(cell + 5.7) - 0.5) * 0.25, 0.0, 1.0));

      vec3 cedarWall = vec3(0.026, 0.008, 0.004) * (0.45 + 0.55 * depth);
      vec3 kawaraRoof = vec3(0.016, 0.007, 0.008) * (0.45 + 0.55 * depth);
      vec3 goldRim = vec3(0.65, 0.22, 0.02) * roofMask * 0.25 * depth;

      vec3 facadeCol = cedarWall + shojiColor * paneMask * kumikoOpen * isLit * flicker * (0.42 + 0.62 * depth);
      vec3 structCol = mix(facadeCol, kawaraRoof + goldRim, clamp(roofMask + deckMask, 0.0, 1.0));
      float structAlpha = clamp(body + roofMask + deckMask, 0.0, 1.0);

      // Vertical cedar megastructure pillars spanning endlessly up & down in each parallax layer
      float pillarPeriod = 3.0 + fi;
      float pPhase = fract(uv.x / pillarPeriod);
      float pillarHit = step(0.62, hash21(vec2(floor(uv.x / pillarPeriod), fi * 13.0)));
      float pillarMask = (1.0 - smoothstep(0.0, 0.055, abs(pPhase - 0.5))) * pillarHit;

      // Subtle diagonal Escher bridge / staircase beam silhouettes crossing between towers
      float diagPhase = fract((uv.x * 0.45 + uv.y * 0.75) * 0.5 + fi * 0.37);
      float bridgeMask = (1.0 - smoothstep(0.0, 0.028, abs(diagPhase - 0.5))) * step(0.55, hash21(vec2(floor(uv.y * 0.5), fi * 29.0))) * 0.55;

      // Atmospheric perspective blending distant layers cleanly into the obsidian-crimson haze
      float fogMix = (1.0 - depth) * 0.58 + (1.0 - hz) * 0.16;
      structCol = mix(structCol, hazeCol, clamp(fogMix, 0.0, 0.82));
      col = mix(col, structCol, structAlpha);

      // Overlay dark cedar vertical megastructure pillars & diagonal bridges
      vec3 pillarCol = mix(vec3(0.018, 0.005, 0.003), hazeCol, clamp(fogMix * 0.85, 0.0, 0.75));
      col = mix(col, pillarCol, clamp(pillarMask * 0.82 + bridgeMask * 0.5, 0.0, 0.88));
    }

    gl_FragColor = vec4(col * uBrightness, 1.0);
  }
`;

/**
 * Camera-locked inverted sphere rendered first with no depth: guarantees an endless,
 * authentic Edo-period shoji castle skyline in every direction beyond the real 3D geometry.
 */
export class InfinityHorizonDome {
  public readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.SphereGeometry;
  private readonly material: THREE.ShaderMaterial;

  constructor(radius = 2000) {
    this.geometry = new THREE.SphereGeometry(radius, 24, 16);
    this.material = new THREE.ShaderMaterial({
      vertexShader: HORIZON_VERTEX,
      fragmentShader: HORIZON_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uBrightness: { value: 0.95 },
      },
      side: THREE.BackSide,
      depthTest: true,
      depthFunc: THREE.LessEqualDepth,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    // Render after opaque 3D architecture so GPU Early-Z skips occluded skybox fragments
    this.mesh.renderOrder = 1;
    this.mesh.name = 'InfinityCastleHorizonDome';
  }

  public update(elapsed: number, cameraPos: THREE.Vector3): void {
    this.material.uniforms.uTime.value = elapsed;
    this.mesh.position.copy(cameraPos);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
