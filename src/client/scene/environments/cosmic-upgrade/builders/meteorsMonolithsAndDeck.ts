import * as THREE from 'three';
import {
  createShootingMeteorsMaterial
} from '../../../shaders/cosmicBlackHoleShader';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  CosmicBlackHoleScene,
  InstanceTransformSpec,
  LUNAR_CRATERS,
  buildMultiVariantInstancedGroup,
  createCosmicScatterGeo,
  createFracturedObsidianMonolithGeometry,
  createJaggedBasaltSpireGeometry,
  createShatteredObsidianCrystalClusterGeometry,
  getCosmicBlackHoleHeight,
  getMinGroundHeight,
  isInsideWalkwayOrDeckCorridor,
  mergePartsNormalized
} from '../CosmicBlackHoleScene';

export function buildShootingMeteors(this: CosmicBlackHoleScene): void {
    const meteorCount = 28;
    const vertCount = meteorCount * 4;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const origins = new Float32Array(vertCount * 3);
    const velocities = new Float32Array(vertCount * 3);
    const timings = new Float32Array(vertCount * 4);
    const colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    const meteorPalette = [
      new THREE.Color('#93c5fd'),
      new THREE.Color('#67e8f9'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#e879f9')
    ];

    for (let m = 0; m < meteorCount; m++) {
      const h1 = Math.abs(Math.sin(m * 31.7 + 1.1) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(m * 79.3 + 2.7) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(m * 53.9 + 4.3) * 28471.63) % 1.0;
      const h4 = Math.abs(Math.sin(m * 97.1 + 0.9) * 31947.29) % 1.0;

      const azim = h1 * Math.PI * 2.0;
      const dist = 165.0 + h2 * 155.0;
      const ox = Math.cos(azim) * dist;
      const oz = Math.sin(azim) * dist;
      const oy = 75.0 + h3 * 95.0;

      // Tangent-inward downward streak across the upper celestial vault
      const dirAngle = azim + 1.15 + (h4 - 0.5) * 1.1;
      const speed = 58.0 + h2 * 44.0;
      const vx = Math.cos(dirAngle) * speed;
      const vz = Math.sin(dirAngle) * speed;
      const vy = -(18.0 + h3 * 20.0);

      const period = 7.5 + h4 * 9.5;
      const phase = h1 * period;
      const activeFrac = 0.22 + h2 * 0.14;
      const lenScale = 0.65 + h3 * 0.85;

      const c = meteorPalette[m % meteorPalette.length];
      const baseV = m * 4;
      const cornerUvs: Array<[number, number]> = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ];

      for (let v = 0; v < 4; v++) {
        const vi = baseV + v;
        positions[vi * 3] = ox;
        positions[vi * 3 + 1] = oy;
        positions[vi * 3 + 2] = oz;

        uvs[vi * 2] = cornerUvs[v][0];
        uvs[vi * 2 + 1] = cornerUvs[v][1];

        origins[vi * 3] = ox;
        origins[vi * 3 + 1] = oy;
        origins[vi * 3 + 2] = oz;

        velocities[vi * 3] = vx;
        velocities[vi * 3 + 1] = vy;
        velocities[vi * 3 + 2] = vz;

        timings[vi * 4] = phase;
        timings[vi * 4 + 1] = period;
        timings[vi * 4 + 2] = activeFrac;
        timings[vi * 4 + 3] = lenScale;

        colors[vi * 3] = c.r;
        colors[vi * 3 + 1] = c.g;
        colors[vi * 3 + 2] = c.b;
      }

      indices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
    }

    const meteorGeo = new THREE.BufferGeometry();
    meteorGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    meteorGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    meteorGeo.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3));
    meteorGeo.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
    meteorGeo.setAttribute('aTiming', new THREE.BufferAttribute(timings, 4));
    meteorGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    meteorGeo.setIndex(indices);

    this.meteorMaterial = createShootingMeteorsMaterial();
    const meteorMesh = new THREE.Mesh(meteorGeo, this.meteorMaterial);
    meteorMesh.name = 'ShootingMeteors';
    meteorMesh.frustumCulled = false;
    meteorMesh.renderOrder = 1;
    this.scene.add(meteorMesh);
  }

