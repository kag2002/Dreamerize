import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  quantizeStaticAttributesToFloat16,
  releaseStaticCpuGeometryBuffers,
} from '../../src/client/scene/framework/GpuMemoryOptimizer';

describe('releaseStaticCpuGeometryBuffers', () => {
  it('frees static attribute and index buffers via onUpload while keeping bounds', () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(2, 3, 4);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    root.add(mesh);

    const result = releaseStaticCpuGeometryBuffers(root);
    expect(result.scheduledGeometries).toBe(1);
    expect(result.estimatedFreedBytes).toBeGreaterThan(0);
    expect(geo.boundingSphere).not.toBeNull();
    expect(geo.boundingBox).not.toBeNull();

    // Simulate Three.js WebGLBuffer upload callback execution
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    posAttr.onUploadCallback();
    expect(posAttr.array.length).toBe(0);

    if (geo.index) {
      geo.index.onUploadCallback();
      expect(geo.index.array.length).toBe(0);
    }
  });

  it('skips interactive, excluded, dynamic, and shared geometries', () => {
    const root = new THREE.Group();

    const sharedGeo = new THREE.SphereGeometry(1, 8, 8);
    const staticShare = new THREE.Mesh(sharedGeo, new THREE.MeshBasicMaterial());
    const clickableShare = new THREE.Mesh(sharedGeo, new THREE.MeshBasicMaterial());
    clickableShare.userData.ceramicArtifactId = 42;
    root.add(staticShare, clickableShare);

    const dynamicGeo = new THREE.PlaneGeometry(1, 1);
    (dynamicGeo.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const dynamicMesh = new THREE.Mesh(dynamicGeo, new THREE.MeshBasicMaterial());
    root.add(dynamicMesh);

    const excludedGeo = new THREE.BoxGeometry(1, 1, 1);
    const excludedMesh = new THREE.Mesh(excludedGeo, new THREE.MeshBasicMaterial());
    root.add(excludedMesh);

    const instGeo = new THREE.PlaneGeometry(1, 1);
    instGeo.setAttribute('aRippleAge', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1));
    const instMesh = new THREE.InstancedMesh(instGeo, new THREE.MeshBasicMaterial(), 3);
    root.add(instMesh);

    const result = releaseStaticCpuGeometryBuffers(root, {
      excludeMeshes: new Set([excludedMesh]),
    });
    expect(result.scheduledGeometries).toBe(1);

    const rippleAttr = instGeo.attributes.aRippleAge as THREE.InstancedBufferAttribute;
    rippleAttr.onUploadCallback();
    expect(rippleAttr.array.length).toBe(3);

    (sharedGeo.attributes.position as THREE.BufferAttribute).onUploadCallback();
    (excludedGeo.attributes.position as THREE.BufferAttribute).onUploadCallback();
    expect(sharedGeo.attributes.position.array.length).toBeGreaterThan(0);
    expect(excludedGeo.attributes.position.array.length).toBeGreaterThan(0);
  });
});

describe('quantizeStaticAttributesToFloat16', () => {
  it('converts static normal and in-range uv attributes to Float16BufferAttribute accurately', () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(2, 2, 2);
    const origNormals = Float32Array.from(geo.attributes.normal.array as Float32Array);
    const origUvs = Float32Array.from(geo.attributes.uv.array as Float32Array);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    root.add(mesh);

    const res = quantizeStaticAttributesToFloat16(root);
    expect(res.quantizedGeometries).toBe(1);
    expect(res.quantizedAttributes).toBe(2);
    expect(res.savedGpuBytes).toBeGreaterThan(0);
    expect(geo.attributes.normal).toBeInstanceOf(THREE.Float16BufferAttribute);
    expect(geo.attributes.uv).toBeInstanceOf(THREE.Float16BufferAttribute);

    const normArr = geo.attributes.normal.array as Uint16Array;
    for (let i = 0; i < origNormals.length; i++) {
      expect(THREE.DataUtils.fromHalfFloat(normArr[i])).toBeCloseTo(origNormals[i], 2);
    }
    const uvArr = geo.attributes.uv.array as Uint16Array;
    for (let i = 0; i < origUvs.length; i++) {
      expect(THREE.DataUtils.fromHalfFloat(uvArr[i])).toBeCloseTo(origUvs[i], 2);
    }
  });

  it('skips tiled uv > 32, instanced buffers, skinned meshes, and interactive meshes', () => {
    const root = new THREE.Group();

    const tiledGeo = new THREE.PlaneGeometry(1, 1);
    const tiledUv = tiledGeo.attributes.uv as THREE.BufferAttribute;
    tiledUv.setXY(0, 0, 64);
    root.add(new THREE.Mesh(tiledGeo, new THREE.MeshBasicMaterial()));

    const skinnedGeo = new THREE.BoxGeometry(1, 1, 1);
    root.add(new THREE.SkinnedMesh(skinnedGeo, new THREE.MeshBasicMaterial()));

    const interactiveGeo = new THREE.BoxGeometry(1, 1, 1);
    const interactiveMesh = new THREE.Mesh(interactiveGeo, new THREE.MeshBasicMaterial());
    interactiveMesh.userData.artworkId = 'dh_001';
    root.add(interactiveMesh);

    const instGeo = new THREE.PlaneGeometry(1, 1);
    instGeo.setAttribute('aInstNormal', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 0]), 3));
    root.add(new THREE.InstancedMesh(instGeo, new THREE.MeshBasicMaterial(), 1));

    const res = quantizeStaticAttributesToFloat16(root);
    // tiledGeo (normal only), instGeo (normal + uv) = 2 geometries, 3 attributes
    expect(res.quantizedGeometries).toBe(2);
    expect(tiledGeo.attributes.normal).toBeInstanceOf(THREE.Float16BufferAttribute);
    expect(tiledGeo.attributes.uv).not.toBeInstanceOf(THREE.Float16BufferAttribute);
    expect(skinnedGeo.attributes.normal).not.toBeInstanceOf(THREE.Float16BufferAttribute);
    expect(interactiveGeo.attributes.normal).not.toBeInstanceOf(THREE.Float16BufferAttribute);
    expect(instGeo.attributes.aInstNormal).toBeInstanceOf(THREE.InstancedBufferAttribute);
  });
});
