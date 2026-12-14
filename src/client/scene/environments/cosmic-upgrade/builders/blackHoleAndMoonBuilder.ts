import * as THREE from 'three';
import { createSchwarzschildBlackHoleMaterial } from '../../../shaders/cosmicBlackHoleShader';

function createLunarRimGlowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(clamp(1.0 - max(dot(vNormal, vViewDir), 0.0), 0.0, 1.0), 3.6);
        vec3 col = vec3(0.76, 0.86, 1.0) * rim * 0.48;
        gl_FragColor = vec4(col, rim * 0.42);
      }
    `
  });
}

export interface BlackHoleAndMoonHandle {
  group: THREE.Group;
  blackHoleMaterial: THREE.ShaderMaterial;
  blackHoleMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  moonAuraMaterial: THREE.ShaderMaterial;
  update(elapsedTime: number): void;
  syncCamera(camera: THREE.Camera): void;
}

/**
 * Builds the authentic Interstellar Gargantua Black Hole using the tuned 3D
 * Schwarzschild geodesic raymarching shader (`createSchwarzschildBlackHoleMaterial`)
 * with proper uCamLocalPos, uDiskNormal/Tangent/Bitangent, and FrontSide/BackSide
 * volume switching - plus a photorealistic cratered Moon.
 */
export function buildBlackHoleAndMoonSystem(
  parent: THREE.Scene,
  blackHolePos: THREE.Vector3 = new THREE.Vector3(-76, 38, -182),
  moonPos: THREE.Vector3 = new THREE.Vector3(115, -24, 95)
): BlackHoleAndMoonHandle {
  const group = new THREE.Group();
  group.name = 'BlackHoleAndMoonSystem';

  // 1. Authentic Interstellar Gargantua Black Hole (3D Schwarzschild geodesic volume)
  const bhScale = 8.2;
  const bhBoundRadiusUnits = 12.2;
  const boundWorldRadius = bhBoundRadiusUnits * bhScale;

  const bhGroup = new THREE.Group();
  bhGroup.name = 'GargantuaBlackHole';
  bhGroup.position.copy(blackHolePos);

  const blackHoleMaterial = createSchwarzschildBlackHoleMaterial(bhScale);
  const diskNormalLocal = new THREE.Vector3(-0.22, 0.90, 0.36).normalize();
  const diskTan = new THREE.Vector3()
    .crossVectors(new THREE.Vector3(0, 1, 0), diskNormalLocal)
    .normalize();
  const diskBitan = new THREE.Vector3().crossVectors(diskNormalLocal, diskTan).normalize();

  blackHoleMaterial.uniforms.uDiskNormal.value.copy(diskNormalLocal);
  blackHoleMaterial.uniforms.uDiskTangent.value.copy(diskTan);
  blackHoleMaterial.uniforms.uDiskBitangent.value.copy(diskBitan);
  if (blackHoleMaterial.uniforms.uSwirlSpeed) {
    blackHoleMaterial.uniforms.uSwirlSpeed.value = 1.0;
  }

  const bhGeo = new THREE.SphereGeometry(boundWorldRadius, 48, 32);
  const blackHoleMesh = new THREE.Mesh(bhGeo, blackHoleMaterial);
  blackHoleMesh.name = 'SchwarzschildBlackHoleVolume';
  blackHoleMesh.renderOrder = 2;
  bhGroup.add(blackHoleMesh);

  // Subtle high-altitude upper relativistic ion wisp
  const bhRimLight = new THREE.PointLight('#ff9c4a', 8.2, 460, 0.9);
  bhRimLight.name = 'BlackHoleAccretionLight';
  bhGroup.add(bhRimLight);

  group.add(bhGroup);

  // 2. Photorealistic Cratered Moon
  const moonGroup = new THREE.Group();
  moonGroup.name = 'CosmicMoon';
  moonGroup.position.copy(moonPos);

  let moonTex: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    const loader = new THREE.TextureLoader();
    moonTex = loader.load('/textures/cosmic/lunar_surface.png');
    moonTex.colorSpace = THREE.SRGBColorSpace;
    moonTex.wrapS = THREE.RepeatWrapping;
    moonTex.wrapT = THREE.ClampToEdgeWrapping;
  }

  const moonMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    bumpMap: moonTex,
    bumpScale: 1.4,
    roughness: 0.92,
    metalness: 0.04
  });

  const moonRadius = 34;
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(moonRadius, 64, 48), moonMat);
  moonMesh.name = 'CosmicMoonSurface';
  moonGroup.add(moonMesh);

  // Subtle realistic silvery-blue lunar atmospheric rim glow
  const moonAuraMaterial = createLunarRimGlowMaterial();
  const moonAura = new THREE.Mesh(
    new THREE.SphereGeometry(moonRadius * 1.015, 48, 32),
    moonAuraMaterial
  );
  moonAura.name = 'CosmicMoonRimAura';
  moonGroup.add(moonAura);

  const moonFillLight = new THREE.PointLight('#b8d4ff', 3.2, 260, 1.2);
  moonFillLight.name = 'CosmicMoonGlowLight';
  moonGroup.add(moonFillLight);

  group.add(moonGroup);
  parent.add(group);

  const scratchCamOffset = new THREE.Vector3();

  return {
    group,
    blackHoleMaterial,
    blackHoleMesh,
    moonMesh,
    moonAuraMaterial,
    update(elapsedTime: number): void {
      if (blackHoleMaterial.uniforms.uTime) {
        blackHoleMaterial.uniforms.uTime.value = elapsedTime;
      }
      if (moonAuraMaterial.uniforms.uTime) {
        moonAuraMaterial.uniforms.uTime.value = elapsedTime;
      }
      moonMesh.rotation.y = elapsedTime * 0.015;
    },
    syncCamera(camera: THREE.Camera): void {
      scratchCamOffset.copy(camera.position).sub(blackHolePos);
      const distToCam = scratchCamOffset.length();
      if (blackHoleMaterial.uniforms.uCamLocalPos) {
        blackHoleMaterial.uniforms.uCamLocalPos.value
          .copy(scratchCamOffset)
          .divideScalar(bhScale);
      }
      const targetSide = distToCam < boundWorldRadius * 1.06 ? THREE.BackSide : THREE.FrontSide;
      if (blackHoleMaterial.side !== targetSide) {
        blackHoleMaterial.side = targetSide;
        blackHoleMaterial.needsUpdate = true;
      }
    }
  };
}