export function buildVolcanicObsidianMonolithsAndSpires(this: CosmicBlackHoleScene, granitePbr: PbrTextureSet): void {
    const magmaUniforms = {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 }
    };
    this.magmaUniforms = magmaUniforms;

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9aa4b8'),
      map: this.basaltPbrSet ? this.basaltPbrSet.map : granitePbr.map,
      normalMap: this.basaltPbrSet ? this.basaltPbrSet.normalMap : granitePbr.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: this.basaltPbrSet ? this.basaltPbrSet.roughnessMap : granitePbr.roughnessMap,
      aoMap: this.basaltPbrSet ? this.basaltPbrSet.aoMap : granitePbr.aoMap,
      aoMapIntensity: 0.78,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.44
    });

    // Inject settled pale lunar dust, tri-planar mineral strata, roughness variation & warm Gargantua rim-lighting
    obsidianMat.customProgramCacheKey = () => 'cosmic-lunar-aether-rock-v6';
    obsidianMat.onBeforeCompile = (shader) => {
      shader.uniforms.uMagmaTime = magmaUniforms.uTime;
      shader.uniforms.uMagmaBass = magmaUniforms.uBassEnergy;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec3 vMagmaWorldPos;
          varying vec3 vMagmaWorldNormal;
          `
        )
        .replace(
          '#include <worldpos_vertex>',
          /* glsl */ `
          #include <worldpos_vertex>
          vec4 magmaWPos = vec4( transformed, 1.0 );
          vec3 magmaWNorm = objectNormal;
          #ifdef USE_BATCHING
            magmaWPos = batchingMatrix * magmaWPos;
          #endif
          #ifdef USE_INSTANCING
            magmaWPos = instanceMatrix * magmaWPos;
            magmaWNorm = mat3( instanceMatrix ) * magmaWNorm;
          #endif
          magmaWPos = modelMatrix * magmaWPos;
          magmaWNorm = normalize( mat3( modelMatrix ) * magmaWNorm );
          vMagmaWorldPos = magmaWPos.xyz;
          vMagmaWorldNormal = magmaWNorm;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform float uMagmaTime;
          uniform float uMagmaBass;
          varying vec3 vMagmaWorldPos;
          varying vec3 vMagmaWorldNormal;

          float magmaHash3( vec3 p ) {
            p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
            p += dot( p, p.yxz + 33.33 );
            return fract( ( p.x + p.y ) * p.z );
          }

          float magmaNoise3( vec3 p ) {
            vec3 i = floor( p );
            vec3 f = fract( p );
            vec3 u = f * f * ( 3.0 - 2.0 * f );
            return mix(
              mix(
                mix( magmaHash3( i + vec3( 0.0, 0.0, 0.0 ) ), magmaHash3( i + vec3( 1.0, 0.0, 0.0 ) ), u.x ),
                mix( magmaHash3( i + vec3( 0.0, 1.0, 0.0 ) ), magmaHash3( i + vec3( 1.0, 1.0, 0.0 ) ), u.x ),
                u.y
              ),
              mix(
                mix( magmaHash3( i + vec3( 0.0, 0.0, 1.0 ) ), magmaHash3( i + vec3( 1.0, 0.0, 1.0 ) ), u.x ),
                mix( magmaHash3( i + vec3( 0.0, 1.0, 1.0 ) ), magmaHash3( i + vec3( 1.0, 1.0, 1.0 ) ), u.x ),
                u.y
              ),
              u.z
            );
          }

          float magmaTriplanarStrata( vec3 wp, vec3 wn ) {
            vec3 w = pow( abs( wn ), vec3( 4.0 ) );
            w /= max( w.x + w.y + w.z, 1e-4 );
            float sx = magmaNoise3( vec3( wp.z * 0.50, wp.y * 1.65, wp.x * 0.25 ) );
            float sy = magmaNoise3( vec3( wp.x * 0.65, wp.z * 0.65, wp.y * 0.25 ) );
            float sz = magmaNoise3( vec3( wp.x * 0.50, wp.y * 1.65, wp.z * 0.25 ) );
            return sx * w.x + sy * w.y + sz * w.z;
          }
          `
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          // World-space tri-planar mineral strata + micro cleavage cracks + settled lunar dust
          float strataVar = magmaTriplanarStrata( vMagmaWorldPos, vMagmaWorldNormal );
          float dustNoise = magmaNoise3( vMagmaWorldPos * 0.65 );
          float fineGrain = magmaNoise3( vMagmaWorldPos * 6.8 );
          float cleavage = pow( 1.0 - abs( magmaNoise3( vMagmaWorldPos * 1.75 ) * 2.0 - 1.0 ), 4.0 );
          diffuseColor.rgb *= ( 0.74 + 0.44 * strataVar ) * ( 0.90 + 0.20 * fineGrain ) * ( 1.0 - 0.34 * cleavage );
          float ledgeDust = smoothstep( 0.30, 0.86, vMagmaWorldNormal.y ) * ( 0.45 + 0.55 * dustNoise );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.26, 0.29, 0.35 ), clamp( ledgeDust * 0.46, 0.0, 0.48 ) );
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
          #include <roughnessmap_fragment>
          float mRoughNoise = magmaNoise3( vMagmaWorldPos * 2.1 );
          roughnessFactor = clamp( roughnessFactor * ( 0.86 + 0.22 * mRoughNoise ), 0.72, 0.98 );
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `
          #include <emissivemap_fragment>
          vec3 mCoord = vMagmaWorldPos * vec3( 0.92, 0.58, 0.92 );
          vec3 flowShift = vec3( uMagmaTime * 0.12, -uMagmaTime * 0.38, uMagmaTime * 0.09 );
          float mWarp = magmaNoise3( mCoord * 0.65 + flowShift * 0.16 ) * 1.45;
          float crack = 1.0 - abs( magmaNoise3( mCoord * 1.15 + vec3( mWarp * 0.4 ) ) * 2.0 - 1.0 );
          float jointLine = 1.0 - abs( sin( vMagmaWorldPos.y * 2.6 + magmaNoise3( mCoord ) * 1.4 ) );
          float veinPrimary = pow( clamp( crack, 0.0, 1.0 ), 44.0 ) * 0.45 + pow( clamp( jointLine, 0.0, 1.0 ), 34.0 ) * 0.35;
          float heightFade = 1.0 - smoothstep( -0.6, 2.8, vMagmaWorldPos.y );

          vec3 mNorm = normalize( vMagmaWorldNormal );
          vec3 mView = normalize( cameraPosition - vMagmaWorldPos );
          float mRim = pow( max( 1.0 - max( dot( mNorm, mView ), 0.0 ), 0.0001 ), 2.5 );
          vec3 toBh = normalize( vec3( -46.0, 50.0, -182.0 ) - vMagmaWorldPos );
          float bhFacing = smoothstep( -0.15, 0.72, dot( mNorm, toBh ) );
          float patchGate = smoothstep( 0.56, 0.84, magmaNoise3( vMagmaWorldPos * 0.18 ) );
          float veinIntensity = veinPrimary * heightFade * patchGate;
          float pulse = 0.85 + 0.15 * sin( uMagmaTime * 1.5 - vMagmaWorldPos.y * 0.5 );

          vec3 emberSeam = vec3( 0.88, 0.36, 0.09 );
          vec3 slateSeam = vec3( 0.14, 0.44, 0.70 );
          vec3 magmaCol = mix( slateSeam, emberSeam, bhFacing );
          totalEmissiveRadiance += magmaCol * veinIntensity * pulse * ( 0.22 + uMagmaBass * 0.16 );
          // Warm Gargantua accretion rim + cool cosmic sky bounce so monolith/spire facets never crush to #000000
          totalEmissiveRadiance += vec3( 0.38, 0.16, 0.052 ) * mRim * bhFacing * 0.65;
          totalEmissiveRadiance += vec3( 0.044, 0.072, 0.132 ) * ( 0.38 + 0.62 * mRim ) * ( 1.0 - bhFacing * 0.45 ) * 0.48;
          `
        );
    };

    this.magmaticObsidianMaterial = applyWorldSpaceWeathering(obsidianMat, {
      macroScale: 0.16,
      mossHeight: 0.0,
      mossColor: '#60687c',
      dampRoughness: 0.89,
      dirtTint: '#42495a'
    });

    // 1. Grounded Fractured Volcanic Obsidian Monoliths (4 geometry variants, cleared out of Black Hole corridor!)
    const monolithVariants = [1.4, 2.7, 5.1, 8.6].map((s) => createFracturedObsidianMonolithGeometry(s));
    const monolithSpecs: InstanceTransformSpec[] = [];
    const monolithAnchors: Array<[number, number, number, number]> = [
      [-28, -12, 6, 8.5],
      [28, -14, 7, 9.0],
      [-74, -44, 8, 11.0],
      [44, -46, 7, 11.5],
      [-64, 22, 6, 12.0],
      [66, 28, 6, 12.0],
      [-82, -72, 6, 13.0],
      [68, -74, 6, 13.0]
    ];
    let mSeed = 0;
    for (const [ax, az, count, spread] of monolithAnchors) {
      for (let i = 0; i < count; i++) {
        mSeed++;
        const h1 = Math.abs(Math.sin(mSeed * 23.14 + 0.5) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(mSeed * 91.7 + 2.1) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(mSeed * 57.3 + 4.3) * 31947.29) % 1.0;
        const a = h1 * Math.PI * 2.0;
        const dist = Math.pow(h2, 1.35) * spread;
        const x = ax + Math.cos(a) * dist;
        const z = az + Math.sin(a) * dist;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.6)) continue;
        // Keep central Black Hole sightline low & unobstructed
        const inBhSightline = x > -64 && x < 24 && z < -28;
        const sy = inBhSightline ? 0.52 + h3 * 0.42 : 0.72 + h3 * 1.35;
        const sxz = 0.82 + h1 * 0.78;
        const groundY = getMinGroundHeight(x, z, sxz * 1.5);
        monolithSpecs.push({
          x,
          y: groundY - 1.85,
          z,
          sx: sxz,
          sy,
          sz: sxz * (0.84 + h2 * 0.32),
          rx: (h1 - 0.5) * 0.12,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.12
        });
      }
    }
    const { group: monolithsGroup } = buildMultiVariantInstancedGroup(
      'VolcanicObsidianMonoliths',
      monolithVariants,
      this.magmaticObsidianMaterial,
      monolithSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(monolithsGroup);

    // 2. Grounded Jagged Basalt Canyon Spires (4 geometry variants, framing wide left/right without blocking BH or Stargate)
    const spireVariants = [1.9, 4.3, 7.5, 11.2].map((s) => createJaggedBasaltSpireGeometry(s));
    const spireSpecs: InstanceTransformSpec[] = [];
    const spireClusters: Array<[number, number, number, number, number]> = [
      [-46, 36, 9, 10.5, 1.0],
      [48, 34, 9, 10.5, 1.0],
      [-68, -32, 9, 11.0, 1.2],
      [58, -34, 9, 11.0, 1.2],
      [-98, -22, 10, 12.0, 1.45],
      [104, -18, 10, 12.0, 1.45],
      [-94, 72, 9, 12.0, 1.50],
      [94, 72, 9, 12.0, 1.50],
      [56, -94, 8, 13.0, 1.45],
      [-92, -84, 8, 12.0, 1.45]
    ];
    let sSeed = 0;
    for (const [cx, cz, count, spread, heightBoost] of spireClusters) {
      for (let i = 0; i < count; i++) {
        sSeed++;
        const h1 = Math.abs(Math.sin(sSeed * 37.9 + 1.3) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(sSeed * 61.3 + 2.7) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(sSeed * 83.7 + 0.9) * 31947.29) % 1.0;
        const a = h1 * Math.PI * 2.0;
        const dist = Math.pow(h2, 1.35) * spread;
        const x = cx + Math.cos(a) * dist;
        const z = cz + Math.sin(a) * dist;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.8)) continue;
        const sy = (0.78 + h3 * 1.15) * heightBoost;
        const sxz = (0.85 + h1 * 0.85) * Math.sqrt(heightBoost);
        const groundY = getMinGroundHeight(x, z, sxz * 1.5);
        spireSpecs.push({
          x,
          y: groundY - 2.15,
          z,
          sx: sxz,
          sy,
          sz: sxz * (0.86 + h2 * 0.28),
          rx: (h1 - 0.5) * 0.10,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.10
        });
      }
    }
    const { group: spiresGroup } = buildMultiVariantInstancedGroup(
      'JaggedBasaltCanyonSpires',
      spireVariants,
      this.magmaticObsidianMaterial,
      spireSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(spiresGroup);

    // 3. Shattered Obsidian Crystal Clusters (4 geometry variants)
    const crystalVariants = [1.7, 3.7, 6.9, 10.4].map((s) => createShatteredObsidianCrystalClusterGeometry(s));
    const crystalSpecs: InstanceTransformSpec[] = [];
    for (let i = 0; i < 48; i++) {
      const crater = LUNAR_CRATERS[(i * 3) % LUNAR_CRATERS.length];
      const h1 = Math.abs(Math.sin(i * 41.7 + 2.1) * 43758.54) % 1.0;
      const h2 = Math.abs(Math.sin(i * 67.3 + 5.3) * 19341.12) % 1.0;
      const h3 = Math.abs(Math.sin(i * 29.9 + 1.7) * 31947.29) % 1.0;
      const angle = (Math.floor(i / 3) * 2.1 + h1 * 0.55) % (Math.PI * 2);
      const dist = crater.radius * (0.94 + h2 * 0.24);
      let x = crater.x + Math.cos(angle) * dist;
      let z = crater.z + Math.sin(angle) * dist;
      // Keep the Spawn-to-Stargate sightline & all walkways/decks free of obstructing shards
      if (x > -13 && x < 8 && z > -20 && z < 16) {
        x -= 15;
      }
      if (isInsideWalkwayOrDeckCorridor(x, z, 3.5)) continue;
      const sy = 0.72 + h3 * 1.25;
      const sxz = 0.78 + h1 * 0.82;
      const gy = getMinGroundHeight(x, z, sxz * 1.2);
      crystalSpecs.push({
        x,
        y: gy - 1.15,
        z,
        sx: sxz,
        sy,
        sz: sxz * (0.85 + h2 * 0.30),
        rx: (h1 - 0.5) * 0.14,
        ry: h2 * Math.PI * 2.0,
        rz: (h3 - 0.5) * 0.14
      });
    }
    const { group: crystalsGroup } = buildMultiVariantInstancedGroup(
      'ShatteredObsidianCrystals',
      crystalVariants,
      this.magmaticObsidianMaterial,
      crystalSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scene.add(crystalsGroup);

    // Subtle localized bounce lights from glowing fissures onto surrounding talus gravel
    const fissureLightCoords: Array<[number, number, string]> = [
      [-26, -12, '#38bdf8'],
      [28, -14, '#ff8c3a'],
      [-32, -44, '#ff8c3a']
    ];
    for (const [fx, fz, fCol] of fissureLightCoords) {
      const fLight = new THREE.PointLight(fCol, 1.6, 18, 1.6);
      fLight.position.set(fx, getCosmicBlackHoleHeight(fx, fz) + 1.8, fz);
      this.scene.add(fLight);
    }

    // 4. Ground Scatter & Grounding Debris (`CosmicGroundScatter`)
    this.buildCosmicGroundScatter(granitePbr);
  }

export function buildCosmicGroundScatter(this: CosmicBlackHoleScene, granitePbr: PbrTextureSet): void {
    const scatterMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        color: 0xa8b2c4,
        map: this.basaltPbrSet ? this.basaltPbrSet.map : granitePbr.map,
        normalMap: this.basaltPbrSet ? this.basaltPbrSet.normalMap : granitePbr.normalMap,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughnessMap: this.basaltPbrSet ? this.basaltPbrSet.roughnessMap : granitePbr.roughnessMap,
        aoMap: this.basaltPbrSet ? this.basaltPbrSet.aoMap : granitePbr.aoMap,
        aoMapIntensity: 0.72,
        roughness: 0.92,
        metalness: 0.04,
        envMapIntensity: 0.36
      }),
      {
        macroScale: 0.24,
        mossHeight: 0.0,
        mossColor: '#60687c',
        dampRoughness: 0.92,
        dirtTint: '#42495a'
      }
    );

    const scatterGeos = [1.1, 3.3, 6.5, 9.8].map((s) => createCosmicScatterGeo(s));
    const scatterSpecs: InstanceTransformSpec[] = [];

    const addScatterCluster = (cx: number, cz: number, count: number, minR: number, maxR: number, minScale: number, maxScale: number, seedOffset: number) => {
      for (let i = 0; i < count; i++) {
        const idx = seedOffset + i;
        const h1 = Math.abs(Math.sin(idx * 17.31 + 0.9) * 43758.54) % 1.0;
        const h2 = Math.abs(Math.sin(idx * 53.17 + 2.3) * 19341.12) % 1.0;
        const h3 = Math.abs(Math.sin(idx * 89.43 + 4.1) * 28471.63) % 1.0;
        const ang = (i / count) * Math.PI * 2 + (h1 - 0.5) * 0.45;
        const rad = minR + Math.pow(h2, 1.35) * (maxR - minR);
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        if (isInsideWalkwayOrDeckCorridor(x, z, 3.05)) continue;
        const sc = minScale + h3 * (maxScale - minScale);
        const gy = getMinGroundHeight(x, z, sc * 0.55);
        scatterSpecs.push({
          x,
          y: gy - sc * 0.14,
          z,
          sx: sc * (0.85 + h1 * 0.55),
          sy: sc * (0.50 + h2 * 0.60),
          sz: sc * (0.82 + h3 * 0.52),
          rx: (h1 - 0.5) * 0.36,
          ry: h2 * Math.PI * 2.0,
          rz: (h3 - 0.5) * 0.36
        });
      }
    };

    // Dense talus & gravel skirts grounding every hero landmark, test anchor, outer rig, terrace, and arch buttress
    const groundingAnchors: Array<[number, number, number, number, number]> = [
      [-4, -16, 22, 6.2, 12.2],   // Legacy Stargate test anchor coverage
      [1.5, -17.5, 28, 7.6, 13.8], // QuantumStargatePortal plinth skirt
      [24, 14, 28, 7.2, 12.2],
      [34, 24, 22, 6.2, 11.5],
      [14.2, 6.6, 12, 0.12, 1.25], // Rover safe flank outside catwalk buffer
      [-13.0, 9.8, 16, 0.15, 0.85], // ExplorerFlag talus skirt outside walkway & spur buffer, within 3.75m of (-10, 11)
      [-15.5, 23.5, 22, 8.8, 12.6], // Outside SpawnObservationDeck exclusion
      [-46, -24, 28, 7.2, 14.2],
      // Outer plains rigs & stepped bay terraces (NE, SE, SW, NW, East)
      [54, -40, 26, 8.2, 14.5],
      [58, 56, 26, 8.0, 14.2],
      [-56, 54, 26, 8.0, 14.2],
      [-68, -48, 24, 8.2, 14.2],
      [62, -6, 24, 7.2, 13.0],
      [-48 - Math.cos(0.42) * 26.8, -68 + Math.sin(0.42) * 26.8, 28, 3.8, 12.2],
      [-48 + Math.cos(0.42) * 26.8, -68 - Math.sin(0.42) * 26.8, 28, 3.8, 12.2],
      [-98 - Math.cos(0.56) * 21.0, -58 + Math.sin(0.56) * 21.0, 22, 3.8, 11.2],
      [-98 + Math.cos(0.56) * 21.0, -58 - Math.sin(0.56) * 21.0, 22, 3.8, 11.2],
      [64 - Math.cos(-0.52) * 17.5, -76 + Math.sin(-0.52) * 17.5, 20, 3.4, 10.0],
      [64 + Math.cos(-0.52) * 17.5, -76 - Math.sin(-0.52) * 17.5, 20, 3.4, 10.0],
      [96 - Math.cos(-0.78) * 13.4, -50 + Math.sin(-0.78) * 13.4, 18, 3.0, 9.0],
      [96 + Math.cos(-0.78) * 13.4, -50 - Math.sin(-0.78) * 13.4, 18, 3.0, 9.0],
      [-96 - Math.cos(-0.35) * 17.2, 54 + Math.sin(-0.35) * 17.2, 18, 3.0, 9.5],
      [-96 + Math.cos(-0.35) * 17.2, 54 - Math.sin(-0.35) * 17.2, 18, 3.0, 9.5],
      [102 - Math.cos(0.68) * 12.4, 58 + Math.sin(0.68) * 12.4, 18, 3.0, 9.0],
      [102 + Math.cos(0.68) * 12.4, 58 - Math.sin(0.68) * 12.4, 18, 3.0, 9.0],
      [-148 - Math.cos(1.32) * 20.1, 14 + Math.sin(1.32) * 20.1, 18, 3.5, 10.5],
      [-148 + Math.cos(1.32) * 20.1, 14 - Math.sin(1.32) * 20.1, 18, 3.5, 10.5]
    ];
    groundingAnchors.forEach(([gx, gz, cnt, rMin, rMax], idx) => {
      addScatterCluster(gx, gz, cnt, rMin, rMax, 0.28, 1.25, 1000 + idx * 50);
    });

    // Talus aprons & East/NE/SE/NW/W/SW crater-rim boulder clusters (preserving NNI < 0.85 clustering)
    const riftClusters: Array<[number, number]> = [
      [-13, -12],
      [9, -24],
      [-19, -36],
      [-28, -56],
      [22, -8],
      [-26, -14],
      [16, 30],
      [-24, 28],
      [-30, 8],
      [36, -6],
      [-26, -12],
      [28, -14],
      [-32, -44],
      [34, -46],
      [-58, -32],
      [56, -34],
      [-46, 36],
      [48, 34],
      // East & SE cratered plains boulder clusters
      [58, 12],
      [74, 54],
      [48, 86],
      [72, 24],
      // NE cratered plains boulder clusters
      [42, -40],
      [66, -24],
      [78, -54],
      // NW cratered plains boulder clusters
      [-56, -42],
      [-76, -30],
      [-86, -68],
      // W cratered plains boulder clusters
      [-62, -6],
      [-82, 8],
      [-94, -18],
      // SW cratered plains boulder clusters
      [-42, 48],
      [-64, 38],
      [-76, 72]
    ];
    riftClusters.forEach(([rx, rz], idx) => {
      addScatterCluster(rx, rz, 24, 0.55, 6.2, 0.24, 1.08, 2200 + idx * 70);
    });

    const { group: scatterGroup, meshes, baseCounts } = buildMultiVariantInstancedGroup(
      'CosmicGroundScatter',
      scatterGeos,
      scatterMat,
      scatterSpecs,
      { castShadow: true, receiveShadow: true }
    );
    this.scatterMeshes = meshes;
    this.scatterBaseCounts = baseCounts;
    this.scene.add(scatterGroup);
  }

export function buildSpawnDeckAndWalkways(this: CosmicBlackHoleScene): void {
    const titaniumTexProps = this.titaniumPbrSet
      ? {
          map: this.titaniumPbrSet.map,
          normalMap: this.titaniumPbrSet.normalMap,
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughnessMap: this.titaniumPbrSet.roughnessMap,
          aoMap: this.titaniumPbrSet.aoMap,
          aoMapIntensity: 0.75
        }
      : {};

    const deckAlloyMat = new THREE.MeshStandardMaterial({
      color: 0x3a4353,
      roughness: 0.44,
      metalness: 0.78,
      envMapIntensity: 0.95,
      ...titaniumTexProps
    });
    const gratingMat = new THREE.MeshStandardMaterial({
      color: 0x2d3442,
      roughness: 0.52,
      metalness: 0.68,
      envMapIntensity: 0.80,
      ...titaniumTexProps
    });
    // Lift crushed shadows on foreground Starbridge & Gantry steel with warm accretion rim + cool portal specular fill
    const injectBrushedMetalRim = (mat: THREE.MeshStandardMaterial, suffix: string) => {
      mat.customProgramCacheKey = () => `cosmic-titanium-rim-${suffix}-v1`;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vMetalWPos;
            varying vec3 vMetalWNorm;`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            vec4 mWPos = vec4( transformed, 1.0 );
            vec3 mWNorm = objectNormal;
            #ifdef USE_INSTANCING
              mWPos = instanceMatrix * mWPos;
              mWNorm = mat3( instanceMatrix ) * mWNorm;
            #endif
            mWPos = modelMatrix * mWPos;
            vMetalWPos = mWPos.xyz;
            vMetalWNorm = normalize( mat3( modelMatrix ) * mWNorm );`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vMetalWPos;
            varying vec3 vMetalWNorm;`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            vec3 mN = normalize( vMetalWNorm );
            vec3 mV = normalize( cameraPosition - vMetalWPos );
            float mFres = pow( max( 1.0 - max( dot( mN, mV ), 0.0 ), 0.0001 ), 3.0 );
            float upBevel = smoothstep( 0.1, 0.9, mN.y );
            vec3 warmRim = vec3( 0.22, 0.095, 0.032 ) * ( 0.08 + 0.92 * mFres ) * ( 0.25 + 0.75 * upBevel );
            vec3 coolFill = vec3( 0.030, 0.068, 0.125 ) * ( 0.12 + 0.88 * mFres );
            totalEmissiveRadiance += warmRim + coolFill;`
          );
      };
    };
    injectBrushedMetalRim(deckAlloyMat, 'alloy');
    injectBrushedMetalRim(gratingMat, 'grating');
    const conduitArmorMat = new THREE.MeshStandardMaterial({
      color: 0x454f63,
      roughness: 0.56,
      metalness: 0.58,
      envMapIntensity: 0.65
    });
    const deckTrimGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.95,
      roughness: 0.24
    });
    const gantryAmberMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 1.05,
      roughness: 0.24
    });

    const deckGroup = new THREE.Group();
    deckGroup.name = 'SpawnObservationDeck';
    const sx = -15.5;
    const sz = 23.5;
    const sy = getCosmicBlackHoleHeight(sx, sz);
    deckGroup.position.set(sx, sy, sz);
    deckGroup.rotation.y = 0.08;

    // Stepped octagonal foundation skirt + widened Starbridge forecourt apron embedded deep into lunar regolith
    const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 2.6, 8), deckAlloyMat);
    baseSkirt.position.set(0, -0.82, 0);
    baseSkirt.castShadow = true;
    baseSkirt.receiveShadow = true;
    deckGroup.add(baseSkirt);

    const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 4.55, 0.24, 8), gratingMat);
    upperDeck.position.set(0, 0.46, 0);
    upperDeck.castShadow = true;
    upperDeck.receiveShadow = true;
    deckGroup.add(upperDeck);

    // Widened Starbridge Forecourt Apron bridging Spawn Deck smoothly into both walkways (no split gap!)
    const forecourtParts: THREE.BufferGeometry[] = [];
    const forecourtTrimCyan: THREE.BufferGeometry[] = [];
    const forecourtTrimAmber: THREE.BufferGeometry[] = [];

    const forePlinth = new THREE.BoxGeometry(6.8, 2.2, 5.4);
    forePlinth.translate(0, -0.62, -4.6);
    forecourtParts.push(forePlinth);

    const foreDeck = new THREE.BoxGeometry(6.4, 0.22, 5.2);
    foreDeck.translate(0, 0.46, -4.6);
    forecourtParts.push(foreDeck);

    for (const side of [-1, 1]) {
      // Chamfered side armor curbs + recessed cyan emissive guide channels
      const sideCurb = new THREE.BoxGeometry(0.32, 0.24, 5.3);
      sideCurb.translate(side * 3.15, 0.58, -4.6);
      forecourtParts.push(sideCurb);

      const curbGlow = new THREE.BoxGeometry(0.08, 0.06, 4.8);
      curbGlow.translate(side * 2.98, 0.62, -4.6);
      forecourtTrimCyan.push(curbGlow);

      // Armored power conduits + cryo crates flanking the forecourt
      const conduitPipe = new THREE.CylinderGeometry(0.11, 0.11, 5.2, 8);
      conduitPipe.rotateX(Math.PI / 2);
      conduitPipe.translate(side * 2.55, 0.62, -4.5);
      forecourtParts.push(conduitPipe);

      const crate = new THREE.BoxGeometry(0.96, 0.64, 0.72);
      crate.rotateY(side * 0.22);
      crate.translate(side * 2.35, 0.88, -2.55);
      forecourtParts.push(crate);

      const crateBeacon = new THREE.BoxGeometry(0.42, 0.06, 0.08);
      crateBeacon.rotateY(side * 0.22);
      crateBeacon.translate(side * 2.35, 1.12, -2.18);
      forecourtTrimAmber.push(crateBeacon);
    }

    const forecourtMesh = new THREE.Mesh(mergePartsNormalized(forecourtParts, 0.45), deckAlloyMat);
    forecourtMesh.name = 'SpawnStarbridgeForecourt';
    forecourtMesh.castShadow = true;
    forecourtMesh.receiveShadow = true;
    deckGroup.add(forecourtMesh);

    const forecourtCyanMesh = new THREE.Mesh(mergePartsNormalized(forecourtTrimCyan), deckTrimGlowMat);
    deckGroup.add(forecourtCyanMesh);

    const forecourtAmberMesh = new THREE.Mesh(mergePartsNormalized(forecourtTrimAmber), gantryAmberMat);
    deckGroup.add(forecourtAmberMesh);

    // Rear-only safety perimeter stanchions (forward -Z vista completely open — zero bottom-edge horizontal railing!)
    const railParts: THREE.BufferGeometry[] = [];
    const postAngles = [0.28, 0.72, 1.16, 1.60, 2.04, 2.48, 2.86];
    for (let i = 0; i < postAngles.length; i++) {
      const a = postAngles[i];
      const px = Math.cos(a) * 3.85;
      const pz = Math.sin(a) * 3.85;
      const post = new THREE.CylinderGeometry(0.038, 0.048, 0.92, 6);
      post.translate(px, 1.02, pz);
      railParts.push(post);
    }
    const barArcs: Array<[number, number]> = [
      [0.28, 2.86]
    ];
    for (const [aStart, aEnd] of barArcs) {
      const steps = 10;
      for (let s = 0; s < steps; s++) {
        const a0 = aStart + (aEnd - aStart) * (s / steps);
        const a1 = aStart + (aEnd - aStart) * ((s + 1) / steps);
        const p0 = new THREE.Vector3(Math.cos(a0) * 3.85, 1.44, Math.sin(a0) * 3.85);
        const p1 = new THREE.Vector3(Math.cos(a1) * 3.85, 1.44, Math.sin(a1) * 3.85);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const segLen = p0.distanceTo(p1);
        const bar = new THREE.CylinderGeometry(0.030, 0.030, segLen + 0.03, 6);
        bar.rotateX(Math.PI / 2);
        bar.rotateY(Math.atan2(p1.x - p0.x, p1.z - p0.z));
        bar.translate(mid.x, mid.y, mid.z);
        railParts.push(bar);
      }
    }
    const mergedRails = mergePartsNormalized(railParts, 0.4);
    const railsMesh = new THREE.Mesh(mergedRails, gratingMat);
    railsMesh.castShadow = true;
    deckGroup.add(railsMesh);

    // Overhead Sci-Fi Observatory Gantry Arch with recessed armored light housings & crisp brushed steel speculars
    const gantryFrameParts: THREE.BufferGeometry[] = [];
    const gantryCyanParts: THREE.BufferGeometry[] = [];
    const gantryAmberParts: THREE.BufferGeometry[] = [];
    const gz = -4.65;

    for (const side of [-1, 1]) {
      const footing = new THREE.CylinderGeometry(0.62, 0.86, 2.2, 6);
      footing.translate(side * 4.05, -0.45, gz);
      gantryFrameParts.push(footing);

      const pylon = new THREE.BoxGeometry(0.46, 5.05, 0.60);
      pylon.rotateZ(side * 0.14);
      pylon.translate(side * 3.72, 2.65, gz);
      gantryFrameParts.push(pylon);

      // Ribbed structural flanges on pylon faces
      for (let ri = 0; ri < 4; ri++) {
        const rib = new THREE.BoxGeometry(0.56, 0.14, 0.72);
        rib.rotateZ(side * 0.14);
        rib.translate(side * (3.72 - (ri - 1.5) * 0.12 * 0.14), 1.1 + ri * 1.05, gz);
        gantryFrameParts.push(rib);
      }

      const brace = new THREE.BoxGeometry(0.24, 2.65, 0.26);
      brace.rotateX(-0.56);
      brace.translate(side * 3.72, 1.45, gz + 0.95);
      gantryFrameParts.push(brace);

      const haunch = new THREE.BoxGeometry(1.65, 0.36, 0.52);
      haunch.rotateZ(side * 0.42);
      haunch.translate(side * 2.88, 4.78, gz);
      gantryFrameParts.push(haunch);

      // Recessed armored light channel housing (dark frame collar + louver bars + recessed cyan optic lens)
      const lightCowl = new THREE.BoxGeometry(0.24, 2.20, 0.26);
      lightCowl.rotateZ(side * 0.14);
      lightCowl.translate(side * 3.44, 2.45, gz + 0.14);
      gantryFrameParts.push(lightCowl);

      for (let li = -2; li <= 2; li++) {
        const louver = new THREE.BoxGeometry(0.26, 0.06, 0.28);
        louver.rotateZ(side * 0.14);
        louver.translate(side * (3.44 - li * 0.055), 2.45 + li * 0.40, gz + 0.16);
        gantryFrameParts.push(louver);
      }

      const pylonLens = new THREE.BoxGeometry(0.06, 1.98, 0.12);
      pylonLens.rotateZ(side * 0.14);
      pylonLens.translate(side * 3.40, 2.45, gz + 0.18);
      gantryCyanParts.push(pylonLens);

      // Recessed shoulder flood housing + amber beacon lens
      const shoulderCowl = new THREE.BoxGeometry(0.36, 0.22, 0.34);
      shoulderCowl.translate(side * 3.38, 5.02, gz + 0.22);
      gantryFrameParts.push(shoulderCowl);

      const shoulderAmber = new THREE.BoxGeometry(0.20, 0.10, 0.14);
      shoulderAmber.translate(side * 3.38, 5.02, gz + 0.30);
      gantryAmberParts.push(shoulderAmber);
    }

    const topBeam = new THREE.BoxGeometry(6.8, 0.36, 0.66);
    topBeam.translate(0, 5.18, gz);
    gantryFrameParts.push(topBeam);

    const subCanopy = new THREE.BoxGeometry(5.6, 0.18, 0.88);
    subCanopy.translate(0, 4.92, gz + 0.10);
    gantryFrameParts.push(subCanopy);

    // Recessed underside floodlight pods with protective cowls
    for (let bi = -2; bi <= 2; bi++) {
      const bx = bi * 1.15;
      const pod = new THREE.BoxGeometry(0.46, 0.20, 0.42);
      pod.translate(bx, 4.76, gz + 0.18);
      gantryFrameParts.push(pod);

      const beacon = new THREE.BoxGeometry(0.26, 0.05, 0.14);
      beacon.translate(bx, 4.65, gz + 0.20);
      if (Math.abs(bi) === 1) gantryAmberParts.push(beacon);
      else gantryCyanParts.push(beacon);
    }

    const gantryMesh = new THREE.Mesh(mergePartsNormalized(gantryFrameParts, 0.45), deckAlloyMat);
    gantryMesh.name = 'SpawnObservatoryGantry';
    gantryMesh.castShadow = true;
    gantryMesh.receiveShadow = true;
    deckGroup.add(gantryMesh);

    const gantryCyanMesh = new THREE.Mesh(mergePartsNormalized(gantryCyanParts), deckTrimGlowMat);
    deckGroup.add(gantryCyanMesh);

    const gantryAmberMesh = new THREE.Mesh(mergePartsNormalized(gantryAmberParts), gantryAmberMat);
    deckGroup.add(gantryAmberMesh);

    // Warm accretion bounce + cool portal fill lights lifting gantry steel & forecourt bevels cleanly
    const gantryWarmBounce = new THREE.PointLight('#ff9e44', 2.2, 24, 1.4);
    gantryWarmBounce.position.set(-2.6, 3.6, -1.2);
    deckGroup.add(gantryWarmBounce);

    const gantryCyanFill = new THREE.PointLight('#38bdf8', 1.8, 22, 1.45);
    gantryCyanFill.position.set(2.8, 3.4, -2.0);
    deckGroup.add(gantryCyanFill);

    // Telemetry console pod positioned cleanly off the center path

    const consolePod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.96, 0.42), deckAlloyMat);
    consolePod.position.set(-2.75, 0.96, 1.35);
    consolePod.rotation.y = 2.15;
    consolePod.castShadow = true;
    deckGroup.add(consolePod);

    const consoleFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: new THREE.Color('#075985'),
      emissiveIntensity: 0.45,
      roughness: 0.25
    });
    const consoleFace = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.24, 0.05), consoleFaceMat);
    consoleFace.position.set(-2.62, 1.34, 1.24);
    consoleFace.rotation.set(-0.45, 2.15, 0);
    deckGroup.add(consoleFace);

    const deckPoolLight = new THREE.PointLight('#38bdf8', 1.4, 14, 1.6);
    deckPoolLight.position.set(0, 2.2, -3.2);
    deckGroup.add(deckPoolLight);

    this.scene.add(deckGroup);

    // Grounded Hexagonal Walkway Junction Pad at (-7.2, 6.2) where the Outpost bridge branches cleanly forward of Spawn
    const jx = -7.2;
    const jz = 6.2;
    const jy = getMinGroundHeight(jx, jz, 2.2);
    const juncBase = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.95, 1.6, 6), deckAlloyMat);
    juncBase.name = 'WalkwayJunctionPlinth';
    juncBase.position.set(jx, jy - 0.35, jz);
    juncBase.castShadow = true;
    juncBase.receiveShadow = true;
    this.scene.add(juncBase);

    // Modular grated walkway segments with grounded foundation sleeper plinths + regolith drift curbs
    const plateSpecs: Array<{ x: number; y: number; z: number; yaw: number; sx: number; sz: number }> = [];
    const pierSpecs: Array<{ x: number; topY: number; groundY: number; z: number; yaw: number }> = [];
    const plinthParts: THREE.BufferGeometry[] = [];
    const addWalkwayRun = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      count: number,
      width: number,
      length: number,
      elevated = false
    ) => {
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const startBridgeY = getCosmicBlackHoleHeight(x0, z0) + 0.46;
      const endBridgeY = getCosmicBlackHoleHeight(x1, z1) + 0.56;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        const groundY = getCosmicBlackHoleHeight(px, pz);
        const minG = getMinGroundHeight(px, pz, width * 0.55);
        const deckY = elevated
          ? Math.max(groundY + 0.62, startBridgeY + (endBridgeY - startBridgeY) * t + 0.28)
          : Math.max(groundY + 0.22, startBridgeY + (endBridgeY - startBridgeY) * t - 0.22);
        plateSpecs.push({
          x: px,
          y: deckY,
          z: pz,
          yaw,
          sx: width,
          sz: length
        });

        if (!elevated) {
          // Grounded concrete/alloy sleeper plinth extending well below terrain so dunes never clip or hover
          const skirtBottom = minG - 0.55;
          const skirtH = Math.max(0.70, deckY - 0.08 - skirtBottom);
          const sleeper = new THREE.BoxGeometry(width + 0.34, skirtH, length + 0.06);
          sleeper.translate(0, skirtBottom + skirtH * 0.5, 0);
          sleeper.rotateY(yaw);
          sleeper.translate(px, 0, pz);
          plinthParts.push(sleeper);

          for (const side of [-1, 1]) {
            const curb = new THREE.BoxGeometry(0.14, 0.16, length + 0.08);
            curb.translate(side * (width * 0.5 + 0.05), deckY + 0.08, 0);
            curb.rotateY(yaw);
            curb.translate(px, 0, pz);
            plinthParts.push(curb);
          }
        } else if (i % 2 === 0 || i === 0 || i === count - 1) {
          pierSpecs.push({ x: px, topY: deckY - 0.12, groundY: minG, z: pz, yaw });
        }
      }
    };

    // Widened main entry starbridge: Spawn Forecourt (-15.2, 20.5) -> Flag Spur (-10.2, 12.2) -> Junction (-7.2, 6.2) -> Stargate (0.2, -9.2)
    addWalkwayRun(-15.2, 20.5, -10.2, 12.2, 5, 3.05, 1.88, false);
    addWalkwayRun(-10.2, 12.2, -7.2, 6.2, 4, 2.95, 1.84, false);
    addWalkwayRun(-7.2, 6.2, 0.2, -9.2, 10, 2.85, 1.86, false);
    // Outpost Dome Catwalk Bridge starting from Junction Pad (-7.2, 6.2) -> Outpost airlock deck (18.6, 16.4)
    addWalkwayRun(-7.2, 6.2, 18.6, 16.4, 14, 1.85, 2.12, true);
    // Observatory Causeway: connected ALL THE WAY into AstronomicalObservatory terrace (-41.5, -19.5) on grounded piers (no dead-end!)
    addWalkwayRun(-17.8, 19.0, -41.5, -19.5, 17, 2.05, 2.35, true);

    const plateGeo = new THREE.BoxGeometry(1.0, 0.22, 1.0);
    const walkwayInst = new THREE.InstancedMesh(plateGeo, gratingMat, plateSpecs.length);
    walkwayInst.name = 'LunarModularWalkways';
    walkwayInst.castShadow = true;
    walkwayInst.receiveShadow = true;
    plateSpecs.forEach((p, idx) => {
      this.scratchPos.set(p.x, p.y, p.z);
      this.scratchEuler.set(0, p.yaw, 0);
      this.scratchQuat.setFromEuler(this.scratchEuler);
      this.scratchScale.set(p.sx, 1.0, p.sz);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      walkwayInst.setMatrixAt(idx, this.scratchMat4);
    });
    walkwayInst.instanceMatrix.needsUpdate = true;
    this.scene.add(walkwayInst);

    if (plinthParts.length > 0) {
      const mergedPlinths = mergePartsNormalized(plinthParts, 0.45);
      const plinthsMesh = new THREE.Mesh(mergedPlinths, deckAlloyMat);
      plinthsMesh.name = 'LunarWalkwayFoundationSkirts';
      plinthsMesh.castShadow = true;
      plinthsMesh.receiveShadow = true;
      this.scene.add(plinthsMesh);
    }

    // Structural titanium support piers & crossbeam brackets elevating the right-hand dome catwalk above dunes
    if (pierSpecs.length > 0) {
      const pierParts: THREE.BufferGeometry[] = [];
      for (const pier of pierSpecs) {
        const pierBottom = pier.groundY - 1.2;
        const pierHeight = Math.max(1.4, pier.topY - pierBottom);
        const centerY = pierBottom + pierHeight * 0.5;
        for (const side of [-0.62, 0.62]) {
          const leg = new THREE.CylinderGeometry(0.11, 0.16, pierHeight, 8);
          leg.translate(side, centerY, 0);
          leg.rotateY(pier.yaw);
          leg.translate(pier.x, 0, pier.z);
          pierParts.push(leg);

          const foot = new THREE.CylinderGeometry(0.28, 0.42, 0.36, 8);
          foot.translate(side, pier.groundY - 0.04, 0);
          foot.rotateY(pier.yaw);
          foot.translate(pier.x, 0, pier.z);
          pierParts.push(foot);
        }
        const crossbeam = new THREE.BoxGeometry(1.66, 0.18, 0.24);
        crossbeam.translate(0, pier.topY - 0.06, 0);
        crossbeam.rotateY(pier.yaw);
        crossbeam.translate(pier.x, 0, pier.z);
        pierParts.push(crossbeam);

        for (const side of [-0.76, 0.76]) {
          const curb = new THREE.BoxGeometry(0.08, 0.22, 3.6);
          curb.translate(side, pier.topY + 0.22, 0);
          curb.rotateY(pier.yaw);
          curb.translate(pier.x, 0, pier.z);
          pierParts.push(curb);
        }
      }
      const mergedPiers = mergePartsNormalized(pierParts, 0.45);
      const piersMesh = new THREE.Mesh(mergedPiers, deckAlloyMat);
      piersMesh.name = 'ElevatedCatwalkPiers';
      piersMesh.castShadow = true;
      piersMesh.receiveShadow = true;
      this.scene.add(piersMesh);
    }

    // Terrain-hugging armored power-conduit runs + illuminated energy spines connecting all 4 outer plains rigs
    const sampleTerrainPath = (anchors: Array<[number, number]>, stepSize = 4.0, yOffset = 0.16): THREE.Vector3[] => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < anchors.length - 1; i++) {
        const [ax, az] = anchors[i];
        const [bx, bz] = anchors[i + 1];
        const dist = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(2, Math.ceil(dist / stepSize));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          pts.push(new THREE.Vector3(x, getCosmicBlackHoleHeight(x, z) + yOffset, z));
        }
      }
      const [lx, lz] = anchors[anchors.length - 1];
      pts.push(new THREE.Vector3(lx, getCosmicBlackHoleHeight(lx, lz) + yOffset, lz));
      return pts;
    };

    const conduitPathAnchors: Array<Array<[number, number]>> = [
      [[-13.2, 20.5], [-9.2, 11.5], [-7.2, 6.2], [-1.0, -5.5], [1.0, -11.5]],
      [[-7.2, 6.2], [4.0, 10.5], [14.5, 14.5], [19.8, 16.2]],
      // East & NE cratered plains conduit network (Outpost -> East Depot -> NE Extractor Rig)
      [[29.0, 12.0], [44.0, 2.0], [62.0, -6.0]],
      [[62.0, -6.0], [58.0, -24.0], [54.0, -40.0], [74.0, -54.0]],
      [[26.0, 8.0], [40.0, -14.0], [54.0, -40.0]],
      // SE cratered plains conduit network (Landing Pad -> SE Cargo & Seismic Staging Pad)
      [[34.0, 24.0], [46.0, 40.0], [58.0, 56.0]],
      // NW cratered plains conduit network (including Observatory -> NW Ruin Dock)
      [[-4.0, -22.0], [-28.0, -38.0], [-48.0, -52.0], [-68.0, -48.0], [-82.0, -24.0]],
      [[-46.0, -24.0], [-58.0, -36.0], [-68.0, -48.0]],
      // W cratered plains conduit network
      [[-48.0, -22.0], [-66.0, -10.0], [-86.0, 4.0], [-104.0, 12.0]],
      // SW cratered plains conduit network (Spawn -> SW Relay Sub-Station -> West)
      [[-19.0, 26.0], [-38.0, 40.0], [-56.0, 54.0], [-72.0, 60.0]],
      [[-86.0, 4.0], [-74.0, 34.0], [-56.0, 54.0]]
    ];
    const conduitRuns = conduitPathAnchors.map((a) => sampleTerrainPath(a, 3.8, 0.16));
    const conduitGeos = conduitRuns.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(16, pts.length * 2), 0.18, 7, false));
    const mergedConduits = mergePartsNormalized(conduitGeos, 0.5);
    const conduitMesh = new THREE.Mesh(mergedConduits, conduitArmorMat);
    conduitMesh.name = 'LunarPowerConduits';
    conduitMesh.castShadow = true;
    conduitMesh.receiveShadow = true;
    this.scene.add(conduitMesh);

    // Illuminated cyan energy spine along the top of power conduits so network reads crisply in topdown & mid-vista
    const glowRuns = conduitPathAnchors.map((a) => sampleTerrainPath(a, 3.8, 0.30));
    const glowGeos = glowRuns.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(16, pts.length * 2), 0.055, 5, false));
    const mergedGlowSpines = mergePartsNormalized(glowGeos, 0.5);
    const glowSpineMesh = new THREE.Mesh(mergedGlowSpines, deckTrimGlowMat);
    glowSpineMesh.name = 'LunarConduitGlowSpines';
    this.scene.add(glowSpineMesh);
  }
