import * as THREE from 'three';

/**
 * Universal Multi-Angle & Micro-Motif 3D Landmark QC Inspector (`MultiAngleQcAgent`).
 *
 * Programmatically audits 3D landmark groups across any Dreamerize map from 10 distinct viewpoints:
 * - 8 Compass Azimuth Angles: 0° (+Z Front), 45° (NE Oblique), 90° (+X Right), 135° (SE),
 *   180° (-Z Rear), 225° (SW), 270° (-X Left), 315° (NW Oblique)
 * - Bird's-Eye Top-Down (+Y) & Low-Angle Hero Soffit/Undercut (-Y)
 * - Macro Close-Up (< 0.58m fine edge & < 0.26m ultra-fine edge) Filigree & Ornament Density Scan
 * - 3-Tier Vertical Stratification (Base 0..25%, Body 25..75%, Crown/Finial 75..100%)
 * - 4-Quadrant Horizontal Spatial Balance (NE, NW, SE, SW)
 * - Polychrome Material & Vertex-Color Swatch Diversity
 */

export interface LandmarkMultiAngleQcMetrics {
  groupName: string;
  boundingBoxSize: THREE.Vector3;
  totalVertices: number;
  totalTriangles: number;
  microMotifTriangles: number;
  ultraFineMotifTriangles: number;
  interiorCoreTriangles: number;
  fineInteriorMotifTriangles: number;
  detectedMotifIds: string[];
  motifCoverageCount: number;
  missingRequiredMotifs: string[];
  azimuthNormalCounts: number[]; // 8 compass octants (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°)
  topDownNormalCount: number;
  lowHeroSoffitNormalCount: number;
  verticalTierVertexCounts: [number, number, number]; // [base 0..25%, mid 25..75%, crown 75..100%]
  quadrantVertexCounts: [number, number, number, number]; // [NE (+X,+Z), NW (-X,+Z), SE (+X,-Z), SW (-X,-Z)]
  distinctColorSwatches: number;
  passed: boolean;
  failures: string[];
}

export interface MultiAngleQcRequirements {
  minSpanXZ?: number;
  minSpanY?: number;
  minNormalsPerAzimuth?: number;
  minTopNormals?: number;
  minLowHeroNormals?: number;
  minMicroMotifTriangles?: number;
  minUltraFineTriangles?: number;
  minInteriorCoreTriangles?: number;
  minFineInteriorMotifTriangles?: number;
  minMotifCoverage?: number;
  requiredMotifs?: string[];
  minColorSwatches?: number;
  minVerticesPerQuadrant?: number;
}

const DEFAULT_QC_REQUIREMENTS: Required<MultiAngleQcRequirements> = {
  minSpanXZ: 8.0,
  minSpanY: 6.5,
  minNormalsPerAzimuth: 28,
  minTopNormals: 45,
  minLowHeroNormals: 18,
  minMicroMotifTriangles: 220,
  minUltraFineTriangles: 75,
  minInteriorCoreTriangles: 0,
  minFineInteriorMotifTriangles: 0,
  minMotifCoverage: 0,
  requiredMotifs: [],
  minColorSwatches: 5,
  minVerticesPerQuadrant: 15
};

/**
 * High-detail architectural & walkable interior QC preset for citadels, palaces,
 * cathedrals, temples, and heritage building complexes.
 */
export const CITADEL_INTERIOR_QC_REQUIREMENTS: MultiAngleQcRequirements = {
  minSpanXZ: 18.0,
  minSpanY: 8.0,
  minNormalsPerAzimuth: 36,
  minTopNormals: 60,
  minLowHeroNormals: 24,
  minMicroMotifTriangles: 320,
  minUltraFineTriangles: 110,
  minInteriorCoreTriangles: 260,
  minFineInteriorMotifTriangles: 90,
  minColorSwatches: 6,
  minVerticesPerQuadrant: 20
};

/**
 * Cosmic sci-fi & deep-space landmark QC preset (Portals, Outposts, Observatories).
 */
