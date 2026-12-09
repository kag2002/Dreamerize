import * as THREE from 'three';
import {
  createBoatWakeMaterial,
  createHangingLanternMaterial
} from '../../../shaders/lanternNightShader';
import {
  createVietnameseCurvedRoofGeometry
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createBrassLanternGeometry,
  createHoaDangGeometry
} from '../LanternNightScene';

export function buildMoonBridgeAndPavilion(this: LanternNightScene): void {
    const complexGroup = new THREE.Group();
    complexGroup.name = 'MoonBridgeAndPavilion';
    const mats = this.sharedMats!;

    const bridgeZ = -18.0;
    const bridgeCenterX = -24.0;
    const halfSpan = 7.0;
    const archHeight = 2.4;

    const getArchY = (x: number): number => {
      const t = (x - bridgeCenterX) / halfSpan;
      return 0.45 + Math.max(0, Math.cos(t * Math.PI * 0.5)) * archHeight;
    };

    // 1. Arched Moon Bridge wet teak deck planks (25 stepped slats following cosine arch)
    const plankGeo = new THREE.BoxGeometry(0.62, 0.12, 3.4);
    for (let i = 0; i <= 24; i++) {
      const x = bridgeCenterX - halfSpan + (i / 24) * (halfSpan * 2);
      const y = getArchY(x);
      const nextY = getArchY(x + 0.15);
      const slope = Math.atan2(nextY - y, 0.15);
      const plank = new THREE.Mesh(plankGeo, mats.wetPierWood);
      plank.position.set(x, y - 0.06, bridgeZ);
      plank.rotation.z = slope;
      complexGroup.add(plank);
    }

    // 2. Curved side arch stringers & railings (North & South edges of bridge)
    const anchorPoints: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];
    for (const side of [-1, 1]) {
      const rz = bridgeZ + side * 1.62;
      const deckPts: THREE.Vector3[] = [];
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const x = bridgeCenterX - halfSpan + (i / 16) * (halfSpan * 2);
        const y = getArchY(x);
        deckPts.push(new THREE.Vector3(x, y - 0.16, rz));
        railPts.push(new THREE.Vector3(x, y + 0.92, rz));
      }
      const stringerCurve = new THREE.CatmullRomCurve3(deckPts);
      const railCurve = new THREE.CatmullRomCurve3(railPts);
      complexGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stringerCurve, 20, 0.11, 6, false), mats.carvedTimber));
      complexGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.065, 6, false), mats.carvedTimber));

      const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 1.05, 6);
      const finialGeo = new THREE.SphereGeometry(0.085, 8, 6);
      for (let i = 0; i <= 8; i++) {
        const x = bridgeCenterX - halfSpan + (i / 8) * (halfSpan * 2);
        const y = getArchY(x);
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(x, y + 0.45, rz);
        complexGroup.add(post);

        const finial = new THREE.Mesh(finialGeo, mats.burnishedBrass);
        finial.position.set(x, y + 1.04, rz);
        complexGroup.add(finial);

        if (i === 1 || i === 3 || i === 5 || i === 7) {
          anchorPoints.push({
            x,
            y: y + 0.85,
            z: rz + side * 0.24,
            scale: 0.72,
            tint: i % 4 === 1 ? 0.15 : 0.75
          });
        }
      }
    }

    // Bridge stone abutments & submerged pilings grounded below water
    const pilingGeo = new THREE.CylinderGeometry(0.16, 0.19, 3.2, 7);
    const collarGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.65, 7);
    for (const px of [bridgeCenterX - halfSpan + 0.6, bridgeCenterX + halfSpan - 0.6]) {
      for (const pz of [bridgeZ - 1.35, bridgeZ + 1.35]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.25, pz);
        complexGroup.add(piling);

        const collar = new THREE.Mesh(collarGeo, mats.stoneMasonry);
        collar.position.set(px, 0.05, pz);
        complexGroup.add(collar);
      }
    }

    // 3. Hexagonal Water Pavilion ("Thủy Tạ") at x = -36, z = -18 on stepped stone plinth
    const pavX = -36.0;
    const pavZ = bridgeZ;
    const pavDeckY = 0.62;
    const pavRadius = 4.6;

    const pavStoneBase = new THREE.Mesh(new THREE.CylinderGeometry(pavRadius + 0.45, pavRadius + 0.85, 0.95, 6), mats.stoneMasonry);
    pavStoneBase.position.set(pavX, -0.05, pavZ);
    complexGroup.add(pavStoneBase);

    const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(pavRadius, pavRadius + 0.25, 0.22, 6), mats.wetPierWood);
    pavDeck.position.set(pavX, pavDeckY - 0.11, pavZ);
    complexGroup.add(pavDeck);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8);
    const pavPilingGeo = new THREE.CylinderGeometry(0.18, 0.20, 2.2, 7);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const cx = pavX + Math.cos(ang) * (pavRadius - 0.55);
      const cz = pavZ + Math.sin(ang) * (pavRadius - 0.55);

      const piling = new THREE.Mesh(pavPilingGeo, mats.carvedTimber);
      piling.position.set(cx, -0.45, cz);
      complexGroup.add(piling);

      const pillar = new THREE.Mesh(pillarGeo, mats.carvedTimber);
      pillar.position.set(cx, pavDeckY + 1.8, cz);
      complexGroup.add(pillar);

      const ex = pavX + Math.cos(ang) * (pavRadius + 0.55);
      const ez = pavZ + Math.sin(ang) * (pavRadius + 0.55);
      anchorPoints.push({
        x: ex,
        y: pavDeckY + 3.45,
        z: ez,
        scale: 0.85,
        tint: i % 2 === 0 ? 0.1 : 0.85
      });
    }

    // Double-tier curved upturned hexagonal pagoda roof + brass finial
    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(pavRadius * 2.45, pavRadius * 2.45, pavRadius * 1.15, pavRadius * 1.15, 1.45, 0.48, 8, 8),
      mats.pagodaRoof
    );
    lowerRoof.position.set(pavX, pavDeckY + 3.65, pavZ);
    lowerRoof.rotation.y = Math.PI / 6;
    complexGroup.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(pavRadius * 1.55, pavRadius * 1.55, 0.35, 0.35, 1.35, 0.34, 6, 6),
      mats.pagodaRoof
    );
    upperRoof.position.set(pavX, pavDeckY + 4.95, pavZ);
    upperRoof.rotation.y = Math.PI / 6;
    complexGroup.add(upperRoof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 1.05, 8), mats.burnishedBrass);
    spire.position.set(pavX, pavDeckY + 6.65, pavZ);
    complexGroup.add(spire);

    // Central grand hanging lantern inside the pavilion + 4 warm pier hanging lanterns (keeps count = 19 exact!)
    anchorPoints.push({ x: pavX, y: pavDeckY + 3.25, z: pavZ, scale: 1.15, tint: 0.25 });
    for (const [px, pz] of [[-3.95, 14.8], [3.95, 14.8], [-3.95, 19.6], [3.95, 19.6]]) {
      anchorPoints.push({ x: px, y: 1.72, z: pz, scale: 0.62, tint: 0.2 });
    }

    const hCount = anchorPoints.length;
    const hBaseGeo = createBrassLanternGeometry();
    const anchorArr = new Float32Array(hCount * 4);
    const sizeTintArr = new Float32Array(hCount * 2);

    for (let i = 0; i < hCount; i++) {
      const a = anchorPoints[i];
      anchorArr[i * 4 + 0] = a.x;
      anchorArr[i * 4 + 1] = a.y;
      anchorArr[i * 4 + 2] = a.z;
      anchorArr[i * 4 + 3] = i * 1.37;
      sizeTintArr[i * 2 + 0] = a.scale;
      sizeTintArr[i * 2 + 1] = a.tint;
    }

    const identity = new THREE.Matrix4();
    const makeHangingLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = hBaseGeo.clone();
      g.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(anchorArr, 4));
      g.setAttribute('aSizeTint', new THREE.InstancedBufferAttribute(sizeTintArr, 2));
      const mat = createHangingLanternMaterial(isReflection);
      if (isReflection) {
        this.hangingLanternReflMaterial = mat;
      } else {
        this.hangingLanternMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, hCount);
      inst.name = isReflection ? 'HangingLanternReflections' : 'HangingSilkLanterns';
      for (let i = 0; i < hCount; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    complexGroup.add(makeHangingLayer(true));
    complexGroup.add(makeHangingLayer(false));
    hBaseGeo.dispose();

    const pavLight = new THREE.PointLight('#ff9a2e', 5.2, 24, 1.3);
    pavLight.position.set(pavX, pavDeckY + 2.6, pavZ);
    pavLight.userData.baseIntensity = 5.2;
    complexGroup.add(pavLight);
    this.warmLights.push(pavLight);

    this.scene.add(complexGroup);
  }

