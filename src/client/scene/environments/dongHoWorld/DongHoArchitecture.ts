import * as THREE from 'three';
import { DONG_HO_PALETTE } from './dongHoWorldBible';
import {
  attachInkOutline,
  createInkOutlineMaterial,
  createWoodblockMaterial,
  createWoodblockRingMaterial,
  createWoodblockWrappedMaterial,
  SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import { groundHeightAt, MOON_REFLECTION_CENTER, WATER_LEVEL } from './BiomesBuilder';
import { buildCocKienTroi3D } from './CocKienTroi3DBuilder';
import {
  buildBronzeIncenseBrazier,
  buildOrganicBambooCluster,
  buildOrganicHaystack,
  buildSculptedSonThuyPeak,
  createBeveledWoodblockBox,
  createFestivalDrumheadTexture,
  createMultiBladeRiceTuftGeometry,
  createVillageGatePlaqueTexture,
} from './DongHoLandmarkCraft';
const royalGoldLotusWrapUrl = '/assets/dongho-sheets/ceramic_wrap_royal_gold_lotus_1797186536139.jpg';

const P = DONG_HO_PALETTE;

export interface InteractivePropHandle {
  hitMesh: THREE.Mesh;
  artworkId: string;
  labelVi: string;
  interactionNoteVi: string;
  soundKind: 'drum' | 'chime';
  onInteract: () => void;
}

export interface BuiltDongHoArchitecture {
  archGroup: THREE.Group;
  interactiveProps: InteractivePropHandle[];
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

/**
 * Helper to create a curved traditional Vietnamese upturned roof (mái đao cong)
 * extruded & sculpted so it reads unmistakably as Dong Ho woodblock architecture.
 */
function createCurvedRoofGeometry(
  width: number,
  depth: number,
  ridgeHeight: number,
  eaveFlare = 0.65,
): THREE.BufferGeometry {
  const segX = 14;
  const segZ = 10;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const absNx = Math.min(1, Math.abs(x / (width * 0.5)));
    const absNz = Math.min(1, Math.abs(z / (depth * 0.5)));

    // Concave Vietnamese tiled roof slope down from central ridge
    const slope = Math.pow(Math.max(0, 1 - absNz), 1.35) * ridgeHeight;
    // Graceful upturned corner dragon eaves (đao cong)
    const corner = Math.pow(absNx, 2.2) * Math.pow(absNz, 1.6);
    const edgeCurl = Math.pow(absNx, 3.0) * 0.35;
    const y = slope + corner * eaveFlare + edgeCurl;
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds village structures, bamboo groves, curved lotus bridge, communal pavilion,
 * festival drum, and carved mountain screen across all 6 Dong Ho zones.
 *
 * STRICT ARTISTIC RULE:
 * Every single mesh uses EXCLUSIVELY `createWoodblockMaterial` (flat 3-tone woodcut shading,
 * diagonal carving hatching, Giấy Dó fiber grain, vỏ điệp shell shimmer) +
 * `attachInkOutline` (hand-carved charcoal ink contours) + the authentic 5-color Dong Ho palette.
 */
export function buildDongHoArchitecture(
  shared: SharedWoodblockUniforms,
): BuiltDongHoArchitecture {
  const archGroup = new THREE.Group();
  archGroup.name = 'DongHoWoodblockArchitecture';

  const disposables: { dispose: () => void }[] = [];
  const interactiveProps: InteractivePropHandle[] = [];
  const animatedLanterns: { mesh: THREE.Object3D; phase: number }[] = [];

  const track = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  // Authentic 5-color Dong Ho Woodblock Materials (zero glossy plastic PBR)
  const outlineThin = track(createInkOutlineMaterial(shared, 0.036));
  const outlineBold = track(createInkOutlineMaterial(shared, 0.056));

  const matVermilion = track(
    createWoodblockMaterial(shared, {
      color: P.vermilion,
      shadowTint: P.brickRed,
      hatchStrength: 0.32,
    }),
  );
  const matBrickRed = track(
    createWoodblockMaterial(shared, {
      color: P.brickRed,
      shadowTint: P.ink,
      hatchStrength: 0.36,
    }),
  );
  const matMarigold = track(
    createWoodblockMaterial(shared, {
      color: P.marigold,
      shadowTint: P.ochre,
      hatchStrength: 0.24,
    }),
  );
  const matOchre = track(
    createWoodblockMaterial(shared, {
      color: P.ochre,
      shadowTint: P.brickRed,
      hatchStrength: 0.30,
    }),
  );
  const matPaperStone = track(
    createWoodblockMaterial(shared, {
      color: P.paperLight,
      shadowTint: P.paperShadow,
      hatchStrength: 0.26,
    }),
  );
  const matIndigoGreen = track(
    createWoodblockMaterial(shared, {
      color: P.indigoGreen,
      shadowTint: P.ink,
      hatchStrength: 0.10,
      shimmerStrength: 0.22,
      paperGrainStrength: 0.035,
    }),
  );
  const matMossWind = track(
    createWoodblockMaterial(shared, {
      color: P.mossGreen,
      shadowTint: P.indigoGreen,
      hatchStrength: 0.26,
      windStrength: 0.16,
      windHeightScale: 0.22,
      side: THREE.DoubleSide,
    }),
  );
  const matFlagRedWind = track(
    createWoodblockMaterial(shared, {
      color: P.vermilion,
      shadowTint: P.brickRed,
      hatchStrength: 0.22,
      windStrength: 0.28,
      windHeightScale: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  const matFlagGoldWind = track(
    createWoodblockMaterial(shared, {
      color: P.marigold,
      shadowTint: P.ochre,
      hatchStrength: 0.2,
      windStrength: 0.26,
      windHeightScale: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  const matRoofTile = track(
    createWoodblockMaterial(shared, {
      color: '#B53827',
      shadowTint: P.ink,
      hatchStrength: 0.16,
      shimmerStrength: 0.25,
      paperGrainStrength: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const matMountainIndigo = track(
    createWoodblockMaterial(shared, {
      color: P.indigoBlue,
      shadowTint: P.ink,
      hatchStrength: 0.10,
      shimmerStrength: 0.22,
      paperGrainStrength: 0.035,
    }),
  );

  // Seamless authentic Vietnamese imperial gilded-lacquer texture wrapped onto 3D hero monuments
  const texLoader = new THREE.TextureLoader();
  const royalWrapTex = track(texLoader.load(royalGoldLotusWrapUrl));
  royalWrapTex.colorSpace = THREE.SRGBColorSpace;
  royalWrapTex.wrapS = THREE.RepeatWrapping;
  royalWrapTex.wrapT = THREE.RepeatWrapping;
  const matRoyalLacquerWrap = track(
    createWoodblockWrappedMaterial(shared, royalWrapTex, {
      repeatX: 2,
      repeatY: 1,
      emissiveBoost: 0.16,
    }),
  );
  const matGlowingGold = track(
    new THREE.MeshBasicMaterial({
      color: '#FFDC73',
    }),
  );

  const addOutlined = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    outline: THREE.ShaderMaterial = outlineThin,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    attachInkOutline(m, outline);
    parent.add(m);
    return m;
  };

  // ============================================================================
  // 1. ZONE 1 - CỔNG LÀNG ĐÔNG HỒ (Village Welcome Gate at (0, 108))
  // ============================================================================
  {
    const gx = 0;
    const gz = 108.0;
    const gy = groundHeightAt(gx, gz);
    const gate = new THREE.Group();
    gate.name = 'DongHoVillageGate';
    gate.position.set(gx, gy, gz);

    const plinthGeo = track(createBeveledWoodblockBox(1.28, 0.78, 1.28, 0.06));
    const plinthCapGeo = track(createBeveledWoodblockBox(1.06, 0.22, 1.06, 0.04));
    const pillarGeo = track(new THREE.CylinderGeometry(0.32, 0.38, 4.6, 12));
    const beamGeo = track(createBeveledWoodblockBox(8.6, 0.55, 0.65, 0.06));
    const bracketGeo = track(createBeveledWoodblockBox(0.95, 0.34, 0.85, 0.04));
    const plaqueFrameGeo = track(createBeveledWoodblockBox(3.85, 1.12, 0.26, 0.04));
    const plaqueFaceGeo = track(new THREE.PlaneGeometry(3.55, 0.96));
    const plaqueTex = track(createVillageGatePlaqueTexture());
    const plaqueFaceMat = track(
      new THREE.MeshBasicMaterial({ map: plaqueTex }),
    );
    const roofLowerGeo = track(createCurvedRoofGeometry(9.6, 2.7, 1.15, 0.55));
    const roofUpperGeo = track(createCurvedRoofGeometry(6.2, 2.1, 1.1, 0.65));
    const finialGeo = track(new THREE.OctahedronGeometry(0.34, 0));

    for (const side of [-1, 1]) {
      const px = side * 3.2;
      const plinth = addOutlined(gate, plinthGeo, matPaperStone, outlineThin);
      plinth.position.set(px, 0.39, 0);
      const plinthCap = addOutlined(gate, plinthCapGeo, matPaperStone, outlineThin);
      plinthCap.position.set(px, 0.84, 0);

      const pillar = addOutlined(gate, pillarGeo, matVermilion, outlineThin);
      pillar.position.set(px, 0.75 + 2.3, 0);

      const bracket = addOutlined(gate, bracketGeo, matMarigold, outlineThin);
      bracket.position.set(px, 4.72, 0);

      // Swaying woodblock festival lantern hanging beside each pillar
      const lanternPivot = new THREE.Group();
      lanternPivot.position.set(px * 0.76, 4.75, 0.32);
      const cordGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5));
      const cord = new THREE.Mesh(cordGeo, matBrickRed);
      cord.position.y = -0.32;
      lanternPivot.add(cord);

      const bodyGeo = track(new THREE.SphereGeometry(0.36, 10, 8));
      bodyGeo.scale(1, 1.25, 1);
      const body = addOutlined(lanternPivot, bodyGeo, matMarigold, outlineThin);
      body.position.y = -0.95;

      const capGeo = track(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 8));
      const capTop = addOutlined(lanternPivot, capGeo, matVermilion, outlineThin);
      capTop.position.y = -0.52;
      const capBot = addOutlined(lanternPivot, capGeo, matVermilion, outlineThin);
      capBot.position.y = -1.38;

      gate.add(lanternPivot);
      animatedLanterns.push({ mesh: lanternPivot, phase: side * 1.4 });
    }

    const beam = addOutlined(gate, beamGeo, matBrickRed, outlineThin);
    beam.position.set(0, 5.05, 0);

    const plaqueFrame = addOutlined(gate, plaqueFrameGeo, matBrickRed, outlineThin);
    plaqueFrame.position.set(0, 5.1, 0.32);
    const plaqueFront = new THREE.Mesh(plaqueFaceGeo, plaqueFaceMat);
    plaqueFront.position.set(0, 5.1, 0.465);
    gate.add(plaqueFront);
    const plaqueBack = new THREE.Mesh(plaqueFaceGeo, plaqueFaceMat);
    plaqueBack.position.set(0, 5.1, 0.175);
    plaqueBack.rotation.y = Math.PI;
    gate.add(plaqueBack);

    const lowerRoof = addOutlined(gate, roofLowerGeo, matRoofTile, outlineBold);
    lowerRoof.position.set(0, 5.38, 0);

    const upperRoof = addOutlined(gate, roofUpperGeo, matRoofTile, outlineBold);
    upperRoof.position.set(0, 6.42, 0);

    const finial = addOutlined(gate, finialGeo, matMarigold, outlineThin);
    finial.position.set(0, 7.72, 0);

    archGroup.add(gate);
  }

  // ============================================================================
  // 2. ZONE 2 - MÁI ĐÌNH LÀNG, TRỐNG HỘI TƯƠNG TÁC & CỜ HỘI (at (0, 0))
  // ============================================================================
  let drumPulse = 0;
  let drumRingProgress = 1.0;
  let drumMeshGroup: THREE.Group | null = null;
  let drumRingMesh: THREE.Mesh | null = null;
  let drumRingMat: THREE.ShaderMaterial | null = null;

  {
    const dx = 0;
    const dz = -4.2;
    const dy = groundHeightAt(dx, dz);
    const dinh = new THREE.Group();
    dinh.name = 'DongHoDinhLangPavilion';
    dinh.position.set(dx, dy, dz);

    // Raised stepped stone courtyard foundation with entrance stairs
    const baseGeo = track(createBeveledWoodblockBox(9.8, 0.58, 5.8, 0.05));
    const baseMesh = addOutlined(dinh, baseGeo, matPaperStone, outlineThin);
    baseMesh.position.y = 0.29;
    const stepGeo = track(createBeveledWoodblockBox(4.2, 0.26, 0.75, 0.04));
    const frontStep = addOutlined(dinh, stepGeo, matPaperStone, outlineThin);
    frontStep.position.set(0, 0.13, 3.1);

    // 4 carved vermilion columns + horizontal lintel beams
    const colGeo = track(new THREE.CylinderGeometry(0.24, 0.29, 3.8, 12));
    const colBaseGeo = track(new THREE.CylinderGeometry(0.36, 0.42, 0.28, 10));
    const colPositions: [number, number][] = [
      [-3.7, -1.8],
      [3.7, -1.8],
      [-3.7, 1.8],
      [3.7, 1.8],
    ];
    for (const [cx, cz] of colPositions) {
      const cb = addOutlined(dinh, colBaseGeo, matPaperStone, outlineThin);
      cb.position.set(cx, 0.68, cz);
      const col = addOutlined(dinh, colGeo, matVermilion, outlineThin);
      col.position.set(cx, 0.55 + 1.9, cz);
    }
    const lintelFrontGeo = track(createBeveledWoodblockBox(8.2, 0.38, 0.38, 0.04));
    for (const lz of [-1.8, 1.8]) {
      const lintel = addOutlined(dinh, lintelFrontGeo, matBrickRed, outlineThin);
      lintel.position.set(0, 4.25, lz);
    }

    // Sweeping iconic communal-house tiled roof (Mái Đình cong vút)
    const roofGeo = track(createCurvedRoofGeometry(11.8, 7.4, 2.35, 1.15));
    const roof = addOutlined(dinh, roofGeo, matRoofTile, outlineBold);
    roof.position.y = 4.32;

    // Ridge ornament bar + twin curved dragon finials (kìm nóc)
    const ridgeGeo = track(createBeveledWoodblockBox(7.2, 0.3, 0.34, 0.04));
    const ridge = addOutlined(dinh, ridgeGeo, matMarigold, outlineThin);
    ridge.position.y = 6.72;
    const finialCapGeo = track(new THREE.OctahedronGeometry(0.3, 0));
    for (const fx of [-3.4, 3.4]) {
      const fin = addOutlined(dinh, finialCapGeo, matMarigold, outlineThin);
      fin.position.set(fx, 7.05, 0);
    }

    // Interactive Festival Drum (Trống Hội) standing proudly in front of Mái Đình
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, 0.55, 3.4);
    drumMeshGroup = drumGroup;

    const standLegGeo = track(createBeveledWoodblockBox(0.18, 1.28, 0.18, 0.025));
    for (const sx of [-0.55, 0.55]) {
      const legA = addOutlined(drumGroup, standLegGeo, matBrickRed, outlineThin);
      legA.position.set(sx, 0.6, 0);
      legA.rotation.z = sx > 0 ? 0.22 : -0.22;
    }

    const drumTex = track(createFestivalDrumheadTexture());
    const drumFaceMat = track(
      new THREE.MeshBasicMaterial({ map: drumTex }),
    );
    const barrelGeo = track(new THREE.CylinderGeometry(0.68, 0.68, 1.05, 18));
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, [matVermilion, drumFaceMat, drumFaceMat]);
    barrel.position.y = 1.25;
    attachInkOutline(barrel, outlineBold);
    drumGroup.add(barrel);

    // Expanding woodblock ink sound-wave ring when Trống Hội is struck
    const ringGeo = track(new THREE.RingGeometry(0.75, 1.05, 28));
    ringGeo.rotateX(-Math.PI / 2);
    drumRingMat = track(createWoodblockRingMaterial(shared));
    drumRingMesh = new THREE.Mesh(ringGeo, drumRingMat);
    drumRingMesh.position.set(0, 0.12, 0);
    drumGroup.add(drumRingMesh);

    const drumHitGeo = track(new THREE.BoxGeometry(1.8, 2.2, 1.6));
    const drumHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const drumHit = new THREE.Mesh(drumHitGeo, drumHitMat);
    drumHit.position.y = 1.1;
    drumGroup.add(drumHit);

    interactiveProps.push({
      hitMesh: drumHit,
      artworkId: 'dh_008',
      labelVi: 'Trống Hội Sân Đình',
      interactionNoteVi: 'Tùng! Tùng! Tùng! Tiếng trống hội làng vang rộn sân đình Đông Hồ.',
      soundKind: 'drum',
      onInteract: () => {
        drumPulse = 1.0;
        drumRingProgress = 0.0;
      },
    });

    dinh.add(drumGroup);
    archGroup.add(dinh);

    // Festive Triangular Ngũ Sắc Flags flanking Sân Đình
    const poleGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 6));
    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0);
    flagShape.lineTo(1.75, 0.42);
    flagShape.lineTo(0, 0.92);
    flagShape.closePath();
    const flagGeo = track(new THREE.ShapeGeometry(flagShape, 4));

    const flagCoords: [number, number, boolean][] = [
      [-6.8, 3.2, true],
      [6.8, 3.2, false],
      [-6.2, -5.8, false],
      [6.2, -5.8, true],
    ];
    for (const [fx, fz, isRed] of flagCoords) {
      const fy = groundHeightAt(fx, fz);
      const flagGrp = new THREE.Group();
      flagGrp.position.set(fx, fy, fz);
      const pole = addOutlined(flagGrp, poleGeo, matOchre, outlineThin);
      pole.position.y = 2.6;
      const pennant = new THREE.Mesh(flagGeo, isRed ? matFlagRedWind : matFlagGoldWind);
      pennant.position.set(0.04, 4.15, 0);
      attachInkOutline(pennant, outlineThin);
      flagGrp.add(pennant);
      archGroup.add(flagGrp);
    }
  }

  // ============================================================================
  // 3. ZONE 3 - LŨY TRE LÀNG & CÂY RƠM VÀNG (at (-64, -8))
  // ============================================================================
  {
    const bambooClusters: [number, number][] = [
      [-115.0, -21.0],
      [-94.0, -22.5],
      [-116.5, -2.5],
      [-62.0, 26.0],
      [42.0, 32.0],
      [-48.0, -44.0],
      [38.0, -48.0],
    ];
    for (let c = 0; c < bambooClusters.length; c++) {
      const [bx, bz] = bambooClusters[c];
      const by = groundHeightAt(bx, bz);
      const grove = buildOrganicBambooCluster(
        3100 + c * 97,
        matIndigoGreen,
        matOchre,
        matMossWind,
        outlineThin,
        track,
      );
      grove.position.set(bx, by, bz);
      archGroup.add(grove);
    }

    // Golden Village Haystacks (Cây Rơm Vàng Đông Hồ) - sculpted domed straw stacks
    const haySpots: [number, number][] = [
      [-95.5, -5.5],
      [-112.5, -9.5],
    ];
    for (const [hx, hz] of haySpots) {
      const hy = groundHeightAt(hx, hz);
      const hay = buildOrganicHaystack(matOchre, matMarigold, matBrickRed, outlineThin, track);
      hay.position.set(hx, hy, hz);
      archGroup.add(hay);
    }

    // Real 3D Rice-Planting Labor Scene (Cảnh Lao Động Cấy Lúa 3D: ruộng nước, cầu gỗ vòm, thuyền nan & 3 nông dân đội nón lá)
    const laborX = -86.0;
    const laborZ = -14.0;
    const laborY = groundHeightAt(laborX, laborZ);
    const laborGroup = new THREE.Group();
    laborGroup.name = 'DongHoRiceLaborScene3D';
    laborGroup.position.set(laborX, laborY, laborZ);

    // 3a. Flooded paddy water basin + stepped earthen mud bunds (bờ ruộng đất)
    const matPaddyWater = track(
      new THREE.MeshStandardMaterial({
        color: '#9EC5C8',
        roughness: 0.18,
        metalness: 0.12,
        transparent: true,
        opacity: 0.86,
      })
    );
    const matMudBund = track(createWoodblockMaterial(shared, { color: '#9E7848', hatchStrength: 0.24 }));
    const matTimberBridge = track(createWoodblockMaterial(shared, { color: '#7A4F2C', hatchStrength: 0.32 }));
    const matHat = track(createWoodblockMaterial(shared, { color: '#E8C87A', hatchStrength: 0.22 }));
    const matSkin = track(createWoodblockMaterial(shared, { color: '#F0C7A0', hatchStrength: 0.08 }));
    const matTrousers = track(createWoodblockMaterial(shared, { color: '#262428', hatchStrength: 0.25 }));
    const matSeedling = track(createWoodblockMaterial(shared, { color: '#4E9A3E', hatchStrength: 0.15 }));
    const tunicMats = [
      track(createWoodblockMaterial(shared, { color: '#2F5596', hatchStrength: 0.22 })),
      track(createWoodblockMaterial(shared, { color: '#6E4F82', hatchStrength: 0.22 })),
      track(createWoodblockMaterial(shared, { color: '#9C3E2A', hatchStrength: 0.22 })),
    ];

    const waterBasin = new THREE.Mesh(track(new THREE.PlaneGeometry(14.0, 9.5)), matPaddyWater);
    waterBasin.rotation.x = -Math.PI / 2;
    waterBasin.position.set(0, 0.06, 0);
    laborGroup.add(waterBasin);

    // Earthen mud bunds framing the flooded paddy & irrigation ditch
    const bundSpecs: Array<[number, number, number, number]> = [
      [0, -4.8, 14.6, 0.55],
      [0, 4.8, 14.6, 0.55],
      [-7.1, 0, 0.55, 10.1],
      [7.1, 0, 0.55, 10.1],
      [-0.6, 0.4, 13.8, 0.38], // inner terrace divider
    ];
    for (const [bx, bz, bw, bd] of bundSpecs) {
      const bund = addOutlined(
        laborGroup,
        track(new THREE.BoxGeometry(bw, 0.34, bd)),
        matMudBund,
        outlineThin
      );
      bund.position.set(bx, 0.08, bz);
    }

    // 3b. Curved 3D Wooden Arched Footbridge (Cầu Gỗ Vòm) over the canal behind the farmers
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(3.2, 0.06, -3.4);
    bridgeGroup.rotation.y = -0.28;
    const plankGeo = track(new THREE.BoxGeometry(0.62, 0.14, 2.2));
    const postGeo = track(new THREE.CylinderGeometry(0.06, 0.075, 1.05, 6));
    const railGeo = track(new THREE.BoxGeometry(0.66, 0.08, 0.08));
    for (let i = 0; i < 11; i++) {
      const t = (i / 10) * 2 - 1;
      const px = t * 3.1;
      const py = 0.25 + (1 - t * t) * 1.35;
      const tilt = -t * 0.46;
      const plank = addOutlined(bridgeGroup, plankGeo, matTimberBridge, outlineThin);
      plank.position.set(px, py, 0);
      plank.rotation.z = tilt;
      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const post = addOutlined(bridgeGroup, postGeo, matTimberBridge, outlineThin);
          post.position.set(px, py + 0.52, side * 1.02);
        }
      }
      if (i < 10) {
        for (const side of [-1, 1]) {
          const rail = addOutlined(bridgeGroup, railGeo, matTimberBridge, outlineThin);
          rail.position.set(px + 0.31, py + 0.92, side * 1.02);
          rail.rotation.z = tilt;
        }
      }
    }
    laborGroup.add(bridgeGroup);

    // 3c. Small moored 3D wooden sampan boat (Thuyền Nan) beside the bridge
    const boatGroup = new THREE.Group();
    boatGroup.position.set(5.4, 0.12, -1.6);
    boatGroup.rotation.y = 0.45;
    const hull = addOutlined(boatGroup, track(new THREE.BoxGeometry(2.4, 0.32, 0.92)), matTimberBridge, outlineThin);
    hull.position.y = 0.10;
    const prowF = addOutlined(boatGroup, track(new THREE.ConeGeometry(0.46, 0.85, 4)), matTimberBridge, outlineThin);
    prowF.rotation.z = -Math.PI / 2;
    prowF.position.set(1.58, 0.16, 0);
    const prowB = addOutlined(boatGroup, track(new THREE.ConeGeometry(0.46, 0.85, 4)), matTimberBridge, outlineThin);
    prowB.rotation.z = Math.PI / 2;
    prowB.position.set(-1.58, 0.16, 0);
    laborGroup.add(boatGroup);

    // 3d. 3 Volumetric 3D Rice-Planting Farmers wearing Conical Hats (Nón Lá)
    const farmerSpecs: Array<{ x: number; z: number; yaw: number; matIdx: number }> = [
      { x: -3.2, z: 1.8, yaw: 0.35, matIdx: 0 },
      { x: -0.4, z: 2.4, yaw: 0.15, matIdx: 1 },
      { x: 2.3, z: 2.1, yaw: -0.25, matIdx: 2 },
    ];
    const hatGeo = track(new THREE.ConeGeometry(0.46, 0.28, 12));
    const headGeo = track(new THREE.SphereGeometry(0.18, 8, 8));
    const torsoGeo = track(new THREE.CylinderGeometry(0.20, 0.24, 0.68, 8));
    const legGeo = track(new THREE.CylinderGeometry(0.075, 0.065, 0.66, 6));
    const armGeo = track(new THREE.CylinderGeometry(0.055, 0.05, 0.56, 6));
    const bundleGeo = track(new THREE.ConeGeometry(0.14, 0.42, 6));

    for (const f of farmerSpecs) {
      const fg = new THREE.Group();
      fg.position.set(f.x, 0.04, f.z);
      fg.rotation.y = f.yaw;

      // Legs standing ankle-deep in flooded water
      for (const side of [-1, 1]) {
        const leg = addOutlined(fg, legGeo, matTrousers, outlineThin);
        leg.position.set(side * 0.13, 0.30, side * 0.05);
        leg.rotation.x = side * 0.12;
      }

      // Upper body leaning forward over the rice seedlings
      const upper = new THREE.Group();
      upper.position.set(0, 0.60, 0.04);
      upper.rotation.x = 0.58;

      const torso = addOutlined(upper, torsoGeo, tunicMats[f.matIdx], outlineThin);
      torso.position.y = 0.34;
      const head = addOutlined(upper, headGeo, matSkin, outlineThin);
      head.position.set(0, 0.78, 0.04);
      const hat = addOutlined(upper, hatGeo, matHat, outlineBold);
      hat.position.set(0, 0.96, 0.02);
      hat.rotation.x = -0.14;

      for (const side of [-1, 1]) {
        const arm = addOutlined(upper, armGeo, tunicMats[f.matIdx], outlineThin);
        arm.position.set(side * 0.23, 0.36, 0.24);
        arm.rotation.x = 0.72;
      }
      // Bright-green bundle of rice seedlings held in hands
      const bundle = addOutlined(upper, bundleGeo, matSeedling, outlineThin);
      bundle.position.set(0, 0.14, 0.48);
      bundle.rotation.x = 0.9;

      fg.add(upper);
      laborGroup.add(fg);
    }

    // 3e. Neat grid of freshly planted 5-blade curved rice seedlings (mạ non)
    const tuftGeo = track(createMultiBladeRiceTuftGeometry());
    const seedlingCount = 72;
    const seedlingInst = new THREE.InstancedMesh(tuftGeo, matSeedling, seedlingCount);
    const sDummy = new THREE.Object3D();
    let sIdx = 0;
    for (let row = 0; row < 6 && sIdx < seedlingCount; row++) {
      for (let col = 0; col < 12 && sIdx < seedlingCount; col++) {
        const sx = -5.6 + col * 0.95 + ((row % 2) * 0.22);
        const sz = 0.95 + row * 0.62;
        sDummy.position.set(sx, 0.16, sz);
        sDummy.rotation.set(((row * 7 + col * 3) % 5 - 2) * 0.06, (row + col) * 0.7, 0);
        const sc = 0.82 + ((row * 13 + col * 5) % 10) * 0.04;
        sDummy.scale.set(sc, sc, sc);
        sDummy.updateMatrix();
        seedlingInst.setMatrixAt(sIdx++, sDummy.matrix);
      }
    }
    seedlingInst.instanceMatrix.needsUpdate = true;
    laborGroup.add(seedlingInst);

    archGroup.add(laborGroup);

    // Real-Size 3D Coc Kien Troi (Heavenly Gate + Trong Troi Drum + Folk Procession)
    const cocKienTroi3D = buildCocKienTroi3D(shared, outlineThin, outlineBold, track);
    archGroup.add(cocKienTroi3D);
  }

  // ============================================================================
  // 4. ZONE 4 - CẦU GỖ CONG HỒ SEN (Curved Woodblock Bridge at (80, -12))
  // ============================================================================
  {
    const bx = MOON_REFLECTION_CENTER.x - 24.0;
    const bz = MOON_REFLECTION_CENTER.y;
    const bridge = new THREE.Group();
    bridge.name = 'DongHoLotusBridge';
    bridge.position.set(bx, WATER_LEVEL + 0.18, bz);

    const plankGeo = track(createBeveledWoodblockBox(0.96, 0.18, 3.2, 0.03));
    const postGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 8));
    const abutmentGeo = track(createBeveledWoodblockBox(1.5, 1.4, 3.55, 0.06));
    const railGeo = track(createBeveledWoodblockBox(1.08, 0.12, 0.12, 0.02));

    // Submerged timber support pilings strictly underneath the curved deck arch
    for (const tP of [0.15, 0.32, 0.5, 0.68, 0.85]) {
      const px = (tP - 0.5) * 7.8;
      const archY = Math.sin(tP * Math.PI) * 1.25;
      const pilingH = Math.max(1.2, archY + 2.2);
      const pilingGeo = track(new THREE.CylinderGeometry(0.11, 0.14, pilingH, 8));
      for (const sz of [-1.2, 1.2]) {
        const piling = addOutlined(bridge, pilingGeo, matBrickRed, outlineThin);
        piling.position.set(px, archY - pilingH * 0.5 - 0.08, sz);
      }
    }
    // Weathered slate/timber shore abutment blocks grounding both bridge ends
    for (const ax of [-4.25, 4.25]) {
      const abutment = addOutlined(bridge, abutmentGeo, matOchre, outlineThin);
      abutment.position.set(ax, -0.58, 0);
    }

    const steps = 9;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1); // 0..1
      const lx = (t - 0.5) * 7.8;
      const archY = Math.sin(t * Math.PI) * 1.25;
      const slopeAng = Math.cos(t * Math.PI) * 0.34;

      const plank = addOutlined(bridge, plankGeo, matOchre, outlineThin);
      plank.position.set(lx, archY, 0);
      plank.rotation.z = slopeAng;

      if (i % 2 === 0) {
        for (const sz of [-1.42, 1.42]) {
          const post = addOutlined(bridge, postGeo, matVermilion, outlineThin);
          post.position.set(lx, archY + 0.58, sz);
        }
      }
      if (i < steps - 1) {
        const nextT = (i + 1) / (steps - 1);
        const midX = ((t + nextT) * 0.5 - 0.5) * 7.8;
        const midY = (Math.sin(t * Math.PI) + Math.sin(nextT * Math.PI)) * 0.5 * 1.25;
        for (const sz of [-1.42, 1.42]) {
          const rail = addOutlined(bridge, railGeo, matBrickRed, outlineThin);
          rail.position.set(midX, midY + 1.06, sz);
          rail.rotation.z = slopeAng;
        }
      }
    }
    archGroup.add(bridge);
  }

  // ============================================================================
  // 5. ZONE 5 - CỔNG TRÒN TỨ BÌNH (Scholar Moon-Gate at (-66, -116))
  // ============================================================================
  {
    const mx = -66;
    const mz = -116.0;
    const my = groundHeightAt(mx, mz);
    const moonGate = new THREE.Group();
    moonGate.name = 'DongHoScholarMoonGate';
    moonGate.position.set(mx, my, mz);
    moonGate.rotation.y = 0.55;

    const ringArchGeo = track(new THREE.TorusGeometry(2.45, 0.36, 10, 28, Math.PI * 1.35));
    const ringArch = addOutlined(moonGate, ringArchGeo, matPaperStone, outlineBold);
    ringArch.position.y = 2.5;
    ringArch.rotation.z = -Math.PI * 0.175;

    // Grounded flanking garden walls + split wing plinths (open walkable doorway!) + timber lintel
    const wingPlinthGeo = track(createBeveledWoodblockBox(2.65, 0.45, 1.15, 0.05));
    const wingWallGeo = track(createBeveledWoodblockBox(2.2, 2.35, 0.72, 0.05));
    const wingCapGeo = track(createBeveledWoodblockBox(2.45, 0.22, 0.96, 0.03));
    for (const side of [-1, 1]) {
      const wPlinth = addOutlined(moonGate, wingPlinthGeo, matPaperStone, outlineThin);
      wPlinth.position.set(side * 3.15, 0.225, 0);
      const wing = addOutlined(moonGate, wingWallGeo, matPaperStone, outlineThin);
      wing.position.set(side * 3.15, 1.45, 0);
      const wCap = addOutlined(moonGate, wingCapGeo, matIndigoGreen, outlineThin);
      wCap.position.set(side * 3.15, 2.72, 0);
    }
    const lintelGeo = track(createBeveledWoodblockBox(4.8, 0.36, 0.88, 0.04));
    const lintel = addOutlined(moonGate, lintelGeo, matBrickRed, outlineThin);
    lintel.position.y = 4.92;

    const topRoofGeo = track(createCurvedRoofGeometry(6.4, 2.2, 0.96, 0.52));
    const topRoof = addOutlined(moonGate, topRoofGeo, matIndigoGreen, outlineBold);
    topRoof.position.y = 5.1;

    archGroup.add(moonGate);
  }

  // ============================================================================
  // 6. ZONE 6 - NÚI BÌNH PHONG KHẮC GỖ & CỜ SỬ THI (at (62, -110))
  // ============================================================================
  {
    const peaks: { x: number; z: number; r: number; h: number; seed: number; mat: THREE.ShaderMaterial }[] = [
      { x: 62, z: -136.0, r: 12.2, h: 19.5, seed: 1.7, mat: matMountainIndigo },
      { x: 44.5, z: -130.0, r: 9.2, h: 14.5, seed: 3.9, mat: matIndigoGreen },
      { x: 79.5, z: -129.0, r: 9.6, h: 15.2, seed: 6.4, mat: matIndigoGreen },
    ];
    for (const pk of peaks) {
      const py = groundHeightAt(pk.x, pk.z);
      const peakGrp = buildSculptedSonThuyPeak(pk.r, pk.h, pk.seed, pk.mat, outlineBold, track, 0.62);
      peakGrp.position.set(pk.x, py, pk.z);
      archGroup.add(peakGrp);
    }

    // Tall War Banners (Cờ Đuôi Nheo Sử Thi) flanking Zone 6 plateau
    const spearGeo = track(new THREE.CylinderGeometry(0.07, 0.09, 7.2, 6));
    const bannerShape = new THREE.Shape();
    bannerShape.moveTo(0, 0);
    bannerShape.lineTo(2.4, 0.34);
    bannerShape.lineTo(1.9, 0.68);
    bannerShape.lineTo(2.5, 1.02);
    bannerShape.lineTo(0, 1.35);
    bannerShape.closePath();
    const bannerGeo = track(new THREE.ShapeGeometry(bannerShape, 4));

    const bannerSpots: [number, number][] = [
      [51.0, -116.5],
      [73.0, -116.5],
    ];
    for (const [bx, bz] of bannerSpots) {
      const by = groundHeightAt(bx, bz);
      const bGrp = new THREE.Group();
      bGrp.position.set(bx, by, bz);
      const spear = addOutlined(bGrp, spearGeo, matOchre, outlineThin);
      spear.position.y = 3.1;
      const cloth = new THREE.Mesh(bannerGeo, matFlagRedWind);
      cloth.position.set(0.05, 4.75, 0);
      attachInkOutline(cloth, outlineThin);
      bGrp.add(cloth);
      archGroup.add(bGrp);
    }
  }

  // ============================================================================
  // 7. MONUMENTAL OTHERWORLDLY SPECTACLE LANDMARKS (TEXTURE-WRAPPED 3D HERITAGE)
  // ============================================================================
    // A. Towering 15m Flanking Tam Quan Gilded Lacquer Lantern Columns at Zone 1 & Zone 2
    const grandPillarSpots: [number, number, number][] = [
      [-10.5, 108.0, 14.5],
      [10.5, 108.0, 14.5],
      [-12.5, 8.5, 13.0],
      [12.5, 8.5, 13.0],
      [-12.5, -14.5, 13.0],
      [12.5, -14.5, 13.0],
    ];
    const tallBaseGeo = track(new THREE.CylinderGeometry(1.1, 1.38, 1.2, 8));
    const tallShaftGeo = track(new THREE.CylinderGeometry(0.62, 0.78, 1.0, 16));
    const tallLanternGeo = track(new THREE.CylinderGeometry(0.95, 0.72, 1.85, 8));
    const tallCrownGeo = track(createCurvedRoofGeometry(3.4, 3.4, 1.25, 0.65));

    for (let i = 0; i < grandPillarSpots.length; i++) {
      const [px, pz, ph] = grandPillarSpots[i];
      const py = groundHeightAt(px, pz);
      const colGrp = new THREE.Group();
      colGrp.position.set(px, py, pz);

      const base = addOutlined(colGrp, tallBaseGeo, matPaperStone, outlineThin);
      base.position.y = 0.6;

      const shaft = addOutlined(colGrp, tallShaftGeo, matRoyalLacquerWrap, outlineThin);
      shaft.scale.set(1, ph - 3.6, 1);
      shaft.position.y = 1.2 + (ph - 3.6) * 0.5;

      const lantern = new THREE.Mesh(tallLanternGeo, matGlowingGold);
      lantern.position.y = ph - 1.5;
      colGrp.add(lantern);

      const cap = addOutlined(colGrp, tallCrownGeo, matRoofTile, outlineBold);
      cap.position.y = ph - 0.55;

      archGroup.add(colGrp);
    }

    // B. Towering 21m Nine-Tier Floating Golden Lotus Pagoda (Tháp Sen Cửu Phẩm) rising over Hồ Sen
    const lotusPagoda = new THREE.Group();
    lotusPagoda.name = 'ThapSenCuuPham';
    lotusPagoda.position.set(MOON_REFLECTION_CENTER.x, WATER_LEVEL + 0.15, MOON_REFLECTION_CENTER.y - 26.0);

    const lotusBaseGeo = track(new THREE.CylinderGeometry(5.8, 6.8, 1.4, 16));
    const lotusBase = addOutlined(lotusPagoda, lotusBaseGeo, matRoyalLacquerWrap, outlineBold);
    lotusBase.position.y = 0.7;

    for (let tier = 0; tier < 5; tier++) {
      const w = 7.4 - tier * 1.15;
      const tierY = 1.4 + tier * 3.4;
      const coreGeo = track(new THREE.CylinderGeometry(w * 0.36, w * 0.42, 2.75, 12));
      const core = addOutlined(
        lotusPagoda,
        coreGeo,
        tier % 2 === 0 ? matRoyalLacquerWrap : matVermilion,
        outlineThin,
      );
      core.position.y = tierY + 1.35;

      const glowRingGeo = track(new THREE.TorusGeometry(w * 0.44, 0.11, 8, 24));
      glowRingGeo.rotateX(Math.PI / 2);
      const glowRing = new THREE.Mesh(glowRingGeo, matGlowingGold);
      glowRing.position.y = tierY + 2.55;
      lotusPagoda.add(glowRing);

      const roofGeo = track(createCurvedRoofGeometry(w + 1.6, w + 1.6, 1.35, 0.85));
      const roof = addOutlined(lotusPagoda, roofGeo, matRoofTile, outlineBold);
      roof.position.y = tierY + 2.65;
    }

    const pagodaSpireGeo = track(new THREE.ConeGeometry(0.65, 4.2, 10));
    const pagodaSpire = addOutlined(lotusPagoda, pagodaSpireGeo, matMarigold, outlineBold);
    pagodaSpire.position.y = 20.6;
    archGroup.add(lotusPagoda);

    // C. Monumental 30m Sculpted Son Thuy Backdrop Ridge & Tripod Bronze Censers (Zone 5 & 6)
    const grandPeakGrp = buildSculptedSonThuyPeak(17.5, 31.0, 11.3, matMountainIndigo, outlineBold, track, 0.56);
    const gpy = groundHeightAt(62, -148);
    grandPeakGrp.position.set(62, gpy, -148);
    archGroup.add(grandPeakGrp);

    const brazierSpots: [number, number][] = [
      [48, -104],
      [76, -104],
      [-54, -106],
      [-78, -106],
    ];
    const matEmberFlame = track(
      new THREE.MeshBasicMaterial({ color: '#E85D2A', side: THREE.DoubleSide }),
    );
    const matGoldFlame = track(
      new THREE.MeshBasicMaterial({ color: '#FFCF5A', side: THREE.DoubleSide }),
    );
    const brazierFlames: THREE.Mesh[] = [];
    for (const [bx, bz] of brazierSpots) {
      const by = groundHeightAt(bx, bz);
      const { group: bGrp, flames } = buildBronzeIncenseBrazier(
        matRoyalLacquerWrap,
        matPaperStone,
        matGoldFlame,
        matEmberFlame,
        outlineThin,
        track,
      );
      bGrp.position.set(bx, by, bz);
      brazierFlames.push(...flames);
      archGroup.add(bGrp);
    }

    const update = (elapsed: number, delta: number) => {
      for (const l of animatedLanterns) {
        l.mesh.rotation.z = Math.sin(elapsed * 1.45 + l.phase) * 0.08;
        l.mesh.rotation.x = Math.cos(elapsed * 1.1 + l.phase) * 0.04;
      }

      for (let i = 0; i < brazierFlames.length; i++) {
        const f = brazierFlames[i];
        f.scale.y = 0.86 + Math.sin(elapsed * 7.2 + i * 1.7) * 0.18;
        f.scale.x = 0.92 + Math.cos(elapsed * 5.6 + i) * 0.1;
      }

      if (drumMeshGroup && drumPulse > 0.001) {
        drumPulse = Math.max(0, drumPulse - delta * 3.2);
        const s = 1 + Math.sin(drumPulse * Math.PI * 3) * 0.14 * drumPulse;
        drumMeshGroup.scale.set(s, 1 / Math.sqrt(s), s);
      } else if (drumMeshGroup) {
        drumMeshGroup.scale.set(1, 1, 1);
      }

      if (drumRingMesh && drumRingMat) {
        if (drumRingProgress < 1.0) {
          drumRingProgress = Math.min(1.0, drumRingProgress + delta * 1.15);
          const rScale = 1.0 + drumRingProgress * 6.5;
          drumRingMesh.scale.set(rScale, rScale, 1);
          drumRingMat.uniforms.uOpacity.value = (1 - drumRingProgress) * 0.85;
        } else {
          drumRingMat.uniforms.uOpacity.value = 0;
        }
      }
    };

    const dispose = () => {
      disposables.forEach((d) => d.dispose());
    };

  return {
    archGroup,
    interactiveProps,
    update,
    dispose,
  };
}
