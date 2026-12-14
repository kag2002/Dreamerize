import * as THREE from 'three';
import type { ResourceScope } from '../../../framework/ResourceScope';
import { mulberry32 } from '../../../framework/math';

export interface InteractiveBridgeUniforms {
  uTime: { value: number };
  uFocusPos: { value: THREE.Vector3 };
  uGoldBrightness: { value: number };
}

/**
 * Generates a subtle procedural noise roughness map for glossy hand-rubbed
 * black lacquer clearcoat surfaces so reflections catch realistic tonal depth.
 */
export function createProceduralNoiseRoughnessMap(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
  seed: number,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  if (ctx) {
    // Base ~0.29 roughness (#4a)
    ctx.fillStyle = '#4a4a4a';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 65; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 12 + rng() * 36;
      const shade = Math.floor(62 + rng() * 34); // 0.24 - 0.37
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, `rgba(${shade}, ${shade}, ${shade}, 0.42)`);
      grad.addColorStop(1, 'rgba(74, 74, 74, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine hand-polishing brush micro-streaks
    for (let i = 0; i < 120; i++) {
      const y = rng() * size;
      const shade = Math.floor(66 + rng() * 28);
      ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.16)`;
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (rng() - 0.5) * 6);
      ctx.stroke();
    }
  }

  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (renderer) tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/**
 * Generates high-resolution symmetrical Vietnamese ceremonial lacquer bridge
 * textures (maskMap + bumpMap) inspired by ancient cloud scrolls (van may co),
 * layered thuy ba waves, and Dong Son Bronze Drum fretwork & sunburst medallions.
 * Replaces the previous simple wavy squiggle completely.
 */
export function createBridgeMotifTextures(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
): {
  maskMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  albedoMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { maskMap: null, bumpMap: null, albedoMap: null };
  }

  const w = 512;
  const h = 1024;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mCtx = maskCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d');

  const drawCloudScroll = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    flipX: number,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(flipX * scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(22, -26, 56, -24, 62, -4);
    ctx.bezierCurveTo(68, 14, 46, 28, 34, 14);
    ctx.bezierCurveTo(26, 4, 38, -6, 46, 2);
    ctx.moveTo(14, -8);
    ctx.bezierCurveTo(28, -42, 74, -44, 88, -16);
    ctx.bezierCurveTo(96, 2, 82, 24, 64, 24);
    ctx.moveTo(6, 10);
    ctx.bezierCurveTo(20, 32, 54, 42, 78, 28);
    ctx.stroke();
    ctx.restore();
  };

  const drawDongSonMedallion = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);

    // Outer double ring
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
    ctx.stroke();

    // Inner concentric ring + 12-point Dong Son sunburst rays
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    const rays = 12;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2;
      const aMid = ((i + 0.5) / rays) * Math.PI * 2;
      const a1 = ((i + 1) / rays) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * radius * 0.44, Math.sin(a0) * radius * 0.44);
      ctx.lineTo(Math.cos(aMid) * radius * 0.78, Math.sin(aMid) * radius * 0.78);
      ctx.lineTo(Math.cos(a1) * radius * 0.44, Math.sin(a1) * radius * 0.44);
      ctx.stroke();
    }

    // Center lotus boss
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Cardinal cloud petals framing the medallion
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-14, -radius * 1.04);
      ctx.quadraticCurveTo(0, -radius * 1.32, 14, -radius * 1.04);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  const paintMotifs = (ctx: CanvasRenderingContext2D, strokeColor: string, fillColor: string) => {
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = fillColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Outer ceremonial gilded border rails
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(28, h);
    ctx.moveTo(w - 28, 0);
    ctx.lineTo(w - 28, h);
    ctx.stroke();

    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.lineTo(42, h);
    ctx.moveTo(w - 42, 0);
    ctx.lineTo(w - 42, h);
    ctx.stroke();

    // 2. Dong Son key-fret / geometric meander border (hoi van) along both edges
    const fretStep = 32;
    ctx.lineWidth = 2.2;
    for (let y = 0; y < h; y += fretStep) {
      // Left edge meander
      ctx.beginPath();
      ctx.moveTo(48, y + 4);
      ctx.lineTo(74, y + 4);
      ctx.lineTo(74, y + 24);
      ctx.lineTo(56, y + 24);
      ctx.lineTo(56, y + 12);
      ctx.lineTo(66, y + 12);
      ctx.stroke();

      // Mirrored right edge meander
      ctx.beginPath();
      ctx.moveTo(w - 48, y + 4);
      ctx.lineTo(w - 74, y + 4);
      ctx.lineTo(w - 74, y + 24);
      ctx.lineTo(w - 56, y + 24);
      ctx.lineTo(w - 56, y + 12);
      ctx.lineTo(w - 66, y + 12);
      ctx.stroke();
    }

    // Inner rail inside meander
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(84, 0);
    ctx.lineTo(84, h);
    ctx.moveTo(w - 84, 0);
    ctx.lineTo(w - 84, h);
    ctx.stroke();

    // 3. Symmetrical Thuy Ba (scalloped imperial wave) crests bordering the inner lane
    ctx.lineWidth = 2.0;
    const waveStep = 64;
    for (let y = 0; y < h; y += waveStep) {
      for (const side of [-1, 1]) {
        const edgeX = side < 0 ? 88 : w - 88;
        const dir = -side; // points inward toward bridge center
        for (let r = 1; r <= 3; r++) {
          ctx.beginPath();
          ctx.arc(
            edgeX,
            y + waveStep * 0.5,
            r * 11,
            dir > 0 ? -Math.PI * 0.48 : Math.PI * 0.52,
            dir > 0 ? Math.PI * 0.48 : Math.PI * 1.48,
          );
          ctx.stroke();
        }
      }
    }

    // 4. Central Ceremonial Runner: 2 Dong Son Medallions + symmetrical Van May Co clouds
    const medallionYs = [256, 768];
    for (const my of medallionYs) {
      drawDongSonMedallion(ctx, w * 0.5, my, 68);
    }

    // Symmetrical mirrored ancient cloud scrolls flowing between medallions
    ctx.lineWidth = 3.0;
    const cloudYs = [88, 424, 598, 936];
    for (let i = 0; i < cloudYs.length; i++) {
      const cy = cloudYs[i];
      drawCloudScroll(ctx, w * 0.5 - 6, cy, 0.92, -1);
      drawCloudScroll(ctx, w * 0.5 + 6, cy, 0.92, 1);
    }

    // Delicate center ceremonial guide line connecting medallions
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, 168);
    ctx.moveTo(w * 0.5, 344);
    ctx.lineTo(w * 0.5, 680);
    ctx.moveTo(w * 0.5, 856);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();

    // Diamond gilded lotus clasps at midpoints (y = 0, 512)
    for (const dy of [0, 512, 1024]) {
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, dy - 26);
      ctx.lineTo(w * 0.5 + 22, dy);
      ctx.lineTo(w * 0.5, dy + 26);
      ctx.lineTo(w * 0.5 - 22, dy);
      ctx.closePath();
      ctx.stroke();
    }
  };

  if (mCtx && bCtx && aCtx) {
    // 1. Mask canvas (black background, bright white motif)
    mCtx.fillStyle = '#000000';
    mCtx.fillRect(0, 0, w, h);
    paintMotifs(mCtx, '#ffffff', '#ffffff');

    // 2. Bump canvas (neutral gray, raised bright relief)
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, w, h);
    paintMotifs(bCtx, '#d8d8d8', '#e6e6e6');

    // 3. Albedo canvas (deep Son Ta ebony-black lacquer deck with warm umber depth)
    const rng = mulberry32(812);
    aCtx.fillStyle = '#070504';
    aCtx.fillRect(0, 0, w, h);

    // Subtle lacquer hand-rubbed plank depth
    for (let i = 0; i < 90; i++) {
      const x = rng() * w;
      aCtx.strokeStyle = i % 3 === 0 ? 'rgba(34, 16, 9, 0.22)' : 'rgba(10, 7, 6, 0.38)';
      aCtx.lineWidth = 1.5 + rng() * 3.5;
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x + (rng() - 0.5) * 14, h);
      aCtx.stroke();
    }
    // Subtle recessed burnished antique-gold base painted onto the deck
    paintMotifs(aCtx, '#9e762c', '#b58a34');
  }

  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  const setupTex = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
  ): THREE.CanvasTexture => {
    const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    tex.anisotropy = maxAniso;
    return tex;
  };

  return {
    maskMap: setupTex(maskCanvas, false),
    bumpMap: setupTex(bumpCanvas, false),
    albedoMap: setupTex(albedoCanvas, true),
  };
}

/**
 * Creates the upgraded Interactive Gilded Lacquer Bridge material:
 * - Deep glossy black lacquer (#0d0a09) with clearcoat 1.0 & micro-noise roughness
 * - Symmetrical Vietnamese cloud / thuy ba / Dong Son motifs embedded in surface
 * - Reacts dynamically to viewer footsteps (uFocusPos) within 6-10m radius via smoothstep
 * - Subtle golden light pulse streaming forward along -Z guiding the eye into Tam Quan Gate
 */
export function createInteractiveBridgeMaterial(
  scope: ResourceScope,
  renderer: THREE.WebGLRenderer | undefined,
  uniforms: InteractiveBridgeUniforms,
): THREE.MeshPhysicalMaterial {
  const { maskMap, bumpMap, albedoMap } = createBridgeMotifTextures(scope, renderer);
  const roughMap = createProceduralNoiseRoughnessMap(scope, renderer, 907);
  if (roughMap) roughMap.repeat.set(2, 10);

  const mat = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: albedoMap ? 0xffffff : 0x090605,
      ...(albedoMap ? { map: albedoMap } : {}),
      ...(bumpMap ? { bumpMap } : {}),
      ...(roughMap ? { roughnessMap: roughMap } : {}),
      bumpScale: 0.012,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.17,
      envMapIntensity: 0.42,
      emissive: new THREE.Color(0x120903),
      emissiveIntensity: 0.1,
    }),
  );

  // Fallback 1x1 black mask in headless Node unit tests where document is undefined
  const fallbackMask = (() => {
    const data = new Uint8Array([0, 0, 0, 255]);
    const dt = scope.trackTexture(new THREE.DataTexture(data, 1, 1));
    dt.needsUpdate = true;
    return dt;
  })();

  const motifUniform = { value: maskMap ?? fallbackMask };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFocusPos = uniforms.uFocusPos;
    shader.uniforms.uGoldBrightness = uniforms.uGoldBrightness;
    shader.uniforms.uMotifMask = motifUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBridgeWorldPos;
        varying vec2 vBridgeUv;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 bWp = modelMatrix * vec4(transformed, 1.0);
        vBridgeWorldPos = bWp.xyz;
        vBridgeUv = uv;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uFocusPos;
        uniform float uGoldBrightness;
        uniform sampler2D uMotifMask;
        varying vec3 vBridgeWorldPos;
        varying vec2 vBridgeUv;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 motifUv = vec2(vBridgeUv.x, vBridgeUv.y * 5.0);
        float motif = texture2D(uMotifMask, motifUv).r;
        float distFocus = length(vBridgeWorldPos.xz - uFocusPos.xz);
        float footGlow = smoothstep(10.0, 2.2, distFocus);
        // Gentle golden light wave flowing forward (-Z) toward the Tam Quan Gate
        float guideWave = pow(0.5 + 0.5 * sin(vBridgeWorldPos.z * 0.48 + uTime * 1.65), 4.0);
        vec3 antiqueGold = vec3(0.72, 0.54, 0.22);
        vec3 radiantGold = vec3(1.0, 0.84, 0.42);
        vec3 motifCol = mix(antiqueGold, radiantGold, clamp(footGlow * 0.85 + guideWave * 0.35, 0.0, 1.0)) * uGoldBrightness;
        diffuseColor.rgb = mix(diffuseColor.rgb, motifCol, motif * 0.88);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float mMotif = texture2D(uMotifMask, vec2(vBridgeUv.x, vBridgeUv.y * 5.0)).r;
        metalnessFactor = mix(metalnessFactor, 0.88, mMotif);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float eMotif = texture2D(uMotifMask, vec2(vBridgeUv.x, vBridgeUv.y * 5.0)).r;
        float eDist = length(vBridgeWorldPos.xz - uFocusPos.xz);
        float eFootGlow = smoothstep(10.0, 2.0, eDist);
        float eRipple = 0.5 + 0.5 * sin(eDist * 1.6 - uTime * 2.4);
        float eGuide = pow(0.5 + 0.5 * sin(vBridgeWorldPos.z * 0.48 + uTime * 1.65), 5.0);
        float topMask = smoothstep(0.06, 0.11, vBridgeWorldPos.y);
        float glowStrength = (0.14 + eFootGlow * (0.85 + 0.25 * eRipple) + eGuide * 0.42) * uGoldBrightness * topMask;
        vec3 warmGoldRadiance = mix(vec3(0.86, 0.62, 0.18), vec3(1.15, 0.86, 0.34), eFootGlow);
        totalEmissiveRadiance += warmGoldRadiance * eMotif * glowStrength;`,
      );
  };

  mat.customProgramCacheKey = () => 'interactive_lacquer_bridge_v1';
  return mat;
}
