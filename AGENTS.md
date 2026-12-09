# AGENTS.md — Dreamerize Codebase Guide

Quick-reference map for AI agents and developers to navigate Dreamerize without scanning large files unnecessarily.

## Tech Stack & Commands
- **Runtime**: React 18 + Vite + Three.js (`src/client`), Express + WebSocket + SQLite (`src/server`), shared Zod schemas/types (`src/shared`).
- **Package manager**: `pnpm`
- **Verify changes**:
  - Typecheck: `pnpm lint` (`tsc --noEmit`)
  - Unit & integration tests: `pnpm test` (`vitest run`)
  - Single test file: `pnpm vitest run tests/unit/<name>.test.ts`
  - Full build: `pnpm build`
  - Dev server: `pnpm dev` (Vite client on `:5173`, Express API on `:3000`)

## Directory Map
- `src/client/components/`
  - `viewer/SpaceViewer.tsx` — main 3D canvas host, camera/movement loop, HUD bindings (large file; use grep for section/hook names before reading).
  - `multiplayer/RoomOverlayHUD.tsx` — multiplayer chat, emotes, voice, room controls.
  - `moat/` — sanctuary moat drawer & public profile pages.
  - `admin/`, `auth/`, `rules/` — admin dashboard, auth modals, rules UI.
- `src/client/core/` — spatial core (`WorldRegistry`, `SpatialAdapter`, `ReadOnlySpatialState`, `SpatialEventBus`, `TelemetryBridge`).
- `src/client/scene/`
  - `framework/` — shared world infrastructure:
    - `SpaceCatalog.ts` / `SpaceCatalogMeta.ts` — lazy-loaded map registry (`import()` per world).
    - `BaseWorldScene.ts`, `WorldRuntime.ts`, `ZoneStreamer.ts`, `VisibilityAndShadowController.ts`
    - `MaterialLibrary.ts`, `PartsBuilder.ts`, `BotanicalTreeBuilder.ts`, `TerrainChunkBuilder.ts`, `ResourceScope.ts`
    - `math.ts` — `clamp01`, `smoothstepJS`, `mulberry32` (seeded PRNG), `noise2D`
    - `MultiAngleQcAgent.ts` — multi-angle QC metrics harness
  - `environments/` — 11 worlds, one folder each:
    - `breezyMeadow/`, `cosmic-upgrade/`, `ghibliValley/`, `infinityCastle/`, `inkWash/`, `lanternNight/`, `mistyForest/`, `paradise/`, `starryNight/`, `vanGoghSunflower/`, `vietnam/`, `windChime/`
  - `shaders/` — shared (`livingNatureSystem.ts`, etc.) and per-world GLSL shaders.
  - `textures/` — procedural PBR texture generators (`pbrTextures.ts`, `hueImperialPbrTextures.ts`, etc.).
  - `audio/` — `AudioManager.ts`, `ProceduralAmbientSynth.ts`.
  - `postprocessing/` — `CinematicPipeline.ts`.
- `src/server/` — Express app (`app.ts`), routes (`routes/`), SQLite DB (`db/`), realtime WS (`realtime/`), middleware (`middleware/`).
- `src/shared/` — Zod schemas (`schemas/`), types (`types/`), i18n, moderation, simulation.
- `tests/` — `unit/`, `integration/`, `e2e/` (Vitest + Playwright).

## Engineering Conventions
1. **Keep files modular**: Prefer cohesive modules under ~500 lines named by domain function (avoid generic `part01..part09` filenames).
2. **Deterministic procedural generation**: Always use `mulberry32(seed)` from `src/client/scene/framework/math.ts` in scene/terrain/prop builders instead of `Math.random()`, so visual QC and snapshot tests are reproducible.
3. **Reuse framework primitives**: Use `MaterialLibrary`, `ResourceScope`, `BotanicalTreeBuilder`, `PartsBuilder`, and `SpaceCatalog` lazy loading when adding or editing worlds.
4. **Dispose GPU resources**: Register geometries, materials, and textures with `ResourceScope` or dispose in `dispose()`.
5. **Avoid `as any` / `@ts-ignore`**: Prefer narrow types or typed helper interfaces.
6. **Heavy static assets**: `public/music/` (~126MB) is excluded from search via `.rgignore`; do not commit additional large binary media directly to git if avoidable.

## Token-Saving Navigation Tips
- Never read entire 3,000+ line files (`LanternNightScene.ts`, `SpaceViewer.tsx`, `vietnam/*Builder.ts`, `shaders/*Shader.ts`) unless strictly required. Grep for exported symbols, method names, or landmark IDs first, then read targeted line ranges.
- For 3D visual QC workflows, use `.agents/skills/world-3d-qc-craft/SKILL.md` (which loads detailed rubrics and recipes on demand from `references/`).
