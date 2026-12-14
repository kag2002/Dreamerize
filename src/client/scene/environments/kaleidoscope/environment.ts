import * as THREE from 'three';
import type { KaleidoscopePalette } from './palettes';

export interface ProceduralOpticalEnvironment {
  texture: THREE.Texture | null;
  dispose: () => void;
}

/**
 * Generates a local, procedural PMREM studio environment tailored for
 * obsidian mirrors, brushed brass frames, and dichroic glass prisms.
 * Uses zero external assets and disposes its temporary build scene immediately.
 */
export function createOpticalPMREMEnvironment(
  renderer: THREE.WebGLRenderer | null,
  palette: KaleidoscopePalette,
): ProceduralOpticalEnvironment {
  if (!renderer || typeof renderer.getContext !== 'function') {
    return { texture: null, dispose: () => {} };
  }

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    gl = renderer.getContext();
  } catch {
    gl = null;
  }

  if (!gl) {
    return { texture: null, dispose: () => {} };
  }

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(palette.bgHex);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const primaryCol = new THREE.Color(palette.primaryHex);
  const secondaryCol = new THREE.Color(palette.secondaryHex);
  const accentCol = new THREE.Color(palette.accentHex);

  // Soft zenith architectural skylight ring (warm champagne / gold)
  const zenithRingGeo = trackGeo(new THREE.TorusGeometry(14, 1.35, 16, 48));
  const zenithRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: primaryCol.clone().multiplyScalar(2.6),
    }),
  );
  const zenithRing = new THREE.Mesh(zenithRingGeo, zenithRingMat);
  zenithRing.rotation.x = Math.PI / 2;
  zenithRing.position.set(0, 18, 0);
  envScene.add(zenithRing);

  // Inner crown pearl halo for smooth top-down specular gradients
  const crownDiscGeo = trackGeo(new THREE.CircleGeometry(6.5, 32));
  const crownDiscMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F7F1E3').lerp(primaryCol, 0.35).multiplyScalar(1.9),
      side: THREE.DoubleSide,
    }),
  );
  const crownDisc = new THREE.Mesh(crownDiscGeo, crownDiscMat);
  crownDisc.rotation.x = Math.PI / 2;
  crownDisc.position.set(0, 22, 0);
  envScene.add(crownDisc);

  // 6 tall gallery reflection softboxes arranged radially (alternating primary & secondary)
  const panelGeo = trackGeo(new THREE.PlaneGeometry(5.5, 18));
  const primaryPanelMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: primaryCol.clone().multiplyScalar(2.1),
      side: THREE.DoubleSide,
    }),
  );
  const secondaryPanelMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: secondaryCol.clone().multiplyScalar(1.85),
      side: THREE.DoubleSide,
    }),
  );
  const accentPanelMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentCol.clone().multiplyScalar(1.7),
      side: THREE.DoubleSide,
    }),
  );

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const radius = 22;
    const mat =
      i % 3 === 0 ? primaryPanelMat : i % 3 === 1 ? secondaryPanelMat : accentPanelMat;
    const panel = new THREE.Mesh(panelGeo, mat);
    panel.position.set(Math.cos(angle) * radius, 7.5, Math.sin(angle) * radius);
    panel.lookAt(0, 5, 0);
    envScene.add(panel);
  }

  // Horizon specular strip for sleek metallic bevel catchlights
  const horizonBandGeo = trackGeo(new THREE.CylinderGeometry(24, 24, 1.4, 48, 1, true));
  const horizonBandMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: secondaryCol.clone().lerp(primaryCol, 0.5).multiplyScalar(0.95),
      side: THREE.BackSide,
    }),
  );
  const horizonBand = new THREE.Mesh(horizonBandGeo, horizonBandMat);
  horizonBand.position.set(0, 1.2, 0);
  envScene.add(horizonBand);

  // Subtle dark mirror bounce floor so underside reflections stay rich obsidian
  const floorGeo = trackGeo(new THREE.CircleGeometry(26, 32));
  const floorMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.floorTintHex).multiplyScalar(0.75),
      side: THREE.DoubleSide,
    }),
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -10, 0);
  envScene.add(floor);

  let pmremGenerator: THREE.PMREMGenerator | null = null;
  let renderTarget: THREE.WebGLRenderTarget | null = null;

  try {
    pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    renderTarget = pmremGenerator.fromScene(envScene, 0.035);
  } catch {
    renderTarget?.dispose();
    renderTarget = null;
  } finally {
    pmremGenerator?.dispose();
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
  }

  if (!renderTarget) {
    return { texture: null, dispose: () => {} };
  }

  const targetRef = renderTarget;
  return {
    texture: targetRef.texture,
    dispose: () => {
      targetRef.dispose();
    },
  };
}
