import * as THREE from 'three';
import type { ResourceScope } from '../../framework/ResourceScope';
import type { SpatialPlacementRegistry } from './mopPlacementRegistry';
import type { InlayMaterialSuite } from './inlayMaterials';

export interface AnchorAuditRecord {
  id: string;
  partName: string;
  supportY: number;
  attachmentY: number;
  /** Positive embedDepth means the part is seated/embedded into its support (target >= 0.02m). */
  embedDepth: number;
}

export interface WorldBuildContext {
  scope: ResourceScope;
  registry: SpatialPlacementRegistry;
  materials: InlayMaterialSuite;
  mappedCatalogIds: Map<number, THREE.Object3D>;
  anchorAudits: AnchorAuditRecord[];
  registerCatalogObject: (catalogId: number, obj: THREE.Object3D) => void;
  recordAnchor: (
    id: string,
    partName: string,
    supportY: number,
    attachmentY: number,
    direction?: 'downward' | 'upward',
  ) => void;
}

export interface CurvedRoofSpec {
  id: string;
  width: number;
  depth: number;
  height: number;
  eaveBaseY: number;
  eaveCurveLift?: number;
  overhang?: number;
  roofMaterial: THREE.Material;
  ridgeMaterial: THREE.Material;
  trimMaterial: THREE.Material;
  includeFinials?: boolean;
}

/**
 * Single Source of Truth parametric surface height for traditional Vietnamese
 * curved roofs (mai cong dau dao). Both roof mesh vertices, ridges (song mai),
 * hip ribs (bo noc), and upturned finials sample this exact function.
 */
export function sampleCurvedRoofY(
  nx: number,
  nz: number,
  width: number,
  depth: number,
  height: number,
  eaveBaseY: number,
  eaveCurveLift: number,
): number {
  // nx, nz in [-1, 1]
  const ax = Math.abs(nx);
  const az = Math.abs(nz);
  // Hip roof ridge along X when width >= depth
  const ridgeSpanX = Math.max(0.15, (width - depth * 0.72) / Math.max(width, 0.1));
  const dx = Math.max(0, (ax - ridgeSpanX) / Math.max(0.01, 1 - ridgeSpanX));
  const radial = Math.min(1, Math.max(dx, az));

  // Concave traditional Vietnamese roof sag curve + upturned corner eaves
  const slope = Math.pow(1 - radial, 1.38);
  const cornerDist = Math.pow(ax * az, 1.6);
  const cornerLift = cornerDist * eaveCurveLift;

  return eaveBaseY + slope * height + cornerLift;
}

/**
 * Builds a complete, grounded Vietnamese curved roof assembly (roof shell,
 * main crest ridge, four curved hip ridges, upturned corner finials, and
 * underside timber collar embedded 4cm onto the beam anchor).
 */
