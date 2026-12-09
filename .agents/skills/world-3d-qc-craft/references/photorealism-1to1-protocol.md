# Photorealism 1:1 Reference Comparison & Unlimited-Loop Quota Protocol

## 1. Photorealism 1:1 Comparison Standard ("As Close to Real Photography as Possible")

Do NOT judge a 3D landmark only by "does it look okay for Three.js?" Judge it **side-by-side against real-world photographs**!

### A. Where to Source 1:1 Reference Photos (Mandatory Order)
1. **Local Curated Reference Library FIRST**:
   - For `vietnam-heritage`: Inspect `vietnamreference/real_life_refs/manifest.json` (120+ real Wikimedia photographs organized in `01_mien_bac/`, `02_mien_trung_tay_nguyen/`, `03_mien_nam_hai_dao/`, `04_hoa_van_hoa_tiet/`, `05_chi_tiet_mo_rong/`, `06_noi_that_thanh_tri_toa_nha/`) plus `vietnamreference/01_karst_sunset.jpg..15_bach_dang_naval_fleet.jpg` and `vietnamreference/specs/`.
   - For other maps (`ghibli-valley`, `misty-forest`, `lantern-night`, etc.): Check for local reference folders first.
2. **Live Web Research Fallback (`search_web`)**:
   - Whenever a landmark, architectural motif, roof finial, historic bridge, regional tree species, or geology formation lacks a local close-up reference, use `search_web` to verify exact real-world proportions, roof tier counts, brick/stone coloration, foliage structure, and lighting mood before fixing!
3. **AI-Reference Loop (Same-Camera Image-to-Image Art Director — Optional High-Leverage Pass)**:
   - When real photos differ too much in camera angle/composition from your map POI (or for stylized-photoreal fantasy worlds like `ghibli-valley` / `misty-forest`), render 3–5 hero views of the current 3D map and pass them through an image-to-image model (e.g., `image-generator` subagent) with the prompt:
     *"Turn this 3D render into a real photograph: keep the exact same camera position, composition, horizon line, and placement of every structure/tree/mountain; replace the CG look with real weathered materials, natural foliage self-shadowing, realistic atmospheric haze, and natural sunlight/shadow contrast. No text."*
   - Stack `3D RENDER | AI PHOTO REF` side-by-side and list every concrete visual delta (e.g., sepia shadow wash, cardboard far mountains, overly clean walls, floating distant trees without ground shade, harsh metal glare, empty foreground soil), then implement those fixes directly in Three.js/GLSL code.

### B. Automated 1:1 Side-by-Side Plate Generation (`--mode=refcompare`)
Stitch real-world reference photos directly next to 3D renders so the Critic and Verifier can perform ruthless 1:1 pixel comparison:

```bash
node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs \
  --mode=refcompare \
  --ref-dir=vietnamreference/real_life_refs \
  --renders=test-results/qc/vietnam-heritage/pass-N-pois \
  --out=<ARTIFACT_DIR>/proofs/refcompare
```
*(Or pass `--pairs=pairs.json` for exact custom `[{ "id", "label", "ref", "render" }]` pairings.)*

### C. The 6 Photorealism 1:1 Audit Axes (Pass Gate: ≥ 9.0 / 10 — Zero Score Inflation!)
For every stitched `REAL PHOTO | 3D RENDER` plate (`ref1to1.jpg`), inspect both the **quantitative bottom telemetry strip** (`TexRatio`, `ContrastRatio`, `ColorSim`, `Cap<=X/10`) and the pixels side-by-side:

> **Hard Anti-Score-Inflation Rule**:
> - You MUST explicitly respect `heuristicScoreCap` OR explain with concrete pixel evidence why a framing difference skewed telemetry (you can never score >= 8.5 when `TOO_SMOOTH_VS_PHOTO`, `WASHED_OUT_LIGHTING`, `COLOR_PALETTE_DIVERGENCE`, or `EXPOSURE_MISMATCH` holds visually!).
> - **Automatic FAIL (`<= 4.5 / 10`) Pattern Catalog** (immediately reject if ANY of these appear):
>   1. **Detached Leaves / Floating Sky Bits**: Leaves hovering in mid-air detached from bare tree trunks/branches (e.g., Sơn Đoòng tall rainforest trunks).
>   2. **Play-Doh / Smoothie Terrain Mounds**: Giant smooth green/grey spheres or rounded hills pretending to be rocky cave boulders, talus, or jungle cliffs.
>   3. **Brown-Finger Karsts + Tumor Blobs**: Row of vertical brown/grey fingers standing on flat ground with round olive blobs stuck on top (vs real Ninh Bình lush multi-toned green jungle limestone cliffs over water!).
>   4. **Fog / Haze Washout**: Dark caverns or moody scenes rendered in bright uniform beige/grey milky fog lacking dramatic chiaroscuro darkness framing bright skylights/key lights.
>   5. **Self-Rubber-Stamping**: Passing inline `record-pass` numbers without a separate Verifier agent's `--verifier-file` containing per-plate `whatStillDiffers` forensic critiques (`qc-session-manager.mjs` now locks `canEnd: false` unless `--verifier-file` + zero telemetry flags pass!).

Score each of these 6 axes 0–10 honestly:
1. **Silhouette & Macro Proportions**: Does the 3D landmark match the real building/mountain's unmistakable silhouette, height-to-width ratio, roof-tier count, eave curvature, and landform profile?
2. **Surface Micro-Grain & Age Patina**: Real architecture and stone are NEVER clean uniform CG plastic or smooth blobs. Check weathered mortar joints, aged lime plaster streaks, rainwater staining, moss at damp bases/roof slopes, oxidized bronze, and sharp craggy rock talus.
3. **Botanical Species Authenticity**: Do trees match real regional species (banyan aerial roots, spreading crimson *hoa gạo*, lacy bamboo culms, tropical fronds, misty highland pines, dense cliffside jungle) with organic asymmetric branching, ZERO detached leaves, and ZERO tumor blobs?
4. **Architectural Depth & Secondary Craft**: Deeply recessed doors/windows (`>= 0.15m`), structural columns, bracket sets (*đấu củng / vì kèo*), carved balustrades, roof finials (*kìm nóc / đầu đao*), and finished rear/side elevations.
5. **Natural Light Response, Chiaroscuro & Value Range**: Realistic roughness contrast, dark cavern interiors framing bright doline skylights (where real photos show high contrast!), warm key sun vs cool sky shadow bounce, and zero milky fog washout.
6. **Human-Scale Immersion & "Look-Up Awe"**: Standing at eye height (`1.75m`) and tilting up `+26°`, does the scene evoke the same sense of awe, composition, and atmosphere as standing inside the real photograph?

---

## 2. Zero Artificial Loop Cap & Anti-Premature-Stop Rules

- **NO MAX-PASS CAP**: Never terminate QC just because "we already ran 2–3 passes" or "it looks noticeably better than baseline".
- **Banned Premature-Stop Excuses**:
  - *"Acceptable for real-time WebGL"* (unless hitting a hard GPU frame-budget ceiling verified in `audit-report.json`)
  - *"Significant improvement over before"* (improvement ≠ perfection; re-score objectively against the real photo!)
  - *"Remaining issues are minor"* (any P0, P1, or P2 defect is a hard FAIL!)
- **Only Two Lawful Stop Conditions**:
  1. **`ALL_GATES_PASSED`**: Verified by `qc-session-manager.mjs --action=check-done` (`P0 = 0`, `P1 = 0`, `P2 = 0`, `Object Craft ≥ 9.0`, `Photorealism 1:1 ≥ 9.0`, `Art/Look-Up Awe ≥ 9.0`, `pnpm lint = 0`, `WebGL errors = 0`, AND embedded visual proof artifact complete).
  2. **`QUOTA_CHECKPOINT_PAUSE`**: Quota budget gate indicates the next pass would push remaining session quota below the **5% safety reserve**.

