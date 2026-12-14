import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';

export interface StarSpritesHandle {
  group: THREE.Group;
  trailMaterial: THREE.ShaderMaterial;
  update(elapsedTime: number): void;
}

interface HelicalSprite {
  streamIndex: number;
  tOffset: number;
  helixAngleOffset: number;
  helixRadius: number;
  helixTurns: number;
  speed: number;
  trail: THREE.Vector3[];
}

function createPointsMaterial(isHead: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 }
    },
    vertexShader: `
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(4.0, -mvPos.z);
        gl_PointSize = clamp(${isHead ? '5.2' : '(0.8 + aAlpha * 2.4)'} * uPixelRatio * (110.0 / dist), ${isHead ? '2.2' : '0.8'}, ${isHead ? '12.0' : '4.5'});
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p);
        float edgeMask = smoothstep(0.5, 0.34, d);
        if (edgeMask <= 0.001) discard;
        float core = exp(-d * d * ${isHead ? '34.0' : '20.0'});
        ${
          isHead
            ? `
        float spikeH = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 4.6) * 0.50;
        float spikeV = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 4.6) * 0.50;
        float intensity = (core + spikeH + spikeV) * edgeMask;
        `
            : `
        float intensity = core * edgeMask;
        `
        }
        if (intensity < 0.02) discard;
        vec3 col = mix(vColor, vec3(1.0), core * ${isHead ? '0.75' : '0.4'});
        gl_FragColor = vec4(col * intensity, clamp(intensity * vAlpha, 0.0, 1.0));
      }
    `
  });
}

/**
 * Evaluates a smooth closed 3D looping ribbon path around the cosmic map.
 */
function sampleStreamPath(streamIndex: number, t: number, out: THREE.Vector3): void {
  const a = t * Math.PI * 2;
  if (streamIndex === 0) {
    // Primary grand figure-8 / trefoil loop sweeping around the player & asteroids
    out.set(
      Math.sin(a) * 68 + Math.sin(a * 2.0) * 24,
      Math.sin(a * 2.0 + 0.4) * 22 + 10,
      Math.cos(a) * 74 - 10
    );
  } else if (streamIndex === 1) {
    // High swooping cosmic river weaving toward the Sun & Nebula
    out.set(
      Math.cos(a) * 85 - 12,
      Math.cos(a * 3.0) * 26 + 18,
      Math.sin(a) * 78 + Math.cos(a * 2.0) * 18 - 25
    );
  } else {
    // Lower meandering ribbon looping through the foreground
    out.set(
      Math.sin(a + 1.1) * 56,
      Math.sin(a * 2.0 - 0.8) * 18 - 6,
      Math.cos(a + 0.5) * 62 + 12
    );
  }
}

/**
 * Builds dense braided streams of tiny star-sprites ("tinh linh sao") that fly together
 * in the same direction along looping 3D paths around the map while twisting around each other
 * in a helical braid, leaving delicate shimmering stardust trails.
 */
