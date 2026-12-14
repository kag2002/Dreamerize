import * as THREE from 'three';

export interface CometSystemHandle {
  group: THREE.Group;
  materials: THREE.ShaderMaterial[];
  update(elapsedTime: number): void;
}

interface CometOrbit {
  node: THREE.Group;
  ionTail: THREE.Mesh;
  dustTail: THREE.Mesh;
  semiMajor: number;
  semiMinor: number;
  inclination: number;
  ascNode: number;
  speed: number;
  phase: number;
  tailLength: number;
}

function createCometTailMaterial(
  innerHex: string,
  outerHex: string,
  isIon: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color(innerHex) },
      uOuterColor: { value: new THREE.Color(outerHex) }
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
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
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

      void main() {
        // vUv.y = 0 at nucleus, 1 at tail tip
        float along = vUv.y;
        float across = abs(vUv.x - 0.5) * 2.0;

        // Fan widens along the tail
        float widthMask = smoothstep(1.0, 0.0, across / mix(0.28, 1.0, pow(along, 0.7)));
        float lengthFade = pow(1.0 - along, ${isIon ? '1.35' : '1.65'}) * smoothstep(0.0, 0.06, along);

        float flow = noise(vec2(vUv.x * 6.0, along * 9.0 - uTime * ${isIon ? '2.4' : '1.1'}));
        float streaks = 0.65 + 0.35 * flow;

        float alpha = widthMask * lengthFade * streaks * ${isIon ? '0.88' : '0.62'};
        vec3 col = mix(uInnerColor, uOuterColor, smoothstep(0.05, 0.85, along));

        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
      }
    `
  });
}

function createTailCrossGeometry(length: number, width: number, curveOffset: number): THREE.BufferGeometry {
  // Build two crossed ribbons so the tail looks volumetric from every camera angle
  const segsY = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let plane = 0; plane < 2; plane++) {
    const baseVertex = positions.length / 3;
    for (let iy = 0; iy <= segsY; iy++) {
      const t = iy / segsY;
      const z = t * length;
      const halfW = width * (0.14 + 0.86 * Math.pow(t, 0.75)) * 0.5;
      const bend = curveOffset * t * t;

      for (let ix = 0; ix <= 1; ix++) {
        const side = ix === 0 ? -1 : 1;
        if (plane === 0) {
          positions.push(side * halfW + bend, 0, z);
        } else {
          positions.push(bend, side * halfW, z);
        }
        uvs.push(ix, t);
      }
    }
    for (let iy = 0; iy < segsY; iy++) {
      const row0 = baseVertex + iy * 2;
      const row1 = row0 + 2;
      indices.push(row0, row0 + 1, row1);
      indices.push(row0 + 1, row1 + 1, row1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds multiple surreal comets orbiting the Sun on inclined elliptical trajectories,
 * each featuring an icy nucleus, glowing coma, straight cyan ion tail, and curved warm dust tail
 * that dynamically point away from the Sun.
 */
export function buildCometSystem(
  parent: THREE.Scene,
  sunPosition: THREE.Vector3
): CometSystemHandle {
  const group = new THREE.Group();
  group.name = 'CosmicCometSystem';

  const ionMat = createCometTailMaterial('#e8fbff', '#2898ff', true);
  const dustMat = createCometTailMaterial('#fff4dc', '#ff9d52', false);
  const materials: THREE.ShaderMaterial[] = [ionMat, dustMat];

  const nucleusGeo = new THREE.SphereGeometry(0.9, 16, 16);
  const nucleusMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const comaGeo = new THREE.SphereGeometry(2.6, 20, 20);
  const comaMat = new THREE.MeshBasicMaterial({
    color: '#7ce0ff',
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const configs = [
    { semiMajor: 135, semiMinor: 82, inclination: 0.28, ascNode: 0.4, speed: 0.042, phase: 0.8, tailLength: 56 },
    { semiMajor: 195, semiMinor: 118, inclination: -0.44, ascNode: 2.1, speed: 0.028, phase: 3.4, tailLength: 74 },
    { semiMajor: 255, semiMinor: 150, inclination: 0.62, ascNode: 4.3, speed: 0.021, phase: 5.1, tailLength: 88 }
  ];

  const comets: CometOrbit[] = [];
  for (let i = 0; i < configs.length; i++) {
    const c = configs[i];
    const node = new THREE.Group();
    node.name = `SurrealComet_${i}`;

    const nucleus = new THREE.Mesh(nucleusGeo, nucleusMat);
    const coma = new THREE.Mesh(comaGeo, comaMat);
    node.add(nucleus);
    node.add(coma);

    const ionGeo = createTailCrossGeometry(c.tailLength, c.tailLength * 0.14, 0);
    const ionTail = new THREE.Mesh(ionGeo, ionMat);
    ionTail.name = `CometIonTail_${i}`;
    node.add(ionTail);

    const dustGeo = createTailCrossGeometry(c.tailLength * 0.84, c.tailLength * 0.24, c.tailLength * 0.16);
    const dustTail = new THREE.Mesh(dustGeo, dustMat);
    dustTail.name = `CometDustTail_${i}`;
    node.add(dustTail);

    group.add(node);
    comets.push({
      node,
      ionTail,
      dustTail,
      ...c
    });
  }

  parent.add(group);

  const awayDir = new THREE.Vector3();
  const targetPoint = new THREE.Vector3();
  const pos = new THREE.Vector3();

  const updateComets = (elapsedTime: number) => {
    ionMat.uniforms.uTime.value = elapsedTime;
    dustMat.uniforms.uTime.value = elapsedTime;

    for (let i = 0; i < comets.length; i++) {
      const c = comets[i];
      const theta = c.phase + elapsedTime * c.speed;

      // Elliptical orbit around the Sun
      const lx = Math.cos(theta) * c.semiMajor;
      const lz = Math.sin(theta) * c.semiMinor;
      const ly = Math.sin(theta) * c.semiMinor * Math.sin(c.inclination);

      const cosA = Math.cos(c.ascNode);
      const sinA = Math.sin(c.ascNode);
      pos.set(
        sunPosition.x + (lx * cosA - lz * sinA),
        sunPosition.y + ly,
        sunPosition.z + (lx * sinA + lz * cosA)
      );
      c.node.position.copy(pos);

      // Tails always point directly away from the Sun
      awayDir.subVectors(pos, sunPosition).normalize();
      targetPoint.copy(pos).add(awayDir);
      c.node.lookAt(targetPoint);
    }
  };

  updateComets(0);

  return {
    group,
    materials,
    update: updateComets
  };
}
