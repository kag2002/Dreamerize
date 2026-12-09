import * as THREE from 'three';
import {
  createBrazierBouncePoolMaterial,
  createBrazierEmberSparksMaterial,
  createGoldenBrazierFlameMaterial
} from '../../../shaders/paradiseShader';
import {
  applyBoxPlanarUVs,
  getParadiseHeight,
  mergeNormalizedParts,
  normalizeForMerge,
  ParadiseScene,
  pseudoRand
} from '../ParadiseScene';

export function buildMarbleBalustradesAndArches(this: ParadiseScene): void {
    const marbleMat = this.carraraMarbleMaterial!;
    const goldMat = this.polishedGoldMaterial!;
    const bronzeMat = this.gildedBronzeMaterial!;

    const marbleParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const bronzeParts: THREE.BufferGeometry[] = [];
    const brazierFlameTransforms: Array<{ x: number; y: number; z: number; scale: number }> = [];
    const outerLanternPositions: Array<{ x: number; y: number; z: number }> = [];
    const pavilionWaterDiscs: Array<{ x: number; y: number; z: number; r: number }> = [];

    const addMarbleBrazier = (bx: number, bz: number, scale = 1.0, yOverride?: number) => {
      const by = yOverride !== undefined ? yOverride : getParadiseHeight(bx, bz);
      const bStep = applyBoxPlanarUVs(new THREE.BoxGeometry(0.84 * scale, 0.14 * scale, 0.84 * scale), 0.72);
      bStep.translate(bx, by + 0.07 * scale, bz);
      marbleParts.push(normalizeForMerge(bStep));

      const ped = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.24 * scale, 0.32 * scale, 0.88 * scale, 48), 0.72);
      ped.translate(bx, by + 0.58 * scale, bz);
      marbleParts.push(normalizeForMerge(ped));

      const cap = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.36 * scale, 0.25 * scale, 0.14 * scale, 48), 0.72);
      cap.translate(bx, by + 1.09 * scale, bz);
      marbleParts.push(normalizeForMerge(cap));

      const bowlProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24 * scale, 0.0),
        new THREE.Vector2(0.18 * scale, 0.08 * scale),
        new THREE.Vector2(0.42 * scale, 0.26 * scale),
        new THREE.Vector2(0.48 * scale, 0.34 * scale),
        new THREE.Vector2(0.40 * scale, 0.36 * scale),
        new THREE.Vector2(0.32 * scale, 0.22 * scale),
        new THREE.Vector2(0.0, 0.20 * scale)
      ];
      const bowl = new THREE.LatheGeometry(bowlProfile, 48);
      bowl.translate(bx, by + 1.16 * scale, bz);
      bronzeParts.push(normalizeForMerge(bowl));

      const rimRing = new THREE.TorusGeometry(0.45 * scale, 0.028 * scale, 10, 48);
      rimRing.rotateX(Math.PI / 2);
      rimRing.translate(bx, by + 1.50 * scale, bz);
      bronzeParts.push(normalizeForMerge(rimRing));

      brazierFlameTransforms.push({ x: bx, y: by + 1.46 * scale, z: bz, scale });
    };

    const addPavilionHarpInterior = (px: number, py: number, pz: number) => {
      const dais = applyBoxPlanarUVs(new THREE.CylinderGeometry(1.15, 1.32, 0.22, 48), 0.7);
      dais.translate(px, py + 0.11, pz);
      marbleParts.push(normalizeForMerge(dais));

      const plinth = applyBoxPlanarUVs(new THREE.BoxGeometry(0.86, 0.42, 0.62), 0.7);
      plinth.translate(px, py + 0.43, pz);
      marbleParts.push(normalizeForMerge(plinth));

      // Sculpted Gilded-Bronze Celestial Harp
      const pillar = new THREE.CylinderGeometry(0.045, 0.06, 1.78, 24);
      pillar.translate(px - 0.32, py + 1.52, pz);
      bronzeParts.push(normalizeForMerge(pillar));

      const soundbox = new THREE.CylinderGeometry(0.08, 0.14, 1.65, 24);
      soundbox.rotateZ(0.26);
      soundbox.translate(px + 0.16, py + 1.42, pz);
      bronzeParts.push(normalizeForMerge(soundbox));

      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px - 0.32, py + 2.40, pz),
        new THREE.Vector3(px + 0.04, py + 2.52, pz),
        new THREE.Vector3(px + 0.38, py + 2.22, pz)
      ]);
      bronzeParts.push(normalizeForMerge(new THREE.TubeGeometry(neckCurve, 16, 0.045, 10, false)));

      for (let s = 0; s < 7; s++) {
        const t = s / 6;
        const sx = px - 0.24 + t * 0.46;
        const h = 1.62 - t * 0.34;
        const str = new THREE.CylinderGeometry(0.008, 0.008, h, 8);
        str.translate(sx, py + 0.72 + h * 0.5, pz);
        goldParts.push(normalizeForMerge(str));
      }

      // Flanking marble urn pedestals & curved benches
      for (const side of [-1, 1]) {
        const urnBase = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.22, 0.26, 0.72, 32), 0.7);
        urnBase.translate(px + side * 1.45, py + 0.36, pz);
        marbleParts.push(normalizeForMerge(urnBase));
        const urnCup = new THREE.CylinderGeometry(0.32, 0.16, 0.34, 32);
        urnCup.translate(px + side * 1.45, py + 0.89, pz);
        bronzeParts.push(normalizeForMerge(urnCup));
      }
      this.addCurvedMarbleBench(marbleParts, bronzeParts, px, py, pz + 2.35, Math.PI);
      this.addCurvedMarbleBench(marbleParts, bronzeParts, px, py, pz - 2.35, 0);
    };

    const addPavilionFountainInterior = (px: number, py: number, pz: number) => {
      const basinWall = applyBoxPlanarUVs(new THREE.CylinderGeometry(1.48, 1.58, 0.48, 48), 0.7);
      basinWall.translate(px, py + 0.24, pz);
      marbleParts.push(normalizeForMerge(basinWall));

      const basinRim = applyBoxPlanarUVs(new THREE.TorusGeometry(1.46, 0.12, 12, 48), 0.7);
      basinRim.rotateX(Math.PI / 2);
      basinRim.translate(px, py + 0.48, pz);
      marbleParts.push(normalizeForMerge(basinRim));

      const ped = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.24, 0.32, 1.15, 48), 0.7);
      ped.translate(px, py + 0.82, pz);
      marbleParts.push(normalizeForMerge(ped));

      const bowl = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.76, 0.24, 0.28, 48), 0.7);
      bowl.translate(px, py + 1.48, pz);
      marbleParts.push(normalizeForMerge(bowl));

      const finial = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.16, 0.0),
          new THREE.Vector2(0.08, 0.35),
          new THREE.Vector2(0.14, 0.48),
          new THREE.Vector2(0.0, 0.65)
        ],
        32
      );
      finial.translate(px, py + 1.62, pz);
      bronzeParts.push(normalizeForMerge(finial));

      pavilionWaterDiscs.push({ x: px, y: py + 0.44, z: pz, r: 1.36 });
      this.addCurvedMarbleBench(marbleParts, bronzeParts, px, py, pz + 2.45, Math.PI);
      this.addCurvedMarbleBench(marbleParts, bronzeParts, px, py, pz - 2.45, 0);
    };

    const addPavilionSundialInterior = (px: number, py: number, pz: number) => {
      const dais = applyBoxPlanarUVs(new THREE.CylinderGeometry(1.10, 1.24, 0.20, 48), 0.7);
      dais.translate(px, py + 0.10, pz);
      marbleParts.push(normalizeForMerge(dais));

      const col = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.24, 0.30, 0.96, 48), 0.7);
      col.translate(px, py + 0.68, pz);
      marbleParts.push(normalizeForMerge(col));

      const dialPlate = new THREE.CylinderGeometry(0.56, 0.56, 0.06, 48);
      dialPlate.translate(px, py + 1.19, pz);
      bronzeParts.push(normalizeForMerge(dialPlate));

      const dialRing = new THREE.TorusGeometry(0.52, 0.032, 10, 48);
      dialRing.rotateY(0.4);
      dialRing.translate(px, py + 1.54, pz);
      bronzeParts.push(normalizeForMerge(dialRing));

      const gnomon = new THREE.ConeGeometry(0.04, 0.55, 16);
      gnomon.rotateZ(-0.48);
      gnomon.translate(px + 0.08, py + 1.44, pz);
      bronzeParts.push(normalizeForMerge(gnomon));

      this.addCurvedMarbleBench(marbleParts, bronzeParts, px - 2.1, py, pz, Math.PI * 0.5);
      this.addCurvedMarbleBench(marbleParts, bronzeParts, px + 2.1, py, pz, -Math.PI * 0.5);
    };

    // 1. Main Island Perimeter Balustrade (kept clear of waterfalls and bridges)
    const rimRadius = 35.8;
    const waterfallAngles = [-0.44, -2.65, 0.85, Math.PI * 0.5, -Math.PI * 0.5, -0.28, -Math.PI + 0.28];
    const isNearGap = (angle: number) => {
      for (const ga of waterfallAngles) {
        let diff = Math.abs(angle - ga);
        while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
        if (diff < 0.16) return true;
      }
      return false;
    };

    const segCount = 60;
    let prevPos: THREE.Vector3 | null = null;
    for (let i = 0; i <= segCount; i++) {
      const angle = (i / segCount) * Math.PI * 2 - Math.PI;
      if (isNearGap(angle)) {
        prevPos = null;
        continue;
      }
      const x = Math.cos(angle) * rimRadius;
      const z = Math.sin(angle) * rimRadius;
      const y = getParadiseHeight(x, z);
      const curPos = new THREE.Vector3(x, y, z);

      const isPier = i % 4 === 0;
      if (isPier) {
        const pier = applyBoxPlanarUVs(new THREE.BoxGeometry(0.54, 1.12, 0.54), 0.65);
        pier.rotateY(-angle);
        pier.translate(x, y + 0.56, z);
        marbleParts.push(normalizeForMerge(pier));

        const urnCap = new THREE.CylinderGeometry(0.20, 0.14, 0.26, 24);
        urnCap.translate(x, y + 1.24, z);
        bronzeParts.push(normalizeForMerge(urnCap));
      } else {
        const baluster = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.08, 0.11, 0.86, 16), 0.7);
        baluster.translate(x, y + 0.45, z);
        marbleParts.push(normalizeForMerge(baluster));
      }

      if (prevPos) {
        const mid = prevPos.clone().add(curPos).multiplyScalar(0.5);
        const span = prevPos.distanceTo(curPos) + 0.18;
        const yaw = Math.atan2(curPos.x - prevPos.x, curPos.z - prevPos.z);

        const topRail = applyBoxPlanarUVs(new THREE.BoxGeometry(0.28, 0.13, span), 0.55);
        topRail.rotateY(yaw);
        topRail.translate(mid.x, mid.y + 0.94, mid.z);
        marbleParts.push(normalizeForMerge(topRail));

        const botPlinth = applyBoxPlanarUVs(new THREE.BoxGeometry(0.32, 0.14, span), 0.55);
        botPlinth.rotateY(yaw);
        botPlinth.translate(mid.x, mid.y + 0.07, mid.z);
        marbleParts.push(normalizeForMerge(botPlinth));
      }
      prevPos = curPos;
    }

    // 2. GRAND FOREGROUND SPAWN ENTRY COLONNADE ARCH & VAULTED PERGOLA (frames 01-entry-spawn with open sky sightline!)
    const pergolaZs = [24.4, 21.8, 19.2];
    const pergolaHalfSpan = 4.25;
    const pergolaColH = 4.35;
    let pergolaTopY = 5.45;

    for (const side of [-1, 1]) {
      const colX = side * pergolaHalfSpan;
      for (const pz of pergolaZs) {
        const py = getParadiseHeight(colX, pz);
        pergolaTopY = this.addCorinthianColumnParts(
          marbleParts,
          bronzeParts,
          colX,
          py,
          pz,
          pergolaColH,
          0.26,
          0
        );
      }
      // Longitudinal carved marble side architrave connecting the 3 pergola columns
      const sideBeam = applyBoxPlanarUVs(new THREE.BoxGeometry(0.56, 0.32, 6.2), 0.6);
      sideBeam.translate(colX, pergolaTopY + 0.16, 21.8);
      marbleParts.push(normalizeForMerge(sideBeam));

      const sideBronzeTrim = new THREE.BoxGeometry(0.62, 0.07, 6.26);
      sideBronzeTrim.translate(colX, pergolaTopY + 0.34, 21.8);
      bronzeParts.push(normalizeForMerge(sideBronzeTrim));
    }

    // Vaulted arched marble & gilded-bronze pergola ribs rising +1.65m over center to reveal sky, rainbow & islands
    const rafterZs = [24.4, 23.1, 21.8, 20.5, 19.2];
    for (const rz of rafterZs) {
      const isCrownArch = Math.abs(rz - 19.2) < 0.05;
      const archLift = isCrownArch ? 2.25 : 1.65;
      const ribPts: THREE.Vector3[] = [];
      for (let s = 0; s <= 20; s++) {
        const theta = (s / 20) * Math.PI;
        const ax = -Math.cos(theta) * (pergolaHalfSpan + 0.12);
        const ay = pergolaTopY + 0.42 + Math.sin(theta) * archLift;
        ribPts.push(new THREE.Vector3(ax, ay, rz));
      }
      const ribCurve = new THREE.CatmullRomCurve3(ribPts);
      const ribMarble = applyBoxPlanarUVs(
        new THREE.TubeGeometry(ribCurve, 28, isCrownArch ? 0.22 : 0.14, 12, false),
        0.65
      );
      marbleParts.push(normalizeForMerge(ribMarble));

      const ribBronze = new THREE.TubeGeometry(ribCurve, 28, isCrownArch ? 0.055 : 0.038, 8, false);
      ribBronze.translate(0, isCrownArch ? 0.21 : 0.13, 0);
      bronzeParts.push(normalizeForMerge(ribBronze));
    }

    const entryKeystone = applyBoxPlanarUVs(new THREE.BoxGeometry(0.52, 0.62, 0.58), 0.65);
    entryKeystone.translate(0, pergolaTopY + 0.42 + 2.25, 19.2);
    marbleParts.push(normalizeForMerge(entryKeystone));

    // Classical Garden Arch helper (48-seg Corinthian columns + sculpted keystone arch)
    const buildGardenArch = (ax: number, az: number, yaw: number, halfSpan = 2.35, archH = 4.0) => {
      const ay = getParadiseHeight(ax, az);
      let topY = ay + archH;
      for (const side of [-1, 1]) {
        const px = ax + Math.cos(yaw) * side * halfSpan;
        const pz = az - Math.sin(yaw) * side * halfSpan;
        topY = this.addCorinthianColumnParts(marbleParts, bronzeParts, px, ay, pz, archH, 0.26, yaw);
      }

      const archPts: THREE.Vector3[] = [];
      const outerFiligreePts: THREE.Vector3[] = [];
      for (let s = 0; s <= 24; s++) {
        const theta = (s / 24) * Math.PI;
        const cosT = -Math.cos(theta);
        const sinT = Math.sin(theta);
        archPts.push(new THREE.Vector3(ax + Math.cos(yaw) * cosT * halfSpan, topY + sinT * halfSpan, az - Math.sin(yaw) * cosT * halfSpan));
        outerFiligreePts.push(new THREE.Vector3(ax + Math.cos(yaw) * cosT * (halfSpan + 0.24), topY + sinT * (halfSpan + 0.24), az - Math.sin(yaw) * cosT * (halfSpan + 0.24)));
      }
      const archTube = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 32, 0.25, 16, false), 0.65);
      marbleParts.push(normalizeForMerge(archTube));
      bronzeParts.push(normalizeForMerge(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerFiligreePts), 32, 0.048, 10, false)));

      const keystone = applyBoxPlanarUVs(new THREE.BoxGeometry(0.46, 0.60, 0.62), 0.65);
      keystone.rotateY(yaw);
      keystone.translate(ax, topY + halfSpan, az);
      marbleParts.push(normalizeForMerge(keystone));

      const crownFinial = new THREE.ConeGeometry(0.14, 0.56, 16);
      crownFinial.translate(ax, topY + halfSpan + 0.52, az);
      bronzeParts.push(normalizeForMerge(crownFinial));
    };

    // West garden pathway arch + Bridge Landing Portal Arches for North & South Sanctuaries
    buildGardenArch(-15.5, 4.0, Math.PI * 0.38);
    buildGardenArch(0.0, -61.8, 0, 2.25, 3.8);
    buildGardenArch(0.0, 59.0, 0, 2.25, 3.8);

    // 3. Golden-Flame Marble Braziers along the Reflecting Canal & North Rotunda
    for (const bz of [12.0, 16.0, 20.0, 24.0, 28.0]) {
      for (const side of [-1, 1]) {
        const bx = side * 3.65;
        addMarbleBrazier(bx, bz, 0.92);
      }
    }
    // 4 Rotunda inner corner braziers
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const bx = Math.cos(a) * 3.25;
      const bz = -14.0 + Math.sin(a) * 3.25;
      addMarbleBrazier(bx, bz, 0.85, getParadiseHeight(0, -14.0));
    }

    // 4. Sculpted Curved Carrara Marble Garden Benches overlooking the canal, 8-o'clock SW Blossom Exedra & outer meadows
    for (const bz of [14.0, 22.0, 30.0]) {
      for (const side of [-1, 1]) {
        const bx = side * 4.95;
        this.addCurvedMarbleBench(marbleParts, bronzeParts, bx, getParadiseHeight(bx, bz), bz, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      }
    }

    // 4b. 8-o'clock SW Blossom Garden Exedra Focal Vignette at (-23.0, 6.0)
    {
      const exX = -23.0;
      const exZ = 6.0;
      const exY = getParadiseHeight(exX, exZ);
      const exStepA = applyBoxPlanarUVs(new THREE.CylinderGeometry(1.18, 1.36, 0.20, 48), 0.7);
      exStepA.translate(exX, exY + 0.10, exZ);
      marbleParts.push(normalizeForMerge(exStepA));

      const exPed = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.36, 0.46, 1.18, 48), 0.7);
      exPed.translate(exX, exY + 0.79, exZ);
      marbleParts.push(normalizeForMerge(exPed));

      const exCap = applyBoxPlanarUVs(new THREE.BoxGeometry(1.06, 0.16, 1.06), 0.7);
      exCap.translate(exX, exY + 1.46, exZ);
      marbleParts.push(normalizeForMerge(exCap));

      const exUrnProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.32, 0.0),
        new THREE.Vector2(0.16, 0.16),
        new THREE.Vector2(0.42, 0.46),
        new THREE.Vector2(0.48, 0.62),
        new THREE.Vector2(0.34, 0.74),
        new THREE.Vector2(0.0, 0.74)
      ];
      const exLotusUrn = new THREE.LatheGeometry(exUrnProfile, 40);
      exLotusUrn.translate(exX, exY + 1.54, exZ);
      bronzeParts.push(normalizeForMerge(exLotusUrn));

      const exRingA = new THREE.TorusGeometry(0.56, 0.030, 10, 36);
      exRingA.rotateY(0.55);
      exRingA.translate(exX, exY + 2.55, exZ);
      goldParts.push(normalizeForMerge(exRingA));

      const exRingB = new THREE.TorusGeometry(0.46, 0.026, 10, 36);
      exRingB.rotateX(0.75);
      exRingB.translate(exX, exY + 2.55, exZ);
      goldParts.push(normalizeForMerge(exRingB));

      const exOrb = new THREE.SphereGeometry(0.16, 18, 14);
      exOrb.translate(exX, exY + 2.55, exZ);
      goldParts.push(normalizeForMerge(exOrb));

      // Flanking benches, braziers & urns framing the SW Blossom Garden Exedra
      this.addCurvedMarbleBench(marbleParts, bronzeParts, exX - 2.45, getParadiseHeight(exX - 2.45, exZ), exZ, Math.PI * 0.5);
      this.addCurvedMarbleBench(marbleParts, bronzeParts, exX, getParadiseHeight(exX, exZ - 2.55), exZ - 2.55, 0);
      addMarbleBrazier(exX + 1.65, exZ - 2.25, 0.84);
      addMarbleBrazier(exX + 1.65, exZ + 2.25, 0.84);
    }

    // 4c. Asymmetrical SE, SW & North Meadow Marble Benches, Ornamental Flower Urns, Garden Lantern Posts & Reading Alcoves
    this.flowerUrnLocations = [];
    const meadowBenches: Array<[number, number, number]> = [
      [-16.2, -24.5, 0.45],
      [18.4, -22.8, -0.58],
      [-26.8, -17.4, 0.98],
      [25.2, -19.2, -0.82],
      [-28.2, 16.4, Math.PI * 0.65],
      [27.0, 14.8, -Math.PI * 0.58],
      [-14.5, 29.5, Math.PI - 0.3],
      [16.2, 27.8, Math.PI + 0.42],
      // Asymmetrical East Canal Reading Bench overlooking the fountain
      [9.4, 15.8, -Math.PI * 0.62]
    ];
    for (const [bx, bz, yaw] of meadowBenches) {
      this.addCurvedMarbleBench(marbleParts, bronzeParts, bx, getParadiseHeight(bx, bz), bz, yaw);
    }

    // Asymmetrical East Canal Contemplation Tea Table & Weathered Amphora Vignette (breaks L/R symmetry)
    {
      const tx = 10.6;
      const tz = 14.6;
      const ty = getParadiseHeight(tx, tz);
      const tCol = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.16, 0.22, 0.62, 24), 0.72);
      tCol.translate(tx, ty + 0.31, tz);
      marbleParts.push(normalizeForMerge(tCol));

      const tTop = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.56, 0.52, 0.09, 32), 0.72);
      tTop.translate(tx, ty + 0.66, tz);
      marbleParts.push(normalizeForMerge(tTop));

      const teapot = new THREE.SphereGeometry(0.12, 14, 10);
      teapot.scale(1.1, 0.85, 1.1);
      teapot.translate(tx - 0.08, ty + 0.80, tz + 0.05);
      bronzeParts.push(normalizeForMerge(teapot));

      const scroll = new THREE.CylinderGeometry(0.035, 0.035, 0.32, 10);
      scroll.rotateZ(Math.PI * 0.5);
      scroll.rotateY(0.5);
      scroll.translate(tx + 0.16, ty + 0.74, tz - 0.12);
      goldParts.push(normalizeForMerge(scroll));
    }

    // Asymmetrical West Blossom Garden Stone Amphora Cluster & Carved Basin
    {
      const wx = -9.8;
      const wz = 22.8;
      const wy = getParadiseHeight(wx, wz);
      const bPed = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.42, 0.52, 0.55, 24), 0.7);
      bPed.translate(wx, wy + 0.275, wz);
      marbleParts.push(normalizeForMerge(bPed));

      const bBowl = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.86, 0.44, 0.26, 32), 0.7);
      bBowl.translate(wx, wy + 0.68, wz);
      marbleParts.push(normalizeForMerge(bBowl));
      pavilionWaterDiscs.push({ x: wx, y: wy + 0.78, z: wz, r: 0.74 });
    }

    const urnBaseProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.12, 0.14),
      new THREE.Vector2(0.32, 0.36),
      new THREE.Vector2(0.38, 0.48),
      new THREE.Vector2(0.28, 0.56),
      new THREE.Vector2(0.0, 0.52)
    ];
    const meadowUrnCoords: Array<[number, number]> = [
      [-21.2, 3.2], [-21.2, 8.8],
      [-12.2, 23.2], [13.4, 21.8],
      [-25.5, 23.5], [24.2, 24.8],
      [-17.2, 27.6], [18.8, 26.2],
      [-12.5, -26.5], [14.2, -25.4],
      [-22.5, -22.5], [21.0, -23.8],
      [-29.0, 11.5], [27.8, 9.8]
    ];
    for (const [ux, uz] of meadowUrnCoords) {
      const uy = getParadiseHeight(ux, uz);
      const uPlinth = applyBoxPlanarUVs(new THREE.BoxGeometry(0.68, 0.14, 0.68), 0.72);
      uPlinth.translate(ux, uy + 0.07, uz);
      marbleParts.push(normalizeForMerge(uPlinth));

      const uPed = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.22, 0.26, 0.64, 32), 0.72);
      uPed.translate(ux, uy + 0.46, uz);
      marbleParts.push(normalizeForMerge(uPed));

      const uCap = applyBoxPlanarUVs(new THREE.BoxGeometry(0.62, 0.10, 0.62), 0.72);
      uCap.translate(ux, uy + 0.83, uz);
      marbleParts.push(normalizeForMerge(uCap));

      const uBowl = new THREE.LatheGeometry(urnBaseProfile, 32);
      uBowl.translate(ux, uy + 0.88, uz);
      bronzeParts.push(normalizeForMerge(uBowl));

      this.flowerUrnLocations.push([ux, uy + 1.42, uz]);
    }

    const meadowLanternCoords: Array<[number, number]> = [
      [-10.8, 27.8], [11.6, 26.4],
      [-27.5, 21.5], [26.4, 22.8],
      [-16.5, 13.8], [15.4, 12.6],
      [-25.2, 1.5], [26.8, 2.8],
      [-14.8, -28.5], [16.2, -27.2],
      [-25.8, -21.0], [24.2, -22.4],
      [-5.2, -33.5], [5.8, -33.0],
      // Grounded fountain-plaza perimeter lantern posts (replacing ungrounded mid-water orbs!)
      [-7.5, -5.5], [7.5, -5.5],
      [-7.5, 9.5], [7.5, 9.5]
    ];
    for (const [lx, lz] of meadowLanternCoords) {
      const ly = getParadiseHeight(lx, lz);
      const lBase = applyBoxPlanarUVs(new THREE.BoxGeometry(0.56, 0.16, 0.56), 0.72);
      lBase.translate(lx, ly + 0.08, lz);
      marbleParts.push(normalizeForMerge(lBase));

      const lPost = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.11, 0.15, 2.25, 24), 0.72);
      lPost.translate(lx, ly + 1.28, lz);
      marbleParts.push(normalizeForMerge(lPost));

      const lCollar = new THREE.CylinderGeometry(0.24, 0.14, 0.18, 20);
      lCollar.translate(lx, ly + 2.48, lz);
      bronzeParts.push(normalizeForMerge(lCollar));

      const lRoof = new THREE.ConeGeometry(0.32, 0.28, 6);
      lRoof.translate(lx, ly + 2.98, lz);
      bronzeParts.push(normalizeForMerge(lRoof));

      outerLanternPositions.push({ x: lx, y: ly + 2.72, z: lz });
    }

    // 5. Two Curved Marble Colonnade Wings flanking the Sanctuary Plaza (48-seg Corinthian columns)
    for (const side of [-1, 1]) {
      const colPts: THREE.Vector3[] = [];
      const colCount = 6;
      const colH = 4.6;
      let wingTopY = 5.4;
      for (let ci = 0; ci < colCount; ci++) {
        const t = ci / (colCount - 1);
        const wx = side * (9.2 + t * 16.8);
        const wz = -14.2 + Math.sin(t * Math.PI) * 3.2 + t * 4.0;
        const wy = getParadiseHeight(wx, wz);
        colPts.push(new THREE.Vector3(wx, wy, wz));
        wingTopY = this.addCorinthianColumnParts(marbleParts, bronzeParts, wx, wy, wz, colH, 0.26, 0);
      }

      const entabPts = colPts.map((p) => new THREE.Vector3(p.x, p.y + (wingTopY - p.y) + 0.24, p.z));
      const entabCurve = new THREE.CatmullRomCurve3(entabPts);
      const entabBeam = applyBoxPlanarUVs(new THREE.TubeGeometry(entabCurve, 32, 0.28, 14, false), 0.55);
      marbleParts.push(normalizeForMerge(entabBeam));

      const bronzeFriezePts = colPts.map((p) => new THREE.Vector3(p.x, p.y + (wingTopY - p.y) + 0.54, p.z));
      const bronzeFrieze = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bronzeFriezePts), 32, 0.065, 10, false);
      bronzeParts.push(normalizeForMerge(bronzeFrieze));

      const styloPts = colPts.map((p) => new THREE.Vector3(p.x, p.y + 0.06, p.z));
      const styloBeam = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(styloPts), 28, 0.48, 12, false), 0.55);
      marbleParts.push(normalizeForMerge(styloBeam));
    }

    // 6. Helper to build a full Populated Classical Belvedere Gazebo (48-seg Corinthian columns + Coffered Dome + Interior)
    const buildBelvedereGazebo = (
      px: number,
      pz: number,
      pavR: number,
      pavColH: number,
      interiorKind: 'harp' | 'fountain' | 'sundial',
      includeDeck = false
    ) => {
      const py = getParadiseHeight(px, pz);
      if (includeDeck) {
        const plazaDeck = applyBoxPlanarUVs(new THREE.CylinderGeometry(pavR + 1.4, pavR + 1.75, 0.28, 48), 0.55);
        plazaDeck.translate(px, py - 0.04, pz);
        marbleParts.push(normalizeForMerge(plazaDeck));
      } else {
        const pavStylobate = applyBoxPlanarUVs(new THREE.CylinderGeometry(pavR + 0.48, pavR + 0.74, 0.30, 48), 0.6);
        pavStylobate.translate(px, py + 0.12, pz);
        marbleParts.push(normalizeForMerge(pavStylobate));
      }

      const pavTrim = new THREE.TorusGeometry(pavR + 0.48, 0.045, 10, 48);
      pavTrim.rotateX(Math.PI / 2);
      pavTrim.translate(px, py + 0.26, pz);
      bronzeParts.push(normalizeForMerge(pavTrim));

      let topColY = py + pavColH + 0.8;
      for (let ci = 0; ci < 6; ci++) {
        const ca = (ci / 6) * Math.PI * 2 + Math.PI / 6;
        const cx = px + Math.cos(ca) * pavR;
        const cz = pz + Math.sin(ca) * pavR;
        topColY = this.addCorinthianColumnParts(marbleParts, bronzeParts, cx, py + 0.22, cz, pavColH, 0.23, -ca);
      }

      const pavEntabY = topColY + 0.22;
      const pavEntab = applyBoxPlanarUVs(new THREE.TorusGeometry(pavR, 0.24, 14, 48), 0.6);
      pavEntab.rotateX(Math.PI / 2);
      pavEntab.translate(px, pavEntabY, pz);
      marbleParts.push(normalizeForMerge(pavEntab));

      const pavFrieze = new THREE.TorusGeometry(pavR + 0.19, 0.048, 10, 48);
      pavFrieze.rotateX(Math.PI / 2);
      pavFrieze.translate(px, pavEntabY + 0.18, pz);
      bronzeParts.push(normalizeForMerge(pavFrieze));

      this.addCofferedStoneDomeParts(marbleParts, bronzeParts, px, pavEntabY + 0.20, pz, pavR, 6, 0.72, 1.35);

      const lanternY = py + pavColH * 0.78;
      const chain = new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8);
      chain.translate(px, lanternY + 0.82, pz);
      bronzeParts.push(normalizeForMerge(chain));
      outerLanternPositions.push({ x: px, y: lanternY, z: pz });

      if (interiorKind === 'harp') {
        addPavilionHarpInterior(px, py + 0.22, pz);
      } else if (interiorKind === 'fountain') {
        addPavilionFountainInterior(px, py + 0.22, pz);
      } else {
        addPavilionSundialInterior(px, py + 0.22, pz);
      }
    };

    // Build SW & SE Southern Garden Belvedere Gazebos (asymmetrical: SW = Celestial Harp Alcove, SE = Sundial)
    buildBelvedereGazebo(-20.5, 18.0, 3.25, 3.55, 'harp', false);
    buildBelvedereGazebo(20.5, 18.0, 3.25, 3.55, 'sundial', false);

    // 7. Two Inner Arched Golden-Marble Footbridges + East/West Outer Pavilions (±48, -10)
    for (const side of [-1, 1]) {
      const xStart = side * 33.4;
      const xEnd = side * 39.8;
      const bz = -10.0;
      const deckW = 2.8;

      const archCurvePts: THREE.Vector3[] = [];
      const railNorthPts: THREE.Vector3[] = [];
      const railSouthPts: THREE.Vector3[] = [];
      const steps = 16;

      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const bx = xStart + (xEnd - xStart) * u;
        const by = getParadiseHeight(bx, bz);
        archCurvePts.push(new THREE.Vector3(bx, by - 0.14, bz));
        railNorthPts.push(new THREE.Vector3(bx, by + 0.92, bz - deckW * 0.48));
        railSouthPts.push(new THREE.Vector3(bx, by + 0.92, bz + deckW * 0.48));

        if (s < steps) {
          const nextU = (s + 1) / steps;
          const nextX = xStart + (xEnd - xStart) * nextU;
          const nextY = getParadiseHeight(nextX, bz);
          const midX = (bx + nextX) * 0.5;
          const midY = (by + nextY) * 0.5;
          const segLen = Math.hypot(nextX - bx, nextY - by) + 0.08;
          const pitch = Math.atan2(nextY - by, Math.abs(nextX - bx)) * side;

          const deckSlab = applyBoxPlanarUVs(new THREE.BoxGeometry(segLen, 0.22, deckW), 0.55);
          deckSlab.rotateZ(pitch);
          deckSlab.translate(midX, midY - 0.06, bz);
          marbleParts.push(normalizeForMerge(deckSlab));
        }

        for (const zSide of [-1, 1]) {
          const rz = bz + zSide * deckW * 0.48;
          if (s === 0 || s === steps || s === 8) {
            const pier = applyBoxPlanarUVs(new THREE.BoxGeometry(0.52, 1.16, 0.52), 0.65);
            pier.translate(bx, by + 0.54, rz);
            marbleParts.push(normalizeForMerge(pier));

            const finial = new THREE.CylinderGeometry(0.18, 0.12, 0.24, 24);
            finial.translate(bx, by + 1.24, rz);
            bronzeParts.push(normalizeForMerge(finial));
          } else if (s % 2 === 0) {
            const bal = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.075, 0.10, 0.88, 16), 0.7);
            bal.translate(bx, by + 0.44, rz);
            marbleParts.push(normalizeForMerge(bal));
          }
        }
      }

      for (const zSide of [-1, 1]) {
        const ribPts = archCurvePts.map(
          (p, idx) =>
            new THREE.Vector3(
              p.x,
              p.y - 0.45 + Math.sin((idx / steps) * Math.PI) * 0.35,
              bz + zSide * (deckW * 0.48)
            )
        );
        const ribTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 24, 0.12, 10, false);
        bronzeParts.push(normalizeForMerge(ribTube));
      }

      const railN = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railNorthPts), 24, 0.11, 12, false), 0.6);
      const railS = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railSouthPts), 24, 0.11, 12, false), 0.6);
      marbleParts.push(normalizeForMerge(railN), normalizeForMerge(railS));

      buildBelvedereGazebo(side * 48.0, -10.0, 3.6, 3.9, side < 0 ? 'harp' : 'fountain', false);
    }

    // 8. Four Outer Arched Carrara Marble Sky-Walkways (East/West Outer Bridges + South/North Grand Viaducts)
    const outerBridgeSpecs: Array<{
      x0: number;
      z0: number;
      x1: number;
      z1: number;
      deckW: number;
      steps: number;
    }> = [
      { x0: 57.0, z0: -10.0, x1: 69.4, z1: -10.0, deckW: 3.0, steps: 18 },
      { x0: -57.0, z0: -10.0, x1: -69.4, z1: -10.0, deckW: 3.0, steps: 18 },
      { x0: 0.0, z0: 36.8, x1: 0.0, z1: 59.6, deckW: 3.4, steps: 26 },
      { x0: 0.0, z0: -36.8, x1: 0.0, z1: -62.4, deckW: 3.2, steps: 28 }
    ];

    for (const bSpec of outerBridgeSpecs) {
      const dx = bSpec.x1 - bSpec.x0;
      const dz = bSpec.z1 - bSpec.z0;
      const bLen = Math.hypot(dx, dz) || 1;
      const dirX = dx / bLen;
      const dirZ = dz / bLen;
      const perpX = -dirZ;
      const perpZ = dirX;
      const yaw = Math.atan2(dx, dz);

      const archPts: THREE.Vector3[] = [];
      const railLPts: THREE.Vector3[] = [];
      const railRPts: THREE.Vector3[] = [];

      for (let s = 0; s <= bSpec.steps; s++) {
        const u = s / bSpec.steps;
        const bx = bSpec.x0 + dx * u;
        const bz = bSpec.z0 + dz * u;
        const by = getParadiseHeight(bx, bz);
        archPts.push(new THREE.Vector3(bx, by - 0.16, bz));
        railLPts.push(new THREE.Vector3(bx + perpX * bSpec.deckW * 0.48, by + 0.94, bz + perpZ * bSpec.deckW * 0.48));
        railRPts.push(new THREE.Vector3(bx - perpX * bSpec.deckW * 0.48, by + 0.94, bz - perpZ * bSpec.deckW * 0.48));

        if (s < bSpec.steps) {
          const nu = (s + 1) / bSpec.steps;
          const nx = bSpec.x0 + dx * nu;
          const nz = bSpec.z0 + dz * nu;
          const ny = getParadiseHeight(nx, nz);
          const mx = (bx + nx) * 0.5;
          const mz = (bz + nz) * 0.5;
          const my = (by + ny) * 0.5;
          const horizStep = Math.hypot(nx - bx, nz - bz);
          const segLen = Math.hypot(horizStep, ny - by) + 0.08;
          const pitch = Math.atan2(ny - by, horizStep);

          const slab = applyBoxPlanarUVs(new THREE.BoxGeometry(bSpec.deckW, 0.26, segLen), 0.55);
          slab.rotateX(-pitch);
          slab.rotateY(yaw);
          slab.translate(mx, my - 0.04, mz);
          marbleParts.push(normalizeForMerge(slab));
        }

        for (const side of [-1, 1]) {
          const rx = bx + perpX * side * bSpec.deckW * 0.48;
          const rz = bz + perpZ * side * bSpec.deckW * 0.48;
          if (s === 0 || s === bSpec.steps || s === Math.floor(bSpec.steps * 0.5)) {
            const pier = applyBoxPlanarUVs(new THREE.BoxGeometry(0.56, 1.22, 0.56), 0.65);
            pier.rotateY(yaw);
            pier.translate(rx, by + 0.56, rz);
            marbleParts.push(normalizeForMerge(pier));

            const finial = new THREE.CylinderGeometry(0.18, 0.12, 0.24, 24);
            finial.translate(rx, by + 1.28, rz);
            bronzeParts.push(normalizeForMerge(finial));
          } else if (s % 2 === 0) {
            const bal = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.08, 0.11, 0.90, 16), 0.7);
            bal.translate(rx, by + 0.45, rz);
            marbleParts.push(normalizeForMerge(bal));
          }
        }
      }

      for (const side of [-1, 1]) {
        const ribPts = archPts.map(
          (p, idx) =>
            new THREE.Vector3(
              p.x + perpX * side * (bSpec.deckW * 0.48),
              p.y - 0.52 + Math.sin((idx / bSpec.steps) * Math.PI) * 0.42,
              p.z + perpZ * side * (bSpec.deckW * 0.48)
            )
        );
        bronzeParts.push(normalizeForMerge(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 24, 0.13, 10, false)));
      }

      const railL = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railLPts), 24, 0.12, 12, false), 0.6);
      const railR = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railRPts), 24, 0.12, 12, false), 0.6);
      marbleParts.push(normalizeForMerge(railL), normalizeForMerge(railR));
    }

    // 9. Far East & Far West Cherry-Blossom Belvedere Plazas & Populated Rotundas at (±84, -10)
    for (const side of [-1, 1]) {
      buildBelvedereGazebo(side * 84.0, -10.0, 3.85, 4.2, side < 0 ? 'harp' : 'fountain', true);
    }

    // 10. South Sky-Harbor (0, 74) & North Celestial (0, -76) Domed Shrine Sanctuaries + Lotus Pools
    const lotusSanctuaries: Array<{ cx: number; cz: number; poolR: number; baseH: number }> = [
      { cx: 0.0, cz: 74.0, poolR: 5.2, baseH: 0.95 },
      { cx: 0.0, cz: -76.0, poolR: 4.8, baseH: 1.55 }
    ];
    for (const ls of lotusSanctuaries) {
      const copingProfile = [
        new THREE.Vector2(ls.poolR - 0.18, -0.22),
        new THREE.Vector2(ls.poolR + 0.64, -0.22),
        new THREE.Vector2(ls.poolR + 0.64, 0.06),
        new THREE.Vector2(ls.poolR + 0.45, 0.16),
        new THREE.Vector2(ls.poolR + 0.42, 0.32),
        new THREE.Vector2(ls.poolR + 0.06, 0.38),
        new THREE.Vector2(ls.poolR - 0.14, 0.24),
        new THREE.Vector2(ls.poolR - 0.18, -0.22)
      ];
      const poolRim = applyBoxPlanarUVs(new THREE.LatheGeometry(copingProfile, 64), 0.65);
      poolRim.translate(ls.cx, ls.baseH, ls.cz);
      marbleParts.push(normalizeForMerge(poolRim));

      const bronzeRim = new THREE.TorusGeometry(ls.poolR + 0.22, 0.048, 10, 64);
      bronzeRim.rotateX(Math.PI / 2);
      bronzeRim.translate(ls.cx, ls.baseH + 0.36, ls.cz);
      bronzeParts.push(normalizeForMerge(bronzeRim));

      // Ring the outer lotus pool perimeter with an Open Celestial Shrine Dome Pavilion so North & South bridges terminate at true shrines!
      const shrineR = ls.poolR + 1.15;
      let shrineTopY = ls.baseH + 5.0;
      for (let ci = 0; ci < 6; ci++) {
        const ca = (ci / 6) * Math.PI * 2 + Math.PI / 6;
        const sx = ls.cx + Math.cos(ca) * shrineR;
        const sz = ls.cz + Math.sin(ca) * shrineR;
        shrineTopY = this.addCorinthianColumnParts(marbleParts, bronzeParts, sx, getParadiseHeight(sx, sz), sz, 4.4, 0.25, -ca);
      }
      const sEntabY = shrineTopY + 0.24;
      const sEntab = applyBoxPlanarUVs(new THREE.TorusGeometry(shrineR, 0.25, 14, 56), 0.6);
      sEntab.rotateX(Math.PI / 2);
      sEntab.translate(ls.cx, sEntabY, ls.cz);
      marbleParts.push(normalizeForMerge(sEntab));

      this.addCofferedStoneDomeParts(marbleParts, bronzeParts, ls.cx, sEntabY + 0.20, ls.cz, shrineR, 6, 1.15, 1.55);

      // Central sculpted gilded lotus altar rising out of the water inside the shrine dome
      const altarCol = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.45, 0.62, 1.45, 32), 0.7);
      altarCol.translate(ls.cx, ls.baseH + 0.65, ls.cz);
      marbleParts.push(normalizeForMerge(altarCol));

      const altarLotus = new THREE.CylinderGeometry(0.75, 0.32, 0.42, 24);
      altarLotus.translate(ls.cx, ls.baseH + 1.52, ls.cz);
      bronzeParts.push(normalizeForMerge(altarLotus));

      const altarOrb = new THREE.OctahedronGeometry(0.32, 1);
      altarOrb.translate(ls.cx, ls.baseH + 2.02, ls.cz);
      goldParts.push(normalizeForMerge(altarOrb));

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const px = ls.cx + Math.cos(a) * (ls.poolR + 1.05);
        const pz = ls.cz + Math.sin(a) * (ls.poolR + 1.05);
        const py = getParadiseHeight(px, pz);

        const ped = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.26, 0.34, 0.96, 32), 0.7);
        ped.translate(px, py + 0.48, pz);
        marbleParts.push(normalizeForMerge(ped));

        const cup = new THREE.CylinderGeometry(0.32, 0.18, 0.22, 24);
        cup.translate(px, py + 1.02, pz);
        bronzeParts.push(normalizeForMerge(cup));

        outerLanternPositions.push({ x: px, y: py + 1.24, z: pz });
      }
      outerLanternPositions.push({ x: ls.cx, y: ls.baseH + 3.8, z: ls.cz });
    }

    // Add shimmering water discs inside East & Far East pavilion fountains
    if (pavilionWaterDiscs.length > 0 && this.waterMaterial) {
      for (let pi = 0; pi < pavilionWaterDiscs.length; pi++) {
        const pw = pavilionWaterDiscs[pi];
        const disc = new THREE.CircleGeometry(pw.r, 36);
        disc.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(disc, this.waterMaterial);
        mesh.name = `PavilionBasinWater_${pi}`;
        mesh.position.set(pw.x, pw.y, pw.z);
        this.scene.add(mesh);
      }
    }

    // Animated Layered Curved Brazier Fire Plumes + Rising Ember Sparks + Warm Golden Tile Bounce Pools
    if (brazierFlameTransforms.length > 0) {
      this.brazierFlameMaterial = createGoldenBrazierFlameMaterial();
      const flameParts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) {
        const p = new THREE.PlaneGeometry(0.54, 0.92, 4, 8);
        const pos = p.attributes.position;
        for (let vi = 0; vi < pos.count; vi++) {
          const lx = pos.getX(vi);
          const ly = pos.getY(vi);
          const t = Math.max(0, Math.min(1, (ly + 0.46) / 0.92));
          // Sculpt curved inward-tapering teardrop plume shell (eliminates sharp planar corners)
          const taper = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92);
          const bowZ = (0.10 - lx * lx * 0.45) * Math.sin(t * Math.PI);
          pos.setXYZ(vi, lx * (0.45 + 0.65 * taper), t * 0.92, bowZ);
        }
        p.computeVertexNormals();
        p.rotateY((k * Math.PI) / 3);
        flameParts.push(normalizeForMerge(p));
      }
      const flameGeo = mergeNormalizedParts(flameParts);
      const flameMesh = new THREE.InstancedMesh(flameGeo, this.brazierFlameMaterial, brazierFlameTransforms.length);
      flameMesh.name = 'GoldenBrazierFlames';
      for (let i = 0; i < brazierFlameTransforms.length; i++) {
        const bf = brazierFlameTransforms[i];
        this.tmpPos.set(bf.x, bf.y, bf.z);
        this.tmpEuler.set(0, i * 1.3, 0);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(bf.scale);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        flameMesh.setMatrixAt(i, this.tmpMatrix);
      }
      flameMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(flameMesh);

      // Rising glowing ember sparks from every brazier bowl
      const sparksPerBrazier = 14;
      const totalSparks = brazierFlameTransforms.length * sparksPerBrazier;
      const sparkPos = new Float32Array(totalSparks * 3);
      const sparkPhase = new Float32Array(totalSparks);
      const sparkSize = new Float32Array(totalSparks);
      let spIdx = 0;
      for (let i = 0; i < brazierFlameTransforms.length; i++) {
        const bf = brazierFlameTransforms[i];
        for (let s = 0; s < sparksPerBrazier; s++) {
          const r1 = pseudoRand(i * 31 + s * 4.7);
          const r2 = pseudoRand(i * 31 + s * 8.3);
          const ang = r1 * Math.PI * 2;
          const rad = r2 * 0.16 * bf.scale;
          sparkPos[spIdx * 3] = bf.x + Math.cos(ang) * rad;
          sparkPos[spIdx * 3 + 1] = bf.y + 0.12 * bf.scale;
          sparkPos[spIdx * 3 + 2] = bf.z + Math.sin(ang) * rad;
          sparkPhase[spIdx] = pseudoRand(i * 19 + s * 3.1);
          sparkSize[spIdx] = 0.24 + r1 * 0.26;
          spIdx++;
        }
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparkPhase, 1));
      sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSize, 1));
      this.brazierEmberMaterial = createBrazierEmberSparksMaterial();
      const sparkPoints = new THREE.Points(sparkGeo, this.brazierEmberMaterial);
      sparkPoints.name = 'BrazierEmberSparks';
      this.scene.add(sparkPoints);

      // Warm golden firelight bounce pools onto nearby marble tiles
      const bounceGeo = new THREE.PlaneGeometry(3.8, 3.8);
      bounceGeo.rotateX(-Math.PI * 0.5);
      this.brazierBounceMaterial = createBrazierBouncePoolMaterial();
      const bounceMesh = new THREE.InstancedMesh(bounceGeo, this.brazierBounceMaterial, brazierFlameTransforms.length);
      bounceMesh.name = 'BrazierWarmBouncePools';
      for (let i = 0; i < brazierFlameTransforms.length; i++) {
        const bf = brazierFlameTransforms[i];
        const groundY = getParadiseHeight(bf.x, bf.z);
        this.tmpPos.set(bf.x, groundY + 0.03, bf.z);
        this.tmpQuat.identity();
        this.tmpScale.setScalar(bf.scale);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        bounceMesh.setMatrixAt(i, this.tmpMatrix);
      }
      bounceMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(bounceMesh);
    }

    if (this.lanternOrbMaterial && outerLanternPositions.length > 0) {
      const orbGeo = new THREE.SphereGeometry(0.20, 14, 12);
      const outerLanterns = new THREE.InstancedMesh(orbGeo, this.lanternOrbMaterial, outerLanternPositions.length);
      outerLanterns.name = 'OuterSanctuaryLanterns';
      for (let i = 0; i < outerLanternPositions.length; i++) {
        this.tmpMatrix.makeTranslation(
          outerLanternPositions[i].x,
          outerLanternPositions[i].y,
          outerLanternPositions[i].z
        );
        outerLanterns.setMatrixAt(i, this.tmpMatrix);
      }
      outerLanterns.instanceMatrix.needsUpdate = true;
      this.scene.add(outerLanterns);
    }

    const balMesh = new THREE.Mesh(mergeNormalizedParts(marbleParts), marbleMat);
    balMesh.name = 'MarbleBalustrades';
    balMesh.castShadow = true;
    balMesh.receiveShadow = true;
    this.scene.add(balMesh);

    if (goldParts.length > 0) {
      const balGoldMesh = new THREE.Mesh(mergeNormalizedParts(goldParts), goldMat);
      balGoldMesh.name = 'BalustradeGoldenFinials';
      balGoldMesh.castShadow = true;
      balGoldMesh.receiveShadow = true;
      this.scene.add(balGoldMesh);
    }

    if (bronzeParts.length > 0) {
      const balBronzeMesh = new THREE.Mesh(mergeNormalizedParts(bronzeParts), bronzeMat);
      balBronzeMesh.name = 'BalustradeBronzeFiligree';
      balBronzeMesh.castShadow = true;
      balBronzeMesh.receiveShadow = true;
      this.scene.add(balBronzeMesh);
    }
  }
