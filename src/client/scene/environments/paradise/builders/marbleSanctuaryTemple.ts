import * as THREE from 'three';
import {
  createCelestialMedallionMaterial
} from '../../../shaders/paradiseShader';
import {
  applyBoxPlanarUVs,
  getParadiseHeight,
  mergeNormalizedParts,
  normalizeForMerge,
  ParadiseScene
} from '../ParadiseScene';

export function addCorinthianColumnParts(this: ParadiseScene, marbleParts: THREE.BufferGeometry[], bronzeParts: THREE.BufferGeometry[], colX: number, baseY: number, colZ: number, shaftH: number, shaftRadius: number, yaw = 0): number {
    const s = shaftRadius / 0.30;
    const plinth = applyBoxPlanarUVs(new THREE.BoxGeometry(1.04 * s, 0.18, 1.04 * s), 0.65);
    plinth.rotateY(yaw);
    plinth.translate(colX, baseY + 0.09, colZ);
    marbleParts.push(normalizeForMerge(plinth));

    const subPlinth = applyBoxPlanarUVs(new THREE.BoxGeometry(0.90 * s, 0.10, 0.90 * s), 0.65);
    subPlinth.rotateY(yaw);
    subPlinth.translate(colX, baseY + 0.23, colZ);
    marbleParts.push(normalizeForMerge(subPlinth));

    const atticProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.45 * s, 0.0),
      new THREE.Vector2(0.46 * s, 0.07),
      new THREE.Vector2(0.40 * s, 0.11),
      new THREE.Vector2(0.37 * s, 0.16),
      new THREE.Vector2(0.40 * s, 0.21),
      new THREE.Vector2(0.33 * s, 0.26),
      new THREE.Vector2(0.0, 0.26)
    ];
    const atticBase = applyBoxPlanarUVs(new THREE.LatheGeometry(atticProfile, 48), 0.7);
    atticBase.translate(colX, baseY + 0.28, colZ);
    marbleParts.push(normalizeForMerge(atticBase));

    const baseCollar = new THREE.TorusGeometry(0.35 * s, 0.032 * s, 12, 48);
    baseCollar.rotateX(Math.PI / 2);
    baseCollar.translate(colX, baseY + 0.54, colZ);
    bronzeParts.push(normalizeForMerge(baseCollar));

    const innerShaftH = Math.max(1.2, shaftH - 0.16);
    const shaft = new THREE.CylinderGeometry(shaftRadius * 0.88, shaftRadius, innerShaftH, 48, 4, false);
    const sPos = shaft.attributes.position;
    for (let vi = 0; vi < sPos.count; vi++) {
      const vx = sPos.getX(vi);
      const vy = sPos.getY(vi);
      const vz = sPos.getZ(vi);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.04) {
        const theta = Math.atan2(vz, vx);
        const yNorm = (vy + innerShaftH * 0.5) / innerShaftH;
        const env = Math.sin(Math.max(0, Math.min(1, yNorm)) * Math.PI);
        const flute = 1.0 - 0.045 * env * (0.5 + 0.5 * Math.cos(theta * 16.0));
        const entasis = 1.0 + 0.022 * Math.sin(yNorm * Math.PI);
        sPos.setX(vi, vx * flute * entasis);
        sPos.setZ(vi, vz * flute * entasis);
      }
    }
    shaft.computeVertexNormals();
    applyBoxPlanarUVs(shaft, 0.72);
    shaft.translate(colX, baseY + 0.54 + innerShaftH * 0.5, colZ);
    marbleParts.push(normalizeForMerge(shaft));

    const capBaseY = baseY + 0.54 + innerShaftH;
    const neckAstragal = new THREE.TorusGeometry(shaftRadius * 0.92, 0.036 * s, 12, 48);
    neckAstragal.rotateX(Math.PI / 2);
    neckAstragal.translate(colX, capBaseY, colZ);
    bronzeParts.push(normalizeForMerge(neckAstragal));

    const bellProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28 * s, 0.0),
      new THREE.Vector2(0.31 * s, 0.07 * s),
      new THREE.Vector2(0.35 * s, 0.18 * s),
      new THREE.Vector2(0.44 * s, 0.34 * s),
      new THREE.Vector2(0.50 * s, 0.44 * s),
      new THREE.Vector2(0.46 * s, 0.48 * s),
      new THREE.Vector2(0.0, 0.48 * s)
    ];
    const capBell = new THREE.LatheGeometry(bellProfile, 48);
    capBell.translate(colX, capBaseY + 0.01, colZ);
    bronzeParts.push(normalizeForMerge(capBell));

    const acanthusBand = new THREE.TorusGeometry(0.40 * s, 0.032 * s, 10, 48);
    acanthusBand.rotateX(Math.PI / 2);
    acanthusBand.translate(colX, capBaseY + 0.25 * s, colZ);
    bronzeParts.push(normalizeForMerge(acanthusBand));

    for (let v = 0; v < 4; v++) {
      const va = yaw + (v * Math.PI) / 2 + Math.PI / 4;
      const vol = new THREE.TorusGeometry(0.075 * s, 0.022 * s, 10, 20);
      vol.rotateY(-va);
      vol.translate(colX + Math.cos(va) * 0.41 * s, capBaseY + 0.41 * s, colZ + Math.sin(va) * 0.41 * s);
      bronzeParts.push(normalizeForMerge(vol));
    }

    const abacusY = capBaseY + 0.49 * s;
    const abacus = applyBoxPlanarUVs(new THREE.BoxGeometry(0.98 * s, 0.16, 0.98 * s), 0.65);
    abacus.rotateY(yaw);
    abacus.translate(colX, abacusY + 0.08, colZ);
    marbleParts.push(normalizeForMerge(abacus));

    const abacusCap = applyBoxPlanarUVs(new THREE.BoxGeometry(1.08 * s, 0.08, 1.08 * s), 0.65);
    abacusCap.rotateY(yaw);
    abacusCap.translate(colX, abacusY + 0.20, colZ);
    marbleParts.push(normalizeForMerge(abacusCap));

    return abacusY + 0.24;
  }