export function buildWaterBambooArches(this: LanternNightScene): void {
    const arches = new THREE.Group();
    arches.name = 'WaterBambooArches';
    const mats = this.sharedMats!;

    const archSpecs: Array<{ x: number; z: number; rotY: number }> = [
      { x: -18, z: -4, rotY: 0.52 },
      { x: 20, z: -10, rotY: -0.48 }
    ];

    const plinthGeo = new THREE.CylinderGeometry(2.15, 2.65, 0.72, 8);
    const deckGeo = new THREE.BoxGeometry(3.4, 0.20, 2.4);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.25, 8);
    const lintelGeo = new THREE.BoxGeometry(3.5, 0.22, 0.28);

    for (let idx = 0; idx < archSpecs.length; idx++) {
      const spec = archSpecs[idx];
      const g = new THREE.Group();

      // Grounded stone & mossy boulder islet foundation
      this.addMossyRockFoundation(g, 0, 0, 2.1, 6, 1601 + idx * 97);
      const plinth = new THREE.Mesh(plinthGeo, mats.stoneMasonry);
      plinth.position.y = -0.05;
      g.add(plinth);

      const deck = new THREE.Mesh(deckGeo, mats.wetPierWood);
      deck.position.y = 0.36;
      g.add(deck);

      for (const sx of [-1.25, 1.25]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(sx, 1.98, 0);
        g.add(post);
      }

      const lintel = new THREE.Mesh(lintelGeo, mats.carvedTimber);
      lintel.position.set(0, 3.45, 0);
      g.add(lintel);

      const capRoof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(4.4, 2.1, 2.6, 0.4, 0.78, 0.24, 6, 4),
        mats.pagodaRoof
      );
      capRoof.position.set(0, 3.58, 0);
      g.add(capRoof);

      // 3 suspended 3D Hoi An silk lanterns + mirrored reflections
      for (const [li, lx] of ([-0.95, 0.0, 0.95] as const).entries()) {
        const l = this.createSilkLanternUnit(0.17, 0.36, li === 1 ? 'garlic' : 'pumpkin', li === 1 ? mats.silkCrimson : mats.silkAmber, true);
        l.position.set(lx, 2.86, 0);
        g.add(l);

        const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.25, 6), mats.waterReflColumn);
        lr.position.set(lx, -2.86, 0);
        lr.renderOrder = 1;
        g.add(lr);
      }

      g.position.set(spec.x, 0, spec.z);
      g.rotation.y = spec.rotY;
      arches.add(g);
    }

    this.scene.add(arches);
  }

