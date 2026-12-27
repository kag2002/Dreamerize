# AGENTS.md - Dreamerize Codebase Guide

Quick-reference map for AI agents and developers to navigate Dreamerize without scanning large files unnecessarily.

## Tech Stack & Commands
- **Runtime**: React 18 + Vite + Three.js (`src/client`), Express + WebSocket + SQLite / PostgreSQL (Drizzle ORM) + Redis (`src/server`), optional Go backend service (`server-go/`), and shared Zod schemas/types (`src/shared`).
- **Package manager**: `pnpm`
- **Verify changes**:
  - Typecheck: `pnpm lint` (`tsc --noEmit`)
  - Unit & integration tests: `pnpm test` (`vitest run`)
  - Single test file: `pnpm vitest run tests/unit/<name>.test.ts`
  - Architecture hygiene check: `pnpm vitest run tests/unit/worldArchitectureHygiene.test.ts`
  - Full build: `pnpm build`
  - Dev server: `pnpm dev` (Vite client on `:5173`, Express API on `:3000`)

## Directory Map
- `src/client/components/`
  - `viewer/SpaceViewer.tsx`: main 3D canvas host, camera/movement loop, HUD bindings (large file; grep for section/hook names before reading).
  - `multiplayer/RoomOverlayHUD.tsx`: multiplayer chat, emotes, voice, room controls.
  - `moat/`: sanctuary moat drawer and public profile pages.
  - `landing/`: landing page and hero sections.
  - `admin/`, `auth/`, `rules/`: admin dashboard, auth modals, rules UI.
- `src/client/core/`: spatial core (`WorldRegistry`, `SpatialAdapter`, `ReadOnlySpatialState`, `SpatialEventBus`, `TelemetryBridge`).
- `src/client/scene/`
  - `framework/`: shared world infrastructure:
    - `SpaceCatalog.ts` / `SpaceCatalogMeta.ts`: source of truth for all lazy-loaded worlds (`import()` per world).
    - `BaseWorldScene.ts`, `WorldRuntime.ts`, `ZoneStreamer.ts`, `VisibilityAndShadowController.ts`
    - `MaterialLibrary.ts`, `PartsBuilder.ts`, `BotanicalTreeBuilder.ts`, `TerrainChunkBuilder.ts`, `ResourceScope.ts`
    - `math.ts`: `clamp01`, `lerp`, `smoothstep`, `mulberry32` (seeded PRNG), `noise2D`
    - `MultiAngleQcAgent.ts`: multi-angle QC metrics harness
  - `environments/`: one domain folder per world (see `SpaceCatalogMeta.ts` for the live registered list; never hardcode total world counts in docs or tests).
  - `shaders/`: shared (`livingNatureSystem.ts`, etc.) and per-world GLSL shaders.
  - `textures/`: procedural PBR texture generators (`pbrTextures.ts`, `hueImperialPbrTextures.ts`, etc.).
  - `audio/`: `AudioManager.ts`, `ProceduralAmbientSynth.ts`.
  - `postprocessing/`: `CinematicPipeline.ts`.
- `src/server/`: Express app (`app.ts`), routes (`routes/`), DB layer (`db/` with SQLite and Drizzle PostgreSQL schemas/migrations), realtime WS (`realtime/`), middleware (`middleware/`), services (`services/`), and infra (`infra/`).
- `server-go/`: Go companion backend service (`cmd/`, `internal/`).
- `src/shared/`: Zod schemas (`schemas/`), types (`types/`), i18n, moderation, simulation.
- `tests/`: `unit/`, `integration/`, `e2e/` (Vitest + Playwright).

## Engineering Conventions
1. **Keep files modular**: Target cohesive, domain-named modules under `500-800` lines (prefer `<= 500` for new modules; avoid generic `part01..part99` filenames). Legacy monolith ceilings are enforced in `tests/unit/worldArchitectureHygiene.test.ts`.
2. **Deterministic procedural generation**: Always use `mulberry32(seed)` from `src/client/scene/framework/math.ts` in scene/terrain/prop builders instead of `Math.random()`, so visual QC and snapshot tests are reproducible.
3. **Reuse framework primitives**: Use `MaterialLibrary`, `ResourceScope`, `BotanicalTreeBuilder`, `PartsBuilder`, and `SpaceCatalog` lazy loading when adding or editing worlds.
4. **Dispose GPU resources**: Register geometries, materials, and textures with `ResourceScope` or dispose in `dispose()`.
5. **Avoid `as any` / `@ts-ignore`**: Prefer narrow types or typed helper interfaces (budget enforced in `worldArchitectureHygiene.test.ts`).
6. **Heavy static assets**: `public/music/` (~126MB) is excluded from search via `.rgignore`; avoid committing additional large binary media directly to git.

## Token-Saving Navigation Tips
- Never read entire 3,000+ line files (`LanternNightScene.ts`, `SpaceViewer.tsx`, `vietnam/*Builder.ts`, `shaders/*Shader.ts`) unless strictly required. Grep for exported symbols, method names, or landmark IDs first, then read targeted line ranges.

## Project Skills
Load the matching skill under `.agents/skills/<name>/SKILL.md` before running these workflows:
- `world-3d-qc-craft`: 3D world visual QC, architectural review, and photorealistic polish loops (loads rubrics from `references/`).
- `dreamerize-rank-assets`: rank emblems, streak badges, and title medallion SVGs under `public/assets/ranks/`.
- `dongho-sprite-separation-qc`: Dong Ho sprite isolation, RGBA extraction, dual-matte QC, and `WoodblockStampFactory.ts` wiring.
- `dreamerize-map-music-pipeline`: 25-track ambient music conversion (`.m4a`), `audioConfig` / `worldAudioFallbacks` / `seed.ts` wiring.
- `gemini-web-multi-tab-batch`: multi-tab Gemini Web image/music batch automation via Chrome DevTools MCP.
- `dreamerize-docker-and-assets`: `Dockerfile` optimization, `VITE_MEDIA_CDN_URL` music stripping, Docker disk cleanup, and safe `public/` asset pruning.
- `dreamerize-mobile-perf-and-quality`: mobile/iPhone 13 and multiplayer performance, Dual-Kawase bloom, `BatchedMesh`, Float16/CPU buffer release, foliage impostor LOD, KTX2/gltfpack pipelines, and hard-won Three.js r173 pitfalls.
