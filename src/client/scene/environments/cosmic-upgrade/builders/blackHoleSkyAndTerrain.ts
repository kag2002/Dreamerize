import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createAuroraMoonMaterial,
  createAuroraShellMaterial,
  createGasGiantMaterial,
  createObsidianTerrainMaterial,
  createOrbitalMotesMaterial,
  createPlanetaryRingMaterial,
  createSchwarzschildBlackHoleMaterial,
  createSolarCoronaMaterial,
  createSolarProminenceArcMaterial,
  createSurrealSunMaterial
} from '../../../shaders/cosmicBlackHoleShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  CosmicBlackHoleScene,
  InstanceTransformSpec,
  applyObsidianBoxPlanarUVs,
  buildMultiVariantInstancedGroup,
  createCalderaPeakGeometry,
  createCosmicScatterGeo,
  createCraggyVolcanicOutcropGeometry,
  getCosmicBlackHoleHeight,
  getMinGroundHeight,
  isInsideWalkwayOrDeckCorridor
} from '../CosmicBlackHoleScene';

export function buildStarfield(this: CosmicBlackHoleScene): void {
    const count = 5200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#fff9e6'),
      new THREE.Color('#93c5fd'),
      new THREE.Color('#f9a8d4'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#6ee7b7'),
      new THREE.Color('#c4b5fd')
    ];

    for (let i = 0; i < count; i++) {
      // Independent quasi-random seeds strictly on the upper celestial dome (outside 420m terrain & caldera walls)
      const u = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1.0;
      const v = Math.abs(Math.sin(i * 78.233 + 4.56) * 19341.123) % 1.0;
      const theta = u * Math.PI * 2.0;
      const cosPhi = 0.03 + 0.97 * v;
      const sinPhi = Math.sqrt(Math.max(0.0, 1.0 - cosPhi * cosPhi));
      const r = 505.0 + ((i * 0.137) % 1.0) * 42.0;

      positions[i * 3] = r * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = r * cosPhi;
      positions[i * 3 + 2] = r * sinPhi * Math.sin(theta);

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = i * 0.91;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starPointsMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uStarBrightness: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec3 aColor;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vColor = aColor;
          vTwinkle = 0.54 + 0.46 * sin(uTime * 1.7 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(1.3 + 2.6 * vTwinkle, 1.2, 4.2);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uStarBrightness;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = pow(1.0 - smoothstep(0.0, 0.5, d), 2.1);
          gl_FragColor = vec4(vColor * uStarBrightness, core * vTwinkle);
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, this.starPointsMaterial);
    points.name = 'CosmicStarfield';
    points.renderOrder = -1;
    this.scene.add(points);
  }

export function buildBlackHole(this: CosmicBlackHoleScene): void {
    const bhGroup = new THREE.Group();
    bhGroup.name = 'BlackHoleSingularity';
    bhGroup.position.copy(this.bhCenter);

    // Unified 3D Schwarzschild geodesic raymarching volume (pure #000000 event horizon core +
    // razor-bright thin Photon Ring + warped upper/lower lensed arches + Doppler accretion disk)
    const boundRadius = this.bhBoundRadiusUnits * this.bhScale;
    const bhGeo = new THREE.SphereGeometry(boundRadius, 48, 32);
    this.blackHoleMaterial = createSchwarzschildBlackHoleMaterial(this.bhScale);

    const diskNorm = this.diskNormalLocal.clone().normalize();
    const diskTan = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), diskNorm).normalize();
    const diskBitan = new THREE.Vector3().crossVectors(diskNorm, diskTan).normalize();
    this.blackHoleMaterial.uniforms.uDiskNormal.value.copy(diskNorm);
    this.blackHoleMaterial.uniforms.uDiskTangent.value.copy(diskTan);
    this.blackHoleMaterial.uniforms.uDiskBitangent.value.copy(diskBitan);

    this.blackHoleMesh = new THREE.Mesh(bhGeo, this.blackHoleMaterial);
    this.blackHoleMesh.name = 'SchwarzschildBlackHoleVolume';
    this.blackHoleMesh.renderOrder = 2;
    bhGroup.add(this.blackHoleMesh);

    // Subtle high-altitude upper relativistic ion wisp only (south jet removed so no light-beam strip cuts ocean/rock!)
    this.bhJetMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSwirlSpeed: { value: 1.0 },
        uBassEnergy: { value: 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwirlSpeed;
        uniform float uBassEnergy;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;

        float jetHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 23.41);
          return fract(p.x * p.y);
        }
        float jetNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(jetHash(i), jetHash(i + vec2(1.0, 0.0)), u.x),
            mix(jetHash(i + vec2(0.0, 1.0)), jetHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float axial = vUv.y;
          float baseFade = smoothstep(0.0, 0.36, axial);
          float tipFade = pow(max(1.0 - smoothstep(0.10, 1.0, axial), 0.0001), 3.2);
          float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
          float edgeSoft = pow(smoothstep(0.28, 0.96, ndv), 4.0);

          float flow = uTime * (0.75 + 0.30 * uSwirlSpeed);
          float nTurb = jetNoise(vec2(vUv.x * 6.0, axial * 5.0 - flow * 1.2)) * 0.65
                      + jetNoise(vec2(vUv.x * 12.0 + 1.3, axial * 10.0 - flow * 1.8)) * 0.35;
          float alpha = baseFade * tipFade * edgeSoft * nTurb * (0.045 + uBassEnergy * 0.03);
          if (alpha < 0.003) discard;
          vec3 col = mix(vec3(0.32, 0.24, 0.78), vec3(0.28, 0.68, 1.04), edgeSoft);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide
    });

    const jetGroup = new THREE.Group();
    jetGroup.name = 'BlackHoleRelativisticJets';
    const jetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), diskNorm);
    jetGroup.quaternion.copy(jetQuat);

    const jetLen = 96;
    const jetOffset = this.bhScale * 3.1;
    const northJetGeo = new THREE.CylinderGeometry(18.0, 3.6, jetLen, 24, 1, true);
    northJetGeo.translate(0, jetOffset + jetLen * 0.5, 0);
    const northJet = new THREE.Mesh(northJetGeo, this.bhJetMaterial);
    northJet.name = 'PolarJetNorth';
    northJet.renderOrder = 3;
    jetGroup.add(northJet);
    bhGroup.add(jetGroup);

    // Periodic Star-Devouring Signature Event: infalling glowing star orb
    const starOrbGeo = new THREE.SphereGeometry(2.6, 20, 14);
    this.devouredStarMat = new THREE.MeshBasicMaterial({ color: 0xffd599 });
    this.devouredStarMesh = new THREE.Mesh(starOrbGeo, this.devouredStarMat);
    this.devouredStarMesh.name = 'DevouredStarOrb';
    this.devouredStarMesh.visible = false;
    bhGroup.add(this.devouredStarMesh);

    this.scene.add(bhGroup);

    // Subtle incandescent orbital embers circling safely outside Gargantua's accretion disk (zero disk clipping)
    const debrisCount = 56;
    this.tidalDebrisBaseCount = debrisCount;
    const debrisGeo = createCosmicScatterGeo(7.7);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.45,
      roughness: 0.72,
      metalness: 0.16
    });
    this.tidalDebrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    this.tidalDebrisMesh.name = 'BlackHoleTidalDebris';
    this.tidalDebrisMesh.frustumCulled = false;

    this.tidalDebrisSeeds = [];
    for (let i = 0; i < debrisCount; i++) {
      const h1 = Math.abs(Math.sin(i * 19.3 + 0.5) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 47.7 + 1.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 83.1 + 3.7) * 28471.63) % 1.0;
      this.tidalDebrisSeeds.push({
        angle: h1 * Math.PI * 2,
        r0: 92 + h2 * 26,
        speed: 0.03 + h3 * 0.04,
        phase: i / debrisCount,
        sx: 0.14 + h1 * 0.18,
        sy: 0.12 + h2 * 0.15,
        sz: 0.14 + h3 * 0.18
      });
    }
    this.updateTidalDebris(0);
    this.scene.add(this.tidalDebrisMesh);
  }

