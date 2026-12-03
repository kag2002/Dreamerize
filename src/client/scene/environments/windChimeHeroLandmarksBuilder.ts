import * as THREE from 'three';
import type {
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
  WindChimeHeroLandmarksResult,
} from './windChimeBuilderTypes';
import {
  createForegroundLotusFlowerParts,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createSculptedRockGeometry,
} from './vietnamGeometryHelpers';

export interface KoiSwimPivot {
  pivot: THREE.Object3D;
  tailPivot: THREE.Object3D;
  speed: number;
  phase: number;
  baseY: number;
}

interface HeroMaterials {
  sakuraBark: THREE.MeshStandardMaterial;
  sakuraBlossom: THREE.MeshStandardMaterial;
  granite: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  darkBasalt: THREE.MeshStandardMaterial;
  inscribedFace: THREE.MeshStandardMaterial;
  cedarWood: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  darkRoof: THREE.MeshStandardMaterial;
  bronzeBell: THREE.MeshStandardMaterial;
  goldAccent: THREE.MeshStandardMaterial;
  shojiGlow: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  chochinRedGlow: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  waterBasin: THREE.MeshStandardMaterial;
  waterfallFoam: THREE.MeshStandardMaterial;
  bambooCulm: THREE.MeshStandardMaterial;
  charredBamboo: THREE.MeshStandardMaterial;
  hempRope: THREE.MeshStandardMaterial;
  shidePaper: THREE.MeshStandardMaterial;
  cushionRed: THREE.MeshStandardMaterial;
  wagasaRed: THREE.MeshStandardMaterial;
  wagasaGold: THREE.MeshStandardMaterial;
  wisteriaBlossom: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  tatami: THREE.MeshStandardMaterial;
  cord: THREE.MeshStandardMaterial;
  reedGreen: THREE.MeshStandardMaterial;
  irisPurple: THREE.MeshStandardMaterial;
}

/**
 * Generates a tileable engraved granite calligraphy texture for memorial steles (Sekihi)
 * and Torii gakuzuka plaques.
 */
