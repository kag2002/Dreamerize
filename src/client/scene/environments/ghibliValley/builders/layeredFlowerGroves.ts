import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import { getGhibliValleyHeight } from '../../../shaders/ghibliValleyShader';
import type { GhibliValleyScene } from '../GhibliValleyScene';

/**
 * Adds organic 3-layer painterly Studio Ghibli flower groves (Pass 2):
 * - Layer 1: delicate crossed tall grass / fern blade tufts (NO sharp low-poly cones!)
 * - Layer 2: soft cupped 5-petal blossom clusters (NO faceted dodecahedron rocks!)
 * - Layer 3: drifting sunlit dandelion seeds / pollen motes.
 */
export function buildLayeredFlowerGroves(
  this: GhibliValleyScene,
  _sunDir: THREE.Vector3,
): (dt: number, elapsed: number) => void {
  const root = new THREE.Group();
  root.name = 'GhibliLayeredFlowerGroves';
  const rand = mulberry32(9187);

  const groveCenters: Array<[number, number, number]> = [
    [-6.5, 8.5, 3.6],
    [6.8, 10.2, 3.8],
    [-19.5, 8.2, 4.0],
    [-25.5, 13.8, 4.2],
    [-11.8, -1.8, 3.2],
    [16.8, 2.5, 3.4],
    [13.5, 16.5, 3.8],
    [-9.2, 18.5, 4.2],
    [4.2, 20.5, 3.5],
    [-18.0, 22.0, 4.0],
    [19.5, 22.0, 3.6],
    [10.2, -17.5, 3.0],
    [-8.5, -19.5, 3.0],
    [22.5, -14.0, 3.4],
    [-28.0, -5.0, 4.4],
    [28.5, 2.0, 4.0],
    [-3.5, 28.0, 4.2],
    [11.0, 29.0, 3.8],
    // Fill bald lawn left of the hillside rill near the waterwheel & cottage
    [15.8, -3.5, 2.8],
    [15.2, -1.2, 2.6],
    [13.6, -4.8, 2.8],
    [13.8, -2.4, 2.5],
    [12.2, -3.2, 2.4],
  ];

  // Layer 1: Soft arched grass & fern blades (crossed thin ribbon triangles, zero cone pyramids)
  const bladeVerts = new Float32Array([
    // Blade 1 (angled left-out)
    -0.06, 0.0, 0.0,  0.06, 0.0, 0.0,  -0.12, 0.62, 0.08,
    // Blade 2 (angled right-out)
    -0.06, 0.0, 0.0,  0.06, 0.0, 0.0,   0.14, 0.56, -0.06,
    // Blade 3 (tall center slightly arched forward)
    -0.05, 0.0, 0.0,  0.05, 0.0, 0.0,   0.02, 0.72, 0.14,
  ]);
  const tuftGeo = new THREE.BufferGeometry();
  tuftGeo.setAttribute('position', new THREE.BufferAttribute(bladeVerts, 3));
  tuftGeo.computeVertexNormals();

  const tuftMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  this.extraMaterials.push(tuftMat);

  const tuftPalette = ['#237a3c', '#35963a', '#52b238', '#78cc3e'];
  const tuftMatrices: THREE.Matrix4[] = [];
  const tuftColors: THREE.Color[] = [];

  // Layer 2: Delicate flat-cupped petal disc blossoms (clean organic silhouettes)
  const bloomGeo = new THREE.CircleGeometry(0.14, 5);
  bloomGeo.rotateX(-Math.PI * 0.42);
  const bloomMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.74,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  this.extraMaterials.push(bloomMat);

  const bloomPalette = [
    '#e85d44',
    '#f27885',
    '#f7da48',
    '#fffef5',
    '#f4a236',
    '#7890f0',
  ];
  const bloomMatrices: THREE.Matrix4[] = [];
  const bloomColors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();

  for (const [cx, cz, radius] of groveCenters) {
    const nestTint = bloomPalette[Math.floor(rand() * bloomPalette.length)];
    for (let i = 0; i < 24; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const px = cx + Math.cos(a) * r;
      const pz = cz + Math.sin(a) * r;
      if (this.isExcludedFromFlora(px, pz)) continue;
      const py = getGhibliValleyHeight(px, pz) - 0.03;
      dummy.position.set(px, py, pz);
      dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
      const s = 0.75 + rand() * 0.85;
      dummy.scale.set(s, s * (0.75 + rand() * 0.45), s);
      dummy.updateMatrix();
      tuftMatrices.push(dummy.matrix.clone());
      tuftColors.push(new THREE.Color(tuftPalette[Math.floor(rand() * tuftPalette.length)]));
    }

    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * (radius * 0.92);
      const px = cx + Math.cos(a) * r;
      const pz = cz + Math.sin(a) * r;
      if (this.isExcludedFromFlora(px, pz)) continue;
      const py = getGhibliValleyHeight(px, pz) + 0.18 + rand() * 0.34;
      dummy.position.set(px, py, pz);
      dummy.rotation.set((rand() - 0.5) * 0.55, rand() * Math.PI * 2, (rand() - 0.5) * 0.55);
      const s = 0.65 + rand() * 0.75;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bloomMatrices.push(dummy.matrix.clone());
      const hex = rand() < 0.7 ? nestTint : bloomPalette[Math.floor(rand() * bloomPalette.length)];
      bloomColors.push(new THREE.Color(hex));
    }
  }

  if (tuftMatrices.length > 0) {
    const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftMatrices.length);
    tuftMesh.name = 'GhibliGroveTufts';
    tuftMesh.castShadow = false;
    tuftMesh.receiveShadow = true;
    for (let i = 0; i < tuftMatrices.length; i++) {
      tuftMesh.setMatrixAt(i, tuftMatrices[i]);
      tuftMesh.setColorAt(i, tuftColors[i]);
    }
    tuftMesh.instanceMatrix.needsUpdate = true;
    if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
    root.add(tuftMesh);
  }

  if (bloomMatrices.length > 0) {
    const bloomMesh = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomMatrices.length);
    bloomMesh.name = 'GhibliGroveBlooms';
    bloomMesh.castShadow = false;
    bloomMesh.receiveShadow = false;
    for (let i = 0; i < bloomMatrices.length; i++) {
      bloomMesh.setMatrixAt(i, bloomMatrices[i]);
      bloomMesh.setColorAt(i, bloomColors[i]);
    }
    bloomMesh.instanceMatrix.needsUpdate = true;
    if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true;
    root.add(bloomMesh);
  }

  // Layer 3: Drifting sunlit dandelion seeds / pollen motes
  const moteCount = 90;
  const moteGeo = new THREE.OctahedronGeometry(0.055, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: '#fffce0',
    transparent: true,
    opacity: 0.78,
  });
  this.extraMaterials.push(moteMat);
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motes.name = 'GhibliPollenMotes';
  const moteSeeds: Array<{ x: number; y: number; z: number; sp: number; ph: number }> = [];
  for (let i = 0; i < moteCount; i++) {
    const mx = (rand() - 0.5) * 58;
    const mz = -18 + rand() * 48;
    const my = getGhibliValleyHeight(mx, mz) + 0.65 + rand() * 3.8;
    moteSeeds.push({ x: mx, y: my, z: mz, sp: 0.35 + rand() * 0.55, ph: rand() * Math.PI * 2 });
    dummy.position.set(mx, my, mz);
    dummy.scale.setScalar(0.8 + rand() * 0.65);
    dummy.updateMatrix();
    motes.setMatrixAt(i, dummy.matrix);
  }
  motes.instanceMatrix.needsUpdate = true;
  root.add(motes);

  this.scene.add(root);

  return (_dt: number, elapsed: number) => {
    for (let i = 0; i < moteCount; i++) {
      const ms = moteSeeds[i];
      const dx = Math.sin(elapsed * ms.sp * 0.6 + ms.ph) * 2.2;
      const dy = Math.sin(elapsed * ms.sp + ms.ph * 1.3) * 0.45;
      const dz = Math.cos(elapsed * ms.sp * 0.5 + ms.ph * 0.7) * 1.8;
      dummy.position.set(ms.x + dx, ms.y + dy, ms.z + dz);
      dummy.rotation.set(elapsed * 0.5, elapsed * 0.7 + ms.ph, 0);
      dummy.scale.setScalar(0.85 + Math.sin(elapsed * 2.0 + ms.ph) * 0.2);
      dummy.updateMatrix();
      motes.setMatrixAt(i, dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
  };
}
