import * as THREE from 'three';
import type {
  FurinBellVariant,
  HeroAnimatedPivot,
  WindChimeBuilderContext,
  WindChimeHeroLandmarksResult,
} from '../windChimeBuilderTypes';
import {
  createForegroundLotusFlowerParts,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createSculptedRockGeometry,
} from '../../vietnam/vietnamGeometryHelpers';



export interface KoiSwimPivot {
  pivot: THREE.Object3D;
  tailPivot: THREE.Object3D;
  speed: number;
  phase: number;
  baseY: number;
}


export interface HeroMaterials {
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


export /**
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


export /**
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


export /**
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


export function applyBacklitSubsurface(mat: THREE.MeshStandardMaterial, sssHex = '#ffc4d8', strength = 0.42): void {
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


export function createHeroMaterials(ctx: WindChimeBuilderContext): HeroMaterials {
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


export /**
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


export /**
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


export /**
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
