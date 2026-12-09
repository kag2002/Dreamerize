import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SpaceConfig } from '../../../../../shared/types/space';
import { createCypressMaterial } from '../../../shaders/cypressShader';
import {
  FlameTongueSpec,
  StarryNightScene,
  createCypressNeedleAtlasTexture,
  createVanGoghFlameTongueGeometry,
  evaluateFlameSpine,
  getStarryNightHeight,
  getStarryNightLandscapeHeight
} from '../StarryNightScene';

export function buildCypressTree(this: StarryNightScene, config?: SpaceConfig, renderer?: THREE.WebGLRenderer): void {
    const treeHeight = 24.5;
    const heroSpec: FlameTongueSpec = {
      height: treeHeight,
      baseRadius: 1.52,
      radialSegs: 26,
      heightSegs: 60,
      sCurveX: -1.35,
      sCurveZ: 0.62,
      sFreq: 0.95,
      sPhase: 0.35,
      tipWhipX: 0.85,
      tipWhipZ: -0.40,
      ribCount: 5,
      ribDepth: 0.30,
      twistTurns: 5.0,
      bellyScale: 1.34
    };
    const cypressGeo = createVanGoghFlameTongueGeometry(heroSpec);

    const windSpeed = config?.wind?.speed ?? 1.5;
    const sway = config?.wind?.swayIntensity ?? 0.4;

    this.cypressMaterial = createCypressMaterial({
      treeHeight,
      windStrength: sway * (windSpeed / 1.5),
      windDirection: [0.85, 0.35],
      baseColor: '#060d0a',
      midColor: '#152f1b',
      rimColor: '#3668a6'
    });
    this.cypressWindStrength.value = sway * (windSpeed / 1.5);

    const cypressMesh = new THREE.Mesh(cypressGeo, this.cypressMaterial);
    cypressMesh.name = 'MonumentalCypressTree';
    cypressMesh.castShadow = true;

    const treeX = -19.0;
    const treeZ = -14.5;
    const groundY = getStarryNightLandscapeHeight(treeX, treeZ);
    cypressMesh.position.set(treeX, groundY - 0.25, treeZ);

    // 6 asymmetric Van Gogh flame tongues forming the iconic undulating silhouette
    const heroTongues: Array<{ name: string; spec: FlameTongueSpec }> = [
      {
        name: 'CypressTongue_1',
        spec: {
          height: 17.8,
          baseRadius: 0.96,
          radialSegs: 18,
          heightSegs: 36,
          baseOffsetX: -1.65,
          baseOffsetZ: 0.40,
          bellyOutX: -0.78,
          sCurveX: 0.52,
          sCurveZ: -0.32,
          sFreq: 0.95,
          sPhase: 1.2,
          tipWhipX: -0.45,
          ribDepth: 0.28,
          bellyScale: 1.32
        }
      },
      {
        name: 'CypressTongue_2',
        spec: {
          height: 13.8,
          baseRadius: 1.02,
          radialSegs: 18,
          heightSegs: 32,
          baseOffsetX: 1.85,
          baseOffsetZ: 0.55,
          bellyOutX: 1.55,
          bellyOutZ: 0.25,
          sCurveX: -0.52,
          sCurveZ: 0.32,
          sFreq: 0.95,
          sPhase: 2.3,
          tipWhipX: -0.25,
          ribDepth: 0.28,
          bellyScale: 1.30
        }
      },
      {
        name: 'CypressTongue_3',
        spec: {
          height: 9.2,
          baseRadius: 0.86,
          radialSegs: 16,
          heightSegs: 24,
          baseOffsetX: 2.55,
          baseOffsetZ: -0.20,
          bellyOutX: 1.05,
          bellyOutZ: -0.15,
          sCurveX: -0.38,
          sCurveZ: 0.28,
          sFreq: 0.95,
          sPhase: 3.7,
          ribDepth: 0.26,
          bellyScale: 1.28
        }
      },
      {
        name: 'CypressTongue_4',
        spec: {
          height: 15.6,
          baseRadius: 0.94,
          radialSegs: 16,
          heightSegs: 30,
          baseOffsetX: -1.15,
          baseOffsetZ: -1.45,
          bellyOutX: -0.45,
          bellyOutZ: -0.82,
          sCurveX: 0.65,
          sCurveZ: 0.52,
          sFreq: 0.95,
          sPhase: 4.4,
          tipWhipX: -0.35,
          bellyScale: 1.30
        }
      },
      {
        name: 'CypressTongue_5',
        spec: {
          height: 10.6,
          baseRadius: 0.88,
          radialSegs: 16,
          heightSegs: 26,
          baseOffsetX: -2.05,
          baseOffsetZ: -0.38,
          bellyOutX: -0.85,
          sCurveX: 0.55,
          sCurveZ: -0.28,
          sFreq: 0.95,
          sPhase: 5.1,
          bellyScale: 1.28
        }
      },
      {
        name: 'CypressTongue_6',
        spec: {
          height: 12.0,
          baseRadius: 0.84,
          radialSegs: 16,
          heightSegs: 26,
          baseOffsetX: 0.95,
          baseOffsetZ: -1.48,
          bellyOutX: 0.42,
          bellyOutZ: -0.82,
          sCurveX: -0.50,
          sCurveZ: 0.45,
          sFreq: 0.95,
          sPhase: 0.8,
          bellyScale: 1.28
        }
      }
    ];

    for (const ft of heroTongues) {
      const fGeo = createVanGoghFlameTongueGeometry(ft.spec);
      const fMesh = new THREE.Mesh(fGeo, this.cypressMaterial);
      fMesh.name = ft.name;
      fMesh.castShadow = true;
      cypressMesh.add(fMesh);
    }

    this.scene.add(cypressMesh);

    // Relocated western framing cypress (opens 03-entry-right-45 sightline cleanly across the stone wall!)
    const fgHeight = 16.5;
    const fgSpec: FlameTongueSpec = {
      height: fgHeight,
      baseRadius: 1.02,
      radialSegs: 20,
      heightSegs: 42,
      sCurveX: -1.05,
      sCurveZ: 0.48,
      sFreq: 0.95,
      sPhase: 0.9,
      tipWhipX: 0.58,
      tipWhipZ: -0.28,
      ribCount: 5,
      ribDepth: 0.27,
      twistTurns: 4.8,
      bellyScale: 1.34
    };
    const fgGeo = createVanGoghFlameTongueGeometry(fgSpec);
    const fgCypress = new THREE.Mesh(fgGeo, this.cypressMaterial);
    fgCypress.name = 'ForegroundCypressFrame';
    fgCypress.castShadow = true;
    const fgX = -34.5;
    const fgZ = -5.5;
    fgCypress.position.set(fgX, getStarryNightLandscapeHeight(fgX, fgZ) - 0.25, fgZ);

    const fgTongues: FlameTongueSpec[] = [
      {
        height: 12.8,
        baseRadius: 0.68,
        radialSegs: 14,
        heightSegs: 26,
        baseOffsetX: -0.92,
        baseOffsetZ: 0.34,
        bellyOutX: -0.45,
        sCurveX: 0.52,
        sCurveZ: -0.28,
        sFreq: 0.95,
        sPhase: 1.8,
        tipWhipX: -0.35,
        bellyScale: 1.32
      },
      {
        height: 9.8,
        baseRadius: 0.72,
        radialSegs: 14,
        heightSegs: 24,
        baseOffsetX: 1.02,
        baseOffsetZ: 0.36,
        bellyOutX: 0.82,
        bellyOutZ: 0.22,
        sCurveX: -0.48,
        sCurveZ: 0.24,
        sFreq: 0.95,
        sPhase: 2.9,
        bellyScale: 1.34
      },
      {
        height: 7.4,
        baseRadius: 0.62,
        radialSegs: 12,
        heightSegs: 20,
        baseOffsetX: -1.18,
        baseOffsetZ: -0.45,
        bellyOutX: -0.52,
        sCurveX: 0.44,
        sCurveZ: -0.22,
        sFreq: 0.95,
        sPhase: 4.1,
        bellyScale: 1.30
      },
      {
        height: 11.2,
        baseRadius: 0.64,
        radialSegs: 12,
        heightSegs: 22,
        baseOffsetX: 0.48,
        baseOffsetZ: -0.92,
        bellyOutX: 0.28,
        bellyOutZ: -0.52,
        sCurveX: -0.44,
        sCurveZ: 0.38,
        sFreq: 0.95,
        sPhase: 5.2,
        bellyScale: 1.30
      }
    ];
    const cypressMat = this.cypressMaterial;
    fgTongues.forEach((spec, idx) => {
      const tGeo = createVanGoghFlameTongueGeometry(spec);
      const tMesh = new THREE.Mesh(tGeo, cypressMat);
      tMesh.name = `ForegroundCypressTongue_${idx + 1}`;
      tMesh.castShadow = true;
      fgCypress.add(tMesh);
    });

    this.scene.add(fgCypress);

    // 2 slender Provençal sentinel flame cypresses + 16 outer flank & viaduct ridge cypresses
    const sentinels: Array<{
      name: string;
      x: number;
      z: number;
      h: number;
      rBot: number;
      rotY: number;
      spire: FlameTongueSpec;
      tongues: FlameTongueSpec[];
    }> = [
      {
        name: 'SentinelCypress_WestRidge',
        x: -45.0,
        z: -16.0,
        h: 15.2,
        rBot: 0.88,
        rotY: 1.2,
        spire: {
          height: 15.2,
          baseRadius: 0.88,
          radialSegs: 18,
          heightSegs: 34,
          sCurveX: -0.92,
          sCurveZ: 0.42,
          sFreq: 0.95,
          sPhase: 1.4,
          tipWhipX: 0.50,
          tipWhipZ: -0.22,
          bellyScale: 1.32
        },
        tongues: [
          {
            height: 11.6,
            baseRadius: 0.60,
            radialSegs: 12,
            heightSegs: 22,
            baseOffsetX: -0.78,
            baseOffsetZ: 0.28,
            bellyOutX: -0.40,
            sCurveX: 0.48,
            sCurveZ: -0.24,
            sFreq: 0.95,
            sPhase: 2.2,
            bellyScale: 1.32
          },
          {
            height: 8.8,
            baseRadius: 0.64,
            radialSegs: 12,
            heightSegs: 20,
            baseOffsetX: 0.86,
            baseOffsetZ: 0.30,
            bellyOutX: 0.68,
            sCurveX: -0.46,
            sCurveZ: 0.22,
            sFreq: 0.95,
            sPhase: 3.4,
            bellyScale: 1.34
          },
          {
            height: 9.8,
            baseRadius: 0.54,
            radialSegs: 12,
            heightSegs: 20,
            baseOffsetX: 0.32,
            baseOffsetZ: -0.78,
            bellyOutZ: -0.48,
            sCurveX: -0.38,
            sCurveZ: 0.32,
            sFreq: 0.95,
            sPhase: 4.8,
            bellyScale: 1.30
          }
        ]
      },
      {
        name: 'SentinelCypress_ChurchFlank',
        x: 15.2,
        z: -54.5,
        h: 14.8,
        rBot: 0.86,
        rotY: 2.9,
        spire: {
          height: 14.8,
          baseRadius: 0.86,
          radialSegs: 18,
          heightSegs: 34,
          sCurveX: -0.88,
          sCurveZ: 0.38,
          sFreq: 0.95,
          sPhase: 2.1,
          tipWhipX: 0.48,
          tipWhipZ: -0.20,
          bellyScale: 1.32
        },
        tongues: [
          {
            height: 11.2,
            baseRadius: 0.58,
            radialSegs: 12,
            heightSegs: 22,
            baseOffsetX: -0.74,
            baseOffsetZ: 0.25,
            bellyOutX: -0.38,
            sCurveX: 0.46,
            sCurveZ: -0.22,
            sFreq: 0.95,
            sPhase: 3.0,
            bellyScale: 1.32
          },
          {
            height: 8.6,
            baseRadius: 0.62,
            radialSegs: 12,
            heightSegs: 20,
            baseOffsetX: 0.82,
            baseOffsetZ: 0.26,
            bellyOutX: 0.64,
            sCurveX: -0.44,
            sCurveZ: 0.22,
            sFreq: 0.95,
            sPhase: 4.2,
            bellyScale: 1.34
          },
          {
            height: 9.4,
            baseRadius: 0.52,
            radialSegs: 12,
            heightSegs: 20,
            baseOffsetX: 0.28,
            baseOffsetZ: -0.74,
            bellyOutZ: -0.44,
            sCurveX: -0.36,
            sCurveZ: 0.30,
            sFreq: 0.95,
            sPhase: 5.5,
            bellyScale: 1.30
          }
        ]
      }
    ];
    for (const st of sentinels) {
      const sGeo = createVanGoghFlameTongueGeometry(st.spire);
      const sMesh = new THREE.Mesh(sGeo, cypressMat);
      sMesh.name = st.name;
      sMesh.castShadow = true;
      sMesh.position.set(st.x, getStarryNightLandscapeHeight(st.x, st.z) - 0.25, st.z);
      sMesh.rotation.y = st.rotY;

      st.tongues.forEach((ts, ti) => {
        const tGeo = createVanGoghFlameTongueGeometry(ts);
        const tMesh = new THREE.Mesh(tGeo, cypressMat);
        tMesh.name = `${st.name}_Tongue_${ti + 1}`;
        tMesh.castShadow = true;
        sMesh.add(tMesh);
      });
      this.scene.add(sMesh);
    }

    // Flank cypress spires across outer-west, outer-east, SW/SE pastures & viaduct cliff ridges
    const flankCypresses: Array<{ x: number; z: number; h: number; rBot: number }> = [
      { x: -54, z: -12, h: 13.5, rBot: 0.85 },
      { x: -62, z: -26, h: 15.0, rBot: 0.92 },
      { x: -70, z: 6, h: 12.8, rBot: 0.80 },
      { x: -58, z: 24, h: 14.2, rBot: 0.88 },
      { x: -24.5, z: 21.5, h: 12.2, rBot: 0.82 }, // SW pasture flame cypress
      { x: 37.5, z: 22.0, h: 12.6, rBot: 0.84 }, // SE meadow flame cypress
      { x: -76, z: -42, h: 15.6, rBot: 0.95 },
      { x: -82, z: -61, h: 16.5, rBot: 1.05 }, // crowns West viaduct tunnel cliff
      { x: -87, z: -69, h: 14.8, rBot: 0.92 },
      { x: 52, z: -16, h: 13.8, rBot: 0.86 },
      { x: 64, z: -28, h: 15.2, rBot: 0.94 },
      { x: 56, z: 14, h: 13.0, rBot: 0.82 },
      { x: 70, z: 4, h: 14.4, rBot: 0.88 },
      { x: 62, z: 32, h: 12.5, rBot: 0.78 },
      { x: 74, z: -44, h: 15.4, rBot: 0.95 },
      { x: 82, z: -61, h: 16.5, rBot: 1.05 }, // crowns East viaduct tunnel cliff
      { x: 87, z: -69, h: 14.8, rBot: 0.92 },
      { x: -42, z: -72, h: 13.2, rBot: 0.84 }
    ];

    // Slender, gently S-curved vertical flame-wisp ribbon pair hugging the cypress contours
    this.cypressLeafTex = createCypressNeedleAtlasTexture(renderer);
    const makeCurvedWispRibbon = (width: number, height: number, rotY: number, swayAmp: number): THREE.BufferGeometry => {
      const segs = 4;
      const pos = new Float32Array((segs + 1) * 2 * 3);
      const nrm = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const idx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const v = i / segs;
        const w = width * (1.0 - v * 0.42);
        const cx = Math.sin(v * Math.PI * 1.45) * swayAmp;
        const cz = -Math.pow(v, 1.35) * 0.14;
        const cy = v * height;
        const row = i * 2;
        pos[row * 3] = cx - w * 0.5;
        pos[row * 3 + 1] = cy;
        pos[row * 3 + 2] = cz;
        pos[(row + 1) * 3] = cx + w * 0.5;
        pos[(row + 1) * 3 + 1] = cy;
        pos[(row + 1) * 3 + 2] = cz;
        nrm[row * 3] = 0;
        nrm[row * 3 + 1] = 0.25;
        nrm[row * 3 + 2] = 0.968;
        nrm[(row + 1) * 3] = 0;
        nrm[(row + 1) * 3 + 1] = 0.25;
        nrm[(row + 1) * 3 + 2] = 0.968;
        uvs[row * 2] = 0;
        uvs[row * 2 + 1] = v;
        uvs[(row + 1) * 2] = 1;
        uvs[(row + 1) * 2 + 1] = v;
        if (i < segs) {
          const a = row;
          const b = row + 1;
          const c = row + 2;
          const d = row + 3;
          idx.push(a, b, d, a, d, c);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.rotateY(rotY);
      const nonIdx = g.toNonIndexed();
      g.dispose();
      return nonIdx;
    };

    const frondParts: THREE.BufferGeometry[] = [
      makeCurvedWispRibbon(0.95, 2.25, 0.0, 0.11),
      makeCurvedWispRibbon(0.95, 2.25, Math.PI * 0.48, -0.11)
    ];
    const frondGeo = mergeGeometries(frondParts, false)!;
    frondParts.forEach((g) => g.dispose());
    frondGeo.computeBoundingSphere();

    const windTimeU = this.cypressWindTime;
    const windStrU = this.cypressWindStrength;
    const windDirU = this.cypressMaterial.uniforms.uWindDirection;
    this.cypressFoliageMaterial = new THREE.MeshStandardMaterial({
      map: this.cypressLeafTex,
      alphaTest: 0.30,
      side: THREE.DoubleSide,
      emissive: new THREE.Color('#0c1b10'),
      emissiveIntensity: 0.55,
      roughness: 0.92,
      metalness: 0.0
    });
    this.cypressFoliageMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windTimeU;
      shader.uniforms.uWindStrength = windStrU;
      shader.uniforms.uWindDirection = windDirU;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindStrength;
          uniform vec2 uWindDirection;
          attribute vec3 aWindMeta;
          varying vec3 vCypressWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float cPhase = aWindMeta.x * 0.45 + aWindMeta.y * 0.45 + aWindMeta.z * 3.1;
          float cTip = clamp(uv.y, 0.0, 1.0);
          transformed.x += sin(uTime * 2.1 + cPhase) * 0.045 * uWindStrength * cTip;
          transformed.z += cos(uTime * 1.7 + cPhase) * 0.030 * uWindStrength * cTip;`
        )
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4( transformed, 1.0 );
          #ifdef USE_BATCHING
            mvPosition = batchingMatrix * mvPosition;
          #endif
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
          #endif
          vec4 wPosCypress = modelMatrix * mvPosition;
          float cHRatio = clamp(aWindMeta.z, 0.0, 1.0);
          float cHeightMeters = max(0.0, wPosCypress.y - 0.35);
          float cFlex = pow(cHRatio, 1.55) * clamp(cHeightMeters / 22.0, 0.28, 1.35);
          vec2 cWindDir = normalize(uWindDirection);
          float cWorldPhase = aWindMeta.x * 0.11 + aWindMeta.y * 0.09;
          float cT = uTime * 1.85 + cWorldPhase;
          float cTotalSway = (sin(cT + cHRatio * 4.2) + sin(cT * 1.7 + cHRatio * 9.5) * 0.34 + cos(cT * 2.5 + cHRatio * 15.0) * 0.16)
                           * cFlex * uWindStrength * 0.72;
          wPosCypress.x += cWindDir.x * cTotalSway;
          wPosCypress.z += cWindDir.y * cTotalSway * 0.85;
          vCypressWorldPos = wPosCypress.xyz;
          mvPosition = viewMatrix * wPosCypress;
          gl_Position = projectionMatrix * mvPosition;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vCypressWorldPos;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 cView = normalize(cameraPosition - vCypressWorldPos);
          vec3 cMoon = normalize(vec3(115.0, 125.0, -165.0));
          float cRim = pow(clamp(dot(cView, -cMoon), 0.0, 1.0), 2.4);
          outgoingLight += diffuseColor.rgb * cRim * vec3(0.32, 0.54, 0.96) * 0.36;
          #include <opaque_fragment>`
        );
    };
    this.cypressFoliageMaterial.customProgramCacheKey = () => 'starry-cypress-fronds-v3';

    this.cypressDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.cypressLeafTex,
      alphaTest: 0.30,
      side: THREE.DoubleSide
    });

    // Flank cypress merged 3-tongue unit-height flame geometry (single draw call for all 16 outer trees)
    const flankSpireSpec: FlameTongueSpec = {
      height: 1.0,
      baseRadius: 0.64,
      radialSegs: 14,
      heightSegs: 22,
      sCurveX: -0.58,
      sCurveZ: 0.26,
      sFreq: 0.95,
      sPhase: 0.4,
      tipWhipX: 0.32,
      tipWhipZ: -0.14,
      bellyScale: 1.32
    };
    const flankLeftSpec: FlameTongueSpec = {
      height: 0.74,
      baseRadius: 0.42,
      radialSegs: 10,
      heightSegs: 16,
      baseOffsetX: -0.52,
      baseOffsetZ: 0.18,
      bellyOutX: -0.24,
      sCurveX: 0.32,
      sCurveZ: -0.14,
      sFreq: 0.95,
      sPhase: 1.4,
      bellyScale: 1.32
    };
    const flankRightSpec: FlameTongueSpec = {
      height: 0.54,
      baseRadius: 0.44,
      radialSegs: 10,
      heightSegs: 14,
      baseOffsetX: 0.58,
      baseOffsetZ: 0.22,
      bellyOutX: 0.42,
      sCurveX: -0.30,
      sCurveZ: 0.14,
      sFreq: 0.95,
      sPhase: 2.6,
      bellyScale: 1.34
    };
    const flankParts = [flankSpireSpec, flankLeftSpec, flankRightSpec].map((sp) => {
      const g = createVanGoghFlameTongueGeometry(sp);
      const nonIdx = g.toNonIndexed();
      g.dispose();
      return nonIdx;
    });
    const flankUnitGeo = mergeGeometries(flankParts, false)!;
    flankParts.forEach((g) => g.dispose());
    flankUnitGeo.computeBoundingSphere();

    const flankCoresMesh = new THREE.InstancedMesh(flankUnitGeo, this.cypressMaterial, flankCypresses.length);
    flankCoresMesh.name = 'FlankCypressCores';
    flankCoresMesh.castShadow = true;

    interface CypressTarget {
      x: number;
      z: number;
      h: number;
      rBot: number;
      rotY: number;
      fronds: number;
      isFlank?: boolean;
      spires: Array<{ spec: FlameTongueSpec; weight: number }>;
    }
    const allCypresses: CypressTarget[] = [
      {
        x: treeX,
        z: treeZ,
        h: treeHeight,
        rBot: heroSpec.baseRadius,
        rotY: 0,
        fronds: 165,
        spires: [
          { spec: heroSpec, weight: 0.52 },
          { spec: heroTongues[0].spec, weight: 0.20 },
          { spec: heroTongues[1].spec, weight: 0.16 },
          { spec: heroTongues[3].spec, weight: 0.12 }
        ]
      },
      {
        x: fgX,
        z: fgZ,
        h: fgHeight,
        rBot: fgSpec.baseRadius,
        rotY: 0,
        fronds: 105,
        spires: [
          { spec: fgSpec, weight: 0.56 },
          { spec: fgTongues[0], weight: 0.24 },
          { spec: fgTongues[1], weight: 0.20 }
        ]
      },
      ...sentinels.map((st) => ({
        x: st.x,
        z: st.z,
        h: st.h,
        rBot: st.rBot,
        rotY: st.rotY,
        fronds: st.name === 'SentinelCypress_WestRidge' ? 75 : 70,
        spires: [
          { spec: st.spire, weight: 0.62 },
          { spec: st.tongues[0], weight: 0.20 },
          { spec: st.tongues[1], weight: 0.18 }
        ]
      })),
      ...flankCypresses.map((fc, idx) => ({
        x: fc.x,
        z: fc.z,
        h: fc.h,
        rBot: fc.rBot,
        rotY: (idx + 4) * 1.1,
        fronds: 46,
        isFlank: true,
        spires: [{ spec: flankSpireSpec, weight: 1.0 }]
      }))
    ];

    const totalFronds = allCypresses.reduce((sum, c) => sum + c.fronds, 0);
    const windMetaArray = new Float32Array(totalFronds * 3);
    frondGeo.setAttribute('aWindMeta', new THREE.InstancedBufferAttribute(windMetaArray, 3));

    const frondMesh = new THREE.InstancedMesh(frondGeo, this.cypressFoliageMaterial, totalFronds);
    frondMesh.name = 'CypressBotanicalFoliage';
    frondMesh.castShadow = true;
    frondMesh.receiveShadow = true;
    frondMesh.customDepthMaterial = this.cypressDepthMaterial;

    const cDummy = new THREE.Matrix4();
    const cPos = new THREE.Vector3();
    const cQuat = new THREE.Quaternion();
    const cEuler = new THREE.Euler();
    const cScale = new THREE.Vector3();
    const frondPalette = [
      new THREE.Color('#2c4826'),
      new THREE.Color('#38562e'),
      new THREE.Color('#233a24'),
      new THREE.Color('#4e371d'),
      new THREE.Color('#2b4744')
    ];

    let fIdx = 0;
    let flankIdx = 0;
    for (let ci = 0; ci < allCypresses.length; ci++) {
      const cy = allCypresses[ci];
      const baseY = getStarryNightLandscapeHeight(cy.x, cy.z) - 0.25;
      const cosR = Math.cos(cy.rotY);
      const sinR = Math.sin(cy.rotY);

      if (cy.isFlank) {
        cPos.set(cy.x, baseY, cy.z);
        cQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), cy.rotY);
        cScale.set(cy.rBot, cy.h, cy.rBot);
        cDummy.compose(cPos, cQuat, cScale);
        flankCoresMesh.setMatrixAt(flankIdx++, cDummy);
      }

      for (let k = 0; k < cy.fronds; k++) {
        const j1 = Math.abs(Math.sin((ci * 97 + k) * 12.9898) * 43758.5453) % 1.0;
        const j2 = Math.abs(Math.cos((ci * 53 + k) * 78.233) * 19341.123) % 1.0;
        const j3 = Math.abs(Math.sin((ci * 37 + k * 3) * 29.173) * 28411.713) % 1.0;

        // Pick main spire or major side tongue proportionally by weight
        let targetSpec = cy.spires[0].spec;
        let accum = 0;
        for (const sp of cy.spires) {
          accum += sp.weight;
          if (j3 <= accum) {
            targetSpec = sp.spec;
            break;
          }
        }

        const tLocal = 0.14 + Math.pow(k / cy.fronds, 0.88) * 0.82;
        const spine = evaluateFlameSpine(targetSpec, tLocal);
        const hRatio = Math.min(1.0, (spine.y * (cy.isFlank ? cy.h : 1.0)) / cy.h);

        const ang = k * 2.3999632 + ci * 1.1;
        const hugR = spine.radius * (0.94 + 0.14 * j1);
        const lx = (spine.x + Math.cos(ang) * hugR) * (cy.isFlank ? cy.rBot : 1.0);
        const lz = (spine.z + Math.sin(ang) * hugR) * (cy.isFlank ? cy.rBot : 1.0);
        const rx = lx * cosR + lz * sinR;
        const rz = -lx * sinR + lz * cosR;
        const fy = baseY + spine.y * (cy.isFlank ? cy.h : 1.0);

        cPos.set(cy.x + rx, fy, cy.z + rz);
        // Gentle upward tangential tilt hugging the flame flow (zero spiky outward needles)
        cEuler.set(0.06 + j1 * 0.08, -ang + Math.PI * 0.5 + cy.rotY, (j2 - 0.5) * 0.16, 'YXZ');
        cQuat.setFromEuler(cEuler);

        const taperScale = (0.48 + 0.62 * Math.sin(Math.pow(tLocal, 0.72) * Math.PI * 0.92)) * (1.0 - tLocal * 0.42);
        const s = taperScale * (0.82 + 0.32 * j2) * Math.min(1.30, Math.max(0.70, cy.h / 19.0));
        cScale.set(s, s * (0.95 + 0.25 * (1.0 - tLocal * 0.3)), s);
        cDummy.compose(cPos, cQuat, cScale);
        frondMesh.setMatrixAt(fIdx, cDummy);
        frondMesh.setColorAt(fIdx, frondPalette[(ci + k) % frondPalette.length]);
        windMetaArray[fIdx * 3] = cy.x;
        windMetaArray[fIdx * 3 + 1] = cy.z;
        windMetaArray[fIdx * 3 + 2] = hRatio;
        fIdx++;
      }
    }
    frondMesh.count = fIdx;
    frondMesh.instanceMatrix.needsUpdate = true;
    if (frondMesh.instanceColor) frondMesh.instanceColor.needsUpdate = true;
    (frondGeo.attributes.aWindMeta as THREE.InstancedBufferAttribute).needsUpdate = true;
    this.scene.add(frondMesh);

    if (flankIdx > 0) {
      flankCoresMesh.count = flankIdx;
      flankCoresMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(flankCoresMesh);
    }

    // Grounded dark slate-earth root collars around outer hill cypresses (zero pale rounded stone blobs at central cypresses!)
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x263442,
      roughness: 0.92,
      metalness: 0.02
    });
    const rockParts: THREE.BufferGeometry[] = [];
    const baseRockClusters: Array<[number, number, number]> = [
      [fgX - 1.1, fgZ + 0.9, 0.72],
      [-45.0 + 1.0, -16.0 - 0.8, 0.68]
    ];
    for (let i = 0; i < baseRockClusters.length; i++) {
      const [rx, rz, rs] = baseRockClusters[i];
      const ry = getStarryNightLandscapeHeight(rx, rz);
      const rg = new THREE.DodecahedronGeometry(0.65 * rs, 0);
      rg.scale(1.4, 0.42, 1.15);
      rg.rotateY(i * 1.3);
      rg.translate(rx, ry + 0.04 * rs, rz);
      rockParts.push(rg.index ? rg.toNonIndexed() : rg);
      if (rg.index) rg.dispose();
    }
    const mergedRocks = mergeGeometries(rockParts, false);
    rockParts.forEach((g) => g.dispose());
    if (mergedRocks) {
      const rockMesh = new THREE.Mesh(mergedRocks, rockMat);
      rockMesh.name = 'CypressBaseRocks';
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      this.scene.add(rockMesh);
    }
  }