export function buildWaterArchwayGate(this: LanternNightScene): void {
    const gateGroup = new THREE.Group();
    gateGroup.name = 'WaterArchwayGate';
    gateGroup.position.set(28, 0, -22);
    gateGroup.rotation.y = -0.42;
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.28, 0.36, 8.8, 10);
    const collarGeo = new THREE.CylinderGeometry(0.62, 0.78, 1.15, 8);
    for (const sx of [-3.4, 3.4]) {
      const col = new THREE.Mesh(colGeo, mats.carvedTimber);
      col.position.set(sx, 3.4, 0);
      gateGroup.add(col);

      const collar = new THREE.Mesh(collarGeo, mats.stoneMasonry);
      collar.position.set(sx, 0.05, 0);
      gateGroup.add(collar);
    }

    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.38, 0.44), mats.carvedTimber);
    lowerBeam.position.set(0, 6.2, 0);
    gateGroup.add(lowerBeam);

    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.44, 0.62), mats.carvedTimber);
    upperBeam.position.set(0, 7.55, 0);
    gateGroup.add(upperBeam);

    // Sweeping upturned curved Vietnamese pagoda gateway roof
    const gateRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(12.2, 2.8, 8.8, 0.6, 1.55, 0.56, 8, 5),
      mats.pagodaRoof
    );
    gateRoof.position.set(0, 7.65, 0);
    gateGroup.add(gateRoof);

    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.92, 0.20), mats.burnishedBrass);
    plaque.position.set(0, 6.88, 0);
    gateGroup.add(plaque);

    for (const [idx, sx] of ([-2.05, 2.05] as const).entries()) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5), mats.burnishedBrass);
      cord.position.set(sx, 5.55, 0);
      gateGroup.add(cord);

      const lantern = this.createSilkLanternUnit(0.34, 0.78, 'garlic', idx === 0 ? mats.silkAmber : mats.silkCrimson, true);
      lantern.position.set(sx, 4.78, 0);
      gateGroup.add(lantern);

      const glRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 1.85, 8), mats.waterReflColumn);
      glRefl.position.set(sx, -4.85, 0);
      glRefl.renderOrder = 1;
      gateGroup.add(glRefl);
    }

    const pedBaseGeo = new THREE.CylinderGeometry(0.38, 0.54, 1.85, 6);
    const pedCapGeo = new THREE.ConeGeometry(0.68, 0.45, 6);
    for (const sx of [-5.8, 5.8]) {
      const ped = new THREE.Mesh(pedBaseGeo, mats.stoneMasonry);
      ped.position.set(sx, 0.45, 1.2);
      gateGroup.add(ped);

      const fire = this.createSilkLanternUnit(0.22, 0.38, 'cylinder', mats.silkGold, true);
      fire.position.set(sx, 1.56, 1.2);
      gateGroup.add(fire);

      const cap = new THREE.Mesh(pedCapGeo, mats.pagodaRoof);
      cap.position.set(sx, 1.98, 1.2);
      gateGroup.add(cap);

      const fireRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.95, 6), mats.waterReflColumn);
      fireRefl.position.set(sx, -1.68, 1.2);
      fireRefl.renderOrder = 1;
      gateGroup.add(fireRefl);
    }

    const gateLight = new THREE.PointLight('#ff982e', 5.0, 26, 1.3);
    gateLight.position.set(0, 4.5, 0);
    gateLight.userData.baseIntensity = 5.0;
    gateGroup.add(gateLight);
    this.warmLights.push(gateLight);

    this.scene.add(gateGroup);
  }

export function buildWaterBellShrine(this: LanternNightScene): void {
    const shrine = new THREE.Group();
    shrine.name = 'WaterBellShrine';
    shrine.position.set(34, 0, -6);
    const mats = this.sharedMats!;

    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 4.2), mats.stoneMasonry);
    stoneBase.position.y = -0.02;
    shrine.add(stoneBase);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 3.8), mats.wetPierWood);
    deck.position.y = 0.55;
    shrine.add(deck);

    const colGeo = new THREE.CylinderGeometry(0.11, 0.14, 4.4, 8);
    for (const cx of [-1.45, 1.45]) {
      for (const cz of [-1.45, 1.45]) {
        const col = new THREE.Mesh(colGeo, mats.carvedTimber);
        col.position.set(cx, 1.65, cz);
        shrine.add(col);

        const gl = this.createSilkLanternUnit(0.16, 0.34, 'pumpkin', mats.silkAmber, true);
        gl.position.set(cx * 1.25, 3.35, cz * 1.25);
        shrine.add(gl);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.15, 6), mats.waterReflColumn);
        refl.position.set(cx * 1.25, -3.45, cz * 1.25);
        refl.renderOrder = 1;
        shrine.add(refl);
      }
    }

    const roof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(5.2, 5.2, 1.1, 1.1, 1.65, 0.42, 6, 6),
      mats.pagodaRoof
    );
    roof.position.y = 3.72;
    shrine.add(roof);

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.92, 10), mats.burnishedBrass);
    bell.position.y = 2.65;
    shrine.add(bell);

    const light = new THREE.PointLight('#ff9a26', 4.4, 22, 1.3);
    light.position.set(0, 2.5, 0);
    light.userData.baseIntensity = 4.4;
    shrine.add(light);
    this.warmLights.push(light);

    this.scene.add(shrine);
  }

