# Art Direction, Architecture, Cinematography & AAA Game Environment Craft

Technical correctness (zero floating, no primitive spheres) is only the **floor**. To make a 3D world feel **unforgettable, cinematic, and cohesive from every angle and whenever the player looks up**, apply these 5 creative disciplines systematically during design and QC.

---

## 1. Fine Art & Global Color Direction (Hội họa & Màu sắc Tổng quan)

### A. The 60–30–10 Color Harmony Rule
Every frame — from any walkable compass heading — should obey a disciplined tonal ratio:
- **60% Atmospheric Dominant Tone**: Warm weathered limestone, emerald-olive meadows, golden-hour mist/sky, tranquil water. Low-to-medium saturation (`S: 0.15–0.42`) so the eye relaxes.
- **30% Secondary Architectural / Structural Tone**: Aged timber, warm ochre/cream lime plaster, terracotta clay roofs, carved grey-tan stone (`S: 0.25–0.52`).
- **10% Focal Accent Tone**: Imperial vermilion lacquer, gilded bronze/gold finials, blazing crimson *hoa gạo* blossoms, pink lotus petals, warm glowing lanterns (`S: 0.55–0.82`).
- **Hard Ban**: Never cover > 15% of the screen in neon RGB primaries (`S > 0.85`), blinding clipped pure white (`luma > 245` across walls/plazas), or muddy desaturated grey (`contrastStd < 22`).

### B. Value Hierarchy & Atmospheric Perspective (Sắc độ & Chiều sâu Khí quyển)
Perform the **Grayscale Squint Test** mentally on every QC screenshot:
- **Foreground**: Richest darks, sharpest texture contrast, crisp silhouettes framing the edges.
- **Midground (Hero Architecture)**: Highest clarity and figure-ground separation so monuments pop cleanly off their backdrop.
- **Background (Horizons / Karsts / Peaks)**: Progressively lighter, lower contrast, and shifted subtly toward the sky/horizon haze (`FogExp2` + height-fade). Distant rocks must NEVER appear pitch-black or sharper than foreground heroes.

### C. Warm–Cool Lighting Interplay (Tương phản Nhiệt màu Nóng – Lạnh — Anti-Sepia)
- Pair warm sunlit highlights & lantern pools (`#ffcf87`, `#ff9c42`) against cool sky-lit shadow fill (`#6c82b0`, `#4b5d82`).
- **Avoid Global Sepia Wash**: Never tint the entire image warm (warm haze + warm shadows + warm grade turns the whole map into muddy sepia). Keep haze **cool blue-grey away from the sun** and warm only toward the sun (`sa²`), and warm only midtones/highlights in color grading while keeping shadows cool.
- **Drifting Cloud Shadows**: On open sunlit maps, project subtle moving cloud shadows across terrain and plazas so broad surfaces feel alive with natural light-and-shadow rhythm instead of uniform flat sunlight.
- Never leave shadow sides completely flat black or uniformly grey; hemisphere light + subtle warm/cool bounce gives architectural moldings sculptural three-dimensionality.

### D. 360° Tonal Continuity
When spinning 360° from ANY walkable tile, all 4 compass horizons (`N`, `E`, `S`, `W`) must feel painted by the same Art Director:
- No sudden discordant "theme-park plastic" color islands.
- Plazas, embankments, and cliffs smoothly share base stone/earth undertones.

---

## 2. Architectural Monument Craft (Kiến trúc Công trình 360°)

Every building, temple, pagoda, gate, palace, bridge, or modern tower MUST satisfy **all 5 architectural standards**:

### A. Tripartite Grammar (Đế – Thân – Mái)
1. **Base / Plinth (Đế)**: Stepped stone or brick podium grounded deeply into slopes, chamfered water-table molding, mossy dampness near soil/waterline, and ceremonial steps with sculpted cheek walls (*bậc thềm rồng / mây*). **Never** plant a flat vertical wall straight into bare grass.
2. **Body / Facade (Thân)**: Real 3D relief depth — recessed doorways & window bays (`>= 0.15m` deep, NEVER flat texture stickers on a flat box!), structural columns/pilasters with plinths and capitals, timber bracket trusses (*đấu củng / vì kèo*), horizontal cornices, carved friezes, transoms/mullions, and crisp framed signage.
3. **Crown / Roof / Silhouette (Mái & Đỉnh)**: Expressive sky-piercing silhouette! Sweeping upturned curved eaves (*mái đao cong*), tiered pagoda layers with diminishing scale ratios, distinct ridge beams, corner finials (*đầu đao / kìm nóc / búp sen*), roof tile rhythm, and weathered moss patina on shaded slopes.

