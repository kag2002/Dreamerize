---
name: dreamerize-mobile-perf-and-quality
description: Mobile/iPhone 13 and multiplayer performance and visual quality engineering guide for Dreamerize. Use when optimizing FPS, JS Heap, VRAM, draw calls, triangles, load time, post-processing, KTX2/GLB assets, WebSocket bandwidth, or multitasking behavior across Three.js worlds.
---

# Dreamerize Mobile Performance & Visual Quality

Use this guide whenever optimizing 3D worlds, rendering pipelines, textures, multiplayer networking, or asset delivery in Dreamerize.

## Core Principles

1. **Preserve 100% desktop visual quality**: Gate aggressive mobile trade-offs behind `isMobileOrTabletDevice()` or `qualityTier === 'low'`. Desktop keeps full `UnrealBloomPass`, full texture resolution (`512/1024/2048`), full anisotropy (`<= 8`), and full `streamingMode = 'all'`.
2. **Never touch `SpaceViewer.tsx` line ceiling**: `tests/unit/worldArchitectureHygiene.test.ts` enforces legacy monolith ceilings. Put reusable logic in modular files under `src/client/scene/framework/`, `src/client/scene/postprocessing/`, or `src/client/scene/textures/`.
3. **Verify with real metrics, not guesses**: Always run `pnpm lint`, targeted unit tests, and the realistic iPhone 13 benchmark (30 players + roaming + chill music + app switching) after every change.

## Rendering & Memory Architecture

### Post-Processing (`CinematicPipeline.ts` & `DualKawaseBloomPass.ts`)
- Desktop (`medium`/`high`/`ultra`): `UnrealBloomPass` + `AutoExposure` 1x1 ping-pong + `NaturalPhotorealShader`.
- Mobile (`low`): disable `UnrealBloomPass` and `AutoExposure` ping-pong, keep `NaturalPhotorealShader` `uStrength = 0.0` (AgX only, zero FXAA depth sampling), and enable `DualKawaseBloomPass` at `resolutionScale: 0.33`. Gives smooth cinematic bloom on iPhone 13 without tanking FPS.

### Static Geometry Batching & Merging
- `StaticMeshMerger.ts`: lossless leaf-mesh merge by material. Mark animated objects with `userData.animated = true`; group interactive exhibits by `groupByUserDataKey` (e.g., `ceramicArtifactId`) and mutate `readonly` clickable arrays in place (`.length = 0; .push(...)`).
- `BatchedStaticMeshBuilder.ts`: uses `THREE.BatchedMesh` (`r173+`) with `perObjectFrustumCulled = true`, **`minGroupSize: 8`**, and **ref-counted `geo.dispose()`** for unshared source geometries. Skip transparent, `ShaderMaterial`, `InstancedMesh`, `SkinnedMesh`, and interactive meshes.

### GPU Memory & Compression (`GpuMemoryOptimizer.ts`)
- Run order on mobile inside `WorldRuntime`:
  1. `capTextureAnisotropy(target, 4)`
  2. `applyBakedGroundAndCavityAO(target, mobileGeoOpts)`
  3. `batchStaticMeshesByMaterial(target, mobileGeoOpts)`
  4. `foliageImpostorLod.registerFromRoot(target)`
  5. `quantizeStaticAttributesToFloat16(target, mobileGeoOpts)`
  6. `releaseStaticCpuGeometryBuffers(target, mobileGeoOpts)`
- `quantizeStaticAttributesToFloat16`: converts static `normal` and in-range `uv` (`[-32, 32]`) to `Float16BufferAttribute`. Skips tiled UVs outside `[-32, 32]`.
- `releaseStaticCpuGeometryBuffers`: releases CPU TypedArrays immediately after GPU upload via `BufferAttribute.onUpload`. Only touches `SAFE_STATIC_ATTR_NAMES` (`position`, `normal`, `uv`, `uv1`, `color`, `tangent`) + `index`.