export function buildBellShrineFloatingDock(this: LanternNightScene): void {
    const dock = new THREE.Group();
    dock.name = 'BellShrineFloatingDock';
    dock.position.set(34, 0, -2.0);
    const mats = this.sharedMats!;

    const brassMat = mats.burnishedBrass;
    const glowMat = mats.silkGold;
    const reflMat = mats.waterReflColumn;

    // Grounded timber dock deck spanning seamlessly from WaterBellShrine (z = -6) to z = +0.3
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 4.6), mats.wetPierWood);
    deck.position.set(0, 0.46, 0);
    dock.add(deck);

    const pilingGeo = new THREE.CylinderGeometry(0.10, 0.13, 1.55, 6);
    for (const dx of [-1.1, 1.1]) {
      for (const dz of [-1.8, 0.2, 1.95]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(dx, -0.25, dz);
        dock.add(piling);
      }
    }

    const postGeo = new THREE.CylinderGeometry(0.08, 0.10, 1.35, 6);
    const capGeo = new THREE.SphereGeometry(0.10, 7, 5);
    for (const dx of [-1.05, 1.05]) {
      const p = new THREE.Mesh(postGeo, mats.carvedTimber);
      p.position.set(dx, 0.72, 2.05);
      dock.add(p);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(dx, 1.42, 2.05);
      dock.add(cap);
    }

    // Low water-edge dock lantern + mirrored reflection
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glowMat);
    orb.position.set(-1.05, 1.62, 2.05);
    dock.add(orb);

    const orbRefl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 5), reflMat);
    orbRefl.position.set(-1.05, -1.62, 2.05);
    orbRefl.scale.set(1.1, 1.85, 1.1);
    orbRefl.renderOrder = 1;
    dock.add(orbRefl);

    // 3 spare glowing lotus hoa đăng resting near the dock tip
    const spareGeo = createHoaDangGeometry();
    for (const [lx, lz] of [[0.35, 1.4], [0.65, 1.65], [0.22, 1.78]]) {
      const s = new THREE.Mesh(spareGeo, glowMat);
      s.position.set(lx, 0.56, lz);
      s.scale.setScalar(0.5);
      dock.add(s);
    }

    this.scene.add(dock);
  }

export function buildWeepingWillowIslets(this: LanternNightScene): void {
    const isletsGroup = new THREE.Group();
    isletsGroup.name = 'WeepingWillowLanternIslets';

    const rockMat = new THREE.MeshStandardMaterial({ color: '#0b0a0e', roughness: 0.95 });
    const barkMat = new THREE.MeshStandardMaterial({ color: '#110c09', roughness: 0.92 });
    const curtainMat = new THREE.MeshStandardMaterial({
      color: '#090d0b',
      roughness: 0.95,
      side: THREE.DoubleSide
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa230' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const isletCoords: Array<[number, number, number]> = [
      [-48, -34, 0.3],
      [46, -38, -0.4]
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.48, 5.2, 7);
    const frondGeo = new THREE.CylinderGeometry(0.06, 0.16, 4.4, 5);
    const orbGeo = new THREE.SphereGeometry(0.18, 7, 6);

    for (const [ix, iz, lean] of isletCoords) {
      const islet = new THREE.Group();
      islet.position.set(ix, 0, iz);

      // Low dark obsidian islet mound
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 0.85, 8), rockMat);
      mound.position.y = 0.2;
      islet.add(mound);

      // Leaning willow trunk
      const trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.position.set(0, 2.75, 0);
      trunk.rotation.z = lean;
      islet.add(trunk);

      // Exact top of leaning trunk (height 5.2, centered at y=2.75)
      const crownX = -Math.sin(lean) * 2.45;
      const crownY = 2.75 + Math.cos(lean) * 2.45;
      const upVec = new THREE.Vector3(0, 1, 0);

      // 8 arched primary boughs from trunk crown to drooping weeping willow curtains + 6 nestled warm lanterns per islet
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const r = 2.1 + (i % 2) * 0.7;
        const fx = crownX + Math.cos(ang) * r;
        const fz = Math.sin(ang) * r;
        const frondTopY = crownY + 0.35;

        // Primary bough physically connecting trunk crown to frond attachment point
        const boughVec = new THREE.Vector3(fx - crownX, frondTopY - crownY, fz);
        const boughLen = boughVec.length();
        const boughGeo = new THREE.CylinderGeometry(0.06, 0.13, boughLen, 5);
        boughGeo.translate(0, boughLen * 0.5, 0);
        const bough = new THREE.Mesh(boughGeo, barkMat);
        bough.position.set(crownX, crownY, 0);
        bough.quaternion.setFromUnitVectors(upVec, boughVec.clone().normalize());
        islet.add(bough);

        const frond = new THREE.Mesh(frondGeo, curtainMat);
        frond.position.set(fx, frondTopY - 2.15, fz);
        islet.add(frond);

        if (i < 6) {
          const ly = 2.0 + (i % 3) * 0.75;
          const orb = new THREE.Mesh(orbGeo, glowMat);
          orb.position.set(fx * 1.05, ly, fz * 1.05);
          islet.add(orb);

          const refl = new THREE.Mesh(orbGeo, reflMat);
          refl.position.set(fx * 1.05, -ly * 1.08, fz * 1.05);
          refl.scale.set(1.15, 1.9, 1.15);
          refl.renderOrder = 1;
          islet.add(refl);
        }
      }

      isletsGroup.add(islet);
    }

    this.scene.add(isletsGroup);
  }

