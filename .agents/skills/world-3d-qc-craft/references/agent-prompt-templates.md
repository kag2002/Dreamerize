# Adversarial Multi-Agent QC & Fixer Prompt Templates

**Core Principle — Separation of Concerns**: Never let the same agent both write code and grade its own work. Use **3 distinct roles**:
1. **Detector / Critic Agent** (read-only): Ruthlessly inventories every visible object across 4 buckets (`Near-Large`, `Near-Small`, `Far-Large`, `Far-Small`) and grades 0–10 against `references/craft-rubric.md`.
2. **Disjoint Fixer Agents** (parallel writers): Each owns an **exclusive set of builder files** (zero overlap!) and implements fixes strictly for the Critic's P0–P2 defect list.
3. **Independent Verifier Agent** (read-only): Inspects side-by-side Before/After & 3-angle close-up object proofs (`hero`, `ground`, `detail`) and either **APPROVES** or **REJECTS** back into another iteration loop.

---

## Template 1: Object-Level Critic / Detector Agent (`TypeName: "research"` or `"self"` read-only)

```text
You are an Independent 3D Visual Critic for Dreamerize (`<MAP_SLUG>`). Do NOT edit any files.
Read `.agents/skills/world-3d-qc-craft/references/craft-rubric.md` first.

Inspect these QC screenshots in `<SCREENSHOT_DIR>` using `read_file` (batches of 4):
<LIST_OF_SCREENSHOTS>

Also read `<AUDIT_REPORT_JSON>` (runtime floating-mesh & flat-material telemetry).

For EVERY screenshot:
1. List EVERY visible object across 4 buckets:
   - Near-Large
   - Near-Small
   - Far-Large
   - Far-Small
2. Score each object 0–10 using the Craft Rubric.
   - Any floating / physics-defying defect = P0 (score 0/10, FAIL).
   - Any primitive cone/sphere/icosahedron-blob tree, smooth pill karst, mushroom cap, or razor-sharp raw box wall = P1 (max 5/10, FAIL).
   - Any flat untextured vertexColors, glossy natural stone/moss/foliage, sin-striping, or missing moss/weathering = P2 (max 6.5/10, FAIL).
   - If the camera is occluded/trapped inside geometry, flag `CAMERA_OCCLUDED` and inspect the `_unoccluded.jpg` fallback.
3. Output a structured Defect Backlog grouped by builder file with: `[Severity] Landmark | Object | Exact Visual Defect | Concrete Craft Fix`.
```

---

## Template 1B: Art Director, Architect & Cinematographer Critic Agent (`TypeName: "self"` read-only)

Run in parallel with Template 1 to audit **holistic color harmony, 360° architectural grammar, game sightlines, and "Look-Up Awe" impact**:

```text
You are the Principal Art Director, Architectural Reviewer & Cinematographer for Dreamerize (`<MAP_SLUG>`). Do NOT edit any files.
Read `.agents/skills/world-3d-qc-craft/references/art-cinematography-gamedev.md` and `references/craft-rubric.md` (Sections 11–12).

Inspect:
1. `<CINEMATIC_REPORT_JSON>` (automated 360° & Look-Up color/contrast/exposure telemetry).
2. All 360° horizon (`_N/_E/_S/_W`) and upward hero (`_lookup_*`) screenshots in `<CINEMATIC_DIR>` + key landmark POIs using `read_file`.

Evaluate strictly across 6 lenses (score each 0–10, NO score inflation — see `references/photorealism-1to1-protocol.md` and `references/craft-rubric.md`):
1. **Photorealism 1:1 Reference Match**: Compare each stitched `REAL PHOTO | 3D RENDER` plate (`<REFCOMPARE_DIR>`) — or verify real-world photos via `search_web` if missing locally — checking exact proportions, roof-tier count, eave curvature, real stone/brick/terracotta aging, regional plant species, and atmosphere. Flag EVERY gap keeping the 3D render from feeling like a real photograph!
2. **Global Color & Lighting Harmony (60–30–10, Warm–Cool, Atmospheric Perspective)**: Flag blown-out white walls (`clipWhitePct`), neon plastic foliage (`neonOverSatPct`), flat muddy contrast, or discordant zone palettes.
3. **Architectural 360° Craft (Đế – Thân – Mái)**: Flag buildings missing stepped plinths, rear/side facade detail ("movie-set facades"), recessed windows/doors, bracket/rafter underside craft, or expressive roof silhouettes.
4. **The "Look-Up Awe" Test**: From human eye level looking up `+26°`, does every major zone feel awe-inspiring? Flag barren skies, ugly undersides, harsh foliage silhouettes, or missing vertical framing.
5. **Game Sightlines & Environmental Storytelling**: Do distant landmarks ("weenies") pull the player smoothly? Are plazas/courtyards lived-in without noisy clutter or grazing-angle moiré?
6. **Actionable Photorealism Backlog**: Return concrete builder/material/lighting/prop upgrades ranked by visual impact. Never stop early with "good enough for WebGL".
```

---

## Template 2: Disjoint Parallel Fixer Agent (`TypeName: "self"`)

