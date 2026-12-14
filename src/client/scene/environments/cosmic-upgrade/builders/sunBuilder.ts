import * as THREE from 'three';
import {
  createSurrealSunMaterial,
  createSolarCoronaMaterial,
  createSolarProminenceArcMaterial
} from '../../../shaders/cosmicBlackHoleShader';

export interface SurrealSunHandle {
  group: THREE.Group;
  position: THREE.Vector3;
  sunMaterial: THREE.ShaderMaterial;
  coronaMaterial: THREE.ShaderMaterial;
  flareMaterial: THREE.ShaderMaterial;
  arcMaterials: THREE.ShaderMaterial[];
  update(elapsedTime: number, cameraPos?: THREE.Vector3): void;
}

function createSolarFlareMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 }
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
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        // Soft golden-white atmospheric halo
        float coreHalo = exp(-r * 3.4) * 1.15;
        float wideHalo = exp(-r * 1.45) * 0.42;

        // Anamorphic + 6-point diffraction spikes
        float hStreak = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 1.6) * 0.65;
        float vStreak = exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 2.2) * 0.35;
        float rays = pow(max(0.0, cos(angle * 6.0 + uTime * 0.08)), 10.0) * exp(-r * 2.4) * 0.45;
        float fineRays = pow(max(0.0, cos(angle * 12.0 - uTime * 0.05)), 16.0) * exp(-r * 3.1) * 0.25;

        float shimmer = 0.94 + 0.06 * sin(uTime * 1.7 + angle * 3.0);
        float alpha = (coreHalo + wideHalo + hStreak + vStreak + rays + fineRays) * shimmer * uIntensity;
        alpha *= smoothstep(1.0, 0.72, r);

        vec3 innerCol = vec3(1.0, 0.97, 0.88);
        vec3 midCol = vec3(1.0, 0.68, 0.24);
        vec3 outerCol = vec3(0.95, 0.32, 0.08);
        vec3 col = mix(innerCol, midCol, smoothstep(0.08, 0.42, r));
        col = mix(col, outerCol, smoothstep(0.38, 0.85, r));
        col += vec3(0.45, 0.72, 1.0) * hStreak * 0.25;

        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
      }
    `
  });
}

/**
 * Builds the hero Surreal Boiling Sun with animated plasma granulation,
 * multi-layer corona, prominence arcs, HDR lens flare, and warm solar point light.
 */
export function buildSurrealSunSystem(
  parent: THREE.Scene,
  sunPos: THREE.Vector3 = new THREE.Vector3(68, 36, -155)
): SurrealSunHandle {
  const group = new THREE.Group();
  group.name = 'SurrealSunSystem';
  group.position.copy(sunPos);

  const sunRadius = 28;
  const sunMaterial = createSurrealSunMaterial();
  const sunGeo = new THREE.SphereGeometry(sunRadius, 64, 48);
  const sunMesh = new THREE.Mesh(sunGeo, sunMaterial);
  sunMesh.name = 'SurrealSunCore';
  group.add(sunMesh);

  // Inner + outer volumetric corona billboards
  const coronaMaterial = createSolarCoronaMaterial();
  const coronaGeo = new THREE.PlaneGeometry(sunRadius * 4.4, sunRadius * 4.4);
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMaterial);
  coronaMesh.name = 'SurrealSunCorona';
  group.add(coronaMesh);

  // HDR anamorphic lens flare & diffraction rays
  const flareMaterial = createSolarFlareMaterial();
  const flareGeo = new THREE.PlaneGeometry(sunRadius * 7.8, sunRadius * 7.8);
  const flareMesh = new THREE.Mesh(flareGeo, flareMaterial);
  flareMesh.name = 'SurrealSunLensFlare';
  group.add(flareMesh);

  // 4 boiling magnetic prominence arcs around the limb
  const arcMaterials: THREE.ShaderMaterial[] = [];
  const arcConfigs = [
    { rx: 0.35, ry: 0.2, rz: 0.6, r: sunRadius * 1.12, tube: 1.15 },
    { rx: -0.5, ry: 1.1, rz: -0.4, r: sunRadius * 1.18, tube: 0.95 },
    { rx: 0.9, ry: -0.6, rz: 0.25, r: sunRadius * 1.14, tube: 1.05 },
    { rx: -0.25, ry: -1.3, rz: 0.85, r: sunRadius * 1.22, tube: 0.85 }
  ];

  for (let i = 0; i < arcConfigs.length; i++) {
    const cfg = arcConfigs[i];
    const arcMat = createSolarProminenceArcMaterial();
    arcMaterials.push(arcMat);
    const arcGeo = new THREE.TorusGeometry(cfg.r, cfg.tube, 12, 64, Math.PI * 0.62);
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.rotation.set(cfg.rx, cfg.ry, cfg.rz);
    arcMesh.name = `SolarProminenceArc_${i}`;
    group.add(arcMesh);
  }

  // Warm solar point light to illuminate nearby asteroids & dust
  const sunLight = new THREE.PointLight('#ffbe73', 9.5, 650, 0.85);
  sunLight.name = 'SurrealSunPointLight';
  group.add(sunLight);

  parent.add(group);

  return {
    group,
    position: sunPos.clone(),
    sunMaterial,
    coronaMaterial,
    flareMaterial,
    arcMaterials,
    update(elapsedTime: number, cameraPos?: THREE.Vector3): void {
      sunMaterial.uniforms.uTime.value = elapsedTime;
      coronaMaterial.uniforms.uTime.value = elapsedTime;
      flareMaterial.uniforms.uTime.value = elapsedTime;
      for (let i = 0; i < arcMaterials.length; i++) {
        arcMaterials[i].uniforms.uTime.value = elapsedTime + i * 1.7;
      }
      sunMesh.rotation.y = elapsedTime * 0.028;
      if (cameraPos) {
        coronaMesh.lookAt(cameraPos);
        flareMesh.lookAt(cameraPos);
      }
    }
  };
}