export function buildNightReedClusters(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'NightReedClusters';
    const mats = this.sharedMats!;

    const reedMat = new THREE.MeshStandardMaterial({ color: '#0c1610', roughness: 0.94 });
    const lilyPadMat = new THREE.MeshStandardMaterial({ color: '#0e2217', roughness: 0.88, side: THREE.DoubleSide });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.95 });
    const craneMat = new THREE.MeshStandardMaterial({
      color: '#524432',
      emissive: '#2c1808',
      emissiveIntensity: 0.35,
      roughness: 0.65
    });

    const clusterCoords: Array<[number, number]> = [
      [-30, -24], [-42, -26], [-44, -12],
      [34, -26], [40, -18], [38, -32],
      // Outer NW / NE / SW / SE bay reed shoals
      [-58, -38], [-70, -24], [-48, -64],
      [58, -38], [70, -24], [48, -64],
      [-54, 38], [-68, 22], [-42, 54],
      [54, 38], [68, 22], [42, 54]
    ];

    const stalkGeo = new THREE.CylinderGeometry(0.022, 0.038, 2.1, 4);
    const tipGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.28, 5);
    const padGeo = new THREE.CircleGeometry(0.58, 9, 0.22, Math.PI * 1.86);
    padGeo.rotateX(-Math.PI / 2);

    for (let c = 0; c < clusterCoords.length; c++) {
      const [rx, rz] = clusterCoords[c];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + c;
        const rad = 0.28 + (i % 3) * 0.48;
        const sx = rx + Math.cos(ang) * rad;
        const sz = rz + Math.sin(ang) * rad;
        const hScale = 0.72 + (i % 4) * 0.16;

        const stalk = new THREE.Mesh(stalkGeo, reedMat);
        stalk.position.set(sx, 0.75 * hScale, sz);
        stalk.scale.y = hScale;
        stalk.rotation.z = Math.cos(ang) * 0.14;
        stalk.rotation.x = Math.sin(ang) * 0.12;
        group.add(stalk);

        if (i % 2 === 0) {
          const tip = new THREE.Mesh(tipGeo, reedMat);
          tip.position.set(sx + Math.cos(ang) * 0.15, 1.52 * hScale, sz + Math.sin(ang) * 0.12);
          group.add(tip);
        }

        // Surrounding floating lily-pad shoal discs
        const pad = new THREE.Mesh(padGeo, lilyPadMat);
        pad.position.set(sx + Math.cos(ang) * 0.85, 0.015, sz + Math.sin(ang) * 0.85);
        pad.rotation.y = ang + c;
        pad.scale.setScalar(0.75 + (i % 3) * 0.28);
        group.add(pad);
      }
    }

    // Outer NW / NE / SW / SE bay mossy rock islets with carved stone lanterns
    const isletSpecs: Array<[number, number, number]> = [
      [-60, -34, 1.15],
      [-74, -14, 1.05],
      [60, -34, 1.15],
      [74, -14, 1.05],
      [-52, 42, 1.10],
      [-70, 26, 1.00],
      [52, 42, 1.10],
      [70, 26, 1.00],
      [-38, 52, 1.05],
      [38, 52, 1.05]
    ];
    const isletBaseGeo = new THREE.CylinderGeometry(2.1, 2.8, 0.65, 8);
    const stonePedGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.25, 6);
    const stoneCapGeo = new THREE.ConeGeometry(0.52, 0.36, 6);
    for (let ii = 0; ii < isletSpecs.length; ii++) {
      const [ix, iz, sc] = isletSpecs[ii];
      const islet = new THREE.Group();
      islet.position.set(ix, 0, iz);
      islet.scale.setScalar(sc);

      this.addMossyRockFoundation(islet, 0, 0, 2.0, 6, 8100 + ii * 31);
      const base = new THREE.Mesh(isletBaseGeo, mats.mossyRock);
      base.position.y = -0.04;
      islet.add(base);

      const ped = new THREE.Mesh(stonePedGeo, mats.stoneMasonry);
      ped.position.y = 0.72;
      islet.add(ped);

      const chamber = this.createSilkLanternUnit(0.18, 0.34, 'cylinder', mats.silkGold, true);
      chamber.position.y = 1.48;
      islet.add(chamber);

      const cap = new THREE.Mesh(stoneCapGeo, mats.pagodaRoof);
      cap.position.y = 1.82;
      islet.add(cap);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 1.2, 6), mats.waterReflColumn);
      refl.position.y = -1.48;
      refl.renderOrder = 1;
      islet.add(refl);

      group.add(islet);
    }

    // Anchored outer-bay sampan boats moored in NW, NE, SW, SE coves beside mooring posts
    const anchoredSampans: Array<[number, number, number]> = [
      [-64, -26, 0.45],
      [64, -26, -0.45],
      [-58, 34, -0.35],
      [58, 34, 0.35],
      [-44, 46, 0.78],
      [44, 46, -0.78]
    ];
    const hullGeo = new THREE.CylinderGeometry(0.68, 0.38, 5.4, 8, 1, false, 0, Math.PI);
    hullGeo.rotateZ(Math.PI / 2);
    hullGeo.rotateX(Math.PI);
    const canopyGeo = new THREE.CylinderGeometry(0.60, 0.60, 1.9, 8, 1, true, -Math.PI * 0.5, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);
    const moorGeo = new THREE.CylinderGeometry(0.08, 0.10, 1.65, 6);
    for (const [bx, bz, yaw] of anchoredSampans) {
      const boat = new THREE.Group();
      boat.position.set(bx, 0.02, bz);
      boat.rotation.y = yaw;

      const hull = new THREE.Mesh(hullGeo, mats.wetPierWood);
      hull.position.y = 0.24;
      boat.add(hull);

      const canopy = new THREE.Mesh(canopyGeo, mats.pagodaRoof);
      canopy.position.set(-0.2, 0.38, 0);
      boat.add(canopy);

      const post = new THREE.Mesh(moorGeo, mats.carvedTimber);
      post.position.set(2.9, 0.25, 0.9);
      boat.add(post);

      const bowLantern = this.createSilkLanternUnit(0.15, 0.30, 'garlic', mats.silkAmber, true);
      bowLantern.position.set(2.35, 1.15, 0);
      boat.add(bowLantern);

      const bowRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.9, 6), mats.waterReflColumn);
      bowRefl.position.set(2.35, -1.25, 0);
      bowRefl.renderOrder = 1;
      boat.add(bowRefl);

      group.add(boat);
    }

    // 2 serene night cranes perched on low dark basalt rocks near Water Pavilion & Water Gate
    const craneSpots: Array<[number, number, number]> = [
      [-30, -24, 0.6],
      [34, -26, -0.8]
    ];
    for (const [cx, cz, yaw] of craneSpots) {
      const cg = new THREE.Group();
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.42, 6), rockMat);
      rock.position.y = 0.08;
      cg.add(rock);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 4), craneMat);
      leg.position.set(0, 0.56, 0);
      cg.add(leg);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), craneMat);
      body.position.set(0, 0.92, 0);
      body.scale.set(0.85, 0.75, 1.45);
      cg.add(body);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.52, 5), craneMat);
      neck.position.set(0, 1.24, 0.22);
      neck.rotation.x = 0.25;
      cg.add(neck);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), craneMat);
      head.position.set(0, 1.50, 0.29);
      cg.add(head);

      cg.position.set(cx, 0, cz);
      cg.rotation.y = yaw;
      group.add(cg);
    }

    this.scene.add(group);
  }

