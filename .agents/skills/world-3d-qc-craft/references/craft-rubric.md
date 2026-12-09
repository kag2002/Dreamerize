# 0–10 Per-Object 3D Craft Rubric & Hard Rejection Rules

Every visible object across **all 4 distance/scale buckets** (`Near-Large`, `Near-Small`, `Far-Large`, `Far-Small`) MUST be scored independently from **0 to 10**.

## Severity & Gate Definitions

| Severity | Meaning | Pass Gate |
| :--- | :--- | :--- |
| **P0 — Physics / Logic** | Floating objects, detached props/lanterns/stalactites, ungrounded stairs/plinths on slopes, boats hovering above water, reeds standing on dry masonry, wheels sunk through roads, camera trapped inside terrain/mesh. | **MUST BE 0** (Any P0 = automatic 0/10 **FAIL**) |
| **P1 — Primitive / Blocky** | Raw razor-sharp `BoxGeometry` walls/plinths without bevel/trim, smooth pill/egg/bullet karsts, mushroom/helmet green caps on peaks, stacked-cone or solid-sphere/icosahedron-blob trees, flat pancake flower discs, flat 2D card shrubs, `detail <= 1` jagged boulder triangles. | **MUST BE 0** (Any P1 = max 5/10 **FAIL**) |
| **P2 — Material / Weathering** | Untextured flat `vertexColors` plastic surfaces, glossy natural stone/moss/foliage (`roughness < 0.65`), `sin(worldPos)` zebra-striping shaders, blinding pure-white specular glare on marble/coral/plaster, zero moss/dampness/patina transition where masonry meets soil or water. | **MUST BE 0** on hero & mid-ground objects (max 6.5/10 **FAIL**) |
| **P3 — Micro-Detail / Polish** | Repeating uniform grass spacing, sparse upper silhouettes, lack of secondary twigs/filigree, suboptimal framing, or minor photo-reference divergence. | `Object Craft ≥ 9.0/10`, `Photorealism 1:1 ≥ 9.0/10`, `Art/Look-Up Awe ≥ 9.0/10` |

### Strict 1:1 Photorealism Scale (No Score Inflation!)
- **0–4 (FAIL)**: Floating/physics bug (P0), crude primitive blob/cone/box (P1), or unrecognizable vs real photograph.
- **5–6.9 (FAIL)**: Recognizable shape, but reads clearly as "low-poly CG" (flat colors, stiff symmetric trees, sharp box corners, missing patina/moss, blank rear walls).
- **7–8.4 (NEEDS ANOTHER PASS)**: Clean stylized 3D game asset, but side-by-side against a real photo still lacks fine organic irregularity, layered botanical transparency, weathered surface patina, or secondary architectural craft.
- **8.5–8.9 (CLOSE — MICRO-POLISH REQUIRED)**: Strong craft, only minor silhouette/material/micro-detail discrepancies vs 1:1 real-world reference.
- **9.0–10.0 (PASS — PHOTOREALISTIC CRAFT)**: Indistinguishable in proportions, silhouette, botanical randomness, weathered stone/moss patina, lighting interplay, and upward grandeur from real photography within real-time WebGL budgets.

---

## 10 Object-Class Inspection Checklists

### 1. Grass, Reeds & Ground Cover
- **FAIL if**: Single flat blades starting at `y = 0`; visible air gap between blade base and sloped terrain; uniform grid-like spacing; shoreline reeds sitting on dry stone embankments instead of emerging from shallow water.
- **PASS (≥ 8.5/10)**: Multi-blade tufts (5+ curved blades radiating at varied azimuths/heights) rooted to `y = -0.22`, anchored at `Math.min(gy, hL, hR, hD, hU) - 0.04`; natural color HSL variance; reeds embedded `-0.24m` below water surface.

