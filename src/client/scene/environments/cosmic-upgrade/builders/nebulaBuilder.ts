import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';

export interface SurrealNebulaHandle {
  group: THREE.Group;
  materials: THREE.ShaderMaterial[];
  update(elapsedTime: number): void;
}

function createNebulaCloudMaterial(
  colorA: string,
  colorB: string,
  colorC: string,
  seed: number,
  opacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uColorC: { value: new THREE.Color(colorC) },
      uSeed: { value: seed },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      uniform float uSeed;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float radialMask = smoothstep(1.0, 0.12, r);
        if (radialMask <= 0.001) discard;

        vec2 q = p * 2.1 + vec2(uSeed * 3.1, uSeed * 1.7);
        float t = uTime * 0.014;
        float n1 = fbm(q + vec2(t, -t * 0.7));
        float n2 = fbm(q * 1.75 + vec2(n1 * 1.6 - t * 0.5, n1 * 1.4));

        // Central luminous cavity + fiery filament rim (inspired by Rosette / Carina nebula)
        float cavity = smoothstep(0.08, 0.55, r);
        float filament = smoothstep(0.32, 0.82, n2) * radialMask;
        float darkDust = smoothstep(0.62, 0.86, fbm(q * 2.8 - vec2(n1)));

        vec3 col = mix(uColorA, uColorB, smoothstep(0.25, 0.75, n1 * cavity + 0.15));
        col = mix(col, uColorC, smoothstep(0.45, 0.88, n2));
        col *= (1.0 - darkDust * 0.58);

        float alpha = filament * radialMask * uOpacity;
        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
      }
    `
  });
}

/**
 * Builds monumental volumetric-layered surreal nebulae inspired by reference images 1 & 3:
 * - Primary Rosette/Carina-style multicolored nebula (luminous cyan-blue core, fiery gold-orange
 *   & H-alpha crimson outer filaments)
 * - Secondary sapphire-violet star-forming nebula cloud
 */
export function buildSurrealNebulaSystem(parent: THREE.Scene): SurrealNebulaHandle {
  const rand = mulberry32(77319);
  const group = new THREE.Group();
  group.name = 'SurrealNebulaSystem';
  const materials: THREE.ShaderMaterial[] = [];

  const cloudSpecs = [
    // Hero multicolored nebula (reference image 3: luminous cyan center, gold-orange & crimson rim)
    {
      pos: new THREE.Vector3(-190, 95, -340),
      size: 460,
      rot: new THREE.Euler(0.18, 0.45, 0.12),
      colorA: '#5ce1ff',
      colorB: '#ff9642',
      colorC: '#e8384f',
      opacity: 0.42
    },
    {
      pos: new THREE.Vector3(-175, 85, -320),
      size: 380,
      rot: new THREE.Euler(0.24, 0.38, -0.35),
      colorA: '#3b82f6',
      colorB: '#ff7b29',
      colorC: '#ff3b5c',
      opacity: 0.34
    },
    // Sapphire-violet star-nursery nebula (reference image 1)
    {
      pos: new THREE.Vector3(240, 130, -240),
      size: 440,
      rot: new THREE.Euler(-0.15, -0.65, 0.25),
      colorA: '#4f6bff',
      colorB: '#9366ff',
      colorC: '#80d4ff',
      opacity: 0.36
    },
    {
      pos: new THREE.Vector3(210, 110, -210),
      size: 340,
      rot: new THREE.Euler(-0.08, -0.58, -0.4),
      colorA: '#2f45c5',
      colorB: '#7a49e5',
      colorC: '#c2e2ff',
      opacity: 0.28
    },
    // Deep horizon amber-magenta nebula wisps
    {
      pos: new THREE.Vector3(-290, -85, 190),
      size: 420,
      rot: new THREE.Euler(0.35, 2.2, 0.18),
      colorA: '#3154d8',
      colorB: '#c84b98',
      colorC: '#ff8a47',
      opacity: 0.28
    },
    {
      pos: new THREE.Vector3(160, -120, 310),
      size: 410,
      rot: new THREE.Euler(-0.28, -2.5, -0.22),
      colorA: '#2845a8',
      colorB: '#6d39c7',
      colorC: '#38bdf8',
      opacity: 0.26
    }
  ];

  for (let i = 0; i < cloudSpecs.length; i++) {
    const spec = cloudSpecs[i];
    const mat = createNebulaCloudMaterial(
      spec.colorA,
      spec.colorB,
      spec.colorC,
      1.5 + rand() * 20.0,
      spec.opacity
    );
    materials.push(mat);

    const geo = new THREE.PlaneGeometry(spec.size, spec.size);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(spec.pos);
    mesh.rotation.copy(spec.rot);
    mesh.name = `SurrealNebulaCloud_${i}`;
    group.add(mesh);
  }

  parent.add(group);

  return {
    group,
    materials,
    update(elapsedTime: number): void {
      for (let i = 0; i < materials.length; i++) {
        materials[i].uniforms.uTime.value = elapsedTime;
      }
      group.rotation.y = elapsedTime * 0.0012;
    }
  };
}
