import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { ThreeResourceDisposer } from '../../src/client/scene/ThreeResourceDisposer';

describe('ThreeResourceDisposer', () => {
  it('disposes customDepthMaterial, customDistanceMaterial, attached textures, and light shadow maps once', () => {
    const root = new THREE.Scene();

    const sharedTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const texSpy = vi.spyOn(sharedTex, 'dispose');

    const mainMat = new THREE.MeshStandardMaterial({ map: sharedTex });
    const depthMat = new THREE.MeshDepthMaterial({ alphaMap: sharedTex });
    const distMat = new THREE.MeshDistanceMaterial({ alphaMap: sharedTex });
    const mainMatSpy = vi.spyOn(mainMat, 'dispose');
    const depthMatSpy = vi.spyOn(depthMat, 'dispose');
    const distMatSpy = vi.spyOn(distMat, 'dispose');

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const geoSpy = vi.spyOn(geo, 'dispose');

    const mesh = new THREE.Mesh(geo, mainMat);
    mesh.customDepthMaterial = depthMat;
    mesh.customDistanceMaterial = distMat;
    root.add(mesh);

    const light = new THREE.DirectionalLight(0xffffff, 1);
    const shadowMapDispose = vi.fn();
    const shadowMapPassDispose = vi.fn();
    (light.shadow as any).map = { dispose: shadowMapDispose };
    (light.shadow as any).mapPass = { dispose: shadowMapPassDispose };
    root.add(light);

    ThreeResourceDisposer.disposeHierarchy(root);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(mainMatSpy).toHaveBeenCalledTimes(1);
    expect(depthMatSpy).toHaveBeenCalledTimes(1);
    expect(distMatSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(shadowMapDispose).toHaveBeenCalledTimes(1);
    expect(shadowMapPassDispose).toHaveBeenCalledTimes(1);
    expect((light.shadow as any).map).toBeNull();
    expect((light.shadow as any).mapPass).toBeNull();
    expect(root.children.length).toBe(0);
  });
});