export function addCofferedStoneDomeParts(this: ParadiseScene, marbleParts: THREE.BufferGeometry[], bronzeParts: THREE.BufferGeometry[], cx: number, domeBaseY: number, cz: number, domeRadius: number, ribCount: number, oculusRadius: number, finialHeight = 1.4): void {
    // Solid upper stone coffered cupola shell (leaves arched clerestory lunettes open around base & oculus open at top!)
    const phiStart = Math.PI * 0.16;
    const phiEnd = Math.PI * 0.42;
    const cupolaOuter = new THREE.SphereGeometry(domeRadius, 48, 18, 0, Math.PI * 2, Math.PI * 0.5 - phiEnd, phiEnd - phiStart);
    cupolaOuter.scale(1.0, 0.90, 1.0);
    applyBoxPlanarUVs(cupolaOuter, 0.48);
    cupolaOuter.translate(cx, domeBaseY, cz);
    marbleParts.push(normalizeForMerge(cupolaOuter));

    const cupolaInner = new THREE.SphereGeometry(domeRadius - 0.18, 48, 16, 0, Math.PI * 2, Math.PI * 0.5 - phiEnd, phiEnd - phiStart);
    cupolaInner.scale(-1.0, 0.90, 1.0);
    cupolaInner.computeVertexNormals();
    applyBoxPlanarUVs(cupolaInner, 0.48);
    cupolaInner.translate(cx, domeBaseY, cz);
    marbleParts.push(normalizeForMerge(cupolaInner));

    // Lower stone collar ring at cupola springing line + open arched spandrels between ribs
    const lowerCupolaRim = applyBoxPlanarUVs(
      new THREE.TorusGeometry(Math.cos(phiStart) * domeRadius, 0.16, 12, 56),
      0.55
    );
    lowerCupolaRim.rotateX(Math.PI / 2);
    lowerCupolaRim.translate(cx, domeBaseY + Math.sin(phiStart) * domeRadius * 0.90, cz);
    marbleParts.push(normalizeForMerge(lowerCupolaRim));

    const lowerBronzeRim = new THREE.TorusGeometry(Math.cos(phiStart) * domeRadius + 0.12, 0.045, 10, 56);
    lowerBronzeRim.rotateX(Math.PI / 2);
    lowerBronzeRim.translate(cx, domeBaseY + Math.sin(phiStart) * domeRadius * 0.90, cz);
    bronzeParts.push(normalizeForMerge(lowerBronzeRim));

    // Carved marble ribs + gilded-bronze exterior rib crests + arched clerestory lunettes
    for (let i = 0; i < ribCount; i++) {
      const a0 = ((i + 0.5) / ribCount) * Math.PI * 2;
      const a1 = ((i + 1.5) / ribCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 14; s++) {
        const phi = (s / 14) * Math.PI * 0.43;
        const rr = Math.cos(phi) * domeRadius;
        const yy = domeBaseY + Math.sin(phi) * domeRadius * 0.90;
        pts.push(new THREE.Vector3(cx + Math.cos(a0) * rr, yy, cz + Math.sin(a0) * rr));
      }
      const ribCurve = new THREE.CatmullRomCurve3(pts);
      const ribGeo = applyBoxPlanarUVs(new THREE.TubeGeometry(ribCurve, 18, 0.17, 10, false), 0.6);
      marbleParts.push(normalizeForMerge(ribGeo));

      const bronzeRib = new THREE.TubeGeometry(ribCurve, 18, 0.065, 8, false);
      bronzeRib.translate(0, 0.13, 0);
      bronzeParts.push(normalizeForMerge(bronzeRib));

      // Clerestory stone arch connecting neighboring ribs across the open gallery window
      const archPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const ang = a0 + (a1 - a0) * u;
        const archLift = Math.sin(u * Math.PI) * 0.65;
        const rHere = domeRadius * (0.98 - archLift * 0.04);
        archPts.push(new THREE.Vector3(cx + Math.cos(ang) * rHere, domeBaseY + archLift, cz + Math.sin(ang) * rHere));
      }
      const spandrelArch = applyBoxPlanarUVs(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 14, 0.14, 10, false), 0.6);
      marbleParts.push(normalizeForMerge(spandrelArch));
    }

    const oculusY = domeBaseY + Math.sin(phiEnd) * domeRadius * 0.90;
    const oculusMarble = applyBoxPlanarUVs(new THREE.TorusGeometry(oculusRadius, 0.20, 12, 48), 0.6);
    oculusMarble.rotateX(Math.PI / 2);
    oculusMarble.translate(cx, oculusY, cz);
    marbleParts.push(normalizeForMerge(oculusMarble));

    const oculusBronze = new THREE.TorusGeometry(oculusRadius, 0.095, 10, 48);
    oculusBronze.rotateX(Math.PI / 2);
    oculusBronze.translate(cx, oculusY + 0.16, cz);
    bronzeParts.push(normalizeForMerge(oculusBronze));

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const crownCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx + Math.cos(a) * oculusRadius, oculusY + 0.14, cz + Math.sin(a) * oculusRadius),
        new THREE.Vector3(cx + Math.cos(a) * oculusRadius * 0.58, oculusY + finialHeight * 0.72, cz + Math.sin(a) * oculusRadius * 0.58),
        new THREE.Vector3(cx, oculusY + finialHeight, cz)
      ]);
      bronzeParts.push(normalizeForMerge(new THREE.TubeGeometry(crownCurve, 12, 0.055, 8, false)));
    }

    const finialOrb = new THREE.SphereGeometry(0.24, 20, 16);
    finialOrb.translate(cx, oculusY + finialHeight + 0.08, cz);
    bronzeParts.push(normalizeForMerge(finialOrb));

    const finialSpire = new THREE.ConeGeometry(0.09, 1.05, 16);
    finialSpire.translate(cx, oculusY + finialHeight + 0.72, cz);
    bronzeParts.push(normalizeForMerge(finialSpire));
  }

