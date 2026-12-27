---
name: dreamerize-map-music-pipeline
description: Workflow for generating, converting, and wiring 25-track ambient instrumental music playlists (.m4a AAC 128kbps) for Dreamerize 3D worlds across audioConfig, worldAudioFallbacks, and seed.ts. Use when adding, expanding, converting, or auditing map music.
---

# Dreamerize Map Music Pipeline

End-to-end procedure to bring any Dreamerize 3D world to a 25-track `.m4a` ambient playlist, verified on disk and wired across client and server.

## Targets & Standards

- **Location & naming:** `public/music/<world-slug>/<track_name>.m4a`, strictly `snake_case.m4a`, sorted alphabetically.
- **Count:** Exactly 25 unique `.m4a` tracks per world folder.
- **Audio spec:** 128kbps AAC in `.m4a` container (~2.2-2.8 MB per 2.5-3.0 min track).
- **Style rules:** Pure instrumental (`no vocals, no lyrics, no heavy drums/EDM`), 60-72 BPM, calm ambient-cinematic mood with smooth attack and decay for loopable Fisher-Yates shuffle playback.

## Step 1: Plan Prompts from World Metadata

1. Read `src/client/scene/framework/SpaceCatalogMeta.ts` for the target `<world-slug>` to derive cultural, architectural, and atmospheric instrumentation.
2. Count existing tracks in `public/music/<world-slug>/` and compute the deficit (`25 - existing_count`).
3. Draft one distinct `snake_case` title and prompt per missing track, keeping every prompt strictly instrumental, 60-72 BPM, and loopable.

### Proven Instrumentation Templates

- **`vietnam-heritage`:** Traditional Vietnamese instruments (dan tranh zither, sao truc bamboo flute, dan bau monochord, dan ty ba lute, soft dan nhi fiddle) with tranquil heritage, mountain, and river ambience.
- **`celestial-piano-sanctuary`:** Solo concert or felt grand piano with spacious cathedral/hall reverb, subtly accented by soft orchestral strings, concert harp, and celesta.

**Done when:** Every missing track has a unique `snake_case` name and a world-matched instrumental prompt.

## Step 2: Generate & Download Source Tracks

For parallel batch generation on Gemini Web (Lyria) across multiple Chrome tabs without triggering CAPTCHAs or losing downloads, read and follow `.agents/skills/gemini-web-multi-tab-batch/SKILL.md`.

Before downloading a new batch, record the newest existing `.mp3` in `~/Downloads` as `last_known_file` so Step 3 filters strictly to new arrivals.

**Done when:** Every newly generated `.mp3` for the current batch is written to `~/Downloads`.

## Step 3: Safe macOS Conversion (Duplicate-Free)

Unflushed Chrome downloads can linger in `~/Downloads` or finish out of click order. Always isolate the new batch by `mtime > last_known_file` before converting:

1. Filter `~/Downloads/*.mp3` to files with `mtime > last_known_file` and inspect both count and source filenames:
   ```bash
   find ~/Downloads -maxdepth 1 -name '*.mp3' -newer "$LAST_KNOWN_FILE" -print0 | xargs -0 ls -lt
   ```
   Verify the count equals the expected batch size and each source filename matches the intended generated track. Always filter by `mtime > last_known_file` rather than globbing all `~/Downloads/*.mp3`, so older tracks are never re-converted under new names as duplicates.
2. Convert each verified `.mp3` to 128kbps AAC `.m4a`:
   ```bash
   afconvert -f m4af -d aac -b 128000 <in.mp3> public/music/<world-slug>/<track_name>.m4a
   ```
3. Check file sizes (`ls -lh public/music/<world-slug>/*.m4a`) to confirm each new `.m4a` is ~2.2-2.8 MB and the folder now holds 25 distinct tracks.

**Done when:** `public/music/<world-slug>/` contains 25 unique, valid `.m4a` files with no duplicate conversions from prior downloads.

## Step 4: Wire All 3 Code Surfaces

Update every applicable playlist registration so world scenes, client fallbacks, and DB seeding stay in sync:

1. **Dedicated world audio config** (if present, e.g. `src/client/scene/environments/vietnam/audioConfig.ts`):
   - List all 25 `/music/<world-slug>/<track>.m4a` paths in alphabetical order.
   - Update any track count in `name` (e.g. `(25 bài)`) and keep `shuffle: true`, `loop: true`, `ambientType: 'audio_buffer'`.
2. **Client fallback playlist** (`src/client/scene/audio/worldAudioFallbacks.ts`):
   - If the world is registered in `WORLD_AUDIO_FALLBACKS`, set `sourceUrl` to the opening track and list all 25 `/music/<world-slug>/<track>.m4a` paths in `playlist`.
3. **Server DB seed** (`src/server/db/seed.ts`):
   - Wire `...buildMusicAudioTracks('<world-slug>', '/music/<world-slug>/<fallback_track>.m4a')` so seeding dynamically loads all 25 sorted files from `public/music/<world-slug>/` and falls back to a valid track path if the folder is absent.

**Done when:** All applicable files among the 3 surfaces reference the exact 25 `.m4a` paths for `<world-slug>`.

## Step 5: Verify Build, Disk Parity & Asset Delivery

1. Run TypeScript typecheck:
   ```bash
   pnpm lint
   ```
2. Verify disk and reference parity:
   - Confirm `ls public/music/<world-slug>/*.m4a | wc -l` outputs `25`.
   - Confirm every `/music/<world-slug>/*.m4a` path referenced in `audioConfig.ts`, `worldAudioFallbacks.ts`, and `seed.ts` exists on disk and all 25 files on disk are referenced.
3. For Docker image size and CDN music stripping (`VITE_MEDIA_CDN_URL`), consult `.agents/skills/dreamerize-docker-and-assets/SKILL.md`.

**Done when:** `pnpm lint` passes with zero errors, all 25 `.m4a` files exist on disk, and every code reference resolves cleanly.
