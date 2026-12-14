import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveMoodColors } from '../PianoMoods';
import type { MusicEnergySnapshot } from '../PianoMusicEngine';
import {
  AURORA_RIBBON_FRAGMENT_SHADER,
  AURORA_RIBBON_VERTEX_SHADER,
  LEY_LINE_FRAGMENT_SHADER,
  LEY_LINE_VERTEX_SHADER,
} from '../shaders/AetherSpiritShaders';

export const SKY_LEY_LINE_COUNT = 16;
export const MOUNTAIN_CLOUD_COUNT = 64;
export const AURORA_RIBBON_COUNT = 6;

const CLOUD_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aCloudPose;
  attribute vec2 aCloudScale;
  attribute float aPhase;

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vPhase;

  void main() {
    vUv = uv;
    vPhase = aPhase;

    // Slow glacial drift along the 360-degree mountain ring
    float baseAngle = aCloudPose.x + uTime * 0.008 * (mod(aPhase * 10.0, 2.0) > 1.0 ? 1.0 : -1.0);
    float radius = aCloudPose.y;
    float baseY = aCloudPose.z + sin(uTime * 0.25 + aPhase) * 14.0;

    vec3 center = vec3(cos(baseAngle) * radius, baseY, sin(baseAngle) * radius);

    // Camera-facing soft billboard aligned horizontally
    vec3 toCam = normalize(cameraPosition - center);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    vec3 up = normalize(cross(toCam, right));

    vec3 worldPos = center + right * (position.x * aCloudScale.x) + up * (position.y * aCloudScale.y);
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3 uSkyHorizon;
  uniform vec3 uJadeColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vPhase;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float radial = length(vec2(p.x * 0.85, p.y * 1.45));
    float puff1 = 1.0 - smoothstep(0.15, 0.95, radial);
    float billow = 0.5 + 0.5 * sin(p.x * 4.2 + uTime * 0.2 + vPhase) * cos(p.y * 3.6 - vPhase);
    float alpha = puff1 * (0.35 + 0.65 * billow) * 0.22;
    if (alpha < 0.01) discard;

    // Translucent ink-jade mist glowing softly along upper ridge
    float topRim = smoothstep(-0.3, 0.75, p.y);
    vec3 col = mix(uSkyHorizon * 0.85, uJadeColor * 0.72, topRim * 0.42);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.35, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.75));

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.28));
  }
