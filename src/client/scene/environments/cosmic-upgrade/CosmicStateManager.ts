import * as THREE from 'three';

export type CosmicWeatherState = 'DEEP_VOID' | 'KATAWARE_TWILIGHT' | 'NEBULA_SURGE';

export interface CosmicStateManagerOptions {
  scene: THREE.Scene;
  getGroundHeight: (x: number, z: number) => number;
  onSyncWeights: (twilightMix: number, nebulaMix: number) => void;
  onTriggerComet: () => void;
  onUnlockStationEffect: (stationId: number, allUnlocked: boolean) => void;
  totalStations?: number;
}

const STATE_ORDER: readonly CosmicWeatherState[] = [
  'DEEP_VOID',
  'KATAWARE_TWILIGHT',
  'NEBULA_SURGE'
];

const STATE_DURATIONS: Record<CosmicWeatherState, number> = {
  DEEP_VOID: 65,
  KATAWARE_TWILIGHT: 45,
  NEBULA_SURGE: 50
};

const TRANSITION_SECONDS = 10.0;

declare global {
  interface Window {
    __COSMIC_DEBUG__?: {
      setState: (state: CosmicWeatherState) => void;
      triggerComet: () => void;
      unlockStation: (id: number) => void;
      toggleFreezeCycle: () => boolean;
      getState: () => {
        currentState: CosmicWeatherState;
        twilightMix: number;
        nebulaMix: number;
        cycleFrozen: boolean;
        unlockedStations: number[];
      };
    };
  }
}

/**
 * MODULE 7: CosmicStateManager
 * - 3-state Cosmic Weather Cycle (DEEP_VOID 65s -> KATAWARE_TWILIGHT 45s -> NEBULA_SURGE 50s)
 *   with 10-second smoothstep transitions
 * - LightBridges (verticality): translucent hexagonal-grid energy stairs leading to a +12m
 *   Cosmic Overlook Observatory facing the Dimensional Rift & Black Hole, exposing `walkableMeshes`
 * - Learning Progression API (`unlockStation(stationId)`)
 * - Developer Debug Hook (`window.__COSMIC_DEBUG__`)
 */
export class CosmicStateManager {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly onSyncWeights: (twilightMix: number, nebulaMix: number) => void;
  private readonly onTriggerComet: () => void;
  private readonly onUnlockStationEffect: (stationId: number, allUnlocked: boolean) => void;
  private readonly totalStations: number;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  public readonly walkableMeshes: THREE.Mesh[] = [];
  private readonly bridgeMats: THREE.ShaderMaterial[] = [];

  private currentState: CosmicWeatherState = 'DEEP_VOID';
  private stateTimer = 0;
  private cycleFrozen = false;

  private twilightMix = 0;
  private nebulaMix = 0;
  private targetTwilight = 0;
  private targetNebula = 0;
  private transitionProgress = 1.0;
  private startTwilight = 0;
  private startNebula = 0;

  private readonly unlockedStations = new Set<number>();

  constructor(options: CosmicStateManagerOptions) {
    this.scene = options.scene;
    this.onSyncWeights = options.onSyncWeights;
    this.onTriggerComet = options.onTriggerComet;
    this.onUnlockStationEffect = options.onUnlockStationEffect;
    this.totalStations = options.totalStations ?? 5;

    this.root.name = 'CosmicUpgrade_CosmicStateManager';
    this.scene.add(this.root);

    this.buildLightBridges(options.getGroundHeight);
    this.installDebugHook();
  }

  private createLightBridgeMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uVisibility: { value: 0.25 }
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
        uniform float uVisibility;
        varying vec2 vUv;

        float hexGrid(vec2 p) {
          p *= 8.0;
          vec2 r = vec2(1.0, 1.73205);
          vec2 h = r * 0.5;
          vec2 a = mod(p, r) - h;
          vec2 b = mod(p - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float d = max(abs(gv.x), dot(abs(gv), normalize(r)));
          return smoothstep(0.42, 0.49, d);
        }

        void main() {
          float hex = hexGrid(vUv);
          float edge = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x))
                     * smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
          float borderGlow = 1.0 - edge;
          float shimmer = 0.78 + 0.22 * sin(vUv.y * 12.0 - uTime * 2.4);

