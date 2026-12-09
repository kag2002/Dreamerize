import * as THREE from 'three';
import type { InkWashSharedUniforms } from './shaders';
import { attachInkBrushOutlines, createInkWaterfallMaterial, createInkWashObjectMaterial } from './shaders';
import type { InkWashTextureBundle } from './textures';
import {
  EAST_BRIDGE_CENTER,
  WATER_LEVEL,
  ZIGZAG_BRIDGE_ANCHOR,
  getBaseTerrainHeight,
} from './terrain';

export interface InkWashArtworksResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Generates an upturned octagonal/polygonal curved roof tier (mái đao cong vểnh).
 */
function createCurvedPolyRoofGeometry(
  sides: number,
  innerRadius: number,
  outerRadius: number,
  height: number,
  upturnLift: number,
  radialSteps = 8,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let rStep = 0; rStep <= radialSteps; rStep++) {
    const t = rStep / radialSteps;
    const r = THREE.MathUtils.lerp(innerRadius, outerRadius, t);
    const droop = height * Math.pow(Math.max(0, 1.0 - t), 1.45);
    const eaveFlare = upturnLift * Math.pow(Math.max(0, t - 0.55) / 0.45, 2.2);

    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const cornerFactor = 1.0 + 0.14 * Math.pow(t, 2.0);
      positions.push(Math.cos(a) * r * cornerFactor, droop + eaveFlare, Math.sin(a) * r * cornerFactor);
      uvs.push(s / sides, t);
    }
  }

  const stride = sides + 1;
  for (let rStep = 0; rStep < radialSteps; rStep++) {
    for (let s = 0; s < sides; s++) {
      const a = rStep * stride + s;
      const b = a + 1;
      const c = (rStep + 1) * stride + s;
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

function createUpturnedGableRoof(width: number, depth: number, height: number, flare: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 12, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = Math.min(1, Math.abs(x) / hw);
    const nz = Math.min(1, Math.abs(z) / hd);
    const ridgeY = height * Math.pow(Math.max(0, 1.0 - nz), 1.5);
    const cornerLift = flare * Math.pow(nx, 2.1) * Math.pow(nz, 1.5);
    pos.setY(i, ridgeY + cornerLift);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the massive expanded collection of monumental East Asian ink-wash artworks & architectural complexes
 * across all 6 districts of the 480m × 480m sanctuary.
 */
export function buildInkWashArtworks(
  uniforms: InkWashSharedUniforms,
  textures: InkWashTextureBundle,
): InkWashArtworksResult {
  const group = new THREE.Group();
  group.name = 'InkWashMonumentalArtworksGroup';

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
    uvRepeat: [5, 2.5],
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
    baseColor: '#d0cabd',
    outlineStrength: 0.72,
    customMap: textures.stoneWashInk,
    mapWeight: 0.62,
    uvRepeat: [2, 2],
    hatchStrength: 0.32,
  });
  const darkRockMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#363b42',
    outlineStrength: 0.88,
    customMap: textures.stoneWashInk,
    mapWeight: 0.55,
    uvRepeat: [2, 2],
    hatchStrength: 0.48,
  });
  const vermilionGlowMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c8231c',
    accentColor: '#c8231c',
    accentMix: 0.88,
    outlineStrength: 0.42,
    emissiveColor: '#c8231c',
    emissiveStrength: 0.52,
  });
  const sealStoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#ffffff',
    accentColor: '#c8231c',
    accentMix: 0.14,
    outlineStrength: 0.35,
    emissiveColor: '#c8231c',
    emissiveStrength: 0.42,
    customMap: textures.vermilionSeal,
    mapWeight: 0.92,
  });

  const scratchObj = new THREE.Object3D();
  const swayingScrolls: THREE.Group[] = [];

  // =========================================================================
  // 1. BẢO THÁP MẶC VÂN — 7-Tiered Octagonal Ink-Cloud Pagoda (0, y, -155)
  // =========================================================================
  const pagodaGroup = new THREE.Group();
  pagodaGroup.name = 'BaoThapMacVanPagoda';
  const pagY = getBaseTerrainHeight(0, -155);
  pagodaGroup.position.set(0, pagY, -155);

  // Two-tier grand octagonal stone terrace for ceremonial gatherings
  const pagBase1 = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 14.8, 0.72, 8), carvedStoneMat);
  pagBase1.position.y = 0.36;
  pagodaGroup.add(pagBase1);
  const pagBase2 = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 12.1, 0.65, 8), paleStoneMat);
  pagBase2.position.y = 1.02;
  pagodaGroup.add(pagBase2);

  // Southern ceremonial stone staircase
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.6 - s * 0.25, 0.26, 0.65), carvedStoneMat);
    step.position.set(0, 0.14 + s * 0.25, 13.8 - s * 0.58);
    pagodaGroup.add(step);
  }

  // 7 Diminishing Octagonal Stories with Sweeping Upturned Eaves
  let currentY = 1.35;
  for (let tier = 0; tier < 7; tier++) {
    const shrink = Math.pow(0.875, tier);
    const coreR = 7.4 * shrink;
    const roofR = 10.6 * shrink;
    const storyH = 4.2 * Math.pow(0.94, tier);

    // Recessed pale plaster core + 8 dark timber corner columns
    const core = new THREE.Mesh(new THREE.CylinderGeometry(coreR * 0.94, coreR, storyH, 8), paleStoneMat);
    core.position.y = currentY + storyH * 0.5;
    pagodaGroup.add(core);

    const colGeo = new THREE.CylinderGeometry(0.2 * shrink, 0.24 * shrink, storyH, 6);
    for (let c = 0; c < 8; c++) {
      const a = (c / 8) * Math.PI * 2;
      const col = new THREE.Mesh(colGeo, darkTimberMat);
      col.position.set(Math.cos(a) * (coreR + 0.15), currentY + storyH * 0.5, Math.sin(a) * (coreR + 0.15));
      pagodaGroup.add(col);
    }

    // Sweeping concave upturned octagonal roof
    const roofGeo = createCurvedPolyRoofGeometry(8, coreR * 0.68, roofR, 1.95 * shrink, 0.82 * shrink, 7);
    const roof = new THREE.Mesh(roofGeo, deepInkRoofMat);
    roof.position.y = currentY + storyH - 0.15;
    pagodaGroup.add(roof);

    // Subtle glowing vermilion eave lanterns on odd tiers
    if (tier % 2 === 0) {
      const lanternGeo = new THREE.SphereGeometry(0.24 * shrink, 8, 8);
      for (let c = 0; c < 8; c += 2) {
        const a = (c / 8) * Math.PI * 2;
        const lMesh = new THREE.Mesh(lanternGeo, vermilionGlowMat);
        lMesh.position.set(
          Math.cos(a) * roofR * 1.06,
          currentY + storyH + 0.15 * shrink,
          Math.sin(a) * roofR * 1.06,
        );
        pagodaGroup.add(lMesh);
      }
    }

    currentY += storyH + 0.45 * shrink;
  }

  // Pagoda finial spire (Bảo Đỉnh)
  const pagSpirePts = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.95, 0.18),
    new THREE.Vector2(0.55, 0.72),
    new THREE.Vector2(0.72, 1.38),
    new THREE.Vector2(0.32, 2.2),
    new THREE.Vector2(0.45, 2.95),
    new THREE.Vector2(0.08, 4.4),
    new THREE.Vector2(0.005, 5.1),
  ];
  const pagSpire = new THREE.Mesh(new THREE.LatheGeometry(pagSpirePts, 10), deepInkRoofMat);
  pagSpire.position.y = currentY + 0.35;
  pagodaGroup.add(pagSpire);
  group.add(pagodaGroup);

  // =========================================================================
  // 2. ĐẠI LỘ CUỘN TRANH SỐNG — 12 Giant Hanging Masterwork Ink Scrolls
  // =========================================================================
  const scrollGalleryGroup = new THREE.Group();
  scrollGalleryGroup.name = 'LivingScrollGalleryBoulevard';

  const scrollFrameRoofGeo = createUpturnedGableRoof(5.6, 2.1, 0.95, 0.38);
  const scrollPillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 7.2, 8);
  const scrollRollerGeo = new THREE.CylinderGeometry(0.14, 0.14, 4.35, 8);
  scrollRollerGeo.rotateZ(Math.PI / 2);
  const scrollCanvasGeo = new THREE.PlaneGeometry(3.85, 5.45);

  const paintingMaterials = textures.scrollPaintings.map((tex) =>
    createInkWashObjectMaterial(uniforms, {
      baseColor: '#ffffff',
      outlineStrength: 0.3,
      customMap: tex,
      mapWeight: 0.96,
      doubleSide: true,
    }),
  );

  for (let i = 0; i < 6; i++) {
    const zPos = -70 - i * 11.5;
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 0 ? -1 : 1;
      const xPos = side * 14.5;
      const gy = getBaseTerrainHeight(xPos, zPos);

      const frame = new THREE.Group();
      frame.position.set(xPos, gy, zPos);
      // Angle gently inward facing the wide grand boulevard
      frame.rotation.y = side < 0 ? Math.PI * 0.42 : -Math.PI * 0.42;

      // Stone plinth + twin timber pillars + curved timber gallery roof
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.46, 1.3), carvedStoneMat);
      plinth.position.y = 0.22;
      frame.add(plinth);

      for (const px of [-2.25, 2.25]) {
        const pillar = new THREE.Mesh(scrollPillarGeo, darkTimberMat);
        pillar.position.set(px, 3.8, 0);
        frame.add(pillar);
      }

      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.28, 0.34), darkTimberMat);
      crossBeam.position.y = 7.18;
      frame.add(crossBeam);

      const roof = new THREE.Mesh(scrollFrameRoofGeo, deepInkRoofMat);
      roof.position.y = 7.34;
      frame.add(roof);

      // Hanging masterwork scroll pivot (sways softly in mountain breeze)
      const scrollPivot = new THREE.Group();
      scrollPivot.position.set(0, 6.82, 0);

      const topRoller = new THREE.Mesh(scrollRollerGeo, darkTimberMat);
      scrollPivot.add(topRoller);

      const paintingMat = paintingMaterials[(i * 2 + sideIdx) % paintingMaterials.length];
      const canvasMesh = new THREE.Mesh(scrollCanvasGeo, paintingMat);
      canvasMesh.position.y = -2.85;
      scrollPivot.add(canvasMesh);

      const botRoller = new THREE.Mesh(scrollRollerGeo, darkTimberMat);
      botRoller.position.y = -5.68;
      scrollPivot.add(botRoller);

      // Vermilion lacquer roller endcaps
      for (const ex of [-2.22, 2.22]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 8), vermilionGlowMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(ex, -5.68, 0);
        scrollPivot.add(cap);
      }

      frame.add(scrollPivot);
      swayingScrolls.push(scrollPivot);
      scrollGalleryGroup.add(frame);
    }
  }
  group.add(scrollGalleryGroup);

  // =========================================================================
  // 3. BI LÂM (Calligraphy Stele Forest) & ẤN NGỌC SƠN THỦY (Giant 9m Seal)
  // =========================================================================
  const steleForestGroup = new THREE.Group();
  steleForestGroup.name = 'BiLamSteleForest';
  const biX = 118;
  const biZ = 22;
  const biY = getBaseTerrainHeight(biX, biZ);
  steleForestGroup.position.set(biX, biY, biZ);

  // Central Giant 9m Carved Vermilion Seal Monument (Ấn Ngọc Sơn Thủy)
  const altar1 = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 0.55, 8), carvedStoneMat);
  altar1.position.y = 0.27;
  steleForestGroup.add(altar1);
  const altar2 = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.85, 8), paleStoneMat);
  altar2.position.y = 0.95;
  steleForestGroup.add(altar2);

  const giantSealBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.4, 4.4), sealStoneMat);
  giantSealBody.position.y = 3.55;
  steleForestGroup.add(giantSealBody);

  // Sculpted stone arch handle atop the colossal seal (Quai Ấn Mây Rồng)
  const sealHandle = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.42, 10, 22, Math.PI),
    darkRockMat,
  );
  sealHandle.position.y = 5.72;
  steleForestGroup.add(sealHandle);

  // 18 Monumental Engraved Calligraphy Steles arranged in twin ceremonial wings
  const steleMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#ffffff',
    outlineStrength: 0.72,
    customMap: textures.steleCalligraphy,
    mapWeight: 0.92,
  });
  const steleSlabGeo = new THREE.BoxGeometry(1.65, 3.85, 0.42);
  const steleBaseGeo = new THREE.BoxGeometry(2.25, 0.65, 1.05);
  const steleCapGeo = createUpturnedGableRoof(2.55, 1.3, 0.65, 0.25);

  const steleSlabs = new THREE.InstancedMesh(steleSlabGeo, steleMat, 18);
  const steleBases = new THREE.InstancedMesh(steleBaseGeo, carvedStoneMat, 18);
  const steleCaps = new THREE.InstancedMesh(steleCapGeo, deepInkRoofMat, 18);

  let sIdx = 0;
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 8 : 10;
    const rad = ring === 0 ? 15.5 : 23.5;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + ring * 0.31;
      const sx = Math.cos(a) * rad;
      const sz = Math.sin(a) * rad;
      const yaw = Math.atan2(-sx, -sz);

      scratchObj.position.set(sx, 0.32, sz);
      scratchObj.rotation.set(0, yaw, 0);
      scratchObj.scale.set(1, 1, 1);
      scratchObj.updateMatrix();
      steleBases.setMatrixAt(sIdx, scratchObj.matrix);

      scratchObj.position.set(sx, 2.55, sz);
      scratchObj.updateMatrix();
      steleSlabs.setMatrixAt(sIdx, scratchObj.matrix);

      scratchObj.position.set(sx, 4.46, sz);
      scratchObj.updateMatrix();
      steleCaps.setMatrixAt(sIdx, scratchObj.matrix);

      sIdx++;
    }
  }
  steleBases.instanceMatrix.needsUpdate = true;
  steleSlabs.instanceMatrix.needsUpdate = true;
  steleCaps.instanceMatrix.needsUpdate = true;
  steleBases.computeBoundingSphere();
  steleSlabs.computeBoundingSphere();
  steleCaps.computeBoundingSphere();
  steleForestGroup.add(steleBases, steleSlabs, steleCaps);
  group.add(steleForestGroup);

  // =========================================================================
  // 4. ĐÀI CẦM CỔ & THÁC MỰC TRẮNG — Guqin Terrace & 36m Animated Waterfall
  // =========================================================================
  const waterfallGroup = new THREE.Group();
  waterfallGroup.name = 'GuqinTerraceAndWaterfall';

  // Guqin Circular Amphitheater Terrace at (142, y, -92)
  const gqX = 142;
  const gqZ = -92;
  const gqY = getBaseTerrainHeight(gqX, gqZ);
  const guqinStage = new THREE.Group();
  guqinStage.position.set(gqX, gqY, gqZ);

  const stageTier1 = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.0, 0.55, 24), carvedStoneMat);
  stageTier1.position.y = 0.27;
  guqinStage.add(stageTier1);
  const stageTier2 = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.45, 20), paleStoneMat);
  stageTier2.position.y = 0.72;
  guqinStage.add(stageTier2);

  // Ceremonial Stone Altar & Sculpted Guqin (Cổ Cầm)
  const qinAltar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 1.05), carvedStoneMat);
  qinAltar.position.y = 1.4;
  guqinStage.add(qinAltar);
  const qinBody = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.44), darkTimberMat);
  qinBody.position.y = 1.94;
  guqinStage.add(qinBody);
  const qinAccent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.46), vermilionGlowMat);
  qinAccent.position.set(-0.92, 1.95, 0);
  guqinStage.add(qinAccent);

  // 8 Slender perimeter timber columns & open circular canopy framing the waterfall view
  const canopyRing = new THREE.Mesh(new THREE.TorusGeometry(8.0, 0.22, 8, 24), darkTimberMat);
  canopyRing.rotation.x = Math.PI / 2;
  canopyRing.position.y = 5.4;
  guqinStage.add(canopyRing);
  const gqRoof = new THREE.Mesh(createCurvedPolyRoofGeometry(12, 3.2, 9.6, 1.85, 0.6, 7), deepInkRoofMat);
  gqRoof.position.y = 5.35;
  guqinStage.add(gqRoof);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.6, 8), darkTimberMat);
    c.position.set(Math.cos(a) * 8.0, 3.15, Math.sin(a) * 8.0);
    guqinStage.add(c);
  }
  waterfallGroup.add(guqinStage);

  // 36m Cascading White-Ink Waterfall pouring off the sheer cliff at (174, y, -104)
  const waterfallMat = createInkWaterfallMaterial(uniforms, textures.waterfallFlow);
  const waterfallGeo = new THREE.PlaneGeometry(13.5, 36.0, 8, 16);
  const wfPos = waterfallGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wfPos.count; i++) {
    const vy = wfPos.getY(i);
    const t = (vy + 18.0) / 36.0; // 0 at bottom, 1 at crest
    // Graceful parabolic free-fall curve projecting slightly outward from cliff
    wfPos.setZ(i, Math.sin(t * Math.PI * 0.85) * 2.4);
  }
  waterfallGeo.computeVertexNormals();
  const waterfallMesh = new THREE.Mesh(waterfallGeo, waterfallMat);
  waterfallMesh.name = 'ThacMucTrangWaterfall';
  waterfallMesh.position.set(171.0, 17.5, -102.0);
  waterfallMesh.rotation.y = -1.25;
  waterfallMesh.renderOrder = 3;
  waterfallGroup.add(waterfallMesh);

  // Billowing waterfall base mist puffs
  const mistMat = new THREE.MeshBasicMaterial({
    map: textures.inkCloud,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let m = 0; m < 4; m++) {
    const puff = new THREE.Mesh(new THREE.PlaneGeometry(16 + m * 3, 7 + m * 1.2), mistMat);
    puff.position.set(166.5 + (m - 1.5) * 2.4, 2.4 + m * 0.6, -100.5 + (m - 1.5) * 2.6);
    puff.rotation.y = -1.1 + m * 0.25;
    puff.renderOrder = 4;
    waterfallGroup.add(puff);
  }
  group.add(waterfallGroup);

  // =========================================================================
  // 5. TĨNH VIỆN THIỀN ĐÁ — Monumental Karesansui Zen Rock Garden (-128, y, -42)
  // =========================================================================
  const zenGroup = new THREE.Group();
  zenGroup.name = 'ZenKaresansuiGarden';
  const zx = -128;
  const zz = -42;
  const zy = getBaseTerrainHeight(zx, zz);
  zenGroup.position.set(zx, zy, zz);

  textures.zenRakedSand.repeat.set(9, 7);
  const sandMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#ffffff',
    outlineStrength: 0.25,
    customMap: textures.zenRakedSand,
    mapWeight: 0.9,
  });
  const sandBed = new THREE.Mesh(new THREE.BoxGeometry(58.0, 0.28, 42.0), sandMat);
  sandBed.position.y = 0.16;
  zenGroup.add(sandBed);

  // Beveled dark stone garden perimeter curb
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(59.4, 0.56, 0.8), darkTimberMat);
  curbN.position.set(0, 0.3, -21.2);
  const curbS = curbN.clone();
  curbS.position.z = 21.2;
  const curbE = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.56, 43.2), darkTimberMat);
  curbE.position.set(29.3, 0.3, 0);
  const curbW = curbE.clone();
  curbW.position.x = -29.3;
  zenGroup.add(curbN, curbS, curbE, curbW);

  // 7 Sculpted Taihu Scholar Rock Compositions (Đá Thái Hồ) + Concentric Ink Ripple Rings
  const taihuSpecs = [
    { x: -14, z: -6, s: 3.4 },
    { x: -9.5, z: -8.5, s: 2.0 },
    { x: 4, z: 3, s: 4.1 },
    { x: 9.2, z: 6.5, s: 2.3 },
    { x: 16, z: -7, s: 3.1 },
    { x: -16, z: 10, s: 2.4 },
    { x: -2, z: -11, s: 2.2 },
  ];
  const rockCoreGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rippleRingGeo = new THREE.RingGeometry(1.0, 1.12, 32);
  rippleRingGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < taihuSpecs.length; i++) {
    const r = taihuSpecs[i];
    const cluster = new THREE.Group();
    cluster.position.set(r.x, 0.3, r.z);

    // Tall craggy vertical Taihu scholar monolith + companion stones
    const mainStone = new THREE.Mesh(rockCoreGeo, darkRockMat);
    mainStone.scale.set(r.s * 0.58, r.s * 1.45, r.s * 0.52);
    mainStone.position.y = r.s * 1.05;
    mainStone.rotation.set(0.18, i * 1.1, -0.14);
    cluster.add(mainStone);

    const subStone = new THREE.Mesh(rockCoreGeo, carvedStoneMat);
    subStone.scale.set(r.s * 0.45, r.s * 0.72, r.s * 0.48);
    subStone.position.set(r.s * 0.48, r.s * 0.45, r.s * 0.22);
    subStone.rotation.set(-0.2, i * 0.7, 0.25);
    cluster.add(subStone);

    // Concentric raked ink sand rings around each scholar stone
    for (let ring = 1; ring <= 3; ring++) {
      const ringMesh = new THREE.Mesh(rippleRingGeo, carvedStoneMat);
      ringMesh.scale.setScalar(r.s * 0.95 + ring * 1.15);
      ringMesh.position.y = 0.04;
      cluster.add(ringMesh);
    }

    zenGroup.add(cluster);
  }

  // Covered Timber Viewing Corridor (Hành Lang Thưởng Ngoạn) along North edge of Zen Garden
  const corridorLen = 44.0;
  const corrDeck = new THREE.Mesh(new THREE.BoxGeometry(corridorLen, 0.42, 4.4), darkTimberMat);
  corrDeck.position.set(0, 0.45, -24.4);
  zenGroup.add(corrDeck);
  const corrRoof = new THREE.Mesh(createUpturnedGableRoof(corridorLen + 3.0, 6.0, 1.35, 0.42), deepInkRoofMat);
  corrRoof.position.set(0, 4.15, -24.4);
  zenGroup.add(corrRoof);
  for (let p = 0; p <= 8; p++) {
    const px = -corridorLen * 0.48 + (p / 8) * corridorLen * 0.96;
    for (const pz of [-22.6, -26.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 7), darkTimberMat);
      col.position.set(px, 2.38, pz);
      zenGroup.add(col);
    }
  }
  group.add(zenGroup);

  // =========================================================================
  // 6. CẦU ĐÁ NGŨ KHỔNG — Five-Arch Imperial Stone Bridge (88, 0, -58)
  // =========================================================================
  const eastBridgeGroup = new THREE.Group();
  eastBridgeGroup.name = 'FiveArchStoneBridge';
  eastBridgeGroup.position.set(EAST_BRIDGE_CENTER.x, 0, EAST_BRIDGE_CENTER.z);

  const ebHalfLen = EAST_BRIDGE_CENTER.spanHalf;
  const ebHalfW = EAST_BRIDGE_CENTER.halfWidth;
  const ebDeckY = EAST_BRIDGE_CENTER.deckY;

  // Curved bridge deck segments + stone parapet balustrades
  const segCount = 24;
  const segLen = (ebHalfLen * 2) / segCount;
  for (let i = 0; i < segCount; i++) {
    const t = (i + 0.5) / segCount;
    const z = THREE.MathUtils.lerp(-ebHalfLen, ebHalfLen, t);
    const u = z / ebHalfLen;
    const y = 1.95 + (1.0 - u * u) * (ebDeckY - 1.95);
    const slope = Math.atan2(-(2 * u * (ebDeckY - 1.95)) / ebHalfLen, 1);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(ebHalfW * 2, 0.42, segLen + 0.14), paleStoneMat);
    slab.position.set(0, y - 0.16, z);
    slab.rotation.x = -slope;
    eastBridgeGroup.add(slab);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, segLen + 0.1), carvedStoneMat);
      wall.position.set(side * (ebHalfW - 0.18), y + 0.44, z);
      wall.rotation.x = -slope;
      eastBridgeGroup.add(wall);
    }
  }

  // 5 Arched stone piers descending cleanly into riverbed + 12 Vermilion Lantern Posts
  const archCount = 5;
  const archSpan = (ebHalfLen * 2) / archCount;
  const pierGeo = new THREE.CylinderGeometry(0.75, 0.95, 5.2, 8);
  const archTorusGeo = new THREE.TorusGeometry(archSpan * 0.46, 0.36, 8, 18, Math.PI);
  archTorusGeo.rotateY(Math.PI / 2);

  for (let a = 0; a <= archCount; a++) {
    const pz = -ebHalfLen + a * archSpan;
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, carvedStoneMat);
      pier.position.set(side * (ebHalfW - 0.8), 0.15, pz);
      eastBridgeGroup.add(pier);

      // Lantern post atop bridge parapet
      const u = pz / ebHalfLen;
      const postY = 1.95 + (1.0 - u * u) * (ebDeckY - 1.95);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.55, 6), carvedStoneMat);
      post.position.set(side * (ebHalfW - 0.18), postY + 0.78, pz);
      eastBridgeGroup.add(post);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), vermilionGlowMat);
      orb.position.set(side * (ebHalfW - 0.18), postY + 1.66, pz);
      eastBridgeGroup.add(orb);
    }

    if (a < archCount) {
      const midZ = pz + archSpan * 0.5;
      for (const side of [-1, 1]) {
        const archRing = new THREE.Mesh(archTorusGeo, carvedStoneMat);
        archRing.position.set(side * (ebHalfW - 0.38), -0.45, midZ);
        eastBridgeGroup.add(archRing);
      }
    }
  }
  group.add(eastBridgeGroup);

  // =========================================================================
  // 7. CẦU CỬU KHÚC ĐỎ SON — Nine-Turn Zigzag Bridge over Northern Lotus Pond
  // =========================================================================
  const zigzagGroup = new THREE.Group();
  zigzagGroup.name = 'NineTurnZigzagBridge';
  zigzagGroup.position.set(ZIGZAG_BRIDGE_ANCHOR.x, WATER_LEVEL, ZIGZAG_BRIDGE_ANCHOR.z);

  const zzNodes: Array<[number, number]> = [
    [-20, 4],
    [-14, -4],
    [-8, 5],
    [-2, -5],
    [4, 4],
    [10, -5],
    [16, 4],
    [22, -2],
  ];
  const zzPilingGeo = new THREE.CylinderGeometry(0.14, 0.18, 2.8, 6);
  const zzLanternGeo = new THREE.SphereGeometry(0.22, 8, 8);

  for (let i = 0; i < zzNodes.length - 1; i++) {
    const [x0, z0] = zzNodes[i];
    const [x1, z1] = zzNodes[i + 1];
    const segLength = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, segLength + 0.4), darkTimberMat);
    deck.position.set(midX, 0.78, midZ);
    deck.rotation.y = yaw;
    zigzagGroup.add(deck);

    // Low ink rails & vermilion corner lantern at every zigzag bend
    for (const side of [-1.18, 1.18]) {
      const rx = midX + Math.cos(yaw) * side;
      const rz = midZ - Math.sin(yaw) * side;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, segLength), darkTimberMat);
      rail.position.set(rx, 1.52, rz);
      rail.rotation.y = yaw;
      zigzagGroup.add(rail);
    }

    const piling = new THREE.Mesh(zzPilingGeo, darkTimberMat);
    piling.position.set(x0, -0.55, z0);
    zigzagGroup.add(piling);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), darkTimberMat);
    post.position.set(x0, 1.45, z0);
    zigzagGroup.add(post);

    const glow = new THREE.Mesh(zzLanternGeo, vermilionGlowMat);
    glow.position.set(x0, 2.24, z0);
    zigzagGroup.add(glow);
  }
  group.add(zigzagGroup);

  // =========================================================================
  // 8. QUẢNG TRƯỜNG NGHÊNH PHONG — Grand 10,000-Person Gathering Plaza (0, y, 145)
  // =========================================================================
  const plazaGroup = new THREE.Group();
  plazaGroup.name = 'GrandWelcomePlaza';
  const plY = getBaseTerrainHeight(0, 145);
  plazaGroup.position.set(0, plY, 145);

  const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(33.5, 34.8, 0.42, 40), paleStoneMat);
  outerRing.position.y = 0.21;
  plazaGroup.add(outerRing);

  const innerMedallion = new THREE.Mesh(new THREE.CylinderGeometry(16.0, 16.4, 0.48, 32), carvedStoneMat);
  innerMedallion.position.y = 0.24;
  plazaGroup.add(innerMedallion);

  const centerSealDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.52, 24), sealStoneMat);
  centerSealDisc.position.y = 0.26;
  plazaGroup.add(centerSealDisc);

  // 16 Ceremonial Vermilion Lantern Standards ringing the vast circular plaza
  const standardShaftGeo = new THREE.CylinderGeometry(0.18, 0.26, 6.2, 8);
  const standardCapGeo = createCurvedPolyRoofGeometry(4, 0.2, 1.25, 0.65, 0.28, 5);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const lx = Math.cos(a) * 31.0;
    const lz = Math.sin(a) * 31.0;

    const shaft = new THREE.Mesh(standardShaftGeo, darkTimberMat);
    shaft.position.set(lx, 3.3, lz);
    plazaGroup.add(shaft);

    const cap = new THREE.Mesh(standardCapGeo, deepInkRoofMat);
    cap.position.set(lx, 6.35, lz);
    plazaGroup.add(cap);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), vermilionGlowMat);
    lantern.scale.set(0.85, 1.25, 0.85);
    lantern.position.set(lx, 5.72, lz);
    plazaGroup.add(lantern);
  }
  group.add(plazaGroup);

  // =========================================================================
  // 9. TRÀ THẤT TRÚC LÂM (Bamboo Tea Pavilion) & TƯỢNG SONG HẠC THIÊN NIÊN
  // =========================================================================
  const teaGroup = new THREE.Group();
  teaGroup.name = 'TraThatTrucLamTeaPavilion';
  const tx = -134;
  const tz = 68;
  const ty = getBaseTerrainHeight(tx, tz);
  teaGroup.position.set(tx, ty, tz);

  const teaBase = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.68, 10.4), carvedStoneMat);
  teaBase.position.y = 0.34;
  teaGroup.add(teaBase);
  for (const cx of [-4.1, 4.1]) {
    for (const cz of [-4.1, 4.1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 4.2, 8), darkTimberMat);
      col.position.set(cx, 2.75, cz);
      teaGroup.add(col);
    }
  }
  const teaRoof = new THREE.Mesh(createCurvedPolyRoofGeometry(4, 0.2, 8.8, 2.5, 0.9, 8), deepInkRoofMat);
  teaRoof.rotation.y = Math.PI / 4;
  teaRoof.position.y = 4.78;
  teaGroup.add(teaRoof);
  const teaLantern = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), vermilionGlowMat);
  teaLantern.position.y = 4.2;
  teaGroup.add(teaLantern);
  group.add(teaGroup);

  // Monumental Twin Ink-Crane Sculptures at Western Overlook (-108, y, -135)
  const monumentGroup = new THREE.Group();
  monumentGroup.name = 'TwinCraneMonument';
  const mx = -108;
  const mz = -135;
  const my = getBaseTerrainHeight(mx, mz);
  monumentGroup.position.set(mx, my, mz);

  const monPlinth = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.6, 0.9, 12), carvedStoneMat);
  monPlinth.position.y = 0.45;
  monumentGroup.add(monPlinth);

  const buildMonumentCrane = (offsetX: number, rotY: number, scale: number) => {
    const cg = new THREE.Group();
    cg.position.set(offsetX, 0.9, 0);
    cg.rotation.y = rotY;
    cg.scale.setScalar(scale);

    // Tall slender legs
    for (const lx of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), darkRockMat);
      leg.position.set(lx, 1.6, 0);
      cg.add(leg);
    }
    // Sculpted arched crane torso & wings swept upward in ceremonial salute
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), paleStoneMat);
    torso.scale.set(0.85, 0.8, 1.65);
    torso.position.set(0, 3.4, 0.1);
    cg.add(torso);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.7, 0.95),
      new THREE.Vector3(0, 5.1, 1.45),
      new THREE.Vector3(0, 6.45, 0.9),
      new THREE.Vector3(0, 6.95, 1.35),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.18, 7, false), paleStoneMat);
    cg.add(neck);

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), vermilionGlowMat);
    crown.position.set(0, 7.18, 1.32);
    cg.add(crown);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.88, 6), darkRockMat);
    beak.rotation.x = Math.PI * 0.42;
    beak.position.set(0, 6.92, 1.88);
    cg.add(beak);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.35), darkRockMat);
      wing.position.set(side * 1.45, 4.35, -0.2);
      wing.rotation.set(-0.22, side * -0.25, side * 0.58);
      cg.add(wing);
    }
    return cg;
  };

  monumentGroup.add(buildMonumentCrane(-3.2, 0.48, 1.15));
  monumentGroup.add(buildMonumentCrane(3.4, -0.56, 0.96));
  group.add(monumentGroup);

  // Attach hand-inked calligraphic outlines across Pagoda, Five-Arch Bridge, Scroll Frames, Seal & Cranes
  attachInkBrushOutlines(group, uniforms, { thickness: 0.95, inkHex: '#121316', maxMeshes: 420 });

  // =========================================================================
  // Zero-allocation per-frame animation update
  // =========================================================================
  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < swayingScrolls.length; i++) {
      swayingScrolls[i].rotation.x = Math.sin(elapsed * 0.95 + i * 0.72) * 0.045;
    }
    sealStoneMat.uniforms.uEmissiveStrength.value = 0.36 + Math.sin(elapsed * 1.4) * 0.1;
  };

  return { group, update };
}
