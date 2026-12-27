---
name: dongho-sprite-separation-qc
description: Triage, isolate, alpha-extract, dual-matte QC, and wire borderless Dong Ho woodblock sprites into WoodblockStampFactory.ts. Use when adding, separating, fixing, or auditing Dong Ho sprites or cutouts.
---

# Dong Ho Sprite Separation & Visual QC

Follow these steps in order for every artwork batch. Do not wire any sprite until its dual-matte QC and alpha audit pass.

## 1. Triage Every Artwork (3-Tier Hybrid)

Assign each `public/assets/dongho/dh_XXX.png` to the lightest tier that yields a clean, borderless cutout:

- **Tier A (CV cutout)**: Use when `OriginalCutoutProcessor` produces clean silhouettes with no paper slabs, halos, or clipped ink lines, verified on a dual-matte sheet.
- **Tier B (Local `isnet-general-use` / `isnet-anime`)**: Use for single-subject or clean pair artworks where CV leaves paper slabs or eroded edges. Apply a hard alpha threshold of `165` to produce crisp woodblock edges.
- **Tier C (Branch A multi-sprite separation)**: Use for dense, overlapping, or heavy paper-slab compositions that cannot be cleanly segmented in place. Isolate one cohesive subject or prop per sprite onto pure solid `#FFFFFF`:
  - Preserve 100% of the original Dong Ho woodblock ink outlines, pigment colors, and brushwork.
  - Strip all background paper texture, rectangular borders, scroll frames, calligraphy, and neighboring subjects.
  - Center the full uncropped subject on `#FFFFFF` with generous white margin and no drop shadows.

**Done when**: Every artwork in the batch has a recorded tier and all Tier C prompts isolate one uncropped subject per sprite.

## 2. Extract Transparent RGBA Alpha

Run the local/scratch `extract_separated_alpha.py` helper script (not committed in the repository) via `uv` so required imaging dependencies are always present:

```bash
uv run --with numpy --with pillow --with scipy python3 <path/to/extract_separated_alpha.py> <input> public/assets/dongho/separated/<sprite_id> [--punch-holes]
```

**Extraction rules and gotchas**:
- **Omit `.png` from the output path**: `extract_separated_alpha.py` auto-appends `.png`. Pass `public/assets/dongho/separated/<sprite_id>`, never `.../<sprite_id>.png` (which creates `.png.png`).
- **Pass `--punch-holes`** when enclosed white interior pockets are background gaps: bamboo groves, bridges, palanquin windows, peach branches, tug-of-war ropes, lantern racks, and Four-Season scroll panels.
- **Omit `--punch-holes`** when pure-white interior regions are painted parts of the artwork (for example, white yin-yang spirals on black pigs).

**Done when**: Every target `<sprite_id>.png` exists in `public/assets/dongho/separated/` with no `.png.png` files.

## 3. Run Mandatory Dual-Matte Visual QC

Render every extracted batch onto a dual-matte contact sheet (`#1e4d5c` dark teal on the left, `#dcd1b8` warm cream on the right) and inspect every sprite before wiring:

1. **Parallel download swaps**: When downloading batches in parallel from Chrome, verify each filename matches its intended `dh_XXX` artwork and subject (Chrome timestamp ordering can swap files across tabs).
2. **Alpha purity**: Check for residual white halos (visible on `#1e4d5c`), dark fringe or missing light ink (visible on `#dcd1b8`), paper slabs, or unpunched interior pockets.
3. **Silhouette integrity**: Check for cropped limbs, severed props, or broken woodblock outlines.

**Anti-recurrence rule**: When any sprite or extraction fails QC, record the root cause and fix the prompt, triage tier, or extraction tool/flags before re-running. Never blindly re-run with identical inputs.

**Done when**: Every sprite in the batch passes all three visual checks on both mattes.

## 4. Wire Into `WoodblockStampFactory.ts`

Register verified sprites under `separatedAssets` in `src/client/scene/environments/dongHoWorld/WoodblockStampFactory.ts`.

**Rendering and schema contract**:
- **Borderless 2D rendering**: All cutouts stay strictly borderless with `doubleSided: true` and zero frame or scroll-frame bypasses (never add `keepFullFrame: true`, `FULL_FRAME_IDS`, or `buildDongHoScrollMount`).
- **Inanimate scenery (`role: 'scenery'`)**: World-anchored 2D double-sided props scaled to blend into village proportions. Valid `DongHoActionMode` values: `sway_foliage`, `float_water`, `grounded_prop`.
- **Living creatures and people (`role: 'creature'`)**: Borderless cutouts animated with natural subject-specific motion. Valid `DongHoActionMode` values: `peck_flock`, `trot_herd`, `swim`, `fly_glide`, `work_farm`, `play_duel`, `parade_dance`, `row_boat`, `stroll`.
- **Exact `SeparatedSpriteSpec` fields** (from `WoodblockStampFactory.ts` and `DongHoArtworkRoles.ts`):
  ```ts
  {
    imageUrl: '/assets/dongho/separated/<sprite_id>.png',
    role: 'scenery' | 'creature',
    action: DongHoActionMode,
    relCenterX: number,
    relHeight: number,
    altitudeOffset?: number, // optional elevation above ground/water
  }
  ```
  `SeparatedSpriteSpec` has no `exactScale` field (that field exists only on `ExtractedSubjectAsset`). Control sizing and elevation strictly via `relHeight` and `altitudeOffset`.

**Done when**: Every wired entry uses a valid `DongHoArtworkRole`, valid `DongHoActionMode`, and exact `SeparatedSpriteSpec` fields.

## 5. Audit Disk, Alpha Ratios, and Tests

Before finishing, run all three gates:

1. **Disk and alpha audit**: Verify every `imageUrl` wired in `WoodblockStampFactory.ts` exists on disk and has valid RGBA alpha with `0.02 < opaqueRatio < 0.995` (catches empty cutouts and opaque unextracted rectangles).
2. **Typecheck**: `pnpm lint`
3. **Integrity tests**: `pnpm vitest run tests/unit/dongHoAssetIntegrity.test.ts`

**Done when**: Zero missing files, zero out-of-range alpha ratios, `pnpm lint` passes, and `dongHoAssetIntegrity.test.ts` passes.