export const COSMIC_LANDMARK_QC_REQUIREMENTS: MultiAngleQcRequirements = {
  minSpanXZ: 10.0,
  minSpanY: 7.0,
  minNormalsPerAzimuth: 32,
  minTopNormals: 50,
  minLowHeroNormals: 20,
  minMicroMotifTriangles: 260,
  minUltraFineTriangles: 90,
  minColorSwatches: 4,
  minVerticesPerQuadrant: 20
};

export interface InstancedDiversityMetrics {
  geometryVariants: number;
  totalInstances: number;
  duplicateTransforms: number;
  nearestNeighborIndex: number;
  positionsXZ: Array<[number, number]>;
}

const AZIMUTH_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], // 0° Front (+Z)
  [Math.SQRT1_2, Math.SQRT1_2], // 45° NE
  [1, 0], // 90° East (+X)
  [Math.SQRT1_2, -Math.SQRT1_2], // 135° SE
  [0, -1], // 180° Rear (-Z)
  [-Math.SQRT1_2, -Math.SQRT1_2], // 225° SW
  [-1, 0], // 270° West (-X)
  [-Math.SQRT1_2, Math.SQRT1_2] // 315° NW
];

const AZIMUTH_LABELS = [
  '0°(+Z)',
  '45°(NE)',
  '90°(+X)',
  '135°(SE)',
  '180°(-Z)',
  '225°(SW)',
  '270°(-X)',
  '315°(NW)'
] as const;

const QUADRANT_LABELS = ['NE(+X,+Z)', 'NW(-X,+Z)', 'SE(+X,-Z)', 'SW(-X,-Z)'] as const;

export class MultiAngleQcAgent {
  /**
   * Audits a single 3D landmark group from all 8 compass azimuths, bird's-eye top-down,
   * low-angle hero, vertical stratification tiers, and macro close-up micro-motif thresholds.
   */
  public static inspectLandmarkGroup(
    root: THREE.Object3D,
    groupName: string,
    reqs?: MultiAngleQcRequirements
  ): LandmarkMultiAngleQcMetrics {
    const cfg = { ...DEFAULT_QC_REQUIREMENTS, ...(reqs ?? {}) };
    const failures: string[] = [];

    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      const inst = obj as THREE.InstancedMesh;
      if (inst.isInstancedMesh && inst.count > 0) {
        inst.computeBoundingBox();
      }
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);

    const azimuthNormalCounts = [0, 0, 0, 0, 0, 0, 0, 0];
    let topDownNormalCount = 0;
    let lowHeroSoffitNormalCount = 0;
    let totalVertices = 0;
    let totalTriangles = 0;
    let microMotifTriangles = 0;
    let ultraFineMotifTriangles = 0;
    let interiorCoreTriangles = 0;
    let fineInteriorMotifTriangles = 0;
    const detectedMotifSet = new Set<string>();
    const verticalTierVertexCounts: [number, number, number] = [0, 0, 0];
    const quadrantVertexCounts: [number, number, number, number] = [0, 0, 0, 0];
    const sampledXZ: Array<[number, number]> = [];
    let sumX = 0;
    let sumZ = 0;
    const colorSwatchSet = new Set<string>();

    const boxCenter = new THREE.Vector3();
    box.getCenter(boxCenter);
    const coreHalfX = size.x * 0.36;
    const coreHalfZ = size.z * 0.36;
    const minY = box.min.y;
    const spanY = Math.max(0.001, size.y);

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const nWorld = new THREE.Vector3();
    const normalMatrix = new THREE.Matrix3();
    const instMat = new THREE.Matrix4();

