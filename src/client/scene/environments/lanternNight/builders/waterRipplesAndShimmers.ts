import * as THREE from 'three';
import {
  createAmbientDropRippleMaterial,
  createHoaDangRippleMaterial,
  createLanternMirrorWaterMaterial,
  createShimmerColumnMaterial,
  createSurfaceMistMaterial,
  createWaterFireflyMaterial,
  createWaterLightBounceMaterial
} from '../../../shaders/lanternNightShader';
import {
  LanternNightScene,
  mulberry32
} from '../LanternNightScene';

export function buildMirrorWaterPlane(this: LanternNightScene): void {
    const waterGeo = new THREE.PlaneGeometry(780, 780, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMaterial = createLanternMirrorWaterMaterial();
    const waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    waterMesh.name = 'LanternMirrorWater';
    waterMesh.position.y = 0.0;
    waterMesh.renderOrder = 2;
    waterMesh.frustumCulled = false;
    this.scene.add(waterMesh);
}

export function buildWaterShimmerColumns(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(11112026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1 .. +1 across horizon fan
      colSpecArr[i * 4 + 0] = t * 56 + (rng() - 0.5) * 4.0;
      colSpecArr[i * 4 + 1] = 28 + rng() * 34; // reflection streak length
      colSpecArr[i * 4 + 2] = -36 - Math.abs(t) * 14 + (rng() - 0.5) * 6.0;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 3.2 + rng() * 4.5;
      colWidthArr[i * 2 + 1] = 0.65 + rng() * 0.45;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.shimmerColumnMaterial = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.shimmerColumnMaterial, count);
    inst.name = 'WaterLanternShimmerColumns';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildForegroundShimmerRibbons(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(31312026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 3.0;
      colSpecArr[i * 4 + 1] = 14 + rng() * 16;
      colSpecArr[i * 4 + 2] = -14 - rng() * 12;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.6;
      colWidthArr[i * 2 + 1] = 0.55 + rng() * 0.35;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.fgShimmerMat = createShimmerColumnMaterial();
    const fgInst = new THREE.InstancedMesh(quad, this.fgShimmerMat, count);
    fgInst.name = 'ForegroundShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) fgInst.setMatrixAt(i, identity);
    fgInst.instanceMatrix.needsUpdate = true;
    fgInst.frustumCulled = false;
    fgInst.renderOrder = 2;
    this.scene.add(fgInst);
}

export function buildAmbientWaterDropRipples(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(31415926);
    const dropArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 5 + rng() * 68;
      dropArr[i * 4 + 0] = Math.cos(ang) * rad;
      dropArr[i * 4 + 1] = 2.2 + rng() * 2.8; // max ripple radius
      dropArr[i * 4 + 2] = Math.sin(ang) * rad;
      dropArr[i * 4 + 3] = rng(); // phase 0..1
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aDrop', new THREE.InstancedBufferAttribute(dropArr, 4));

    this.dropRippleMaterial = createAmbientDropRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.dropRippleMaterial, count);
    inst.name = 'AmbientWaterDropRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildPierForegroundRipples(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(224466);
    const dropArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      dropArr[i * 4 + 0] = (rng() - 0.5) * 20.0;
      dropArr[i * 4 + 1] = 1.6 + rng() * 1.8;
      dropArr[i * 4 + 2] = 2.0 + rng() * 11.0;
      dropArr[i * 4 + 3] = rng();
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aDrop', new THREE.InstancedBufferAttribute(dropArr, 4));
    this.pierDropRippleMat = createAmbientDropRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.pierDropRippleMat, count);
    ringInst.name = 'PierForegroundRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
}

export function buildSurfaceWaterMist(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(424288);
    const posArr = new Float32Array(count * 4);
    const sizeArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const isShoreMist = i >= 14;
      const rad = isShoreMist ? 62 + rng() * 44 : 18 + rng() * 38;
      posArr[i * 4 + 0] = Math.cos(ang) * rad;
      posArr[i * 4 + 1] = isShoreMist ? 0.35 + rng() * 1.15 : 0.18 + rng() * 0.38;
      posArr[i * 4 + 2] = Math.sin(ang) * rad - (isShoreMist ? 0 : 12);
      posArr[i * 4 + 3] = rng() * Math.PI * 2;

      sizeArr[i * 2 + 0] = isShoreMist ? 18 + rng() * 18 : 11 + rng() * 12;
      sizeArr[i * 2 + 1] = isShoreMist ? 0.14 + rng() * 0.12 : 0.07 + rng() * 0.08;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aMistPos', new THREE.InstancedBufferAttribute(posArr, 4));
    quad.setAttribute('aMistSize', new THREE.InstancedBufferAttribute(sizeArr, 2));

    this.surfaceMistMaterial = createSurfaceMistMaterial();
    const inst = new THREE.InstancedMesh(quad, this.surfaceMistMaterial, count);
    inst.name = 'SurfaceWaterMist';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildWaterFireflies(this: LanternNightScene): void {
    const count = 160;
    const rng = mulberry32(551199);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const radius = new Float32Array(count);
    const speed = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 5 + rng() * 58;
      pos[i * 3 + 0] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = 0.45 + rng() * 2.9;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
      phase[i] = rng() * Math.PI * 2;
      radius[i] = 0.9 + rng() * 2.4;
      speed[i] = 0.35 + rng() * 0.55;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));

    this.waterFireflyMaterial = createWaterFireflyMaterial();
    const pts = new THREE.Points(geo, this.waterFireflyMaterial);
    pts.name = 'WaterFireflies';
    pts.frustumCulled = false;
    pts.renderOrder = 4;
    this.scene.add(pts);
}