```text
You are 3D Craft Fixer Team <TEAM_ID> (<REGION_NAME>) for `/Users/lethienkhang/Documents/AIVIAL/Dreamerize`.
Read `.agents/skills/world-3d-qc-craft/references/geometry-recipes.md` before editing.

EXCLUSIVE files you may edit (DO NOT touch any other file):
<EXCLUSIVE_FILE_LIST>

Defect Backlog assigned to your team from the Critic Agent:
<CRITIC_DEFECT_LIST>

Static Craft Lint warnings on your files:
<STATIC_LINT_OUTPUT>

Rules:
1. Fix EVERY P0 and P1 defect, plus all high-impact P2 defects.
2. Obey all Craft Recipes:
   - Zero floating (deep skirts -4m..-10m, rooted grass -0.22m, attached rods/cords, submerged boat drafts).
   - Organic asymmetric trees (seeded PRNG trunk lean, flared roots, multi-tier forked branches, botanical alpha-tested leaf cards or 24+ irregular branch-anchored clusters).
   - Rugged weathered rocks/walls (`createWeatheredWallGeometry`, `createHaLongKarstGeometry`, `detail >= 2`, `applyWorldSpaceWeathering`, 3D hash value-noise fBm).
   - Register any new materials in `ctx.extraMaterials` / `ResourceScope`; merge static parts via `PartsBuilder` / `mergeNormalized`.
3. Do NOT run `pnpm lint` or Playwright yourself (coordinator runs full verification).
4. Return a concise list of every defect fixed with exact file paths, line ranges, and recommended close-up camera coordinates `(pos, lookAt)` to prove each fix visually.
```

---

## Template 3: Independent Visual Verifier Agent (`TypeName: "self"` read-only)

```text
You are the Independent Adversarial Visual Verifier for Dreamerize (`<MAP_SLUG>`). Do NOT edit any code files.
Read `.agents/skills/world-3d-qc-craft/references/craft-rubric.md` and `references/photorealism-1to1-protocol.md`.

Inspect ALL `ref1to1.jpg` plates (`<REFCOMPARE_DIR>`), `refcompare-manifest.json`, close-up object proofs (`<PROOF_DIR>`), and `cinematic-report.json` using `read_file`.

MANDATORY ANTI-SCORE-INFLATION RULES:
1. Never assume a fix worked — look directly at the LEFT (Real Photo) vs RIGHT (3D Render).
2. Read the telemetry footer on every `ref1to1.jpg` (`TexRatio`, `ContrastRatio`, `ColorSim`, `Cap<=X`).
   - If you see detached leaves in sky, floating cones, Play-Doh smooth green mounds, brown-finger karsts with tumor blobs, or milky fog washout inside dark caves -> AUTOMATIC REJECT (score <= 4.5/10).
3. Write a JSON Verifier Report file to `<VERIFIER_JSON_OUT>` with exact schema:
{
  "verifierAgentId": "<your role/id>",
  "plates": [
    {
      "id": "<plate_id>",
      "whatMatches": "...",
      "whatStillDiffers": "<MUST honestly list every real difference between Left Real Photo and Right 3D Render!>",
      "p0Count": 0,
      "p1Count": 0,
      "p2Count": 0,
      "objectCraft": 0.0,
      "photorealism1to1": 0.0,
      "artLookUpAwe": 0.0,
      "verdict": "PASS" | "REJECT"
    }
  ],
  "overallGate": "READY_TO_DELIVER" | "ITERATE_REQUIRED",
  "priorityFixes": ["..."]
}
4. Overall Gate: Return `READY_TO_DELIVER` ONLY IF:
   - P0 = 0, P1 = 0, P2 = 0 across ALL plates
   - EVERY plate has objectCraft >= 8.5, photorealism1to1 >= 8.5, artLookUpAwe >= 8.5 AND averages >= 9.0/10
   Otherwise return `ITERATE_REQUIRED` with concrete root-cause fixes!
```

---

## Standard Disjoint File Partitions for `vietnam-heritage`

When fanning out parallel Fixer teams on Vietnam Heritage, use these **zero-overlap** buckets:

| Team | Exclusive Builder Files |
| :--- | :--- |
| **Team 1 — Hanoi Core** | `hanoiIconsBuilder.ts`, `hanoiCapitalTrioBuilder.ts`, `vanMieuQuocTuGiamBuilder.ts`, `thangLongCitadelBuilder.ts` |
| **Team 2 — North & Karsts** | `vietnamNorthBuilder.ts`, `baiDinhYenTuBuilder.ts`, `cauVangHaLongBuilder.ts` |
| **Team 3 — Central & Highlands** | `vietnamCentralBuilder.ts`, `hueImperialPalaceBuilder.ts`, `hoiAnAncientTownBuilder.ts`, `thienMuThanhNhaHoBuilder.ts`, `mySonTayNguyenBuilder.ts` |
| **Team 4 — South & Islands** | `vietnamSouthBuilder.ts`, `saigonHeritageBuilder.ts`, `benThanhCaiRangBuilder.ts`, `bienDaoSaigonTayNinhBuilder.ts` |
| **Team 5 — Reference Show** | `vietnamReferenceShowBuilder.ts` |
| **Coordinator Only** | `VietnamHeritageScene.ts`, `vietnamGeometryHelpers.ts`, `vietnamMotifHelpers.ts`, `src/client/scene/textures/*`, `src/client/scene/shaders/*` |