    root.traverse((obj) => {
      const taggedMotifs = obj.userData?.motifIds as string[] | undefined;
      if (Array.isArray(taggedMotifs)) {
        for (const id of taggedMotifs) {
          if (typeof id === 'string' && id.length > 0) detectedMotifSet.add(id);
        }
      }
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;

      const geo = mesh.geometry;
      const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr || posAttr.count === 0) return;

      const normAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
      const colAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
      const isInstanced = (mesh as THREE.InstancedMesh).isInstancedMesh;
      const instanceCount = isInstanced ? Math.max(1, (mesh as THREE.InstancedMesh).count) : 1;

      totalVertices += posAttr.count * instanceCount;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial | undefined;
        if (std?.color) {
          const r = Math.round(std.color.r * 10);
          const g = Math.round(std.color.g * 10);
          const b = Math.round(std.color.b * 10);
          colorSwatchSet.add(`mat:${r},${g},${b}`);
        } else if (m) {
          colorSwatchSet.add(`shader:${m.type}`);
        }
      }

      if (colAttr) {
        const step = Math.max(1, Math.floor(colAttr.count / 48));
        for (let i = 0; i < colAttr.count; i += step) {
          const r = Math.round(colAttr.getX(i) * 8);
          const g = Math.round(colAttr.getY(i) * 8);
          const b = Math.round(colAttr.getZ(i) * 8);
          colorSwatchSet.add(`vc:${r},${g},${b}`);
        }
      }

      normalMatrix.getNormalMatrix(mesh.matrixWorld);

      if (isInstanced && instanceCount > 1 && posAttr.count <= 64) {
        const instStep = Math.max(1, Math.floor(instanceCount / 180));
        const instMesh = mesh as THREE.InstancedMesh;
        for (let idx = 0; idx < instanceCount; idx += instStep) {
          instMesh.getMatrixAt(idx, instMat);
          const vi = idx % posAttr.count;
          vA.fromBufferAttribute(posAttr, vi).applyMatrix4(instMat).applyMatrix4(mesh.matrixWorld);
          if (!Number.isFinite(vA.x) || !Number.isFinite(vA.y) || !Number.isFinite(vA.z)) {
            failures.push(`${groupName}: non-finite instanced vertex position in ${mesh.name || 'mesh'}`);
            break;
          }
          const relY = (vA.y - minY) / spanY;
          if (relY < 0.25) verticalTierVertexCounts[0]++;
          else if (relY < 0.75) verticalTierVertexCounts[1]++;
          else verticalTierVertexCounts[2]++;
          sampledXZ.push([vA.x, vA.z]);
          sumX += vA.x;
          sumZ += vA.z;
          if (normAttr) {
            nWorld.fromBufferAttribute(normAttr, vi).applyMatrix3(normalMatrix).normalize();
            if (nWorld.y > 0.42) topDownNormalCount++;
            if (nWorld.y < -0.32) lowHeroSoffitNormalCount++;
            for (let a = 0; a < 8; a++) {
              const dot = nWorld.x * AZIMUTH_DIRS[a][0] + nWorld.z * AZIMUTH_DIRS[a][1];
              if (dot > 0.48) azimuthNormalCounts[a]++;
            }
          }
        }
      } else {
        const vStep = Math.max(1, Math.floor(posAttr.count / 600));
        for (let i = 0; i < posAttr.count; i += vStep) {
          vA.fromBufferAttribute(posAttr, i);
          if (isInstanced && (mesh as THREE.InstancedMesh).count > 0) {
            (mesh as THREE.InstancedMesh).getMatrixAt(
              i % (mesh as THREE.InstancedMesh).count,
              instMat
            );
            vA.applyMatrix4(instMat);
          }
          vA.applyMatrix4(mesh.matrixWorld);
          if (!Number.isFinite(vA.x) || !Number.isFinite(vA.y) || !Number.isFinite(vA.z)) {
            failures.push(`${groupName}: non-finite vertex position in ${mesh.name || 'mesh'}`);
            break;
          }
          const relY = (vA.y - minY) / spanY;
          if (relY < 0.25) verticalTierVertexCounts[0]++;
          else if (relY < 0.75) verticalTierVertexCounts[1]++;
          else verticalTierVertexCounts[2]++;

          sampledXZ.push([vA.x, vA.z]);
          sumX += vA.x;
          sumZ += vA.z;

          if (normAttr) {
            nWorld.fromBufferAttribute(normAttr, i).applyMatrix3(normalMatrix).normalize();
            if (nWorld.y > 0.42) topDownNormalCount++;
            if (nWorld.y < -0.32) lowHeroSoffitNormalCount++;
            for (let a = 0; a < 8; a++) {
              const dot = nWorld.x * AZIMUTH_DIRS[a][0] + nWorld.z * AZIMUTH_DIRS[a][1];
              if (dot > 0.48) azimuthNormalCounts[a]++;
            }
          }
        }
      }