function createInscribedSteleTexture(size = 256): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  const strokes: Array<{ x: number; y0: number; y1: number; w: number; cross?: number }> = [
    { x: 0.50, y0: 0.14, y1: 0.22, w: 0.045, cross: 0.12 },
    { x: 0.50, y0: 0.27, y1: 0.36, w: 0.040, cross: 0.10 },
    { x: 0.50, y0: 0.41, y1: 0.50, w: 0.045, cross: 0.13 },
    { x: 0.50, y0: 0.55, y1: 0.64, w: 0.040, cross: 0.11 },
    { x: 0.50, y0: 0.69, y1: 0.80, w: 0.042, cross: 0.12 },
    { x: 0.28, y0: 0.22, y1: 0.72, w: 0.028 },
    { x: 0.72, y0: 0.22, y1: 0.72, w: 0.028 },
  ];

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const grain =
        Math.sin(u * 90.0 + v * 17.0) * 6.0 +
        Math.cos(v * 110.0 - u * 23.0) * 5.0;
      let r = 56 + grain;
      let g = 54 + grain;
      let b = 50 + grain;

      const inBorder =
        (Math.abs(u - 0.12) < 0.022 || Math.abs(u - 0.88) < 0.022) && v > 0.08 && v < 0.92;
      const inTopBot =
        (Math.abs(v - 0.08) < 0.018 || Math.abs(v - 0.92) < 0.018) && u > 0.10 && u < 0.90;
      if (inBorder || inTopBot) {
        r = 186;
        g = 162;
        b = 104;
      }

      for (const st of strokes) {
        const vertHit =
          v >= st.y0 &&
          v <= st.y1 &&
          Math.abs(u - st.x + Math.sin(v * 35.0) * 0.008) < st.w * 0.5;
        const midY = (st.y0 + st.y1) * 0.5;
        const crossHit =
          st.cross !== undefined &&
          Math.abs(v - midY) < 0.016 &&
          Math.abs(u - st.x) < st.cross;
        if (vertHit || crossHit) {
          r = 228;
          g = 196;
          b = 112;
        }
      }

      const idx = (py * size + px) * 4;
      buf[idx] = Math.max(0, Math.min(255, r | 0));
      buf[idx + 1] = Math.max(0, Math.min(255, g | 0));
      buf[idx + 2] = Math.max(0, Math.min(255, b | 0));
      buf[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless natural weathered craggy granite + moss patina texture (ZERO brick lines!)
 * for shoreline boulders, island rocks, waterfall cliffs, and sculpted Jizō statues.
 */
function createNaturalMossyGraniteTexture(size = 256): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const a1 = Math.sin(u * Math.PI * 6.0 + Math.cos(v * Math.PI * 4.0) * 1.4);
      const a2 = Math.cos(v * Math.PI * 10.0 - Math.sin(u * Math.PI * 8.0) * 1.2);
      const fine = Math.sin(u * 97.0 + v * 53.0) * Math.cos(v * 89.0 - u * 41.0);
      const speck = Math.sin(u * 211.0 + v * 197.0) * 12.0;
      const crack = Math.pow(Math.abs(Math.sin((u * 3.0 + v * 2.0 + a1 * 0.25) * Math.PI)), 18.0);
      const mossPatch = Math.max(0, Math.min(1, (a1 * 0.5 + a2 * 0.5 + 0.15) * 0.85));

      let r = 112 + fine * 18 + speck - crack * 44;
      let g = 114 + fine * 18 + speck - crack * 42;
      let b = 108 + fine * 16 + speck - crack * 38;

      // Blend rich organic Kyoto moss & lichen mottling
      r = r * (1.0 - mossPatch * 0.42) + 56 * (mossPatch * 0.42);
      g = g * (1.0 - mossPatch * 0.42) + 88 * (mossPatch * 0.42);
      b = b * (1.0 - mossPatch * 0.42) + 46 * (mossPatch * 0.42);

      const idx = (py * size + px) * 4;
      buf[idx] = Math.max(0, Math.min(255, r | 0));
      buf[idx + 1] = Math.max(0, Math.min(255, g | 0));
      buf[idx + 2] = Math.max(0, Math.min(255, b | 0));
      buf[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an organic velvety Kyoto moss & damp earth floor texture for the Hero Sakura Island.
 */
function createMossyEarthTexture(size = 256): THREE.DataTexture {
  const buf = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const n1 = Math.sin(u * Math.PI * 8.0 + Math.sin(v * Math.PI * 6.0));
      const n2 = Math.cos(v * Math.PI * 14.0 + Math.cos(u * Math.PI * 10.0));
      const grain = Math.sin(u * 137.0 + v * 113.0) * 10.0;
      const earthMix = Math.max(0, Math.min(1, 0.5 + 0.38 * n1 + 0.22 * n2));

      const r = 46 + earthMix * 32 + grain * 0.7;
      const g = 86 + earthMix * 26 + grain;
      const b = 38 + earthMix * 16 + grain * 0.5;

      const idx = (py * size + px) * 4;
      buf[idx] = Math.max(0, Math.min(255, r | 0));
      buf[idx + 1] = Math.max(0, Math.min(255, g | 0));
      buf[idx + 2] = Math.max(0, Math.min(255, b | 0));
      buf[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function applyBacklitSubsurface(mat: THREE.MeshStandardMaterial, sssHex = '#ffc4d8', strength = 0.42): void {
  mat.customProgramCacheKey = () => `sakura-sss-${sssHex}-${strength}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: new THREE.Color(sssHex) };
    shader.uniforms.uSssSunDir = { value: new THREE.Vector3(-0.42, 0.25, -0.87).normalize() };
    shader.uniforms.uSssStrength = { value: strength };
    shader.fragmentShader =
      `uniform vec3 uSssColor;\nuniform vec3 uSssSunDir;\nuniform float uSssStrength;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 sssView = normalize(vViewPosition);
        vec3 sssSun = normalize((viewMatrix * vec4(uSssSunDir, 0.0)).xyz);
        float sssBack = pow(clamp(dot(sssView, -sssSun), 0.0, 1.0), 2.4);
        float sssWrap = clamp(dot(normal, sssSun) * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor.rgb += diffuseColor.rgb * uSssColor * (sssBack * 0.72 + sssWrap * 0.28) * uSssStrength;
        #include <dithering_fragment>
        `,
      );
  };
}

function createHeroMaterials(ctx: WindChimeBuilderContext): HeroMaterials {
  const { texPack, stonePbr, roofPbr, timberPbr } = ctx;
  const texDim = ctx.headless ? 64 : 256;
  const steleTex = createInscribedSteleTexture(texDim);
  const naturalBoulderTex = createNaturalMossyGraniteTexture(texDim);
  const mossyEarthTex = createMossyEarthTexture(texDim);

  const sakuraBlossom = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: texPack.sakuraBlossomSpray,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    emissive: '#3e1a26',
    emissiveIntensity: 0.14,
    roughness: 0.62,
  });
  applyBacklitSubsurface(sakuraBlossom, '#ffccd9', 0.48);

  return {
    sakuraBark: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texPack.sakuraBark.map,
      normalMap: texPack.sakuraBark.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: texPack.sakuraBark.roughnessMap,
      roughness: 0.92,
      vertexColors: true,
    }),
    sakuraBlossom,
    granite: new THREE.MeshStandardMaterial({
      color: '#ccc6bc',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.86,
    }),
    mossyStone: new THREE.MeshStandardMaterial({
      color: '#a6ae9c',
      map: naturalBoulderTex,
      bumpMap: naturalBoulderTex,
      bumpScale: 0.045,
      roughness: 0.92,
    }),
    darkBasalt: new THREE.MeshStandardMaterial({
      color: '#2c2e30',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughness: 0.84,
    }),
    inscribedFace: new THREE.MeshStandardMaterial({
      map: steleTex,
      normalMap: stonePbr.normalMap,
      roughness: 0.72,
    }),
    cedarWood: new THREE.MeshStandardMaterial({
      color: '#a87c5a',
      map: texPack.lacquerWood.map,
      normalMap: texPack.lacquerWood.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: texPack.lacquerWood.roughnessMap,
      roughness: 0.44,
    }),
    darkTimber: new THREE.MeshStandardMaterial({
      color: '#3c2316',
      map: texPack.lacquerWood.map,
      normalMap: texPack.lacquerWood.normalMap,
      roughness: 0.56,
    }),
    vermilion: new THREE.MeshStandardMaterial({
      color: '#b82c20',
      normalMap: timberPbr.normalMap,
      roughness: 0.44,
    }),
    darkRoof: new THREE.MeshStandardMaterial({
      color: '#2f3b4a',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.56,
      side: THREE.DoubleSide,
    }),
    bronzeBell: new THREE.MeshStandardMaterial({
      color: '#4e4838',
      bumpMap: texPack.bronzePagoda.bumpMap,
      bumpScale: 0.032,
      roughnessMap: texPack.bronzePagoda.roughnessMap,
      metalness: 0.82,
      roughness: 0.3,
      envMapIntensity: 1.35,
    }),
    goldAccent: new THREE.MeshStandardMaterial({
      color: '#ecc65c',
      metalness: 0.88,
      roughness: 0.2,
      envMapIntensity: 1.45,
    }),
    shojiGlow: new THREE.MeshStandardMaterial({
      color: '#fff0cc',
      emissive: '#ffb248',
      emissiveIntensity: 0.65,
      roughness: 0.5,
    }),
    lanternGlow: new THREE.MeshStandardMaterial({
      color: '#fff2cf',
      emissive: '#ff9e32',
      emissiveIntensity: 1.45,
      roughness: 0.34,
    }),
    chochinRedGlow: new THREE.MeshStandardMaterial({
      color: '#eb442c',
      emissive: '#ff5a22',
      emissiveIntensity: 1.25,
      roughness: 0.42,
    }),
    moss: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: mossyEarthTex,
      bumpMap: mossyEarthTex,
      bumpScale: 0.035,
      roughness: 0.94,
    }),
    waterBasin: new THREE.MeshStandardMaterial({
      color: '#42a2a4',
      metalness: 0.26,
      roughness: 0.08,
      transparent: true,
      opacity: 0.84,
    }),
    waterfallFoam: new THREE.MeshStandardMaterial({
      color: '#e8fafc',
      emissive: '#8ad8dc',
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.72,
      roughness: 0.25,
      side: THREE.DoubleSide,
    }),
    bambooCulm: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texPack.bambooCulm.map,
      bumpMap: texPack.bambooCulm.bumpMap,
      bumpScale: 0.022,
      roughnessMap: texPack.bambooCulm.roughnessMap,
      roughness: 0.36,
    }),
    charredBamboo: new THREE.MeshStandardMaterial({
      color: '#a87d56',
      map: texPack.charredBamboo.map,
      bumpMap: texPack.charredBamboo.bumpMap,
      bumpScale: 0.026,
      roughnessMap: texPack.charredBamboo.roughnessMap,
      roughness: 0.38,
    }),
    hempRope: new THREE.MeshStandardMaterial({
      color: '#cbb278',
      roughness: 0.92,
    }),
    shidePaper: new THREE.MeshStandardMaterial({
      color: '#fcfaf5',
      emissive: '#fff4e0',
      emissiveIntensity: 0.1,
      roughness: 0.6,
      side: THREE.DoubleSide,
    }),
    cushionRed: new THREE.MeshStandardMaterial({
      color: '#b82c26',
      bumpMap: texPack.wagasaRed.bumpMap,
      bumpScale: 0.018,
      roughness: 0.80,
    }),
    wagasaRed: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texPack.wagasaRed.map,
      bumpMap: texPack.wagasaRed.bumpMap,
      bumpScale: 0.036,
      roughnessMap: texPack.wagasaRed.roughnessMap,
      emissive: '#58120c',
      emissiveIntensity: 0.16,
      roughness: 0.48,
      side: THREE.DoubleSide,
    }),
    wagasaGold: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texPack.wagasaGold.map,
      bumpMap: texPack.wagasaGold.bumpMap,
      bumpScale: 0.036,
      roughnessMap: texPack.wagasaGold.roughnessMap,
      emissive: '#6e450c',
      emissiveIntensity: 0.16,
      roughness: 0.48,
      side: THREE.DoubleSide,
    }),
    wisteriaBlossom: new THREE.MeshStandardMaterial({
      color: '#e6ccf8',
      map: texPack.sakuraBlossomSpray,
      alphaTest: 0.24,
      emissive: '#4d2b66',
      emissiveIntensity: 0.20,
      roughness: 0.60,
      side: THREE.DoubleSide,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: texPack.contactShadowDisc,
      transparent: true,
      depthWrite: false,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    tatami: new THREE.MeshStandardMaterial({ color: '#c4ba84', roughness: 0.88 }),
    cord: new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.68 }),
    reedGreen: new THREE.MeshStandardMaterial({ color: '#45763a', roughness: 0.8, side: THREE.DoubleSide }),
    irisPurple: new THREE.MeshStandardMaterial({ color: '#7b4cc2', roughness: 0.65, side: THREE.DoubleSide }),
  };
}

/**
 * Sweeps a smoothly tapering, organically fluted bark tube along a CatmullRomCurve3.
 */
function createTaperedBarkTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  rStart: number,
  rEnd: number,
  radialSegs: number,
  fluteAmp = 0.0,
  fluteFreq = 5,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const cols = radialSegs + 1;
  const rows = tubularSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = rStart + (rEnd - rStart) * t;
    const fluteFalloff = (1.0 - t) * fluteAmp;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const flute =
        fluteFalloff > 0
          ? Math.sin(theta * fluteFreq + t * 4.2) * fluteFalloff +
            Math.cos(theta * (fluteFreq + 2) - t * 2.8) * fluteFalloff * 0.45
          : 0;
      const r = Math.max(0.01, baseR + flute);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      v.copy(pt)
        .addScaledVector(N, cosT * r)
        .addScaledVector(B, sinT * r);

      const idx = i * cols + j;
      positions[idx * 3] = v.x;
      positions[idx * 3 + 1] = v.y;
      positions[idx * 3 + 2] = v.z;
      uvs[idx * 2] = u * 2.2;
      uvs[idx * 2 + 1] = t * 5.0;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic 5-part Japanese Stone Tōrō Lantern (Kiso, Sao, Chūdai, pierced Hibukuro, Kasa + Hōju)
 * grounded on a dark weathered basalt contact plinth (no bright green pads).
 */
function appendToroLanternParts(
  stoneParts: THREE.BufferGeometry[],
  basaltParts: THREE.BufferGeometry[],
  glowMeshes: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }>,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
): void {
  const s = scale;
  const contactSlab = new THREE.CylinderGeometry(0.54 * s, 0.63 * s, 0.10 * s, 6);
  contactSlab.translate(x, y + 0.04 * s, z);
  basaltParts.push(contactSlab);

  const plinth = new THREE.CylinderGeometry(0.42 * s, 0.50 * s, 0.22 * s, 6);
  plinth.translate(x, y + 0.16 * s, z);
  const shaft = new THREE.CylinderGeometry(0.17 * s, 0.22 * s, 1.18 * s, 6);
  shaft.translate(x, y + 0.85 * s, z);
  const middle = new THREE.CylinderGeometry(0.44 * s, 0.28 * s, 0.18 * s, 6);
  middle.translate(x, y + 1.52 * s, z);

  for (const mx of [-0.18 * s, 0.18 * s]) {
    for (const mz of [-0.18 * s, 0.18 * s]) {
      const mullion = new THREE.BoxGeometry(0.085 * s, 0.44 * s, 0.085 * s);
      mullion.translate(x + mx, y + 1.82 * s, z + mz);
      stoneParts.push(mullion);
    }
  }

  const kasa = new THREE.ConeGeometry(0.68 * s, 0.44 * s, 6);
  kasa.translate(x, y + 2.24 * s, z);
  const hoju = new THREE.SphereGeometry(0.10 * s, 8, 6);
  hoju.scale(1, 1.35, 1);
  hoju.translate(x, y + 2.52 * s, z);

  stoneParts.push(plinth, shaft, middle, kasa, hoju);
  glowMeshes.push({ x, y: y + 1.82 * s, z, sx: 0.30 * s, sy: 0.34 * s, sz: 0.30 * s });
}

/**
 * Carved Japanese granite sanctuary column (Ishi-bashira) with lotus plinth, chamfered shaft,
 * relief bands, Masu capital, Kasagi cap, and bronze Giboshi finial.
 */
function appendCarvedGranitePillarParts(
  graniteParts: THREE.BufferGeometry[],
  goldParts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  height = 4.4,
  radius = 0.36,
): void {
  const plinth1 = new THREE.BoxGeometry(radius * 3.4, 0.32, radius * 3.4);
  plinth1.translate(x, y + 0.16, z);
  const plinth2 = new THREE.CylinderGeometry(radius * 1.45, radius * 1.65, 0.28, 8);
  plinth2.translate(x, y + 0.46, z);
  const lotusCollar = new THREE.CylinderGeometry(radius * 1.15, radius * 1.42, 0.20, 8);
  lotusCollar.translate(x, y + 0.70, z);

  const shaftH = height - 1.35;
  const shaft = new THREE.CylinderGeometry(radius * 0.88, radius, shaftH, 8);
  shaft.translate(x, y + 0.80 + shaftH * 0.5, z);

  for (const frac of [0.22, 0.82]) {
    const band = new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, 0.12, 8);
    band.translate(x, y + 0.80 + shaftH * frac, z);
    graniteParts.push(band);
  }

  const capital = new THREE.BoxGeometry(radius * 2.55, 0.26, radius * 2.55);
  capital.translate(x, y + height - 0.42, z);
  const capRoof = new THREE.ConeGeometry(radius * 2.35, 0.42, 4);
  capRoof.rotateY(Math.PI / 4);
  capRoof.translate(x, y + height - 0.08, z);

  const giboshiBase = new THREE.CylinderGeometry(radius * 0.46, radius * 0.55, 0.12, 8);
  giboshiBase.translate(x, y + height + 0.18, z);
  const giboshiOrb = new THREE.SphereGeometry(radius * 0.42, 10, 8);
  giboshiOrb.scale(1, 1.35, 1);
  giboshiOrb.translate(x, y + height + 0.36, z);

  graniteParts.push(plinth1, plinth2, lotusCollar, shaft, capital, capRoof);
  goldParts.push(giboshiBase, giboshiOrb);
}

/**
 * Carved granite memorial stele (Sekihi) with pedestal, pitched cap, and gold-incised calligraphy tablet.
 */
function buildInscribedStele(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
): THREE.Group {
  const stele = new THREE.Group();
  stele.position.set(x, y, z);
  stele.rotation.y = rotY;

  const base1 = new THREE.BoxGeometry(1.55, 0.28, 0.88);
  base1.translate(0, 0.14, 0);
  const base2 = new THREE.BoxGeometry(1.25, 0.24, 0.68);
  base2.translate(0, 0.40, 0);
  const body = new THREE.BoxGeometry(0.98, 1.95, 0.34);
  body.translate(0, 1.48, 0);
  const cap = new THREE.ConeGeometry(0.95, 0.38, 4);
  cap.rotateY(Math.PI / 4);
  cap.scale(1.12, 1.0, 0.62);
  cap.translate(0, 2.64, 0);

  stele.add(new THREE.Mesh(ctx.mergeNormalizedParts([base1, base2, body, cap], true), mats.granite));

  const frontPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.62), mats.inscribedFace);
  frontPlaque.position.set(0, 1.48, 0.176);
  const backPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.62), mats.inscribedFace);
  backPlaque.position.set(0, 1.48, -0.176);
  backPlaque.rotation.y = Math.PI;
  stele.add(frontPlaque, backPlaque);

  return stele;
}

/**
 * Builds a Tsukubai bamboo water basin with flowing kakei spout, wooden ladle, and Shishi-odoshi rocker.
 */
function buildTsukubaiWithShishiOdoshi(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
  shishiPivots: THREE.Object3D[],
): THREE.Group {
  const tsukubai = new THREE.Group();
  tsukubai.name = 'HeroTsukubaiShishiOdoshi';
  tsukubai.position.set(x, y, z);
  tsukubai.rotation.y = rotY;

  const bed = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.48, 0.12, 16), mats.moss);
  bed.position.y = 0.06;
  tsukubai.add(bed);

  const rockParts: THREE.BufferGeometry[] = [];
  const mossParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 1.05 + (i % 2) * 0.14;
    const rock = createSculptedRockGeometry(310 + i * 17, 0.28, 0.16, 0.24, 1);
    rock.rotateY(a);
    rock.translate(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    rockParts.push(rock);
    if (i % 2 === 0) {
      const tuft = new THREE.SphereGeometry(0.24, 7, 5);
      tuft.scale(1.25, 0.36, 1.1);
      tuft.translate(Math.cos(a + 0.22) * 0.78, 0.14, Math.sin(a + 0.22) * 0.78);
      mossParts.push(tuft);
    }
  }
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts(rockParts, true), mats.mossyStone));
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts(mossParts, true), mats.moss));

  const basinProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.54, 0.62),
    new THREE.Vector2(0.46, 0.68),
    new THREE.Vector2(0.36, 0.68),
    new THREE.Vector2(0.32, 0.44),
    new THREE.Vector2(0.01, 0.42),
  ];
  const basinMesh = new THREE.Mesh(new THREE.LatheGeometry(basinProfile, 18), mats.granite);
  basinMesh.position.y = 0.08;
  tsukubai.add(basinMesh);

  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(0.35, 18), mats.waterBasin);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = 0.66;
  tsukubai.add(waterSurface);

  // Flowing water trickle from kakei spout into basin
  const trickle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.26, 6), mats.waterfallFoam);
  trickle.position.set(-0.10, 0.76, -0.04);
  tsukubai.add(trickle);

  // Bamboo kakei standpipe, spout & twin shishi-odoshi support stakes
  const standPipe = new THREE.CylinderGeometry(0.045, 0.052, 0.96, 10);
  standPipe.translate(-0.56, 0.54, -0.25);
  const spout = new THREE.CylinderGeometry(0.032, 0.034, 0.54, 10);
  spout.rotateZ(-Math.PI / 2 - 0.14);
  spout.rotateY(-0.38);
  spout.translate(-0.34, 0.90, -0.16);

  const stakeL = new THREE.CylinderGeometry(0.025, 0.028, 0.56, 7);
  stakeL.translate(0.68, 0.34, -0.34);
  const stakeR = new THREE.CylinderGeometry(0.025, 0.028, 0.56, 7);
  stakeR.translate(0.68, 0.34, -0.14);
  const axle = new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6);
  axle.rotateX(Math.PI / 2);
  axle.translate(0.68, 0.56, -0.24);
  tsukubai.add(
    new THREE.Mesh(ctx.mergeNormalizedParts([standPipe, spout, stakeL, stakeR, axle], true), mats.bambooCulm),
  );

  // Shishi-odoshi bamboo rocker tube
  const rockerPivot = new THREE.Group();
  rockerPivot.position.set(0.68, 0.56, -0.24);
  const rockerTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.042, 0.78, 9),
    mats.bambooCulm,
  );
  rockerTube.rotation.z = Math.PI / 2 + 0.18;
  rockerPivot.add(rockerTube);
  tsukubai.add(rockerPivot);
  shishiPivots.push(rockerPivot);

  // Resting wooden ladle (Hishaku)
  const ladleHandle = new THREE.CylinderGeometry(0.012, 0.014, 0.65, 6);
  ladleHandle.rotateZ(Math.PI / 2);
  ladleHandle.rotateY(0.45);
  ladleHandle.translate(0.18, 0.78, 0.08);
  const ladleCup = new THREE.CylinderGeometry(0.048, 0.042, 0.075, 10);
  ladleCup.translate(-0.08, 0.78, -0.04);
  tsukubai.add(new THREE.Mesh(ctx.mergeNormalizedParts([ladleHandle, ladleCup], true), mats.cedarWood));

  return tsukubai;
}

/**
 * Builds Landmark (1): Monumental 30m-tall, 39m-crown-spread Ancient Hero Sakura Tree
 * (`AncientHeroSakuraSanctuaryGrounds`) grounded on the sculpted central koi pond island `(0, 0, -24)`,
 * featuring:
 * - Mossy central boulder island + low bamboo/stone border + warm upward spotlight cones
 * - 9 flared buttress roots gripping mossy boulders + twisted fluted trunk + sacred shimenawa rope & white shide
 * - 4 wooden tsue prop crutches supporting long eye-level weeping boughs
 * - 4 branching levels (trunk -> 7 primary -> 21 secondary -> 48 tertiary -> outer twigs)
 * - Layered 3-tone blossom clusters (snow-white, sakura pink, deep rose heart — ZERO solid spheres)
 * - 144 branch-attached Furin wind chimes with cords & tanzaku + 6 hero close-up Furin chimes
 * - Radial 650-petal fallen blossom carpet
 */
function buildMonumentalHeroSakuraIsland(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
  shishiPivots: THREE.Object3D[],
  wishAnchors: THREE.Vector3[],
): { group: THREE.Group; uplightGroup: THREE.Group } {
  const { texPack } = ctx;
  const rand = ctx.createRng(ctx.seed + 2026);
  const group = new THREE.Group();
  group.name = 'AncientHeroSakuraSanctuaryGrounds';

  const treeX = 0;
  const treeZ = -24;
  const islandTopY = ctx.waterLevel + 1.32;

  const applyBarkMossVertexColors = (geo: THREE.BufferGeometry, minY: number, maxY: number): void => {
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const hT = Math.max(0, Math.min(1, (vy - minY) / Math.max(0.1, maxY - minY)));
      const mossNoise = 0.5 + 0.5 * Math.sin(vx * 2.4 + vz * 2.1 + vy * 1.3);
      const mossWeight = (1.0 - hT) * (0.55 + 0.45 * mossNoise);
      colors[i * 3] = 1.0 * (1.0 - mossWeight) + 0.34 * mossWeight;
      colors[i * 3 + 1] = 1.0 * (1.0 - mossWeight) + 0.52 * mossWeight;
      colors[i * 3 + 2] = 1.0 * (1.0 - mossWeight) + 0.28 * mossWeight;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };

  // 1. Sculpted Organic-Contour Central Pond Island (dissolves circular disc edge!)
  const islandGroup = new THREE.Group();
  islandGroup.name = 'HeroSakuraCentralIsland';

  const getIslandContourR = (ang: number): number =>
    10.4 + 0.95 * Math.sin(ang * 3.0 + 0.4) + 0.55 * Math.cos(ang * 5.0 - 1.1);

  const getIslandSurfaceY = (r: number, ang = 0): number => {
    const edgeR = getIslandContourR(ang);
    const t = Math.min(1, r / edgeR);
    return islandTopY + (1.0 - t * t) * 0.44 - Math.pow(t, 4.0) * 0.32;
  };

  // Submerged & shoreline irregular rocky base
  const baseGeo = new THREE.CylinderGeometry(10.0, 12.8, 3.2, 36, 3);
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const contourScale = getIslandContourR(ang) / 10.4;
    const rockNoise = 1.0 + 0.08 * Math.sin(ang * 7.0 + vy * 1.4);
    bPos.setX(i, vx * contourScale * rockNoise);
    bPos.setZ(i, vz * contourScale * rockNoise);
  }
  baseGeo.computeVertexNormals();
  const islandBase = new THREE.Mesh(baseGeo, mats.mossyStone);
  islandBase.position.set(treeX, islandTopY - 1.68, treeZ);
  islandBase.receiveShadow = !ctx.headless;
  islandGroup.add(islandBase);

  // Organic lobed mossy earth mound tapering gracefully down into boulder ledges
  const moundGeo = new THREE.CylinderGeometry(10.2, 11.4, 0.55, 42, 6);
  const mPos = moundGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const vx = mPos.getX(i);
    const vy = mPos.getY(i);
    const vz = mPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const contourScale = getIslandContourR(ang) / 10.4;
    const sx = vx * contourScale;
    const sz = vz * contourScale;
    const r = Math.hypot(sx, sz);
    mPos.setX(i, sx);
    mPos.setZ(i, sz);
    if (vy > 0) {
      const bump = Math.sin(sx * 0.85 + sz * 0.65) * 0.07 + Math.cos(sx * 1.5 - sz * 1.2) * 0.045;
      mPos.setY(i, getIslandSurfaceY(r, ang) - islandTopY + bump);
    } else {
      mPos.setY(i, -0.58);
    }
  }
  moundGeo.computeVertexNormals();
  const islandCrown = new THREE.Mesh(moundGeo, mats.moss);
  islandCrown.position.set(treeX, islandTopY, treeZ);
  islandCrown.receiveShadow = !ctx.headless;
  islandGroup.add(islandCrown);

  // 42 Sculpted mossy boulder ledges dissolving the shoreline & cradling roots
  const islandBoulderParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 42; b++) {
    const a = (b / 42) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const isInner = b % 4 === 0;
    const contourR = getIslandContourR(a);
    const r = isInner ? 2.6 + rand() * 1.6 : contourR - 0.9 + rand() * 1.85;
    const bx = treeX + Math.cos(a) * r;
    const bz = treeZ + Math.sin(a) * r;
    // Leave south bridge landing clear
    if (!isInner && bz > treeZ + 6.8 && Math.abs(bx - treeX) < 3.4) continue;
    const rock = createSculptedRockGeometry(
      700 + b * 23,
      isInner ? 0.85 + rand() * 0.5 : 1.15 + rand() * 1.05,
      isInner ? 0.55 + rand() * 0.35 : 0.62 + rand() * 0.58,
      isInner ? 0.8 + rand() * 0.45 : 1.05 + rand() * 0.95,
      2,
    );
    rock.rotateY(rand() * Math.PI * 2);
    rock.translate(bx, isInner ? islandTopY + 0.24 : ctx.waterLevel + 0.34 + (b % 3) * 0.16, bz);
    islandBoulderParts.push(rock);
  }
  const islandBouldersMesh = new THREE.Mesh(
    ctx.mergeNormalizedParts(islandBoulderParts, true),
    mats.mossyStone,
  );
  islandBouldersMesh.receiveShadow = !ctx.headless;
  islandGroup.add(islandBouldersMesh);

  // Overhanging island edge grass & fern tufts spilling softly over the boulder ledges
  const islandTuftGeo = ctx.createBotanicalCanopyCardClusterGeometry(1.55, 0.72, 0.24);
  const islandTuftMat = new THREE.MeshStandardMaterial({
    color: '#4f853c',
    map: texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });
  const islandTuftInst = new THREE.InstancedMesh(islandTuftGeo, islandTuftMat, 56);
  islandTuftInst.name = 'HeroIslandEdgeGrassTufts';
  const tuftDummy = new THREE.Object3D();
  let tPlaced = 0;
  for (let t = 0; t < 72 && tPlaced < 56; t++) {
    const a = (t / 72) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const contourR = getIslandContourR(a);
    const rad = contourR - 1.3 + rand() * 1.25;
    const tx = treeX + Math.cos(a) * rad;
    const tz = treeZ + Math.sin(a) * rad;
    if (tz > treeZ + 6.5 && Math.abs(tx - treeX) < 3.6) continue;
    tuftDummy.position.set(tx, getIslandSurfaceY(rad, a) - 0.06, tz);
    tuftDummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    tuftDummy.scale.setScalar(0.75 + rand() * 0.55);
    tuftDummy.updateMatrix();
    islandTuftInst.setMatrixAt(tPlaced++, tuftDummy.matrix);
  }
  islandTuftInst.count = tPlaced;
  islandTuftInst.matrixAutoUpdate = false;
  islandTuftInst.instanceMatrix.needsUpdate = true;
  islandGroup.add(islandTuftInst);

  // Low woven Kyoto bamboo border fence (Takegaki) around root zone (leaving South bridge entry open)
  const fenceParts: THREE.BufferGeometry[] = [];
  const fenceCount = 24;
  const fenceR = 6.4;
  for (let f = 0; f < fenceCount; f++) {
    const a = (f / fenceCount) * Math.PI * 2;
    // Leave wide south entry opening (z > treeZ + 4.5, |x| < 2.8) for Taiko-bashi bridge walkway
    const fx = treeX + Math.cos(a) * fenceR;
    const fz = treeZ + Math.sin(a) * fenceR;
    if (fz > treeZ + 4.0 && Math.abs(fx - treeX) < 3.0) continue;

    const post = new THREE.CylinderGeometry(0.055, 0.065, 0.92, 7);
    post.translate(fx, islandTopY + 0.42, fz);
    fenceParts.push(post);

    const nextA = ((f + 1) / fenceCount) * Math.PI * 2;
    const nfx = treeX + Math.cos(nextA) * fenceR;
    const nfz = treeZ + Math.sin(nextA) * fenceR;
    if (nfz > treeZ + 4.0 && Math.abs(nfx - treeX) < 3.0) continue;

    const segLen = Math.hypot(nfx - fx, nfz - fz);
    const mx = (fx + nfx) * 0.5;
    const mz = (fz + nfz) * 0.5;
    const ang = Math.atan2(nfx - fx, nfz - fz);
    for (const ry of [0.30, 0.68]) {
      const rail = new THREE.CylinderGeometry(0.036, 0.036, segLen, 6);
      rail.rotateX(Math.PI / 2);
      rail.rotateY(ang);
      rail.translate(mx, islandTopY + ry, mz);
      fenceParts.push(rail);
    }
  }
  islandGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(fenceParts, true), mats.bambooCulm));
  group.add(islandGroup);

  // 2. Monumental 30m-tall, 39m-spread Twisted Ancient Hero Sakura Tree (4+ Branching Levels)
  const treeGroup = new THREE.Group();
  treeGroup.name = 'MonumentalHeroSakuraTree';
  const woodParts: THREE.BufferGeometry[] = [];
  const rootY = islandTopY + 0.15;

  // Level 0a: 9 massive gnarled buttress roots radiating & gripping mossy boulders
  for (let r = 0; r < 9; r++) {
    const a = (r / 9) * Math.PI * 2 + 0.15;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(treeX + Math.cos(a) * 0.85, rootY + 2.4, treeZ + Math.sin(a) * 0.85),
      new THREE.Vector3(treeX + Math.cos(a + 0.14) * 2.15, rootY + 1.05, treeZ + Math.sin(a + 0.14) * 2.15),
      new THREE.Vector3(treeX + Math.cos(a - 0.08) * 3.85, rootY + 0.25, treeZ + Math.sin(a - 0.08) * 3.85),
      new THREE.Vector3(treeX + Math.cos(a + 0.04) * 5.2, rootY - 0.22, treeZ + Math.sin(a + 0.04) * 5.2),
    ]);
    woodParts.push(createTaperedBarkTubeGeometry(rootCurve, 14, 0.62, 0.12, 8, 0.06, 4));
  }

  // Level 0b: Monumental twisted fluted ancient trunk rising to y ≈ 11.2m
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(treeX, rootY - 0.2, treeZ),
    new THREE.Vector3(treeX - 0.35, rootY + 3.0, treeZ + 0.30),
    new THREE.Vector3(treeX + 0.42, rootY + 6.4, treeZ - 0.25),
    new THREE.Vector3(treeX + 0.15, rootY + 9.6, treeZ - 0.10),
    new THREE.Vector3(treeX - 0.18, rootY + 11.8, treeZ + 0.15),
  ]);
  woodParts.push(createTaperedBarkTubeGeometry(trunkCurve, 26, 1.55, 0.82, 16, 0.16, 7));

  // Sacred coiled Shimenawa hemp rope & 5 white Shide zigzag paper streamers around trunk (y ≈ 3.8m)
  const shimeCenter = trunkCurve.getPointAt(0.32);
  const shimeGroup = new THREE.Group();
  shimeGroup.name = 'HeroSakuraShimenawa';
  const ropeParts: THREE.BufferGeometry[] = [];
  for (let strand = 0; strand < 2; strand++) {
    const torus = new THREE.TorusGeometry(1.42, 0.13, 8, 28);
    torus.rotateX(Math.PI / 2 + (strand === 0 ? 0.05 : -0.05));
    torus.translate(shimeCenter.x, shimeCenter.y + strand * 0.16, shimeCenter.z);
    ropeParts.push(torus);
  }
  shimeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(ropeParts, true), mats.hempRope));

  const shideParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const sa = (s / 5) * Math.PI * 2 + 0.35;
    const sx = shimeCenter.x + Math.cos(sa) * 1.52;
    const sz = shimeCenter.z + Math.sin(sa) * 1.52;
    for (let zf = 0; zf < 3; zf++) {
      const seg = new THREE.PlaneGeometry(0.18, 0.22);
      seg.rotateZ(zf % 2 === 0 ? 0.38 : -0.38);
      seg.rotateY(-sa + Math.PI / 2);
      seg.translate(
        sx + Math.cos(sa) * 0.04,
        shimeCenter.y - 0.18 - zf * 0.19,
        sz + Math.sin(sa) * 0.04,
      );
      shideParts.push(seg);
    }
  }
  shimeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(shideParts, true), mats.shidePaper));
  treeGroup.add(shimeGroup);

  // Level 1 -> Level 2 -> Level 3 -> Level 4 Multi-Tier Spreading & Weeping Limbs (Height ~30m, Crown Span ~39m!)
  const blossomAnchors: Array<{ pos: THREE.Vector3; scale: number; tone: number }> = [];
  const branchChimeAnchors: Array<{ pos: THREE.Vector3; dropLen: number }> = [];
  const tsueParts: THREE.BufferGeometry[] = [];
  const tsueStoneParts: THREE.BufferGeometry[] = [];

  const primaryCount = 7;
  for (let p = 0; p < primaryCount; p++) {
    const az = (p / primaryCount) * Math.PI * 2 + 0.38;
    const isLowWeeping = p === 0 || p === 1 || p === 3 || p === 5;
    const startT = 0.58 + (p % 3) * 0.14;
    const pStart = trunkCurve.getPointAt(startT);

    // Primary limb reaches r = 10..15m, height = 16..24m (or arches outward & dips for low weeping limbs)
    const reach1 = isLowWeeping ? 14.5 : 12.2 + (p % 2) * 2.2;
    const peakY = isLowWeeping ? rootY + 11.2 : rootY + 19.5 + (p % 3) * 2.2;
    const endY = isLowWeeping ? rootY + 6.2 : rootY + 23.2 + (p % 2) * 2.6;

    const pPts = [
      pStart.clone(),
      new THREE.Vector3(
        treeX + Math.cos(az) * (reach1 * 0.38),
        (pStart.y + peakY) * 0.52,
        treeZ + Math.sin(az) * (reach1 * 0.38),
      ),
      new THREE.Vector3(
        treeX + Math.cos(az + 0.12) * (reach1 * 0.72),
        peakY,
        treeZ + Math.sin(az + 0.12) * (reach1 * 0.72),
      ),
      new THREE.Vector3(
        treeX + Math.cos(az - 0.06) * reach1,
        endY,
        treeZ + Math.sin(az - 0.06) * reach1,
      ),
    ];
    const pCurve = new THREE.CatmullRomCurve3(pPts);
    woodParts.push(createTaperedBarkTubeGeometry(pCurve, 18, 0.58, 0.22, 10, 0.04, 5));

    // Angled wooden Tsue prop crutches strictly grounded on dry island boulders (never dropping vertical rods into water!)
    if (isLowWeeping) {
      const propPt = pCurve.getPointAt(0.42);
      const distFromTree = Math.hypot(propPt.x - treeX, propPt.z - treeZ);
      if (distFromTree < 8.4) {
        const angProp = Math.atan2(propPt.z - treeZ, propPt.x - treeX);
        const groundAtProp = getIslandSurfaceY(distFromTree, angProp);
        const spreadX = -Math.sin(az) * 0.44;
        const spreadZ = Math.cos(az) * 0.44;
        const radialOutX = Math.cos(angProp) * 0.65;
        const radialOutZ = Math.sin(angProp) * 0.65;

        for (const sgn of [-1, 1]) {
          const fx = propPt.x + spreadX * sgn + radialOutX;
          const fz = propPt.z + spreadZ * sgn + radialOutZ;
          const legCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(fx, groundAtProp - 0.18, fz),
            new THREE.Vector3(
              propPt.x + spreadX * sgn * 0.35 + radialOutX * 0.45,
              (groundAtProp + propPt.y) * 0.5,
              propPt.z + spreadZ * sgn * 0.35 + radialOutZ * 0.45,
            ),
            new THREE.Vector3(propPt.x + spreadX * sgn * 0.14, propPt.y + 0.12, propPt.z + spreadZ * sgn * 0.14),
          ]);
          tsueParts.push(createTaperedBarkTubeGeometry(legCurve, 6, 0.10, 0.08, 7));

          const pad = new THREE.CylinderGeometry(0.24, 0.32, 0.32, 7);
          pad.translate(fx, groundAtProp - 0.02, fz);
          tsueStoneParts.push(pad);
        }
        const cradleBar = new THREE.BoxGeometry(0.16, 0.12, 0.92);
        cradleBar.rotateY(-az);
        cradleBar.translate(propPt.x, propPt.y - 0.10, propPt.z);
        tsueParts.push(cradleBar);
      }

      // Add low-hanging Furin chimes along the weeping primary limb
      for (let c = 0; c < 6; c++) {
        const ct = 0.36 + (c / 5) * 0.58;
        const cpt = pCurve.getPointAt(ct);
        branchChimeAnchors.push({ pos: cpt, dropLen: 0.48 + (c % 3) * 0.14 });
        if (p === 1 && c < 3) {
          wishAnchors.push(cpt.clone().add(new THREE.Vector3(0, -0.55, 0)));
        }
      }
    }

    // Level 2: 3 secondary limbs per primary limb (21 total)
    for (let s = 0; s < 3; s++) {
      const sBaseT = 0.42 + s * 0.24;
      const sStart = pCurve.getPointAt(sBaseT);
      const sAz = az + (s - 1) * 0.52 + (rand() - 0.5) * 0.18;
      const sLen = isLowWeeping ? 5.6 + rand() * 2.4 : 6.4 + rand() * 2.8;
      const sRise = isLowWeeping ? (s === 2 ? -1.4 : 2.8) : 3.2 + (s === 1 ? 2.8 : 0.8);

      const sEnd = new THREE.Vector3(
        sStart.x + Math.cos(sAz) * sLen,
        Math.max(rootY + 4.4, sStart.y + sRise),
        sStart.z + Math.sin(sAz) * sLen,
      );
      const sMid = sStart.clone().lerp(sEnd, 0.52);
      sMid.y += isLowWeeping ? 1.15 : 1.35;

      const sCurve = new THREE.CatmullRomCurve3([sStart, sMid, sEnd]);
      woodParts.push(createTaperedBarkTubeGeometry(sCurve, 10, 0.22, 0.09, 7));

      // Attach Furin chimes directly to secondary limbs
      for (let sc = 0; sc < 4; sc++) {
        const cpt = sCurve.getPointAt(0.32 + sc * 0.21);
        branchChimeAnchors.push({ pos: cpt, dropLen: 0.42 + (sc % 3) * 0.12 });
      }

      // Level 3: 2-3 tertiary branches per secondary limb (~52 total)
      const tertCount = s === 1 ? 3 : 2;
      for (let t = 0; t < tertCount; t++) {
        const tStart = sCurve.getPointAt(0.46 + (t / tertCount) * 0.48);
        const tAz = sAz + (t - (tertCount - 1) * 0.5) * 0.65;
        const tLen = 3.2 + rand() * 1.9;
        const tEnd = new THREE.Vector3(
          tStart.x + Math.cos(tAz) * tLen,
          Math.max(rootY + 4.1, tStart.y + (isLowWeeping && t === 0 ? -0.4 : 1.4 + rand() * 1.5)),
          tStart.z + Math.sin(tAz) * tLen,
        );
        const tCurve = new THREE.CatmullRomCurve3([
          tStart,
          tStart.clone().lerp(tEnd, 0.5).add(new THREE.Vector3(0, 0.55, 0)),
          tEnd,
        ]);
        woodParts.push(createTaperedBarkTubeGeometry(tCurve, 7, 0.09, 0.032, 6));

        // Level 4: 2 fine blossom twigs per tertiary branch (~104 twigs) + layered 3-tone blossom clusters
        for (let tw = 0; tw < 2; tw++) {
          const twStart = tCurve.getPointAt(0.52 + tw * 0.42);
          const twAz = tAz + (tw === 0 ? -0.45 : 0.45);
          const twEnd = new THREE.Vector3(
            twStart.x + Math.cos(twAz) * (1.8 + rand() * 0.9),
            twStart.y + (rand() - 0.35) * 1.2,
            twStart.z + Math.sin(twAz) * (1.8 + rand() * 0.9),
          );
          const twCurve = new THREE.CatmullRomCurve3([twStart, twEnd]);
          woodParts.push(createTaperedBarkTubeGeometry(twCurve, 4, 0.035, 0.015, 5));

          const pushCanopyAnchor = (pPos: THREE.Vector3, scale: number, tone: number) => {
            // Trim/raise lower frontal canopy cards along the South spawn-to-island sightline
            if (pPos.z > treeZ + 0.5 && Math.abs(pPos.x - treeX) < 10.8 && pPos.y < rootY + 9.2) {
              const lifted = pPos.clone();
              lifted.y = rootY + 9.4 + rand() * 2.2;
              lifted.x += (pPos.x >= treeX ? 1 : -1) * (2.6 + rand() * 1.8);
              blossomAnchors.push({ pos: lifted, scale: scale * 0.92, tone });
              return;
            }
            blossomAnchors.push({ pos: pPos, scale, tone });
          };

          // 3-tone blossom clusters: deep rose heart near branch interior, classic sakura pink mid, snow-white outer tips
          pushCanopyAnchor(twStart.clone(), 1.60 + rand() * 0.50, 2);
          pushCanopyAnchor(twEnd.clone(), 1.85 + rand() * 0.70, tw % 2);
          pushCanopyAnchor(
            twEnd.clone().add(new THREE.Vector3((rand() - 0.5) * 1.6, 0.65 + rand() * 0.7, (rand() - 0.5) * 1.6)),
            1.70 + rand() * 0.60,
            0,
          );

          if (branchChimeAnchors.length < 156 && tw === 1) {
            branchChimeAnchors.push({ pos: twStart.clone(), dropLen: 0.38 + rand() * 0.22 });
          }
        }
      }
    }
  }

  // Tall central upper crown apex limbs reaching 29–31m height
  const apexTrunk = trunkCurve.getPointAt(1.0);
  for (let a = 0; a < 4; a++) {
    const az = (a / 4) * Math.PI * 2 + 0.55;
    const apexCurve = new THREE.CatmullRomCurve3([
      apexTrunk.clone(),
      new THREE.Vector3(treeX + Math.cos(az) * 3.8, rootY + 18.5, treeZ + Math.sin(az) * 3.8),
      new THREE.Vector3(treeX + Math.cos(az + 0.2) * 7.2, rootY + 25.4, treeZ + Math.sin(az + 0.2) * 7.2),
      new THREE.Vector3(treeX + Math.cos(az - 0.1) * 9.8, rootY + 28.8 + (a % 2) * 1.4, treeZ + Math.sin(az - 0.1) * 9.8),
    ]);
    woodParts.push(createTaperedBarkTubeGeometry(apexCurve, 14, 0.44, 0.12, 8));
    for (const tu of [0.45, 0.68, 0.86, 1.0]) {
      const pt = apexCurve.getPointAt(tu);
      blossomAnchors.push({ pos: pt, scale: 2.35 + rand() * 0.65, tone: tu < 0.65 ? 2 : 1 });
      for (let ox = 0; ox < 2; ox++) {
        blossomAnchors.push({
          pos: pt.clone().add(new THREE.Vector3((rand() - 0.5) * 3.2, 0.4 + rand() * 1.2, (rand() - 0.5) * 3.2)),
          scale: 2.15 + rand() * 0.75,
          tone: ox,
        });
      }
    }
  }

  const barkGeo = ctx.mergeNormalizedParts(woodParts, true);
  applyBarkMossVertexColors(barkGeo, rootY - 0.25, rootY + 2.75);
  const barkMesh = new THREE.Mesh(barkGeo, mats.sakuraBark);
  barkMesh.castShadow = !ctx.headless;
  barkMesh.receiveShadow = !ctx.headless;
  treeGroup.add(barkMesh);

  if (tsueParts.length) {
    const tsueMesh = new THREE.Mesh(ctx.mergeNormalizedParts(tsueParts, true), mats.cedarWood);
    tsueMesh.castShadow = !ctx.headless;
    treeGroup.add(tsueMesh);
  }
  if (tsueStoneParts.length) {
    treeGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(tsueStoneParts, true), mats.granite));
  }

  // Organic curved/tapered Wisteria (Fuji) blossom raceme clusters draping from outer lateral boughs
  const wisteriaVines: THREE.BufferGeometry[] = [];
  const wisteriaClusterProtoParts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 5; f++) {
    const fy = -0.25 - f * 0.24;
    const fRad = 0.28 * (1.0 - f * 0.17);
    const tier = new THREE.ConeGeometry(fRad, 0.42, 7);
    tier.rotateX(Math.PI);
    tier.translate(Math.sin(f * 1.7) * 0.03, fy, Math.cos(f * 1.3) * 0.03);
    wisteriaClusterProtoParts.push(tier);
  }
  const wisteriaRacemeGeo = ctx.mergeNormalizedParts(wisteriaClusterProtoParts, true);
  const wisteriaMats: THREE.Matrix4[] = [];
  const wisteriaColors: THREE.Color[] = [];
  const wisteriaPalette = [
    new THREE.Color('#d8b8f4'),
    new THREE.Color('#f0c8ea'),
    new THREE.Color('#c49ef0'),
  ];
  const wDummy = new THREE.Object3D();
  for (let w = 0; w < 18; w++) {
    const ang = (w / 18) * Math.PI * 2 + 0.25;
    // Keep south center bridge sightline (x near 0, z > treeZ + 2) open
    if (Math.sin(ang) > 0.35 && Math.abs(Math.cos(ang)) < 0.55) continue;
    const rad = 8.2 + (w % 3) * 2.1;
    const wx = treeX + Math.cos(ang) * rad;
    const wz = treeZ + Math.sin(ang) * rad;
    const wy = rootY + 6.4 + (w % 4) * 1.1;
    const vineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wx - Math.cos(ang) * 0.8, wy + 0.85, wz - Math.sin(ang) * 0.8),
      new THREE.Vector3(wx, wy + 0.15, wz),
      new THREE.Vector3(wx + Math.cos(ang) * 0.25, wy - 0.95, wz + Math.sin(ang) * 0.25),
    ]);
    wisteriaVines.push(createTaperedBarkTubeGeometry(vineCurve, 6, 0.045, 0.014, 5));

    for (let r = 0; r < 2; r++) {
      wDummy.position.set(wx + (r - 0.5) * 0.42, wy - 0.2 - r * 0.25, wz + (r - 0.5) * 0.35);
      wDummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      wDummy.scale.set(0.85 + rand() * 0.35, 1.05 + rand() * 0.45, 0.85 + rand() * 0.35);
      wDummy.updateMatrix();
      wisteriaMats.push(wDummy.matrix.clone());
      wisteriaColors.push(wisteriaPalette[(w + r) % wisteriaPalette.length]);
    }
  }
  if (wisteriaVines.length > 0) {
    const vineGeo = ctx.mergeNormalizedParts(wisteriaVines, true);
    applyBarkMossVertexColors(vineGeo, 999, 1000);
    treeGroup.add(new THREE.Mesh(vineGeo, mats.sakuraBark));
  }
  if (wisteriaMats.length > 0) {
    const wisteriaInst = new THREE.InstancedMesh(wisteriaRacemeGeo, mats.wisteriaBlossom, wisteriaMats.length);
    wisteriaInst.name = 'HeroSakuraWisteriaClusters';
    for (let i = 0; i < wisteriaMats.length; i++) {
      wisteriaInst.setMatrixAt(i, wisteriaMats[i]);
      wisteriaInst.setColorAt(i, wisteriaColors[i]);
    }
    wisteriaInst.matrixAutoUpdate = false;
    wisteriaInst.instanceMatrix.needsUpdate = true;
    if (wisteriaInst.instanceColor) wisteriaInst.instanceColor.needsUpdate = true;
    treeGroup.add(wisteriaInst);
  }

  // 3. Layered 3-Tone Sakura Blossom Canopy (InstancedMesh — ZERO solid spheres!)
  const crownSprayGeo = ctx.createBotanicalCanopyCardClusterGeometry(3.15, 2.25, 0);
  const crownInst = new THREE.InstancedMesh(crownSprayGeo, mats.sakuraBlossom, blossomAnchors.length);
  crownInst.name = 'HeroSakuraCanopyBlossoms';
  const threeToneSakura = [
    new THREE.Color('#fff5f8'), // Snow white-pink outer highlights
    new THREE.Color('#ffc9dd'), // Classic sakura blush pink
    new THREE.Color('#f08aae'), // Deep rose blossom heart
  ];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < blossomAnchors.length; i++) {
    const a = blossomAnchors[i];
    dummy.position.copy(a.pos);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    dummy.scale.setScalar(a.scale);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    crownInst.setColorAt(i, threeToneSakura[a.tone % 3]);
  }
  crownInst.matrixAutoUpdate = false;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  treeGroup.add(crownInst);

  // 4. ≥ 120 Branch-Attached Furin Wind Chimes with Visible Cords & Swaying Tanzaku Strips
  const chimeCount = Math.max(128, Math.min(156, branchChimeAnchors.length));
  const chimeBellMatrices: THREE.Matrix4[] = [];
  const chimeCordParts: THREE.BufferGeometry[] = [];
  const furinColors = [
    new THREE.Color('#ffbfd4'),
    new THREE.Color('#a8e4ee'),
    new THREE.Color('#fce28c'),
    new THREE.Color('#f688a8'),
    new THREE.Color('#80d4c4'),
    new THREE.Color('#ffffff'),
  ];

  const heroFurinGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    bumpMap: texPack.furinIron.bumpMap,
    bumpScale: 0.015,
    metalness: 0.25,
    roughness: 0.14,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 1.75,
  });
  const heroTanzakuMat = new THREE.MeshStandardMaterial({
    map: texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });

  const branchFurinBellInst = new THREE.InstancedMesh(
    ctx.createFurinBellGeometry('dome'),
    heroFurinGlassMat,
    chimeCount,
  );
  branchFurinBellInst.name = 'HeroSakuraBranchFurinBells';
  const branchFurinRibbonInst = new THREE.InstancedMesh(
    ctx.createFurinRibbonGeometry(),
    heroTanzakuMat,
    chimeCount,
  );
  branchFurinRibbonInst.name = 'HeroSakuraBranchFurinRibbons';

  for (let i = 0; i < chimeCount; i++) {
    const ch = branchChimeAnchors[i % branchChimeAnchors.length];
    const cord = new THREE.CylinderGeometry(0.008, 0.008, ch.dropLen, 5);
    cord.translate(ch.pos.x, ch.pos.y - ch.dropLen * 0.5, ch.pos.z);
    chimeCordParts.push(cord);

    dummy.position.set(ch.pos.x, ch.pos.y - ch.dropLen, ch.pos.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.45);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();
    chimeBellMatrices.push(mat);
    branchFurinBellInst.setMatrixAt(i, mat);
    branchFurinBellInst.setColorAt(i, furinColors[i % furinColors.length]);
    branchFurinRibbonInst.setMatrixAt(i, mat);
    branchFurinRibbonInst.setColorAt(i, furinColors[(i + 2) % furinColors.length]);
  }
  branchFurinBellInst.instanceMatrix.needsUpdate = true;
  if (branchFurinBellInst.instanceColor) branchFurinBellInst.instanceColor.needsUpdate = true;
  branchFurinRibbonInst.instanceMatrix.needsUpdate = true;
  if (branchFurinRibbonInst.instanceColor) branchFurinRibbonInst.instanceColor.needsUpdate = true;
  treeGroup.add(
    new THREE.Mesh(ctx.mergeNormalizedParts(chimeCordParts, false), mats.cord),
    branchFurinBellInst,
    branchFurinRibbonInst,
  );
  ctx.registerChimeSway(branchFurinBellInst, chimeBellMatrices, 0.09, 0.4, treeX, treeZ, 360);
  ctx.registerChimeSway(branchFurinRibbonInst, chimeBellMatrices, 0.22, 0.4, treeX, treeZ, 360);

  // 6 Signature Hero Showcase Cast-Iron & Ceramic Furin Bells on right-front weeping bough (keeps shimenawa view clear!)
  const showcaseBoughCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(treeX + 0.6, rootY + 5.9, treeZ + 1.8),
    new THREE.Vector3(treeX + 2.8, rootY + 5.1, treeZ + 5.2),
    new THREE.Vector3(treeX + 4.9, rootY + 4.7, treeZ + 7.6),
    new THREE.Vector3(treeX + 7.1, rootY + 4.9, treeZ + 8.4),
  ]);
  const showcaseBarkGeo = createTaperedBarkTubeGeometry(showcaseBoughCurve, 18, 0.22, 0.045, 9);
  applyBarkMossVertexColors(showcaseBarkGeo, 999, 1000);
  const showcaseBark = new THREE.Mesh(showcaseBarkGeo, mats.sakuraBark);
  showcaseBark.castShadow = !ctx.headless;
  treeGroup.add(showcaseBark);

  const showcaseSpecs: Array<{
    t: number;
    dropLen: number;
    variant: FurinBellVariant;
    color: string;
    ribbonTex: THREE.DataTexture;
  }> = [
    { t: 0.36, dropLen: 0.56, variant: 'dome', color: '#f3d248', ribbonTex: texPack.tanzakuPink },
    { t: 0.48, dropLen: 0.48, variant: 'ribbed', color: '#5b2d19', ribbonTex: texPack.tanzakuBlack },
    { t: 0.60, dropLen: 0.44, variant: 'pinecone', color: '#1b6d42', ribbonTex: texPack.tanzakuBlack },
    { t: 0.72, dropLen: 0.50, variant: 'dome', color: '#49291d', ribbonTex: texPack.tanzakuBlack },
    { t: 0.83, dropLen: 0.42, variant: 'cone', color: '#2b6b88', ribbonTex: texPack.tanzakuNight },
    { t: 0.94, dropLen: 0.46, variant: 'bowl', color: '#182848', ribbonTex: texPack.tanzakuPink },
  ];
  const showcaseRibbonGeo = ctx.createFurinRibbonGeometry();
  showcaseSpecs.forEach((spec, idx) => {
    const anchor = showcaseBoughCurve.getPointAt(spec.t);
    wishAnchors.push(anchor.clone().add(new THREE.Vector3(0, -0.45, 0)));

    const pivot = new THREE.Group();
    pivot.name = `HeroShowcaseFurin_${idx + 1}`;
    pivot.position.set(anchor.x, anchor.y - 0.02, anchor.z);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, spec.dropLen, 6),
      mats.cord,
    );
    cord.position.y = -spec.dropLen * 0.5;
    pivot.add(cord);

    const bellMat = new THREE.MeshStandardMaterial({
      color: idx === 0 ? '#ffffff' : spec.color,
      ...(idx === 0 ? { map: texPack.yellowCeramicMap } : {}),
      bumpMap: texPack.furinIron.bumpMap,
      bumpScale: 0.045,
      roughnessMap: texPack.furinIron.roughnessMap,
      metalness: 0.42,
      roughness: 0.24,
      envMapIntensity: 1.35,
    });
    const bellMesh = new THREE.Mesh(ctx.createFurinBellGeometry(spec.variant), bellMat);
    bellMesh.position.y = -spec.dropLen - 0.06;
    bellMesh.scale.setScalar(1.48);
    pivot.add(bellMesh);

    const ribbonMesh = new THREE.Mesh(
      showcaseRibbonGeo,
      new THREE.MeshStandardMaterial({
        map: spec.ribbonTex,
        side: THREE.DoubleSide,
        roughness: 0.62,
      }),
    );
    ribbonMesh.position.y = -spec.dropLen - 0.12;
    ribbonMesh.scale.setScalar(1.38);
    pivot.add(ribbonMesh);

    treeGroup.add(pivot);
    heroAnimatedPivots.push({ pivot, phase: idx * 0.95, amp: 0.088 });
  });

  group.add(treeGroup);

  // 5. Radial Fallen-Petal Carpet underneath the 39m Crown + Forecourt Flagstone Petals & Moss Tufts
  const petalCount = 920;
  const petalGeo = new THREE.PlaneGeometry(0.105, 0.075);
  petalGeo.rotateX(-Math.PI / 2);
  const petalInst = new THREE.InstancedMesh(
    petalGeo,
    new THREE.MeshStandardMaterial({
      color: '#ffd6e8',
      emissive: '#421628',
      emissiveIntensity: 0.12,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
    petalCount,
  );
  petalInst.name = 'HeroSakuraFallenPetals';
  for (let i = 0; i < petalCount; i++) {
    let px = 0;
    let py = 0;
    let pz = 0;
    if (i < 650) {
      const a = rand() * Math.PI * 2;
      const rad = i < 450 ? 1.5 + Math.pow(rand(), 1.35) * 7.8 : 10.2 + rand() * 11.5;
      px = treeX + Math.cos(a) * rad;
      pz = treeZ + Math.sin(a) * rad;
      py = rad < 9.5 ? getIslandSurfaceY(rad, a) + 0.08 : ctx.waterLevel + 0.04;
    } else {
      // Scattered fallen sakura petals across forecourt cobblestones (z = 16..42, x = -13..13)
      px = (rand() - 0.5) * 26.0;
      pz = 16.0 + rand() * 26.0;
      py = ctx.getHeight(px, pz) + 0.025;
    }
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.72);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
  }
  petalInst.matrixAutoUpdate = false;
  petalInst.instanceMatrix.needsUpdate = true;
  group.add(petalInst);

  // Small organic moss tufts nestled strictly outside the forecourt cobble curbs along garden lawn borders
  const curbTuftGeo = ctx.createBotanicalCanopyCardClusterGeometry(0.64, 0.28, 0.10);
  const curbTuftMat = new THREE.MeshStandardMaterial({
    color: '#487d38',
    map: texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.86,
  });
  const curbTuftInst = new THREE.InstancedMesh(curbTuftGeo, curbTuftMat, 36);
  curbTuftInst.name = 'ForecourtCurbMossTufts';
  for (let i = 0; i < 36; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (12.2 + rand() * 3.8);
    const tz = 16.5 + rand() * 23.0;
    const ty = ctx.getHeight(tx, tz);
    dummy.position.set(tx, ty - 0.02, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.55 + rand() * 0.55);
    dummy.updateMatrix();
    curbTuftInst.setMatrixAt(i, dummy.matrix);
  }
  curbTuftInst.matrixAutoUpdate = false;
  curbTuftInst.instanceMatrix.needsUpdate = true;
  group.add(curbTuftInst);

  // 6. Ground-Mounted Basalt Uplight Fixtures + Soft Radial Night Glow Halos (ZERO hard opaque cones!)
  const lampHousingParts: THREE.BufferGeometry[] = [];
  const uplightGroup = new THREE.Group();
  uplightGroup.name = 'HeroSakuraUplights';
  const softHaloMat = new THREE.MeshBasicMaterial({
    map: texPack.sunGlowSprite,
    color: '#ffbe70',
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (let u = 0; u < 6; u++) {
    const a = (u / 6) * Math.PI * 2 + 0.4;
    const ux = treeX + Math.cos(a) * 5.2;
    const uz = treeZ + Math.sin(a) * 5.2;
    const uy = getIslandSurfaceY(5.2, a);
    const housing = new THREE.CylinderGeometry(0.20, 0.26, 0.32, 8);
    housing.translate(ux, uy + 0.14, uz);
    lampHousingParts.push(housing);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), mats.lanternGlow);
    bulb.rotation.x = -Math.PI / 2;
    bulb.position.set(ux, uy + 0.31, uz);
    islandGroup.add(bulb);

    // Ultra-soft radial halo sprite (toggled visible in night mode only; never washes out sunset bark!)
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), softHaloMat);
    halo.position.set(ux, uy + 1.35, uz);
    halo.rotation.y = a + Math.PI / 2;
    uplightGroup.add(halo);
  }
  islandGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(lampHousingParts, true), mats.darkBasalt));
  uplightGroup.visible = false;
  group.add(uplightGroup);

  // 7. Carved Japanese Granite Pillars, Inscribed Steles, 5-Part Stone Tōrō Lanterns, Bridge Approach & Contact AO
  const graniteParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const basaltParts: THREE.BufferGeometry[] = [];
  const toroGlows: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const aoDiscGeo = new THREE.PlaneGeometry(1, 1);
  aoDiscGeo.rotateX(-Math.PI / 2);
  const aoMatrices: THREE.Matrix4[] = [];
  const pushAo = (ax: number, ay: number, az: number, radius: number) => {
    dummy.position.set(ax, ay + 0.018, az);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(radius * 2, 1, radius * 2);
    dummy.updateMatrix();
    aoMatrices.push(dummy.matrix.clone());
  };

  // Stone-paved stepped bridge approach apron & flanking granite curbs on the near bank (z = 16.5..27)
  for (let st = 0; st < 4; st++) {
    const az = 16.8 + st * 2.1;
    const ay = ctx.getHeight(0, az);
    const slab = new THREE.BoxGeometry(5.6 + st * 0.35, 0.14, 1.75);
    slab.translate(0, ay + 0.04, az);
    graniteParts.push(slab);
  }
  for (const sx of [-3.3, 3.3]) {
    const curb = new THREE.BoxGeometry(0.42, 0.24, 11.5);
    curb.translate(sx, ctx.getHeight(sx, 22.0) + 0.10, 22.0);
    graniteParts.push(curb);
  }

  // Flanking carved granite pillars widened slightly so Mirror Pond & floating lanterns frame cleanly beside bridge arch
  const pillarCoords: Array<[number, number, number]> = [
    [-8.4, 20.5, 4.0],
    [8.4, 20.5, 4.0],
    [-8.0, 28.5, 4.0],
    [8.0, 28.5, 4.0],
  ];
  for (const [px, pz, ph] of pillarCoords) {
    const py = ctx.getHeight(px, pz);
    appendCarvedGranitePillarParts(graniteParts, goldParts, px, py, pz, ph, 0.30);
    pushAo(px, py, pz, 1.45);
  }

  // 12 Five-part stone Tōrō lanterns along near bridge bank, approach, island shore & pond promenade
  const toroCoords: Array<[number, number, number, number?]> = [
    [-3.8, 16.8, 1.02],
    [3.8, 16.8, 1.02],
    [-4.2, 20.2, 0.96],
    [4.2, 20.2, 0.96],
    [-4.6, 30.0, 0.95],
    [4.6, 30.0, 0.95],
    [-16.5, 13.5, 0.95],
    [16.5, 13.5, 0.95],
    [-39.5, -24.0, 1.0],
    [39.5, -24.0, 1.0],
    [-5.8, -16.2, 0.92, islandTopY + 0.04],
    [5.8, -16.2, 0.92, islandTopY + 0.04],
  ];
  for (const [lx, lz, ls, yOverride] of toroCoords) {
    const ly = yOverride ?? ctx.getHeight(lx, lz);
    appendToroLanternParts(graniteParts, basaltParts, toroGlows, lx, ly, lz, ls);
    pushAo(lx, ly, lz, 1.38 * ls);
  }

  const graniteMesh = new THREE.Mesh(ctx.mergeNormalizedParts(graniteParts, true), mats.granite);
  graniteMesh.castShadow = !ctx.headless;
  graniteMesh.receiveShadow = !ctx.headless;
  group.add(graniteMesh);
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
  if (basaltParts.length > 0) {
    const basaltMesh = new THREE.Mesh(ctx.mergeNormalizedParts(basaltParts, true), mats.darkBasalt);
    basaltMesh.castShadow = !ctx.headless;
    basaltMesh.receiveShadow = !ctx.headless;
    group.add(basaltMesh);
  }

  const toroGlowGroup = new THREE.Group();
  toroGlowGroup.name = 'HeroSanctuaryToroLanternGlows';
  for (const g of toroGlows) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(g.sx, g.sy, g.sz), mats.lanternGlow);
    glow.position.set(g.x, g.y, g.z);
    toroGlowGroup.add(glow);
  }
  group.add(toroGlowGroup);

  // Two Inscribed Memorial Steles + contact AO (shifted slightly outward so pond corridor opens cleanly)
  for (const [sx, sz, sRot] of [
    [10.8, 22.5, -0.45],
    [-10.8, 22.5, 0.45],
  ] as Array<[number, number, number]>) {
    const sy = ctx.getHeight(sx, sz);
    const stele = buildInscribedStele(ctx, mats, sx, sy, sz, sRot);
    stele.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        (c as THREE.Mesh).castShadow = !ctx.headless;
      }
    });
    group.add(stele);
    pushAo(sx, sy, sz, 1.55);
  }

  if (aoMatrices.length > 0) {
    const aoInst = new THREE.InstancedMesh(aoDiscGeo, mats.contactShadow, aoMatrices.length);
    aoInst.name = 'HeroForecourtContactAO';
    for (let i = 0; i < aoMatrices.length; i++) aoInst.setMatrixAt(i, aoMatrices[i]);
    aoInst.matrixAutoUpdate = false;
    aoInst.instanceMatrix.needsUpdate = true;
    group.add(aoInst);
  }

  // Two Tsukubai Water Basins + Shishi-odoshi (one on pond shore, one on Hero Sakura island)
  group.add(buildTsukubaiWithShishiOdoshi(ctx, mats, -8.5, ctx.getHeight(-8.5, 16.5), 16.5, 0.5, shishiPivots));
  group.add(buildTsukubaiWithShishiOdoshi(ctx, mats, 4.8, islandTopY + 0.05, -19.5, -0.9, shishiPivots));

  return { group, uplightGroup };
}

/**
 * Builds Landmark (2): Arched Vermilion Taiko-bashi Drum Bridge spanning the mirror Koi Pond
 * from the South Plaza Shore (z=+16) directly onto the Hero Sakura Central Island (z=-13).
 */
function buildTaikoBashiVermilionBridge(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const bridge = new THREE.Group();
  bridge.name = 'TaikoBashiVermilionBridge';

  const zStart = 16.5;
  const zEnd = -13.5;
  const span = zStart - zEnd;
  const width = 4.2;
  const baseY = ctx.waterLevel + 1.02;
  const archRise = 2.18;

  const getArchY = (t: number): number => baseY + Math.sin(t * Math.PI) * archRise;

  const deckParts: THREE.BufferGeometry[] = [];
  const vermParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  // 1. Curved wooden plank deck (42 stepped planks)
  const plankCount = 42;
  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount;
    const z = zStart - t * span;
    const y = getArchY(t);
    const dyDt = Math.cos(t * Math.PI) * Math.PI * archRise;
    const pitch = Math.atan2(dyDt, -span);

    const plank = new THREE.BoxGeometry(width, 0.16, (span / plankCount) * 0.92);
    plank.rotateX(pitch);
    plank.translate(0, y, z);
    deckParts.push(plank);
  }

  // 2. Twin curved vermilion arch stringer beams & curved Kōran handrails
  for (const sx of [-width * 0.48, width * 0.48]) {
    const stringerPts: THREE.Vector3[] = [];
    const railTopPts: THREE.Vector3[] = [];
    const railMidPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const z = zStart - t * span;
      const y = getArchY(t);
      stringerPts.push(new THREE.Vector3(sx, y - 0.22, z));
      railTopPts.push(new THREE.Vector3(sx, y + 1.05, z));
      railMidPts.push(new THREE.Vector3(sx, y + 0.56, z));
    }
    vermParts.push(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPts), 24, 0.22, 8, false),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railTopPts), 24, 0.085, 8, false),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railMidPts), 24, 0.055, 6, false),
    );

    // 7 Vermilion newel posts per side crowned with gleaming bronze Giboshi onion finials
    for (let p = 0; p < 7; p++) {
      const t = p / 6;
      const z = zStart - t * span;
      const y = getArchY(t);
      const post = new THREE.CylinderGeometry(0.11, 0.125, 1.24, 8);
      post.translate(sx, y + 0.58, z);
      vermParts.push(post);

      const collar = new THREE.CylinderGeometry(0.12, 0.14, 0.14, 8);
      collar.translate(sx, y + 1.22, z);
      const bulb = new THREE.SphereGeometry(0.135, 10, 8);
      bulb.scale(1, 1.38, 1);
      bulb.translate(sx, y + 1.38, z);
      goldParts.push(collar, bulb);
    }
  }

  // 3. Submerged granite bridge piers descending below pond bed
  const pierBottom = ctx.waterLevel - 2.2;
  for (const t of [0.22, 0.78]) {
    const z = zStart - t * span;
    const yTop = getArchY(t) - 0.25;
    const pH = yTop - pierBottom;
    for (const sx of [-1.65, 1.65]) {
      const pier = new THREE.CylinderGeometry(0.28, 0.36, pH, 10);
      pier.translate(sx, pierBottom + pH * 0.5, z);
      stoneParts.push(pier);
    }
    const crossTie = new THREE.BoxGeometry(3.8, 0.28, 0.34);
    crossTie.translate(0, ctx.waterLevel + 0.55, z);
    stoneParts.push(crossTie);
  }

  const deckMesh = new THREE.Mesh(ctx.mergeNormalizedParts(deckParts, true), mats.cedarWood);
  const vermMesh = new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion);
  const stoneMesh = new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite);
  const goldMesh = new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent);
  deckMesh.castShadow = !ctx.headless;
  deckMesh.receiveShadow = !ctx.headless;
  vermMesh.castShadow = !ctx.headless;

  bridge.add(deckMesh, vermMesh, stoneMesh, goldMesh);
  return bridge;
}

/**
 * Builds Landmark (3): Fushimi Inari Torii Tunnel — 48 closely spaced authentic vermilion torii gates
 * (kasagi, shimaki, nuki, gakuzuka plaque, black basalt kamebara bases) leading up to the 5-Story Pagoda.
 */
function buildFushimiInariToriiTunnel(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const tunnel = new THREE.Group();
  tunnel.name = 'FushimiInariToriiTunnel';

  const gateCount = 44;
  const zStart = -264;
  const zEnd = -360;
  const stepZ = (zEnd - zStart) / (gateCount - 1);

  // Reusable authentic single-Torii merged sub-geometries (instanced across all 44 gates!)
  const vermParts: THREE.BufferGeometry[] = [];
  const baseParts: THREE.BufferGeometry[] = [];

  // Slightly battered vermilion columns (hashira) with deep-anchored black basalt kamebara bases
  for (const sx of [-1, 1]) {
    const colCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 2.38, 0.55, 0),
      new THREE.Vector3(sx * 2.18, 4.95, 0),
    ]);
    vermParts.push(createTaperedBarkTubeGeometry(colCurve, 4, 0.21, 0.18, 10));

    // Deep-extending black basalt stone kamebara plinth base (extends -1.45m below origin -> ZERO hover on slopes!)
    const baseSub = new THREE.CylinderGeometry(0.35, 0.42, 1.88, 8);
    baseSub.translate(sx * 2.38, -0.52, 0);
    const base2 = new THREE.CylinderGeometry(0.24, 0.32, 0.34, 8);
    base2.translate(sx * 2.38, 0.56, 0);
    baseParts.push(baseSub, base2);

    // Nuki wedge blocks (kusabi)
    const kusabi = new THREE.BoxGeometry(0.18, 0.32, 0.28);
    kusabi.translate(sx * 2.22, 4.02, 0);
    baseParts.push(kusabi);
  }

  // Nuki lower crossbeam + Shimaki upper beam
  const nuki = new THREE.BoxGeometry(5.8, 0.22, 0.20);
  nuki.translate(0, 4.02, 0);
  const shimaki = new THREE.BoxGeometry(6.3, 0.24, 0.28);
  shimaki.translate(0, 4.86, 0);
  vermParts.push(nuki, shimaki);

  // Curved upturned Kasagi top lintel (vermilion core + dark charcoal roof cap)
  const kasagiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.55, 5.26, 0),
    new THREE.Vector3(-1.80, 5.04, 0),
    new THREE.Vector3(0.0, 4.98, 0),
    new THREE.Vector3(1.80, 5.04, 0),
    new THREE.Vector3(3.55, 5.26, 0),
  ]);
  vermParts.push(new THREE.TubeGeometry(kasagiCurve, 16, 0.17, 6, false));

  const kasagiCapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.68, 5.42, 0),
    new THREE.Vector3(-1.80, 5.18, 0),
    new THREE.Vector3(0.0, 5.12, 0),
    new THREE.Vector3(1.80, 5.18, 0),
    new THREE.Vector3(3.68, 5.42, 0),
  ]);
  baseParts.push(new THREE.TubeGeometry(kasagiCapCurve, 16, 0.14, 6, false));

  const vermGeo = ctx.mergeNormalizedParts(vermParts, true);
  const baseGeo = ctx.mergeNormalizedParts(baseParts, true);
  const plaqueGeo = new THREE.BoxGeometry(0.54, 0.72, 0.10);
  plaqueGeo.translate(0, 4.44, 0);
  const chochinGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.42, 10);

  const vermInst = new THREE.InstancedMesh(vermGeo, mats.vermilion, gateCount);
  vermInst.name = 'FushimiInariToriiFrames';
  vermInst.castShadow = !ctx.headless;
  const baseInst = new THREE.InstancedMesh(baseGeo, mats.darkBasalt, gateCount);
  baseInst.name = 'FushimiInariToriiBases';
  const plaqueInst = new THREE.InstancedMesh(plaqueGeo, mats.inscribedFace, gateCount);
  plaqueInst.name = 'FushimiInariToriiPlaques';

  const chochinCount = Math.floor(gateCount / 4) * 2;
  const chochinInst = new THREE.InstancedMesh(chochinGeo, mats.chochinRedGlow, chochinCount);
  chochinInst.name = 'FushimiInariToriiLanterns';

  const dummy = new THREE.Object3D();
  let lanternIdx = 0;

  for (let i = 0; i < gateCount; i++) {
    const gz = zStart + i * stepZ;
    const gy = Math.min(ctx.getHeight(-2.4, gz), ctx.getHeight(2.4, gz), ctx.getHeight(0, gz)) - 0.12;
    dummy.position.set(0, gy, gz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    vermInst.setMatrixAt(i, dummy.matrix);
    baseInst.setMatrixAt(i, dummy.matrix);
    plaqueInst.setMatrixAt(i, dummy.matrix);

    if (i % 4 === 0 && lanternIdx + 1 < chochinCount) {
      for (const sx of [-1.75, 1.75]) {
        dummy.position.set(sx, gy + 3.55, gz);
        dummy.updateMatrix();
        chochinInst.setMatrixAt(lanternIdx++, dummy.matrix);
      }
    }
  }

  vermInst.matrixAutoUpdate = false;
  baseInst.matrixAutoUpdate = false;
  plaqueInst.matrixAutoUpdate = false;
  chochinInst.matrixAutoUpdate = false;
  vermInst.instanceMatrix.needsUpdate = true;
  baseInst.instanceMatrix.needsUpdate = true;
  plaqueInst.instanceMatrix.needsUpdate = true;
  chochinInst.instanceMatrix.needsUpdate = true;

  tunnel.add(vermInst, baseInst, plaqueInst, chochinInst);
  return tunnel;
}

/**
 * Builds Landmark (4): Architectural enrichment for the 5-Story Pagoda at (0, -420) —
 * Dougong bracket clusters under all 5 tiers, hanging Chochin eaves lanterns,
 * carved Hengaku nameplate, ceremonial stone steps, and Saisen-bako offering box.
 */
function buildPagodaArchitecturalEnrichment(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'TemplePagodaArchitecturalDetails';
  const centerZ = -420;
  const groundY = ctx.getHeight(0, centerZ);
  group.position.set(0, groundY, centerZ);

  const dougongParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const chochinParts: THREE.BufferGeometry[] = [];
  const darkCapParts: THREE.BufferGeometry[] = [];

  // 1. Dougong bracket clusters & hanging chochin lanterns under all 5 pagoda tiers
  let curY = 2.7;
  for (let tier = 0; tier < 5; tier++) {
    const span = 17.5 - tier * 2.5;
    const storyH = 3.9 - tier * 0.26;
    const eaveY = curY + storyH - 0.25;
    const half = span * 0.5;
    const perSide = Math.max(3, 6 - tier);

    for (let s = 0; s < perSide; s++) {
      const u = ((s + 0.5) / perSide - 0.5) * (span * 0.88);
      for (const dir of [
        [u, half + 0.25],
        [u, -half - 0.25],
        [half + 0.25, u],
        [-half - 0.25, u],
      ]) {
        // Stepped 2-tier dougong bracket (masu + hijiki)
        const b1 = new THREE.BoxGeometry(0.42, 0.22, 0.42);
        b1.translate(dir[0], eaveY - 0.22, dir[1]);
        const b2 = new THREE.BoxGeometry(0.68, 0.18, 0.68);
        b2.translate(dir[0], eaveY - 0.02, dir[1]);
        dougongParts.push(b1, b2);
      }
    }

    // 4 Corner hanging Chochin paper lanterns
    const cOff = half + 1.55 - tier * 0.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lantern = new THREE.CylinderGeometry(0.24, 0.22, 0.56, 10);
        lantern.translate(sx * cOff, eaveY - 0.52, sz * cOff);
        chochinParts.push(lantern);
        const capTop = new THREE.CylinderGeometry(0.25, 0.25, 0.08, 10);
        capTop.translate(sx * cOff, eaveY - 0.22, sz * cOff);
        const capBot = new THREE.CylinderGeometry(0.23, 0.23, 0.08, 10);
        capBot.translate(sx * cOff, eaveY - 0.82, sz * cOff);
        darkCapParts.push(capTop, capBot);
      }
    }

    curY += storyH + 1.0;
  }

  // 2. Ceremonial South Stone Staircase ascending the 2.7m Pagoda podium (slope-aligned balustrades!)
  for (let st = 0; st < 8; st++) {
    const step = new THREE.BoxGeometry(6.8, 0.34, 0.62);
    step.translate(0, 0.17 + st * 0.32, 18.8 - st * 0.56);
    stoneParts.push(step);
  }
  const stairSlope = Math.atan2(8 * 0.32, 8 * 0.56);
  for (const sx of [-3.65, 3.65]) {
    const cheek = new THREE.BoxGeometry(0.46, 0.56, 5.15);
    cheek.rotateX(stairSlope);
    cheek.translate(sx, 1.46, 16.8);
    const footNewel = new THREE.BoxGeometry(0.56, 0.88, 0.56);
    footNewel.translate(sx, 0.44, 19.15);
    const topNewel = new THREE.BoxGeometry(0.56, 0.88, 0.56);
    topNewel.translate(sx, 2.94, 14.55);
    stoneParts.push(cheek, footNewel, topNewel);
  }

  // 3. Carved wooden Hengaku nameplate over South Pagoda entrance
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.18), mats.darkTimber);
  frame.position.set(0, 6.05, 8.92);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.78), mats.inscribedFace);
  plaque.position.set(0, 6.05, 9.02);
  group.add(frame, plaque);

  // 4. Traditional wooden Saisen-bako offering box at foot of temple stairs
  const saisen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.05), mats.cedarWood);
  saisen.position.set(0, 0.52, 22.5);
  group.add(saisen);

  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(dougongParts, true), mats.vermilion));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(chochinParts, true), mats.chochinRedGlow));
  group.add(new THREE.Mesh(ctx.mergeNormalizedParts(darkCapParts, true), mats.darkTimber));

  return group;
}

/**
 * Builds Landmark (5): Pond Life & Edge Naturalism around Central Koi Pond (0, -18) —
 * 24 animated swimming Koi fish (Kohaku, Yamabuki, Sumi), 85 Lotus pads + 38 Pink Lotus flowers,
 * 64 irregular mossy shoreline boulders, 140 reeds/irises, and a 4.5m cascading rocky waterfall!
 */
function buildCentralPondLifeAndWaterfall(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  koiSwimPivots: KoiSwimPivot[],
  shishiPivots: THREE.Object3D[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CentralPondLifeAndNaturalism';
  const rand = ctx.createRng(ctx.seed + 5518);
  const pondX = 0;
  const pondZ = -24;

  // 1. 24 Sculpted Animated Swimming Koi Fish (Kohaku white-red, Yamabuki gold, Sumi black)
  const koiGroup = new THREE.Group();
  koiGroup.name = 'CentralPondKoiFish';

  // Streamlined LatheGeometry Koi torso
  const koiBodyProfile = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.075, -0.22),
    new THREE.Vector2(0.115, -0.05),
    new THREE.Vector2(0.105, 0.14),
    new THREE.Vector2(0.065, 0.30),
    new THREE.Vector2(0.025, 0.42),
  ];
  const koiTorsoGeo = new THREE.LatheGeometry(koiBodyProfile, 10);
  koiTorsoGeo.rotateX(Math.PI / 2); // nose toward -Z, tail toward +Z
  koiTorsoGeo.scale(0.85, 1.05, 1.0);

  const finL = new THREE.PlaneGeometry(0.16, 0.10);
  finL.rotateX(-Math.PI / 2);
  finL.rotateY(0.35);
  finL.translate(-0.11, -0.02, -0.06);
  const finR = new THREE.PlaneGeometry(0.16, 0.10);
  finR.rotateX(-Math.PI / 2);
  finR.rotateY(-0.35);
  finR.translate(0.11, -0.02, -0.06);
  const koiBodyGeo = ctx.mergeNormalizedParts([koiTorsoGeo, finL, finR], true);

  const tailGeo = new THREE.ConeGeometry(0.10, 0.22, 4);
  tailGeo.scale(0.28, 1.0, 1.0);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.translate(0, 0, 0.11);

  const koiMats = [
    new THREE.MeshStandardMaterial({ color: '#f8f6f2', emissive: '#e63a24', emissiveIntensity: 0.22, roughness: 0.28 }), // Kohaku
    new THREE.MeshStandardMaterial({ color: '#f6b830', emissive: '#8a4a06', emissiveIntensity: 0.24, metalness: 0.25, roughness: 0.24 }), // Yamabuki Gold
    new THREE.MeshStandardMaterial({ color: '#26262a', emissive: '#6e2214', emissiveIntensity: 0.14, roughness: 0.32 }), // Sumi/Showa
  ];
  const kohakuSpotMat = new THREE.MeshStandardMaterial({ color: '#e2321e', roughness: 0.3 });

  for (let k = 0; k < 24; k++) {
    const orbitPivot = new THREE.Group();
    orbitPivot.name = `KoiSwimPivot_${k + 1}`;
    const centerOffX = (rand() - 0.5) * 4.5;
    const centerOffZ = (rand() - 0.5) * 4.5;
    const baseY = ctx.waterLevel - 0.12 - (k % 3) * 0.04;
    orbitPivot.position.set(pondX + centerOffX, baseY, pondZ + centerOffZ);

    const radius = 16.5 + (k % 6) * 2.5 + rand() * 1.2;
    const scale = 1.05 + (k % 4) * 0.18;
    const fishMat = koiMats[k % 3];

    const fishHolder = new THREE.Group();
    fishHolder.position.set(radius, 0, 0);
    fishHolder.scale.setScalar(scale);

    const bodyMesh = new THREE.Mesh(koiBodyGeo, fishMat);
    fishHolder.add(bodyMesh);
    if (k % 3 === 0) {
      // Distinctive crimson dorsal saddle on Kohaku koi
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), kohakuSpotMat);
      spot.scale.set(0.9, 0.45, 1.6);
      spot.position.set(0, 0.07, -0.05);
      fishHolder.add(spot);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, 0.40);
    tailPivot.add(new THREE.Mesh(tailGeo, fishMat));
    fishHolder.add(tailPivot);

    orbitPivot.add(fishHolder);
    const dir = k % 2 === 0 ? 1 : -1;
    if (dir < 0) fishHolder.rotation.y = Math.PI;
    koiGroup.add(orbitPivot);

    koiSwimPivots.push({
      pivot: orbitPivot,
      tailPivot,
      speed: dir * (0.11 + (k % 5) * 0.025),
      phase: (k / 24) * Math.PI * 2,
      baseY,
    });
  }
  group.add(koiGroup);

  // 2. Central Pond Lotus Pads & Blooming Pink Lotus Flowers
  const padCount = 85;
  const flowerCount = 38;
  const padGeo = createNotchedLotusPadGeometry(0.82, 16);
  const padMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.lotusPad.map,
    bumpMap: ctx.texPack.lotusPad.bumpMap,
    bumpScale: 0.02,
    roughness: 0.52,
  });
  const lotusProto = createForegroundLotusFlowerParts(0, 0, 0, 0.52, 1.25, 0.85, 0);
  const stemGeo = ctx.mergeNormalizedParts(lotusProto.stemParts, true);
  const bloomGeo = ctx.mergeNormalizedParts(lotusProto.petalParts, true);
  const coreGeo = ctx.mergeNormalizedParts(lotusProto.coreParts, true);

  const padInst = new THREE.InstancedMesh(padGeo, padMat, padCount);
  padInst.name = 'CentralPondLotusPads';
  const stemInst = new THREE.InstancedMesh(stemGeo, mats.reedGreen, flowerCount);
  const bloomInst = new THREE.InstancedMesh(
    bloomGeo,
    new THREE.MeshStandardMaterial({ color: '#ffd6e6', map: ctx.texPack.lotusPetal, roughness: 0.36 }),
    flowerCount,
  );
  bloomInst.name = 'CentralPondLotusFlowers';
  const coreInst = new THREE.InstancedMesh(coreGeo, mats.goldAccent, flowerCount);

  const dummy = new THREE.Object3D();
  const clusterAngles = [0.45, 1.15, 2.15, 2.95, 3.85, 4.95, 5.75];
  let fIdx = 0;
  for (let i = 0; i < padCount; i++) {
    const baseA = clusterAngles[i % clusterAngles.length];
    const a = baseA + (rand() - 0.5) * 0.42;
    const rad = 17.5 + rand() * 15.5;
    const lx = pondX + Math.cos(a) * rad;
    const lz = pondZ + Math.sin(a) * rad;
    // Keep Taiko-bashi bridge lane clear
    if (Math.abs(lx) < 4.0 && lz > -14 && lz < 18) continue;
    dummy.position.set(lx, ctx.waterLevel + 0.03, lz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.55);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);
    if (fIdx < flowerCount && i % 2 === 0) {
      stemInst.setMatrixAt(fIdx, dummy.matrix);
      bloomInst.setMatrixAt(fIdx, dummy.matrix);
      coreInst.setMatrixAt(fIdx, dummy.matrix);
      fIdx++;
    }
  }
  padInst.matrixAutoUpdate = false;
  stemInst.matrixAutoUpdate = false;
  bloomInst.matrixAutoUpdate = false;
  coreInst.matrixAutoUpdate = false;
  padInst.instanceMatrix.needsUpdate = true;
  stemInst.instanceMatrix.needsUpdate = true;
  bloomInst.instanceMatrix.needsUpdate = true;
  coreInst.instanceMatrix.needsUpdate = true;
  group.add(padInst, stemInst, bloomInst, coreInst);

  // 3. Asymmetric Shoreline Boulder Promontories, Reed/Iris Coves & Outer Shore Landscaping
  const shoreGroup = new THREE.Group();
  shoreGroup.name = 'CentralPondShorelineNaturalism';
  const shoreRocks: THREE.BufferGeometry[] = [];

  // 8 asymmetric boulder outcrops around pond rim (varying heights & clusters, leaving open mossy/reed coves!)
  const promontoryAngles = [0.58, 1.08, 2.02, 2.58, 3.38, 4.02, 4.92, 5.72];
  for (let p = 0; p < promontoryAngles.length; p++) {
    const baseA = promontoryAngles[p];
    const clusterCount = 4 + (p % 3) * 2;
    for (let k = 0; k < clusterCount; k++) {
      const a = baseA + (rand() - 0.5) * 0.24;
      const r = 34.4 + rand() * 4.4;
      const bx = pondX + Math.cos(a) * r;
      const bz = pondZ + Math.sin(a) * r;
      if (Math.abs(bx) < 6.0 && bz > 4) continue;
      if (bx > 36 && bz > -14 && bz < 4) continue; // Leave room for right-shore viewing deck
      const isHero = k === 0;
      const rock = createSculptedRockGeometry(
        910 + p * 71 + k * 19,
        isHero ? 1.85 + rand() * 0.95 : 0.75 + rand() * 0.85,
        isHero ? 0.95 + rand() * 0.65 : 0.42 + rand() * 0.48,
        isHero ? 1.65 + rand() * 0.85 : 0.70 + rand() * 0.80,
        2,
      );
      rock.rotateY(rand() * Math.PI * 2);
      rock.translate(bx, ctx.waterLevel + (isHero ? 0.34 : 0.16), bz);
      shoreRocks.push(rock);
    }
  }

  // Additional scattered outer left & right shore boulder outcrops (r = 41..64m, filling bare shore terrain!)
  for (let ob = 0; ob < 36; ob++) {
    const a = (ob / 36) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const r = 42.5 + rand() * 21.0;
    const bx = pondX + Math.cos(a) * r;
    const bz = pondZ + Math.sin(a) * r;
    if (Math.abs(bx) < 12.0) continue; // Keep N/S ceremonial avenues clear
    if (Math.hypot(bx - 48, bz - 22) < 12.0) continue; // Keep East Pavilion clear
    const by = ctx.getHeight(bx, bz);
    if (by < ctx.waterLevel + 0.15) continue;
    const rock = createSculptedRockGeometry(
      1950 + ob * 29,
      1.10 + rand() * 1.35,
      0.55 + rand() * 0.65,
      0.95 + rand() * 1.25,
      2,
    );
    rock.rotateY(rand() * Math.PI * 2);
    rock.translate(bx, by + 0.08, bz);
    shoreRocks.push(rock);
  }
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(shoreRocks, true), mats.mossyStone));

  // Reeds & Purple Japanese Irises nestled in natural coves between rock promontories
  const reedBladeParts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 5; r++) {
    const blade = new THREE.ConeGeometry(0.035, 1.35 + (r % 2) * 0.35, 4);
    blade.rotateZ((r - 2) * 0.14);
    blade.rotateY(r * 1.2);
    blade.translate((r - 2) * 0.08, 0.65, (r % 2 - 0.5) * 0.08);
    reedBladeParts.push(blade);
  }
  const reedGeo = ctx.mergeNormalizedParts(reedBladeParts, true);
  const irisGeo = new THREE.ConeGeometry(0.095, 0.20, 5);
  irisGeo.translate(0, 1.15, 0);

  const coveAngles = [0.32, 0.84, 1.80, 2.32, 2.94, 3.68, 4.46, 5.34, 6.02];
  const reedCount = 190;
  const reedInst = new THREE.InstancedMesh(reedGeo, mats.reedGreen, reedCount);
  reedInst.name = 'CentralPondReeds';
  const irisInst = new THREE.InstancedMesh(irisGeo, mats.irisPurple, 85);
  irisInst.name = 'CentralPondIrises';

  let irisIdx = 0;
  for (let i = 0; i < reedCount; i++) {
    const baseA = coveAngles[i % coveAngles.length];
    const a = baseA + (rand() - 0.5) * 0.28;
    const r = 33.4 + rand() * 4.5;
    const rx = pondX + Math.cos(a) * r;
    const rz = pondZ + Math.sin(a) * r;
    if (Math.abs(rx) < 5.5 && rz > 4) continue;
    dummy.position.set(rx, ctx.waterLevel + 0.05, rz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + rand() * 0.65);
    dummy.updateMatrix();
    reedInst.setMatrixAt(i, dummy.matrix);
    if (irisIdx < 85 && i % 2 === 0) {
      irisInst.setMatrixAt(irisIdx++, dummy.matrix);
    }
  }
  reedInst.matrixAutoUpdate = false;
  irisInst.matrixAutoUpdate = false;
  reedInst.instanceMatrix.needsUpdate = true;
  irisInst.instanceMatrix.needsUpdate = true;
  shoreGroup.add(reedInst, irisInst);

  // Outer Left & Right Pond Shore Botanical Fill + NW/SW/NE/SE Pocket Feathering (eliminates sharp plaza-to-grass border!)
  const shoreLeafGeo = ctx.createBotanicalCanopyCardClusterGeometry(2.1, 1.1, 0.45);
  const shoreBloomGeo = ctx.createBotanicalCanopyCardClusterGeometry(1.85, 0.98, 0.56);
  const shoreFernGeo = ctx.createBotanicalCanopyCardClusterGeometry(1.75, 0.78, 0.28);
  const shoreLeafMat = new THREE.MeshStandardMaterial({
    color: '#3f7634',
    map: ctx.botanicalLeafTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const shoreAzaleaMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.sakuraBlossomSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });
  const shoreFernMat = new THREE.MeshStandardMaterial({
    color: '#528e42',
    map: ctx.texPack.bambooLeafSpray,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.80,
  });

  const shoreShrubCount = 240;
  const shoreFernCount = 320;
  const shoreShrubLeafInst = new THREE.InstancedMesh(shoreLeafGeo, shoreLeafMat, shoreShrubCount);
  shoreShrubLeafInst.name = 'OuterPondShoreShrubLeaves';
  const shoreShrubBloomInst = new THREE.InstancedMesh(shoreBloomGeo, shoreAzaleaMat, shoreShrubCount);
  shoreShrubBloomInst.name = 'OuterPondShoreAzaleas';
  const shoreFernInst = new THREE.InstancedMesh(shoreFernGeo, shoreFernMat, shoreFernCount);
  shoreFernInst.name = 'OuterPondShoreFerns';

  const shoreAzaleaColors = [
    new THREE.Color('#f48eb8'),
    new THREE.Color('#ffd6e6'),
    new THREE.Color('#d85a8e'),
    new THREE.Color('#c8b4f4'),
    new THREE.Color('#fff4f8'),
  ];

  let ssPlaced = 0;
  for (let i = 0; i < 640 && ssPlaced < shoreShrubCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = i < 420 ? 40.5 + rand() * 38.0 : 56.0 + rand() * 26.0;
    const sx = pondX + Math.cos(a) * rad;
    const sz = pondZ + Math.sin(a) * rad;
    if (Math.abs(sx) < 13.5) continue;
    if (Math.abs(sz + 40) < 10.5 && Math.abs(sx) > 52) continue;
    if (Math.hypot(sx - 56, sz - 16) < 12.5) continue;
    if (Math.hypot(sx + 25.5, sz - 15.5) < 6.5) continue;
    if (Math.hypot(sx + 46, sz + 14) < 5.5 || Math.hypot(sx - 42, sz + 6) < 6.5) continue;
    const sy = ctx.getHeight(sx, sz);
    if (sy < ctx.waterLevel + 0.25) continue;
    dummy.position.set(sx, sy - 0.06, sz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.72);
    dummy.updateMatrix();
    shoreShrubLeafInst.setMatrixAt(ssPlaced, dummy.matrix);
    shoreShrubBloomInst.setMatrixAt(ssPlaced, dummy.matrix);
    shoreShrubBloomInst.setColorAt(ssPlaced, shoreAzaleaColors[ssPlaced % shoreAzaleaColors.length]);
    ssPlaced++;
  }
  shoreShrubLeafInst.count = ssPlaced;
  shoreShrubBloomInst.count = ssPlaced;

  let sfPlaced = 0;
  for (let i = 0; i < 720 && sfPlaced < shoreFernCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = i < 480 ? 37.5 + rand() * 44.0 : 54.0 + rand() * 28.0;
    const fx = pondX + Math.cos(a) * rad;
    const fz = pondZ + Math.sin(a) * rad;
    if (Math.abs(fx) < 12.5) continue;
    if (Math.abs(fz + 40) < 9.5 && Math.abs(fx) > 52) continue;
    if (Math.hypot(fx - 56, fz - 16) < 11.5) continue;
    if (Math.hypot(fx + 25.5, fz - 15.5) < 6.0) continue;
    const fy = ctx.getHeight(fx, fz);
    if (fy < ctx.waterLevel + 0.12) continue;
    dummy.position.set(fx, fy - 0.05, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.78);
    dummy.updateMatrix();
    shoreFernInst.setMatrixAt(sfPlaced++, dummy.matrix);
  }
  shoreFernInst.count = sfPlaced;
  for (const inst of [shoreShrubLeafInst, shoreShrubBloomInst, shoreFernInst]) {
    inst.matrixAutoUpdate = false;
    inst.instanceMatrix.needsUpdate = true;
  }
  if (shoreShrubBloomInst.instanceColor) shoreShrubBloomInst.instanceColor.needsUpdate = true;
  shoreGroup.add(shoreShrubLeafInst, shoreShrubBloomInst, shoreFernInst);

  // NW, SW, NE, SE Outer Pocket Feathering: mossy boulders, stepping stones & low stone planters (r = 56..82m)
  const pocketBoulderParts: THREE.BufferGeometry[] = [];
  const pocketPlanterStoneParts: THREE.BufferGeometry[] = [];
  const pocketDirs = [
    [-1, -1], // NW
    [1, -1],  // NE
    [-1, 1],  // SW
    [1, 1],   // SE
  ];
  for (let q = 0; q < pocketDirs.length; q++) {
    const [sx, sz] = pocketDirs[q];
    const baseAng = Math.atan2(sz, sx);
    // 2 stone planters + boulder outcrops + stepping stone trails per quadrant pocket
    for (let k = 0; k < 2; k++) {
      const ang = baseAng + (k === 0 ? -0.22 : 0.22);
      const rad = 58.0 + k * 11.5;
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      if (Math.hypot(px - 56, pz - 16) < 13.0) continue;
      const py = ctx.getHeight(px, pz);
      if (py < ctx.waterLevel + 0.3) continue;

      // Sculpted granite planter ring
      const planter = new THREE.CylinderGeometry(1.75, 1.95, 0.44, 10);
      planter.translate(px, py + 0.22, pz);
      pocketPlanterStoneParts.push(planter);

      // Cluster of 3 mossy boulders flanking planter
      for (let b = 0; b < 3; b++) {
        const ba = ang + (b - 1) * 0.14;
        const br = rad + (b - 1) * 3.2;
        const bx = Math.cos(ba) * br + (b - 1) * 2.1;
        const bz = Math.sin(ba) * br + (1 - b) * 1.8;
        const by = ctx.getHeight(bx, bz);
        if (by < ctx.waterLevel + 0.2) continue;
        const rock = createSculptedRockGeometry(3200 + q * 31 + k * 11 + b, 1.35 + b * 0.35, 0.65 + b * 0.18, 1.2 + b * 0.3, 2);
        rock.rotateY(b * 1.1 + q);
        rock.translate(bx, by + 0.08, bz);
        pocketBoulderParts.push(rock);
      }

      // Curved tobi-ishi stepping-stone trail feathering outward into the perimeter grove
      for (let st = 0; st < 7; st++) {
        const stR = 46.0 + st * 4.4;
        const stA = ang + Math.sin(st * 0.65) * 0.08;
        const stx = Math.cos(stA) * stR;
        const stz = Math.sin(stA) * stR;
        const sty = ctx.getHeight(stx, stz);
        if (sty < ctx.waterLevel + 0.25) continue;
        const slab = new THREE.CylinderGeometry(0.52 + (st % 2) * 0.14, 0.60 + (st % 2) * 0.14, 0.16, 7);
        slab.scale(1.2, 1.0, 0.85);
        slab.rotateY(st * 0.75 + q);
        slab.translate(stx, sty + 0.03, stz);
        pocketPlanterStoneParts.push(slab);
      }
    }
  }
  if (pocketBoulderParts.length > 0) {
    shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(pocketBoulderParts, true), mats.mossyStone));
  }
  if (pocketPlanterStoneParts.length > 0) {
    shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(pocketPlanterStoneParts, true), mats.granite));
  }

  // Outer Shore Accent Leaning Sakura & Momiji Maple Trees framing left & right banks in 04 & 05
  const outerTreeWood: THREE.BufferGeometry[] = [];
  const outerTreeCanopy: Array<{ x: number; y: number; z: number; scale: number; isMaple: boolean }> = [];
  const accentSpots: Array<[number, number, boolean]> = [
    [-49, -36, false],
    [-54, -8, true],
    [-47, 14, false],
    [-58, -22, false],
    [49, -34, false],
    [56, -16, true],
    [54, 4, false],
    [-38, -56, true],
    [36, -54, false],
    [-56, 28, true],
    [60, -32, false],
    [-32, 34, false],
  ];
  for (let i = 0; i < accentSpots.length; i++) {
    const [tx, tz, isMaple] = accentSpots[i];
    const ty = ctx.getHeight(tx, tz);
    if (ty < ctx.waterLevel + 0.2) continue;
    const leanX = tx > 0 ? -1.4 : 1.4;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, ty - 0.2, tz),
      new THREE.Vector3(tx + leanX * 0.4, ty + 2.2, tz + 0.2),
      new THREE.Vector3(tx + leanX, ty + 4.4, tz - 0.15),
    ]);
    outerTreeWood.push(createTaperedBarkTubeGeometry(tCurve, 8, 0.26, 0.10, 7));
    const limb = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx + leanX * 0.65, ty + 3.1, tz),
      new THREE.Vector3(tx + leanX * 1.4, ty + 4.8, tz + (i % 2 === 0 ? 1.2 : -1.2)),
    ]);
    outerTreeWood.push(createTaperedBarkTubeGeometry(limb, 5, 0.13, 0.05, 6));
    outerTreeCanopy.push({ x: tx + leanX, y: ty + 5.1, z: tz, scale: 1.55, isMaple });
    outerTreeCanopy.push({
      x: tx + leanX * 1.35,
      y: ty + 4.9,
      z: tz + (i % 2 === 0 ? 1.2 : -1.2),
      scale: 1.25,
      isMaple,
    });
  }
  if (outerTreeWood.length > 0) {
    const owGeo = ctx.mergeNormalizedParts(outerTreeWood, true);
    const owPos = owGeo.attributes.position;
    const owCol = new Float32Array(owPos.count * 3).fill(1.0);
    owGeo.setAttribute('color', new THREE.BufferAttribute(owCol, 3));
    shoreGroup.add(new THREE.Mesh(owGeo, mats.sakuraBark));
  }
  const sakuraAccents = outerTreeCanopy.filter((c) => !c.isMaple);
  if (sakuraAccents.length > 0) {
    const accGeo = ctx.createBotanicalCanopyCardClusterGeometry(4.2, 2.6, 0);
    const accInst = new THREE.InstancedMesh(accGeo, mats.sakuraBlossom, sakuraAccents.length);
    accInst.name = 'OuterPondShoreSakuraCanopies';
    sakuraAccents.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      accInst.setMatrixAt(idx, dummy.matrix);
      accInst.setColorAt(idx, new THREE.Color(idx % 2 === 0 ? '#ffd8e8' : '#fff2f6'));
    });
    accInst.matrixAutoUpdate = false;
    accInst.instanceMatrix.needsUpdate = true;
    if (accInst.instanceColor) accInst.instanceColor.needsUpdate = true;
    shoreGroup.add(accInst);
  }
  const mapleAccents = outerTreeCanopy.filter((c) => c.isMaple);
  if (mapleAccents.length > 0) {
    const mapGeo = ctx.createBotanicalCanopyCardClusterGeometry(4.4, 2.5, 0);
    const mapMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: ctx.botanicalLeafTex,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.74,
    });
    const mapInst = new THREE.InstancedMesh(mapGeo, mapMat, mapleAccents.length);
    mapInst.name = 'OuterPondShoreMapleCanopies';
    mapleAccents.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, idx * 1.4, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      mapInst.setMatrixAt(idx, dummy.matrix);
      mapInst.setColorAt(idx, new THREE.Color(idx % 2 === 0 ? '#c84226' : '#e07a2c'));
    });
    mapInst.matrixAutoUpdate = false;
    mapInst.instanceMatrix.needsUpdate = true;
    if (mapInst.instanceColor) mapInst.instanceColor.needsUpdate = true;
    shoreGroup.add(mapInst);
  }

  // Left Pond Shore Vignette: Sheltered Tsukubai Stone Basin + Cedar Bench + Stone Tōrō Lantern
  const leftTsukubaiX = -45.5;
  const leftTsukubaiZ = -13.5;
  const leftTsukubaiY = ctx.getHeight(leftTsukubaiX, leftTsukubaiZ);
  shoreGroup.add(
    buildTsukubaiWithShishiOdoshi(ctx, mats, leftTsukubaiX, leftTsukubaiY, leftTsukubaiZ, 0.9, shishiPivots),
  );
  const leftBenchParts: THREE.BufferGeometry[] = [];
  const lbx = -46.8;
  const lbz = -8.5;
  const lby = ctx.getHeight(lbx, lbz);
  const lbTop = new THREE.BoxGeometry(2.4, 0.12, 0.78);
  lbTop.rotateY(1.35);
  lbTop.translate(lbx, lby + 0.50, lbz);
  leftBenchParts.push(lbTop);
  for (const sOff of [-0.75, 0.75]) {
    const leg = new THREE.BoxGeometry(0.14, 0.48, 0.64);
    leg.translate(sOff, 0.24, 0);
    leg.rotateY(1.35);
    leg.translate(lbx, lby, lbz);
    leftBenchParts.push(leg);
  }
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(leftBenchParts, true), mats.cedarWood));

  // Right Pond Shore Vignette: Waterside Cedar Viewing Deck (Kawa-doko) + Stepping-Stone Curve to Torii Promenade
  const deckX = 41.2;
  const deckZ = -6.0;
  const deckY = ctx.waterLevel + 0.95;
  const deckWoodParts: THREE.BufferGeometry[] = [];
  const deckStoneParts: THREE.BufferGeometry[] = [];
  const deckBambooParts: THREE.BufferGeometry[] = [];
  const deckGlows: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const deckBasaltParts: THREE.BufferGeometry[] = [];

  for (let p = 0; p < 10; p++) {
    const plank = new THREE.BoxGeometry(5.8, 0.14, 0.82);
    plank.translate(deckX, deckY, deckZ - 4.0 + p * 0.92);
    deckWoodParts.push(plank);
  }
  for (const px of [deckX - 2.4, deckX + 2.4]) {
    for (const pz of [deckZ - 3.8, deckZ + 4.0]) {
      const pile = new THREE.CylinderGeometry(0.15, 0.19, 2.2, 8);
      pile.translate(px, deckY - 1.1, pz);
      deckStoneParts.push(pile);
    }
  }
  // Low rustic bamboo rail along back/sides leaving pond edge & stepping stones open
  const railSide = new THREE.CylinderGeometry(0.05, 0.05, 8.6, 7);
  railSide.rotateX(Math.PI / 2);
  railSide.translate(deckX - 2.7, deckY + 0.78, deckZ + 0.15);
  deckBambooParts.push(railSide);
  for (const rz of [deckZ - 4.0, deckZ, deckZ + 4.2]) {
    const post = new THREE.CylinderGeometry(0.06, 0.07, 0.92, 7);
    post.translate(deckX - 2.7, deckY + 0.42, rz);
    deckBambooParts.push(post);
  }
  // Curved granite stepping-stone path (Tobi-ishi) from viewing deck toward East Torii promenade
  for (let s = 0; s < 12; s++) {
    const t = s / 11;
    const sx = 45.2 + t * 24.0 + Math.sin(t * Math.PI) * 3.2;
    const sz = -6.0 - t * 26.0;
    const sy = ctx.getHeight(sx, sz);
    const slab = new THREE.CylinderGeometry(0.54 + (s % 2) * 0.12, 0.62 + (s % 2) * 0.12, 0.18, 7);
    slab.scale(1.15, 1.0, 0.88);
    slab.rotateY(s * 0.7);
    slab.translate(sx, sy + 0.03, sz);
    deckStoneParts.push(slab);
  }
  // Outer shore stone Tōrō lanterns flanking left & right pond shore vignettes
  for (const [lx, lz] of [
    [-44.5, -17.5],
    [-43.0, 5.5],
    [43.8, -13.5],
    [44.5, 4.5],
  ] as Array<[number, number]>) {
    appendToroLanternParts(deckStoneParts, deckBasaltParts, deckGlows, lx, ctx.getHeight(lx, lz), lz, 0.94);
  }
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckWoodParts, true), mats.cedarWood));
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckStoneParts, true), mats.granite));
  shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckBambooParts, true), mats.bambooCulm));
  if (deckBasaltParts.length) {
    shoreGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(deckBasaltParts, true), mats.darkBasalt));
  }
  for (const g of deckGlows) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(g.sx, g.sy, g.sz), mats.lanternGlow);
    glow.position.set(g.x, g.y, g.z);
    shoreGroup.add(glow);
  }
  group.add(shoreGroup);

  // 4. Cascading Rocky Waterfall with Whitewater Plunge on the NW Pond Bank (-29, -50)
  const wf = new THREE.Group();
  wf.name = 'CentralPondWaterfall';
  wf.position.set(-29.0, ctx.waterLevel, -50.0);
  wf.rotation.y = Math.PI * 0.28;

  const wfRockParts: THREE.BufferGeometry[] = [];
  const cliffCoords: Array<[number, number, number, number, number, number]> = [
    [0, 2.2, -2.6, 3.6, 2.8, 2.4],
    [-2.8, 1.8, -1.2, 2.4, 2.2, 2.2],
    [2.8, 1.9, -1.1, 2.5, 2.3, 2.1],
    [-1.8, 0.9, 0.8, 1.8, 1.2, 1.6],
    [1.9, 0.95, 0.9, 1.9, 1.25, 1.6],
    [0, 1.15, -0.8, 2.4, 1.15, 1.5],
  ];
  cliffCoords.forEach(([rx, ry, rz, sx, sy, sz], idx) => {
    const rock = createSculptedRockGeometry(1400 + idx * 37, sx, sy, sz, 2);
    rock.translate(rx, ry, rz);
    wfRockParts.push(rock);
  });
  wf.add(new THREE.Mesh(ctx.mergeNormalizedParts(wfRockParts, true), mats.mossyStone));

  // Stepped glistening whitewater cascades & frothy plunge pool
  const cascadeUpper = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), mats.waterfallFoam);
  cascadeUpper.position.set(0, 2.65, -0.95);
  cascadeUpper.rotation.x = -0.34;
  const cascadeLower = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), mats.waterfallFoam);
  cascadeLower.position.set(0, 1.0, 0.55);
  cascadeLower.rotation.x = -0.32;
  const plungeFoam = new THREE.Mesh(new THREE.CircleGeometry(2.6, 18), mats.waterfallFoam);
  plungeFoam.rotation.x = -Math.PI / 2;
  plungeFoam.position.set(0, 0.06, 2.1);
  wf.add(cascadeUpper, cascadeLower, plungeFoam);
  group.add(wf);

  return group;
}

/**
 * Builds Landmark (6): Red-Bibbed Jizō Statues & Crimson/Gold Wagasa Paper Umbrellas with Tea Seating.
 */
function buildJizoAndWagasaTeaSeating(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SanctuaryJizoAndWagasaProps';

  // 1. 6 Red-Bibbed Jizō Bosatsu Guardian Statues
  const jizoGroup = new THREE.Group();
  jizoGroup.name = 'SanctuaryJizoStatues';
  const jizoCoords: Array<[number, number, number]> = [
    [-11.5, 25.0, 0.65],
    [-10.6, 26.2, 0.55],
    [11.5, 25.0, -0.65],
    [-9.5, -374.0, 0.35],
    [9.5, -374.0, -0.35],
    [-442.0, -34.0, -1.2],
  ];
  const jizoStoneParts: THREE.BufferGeometry[] = [];
  const jizoRedParts: THREE.BufferGeometry[] = [];

  // Sculpted LatheGeometry profiles for authentic Jizō Bosatsu statues (ZERO basic primitives!)
  const jizoPlinthProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.40, 0.0),
    new THREE.Vector2(0.36, 0.12),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0.35, 0.28),
    new THREE.Vector2(0.31, 0.34),
    new THREE.Vector2(0.01, 0.34),
  ];
  const jizoRobeProfile = [
    new THREE.Vector2(0.01, 0.32),
    new THREE.Vector2(0.28, 0.32),
    new THREE.Vector2(0.26, 0.52),
    new THREE.Vector2(0.23, 0.78),
    new THREE.Vector2(0.18, 0.94),
    new THREE.Vector2(0.11, 0.99),
    new THREE.Vector2(0.145, 1.08),
    new THREE.Vector2(0.155, 1.18),
    new THREE.Vector2(0.12, 1.29),
    new THREE.Vector2(0.01, 1.33),
  ];

  for (const [jx, jz, jRot] of jizoCoords) {
    const jy = ctx.getHeight(jx, jz);
    const localStone: THREE.BufferGeometry[] = [];
    const localRed: THREE.BufferGeometry[] = [];

    const plinth = new THREE.LatheGeometry(jizoPlinthProfile, 12);
    const body = new THREE.LatheGeometry(jizoRobeProfile, 14);
    // Folded sleeves & clasped prayer hands (gasshō)
    const sleeves = new THREE.SphereGeometry(0.19, 10, 8);
    sleeves.scale(1.22, 0.72, 0.85);
    sleeves.translate(0, 0.76, 0.08);
    const hands = new THREE.ConeGeometry(0.055, 0.15, 6);
    hands.translate(0, 0.82, 0.22);
    // Carved lotus-petal halo nimbus (kōhai)
    const haloShape = new THREE.Shape();
    haloShape.moveTo(0, 0.32);
    haloShape.bezierCurveTo(0.38, 0.44, 0.36, 1.15, 0, 1.48);
    haloShape.bezierCurveTo(-0.36, 1.15, -0.38, 0.44, 0, 0.32);
    const halo = new THREE.ExtrudeGeometry(haloShape, { depth: 0.06, bevelEnabled: false });
    halo.translate(0, 0, -0.20);
    localStone.push(plinth, body, sleeves, hands, halo);

    // Draped crimson cloth bib (yodarekake) curving over chest + knitted crimson cap
    const bibCurve = new THREE.SphereGeometry(0.22, 10, 8, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.25, Math.PI * 0.55);
    bibCurve.scale(1.0, 1.25, 0.85);
    bibCurve.translate(0, 0.86, 0.07);
    const cap = new THREE.SphereGeometry(0.162, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54);
    cap.translate(0, 1.17, 0);
    const capRim = new THREE.TorusGeometry(0.156, 0.022, 6, 14);
    capRim.rotateX(Math.PI / 2);
    capRim.translate(0, 1.17, 0);
    localRed.push(bibCurve, cap, capRim);

    for (const g of localStone) {
      g.rotateY(jRot);
      g.translate(jx, jy - 0.04, jz);
      jizoStoneParts.push(g);
    }
    for (const g of localRed) {
      g.rotateY(jRot);
      g.translate(jx, jy - 0.04, jz);
      jizoRedParts.push(g);
    }
  }
  jizoGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(jizoStoneParts, true), mats.mossyStone));
  jizoGroup.add(new THREE.Mesh(ctx.mergeNormalizedParts(jizoRedParts, true), mats.cushionRed));
  group.add(jizoGroup);

  // 2. 6 Traditional Crimson & Gold Wagasa Paper Umbrellas + Lacquered Red-Draped Tea Viewing Benches + Contact AO
  const wagasaGroup = new THREE.Group();
  wagasaGroup.name = 'TeaSeatingWagasaUmbrellas';
  const wagasaCoords: Array<[number, number, number, boolean]> = [
    [13.5, 19.5, -0.6, true],
    [-14.5, 19.0, 0.6, false],
    [39.5, -14.0, -1.4, true],
    [445.0, -28.0, 0.8, false],
    [-22.0, 440.0, 0.4, true],
    [22.0, 440.0, -0.4, false],
  ];
  const poleParts: THREE.BufferGeometry[] = [];
  const benchWoodParts: THREE.BufferGeometry[] = [];
  const benchClothParts: THREE.BufferGeometry[] = [];
  const redCanopyParts: THREE.BufferGeometry[] = [];
  const goldCanopyParts: THREE.BufferGeometry[] = [];
  const darkCapParts: THREE.BufferGeometry[] = [];
  const aoDiscGeo = new THREE.PlaneGeometry(1, 1);
  aoDiscGeo.rotateX(-Math.PI / 2);
  const aoMats: THREE.Matrix4[] = [];
  const aoDummy = new THREE.Object3D();

  for (const [wx, wz, wRot, isRed] of wagasaCoords) {
    const wy = ctx.getHeight(wx, wz);

    // Grounded stone umbrella base collar + bamboo shaft + top wooden finial cap
    const baseCollar = new THREE.CylinderGeometry(0.16, 0.22, 0.14, 10);
    baseCollar.translate(wx, wy + 0.07, wz);
    darkCapParts.push(baseCollar);

    const shaft = new THREE.CylinderGeometry(0.036, 0.044, 2.75, 8);
    shaft.translate(wx, wy + 1.38, wz);
    poleParts.push(shaft);

    const apexCap = new THREE.CylinderGeometry(0.06, 0.14, 0.10, 12);
    apexCap.translate(wx, wy + 2.84, wz);
    darkCapParts.push(apexCap);

    // 12 radial inner bamboo strut ribs under the parasol canopy
    for (let r = 0; r < 12; r++) {
      const ra = (r / 12) * Math.PI * 2;
      const rib = new THREE.CylinderGeometry(0.011, 0.014, 1.54, 4);
      rib.rotateZ(Math.PI / 2 + 0.28);
      rib.rotateY(ra);
      rib.translate(wx + Math.cos(ra) * 0.72, wy + 2.52, wz - Math.sin(ra) * 0.72);
      poleParts.push(rib);
    }

    const bx = wx + Math.cos(wRot) * 0.35;
    const bz = wz - Math.sin(wRot) * 0.35;
    // Lacquered slatted cedar tea bench + cross-stretchers
    const benchTop = new THREE.BoxGeometry(2.15, 0.11, 0.84);
    benchTop.rotateY(wRot);
    benchTop.translate(bx, wy + 0.48, bz);
    benchWoodParts.push(benchTop);

    for (const lx of [-0.76, 0.76]) {
      const leg = new THREE.BoxGeometry(0.12, 0.46, 0.70);
      leg.translate(lx, 0.23, 0);
      leg.rotateY(wRot);
      leg.translate(bx, wy, bz);
      benchWoodParts.push(leg);
    }

    // Woven crimson mōsen felt drape over tea bench
    const cloth = new THREE.BoxGeometry(1.98, 0.15, 0.90);
    cloth.rotateY(wRot);
    cloth.translate(bx, wy + 0.51, bz);
    benchClothParts.push(cloth);

    // Soft contact AO shadow beneath umbrella & bench
    aoDummy.position.set(bx, wy + 0.02, bz);
    aoDummy.rotation.set(0, wRot, 0);
    aoDummy.scale.set(3.2, 1, 2.6);
    aoDummy.updateMatrix();
    aoMats.push(aoDummy.matrix.clone());

    // Open 24-ribbed conical Wagasa parasol with radial fabric PBR
    const umbrella = new THREE.ConeGeometry(1.58, 0.50, 24, 1, true);
    umbrella.translate(wx, wy + 2.58, wz);
    if (isRed) {
      redCanopyParts.push(umbrella);
    } else {
      goldCanopyParts.push(umbrella);
    }
  }

  for (const [jx, jz] of jizoCoords) {
    aoDummy.position.set(jx, ctx.getHeight(jx, jz) + 0.02, jz);
    aoDummy.rotation.set(0, 0, 0);
    aoDummy.scale.set(1.25, 1, 1.25);
    aoDummy.updateMatrix();
    aoMats.push(aoDummy.matrix.clone());
  }

  const redMesh = new THREE.Mesh(ctx.mergeNormalizedParts(redCanopyParts, true), mats.wagasaRed);
  const goldMesh = new THREE.Mesh(ctx.mergeNormalizedParts(goldCanopyParts, true), mats.wagasaGold);
  const clothMesh = new THREE.Mesh(ctx.mergeNormalizedParts(benchClothParts, true), mats.cushionRed);
  redMesh.castShadow = !ctx.headless;
  goldMesh.castShadow = !ctx.headless;
  clothMesh.castShadow = !ctx.headless;
  wagasaGroup.add(
    new THREE.Mesh(ctx.mergeNormalizedParts(poleParts, true), mats.bambooCulm),
    new THREE.Mesh(ctx.mergeNormalizedParts(benchWoodParts, true), mats.cedarWood),
    new THREE.Mesh(ctx.mergeNormalizedParts(darkCapParts, true), mats.darkTimber),
    clothMesh,
    redMesh,
    goldMesh,
  );
  if (aoMats.length > 0) {
    const aoInst = new THREE.InstancedMesh(aoDiscGeo, mats.contactShadow, aoMats.length);
    aoInst.name = 'WagasaBenchContactAO';
    for (let i = 0; i < aoMats.length; i++) aoInst.setMatrixAt(i, aoMats[i]);
    aoInst.matrixAutoUpdate = false;
    aoInst.instanceMatrix.needsUpdate = true;
    wagasaGroup.add(aoInst);
  }
  group.add(wagasaGroup);

  return group;
}

/**
 * Builds Landmark (7): Carved Wooden Temple Bell Tower (Shōrō) with suspended Cast-Bronze
 * Bonshō temple bell, Shumoku striking log, dougong brackets, and corner chimes at (-19.5, -396.5).
 */
function buildTempleBellTowerShoro(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const cx = -19.5;
  const cz = -396.5;
  const baseY = ctx.getHeight(cx, cz);

  const shoro = new THREE.Group();
  shoro.name = 'TempleBellTowerShoro';
  shoro.position.set(cx, baseY, cz);

  const podium1 = new THREE.BoxGeometry(7.2, 0.72, 7.2);
  podium1.translate(0, 0.36, 0);
  const podium2 = new THREE.BoxGeometry(6.2, 0.68, 6.2);
  podium2.translate(0, 1.06, 0);
  const stoneParts: THREE.BufferGeometry[] = [podium1, podium2];
  for (let s = 0; s < 4; s++) {
    const step = new THREE.BoxGeometry(0.55, 0.32, 2.8);
    step.translate(3.55 + s * 0.42, 1.24 - s * 0.30, 0);
    stoneParts.push(step);
  }
  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));

  const deckY = 1.40;
  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 5.8), mats.cedarWood);
  floorDeck.position.y = deckY + 0.11;
  shoro.add(floorDeck);

  const vermParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 2.25, deckY + 0.18, sz * 2.25),
        new THREE.Vector3(sx * 1.92, deckY + 4.25, sz * 1.92),
      ]);
      vermParts.push(createTaperedBarkTubeGeometry(pCurve, 4, 0.22, 0.19, 10));

      const braceX = new THREE.BoxGeometry(0.16, 1.05, 0.16);
      braceX.rotateZ(sx * 0.72);
      braceX.translate(sx * 1.62, deckY + 3.55, sz * 1.92);
      timberParts.push(braceX);

      // Corner dougong bracket block
      const dougong = new THREE.BoxGeometry(0.56, 0.28, 0.56);
      dougong.translate(sx * 1.92, deckY + 4.28, sz * 1.92);
      vermParts.push(dougong);
    }
  }

  for (const sz of [-1.92, 1.92]) {
    const beamX = new THREE.BoxGeometry(4.5, 0.28, 0.24);
    beamX.translate(0, deckY + 4.15, sz);
    vermParts.push(beamX);
  }
  for (const sx of [-1.92, 1.92]) {
    const beamZ = new THREE.BoxGeometry(0.24, 0.28, 4.5);
    beamZ.translate(sx, deckY + 4.15, 0);
    vermParts.push(beamZ);
  }
  const bellBeam = new THREE.BoxGeometry(4.2, 0.36, 0.34);
  bellBeam.translate(0, deckY + 4.35, 0);
  timberParts.push(bellBeam);

  for (const side of [-2.45, 2.45]) {
    const railX = new THREE.BoxGeometry(5.1, 0.12, 0.14);
    railX.translate(0, deckY + 0.92, side);
    const railZ = new THREE.BoxGeometry(0.14, 0.12, 5.1);
    railZ.translate(side, deckY + 0.92, 0);
    timberParts.push(railX, railZ);
  }

  for (let r = 0; r < 16; r++) {
    const ra = (r / 16) * Math.PI * 2;
    const rafter = new THREE.BoxGeometry(0.12, 0.14, 3.8);
    rafter.rotateX(0.26);
    rafter.rotateY(ra);
    rafter.translate(Math.sin(ra) * 2.1, deckY + 4.72, Math.cos(ra) * 2.1);
    timberParts.push(rafter);
  }

  const vermMesh = new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion);
  vermMesh.castShadow = !ctx.headless;
  shoro.add(vermMesh);
  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(timberParts, true), mats.darkTimber));

  const roofMesh = new THREE.Mesh(
    ctx.createSolidPagodaRoofGeometry(8.8, 8.8, 2.2, 2.2, 2.25, 0.56, 0.24, 8, 8),
    mats.darkRoof,
  );
  roofMesh.position.y = deckY + 4.30;
  roofMesh.castShadow = !ctx.headless;
  shoro.add(roofMesh);

  for (const part of createLotusFinialParts(0, deckY + 6.52, 0, 1.05)) {
    goldParts.push(part);
  }

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, deckY + 4.20, 0);
  const bonshoProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.48, -0.05),
    new THREE.Vector2(0.62, -0.35),
    new THREE.Vector2(0.66, -1.05),
    new THREE.Vector2(0.72, -1.55),
    new THREE.Vector2(0.80, -1.85),
    new THREE.Vector2(0.70, -1.88),
    new THREE.Vector2(0.60, -1.60),
  ];
  const bonshoGeo = new THREE.LatheGeometry(bonshoProfile, 28);
  const dragonLoop = new THREE.TorusGeometry(0.14, 0.045, 8, 16);
  dragonLoop.translate(0, 0.05, 0);
  const bellParts: THREE.BufferGeometry[] = [bonshoGeo, dragonLoop];
  for (const ry of [-0.45, -1.10, -1.68]) {
    const band = new THREE.TorusGeometry(0.66 - ry * 0.06, 0.024, 6, 24);
    band.rotateX(Math.PI / 2);
    band.translate(0, ry, 0);
    bellParts.push(band);
  }
  bellPivot.add(new THREE.Mesh(ctx.mergeNormalizedParts(bellParts, true), mats.bronzeBell));

  const shumoku = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.25, 10), mats.cedarWood);
  shumoku.rotation.z = Math.PI / 2;
  shumoku.position.set(1.65, -1.48, 0);
  bellPivot.add(shumoku);
  for (const rx of [1.15, 2.15]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.55, 6), mats.cord);
    rope.position.set(rx, -0.72, 0);
    bellPivot.add(rope);
  }
  shoro.add(bellPivot);
  heroAnimatedPivots.push({ pivot: bellPivot, phase: 0.7, amp: 0.022 });

  const cornerChimeGeo = ctx.createBronzePagodaChimeGeometry();
  for (let c = 0; c < 4; c++) {
    const sx = c < 2 ? -1 : 1;
    const sz = c % 2 === 0 ? -1 : 1;
    const chimePivot = new THREE.Group();
    chimePivot.position.set(sx * 3.85, deckY + 4.36, sz * 3.85);
    const chimeMesh = new THREE.Mesh(cornerChimeGeo, mats.goldAccent);
    chimeMesh.scale.setScalar(1.35);
    chimePivot.add(chimeMesh);
    shoro.add(chimePivot);
    heroAnimatedPivots.push({ pivot: chimePivot, phase: 1.9 + c * 0.7, amp: 0.065 });
  }

  shoro.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
  return shoro;
}

/**
 * Builds Landmark (8): Pair of Komainu Stone Guardian Pillars flanking Temple Courtyard entrance.
 */
function buildKomainuGuardianPillars(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
): THREE.Group {
  const guardians = new THREE.Group();
  guardians.name = 'TempleKomainuGuardianPillars';

  for (const side of [-1, 1]) {
    const px = side * 7.2;
    const pz = -378.0;
    const py = ctx.getHeight(px, pz);
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    g.rotation.y = side < 0 ? 0.22 : -0.22;

    const parts: THREE.BufferGeometry[] = [];
    const p1 = new THREE.BoxGeometry(1.85, 0.34, 1.85);
    p1.translate(0, 0.17, 0);
    const p2 = new THREE.BoxGeometry(1.42, 1.05, 1.42);
    p2.translate(0, 0.86, 0);
    const pWaist = new THREE.BoxGeometry(1.24, 0.24, 1.24);
    pWaist.translate(0, 1.50, 0);
    const pTop = new THREE.BoxGeometry(1.56, 0.26, 1.56);
    pTop.translate(0, 1.75, 0);
    parts.push(p1, p2, pWaist, pTop);

    const yb = 1.88;
    const haunches = new THREE.SphereGeometry(0.42, 10, 8);
    haunches.scale(1.05, 0.92, 1.15);
    haunches.translate(0, yb + 0.36, -0.18);
    const chest = new THREE.SphereGeometry(0.46, 10, 8);
    chest.scale(1.02, 1.18, 0.96);
    chest.translate(0, yb + 0.78, 0.12);
    const head = new THREE.SphereGeometry(0.32, 10, 8);
    head.translate(0, yb + 1.24, 0.26);
    const muzzle = new THREE.BoxGeometry(0.32, 0.20, 0.30);
    muzzle.translate(0, yb + 1.16, 0.48);

    if (side > 0) {
      const lowerJaw = new THREE.BoxGeometry(0.26, 0.10, 0.26);
      lowerJaw.rotateX(0.35);
      lowerJaw.translate(0, yb + 1.02, 0.46);
      parts.push(lowerJaw);
    }

    for (const fx of [-0.24, 0.24]) {
      const foreLeg = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 8);
      foreLeg.translate(fx, yb + 0.36, 0.34);
      const ear = new THREE.ConeGeometry(0.10, 0.22, 5);
      ear.rotateZ(fx < 0 ? 0.3 : -0.3);
      ear.translate(fx * 0.95, yb + 1.52, 0.22);
      const maneCurl = new THREE.SphereGeometry(0.16, 7, 6);
      maneCurl.translate(fx * 1.25, yb + 1.12, 0.16);
      parts.push(foreLeg, ear, maneCurl);
    }

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, yb + 0.40, -0.50),
      new THREE.Vector3(0, yb + 0.82, -0.68),
      new THREE.Vector3(0, yb + 1.15, -0.45),
    ]);
    parts.push(createTaperedBarkTubeGeometry(tailCurve, 10, 0.13, 0.18, 7));
    parts.push(haunches, chest, head, muzzle);

    g.add(new THREE.Mesh(ctx.mergeNormalizedParts(parts, true), mats.granite));
    guardians.add(g);
  }

  return guardians;
}

function getInnerRingCanalRadius(theta: number): number {
  return 215 + 16 * Math.sin(4 * theta + 0.35) + 8 * Math.cos(8 * theta - 0.5);
}

/**
 * Builds Landmark (9): 2 Floating Water Tea Pavilions (Ukimidō) over the Inner Ring Canal.
 */
function buildFloatingWaterTeaPavilionsUkimido(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'FloatingWaterTeaPavilionsUkimido';
  const furinGeo = ctx.createFurinBellGeometry('dome');
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const tanzakuMat = new THREE.MeshStandardMaterial({
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });

  const thetas = [1.15, 2.00];
  thetas.forEach((theta, idx) => {
    const rCenter = getInnerRingCanalRadius(theta);
    const cx = Math.cos(theta) * rCenter;
    const cz = -20 + Math.sin(theta) * rCenter;
    const deckY = ctx.waterLevel + 1.05;

    const uki = new THREE.Group();
    uki.name = `UkimidoFloatingPavilion_${idx + 1}`;
    uki.position.set(cx, 0, cz);
    uki.rotation.y = -theta + Math.PI / 2;

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];
    const vermParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];

    const pileBottom = ctx.waterLevel - 2.35;
    const pileH = deckY - pileBottom;
    for (const sx of [-3.4, 0, 3.4]) {
      for (const sz of [-3.4, 0, 3.4]) {
        const pile = new THREE.CylinderGeometry(0.18, 0.22, pileH, 8);
        pile.translate(sx, pileBottom + pileH * 0.5, sz);
        stoneParts.push(pile);
      }
    }

    const deck = new THREE.BoxGeometry(8.8, 0.26, 8.8);
    deck.translate(0, deckY, 0);
    woodParts.push(deck);

    for (const side of [-4.2, 4.2]) {
      const railF = new THREE.BoxGeometry(8.6, 0.12, 0.14);
      railF.translate(0, deckY + 0.88, side);
      vermParts.push(railF);
      if (side < 0) {
        const railS = new THREE.BoxGeometry(0.14, 0.12, 8.6);
        railS.translate(side, deckY + 0.88, 0);
        vermParts.push(railS);
      } else {
        for (const gz of [-2.85, 2.85]) {
          const seg = new THREE.BoxGeometry(0.14, 0.12, 2.9);
          seg.translate(side, deckY + 0.88, gz);
          vermParts.push(seg);
        }
      }
    }

    const pierLen = 17.5;
    const pierDeck = new THREE.BoxGeometry(2.6, 0.22, pierLen);
    pierDeck.translate(0, deckY - 0.04, 4.4 + pierLen * 0.5);
    woodParts.push(pierDeck);
    for (const pzOff of [7.5, 12.5, 17.5, 21.0]) {
      for (const pxOff of [-1.1, 1.1]) {
        const pierPile = new THREE.CylinderGeometry(0.14, 0.17, pileH, 8);
        pierPile.translate(pxOff, pileBottom + pileH * 0.5, pzOff);
        stoneParts.push(pierPile);
      }
      for (const pxOff of [-1.22, 1.22]) {
        const post = new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8);
        post.translate(pxOff, deckY + 0.45, pzOff);
        vermParts.push(post);
        const cap = new THREE.SphereGeometry(0.11, 8, 6);
        cap.translate(pxOff, deckY + 1.02, pzOff);
        goldParts.push(cap);
      }
    }
    for (const pxOff of [-1.22, 1.22]) {
      const pierRail = new THREE.BoxGeometry(0.10, 0.10, pierLen);
      pierRail.translate(pxOff, deckY + 0.82, 4.4 + pierLen * 0.5);
      vermParts.push(pierRail);
    }

    for (const sx of [-2.9, 2.9]) {
      for (const sz of [-2.9, 2.9]) {
        const col = new THREE.CylinderGeometry(0.19, 0.22, 3.6, 10);
        col.translate(sx, deckY + 1.85, sz);
        vermParts.push(col);

        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.17, 0.44, 10),
          mats.lanternGlow,
        );
        lantern.position.set(sx * 1.15, deckY + 3.15, sz * 1.15);
        uki.add(lantern);
      }
    }

    const tatamiMatMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 4.4), mats.tatami);
    tatamiMatMesh.position.set(0, deckY + 0.18, 0);
    uki.add(tatamiMatMesh);

    const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.36, 12), mats.darkTimber);
    teaTable.position.set(0, deckY + 0.42, 0);
    uki.add(teaTable);

    for (let r = 0; r < 16; r++) {
      const ra = (r / 16) * Math.PI * 2;
      const rafter = new THREE.BoxGeometry(0.11, 0.13, 4.8);
      rafter.rotateX(0.26);
      rafter.rotateY(ra);
      rafter.translate(Math.sin(ra) * 2.5, deckY + 3.92, Math.cos(ra) * 2.5);
      woodParts.push(rafter);
    }

    const roof1 = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(10.6, 10.6, 3.8, 3.8, 1.8, 0.48, 0.22, 8, 8),
      mats.darkRoof,
    );
    roof1.position.y = deckY + 3.55;
    roof1.castShadow = !ctx.headless;
    const roof2 = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(6.2, 6.2, 0.6, 0.6, 1.5, 0.36, 0.18, 6, 6),
      mats.darkRoof,
    );
    roof2.position.y = deckY + 5.10;
    uki.add(roof1, roof2);

    for (const part of createLotusFinialParts(0, deckY + 6.58, 0, 0.95)) {
      goldParts.push(part);
    }

    for (let c = 0; c < 4; c++) {
      const sx = c < 2 ? -1 : 1;
      const sz = c % 2 === 0 ? -1 : 1;
      const pivot = new THREE.Group();
      pivot.position.set(sx * 4.55, deckY + 3.60, sz * 4.55);
      const bell = new THREE.Mesh(furinGeo, mats.goldAccent);
      bell.scale.setScalar(1.45);
      bell.position.y = -0.22;
      const ribbon = new THREE.Mesh(ribbonGeo, tanzakuMat);
      ribbon.scale.setScalar(1.35);
      ribbon.position.y = -0.28;
      pivot.add(bell, ribbon);
      uki.add(pivot);
      heroAnimatedPivots.push({ pivot, phase: 2.4 + idx * 1.1 + c * 0.6, amp: 0.08 });
    }

    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.mossyStone));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(vermParts, true), mats.vermilion));
    uki.add(new THREE.Mesh(ctx.mergeNormalizedParts(goldParts, true), mats.goldAccent));
    group.add(uki);
  });

  return group;
}

/**
 * Builds Landmark (10): 4 Ema Wish & Wind-Chime Arbors (Ema-kake) distributed across the sanctuary.
 */
function buildEmaWishArbors(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
  wishAnchors: THREE.Vector3[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SanctuaryEmaWishArbors';
  const furinGeo = ctx.createFurinBellGeometry('ribbed');
  const ribbonGeo = ctx.createFurinRibbonGeometry();
  const tanzakuMat = new THREE.MeshStandardMaterial({
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });

  const emaShape = new THREE.Shape();
  emaShape.moveTo(-0.11, -0.11);
  emaShape.lineTo(0.11, -0.11);
  emaShape.lineTo(0.11, 0.04);
  emaShape.lineTo(0, 0.13);
  emaShape.lineTo(-0.11, 0.04);
  emaShape.closePath();
  const emaPlaqueGeo = new THREE.ExtrudeGeometry(emaShape, { depth: 0.018, bevelEnabled: false });

  const emaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
  const emaPalette = [
    new THREE.Color('#f4d8a8'),
    new THREE.Color('#fde8ef'),
    new THREE.Color('#e8d2a6'),
    new THREE.Color('#f8f2e2'),
  ];

  const arborSpecs: Array<{ x: number; z: number; rotY: number }> = [
    { x: -30.5, z: 13.5, rotY: 0.72 },
    { x: 24.5, z: -402.0, rotY: -Math.PI / 2 },
    { x: 437.5, z: -16.5, rotY: 0.78 },
    { x: -32.0, z: 434.0, rotY: 0.45 },
  ];

  const dummy = new THREE.Object3D();

  arborSpecs.forEach((spec, idx) => {
    const ay = ctx.getHeight(spec.x, spec.z);
    const arbor = new THREE.Group();
    arbor.name = `EmaWishArbor_${idx + 1}`;
    arbor.position.set(spec.x, ay, spec.z);
    arbor.rotation.y = spec.rotY;

    if (idx === 0) {
      wishAnchors.push(new THREE.Vector3(spec.x, ay + 2.4, spec.z));
    }

    const stoneParts: THREE.BufferGeometry[] = [];
    const woodParts: THREE.BufferGeometry[] = [];

    for (const px of [-2.4, 2.4]) {
      for (const pz of [-0.65, 0.65]) {
        const plinth = new THREE.BoxGeometry(0.46, 0.28, 0.46);
        plinth.translate(px, 0.14, pz);
        stoneParts.push(plinth);
        const post = new THREE.CylinderGeometry(0.11, 0.13, 3.3, 8);
        post.translate(px, 1.88, pz);
        woodParts.push(post);
      }
      const crossZ = new THREE.BoxGeometry(0.14, 0.18, 1.5);
      crossZ.translate(px, 3.28, 0);
      woodParts.push(crossZ);
    }

    for (const ry of [1.45, 2.25, 2.95]) {
      const rail = new THREE.BoxGeometry(4.9, 0.10, 0.12);
      rail.translate(0, ry, 0);
      woodParts.push(rail);
    }

    arbor.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.granite));
    arbor.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));

    const roof = new THREE.Mesh(
      ctx.createSolidPagodaRoofGeometry(6.4, 2.5, 4.6, 0.35, 1.05, 0.24, 0.16, 6, 4),
      mats.darkRoof,
    );
    roof.position.y = 3.40;
    arbor.add(roof);

    const emaInst = new THREE.InstancedMesh(emaPlaqueGeo, emaMat, 28);
    for (let e = 0; e < 28; e++) {
      const row = e < 14 ? 0 : 1;
      const col = e % 14;
      const ex = -2.05 + col * 0.315;
      const ey = row === 0 ? 2.02 : 1.22;
      dummy.position.set(ex, ey, row === 0 ? 0.08 : -0.08);
      dummy.rotation.set(row === 0 ? 0.06 : -0.06, 0, ((e % 3) - 1) * 0.05);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      emaInst.setMatrixAt(e, dummy.matrix);
      emaInst.setColorAt(e, emaPalette[(e + idx) % emaPalette.length]);
    }
    emaInst.matrixAutoUpdate = false;
    emaInst.instanceMatrix.needsUpdate = true;
    if (emaInst.instanceColor) emaInst.instanceColor.needsUpdate = true;
    arbor.add(emaInst);

    for (let c = 0; c < 6; c++) {
      const cx = -2.0 + c * 0.8;
      const pivot = new THREE.Group();
      pivot.position.set(cx, 3.25, 0.92);
      const bell = new THREE.Mesh(furinGeo, mats.goldAccent);
      bell.scale.setScalar(1.25);
      bell.position.y = -0.18;
      const ribbon = new THREE.Mesh(ribbonGeo, tanzakuMat);
      ribbon.scale.setScalar(1.15);
      ribbon.position.y = -0.24;
      pivot.add(bell, ribbon);
      arbor.add(pivot);
      heroAnimatedPivots.push({ pivot, phase: idx * 1.3 + c * 0.65, amp: 0.09 });
    }
    for (const lx of [-2.45, 2.45]) {
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.13, 0.36, 8),
        mats.lanternGlow,
      );
      lantern.position.set(lx, 2.92, 0.82);
      arbor.add(lantern);
    }

    group.add(arbor);
  });

  return group;
}

/**
 * Builds Landmark (11): Bamboo Stream Tea House (Chashitsu) overlooking the terraced lotus stream
 * at (-446, -50).
 */
function buildBambooStreamTeaHouse(
  ctx: WindChimeBuilderContext,
  mats: HeroMaterials,
  heroAnimatedPivots: HeroAnimatedPivot[],
): THREE.Group {
  const cx = -446.0;
  const cz = -50.0;
  const groundY = ctx.getHeight(cx, cz);

  const teaHouse = new THREE.Group();
  teaHouse.name = 'BambooStreamTeaHouse';
  teaHouse.position.set(cx, groundY, cz);
  teaHouse.rotation.y = -Math.PI * 0.58;

  const stoneParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const bambooParts: THREE.BufferGeometry[] = [];

  for (const sx of [-4.4, 0, 4.4]) {
    for (const sz of [-3.2, 0, 3.2]) {
      const pier = new THREE.CylinderGeometry(0.24, 0.30, 1.35, 8);
      pier.translate(sx, 0.15, sz);
      stoneParts.push(pier);
    }
  }
  for (let s = 0; s < 5; s++) {
    const step = new THREE.CylinderGeometry(0.55, 0.62, 0.18, 9);
    step.translate(s % 2 === 0 ? -0.35 : 0.35, 0.10 + s * 0.06, 4.2 + s * 1.15);
    stoneParts.push(step);
  }

  const deckY = 0.82;
  const engawa = new THREE.BoxGeometry(9.8, 0.24, 7.4);
  engawa.translate(0, deckY, 0);
  woodParts.push(engawa);

  const tatamiDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 4.8), mats.tatami);
  tatamiDeck.position.set(0, deckY + 0.18, -0.45);
  teaHouse.add(tatamiDeck);

  for (const sx of [-4.4, -3.2, 3.2, 4.4]) {
    for (const sz of [-3.1, 3.1]) {
      if (Math.abs(sx) === 4.4 && sz === -3.1) continue;
      const post = new THREE.CylinderGeometry(0.13, 0.15, 3.55, 8);
      post.translate(sx, deckY + 1.85, sz);
      darkParts.push(post);
    }
  }
  for (const sx of [-4.4, 4.4]) {
    const rail = new THREE.CylinderGeometry(0.05, 0.05, 6.2, 8);
    rail.rotateX(Math.PI / 2);
    rail.translate(sx, deckY + 0.92, 0);
    bambooParts.push(rail);
  }
  const backRail = new THREE.CylinderGeometry(0.05, 0.05, 8.8, 8);
  backRail.rotateZ(Math.PI / 2);
  backRail.translate(0, deckY + 0.92, -3.1);
  bambooParts.push(backRail);

  const shojiCore = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.75, 4.0), mats.shojiGlow);
  shojiCore.position.set(0, deckY + 1.62, -0.45);
  teaHouse.add(shojiCore);
  for (const mx of [-2.0, -0.7, 0.7, 2.0]) {
    const vBar = new THREE.BoxGeometry(0.10, 2.8, 4.12);
    vBar.translate(mx, deckY + 1.62, -0.45);
    darkParts.push(vBar);
  }
  for (const my of [0.85, 1.65, 2.45]) {
    const hBar = new THREE.BoxGeometry(6.12, 0.10, 4.12);
    hBar.translate(0, deckY + my, -0.45);
    darkParts.push(hBar);
  }

  const teaTable = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.34, 0.92), mats.darkTimber);
  teaTable.position.set(0, deckY + 0.38, 2.25);
  teaHouse.add(teaTable);
  for (const cxOff of [-1.05, 1.05]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 0.68), mats.cushionRed);
    cushion.position.set(cxOff, deckY + 0.22, 2.25);
    teaHouse.add(cushion);
  }

  for (let r = -5; r <= 5; r++) {
    const rafter = new THREE.BoxGeometry(0.10, 0.12, 9.2);
    rafter.translate(r * 0.95, deckY + 3.68, 0);
    darkParts.push(rafter);
  }

  const roof = new THREE.Mesh(
    ctx.createSolidPagodaRoofGeometry(12.2, 9.8, 4.4, 2.0, 2.45, 0.50, 0.24, 8, 6),
    mats.darkRoof,
  );
  roof.position.y = deckY + 3.42;
  teaHouse.add(roof);

  const bambooChimeGeo = ctx.createBambooTubularChimeGeometry();
  for (let c = 0; c < 6; c++) {
    const bx = -3.2 + c * 1.28;
    const pivot = new THREE.Group();
    pivot.position.set(bx, deckY + 3.32, 3.85);
    const chimeMesh = new THREE.Mesh(bambooChimeGeo, mats.charredBamboo);
    chimeMesh.scale.setScalar(0.92);
    chimeMesh.position.y = -0.25;
    pivot.add(chimeMesh);
    teaHouse.add(pivot);
    heroAnimatedPivots.push({ pivot, phase: 3.1 + c * 0.72, amp: 0.085 });
  }
  for (const lx of [-4.2, 4.2]) {
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.15, 0.42, 8),
      mats.lanternGlow,
    );
    lantern.position.set(lx, deckY + 3.02, 3.35);
    teaHouse.add(lantern);
  }

  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(stoneParts, true), mats.mossyStone));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(woodParts, true), mats.cedarWood));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(darkParts, true), mats.darkTimber));
  teaHouse.add(new THREE.Mesh(ctx.mergeNormalizedParts(bambooParts, true), mats.bambooCulm));

  return teaHouse;
}

/**
 * Freezes local transform updates on static landmark meshes while leaving animated
 * chime, bell, Koi, and Shishi-odoshi pivots dynamic.
 */
function freezeStaticTransforms(
  root: THREE.Object3D,
  animatedPivots: HeroAnimatedPivot[],
  koiPivots: KoiSwimPivot[],
  shishiPivots: THREE.Object3D[],
): void {
  const animatedSet = new Set<THREE.Object3D>();
  for (const entry of animatedPivots) {
    entry.pivot.traverse((child) => animatedSet.add(child));
  }
  for (const koi of koiPivots) {
    koi.pivot.traverse((child) => animatedSet.add(child));
  }
  for (const sp of shishiPivots) {
    sp.traverse((child) => animatedSet.add(child));
  }
  root.traverse((obj) => {
    if (animatedSet.has(obj)) return;
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
}

/**
 * Builds all grounded hero & architectural sanctuary landmarks across the 5 districts.
 * Attaches animation & mood hooks on `group.userData`:
 * - `koiSwimPivots`: KoiSwimPivot[] (24 animated Koi circling Central Pond)
 * - `shishiOdoshiPivots`: THREE.Object3D[] (2 bamboo water rockers)
 * - `emissiveLanternMaterials`: THREE.MeshStandardMaterial[] (lanternGlow, shojiGlow, chochinRedGlow)
 * - `uplightGroup`: THREE.Group (Hero Sakura upward sunset/night spotlight cones)
 * - `heroSakuraWishAnchors`: THREE.Vector3[] (world anchor points for hanging user Tanzaku wishes)
 */
export function buildWindChimeHeroLandmarks(
  ctx: WindChimeBuilderContext,
): WindChimeHeroLandmarksResult {
  const group = new THREE.Group();
  group.name = 'WindChimeHeroLandmarks';
  const heroAnimatedPivots: HeroAnimatedPivot[] = [];
  const koiSwimPivots: KoiSwimPivot[] = [];
  const shishiPivots: THREE.Object3D[] = [];
  const wishAnchors: THREE.Vector3[] = [];

  const mats = createHeroMaterials(ctx);

  const { group: heroSakuraGroup, uplightGroup } = buildMonumentalHeroSakuraIsland(
    ctx,
    mats,
    heroAnimatedPivots,
    shishiPivots,
    wishAnchors,
  );
  group.add(heroSakuraGroup);
  group.add(buildTaikoBashiVermilionBridge(ctx, mats));
  group.add(buildFushimiInariToriiTunnel(ctx, mats));
  group.add(buildPagodaArchitecturalEnrichment(ctx, mats));
  group.add(buildCentralPondLifeAndWaterfall(ctx, mats, koiSwimPivots, shishiPivots));
  group.add(buildJizoAndWagasaTeaSeating(ctx, mats));
  group.add(buildTempleBellTowerShoro(ctx, mats, heroAnimatedPivots));
  group.add(buildKomainuGuardianPillars(ctx, mats));
  group.add(buildFloatingWaterTeaPavilionsUkimido(ctx, mats, heroAnimatedPivots));
  group.add(buildEmaWishArbors(ctx, mats, heroAnimatedPivots, wishAnchors));
  group.add(buildBambooStreamTeaHouse(ctx, mats, heroAnimatedPivots));

  group.userData.koiSwimPivots = koiSwimPivots;
  group.userData.shishiOdoshiPivots = shishiPivots;
  group.userData.emissiveLanternMaterials = [
    mats.lanternGlow,
    mats.shojiGlow,
    mats.chochinRedGlow,
  ];
  group.userData.uplightGroup = uplightGroup;
  group.userData.heroSakuraWishAnchors = wishAnchors;

  freezeStaticTransforms(group, heroAnimatedPivots, koiSwimPivots, shishiPivots);

  return { group, heroAnimatedPivots };
}