### 2. Trees, Branches, Trunks & Botanical Foliage
- **FAIL if**: Straight cylindrical stick trunk; symmetric ring of equal-length branches; stacked cones, smooth spheres, flat discs/pancakes, or raw `IcosahedronGeometry(r, 0)` polyhedral chunks reading as solid rocks on sticks; trees floating on slopes.
- **PASS (≥ 8.5/10)**:
  - Seeded per-tree PRNG organic trunk lean/curve (`CatmullRomCurve3` or multi-segment tapered trunk) rooted `-0.35m` into soil with 3–5 flared root buttresses.
  - Asymmetric primary boughs (4–6) + forked secondary twigs/limbs with randomized azimuths, pitches, and lengths.
  - **Tier-A Hero & Mid-Ground Trees**: Alpha-tested / alpha-to-coverage botanical leaf-card spray clusters (`createBotanicalLeafAtlasTexture` / `InstancedMesh` or merged crossed curved cards) layered around branch tips with **ellipsoid crown self-shadowing** (deep interior shadow vs sunlit outer tips), **mip coverage boost** (`tx.a *= 1.0 + mip * 0.28`) to prevent distant leaf thinning/sparkle, and 3–4 tonal variations letting sky peek naturally through lacy leaf edges.
  - **Tier-B Distant/Park Trees**: High-count (20–30+) asymmetric multi-scale organic clusters anchored directly to forked branch tips + textured normal/roughness variation + subtle ground shade-from-above darkening outside shadow-map range (never smooth matte spheres or floating trunks).

### 3. Rocks, Boulders, Cliffs & Limestone Karsts
- **FAIL if**: Stretched smooth ellipsoids/pills/capsules; green mushroom/helmet domes sitting on karst peaks; low-poly `detail <= 1` triangular cliff faces; pale temple stone used for natural volcanic/limestone massifs; floating boulders on ridges.
- **PASS (≥ 8.5/10)**:
  - Stratified limestone karsts (`createHaLongKarstGeometry` with `radSegs >= 22, hSegs >= 20`) with tidal notches, horizontal strata ledges, flanking shoulder buttresses, and bases sunk `-3.5m` to `-10.0m` into terrain/seabed.
  - Boulders sculpted with `detail >= 2`, 3-octave ridged cleavage planes, PBR granite/cliff `normalMap` + `roughness >= 0.85`, and irregular clinging mossy scrub nestled into crevices (never floating off peak edges).

### 4. Masonry, Walls, Plinths, Stairs & Roofs
- **FAIL if**: Razor-sharp un-beveled `BoxGeometry` walls/slabs/plinths; blank untextured white/yellow box facades missing windows, pilasters, or fascia trim on any visible side; hillside terraces/stairs with shallow skirts exposing air underneath; roof tiles lacking eaves/ridge/finial craft.
- **PASS (≥ 8.5/10)**:
  - Corners slightly beveled/chamfered (`createWeatheredWallGeometry`) with subtle surface undulation, plinth base molding, cornice/cap trim, and world-space box UVs (`applyWorldBoxUV`).
  - `applyWorldSpaceWeathering` applied so dampness, dirt splash, and moss patina accumulate organically near ground/waterline and crevices.
  - Sloped foundations & staircases skirted `-4.0m` to `-10.0m` below lowest terrain corner.

### 5. Water, Shorelines, Banks & Boats
- **FAIL if**: Boats hovering above water or intersecting pier/jacket legs; polygonal/jagged pond edges clipping bare grass; waterfront stairs/bollards terminating cleanly at water surface with a visible hover line.
- **PASS (≥ 8.5/10)**: Boats seated with submerged hull draft below `WATER_LEVEL`, tapered bow/deck/trim detail; piers, steps, and stone bollards grounded `-2.0m` to `-3.5m` into riverbed/seabed; shoreline rocks & reeds framing water transitions.

### 6. Suspended Props, Lanterns, Cables & Emissives
- **FAIL if**: Lanterns, signs, bells, or stalactites hovering in air with no rod/chain/cord/ceiling attachment; glowing untextured neon cylinders without mullions/framing.
- **PASS (≥ 8.5/10)**: Every hanging object physically attached to beam/arch/post/vault; lantern shells ribbed with top/bottom caps and warm light falloff; kiosk glazing divided by mullions and transoms.

### 7. Statues, Carvings & Cultural Motifs
- **FAIL if**: Primitive sphere-on-cylinder stick figures; opaque glass/cover boxes blocking signage or bas-relief plaques; blank solid-color exhibition boards.
- **PASS (≥ 8.5/10)**: Sculpted multi-part proportions (`vietnamMotifHelpers.ts`), clear legible framed plaques with relief borders, patinated bronze/carved stone PBR materials.

