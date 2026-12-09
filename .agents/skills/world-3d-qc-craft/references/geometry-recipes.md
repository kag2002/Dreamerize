# Dreamerize 3D Craft Recipes (Three.js & GLSL)

Copy-pasteable, production-verified recipes grounded in Dreamerize's actual scene APIs (`src/client/scene/`).

---

## 1. Zero-Float Rooted 5-Blade Grass Tuft (`InstancedMesh`)

Never emit single blades starting at `y = 0`. Use a 5-blade curved tuft with roots extending to `y = -0.22` and anchor to the lowest of 4 neighbor terrain samples:

```ts
const tuftBlades = [
  { angle: 0.0,  ox:  0.00, oz:  0.00, h: 0.68, w: 0.062, lean: 0.14 },
  { angle: 1.26, ox:  0.05, oz:  0.03, h: 0.56, w: 0.055, lean: 0.16 },
  { angle: 2.51, ox: -0.04, oz:  0.05, h: 0.62, w: 0.058, lean: 0.15 },
  { angle: 3.77, ox: -0.05, oz: -0.04, h: 0.48, w: 0.050, lean: 0.13 },
  { angle: 5.03, ox:  0.04, oz: -0.05, h: 0.54, w: 0.052, lean: 0.15 },
];
// For each blade: yRoot = -0.22, yMid = h * 0.48, yTip = h
// Grounding on sloped/tessellated terrain:
const seatedY = Math.min(gy, hL, hR, hD, hU) - 0.04;
```

---

## 2. True Botanical Alpha-Tested Leaf-Card Tree (Hero Quality)

For hero & mid-ground trees, combine **seeded organic asymmetric branching** with **alpha-tested botanical leaf-card sprays** using Dreamerize's `createBotanicalLeafAtlasTexture` (`src/client/scene/textures/pbrTextures.ts`):

```ts
// 1. Seeded per-tree PRNG so NO two trees share identical angles or silhouette
let s = ((Math.round(x * 13.7) * 73856093) ^ (Math.round(z * 17.3) * 19349663) ^ 0x9e3779b9) >>> 0;
const rand = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// 2. Curved organic trunk + 4 flared root buttresses (rooted -0.35m below groundY)
// Use CatmullRomCurve3 + createSmoothTaperedTubeGeometry (or 2-segment tapered struts)
// + 5-6 asymmetric primary boughs + 2 forked secondary twigs per bough.

// 3. Botanical Leaf-Card Material (zero solid-polyhedron blob look!)
const leafTex = createBotanicalLeafAtlasTexture(renderer, 512);
const leafMat = new THREE.MeshStandardMaterial({
  map: leafTex,
  alphaTest: 0.42,
  side: THREE.DoubleSide,
  roughness: 0.86,
  metalness: 0.0,
});

// 4. Crossed curved spray cluster geometry (3 intersecting arched quads per instanced spray)
// Place 18-32 instanced sprays clustered around branch & twig tips with randomized pitch/yaw/roll,
// scale (0.75..1.45), and per-instance HSL tint (darker inside canopy, warmer sunlit tips).
```

### 2B. Crown Self-Shadowing & Mip-Boosted Alpha (Biggest Foliage Realism Win)

To prevent trees from looking like uniformly lit plastic cards and to stop distant leaves from thinning out or shimmering in motion:

```glsl
// Vertex shader: approximate sun path length `tl` through the unit crown ellipsoid
// Store per-leaf-vertex crown-normalized position `aCrownPos` (relative to crown center / half-size)
vec3 localSun = normalize(transpose(mat3(instanceMatrix)) * uSunDir);
// Ray-sphere intersection from aCrownPos along localSun gives exit distance `tl`:
float b = dot(aCrownPos, localSun);
float c = dot(aCrownPos, aCrownPos) - 1.0;
float tl = max(0.0, -b + sqrt(max(0.0, b * b - c)));
vCrownLight = mix(0.24, 1.0, exp(-2.0 * tl)); // Multiply direct light; translucency * mix(0.45,1.0,vCrownLight)

// Fragment shader (with alphaToCoverage or alphaTest): prevent distant leaves from blinking/vanishing
vec2 dx = dFdx(vUv * uTexSize);
vec2 dy = dFdy(vUv * uTexSize);
float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
diffuseColor.a *= 1.0 + mip * 0.28;
```

> **Rule**: Never put `IcosahedronGeometry(r, 0)` or `ConeGeometry` blobs on hero/foreground trees! If merging into a vertex-colored `PartsBuilder` foliage mesh where alpha-testing isn't available, use **24+ small irregular branch-anchored clusters** with varied bark-visible gaps AND a textured `map`/`bumpMap` with `roughness >= 0.85`. Also paint/bake subtle **shade-from-above** ground darkening under distant tree groves outside shadow-map range so they never read as floating.

