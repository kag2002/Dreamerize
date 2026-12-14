import * as THREE from 'three';
import { getTerrainHeight } from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';

export interface ZoneUpdateHook {
  update: (delta: number, elapsed: number) => void;
}

function buildHexLanternPillar(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  inlayMat: THREE.Material,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const embed = 0.05;
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - embed, z);

  // Carved dark stone plinth
  const plinth = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.42, 0.56, 0.55, 6)),
    ctx.materials.darkStonePlinth,
  );
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Polished rosewood shaft
  const shaft = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.2, 0.25, 2.35, 6)),
    ctx.materials.rosewoodPolished,
  );
  shaft.position.y = 0.52 + 1.175;
  shaft.castShadow = true;
  group.add(shaft);

  // Iridescent mother-of-pearl collar band inlaid mid-shaft
  const band = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.255, 0.255, 0.42, 6)),
    inlayMat,
  );
  band.position.y = 1.85;
  group.add(band);

  // Hexagonal lantern housing with amber silk core
  const tray = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.46, 0.28, 0.16, 6)),
    ctx.materials.goldLeaf24K,
  );
  tray.position.y = 2.92;
  group.add(tray);

  const core = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.32, 0.3, 0.68, 6)),
    ctx.materials.lanternAmberGlow,
  );
  core.position.y = 3.34;
  group.add(core);

  // Six vertical rosewood ribs framing the lantern core
  const ribGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(0.05, 0.72, 0.05));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, ctx.materials.rosewoodPolished);
    rib.position.set(Math.cos(a) * 0.33, 3.34, Math.sin(a) * 0.33);
    group.add(rib);
  }

  // Mini hexagonal pagoda roof cap seated onto lantern ribs
  const cap = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(0.62, 0.42, 6)),
    ctx.materials.rosewoodPolished,
  );
  cap.position.y = 3.87;
  cap.castShadow = true;
  group.add(cap);

  const finial = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.11, 10, 8)),
    ctx.materials.goldLeaf24K,
  );
  finial.position.y = 4.14;
  group.add(finial);

  ctx.recordAnchor(`${id}_base`, 'HexLanternPillar', gy, gy - embed, 'downward');
  return group;
}

function buildApproachScreen(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  rotY: number,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const embed = 0.05;
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - embed, z);
  group.rotation.y = rotY;

  // Heavy rosewood foot plinth
  const plinth = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.5, 0.46, 0.82)),
    ctx.materials.darkStonePlinth,
  );
  plinth.position.y = 0.23;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Outer carved rosewood frame
  const frame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.2, 2.55, 0.28)),
    ctx.materials.rosewoodPolished,
  );
  frame.position.y = 0.42 + 1.275;
  frame.castShadow = true;
  group.add(frame);

  // Iridescent abalone inlay panel (front & back offset 2cm so zero Z-fighting)
  const panelGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(2.68, 2.02, 0.05));
  const frontPanel = new THREE.Mesh(panelGeo, ctx.materials.nacreFlameRed);
  frontPanel.position.set(0, 1.7, 0.15);
  group.add(frontPanel);

  const backPanel = new THREE.Mesh(panelGeo, ctx.materials.nacreIridescent);
  backPanel.position.set(0, 1.7, -0.15);
  group.add(backPanel);

  // Gilded crest cap seated cleanly onto the frame
  const topBar = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.55, 0.24, 0.42)),
    ctx.materials.goldLeaf24K,
  );
  topBar.position.y = 3.06;
  group.add(topBar);

  ctx.recordAnchor(`${id}_base`, 'ApproachScreen', gy, gy - embed, 'downward');
  return group;
}

