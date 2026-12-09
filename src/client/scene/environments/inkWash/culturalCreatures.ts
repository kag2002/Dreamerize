import * as THREE from 'three';
import type { InkWashSharedUniforms } from './shaders';
import { attachInkBrushOutlines, createInkTrailMaterial, createInkWashObjectMaterial } from './shaders';
import { SW_LOTUS_LAKE, WATER_LEVEL, ZIGZAG_BRIDGE_ANCHOR, getBaseTerrainHeight, getRiverCenterX } from './terrain';

export interface CulturalCreaturesResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

interface KoiSwimmer {
  root: THREE.Group;
  tail: THREE.Mesh;
  mode: 'river' | 'pond-n' | 'pond-sw' | 'plunge';
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

interface InkShrimpAgent {
  root: THREE.Group;
  tailFan: THREE.Mesh;
  mode: 'river' | 'pond-n' | 'pond-sw' | 'plunge';
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

interface KongmingLanternState {
  x: number;
  y: number;
  z: number;
  vy: number;
  driftPhase: number;
  scale: number;
  minY: number;
  maxY: number;
}

// Module-scope scratch math objects (ZERO per-frame allocations)
const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vNext = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

/**
 * Builds an articulated Qi Baishi (Tề Bạch Thạch) style translucent ink-wash Shrimp (Tôm Thủy Mặc)
 * with curved carapace segments, long sweeping delicate antennae, tiny ink eyes, and fanning tail!
 */
function createInkShrimp(
  translucentInkMat: THREE.Material,
  deepInkMat: THREE.Material,
): { root: THREE.Group; tailFan: THREE.Mesh } {
  const root = new THREE.Group();

  // Translucent cephalothorax (head-chest shell)
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.44, 7), translucentInkMat);
  head.rotation.x = Math.PI * 0.5;
  head.position.set(0, 0.02, 0.24);
  root.add(head);

  // Curved segmented abdomen (5 iconic Qi Baishi curved ink carapace rings)
  const segSizes = [0.125, 0.11, 0.095, 0.078, 0.058];
  const segOffsetsZ = [-0.04, -0.22, -0.39, -0.54, -0.66];
  const segOffsetsY = [0.03, 0.01, -0.02, -0.06, -0.1];
  for (let i = 0; i < segSizes.length; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(segSizes[i], 7, 6), translucentInkMat);
    seg.scale.set(0.82, 0.78, 1.38);
    seg.position.set(0, segOffsetsY[i], segOffsetsZ[i]);
    root.add(seg);
  }

  // Two crisp black ink bead eyes on stalks
  const eyeGeo = new THREE.SphereGeometry(0.028, 6, 5);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, deepInkMat);
    eye.position.set(side * 0.09, 0.08, 0.46);
    root.add(eye);
  }

  // Long sweeping calligraphic ink whiskers (râu tôm Tề Bạch Thạch) & slender pincers!
  for (const side of [-1, 1]) {
    const whiskerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.04, 0.48),
      new THREE.Vector3(side * 0.32, 0.08, 0.92),
      new THREE.Vector3(side * 0.58, 0.02, 1.48),
      new THREE.Vector3(side * 0.76, -0.05, 1.98),
    ]);
    const whisker = new THREE.Mesh(new THREE.TubeGeometry(whiskerCurve, 10, 0.011, 4, false), deepInkMat);
    root.add(whisker);

    // Graceful articulated front cheliped (càng tôm)
    const pincerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.08, -0.02, 0.36),
      new THREE.Vector3(side * 0.22, -0.04, 0.74),
      new THREE.Vector3(side * 0.16, -0.02, 1.12),
    ]);
    const pincer = new THREE.Mesh(new THREE.TubeGeometry(pincerCurve, 7, 0.018, 4, false), deepInkMat);
    root.add(pincer);
  }

  // Articulated fanning tail uropod
  const tailGeo = new THREE.ConeGeometry(0.14, 0.28, 4);
  tailGeo.rotateX(Math.PI * 0.5);
  tailGeo.scale(1.15, 0.22, 1.0);
  tailGeo.translate(0, 0, -0.12);
  const tailFan = new THREE.Mesh(tailGeo, deepInkMat);
  tailFan.position.set(0, -0.1, -0.72);
  root.add(tailFan);

  return { root, tailFan };
}

/**
 * Builds richly patterned Koi varieties:
 * - 'kohaku': Ivory white with vivid vermilion dorsal patches
 * - 'tancho': Pure paper-white with single signature vermilion crown disc
 * - 'sumi': Velvet sumi-black ink with pale silver-ivory side sash
 */