export function buildRearWaterFireflies(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(330077);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const radius = new Float32Array(count);
    const speed = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (rng() - 0.5) * 68;
      pos[i * 3 + 1] = 0.45 + rng() * 2.8;
      pos[i * 3 + 2] = 12 + rng() * 34;
      phase[i] = rng() * Math.PI * 2;
      radius[i] = 0.8 + rng() * 2.1;
      speed[i] = 0.35 + rng() * 0.5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));

    this.rearFireflyMat = createWaterFireflyMaterial();
    const rfPts = new THREE.Points(geo, this.rearFireflyMat);
    rfPts.name = 'RearWaterFireflies';
    rfPts.frustumCulled = false;
    rfPts.renderOrder = 4;
    this.scene.add(rfPts);
}

export function buildWaterLanternGarlands(this: LanternNightScene): void {
    const garlandGroup = new THREE.Group();
    garlandGroup.name = 'WaterLanternGarlands';
    const mats = this.sharedMats!;

    const spans: Array<{ p0: THREE.Vector3; p1: THREE.Vector3; sag: number; lanterns: number }> = [
      // Longitudinal garlands along LEFT & RIGHT pier railings (zero obstruction across center vista!)
      { p0: new THREE.Vector3(-3.95, 2.75, 15.2), p1: new THREE.Vector3(-3.95, 2.75, 24.4), sag: 0.35, lanterns: 6 },
      { p0: new THREE.Vector3(3.95, 2.75, 15.2), p1: new THREE.Vector3(3.95, 2.75, 24.4), sag: 0.35, lanterns: 6 },
      // From Moon Bridge arch crown toward Water Pavilion eaves
      { p0: new THREE.Vector3(-24.0, 3.85, -16.4), p1: new THREE.Vector3(-31.8, 4.15, -15.2), sag: 0.62, lanterns: 5 },
      { p0: new THREE.Vector3(-24.0, 3.85, -19.6), p1: new THREE.Vector3(-31.8, 4.15, -20.8), sag: 0.62, lanterns: 5 }
    ];

    const poleGeo = new THREE.CylinderGeometry(0.055, 0.07, 2.6, 8);
    for (const [px, pz] of [[-3.95, 19.6], [3.95, 19.6], [-3.95, 24.4], [3.95, 24.4]]) {
      const p = new THREE.Mesh(poleGeo, mats.carvedTimber);
      p.position.set(px, 1.55, pz);
      garlandGroup.add(p);
    }

    for (const span of spans) {
      const mid = span.p0.clone().lerp(span.p1, 0.5);
      mid.y -= span.sag;
      const curve = new THREE.QuadraticBezierCurve3(span.p0, mid, span.p1);
      garlandGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018, 5, false), mats.carvedTimber));

      for (let i = 1; i <= span.lanterns; i++) {
        const pt = curve.getPoint(i / (span.lanterns + 1));
        const mat = i % 2 === 0 ? mats.silkCrimson : mats.silkAmber;
        const prof = i % 3 === 0 ? 'garlic' : 'pumpkin';
        const lantern = this.createSilkLanternUnit(0.14, 0.30, prof, mat, true);
        lantern.position.set(pt.x, pt.y - 0.18, pt.z);
        garlandGroup.add(lantern);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.72, 6), mats.waterReflColumn);
        refl.position.set(pt.x, -(pt.y - 0.18) * 1.06, pt.z);
        refl.renderOrder = 1;
        garlandGroup.add(refl);
      }
    }

    this.scene.add(garlandGroup);
}