export function buildDriftingCypressLeaves(this: StarryNightScene, config?: SpaceConfig): void {
    const leafCount = 140;
    // Tapered 2-triangle diamond cypress needle leaf geometry (strictly finite)
    const leafPos = new Float32Array([
      0.0, 0.14, 0.0,
      -0.05, 0.0, 0.015,
      0.0, -0.14, 0.0,
      0.05, 0.0, -0.015
    ]);
    const leafNorm = new Float32Array([
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
      0, 0, 1
    ]);
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    leafGeo.setAttribute('normal', new THREE.BufferAttribute(leafNorm, 3));
    leafGeo.setIndex([0, 1, 2, 0, 2, 3]);
    leafGeo.computeBoundingSphere();

    const windDir = config?.wind?.direction ?? [0.8, 0.5];
    const wx = Number.isFinite(windDir[0]) ? windDir[0] : 0.8;
    const wz = Number.isFinite(windDir[2] ?? windDir[1]) ? (windDir[2] ?? windDir[1]) : 0.5;
    const wLen = Math.hypot(wx, wz) || 1.0;

    this.leafDriftMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0.0 },
          uWindSpeed: { value: config?.wind?.speed ?? 1.5 },
          uWindDirection: { value: new THREE.Vector2(wx / wLen, wz / wLen) }
        }
      ]),
      fog: true,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        uniform float uTime;
        uniform float uWindSpeed;
        uniform vec2 uWindDirection;
        varying vec3 vColor;

        void main() {
          vec3 baseOrigin = vec3(instanceMatrix[3].xyz);
          float seed = fract(sin(dot(baseOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
          float life = fract(uTime * (0.065 + 0.03 * uWindSpeed) + seed);

          // Helical Van Gogh swirl trajectory rising off the cypress flame crown
          float angle = life * 6.28318 * 1.4 + seed * 6.283;
          float radius = 1.6 + life * 16.0;
          vec3 driftPos = baseOrigin;
          driftPos.x += uWindDirection.x * life * 28.0 + cos(angle) * radius * 0.45;
          driftPos.z += uWindDirection.y * life * 22.0 + sin(angle) * radius * 0.45;
          driftPos.y += sin(life * 3.14159) * 4.5 + life * 3.2;

          // Tumble rotation per leaf
          float rot = uTime * (2.2 + seed * 1.8) + seed * 12.0;
          float c = cos(rot);
          float s = sin(rot);
          vec3 local = position * (0.55 + seed * 0.42);
          vec3 spun = vec3(local.x * c - local.y * s, local.x * s + local.y * c, local.z + local.x * s * 0.4);

          vColor = mix(vec3(0.010, 0.036, 0.026), vec3(0.022, 0.056, 0.105), seed);

          vec4 worldPos = vec4(driftPos + spun, 1.0);
          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(vColor, 1.0);
          #include <fog_fragment>
        }
      `
    });

    const leafMesh = new THREE.InstancedMesh(leafGeo, this.leafDriftMaterial, leafCount);
    leafMesh.name = 'DriftingCypressLeaves';
    leafMesh.frustumCulled = false;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const treeBaseY = getStarryNightHeight(-19.0, -14.5);

    for (let i = 0; i < leafCount; i++) {
      const f1 = Math.abs(Math.sin(i * 19.13 + 0.7) * 43758.5453) % 1.0;
      const f2 = Math.abs(Math.cos(i * 41.71 + 1.3) * 19341.123) % 1.0;
      const f3 = (i / leafCount);
      const ang = f1 * Math.PI * 2;
      const rad = 0.8 + f2 * 2.0;
      const x = -19.0 + Math.cos(ang) * rad;
      const z = -14.5 + Math.sin(ang) * rad;
      const y = treeBaseY + 3.5 + f3 * 22.0;
      pos.set(x, y, z);
      dummy.compose(pos, quat, scale);
      leafMesh.setMatrixAt(i, dummy);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(leafMesh);
  }