---

## 3. Beveled & Weathered Masonry / Stone Walls (`createWeatheredWallGeometry`)

Replace raw `BoxGeometry` walls, plinths, and parapets with beveled/undulated masonry + world-space moss & dirt patina:

```ts
import { createWeatheredWallGeometry, applyWorldBoxUV } from './vietnamGeometryHelpers';
import { applyWorldSpaceWeathering } from '../textures/pbrTextures';

// 1. Beveled & subtly weathered geometry (no razor-sharp 90-degree CG edges)
const wallGeo = createWeatheredWallGeometry(width, height, depth, seed, 0.065, 0.024);
wallGeo.translate(wx, wy + height * 0.5, wz);
applyWorldBoxUV(wallGeo, 2.4);

// 2. Material with real PBR normal/roughness + world-space base moss & damp patina
const weatheredStoneMat = applyWorldSpaceWeathering(
  new THREE.MeshStandardMaterial({
    map: stonePbr.map,
    normalMap: stonePbr.normalMap,
    roughnessMap: stonePbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  }),
  {
    macroScale: 0.16,
    mossHeight: 0.42,
    mossColor: '#365424',
    dampRoughness: 0.44,
    dirtTint: '#483a2b',
  }
);
```

---

## 4. Rugged Stratified Karsts & Crags (Zero Smooth Pills / Mushroom Caps)

```ts
// Main karst massif: high-segment stratified limestone with tidal undercut & jagged crest
const peak = createHaLongKarstGeometry(seed, radius, height, leanX, leanZ);
peak.translate(kx, groundY - 4.0, kz); // Sink >= 4m into terrain/seabed

// 2-3 flanking craggy shoulder buttresses for authentic multi-tiered silhouette
for (let s = 0; s < 3; s++) {
  const sa = seed * 0.7 + (s / 3) * Math.PI * 2;
  const buttress = createHaLongKarstGeometry(seed + 17 + s * 5, radius * 0.52, height * (0.42 + s * 0.14), Math.cos(sa) * 1.4, Math.sin(sa) * 1.4);
  buttress.translate(kx + Math.cos(sa) * radius * 0.54, groundY - 4.5, kz + Math.sin(sa) * radius * 0.54);
}

// Clinging mossy scrub nestled along upper ledges (detail = 2, varied radii, never one smooth dome!)
```

---

## 5. Organic 3D Value-Noise fBm Moss & Limestone Shader (Zero Zebra Stripes!)

**NEVER** write `sin(worldPos.x * k + sin(worldPos.z * k))` in fragment shaders — it always creates periodic diagonal stripes. Always use **3D hash value-noise fBm**:

```glsl
float mossHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float mossNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(mossHash(i + vec3(0,0,0)), mossHash(i + vec3(1,0,0)), f.x),
        mix(mossHash(i + vec3(0,1,0)), mossHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(mossHash(i + vec3(0,0,1)), mossHash(i + vec3(1,0,1)), f.x),
        mix(mossHash(i + vec3(0,1,1)), mossHash(i + vec3(1,1,1)), f.x), f.y), f.z
  );
}
// Combine 3 octaves (0.45, 1.35, 3.8) + normal.y slope mask + crevice darkening:
float n1 = mossNoise(mp * 0.45);
float n2 = mossNoise(mp * 1.35 + vec3(11.3, 4.7, 8.2));
float n3 = mossNoise(mp * 3.80 + vec3(3.1, 19.4, 2.5));
float fbm = n1 * 0.52 + n2 * 0.32 + n3 * 0.16;
float upSlope = smoothstep(0.32, 0.85, vWorldNormal.y);
```

---

## 6. Hillside Grounding & Vehicle Alignment Formulas

- **Terraces, Stairs, Kiosks on Slopes**: Sample all 4 footprint corners `(minX..maxX, minZ..maxZ)`, find `minGround = Math.min(...corners)` and `maxGround = Math.max(...corners)`, set top deck at `maxGround + plinthH`, and extend the retaining skirt down to `minGround - 6.0` (or `-9.0` on cliffs).
- **Wheeled Vehicles / Flat Props on Pavements**: Sample 4 wheel/corner points and place at `Math.max(...wheelGrounds) + tireClearance` so tires never sink through slopes.

---

## 7. Performance & Disposal Guardrails

1. **Draw-Call Budget**: Always batch static parts by material using `PartsBuilder` or `mergeNormalized`; batch repeating foliage/grass/props via `THREE.InstancedMesh`. Never spawn 100+ individual unmerged `THREE.Mesh` leaves or rocks.
2. **Resource Disposal**: Push every dynamically created `Material` into `ctx.extraMaterials` (or register with `ResourceScope` / `ThreeResourceDisposer`) so map transitions never leak GPU memory.
3. **Programmatic Geometry QC**: For hero architectural complexes, verify silhouette/ornament density with `MultiAngleQcAgent` (`src/client/scene/framework/MultiAngleQcAgent.ts`).