### B. Full 360° & Underside Craft (Không "Mặt Tiền Phim Trường")
- **All 4 Elevations Finished**: Rear and side facades must have windows, pilasters, trim, and masonry depth — never a detailed front facade attached to a blank white/yellow rear box.
- **Walkable Interiors & Soffits**: Pavilion ceilings, rafters, underside of bridge arches, and overhanging roof eaves must be detailed for **upward player gazes** (`+20°..+50°` pitch) — zero hollow backface gaps or flat untextured ceiling slabs.

### C. Human-Scale Anchors (Neo Tỷ lệ Con người)
- Keep doors (`2.2–2.8m`), stair risers (`0.16–0.20m`), balustrades (`0.90–1.05m`), benches, stone lanterns, incense cauldrons, and plaques anchored to believable human proportions so monumental roofs, pagodas, bridges, and karsts feel genuinely **colossal**.

---

## 3. Film Directing & Cinematography (Đạo diễn & Điện ảnh)

### A. The Mandatory "Look-Up Awe Test" (Kiểm định Ngước Nhìn Từ Mọi Góc)
Players explore on foot at `eyeY = groundY + 1.75m` and naturally tilt upward to admire the world. From **every major walkway, courtyard, and waterfront**, tilting up `+22° to +40°` MUST deliver an awe-inspiring cinematic frame:
- **Sky-Framing Silhouettes**: Layered curved pagoda eaves, towering stratified karsts, flags catching light, golden bridge arches, or organic branching tree canopies delicately framing the sun/sky.
- **Zero Ugly Undersides**: Looking up must never reveal floating foundation slabs, bare boxy undersides, detached stalactites, or polyhedral leaf-blobs silhouetted against the sky.
- **Vertical Layering**: Place mid-height accents (hanging red lanterns, timber brackets, blossoming branches, cable-car lines, incense wisps, circling egrets) between eye-level and the sky to create dramatic vertical depth.

### B. Foreground – Midground – Background Depth Framing
- Compose spaces so natural foreground elements (gate pillars, bridge railings, overarching banyan/kapok branches, lotus/reeds, warm lanterns) frame the midground hero monument against layered distant silhouettes (karsts, ridges, terraced hills).

### C. Leading Lines & Focal Hierarchy
- Pathways, stone steps, lantern avenues, dragon-bridge curves, and river channels should draw the eye effortlessly toward hero portals, altars, or summit spires.

---

## 4. AAA Game Level & Environment Design (Thiết kế Môi trường Game)

### A. The "Weenie" Sightline Network (Dẫn hướng Thị giác Toàn Bản đồ)
Coined by Walt Disney Imagineering and core to *Breath of the Wild* / *Elden Ring* / *Ghost of Tsushima*:
- From **almost any walkable spot**, 1–3 unmistakable tall landmarks (Khuê Văn Các, Cột Cờ, Tháp Bái Đính, Cầu Vàng, Landmark 81, Hải Đăng, Núi Đá Vôi) should read crisply on the skyline, pulling the player organically to explore.

### B. Visual Noise Budgeting (Rest Areas vs Detail Density)
- Concentrate micro-detail (carvings, lanterns, foliage clusters, filigree, props) at **focal landmarks, entrances, and silhouette edges**.
- Preserve clean **visual rest zones** (calm reflective water, cohesive cobblestone courtyards, misty sky gradients) so the world reads as **grand and serene**, never cluttered or chaotic.

### C. Lived-In Environmental Storytelling
- Ground every landmark with subtle narrative props: stone benches, incense smoke wisps, offering bowls, moored wooden sampans, bronze bells, stone steles, lantern pools, and worn flagstones — never sterile, empty architectural CAD blocks.

### D. Seamless Biome & Surface Transitions
- Soften every intersection: stone curbs between paving and grass, mossy rocks & reeds along shorelines, talus boulders where cliffs meet meadows, base dampness/moss where masonry meets soil.

---

## 5. Real-Time Graphics Craft (Đồ họa Thời gian thực)

- **Roughness Contrast**: Natural stone/moss/foliage (`0.84–0.96`), weathered wood (`0.72–0.86`), glazed imperial tiles (`0.30–0.46`), gilded bronze (`metalness 0.75–0.90, roughness 0.25–0.42`), water (`low roughness + sky reflection`). Contrasting roughness makes sunlight come alive!
- **Anti-Moiré Discipline**: Never tile razor-sharp high-contrast small grids across massive flat plazas (causes shimmering moiré at grazing player eye angles). Mix macro variation via `applyWorldSpaceWeathering` and keep mipmaps + anisotropy active.
- **Contact Grounding**: Subtle darkening / moss collar at base intersections eliminates the "CG object pasted onto terrain" look.
