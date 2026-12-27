import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FoliageImpostorLodController } from '../../src/client/scene/framework/FoliageImpostorLod';

describe('FoliageImpostorLodController', () => {
  it('splits near high-poly trees and far 4-triangle impostors and restores on dispose', () => {
    const scene = new THREE.Scene();
    // Sphere(10, 10) = 180 tris -> 1000 instances = 180k tris (eligible)
    const treeGeo = new THREE.SphereGeometry(2, 10, 10);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3e });
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, 1000);
    trees.name = 'PineForestInstanced';

    const dummy = new THREE.Object3D();
    for (let i = 0; i < 1000; i++) {
      dummy.position.set(i < 200 ? i * 0.2 : 160 + (i - 200) * 0.2, 0, 0);
      dummy.updateMatrix();
      trees.setMatrixAt(i, dummy.matrix);
    }
    scene.add(trees);

    const lod = new FoliageImpostorLodController({ lodDistance: 80, maxDistance: 400 });
    expect(lod.registerFromRoot(scene)).toBe(1);

    lod.update(new THREE.Vector3(0, 0, 0), true);
    const stats = lod.getStats();
    expect(stats.nearInstances).toBe(200);
    expect(stats.farImpostors).toBe(800);
    expect(trees.count).toBe(200);

    // Move camera near the far cluster
    lod.update(new THREE.Vector3(240, 0, 0));
    expect(lod.getStats().nearInstances).toBe(800);
    expect(lod.getStats().farImpostors).toBe(200);

    lod.dispose();
    expect(trees.count).toBe(1000);
    expect(scene.children.length).toBe(1);
  });

  it('skips InstancedMesh with custom InstancedBufferAttributes', () => {
    const scene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(1, 10, 10);
    geo.setAttribute('aRippleAge', new THREE.InstancedBufferAttribute(new Float32Array(2000), 1));
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 2000);
    mesh.name = 'TreeLikeWithCustomAttr';
    scene.add(mesh);

    const lod = new FoliageImpostorLodController({ lodDistance: 80 });
    expect(lod.registerFromRoot(scene)).toBe(0);
    lod.dispose();
  });
});
