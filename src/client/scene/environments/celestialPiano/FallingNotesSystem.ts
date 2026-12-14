import * as THREE from 'three';
import type { NoteEvent } from './pianoTracksConfig';
import { KEY_MAP, MIDI_MIN, PIANO_DIMENSIONS } from './PianoKeyboardLayout';
import type { LiveMoodColors } from './PianoMoods';

export const MAX_FALLING_NOTES = 1024;
export const NOTE_FALL_SPEED = 56.0; // Titanic cathedral descent velocity (4.2s = ~236m sky drop!)
export const NOTE_LOOKAHEAD_SEC = 4.2; // seconds visible descending from celestial nebula
export const NOTE_SPAWN_Y = PIANO_DIMENSIONS.IMPACT_Y + NOTE_LOOKAHEAD_SEC * NOTE_FALL_SPEED;

const NOTE_RIBBON_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aVelocity;
  attribute float aHitProgress;
  attribute float aHeight;

  varying vec3 vColor;
  varying float vVelocity;
  varying float vHitProgress;
  varying float vHeight;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vLocalY;

  void main() {
    vColor = aColor;
    vVelocity = aVelocity;
    vHitProgress = aHitProgress;
    vHeight = aHeight;
    vUv = uv;
    vLocalY = position.y + 0.5; // 0.0 at bottom impact edge .. 1.0 at top tail

    mat4 instModel = modelMatrix * instanceMatrix;
    vec4 worldPos = instModel * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(instModel) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * Custom Crystal Note Ribbon Shader:
 * - Blazing pearl-white Leading-Edge Core (vLocalY < 0.16) for crisp rhythmic readability
 * - Fresnel beveled crystal edge glow + upward-flowing internal stardust shimmer
 * - Graceful tail fade and Sky Entry Nebula Fade near SPAWN_Y (zero pop-in!)
 */
const NOTE_RIBBON_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSpawnY;

  varying vec3 vColor;
  varying float vVelocity;
  varying float vHitProgress;
  varying float vHeight;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vLocalY;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, 2.2);

    // Leading-edge impact core + intense bloom when melting into colossal liquid key
    float distFromBottomMeters = vLocalY * vHeight;
    float leadBand = 1.0 - smoothstep(0.0, max(1.2, min(6.2, vHeight * 0.25)), distFromBottomMeters);
    float impactFlare = leadBand * (0.9 + 1.05 * vHitProgress);

    // Delicate soft tail fade at the upper tip of the note ribbon
    float tailFade = 1.0 - smoothstep(0.74, 1.0, vLocalY);

    // Upward-flowing internal stardust shimmer streaks + diamond sparkle glint
    float shimmerWave1 = sin(vWorldPos.y * 0.72 - uTime * 8.2 + vWorldPos.x * 0.42);
    float shimmerWave2 = cos(vWorldPos.y * 1.55 - uTime * 12.4 - vWorldPos.x * 0.65);
    float shimmer = pow(clamp(0.5 + 0.5 * (shimmerWave1 * 0.6 + shimmerWave2 * 0.4), 0.0, 1.0), 3.0);
    float diamondGlint = pow(clamp(sin(vWorldPos.y * 2.8 + uTime * 14.0 + vWorldPos.x * 1.7) * 0.5 + 0.5, 0.0, 1.0), 10.0);
    float shimmerBoost = shimmer * (0.32 + 0.52 * vVelocity) + diamondGlint * 0.55;

    // Sky-entry nebula fade so ribbons materialize smoothly out of the high clouds
    float skyFade = 1.0 - smoothstep(uSpawnY - 56.0, uSpawnY, vWorldPos.y);

    // Prismatic velocity chromatic shift across beveled crystal facets
    vec3 prismShift = vec3(
      sin(vLocalY * 5.0 + uTime * 2.0) * 0.14,
      cos(vLocalY * 4.2 - uTime * 1.7) * 0.12,
      sin(vLocalY * 6.4 + uTime * 2.4) * 0.16
    ) * (0.35 + 0.65 * vVelocity) * fresnel;

    vec3 coreColor = vColor * (0.9 + 0.5 * vVelocity) + prismShift;
    vec3 pearlWhite = vec3(0.97, 0.99, 1.0);

    vec3 finalCol = mix(coreColor, pearlWhite, clamp(impactFlare * 0.75 + fresnel * 0.38, 0.0, 0.94));
    finalCol *= 1.0 + impactFlare * 1.05 + shimmerBoost;
    finalCol += vColor * fresnel * 0.82;

    float alpha = clamp((0.72 + 0.28 * fresnel + 0.26 * leadBand) * (0.30 + 0.70 * tailFade) * skyFade, 0.0, 0.98);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

/**
 * Builds an 8-sided chamfered vertical crystal prism unit geometry normalized to [-0.5, +0.5] on X, Y, Z.
 */
function createUnitCrystalRibbonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const c = 0.36;
  const e = 0.5;
  shape.moveTo(-c, -e);
  shape.lineTo(c, -e);
  shape.lineTo(e, -c);
  shape.lineTo(e, c);
  shape.lineTo(c, e);
  shape.lineTo(-c, e);
  shape.lineTo(-e, c);
  shape.lineTo(-e, -c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: false,
    curveSegments: 1,
  });
  // Extrude is along Z [0..1]; rotate so extrusion axis becomes Y [-0.5..+0.5]
  geo.translate(0, 0, -0.5);
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyMat = new THREE.Matrix4();
const _noteColor = new THREE.Color();

