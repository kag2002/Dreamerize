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

> **Rule**: Never put `IcosahedronGeometry(r, 0)` or `ConeGeometry` blobs on hero/foreground trees! If merging into a vertex-colored `PartsBuilder` foliage mesh where alpha-testing isn't available, use **24+ small irregular branch-anchored clusters** with varied bark-visible gaps AND a textured `map`/`bumpMap` with `roughness >= 0.85`.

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