export function buildBeaconConcentricRipples(this: LanternNightScene): void {
    const spots: Array<[number, number, number]> = [
      [34, -6, 2.2],
      [-34, -64, 2.0],
      [34, -64, 2.0]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 1.05;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.beaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.beaconRippleMat, count);
    inst.name = 'BeaconConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildFarKioskRipples(this: LanternNightScene): void {
    const spots: Array<[number, number, number]> = [
      [-46, -12, 2.2],
      [-28, -46, 1.8],
      [28, -46, 1.8]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 1.12;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.farKioskRippleMat = createHoaDangRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.farKioskRippleMat, count);
    ringInst.name = 'FarKioskRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
}

export function buildTeaRaftRipples(this: LanternNightScene): void {
    const spots: Array<[number, number, number]> = [
      [-26, 4, 1.9],
      [26, -16, 1.9]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = spots[i][0];
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = spots[i][1];
      basePosArr[i * 4 + 3] = 0.0;
      paramsArr[i * 4 + 0] = i * 1.4;
      paramsArr[i * 4 + 1] = spots[i][2];
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.teaRaftRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.teaRaftRippleMat, count);
    inst.name = 'TeaRaftRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildWorkshopAndBridgeRipples(this: LanternNightScene): void {
    const spots: Array<[number, number, number]> = [
      [-22, 18, 2.6],
      [-16.2, -15.4, 1.3],
      [-16.2, -20.6, 1.3]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = spots[i][0];
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = spots[i][1];
      basePosArr[i * 4 + 3] = 0.0;
      paramsArr[i * 4 + 0] = i * 1.1;
      paramsArr[i * 4 + 1] = spots[i][2];
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.workshopRippleMat = createHoaDangRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.workshopRippleMat, count);
    ringInst.name = 'WorkshopAndBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
}

export function buildTeaHouseRipple(this: LanternNightScene): void {
    const basePosArr = new Float32Array([22, 0.0, 18, 0.0]);
    const paramsArr = new Float32Array([0.85, 2.6, 0.0, 0.0]);
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.teaHouseRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.teaHouseRippleMat, 1);
    inst.name = 'TeaHouseRipple';
    inst.setMatrixAt(0, new THREE.Matrix4());
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildBronzeWaterBraziers(this: LanternNightScene): void {
    const braziers = new THREE.Group();
    braziers.name = 'BronzeWaterBraziers';

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#121116', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#8f5920', roughness: 0.42, metalness: 0.76 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb84d' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const coords: Array<[number, number]> = [
      [-9.5, 4], [9.5, 4],
      [-9.5, -10], [9.5, -10],
      [-9.5, -24], [9.5, -24]
    ];

    const colGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.35, 7);
    const bowlGeo = new THREE.CylinderGeometry(0.46, 0.24, 0.28, 8);
    const flameGeo = new THREE.ConeGeometry(0.19, 0.44, 6);

    for (const [bx, bz] of coords) {
      const col = new THREE.Mesh(colGeo, stoneMat);
      col.position.set(bx, 0.25, bz);
      braziers.add(col);

      const bowl = new THREE.Mesh(bowlGeo, brassMat);
      bowl.position.set(bx, 0.96, bz);
      braziers.add(bowl);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(bx, 1.24, bz);
      braziers.add(flame);

      const refl = new THREE.Mesh(flameGeo, reflMat);
      refl.position.set(bx, -1.35, bz);
      refl.scale.set(1.2, 2.0, 1.2);
      refl.rotation.x = Math.PI;
      refl.renderOrder = 1;
      braziers.add(refl);
    }

    this.scene.add(braziers);
}

export function buildLandmarkConcentricRipples(this: LanternNightScene): void {
    const spots: Array<[number, number, number]> = [
      [-20, 8, 1.6], [24, 6, 1.6], [-16, -34, 1.6], [22, -36, 1.6],
      [-9.5, 4, 1.2], [9.5, 4, 1.2], [-9.5, -10, 1.2], [9.5, -10, 1.2],
      [-9.5, -24, 1.2], [9.5, -24, 1.2]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0; // anchored in place
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 0.63;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.landmarkRippleMaterial = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.landmarkRippleMaterial, count);
    inst.name = 'LandmarkConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildClusterRippleRings(this: LanternNightScene): void {
    const spots: Array<[number, number, number]> = [
      [-8, -2, 1.5], [7, -14, 1.5], [-14, -26, 1.5], [14, -28, 1.5],
      [-12, 12, 1.3], [18, -16, 1.3],
      [14, -4, 2.4], [5.6, 18.2, 1.6]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 0.79;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.clusterRippleMaterial = createHoaDangRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.clusterRippleMaterial, count);
    ringInst.name = 'ClusterRippleRings';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
}

