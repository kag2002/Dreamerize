import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';

export interface SpiralGalaxyHandle {
  group: THREE.Group;
  discMaterial: THREE.ShaderMaterial;
  jetMaterial: THREE.ShaderMaterial;
  update(elapsedTime: number): void;
}

interface GalaxySpec {
  name: string;
  position: THREE.Vector3;
  rotation: THREE.Euler;
  radius: number;
  arms: number;
  starCount: number;
  coreColor: string;
  innerColor: string;
  outerColor: string;
  dustColor: string;
  hasJets: boolean;
  spinSpeed: number;
  seed: number;
}

function createGalaxyDiscMaterial(): THREE.ShaderMaterial {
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
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;

      void main() {
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(20.0, -mvPos.z);
        gl_PointSize = clamp(aSize * uPixelRatio * (520.0 / dist), 1.4, 20.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float glow = exp(-d * d * 13.0);
        if (glow < 0.02) discard;
        gl_FragColor = vec4(vColor * glow, glow * 0.90);
      }
    `
  });
}

function createRelativisticJetMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }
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
      varying vec2 vUv;

      void main() {
        float along = vUv.y;
        float across = abs(vUv.x - 0.5) * 2.0;

        float beamCore = exp(-across * across * 18.0);
        float beamHalo = exp(-across * across * 3.8) * 0.45;
        float pulse = 0.82 + 0.18 * sin(along * 18.0 - uTime * 3.2);
        float fade = smoothstep(0.0, 0.08, along) * pow(1.0 - along, 1.4);

        float alpha = (beamCore + beamHalo) * pulse * fade * 0.94;
        vec3 col = mix(vec3(1.0, 0.95, 0.92), vec3(0.95, 0.52, 0.72), smoothstep(0.08, 0.55, along));
        col = mix(col, vec3(0.42, 0.76, 1.0), smoothstep(0.45, 0.95, along));

        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
      }
    `
  });
}

/**
 * Builds multiple monumental galaxies across the 360° cosmos:
 * 1. Hero Active Spiral Galaxy with pink/cyan arms & twin relativistic jets
 * 2. Golden-Amber Andromeda-style Grand Spiral Galaxy
 * 3. Violet-Sapphire Distant Spiral Galaxy
 */
export function buildSpiralGalaxySystem(
  parent: THREE.Scene,
  heroPosition: THREE.Vector3 = new THREE.Vector3(-125, 42, 290)
): SpiralGalaxyHandle {
  const group = new THREE.Group();
  group.name = 'DistantSpiralGalaxy';

  const discMaterial = createGalaxyDiscMaterial();
  const jetMaterial = createRelativisticJetMaterial();
  const spinningDiscs: Array<{ points: THREE.Points; speed: number }> = [];

  const specs: GalaxySpec[] = [
    {
      name: 'HeroActiveSpiralGalaxy',
      position: heroPosition,
      rotation: new THREE.Euler(0.68, 0.32, -0.48),
      radius: 155,
      arms: 4,
      starCount: 10000,
      coreColor: '#fff6e8',
      innerColor: '#ff8ea8',
      outerColor: '#4ca8ff',
      dustColor: '#d99b66',
      hasJets: true,
      spinSpeed: -0.012,
      seed: 55129
    },
    {
      name: 'GoldenAndromedaGalaxy',
      position: new THREE.Vector3(260, 120, 210),
      rotation: new THREE.Euler(-0.55, 0.72, 0.38),
      radius: 120,
      arms: 3,
      starCount: 6500,
      coreColor: '#fff8e0',
      innerColor: '#ffbe6b',
      outerColor: '#66a8ff',
      dustColor: '#e07a5f',
      hasJets: false,
      spinSpeed: 0.009,
      seed: 66213
    },
    {
      name: 'VioletSapphireGalaxy',
      position: new THREE.Vector3(-265, -75, -240),
      rotation: new THREE.Euler(0.82, -0.45, 0.62),
      radius: 110,
      arms: 5,
      starCount: 5500,
      coreColor: '#f5f0ff',
      innerColor: '#c084fc',
      outerColor: '#38bdf8',
      dustColor: '#f472b6',
      hasJets: true,
      spinSpeed: -0.010,
      seed: 77341
    }
  ];

  for (const spec of specs) {
    const rand = mulberry32(spec.seed);
    const gNode = new THREE.Group();
    gNode.name = spec.name;
    gNode.position.copy(spec.position);
    gNode.rotation.copy(spec.rotation);

    const positions = new Float32Array(spec.starCount * 3);
    const colors = new Float32Array(spec.starCount * 3);
    const sizes = new Float32Array(spec.starCount);

    const coreCol = new THREE.Color(spec.coreColor);
    const innerCol = new THREE.Color(spec.innerColor);
    const outerCol = new THREE.Color(spec.outerColor);
    const dustCol = new THREE.Color(spec.dustColor);
    const c = new THREE.Color();

    for (let i = 0; i < spec.starCount; i++) {
      const rNorm = Math.pow(rand(), 1.65);
      const radius = 5 + rNorm * spec.radius;
      const armIndex = i % spec.arms;
      const armAngle = (armIndex / spec.arms) * Math.PI * 2;
      const spinAngle = radius * 0.052;
      const scatter = (0.18 + rNorm * 0.95) * (rand() - 0.5) * 1.4;
      const angle = armAngle + spinAngle + scatter;

      const spreadY = (1.0 - rNorm * 0.72) * 13.0 * (rand() - 0.5);
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = spreadY;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      if (rNorm < 0.16) {
        c.copy(coreCol).lerp(innerCol, rNorm / 0.16);
        sizes[i] = 2.8 + rand() * 3.8;
      } else if (rNorm < 0.55) {
        c.copy(innerCol).lerp(rand() < 0.35 ? dustCol : outerCol, (rNorm - 0.16) / 0.39);
        sizes[i] = 1.8 + rand() * 3.2;
      } else {
        c.copy(outerCol).lerp(dustCol, rand() * 0.3);
        sizes[i] = 1.2 + rand() * 2.6;
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const discGeo = new THREE.BufferGeometry();
    discGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    discGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    discGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const discPoints = new THREE.Points(discGeo, discMaterial);
    gNode.add(discPoints);
    spinningDiscs.push({ points: discPoints, speed: spec.spinSpeed });

    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(spec.radius * 0.05, 20, 20),
      new THREE.MeshBasicMaterial({
        color: spec.coreColor,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    gNode.add(coreMesh);

    if (spec.hasJets) {
      const jetLength = spec.radius * 1.1;
      const jetGeo = new THREE.ConeGeometry(spec.radius * 0.10, jetLength, 18, 1, true);
      jetGeo.translate(0, jetLength * 0.5, 0);

      const jetTop = new THREE.Mesh(jetGeo, jetMaterial);
      const jetBottom = new THREE.Mesh(jetGeo, jetMaterial);
      jetBottom.rotation.x = Math.PI;
      gNode.add(jetTop);
      gNode.add(jetBottom);
    }

    group.add(gNode);
  }

  parent.add(group);

  return {
    group,
    discMaterial,
    jetMaterial,
    update(elapsedTime: number): void {
      discMaterial.uniforms.uTime.value = elapsedTime;
      jetMaterial.uniforms.uTime.value = elapsedTime;
      for (let i = 0; i < spinningDiscs.length; i++) {
        spinningDiscs[i].points.rotation.y = elapsedTime * spinningDiscs[i].speed;
      }
    }
  };
}
