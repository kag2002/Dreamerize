import * as THREE from 'three';
import type {
  IPointOfInterest,
  ISpace,
  ISpawnPoint,
  IWanderBounds,
  WorldThemeOption,
} from '../../ISpace';
import type { SpaceConfig } from '../../../../shared/types/space';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { mulberry32 } from '../../framework/math';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { InfinitySeaCelestial } from './infinitySeaCelestial';
import {
  createSkyState,
  dampSkyState,
  INFINITY_PRESET_LIST,
  INFINITY_SKY_PRESETS,
  type InfinitySkyPresetId,
  type InterpolatedSkyState,
} from './infinitySeaPresets';
import {
  createAtmosphericMotesMaterial,
  createInfinityWaterMaterial,
  createSkyDomeMaterial,
  createWaveSimMaterial,
} from './infinitySeaShaders';

const WAVE_RES = 256;
const WAVE_WORLD_SIZE = 54.0;
const MOTE_COUNT = 220;
const MOTE_BOX = 52;

export function getInfinitySeaHeight(_x: number, _z: number): number {
  return 0.0;
}

export class InfinitySeaScene implements ISpace {
  public readonly id = 'space-infinity-sea';
  public readonly name = 'Biển Vô Cực — Infinity Sea';
  public readonly slug = 'infinity-sea';

