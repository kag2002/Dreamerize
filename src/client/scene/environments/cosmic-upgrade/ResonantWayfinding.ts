import * as THREE from 'three';

export interface WayfindingStationSpec {
  id: number;
  position: THREE.Vector3;
}

export interface ResonantWayfindingOptions {
  scene: THREE.Scene;
  stations: WayfindingStationSpec[];
  riftPosition: THREE.Vector3;
}

interface PillarRuntime {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  delay: number;
}

interface StationCluster {
  id: number;
  position: THREE.Vector3;
  pillars: PillarRuntime[];
  beamMat: THREE.ShaderMaterial;
  starNode: THREE.Mesh;
  starNodePos: THREE.Vector3;
  resonance: number;
  unlocked: boolean;
}

/**
 * MODULE 5: ResonantWayfinding
 * - Dark translucent Obsidian crystal pillars with energy veins + Fresnel rim shader
 * - Domino Resonance Wave when player enters 16m radius (bottom-to-top cyan/gold wave with per-pillar delay)
 * - Overhead ConstellationGuide: upward light beam + Star Node + pulsing constellation paths
 *   guiding the learner to the next undiscovered station
 */
export class ResonantWayfinding {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly riftPosition: THREE.Vector3;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly clusters: StationCluster[] = [];
  private readonly linkMats: THREE.ShaderMaterial[] = [];
  private readonly harmonyBeamMats: THREE.ShaderMaterial[] = [];

  private harmonyActive = false;

  constructor(options: ResonantWayfindingOptions) {
    this.scene = options.scene;
    this.riftPosition = options.riftPosition.clone();
    this.root.name = 'CosmicUpgrade_ResonantWayfinding';
    this.scene.add(this.root);

    this.buildStations(options.stations);
    this.buildConstellationLinks();
    this.buildHarmonyBeams();
  }

  private createObsidianPillarMaterial(delay: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uResonance: { value: 0 },
        uDelay: { value: delay },
        uBaseColor: { value: new THREE.Color(0x0d1220) },
        uVeinCyan: { value: new THREE.Color(0x2dd4bf) },
        uVeinGold: { value: new THREE.Color(0xfbbf24) }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying float vHeightNorm;

        void main() {
          vUv = uv;
          vHeightNorm = clamp(uv.y, 0.0, 1.0);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
          vViewDirW = normalize((cameraPosition - wp.xyz) + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uResonance;
        uniform float uDelay;
        uniform vec3 uBaseColor;
        uniform vec3 uVeinCyan;
        uniform vec3 uVeinGold;

        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying float vHeightNorm;

        void main() {
          vec3 N = normalize(vNormalW + vec3(1e-6));
          vec3 V = normalize(vViewDirW + vec3(1e-6));
          float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.8);

          // Procedural geometric energy veins along crystal facets
          float veinPattern = abs(sin(vUv.x * 18.849 + vHeightNorm * 4.2));
          float veinMask = smoothstep(0.92, 0.99, veinPattern);

          // Domino wave travelling from foot (0) to tip (1) with per-pillar delay
          float waveFront = clamp((uResonance - uDelay) * 1.65, 0.0, 1.0);
          float litBand = smoothstep(vHeightNorm - 0.12, vHeightNorm + 0.05, waveFront);
          float pulseTip = exp(-pow((vHeightNorm - waveFront) * 9.0, 2.0)) * step(0.02, waveFront);

          vec3 glowCol = mix(uVeinCyan, uVeinGold, vHeightNorm * 0.65 + 0.2 * sin(uTime * 1.5));
          vec3 base = uBaseColor + vec3(0.05, 0.08, 0.14) * fresnel;
          vec3 emissive = glowCol * (
            veinMask * (0.25 + litBand * 1.55) +
            fresnel * (0.18 + litBand * 0.85) +
            pulseTip * 1.6
          );

          gl_FragColor = vec4(base + emissive, 0.92);
        }
      `
    });
  }

  private buildStations(stations: WayfindingStationSpec[]): void {
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.52, 3.6, 6, 4);
    pillarGeo.translate(0, 1.8, 0);
    this.geometries.push(pillarGeo);

    const beamGeo = new THREE.CylinderGeometry(0.06, 0.14, 15.0, 8, 1, true);
    beamGeo.translate(0, 7.5, 0);
    this.geometries.push(beamGeo);

    const starGeo = new THREE.OctahedronGeometry(0.72, 0);
    this.geometries.push(starGeo);

    const starMat = new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.materials.push(starMat);

    for (let sIdx = 0; sIdx < stations.length; sIdx++) {
      const st = stations[sIdx];
      const group = new THREE.Group();
      group.name = `ResonantStation_${st.id}`;
      group.position.copy(st.position);
      this.root.add(group);

      const pillars: PillarRuntime[] = [];
      const pillarCount = 5;

      for (let p = 0; p < pillarCount; p++) {
        const ang = (p / pillarCount) * Math.PI * 2 + sIdx * 0.5;
        const dist = 1.4 + (p % 2) * 0.9;
        const heightScale = 0.72 + ((p * 0.37) % 0.75);
        const delay = p * 0.11;

        const mat = this.createObsidianPillarMaterial(delay);
        this.materials.push(mat);

        const mesh = new THREE.Mesh(pillarGeo, mat);
        mesh.position.set(Math.cos(ang) * dist, -0.2, Math.sin(ang) * dist);
        mesh.scale.set(0.85 + (p % 3) * 0.18, heightScale, 0.85 + (p % 2) * 0.2);
        mesh.rotation.set((p - 2) * 0.06, ang, ((p % 2) - 0.5) * 0.08);
        group.add(mesh);

        pillars.push({ mesh, mat, delay });
      }

      // Upward constellation beacon beam
      const beamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uActive: { value: 0.15 }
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
          uniform float uActive;
          varying vec2 vUv;
          void main() {
            float pulse = 0.65 + 0.35 * sin(vUv.y * 14.0 - uTime * 3.8);
            float vFade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
            vec3 col = mix(vec3(0.18, 0.85, 0.82), vec3(1.0, 0.82, 0.35), vUv.y);
            gl_FragColor = vec4(col * 1.4, vFade * pulse * uActive);
          }
        `
      });
      this.materials.push(beamMat);

      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      group.add(beamMesh);

