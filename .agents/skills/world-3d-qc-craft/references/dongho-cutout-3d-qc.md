# Dong Ho Borderless 2D Cutout, Living Action & Improvement-Loop QC Gate

This reference encodes the exact requirements for `dong-ho-world` (and any world integrating 2D folk woodblock prints). It replaces the earlier unauthorized wooden scroll-frame rule.

## 1. Zero Borders / Zero Frames After Extraction

- **No image borders or frames allowed:** Extracted outputs MUST NOT contain outer printed black/brown/cream borders, dark scanner margins, scroll wooden frames, divider sticks, or `keepFullFrame: true` rectangular poster bypasses.
- **No wooden stand wrappers:** Never wrap Dong Ho artworks in 3D wooden scroll stands (`DongHoScrollMount`) or solid beige backing boards.
- **Multi-panel scrolls (Tu Binh / Tu Quy / To Nu / Tu Linh):** Each panel MUST be rectified, stripped of its own outer border/frame, cleared of background paper independently, and emitted as separate borderless subjects (`subjects[]`).
- **Strict cutout quality bar:** Every artwork evaluated by the 3 independent judges MUST achieve `Purity >= 90`, `Fidelity >= 92`, `Craft >= 88` with zero admitted border stubs, trapped paper chunks, edge halos, or clipped anatomy (combs, wings, tails, feet, hats, heads).
- **Semantic title & zone check:** Each artwork's catalog `title`, `role`, and assigned `zone` must match its visible image content.

## 2. Role-Based 2D World Integration (Scenery vs Living Creatures)

- **Inanimate scenery & objects (`role: 'scenery'`):** Trees, rice, flowers, bamboo, cottages, shrines, bridges, boats, vases, windows, and landscape elements must be cleanly extracted without borders, scaled to cohesive natural village size (`worldScale`), grounded cleanly in the map, and kept **2D, double-sided (`doubleSided: true`)** with gentle breeze/water sway only.
- **Living creatures & people (`role: 'creature'`):** Humans, roosters/hens/chicks, ducks, pigs, buffaloes, horses, elephants, deer, tigers, cats, carp/fish, cranes/storks/swallows, dragons, phoenixes, frogs/toads, mice, and monkeys must be cleanly separated without borders and **perform action-specific motion matching their own behavior** (`peck_flock`, `trot_herd`, `swim`, `fly_glide`, `work_farm`, `play_duel`, `parade_dance`, `row_boat`, `stroll`).
- **Grounding:** Base pivots anchor at `y = 0` and rest at `terrainY + 0.02` on land (or `WATER_LEVEL + 0.14` over water, plus `altitudeOffset` for aerial subjects) so feet never sink underground.

## 3. Mandatory Failure-to-Algorithm-Improvement Loop

Whenever an artwork fails extraction or QC, you MUST NOT merely patch that single image or hide it inside a frame. Record the failure in `dongho-extraction-improvements.json` (and the QC report) with:
1. `id` and `failureType` (e.g. `border_remnant`, `scroll_frame`, `divider_stick`, `white_subject_erosion`, `trapped_paper`, `clipped_anatomy`, `aged_paper_leak`, `title_mismatch`).
2. `rootCause`: exact technical reason why the current CV pass failed.
3. `fixApplied`: what was changed for the affected artwork(s).
4. `algorithmImprovement`: the generalized change made to `DongHoCutoutCV.ts` or `OriginalCutoutProcessor.ts` so subsequent artworks benefit automatically.

## 4. Mandatory Live 3D Verification

Before marking QC complete:
1. Export all 200 borderless PNGs (`dongho_final_200/dh_001..200.png`) with `FULL === 0` (200/200 `CUT`).
2. Capture all 6 live zone POIs via `qc-harness.mjs --map=dong-ho-world --mode=pois`.
3. Capture close-up live 3D shots proving:
   - zero border/frame remnants and zero wooden billboards anywhere,
   - scenery blends seamlessly as double-sided 2D elements at natural size from both front and back,
   - living creatures animate naturally performing their species/activity action without sunken feet.
4. Pass automated regression test: `pnpm vitest run tests/unit/dongHoAssetIntegrity.test.ts` and `pnpm lint`.