export function buildStarSpritesSystem(parent: THREE.Scene): StarSpritesHandle {
  const rand = mulberry32(88421);
  const group = new THREE.Group();
  group.name = 'StarSpritesSystem';

  const streamCount = 3;
  const spritesPerStream = 52;
  const totalSprites = streamCount * spritesPerStream;
  const trailLen = 14;

  const palettes = [
    new THREE.Color('#7ce8ff'),
    new THREE.Color('#ffe28a'),
    new THREE.Color('#ff9ce0'),
    new THREE.Color('#a8ffdb'),
    new THREE.Color('#c4a6ff')
  ];

  const sprites: HelicalSprite[] = [];
  const headPositions = new Float32Array(totalSprites * 3);
  const headColors = new Float32Array(totalSprites * 3);
  const headAlphas = new Float32Array(totalSprites);

  const totalTrailPts = totalSprites * trailLen;
  const trailPositions = new Float32Array(totalTrailPts * 3);
  const trailColors = new Float32Array(totalTrailPts * 3);
  const trailAlphas = new Float32Array(totalTrailPts);

  let sIdx = 0;
  for (let s = 0; s < streamCount; s++) {
    const streamSpeed = 0.026 + s * 0.005;
    for (let i = 0; i < spritesPerStream; i++) {
      // Pack them closely together in a cohesive flock/stream
      const tOffset = (i / spritesPerStream) * 0.36 + rand() * 0.015;
      // 3 braided strands twisting around each other
      const strand = i % 3;
      const helixAngleOffset = (strand / 3) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const helixRadius = 1.1 + rand() * 2.1;
      const helixTurns = 14 + (s % 2) * 4;

      const col = palettes[(i + s * 2) % palettes.length];
      headColors[sIdx * 3] = col.r;
      headColors[sIdx * 3 + 1] = col.g;
      headColors[sIdx * 3 + 2] = col.b;
      headAlphas[sIdx] = 0.95;

      const trail: THREE.Vector3[] = [];
      for (let k = 0; k < trailLen; k++) {
        trail.push(new THREE.Vector3());
        const ptIdx = sIdx * trailLen + k;
        trailAlphas[ptIdx] = Math.pow(1.0 - k / trailLen, 1.4) * 0.72;
        trailColors[ptIdx * 3] = col.r;
        trailColors[ptIdx * 3 + 1] = col.g;
        trailColors[ptIdx * 3 + 2] = col.b;
      }

      sprites.push({
        streamIndex: s,
        tOffset,
        helixAngleOffset,
        helixRadius,
        helixTurns,
        speed: streamSpeed,
        trail
      });
      sIdx++;
    }
  }

  const headGeo = new THREE.BufferGeometry();
  const headPosAttr = new THREE.BufferAttribute(headPositions, 3);
  headGeo.setAttribute('position', headPosAttr);
  headGeo.setAttribute('aColor', new THREE.BufferAttribute(headColors, 3));
  headGeo.setAttribute('aAlpha', new THREE.BufferAttribute(headAlphas, 1));
  const headMat = createPointsMaterial(true);
  const headPoints = new THREE.Points(headGeo, headMat);
  headPoints.name = 'StarSpriteHeads';
  group.add(headPoints);

  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('aColor', new THREE.BufferAttribute(trailColors, 3));
  trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(trailAlphas, 1));
  const trailMaterial = createPointsMaterial(false);
  const trailPoints = new THREE.Points(trailGeo, trailMaterial);
  trailPoints.name = 'StarSpriteTrails';
  group.add(trailPoints);

  parent.add(group);

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const pos = new THREE.Vector3();

  const computeHelicalPos = (sp: HelicalSprite, tVal: number, out: THREE.Vector3) => {
    sampleStreamPath(sp.streamIndex, tVal, p0);
    sampleStreamPath(sp.streamIndex, tVal + 0.002, p1);
    tangent.subVectors(p1, p0).normalize();
    normal.crossVectors(tangent, up);
    if (normal.lengthSq() < 0.001) {
      normal.set(1, 0, 0);
    } else {
      normal.normalize();
    }
    binormal.crossVectors(tangent, normal).normalize();

    const twistAngle = tVal * Math.PI * 2 * sp.helixTurns + sp.helixAngleOffset;
    const cosA = Math.cos(twistAngle) * sp.helixRadius;
    const sinA = Math.sin(twistAngle) * sp.helixRadius;

    out
      .copy(p0)
      .addScaledVector(normal, cosA)
      .addScaledVector(binormal, sinA);
  };

  const updateSprites = (elapsedTime: number) => {
    for (let i = 0; i < sprites.length; i++) {
      const sp = sprites[i];
      const tHead = (elapsedTime * sp.speed + sp.tOffset) % 1.0;

      computeHelicalPos(sp, tHead, pos);
      headPositions[i * 3] = pos.x;
      headPositions[i * 3 + 1] = pos.y;
      headPositions[i * 3 + 2] = pos.z;

      // Analytically sample trailing positions directly behind along the exact same twisted helix
      for (let k = 0; k < trailLen; k++) {
        const tTrail = (tHead - k * 0.0028 + 1.0) % 1.0;
        computeHelicalPos(sp, tTrail, pos);
        const idx = (i * trailLen + k) * 3;
        trailPositions[idx] = pos.x;
        trailPositions[idx + 1] = pos.y;
        trailPositions[idx + 2] = pos.z;
      }
    }
    headPosAttr.needsUpdate = true;
    trailPosAttr.needsUpdate = true;
  };

  updateSprites(0);

  return {
    group,
    trailMaterial,
    update: updateSprites
  };
}
