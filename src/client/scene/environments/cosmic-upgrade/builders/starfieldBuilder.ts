import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';

export interface StarfieldHandle {
  group: THREE.Group;
  materials: THREE.ShaderMaterial[];
  update(elapsedTime: number): void;
}

function createStarPointsMaterial(hasSpikes: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 }
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aTwinkleSpeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;
        vTwinkle = 0.72 + 0.28 * sin(uTime * aTwinkleSpeed + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(10.0, -mvPos.z);
        gl_PointSize = clamp(aSize * uPixelRatio * (420.0 / dist), 0.8, ${hasSpikes ? '14.0' : '4.2'});
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p);
        float edgeMask = smoothstep(0.5, 0.34, d);
        if (edgeMask <= 0.001) discard;
        float core = exp(-d * d * ${hasSpikes ? '56.0' : '26.0'});
        float halo = exp(-d * ${hasSpikes ? '6.5' : '8.0'}) * ${hasSpikes ? '0.52' : '0.32'};
        ${
          hasSpikes
            ? `
        float spikeH = exp(-abs(p.y) * 42.0) * exp(-abs(p.x) * 5.2) * 0.65;
        float spikeV = exp(-abs(p.x) * 42.0) * exp(-abs(p.y) * 5.2) * 0.65;
        float intensity = (core + halo + spikeH + spikeV) * vTwinkle * edgeMask;
        `
            : `
        float intensity = (core + halo) * vTwinkle * edgeMask;
        `
        }
        if (intensity < 0.015) discard;
        vec3 col = mix(vColor, vec3(1.0), core * 0.7);
        gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
      }
    `
  });
}

function sampleSpectralColor(rand: () => number, out: THREE.Color): void {
  const t = rand();
  if (t < 0.22) {
    // O/B hot blue-white
    out.setRGB(0.68, 0.82, 1.0);
  } else if (t < 0.55) {
    // A/F crisp white
    out.setRGB(0.95, 0.97, 1.0);
  } else if (t < 0.80) {
    // G warm yellow-white
    out.setRGB(1.0, 0.92, 0.74);
  } else if (t < 0.94) {
    // K amber-orange
    out.setRGB(1.0, 0.72, 0.45);
  } else {
    // M deep crimson-orange
    out.setRGB(1.0, 0.52, 0.36);
  }
}

/**
 * Builds a multi-layer deep starfield with spectral colors, dense glowing star clusters
 * (matching reference image 1), and hero bright stars with 4-point diffraction spikes.
 */
export function buildDeepStarfieldSystem(parent: THREE.Scene): StarfieldHandle {
  const rand = mulberry32(99103);
  const group = new THREE.Group();
  group.name = 'DeepCosmicStarfield';

  // Layer 1: 45,000 dense micro-stars + clustered stars
  const starCount = 45000;
  const positions = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const colors = new Float32Array(starCount * 3);
  const phases = new Float32Array(starCount);
  const speeds = new Float32Array(starCount);
  const col = new THREE.Color();

  // 4 dense star cluster centers (like reference image 1)
  const clusterCenters = [
    new THREE.Vector3(-180, 95, -420).normalize(),
    new THREE.Vector3(240, -60, 310).normalize(),
    new THREE.Vector3(-320, -110, 180).normalize(),
    new THREE.Vector3(90, 220, -350).normalize()
  ];

  const dir = new THREE.Vector3();
  for (let i = 0; i < starCount; i++) {
    const r = 420 + rand() * 380;
    if (i < 14000) {
      // Dense star cluster distribution
      const c = clusterCenters[i % clusterCenters.length];
      const spread = 0.08 + Math.pow(rand(), 1.8) * 0.34;
      dir
        .set(
          c.x + (rand() - 0.5) * spread * 2.0,
          c.y + (rand() - 0.5) * spread * 2.0,
          c.z + (rand() - 0.5) * spread * 2.0
        )
        .normalize();
      positions[i * 3] = dir.x * r;
      positions[i * 3 + 1] = dir.y * r;
      positions[i * 3 + 2] = dir.z * r;
      sizes[i] = 0.65 + Math.pow(rand(), 2.4) * 2.4;
      // Cluster stars lean sapphire-blue & diamond white
      if (rand() < 0.65) {
        col.setRGB(0.66 + rand() * 0.25, 0.78 + rand() * 0.2, 1.0);
      } else {
        sampleSpectralColor(rand, col);
      }
    } else {
      // Full-sphere uniform distribution
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      sizes[i] = 0.55 + Math.pow(rand(), 3.4) * 2.2;
      sampleSpectralColor(rand, col);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    phases[i] = rand() * Math.PI * 2;
    speeds[i] = 0.5 + rand() * 2.2;
  }

  const baseGeo = new THREE.BufferGeometry();
  baseGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  baseGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  baseGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  baseGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  baseGeo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(speeds, 1));

  const baseMat = createStarPointsMaterial(false);
  const baseStars = new THREE.Points(baseGeo, baseMat);
  baseStars.name = 'BackgroundStarfield';
  group.add(baseStars);

  // Layer 2: 260 Hero bright stars with 4-point diffraction spikes
  const heroCount = 260;
  const hPos = new Float32Array(heroCount * 3);
  const hSizes = new Float32Array(heroCount);
  const hColors = new Float32Array(heroCount * 3);
  const hPhases = new Float32Array(heroCount);
  const hSpeeds = new Float32Array(heroCount);

  for (let i = 0; i < heroCount; i++) {
    const r = 460 + rand() * 240;
    if (i < 120) {
      const c = clusterCenters[i % clusterCenters.length];
      const spread = 0.24;
      dir
        .set(
          c.x + (rand() - 0.5) * spread * 2.0,
          c.y + (rand() - 0.5) * spread * 2.0,
          c.z + (rand() - 0.5) * spread * 2.0
        )
        .normalize();
      hPos[i * 3] = dir.x * r;
      hPos[i * 3 + 1] = dir.y * r;
      hPos[i * 3 + 2] = dir.z * r;
    } else {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      hPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      hPos[i * 3 + 1] = r * Math.cos(phi);
      hPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    hSizes[i] = 10.0 + Math.pow(rand(), 2.0) * 18.0;
    sampleSpectralColor(rand, col);
    hColors[i * 3] = col.r;
    hColors[i * 3 + 1] = col.g;
    hColors[i * 3 + 2] = col.b;
    hPhases[i] = rand() * Math.PI * 2;
    hSpeeds[i] = 0.8 + rand() * 1.6;
  }

  const heroGeo = new THREE.BufferGeometry();
  heroGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  heroGeo.setAttribute('aSize', new THREE.BufferAttribute(hSizes, 1));
  heroGeo.setAttribute('aColor', new THREE.BufferAttribute(hColors, 3));
  heroGeo.setAttribute('aPhase', new THREE.BufferAttribute(hPhases, 1));
  heroGeo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(hSpeeds, 1));

  const heroMat = createStarPointsMaterial(true);
  const heroStars = new THREE.Points(heroGeo, heroMat);
  heroStars.name = 'DiffractionSpikeStars';
  group.add(heroStars);

  parent.add(group);

  return {
    group,
    materials: [baseMat, heroMat],
    update(elapsedTime: number): void {
      baseMat.uniforms.uTime.value = elapsedTime;
      heroMat.uniforms.uTime.value = elapsedTime;
      group.rotation.y = elapsedTime * 0.0018;
    }
  };
}