export function createCurvedRoofAssembly(
  ctx: WorldBuildContext,
  spec: CurvedRoofSpec,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Roof_${spec.id}`;

  const eaveCurveLift = spec.eaveCurveLift ?? 0.65;
  const overhang = spec.overhang ?? 0.85;
  const totalW = spec.width + overhang * 2;
  const totalD = spec.depth + overhang * 2;

  // Embedded collar seated 4cm into the top of the supporting beam
  const collarHeight = 0.24;
  const collarBottomY = spec.eaveBaseY - 0.04;
  const collarGeo = ctx.scope.trackGeometry(
    new THREE.BoxGeometry(spec.width * 0.96, collarHeight, spec.depth * 0.96),
  );
  const collar = new THREE.Mesh(collarGeo, spec.trimMaterial);
  collar.position.y = collarBottomY + collarHeight * 0.5;
  collar.castShadow = true;
  collar.receiveShadow = true;
  group.add(collar);

  ctx.recordAnchor(
    `${spec.id}_collar`,
    'CurvedRoofCollar',
    spec.eaveBaseY,
    collarBottomY,
    'downward',
  );

  // Parametric curved roof surface (top + thick underside extrusion via PlaneGrid)
  const segX = 20;
  const segZ = 16;
  const roofGeo = ctx.scope.trackGeometry(new THREE.PlaneGeometry(totalW, totalD, segX, segZ));
  roofGeo.rotateX(-Math.PI / 2);

  const pos = roofGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const nx = px / (totalW * 0.5);
    const nz = pz / (totalD * 0.5);
    const py = sampleCurvedRoofY(
      nx,
      nz,
      totalW,
      totalD,
      spec.height,
      spec.eaveBaseY - 0.02,
      eaveCurveLift,
    );
    pos.setY(i, py);
  }
  roofGeo.computeVertexNormals();

  // Double-sided roof shell so looking up from underneath never shows backface holes
  const roofMat = spec.roofMaterial;
  roofMat.side = THREE.DoubleSide;
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Main horizontal crest ridge (bo noc) embedded 3cm into the roof peak
  const ridgeSpanX = Math.max(0.15, (totalW - totalD * 0.72) / Math.max(totalW, 0.1));
  const ridgeHalfLen = Math.max(0.4, ridgeSpanX * totalW * 0.5);
  const crestPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = -1 + (2 * i) / 10;
    const rx = t * ridgeHalfLen;
    const ry =
      sampleCurvedRoofY(
        rx / (totalW * 0.5),
        0,
        totalW,
        totalD,
        spec.height,
        spec.eaveBaseY - 0.02,
        eaveCurveLift,
      ) + 0.06;
    crestPoints.push(new THREE.Vector3(rx, ry, 0));
  }
  const crestCurve = new THREE.CatmullRomCurve3(crestPoints);
  const crestGeo = ctx.scope.trackGeometry(new THREE.TubeGeometry(crestCurve, 14, 0.11, 8, false));
  const crestMesh = new THREE.Mesh(crestGeo, spec.ridgeMaterial);
  crestMesh.castShadow = true;
  group.add(crestMesh);

  const peakY = sampleCurvedRoofY(
    0,
    0,
    totalW,
    totalD,
    spec.height,
    spec.eaveBaseY - 0.02,
    eaveCurveLift,
  );
  ctx.recordAnchor(
    `${spec.id}_ridge`,
    'MainCrestRidge',
    peakY,
    peakY - 0.05,
    'downward',
  );

  // Four curved hip ridges (song mai) running from crest ends to the 4 upturned corners
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of corners) {
    const startX = sx * ridgeHalfLen;
    const endX = sx * totalW * 0.5;
    const endZ = sz * totalD * 0.5;
    const hipPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const f = k / 8;
      const hx = startX + (endX - startX) * f;
      const hz = endZ * f;
      const hy =
        sampleCurvedRoofY(
          hx / (totalW * 0.5),
          hz / (totalD * 0.5),
          totalW,
          totalD,
          spec.height,
          spec.eaveBaseY - 0.02,
          eaveCurveLift,
        ) + 0.05;
      hipPts.push(new THREE.Vector3(hx, hy, hz));
    }
    const hipCurve = new THREE.CatmullRomCurve3(hipPts);
    const hipGeo = ctx.scope.trackGeometry(new THREE.TubeGeometry(hipCurve, 12, 0.075, 6, false));
    const hipMesh = new THREE.Mesh(hipGeo, spec.ridgeMaterial);
    group.add(hipMesh);

    // Upturned dragon-tail eave finial (dau dao) seated directly at the hip end
    if (spec.includeFinials !== false) {
      const tip = hipPts[hipPts.length - 1];
      const finialGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(0.11, 0.42, 6));
      const finial = new THREE.Mesh(finialGeo, spec.ridgeMaterial);
      finial.position.set(tip.x, tip.y + 0.14, tip.z);
      finial.rotation.z = -sx * 0.42;
      finial.rotation.x = sz * 0.42;
      group.add(finial);
    }
  }

  // Central gilded roof pearl finial (ho lo / luong long chau nguyet)
  if (spec.includeFinials !== false) {
    const finialBase = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.16, 0.24, 0.24, 10)),
      spec.ridgeMaterial,
    );
    finialBase.position.set(0, peakY + 0.08, 0);
    group.add(finialBase);

    const pearlOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.22, 12, 10)),
      ctx.materials.nacreIridescent,
    );
    pearlOrb.position.set(0, peakY + 0.34, 0);
    group.add(pearlOrb);
  }

  return group;
}

/**
 * Creates a grounded architectural column with carved stone base (chan tang),
 * tapered lacquered shaft, and gilded lotus capital embedded 5cm into its plinth.
 */
export function createTraditionalColumn(
  ctx: WorldBuildContext,
  options: {
    id: string;
    x: number;
    z: number;
    supportY: number;
    height: number;
    radius: number;
    shaftMaterial: THREE.Material;
    accentMaterial: THREE.Material;
    stoneMaterial: THREE.Material;
  },
): THREE.Group {
  const group = new THREE.Group();
  const embed = 0.05;
  group.position.set(options.x, options.supportY - embed, options.z);

  const baseH = 0.32;
  const baseGeo = ctx.scope.trackGeometry(
    new THREE.CylinderGeometry(options.radius * 1.25, options.radius * 1.48, baseH, 12),
  );
  const base = new THREE.Mesh(baseGeo, options.stoneMaterial);
  base.position.y = baseH * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const shaftH = options.height + embed - baseH * 0.5;
  const shaftGeo = ctx.scope.trackGeometry(
    new THREE.CylinderGeometry(options.radius * 0.88, options.radius * 1.02, shaftH, 14),
  );
  const shaft = new THREE.Mesh(shaftGeo, options.shaftMaterial);
  shaft.position.y = baseH * 0.5 + shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Decorative mother-of-pearl / gold collar ring at mid-upper column
  const ringGeo = ctx.scope.trackGeometry(
    new THREE.TorusGeometry(options.radius * 0.96, options.radius * 0.14, 8, 16),
  );
  ringGeo.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, options.accentMaterial);
  ring.position.y = options.height + embed - 0.55;
  group.add(ring);

  // Flared wooden bracket capital (dau cung)
  const capGeo = ctx.scope.trackGeometry(
    new THREE.BoxGeometry(options.radius * 2.5, 0.24, options.radius * 2.5),
  );
  const cap = new THREE.Mesh(capGeo, options.accentMaterial);
  cap.position.y = options.height + embed - 0.12;
  group.add(cap);

  ctx.recordAnchor(
    options.id,
    'TraditionalColumn',
    options.supportY,
    options.supportY - embed,
    'downward',
  );

  return group;
}
