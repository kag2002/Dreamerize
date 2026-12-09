import * as THREE from 'three';
import {
  buildIndependencePalaceComplex,
  buildNotreDameSaigonComplex
} from '../saigonHeritageBuilder';
import {
  buildBenThanhMarketComplex,
  buildCaiRangFloatingMarketComplex
} from '../benThanhCaiRangBuilder';
import {
  VietnamBuilderContext,
  JunkBoatMotion,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBoatSaddleRoofGeometry,
  createChamTowerGeometry,
  createGothicSpireGeometry,
  createHueImperialHipRoofGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  mergeNormalized,
  mulberry32,
  noise2D
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createChamReliefTympanumParts,
  createHistoricalTankParts,
  createAngularTankParts,
  createUH1HelicopterParts,
  createMangroveTreeParts,
  createGuardianBeastParts,
  createSmoothTaperedTubeGeometry,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createBasReliefPanelParts,
  createBambooBriseSoleilParts,
  createLouverShutterParts,
  createCuaVongParts,
  createAncientStoneLanternParts,
  createLotusPetalRingParts,
  createBoatEyeParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  colorizeGeometry,
  createMergedMesh,
  transformGeometryXYZ
} from '../../../vietnam/geometry/PartsBuilder';
import {
  transformGeo,
  makeMergedMesh,
  addBox,
  addCyl,
  addColoredBox,
  addColoredCylinder,
  createHippedRoofGeometry,
  topWidthSafe,
  addClockDial,
  clampVal,
  addColoredSphere,
  addColoredCone,
  addHeritageStreetlampParts,
  createAnimatedFountainJetMaterial
} from './helpers';



