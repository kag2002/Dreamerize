import * as THREE from 'three';
import type { ResourceScope } from '../../../framework/ResourceScope';

/**
 * Selective HDR Bloom & ACES Filmic exposure configuration calibrated so ONLY
 * emissive lantern cores, glowing gold rims, hoa dang, and gold dust produce a
 * silky halo while red lacquer and hoanh phi calligraphy remain razor-sharp.
 */
export const SELECTIVE_BLOOM_CONFIG = {
  threshold: 0.98,
  strength: 0.62,
  radius: 0.72,
  toneMappingExposure: 1.12,
} as const;

export const NIGHT_HORIZON_COLOR = 0x0c0e1a;

/**
 * Builds a procedural Night-Lantern PMREM environment texture for glossy lacquer
 * clearcoat reflections, 24K gold leaf highlights, and iridescent nacre shimmer.
 * Combines a deep indigo twilight sky gradient with warm amber lantern bounce
 * panels and a soft silver-blue moonlight accent strip.
 */
export function createNightLanternPMREM(
  renderer: THREE.WebGLRenderer,
  scope: ResourceScope,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070b17);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Procedural indigo twilight gradient dome inside the PMREM capture scene
  const domeGeo = new THREE.SphereGeometry(28, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 ground = vec3(0.04, 0.024, 0.018);
        vec3 horizon = vec3(0.09, 0.075, 0.12);
        vec3 midSky = vec3(0.035, 0.065, 0.13);
        vec3 zenith = vec3(0.012, 0.022, 0.05);
        vec3 col = h < 0.0
          ? mix(horizon, ground, smoothstep(0.0, -0.45, h))
          : mix(mix(horizon, midSky, smoothstep(0.0, 0.35, h)), zenith, smoothstep(0.28, 0.9, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposableGeos.push(domeGeo);
  disposableMats.push(domeMat);

  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposableGeos.push(geo);
    disposableMats.push(mat);
  };

  // Warm lantern reflection softboxes (tempered so dark lacquer ground stays deep obsidian, not beige)
  addPanel(12, 5.5, 0xffb347, 1.75, [12, 6, 12], [0, 0, 0]);
  addPanel(10, 5.0, 0xff9a34, 1.55, [-12, 5, 11], [0, 0, 0]);
  addPanel(18, 2.8, 0xf5cc70, 1.25, [0, 14, -4], [0, 0, 0]);

  // Cool silver-blue moonlight bounce strip (upper-left) to spark turquoise/violet iridescence
  addPanel(11, 7.5, 0x8cb8f0, 2.3, [-14, 13, -10], [0, 0, 0]);
  // Soft cyan-pearl grazing strip on opposite flank
  addPanel(10, 5.5, 0x7bc5d8, 1.6, [15, 9, -11], [0, 0, 0]);
  // Subtle vermilion lacquer reflection low near horizon
  addPanel(16, 3.2, 0x9c2c1b, 0.85, [0, -2.5, 14], [0, 1, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);

  for (const g of disposableGeos) g.dispose();
  for (const m of disposableMats) m.dispose();
  pmrem.dispose();

  return scope.trackTexture(rt.texture);
}

export interface CinematicAtmosphereHandles {
  fog: THREE.FogExp2;
  moonLight: THREE.DirectionalLight;
  warmKeyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  grazingLights: THREE.Light[];
}

/**
 * Reconstructs the sanctuary lighting rig with cinematic warm-cool contrast,
 * architectural grazing & up-lighting on Tam Quan eaves (zero plaque blowout),
 * cool indigo fill separating flanking scenes, and deep night FogExp2.
 * Strictly preserves a single shadow-casting DirectionalLight for 60 FPS performance.
 */
export function setupCinematicLightingAndFog(
  scene: THREE.Scene,
  root: THREE.Group,
  fogDensity: number,
): CinematicAtmosphereHandles {
  scene.background = new THREE.Color(NIGHT_HORIZON_COLOR);
  const fog = new THREE.FogExp2(NIGHT_HORIZON_COLOR, fogDensity);
  scene.fog = fog;

  // 1. Cool-Warm Environment Fill (eliminates crushed blacks on flanking landscapes)
  const hemiLight = new THREE.HemisphereLight(0x1c3154, 0x21150e, 0.62);
  hemiLight.name = 'NightIndigoHemisphereFill';
  root.add(hemiLight);

  // 2. Oblique Cool Silver-Blue Moonlight DirectionalLight (separates silhouettes & water)
  const moonLight = new THREE.DirectionalLight(0x7aa2e3, 0.52);
  moonLight.name = 'SilverMoonDirectionalLight';
  moonLight.position.set(-48, 58, 22);
  root.add(moonLight);

  // 3. Single Shadow-Casting Warm Directional Key (restrained intensity so plaques never clip)
  const warmKeyLight = new THREE.DirectionalLight(0xffdfb0, 1.18);
  warmKeyLight.name = 'SanctuaryWarmKeyLight';
  warmKeyLight.position.set(58, 68, 54);
  warmKeyLight.castShadow = true;
  warmKeyLight.shadow.mapSize.set(1024, 1024);
  warmKeyLight.shadow.camera.near = 4;
  warmKeyLight.shadow.camera.far = 440;
  warmKeyLight.shadow.camera.left = -225;
  warmKeyLight.shadow.camera.right = 225;
  warmKeyLight.shadow.camera.top = 225;
  warmKeyLight.shadow.camera.bottom = -225;
  warmKeyLight.shadow.bias = -0.0005;
  warmKeyLight.shadow.normalBias = 0.02;
  root.add(warmKeyLight);

  const grazingLights: THREE.Light[] = [];

  // 4. Architectural Grazing & Up-Lighting on Tam Quan Gate (NO frontal light blasting Hoanh Phi!)
  // Low amber SpotLights positioned near column bases grazing upward onto curved eaves & gold trim
  const grazingSpecs: Array<{
    name: string;
    pos: [number, number, number];
    target: [number, number, number];
    color: number;
    intensity: number;
    distance: number;
    angle: number;
  }> = [
    {
      name: 'TamQuan_UpGrazing_West',
      pos: [-4.5, 1.35, 35.1],
      target: [-2.6, 8.8, 33.5],
      color: 0xff9f32,
      intensity: 24,
      distance: 22,
      angle: 0.66,
    },
    {
      name: 'TamQuan_UpGrazing_East',
      pos: [4.5, 1.35, 35.1],
      target: [2.6, 8.8, 33.5],
      color: 0xff9f32,
      intensity: 24,
      distance: 22,
      angle: 0.66,
    },
    {
      name: 'Palace_UpGrazing_West',
      pos: [-6.8, 2.9, -25.2],
      target: [-3.5, 10.2, -31.5],
      color: 0xffa63b,
      intensity: 26,
      distance: 28,
      angle: 0.68,
    },
    {
      name: 'Palace_UpGrazing_East',
      pos: [6.8, 2.9, -25.2],
      target: [3.5, 10.2, -31.5],
      color: 0xffa63b,
      intensity: 26,
      distance: 28,
      angle: 0.68,
    },
  ];

  for (const spec of grazingSpecs) {
    const spot = new THREE.SpotLight(
      spec.color,
      spec.intensity,
      spec.distance,
      spec.angle,
      0.82,
      1.45,
    );
    spot.name = spec.name;
    spot.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    const targetObj = new THREE.Object3D();
    targetObj.position.set(spec.target[0], spec.target[1], spec.target[2]);
    root.add(targetObj);
    spot.target = targetObj;
    root.add(spot);
    grazingLights.push(spot);
  }

  // 5. Warm Rim Glow behind Tam Quan Hoanh Phi + Sanctum Interior Radiance + Flanking Vignette Pools
  const accentPools: Array<[string, number, number, number, number, number, number]> = [
    // Soft warm rim glow behind Tam Quan upper story & inner arch (creates layered depth, zero glare)
    ['TamQuan_RimBacklight', 0, 6.8, 31.4, 0xff8c24, 16, 26],
    // Gentle warm lantern warmth along the foreground promenade
    ['Avenue_SouthLanternGlow', 0, 2.9, 46.2, 0xff9e34, 11, 22],
    // West Exploration Hook: Ben Thuy Dinh & Rotating Bronze Drum uplight
    ['WestIslet_BronzeDrumGlow', -18.5, 3.8, 27.0, 0xffaa38, 22, 30],
    // East Exploration Hook: Vuon Tre Dem & Den Keo Quan / Ceramics warm showcase
    ['EastIslet_BambooLanternGlow', 18.5, 3.6, 27.0, 0xffa436, 22, 30],
    // Zone 2 Water Pavilion warm core
    ['WaterPavilion_WarmCore', 0, 4.8, 6.0, 0xffa438, 24, 34],
    // Zone 3 Palace interior sanctum glow radiating outward through the hall
    ['Palace_SanctumInteriorGlow', 0, 6.4, -31.8, 0xff982c, 34, 46],
    // Outer Realms (Zones 6..20) preserved so all 20 realms remain richly illuminated
    ['Zone6_PagodaGlow', 74.0, 12.0, -58.0, 0xffc468, 36, 60],
    ['Zone7_11_EastGlow', 96.0, 8.0, 12.0, 0xffb64e, 40, 68],
    ['Zone8_CoveGlow', -68.0, 6.8, 54.0, 0xffbe6a, 34, 58],
    ['Zone10_CitadelGlow', 0.0, 11.0, -76.0, 0xffbb5c, 50, 72],
    ['Zone9_12_WestCoolGlow', -94.0, 9.6, -12.0, 0x9ac6e8, 40, 68],
    ['Zone13_HarborGlow', 0.0, 11.5, 92.0, 0xffbb5c, 50, 76],
    ['Zone14_HighlandGlow', 110.0, 12.5, -88.0, 0xffc268, 52, 78],
    ['Zone15_CeramicGlow', 110.0, 11.5, 88.0, 0xffba5c, 52, 78],
    ['Zone16_AcademyGlow', -110.0, 12.5, -88.0, 0xffc268, 52, 78],
    ['Zone17_MekongGlow', -110.0, 11.5, 88.0, 0xffba5c, 52, 78],
    ['Zone18_ChamHoiAnGlow', 158.0, 12.8, 0.0, 0xffbc60, 58, 84],
    ['Zone19_HueNW_Glow', -158.0, 13.0, 0.0, 0xffc470, 58, 84],
    ['Zone20_SummitGlow', 0.0, 14.5, -158.0, 0xffc86c, 64, 90],
  ];

  for (const [name, lx, ly, lz, color, intensity, distance] of accentPools) {
    const pt = new THREE.PointLight(color, intensity, distance, 1.55);
    pt.name = name;
    pt.position.set(lx, ly, lz);
    root.add(pt);
    grazingLights.push(pt);
  }

  return {
    fog,
    moonLight,
    warmKeyLight,
    hemiLight,
    grazingLights,
  };
}
