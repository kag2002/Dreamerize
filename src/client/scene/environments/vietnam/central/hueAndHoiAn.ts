import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from '../hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from '../mySonTayNguyenBuilder';
import {
  VietnamBuilderContext,
  clamp01,
  mulberry32,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createSteppedCorbelArchWallGeometry,
  createGableRoofGeometry,
  createBoatSaddleRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createChamTowerGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createSculptedDeityParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createChamReliefTympanumParts,
  createUAZ469JeepParts,
  createNhaMoFolkStatueParts,
  createUmbrellaPineParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createArtDecoReliefParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import {
  addBox,
  addCyl,
  addCone,
  addBatteredBox,
  createHeartGeometry,
  createHexCurvedRoofGeometry,
  createNhaRongGableWallsGeometry,
  colorizeForMerge,
  createVariableTubeGeometry,
  createShrubCardCluster,
  createNhaRongRoofSplitGeometries
} from './helpers';



export /**
 * 1. Quần thể Di tích Cố đô Huế — Ngọ Môn (-185, 42, facing East +X):
 *    True 1:1 57.8m U-shaped bastion (5.0m high, 18m wing arms), 3 central rectangular trabeated portals
 *    with crimson studded doors + 2 outer arched Dịch Môn, rear dragon staircases, Lầu Ngũ Phụng with
 *    open colonnaded wing pavilions exposing Đại Hồng Chung & Trống Sấm (Fixes Bug B2), chu_van balustrades,
 *    dragon-phoenix roof finials, NGỌ MÔN plaque, 9 Cửu Đỉnh urns, 8 Nguyễn Dynasty cannons, lotus-filled
 *    Thái Dịch moat, Tứ Trụ Nghi Môn with Nghê finials, and 42m Kỳ Đài flag tower.
 */
function buildHueImperialCitadel(
  ctx: VietnamBuilderContext,
  imperialGoldRoofMat: THREE.MeshStandardMaterial,
  animatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HueImperialCitadelComplex';

  const cx = -185;
  const cz = 52;
  const yBase = ctx.getHeight(cx, cz); // 1.55m
  // Local (-28, +48) -> world (-137, +80)
  ctx.exclusionCircles.push(
    { x: -185, z: 52, r: 46.0 },
    { x: -136, z: 52, r: 20.0 },
    { x: -137, z: 80, r: 16.0 }
  );

  // Local coordinates: +Z faces East (+X world), +X points North (-Z world); rotated +PI/2 around Y.
  const localToWorld = (lx: number, lz: number): [number, number] => [cx + lz, cz - lx];

  const stoneParts: THREE.BufferGeometry[] = [];
  const marbleParts: THREE.BufferGeometry[] = [];
  const brickParts: THREE.BufferGeometry[] = [];
  const batTrangParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const centralRoofParts: THREE.BufferGeometry[] = [];
  const jadeRoofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const cuuDinhParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const lotusLeafParts: THREE.BufferGeometry[] = [];
  const moatRubbleParts: THREE.BufferGeometry[] = [];
  const ceramicParts: THREE.BufferGeometry[] = [];
  const terracottaBalParts: THREE.BufferGeometry[] = [];
  const plasterArchParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];
  const lampGlobeParts: THREE.BufferGeometry[] = [];

  // 1. 57.8m wide U-shaped limestone-and-imperial-brick bastion (5.0m high, ~8° inward batter = 0.70m inset)
  const gateZ = -10.0;
  const rampartH = 5.0;
  const rampartDepth = 10.2;
  const batter = 0.70; // tan(8°) * 5.0m ≈ 0.70m

  // 3 central rectangular trabeated portals (Chính Môn, Tả/Hữu Giáp Môn) in dressed Thanh grey stone
  const centralPortals = [
    { x: 0.0, w: 9.6, openW: 4.5, openH: 3.95 },   // Chính Môn (rectangular trabeated)
    { x: -8.6, w: 7.6, openW: 3.1, openH: 3.35 },  // Tả Giáp Môn (rectangular trabeated)
    { x: 8.6, w: 7.6, openW: 3.1, openH: 3.35 }    // Hữu Giáp Môn (rectangular trabeated)
  ];

  for (let i = 0; i < centralPortals.length; i++) {
    const p = centralPortals[i];
    const pierW = Math.max(0.4, (p.w - p.openW) * 0.5);
    for (const side of [-1, 1]) {
      addBatteredBox(
        stoneParts,
        pierW,
        pierW,
        rampartDepth - batter,
        rampartDepth,
        rampartH,
        p.x + side * (p.openW * 0.5 + pierW * 0.5),
        rampartH * 0.5,
        gateZ
      );
      // Carved granite door jamb stone moldings
      addBox(
        marbleParts,
        0.26,
        p.openH,
        0.42,
        p.x + side * (p.openW * 0.5 + 0.08),
        p.openH * 0.5,
        gateZ + rampartDepth * 0.5 - 0.14
      );
    }
    const lintelH = Math.max(0.5, rampartH - p.openH);
    addBatteredBox(
      stoneParts,
      p.openW + 0.16,
      p.openW + 0.16,
      rampartDepth - batter,
      rampartDepth - batter * 0.72,
      lintelH,
      p.x,
      p.openH + lintelH * 0.5,
      gateZ
    );
    // Heavy rectangular stone lintel header molding
    addBox(
      marbleParts,
      p.openW + 0.65,
      0.32,
      0.44,
      p.x,
      p.openH + 0.16,
      gateZ + rampartDepth * 0.5 - 0.24
    );

    // FIX NM-03: Open recessed crimson gate leaves folded cleanly inward against portal jambs so visitors see & pass into Imperial City!
    const doorDepth = rampartDepth * 0.36;
    addBox(voidParts, p.openW * 0.94, p.openH * 0.94, doorDepth, p.x, p.openH * 0.47, gateZ - 1.25);
    const leafW = p.openW * 0.42;
    const leafH = p.openH * 0.92;
    const doorZ = gateZ + 0.10;
    for (const side of [-1, 1]) {
      // Fold each door leaf open 72° inward against the side reveal (no solid wall blocking the passageway!)
      const lx = p.x + side * (p.openW * 0.44);
      const rotOpen = side * 1.22;
      addBox(crimsonParts, leafW, leafH, 0.24, lx, leafH * 0.5, doorZ - 0.55, rotOpen);
      addBox(goldParts, leafW * 0.92, 0.13, 0.28, lx, leafH * 0.78, doorZ - 0.55, rotOpen);
      addBox(goldParts, leafW * 0.92, 0.13, 0.28, lx, leafH * 0.24, doorZ - 0.55, rotOpen);
    }

    // Grounded foundation apron under every central stone pier section
    const [wx, wz] = localToWorld(p.x, gateZ);
    const localSink = Math.max(1.2, yBase - ctx.getHeight(wx, wz) + 1.5);
    addBox(stoneParts, p.w + 0.25, localSink, rampartDepth + 0.8, p.x, -localSink * 0.5 + 0.08, gateZ);
  }

  // Outer shoulder bastions linking central stone section (±12.4m) to outer U-edge (±28.9m -> total 57.8m width)
  // Built in weathered imperial brick with ~8° inward batter
  for (const side of [-1, 1]) {
    const shW = 16.5;
    const shX = side * (12.4 + shW * 0.5); // ±20.65
    const [wx, wz] = localToWorld(shX, gateZ);
    const sink = Math.max(1.2, yBase - ctx.getHeight(wx, wz) + 1.5);
    addBox(stoneParts, shW + 0.2, sink, rampartDepth + 0.6, shX, -sink * 0.5 + 0.08, gateZ);
    addBatteredBox(
      brickParts,
      shW - batter * 0.5,
      shW,
      rampartDepth - batter,
      rampartDepth,
      rampartH,
      shX - side * (batter * 0.25),
      rampartH * 0.5,
      gateZ
    );
  }

  // Forward-wrapping U-shaped wing bastions (18m projecting arms from z = -4.9 to +13.1) in weathered imperial brick
  // with ~8° inward batter, relocated perpendicular arched Tả/Hữu Dịch Môn on INNER side faces,
  // zero invented merlons, and circular white-framed Chữ Thọ ventilation medallions on front faces!
  for (const side of [-1, 1]) {
    const wingX = side * 23.4;
    const wingW = 11.0; // outer face at ±28.9m, inner face at ±17.9m
    const wingLen = 18.0;
    const wingZStart = gateZ + rampartDepth * 0.5; // -4.9
    const wingZ = wingZStart + wingLen * 0.5; // +4.1
    const [wxF, wzF] = localToWorld(wingX, wingZ + 4.5);
    const [wxB, wzB] = localToWorld(wingX, wingZ - 4.5);
    const minGround = Math.min(ctx.getHeight(wxF, wzF), ctx.getHeight(wxB, wzB), yBase);
    const sink = Math.max(1.2, yBase - minGround + 1.5);

    // Grounded stone plinth apron under entire U-wing
    addBox(stoneParts, wingW + 0.4, sink, wingLen + 0.4, wingX, -sink * 0.5 + 0.08, wingZ);

    // Relocated perpendicular arched Tả/Hữu Dịch Môn at z = -1.2 on the INNER face (x = ±17.9, facing ∓X)
    const dichZ = wingZStart + 3.7; // -1.2 (right at inner U-elbow, perpendicular 90° to Chính Môn!)
    const dichSpan = 6.2; // z in [-4.3 .. +1.9]
    const dichOpenW = 2.5;
    const dichOpenH = 2.95;
    const dichSpringY = dichOpenH - dichOpenW * 0.5; // 1.70m

    // Outer solid battered brick core of U-wing behind the inner arched portal recess (x = ±19.8..±28.9)
    const coreW = wingW - 2.2;
    const coreX = side * (17.9 + 2.2 + coreW * 0.5);
    addBatteredBox(
      brickParts,
      coreW - batter * 0.6,
      coreW,
      wingLen - batter * 0.6,
      wingLen,
      rampartH,
      coreX - side * (batter * 0.25),
      rampartH * 0.5,
      wingZ - batter * 0.25
    );

    // Forward inner brick cheek (z = +1.9 .. +13.1, length = 11.2m) battered cleanly
    const fwdLen = wingZStart + wingLen - (dichZ + dichSpan * 0.5); // 11.2m
    const fwdZ = dichZ + dichSpan * 0.5 + fwdLen * 0.5;
    addBatteredBox(
      brickParts,
      2.2,
      2.4,
      fwdLen - batter * 0.5,
      fwdLen,
      rampartH,
      side * 19.1,
      rampartH * 0.5,
      fwdZ - batter * 0.22
    );

    // Arched Tả/Hữu Dịch Môn inner-wing portal wall facing perpendicular 90° into the central U-forecourt
    const dichArchWall = createArchedWallGeometry(dichSpan, rampartH, 2.2, dichOpenW, dichOpenH);
    dichArchWall.rotateY(side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    dichArchWall.translate(side * 19.0, 0, dichZ);
    brickParts.push(dichArchWall);

    // Prominent pale-white plastered semicircular architrave & pilasters framing Tả/Hữu Dịch Môn (Photo 2 left wing!)
    const archFrameShape = new THREE.Shape();
    const afOuter = dichOpenW * 0.5 + 0.52;
    const afInner = dichOpenW * 0.5 + 0.02;
    archFrameShape.moveTo(-afOuter, 0);
    archFrameShape.lineTo(-afOuter, dichSpringY);
    archFrameShape.absarc(0, dichSpringY, afOuter, Math.PI, 0, true);
    archFrameShape.lineTo(afOuter, 0);
    archFrameShape.lineTo(afInner, 0);
    archFrameShape.lineTo(afInner, dichSpringY);
    archFrameShape.absarc(0, dichSpringY, afInner, 0, Math.PI, false);
    archFrameShape.lineTo(-afInner, 0);
    archFrameShape.closePath();
    const archFrame = new THREE.ExtrudeGeometry(archFrameShape, { depth: 0.24, bevelEnabled: false, curveSegments: 14 });
    archFrame.rotateY(side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    archFrame.translate(side * 17.88, 0, dichZ);
    plasterArchParts.push(archFrame);

    // Deep dark shadowed arched tunnel void behind Dịch Môn + recessed open doors
    addBox(voidParts, 1.85, dichOpenH * 0.94, dichOpenW * 0.96, side * 19.8, dichOpenH * 0.47, dichZ);
    const dLeafW = dichOpenW * 0.42;
    const dLeafH = dichSpringY - 0.04;
    const dDoorX = side * 19.65;
    for (const dSide of [-1, 1]) {
      const dz = dichZ + dSide * (dichOpenW * 0.42);
      addBox(crimsonParts, 0.22, dLeafH, dLeafW, dDoorX, dLeafH * 0.5, dz, dSide * 1.15);
    }

    // Stepped 3-tier weathered Huế bastion cornice + projecting stone base plinth (`chân tường đá`) wrapping the U-wings — NM-15, NM-27!
    addBox(brickParts, wingW - batter + 0.2, 0.36, wingLen - batter + 0.2, wingX - side * 0.1, rampartH + 0.18, wingZ - 0.2);
    addBox(stoneParts, wingW - batter + 0.56, 0.26, wingLen - batter + 0.56, wingX - side * 0.1, rampartH + 0.48, wingZ - 0.2);
    addBox(stoneParts, wingW + 0.44, 0.44, wingLen + 0.44, wingX, 0.72, wingZ);
    // Stone impost blocks & carved keystone on Tả/Hữu Dịch Môn semicircular archivolts — NM-16!
    addBox(stoneParts, 0.36, 0.24, 0.46, side * 17.84, dichSpringY, dichZ - afOuter + 0.22);
    addBox(stoneParts, 0.36, 0.24, 0.46, side * 17.84, dichSpringY, dichZ + afOuter - 0.22);
    addBox(stoneParts, 0.36, 0.42, 0.34, side * 17.84, dichSpringY + afOuter - 0.12, dichZ);
  }

  // Main bastion 3-step cornice + projecting stone base plinth + stepped carved stone frame around "門   午" plaque (NM-12, NM-15, NM-27)
  addBox(brickParts, 57.4, 0.36, rampartDepth - batter + 0.25, 0, rampartH + 0.18, gateZ);
  addBox(stoneParts, 57.9, 0.26, rampartDepth - batter + 0.62, 0, rampartH + 0.48, gateZ);
  addBox(stoneParts, 58.2, 0.44, rampartDepth + 0.44, 0, 0.72, gateZ);

  // Stepped carved weathered stone surround framing "門   午" royal plaque (NM-12!)
  addBox(stoneParts, 3.62, 1.18, 0.28, 0, 5.02, gateZ + (rampartDepth - batter) * 0.5 + 0.08);
  const ngoMonPlaque = createSignagePlaqueMesh(
    {
      text: '門   午',
      subText: '',
      style: 'royal',
      width: 3.18,
      height: 0.88,
      depth: 0.16,
      motifSeed: 1833
    },
    ctx
  );
  ngoMonPlaque.position.set(0, 5.02, gateZ + (rampartDepth - batter) * 0.5 + 0.16);
  group.add(ngoMonPlaque);

  // Ceremonial aged patinated Thanh stone forecourt paving FLUSH with flat bridge deck (NO blinding white central stripe — NM-21!)
  addBox(stoneParts, 72.0, 0.90, 29.0, 0, 0.09, 6.2);
  addBox(stoneParts, 16.0, 0.12, 26.0, 0, 0.50, 6.5);
  addBox(batTrangParts, 4.4, 0.18, 22.0, 14.8, 0.08, -32.0);

  // 2. Lầu Ngũ Phụng (2-Story Five Phoenixes Pavilion) atop the 5.0m bastion (deckY = 5.62m)
  const deckY = rampartH + 0.62;

  // Rear Stone Dragon Staircases behind the U-wings allowing visitors to climb onto Lầu Ngũ Phụng deck
  const rearWallZ = gateZ - rampartDepth * 0.5; // -15.1
  const stairLen = 9.4;
  const stairW = 4.2;
  for (const side of [-1, 1]) {
    const sx = side * 21.8;
    const zBot = rearWallZ - stairLen;
    const zTop = rearWallZ;
    const numSteps = 14;
    for (let st = 0; st < numSteps; st++) {
      const frac = (st + 0.5) / numSteps;
      const stepH = deckY * ((st + 1) / numSteps);
      const sz = THREE.MathUtils.lerp(zBot, zTop, frac);
      addBox(stoneParts, stairW, stepH + 0.6, stairLen / numSteps + 0.12, sx, (stepH - 0.6) * 0.5, sz);
    }
    for (const bxOff of [-stairW * 0.5 - 0.25, stairW * 0.5 + 0.25]) {
      marbleParts.push(
        ...createCarvedDragonBalustradeParts(sx + bxOff, 0.0, zBot - 0.3, sx + bxOff, deckY, zTop, 0.95)
      );
    }
  }

  // Dense Weathered Terracotta-Brick Pierced Lattice (`Gạch Hoa Chanh`, 2×4 grid) + Aged Dark Stone Piers (NM-11!)
  const forecourtEdgeZ = gateZ + (rampartDepth - batter) * 0.5 - 0.15;
  terracottaBalParts.push(
    ...createPiercedBalustradeParts(-17.8, forecourtEdgeZ, 17.8, forecourtEdgeZ, deckY, 0.96, 'hue_terracotta_lattice')
  );
  for (const side of [-1, 1]) {
    terracottaBalParts.push(
      ...createPiercedBalustradeParts(
        side * 18.1,
        forecourtEdgeZ,
        side * 18.1,
        gateZ + rampartDepth * 0.5 + 17.3,
        deckY,
        0.96,
        'hue_terracotta_lattice'
      ),
      ...createPiercedBalustradeParts(
        side * 18.1,
        gateZ + rampartDepth * 0.5 + 17.3,
        side * 28.0,
        gateZ + rampartDepth * 0.5 + 17.3,
        deckY,
        0.96,
        'hue_terracotta_lattice'
      ),
      ...createPiercedBalustradeParts(
        side * 28.2,
        gateZ - 4.0,
        side * 28.2,
        gateZ + rampartDepth * 0.5 + 17.3,
        deckY,
        0.96,
        'hue_terracotta_lattice'
      )
    );
    // Aged weathered stone square balustrade corner/bay piers (NO stark bright white blocks! NM-11)
    for (const pz of [-4.6, 1.5, 7.2, 12.6]) {
      addBox(stoneParts, 0.48, 1.10, 0.48, side * 28.2, deckY + 0.55, pz);
      addBox(stoneParts, 0.48, 1.10, 0.48, side * 18.1, deckY + 0.55, pz);
    }
  }

  // Continuous U-shaped Tier-1 Eaves Gallery Platform + Open Wooden Louvered Doorways (*cửa bức bàn / lá sách*)
  addBox(marbleParts, 55.2, 0.42, 9.6, 0, deckY + 0.21, gateZ);
  for (const side of [-1, 1]) {
    addBox(marbleParts, 9.4, 0.42, 17.4, side * 23.3, deckY + 0.21, gateZ + 13.4);
  }
  const hallFloorY = deckY + 0.42;

  // Story 1 Central Hall: open wooden louvered doorways & crimson colonnade (NO solid closed red wall!)
  addBox(crimsonParts, 23.6, 0.55, 6.2, 0, hallFloorY + 3.82, gateZ); // continuous overhead lintel transom
  addBox(crimsonParts, 23.6, 4.05, 0.26, 0, hallFloorY + 2.02, gateZ - 2.95); // rear wall
  for (let bay = -3; bay <= 3; bay++) {
    const bx = bay * 3.2;
    const isCenter = bay === 0;
    const openW = isCenter ? 2.65 : 2.15;
    addBox(voidParts, openW, 3.35, 0.16, bx, hallFloorY + 1.68, gateZ + 2.85);
    // Open louvered wooden panel leaves folded slightly back flanking each doorway
    for (const s of [-1, 1]) {
      addBox(woodParts, 0.48, 3.25, 0.12, bx + s * (openW * 0.5 + 0.18), hallFloorY + 1.62, gateZ + 2.95, s * 0.35);
      // Louver slats on upper half of door leaf
      addBox(crimsonParts, 0.42, 1.15, 0.15, bx + s * (openW * 0.5 + 0.18), hallFloorY + 0.65, gateZ + 2.95, s * 0.35);
    }
  }
  for (let ix = -5; ix <= 5; ix++) {
    const px = ix * 2.52;
    for (const pz of [gateZ - 4.3, gateZ + 4.3]) {
      addCyl(crimsonParts, 0.20, 0.24, 4.1, 8, px, hallFloorY + 2.05, pz);
    }
  }

  // Story 1 Continuous U-Wing Colonnaded Galleries — slender crimson-mahogany pillars on stone bases + carved `con sơn` brackets (ZERO grey void cube! NM-09, NM-10, NM-28!)
  const addHueColWithBaseAndBracket = (px: number, y0: number, pz: number, colH: number) => {
    addBox(stoneParts, 0.44, 0.24, 0.44, px, y0 + 0.12, pz);
    addCyl(crimsonParts, 0.155, 0.175, colH, 8, px, y0 + 0.24 + colH * 0.5, pz);
    addBox(crimsonParts, 0.56, 0.14, 0.56, px, y0 + 0.24 + colH - 0.10, pz);
    addBox(woodParts, 0.74, 0.11, 0.22, px, y0 + 0.24 + colH - 0.22, pz);
  };

  for (const side of [-1, 1]) {
    for (const px of [side * 15.6, side * 19.0, side * 22.8, side * 26.8]) {
      for (const pz of [gateZ - 4.1, gateZ + 4.1]) {
        addHueColWithBaseAndBracket(px, hallFloorY, pz, 3.65);
      }
    }
    addBox(crimsonParts, 14.0, 0.40, 5.2, side * 20.0, hallFloorY + 3.68, gateZ);
    addBox(voidParts, 13.4, 3.50, 0.24, side * 20.0, hallFloorY + 1.78, gateZ - 1.4);
    for (const pz of [-3.4, -0.6, 2.2, 5.0, 7.8, 10.6, 12.6]) {
      for (const px of [side * 19.2, side * 27.4]) {
        addHueColWithBaseAndBracket(px, hallFloorY, pz, 3.65);
      }
      // Overhead transverse timber tie-beams connecting outer gallery columns (replaces giant grey cube! NM-09)
      addBox(crimsonParts, 8.2, 0.24, 0.24, side * 23.3, hallFloorY + 3.52, pz);
    }
    for (const px of [side * 21.2, side * 23.3, side * 25.4]) {
      addHueColWithBaseAndBracket(px, hallFloorY, 12.6, 3.65);
    }
    // Recessed dark-crimson paneled interior screen wall + dark rear shadow (ZERO giant flat grey block! NM-09!)
    addBox(crimsonParts, 0.26, 3.65, 15.6, side * 25.8, hallFloorY + 1.82, gateZ + 13.4);
    addBox(crimsonParts, 7.6, 0.40, 16.0, side * 23.3, hallFloorY + 3.68, gateZ + 13.4);
    for (const pz of [-1.2, 2.8, 6.8, 10.6]) {
      addBox(crimsonParts, 0.16, 3.2, 1.9, side * 21.8, hallFloorY + 1.60, pz);
    }
  }

  // Exact grounded concave hip-ridge generator matching updated createHueImperialHipRoofGeometry (1.38 pitch, 1.10 upturn — ZERO skinny tusks! NM-04, NM-06!)
  const addFlushHipRidges = (
    rx: number,
    y0: number,
    rz: number,
    baseW: number,
    baseD: number,
    topW: number,
    topD: number,
    h: number,
    flare: number,
    tubeR = 0.13,
    finialScale = 1.0
  ) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        const samples = 9;
        for (let k = 0; k <= samples; k++) {
          const r = k / samples;
          const w = THREE.MathUtils.lerp(topW, baseW, r);
          const d = THREE.MathUtils.lerp(topD, baseD, r);
          const concave = Math.pow(1.0 - r, 1.38);
          const upturn = flare * Math.pow(r, 2.55) * 1.10;
          const py = y0 + concave * h + upturn + 0.08;
          pts.push(new THREE.Vector3(rx + sx * w * 0.5, py, rz + sz * d * 0.5));
        }
        const hipCurve = new THREE.CatmullRomCurve3(pts);
        ceramicParts.push(new THREE.TubeGeometry(hipCurve, 6, tubeR, 4, false));
        const tip = pts[pts.length - 1];
        const volute = new THREE.TorusGeometry(0.20 * finialScale, 0.075 * finialScale, 4, 6, Math.PI * 1.45);
        volute.rotateY(Math.atan2(sx, sz));
        volute.translate(tip.x + sx * 0.08 * finialScale, tip.y + 0.16 * finialScale, tip.z + sz * 0.08 * finialScale);
        ceramicParts.push(volute);
        for (const cIdx of [3, 6]) {
          const cp = pts[cIdx];
          const conXo = new THREE.BoxGeometry(0.20 * finialScale, 0.28 * finialScale, 0.22 * finialScale);
          conXo.translate(cp.x, cp.y + 0.14 * finialScale, cp.z);
          ceramicParts.push(conXo);
        }
      }
    }
  };

  // Tier-1 Continuous U-Shaped Eaves Roofs — grounded Huế eaveFlare (0.20–0.24) + recessed soffits strictly INSIDE column perimeter (ZERO stretched grey slabs! NM-01, NM-04!)
  const cRoof1 = createHueImperialHipRoofGeometry(28.0, 12.2, 17.6, 6.8, 2.75, 0.24, 10, 7);
  cRoof1.translate(0, hallFloorY + 3.92, gateZ);
  centralRoofParts.push(cRoof1);
  addBox(woodParts, 23.2, 0.20, 7.6, 0, hallFloorY + 3.88, gateZ);

  for (const side of [-1, 1]) {
    const bwRoof1 = createHueImperialHipRoofGeometry(15.6, 10.6, 11.8, 6.4, 2.35, 0.20, 8, 6);
    bwRoof1.translate(side * 20.8, hallFloorY + 3.76, gateZ);
    jadeRoofParts.push(bwRoof1);
    addBox(woodParts, 11.6, 0.20, 6.8, side * 20.8, hallFloorY + 3.74, gateZ);

    const armRoof1 = createHueImperialHipRoofGeometry(10.8, 18.2, 6.2, 13.8, 2.50, 0.22, 8, 6);
    armRoof1.translate(side * 23.3, hallFloorY + 3.76, 3.9);
    jadeRoofParts.push(armRoof1);
    addBox(woodParts, 7.2, 0.20, 14.4, side * 23.3, hallFloorY + 3.74, 3.9);
    addFlushHipRidges(side * 23.3, hallFloorY + 3.76, 3.9, 10.8, 18.2, 6.2, 13.8, 2.50, 0.22, 0.12, 0.88);
  }

  // Enamel *Nhất Thi Nhất Họa* frieze (Cổ diêm Pháp lam) mounted cleanly between Tier-1 roof & Tier-2 eaves
  const upperFloorY = hallFloorY + 5.15;
  for (const fz of [gateZ + 3.45, gateZ - 3.45]) {
    const rotY = fz > gateZ ? 0 : Math.PI;
    for (const fx of [-4.2, 4.2]) {
      const frieze = createSignagePlaqueMesh(
        {
          text: '',
          style: 'nhat_thi_nhat_hoa',
          width: 7.6,
          height: 0.72,
          depth: 0.14,
          motifSeed: 1833 + Math.round(fx * 10 + fz)
        },
        ctx
      );
      frieze.position.set(fx, upperFloorY + 2.92, fz);
      frieze.rotation.y = rotY;
      group.add(frieze);
    }
  }

  // Story 2 Central Royal Hall (Pavilion #1 of 9 — Hoàng Lưu Ly)
  addBox(crimsonParts, 16.0, 0.24, 6.8, 0, upperFloorY + 0.12, gateZ);
  addBox(crimsonParts, 15.6, 3.25, 0.24, 0, upperFloorY + 1.72, gateZ - 2.8);
  addBox(crimsonParts, 15.8, 0.22, 6.6, 0, upperFloorY + 3.35, gateZ);

  jadeRoofParts.push(
    ...createPiercedBalustradeParts(-7.6, gateZ + 3.2, -2.0, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van'),
    ...createPiercedBalustradeParts(2.0, gateZ + 3.2, 7.6, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van'),
    ...createPiercedBalustradeParts(-7.6, gateZ - 2.8, -7.6, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van'),
    ...createPiercedBalustradeParts(7.6, gateZ - 2.8, 7.6, gateZ + 3.2, upperFloorY + 0.22, 0.88, 'chu_van')
  );

  // Imperial Dragon Throne Dais (*Ngai Vàng Lầu Ngũ Phụng*) + Twin Imperial Parasols (*Tàn lọng hoàng đế*)
  addBox(crimsonParts, 2.4, 0.35, 2.4, 0, upperFloorY + 0.22, gateZ);
  addBox(goldParts, 2.0, 0.15, 2.0, 0, upperFloorY + 0.46, gateZ);
  addBox(goldParts, 0.95, 0.75, 0.85, 0, upperFloorY + 0.92, gateZ - 0.2);
  addBox(crimsonParts, 0.88, 0.12, 0.80, 0, upperFloorY + 0.96, gateZ - 0.2);
  addBox(goldParts, 0.95, 0.95, 0.15, 0, upperFloorY + 1.44, gateZ - 0.55);
  for (const px of [-1.55, 1.55]) {
    addCyl(crimsonParts, 0.035, 0.035, 2.45, 6, px, upperFloorY + 1.32, gateZ - 0.35);
    addCone(goldParts, 0.72, 0.45, 8, px, upperFloorY + 2.56, gateZ - 0.35);
    addCyl(goldParts, 0.06, 0.08, 0.24, 6, px, upperFloorY + 2.88, gateZ - 0.35);
  }

  for (let ix = -3; ix <= 3; ix++) {
    if (ix === 0) continue;
    const px = ix * 2.45;
    for (const pz of [gateZ - 3.3, gateZ + 3.3]) {
      addCyl(crimsonParts, 0.18, 0.21, 3.4, 8, px, upperFloorY + 1.7, pz);
    }
  }

  // Pavilion #1 Tier-2 Roof (MASSIVE BROAD Fiery Imperial Golden-Orange Hoàng Lưu Ly + Grounded Huế Eave Curves! NM-01, NM-02, NM-04!)
  const cRoof2H = 4.25;
  const cRoof2 = createHueImperialHipRoofGeometry(21.6, 10.4, 11.4, 1.4, cRoof2H, 0.28, 14, 10);
  cRoof2.translate(0, upperFloorY + 3.35, gateZ);
  centralRoofParts.push(cRoof2);

  addBox(ceramicParts, 11.6, 0.36, 0.44, 0, upperFloorY + 3.35 + cRoof2H + 0.04, gateZ);
  addBox(goldParts, 11.4, 0.12, 0.48, 0, upperFloorY + 3.35 + cRoof2H + 0.24, gateZ);
  addBox(woodParts, 15.4, 0.22, 6.2, 0, upperFloorY + 3.32, gateZ);
  addFlushHipRidges(0, upperFloorY + 3.35, gateZ, 21.6, 10.4, 11.4, 1.4, cRoof2H, 0.28, 0.14, 1.05);
  const centralFinials = createRoofFinialSetParts(0, upperFloorY + 3.35 + cRoof2H + 0.16, gateZ, 11.4, 0, 1.32, true);
  ceramicParts.push(...centralFinials.mainParts);
  goldParts.push(...centralFinials.goldParts);

  // Pavilions #2–#9: Tighter Monumental Interlocking 9-Roof Cascade (`Trùng Thiềm Điệp Ốc`, compact Tier-2 height, louvers & ZERO protruding grey ceiling slabs! NM-01, NM-04, NM-07, NM-08!)
  const wingPavSpecs = [
    { x: -13.2, z: gateZ, w: 7.2, d: 6.8, roofW: 9.4, roofD: 8.6, role: 'inner' as const, yOff: 0.05 },
    { x: 13.2, z: gateZ, w: 7.2, d: 6.8, roofW: 9.4, roofD: 8.6, role: 'inner' as const, yOff: 0.05 },
    { x: -22.8, z: gateZ, w: 7.8, d: 7.2, roofW: 10.2, roofD: 9.2, role: 'bell' as const, yOff: 0.22 },
    { x: 22.8, z: gateZ, w: 7.8, d: 7.2, roofW: 10.2, roofD: 9.2, role: 'drum' as const, yOff: 0.22 },
    { x: -23.3, z: -0.6, w: 7.2, d: 6.6, roofW: 9.6, roofD: 8.8, role: 'wing' as const, yOff: -0.05 },
    { x: 23.3, z: -0.6, w: 7.2, d: 6.6, roofW: 9.6, roofD: 8.8, role: 'wing' as const, yOff: -0.05 },
    { x: -23.3, z: 8.4, w: 7.6, d: 7.2, roofW: 10.2, roofD: 9.4, role: 'wing' as const, yOff: 0.16 },
    { x: 23.3, z: 8.4, w: 7.6, d: 7.2, roofW: 10.2, roofD: 9.4, role: 'wing' as const, yOff: 0.16 }
  ];

  for (const wp of wingPavSpecs) {
    const wUpperY = hallFloorY + 4.65 + wp.yOff;
    const uW = wp.w * 0.84;
    const uD = wp.d * 0.84;
    const uColH = wp.role === 'bell' || wp.role === 'drum' ? 2.55 : 2.30;
    addBox(crimsonParts, uW + 0.25, 0.24, uD + 0.25, wp.x, wUpperY + 0.12, wp.z);

    // Recessed dark-crimson multi-bay louvered shutters (`Cửa Lá Sách`) + subtle dark frieze (NO garish flat yellow stripe! NM-08!)
    if (wp.role !== 'bell' && wp.role !== 'drum') {
      addBox(voidParts, uW * 0.80, uColH * 0.86, uD * 0.80, wp.x, wUpperY + 0.24 + uColH * 0.43, wp.z);
      for (let lv = 0; lv < 5; lv++) {
        const ly = wUpperY + 0.62 + lv * 0.34;
        addBox(crimsonParts, uW * 0.86, 0.08, uD * 0.86, wp.x, ly, wp.z);
      }
      addBox(crimsonParts, uW * 0.88, 0.34, uD * 0.88, wp.x, wUpperY + 0.24 + uColH - 0.18, wp.z);
    }

    const hx = uW * 0.46;
    const hz = uD * 0.46;
    for (const ox of [-hx, 0, hx]) {
      for (const oz of [-hz, hz]) {
        addCyl(crimsonParts, 0.13, 0.16, uColH, 8, wp.x + ox, wUpperY + 0.24 + uColH * 0.5, wp.z + oz);
      }
    }
    for (const ox of [-hx, hx]) {
      addCyl(crimsonParts, 0.13, 0.16, uColH, 8, wp.x + ox, wUpperY + 0.24 + uColH * 0.5, wp.z);
    }
    // Ceiling cap STRICTLY inside column footprint so ZERO grey wood slab pokes under eaves! (NM-01!)
    addBox(crimsonParts, uW + 0.1, 0.20, uD + 0.1, wp.x, wUpperY + 0.20 + uColH, wp.z);

    const balY = wUpperY + 0.24;
    terracottaBalParts.push(
      ...createPiercedBalustradeParts(wp.x - hx, wp.z + hz, wp.x + hx, wp.z + hz, balY, 0.72, 'chu_van'),
      ...createPiercedBalustradeParts(wp.x - hx, wp.z - hz, wp.x + hx, wp.z - hz, balY, 0.72, 'chu_van'),
      ...createPiercedBalustradeParts(wp.x - hx, wp.z - hz, wp.x - hx, wp.z + hz, balY, 0.72, 'chu_van'),
      ...createPiercedBalustradeParts(wp.x + hx, wp.z - hz, wp.x + hx, wp.z + hz, balY, 0.72, 'chu_van')
    );

    if (wp.role === 'bell') {
      addCyl(crimsonParts, 0.10, 0.12, 2.15, 8, wp.x - 1.1, balY + 1.08, wp.z);
      addCyl(crimsonParts, 0.10, 0.12, 2.15, 8, wp.x + 1.1, balY + 1.08, wp.z);
      addBox(crimsonParts, 2.55, 0.20, 0.24, wp.x, balY + 2.15, wp.z);
      bronzeParts.push(...createBronzeBellParts(wp.x, balY + 0.72, wp.z, 1.1));
    } else if (wp.role === 'drum') {
      addCyl(crimsonParts, 0.10, 0.12, 1.35, 8, wp.x - 0.9, balY + 0.68, wp.z);
      addCyl(crimsonParts, 0.10, 0.12, 1.35, 8, wp.x + 0.9, balY + 0.68, wp.z);
      addBox(crimsonParts, 2.05, 0.18, 0.22, wp.x, balY + 0.72, wp.z);
      addCyl(woodParts, 0.72, 0.72, 1.36, 8, wp.x, balY + 1.38, wp.z, Math.PI * 0.5, 0);
      addCyl(marbleParts, 0.66, 0.66, 0.08, 8, wp.x, balY + 1.38, wp.z - 0.68, Math.PI * 0.5, 0);
      addCyl(marbleParts, 0.66, 0.66, 0.08, 8, wp.x, balY + 1.38, wp.z + 0.68, Math.PI * 0.5, 0);
      addCyl(goldParts, 0.74, 0.74, 0.10, 8, wp.x, balY + 1.38, wp.z - 0.62, Math.PI * 0.5, 0);
      addCyl(goldParts, 0.74, 0.74, 0.10, 8, wp.x, balY + 1.38, wp.z + 0.62, Math.PI * 0.5, 0);
    }

    // Velvety Deep Emerald-Jade Thanh Lưu Ly Roof + Grounded Flush Ceramic-Mosaic Hip Ridges & Con Xô! (NM-03, NM-04, NM-06!)
    const wRoof2Y = wUpperY + 0.24 + uColH;
    const wRoof2H = wp.role === 'bell' || wp.role === 'drum' ? 3.25 : 2.95;
    const wRoof2 = createHueImperialHipRoofGeometry(wp.roofW, wp.roofD, 3.2, 1.2, wRoof2H, 0.24, 8, 6);
    wRoof2.translate(wp.x, wRoof2Y, wp.z);
    jadeRoofParts.push(wRoof2);
    addBox(ceramicParts, 3.4, 0.34, 0.38, wp.x, wRoof2Y + wRoof2H + 0.12, wp.z);
    const wingFinials = createRoofFinialSetParts(wp.x, wRoof2Y + wRoof2H + 0.16, wp.z, 3.4, 0, 0.88, true);
    ceramicParts.push(...wingFinials.mainParts);
    goldParts.push(...wingFinials.goldParts);
    addFlushHipRidges(wp.x, wRoof2Y, wp.z, wp.roofW, wp.roofD, 3.2, 1.2, wRoof2H, 0.24, 0.12, 0.86);
  }

  // 2.5. Relocate 9 Cửu Đỉnh Imperial Bronze Urns + Cycad Bed to REAR courtyard behind Ngọ Môn (z = -24..-44, historically accurate near Hiển Lâm Các!)
  for (let i = 0; i < 9; i++) {
    const isCaoDinh = i === 4;
    const ux = 14.4 + (isCaoDinh ? 0.75 : 0);
    const uz = -24.0 - i * 2.55;
    addBox(marbleParts, 1.85, 0.14, 1.85, ux, 0.22, uz);
    const urn = createImperialUrnParts(ux, 0.29, uz, isCaoDinh ? 1.24 : 1.14);
    stoneParts.push(...urn.stoneParts);
    cuuDinhParts.push(...urn.bronzeParts);
  }
  addBox(brickParts, 1.8, 0.28, 20.0, 11.4, 0.22, -34.0);

  // 2.55. HIỂN LÂM CÁC (3-Tiered 17m Monumental Imperial Memorial Pavilion behind Cửu Đỉnh — ref 113_dai_noi_hue_hien_lam_cac.jpg!)
  //       + Lầu Ngũ Phụng 1st-Floor Royal Palanquin (*Kiệu Hoàng Đế*) & Ngọ Môn Portal Ceiling Cross-Beams (ref 111 & 112!)
  const hlcX = 22.8;
  const hlcZ = -18.5;
  addBox(stoneParts, 15.6, 0.85, 11.4, hlcX, 0.42, hlcZ);
  addBox(batTrangParts, 15.0, 0.10, 10.8, hlcX, 0.88, hlcZ);
  // Tier 1: open central 3-bay crimson colonnade flanked by yellow-brick side chambers with pierced lattice windows (ref 113)
  const hlcY0 = 0.92;
  for (const side of [-1, 1]) {
    addBox(brickParts, 3.8, 3.8, 7.8, hlcX + side * 5.2, hlcY0 + 1.9, hlcZ);
    addBox(marbleParts, 1.35, 1.15, 0.16, hlcX + side * 5.2, hlcY0 + 2.1, hlcZ + 3.92);
  }
  for (const cxOff of [-2.8, -0.95, 0.95, 2.8]) {
    for (const czOff of [-3.6, 3.6]) {
      addCyl(crimsonParts, 0.18, 0.22, 3.8, 8, hlcX + cxOff, hlcY0 + 1.9, hlcZ + czOff);
    }
  }
  const hlcRoof1 = createVietnameseCurvedRoofGeometry(16.8, 12.2, 11.2, 6.8, 2.15, 0.48);
  hlcRoof1.translate(hlcX, hlcY0 + 3.8, hlcZ);
  centralRoofParts.push(hlcRoof1);
  // Tier 2: crimson timber gallery with pierced balustrade & Hoàng Lưu Ly roof
  const hlcY1 = hlcY0 + 5.35;
  addBox(crimsonParts, 10.2, 2.85, 6.6, hlcX, hlcY1 + 1.42, hlcZ);
  addBox(woodParts, 10.8, 0.55, 7.2, hlcX, hlcY1 + 0.35, hlcZ);
  const hlcRoof2 = createVietnameseCurvedRoofGeometry(12.2, 8.8, 6.8, 3.8, 2.05, 0.52);
  hlcRoof2.translate(hlcX, hlcY1 + 2.85, hlcZ);
  centralRoofParts.push(hlcRoof2);
  // Tier 3: crowning sacred chamber & golden dragon ridge finials reaching ~16.8m
  const hlcY2 = hlcY1 + 4.35;
  addBox(crimsonParts, 6.2, 2.45, 4.2, hlcX, hlcY2 + 1.22, hlcZ);
  const hlcRoof3 = createVietnameseCurvedRoofGeometry(8.2, 6.2, 3.2, 1.2, 2.35, 0.58);
  hlcRoof3.translate(hlcX, hlcY2 + 2.45, hlcZ);
  centralRoofParts.push(hlcRoof3);
  const hlcFinials = createRoofFinialSetParts(hlcX, hlcY2 + 4.75, hlcZ, 3.4, 0, 0.82, true);
  centralRoofParts.push(...hlcFinials.mainParts);
  goldParts.push(...hlcFinials.goldParts);

  // Interior Stone Lintel Ceiling Cross-Beams inside Ngọ Môn's 3 central portals + Gilded Royal Palanquin (*Kiệu Bát Cống*) inside Story 1 of Lầu Ngũ Phụng
  for (const p of centralPortals) {
    for (let bz = -3.6; bz <= 3.6; bz += 1.8) {
      addBox(stoneParts, p.openW, 0.24, 0.32, p.x, p.openH - 0.12, gateZ + bz);
    }
  }
  addBox(goldParts, 3.6, 0.16, 1.45, 0, hallFloorY + 0.65, gateZ); // palanquin carrying poles
  addBox(crimsonParts, 1.55, 1.25, 1.25, 0, hallFloorY + 1.32, gateZ);
  const kieuRoof = createVietnameseCurvedRoofGeometry(2.1, 1.85, 0.6, 0.5, 0.72, 0.28);
  kieuRoof.translate(0, hallFloorY + 1.95, gateZ);
  goldParts.push(kieuRoof);
  // Carved Imperial Dragon Screen (*Bình Phong Sơn Son Thếp Vàng*) & flanking *Bát Bửu* gilded weapon stands inside Lầu Ngũ Phụng
  addBox(crimsonParts, 3.8, 2.35, 0.18, 0, hallFloorY + 1.22, gateZ - 2.35);
  addBox(goldParts, 3.96, 0.16, 0.24, 0, hallFloorY + 2.42, gateZ - 2.35);
  for (const side of [-1, 1]) {
    addBox(crimsonParts, 0.28, 0.92, 1.55, side * 3.1, hallFloorY + 0.46, gateZ - 0.8);
    for (const wz of [-0.55, -0.18, 0.18, 0.55]) {
      addCyl(goldParts, 0.025, 0.03, 2.55, 5, side * 3.1, hallFloorY + 1.32, gateZ - 0.8 + wz);
    }
    // Carved stone lotus plinths (`HV-C02`) flanking the Hiển Lâm Các ceremonial stair approach
    addBox(stoneParts, 0.95, 0.65, 0.95, hlcX + side * 3.4, 0.75, hlcZ + 6.4);
    stoneParts.push(...createLotusPetalRingParts(hlcX + side * 3.4, 1.12, hlcZ + 6.4, 0.36, 10, 1, false));
    addCyl(goldParts, 0.28, 0.22, 0.72, 8, hlcX + side * 3.4, 1.42, hlcZ + 6.4);
    // Phượng hoàng (`HV-B01`) seated flush on Story-1 eave corners & Chữ Thọ (`HV-D02`) adorning Hiển Lâm Các
    goldParts.push(...createPhoenixFinialParts(side * 13.4, hallFloorY + 4.10, gateZ + 5.8, side < 0 ? 0.5 : -0.5, 0.78, 'single'));
    marbleParts.push(...createShouCharacterParts(hlcX + side * 5.2, hlcY0 + 2.1, hlcZ + 4.02, 0.36, 'tron', 0));
  }
  // P0/P1 Đại Nội Huế Motif Upgrades (MOTIF_PLAN_MIEN_TRUNG.md MT-001..MT-022):
  // - Hemispherical bronze door studs (`HV-D14`) on Ngọ Môn central portals
  // - Carved Cửa Võng (`HV-D12`) inside Lầu Ngũ Phụng + Key-fret (`HV-D01`) & Wave (`HV-D06`) bands along Đại Triều terrace
  // - Cửu Đỉnh bas-relief panels (`HV-E05`) on Hiển Lâm Các forecourt plinth
  bronzeParts.push(
    ...createDoorStudGridParts(-1.25, 2.25, gateZ + 4.15, 1.5, 2.8, 5, 4, 0),
    ...createDoorStudGridParts(1.25, 2.25, gateZ + 4.15, 1.5, 2.8, 5, 4, 0)
  );
  goldParts.push(...createCuaVongParts(0, hallFloorY + 3.25, gateZ + 2.35, 3.8, 0.85, 0, 'long_phung'));
  bronzeParts.push(...createBasReliefPanelParts(hlcX, 0.52, hlcZ + 5.78, 3.2, 0.72, 0, 'cuu_dinh'));
  stoneParts.push(
    ...createMotifBandParts('hoi_van', -12.0, gateZ + 5.65, 12.0, gateZ + 5.65, 0.35, 0.16, 0.05),
    ...createMotifBandParts('song_nuoc', hlcX - 7.5, hlcZ + 5.72, hlcX + 7.5, hlcZ + 5.72, 0.25, 0.14, 0.05)
  );
  tagMotifIds(group, [
    'HV-A03', 'HV-A04', 'HV-A06', 'HV-B01', 'HV-B03', 'HV-C02', 'HV-C03', 'HV-C13',
    'HV-D01', 'HV-D02', 'HV-D04', 'HV-D06', 'HV-D10', 'HV-D12', 'HV-D14', 'HV-D15',
    'HV-E05', 'HV-E06', 'HV-H11', 'HV-I01', 'HV-J01', 'HV-J02', 'HV-J03', 'HV-J04',
    'HV-NEW-MT-15', 'HV-NEW-MT-16'
  ]);

  // 2.6. Relocate 8 Nguyễn Dynasty Bronze Cannons (*Thần Công*) out of immediate U-forecourt to outer terrace flanks (clean Photo 2 plaza!)
  const cannonPlacements: Array<[number, number, number]> = [
    [-21.0, 44.5, 0],
    [-25.5, 44.5, 0],
    [-30.0, 44.5, 0],
    [-34.5, 44.5, 0],
    [21.0, 44.5, 0],
    [25.5, 44.5, 0],
    [30.0, 44.5, 0],
    [34.5, 44.5, 0]
  ];
  // Outer Thanh-Stone Royal Forecourt Plaza (*Quảng Trường Ngọ Môn*) sealing the depressed meadow/waterline under Tứ Trụ Nghi Môn & Cửu Vị Thần Công
  addBox(stoneParts, 60.0, 3.14, 21.5, 9.0, -1.23, 50.2);
  addBox(marbleParts, 60.6, 0.24, 0.72, 9.0, 0.42, 60.8);
  addBox(marbleParts, 0.72, 0.24, 21.6, 39.0, 0.42, 50.2);
  // Raised Imperial Brick & Thanh-Stone Ceremonial Artillery Terrace for Cửu Vị Thần Công cannons (replaces cannons resting on bare uneven grass!)
  addBox(brickParts, 19.2, 0.56, 5.4, 27.75, 0.42, 44.5);
  addBox(marbleParts, 19.8, 0.16, 5.8, 27.75, 0.72, 44.5);
  for (const [canX, canZ, canRot] of cannonPlacements) {
    const cy = 0.78;
    for (const sx of [-0.42, 0.42]) {
      addBox(crimsonParts, 0.16, 0.65, 2.35, canX + sx, cy + 0.56, canZ, canRot);
      for (const wz of [-0.68, 0.68]) {
        addCyl(woodParts, 0.34, 0.34, 0.14, 8, canX + sx * 1.32, cy + 0.34, canZ + wz, 0, 0, Math.PI * 0.5);
      }
    }
    addBox(woodParts, 0.86, 0.18, 1.85, canX, cy + 0.45, canZ, canRot);
    addCyl(bronzeParts, 0.15, 0.24, 3.15, 8, canX, cy + 0.96, canZ + 0.28, Math.PI * 0.5 - 0.08, canRot);
    addCyl(bronzeParts, 0.11, 0.11, 1.15, 8, canX, cy + 0.94, canZ + 0.10, 0, 0, Math.PI * 0.5);
    const cascabel = new THREE.SphereGeometry(0.14, 8, 6);
    cascabel.translate(canX, cy + 0.84, canZ - 1.35);
    bronzeParts.push(cascabel);
  }

  // 2.7. Photo 2 Foreground Landscape: TWO Velvety Dense Fibonacci-Distributed Emerald Ornamental Bushes (ZERO poking core! NM-23!)
  const bushCoreParts: THREE.BufferGeometry[] = [];
  const moatBalParts: THREE.BufferGeometry[] = [];
  const addSculptedDomeBush = (bx: number, bz: number, rx: number, ry: number, rz: number, seed: number, dense = true) => {
    const bRand = mulberry32(seed);
    // Deeply tucked dark-forest shadow core (`0.38x` radius -> NEVER pokes through outer foliage! NM-23)
    const core = new THREE.DodecahedronGeometry(1.0, 1);
    core.scale(rx * 0.38, ry * 0.38, rz * 0.38);
    core.translate(bx, ry * 0.42, bz);
    bushCoreParts.push(colorizeForMerge(core, '#0a2208'));

    const cardCount = dense ? 260 : 72;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const sunX = -0.55;
    const sunY = 0.72;
    const sunZ = 0.42;
    const cDark = new THREE.Color('#0c2c0a');
    const cMid = new THREE.Color('#286e18');
    const cLit = new THREE.Color('#5cb52e');
    const tmpCol = new THREE.Color();

    for (let k = 0; k < cardCount; k++) {
      // Uniform Fibonacci hemisphere spiral eliminates bald patches & spiky silhouette gaps!
      const frac = (k + 0.5) / cardCount;
      const ny = Math.pow(frac, 0.78); // 0..1 from base to crown
      const ringR = Math.sqrt(Math.max(0.02, 1.0 - ny * ny));
      const theta = k * goldenAngle + bRand() * 0.35;
      const nx = Math.cos(theta) * ringR;
      const nz = Math.sin(theta) * ringR;
      const jitterR = 0.86 + bRand() * 0.20;
      const px = bx + nx * rx * jitterR;
      const pz = bz + nz * rz * jitterR;
      const py = 0.48 + ny * ry * 0.90;

      const cardW = (0.30 + bRand() * 0.14) * Math.min(rx, rz) * 1.45;
      const cardH = cardW * (0.85 + bRand() * 0.25);
      const card = new THREE.PlaneGeometry(cardW, cardH);
      card.rotateX((bRand() - 0.5) * 0.95);
      card.rotateY(theta + (bRand() - 0.5) * 1.2);
      card.rotateZ((bRand() - 0.5) * 0.65);
      card.translate(px, py, pz);

      // Directional sun-to-shadow shading across dome (bright sunlit upper-left -> velvety dark forest base!)
      const sunDot = Math.max(0, Math.min(1, nx * sunX + ny * sunY + nz * sunZ + 0.35));
      if (sunDot < 0.5) {
        tmpCol.copy(cDark).lerp(cMid, sunDot * 2.0);
      } else {
        tmpCol.copy(cMid).lerp(cLit, (sunDot - 0.5) * 2.0);
      }
      foliageParts.push(colorizeForMerge(card, `#${tmpCol.getHexString()}`));
    }
  };
  // Carved Thanh-stone heritage planter curbs grounding the 3 forecourt ornamental bushes
  for (const [pbx, pbz, pr] of [[16.6, 16.0, 2.4], [23.8, 16.2, 2.6], [26.8, 14.8, 2.0]]) {
    addCyl(stoneParts, pr, pr + 0.14, 0.52, 8, pbx, 0.26, pbz);
  }
  addSculptedDomeBush(16.6, 16.0, 2.35, 3.65, 2.25, 18331, true);
  addSculptedDomeBush(23.8, 16.2, 2.55, 4.10, 2.35, 18332, true);
  addSculptedDomeBush(26.8, 14.8, 1.90, 2.95, 1.90, 18333, true);

  // Lean quaternion-branched Huế Imperial *Phượng Vĩ* & *Cây Sứ* Shade Trees framing outer Ngọ Môn plaza & right hillside (0 new materials!)
  const hueUpVec = new THREE.Vector3(0, 1, 0);
  const addHueParkTree = (tx: number, tz: number, height: number, isFlame: boolean, seed: number) => {
    const tRand = mulberry32(seed);
    const [twx, twz] = localToWorld(tx, tz);
    const baseY = Math.max(0.32, ctx.getHeight(twx, twz) - yBase);
    const p0 = new THREE.Vector3(tx, baseY - 0.5, tz);
    const pFork = new THREE.Vector3(tx + (tRand() - 0.5) * 0.35, baseY + height * 0.46, tz + (tRand() - 0.5) * 0.35);
    const addLimb = (a: THREE.Vector3, b: THREE.Vector3, rT: number, rB: number) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.05) return;
      const c = new THREE.CylinderGeometry(rT, rB, len, 5, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(hueUpVec, dir.normalize());
      c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
      woodParts.push(c);
    };
    addLimb(p0, pFork, height * 0.022, height * 0.036);
    const colors = isFlame
      ? ['#2a5d26', '#38702e', '#d63b28', '#e55432']
      : ['#234f23', '#30652b', '#417834', '#50893d'];
    const addCanopy = (cx: number, cy: number, cz: number, span: number, hex: string) => {
      const yaw0 = tRand() * Math.PI;
      for (let k = 0; k < 3; k++) {
        const pl = new THREE.PlaneGeometry(span, span * 0.88);
        pl.rotateX((tRand() - 0.5) * 0.30);
        pl.rotateY(yaw0 + k * (Math.PI / 3));
        pl.translate(cx, cy, cz);
        foliageParts.push(colorizeForMerge(pl, hex));
      }
      const cap = new THREE.PlaneGeometry(span * 0.98, span * 0.98);
      cap.rotateX(-Math.PI * 0.5);
      cap.translate(cx, cy + span * 0.16, cz);
      foliageParts.push(colorizeForMerge(cap, hex));
    };
    const baseYaw = tRand() * Math.PI * 2;
    for (let b = 0; b < 4; b++) {
      const ang = baseYaw + (b / 4) * Math.PI * 2 + (tRand() - 0.5) * 0.36;
      const reach = height * (0.26 + tRand() * 0.12);
      const pTip = new THREE.Vector3(pFork.x + Math.cos(ang) * reach, baseY + height * (0.72 + tRand() * 0.14), pFork.z + Math.sin(ang) * reach);
      addLimb(pFork, pTip, height * 0.010, height * 0.020);
      const hex = colors[Math.floor(tRand() * colors.length)];
      addCanopy(pTip.x, pTip.y, pTip.z, height * 0.50, hex);
      // Mid-bough secondary foliage spray softens fork silhouette (zero bare Y-stick look)
      const pMid = new THREE.Vector3().lerpVectors(pFork, pTip, 0.58);
      addCanopy(pMid.x, pMid.y + height * 0.04, pMid.z, height * 0.38, colors[(b + 1) % colors.length]);
    }
    addCanopy(pFork.x, baseY + height * 0.88, pFork.z, height * 0.56, isFlame ? '#d9412a' : '#3a7130');
  };
  const hueParkTrees: Array<[number, number, number, boolean]> = [
    [35.5, 52.0, 10.5, true],
    [40.5, 44.0, 12.2, false],
    [42.0, 32.0, 13.5, true],
    [45.0, 22.0, 14.5, false],
    [41.0, 12.0, 13.0, false],
    [48.0, 6.0, 15.0, false],
    [52.0, 18.0, 15.5, false],
    [50.0, 30.0, 14.0, true],
    [-34.0, 34.0, 11.5, true],
    [-38.5, 24.0, 13.0, false]
  ];
  hueParkTrees.forEach(([tx, tz, th, isFlame], idx) => {
    addHueParkTree(tx, tz, th, isFlame, 18900 + idx * 31);
  });

  // Expanded Lush Tropical Park Canopy Screen blocking far-left distant pagoda & background skyline cliffs (NM-25!)
  for (const [lx, lz, sc, sd] of [
    [-36.5, -14.0, 1.85, 701],
    [-42.0, -4.0, 2.05, 702],
    [-38.5, 6.0, 1.85, 703],
    [-46.0, 9.5, 2.20, 708],
    [-48.0, 16.5, 2.15, 709],
    [-35.0, 16.0, 1.75, 710],
    [35.0, -14.0, 1.50, 704],
    [34.5, 2.0, 1.55, 705],
    [38.0, 9.5, 1.65, 706],
    [39.5, 14.2, 1.45, 707]
  ]) {
    addCyl(woodParts, 0.26 * sc, 0.42 * sc, 4.8 * sc, 6, lx, 2.4 * sc, lz);
    addSculptedDomeBush(lx, lz, 3.6 * sc, 4.8 * sc, 3.6 * sc, sd, false);
  }
  // Weathered citadel garden wall section at far-right terrace edge (Photo 2 right edge! NM-17)
  addBox(brickParts, 8.5, 3.4, 1.2, 34.5, 1.7, 13.8);
  addBox(stoneParts, 8.8, 0.24, 1.45, 34.5, 3.5, 13.8);

  // Vintage Dark-Iron 3-Globe Streetlamps with fluted base, wrought-iron scroll curls & dark iron cap finials (unlit frosted glass daytime! NM-24!)
  for (const [lx, lz] of [
    [25.8, 18.0],
    [13.2, 15.6],
    [-23.2, 16.4]
  ]) {
    addCyl(bronzeParts, 0.14, 0.24, 0.72, 6, lx, 0.36, lz);
    addCyl(bronzeParts, 0.055, 0.09, 4.65, 8, lx, 2.95, lz);
    for (const s of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lx, 4.95, lz),
        new THREE.Vector3(lx + s * 0.24, 4.84, lz),
        new THREE.Vector3(lx + s * 0.44, 5.20, lz)
      ]);
      bronzeParts.push(new THREE.TubeGeometry(armCurve, 6, 0.024, 5, false));
      const curl = new THREE.TorusGeometry(0.10, 0.016, 4, 8, Math.PI * 1.4);
      curl.translate(lx + s * 0.22, 4.82, lz);
      bronzeParts.push(curl);
    }
    for (const gxOff of [-0.44, 0, 0.44]) {
      const gy = gxOff === 0 ? 5.48 : 5.34;
      const globe = new THREE.SphereGeometry(0.135, 7, 5);
      globe.translate(lx + gxOff, gy, lz);
      lampGlobeParts.push(globe);
      // Dark wrought-iron finial cap crowning each opal globe
      const cap = new THREE.CylinderGeometry(0.015, 0.065, 0.11, 6);
      cap.translate(lx + gxOff, gy + 0.145, lz);
      bronzeParts.push(cap);
    }
  }

  // 3. Kim Thủy Moat: Dark-Weathered Mossy Recessed-Panel Balustrades (`hue_moat_panel`, ZERO white wagon wheels! NM-18!),
  //    Deep Mirror Water (`0x32444d`), 5 Organic Dark-Olive Lily Drifts + Pink Lotus Buds (`NM-22`) & Flush Bridge Mouth (`NM-20`)!
  const bridgeZStart = 20.5;
  const bridgeZEnd = 39.5;
  const bridgeLen = bridgeZEnd - bridgeZStart;
  const bridgeMidZ = (bridgeZStart + bridgeZEnd) * 0.5;
  const bridgeWidth = 9.4;

  const moatRimW = 68.0;
  const sideEmbankW = (moatRimW - bridgeWidth) * 0.5;
  const sideEmbankX = bridgeWidth * 0.5 + sideEmbankW * 0.5;
  for (const s of [-1, 1]) {
    addBox(moatRubbleParts, sideEmbankW, 2.45, 1.65, s * sideEmbankX, -0.78, bridgeZStart - 0.55);
    addBox(moatBalParts, sideEmbankW + 0.2, 0.24, 1.85, s * sideEmbankX, 0.48, bridgeZStart - 0.55);
    addBox(moatRubbleParts, sideEmbankW, 2.45, 1.65, s * sideEmbankX, -0.78, bridgeZEnd + 0.55);
  }
  for (const mxSide of [-moatRimW * 0.5, moatRimW * 0.5]) {
    addBox(moatRubbleParts, 1.65, 2.45, bridgeLen + 2.4, mxSide, -0.78, bridgeMidZ);
  }
  addBox(moatRubbleParts, 1.65, 2.45, 12.0, 31.5, -0.78, bridgeZStart - 6.2);
  addBox(moatBalParts, 1.85, 0.24, 12.2, 31.5, 0.48, bridgeZStart - 6.2);
  moatBalParts.push(
    ...createPiercedBalustradeParts(-31.5, bridgeZStart - 0.55, -bridgeWidth * 0.5 - 0.3, bridgeZStart - 0.55, 0.60, 0.88, 'hue_moat_panel'),
    ...createPiercedBalustradeParts(bridgeWidth * 0.5 + 0.3, bridgeZStart - 0.55, 31.5, bridgeZStart - 0.55, 0.60, 0.88, 'hue_moat_panel'),
    ...createPiercedBalustradeParts(31.5, bridgeZStart - 0.55, 31.5, bridgeZStart - 12.0, 0.60, 0.88, 'hue_moat_panel')
  );

  // Mirror-reflective dark ink-emerald Kim Thủy Moat Water (`0x32444d` deep reflection absorption — NM-22!)
  const moatWaterY = -0.72;
  const moatWaterGeo = new THREE.PlaneGeometry(moatRimW - 1.4, bridgeLen - 0.6);
  const useLiveMirror =
    typeof window !== 'undefined' &&
    Boolean(ctx.renderer && ctx.renderer.domElement && ctx.renderer.domElement.width > 0);
  let moatWaterObj: THREE.Object3D;
  if (useLiveMirror) {
    const reflector = new Reflector(moatWaterGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x32444d
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, moatWaterY, bridgeMidZ);
    moatWaterObj = reflector;
  } else {
    moatWaterGeo.rotateX(-Math.PI / 2);
    moatWaterGeo.translate(0, moatWaterY, bridgeMidZ);
    const moatWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;
    const mMesh = new THREE.Mesh(moatWaterGeo, moatWaterMat);
    mMesh.receiveShadow = true;
    moatWaterObj = mMesh;
  }

  // 5 Natural Organic Dark-Olive/Bronze Lily Pad Drifts hugging bridge shadow & rubble banks + 14 Pink Lotus Buds (NM-22!)
  const moatRand = mulberry32(180205);
  const driftCenters: Array<[number, number, number]> = [
    [9.2, bridgeZStart + 2.8, 3.8],
    [16.5, bridgeZStart + 4.4, 4.2],
    [24.0, bridgeZStart + 2.4, 3.2],
    [-9.5, bridgeZStart + 3.2, 4.0],
    [-19.0, bridgeZStart + 5.0, 4.5]
  ];
  const padTones = ['#23361a', '#353a1e', '#382a26', '#1e3018'];
  for (let i = 0; i < 120; i++) {
    const [dcx, dcz, dRad] = driftCenters[i % driftCenters.length];
    const ang = moatRand() * Math.PI * 2;
    const r = Math.sqrt(moatRand()) * dRad;
    const lx = dcx + Math.cos(ang) * r * 1.35;
    const lz = Math.max(bridgeZStart + 0.55, Math.min(bridgeZEnd - 0.6, dcz + Math.sin(ang) * r * 0.85));
    const padR = 0.16 + moatRand() * 0.18;
    const pad = createNotchedLotusPadGeometry(padR, 9);
    pad.rotateY(moatRand() * Math.PI * 2);
    pad.translate(lx, moatWaterY + 0.03, lz);
    lotusLeafParts.push(colorizeForMerge(pad, padTones[Math.floor(moatRand() * padTones.length)]));
    if (i < 22) {
      const bud = new THREE.CylinderGeometry(0.016, 0.078, 0.17, 6);
      bud.translate(lx, moatWaterY + 0.13, lz);
      lotusLeafParts.push(colorizeForMerge(bud, i % 3 === 0 ? '#e394a9' : '#c66882'));
    }
  }
  // Round 35 Hero Upgrade (1:1 ref 17_ngo_mon_hue.jpg): Grounded Thanh-stone lotus-bud newel finials (*nụ sen đá thanh*)
  // seated flush atop the existing Cầu Trung Đạo bridge piers & inner Kim Thủy moat balustrade (0 floating blocks!)
  for (let px = -30.0; px <= 30.0; px += 4.0) {
    if (Math.abs(px) < bridgeWidth * 0.5 + 0.4) continue;
    addBox(marbleParts, 0.34, 0.10, 0.34, px, 1.48, bridgeZStart - 0.55);
    addCyl(marbleParts, 0.04, 0.11, 0.20, 6, px, 1.62, bridgeZStart - 0.55);
  }
  for (const side of [-1, 1]) {
    const bx = side * (bridgeWidth * 0.5 + 0.24);
    for (let bz = bridgeZStart + 1.0; bz <= bridgeZEnd - 1.0; bz += 3.0) {
      addBox(marbleParts, 0.32, 0.10, 0.32, bx, 1.48, bz);
      addCyl(marbleParts, 0.04, 0.10, 0.18, 6, bx, 1.61, bz);
    }
  }

  // Bridge piers & arched spandrel STRICTLY BELOW stone roadway (pierTopY <= 0.16 -> ZERO rubble bar at bridge mouth! NM-20!)
  const numArches = 3;
  const archSpan = bridgeLen / numArches;
  const pierZs = [
    bridgeZStart + 1.4,
    bridgeZStart + archSpan,
    bridgeZStart + archSpan * 2.0,
    bridgeZEnd - 1.4
  ];
  for (const pz of pierZs) {
    const [wx, wz] = localToWorld(0, pz);
    const groundOffset = ctx.getHeight(wx, wz) - yBase;
    const botY = Math.min(-2.4, groundOffset - 2.2);
    const pierTopY = 0.14;
    const pierH = pierTopY - botY;
    addBox(moatRubbleParts, bridgeWidth + 0.15, pierH, 1.25, 0, botY + pierH * 0.5, pz);
  }

  // Properly proportioned submerged arched spandrel (`archWidth = 2.0 < height = 1.32` -> top at +0.16, strictly BELOW bridge deck 0.30..0.58! NM-20)
  const centralArchWall = createArchedWallGeometry(bridgeLen - 1.8, 1.32, bridgeWidth - 0.30, 2.0, 0.96);
  centralArchWall.rotateY(Math.PI * 0.5);
  centralArchWall.translate(0, -1.16, bridgeMidZ);
  moatRubbleParts.push(centralArchWall);

  // Continuous flush stone roadway extending seamlessly ±1.1m into forecourt & outer approach (0.0m rubble step bar! NM-20)
  const bridgeSegs = 10;
  const deckZ0 = bridgeZStart - 1.1;
  const deckZ1 = bridgeZEnd + 1.1;
  for (let s = 0; s < bridgeSegs; s++) {
    const tm = (s + 0.5) / bridgeSegs;
    const bz = THREE.MathUtils.lerp(deckZ0, deckZ1, tm);
    const crownY = 0.44 + 0.04 * Math.sin(tm * Math.PI);
    const segLen = (deckZ1 - deckZ0) / bridgeSegs + 0.14;
    addBox(stoneParts, bridgeWidth, 0.28, segLen, 0, crownY, bz);
  }
  const balSegs = 5;
  for (let bs = 0; bs < balSegs; bs++) {
    const t0 = bs / balSegs;
    const t1 = (bs + 1) / balSegs;
    const z0 = THREE.MathUtils.lerp(bridgeZStart, bridgeZEnd, t0);
    const z1 = THREE.MathUtils.lerp(bridgeZStart, bridgeZEnd, t1);
    const by = 0.62 + 0.04 * Math.sin(((t0 + t1) * 0.5) * Math.PI);
    for (const bx of [-bridgeWidth * 0.5 + 0.24, bridgeWidth * 0.5 - 0.24]) {
      moatBalParts.push(...createPiercedBalustradeParts(bx, z0, bx, z1, by, 0.86, 'hue_moat_panel'));
    }
  }

  // Relocated Tứ Trụ Nghi Môn Ceremonial Pillars seated cleanly atop the grand Thanh-stone Outer Royal Forecourt Plaza (z = 52.0, zero floating water!)
  for (const sx of [-bridgeWidth * 0.48, -bridgeWidth * 0.16, bridgeWidth * 0.16, bridgeWidth * 0.48]) {
    const isInner = Math.abs(sx) < bridgeWidth * 0.3;
    const pilH = isInner ? 6.0 : 4.6;
    const tz = 52.0;
    const pGroundY = 0.34;
    const baseSink = 0.45;
    addCyl(stoneParts, 0.34, 0.42, 0.68 + baseSink, 8, sx, pGroundY + (0.68 - baseSink) * 0.5, tz);
    addCyl(crimsonParts, 0.20, 0.24, pilH, 8, sx, pGroundY + 0.68 + pilH * 0.5, tz);
    addBox(marbleParts, 0.60, 0.20, 0.60, sx, pGroundY + 0.68 + pilH + 0.10, tz);
    goldParts.push(
      ...createGuardianBeastParts(sx, pGroundY + 0.68 + pilH + 0.20, tz, 0, isInner ? 0.62 : 0.48, 'nghe')
    );
  }

  // 4. UPGRADED 42m Kỳ Đài (Imperial Flag Tower) at local (-28, +48):
  // FIX Tier-1 buried brick bug -> 3 authentic sloped Vauban frustum weatheredImperialBrick tiers with stone corner/coping trims!
  const flagX = -28.0;
  const flagZ = 48.0;
  const [fwx, fwz] = localToWorld(flagX, flagZ);
  const fSink = Math.max(1.8, yBase - ctx.getHeight(fwx, fwz) + 2.2);

  // Grounded stone subterranean foundation apron ONLY below y = 0.0 (never buries Tier-1 brick!)
  addBox(stoneParts, 19.6, fSink, 19.6, flagX, -fSink * 0.5 + 0.06, flagZ);
  // 3 Sloped Vauban Frustum Brick Tiers totaling 16.5m (6.2m + 5.4m + 4.9m)
  addBatteredBox(brickParts, 16.8, 18.8, 16.8, 18.8, 6.2, flagX, 3.1, flagZ);
  addBox(marbleParts, 17.4, 0.32, 17.4, flagX, 6.2, flagZ);

  addBatteredBox(brickParts, 12.2, 14.0, 12.2, 14.0, 5.4, flagX, 6.2 + 2.7, flagZ);
  addBox(marbleParts, 12.8, 0.30, 12.8, flagX, 11.6, flagZ);

  addBatteredBox(brickParts, 8.6, 9.8, 8.6, 9.8, 4.9, flagX, 11.6 + 2.45, flagZ);
  addBox(marbleParts, 9.2, 0.32, 9.2, flagX, 16.5, flagZ);

  // Stone corner quoining trims along all 3 Vauban tiers + pierced brick/stone parapets
  for (const [botW, topW, y0, th] of [
    [18.8, 16.8, 0.0, 6.2],
    [14.0, 12.2, 6.2, 5.4],
    [9.8, 8.6, 11.6, 4.9]
  ]) {
    const midOff = (botW + topW) * 0.25;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBatteredBox(
          stoneParts,
          0.56,
          0.72,
          0.56,
          0.72,
          th,
          flagX + sx * midOff,
          y0 + th * 0.5,
          flagZ + sz * midOff
        );
      }
    }
  }

  for (const [tierW, tierY] of [
    [16.6, 6.36],
    [12.0, 11.75]
  ]) {
    const hw = tierW * 0.5 - 0.18;
    jadeRoofParts.push(
      ...createPiercedBalustradeParts(flagX - hw, flagZ - hw, flagX + hw, flagZ - hw, tierY, 0.85, 'hoa_chanh_ceramic'),
      ...createPiercedBalustradeParts(flagX - hw, flagZ + hw, flagX + hw, flagZ + hw, tierY, 0.85, 'hoa_chanh_ceramic'),
      ...createPiercedBalustradeParts(flagX - hw, flagZ - hw, flagX - hw, flagZ + hw, tierY, 0.85, 'hoa_chanh_ceramic'),
      ...createPiercedBalustradeParts(flagX + hw, flagZ - hw, flagX + hw, flagZ + hw, tierY, 0.85, 'hoa_chanh_ceramic')
    );
  }
  const kHw = 4.3;
  jadeRoofParts.push(
    ...createPiercedBalustradeParts(flagX - kHw, flagZ - kHw, flagX + kHw, flagZ - kHw, 16.66, 0.92, 'hoa_chanh_ceramic'),
    ...createPiercedBalustradeParts(flagX - kHw, flagZ + kHw, flagX + kHw, flagZ + kHw, 16.66, 0.92, 'hoa_chanh_ceramic'),
    ...createPiercedBalustradeParts(flagX - kHw, flagZ - kHw, flagX - kHw, flagZ + kHw, 16.66, 0.92, 'hoa_chanh_ceramic'),
    ...createPiercedBalustradeParts(flagX + kHw, flagZ - kHw, flagX + kHw, flagZ + kHw, 16.66, 0.92, 'hoa_chanh_ceramic')
  );

  // 25.5m Flagstaff Mast rising from y = 16.5m to 42.0m total height (with observation ring & cross-yardarm)
  addCyl(marbleParts, 0.44, 0.58, 12.5, 8, flagX, 16.5 + 6.25, flagZ);
  addCyl(crimsonParts, 0.24, 0.42, 13.0, 8, flagX, 29.0 + 6.5, flagZ);
  addCyl(goldParts, 0.95, 0.95, 0.22, 8, flagX, 29.0, flagZ); // mid-mast observation deck ring
  addBox(goldParts, 4.6, 0.16, 0.16, flagX, 34.8, flagZ);      // ceremonial cross-yardarm
  const mastFinial = new THREE.SphereGeometry(0.45, 7, 5);
  mastFinial.translate(flagX, 42.15, flagZ);
  goldParts.push(mastFinial);

  // Larger waving crimson silk national banner (9.6m x 5.8m) flying near the 42m peak
  const flagW = 9.6;
  const flagH = 5.8;
  const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 30, 16);
  flagGeo.translate(flagW * 0.5 + 0.18, 0, 0);
  flagGeo.rotateY(-Math.PI * 0.5);
  flagGeo.translate(flagX, 38.6, flagZ);

  const crimsonClothMat = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 1.25, color: '#c81d18', showStar: true }).material
    : (() => {
      const res = createWavingSilkFlagMaterial({
        waveScale: 1.25,
        color: '#c81d18',
        showStar: true
      });
      ctx.extraMaterials.push(res.material);
      animatedUniforms.push(res.uniforms);
      return res.material;
    })();

  const stoneMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(stoneParts), 2.8),
    ctx.huePack?.thanhStoneMat ?? ctx.materials.stone
  );
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  // Weathered cool-grey Thanh stone coping (ZERO blinding pure-white marble glare!)
  const marbleMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(marbleParts), 2.6),
    ctx.huePack?.thanhStoneMat ?? ctx.materials.stone
  );
  marbleMesh.castShadow = false;
  marbleMesh.receiveShadow = true;

  const brickMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(brickParts), 2.2),
    ctx.huePack?.bastionBrickMat ?? ctx.materials.weatheredImperialBrick ?? ctx.materials.stone
  );
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;

  const crimsonMesh = new THREE.Mesh(
    mergeNormalized(crimsonParts),
    ctx.huePack?.imperialCrimsonWoodMat ?? ctx.materials.crimsonLacquer
  );
  crimsonMesh.castShadow = true;
  crimsonMesh.receiveShadow = true;

  const centralRoofMesh = new THREE.Mesh(mergeNormalized(centralRoofParts), imperialGoldRoofMat);
  centralRoofMesh.castShadow = true;
  centralRoofMesh.receiveShadow = true;

  const jadeRoofMesh = new THREE.Mesh(
    mergeNormalized(jadeRoofParts),
    ctx.huePack?.thanhLuuLyMat ?? ctx.materials.jadeRoof ?? ctx.materials.darkRoof
  );
  jadeRoofMesh.castShadow = true;
  jadeRoofMesh.receiveShadow = true;

  const goldMesh = new THREE.Mesh(mergeNormalized(goldParts), ctx.materials.gold);
  goldMesh.castShadow = false;

  const bronzeMesh = new THREE.Mesh(
    mergeNormalized(bronzeParts),
    ctx.huePack?.antiqueBronzeCauldronMat ?? ctx.materials.bronze
  );
  bronzeMesh.castShadow = false;

  const cuuDinhMesh = new THREE.Mesh(
    mergeNormalized(cuuDinhParts),
    ctx.materials.bronzePatina ?? ctx.materials.bronze
  );
  cuuDinhMesh.castShadow = false;

  const batTrangMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(batTrangParts), 1.8),
    ctx.materials.batTrangFloor ?? ctx.materials.terracottaRoof
  );
  batTrangMesh.receiveShadow = true;

  const voidMesh = new THREE.Mesh(mergeNormalized(voidParts), ctx.materials.darkVoid);

  const moatWaterMesh = moatWaterObj;

  const flagMesh = new THREE.Mesh(flagGeo, crimsonClothMat);
  flagMesh.castShadow = false;
  flagMesh.name = 'HueImperialFlagBanner';

  if (moatRubbleParts.length > 0) {
    const rubbleMesh = new THREE.Mesh(
      applyWorldBoxUV(mergeNormalized(moatRubbleParts), 2.4),
      ctx.huePack?.rubbleMoatMat ?? ctx.materials.granite
    );
    rubbleMesh.castShadow = true;
    rubbleMesh.receiveShadow = true;
    group.add(rubbleMesh);
  }
  if (ceramicParts.length > 0) {
    const cerMesh = new THREE.Mesh(
      mergeNormalized(ceramicParts),
      ctx.huePack?.ceramicMosaicMat ?? ctx.materials.stone
    );
    cerMesh.castShadow = false;
    cerMesh.receiveShadow = true;
    group.add(cerMesh);
  }
  if (terracottaBalParts.length > 0) {
    const tBalMesh = new THREE.Mesh(
      mergeNormalized(terracottaBalParts),
      ctx.huePack?.terracottaBalustradeMat ?? ctx.materials.terracottaRoof
    );
    tBalMesh.castShadow = false;
    tBalMesh.receiveShadow = true;
    group.add(tBalMesh);
  }
  if (plasterArchParts.length > 0) {
    const archMesh = new THREE.Mesh(mergeNormalized(plasterArchParts), ctx.materials.agedPlaster ?? ctx.materials.whitePlaster);
    archMesh.castShadow = false;
    archMesh.receiveShadow = true;
    group.add(archMesh);
  }
  if (moatBalParts.length > 0) {
    const mbMesh = new THREE.Mesh(
      applyWorldBoxUV(mergeNormalized(moatBalParts), 1.8),
      ctx.huePack?.weatheredMoatBalustradeMat ?? ctx.materials.stone
    );
    mbMesh.castShadow = false;
    mbMesh.receiveShadow = true;
    group.add(mbMesh);
  }
  if (bushCoreParts.length > 0) {
    const coreMat = ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02
    }) ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
    const coreMesh = new THREE.Mesh(mergeNormalized(bushCoreParts), coreMat);
    coreMesh.castShadow = false;
    coreMesh.receiveShadow = true;
    group.add(coreMesh);
  }
  if (foliageParts.length > 0) {
    const folMat = ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02
    }) ?? new THREE.MeshStandardMaterial({ map: ctx.pbr.leafAtlas, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.84 });
    const folMesh = new THREE.Mesh(mergeNormalized(foliageParts), folMat);
    folMesh.castShadow = false;
    folMesh.receiveShadow = true;
    group.add(folMesh);
  }
  if (lampGlobeParts.length > 0) {
    // Unlit daytime frosted-opal glass globes reusing canonical whitePlaster (0 extra materials! NM-24)
    const globeMesh = new THREE.Mesh(mergeNormalized(lampGlobeParts), ctx.materials.whitePlaster);
    group.add(globeMesh);
  }

  if (woodParts.length > 0) {
    const woodMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(woodParts), 1.6), ctx.materials.darkWood);
    woodMesh.castShadow = true;
    group.add(woodMesh);
  }
  if (lotusLeafParts.length > 0) {
    const lotusLeafMat = ctx.materialLib?.getOrCreateStandard({
      vertexColors: true,
      roughness: 0.78,
      side: THREE.DoubleSide
    }) ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
    const lotusLeafMesh = new THREE.Mesh(mergeNormalized(lotusLeafParts), lotusLeafMat);
    group.add(lotusLeafMesh);
  }

  // Wave 2 Upgrades (Items 397–400): Kinh Thành Huế Core courtyard stone sundial (Nhật Quỹ),
  // ceremonial royal palanquin (Kiệu Rồng), Cửu Vị Thần Công gun-carriage wheels & Hồ Thái Dịch corner lanterns
  const w2HueStone: THREE.BufferGeometry[] = [];
  const w2HueGold: THREE.BufferGeometry[] = [];
  const w2HueCrimson: THREE.BufferGeometry[] = [];
  const w2HueWood: THREE.BufferGeometry[] = [];
  // 397: Imperial courtyard stone sundial & bronze/gold gnomon on forecourt inside Ngọ Môn
  addCyl(w2HueStone, 0.55, 0.68, 0.85, 6, 4.2, 0.45, gateZ + 12.5);
  addCyl(w2HueGold, 0.48, 0.48, 0.08, 6, 4.2, 0.92, gateZ + 12.5);
  addCyl(w2HueGold, 0.03, 0.04, 0.52, 5, 4.2, 1.18, gateZ + 12.5, 0.42);
  // 398: Ceremonial royal palanquin (Kiệu Rồng) with 4 corner canopy posts & flanking crimson parasols
  addBox(w2HueCrimson, 1.35, 0.24, 1.65, -4.2, 0.68, gateZ + 12.5);
  addBox(w2HueCrimson, 0.10, 0.10, 4.2, -4.85, 0.58, gateZ + 12.5);
  addBox(w2HueCrimson, 0.10, 0.10, 4.2, -3.55, 0.58, gateZ + 12.5);
  for (const px of [-0.58, 0.58]) {
    for (const pz of [-0.72, 0.72]) {
      addCyl(w2HueGold, 0.04, 0.045, 1.35, 5, -4.2 + px, 1.38, gateZ + 12.5 + pz);
    }
  }
  addBox(w2HueGold, 1.65, 0.38, 1.95, -4.2, 2.05, gateZ + 12.5);
  for (const s of [-1, 1]) {
    addCyl(w2HueCrimson, 0.04, 0.05, 2.45, 5, -4.2 + s * 1.45, 1.25, gateZ + 12.5);
    addCone(w2HueGold, 0.58, 0.36, 6, -4.2 + s * 1.45, 2.58, gateZ + 12.5);
    // 399: Cửu Vị Thần Công timber gun-carriage frames & awning beams
    addBox(w2HueWood, 1.45, 0.42, 6.2, s * 22.0, 0.55, 16.0);
    // 400: Hồ Thái Dịch stone lotus-pond corner lantern pedestals & footbridge trim
    addBox(w2HueStone, 0.48, 1.35, 0.48, s * 10.5, 0.68, 4.0);
    addBox(w2HueGold, 0.36, 0.36, 0.36, s * 10.5, 1.52, 4.0);
  }
  const w2HueStoneM = new THREE.Mesh(mergeNormalized(w2HueStone), ctx.materials.stone);
  w2HueStoneM.castShadow = false;
  const w2HueGoldM = new THREE.Mesh(mergeNormalized(w2HueGold), ctx.materials.gold);
  w2HueGoldM.castShadow = false;
  const w2HueCrimM = new THREE.Mesh(mergeNormalized(w2HueCrimson), ctx.materials.crimsonLacquer);
  w2HueCrimM.castShadow = false;
  const w2HueWoodM = new THREE.Mesh(mergeNormalized(w2HueWood), ctx.materials.darkWood);
  w2HueWoodM.castShadow = false;
  group.add(w2HueStoneM, w2HueGoldM, w2HueCrimM, w2HueWoodM);

  // Wave 3 Upgrades (Items 769–776): Kinh Thành Huế Core glazed dragon balustrades, Cầu Trung Đạo cheeks,
  // twin bronze Đỉnh, Tả/Hữu Vu colonnade posts, Cửu Đỉnh curb, Thái Bình Lâu lanterns & Ngọ Môn banners
  const w3HueStone: THREE.BufferGeometry[] = [];
  const w3HueGold: THREE.BufferGeometry[] = [];
  const w3HueCrimson: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // 769–770: Glazed dragon balustrades & Cầu Trung Đạo moat-bridge cheek walls with lotus posts
    addBox(w3HueStone, 0.36, 0.78, 6.2, s * 3.4, 0.42, gateZ + 6.5);
    addBox(w3HueGold, 0.42, 0.24, 6.3, s * 3.4, 0.90, gateZ + 6.5);
    addBox(w3HueStone, 0.36, 0.85, 7.2, s * 3.6, 0.48, 4.0);
    addCyl(w3HueGold, 0.16, 0.20, 0.42, 5, s * 3.6, 1.05, 0.6);
    addCyl(w3HueGold, 0.16, 0.20, 0.42, 5, s * 3.6, 1.05, 7.4);
    // 771–772: Twin bronze/gold Đỉnh cauldrons & Tả/Hữu Vu veranda colonnade posts
    addCyl(w3HueStone, 0.55, 0.62, 0.32, 6, s * 5.8, 0.16, gateZ + 18.5);
    addCyl(w3HueGold, 0.42, 0.32, 0.72, 6, s * 5.8, 0.68, gateZ + 18.5);
    addCyl(w3HueCrimson, 0.14, 0.16, 3.8, 6, s * 14.2, 1.90, gateZ + 22.0);
    // 774–776: Thái Bình Lâu stone lanterns, Ngọ Môn ceremonial banner standards & Hồ Thái Dịch coping
    addBox(w3HueStone, 0.48, 1.25, 0.48, s * 16.5, 0.62, -16.5);
    addCyl(w3HueCrimson, 0.06, 0.08, 3.2, 5, s * 7.8, 1.60, gateZ - 5.5);
    addBox(w3HueGold, 0.42, 0.85, 0.10, s * 7.8, 2.75, gateZ - 5.5);
    addBox(w3HueStone, 12.0, 0.24, 0.42, s * 11.0, 0.12, 8.2);
  }
  // 773: Cửu Đỉnh paved ceremonial terrace curb & central Cao Đỉnh dais
  addBox(w3HueStone, 18.0, 0.22, 2.4, 0, 0.11, -11.5);
  addBox(w3HueStone, 2.4, 0.38, 2.4, 0, 0.32, -11.5);
  const w3HueStoneM = new THREE.Mesh(mergeNormalized(w3HueStone), ctx.materials.stone);
  w3HueStoneM.castShadow = false;
  const w3HueGoldM = new THREE.Mesh(mergeNormalized(w3HueGold), ctx.materials.gold);
  w3HueGoldM.castShadow = false;
  const w3HueCrimM = new THREE.Mesh(mergeNormalized(w3HueCrimson), ctx.materials.crimsonLacquer);
  w3HueCrimM.castShadow = false;
  group.add(w3HueStoneM, w3HueGoldM, w3HueCrimM);

  // Wave 4 Upgrades (Items 1167–1174): Kinh Thành Huế Core Trụ Biểu obelisks, rear Bình Phong,
  // Hiển Lâm Các bronze Đỉnh, Kỳ Đài sentry boxes, Kim Thủy landing skiff & Cửu Đỉnh lanterns
  const w4HueStone: THREE.BufferGeometry[] = [];
  const w4HueGold: THREE.BufferGeometry[] = [];
  const w4HueWood: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // 1167: Outer forecourt Trụ Biểu obelisks (grounded to terrain!)
    const [twx, twz] = localToWorld(s * 11.5, 42.5);
    const tGroundY = ctx.getHeight(twx, twz) - yBase;
    addBox(w4HueStone, 0.72, 4.4 + 0.40, 0.72, s * 11.5, tGroundY + (4.4 - 0.40) * 0.5, 42.5);
    addCone(w4HueGold, 0.42, 0.62, 5, s * 11.5, tGroundY + 4.72, 42.5);
    // 1169–1170: Hiển Lâm Các twin bronze/gold Đỉnh & Kỳ Đài base guardhouse sentry boxes
    addCyl(w4HueGold, 0.42, 0.34, 0.78, 6, hlcX + s * 4.2, 0.45, hlcZ + 8.5);
    addBox(w4HueStone, 2.2, 2.2, 2.2, flagX + s * 11.5, 1.10, flagZ - 8.5);
    // 1172–1174: Cửu Đỉnh corner lanterns & Ngọ Môn mounting blocks (grounded to terrain!)
    addBox(w4HueStone, 0.48, 1.35, 0.48, s * 9.5, 0.68, -11.5);
    addBox(w4HueGold, 0.36, 0.36, 0.36, s * 9.5, 1.52, -11.5);
    const [mwx, mwz] = localToWorld(s * 5.2, 44.0);
    const mGroundY = ctx.getHeight(mwx, mwz) - yBase;
    addBox(w4HueStone, 1.15, 0.52 + 0.30, 0.65, s * 5.2, mGroundY + (0.52 - 0.30) * 0.5, 44.0);
  }
  // 1168 & 1171: Rear courtyard Bình Phong spirit screen & Kim Thủy moat royal skiff
  addBox(w4HueStone, 4.8, 2.35, 0.48, 0, 1.18, -21.5);
  addBox(w4HueWood, 4.4, 0.42, 1.35, -14.0, -0.52, 30.0);
  const w4HueStoneM = new THREE.Mesh(mergeNormalized(w4HueStone), ctx.materials.stone);
  w4HueStoneM.castShadow = false;
  const w4HueGoldM = new THREE.Mesh(mergeNormalized(w4HueGold), ctx.materials.gold);
  w4HueGoldM.castShadow = false;
  const w4HueWoodM = new THREE.Mesh(mergeNormalized(w4HueWood), ctx.materials.darkWood);
  w4HueWoodM.castShadow = false;
  group.add(w4HueStoneM, w4HueGoldM, w4HueWoodM);

  // Wave 5 Upgrade (Item 1599): Kinh Thành Huế Core twin outer moat stone lantern piers & ceremonial cauldron
  const w5HueStone: THREE.BufferGeometry[] = [];
  const w5HueGold: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const [lwx, lwz] = localToWorld(s * 14.5, 34.0);
    const lGroundY = Math.min(0, ctx.getHeight(lwx, lwz) - yBase);
    const pierBotY = lGroundY - 0.40;
    const pierTopY = 1.55;
    const pierH = pierTopY - pierBotY;
    addBox(w5HueStone, 0.52, pierH, 0.52, s * 14.5, pierBotY + pierH * 0.5, 34.0);
    addBox(w5HueGold, 0.36, 0.38, 0.36, s * 14.5, pierTopY + 0.17, 34.0);
  }
  addCyl(w5HueGold, 0.46, 0.36, 0.82, 6, 0, 0.45, 22.0);
  const w5HueStoneM = new THREE.Mesh(mergeNormalized(w5HueStone), ctx.materials.stone);
  w5HueStoneM.castShadow = false;
  const w5HueGoldM = new THREE.Mesh(mergeNormalized(w5HueGold), ctx.materials.gold);
  w5HueGoldM.castShadow = false;
  group.add(w5HueStoneM, w5HueGoldM);

  group.add(
    stoneMesh,
    marbleMesh,
    brickMesh,
    batTrangMesh,
    crimsonMesh,
    centralRoofMesh,
    jadeRoofMesh,
    goldMesh,
    bronzeMesh,
    cuuDinhMesh,
    voidMesh,
    moatWaterMesh,
    flagMesh
  );
  group.position.set(cx, yBase, cz);
  group.rotation.y = Math.PI * 0.5;
  ctx.scene.add(group);
  return group;
}


export /**
 * 2. Phố cổ Hội An (175, 45): True T-shaped Chùa Cầu (~18m long x 4.6m wide, North Bắc Đế Trấn Võ
 *    shrine pavilion leaving walkway open end-to-end, arch-curved roof with zero air gap — Fixes Bug B8,
 *    sculpted Dog & Monkey guardians, LAI VIỄN KIỀU plaques, con_tien window grilles) +
 *    16 Row-Attached Heritage Tube Houses (5.2m frontage, stepped firewalls, Mắt cửa Hội An,
 *    calligraphy signboards, open ground-floor lantern/tailor/tea interiors, multi-cluster bougainvillea,
 *    stone quay stairs) + Hanging Silk Lantern Arcs + Floating Hoa Đăng + 4 Animated Sampan Boats.
 */
function buildHoiAnAncientTown(
  ctx: VietnamBuilderContext,
  animatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): THREE.Group {
  return buildHoiAnAncientTownComplex(ctx, animatedUniforms);
}