/**
 * GPU Instanced Falling Crystal Notes System:
 * Renders up to 1024 concurrent musical light ribbons descending from the celestial sky
 * with single-draw-call performance, millimeter-exact KEY_MAP[midi] alignment,
 * and clean Impact Clipping at the water-key surface.
 */
export class FallingNotesSystem {
  readonly mesh: THREE.InstancedMesh;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly colorArray = new Float32Array(MAX_FALLING_NOTES * 3);
  private readonly velocityArray = new Float32Array(MAX_FALLING_NOTES);
  private readonly hitProgressArray = new Float32Array(MAX_FALLING_NOTES);
  private readonly heightArray = new Float32Array(MAX_FALLING_NOTES);

  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly velocityAttr: THREE.InstancedBufferAttribute;
  private readonly hitProgressAttr: THREE.InstancedBufferAttribute;
  private readonly heightAttr: THREE.InstancedBufferAttribute;

  private activeCount = 0;

  constructor() {
    this.geometry = createUnitCrystalRibbonGeometry();

    this.colorAttr = new THREE.InstancedBufferAttribute(this.colorArray, 3);
    this.velocityAttr = new THREE.InstancedBufferAttribute(this.velocityArray, 1);
    this.hitProgressAttr = new THREE.InstancedBufferAttribute(this.hitProgressArray, 1);
    this.heightAttr = new THREE.InstancedBufferAttribute(this.heightArray, 1);

    this.colorAttr.setUsage(THREE.DynamicDrawUsage);
    this.velocityAttr.setUsage(THREE.DynamicDrawUsage);
    this.hitProgressAttr.setUsage(THREE.DynamicDrawUsage);
    this.heightAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('aColor', this.colorAttr);
    this.geometry.setAttribute('aVelocity', this.velocityAttr);
    this.geometry.setAttribute('aHitProgress', this.hitProgressAttr);
    this.geometry.setAttribute('aHeight', this.heightAttr);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpawnY: { value: NOTE_SPAWN_Y },
      },
      vertexShader: NOTE_RIBBON_VERTEX_SHADER,
      fragmentShader: NOTE_RIBBON_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_FALLING_NOTES);
    this.mesh.name = 'FallingCrystalNotesInstanced';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // Dynamic instances move continuously across the 95m sky
    this.mesh.renderOrder = 6;
  }

  /**
   * Updates all visible sky ribbons with exact Impact Clipping at each key's surfaceY.
   * Zero allocations inside the render loop.
   */
  update(
    visibleNotes: readonly NoteEvent[],
    currentTime: number,
    elapsed: number,
    moodColors: LiveMoodColors,
  ): void {
    this.material.uniforms.uTime.value = elapsed;

    let count = 0;
    const maxN = Math.min(visibleNotes.length, MAX_FALLING_NOTES);

    for (let i = 0; i < maxN; i++) {
      const note = visibleNotes[i];
      const key = KEY_MAP[note.midi];
      if (!key) continue;

      const impactY = key.surfaceY;
      const rawLen = Math.max(2.4, note.duration * NOTE_FALL_SPEED);
      const bottomY = impactY + (note.time - currentTime) * NOTE_FALL_SPEED;
      const topY = bottomY + rawLen;

      // Skip if completely melted into the key or still above sky spawn ceiling
      if (topY <= impactY + 0.05 || bottomY >= NOTE_SPAWN_Y + 6.0) continue;

      // Impact Clipping: cleanly dissolve the bottom portion at the exact water-key plane
      const clippedBottom = Math.max(impactY, bottomY);
      const visibleLen = topY - clippedBottom;
      if (visibleLen <= 0.08) continue;

      const centerY = (clippedBottom + topY) * 0.5;
      const hitProgress = bottomY <= impactY ? 1.0 : Math.max(0, 1.0 - (bottomY - impactY) / 9.5);

      // Ribbon width & depth gracefully proportional to exact colossal white/black key width
      const ribbonW = key.width * (key.isBlack ? 0.78 : 0.74);
      const ribbonD = key.isBlack ? 1.85 : 2.35;

      _dummyPos.set(key.x, centerY, key.zHit);
      _dummyScale.set(ribbonW, visibleLen, ribbonD);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.mesh.setMatrixAt(count, _dummyMat);

      const octaveNorm = (note.midi - MIDI_MIN) / 87;
      if (note.hand === 'left') {
        _noteColor.copy(moodColors.leftPrimary).lerp(moodColors.leftSecondary, octaveNorm * 0.75);
      } else {
        _noteColor.copy(moodColors.rightPrimary).lerp(moodColors.rightSecondary, octaveNorm * 0.65);
      }

      const c3 = count * 3;
      this.colorArray[c3] = _noteColor.r;
      this.colorArray[c3 + 1] = _noteColor.g;
      this.colorArray[c3 + 2] = _noteColor.b;
      this.velocityArray[count] = note.velocity;
      this.hitProgressArray[count] = hitProgress;
      this.heightArray[count] = visibleLen;

      count++;
    }

    this.activeCount = count;
    this.mesh.count = count;
    if (count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.colorAttr.needsUpdate = true;
      this.velocityAttr.needsUpdate = true;
      this.hitProgressAttr.needsUpdate = true;
      this.heightAttr.needsUpdate = true;
    }
  }

  getActiveInstanceCount(): number {
    return this.activeCount;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
