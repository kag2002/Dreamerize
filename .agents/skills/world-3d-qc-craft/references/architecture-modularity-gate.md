# Architecture, Modularity & Token-Cost Gate for 3D Maps

Apply these rules whenever creating a new map or upgrading an existing map in `src/client/scene/environments/`.

## 1. Modularity & Naming (Zero Monoliths, Zero `part01..99`)
- **Domain-named files only**: Name builder modules by landmark or subsystem (e.g. `onePillarPagoda.ts`, `skyLanternConstellations.ts`, `atmosphereControl.ts`). **Never** create `part01.ts..part99.ts`.
- **File & function budgets**: Keep new builder files under **500-800 lines** (prefer `<= 500` lines for new modules) and individual builder functions under **~300 lines**. Split large landmarks into `helpers.ts` + per-landmark modules with a thin barrel file. Legacy monolith ceilings are guarded in `tests/unit/worldArchitectureHygiene.test.ts`.
- **Orchestrator pattern**: The main `*Scene.ts` file should only orchestrate `init()`, `update()`, `updateConfig()`, `getPointsOfInterest()`, and `dispose()`, delegating heavy geometry and subsystem builds to `builders/`.

## 2. Deterministic Math & PRNG (Zero Duplicates, Zero Static `Math.random()`)
- Always import `mulberry32`, `clamp01`, `lerp`, `smoothstep`, and `noise2D` from `src/client/scene/framework/math.ts`.
- **Never** redefine local `function mulberry32`, `clamp01`, `lerp`, or `smoothstep`.
- **Never** call `Math.random()` during static geometry, terrain, foliage, or initial particle-buffer generation (use `mulberry32(seed)` so 1:1 visual QC plates and snapshot tests are 100% reproducible).

## 3. Scale, Lazy Loading & Chunk Hygiene
- Register every map via lazy `import()` in `src/client/scene/framework/SpaceCatalog.ts`.
- If a map's production bundle approaches `> 500 kB`, split its regional/subsystem folders in `vite.config.ts` (`manualChunks`).
- Never hardcode total map counts in tests (use `toBeGreaterThanOrEqual(...)` or catalog metadata).

## 4. Mandatory Verification Command
```bash
pnpm lint && pnpm vitest run tests/unit/worldArchitectureHygiene.test.ts
```