### Quality Upgrades at Low/Zero Runtime Cost
- `BakedVertexAO.ts`: bakes ground-contact and hemisphere cavity AO into existing `color` vertex attributes (only touches opaque static meshes that already have `vertexColors: true`). Zero runtime GPU cost.
- `ProceduralIblFallback.ts`: bakes a one-shot sky-ground PMREM environment map for worlds lacking custom `scene.environment` (`ceramic-world`, `mother-of-pearl-world`, `vietnam-heritage`). Always disposes temporary dome/PMREM objects immediately.
- `CascadedShadowController.ts`: wraps `three/examples/jsm/csm/CSM.js` with mobile (2 cascades, 1024px, far cascade cadence every 3 frames) and desktop (3 cascades, 2048px) presets.

### Foliage & Distance LOD
- `FoliageImpostorLod.ts`: partitions heavy static `InstancedMesh` foliage (`>= 120k` total tris) into near full-detail (`<= 65m`) and far 4-triangle crossed-quad impostors (`65m..460m`). Cut `wind-chime-sanctuary` from `9.25M` down to `5.82M` triangles at 60 FPS.

### Zone Streaming & Multitasking Lifecycle
- `ZoneStreamer.ts`: supports `maxLoadedZones` and `maxHeapMB` memory-pressure capping (temporarily caps to `<= 2` zones when `performance.memory.usedJSHeapSize` exceeds threshold).
- `VietnamHeritageScene.ts`: defaults to `proximity` on mobile (`loadRadius: 260`, `unloadRadius: 330`, `maxLoadedZones: 3`, `maxHeapMB: 220`), `all` on desktop.
- `SpaceEngine.ts`:
  - `visibilitychange` pauses `requestAnimationFrame` and stops `clock` when hidden; on return restores `clock.elapsedTime` monotonically after `clock.start()`.
  - Mobile adaptive DPR: step down `-0.10` when `< 40 FPS` for `1.2s`, floor `0.72`; step up `+0.08` when `> 55 FPS` for `4.0s`. Call `recordUserActivity()` on touch/zoom inputs.
  - Propagates `qualityTier` on mobile (`this.userSelectedQuality || isMobileOrTabletDevice()`).
- `BatteryPowerManager.ts`: `mobileIdleChill` gently paces mobile performance mode to 30 FPS after 15s idle (instant 60 FPS wake on activity) so listening to chill music saves battery and heat.
- `AudioManager.ts`: auto-resumes `activeMediaElement.play()` on visibility return if iOS paused audio during app switching.

### Texture & Cutout Budgets
- `pbrTextures.ts`: `defaultPbrSize` uses `256` on mobile vs `512` on desktop; anisotropy capped to `4` on mobile vs `8` on desktop.
- `hueImperialPbrTextures.ts`: mobile caps at `256` (for 512/1024 desktop) and `512` (for 2048 desktop). Always preserve exact aspect ratio on non-square strips (`w=512, h=64` for 8:1; `w=512, h=256` for 2:1).
- `OriginalCutoutProcessor.ts`: `loadHtmlImage` awaits `img.decode()` to move PNG/JPEG decompression off the main JS thread.
- `DongHoArtworkScenery.ts` & `WoodblockStampFactory.ts`: mobile cutout `maxDim <= 256`, `anisotropy <= 4`, `160ms` yield, `450ms` initial delay.
- `PbrTextureWorkerPool.ts`: `OffscreenCanvas` Web Worker pool transferring `ImageBitmap` zero-copy (falls back to `DataTexture` in Node/legacy browsers).

## Multiplayer & Network Scaling
- `InstancedCrowdRenderer.ts` & `AvatarManager.ts`: mobile adaptive hero budget (`24` / `18` / `12`), rest rendered via instancing.
- `RoomManager.ts`: 10Hz broadcast throttle at `> 16` players, binary delta at `> 12` players, and spatial AoI filtering (`180m`) when `playerCount > 20` and room span exceeds `180m`.
- `CrowdDeltaCodec.ts`: 12-byte Int16 quantized records (`±320m`, `<= 0.015m` error, auto fallback to 20-byte float32 when out of range).
- `PixelAvatarEntity.ts`: client-side snapshot interpolation smooths movement between 10Hz updates.

## Asset Pipelines (KTX2, gltfpack, R2)
- **KTX2 / Basis Universal** (`public/libs/basis/basis_transcoder.{js,wasm}`):
  - Run `pnpm textures:ktx2` (uses native `toktx` if installed, otherwise local `sharp` + `ktx2-encoder` WASM).
  - Generates `<image>.ktx2`, `public/textures/ktx2-manifest.json`, and `src/client/scene/textures/ktx2Manifest.ts` for synchronous frame-0 detection in `Ktx2TextureManager.ts`.
  - Use `loadTextureWithKtx2Fallback(url, opts)` in texture loaders (auto-falls back to `.jpg/.png` in browser and to a 1x1 `DataTexture` placeholder in headless Node/Vitest).