function createDetailedKoi(
  variety: 'kohaku' | 'tancho' | 'sumi',
  ivoryMat: THREE.Material,
  inkMat: THREE.Material,
  vermilionMat: THREE.Material,
  finMat: THREE.Material,
): { root: THREE.Group; tail: THREE.Mesh } {
  const root = new THREE.Group();
  const baseMat = variety === 'sumi' ? inkMat : ivoryMat;

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), baseMat);
  torso.scale.set(0.66, 0.56, 2.55);
  root.add(torso);

  if (variety === 'tancho') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), vermilionMat);
    crown.scale.set(0.95, 0.32, 1.1);
    crown.position.set(0, 0.085, 0.24);
    root.add(crown);
  } else if (variety === 'kohaku') {
    const patch1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), vermilionMat);
    patch1.scale.set(0.88, 0.42, 1.55);
    patch1.position.set(0, 0.075, 0.14);
    root.add(patch1);
    const patch2 = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), vermilionMat);
    patch2.scale.set(0.82, 0.38, 1.35);
    patch2.position.set(0, 0.068, -0.18);
    root.add(patch2);
  } else {
    const band = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), ivoryMat);
    band.scale.set(0.94, 0.45, 1.2);
    band.position.set(0, 0.068, 0.08);
    root.add(band);
  }

  // Flowing butterfly koi pectoral fins
  const finGeo = new THREE.ConeGeometry(0.11, 0.34, 4);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.rotation.z = side * Math.PI * 0.45;
    fin.rotation.x = -0.32;
    fin.scale.set(0.24, 1.0, 0.85);
    fin.position.set(side * 0.16, -0.02, 0.12);
    root.add(fin);
  }

  // Flowing bifurcated tail fin
  const tailGeo = new THREE.ConeGeometry(0.17, 0.52, 4);
  tailGeo.rotateX(Math.PI * 0.5);
  tailGeo.scale(0.24, 1.0, 1.0);
  tailGeo.translate(0, 0, -0.24);
  const tail = new THREE.Mesh(tailGeo, variety === 'sumi' ? inkMat : finMat);
  tail.position.set(0, 0, -0.4);
  root.add(tail);

  return { root, tail };
}

/**
 * Builds an adorable composite ink-wash Giant Panda (Gấu Trúc Đại Hùng Miêu).
 */
function createInkPanda(
  ivoryMat: THREE.Material,
  inkMat: THREE.Material,
  bambooMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), ivoryMat);
  belly.scale.set(1.05, 1.15, 0.95);
  belly.position.y = 0.72;
  g.add(belly);

  const shoulderBand = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.42, 10), inkMat);
  shoulderBand.position.y = 1.14;
  g.add(shoulderBand);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), ivoryMat);
  head.position.set(0, 1.66, 0.12);
  g.add(head);

  // Ears & iconic black eye patches + nose
  const earGeo = new THREE.SphereGeometry(0.14, 7, 6);
  const patchGeo = new THREE.SphereGeometry(0.11, 7, 6);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, inkMat);
    ear.position.set(side * 0.34, 2.02, 0.08);
    g.add(ear);
    const patch = new THREE.Mesh(patchGeo, inkMat);
    patch.scale.set(1.0, 1.25, 0.45);
    patch.position.set(side * 0.17, 1.72, 0.52);
    g.add(patch);

    // Seated black legs & arms
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 4, 7), inkMat);
    leg.rotation.x = Math.PI * 0.45;
    leg.position.set(side * 0.44, 0.24, 0.48);
    g.add(leg);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.45, 4, 7), inkMat);
    arm.rotation.set(0.75, 0, side * -0.45);
    arm.position.set(side * 0.56, 1.02, 0.34);
    g.add(arm);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), inkMat);
  nose.position.set(0, 1.56, 0.58);
  g.add(nose);

  // Bamboo shoot held in paws
  const shoot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 1.45, 6), bambooMat);
  shoot.position.set(0.18, 1.18, 0.62);
  shoot.rotation.z = -0.35;
  g.add(shoot);

  return g;
}

/**
 * Builds a graceful Auspicious Ink-Wash Sika Deer (Hươu Thần) with branching antlers.
 */
