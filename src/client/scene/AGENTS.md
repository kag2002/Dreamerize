# Dreamerize 3D Scene Craft Bar (Directory Rule for `src/client/scene/`)

When creating, editing, or auditing any 3D map, builder, shader, or texture inside `src/client/scene/`:

1. **Zero Floating & Zero Physics Bugs (P0)**:
   - Never place single grass blades starting at `y = 0`; use multi-blade curved tufts rooted down to `y = -0.22` and seated at `Math.min(gy, hL, hR, hD, hU) - 0.04`.
   - Extend retaining skirts of hillside plinths, terraces, kiosks, and staircases `-4.0m` to `-10.0m` below the lowest footprint terrain sample.
   - Anchor every hanging lantern, sign, bell, or stalactite physically to a beam/rod/vault (never floating in open air or inside skylights); seat boats with a submerged hull draft and waterfront steps/reeds cleanly below `WATER_LEVEL`.
2. **Organic Randomness Over Primitives (P1)**:
   - Never use stacked cones, smooth spheres, flat pancake discs, or raw `IcosahedronGeometry(r, 0)` blobs for foreground/mid-ground trees or flowers. Use seeded per-tree asymmetric trunk curves, flared roots, multi-tier forked branches, and botanical alpha-tested leaf-card sprays (`createBotanicalLeafAtlasTexture`) or dense (20-30+) irregular branch-anchored foliage clusters.
   - Never use smooth pill/capsule rocks or mushroom green caps on karsts. Use stratified crags (`createHaLongKarstGeometry`, `createSculptedRockGeometry(..., detail = 2)`) with flanking buttresses and irregular clinging scrub.
   - Avoid razor-sharp un-beveled `BoxGeometry` for prominent stone/brick walls and plinths; prefer beveled/undulated masonry (`createWeatheredWallGeometry`) with trim moldings and world-space UVs.
3. **360° Architecture, Color Harmony & "Look-Up Awe" (Art, Film & Game Craft)**:
   - Every monument/building must follow **Đế - Thân - Mái** (stepped weathered plinth, recessed `>= 0.15m` doors/windows with columns/brackets across ALL 4 facades, expressive curved roof eaves & finials) and detailed soffits/rafters for upward player gazes (`+22°..+40°`).
   - Obey **60-30-10 color harmony** with warm key light vs cool shadow fill and smooth atmospheric perspective; never ship neon oversaturated broad surfaces, blinding blown-out pure-white walls, or moiré-prone flat plaza grids.
   - Maintain clear landmark sightlines ("weenies") and awe-inspiring vertical framing wherever the player walks and looks up.
4. **PBR Grain, Moss & Weathering (P2)**:
   - Never ship large flat untextured `vertexColors` surfaces or glossy natural materials (`roughness < 0.65` on rock/moss/bark/foliage). Apply PBR `map`/`normalMap`/`roughnessMap` and `applyWorldSpaceWeathering`.
   - Never use periodic `sin(worldPos)` waves for procedural rock/moss shaders (causes zebra striping); use 3D hash value-noise fBm.
5. **Performance, Verification & QC Workflow Scope**:
   - Batch static parts via `PartsBuilder`/`mergeNormalized`, repeat foliage via `InstancedMesh`, and register new materials in `ctx.extraMaterials` / `ResourceScope`.
   - Always run `pnpm lint && pnpm vitest run tests/unit/worldArchitectureHygiene.test.ts` after edits.
   - **Targeted fixes** (small bug fixes, parameter tuning, isolated shader/prop tweaks): follow P0-P2 above and run focused visual verification without needing the full multi-pass harness.
   - **Major map builds, full visual QC audits, or multi-pass polish**: load and follow **`world-3d-qc-craft`** (`.agents/skills/world-3d-qc-craft/SKILL.md`), benchmark landmarks 1:1 against real-world reference photos (sourced via `search_web` or a local reference directory passed via `--ref-dir=<path>`) targeting `>= 9.0/10`, track passes via `qc-session-manager.mjs`, and provide embedded proof screenshots before finishing.
