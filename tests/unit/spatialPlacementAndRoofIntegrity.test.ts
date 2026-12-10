import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createVietnameseCurvedRoofGeometry,
  createCoupledVietnameseRoofParts,
  createAnchoredLanternString,
} from '../../src/client/scene/environments/vietnam/vietnamGeometryHelpers';
import { SpatialPlacementRegistry } from '../../src/client/scene/framework/SpatialPlacementRegistry';

describe('Vietnamese Roof & Anchor Structural Integrity', () => {
  it('createVietnameseCurvedRoofGeometry reaches exact apex height with no truncated peak', () => {
    const height = 1.65;
    const geo = createVietnameseCurvedRoofGeometry(6.0, 5.0, 2.0, 0.4, height, 0.28);
    geo.computeBoundingBox();
    expect(geo.boundingBox).not.toBeNull();
    // Exact apex vertex at (0, 0) must reach `height`
    expect(geo.boundingBox!.max.y).toBeCloseTo(height, 4);
  });

  it('createCoupledVietnameseRoofParts seats hip ridges and main ridge flush with zero floating gap', () => {
    const res = createCoupledVietnameseRoofParts({
      baseWidth: 6.4,
      baseDepth: 5.2,
      topWidth: 2.2,
      topDepth: 0.4,
      height: 1.5,
      eaveFlare: 0.28,
      baseY: 4.0,
      seatOverlap: 0.03,
    });

    res.roofGeo.computeBoundingBox();
    const roofBox = res.roofGeo.boundingBox!;

    // Roof must seat 3cm below baseY to avoid daylight gap above walls
    expect(roofBox.min.y).toBeLessThan(4.0);
    // All 4 hip ridges must intersect the roof bounding box
    expect(res.hipRidgeGeos.length).toBe(4);
    for (const ridge of res.hipRidgeGeos) {
      ridge.computeBoundingBox();
      expect(ridge.boundingBox!.intersectsBox(roofBox)).toBe(true);
    }
    // Main ridge must seat into the apex (min.y <= roofBox.max.y)
    expect(res.mainRidgeGeo).not.toBeNull();
    res.mainRidgeGeo!.computeBoundingBox();
    expect(res.mainRidgeGeo!.boundingBox!.min.y).toBeLessThanOrEqual(roofBox.max.y);
    expect(res.cornerAnchors.length).toBe(4);
  });

  it('createAnchoredLanternString connects exact start and end pillar anchors', () => {
    const start = new THREE.Vector3(-4, 5.2, 10);
    const end = new THREE.Vector3(4, 5.2, 10);
    const { ropeGeo, lanternAnchors } = createAnchoredLanternString(start, end, {
      sag: 0.6,
      lanternCount: 5,
    });

    ropeGeo.computeBoundingBox();
    expect(ropeGeo.boundingBox!.min.x).toBeCloseTo(-4, 1);
    expect(ropeGeo.boundingBox!.max.x).toBeCloseTo(4, 1);
    expect(lanternAnchors.length).toBe(5);
    // Middle lantern should sag below endpoint height
    expect(lanternAnchors[2].y).toBeLessThan(5.2);
  });
});

describe('SpatialPlacementRegistry (Anti-Overlap)', () => {
  it('blocks trees from overlapping buildings, mountains, and other trees', () => {
    const reg = new SpatialPlacementRegistry(20);
    reg.registerBox(-5, 5, -5, 5, 'building', 1.0, 'Temple');
    reg.registerCircle(25, 0, 8, 'mountain', 'KarstPeak');

    // Tree inside building footprint + padding -> blocked
    expect(reg.tryReserveCircle(0, 0, 2.5, 'tree', ['building', 'mountain', 'tree'])).toBe(false);
    // Tree inside mountain footprint -> blocked
    expect(reg.tryReserveCircle(22, 0, 2.5, 'tree', ['building', 'mountain', 'tree'])).toBe(false);
    // Tree in clear space -> allowed & reserved
    expect(reg.tryReserveCircle(-15, 0, 3.0, 'tree', ['building', 'mountain', 'tree'])).toBe(true);
    // Second tree too close to first tree -> blocked
    expect(reg.tryReserveCircle(-13, 0, 3.0, 'tree', ['building', 'mountain', 'tree'])).toBe(false);
  });

  it('registers real Three.js Object3D footprints and finds nearest clear spot', () => {
    const reg = new SpatialPlacementRegistry(16);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6));
    mesh.position.set(10, 2, 10);
    reg.registerObject3D(mesh, 'building', 1.0);

    expect(reg.hasOverlap(10, 10, 2.0, ['building'])).toBe(true);
    const clear = reg.findNearestClearSpot(10, 10, 2.0, ['building'], 20);
    expect(clear).not.toBeNull();
    expect(reg.hasOverlap(clear!.x, clear!.z, 2.0, ['building'])).toBe(false);
  });
});