export function addCurvedMarbleBench(this: ParadiseScene, marbleParts: THREE.BufferGeometry[], bronzeParts: THREE.BufferGeometry[], cx: number, baseY: number, cz: number, yaw: number): void {
    const localPartsM: THREE.BufferGeometry[] = [];
    const localPartsB: THREE.BufferGeometry[] = [];

    const seat = applyBoxPlanarUVs(new THREE.BoxGeometry(2.35, 0.14, 0.64), 0.72);
    seat.translate(0, 0.52, 0);
    localPartsM.push(seat);

    const backrest = applyBoxPlanarUVs(new THREE.BoxGeometry(2.30, 0.42, 0.12), 0.72);
    backrest.translate(0, 0.80, -0.26);
    localPartsM.push(backrest);

    const backTrim = new THREE.BoxGeometry(2.34, 0.05, 0.15);
    backTrim.translate(0, 1.03, -0.26);
    localPartsB.push(backTrim);

    for (const sx of [-0.92, 0.92]) {
      const leg = applyBoxPlanarUVs(new THREE.BoxGeometry(0.22, 0.45, 0.56), 0.72);
      leg.translate(sx, 0.225, 0);
      localPartsM.push(leg);

      const armrest = applyBoxPlanarUVs(new THREE.BoxGeometry(0.16, 0.20, 0.60), 0.72);
      armrest.translate(sx * 1.16, 0.68, 0);
      localPartsM.push(armrest);

      const scroll = new THREE.TorusGeometry(0.08, 0.025, 8, 16);
      scroll.rotateY(Math.PI / 2);
      scroll.translate(sx * 1.16, 0.78, 0.24);
      localPartsB.push(scroll);
    }

    const xform = new THREE.Matrix4()
      .makeTranslation(cx, baseY, cz)
      .multiply(new THREE.Matrix4().makeRotationY(yaw));
    for (const gm of localPartsM) {
      gm.applyMatrix4(xform);
      marbleParts.push(normalizeForMerge(gm));
    }
    for (const gb of localPartsB) {
      gb.applyMatrix4(xform);
      bronzeParts.push(normalizeForMerge(gb));
    }
  }