  private readonly scene = new THREE.Scene();
  private readonly waveScene = new THREE.Scene();
  private readonly waveCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly reflCamera = new THREE.PerspectiveCamera(54, 16 / 9, 0.15, 1800);
  private readonly waterClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.01);
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });

  private boundRenderer: THREE.WebGLRenderer | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;

  private targetPresetId: InfinitySkyPresetId = 'golden-dawn';
  private skyState: InterpolatedSkyState = createSkyState(INFINITY_SKY_PRESETS['golden-dawn']);
  private sharedSkyUniforms: Record<string, THREE.IUniform> | null = null;

  private skyMat: THREE.ShaderMaterial | null = null;
  private skyDome: THREE.Mesh | null = null;
  private waterMat: THREE.ShaderMaterial | null = null;
  private waterMesh: THREE.Mesh | null = null;
  private moteMat: THREE.ShaderMaterial | null = null;
  private motes: THREE.Points | null = null;
  private celestial: InfinitySeaCelestial | null = null;

  private waveMat: THREE.ShaderMaterial | null = null;
  private waveQuad: THREE.Mesh | null = null;
  private waveRtA: THREE.WebGLRenderTarget | null = null;
  private waveRtB: THREE.WebGLRenderTarget | null = null;
  private reflRt: THREE.WebGLRenderTarget | null = null;
  private useFloatWaveRt = false;

  private initialized = false;
  private disposed = false;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;
  private nextAmbientDropTime = 0.6;
  private ambientDropSeq = 0;
  private readonly prevViewPos = new THREE.Vector2(0, 18);
  private readonly reflTarget = new THREE.Vector3();
  private readonly reflMatrix = new THREE.Matrix4();
  private readonly lookDirScratch = new THREE.Vector3();
  private readonly fallbackCamPos = new THREE.Vector3(0, 1.85, 18);

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getPipeline(): CinematicPipeline | null {
    return this.pipeline;
  }

  public getQualityTier(): QualityTier {
    return this.worldRuntime.getQualityTier();
  }

  public setQualityTier(tier: QualityTier): void {
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public getThemeOptions(): readonly WorldThemeOption[] {
    return INFINITY_PRESET_LIST.map((p) => ({
      id: p.id,
      labelVi: p.nameVi,
      labelEn: p.nameEn,
      swatches: [p.swatchHex, p.skyMid, p.horizonWarm],
    }));
  }

  public getActiveThemeId(): string {
    return this.targetPresetId;
  }

  public setThemeId(themeId: string): void {
    const id = themeId as InfinitySkyPresetId;
    if (INFINITY_SKY_PRESETS[id]) {
      this.targetPresetId = id;
    }
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.disposed = false;
    this.boundRenderer = renderer ?? null;
    this.boundCamera = camera ?? null;

    const headless = isHeadlessRenderer(renderer);
    const rng = mulberry32(710421);

    this.skyState = createSkyState(INFINITY_SKY_PRESETS[this.targetPresetId]);
    this.sharedSkyUniforms = {
      uTime: { value: 0 },
      uCloudSpeed: { value: config?.wind?.speed ? Math.max(0.2, config.wind.speed) : 1.0 },
      uSunDir: { value: this.skyState.sunDir.clone() },
      uSunCore: { value: this.skyState.sunCore.clone() },
      uSunHalo: { value: this.skyState.sunHalo.clone() },
      uHorizonWarm: { value: this.skyState.horizonWarm.clone() },
      uHorizonScatter: { value: this.skyState.horizonScatter.clone() },
      uSkyMid: { value: this.skyState.skyMid.clone() },
      uSkyZenith: { value: this.skyState.skyZenith.clone() },
      uCloudLit: { value: this.skyState.cloudLit.clone() },
      uCloudShadow: { value: this.skyState.cloudShadow.clone() },
      uCloudSilver: { value: this.skyState.cloudSilver.clone() },
      uSunDiscSize: { value: this.skyState.sunDiscSize },
      uStarIntensity: { value: this.skyState.starIntensity },
    };

    this.scene.background = new THREE.Color(this.skyState.skyZenith);

    if (!headless && renderer) {
      try {
        const gl = renderer.getContext();
        this.useFloatWaveRt = Boolean(
          gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
        );
      } catch {
        this.useFloatWaveRt = false;
      }

      const rtW = 768;
      const rtH = 432;
      this.reflRt = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: this.useFloatWaveRt ? THREE.HalfFloatType : THREE.UnsignedByteType,
        depthBuffer: true,
      });

      const waveOpts: THREE.RenderTargetOptions = {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        format: THREE.RGBAFormat,
        type: this.useFloatWaveRt ? THREE.HalfFloatType : THREE.UnsignedByteType,
        depthBuffer: false,
        stencilBuffer: false,
      };
      this.waveRtA = new THREE.WebGLRenderTarget(WAVE_RES, WAVE_RES, waveOpts);
      this.waveRtB = new THREE.WebGLRenderTarget(WAVE_RES, WAVE_RES, waveOpts);
      this.waveMat = createWaveSimMaterial(this.useFloatWaveRt);
      this.waveQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.waveMat ?? undefined);
      this.waveScene.add(this.waveQuad);

      const prevClearColor = new THREE.Color();
      renderer.getClearColor?.(prevClearColor);
      const prevClearAlpha = renderer.getClearAlpha?.() ?? 1;
      const prevTarget = renderer.getRenderTarget?.() ?? null;
      const neutralClear = this.useFloatWaveRt ? new THREE.Color(0, 0, 0) : new THREE.Color(0.5, 0.5, 0.5);
      renderer.setClearColor?.(neutralClear, 1);
      renderer.setRenderTarget?.(this.waveRtA);
      renderer.clear?.();
      renderer.setRenderTarget?.(this.waveRtB);
      renderer.clear?.();
      renderer.setRenderTarget?.(prevTarget);
      renderer.setClearColor?.(prevClearColor, prevClearAlpha);
    }

    // Sky Dome
    this.skyMat = createSkyDomeMaterial(
      this.sharedSkyUniforms as Parameters<typeof createSkyDomeMaterial>[0]
    );
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), this.skyMat);
    this.skyDome.name = 'InfinitySeaSkyDome';
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    // Sweeping Comets, Shooting Stars & Stardust Halos
    this.celestial = new InfinitySeaCelestial();
    const pr = !headless && typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.celestial.setPixelRatio(pr);
    this.scene.add(this.celestial.root);

    // Infinite Mirror Water Plane
    this.waterMat = createInfinityWaterMaterial(
      this.sharedSkyUniforms as Parameters<typeof createInfinityWaterMaterial>[0],
      this.useFloatWaveRt
    );
    this.waterMat.uniforms.uWaveWorldSize.value = WAVE_WORLD_SIZE;
    this.waterMat.uniforms.uWaveTexel.value = 1 / WAVE_RES;
    this.waterMat.uniforms.uMirrorSharpness.value = 0.88;
    const waterGeo = new THREE.PlaneGeometry(1300, 1300, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.name = 'InfinitySeaMirrorWater';
    this.waterMesh.position.y = 0;
    this.waterMesh.frustumCulled = false;
    this.scene.add(this.waterMesh);

    // Sparse Backlit Stardust Motes
    const motePositions = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      motePositions[i * 3 + 0] = (rng() - 0.5) * MOTE_BOX;
      motePositions[i * 3 + 1] = 0.25 + rng() * 5.8;
      motePositions[i * 3 + 2] = (rng() - 0.5) * MOTE_BOX;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    this.moteMat = createAtmosphericMotesMaterial(this.skyState.moteColor);
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);

    this.syncSkyUniforms();
    this.celestial.update(0.016, 0, this.skyState);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: this.skyState.bloomStrength,
          bloomRadius: 0.52,
          bloomThreshold: this.skyState.bloomThreshold,
          kuwaharaEnabled: false,
        });
      } catch {
        this.pipeline = null;
      }
    }

    if (camera) {
      this.prevViewPos.set(camera.position.x, camera.position.z);
      this.worldRuntime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        pipeline: this.pipeline,
        fallbackFocusPos: new THREE.Vector3(0, 3.0, -32),
      });
    }
  }

  private syncSkyUniforms(): void {
    if (!this.sharedSkyUniforms || !this.waterMat || !this.moteMat) return;
    const s = this.skyState;
    this.sharedSkyUniforms.uSunDir.value.copy(s.sunDir);
    this.sharedSkyUniforms.uSunCore.value.copy(s.sunCore);
    this.sharedSkyUniforms.uSunHalo.value.copy(s.sunHalo);
    this.sharedSkyUniforms.uHorizonWarm.value.copy(s.horizonWarm);
    this.sharedSkyUniforms.uHorizonScatter.value.copy(s.horizonScatter);
    this.sharedSkyUniforms.uSkyMid.value.copy(s.skyMid);
    this.sharedSkyUniforms.uSkyZenith.value.copy(s.skyZenith);
    this.sharedSkyUniforms.uCloudLit.value.copy(s.cloudLit);
    this.sharedSkyUniforms.uCloudShadow.value.copy(s.cloudShadow);
    this.sharedSkyUniforms.uCloudSilver.value.copy(s.cloudSilver);
    this.sharedSkyUniforms.uSunDiscSize.value = s.sunDiscSize;
    this.sharedSkyUniforms.uStarIntensity.value = s.starIntensity;
    this.waterMat.uniforms.uWaterShallow.value.copy(s.waterShallow);
    this.waterMat.uniforms.uWaterFloor.value.copy(s.waterFloor);
    this.moteMat.uniforms.uColor.value.copy(s.moteColor);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(s.skyZenith);
    }
  }

  private stepWaveSimulation(
    delta: number,
    elapsed: number,
    camX: number,
    camZ: number
  ): void {
    if (!this.boundRenderer || !this.waveMat || !this.waveRtA || !this.waveRtB || !this.waterMat) {
      return;
    }

    const dx = camX - this.prevViewPos.x;
    const dz = camZ - this.prevViewPos.y;
    const movedDist = Math.hypot(dx, dz);
    this.prevViewPos.set(camX, camZ);

    let posAx = -1;
    let posAz = -1;
    let strA = 0;
    let radA = 0.02;

    if (movedDist > 0.015) {
      posAx = 0.5;
      posAz = 0.5;
      strA = -Math.min(0.14, movedDist * 0.85);
      radA = 0.026;
    } else if (elapsed >= this.nextAmbientDropTime) {
      this.nextAmbientDropTime = elapsed + 2.35 + (this.ambientDropSeq % 3) * 0.45;
      const angle = this.ambientDropSeq * 1.9;
      this.ambientDropSeq++;
      posAx = 0.5 + (Math.cos(angle) * 6.5) / WAVE_WORLD_SIZE;
      posAz = 0.5 + (Math.sin(angle) * 6.5) / WAVE_WORLD_SIZE;
      strA = -0.062;
      radA = 0.023;
    }

    this.waveMat.uniforms.tPrev.value = this.waveRtA.texture;
    this.waveMat.uniforms.uTexel.value.set(1 / WAVE_RES, 1 / WAVE_RES);
    this.waveMat.uniforms.uUvOffset.value.set(dx / WAVE_WORLD_SIZE, dz / WAVE_WORLD_SIZE);
    this.waveMat.uniforms.uDamping.value = Math.pow(0.985, delta * 60);
    this.waveMat.uniforms.uDropPosA.value.set(posAx, posAz);
    this.waveMat.uniforms.uDropStrengthA.value = strA;
    this.waveMat.uniforms.uDropRadiusA.value = radA;
    this.waveMat.uniforms.uDropPosB.value.set(-1, -1);
    this.waveMat.uniforms.uDropStrengthB.value = 0;
    this.waveMat.uniforms.uDropRadiusB.value = 0.02;

    const prevTarget = this.boundRenderer.getRenderTarget();
    this.boundRenderer.setRenderTarget(this.waveRtB);
    this.boundRenderer.render(this.waveScene, this.waveCamera);
    this.boundRenderer.setRenderTarget(prevTarget);

    const tmp = this.waveRtA;
    this.waveRtA = this.waveRtB;
    this.waveRtB = tmp;

    this.waterMat.uniforms.tWave.value = this.waveRtA.texture;
    this.waterMat.uniforms.uWaveCenter.value.set(camX, camZ);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.initialized || this.disposed) return;
    const dt = Math.min(Math.max(deltaTime, 0.001), 0.05);
    this.lastDeltaTime = dt;
    this.lastElapsedTime = elapsedTime;

    if (this.sharedSkyUniforms) {
      this.sharedSkyUniforms.uTime.value = elapsedTime;
    }

    dampSkyState(this.skyState, INFINITY_SKY_PRESETS[this.targetPresetId], 3.2, Math.min(0.24, dt));
    this.syncSkyUniforms();
    this.celestial?.update(dt, elapsedTime, this.skyState);

    const camPos = this.boundCamera ? this.boundCamera.position : this.fallbackCamPos;
    if (this.waterMesh) {
      this.waterMesh.position.set(camPos.x, 0, camPos.z);
    }
    if (this.motes && this.moteMat) {
      this.motes.position.set(camPos.x, 0, camPos.z);
      this.moteMat.uniforms.uTime.value = elapsedTime;
    }
    this.stepWaveSimulation(dt, elapsedTime, camPos.x, camPos.z);

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, elapsedTime);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.initialized || this.disposed) return;

    if (this.reflRt && this.waterMat && this.skyMat && this.celestial && this.skyDome && this.waterMesh) {
      this.reflCamera.fov = camera.fov;
      this.reflCamera.aspect = camera.aspect;
      this.reflCamera.near = camera.near;
      this.reflCamera.far = camera.far;
      this.reflCamera.updateProjectionMatrix();

      camera.getWorldDirection(this.lookDirScratch);
      this.reflCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
      this.reflTarget.set(
        camera.position.x + this.lookDirScratch.x * 50,
        -(camera.position.y + this.lookDirScratch.y * 50),
        camera.position.z + this.lookDirScratch.z * 50
      );
      this.reflCamera.up.set(0, 1, 0);
      this.reflCamera.lookAt(this.reflTarget);
      this.reflCamera.updateMatrixWorld();
      this.reflCamera.matrixWorldInverse.copy(this.reflCamera.matrixWorld).invert();
      this.reflMatrix.multiplyMatrices(
        this.reflCamera.projectionMatrix,
        this.reflCamera.matrixWorldInverse
      );
      this.waterMat.uniforms.uReflectionMatrix.value.copy(this.reflMatrix);

      const prevTone = renderer.toneMapping;
      const prevTarget = renderer.getRenderTarget?.() ?? null;
      renderer.toneMapping = THREE.NoToneMapping;
      this.skyMat.uniforms.uApplyOutput.value = 0.0;
      this.celestial.setApplyOutput(0.0);
      this.skyDome.position.copy(this.reflCamera.position);
      this.celestial.root.position.copy(this.reflCamera.position);
      this.waterMesh.visible = false;
      if (this.motes) this.motes.visible = false;
      renderer.clippingPlanes = [this.waterClipPlane];
      renderer.setRenderTarget(this.reflRt);
      renderer.clear();
      renderer.render(this.scene, this.reflCamera);
      renderer.setRenderTarget(prevTarget);
      renderer.clippingPlanes = [];
      this.waterMesh.visible = true;
      if (this.motes) this.motes.visible = true;
      renderer.toneMapping = prevTone;
      this.waterMat.uniforms.tReflection.value = this.reflRt.texture;

      this.skyMat.uniforms.uApplyOutput.value = this.pipeline ? 0.0 : 1.0;
      this.celestial.setApplyOutput(this.pipeline ? 0.0 : 1.0);
      this.waterMat.uniforms.uApplyOutput.value = this.pipeline ? 0.0 : 1.0;
    }

    if (this.skyDome) {
      this.skyDome.position.copy(camera.position);
    }
    if (this.celestial) {
      this.celestial.root.position.copy(camera.position);
    }

    if (this.pipeline) {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (newConfig.wind && this.sharedSkyUniforms && typeof newConfig.wind.speed === 'number') {
      this.sharedSkyUniforms.uCloudSpeed.value = Math.max(0, Math.min(3.0, newConfig.wind.speed));
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getInfinitySeaHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    return {
      position: new THREE.Vector3(0, 1.85, 18),
      lookAt: new THREE.Vector3(0, 3.2, -48),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: 420,
      center: new THREE.Vector3(0, 0, 0),
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    return [
      {
        name: 'Chân Trời Sao Chổi',
        position: new THREE.Vector3(0, 1.85, 18),
        lookAt: new THREE.Vector3(0, 6.0, -80),
        region: 'Biển Gương Trung Tâm',
        dwellTime: 7,
      },
      {
        name: 'Sóng Gợn Gương Cực',
        position: new THREE.Vector3(24, 2.2, -16),
        lookAt: new THREE.Vector3(-28, 3.5, -90),
        region: 'Biển Gương Đông',
        dwellTime: 6,
      },
      {
        name: 'Toàn Cảnh Thiên Hà Gương',
        position: new THREE.Vector3(-28, 12.0, 34),
        lookAt: new THREE.Vector3(0, 2.5, -40),
        region: 'Trên Cao',
        dwellTime: 7,
      },
    ];
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.celestial?.dispose();
    this.celestial = null;
    this.waveRtA?.dispose();
    this.waveRtA = null;
    this.waveRtB?.dispose();
    this.waveRtB = null;
    this.reflRt?.dispose();
    this.reflRt = null;
    this.boundRenderer = null;
    this.boundCamera = null;

    ThreeResourceDisposer.disposeHierarchy(this.waveScene);
    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