- **Meshopt GLB Packing**:
  - Run `pnpm glb:pack --input <in.glb> --output <out.glb>` or `node scripts/optimize-glb.mjs --dir <folder>` (uses local `gltfpack` devDependency).
- **Cloudflare R2 Sync**:
  - Heavy binary media should be synced via `pnpm media:sync-r2` (`scripts/sync-media-r2.mjs`) rather than committed bloated to git.

## Hard-Won Pitfalls (Do Not Repeat)

1. **Never clear `InstancedBufferAttribute`s in `GpuMemoryOptimizer`**: doing so broke `misty-forest` (`troutRippleAgeAttr`) with 622 WebGL errors (`buffer attribute array buffer does not match original size`). Only clear `SAFE_STATIC_ATTR_NAMES` + `index`.
2. **Never run `GpuMemoryOptimizer` on `THREE.BatchedMesh` or set `minGroupSize < 8`**: `BatchedMesh` manages internal packed buffers and allocates 2 internal `DataTexture`s per batch. Too many tiny batches explode texture count and JS Heap.
3. **Never call fire-and-forget `renderer.compileAsync(zoneGroup)` on dynamically streamed zones in Three.js r173**: unloading a zone mid-compile throws `Cannot read properties of undefined (reading 'isReady')`. Only run `compileAsync` once on full initial map load in `SpaceEngine.ts`.
4. **Never forget monotonic `clock.elapsedTime` on `visibilitychange` return**: `clock.start()` resets `elapsedTime` to `0` and breaks animations/shaders. Save `prevElapsed` before `clock.start()` and restore it after.
5. **Always guard `typeof document === 'undefined'` in texture loaders**: without it, importing scenes under Node/Vitest crashes with `ReferenceError: document is not defined`.
6. **Never blindly halve canvas height in `hueImperialPbrTextures.ts`**: check how `S` is computed (`S = h / 256` or `S = w / 1024`) so non-square strips do not clip or squash.
7. **Always dispose `THREE.BufferGeometry` via ref-counting after `BatchedMesh.addGeometry()`**: `BatchedMesh` copies vertices into its own buffer; only call `geo.dispose()` when no remaining unbatched mesh references that geometry UUID.
8. **Always probe capabilities cleanly**: `RendererCapabilities.ts` publishes `window.__rendererCapabilities` (`webgpuAvailable`, `webgl2`, `batchedMeshSupported`, `float16Supported`, compressed texture formats) before attempting future WebGPU/TSL migrations.

## Verification Checklist
1. Typecheck: `pnpm lint` (must exit 0).
2. Unit tests:
   ```bash
   pnpm vitest run tests/unit/dualKawaseBloom.test.ts tests/unit/batchedAndBakedAo.test.ts tests/unit/foliageImpostorLod.test.ts tests/unit/csmAndWorkerPool.test.ts tests/unit/ktx2AndCapabilities.test.ts tests/unit/proceduralIblFallback.test.ts tests/unit/gpuMemoryOptimizer.test.ts tests/unit/batteryPowerManager.test.ts tests/unit/crowdStudyScaling.test.ts
   ```
3. Run WebSocket 60-client stress test and realistic iPhone 13 benchmark (30 players + roaming + chill music + app switch). Confirm `errors: 0`, `contextLost: false`, `audioActive: true`, `pausedWhileHidden: true`, and `resumedAfterReturn: true` on all tested worlds.

### Worst-Case Hotspot & Playtest Discipline
- Always profile at the densest viewpoint and active roaming path (not an empty sky corner), and report BEFORE vs AFTER FPS, p95/max frame time (ms), draw calls, triangles, and JS Heap.
- Pair performance benchmarks with active playtesting (walk, jump, fly, cross zone boundaries, trigger interactions, play music, switch tabs/apps) so grounding, collision, streaming, and WebGL errors surface before sign-off.
- When running multi-round autonomous or `/goal` sessions, end with an honest list of both verified gains and remaining bottlenecks.