export function buildFarHorizonMarkerPylons(this: LanternNightScene): void {
    const pylons = new THREE.Group();
    pylons.name = 'FarHorizonMarkerPylons';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#110b08', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.42, metalness: 0.76 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffae3c' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const mastGeo = new THREE.CylinderGeometry(0.12, 0.22, 6.2, 6);
    const capGeo = new THREE.ConeGeometry(0.62, 0.48, 6);
    const beaconGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.62, 7);

    for (const px of [-34, 34]) {
      const g = new THREE.Group();
      this.addMossyRockFoundation(g, 0, 0, 1.25, 5, px > 0 ? 1801 : 1802);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 0.55, 7), this.sharedMats!.stoneMasonry);
      plinth.position.y = 0.05;
      g.add(plinth);

      const mast = new THREE.Mesh(mastGeo, woodMat);
      mast.position.y = 2.6;
      g.add(mast);

      const beacon = new THREE.Mesh(beaconGeo, glowMat);
      beacon.position.y = 5.85;
      g.add(beacon);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.y = 6.38;
      g.add(cap);

      const refl = new THREE.Mesh(beaconGeo, reflMat);
      refl.position.y = -6.25;
      refl.scale.set(1.25, 2.3, 1.25);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(px, 0, -64);
      pylons.add(g);
    }

    this.scene.add(pylons);
  }

export function buildFarWaterLanternKiosks(this: LanternNightScene): void {
    const kiosks = new THREE.Group();
    kiosks.name = 'FarWaterLanternKiosks';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#140c08', roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.4, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffab38' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const postGeo = new THREE.CylinderGeometry(0.14, 0.20, 4.8, 7);
    const roofGeo = new THREE.ConeGeometry(1.95, 0.85, 6);
    const orbGeo = new THREE.CylinderGeometry(0.24, 0.20, 0.55, 7);

    for (const kx of [-28, 28]) {
      const g = new THREE.Group();
      this.addMossyRockFoundation(g, 0, 0, 1.45, 5, kx > 0 ? 2301 : 2302);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.55, 7), this.sharedMats!.stoneMasonry);
      plinth.position.y = 0.05;
      g.add(plinth);

      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.y = 2.0;
      g.add(post);

      const roof = new THREE.Mesh(roofGeo, woodMat);
      roof.position.y = 4.65;
      g.add(roof);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), brassMat);
      finial.position.y = 5.15;
      g.add(finial);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.y = 3.72;
      g.add(orb);

      const refl = new THREE.Mesh(orbGeo, reflMat);
      refl.position.y = -3.95;
      refl.scale.set(1.2, 2.1, 1.2);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(kx, 0, -46);
      kiosks.add(g);
    }

    this.scene.add(kiosks);
  }

export function buildFloatingBellBuoys(this: LanternNightScene): void {
    this.bellBuoys = [];
    const root = new THREE.Group();
    root.name = 'FloatingBellBuoys';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#160e09', roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.4, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa334' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const positions: Array<[number, number, number]> = [
      [-20, 8, 0.4],
      [24, 6, 1.9],
      [-16, -34, 3.5],
      [22, -36, 5.1]
    ];

    const floatGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.20, 6);
    const legGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.35, 6);
    const bellGeo = new THREE.CylinderGeometry(0.16, 0.28, 0.42, 8);
    const orbGeo = new THREE.SphereGeometry(0.22, 8, 6);

    for (const [bx, bz, phase] of positions) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(floatGeo, woodMat);
      base.position.y = 0.05;
      g.add(base);

      // Tripod timber frame supporting a central brass bell & glowing lantern
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(Math.cos(ang) * 0.45, 1.15, Math.sin(ang) * 0.45);
        leg.rotation.z = Math.cos(ang) * 0.22;
        leg.rotation.x = -Math.sin(ang) * 0.22;
        g.add(leg);
      }

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 6), woodMat);
      cap.position.y = 2.35;
      g.add(cap);

      const bell = new THREE.Mesh(bellGeo, brassMat);
      bell.position.y = 1.82;
      g.add(bell);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.y = 1.25;
      g.add(orb);

      const orbRefl = new THREE.Mesh(orbGeo, reflMat);
      orbRefl.position.y = -1.38;
      orbRefl.scale.set(1.15, 1.9, 1.15);
      orbRefl.renderOrder = 1;
      g.add(orbRefl);

      g.position.set(bx, 0.02, bz);
      root.add(g);
      this.bellBuoys.push({ group: g, phase });
    }

    this.scene.add(root);
  }