### 8. Small Props, Furniture, Vehicles & Signage
- **FAIL if**: Single-block park benches without slats/armrests; bare stick-and-ball streetlamps; wheels sunk into pavement or floating above slopes; flat single-color flower cubes.
- **PASS (≥ 8.5/10)**: Slatted seats/backrests with armrests; stepped-plinth lamps with collars, scroll braces, caps & finials; vehicles grounded to `Math.max(cornerHeights)` so tires sit flush on road surface.

### 9. Caves, Grottos & Walkable Interiors
- **FAIL if**: Stalactites spawning inside open skylight openings; `sin(pos)` zebra-striping moss shaders; smooth pale plastic cave mounds; unlit flat walls.
- **PASS (≥ 8.5/10)**: Stalactites strictly outside skylight radius and embedded `+2.5m` into ceiling vault; 3D hash value-noise fBm moss/damp-earth/limestone shaders; `detail >= 2` talus boulders; multi-tier rainforest canopies.

### 10. Atmosphere, Distance Silhouettes, Temporal Stability & Performance Budget
- **FAIL if**: Background horizon landmarks regress into crude flat cones/spheres or pale cardboard cut-outs under overly thick uniform fog; sawtooth `fract()` ledges create "brickwork" dashes on far cliffs; uncapped metal/wet speculars cause blinding white stripes or grazing-angle edge shimmer in motion; console/WebGL errors > 0; unmerged individual props spiking draw calls wildly; memory leaks (undisposed geometries/materials).
- **PASS (≥ 8.5/10)**: Distant silhouettes remain craggy and sculpted with thin directional haze (cool blue-grey away from sun, warm toward sun); footprint-faded strata (`fwidth`) with zero crinkled-foil shimmer; soft-knee specular + grazing `N·V` damp on bronze/metal/wet tiles; temporal motion check passes with zero edge/AO/foliage flicker; static parts merged via `PartsBuilder` / `mergeNormalized`; foliage/grass batched via `InstancedMesh`; all custom materials registered in `ctx.extraMaterials` / `ResourceScope`; `pnpm lint` = **0 errors**.

### 11. Architectural Monuments (360° Facades, Tripartite Grammar & Undersides)
- **FAIL if**:
  - Wall emerges straight from bare grass with no stepped plinth, water-table bevel, or base moss/weathering.
  - "Movie-set front wall" — rear or side elevations left as blank untextured rectangular boxes with zero pilasters, trim, cornices, or windows.
  - Doors/windows are flat stickers with `< 0.12m` physical recess depth.
  - Roof eaves/pavilion ceilings look hollow, jagged, or completely flat untextured slabs when viewed from below (`+25°..+45°` upward player gaze).
  - Unnatural scale mismatch (e.g., giant 6m benches or 1.2m temple doors).
- **PASS (≥ 8.5/10)**: Crisp **Base (Plinth + Stairs + Weathering) → Body (Recessed Openings + Columns + Brackets + 4-Sided Detail) → Crown (Curved Eaves + Ridge + Finials + Sky Silhouette)**; rich soffits/rafters when looking up; believable human-scale anchors.

### 12. Global Color Harmony, Cinematography & "Look-Up Awe" (360° Walkable Check)
- **FAIL if**:
  - Any walkable compass angle (`N/E/S/W`) or upward tilt (`+26°`) has `clipWhitePct > 8%` (blinding blown-out plaster/marble), `neonOverSatPct > 12%` (garish plastic greens/reds), or `contrastStd < 20` (flat muddy wash).
  - Looking up (`+22°..+40°`) from courtyards/walkways reveals empty bland sky, ugly floating undersides, bare poles, or jagged low-poly foliage blobs silhouetted against the sun.
  - Clashing color temperatures or discordant saturation between adjacent zones breaking the 60–30–10 palette discipline.
  - Grazing-angle plaza tiles produce distracting moiré shimmer.
- **PASS (≥ 8.5/10)**: Cohesive 60–30–10 palette across all 4 compass headings; warm golden key light vs cool shadow fill; smooth atmospheric perspective fading far silhouettes into haze; **every upward gaze feels cinematic and awe-inspiring** with layered curved eaves, karst spires, overhanging organic boughs, lanterns, and sightline landmarks framing the sky.