`;

function buildAuroraRibbonsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < AURORA_RIBBON_COUNT; i++) {
    const startAngle = (i / AURORA_RIBBON_COUNT) * Math.PI * 2 + 0.22;
    const arcSpan = Math.PI * 0.72;
    const rBase = 1620 + (i % 3) * 480;
    const altBase = 620 + (i % 3) * 150;
    const curtainHeight = 195 + (i % 2) * 75;

    const plane = new THREE.PlaneGeometry(1, 1, 56, 6);
    const pos = plane.getAttribute('position');
    const uv = plane.getAttribute('uv');
    for (let v = 0; v < pos.count; v++) {
      const u = uv.getX(v);
      const vv = uv.getY(v);
      const ang = startAngle + u * arcSpan;
      const r = rBase + Math.sin(u * Math.PI * 2.5 + i) * 280;
      const y = altBase + vv * curtainHeight + Math.sin(u * Math.PI) * 80;
      pos.setXYZ(v, Math.cos(ang) * r, y, Math.sin(ang) * r);
    }
    const nonIdx = plane.toNonIndexed();
    plane.dispose();
    nonIdx.computeVertexNormals();
    parts.push(nonIdx);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Aurora Ribbons geometry');
  return merged;
}

/**
 * Builds 16 sweeping 3D Sky Ley Line energy rivers streaming from the 16 perimeter Spirit Obelisks
 * -> arching over the 8 Outer Realms & 8 Mid-Ground Sanctuaries -> converging into the Central Spire.
 */
function buildSkyLeyLinesGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (let i = 0; i < SKY_LEY_LINE_COUNT; i++) {
    const a = (i / SKY_LEY_LINE_COUNT) * Math.PI * 2;
    const isOuterRealmPath = i % 2 === 0;
    const obeliskR = 2380;
    const islandR = isOuterRealmPath ? 1920 : 1120;

    const p0 = new THREE.Vector3(Math.cos(a) * obeliskR, 170, Math.sin(a) * obeliskR);
    const p1 = new THREE.Vector3(
      Math.cos(a + 0.08) * islandR,
      isOuterRealmPath ? 155 : 115,
      Math.sin(a + 0.08) * islandR,
    );
    const p2 = new THREE.Vector3(
      Math.cos(a - 0.14) * 780,
      175 + (i % 3) * 34,
      Math.sin(a - 0.14) * 780,
    );
    const p3 = new THREE.Vector3(
      Math.cos(a + 0.18) * 260,
      135 + (i % 2) * 28,
      Math.sin(a + 0.18) * 260,
    );
    const p4 = new THREE.Vector3(0, 145 + (i % 4) * 12, -18);

    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4]);
    const tube = new THREE.TubeGeometry(curve, 60, isOuterRealmPath ? 2.6 : 1.9, 6, false);
    const nonIdx = tube.toNonIndexed();
    tube.dispose();
    nonIdx.computeVertexNormals();
    parts.push(nonIdx);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Sky Ley Lines geometry');
  return merged;
}

/**
 * AetherAtmosphereAndLeyLines:
 * - 6 3D Curved Overhead Aurora Silk Ribbons undulating high across the night sky
 * - 64 GPU-Instanced Ink-Jade Mountain Cloud Billboards drifting along the 360-degree mountain ridge
 * - 16 Flowing Sky Ley Lines (CatmullRomCurve3 Tubes) streaming Qi energy from perimeter obelisks
 *   through the islands straight into the Central Harmony Spire
 */
export class AetherAtmosphereAndLeyLines {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.ShaderMaterial[] = [];

  private readonly auroraMaterial: THREE.ShaderMaterial;
  private readonly leyLineMaterial: THREE.ShaderMaterial;
  private readonly cloudMaterial: THREE.ShaderMaterial;

  constructor(moodColors: LiveMoodColors, fogDensity: number) {
    this.group.name = 'AetherAtmosphereAndLeyLines';

    // 1. Overhead 3D Aurora Silk Ribbons (1 draw call)
    const auroraGeom = buildAuroraRibbonsGeometry();
    this.geometries.push(auroraGeom);
    this.auroraMaterial = new THREE.ShaderMaterial({
      vertexShader: AURORA_RIBBON_VERTEX_SHADER,
      fragmentShader: AURORA_RIBBON_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uJadeColor: { value: moodColors.leftPrimary.clone() },
        uCyanColor: { value: moodColors.rightPrimary.clone() },
        uVioletColor: { value: moodColors.leftSecondary.clone() },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.auroraMaterial);
    const auroraMesh = new THREE.Mesh(auroraGeom, this.auroraMaterial);
    auroraMesh.name = 'OverheadAuroraSilkRibbons';
    auroraMesh.frustumCulled = false;
    this.group.add(auroraMesh);

    // 2. 16 Flowing Sky Ley Line Rivers (1 draw call)
    const leyGeom = buildSkyLeyLinesGeometry();
    this.geometries.push(leyGeom);
    this.leyLineMaterial = new THREE.ShaderMaterial({
      vertexShader: LEY_LINE_VERTEX_SHADER,
      fragmentShader: LEY_LINE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uPrimaryColor: { value: moodColors.leftPrimary.clone() },
        uSecondaryColor: { value: moodColors.rightPrimary.clone() },
        uGoldColor: { value: moodColors.accentMetal.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.leyLineMaterial);
    const leyMesh = new THREE.Mesh(leyGeom, this.leyLineMaterial);
    leyMesh.name = 'SkyLeyLineEnergyRivers';
    leyMesh.frustumCulled = false;
    this.group.add(leyMesh);

    // 3. 64 GPU-Instanced Ink-Jade Mountain Mist Cloud Billboards (1 draw call)
    const cloudBase = new THREE.PlaneGeometry(1, 1, 1, 1);
    const cloudGeom = new THREE.InstancedBufferGeometry();
    cloudGeom.setAttribute('position', cloudBase.getAttribute('position'));
    cloudGeom.setAttribute('uv', cloudBase.getAttribute('uv'));
    if (cloudBase.index) cloudGeom.setIndex(cloudBase.index);
    cloudGeom.instanceCount = MOUNTAIN_CLOUD_COUNT;

    const poses = new Float32Array(MOUNTAIN_CLOUD_COUNT * 4);
    const scales = new Float32Array(MOUNTAIN_CLOUD_COUNT * 2);
    const phases = new Float32Array(MOUNTAIN_CLOUD_COUNT);
    for (let i = 0; i < MOUNTAIN_CLOUD_COUNT; i++) {
      poses[i * 4] = (i / MOUNTAIN_CLOUD_COUNT) * Math.PI * 2 + (i % 3) * 0.05;
      poses[i * 4 + 1] = 2820 + (i % 5) * 110;
      poses[i * 4 + 2] = 120 + (i % 4) * 72;
      poses[i * 4 + 3] = 1.0;
      scales[i * 2] = 440 + (i % 4) * 130;
      scales[i * 2 + 1] = 145 + (i % 3) * 45;
      phases[i] = i * 1.13;
    }
    cloudGeom.setAttribute('aCloudPose', new THREE.InstancedBufferAttribute(poses, 4));
    cloudGeom.setAttribute('aCloudScale', new THREE.InstancedBufferAttribute(scales, 2));
    cloudGeom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    cloudBase.dispose();
    this.geometries.push(cloudGeom);

    this.cloudMaterial = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERTEX_SHADER,
      fragmentShader: CLOUD_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uSkyHorizon: { value: moodColors.skyHorizon.clone() },
        uJadeColor: { value: moodColors.leftPrimary.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.cloudMaterial);
    const cloudMesh = new THREE.Mesh(cloudGeom, this.cloudMaterial);
    cloudMesh.name = 'InkJadeMountainCloudBanks';
    cloudMesh.frustumCulled = false;
    this.group.add(cloudMesh);
  }

  update(
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
  ): void {
    const overall = Math.min(
      1,
      energy.bass * 0.35 + energy.mid * 0.35 + energy.treble * 0.3 + energy.climax * 0.25,
    );

    this.auroraMaterial.uniforms.uTime.value = elapsed;
    this.auroraMaterial.uniforms.uClimax.value = energy.climax;
    this.auroraMaterial.uniforms.uJadeColor.value.copy(moodColors.leftPrimary);
    this.auroraMaterial.uniforms.uCyanColor.value.copy(moodColors.rightPrimary);
    this.auroraMaterial.uniforms.uVioletColor.value.copy(moodColors.leftSecondary);

    this.leyLineMaterial.uniforms.uTime.value = elapsed;
    this.leyLineMaterial.uniforms.uEnergy.value = overall;
    this.leyLineMaterial.uniforms.uPrimaryColor.value.copy(moodColors.leftPrimary);
    this.leyLineMaterial.uniforms.uSecondaryColor.value.copy(moodColors.rightPrimary);
    this.leyLineMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.leyLineMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.leyLineMaterial.uniforms.uFogDensity.value = fogDensity;

    this.cloudMaterial.uniforms.uTime.value = elapsed;
    this.cloudMaterial.uniforms.uSkyHorizon.value.copy(moodColors.skyHorizon);
    this.cloudMaterial.uniforms.uJadeColor.value.copy(moodColors.leftPrimary);
    this.cloudMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.cloudMaterial.uniforms.uFogDensity.value = fogDensity;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.group.clear();
  }
}
