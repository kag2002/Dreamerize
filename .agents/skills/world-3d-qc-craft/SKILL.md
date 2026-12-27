---
name: world-3d-qc-craft
description: >-
  Ultra-strict photorealistic 1:1 real-photo comparison, object-level 3D world QC,
  architectural 360° review, fine-art color harmony, film-directing "Look-Up Awe" cinematography,
  AAA game sightlines, unlimited-loop checkpointing, and quota-aware 5%-reserve/reset resume
  harness for all Dreamerize maps registered in SpaceCatalogMeta.ts. Use whenever
  auditing, polishing, building, or verifying 3D environments to photorealistic quality.
---

# 3D World Photorealism 1:1, Architecture & Unlimited-Loop QC Harness (v5.1)

This skill turns 3D world-building and polish into an **ultra-strict, forensic 1:1 photorealism-driven, unlimited-loop engineering harness** combining **quantitative pixel comparison against real-world photographs (`TexRatio`, `ContrastRatio`, `ColorSim`, `HeuristicCap`), same-camera AI-Reference Look-Dev diffing, Three.js/GLSL anti-slop craft (crown self-shadowing, glare-free metal, footprint-faded strata, directional haze), 360° architectural grammar, fine-art color theory, film directing ("Look-Up Awe"), AAA game environment design, and quota-aware 5%-reserve session checkpointing**.

## Package Map (Progressive Disclosure)

| Module | Purpose |
| :--- | :--- |
| [scripts/static-craft-lint.mjs](./scripts/static-craft-lint.mjs) | Sub-second static code linter catching `sin(pos)` zebra stripes, primitive foliage, low-detail rocks, raw large box walls, flat untextured `vertexColors`, plastic roughness, and neon oversaturated hexes. |
| [scripts/qc-harness.mjs](./scripts/qc-harness.mjs) | Universal Playwright + WebGL harness with **7 modes**: `audit` (live WebGL telemetry + floating-mesh/material scan), `grid` (N×N aerial grid), `pois` (all POIs + auto-occlusion fallback), `cinematic` (360° N/E/S/W eye-level horizons + 2 upward **"Look-Up Awe"** shots + pixel color/contrast/exposure/warm-cool analysis), `objects` (3-angle hero/ground/detail proofs), `compare` (BEFORE \| AFTER strips), and `refcompare` (**REAL PHOTO 1:1 REF \| 3D RENDER** stitched comparison plates). |
| [scripts/qc-session-manager.mjs](./scripts/qc-session-manager.mjs) | Unlimited-loop persistent state (`qc-state.json`), rolling per-pass quota burn estimator, **5% safety-reserve gate**, `weekly ≥ 10%` reset/account-switch decision engine (100% sanctioned pluggable `--usage-cmd`/`--usage-file`/CLI flags), and mathematical `check-done` exit enforcer. |
| [references/photorealism-1to1-protocol.md](./references/photorealism-1to1-protocol.md) | 1:1 real-photo sourcing (local `--ref-dir` library if present + `search_web`), **AI-Reference Loop** (same-camera image-to-image art director), 6 photorealism axes, anti-premature-stop doctrine (zero loop cap), and quota-reserve resume playbook. |
| [references/art-cinematography-gamedev.md](./references/art-cinematography-gamedev.md) | Fine-art 60-30-10 color harmony, anti-sepia warm-cool lighting & cloud shadows, atmospheric perspective, tripartite 360° architecture (Đế-Thân-Mái & undersides), film-directing "Look-Up Awe" framing, AAA game sightlines & noise budgeting. |
| [references/craft-rubric.md](./references/craft-rubric.md) | Strict 0-10 per-object scoring rubric (zero score inflation, **≥ 9.0/10 photorealism bar**), P0-P3 taxonomy, and 12 object/architecture/cinematography checklists (including crown self-shadowing, anti-shimmer metal, and temporal motion checks). |
| [references/geometry-recipes.md](./references/geometry-recipes.md) | Copy-pasteable Dreamerize Three.js & GLSL recipes (rooted 5-blade grass, botanical alpha-tested leaf-card branching trees + crown self-shadowing + mip boost, beveled weathered walls + rain drips, stratified karsts + footprint-faded strata, glare-free metal soft-knee specular, 3D hash value-noise moss, anti-sepia split grade, draw-call/disposal rules). |
| [references/lookdev-bug-catalogue.md](./references/lookdev-bug-catalogue.md) | Production `Symptom → Cause → Fix` lookup table for real-time 3D map artifacts (sepia wash, cardboard mountains, `fract()` brickwork, pink A2C leaves, grazing-edge metal shimmer, temporal flicker, false-colour shader mask debugging). |
| [references/architecture-modularity-gate.md](./references/architecture-modularity-gate.md) | Code-craft & token-cost guardrails for 3D maps: modular domain-named builders (target `<= 500-800` lines/file, prefer `<= 500`, zero `part01..99`), shared `framework/math.ts` (`mulberry32`, `clamp01`, `lerp`, `smoothstep`), deterministic static init, and Vite regional `manualChunks`. |
| [references/dongho-cutout-3d-qc.md](./references/dongho-cutout-3d-qc.md) | Non-negotiable 2D-cutout & 3D-mounting QC gate for `dong-ho-world` (`P>=90/F>=92/C>=88`, zero admitted slivers/crops, semantic title/zone match, grounded feet `y>=terrainY`, camera-facing `CUT` actors, solid-backed wooden scroll frames for `FULL` plates, and mandatory close-up live 3D proofs). |
| [references/agent-prompt-templates.md](./references/agent-prompt-templates.md) | 4-role adversarial subagent templates (**Object Critic + Art Director/Photorealism 1:1 Critic → Disjoint Fixers → Independent Verifier**) and zero-overlap file partitions. |
| [resources/proof-artifact-template.md](./resources/proof-artifact-template.md) | Standard template for the mandatory Visual Proof Artifact (`1:1 Ref`, `360°/Look-Up Awe`, and per-object proofs). |