          vec3 col = mix(vec3(0.08, 0.48, 0.78), vec3(0.42, 0.92, 1.15), hex * 0.7 + borderGlow * 0.5);
          float alpha = (0.22 + hex * 0.55 + borderGlow * 0.6) * shimmer * uVisibility;
          gl_FragColor = vec4(col * 1.25, clamp(alpha, 0.0, 0.92));
        }
      `
    });
  }

  private buildLightBridges(getGroundHeight: (x: number, z: number) => number): void {
    const startX = 12.0;
    const startZ = -24.0;
    const baseGroundY = getGroundHeight(startX, startZ);

    // 14 floating energy steps rising smoothly to +12m elevation (single InstancedMesh = 1 draw call)
    const stepGeo = new THREE.BoxGeometry(3.4, 0.16, 1.85);
    this.geometries.push(stepGeo);

    const stepMat = this.createLightBridgeMaterial();
    this.materials.push(stepMat);
    this.bridgeMats.push(stepMat);

    const stepCount = 14;
    const stepsMesh = new THREE.InstancedMesh(stepGeo, stepMat, stepCount);
    stepsMesh.name = 'LightBridge_Steps';
    const dummy = new THREE.Object3D();

    for (let i = 0; i < stepCount; i++) {
      const t = i / (stepCount - 1);
      const x = THREE.MathUtils.lerp(startX, 20.5, t);
      const z = THREE.MathUtils.lerp(startZ, -40.5, t);
      const y = baseGroundY + 0.55 + t * 11.4;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -0.45, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stepsMesh.setMatrixAt(i, dummy.matrix);
    }
    stepsMesh.instanceMatrix.needsUpdate = true;
    this.root.add(stepsMesh);
    this.walkableMeshes.push(stepsMesh);

    // Elevated Cosmic Overlook Observatory Platform (+12m) facing Dimensional Rift & Black Hole
    const deckGeo = new THREE.CylinderGeometry(5.6, 5.2, 0.24, 6);
    this.geometries.push(deckGeo);

    const deckMat = this.createLightBridgeMaterial();
    this.materials.push(deckMat);
    this.bridgeMats.push(deckMat);

    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.name = 'LightBridge_HighObservatoryDeck';
    deck.position.set(22.5, baseGroundY + 12.0, -44.5);
    this.root.add(deck);
    this.walkableMeshes.push(deck);
  }

  public setState(nextState: CosmicWeatherState): void {
    if (!STATE_DURATIONS[nextState]) return;
    this.currentState = nextState;
    this.stateTimer = 0;

    this.startTwilight = this.twilightMix;
    this.startNebula = this.nebulaMix;
    this.targetTwilight = nextState === 'KATAWARE_TWILIGHT' ? 1.0 : 0.0;
    this.targetNebula = nextState === 'NEBULA_SURGE' ? 1.0 : 0.0;
    this.transitionProgress = 0.0;

    if (nextState === 'KATAWARE_TWILIGHT') {
      this.onTriggerComet();
    }
  }

  public unlockStation(stationId: number): void {
    this.unlockedStations.add(stationId);
    const allUnlocked = this.unlockedStations.size >= this.totalStations;

    // Station 3 unlocks an immediate Kataware Twilight + Dual Comet visual reward
    if (stationId === 3) {
      this.setState('KATAWARE_TWILIGHT');
    }

    this.onUnlockStationEffect(stationId, allUnlocked);
  }

  public toggleFreezeCycle(): boolean {
    this.cycleFrozen = !this.cycleFrozen;
    return this.cycleFrozen;
  }

  private installDebugHook(): void {
    if (typeof window === 'undefined') return;
    window.__COSMIC_DEBUG__ = {
      setState: (state: CosmicWeatherState) => this.setState(state),
      triggerComet: () => this.onTriggerComet(),
      unlockStation: (id: number) => this.unlockStation(id),
      toggleFreezeCycle: () => this.toggleFreezeCycle(),
      getState: () => ({
        currentState: this.currentState,
        twilightMix: this.twilightMix,
        nebulaMix: this.nebulaMix,
        cycleFrozen: this.cycleFrozen,
        unlockedStations: Array.from(this.unlockedStations)
      })
    };
  }

  public update(
    delta: number,
    elapsedTime: number,
    _playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    // Advance automatic weather cycle unless frozen
    if (!this.cycleFrozen) {
      this.stateTimer += dt;
      const duration = STATE_DURATIONS[this.currentState];
      if (this.stateTimer >= duration) {
        const idx = STATE_ORDER.indexOf(this.currentState);
        const next = STATE_ORDER[(idx + 1) % STATE_ORDER.length];
        this.setState(next);
      }
    }

    // 10-second smoothstep transition between states
    if (this.transitionProgress < 1.0) {
      this.transitionProgress = Math.min(1.0, this.transitionProgress + dt / TRANSITION_SECONDS);
      const s = this.transitionProgress * this.transitionProgress * (3.0 - 2.0 * this.transitionProgress);
      this.twilightMix = THREE.MathUtils.lerp(this.startTwilight, this.targetTwilight, s);
      this.nebulaMix = THREE.MathUtils.lerp(this.startNebula, this.targetNebula, s);
      this.onSyncWeights(this.twilightMix, this.nebulaMix);
    }

    // LightBridges materialize strongly during NEBULA_SURGE (and stay subtly visible otherwise)
    const bridgeVis = 0.24 + this.nebulaMix * 0.76;
    for (let i = 0; i < this.bridgeMats.length; i++) {
      this.bridgeMats[i].uniforms.uTime.value = elapsedTime;
      this.bridgeMats[i].uniforms.uVisibility.value = bridgeVis;
    }
  }

  public dispose(): void {
    if (typeof window !== 'undefined' && window.__COSMIC_DEBUG__) {
      delete window.__COSMIC_DEBUG__;
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.walkableMeshes.length = 0;
    this.bridgeMats.length = 0;
    this.scene.remove(this.root);
  }
}
