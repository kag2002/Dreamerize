import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createGhibliTrainSteamMaterial,
  getCoastlineZ,
  getGhibliValleyHeight,
  GHIBLI_SEA_LEVEL
} from '../../../shaders/ghibliValleyShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  GhibliValleyScene,
  PbrSceneAssets,
  prepareForMerge
} from '../GhibliValleyScene';

export function buildTelegraphPolesAndWires(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap
      }),
      {
        macroScale: 0.30,
        mossHeight: 2.2,
        mossColor: '#3d5b28',
        dampRoughness: 0.42,
        dirtTint: '#3b2b1d'
      }
    );
    const wireIronMat = new THREE.MeshStandardMaterial({
      color: '#3b434d',
      roughness: 0.48,
      metalness: 0.58
    });
    const insulatorMat = new THREE.MeshStandardMaterial({
      color: '#dceef2',
      roughness: 0.22,
      metalness: 0.10
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe599')
    });

    const woodParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const insulatorParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    // Routed along outer left upper hillside margin behind trees so central spawn & lighthouse vistas stay 100% unobstructed
    const poleCoords: Array<[number, number]> = [
      [-34.0, 92.0],
      [-38.0, 76.0],
      [-42.0, 60.0],
      [-45.0, 44.0],
      [-48.0, 28.0]
    ];
    const poleTops: Array<{ x: number; y: number; z: number; yaw: number }> = [];

    for (let i = 0; i < poleCoords.length; i++) {
      const [px, pz] = poleCoords[i];
      const next = poleCoords[Math.min(i + 1, poleCoords.length - 1)];
      const prev = poleCoords[Math.max(i - 1, 0)];
      const roadYaw = Math.atan2(next[0] - prev[0], next[1] - prev[1]);
      const shoulderSide = -1;
      const py = getGhibliValleyHeight(px, pz) - 0.15;
      const poleH = 4.65;

      this.exclusionCircles.push({ x: px, z: pz, r: 0.72 });
      this.contactAoSpots.push({ x: px, z: pz, rx: 0.48, rz: 0.48, rotY: 0, strength: 0.42 });
      poleTops.push({ x: px, y: py + poleH, z: pz, yaw: roadYaw });

      const pMat = new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, roadYaw, 0)),
        new THREE.Vector3(1, 1, 1)
      );

      const addP = (
        list: THREE.BufferGeometry[],
        geo: THREE.BufferGeometry,
        lx: number,
        ly: number,
        lz: number,
        rx = 0,
        ry = 0,
        rz = 0
      ) => {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(lx, ly, lz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          new THREE.Vector3(1, 1, 1)
        );
        const wM = new THREE.Matrix4().multiplyMatrices(pMat, m);
        list.push(prepareForMerge(geo, wM));
        geo.dispose();
      };

      // Tapered timber mast + galvanized iron base collar
      addP(woodParts, new THREE.CylinderGeometry(0.085, 0.135, poleH, 8), 0, poleH * 0.5, 0);
      addP(ironParts, new THREE.CylinderGeometry(0.142, 0.148, 0.45, 8), 0, 0.28, 0);

      // Upper & lower wooden cross-arms + diagonal iron braces + porcelain insulators
      for (const armY of [poleH - 0.35, poleH - 0.92]) {
        const armW = armY > poleH - 0.5 ? 1.48 : 1.18;
        addP(woodParts, new THREE.BoxGeometry(armW, 0.09, 0.09), 0, armY, 0);
        addP(ironParts, new THREE.BoxGeometry(0.46, 0.03, 0.03), -0.22, armY - 0.18, 0.05, 0, 0, 0.68);
        addP(ironParts, new THREE.BoxGeometry(0.46, 0.03, 0.03), 0.22, armY - 0.18, 0.05, 0, 0, -0.68);

        for (const ix of [-armW * 0.42, 0, armW * 0.42]) {
          if (ix === 0 && armY < poleH - 0.5) continue;
          addP(insulatorParts, new THREE.CylinderGeometry(0.038, 0.048, 0.11, 8), ix, armY + 0.09, 0);
        }
      }

      // Vintage gooseneck road lamp on alternating poles overhanging the cobblestone path
      if (i % 2 === 0) {
        const lampDir = shoulderSide > 0 ? -1 : 1;
        addP(ironParts, new THREE.BoxGeometry(0.68, 0.035, 0.035), lampDir * 0.34, poleH - 1.55, 0, 0, 0, lampDir * 0.18);
        addP(ironParts, new THREE.CylinderGeometry(0.18, 0.06, 0.10, 8), lampDir * 0.66, poleH - 1.52, 0);
        addP(glowParts, new THREE.SphereGeometry(0.085, 8, 6), lampDir * 0.66, poleH - 1.60, 0);
      }
    }

    // Sagging catenary overhead wires spanning pole-to-pole
    const wireOffsets: Array<[number, number]> = [
      [-0.60, -0.26],
      [0.60, -0.26],
      [-0.48, -0.83]
    ];
    for (let i = 0; i < poleTops.length - 1; i++) {
      const pA = poleTops[i];
      const pB = poleTops[i + 1];
      for (const [ox, oy] of wireOffsets) {
        const start = new THREE.Vector3(
          pA.x + Math.cos(pA.yaw) * ox,
          pA.y + oy,
          pA.z - Math.sin(pA.yaw) * ox
        );
        const end = new THREE.Vector3(
          pB.x + Math.cos(pB.yaw) * ox,
          pB.y + oy,
          pB.z - Math.sin(pB.yaw) * ox
        );
        const mid = start.clone().lerp(end, 0.5);
        mid.y -= 0.44;
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const wireGeo = new THREE.TubeGeometry(curve, 12, 0.0065, 4, false);
        ironParts.push(prepareForMerge(wireGeo));
        wireGeo.dispose();
      }
    }

    const group = new THREE.Group();
    group.name = 'GhibliTelegraphPolesAndWires';

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attach(woodParts, woodMat, 'TelegraphPoleTimber');
    attach(ironParts, wireIronMat, 'TelegraphCatenaryWires');
    attach(insulatorParts, insulatorMat, 'TelegraphCeramicInsulators', false);
    attach(glowParts, lampGlowMat, 'TelegraphStreetlampBulbs', false);

    this.scene.add(group);
  }