function buildCeremonialObelisk(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const embed = 0.05;
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - embed, z);

  const base = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(1.3, 0.55, 1.3)),
    ctx.materials.darkStonePlinth,
  );
  base.position.y = 0.275;
  base.castShadow = true;
  group.add(base);

  const shaft = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(0.68, 4.1, 0.68)),
    ctx.materials.rosewoodPolished,
  );
  shaft.position.y = 0.5 + 2.05;
  shaft.castShadow = true;
  group.add(shaft);

  // Silver-gold inlaid calligraphy strip on front and back
  const stripGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(0.36, 3.2, 0.04));
  const frontStrip = new THREE.Mesh(stripGeo, ctx.materials.silverHoangKim);
  frontStrip.position.set(0, 2.55, 0.35);
  group.add(frontStrip);

  const backStrip = new THREE.Mesh(stripGeo, ctx.materials.silverHoangKim);
  backStrip.position.set(0, 2.55, -0.35);
  group.add(backStrip);

  // Lotus crown finial seated atop shaft
  const crown = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.54, 0.38, 0.32, 8)),
    ctx.materials.goldLeaf24K,
  );
  crown.position.y = 4.74;
  group.add(crown);

  const orb = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.OctahedronGeometry(0.32, 1)),
    ctx.materials.nacreIridescent,
  );
  orb.position.y = 5.18;
  group.add(orb);

  ctx.recordAnchor(`${id}_base`, 'CeremonialObelisk', gy, gy - embed, 'downward');
  return group;
}

/**
 * Zone 1: Dai Lo Go Trac & Cong Kham Oc Chuon Ngo (Catalog IDs 1..20)
 */
