---
name: dreamerize-rank-assets
description: >-
  Design system, silhouette progression, color tokens, SVG engineering rules, and
  QC checklist for Dreamerize rank emblems, streak badges, and title medallions
  under public/assets/ranks/. Use whenever adding, updating, or auditing rank
  or progression icon assets.
---

# Dreamerize Rank & Progression Emblem Design System

This skill defines the visual language and technical standards for all bespoke progression emblems in Dreamerize (`public/assets/ranks/*.svg`).

## Art Direction

Dreamerize emblems draw from traditional East Asian and Vietnamese craft materials rather than generic SaaS or mobile-game iconography:

- **Brushed pearl & silver** (`mist` / Suong Som)
- **Crackle-glazed celadon ceramic & patinated bronze** (`celadon` / Gom Su)
- **Carved nephrite jade & antique brass** (`jade` / Ngoc Luc)
- **Lacquerware amber & gold leaf** (`amber` / Ho Phach)
- **Cloisonne lapis enamel & gilded filigree** (`lapis` / Luu Ly)
- **Imperial ivory-gold astronomical astrolabe** (`celestial` / Tinh Tu)

Rules:
- Design dark-background first (tested against `#0f1419`, `#182028`, and translucent glass HUD panels).
- Maintain restrained metallic warmth and muted mineral saturation. Never use purple/pink neon gradients, heavy glow filters, or cartoon outlines.
- Zero emojis, zero decorative sparkles, zero external raster images, and zero webfont `<text>` inside SVGs.
- Every emblem must communicate clearly through shape alone at `20px` while rewarding close inspection at `128px`.

## Silhouette Progression Across 6 Tiers

As players advance from `mist` to `celestial`, each tier gains structural complexity, outer-rim articulation, and metallic warmth:

| Tier | Slug | Bilingual Name | Silhouette & Structural Growth | Primary Palette |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `mist` | Morning Mist / Suong Som | Simple circular hairline ring, thin crescent, single pearl dewdrop | `#c9d3dc` pearl, `#7e8b99` brushed silver, `#1e2730` slate field |
| 2 | `celadon` | Celadon Ceramic / Gom Su | Circular glazed disc inside riveted bronze collar with 4 shoulder lugs | `#8ead9f` celadon glaze, `#6c8a83` crackle midtone, `#bfa378` bronze |
| 3 | `jade` | Emerald Jade / Ngoc Luc | Four-foil lobed plaque with stepped brass bezel, bottom finial, 5-petal lotus | `#3d9174` nephrite, `#256e57` deep jade, `#d6bb82` antique brass |
| 4 | `amber` | Amber Gold / Ho Phach | Pointed shield medallion flanked by swept cloud-scroll wings and crest finial | `#e08e2e` amber, `#b85d1a` lacquer, `#f0cf7e` gold leaf |
| 5 | `lapis` | Lapis Sapphire / Luu Ly | Chamfered octagonal enamel crest, corner studs, cloisonne 8-point rosette | `#295da8` lapis, `#183b75` cobalt, `#f2d98e` gilded filigree |
| 6 | `celestial` | Celestial Starlight / Tinh Tu | Multi-ring armillary astrolabe pierced by 4 extended compass spires and polar star | `#f4e7c3` ivory-gold, `#dfc076` brass gold, `#101726` midnight ink |

Utility emblems:
- `streak.svg`: Minimal warm amber lantern flame for daily streaks (`#f5d380` core, `#d97724` amber, `#6d2c12` lacquer shadow).
- `streak-freeze.svg`: Celadon-frost heirloom shield with 6-axis etched crystal star (`#e2f0ef` highlight, `#8bb5b4` frost glaze, `#9aa8ad` pewter-bronze rim).

## Technical SVG Specification

Every asset in `public/assets/ranks/` must satisfy:

1. **Square viewBox**: `viewBox="0 0 128 128"` with explicit `width="128" height="128"`.
2. **Accessible metadata**: `role="img"`, `aria-labelledby="<id>-title"`, and a concise `<title id="<id>-title">` inside the root `<svg>`.
3. **Namespace and self-containment**: Standard `xmlns="http://www.w3.org/2000/svg"` only. Zero external URLs, zero `<image>` tags, zero `<script>` tags, zero CSS imports, zero `<text>` nodes.
4. **Unique gradient/filter IDs**: Prefix every `<defs>` ID with the asset slug (for example `jade-field`, `lapis-rim`) so emblems can be safely inlined in the same DOM document without ID collisions.
5. **Safe margins**: Keep outer geometry comfortably inside `4..124` on both axes so strokes and spires never clip at any render size.
6. **Legibility at 20px**: Separate primary silhouettes with clear value contrast (light metallic bezel over dark mineral field, luminous core motif). Fine crackle lines, rivets, and ticks must stay subtle enough not to blur into noise at `20px`.
7. **Deterministic clean geometry**: Prefer symmetric geometric paths, arcs, and ellipses over hand-jittered polygons. Keep file size lightweight (target under `6 KB` per SVG).

## QC Checklist

Before accepting any new or modified rank SVG:

- [ ] File parses as well-formed XML with zero syntax errors.
- [ ] `viewBox="0 0 128 128"` and `<title>` are present.
- [ ] No external `http://` or `https://` references other than the SVG `xmlns` attribute.
- [ ] No neon purple/pink hues or gratuitous drop-shadow blobs.
- [ ] Outer silhouette is distinguishable from adjacent tiers even in monochrome at `20px`.
- [ ] Asset matches its registered path in `src/shared/progression/ranks.ts` (`/assets/ranks/<slug>.svg`).
- [ ] No em dashes, en dashes, or emojis appear inside `<title>` or comments.

## Validation Command

```bash
node -e '
const fs = require("fs"), path = require("path");
const dir = "public/assets/ranks";
for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".svg"))) {
  const s = fs.readFileSync(path.join(dir, f), "utf8");
  console.log(f, {
    viewBox: s.includes("viewBox=\"0 0 128 128\""),
    title: /<title[^>]*>[^<]+<\/title>/.test(s),
    noExtUrl: !/(https?:\/\/(?!www\.w3\.org\/2000\/svg))/.test(s),
    bytes: Buffer.byteLength(s, "utf8")
  });
}
'
```
