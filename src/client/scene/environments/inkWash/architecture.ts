import * as THREE from 'three';
import type { InkWashSharedUniforms } from './shaders';
import { attachInkBrushOutlines, createInkWashObjectMaterial } from './shaders';
import type { InkWashTextureBundle } from './textures';
import {
  BRIDGE_ARCH_HEIGHT,
  BRIDGE_HALF_WIDTH,
  BRIDGE_SPAN_HALF,
  BRIDGE_Z,
  WATER_LEVEL,
  getBaseTerrainHeight,
  getBridgeCenterX,
} from './terrain';

export interface InkWashArchitectureResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

function createCurvedHexRoofGeometry(
  innerRadius: number,
  outerRadius: number,
  height: number,
  upturnLift: number,
  radialSteps = 10,
): THREE.BufferGeometry {
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let rStep = 0; rStep <= radialSteps; rStep++) {
    const t = rStep / radialSteps;
    const r = THREE.MathUtils.lerp(innerRadius, outerRadius, t);
    const droop = height * Math.pow(Math.max(0, 1.0 - t), 1.48);
    const eaveFlare = upturnLift * Math.pow(Math.max(0, t - 0.55) / 0.45, 2.2);

    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const cornerFactor = 1.0 + 0.14 * Math.pow(t, 2.0);
      const x = Math.cos(a) * r * cornerFactor;
      const z = Math.sin(a) * r * cornerFactor;
      const y = droop + eaveFlare;
      positions.push(x, y, z);
      uvs.push(s / sides, t);
    }
  }

  const ringStride = sides + 1;
  for (let rStep = 0; rStep < radialSteps; rStep++) {
    for (let s = 0; s < sides; s++) {
      const a = rStep * ringStride + s;
      const b = a + 1;
      const c = (rStep + 1) * ringStride + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedGateRoofGeometry(
  width: number,
  depth: number,
  height: number,
  eaveFlare: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 16, 10);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = Math.min(1, Math.abs(x) / halfW);
    const nz = Math.min(1, Math.abs(z) / halfD);
    const ridgeHeight = height * Math.pow(Math.max(0, 1.0 - nz), 1.55);
    const cornerLift = eaveFlare * Math.pow(nx, 2.2) * Math.pow(nz, 1.6);
    const spineLift = eaveFlare * 0.35 * Math.pow(nx, 2.4) * Math.max(0, 1.0 - nz);
    pos.setY(i, ridgeHeight + cornerLift + spineLift);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSampanHullGeometry(): THREE.BufferGeometry {
  const lengthSteps = 16;
  const profileSteps = 8;
  const length = 5.8;
  const maxHalfBeam = 0.98;
  const maxDepth = 0.54;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lengthSteps; i++) {
    const u = i / lengthSteps;
    const z = (u - 0.5) * length;
    const taper = Math.max(0, Math.sin(u * Math.PI));
    const halfBeam = Math.max(0.06, maxHalfBeam * Math.pow(taper, 0.72));
    const sheerLift = 0.44 * Math.pow(Math.abs(u - 0.5) * 2.0, 2.2);
    const keelLift = 0.24 * Math.pow(Math.abs(u - 0.5) * 2.0, 2.4);

    for (let j = 0; j <= profileSteps; j++) {
      const v = j / profileSteps;
      const s = (v - 0.5) * 2.0;
      const x = s * halfBeam;
      const wallCurve = Math.pow(Math.abs(s), 1.75);
      const y = -maxDepth * (1.0 - wallCurve) + THREE.MathUtils.lerp(keelLift, sheerLift, wallCurve);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = profileSteps + 1;
  for (let i = 0; i < lengthSteps; i++) {
    for (let j = 0; j < profileSteps; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildInkWashArchitecture(
  uniforms: InkWashSharedUniforms,
  textures: InkWashTextureBundle,
): InkWashArchitectureResult {
  const group = new THREE.Group();
  group.name = 'InkWashArchitectureGroup';

  const darkTimberMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2c2927',
    outlineStrength: 0.82,
    useWoodMap: true,
    customMap: textures.woodGrain,
    uvRepeat: [2, 2],
    hatchStrength: 0.36,
  });
  const deepInkRoofMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2a2d33',
    outlineStrength: 0.88,
    customMap: textures.roofTileInk,
    mapWeight: 0.82,
    uvRepeat: [4, 2.5],
    hatchStrength: 0.42,
    doubleSide: true,
  });
  const carvedStoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#8d8b85',
    outlineStrength: 0.78,
    customMap: textures.stoneWashInk,
    mapWeight: 0.76,
    uvRepeat: [2, 2],
    hatchStrength: 0.4,
  });
  const paleStoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#cec8bc',
    outlineStrength: 0.72,
    customMap: textures.stoneWashInk,
    mapWeight: 0.62,
    uvRepeat: [2, 2],
    hatchStrength: 0.32,
  });
  const lanternVermilionMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c8231c',
    accentColor: '#c8231c',
    accentMix: 0.85,
    outlineStrength: 0.45,
    emissiveColor: '#c8231c',
    emissiveStrength: 0.52,
  });
  const bambooMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#4e5259',
    outlineStrength: 0.68,
  });

  // =========================================================================
  // 1. CẦU MỰC VÒM CONG — Wider Grand Central Arched Wooden Bridge (z = 12)
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'ArchedInkBridge';
  const bx = getBridgeCenterX();
  bridgeGroup.position.set(bx, 0, BRIDGE_Z);

  const archYAt = (xLocal: number): number => {
    const u = Math.max(-1, Math.min(1, xLocal / BRIDGE_SPAN_HALF));
    return 1.25 + (1.0 - u * u) * (BRIDGE_ARCH_HEIGHT - 1.25);
  };

  const abutmentShape = new THREE.Shape();
  abutmentShape.moveTo(-1.6, -2.5);
  abutmentShape.lineTo(1.6, -2.5);
  abutmentShape.lineTo(1.3, 1.35);
  abutmentShape.lineTo(-1.3, 1.35);
  abutmentShape.closePath();
  const abutmentGeo = new THREE.ExtrudeGeometry(abutmentShape, {
    depth: BRIDGE_HALF_WIDTH * 2 + 0.9,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  abutmentGeo.translate(0, 0, -(BRIDGE_HALF_WIDTH + 0.45));

  for (const side of [-1, 1]) {
    const abut = new THREE.Mesh(abutmentGeo, carvedStoneMat);
    abut.position.set(side * (BRIDGE_SPAN_HALF + 0.8), 0, 0);
    bridgeGroup.add(abut);
  }

  const beamPts: THREE.Vector3[] = [];
  const railTopPts: THREE.Vector3[] = [];
  const railMidPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const x = THREE.MathUtils.lerp(-BRIDGE_SPAN_HALF - 0.45, BRIDGE_SPAN_HALF + 0.45, i / 28);
    const y = archYAt(x);
    beamPts.push(new THREE.Vector3(x, y - 0.2, 0));
    railTopPts.push(new THREE.Vector3(x, y + 1.05, 0));
    railMidPts.push(new THREE.Vector3(x, y + 0.52, 0));
  }

  const mainBeamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beamPts), 40, 0.22, 8, false);
  const railTopGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railTopPts), 40, 0.08, 7, false);
  const railMidGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railMidPts), 40, 0.048, 6, false);

  for (const zSide of [-1, 1]) {
    const zOffset = zSide * (BRIDGE_HALF_WIDTH - 0.14);
    const beam = new THREE.Mesh(mainBeamGeo, darkTimberMat);
    beam.position.z = zOffset;
    bridgeGroup.add(beam);

    const topRail = new THREE.Mesh(railTopGeo, darkTimberMat);
    topRail.position.z = zOffset;
    bridgeGroup.add(topRail);

    const midRail = new THREE.Mesh(railMidGeo, darkTimberMat);
    midRail.position.z = zOffset;
    bridgeGroup.add(midRail);
  }

  const plankCount = 48;
  const plankGeo = new THREE.BoxGeometry(0.54, 0.11, BRIDGE_HALF_WIDTH * 2);
  const planksMesh = new THREE.InstancedMesh(plankGeo, darkTimberMat, plankCount);
  const scratchObj = new THREE.Object3D();

  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount;
    const x = THREE.MathUtils.lerp(-BRIDGE_SPAN_HALF - 0.15, BRIDGE_SPAN_HALF + 0.15, t);
    const y = archYAt(x);
    const slopeAngle = Math.atan2(archYAt(x + 0.14) - archYAt(x - 0.14), 0.28);
    scratchObj.position.set(x, y - 0.02, 0);
    scratchObj.rotation.set(0, 0, slopeAngle);
    scratchObj.scale.set(1, 1, 1);
    scratchObj.updateMatrix();
    planksMesh.setMatrixAt(i, scratchObj.matrix);
  }
  planksMesh.instanceMatrix.needsUpdate = true;
  planksMesh.computeBoundingSphere();
  bridgeGroup.add(planksMesh);

  const postLathePts = [
    new THREE.Vector2(0.08, 0),
    new THREE.Vector2(0.075, 1.05),
    new THREE.Vector2(0.11, 1.12),
    new THREE.Vector2(0.075, 1.2),
    new THREE.Vector2(0.1, 1.3),
    new THREE.Vector2(0.04, 1.42),
    new THREE.Vector2(0.002, 1.5),
  ];
  const postGeo = new THREE.LatheGeometry(postLathePts, 8);
  const postsPerSide = 11;
  const postsMesh = new THREE.InstancedMesh(postGeo, darkTimberMat, postsPerSide * 2);
  let postIdx = 0;
  for (const zSide of [-1, 1]) {
    const zOffset = zSide * (BRIDGE_HALF_WIDTH - 0.14);
    for (let i = 0; i < postsPerSide; i++) {
      const x = THREE.MathUtils.lerp(-BRIDGE_SPAN_HALF, BRIDGE_SPAN_HALF, i / (postsPerSide - 1));
      const y = archYAt(x);
      scratchObj.position.set(x, y - 0.12, zOffset);
      scratchObj.rotation.set(0, 0, 0);
      scratchObj.scale.set(1, 1, 1);
      scratchObj.updateMatrix();
      postsMesh.setMatrixAt(postIdx++, scratchObj.matrix);
    }
  }
  postsMesh.instanceMatrix.needsUpdate = true;
  postsMesh.computeBoundingSphere();
  bridgeGroup.add(postsMesh);

  const pierGeo = new THREE.CylinderGeometry(0.2, 0.26, 5.4, 8);
  for (const xPier of [-BRIDGE_SPAN_HALF * 0.56, BRIDGE_SPAN_HALF * 0.56]) {
    const yTop = archYAt(xPier) - 0.2;
    for (const zSide of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, darkTimberMat);
      pier.position.set(xPier, yTop - 2.7, zSide * (BRIDGE_HALF_WIDTH - 0.3));
      bridgeGroup.add(pier);
    }
  }
  group.add(bridgeGroup);

  // =========================================================================
  // 2. LẦU THỦY TẠ — Hexagonal Waterside Pavilion (-26, ground, -18)
  // =========================================================================
  const pavilionGroup = new THREE.Group();
  pavilionGroup.name = 'LauThuyTaPavilion';
  const pavX = -26.0;
  const pavZ = -18.0;
  const pavGroundY = getBaseTerrainHeight(pavX, pavZ);
  pavilionGroup.position.set(pavX, pavGroundY, pavZ);
  pavilionGroup.scale.setScalar(1.16);

  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.95, 0.62, 6), carvedStoneMat);
  plinthBase.position.y = 0.28;
  pavilionGroup.add(plinthBase);

  const plinthTop = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.5, 0.32, 6), paleStoneMat);
  plinthTop.position.y = 0.74;
  pavilionGroup.add(plinthTop);

  const pilingGeo = new THREE.CylinderGeometry(0.24, 0.28, 3.6, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const piling = new THREE.Mesh(pilingGeo, darkTimberMat);
    piling.position.set(Math.cos(a) * 3.8, -1.45, Math.sin(a) * 3.8);
    pavilionGroup.add(piling);
  }

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.22, 2.2 - s * 0.08),
      carvedStoneMat,
    );
    step.position.set(4.45 + (3 - s) * 0.42, 0.12 + s * 0.22, 0);
    pavilionGroup.add(step);
  }

  const colRadius = 3.55;
  const colHeight = 3.65;
  const drumBaseGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(0.32, 0),
      new THREE.Vector2(0.36, 0.14),
      new THREE.Vector2(0.29, 0.28),
      new THREE.Vector2(0.21, 0.34),
    ],
    10,
  );
  const columnGeo = new THREE.CylinderGeometry(0.145, 0.185, colHeight, 10);
  const bracketGeo = new THREE.CylinderGeometry(0.32, 0.18, 0.26, 6);

  const lanternPivots: THREE.Group[] = [];
  const lanternBodyGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.12, 0.05),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.26, 0.38),
      new THREE.Vector2(0.22, 0.54),
      new THREE.Vector2(0.11, 0.64),
      new THREE.Vector2(0.01, 0.68),
    ],
    12,
  );
  const lanternCapGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.07, 10);
  const tasselGeo = new THREE.CylinderGeometry(0.015, 0.035, 0.28, 6);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * colRadius;
    const cz = Math.sin(a) * colRadius;

    const drum = new THREE.Mesh(drumBaseGeo, paleStoneMat);
    drum.position.set(cx, 0.88, cz);
    pavilionGroup.add(drum);

    const col = new THREE.Mesh(columnGeo, darkTimberMat);
    col.position.set(cx, 0.9 + colHeight * 0.5, cz);
    pavilionGroup.add(col);

    const bracket = new THREE.Mesh(bracketGeo, darkTimberMat);
    bracket.position.set(cx, 0.9 + colHeight, cz);
    pavilionGroup.add(bracket);

    const nextA = ((i + 1) / 6) * Math.PI * 2;
    const nx = Math.cos(nextA) * colRadius;
    const nz = Math.sin(nextA) * colRadius;
    const midX = (cx + nx) * 0.5;
    const midZ = (cz + nz) * 0.5;
    const bayLen = Math.hypot(nx - cx, nz - cz);
    const bayYaw = Math.atan2(nx - cx, nz - cz);

    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, bayLen), darkTimberMat);
    tieBeam.position.set(midX, 0.9 + colHeight - 0.16, midZ);
    tieBeam.rotation.y = bayYaw;
    pavilionGroup.add(tieBeam);

    if (i !== 0 && i !== 5) {
      const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, bayLen - 0.24), darkTimberMat);
      benchSeat.position.set(midX * 0.96, 1.38, midZ * 0.96);
      benchSeat.rotation.y = bayYaw;
      pavilionGroup.add(benchSeat);

      const railBack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, bayLen - 0.18), darkTimberMat);
      railBack.position.set(midX * 1.02, 1.94, midZ * 1.02);
      railBack.rotation.y = bayYaw;
      pavilionGroup.add(railBack);
    }

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(Math.cos(a) * 4.72, 4.78, Math.sin(a) * 4.72);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 5), darkTimberMat);
    cord.position.y = -0.22;
    lanternPivot.add(cord);

    const body = new THREE.Mesh(lanternBodyGeo, lanternVermilionMat);
    body.position.y = -1.1;
    lanternPivot.add(body);

    const capTop = new THREE.Mesh(lanternCapGeo, deepInkRoofMat);
    capTop.position.y = -0.44;
    lanternPivot.add(capTop);

    const capBot = new THREE.Mesh(lanternCapGeo, deepInkRoofMat);
    capBot.position.y = -1.12;
    lanternPivot.add(capBot);

    const tassel = new THREE.Mesh(tasselGeo, lanternVermilionMat);
    tassel.position.y = -1.3;
    lanternPivot.add(tassel);

    pavilionGroup.add(lanternPivot);
    lanternPivots.push(lanternPivot);
  }

  const lowerRoof = new THREE.Mesh(createCurvedHexRoofGeometry(2.15, 5.15, 1.85, 0.72, 10), deepInkRoofMat);
  lowerRoof.position.y = 4.42;
  pavilionGroup.add(lowerRoof);

  const upperDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.85, 6), darkTimberMat);
  upperDrum.position.y = 6.22;
  pavilionGroup.add(upperDrum);

  const upperRoof = new THREE.Mesh(createCurvedHexRoofGeometry(0.08, 3.65, 2.1, 0.65, 10), deepInkRoofMat);
  upperRoof.position.y = 6.52;
  pavilionGroup.add(upperRoof);

  const spire = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.32, 0.06),
        new THREE.Vector2(0.18, 0.24),
        new THREE.Vector2(0.28, 0.48),
        new THREE.Vector2(0.14, 0.72),
        new THREE.Vector2(0.18, 0.92),
        new THREE.Vector2(0.04, 1.24),
        new THREE.Vector2(0.002, 1.42),
      ],
      10,
    ),
    deepInkRoofMat,
  );
  spire.position.y = 8.58;
  pavilionGroup.add(spire);

  const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.74, 8), paleStoneMat);
  teaTable.position.y = 1.26;
  pavilionGroup.add(teaTable);

  group.add(pavilionGroup);

  // =========================================================================
  // 3. THUYỀN ĐỘC MỘC — Flotilla of 4 Moored Wooden Sampan Boats
  // =========================================================================
  const hullGeo = createSampanHullGeometry();
  const hullMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2a2c32',
    outlineStrength: 0.78,
    useWoodMap: true,
    customMap: textures.woodGrain,
    doubleSide: true,
  });
  const canopyGeo = new THREE.CylinderGeometry(0.92, 0.96, 2.0, 12, 1, true, -Math.PI * 0.48, Math.PI * 0.96);
  canopyGeo.rotateX(Math.PI / 2);
  canopyGeo.rotateZ(Math.PI / 2);
  const canopyMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#50545c',
    outlineStrength: 0.72,
    doubleSide: true,
  });
  const ribGeo = new THREE.TorusGeometry(0.95, 0.034, 6, 16, Math.PI * 0.98);

  const boatPlacements = [
    { x: 14.5, z: -36.0, rotY: 0.58, hasRod: true },
    { x: 11.2, z: -43.5, rotY: 0.92, hasRod: false },
    { x: -16.5, z: 98.0, rotY: -0.45, hasRod: true },
    { x: -24.0, z: 114.0, rotY: 0.34, hasRod: false },
  ];
  const boatPivots: THREE.Group[] = [];

  for (let b = 0; b < boatPlacements.length; b++) {
    const bp = boatPlacements[b];
    const boatPivot = new THREE.Group();
    boatPivot.name = `SampanBoat_${b}`;
    boatPivot.position.set(bp.x, WATER_LEVEL + 0.14, bp.z);
    boatPivot.rotation.y = bp.rotY;

    boatPivot.add(new THREE.Mesh(hullGeo, hullMat));
    const boatDeck = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 3.2), bambooMat);
    boatDeck.position.set(0, -0.22, 0);
    boatPivot.add(boatDeck);

    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, 0.15, -0.25);
    boatPivot.add(canopy);
    for (const rz of [-1.2, -0.25, 0.7]) {
      const rib = new THREE.Mesh(ribGeo, deepInkRoofMat);
      rib.position.set(0, 0.15, rz);
      boatPivot.add(rib);
    }

    const oarGroup = new THREE.Group();
    const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 3.3, 6), darkTimberMat);
    oarShaft.rotation.z = Math.PI / 2;
    oarGroup.add(oarShaft);
    const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.026, 0.2), darkTimberMat);
    oarBlade.position.x = 1.5;
    oarGroup.add(oarBlade);
    oarGroup.position.set(0.36, 0.18, -1.5);
    oarGroup.rotation.set(0.08, 0.42, -0.2);
    boatPivot.add(oarGroup);

    if (bp.hasRod) {
      const rodCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, 0.15, 1.45),
        new THREE.Vector3(-0.35, 1.2, 2.7),
        new THREE.Vector3(-0.44, 1.7, 3.95),
        new THREE.Vector3(-0.48, 1.48, 4.9),
      ]);
      boatPivot.add(new THREE.Mesh(new THREE.TubeGeometry(rodCurve, 18, 0.022, 6, false), bambooMat));
      const bobber = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), lanternVermilionMat);
      bobber.position.set(-0.48, -0.1, 4.92);
      boatPivot.add(bobber);
    }

    // Small glowing bow lantern on each sampan
    const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternVermilionMat);
    bowLantern.position.set(0, 0.65, 2.55);
    boatPivot.add(bowLantern);

    group.add(boatPivot);
    boatPivots.push(boatPivot);
  }

  // Mooring stakes & timber jetty at Eastern Boat Cove (21, 0, -36)
  const jettyDeck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.24, 3.2), darkTimberMat);
  jettyDeck.position.set(20.5, 0.65, -36.0);
  group.add(jettyDeck);
  const stakeGeo = new THREE.CylinderGeometry(0.1, 0.13, 2.9, 7);
  for (const [sx, sz] of [
    [17.6, -34.6],
    [17.6, -37.4],
    [22.8, -34.6],
    [22.8, -37.4],
  ]) {
    const stake = new THREE.Mesh(stakeGeo, darkTimberMat);
    stake.position.set(sx, 0.45, sz);
    group.add(stake);
  }

  // =========================================================================
  // 4. CỔNG ĐÁ SƠN MÔN — Grand South Mountain Stone Gate (24, ground, 72)
  // =========================================================================
  const gateGroup = new THREE.Group();
  gateGroup.name = 'MountainStoneGate';
  const gateX = 24.0;
  const gateZ = 72.0;
  const gateY = getBaseTerrainHeight(gateX, gateZ);
  gateGroup.position.set(gateX, gateY, gateZ);
  gateGroup.rotation.y = -0.26;
  gateGroup.scale.setScalar(1.38);

  const gateHalfSpan = 2.75;
  const pillarHeight = 5.2;
  const gatePillarGeo = new THREE.CylinderGeometry(0.3, 0.36, pillarHeight, 8);
  const gateBaseGeo = new THREE.CylinderGeometry(0.58, 0.72, 0.68, 8);

  const cloudBracketShape = new THREE.Shape();
  cloudBracketShape.moveTo(0, 0);
  cloudBracketShape.lineTo(0.88, 0);
  cloudBracketShape.quadraticCurveTo(0.92, 0.56, 0.44, 0.74);
  cloudBracketShape.quadraticCurveTo(0.3, 1.18, 0, 1.38);
  cloudBracketShape.closePath();
  const cloudBracketGeo = new THREE.ExtrudeGeometry(cloudBracketShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  cloudBracketGeo.translate(0, 0, -0.12);

  for (const side of [-1, 1]) {
    const px = side * gateHalfSpan;
    const base = new THREE.Mesh(gateBaseGeo, carvedStoneMat);
    base.position.set(px, 0.3, 0);
    gateGroup.add(base);

    const pillar = new THREE.Mesh(gatePillarGeo, paleStoneMat);
    pillar.position.set(px, 0.52 + pillarHeight * 0.5, 0);
    gateGroup.add(pillar);

    const buttress = new THREE.Mesh(cloudBracketGeo, carvedStoneMat);
    buttress.position.set(px + side * 0.3, 0.54, 0);
    if (side < 0) buttress.rotation.y = Math.PI;
    gateGroup.add(buttress);
  }

  const lowerLintel = new THREE.Mesh(new THREE.BoxGeometry(gateHalfSpan * 2 + 1.5, 0.44, 0.6), carvedStoneMat);
  lowerLintel.position.set(0, 4.6, 0);
  gateGroup.add(lowerLintel);

  const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(gateHalfSpan * 2 + 2.1, 0.36, 0.7), darkTimberMat);
  upperLintel.position.set(0, 5.54, 0);
  gateGroup.add(upperLintel);

  const gateRoof = new THREE.Mesh(createCurvedGateRoofGeometry(8.6, 2.9, 1.45, 0.6), deepInkRoofMat);
  gateRoof.position.set(0, 5.68, 0);
  gateGroup.add(gateRoof);

  const ridgeBar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 0.24), deepInkRoofMat);
  ridgeBar.position.set(0, 7.12, 0);
  gateGroup.add(ridgeBar);

  // Upturned calligraphic ridge finials (Kỳ Vẫn / Chiwen ornaments)
  const chiwenGeo = new THREE.ConeGeometry(0.22, 0.78, 5);
  for (const side of [-1, 1]) {
    const finial = new THREE.Mesh(chiwenGeo, deepInkRoofMat);
    finial.position.set(side * 3.18, 7.42, 0);
    finial.rotation.z = side * -0.42;
    gateGroup.add(finial);
  }

  const sealMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#ffffff',
    accentColor: '#c8231c',
    accentMix: 0.12,
    outlineStrength: 0.35,
    emissiveColor: '#c8231c',
    emissiveStrength: 0.42,
    customMap: textures.vermilionSeal,
    mapWeight: 0.92,
  });
  const gateSealMesh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 0.26), sealMat);
  gateSealMesh.name = 'GateVermilionSeal';
  gateSealMesh.position.set(0, 5.08, 0.2);
  gateGroup.add(gateSealMesh);

  // Carved stone stele flanking the Mountain Gate
  const steleGroup = new THREE.Group();
  steleGroup.position.set(-4.8, 0, 1.25);
  steleGroup.rotation.y = 0.24;
  const steleBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.44, 0.74), carvedStoneMat);
  steleBase.position.y = 0.22;
  steleGroup.add(steleBase);
  const steleSlab = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.35, 0.28), paleStoneMat);
  steleSlab.position.y = 1.54;
  steleGroup.add(steleSlab);
  const steleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.34, 8), carvedStoneMat);
  steleCap.scale.set(1.1, 1.0, 0.45);
  steleCap.position.y = 2.76;
  steleGroup.add(steleCap);
  gateGroup.add(steleGroup);

  group.add(gateGroup);

  // =========================================================================
  // 5. MẶT TRỜI ĐỎ SON & TRIỆN ẤN TRỜI — Monumental Sun & Sky Scroll Seal
  // =========================================================================
  const sunMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#c8231c'),
    fog: false,
  });
  const vermilionSun = new THREE.Mesh(new THREE.CircleGeometry(42.0, 48), sunMat);
  vermilionSun.name = 'VermilionSun';
  vermilionSun.position.set(18, 148, -460);
  group.add(vermilionSun);

  const skySealMat = new THREE.MeshBasicMaterial({
    map: textures.vermilionSeal,
    transparent: true,
    opacity: 0.9,
    fog: false,
    side: THREE.DoubleSide,
  });
  const skySeal = new THREE.Mesh(new THREE.PlaneGeometry(21.0, 21.0), skySealMat);
  skySeal.name = 'SkyVermilionSeal';
  skySeal.position.set(78, 134, -430);
  skySeal.rotation.y = -0.14;
  group.add(skySeal);

  // Attach hand-inked inverted-hull calligraphic outlines to bridge, pavilion, sampan boats & mountain gate
  attachInkBrushOutlines(group, uniforms, { thickness: 0.92, inkHex: '#121316', maxMeshes: 260 });

  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < lanternPivots.length; i++) {
      const p = lanternPivots[i];
      p.rotation.z = Math.sin(elapsed * 1.4 + i * 1.05) * 0.075;
      p.rotation.x = Math.cos(elapsed * 1.1 + i * 0.85) * 0.055;
    }

    for (let b = 0; b < boatPivots.length; b++) {
      const bp = boatPivots[b];
      bp.position.y = WATER_LEVEL + 0.14 + Math.sin(elapsed * 1.1 + b * 1.4) * 0.048;
      bp.rotation.z = Math.sin(elapsed * 0.88 + b * 1.2) * 0.032;
      bp.rotation.x = Math.cos(elapsed * 0.74 + b * 0.9) * 0.022;
    }

    sealMat.uniforms.uEmissiveStrength.value = 0.36 + Math.sin(elapsed * 1.6) * 0.1;
  };

  return { group, update };
}
