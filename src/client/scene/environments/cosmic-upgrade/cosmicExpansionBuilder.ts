import * as THREE from 'three';

export interface CosmicExpansionHandle {
  group: THREE.Group;
  update: (elapsedTime: number, cameraPos?: THREE.Vector3) => void;
  dispose: () => void;
}

type GroundHeightFn = (x: number, z: number) => number;

/**
 * Builds the Dreamerize Cosmic Expansion Pack:
 * 1. Orbital Dyson Arc Megastructure across the sky
 * 2. Bioluminescent Crystal Forest & Mirror Aether Pool (East)
 * 3. Gravitational Plasma Rift & Hard-Light Energy Bridge (North-Central)
 * 4. Derelict Starship Graveyard (South-West)
 * 5. Giant Celestial Orrery & Levitating Monolith Ring (North-West)
 * 6. Zero-G Floating Asteroid Archipelago & Skyward Deck (North-East)
 * 7. Dynamic Deep-Space Freighter Convoy cruising the upper sky
 */
export function buildCosmicExpansion(
  scene: THREE.Scene,
  getGroundHeight: GroundHeightFn
): CosmicExpansionHandle {
  const root = new THREE.Group();
  root.name = 'CosmicWorldExpansion';
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Shared animated handles
  const orreryRings: Array<{ mesh: THREE.Object3D; sx: number; sy: number; sz: number }> = [];
  const levitatingMonoliths: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  const floatingIslands: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  const distressBeacons: THREE.MeshStandardMaterial[] = [];
  const crystalMaterials: THREE.MeshStandardMaterial[] = [];
  const gravPadRings: THREE.Mesh[] = [];
  let bridgeEnergyMat: THREE.MeshBasicMaterial | null = null;
  let aetherPoolMat: THREE.MeshStandardMaterial | null = null;
  let orreryCoreMesh: THREE.Mesh | null = null;
  let warpCoreMesh: THREE.Mesh | null = null;
  let convoyGroup: THREE.Group | null = null;
  let crystalMotes: THREE.Points | null = null;

  // ---------------------------------------------------------------------------
  // 1. BROKEN ORBITAL DYSON ARC MEGASTRUCTURE (Look-Up Awe)
  // ---------------------------------------------------------------------------
  {
    const arcGroup = new THREE.Group();
    arcGroup.name = 'CosmicOrbitalDysonArc';
    arcGroup.position.set(0, -45, 0);
    arcGroup.rotation.set(0.32, -0.42, 0.18);

    const arcMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x263147,
        metalness: 0.78,
        roughness: 0.38,
        emissive: 0x0b162a,
        emissiveIntensity: 0.55
      })
    );
    const conduitMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending
      })
    );
    const amberBeaconMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      })
    );

    // Two broken megastructure arc segments spanning the upper sky
    const mainArcGeo = track(new THREE.TorusGeometry(395, 3.2, 10, 96, Math.PI * 0.62));
    const mainArc = new THREE.Mesh(mainArcGeo, arcMat);
    mainArc.rotation.z = Math.PI * 0.14;
    arcGroup.add(mainArc);

    const conduitGeo = track(new THREE.TorusGeometry(391.2, 0.85, 8, 96, Math.PI * 0.62));
    const conduit = new THREE.Mesh(conduitGeo, conduitMat);
    conduit.rotation.z = Math.PI * 0.14;
    arcGroup.add(conduit);

    const brokenArcGeo = track(new THREE.TorusGeometry(395, 2.8, 10, 48, Math.PI * 0.22));
    const brokenArc = new THREE.Mesh(brokenArcGeo, arcMat);
    brokenArc.rotation.z = Math.PI * 0.82;
    arcGroup.add(brokenArc);

    // Instanced orbital station city-lights along the Dyson arc
    const lightGeo = track(new THREE.BoxGeometry(2.6, 1.4, 4.5));
    const lightCount = 48;
    const lightsInst = new THREE.InstancedMesh(lightGeo, amberBeaconMat, lightCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lightCount; i++) {
      const t = i / (lightCount - 1);
      const angle = Math.PI * (0.15 + t * 0.60);
      const r = 392.5 + (i % 2 === 0 ? 3.5 : -3.5);
      dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r, (i % 3 - 1) * 2.2);
      dummy.rotation.set(0, 0, angle + Math.PI * 0.5);
      dummy.scale.setScalar(0.8 + (i % 4) * 0.35);
      dummy.updateMatrix();
      lightsInst.setMatrixAt(i, dummy.matrix);
    }
    lightsInst.instanceMatrix.needsUpdate = true;
    arcGroup.add(lightsInst);

    root.add(arcGroup);
  }

  // ---------------------------------------------------------------------------
  // 2. BIOLUMINESCENT CRYSTAL FOREST & MIRROR AETHER POOL (East: 108, -22)
  // ---------------------------------------------------------------------------
  {
    const cx = 108;
    const cz = -22;
    const cy = getGroundHeight(cx, cz);
    const forestGroup = new THREE.Group();
    forestGroup.name = 'BioluminescentCrystalForest';

    // Mirror Aether Pool
    const poolGeo = track(new THREE.CircleGeometry(21, 48));
    aetherPoolMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.62,
        metalness: 0.92,
        roughness: 0.08,
        transparent: true,
        opacity: 0.86
      })
    );
    const poolMesh = new THREE.Mesh(poolGeo, aetherPoolMat);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.set(cx, cy + 0.18, cz);
    forestGroup.add(poolMesh);

    // 3 rich crystal hues: Cyan, Emerald-Aqua, Nebula Violet
    const hues = [
      { color: 0x22d3ee, emissive: 0x0891b2 },
      { color: 0x34d399, emissive: 0x059669 },
      { color: 0xc084fc, emissive: 0x7e22ce }
    ];
    const crystalGeo = track(new THREE.CylinderGeometry(0.18, 1.35, 1.0, 6, 1, false));
    crystalGeo.translate(0, 0.5, 0);

    const dummy = new THREE.Object3D();
    for (let hIdx = 0; hIdx < hues.length; hIdx++) {
      const mat = track(
        new THREE.MeshStandardMaterial({
          color: hues[hIdx].color,
          emissive: hues[hIdx].emissive,
          emissiveIntensity: 0.95,
          roughness: 0.18,
          metalness: 0.25,
          transparent: true,
          opacity: 0.88
        })
      );
      crystalMaterials.push(mat);

      const perHue = 22;
      const inst = new THREE.InstancedMesh(crystalGeo, mat, perHue);
      inst.castShadow = false;
      inst.receiveShadow = true;

      for (let i = 0; i < perHue; i++) {
        const seed = hIdx * 100 + i * 17.3;
        const ang = (i / perHue) * Math.PI * 2 + hIdx * 0.72 + Math.sin(seed) * 0.28;
        const dist = 16 + ((Math.sin(seed * 2.1) * 0.5 + 0.5) * 28);
        const px = cx + Math.cos(ang) * dist;
        const pz = cz + Math.sin(ang) * dist;
        const py = getGroundHeight(px, pz) - 0.6;
        const height = 5.5 + (Math.abs(Math.sin(seed * 1.7)) * 15.5);
        const width = 0.75 + (Math.abs(Math.cos(seed * 3.1)) * 1.45);

        dummy.position.set(px, py, pz);
        dummy.rotation.set(
          (Math.sin(seed * 4.3) - 0.5) * 0.42,
          ang + seed,
          (Math.cos(seed * 2.9) - 0.5) * 0.42
        );
        dummy.scale.set(width, height, width);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      forestGroup.add(inst);
    }

    // Floating bioluminescent motes above the Aether Pool
    const moteCount = 160;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = i * 2.39996;
      const r = Math.sqrt(i / moteCount) * 34;
      motePos[i * 3] = cx + Math.cos(a) * r;
      motePos[i * 3 + 1] = cy + 1.2 + ((i * 0.37) % 14);
      motePos[i * 3 + 2] = cz + Math.sin(a) * r;
    }
    const moteGeo = track(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = track(
      new THREE.PointsMaterial({
        color: 0x67e8f9,
        size: 0.65,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    crystalMotes = new THREE.Points(moteGeo, moteMat);
    forestGroup.add(crystalMotes);

    // Local atmospheric point light for the crystal biome
    const crystalLight = new THREE.PointLight(0x22d3ee, 28, 75, 1.5);
    crystalLight.position.set(cx, cy + 8, cz);
    forestGroup.add(crystalLight);

    root.add(forestGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. GRAVITATIONAL PLASMA RIFT & HARD-LIGHT ENERGY BRIDGE (-24, -68)
  // ---------------------------------------------------------------------------
  {
    const bx = -24;
    const bz = -68;
    const by = getGroundHeight(bx, bz);
    const riftGroup = new THREE.Group();
    riftGroup.name = 'GravitationalPlasmaRiftBridge';

    // Glowing plasma river ribbon along the rift floor
    const plasmaMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending
      })
    );
    const plasmaCoreMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending
      })
    );
    const riverGeo = track(new THREE.PlaneGeometry(7.5, 95, 4, 24));
    riverGeo.rotateX(-Math.PI / 2);
    const riverMesh = new THREE.Mesh(riverGeo, plasmaMat);
    riverMesh.position.set(bx, by - 0.15, bz);
    riverMesh.rotation.y = 0.28;
    riftGroup.add(riverMesh);

    const coreRibbonGeo = track(new THREE.PlaneGeometry(2.4, 92, 2, 16));
    coreRibbonGeo.rotateX(-Math.PI / 2);
    const coreRibbon = new THREE.Mesh(coreRibbonGeo, plasmaCoreMat);
    coreRibbon.position.set(bx, by - 0.05, bz);
    coreRibbon.rotation.y = 0.28;
    riftGroup.add(coreRibbon);

    // Hard-Light Energy Bridge spanning across the rift
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(bx, by + 2.8, bz);
    bridgeGroup.rotation.y = 0.28;

    bridgeEnergyMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      })
    );
    const deckGeo = track(new THREE.BoxGeometry(28, 0.22, 5.2));
    const deckMesh = new THREE.Mesh(deckGeo, bridgeEnergyMat);
    bridgeGroup.add(deckMesh);

    // Side energy rails
    const railGeo = track(new THREE.BoxGeometry(28, 0.18, 0.14));
    const railMat = track(new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    for (const side of [-2.55, 2.55]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, 1.15, side);
      bridgeGroup.add(rail);
    }

    // 4 Force-Field Pylons anchoring the bridge ends
    const pylonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.72,
        roughness: 0.35
      })
    );
    const pylonGeo = track(new THREE.CylinderGeometry(0.42, 0.95, 7.2, 6));
    const emitterGeo = track(new THREE.OctahedronGeometry(0.62, 0));
    const emitterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.8
      })
    );
    for (const endX of [-14.2, 14.2]) {
      for (const sideZ of [-3.1, 3.1]) {
        const pylon = new THREE.Mesh(pylonGeo, pylonMat);
        pylon.position.set(endX, 0.8, sideZ);
        bridgeGroup.add(pylon);

        const emitter = new THREE.Mesh(emitterGeo, emitterMat);
        emitter.position.set(endX, 4.7, sideZ);
        bridgeGroup.add(emitter);
      }
    }

    riftGroup.add(bridgeGroup);

    const riftLight = new THREE.PointLight(0xd946ef, 24, 65, 1.6);
    riftLight.position.set(bx, by + 5, bz);
    riftGroup.add(riftLight);

    root.add(riftGroup);
  }

  // ---------------------------------------------------------------------------
  // 4. DERELICT STARSHIP GRAVEYARD (South-West: -112, 78)
  // ---------------------------------------------------------------------------
  {
    const sx = -112;
    const sz = 78;
    const sy = getGroundHeight(sx, sz);
    const wreckGroup = new THREE.Group();
    wreckGroup.name = 'DerelictStarshipGraveyard';
    wreckGroup.position.set(sx, sy, sz);
    wreckGroup.rotation.y = 0.65;

    const hullMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.68,
        roughness: 0.62
      })
    );
    const darkSteelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.76,
        roughness: 0.54
      })
    );

    // Split Bow Section (embedded at dramatic pitch)
    const bowGeo = track(new THREE.CylinderGeometry(2.8, 7.6, 30, 8));
    bowGeo.rotateZ(Math.PI / 2);
    const bowMesh = new THREE.Mesh(bowGeo, hullMat);
    bowMesh.position.set(-14, 3.2, 0);
    bowMesh.rotation.set(0.12, 0.08, -0.24);
    wreckGroup.add(bowMesh);

    // Split Stern Section with twin engine nacelles
    const sternGeo = track(new THREE.CylinderGeometry(6.8, 5.4, 24, 8));
    sternGeo.rotateZ(Math.PI / 2);
    const sternMesh = new THREE.Mesh(sternGeo, hullMat);
    sternMesh.position.set(16, 4.5, 4.5);
    sternMesh.rotation.set(-0.18, -0.22, 0.16);
    wreckGroup.add(sternMesh);

    const nacelleGeo = track(new THREE.CylinderGeometry(1.9, 2.5, 16, 10));
    nacelleGeo.rotateZ(Math.PI / 2);
    for (const nz of [-5.2, 5.2]) {
      const nacelle = new THREE.Mesh(nacelleGeo, darkSteelMat);
      nacelle.position.set(22, 6.2, 4.5 + nz);
      nacelle.rotation.set(-0.14, -0.22, 0.16);
      wreckGroup.add(nacelle);
    }

    // Exposed structural ribs in the central fracture gap
    const ribGeo = track(new THREE.TorusGeometry(6.4, 0.45, 6, 12, Math.PI * 1.15));
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(ribGeo, darkSteelMat);
      rib.position.set(-1 + i * 3.4, 2.2, 1.5);
      rib.rotation.y = Math.PI * 0.5;
      rib.rotation.z = -0.15 + i * 0.08;
      wreckGroup.add(rib);
    }

    // Exposed pulsing Warp Core in the center of the wreck
    const warpGeo = track(new THREE.IcosahedronGeometry(2.6, 2));
    const warpMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.65,
        roughness: 0.15,
        metalness: 0.3
      })
    );
    warpCoreMesh = new THREE.Mesh(warpGeo, warpMat);
    warpCoreMesh.position.set(3.5, 4.8, 1.8);
    wreckGroup.add(warpCoreMesh);

    // Blinking Red/Amber Distress Beacons
    const beaconGeo = track(new THREE.SphereGeometry(0.65, 12, 12));
    for (const [bxPos, byPos, bzPos] of [
      [-24, 9.2, 0],
      [25, 10.5, 4.5]
    ]) {
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: 2.2
        })
      );
      distressBeacons.push(bMat);
      const bMesh = new THREE.Mesh(beaconGeo, bMat);
      bMesh.position.set(bxPos, byPos, bzPos);
      wreckGroup.add(bMesh);
    }

    const wreckLight = new THREE.PointLight(0xf97316, 22, 60, 1.6);
    wreckLight.position.set(3.5, 8.5, 1.8);
    wreckGroup.add(wreckLight);

    root.add(wreckGroup);
  }

  // ---------------------------------------------------------------------------
  // 5. GIANT CELESTIAL ORRERY & LEVITATING MONOLITH RING (North-West: -105, -92)
  // ---------------------------------------------------------------------------
  {
    const ox = -105;
    const oz = -92;
    const oy = getGroundHeight(ox, oz);
    const orreryGroup = new THREE.Group();
    orreryGroup.name = 'CelestialOrrerySanctuary';
    orreryGroup.position.set(ox, oy, oz);

    const obsidianMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        metalness: 0.42,
        roughness: 0.28
      })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.88,
        roughness: 0.22
      })
    );

    // Stepped obsidian temple plinth
    const basePlinth = new THREE.Mesh(track(new THREE.CylinderGeometry(11, 14, 2.4, 8)), obsidianMat);
    basePlinth.position.y = 1.0;
    orreryGroup.add(basePlinth);

    const upperPlinth = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 9.2, 2.2, 8)), obsidianMat);
    upperPlinth.position.y = 3.2;
    orreryGroup.add(upperPlinth);

    // Levitating Solar Core
    const coreGeo = track(new THREE.SphereGeometry(2.6, 24, 24));
    const coreMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.0,
        roughness: 0.1
      })
    );
    orreryCoreMesh = new THREE.Mesh(coreGeo, coreMat);
    orreryCoreMesh.position.y = 14.5;
    orreryGroup.add(orreryCoreMesh);

    // 4 Counter-rotating Gilded Orrery Rings
    const ringSpecs = [
      { r: 5.5, tube: 0.24, sx: 0.35, sy: 0.55, sz: 0.12 },
      { r: 8.2, tube: 0.28, sx: -0.22, sy: -0.38, sz: 0.25 },
      { r: 11.2, tube: 0.32, sx: 0.16, sy: 0.24, sz: -0.18 },
      { r: 14.2, tube: 0.26, sx: -0.12, sy: 0.15, sz: 0.22 }
    ];
    for (const spec of ringSpecs) {
      const rMesh = new THREE.Mesh(track(new THREE.TorusGeometry(spec.r, spec.tube, 10, 64)), goldMat);
      rMesh.position.y = 14.5;
      orreryGroup.add(rMesh);
      orreryRings.push({ mesh: rMesh, sx: spec.sx, sy: spec.sy, sz: spec.sz });
    }

    // 8 Levitating Obsidian Monoliths in a 26m ritual circle
    const monoGeo = track(new THREE.CylinderGeometry(1.1, 1.8, 12.5, 6));
    const runeBandGeo = track(new THREE.TorusGeometry(1.48, 0.12, 6, 6));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const mx = Math.cos(ang) * 26;
      const mz = Math.sin(ang) * 26;
      const mGroup = new THREE.Group();
      const baseY = 8.4;
      mGroup.position.set(mx, baseY, mz);
      mGroup.rotation.y = -ang;

      const pillar = new THREE.Mesh(monoGeo, obsidianMat);
      mGroup.add(pillar);

      const band = new THREE.Mesh(runeBandGeo, goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 2.2;
      mGroup.add(band);

      orreryGroup.add(mGroup);
      levitatingMonoliths.push({ mesh: mGroup, baseY, phase: i * 0.85 });
    }

    const orreryLight = new THREE.PointLight(0xfbbf24, 30, 80, 1.5);
    orreryLight.position.set(0, 15, 0);
    orreryGroup.add(orreryLight);

    root.add(orreryGroup);
  }

  // ---------------------------------------------------------------------------
  // 6. ZERO-G FLOATING ASTEROID ARCHIPELAGO & SKYWARD DECK (North-East: 92, -118)
  // ---------------------------------------------------------------------------
  {
    const ax = 92;
    const az = -118;
    const ay = getGroundHeight(ax, az);
    const archGroup = new THREE.Group();
    archGroup.name = 'ZeroGFloatingArchipelago';

    const rockMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.85,
        metalness: 0.12
      })
    );
    const antiGravMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.4,
        roughness: 0.2
      })
    );
    const padRingGeo = track(new THREE.TorusGeometry(2.6, 0.16, 8, 32));
    const padRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      })
    );

    const islandSpecs = [
      { dx: 0, dy: 5.5, dz: 0, rx: 6.5, ry: 3.2 },
      { dx: 14, dy: 11.5, dz: -10, rx: 7.2, ry: 3.8 },
      { dx: 6, dy: 17.5, dz: -24, rx: 8.0, ry: 4.2 },
      { dx: -10, dy: 23.0, dz: -32, rx: 7.5, ry: 4.0 },
      { dx: -22, dy: 29.0, dz: -22, rx: 10.5, ry: 4.8 } // Skyward Event Horizon Deck
    ];

    islandSpecs.forEach((spec, idx) => {
      const iGroup = new THREE.Group();
      const baseY = ay + spec.dy;
      iGroup.position.set(ax + spec.dx, baseY, az + spec.dz);

      // Tapered floating island rock body
      const bodyGeo = track(new THREE.ConeGeometry(spec.rx, spec.ry * 2.2, 7));
      bodyGeo.rotateX(Math.PI);
      const body = new THREE.Mesh(bodyGeo, rockMat);
      body.position.y = -spec.ry;
      iGroup.add(body);

      // Glowing anti-grav crystal spike underneath
      const crystalSpike = new THREE.Mesh(track(new THREE.ConeGeometry(spec.rx * 0.35, spec.ry * 1.4, 6)), antiGravMat);
      crystalSpike.rotation.x = Math.PI;
      crystalSpike.position.y = -spec.ry * 2.1;
      iGroup.add(crystalSpike);

      // Grav-Lift Pad ring on top
      const pad = new THREE.Mesh(padRingGeo, padRingMat);
      pad.rotation.x = Math.PI / 2;
      pad.position.y = 0.25;
      iGroup.add(pad);
      gravPadRings.push(pad);

      archGroup.add(iGroup);
      floatingIslands.push({ mesh: iGroup, baseY, phase: idx * 1.25 });
    });

    root.add(archGroup);
  }

  // ---------------------------------------------------------------------------
  // 7. DYNAMIC DEEP-SPACE FREIGHTER CONVOY (Cruising upper sky)
  // ---------------------------------------------------------------------------
  {
    convoyGroup = new THREE.Group();
    convoyGroup.name = 'CosmicFreighterConvoy';

    const shipHullMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.8,
        roughness: 0.35
      })
    );
    const engineMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending
      })
    );

    // Main freighter
    const mainHull = new THREE.Mesh(track(new THREE.BoxGeometry(16, 3.2, 5.4)), shipHullMat);
    convoyGroup.add(mainHull);

    const engineGlow = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 0.3, 12, 8)), engineMat);
    engineGlow.rotation.z = Math.PI / 2;
    engineGlow.position.set(-14, 0, 0);
    convoyGroup.add(engineGlow);

    // 2 Escort drones
    for (const [ex, ey, ez] of [
      [-6, 4.5, 9],
      [-6, -3.5, -9]
    ]) {
      const drone = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.4, 0)), shipHullMat);
      drone.position.set(ex, ey, ez);
      convoyGroup.add(drone);

      const dTrail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.1, 6, 6)), engineMat);
      dTrail.rotation.z = Math.PI / 2;
      dTrail.position.set(ex - 4.2, ey, ez);
      convoyGroup.add(dTrail);
    }

    root.add(convoyGroup);
  }

  // ---------------------------------------------------------------------------
  // ANIMATION & PROXIMITY UPDATE LOOP
  // ---------------------------------------------------------------------------
  const crystalCenter = new THREE.Vector3(108, 0, -22);
  const orreryCenter = new THREE.Vector3(-105, 0, -92);

  const update = (elapsedTime: number, cameraPos?: THREE.Vector3): void => {
    // 1. Rotate Celestial Orrery rings & pulse solar core
    for (const ring of orreryRings) {
      ring.mesh.rotation.x = elapsedTime * ring.sx;
      ring.mesh.rotation.y = elapsedTime * ring.sy;
      ring.mesh.rotation.z = elapsedTime * ring.sz;
    }
    if (orreryCoreMesh) {
      const s = 1.0 + 0.08 * Math.sin(elapsedTime * 2.4);
      orreryCoreMesh.scale.setScalar(s);
    }

    // 2. Levitate Monoliths & Floating Islands
    for (const m of levitatingMonoliths) {
      m.mesh.position.y = m.baseY + Math.sin(elapsedTime * 1.15 + m.phase) * 0.75;
    }
    for (const isl of floatingIslands) {
      isl.mesh.position.y = isl.baseY + Math.sin(elapsedTime * 0.72 + isl.phase) * 0.95;
    }

    // 3. Pulse Hard-Light Bridge, Aether Pool & Grav-Lift Pads
    if (bridgeEnergyMat) {
      bridgeEnergyMat.opacity = 0.44 + 0.14 * Math.sin(elapsedTime * 2.8);
    }
    if (aetherPoolMat) {
      aetherPoolMat.emissiveIntensity = 0.55 + 0.18 * Math.sin(elapsedTime * 1.6);
    }
    for (let i = 0; i < gravPadRings.length; i++) {
      const p = 1.0 + 0.08 * Math.sin(elapsedTime * 3.0 + i);
      gravPadRings[i].scale.setScalar(p);
    }

    // 4. Derelict Starship Warp Core & Distress Beacons
    if (warpCoreMesh) {
      warpCoreMesh.rotation.y = elapsedTime * 0.9;
      warpCoreMesh.rotation.x = elapsedTime * 0.5;
    }
    const beaconPulse = Math.sin(elapsedTime * 4.5) > 0.25 ? 2.6 : 0.25;
    for (const bMat of distressBeacons) {
      bMat.emissiveIntensity = beaconPulse;
    }

    // 5. Proximity resonance for Crystal Forest & Orrery
    let crystalBoost = 0;
    if (cameraPos) {
      const dCrystal = Math.hypot(cameraPos.x - crystalCenter.x, cameraPos.z - crystalCenter.z);
      crystalBoost = Math.max(0, 1.0 - dCrystal / 55) * 0.75;
      const dOrrery = Math.hypot(cameraPos.x - orreryCenter.x, cameraPos.z - orreryCenter.z);
      if (orreryCoreMesh) {
        const oBoost = 1.0 + Math.max(0, 1.0 - dOrrery / 55) * 0.22;
        orreryCoreMesh.scale.multiplyScalar(oBoost);
      }
    }
    for (let i = 0; i < crystalMaterials.length; i++) {
      crystalMaterials[i].emissiveIntensity =
        0.85 + 0.25 * Math.sin(elapsedTime * 1.8 + i * 2.1) + crystalBoost;
    }

    // 6. Gentle upward drift on Crystal Motes
    if (crystalMotes) {
      crystalMotes.rotation.y = elapsedTime * 0.06;
    }

    // 7. Orbit Deep-Space Freighter Convoy high across the sky
    if (convoyGroup) {
      const orbitAngle = elapsedTime * 0.045;
      const orbitR = 235;
      const cx = Math.cos(orbitAngle) * orbitR;
      const cz = Math.sin(orbitAngle) * orbitR;
      const cy = 96 + Math.sin(orbitAngle * 2.0) * 14;
      convoyGroup.position.set(cx, cy, cz);
      convoyGroup.rotation.y = -orbitAngle + Math.PI * 0.5;
      convoyGroup.rotation.z = Math.sin(orbitAngle * 2.0) * 0.08;
    }
  };

  const dispose = (): void => {
    scene.remove(root);
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group: root, update, dispose };
}
