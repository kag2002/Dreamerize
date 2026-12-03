import * as THREE from 'three';
import type {
  ChimeSwayInstance,
  WindChimeBuilderContext,
  WindChimeCanopyFieldResult,
} from './windChimeBuilderTypes';
import {
  WIND_CHIME_DEFAULT_SUN_DIR,
  createFireflyMaterial,
  createGodRayMaterial,
  createSakuraPetalMaterial,
  getWindChimeCanalInfo,
  getWindChimeDiagonalStreamOffset,
  getWindChimeInnerRingRadius,
  getWindChimeOuterRingRadius,
} from '../shaders/windChimeSanctuaryShader';

interface ZoneChimeBucket {
  name: string;
  centerX: number;
  centerZ: number;
  maxActiveDist: number;
  seedOffset: number;
  furinMatrices: THREE.Matrix4[];
  furinColors: THREE.Color[];
  ribbonColors: THREE.Color[];
  brassMatrices: THREE.Matrix4[];
  bambooMatrices: THREE.Matrix4[];
}

const EDO_GLASS_PALETTE = [
  '#f9b0cc', // sakura blush glass
  '#74dbc8', // jade aqua glass
  '#7bc2f5', // sky azurite glass
  '#f8cc68', // golden hour amber glass
  '#faf5ec', // translucent pearl ivory
  '#cdb4f2', // wisteria lavender glass
  '#e85c4c', // shrine vermilion glass
];

const TANZAKU_PALETTE = [
  '#f89fc5', // vibrant sakura washi
  '#6cccb2', // celadon jade washi
  '#fbe08a', // warm gold-leaf cream washi
  '#7ca8e0', // indigo sky washi
  '#f48f7e', // coral blossom washi
  '#fdf4e2', // ivory calligraphy washi
];

function createZoneBucket(
  name: string,
  centerX: number,
  centerZ: number,
  seedOffset: number,
  maxActiveDist = 260,
): ZoneChimeBucket {
  return {
    name,
    centerX,
    centerZ,
    maxActiveDist,
    seedOffset,
    furinMatrices: [],
    furinColors: [],
    ribbonColors: [],
    brassMatrices: [],
    bambooMatrices: [],
  };
}

/**
 * Overwrites per-instance sway phases using each chime's world (x, z) position
 * so the scene's `sin(elapsedTime * speed + phase)` produces a true propagating
 * spatial wind wave (`sin(time * speed - x * kx - z * kz)`).
 */
export function applyWindWavePhases(
  entry: ChimeSwayInstance,
  kx = 0.14,
  kz = 0.19,
  phaseOffset = 0,
): ChimeSwayInstance {
  const count = entry.baseMatrices.length;
  for (let i = 0; i < count; i++) {
    const e = entry.baseMatrices[i].elements;
    const wx = e[12];
    const wz = e[14];
    const microJitter = ((i * 2654435761) >>> 0) / 4294967296 * 0.35;
    entry.phases[i] = -(wx * kx + wz * kz) + phaseOffset + microJitter;
  }
  return entry;
}

/**
 * Updates uTime and uMood across the atmospheric FX groups created by
 * `buildWindChimeCanopyField` (SanctuaryGodRays, SanctuarySwirlingPetals, SanctuaryFireflies).
 */
export function updateWindChimeCanopyFx(
  canopyGroup: THREE.Object3D | null | undefined,
  elapsedTime: number,
  moodValue: number,
): void {
  if (!canopyGroup) return;
  const fxMats = canopyGroup.userData?.fxMaterials as
    | {
        godRayMat?: THREE.ShaderMaterial;
        petalMat?: THREE.ShaderMaterial;
        fireflyMat?: THREE.ShaderMaterial;
        mistMat?: THREE.ShaderMaterial;
      }
    | undefined;
  if (!fxMats) return;

  if (fxMats.godRayMat) {
    fxMats.godRayMat.uniforms.uTime.value = elapsedTime;
    fxMats.godRayMat.uniforms.uMood.value = moodValue;
  }
  if (fxMats.petalMat) {
    fxMats.petalMat.uniforms.uTime.value = elapsedTime;
    fxMats.petalMat.uniforms.uMood.value = moodValue;
  }
  if (fxMats.fireflyMat) {
    fxMats.fireflyMat.uniforms.uTime.value = elapsedTime;
    fxMats.fireflyMat.uniforms.uMood.value = moodValue;
  }
  if (fxMats.mistMat) {
    fxMats.mistMat.uniforms.uTime.value = elapsedTime;
    fxMats.mistMat.uniforms.uMood.value = moodValue;
  }
}

/**
 * Shifts a base chime geometry downward so the instance matrix origin sits right
 * at the overhead beam/cord suspension knot, and attaches a slender vertical cord.
 */
function buildPivotedChimeGeometry(
  ctx: WindChimeBuilderContext,
  baseGeo: THREE.BufferGeometry,
  dropY: number,
  cordLen: number,
  cordRadius = 0.0055,
): THREE.BufferGeometry {
  const shifted = baseGeo.clone();
  shifted.translate(0, -dropY, 0);
  baseGeo.dispose();

  const cord = new THREE.CylinderGeometry(cordRadius, cordRadius, cordLen, 5);
  cord.translate(0, -cordLen * 0.5, 0);
  return ctx.mergeNormalizedParts([shifted, cord], true);
}

/**
 * Builds a showpiece Kawagoe Hikawa style Furin Komichi Cathedral Tunnel Bay:
 * - Clear 7.4m wide × 4.65m tall open center frame (frames Hero Sakura & Pagoda cleanly!)
 * - 5 longitudinal overhead chime-hanging purlin rails + twin double-tier wooden side racks
 *   so every single overhead and side-curtain bell hangs visibly from solid cedar rails.
 */
function createHeroFurinKomichiBayGeometry(
  ctx: WindChimeBuilderContext,
  spanWidth = 7.4,
  height = 4.65,
  bayDepth = 3.6,
): THREE.BufferGeometry {
  const halfW = spanWidth * 0.5;
  const parts: THREE.BufferGeometry[] = [];

  for (const sx of [-1, 1]) {
    const px = sx * halfW;
    // Grounded cedar post
    const post = new THREE.CylinderGeometry(0.13, 0.16, height + 0.3, 8);
    post.translate(px, (height - 0.25) * 0.5, 0);
    parts.push(post);

    // Stepped Mikage-ishi stone plinth collar
    const plinth = new THREE.BoxGeometry(0.52, 0.34, 0.52);
    plinth.translate(px, 0.17, 0);
    parts.push(plinth);

    // Knee braces framing the open tunnel arch
    const brace = new THREE.BoxGeometry(0.11, 1.15, 0.11);
    brace.rotateZ(sx * 0.72);
    brace.translate(px - sx * 0.44, height - 0.55, 0);
    parts.push(brace);

    // Side-curtain wooden chime rack rails (two tiers at y=3.55m & y=2.68m, inset at +/-3.25m)
    const rackX = sx * (halfW - 0.45);
    for (const ry of [2.68, 3.55]) {
      const sideRail = new THREE.BoxGeometry(0.08, 0.09, bayDepth + 0.2);
      sideRail.translate(rackX, ry, 0);
      parts.push(sideRail);

      // Bracket tying side rail back to main post
      const bracket = new THREE.BoxGeometry(0.52, 0.08, 0.08);
      bracket.translate(px - sx * 0.24, ry, 0);
      parts.push(bracket);
    }
  }

  // Main transverse ridge beam
  const topBeam = new THREE.BoxGeometry(spanWidth + 1.1, 0.2, 0.24);
  topBeam.translate(0, height + 0.06, 0);
  parts.push(topBeam);

  // 5 longitudinal overhead purlin rails spanning bayDepth
  for (const rx of [-2.4, -1.2, 0, 1.2, 2.4]) {
    const purlin = new THREE.BoxGeometry(0.085, 0.095, bayDepth + 0.25);
    purlin.translate(rx, height - 0.06, 0);
    parts.push(purlin);
  }

  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Creates a cedar Furin Komichi secondary tunnel bay frame (width 6.4m, height 3.92m)
 * sized cleanly inside the 10.8m-wide Torii portals and 4.55m-high Pergola beams.
 */
function createTunnelBayGeometry(ctx: WindChimeBuilderContext, spanWidth = 6.4, height = 3.92): THREE.BufferGeometry {
  const halfW = spanWidth * 0.5;
  const parts: THREE.BufferGeometry[] = [];

  for (const sx of [-halfW, halfW]) {
    const post = new THREE.CylinderGeometry(0.11, 0.14, height + 0.25, 8);
    post.translate(sx, (height - 0.25) * 0.5, 0);
    parts.push(post);

    const plinth = new THREE.BoxGeometry(0.44, 0.26, 0.44);
    plinth.translate(sx, 0.13, 0);
    parts.push(plinth);
  }

  // Main transverse beam tucked below outer pergola crossbeams
  const topBeam = new THREE.BoxGeometry(spanWidth + 0.9, 0.18, 0.22);
  topBeam.translate(0, height + 0.04, 0);
  parts.push(topBeam);

  // 3 longitudinal chime-hanging purlin rails spanning +/- 2.35m toward adjacent bays
  for (const px of [-1.85, 0, 1.85]) {
    const purlin = new THREE.BoxGeometry(0.09, 0.1, 4.7);
    purlin.translate(px, height - 0.06, 0);
    parts.push(purlin);
  }

  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Creates a gracefully curved cantilevered waterside/tree-bough chime arbor (anchored on ground).
 */
function createCantileverArborGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const post = new THREE.CylinderGeometry(0.12, 0.16, 4.15, 8);
  post.translate(0, 2.0, 0);
  parts.push(post);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.35, 0),
    new THREE.Vector3(0.85, 3.88, 0),
    new THREE.Vector3(1.95, 4.02, 0),
    new THREE.Vector3(2.85, 3.92, 0),
  ]);
  parts.push(new THREE.TubeGeometry(curve, 10, 0.065, 6, false));

  const brace = new THREE.CylinderGeometry(0.055, 0.065, 1.45, 6);
  brace.rotateZ(-0.78);
  brace.translate(0.55, 3.05, 0);
  parts.push(brace);

  return ctx.mergeNormalizedParts(parts, true);
}