export function buildLandmarkWaterGlowPools(this: LanternNightScene): void {
    const poolsGroup = new THREE.Group();
    poolsGroup.name = 'LandmarkWaterGlowPools';

    // Soft wave-broken water bounce glow (zero solid orange circular cutouts!)
    const poolMat = createWaterLightBounceMaterial();
    this.sharedShaderMats.push(poolMat);

    const spots: Array<[number, number, number]> = [
      [0, 14.0, 5.2],      // Release Pier water-edge step
      [14, -4, 4.6],       // Grand Lotus Altar
      [-36, -18, 6.4],     // Hexagonal Water Pavilion
      [28, -22, 6.8],      // Water Archway Gate
      [0, -56, 8.5],       // Grand Lagoon Mirror Gate
      [0, -78, 12.0]       // Central Golden Moon Sanctuary Pagoda
    ];

    for (const [px, pz, rad] of spots) {
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2.4, rad * 2.4), poolMat);
      quad.rotation.x = -Math.PI / 2;
      quad.position.set(px, 0.013, pz);
      quad.renderOrder = 2;
      poolsGroup.add(quad);
    }

    // Ground key architectural islands & bridge abutments with 3D mossy rock clusters
    this.addMossyRockFoundation(poolsGroup, -17.0, -18.0, 1.8, 5, 303);
    this.addMossyRockFoundation(poolsGroup, -36.0, -18.0, 5.4, 9, 404);
    this.addMossyRockFoundation(poolsGroup, 28.0, -22.0, 4.8, 7, 505);
    this.addMossyRockFoundation(poolsGroup, 34.0, -6.0, 2.8, 6, 606);
    this.addMossyRockFoundation(poolsGroup, 14.0, -4.0, 3.0, 6, 707);

    this.scene.add(poolsGroup);
}