---

## Flexible 8-Principle 3D Iteration Playbook

Apply these principles flexibly based on task scope (new map vs polish vs bugfix):


1. **Reference-First Analysis (Show, Do Not Just Describe)**: You have full authority to proactively search and source real-world or official style reference images online (via `search_web` / browser / reference plates) whenever upgrading any map or landmark, without waiting for the user to supply images. Explicitly analyze exact color hexes, lighting temperature, silhouettes, and proportions from those references before editing, then compare side-by-side (`compare` / `refcompare`).
2. **Zoom-In Self-Critique Loop**: Capture live screenshots, zoom into hero objects and materials, identify the ugliest defects first (plastic water, flat grass, identical trees, blurry clouds, floating bases), fix them, re-capture, and repeat (typically 3-5 focused rounds for major look-dev) with BEFORE vs AFTER proofs.
3. **Active Playtest & Break-It Pass**: Never rely on static camera shots alone. Walk, jump, fly, cross zone boundaries, interact with exhibits/portals, test app/tab switching, and deliberately try to break grounding, collision, or streaming. Log every failure, fix it, and replay from spawn.
4. **Dedicated Visual Craft Push**: Do not stop at "technically working". Run an explicit visual-polish pass focused on warm-cool hue shift, lighting contrast, lived-in secondary props, layered foliage, and "Look-Up Awe" vertical landmarks.
5. **Fresh-Context Adversarial Critic (Top-3 Worst Flaws)**: After self-polishing, invoke a fresh subagent with zero prior context to judge the live screenshots like a strict game artist. Take the 3 worst flaws it flags, fix all 3, and re-verify.
6. **Explicit Hardware Target & Worst-Case Hotspot FPS**: Target 60 FPS on desktop and 50-60 FPS on mobile (iPhone 13, 30 concurrent players). Always measure at the densest viewpoint and active roaming path (not empty sky), and report BEFORE vs AFTER FPS, frame-time spikes, draw calls, triangles, and JS Heap.
7. **Autonomous Multi-Round Execution & Honest Weak-Spot Report**: In unattended or `/goal` runs, make reasonable local decisions autonomously across bounded rounds (respecting the 5% quota reserve) and conclude with an honest summary of both verified improvements and remaining weak spots.

---

## Hard Stop-Gates (Zero Artificial Loop Cap - Only Two Lawful Exits)

**NEVER stop early because of pass count ("we already did 3 passes" / "good enough for WebGL").** Only TWO lawful exits exist:

### Exit 1 - `ALL_GATES_PASSED` (Verified by `qc-session-manager.mjs --action=check-done`)
1. **Zero P0 Physics / Logic Defects**: Zero floating grass/reeds/props/boats/stalactites, zero ungrounded hillside stairs/plinths, zero sunken wheels, zero occluded hero cameras.
2. **Zero P1 Primitive / Blocky Geometry**: Zero stacked cones, solid-sphere/polyhedron-blob trees, flat flower discs, smooth pill karsts, mushroom caps, razor-sharp un-beveled large `BoxGeometry` walls, or blank movie-set rear building facades.
3. **Zero P2 Flat / Plastic / Discordant Materials**: Zero untextured flat `vertexColors`, zero glossy natural surfaces (`roughness < 0.65`), zero `sin(pos)` banding, zero `BLOWN_OUT_WHITE` (`>8%`) or `NEON_OVERSATURATED` (`>12%`); authentic weathered PBR + moss patina.
4. **Triple Independent Verifier Bar (No Score Inflation)**:
   - `Object Craft Score ≥ 9.0 / 10`
   - `Photorealism 1:1 Score ≥ 9.0 / 10` (judged directly against real-world photographs!)
   - `Art / Color / Look-Up Awe Score ≥ 9.0 / 10` (360° harmony + awe-inspiring `+26°` upward gazes!)
5. **Clean Build, Architecture Hygiene & Mandatory Visual Proof**: `pnpm lint` = **0 errors**, `pnpm vitest run tests/unit/worldArchitectureHygiene.test.ts` = **PASS**, WebGL errors = **0**, AND a user-facing Visual Proof Artifact embedding **every upgraded object proof + 1:1 Real Photo comparison plates + 360°/Look-Up Awe shots**.

### Exit 2 - `QUOTA_CHECKPOINT_PAUSE` (5% Safety Reserve Protection)
Before starting pass `N + 1`, check `qc-session-manager.mjs --action=budget-decision`:
- If `CONTINUE_FULL_PASS` (projected remaining ≥ 5%): immediately run Pass `N + 1`.
- If `RUN_FINAL_MICRO_PASS`: run 1 targeted micro-pass (top 1-2 defects + lint + proofs) to land cleanly near **~5% remaining**, then checkpoint.
- If `PAUSE_FOR_RESET_OR_SWITCH` (projected `< 5%` AND `weeklyRemainingPct >= 10%`): save `qc-state.json` and offer user **switch account (`continue`)** OR **auto-resume after reset via `schedule` / `/schedule`**.
- If `SWITCH_ACCOUNT_NOW` (projected `< 5%` AND `weeklyRemainingPct < 10%`): save `qc-state.json` and prompt user to switch account & reply `continue`.

---

## Unlimited-Loop Execution Protocol

Ensure the dev server is running (`lsof -i :5173`; if not, start `pnpm dev` as daemon).

### Phase 0 - Initialize or Resume Persistent State
```bash
node .agents/skills/world-3d-qc-craft/scripts/qc-session-manager.mjs \
  --map=<SLUG> --action=init
```
*(If resuming after an account switch or reset timer, read `test-results/qc/<SLUG>/qc-state.json` first and continue directly from `passIndex + 1`!)*

### Phase 1 - Automated Pre-Scan, Grid, POIs, 360°/Look-Up & 1:1 Real Photo Plates
```bash
# 1. Static source craft, wall & color audit (< 1s)
node .agents/skills/world-3d-qc-craft/scripts/static-craft-lint.mjs src/client/scene/environments/

# 2. Live WebGL telemetry + floating-mesh & material scan
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --map=<SLUG> --mode=audit --out=test-results/qc/<SLUG>/pass-N-audit

# 3. N×N grid + all POIs (with auto-occlusion fallback) + 360° & Look-Up Awe
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --map=<SLUG> --mode=grid --grid=3 --out=test-results/qc/<SLUG>/pass-N-grid
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --map=<SLUG> --mode=pois --out=test-results/qc/<SLUG>/pass-N-pois
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --map=<SLUG> --mode=cinematic --limit=6 --out=test-results/qc/<SLUG>/pass-N-cinematic

# 4. Stitch 1:1 REAL PHOTO REFERENCE | 3D RENDER comparison plates (if you have a local ref folder, pass --ref-dir=<LOCAL_REF_DIR>; otherwise use --pairs=<pairs.json> or supplement via search_web)
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --mode=refcompare \
  --ref-dir=<LOCAL_REF_DIR> \
  --renders=test-results/qc/<SLUG>/pass-N-pois \
  --out=test-results/qc/<SLUG>/pass-N-refcompare
```