      const indexAttr = geo.index;
      const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
      totalTriangles += triCount * instanceCount;

      const triStep = Math.max(1, Math.floor(triCount / 800));
      for (let t = 0; t < triCount; t += triStep) {
        const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
        const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
        vA.fromBufferAttribute(posAttr, i0);
        vB.fromBufferAttribute(posAttr, i1);
        vC.fromBufferAttribute(posAttr, i2);
        const maxEdge = Math.max(vA.distanceTo(vB), vB.distanceTo(vC), vC.distanceTo(vA));
        if (maxEdge > 0.001 && maxEdge < 0.58) {
          microMotifTriangles += triStep;
          if (maxEdge < 0.26) {
            ultraFineMotifTriangles += triStep;
          }
        }
        // World-space interior walkable core check (inner 72% footprint & human-scale interior height band)
        vA.applyMatrix4(mesh.matrixWorld);
        vB.applyMatrix4(mesh.matrixWorld);
        vC.applyMatrix4(mesh.matrixWorld);
        const cxTri = (vA.x + vB.x + vC.x) / 3;
        const cyTri = (vA.y + vB.y + vC.y) / 3;
        const czTri = (vA.z + vB.z + vC.z) / 3;
        const triRelY = (cyTri - minY) / spanY;
        if (
          Math.abs(cxTri - boxCenter.x) <= coreHalfX &&
          Math.abs(czTri - boxCenter.z) <= coreHalfZ &&
          triRelY >= 0.02 &&
          triRelY <= 0.72
        ) {
          interiorCoreTriangles += triStep;
          if (maxEdge > 0.001 && maxEdge < 0.55) {
            fineInteriorMotifTriangles += triStep;
          }
        }
      }
    });

    if (sampledXZ.length > 0) {
      const centroidX = sumX / sampledXZ.length;
      const centroidZ = sumZ / sampledXZ.length;
      for (const [sx, sz] of sampledXZ) {
        const qIdx = (sx >= centroidX ? 0 : 1) + (sz >= centroidZ ? 0 : 2);
        quadrantVertexCounts[qIdx]++;
      }
    }

    if (size.x < cfg.minSpanXZ) {
      failures.push(`${groupName}: X span ${size.x.toFixed(2)}m < ${cfg.minSpanXZ}m`);
    }
    if (size.y < cfg.minSpanY) {
      failures.push(`${groupName}: Y span ${size.y.toFixed(2)}m < ${cfg.minSpanY}m`);
    }
    if (size.z < cfg.minSpanXZ) {
      failures.push(`${groupName}: Z span ${size.z.toFixed(2)}m < ${cfg.minSpanXZ}m`);
    }

    for (let a = 0; a < 8; a++) {
      if (azimuthNormalCounts[a] < cfg.minNormalsPerAzimuth) {
        failures.push(
          `${groupName}: Azimuth ${AZIMUTH_LABELS[a]} normal density ${azimuthNormalCounts[a]} < ${cfg.minNormalsPerAzimuth}`
        );
      }
    }

    if (topDownNormalCount < cfg.minTopNormals) {
      failures.push(
        `${groupName}: Bird's-Eye (+Y) normal count ${topDownNormalCount} < ${cfg.minTopNormals}`
      );
    }
    if (lowHeroSoffitNormalCount < cfg.minLowHeroNormals) {
      failures.push(
        `${groupName}: Low-Hero (-Y soffit) normal count ${lowHeroSoffitNormalCount} < ${cfg.minLowHeroNormals}`
      );
    }
    if (microMotifTriangles < cfg.minMicroMotifTriangles) {
      failures.push(
        `${groupName}: Micro-motif triangles (<0.58m edge) ${microMotifTriangles} < ${cfg.minMicroMotifTriangles}`
      );
    }
    if (ultraFineMotifTriangles < cfg.minUltraFineTriangles) {
      failures.push(
        `${groupName}: Ultra-fine filigree triangles (<0.26m edge) ${ultraFineMotifTriangles} < ${cfg.minUltraFineTriangles}`
      );
    }
    if (interiorCoreTriangles < cfg.minInteriorCoreTriangles) {
      failures.push(
        `${groupName}: Interior core triangles ${interiorCoreTriangles} < ${cfg.minInteriorCoreTriangles}`
      );
    }
    if (fineInteriorMotifTriangles < cfg.minFineInteriorMotifTriangles) {
      failures.push(
        `${groupName}: Fine interior motif triangles (<0.55m edge) ${fineInteriorMotifTriangles} < ${cfg.minFineInteriorMotifTriangles}`
      );
    }
    const detectedMotifIds = Array.from(detectedMotifSet).sort();
    const missingRequiredMotifs = cfg.requiredMotifs.filter((id) => !detectedMotifSet.has(id));
    if (cfg.minMotifCoverage > 0 && detectedMotifIds.length < cfg.minMotifCoverage) {
      failures.push(
        `${groupName}: Motif coverage ${detectedMotifIds.length} < ${cfg.minMotifCoverage}`
      );
    }
    if (missingRequiredMotifs.length > 0) {
      failures.push(
        `${groupName}: Missing required motifs [${missingRequiredMotifs.join(', ')}]`
      );
    }
    if (
      verticalTierVertexCounts[0] < 10 ||
      verticalTierVertexCounts[1] < 10 ||
      verticalTierVertexCounts[2] < 5
    ) {
      failures.push(
        `${groupName}: Unbalanced vertical tiers [base=${verticalTierVertexCounts[0]}, mid=${verticalTierVertexCounts[1]}, crown=${verticalTierVertexCounts[2]}]`
      );
    }
    if (colorSwatchSet.size < cfg.minColorSwatches) {
      failures.push(
        `${groupName}: Polychrome color/material swatches ${colorSwatchSet.size} < ${cfg.minColorSwatches}`
      );
    }
    for (let q = 0; q < 4; q++) {
      if (quadrantVertexCounts[q] < cfg.minVerticesPerQuadrant) {
        failures.push(
          `${groupName}: Spatial quadrant ${QUADRANT_LABELS[q]} sparse (${quadrantVertexCounts[q]} < ${cfg.minVerticesPerQuadrant})`
        );
      }
    }

    return {
      groupName,
      boundingBoxSize: size,
      totalVertices,
      totalTriangles,
      microMotifTriangles,
      ultraFineMotifTriangles,
      interiorCoreTriangles,
      fineInteriorMotifTriangles,
      detectedMotifIds,
      motifCoverageCount: detectedMotifIds.length,
      missingRequiredMotifs,
      azimuthNormalCounts,
      topDownNormalCount,
      lowHeroSoffitNormalCount,
      verticalTierVertexCounts,
      quadrantVertexCounts,
      distinctColorSwatches: colorSwatchSet.size,
      passed: failures.length === 0,
      failures
    };
  }

  /**
   * Batch-audits an array of landmark group names in the given scene.
   */
  public static auditSceneLandmarks(
    scene: THREE.Scene,
    groupNames: string[],
    reqs?: MultiAngleQcRequirements
  ): LandmarkMultiAngleQcMetrics[] {
    return groupNames.map((name) => {
      const obj = scene.getObjectByName(name);
      if (!obj) {
        return {
          groupName: name,
          boundingBoxSize: new THREE.Vector3(),
          totalVertices: 0,
          totalTriangles: 0,
          microMotifTriangles: 0,
          ultraFineMotifTriangles: 0,
          interiorCoreTriangles: 0,
          fineInteriorMotifTriangles: 0,
          detectedMotifIds: [],
          motifCoverageCount: 0,
          missingRequiredMotifs: [],
          azimuthNormalCounts: [0, 0, 0, 0, 0, 0, 0, 0],
          topDownNormalCount: 0,
          lowHeroSoffitNormalCount: 0,
          verticalTierVertexCounts: [0, 0, 0],
          quadrantVertexCounts: [0, 0, 0, 0],
          distinctColorSwatches: 0,
          passed: false,
          failures: [`Missing landmark group in scene: ${name}`]
        };
      }
      return MultiAngleQcAgent.inspectLandmarkGroup(obj, name, reqs);
    });
  }

  /**
   * Audits geometry diversity, duplicate-transform absence, and spatial clustering (Clark-Evans NNI)
   * across all InstancedMesh descendants of a scene node or group.
   */
  public static auditInstancedDiversity(root: THREE.Object3D): InstancedDiversityMetrics {
    root.updateMatrixWorld(true);
    const geoSet = new Set<THREE.BufferGeometry>();
    const samples: Array<{
      x: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      yaw: number;
    }> = [];

    const mat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const euler = new THREE.Euler();

    root.traverse((obj) => {
      const inst = obj as THREE.InstancedMesh;
      if (!inst.isInstancedMesh || inst.count <= 0) return;
      if (inst.geometry) geoSet.add(inst.geometry);
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, mat);
        mat.premultiply(inst.matrixWorld);
        mat.decompose(pos, quat, scale);
        euler.setFromQuaternion(quat, 'YXZ');
        samples.push({
          x: pos.x,
          z: pos.z,
          sx: Math.abs(scale.x),
          sy: Math.abs(scale.y),
          sz: Math.abs(scale.z),
          yaw: euler.y
        });
      }
    });

    let duplicateTransforms = 0;
    for (let i = 0; i < samples.length; i++) {
      const a = samples[i];
      for (let j = i + 1; j < samples.length; j++) {
        const b = samples[j];
        const ds =
          Math.abs(a.sx - b.sx) / Math.max(0.01, b.sx) < 0.05 &&
          Math.abs(a.sy - b.sy) / Math.max(0.01, b.sy) < 0.05 &&
          Math.abs(a.sz - b.sz) / Math.max(0.01, b.sz) < 0.05;
        const dyaw = Math.abs(((a.yaw - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (ds && dyaw < 0.05 * Math.PI * 2) {
          duplicateTransforms++;
        }
      }
    }

    let nni = 1.0;
    if (samples.length >= 4) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let nnSum = 0;
      for (let i = 0; i < samples.length; i++) {
        const a = samples[i];
        if (a.x < minX) minX = a.x;
        if (a.x > maxX) maxX = a.x;
        if (a.z < minZ) minZ = a.z;
        if (a.z > maxZ) maxZ = a.z;
        let minD2 = Infinity;
        for (let j = 0; j < samples.length; j++) {
          if (i === j) continue;
          const dx = a.x - samples[j].x;
          const dz = a.z - samples[j].z;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD2) minD2 = d2;
        }
        nnSum += Math.sqrt(minD2);
      }
      const area = Math.max(1, (maxX - minX) * (maxZ - minZ));
      const rObs = nnSum / samples.length;
      const rExp = 0.5 / Math.sqrt(samples.length / area);
      nni = rExp > 1e-6 ? rObs / rExp : 1.0;
    }

    return {
      geometryVariants: geoSet.size,
      totalInstances: samples.length,
      duplicateTransforms,
      nearestNeighborIndex: nni,
      positionsXZ: samples.map((s) => [s.x, s.z])
    };
  }
}

export { MultiAngleQcAgent as VietnamMultiAngleQcAgent };