---

## 3. Quota-Aware Budgeting, 5% Safety Reserve & Reset/Account-Switch Resume

Use [scripts/qc-session-manager.mjs](../scripts/qc-session-manager.mjs) after **every single pass** to track rolling per-pass quota cost, persist `qc-state.json`, and decide whether to keep iterating, run a final targeted micro-pass, pause for reset, or ask the user to switch accounts.

### A. Sanctioned Usage Input (Pluggable, Never Probing Undocumented Services)
Provide current usage via whichever documented/user-configured method is available:
- Environment variable `QC_USAGE_CMD` or flag `--usage-cmd="<cmd>"` (a user-provided command returning JSON `{ "sessionRemainingPct": 42, "weeklyRemainingPct": 65, "sessionResetAt": "2026-12-04T20:00:00+07:00" }`), OR
- A user-updated JSON file `--usage-file=test-results/qc/usage.json`, OR
- Direct CLI flags `--session-pct=<N> --weekly-pct=<M> --reset-at="<ISO>"` reported by the user.

> **Security Rule**: NEVER probe undocumented local/host app ports, inspect private host binaries, or spoof/bypass credentials. Only consume usage telemetry from documented CLIs or user-provided commands/files.

### B. Rolling Average Estimator & 5% Reserve Decision Table

After each pass `k`, `qc-session-manager.mjs` updates the rolling average pass cost `avgPassQuotaPct` (weighted EMA of actual `sessionPctBefore - sessionPctAfter`, defaulting to `12%` conservatively before 2 samples) and applies a `1.15×` safety factor:

| Condition | Decision | Required Agent Action |
| :--- | :--- | :--- |
| `sessionRemainingPct - (avgPassQuotaPct * 1.15) >= 5.0%` | **`CONTINUE_FULL_PASS`** | Immediately launch Pass `N + 1` (full Critic → Disjoint Fixers → Verifier cycle). |
| Full pass `< 5.0%`, BUT `sessionRemainingPct - (avgPassQuotaPct * 0.40) >= 5.0%` | **`RUN_FINAL_MICRO_PASS`** | Run ONE tightly scoped final micro-pass (top 1–2 P0/P1 defects + `pnpm lint` + proof capture) so the run lands cleanly near **~5% remaining**, then checkpoint! |
| Cannot stay `>= 5.0%` AND `weeklyRemainingPct >= 10.0%` | **`PAUSE_FOR_RESET_OR_SWITCH`** | Save full checkpoint in `qc-state.json`. Tell the user exact remaining % + reset time: offer **Option 1 (Switch account now & reply `continue`)** OR **Option 2 (Auto-resume right after `<sessionResetAt>` via one-shot `schedule` timer / `/schedule`)**! |
| Cannot stay `>= 5.0%` AND `weeklyRemainingPct < 10.0%` | **`SWITCH_ACCOUNT_NOW`** | Save full checkpoint in `qc-state.json` and ask the user to switch account & reply `continue` to resume seamlessly with zero lost progress. |

### C. Zero-Loss Checkpoint & Resume (`qc-state.json`)
`test-results/qc/<slug>/qc-state.json` persists:
- `passIndex`, `avgPassQuotaPct`, `passHistory`
- Per-landmark scores (`objectCraft`, `photorealism1to1`, `artLookUpAwe`, `p0`, `p1`, `p2`, `proofReady`)
- Ranked remaining `backlog` items (by severity & file)
- Last verified `lintPassed` & `proofArtifactPath`

When the user switches accounts or the reset timer fires and resumes the conversation, simply read `test-results/qc/<slug>/qc-state.json` and pick up at exact `passIndex + 1`!