export function buildCoastalSeaTrain(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const pts: THREE.Vector3[] = [];
    for (let x = -110; x <= 220; x += 10) {
      pts.push(new THREE.Vector3(x, 0.72, getCoastlineZ(x) - 7.2));
    }
    this.seaTrainCurve = new THREE.CatmullRomCurve3(pts);

    const crimsonMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: '#c92a2a',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 0.42,
        metalness: 0.18
      }),
      {
        macroScale: 0.36,
        mossHeight: -10.0,
        dampRoughness: 0.28,
        dirtTint: '#3a1816'
      }
    );
    const creamMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: '#f8f4ec',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.48, 0.48),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 0.52,
        metalness: 0.06
      }),
      {
        macroScale: 0.36,
        mossHeight: -10.0,
        dampRoughness: 0.36,
        dirtTint: '#5e5040'
      }
    );
    const roofMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: '#5a656d',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 0.58,
        metalness: 0.34
      }),
      {
        macroScale: 0.34,
        mossHeight: -10.0,
        dampRoughness: 0.42,
        dirtTint: '#2b3136'
      }
    );
    const darkTrimMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: '#222830',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.44,
        metalness: 0.64
      }),
      {
        macroScale: 0.40,
        mossHeight: -10.0,
        dampRoughness: 0.30,
        dirtTint: '#181c22'
      }
    );
    const woodTrimMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#6e4226',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.48,
        metalness: 0.08
      }),
      {
        macroScale: 0.38,
        mossHeight: -10.0,
        dampRoughness: 0.38,
        dirtTint: '#362012'
      }
    );
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfb04a',
      roughness: 0.24,
      metalness: 0.80
    });
    // Recessed dark reflective glass windows (crisp sky/bay reflections over warm glowing passenger cabin)
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#0b1824',
      roughness: 0.08,
      metalness: 0.86,
      envMapIntensity: 2.15,
      transparent: true,
      opacity: 0.54
    });
    // Dark interior passenger compartment backdrop + warm amber curtain/lamp glow
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      color: '#1e1510',
      roughness: 0.90
    });
    const interiorGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a3',
      emissive: new THREE.Color('#ff9d2e'),
      emissiveIntensity: 1.45,
      roughness: 0.40
    });
    this.trainWindowGlowMat = interiorGlowMat;
    const headlampLensMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff4c2')
    });

    const trainRoot = new THREE.Group();
    trainRoot.name = 'GhibliCoastalTrain';

    const buildMergedCarParts = (
      parts: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material; key: string }>,
      carGroup: THREE.Group,
      prefix: string
    ) => {
      const byKey = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
      for (const p of parts) {
        let entry = byKey.get(p.key);
        if (!entry) {
          entry = { mat: p.mat, geos: [] };
          byKey.set(p.key, entry);
        }
        entry.geos.push(prepareForMerge(p.geo));
        p.geo.dispose();
      }
      for (const [k, entry] of byKey.entries()) {
        const merged = mergeGeometries(entry.geos, false);
        entry.geos.forEach((g) => g.dispose());
        if (merged) {
          const mesh = new THREE.Mesh(merged, entry.mat);
          mesh.name = `${prefix}_${k}`;
          mesh.castShadow = k !== 'glow' && k !== 'lens';
          mesh.receiveShadow = k !== 'glow' && k !== 'lens';
          mesh.frustumCulled = false;
          carGroup.add(mesh);
        }
      }
    };

    const carCount = 4;
    for (let c = 0; c < carCount; c++) {
      const car = new THREE.Group();
      car.name = `SeaTrainCoach_${c + 1}`;
      const len = c === 0 ? 6.1 : 5.7;
      const parts: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material; key: string }> = [];

      const addP = (
        geo: THREE.BufferGeometry,
        mat: THREE.Material,
        key: string,
        x: number,
        y: number,
        z: number,
        rx = 0,
        ry = 0,
        rz = 0
      ) => {
        if (rx !== 0) geo.rotateX(rx);
        if (ry !== 0) geo.rotateY(ry);
        if (rz !== 0) geo.rotateZ(rz);
        geo.translate(x, y, z);
        parts.push({ geo, mat, key });
      };

      // 1. Riveted Steel Underframe, Buffer Beams, Battery/Brake Cylinders & Detailed 2-Axle Wheel Bogies
      addP(new THREE.BoxGeometry(1.86, 0.24, len), darkTrimMat, 'dark', 0, 0.42, 0);
      addP(new THREE.BoxGeometry(1.94, 0.08, len + 0.04), darkTrimMat, 'dark', 0, 0.54, 0);
      // End buffer beams & couplers
      for (const endSign of [-1, 1]) {
        const ez = endSign * (len * 0.5 + 0.03);
        addP(new THREE.BoxGeometry(1.92, 0.26, 0.10), darkTrimMat, 'dark', 0, 0.42, ez);
        for (const bx of [-0.64, 0.64]) {
          addP(new THREE.CylinderGeometry(0.08, 0.10, 0.16, 8), darkTrimMat, 'dark', bx, 0.42, ez + endSign * 0.08, Math.PI / 2);
          addP(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 10), brassMat, 'brass', bx, 0.42, ez + endSign * 0.16, Math.PI / 2);
        }
      }
      // Under-slung air-brake reservoir tank & battery box
      addP(new THREE.CylinderGeometry(0.16, 0.16, 1.05, 10), darkTrimMat, 'dark', -0.42, 0.26, -0.35, Math.PI / 2);
      addP(new THREE.BoxGeometry(0.58, 0.24, 0.88), darkTrimMat, 'dark', 0.38, 0.27, 0.35);

      // 2 Detailed 2-Axle Railway Bogies per coach
      for (const bogieZ of [-len * 0.30, len * 0.30]) {
        addP(new THREE.BoxGeometry(1.62, 0.14, 1.38), darkTrimMat, 'dark', 0, 0.30, bogieZ);
        for (const side of [-1, 1]) {
          const sx = side * 0.78;
          // Bogie side equalizer frame + central bolster coil springs
          addP(new THREE.BoxGeometry(0.08, 0.16, 1.46), darkTrimMat, 'dark', sx, 0.28, bogieZ);
          addP(new THREE.CylinderGeometry(0.065, 0.065, 0.20, 8), brassMat, 'brass', sx * 0.96, 0.28, bogieZ - 0.10);
          addP(new THREE.CylinderGeometry(0.065, 0.065, 0.20, 8), brassMat, 'brass', sx * 0.96, 0.28, bogieZ + 0.10);
          for (const axleOff of [-0.48, 0.48]) {
            const wz = bogieZ + axleOff;
            // Flanged steel wheel + inner flange + outer axle journal box
            addP(new THREE.CylinderGeometry(0.28, 0.28, 0.11, 14), darkTrimMat, 'dark', side * 0.68, 0.24, wz, 0, 0, Math.PI / 2);
            addP(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 14), darkTrimMat, 'dark', side * 0.62, 0.24, wz, 0, 0, Math.PI / 2);
            addP(new THREE.BoxGeometry(0.12, 0.18, 0.18), darkTrimMat, 'dark', side * 0.84, 0.25, wz);
          }
        }
      }

      // 2. Lower Crimson Waist Paneling with Vertical Rib Pilasters, Belt Rail & Brass Waist Stripe
      const bodyLen = len - 0.14;
      addP(new THREE.BoxGeometry(1.90, 0.78, bodyLen), crimsonMat, 'crimson', 0, 0.94, 0);
      addP(new THREE.BoxGeometry(1.95, 0.09, bodyLen + 0.04), crimsonMat, 'crimson', 0, 1.34, 0);
      addP(new THREE.BoxGeometry(1.96, 0.04, bodyLen + 0.05), brassMat, 'brass', 0, 1.28, 0);

      // Vertical riveted paneling pilasters along the crimson lower hull
      const winCount = 5;
      const winBaySpan = (bodyLen - 0.96) / winCount;
      for (let p = 0; p <= winCount; p++) {
        const pz = -winCount * 0.5 * winBaySpan + p * winBaySpan;
        addP(new THREE.BoxGeometry(1.93, 0.76, 0.06), crimsonMat, 'crimson', 0, 0.94, pz);
      }

      // 3. Upper Cream Window Tier with True Recessed Dark Reflective Glass, 3D Mullions & Warm Interior Glow
      // Continuous upper letterboard frieze above windows
      addP(new THREE.BoxGeometry(1.90, 0.20, bodyLen), creamMat, 'cream', 0, 2.02, 0);
      addP(new THREE.BoxGeometry(1.94, 0.05, bodyLen + 0.04), woodTrimMat, 'wood', 0, 1.92, 0);

      // End vestibule corner bulkheads & recessed vestibule doors with boarding steps
      for (const endSign of [-1, 1]) {
        const cornerZ = endSign * (bodyLen * 0.5 - 0.24);
        addP(new THREE.BoxGeometry(1.90, 0.58, 0.48), creamMat, 'cream', 0, 1.63, cornerZ);
        // Vestibule door recessed in corner bay + upper door glass + brass grab rails + steel step
        addP(new THREE.BoxGeometry(1.82, 1.24, 0.34), woodTrimMat, 'wood', 0, 1.22, cornerZ);
        addP(new THREE.BoxGeometry(1.85, 0.46, 0.22), glassMat, 'glass', 0, 1.62, cornerZ);
        addP(new THREE.BoxGeometry(1.98, 0.05, 0.36), darkTrimMat, 'dark', 0, 0.34, cornerZ);
      }

      // Recessed dark reflective glass sheet (x = ±0.86, recessed 4cm inside outer cream pillars at x = ±0.95)
      addP(new THREE.BoxGeometry(1.72, 0.56, bodyLen - 0.92), glassMat, 'glass', 0, 1.63, 0);
      // Dark interior compartment depth core + warm ceiling lamp strip behind the glass
      addP(new THREE.BoxGeometry(1.44, 0.48, bodyLen - 1.02), interiorDarkMat, 'interiorDark', 0, 1.62, 0);
      addP(new THREE.BoxGeometry(0.45, 0.12, bodyLen - 1.15), interiorGlowMat, 'glow', 0, 1.82, 0);

      // Outer cream window pillars, 3D mahogany casement frames, arched transom bar, center mullion & draped interior curtains
      for (let w = 0; w <= winCount; w++) {
        const pillarZ = -winCount * 0.5 * winBaySpan + w * winBaySpan;
        addP(new THREE.BoxGeometry(1.90, 0.58, 0.15), creamMat, 'cream', 0, 1.63, pillarZ);
        if (w < winCount) {
          const wz = pillarZ + winBaySpan * 0.5;
          const winOpenW = winBaySpan - 0.15;
          // Projecting mahogany window sill & top transom bar
          addP(new THREE.BoxGeometry(1.95, 0.05, winOpenW + 0.06), woodTrimMat, 'wood', 0, 1.37, wz);
          addP(new THREE.BoxGeometry(1.80, 0.035, winOpenW), woodTrimMat, 'wood', 0, 1.76, wz);
          // Center vertical mullion bar + brass sash latch
          addP(new THREE.BoxGeometry(1.78, 0.54, 0.035), woodTrimMat, 'wood', 0, 1.63, wz);
          // Warm interior draped side curtains & passenger seat back silhouettes just inside the glass (x = ±0.81)
          addP(new THREE.BoxGeometry(1.62, 0.50, 0.11), interiorGlowMat, 'glow', 0, 1.63, wz - winOpenW * 0.34);
          addP(new THREE.BoxGeometry(1.62, 0.50, 0.11), interiorGlowMat, 'glow', 0, 1.63, wz + winOpenW * 0.34);
          addP(new THREE.BoxGeometry(1.58, 0.24, 0.10), woodTrimMat, 'wood', 0, 1.46, wz);
        }
      }

      // 4. Rounded Clerestory Roof with Ventilation Louvers, Cowls & Diamond Rooftop Pantograph
      // Cambered lower roof deck with rain-gutter eaves
      addP(
        new THREE.CylinderGeometry(0.98, 0.98, bodyLen + 0.12, 16, 1, false, 0, Math.PI),
        roofMat,
        'roof',
        0,
        2.08,
        0,
        Math.PI / 2,
        0,
        Math.PI / 2
      );
      addP(new THREE.BoxGeometry(2.00, 0.06, bodyLen + 0.14), darkTrimMat, 'dark', 0, 2.11, 0);

      // Raised Clerestory Monitor Roof Deck + Clerestory Transom Glass + Slatted Brass/Steel Ventilation Louvers
      const clereLen = bodyLen * 0.78;
      addP(new THREE.BoxGeometry(1.04, 0.24, clereLen), darkTrimMat, 'dark', 0, 2.96, 0);
      addP(new THREE.BoxGeometry(0.98, 0.16, clereLen - 0.16), glassMat, 'glass', 0, 2.97, 0);
      addP(new THREE.BoxGeometry(0.84, 0.12, clereLen - 0.24), interiorGlowMat, 'glow', 0, 2.96, 0);
      addP(
        new THREE.CylinderGeometry(0.55, 0.55, clereLen + 0.14, 12, 1, false, 0, Math.PI),
        roofMat,
        'roof',
        0,
        3.04,
        0,
        Math.PI / 2,
        0,
        Math.PI / 2
      );
      for (let lz = -clereLen * 0.42; lz <= clereLen * 0.42 + 0.01; lz += 0.52) {
        addP(new THREE.BoxGeometry(1.08, 0.18, 0.06), brassMat, 'brass', 0, 2.97, lz);
        addP(new THREE.BoxGeometry(1.07, 0.03, 0.36), darkTrimMat, 'dark', 0, 3.01, lz);
        addP(new THREE.BoxGeometry(1.07, 0.03, 0.36), darkTrimMat, 'dark', 0, 2.94, lz);
      }
      // Rooftop torpedo ventilator cowls
      for (const vz of [-clereLen * 0.32, 0, clereLen * 0.32]) {
        addP(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8), darkTrimMat, 'dark', 0, 3.62, vz);
        addP(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), darkTrimMat, 'dark', 0, 3.70, vz);
      }

      // Accordion gangway bellows connecting coaches
      if (c < carCount - 1) {
        addP(new THREE.BoxGeometry(1.24, 1.56, 0.26), darkTrimMat, 'dark', 0, 1.32, -len * 0.5 - 0.08);
      }

      // 5. Front & Rear Driver Cab Windshields, Cowcatcher Pilot, Brass Headlamps & Diamond Pantograph
      if (c === 0 || c === carCount - 1) {
        const dirSign = c === 0 ? 1 : -1;
        const fz = dirSign * (bodyLen * 0.5 + 0.01);
        // 3-Pane Recessed Driver Cab Windshield + Brass Frame & Wipers + Warm Cab Glow
        addP(new THREE.BoxGeometry(1.52, 0.54, 0.08), woodTrimMat, 'wood', 0, 1.64, fz - dirSign * 0.02);
        addP(new THREE.BoxGeometry(1.42, 0.46, 0.06), glassMat, 'glass', 0, 1.64, fz);
        addP(new THREE.BoxGeometry(1.28, 0.40, 0.06), interiorGlowMat, 'glow', 0, 1.64, fz - dirSign * 0.04);
        addP(new THREE.BoxGeometry(0.05, 0.50, 0.09), brassMat, 'brass', -0.44, 1.64, fz + dirSign * 0.01);
        addP(new THREE.BoxGeometry(0.05, 0.50, 0.09), brassMat, 'brass', 0.44, 1.64, fz + dirSign * 0.01);

        // Central Brass Headlamp with Flared Bezel & Glowing Emissive Lens + Twin Brass Marker Lamps
        addP(new THREE.CylinderGeometry(0.20, 0.24, 0.24, 14), brassMat, 'brass', 0, 1.02, fz + dirSign * 0.10, Math.PI / 2);
        addP(new THREE.SphereGeometry(0.16, 12, 10), headlampLensMat, 'lens', 0, 1.02, fz + dirSign * 0.18);
        for (const mx of [-0.66, 0.66]) {
          addP(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 10), brassMat, 'brass', mx, 0.78, fz + dirSign * 0.06, Math.PI / 2);
          addP(new THREE.SphereGeometry(0.065, 8, 8), headlampLensMat, 'lens', mx, 0.78, fz + dirSign * 0.11);
        }

        // Illuminated Destination Roll-Sign Box above the cab windshield
        addP(new THREE.BoxGeometry(0.92, 0.18, 0.12), darkTrimMat, 'dark', 0, 2.02, fz + dirSign * 0.03);
        addP(new THREE.BoxGeometry(0.82, 0.12, 0.14), headlampLensMat, 'lens', 0, 2.02, fz + dirSign * 0.03);

        // Slatted steel cowcatcher / pilot grille beneath the front buffer beam
        addP(new THREE.BoxGeometry(1.68, 0.22, 0.18), darkTrimMat, 'dark', 0, 0.22, fz + dirSign * 0.10, dirSign * 0.35, 0, 0);

        // Detailed Diamond-Frame Rooftop Pantograph
        const pantoZ = -dirSign * 0.65;
        addP(new THREE.BoxGeometry(1.12, 0.07, 0.92), darkTrimMat, 'dark', 0, 3.60, pantoZ);
        for (const ix of [-0.46, 0.46]) {
          for (const iz of [-0.36, 0.36]) {
            addP(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), creamMat, 'cream', ix, 3.68, pantoZ + iz);
          }
          // Lower & upper diamond scissor arms
          addP(new THREE.BoxGeometry(0.04, 0.56, 0.04), darkTrimMat, 'dark', ix, 3.92, pantoZ - 0.18, 0.52, 0, 0);
          addP(new THREE.BoxGeometry(0.04, 0.56, 0.04), darkTrimMat, 'dark', ix, 3.92, pantoZ + 0.18, -0.52, 0, 0);
          addP(new THREE.BoxGeometry(0.035, 0.54, 0.035), darkTrimMat, 'dark', ix, 4.34, pantoZ - 0.18, -0.52, 0, 0);
          addP(new THREE.BoxGeometry(0.035, 0.54, 0.035), darkTrimMat, 'dark', ix, 4.34, pantoZ + 0.18, 0.52, 0, 0);
        }
        // Pantograph knee crossbar & top brass contact collector bow
        addP(new THREE.BoxGeometry(0.98, 0.04, 0.04), darkTrimMat, 'dark', 0, 4.14, pantoZ - 0.36);
        addP(new THREE.BoxGeometry(0.98, 0.04, 0.04), darkTrimMat, 'dark', 0, 4.14, pantoZ + 0.36);
        addP(new THREE.BoxGeometry(1.36, 0.05, 0.14), brassMat, 'brass', 0, 4.58, pantoZ);

        // Lead Vintage Locomotive Brass-Trimmed Smokestack Chimney & Steam Dome (emits steam puffs)
        if (c === 0) {
          addP(new THREE.CylinderGeometry(0.16, 0.13, 0.66, 12), darkTrimMat, 'dark', 0, 3.48, 1.55);
          addP(new THREE.CylinderGeometry(0.22, 0.17, 0.12, 12), brassMat, 'brass', 0, 3.82, 1.55);
          addP(new THREE.SphereGeometry(0.26, 12, 8), brassMat, 'brass', 0, 3.24, 0.62);
          addP(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), brassMat, 'brass', 0.24, 3.45, 0.62);
        }
      }

      buildMergedCarParts(parts, car, `SeaTrainCar_${c + 1}`);
      this.seaTrainCars.push(car);
      trainRoot.add(car);
    }

    // Animated Volumetric Noise-Eroded Steam Plumes (InstancedMesh billboard ring buffer)
    const puffCount = 48;
    const puffGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const puffLives = new Float32Array(puffCount).fill(1.0);
    const puffSeeds = new Float32Array(puffCount);
    for (let i = 0; i < puffCount; i++) {
      puffSeeds[i] = ((i * 1.718) % 6.28318);
    }
    this.trainSmokeLifeAttr = new THREE.InstancedBufferAttribute(puffLives, 1);
    this.trainSmokeLifeAttr.setUsage(THREE.DynamicDrawUsage);
    puffGeo.setAttribute('aPuffLife', this.trainSmokeLifeAttr);
    puffGeo.setAttribute('aPuffSeed', new THREE.InstancedBufferAttribute(puffSeeds, 1));

    this.trainSmokeMaterial = createGhibliTrainSteamMaterial();
    this.trainSmokeMesh = new THREE.InstancedMesh(puffGeo, this.trainSmokeMaterial, puffCount);
    this.trainSmokeMesh.name = 'GhibliTrainSteamPuffs';
    this.trainSmokeMesh.frustumCulled = false;
    this.trainSmokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trainSmokeMesh.renderOrder = 3;

    this.trainSmokePuffs = [];
    for (let i = 0; i < puffCount; i++) {
      this.trainSmokePuffs.push({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 99,
        maxAge: 3.8,
        scale: 0.001
      });
    }
    trainRoot.add(this.trainSmokeMesh);

    this.scene.add(trainRoot);
    this.updateSeaTrain(0, 0);
  }

