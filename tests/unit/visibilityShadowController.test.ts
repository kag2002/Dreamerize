import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { VisibilityAndShadowController } from '../../src/client/scene/framework/VisibilityAndShadowController';
import { QUALITY_PRESETS } from '../../src/client/scene/framework/QualityPreset';

describe('VisibilityAndShadowController idle shadow-map throttling', () => {
  it('skips redundant shadowMap.needsUpdate refreshes when camera and sun are stationary', () => {
    const scene = new THREE.Scene();
    const light = new THREE.DirectionalLight(0xffffff, 1);
    scene.add(light, light.target);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial());
    mesh.position.set(0, 1, 0);
    mesh.castShadow = true;
    scene.add(mesh);

    const mockRenderer = {
      shadowMap: { enabled: true, autoUpdate: false, needsUpdate: false },
    } as unknown as THREE.WebGLRenderer;

    const controller = new VisibilityAndShadowController({ enableShadowTracking: true });
    controller.initialize(scene, light, mockRenderer, QUALITY_PRESETS.high, new THREE.Vector3(1, 1, 1));

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
    camera.position.set(0, 5, 15);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    // First forced update refreshes shadows
    controller.update(camera, 0, true);
    expect(mockRenderer.shadowMap.needsUpdate).toBe(true);

    // Subsequent stationary frames must NOT force GPU shadow map re-renders
    mockRenderer.shadowMap.needsUpdate = false;
    for (let i = 1; i <= 10; i++) {
      controller.update(camera, i * 0.016, false);
      expect(mockRenderer.shadowMap.needsUpdate).toBe(false);
    }

    // Moving camera significantly triggers a shadow map refresh
    camera.position.set(12, 5, 15);
    camera.updateMatrixWorld();
    controller.update(camera, 0.5, false);
    expect(mockRenderer.shadowMap.needsUpdate).toBe(true);
  });
});
