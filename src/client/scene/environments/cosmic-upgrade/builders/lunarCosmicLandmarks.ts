import * as THREE from 'three';
import {
  createCrystalMonolithMaterial,
  createPortalAbyssalVortexMaterial,
  createRipplingMissionBannerMaterial,
  createSoftVolumetricShaftMaterial
} from '../../../shaders/cosmicBlackHoleShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  CosmicBlackHoleScene,
  InstanceTransformSpec,
  LUNAR_CRATERS,
  buildDetailedLunarBeaconGeos,
  buildDetailedSeismicStationGeos,
  buildMultiVariantInstancedGroup,
  createShatteredObsidianCrystalClusterGeometry,
  getCosmicBlackHoleHeight,
  getMinGroundHeight,
  isInsideWalkwayOrDeckCorridor,
  mergePartsNormalized
} from '../CosmicBlackHoleScene';

export function buildLunarCosmicLandmarks(this: CosmicBlackHoleScene): void {
    const titaniumTexProps = this.titaniumPbrSet
      ? {
          map: this.titaniumPbrSet.map,
          normalMap: this.titaniumPbrSet.normalMap,
          normalScale: new THREE.Vector2(1.1, 1.1),
          roughnessMap: this.titaniumPbrSet.roughnessMap,
          aoMap: this.titaniumPbrSet.aoMap,
          aoMapIntensity: 0.72
        }
      : {};

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.40,
      metalness: 0.72,
      envMapIntensity: 0.52,
      ...titaniumTexProps
    });
    const darkAlloyMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0x525d72,
        roughness: 0.50,
        metalness: 0.62,
        envMapIntensity: 0.46,
        ...titaniumTexProps
      }),
      {
        macroScale: 0.22,
        mossHeight: 0.0,
        mossColor: '#667084',
        dampRoughness: 0.72,
        dirtTint: '#464e5f'
      }
    );
    const outpostFloorMat = new THREE.MeshStandardMaterial({
      color: 0x3b4456,
      roughness: 0.82,
      metalness: 0.26,
      envMapIntensity: 0.16,
      ...titaniumTexProps
    });
    const goldFoilMat = new THREE.MeshStandardMaterial({
      color: 0xc27d28,
      roughness: 0.40,
      metalness: 0.80,
      envMapIntensity: 0.72
    });
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x0f2554,
      emissive: new THREE.Color('#071330'),
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.78
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color('#22d3ee'),
      emissiveIntensity: 1.75,
      roughness: 0.22,
      metalness: 0.1
    });
    const warmHabitatGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfcd38d,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 0.90,
      roughness: 0.30,
      metalness: 0.08
    });
    this.beaconLightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.85,
      roughness: 0.18
    });

    // ------------------------------------------------------------------
    // 1. HERO QUANTUM STARGATE PORTAL (1.5, -17.5) — Separated right of Gargantua's accretion disk
    // ------------------------------------------------------------------
    const gateGroup = new THREE.Group();
    gateGroup.name = 'QuantumStargatePortal';
    const gateX = 1.5;
    const gateZ = -17.5;
    const gateGroundY = getMinGroundHeight(gateX, gateZ, 8.5);
    gateGroup.position.set(gateX, gateGroundY, gateZ);
    gateGroup.rotation.y = 0.24;

    const gateRadius = 7.2;
    const gateCenterY = gateRadius + 1.45;

    const gateDarkParts: THREE.BufferGeometry[] = [];
    const gateTitaniumParts: THREE.BufferGeometry[] = [];
    const gateGoldParts: THREE.BufferGeometry[] = [];
    const gateCyanParts: THREE.BufferGeometry[] = [];
    const gateWarmParts: THREE.BufferGeometry[] = [];

    // Multi-tiered octagonal basalt-and-titanium plinth (no exposed square box corners in top-down!)
    const plinthLower = new THREE.CylinderGeometry(8.8, 10.4, 1.9, 8);
    plinthLower.rotateY(Math.PI / 8);
    plinthLower.translate(0, -0.42, 0);
    gateDarkParts.push(plinthLower);

    const plinthMid = new THREE.CylinderGeometry(6.8, 7.6, 0.72, 8);
    plinthMid.rotateY(Math.PI / 8);
    plinthMid.translate(0, 0.62, 0);
    gateTitaniumParts.push(plinthMid);

    const plinthDeckTrim = new THREE.TorusGeometry(6.9, 0.16, 8, 8);
    plinthDeckTrim.rotateX(Math.PI / 2);
    plinthDeckTrim.rotateY(Math.PI / 8);
    plinthDeckTrim.translate(0, 0.96, 0);
    gateDarkParts.push(plinthDeckTrim);

    // 8 radial anchor buttress pads around plinth perimeter
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const pad = new THREE.BoxGeometry(1.55, 0.55, 1.85);
      pad.rotateY(-a);
      pad.translate(Math.cos(a) * 8.1, 0.25, Math.sin(a) * 8.1);
      gateDarkParts.push(pad);

      const bolt = new THREE.CylinderGeometry(0.14, 0.18, 0.24, 6);
      bolt.translate(Math.cos(a) * 8.2, 0.58, Math.sin(a) * 8.2);
      gateTitaniumParts.push(bolt);
    }

    // 4 heavy braced A-frame lattice buttresses supporting the Stargate ring + recessed conduits
    const buttressCoords: Array<[number, number, number]> = [
      [-6.0, -2.6, 0.34],
      [6.0, -2.6, -0.34],
      [-6.0, 2.6, 0.34],
      [6.0, 2.6, -0.34]
    ];
    for (const [bx, bz, tilt] of buttressCoords) {
      const pylon = new THREE.CylinderGeometry(0.42, 0.86, 5.6, 8);
      pylon.rotateZ(tilt);
      pylon.rotateX(bz > 0 ? -0.22 : 0.22);
      pylon.translate(bx, 3.0, bz);
      gateDarkParts.push(pylon);

      const collar = new THREE.CylinderGeometry(0.62, 0.68, 0.34, 8);
      collar.rotateZ(tilt);
      collar.rotateX(bz > 0 ? -0.22 : 0.22);
      collar.translate(bx * 0.96, 2.2, bz * 0.92);
      gateTitaniumParts.push(collar);

      const conduit = new THREE.CylinderGeometry(0.09, 0.09, 4.9, 8);
      conduit.rotateZ(tilt);
      conduit.rotateX(bz > 0 ? -0.22 : 0.22);
      conduit.translate(bx * 0.94, 3.0, bz * 0.88);
      gateCyanParts.push(conduit);
    }

    // Stepped grated approach ramp + handrail stanchions facing Spawn (-Z/+Z)
    const rampBase = new THREE.BoxGeometry(6.4, 0.55, 4.4);
    rampBase.rotateX(0.12);
    rampBase.translate(0, 0.28, 7.6);
    gateDarkParts.push(rampBase);

    for (let step = 0; step < 3; step++) {
      const tread = new THREE.BoxGeometry(5.6, 0.14, 0.92);
      tread.translate(0, 0.22 + step * 0.24, 9.2 - step * 1.1);
      gateTitaniumParts.push(tread);
    }

    // Primary chamfered Stargate rings + recessed glyph collar + 36 hull armor plates
    const outerRing = new THREE.TorusGeometry(gateRadius, 0.52, 16, 96);
    outerRing.translate(0, gateCenterY, 0);
    gateTitaniumParts.push(outerRing);

    const innerRing = new THREE.TorusGeometry(gateRadius - 0.48, 0.22, 14, 96);
    innerRing.translate(0, gateCenterY, 0);
    gateDarkParts.push(innerRing);

    const filigreeRing = new THREE.TorusGeometry(gateRadius - 0.82, 0.10, 12, 96);
    filigreeRing.translate(0, gateCenterY, 0);
    gateGoldParts.push(filigreeRing);

    // 36 segmented metallic hull armor ribs & engraved geometric glyph bars around the ring
    for (let s = 0; s < 36; s++) {
      const a = (s / 36) * Math.PI * 2;
      const rx = Math.cos(a) * (gateRadius + 0.04);
      const ry = gateCenterY + Math.sin(a) * (gateRadius + 0.04);
      const armorPlate = new THREE.BoxGeometry(0.46, 0.94, 1.18);
      armorPlate.rotateZ(a);
      armorPlate.translate(rx, ry, 0);
      gateDarkParts.push(armorPlate);

      const glyphBar = new THREE.BoxGeometry(0.10, 0.42, 1.24);
      glyphBar.rotateZ(a);
      glyphBar.translate(Math.cos(a) * (gateRadius - 0.44), gateCenterY + Math.sin(a) * (gateRadius - 0.44), 0);
      if (s % 3 === 0) gateCyanParts.push(glyphBar);
      else gateGoldParts.push(glyphBar);
    }

    // 12 detailed chevron assemblies (housing + recessed glowing rune core + twin side fins)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI * 0.5;
      const cx = Math.cos(a) * (gateRadius + 0.34);
      const cy = gateCenterY + Math.sin(a) * (gateRadius + 0.34);
      const rotZ = a - Math.PI * 0.5;

      const housing = new THREE.BoxGeometry(0.84, 1.26, 0.96);
      housing.rotateZ(rotZ);
      housing.translate(cx, cy, 0);
      gateDarkParts.push(housing);

      const core = new THREE.BoxGeometry(0.30, 0.78, 1.06);
      core.rotateZ(rotZ);
      core.translate(cx, cy, 0);
      if (i % 2 === 0) gateCyanParts.push(core);
      else gateWarmParts.push(core);

      for (const fSide of [-1, 1]) {
        const fin = new THREE.BoxGeometry(0.14, 0.98, 0.58);
        fin.translate(fSide * 0.50, 0, 0);
        fin.rotateZ(rotZ);
        fin.translate(cx, cy, 0);
        gateTitaniumParts.push(fin);
      }
    }

    // Fine micro-motif flange bolts around ring face (ensuring rich close-up ultra-fine detail < 0.26m)
    for (let b = 0; b < 24; b++) {
      const a = (b / 24) * Math.PI * 2;
      for (const zSide of [-0.52, 0.52]) {
        const bolt = new THREE.CylinderGeometry(0.08, 0.08, 0.12, 6);
        bolt.rotateX(Math.PI / 2);
        bolt.translate(Math.cos(a) * gateRadius, gateCenterY + Math.sin(a) * gateRadius, zSide);
        gateTitaniumParts.push(bolt);
      }
    }

    const addMergedGateMesh = (parts: THREE.BufferGeometry[], mat: THREE.Material, castShadow: boolean, uvScale?: number) => {
      if (parts.length === 0) return;
      const geo = mergePartsNormalized(parts, uvScale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      gateGroup.add(mesh);
    };
    addMergedGateMesh(gateDarkParts, darkAlloyMat, true, 0.32);
    addMergedGateMesh(gateTitaniumParts, titaniumMat, true, 0.35);
    addMergedGateMesh(gateGoldParts, goldFoilMat, false);
    addMergedGateMesh(gateCyanParts, cyanGlowMat, false);
    addMergedGateMesh(gateWarmParts, warmHabitatGlowMat, false);

    // Translucent gravitational-warped dark abyssal vortex inside the Stargate (zero milky white fog!)
    this.portalVortexMaterial = createPortalAbyssalVortexMaterial();
    const vortexMesh = new THREE.Mesh(new THREE.CircleGeometry(gateRadius - 0.52, 64), this.portalVortexMaterial);
    vortexMesh.position.set(0, gateCenterY, 0);
    vortexMesh.renderOrder = 3;
    gateGroup.add(vortexMesh);

    // Subtle ground contact halo under the Stargate plinth
    this.portalGroundHaloMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBassEnergy: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBassEnergy;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float dRing = fract(r * 2.0 - uTime * 0.28) - 0.5;
          float ringWave = exp(-(dRing * dRing) * 28.0);
          float outerFade = (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.24, 0.44, r);
          vec3 col = mix(vec3(0.10, 0.42, 0.72), vec3(0.32, 0.22, 0.64), r);
          float alpha = outerFade * (0.015 + 0.045 * ringWave) * (0.85 + uBassEnergy * 0.20);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const groundHaloGeo = new THREE.RingGeometry(4.5, 12.2, 40, 4);
    groundHaloGeo.rotateX(-Math.PI / 2);
    const ghPos = groundHaloGeo.attributes.position;
    const ghUv = groundHaloGeo.attributes.uv;
    const cosGate = Math.cos(gateGroup.rotation.y);
    const sinGate = Math.sin(gateGroup.rotation.y);
    for (let i = 0; i < ghPos.count; i++) {
      const lx = ghPos.getX(i);
      const lz = ghPos.getZ(i) + 0.5;
      const wx = gateX + lx * cosGate + lz * sinGate;
      const wz = gateZ - lx * sinGate + lz * cosGate;
      const localY = getCosmicBlackHoleHeight(wx, wz) - gateGroundY + 0.14;
      ghPos.setXYZ(i, lx, localY, lz);
      ghUv.setXY(i, lx / 24.4 + 0.5, (lz - 0.5) / 24.4 + 0.5);
    }
    groundHaloGeo.computeVertexNormals();
    const groundHaloMesh = new THREE.Mesh(groundHaloGeo, this.portalGroundHaloMaterial);
    groundHaloMesh.name = 'QuantumStargateGroundHalo';
    groundHaloMesh.renderOrder = 2;
    gateGroup.add(groundHaloMesh);

    this.portalOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(gateRadius + 0.96, 0.06, 8, 64),
      cyanGlowMat
    );
    this.portalOuterRing.position.set(0, gateCenterY, 0);
    gateGroup.add(this.portalOuterRing);

    const portalLight = new THREE.PointLight('#38bdf8', 2.6, 34, 1.5);
    portalLight.position.set(0, gateCenterY * 0.55, 2.2);
    gateGroup.add(portalLight);

    // Soft front-facing fill light so weathered titanium armor plates, bolts & chevrons read crisply in closeup
    const portalFrontFill = new THREE.PointLight('#ffd6a5', 2.2, 26, 1.4);
    portalFrontFill.position.set(-4.5, gateCenterY * 0.72, 9.5);
    gateGroup.add(portalFrontFill);

    this.scene.add(gateGroup);

    // ------------------------------------------------------------------
    // 2. LUNAR RESEARCH OUTPOST (24, 14) — Chamfered Titanium Habitat, Reflective Geodesic Glass, Concave Parabolic Dish & Solar Wings
    // ------------------------------------------------------------------
    const outpostGroup = new THREE.Group();
    outpostGroup.name = 'LunarResearchOutpost';
    const outX = 24;
    const outZ = 14;
    const outY = getCosmicBlackHoleHeight(outX, outZ);
    outpostGroup.position.set(outX, outY, outZ);
    outpostGroup.rotation.y = -0.55;

    const outDarkParts: THREE.BufferGeometry[] = [];
    const outTitaniumParts: THREE.BufferGeometry[] = [];
    const outGoldParts: THREE.BufferGeometry[] = [];
    const outSolarParts: THREE.BufferGeometry[] = [];
    const outCyanParts: THREE.BufferGeometry[] = [];
    const outWarmParts: THREE.BufferGeometry[] = [];

    // Stepped chamfered octagonal foundation deck + 12 perimeter anchor piers
    const deckBase = new THREE.CylinderGeometry(7.2, 8.2, 1.45, 8);
    deckBase.translate(0, -0.15, 0);
    outDarkParts.push(deckBase);

    const deckPlat = new THREE.CylinderGeometry(6.6, 7.0, 0.24, 16);
    deckPlat.translate(0, 0.62, 0);
    // Built as separate matte deck floor mesh below so it never reflects blown-out white glare
    const deckFloorMesh = new THREE.Mesh(deckPlat, outpostFloorMat);
    deckFloorMesh.castShadow = true;
    deckFloorMesh.receiveShadow = true;
    outpostGroup.add(deckFloorMesh);

    for (let b = 0; b < 12; b++) {
      const ba = (b / 12) * Math.PI * 2;
      const bolt = new THREE.CylinderGeometry(0.14, 0.20, 0.48, 8);
      bolt.translate(Math.cos(ba) * 7.1, 0.48, Math.sin(ba) * 7.1);
      outTitaniumParts.push(bolt);

      // Perimeter safety handrail stanchions around outpost terrace
      const post = new THREE.CylinderGeometry(0.035, 0.045, 0.85, 6);
      post.translate(Math.cos(ba) * 6.45, 1.14, Math.sin(ba) * 6.45);
      outTitaniumParts.push(post);
    }

    // Crisp external radiator louver fins & rooftop telemetry antenna mast on main dome crown
    for (let lf = 0; lf < 4; lf++) {
      const la = (lf / 4) * Math.PI * 2 + 0.4;
      const louver = new THREE.BoxGeometry(0.92, 0.48, 0.16);
      louver.rotateY(-la);
      louver.translate(Math.cos(la) * 4.48, 1.28, Math.sin(la) * 4.48);
      outDarkParts.push(louver);
    }
    const crownHub = new THREE.CylinderGeometry(0.62, 0.92, 0.36, 12);
    crownHub.translate(0, 4.98, 0);
    outTitaniumParts.push(crownHub);
    const crownMast = new THREE.CylinderGeometry(0.035, 0.06, 2.1, 8);
    crownMast.translate(0, 6.05, 0);
    outDarkParts.push(crownMast);
    const crownBeacon = new THREE.CylinderGeometry(0.07, 0.08, 0.14, 8);
    crownBeacon.translate(0, 7.15, 0);
    outCyanParts.push(crownBeacon);

    // Geodesic structural dome frame + external radiator fins
    for (let r = 0; r < 6; r++) {
      const arch = new THREE.TorusGeometry(4.24, 0.10, 8, 48, Math.PI);
      arch.rotateY((r / 6) * Math.PI);
      arch.translate(0, 0.72, 0);
      outTitaniumParts.push(arch);
    }
    const equatorRing = new THREE.TorusGeometry(4.26, 0.16, 10, 48);
    equatorRing.rotateX(Math.PI / 2);
    equatorRing.translate(0, 0.76, 0);
    outDarkParts.push(equatorRing);

    const midDomeRing = new THREE.TorusGeometry(3.04, 0.08, 8, 40);
    midDomeRing.rotateX(Math.PI / 2);
    midDomeRing.translate(0, 3.68, 0);
    outTitaniumParts.push(midDomeRing);

    // Realistic low-glare dark-tinted glass dome revealing detailed interior lab silhouettes
    const habitatGlass = new THREE.Mesh(
      new THREE.SphereGeometry(4.18, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({
        color: 0x0f1b2e,
        emissive: new THREE.Color('#091324'),
        emissiveIntensity: 0.22,
        roughness: 0.26,
        metalness: 0.16,
        envMapIntensity: 0.36,
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      })
    );
    habitatGlass.position.set(0, 0.72, 0);
    outpostGroup.add(habitatGlass);

    // Interior lab furniture silhouettes visible inside the glass dome (consoles, holo-table, columns)
    const centralPillar = new THREE.CylinderGeometry(0.55, 0.72, 2.8, 8);
    centralPillar.translate(0, 2.1, 0);
    outDarkParts.push(centralPillar);

    const holoTable = new THREE.CylinderGeometry(1.45, 1.15, 0.65, 10);
    holoTable.translate(0, 1.05, 0);
    outTitaniumParts.push(holoTable);

    const holoRing = new THREE.TorusGeometry(1.15, 0.06, 8, 24);
    holoRing.rotateX(Math.PI / 2);
    holoRing.translate(0, 1.55, 0);
    outCyanParts.push(holoRing);

    for (let d = 0; d < 5; d++) {
      const da = (d / 5) * Math.PI * 2 + 0.3;
      const desk = new THREE.BoxGeometry(0.95, 0.85, 0.52);
      desk.rotateY(-da);
      desk.translate(Math.cos(da) * 2.55, 1.15, Math.sin(da) * 2.55);
      outDarkParts.push(desk);

      const screen = new THREE.BoxGeometry(0.68, 0.34, 0.06);
      screen.rotateY(-da);
      screen.translate(Math.cos(da) * 2.42, 1.65, Math.sin(da) * 2.42);
      outWarmParts.push(screen);
    }

    // Forward pressurized airlock bay + mullioned visor + thermal blanket panels + telemetry kiosk + cargo crates
    const airlock = new THREE.BoxGeometry(2.2, 2.25, 3.2);
    airlock.translate(0, 1.75, 4.4);
    outTitaniumParts.push(airlock);

    const airlockCollar = new THREE.BoxGeometry(2.45, 0.35, 2.8);
    airlockCollar.translate(0, 2.95, 4.3);
    outDarkParts.push(airlockCollar);

    const airlockVisorFrame = new THREE.BoxGeometry(1.26, 0.80, 0.14);
    airlockVisorFrame.translate(0, 2.02, 5.98);
    outDarkParts.push(airlockVisorFrame);

    const airlockVisor = new THREE.BoxGeometry(1.06, 0.60, 0.10);
    airlockVisor.translate(0, 2.02, 6.03);
    outWarmParts.push(airlockVisor);

    const airlockMullion = new THREE.BoxGeometry(0.07, 0.66, 0.18);
    airlockMullion.translate(0, 2.02, 6.04);
    outDarkParts.push(airlockMullion);

    const consoleStand = new THREE.BoxGeometry(0.45, 1.05, 0.35);
    consoleStand.translate(1.35, 1.15, 5.7);
    outDarkParts.push(consoleStand);

    const consoleScr = new THREE.BoxGeometry(0.32, 0.24, 0.06);
    consoleScr.translate(1.35, 1.48, 5.89);
    outCyanParts.push(consoleScr);

    for (const [cx, cz, ry] of [
      [-3.2, 4.2, 0.25],
      [-4.1, 3.6, -0.4],
      [3.6, 3.8, 0.6]
    ] as Array<[number, number, number]>) {
      const crate = new THREE.BoxGeometry(0.95, 0.72, 0.78);
      crate.rotateY(ry);
      crate.translate(cx, 1.08, cz);
      outGoldParts.push(crate);
    }

    // Articulated Twin Solar Wing Arrays + Floodlights
    for (const side of [-1, 1]) {
      const mast = new THREE.CylinderGeometry(0.14, 0.22, 2.8, 8);
      mast.translate(side * 6.6, 1.45, -1.6);
      outDarkParts.push(mast);

      const panel = new THREE.BoxGeometry(3.9, 0.08, 2.25);
      panel.rotateX(0.42);
      panel.translate(side * 6.6, 2.85, -1.6);
      outSolarParts.push(panel);

      const frame = new THREE.BoxGeometry(4.06, 0.06, 2.38);
      frame.rotateX(0.42);
      frame.translate(side * 6.6, 2.80, -1.6);
      outTitaniumParts.push(frame);

      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 3.8, 0.78, -0.6),
        new THREE.Vector3(side * 5.2, 0.72, -1.1),
        new THREE.Vector3(side * 6.6, 0.82, -1.6)
      ]);
      outDarkParts.push(new THREE.TubeGeometry(cableCurve, 20, 0.09, 8, false));

      const floodPole = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8);
      floodPole.translate(side * 4.8, 2.25, 3.6);
      outTitaniumParts.push(floodPole);

      const floodHead = new THREE.BoxGeometry(0.42, 0.22, 0.24);
      floodHead.translate(side * 4.8, 3.85, 3.72);
      outWarmParts.push(floodHead);
    }

    // Secondary Pressurized Lunar Lab / Thermal Bay (replaces cartoon toy mint gumdrop!)
    const corridorTube = new THREE.CylinderGeometry(0.92, 0.92, 5.0, 10);
    corridorTube.rotateZ(Math.PI / 2);
    corridorTube.translate(-5.5, 1.62, 1.8);
    outTitaniumParts.push(corridorTube);

    const secDeck = new THREE.CylinderGeometry(3.4, 4.3, 1.8, 8);
    secDeck.translate(-8.6, -0.22, 1.8);
    outDarkParts.push(secDeck);

    const secHull = new THREE.CylinderGeometry(2.65, 2.95, 2.25, 8);
    secHull.translate(-8.6, 1.65, 1.8);
    outTitaniumParts.push(secHull);

    const secRoof = new THREE.CylinderGeometry(1.65, 2.65, 0.85, 8);
    secRoof.translate(-8.6, 3.20, 1.8);
    outDarkParts.push(secRoof);

    // Gold Kapton MLI blanket bands & recessed warm observation slit windows on secondary bay
    const secFoil = new THREE.CylinderGeometry(2.78, 2.86, 0.46, 8);
    secFoil.translate(-8.6, 1.05, 1.8);
    outGoldParts.push(secFoil);

    for (let wi = 0; wi < 4; wi++) {
      const wa = (wi / 4) * Math.PI * 2 + Math.PI * 0.25;
      const outerFrame = new THREE.BoxGeometry(1.28, 0.68, 0.14);
      outerFrame.rotateY(-wa);
      outerFrame.translate(-8.6 + Math.cos(wa) * 2.71, 2.02, 1.8 + Math.sin(wa) * 2.71);
      outDarkParts.push(outerFrame);

      const winFrame = new THREE.BoxGeometry(1.06, 0.46, 0.10);
      winFrame.rotateY(-wa);
      winFrame.translate(-8.6 + Math.cos(wa) * 2.76, 2.02, 1.8 + Math.sin(wa) * 2.76);
      outWarmParts.push(winFrame);

      // Center vertical window mullion so observation slits look architectural rather than flat stickers
      const mullion = new THREE.BoxGeometry(0.08, 0.54, 0.18);
      mullion.rotateY(-wa);
      mullion.translate(-8.6 + Math.cos(wa) * 2.77, 2.02, 1.8 + Math.sin(wa) * 2.77);
      outDarkParts.push(mullion);

      const rib = new THREE.BoxGeometry(0.18, 2.25, 0.24);
      rib.rotateY(-wa - Math.PI * 0.25);
      rib.translate(-8.6 + Math.cos(wa + Math.PI * 0.25) * 2.82, 1.68, 1.8 + Math.sin(wa + Math.PI * 0.25) * 2.82);
      outDarkParts.push(rib);
    }

    // Lattice Radar Tower + True Concave Parabolic Dish (LatheGeometry, NOT a weird grey ball!)
    const towerBase = new THREE.CylinderGeometry(0.28, 0.56, 6.2, 10);
    towerBase.translate(-4.2, 3.4, -3.6);
    outTitaniumParts.push(towerBase);

    for (let st = 0; st < 3; st++) {
      const sa = (st / 3) * Math.PI * 2;
      const strut = new THREE.CylinderGeometry(0.06, 0.08, 5.4, 6);
      strut.rotateZ(Math.cos(sa) * 0.14);
      strut.rotateX(-Math.sin(sa) * 0.14);
      strut.translate(-4.2 + Math.cos(sa) * 0.55, 2.9, -3.6 + Math.sin(sa) * 0.55);
      outDarkParts.push(strut);
    }

    const addMergedOutpostMesh = (parts: THREE.BufferGeometry[], mat: THREE.Material, castShadow: boolean, uvScale?: number) => {
      if (parts.length === 0) return;
      const geo = mergePartsNormalized(parts, uvScale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      outpostGroup.add(mesh);
    };
    addMergedOutpostMesh(outDarkParts, darkAlloyMat, true, 0.35);
    addMergedOutpostMesh(outTitaniumParts, titaniumMat, true, 0.40);
    addMergedOutpostMesh(outGoldParts, goldFoilMat, true);
    addMergedOutpostMesh(outSolarParts, solarPanelMat, true);
    addMergedOutpostMesh(outCyanParts, cyanGlowMat, false);
    addMergedOutpostMesh(outWarmParts, warmHabitatGlowMat, false);

    this.radarDishGroup = new THREE.Group();
    this.radarDishGroup.position.set(-4.2, 6.75, -3.6);
    const dishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.55, 0.09),
      new THREE.Vector2(1.10, 0.32),
      new THREE.Vector2(1.65, 0.72),
      new THREE.Vector2(1.75, 0.78),
      new THREE.Vector2(1.68, 0.64),
      new THREE.Vector2(1.05, 0.22),
      new THREE.Vector2(0.0, -0.06)
    ];
    const dishBowlGeo = new THREE.LatheGeometry(dishProfile, 24);
    dishBowlGeo.rotateX(Math.PI * 0.62);
    const dishBowl = new THREE.Mesh(dishBowlGeo, titaniumMat);
    dishBowl.castShadow = true;
    this.radarDishGroup.add(dishBowl);

    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const feedStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.55, 6), darkAlloyMat);
      feedStrut.position.set(Math.cos(a) * 0.46, 0.42, -0.78 + Math.sin(a) * 0.25);
      feedStrut.rotation.x = -Math.PI * 0.36;
      this.radarDishGroup.add(feedStrut);
    }

    const beaconTip = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.22, 8), this.beaconLightMat);
    beaconTip.position.set(0, 0.88, -1.24);
    this.radarDishGroup.add(beaconTip);
    outpostGroup.add(this.radarDishGroup);

    const outpostLight = new THREE.PointLight('#ffd27d', 1.35, 22, 1.5);
    outpostLight.position.set(0, 2.4, 2.2);
    outpostGroup.add(outpostLight);

    // Subtle warm Gargantua accretion rim-light grazing the dome frame & solar wings
    const outpostAccretionRimLight = new THREE.PointLight('#ff9a3c', 1.55, 26, 1.4);
    outpostAccretionRimLight.position.set(-7.5, 6.8, -6.5);
    outpostGroup.add(outpostAccretionRimLight);

    this.scene.add(outpostGroup);

    // ------------------------------------------------------------------
    // 2B. LUNAR LANDING PAD & PARKED DESCENT LANDER (34, 24)
    // ------------------------------------------------------------------
    const padGroup = new THREE.Group();
    padGroup.name = 'LunarLandingPad';
    const padX = 34.0;
    const padZ = 24.0;
    const padY = getCosmicBlackHoleHeight(padX, padZ);
    padGroup.position.set(padX, padY, padZ);

    const padDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 7.2, 1.8, 8), darkAlloyMat);
    padDeck.position.set(0, -0.445, 0);
    padDeck.receiveShadow = true;
    padGroup.add(padDeck);

    // Recessed blast-deflector ring & dark titanium apron rim (replaces flat glowing orange ring)
    const padGuideRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.11, 8, 32), titaniumMat);
    padGuideRing.rotation.x = Math.PI / 2;
    padGuideRing.position.set(0, 0.46, 0);
    padGroup.add(padGuideRing);

    const blastGrille = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.06, 16), darkAlloyMat);
    blastGrille.position.set(0, 0.46, 0);
    blastGrille.receiveShadow = true;
    padGroup.add(blastGrille);

    this.landingPadStrobeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 1.45,
      roughness: 0.20
    });
    const strobeGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.14, 8);
    const padStrobes = new THREE.InstancedMesh(strobeGeo, this.landingPadStrobeMat, 8);
    padStrobes.name = 'LandingPadPerimeterStrobes';
    for (let si = 0; si < 8; si++) {
      const sa = (si / 8) * Math.PI * 2 + Math.PI * 0.125;
      this.scratchPos.set(Math.cos(sa) * 5.25, 0.54, Math.sin(sa) * 5.25);
      this.scratchQuat.identity();
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      padStrobes.setMatrixAt(si, this.scratchMat4);
    }
    padStrobes.instanceMatrix.needsUpdate = true;
    padGroup.add(padStrobes);

    const padFloodLight = new THREE.PointLight('#ffd27d', 2.2, 22, 1.45);
    padFloodLight.position.set(-2.5, 4.2, 2.5);
    padGroup.add(padFloodLight);

    const landerFoilMat = new THREE.MeshStandardMaterial({
      color: 0x9b6424,
      roughness: 0.46,
      metalness: 0.76,
      envMapIntensity: 0.68,
      ...titaniumTexProps
    });

    const landerGroup = new THREE.Group();
    landerGroup.name = 'LunarDescentLander';
    landerGroup.position.set(0, 0.48, 0);
    landerGroup.rotation.y = -0.65;

    const descentStage = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 1.25, 8), landerFoilMat);
    descentStage.position.set(0, 1.45, 0);
    descentStage.castShadow = true;
    descentStage.receiveShadow = true;
    landerGroup.add(descentStage);

    const stageCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.82, 0.24, 8), darkAlloyMat);
    stageCollar.position.set(0, 2.02, 0);
    landerGroup.add(stageCollar);

    const ascentCabin = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 1.55, 8), titaniumMat);
    ascentCabin.position.set(0, 2.75, 0);
    ascentCabin.castShadow = true;
    landerGroup.add(ascentCabin);

    const cockpitFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.20), darkAlloyMat);
    cockpitFrame.position.set(0, 2.95, 1.18);
    landerGroup.add(cockpitFrame);

    const cockpitWindow = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.36, 0.14), warmHabitatGlowMat);
    cockpitWindow.position.set(0, 2.95, 1.24);
    landerGroup.add(cockpitWindow);

    const landerNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 0.68, 12, 1, true), darkAlloyMat);
    landerNozzle.position.set(0, 0.56, 0);
    landerGroup.add(landerNozzle);

    for (let li = 0; li < 4; li++) {
      const la = (li / 4) * Math.PI * 2 + Math.PI * 0.25;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.25, 6), titaniumMat);
      leg.position.set(Math.cos(la) * 2.15, 0.95, Math.sin(la) * 2.15);
      leg.rotation.z = -Math.cos(la) * 0.55;
      leg.rotation.x = Math.sin(la) * 0.55;
      landerGroup.add(leg);

      const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.10, 10), darkAlloyMat);
      footPad.position.set(Math.cos(la) * 2.85, 0.05, Math.sin(la) * 2.85);
      landerGroup.add(footPad);

      const rcsPod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), darkAlloyMat);
      rcsPod.position.set(Math.cos(la) * 1.38, 2.85, Math.sin(la) * 1.38);
      rcsPod.rotation.y = -la;
      landerGroup.add(rcsPod);
    }

    padGroup.add(landerGroup);
    this.scene.add(padGroup);

    // Subtle atmospheric telemetry glow above Outpost (ultra-soft, zero solid blue cone)
    this.moonBaseHoloBeaconMaterial = createSoftVolumetricShaftMaterial('#38bdf8', '#fde68a', 0.055);
    const holoConeGeo = new THREE.CylinderGeometry(1.4, 0.35, 11.0, 24, 1, true);
    holoConeGeo.translate(0, 5.5, 0);
    const holoBeaconMesh = new THREE.Mesh(holoConeGeo, this.moonBaseHoloBeaconMaterial);
    holoBeaconMesh.name = 'MoonBaseHolographicBeacon';
    holoBeaconMesh.position.set(outX, outY + 5.1, outZ);
    holoBeaconMesh.renderOrder = 3;
    this.scene.add(holoBeaconMesh);

    const walkwayPts: Array<[number, number]> = [];
    for (let wi = 0; wi <= 6; wi++) {
      const t = wi / 6;
      walkwayPts.push([26.8 + t * 4.6, 16.8 + t * 4.6]);
    }
    const conduitTileGeo = new THREE.BoxGeometry(1.15, 0.12, 1.35);
    const conduitMesh = new THREE.InstancedMesh(conduitTileGeo, darkAlloyMat, walkwayPts.length);
    conduitMesh.name = 'MoonBaseConduitWalkway';
    walkwayPts.forEach(([wx, wz], idx) => {
      const wy = getCosmicBlackHoleHeight(wx, wz);
      this.scratchPos.set(wx, wy + 0.06, wz);
      this.scratchEuler.set(0, Math.PI * 0.25, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      conduitMesh.setMatrixAt(idx, this.scratchMat4);
    });
    conduitMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(conduitMesh);

    // ------------------------------------------------------------------
    // 2E. CRATER-RIM TRIPOD SEISMIC SURVEY STATIONS (18 stations, 2 InstancedMesh draw calls)
    // ------------------------------------------------------------------
    this.surveyMarkerLightMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 1.75,
      roughness: 0.2
    });
    const surveyCoords: Array<[number, number]> = [];
    for (let ci = 0; ci < LUNAR_CRATERS.length; ci++) {
      const c = LUNAR_CRATERS[ci];
      const angA = ci * 1.47 + 0.4;
      surveyCoords.push([c.x + Math.cos(angA) * c.radius * 1.04, c.z + Math.sin(angA) * c.radius * 1.04]);
      if (ci >= 4 && surveyCoords.length < 18) {
        const angB = angA + Math.PI * 0.85;
        surveyCoords.push([c.x + Math.cos(angB) * c.radius * 1.05, c.z + Math.sin(angB) * c.radius * 1.05]);
      }
    }
    // Add connected outer-plains relay/sensor beacons along NE, NW, W, SW conduit junctions
    const outerRelayCoords: Array<[number, number]> = [
      [52.0, -38.0],
      [74.0, -54.0],
      [68.0, -20.0],
      [-48.0, -52.0],
      [-74.0, -58.0],
      [-82.0, -24.0],
      [-86.0, 4.0],
      [-104.0, 12.0],
      [-52.0, 52.0],
      [-72.0, 60.0]
    ];
    for (const coord of outerRelayCoords) {
      surveyCoords.push(coord);
    }
    const markerCount = surveyCoords.length;
    const { frameGeo: seismicFrameGeo, beaconGeo: seismicBeaconGeo } = buildDetailedSeismicStationGeos();
    const markerMasts = new THREE.InstancedMesh(seismicFrameGeo, titaniumMat, markerCount);
    markerMasts.name = 'CraterRimSurveyMarkers';
    markerMasts.castShadow = true;
    const markerTops = new THREE.InstancedMesh(seismicBeaconGeo, this.surveyMarkerLightMat, markerCount);
    markerTops.name = 'CraterRimSurveyBeacons';

    for (let i = 0; i < markerCount; i++) {
      const [mx, mz] = surveyCoords[i];
      const my = getCosmicBlackHoleHeight(mx, mz);
      this.scratchPos.set(mx, my - 0.04, mz);
      this.scratchEuler.set(0, i * 1.1, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      markerMasts.setMatrixAt(i, this.scratchMat4);
      markerTops.setMatrixAt(i, this.scratchMat4);
    }
    markerMasts.instanceMatrix.needsUpdate = true;
    markerTops.instanceMatrix.needsUpdate = true;
    this.scene.add(markerMasts);
    this.scene.add(markerTops);

    // ------------------------------------------------------------------
    // 2C. DETAILED METALLIC LUNAR WALKWAY BEACONS (Ribbed Titanium Housings + Fresnel Lenses, zero lollipop balls!)
    // ------------------------------------------------------------------
    this.runwayLightMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.15
    });

    const beaconCoords: Array<[number, number]> = [];
    // Walkway 1: Spawn Forecourt (-15.2, 20.5) -> Junction (-7.2, 6.2) -> Stargate (0.2, -9.2)
    for (let s = 0; s < 6; s++) {
      const t = s / 5;
      const cx = -14.8 + 15.0 * t;
      const cz = 18.5 - 27.5 * t;
      beaconCoords.push([cx - 2.35, cz], [cx + 2.35, cz]);
    }
    // Walkway 2: Junction (-7.2, 6.2) -> Outpost (18.6, 16.4)
    for (let s = 1; s <= 3; s++) {
      const t = s / 3;
      const cx = -5.5 + 22.0 * t;
      const cz = 7.2 + 8.5 * t;
      beaconCoords.push([cx - 0.6, cz - 1.7], [cx + 0.6, cz + 1.7]);
    }

    const { housingGeo: beaconHousingGeo, lensGeo: beaconLensGeo, baseRingGeo: beaconRingGeo } =
      buildDetailedLunarBeaconGeos();
    const pylonBodies = new THREE.InstancedMesh(beaconHousingGeo, darkAlloyMat, beaconCoords.length);
    pylonBodies.name = 'LunarApproachBeacons';
    pylonBodies.castShadow = true;
    const pylonCaps = new THREE.InstancedMesh(beaconLensGeo, this.runwayLightMat, beaconCoords.length);
    pylonCaps.name = 'LunarApproachBeaconLights';
    const pylonRings = new THREE.InstancedMesh(beaconRingGeo, cyanGlowMat, beaconCoords.length);
    pylonRings.name = 'LunarApproachBeaconPools';

    beaconCoords.forEach(([bx, bz], idx) => {
      const by = getCosmicBlackHoleHeight(bx, bz);
      this.scratchPos.set(bx, by - 0.02, bz);
      this.scratchEuler.set(0, idx * 0.78, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      pylonBodies.setMatrixAt(idx, this.scratchMat4);
      pylonCaps.setMatrixAt(idx, this.scratchMat4);
      pylonRings.setMatrixAt(idx, this.scratchMat4);
    });
    pylonBodies.instanceMatrix.needsUpdate = true;
    pylonCaps.instanceMatrix.needsUpdate = true;
    pylonRings.instanceMatrix.needsUpdate = true;
    this.scene.add(pylonBodies);
    this.scene.add(pylonCaps);
    this.scene.add(pylonRings);

    // ------------------------------------------------------------------
    // 2D. GROUNDED DEEP-SPACE INTERFEROMETER & SENSOR ARRAY AT OBSERVATORY (-46, -24)
    // ------------------------------------------------------------------
    const obsX = -46;
    const obsZ = -24;
    const obsY = getCosmicBlackHoleHeight(obsX, obsZ);
    this.orreryCoreGroup = new THREE.Group();
    this.orreryCoreGroup.name = 'AstronomicalOrreryCore';
    this.orreryCoreGroup.position.set(obsX, obsY + 3.4, obsZ);

    // Grounded titanium telemetry tower & gimbal collar anchored directly onto central basalt pedestal
    const sensorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 1.2, 8), darkAlloyMat);
    sensorBase.position.set(0, 0.2, 0);
    sensorBase.castShadow = true;
    this.orreryCoreGroup.add(sensorBase);

    const sensorMast = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.54, 3.2, 8), titaniumMat);
    sensorMast.position.set(0, 2.2, 0);
    sensorMast.castShadow = true;
    this.orreryCoreGroup.add(sensorMast);

    const sensorTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.55, 8), darkAlloyMat);
    sensorTurret.position.set(0, 3.9, 0);
    this.orreryCoreGroup.add(sensorTurret);

    // Three articulated phased-array sensor paddles & parabolic receiver dishes
    const arrayDishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.45, 0.08),
      new THREE.Vector2(0.92, 0.28),
      new THREE.Vector2(1.22, 0.52)
    ];
    const arrayDishGeo = new THREE.LatheGeometry(arrayDishProfile, 18);
    arrayDishGeo.rotateX(Math.PI * 0.42);
    for (let si = 0; si < 3; si++) {
      const sa = (si / 3) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.8), titaniumMat);
      arm.position.set(Math.cos(sa) * 1.15, 3.95, Math.sin(sa) * 1.15);
      arm.rotation.y = -sa + Math.PI * 0.5;
      this.orreryCoreGroup.add(arm);

      const pod = new THREE.Mesh(arrayDishGeo, titaniumMat);
      pod.position.set(Math.cos(sa) * 2.05, 4.15, Math.sin(sa) * 2.05);
      pod.rotation.y = -sa + Math.PI * 0.5;
      this.orreryCoreGroup.add(pod);

      const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.08), cyanGlowMat);
      statusLed.position.set(Math.cos(sa) * 1.55, 4.05, Math.sin(sa) * 1.55);
      statusLed.rotation.y = -sa;
      this.orreryCoreGroup.add(statusLed);
    }

    const receiverCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.45, 8), darkAlloyMat);
    receiverCrown.position.set(0, 4.85, 0);
    this.orreryCoreGroup.add(receiverCrown);

    const receiverOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.22, 8), cyanGlowMat);
    receiverOptic.position.set(0, 5.62, 0);
    this.orreryCoreGroup.add(receiverOptic);

    this.orreryBeamMaterial = createSoftVolumetricShaftMaterial('#38bdf8', '#a78bfa', 0.045);
    const orreryBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 16.0, 20, 1, true),
      this.orreryBeamMaterial
    );
    orreryBeam.position.set(0, 13.5, 0);
    this.orreryCoreGroup.add(orreryBeam);

    const orreryLight = new THREE.PointLight('#38bdf8', 1.8, 28, 1.5);
    orreryLight.position.set(0, 5.8, 0);
    this.orreryCoreGroup.add(orreryLight);

    this.scene.add(this.orreryCoreGroup);

    // ------------------------------------------------------------------
    // 3. 6-WHEEL LUNAR EXPLORATION ROVER (14, 10) & EXPLORER FLAG (-10, 11)
    // ------------------------------------------------------------------
    const roverGroup = new THREE.Group();
    roverGroup.name = 'LunarExplorationRover';
    const rovX = 14.0;
    const rovZ = 10.0;
    const rovY = getCosmicBlackHoleHeight(rovX, rovZ);
    roverGroup.position.set(rovX, rovY, rovZ);
    roverGroup.rotation.y = -2.35;

    const roverBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 2.75), goldFoilMat);
    roverBody.position.set(0, 0.88, 0);
    roverBody.castShadow = true;
    roverGroup.add(roverBody);

    const roverDeck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 2.3), titaniumMat);
    roverDeck.position.set(0, 1.26, -0.1);
    roverGroup.add(roverDeck);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const treadRingGeo = new THREE.TorusGeometry(0.42, 0.04, 6, 16);
    treadRingGeo.rotateY(Math.PI / 2);
    const wheelZOffsets = [-1.05, 0.0, 1.05];
    for (const side of [-1, 1]) {
      for (const wz of wheelZOffsets) {
        const wheel = new THREE.Mesh(wheelGeo, darkAlloyMat);
        wheel.position.set(side * 1.04, 0.42, wz);
        wheel.castShadow = true;
        roverGroup.add(wheel);

        const tread = new THREE.Mesh(treadRingGeo, titaniumMat);
        tread.position.set(side * 1.04, 0.42, wz);
        roverGroup.add(tread);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.12), titaniumMat);
        strut.position.set(side * 0.84, 0.65, wz);
        roverGroup.add(strut);
      }
    }

    const camMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 8), titaniumMat);
    camMast.position.set(0.32, 1.95, 0.72);
    roverGroup.add(camMast);

    const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.26), titaniumMat);
    camHead.position.set(0.32, 2.65, 0.72);
    roverGroup.add(camHead);

    const camLens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.06), cyanGlowMat);
    camLens.position.set(0.32, 2.65, 0.86);
    roverGroup.add(camLens);

    const roverDishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.05),
      new THREE.Vector2(0.48, 0.22)
    ];
    const roverDish = new THREE.Mesh(new THREE.LatheGeometry(roverDishProfile, 16), titaniumMat);
    roverDish.position.set(-0.45, 1.65, -0.78);
    roverDish.rotation.x = Math.PI * 0.65;
    roverGroup.add(roverDish);

    const rtgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 10), darkAlloyMat);
    rtgCore.position.set(0, 1.15, -1.55);
    rtgCore.rotation.x = -0.55;
    roverGroup.add(rtgCore);

    const sampleArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.05), titaniumMat);
    sampleArm1.position.set(-0.35, 0.95, 1.65);
    sampleArm1.rotation.x = 0.35;
    roverGroup.add(sampleArm1);

    // Edge-dissolved volumetric headlamp beams (zero hard cone edges)
    this.roverHeadlampMaterial = createSoftVolumetricShaftMaterial('#ffe8b6', '#ffffff', 0.18);

    const beamGeo = new THREE.CylinderGeometry(1.15, 0.10, 6.8, 20, 1, true);
    beamGeo.translate(0, 3.4, 0);
    beamGeo.rotateX(Math.PI * 0.5);

    for (const side of [-0.52, 0.52]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 10), warmHabitatGlowMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side, 0.92, 1.4);
      roverGroup.add(lamp);

      const beam = new THREE.Mesh(beamGeo, this.roverHeadlampMaterial);
      beam.name = side < 0 ? 'RoverHeadlampConeL' : 'RoverHeadlampConeR';
      beam.position.set(side, 0.90, 1.44);
      beam.rotation.x = 0.12;
      beam.renderOrder = 3;
      roverGroup.add(beam);
    }

    const roverHeadlight = new THREE.PointLight('#ffe4a8', 2.2, 16, 1.5);
    roverHeadlight.position.set(0, 1.15, 3.6);
    roverGroup.add(roverHeadlight);

    const dustPlumeMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.10,
      depthWrite: false
    });
    const dustPlumeGroup = new THREE.Group();
    dustPlumeGroup.name = 'RoverDustPlume';
    for (let di = 0; di < 4; di++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.40 + di * 0.15, 1), dustPlumeMat);
      puff.position.set((di % 2 === 0 ? -0.78 : 0.78) * (1.0 + di * 0.12), 0.28 + di * 0.10, -1.65 - di * 0.85);
      puff.scale.set(1.2, 0.55, 1.4);
      dustPlumeGroup.add(puff);
    }
    roverGroup.add(dustPlumeGroup);

    this.scene.add(roverGroup);

    // ------------------------------------------------------------------
    // 3B. DETAILED RESEARCH MAST & RIPPLING WOVEN MISSION BANNER (-13.4, 11.6) — Cleanly clear of walkway & portal steps
    // ------------------------------------------------------------------
    const flagGroup = new THREE.Group();
    flagGroup.name = 'LunarExplorerFlag';
    const fx = -13.4;
    const fz = 11.6;
    const fy = getMinGroundHeight(fx, fz, 0.9);
    flagGroup.position.set(fx, fy, fz);
    flagGroup.rotation.y = 0.36;

    // Grounded stepped hexagonal basalt-and-titanium flag pedestal spur (zero clipping or hovering!)
    const flagSpurPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 1.4, 6), darkAlloyMat);
    flagSpurPlinth.position.set(0, -0.46, 0);
    flagSpurPlinth.castShadow = true;
    flagSpurPlinth.receiveShadow = true;
    flagGroup.add(flagSpurPlinth);

    const flagBasePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.24, 8), titaniumMat);
    flagBasePlate.position.set(0, 0.26, 0);
    flagBasePlate.castShadow = true;
    flagBasePlate.receiveShadow = true;
    flagGroup.add(flagBasePlate);

    const mastLower = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 1.85, 10), darkAlloyMat);
    mastLower.position.set(0, 1.02, 0);
    mastLower.castShadow = true;
    flagGroup.add(mastLower);

    const mastUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 1.85, 10), titaniumMat);
    mastUpper.position.set(0, 2.75, 0);
    mastUpper.castShadow = true;
    flagGroup.add(mastUpper);

    const mastCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.16, 10), goldFoilMat);
    mastCollar.position.set(0, 1.92, 0);
    flagGroup.add(mastCollar);

    const mastAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.72, 6), titaniumMat);
    mastAntenna.position.set(0, 3.98, 0);
    flagGroup.add(mastAntenna);

    const mastBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 8), this.beaconLightMat);
    mastBeacon.position.set(0, 3.68, 0);
    flagGroup.add(mastBeacon);

    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.92, 8), titaniumMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0.96, 3.46, 0);
    flagGroup.add(crossBar);

    const braceStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6), darkAlloyMat);
    braceStrut.rotation.z = -0.85;
    braceStrut.position.set(0.35, 3.18, 0);
    flagGroup.add(braceStrut);

    const bannerSetup = createRipplingMissionBannerMaterial(this.boundRenderer ?? undefined);
    this.flagBannerMaterial = bannerSetup.material;
    this.flagBannerTexture = bannerSetup.texture;
    this.flagBannerMaterial.uniforms.uLightDir.value.copy(this.keyLightPos).normalize();

    const bannerGeo = new THREE.PlaneGeometry(1.86, 1.12, 24, 14);
    const flagCloth = new THREE.Mesh(bannerGeo, this.flagBannerMaterial);
    flagCloth.name = 'RipplingMissionBannerCloth';
    flagCloth.position.set(0.96, 2.86, 0);
    flagCloth.castShadow = true;
    flagGroup.add(flagCloth);

    this.scene.add(flagGroup);

    // ------------------------------------------------------------------
    // 4. 36 IRIDESCENT GLOWING LUNAR AETHER CRYSTAL CLUSTERS (Inner & Outer Craters)
    // ------------------------------------------------------------------
    const aetherCrystalGeo = createShatteredObsidianCrystalClusterGeometry(7.3);
    this.crystalClusterMaterial = createCrystalMonolithMaterial();
    const crystalCount = 36;
    const aetherCrystals = new THREE.InstancedMesh(aetherCrystalGeo, this.crystalClusterMaterial, crystalCount);
    aetherCrystals.name = 'LunarAetherCrystals';

    const crystalPalette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#a78bfa'),
      new THREE.Color('#2dd4bf'),
      new THREE.Color('#818cf8')
    ];

    for (let i = 0; i < crystalCount; i++) {
      const crater = LUNAR_CRATERS[i % LUNAR_CRATERS.length];
      const angle = (i * 2.39996) + (i >= LUNAR_CRATERS.length ? 1.85 : 0.35);
      const dist = crater.radius * (0.92 + (i % 3) * 0.14);
      let cx = crater.x + Math.cos(angle) * dist;
      let cz = crater.z + Math.sin(angle) * dist;
      if (cx > -13 && cx < 8 && cz > -20 && cz < 16) {
        cx -= 15;
      }
      if (isInsideWalkwayOrDeckCorridor(cx, cz, 3.6)) {
        cx += cx >= 0 ? 5.5 : -5.5;
      }
      const cy = getMinGroundHeight(cx, cz, 1.0);
      const s = 0.68 + (i % 4) * 0.24;

      this.scratchPos.set(cx, cy - 0.28, cz);
      this.scratchEuler.set(((i % 5) - 2) * 0.06, angle, (((i * 3) % 5) - 2) * 0.06);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(s * 0.88, s * 1.05, s * 0.88);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      aetherCrystals.setMatrixAt(i, this.scratchMat4);
      aetherCrystals.setColorAt(i, crystalPalette[i % crystalPalette.length]);
    }
    aetherCrystals.instanceMatrix.needsUpdate = true;
    if (aetherCrystals.instanceColor) aetherCrystals.instanceColor.needsUpdate = true;
    this.scene.add(aetherCrystals);

    // ------------------------------------------------------------------
    // 4B. OUTER CRATER PLAINS INFRASTRUCTURE (NE Extractor, SE Staging, SW Relay, East Depot, Utility Rover, Cargo Pods & Fissure Pools)
    // ------------------------------------------------------------------
    const rigDarkParts: THREE.BufferGeometry[] = [];
    const rigTitaniumParts: THREE.BufferGeometry[] = [];
    const rigGoldParts: THREE.BufferGeometry[] = [];
    const rigSolarParts: THREE.BufferGeometry[] = [];
    const rigCyanParts: THREE.BufferGeometry[] = [];
    const rigWarmParts: THREE.BufferGeometry[] = [];

    const addBox = (arr: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(g);
    };
    const addCyl = (arr: THREE.BufferGeometry[], rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, segs);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(g);
    };

    // Rig 1: NE Helium-3 Extractor & Relay Rig at (54, -40)
    {
      const rx = 54.0;
      const rz = -40.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 6.2, 7.6, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.5, 5.9, 0.26, 8, rx, ry + 0.85, rz);
      // Derrick tower & drill core
      addCyl(rigDarkParts, 0.75, 1.35, 7.8, 6, rx, ry + 4.8, rz);
      addCyl(rigCyanParts, 0.92, 0.92, 0.32, 12, rx, ry + 4.2, rz);
      addCyl(rigCyanParts, 0.78, 0.78, 0.28, 12, rx, ry + 6.4, rz);
      addCyl(rigWarmParts, 0.24, 0.32, 0.45, 8, rx, ry + 9.0, rz);
      // Twin gold-foiled Helium-3 cryo silos
      for (const side of [-1, 1]) {
        addCyl(rigGoldParts, 1.15, 1.20, 3.1, 10, rx + side * 3.1, ry + 2.4, rz - 1.2);
        addCyl(rigTitaniumParts, 0.85, 1.15, 0.6, 10, rx + side * 3.1, ry + 4.25, rz - 1.2);
      }
      // Tilted solar collector wing
      addCyl(rigDarkParts, 0.16, 0.22, 2.8, 8, rx - 4.4, ry + 2.1, rz + 2.2);
      addBox(rigSolarParts, 3.6, 0.08, 2.0, rx - 4.4, ry + 3.4, rz + 2.2, 0.42, 0.35, 0);
      const neLight = new THREE.PointLight('#38bdf8', 2.0, 26, 1.45);
      neLight.position.set(rx, ry + 5.8, rz);
      this.scene.add(neLight);
    }

    // Rig 2: SE Cargo & Seismic Staging Platform at (58, 56)
    {
      const rx = 58.0;
      const rz = 56.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 6.0, 7.4, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.4, 5.8, 0.26, 8, rx, ry + 0.85, rz);
      // Pressurized cargo hab + crane gantry mast
      addBox(rigTitaniumParts, 3.4, 2.1, 2.6, rx - 1.2, ry + 2.0, rz - 1.0, 0, 0.4, 0);
      addBox(rigWarmParts, 1.4, 0.42, 0.14, rx - 0.4, ry + 2.2, rz + 0.32, 0, 0.4, 0);
      addCyl(rigDarkParts, 0.28, 0.42, 6.8, 8, rx + 2.6, ry + 4.2, rz + 1.4);
      addBox(rigTitaniumParts, 0.26, 0.28, 4.2, rx + 1.2, ry + 7.4, rz + 0.2, 0, -0.75, 0);
      addCyl(rigWarmParts, 0.22, 0.26, 0.38, 8, rx + 2.6, ry + 7.8, rz + 1.4);
      const seLight = new THREE.PointLight('#fbbf24', 1.9, 24, 1.45);
      seLight.position.set(rx + 1.5, ry + 5.4, rz + 1.0);
      this.scene.add(seLight);
    }

    // Rig 3: SW Deep-Space Relay & Cryo Sub-Station at (-56, 54)
    {
      const rx = -56.0;
      const rz = 54.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 5.8, 7.2, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.2, 5.6, 0.26, 8, rx, ry + 0.85, rz);
      // Dual relay comms masts + cyan cryo core
      for (const side of [-1, 1]) {
        addCyl(rigTitaniumParts, 0.18, 0.34, 6.2, 8, rx + side * 2.4, ry + 4.0, rz - 1.4);
        addCyl(rigCyanParts, 0.26, 0.26, 0.32, 8, rx + side * 2.4, ry + 7.2, rz - 1.4);
      }
      addCyl(rigDarkParts, 1.25, 1.45, 2.6, 10, rx, ry + 2.2, rz + 1.4);
      addCyl(rigCyanParts, 1.32, 1.32, 0.22, 12, rx, ry + 2.4, rz + 1.4);
      addBox(rigSolarParts, 3.4, 0.08, 1.8, rx - 3.6, ry + 2.8, rz + 2.0, -0.38, -0.45, 0);
      const swLight = new THREE.PointLight('#38bdf8', 1.9, 24, 1.45);
      swLight.position.set(rx, ry + 4.8, rz);
      this.scene.add(swLight);
    }

    // Rig 4: East Field Sensor & Cargo Depot at (62, -6) + Secondary Autonomous Cargo Rover at (44, -22)
    {
      const rx = 62.0;
      const rz = -6.0;
      const ry = getMinGroundHeight(rx, rz, 5.5);
      addCyl(rigDarkParts, 5.0, 6.4, 2.0, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 4.5, 4.8, 0.22, 8, rx, ry + 0.72, rz);
      addCyl(rigTitaniumParts, 0.65, 0.95, 4.2, 8, rx, ry + 2.9, rz);
      addCyl(rigCyanParts, 1.4, 1.4, 0.14, 16, rx, ry + 0.86, rz);
      addBox(rigSolarParts, 3.2, 0.08, 1.6, rx + 3.2, ry + 2.4, rz, 0.4, 0.5, 0);
      addCyl(rigWarmParts, 0.20, 0.24, 0.32, 8, rx, ry + 5.2, rz);
      const eLight = new THREE.PointLight('#38bdf8', 1.7, 22, 1.45);
      eLight.position.set(rx, ry + 4.2, rz);
      this.scene.add(eLight);

      // Secondary Autonomous Utility Cargo Rover at (44, -22)
      const urx = 44.0;
      const urz = -22.0;
      const ury = getCosmicBlackHoleHeight(urx, urz);
      const uyaw = 0.65;
      addBox(rigGoldParts, 1.6, 0.58, 2.5, urx, ury + 0.84, urz, 0, uyaw, 0);
      addBox(rigTitaniumParts, 1.4, 0.22, 2.0, urx, ury + 1.22, urz, 0, uyaw, 0);
      addCyl(rigWarmParts, 0.12, 0.14, 0.24, 8, urx, ury + 1.65, urz);
      for (const s of [-0.95, 0.95]) {
        for (const wz of [-0.95, 0.0, 0.95]) {
          const wx = urx + s * Math.cos(uyaw) + wz * Math.sin(uyaw);
          const wzz = urz - s * Math.sin(uyaw) + wz * Math.cos(uyaw);
          addCyl(rigDarkParts, 0.38, 0.38, 0.32, 12, wx, ury + 0.38, wzz, 0, uyaw, Math.PI / 2);
        }
      }
    }

    // Rig 5: NW Ruined Observatory Telemetry Dock & Stepped Terrace at (-68, -48)
    {
      const rx = -68.0;
      const rz = -48.0;
      const ry = getMinGroundHeight(rx, rz, 6.5);
      addCyl(rigDarkParts, 5.8, 7.2, 2.2, 8, rx, ry - 0.35, rz);
      addCyl(rigTitaniumParts, 5.2, 5.6, 0.26, 8, rx, ry + 0.85, rz);
      // Weathered twin observatory buttress pylons + broken telemetry ring arc
      for (const side of [-1, 1]) {
        addCyl(rigDarkParts, 0.36, 0.62, 5.2, 6, rx + side * 2.6, ry + 3.4, rz - 0.8, 0, 0, side * 0.12);
        addCyl(rigCyanParts, 0.22, 0.22, 0.28, 8, rx + side * 2.6, ry + 6.1, rz - 0.8);
      }
      addBox(rigTitaniumParts, 3.2, 1.8, 2.4, rx, ry + 1.8, rz + 1.2, 0, -0.35, 0);
      addBox(rigWarmParts, 1.1, 0.36, 0.12, rx + 0.4, ry + 2.0, rz + 2.35, 0, -0.35, 0);
      addBox(rigSolarParts, 3.6, 0.08, 1.8, rx - 3.8, ry + 2.6, rz + 1.8, 0.38, 0.42, 0);
      const nwLight = new THREE.PointLight('#38bdf8', 1.8, 24, 1.45);
      nwLight.position.set(rx, ry + 4.8, rz);
      this.scene.add(nwLight);
    }

    const addRigMerged = (parts: THREE.BufferGeometry[], mat: THREE.Material, name: string, castShadow: boolean, uvScale?: number) => {
      if (parts.length === 0) return;
      const mesh = new THREE.Mesh(mergePartsNormalized(parts, uvScale), mat);
      mesh.name = name;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    addRigMerged(rigDarkParts, darkAlloyMat, 'OuterPlainsRigsDark', true, 0.35);
    addRigMerged(rigTitaniumParts, titaniumMat, 'OuterPlainsRigsTitanium', true, 0.40);
    addRigMerged(rigGoldParts, goldFoilMat, 'OuterPlainsRigsGold', true);
    addRigMerged(rigSolarParts, solarPanelMat, 'OuterPlainsRigsSolar', true);
    addRigMerged(rigCyanParts, cyanGlowMat, 'OuterPlainsRigsCyanGlow', false);
    addRigMerged(rigWarmParts, warmHabitatGlowMat, 'OuterPlainsRigsWarmGlow', false);

    // Instanced Lunar Cargo Pods clustered at Outpost, Landing Pad, NE Rig, SE Staging, SW Relay & East Depot
    const podLocations: Array<[number, number, number]> = [
      [28.5, 19.2, 0.3], [30.2, 20.5, -0.5], [19.4, 21.2, 0.8],
      [51.5, -36.5, 0.4], [52.8, -35.2, 1.1], [57.2, -37.8, -0.3],
      [55.4, 53.0, 0.2], [56.8, 52.2, -0.7], [60.6, 58.2, 0.9], [61.8, 57.1, 0.1],
      [-53.2, 51.4, -0.4], [-51.8, 52.8, 0.5], [-58.8, 56.6, 1.2],
      [59.8, -3.4, 0.6], [60.9, -2.2, -0.4], [64.4, -8.2, 0.2]
    ];
    const podBodyGeo = new THREE.BoxGeometry(1.15, 0.82, 0.86);
    podBodyGeo.translate(0, 0.41, 0);
    const podStripGeo = new THREE.BoxGeometry(0.95, 0.10, 0.90);
    podStripGeo.translate(0, 0.64, 0);
    const podBodies = new THREE.InstancedMesh(podBodyGeo, goldFoilMat, podLocations.length);
    podBodies.name = 'LunarCargoPods';
    podBodies.castShadow = true;
    podBodies.receiveShadow = true;
    const podStrips = new THREE.InstancedMesh(podStripGeo, cyanGlowMat, podLocations.length);
    podStrips.name = 'LunarCargoPodBeacons';
    podLocations.forEach(([px, pz, yaw], idx) => {
      const py = getMinGroundHeight(px, pz, 0.6);
      this.scratchPos.set(px, py - 0.04, pz);
      this.scratchEuler.set(0, yaw, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1, 1, 1);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      podBodies.setMatrixAt(idx, this.scratchMat4);
      podStrips.setMatrixAt(idx, this.scratchMat4);
    });
    podBodies.instanceMatrix.needsUpdate = true;
    podStrips.instanceMatrix.needsUpdate = true;
    this.scene.add(podBodies);
    this.scene.add(podStrips);

    // Dark obsidian volcanic glass pools in outer East/NE/SE/SW crater basins (properly instanced, zero white flowers!)
    const outerPoolCraterIndices = [4, 5, 6, 7, 12, 13];
    const outerPoolGeo = new THREE.CircleGeometry(4.4, 24);
    outerPoolGeo.rotateX(-Math.PI / 2);
    const outerPools = new THREE.InstancedMesh(outerPoolGeo, this.craterIceMaterial!, outerPoolCraterIndices.length);
    outerPools.name = 'OuterCraterFissurePools';
    outerPoolCraterIndices.forEach((ci, idx) => {
      const c = LUNAR_CRATERS[ci];
      const cy = getCosmicBlackHoleHeight(c.x, c.z);
      this.scratchPos.set(c.x, cy + 0.08, c.z);
      this.scratchQuat.identity();
      const sc = Math.min(1.25, c.radius * 0.055);
      this.scratchScale.set(sc, 1, sc);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      outerPools.setMatrixAt(idx, this.scratchMat4);
    });
    outerPools.instanceMatrix.needsUpdate = true;
    this.scene.add(outerPools);

    // ------------------------------------------------------------------
    // 5. FLOATING SPACE ASTEROID BELT OVERHEAD (High altitude, zero foreground/Gargantua/arch clipping)
    // ------------------------------------------------------------------
    this.asteroidBeltGroup = new THREE.Group();
    this.asteroidBeltGroup.name = 'FloatingAsteroidBelt';
    this.asteroidBeltGroup.rotation.z = 0.06;
    this.asteroidBeltGroup.rotation.x = -0.04;

    const asteroidVariants = [1.2, 3.8, 6.4, 9.7].map((seed) => {
      const g = new THREE.DodecahedronGeometry(1.0, 1);
      const aPos = g.attributes.position;
      for (let i = 0; i < aPos.count; i++) {
        const vx = aPos.getX(i);
        const vy = aPos.getY(i);
        const vz = aPos.getZ(i);
        const crater = Math.max(0, 1.0 - Math.hypot(vx - 0.4, vz - 0.3) * 1.4) * 0.22;
        const n = 0.78 + 0.28 * Math.sin(vx * 3.1 + vy * 2.7 + seed) * Math.cos(vz * 3.4 - vx * 1.9) - crater;
        aPos.setXYZ(i, vx * n, vy * n * (0.68 + (seed % 0.35)), vz * n);
      }
      g.computeVertexNormals();
      return g;
    });

    const asteroidMat = new THREE.MeshStandardMaterial({
      color: 0x7b859c,
      roughness: 0.86,
      metalness: 0.10
    });
    const asteroidCount = 80;
    const asteroidSpecs: InstanceTransformSpec[] = [];
    for (let i = 0; i < asteroidCount; i++) {
      const h1 = Math.abs(Math.sin(i * 17.31 + 1.4) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 53.17 + 2.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 89.43 + 0.7) * 28471.63) % 1.0;
      const ang = (i / asteroidCount) * Math.PI * 2 + h1 * 0.25;
      const rad = 84 + h2 * 108;
      let ax = Math.cos(ang) * rad;
      let az = Math.sin(ang) * rad;
      let ay = 94 + h3 * 52;
      // Push any asteroid away from Gargantua's accretion sphere & foreground sightline corridor
      const distToBh = Math.hypot(ax - this.bhCenter.x, ay - this.bhCenter.y, az - this.bhCenter.z);
      if (distToBh < 108 || (az < -20 && ax > -110 && ax < 40 && ay < 104)) {
        ay += 34;
        ax += ax < 0 ? -28 : 28;
      }
      const baseScale = 0.8 + Math.pow(h1, 2.4) * 4.4;
      asteroidSpecs.push({
        x: ax,
        y: ay,
        z: az,
        sx: baseScale * (0.85 + h2 * 0.45),
        sy: baseScale * (0.62 + h3 * 0.42),
        sz: baseScale * (0.82 + h1 * 0.48),
        rx: h1 * 6.28,
        ry: h2 * 6.28,
        rz: h3 * 6.28
      });
    }
    const { group: asteroidGroup } = buildMultiVariantInstancedGroup(
      'SpaceAsteroids',
      asteroidVariants,
      asteroidMat,
      asteroidSpecs
    );
    this.asteroidBeltGroup.add(asteroidGroup);

    // Subtle high-altitude orbital micro-ice glints (tiny pinpoint dust sparkles, zero floating dash polygons)
    const streakGeo = new THREE.OctahedronGeometry(1.0, 0);
    streakGeo.scale(0.04, 0.04, 0.22);
    this.orbitalDebrisShimmerMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSwirlSpeed: { value: 1.0 },
        uBassEnergy: { value: 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying float vLocalZ;
        void main() {
          vLocalZ = position.z;
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          vec4 worldPos = modelMatrix * instanceMatrix * localPos;
          #else
          vec4 worldPos = modelMatrix * localPos;
          #endif
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwirlSpeed;
        uniform float uBassEnergy;
        varying vec3 vWorldPos;
        varying float vLocalZ;
        void main() {
          float phase = dot(vWorldPos.xz, vec2(0.07, 0.09)) + uTime * (1.8 + 0.6 * uSwirlSpeed);
          float glint = pow(max(0.5 + 0.5 * sin(phase), 0.0001), 4.0);
          float core = 1.0 - smoothstep(0.0, 0.22, abs(vLocalZ));
          float sunSide = smoothstep(-60.0, 60.0, vWorldPos.x);
          vec3 bhCol = vec3(0.45, 0.85, 1.35);
          vec3 sunCol = vec3(1.30, 0.92, 0.48);
          vec3 col = mix(bhCol, sunCol, sunSide);
          float alpha = core * (0.12 + 0.48 * glint) * (0.65 + uBassEnergy * 0.22);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col * (1.05 + glint * 0.5 + uBassEnergy * 0.2), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const streakCount = 120;
    const streaksMesh = new THREE.InstancedMesh(streakGeo, this.orbitalDebrisShimmerMaterial, streakCount);
    streaksMesh.name = 'OrbitalDebrisShimmerStreaks';
    for (let i = 0; i < streakCount; i++) {
      const h1 = Math.abs(Math.sin(i * 29.73 + 0.9) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 61.19 + 2.3) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 97.41 + 1.5) * 28471.63) % 1.0;
      const ang = (i / streakCount) * Math.PI * 2.0 + h1 * 0.18;
      const rad = 76 + h2 * 126;
      const sy = 36 + h3 * 68;
      const lenScale = 0.65 + h1 * 1.15;

      this.scratchPos.set(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
      this.scratchEuler.set((h3 - 0.5) * 0.18, -ang, (h2 - 0.5) * 0.15);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(1.0 + h2 * 0.4, 1.0 + h2 * 0.4, lenScale);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      streaksMesh.setMatrixAt(i, this.scratchMat4);
    }
    streaksMesh.instanceMatrix.needsUpdate = true;
    this.asteroidBeltGroup.add(streaksMesh);

    this.scene.add(this.asteroidBeltGroup);

    // ------------------------------------------------------------------
    // 6. ORBITING SPACE STATION & AUTONOMOUS HEX-THRUSTER SURVEY DRONE
    // ------------------------------------------------------------------
    this.spaceStationGroup = new THREE.Group();
    this.spaceStationGroup.name = 'OrbitingSpaceStation';

    const stationSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 16.0, 12), titaniumMat);
    stationSpine.rotation.z = Math.PI / 2;
    this.spaceStationGroup.add(stationSpine);

    const stationHub = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), titaniumMat);
    this.spaceStationGroup.add(stationHub);

    this.stationCentrifugeRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.52, 12, 36), titaniumMat);
    this.stationCentrifugeRing.rotation.y = Math.PI / 2;
    this.spaceStationGroup.add(this.stationCentrifugeRing);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.08, 2.8), solarPanelMat);
      wing.position.set(side * 5.8, 0, 0);
      this.spaceStationGroup.add(wing);

      const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), cyanGlowMat);
      navLight.position.set(side * 8.2, 0.4, 0);
      this.spaceStationGroup.add(navLight);
    }
    this.spaceStationGroup.position.set(55, 76, -98);
    this.spaceStationGroup.scale.setScalar(1.35);
    this.scene.add(this.spaceStationGroup);

    // Autonomous Multi-Axis Lunar Survey Drone (replaces cartoon flying saucer!)
    this.hoverProbeGroup = new THREE.Group();
    this.hoverProbeGroup.name = 'LunarSurveyProbe';
    const px = 17.5;
    const pz = 6.2;
    this.hoverProbeBaseY = getCosmicBlackHoleHeight(px, pz) + 3.6;
    this.hoverProbeGroup.position.set(px, this.hoverProbeBaseY, pz);

    const droneChassis = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.44, 8), goldFoilMat);
    this.hoverProbeGroup.add(droneChassis);

    const droneCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.20, 8), titaniumMat);
    droneCap.position.set(0, 0.30, 0);
    this.hoverProbeGroup.add(droneCap);

    const sensorPod = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.34), darkAlloyMat);
    sensorPod.position.set(0, -0.32, 0.14);
    this.hoverProbeGroup.add(sensorPod);

    const droneOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.12, 10), cyanGlowMat);
    droneOptic.rotation.x = Math.PI / 2;
    droneOptic.position.set(0, -0.32, 0.34);
    this.hoverProbeGroup.add(droneOptic);

    for (const side of [-1, 1]) {
      const wingArm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.08), titaniumMat);
      wingArm.position.set(side * 0.72, 0.05, 0);
      this.hoverProbeGroup.add(wingArm);

      const microSolar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.42), solarPanelMat);
      microSolar.position.set(side * 1.15, 0.05, 0);
      microSolar.rotation.x = 0.28;
      this.hoverProbeGroup.add(microSolar);
    }

    const scanBeamGeo = new THREE.CylinderGeometry(0.95, 0.18, 3.4, 18, 1, true);
    scanBeamGeo.translate(0, -1.8, 0);
    this.probeScanBeamMaterial = createSoftVolumetricShaftMaterial('#38bdf8', '#a78bfa', 0.12);
    const scanBeam = new THREE.Mesh(scanBeamGeo, this.probeScanBeamMaterial);
    scanBeam.name = 'ProbeScanBeam';
    this.hoverProbeGroup.add(scanBeam);

    this.scene.add(this.hoverProbeGroup);

    // ------------------------------------------------------------------
    // 7. LUMINOUS ICE COMET WITH SOFT FRESNEL-DISSOLVED COMA & ION TAIL
    // ------------------------------------------------------------------
    const cometGroup = new THREE.Group();
    cometGroup.name = 'LuminousIceComet';
    cometGroup.position.set(126, 94, -124);
    cometGroup.rotation.set(0.18, -0.52, -0.58);

    const cometCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf0faff })
    );
    cometGroup.add(cometCore);

    const cometComaMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
          float glow = pow(ndv, 4.6);
          vec3 col = mix(vec3(0.16, 0.58, 1.02), vec3(0.92, 0.96, 1.12), pow(ndv, 7.0));
          gl_FragColor = vec4(col, glow * 0.44);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const cometComa = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 16), cometComaMat);
    cometGroup.add(cometComa);

    const cometTailGeo = new THREE.CylinderGeometry(2.5, 0.16, 44.0, 24, 1, true);
    cometTailGeo.translate(0, 22.0, 0);
    const cometTailMat = createSoftVolumetricShaftMaterial('#38bdf8', '#e0f7ff', 0.16);
    const cometTail = new THREE.Mesh(cometTailGeo, cometTailMat);
    cometTail.rotation.z = Math.PI;
    cometGroup.add(cometTail);

    this.scene.add(cometGroup);
  }