### Phase 2 - Dual Independent Critique (Object Critic + Photorealism 1:1 & Art Director)
- Read [references/photorealism-1to1-protocol.md](./references/photorealism-1to1-protocol.md), [references/craft-rubric.md](./references/craft-rubric.md), [references/art-cinematography-gamedev.md](./references/art-cinematography-gamedev.md), and [references/agent-prompt-templates.md](./references/agent-prompt-templates.md).
- Dispatch read-only **Object Critic** (Template 1) AND **Photorealism 1:1 + Art Director Critic** (Template 1B) in parallel over all screenshots, `pass-N-refcompare/` plates, `audit-report.json`, and `cinematic-report.json`. Supplement any missing real-world landmark/plant/rock details with `search_web`.

### Phase 3 - Parallel Disjoint-File Fixes & Lint Gate
- Read [references/geometry-recipes.md](./references/geometry-recipes.md), [references/lookdev-bug-catalogue.md](./references/lookdev-bug-catalogue.md) (check `Symptom → Cause → Fix` before tuning shaders or materials), and [references/architecture-modularity-gate.md](./references/architecture-modularity-gate.md) (modular domain-named builders, zero `part01..99`, shared `framework/math.ts`, zero static `Math.random()`).
- Fan out strictly **non-overlapping** parallel **Fixer** teams (Template 2). Coordinator alone edits shared helpers/shaders/textures.
- Run `pnpm lint && pnpm vitest run tests/unit/worldArchitectureHygiene.test.ts` immediately after collecting edits - both must pass with **0 errors**.

### Phase 4 - Per-Object Multi-Angle Proof, 1:1 Ref Plates & BEFORE | AFTER Strips
```bash
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --map=<SLUG> --mode=objects --targets=test-results/qc/<SLUG>/targets.json --out=<ARTIFACT_DIR>/proofs
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --map=<SLUG> --mode=cinematic --limit=6 --out=<ARTIFACT_DIR>/proofs/cinematic
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --mode=compare --before=test-results/qc/<SLUG>/pass-0-pois --after=test-results/qc/<SLUG>/pass-N-pois --out=<ARTIFACT_DIR>/proofs/compare
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --mode=refcompare --ref-dir=<LOCAL_REF_DIR> --renders=test-results/qc/<SLUG>/pass-N-pois --out=<ARTIFACT_DIR>/proofs/refcompare
```

### Phase 5 - Independent Adversarial Verifier Gate, State Recording & Quota Budget Loop
1. Dispatch an **Independent Adversarial Verifier** (Template 3) who MUST write `--verifier-file=<pass-N-verifier.json>` containing honest per-plate `whatMatches` + `whatStillDiffers` critiques and realistic 0-10 scores constrained by `refcompare` telemetry (`TexRatio`, `ContrastRatio`, `ColorSim`). **Self-scoring without `--verifier-file` is strictly rejected.**
2. Record pass metrics, verifier evidence, and refcompare telemetry in `qc-state.json`:
   ```bash
   node .agents/skills/world-3d-qc-craft/scripts/qc-session-manager.mjs \
     --map=<SLUG> --action=record-pass \
     --pass-json=<pass-summary.json> \
     --verifier-file=<pass-N-verifier.json> \
     --ref-manifest=test-results/qc/<SLUG>/pass-N-refcompare/refcompare-manifest.json
   ```
3. Run `--action=check-done`:
   - `canEnd: true` requires: `verifierBacked: true`, `failedPlates: []`, `refCompareFatalFlags: 0`, `p0/p1/p2: 0`, `objectCraft/photorealism1to1/artLookUpAwe >= 9.0`, `lintErrors: 0`, `webglErrors: 0`, and embedded proof artifact.
   - If `canEnd: false` → **DO NOT STOP OR CLAIM VICTORY!** Run `--action=budget-decision` and obey (`CONTINUE_FULL_PASS`, `RUN_FINAL_MICRO_PASS`, `PAUSE_FOR_RESET_OR_SWITCH`, or `SWITCH_ACCOUNT_NOW`)!
