import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { isMobileOrTabletDevice } from './QualityPreset';

export interface CascadedShadowOptions {
  cascades?: number;
  shadowMapSize?: number;
  maxFar?: number;
  lightDirection?: THREE.Vector3;
  lightIntensity?: number;
  lightColor?: number;
  mode?: 'uniform' | 'logarithmic' | 'practical' | 'custom';
  farCascadeCadence?: number;
}

export interface ResolvedCsmConfig {
  cascades: number;
  shadowMapSize: number;
  maxFar: number;
  mode: 'uniform' | 'logarithmic' | 'practical' | 'custom';
  lightDirection: THREE.Vector3;
  lightIntensity: number;
  lightColor: number;
  farCascadeCadence: number;
}

export function resolveCsmPreset(
  isMobile = isMobileOrTabletDevice(),
  overrides: CascadedShadowOptions = {},
): ResolvedCsmConfig {
  return {
    cascades: overrides.cascades ?? (isMobile ? 2 : 3),
    shadowMapSize: overrides.shadowMapSize ?? (isMobile ? 1024 : 2048),
    maxFar: overrides.maxFar ?? (isMobile ? 180 : 320),
    mode: overrides.mode ?? 'practical',
    lightDirection: (overrides.lightDirection ?? new THREE.Vector3(-0.6, -1.0, -0.5)).clone().normalize(),
    lightIntensity: overrides.lightIntensity ?? 1.4,
    lightColor: overrides.lightColor ?? 0xfff5e4,
    farCascadeCadence: Math.max(1, overrides.farCascadeCadence ?? (isMobile ? 3 : 2)),
  };
}

/**
 * Reusable Cascaded Shadow Maps controller with mobile-aware presets,
 * safe material patching (never mutates custom ShaderMaterials), and
 * cadence throttling for distant cascades.
 */
export class CascadedShadowController {
  private csm: CSM | null = null;
  private config: ResolvedCsmConfig | null = null;
  private frameCounter = 0;

  public init(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    options: CascadedShadowOptions = {},
  ): ResolvedCsmConfig {
    this.dispose();
    const cfg = resolveCsmPreset(isMobileOrTabletDevice(), options);
    this.config = cfg;

    this.csm = new CSM({
      maxFar: cfg.maxFar,
      cascades: cfg.cascades,
      mode: cfg.mode,
      parent: scene,
      shadowMapSize: cfg.shadowMapSize,
      lightDirection: cfg.lightDirection,
      camera,
      lightIntensity: cfg.lightIntensity,
      lightNear: 1,
      lightFar: cfg.maxFar * 2.5,
      lightMargin: 40,
    });

    for (let i = 0; i < this.csm.lights.length; i++) {
      const light = this.csm.lights[i];
      light.color.setHex(cfg.lightColor);
      if (i > 0) {
        light.shadow.autoUpdate = false;
        light.shadow.needsUpdate = true;
      }
    }

    return cfg;
  }

  public setupSceneMaterials(root: THREE.Object3D): number {
    const csm = this.csm;
    if (!csm) return 0;
    const patched = new Set<string>();
    let count = 0;
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!m || patched.has(m.uuid)) continue;
        if ((m as THREE.ShaderMaterial).isShaderMaterial) continue;
        if (
          m instanceof THREE.MeshStandardMaterial ||
          m instanceof THREE.MeshPhysicalMaterial ||
          m instanceof THREE.MeshLambertMaterial ||
          m instanceof THREE.MeshPhongMaterial
        ) {
          csm.setupMaterial(m);
          patched.add(m.uuid);
          count += 1;
        }
      }
    });
    return count;
  }

  public update(): void {
    if (!this.csm || !this.config) return;
    this.frameCounter += 1;
    this.csm.update();

    if (this.frameCounter % this.config.farCascadeCadence === 0) {
      for (let i = 1; i < this.csm.lights.length; i++) {
        this.csm.lights[i].shadow.needsUpdate = true;
      }
    }
  }

  public updateFrustums(): void {
    this.csm?.updateFrustums();
  }

  public dispose(): void {
    if (this.csm) {
      this.csm.dispose();
      this.csm = null;
    }
    this.config = null;
    this.frameCounter = 0;
  }
}