      // Overhead Star Node at y + 15m
      const starNode = new THREE.Mesh(starGeo, starMat);
      starNode.position.set(0, 15.0, 0);
      group.add(starNode);

      const starNodePos = st.position.clone().add(new THREE.Vector3(0, 15.0, 0));

      this.clusters.push({
        id: st.id,
        position: st.position.clone(),
        pillars,
        beamMat,
        starNode,
        starNodePos,
        resonance: 0,
        unlocked: false
      });
    }
  }

  private createPulseTubeMaterial(colorHex: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.22 },
        uColor: { value: new THREE.Color(colorHex) }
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
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float pulse = pow(max(0.5 + 0.5 * sin(vUv.x * 18.0 - uTime * 4.2), 0.0001), 4.0);
          float baseLine = 0.25 + 0.75 * pulse;
          gl_FragColor = vec4(uColor * (1.2 + pulse * 0.9), baseLine * uOpacity);
        }
      `
    });
  }

  private buildConstellationLinks(): void {
    for (let i = 0; i < this.clusters.length - 1; i++) {
      const a = this.clusters[i].starNodePos;
      const b = this.clusters[i + 1].starNodePos;
      const mid = a.clone().lerp(b, 0.5);
      mid.y += 4.5;

      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.08, 6, false);
      this.geometries.push(tubeGeo);

      const mat = this.createPulseTubeMaterial(0x38bdf8);
      this.materials.push(mat);
      this.linkMats.push(mat);

      const mesh = new THREE.Mesh(tubeGeo, mat);
      mesh.name = `ConstellationLink_${i}_${i + 1}`;
      this.root.add(mesh);
    }
  }

  private buildHarmonyBeams(): void {
    // Energy conduits from every station star node to the central DimensionalRift (activated on full completion)
    for (let i = 0; i < this.clusters.length; i++) {
      const a = this.clusters[i].starNodePos;
      const b = this.riftPosition.clone();
      const mid = a.clone().lerp(b, 0.5);
      mid.y += 6.0;

      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.12, 6, false);
      this.geometries.push(tubeGeo);

      const mat = this.createPulseTubeMaterial(0xfbbf24);
      mat.uniforms.uOpacity.value = 0.0;
      this.materials.push(mat);
      this.harmonyBeamMats.push(mat);

      const mesh = new THREE.Mesh(tubeGeo, mat);
      mesh.name = `CosmicHarmonyBeam_${i}`;
      mesh.visible = false;
      this.root.add(mesh);
    }
  }

  public unlockStation(stationId: number): void {
    const c = this.clusters.find((cl) => cl.id === stationId);
    if (c) {
      c.unlocked = true;
    }
  }

  public activateCosmicHarmony(): void {
    this.harmonyActive = true;
    for (let i = 0; i < this.clusters.length; i++) {
      this.clusters[i].unlocked = true;
    }
    this.root.traverse((obj) => {
      if (obj.name.startsWith('CosmicHarmonyBeam_')) {
        obj.visible = true;
      }
    });
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    for (let i = 0; i < this.clusters.length; i++) {
      const c = this.clusters[i];
      const dist = playerPosition.distanceTo(c.position);
      const near = dist < 16.0 ? 1.0 : 0.0;
      const targetRes = c.unlocked ? 1.0 : near;
      c.resonance += (targetRes - c.resonance) * Math.min(1.0, dt * 2.4);

      for (let p = 0; p < c.pillars.length; p++) {
        const pr = c.pillars[p];
        pr.mat.uniforms.uTime.value = elapsedTime;
        pr.mat.uniforms.uResonance.value = c.resonance;
      }

      c.beamMat.uniforms.uTime.value = elapsedTime;
      c.beamMat.uniforms.uActive.value = 0.12 + c.resonance * 0.78;

      c.starNode.rotation.y = elapsedTime * 0.9 + i;
      c.starNode.rotation.x = Math.sin(elapsedTime * 0.6 + i) * 0.35;
      const s = 0.75 + c.resonance * 0.65;
      c.starNode.scale.setScalar(s);

      // Link to next station lights up strongly when current station is awakened
      if (i < this.linkMats.length) {
        const lm = this.linkMats[i];
        lm.uniforms.uTime.value = elapsedTime;
        const targetOp = c.resonance > 0.45 ? 0.88 : 0.18;
        lm.uniforms.uOpacity.value += (targetOp - lm.uniforms.uOpacity.value) * Math.min(1.0, dt * 2.5);
      }
    }

    if (this.harmonyActive) {
      for (let i = 0; i < this.harmonyBeamMats.length; i++) {
        const hm = this.harmonyBeamMats[i];
        hm.uniforms.uTime.value = elapsedTime;
        hm.uniforms.uOpacity.value = Math.min(0.92, hm.uniforms.uOpacity.value + dt * 0.6);
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.clusters.length = 0;
    this.linkMats.length = 0;
    this.harmonyBeamMats.length = 0;
    this.scene.remove(this.root);
  }
}