function createAuspiciousDeer(ivoryMat: THREE.Material, inkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.92, 5, 8), ivoryMat);
  body.rotation.x = Math.PI * 0.5;
  body.position.y = 1.25;
  g.add(body);

  const legGeo = new THREE.CylinderGeometry(0.055, 0.04, 1.18, 6);
  for (const [lx, lz] of [
    [-0.18, 0.42],
    [0.18, 0.42],
    [-0.18, -0.42],
    [0.18, -0.42],
  ]) {
    const leg = new THREE.Mesh(legGeo, inkMat);
    leg.position.set(lx, 0.58, lz);
    g.add(leg);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.78, 7), ivoryMat);
  neck.rotation.x = 0.28;
  neck.position.set(0, 1.72, 0.56);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 7), ivoryMat);
  head.scale.set(0.85, 0.85, 1.45);
  head.position.set(0, 2.12, 0.74);
  g.add(head);

  // Branching calligraphic antlers
  for (const side of [-1, 1]) {
    const mainHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.68, 5), inkMat);
    mainHorn.position.set(side * 0.16, 2.52, 0.68);
    mainHorn.rotation.set(-0.25, 0, side * -0.42);
    g.add(mainHorn);

    const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.32, 5), inkMat);
    tine.position.set(side * 0.25, 2.56, 0.78);
    tine.rotation.set(0.35, 0, side * -0.2);
    g.add(tine);
  }

  return g;
}

/**
 * Builds the living mythical & cultural fauna of Sơn Thủy Mặc:
 * - Soaring 58m Celestial Chinese Ink Dragon (Mặc Long Xuyên Vân) & Vermilion Pearl
 * - Soaring Vermilion-Crested Phoenix (Phượng Hoàng)
 * - 36 Detailed Koi Fish (Kohaku, Tancho, Sumi) across all waterways
 * - 32 Qi Baishi Translucent Ink-Wash Shrimp (Tôm Thủy Mặc) with long sweeping antennae
 * - 6 Ink-Wash Giant Pandas (Gấu Trúc) & 8 Auspicious Sika Deer (Hươu Thần)
 * - 70 Rising Kongming Paper Sky Lanterns (Đèn Khổng Minh)
 */