export function buildSurrealSun(this: CosmicBlackHoleScene): void {
    const sunGroup = new THREE.Group();
    sunGroup.name = 'SurrealSolarSystem';
    sunGroup.position.set(168, 50, -196);

    // Phase 1 cleanup: subdue competing white Sun into a distant star so Black Hole is the primary light source
    sunGroup.scale.setScalar(0.28);
    const sunRadius = 13.0;
    const sunGeo = new THREE.SphereGeometry(sunRadius, 48, 36);
    this.sunMaterial = createSurrealSunMaterial();
    const sunMesh = new THREE.Mesh(sunGeo, this.sunMaterial);
    sunMesh.name = 'SurrealSun';
    sunMesh.renderOrder = 1;
    sunGroup.add(sunMesh);

    const coronaSize = 108;
    const coronaGeo = new THREE.PlaneGeometry(coronaSize, coronaSize);
    this.coronaMaterial = createSolarCoronaMaterial();
    this.coronaMaterial.uniforms.uSunLimbUv.value = sunRadius / (coronaSize * 0.5);
    this.coronaMesh = new THREE.Mesh(coronaGeo, this.coronaMaterial);
    this.coronaMesh.name = 'SolarCorona';
    this.coronaMesh.renderOrder = 2;
    sunGroup.add(this.coronaMesh);

    // Subtle low-profile chromospheric filament wisps hugging close to the solar limb
    this.solarArcMaterials = [];
    const arcSpecs: Array<{
      theta: number;
      phi: number;
      span: number;
      apex: number;
      tilt: number;
      tube: number;
      phase: number;
    }> = [
      { theta: 0.58, phi: 0.32, span: 0.22, apex: 1.65, tilt: 0.35, tube: 0.14, phase: 0.0 },
      { theta: -1.14, phi: 0.22, span: 0.24, apex: 1.85, tilt: -0.28, tube: 0.16, phase: 0.42 }
    ];

    arcSpecs.forEach((spec, idx) => {
      const pts: THREE.Vector3[] = [];
      const steps = 22;
      const baseDir = new THREE.Vector3(
        Math.cos(spec.phi) * Math.cos(spec.theta),
        Math.sin(spec.phi),
        Math.cos(spec.phi) * Math.sin(spec.theta)
      ).normalize();
      const tangent = new THREE.Vector3(-Math.sin(spec.theta), spec.tilt, Math.cos(spec.theta)).normalize();
      const binormal = new THREE.Vector3().crossVectors(baseDir, tangent).normalize();

      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const angleOff = (u - 0.5) * spec.span * 2.0 + Math.sin(u * 6.28 + spec.phase * 5.0) * 0.06;
        const archLift = Math.pow(Math.sin(u * Math.PI), 1.35) * spec.apex * (0.82 + 0.28 * Math.sin(u * 9.0 + idx));
        const twist = Math.sin(u * Math.PI * 2.4 + idx) * 1.1;
        const p = baseDir
          .clone()
          .multiplyScalar(Math.cos(angleOff))
          .addScaledVector(tangent, Math.sin(angleOff))
          .normalize()
          .multiplyScalar(sunRadius - 0.7 + archLift)
          .addScaledVector(binormal, twist);
        pts.push(p);
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const arcGeo = new THREE.TubeGeometry(curve, 24, spec.tube, 7, false);
      const aPos = arcGeo.attributes.position;
      const aUv = arcGeo.attributes.uv;
      for (let vi = 0; vi < aPos.count; vi++) {
        const u = aUv.getX(vi);
        const centerPt = curve.getPointAt(Math.max(0, Math.min(1, u)));
        const taper = 0.22 + 0.78 * Math.sin(u * Math.PI);
        aPos.setXYZ(
          vi,
          centerPt.x + (aPos.getX(vi) - centerPt.x) * taper,
          centerPt.y + (aPos.getY(vi) - centerPt.y) * taper,
          centerPt.z + (aPos.getZ(vi) - centerPt.z) * taper
        );
      }
      arcGeo.computeVertexNormals();
      const arcMat = createSolarProminenceArcMaterial(spec.phase);
      const arcMesh = new THREE.Mesh(arcGeo, arcMat);
      arcMesh.name = `SolarProminenceArc_${idx + 1}`;
      arcMesh.renderOrder = 3;
      sunGroup.add(arcMesh);
      this.solarArcMaterials.push(arcMat);
    });

    this.scene.add(sunGroup);
  }