---

## 8. Glare-Free Metal, Patinated Bronze & Wet Tiles (Anti-Shimmer Specular)

Naive metallic/glossy materials (`metalness >= 0.6, roughness <= 0.35`) look dull grey in shadow and explode into blinding white stripes + flickering sub-pixel rim aliasing when catching the sun. Fix glare **at the source material** (never crush global bloom):

```glsl
// Inject right after `#include <lights_fragment_end>` on metal/bronze/glazed-tile/wet materials:
float hs = max(reflectedLight.directSpecular.r,
           max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
reflectedLight.directSpecular *= 1.0 / (1.0 + hs / 3.2);          // soft-knee sun glint cap (1-2 matte, 3-7 satin)

float nv = smoothstep(0.04, 0.30, abs(dot(geometryNormal, geometryViewDir)));
reflectedLight.directSpecular   *= mix(0.30, 1.0, nv);            // kill white rim shimmer on curved silhouettes
reflectedLight.indirectSpecular *= mix(0.45, 1.0, nv);            // kill bright sky-mirror edge flicker
```
- Pair with higher `envMapIntensity` (`1.6–1.9`) so the sky reflection gives readable metallic sheen even out of direct sun, and **mask `metalness` down toward `0.0`** wherever patina/rust/grime raises roughness.
- Clamp final fragment luminance to `~14.0` before MSAA resolve so 1-pixel HDR glints never cause temporal flicker.

---

## 9. Footprint-Faded Rock Strata & Gravity Rain-Drip Weathering

### A. Zero "Brickwork" / "Crinkled Foil" on Far Cliffs & Terrain
**NEVER** use sawtooth `fract(z / step)` for rock ledges or normal bumps — its hard discontinuity turns into rows of bright/dark brickwork dashes at distance. Always use a smooth `sin()` profile and fade high-frequency relief by its screen-space pixel footprint (`fwidth`):

```glsl
// Smooth dipping strata bed faded before it aliases past Nyquist:
float led = 0.5 + 0.5 * sin(6.2832 * (strataY / 28.0 + 0.25 * mossNoise(vWorldPos * 0.003)));
float footprintFade = 1.0 - smoothstep(1.5, 4.0, fwidth(vWorldPos.y));
strataNormalPerturb += 1.2 * led * steepMask * footprintFade;
```
- Keep fine strata amplitude subtle (`0.04–0.07`) so post-process contrast doesn't turn mountains into contour-line stripes; rely on broad macro bands (`~80–120m`) + baked distant vertex sun self-shadow & sky occlusion.

### B. Vertical Rain / Soot / Rust Drips Below Ledges & Seams
Augment base moss/dampness with gravity-driven streaks below cornices, eaves, and panel seams:
- Modulate streak length randomly (`0.5–3.0m`) along horizontal wall coordinates and **fade by horizontal footprint (`fwidth`)** so thin streaks vanish cleanly beyond `~50m` instead of shimmering.
- Automatically boost roughness (`0.88–0.96`) and suppress metalness inside weathered dirt/moss/rust patches.

---

## 10. Unified Directional Atmosphere & Anti-Sepia Split Grade

1. **Directional Haze + Drifting Cloud Shadows**: Replace stock uniform fog via a shared atmosphere chunk (routing **every** material through the same `onBeforeCompile` patch + unique `customProgramCacheKey`):
   - Keep haze **cool blue-grey `(0.60, 0.67, 0.75)` away from the sun**, warming smoothly only toward the sun (`sa²`).
   - Keep uniform far haze thin (`~0.36e-4 /m`) so distant karsts/mountains read as sculpted rock, not pale cardboard cut-outs.
   - Project gentle drifting **cloud shadows** `(0.46, 0.52, 0.60)` onto the ground to break up flat uniform sunlight across wide maps.
2. **Split-Tone Color Grade (Warm Light, Cool Shadows — Zero Global Sepia)**:
   ```glsl
   // Warm only midtones/highlights; keep shadows cool blue-slate + subtle black lift
   col *= mix(vec3(0.98, 1.0, 1.03), vec3(1.045, 1.0, 0.91), smoothstep(0.12, 0.70, luma));
   col  = mix(col, col * vec3(0.90, 0.985, 1.10), (1.0 - smoothstep(0.0, 0.38, luma)) * 0.65);
   col  = col * (1.0 - 0.012) + vec3(0.009, 0.010, 0.012);
   ```