export function buildCulturalCreatures(uniforms: InkWashSharedUniforms): CulturalCreaturesResult {
  const group = new THREE.Group();
  group.name = 'ChineseCulturalCreaturesGroup';

  const deepInkMat = createInkWashObjectMaterial(uniforms, { baseColor: '#111111', outlineStrength: 0.72 });
  const darkSlateMat = createInkWashObjectMaterial(uniforms, { baseColor: '#3a3a3a', outlineStrength: 0.78 });
  const translucentShrimpMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#767b84',
    outlineStrength: 0.85,
    transparent: true,
    opacity: 0.84,
  });
  const ivoryMat = createInkWashObjectMaterial(uniforms, { baseColor: '#f4efe6', outlineStrength: 0.68 });
  const finMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#eae3d2',
    outlineStrength: 0.45,
    doubleSide: true,
  });
  const bambooMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2e6b62',
    accentColor: '#2e6b62',
    accentMix: 0.55,
    outlineStrength: 0.65,
  });
  const vermilionMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c83e2b',
    accentColor: '#c83e2b',
    accentMix: 0.9,
    outlineStrength: 0.32,
    emissiveColor: '#c83e2b',
    emissiveStrength: 0.54,
  });
  const warmLanternMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c99a45',
    accentColor: '#c83e2b',
    accentMix: 0.45,
    outlineStrength: 0.25,
    emissiveColor: '#d48d3b',
    emissiveStrength: 0.65,
  });
  // Dynamic wet-ink water trail materials ("Vết cọ động") for Koi, Shrimp & Dragon
  const koiInkTrailMat = createInkTrailMaterial(uniforms, '#24292e', 0.44);
  const shrimpInkTrailMat = createInkTrailMaterial(uniforms, '#4c565e', 0.32);
  const dragonMistTrailMat = createInkTrailMaterial(uniforms, '#585c60', 0.26);

  // =========================================================================
  // 1. MẶC LONG XUYÊN VÂN — Soaring 58m Articulated Chinese Celestial Dragon
  // =========================================================================
  const dragonGroup = new THREE.Group();
  dragonGroup.name = 'CelestialInkDragon';
  const dragonSegments: THREE.Group[] = [];
  const segCount = 24;

  // Chasing Flaming Vermilion Dragon Pearl (Châu Long)
  const dragonPearl = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), vermilionMat);
  dragonGroup.add(dragonPearl);

  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Group();
    const t = i / (segCount - 1);
    const radius = i === 0 ? 1.55 : THREE.MathUtils.lerp(1.38, 0.24, Math.pow(t, 0.85));

    if (i === 0) {
      // Sculpted Majestic Chinese Dragon Head with Snout, Antler Horns, Whiskers & Vermilion Mane
      const skull = new THREE.Mesh(new THREE.SphereGeometry(1.42, 12, 10), deepInkMat);
      skull.scale.set(0.95, 0.85, 1.55);
      seg.add(skull);

      const snout = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.92, 1.95), deepInkMat);
      snout.position.set(0, -0.15, 1.65);
      seg.add(snout);

      // Glowing vermilion dragon eyes & stag-like celestial horns
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), vermilionMat);
        eye.position.set(side * 0.78, 0.34, 0.82);
        seg.add(eye);

        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.55, 0.85, -0.15),
          new THREE.Vector3(side * 1.15, 1.95, -1.2),
          new THREE.Vector3(side * 1.42, 2.75, -2.55),
        ]);
        seg.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.16, 6, false), ivoryMat));

        // Flowing calligraphic dragon whiskers (râu rồng)
        const whiskerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.62, -0.1, 2.2),
          new THREE.Vector3(side * 2.1, -0.45, 1.45),
          new THREE.Vector3(side * 3.1, 0.35, -0.2),
        ]);
        seg.add(new THREE.Mesh(new THREE.TubeGeometry(whiskerCurve, 10, 0.08, 5, false), vermilionMat));
      }
    } else {
      const bodyOrb = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), i % 3 === 0 ? darkSlateMat : deepInkMat);
      bodyOrb.scale.set(1.0, 0.92, 1.55);
      seg.add(bodyOrb);

      // Vermilion dorsal ridge fin spine along the dragon's back
      const spine = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.34, radius * 1.35, 4), vermilionMat);
      spine.position.y = radius * 1.05;
      spine.rotation.x = -0.35;
      seg.add(spine);

      // Four clawed celestial dragon limbs at shoulders (i=5) and hips (i=14)
      if (i === 5 || i === 14) {
        for (const side of [-1, 1]) {
          const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 2.4, 6), deepInkMat);
          limb.position.set(side * (radius + 0.7), -0.85, 0);
          limb.rotation.z = side * 0.65;
          seg.add(limb);

          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 4), ivoryMat);
          claw.position.set(side * (radius + 1.55), -1.75, 0.25);
          claw.rotation.x = 0.65;
          seg.add(claw);
        }
      }
    }

    if (i === segCount - 1) {
      // Flowing celestial ink-mist ribbon trailing behind the Dragon's tail
      const dTrailGeo = new THREE.PlaneGeometry(2.6, 16.0, 1, 6);
      dTrailGeo.rotateX(-Math.PI * 0.5);
      const dTrail = new THREE.Mesh(dTrailGeo, dragonMistTrailMat);
      dTrail.name = 'DragonInkWakeTrail';
      dTrail.position.set(0, 0, -8.5);
      seg.add(dTrail);
    }

    dragonGroup.add(seg);
    dragonSegments.push(seg);
  }
  group.add(dragonGroup);

  // =========================================================================
  // 2. PHƯỢNG HOÀNG — Soaring Vermilion-Crested Celestial Phoenix
  // =========================================================================
  const phoenixRoot = new THREE.Group();
  phoenixRoot.name = 'CelestialPhoenix';
  const phBody = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), vermilionMat);
  phBody.scale.set(0.82, 0.75, 2.2);
  phoenixRoot.add(phBody);

  const phNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.75, 7), vermilionMat);
  phNeck.rotation.x = Math.PI * 0.42;
  phNeck.position.set(0, 0.35, 1.85);
  phoenixRoot.add(phNeck);

  const phHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), ivoryMat);
  phHead.position.set(0, 0.62, 2.68);
  phoenixRoot.add(phHead);

  // Radiant phoenix crown plumes
  for (let p = 0; p < 3; p++) {
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.95, 5), vermilionMat);
    plume.position.set((p - 1) * 0.14, 0.95, 2.45 - p * 0.08);
    plume.rotation.x = -0.75;
    phoenixRoot.add(plume);
  }

  const buildPhoenixWing = (side: -1 | 1) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(side * 0.45, 0.15, 0.2);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 1.4), vermilionMat);
    inner.position.set(side * 1.4, 0, 0);
    wPivot.add(inner);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.05), deepInkMat);
    outer.position.set(side * 3.85, 0, -0.25);
    outer.rotation.y = side * -0.18;
    wPivot.add(outer);
    return wPivot;
  };
  const phLeftWing = buildPhoenixWing(-1);
  const phRightWing = buildPhoenixWing(1);
  phoenixRoot.add(phLeftWing, phRightWing);

  // 5 Flowing Phoenix Ribbon Tail Plumes
  const phTailPlumes: THREE.Mesh[] = [];
  for (let t = 0; t < 5; t++) {
    const ribbonGeo = new THREE.BoxGeometry(0.22, 0.04, 6.2 + (2 - Math.abs(t - 2)) * 1.4);
    ribbonGeo.translate(0, 0, -3.4);
    const ribbon = new THREE.Mesh(ribbonGeo, t % 2 === 0 ? vermilionMat : deepInkMat);
    ribbon.position.set((t - 2) * 0.26, 0, -1.2);
    ribbon.rotation.y = (t - 2) * 0.14;
    phoenixRoot.add(ribbon);
    phTailPlumes.push(ribbon);
  }
  phoenixRoot.scale.setScalar(1.35);
  group.add(phoenixRoot);

  // =========================================================================
  // 3. 36 RICH KOI SHOALS (Kohaku, Tancho, Sumi) across ALL Waterways
  // =========================================================================
  const koiGroup = new THREE.Group();
  koiGroup.name = 'ExpandedKoiShoals';
  const koiSwimmers: KoiSwimmer[] = [];
  const varieties: Array<'kohaku' | 'tancho' | 'sumi'> = ['kohaku', 'tancho', 'sumi'];

  const koiWakeGeo = new THREE.PlaneGeometry(0.68, 3.6, 1, 5);
  koiWakeGeo.rotateX(-Math.PI * 0.5);
  for (let i = 0; i < 36; i++) {
    const variety = varieties[i % 3];
    const koi = createDetailedKoi(variety, ivoryMat, deepInkMat, vermilionMat, finMat);
    const koiWake = new THREE.Mesh(koiWakeGeo, koiInkTrailMat);
    koiWake.name = 'KoiInkTrail';
    koiWake.position.set(0, 0.08, -2.15);
    koi.root.add(koiWake);
    koi.root.scale.setScalar(1.15 + (i % 4) * 0.24);
    koiGroup.add(koi.root);

    if (i < 16) {
      // Main Mirror Ink River (from Southern Harbor to Northern Bend)
      koiSwimmers.push({
        root: koi.root,
        tail: koi.tail,
        mode: 'river',
        centerX: (i % 2 === 0 ? -1 : 1) * (3.2 + (i % 4) * 2.2),
        centerZ: -86 + i * 14.5,
        radiusX: 2.2 + (i % 3) * 1.1,
        radiusZ: 10.5 + (i % 3) * 3.5,
        speed: 0.24 + (i % 4) * 0.035,
        phase: i * 0.72,
      });
    } else if (i < 24) {
      // Northern Lotus Pond around Nine-Turn Zigzag Bridge
      const k = i - 16;
      koiSwimmers.push({
        root: koi.root,
        tail: koi.tail,
        mode: 'pond-n',
        centerX: ZIGZAG_BRIDGE_ANCHOR.x + (k - 3.5) * 3.8,
        centerZ: ZIGZAG_BRIDGE_ANCHOR.z + (k % 2 === 0 ? -5.5 : 5.5),
        radiusX: 5.5 + (k % 3) * 2.4,
        radiusZ: 4.5 + (k % 2) * 2.6,
        speed: 0.34 + (k % 3) * 0.045,
        phase: k * 0.95,
      });
    } else if (i < 32) {
      // Southwest Hundred-Petal Lotus Lake (-78, 94)
      const k = i - 24;
      koiSwimmers.push({
        root: koi.root,
        tail: koi.tail,
        mode: 'pond-sw',
        centerX: SW_LOTUS_LAKE.x + (k - 3.5) * 4.2,
        centerZ: SW_LOTUS_LAKE.z + (k % 2 === 0 ? -6.0 : 6.0),
        radiusX: 7.0 + (k % 3) * 2.5,
        radiusZ: 5.5 + (k % 3) * 2.2,
        speed: 0.31 + (k % 4) * 0.04,
        phase: k * 0.88,
      });
    } else {
      // Waterfall Plunge Pool (156, -98)
      const k = i - 32;
      koiSwimmers.push({
        root: koi.root,
        tail: koi.tail,
        mode: 'plunge',
        centerX: 155 + (k % 2) * 4,
        centerZ: -98 + (k - 1.5) * 3.5,
        radiusX: 5.0 + k * 1.1,
        radiusZ: 4.8 + k * 0.9,
        speed: 0.38 + k * 0.04,
        phase: k * 1.4,
      });
    }
  }
  group.add(koiGroup);

  // =========================================================================
  // 4. 32 TÔM THỦY MẶC (Qi Baishi Ink-Wash Shrimp) across River & Lotus Lakes
  // =========================================================================
  const shrimpGroup = new THREE.Group();
  shrimpGroup.name = 'QiBaishiInkShrimpShoals';
  const shrimpAgents: InkShrimpAgent[] = [];

  const shrimpWakeGeo = new THREE.PlaneGeometry(0.42, 2.5, 1, 4);
  shrimpWakeGeo.rotateX(-Math.PI * 0.5);
  for (let i = 0; i < 32; i++) {
    const sh = createInkShrimp(translucentShrimpMat, deepInkMat);
    const shWake = new THREE.Mesh(shrimpWakeGeo, shrimpInkTrailMat);
    shWake.name = 'ShrimpInkTrail';
    shWake.position.set(0, 0.06, -1.85);
    sh.root.add(shWake);
    sh.root.scale.setScalar(0.95 + (i % 3) * 0.28);
    shrimpGroup.add(sh.root);

    if (i < 12) {
      // Main Mirror Ink River (near Bridge, Lầu Thủy Tạ & Boat Cove)
      shrimpAgents.push({
        root: sh.root,
        tailFan: sh.tailFan,
        mode: 'river',
        centerX: (i % 2 === 0 ? -1 : 1) * (4.0 + (i % 4) * 1.9),
        centerZ: -45 + i * 11.5,
        radiusX: 2.6 + (i % 3) * 0.9,
        radiusZ: 6.5 + (i % 3) * 2.2,
        speed: 0.36 + (i % 4) * 0.05,
        phase: i * 1.12,
      });
    } else if (i < 24) {
      // Southwest Lotus & Ink-Shrimp Lake (signature Qi Baishi shrine!)
      const k = i - 12;
      shrimpAgents.push({
        root: sh.root,
        tailFan: sh.tailFan,
        mode: 'pond-sw',
        centerX: SW_LOTUS_LAKE.x + ((k % 4) - 1.5) * 7.5,
        centerZ: SW_LOTUS_LAKE.z + (Math.floor(k / 4) - 1) * 7.5,
        radiusX: 4.5 + (k % 3) * 1.8,
        radiusZ: 4.2 + (k % 2) * 2.0,
        speed: 0.42 + (k % 4) * 0.06,
        phase: k * 0.85,
      });
    } else {
      // Northern Lotus Pond around Zigzag Bridge
      const k = i - 24;
      shrimpAgents.push({
        root: sh.root,
        tailFan: sh.tailFan,
        mode: 'pond-n',
        centerX: ZIGZAG_BRIDGE_ANCHOR.x + ((k % 4) - 1.5) * 6.5,
        centerZ: ZIGZAG_BRIDGE_ANCHOR.z + (k < 4 ? -4.5 : 4.5),
        radiusX: 4.0 + (k % 3) * 1.5,
        radiusZ: 3.5 + (k % 2) * 1.6,
        speed: 0.4 + (k % 3) * 0.05,
        phase: k * 1.04,
      });
    }
  }
  group.add(shrimpGroup);

  // =========================================================================
  // 5. 6 GẤU TRÚC (Giant Pandas) & 8 HƯƠU THẦN (Auspicious Sika Deer)
  // =========================================================================
  const pandaPlacements = [
    { x: -124, z: 62, rot: 0.65, s: 1.05 },
    { x: -128, z: 76, rot: -0.8, s: 0.92 },
    { x: -144, z: 66, rot: 1.2, s: 1.0 },
    { x: -138, z: 54, rot: 0.25, s: 0.78 },
    { x: -102, z: 82, rot: -0.5, s: 1.02 },
    { x: -96, z: 74, rot: 0.95, s: 0.84 },
  ];
  for (const p of pandaPlacements) {
    const panda = createInkPanda(ivoryMat, deepInkMat, bambooMat);
    panda.position.set(p.x, getBaseTerrainHeight(p.x, p.z) - 0.05, p.z);
    panda.rotation.y = p.rot;
    panda.scale.setScalar(p.s);
    group.add(panda);
  }

  const deerPlacements = [
    { x: 56, z: 64, rot: -0.5, s: 1.1 },
    { x: 62, z: 56, rot: 0.85, s: 0.96 },
    { x: 92, z: 68, rot: -1.2, s: 1.04 },
    { x: -58, z: -84, rot: 0.6, s: 1.08 },
    { x: -50, z: -92, rot: -0.75, s: 0.94 },
    { x: 56, z: -132, rot: 0.4, s: 1.05 },
    { x: 64, z: -146, rot: -1.1, s: 0.92 },
    { x: -42, z: 42, rot: 0.3, s: 1.0 },
  ];
  for (const d of deerPlacements) {
    const deer = createAuspiciousDeer(ivoryMat, deepInkMat);
    deer.position.set(d.x, getBaseTerrainHeight(d.x, d.z) - 0.04, d.z);
    deer.rotation.y = d.rot;
    deer.scale.setScalar(d.s);
    group.add(deer);
  }

  // =========================================================================
  // 6. 70 ĐÈN KHỔNG MINH — Rising Warm Ochre-Gold & Vermilion Kongming Lanterns
  // =========================================================================
  const kmCount = 70;
  const kmGeo = new THREE.CylinderGeometry(0.46, 0.34, 0.95, 8);
  const kmMesh = new THREE.InstancedMesh(kmGeo, warmLanternMat, kmCount);
  kmMesh.name = 'KongmingSkyLanterns';
  kmMesh.frustumCulled = false;

  const kmStates: KongmingLanternState[] = [];
  for (let i = 0; i < kmCount; i++) {
    const angle = (i / kmCount) * Math.PI * 2 + (i % 5) * 0.25;
    const rad = 28 + ((i * 37) % 185);
    const minY = 12 + (i % 6) * 4;
    const maxY = 125 + (i % 5) * 18;
    kmStates.push({
      x: Math.cos(angle) * rad,
      y: minY + ((i * 29) % 100) * 0.01 * (maxY - minY),
      z: Math.sin(angle) * rad,
      vy: 1.15 + (i % 4) * 0.35,
      driftPhase: i * 0.9,
      scale: 0.95 + (i % 4) * 0.28,
      minY,
      maxY,
    });
  }
  group.add(kmMesh);

  // Attach calligraphic sumi-ink outlines onto Celestial Dragon, Phoenix, Pandas, Spirit Deer & Hero Koi/Shrimp
  attachInkBrushOutlines(group, uniforms, { thickness: 0.8, inkHex: '#121316', maxMeshes: 340 });

  // =========================================================================
  // ZERO-ALLOCATION per-frame update loop
  // =========================================================================
  const dragonPointAt = (t: number, out: THREE.Vector3) => {
    // Grand figure-8 sky curve looping over Bảo Tháp Mặc Vân, Central Valley & Eastern Waterfall
    const x = Math.sin(t) * 118.0 + Math.cos(t * 2.0) * 26.0;
    const z = Math.sin(t * 2.0) * 95.0 - 48.0;
    const y = 52.0 + Math.sin(t * 3.0) * 13.5;
    out.set(x, y, z);
  };

  const update = (dt: number, elapsed: number) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.1);

    // 1. Animate Celestial Ink Dragon undulating gracefully after its Flaming Pearl
    const headT = elapsed * 0.14;
    dragonPointAt(headT + 0.095, _vPos);
    dragonPearl.position.copy(_vPos);

    for (let i = 0; i < dragonSegments.length; i++) {
      const seg = dragonSegments[i];
      const segT = headT - i * 0.022;
      dragonPointAt(segT, _vPos);
      dragonPointAt(segT + 0.015, _vNext);
      seg.position.copy(_vPos);
      seg.lookAt(_vNext);
    }

    // 2. Animate Vermilion Celestial Phoenix soaring over Eastern Waterfall & Pagoda
    const phAngle = elapsed * 0.16 + 1.2;
    const px = 46.0 + Math.cos(phAngle) * 105.0;
    const pz = -86.0 + Math.sin(phAngle) * 78.0;
    const py = 46.0 + Math.sin(phAngle * 2.0) * 10.0;
    const pvx = -Math.sin(phAngle) * 105.0;
    const pvz = Math.cos(phAngle) * 78.0;
    phoenixRoot.position.set(px, py, pz);
    phoenixRoot.rotation.set(Math.cos(phAngle * 2.0) * 0.09, Math.atan2(pvx, pvz), Math.sin(phAngle) * 0.18);

    const phFlap = Math.sin(elapsed * 3.2) * 0.52;
    phLeftWing.rotation.z = -phFlap;
    phRightWing.rotation.z = phFlap;
    for (let t = 0; t < phTailPlumes.length; t++) {
      phTailPlumes[t].rotation.x = Math.sin(elapsed * 3.8 - t * 0.45) * 0.18;
    }

    // 3. Animate 36 Koi Fish & sync 8 river Koi to water ripple uniforms
    const koiUniforms = uniforms.uKoiPositions.value;
    for (let i = 0; i < koiSwimmers.length; i++) {
      const k = koiSwimmers[i];
      const t = elapsed * k.speed + k.phase;
      let x = 0;
      let z = 0;
      let dx = 0;
      let dz = 0;

      if (k.mode === 'river') {
        z = k.centerZ + Math.sin(t) * k.radiusZ;
        x = getRiverCenterX(z) + k.centerX + Math.cos(t * 2.0) * k.radiusX;
        dz = Math.cos(t) * k.radiusZ * k.speed;
        dx = -Math.sin(t * 2.0) * k.radiusX * 2.0 * k.speed + Math.cos(z * 0.014) * 0.36 * dz;
      } else {
        x = k.centerX + Math.cos(t) * k.radiusX;
        z = k.centerZ + Math.sin(t) * k.radiusZ;
        dx = -Math.sin(t) * k.radiusX * k.speed;
        dz = Math.cos(t) * k.radiusZ * k.speed;
      }

      k.root.position.set(x, WATER_LEVEL - 0.14, z);
      k.root.rotation.y = Math.atan2(dx, dz);
      k.tail.rotation.y = Math.sin(elapsed * 6.8 + k.phase) * 0.48;

      if (i < koiUniforms.length) {
        koiUniforms[i].set(x, WATER_LEVEL, z, k.phase * 0.22);
      }
    }

    // 4. Animate 32 Qi Baishi Ink-Wash Shrimp (smooth darting + tail-flick cadence!)
    for (let i = 0; i < shrimpAgents.length; i++) {
      const s = shrimpAgents[i];
      // Organic Qi Baishi shrimp propulsion burst (smooth glide + darting pulse)
      const pulse = elapsed * s.speed + Math.sin(elapsed * s.speed * 2.0 + s.phase) * 0.24 + s.phase;
      let x = 0;
      let z = 0;
      let dx = 0;
      let dz = 0;

      if (s.mode === 'river') {
        z = s.centerZ + Math.sin(pulse) * s.radiusZ;
        x = getRiverCenterX(z) + s.centerX + Math.cos(pulse * 1.5) * s.radiusX;
        dz = Math.cos(pulse) * s.radiusZ;
        dx = -Math.sin(pulse * 1.5) * s.radiusX * 1.5;
      } else {
        x = s.centerX + Math.cos(pulse) * s.radiusX;
        z = s.centerZ + Math.sin(pulse) * s.radiusZ;
        dx = -Math.sin(pulse) * s.radiusX;
        dz = Math.cos(pulse) * s.radiusZ;
      }

      s.root.position.set(x, WATER_LEVEL - 0.11, z);
      s.root.rotation.y = Math.atan2(dx, dz);
      s.tailFan.rotation.x = Math.sin(elapsed * 8.5 + s.phase) * 0.35;
    }

    // 5. Gently rise & drift 70 Kongming Sky Lanterns
    for (let i = 0; i < kmStates.length; i++) {
      const l = kmStates[i];
      l.y += l.vy * safeDt;
      if (l.y > l.maxY) {
        l.y = l.minY;
      }
      const wx = l.x + Math.sin(elapsed * 0.35 + l.driftPhase) * 3.8;
      const wz = l.z + Math.cos(elapsed * 0.28 + l.driftPhase) * 3.8;
      _vPos.set(wx, l.y, wz);
      _euler.set(Math.sin(elapsed + l.driftPhase) * 0.08, elapsed * 0.25 + l.driftPhase, 0);
      _quat.setFromEuler(_euler);
      _vScale.setScalar(l.scale);
      _m4.compose(_vPos, _quat, _vScale);
      kmMesh.setMatrixAt(i, _m4);
    }
    kmMesh.instanceMatrix.needsUpdate = true;
  };

  return { group, update };
}