export function buildGasGiantAndAuroraMoon(this: CosmicBlackHoleScene): void {
    const lightDir = new THREE.Vector3(0.65, 0.30, -0.69).normalize();

    // 1. Ringed Iridescent Gas Giant in the +Z hemisphere (pushed beyond caldera wall & elevated so mountains never clip it!)
    const giantCenter = new THREE.Vector3(-108, 128, 342);
    const giantGroup = new THREE.Group();
    giantGroup.name = 'IridescentGasGiantSystem';
    giantGroup.position.copy(giantCenter);

    const axialGroup = new THREE.Group();
    axialGroup.name = 'GasGiantAxialTilt';
    axialGroup.rotation.set(-0.52, 0.14, 0.24);

    const planetRadius = 38.0;
    const planetGeo = new THREE.SphereGeometry(planetRadius, 64, 48);
    this.gasGiantMaterial = createGasGiantMaterial();
    this.gasGiantMaterial.uniforms.uLightDir.value.copy(lightDir);
    this.gasGiantMesh = new THREE.Mesh(planetGeo, this.gasGiantMaterial);
    this.gasGiantMesh.name = 'IridescentGasGiant';
    this.gasGiantMesh.renderOrder = 1;
    axialGroup.add(this.gasGiantMesh);

    const innerRing = 49.0;
    const outerRing = 98.0;
    const ringGeo = new THREE.RingGeometry(innerRing, outerRing, 128, 2);
    this.planetaryRingMaterial = createPlanetaryRingMaterial(
      innerRing,
      outerRing,
      planetRadius,
      giantCenter
    );
    this.planetaryRingMaterial.uniforms.uLightDir.value.copy(lightDir);
    const ringMesh = new THREE.Mesh(ringGeo, this.planetaryRingMaterial);
    ringMesh.name = 'GasGiantRings';
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.renderOrder = 2;
    axialGroup.add(ringMesh);

    giantGroup.add(axialGroup);
    this.scene.add(giantGroup);

    // 2. Aurora Moon accompanying the Gas Giant in the +Z hemisphere
    const moonGroup = new THREE.Group();
    moonGroup.name = 'AuroraMoonSystem';
    moonGroup.position.set(116, 118, 326);

    const moonGeo = new THREE.SphereGeometry(13.5, 48, 32);
    this.auroraMoonMaterial = createAuroraMoonMaterial();
    this.auroraMoonMaterial.uniforms.uLightDir.value.copy(lightDir);
    this.auroraMoonMesh = new THREE.Mesh(moonGeo, this.auroraMoonMaterial);
    this.auroraMoonMesh.name = 'AuroraMoon';
    this.auroraMoonMesh.renderOrder = 1;
    moonGroup.add(this.auroraMoonMesh);

    const auroraShellGeo = new THREE.SphereGeometry(15.8, 48, 32);
    this.auroraShellMaterial = createAuroraShellMaterial();
    const auroraShellMesh = new THREE.Mesh(auroraShellGeo, this.auroraShellMaterial);
    auroraShellMesh.name = 'MoonAuroraCorona';
    auroraShellMesh.renderOrder = 2;
    moonGroup.add(auroraShellMesh);

    this.scene.add(moonGroup);
  }

export function buildObsidianTerrain(this: CosmicBlackHoleScene): void {
    // Circular 420m polar-disk geometry: high mesh resolution in inner playable area,
    // zero straight map edges or corners from any camera angle
    const rings = 72;
    const radialSegs = 128;
    const maxRadius = 420;
    const vertCount = 1 + rings * radialSegs;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    positions[0] = 0;
    positions[1] = getCosmicBlackHoleHeight(0, 0);
    positions[2] = 0;
    uvs[0] = 0.5;
    uvs[1] = 0.5;

    for (let rIdx = 1; rIdx <= rings; rIdx++) {
      const t = rIdx / rings;
      const rad = maxRadius * Math.pow(t, 1.45);
      for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
        const theta = (aIdx / radialSegs) * Math.PI * 2.0;
        const x = Math.cos(theta) * rad;
        const z = Math.sin(theta) * rad;
        const vi = 1 + (rIdx - 1) * radialSegs + aIdx;
        positions[vi * 3] = x;
        positions[vi * 3 + 1] = getCosmicBlackHoleHeight(x, z);
        positions[vi * 3 + 2] = z;
        uvs[vi * 2] = 0.5 + (x / (maxRadius * 2));
        uvs[vi * 2 + 1] = 0.5 + (z / (maxRadius * 2));
      }
    }

    for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
      const nextA = (aIdx + 1) % radialSegs;
      indices.push(0, 1 + nextA, 1 + aIdx);
    }

    for (let rIdx = 1; rIdx < rings; rIdx++) {
      const base0 = 1 + (rIdx - 1) * radialSegs;
      const base1 = 1 + rIdx * radialSegs;
      for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
        const nextA = (aIdx + 1) % radialSegs;
        const i00 = base0 + aIdx;
        const i01 = base0 + nextA;
        const i10 = base1 + aIdx;
        const i11 = base1 + nextA;
        indices.push(i00, i01, i11);
        indices.push(i00, i11, i10);
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();

    this.terrainMaterial = createObsidianTerrainMaterial(this.basaltPbrSet ?? undefined);
    this.terrainMaterial.uniforms.uBlackHoleDirection.value.copy(this.keyLightPos).normalize();
    this.terrainMaterial.uniforms.uSunDirection.value.set(168, 50, -196).normalize();
    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMaterial);
    terrainMesh.name = 'ObsidianStarTerrain';
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);
  }

