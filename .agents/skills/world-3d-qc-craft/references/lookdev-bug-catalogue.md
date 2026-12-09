# Real-Time 3D Map Look-Dev Bug Catalogue (`Symptom → Cause → Fix`)

Production-verified lookup table for diagnosing "looks like CG / AI slop / broken renderer" artifacts in walkable real-time Three.js worlds. Check this table **before** guessing or tuning global sliders blindly.

---

## 1. Lighting, Atmosphere & Color Grade

| Symptom | Root Cause | Exact Fix |
| :--- | :--- | :--- |
| Whole map looks like uniform sepia / yellow filter | Global warm print + warm haze + warm ambient all stacked together | Split-tone grade: warm **only** mids/highlights, keep shadows cool blue-grey; set haze blue-grey away from sun `(0.60, 0.67, 0.75)` and warm only toward sun (`sa²`). |
| Distant mountains / karsts look like pale flat cardboard cut-outs | Uniform far fog is too thick and washes out rock shading contrast | Thin uniform far haze (`~0.36e-4 /m`), keep directional rock shading & baked sun self-shadow / sky occlusion on distant terrain vertices. |
| Flat daylight with zero sense of scale across wide plazas/valleys | Uniform sunlit ground with no large-scale light/shadow rhythm | Project drifting **cloud shadows** in the unified atmosphere/ground shader (cool shadow tint `(0.46, 0.52, 0.60)`) so light pools glide across the terrain. |
| Black blocks or NaN patches on random meshes | A custom/third-party material bypassed the shared atmosphere `onBeforeCompile` patch and compiled stock fog against replaced chunks | Route **every** scene material through the shared atmosphere patch helper with a unique `customProgramCacheKey`. |
| Shimmering noise inside shadowed crevices | AO or dither noise pattern rotates every frame | Use a **fixed per-pixel** noise pattern (screen-space static hash) so shadows stay rock-solid while standing or walking. |

---

## 2. Foliage, Trees & Ground Cover

| Symptom | Root Cause | Exact Fix |
| :--- | :--- | :--- |
| Trees look like uniformly lit plastic toys / green balloons | Leaves only shade by card normal with no interior crown absorption | Add **ellipsoid crown self-shadowing** in the foliage vertex shader (`vCrown = mix(0.24, 1.0, exp(-2.0 * tl))`) so the crown interior is naturally deep and shaded while sunlit tips glow. |
| Distant leaves thin out, vanish, or sparkle/flicker while walking | Standard mipmapping shrinks alpha below `alphaTest` at distance | Use **alpha-to-coverage + mip coverage boost**: `tx.a *= 1.0 + mip * 0.28` where `mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))))`. |
| Alpha-to-coverage leaves get a pale pink or bright halo against the sky | Sky was alpha-composited *after* the main scene pass | Draw the sky dome/backdrop **inside** the main MSAA scene pass before post-processing. |
| Distant trees beyond shadow-map range look pasted/floating on terrain | Real-time shadow map cuts off at 100–300m, leaving distant trunks ungrounded | Paint/bake subtle **shade-from-above** ground darkening (or sun-elongated contact ellipses) beneath distant tree clusters. |
| "Adding more leaves" makes procedural trees turn bare or lose shape | Changing instance/leaf count alters the seeded RNG draw sequence | Adjust alpha/clump **thresholds**, not loop counts, or isolate each tree's PRNG stream per stage (trunk vs branch vs leaf). |

---

## 3. Metal, Wet Stone, Glints & Specular Shimmer

| Symptom | Root Cause | Exact Fix |
| :--- | :--- | :--- |
| Bronze statues, copper roofs, or wet tiles look dull grey except for blinding white stripes | Uncapped direct specular with low roughness and weak sky reflection | Apply **soft-knee specular cap** in the material (`directSpecular *= 1.0 / (1.0 + hs / 3.2)`), raise `envMapIntensity` (`~1.6–1.9`), and mask metalness down wherever patina/rust/grime raises roughness. |
| Bright white edge rim shimmers violently on curved roofs/statues when turning camera | Sub-pixel grazing-angle Fresnel specular & sky mirror aliasing | Damp grazing specular by `nv = smoothstep(0.04, 0.30, abs(dot(N, V)))`: multiply `directSpecular` by `mix(0.30, 1.0, nv)` and `indirectSpecular` by `mix(0.45, 1.0, nv)`. |
| Single-pixel firefly glints flash and trigger bloom/streak pops in motion | Unclamped HDR specular spikes entering the MSAA resolve | Clamp fragment luminance to `~14.0` at the end of the lighting/atmosphere chunk **before** MSAA resolve. Fix glare at the source material — never crush global bloom to hide bad glints. |

---

## 4. Terrain, Karsts & Architectural Weathering

| Symptom | Root Cause | Exact Fix |
| :--- | :--- | :--- |
| "Brickwork" horizontal dashes across distant mountain cliffs | Sawtooth `fract(z / step)` used in height or normal perturbation — hard step derivative aliases at distance | Replace `fract()` ledges with a smooth `sin()` profile and fade out early using vertical pixel footprint: `1.0 - smoothstep(1.5, 4.0, fwidth(P.y))`. |
| Distant rocky slopes shimmer like "crinkled foil" | High-frequency normal noise has no distance/footprint attenuation | Fade each noise octave by its screen-space pixel footprint (`fwidth`) before it aliases past the Nyquist limit. |
| Contour-line stripes on hills/karsts after color grading | Fine strata bands are too high-amplitude (`> 0.10`), exaggerated by S-curve contrast | Keep fine strata subtle (`0.04–0.07`), rely on broad macro formation bands (`~80–120m`) + weathered moss/varnish streaks. |
| Visible radial/grid terracing on tall distant peaks | Peak elevation exceeds what the terrain mesh vertex density supports | Soften peak sharpness, densify near-hero mesh rings, or add craggy hero karst meshes on top. |
| Walls/plinths look like clean CG concrete even with PBR maps | Missing directional gravity weathering (water drips, base splash, upward dust/moss) | Add vertical rain/soot drips below ledges/eaves (faded by footprint so thin streaks don't alias >50m), splash dirt on bottom 2–3m, and `normal.y`-masked moss/dust with high matte roughness. |

---

## 5. Motion, Flicker & Shader Debugging Protocols

### A. Never Judge Real-Time Quality from Stills Alone
Artifacts like **grazing-edge shimmer, foliage alpha crawl, AO noise flicker, and moiré on plaza tiles** are often invisible in a single frozen screenshot.
- During verification, step the camera smoothly across 4–8 frames at a real `dt` (e.g., `0.016s–0.033s`, slow yaw pan + walk step) and inspect frame-to-frame pixel differences (or brightness jumps) to catch temporal flicker before declaring pass.

### B. False-Colour Mask Debugging (When a Shader Effect "Does Nothing")
Before blindly cranking uniforms `×10`:
1. Temporarily output the effect's internal masks directly as RGB (`gl_FragColor = vec4(maskA, maskB, maskC, 1.0);`) to verify the mask actually covers the intended geometry and isn't clipped to `0` or `1`.
2. Verify variable spaces (world-space vs view-space distance, object-space vs world-space normal).
3. Watch out for isotropic `fwidth` killing directional streaks at grazing angles — fade using the footprint **across** the streak axis only.
4. Remember that subtle bands visible in raw linear space often disappear after haze + filmic tone mapping; inspect after the full post chain.