export function buildWestEastPavilionRipples(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(37379901);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isEast = i >= 8;
      const side = isEast ? 1 : -1;
      const localIdx = i % 8;
      const ang = (localIdx / 8) * Math.PI * 2 + (isEast ? 0.25 : -0.25);
      const rad = localIdx < 6 ? 4.4 + rng() * 1.4 : 2.2 + rng() * 0.8;
      const cx = localIdx < 6 ? side * 34.0 : side * 29.2;
      const cz = localIdx < 6 ? -24.0 : -23.6;

      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 1.35 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.pavilionRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.pavilionRippleMat, count);
    inst.name = 'WestEastPavilionRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildGrandGateConcentricRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(39391102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-7.2, -56.0, 1.5],
      [-2.8, -56.0, 1.65],
      [2.8, -56.0, 1.65],
      [7.2, -56.0, 1.5],
      [-4.2, -52.0, 1.3],
      [4.2, -52.0, 1.3],
      [-4.2, -60.0, 1.3],
      [4.2, -60.0, 1.3],
      [0.0, -56.0, 1.9],
      [0.0, -49.0, 1.4],
      [18.0, -58.0, 1.85],
      [-18.0, -58.0, 1.5]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.grandGateRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.grandGateRippleMat, count);
    inst.name = 'GrandGateConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildMidLakeMirrorShimmerBands(this: LanternNightScene): void {
    const count = 18;
    const rng = mulberry32(41412026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 32 + (rng() - 0.5) * 2.5;
      colSpecArr[i * 4 + 1] = 16 + rng() * 18;
      colSpecArr[i * 4 + 2] = -34 - rng() * 20;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.2 + rng() * 2.8;
      colWidthArr[i * 2 + 1] = 0.58 + rng() * 0.36;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.midLakeShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.midLakeShimmerMat, count);
    inst.name = 'MidLakeMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildSouthPagodaConcentricRipples(this: LanternNightScene): void {
    const count = 10;
    const rng = mulberry32(42421109);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [0.0, 56.0, 2.25],
      [-3.4, 56.0, 1.4],
      [3.4, 56.0, 1.4],
      [0.0, 52.2, 1.5],
      [0.0, 59.8, 1.5],
      [-5.5, 40.0, 1.45],
      [5.5, 40.0, 1.45],
      [0.0, 40.0, 1.6],
      [-2.8, 47.5, 1.25],
      [2.8, 47.5, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southPagodaRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southPagodaRippleMat, count);
    inst.name = 'SouthPagodaConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildOuterArchConcentricRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(46461102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-42.0, -26.6, 1.5],
      [-42.0, -21.4, 1.5],
      [-42.0, -24.0, 1.75],
      [-46.5, -24.0, 1.35],
      [-37.5, -28.0, 1.3],
      [-37.5, -20.0, 1.3],
      [42.0, -26.6, 1.5],
      [42.0, -21.4, 1.5],
      [42.0, -24.0, 1.75],
      [46.5, -24.0, 1.35],
      [37.5, -28.0, 1.3],
      [37.5, -20.0, 1.3]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.outerArchRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.outerArchRippleMat, count);
    inst.name = 'OuterArchConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSouthOuterShimmerRibbons(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(46465501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 30 + (rng() - 0.5) * 2.6;
      colSpecArr[i * 4 + 1] = 14 + rng() * 16;
      colSpecArr[i * 4 + 2] = 28 + rng() * 24;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.6;
      colWidthArr[i * 2 + 1] = 0.54 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.southOuterShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southOuterShimmerMat, count);
    inst.name = 'SouthOuterShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildSouthPierConcentricRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(48481102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-20.0, 52.0, 1.85],
      [-24.2, 52.0, 1.35],
      [-15.8, 52.0, 1.35],
      [-20.0, 47.8, 1.4],
      [-20.0, 56.2, 1.4],
      [-14.0, -28.0, 1.35],
      [20.0, 52.0, 1.85],
      [24.2, 52.0, 1.35],
      [15.8, 52.0, 1.35],
      [20.0, 47.8, 1.4],
      [20.0, 56.2, 1.4],
      [14.0, -28.0, 1.35]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southPierRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southPierRippleMat, count);
    inst.name = 'SouthPierConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildStoneLanternHaloRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(49491102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-14.0, -28.0, 1.75],
      [14.0, -28.0, 1.75],
      [-14.0, -10.0, 1.75],
      [14.0, -10.0, 1.75],
      [-14.0, -19.0, 1.35],
      [14.0, -19.0, 1.35],
      [-7.0, -28.0, 1.3],
      [7.0, -28.0, 1.3],
      [-7.0, -10.0, 1.3],
      [7.0, -10.0, 1.3],
      [0.0, -24.0, 1.6],
      [0.0, -14.0, 1.5]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.stoneLanternRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.stoneLanternRippleMat, count);
    inst.name = 'StoneLanternHaloRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSanctuaryBeaconRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(53531102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-14.0, -70.0, 1.8],
      [14.0, -70.0, 1.8],
      [-14.0, -86.0, 1.8],
      [14.0, -86.0, 1.8],
      [-14.0, -78.0, 1.45],
      [14.0, -78.0, 1.45],
      [-24.0, -90.0, 1.4],
      [24.0, -90.0, 1.4],
      [-10.0, -95.0, 1.35],
      [10.0, -95.0, 1.35],
      [0.0, -96.5, 1.55],
      [0.0, -89.0, 1.45]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.sanctuaryBeaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.sanctuaryBeaconRippleMat, count);
    inst.name = 'SanctuaryBeaconRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSanctuaryMirrorShimmerBands(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(53535501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 2.8;
      colSpecArr[i * 4 + 1] = 16 + rng() * 18;
      colSpecArr[i * 4 + 2] = -64 - rng() * 30;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.2 + rng() * 2.8;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.sanctuaryMirrorShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.sanctuaryMirrorShimmerMat, count);
    inst.name = 'SanctuaryMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildSanctuaryMoonBridgeRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(55551102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-6.5, -78.0, 1.45],
      [-9.5, -78.0, 1.65],
      [-12.5, -78.0, 1.45],
      [-9.5, -74.5, 1.3],
      [-9.5, -81.5, 1.3],
      [6.5, -78.0, 1.45],
      [9.5, -78.0, 1.65],
      [12.5, -78.0, 1.45],
      [9.5, -74.5, 1.3],
      [9.5, -81.5, 1.3],
      [-18.0, -32.0, 1.5],
      [18.0, -32.0, 1.5]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.moonBridgeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.moonBridgeRippleMat, count);
    inst.name = 'SanctuaryMoonBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildEastWestOuterShimmerRibbons(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(55555501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const side = i < 8 ? -1 : 1;
      const t = (i % 8) / 7;
      colSpecArr[i * 4 + 0] = side * (36 + rng() * 18);
      colSpecArr[i * 4 + 1] = 14 + rng() * 16;
      colSpecArr[i * 4 + 2] = -46 + t * 40 + (rng() - 0.5) * 3.0;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.5;
      colWidthArr[i * 2 + 1] = 0.54 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.ewOuterShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.ewOuterShimmerMat, count);
    inst.name = 'EastWestOuterShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildViewingPlatformConcentricRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(57571102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-15.2, -78.0, 2.05],
      [-19.2, -78.0, 1.4],
      [-15.2, -74.0, 1.4],
      [-15.2, -82.0, 1.4],
      [-11.2, -75.0, 1.25],
      [-11.2, -81.0, 1.25],
      [15.2, -78.0, 2.05],
      [19.2, -78.0, 1.4],
      [15.2, -74.0, 1.4],
      [15.2, -82.0, 1.4],
      [11.2, -75.0, 1.25],
      [11.2, -81.0, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.viewingPlatRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.viewingPlatRippleMat, count);
    inst.name = 'ViewingPlatformConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSouthLanternShimmerVeil(this: LanternNightScene): void {
    const count = 14;
    const rng = mulberry32(57575501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 2.8;
      colSpecArr[i * 4 + 1] = 15 + rng() * 17;
      colSpecArr[i * 4 + 2] = 48 + rng() * 28;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.6;
      colWidthArr[i * 2 + 1] = 0.54 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.southShimmerVeilMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southShimmerVeilMat, count);
    inst.name = 'SouthLanternShimmerVeil';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildSouthGateConcentricRipples(this: LanternNightScene): void {
    const count = 10;
    const rng = mulberry32(59591102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-5.8, 72.0, 1.45],
      [-2.2, 72.0, 1.55],
      [2.2, 72.0, 1.55],
      [5.8, 72.0, 1.45],
      [0.0, 72.0, 1.85],
      [0.0, 66.0, 1.35],
      [0.0, 78.0, 1.4],
      [-14.0, 74.0, 1.75],
      [14.0, 74.0, 1.75],
      [0.0, 82.0, 1.3]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southGateRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southGateRippleMat, count);
    inst.name = 'SouthGateConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSouthBeaconConcentricRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(63631102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-14.0, 80.0, 1.8],
      [14.0, 80.0, 1.8],
      [-14.0, 96.0, 1.8],
      [14.0, 96.0, 1.8],
      [-14.0, 88.0, 1.45],
      [14.0, 88.0, 1.45],
      [-24.0, 100.0, 1.4],
      [24.0, 100.0, 1.4],
      [-10.0, 105.0, 1.35],
      [10.0, 105.0, 1.35],
      [0.0, 106.5, 1.55],
      [0.0, 99.0, 1.45]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southBeaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southBeaconRippleMat, count);
    inst.name = 'SouthBeaconConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSouthSanctuaryMirrorShimmerBands(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(63635501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 2.8;
      colSpecArr[i * 4 + 1] = 16 + rng() * 18;
      colSpecArr[i * 4 + 2] = 74 + rng() * 32;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.2 + rng() * 2.8;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.southSanctuaryShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southSanctuaryShimmerMat, count);
    inst.name = 'SouthSanctuaryMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildSouthMoonBridgeRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(65651102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-15.2, 88.0, 2.05],
      [-19.2, 88.0, 1.4],
      [-15.2, 84.0, 1.4],
      [-15.2, 92.0, 1.4],
      [-9.5, 88.0, 1.55],
      [-9.5, 84.5, 1.25],
      [15.2, 88.0, 2.05],
      [19.2, 88.0, 1.4],
      [15.2, 84.0, 1.4],
      [15.2, 92.0, 1.4],
      [9.5, 88.0, 1.55],
      [9.5, 84.5, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southMoonBridgeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southMoonBridgeRippleMat, count);
    inst.name = 'SouthMoonBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildSouthBargeChannelRipples(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(66661102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-26.0, 59.0, 1.55],
      [-26.0, 64.0, 1.75],
      [-26.0, 69.0, 1.55],
      [-21.5, 64.0, 1.35],
      [-30.5, 64.0, 1.35],
      [-26.0, 74.0, 1.3],
      [26.0, 59.0, 1.55],
      [26.0, 64.0, 1.75],
      [26.0, 69.0, 1.55],
      [21.5, 64.0, 1.35],
      [30.5, 64.0, 1.35],
      [26.0, 74.0, 1.3]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southBargeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southBargeRippleMat, count);
    inst.name = 'SouthBargeChannelRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildFarNorthShimmerRibbons(this: LanternNightScene): void {
    const count = 18;
    const rng = mulberry32(41412026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 44 + (rng() - 0.5) * 3.5;
      colSpecArr[i * 4 + 1] = 20 + rng() * 24;
      colSpecArr[i * 4 + 2] = -60 - rng() * 24;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.4 + rng() * 3.2;
      colWidthArr[i * 2 + 1] = 0.58 + rng() * 0.36;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.farNorthShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.farNorthShimmerMat, count);
    inst.name = 'FarNorthShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildSouthStoneLanternHaloRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-14, 44],
      [14, 44],
      [-14, 62],
      [14, 62]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.6 + r * 0.95;

        paramsArr[idx * 4 + 0] = a * 1.45 + r * 2.1;
        paramsArr[idx * 4 + 1] = 0.24 + r * 0.04;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.southStoneHaloRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.southStoneHaloRippleMat, count);
    inst.name = 'SouthStoneLanternHaloRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildDeepSouthShimmerRibbons(this: LanternNightScene): void {
    const count = 14;
    const rng = mulberry32(68682026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2);
      const x = side * (6.5 + lane * 4.2 + (rng() - 0.5) * 2.4);
      const z = 48.0 + lane * 7.2 + (rng() - 0.5) * 4.0;
      const len = 14.0 + rng() * 12.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.72 + rng() * 0.65;
      colWidthArr[i * 2 + 1] = 0.58 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.deepSouthShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.deepSouthShimmerMat, count);
    inst.name = 'DeepSouthShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildEastWestSanctuaryConcentricRipples(this: LanternNightScene): void {
    const centers: Array<[number, number]> = [
      [-72, 8],
      [72, 8]
    ];
    const ringsPerCenter = 7;
    const count = centers.length * ringsPerCenter;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let c = 0; c < centers.length; c++) {
      const [cx, cz] = centers[c];
      for (let r = 0; r < ringsPerCenter; r++) {
        basePosArr[idx * 4 + 0] = cx;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = cz;
        basePosArr[idx * 4 + 3] = 8.4 + r * 1.55;

        paramsArr[idx * 4 + 0] = c * 2.2 + r * 0.92;
        paramsArr[idx * 4 + 1] = 0.2 + r * 0.025;
        paramsArr[idx * 4 + 2] = 0.07;
        paramsArr[idx * 4 + 3] = 0.7 - r * 0.065;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewSanctuaryRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewSanctuaryRippleMat, count);
    inst.name = 'EastWestSanctuaryConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildEastWestBeaconConcentricRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-72, -6],
      [-72, 22],
      [72, -6],
      [72, 22]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.8 + r * 1.05;

        paramsArr[idx * 4 + 0] = a * 1.55 + r * 2.05;
        paramsArr[idx * 4 + 1] = 0.23 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewBeaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewBeaconRippleMat, count);
    inst.name = 'EastWestBeaconConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildEastWestSanctuaryMirrorShimmerBands(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(73162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2);
      const x = side * (56.0 + lane * 4.2 + (rng() - 0.5) * 2.6);
      const z = -14.0 + lane * 6.2 + (rng() - 0.5) * 4.8;
      const len = 13.0 + rng() * 11.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.72 + rng() * 0.64;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.ewSanctuaryShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewSanctuaryShimmerMat, count);
    inst.name = 'EastWestSanctuaryMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildEastWestMoonBridgeRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-72, -0.5],
      [-72, 16.5],
      [72, -0.5],
      [72, 16.5]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 3.2 + r * 1.15;

        paramsArr[idx * 4 + 0] = a * 1.4 + r * 2.08;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewMoonBridgeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewMoonBridgeRippleMat, count);
    inst.name = 'EastWestMoonBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildDiagonalStoneHaloRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-42, -40],
      [42, -40],
      [-42, 52],
      [42, 52]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.9 + r * 1.1;

        paramsArr[idx * 4 + 0] = a * 1.52 + r * 2.06;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.diagStoneHaloRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.diagStoneHaloRippleMat, count);
    inst.name = 'DiagonalStoneHaloRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildDiagonalQuadrantShimmerRibbons(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(77162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const lane = Math.floor(i / 4);
      const ang = quadCenters[q] + (lane - 1.5) * 0.14 + (rng() - 0.5) * 0.08;
      const rad = 34.0 + lane * 7.5 + rng() * 5.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const len = 13.0 + rng() * 11.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.72 + rng() * 0.62;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.diagQuadShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.diagQuadShimmerMat, count);
    inst.name = 'DiagonalQuadrantShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildDiagonalToriiConcentricRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-56, -52],
      [56, -52],
      [-56, 64],
      [56, 64]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 3.8 + r * 1.35;

        paramsArr[idx * 4 + 0] = a * 1.5 + r * 2.08;
        paramsArr[idx * 4 + 1] = 0.21 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.diagToriiRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.diagToriiRippleMat, count);
    inst.name = 'DiagonalToriiConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildOuterQuadrantMirrorShimmerVeil(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(79162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const lane = Math.floor(i / 4);
      const ang = quadCenters[q] + (lane - 1.5) * 0.16 + (rng() - 0.5) * 0.08;
      const rad = 64.0 + lane * 7.2 + rng() * 5.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const len = 14.0 + rng() * 12.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.74 + rng() * 0.64;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.outerQuadShimmerVeilMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.outerQuadShimmerVeilMat, count);
    inst.name = 'OuterQuadrantMirrorShimmerVeil';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildOctagonalPagodaConcentricRipples(this: LanternNightScene): void {
    const centers: Array<[number, number]> = [
      [-74, -68],
      [74, -68],
      [-74, 78],
      [74, 78]
    ];
    const ringsPerCenter = 4;
    const count = centers.length * ringsPerCenter;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let c = 0; c < centers.length; c++) {
      const [cx, cz] = centers[c];
      for (let r = 0; r < ringsPerCenter; r++) {
        basePosArr[idx * 4 + 0] = cx;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = cz;
        basePosArr[idx * 4 + 3] = 7.4 + r * 1.65;

        paramsArr[idx * 4 + 0] = c * 1.65 + r * 1.48;
        paramsArr[idx * 4 + 1] = 0.2 + r * 0.03;
        paramsArr[idx * 4 + 2] = 0.075;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.11;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.octPagodaRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.octPagodaRippleMat, count);
    inst.name = 'OctagonalPagodaConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildInnerArchwayConcentricRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-24, -24],
      [24, -24],
      [-24, 32],
      [24, 32]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 3.1 + r * 1.15;

        paramsArr[idx * 4 + 0] = a * 1.54 + r * 2.08;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.innerArchRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.innerArchRippleMat, count);
    inst.name = 'InnerArchwayConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildInnerLagoonMirrorShimmerRibbons(this: LanternNightScene): void {
    const count = 16;
    const rng = mulberry32(83162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 16.0 + rng() * 20.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const len = 11.0 + rng() * 9.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.68 + rng() * 0.56;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.innerLagoonShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.innerLagoonShimmerMat, count);
    inst.name = 'InnerLagoonMirrorShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}