export function buildVolcanicBasaltCanyon(this: CosmicBlackHoleScene): void {
    if (!this.basaltPbrSet) return;

    const injectBasaltRimLighting = (mat: THREE.MeshStandardMaterial, keySuffix: string) => {
      mat.customProgramCacheKey = () => `cosmic-basalt-triplanar-${keySuffix}-v2`;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vBasaltWPos;
            varying vec3 vBasaltWNorm;`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            vec4 bWPos = vec4( transformed, 1.0 );
            vec3 bWNorm = objectNormal;
            #ifdef USE_INSTANCING
              bWPos = instanceMatrix * bWPos;
              bWNorm = mat3( instanceMatrix ) * bWNorm;
            #endif
            bWPos = modelMatrix * bWPos;
            vBasaltWPos = bWPos.xyz;
            vBasaltWNorm = normalize( mat3( modelMatrix ) * bWNorm );`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vBasaltWPos;
            varying vec3 vBasaltWNorm;
            float basaltHash( vec3 p ) {
              p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
              p += dot( p, p.yxz + 33.33 );
              return fract( ( p.x + p.y ) * p.z );
            }
            float basaltNoise( vec3 p ) {
              vec3 i = floor( p );
              vec3 f = fract( p );
              vec3 u = f * f * ( 3.0 - 2.0 * f );
              return mix(
                mix(mix(basaltHash(i), basaltHash(i+vec3(1,0,0)), u.x),
                    mix(basaltHash(i+vec3(0,1,0)), basaltHash(i+vec3(1,1,0)), u.x), u.y),
                mix(mix(basaltHash(i+vec3(0,0,1)), basaltHash(i+vec3(1,0,1)), u.x),
                    mix(basaltHash(i+vec3(0,1,1)), basaltHash(i+vec3(1,1,1)), u.x), u.y), u.z);
            }
            float basaltTriplanarStrata( vec3 wp, vec3 wn ) {
              vec3 w = pow( abs( wn ), vec3( 4.0 ) );
              w /= max( w.x + w.y + w.z, 1e-4 );
              float sx = basaltNoise( vec3( wp.z * 0.48, wp.y * 1.55, wp.x * 0.25 ) );
              float sy = basaltNoise( vec3( wp.x * 0.62, wp.z * 0.62, wp.y * 0.22 ) );
              float sz = basaltNoise( vec3( wp.x * 0.48, wp.y * 1.55, wp.z * 0.25 ) );
              return sx * w.x + sy * w.y + sz * w.z;
            }`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float strata = basaltTriplanarStrata( vBasaltWPos, vBasaltWNorm );
            float microFracture = basaltNoise( vBasaltWPos * 2.8 );
            float fineGrain = basaltNoise( vBasaltWPos * 7.4 );
            float cleavageCracks = pow( 1.0 - abs( basaltNoise( vBasaltWPos * 1.65 ) * 2.0 - 1.0 ), 4.0 );
            diffuseColor.rgb *= ( 0.74 + 0.44 * strata ) * ( 0.86 + 0.28 * microFracture ) * ( 0.92 + 0.16 * fineGrain );
            diffuseColor.rgb *= 1.0 - 0.36 * cleavageCracks;
            float topDust = smoothstep( 0.34, 0.86, vBasaltWNorm.y ) * ( 0.45 + 0.55 * strata );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.24, 0.27, 0.33 ), topDust * 0.42 );`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float triRough = basaltNoise( vBasaltWPos * 1.85 );
            roughnessFactor = clamp( roughnessFactor * ( 0.86 + 0.22 * triRough ), 0.72, 0.98 );`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            vec3 bN = normalize( vBasaltWNorm );
            vec3 bV = normalize( cameraPosition - vBasaltWPos );
            float bRim = pow( max( 1.0 - max( dot( bN, bV ), 0.0 ), 0.0001 ), 2.5 );
            vec3 toBh = normalize( vec3( -46.0, 50.0, -182.0 ) - vBasaltWPos );
            float bhFace = smoothstep( -0.15, 0.80, dot( bN, toBh ) );
            // Warm Gargantua accretion amber rim + cool cyan portal/nebula sky bounce (zero crushed #000000!)
            totalEmissiveRadiance += vec3( 0.38, 0.16, 0.052 ) * bRim * bhFace * 0.65;
            totalEmissiveRadiance += vec3( 0.044, 0.072, 0.132 ) * ( 0.38 + 0.62 * bRim ) * ( 1.0 - bhFace * 0.45 ) * 0.48;`
          );
      };
    };

    const basaltPbrMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b6,
      map: this.basaltPbrSet.map,
      normalMap: this.basaltPbrSet.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: this.basaltPbrSet.roughnessMap,
      aoMap: this.basaltPbrSet.aoMap,
      aoMapIntensity: 0.78,
      roughness: 0.90,
      metalness: 0.04,
      envMapIntensity: 0.44
    });
    injectBasaltRimLighting(basaltPbrMat, 'outcrop');
    applyWorldSpaceWeathering(basaltPbrMat, {
      macroScale: 0.14,
      mossHeight: 0.0,
      mossColor: '#667084',
      dampRoughness: 0.92,
      dirtTint: '#464d5e'
    });

    const obsidianShatterMat = new THREE.MeshStandardMaterial({
      color: 0x8e98ab,
      map: this.basaltPbrSet.map,
      normalMap: this.basaltPbrSet.normalMap,
      normalScale: new THREE.Vector2(1.40, 1.40),
      roughnessMap: this.basaltPbrSet.roughnessMap,
      aoMap: this.basaltPbrSet.aoMap,
      aoMapIntensity: 0.78,
      roughness: 0.87,
      metalness: 0.06,
      envMapIntensity: 0.46
    });
    injectBasaltRimLighting(obsidianShatterMat, 'shelf');
    applyWorldSpaceWeathering(obsidianShatterMat, {
      macroScale: 0.18,
      mossHeight: 0.0,
      mossColor: '#5c6578',
      dampRoughness: 0.89,
      dirtTint: '#404656'
    });

    // 1. Craggy Natural Volcanic Rock Outcrops (4 geometry variants, tight asymmetric clusters + breathing space)
    const outcropVariants = [1.3, 4.7, 9.2, 14.8].map((s) => createCraggyVolcanicOutcropGeometry(s));
    const outcropSpecs: InstanceTransformSpec[] = [];

    const addBasaltCluster = (cx: number, cz: number, count: number, spread: number, minH: number, maxH: number, seedBase: number) => {
      for (let i = 0; i < count; i++) {
        const h1 = Math.abs(Math.sin((seedBase + i) * 19.31 + 0.7) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin((seedBase + i) * 73.17 + 1.9) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin((seedBase + i) * 41.89 + 3.1) * 28471.63) % 1.0;

        const a = h1 * Math.PI * 2.0;
        const dist = Math.pow(h2, 1.35) * spread;
        const x = cx + Math.cos(a) * dist;
        const z = cz + Math.sin(a) * dist;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.6)) continue;
        const edgeFactor = Math.max(0.25, 1.0 - dist / (spread * 1.15));
        const h = minH + (maxH - minH) * edgeFactor * (0.45 + 0.55 * h3);
        const r = 0.88 + h1 * 1.35;
        const sinkDepth = Math.max(3.6, h * 0.55);
        const gy = getMinGroundHeight(x, z, r * 1.45);

        outcropSpecs.push({
          x,
          y: gy - sinkDepth * 0.5 + h * 0.5,
          z,
          sx: r * (0.85 + h2 * 0.35),
          sy: h + sinkDepth,
          sz: r * (0.82 + h3 * 0.36),
          rx: (h2 - 0.5) * 0.14,
          ry: h1 * Math.PI * 2,
          rz: (h3 - 0.5) * 0.14
        });
      }
    };

    addBasaltCluster(-30, 8, 12, 6.2, 1.4, 5.2, 100);
    addBasaltCluster(36, -6, 11, 5.8, 1.3, 4.8, 200);
    addBasaltCluster(-42, -32, 16, 8.2, 2.0, 7.6, 300);
    addBasaltCluster(44, -26, 15, 8.0, 1.8, 6.9, 400);
    addBasaltCluster(-74, 38, 16, 8.5, 2.0, 7.4, 420);
    addBasaltCluster(78, -38, 15, 8.4, 2.1, 7.8, 440);
    addBasaltCluster(-82, -64, 18, 9.2, 2.5, 9.4, 460);
    addBasaltCluster(68, 72, 16, 8.8, 2.0, 7.9, 480);
    // Additional outer NE/NW/W/SW crater-rim basalt outcrop clusters
    addBasaltCluster(58, -62, 12, 7.5, 1.6, 5.8, 490);
    addBasaltCluster(-68, -28, 12, 7.2, 1.5, 5.5, 495);
    addBasaltCluster(-94, -4, 14, 8.0, 1.8, 6.4, 498);
    addBasaltCluster(-52, 62, 13, 7.8, 1.6, 6.0, 499);

    // Keep crater-rim outcrops grounded in the basin foothills (114..142m), never perched high up on the distant mountain walls
    const rimSectors = 24;
    for (let s = 0; s < rimSectors; s++) {
      const hAng = Math.abs(Math.sin(s * 29.1 + 1.7) * 43758.54) % 1.0;
      const ang = (s / rimSectors) * Math.PI * 2.0 + (hAng - 0.5) * 0.16;
      const radius = 114 + ((s * 37) % 5) * 7.0;
      const cx = Math.cos(ang) * radius;
      const cz = Math.sin(ang) * radius;
      const inBlackHoleCorridor = Math.abs(cx + 46) < 42 && cz < -75;
      const maxH = inBlackHoleCorridor ? 4.2 : 8.5 + (s % 5) * 2.4;
      addBasaltCluster(cx, cz, 10, 12.0, 2.4, maxH, 500 + s * 40);
    }

    const { group: outcropsGroup } = buildMultiVariantInstancedGroup(
      'VolcanicBasaltOutcrops',
      outcropVariants,
      basaltPbrMat,
      outcropSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(outcropsGroup);

    // 2. Merged High-Res Craggy Obsidian Rock Outcrop Platforms & Stepped Asteroid Terraces across NE/NW/SE/SW bays
    // Deeply anchored into getMinGroundHeight so ZERO flat-bottom slabs or overhanging cliff gaps ever appear!
    const shelfGeos: THREE.BufferGeometry[] = [];
    const baseOutcrop = createCraggyVolcanicOutcropGeometry(5.1);
    const slabSpecs: Array<[number, number, number, number, number]> = [
      [19.2, 9.5, 4.2, 0.95, -0.4],
      [25.5, -5.0, 4.8, 1.25, -0.7],
      [-28.5, 29.0, 3.8, 0.90, 1.1],
      [16.0, 21.5, 3.9, 0.85, -1.2],
      [-40.0, 32.0, 6.0, 1.9, 0.5],
      [37.0, 24.0, 6.0, 2.0, -0.5],
      // Stepped basalt asteroid terraces filling NE/NW/SE/SW void bays
      [-60.0, 54.0, 7.6, 2.4, 0.7],
      [-66.0, 46.0, 5.2, 3.6, 1.9],
      [64.0, 46.0, 7.2, 2.2, -0.6],
      [72.0, 38.0, 5.0, 3.4, 0.9],
      [-68.0, -48.0, 8.0, 2.5, 1.2],
      [-76.0, -42.0, 5.4, 3.8, -0.4],
      [68.0, -46.0, 7.6, 2.4, -1.1],
      [60.0, -56.0, 5.2, 3.6, 0.5],
      [48.0, -24.0, 6.4, 1.8, 0.8],
      [-76.0, 8.0, 6.8, 2.1, -0.9]
    ];

    for (const [sx, sz, rad, h, rotY] of slabSpecs) {
      if (isInsideWalkwayOrDeckCorridor(sx, sz, rad * 0.90 + 2.4)) continue;
      const g = baseOutcrop.clone();
      const sinkDepth = Math.max(3.6, h * 0.95);
      const totalH = h + sinkDepth;
      g.scale(rad, totalH, rad * 0.86);
      g.rotateY(rotY);
      const gy = getMinGroundHeight(sx, sz, rad * 1.45);
      g.translate(sx, gy - sinkDepth * 0.5 + h * 0.5, sz);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      shelfGeos.push(nonIdx);
    }

    // Grounded stepped basalt causeway bridges connecting Observatory -> NW Terrace -> SW Relay & Outpost -> NE Terrace
    const rockBridgeAnchors: Array<[[number, number], [number, number]]> = [
      [[-46, -24], [-68, -48]],
      [[-56, 54], [-76, 8]],
      [[54, -40], [68, -46]],
      [[34, 24], [58, 56]]
    ];
    for (let bi = 0; bi < rockBridgeAnchors.length; bi++) {
      const [[ax, az], [bx, bz]] = rockBridgeAnchors[bi];
      const steps = 6;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        if (isInsideWalkwayOrDeckCorridor(px, pz, 3.2)) continue;
        const stepRock = baseOutcrop.clone();
        const rad = 2.6 + (s % 2) * 0.7;
        const py = getMinGroundHeight(px, pz, rad * 1.2);
        stepRock.scale(rad, 3.2, rad * 0.82);
        stepRock.rotateY(Math.atan2(bx - ax, bz - az) + s * 0.35);
        stepRock.translate(px, py - 1.15, pz);
        const nonIdx = stepRock.index ? stepRock.toNonIndexed() : stepRock;
        if (nonIdx !== stepRock) stepRock.dispose();
        shelfGeos.push(nonIdx);
      }
    }
    baseOutcrop.dispose();

    // 3. Asymmetric Stratified Volcanic Basalt Canyon Arches framing wide LEFT & RIGHT (100% clear of Black Hole!)
    const archSpecs: Array<{
      x: number;
      z: number;
      span: number;
      height: number;
      yaw: number;
      shattered?: boolean;
    }> = [
      { x: -98, z: -58, span: 44, height: 34, yaw: 0.56, shattered: true },
      { x: 64, z: -76, span: 36, height: 28, yaw: -0.52 },
      { x: 96, z: -50, span: 28, height: 26, yaw: -0.78 },
      { x: -96, z: 54, span: 36, height: 34, yaw: -0.35 },
      { x: 102, z: 58, span: 26, height: 22, yaw: 0.68 },
      { x: -148, z: 14, span: 42, height: 38, yaw: 1.32 }
    ];

    const archParts: THREE.BufferGeometry[] = [];
    for (let ai = 0; ai < archSpecs.length; ai++) {
      const arch = archSpecs[ai];
      const gy = getCosmicBlackHoleHeight(arch.x, arch.z);

      for (const side of [-1, 1]) {
        const bx = arch.x + Math.cos(arch.yaw) * side * (arch.span * 0.48);
        const bz = arch.z - Math.sin(arch.yaw) * side * (arch.span * 0.48);
        const buttress = createCraggyVolcanicOutcropGeometry(ai * 4.7 + side * 2.1);
        const bScale = arch.shattered ? 9.2 : 6.4;
        const buttressMinY = getMinGroundHeight(bx, bz, bScale * 1.1);
        const buttressH = arch.height * (side > 0 ? 0.96 : 0.84) + 5.0;
        buttress.scale(bScale, buttressH, bScale * 0.82);
        buttress.rotateY(arch.yaw + side * 0.25);
        buttress.translate(bx, buttressMinY + buttressH * 0.5 - 4.5, bz);
        archParts.push(buttress.index ? buttress.toNonIndexed() : buttress);
      }

      if (arch.shattered) {
        for (const side of [-1, 1]) {
          const segs = 10;
          const armPts: THREE.Vector3[] = [];
          const maxTheta = side < 0 ? Math.PI * 0.38 : Math.PI * 0.34;
          for (let s = 0; s <= segs; s++) {
            const u = s / segs;
            const theta = side < 0 ? u * maxTheta : Math.PI - u * maxTheta;
            const lx = -Math.cos(theta) * (arch.span * 0.5);
            const ly = Math.sin(theta) * (arch.height * 0.58) + arch.height * 0.40;
            armPts.push(
              new THREE.Vector3(
                arch.x + Math.cos(arch.yaw) * lx,
                gy + ly - 1.5,
                arch.z - Math.sin(arch.yaw) * lx
              )
            );
          }
          const armTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 16, 4.1, 10, false);
          const aPos = armTube.attributes.position;
          for (let vi = 0; vi < aPos.count; vi++) {
            const vx = aPos.getX(vi);
            const vy = aPos.getY(vi);
            const vz = aPos.getZ(vi);
            const crag = Math.sin(vx * 0.32 + vy * 0.65) * 1.15 + Math.cos(vz * 0.38 - vy * 0.5) * 0.85;
            aPos.setXYZ(vi, vx + crag * 0.55, vy + Math.sin(vy * 2.1) * 0.45, vz + crag * 0.55);
          }
          armTube.computeVertexNormals();
          applyObsidianBoxPlanarUVs(armTube, 0.12);
          archParts.push(armTube.index ? armTube.toNonIndexed() : armTube);
        }
      } else {
        const segs = 20;
        const archPts: THREE.Vector3[] = [];
        for (let s = 0; s <= segs; s++) {
          const theta = (s / segs) * Math.PI;
          const lx = -Math.cos(theta) * (arch.span * 0.5);
          const ly = Math.sin(theta) * (arch.height * 0.56) + arch.height * 0.42;
          archPts.push(
            new THREE.Vector3(
              arch.x + Math.cos(arch.yaw) * lx,
              gy + ly - 1.5,
              arch.z - Math.sin(arch.yaw) * lx
            )
          );
        }
        const archTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 24, 3.0 + (ai % 2) * 0.6, 12, false);
        const aPos = archTube.attributes.position;
        for (let vi = 0; vi < aPos.count; vi++) {
          const vx = aPos.getX(vi);
          const vy = aPos.getY(vi);
          const vz = aPos.getZ(vi);
          const crag = Math.sin(vx * 0.38 + vy * 0.72) * 0.85 + Math.cos(vz * 0.42 - vy * 0.55) * 0.65;
          aPos.setXYZ(vi, vx + crag * 0.45, vy + Math.sin(vy * 2.4) * 0.35, vz + crag * 0.45);
        }
        archTube.computeVertexNormals();
        applyObsidianBoxPlanarUVs(archTube, 0.14);
        archParts.push(archTube.index ? archTube.toNonIndexed() : archTube);
      }
    }

    // 4. Ancient Obsidian Astronomical Ring & Monolith Observatory at (-46, -24)
    const obsX = -46;
    const obsZ = -24;
    const obsY = getCosmicBlackHoleHeight(obsX, obsZ);
    const obsPlinth = createCraggyVolcanicOutcropGeometry(9.3);
    obsPlinth.scale(9.8, 2.8, 9.8);
    obsPlinth.translate(obsX, obsY - 0.5, obsZ);
    shelfGeos.push(obsPlinth.index ? obsPlinth.toNonIndexed() : obsPlinth);

    // Central carved obsidian astrolabe pedestal & gnomon spine anchoring the rings
    const centralPedestal = createCraggyVolcanicOutcropGeometry(10.7);
    centralPedestal.scale(2.1, 3.6, 2.1);
    centralPedestal.translate(obsX, obsY + 1.8, obsZ);
    shelfGeos.push(centralPedestal.index ? centralPedestal.toNonIndexed() : centralPedestal);

    // Twin heavy basalt gimbal pylons rising from the plinth to cradle the outer astronomical ring
    for (const side of [-1, 1]) {
      const cradleX = obsX + Math.cos(0.45) * side * 6.5;
      const cradleZ = obsZ - Math.sin(0.45) * side * 6.5;
      const cradlePylon = createCraggyVolcanicOutcropGeometry(15.2 + side);
      cradlePylon.scale(1.15, 7.6, 1.35);
      cradlePylon.rotateY(0.45);
      cradlePylon.translate(cradleX, obsY + 3.6, cradleZ);
      shelfGeos.push(cradlePylon.index ? cradlePylon.toNonIndexed() : cradlePylon);
    }

    const ringOuter = new THREE.TorusGeometry(6.4, 0.48, 16, 72);
    ringOuter.rotateX(Math.PI * 0.28);
    ringOuter.rotateY(0.45);
    ringOuter.translate(obsX, obsY + 7.2, obsZ);
    applyObsidianBoxPlanarUVs(ringOuter, 0.28);
    shelfGeos.push(ringOuter.index ? ringOuter.toNonIndexed() : ringOuter);

    const ringInner = new THREE.TorusGeometry(4.6, 0.34, 14, 56);
    ringInner.rotateX(-Math.PI * 0.32);
    ringInner.rotateZ(0.38);
    ringInner.translate(obsX, obsY + 7.2, obsZ);
    applyObsidianBoxPlanarUVs(ringInner, 0.28);
    shelfGeos.push(ringInner.index ? ringInner.toNonIndexed() : ringInner);

    for (let pi = 0; pi < 6; pi++) {
      const pa = (pi / 6) * Math.PI * 2 + 0.2;
      const px = obsX + Math.cos(pa) * 8.1;
      const pz = obsZ + Math.sin(pa) * 8.1;
      const pillar = createCraggyVolcanicOutcropGeometry(12.0 + pi);
      pillar.scale(1.05, 5.2, 0.85);
      pillar.rotateY(-pa);
      pillar.translate(px, obsY + 2.2, pz);
      shelfGeos.push(pillar.index ? pillar.toNonIndexed() : pillar);
    }

    const mergedShelves = mergeGeometries(shelfGeos, false);
    shelfGeos.forEach((g) => g.dispose());
    if (mergedShelves) {
      const shelvesMesh = new THREE.Mesh(mergedShelves, obsidianShatterMat);
      shelvesMesh.name = 'ObsidianCanyonShelves';
      shelvesMesh.castShadow = true;
      shelvesMesh.receiveShadow = true;
      this.scene.add(shelvesMesh);
    }

    const mergedArches = mergeGeometries(archParts, false);
    archParts.forEach((g) => g.dispose());
    if (mergedArches) {
      const archesMesh = new THREE.Mesh(mergedArches, basaltPbrMat);
      archesMesh.name = 'VolcanicBasaltCanyonArches';
      archesMesh.castShadow = true;
      archesMesh.receiveShadow = true;
      this.scene.add(archesMesh);
    }
  }