/**
 * Creates a slender sky-ribbon support mast + curved top finial for plaza & park sky garlands.
 */
function createSkyRibbonPoleGeometry(ctx: WindChimeBuilderContext): THREE.BufferGeometry {
  const post = new THREE.CylinderGeometry(0.11, 0.15, 6.2, 8);
  post.translate(0, 3.0, 0);
  const cap = new THREE.CylinderGeometry(0.18, 0.11, 0.24, 8);
  cap.translate(0, 6.18, 0);
  const cross = new THREE.BoxGeometry(0.9, 0.11, 0.11);
  cross.translate(0, 5.88, 0);
  return ctx.mergeNormalizedParts([post, cap, cross], true);
}

/**
 * Builds dense overhead fields of gently swaying Edo glass Furin (with fluttering
 * colorful tanzaku ribbons), antique golden-brass pagoda bells, and charred bamboo
 * chimes across the showpiece Furin Komichi tunnels, bridges, canal arbors, plaza
 * sky-ribbons, and tree boughs, plus volumetric God-Rays, swirling sakura petals,
 * and twilight/nighttime fireflies.
 */
export function buildWindChimeCanopyField(
  ctx: WindChimeBuilderContext,
): WindChimeCanopyFieldResult {
  const group = new THREE.Group();
  group.name = 'WindChimeCanopyField';
  const rand = ctx.createRng(ctx.seed + 77319);
  const createdEntries: ChimeSwayInstance[] = [];

  const edoColors = EDO_GLASS_PALETTE.map((hex) => new THREE.Color(hex));
  const tanzakuColors = TANZAKU_PALETTE.map((hex) => new THREE.Color(hex));

  // Shared pivoted geometries so every chime hangs directly from its top knot
  const rawFurinDome = ctx.createFurinBellGeometry('dome');
  const glassFurinGeo = buildPivotedChimeGeometry(ctx, rawFurinDome, 0.27, 0.24, 0.005);

  const rawRibbon = ctx.createFurinRibbonGeometry();
  const ribbonGeo = rawRibbon.clone();
  ribbonGeo.translate(0, -0.27, 0);
  rawRibbon.dispose();

  const rawBronze = ctx.createBronzePagodaChimeGeometry();
  const brassChimeGeo = buildPivotedChimeGeometry(ctx, rawBronze, 0.56, 0.18, 0.006);

  const rawBamboo = ctx.createBambooTubularChimeGeometry();
  const bambooChimeGeo = buildPivotedChimeGeometry(ctx, rawBamboo, 0.38, 0.12, 0.0055);

  // Materials (high-specular Edo glass catching Golden Hour sun + rich patterned tanzaku)
  const glassFurinMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.05,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 2.0,
    emissive: '#4d464a',
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });

  const tanzakuMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: ctx.texPack.tanzakuPink,
    side: THREE.DoubleSide,
    roughness: 0.6,
    emissive: '#4a2a30',
    emissiveIntensity: 0.18,
  });

  const brassBellMat = new THREE.MeshStandardMaterial({
    color: '#f4d476',
    map: ctx.texPack.bronzePagoda.map,
    bumpMap: ctx.texPack.bronzePagoda.bumpMap,
    bumpScale: 0.024,
    roughnessMap: ctx.texPack.bronzePagoda.roughnessMap,
    metalness: 0.88,
    roughness: 0.18,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
  });

  const bambooChimeMat = new THREE.MeshStandardMaterial({
    color: '#b0845c',
    map: ctx.texPack.charredBamboo.map,
    bumpMap: ctx.texPack.charredBamboo.bumpMap,
    bumpScale: 0.028,
    roughnessMap: ctx.texPack.charredBamboo.roughnessMap,
    roughness: 0.38,
    metalness: 0.08,
  });

  const cedarMat = new THREE.MeshStandardMaterial({
    color: '#7d4d31',
    map: ctx.timberPbr.map,
    normalMap: ctx.timberPbr.normalMap,
    roughnessMap: ctx.timberPbr.roughnessMap,
    roughness: 0.76,
  });

  const vermilionMat = new THREE.MeshStandardMaterial({
    color: '#a82c20',
    normalMap: ctx.timberPbr.normalMap,
    roughness: 0.54,
  });

  const hempCordMat = new THREE.MeshStandardMaterial({
    color: '#d8c298',
    roughness: 0.84,
  });

  // Static suspension frame accumulators
  const heroTunnelCedarMatrices: THREE.Matrix4[] = [];
  const heroTunnelVermilionMatrices: THREE.Matrix4[] = [];
  const tunnelBayMatrices: THREE.Matrix4[] = [];
  const vermilionBayMatrices: THREE.Matrix4[] = [];
  const arborMatrices: THREE.Matrix4[] = [];
  const poleMatrices: THREE.Matrix4[] = [];
  const cordGeos: THREE.BufferGeometry[] = [];

  // Spatial chime zones (each animates only within maxActiveDist of camera)
  const zones = {
    heroTunnelSouth: createZoneBucket('HeroFurinKomichiSouth', 0, 74, 0.1, 310),
    centralPlaza: createZoneBucket('CentralPlaza', 0, 0, 0.4, 320),
    northTunnel: createZoneBucket('NorthFurinKomichi', 0, -210, 1.3, 290),
    southTunnel: createZoneBucket('SouthFurinKomichi', 0, 215, 2.2, 280),
    eastTunnel: createZoneBucket('EastFurinKomichi', 235, -40, 3.1, 280),
    westTunnel: createZoneBucket('WestFurinKomichi', -235, -40, 4.0, 280),
    templeBells: createZoneBucket('TempleCourtyardBells', 0, -420, 4.9, 260),
    sakuraBoughs: createZoneBucket('SakuraGardenBoughs', 460, -40, 5.8, 260),
    bambooArbors: createZoneBucket('BambooStreamArbors', -460, -40, 6.7, 260),
    parkCanopy: createZoneBucket('GrandParkCanopy', 0, 460, 7.6, 280),
    ringNE: createZoneBucket('CanalRingNE', 240, -240, 8.5, 320),
    ringNW: createZoneBucket('CanalRingNW', -240, -240, 9.4, 320),
    ringSE: createZoneBucket('CanalRingSE', 240, 220, 10.3, 320),
    ringSW: createZoneBucket('CanalRingSW', -240, 220, 11.2, 320),
    outerNorth: createZoneBucket('OuterRingNorth', 0, -640, 12.1, 340),
    outerSouth: createZoneBucket('OuterRingSouth', 0, 640, 13.0, 340),
    outerEast: createZoneBucket('OuterRingEast', 640, 0, 13.9, 340),
    outerWest: createZoneBucket('OuterRingWest', -640, 0, 14.8, 340),
  };

  const dummy = new THREE.Object3D();

  const pushFurin = (
    bucket: ZoneChimeBucket,
    x: number,
    y: number,
    z: number,
    rotY: number,
    scale: number,
    colorIdx: number,
  ) => {
    const safeIdx = Math.abs(Math.floor(colorIdx));
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    bucket.furinMatrices.push(dummy.matrix.clone());
    bucket.furinColors.push(edoColors[safeIdx % edoColors.length]);
    bucket.ribbonColors.push(tanzakuColors[(safeIdx + 2) % tanzakuColors.length]);
  };

  const pushBrass = (
    bucket: ZoneChimeBucket,
    x: number,
    y: number,
    z: number,
    rotY: number,
    scale: number,
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    bucket.brassMatrices.push(dummy.matrix.clone());
  };

  const pushBamboo = (
    bucket: ZoneChimeBucket,
    x: number,
    y: number,
    z: number,
    rotY: number,
    scale: number,
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    bucket.bambooMatrices.push(dummy.matrix.clone());
  };

  const addCatenaryRibbon = (
    bucket: ZoneChimeBucket,
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    sag: number,
    chimeCount: number,
    chimeScale: number,
    colorOffset: number,
    includePosts = true,
  ) => {
    if (includePosts) {
      for (const endPt of [p0, p1]) {
        const gy = ctx.getHeight(endPt.x, endPt.z);
        if (gy > ctx.waterLevel + 0.1) {
          dummy.position.set(endPt.x, gy, endPt.z);
          dummy.rotation.set(0, Math.atan2(p1.z - p0.z, p1.x - p0.x), 0);
          dummy.scale.set(1, Math.max(0.75, (endPt.y - gy) / 5.9), 1);
          dummy.updateMatrix();
          poleMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const mid = p0.clone().lerp(p1, 0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    cordGeos.push(new THREE.TubeGeometry(curve, 12, 0.022, 5, false));

    const yaw = Math.atan2(p1.z - p0.z, p1.x - p0.x);
    for (let i = 1; i <= chimeCount; i++) {
      const t = i / (chimeCount + 1);
      const pt = curve.getPoint(t);
      pushFurin(bucket, pt.x, pt.y, pt.z, yaw + i * 0.4, chimeScale, colorOffset + i);
    }
  };

  const isDryBank = (x: number, z: number): boolean => {
    return ctx.getHeight(x, z) > ctx.waterLevel + 0.15 && getWindChimeCanalInfo(x, z).canalMask < 0.22;
  };

  // ---------------------------------------------------------------------------
  // 1. SHOWPIECE FURIN KOMICHI HERO TUNNEL (84m: z = +116 .. +32, framing spawn -> pond -> Hero Sakura)
  //    + North Cathedral Extension (z = -74 .. -214): >= 1,800 translucent Edo glass Furin chimes!
  // ---------------------------------------------------------------------------
  const buildHeroTunnelSegment = (
    bucket: ZoneChimeBucket,
    zStart: number,
    zEnd: number,
    step = 3.6,
    accentBrass = false,
  ) => {
    const dir = zEnd >= zStart ? 1 : -1;
    const count = Math.floor(Math.abs(zEnd - zStart) / step);
    const purlinsX = [-2.4, -1.2, 0, 1.2, 2.4];

    for (let b = 0; b <= count; b++) {
      const z = zStart + dir * b * step;
      if (!isDryBank(0, z)) continue;
      const y = ctx.getHeight(0, z);

      dummy.position.set(0, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      if (b % 4 === 0) {
        heroTunnelVermilionMatrices.push(dummy.matrix.clone());
      } else {
        heroTunnelCedarMatrices.push(dummy.matrix.clone());
      }

      // A. Overhead transverse beam row (9 chimes hanging cleanly from topBeam/purlins at y + 4.56m)
      for (let slot = -4; slot <= 4; slot++) {
        const across = slot * 0.72;
        const archLift = (1 - Math.abs(slot) / 4.5) * 0.16;
        if (accentBrass && b % 3 === 0 && Math.abs(slot) === 3) {
          pushBrass(bucket, across, y + 4.58, z, 0, 1.22);
        } else {
          pushFurin(bucket, across, y + 4.46 + archLift, z, slot * 0.22, 1.32 + (b % 2) * 0.08, b * 3 + slot + 14);
        }
      }

      // B. Mid-bay longitudinal purlin chimes (2 sub-rows along the 5 cedar purlins)
      if (b < count) {
        for (const subOff of [1.2, 2.4]) {
          const nz = z + dir * subOff;
          if (!isDryBank(0, nz)) continue;
          const ny = ctx.getHeight(0, nz);
          for (let pIdx = 0; pIdx < purlinsX.length; pIdx++) {
            const px = purlinsX[pIdx];
            pushFurin(bucket, px, ny + 4.56, nz, pIdx * 0.35, 1.26, b + pIdx * 2 + Math.round(subOff));
          }
        }
      }

      // C. Flanking Kawagoe-style double-tier side chime walls (2 tiers × 4 chimes per side = 16/bay)
      for (const side of [-1, 1]) {
        const rx = side * 3.25;
        for (const ry of [2.66, 3.53]) {
          for (const dz of [-1.35, -0.45, 0.45, 1.35]) {
            const cz = z + dz;
            pushFurin(
              bucket,
              rx,
              y + ry,
              cz,
              side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
              1.18,
              b * 5 + Math.round(dz * 2) + (ry > 3 ? 2 : 0),
            );
          }
        }
      }
    }
  };

  // Hero Approach Furin Komichi ending cleanly behind Spawn (z = 118 .. 46)
  // so spawn (0, y, 42) opens straight onto the bridge, Mirror Pond & Hero Sakura!
  buildHeroTunnelSegment(zones.heroTunnelSouth, 118, 46, 3.6, false);

  // Wide 9.4m Spawn Framing Arch (z = 35.5) with overhanging top-left/top-right sakura
  // boughs & 3 near-lens Edo glass furin chimes — leaving the central 70% crystal clear!
  {
    const archZ = 35.5;
    const archBaseY = ctx.getHeight(0, archZ);
    const framingGroup = new THREE.Group();
    framingGroup.name = 'HeroSpawnFramingArch';

    const spanW = 9.4;
    const postH = 6.05;
    for (const side of [-1, 1]) {
      const px = side * (spanW * 0.5);
      const py = ctx.getHeight(px, archZ);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, postH + (archBaseY - py), 10),
        cedarMat,
      );
      post.position.set(px, (py + archBaseY + postH) * 0.5, archZ);
      post.castShadow = true;
      framingGroup.add(post);

      const stoneShoe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.36, 10),
        new THREE.MeshStandardMaterial({ color: '#6b6862', roughness: 0.9 }),
      );
      stoneShoe.position.set(px, py + 0.18, archZ);
      framingGroup.add(stoneShoe);
    }

    const kasagiCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.5, archBaseY + postH - 0.08, archZ),
      new THREE.Vector3(-2.4, archBaseY + postH + 0.22, archZ),
      new THREE.Vector3(0, archBaseY + postH + 0.34, archZ),
      new THREE.Vector3(2.4, archBaseY + postH + 0.22, archZ),
      new THREE.Vector3(5.5, archBaseY + postH - 0.08, archZ),
    ]);
    const kasagiGeo = new THREE.TubeGeometry(kasagiCurve, 22, 0.14, 8, false);
    const kasagi = new THREE.Mesh(kasagiGeo, vermilionMat);
    kasagi.castShadow = true;
    framingGroup.add(kasagi);

    const nukiBeam = new THREE.Mesh(
      new THREE.BoxGeometry(spanW + 0.8, 0.14, 0.14),
      cedarMat,
    );
    nukiBeam.position.set(0, archBaseY + postH - 0.62, archZ);
    framingGroup.add(nukiBeam);

    // Overhanging corner sakura boughs framing top-left & top-right lens edges only
    const cornerBarkMat = new THREE.MeshStandardMaterial({
      color: '#6e5850',
      map: ctx.texPack.sakuraBark.map,
      normalMap: ctx.texPack.sakuraBark.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: ctx.texPack.sakuraBark.roughnessMap,
      roughness: 0.88,
    });
    const cornerBlossomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: ctx.texPack.sakuraBlossomSpray,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      emissive: '#4d1f2b',
      emissiveIntensity: 0.16,
      roughness: 0.65,
    });

    const boughSpecs: Array<{ side: -1 | 1; pts: Array<[number, number, number]>; clusters: Array<[number, number, number, number]> }> = [
      {
        side: -1,
        pts: [
          [-5.6, archBaseY + 4.45, archZ + 0.2],
          [-4.2, archBaseY + 4.85, archZ - 0.15],
          [-2.85, archBaseY + 4.72, archZ - 0.4],
          [-2.25, archBaseY + 4.95, archZ - 0.55],
        ],
        clusters: [
          [-4.4, archBaseY + 5.15, archZ - 0.1, 1.35],
          [-3.45, archBaseY + 4.98, archZ - 0.32, 1.18],
          [-2.65, archBaseY + 5.12, archZ - 0.5, 0.96],
        ],
      },
      {
        side: 1,
        pts: [
          [5.6, archBaseY + 4.55, archZ + 0.15],
          [4.15, archBaseY + 4.95, archZ - 0.2],
          [2.75, archBaseY + 4.82, archZ - 0.45],
          [2.15, archBaseY + 5.05, archZ - 0.6],
        ],
        clusters: [
          [4.35, archBaseY + 5.22, archZ - 0.15, 1.35],
          [3.35, archBaseY + 5.05, archZ - 0.35, 1.18],
          [2.55, archBaseY + 5.18, archZ - 0.52, 0.94],
        ],
      },
    ];

    for (const bough of boughSpecs) {
      const bCurve = new THREE.CatmullRomCurve3(
        bough.pts.map(([bx, by, bz]) => new THREE.Vector3(bx, by, bz)),
      );
      const bMesh = new THREE.Mesh(
        new THREE.TubeGeometry(bCurve, 12, 0.085, 7, false),
        cornerBarkMat,
      );
      framingGroup.add(bMesh);

      for (const [cx, cy, cz, cs] of bough.clusters) {
        const cardGeo = new THREE.PlaneGeometry(1.7 * cs, 1.35 * cs, 2, 2);
        const cardB = cardGeo.clone();
        cardB.rotateY(Math.PI * 0.42 * bough.side);
        const cardMeshA = new THREE.Mesh(cardGeo, cornerBlossomMat);
        cardMeshA.position.set(cx, cy, cz);
        cardMeshA.rotation.set(0.28, bough.side * 0.32, 0);
        const cardMeshB = new THREE.Mesh(cardB, cornerBlossomMat);
        cardMeshB.position.set(cx, cy + 0.08, cz);
        cardMeshB.rotation.set(-0.22, -bough.side * 0.28, 0);
        framingGroup.add(cardMeshA, cardMeshB);
      }
    }

    // 3 near-lens Edo glass furin chimes hanging cleanly at the top-left / top-right corners
    pushFurin(zones.centralPlaza, -3.2, archBaseY + 4.65, archZ - 0.25, 0.25, 1.38, 1);
    pushFurin(zones.centralPlaza, -2.5, archBaseY + 4.78, archZ - 0.42, -0.18, 1.32, 3);
    pushFurin(zones.centralPlaza, 3.1, archBaseY + 4.68, archZ - 0.28, -0.22, 1.38, 0);

    group.add(framingGroup);
  }

  // North Pond -> Inner Ring Canal Furin Komichi (138m, ~1,200+ chimes leading to Temple!)
  buildHeroTunnelSegment(zones.northTunnel, -74, -210, 4.0, true);

  // ---------------------------------------------------------------------------
  // 2. Central Plaza Sky-Ribbon Canopy & Mirror Pond Bough Arbors
  //    (Keep x in [-9, 9], z in [16, 120] open for the Hero Tunnel sightline!)
  // ---------------------------------------------------------------------------
  const plazaRibbonArcs: Array<[number, number, number, number, number]> = [
    [-34, 24, -14, 42, 5.7],
    [34, 24, 14, 42, 5.7],
    [-46, 12, -26, 36, 5.9],
    [46, 12, 26, 36, 5.9],
    [-46, -14, -32, -38, 5.8],
    [46, -14, 32, -38, 5.8],
    [-28, -56, -12, -78, 5.7],
    [28, -56, 12, -78, 5.7],
    [-64, -18, -50, -48, 5.8],
    [64, -18, 50, -48, 5.8],
    [-52, 48, -24, 76, 5.8],
    [52, 48, 24, 76, 5.8],
    [-38, 72, -16, 98, 5.8],
    [38, 72, 16, 98, 5.8],
  ];

  plazaRibbonArcs.forEach(([x0, z0, x1, z1, h], idx) => {
    const y0 = ctx.getHeight(x0, z0) + h;
    const y1 = ctx.getHeight(x1, z1) + h;
    addCatenaryRibbon(
      zones.centralPlaza,
      new THREE.Vector3(x0, y0, z0),
      new THREE.Vector3(x1, y1, z1),
      0.85,
      13,
      1.32,
      idx * 2,
      true,
    );
  });

  // Mirror Koi Pond Perimeter Cantilevered Chime Arbors around (0, -24) (r = 41m)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.28;
    const ax = Math.cos(a) * 42.0;
    const az = -24 + Math.sin(a) * 42.0;
    if (Math.abs(ax) < 9.5) continue; // Keep North/South hero axis clear
    const ay = ctx.getHeight(ax, az);
    if (ay < ctx.waterLevel + 0.1) continue;
    const inwardYaw = Math.atan2(-24 - az, -ax);
    dummy.position.set(ax, ay, az);
    dummy.rotation.set(0, -inwardYaw, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    arborMatrices.push(dummy.matrix.clone());

    for (let k = 0; k < 4; k++) {
      const reach = 1.05 + k * 0.62;
      const fx = ax + Math.cos(inwardYaw) * reach;
      const fz = az + Math.sin(inwardYaw) * reach;
      pushFurin(zones.centralPlaza, fx, ay + 3.92 - k * 0.03, fz, inwardYaw, 1.28, i + k);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Cardinal Wind-Chime Tunnels (North outer, South outer, East Sakura, West Bamboo)
  // ---------------------------------------------------------------------------
  const buildTunnelSegment = (
    bucket: ZoneChimeBucket,
    axis: 'ns' | 'ew',
    fixedCoord: number,
    startCoord: number,
    endCoord: number,
    step: number,
    style: 'sakura' | 'temple' | 'bamboo' | 'park',
  ) => {
    const dir = endCoord >= startCoord ? 1 : -1;
    const len = Math.abs(endCoord - startCoord);
    const count = Math.floor(len / step);
    const rotY = axis === 'ns' ? 0 : Math.PI / 2;

    for (let b = 0; b <= count; b++) {
      const c = startCoord + dir * b * step;
      const x = axis === 'ns' ? fixedCoord : c;
      const z = axis === 'ns' ? c : fixedCoord;
      if (!isDryBank(x, z)) continue;

      const y = ctx.getHeight(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      if (b % 4 === 0 && (style === 'temple' || style === 'sakura')) {
        vermilionBayMatrices.push(dummy.matrix.clone());
      } else {
        tunnelBayMatrices.push(dummy.matrix.clone());
      }

      // Overhead dense rows of swaying wind chimes across the bay (tucked cleanly below 3.92m inner pergola rails)
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const chimeHeight = y + 3.82;

      for (let slot = -3; slot <= 3; slot++) {
        const across = slot * 0.76;
        const alongOff = (b + slot) % 2 === 0 ? 0.52 : -0.52;
        const tierDrop = Math.abs(slot) === 3 ? 0.24 : Math.abs(slot) === 2 ? 0.12 : 0;
        const cx = x + across * cosR + alongOff * sinR;
        const cz = z - across * sinR + alongOff * cosR;

        if (style === 'temple' && b % 2 === 0 && Math.abs(slot) === 2) {
          pushBrass(bucket, cx, chimeHeight + 0.02, cz, rotY, 1.24);
        } else if (style === 'bamboo' && (b + slot) % 3 === 0) {
          pushBamboo(bucket, cx, chimeHeight - 0.04, cz, rotY + slot * 0.3, 0.9);
        } else {
          const colorShift = style === 'sakura' ? (slot + b) % 3 : b + slot + 10;
          pushFurin(
            bucket,
            cx,
            chimeHeight - tierDrop,
            cz,
            rotY + slot * 0.25,
            1.28 + (slot % 2) * 0.08,
            Math.abs(colorShift),
          );
        }
      }

      // Secondary inner-bay row (offset +2.25m along tunnel, directly beneath the 3 longitudinal purlins at +/-1.85, 0)
      if (b < count) {
        const nextC = c + dir * 2.25;
        const nx = axis === 'ns' ? fixedCoord : nextC;
        const nz = axis === 'ns' ? nextC : fixedCoord;
        if (isDryBank(nx, nz)) {
          const ny = ctx.getHeight(nx, nz) + 3.82;
          for (const slot of [-1.85, 0, 1.85]) {
            const cx = nx + slot * cosR;
            const cz = nz - slot * sinR;
            const colorShift = style === 'sakura' ? Math.round(slot + b + 4) % 3 : b + Math.round(slot) + 7;
            pushFurin(bucket, cx, ny, cz, rotY + slot * 0.2, 1.26, Math.abs(colorShift));
          }
        }
      }
    }
  };

  // South Furin Komichi (beyond Hero Tunnel z=120..180 & 236..304; North -264..-360 left 100% open for Fushimi Inari Torii Tunnel!)
  buildTunnelSegment(zones.southTunnel, 'ns', 0, 120, 180, 4.5, 'park');
  buildTunnelSegment(zones.southTunnel, 'ns', 0, 236, 304, 4.5, 'park');

  // East Furin Komichi (Central Plaza -> Inner Canal -> Sakura Garden)
  buildTunnelSegment(zones.eastTunnel, 'ew', -40, 106, 198, 4.5, 'sakura');
  buildTunnelSegment(zones.eastTunnel, 'ew', -40, 256, 344, 4.5, 'sakura');

  // West Furin Komichi (Central Plaza -> Inner Canal -> Bamboo Forest)
  buildTunnelSegment(zones.westTunnel, 'ew', -40, -106, -198, 4.5, 'bamboo');
  buildTunnelSegment(zones.westTunnel, 'ew', -40, -256, -344, 4.5, 'bamboo');

  // ---------------------------------------------------------------------------
  // 4. Bridge Canopy Arches & Waterside Canal Arbors (flanking bridge approaches off-center +/-5.5m so avenues stay 100% clear!)
  // ---------------------------------------------------------------------------
  const addCanalBridgePortalCluster = (
    bucket: ZoneChimeBucket,
    cx: number,
    cz: number,
    angleRad: number,
    useBamboo: boolean,
  ) => {
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    const perpX = -sinA;
    const perpZ = cosA;
    for (const side of [-19.5, 19.5]) {
      for (const flank of [-5.6, 5.6]) {
        const bx = cx + cosA * side + perpX * flank;
        const bz = cz + sinA * side + perpZ * flank;
        if (!isDryBank(bx, bz)) continue;
        const by = ctx.getHeight(bx, bz);
        const yawToWater = Math.atan2(cz - bz, cx - bx);
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0, -yawToWater, 0);
        dummy.scale.setScalar(1.05);
        dummy.updateMatrix();
        arborMatrices.push(dummy.matrix.clone());

        for (let k = 0; k < 3; k++) {
          const reach = 1.2 + k * 0.78;
          const fx = bx + Math.cos(yawToWater) * reach;
          const fz = bz + Math.sin(yawToWater) * reach;
          if (k === 1) {
            if (useBamboo) {
              pushBamboo(bucket, fx, by + 4.18, fz, yawToWater, 1.0);
            } else {
              pushBrass(bucket, fx, by + 4.18, fz, yawToWater, 1.38);
            }
          } else {
            pushFurin(bucket, fx, by + 4.15, fz, yawToWater, 1.36, Math.floor(Math.abs(bx + bz)) + k);
          }
        }
      }
    }
  };

  const pickRingBucket = (x: number, z: number): ZoneChimeBucket => {
    if (x >= 0 && z < 0) return zones.ringNE;
    if (x < 0 && z < 0) return zones.ringNW;
    if (x >= 0 && z >= 0) return zones.ringSE;
    return zones.ringSW;
  };

  addCanalBridgePortalCluster(zones.northTunnel, 0, -247.5, Math.PI / 2, false);
  addCanalBridgePortalCluster(zones.southTunnel, 0, 207.5, Math.PI / 2, false);
  addCanalBridgePortalCluster(zones.eastTunnel, 227, -40, 0, false);
  addCanalBridgePortalCluster(zones.westTunnel, -227, -40, 0, true);

  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2 + 0.13;
    const rCanal = getWindChimeInnerRingRadius(theta);
    const bankR = rCanal - 18.5;
    const ax = Math.cos(theta) * bankR;
    const az = -20 + Math.sin(theta) * bankR;
    const bucket = pickRingBucket(ax, az);

    if (isDryBank(ax, az)) {
      const ay = ctx.getHeight(ax, az);
      const outYaw = Math.atan2(az + 20, ax);
      dummy.position.set(ax, ay, az);
      dummy.rotation.set(0, -outYaw, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      arborMatrices.push(dummy.matrix.clone());

      for (let k = 0; k < 4; k++) {
        const reach = 1.05 + k * 0.62;
        const fx = ax + Math.cos(outYaw) * reach;
        const fz = az + Math.sin(outYaw) * reach;
        if (k === 2 && i % 2 === 0) {
          pushBrass(bucket, fx, ay + 3.92, fz, outYaw, 1.28);
        } else if (k === 2 && ax < -40) {
          pushBamboo(bucket, fx, ay + 3.92, fz, outYaw, 0.92);
        } else {
          pushFurin(bucket, fx, ay + 3.92, fz, outYaw, 1.32, i * 3 + k);
        }
      }
    }

    const promX = Math.cos(theta) * 280;
    const promZ = -20 + Math.sin(theta) * 280;
    if (Math.abs(promX) > 22 && Math.abs(promZ + 40) > 22 && isDryBank(promX, promZ)) {
      const py = ctx.getHeight(promX, promZ);
      const tangentRot = -theta;
      dummy.position.set(promX, py, promZ);
      dummy.rotation.set(0, tangentRot, 0);
      dummy.scale.setScalar(0.95);
      dummy.updateMatrix();
      tunnelBayMatrices.push(dummy.matrix.clone());

      const cosT = Math.cos(tangentRot);
      const sinT = Math.sin(tangentRot);
      for (let s = -2; s <= 2; s++) {
        const fx = promX + s * 0.95 * cosT;
        const fz = promZ - s * 0.95 * sinT;
        pushFurin(bucket, fx, py + 3.78, fz, tangentRot, 1.26, i + s + 5);
      }
    }
  }

  for (let k = 0; k < 4; k++) {
    const phi = Math.PI * 0.25 + k * Math.PI * 0.5;
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const perpX = -sinP;
    const perpZ = cosP;

    for (const along of [280, 380, 480, 580, 680, 810]) {
      const meander = getWindChimeDiagonalStreamOffset(along, k);
      const side = (along / 100) % 2 === 0 ? 1 : -1;
      const bankOff = meander + side * 18.5;
      const bx = cosP * along + perpX * bankOff;
      const bz = sinP * along + perpZ * bankOff;
      if (!isDryBank(bx, bz)) continue;

      const by = ctx.getHeight(bx, bz);
      const streamCenterX = cosP * along + perpX * meander;
      const streamCenterZ = sinP * along + perpZ * meander;
      const yawToStream = Math.atan2(streamCenterZ - bz, streamCenterX - bx);

      const bucket =
        along > 500
          ? Math.abs(bx) > Math.abs(bz)
            ? bx > 0
              ? zones.outerEast
              : zones.outerWest
            : bz > 0
              ? zones.outerSouth
              : zones.outerNorth
          : pickRingBucket(bx, bz);

      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, -yawToStream, 0);
      dummy.scale.setScalar(1.05);
      dummy.updateMatrix();
      arborMatrices.push(dummy.matrix.clone());

      for (let c = 0; c < 4; c++) {
        const reach = 1.1 + c * 0.6;
        const fx = bx + Math.cos(yawToStream) * reach;
        const fz = bz + Math.sin(yawToStream) * reach;
        if (c === 3 && (k === 1 || k === 2)) {
          pushBamboo(bucket, fx, by + 4.05, fz, yawToStream, 0.96);
        } else if (c === 3) {
          pushBrass(bucket, fx, by + 4.05, fz, yawToStream, 1.32);
        } else {
          pushFurin(bucket, fx, by + 4.02, fz, yawToStream, 1.34, k * 7 + c);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Outer Circular Ring Promenade Canopy (r = 635m) & Outer Canal Arbors
  // ---------------------------------------------------------------------------
  for (let i = 0; i < 32; i++) {
    const theta = (i / 32) * Math.PI * 2 + 0.09;
    const px = Math.cos(theta) * 635;
    const pz = Math.sin(theta) * 635;
    if (!isDryBank(px, pz)) continue;

    if (
      Math.hypot(px, pz + 420) < 110 ||
      Math.hypot(px, pz - 460) < 130 ||
      Math.hypot(px - 460, pz + 40) < 110 ||
      Math.hypot(px + 460, pz + 40) < 110
    ) {
      continue;
    }

    const bucket =
      Math.abs(pz) >= Math.abs(px)
        ? pz < 0
          ? zones.outerNorth
          : zones.outerSouth
        : px >= 0
          ? zones.outerEast
          : zones.outerWest;

    const py = ctx.getHeight(px, pz);
    const tangentRot = -theta;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, tangentRot, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    if (i % 2 === 0) {
      vermilionBayMatrices.push(dummy.matrix.clone());
    } else {
      tunnelBayMatrices.push(dummy.matrix.clone());
    }

    const cosT = Math.cos(tangentRot);
    const sinT = Math.sin(tangentRot);
    for (let s = -2; s <= 2; s++) {
      const fx = px + s * 1.0 * cosT;
      const fz = pz - s * 1.0 * sinT;
      if (s === 0 && i % 3 === 0) {
        pushBrass(bucket, fx, py + 3.84, fz, tangentRot, 1.28);
      } else {
        pushFurin(bucket, fx, py + 3.82, fz, tangentRot, 1.32, i + s + 3);
      }
    }

    if (i % 2 === 0) {
      const rCanalOut = getWindChimeOuterRingRadius(theta) - 22.0;
      const ox = Math.cos(theta) * rCanalOut;
      const oz = Math.sin(theta) * rCanalOut;
      if (isDryBank(ox, oz)) {
        const oy = ctx.getHeight(ox, oz);
        const outYaw = Math.atan2(oz, ox);
        dummy.position.set(ox, oy, oz);
        dummy.rotation.set(0, -outYaw, 0);
        dummy.scale.setScalar(1.05);
        dummy.updateMatrix();
        arborMatrices.push(dummy.matrix.clone());
        for (let c = 0; c < 3; c++) {
          const reach = 1.2 + c * 0.72;
          pushFurin(
            bucket,
            ox + Math.cos(outYaw) * reach,
            oy + 4.05,
            oz + Math.sin(outYaw) * reach,
            outYaw,
            1.36,
            i + c,
          );
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Thematic District Tree-Bough Chimes & Sky-Ribbons
  // ---------------------------------------------------------------------------
  // 6A. Temple Courtyard Golden Brass Pagoda Bells (around 0, -420)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.19;
    const rad = i % 2 === 0 ? 44 : 62;
    const tx = Math.cos(a) * rad;
    const tz = -420 + Math.sin(a) * rad;
    if (!isDryBank(tx, tz)) continue;
    const ty = ctx.getHeight(tx, tz);
    const inYaw = Math.atan2(-420 - tz, -tx);
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, -inYaw, 0);
    dummy.scale.setScalar(1.05);
    dummy.updateMatrix();
    arborMatrices.push(dummy.matrix.clone());
    for (let b = 0; b < 4; b++) {
      const reach = 1.05 + b * 0.62;
      pushBrass(
        zones.templeBells,
        tx + Math.cos(inYaw) * reach,
        ty + 4.08,
        tz + Math.sin(inYaw) * reach,
        inYaw,
        1.42,
      );
    }
  }

  // 6B. Sakura Garden Bough Hangers & Petal Sky-Ribbons (keep SW approach sightline clear!)
  const isNearSakuraApproachSightline = (px: number, pz: number): boolean => {
    const ax = 434, az = -16, bx = 460, bz = -40;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz)) < 9.5;
  };
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rad = i % 2 === 0 ? 32 : 56;
    const sx = 460 + Math.cos(a) * rad;
    const sz = -40 + Math.sin(a) * rad;
    if (isNearSakuraApproachSightline(sx, sz)) continue;
    const sy = ctx.getHeight(sx, sz);
    const yaw = a + Math.PI * 0.5;
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, -yaw, 0);
    dummy.scale.setScalar(0.95);
    dummy.updateMatrix();
    arborMatrices.push(dummy.matrix.clone());
    for (let k = 0; k < 4; k++) {
      const reach = 1.0 + k * 0.62;
      pushFurin(
        zones.sakuraBoughs,
        sx + Math.cos(yaw) * reach,
        sy + 3.88,
        sz + Math.sin(yaw) * reach,
        yaw,
        1.32,
        (i + k) % 2 === 0 ? 0 : 4,
      );
    }
  }
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 + 0.26;
    const a1 = a0 + 0.45;
    const x0 = 460 + Math.cos(a0) * 24;
    const z0 = -40 + Math.sin(a0) * 24;
    const x1 = 460 + Math.cos(a1) * 24;
    const z1 = -40 + Math.sin(a1) * 24;
    if (isNearSakuraApproachSightline(x0, z0) || isNearSakuraApproachSightline(x1, z1)) continue;
    addCatenaryRibbon(
      zones.sakuraBoughs,
      new THREE.Vector3(x0, ctx.getHeight(x0, z0) + 5.6, z0),
      new THREE.Vector3(x1, ctx.getHeight(x1, z1) + 5.6, z1),
      0.7,
      11,
      1.26,
      i,
      true,
    );
  }

  // 6C. Bamboo Forest Stream-Bank Chimes (clear of Hero Arbor -492.5,-34)
  for (let i = 0; i < 24; i++) {
    const bz = -160 + i * 12.5;
    const streamCenter = -460 + Math.sin(bz * 0.015) * 28;
    const side = i % 2 === 0 ? -18.5 : 18.5;
    const bx = streamCenter + side;
    if (Math.hypot(bx + 492.5, bz + 34) < 14) continue;
    if (!isDryBank(bx, bz)) continue;
    const by = ctx.getHeight(bx, bz);
    const yawToStream = side < 0 ? 0 : Math.PI;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, -yawToStream, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    arborMatrices.push(dummy.matrix.clone());

    for (let k = 0; k < 4; k++) {
      const reach = 1.0 + k * 0.62;
      const fx = bx + Math.cos(yawToStream) * reach;
      const fz = bz + Math.sin(yawToStream) * reach;
      if (k === 1 || k === 3) {
        pushBamboo(zones.bambooArbors, fx, by + 3.92, fz, yawToStream, 0.96);
      } else {
        pushFurin(zones.bambooArbors, fx, by + 3.92, fz, yawToStream, 1.28, (i + k) % 2 === 0 ? 1 : 4);
      }
    }
  }

  // 6D. Grand Serenity Park Sky-Ribbons & South Pond Bough Chimes (around 0, +460 & 0, +535)
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = a0 + 0.36;
    const rRibbon = i % 2 === 0 ? 38 : 64;
    const x0 = Math.cos(a0) * rRibbon;
    const z0 = 460 + Math.sin(a0) * rRibbon;
    const x1 = Math.cos(a1) * rRibbon;
    const z1 = 460 + Math.sin(a1) * rRibbon;
    if (!isDryBank(x0, z0) || !isDryBank(x1, z1)) continue;
    addCatenaryRibbon(
      zones.parkCanopy,
      new THREE.Vector3(x0, ctx.getHeight(x0, z0) + 5.7, z0),
      new THREE.Vector3(x1, ctx.getHeight(x1, z1) + 5.7, z1),
      0.8,
      11,
      1.32,
      i * 2,
      true,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const px = Math.cos(a) * 37.5;
    const pz = 535 + Math.sin(a) * 37.5;
    if (!isDryBank(px, pz)) continue;
    const py = ctx.getHeight(px, pz);
    const yawIn = Math.atan2(535 - pz, -px);
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, -yawIn, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    arborMatrices.push(dummy.matrix.clone());
    for (let k = 0; k < 4; k++) {
      const reach = 1.05 + k * 0.62;
      const fx = px + Math.cos(yawIn) * reach;
      const fz = pz + Math.sin(yawIn) * reach;
      if (k === 1 && i % 2 === 0) {
        pushBrass(zones.parkCanopy, fx, py + 3.95, fz, yawIn, 1.32);
      } else {
        pushFurin(zones.parkCanopy, fx, py + 3.95, fz, yawIn, 1.3, i + k);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Emit Static Instanced Support Frames & Catenary Cords
  // ---------------------------------------------------------------------------
  const addStaticInstanced = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
  ) => {
    if (matrices.length === 0) {
      geo.dispose();
      return;
    }
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    inst.name = name;
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.matrixAutoUpdate = false;
    group.add(inst);
  };

  addStaticInstanced(
    'HeroFurinKomichiCedarBays',
    createHeroFurinKomichiBayGeometry(ctx, 7.4, 4.65, 3.6),
    cedarMat,
    heroTunnelCedarMatrices,
  );
  addStaticInstanced(
    'HeroFurinKomichiVermilionBays',
    createHeroFurinKomichiBayGeometry(ctx, 7.4, 4.65, 3.6),
    vermilionMat,
    heroTunnelVermilionMatrices,
  );
  addStaticInstanced('FurinTunnelCedarFrames', createTunnelBayGeometry(ctx, 6.4, 3.92), cedarMat, tunnelBayMatrices);
  addStaticInstanced('FurinTunnelVermilionFrames', createTunnelBayGeometry(ctx, 6.4, 3.92), vermilionMat, vermilionBayMatrices);
  addStaticInstanced('WatersideCanalChimeArbors', createCantileverArborGeometry(ctx), cedarMat, arborMatrices);
  addStaticInstanced('PlazaSkyRibbonPoles', createSkyRibbonPoleGeometry(ctx), cedarMat, poleMatrices);

  if (cordGeos.length > 0) {
    const mergedCords = ctx.mergeNormalizedParts(cordGeos, true);
    const cordMesh = new THREE.Mesh(mergedCords, hempCordMat);
    cordMesh.name = 'SkyRibbonCatenaryCords';
    cordMesh.matrixAutoUpdate = false;
    group.add(cordMesh);
  }

  // ---------------------------------------------------------------------------
  // 8. Emit Distance-Culled Animated InstancedMesh Fields with Propagating Wind-Wave Sway
  // ---------------------------------------------------------------------------
  const whiteLerp = new THREE.Color('#ffffff');
  for (const zone of Object.values(zones)) {
    if (zone.furinMatrices.length > 0) {
      const bellInst = new THREE.InstancedMesh(glassFurinGeo, glassFurinMat, zone.furinMatrices.length);
      bellInst.name = `${zone.name}EdoGlassFurin`;
      const ribInst = new THREE.InstancedMesh(ribbonGeo, tanzakuMat, zone.furinMatrices.length);
      ribInst.name = `${zone.name}TanzakuRibbons`;

      for (let i = 0; i < zone.furinMatrices.length; i++) {
        bellInst.setMatrixAt(i, zone.furinMatrices[i]);
        bellInst.setColorAt(i, zone.furinColors[i]);
        ribInst.setMatrixAt(i, zone.furinMatrices[i]);
        ribInst.setColorAt(i, zone.ribbonColors[i].clone().lerp(whiteLerp, 0.08));
      }
      bellInst.instanceMatrix.needsUpdate = true;
      ribInst.instanceMatrix.needsUpdate = true;
      if (bellInst.instanceColor) bellInst.instanceColor.needsUpdate = true;
      if (ribInst.instanceColor) ribInst.instanceColor.needsUpdate = true;

      group.add(bellInst, ribInst);
      createdEntries.push(
        applyWindWavePhases(
          ctx.registerChimeSway(
            bellInst,
            zone.furinMatrices,
            0.105,
            zone.seedOffset,
            zone.centerX,
            zone.centerZ,
            zone.maxActiveDist,
          ),
          0.14,
          0.19,
          0,
        ),
        applyWindWavePhases(
          ctx.registerChimeSway(
            ribInst,
            zone.furinMatrices,
            0.25,
            zone.seedOffset + 0.12,
            zone.centerX,
            zone.centerZ,
            zone.maxActiveDist,
          ),
          0.14,
          0.19,
          0.22,
        ),
      );
    }

    if (zone.brassMatrices.length > 0) {
      const brassInst = new THREE.InstancedMesh(brassChimeGeo, brassBellMat, zone.brassMatrices.length);
      brassInst.name = `${zone.name}BrassPagodaChimes`;
      for (let i = 0; i < zone.brassMatrices.length; i++) {
        brassInst.setMatrixAt(i, zone.brassMatrices[i]);
      }
      brassInst.instanceMatrix.needsUpdate = true;
      group.add(brassInst);
      createdEntries.push(
        applyWindWavePhases(
          ctx.registerChimeSway(
            brassInst,
            zone.brassMatrices,
            0.075,
            zone.seedOffset + 0.5,
            zone.centerX,
            zone.centerZ,
            zone.maxActiveDist,
          ),
          0.12,
          0.16,
          0.4,
        ),
      );
    }

    if (zone.bambooMatrices.length > 0) {
      const bambooInst = new THREE.InstancedMesh(bambooChimeGeo, bambooChimeMat, zone.bambooMatrices.length);
      bambooInst.name = `${zone.name}CharredBambooChimes`;
      for (let i = 0; i < zone.bambooMatrices.length; i++) {
        bambooInst.setMatrixAt(i, zone.bambooMatrices[i]);
      }
      bambooInst.instanceMatrix.needsUpdate = true;
      group.add(bambooInst);
      createdEntries.push(
        applyWindWavePhases(
          ctx.registerChimeSway(
            bambooInst,
            zone.bambooMatrices,
            0.09,
            zone.seedOffset + 0.9,
            zone.centerX,
            zone.centerZ,
            zone.maxActiveDist,
          ),
          0.13,
          0.17,
          0.7,
        ),
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 9. Atmospheric Living FX: Volumetric God-Rays, Swirling Sakura Petals & Fireflies
  // ---------------------------------------------------------------------------
  const godRayMat = createGodRayMaterial();
  const petalMat = createSakuraPetalMaterial();
  const fireflyMat = createFireflyMaterial();

  // 9A. Volumetric God-Ray Light Shafts (filtering through Hero Sakura, Furin Komichi & Bamboo Grove)
  const godRaysGroup = new THREE.Group();
  godRaysGroup.name = 'SanctuaryGodRays';
  const raySpecs: Array<[number, number, number, number, number]> = [
    // Hero Sakura Island (0, -24) sunbeams slanting toward Mirror Pond
    [-6, 15, -18, 9.5, 34],
    [4, 16, -20, 11.0, 36],
    [13, 14, -14, 8.5, 30],
    [-14, 14, -26, 9.0, 32],
    [0, 18, -10, 10.5, 34],
    // Furin Komichi Hero Tunnel warm slanting beams
    [-2.5, 9, 52, 6.2, 22],
    [2.5, 9, 76, 6.2, 22],
    [0, 10, 98, 7.0, 24],
    // Bamboo Forest Cathedral (-460, -40) shafts
    [-465, 16, -32, 7.5, 32],
    [-452, 17, -48, 8.0, 34],
    [-472, 15, -58, 7.0, 30],
    [-448, 16, -20, 7.5, 32],
    // Sakura Garden (+460, -40)
    [455, 14, -36, 9.0, 30],
    [468, 15, -48, 8.5, 30],
  ];

  const sunPitch = Math.atan2(WIND_CHIME_DEFAULT_SUN_DIR.y, Math.hypot(WIND_CHIME_DEFAULT_SUN_DIR.x, WIND_CHIME_DEFAULT_SUN_DIR.z));
  const sunYaw = Math.atan2(WIND_CHIME_DEFAULT_SUN_DIR.x, WIND_CHIME_DEFAULT_SUN_DIR.z);
  const rayTiltZ = (Math.PI * 0.5 - sunPitch) * 0.42;

  for (let i = 0; i < raySpecs.length; i++) {
    const [rx, ry, rz, rw, rh] = raySpecs[i];
    const baseH = ctx.getHeight(rx, rz);
    const planeA = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), godRayMat);
    planeA.position.set(rx, Math.max(baseH, ctx.waterLevel) + ry, rz);
    planeA.rotation.set(0.28, sunYaw + (i % 3) * 0.35, rayTiltZ);
    planeA.renderOrder = 3;
    planeA.matrixAutoUpdate = false;
    planeA.updateMatrix();
    godRaysGroup.add(planeA);
  }
  group.add(godRaysGroup);

  // 9B. Swirling Sakura Petals (2,400 GPU-animated instances around Hero Sakura, Tunnel & Garden)
  const petalCount = ctx.headless ? 240 : 2400;
  const petalGeo = new THREE.PlaneGeometry(0.11, 0.08);
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petalInst.name = 'SanctuarySwirlingPetals';
  petalInst.frustumCulled = false;
  petalInst.renderOrder = 3;

  for (let i = 0; i < petalCount; i++) {
    let px: number;
    let pz: number;
    if (i < petalCount * 0.48) {
      // Hero Sakura Island & Mirror Pond (0, -24)
      const a = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 42;
      px = Math.cos(a) * rad;
      pz = -24 + Math.sin(a) * rad;
    } else if (i < petalCount * 0.78) {
      // Furin Komichi Hero Tunnel (0, +20..+120) so petals flutter past spawn!
      px = (rand() - 0.5) * 26;
      pz = 18 + rand() * 102;
    } else {
      // Sakura Garden (+460, -40)
      const a = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 110;
      px = 460 + Math.cos(a) * rad;
      pz = -40 + Math.sin(a) * rad;
    }
    const py = Math.max(ctx.getHeight(px, pz), ctx.waterLevel) + 1.5 + rand() * 14.0;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.setScalar(0.55 + rand() * 0.45);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
  }
  petalInst.instanceMatrix.needsUpdate = true;
  petalInst.matrixAutoUpdate = false;
  group.add(petalInst);

  // 9C. Twilight & Nighttime Fireflies (720 glowing orbs over Pond, Canals & Groves)
  const fireflyCount = ctx.headless ? 80 : 720;
  const fireflyGeo = new THREE.PlaneGeometry(1, 1);
  const fireflyInst = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflyInst.name = 'SanctuaryFireflies';
  fireflyInst.frustumCulled = false;
  fireflyInst.renderOrder = 4;

  for (let i = 0; i < fireflyCount; i++) {
    let fx: number;
    let fz: number;
    if (i < fireflyCount * 0.42) {
      // Central Mirror Koi Pond & Hero Sakura Island (0, -24)
      const a = rand() * Math.PI * 2;
      const rad = 6 + rand() * 42;
      fx = Math.cos(a) * rad;
      fz = -24 + Math.sin(a) * rad;
    } else if (i < fireflyCount * 0.65) {
      // Furin Komichi Tunnel edges
      fx = (rand() < 0.5 ? -1 : 1) * (3.2 + rand() * 9.0);
      fz = 20 + rand() * 98;
    } else if (i < fireflyCount * 0.85) {
      // Inner Ring Canal
      const th = rand() * Math.PI * 2;
      const rCanal = getWindChimeInnerRingRadius(th) + (rand() - 0.5) * 18;
      fx = Math.cos(th) * rCanal;
      fz = -20 + Math.sin(th) * rCanal;
    } else {
      // Bamboo Stream & Grand Park South Pond
      if (i % 2 === 0) {
        fz = -140 + rand() * 200;
        fx = -460 + Math.sin(fz * 0.015) * 28 + (rand() - 0.5) * 24;
      } else {
        const a = rand() * Math.PI * 2;
        const rad = rand() * 38;
        fx = Math.cos(a) * rad;
        fz = 535 + Math.sin(a) * rad;
      }
    }
    const fy = Math.max(ctx.getHeight(fx, fz), ctx.waterLevel) + 0.7 + rand() * 3.8;
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fireflyInst.setMatrixAt(i, dummy.matrix);
  }
  fireflyInst.instanceMatrix.needsUpdate = true;
  fireflyInst.matrixAutoUpdate = false;
  group.add(fireflyInst);

  // 9D. Golden-Dusk Valley Mist Layers (soft atmospheric depth behind pond & foothills)
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMood;
      varying vec2 vUv;
      void main() {
        float hFade = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
        float vFade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float drift = 0.82 + 0.18 * sin(vUv.x * 11.0 + uTime * 0.14 + vUv.y * 4.0);
        vec3 duskMist = mix(vec3(0.78, 0.62, 0.64), vec3(0.98, 0.78, 0.56), smoothstep(0.0, 0.85, vUv.y));
        vec3 noonMist = vec3(0.84, 0.90, 0.96);
        vec3 nightMist = vec3(0.14, 0.20, 0.34);
        vec3 col = mix(noonMist, duskMist, smoothstep(0.0, 1.0, clamp(uMood, 0.0, 1.0)));
        col = mix(col, nightMist, smoothstep(1.0, 2.0, clamp(uMood, 0.0, 2.0)));
        float alpha = hFade * vFade * drift * mix(0.22, 0.16, smoothstep(1.0, 2.0, clamp(uMood, 0.0, 2.0)));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mistGroup = new THREE.Group();
  mistGroup.name = 'SanctuaryValleyMist';
  const mistBands: Array<[number, number, number, number, number]> = [
    [0, 6.5, -135, 360, 24],
    [0, 12.0, -280, 580, 36],
    [0, 20.0, -470, 920, 52],
  ];
  for (const [mx, my, mz, mw, mh] of mistBands) {
    const mMesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mistMat);
    mMesh.position.set(mx, my, mz);
    mMesh.renderOrder = 2;
    mMesh.matrixAutoUpdate = false;
    mMesh.updateMatrix();
    mistGroup.add(mMesh);
  }
  group.add(mistGroup);

  // Store shader material refs on group.userData for effortless 1-line animation in WindChimeSanctuaryScene
  group.userData.fxMaterials = {
    godRayMat,
    petalMat,
    fireflyMat,
    mistMat,
  };

  return {
    group,
    chimeSwayEntries: createdEntries,
  };
}
