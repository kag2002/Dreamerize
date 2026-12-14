import * as THREE from 'three';
import { mulberry32, noise2D } from '../../../framework/math';

export interface AsteroidFieldHandle {
  group: THREE.Group;
  instancedMeshes: THREE.InstancedMesh[];
  baseCounts: number[];
  dustMaterial: THREE.ShaderMaterial;
  setQualityScale(scale: number): void;
  update(elapsedTime: number): void;
}

interface AsteroidOrbitData {
  radius: number;
  angle: number;
  speed: number;
  yOffset: number;
  scale: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  phase: number;
}

/**
 * High-resolution organic asteroid geometry with continuous spherical UVs so the
 * generated 3D rock texture wraps seamlessly with zero low-poly faceting.
 */
function createOrganicRockAsteroidGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 32, 24);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const nx = v.x / len;
    const ny = v.y / len;
    const nz = v.z / len;

    const n1 = noise2D(nx * 2.1 + seed, ny * 2.1 - seed * 0.7);
    const n2 = noise2D(ny * 4.2 + seed * 1.3, nz * 4.2 + seed * 0.4);
    const n3 = noise2D(nz * 8.0 - seed * 0.5, nx * 8.0 + seed * 1.1);
    const radial = 0.80 + n1 * 0.22 + n2 * 0.11 + n3 * 0.045;

    v.set(nx * radial * 1.16, ny * radial * 0.84, nz * radial * 0.95);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted crystal/glass asteroid geometry for refractive translucent glass asteroids.
 */
function createCrystalGlassAsteroidGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = noise2D(v.x * 2.4 + seed, v.z * 2.4 - seed);
    const radial = 0.82 + n1 * 0.28;
    v.set(v.x * radial * 0.92, v.y * radial * 1.32, v.z * radial * 0.88);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSpaceDustMaterial(): THREE.ShaderMaterial {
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
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vec3 p = position;
        p.x += sin(uTime * 0.18 + aPhase) * 1.4;
        p.y += cos(uTime * 0.15 + aPhase * 1.3) * 1.1;
        p.z += sin(uTime * 0.12 + aPhase * 0.7) * 1.4;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = max(1.0, -mvPos.z);
        gl_PointSize = clamp(aSize * uPixelRatio * (140.0 / dist), 1.0, 9.0);
        vAlpha = smoothstep(260.0, 28.0, dist) * (0.45 + 0.55 * sin(uTime * 0.9 + aPhase));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float edgeMask = smoothstep(0.5, 0.32, d);
        float glow = exp(-d * d * 18.0) * edgeMask;
        if (glow < 0.02) discard;
        gl_FragColor = vec4(vColor * glow, glow * vAlpha * 0.72);
      }
    `
  });
}

/**
 * Builds multi-tier InstancedMesh asteroid belts:
 * - High-res rocky asteroids wrapped with generated photorealistic 3D rock texture
 * - Refractive crystal/glass asteroids (thiên thạch thủy tinh) catching sunlight & nebula glow
 * - Fine drifting luminous cosmic dust
 */
export function buildAsteroidFieldSystem(
  parent: THREE.Scene,
  center: THREE.Vector3 = new THREE.Vector3(0, 0, -35)
): AsteroidFieldHandle {
  const rand = mulberry32(42071);
  const group = new THREE.Group();
  group.name = 'CosmicAsteroidField';
  group.position.copy(center);

  let rockTex: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    const loader = new THREE.TextureLoader();
    rockTex = loader.load('/textures/cosmic/asteroid_rock.png');
    rockTex.colorSpace = THREE.SRGBColorSpace;
    rockTex.wrapS = THREE.RepeatWrapping;
    rockTex.wrapT = THREE.RepeatWrapping;
  }

  const rockyMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    bumpMap: rockTex,
    bumpScale: 0.38,
    roughness: 0.86,
    metalness: 0.16
  });

  const glassCrystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8f3ff'),
    emissive: new THREE.Color('#1a3860'),
    emissiveIntensity: 0.22,
    roughness: 0.06,
    metalness: 0.28,
    transparent: true,
    opacity: 0.58,
    iridescence: 1.0,
    iridescenceIOR: 1.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.6,
    flatShading: true
  });

  const geoRockA = createOrganicRockAsteroidGeometry(11.3);
  const geoRockB = createOrganicRockAsteroidGeometry(37.9);
  const geoGlass = createCrystalGlassAsteroidGeometry(73.1);

  const countRockA = 200;
  const countRockB = 130;
  const countGlass = 75;

  const meshRockA = new THREE.InstancedMesh(geoRockA, rockyMat, countRockA);
  const meshRockB = new THREE.InstancedMesh(geoRockB, rockyMat, countRockB);
  const meshGlass = new THREE.InstancedMesh(geoGlass, glassCrystalMat, countGlass);
  meshRockA.name = 'RockyAsteroidBeltA';
  meshRockB.name = 'RockyAsteroidBeltB';
  meshGlass.name = 'GlassCrystalAsteroids';

  const orbitsA: AsteroidOrbitData[] = [];
  const orbitsB: AsteroidOrbitData[] = [];
  const orbitsGlass: AsteroidOrbitData[] = [];

  const populateOrbits = (
    count: number,
    mesh: THREE.InstancedMesh,
    orbits: AsteroidOrbitData[],
    mode: 'rock' | 'glass'
  ) => {
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const isHero = i < 20;
      const radius = isHero ? 26 + rand() * 58 : 68 + rand() * 175;
      const angle = rand() * Math.PI * 2;
      const yOffset = (rand() - 0.5) * (isHero ? 34 : 74);
      const scale = isHero ? 1.1 + rand() * 2.8 : 0.45 + Math.pow(rand(), 2.2) * 3.4;
      const speed = (0.005 + rand() * 0.014) * (rand() < 0.12 ? -1 : 1) * (80 / Math.max(30, radius));

      orbits.push({
        radius,
        angle,
        speed,
        yOffset,
        scale,
        rotSpeedX: (rand() - 0.5) * 0.24,
        rotSpeedY: (rand() - 0.5) * 0.28,
        rotSpeedZ: (rand() - 0.5) * 0.20,
        phase: rand() * Math.PI * 2
      });

      if (mode === 'glass') {
        // Iridescent crystal tints: ice cyan, amethyst violet, rose quartz
        const pick = rand();
        if (pick < 0.45) {
          color.set('#a5e8ff');
        } else if (pick < 0.78) {
          color.set('#d2b4ff');
        } else {
          color.set('#ffc4e1');
        }
      } else {
        color.setHSL(0.07 + (rand() - 0.5) * 0.05, 0.08 + rand() * 0.10, 0.65 + rand() * 0.30);
      }
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  populateOrbits(countRockA, meshRockA, orbitsA, 'rock');
  populateOrbits(countRockB, meshRockB, orbitsB, 'rock');
  populateOrbits(countGlass, meshGlass, orbitsGlass, 'glass');

  group.add(meshRockA);
  group.add(meshRockB);
  group.add(meshGlass);

  // Close-range luminous cosmic dust
  const dustCount = 1600;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSizes = new Float32Array(dustCount);
  const dustColors = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);
  const dustColor = new THREE.Color();

  for (let i = 0; i < dustCount; i++) {
    const r = 12 + rand() * 210;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = r * Math.cos(phi) * 0.65;
    dustPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    dustSizes[i] = 1.2 + rand() * 2.8;
    dustPhases[i] = rand() * Math.PI * 2;

    const tint = rand();
    if (tint < 0.5) {
      dustColor.set('#9ec5ff');
    } else if (tint < 0.82) {
      dustColor.set('#ffd29d');
    } else {
      dustColor.set('#e2a8ff');
    }
    dustColors[i * 3] = dustColor.r;
    dustColors[i * 3 + 1] = dustColor.g;
    dustColors[i * 3 + 2] = dustColor.b;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));

  const dustMaterial = createSpaceDustMaterial();
  const dustPoints = new THREE.Points(dustGeo, dustMaterial);
  dustPoints.name = 'CosmicSpaceDust';
  group.add(dustPoints);

  parent.add(group);

  const dummy = new THREE.Object3D();
  const updateBelt = (mesh: THREE.InstancedMesh, orbits: AsteroidOrbitData[], elapsedTime: number) => {
    const activeCount = mesh.count;
    for (let i = 0; i < activeCount; i++) {
      const o = orbits[i];
      const a = o.angle + elapsedTime * o.speed;
      dummy.position.set(
        Math.cos(a) * o.radius,
        o.yOffset + Math.sin(elapsedTime * 0.25 + o.phase) * 1.2,
        Math.sin(a) * o.radius
      );
      dummy.rotation.set(
        o.phase + elapsedTime * o.rotSpeedX,
        o.phase * 0.7 + elapsedTime * o.rotSpeedY,
        o.phase * 1.3 + elapsedTime * o.rotSpeedZ
      );
      dummy.scale.setScalar(o.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  updateBelt(meshRockA, orbitsA, 0);
  updateBelt(meshRockB, orbitsB, 0);
  updateBelt(meshGlass, orbitsGlass, 0);

  return {
    group,
    instancedMeshes: [meshRockA, meshRockB, meshGlass],
    baseCounts: [countRockA, countRockB, countGlass],
    dustMaterial,
    setQualityScale(scale: number): void {
      meshRockA.count = Math.max(20, Math.round(countRockA * scale));
      meshRockB.count = Math.max(16, Math.round(countRockB * scale));
      meshGlass.count = Math.max(12, Math.round(countGlass * scale));
    },
    update(elapsedTime: number): void {
      dustMaterial.uniforms.uTime.value = elapsedTime;
      updateBelt(meshRockA, orbitsA, elapsedTime);
      updateBelt(meshRockB, orbitsB, elapsedTime);
      updateBelt(meshGlass, orbitsGlass, elapsedTime);
    }
  };
}