export function buildLunarCalderaHorizonWalls(this: CosmicBlackHoleScene): void {
    if (!this.basaltPbrSet) return;

    const calderaMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      map: this.basaltPbrSet.map,
      normalMap: this.basaltPbrSet.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: this.basaltPbrSet.roughnessMap,
      roughness: 0.94,
      metalness: 0.03,
      envMapIntensity: 0.22
    });

    // Tri-planar dark volcanic cliff strata + warm accretion rim-light so perimeter ridges look rugged & atmospheric (never smooth pale cones!)
    calderaMat.customProgramCacheKey = () => 'cosmic-caldera-horizon-rim-v3';
    calderaMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCalderaWPos;
          varying vec3 vCalderaWNorm;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 calWPos = vec4( transformed, 1.0 );
          vec3 calWNorm = objectNormal;
          #ifdef USE_INSTANCING
            calWPos = instanceMatrix * calWPos;
            calWNorm = mat3( instanceMatrix ) * calWNorm;
          #endif
          calWPos = modelMatrix * calWPos;
          vCalderaWPos = calWPos.xyz;
          vCalderaWNorm = normalize( mat3( modelMatrix ) * calWNorm );`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCalderaWPos;
          varying vec3 vCalderaWNorm;
          float calHash3( vec3 p ) {
            p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
            p += dot( p, p.yxz + 33.33 );
            return fract( ( p.x + p.y ) * p.z );
          }
          float calNoise3( vec3 p ) {
            vec3 i = floor( p );
            vec3 f = fract( p );
            vec3 u = f * f * ( 3.0 - 2.0 * f );
            return mix(
              mix(mix(calHash3(i), calHash3(i+vec3(1,0,0)), u.x),
                  mix(calHash3(i+vec3(0,1,0)), calHash3(i+vec3(1,1,0)), u.x), u.y),
              mix(mix(calHash3(i+vec3(0,0,1)), calHash3(i+vec3(1,0,1)), u.x),
                  mix(calHash3(i+vec3(0,1,1)), calHash3(i+vec3(1,1,1)), u.x), u.y), u.z);
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float cliffStrata = calNoise3( vec3( vCalderaWPos.x * 0.065, vCalderaWPos.y * 0.28, vCalderaWPos.z * 0.065 ) );
          float cliffRidge = calNoise3( vCalderaWPos * 0.18 );
          float valleyCrevice = smoothstep( 4.0, 38.0, vCalderaWPos.y );
          diffuseColor.rgb *= ( 0.48 + 0.52 * cliffStrata ) * ( 0.72 + 0.42 * cliffRidge ) * ( 0.62 + 0.38 * valleyCrevice );`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 cN = normalize( vCalderaWNorm );
          vec3 cV = normalize( cameraPosition - vCalderaWPos );
          float cRim = pow( max( 1.0 - max( dot( cN, cV ), 0.0 ), 0.0001 ), 2.4 );
          float ridgeCrest = smoothstep( 16.0, 58.0, vCalderaWPos.y );
          float foothillHaze = 1.0 - smoothstep( 0.0, 24.0, vCalderaWPos.y );
          float distFactor = smoothstep( 175.0, 280.0, length( vCalderaWPos.xz ) );
          vec3 toBhC = normalize( vec3( -46.0, 50.0, -182.0 ) - vCalderaWPos );
          float bhGrazing = smoothstep( -0.15, 0.78, dot( cN, toBhC ) );
          // Dramatic warm Gargantua accretion rim on dark basalt crests + subtle cool cosmic indigo depth haze
          vec3 coolNebulaRim = vec3( 0.028, 0.062, 0.145 ) * ( 0.28 + 0.72 * cRim ) * ( 0.35 + 0.65 * ridgeCrest );
          vec3 warmBhRim = vec3( 0.34, 0.135, 0.042 ) * cRim * bhGrazing * ( 0.45 + 0.55 * ridgeCrest );
          vec3 cosmicDustMist = vec3( 0.014, 0.024, 0.052 ) * ( 0.45 * foothillHaze + 0.55 * distFactor );
          totalEmissiveRadiance += coolNebulaRim + warmBhRim + cosmicDustMist;`
        );
    };

    const peakVariants = [1.4, 4.8, 8.9, 13.5].map((s) => createCalderaPeakGeometry(s));
    const specs: InstanceTransformSpec[] = [];

    // Inner + outer staggered mountain tiers pushed outward to r = 248..355m for a vast, unclaustrophobic basin
    const ringConfigs: Array<{ count: number; rMin: number; rMax: number; hMin: number; hMax: number; wBase: number; seed: number }> = [
      { count: 32, rMin: 248, rMax: 288, hMin: 22, hMax: 44, wBase: 32, seed: 700 },
      { count: 38, rMin: 302, rMax: 356, hMin: 34, hMax: 68, wBase: 44, seed: 900 }
    ];

    for (const ring of ringConfigs) {
      for (let i = 0; i < ring.count; i++) {
        const idx = ring.seed + i;
        const h1 = Math.abs(Math.sin(idx * 23.71 + 0.4) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(idx * 61.13 + 1.8) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(idx * 97.43 + 3.2) * 28471.63) % 1.0;

        const ang = (i / ring.count) * Math.PI * 2.0 + (h1 - 0.5) * 0.14;
        const rad = ring.rMin + h2 * (ring.rMax - ring.rMin);
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;

        // Dip height politely along the Black Hole, Surreal Sun, AND Ringed Gas Giant viewing corridors
        const bhDelta = Math.atan2(Math.sin(ang + 1.82), Math.cos(ang + 1.82));
        const sunDelta = Math.atan2(Math.sin(ang + 0.86), Math.cos(ang + 0.86));
        const giantDelta = Math.atan2(Math.sin(ang - 1.88), Math.cos(ang - 1.88));
        const corridorScale =
          1.0 -
          0.76 * Math.exp(-(bhDelta * bhDelta) / 0.14) -
          0.56 * Math.exp(-(sunDelta * sunDelta) / 0.10) -
          0.72 * Math.exp(-(giantDelta * giantDelta) / 0.18);
        const h = (ring.hMin + h3 * (ring.hMax - ring.hMin)) * Math.max(0.20, corridorScale);
        const gy = getMinGroundHeight(x, z, 8.0);

        specs.push({
          x,
          y: gy - 6.0,
          z,
          sx: ring.wBase * (0.78 + h1 * 0.58),
          sy: h + 4.0,
          sz: ring.wBase * (0.62 + h2 * 0.44),
          rx: (h1 - 0.5) * 0.08,
          ry: -ang + Math.PI * 0.5 + (h2 - 0.5) * 0.45,
          rz: (h3 - 0.5) * 0.08
        });
      }
    }

    const { group: calderaGroup, meshes, baseCounts } = buildMultiVariantInstancedGroup(
      'LunarCalderaHorizonWalls',
      peakVariants,
      calderaMat,
      specs,
      { castShadow: false, receiveShadow: true }
    );
    this.calderaWallMeshes = meshes;
    this.calderaBaseCounts = baseCounts;
    this.scene.add(calderaGroup);
  }

export function buildOrbitingStardustRings(this: CosmicBlackHoleScene): void {
    const ringsGroup = new THREE.Group();
    ringsGroup.name = 'OrbitingStardustRings';

    // High-altitude orbital stardust particle belts strictly above mountain ridges (zero foreground bleed)
    const beltSpecs = [
      { radius: 118, y: 64.0, tiltX: 0.08, tiltZ: -0.06 },
      { radius: 142, y: 76.0, tiltX: -0.10, tiltZ: 0.08 },
      { radius: 172, y: 88.0, tiltX: 0.07, tiltZ: 0.10 },
      { radius: 204, y: 102.0, tiltX: -0.08, tiltZ: 0.06 }
    ];

    const moteCount = 3200;
    const positions = new Float32Array(moteCount * 3);
    const orbitSpeeds = new Float32Array(moteCount);
    const phases = new Float32Array(moteCount);
    const colors = new Float32Array(moteCount * 3);

    const motePalette = [
      new THREE.Color('#67e8f9'),
      new THREE.Color('#c084fc'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#6ee7b7')
    ];

    for (let i = 0; i < moteCount; i++) {
      const spec = beltSpecs[i % beltSpecs.length];
      const h1 = Math.abs(Math.sin(i * 19.31 + 0.7) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 73.17 + 1.9) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 41.89 + 3.1) * 28471.63) % 1.0;

      const angle = h1 * Math.PI * 2.0;
      const radialSpread = spec.radius + (h2 - 0.5) * 8.5;
      const lx = Math.cos(angle) * radialSpread;
      const lz = Math.sin(angle) * radialSpread;
      const ly = spec.y + (h3 - 0.5) * 4.2 - lz * Math.sin(spec.tiltX) + lx * Math.sin(spec.tiltZ);

      positions[i * 3] = lx;
      positions[i * 3 + 1] = ly;
      positions[i * 3 + 2] = lz;

      orbitSpeeds[i] = (i % 2 === 0 ? 1 : -0.75) * (0.045 + h2 * 0.065);
      phases[i] = h3 * Math.PI * 2.0;

      const c = motePalette[i % motePalette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    moteGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(orbitSpeeds, 1));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    moteGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.orbitalMotesMaterial = createOrbitalMotesMaterial();
    const motes = new THREE.Points(moteGeo, this.orbitalMotesMaterial);
    motes.name = 'OrbitingStardustMotes';
    ringsGroup.add(motes);

    this.scene.add(ringsGroup);
  }