export function buildSilhouettedSampanBoats(this: LanternNightScene): void {
    this.boatGroups = [];
    const mats = this.sharedMats!;
    this.boatWakeMaterial = createBoatWakeMaterial();

    const boatSpecs: Array<{
      x: number;
      z: number;
      orbitRx: number;
      orbitRz: number;
      speed: number;
      phase: number;
    }> = [
      { x: -6, z: -10, orbitRx: 6.5, orbitRz: 4.5, speed: 0.068, phase: 0.6 },
      { x: 12, z: -22, orbitRx: 8.5, orbitRz: 5.5, speed: -0.055, phase: 2.3 },
      { x: 4, z: -38, orbitRx: 11.0, orbitRz: 6.0, speed: 0.048, phase: 4.1 }
    ];

    const hullGeo = new THREE.CylinderGeometry(0.75, 0.42, 6.4, 8, 1, false, 0, Math.PI);
    hullGeo.rotateZ(Math.PI / 2);
    hullGeo.rotateX(Math.PI);

    const canopyGeo = new THREE.CylinderGeometry(0.68, 0.68, 2.2, 8, 1, true, -Math.PI * 0.5, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);

    const prowCurveGeo = new THREE.ConeGeometry(0.24, 1.15, 6);
    const poleGeo = new THREE.CylinderGeometry(0.03, 0.035, 1.55, 6);
    const boatmanGeo = new THREE.ConeGeometry(0.26, 0.95, 6);
    const hatGeo = new THREE.ConeGeometry(0.32, 0.16, 8);
    const oarGeo = new THREE.CylinderGeometry(0.02, 0.03, 2.2, 5);

    const wakeGeo = new THREE.PlaneGeometry(11.5, 4.4);
    wakeGeo.rotateX(-Math.PI / 2);

    for (const spec of boatSpecs) {
      const group = new THREE.Group();
      group.name = 'LanternSampanBoat';

      const hull = new THREE.Mesh(hullGeo, mats.wetPierWood);
      hull.position.set(0, 0.28, 0);
      group.add(hull);

      const prow = new THREE.Mesh(prowCurveGeo, mats.carvedTimber);
      prow.position.set(3.25, 0.62, 0);
      prow.rotation.z = -0.65;
      group.add(prow);

      const stern = new THREE.Mesh(prowCurveGeo, mats.carvedTimber);
      stern.position.set(-3.15, 0.55, 0);
      stern.rotation.z = 0.58;
      group.add(stern);

      const canopy = new THREE.Mesh(canopyGeo, mats.pagodaRoof);
      canopy.position.set(-0.2, 0.42, 0);
      group.add(canopy);

      // Warm miniature glowing cabin lantern inside sampan canopy
      const cabinGlow = this.createSilkLanternUnit(0.14, 0.24, 'pumpkin', mats.silkAmber, false);
      cabinGlow.position.set(-0.2, 0.65, 0);
      group.add(cabinGlow);

      const boatman = new THREE.Mesh(boatmanGeo, mats.shoreSilhouette);
      boatman.position.set(-1.95, 0.85, 0);
      group.add(boatman);

      const hat = new THREE.Mesh(hatGeo, mats.wetPierWood);
      hat.position.set(-1.95, 1.38, 0);
      group.add(hat);

      const oar = new THREE.Mesh(oarGeo, mats.carvedTimber);
      oar.position.set(-2.25, 0.52, 0.42);
      oar.rotation.x = 0.55;
      oar.rotation.z = 0.25;
      group.add(oar);

      const pole = new THREE.Mesh(poleGeo, mats.carvedTimber);
      pole.position.set(2.62, 0.98, 0);
      pole.rotation.z = -0.28;
      group.add(pole);

      const bowLantern = this.createSilkLanternUnit(0.17, 0.36, 'garlic', mats.silkAmber, true);
      bowLantern.position.set(2.90, 1.52, 0);
      group.add(bowLantern);

      const bowRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.95, 6), mats.waterReflColumn);
      bowRefl.position.set(2.90, -1.62, 0);
      bowRefl.renderOrder = 1;
      group.add(bowRefl);

      const wake = new THREE.Mesh(wakeGeo, this.boatWakeMaterial);
      wake.name = 'BoatRippleWake';
      wake.position.set(-3.1, 0.015, 0);
      wake.renderOrder = 3;
      group.add(wake);

      group.position.set(spec.x, 0.02, spec.z);
      this.scene.add(group);
      this.boatGroups.push({
        group,
        oar,
        baseX: spec.x,
        baseZ: spec.z,
        orbitRx: spec.orbitRx,
        orbitRz: spec.orbitRz,
        speed: spec.speed,
        phase: spec.phase
      });
    }
  }

