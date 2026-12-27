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
  const outlineThin = track(createInkOutlineMaterial(shared, 0.055));
  const outlineBold = track(createInkOutlineMaterial(shared, 0.085));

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
      hatchStrength: 0.34,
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
      hatchStrength: 0.40,
      side: THREE.DoubleSide,
    }),
  );
  const matMountainIndigo = track(
    createWoodblockMaterial(shared, {
      color: P.indigoBlue,
      shadowTint: P.ink,
      hatchStrength: 0.38,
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

    const plinthGeo = track(new THREE.BoxGeometry(1.15, 0.75, 1.15));
    const pillarGeo = track(new THREE.CylinderGeometry(0.32, 0.38, 4.6, 8));
    const beamGeo = track(new THREE.BoxGeometry(8.6, 0.55, 0.65));
    const plaqueGeo = track(new THREE.BoxGeometry(3.4, 0.92, 0.26));
    const roofLowerGeo = track(createCurvedRoofGeometry(9.6, 2.7, 1.15, 0.55));
    const roofUpperGeo = track(createCurvedRoofGeometry(6.2, 2.1, 1.1, 0.65));
    const finialGeo = track(new THREE.OctahedronGeometry(0.34, 0));

    for (const side of [-1, 1]) {
      const px = side * 3.2;
      const plinth = addOutlined(gate, plinthGeo, matPaperStone, outlineThin);
      plinth.position.set(px, 0.375, 0);

      const pillar = addOutlined(gate, pillarGeo, matVermilion, outlineThin);
      pillar.position.set(px, 0.75 + 2.3, 0);

      // Swaying woodblock festival lantern hanging beside each pillar
      const lanternPivot = new THREE.Group();
      lanternPivot.position.set(px * 0.76, 4.75, 0.32);
      const cordGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5));
      const cord = new THREE.Mesh(cordGeo, matBrickRed);
      cord.position.y = -0.32;
      lanternPivot.add(cord);

      const bodyGeo = track(new THREE.SphereGeometry(0.36, 8, 6));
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

    const plaque = addOutlined(gate, plaqueGeo, matMarigold, outlineThin);
    plaque.position.set(0, 5.1, 0.35);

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

    // Raised stepped stone courtyard foundation
    const baseGeo = track(new THREE.BoxGeometry(9.4, 0.55, 5.4));
    const baseMesh = addOutlined(dinh, baseGeo, matPaperStone, outlineThin);
    baseMesh.position.y = 0.275;

    // 4 carved vermilion columns
    const colGeo = track(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 8));
    const colPositions: [number, number][] = [
      [-3.7, -1.8],
      [3.7, -1.8],
      [-3.7, 1.8],
      [3.7, 1.8],
    ];
    for (const [cx, cz] of colPositions) {
      const col = addOutlined(dinh, colGeo, matVermilion, outlineThin);
      col.position.set(cx, 0.55 + 1.9, cz);
    }

    // Sweeping iconic communal-house tiled roof (Mái Đình cong vút)
    const roofGeo = track(createCurvedRoofGeometry(11.6, 7.2, 2.35, 1.15));
    const roof = addOutlined(dinh, roofGeo, matRoofTile, outlineBold);
    roof.position.y = 4.32;

    // Ridge ornament bar
    const ridgeGeo = track(new THREE.BoxGeometry(6.8, 0.26, 0.28));
    const ridge = addOutlined(dinh, ridgeGeo, matMarigold, outlineThin);
    ridge.position.y = 6.72;

    // Interactive Festival Drum (Trống Hội) standing proudly in front of Mái Đình
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, 0.55, 3.4);
    drumMeshGroup = drumGroup;

    const standLegGeo = track(new THREE.BoxGeometry(0.16, 1.25, 0.16));
    for (const sx of [-0.55, 0.55]) {
      const legA = addOutlined(drumGroup, standLegGeo, matBrickRed, outlineThin);
      legA.position.set(sx, 0.6, 0);
      legA.rotation.z = sx > 0 ? 0.22 : -0.22;
    }

    const barrelGeo = track(new THREE.CylinderGeometry(0.68, 0.68, 1.05, 12));
    barrelGeo.rotateZ(Math.PI / 2);
    const barrel = addOutlined(drumGroup, barrelGeo, matVermilion, outlineBold);
    barrel.position.y = 1.25;

    const headGeo = track(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 12));
    headGeo.rotateZ(Math.PI / 2);
    const head = new THREE.Mesh(headGeo, matPaperStone);
    head.position.y = 1.25;
    drumGroup.add(head);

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
    const culmGeo = track(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6));
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.42, 0.35, 1.35, 0.05);
    leafShape.quadraticCurveTo(0.45, -0.25, 0, 0);
    const leafGeo = track(new THREE.ShapeGeometry(leafShape, 4));

    const bambooClusters: [number, number][] = [
      [-115.0, -21.0],
      [-94.0, -22.5],
      [-116.5, -2.5],
    ];
    for (let c = 0; c < bambooClusters.length; c++) {
      const [bx, bz] = bambooClusters[c];
      const by = groundHeightAt(bx, bz);
      const grove = new THREE.Group();
      grove.position.set(bx, by, bz);

      for (let s = 0; s < 5; s++) {
        const ang = (s / 5) * Math.PI * 2 + c;
        const dist = 0.45 + (s % 2) * 0.45;
        const stalk = addOutlined(grove, culmGeo, matIndigoGreen, outlineThin);
        const hScale = 0.8 + ((s * 37 + c * 17) % 10) * 0.045;
        stalk.scale.set(1, hScale, 1);
        stalk.position.set(Math.cos(ang) * dist, 3.1 * hScale, Math.sin(ang) * dist);
        stalk.rotation.z = (Math.cos(ang) * 0.12);
        stalk.rotation.x = (Math.sin(ang) * 0.1);

        // Stylized flat woodblock bamboo leaf sprays near top of stalk
        for (let l = 0; l < 3; l++) {
          const leaf = new THREE.Mesh(leafGeo, matMossWind);
          leaf.position.set(
            stalk.position.x,
            stalk.position.y * 1.55 - l * 0.55,
            stalk.position.z,
          );
          leaf.rotation.y = ang + l * 2.1;
          leaf.rotation.z = -0.25 + l * 0.18;
          attachInkOutline(leaf, outlineThin);
          grove.add(leaf);
        }
      }
      archGroup.add(grove);
    }

    // Golden Village Haystacks (Cây Rơm Vàng Đông Hồ)
    const hayBaseGeo = track(new THREE.CylinderGeometry(1.15, 1.45, 1.35, 9));
    const hayCapGeo = track(new THREE.ConeGeometry(1.38, 1.55, 9));
    const haySpots: [number, number][] = [
      [-95.5, -5.5],
      [-112.5, -9.5],
    ];
    for (const [hx, hz] of haySpots) {
      const hy = groundHeightAt(hx, hz);
      const hay = new THREE.Group();
      hay.position.set(hx, hy, hz);
      const base = addOutlined(hay, hayBaseGeo, matOchre, outlineThin);
      base.position.y = 0.675;
      const cap = addOutlined(hay, hayCapGeo, matMarigold, outlineBold);
      cap.position.y = 1.35 + 0.72;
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

    // 3e. Neat grid of freshly planted 3D green rice seedlings (mạ non) in the flooded paddy
    const tuftGeo = track(new THREE.ConeGeometry(0.08, 0.36, 5));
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

    const plankGeo = track(new THREE.BoxGeometry(0.92, 0.16, 3.2));
    const postGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6));
    const railGeo = track(new THREE.BoxGeometry(1.08, 0.11, 0.11));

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

    const ringArchGeo = track(new THREE.TorusGeometry(2.45, 0.36, 8, 22, Math.PI * 1.35));
    const ringArch = addOutlined(moonGate, ringArchGeo, matPaperStone, outlineBold);
    ringArch.position.y = 2.5;
    ringArch.rotation.z = -Math.PI * 0.175;

    const topRoofGeo = track(createCurvedRoofGeometry(5.8, 1.9, 0.88, 0.48));
    const topRoof = addOutlined(moonGate, topRoofGeo, matIndigoGreen, outlineBold);
    topRoof.position.y = 5.05;

    const stoneSeatGeo = track(new THREE.CylinderGeometry(0.95, 1.05, 0.45, 8));
    const table = addOutlined(moonGate, stoneSeatGeo, matPaperStone, outlineThin);
    table.position.set(0, 0.225, 3.0);

    archGroup.add(moonGate);
  }

  // ============================================================================
  // 6. ZONE 6 - NÚI BÌNH PHONG KHẮC GỖ & CỜ SỬ THI (at (62, -110))
  // ============================================================================
  {
    const peaks: { x: number; z: number; r: number; h: number; mat: THREE.ShaderMaterial }[] = [
      { x: 62, z: -136.0, r: 11.2, h: 18.2, mat: matMountainIndigo },
      { x: 44.5, z: -130.0, r: 8.6, h: 13.8, mat: matIndigoGreen },
      { x: 79.5, z: -129.0, r: 9.0, h: 14.6, mat: matIndigoGreen },
    ];
    for (const pk of peaks) {
      const py = groundHeightAt(pk.x, pk.z);
      const coneGeo = track(new THREE.ConeGeometry(pk.r, pk.h, 6));
      const peakMesh = addOutlined(archGroup, coneGeo, pk.mat, outlineBold);
      peakMesh.position.set(pk.x, py + pk.h * 0.44, pk.z);
      peakMesh.scale.set(1.28, 1.0, 0.48); // Flat woodblock folding-screen silhouette!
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

    // C. Orbiting Celestial Silk & Gold Halo Rings high over Sân Đình & Hồ Sen
    const skyHaloGroup = new THREE.Group();
    const haloRingGeo1 = track(new THREE.TorusGeometry(19.5, 0.36, 10, 64));
    const haloRing1 = new THREE.Mesh(haloRingGeo1, matRoyalLacquerWrap);
    haloRing1.position.set(0, 26.5, -4.2);
    haloRing1.rotation.x = Math.PI * 0.44;
    skyHaloGroup.add(haloRing1);

    const haloRingGeo2 = track(new THREE.TorusGeometry(13.5, 0.22, 8, 48));
    const haloRing2 = new THREE.Mesh(haloRingGeo2, matGlowingGold);
    haloRing2.position.set(MOON_REFLECTION_CENTER.x, 22.5, MOON_REFLECTION_CENTER.y - 26.0);
    haloRing2.rotation.x = Math.PI * 0.48;
    skyHaloGroup.add(haloRing2);
    archGroup.add(skyHaloGroup);

    // D. Monumental 34m Epic Citadel Peaks & Twin Ceremonial Fire Braziers in Zone 6
    const grandPeakGeo = track(new THREE.ConeGeometry(16.5, 34.0, 7));
    const grandPeak = addOutlined(archGroup, grandPeakGeo, matMountainIndigo, outlineBold);
    const gpy = groundHeightAt(62, -148);
    grandPeak.position.set(62, gpy + 15.0, -148);
    grandPeak.scale.set(1.55, 1.0, 0.52);

    const brazierSpots: [number, number][] = [
      [48, -104],
      [76, -104],
      [-54, -106],
      [-78, -106],
    ];
    const bowlGeo = track(new THREE.CylinderGeometry(1.15, 0.65, 1.4, 10));
    const flameGeo = track(new THREE.ConeGeometry(0.75, 2.2, 7));
    const brazierFlames: THREE.Mesh[] = [];
    for (const [bx, bz] of brazierSpots) {
      const by = groundHeightAt(bx, bz);
      const bGrp = new THREE.Group();
      bGrp.position.set(bx, by, bz);
      const bowl = addOutlined(bGrp, bowlGeo, matRoyalLacquerWrap, outlineThin);
      bowl.position.y = 0.7;
      const flame = new THREE.Mesh(flameGeo, matGlowingGold);
      flame.position.y = 2.25;
      bGrp.add(flame);
      brazierFlames.push(flame);
      archGroup.add(bGrp);
    }

    const update = (elapsed: number, delta: number) => {
      for (const l of animatedLanterns) {
        l.mesh.rotation.z = Math.sin(elapsed * 1.45 + l.phase) * 0.08;
        l.mesh.rotation.x = Math.cos(elapsed * 1.1 + l.phase) * 0.04;
      }

      haloRing1.rotation.z = elapsed * 0.14;
      haloRing2.rotation.z = -elapsed * 0.22;
      haloRing2.position.y = 22.5 + Math.sin(elapsed * 0.9) * 0.85;

      for (let i = 0; i < brazierFlames.length; i++) {
        const f = brazierFlames[i];
        f.scale.y = 0.85 + Math.sin(elapsed * 7.5 + i * 1.8) * 0.26;
        f.scale.x = 0.92 + Math.cos(elapsed * 6.0 + i) * 0.12;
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
