import * as THREE from 'three';
import { mulberry32, clamp01 } from '../../../framework/math';
import {
  VietnamBuilderContext,
  mergeNormalized,
  createArchedWallGeometry,
  createGableRoofGeometry,
  createHaLongKarstGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial
} from '../vietnamGeometryHelpers';
import {
  createSmoothTaperedTubeGeometry,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  getGoldenBridgeCurveAtX
} from '../../../shaders/vietnamHeritageShader';
import {
  createMergedMesh
} from '../../../vietnam/geometry/PartsBuilder';
import {
  createCauVangHaLongMaterialPack,
  CVHL_ART_UV,
  CVHL_RELIEF_UV,
  type CauVangHaLongMaterialPack,
  type CvhlArtKey,
  type CvhlReliefKey
} from '../../../textures/cauVangHaLongPbrTextures';
import {
  cvhlPackCache,
  getOrCreateCvhlPack,
  remapUvRect,
  normalizeExtrudeUv,
  remapRelief,
  remapArt,
  makeReliefBox,
  makeReliefCyl,
  makeArtPlane,
  colorizeGeo,
  addForestTree,
} from './helpers';

export function buildGoldenBridgeComplex(ctx: VietnamBuilderContext): THREE.Group {
  const pack = getOrCreateCvhlPack(ctx);
  const group = new THREE.Group();
  group.name = 'GoldenBridgeComplex';

  ctx.exclusionCircles.push(
    { x: -78, z: -145, r: 16.0 },
    { x: -84, z: -145, r: 15.0 },
    { x: 78, z: -145, r: 16.0 },
    { x: 84, z: -145, r: 15.0 },
    { x: -30, z: -143, r: 15.0 },
    { x: 30, z: -143, r: 15.0 },
    { x: 0, z: -143, r: 18.0 } // Prevents stray mid-bridge tree clipping (CV-24)!
  );

  const atlasParts: THREE.BufferGeometry[] = [];
  const handParts: THREE.BufferGeometry[] = [];
  const goldMetalParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  // --------------------------------------------------------------------------
  // 1. SWEEPING 150M CHAMPAGNE-GOLD BRIDGE SPAN, MERBAU TIMBER DECK, DENSE GOLD RAILINGS & PURPLE LOBELIA TROUGHS (CV-17..23, CW-01..18)
  // --------------------------------------------------------------------------
  const segs = 56;
  const deckHalfW = 2.75; // 5.5m wide authentic walkway

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = THREE.MathUtils.lerp(-75, 75, t0);
    const x1 = THREE.MathUtils.lerp(-75, 75, t1);
    const c0 = getGoldenBridgeCurveAtX(x0);
    const c1 = getGoldenBridgeCurveAtX(x1);

    const xm = (x0 + x1) * 0.5;
    const ym = (c0.y + c1.y) * 0.5;
    const zm = (c0.z + c1.z) * 0.5;
    const dx = x1 - x0;
    const dy = c1.y - c0.y;
    const dz = c1.z - c0.z;
    const segLen = Math.hypot(dx, dy, dz) + 0.08;
    const yaw = -Math.atan2(dz, dx);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));

    const orient = (g: THREE.BufferGeometry) => {
      g.rotateZ(pitch);
      g.rotateY(yaw);
      g.translate(xm, ym, zm);
      return g;
    };

    // Warm sunlit golden-chestnut Merbau timber plank walkway spanning cleanly rail-to-rail (CW-01..05)
    const merbauDeck = remapRelief(new THREE.BoxGeometry(segLen, 0.34, 4.92), 'merbauTimberDeck');
    merbauDeck.translate(0, 0.16, 0);
    atlasParts.push(orient(merbauDeck));

    // Signature deep convex champagne-gold outer hull shell tapering into rounded underside soffit (CV-18..19, CW-10..11)
    const upperShell = remapRelief(new THREE.BoxGeometry(segLen, 0.72, deckHalfW * 2 + 0.42), 'champagneGoldCladding');
    upperShell.translate(0, -0.34, 0);
    const midBelly = remapRelief(new THREE.BoxGeometry(segLen, 0.62, deckHalfW * 2 - 0.35), 'champagneGoldCladding');
    midBelly.translate(0, -0.86, 0);
    const lowerSpine = remapRelief(new THREE.BoxGeometry(segLen, 0.42, deckHalfW * 1.15), 'champagneGoldCladding');
    lowerSpine.translate(0, -1.26, 0);
    atlasParts.push(orient(upperShell), orient(midBelly), orient(lowerSpine));

    // Slim outer Lobelia floral borders tucked tightly along railings (below timber surface height!)
    for (const side of [-1, 1]) {
      const curb = remapRelief(new THREE.BoxGeometry(segLen, 0.16, 0.24), 'slateMansardRoof');
      curb.translate(0, 0.10, side * 2.60);
      const bloomTrough = remapRelief(new THREE.BoxGeometry(segLen, 0.14, 0.24), 'lobeliaVioletBloom');
      bloomTrough.translate(0, 0.22, side * 2.60);
      const puff = remapRelief(new THREE.CylinderGeometry(0.08, 0.10, segLen, 6), 'lobeliaVioletBloom');
      puff.rotateZ(Math.PI * 0.5);
      puff.translate(0, 0.29, side * 2.60);
      atlasParts.push(orient(curb), orient(bloomTrough), orient(puff));

      // Item 005: Multi-tone golden-yellow marigold/daisy accent tufts among purple Lobelia blooms
      if (i % 2 === 0) {
        const marigold = createSculptedRockGeometry(310 + i, 0.095, 0.056, 0.08, 2);
        marigold.translate(0, 0.34, side * 2.58);
        goldMetalParts.push(orient(marigold));
      }

      // Item 003: Brushed champagne-gold vertical fascia rib seams along outer hull shell
      if (i % 2 === 0) {
        const rib = new THREE.BoxGeometry(0.08, 1.05, 0.08);
        rib.translate(0, -0.55, side * (deckHalfW + 0.24));
        goldMetalParts.push(orient(rib));
      }

      // Item 004: Recessed warm LED deck-edge lighting bollards along the Merbau timber walkway
      if (i % 4 === 1) {
        const bollard = new THREE.BoxGeometry(0.12, 0.28, 0.08);
        bollard.translate(0, 0.26, side * 1.82);
        goldMetalParts.push(orient(bollard));
      }

      // Dense brushed champagne-gold stainless-steel handrails & vertical balusters (3.5× density! CW-06..09)
      const railZ = side * (deckHalfW + 0.06);
      const topRail = new THREE.BoxGeometry(segLen, 0.085, 0.095);
      topRail.translate(0, 1.24, railZ);
      const midRail = new THREE.BoxGeometry(segLen, 0.055, 0.06);
      midRail.translate(0, 0.68, railZ);
      const baseRail = new THREE.BoxGeometry(segLen, 0.075, 0.09);
      baseRail.translate(0, 0.16, railZ);
      goldMetalParts.push(orient(topRail), orient(midRail), orient(baseRail));

      // 5 tightly-spaced vertical balusters per segment (~0.52m spacing -> comb-like golden rhythm!)
      for (let b = 0; b < 5; b++) {
        const bx = ((b + 0.5) / 5 - 0.5) * segLen;
        const post = new THREE.BoxGeometry(0.042, 1.12, 0.042);
        post.translate(bx, 0.68, railZ);
        goldMetalParts.push(orient(post));
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. DARK FOREST-GREEN STEEL PIERS WITH RIBBED COLLARS & 4-WAY GOLD V-STRUTS (CV-22..23, CW-12)
  // --------------------------------------------------------------------------
  const pierXs = [-62, -46, -15, 0, 15, 46, 62];
  for (const px of pierXs) {
    const pc = getGoldenBridgeCurveAtX(px);
    const groundY = ctx.getHeight(px, pc.z) - 2.5;
    const colTopY = pc.y - 3.4;
    const colH = Math.max(4.0, colTopY - groundY);

    atlasParts.push(
      makeReliefCyl(0.54, 0.64, colH, 8, 'greenSteelPier', px, groundY + colH * 0.5, pc.z),
      // Ribbed ornamental collar capital rings
      makeReliefCyl(0.84, 0.68, 0.55, 8, 'greenSteelPier', px, colTopY, pc.z),
      makeReliefCyl(0.92, 0.88, 0.18, 8, 'champagneGoldCladding', px, colTopY + 0.34, pc.z)
    );
    // 4-way splayed tapered champagne-gold V-struts cradling the bridge soffit
    for (const [sx, sz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) {
      const p0 = new THREE.Vector3(px, colTopY + 0.32, pc.z);
      const p1 = new THREE.Vector3(px + sx, pc.y - 1.28, pc.z + sz);
      const dir = new THREE.Vector3().subVectors(p1, p0);
      const strut = new THREE.CylinderGeometry(0.14, 0.22, dir.length(), 8);
      strut.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
      strut.translate((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
      goldMetalParts.push(strut);
    }
    // Item 013: Brass deck expansion-joint strips across the Merbau timber walkway at each pier
    const expJoint = new THREE.BoxGeometry(0.12, 0.04, 3.88);
    expJoint.translate(px, pc.y + 0.13, pc.z);
    goldMetalParts.push(expJoint);
  }

  // --------------------------------------------------------------------------
  // 3. ANATOMICALLY RESCULPTED GIANT MOSSY STONE HANDS CRADLING THE GOLDEN RIBBON (CV-01..16, CW-19..25)
  // Opposing cupped pair at x = -28 & x = +28: forearm rises diagonally from jagged granite cliff,
  // sculpted palm cradles soffit from underneath, giant thumb wraps UPWARD in front of South fascia,
  // 4 articulated 3-phalanx fingers (natural length ratios + sculpted fingernails) rise behind North rail!
  // --------------------------------------------------------------------------
  const addSculptedGiantHand = (hx: number, sideSign: -1 | 1) => {
    const hc = getGoldenBridgeCurveAtX(hx);
    const groundY = ctx.getHeight(hx, hc.z + 9.0);
    const palmX = hx;
    const palmY = hc.y - 2.75; // Cradles cleanly beneath golden bridge soffit — ZERO deck poke-through!
    const palmZ = hc.z + 0.35;

    // A. Jagged multi-tiered granite cliff anchor outcrop embedded deep into the forested slope (CV-10, CW-25)
    const wristBaseX = hx + sideSign * 4.2;
    const wristBaseY = Math.max(groundY - 1.5, hc.y - 18.5);
    const wristBaseZ = hc.z + 11.2;
    for (let r = 0; r < 5; r++) {
      const a = (r / 5) * Math.PI * 2;
      const rock = remapRelief(
        createSculptedRockGeometry(8100 + (sideSign > 0 ? 100 : 0) + r * 19, 4.8 - r * 0.4, 4.2, 4.4 - r * 0.3, 2),
        'giantHandMossyStone'
      );
      rock.translate(wristBaseX + Math.cos(a) * 2.2, wristBaseY + 1.5, wristBaseZ + Math.sin(a) * 2.2);
      handParts.push(rock);
    }

    // B. Diagonally angled (~40deg) muscled stone forearm & wrist cuff rising to cup the palm (CV-09)
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wristBaseX, wristBaseY + 1.2, wristBaseZ),
      new THREE.Vector3(THREE.MathUtils.lerp(wristBaseX, palmX, 0.45), THREE.MathUtils.lerp(wristBaseY, palmY, 0.45) - 1.2, THREE.MathUtils.lerp(wristBaseZ, palmZ, 0.45)),
      new THREE.Vector3(palmX + sideSign * 0.6, palmY - 2.6, palmZ + 2.8),
      new THREE.Vector3(palmX, palmY, palmZ)
    ]);
    const forearm = remapRelief(
      createSmoothTaperedTubeGeometry(armCurve, 14, 10, (t) => 3.55 - t * 0.72 + Math.sin(t * Math.PI * 3) * 0.14),
      'giantHandMossyStone'
    );
    handParts.push(forearm);

    // C. Massive volumetric cupped palm cradling the bridge soffit (thenar + hypothenar muscle pads! CV-04)
    const palmCore = remapRelief(new THREE.SphereGeometry(3.85, 11, 9), 'giantHandMossyStone');
    palmCore.scale(1.38, 0.62, 1.15);
    palmCore.translate(palmX, palmY + 0.15, palmZ);
    const thenarPad = remapRelief(new THREE.SphereGeometry(2.35, 9, 7), 'giantHandMossyStone');
    thenarPad.scale(1.15, 0.85, 1.10);
    thenarPad.translate(palmX - sideSign * 2.4, palmY + 0.75, palmZ + 2.2);
    const hypothenarPad = remapRelief(new THREE.SphereGeometry(2.15, 9, 7), 'giantHandMossyStone');
    hypothenarPad.scale(1.15, 0.78, 1.05);
    hypothenarPad.translate(palmX + sideSign * 2.5, palmY + 0.45, palmZ + 0.8);
    handParts.push(palmCore, thenarPad, hypothenarPad);

    // Stratified granite wrist-cuff collar anchoring into rock outcrops (surface crease boxes removed to prevent dark shadow seams)
    const wristCollar = remapRelief(new THREE.CylinderGeometry(3.4, 3.8, 1.25, 8), 'giantHandMossyStone');
    wristCollar.rotateX(0.65);
    wristCollar.translate(palmX + sideSign * 0.8, palmY - 3.6, palmZ + 3.8);
    handParts.push(wristCollar);

    // Grounded granite cliff outcrops hugging forearm bases cleanly into hillside (replaces alpha-clipped sphere smudges)
    for (const [bxOff, bzOff, rSeed] of [[-2.4, 1.2, 601], [2.4, -0.8, 602]] as const) {
      const wristRock = remapRelief(
        createSculptedRockGeometry(rSeed + (sideSign > 0 ? 50 : 0), 3.6, 2.8, 3.4, 1),
        'giantHandMossyStone'
      );
      wristRock.translate(wristBaseX + bxOff, wristBaseY - 0.6, wristBaseZ + bzOff);
      handParts.push(wristRock);
    }

    // Item 012: Mist-shrouded Bà Nà pine & fern understory clusters beneath the Giant Hands' granite cliff outcrops
    for (const [ux, uz] of [[-4.8, 12.6], [4.8, 13.2]]) {
      const fern = new THREE.PlaneGeometry(2.6, 1.6);
      fern.rotateX(-0.2);
      fern.translate(wristBaseX + ux * 0.6, wristBaseY + 1.4, wristBaseZ + uz * 0.2);
      colorizeGeo(fern, 0x2c5c26);
      leafParts.push(fern);
    }

    // Helper for articulated 3-phalanx stone finger/thumb with knuckle bulges & recessed sculpted fingernail!
    const addArticulatedDigit = (pts: THREE.Vector3[], baseR: number, tipR: number) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const digit = remapRelief(
        createSmoothTaperedTubeGeometry(curve, 12, 8, (t) => {
          const baseTaper = THREE.MathUtils.lerp(baseR, tipR, t);
          // Distinct MCP / PIP / DIP knuckle bulges
          const knuckle = 0.12 * baseR * (
            Math.exp(-Math.pow((t - 0.34) / 0.08, 2)) +
            Math.exp(-Math.pow((t - 0.68) / 0.07, 2))
          );
          return baseTaper + knuckle;
        }),
        'giantHandMossyStone'
      );
      handParts.push(digit);

      // Rounded fingertip dome + sculpted dorsal stone fingernail plate (CV-08, CW-22)
      const tip = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      const tipDir = new THREE.Vector3().subVectors(tip, prev).normalize();
      const cap = remapRelief(new THREE.SphereGeometry(tipR * 1.02, 8, 6), 'giantHandMossyStone');
      cap.translate(tip.x, tip.y, tip.z);
      const nail = remapRelief(new THREE.BoxGeometry(tipR * 1.15, tipR * 1.45, tipR * 0.32), 'chateauAshlarStone');
      nail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipDir));
      nail.translate(tip.x - tipDir.x * tipR * 0.45, tip.y - tipDir.y * tipR * 0.45, tip.z + tipR * 0.78);
      handParts.push(cap, nail);
    };

    // D. GIANT UPWARD-SWEEPING THUMB wrapping IN FRONT OF the outer (South, +Z) champagne-gold fascia! (CV-01..02, CW-20..21)
    addArticulatedDigit(
      [
        new THREE.Vector3(palmX - sideSign * 2.8, palmY + 0.6, palmZ + 2.4),
        new THREE.Vector3(palmX - sideSign * 3.8, palmY + 2.4, palmZ + 3.45),
        new THREE.Vector3(palmX - sideSign * 3.2, palmY + 4.8, palmZ + 3.55),
        new THREE.Vector3(palmX - sideSign * 2.1, palmY + 6.9, palmZ + 3.05) // Rises proudly above outer gold handrail!
      ],
      1.32,
      0.86
    );

    // E. 4 ARTICULATED FINGERS rising cleanly just behind the North (-Z) railing with anatomical length ratios! (CV-05..07)
    // Order from inner (index) to outer (pinky): index, tallest middle, ring, shorter gently splayed pinky
    const fingerSpecs = [
      { idxOff: -2.45, height: 7.4, splayX: -0.25, baseR: 1.04, tipR: 0.68 }, // Index
      { idxOff: -0.82, height: 8.4, splayX: -0.05, baseR: 1.08, tipR: 0.70 }, // Middle (tallest!)
      { idxOff: 0.88, height: 7.5, splayX: 0.12, baseR: 1.02, tipR: 0.66 },   // Ring
      { idxOff: 2.45, height: 6.1, splayX: 0.48, baseR: 0.88, tipR: 0.56 }    // Pinky (shorter & gently splayed!)
    ];
    for (const f of fingerSpecs) {
      const fx = palmX + sideSign * f.idxOff;
      const fz = palmZ - 2.65;
      addArticulatedDigit(
        [
          new THREE.Vector3(fx, palmY + 0.35, palmZ - 1.35),
          new THREE.Vector3(fx + sideSign * f.splayX * 0.4, palmY + f.height * 0.36, fz - 0.95),
          new THREE.Vector3(fx + sideSign * f.splayX * 0.8, palmY + f.height * 0.72, fz - 1.12),
          new THREE.Vector3(fx + sideSign * f.splayX, palmY + f.height, fz - 0.62) // Gentle inward arch cradling walkway!
        ],
        f.baseR,
        f.tipR
      );
    }
  };

  addSculptedGiantHand(-28.0, -1);
  addSculptedGiantHand(28.0, 1);

  // --------------------------------------------------------------------------
  // 4. VIETNAMESE TAM QUAN MOUNTAIN GATES AT GOLDEN BRIDGE ABUTMENTS (-82.5, -145 & +82.5, -145)
  // --------------------------------------------------------------------------
  const buildBaNaTamQuanGate = (sx: number, sz: number, isWest: boolean) => {
    const cEnd = getGoldenBridgeCurveAtX(isWest ? -75 : 75);
    const baseY = cEnd.y - 0.25;
    // Stone arrival terrace plinth
    atlasParts.push(
      makeReliefBox(14.5, 9.5, 13.5, 'chateauAshlarStone', sx, baseY - 4.75, sz),
      makeReliefBox(14.8, 0.35, 13.8, 'baNaMosaicPaver', sx, baseY, sz)
    );
    // Authentic Vietnamese arched Tam Quan gateway facing bridge
    const archWall = remapRelief(
      normalizeExtrudeUv(createArchedWallGeometry(9.6, 5.4, 1.8, 4.2, 4.2)),
      'chateauAshlarStone'
    );
    archWall.rotateY(Math.PI * 0.5);
    archWall.translate(sx + (isWest ? 1.8 : -1.8), baseY + 0.15, sz);
    atlasParts.push(archWall);

    // Timber pavilion hall behind gate + flanking Tam Quan side wings
    atlasParts.push(
      makeReliefBox(6.8, 4.4, 9.2, 'merbauTimberDeck', sx + (isWest ? -2.4 : 2.4), baseY + 2.35, sz),
      makeReliefBox(1.25, 4.2, 1.25, 'chateauAshlarStone', sx + (isWest ? 2.0 : -2.0), baseY + 2.2, sz - 4.4),
      makeReliefBox(1.25, 4.2, 1.25, 'chateauAshlarStone', sx + (isWest ? 2.0 : -2.0), baseY + 2.2, sz + 4.4)
    );
    // Double-tier upturned Vietnamese curved terracotta pagoda roofs (zero blue European cones!)
    const lowerRoof = remapRelief(
      createVietnameseCurvedRoofGeometry(11.4, 13.2, 6.8, 7.6, 1.85, 0.42),
      'slateMansardRoof'
    );
    lowerRoof.translate(sx + (isWest ? -0.6 : 0.6), baseY + 4.85, sz);
    const upperRoof = remapRelief(
      createVietnameseCurvedRoofGeometry(7.2, 8.2, 1.4, 2.2, 1.55, 0.36),
      'slateMansardRoof'
    );
    upperRoof.translate(sx + (isWest ? -0.6 : 0.6), baseY + 6.75, sz);
    atlasParts.push(
      lowerRoof,
      upperRoof,
      // Gilded Vietnamese temple signboard
      makeReliefBox(0.18, 1.05, 4.6, 'champagneGoldCladding', sx + (isWest ? 2.75 : -2.75), baseY + 4.95, sz),
      makeArtPlane(4.4, 0.92, 'marseilleStationSign', sx + (isWest ? 2.86 : -2.86), baseY + 4.95, sz, isWest ? Math.PI * 0.5 : -Math.PI * 0.5)
    );

    // Curved stainless-steel handrail end-scroll terminals flaring into station plazas
    const endX = isWest ? -75 : 75;
    for (const side of [-1, 1]) {
      const scroll = new THREE.TorusGeometry(0.45, 0.055, 4, 7, Math.PI * 0.75);
      scroll.rotateX(Math.PI * 0.5);
      scroll.rotateY(isWest ? Math.PI : 0);
      scroll.translate(endX + (isWest ? -0.4 : 0.4), cEnd.y + 1.15, cEnd.z + side * (deckHalfW + 0.42));
      goldMetalParts.push(scroll);
    }

    // Carved stone balustrades, lotus urns & gilded ridge finials
    for (const side of [-1, 1]) {
      atlasParts.push(
        makeReliefBox(0.42, 0.95, 2.6, 'chateauAshlarStone', sx + (isWest ? 5.6 : -5.6), baseY + 0.65, sz + side * 4.8),
        makeReliefCyl(0.36, 0.24, 0.68, 8, 'chateauAshlarStone', sx + (isWest ? 5.6 : -5.6), baseY + 1.46, sz + side * 3.6)
      );
    }
    for (const tz of [-1.2, 1.2]) {
      const fin = new THREE.CylinderGeometry(0.04, 0.14, 0.95, 6);
      fin.translate(sx + (isWest ? -0.6 : 0.6), baseY + 8.70, sz + tz);
      goldMetalParts.push(fin);
    }
    // Deeper granite cliffside buttress boulders anchoring bridge abutments (x = ±75)
    const buttress = remapRelief(
      createSculptedRockGeometry(isWest ? 7501 : 7502, 5.5, 5.2, 5.8, 2),
      'giantHandMossyStone'
    );
    buttress.translate(endX, baseY - 6.2, cEnd.z + (isWest ? 4.5 : -4.5));
    handParts.push(buttress);
    if (isWest) {
      atlasParts.push(
        makeReliefBox(6.2, 0.45, 3.8, 'baNaMosaicPaver', sx + 1.2, baseY + 0.05, sz + 8.4),
        makeReliefBox(6.4, 0.88, 0.35, 'chateauAshlarStone', sx + 1.2, baseY + 0.68, sz + 10.1),
        makeReliefBox(1.15, 1.45, 0.55, 'chateauAshlarStone', sx + 5.8, baseY + 0.72, sz - 3.6)
      );
    }
  };
  buildBaNaTamQuanGate(-82.5, -145.5, true);
  buildBaNaTamQuanGate(82.5, -145.5, false);

  // Item 009 (Area Expansion): Bà Nà Hills overhead cable-car steel truss pylon, haul cables & 2 suspended gondola cabins
  const pylonX = -112.0;
  const pylonZ = -145.5;
  const pylonBaseY = Math.min(
    ctx.getHeight(pylonX - 1.2, pylonZ - 1.2),
    ctx.getHeight(pylonX + 1.2, pylonZ + 1.2),
    ctx.getHeight(pylonX, pylonZ)
  ) - 1.5;
  const pylonTopY = getGoldenBridgeCurveAtX(-75).y + 11.5;
  const pylonH = Math.max(12.0, pylonTopY - pylonBaseY);
  atlasParts.push(
    makeReliefBox(2.2, pylonH, 2.2, 'greenSteelPier', pylonX, pylonBaseY + pylonH * 0.5, pylonZ),
    makeReliefBox(1.8, 0.45, 7.6, 'greenSteelPier', pylonX, pylonTopY, pylonZ)
  );
  for (const czOff of [-2.4, 2.4]) {
    const p0 = new THREE.Vector3(pylonX, pylonTopY, pylonZ + czOff);
    const p1 = new THREE.Vector3(-82.5, getGoldenBridgeCurveAtX(-75).y + 5.2, -145.5 + czOff);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const cable = new THREE.CylinderGeometry(0.05, 0.05, dir.length(), 5);
    cable.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
    cable.translate((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
    atlasParts.push(cable);
    // Suspended cable-car gondola cabin
    const tCab = czOff < 0 ? 0.38 : 0.68;
    const cabPos = new THREE.Vector3().lerpVectors(p0, p1, tCab);
    atlasParts.push(
      makeReliefBox(0.12, 1.35, 0.12, 'greenSteelPier', cabPos.x, cabPos.y - 0.7, cabPos.z),
      makeReliefBox(2.1, 1.65, 1.55, 'champagneGoldCladding', cabPos.x, cabPos.y - 1.95, cabPos.z)
    );
  }

  // Item 010 (Area Expansion): Le Jardin d'Amour geometric boxwood-bordered flower parterres east of East station (x = 94..112, clear of pergola at z = -145.5!)
  for (let px = 94; px <= 108; px += 7) {
    for (const pz of [-152.2, -138.8]) {
      const py = Math.max(
        ctx.getHeight(px, pz),
        ctx.getHeight(px - 2.4, pz - 2.2),
        ctx.getHeight(px + 2.4, pz - 2.2),
        ctx.getHeight(px - 2.4, pz + 2.2),
        ctx.getHeight(px + 2.4, pz + 2.2)
      );
      atlasParts.push(
        makeReliefBox(4.8, 2.6, 4.4, 'chateauAshlarStone', px, py - 1.15, pz),
        makeReliefBox(4.9, 0.28, 4.5, 'baNaMosaicPaver', px, py + 0.18, pz),
        makeReliefBox(4.2, 0.42, 3.8, 'lobeliaVioletBloom', px, py + 0.46, pz)
      );
      const hedge = new THREE.BoxGeometry(4.6, 0.48, 0.36);
      hedge.translate(px, py + 0.46, pz + 2.0);
      colorizeGeo(hedge, 0x2c6629);
      leafParts.push(hedge);
    }
  }

  // --------------------------------------------------------------------------
  // 5. CURVED TERRACED MOSAIC GARDEN WALKWAY + LUSH MULTI-LAYERED BÀ NÀ FOREST CANOPY (CV-27..28, CW-30..31)
  // --------------------------------------------------------------------------
  for (let w = -28; w <= 28; w += 8) {
    const wz = -135.5 + Math.sin(w * 0.06) * 2.2;
    const wy = ctx.getHeight(w, wz);
    atlasParts.push(
      makeReliefBox(8.2, 4.5, 3.3, 'chateauAshlarStone', w, wy - 2.15, wz),
      makeReliefBox(8.2, 0.35, 3.2, 'baNaMosaicPaver', w, wy + 0.18, wz),
      // Stone bowl planter flanking terrace path
      makeReliefCyl(0.55, 0.38, 0.58, 7, 'chateauAshlarStone', w, wy + 0.58, wz + 1.85),
      // Item 014: Sculpted stone rockery retaining curbs along terraced mosaic garden walkway
      makeReliefBox(8.2, 0.45, 0.38, 'chateauAshlarStone', w, wy + 0.22, wz - 1.75)
    );
    // Item 015: Wrought-iron French park benches & vintage lamp posts along mosaic terrace
    if (Math.abs(w) % 16 === 0) {
      atlasParts.push(
        makeReliefBox(1.65, 0.12, 0.52, 'greenSteelPier', w + 2.2, wy + 0.58, wz - 1.15),
        makeReliefCyl(0.06, 0.09, 2.8, 6, 'greenSteelPier', w - 2.4, wy + 1.55, wz + 1.45)
      );
    }
  }
  // Dense layered Bà Nà primeval cloud-forest canopy framing the Giant Stone Hands' wrists, foreground slope & valley floor (ref 16_cau_vang_ba_na.jpg!)
  const baNaPalette = [0x1f4d22, 0x2c6629, 0x3b7832, 0x4f7d34];
  const forestSpots: Array<[number, number, number, number]> = [
    // Foreground terraced walkway flank & wrist-cradling mountain jungle (below bridge deck, keeping giant hands & golden arc 100% framed!)
    [-54, -136, 1.38, 901], [-42, -135, 1.48, 902], [-34, -134, 1.32, 903],
    [-16, -136, 1.42, 904], [-4, -135, 1.38, 905], [10, -136, 1.44, 906],
    [22, -134, 1.35, 907], [38, -135, 1.50, 908], [52, -136, 1.42, 909],
    [-64, -138, 1.46, 910], [64, -138, 1.46, 911], [-22, -152, 1.58, 912],
    [22, -152, 1.58, 913], [0, -155, 1.65, 914],
    [88, -166, 1.45, 915], [108, -165, 1.48, 916], [96, -130, 1.38, 917],
    [46, -134, 1.42, 918], [56, -138, 1.38, 919], [34, -130, 1.34, 920], [-48, -132, 1.40, 921],
    [-68, -158, 1.58, 922], [68, -158, 1.58, 923], [-36, -162, 1.64, 924],
    [36, -162, 1.64, 925], [-12, -166, 1.62, 926], [12, -166, 1.62, 927],
    // Lush mid-valley jungle sea below the Golden Bridge piers & wrists (eliminating bald green valley floor!)
    [-28, -144, 1.45, 928], [-12, -145, 1.48, 929], [4, -144, 1.46, 930], [20, -145, 1.48, 931],
    [32, -144, 1.44, 932], [-44, -146, 1.52, 933], [44, -146, 1.52, 934],
    [-58, -148, 1.56, 935], [58, -148, 1.56, 936],
    // Rear valley emerald jungle curtain screening distant flat waterfront clutter behind the bridge piers
    [-26, -168, 1.78, 937], [-14, -172, 1.82, 938], [0, -174, 1.85, 939],
    [14, -172, 1.82, 940], [26, -168, 1.78, 941], [-44, -170, 1.76, 942], [44, -170, 1.76, 943],
    // Foreground slope shrubs & shorter cloud-forest trees framing lower edges cleanly without blocking camera
    [-24, -124, 1.15, 944], [-10, -123, 1.12, 945], [6, -124, 1.10, 946], [28, -122, 1.18, 947],
    [-40, -122, 1.24, 948], [42, -124, 1.22, 949], [-54, -124, 1.32, 950], [54, -126, 1.30, 951]
  ];
  for (const [fx, fz, fs, fSeed] of forestSpots) {
    const fy = ctx.getHeight(fx, fz);
    addForestTree(barkParts, leafParts, fx, fy - 0.8, fz, fs, fSeed, baNaPalette);
  }

  // Merge all batches using 1 Master Atlas + shared materials!
  const brushedGoldMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#bfa158',
        metalness: 0.78,
        roughness: 0.34,
        envMapIntensity: 1.45
      })
    : ctx.materials.gold;
  const foliageMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.0,
        side: THREE.DoubleSide
      })
    : ctx.materials.stone;

  const atlasMesh = createMergedMesh('GoldenBridgeAtlasMesh', atlasParts, pack.cauVangHaLongMasterAtlasMat, true, true);
  if (atlasMesh) group.add(atlasMesh);
  const handsMesh = createMergedMesh('GoldenBridgeGiantHands', handParts, pack.cauVangHaLongMasterAtlasMat, true, true);
  if (handsMesh) group.add(handsMesh);
  const goldMesh = createMergedMesh('GoldenBridgeRailingsMesh', goldMetalParts, brushedGoldMat, true, true);
  if (goldMesh) group.add(goldMesh);
  const barkMesh = createMergedMesh('GoldenBridgeBarkMesh', barkParts, ctx.materials.bark, false, true);
  if (barkMesh) group.add(barkMesh);
  const leafMesh = createMergedMesh('GoldenBridgeForestMesh', leafParts, foliageMat, false, true);
  if (leafMesh) group.add(leafMesh);

  // ==========================================================================
  // WAVE 2 UPGRADES (Items 201–220): Bà Nà French Village Plaza, Fountain,
  // St. Denis Bell Tower, Debay Wine Cellar, Le Jardin d'Amour Pergola & Details
  // ==========================================================================
  const w2CvAtlas: THREE.BufferGeometry[] = [];
  const w2CvGold: THREE.BufferGeometry[] = [];
  const w2CvLeaf: THREE.BufferGeometry[] = [];
  const wEndY = getGoldenBridgeCurveAtX(-75).y - 0.25;
  const eEndY = getGoldenBridgeCurveAtX(75).y - 0.25;

  // 201–206: Chùa Linh Ứng Tây Sơn Mountain Pagoda Complex (-102, -158) — 3-Tier Curved-Roof Bảo Tháp & Meditation Court
  const fvX = -102.0;
  const fvZ = -158.0;
  const fvY = Math.max(
    ctx.getHeight(fvX, fvZ),
    ctx.getHeight(fvX - 9.0, fvZ - 7.5),
    ctx.getHeight(fvX + 9.0, fvZ - 7.5),
    ctx.getHeight(fvX - 9.0, fvZ + 7.5),
    ctx.getHeight(fvX + 9.0, fvZ + 7.5)
  );
  w2CvAtlas.push(
    makeReliefBox(18.0, 10.0, 15.0, 'chateauAshlarStone', fvX, fvY - 4.8, fvZ),
    makeReliefBox(18.4, 0.28, 15.4, 'baNaMosaicPaver', fvX, fvY + 0.32, fvZ),
    // Carved stone lotus pond basin in front of temple steps
    makeReliefCyl(2.2, 2.4, 0.52, 8, 'chateauAshlarStone', fvX, fvY + 0.68, fvZ + 2.2),
    makeReliefCyl(0.45, 0.58, 0.95, 8, 'chateauAshlarStone', fvX, fvY + 1.15, fvZ + 2.2)
  );
  // 3-Tier Curved-Roof Imperial Mountain Pagoda (*Bảo Tháp Linh Ứng*) replacing St. Denis Gothic Spire
  const stX = fvX - 5.6;
  const stZ = fvZ - 3.8;
  w2CvAtlas.push(
    makeReliefBox(5.6, 0.55, 5.6, 'chateauAshlarStone', stX, fvY + 0.68, stZ),
    // Tier 1 timber-and-stone sanctuary + curved terracotta pagoda roof (seated 5cm into wall top)
    makeReliefBox(4.4, 3.4, 4.4, 'merbauTimberDeck', stX, fvY + 2.65, stZ),
    remapRelief(createVietnameseCurvedRoofGeometry(6.6, 6.6, 4.4, 4.4, 1.35, 0.38), 'slateMansardRoof').translate(stX, fvY + 4.30, stZ),
    // Tier 2 sanctuary + curved pagoda roof
    makeReliefBox(3.4, 2.8, 3.4, 'merbauTimberDeck', stX, fvY + 6.75, stZ),
    remapRelief(createVietnameseCurvedRoofGeometry(5.2, 5.2, 3.2, 3.2, 1.25, 0.34), 'slateMansardRoof').translate(stX, fvY + 8.08, stZ),
    // Tier 3 crown lantern + curved top roof (seated 5cm into wall top)
    makeReliefBox(2.2, 2.1, 2.2, 'merbauTimberDeck', stX, fvY + 10.15, stZ),
    remapRelief(createVietnameseCurvedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.35, 0.32), 'slateMansardRoof').translate(stX, fvY + 11.15, stZ)
  );
  // Gilded Buddhist Hồ Lô lotus-gourd finial (replaces Gothic cross!)
  w2CvGold.push(
    new THREE.CylinderGeometry(0.24, 0.34, 0.45, 8).translate(stX, fvY + 12.65, stZ),
    new THREE.SphereGeometry(0.28, 8, 6).translate(stX, fvY + 13.05, stZ),
    new THREE.ConeGeometry(0.18, 0.85, 6).translate(stX, fvY + 13.65, stZ)
  );

  // Twin Traditional Timber Temple Meditation Cloisters (*Hành Lang Chùa*) with curved Vietnamese roofs
  for (const czOff of [-4.6, 4.6]) {
    const cfX = fvX + 6.2;
    const cfZ = fvZ + czOff;
    w2CvAtlas.push(
      makeReliefBox(4.4, 3.6, 5.6, 'merbauTimberDeck', cfX, fvY + 2.1, cfZ),
      remapRelief(createVietnameseCurvedRoofGeometry(5.8, 7.0, 2.2, 3.6, 1.45, 0.32), 'slateMansardRoof').translate(cfX, fvY + 3.9, cfZ)
    );
  }

  // 207: Mountain Stone Shrine Grotto (*Am Thờ Núi*, 96, -158)
  const dbX = 96.0;
  const dbZ = -158.0;
  const dbY = Math.max(
    ctx.getHeight(dbX, dbZ),
    ctx.getHeight(dbX - 2.8, dbZ - 2.4),
    ctx.getHeight(dbX + 2.8, dbZ - 2.4),
    ctx.getHeight(dbX - 2.8, dbZ + 2.4),
    ctx.getHeight(dbX + 2.8, dbZ + 2.4)
  );
  w2CvAtlas.push(
    makeReliefBox(6.2, 5.2, 5.4, 'chateauAshlarStone', dbX, dbY - 2.6, dbZ),
    makeReliefBox(5.2, 3.0, 4.4, 'merbauTimberDeck', dbX, dbY + 1.5, dbZ),
    remapRelief(createVietnameseCurvedRoofGeometry(6.8, 5.8, 2.4, 1.6, 1.35, 0.32), 'slateMansardRoof').translate(dbX, dbY + 3.0, dbZ)
  );

  // 208–209: Le Jardin d'Amour Love Garden arched stone pergola & central sundial (101, -145.5)
  const ljX = 101.0;
  const ljZ = -145.5;
  const ljY = Math.max(
    ctx.getHeight(ljX, ljZ),
    ctx.getHeight(ljX - 3.8, ljZ - 2.6),
    ctx.getHeight(ljX + 3.8, ljZ - 2.6),
    ctx.getHeight(ljX - 3.8, ljZ + 2.6),
    ctx.getHeight(ljX + 3.8, ljZ + 2.6)
  );
  w2CvAtlas.push(
    makeReliefBox(8.6, 5.0, 6.2, 'chateauAshlarStone', ljX, ljY - 2.5, ljZ),
    makeReliefBox(8.8, 0.24, 6.4, 'baNaMosaicPaver', ljX, ljY + 0.12, ljZ)
  );
  for (const px of [-3.5, 0, 3.5]) {
    for (const pz of [-2.4, 2.4]) {
      w2CvAtlas.push(makeReliefCyl(0.16, 0.20, 3.30, 6, 'chateauAshlarStone', ljX + px, ljY + 1.60, ljZ + pz));
    }
    w2CvAtlas.push(makeReliefBox(0.24, 0.24, 5.4, 'chateauAshlarStone', ljX + px, ljY + 3.2, ljZ));
  }
  w2CvAtlas.push(
    makeReliefBox(7.8, 0.22, 0.24, 'chateauAshlarStone', ljX, ljY + 3.2, ljZ - 2.4),
    makeReliefBox(7.8, 0.22, 0.24, 'chateauAshlarStone', ljX, ljY + 3.2, ljZ + 2.4),
    // Sundial stone plinth
    makeReliefCyl(0.38, 0.48, 1.05, 6, 'chateauAshlarStone', ljX, ljY + 0.55, ljZ)
  );
  const sundialPlate = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 6);
  sundialPlate.translate(ljX, ljY + 1.12, ljZ);
  const gnomon = new THREE.ConeGeometry(0.12, 0.36, 5);
  gnomon.rotateZ(-0.45);
  gnomon.translate(ljX + 0.06, ljY + 1.30, ljZ);
  w2CvGold.push(sundialPlate, gnomon);

  // 210, 212, 213, 215, 218: Heritage wayfinding signposts, vintage street-clock, belvedere binoculars, crowd-guide stanchions & dormer flower boxes
  for (const [sx, sy, sgn] of [[-78.5, wEndY, 1], [78.5, eEndY, -1]] as const) {
    // 210: Heritage wayfinding signpost
    w2CvGold.push(
      new THREE.CylinderGeometry(0.05, 0.07, 2.6, 5).translate(sx, sy + 1.3, -141.5),
      new THREE.BoxGeometry(0.95, 0.22, 0.06).translate(sx + sgn * 0.38, sy + 2.35, -141.5)
    );
    // 215: Gold-trimmed crowd-guide stanchions flanking bridge thresholds
    for (const side of [-1, 1]) {
      w2CvGold.push(
        new THREE.CylinderGeometry(0.04, 0.07, 0.95, 5).translate(sx - sgn * 2.2, sy + 0.55, -145.5 + side * 2.4)
      );
    }
    // 218: Alpine flower planter boxes under station dormers
    w2CvAtlas.push(
      makeReliefBox(0.45, 0.32, 1.25, 'lobeliaVioletBloom', sx - sgn * 2.0, sy + 6.75, -148.3),
      makeReliefBox(0.45, 0.32, 1.25, 'lobeliaVioletBloom', sx - sgn * 2.0, sy + 6.75, -142.7)
    );
  }
  // 212: Vintage French street-clock column at Marseille Station forecourt
  w2CvAtlas.push(makeReliefCyl(0.11, 0.16, 3.6, 6, 'greenSteelPier', -76.8, wEndY + 1.8, -149.2));
  w2CvGold.push(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 6).rotateZ(Math.PI * 0.5).translate(-76.8, wEndY + 3.85, -149.2));
  // 213: Brass viewfinder binocular stands on Marseille south belvedere balcony
  for (const bx of [-82.5, -80.0]) {
    w2CvGold.push(
      new THREE.CylinderGeometry(0.05, 0.07, 1.25, 5).translate(bx, wEndY + 0.72, -135.8),
      new THREE.BoxGeometry(0.28, 0.16, 0.38).translate(bx, wEndY + 1.40, -135.8)
    );
  }
  // 211, 214, 216, 217, 219, 220: Drainage culvert ribs, mountain trail steps, granite cliff ledges, mossy garden lanterns, cable-car gantry & eastern picnic pergola
  w2CvAtlas.push(
    makeReliefBox(1.8, 3.8, 0.95, 'chateauAshlarStone', -82.5, wEndY - 3.2, -138.6),
    makeReliefBox(1.8, 3.8, 0.95, 'chateauAshlarStone', -78.5, wEndY - 3.2, -138.6),
    // 216: Northern hillside granite cliff strata ledges under central piers
    makeReliefBox(6.4, 2.2, 4.2, 'giantHandMossyStone', -15.0, ctx.getHeight(-15, -149) + 0.8, -149.0),
    makeReliefBox(6.4, 2.2, 4.2, 'giantHandMossyStone', 15.0, ctx.getHeight(15, -149) + 0.8, -149.0),
    // 219: Cable-car maintenance gantry catwalk & safety ladder on truss pylon (-112)
    makeReliefBox(3.4, 0.18, 2.8, 'greenSteelPier', pylonX, pylonTopY - 1.2, pylonZ),
    makeReliefBox(0.38, pylonH * 0.85, 0.14, 'greenSteelPier', pylonX + 1.2, pylonBaseY + pylonH * 0.45, pylonZ),
    // 220: Wooden picnic benches & shaded pergola overlooking eastern Bà Nà pine slope (112, -138)
    ...(() => {
      const picX = 112.0;
      const picZ = -138.0;
      const picY = Math.max(
        ctx.getHeight(picX, picZ),
        ctx.getHeight(picX - 2.1, picZ - 1.7),
        ctx.getHeight(picX + 2.1, picZ - 1.7),
        ctx.getHeight(picX - 2.1, picZ + 1.7),
        ctx.getHeight(picX + 2.1, picZ + 1.7)
      );
      const pts: THREE.BufferGeometry[] = [
        makeReliefBox(4.8, 4.2, 4.0, 'chateauAshlarStone', picX, picY - 2.1, picZ),
        makeReliefBox(4.9, 0.22, 4.1, 'baNaMosaicPaver', picX, picY + 0.08, picZ),
        makeReliefBox(4.2, 0.18, 3.4, 'merbauTimberDeck', picX, picY + 2.65, picZ),
        makeReliefBox(2.2, 0.14, 0.75, 'merbauTimberDeck', picX, picY + 0.78, picZ),
        makeReliefBox(0.16, 0.85, 0.65, 'merbauTimberDeck', picX - 0.82, picY + 0.35, picZ),
        makeReliefBox(0.16, 0.85, 0.65, 'merbauTimberDeck', picX + 0.82, picY + 0.35, picZ)
      ];
      for (const ox of [-1.85, 1.85]) {
        for (const oz of [-1.45, 1.45]) {
          pts.push(makeReliefCyl(0.10, 0.12, 2.85, 6, 'merbauTimberDeck', picX + ox, picY + 1.28, picZ + oz));
        }
      }
      return pts;
    })()
  );
  // (Hillside step blocks removed so foreground green Bà Nà slope stays free of floating grey cubes)
  // 217: Mossy stone garden lantern pedestals lining mosaic terrace
  for (const lx of [-32, 0, 32]) {
    const lz = -135.5 + Math.sin(lx * 0.06) * 2.2 + 1.7;
    const ly = ctx.getHeight(lx, lz);
    w2CvAtlas.push(
      makeReliefBox(0.42, 0.95, 0.42, 'chateauAshlarStone', lx, ly + 0.55, lz),
      makeReliefCyl(0.10, 0.42, 0.32, 4, 'slateMansardRoof', lx, ly + 1.22, lz, Math.PI * 0.25)
    );
    const fernBase = createSculptedRockGeometry(919 + Math.round(Math.abs(lx)), 0.48, 0.28, 0.48, 2);
    fernBase.translate(lx, ly + 0.25, lz + 0.35);
    colorizeGeo(fernBase, 0x2f6828);
    w2CvLeaf.push(fernBase);
  }

  const w2CvAtlasMesh = createMergedMesh('GoldenBridgeWave2Atlas', w2CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w2CvAtlasMesh) group.add(w2CvAtlasMesh);
  const w2CvGoldMesh = createMergedMesh('GoldenBridgeWave2Gold', w2CvGold, brushedGoldMat, false, false);
  if (w2CvGoldMesh) group.add(w2CvGoldMesh);
  const w2CvLeafMesh = createMergedMesh('GoldenBridgeWave2Leaf', w2CvLeaf, foliageMat, false, false);
  if (w2CvLeafMesh) group.add(w2CvLeafMesh);

  // ==========================================================================
  // WAVE 3 UPGRADES (Items 401–440): Luna Castle, Eclipse Square,
  // Chùa Linh Ứng Bà Nà, Làng Pháp & Le Jardin d'Amour Details
  // ==========================================================================
  const w3CvAtlas: THREE.BufferGeometry[] = [];
  const w3CvGold: THREE.BufferGeometry[] = [];
  const w3CvLeaf: THREE.BufferGeometry[] = [];

  // 401–408: Misty Limestone Karst Peak & Mountain Meditation Pavilion (*Đỉnh Núi Chúa — Bà Nà*) replacing Luna Castle (-124, -172)
  const lcX = -124.0;
  const lcZ = -172.0;
  const lcY = Math.max(
    ctx.getHeight(lcX, lcZ),
    ctx.getHeight(lcX - 8.5, lcZ - 7.0),
    ctx.getHeight(lcX + 8.5, lcZ - 7.0),
    ctx.getHeight(lcX - 8.5, lcZ + 7.0),
    ctx.getHeight(lcX + 8.5, lcZ + 7.0)
  );
  const peakRock = remapRelief(
    createSculptedRockGeometry(9201, 9.5, 11.2, 8.6, 2),
    'giantHandMossyStone'
  );
  peakRock.translate(lcX - 2.5, lcY + 4.8, lcZ - 2.2);
  w3CvAtlas.push(
    makeReliefBox(16.4, 7.8, 13.4, 'chateauAshlarStone', lcX, lcY - 3.8, lcZ),
    makeReliefBox(16.8, 0.28, 13.8, 'baNaMosaicPaver', lcX, lcY + 0.14, lcZ),
    peakRock,
    // Grounded 4-column Vietnamese Mountain Meditation Gazebo (*Đình Vọng Mây*)
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', lcX + 2.4, lcY + 1.9, lcZ + 1.2),
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', lcX + 6.0, lcY + 1.9, lcZ + 1.2),
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', lcX + 2.4, lcY + 1.9, lcZ + 4.4),
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', lcX + 6.0, lcY + 1.9, lcZ + 4.4),
    remapRelief(createVietnameseCurvedRoofGeometry(5.6, 5.2, 1.4, 1.2, 1.65, 0.38), 'slateMansardRoof').translate(lcX + 4.2, lcY + 3.65, lcZ + 2.8)
  );
  w3CvGold.push(
    new THREE.ConeGeometry(0.18, 0.72, 5).translate(lcX + 4.2, lcY + 5.65, lcZ + 2.8)
  );

  // 409–415: Sân Thiền Nhật Quang (Zen Courtyard & Octagonal Stone Pagoda Bell-Tower at -102, -182)
  const esX = -102.0;
  const esZ = -182.0;
  const esY = Math.max(
    ctx.getHeight(esX, esZ),
    ctx.getHeight(esX - 10.0, esZ - 8.0),
    ctx.getHeight(esX + 10.0, esZ - 8.0),
    ctx.getHeight(esX - 10.0, esZ + 8.0),
    ctx.getHeight(esX + 10.0, esZ + 8.0)
  );
  w3CvAtlas.push(
    makeReliefBox(20.4, 7.6, 16.4, 'chateauAshlarStone', esX, esY - 3.7, esZ),
    makeReliefBox(20.8, 0.26, 16.8, 'baNaMosaicPaver', esX, esY + 0.13, esZ),
    makeReliefCyl(4.2, 4.6, 0.48, 8, 'chateauAshlarStone', esX, esY + 0.36, esZ),
    // Open timber-and-stone meditation bell pavilion with curved Vietnamese terracotta roof
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', esX - 2.0, esY + 2.2, esZ - 2.0),
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', esX + 2.0, esY + 2.2, esZ - 2.0),
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', esX - 2.0, esY + 2.2, esZ + 2.0),
    makeReliefCyl(0.16, 0.19, 3.6, 6, 'merbauTimberDeck', esX + 2.0, esY + 2.2, esZ + 2.0),
    remapRelief(createVietnameseCurvedRoofGeometry(6.2, 6.2, 1.4, 1.4, 1.75, 0.38), 'slateMansardRoof').translate(esX, esY + 4.0, esZ),
    // Flanking covered timber cloister roofs & pillars
    makeReliefBox(1.6, 0.55, 13.6, 'slateMansardRoof', esX - 8.4, esY + 4.45, esZ),
    makeReliefBox(1.6, 0.55, 13.6, 'slateMansardRoof', esX + 8.4, esY + 4.45, esZ)
  );
  for (let cp = 0; cp < 6; cp++) {
    const czPos = esZ - 6.0 + cp * 2.4;
    w3CvAtlas.push(
      makeReliefCyl(0.22, 0.26, 4.25, 6, 'merbauTimberDeck', esX - 8.4, esY + 2.18, czPos),
      makeReliefCyl(0.22, 0.26, 4.25, 6, 'merbauTimberDeck', esX + 8.4, esY + 2.18, czPos)
    );
  }
  w3CvGold.push(
    new THREE.ConeGeometry(0.22, 0.85, 5).translate(esX, esY + 6.10, esZ)
  );

  // 416–423: Chùa Linh Ứng Bà Nà sanctuary terrace, 27m-motif Shakyamuni Buddha on octagonal lotus base & Chánh Điện (122, -168)
  const luX = 122.0;
  const luZ = -168.0;
  const luY = Math.max(
    ctx.getHeight(luX, luZ),
    ctx.getHeight(luX - 9.0, luZ - 8.0),
    ctx.getHeight(luX + 9.0, luZ - 8.0),
    ctx.getHeight(luX - 9.0, luZ + 8.0),
    ctx.getHeight(luX + 9.0, luZ + 8.0)
  );
  w3CvAtlas.push(
    // 416: Sacred mountain terrace & deep retaining foundation skirt
    makeReliefBox(18.4, 7.8, 16.4, 'chateauAshlarStone', luX, luY - 3.8, luZ),
    makeReliefBox(18.8, 0.26, 16.8, 'baNaMosaicPaver', luX, luY + 0.13, luZ),
    // 417: Multi-tiered octagonal stone lotus pedestal base
    makeReliefCyl(3.8, 4.2, 1.35, 6, 'chateauAshlarStone', luX, luY + 0.85, luZ - 3.8),
    makeReliefCyl(2.9, 3.3, 1.05, 6, 'chateauAshlarStone', luX, luY + 2.02, luZ - 3.8),
    // 418: Monumental white-stone seated Shakyamuni Buddha silhouette atop lotus pedestal
    makeReliefCyl(2.2, 2.55, 1.45, 6, 'chateauAshlarStone', luX, luY + 3.22, luZ - 3.8),
    makeReliefCyl(1.35, 1.95, 3.6, 6, 'chateauAshlarStone', luX, luY + 5.65, luZ - 3.8),
    makeReliefCyl(0.82, 0.92, 1.65, 6, 'chateauAshlarStone', luX, luY + 8.15, luZ - 3.8),
    makeReliefCyl(0.32, 0.48, 0.55, 6, 'chateauAshlarStone', luX, luY + 9.18, luZ - 3.8),
    // 419: Traditional Northern Vietnamese Chánh Điện hall with 4 grounded timber columns & double-tier flat-ridge roof
    makeReliefBox(7.8, 3.6, 4.2, 'merbauTimberDeck', luX, luY + 1.95, luZ + 3.1),
    makeReliefBox(9.0, 0.95, 6.4, 'slateMansardRoof', luX, luY + 4.18, luZ + 3.6),
    makeReliefBox(6.8, 0.85, 4.6, 'slateMansardRoof', luX, luY + 5.02, luZ + 3.6),
    // 421: Twin bronze/stone incense cauldrons (Lư Hương) before Buddha terrace
    makeReliefCyl(0.45, 0.55, 1.05, 6, 'greenSteelPier', luX - 2.8, luY + 0.65, luZ + 0.2),
    makeReliefCyl(0.45, 0.55, 1.05, 6, 'greenSteelPier', luX + 2.8, luY + 0.65, luZ + 0.2),
    // 422: Stone stairway with carved side balustrades ascending from Le Jardin d'Amour trail
    makeReliefBox(4.0, 0.45, 3.2, 'chateauAshlarStone', luX - 7.8, luY + 0.22, luZ + 5.6),
    makeReliefBox(0.35, 0.95, 3.2, 'chateauAshlarStone', luX - 9.8, luY + 0.62, luZ + 5.6),
    makeReliefBox(0.35, 0.95, 3.2, 'chateauAshlarStone', luX - 5.8, luY + 0.62, luZ + 5.6),
    // 423: Manicured bonsai pine planter boxes flanking sanctuary terrace
    makeReliefBox(1.35, 0.55, 1.35, 'chateauAshlarStone', luX - 6.8, luY + 0.40, luZ - 2.5),
    makeReliefBox(1.35, 0.55, 1.35, 'chateauAshlarStone', luX + 6.8, luY + 0.40, luZ - 2.5)
  );
  // 419 front timber veranda columns embedded -0.15m into floor & connecting to lower eave
  for (const cxO of [-3.4, -1.15, 1.15, 3.4]) {
    w3CvAtlas.push(makeReliefCyl(0.13, 0.15, 3.85, 5, 'merbauTimberDeck', luX + cxO, luY + 1.98, luZ + 6.15));
  }
  // 420: Gilded flat-ridge roof dragon-scroll finial seated flush (ridgeTopY - 0.05) on Chánh Điện
  w3CvGold.push(
    new THREE.BoxGeometry(4.4, 0.28, 0.24).translate(luX, luY + 5.54, luZ + 3.6),
    new THREE.ConeGeometry(0.24, 0.62, 5).translate(luX, luY + 5.92, luZ + 3.6)
  );
  for (const s of [-1, 1]) {
    const bp = createSculptedRockGeometry(1052 + (s > 0 ? 1 : 0), 0.95, 1.15, 0.95, 2).translate(luX + s * 6.8, luY + 1.38, luZ - 2.5);
    colorizeGeo(bp, 0x225a24);
    w3CvLeaf.push(bp);
  }

  // 424–440: Temple stone pathway, stone lanterns, mountain pine grove & bridge collars
  const rampMidY = Math.max(fvY, esY, ctx.getHeight(fvX, -170.0));
  w3CvAtlas.push(
    makeReliefBox(6.2, 7.6, 9.0, 'chateauAshlarStone', fvX, rampMidY - 3.7, -170.0),
    makeReliefBox(6.4, 0.45, 9.2, 'baNaMosaicPaver', fvX, rampMidY + 0.15, -170.0),
    // Mountain shrine steps & tea pergola
    makeReliefBox(1.85, 0.45, 2.8, 'chateauAshlarStone', stX + 3.2, fvY + 0.35, stZ),
    makeReliefCyl(0.10, 0.12, 3.6, 5, 'merbauTimberDeck', -84.2, wEndY + 1.75, -148.5),
    makeReliefCyl(0.10, 0.12, 3.6, 5, 'merbauTimberDeck', -84.2, wEndY + 1.75, -142.5),
    makeReliefBox(0.35, 0.42, 6.6, 'champagneGoldCladding', -84.2, wEndY + 3.55, -145.5),
    // Mountain grotto shrine wooden altar table & retaining curb
    makeReliefBox(4.0, 5.6, 2.8, 'chateauAshlarStone', dbX + 4.8, dbY - 2.8, dbZ + 1.2),
    makeReliefBox(4.1, 0.22, 2.9, 'baNaMosaicPaver', dbX + 4.8, dbY + 0.11, dbZ + 1.2),
    makeReliefBox(3.8, 0.18, 2.6, 'merbauTimberDeck', dbX + 4.8, dbY + 2.55, dbZ + 1.2),
    makeReliefCyl(0.08, 0.10, 2.75, 5, 'merbauTimberDeck', dbX + 3.1, dbY + 1.28, dbZ + 0.1),
    makeReliefCyl(0.08, 0.10, 2.75, 5, 'merbauTimberDeck', dbX + 6.5, dbY + 1.28, dbZ + 0.1),
    makeReliefCyl(0.08, 0.10, 2.75, 5, 'merbauTimberDeck', dbX + 3.1, dbY + 1.28, dbZ + 2.3),
    makeReliefCyl(0.08, 0.10, 2.75, 5, 'merbauTimberDeck', dbX + 6.5, dbY + 1.28, dbZ + 2.3),
    makeReliefBox(0.55, 0.85, 10.5, 'chateauAshlarStone', 114.6, ctx.getHeight(114.6, -138.0) + 0.35, -138.0)
  );
  for (const s of [-1, 1]) {
    w3CvAtlas.push(
      makeReliefCyl(0.16, 0.22, 0.92, 5, 'chateauAshlarStone', fvX + s * 3.1, fvY + 0.72, fvZ + s * 3.1),
      makeReliefCyl(0.12, 0.16, 1.85, 5, 'chateauAshlarStone', stX + 3.6, fvY + 1.05, stZ + s * 2.0),
      makeReliefCyl(0.28, 0.20, 0.58, 6, 'chateauAshlarStone', -81.2 + s * 2.4, wEndY + 1.25, -135.4),
      makeReliefBox(1.85, 0.46, 0.52, 'chateauAshlarStone', ljX + s * 5.2, ljY + 0.32, ljZ),
      makeReliefCyl(0.14, 0.18, 2.25, 5, 'chateauAshlarStone', esX + s * 5.8, esY + 1.25, esZ + 5.8)
    );
    w3CvGold.push(
      new THREE.BoxGeometry(0.26, 0.34, 0.26).translate(stX + 3.6, fvY + 2.15, stZ + s * 2.0),
      new THREE.BoxGeometry(0.28, 0.34, 0.28).translate(esX + s * 5.8, esY + 2.55, esZ + 5.8)
    );
  }
  // 431–432: Cầu Vàng central pier granite rockery collars & champagne-gold under-deck structural rib brackets
  for (const px of [-46, 0, 46]) {
    const pc = getGoldenBridgeCurveAtX(px);
    const pGy = ctx.getHeight(px, pc.z);
    w3CvAtlas.push(makeReliefCyl(1.45, 1.85, 1.35, 6, 'giantHandMossyStone', px, pGy + 0.45, pc.z));
    w3CvGold.push(new THREE.BoxGeometry(0.45, 0.55, 4.4).translate(px, pc.y - 0.65, pc.z));
  }
  // 433: East & West arrival plaza brass heritage map lecterns
  for (const [mx, my] of [[-77.2, wEndY], [77.2, eEndY]] as const) {
    w3CvAtlas.push(makeReliefBox(0.55, 1.02, 0.45, 'chateauAshlarStone', mx, my + 0.52, -140.2));
    w3CvGold.push(new THREE.BoxGeometry(0.75, 0.10, 0.52).rotateX(0.32).translate(mx, my + 1.08, -140.2));
  }
  // 434: Le Jardin d'Amour floral arch trellises (grounded posts)
  for (const ax of [93.5, 108.5]) {
    const ay = Math.max(ctx.getHeight(ax, -145.5), ctx.getHeight(ax, -147.2), ctx.getHeight(ax, -143.8));
    w3CvAtlas.push(
      makeReliefCyl(0.07, 0.08, 3.85, 5, 'greenSteelPier', ax, ay + 0.85, -147.2),
      makeReliefCyl(0.07, 0.08, 3.85, 5, 'greenSteelPier', ax, ay + 0.85, -143.8),
      makeReliefBox(0.24, 0.24, 3.6, 'lobeliaVioletBloom', ax, ay + 2.78, -145.5)
    );
  }
  // 439: Bà Nà mist-shrouded pine clusters framing Luna Castle & Chùa Linh Ứng (clear >= 5.5m outside all walls & terraces!)
  for (const [tx, tz] of [[-139.5, -176], [-116, -185.5], [137.5, -174], [116, -182.5]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w3CvAtlas.push(makeReliefCyl(0.18, 0.26, 4.2, 5, 'merbauTimberDeck', tx, ty + 2.0, tz));
    const pineTop = createSculptedRockGeometry(1115 + Math.round(Math.abs(tx)), 2.4, 3.6, 2.4, 2).translate(tx, ty + 5.6, tz);
    colorizeGeo(pineTop, 0x1e4d22);
    w3CvLeaf.push(pineTop);
  }

  const w3CvAtlasMesh = createMergedMesh('GoldenBridgeWave3Atlas', w3CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w3CvAtlasMesh) group.add(w3CvAtlasMesh);
  const w3CvGoldMesh = createMergedMesh('GoldenBridgeWave3Gold', w3CvGold, brushedGoldMat, false, false);
  if (w3CvGoldMesh) group.add(w3CvGoldMesh);
  const w3CvLeafMesh = createMergedMesh('GoldenBridgeWave3Leaf', w3CvLeaf, foliageMat, false, false);
  if (w3CvLeafMesh) group.add(w3CvLeafMesh);

  // ==========================================================================
  // WAVE 4 UPGRADES (Items 801–840): Bà Nà Brew Plaza, Alpine Coaster Station,
  // Le Jardin d'Amour Maze & Sculpture Terrace, Chùa Linh Ứng Bell/Drum Pavilions
  // ==========================================================================
  const w4CvAtlas: THREE.BufferGeometry[] = [];
  const w4CvGold: THREE.BufferGeometry[] = [];
  const w4CvLeaf: THREE.BufferGeometry[] = [];

  // 801–807: Quán Trà Thiền Bà Nà (Vietnamese Mountain Tea Pavilion & Bonsai Court at -124, -152)
  const bpX = -124.0;
  const bpZ = -152.0;
  const bpY = Math.max(
    ctx.getHeight(bpX, bpZ),
    ctx.getHeight(bpX - 6.5, bpZ - 5.5),
    ctx.getHeight(bpX + 6.5, bpZ - 5.5),
    ctx.getHeight(bpX - 6.5, bpZ + 5.5),
    ctx.getHeight(bpX + 6.5, bpZ + 5.5)
  );
  w4CvAtlas.push(
    makeReliefBox(13.2, 7.6, 11.2, 'chateauAshlarStone', bpX, bpY - 3.7, bpZ),
    makeReliefBox(13.6, 0.26, 11.6, 'baNaMosaicPaver', bpX, bpY + 0.13, bpZ),
    // Traditional timber tea pavilion with curved Vietnamese terracotta roof
    makeReliefBox(6.2, 3.4, 4.4, 'merbauTimberDeck', bpX - 2.6, bpY + 1.85, bpZ - 2.4),
    remapRelief(createVietnameseCurvedRoofGeometry(7.6, 5.8, 2.8, 1.4, 1.45, 0.32), 'slateMansardRoof').translate(bpX - 2.6, bpY + 3.55, bpZ - 2.4),
    // 4-post timber sun-pergola shading tea courtyard
    makeReliefBox(4.4, 0.18, 3.6, 'merbauTimberDeck', bpX + 3.2, bpY + 2.95, bpZ + 1.8),
    makeReliefCyl(0.09, 0.11, 3.05, 5, 'merbauTimberDeck', bpX + 1.2, bpY + 1.45, bpZ + 0.2),
    makeReliefCyl(0.09, 0.11, 3.05, 5, 'merbauTimberDeck', bpX + 5.2, bpY + 1.45, bpZ + 0.2),
    makeReliefCyl(0.09, 0.11, 3.05, 5, 'merbauTimberDeck', bpX + 1.2, bpY + 1.45, bpZ + 3.4),
    makeReliefCyl(0.09, 0.11, 3.05, 5, 'merbauTimberDeck', bpX + 5.2, bpY + 1.45, bpZ + 3.4),
    makeReliefBox(3.2, 0.45, 2.4, 'chateauAshlarStone', bpX + 7.2, bpY - 0.15, bpZ + 1.8)
  );
  for (const s of [-1, 1]) {
    w4CvGold.push(
      new THREE.CylinderGeometry(0.32, 0.42, 0.85, 6).translate(bpX - 2.6 + s * 4.0, bpY + 0.65, bpZ - 2.4),
      new THREE.CylinderGeometry(0.06, 0.08, 3.1, 5).translate(bpX + 5.8, bpY + 1.65, bpZ + 1.8 + s * 1.6)
    );
    w4CvAtlas.push(
      makeReliefCyl(0.38, 0.36, 0.96, 6, 'merbauTimberDeck', bpX + 2.4 + s * 1.1, bpY + 0.68, bpZ + 1.8),
      makeReliefCyl(0.38, 0.36, 0.96, 6, 'merbauTimberDeck', bpX - 1.2 + s * 1.4, bpY + 0.68, bpZ + 2.8)
    );
  }
  w4CvGold.push(new THREE.BoxGeometry(0.18, 0.32, 3.5).translate(bpX + 5.8, bpY + 3.25, bpZ + 1.8));

  // 808–812: Ga Xe Trượt Ống Bà Nà (Alpine Coaster boarding station & downhill track at 114, -152)
  const acX = 114.0;
  const acZ = -152.0;
  const acY = Math.max(
    ctx.getHeight(acX, acZ),
    ctx.getHeight(acX - 4.0, acZ - 3.2),
    ctx.getHeight(acX + 4.0, acZ + 3.2)
  );
  w4CvAtlas.push(
    makeReliefBox(8.2, 6.8, 6.4, 'chateauAshlarStone', acX, acY - 3.3, acZ),
    makeReliefBox(8.4, 0.24, 6.6, 'baNaMosaicPaver', acX, acY + 0.12, acZ),
    makeReliefBox(6.8, 0.22, 5.2, 'slateMansardRoof', acX, acY + 3.25, acZ),
    // 810: Elevated twin-rail downhill track curve descending east
    makeReliefBox(12.5, 0.16, 0.14, 'greenSteelPier', acX + 9.2, acY + 0.45, acZ - 0.52, 0, 0, -0.18),
    makeReliefBox(12.5, 0.16, 0.14, 'greenSteelPier', acX + 9.2, acY + 0.45, acZ + 0.52, 0, 0, -0.18)
  );
  for (const ox of [-3.0, 3.0]) {
    for (const oz of [-2.2, 2.2]) {
      w4CvAtlas.push(makeReliefCyl(0.10, 0.12, 3.25, 5, 'greenSteelPier', acX + ox, acY + 1.62, acZ + oz));
    }
  }
  for (let ts = 0; ts < 3; ts++) {
    const tx = acX + 5.5 + ts * 3.8;
    const tGy = ctx.getHeight(tx, acZ) - 0.8;
    const tTop = acY + 0.85 - ts * 0.65;
    const tH = Math.max(1.5, tTop - tGy);
    w4CvAtlas.push(makeReliefCyl(0.10, 0.12, tH, 5, 'greenSteelPier', tx, tGy + tH * 0.5, acZ));
  }
  // 812: 2 champagne-gold Alpine Coaster sled carts
  w4CvGold.push(
    new THREE.BoxGeometry(1.45, 0.48, 0.92).translate(acX - 0.8, acY + 0.55, acZ),
    new THREE.BoxGeometry(1.45, 0.48, 0.92).translate(acX + 1.6, acY + 0.55, acZ)
  );

  // 813–817: Vườn Tượng & Mê Cung Le Jardin d'Amour (Hedge-Maze & Sculpture Terrace at 122, -142)
  const mzX = 122.0;
  const mzZ = -142.0;
  const mzY = Math.max(
    ctx.getHeight(mzX, mzZ),
    ctx.getHeight(mzX - 5.2, mzZ - 4.4),
    ctx.getHeight(mzX + 5.2, mzZ + 4.4)
  );
  w4CvAtlas.push(
    makeReliefBox(10.6, 6.8, 9.0, 'chateauAshlarStone', mzX, mzY - 3.3, mzZ),
    makeReliefBox(11.0, 0.24, 9.4, 'baNaMosaicPaver', mzX, mzY + 0.12, mzZ),
    makeReliefCyl(0.58, 0.68, 1.35, 6, 'chateauAshlarStone', mzX, mzY + 0.85, mzZ),
    makeReliefBox(8.6, 0.48, 0.52, 'chateauAshlarStone', mzX, mzY + 0.42, mzZ + 4.0)
  );
  w4CvGold.push(new THREE.TorusGeometry(0.68, 0.06, 4, 7).translate(mzX, mzY + 2.25, mzZ));
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-3.4, 3.4]) {
      w4CvAtlas.push(makeReliefCyl(0.28, 0.22, 0.82, 6, 'chateauAshlarStone', mzX + sx, mzY + 0.62, mzZ + sz));
    }
  }
  for (const s of [-1, 1]) {
    const h1 = new THREE.BoxGeometry(7.2, 0.95, 0.52).translate(mzX, mzY + 0.65, mzZ + s * 2.6);
    const h2 = new THREE.BoxGeometry(0.52, 0.95, 4.8).translate(mzX + s * 3.2, mzY + 0.65, mzZ);
    colorizeGeo(h1, 0x2a6626);
    colorizeGeo(h2, 0x2a6626);
    w4CvLeaf.push(h1, h2);
  }

  // 818–840: Luna Castle curtain wall & obelisk, Eclipse Square balustrade/benches/compass, Chùa Linh Ứng Bell & Drum Pavilions,
  // French Village arcade & Morris kiosk, Debay tasting bar, Marseille tension pylon, Cầu Vàng markers, Mosaic viewing deck & outer pines
  w4CvAtlas.push(
    // 818–819: Mountain karst shrine stone lantern & stone boundary wall
    makeReliefBox(1.15, 2.6, 8.6, 'chateauAshlarStone', lcX - 8.2, lcY + 1.3, lcZ),
    makeReliefCyl(0.45, 0.55, 2.2, 6, 'chateauAshlarStone', lcX - 8.2, lcY + 1.1, lcZ + 4.4),
    makeReliefCyl(0.28, 0.45, 3.2, 4, 'chateauAshlarStone', lcX, lcY + 1.75, lcZ + 5.2, Math.PI * 0.25),
    // 821–822: Zen courtyard north stone balustrade & benches
    makeReliefBox(16.0, 0.92, 0.36, 'chateauAshlarStone', esX, esY + 0.62, esZ - 7.8),
    makeReliefBox(5.2, 0.48, 0.58, 'chateauAshlarStone', esX - 4.2, esY + 0.42, esZ - 5.2),
    makeReliefBox(5.2, 0.48, 0.58, 'chateauAshlarStone', esX + 4.2, esY + 0.42, esZ - 5.2),
    // 824 & 826: Chùa Linh Ứng Lầu Chuông (Bell Pavilion) & Lầu Trống (Drum Pavilion) on flanking terrace corners
    makeReliefBox(3.4, 0.22, 3.4, 'slateMansardRoof', luX + 7.2, luY + 3.35, luZ + 5.2),
    makeReliefCyl(0.14, 2.55, 1.45, 4, 'slateMansardRoof', luX + 7.2, luY + 4.15, luZ + 5.2, Math.PI * 0.25),
    makeReliefBox(3.4, 0.22, 3.4, 'slateMansardRoof', luX - 7.2, luY + 3.35, luZ + 5.2),
    makeReliefCyl(0.14, 2.55, 1.45, 4, 'slateMansardRoof', luX - 7.2, luY + 4.15, luZ + 5.2, Math.PI * 0.25),
    // 827: Chùa Linh Ứng stone Bình Phong meditation screen
    makeReliefBox(3.6, 2.1, 0.42, 'chateauAshlarStone', luX, luY + 1.20, luZ + 7.4),
    // 829–830: Temple south timber cloister roof & stone lantern column
    makeReliefBox(11.0, 0.48, 1.85, 'slateMansardRoof', fvX, fvY + 3.85, fvZ + 6.4),
    makeReliefCyl(0.45, 0.52, 2.6, 6, 'chateauAshlarStone', fvX - 5.8, fvY + 1.65, fvZ + 4.6),
    makeReliefCyl(0.14, 0.72, 0.62, 6, 'slateMansardRoof', fvX - 5.8, fvY + 3.22, fvZ + 4.6),
    // 832–833: Mountain shrine stone incense counter & timber trellis arch
    makeReliefBox(2.4, 0.95, 0.72, 'chateauAshlarStone', dbX, dbY + 0.55, dbZ + 3.8),
    makeReliefCyl(0.07, 0.08, 2.85, 5, 'merbauTimberDeck', dbX + 2.6, dbY + 1.42, dbZ + 3.2),
    makeReliefCyl(0.07, 0.08, 2.85, 5, 'merbauTimberDeck', dbX + 7.0, dbY + 1.42, dbZ + 3.2),
    makeReliefBox(4.6, 0.16, 0.18, 'merbauTimberDeck', dbX + 4.8, dbY + 2.85, dbZ + 3.2),
    makeReliefBox(1.85, 10.5, 1.85, 'greenSteelPier', pylonX, pylonBaseY + 5.2, pylonZ + 6.5),
    makeReliefBox(1.85, 0.48, 0.58, 'merbauTimberDeck', -78.2, wEndY + 0.42, -148.0),
    makeReliefBox(7.2, 0.32, 3.6, 'merbauTimberDeck', 0.0, ctx.getHeight(0, -131.0) + 0.35, -131.0)
  );
  // 824–826 grounded corner posts + suspended bell/drum
  for (const pavX of [luX + 7.2, luX - 7.2]) {
    for (const pxO of [-1.35, 1.35]) {
      for (const pzO of [-1.35, 1.35]) {
        w4CvAtlas.push(makeReliefCyl(0.10, 0.12, 3.35, 5, 'merbauTimberDeck', pavX + pxO, luY + 1.72, luZ + 5.2 + pzO));
      }
    }
  }
  w4CvGold.push(
    new THREE.CylinderGeometry(0.28, 0.42, 0.85, 6).translate(luX + 7.2, luY + 2.15, luZ + 5.2),
    new THREE.CylinderGeometry(0.45, 0.45, 0.72, 6).rotateZ(Math.PI * 0.5).translate(luX - 7.2, luY + 1.55, luZ + 5.2),
    // 819–820, 823, 828, 836: Luna obelisk finial, Eclipse compass inlay, Linh Ứng lanterns & Cầu Vàng elevation markers
    new THREE.ConeGeometry(0.24, 0.65, 5).translate(lcX, lcY + 3.62, lcZ + 5.2),
    new THREE.CylinderGeometry(1.15, 1.15, 0.06, 6).translate(esX, esY + 0.64, esZ),
    new THREE.BoxGeometry(0.42, 0.32, 0.10).translate(-15.0, getGoldenBridgeCurveAtX(-15).y + 1.35, getGoldenBridgeCurveAtX(-15).z + 2.75),
    new THREE.BoxGeometry(0.42, 0.32, 0.10).translate(15.0, getGoldenBridgeCurveAtX(15).y + 1.35, getGoldenBridgeCurveAtX(15).z + 2.75)
  );
  // 829: French Village south arcade columns (5 grounded columns)
  for (let ac = -2; ac <= 2; ac++) {
    w4CvAtlas.push(makeReliefCyl(0.18, 0.22, 3.65, 6, 'chateauAshlarStone', fvX + ac * 2.5, fvY + 1.98, fvZ + 6.4));
  }
  // 839–840: Mosaic hydrangea planters & distant outer Bà Nà pines (well clear >= 6m!)
  for (const px of [-24, -8, 8, 24]) {
    const py = ctx.getHeight(px, -132.5);
    w4CvAtlas.push(makeReliefBox(1.15, 0.48, 1.15, 'chateauAshlarStone', px, py + 0.28, -132.5));
  }
  for (const [tx, tz] of [[-137, -148], [133, -152], [134, -138]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w4CvAtlas.push(makeReliefCyl(0.18, 0.26, 4.6, 5, 'merbauTimberDeck', tx, ty + 2.1, tz));
    const pine = createSculptedRockGeometry(1293 + Math.round(Math.abs(tx)), 2.3, 3.5, 2.3, 2).translate(tx, ty + 5.8, tz);
    colorizeGeo(pine, 0x1d4d22);
    w4CvLeaf.push(pine);
  }

  const w4CvAtlasMesh = createMergedMesh('GoldenBridgeWave4Atlas', w4CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w4CvAtlasMesh) group.add(w4CvAtlasMesh);
  const w4CvGoldMesh = createMergedMesh('GoldenBridgeWave4Gold', w4CvGold, brushedGoldMat, false, false);
  if (w4CvGoldMesh) group.add(w4CvGoldMesh);
  const w4CvLeafMesh = createMergedMesh('GoldenBridgeWave4Leaf', w4CvLeaf, foliageMat, false, false);
  if (w4CvLeafMesh) group.add(w4CvLeafMesh);

  // ==========================================================================
  // WAVE 5 UPGRADES (Items 1201–1240): French Village Fountain Square & Stone
  // Arcade, Suối Mơ Cloud Viewing Terrace, Le Jardin d'Amour Botanical Pergola,
  // Luna Castle East Bastion, Golden Bridge, Marseille, Debay & Linh Ứng Details
  // ==========================================================================
  const w5CvAtlas: THREE.BufferGeometry[] = [];
  const w5CvGold: THREE.BufferGeometry[] = [];
  const w5CvLeaf: THREE.BufferGeometry[] = [];

  // 1201–1208: Chùa Linh Ứng Tây Sơn Courtyard & Timber Cloister (-104, -158)
  const fsX = -104.0;
  const fsZ = -158.0;
  const fsY = Math.max(
    ctx.getHeight(fsX, fsZ),
    ctx.getHeight(fsX - 5.5, fsZ - 4.5),
    ctx.getHeight(fsX + 5.5, fsZ - 4.5),
    ctx.getHeight(fsX - 5.5, fsZ + 4.5),
    ctx.getHeight(fsX + 5.5, fsZ + 4.5)
  );
  w5CvAtlas.push(
    makeReliefBox(11.4, 7.2, 9.4, 'chateauAshlarStone', fsX, fsY - 3.5, fsZ),
    makeReliefBox(11.8, 0.24, 9.8, 'baNaMosaicPaver', fsX, fsY + 0.12, fsZ),
    makeReliefCyl(2.1, 2.35, 0.65, 8, 'chateauAshlarStone', fsX, fsY + 0.45, fsZ + 0.6),
    makeReliefCyl(0.52, 0.72, 1.35, 8, 'chateauAshlarStone', fsX, fsY + 1.25, fsZ + 0.6),
    makeReliefBox(8.6, 0.42, 2.2, 'merbauTimberDeck', fsX, fsY + 3.45, fsZ - 3.4),
    remapRelief(createVietnameseCurvedRoofGeometry(9.6, 3.2, 5.4, 0.6, 1.25, 0.26), 'slateMansardRoof').translate(fsX, fsY + 3.66, fsZ - 3.4),
    makeReliefCyl(0.45, 0.45, 0.85, 6, 'merbauTimberDeck', fsX - 3.8, fsY + 0.55, fsZ + 3.2),
    makeReliefCyl(0.45, 0.45, 0.85, 6, 'merbauTimberDeck', fsX + 3.8, fsY + 0.55, fsZ + 3.2),
    makeReliefCyl(0.14, 0.22, 2.4, 6, 'chateauAshlarStone', fsX + 4.8, fsY + 1.30, fsZ - 0.6)
  );
  for (let fc = -1.5; fc <= 1.5; fc += 1.0) {
    w5CvAtlas.push(makeReliefCyl(0.14, 0.18, 3.45, 6, 'merbauTimberDeck', fsX + fc * 2.4, fsY + 1.70, fsZ - 3.4));
  }
  // 1204: 4 limestone promenade benches ringing fountain
  for (const s of [-1, 1]) {
    w5CvAtlas.push(
      makeReliefBox(2.2, 0.46, 0.52, 'chateauAshlarStone', fsX + s * 3.4, fsY + 0.38, fsZ + 0.6),
      makeReliefBox(2.2, 0.46, 0.52, 'chateauAshlarStone', fsX, fsY + 0.38, fsZ + 0.6 + s * 2.8)
    );
  }
  // 1203 & 1208: Gilded fountain spout finial & clock dial
  w5CvGold.push(
    new THREE.ConeGeometry(0.32, 0.72, 6).translate(fsX, fsY + 2.25, fsZ + 0.6),
    new THREE.CylinderGeometry(0.42, 0.42, 0.28, 6).rotateX(Math.PI * 0.5).translate(fsX + 4.8, fsY + 3.55, fsZ - 0.6)
  );

  // 1209–1215: Đài Vọng Cảnh Suối Mơ (Suối Mơ Cloud Viewing Terrace at -56, -126)
  const smX = -56.0;
  const smZ = -126.0;
  const smY = Math.max(
    ctx.getHeight(smX, smZ),
    ctx.getHeight(smX - 4.5, smZ - 3.5),
    ctx.getHeight(smX + 4.5, smZ + 3.5)
  );
  w5CvAtlas.push(
    makeReliefBox(9.4, 7.6, 7.2, 'chateauAshlarStone', smX, smY - 3.7, smZ),
    makeReliefBox(9.8, 0.26, 7.6, 'merbauTimberDeck', smX, smY + 0.15, smZ),
    // 1211: 4-post timber wind-shelter pavilion with flush slate roof
    makeReliefBox(4.4, 0.22, 3.6, 'slateMansardRoof', smX - 1.8, smY + 3.15, smZ - 1.2),
    makeReliefCyl(0.14, 3.2, 1.35, 4, 'slateMansardRoof', smX - 1.8, smY + 3.85, smZ - 1.2, Math.PI * 0.25),
    // 1212–1214: Telescope pedestal, 2 alpine planters & stepped stone access stair
    makeReliefCyl(0.16, 0.20, 1.15, 6, 'chateauAshlarStone', smX + 2.8, smY + 0.72, smZ + 2.2),
    makeReliefBox(1.6, 0.52, 0.72, 'chateauAshlarStone', smX - 3.2, smY + 0.42, smZ + 2.8),
    makeReliefBox(1.6, 0.52, 0.72, 'chateauAshlarStone', smX + 0.8, smY + 0.42, smZ + 2.8),
    makeReliefBox(2.6, 0.45, 2.2, 'chateauAshlarStone', smX + 5.6, smY - 0.12, smZ - 1.2)
  );
  for (const ox of [-3.6, 0.0]) {
    for (const oz of [-2.7, 0.3]) {
      w5CvAtlas.push(makeReliefCyl(0.09, 0.11, 3.15, 5, 'merbauTimberDeck', smX + ox, smY + 1.58, smZ + oz));
    }
  }
  w5CvGold.push(
    new THREE.BoxGeometry(9.6, 0.10, 0.10).translate(smX, smY + 1.15, smZ + 3.6),
    new THREE.CylinderGeometry(0.08, 0.12, 0.65, 5).rotateZ(Math.PI * 0.45).translate(smX + 2.8, smY + 1.38, smZ + 2.2),
    new THREE.BoxGeometry(0.26, 0.34, 0.26).translate(smX - 4.4, smY + 1.35, smZ + 3.6),
    new THREE.BoxGeometry(0.26, 0.34, 0.26).translate(smX + 4.4, smY + 1.35, smZ + 3.6)
  );

  // 1216–1222: Vườn Địa Đàng (Le Jardin d'Amour Upper Botanical Pergola Terrace at 122, -128)
  const vdX = 122.0;
  const vdZ = -128.0;
  const vdY = Math.max(
    ctx.getHeight(vdX, vdZ),
    ctx.getHeight(vdX - 4.8, vdZ - 3.6),
    ctx.getHeight(vdX + 4.8, vdZ + 3.6)
  );
  w5CvAtlas.push(
    makeReliefBox(9.8, 6.8, 7.6, 'chateauAshlarStone', vdX, vdY - 3.3, vdZ),
    makeReliefBox(10.2, 0.24, 8.0, 'baNaMosaicPaver', vdX, vdY + 0.12, vdZ),
    // 1217: 3-bay wisteria pergola lintel + 6 grounded columns
    makeReliefBox(7.8, 0.26, 2.8, 'merbauTimberDeck', vdX, vdY + 3.18, vdZ - 1.2),
    // 1218, 1220–1222: Sundial plinth, amphora urns, south stone balustrade & garden bench
    makeReliefCyl(0.38, 0.46, 1.05, 6, 'chateauAshlarStone', vdX, vdY + 0.68, vdZ + 1.8),
    makeReliefCyl(0.28, 0.20, 0.78, 6, 'chateauAshlarStone', vdX - 3.8, vdY + 0.55, vdZ + 2.6),
    makeReliefCyl(0.28, 0.20, 0.78, 6, 'chateauAshlarStone', vdX + 3.8, vdY + 0.55, vdZ + 2.6),
    makeReliefBox(9.2, 0.78, 0.34, 'chateauAshlarStone', vdX, vdY + 0.52, vdZ + 3.6),
    makeReliefBox(2.2, 0.46, 0.54, 'chateauAshlarStone', vdX, vdY + 0.38, vdZ - 1.2)
  );
  for (const pxO of [-3.4, 0.0, 3.4]) {
    for (const pzO of [-2.3, -0.1]) {
      w5CvAtlas.push(makeReliefCyl(0.11, 0.13, 3.18, 5, 'chateauAshlarStone', vdX + pxO, vdY + 1.60, vdZ + pzO));
    }
  }
  w5CvGold.push(new THREE.ConeGeometry(0.22, 0.35, 5).translate(vdX, vdY + 1.35, vdZ + 1.8));
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-3.0, 2.8]) {
      const topiary = createSculptedRockGeometry(1411 + Math.round(Math.abs(sx * 10 + sz)), 0.58, 0.95, 0.58, 2).translate(vdX + sx, vdY + 0.85, vdZ + sz);
      colorizeGeo(topiary, 0x2a6a28);
      w5CvLeaf.push(topiary);
    }
  }

  // 1223–1240: Mountain karst shrine, zen podium, Cầu Vàng welcome plinths & Chùa Linh Ứng details
  w5CvAtlas.push(
    makeReliefCyl(0.65, 0.85, 2.8, 6, 'chateauAshlarStone', lcX + 8.5, lcY + 1.4, lcZ + 4.5),
    makeReliefBox(0.45, 0.85, 4.2, 'chateauAshlarStone', lcX - 3.6, lcY + 0.55, lcZ + 7.2),
    makeReliefBox(0.45, 0.85, 4.2, 'chateauAshlarStone', lcX + 3.6, lcY + 0.55, lcZ + 7.2),
    makeReliefBox(5.2, 0.42, 3.6, 'merbauTimberDeck', esX + 6.8, esY + 0.32, esZ + 5.8),
    makeReliefCyl(0.10, 0.12, 2.6, 5, 'chateauAshlarStone', esX - 6.8, esY + 1.42, esZ + 5.8),
    makeReliefBox(1.15, 1.35, 0.52, 'chateauAshlarStone', -72.0, wEndY + 0.72, -142.5),
    makeReliefBox(1.15, 1.35, 0.52, 'chateauAshlarStone', 72.0, ctx.getHeight(72.0, -142.5) + 0.72, -142.5),
    makeReliefBox(2.4, 0.95, 0.85, 'merbauTimberDeck', -76.5, wEndY + 0.58, -145.5),
    makeReliefBox(2.8, 0.22, 2.8, 'slateMansardRoof', luX, luY + 3.10, luZ + 3.4),
    makeReliefCyl(0.12, 2.1, 1.15, 4, 'slateMansardRoof', luX, luY + 3.72, luZ + 3.4, Math.PI * 0.25),
    makeReliefBox(0.75, 0.85, 0.75, 'chateauAshlarStone', luX - 2.6, luY + 0.52, luZ + 9.2),
    makeReliefBox(0.75, 0.85, 0.75, 'chateauAshlarStone', luX + 2.6, luY + 0.52, luZ + 9.2)
  );
  for (const ox of [-1.1, 1.1]) {
    for (const oz of [-1.1, 1.1]) {
      w5CvAtlas.push(makeReliefCyl(0.08, 0.10, 3.10, 5, 'merbauTimberDeck', luX + ox, luY + 1.55, luZ + 3.4 + oz));
    }
  }
  w5CvGold.push(
    new THREE.CylinderGeometry(0.05, 0.06, 3.6, 5).translate(lcX - 3.6, lcY + 2.4, lcZ + 5.6),
    new THREE.CylinderGeometry(0.05, 0.06, 3.6, 5).translate(lcX + 3.6, lcY + 2.4, lcZ + 5.6),
    new THREE.CylinderGeometry(0.45, 0.36, 0.85, 6).translate(luX, luY + 0.58, luZ + 3.4),
    new THREE.ConeGeometry(0.20, 0.55, 5).translate(-28.0, getGoldenBridgeCurveAtX(-28).y + 1.75, getGoldenBridgeCurveAtX(-28).z + 2.75),
    new THREE.ConeGeometry(0.20, 0.55, 5).translate(28.0, getGoldenBridgeCurveAtX(28).y + 1.75, getGoldenBridgeCurveAtX(28).z + 2.75)
  );
  // 1228: 4 Eclipse Square gilded solar-disc bollards
  for (const [bx, bz] of [[-5.5, 4.2], [5.5, 4.2], [-5.5, -4.2], [5.5, -4.2]] as const) {
    w5CvGold.push(new THREE.CylinderGeometry(0.14, 0.18, 0.95, 5).translate(esX + bx, esY + 0.62, esZ + bz));
  }
  // 1240: Distant outer mountain pines (>= 9m clear of Fountain Square & Suối Mơ Terrace!)
  for (const [tx, tz] of [[-116, -166], [-68, -120], [134, -124]] as const) {
    const ty = ctx.getHeight(tx, tz);
    w5CvAtlas.push(makeReliefCyl(0.18, 0.26, 4.8, 5, 'merbauTimberDeck', tx, ty + 2.1, tz));
    const pine = createSculptedRockGeometry(1452 + Math.round(Math.abs(tx)), 2.3, 3.5, 2.3, 2).translate(tx, ty + 5.8, tz);
    colorizeGeo(pine, 0x1d4d22);
    w5CvLeaf.push(pine);
  }

  const w5CvAtlasMesh = createMergedMesh('GoldenBridgeWave5Atlas', w5CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w5CvAtlasMesh) group.add(w5CvAtlasMesh);
  const w5CvGoldMesh = createMergedMesh('GoldenBridgeWave5Gold', w5CvGold, brushedGoldMat, false, false);
  if (w5CvGoldMesh) group.add(w5CvGoldMesh);
  const w5CvLeafMesh = createMergedMesh('GoldenBridgeWave5Leaf', w5CvLeaf, foliageMat, false, false);
  if (w5CvLeafMesh) group.add(w5CvLeafMesh);

  // ==========================================================================
  // WAVE 15 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADES (castShadow = false, 0 new materials):
  // Cầu Vàng heavy structural railing stanchions, recessed deck-edge lamp housings,
  // cantilevered observation-bay soffit ribs, cascading purple Lobelia clusters,
  // and weathered Giant Hands stone fissures, fingernail cuticle rims & knuckle moss
  // ==========================================================================
  const w15CvAtlas: THREE.BufferGeometry[] = [];
  const w15CvGold: THREE.BufferGeometry[] = [];
  const w15CvLeaf: THREE.BufferGeometry[] = [];

  const orientAtBridgeX = (g: THREE.BufferGeometry, x: number): THREE.BufferGeometry => {
    const c0 = getGoldenBridgeCurveAtX(x - 0.5);
    const c1 = getGoldenBridgeCurveAtX(x + 0.5);
    const c = getGoldenBridgeCurveAtX(x);
    const dx = 1.0;
    const dy = c1.y - c0.y;
    const dz = c1.z - c0.z;
    const yaw = -Math.atan2(dz, dx);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    g.rotateZ(pitch);
    g.rotateY(yaw);
    g.translate(x, c.y, c.z);
    return g;
  };

  // 15.1 Heavy champagne-gold structural railing stanchions, collar caps & angled deck-edge lamp housings
  for (let rx = -60; rx <= 60; rx += 12) {
    for (const side of [-1, 1]) {
      const railZ = side * (deckHalfW + 0.06);
      // Heavy stainless-steel stanchion post & curved top collar joint
      w15CvGold.push(
        orientAtBridgeX(new THREE.BoxGeometry(0.11, 1.28, 0.11).translate(0, 0.66, railZ), rx),
        orientAtBridgeX(new THREE.BoxGeometry(0.16, 0.11, 0.14).translate(0, 1.26, railZ), rx)
      );
      // Low-profile angled deck lamp housing along inner Lobelia curb + warm gold reflector lens
      w15CvAtlas.push(
        orientAtBridgeX(remapRelief(new THREE.BoxGeometry(0.24, 0.18, 0.16), 'slateMansardRoof').translate(0, 0.24, side * 1.82), rx)
      );
      w15CvGold.push(
        orientAtBridgeX(new THREE.BoxGeometry(0.18, 0.08, 0.06).translate(0, 0.22, side * 1.73), rx)
      );
    }
  }

  // 15.2 Flared cantilevered observation/photo-bay soffit ribs & gilded rail plaque trims (x = -18, 0, +18)
  for (const bx of [-18, 0, 18]) {
    for (const side of [-1, 1]) {
      w15CvGold.push(
        orientAtBridgeX(new THREE.BoxGeometry(1.65, 0.18, 0.28).translate(0, -0.45, side * (deckHalfW + 0.22)), bx),
        orientAtBridgeX(new THREE.BoxGeometry(1.45, 0.12, 0.08).translate(0, 1.18, side * (deckHalfW + 0.14)), bx)
      );
    }
  }

  // 15.3 Compact outer Lobelia flower crown tufts tucked flush against outer bridge rails
  for (let lx = -68; lx <= 68; lx += 8) {
    for (const side of [-1, 1]) {
      const zOff = side * 2.60;
      const tuft = remapRelief(new THREE.CylinderGeometry(0.08, 0.10, 0.12, 5), 'lobeliaVioletBloom');
      tuft.scale(1.2, 0.8, 1.0);
      tuft.translate(0, 0.30, zOff);
      w15CvAtlas.push(orientAtBridgeX(tuft, lx));
    }
  }

  // 15.4 Sculpted Giant Hands fingernail cuticle lunula rims & distal bevels (surface fissures & alpha-clipped mossSpots removed to eliminate dark smudges)
  for (const [hx, sideSign] of [[-28.0, -1], [28.0, 1]] as const) {
    const hc = getGoldenBridgeCurveAtX(hx);
    const palmX = hx;
    const palmY = hc.y - 2.75;
    const palmZ = hc.z + 0.35;

    // Sculpted fingernail cuticle lunula rims & distal nail bevel lips on thumb + 4 articulated fingers
    const digitTips: Array<[THREE.Vector3, THREE.Vector3, number]> = [
      [
        new THREE.Vector3(palmX - sideSign * 3.2, palmY + 4.8, palmZ + 3.55),
        new THREE.Vector3(palmX - sideSign * 2.1, palmY + 6.9, palmZ + 3.05),
        0.86
      ],
      [
        new THREE.Vector3(palmX + sideSign * (-2.45 + -0.25 * 0.8), palmY + 7.4 * 0.72, palmZ - 2.65 - 1.12),
        new THREE.Vector3(palmX + sideSign * (-2.45 + -0.25), palmY + 7.4, palmZ - 2.65 - 0.62),
        0.68
      ],
      [
        new THREE.Vector3(palmX + sideSign * (-0.82 + -0.05 * 0.8), palmY + 8.4 * 0.72, palmZ - 2.65 - 1.12),
        new THREE.Vector3(palmX + sideSign * (-0.82 + -0.05), palmY + 8.4, palmZ - 2.65 - 0.62),
        0.70
      ],
      [
        new THREE.Vector3(palmX + sideSign * (0.88 + 0.12 * 0.8), palmY + 7.5 * 0.72, palmZ - 2.65 - 1.12),
        new THREE.Vector3(palmX + sideSign * (0.88 + 0.12), palmY + 7.5, palmZ - 2.65 - 0.62),
        0.66
      ],
      [
        new THREE.Vector3(palmX + sideSign * (2.45 + 0.48 * 0.8), palmY + 6.1 * 0.72, palmZ - 2.65 - 1.12),
        new THREE.Vector3(palmX + sideSign * (2.45 + 0.48), palmY + 6.1, palmZ - 2.65 - 0.62),
        0.56
      ]
    ];
    for (const [prev, tip, tipR] of digitTips) {
      const tipDir = new THREE.Vector3().subVectors(tip, prev).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipDir);
      // Cuticle lunula ridge at base of nail
      const cuticle = remapRelief(new THREE.BoxGeometry(tipR * 1.24, tipR * 0.28, tipR * 0.36), 'giantHandMossyStone');
      cuticle.applyQuaternion(q);
      cuticle.translate(tip.x - tipDir.x * tipR * 1.05, tip.y - tipDir.y * tipR * 1.05, tip.z + tipR * 0.76);
      // Distal fingernail tip bevel
      const nailTip = remapRelief(new THREE.BoxGeometry(tipR * 1.08, tipR * 0.24, tipR * 0.26), 'chateauAshlarStone');
      nailTip.applyQuaternion(q);
      nailTip.translate(tip.x + tipDir.x * tipR * 0.18, tip.y + tipDir.y * tipR * 0.18, tip.z + tipR * 0.80);
      w15CvAtlas.push(cuticle, nailTip);
    }
  }

  const w15CvAtlasMesh = createMergedMesh('GoldenBridgeWave15Atlas', w15CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w15CvAtlasMesh) group.add(w15CvAtlasMesh);
  const w15CvGoldMesh = createMergedMesh('GoldenBridgeWave15Gold', w15CvGold, brushedGoldMat, false, false);
  if (w15CvGoldMesh) group.add(w15CvGoldMesh);
  const w15CvLeafMesh = createMergedMesh('GoldenBridgeWave15Leaf', w15CvLeaf, foliageMat, false, false);
  if (w15CvLeafMesh) group.add(w15CvLeafMesh);

  // ==========================================================================
  // WAVE 21 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADES (castShadow = false, 0 new materials):
  // Cầu Vàng West/East stone abutment gateway piers with gilded lantern-urns,
  // stepped Lobelia/hydrangea terraced flowerbeds & cloud-overlook benches
  // ==========================================================================
  const w21CvAtlas: THREE.BufferGeometry[] = [];
  const w21CvGold: THREE.BufferGeometry[] = [];
  const w21CvLeaf: THREE.BufferGeometry[] = [];

  // 21.1 West & East Stone Abutment Gateway Piers framing Cầu Vàng bridge entry thresholds (x = ±75.6)
  for (const isWest of [true, false]) {
    const endX = isWest ? -75.0 : 75.0;
    const pierX = isWest ? -75.6 : 75.6;
    const sgn = isWest ? -1 : 1;
    const cEnd = getGoldenBridgeCurveAtX(endX);
    const baseY = cEnd.y - 0.25;
    for (const side of [-1, 1]) {
      const pierZ = cEnd.z + side * 3.65;
      // Stepped ashlar plinth, pier shaft, moulded cornice cap & wing-curb transition
      w21CvAtlas.push(
        makeReliefBox(1.18, 0.55, 1.18, 'chateauAshlarStone', pierX, baseY + 0.18, pierZ),
        makeReliefBox(0.88, 2.35, 0.88, 'chateauAshlarStone', pierX, baseY + 1.50, pierZ),
        makeReliefBox(1.06, 0.22, 1.06, 'chateauAshlarStone', pierX, baseY + 2.78, pierZ),
        makeReliefBox(1.45, 0.72, 0.42, 'chateauAshlarStone', pierX + sgn * 1.05, baseY + 0.34, pierZ),
        makeReliefCyl(0.24, 0.18, 0.42, 6, 'chateauAshlarStone', pierX, baseY + 3.08, pierZ)
      );
      // Brushed champagne-gold collar band & gateway lantern-urn finial
      w21CvGold.push(
        new THREE.BoxGeometry(0.96, 0.10, 0.96).translate(pierX, baseY + 2.58, pierZ),
        new THREE.ConeGeometry(0.18, 0.34, 5).translate(pierX, baseY + 3.44, pierZ)
      );
    }
  }

  // 21.2 Stepped Terraced Lobelia & Hydrangea Flowerbeds along southern mosaic walkway slope
  for (const fw of [-36, -20, -4, 12, 28, 40]) {
    const fz = -135.5 + Math.sin(fw * 0.06) * 2.2 + 2.35;
    const fy = ctx.getHeight(fw, fz);
    w21CvAtlas.push(
      makeReliefBox(3.4, 1.65, 1.05, 'chateauAshlarStone', fw, fy - 0.35, fz),
      makeReliefBox(3.1, 0.34, 0.82, 'lobeliaVioletBloom', fw, fy + 0.60, fz)
    );
    for (const side of [-1, 1]) {
      const tuft = createSculptedRockGeometry(1629 + Math.round(Math.abs(fw)) + (side > 0 ? 1 : 0), 0.40, 0.27, 0.32, 2);
      tuft.translate(fw + side * 1.15, fy + 0.80, fz);
      colorizeGeo(tuft, side < 0 ? 0x366d2e : 0x4c8236);
      w21CvLeaf.push(tuft);
    }
  }

  // 21.3 Cloud-Overlook Timber-and-Iron Viewing Benches at panoramic terrace pockets
  for (const bw of [-28, -12, 12, 28]) {
    const bz = -135.5 + Math.sin(bw * 0.06) * 2.2 + 1.05;
    const by = ctx.getHeight(bw, bz);
    w21CvAtlas.push(
      // Merbau timber seat & angled backrest slat
      makeReliefBox(1.75, 0.09, 0.46, 'merbauTimberDeck', bw, by + 0.72, bz),
      makeReliefBox(1.75, 0.34, 0.07, 'merbauTimberDeck', bw, by + 0.98, bz - 0.21, 0, -0.18, 0),
      // Grounded cast-iron side leg/armrest frames embedded into mosaic paver deck
      makeReliefBox(0.08, 0.56, 0.48, 'greenSteelPier', bw - 0.72, by + 0.50, bz),
      makeReliefBox(0.08, 0.56, 0.48, 'greenSteelPier', bw + 0.72, by + 0.50, bz)
    );
    w21CvGold.push(
      new THREE.BoxGeometry(0.22, 0.14, 0.05).translate(bw, by + 1.00, bz - 0.17)
    );
  }

  const w21CvAtlasMesh = createMergedMesh('GoldenBridgeWave21Atlas', w21CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w21CvAtlasMesh) group.add(w21CvAtlasMesh);
  const w21CvGoldMesh = createMergedMesh('GoldenBridgeWave21Gold', w21CvGold, brushedGoldMat, false, false);
  if (w21CvGoldMesh) group.add(w21CvGoldMesh);
  const w21CvLeafMesh = createMergedMesh('GoldenBridgeWave21Leaf', w21CvLeaf, foliageMat, false, false);
  if (w21CvLeafMesh) group.add(w21CvLeafMesh);

  // ==========================================================================
  // WAVE 27 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADES (castShadow = false, 0 new materials):
  // Cầu Vàng stone abutment garden directional signposts (stone plinth + Merbau timber post
  // + dual pointed bilingual route blades + bronze collar/finial) & low-profile stone-and-bronze
  // garden lamp bollards lining abutment terrace thresholds and mosaic garden walkway
  // ==========================================================================
  const w27CvAtlas: THREE.BufferGeometry[] = [];
  const w27CvGold: THREE.BufferGeometry[] = [];

  // 27.1 Cầu Vàng West & East Stone Abutment Garden Directional Signposts (4 corners)
  for (const w27IsWest of [true, false]) {
    const w27SignX = w27IsWest ? -75.8 : 75.8;
    const w27Sgn = w27IsWest ? -1 : 1;
    const w27BaseY = w27IsWest ? wEndY : eEndY;
    for (const w27SignZ of [-139.4, -151.4]) {
      const w27BladeYawA = w27SignZ > -145 ? 0.22 * w27Sgn : -0.22 * w27Sgn;
      const w27BladeYawB = -w27BladeYawA + 0.55 * w27Sgn;
      w27CvAtlas.push(
        // Stepped ashlar stone base plinth grounded into mosaic paver (top at w27BaseY + 0.175)
        makeReliefBox(0.46, 0.56, 0.46, 'chateauAshlarStone', w27SignX, w27BaseY + 0.42, w27SignZ),
        makeReliefBox(0.54, 0.10, 0.54, 'chateauAshlarStone', w27SignX, w27BaseY + 0.72, w27SignZ),
        // Dark-stained Merbau timber signpost shaft
        makeReliefCyl(0.065, 0.08, 2.05, 4, 'merbauTimberDeck', w27SignX, w27BaseY + 1.76, w27SignZ),
        // Upper & lower rustic wooden directional arrow blades aligned cleanly to post & arrow tips
        makeReliefBox(
          0.86,
          0.20,
          0.06,
          'merbauTimberDeck',
          w27SignX + w27Sgn * 0.43 * Math.cos(w27BladeYawA),
          w27BaseY + 2.52,
          w27SignZ - w27Sgn * 0.43 * Math.sin(w27BladeYawA),
          w27BladeYawA
        ),
        makeReliefBox(
          0.76,
          0.18,
          0.06,
          'merbauTimberDeck',
          w27SignX - w27Sgn * 0.38 * Math.cos(w27BladeYawB),
          w27BaseY + 2.22,
          w27SignZ + w27Sgn * 0.38 * Math.sin(w27BladeYawB),
          w27BladeYawB
        )
      );
      // Pointed arrow tips flush with each directional blade end
      const w27TipA = remapRelief(new THREE.ConeGeometry(0.11, 0.18, 4), 'merbauTimberDeck');
      w27TipA.rotateZ(-w27Sgn * Math.PI * 0.5);
      w27TipA.rotateY(w27BladeYawA);
      w27TipA.translate(
        w27SignX + w27Sgn * 0.94 * Math.cos(w27BladeYawA),
        w27BaseY + 2.52,
        w27SignZ - w27Sgn * 0.94 * Math.sin(w27BladeYawA)
      );
      const w27TipB = remapRelief(new THREE.ConeGeometry(0.10, 0.16, 4), 'merbauTimberDeck');
      w27TipB.rotateZ(w27Sgn * Math.PI * 0.5);
      w27TipB.rotateY(w27BladeYawB);
      w27TipB.translate(
        w27SignX - w27Sgn * 0.83 * Math.cos(w27BladeYawB),
        w27BaseY + 2.22,
        w27SignZ + w27Sgn * 0.83 * Math.sin(w27BladeYawB)
      );
      w27CvAtlas.push(w27TipA, w27TipB);
      // Brushed champagne-gold mounting collar & finial spire
      w27CvGold.push(
        new THREE.BoxGeometry(0.18, 0.10, 0.18).translate(w27SignX, w27BaseY + 2.78, w27SignZ),
        new THREE.ConeGeometry(0.08, 0.22, 4).translate(w27SignX, w27BaseY + 2.94, w27SignZ)
      );
    }
  }

  // 27.2 Low-Profile Stone-and-Bronze Garden Lamp Bollards (8 on West/East abutment terraces + 4 along mosaic garden walkway)
  const w27AddLampBollard = (bx: number, byTop: number, bz: number) => {
    w27CvAtlas.push(
      makeReliefBox(0.28, 0.24, 0.28, 'chateauAshlarStone', bx, byTop + 0.08, bz),
      makeReliefCyl(0.08, 0.095, 0.58, 4, 'greenSteelPier', bx, byTop + 0.48, bz),
      makeReliefCyl(0.04, 0.16, 0.12, 4, 'slateMansardRoof', bx, byTop + 0.94, bz)
    );
    w27CvGold.push(
      new THREE.CylinderGeometry(0.075, 0.075, 0.14, 4).translate(bx, byTop + 0.82, bz)
    );
  };
  for (const [w27Bx, w27Bz, w27By] of [
    [-76.3, -139.0, wEndY + 0.175],
    [-78.6, -139.0, wEndY + 0.175],
    [-76.3, -151.9, wEndY + 0.175],
    [-77.8, -151.9, wEndY + 0.175],
    [76.3, -139.0, eEndY + 0.175],
    [78.6, -139.0, eEndY + 0.175],
    [76.3, -151.9, eEndY + 0.175],
    [77.8, -151.9, eEndY + 0.175]
  ] as const) {
    w27AddLampBollard(w27Bx, w27By, w27Bz);
  }
  for (const w27Ww of [-40, -24, 24, 40]) {
    const w27Wz = -135.5 + Math.sin(w27Ww * 0.06) * 2.2 - 1.25;
    const w27Wy = ctx.getHeight(w27Ww, w27Wz) + 0.35;
    w27AddLampBollard(w27Ww, w27Wy, w27Wz);
  }

  const w27CvAtlasMesh = createMergedMesh('GoldenBridgeWave27Atlas', w27CvAtlas, pack.cauVangHaLongMasterAtlasMat, false, true);
  if (w27CvAtlasMesh) group.add(w27CvAtlasMesh);
  const w27CvGoldMesh = createMergedMesh('GoldenBridgeWave27Gold', w27CvGold, brushedGoldMat, false, false);
  if (w27CvGoldMesh) group.add(w27CvGoldMesh);

  tagMotifIds(group, ['HV-C07', 'HV-H04', 'HV-NEW-MT-03', 'HV-NEW-MT-04']);
  ctx.scene.add(group);
  return group;
}

/**
 * ============================================================================
 * PART 2: VỊNH HẠ LONG (HÒN TRỐNG MÁI, HÒN ĐỈNH HƯƠNG, KARSTS, THUYỀN BUỒM CÁNH DƠI, CỬA VẠN & ĐẢO TI TỐP)
 * Implements HL-01..HL-32 & HJ-01..HJ-32
 * ============================================================================
 */