export function buildZone1Avenue(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone1_RosewoodAvenue';

  // ID 7: Polished Rosewood Ceremonial Promenade inlaid with vine scroll
  const pathLength = 31.6;
  const pathWidth = 6.2;
  const pathMesh = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(pathWidth, 0.16, pathLength)),
    ctx.materials.rosewoodInlaidPath,
  );
  pathMesh.position.set(0, 0.04, 39.6);
  pathMesh.receiveShadow = true;
  zoneGroup.add(pathMesh);
  ctx.registry.registerBox(-3.1, 3.1, 23.8, 55.4, 'path', 'zone1_promenade_path');
  ctx.registerCatalogObject(7, pathMesh);

  // Subtle raised pearl inlay border strips flanking the promenade (offset Y +0.025, no Z-fighting)
  const borderGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(0.18, 0.04, pathLength));
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(borderGeo, ctx.materials.nacreIridescent);
    strip.position.set(side * 2.95, 0.135, 39.6);
    zoneGroup.add(strip);
  }

  // IDs 1, 2, 3, 4, 20: Grand Tam Quan Mother-of-Pearl Entrance Gate at z = 33.5
  const gateZ = 33.5;
  const gateBaseY = getTerrainHeight(0, gateZ);
  const gateGroup = new THREE.Group();
  gateGroup.name = 'TamQuan_MotherOfPearl_Gate';
  gateGroup.position.set(0, gateBaseY, gateZ);

  // Two side stone plinth footings (leaving center walkway clear)
  const wingPlinthGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(3.8, 0.34, 2.2));
  const westPlinth = new THREE.Mesh(wingPlinthGeo, ctx.materials.darkStonePlinth);
  westPlinth.position.set(-4.35, 0.12, 0);
  westPlinth.receiveShadow = true;
  gateGroup.add(westPlinth);

  const eastPlinth = new THREE.Mesh(wingPlinthGeo, ctx.materials.darkStonePlinth);
  eastPlinth.position.set(4.35, 0.12, 0);
  eastPlinth.receiveShadow = true;
  gateGroup.add(eastPlinth);

  ctx.registry.registerBox(-6.3, -3.25, gateZ - 1.2, gateZ + 1.2, 'building', 'tamquan_wing_west');
  ctx.registry.registerBox(3.25, 6.3, gateZ - 1.2, gateZ + 1.2, 'building', 'tamquan_wing_east');

  // ID 3: Primary central columns (x = +/-3.45, outside walking path width 6.2)
  const mainColGroup = new THREE.Group();
  const mainColHeight = 6.2;
  for (const sx of [-1, 1]) {
    const col = createTraditionalColumn(ctx, {
      id: `tamquan_main_col_${sx < 0 ? 'w' : 'e'}`,
      x: sx * 3.45,
      z: 0,
      supportY: 0.29,
      height: mainColHeight,
      radius: 0.34,
      shaftMaterial: ctx.materials.rosewoodPolished,
      accentMaterial: ctx.materials.nacreFlameRed,
      stoneMaterial: ctx.materials.darkStonePlinth,
    });
    mainColGroup.add(col);
  }
  gateGroup.add(mainColGroup);
  ctx.registerCatalogObject(3, mainColGroup);

  // ID 4: Outer wing columns (x = +/-5.95)
  const wingColGroup = new THREE.Group();
  const wingColHeight = 4.65;
  for (const sx of [-1, 1]) {
    const col = createTraditionalColumn(ctx, {
      id: `tamquan_wing_col_${sx < 0 ? 'w' : 'e'}`,
      x: sx * 5.95,
      z: 0,
      supportY: 0.29,
      height: wingColHeight,
      radius: 0.28,
      shaftMaterial: ctx.materials.rosewoodPolished,
      accentMaterial: ctx.materials.nacreIridescent,
      stoneMaterial: ctx.materials.darkStonePlinth,
    });
    wingColGroup.add(col);
  }
  gateGroup.add(wingColGroup);
  ctx.registerCatalogObject(4, wingColGroup);

  // Main transverse lintel beams spanning central & side bays
  const mainBeamY = 0.29 + mainColHeight - 0.16;
  const mainBeam = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(7.7, 0.44, 0.72)),
    ctx.materials.rosewoodPolished,
  );
  mainBeam.position.set(0, mainBeamY, 0);
  mainBeam.castShadow = true;
  gateGroup.add(mainBeam);

  // ID 2: Inlaid Lintel Plaque anchored into the underside of the main beam
  const lintelPlaque = new THREE.Group();
  const plaqueFrame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(4.4, 1.05, 0.22)),
    ctx.materials.rosewoodPolished,
  );
  const plaqueY = mainBeamY - 0.68;
  plaqueFrame.position.set(0, plaqueY, 0);
  lintelPlaque.add(plaqueFrame);

  const plaqueInlayF = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.9, 0.72, 0.04)),
    ctx.materials.hoanhPhiPlaque,
  );
  plaqueInlayF.position.set(0, plaqueY, 0.12);
  lintelPlaque.add(plaqueInlayF);

  const plaqueInlayB = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.9, 0.72, 0.04)),
    ctx.materials.hoanhPhiPlaque,
  );
  plaqueInlayB.position.set(0, plaqueY, -0.12);
  lintelPlaque.add(plaqueInlayB);

  gateGroup.add(lintelPlaque);
  ctx.recordAnchor('tamquan_lintel_plaque', 'InlaidLintelPlaque', mainBeamY - 0.22, plaqueY + 0.525, 'upward');
  ctx.registerCatalogObject(2, lintelPlaque);

  // Side beams for west and east wing bays
  const wingBeamY = 0.29 + wingColHeight - 0.15;
  for (const sx of [-1, 1]) {
    const wb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(3.1, 0.36, 0.56)),
      ctx.materials.rosewoodPolished,
    );
    wb.position.set(sx * 4.7, wingBeamY, 0);
    gateGroup.add(wb);

    const wingRoof = createCurvedRoofAssembly(ctx, {
      id: `tamquan_wing_roof_${sx < 0 ? 'w' : 'e'}`,
      width: 3.1,
      depth: 2.0,
      height: 1.45,
      eaveBaseY: wingBeamY + 0.16,
      eaveCurveLift: 0.42,
      overhang: 0.65,
      roofMaterial: ctx.materials.rosewoodPolished,
      ridgeMaterial: ctx.materials.goldLeaf24K,
      trimMaterial: ctx.materials.nacreIridescent,
    });
    wingRoof.position.x = sx * 4.7;
    gateGroup.add(wingRoof);
  }

  // Two-tier central curved pagoda roof for the Tam Quan Gate
  const lowerCentralRoof = createCurvedRoofAssembly(ctx, {
    id: 'tamquan_lower_roof',
    width: 7.4,
    depth: 2.5,
    height: 1.85,
    eaveBaseY: mainBeamY + 0.2,
    eaveCurveLift: 0.62,
    overhang: 0.9,
    roofMaterial: ctx.materials.rosewoodPolished,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.nacreFlameRed,
    includeFinials: false,
  });
  gateGroup.add(lowerCentralRoof);

  // Upper drum story seated solidly on lower roof
  const upperDrum = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(4.6, 1.35, 1.65)),
    ctx.materials.vermilionLacquer,
  );
  upperDrum.position.set(0, mainBeamY + 2.32, 0);
  upperDrum.castShadow = true;
  gateGroup.add(upperDrum);

  const upperRoof = createCurvedRoofAssembly(ctx, {
    id: 'tamquan_upper_roof',
    width: 5.0,
    depth: 2.0,
    height: 1.75,
    eaveBaseY: mainBeamY + 2.95,
    eaveCurveLift: 0.68,
    overhang: 0.85,
    roofMaterial: ctx.materials.vermilionLacquer,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.goldLeaf24K,
    includeFinials: true,
  });
  gateGroup.add(upperRoof);

  // ID 20: Gilded Vermilion Hoanh Phi crest anchored directly onto upperDrum front face
  const gateCrest = new THREE.Group();
  const crestPanel = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.8, 0.84, 0.16)),
    ctx.materials.goldLeaf24K,
  );
  crestPanel.position.set(0, mainBeamY + 2.35, 0.84);
  gateCrest.add(crestPanel);
  const crestCenter = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.5, 0.64, 0.04)),
    ctx.materials.hoanhPhiPlaque,
  );
  crestCenter.position.set(0, mainBeamY + 2.35, 0.93);
  gateCrest.add(crestCenter);
  gateGroup.add(gateCrest);
  ctx.recordAnchor('tamquan_hoanh_phi', 'GateHoanhPhi', mainBeamY + 2.35, mainBeamY + 2.32, 'downward');
  ctx.registerCatalogObject(20, gateCrest);

  zoneGroup.add(gateGroup);
  ctx.registerCatalogObject(1, gateGroup);

  // IDs 5, 6: Flanking ceremonial welcome screens
  const westScreen = buildApproachScreen(ctx, 'screen_approach_west', -9.4, 46.0, 0.42);
  zoneGroup.add(westScreen);
  ctx.registry.registerCircle(-9.4, 46.0, 2.1, 'prop', 'screen_approach_west');
  ctx.registerCatalogObject(5, westScreen);

  const eastScreen = buildApproachScreen(ctx, 'screen_approach_east', 9.4, 46.0, -0.42);
  zoneGroup.add(eastScreen);
  ctx.registry.registerCircle(9.4, 46.0, 2.1, 'prop', 'screen_approach_east');
  ctx.registerCatalogObject(6, eastScreen);

  // IDs 8..13: Six Hexagonal Rosewood Lantern Pillars flanking the avenue
  const lanternConfigs: Array<{ id: number; x: number; z: number; mat: THREE.Material }> = [
    { id: 8, x: -5.1, z: 48.5, mat: ctx.materials.nacreFlameRed },
    { id: 9, x: 5.1, z: 48.5, mat: ctx.materials.nacreFlameRed },
    { id: 10, x: -5.1, z: 41.0, mat: ctx.materials.nacreIridescent },
    { id: 11, x: 5.1, z: 41.0, mat: ctx.materials.nacreIridescent },
    { id: 12, x: -5.1, z: 27.0, mat: ctx.materials.nacreJadeEmerald },
    { id: 13, x: 5.1, z: 27.0, mat: ctx.materials.nacreJadeEmerald },
  ];

  for (const cfg of lanternConfigs) {
    const lantern = buildHexLanternPillar(ctx, `avenue_lantern_${cfg.id}`, cfg.x, cfg.z, cfg.mat);
    zoneGroup.add(lantern);
    ctx.registry.registerCircle(cfg.x, cfg.z, 0.85, 'prop', `avenue_lantern_${cfg.id}`);
    ctx.registerCatalogObject(cfg.id, lantern);
  }

  // IDs 14, 15: Guardian plinths framing the southern spawn threshold
  const guardianPositions: Array<{ id: number; x: number; z: number }> = [
    { id: 14, x: -4.8, z: 54.0 },
    { id: 15, x: 4.8, z: 54.0 },
  ];
  for (const gp of guardianPositions) {
    const gy = getTerrainHeight(gp.x, gp.z);
    const guard = new THREE.Group();
    guard.name = `guardian_plinth_${gp.id}`;
    guard.position.set(gp.x, gy - 0.05, gp.z);

    const base = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(1.3, 0.85, 1.3)),
      ctx.materials.darkStonePlinth,
    );
    base.position.y = 0.425;
    base.castShadow = true;
    guard.add(base);

    const lotus = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.55, 0.45, 0.36, 8)),
      ctx.materials.rosewoodPolished,
    );
    lotus.position.y = 1.02;
    guard.add(lotus);

    const guardianFigure = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.DodecahedronGeometry(0.46, 0)),
      ctx.materials.nacreFlameRed,
    );
    guardianFigure.position.y = 1.56;
    guardianFigure.castShadow = true;
    guard.add(guardianFigure);

    const halo = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TorusGeometry(0.54, 0.06, 8, 18)),
      ctx.materials.goldLeaf24K,
    );
    halo.position.y = 1.62;
    guard.add(halo);

    zoneGroup.add(guard);
    ctx.registry.registerCircle(gp.x, gp.z, 0.95, 'prop', `guardian_plinth_${gp.id}`);
    ctx.recordAnchor(`guardian_${gp.id}`, 'GuardianPlinth', gy, gy - 0.05, 'downward');
    ctx.registerCatalogObject(gp.id, guard);
  }

  // IDs 16, 17: Silver-gold ceremonial obelisks
  const westObelisk = buildCeremonialObelisk(ctx, 'obelisk_west', -9.2, 38.5);
  zoneGroup.add(westObelisk);
  ctx.registry.registerCircle(-9.2, 38.5, 1.05, 'prop', 'obelisk_west');
  ctx.registerCatalogObject(16, westObelisk);

  const eastObelisk = buildCeremonialObelisk(ctx, 'obelisk_east', 9.2, 38.5);
  zoneGroup.add(eastObelisk);
  ctx.registry.registerCircle(9.2, 38.5, 1.05, 'prop', 'obelisk_east');
  ctx.registerCatalogObject(17, eastObelisk);

  // IDs 18, 19: Rosewood lotus fretwork railings along the west & east promenade edge
  const railingDefs: Array<{ id: number; side: number; label: string }> = [
    { id: 18, side: -1, label: 'west' },
    { id: 19, side: 1, label: 'east' },
  ];
  const segments: Array<[number, number]> = [
    [25.2, 31.2],
    [35.8, 52.0],
  ];
  for (const rDef of railingDefs) {
    const railGroup = new THREE.Group();
    railGroup.name = `avenue_railing_${rDef.label}`;
    const rx = rDef.side * 3.55;

    for (const [zStart, zEnd] of segments) {
      const len = zEnd - zStart;
      const midZ = (zStart + zEnd) * 0.5;
      const gy = getTerrainHeight(rx, midZ);

      const topRail = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.18, 0.12, len)),
        ctx.materials.rosewoodPolished,
      );
      topRail.position.set(rx, gy + 0.92, midZ);
      railGroup.add(topRail);

      // Deep canh gian lacquer balustrade body (60% breathing room)
      const lacquerPanel = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.11, 0.36, len - 0.18)),
        ctx.materials.mahoganyDark,
      );
      lacquerPanel.position.set(rx, gy + 0.56, midZ);
      railGroup.add(lacquerPanel);

      // Fine antique gold molding bead along the upper panel edge (30% gilding)
      const goldMolding = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.13, 0.045, len - 0.18)),
        ctx.materials.goldLeaf24K,
      );
      goldMolding.position.set(rx, gy + 0.76, midZ);
      railGroup.add(goldMolding);

      // Restrained slender mother-of-pearl hairline inlay (10% hero accent)
      const inlayBand = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(0.125, 0.085, len - 0.22)),
        ctx.materials.nacreIridescent,
      );
      inlayBand.position.set(rx, gy + 0.56, midZ);
      railGroup.add(inlayBand);

      const postCount = Math.max(2, Math.round(len / 3.0) + 1);
      for (let i = 0; i < postCount; i++) {
        const pz = zStart + (len * i) / (postCount - 1);
        const pgy = getTerrainHeight(rx, pz);
        const post = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(0.24, 1.08, 0.24)),
          ctx.materials.rosewoodPolished,
        );
        post.position.set(rx, pgy - 0.05 + 0.54, pz);
        railGroup.add(post);

        const cap = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.SphereGeometry(0.12, 8, 6)),
          ctx.materials.goldLeaf24K,
        );
        cap.position.set(rx, pgy + 1.08, pz);
        railGroup.add(cap);
      }

      ctx.registry.registerBox(
        rx - 0.22,
        rx + 0.22,
        zStart,
        zEnd,
        'prop',
        `railing_${rDef.label}_${Math.round(zStart)}`,
      );
    }

    zoneGroup.add(railGroup);
    ctx.registerCatalogObject(rDef.id, railGroup);
  }

  parent.add(zoneGroup);

  return {
    update: () => {
      // Static ceremonial avenue; shaders handle iridescence sparkle
    },
  };
}
