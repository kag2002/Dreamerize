import * as THREE from 'three';
import { GHIBLI_SEA_LEVEL } from '../../../shaders/ghibliValleyShader';
import type { GhibliValleyScene, PbrSceneAssets } from '../GhibliValleyScene';

function createStationSignTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#f6eedc';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#2d4b5e';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  ctx.fillStyle = '#2d4b5e';
  ctx.fillRect(22, 122, c.width - 44, 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e2c36';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('第六駅', c.width / 2, 86);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#2d4b5e';
  ctx.fillText('SIXTH STATION', c.width / 2, 166);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the iconic Spirited Away inspired submerged sea train station ("Sixth Station"):
 * - Half-submerged weathered timber sleepers & steel rails stretching into the bay
 * - Utility poles with sagging catenary wires marching over shimmering water
 * - Isolated wooden platform with curved terracotta shelter roof, bench, vintage lantern,
 *   station sign, semaphore signal, and two translucent spirit passengers.
 */
export function buildSubmergedSeaStation(
  this: GhibliValleyScene,
  pbr: PbrSceneAssets,
): (dt: number, elapsed: number) => void {
  const root = new THREE.Group();
  root.name = 'GhibliSubmergedSeaStation';

  const trackX = -12.0;
  const zStart = -31.5;
  const zEnd = -74.0;
  const platformZ = -62.0;
  const seaY = GHIBLI_SEA_LEVEL;

  const woodMat = new THREE.MeshStandardMaterial({
    map: pbr.timberWood.map,
    normalMap: pbr.timberWood.normalMap,
    color: '#6e5640',
    roughness: 0.88,
  });
  const dampWoodMat = new THREE.MeshStandardMaterial({
    map: pbr.timberWood.map,
    color: '#46392c',
    roughness: 0.62,
  });
  const stonePierMat = new THREE.MeshStandardMaterial({
    map: pbr.stoneMasonry.map,
    normalMap: pbr.stoneMasonry.normalMap,
    color: '#4c5c56',
    roughness: 0.90,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({
    color: '#5c6670',
    roughness: 0.36,
    metalness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: pbr.terracottaRoof.map,
    normalMap: pbr.terracottaRoof.normalMap,
    color: '#b84b36',
    roughness: 0.82,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff1c2',
    emissive: new THREE.Color('#ffbe5c'),
    emissiveIntensity: 1.85,
    roughness: 0.3,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#252c33',
    roughness: 0.45,
    metalness: 0.7,
  });
  const spiritMat = new THREE.MeshBasicMaterial({
    color: '#1b2633',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const wireMat = new THREE.LineBasicMaterial({ color: '#2b3440' });

  this.extraMaterials.push(
    woodMat,
    dampWoodMat,
    stonePierMat,
    railSteelMat,
    roofMat,
    lanternGlowMat,
    ironMat,
    spiritMat,
    wireMat,
  );

  // 1. Half-submerged sleepers (InstancedMesh) & twin steel rails
  const sleeperCount = 46;
  const sleeperGeo = new THREE.BoxGeometry(2.3, 0.16, 0.28);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, dampWoodMat, sleeperCount);
  sleepers.name = 'SeaStationSleepers';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const t = i / (sleeperCount - 1);
    const z = zStart + (zEnd - zStart) * t;
    dummy.position.set(trackX, seaY + 0.04 - t * 0.06, z);
    dummy.rotation.set(0, Math.sin(i * 0.7) * 0.02, 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  root.add(sleepers);

  const railLen = Math.abs(zEnd - zStart);
  const railGeo = new THREE.BoxGeometry(0.11, 0.14, railLen);
  for (const offset of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(railGeo, railSteelMat);
    rail.position.set(trackX + offset, seaY + 0.14, (zStart + zEnd) * 0.5);
    rail.rotation.x = 0.0014;
    root.add(rail);
  }

  // 2. Submerged utility poles & sagging catenary wires
  const poleZList = [-36.0, -47.0, -58.5, -70.0];
  const poleTips: THREE.Vector3[] = [];
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 6.2, 7);
  const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.14);
  for (const pz of poleZList) {
    const px = trackX - 1.95;
    const pole = new THREE.Mesh(poleGeo, woodMat);
    pole.position.set(px, seaY + 2.5, pz);
    root.add(pole);

    const arm = new THREE.Mesh(armGeo, woodMat);
    arm.position.set(px + 0.45, seaY + 5.1, pz);
    root.add(arm);
    poleTips.push(new THREE.Vector3(px + 0.85, seaY + 5.1, pz));
  }
  for (let i = 0; i < poleTips.length - 1; i++) {
    const a = poleTips[i];
    const b = poleTips[i + 1];
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.72;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const wireGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(14));
    root.add(new THREE.Line(wireGeo, wireMat));
  }

  // 3. Isolated wooden station platform resting on mossy stone piers
  const platGroup = new THREE.Group();
  platGroup.position.set(trackX + 2.65, seaY, platformZ);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 12.2), woodMat);
  deck.position.y = 0.92;
  deck.castShadow = true;
  deck.receiveShadow = true;
  platGroup.add(deck);

  const pierGeo = new THREE.BoxGeometry(0.7, 2.2, 0.7);
  for (const px of [-1.2, 1.2]) {
    for (const pz of [-5.0, -1.7, 1.7, 5.0]) {
      const pier = new THREE.Mesh(pierGeo, stonePierMat);
      pier.position.set(px, -0.15, pz);
      platGroup.add(pier);
    }
  }

  // Short waiting shelter pavilion with pitched terracotta roof
  const postGeo = new THREE.CylinderGeometry(0.11, 0.12, 3.1, 7);
  for (const px of [-1.25, 1.25]) {
    for (const pz of [-3.2, 0.0, 3.2]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 2.55, pz);
      platGroup.add(post);
    }
  }

  // Back windbreak slats
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 6.5), woodMat);
  backWall.position.set(1.25, 1.98, 0);
  platGroup.add(backWall);

  // Sloped double-eave terracotta roof
  const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.18, 7.6), roofMat);
  roofLeft.position.set(-0.78, 4.35, 0);
  roofLeft.rotation.z = 0.34;
  platGroup.add(roofLeft);
  const roofRight = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.18, 7.6), roofMat);
  roofRight.position.set(0.78, 4.35, 0);
  roofRight.rotation.z = -0.34;
  platGroup.add(roofRight);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 7.75), ironMat);
  ridge.position.set(0, 4.68, 0);
  platGroup.add(ridge);

  // Wooden waiting bench
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 3.1), woodMat);
  seat.position.set(0.55, 1.48, 0);
  platGroup.add(seat);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 3.1), woodMat);
  benchBack.position.set(0.84, 1.82, 0);
  platGroup.add(benchBack);
  for (const lz of [-1.2, 1.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.12), ironMat);
    leg.position.set(0.55, 1.25, lz);
    platGroup.add(leg);
  }

  // Station sign board
  const signTex = createStationSignTexture();
  if (signTex) {
    this.extraTextures.push(signTex);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.65,
    });
    this.extraMaterials.push(signMat);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 2.25), signMat);
    signBoard.position.set(0.0, 3.2, -4.6);
    platGroup.add(signBoard);
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.8, 6), ironMat);
    signPost.position.set(0.0, 2.1, -4.6);
    platGroup.add(signPost);
  }

  // Warm hanging station lantern & soft point light
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lanternGlowMat);
  lantern.position.set(-0.95, 3.35, 2.8);
  platGroup.add(lantern);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 8), ironMat);
  lanternCap.position.set(-0.95, 3.62, 2.8);
  platGroup.add(lanternCap);

  const lanternLight = new THREE.PointLight('#ffbe66', 2.4, 14, 1.5);
  lanternLight.position.set(-0.95, 3.2, 2.8);
  platGroup.add(lanternLight);

  // Semaphore signal post at end of platform
  const sigPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 7), ironMat);
  sigPole.position.set(-1.3, 2.9, -5.6);
  platGroup.add(sigPole);
  const sigArm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.06), roofMat);
  sigArm.position.set(-0.85, 4.75, -5.6);
  sigArm.rotation.z = -0.25;
  platGroup.add(sigArm);

  // 2 translucent shadowy spirit passengers waiting quietly
  const spirits: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const sp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.92, 4, 8), spiritMat);
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), spiritMat);
    head.position.y = 1.48;
    sp.add(body, head);
    sp.position.set(-0.45, 1.06, i === 0 ? -0.9 : 1.35);
    platGroup.add(sp);
    spirits.push(sp);
  }

  root.add(platGroup);
  this.scene.add(root);

  return (_dt: number, elapsed: number) => {
    lanternLight.intensity = 2.25 + Math.sin(elapsed * 2.6) * 0.25;
    for (let i = 0; i < spirits.length; i++) {
      spirits[i].position.y = 1.06 + Math.sin(elapsed * 1.1 + i * 2.2) * 0.035;
    }
  };
}