export function buildMarbleSanctuaryTemple(this: ParadiseScene): void {
    const marbleMat = this.carraraMarbleMaterial!;
    const goldMat = this.polishedGoldMaterial!;
    const bronzeMat = this.gildedBronzeMaterial!;

    const cx = 0.0;
    const cz = -14.0;
    const floorY = getParadiseHeight(cx, cz);

    const marbleParts: THREE.BufferGeometry[] = [];
    const goldParts: THREE.BufferGeometry[] = [];
    const bronzeParts: THREE.BufferGeometry[] = [];

    // 1. Sculpted Stepped Stylobate Base Plinth Molding skirting the outer dais edge
    const stylobateProfile = [
      new THREE.Vector2(6.10, -0.18),
      new THREE.Vector2(6.95, -0.18),
      new THREE.Vector2(6.95, -0.04),
      new THREE.Vector2(6.72, 0.00),
      new THREE.Vector2(6.68, 0.12),
      new THREE.Vector2(6.46, 0.16),
      new THREE.Vector2(6.42, 0.25),
      new THREE.Vector2(6.10, 0.25),
      new THREE.Vector2(6.10, -0.18)
    ];
    const plinthRing = applyBoxPlanarUVs(new THREE.LatheGeometry(stylobateProfile, 64), 0.55);
    plinthRing.translate(cx, floorY + 0.02, cz);
    marbleParts.push(normalizeForMerge(plinthRing));

    const bronzeStylobateBand = new THREE.TorusGeometry(6.69, 0.036, 10, 72);
    bronzeStylobateBand.rotateX(Math.PI / 2);
    bronzeStylobateBand.translate(cx, floorY + 0.14, cz);
    bronzeParts.push(normalizeForMerge(bronzeStylobateBand));

    const goldFloorTrim = new THREE.TorusGeometry(5.6, 0.055, 10, 64);
    goldFloorTrim.rotateX(Math.PI / 2);
    goldFloorTrim.translate(cx, floorY + 0.09, cz);
    goldParts.push(normalizeForMerge(goldFloorTrim));

    // 2. 8 Fluted 48-seg Corinthian Carrara Marble Columns
    const colRadiusRing = 5.55;
    const shaftHeight = 5.4;
    let colTopY = floorY + 6.2;
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) * Math.PI) / 4.0;
      const colX = cx + Math.cos(angle) * colRadiusRing;
      const colZ = cz + Math.sin(angle) * colRadiusRing;
      colTopY = this.addCorinthianColumnParts(
        marbleParts,
        bronzeParts,
        colX,
        floorY,
        colZ,
        shaftHeight,
        0.32,
        -angle
      );
    }

    // 3. Solid Classical Molded Entablature / Architrave Crown Ring + Gilded Bronze Frieze Rosettes
    const entablatureY = colTopY + 0.30;
    const archProfile = [
      new THREE.Vector2(5.12, -0.32),
      new THREE.Vector2(5.98, -0.32),
      new THREE.Vector2(6.08, -0.20),
      new THREE.Vector2(5.96, -0.02),
      new THREE.Vector2(6.14, 0.18),
      new THREE.Vector2(6.02, 0.34),
      new THREE.Vector2(5.12, 0.34),
      new THREE.Vector2(5.12, -0.32)
    ];
    const architrave = applyBoxPlanarUVs(new THREE.LatheGeometry(archProfile, 64), 0.55);
    architrave.translate(cx, entablatureY, cz);
    marbleParts.push(normalizeForMerge(architrave));

    const friezeGoldTop = new THREE.TorusGeometry(6.00, 0.062, 10, 64);
    friezeGoldTop.rotateX(Math.PI / 2);
    friezeGoldTop.translate(cx, entablatureY + 0.34, cz);
    bronzeParts.push(normalizeForMerge(friezeGoldTop));

    const friezeBronzeMid = new THREE.TorusGeometry(6.01, 0.042, 10, 64);
    friezeBronzeMid.rotateX(Math.PI / 2);
    friezeBronzeMid.translate(cx, entablatureY + 0.02, cz);
    bronzeParts.push(normalizeForMerge(friezeBronzeMid));

    for (let ri = 0; ri < 16; ri++) {
      const a = (ri / 16) * Math.PI * 2;
      const rx = cx + Math.cos(a) * 6.04;
      const rz = cz + Math.sin(a) * 6.04;
      const rosette = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16);
      rosette.rotateZ(Math.PI / 2);
      rosette.rotateY(-a);
      rosette.translate(rx, entablatureY + 0.02, rz);
      bronzeParts.push(normalizeForMerge(rosette));
    }

    // 4. Sculpted Coffered Stone Dome with Ribbed Filigree & Arched Clerestory Windows
    this.addCofferedStoneDomeParts(marbleParts, bronzeParts, cx, entablatureY + 0.36, cz, 5.55, 8, 1.45, 1.95);

    // 5. Rich North Rotunda Interior: Stepped Celestial Altar Podium & Rotating Armillary Sphere
    const altarBase = applyBoxPlanarUVs(new THREE.CylinderGeometry(1.75, 1.95, 0.24, 48), 0.65);
    altarBase.translate(cx, floorY + 0.12, cz);
    marbleParts.push(normalizeForMerge(altarBase));

    const altarStep = applyBoxPlanarUVs(new THREE.CylinderGeometry(1.25, 1.42, 0.22, 48), 0.65);
    altarStep.translate(cx, floorY + 0.35, cz);
    marbleParts.push(normalizeForMerge(altarStep));

    const altarPedestal = applyBoxPlanarUVs(new THREE.CylinderGeometry(0.46, 0.56, 1.05, 48), 0.7);
    altarPedestal.translate(cx, floorY + 0.98, cz);
    marbleParts.push(normalizeForMerge(altarPedestal));

    const altarCap = applyBoxPlanarUVs(new THREE.BoxGeometry(1.18, 0.14, 1.18), 0.7);
    altarCap.translate(cx, floorY + 1.56, cz);
    marbleParts.push(normalizeForMerge(altarCap));

    const altarBronzeTrim = new THREE.TorusGeometry(1.30, 0.036, 10, 48);
    altarBronzeTrim.rotateX(Math.PI / 2);
    altarBronzeTrim.translate(cx, floorY + 0.45, cz);
    bronzeParts.push(normalizeForMerge(altarBronzeTrim));

    // Rotating Gilded-Bronze Celestial Armillary Sphere inside the Rotunda
    const armGroup = new THREE.Group();
    armGroup.name = 'CelestialArmillarySphere';
    armGroup.position.set(cx, floorY + 2.65, cz);

    const armStand = new THREE.CylinderGeometry(0.10, 0.26, 0.45, 24);
    armStand.translate(0, -0.82, 0);
    armGroup.add(new THREE.Mesh(armStand, bronzeMat));

    const armRings: Array<[number, number, number]> = [
      [0.86, 0.0, 0.0],
      [0.78, 0.55, 0.32],
      [0.70, -0.62, 0.85],
      [0.62, Math.PI * 0.5, 0.25]
    ];
    for (const [rr, rx, rz] of armRings) {
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.026, 10, 48), bronzeMat);
      rMesh.rotation.set(rx, 0, rz);
      rMesh.castShadow = true;
      armGroup.add(rMesh);
    }
    const armCoreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7dd3fc'),
      emissive: new THREE.Color('#fbbf24'),
      emissiveIntensity: 0.88,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.90,
      clearcoat: 1.0,
      iridescence: 0.55
    });
    this.extraMaterials.push(armCoreMat);
    const armCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), armCoreMat);
    armGroup.add(armCore);
    this.armillaryPivot = armGroup;
    this.scene.add(armGroup);

    // 4 Carved Marble Sanctuary Benches tucked cleanly inside the Rotunda perimeter
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const bx = cx + Math.cos(a) * 4.05;
      const bz = cz + Math.sin(a) * 4.05;
      this.addCurvedMarbleBench(marbleParts, bronzeParts, bx, floorY, bz, -a + Math.PI * 0.5);
    }

    // 6. Suspended Golden Lantern Frames + Chains at 4 arches
    this.lanternTransforms = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const lx = cx + Math.cos(a) * 4.15;
      const lz = cz + Math.sin(a) * 4.15;
      const ly = floorY + 3.85;
      this.lanternTransforms.push({ x: lx, y: ly, z: lz, phase: i * 1.4 });

      const chain = new THREE.CylinderGeometry(0.024, 0.024, 2.35, 10);
      chain.translate(lx, ly + 1.25, lz);
      bronzeParts.push(normalizeForMerge(chain));

      const capRing = new THREE.ConeGeometry(0.32, 0.26, 12);
      capRing.translate(lx, ly + 0.28, lz);
      bronzeParts.push(normalizeForMerge(capRing));

      const botRing = new THREE.ConeGeometry(0.22, 0.20, 12);
      botRing.rotateX(Math.PI);
      botRing.translate(lx, ly - 0.26, lz);
      bronzeParts.push(normalizeForMerge(botRing));
    }

    const marbleMesh = new THREE.Mesh(mergeNormalizedParts(marbleParts), marbleMat);
    marbleMesh.name = 'MarbleSanctuaryTemple';
    marbleMesh.castShadow = true;
    marbleMesh.receiveShadow = true;
    this.scene.add(marbleMesh);

    if (goldParts.length > 0) {
      const goldMesh = new THREE.Mesh(mergeNormalizedParts(goldParts), goldMat);
      goldMesh.name = 'TempleGoldenFiligree';
      goldMesh.castShadow = true;
      goldMesh.receiveShadow = true;
      this.scene.add(goldMesh);
    }

    if (bronzeParts.length > 0) {
      const bronzeMesh = new THREE.Mesh(mergeNormalizedParts(bronzeParts), bronzeMat);
      bronzeMesh.name = 'TempleGildedBronzeFiligree';
      bronzeMesh.castShadow = true;
      bronzeMesh.receiveShadow = true;
      this.scene.add(bronzeMesh);
    }

    // 7. Glowing Celestial Floor Medallion at center of Rotunda
    this.medallionMaterial = createCelestialMedallionMaterial();
    const medGeo = new THREE.CircleGeometry(4.2, 64);
    medGeo.rotateX(-Math.PI / 2);
    const medMesh = new THREE.Mesh(medGeo, this.medallionMaterial);
    medMesh.name = 'CelestialFloorMedallion';
    medMesh.position.set(cx, floorY + 0.03, cz);
    this.scene.add(medMesh);

    // 8. Instanced Glowing Sanctuary Lantern Orbs
    const orbGeo = new THREE.SphereGeometry(0.18, 16, 12);
    this.lanternOrbMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0.0 },
          uRadiance: { value: 1.0 }
        }
      ]),
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        void main() {
          #ifdef USE_INSTANCING
          vec4 worldPos = instanceMatrix * vec4(position, 1.0);
          #else
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          #endif
          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform float uRadiance;
        void main() {
          float pulse = 0.88 + 0.12 * sin(uTime * 2.4);
          vec3 glowCol = vec3(1.0, 0.84, 0.42) * (1.28 * pulse * uRadiance);
          gl_FragColor = vec4(glowCol, 1.0);
          #include <fog_fragment>
        }
      `,
      fog: true
    });

    this.lanternOrbsMesh = new THREE.InstancedMesh(orbGeo, this.lanternOrbMaterial, this.lanternTransforms.length);
    this.lanternOrbsMesh.name = 'SanctuaryLanterns';
    for (let i = 0; i < this.lanternTransforms.length; i++) {
      const lt = this.lanternTransforms[i];
      this.tmpPos.set(lt.x, lt.y, lt.z);
      this.tmpQuat.identity();
      this.tmpScale.set(1, 1, 1);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.lanternOrbsMesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.lanternOrbsMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.lanternOrbsMesh);
  }
