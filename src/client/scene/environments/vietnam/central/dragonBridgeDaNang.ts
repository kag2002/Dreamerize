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
 * 3. Cầu Rồng Đà Nẵng (335, -35): Monumental 210m long x 18m wide steel-and-concrete bridge
 *    (x = 228..442, deck y = 8.5m, piers to -2.6m) + 26m-tall 5-wave Golden Dragon Spine +
 *    14m-tall Dragon Head at x ~ 418 + animated Fire-Breath / Water Mist Shader Plume.
 */
function buildDragonBridgeDaNang(
  ctx: VietnamBuilderContext,
  animatedUniforms: Array<{ uTime: { value: number } }>
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DragonBridgeDaNangComplex';

  const cz = -35;
  ctx.exclusionCircles.push({ x: 228, z: -35, r: 16.0 }, { x: 442, z: -35, r: 16.0 });

  const stoneParts: THREE.BufferGeometry[] = [];
  const asphaltParts: THREE.BufferGeometry[] = [];
  const steelParts: THREE.BufferGeometry[] = [];
  const cableParts: THREE.BufferGeometry[] = [];
  const lampPostParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const eyeParts: THREE.BufferGeometry[] = [];

  // Bridge elevation helper: flat y = 8.5m across [258..412], sloped ramps down to y = 2.0m banks at [228..258] & [412..442]
  const getDeckY = (x: number): number => {
    if (x <= 258) {
      const t = clamp01((x - 228) / 30);
      return THREE.MathUtils.lerp(2.0, 8.5, t);
    }
    if (x >= 412) {
      const t = clamp01((x - 412) / 30);
      return THREE.MathUtils.lerp(8.5, 2.0, t);
    }
    return 8.5;
  };

  // 1. FIX CR-01: 4 Spacious Wide Rounded-End Concrete Stadium Piers (replacing 7 crowded piers!)
  //    framing 3 grand asymmetric river arches (tallest 64m center arch) + 1 low west tail arch (ref 21_cau_rong_da_nang.jpg)!
  const pierXs = [264, 308, 372, 412];
  for (const px of pierXs) {
    const topY = getDeckY(px) - 0.85;
    const botY = -2.6;
    const h = topY - botY;
    // Wide monolithic concrete stadium pier body + rounded semicircular cutwater ends
    addBox(stoneParts, 3.2, h, 13.6, px, botY + h * 0.5, cz);
    for (const endZ of [-6.8, 6.8]) {
      addCyl(stoneParts, 1.6, 1.72, h, 8, px, botY + h * 0.5, cz + endZ);
    }
    // Flared stadium pier cap beam cradling under-deck dragon belly & girders
    addBox(stoneParts, 4.0, 1.15, 15.2, px, topY - 0.35, cz);
    for (const endZ of [-7.6, 7.6]) {
      addCyl(stoneParts, 2.0, 1.85, 1.15, 8, px, topY - 0.35, cz + endZ);
    }
  }
  // Solid riverbank approach abutments anchored into y = 2.0m banks
  addBox(stoneParts, 8.0, 4.2, 18.8, 229.0, 0.6, cz);
  addBox(stoneParts, 8.0, 4.2, 18.8, 441.0, 0.6, cz);

  // 2. Monumental 214m x 18m wide roadway deck, ramps, sidewalks, expansion joints & curved white streetlamps
  const deckSegs = 48;
  for (let i = 0; i < deckSegs; i++) {
    const x0 = 228 + (i / deckSegs) * 214;
    const x1 = 228 + ((i + 1) / deckSegs) * 214;
    const xm = (x0 + x1) * 0.5;
    const y0 = getDeckY(x0);
    const y1 = getDeckY(x1);
    const ym = (y0 + y1) * 0.5;
    const len = Math.hypot(x1 - x0, y1 - y0) + 0.14;
    const tiltZ = Math.atan2(y1 - y0, x1 - x0);

    // FIX CR-04 + CR-05: Modern charcoal-grey 6-lane asphalt deck + sleek open steel railing bars (not solid box walls!)
    addBox(asphaltParts, len, 0.34, 15.2, xm, ym - 0.17, cz, 0, 0, tiltZ);
    addBox(stoneParts, len, 0.62, 18.0, xm, ym - 0.65, cz, 0, 0, tiltZ);
    for (const sz of [-8.65, 8.65]) {
      // Open horizontal top & mid steel rail bars instead of solid 0.95m wall
      addBox(steelParts, len, 0.14, 0.14, xm, ym + 0.92, cz + sz, 0, 0, tiltZ);
      addBox(steelParts, len, 0.10, 0.10, xm, ym + 0.52, cz + sz, 0, 0, tiltZ);
      addBox(stoneParts, len, 0.28, 1.5, xm, ym + 0.14, cz + sz * 0.92, 0, 0, tiltZ);
    }
    for (const gz of [-5.2, 5.2]) {
      addBox(steelParts, len, 0.82, 0.68, xm, ym - 1.15, cz + gz, 0, 0, tiltZ);
    }
    addBox(steelParts, len, 0.46, 1.65, xm, ym + 0.23, cz, 0, 0, tiltZ);

    // Curved white deck streetlamps along both outer sidewalks every ~22m
    if (i > 2 && i < deckSegs - 2 && i % 5 === 0) {
      for (const side of [-1, 1]) {
        const lampZ = cz + side * 8.45;
        const lampCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(xm, ym + 0.25, lampZ),
          new THREE.Vector3(xm, ym + 4.4, lampZ),
          new THREE.Vector3(xm, ym + 6.3, lampZ - side * 0.45),
          new THREE.Vector3(xm, ym + 6.7, lampZ - side * 1.65)
        ]);
        lampPostParts.push(new THREE.TubeGeometry(lampCurve, 10, 0.10, 6, false));
        addBox(lampPostParts, 0.45, 0.14, 0.92, xm, ym + 6.62, lampZ - side * 1.95);
      }
    }
  }

  // 3. FIX CR-01 + Smooth C2 Continuous CatmullRom Dragon Spine:
  //    - West Tail (246..264): low graceful lotus tail peaking ~10.8m
  //    - West Main Arch (264..308): peak 20.6m
  //    - Grand Center Arch (308..372): tallest peak 26.8m
  //    - East Main Arch (372..412): peak 20.4m
  //    - East Neck (412..422): soaring smoothly up into Dragon Head!
  const spineControlPts: THREE.Vector3[] = [
    new THREE.Vector3(246.0, 10.9, cz),
    new THREE.Vector3(254.0, 8.8, cz),
    new THREE.Vector3(264.0, 5.8, cz),
    new THREE.Vector3(275.0, 15.2, cz),
    new THREE.Vector3(286.0, 20.6, cz),
    new THREE.Vector3(297.0, 15.2, cz),
    new THREE.Vector3(308.0, 5.8, cz),
    new THREE.Vector3(322.0, 18.8, cz),
    new THREE.Vector3(340.0, 26.8, cz),
    new THREE.Vector3(358.0, 18.8, cz),
    new THREE.Vector3(372.0, 5.8, cz),
    new THREE.Vector3(382.0, 15.0, cz),
    new THREE.Vector3(392.0, 20.4, cz),
    new THREE.Vector3(402.0, 15.0, cz),
    new THREE.Vector3(412.0, 6.2, cz),
    new THREE.Vector3(417.0, 13.8, cz),
    new THREE.Vector3(421.5, 19.0, cz)
  ];
  const smoothSpineCurve = new THREE.CatmullRomCurve3(spineControlPts, false, 'centripetal', 0.5);

  // AUTHENTIC DA NANG DRAGON BRIDGE 5-TUBE SPATIAL STEEL ARCH SYSTEM:
  // Continuous, sleek, aerodynamic 5-tube bundle (1 dorsal + 2 mid-flank + 2 lower-belly tubes)
  // 1. Center Dorsal Spine Arch Tube (r = 0.72m)
  const spinePtsCenter = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y + 0.32, cz));
  const curveCenter = new THREE.CatmullRomCurve3(spinePtsCenter, false, 'centripetal', 0.5);
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      curveCenter,
      120,
      10,
      (t) => {
        if (t < 0.12) return THREE.MathUtils.lerp(0.48, 0.72, t / 0.12);
        if (t > 0.88) return THREE.MathUtils.lerp(0.72, 0.95, (t - 0.88) / 0.12);
        return 0.72;
      }
    )
  );

  // 2 & 3. Twin Mid-Flank Steel Arch Tubes (Left & Right, r = 0.52m, z = cz +- 1.25m)
  const spinePtsLeft = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y - 0.35, cz - 1.25));
  const curveLeft = new THREE.CatmullRomCurve3(spinePtsLeft, false, 'centripetal', 0.5);
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      curveLeft,
      120,
      8,
      (t) => {
        if (t < 0.12) return THREE.MathUtils.lerp(0.36, 0.52, t / 0.12);
        if (t > 0.88) return THREE.MathUtils.lerp(0.52, 0.68, (t - 0.88) / 0.12);
        return 0.52;
      }
    )
  );

  const spinePtsRight = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y - 0.35, cz + 1.25));
  const curveRight = new THREE.CatmullRomCurve3(spinePtsRight, false, 'centripetal', 0.5);
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      curveRight,
      120,
      8,
      (t) => {
        if (t < 0.12) return THREE.MathUtils.lerp(0.36, 0.52, t / 0.12);
        if (t > 0.88) return THREE.MathUtils.lerp(0.52, 0.68, (t - 0.88) / 0.12);
        return 0.52;
      }
    )
  );

  // 4 & 5. Twin Lower-Belly Keel Steel Arch Tubes (r = 0.36m, z = cz +- 0.62m) completing the authentic 5-tube Cầu Rồng arch
  for (const bellySide of [-1, 1]) {
    const spinePtsBelly = spineControlPts.map((p) => new THREE.Vector3(p.x, p.y - 0.80, cz + bellySide * 0.62));
    const curveBelly = new THREE.CatmullRomCurve3(spinePtsBelly, false, 'centripetal', 0.5);
    goldParts.push(
      createSmoothTaperedTubeGeometry(
        curveBelly,
        96,
        6,
        (t) => {
          if (t < 0.12) return THREE.MathUtils.lerp(0.24, 0.36, t / 0.12);
          if (t > 0.88) return THREE.MathUtils.lerp(0.36, 0.44, (t - 0.88) / 0.12);
          return 0.36;
        }
      )
    );
  }

  // 5. Flowing continuous dorsal flame-crest spine ribbon bridging smoothly over all 3 dragon arches
  const dorsalRibbonPts = curveCenter.getSpacedPoints(120).map((pt, idx) => {
    const t = idx / 120;
    const wave = 0.16 * Math.sin(t * Math.PI * 26.0);
    return new THREE.Vector3(pt.x, pt.y + 0.82 + wave, cz);
  });
  goldParts.push(
    createSmoothTaperedTubeGeometry(
      new THREE.CatmullRomCurve3(dorsalRibbonPts),
      120,
      6,
      (t) => 0.12 + 0.05 * Math.sin(t * Math.PI)
    )
  );

  // 6. Stylized Lý-Dynasty CNC Steel Flame-Crest Dorsal Fins (sleek swept-back flame blades)
  const crestFinShape = new THREE.Shape();
  crestFinShape.moveTo(-0.45, 0.0);
  crestFinShape.quadraticCurveTo(-0.15, 0.42, -0.62, 0.88);
  crestFinShape.quadraticCurveTo(-0.08, 0.72, 0.42, 0.42);
  crestFinShape.quadraticCurveTo(0.12, 0.14, 0.45, 0.0);
  crestFinShape.closePath();

  const sampleCount = 96;
  const spineSamples = smoothSpineCurve.getSpacedPoints(sampleCount);
  const zUnit = new THREE.Vector3(0, 0, 1);
  const tmpCollarQuat = new THREE.Quaternion();

  for (let i = 2; i < sampleCount - 2; i++) {
    const p = spineSamples[i];
    const prev = spineSamples[i - 1];
    const next = spineSamples[i + 1];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const slope = Math.atan2(tan.y, tan.x);

    // Sleek flame-crest fins placed rhythmically along the elevated crest of each arch
    if (i % 3 === 0 && p.y > getDeckY(p.x) + 1.8) {
      const fin = new THREE.ExtrudeGeometry(crestFinShape, { depth: 0.08, bevelEnabled: false, curveSegments: 4 });
      fin.translate(0, 0, -0.04);
      fin.rotateZ(slope);
      fin.translate(p.x, p.y + 1.05, cz);
      goldParts.push(fin);
    }

    // Aerodynamic web collar rings cradling the 5-tube truss bundle every 4 stations (~6.8m)
    if (i % 4 === 0) {
      const collar = new THREE.TorusGeometry(1.42, 0.08, 4, 8);
      tmpCollarQuat.setFromUnitVectors(zUnit, tan);
      collar.applyQuaternion(tmpCollarQuat);
      collar.translate(p.x, p.y - 0.22, cz);
      goldParts.push(collar);
    }

    // Parallel vertical silver-white suspender stay cables dropping from flank tubes to bridge deck
    if (i % 2 === 0 && p.y > getDeckY(p.x) + 1.6) {
      const deckY = getDeckY(p.x) + 0.25;
      const lowerFlankY = p.y - 0.35 - 0.52;
      const cableH = lowerFlankY - deckY;
      if (cableH > 0.5) {
        for (const zOff of [-1.25, 1.25]) {
          const cab = new THREE.CylinderGeometry(0.034, 0.034, cableH, 6, 1, true);
          cab.translate(p.x, deckY + cableH * 0.5, cz + zOff);
          cableParts.push(cab);
        }
      }
    }
  }

  // Sculpted Layered Steel-Plate Lotus-Bud Tail at West tip grounded cleanly at (246.5, 10.8, cz)
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.85, 0.75, 0, 2.75);
  petalShape.quadraticCurveTo(-0.85, 0.75, 0, 0);
  const petalHole = new THREE.Path();
  petalHole.absellipse(0, 1.15, 0.22, 0.45, 0, Math.PI * 2, false, 0);
  petalShape.holes.push(petalHole);
  for (let lt = 0; lt < 8; lt++) {
    const la = (lt / 8) * Math.PI * 2;
    const petalGeo = new THREE.ExtrudeGeometry(petalShape, { depth: 0.14, bevelEnabled: false, curveSegments: 8 });
    petalGeo.translate(0, 0, -0.07);
    petalGeo.rotateZ(Math.PI * 0.36);
    petalGeo.rotateX(la);
    petalGeo.translate(246.5, 10.8, cz);
    goldParts.push(petalGeo);
  }

  // 4. Rebuilt Lý-Dynasty Sculpted CNC Steel-Plate Dragon Head at East span (x ~ 418, y ~ 18.8, z = cz)
  const hx = 417.5;
  const hy = 18.8;
  const hz = cz;

  // Layered CNC-cut steel upper jaw & cranium profile with perforated circular cutouts (shape.holes!)
  const upperHeadShape = new THREE.Shape();
  upperHeadShape.moveTo(-1.2, -0.6);
  upperHeadShape.lineTo(1.2, -0.8);
  upperHeadShape.quadraticCurveTo(4.2, -0.5, 6.2, -0.1);
  // S-curved upturned Lý snout crest
  upperHeadShape.quadraticCurveTo(7.4, 0.5, 6.8, 2.3);
  upperHeadShape.quadraticCurveTo(6.1, 3.1, 5.2, 2.2);
  upperHeadShape.quadraticCurveTo(3.8, 1.5, 2.2, 2.3);
  upperHeadShape.quadraticCurveTo(0.4, 2.8, -1.2, 1.6);
  upperHeadShape.closePath();
  // Iconic circular CNC weight-relief perforations along jaw & cheek
  for (const [cxH, cyH, rH] of [
    [1.0, 0.7, 0.42],
    [2.5, 0.6, 0.36],
    [4.0, 0.65, 0.32],
    [5.3, 0.95, 0.26]
  ]) {
    const hole = new THREE.Path();
    hole.absarc(cxH, cyH, rH, 0, Math.PI * 2, false);
    upperHeadShape.holes.push(hole);
  }
  // 5 layered CNC steel plates forming the sculpted 3D width of the Lý Dragon Head
  for (const zPlate of [-1.45, -0.75, 0, 0.75, 1.45]) {
    const scaleX = 1.0 - Math.abs(zPlate) * 0.08;
    const plate = new THREE.ExtrudeGeometry(upperHeadShape, { depth: 0.24, bevelEnabled: false, curveSegments: 10 });
    plate.scale(scaleX, scaleX, 1.0);
    plate.translate(hx, hy, hz + zPlate - 0.12);
    goldParts.push(plate);
  }

  // Perforated CNC-cut lower jaw + pointed chin beard scroll
  const lowerJawShape = new THREE.Shape();
  lowerJawShape.moveTo(0.4, -0.6);
  lowerJawShape.lineTo(5.6, -1.8);
  lowerJawShape.quadraticCurveTo(6.2, -2.5, 4.8, -2.9);
  lowerJawShape.lineTo(0.2, -1.7);
  lowerJawShape.closePath();
  for (const [cxH, cyH, rH] of [
    [2.0, -1.5, 0.25],
    [3.5, -1.9, 0.22]
  ]) {
    const jh = new THREE.Path();
    jh.absarc(cxH, cyH, rH, 0, Math.PI * 2, false);
    lowerJawShape.holes.push(jh);
  }
  for (const zPlate of [-1.0, 0, 1.0]) {
    const jawPlate = new THREE.ExtrudeGeometry(lowerJawShape, { depth: 0.22, bevelEnabled: false, curveSegments: 8 });
    jawPlate.translate(hx, hy, hz + zPlate - 0.11);
    goldParts.push(jawPlate);
  }
  // FIX CR-02: Flat Layered CNC Steel Chin Beard Plates (replacing cone!) + Flat CNC Crown Scroll + 6 Pairs of Flat Steel Flame-Mane Blades
  const beardShape = new THREE.Shape();
  beardShape.moveTo(2.4, -2.0);
  beardShape.lineTo(5.6, -2.5);
  beardShape.lineTo(4.6, -3.5);
  beardShape.lineTo(5.2, -4.2);
  beardShape.lineTo(3.2, -3.6);
  beardShape.lineTo(2.1, -2.8);
  beardShape.closePath();
  for (const bz of [-0.75, 0, 0.75]) {
    const bPlate = new THREE.ExtrudeGeometry(beardShape, { depth: 0.16, bevelEnabled: false });
    bPlate.translate(hx, hy, hz + bz - 0.08);
    goldParts.push(bPlate);
  }
  addBox(goldParts, 4.6, 0.35, 3.1, hx + 2.2, hy + 1.4, hz);
  addBox(goldParts, 4.0, 0.28, 2.2, hx + 2.8, hy - 2.1, hz, 0, 0, -0.22);

  // Iconic Lý-Dynasty Flat CNC Steel Crown Scroll (*Mào bản thép dẹt cuộn tròn* — replacing TubeGeometry!)
  const crownFlatShape = new THREE.Shape();
  crownFlatShape.moveTo(1.8, 2.0);
  crownFlatShape.quadraticCurveTo(0.2, 5.2, -1.5, 6.2);
  crownFlatShape.quadraticCurveTo(-3.2, 5.4, -2.4, 3.8);
  crownFlatShape.quadraticCurveTo(-1.3, 3.4, -1.0, 4.5);
  crownFlatShape.quadraticCurveTo(-1.6, 4.9, -1.7, 4.3);
  crownFlatShape.quadraticCurveTo(-0.4, 4.8, 0.8, 2.0);
  crownFlatShape.closePath();
  for (const czOff of [-0.45, 0.45]) {
    const cPlate = new THREE.ExtrudeGeometry(crownFlatShape, { depth: 0.16, bevelEnabled: false, curveSegments: 8 });
    cPlate.translate(hx, hy, hz + czOff - 0.08);
    goldParts.push(cPlate);
  }

  // 6 Pairs of Swept Flat CNC Steel Flame-Mane Blades (*Lưỡi bờm thép dẹt xếp lớp* — replacing tubes!)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.6, -0.45);
  bladeShape.quadraticCurveTo(-2.4, 0.95, -5.2, 0.25);
  bladeShape.quadraticCurveTo(-2.2, -0.15, 0.6, -0.95);
  bladeShape.closePath();
  const maneLayers: Array<[number, number, number]> = [
    [-1.45, 1.85, 0.18],
    [1.45, 1.85, 0.18],
    [-1.65, 0.75, 0.05],
    [1.65, 0.75, 0.05],
    [-1.55, -0.45, -0.12],
    [1.55, -0.45, -0.12]
  ];
  for (const [mz, my, mRot] of maneLayers) {
    const blade = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.14, bevelEnabled: false, curveSegments: 6 });
    blade.rotateZ(mRot);
    blade.translate(hx + 0.4, hy + my, hz + mz - 0.07);
    goldParts.push(blade);
  }

  // Circular raised steel eye sockets holding Flush Silver-Blue Glass Heart Eyes + CNC Steel Teeth, Tongue/Fire-Nozzle, Nostril Scrolls & Neck Collar!
  for (const sz of [-1, 1]) {
    const eyeZ = hz + sz * 1.64;
    const socket = new THREE.TorusGeometry(0.68, 0.14, 5, 8);
    socket.translate(hx + 2.25, hy + 1.25, eyeZ);
    goldParts.push(socket);
    const heartEye = createHeartGeometry(0.54, 0.10);
    heartEye.translate(hx + 2.25, hy + 1.25, eyeZ + sz * 0.02);
    eyeParts.push(heartEye);
    // Flared nostril scroll rings on upturned Lý snout + upper/lower CNC steel teeth row
    const nostrilScroll = new THREE.TorusGeometry(0.32, 0.08, 4, 7);
    nostrilScroll.translate(hx + 5.95, hy + 1.85, hz + sz * 0.92);
    goldParts.push(nostrilScroll);
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      const tx = hx + 2.2 + tIdx * 0.85;
      addCone(goldParts, 0.16, 0.52, 4, tx, hy - 0.65, hz + sz * 1.15, Math.PI, 0, 0);
      addCone(goldParts, 0.14, 0.45, 4, tx, hy - 1.55 - tIdx * 0.18, hz + sz * 0.92, 0, 0, 0);
    }
  }
  // Internal steel fire-breath nozzle barrel & curled tongue plate inside open jaws
  addCyl(steelParts, 0.28, 0.34, 2.8, 8, hx + 4.1, hy - 0.72, hz, 0, 0, -Math.PI * 0.44);
  addBox(goldParts, 3.2, 0.16, 0.95, hx + 3.8, hy - 1.15, hz, 0, 0, 0.14);
  // Sculpted lotus-petal collar ring plates where the Dragon Neck emerges from the East bridge deck (x = 412)
  for (let cp = 0; cp < 6; cp++) {
    const ca = (cp / 6) * Math.PI * 2;
    addCone(goldParts, 0.55, 1.45, 4, 412.5 + Math.cos(ca) * 1.65, 9.1, hz + Math.sin(ca) * 1.65, 0, ca, -0.35);
  }

  // 5. Animated Alternating Fire-Breath & Water-Mist Spray Shader Plume
  const fireUniforms = {
    uTime: { value: 0.0 }
  };
  animatedUniforms.push(fireUniforms);

  // FIX CR-06: Tapered realistic Dragon Bridge fire/water plume (r = 3.2m, len = 15.5m) with natural breathing rest interval!
  const fireConeGeo = new THREE.ConeGeometry(3.2, 15.5, 12, 8, true);
  fireConeGeo.rotateZ(Math.PI * 0.5 + 0.18);
  fireConeGeo.translate(hx + 12.6, hy + 0.55, hz);

  const fireShaderMat = new THREE.ShaderMaterial({
    uniforms: fireUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float axial = 1.0 - uv.y;
        pos.y += sin(pos.x * 0.65 - uTime * 7.5) * 0.62 * axial;
        pos.z += cos(pos.x * 0.72 - uTime * 6.2) * 0.54 * axial;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        float fromMouth = 1.0 - vUv.y;
        float axialFade = smoothstep(0.0, 0.14, fromMouth) * pow(1.0 - smoothstep(0.18, 1.0, fromMouth), 1.45);
        float edgeFade = pow(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 1.35);

        float turb = sin(vUv.x * 18.0 + uTime * 9.0) * cos(fromMouth * 12.0 - uTime * 11.0);
        float flicker = 0.72 + 0.28 * sin(uTime * 13.0 + fromMouth * 6.0) + 0.16 * turb;

        // 16s realistic weekend show cycle: 5.5s fire breath -> 4.5s water mist -> 6.0s calm rest!
        float cycle = mod(uTime, 16.0);
        float activeMask = (1.0 - smoothstep(9.6, 10.4, cycle)) * smoothstep(0.0, 0.45, cycle);
        float mistMix = smoothstep(5.2, 5.8, cycle) * (1.0 - smoothstep(9.8, 10.4, cycle));

        vec3 fireCol = mix(vec3(1.0, 0.90, 0.42), vec3(1.0, 0.34, 0.05), smoothstep(0.05, 0.72, fromMouth));
        vec3 mistCol = mix(vec3(0.86, 0.96, 1.0), vec3(0.32, 0.82, 0.96), smoothstep(0.05, 0.78, fromMouth));
        vec3 col = mix(fireCol, mistCol, mistMix);
        float alpha = clamp(axialFade * edgeFade * flicker * activeMask * mix(0.84, 0.66, mistMix), 0.0, 0.88);
        gl_FragColor = vec4(col * mix(1.45, 1.20, mistMix), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(fireShaderMat);

  // 6. East Riverbank Park Icons: Refined Cá Chép Hóa Rồng White Marble Fountain + Cầu Tình Yêu 5-Heart Lantern Pier
  const parkMarbleParts: THREE.BufferGeometry[] = [];
  const parkWoodParts: THREE.BufferGeometry[] = [];
  const parkHeartParts: THREE.BufferGeometry[] = [];
  const carpX = 446.0;
  const carpZ = -16.0;
  ctx.exclusionCircles.push({ x: carpX, z: carpZ, r: 12.0 });
  // Octagonal stepped fountain basin + lotus pedestal base
  addCyl(parkMarbleParts, 3.2, 3.5, 0.95, 8, carpX, 2.05, carpZ);
  for (let lp = 0; lp < 10; lp++) {
    const a = (lp / 10) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.65, 7, 5);
    petal.scale(0.9, 1.35, 0.45);
    petal.rotateX(0.45);
    petal.rotateY(a);
    petal.translate(carpX + Math.sin(a) * 1.45, 3.05, carpZ + Math.cos(a) * 1.45);
    parkMarbleParts.push(petal);
  }
  // Seamless S-curved white-marble Carp-Dragon (*Cá Chép Hóa Rồng*) sculpted via continuous tapered spline loft
  const carpCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(carpX + 1.35, 4.1, carpZ),
    new THREE.Vector3(carpX + 0.55, 3.3, carpZ + 0.15),
    new THREE.Vector3(carpX - 0.55, 4.85, carpZ + 0.35),
    new THREE.Vector3(carpX + 0.32, 6.55, carpZ - 0.25),
    new THREE.Vector3(carpX - 0.38, 8.15, carpZ)
  ]);
  const smoothCarpDragon = createSmoothDragonParts(carpCurve, {
    baseRadius: 0.92,
    tubularSegments: 32,
    radialSegments: 8,
    headAt: 'end',
    includeLegs: false,
    dorsalCrestHeight: 0.42,
    crestWaveCount: 12
  });
  parkMarbleParts.push(
    ...smoothCarpDragon.bodyParts,
    ...smoothCarpDragon.accentParts,
    ...smoothCarpDragon.maneParts
  );
  // Sculpted carp pectoral & pelvic wave-fins (*vây ngực & vây bụng cá chép chạm sóng*) + 8 fountain water-jet spouts around basin rim!
  for (const side of [-1, 1]) {
    for (let ray = 0; ray < 3; ray++) {
      const finRay = new THREE.ConeGeometry(0.16, 1.35 - ray * 0.18, 4);
      finRay.scale(1.0, 1.0, 0.28);
      finRay.rotateZ(side * (0.85 + ray * 0.18));
      finRay.rotateX(-0.35);
      finRay.translate(carpX - 0.15, 4.95 - ray * 0.25, carpZ + side * (0.95 + ray * 0.12));
      parkMarbleParts.push(finRay);
    }
  }
  for (let j = 0; j < 8; j++) {
    const ja = (j / 8) * Math.PI * 2;
    const jx = carpX + Math.cos(ja) * 2.95;
    const jz = carpZ + Math.sin(ja) * 2.95;
    addCyl(parkMarbleParts, 0.08, 0.11, 0.42, 6, jx, 2.65, jz, -Math.sin(ja) * 0.55, 0, Math.cos(ja) * 0.55);
  }
  // Sculpted sweeping pectoral fins & forked lotus-fan carp tail
  for (const sz of [-1, 1]) {
    const finCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(carpX - 0.15, 5.4, carpZ + sz * 0.65),
      new THREE.Vector3(carpX - 0.55, 5.1, carpZ + sz * 1.45),
      new THREE.Vector3(carpX + 0.15, 4.55, carpZ + sz * 1.95)
    ]);
    parkMarbleParts.push(createSmoothTaperedTubeGeometry(finCurve, 10, 6, (t) => 0.34 * (1.0 - t * 0.72)));
  }
  const fanTail = new THREE.ConeGeometry(1.18, 1.95, 7);
  fanTail.scale(0.32, 1.0, 1.35);
  fanTail.rotateZ(-0.62);
  fanTail.translate(carpX + 1.48, 4.55, carpZ);
  parkMarbleParts.push(fanTail);
  // Water-arc spray jet curving out of Cá Chép Hóa Rồng's mouth into the Han River
  const jetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(carpX - 1.55, 8.2, carpZ),
    new THREE.Vector3(carpX - 4.2, 7.6, carpZ),
    new THREE.Vector3(carpX - 6.8, 4.2, carpZ),
    new THREE.Vector3(carpX - 8.2, 0.3, carpZ)
  ]);
  const waterJetMat = new THREE.MeshStandardMaterial({
    color: '#7ee6ff',
    roughness: 0.15
  });
  ctx.extraMaterials.push(waterJetMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 14, 0.16, 6, false), waterJetMat));

  // Cầu Tình Yêu pier extending West out over the Han River at z = -16 with railings & 5-heart red lantern clusters!
  addBox(parkWoodParts, 18.0, 0.28, 3.8, 435.0, 1.85, carpZ);
  steelParts.push(
    ...createPiercedBalustradeParts(426.2, carpZ - 1.75, 443.8, carpZ - 1.75, 1.98, 0.92, 'gold_pipe'),
    ...createPiercedBalustradeParts(426.2, carpZ + 1.75, 443.8, carpZ + 1.75, 1.98, 0.92, 'gold_pipe')
  );
  for (let px = 427; px <= 443; px += 4.0) {
    for (const pzOff of [-1.6, 1.6]) {
      addCyl(parkWoodParts, 0.14, 0.17, 4.2, 7, px, -0.1, carpZ + pzOff);
    }
    if (px < 442) {
      // Iconic Cầu Tình Yêu pillar with 5-heart red lantern cluster fanning out at top!
      addCyl(steelParts, 0.06, 0.075, 3.0, 6, px, 3.35, carpZ + 1.65);
      const heartOffsets: Array<[number, number, number]> = [
        [0, 5.15, 0],
        [-0.52, 4.72, 0.16],
        [0.52, 4.72, -0.16],
        [-0.36, 4.28, -0.18],
        [0.36, 4.28, 0.18]
      ];
      for (const [hxO, hyO, hzO] of heartOffsets) {
        const heartL = createHeartGeometry(0.32, 0.14);
        heartL.translate(px + hxO, hyO, carpZ + 1.65 + hzO);
        parkHeartParts.push(heartL);
      }
    }
  }
  const whiteMarbleMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;
  const parkWoodMat = ctx.materials.darkWood;
  const heartLanternMat = new THREE.MeshStandardMaterial({
    color: '#ff4252',
    emissive: new THREE.Color('#ff2942'),
    emissiveIntensity: 1.55,
    roughness: 0.30
  });
  ctx.extraMaterials.push(heartLanternMat);
  group.add(
    new THREE.Mesh(mergeNormalized(parkMarbleParts), whiteMarbleMat),
    new THREE.Mesh(mergeNormalized(lampPostParts), whiteMarbleMat),
    new THREE.Mesh(mergeNormalized(parkWoodParts), parkWoodMat),
    new THREE.Mesh(mergeNormalized(parkHeartParts), heartLanternMat)
  );

  // FIX CR-04 + CR-05: Modern painted industrial yellow steel (#e8ac14), smooth grey concrete piers (#aeb3b6),
  // charcoal 6-lane asphalt roadway (#383c42), and bright silver-white stay cables (#d2d8dc)!
  const modernConcreteMat = ctx.materials.stone;
  const asphaltDeckMat = ctx.materials.darkRoof;
  const dragonPaintYellowMat = ctx.materials.gold;
  const silverCableMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;

  const stoneMesh = new THREE.Mesh(mergeNormalized(stoneParts), modernConcreteMat);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  const asphaltMesh = new THREE.Mesh(mergeNormalized(asphaltParts), asphaltDeckMat);
  asphaltMesh.receiveShadow = true;

  const steelMesh = new THREE.Mesh(mergeNormalized(steelParts), ctx.materials.granite);
  steelMesh.castShadow = true;

  const cableMesh = new THREE.Mesh(mergeNormalized(cableParts), silverCableMat);

  const goldMesh = new THREE.Mesh(mergeNormalized(goldParts), dragonPaintYellowMat);
  goldMesh.castShadow = true;

  const dragonEyeMat = new THREE.MeshStandardMaterial({
    color: '#b8c8d4',
    roughness: 0.22,
    metalness: 0.45
  });
  ctx.extraMaterials.push(dragonEyeMat);
  const eyeMesh = new THREE.Mesh(mergeNormalized(eyeParts), dragonEyeMat);

  const fireMesh = new THREE.Mesh(fireConeGeo, fireShaderMat);
  fireMesh.name = 'DragonBridgeFireBreath';

  group.add(stoneMesh, asphaltMesh, steelMesh, cableMesh, goldMesh, eyeMesh, fireMesh);
  // P1 Cầu Rồng Đà Nẵng Motif Upgrades (`MT-046`..`MT-052`): Lotus tail crown (`HV-C01`/`HV-C03`) & wave plinth (`HV-D06`)
  // + Items 157–168: Lý-Dynasty Đầu Rồng whiskers & Ngọc Minh Châu pearl, stylized Đuôi Rồng tail fin, 6-lane dashed markings,
  //   West bank Công Viên Bờ Tây Sông Hàn promenade, Du Thuyền Sông Hàn cruise boat, approach flagpoles, LED edge accents & embankment steps!
  const dbMotifGold = new THREE.Mesh(
    mergeNormalized([
      ...createLotusPetalRingParts(258, 9.2, cz, 1.45, 10, 1, true),
      // 157: Dragon whiskers (Râu Rồng) & glowing Ngọc Minh Châu pearl in front of dragon head
      new THREE.CylinderGeometry(0.06, 0.10, 3.2, 6).rotateZ(0.85).translate(425.5, 19.6, cz - 1.15),
      new THREE.CylinderGeometry(0.06, 0.10, 3.2, 6).rotateZ(0.85).translate(425.5, 19.6, cz + 1.15),
      new THREE.SphereGeometry(0.68, 8, 6).translate(427.4, 20.6, cz),
      // 158: Stylized lotus-flower Đuôi Rồng tail fin radiating at West end (x = 246)
      new THREE.ConeGeometry(1.15, 2.8, 5).rotateZ(0.92).translate(244.8, 11.4, cz),
      // 164: Decorative golden LED strip accents along bridge outer concrete edge beams
      new THREE.BoxGeometry(154.0, 0.18, 0.14).translate(335.0, 7.95, cz - 9.05),
      new THREE.BoxGeometry(154.0, 0.18, 0.14).translate(335.0, 7.95, cz + 9.05)
    ]),
    ctx.materials.gold
  );
  dbMotifGold.castShadow = false;
  group.add(dbMotifGold);

  // 159–161, 165–168: West bank Công Viên Bờ Tây Sông Hàn promenade, East bank Du Thuyền Sông Hàn cruise boat,
  // approach plaza flagpoles, embankment steps & 6-lane roadway dashed white lane markings!
  const dbExtraMarble: THREE.BufferGeometry[] = [];
  for (let lx = 262; lx <= 408; lx += 8.0) {
    for (const lz of [-4.8, -2.4, 2.4, 4.8]) {
      dbExtraMarble.push(new THREE.BoxGeometry(3.2, 0.04, 0.14).translate(lx, 8.53, cz + lz));
    }
  }
  // West bank landscaped riverside promenade & beveled stone seawall (x = 216..228)
  const seawallShape = new THREE.Shape();
  seawallShape.moveTo(-5.25, -1.2);
  seawallShape.lineTo(5.25, -1.2);
  seawallShape.lineTo(5.25, 1.2);
  seawallShape.lineTo(-5.25, 1.2);
  seawallShape.closePath();
  const seawallGeo = new THREE.ExtrudeGeometry(seawallShape, {
    depth: 38.0,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 2
  });
  seawallGeo.translate(221.5, 0.85, cz - 19.0);
  const parapetShape = new THREE.Shape();
  parapetShape.moveTo(-0.7, -0.425);
  parapetShape.lineTo(0.7, -0.425);
  parapetShape.lineTo(0.7, 0.425);
  parapetShape.lineTo(-0.7, 0.425);
  parapetShape.closePath();
  const parapetGeo = new THREE.ExtrudeGeometry(parapetShape, {
    depth: 38.0,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  parapetGeo.translate(226.4, 2.15, cz - 19.0);
  dbExtraMarble.push(
    seawallGeo,
    parapetGeo,
    // Approach plaza flagpoles & stone embankment steps
    new THREE.CylinderGeometry(0.08, 0.12, 8.5, 6).translate(227.5, 6.2, cz - 11.0),
    new THREE.CylinderGeometry(0.08, 0.12, 8.5, 6).translate(442.5, 6.2, cz + 11.0),
    new THREE.BoxGeometry(3.6, 0.45, 5.5).translate(442.0, 0.95, cz - 14.0)
  );
  const dbExtraMesh = new THREE.Mesh(mergeNormalized(dbExtraMarble), whiteMarbleMat);
  dbExtraMesh.castShadow = false;
  dbExtraMesh.receiveShadow = true;
  group.add(dbExtraMesh);

  // 166: Illuminated Du Thuyền Sông Hàn river cruise boat moored along East promenade (x = 428, z = -12)
  const cruiseParts: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(12.5, 1.35, 3.6).translate(428.0, 0.68, cz + 22.0),
    new THREE.BoxGeometry(9.2, 1.45, 3.0).translate(428.0, 2.05, cz + 22.0)
  ];
  const cruiseMesh = new THREE.Mesh(mergeNormalized(cruiseParts), parkWoodMat);
  cruiseMesh.castShadow = false;
  group.add(cruiseMesh);

  // Wave 2 Upgrades (Items 361–370): Cá Chép Hóa Rồng 7.5m Marble Fountain, Cầu Tình Yêu Pier
  // with Heart Lantern Lamp-Posts & Golden Photo Arch, Bến Du Thuyền Kiosk, West Park & Bridge Planters
  const w2DbMarble: THREE.BufferGeometry[] = [];
  const w2DbGold: THREE.BufferGeometry[] = [];
  const w2DbCrimson: THREE.BufferGeometry[] = [];
  const w2DbWood: THREE.BufferGeometry[] = [];
  // 361–362: Tượng Cá Chép Hóa Rồng (7.5m white-marble Carp-Dragon fountain sculpture on stepped octagonal pedestal at 434, cz - 14.5)
  const ccX = 434.0;
  const ccZ = cz - 14.5;
  addCyl(w2DbMarble, 2.6, 2.9, 0.65, 6, ccX, 0.85, ccZ);
  addCyl(w2DbMarble, 1.5, 1.85, 1.15, 6, ccX, 1.72, ccZ);
  addCyl(w2DbMarble, 0.85, 1.15, 3.8, 6, ccX, 4.15, ccZ, 0, 0, 0.18);
  addCone(w2DbMarble, 1.15, 1.85, 5, ccX - 0.55, 6.55, ccZ, 0, 0, 0.55);
  addBox(w2DbMarble, 1.55, 1.15, 1.25, ccX - 0.85, 5.85, ccZ);
  // 363–365: Cầu Tình Yêu arched wooden Love Bridge pier (423.5, cz - 14.5) with grounded pilings, crimson heart lantern posts & golden heart arch
  addBox(w2DbWood, 16.5, 0.32, 3.8, 423.5, 1.25, ccZ);
  for (let lp = 0; lp < 4; lp++) {
    const lx = 417.0 + lp * 4.2;
    for (const s of [-1, 1]) {
      addCyl(w2DbWood, 0.13, 0.16, 3.3, 6, lx, -0.35, ccZ + s * 1.65);
      addCyl(w2DbGold, 0.05, 0.07, 2.8, 5, lx, 2.65, ccZ + s * 1.72);
      addBox(w2DbCrimson, 0.38, 0.42, 0.18, lx, 4.05, ccZ + s * 1.72, 0, 0, Math.PI * 0.25);
    }
  }
  addBox(w2DbGold, 0.16, 2.6, 0.16, 415.6, 2.55, ccZ - 1.4);
  addBox(w2DbGold, 0.16, 2.6, 0.16, 415.6, 2.55, ccZ + 1.4);
  addBox(w2DbGold, 0.18, 0.28, 3.1, 415.6, 3.85, ccZ);
  // 366–370: Bến Du Thuyền ticket kiosk, cruise sun-deck lanterns, West bank park pergola/benches, flat-span guardrail trim & approach Hoa Giấy planters
  addBox(w2DbWood, 3.2, 2.4, 2.6, 436.0, 2.15, cz + 22.0);
  addCone(w2DbCrimson, 1.65, 0.55, 6, 436.0, 3.60, cz + 22.0);
  addBox(w2DbGold, 8.8, 0.12, 2.8, 428.0, 3.15, cz + 22.0);
  for (const s of [-1, 1]) {
    // 368: West bank Công Viên Bờ Tây benches & grounded 4-post pergola frame
    addBox(w2DbMarble, 2.2, 0.48, 0.65, 222.0, 2.25, cz + s * 12.0);
    for (const px of [-1.6, 1.6]) {
      for (const pz of [-1.6, 1.6]) {
        addCyl(w2DbWood, 0.09, 0.11, 2.65, 6, 222.0 + px, 3.15, cz + s * 12.0 + pz);
      }
    }
    addBox(w2DbWood, 3.6, 0.16, 3.6, 222.0, 4.45, cz + s * 12.0);
    // 369–370: Flat-span golden top-rail accent (x = 266..280, y = 9.48 flush atop 8.5m deck railing!) & Hoa Giấy stone planters
    addBox(w2DbGold, 14.0, 0.12, 0.12, 273.0, 9.48, cz + s * 8.65);
    addBox(w2DbMarble, 1.45, 0.58, 1.45, 441.5, 2.15, cz + s * 7.5);
    addCone(w2DbCrimson, 0.68, 0.72, 5, 441.5, 2.82, cz + s * 7.5);
  }
  const w2DbMarbleM = new THREE.Mesh(mergeNormalized(w2DbMarble), whiteMarbleMat);
  w2DbMarbleM.castShadow = false;
  const w2DbGoldM = new THREE.Mesh(mergeNormalized(w2DbGold), ctx.materials.gold);
  w2DbGoldM.castShadow = false;
  const w2DbCrimM = new THREE.Mesh(mergeNormalized(w2DbCrimson), ctx.materials.crimsonLacquer);
  w2DbCrimM.castShadow = false;
  const w2DbWoodM = new THREE.Mesh(mergeNormalized(w2DbWood), parkWoodMat);
  w2DbWoodM.castShadow = false;
  group.add(w2DbMarbleM, w2DbGoldM, w2DbCrimM, w2DbWoodM);

  // Wave 3 Upgrades (Items 721–740): Đà Nẵng APEC Park Kite-Wing Dome, Dragon Bridge Fire-Water
  // Nozzle Manifold inside Dragon Jaw, Han River Promenades, Streetlamps, Pergola & Approach Gantries
  const w3DbMarble: THREE.BufferGeometry[] = [];
  const w3DbGold: THREE.BufferGeometry[] = [];
  const w3DbCrimson: THREE.BufferGeometry[] = [];
  const w3DbWood: THREE.BufferGeometry[] = [];

  // 721–725: Công Viên APEC Đà Nẵng (APEC Park) terraced plaza & iconic white arched kite-wing dome (224.0, cz + 26.0)
  const apX = 224.0;
  const apZ = cz + 26.0;
  const apY = Math.max(
    ctx.getHeight(apX, apZ),
    ctx.getHeight(apX - 8.0, apZ - 7.0),
    ctx.getHeight(apX + 8.0, apZ - 7.0),
    ctx.getHeight(apX - 8.0, apZ + 7.0),
    ctx.getHeight(apX + 8.0, apZ + 7.0)
  );
  // 721: Stepped stone plaza terrace with deep retaining skirt
  addBox(w3DbMarble, 17.5, 5.2, 15.0, apX, apY - 2.45, apZ);
  // 722–723: Iconic white arched kite-wing dome canopy (Mái Vòm Cánh Diều) & 4 grounded flared support columns
  addBox(w3DbMarble, 13.5, 0.42, 9.8, apX, apY + 5.45, apZ, 0, 0, 0.08);
  addBox(w3DbMarble, 11.2, 0.36, 7.6, apX, apY + 6.05, apZ, 0, 0, -0.06);
  for (const axO of [-5.2, 5.2]) {
    for (const azO of [-3.6, 3.6]) {
      addCyl(w3DbMarble, 0.38, 0.24, 5.65, 6, apX + axO, apY + 2.75, apZ + azO);
    }
  }
  // 724–725: Tiered amphitheater seating steps & sculptural modern white-marble APEC art totems
  addBox(w3DbMarble, 7.6, 0.45, 1.45, apX, apY + 0.38, apZ - 4.8);
  addBox(w3DbMarble, 7.6, 0.90, 1.25, apX, apY + 0.62, apZ - 6.0);
  addCyl(w3DbMarble, 0.28, 0.42, 2.45, 5, apX + 6.8, apY + 1.38, apZ + 5.2);
  addCyl(w3DbGold, 0.36, 0.36, 0.16, 6, apX + 6.8, apY + 2.75, apZ + 5.2, Math.PI * 0.5);

  // 726–728: Cầu Rồng authentic Fire-and-Water Nozzle Manifold inside Dragon's open jaw & fuel/water pressure pipes
  addCyl(w3DbGold, 0.28, 0.36, 1.45, 6, 415.6, 15.85, cz, 0, 0, Math.PI * 0.5);
  addCyl(w3DbCrimson, 0.18, 0.18, 0.65, 6, 416.3, 15.85, cz, 0, 0, Math.PI * 0.5);
  for (const s of [-1, 1]) {
    addCyl(w3DbGold, 0.09, 0.09, 3.2, 5, 413.4, 15.45, cz + s * 0.38, 0, 0, Math.PI * 0.46);
    addCone(w3DbGold, 0.16, 0.48, 4, 415.2, 16.35, cz + s * 0.52);
  }

  // 729–740: Bridge pier uplight housings, West & East Han River promenades, curved streetlamps, East pergola,
  // Cá Chép corner finials, floating finger-pier, cruise helm house, approach gantries & floral planters
  for (const px of [285, 325, 365, 405]) {
    addBox(w3DbGold, 0.55, 0.38, 0.55, px, 2.35, cz - 7.8);
    addBox(w3DbGold, 0.55, 0.38, 0.55, px, 2.35, cz + 7.8);
  }
  for (const s of [-1, 1]) {
    // 731–732: West Han River promenade viewing terrace, curved waterfront lamps & benches
    addBox(w3DbMarble, 2.8, 0.45, 8.5, 228.5, 1.95, cz + s * 16.0);
    addCyl(w3DbGold, 0.07, 0.10, 3.8, 5, 229.2, 3.85, cz + s * 14.0);
    addBox(w3DbWood, 0.58, 0.46, 2.0, 227.8, 2.38, cz + s * 16.0);
    // 733–736: East Han River viewing deck, Cầu Tình Yêu bollards & Cá Chép corner lotus posts
    addBox(w3DbMarble, 3.2, 0.42, 6.8, 438.0, 1.85, ccZ + s * 6.5);
    addCyl(w3DbMarble, 0.18, 0.22, 0.95, 5, ccX + 2.8, 1.65, ccZ + s * 2.8);
    addCyl(w3DbGold, 0.16, 0.20, 0.92, 5, 431.2, 1.72, ccZ + s * 2.2);
    // 739–740: Bridge East/West approach heritage gantry pillars & floral planter beds
    addCyl(w3DbGold, 0.22, 0.28, 5.2, 6, 444.0, 4.45, cz + s * 9.5);
    addBox(w3DbMarble, 1.45, 0.55, 2.4, 226.5, 2.15, cz + s * 21.0);
    addCone(w3DbCrimson, 0.65, 0.72, 5, 226.5, 2.80, cz + s * 21.0);
  }
  // 734 & 737–738: East promenade shaded timber pergola (with stone base deck & grounded columns!), floating boarding finger-pier & cruise helm house
  addBox(w3DbMarble, 4.4, 2.2, 4.4, 439.5, 0.55, ccZ);
  addBox(w3DbWood, 3.8, 0.16, 3.8, 439.5, 4.35, ccZ);
  for (const pxO of [-1.6, 1.6]) {
    for (const pzO of [-1.6, 1.6]) {
      addCyl(w3DbWood, 0.09, 0.11, 2.95, 5, 439.5 + pxO, 2.95, ccZ + pzO);
    }
  }
  addBox(w3DbWood, 6.2, 0.24, 1.85, 430.5, 0.52, cz + 17.5);
  addBox(w3DbMarble, 2.4, 1.35, 1.85, 424.5, 3.85, cz + 22.0);
  addBox(w3DbGold, 0.35, 0.42, 19.6, 444.0, 7.05, cz);

  const w3DbMarbleM = new THREE.Mesh(mergeNormalized(w3DbMarble), whiteMarbleMat);
  w3DbMarbleM.castShadow = false;
  const w3DbGoldM = new THREE.Mesh(mergeNormalized(w3DbGold), ctx.materials.gold);
  w3DbGoldM.castShadow = false;
  const w3DbCrimM = new THREE.Mesh(mergeNormalized(w3DbCrimson), ctx.materials.crimsonLacquer);
  w3DbCrimM.castShadow = false;
  const w3DbWoodM = new THREE.Mesh(mergeNormalized(w3DbWood), parkWoodMat);
  w3DbWoodM.castShadow = false;
  group.add(w3DbMarbleM, w3DbGoldM, w3DbCrimM, w3DbWoodM);

  // Wave 4 Upgrades (Items 1121–1140): Han River East Cultural Stage, Sơn Trà Night Market,
  // APEC Park Lotus Fountain, 2nd Han River Cruise Boat & Channel Beacon
  const w4DbMarble: THREE.BufferGeometry[] = [];
  const w4DbGold: THREE.BufferGeometry[] = [];
  const w4DbCrimson: THREE.BufferGeometry[] = [];
  const w4DbWood: THREE.BufferGeometry[] = [];
  // 1121–1123: Sân Khấu Bờ Đông Sông Hàn (Han River East Cultural Stage at 448, -56)
  const stgX = 448.0;
  const stgZ = -56.0;
  const stgY = Math.max(ctx.getHeight(stgX, stgZ), ctx.getHeight(stgX - 5.0, stgZ - 4.0), ctx.getHeight(stgX + 5.0, stgZ + 4.0));
  addBox(w4DbMarble, 10.6, 4.6, 8.6, stgX, stgY - 2.1, stgZ);
  addBox(w4DbWood, 8.6, 0.35, 5.2, stgX, stgY + 0.38, stgZ - 1.2);
  addBox(w4DbGold, 8.2, 3.4, 0.45, stgX, stgY + 2.25, stgZ - 3.6);
  for (let br = 0; br < 3; br++) {
    addBox(w4DbWood, 7.6, 0.45, 0.58, stgX, stgY + 0.45, stgZ + 1.6 + br * 1.15);
  }
  // 1124–1125: Chợ Đêm Sơn Trà (Sơn Trà Night Market 3 shaded booths at 454, -34)
  for (let mb = -1; mb <= 1; mb++) {
    const mz = -34.0 + mb * 4.4;
    addBox(w4DbWood, 2.8, 0.85, 3.4, 454.0, 2.35, mz);
    addBox(w4DbCrimson, 3.2, 0.20, 3.8, 454.0, 4.35, mz);
    for (const pxO of [-1.3, 1.3]) {
      for (const pzO of [-1.5, 1.5]) {
        addCyl(w4DbWood, 0.05, 0.06, 2.55, 5, 454.0 + pxO, 3.15, mz + pzO);
      }
    }
  }
  // 1126–1128: APEC Park lotus reflecting pool & benches
  addCyl(w4DbMarble, 2.4, 2.6, 0.42, 6, apX - 8.5, apY + 0.35, apZ + 8.5);
  addCone(w4DbGold, 0.85, 1.45, 6, apX - 8.5, apY + 1.25, apZ + 8.5);
  // 1129–1135, 1140: Love Bridge heart arch, 2nd Han River cruise boat (428, -4) & river navigation buoy
  addBox(w4DbGold, 0.16, 2.8, 3.4, 428.0, 3.45, carpZ);
  addBox(w4DbWood, 11.5, 1.25, 3.4, 428.0, 0.65, -4.0);
  addBox(w4DbMarble, 8.6, 1.35, 2.8, 428.0, 1.95, -4.0);
  addCyl(w4DbCrimson, 0.72, 0.85, 1.35, 6, 340.0, 0.65, -12.0);
  addCone(w4DbGold, 0.32, 0.55, 5, 340.0, 1.62, -12.0);

  const w4DbMarbleM = new THREE.Mesh(mergeNormalized(w4DbMarble), whiteMarbleMat);
  w4DbMarbleM.castShadow = false;
  const w4DbGoldM = new THREE.Mesh(mergeNormalized(w4DbGold), ctx.materials.gold);
  w4DbGoldM.castShadow = false;
  const w4DbCrimM = new THREE.Mesh(mergeNormalized(w4DbCrimson), ctx.materials.crimsonLacquer);
  w4DbCrimM.castShadow = false;
  const w4DbWoodM = new THREE.Mesh(mergeNormalized(w4DbWood), parkWoodMat);
  w4DbWoodM.castShadow = false;
  group.add(w4DbMarbleM, w4DbGoldM, w4DbCrimM, w4DbWoodM);

  // Wave 5 Upgrades (Items 1521–1545): Han River Promenade Light Pylons, Viewing Balcony,
  // Dragon Bridge Lighting & Spectator Plazas, APEC Park Sculpture Garden & 3rd Dinner-Cruise Vessel
  const w5DbMarble: THREE.BufferGeometry[] = [];
  const w5DbGold: THREE.BufferGeometry[] = [];
  const w5DbCrimson: THREE.BufferGeometry[] = [];
  const w5DbWood: THREE.BufferGeometry[] = [];

  // 1521–1526: 6 sculpted golden-arch Han River promenade light pylons
  for (const lz of [-44.0, -24.0, -4.0]) {
    addCyl(w5DbGold, 0.08, 0.12, 4.6, 5, 346.0, 3.6, lz);
    addCone(w5DbGold, 0.34, 0.45, 5, 346.0, 6.05, lz);
    addCyl(w5DbGold, 0.08, 0.12, 4.6, 5, 442.0, 3.6, lz);
    addCone(w5DbGold, 0.34, 0.45, 5, 442.0, 6.05, lz);
  }
  // 1527–1529: Cantilevered marble Han River viewing balcony (444, -22) & benches + compass medallion
  const vbX = 444.0;
  const vbZ = -22.0;
  const vbY = Math.max(ctx.getHeight(vbX, vbZ), ctx.getHeight(vbX - 3.0, vbZ - 3.5), ctx.getHeight(vbX + 3.0, vbZ + 3.5));
  addBox(w5DbMarble, 6.4, 5.6, 7.6, vbX, vbY - 2.65, vbZ);
  addBox(w5DbGold, 0.10, 0.10, 7.4, vbX - 3.1, vbY + 1.15, vbZ);
  for (const bzO of [-2.4, 2.4]) {
    addBox(w5DbWood, 0.58, 0.46, 2.0, vbX + 1.8, vbY + 0.38, vbZ + bzO);
    addBox(w5DbWood, 0.58, 0.46, 2.0, 348.5, 1.95, bzO - 16.0);
  }
  addCyl(w5DbGold, 1.25, 1.25, 0.08, 6, 436.0, 1.85, carpZ);

  // 1530–1536: Dragon Bridge uplight sconces, East/West spectator terraces, Sơn Trà festival archway & 2 kiosks
  for (const ax of [356.0, 434.0]) {
    addBox(w5DbGold, 0.32, 0.52, 0.32, ax, 4.2, -32.0);
    addBox(w5DbGold, 0.32, 0.52, 0.32, ax, 4.2, -16.0);
  }
  addBox(w5DbMarble, 7.2, 0.65, 4.8, 446.0, 2.15, -14.0);
  addBox(w5DbMarble, 6.2, 0.55, 4.2, 344.0, 2.05, -14.0);
  // 1534: Sơn Trà crimson-and-gold festival archway
  addCyl(w5DbCrimson, 0.12, 0.14, 4.2, 5, 452.0, 3.6, -42.5);
  addCyl(w5DbCrimson, 0.12, 0.14, 4.2, 5, 456.0, 3.6, -42.5);
  addBox(w5DbGold, 4.6, 0.42, 0.36, 454.0, 5.72, -42.5);
  for (const kz of [-48.0, -20.5]) {
    addBox(w5DbWood, 2.6, 0.82, 3.0, 454.0, 2.35, kz);
    addBox(w5DbCrimson, 3.0, 0.20, 3.4, 454.0, 4.35, kz);
    for (const ox of [-1.2, 1.2]) {
      for (const oz of [-1.35, 1.35]) {
        addCyl(w5DbWood, 0.05, 0.06, 2.55, 5, 454.0 + ox, 3.15, kz + oz);
      }
    }
  }

  // 1537–1545: APEC Park 4 sculpture monuments, curved garden bench, 4-post pergola & 3rd Han River dinner-cruise vessel
  for (const [sx, sz] of [[-12.0, -6.5], [-12.0, 14.0], [10.5, -6.5], [10.5, 14.0]] as const) {
    addBox(w5DbMarble, 1.45, 0.72, 1.45, apX + sx, apY + 0.45, apZ + sz);
    addCone(w5DbGold, 0.55, 1.45, 5, apX + sx, apY + 1.52, apZ + sz);
  }
  addBox(w5DbMarble, 5.8, 0.52, 0.75, apX - 8.5, apY + 0.38, apZ + 12.8);
  // 1542: APEC 4-post shaded timber pergola (apX + 9.5, apZ + 8.5)
  addBox(w5DbWood, 4.2, 0.18, 3.4, apX + 9.5, apY + 3.05, apZ + 8.5);
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(w5DbWood, 0.08, 0.10, 3.05, 5, apX + 9.5 + ox, apY + 1.52, apZ + 8.5 + oz);
    }
  }
  // 1543–1545: 3rd Han River dinner-cruise vessel (422, 14) & twin channel spar-buoys
  addBox(w5DbWood, 12.0, 1.25, 3.6, 422.0, 0.65, 14.0);
  addBox(w5DbMarble, 8.8, 1.45, 2.8, 422.0, 1.98, 14.0);
  addBox(w5DbGold, 8.6, 0.18, 2.6, 422.0, 2.82, 14.0);
  addCyl(w5DbCrimson, 0.52, 0.65, 1.35, 5, 392.0, 0.65, 24.0);
  addCyl(w5DbGold, 0.52, 0.65, 1.35, 5, 412.0, 0.65, 24.0);

  const w5DbMarbleM = new THREE.Mesh(mergeNormalized(w5DbMarble), whiteMarbleMat);
  w5DbMarbleM.castShadow = false;
  const w5DbGoldM = new THREE.Mesh(mergeNormalized(w5DbGold), ctx.materials.gold);
  w5DbGoldM.castShadow = false;
  const w5DbCrimM = new THREE.Mesh(mergeNormalized(w5DbCrimson), ctx.materials.crimsonLacquer);
  w5DbCrimM.castShadow = false;
  const w5DbWoodM = new THREE.Mesh(mergeNormalized(w5DbWood), parkWoodMat);
  w5DbWoodM.castShadow = false;
  group.add(w5DbMarbleM, w5DbGoldM, w5DbCrimM, w5DbWoodM);

  // Wave 17 Real-Photo QC Upgrades (Cầu Rồng Đà Nẵng):
  // Diagonal 5-tube truss V-bracing struts, Lý-dynasty dragon arched eyebrow crests & lotus neck-collar plates,
  // West lotus-tail golden pistil finial, and Hàn River Bạch Đằng promenade granite seawall balustrade!
  const w17DbGold: THREE.BufferGeometry[] = [];
  const w17DbMarble: THREE.BufferGeometry[] = [];
  const w17DbSteel: THREE.BufferGeometry[] = [];

  for (let i = 6; i < sampleCount - 6; i += 6) {
    const p = spineSamples[i];
    if (p.y > getDeckY(p.x) + 2.0) {
      const pNext = spineSamples[Math.min(sampleCount - 1, i + 2)];
      for (const s of [-1, 1]) {
        // Diagonal V-bracing tying dorsal spine tube to mid-flank & lower-belly tubes
        addStrut(
          w17DbGold,
          new THREE.Vector3(p.x, p.y + 0.32, cz),
          new THREE.Vector3(pNext.x, pNext.y - 0.35, cz + s * 1.25),
          0.075,
          0.075,
          5
        );
        addStrut(
          w17DbGold,
          new THREE.Vector3(p.x, p.y - 0.35, cz + s * 1.25),
          new THREE.Vector3(pNext.x, pNext.y - 0.80, cz + s * 0.62),
          0.065,
          0.065,
          5
        );
      }
    }
  }
  // Lý-Dynasty dragon arched eyebrow scroll crests framing heart eyes + lotus tail inner pistil finial
  for (const s of [-1, 1]) {
    addBox(w17DbGold, 1.55, 0.22, 0.18, hx + 2.15, hy + 2.08, hz + s * 1.66, 0, 0, -0.22);
    addBox(w17DbGold, 0.95, 0.18, 0.16, hx + 1.15, hy + 2.28, hz + s * 1.66, 0, 0, 0.28);
  }
  addCone(w17DbGold, 0.58, 2.2, 6, 244.4, 11.55, cz, 0, 0, Math.PI * 0.42);
  // Bạch Đằng West Promenade granite seawall balustrade posts & twin steel safety rails (x = 226.4, z in [cz-18..cz+18])
  for (let pz = cz - 18.0; pz <= cz + 18.0; pz += 4.5) {
    if (Math.abs(pz - cz) < 9.5) continue; // Keep roadway approach clear
    addBox(w17DbMarble, 0.32, 1.08, 0.32, 226.4, 3.08, pz);
  }
  for (const segZ of [cz - 14.0, cz + 14.0]) {
    addBox(w17DbSteel, 0.10, 0.08, 8.8, 226.4, 3.48, segZ);
    addBox(w17DbSteel, 0.08, 0.06, 8.8, 226.4, 3.02, segZ);
  }
  const w17DbGoldM = new THREE.Mesh(mergeNormalized(w17DbGold), ctx.materials.gold);
  w17DbGoldM.castShadow = false;
  const w17DbMarbleM = new THREE.Mesh(mergeNormalized(w17DbMarble), whiteMarbleMat);
  w17DbMarbleM.castShadow = false;
  const w17DbSteelM = new THREE.Mesh(mergeNormalized(w17DbSteel), ctx.materials.granite);
  w17DbSteelM.castShadow = false;
  group.add(w17DbGoldM, w17DbMarbleM, w17DbSteelM);

  // Wave 23 Real-Photo QC Upgrades (Cầu Rồng Đà Nẵng — Bờ Đông Cầu Tình Yêu):
  // North-railing Love Lock Pier heart-shaped red lantern posts with wrought-iron branch arms,
  // gilded base collars, and clustered brass & crimson love padlocks clipped along both pier railings!
  const w23DbPost: THREE.BufferGeometry[] = [];
  const w23DbHeart: THREE.BufferGeometry[] = [];
  const w23DbGold: THREE.BufferGeometry[] = [];
  const w23DbCrim: THREE.BufferGeometry[] = [];

  for (const w23Px of [431.0, 435.0, 439.0]) {
    const w23Pz = carpZ - 1.65;
    // Grounded base flange + fluted iron post + gilded collar ring (deck top = 1.99)
    addCyl(w23DbPost, 0.12, 0.16, 0.24, 5, w23Px, 2.11, w23Pz);
    addCyl(w23DbGold, 0.11, 0.11, 0.10, 5, w23Px, 2.26, w23Pz);
    addCyl(w23DbPost, 0.055, 0.075, 2.95, 5, w23Px, 3.62, w23Pz);
    // Stylized branching wrought-iron lantern arms
    addBox(w23DbPost, 0.96, 0.06, 0.06, w23Px, 4.55, w23Pz, 0, 0, 0.18);
    addBox(w23DbPost, 0.96, 0.06, 0.06, w23Px, 4.55, w23Pz, 0, 0, -0.18);
    // 3 glowing sculpted heart-shaped red lanterns fanning out at the crown
    const w23HeartOffsets: Array<[number, number, number]> = [
      [0.0, 5.22, 0.0],
      [-0.48, 4.78, 0.14],
      [0.48, 4.78, -0.14]
    ];
    for (const [w23Hx, w23Hy, w23Hz] of w23HeartOffsets) {
      const w23Heart = createHeartGeometry(0.27, 0.11);
      w23Heart.translate(w23Px + w23Hx, w23Hy, w23Pz + w23Hz);
      w23DbHeart.push(w23Heart);
    }
  }
  // Clustered brass & crimson love-lock padlocks clipped directly onto the north & south pier railings
  for (const w23Lx of [429.2, 433.0, 437.0, 440.8]) {
    addBox(w23DbGold, 0.14, 0.18, 0.08, w23Lx, 2.66, carpZ - 1.75);
    addBox(w23DbCrim, 0.14, 0.18, 0.08, w23Lx + 0.22, 2.52, carpZ - 1.75);
    addBox(w23DbCrim, 0.14, 0.18, 0.08, w23Lx, 2.66, carpZ + 1.75);
    addBox(w23DbGold, 0.14, 0.18, 0.08, w23Lx - 0.22, 2.52, carpZ + 1.75);
  }
  const w23DbPostM = new THREE.Mesh(mergeNormalized(w23DbPost), ctx.materials.granite);
  w23DbPostM.castShadow = false;
  const w23DbHeartM = new THREE.Mesh(mergeNormalized(w23DbHeart), heartLanternMat);
  w23DbHeartM.castShadow = false;
  const w23DbGoldM = new THREE.Mesh(mergeNormalized(w23DbGold), ctx.materials.gold);
  w23DbGoldM.castShadow = false;
  const w23DbCrimM = new THREE.Mesh(mergeNormalized(w23DbCrim), ctx.materials.crimsonLacquer);
  w23DbCrimM.castShadow = false;
  group.add(w23DbPostM, w23DbHeartM, w23DbGoldM, w23DbCrimM);

  // Wave 28 Real-Photo QC Upgrades (Cầu Rồng Đà Nẵng — Trần Hưng Đạo East-Bank Promenade):
  // 4 grounded riverside granite-and-timber viewing benches facing the Dragon's Head & Han River,
  // plus 6 dragon-fire safety bollards with reflective golden collar bands & linking safety rails!
  const w28DbStone: THREE.BufferGeometry[] = [];
  const w28DbWood: THREE.BufferGeometry[] = [];
  const w28DbSteel: THREE.BufferGeometry[] = [];
  const w28DbGold: THREE.BufferGeometry[] = [];

  for (const w28Bz of [-42.5, -39.0, -30.5, -27.0]) {
    const w28By = ctx.getHeight(449.4, w28Bz);
    // Twin grounded stone end-supports + slatted timber seat & angled backrest facing West (-X)
    addBox(w28DbStone, 0.56, 0.60, 0.14, 449.4, w28By + 0.14, w28Bz - 0.72);
    addBox(w28DbStone, 0.56, 0.60, 0.14, 449.4, w28By + 0.14, w28Bz + 0.72);
    addBox(w28DbWood, 0.54, 0.08, 1.85, 449.4, w28By + 0.48, w28Bz);
    addBox(w28DbWood, 0.08, 0.36, 1.85, 449.68, w28By + 0.76, w28Bz, 0, 0, -0.14);
  }
  const w28BollardRows: number[][] = [
    [-44.5, -42.5, -40.5],
    [-29.5, -27.5, -25.5]
  ];
  for (const w28Row of w28BollardRows) {
    for (let w28Idx = 0; w28Idx < w28Row.length; w28Idx++) {
      const w28Qz = w28Row[w28Idx];
      const w28Qy = ctx.getHeight(446.8, w28Qz);
      addCyl(w28DbSteel, 0.10, 0.11, 1.00, 6, 446.8, w28Qy + 0.34, w28Qz);
      addCyl(w28DbGold, 0.112, 0.112, 0.12, 6, 446.8, w28Qy + 0.72, w28Qz);
      if (w28Idx < w28Row.length - 1) {
        const w28Nz = w28Row[w28Idx + 1];
        const w28Ny = ctx.getHeight(446.8, w28Nz);
        const w28MidZ = (w28Qz + w28Nz) * 0.5;
        const w28MidY = (w28Qy + w28Ny) * 0.5;
        addBox(w28DbSteel, 0.04, 0.04, Math.abs(w28Nz - w28Qz), 446.8, w28MidY + 0.68, w28MidZ);
      }
    }
  }
  const w28DbStoneM = new THREE.Mesh(mergeNormalized(w28DbStone), whiteMarbleMat);
  w28DbStoneM.castShadow = false;
  w28DbStoneM.receiveShadow = true;
  const w28DbWoodM = new THREE.Mesh(mergeNormalized(w28DbWood), parkWoodMat);
  w28DbWoodM.castShadow = false;
  const w28DbSteelM = new THREE.Mesh(mergeNormalized(w28DbSteel), ctx.materials.granite);
  w28DbSteelM.castShadow = false;
  const w28DbGoldM = new THREE.Mesh(mergeNormalized(w28DbGold), ctx.materials.gold);
  w28DbGoldM.castShadow = false;
  group.add(w28DbStoneM, w28DbWoodM, w28DbSteelM, w28DbGoldM);

  tagMotifIds(group, [
    'HV-A08', 'HV-B08', 'HV-C01', 'HV-C03', 'HV-D06', 'HV-NEW-MT-01'
  ]);
  ctx.scene.add(group);
  return group;
}
