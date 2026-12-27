import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { batchStaticMeshesByMaterial } from '../../src/client/scene/framework/BatchedStaticMeshBuilder';
import { applyBakedGroundAndCavityAO } from '../../src/client/scene/framework/BakedVertexAO';

describe('BatchedStaticMeshBuilder', () => {
  it('batches static opaque leaf meshes sharing material into a single BatchedMesh', () => {
    const root = new THREE.Group();
    const sharedMat = new THREE.MeshStandardMaterial({ color: 0xccaa88 });

    for (let i = 0; i < 6; i++) {
      const geo = i % 2 === 0 ? new THREE.BoxGeometry(1, 1, 1) : new THREE.ConeGeometry(0.6, 1.4, 6);
      const mesh = new THREE.Mesh(geo, sharedMat);
      mesh.position.set(i * 3, 0, 0);
      root.add(mesh);
    }

    // Interactive and transparent meshes must remain untouched
    const interactive = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
    interactive.userData.artworkId = 'art_1';
    root.add(interactive);

    const transMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    for (let i = 0; i < 4; i++) {
      root.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), transMat));
    }

    const res = batchStaticMeshesByMaterial(root, { minGroupSize: 3 });
    expect(res.batchedGroups).toBe(1);
    expect(res.batchedMeshes).toBe(6);
    expect(res.savedDrawCalls).toBe(5);
    expect(res.disposedSourceGeometries).toBe(6);

    const batched = root.children.find((c) => c instanceof THREE.BatchedMesh) as THREE.BatchedMesh;
    expect(batched).toBeDefined();
    expect(batched.perObjectFrustumCulled).toBe(true);
    expect(root.children.includes(interactive)).toBe(true);
  });

  it('does not dispose a source geometry shared with an excluded mesh', () => {
    const root = new THREE.Group();
    const sharedMat = new THREE.MeshStandardMaterial({ color: 0x998877 });
    const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
    let disposedCount = 0;
    const origDispose = sharedGeo.dispose.bind(sharedGeo);
    sharedGeo.dispose = () => {
      disposedCount += 1;
      origDispose();
    };

    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(sharedGeo, sharedMat);
      m.position.x = i * 2;
      root.add(m);
    }
    const excluded = new THREE.Mesh(sharedGeo, sharedMat);
    excluded.userData.interactive = true;
    root.add(excluded);

    const res = batchStaticMeshesByMaterial(root, { minGroupSize: 3 });
    expect(res.batchedMeshes).toBe(4);
    expect(res.disposedSourceGeometries).toBe(0);
    expect(disposedCount).toBe(0);
  });
});

describe('applyBakedGroundAndCavityAO', () => {
  it('darkens bottom and downward-facing vertices on vertexColors meshes without re-baking', () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 2, 1);
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3).fill(1.0);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);

    const first = applyBakedGroundAndCavityAO(root);
    expect(first.processedGeometries).toBe(1);
    expect(first.darkenedVertices).toBeGreaterThan(0);

    const colAttr = geo.attributes.color as THREE.BufferAttribute;
    let bottomAvg = 0;
    let bottomCount = 0;
    let topAvg = 0;
    let topCount = 0;
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      if (norm.getY(i) < -0.5) {
        bottomAvg += colAttr.getX(i);
        bottomCount++;
      } else if (norm.getY(i) > 0.5) {
        topAvg += colAttr.getX(i);
        topCount++;
      }
    }
    expect(bottomAvg / bottomCount).toBeLessThan(topAvg / topCount);

    // Second invocation skips already-baked geometry
    const second = applyBakedGroundAndCavityAO(root);
    expect(second.processedGeometries).toBe(0);
  });
});