export function buildDragonLanternBarge(this: LanternNightScene): void {
    const barge = new THREE.Group();
    barge.name = 'DragonLanternBarge';
    const mats = this.sharedMats!;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.75, 2.7), mats.wetPierWood);
    hull.position.set(0, 0.35, 0);
    barge.add(hull);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 2.6, 8), mats.carvedTimber);
    neck.position.set(6.15, 1.35, 0);
    neck.rotation.z = -0.45;
    barge.add(neck);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 6), mats.burnishedBrass);
    head.position.set(7.05, 2.48, 0);
    head.rotation.z = -1.25;
    barge.add(head);

    const pearl = this.createSilkLanternUnit(0.22, 0.34, 'pumpkin', mats.silkGold, true);
    pearl.position.set(7.75, 2.42, 0);
    barge.add(pearl);

    const pearlRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 1.15, 6), mats.waterReflColumn);
    pearlRefl.position.set(7.75, -2.55, 0);
    pearlRefl.renderOrder = 1;
    barge.add(pearlRefl);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 2.2, 7), mats.carvedTimber);
    tail.position.set(-5.95, 1.22, 0);
    tail.rotation.z = 0.48;
    barge.add(tail);

    const pillarGeo = new THREE.CylinderGeometry(0.09, 0.1, 2.2, 6);
    for (const px of [-2.4, 2.4]) {
      for (const pz of [-1.05, 1.05]) {
        const p = new THREE.Mesh(pillarGeo, mats.carvedTimber);
        p.position.set(px, 1.75, pz);
        barge.add(p);
      }
    }

    // Glowing recessed lattice cabin panels along the barge pavilion sides
    for (const sz of [-1.05, 1.05]) {
      const bargeWin = this.createRecessedLatticeWindowGroup(3.2, 1.15, 6, 2);
      bargeWin.position.set(0, 1.55, sz);
      if (sz < 0) bargeWin.rotation.y = Math.PI;
      barge.add(bargeWin);
    }

    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(7.2, 3.8, 3.4, 1.2, 0.85, 0.28, 6, 4),
      mats.pagodaRoof
    );
    lowerRoof.position.set(0, 2.85, 0);
    barge.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(4.4, 2.4, 1.2, 0.4, 0.85, 0.22, 5, 4),
      mats.pagodaRoof
    );
    upperRoof.position.set(0, 3.55, 0);
    barge.add(upperRoof);

    for (const [idx, lx] of ([-2.8, 0.0, 2.8] as const).entries()) {
      for (const lz of [-1.52, 1.52]) {
        const l = this.createSilkLanternUnit(0.18, 0.40, 'garlic', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
        l.position.set(lx, 2.52, lz);
        barge.add(l);

        const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.25, 6), mats.waterReflColumn);
        lr.position.set(lx, -2.72, lz);
        lr.renderOrder = 1;
        barge.add(lr);
      }
    }

    if (this.boatWakeMaterial) {
      const bargeWakeGeo = new THREE.PlaneGeometry(18.0, 6.8);
      bargeWakeGeo.rotateX(-Math.PI / 2);
      const bargeWake = new THREE.Mesh(bargeWakeGeo, this.boatWakeMaterial);
      bargeWake.name = 'DragonBargeWake';
      bargeWake.position.set(-5.8, 0.016, 0);
      bargeWake.renderOrder = 3;
      barge.add(bargeWake);
    }

    const bargeLight = new THREE.PointLight('#ff9a26', 4.6, 28, 1.3);
    bargeLight.position.set(0, 2.2, 0);
    bargeLight.userData.baseIntensity = 4.6;
    barge.add(bargeLight);
    this.warmLights.push(bargeLight);

    barge.position.set(-14, 0.02, -46);
    this.scene.add(barge);
    this.dragonBarge = barge;
  }

export function buildPhoenixEscortBoats(this: LanternNightScene): void {
    this.phoenixBoats = [];
    const root = new THREE.Group();
    root.name = 'PhoenixEscortBoats';

    const hullMat = new THREE.MeshStandardMaterial({ color: '#130b08', roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a36b24', roughness: 0.38, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffab38' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const specs: Array<{ baseZ: number; phase: number; ampX: number }> = [
      { baseZ: -39, phase: 0.6, ampX: 22 },
      { baseZ: -53, phase: 3.7, ampX: 24 }
    ];

    const hullGeo = new THREE.BoxGeometry(6.8, 0.52, 1.75);
    const prowGeo = new THREE.ConeGeometry(0.24, 1.45, 6);
    const cabinGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.65, 6);
    const wakeGeo = new THREE.PlaneGeometry(12.5, 4.6);
    wakeGeo.rotateX(-Math.PI / 2);

    for (const s of specs) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.y = 0.25;
      g.add(hull);

      const prow = new THREE.Mesh(prowGeo, brassMat);
      prow.position.set(3.85, 0.95, 0);
      prow.rotation.z = -0.68;
      g.add(prow);

      const cabin = new THREE.Mesh(cabinGeo, glowMat);
      cabin.position.set(0, 1.15, 0);
      g.add(cabin);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.65, 6), hullMat);
      roof.position.set(0, 2.25, 0);
      g.add(roof);

      const cabinRefl = new THREE.Mesh(cabinGeo, reflMat);
      cabinRefl.position.set(0, -1.25, 0);
      cabinRefl.scale.set(1.15, 1.85, 1.15);
      cabinRefl.renderOrder = 1;
      g.add(cabinRefl);

      if (this.boatWakeMaterial) {
        const wake = new THREE.Mesh(wakeGeo, this.boatWakeMaterial);
        wake.position.set(-3.8, 0.015, 0);
        wake.renderOrder = 3;
        g.add(wake);
      }

      g.position.set(0, 0.02, s.baseZ);
      root.add(g);
      this.phoenixBoats.push({ group: g, baseZ: s.baseZ, phase: s.phase, ampX: s.ampX });
    }

    this.scene.add(root);
  }