export function updateSeaTrain(this: GhibliValleyScene, elapsedTime: number, deltaTime = 0): void {
    if (!this.seaTrainCurve || this.seaTrainCars.length === 0) return;

    const speed = 0.016;
    const headU = 0.05 + ((elapsedTime * speed + 0.285) % 0.90);
    const carSpacingU = 0.0195;

    for (let i = 0; i < this.seaTrainCars.length; i++) {
      const car = this.seaTrainCars[i];
      const u = Math.max(0.004, Math.min(0.996, headU - i * carSpacingU));
      this.seaTrainCurve.getPointAt(u, this.tmpTrainPos);
      this.seaTrainCurve.getTangentAt(u, this.tmpTrainTan);
      car.position.copy(this.tmpTrainPos);
      car.lookAt(
        this.tmpTrainPos.x + this.tmpTrainTan.x,
        this.tmpTrainPos.y + this.tmpTrainTan.y,
        this.tmpTrainPos.z + this.tmpTrainTan.z
      );
    }

    if (this.trainSmokeMaterial) {
      this.trainSmokeMaterial.uniforms.uTime.value = elapsedTime;
    }

    // Update volumetric steam puffs trailing behind locomotive car 0
    if (this.trainSmokeMesh && this.trainSmokePuffs.length > 0 && this.seaTrainCars[0]) {
      const leadCar = this.seaTrainCars[0];
      leadCar.updateMatrixWorld(true);
      this.tmpChimneyWorld.copy(this.trainChimneyLocalPos).applyMatrix4(leadCar.matrixWorld);

      const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
      const windSpeed = this.currentConfig?.wind?.speed ?? 2.2;
      const wLen = Math.hypot(windArr[0], windArr[2] ?? windArr[1]) || 1;
      const wx = (windArr[0] / wLen) * (0.48 + windSpeed * 0.36);
      const wz = ((windArr[2] ?? windArr[1]) / wLen) * (0.48 + windSpeed * 0.36);

      const puffCount = this.trainSmokePuffs.length;
      if (deltaTime <= 0) {
        // Pre-seed initial steam plume behind the chimney on frame 0
        for (let i = 0; i < 20; i++) {
          const p = this.trainSmokePuffs[i];
          const age = i * 0.16;
          p.age = age;
          p.maxAge = 3.6;
          p.vx = wx - this.tmpTrainTan.x * 1.4;
          p.vy = 1.35;
          p.vz = wz - this.tmpTrainTan.z * 1.4;
          p.x = this.tmpChimneyWorld.x + p.vx * age;
          p.y = this.tmpChimneyWorld.y + p.vy * age;
          p.z = this.tmpChimneyWorld.z + p.vz * age;
          p.scale = 0.72 + age * 0.85;
        }
      } else {
        const dt = Math.min(Math.max(deltaTime, 0.001), 0.1);
        this.trainSmokeSpawnAccum += dt;
        const spawnInterval = 0.09;
        while (this.trainSmokeSpawnAccum >= spawnInterval) {
          this.trainSmokeSpawnAccum -= spawnInterval;
          const p = this.trainSmokePuffs[this.trainSmokeHead];
          this.trainSmokeHead = (this.trainSmokeHead + 1) % puffCount;
          const jitter = Math.sin(elapsedTime * 11.7 + this.trainSmokeHead * 1.9);
          const jitter2 = Math.cos(elapsedTime * 9.3 + this.trainSmokeHead * 2.7);
          p.x = this.tmpChimneyWorld.x + jitter * 0.08;
          p.y = this.tmpChimneyWorld.y + 0.05;
          p.z = this.tmpChimneyWorld.z + jitter2 * 0.08;
          p.vx = wx - this.tmpTrainTan.x * 0.9 + jitter * 0.25;
          p.vy = 1.45 + Math.abs(jitter2) * 0.35;
          p.vz = wz - this.tmpTrainTan.z * 0.9 + jitter2 * 0.25;
          p.age = 0;
          p.maxAge = 3.4 + Math.abs(jitter) * 0.8;
          p.scale = 0.68;
        }

        for (let i = 0; i < puffCount; i++) {
          const p = this.trainSmokePuffs[i];
          if (p.age < p.maxAge) {
            p.age += dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.vx += (wx - p.vx) * dt * 0.65;
            p.vz += (wz - p.vz) * dt * 0.65;
            p.vy = Math.max(0.42, p.vy - dt * 0.18);
          }
        }
      }

      for (let i = 0; i < puffCount; i++) {
        const p = this.trainSmokePuffs[i];
        const t = p.age / Math.max(0.01, p.maxAge);
        if (t >= 1.0 || !Number.isFinite(p.x)) {
          this.tmpPos.set(0, -100, 0);
          this.tmpScale.setScalar(0.0001);
          if (this.trainSmokeLifeAttr) this.trainSmokeLifeAttr.setX(i, 1.0);
        } else {
          const s = 0.68 + t * 2.55;
          this.tmpPos.set(p.x, p.y, p.z);
          this.tmpScale.setScalar(s);
          if (this.trainSmokeLifeAttr) this.trainSmokeLifeAttr.setX(i, t);
        }
        this.tmpQuat.identity();
        this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.trainSmokeMesh.setMatrixAt(i, this.tmpMat);
      }
      this.trainSmokeMesh.instanceMatrix.needsUpdate = true;
      if (this.trainSmokeLifeAttr) this.trainSmokeLifeAttr.needsUpdate = true;
    }
  }