export // ============================================================================
// 10. Côn Đảo (335, 510)
//     20m-tall coastal granite boulder arches, Cầu Tàu 914 colonial pier portico, 18m Hàng Dương Obelisk
// ============================================================================
function buildConDaoIsland(ctx: VietnamBuilderContext): void {
  const cx = 335;
  const cz = 510;

  const group = new THREE.Group();
  group.name = 'ConDaoIslandComplex';

  const graniteParts: THREE.BufferGeometry[] = [];
  const ochreParts: THREE.BufferGeometry[] = [];
  const whiteParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];

  const colonialStoneMat = ctx.materials.ochreSand ?? ctx.materials.yellowOchrePlaster;

  // 1. Coastal granite boulders sunken firmly into shore slopes (fictional 20m boulder arch removed — ref 37, 104, 105!)
  const rockCluster: Array<[number, number, number, number, number]> = [
    [292, 476, 5.4, 4.0, 4.8],
    [297, 488, 6.0, 4.5, 5.2],
    [364, 470, 5.8, 4.2, 5.0],
    [374, 484, 6.4, 4.8, 5.5],
    [378, 502, 5.6, 4.0, 4.8],
    [289, 465, 3.8, 2.6, 3.4],
    [354, 462, 4.0, 2.8, 3.6]
  ];
  for (let i = 0; i < rockCluster.length; i++) {
    const [rxp, rzp, rx, ry, rz] = rockCluster[i];
    const ryp = ctx.getHeight(rxp, rzp);
    const boulder = createSculptedRockGeometry(410 + i * 29, rx, ry, rz, 2);
    boulder.translate(rxp, ryp - ry * 0.25, rzp);
    graniteParts.push(boulder);
  }

  // 2. Historic Weathered Cream-Stone Cầu Tàu 914 & Arched Colonial Pier Portico over turquoise Vịnh Côn Sơn bay cove
  const bayWaterY = 2.08;
  const pierX = 335.0;
  const pierDeckY = 2.85;
  // Sparkling shallow turquoise Vịnh Côn Sơn cove framing Cầu Tàu 914 (shares pooled lagoon water material with Phú Quốc!)
  const cdBayShape = new THREE.Shape();
  cdBayShape.absellipse(0, 0, 44.0, 24.0, 0, Math.PI * 2, false, 0);
  const cdBayGeo = new THREE.ShapeGeometry(cdBayShape, 24);
  cdBayGeo.rotateX(-Math.PI * 0.5);
  const cdBayMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#20a8b8',
        emissive: new THREE.Color('#0c4856'),
        emissiveIntensity: 0.14,
        roughness: 0.15,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88
      })
    : new THREE.MeshStandardMaterial({
        color: '#20a8b8',
        roughness: 0.15,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88
      });
  if (!ctx.materialLib) ctx.extraMaterials.push(cdBayMat);
  const cdBayMesh = new THREE.Mesh(cdBayGeo, cdBayMat);
  cdBayMesh.name = 'ConDaoVinhConSonCoveWater';
  cdBayMesh.position.set(335.0, bayWaterY, 439.0);
  cdBayMesh.receiveShadow = true;
  group.add(cdBayMesh);
  // Stone pier extending from landward gatehouse (z = 466) out over turquoise cove (z = 426)
  addBox(stoneParts, 6.4, 0.7, 40.0, pierX, pierDeckY - 0.25, 446.0);
  addBox(stoneParts, 10.5, 0.8, 7.6, pierX, pierDeckY - 0.25, 427.5);

  // Arched masonry stone piers grounded down into seabed (y = -3.0m) + embossed granite coping blocks & iron mooring rings
  for (let pz = 428.0; pz <= 464.0; pz += 6.0) {
    addBox(stoneParts, 6.0, 5.0, 2.0, pierX, pierDeckY - 2.6, pz);
    for (const sx of [-3.15, 3.15]) {
      addBox(graniteParts, 0.42, 0.55, 1.8, pierX + sx, pierDeckY - 0.15, pz);
    }
  }
  // Low stone parapet curbs along Cầu Tàu 914
  addBox(stoneParts, 0.45, 0.85, 36.0, pierX - 2.95, pierDeckY + 0.42, 446.0);
  addBox(stoneParts, 0.45, 0.85, 36.0, pierX + 2.95, pierDeckY + 0.42, 446.0);

  // Arched Colonial Pier Portico + Expanded 36m French-Colonial Arcade Quarter + Cầu Tàu 914 Plaques, Bollards & Boats
  const portZ = 466.0;
  const portBaseY = ctx.getHeight(pierX, portZ);
  const porticoDeckY = Math.max(portBaseY, pierDeckY);
  const porticoBaseH = Math.max(2.0, porticoDeckY - pierDeckY + 2.2);
  addBox(stoneParts, 36.0, porticoBaseH, 9.2, pierX, porticoDeckY - porticoBaseH * 0.5 + 0.1, portZ);

  for (let s = 0; s < 5; s++) {
    const t = s / 4;
    const sy = THREE.MathUtils.lerp(pierDeckY, porticoDeckY, t);
    const sz = THREE.MathUtils.lerp(459.0, 462.4, t);
    addBox(stoneParts, 6.0, Math.max(0.6, sy - pierDeckY + 0.5), 0.9, pierX, (sy + pierDeckY) * 0.5, sz);
  }

  const ironLampParts: THREE.BufferGeometry[] = [];
  const candleGlowParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];

  // Arched Colonial Pier Portico + Closed French-Colonial Arcade Wings with Recessed Rear Walls,
  // French Green Louvered Shutters, Barred Prison Windows, White Cornices & Sloped Red-Tile Veranda Roofs (ref 105)!
  const porticoWall = createArchedWallGeometry(16.0, 7.6, 3.2, 5.4, 6.0);
  porticoWall.translate(pierX, porticoDeckY, portZ);
  ochreParts.push(porticoWall);
  addBox(whiteParts, 16.6, 0.36, 3.6, pierX, porticoDeckY + 7.65, portZ);
  for (const sx of [-1, 1]) {
    addBox(ochreParts, 3.0, 7.6, 3.8, pierX + sx * 6.4, porticoDeckY + 3.8, portZ);
    addBox(whiteParts, 3.5, 0.45, 4.3, pierX + sx * 6.4, porticoDeckY + 7.72, portZ);
    // Recessed solid rear & side closure walls for each colonial arcade wing (NO hollow see-through boxes!)
    addBox(ochreParts, 9.2, 6.4, 0.75, pierX + sx * 12.7, porticoDeckY + 3.2, portZ + 2.35);
    addBox(ochreParts, 0.65, 6.4, 4.4, pierX + sx * 17.2, porticoDeckY + 3.2, portZ + 0.4);
    // Flanking French-colonial arched arcade bays with green louvered shutters & iron barred windows
    for (let b = 0; b < 2; b++) {
      const wx = pierX + sx * (10.5 + b * 4.4);
      const archBay = createArchedWallGeometry(4.4, 6.4, 0.95, 2.4, 4.6);
      archBay.translate(wx, porticoDeckY, portZ - 1.35);
      ochreParts.push(archBay);
      // Crisp white molded cornice above each bay
      addBox(whiteParts, 4.65, 0.38, 4.85, wx, porticoDeckY + 6.52, portZ + 0.4);
      // Recessed dark window/doorway opening + French green louvered timber shutters on rear wall!
      addBox(voidParts, 1.55, 2.85, 0.32, wx, porticoDeckY + 2.55, portZ + 1.92);
      for (const shSide of [-0.95, 0.95]) {
        addColoredBox(leafParts, '#2b6646', 0.68, 2.75, 0.12, wx + shSide, porticoDeckY + 2.55, portZ + 1.88);
      }
      // Dark iron colonial prison window bars inside each recessed opening
      for (let bar = -2; bar <= 2; bar++) {
        addCyl(ironLampParts, 0.025, 0.025, 2.75, 5, wx + bar * 0.28, porticoDeckY + 2.55, portZ + 1.82);
      }
      // Square white colonial veranda column standing along front edge
      addBox(whiteParts, 0.48, 4.4, 0.48, wx + sx * 2.1, porticoDeckY + 2.2, portZ - 3.15);
    }
    addBox(whiteParts, 0.48, 4.4, 0.48, pierX + sx * 8.4, porticoDeckY + 2.2, portZ - 3.15);
    addBox(whiteParts, 9.4, 0.34, 0.46, pierX + sx * 12.7, porticoDeckY + 4.45, portZ - 3.15);
    // Sloped Red-Tile Veranda Lean-To Roof projecting over the colonial front veranda!
    const verRoof = new THREE.BoxGeometry(9.6, 0.16, 2.55);
    verRoof.rotateX(0.32);
    verRoof.translate(pierX + sx * 12.7, porticoDeckY + 4.88, portZ - 2.35);
    roofParts.push(verRoof);

    const wingRoof = createHippedRoofGeometry(9.8, 5.4, 6.4, 0.4, 2.2);
    wingRoof.translate(pierX + sx * 12.7, porticoDeckY + 6.72, portZ + 0.4);
    roofParts.push(wingRoof);
  }
  const porticoRoof = createHippedRoofGeometry(17.8, 6.4, 10.2, 0.6, 3.1);
  porticoRoof.translate(pierX, porticoDeckY + 7.75, portZ);
  roofParts.push(porticoRoof);

  // Readable "DI TÍCH LỊCH SỬ CẦU TÀU 914" Stele Plaque + Twin Historic Stone Gate Obelisks + Cast-Iron Mooring Bollards + Pedestal-Anchored Lamps
  for (const sx of [-3.35, 3.35]) {
    addBox(graniteParts, 1.15, 2.65, 1.15, pierX + sx, porticoDeckY + 1.32, 461.2);
    addBox(whiteParts, 1.32, 0.24, 1.32, pierX + sx, porticoDeckY + 2.75, 461.2);
    addCyl(goldParts, 0.18, 0.28, 0.45, 6, pierX + sx, porticoDeckY + 3.08, 461.2);
  }
  const cdPierSign = createSignagePlaqueMesh(
    { text: 'CẦU TÀU 914', subText: 'DI TÍCH LỊCH SỬ CÔN ĐẢO', width: 3.8, height: 0.95, style: 'stone' },
    ctx
  );
  cdPierSign.rotation.y = Math.PI;
  cdPierSign.position.set(pierX + 4.4, porticoDeckY + 1.65, 461.5);
  group.add(cdPierSign);
  // [183][184] Carved Stone Memorial Monument of 914 Prisoners (*Bia Tưởng Niệm 914 Chiến Sĩ*) + Stacked Historic Stone Blocks + Portico Clock
  addBox(graniteParts, 1.85, 0.42, 1.45, pierX - 4.4, porticoDeckY + 0.21, 461.5);
  addBox(graniteParts, 1.35, 2.15, 0.48, pierX - 4.4, porticoDeckY + 1.48, 461.5);
  const wreathRing = new THREE.TorusGeometry(0.42, 0.09, 5, 8);
  wreathRing.translate(pierX - 4.4, porticoDeckY + 1.55, 461.22);
  goldParts.push(wreathRing);
  addCyl(bronzeParts, 0.22, 0.18, 0.34, 8, pierX - 4.4, porticoDeckY + 0.58, 460.6);
  addBox(graniteParts, 0.85, 0.55, 0.75, pierX - 6.0, porticoDeckY + 0.28, 461.5);
  addBox(graniteParts, 0.75, 0.45, 0.65, pierX - 5.9, porticoDeckY + 0.78, 461.5);
  addCyl(whiteParts, 0.65, 0.65, 0.18, 8, pierX, porticoDeckY + 6.75, portZ - 1.65, 0, Math.PI * 0.5, 0);

  // 2b. FIX CD-02: Historic Côn Đảo Prison Complex (*Trại Giam Côn Đảo*, 32m × 20m at (306, 488) — ref 105_cau_tau_914_con_dao.jpg!)
  // Central gravel yard flanked by low mossy solitary cellblock (left) & 2-story white-columned prison wing with red-tile veranda roof (right)
  const prisX = 306.0;
  const prisZ = 488.0;
  const prisY = Math.max(ctx.getHeight(prisX, prisZ), 1.4);
  addBox(stoneParts, 19.5, 2.2, 33.0, prisX, prisY - 1.0, prisZ); // gravel yard foundation
  // Left wing: low mossy ochre solitary cellblock (32m long × 3.4m tall) with 8 iron-barred cell doors
  addBox(ochreParts, 4.6, 3.4, 31.5, prisX - 7.4, prisY + 1.7, prisZ);
  addBox(roofParts, 5.2, 0.32, 32.0, prisX - 7.4, prisY + 3.55, prisZ);
  for (let c = 0; c < 8; c++) {
    const czCell = prisZ - 13.0 + c * 3.7;
    addBox(voidParts, 0.24, 2.2, 1.25, prisX - 5.08, prisY + 1.18, czCell);
    addBox(stoneParts, 0.55, 0.22, 1.45, prisX - 4.85, prisY + 0.12, czCell);
    for (let br = -2; br <= 2; br++) {
      addCyl(ironLampParts, 0.02, 0.02, 2.15, 4, prisX - 5.02, prisY + 1.18, czCell + br * 0.22);
    }
  }
  // Right wing: 2-story white colonial prison block (32m long × 7.0m tall) with 10 square veranda columns + sloped terracotta tile veranda roof
  addBox(whiteParts, 5.2, 7.0, 31.5, prisX + 7.8, prisY + 3.5, prisZ);
  const prisMainRoof = createHippedRoofGeometry(6.4, 32.6, 1.6, 26.5, 2.2);
  prisMainRoof.translate(prisX + 7.8, prisY + 7.05, prisZ);
  roofParts.push(prisMainRoof);
  // Veranda colonnade (10 square white columns) + sloped red-tile veranda canopy along yard edge
  for (let col = 0; col < 10; col++) {
    const czCol = prisZ - 14.4 + col * 3.2;
    addBox(whiteParts, 0.44, 3.3, 0.44, prisX + 3.6, prisY + 1.65, czCol);
    if (col < 8) {
      // Upper floor barred square prison windows
      addBox(voidParts, 0.24, 1.25, 1.25, prisX + 5.18, prisY + 5.25, czCol + 1.6);
    }
  }
  const prisVerRoof = new THREE.BoxGeometry(2.35, 0.16, 31.8);
  prisVerRoof.rotateZ(0.28);
  prisVerRoof.translate(prisX + 4.35, prisY + 3.65, prisZ);
  roofParts.push(prisVerRoof);
  // [181][182][188] Rear stone perimeter enclosure wall + Prison Yard Water Well, Watchtower (*Tháp Canh*) & "Chuồng Cọp" Tiger Cages Catwalk
  addBox(stoneParts, 19.6, 3.2, 0.65, prisX, prisY + 1.6, prisZ + 16.0);
  // Central stone water well in prison yard
  addCyl(stoneParts, 0.85, 0.95, 0.82, 10, prisX, prisY + 0.41, prisZ - 2.0);
  // Corner prison watchtower (*Tháp Canh*) at NW corner
  addBox(ochreParts, 2.4, 7.8, 2.4, prisX - 8.6, prisY + 3.9, prisZ - 14.8);
  const wtRoof = createHippedRoofGeometry(3.2, 3.2, 0.4, 0.4, 1.15);
  wtRoof.translate(prisX - 8.6, prisY + 7.8, prisZ - 14.8);
  roofParts.push(wtRoof);
  // "Chuồng Cọp" (Tiger Cages) open-air iron-grate overhead catwalk & cell partitions
  for (let tc = 0; tc < 4; tc++) {
    const tcZ = prisZ + 4.5 + tc * 2.2;
    addBox(stoneParts, 3.8, 2.4, 0.22, prisX - 1.5, prisY + 1.2, tcZ);
    for (let bar = -3; bar <= 3; bar++) {
      addCyl(ironLampParts, 0.02, 0.02, 2.1, 4, prisX - 1.5 + bar * 0.45, prisY + 2.45, tcZ - 1.1, 0, Math.PI * 0.5, 0);
    }
  }

  for (let pz = 428; pz <= 456; pz += 7.0) {
    for (const sx of [-2.85, 2.85]) {
      addCyl(ironLampParts, 0.14, 0.19, 0.72, 8, pierX + sx, pierDeckY + 0.42, pz);
      // Wrought-iron mooring ring bolted into outer stone pier face
      const mRing = new THREE.TorusGeometry(0.18, 0.035, 5, 8);
      mRing.rotateY(Math.PI * 0.5);
      mRing.translate(pierX + (sx > 0 ? 3.25 : -3.25), pierDeckY - 0.35, pz);
      ironLampParts.push(mRing);
    }
    if (pz === 435 || pz === 449) {
      // Anchor all 4 pier streetlamps solidly on corner stone pedestals integrated with pier parapet!
      for (const lxOff of [-2.95, 2.95]) {
        addBox(stoneParts, 0.78, 0.98, 0.78, pierX + lxOff, pierDeckY + 0.49, pz);
        addBox(stoneParts, 0.88, 0.14, 0.88, pierX + lxOff, pierDeckY + 1.02, pz);
        addHeritageStreetlampParts(ironLampParts, candleGlowParts, pierX + lxOff, pierDeckY + 1.08, pz, 3.55, false);
      }
    }
  }
  // 2 Sculpted Tapered Curved Wooden Boats floating cleanly on Vịnh Côn Sơn turquoise cove beside Cầu Tàu 914!
  for (const [bx, bz, byaw] of [
    [pierX - 7.8, 438.0, 0.15],
    [pierX + 8.4, 444.0, -0.22]
  ]) {
    const boatY = bayWaterY - 0.14;
    const bLen = 8.6;
    const bBeam = 2.55;
    const bHull = new THREE.BoxGeometry(bBeam, 1.05, bLen, 5, 2, 8);
    const bp = bHull.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let x = bp.getX(i);
      let y = bp.getY(i);
      const z = bp.getZ(i);
      const tz = z / (bLen * 0.5);
      const ty = (y + 0.525) / 1.05;
      const planW = tz > 0 ? Math.pow(Math.max(0.06, 1.0 - Math.pow(tz, 1.65)), 0.55) : 0.78 + 0.22 * (1.0 + tz);
      const sheer = 0.44 * Math.pow(Math.abs(tz), 2.1) + (tz > 0 ? 0.30 * tz * tz : 0);
      x *= planW * (0.50 + 0.50 * ty);
      y += sheer + 0.16;
      bp.setXYZ(i, x, y, z);
    }
    bHull.computeVertexNormals();
    bHull.rotateY(byaw);
    bHull.translate(bx, boatY, bz);
    woodParts.push(bHull);
    // Wooden pilot cabin & white cabin roof cap
    addBox(woodParts, 1.75, 1.12, 2.85, bx, boatY + 1.11, bz - 0.35, byaw);
    addBox(whiteParts, 1.92, 0.14, 3.15, bx, boatY + 1.74, bz - 0.35, byaw);
  }

  // 3. Hàng Dương 21.6m Memorial Obelisk, Bronze Reliefs, Authentic 4-Pillar Tứ Trụ + Pure-White 3-Arch Tam Quan Gate at (335, 510)
  const memY = ctx.getHeight(cx, cz);
  addCyl(stoneParts, 11.2, 12.6, 4.2, 8, cx, memY - 1.5, cz);
  addCyl(stoneParts, 7.6, 8.4, 1.1, 8, cx, memY + 0.95, cz);

  for (let s = 0; s < 6; s++) {
    addBox(stoneParts, 6.4, 0.75, 1.1, cx, memY - 0.2 + s * 0.3, cz - 12.2 + s * 1.0);
  }

  // [185][191][192][200] Bronze relief panels on Obelisk base, Đền Thờ Côn Đảo Pavilion, Stone Lantern Avenue & Flower Urns
  addBox(graniteParts, 4.6, 2.8, 4.6, cx, memY + 2.8, cz);
  addBox(bronzeParts, 4.78, 1.35, 4.78, cx, memY + 3.1, cz);
  // Đền Thờ Côn Đảo curved-roof memorial temple flanking Hàng Dương (+X east side)
  const dtX = cx + 22.0;
  const dtZ = cz + 6.0;
  const dtY = ctx.getHeight(dtX, dtZ);
  addBox(graniteParts, 7.6, 0.75, 6.4, dtX, dtY + 0.38, dtZ);
  for (const px of [-2.8, 2.8]) {
    for (const pz of [-2.2, 2.2]) {
      addBox(whiteParts, 0.38, 3.4, 0.38, dtX + px, dtY + 2.45, dtZ + pz);
    }
  }
  const dtRoof = createVietnameseCurvedRoofGeometry(8.8, 7.4, 2.8, 0.6, 2.1, 0.38);
  dtRoof.translate(dtX, dtY + 4.15, dtZ);
  roofParts.push(dtRoof);
  // Carved stone lantern avenue & terracotta flower urns along Hàng Dương central approach
  for (const lz of [cz - 18.0, cz - 12.0, cz - 6.0]) {
    for (const lxS of [-3.4, 3.4]) {
      graniteParts.push(...createAncientStoneLanternParts(cx + lxS, memY + 0.1, lz, 0.72));
    }
  }
  const obShaft = new THREE.CylinderGeometry(0.88, 1.75, 14.8, 4);
  obShaft.rotateY(Math.PI * 0.25);
  obShaft.translate(cx, memY + 11.4, cz);
  graniteParts.push(obShaft);

  const obPyramid = new THREE.ConeGeometry(1.22, 2.8, 4);
  obPyramid.rotateY(Math.PI * 0.25);
  obPyramid.translate(cx, memY + 20.1, cz);
  graniteParts.push(obPyramid);
  addCyl(goldParts, 0.14, 0.24, 1.4, 8, cx, memY + 21.8, cz);
  goldParts.push(new THREE.SphereGeometry(0.38, 10, 8).translate(cx, memY + 22.65, cz));

  const memPlaque = createSignagePlaqueMesh(
    { text: 'ĐÀI TƯỞNG NIỆM', subText: 'NGHĨA TRANG HÀNG DƯƠNG', width: 3.4, height: 1.05, style: 'bronze', motifSeed: 1042 },
    ctx
  );
  memPlaque.rotation.y = Math.PI;
  memPlaque.position.set(cx, memY + 3.1, cz - 2.46);
  group.add(memPlaque);

  // Authentic Hàng Dương Cemetery Gate (ref 104_nghia_trang_hang_duong.jpg):
  // (a) 4 Freestanding Grey Granite *Tứ Trụ* Obelisk Pillars standing in front of the Tam Quan Gate (z = tqZ - 3.8):
  //     2 taller inner pillars (x = ±2.8, H=6.8m) crowned with sculpted lotus buds,
  //     2 shorter outer pillars (x = ±6.4, H=4.9m) crowned with sculpted guardian *Nghê*!
  const tqZ = cz - 16.5;
  const tqY = ctx.getHeight(cx, tqZ);
  const tuTruZ = tqZ - 3.8;
  const tuTruY = ctx.getHeight(cx, tuTruZ);
  const tuTruSpecs: Array<{ ox: number; h: number; isInner: boolean }> = [
    { ox: -6.4, h: 4.9, isInner: false },
    { ox: -2.8, h: 6.8, isInner: true },
    { ox: 2.8, h: 6.8, isInner: true },
    { ox: 6.4, h: 4.9, isInner: false }
  ];
  for (const tp of tuTruSpecs) {
    const px = cx + tp.ox;
    addBox(graniteParts, 1.38, 0.72, 1.38, px, tuTruY + 0.36, tuTruZ);
    addBox(graniteParts, 0.92, tp.h, 0.92, px, tuTruY + 0.72 + tp.h * 0.5, tuTruZ);
    addBox(graniteParts, 1.24, 0.32, 1.24, px, tuTruY + 0.72 + tp.h + 0.16, tuTruZ);
    if (tp.isInner) {
      // Sculpted granite lotus-bud finial crowning the 2 tall inner pillars
      addCyl(graniteParts, 0.44, 0.32, 0.36, 8, px, tuTruY + 0.72 + tp.h + 0.50, tuTruZ);
      addCyl(graniteParts, 0.04, 0.34, 0.95, 8, px, tuTruY + 0.72 + tp.h + 1.15, tuTruZ);
    } else {
      // Sculpted granite guardian *Nghê* crowning the 2 outer pillars
      graniteParts.push(...createGuardianBeastParts(px, tuTruY + 0.72 + tp.h + 0.32, tuTruZ, Math.PI, 0.68, 'nghe'));
    }
  }

  // (b) Pure-White 3-Arch Tam Quan Gate with Molded Cornices, Dark Wooden Arch Doors,
  //     2-Tier Red Terracotta Roofs & White *Lưỡng Long Chầu Nguyệt*!
  const centerBay = createArchedWallGeometry(6.6, 6.4, 1.8, 3.8, 5.0);
  centerBay.translate(cx, tqY, tqZ);
  whiteParts.push(centerBay);
  addBox(whiteParts, 7.2, 0.42, 2.25, cx, tqY + 6.45, tqZ);
  // Dark wooden arched double gate doors partially opened inside center arch
  for (const ds of [-1, 1]) {
    addBox(woodParts, 1.55, 4.1, 0.18, cx + ds * 1.65, tqY + 2.05, tqZ + 0.65, ds * 0.55);
  }
  // 2-Tier Red Terracotta Curved Roofs over Central Tam Quan Bay (true wide-ridge hip roof so tqFinial seats with 0.0m air gap!)
  const tqRoofLo = createVietnameseCurvedRoofGeometry(8.6, 3.8, 5.2, 1.8, 1.75, 0.34);
  tqRoofLo.translate(cx, tqY + 6.62, tqZ);
  addBox(whiteParts, 4.8, 1.15, 1.55, cx, tqY + 8.65, tqZ);
  const tqRoofHi = createHueImperialHipRoofGeometry(6.4, 3.0, 3.6, 0.45, 1.55, 0.32);
  tqRoofHi.translate(cx, tqY + 9.18, tqZ);
  roofParts.push(tqRoofLo, tqRoofHi);
  // White *Lưỡng Long Chầu Nguyệt* rooftop ridge ornament crowning Tam Quan!
  const tqFinial = createRoofFinialSetParts(cx, tqY + 10.70, tqZ, 3.6, 0, 0.62, true);
  whiteParts.push(...tqFinial.mainParts, ...tqFinial.goldParts);

  // Flanking Pure-White Arched Side Bays upgraded to 2-Tier Red Terracotta Curved Roofs + White Ridge Ornaments (NO red wooden plaque — ref 104!)
  for (const sx of [-1, 1]) {
    const sbx = cx + sx * 5.3;
    const sideBay = createArchedWallGeometry(4.0, 4.7, 1.5, 2.2, 3.6);
    sideBay.translate(sbx, tqY, tqZ);
    whiteParts.push(sideBay);
    addBox(whiteParts, 4.45, 0.34, 1.85, sbx, tqY + 4.75, tqZ);
    addBox(woodParts, 1.95, 3.15, 0.16, sbx, tqY + 1.58, tqZ + 0.12);
    // Lower tier red terracotta roof
    const sideRoofLo = createVietnameseCurvedRoofGeometry(5.2, 2.8, 3.2, 1.3, 1.25, 0.28);
    sideRoofLo.translate(sbx, tqY + 4.92, tqZ);
    // White clerestory drum between lower and upper side roofs
    addBox(whiteParts, 3.0, 0.86, 1.25, sbx, tqY + 6.45, tqZ);
    // Upper tier red terracotta roof (wide-ridge hip roof so sideFinial seats with 0.0m air gap!)
    const sideRoofHi = createHueImperialHipRoofGeometry(4.2, 2.3, 2.4, 0.36, 1.15, 0.26);
    sideRoofHi.translate(sbx, tqY + 6.84, tqZ);
    roofParts.push(sideRoofLo, sideRoofHi);
    const sideFinial = createRoofFinialSetParts(sbx, tqY + 7.97, tqZ, 2.4, 0, 0.44, true);
    whiteParts.push(...sideFinial.mainParts, ...sideFinial.goldParts);
  }

  // Botanical leafAtlas foliage arrays for Vườn Quốc Gia Côn Đảo Rainforest, Coastal Casuarina (*Phi Lao*) & Ancient Sea-Almond (*Cây Bàng*) — replaces all stacked-sphere, cone & pancake primitives!
  const cdBotanicalLeaves: THREE.BufferGeometry[] = [];
  const cdForestPalette = ['#235a2a', '#2e6e32', '#3a7f3a', '#1f5027', '#4b863e'];
  const addConDaoBotanicalTree = (
    tx: number,
    tz: number,
    h: number,
    spread: number,
    seed: number,
    palette: string[] = cdForestPalette,
    slenderCasuarina = false
  ) => {
    const ty = ctx.getHeight(tx, tz);
    if (ty < 0.25) return;
    addCyl(woodParts, slenderCasuarina ? 0.10 : 0.18, slenderCasuarina ? 0.22 : 0.36, h + 1.2, 5, tx, ty + (h - 1.0) * 0.5, tz);
    const tiers = slenderCasuarina ? 3 : h >= 10.5 ? 3 : 2;
    for (let ti = 0; ti < tiers; ti++) {
      const frac = ti / Math.max(1, tiers - 1);
      const tierY = ty + h * (slenderCasuarina ? 0.42 + frac * 0.48 : 0.50 + frac * 0.42);
      const tierW = spread * (slenderCasuarina ? 1.05 - frac * 0.38 : 1.24 - frac * 0.26);
      const tierH = tierW * (slenderCasuarina ? 1.18 : 0.74);
      const colHex = palette[(Math.abs(Math.round(seed)) + ti) % palette.length];
      for (let a = 0; a < 3; a++) {
        const ang = (seed * 0.71 + ti * 0.55 + (a * Math.PI) / 3) % Math.PI;
        const card = new THREE.PlaneGeometry(tierW, tierH);
        card.rotateX(a === 0 ? 0.18 : a === 1 ? -0.15 : 0.06);
        card.rotateY(ang);
        card.translate(tx, tierY, tz);
        cdBotanicalLeaves.push(colorizeGeometry(card, colHex));
      }
    }
  };

  // Coastal Casuarina (*Phi Lao*) Grove lining Côn Đảo's bay shoreline (ref 37_con_dao_vinh_con_son.jpg)
  const randPhiLao = mulberry32(37104);
  const phiLaoPalette = ['#39633a', '#467443', '#2e5732', '#52804a'];
  for (let p = 0; p < 22; p++) {
    const tFrac = p / 21;
    const px = THREE.MathUtils.lerp(292.0, 378.0, tFrac) + (randPhiLao() - 0.5) * 4.5;
    const pz = 468.0 + Math.sin(tFrac * Math.PI) * 8.0 + (randPhiLao() - 0.5) * 5.0;
    if (Math.abs(px - pierX) < 19.0) continue; // clear of Cầu Tàu 914 Arcade
    if (Math.hypot(px - (pierX - 28.0), pz - (portZ - 2.0)) < 11.0) continue; // clear of Governor's Palace
    if (Math.hypot(px - (pierX + 24.5), pz - (portZ - 1.5)) < 8.5) continue; // clear of Customs House
    if (Math.hypot(px - 368.5, pz - 464.5) < 6.0) continue; // clear of Sea-Turtle Hatchery
    if (px > 292.0 && px < 320.0 && pz > 469.0 && pz < 508.0) continue; // clear of Phú Hải Prison
    const ph = 9.8 + randPhiLao() * 4.5;
    addConDaoBotanicalTree(px, pz, ph, 4.4 + randPhiLao() * 1.4, 3710 + p * 13, phiLaoPalette, true);
  }

  const cdUrn = createBronzeIncenseTripodParts(cx, memY + 1.5, cz - 7.5, 0.95);
  stoneParts.push(...cdUrn.limestoneParts);
  bronzeParts.push(...cdUrn.bronzeParts);
  goldParts.push(...cdUrn.goldParts);
  const cdSmoke = createIncenseSmokeSystem(
    [{ x: cx, y: cdUrn.smokeY, z: cz - 7.5, scale: 0.85 }],
    ctx.sharedShaders?.incenseSmoke
  );
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(cdSmoke.mesh.material as THREE.Material);
    ctx.animatedUniforms?.push(cdSmoke.uniforms);
  }
  group.add(cdSmoke.mesh);

  // FIX CD-04: Solemn Hàng Dương Martyrs' Cemetery — 96 orderly instanced granite tombs & headstones
  // arranged in 6 neat rows flanking the central paved avenue (ref 104_nghia_trang_hang_duong.jpg)!
  addBox(stoneParts, 5.6, 0.22, 22.0, cx, memY + 0.10, cz - 14.0);
  const tombBaseGeo = new THREE.BoxGeometry(1.18, 0.36, 1.92);
  tombBaseGeo.translate(0, 0.18, 0);
  const tombSteleGeo = new THREE.BoxGeometry(0.76, 0.68, 0.14);
  tombSteleGeo.translate(0, 0.62, -0.78);
  const tombUnitGeo = mergeNormalized([tombBaseGeo, tombSteleGeo]);
  const tombInst = new THREE.InstancedMesh(tombUnitGeo, ctx.materials.granite, 96);
  tombInst.name = 'ConDaoHangDuongTombs';
  tombInst.receiveShadow = true;
  const tombDummy = new THREE.Matrix4();
  let tIdx = 0;
  for (const side of [-1, 1]) {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 8; col++) {
        const gx = cx + side * (11.8 + col * 2.35);
        const gz = cz - 11.5 + row * 3.45;
        const gy = ctx.getHeight(gx, gz);
        tombDummy.makeTranslation(gx, gy, gz);
        tombInst.setMatrixAt(tIdx++, tombDummy);
        if (row < 3 && col < 3) {
          candleGlowParts.push(new THREE.SphereGeometry(0.10, 5, 4).translate(gx, gy + 0.48, gz));
        }
      }
    }
  }
  tombInst.count = tIdx;
  tombInst.instanceMatrix.needsUpdate = true;
  group.add(tombInst);

  // Sacred Heroine Võ Thị Sáu Memorial Shrine Table along Hàng Dương Central Avenue (white *hoa lê ki ma* blossom branch, conical nón lá, stone censer & vigil candles)
  const vtsX = cx - 4.8;
  const vtsZ = cz - 9.2;
  const vtsY = ctx.getHeight(vtsX, vtsZ);
  addBox(graniteParts, 1.85, 0.45, 2.65, vtsX, vtsY + 0.22, vtsZ);
  addBox(whiteParts, 1.15, 1.35, 0.24, vtsX, vtsY + 1.05, vtsZ - 1.05);
  addBox(stoneParts, 1.25, 0.65, 0.75, vtsX, vtsY + 0.32, vtsZ + 1.85);
  addCyl(bronzeParts, 0.18, 0.15, 0.24, 8, vtsX, vtsY + 0.76, vtsZ + 1.85);
  goldParts.push(new THREE.ConeGeometry(0.28, 0.18, 8).translate(vtsX - 0.38, vtsY + 0.74, vtsZ + 1.85));
  for (let lk = 0; lk < 4; lk++) {
    whiteParts.push(new THREE.CylinderGeometry(0.03, 0.09, 0.14, 6).translate(vtsX + 0.32 + lk * 0.08, vtsY + 0.72, vtsZ + 1.82));
  }
  // [187][193][194][195][197][198] White Hoa Lê Ki Ma Blossom Tree at Võ Thị Sáu Shrine, Waterfront Promenade, Secondary Fishing Pier & Benches
  candleGlowParts.push(
    new THREE.CylinderGeometry(0.02, 0.08, 0.18, 6).translate(vtsX - 0.45, vtsY + 0.75, vtsZ + 2.08),
    new THREE.CylinderGeometry(0.02, 0.08, 0.18, 6).translate(vtsX + 0.45, vtsY + 0.75, vtsZ + 2.08)
  );
  addCyl(woodParts, 0.12, 0.16, 2.8, 6, vtsX - 1.8, vtsY + 1.4, vtsZ);
  const lkCrown = createSculptedRockGeometry(91488, 1.45, 0.95, 1.45, 1);
  lkCrown.translate(vtsX - 1.8, vtsY + 3.1, vtsZ);
  leafParts.push(colorizeGeometry(lkCrown, '#e9ebe6'));
  // Secondary timber fishing pier & 2 blue-hulled Côn Đảo wooden boats in eastern cove (358, 444)
  addBox(woodParts, 3.6, 0.22, 16.0, 358.0, 1.45, 448.0);
  for (let pz = 442; pz <= 454; pz += 4) {
    for (const sx of [-1.5, 1.5]) {
      addCyl(woodParts, 0.12, 0.15, 4.2, 6, 358.0 + sx, -0.4, pz);
    }
  }
  // Coastal stone promenade balustrade & benches under Cây Bàng Cổ Thụ
  addBox(stoneParts, 34.0, 0.65, 0.35, 354.0, 1.65, 468.0);
  for (const bxS of [321.0, 352.0]) {
    const byS = ctx.getHeight(bxS, 474.0);
    addBox(woodParts, 1.85, 0.44, 0.55, bxS, byS + 0.22, 476.5);
  }
  // Wooden directional signpost at Cầu Tàu 914 landward plaza
  addCyl(woodParts, 0.06, 0.08, 2.1, 6, pierX + 7.5, porticoDeckY + 1.05, 462.5);
  addBox(woodParts, 1.15, 0.28, 0.08, pierX + 7.9, porticoDeckY + 1.85, 462.5, 0.2);

  const randCd = mulberry32(91418);
  // 4. Historic Ancient Côn Đảo *Cây Bàng Cổ Thụ* (Heritage Coastal Tropical Almond Trees) with gnarled spreading boughs
  //    & warm russet/emerald seasonal foliage shading Cầu Tàu 914 & Hàng Dương avenue + Côn Đảo Headland White Lighthouse!
  // Phase 1 Fix: Relocated Banyan #2 from [354, 516] -> [346, 524] (clear of Đền Thờ Côn Đảo!)
  const heritageBangCoords: Array<[number, number, number]> = [
    [321, 474, 0.85],
    [352, 476, 0.88],
    [346, 524, 0.86]
  ];
  for (let b = 0; b < heritageBangCoords.length; b++) {
    const [bx, bz, bs] = heritageBangCoords[b];
    const by = ctx.getHeight(bx, bz);
    const bang = createRealisticAncientBanyanParts(bx, by, bz, bs, 91450 + b * 73, {
      boughCount: 4,
      propRootCount: 2,
      danglingRootCount: 0,
      canopyDensity: 0.7,
      getHeight: ctx.getHeight
    });
    woodParts.push(...bang.barkParts);
    leafParts.push(...bang.canopyParts);
  }
  const bangSeasonalPalette = ['#2e6b2d', '#3a7d34', '#9e4c24', '#265c29', '#4c883c'];
  for (let t = 0; t < 12; t++) {
    const ta = (t / 12) * Math.PI * 2 + 0.35;
    const tr = 28.0 + randCd() * 14.0;
    const tx = cx + Math.cos(ta) * tr;
    const tz = cz + Math.sin(ta) * tr;
    if (Math.abs(tx - pierX) < 18.0 && tz < 478.0) continue;
    if (Math.hypot(tx - dtX, tz - dtZ) < 10.0) continue; // clear of Đền Thờ Côn Đảo
    if (Math.hypot(tx - 374.0, tz - 484.0) < 11.0) continue; // clear of Hòn Bảy Cạnh Lighthouse
    if (tx > 284.0 && tx < 322.0 && tz > 468.0 && tz < 508.0) continue; // clear of Prison & Museum
    addConDaoBotanicalTree(tx, tz, 8.8 + randCd() * 3.4, 6.8 + randCd() * 2.2, 9200 + t * 17, bangSeasonalPalette, false);
  }

  // Iconic Hòn Bảy Cạnh / Côn Đảo White Colonial Lighthouse perched on Eastern Granite Headland (374, 484)
  // Complete with black iron gallery railing, vertical arched tower windows, brass Fresnel lens ribs & weathered courtyard wall!
  const cdLhX = 374.0;
  const cdLhZ = 484.0;
  const cdLhY = ctx.getHeight(cdLhX, cdLhZ) + 2.8;
  addBox(stoneParts, 5.2, 2.2, 5.2, cdLhX, cdLhY + 0.9, cdLhZ);
  addBox(stoneParts, 8.8, 1.4, 0.55, cdLhX - 2.0, cdLhY + 0.7, cdLhZ - 2.4);
  // Retaining stone foundation under keeper's cottage extending down into coastal boulder slope
  addBox(stoneParts, 5.0, 3.6, 4.2, cdLhX - 3.6, cdLhY - 1.5, cdLhZ + 1.2);
  addBox(ochreParts, 4.6, 2.8, 3.8, cdLhX - 3.6, cdLhY + 1.6, cdLhZ + 1.2);
  const lhKeeperRoof = createHippedRoofGeometry(5.2, 4.4, 2.6, 0.4, 1.35);
  lhKeeperRoof.translate(cdLhX - 3.6, cdLhY + 3.0, cdLhZ + 1.2);
  roofParts.push(lhKeeperRoof);
  addCyl(whiteParts, 1.15, 1.55, 11.8, 10, cdLhX, cdLhY + 7.8, cdLhZ);
  addCyl(whiteParts, 1.65, 1.45, 0.42, 10, cdLhX, cdLhY + 13.8, cdLhZ);
  // 3 vertical arched window recesses along white lighthouse tower shaft
  for (let w = 0; w < 3; w++) {
    addBox(voidParts, 0.42, 0.95, 0.24, cdLhX, cdLhY + 4.2 + w * 3.2, cdLhZ - 1.32);
  }
  // Black iron gallery railing encircling the lighthouse watch deck
  const cdRailRing = new THREE.TorusGeometry(1.56, 0.045, 5, 10);
  cdRailRing.rotateX(Math.PI * 0.5);
  cdRailRing.translate(cdLhX, cdLhY + 14.85, cdLhZ);
  ironLampParts.push(cdRailRing);
  for (let p = 0; p < 8; p++) {
    const pa = (p / 8) * Math.PI * 2;
    addCyl(ironLampParts, 0.03, 0.035, 0.92, 5, cdLhX + Math.cos(pa) * 1.54, cdLhY + 14.42, cdLhZ + Math.sin(pa) * 1.54);
  }
  candleGlowParts.push(new THREE.CylinderGeometry(0.76, 0.76, 1.35, 10).translate(cdLhX, cdLhY + 14.7, cdLhZ));
  for (let fr = 0; fr < 4; fr++) {
    addCyl(goldParts, 0.025, 0.025, 1.38, 4, cdLhX + Math.cos((fr / 4) * Math.PI * 2) * 0.80, cdLhY + 14.7, cdLhZ + Math.sin((fr / 4) * Math.PI * 2) * 0.80);
  }
  const lhDome = new THREE.CylinderGeometry(0.08, 1.12, 1.25, 10);
  lhDome.translate(cdLhX, cdLhY + 16.0, cdLhZ);
  roofParts.push(lhDome);
  // Lush 38-tree Vườn Quốc Gia Côn Đảo Mountain Rainforest blanketing the 17.5m granite mountain ridge behind Hàng Dương & Vịnh Côn Sơn (ref 37!)
  const cdMtnRng = mulberry32(484801);
  for (let i = 0; i < 38; i++) {
    const arcT = (i / 37) * 2.0 - 1.0;
    const row = i % 3;
    const fx = 335.0 + arcT * 44.0 + (cdMtnRng() - 0.5) * 6.0;
    const fz = 516.0 + (1.0 - arcT * arcT) * 18.0 + row * 10.5 + (cdMtnRng() - 0.5) * 4.5;
    if (Math.hypot(fx - cx, fz - cz) < 15.0) continue; // keep Hàng Dương Obelisk clear
    const fh = 9.5 + row * 2.8 + cdMtnRng() * 5.0;
    const fSpread = 6.8 + row * 1.6 + cdMtnRng() * 2.8;
    addConDaoBotanicalTree(fx, fz, fh, fSpread, 9400 + i * 19, cdForestPalette, i % 5 === 0);
  }
  // Western bay curve botanical *Phi Lao* windbreak (replaces 3 giant green traffic cones at [289, 294, 300]!)
  for (const px of [289.0, 294.5, 300.0]) {
    addConDaoBotanicalTree(px, 471.0, 8.2, 4.4, 9550 + Math.round(px), phiLaoPalette, true);
  }

  const ironMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({ color: '#2b2f35', metalness: 0.72, roughness: 0.42 })
    : new THREE.MeshStandardMaterial({ color: '#2b2f35', metalness: 0.72, roughness: 0.42 });
  const bangLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        vertexColors: true,
        map: ctx.materials.whitePlaster.map ?? ctx.materials.stone.map ?? null,
        roughness: 0.80,
        metalness: 0.05
      })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: ctx.materials.stone.map ?? null,
        roughness: 0.88,
        metalness: 0.02
      });
  const cdJungleLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
      });
  if (!ctx.materialLib) ctx.extraMaterials.push(ironMat, bangLeafMat, cdJungleLeafMat);

  // P1 Côn Đảo Colonial Louver Shutters (`HV-H05`) mounted flush on Prison east wall & Hàng Dương Stone Lanterns (`HV-NEW-MB-12`)
  const cdBaseY = ctx.getHeight(cx, cz);
  woodParts.push(
    ...createLouverShutterParts(prisX + 10.42, prisY + 4.8, prisZ - 3.5, 0.72, 2.2, Math.PI * 0.5, 7),
    ...createLouverShutterParts(prisX + 10.42, prisY + 4.8, prisZ + 3.5, 0.72, 2.2, Math.PI * 0.5, 7)
  );
  graniteParts.push(
    ...createAncientStoneLanternParts(cx - 6.2, cdBaseY + 0.3, cz + 8.5, 0.95),
    ...createAncientStoneLanternParts(cx + 6.2, cdBaseY + 0.3, cz + 8.5, 0.95)
  );
  // ==========================================================================
  // WAVE 2 REAL-WORLD VISUAL QC UPGRADES (381–400) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW2Granite: THREE.BufferGeometry[] = [];
  const cdW2Ochre: THREE.BufferGeometry[] = [];
  const cdW2White: THREE.BufferGeometry[] = [];
  const cdW2Roof: THREE.BufferGeometry[] = [];
  const cdW2Stone: THREE.BufferGeometry[] = [];
  const cdW2Iron: THREE.BufferGeometry[] = [];
  const cdW2Glow: THREE.BufferGeometry[] = [];
  const cdW2Bronze: THREE.BufferGeometry[] = [];
  const cdW2Gold: THREE.BufferGeometry[] = [];
  const cdW2Wood: THREE.BufferGeometry[] = [];
  const cdW2Leaf: THREE.BufferGeometry[] = [];

  // [381] Cầu Tàu 914 Memorial Bronze Relief Wall & Granite Offering Altar
  addBox(cdW2Granite, 3.6, 1.85, 0.36, pierX - 4.4, porticoDeckY + 0.92, 463.2);
  addBox(cdW2Bronze, 2.8, 1.15, 0.10, pierX - 4.4, porticoDeckY + 1.05, 462.98);
  addBox(cdW2Granite, 1.6, 0.78, 0.72, pierX - 4.4, porticoDeckY + 0.39, 459.4);
  // [382] Bến Đầm / Côn Sơn Coastal Breakwater Red-and-White Beacon Lighthouse on western granite shoal (290, 458)
  const bdX = 290.0;
  const bdZ = 458.0;
  addCyl(cdW2Stone, 2.4, 3.0, 2.2, 6, bdX, 0.8, bdZ);
  addCyl(cdW2White, 0.68, 0.88, 3.2, 6, bdX, 3.5, bdZ);
  addCyl(cdW2Roof, 0.58, 0.68, 3.0, 6, bdX, 6.6, bdZ);
  addCyl(cdW2White, 0.52, 0.58, 2.4, 6, bdX, 9.3, bdZ);
  cdW2Glow.push(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 6).translate(bdX, 10.95, bdZ));
  // [383] Côn Đảo Prison (Trại Giam Phú Hải) Iconic Yellow-Ochre Arched Main Entrance Archway
  const paX = prisX;
  const paZ = prisZ - 16.5;
  const paWall = createArchedWallGeometry(9.6, 5.8, 1.4, 3.8, 4.4);
  paWall.translate(paX, prisY, paZ);
  cdW2Ochre.push(paWall);
  addBox(cdW2White, 10.2, 0.38, 1.75, paX, prisY + 5.9, paZ);
  addBox(cdW2Roof, 10.6, 0.32, 2.0, paX, prisY + 6.22, paZ);
  for (let b = -3; b <= 3; b++) {
    addCyl(cdW2Iron, 0.025, 0.025, 3.8, 4, paX + b * 0.52, prisY + 1.9, paZ);
  }
  // [384][385] Côn Đảo Prison Chuồng Cọp overhead guard catwalk & yard sentry box + iron bell post
  addBox(cdW2Stone, 1.35, 0.14, 9.2, prisX - 1.5, prisY + 2.62, prisZ + 7.8);
  addBox(cdW2Iron, 0.06, 0.85, 9.2, prisX - 2.15, prisY + 3.05, prisZ + 7.8);
  addBox(cdW2Iron, 0.06, 0.85, 9.2, prisX - 0.85, prisY + 3.05, prisZ + 7.8);
  addBox(cdW2Wood, 1.4, 2.4, 1.4, prisX + 3.8, prisY + 1.2, paZ + 2.2);
  addCyl(cdW2Iron, 0.05, 0.06, 2.4, 5, prisX - 3.8, prisY + 1.2, paZ + 2.2);
  addCyl(cdW2Bronze, 0.16, 0.24, 0.36, 6, prisX - 3.8, prisY + 2.1, paZ + 2.2);
  // [386][387] Hòn Bảy Cạnh Lighthouse cliffside carved granite steps, solar-panel array & rainwater cistern
  for (let st = 0; st < 6; st++) {
    addBox(cdW2Granite, 2.2, 0.35, 0.72, cdLhX - 6.8 + st * 0.72, cdLhY - 2.2 + st * 0.42, cdLhZ - 4.2 + st * 0.35);
  }
  addBox(cdW2Iron, 2.2, 0.08, 1.4, cdLhX + 3.4, cdLhY + 1.15, cdLhZ + 2.2, 0, 0.35, 0);
  addCyl(cdW2Stone, 0.95, 0.95, 1.35, 6, cdLhX - 6.4, cdLhY + 0.68, cdLhZ + 1.2);
  // [388][389] Cầu Tàu 914 portico museum display boards/benches & boat timber gangways + net racks
  for (const sx of [-2.4, 2.4]) {
    addBox(cdW2Wood, 0.14, 1.45, 1.8, pierX + sx, porticoDeckY + 1.6, portZ);
    addBox(cdW2Wood, 1.6, 0.46, 0.52, pierX + sx * 1.4, porticoDeckY + 0.24, portZ - 1.2);
  }
  addBox(cdW2Wood, 4.4, 0.12, 0.65, pierX - 5.2, pierDeckY - 0.15, 438.0, 0, 0, -0.22);
  addBox(cdW2Wood, 4.4, 0.12, 0.65, pierX + 5.6, pierDeckY - 0.15, 444.0, 0, 0, 0.22);
  // [390] Secondary Eastern Cove Fishing Pier 2 blue-hulled Côn Đảo wooden fishing boats (358, 444)
  for (const [bx, bz, byaw] of [[353.5, 444.0, 0.18], [362.5, 448.0, -0.15]]) {
    addColoredBox(cdW2Leaf, '#1e5b96', 2.2, 0.92, 7.6, bx, 0.46, bz, byaw);
    addBox(cdW2Wood, 1.45, 1.05, 2.4, bx, 1.42, bz - 0.3, byaw);
    addBox(cdW2White, 1.62, 0.14, 2.6, bx, 2.0, bz - 0.3, byaw);
  }
  // [391] Colonial Yellow-Ochre Waterfront Customs House east of Cầu Tàu 914 arcade
  const chX = pierX + 24.5;
  const chZ = portZ - 1.5;
  const chY = Math.max(
    ctx.getHeight(chX - 4.3, chZ - 3.1),
    ctx.getHeight(chX + 4.3, chZ - 3.1),
    ctx.getHeight(chX - 4.3, chZ + 3.1),
    ctx.getHeight(chX + 4.3, chZ + 3.1)
  );
  addBox(cdW2Ochre, 8.6, 5.2, 6.2, chX, chY + 2.6, chZ);
  const chRoof = createHippedRoofGeometry(9.6, 7.2, 5.6, 0.5, 1.95);
  chRoof.translate(chX, chY + 5.2, chZ);
  cdW2Roof.push(chRoof);
  for (const wx of [-2.4, 2.4]) {
    addColoredBox(cdW2Leaf, '#2b6646', 1.2, 2.0, 0.16, chX + wx, chY + 2.4, chZ - 3.16);
  }
  // [392] Hàng Dương Cemetery Tam Quan wrought-iron perimeter gate grilles & stone wall wings
  for (const side of [-1, 1]) {
    addBox(cdW2Stone, 12.0, 1.25, 0.48, cx + side * 13.4, tqY + 0.62, tqZ);
    for (let g = 0; g < 6; g++) {
      addCyl(cdW2Iron, 0.025, 0.025, 1.4, 4, cx + side * (8.4 + g * 1.9), tqY + 1.85, tqZ);
    }
  }
  // [393] Hàng Dương Obelisk 4-corner carved granite flower urns & bronze wreath stands
  for (const sx of [-3.4, 3.4]) {
    for (const sz of [-3.4, 3.4]) {
      addCyl(cdW2Granite, 0.38, 0.28, 0.72, 6, cx + sx, memY + 1.85, cz + sz);
    }
  }
  addCyl(cdW2Bronze, 0.42, 0.42, 0.10, 6, cx - 2.6, memY + 1.95, cz - 4.2, 0, Math.PI * 0.5, 0);
  // [394] Đền Thờ Côn Đảo interior lacquered altar, incense tripod & golden Hoành Phi plaque
  addBox(cdW2Wood, 3.2, 1.05, 1.1, dtX, dtY + 1.28, dtZ + 1.2);
  addCyl(cdW2Bronze, 0.26, 0.22, 0.36, 6, dtX, dtY + 1.95, dtZ + 1.0);
  addBox(cdW2Gold, 2.6, 0.58, 0.10, dtX, dtY + 3.45, dtZ + 1.1);
  // [395] Heroine Võ Thị Sáu Shrine white marble offering bench & additional vigil candle racks
  addBox(cdW2White, 1.8, 0.45, 0.52, vtsX + 1.8, vtsY + 0.24, vtsZ + 0.6);
  addBox(cdW2Iron, 1.2, 0.72, 0.32, vtsX - 1.2, vtsY + 0.36, vtsZ + 1.85);
  cdW2Glow.push(
    new THREE.BoxGeometry(0.10, 0.10, 0.10).translate(vtsX - 1.4, vtsY + 0.78, vtsZ + 1.85),
    new THREE.BoxGeometry(0.10, 0.10, 0.10).translate(vtsX - 1.0, vtsY + 0.78, vtsZ + 1.85)
  );
  // [396] Ancient Cây Bàng Cổ Thụ circular granite tree-wells
  for (const [bx, bz] of heritageBangCoords) {
    const by = ctx.getHeight(bx, bz);
    addCyl(cdW2Granite, 1.65, 1.75, 0.48, 8, bx, by + 0.24, bz);
  }
  // [397] Hàng Dương Cemetery granite rest benches & incense-lighting tables along tomb rows
  for (const side of [-1, 1]) {
    addBox(cdW2Granite, 0.55, 0.45, 2.0, cx + side * 8.2, memY + 0.24, cz - 8.0);
    addBox(cdW2Granite, 1.2, 0.78, 0.65, cx + side * 8.2, memY + 0.40, cz - 3.5);
  }
  // [398] Colonial 2-Story Prison Wing shuttered roof dormer vents & iron rainwater downspouts
  for (const dz of [-8.0, 0.0, 8.0]) {
    addBox(cdW2White, 1.2, 1.05, 1.4, prisX + 6.2, prisY + 7.65, prisZ + dz);
    addCyl(cdW2Iron, 0.05, 0.05, 6.8, 5, prisX + 5.15, prisY + 3.4, prisZ + dz);
  }
  // [399][400] Western bay curve stone seawall coping (Phi Lao windbreak upgraded to botanical leafAtlas above!) & Hàng Dương marigold/chrysanthemum urns
  addBox(cdW2Stone, 18.0, 0.55, 0.48, 298.0, 1.45, 467.5);
  for (const lz of [cz - 15.0, cz - 9.0, cz - 3.0]) {
    for (const sx of [-2.4, 2.4]) {
      addCyl(cdW2Roof, 0.24, 0.18, 0.38, 6, cx + sx, memY + 0.22, lz);
      addColoredCone(cdW2Leaf, lz % 2 === 0 ? '#f0c428' : '#f4f4ee', 0.26, 0.32, 5, cx + sx, memY + 0.52, lz);
    }
  }

  // ==========================================================================
  // WAVE 3 REAL-WORLD VISUAL QC UPGRADES (774–800) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW3Granite: THREE.BufferGeometry[] = [];
  const cdW3Ochre: THREE.BufferGeometry[] = [];
  const cdW3White: THREE.BufferGeometry[] = [];
  const cdW3Roof: THREE.BufferGeometry[] = [];
  const cdW3Stone: THREE.BufferGeometry[] = [];
  const cdW3Iron: THREE.BufferGeometry[] = [];
  const cdW3Glow: THREE.BufferGeometry[] = [];
  const cdW3Bronze: THREE.BufferGeometry[] = [];
  const cdW3Gold: THREE.BufferGeometry[] = [];
  const cdW3Wood: THREE.BufferGeometry[] = [];
  const cdW3Leaf: THREE.BufferGeometry[] = [];

  // [774][775][776][777][778] FRENCH GOVERNOR'S PALACE (DINH CHÚA ĐẢO — Phase 1 Fix: shifted west to pierX - 28.0 clear of West Arcade Wing!)
  const gpX = pierX - 28.0;
  const gpZ = portZ - 2.0;
  const gpY = Math.max(
    ctx.getHeight(gpX - 7.1, gpZ - 4.6),
    ctx.getHeight(gpX + 7.1, gpZ - 4.6),
    ctx.getHeight(gpX - 7.1, gpZ + 4.6),
    ctx.getHeight(gpX + 7.1, gpZ + 4.6)
  );
  // Deep stone retaining skirt grounding Governor's Palace cleanly into sloped coastal terrain
  addBox(cdW3Stone, 15.4, 4.0, 10.8, gpX, gpY - 1.9, gpZ);
  // 2-story yellow-ochre colonial mansion + white cornice + red-tile hipped roof
  addBox(cdW3Ochre, 14.2, 7.2, 9.2, gpX, gpY + 3.6, gpZ);
  addBox(cdW3White, 14.8, 0.42, 9.8, gpX, gpY + 7.35, gpZ);
  addBox(cdW3White, 14.6, 0.32, 9.6, gpX, gpY + 3.65, gpZ); // mid-story belt course
  const gpRoof = createHippedRoofGeometry(15.6, 10.6, 9.2, 0.6, 2.4);
  gpRoof.translate(gpX, gpY + 7.55, gpZ);
  cdW3Roof.push(gpRoof);
  // Front arched veranda columns & green louvered shutters
  for (let col = -2; col <= 2; col++) {
    addCyl(cdW3White, 0.16, 0.18, 7.2, 6, gpX + col * 3.1, gpY + 3.6, gpZ - 4.8);
    addColoredBox(cdW3Leaf, '#285e3c', 1.2, 1.85, 0.16, gpX + col * 3.1, gpY + 5.4, gpZ - 4.65);
  }
  // [775] Grand twin entrance staircase ascending to upper veranda
  for (const sx of [-1.8, 1.8]) {
    addBox(cdW3White, 2.2, 0.45, 3.6, gpX + sx, gpY + 1.8, gpZ - 6.6, 0, 0.35, 0);
  }
  // [776][777][778] Front lawn heritage bronze naval cannon on granite pedestal, colonial gate piers & heritage plaque
  addBox(cdW3Granite, 2.4, 0.85, 1.6, gpX, gpY + 0.42, gpZ - 7.8);
  addCyl(cdW3Bronze, 0.16, 0.24, 2.4, 6, gpX, gpY + 1.15, gpZ - 7.8, 0, Math.PI * 0.5, 0);
  for (const sx of [-3.4, 3.4]) {
    addBox(cdW3White, 0.95, 2.8, 0.95, gpX + sx, gpY + 1.4, gpZ - 9.8);
  }
  addBox(cdW3Gold, 1.2, 0.65, 0.08, gpX + 4.4, gpY + 1.25, gpZ - 9.8);

  // [779][780][781][782] HISTORIC PIER 914 (CẦU TÀU 914) Memorial Stele Courtyard, Timber Fender Piles, Portico Finials & Waterfront Cannon/Anchor
  addBox(cdW3Granite, 6.2, 0.28, 4.8, pierX - 4.4, porticoDeckY + 0.12, 461.0);
  for (const pz of [432.0, 440.0, 448.0, 456.0]) {
    for (const sx of [-4.6, 4.6]) {
      addCyl(cdW3Wood, 0.14, 0.16, pierDeckY + 2.8, 5, pierX + sx, (pierDeckY - 2.2) * 0.5, pz);
      addCyl(cdW3Iron, 0.12, 0.16, 0.52, 5, pierX + sx * 0.88, pierDeckY + 0.36, pz);
    }
  }
  // Portico roof-ridge terracotta finials seated flush on ridge (porticoDeckY + 10.85m) & waterfront anchor display
  cdW3Roof.push(
    new THREE.ConeGeometry(0.24, 0.55, 4).translate(pierX - 4.8, porticoDeckY + 11.08, portZ),
    new THREE.ConeGeometry(0.24, 0.55, 4).translate(pierX + 4.8, porticoDeckY + 11.08, portZ)
  );
  addBox(cdW3Granite, 1.8, 0.65, 1.2, pierX + 5.2, porticoDeckY + 0.32, 460.5);
  addCyl(cdW3Iron, 0.14, 0.18, 1.8, 5, pierX + 5.2, porticoDeckY + 0.85, 460.5, 0, Math.PI * 0.5, 0);

  // [783][784][785][786][787][788] HÀNG DƯƠNG CEMETERY Monumental Memorial Plaza, Bas-Relief Walls, Võ Thị Sáu Marble Canopy, Vigil Lanterns & Đền Thờ Twin Steles
  addBox(cdW3Granite, 14.0, 0.32, 12.0, cx, memY + 0.16, cz);
  for (const sx of [-5.8, 5.8]) {
    addBox(cdW3Granite, 0.65, 2.6, 6.4, cx + sx, memY + 1.45, cz + 2.5); // Memorial bas-relief flank walls
    addBox(cdW3Bronze, 0.70, 1.65, 5.2, cx + sx, memY + 1.55, cz + 2.5);
    addCyl(cdW3Iron, 0.06, 0.08, 7.6, 5, cx + sx, memY + 3.8, cz - 5.5); // granite flagstaffs
    // Đền Thờ Côn Đảo twin flanking stone stele pavilions (Nhà Bia) with 4 grounded corner columns supporting roof!
    const sbX = dtX + sx * 1.35;
    const sbZ = dtZ - 4.2;
    addBox(cdW3Granite, 2.4, 0.42, 2.4, sbX, dtY + 0.21, sbZ);
    addBox(cdW3Granite, 0.95, 1.85, 0.28, sbX, dtY + 1.35, sbZ);
    for (const px of [-1.05, 1.05]) {
      for (const pz of [-1.05, 1.05]) {
        addCyl(cdW3White, 0.08, 0.10, 2.35, 5, sbX + px, dtY + 1.42, sbZ + pz);
      }
    }
    const stR = createHippedRoofGeometry(2.8, 2.8, 0.5, 0.5, 0.95);
    stR.translate(sbX, dtY + 2.6, sbZ);
    cdW3Roof.push(stR);
  }
  // Heroine Võ Thị Sáu Shrine marble lotus canopy roof, 2 grounded columns & white-flower offering urns
  for (const ox of [-1.5, 1.5]) {
    addCyl(cdW3White, 0.12, 0.14, 2.8, 6, vtsX + ox, vtsY + 1.35, vtsZ - 1.2);
    addCyl(cdW3White, 0.22, 0.18, 0.42, 6, vtsX + ox, vtsY + 0.28, vtsZ + 1.4);
  }
  addBox(cdW3White, 3.6, 0.22, 1.8, vtsX, vtsY + 2.75, vtsZ - 1.2); // marble lotus canopy lintel roof
  // Illuminated Midnight-Vigil Stone Lanterns lining Hàng Dương central avenue
  for (let vz = tqZ + 4.0; vz < cz - 8.0; vz += 6.5) {
    for (const sx of [-3.4, 3.4]) {
      addCyl(cdW3Granite, 0.16, 0.22, 1.45, 5, cx + sx, memY + 0.72, vz);
      cdW3Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(cx + sx, memY + 1.58, vz));
    }
  }

  // [789–800] TRẠI GIAM PHÚ HẢI Rice-Milling Cellar & Watchtower, Côn Đảo Museum, Hòn Bảy Cạnh Retaining Skirt & Turtle Hatchery, Customs House Skirt, Promenade Lamps & Seawall Stairs
  // Phú Hải Prison NE Stone Watchtower (Phase 1 Fix: moved from duplicate NW corner to NE corner prisX + 10.8!)
  const pwX = prisX + 10.8;
  const pwZ = prisZ - 14.5;
  addBox(cdW3Stone, 3.8, 2.4, 3.8, pwX, prisY - 1.0, pwZ); // retaining skirt
  addBox(cdW3Ochre, 3.2, 6.4, 3.2, pwX, prisY + 3.2, pwZ);
  const pwR = createHippedRoofGeometry(4.0, 4.0, 0.6, 0.6, 1.35);
  pwR.translate(pwX, prisY + 6.4, pwZ);
  cdW3Roof.push(pwR);
  // Chuồng Cọp overhead iron grate bars
  for (let gb = -3; gb <= 3; gb++) {
    addBox(cdW3Iron, 2.8, 0.06, 0.06, prisX - 1.5, prisY + 2.55, prisZ + 7.8 + gb * 1.2);
  }
  // Hòn Bảy Cạnh Lighthouse headland deep stone retaining skirt & Sea-Turtle Conservation Hatchery on eastern cove beach (Phase 1 Fix: moved to (368.5, 464.5) clear of East Arcade Wing!)
  addBox(cdW3Stone, 11.2, 3.6, 11.2, cdLhX, cdLhY - 1.7, cdLhZ); // headland retaining skirt
  addBox(cdW3Stone, 9.6, 2.6, 7.2, chX, chY - 1.2, chZ); // Customs House stone retaining skirt
  // Sea-Turtle Hatchery shaded bamboo enclosure on eastern cove beach
  const thX = 368.5;
  const thZ = 464.5;
  const thY = ctx.getHeight(thX, thZ);
  addBox(cdW3Wood, 4.6, 0.85, 3.6, thX, thY + 0.42, thZ);
  addBox(cdW3Wood, 5.0, 0.12, 4.0, thX, thY + 2.15, thZ);
  for (const ox of [-2.1, 2.1]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(cdW3Wood, 0.06, 0.08, 2.3, 5, thX + ox, thY + 1.05, thZ + oz);
    }
  }
  // Tôn Đức Thắng Waterfront Promenade colonial streetlamps & granite sea-benches
  for (const px of [pierX - 14.0, pierX + 14.0, pierX + 34.0]) {
    const py = ctx.getHeight(px, portZ - 3.5);
    addCyl(cdW3Iron, 0.06, 0.09, 4.2, 5, px, py + 2.0, portZ - 3.5);
    cdW3Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(px, py + 4.25, portZ - 3.5));
    addBox(cdW3Granite, 1.8, 0.46, 0.55, px + 1.6, py + 0.23, portZ - 3.5);
  }
  // Bến Đầm Breakwater Lighthouse stone riprap base & Ancient Cây Bàng brass heritage plaques
  addCyl(cdW3Stone, 3.6, 4.4, 1.4, 6, bdX, 0.2, bdZ);
  for (const [bx, bz] of heritageBangCoords.slice(0, 3)) {
    const by = ctx.getHeight(bx, bz);
    addBox(cdW3Granite, 0.65, 0.85, 0.28, bx + 2.0, by + 0.42, bz);
    addBox(cdW3Gold, 0.52, 0.42, 0.06, bx + 2.0, by + 0.52, bz - 0.16);
  }

  // ==========================================================================
  // WAVE 4 REAL-WORLD VISUAL QC UPGRADES (1174–1200) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW4Granite: THREE.BufferGeometry[] = [];
  const cdW4Ochre: THREE.BufferGeometry[] = [];
  const cdW4White: THREE.BufferGeometry[] = [];
  const cdW4Roof: THREE.BufferGeometry[] = [];
  const cdW4Stone: THREE.BufferGeometry[] = [];
  const cdW4Iron: THREE.BufferGeometry[] = [];
  const cdW4Glow: THREE.BufferGeometry[] = [];
  const cdW4Bronze: THREE.BufferGeometry[] = [];
  const cdW4Gold: THREE.BufferGeometry[] = [];
  const cdW4Wood: THREE.BufferGeometry[] = [];
  const cdW4Leaf: THREE.BufferGeometry[] = [];

  // [1174][1175] Côn Đảo Museum (Bảo Tàng Côn Đảo) Colonial Exhibition Wing (290, 492) with max-corner + deep stone retaining skirt
  const muX = 290.0;
  const muZ = 492.0;
  const muY = Math.max(ctx.getHeight(muX - 4.5, muZ - 6.0), ctx.getHeight(muX + 4.5, muZ + 6.0));
  addBox(cdW4Stone, 10.2, 3.8, 13.2, muX, muY - 1.8, muZ);
  addBox(cdW4Ochre, 9.2, 5.6, 12.2, muX, muY + 2.8, muZ);
  addBox(cdW4White, 9.8, 0.36, 12.8, muX, muY + 5.72, muZ);
  const muR = createHippedRoofGeometry(10.4, 13.4, 3.6, 8.2, 2.1);
  muR.translate(muX, muY + 5.88, muZ);
  cdW4Roof.push(muR);
  addBox(cdW4Granite, 2.2, 0.52, 4.6, muX + 5.4, muY + 0.26, muZ);
  addBox(cdW4Gold, 0.14, 0.85, 2.4, muX + 4.72, muY + 4.2, muZ);
  // [1176][1177] Hàng Dương Cemetery Ceremonial Bell & Drum Pavilions (cx ± 13.5, tqZ - 5.0)
  for (const side of [-1, 1]) {
    const bdPavX = cx + side * 13.5;
    const bdPavZ = tqZ - 5.0;
    const bdPavY = ctx.getHeight(bdPavX, bdPavZ);
    addBox(cdW4Granite, 4.4, 0.52, 4.4, bdPavX, bdPavY + 0.26, bdPavZ);
    for (const ox of [-1.6, 1.6]) {
      for (const oz of [-1.6, 1.6]) {
        addCyl(cdW4White, 0.14, 0.16, 3.4, 5, bdPavX + ox, bdPavY + 2.05, bdPavZ + oz);
      }
    }
    const bdPavR = createHippedRoofGeometry(5.2, 5.2, 0.8, 0.8, 1.55);
    bdPavR.translate(bdPavX, bdPavY + 3.70, bdPavZ);
    cdW4Roof.push(bdPavR);
    if (side < 0) addCyl(cdW4Bronze, 0.38, 0.55, 1.2, 6, bdPavX, bdPavY + 2.1, bdPavZ);
    else addCyl(cdW4Roof, 0.55, 0.55, 0.95, 6, bdPavX, bdPavY + 1.65, bdPavZ, 0, Math.PI * 0.5, 0);
  }
  // [1178] Côn Sơn Bay Colonial Waterfront Bandstand Gazebo (pierX + 36, 466) with stone retaining skirt
  const bsX = pierX + 36.0;
  const bsZ = 466.0;
  const bsY = Math.max(ctx.getHeight(bsX - 2.6, bsZ - 2.6), ctx.getHeight(bsX + 2.6, bsZ + 2.6));
  addCyl(cdW4Stone, 3.2, 3.6, 3.2, 8, bsX, bsY - 1.4, bsZ);
  for (let k = 0; k < 6; k++) {
    const ka = (k / 6) * Math.PI * 2;
    addCyl(cdW4White, 0.10, 0.12, 3.2, 5, bsX + Math.cos(ka) * 2.5, bsY + 1.75, bsZ + Math.sin(ka) * 2.5);
  }
  const bsR = new THREE.ConeGeometry(3.4, 1.65, 6);
  bsR.translate(bsX, bsY + 4.15, bsZ);
  cdW4Roof.push(bsR);
  // [1179–1200] Phú Hải Rice-Milling Shed, Governor's Rear Porch & Fountain, Cầu Tàu 914 Anchor Promenade, Turtle Deck, Rear Martyrs Wall & Glass-Bottom Boat
  // Rice-milling courtyard shed (prisX + 1.5, prisZ - 9.5)
  for (const ox of [-1.8, 1.8]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cdW4Wood, 0.08, 0.10, 2.8, 5, prisX + 1.5 + ox, prisY + 1.3, prisZ - 9.5 + oz);
    }
  }
  addBox(cdW4Roof, 4.2, 0.18, 3.4, prisX + 1.5, prisY + 2.75, prisZ - 9.5);
  addCyl(cdW4Stone, 0.42, 0.48, 0.55, 6, prisX + 1.5, prisY + 0.30, prisZ - 9.5);
  // Governor's Palace rear carriage porch & front circular fountain
  addBox(cdW4White, 6.2, 0.24, 3.4, gpX, gpY + 3.45, gpZ + 6.4);
  for (const ox of [-2.8, 2.8]) {
    addCyl(cdW4White, 0.14, 0.16, 3.6, 5, gpX + ox, gpY + 1.65, gpZ + 7.8);
  }
  addCyl(cdW4Granite, 2.2, 2.4, 0.45, 8, gpX, gpY + 0.22, gpZ - 11.5);
  // Hàng Dương Rear Memorial Wall of Unknown Martyrs (cx, cz + 14.5) & twin urns
  const rwY = ctx.getHeight(cx, cz + 14.5);
  addBox(cdW4Granite, 14.0, 2.6, 0.58, cx, rwY + 1.3, cz + 14.5);
  addBox(cdW4Bronze, 11.6, 1.25, 0.12, cx, rwY + 1.45, cz + 14.16);
  for (const sx of [-5.5, 5.5]) {
    addCyl(cdW4Granite, 0.38, 0.28, 0.72, 6, cx + sx, rwY + 0.36, cz + 13.0);
  }
  // Sea-Turtle Observation Deck (thX + 5.2, thZ - 2.5), Customs House Front Porch (chX, chZ - 4.0) & Glass-Bottom Boat (368, 442)
  addBox(cdW4Wood, 3.6, 0.20, 3.2, thX + 5.2, thY + 1.2, thZ - 2.5);
  for (const ox of [-1.5, 1.5]) {
    addCyl(cdW4Wood, 0.08, 0.10, 2.6, 5, thX + 5.2 + ox, thY + 0.1, thZ - 3.8);
  }
  addBox(cdW4White, 7.6, 0.22, 2.4, chX, chY + 3.1, chZ - 4.0);
  for (const ox of [-3.4, 0, 3.4]) {
    addCyl(cdW4White, 0.12, 0.14, 3.25, 5, chX + ox, chY + 1.50, chZ - 4.9);
  }
  addColoredBox(cdW4Leaf, '#1f6ea8', 2.0, 0.72, 6.2, 368.0, 0.36, 442.0, -0.25);
  addBox(cdW4White, 1.8, 0.14, 4.2, 368.0, 1.75, 442.0, -0.25);
  // Bến Đầm solar beacon & Cầu Tàu 914 heritage anchor plinth
  addCyl(cdW4Stone, 0.32, 0.42, 2.2, 6, bdX + 4.5, 1.1, bdZ + 2.0);
  cdW4Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(bdX + 4.5, 2.35, bdZ + 2.0));

  // ==========================================================================
  // WAVE 5 REAL-PHOTO VISUAL QC UPGRADES (1574–1600) — Low-Poly, castShadow=false
  // ==========================================================================
  const cdW5Granite: THREE.BufferGeometry[] = [];
  const cdW5Ochre: THREE.BufferGeometry[] = [];
  const cdW5White: THREE.BufferGeometry[] = [];
  const cdW5Roof: THREE.BufferGeometry[] = [];
  const cdW5Stone: THREE.BufferGeometry[] = [];
  const cdW5Iron: THREE.BufferGeometry[] = [];
  const cdW5Glow: THREE.BufferGeometry[] = [];
  const cdW5Bronze: THREE.BufferGeometry[] = [];
  const cdW5Gold: THREE.BufferGeometry[] = [];
  const cdW5Wood: THREE.BufferGeometry[] = [];
  const cdW5Leaf: THREE.BufferGeometry[] = [];

  // [1574][1575] Tôn Đức Thắng Colonial Waterfront Arcade Pavilion (pierX - 24, 466) with max-corner + deep stone skirt & promenade benches
  const apX = pierX - 24.0;
  const apZ = 466.0;
  const apY = Math.max(ctx.getHeight(apX - 3.6, apZ - 2.4), ctx.getHeight(apX + 3.6, apZ + 2.4));
  addBox(cdW5Stone, 8.0, 3.6, 5.4, apX, apY - 1.7, apZ);
  for (const ox of [-3.2, 0, 3.2]) {
    for (const oz of [-2.0, 2.0]) {
      addCyl(cdW5Ochre, 0.16, 0.18, 3.6, 5, apX + ox, apY + 1.65, apZ + oz);
    }
  }
  const apR = createHippedRoofGeometry(8.6, 6.0, 4.4, 0.6, 1.55);
  apR.translate(apX, apY + 3.45, apZ);
  cdW5Roof.push(apR);
  for (const bx0 of [pierX - 16.0, pierX - 8.0, pierX + 16.0, pierX + 28.0]) {
    addBox(cdW5Wood, 2.2, 0.46, 0.56, bx0, ctx.getHeight(bx0, 462.5) + 0.23, 462.5);
  }
  // [1576–1579] Pier 914 Stone-Hauling Cart Exhibit, Memorial Stele Canopy (pierX + 10.5, 456), Seaward Bollards & Eastern Boat Float
  const scX = pierX + 10.5;
  const scZ = 456.0;
  const scY = ctx.getHeight(scX, scZ);
  addBox(cdW5Granite, 4.2, 0.42, 4.2, scX, scY + 0.21, scZ);
  for (const ox of [-1.6, 1.6]) {
    for (const oz of [-1.6, 1.6]) {
      addCyl(cdW5Ochre, 0.12, 0.14, 3.2, 5, scX + ox, scY + 1.85, scZ + oz);
    }
  }
  const scR = createHippedRoofGeometry(4.8, 4.8, 0.8, 0.8, 1.35);
  scR.translate(scX, scY + 3.40, scZ);
  cdW5Roof.push(scR);
  addBox(cdW5Bronze, 1.1, 1.6, 0.22, scX, scY + 1.2, scZ);
  // Stone-hauling cart exhibit (pierX - 6.5, 456) + eastern fishing float (pierX + 6.5, 434)
  addBox(cdW5Granite, 2.4, 0.42, 3.2, pierX - 6.5, ctx.getHeight(pierX - 6.5, 456.0) + 0.21, 456.0);
  addBox(cdW5Wood, 1.5, 0.55, 2.2, pierX - 6.5, ctx.getHeight(pierX - 6.5, 456.0) + 0.72, 456.0);
  addBox(cdW5Stone, 1.0, 0.65, 1.2, pierX - 6.5, ctx.getHeight(pierX - 6.5, 456.0) + 1.25, 456.0);
  addBox(cdW5Wood, 3.6, 0.24, 5.4, pierX + 6.5, 0.22, 434.0);
  for (const sx of [-3.2, 3.2]) {
    addCyl(cdW5Iron, 0.18, 0.22, 0.75, 6, pierX + sx, 1.55, 428.0);
    addCyl(cdW5Iron, 0.18, 0.22, 0.75, 6, pierX + sx, 1.55, 436.0);
  }
  // [1580–1586] Hàng Dương Vigil-Candle Corridor, Bronze Flower-Urn Plinths, Võ Thị Sáu Incense Canopy & Đền Thờ Twin Stele Pavilions
  for (let vc = 0; vc < 3; vc++) {
    const vz = tqZ + 4.0 + vc * 5.0;
    for (const sx of [-7.5, 7.5]) {
      const vy = ctx.getHeight(cx + sx, vz);
      addBox(cdW5Granite, 0.65, 1.25, 0.65, cx + sx, vy + 0.62, vz);
      cdW5Glow.push(new THREE.BoxGeometry(0.28, 0.34, 0.28).translate(cx + sx, vy + 1.42, vz));
    }
  }
  for (const sx of [-4.8, 4.8]) {
    addBox(cdW5Granite, 1.0, 0.85, 1.0, cx + sx, ctx.getHeight(cx + sx, cz - 4.5) + 0.42, cz - 4.5);
    addCyl(cdW5Bronze, 0.36, 0.26, 0.68, 6, cx + sx, ctx.getHeight(cx + sx, cz - 4.5) + 1.18, cz - 4.5);
  }
  // Võ Thị Sáu Shrine incense-shelter canopy (vtsX, vtsZ + 3.8)
  const vsY = ctx.getHeight(vtsX, vtsZ + 3.8);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.2, 1.2]) {
      addCyl(cdW5White, 0.10, 0.12, 2.8, 5, vtsX + ox, vsY + 1.30, vtsZ + 3.8 + oz);
    }
  }
  const vsR = createHippedRoofGeometry(3.8, 3.2, 0.8, 0.4, 1.05);
  vsR.translate(vtsX, vsY + 2.65, vtsZ + 3.8);
  cdW5Roof.push(vsR);
  // Đền Thờ Côn Đảo twin stele pavilions (dtX ± 9.5, dtZ - 2.5)
  for (const side of [-1, 1]) {
    const spX = dtX + side * 9.5;
    const spZ = dtZ - 2.5;
    const spY = ctx.getHeight(spX, spZ);
    addBox(cdW5Granite, 3.2, 0.36, 3.2, spX, spY + 0.18, spZ);
    for (const ox of [-1.2, 1.2]) {
      for (const oz of [-1.2, 1.2]) {
        addCyl(cdW5White, 0.10, 0.12, 2.8, 5, spX + ox, spY + 1.55, spZ + oz);
      }
    }
    const spR = createHippedRoofGeometry(3.8, 3.8, 0.6, 0.6, 1.15);
    spR.translate(spX, spY + 2.90, spZ);
    cdW5Roof.push(spR);
  }
  // [1587–1600] Phú Hải Guard-Barracks Veranda, Hòn Bảy Cạnh Coral-Reef Pier (352, 446), Seawall Lamps, Bến Đầm Ferry Canopy & Channel Buoy
  addBox(cdW5Roof, 3.2, 0.20, 8.6, prisX - 10.5, prisY + 3.1, prisZ - 6.0);
  for (const oz of [-3.8, 0, 3.8]) {
    addCyl(cdW5Ochre, 0.12, 0.14, 3.25, 5, prisX - 11.8, prisY + 1.50, prisZ - 6.0 + oz);
  }
  addBox(cdW5Wood, 3.2, 0.22, 10.5, 352.0, 0.95, 446.0); // Hòn Bảy Cạnh coral-reef eco-mooring pier
  for (const oz of [-4.5, 0, 4.5]) {
    addCyl(cdW5Wood, 0.10, 0.12, 3.0, 5, 352.0, -0.35, 446.0 + oz);
  }
  for (const lx of [pierX - 18.0, pierX - 10.0, pierX + 14.0, pierX + 26.0]) {
    const ly = ctx.getHeight(lx, 462.0);
    addCyl(cdW5Iron, 0.06, 0.09, 3.8, 5, lx, ly + 1.85, 462.0);
    cdW5Glow.push(new THREE.BoxGeometry(0.24, 0.28, 0.24).translate(lx, ly + 3.85, 462.0));
  }
  // Bến Đầm Ferry Waiting Canopy (bdX - 4.5, bdZ + 4.5) & Offshore Channel Buoy (pierX - 14, 420)
  const fcCdY = ctx.getHeight(bdX - 4.5, bdZ + 4.5);
  for (const ox of [-2.2, 2.2]) {
    for (const oz of [-1.4, 1.4]) {
      addCyl(cdW5White, 0.10, 0.12, 3.0, 5, bdX - 4.5 + ox, fcCdY + 1.35, bdZ + 4.5 + oz);
    }
  }
  const fcCdR = createHippedRoofGeometry(5.2, 3.6, 1.8, 0.4, 1.15);
  fcCdR.translate(bdX - 4.5, fcCdY + 2.80, bdZ + 4.5);
  cdW5Roof.push(fcCdR);
  addCyl(cdW5Roof, 0.35, 0.48, 1.5, 6, pierX - 14.0, 0.65, 420.0); // offshore red-and-white channel buoy
  cdW5Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(pierX - 14.0, 1.55, 420.0));

  group.add(
    makeMergedMesh('ConDaoGraniteArchesAndObelisk', graniteParts, ctx.materials.granite),
    makeMergedMesh('ConDaoColonialPortico', ochreParts, colonialStoneMat),
    makeMergedMesh('ConDaoTamQuanPureWhite', whiteParts, ctx.materials.whitePlaster),
    makeMergedMesh('ConDaoPorticoRoof', roofParts, ctx.materials.terracottaRoof),
    makeMergedMesh('ConDaoHistoricStonePier', stoneParts, ctx.materials.stone),
    makeMergedMesh('ConDaoWindowVoids', voidParts, ctx.materials.darkVoid, false, false),
    makeMergedMesh('ConDaoPierBollardsAndLamps', ironLampParts, ironMat),
    makeMergedMesh('ConDaoVigilCandlesAndGlobes', candleGlowParts, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoMemorialBronzes', bronzeParts, ctx.materials.bronze),
    makeMergedMesh('ConDaoMemorialGold', goldParts, ctx.materials.gold),
    makeMergedMesh('ConDaoBoatsAndTrunks', woodParts, ctx.materials.darkWood),
    makeMergedMesh('ConDaoAncientSeaAlmonds', leafParts, bangLeafMat),
    makeMergedMesh('ConDaoNationalParkForest', cdBotanicalLeaves, cdJungleLeafMat, false, true),
    // Wave 2 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave2Granite', cdW2Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave2Ochre', cdW2Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave2White', cdW2White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave2Roof', cdW2Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave2Stone', cdW2Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave2Iron', cdW2Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave2Glow', cdW2Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave2Bronze', cdW2Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave2Gold', cdW2Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave2Wood', cdW2Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave2Leaf', cdW2Leaf, bangLeafMat, false, false),
    // Wave 3 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave3Granite', cdW3Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave3Ochre', cdW3Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave3White', cdW3White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave3Roof', cdW3Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave3Stone', cdW3Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave3Iron', cdW3Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave3Glow', cdW3Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave3Bronze', cdW3Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave3Gold', cdW3Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave3Wood', cdW3Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave3Leaf', cdW3Leaf, bangLeafMat, false, false),
    // Wave 4 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave4Granite', cdW4Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave4Ochre', cdW4Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave4White', cdW4White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave4Roof', cdW4Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave4Stone', cdW4Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave4Iron', cdW4Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave4Glow', cdW4Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave4Bronze', cdW4Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave4Gold', cdW4Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave4Wood', cdW4Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave4Leaf', cdW4Leaf, bangLeafMat, false, false),
    // Wave 5 merged meshes (castShadow = false, zero new materials!)
    makeMergedMesh('ConDaoWave5Granite', cdW5Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave5Ochre', cdW5Ochre, colonialStoneMat, false, true),
    makeMergedMesh('ConDaoWave5White', cdW5White, ctx.materials.whitePlaster, false, true),
    makeMergedMesh('ConDaoWave5Roof', cdW5Roof, ctx.materials.terracottaRoof, false, true),
    makeMergedMesh('ConDaoWave5Stone', cdW5Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave5Iron', cdW5Iron, ironMat, false, true),
    makeMergedMesh('ConDaoWave5Glow', cdW5Glow, ctx.materials.lanternCore ?? ctx.materials.lanternSilk, false, false),
    makeMergedMesh('ConDaoWave5Bronze', cdW5Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave5Gold', cdW5Gold, ctx.materials.gold, false, false),
    makeMergedMesh('ConDaoWave5Wood', cdW5Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave5Leaf', cdW5Leaf, bangLeafMat, false, false)
  );
  // ==========================================================================
  // WAVE 18 REAL-PHOTO ARCHITECTURAL UPGRADES — Cầu Tàu 914, Nhà Tù & Hàng Dương
  // ==========================================================================
  const cdW18Wood: THREE.BufferGeometry[] = [];
  const cdW18Stone: THREE.BufferGeometry[] = [];
  const cdW18Granite: THREE.BufferGeometry[] = [];
  const cdW18Bronze: THREE.BufferGeometry[] = [];
  const cdW18Iron: THREE.BufferGeometry[] = [];
  // 1. Cầu Tàu 914: 6 weathered timber fender pilings along pier T-head + carved portico arch keystone
  for (const sx of [-5.38, 5.38]) {
    for (const fz of [425.0, 427.5, 430.0]) {
      addCyl(cdW18Wood, 0.16, 0.18, pierDeckY + 2.8, 6, pierX + sx, (pierDeckY - 2.4) * 0.5, fz);
    }
  }
  addBox(cdW18Stone, 0.72, 0.58, 0.32, pierX, porticoDeckY + 6.18, portZ - 1.62);
  addBox(cdW18Stone, 6.2, 0.24, 0.28, pierX, porticoDeckY + 6.52, portZ - 1.60);
  // 2. Nhà Tù Côn Đảo: French Tiger Cages (Chuồng Cọp) overhead wooden guard catwalk & rear wall security fence
  addBox(cdW18Wood, 1.15, 0.12, 7.6, prisX - 1.5, prisY + 2.58, prisZ + 7.8);
  for (const gz of [4.5, 7.8, 11.1]) {
    addBox(cdW18Iron, 0.06, 0.95, 0.06, prisX - 0.95, prisY + 3.08, prisZ + gz);
  }
  addBox(cdW18Iron, 0.06, 0.06, 7.2, prisX - 0.95, prisY + 3.52, prisZ + 7.8);
  for (let fp = -2; fp <= 2; fp++) {
    addBox(cdW18Iron, 0.08, 0.85, 0.08, prisX + fp * 4.4, prisY + 3.55, prisZ + 16.0);
  }
  addBox(cdW18Iron, 18.0, 0.06, 0.06, prisX, prisY + 3.92, prisZ + 16.0);
  // 3. Nghĩa Trang Hàng Dương: Obelisk step granite cheek-walls, bronze wreath stands & Võ Thị Sáu shrine granite curb
  for (const side of [-1, 1]) {
    addBox(cdW18Granite, 0.42, 0.95, 5.8, cx + side * 3.45, memY + 0.72, cz - 9.7, 0, -0.26, 0);
    addCyl(cdW18Bronze, 0.34, 0.24, 0.78, 6, cx + side * 4.8, memY + 0.45, cz - 13.5);
  }
  addBox(cdW18Granite, 2.35, 0.24, 0.22, vtsX, vtsY + 0.12, vtsZ - 1.48);
  addBox(cdW18Granite, 0.22, 0.24, 3.15, vtsX - 1.12, vtsY + 0.12, vtsZ);
  addBox(cdW18Granite, 0.22, 0.24, 3.15, vtsX + 1.12, vtsY + 0.12, vtsZ);
  group.add(
    makeMergedMesh('ConDaoWave18Wood', cdW18Wood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave18Stone', cdW18Stone, ctx.materials.stone, false, true),
    makeMergedMesh('ConDaoWave18Granite', cdW18Granite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave18Bronze', cdW18Bronze, ctx.materials.bronze, false, true),
    makeMergedMesh('ConDaoWave18Iron', cdW18Iron, ironMat, false, true)
  );
  // ==========================================================================
  // WAVE 23 REAL-PHOTO QC UPGRADES — Côn Đảo Harbor Stone Mooring Bollards
  // ==========================================================================
  const w23CdGranite: THREE.BufferGeometry[] = [];
  const w23CdWood: THREE.BufferGeometry[] = [];
  const w23CdIron: THREE.BufferGeometry[] = [];
  // 6 hand-hewn granite harbor mooring bollards on Cầu Tàu 914 T-head corners & seaward quay + 2 at eastern fishing pier
  const w23BollardCoords: Array<[number, number, number]> = [
    [pierX - 4.65, pierDeckY + 0.15, 424.3],
    [pierX + 4.65, pierDeckY + 0.15, 424.3],
    [pierX - 4.65, pierDeckY + 0.15, 430.6],
    [pierX + 4.65, pierDeckY + 0.15, 430.6],
    [pierX - 1.85, pierDeckY + 0.15, 424.3],
    [pierX + 1.85, pierDeckY + 0.15, 424.3],
    [358.0 - 1.45, 1.56, 440.8],
    [358.0 + 1.45, 1.56, 440.8]
  ];
  for (const [w23Bx, w23By, w23Bz] of w23BollardCoords) {
    // Stepped square granite base plinth seated flush on quay deck
    addBox(w23CdGranite, 0.62, 0.16, 0.62, w23Bx, w23By + 0.08, w23Bz);
    // Tapered 6-sided weathered granite bollard drum + flared mushroom crown cap
    addCyl(w23CdGranite, 0.21, 0.25, 0.64, 6, w23Bx, w23By + 0.48, w23Bz);
    addCyl(w23CdGranite, 0.26, 0.20, 0.15, 6, w23Bx, w23By + 0.87, w23Bz);
    // Coiled hemp mooring hawser collar wrapped around bollard waist + iron cross-pin cleat
    addCyl(w23CdWood, 0.27, 0.27, 0.16, 6, w23Bx, w23By + 0.42, w23Bz);
    addBox(w23CdIron, 0.62, 0.06, 0.06, w23Bx, w23By + 0.66, w23Bz);
  }
  group.add(
    makeMergedMesh('ConDaoWave23Granite', w23CdGranite, ctx.materials.granite, false, true),
    makeMergedMesh('ConDaoWave23Wood', w23CdWood, ctx.materials.darkWood, false, true),
    makeMergedMesh('ConDaoWave23Iron', w23CdIron, ironMat, false, true)
  );
  tagMotifIds(group, [
    'HV-H04', 'HV-H05', 'HV-I04', 'HV-NEW-MB-12', 'HV-NEW-MN-12'
  ]);

  ctx.scene.add(group);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 48.0 });
}