export function buildEastWestBargeChannelRipples(this: LanternNightScene): void {
    const anchors: Array<[number, number]> = [
      [-48, 2],
      [-48, 8],
      [-48, 14],
      [48, 2],
      [48, 8],
      [48, 14]
    ];
    const ringsPerAnchor = 2;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.8 + r * 1.35;

        paramsArr[idx * 4 + 0] = a * 1.15 + r * 2.4;
        paramsArr[idx * 4 + 1] = 0.21 + r * 0.04;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.7 - r * 0.16;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewBargeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewBargeRippleMat, count);
    inst.name = 'EastWestBargeChannelRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildOuterBellBuoyConcentricRipples(this: LanternNightScene): void {
    const buoyCount = 8;
    const ringsPerBuoy = 2;
    const count = buoyCount * ringsPerBuoy;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let b = 0; b < buoyCount; b++) {
      const ang = (b / buoyCount) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(ang) * 62.0;
      const bz = 5.0 + Math.sin(ang) * 62.0;
      for (let r = 0; r < ringsPerBuoy; r++) {
        basePosArr[idx * 4 + 0] = bx;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = bz;
        basePosArr[idx * 4 + 3] = 2.6 + r * 1.3;

        paramsArr[idx * 4 + 0] = b * 0.9 + r * 2.5;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.04;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.16;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.outerBuoyRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.outerBuoyRippleMat, count);
    inst.name = 'OuterBellBuoyConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
}

export function buildFarHorizonMirrorShimmerBands(this: LanternNightScene): void {
    const count = 18;
    const rng = mulberry32(86182026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 78.0 + rng() * 30.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const len = 15.0 + rng() * 13.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.78 + rng() * 0.66;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.farHorizonShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.farHorizonShimmerMat, count);
    inst.name = 'FarHorizonMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
}