export function buildCoastalSailboats(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const riggingMat = new THREE.MeshStandardMaterial({
      color: '#3a342c',
      roughness: 0.72,
      metalness: 0.25
    });

    const boatSpecs = [
      { x: -34.0, z: -60.0, rotY: 0.48, scale: 1.22, phase: 0.4, speed: 0.22, radius: 3.4, hullColor: '#7a4b2a', trimColor: '#efe5d0', sailColor: '#f5eedc', pennantColor: '#b83830' },
      { x: 6.0, z: -72.0, rotY: -0.32, scale: 1.32, phase: 2.1, speed: 0.18, radius: 4.2, hullColor: '#243c5a', trimColor: '#e6d8be', sailColor: '#c46a3b', pennantColor: '#e6b84d' },
      { x: 42.0, z: -58.0, rotY: -0.68, scale: 1.18, phase: 4.0, speed: 0.25, radius: 3.1, hullColor: '#2e5854', trimColor: '#f2ead8', sailColor: '#e9dec4', pennantColor: '#3a7a9e' },
      // Mid-distance western cove sloop & distant bay ketches for atmospheric maritime depth
      { x: -78.0, z: -80.0, rotY: 0.84, scale: 1.16, phase: 1.3, speed: 0.20, radius: 3.8, hullColor: '#6d3028', trimColor: '#eadcc6', sailColor: '#d99652', pennantColor: '#f2ead8' },
      { x: -18.0, z: -128.0, rotY: -0.52, scale: 1.48, phase: 3.2, speed: 0.15, radius: 4.8, hullColor: '#4e3524', trimColor: '#d8ceb8', sailColor: '#f2ead8', pennantColor: '#b83830' },
      { x: 68.0, z: -142.0, rotY: 0.62, scale: 1.54, phase: 5.1, speed: 0.14, radius: 5.0, hullColor: '#2c4866', trimColor: '#efe5d0', sailColor: '#cb7a48', pennantColor: '#e6b84d' }
    ];

    const fleetGroup = new THREE.Group();
    fleetGroup.name = 'CoastalSailboatFleet';

    boatSpecs.forEach((spec, idx) => {
      const hullWoodMat = applyWorldSpaceWeathering(
        new THREE.MeshStandardMaterial({
          map: pbr.timberWood.map,
          color: spec.hullColor,
          normalMap: pbr.timberWood.normalMap,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughnessMap: pbr.timberWood.roughnessMap,
          roughness: 0.66
        }),
        {
          macroScale: 0.35,
          mossHeight: GHIBLI_SEA_LEVEL + 0.15,
          mossColor: '#315226',
          dampRoughness: 0.26,
          dirtTint: '#362618'
        }
      );
      const trimCreamMat = new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: spec.trimColor,
        roughness: 0.62
      });
      const sailMat = new THREE.MeshStandardMaterial({
        map: pbr.wovenCanvas.map,
        color: spec.sailColor,
        normalMap: pbr.wovenCanvas.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.86,
        side: THREE.DoubleSide
      });
      const boat = new THREE.Group();
      boat.name = `CoastalSailboat_${idx + 1}`;
      boat.scale.setScalar(spec.scale);

      const woodGeos: THREE.BufferGeometry[] = [];
      const creamGeos: THREE.BufferGeometry[] = [];
      const sailGeos: THREE.BufferGeometry[] = [];
      const rigGeos: THREE.BufferGeometry[] = [];

      // Sculpted double-ended wooden boat hull
      const hullGeo = new THREE.CylinderGeometry(0.95, 0.58, 4.6, 12, 4);
      hullGeo.rotateX(Math.PI / 2);
      hullGeo.scale(1.0, 0.52, 1.0);
      const hPos = hullGeo.attributes.position;
      for (let i = 0; i < hPos.count; i++) {
        const vx = hPos.getX(i);
        const vy = hPos.getY(i);
        const vz = hPos.getZ(i);
        const zNorm = vz / 2.3;
        const taper = Math.max(0.12, 1.0 - Math.pow(Math.abs(zNorm), 1.65) * 0.85);
        const sheer = Math.pow(zNorm, 2.0) * 0.18;
        hPos.setXYZ(i, vx * taper, (vy > 0 ? 0.22 : vy) + sheer, vz);
      }
      hullGeo.computeVertexNormals();
      hullGeo.translate(0, 0.12, 0);
      woodGeos.push(prepareForMerge(hullGeo));
      hullGeo.dispose();

      // Painted cream gunwale trim & cozy cabin trunk
      const gunwale = new THREE.BoxGeometry(1.56, 0.12, 3.6);
      gunwale.translate(0, 0.34, -0.1);
      creamGeos.push(prepareForMerge(gunwale));
      gunwale.dispose();

      const cabin = new THREE.BoxGeometry(1.08, 0.42, 1.45);
      cabin.translate(0, 0.52, 0.15);
      creamGeos.push(prepareForMerge(cabin));
      cabin.dispose();

      const cabinRoof = new THREE.BoxGeometry(1.16, 0.08, 1.56);
      cabinRoof.translate(0, 0.75, 0.15);
      woodGeos.push(prepareForMerge(cabinRoof));
      cabinRoof.dispose();

      // Tapered wooden mast, main boom, gaff spar & bowsprit
      const mast = new THREE.CylinderGeometry(0.04, 0.075, 6.2, 8);
      mast.translate(0, 3.2, 0.65);
      woodGeos.push(prepareForMerge(mast));
      mast.dispose();

      const boom = new THREE.CylinderGeometry(0.035, 0.045, 2.95, 6);
      boom.rotateX(Math.PI / 2);
      boom.rotateY(0.18);
      boom.translate(-0.26, 1.15, -0.78);
      woodGeos.push(prepareForMerge(boom));
      boom.dispose();

      const bowsprit = new THREE.CylinderGeometry(0.03, 0.05, 1.45, 6);
      bowsprit.rotateX(Math.PI * 0.42);
      bowsprit.translate(0, 0.52, 2.45);
      woodGeos.push(prepareForMerge(bowsprit));
      bowsprit.dispose();

      // Billowing curved white mainsail + triangular foresail jib
      const mainSail = new THREE.PlaneGeometry(2.55, 4.35, 8, 10);
      const msPos = mainSail.attributes.position;
      for (let i = 0; i < msPos.count; i++) {
        const sx = msPos.getX(i);
        const sy = msPos.getY(i);
        const u = (sx + 1.275) / 2.55;
        const v = (sy + 2.175) / 4.35;
        // Taper top of sail and curve belly outward in the sea breeze
        const widthTaper = 1.0 - v * 0.36;
        const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.38;
        msPos.setXYZ(i, belly, sy, (u * widthTaper - 0.5) * 2.55);
      }
      mainSail.computeVertexNormals();
      mainSail.rotateY(0.18);
      mainSail.translate(-0.22, 3.38, -0.62);
      sailGeos.push(prepareForMerge(mainSail));
      mainSail.dispose();

      const jibSail = new THREE.PlaneGeometry(1.55, 3.6, 6, 8);
      const jbPos = jibSail.attributes.position;
      for (let i = 0; i < jbPos.count; i++) {
        const sx = jbPos.getX(i);
        const sy = jbPos.getY(i);
        const u = (sx + 0.775) / 1.55;
        const v = (sy + 1.8) / 3.6;
        const triSpan = Math.max(0.04, 1.0 - v);
        const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.24;
        jbPos.setXYZ(i, belly, sy, (u * triSpan) * 1.55 - v * 0.65);
      }
      jibSail.computeVertexNormals();
      jibSail.rotateY(0.14);
      jibSail.translate(-0.08, 2.75, 1.38);
      sailGeos.push(prepareForMerge(jibSail));
      jibSail.dispose();

      // Standing mast rigging stays (forestay to bowsprit, backstay to stern, port/starboard shrouds)
      const addBoatStay = (a: [number, number, number], b: [number, number, number]) => {
        const va = new THREE.Vector3(...a);
        const vb = new THREE.Vector3(...b);
        const stayCurve = new THREE.LineCurve3(va, vb);
        const stayGeo = new THREE.TubeGeometry(stayCurve, 4, 0.011, 4, false);
        rigGeos.push(prepareForMerge(stayGeo));
        stayGeo.dispose();
      };
      addBoatStay([0, 6.05, 0.65], [0, 0.72, 3.0]);
      addBoatStay([0, 6.05, 0.65], [0, 0.42, -2.15]);
      addBoatStay([0, 5.4, 0.65], [-0.74, 0.36, 0.45]);
      addBoatStay([0, 5.4, 0.65], [0.74, 0.36, 0.45]);

      const attachB = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string) => {
        const merged = mergeGeometries(list, false);
        list.forEach((g) => g.dispose());
        if (merged) {
          const m = new THREE.Mesh(merged, mat);
          m.name = name;
          m.castShadow = true;
          m.receiveShadow = true;
          boat.add(m);
        }
      };
      attachB(woodGeos, hullWoodMat, `SailboatHull_${idx + 1}`);
      attachB(creamGeos, trimCreamMat, `SailboatTrim_${idx + 1}`);
      attachB(sailGeos, sailMat, `SailboatSails_${idx + 1}`);
      attachB(rigGeos, riggingMat, `SailboatRigging_${idx + 1}`);

      const distinctPennantMat = new THREE.MeshStandardMaterial({
        color: spec.pennantColor,
        roughness: 0.65,
        side: THREE.DoubleSide
      });
      const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 4), distinctPennantMat);
      pennant.rotation.z = Math.PI / 2;
      pennant.position.set(-0.34, 6.26, 0.65);
      boat.add(pennant);

      const wakeMat = new THREE.MeshBasicMaterial({
        color: '#eef9ff',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const wakeRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.85, 24), wakeMat);
      wakeRing.rotation.x = -Math.PI / 2;
      wakeRing.scale.set(0.75, 1.65, 1.0);
      wakeRing.position.set(0, 0.06, -0.35);
      boat.add(wakeRing);

      fleetGroup.add(boat);
      this.sailboats.push({
        group: boat,
        wakeRing,
        baseX: spec.x,
        baseZ: spec.z,
        baseRotY: spec.rotY,
        phase: spec.phase,
        speed: spec.speed,
        radius: spec.radius
      });
    });

    this.scene.add(fleetGroup);
    this.updateSailboats(0);
  }
