import * as THREE from 'three';
import { applyVietnamPhotoTexture } from '../../../textures/vietnamPhotoPbrTextures';
import {
  getVietnamHeritageHeight
} from '../../../shaders/vietnamHeritageShader';
import {
  VietnamHeritageScene
} from '../VietnamHeritageScene';
import {
  clamp01,
  createGableRoofGeometry,
  createSculptedRockGeometry,
  mergeNormalized,
  mulberry32
} from '../vietnamGeometryHelpers';

export function buildSapaRiceTerraces(this: VietnamHeritageScene, pbr: ReturnType<typeof this.createPbrAssets>): void {
    const group = new THREE.Group();
    group.name = 'SapaTerracedRiceFields';

    const riceCount = 26000;
    const stalkParts: THREE.BufferGeometry[] = [];

    // Helper: slender 4-segment arching rice culm + drooping golden grain panicle (*bông lúa trĩu hạt*)
    // Vertex colors are in linear RGB: deep olive-ochre base -> warm golden stalk -> radiant sunlit gold panicle
    const makeCulmWithPanicle = (
      offsetX: number,
      offsetZ: number,
      height: number,
      droopDist: number,
      yaw: number,
      leanRad: number
    ) => {
      // 4 cross-section stations along the arching culm & drooping panicle (5 triangles, saves ~2 tris/culm)
      const w0 = 0.017;
      const w1 = 0.013;
      const w2 = 0.028; // plump golden grain head
      const y1 = height * 0.56;
      const y2 = height * 0.94;
      const y3 = height * 0.66; // heavy panicle drooping downward
      const z1 = droopDist * 0.24;
      const z2 = droopDist * 0.74;
      const z3 = droopDist * 1.04;

      const positions = new Float32Array([
        -w0, 0.0, 0.0,
        w0, 0.0, 0.0,
        -w1, y1, z1,
        w1, y1, z1,
        -w2, y2, z2,
        w2, y2, z2,
        0.0, y3, z3
      ]);
      const uvs = new Float32Array([
        0, 0, 1, 0,
        0, 0.45, 1, 0.45,
        0, 0.85, 1, 0.85,
        0.5, 1.0
      ]);
      // Linear RGB gradient: deep olive-ochre base -> rich golden stalk -> luminous sunlit Mù Cang Chải gold panicle
      const colors = new Float32Array([
        0.08, 0.09, 0.004,
        0.08, 0.09, 0.004,
        0.64, 0.40, 0.003,
        0.64, 0.40, 0.003,
        1.00, 0.74, 0.008,
        1.00, 0.74, 0.008,
        1.00, 0.66, 0.005
      ]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setIndex([
        0, 1, 2, 1, 3, 2,
        2, 3, 4, 3, 5, 4,
        4, 5, 6
      ]);
      g.rotateX(leanRad);
      g.rotateY(yaw);
      g.translate(offsetX, 0, offsetZ);
      g.computeVertexNormals();
      return g;
    };

    // Helper: slender 3-segment arching rice leaf blade (5 triangles)
    const makeSlenderBlade = (
      offsetX: number,
      offsetZ: number,
      width: number,
      height: number,
      droopZ: number,
      yaw: number,
      leanRad: number
    ) => {
      const hw0 = width * 0.5;
      const hw1 = width * 0.38;
      const hw2 = width * 0.20;
      const y1 = height * 0.42;
      const y2 = height * 0.82;
      const y3 = height * 0.72;
      const z1 = droopZ * 0.20;
      const z2 = droopZ * 0.64;
      const z3 = droopZ;
      const positions = new Float32Array([
        -hw0, 0.0, 0.0,
        hw0, 0.0, 0.0,
        -hw2, y2, z2,
        hw2, y2, z2,
        0.0, y3, z3
      ]);
      const uvs = new Float32Array([
        0, 0, 1, 0,
        0, 0.68, 1, 0.68,
        0.5, 1.0
      ]);
      const colors = new Float32Array([
        0.07, 0.09, 0.004,
        0.07, 0.09, 0.004,
        0.74, 0.49, 0.005,
        0.74, 0.49, 0.005,
        0.94, 0.64, 0.008
      ]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setIndex([
        0, 1, 2, 1, 3, 2,
        2, 3, 4
      ]);
      g.rotateX(leanRad);
      g.rotateY(yaw);
      g.translate(offsetX, 0, offsetZ);
      g.computeVertexNormals();
      return g;
    };

    // Build a lush, GPU-efficient 2-culm arching rice clump with drooping golden panicles (6 tris/clump)
    const clumpRand = mulberry32(881122);
    for (let c = 0; c < 2; c++) {
      const ang = (c / 2) * Math.PI * 2 + (clumpRand() - 0.5) * 0.55;
      const rad = 0.08 + clumpRand() * 0.24;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;
      const h = 0.80 + clumpRand() * 0.26;
      const droop = 0.34 + clumpRand() * 0.18;
      const lean = 0.12 + clumpRand() * 0.18;
      stalkParts.push(makeCulmWithPanicle(ox, oz, h, droop, ang + (clumpRand() - 0.5) * 0.5, lean));
    }

    const riceGeo = mergeNormalized(stalkParts);
    const riceWindU = { uTime: { value: 0.0 }, uWindSpeed: { value: 2.0 } };
    this.foliageWindUniforms.push(riceWindU);
    const riceMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughnessMap: pbr.timber.roughnessMap,
      emissive: '#5e4000',
      emissiveIntensity: 0.24,
      roughness: 0.86,
      side: THREE.DoubleSide
    });
    riceMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = riceWindU.uTime;
      shader.uniforms.uWindSpeed = riceWindU.uWindSpeed;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uWindSpeed;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hTip = clamp(position.y / 0.82, 0.0, 1.0);
           vec3 instP = vec3(0.0);
           #ifdef USE_INSTANCING
           instP = vec3(instanceMatrix[3].xyz);
           #endif
           float wave = sin(instP.x * 0.16 + instP.z * 0.14 - uTime * (1.25 + uWindSpeed * 0.45));
           float gust = cos(instP.x * 0.07 - instP.z * 0.19 - uTime * 1.35);
           transformed.x += (wave * 0.14 + gust * 0.05) * hTip * hTip;
           transformed.z += cos(instP.z * 0.20 - uTime * 1.4) * 0.09 * hTip * hTip;`
        );
    };
    this.extraMaterials.push(riceMat);

    const riceMesh = new THREE.InstancedMesh(riceGeo, riceMat, riceCount);
    riceMesh.name = 'InstancedSapaRiceStalks';

    const rand = mulberry32(445566);
    const dummy = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const euler = this.tmpEuler;
    const scale = this.tmpScale;
    const col = new THREE.Color();
    let placed = 0;

    // Stratified dense coverage across the ENTIRE terrace tread between bunds (frac in [0.80, 1.00) U [0.00, 0.64]),
    // leaving only the crisp dark brown bund lip at [0.65, 0.78] bare!
    // Outer loop over rowsPerTread so even lower foliageDensityScale keeps every terrace evenly covered.
    const rowsPerTread = 5;
    const zMin = -112.0;
    const zMax = -14.0;
    const zSteps = 52;
    const zStepSize = (zMax - zMin) / zSteps;
    const rowOrder = [0, 3, 1, 4, 2];

    for (const ri of rowOrder) {
      if (placed >= riceCount) break;
      for (let stepIdx = 0; stepIdx <= 21 && placed < riceCount; stepIdx++) {
        for (let zi = 0; zi < zSteps && placed < riceCount; zi++) {
          const rz = zMin + (zi + rand()) * zStepSize;
          const contour =
            8.0 * Math.sin(rz * 0.024 + 0.4) +
            4.5 * Math.cos(rz * 0.013 - 0.8) +
            1.8 * Math.sin(rz * 0.058 + 1.2);
          const treadT = clamp01((ri + 0.5) / rowsPerTread + (rand() - 0.5) * 0.09);
          const fracUnwrapped = 0.80 + treadT * 0.84; // [0.80, 1.64] -> wraps cleanly around bund [0.65, 0.78]
          const distUp = (stepIdx + fracUnwrapped) * 9.0;
          const rx = -116.0 + contour * 0.65 - distUp;
          if (rx < -310.0 || rx > -112.0) continue;
          if (this.isInsideExclusionCircle(rx, rz, 2.0)) continue;

          const ry = getVietnamHeritageHeight(rx, rz);
          if (ry < 1.8 || ry > 44.0) continue;

          const scXZ = 2.85 + rand() * 0.80;
          const scY = 1.32 + rand() * 0.45;
          pos.set(rx, ry - 0.06, rz);
          euler.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
          quat.setFromEuler(euler);
          scale.set(scXZ, scY, scXZ);
          dummy.compose(pos, quat, scale);
          riceMesh.setMatrixAt(placed, dummy);

          // Rich Mù Cang Chải golden harvest tint modulation (multiplied with linear golden vertex colors)
          const patchNoise = 0.5 + 0.5 * Math.sin(rx * 0.038 + rz * 0.031 + stepIdx * 0.7);
          const ripeness = clamp01(((stepIdx * 0.618 + 0.17) % 1.0) * 0.55 + patchNoise * 0.45);
          const lum = 0.90 + rand() * 0.24;
          if (ripeness < 0.16) {
            // Subtle sunlit chartreuse-gold accent
            col.setRGB(0.84 * lum, 0.96 * lum, 0.38 * lum);
          } else if (ripeness < 0.52) {
            // Warm golden-amber harvest rice
            col.setRGB(1.0 * lum, 0.88 * lum, 0.42 * lum);
          } else {
            // Radiant sunlit Mù Cang Chải golden yellow
            col.setRGB(1.0 * lum, 0.97 * lum, 0.50 * lum);
          }
          riceMesh.setColorAt(placed, col);
          placed++;
        }
      }
    }
    this.worldRuntime.registerScalableFoliage(riceMesh, placed);
    riceMesh.count = Math.max(
      1,
      Math.round(placed * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    riceMesh.instanceMatrix.needsUpdate = true;
    if (riceMesh.instanceColor) riceMesh.instanceColor.needsUpdate = true;
    group.add(riceMesh);

    // 1b. Organic 3D Curved Mud-Brown Terrace Bund Lips (*bờ ruộng*) & Shallow Sky-Reflecting Flooded Terrace Water Strips
    const bundParts: THREE.BufferGeometry[] = [];
    const waterStripParts: THREE.BufferGeometry[] = [];
    const buildTerraceRibbon = (
      stepIdx: number,
      fracInner: number,
      fracOuter: number,
      yLift: number,
      zSegs: number,
      zMin: number,
      zMax: number,
      isBund: boolean
    ) => {
      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let zi = 0; zi <= zSegs; zi++) {
        const tz = zi / zSegs;
        const rz = zMin + tz * (zMax - zMin);
        const contour =
          8.0 * Math.sin(rz * 0.024 + 0.4) +
          4.5 * Math.cos(rz * 0.013 - 0.8) +
          1.8 * Math.sin(rz * 0.058 + 1.2);
        const xInner = -116.0 + contour * 0.65 - (stepIdx + fracInner) * 9.0;
        const xOuter = -116.0 + contour * 0.65 - (stepIdx + fracOuter) * 9.0;
        const rimUndul = isBund ? 0.08 * Math.sin(rz * 0.16 + stepIdx * 2.1) : 0.0;
        const yIn = getVietnamHeritageHeight(xInner, rz) + yLift + rimUndul;
        const yOut = getVietnamHeritageHeight(xOuter, rz) + (isBund ? yLift * 0.45 : yLift) + rimUndul;
        verts.push(xInner, yIn, rz, xOuter, yOut, rz);
        uvs.push(0, tz * 8, 1, tz * 8);
        if (zi < zSegs) {
          const base = zi * 2;
          indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    for (let stepIdx = 1; stepIdx <= 14; stepIdx++) {
      // Curved earthy reddish-brown & olive bund lip along terrace rim (no grey canal water cuts)
      bundParts.push(buildTerraceRibbon(stepIdx, 0.65, 0.78, 0.16, 24, -104, -22, true));
    }
    if (bundParts.length > 0) {
      const bundMat = applyVietnamPhotoTexture(
        new THREE.MeshStandardMaterial({
          color: '#a38968',
          roughness: 0.94,
          metalness: 0.02
        }),
        'highlandTerrain',
        { repeatX: 2, repeatY: 2, bumpScale: 0.24 }
      );
      this.extraMaterials.push(bundMat);
      const bundMesh = new THREE.Mesh(mergeNormalized(bundParts), bundMat);
      bundMesh.name = 'SapaTerraceBundLips';
      bundMesh.receiveShadow = true;
      group.add(bundMesh);
    }

    // 2. FIX MCC-02: Two Authentic Rectangular Stilt Rice-Field Watch Huts (3.4m × 2.2m on 6 slender stilts, 0.75m open veranda, tightly closed weathered silver-grey plank walls & shaggy overhanging thatch roof - ref 76!)
    const shared = this.sharedMaterials!;
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#7b6b58',
      map: pbr.timber.map,
      normalMap: pbr.timber.normalMap,
      roughness: 0.88
    });
    this.extraMaterials.push(woodMat);
    const thatchMat = shared.thatchFiber ?? shared.ochreSand ?? shared.stone;
    const streamRockMat = shared.granite;

    const woodParts: THREE.BufferGeometry[] = [];
    const roofParts: THREE.BufferGeometry[] = [];
    const streamRockParts: THREE.BufferGeometry[] = [];
    for (const [hx, hz] of [
      [-162, -46],
      [-226, -24]
    ]) {
      const hy = getVietnamHeritageHeight(hx, hz);
      this.exclusionCircles.push({ x: hx, z: hz, r: 5.0 });
      // 6 Slender wooden stilts (3 along X × 2 along Z) with under-floor tie beams
      for (const ox of [-1.55, 0.0, 1.55]) {
        for (const oz of [-1.02, 1.02]) {
          const cornerGround = getVietnamHeritageHeight(hx + ox, hz + oz);
          const postBottom = cornerGround - 1.2;
          const postTop = hy + 3.05;
          const postH = postTop - postBottom;
          const post = new THREE.CylinderGeometry(0.072, 0.088, postH, 7);
          post.translate(hx + ox, postBottom + postH * 0.5, hz + oz);
          woodParts.push(post);
        }
        const xBeam = new THREE.BoxGeometry(0.11, 0.13, 2.25);
        xBeam.translate(hx + ox, hy + 1.48, hz);
        woodParts.push(xBeam);
      }
      // Elevated rectangular floor (3.4m × 2.2m) with 0.75m open front veranda at +X
      const floor = new THREE.BoxGeometry(3.45, 0.14, 2.25);
      floor.translate(hx, hy + 1.60, hz);
      woodParts.push(floor);

      // Overhanging shaggy 2-slope thatch gable roof (0.65m eave overhang + ridge bamboo clamp)
      const gableRoof = createGableRoofGeometry(4.65, 3.55, 1.48, 0.28, 'x');
      gableRoof.translate(hx, hy + 2.96, hz);
      roofParts.push(gableRoof);
      const ridgeClamp = new THREE.CylinderGeometry(0.055, 0.055, 4.7, 6);
      ridgeClamp.rotateZ(Math.PI * 0.5);
      ridgeClamp.translate(hx, hy + 4.46, hz);
      woodParts.push(ridgeClamp);

      // Tightly closed 4-sided vertical weathered plank walls (room x in [-1.55 .. +0.85], open 0.75m veranda at +X, single 0.75×1.45m entry door!)
      const roomBack = new THREE.BoxGeometry(0.10, 1.48, 2.12);
      roomBack.translate(hx - 1.55, hy + 2.34, hz);
      const roomNorth = new THREE.BoxGeometry(2.42, 1.48, 0.10);
      roomNorth.translate(hx - 0.35, hy + 2.34, hz - 1.02);
      const roomSouth = new THREE.BoxGeometry(2.42, 1.48, 0.10);
      roomSouth.translate(hx - 0.35, hy + 2.34, hz + 1.02);
      // Front wall flanking the 0.75m doorway opening
      const frontL = new THREE.BoxGeometry(0.10, 1.48, 0.68);
      frontL.translate(hx + 0.85, hy + 2.34, hz - 0.72);
      const frontR = new THREE.BoxGeometry(0.10, 1.48, 0.68);
      frontR.translate(hx + 0.85, hy + 2.34, hz + 0.72);
      woodParts.push(roomBack, roomNorth, roomSouth, frontL, frontR);

      // Triangular plank gable infill closing West & East eaves under the gable roof
      const gableInfillShape = new THREE.Shape();
      gableInfillShape.moveTo(-1.12, 0);
      gableInfillShape.lineTo(1.12, 0);
      gableInfillShape.lineTo(0, 1.18);
      gableInfillShape.closePath();
      for (const sx of [-1.55, 0.85]) {
        const gWall = new THREE.ExtrudeGeometry(gableInfillShape, { depth: 0.10, bevelEnabled: false });
        gWall.rotateY(Math.PI * 0.5);
        gWall.translate(hx + sx - 0.05, hy + 3.04, hz);
        woodParts.push(gWall);
      }

      // FIXED Bamboo Access Ladder: rails rotated +0.52 rad so they align cleanly with all 6 rungs (NO X-bug!)
      for (const lz of [-0.32, 0.32]) {
        const rail = new THREE.CylinderGeometry(0.04, 0.05, 1.88, 6);
        rail.rotateZ(0.52);
        rail.translate(hx + 1.74, hy + 0.62, hz + lz);
        woodParts.push(rail);
      }
      for (let rg = 0; rg < 6; rg++) {
        const tR = rg / 5;
        const rung = new THREE.CylinderGeometry(0.025, 0.025, 0.68, 5);
        rung.rotateX(Math.PI * 0.5);
        rung.translate(hx + 2.05 - tR * 0.62, hy + 0.10 + tR * 1.05, hz);
        woodParts.push(rung);
      }
    }

    // Bamboo irrigation spill-pipes (*Ống tre dẫn nước giữa các bậc ruộng*) & terrace stone bund markers
    for (let step = 1; step <= 8; step++) {
      const sx = -125.0 - step * 18.0;
      const sz = -75.0 + (step % 3) * 24.0;
      const sy = getVietnamHeritageHeight(sx, sz);
      const pipe = new THREE.CylinderGeometry(0.065, 0.075, 2.2, 6);
      pipe.rotateZ(1.22);
      pipe.translate(sx + 0.6, sy + 0.35, sz);
      const stake = new THREE.CylinderGeometry(0.05, 0.06, 1.1, 5);
      stake.translate(sx + 0.2, sy + 0.2, sz);
      woodParts.push(pipe, stake);
    }

    // 3. Bamboo Waterwheel (*Cọn nước Tây Bắc*) + Trestle-Supported 9.5m Aqueduct Trough + Mountain Stream Bed at (-138, -34)
    const wheelX = -138;
    const wheelZ = -34;
    const wheelY = getVietnamHeritageHeight(wheelX, wheelZ);
    this.exclusionCircles.push({ x: wheelX, z: wheelZ, r: 6.5 });
    for (const wzOff of [-0.65, 0.65]) {
      const aLeg1 = new THREE.CylinderGeometry(0.08, 0.10, 4.2, 6);
      aLeg1.rotateZ(0.28);
      aLeg1.translate(wheelX - 0.55, wheelY + 1.8, wheelZ + wzOff);
      const aLeg2 = new THREE.CylinderGeometry(0.08, 0.10, 4.2, 6);
      aLeg2.rotateZ(-0.28);
      aLeg2.translate(wheelX + 0.55, wheelY + 1.8, wheelZ + wzOff);
      woodParts.push(aLeg1, aLeg2);
    }
    const rim = new THREE.TorusGeometry(3.2, 0.065, 6, 20);
    rim.translate(wheelX, wheelY + 3.4, wheelZ);
    woodParts.push(rim);
    for (let sp = 0; sp < 12; sp++) {
      const sa = (sp / 12) * Math.PI * 2;
      const spoke = new THREE.CylinderGeometry(0.035, 0.04, 6.4, 5);
      spoke.rotateZ(sa);
      spoke.translate(wheelX, wheelY + 3.4, wheelZ);
      const tubeCup = new THREE.CylinderGeometry(0.075, 0.075, 0.62, 6);
      tubeCup.rotateX(Math.PI * 0.5);
      tubeCup.translate(wheelX + Math.cos(sa) * 3.15, wheelY + 3.4 + Math.sin(sa) * 3.15, wheelZ);
      woodParts.push(spoke, tubeCup);
    }
    // Elevated 9.5m bamboo aqueduct trough + 4 Grounded Bamboo A-Frame Support Trestles (ZERO floating!)
    const troughY = wheelY + 5.6;
    const troughZ = wheelZ + 0.6;
    const trough = new THREE.BoxGeometry(9.5, 0.18, 0.34);
    trough.translate(wheelX - 4.5, troughY, troughZ);
    woodParts.push(trough);

    for (const xOff of [-1.2, -3.6, -6.2, -8.8]) {
      const tx = wheelX + xOff;
      const tGround = getVietnamHeritageHeight(tx, troughZ);
      const tBot = tGround - 0.55;
      const tTop = troughY - 0.08;
      const tH = Math.max(1.2, tTop - tBot);
      const splayRad = 0.20;
      const legLen = tH / Math.cos(splayRad);
      const zSpread = tH * Math.tan(splayRad) * 0.5;
      for (const side of [-1, 1]) {
        const leg = new THREE.CylinderGeometry(0.055, 0.072, legLen, 6);
        leg.rotateX(-side * splayRad);
        leg.translate(tx, (tTop + tBot) * 0.5, troughZ + side * zSpread);
        woodParts.push(leg);
      }
      // Horizontal cradle peg & mid cross-brace tying each A-frame trestle
      const cradle = new THREE.CylinderGeometry(0.045, 0.045, 0.85, 5);
      cradle.rotateX(Math.PI * 0.5);
      cradle.translate(tx, tTop - 0.06, troughZ);
      const midBrace = new THREE.CylinderGeometry(0.038, 0.038, zSpread * 2.2, 5);
      midBrace.rotateX(Math.PI * 0.5);
      midBrace.translate(tx, (tTop + tBot) * 0.5, troughZ);
      woodParts.push(cradle, midBrace);
    }

    // Winding 20m mountain stream bed & mossy river boulders flowing beneath the bamboo waterwheel
    const streamGeo = new THREE.PlaneGeometry(3.4, 20.0, 4, 22);
    streamGeo.rotateX(-Math.PI * 0.5);
    const sPos = streamGeo.attributes.position;
    for (let vi = 0; vi < sPos.count; vi++) {
      const sx = wheelX + sPos.getX(vi) + Math.sin(sPos.getZ(vi) * 0.28) * 1.15;
      const sz = wheelZ + sPos.getZ(vi);
      sPos.setXYZ(vi, sx, getVietnamHeritageHeight(sx, sz) + 0.14, sz);
    }
    streamGeo.computeVertexNormals();
    const streamMat = new THREE.MeshStandardMaterial({
      color: '#347d85',
      roughness: 0.10,
      metalness: 0.42
    });
    this.extraMaterials.push(streamMat);
    const streamMesh = new THREE.Mesh(streamGeo, streamMat);
    streamMesh.receiveShadow = true;
    group.add(streamMesh);
    if (waterStripParts.length > 0) {
      const floodedWaterMesh = new THREE.Mesh(mergeNormalized(waterStripParts), streamMat);
      floodedWaterMesh.name = 'SapaFloodedTerraceWaterStrips';
      floodedWaterMesh.receiveShadow = true;
      group.add(floodedWaterMesh);
    }

    for (let rb = 0; rb < 26; rb++) {
      const side = rb % 2 === 0 ? -1 : 1;
      const rz = wheelZ - 9.2 + rb * 0.74;
      const rx = wheelX + Math.sin((rz - wheelZ) * 0.28) * 1.15 + side * (1.55 + (rb % 3) * 0.24);
      const rock = createSculptedRockGeometry(920 + rb * 13, 0.58, 0.34, 0.50, 1);
      rock.translate(rx, getVietnamHeritageHeight(rx, rz) + 0.08, rz);
      streamRockParts.push(rock);
    }
    // Mid-ground West Valley sculpted mossy boulders & foothill fern clusters (breaking up smooth plain between Hoàng Thành West, Sapa & Đền Hùng)
    const valleyFoliageParts: THREE.BufferGeometry[] = [];
    const pushLeafTuft = (vx: number, vy: number, vz: number, rad: number, tiltYaw: number, hex: string, isPineCrown = false) => {
      const c = new THREE.Color(hex);
      const cardCount = isPineCrown ? 5 : 3;
      for (let b = 0; b < cardCount; b++) {
        const isCap = isPineCrown && b === 4;
        const card = new THREE.PlaneGeometry(rad * (isCap ? 1.55 : 1.45), rad * (isCap ? 1.55 : 1.15));
        if (isCap) {
          card.rotateX(Math.PI * 0.42);
          card.rotateY(tiltYaw);
        } else {
          card.rotateX((b % 2 === 0 ? 1 : -1) * 0.36);
          card.rotateY(tiltYaw + (b / (isPineCrown ? 4 : 3)) * Math.PI);
        }
        card.translate(vx, vy + rad * (isPineCrown ? 0.12 : 0.38), vz);
        const cnt = card.attributes.position.count;
        const arr = new Float32Array(cnt * 3);
        for (let k = 0; k < cnt; k++) {
          arr[k * 3] = c.r;
          arr[k * 3 + 1] = c.g;
          arr[k * 3 + 2] = c.b;
        }
        card.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
        valleyFoliageParts.push(card);
      }
    };
    const vRand = mulberry32(991177);
    for (let vb = 0; vb < 34; vb++) {
      const vx = -126 + vRand() * 68;
      const vz = -114 + vRand() * 90;
      if (this.isInsideArchitecturalFootprint(vx, vz, 5.0) || this.isInsideExclusionCircle(vx, vz, 3.8)) continue;
      const vy = getVietnamHeritageHeight(vx, vz);
      const sc = 0.65 + vRand() * 0.95;
      const bRock = createSculptedRockGeometry(2400 + vb * 17, 1.15 * sc, 0.62 * sc, 0.92 * sc, 1);
      bRock.translate(vx, vy + 0.10 * sc, vz);
      streamRockParts.push(bRock);
    }
    for (let vf = 0; vf < 120; vf++) {
      const fx = -130 + vRand() * 72;
      const fz = -116 + vRand() * 94;
      if (this.isInsideArchitecturalFootprint(fx, fz, 4.2) || this.isInsideExclusionCircle(fx, fz, 3.2)) continue;
      const fy = getVietnamHeritageHeight(fx, fz);
      pushLeafTuft(fx, fy, fz, 0.85 + vRand() * 0.75, vRand() * Math.PI, vf % 3 === 0 ? '#3d702a' : vf % 2 === 0 ? '#2b5822' : '#4e7c30');
    }
    if (streamRockParts.length > 0) {
      const srMesh = new THREE.Mesh(mergeNormalized(streamRockParts), streamRockMat);
      srMesh.receiveShadow = true;
      group.add(srMesh);
    }

    // Organic Multi-Tier Leaf-Atlas Highland Pines (*Thông Tây Bắc / Sa Mộc*) framing ONLY outer terrace margins (keeping golden rice ribbons 100% unobstructed!)
    const pineSpecs: Array<[number, number, number]> = [
      // North perimeter treeline (z <= -104)
      [-124, -108, 1.05], [-152, -110, 1.18], [-186, -108, 1.24], [-222, -110, 1.15],
      [-262, -108, 1.30], [-294, -104, 1.22], [-138, -114, 1.12], [-204, -115, 1.22],
      // South perimeter treeline (z >= -18)
      [-136, -18, 1.04], [-172, -16, 1.12], [-216, -18, 1.18], [-258, -16, 1.25], [-298, -18, 1.18],
      // Far-west summit ridge framing (x <= -298)
      [-302, -36, 1.22], [-306, -54, 1.24], [-304, -72, 1.28], [-300, -90, 1.24],
      // East foothill margin clusters (x >= -112)
      [-110, -64, 0.98], [-108, -86, 1.10], [-110, -38, 1.06]
    ];
    for (let p = 0; p < pineSpecs.length; p++) {
      let [px, pz, psc] = pineSpecs[p];
      if (this.isInsideExclusionCircle(px, pz, 4.5)) {
        px += (p % 2 === 0 ? 5.5 : -5.5);
      }
      const py = getVietnamHeritageHeight(px, pz);
      const treeH = 7.4 * psc;
      const leanX = ((p % 5) - 2) * 0.035;
      const trunk = new THREE.CylinderGeometry(0.08 * psc, 0.19 * psc, treeH, 6);
      trunk.rotateZ(leanX);
      trunk.translate(px, py + treeH * 0.5 - 0.20, pz);
      woodParts.push(trunk);
      // 6 dense overlapping leaf-atlas bough whorls + spreading lower limbs (lush Thông Tây Bắc silhouette!)
      for (let tier = 0; tier < 6; tier++) {
        const tf = tier / 5;
        const ty = py + treeH * (0.34 + tf * 0.68);
        const rad = THREE.MathUtils.lerp(4.0, 1.75, tf) * psc;
        const hex = tier >= 4 ? '#3b6c2e' : tier % 2 === 0 ? '#234c24' : '#2d5c28';
        pushLeafTuft(px - leanX * tf * 2.0, ty, pz, rad, p * 0.8 + tier * 0.7, hex, true);
        if (tier < 3) {
          for (let b = 0; b < 4; b++) {
            const bAng = p * 1.4 + tier * 1.9 + (b / 4) * Math.PI * 2;
            const bLen = rad * 0.52;
            const br = new THREE.CylinderGeometry(0.045 * psc, 0.08 * psc, bLen, 4);
            br.translate(0, bLen * 0.5, 0);
            br.rotateZ(1.02);
            br.rotateY(bAng);
            br.translate(px, ty - 0.22, pz);
            woodParts.push(br);
            pushLeafTuft(
              px + Math.cos(bAng) * rad * 0.54,
              ty + 0.08,
              pz + Math.sin(bAng) * rad * 0.54,
              rad * 0.72,
              bAng,
              hex,
              true
            );
          }
        }
      }
    }
    const highlandFoliageMat = new THREE.MeshStandardMaterial({
      map: pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.74,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(highlandFoliageMat);
    const highlandFoliageMesh = new THREE.Mesh(mergeNormalized(valleyFoliageParts), highlandFoliageMat);
    highlandFoliageMesh.castShadow = true;
    highlandFoliageMesh.receiveShadow = true;
    group.add(highlandFoliageMesh);

    const farmerParts: THREE.BufferGeometry[] = [];
    const paintFarmer = (g: THREE.BufferGeometry, hex: string) => {
      const c = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let vi = 0; vi < n; vi++) { arr[vi * 3] = c.r; arr[vi * 3 + 1] = c.g; arr[vi * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      farmerParts.push(g);
    };
    for (const [fx, fz] of [[-148, -32], [-172, -52], [-194, -22], [-216, -46], [-242, -35], [-164, -18]]) {
      const fy = getVietnamHeritageHeight(fx, fz);
      paintFarmer(new THREE.CylinderGeometry(0.14, 0.20, 1.15, 5).translate(fx, fy + 0.58, fz), '#243554');
      paintFarmer(new THREE.SphereGeometry(0.14, 5, 4).translate(fx, fy + 1.28, fz), '#c42828');
      paintFarmer(new THREE.ConeGeometry(0.32, 0.16, 7).translate(fx, fy + 1.44, fz), '#e6d39c');
    }
    const farmerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughnessMap: pbr.timber.roughnessMap,
      roughness: 0.78
    });
    this.extraMaterials.push(farmerMat);
    group.add(new THREE.Mesh(mergeNormalized(farmerParts), farmerMat));

    // 4. Three Sculpted Highland Water Buffalo Silhouettes grazing on lower terraces
    const buffaloParts: THREE.BufferGeometry[] = [];
    for (const [bx, bz, byaw] of [
      [-144, -52, 0.45],
      [-178, -38, -0.82],
      [-205, -28, 1.15]
    ]) {
      const by = getVietnamHeritageHeight(bx, bz);
      const body = new THREE.SphereGeometry(0.68, 8, 6);
      body.scale(0.85, 0.92, 1.65);
      body.translate(0, 1.05, 0);
      const neck = new THREE.BoxGeometry(0.45, 0.48, 0.68);
      neck.translate(0, 1.18, 0.95);
      const horn = new THREE.TorusGeometry(0.44, 0.055, 5, 10, Math.PI);
      horn.rotateX(Math.PI * 0.45);
      horn.translate(0, 1.38, 1.18);
      const bParts: THREE.BufferGeometry[] = [body, neck, horn];
      for (const sx of [-0.28, 0.28]) {
        for (const sz of [-0.55, 0.55]) {
          const leg = new THREE.CylinderGeometry(0.09, 0.08, 0.95, 6);
          leg.translate(sx, 0.46, sz);
          bParts.push(leg);
        }
      }
      for (const gp of bParts) {
        gp.rotateY(byaw);
        gp.translate(bx, by, bz);
        buffaloParts.push(gp);
      }
    }
    const buffaloMat = new THREE.MeshStandardMaterial({ color: '#38383d', roughness: 0.85 });
    this.extraMaterials.push(buffaloMat);
    const buffaloMesh = new THREE.Mesh(mergeNormalized(buffaloParts), buffaloMat);
    buffaloMesh.castShadow = true;
    group.add(buffaloMesh);

    const hutsWood = new THREE.Mesh(mergeNormalized(woodParts), woodMat);
    hutsWood.castShadow = true;
    group.add(hutsWood);

    const hutsRoof = new THREE.Mesh(mergeNormalized(roofParts), thatchMat);
    hutsRoof.castShadow = true;
    group.add(hutsRoof);

    this.scene.add(group);
  }

export function buildBambooGroves(this: VietnamHeritageScene, pbr: ReturnType<typeof this.createPbrAssets>, windDir2D: THREE.Vector2): void {
    const group = new THREE.Group();
    group.name = 'VietnameseBambooGroves';

    const groveCenters: Array<[number, number, number]> = [
      [98, -16, 24],
      [121, -8, 26],
      [94, 56, 24],
      [135, 10, 26],
      [134, 38, 22],
      [122, 54, 20],
      // Outer NW & NE Văn Miếu park flanks (closing bare lawn voids in top-down)
      [-58, -22, 20],
      [-74, -46, 22],
      [-88, 6, 20],
      [-44, -52, 20],
      [-64, -60, 22],
      [-84, -22, 20],
      [-46, -14, 18],
      [54, -46, 20],
      [76, -54, 22],
      [104, -44, 20],
      [42, -56, 20],
      [62, -24, 20],
      [88, -36, 22],
      [74, -64, 20],
      [-78, 52, 22],
      [-86, 86, 24],
      [48, 84, 24],
      [-105, -72, 22],
      [112, -62, 22],
      [-115, -110, 20],
      [148, -98, 22],
      [-245, 36, 22],
      [235, 42, 22],
      [-168, 140, 22],
      [172, 145, 22],
      [-185, 295, 20],
      [165, 310, 20],
      [-295, 225, 20],
      [310, 205, 20],
      [-132, 392, 18],
      [115, 388, 18],
      [258, -120, 20],
      [-265, -185, 20],
      [265, -175, 20],
      [-480, -85, 22],
      [-495, 240, 22],
      [-460, 380, 20],
      [485, -180, 22],
      [490, 120, 22],
      [510, 320, 20],
      [560, -25, 22],
      [-515, -305, 20],
      [480, 390, 20],
      [880, 220, 22]
    ];

    // Authentic Vietnamese village bamboo culm (*thân tre làng Bắc Bộ*) with realistic internodes & swollen nodal rings
    const culmPoints: THREE.Vector2[] = [new THREE.Vector2(0.082, 0.0)];
    for (let s = 0; s < 2; s++) {
      const yNode = (s + 1) * 3.85;
      const t = (s + 1) / 2;
      const rStem = 0.076 * (1.0 - t * 0.52);
      culmPoints.push(new THREE.Vector2(rStem, yNode - 0.08));
      // Swollen nodal ring (*đốt tre có mấu rõ*)
      culmPoints.push(new THREE.Vector2(rStem + 0.012, yNode));
    }
    culmPoints.push(new THREE.Vector2(0.018, 9.35));
    const culmGeo = new THREE.LatheGeometry(culmPoints, 3);

    // Multi-tier lateral branchlet plumes with fine lanceolate leaf cards (true botanical scale)
    const leafClusterParts: THREE.BufferGeometry[] = [];
    const branchTiers = [
      { y: 3.8, span: 1.05, rot: 0.3 },
      { y: 6.2, span: 1.35, rot: 1.9 },
      { y: 8.6, span: 1.15, rot: 3.4 }
    ];
    for (const tier of branchTiers) {
      for (let b = 0; b < 2; b++) {
        const ang = tier.rot + (b / 2) * Math.PI * 2;
        const bLen = tier.span * (0.85 + (b % 2) * 0.3);
        // Small botanical leaf card (0.55m x 0.38m)
        const card = new THREE.PlaneGeometry(0.55, 0.38);
        card.rotateX(-0.30);
        card.rotateY(ang);
        card.translate(Math.cos(ang) * bLen * 0.62, tier.y, Math.sin(ang) * bLen * 0.62);
        leafClusterParts.push(card);
      }
    }
    const leafGeo = mergeNormalized(leafClusterParts);

    const windUniforms = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: this.currentConfig?.wind?.speed ?? 2.0 },
      uWindDir: { value: windDir2D.clone() }
    };
    this.foliageWindUniforms.push(windUniforms);

    const attachBambooSway = (mat: THREE.MeshStandardMaterial) => {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = windUniforms.uTime;
        shader.uniforms.uWindSpeed = windUniforms.uWindSpeed;
        shader.uniforms.uWindDir = windUniforms.uWindDir;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
             uniform float uTime;
             uniform float uWindSpeed;
             uniform vec2 uWindDir;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             float swayH = clamp(position.y / 9.2, 0.0, 1.0);
             vec3 instOrigin = vec3(0.0);
             #ifdef USE_INSTANCING
             instOrigin = vec3(instanceMatrix[3].xyz);
             #endif
             float ph = dot(instOrigin.xz, vec2(0.18, 0.23)) - uTime * (uWindSpeed * 0.85);
             float bend = sin(ph) * 0.34 * swayH * swayH;
             transformed.xz += uWindDir * bend;`
          );
      };
    };

    const bambooCulmMat = new THREE.MeshStandardMaterial({
      color: '#6d9934',
      roughness: 0.52
    });
    attachBambooSway(bambooCulmMat);

    const bambooLeafMat = new THREE.MeshStandardMaterial({
      color: '#467a29',
      map: pbr.leafAtlas,
      alphaTest: 0.42,
      roughness: 0.70,
      side: THREE.DoubleSide
    });
    attachBambooSway(bambooLeafMat);
    this.extraMaterials.push(bambooCulmMat, bambooLeafMat);

    const totalCulms = groveCenters.reduce((acc, g) => acc + g[2], 0);
    const culmMesh = new THREE.InstancedMesh(culmGeo, bambooCulmMat, totalCulms);
    culmMesh.name = 'InstancedBambooCulms';
    culmMesh.castShadow = true;

    const leafMesh = new THREE.InstancedMesh(leafGeo, bambooLeafMat, totalCulms);
    leafMesh.name = 'InstancedBambooLeaves';
    leafMesh.castShadow = true;

    const rand = mulberry32(778899);
    const dummy = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const euler = this.tmpEuler;
    const scale = this.tmpScale;
    const col = new THREE.Color();
    let idx = 0;

    for (const [gx, gz, count] of groveCenters) {
      for (let i = 0; i < count; i++) {
        const ang = rand() * Math.PI * 2;
        // Tight authentic village clump radius (0.35m - 2.5m) forming natural groves
        const r = 0.35 + rand() * 2.15;
        const bx = gx + Math.cos(ang) * r;
        const bz = gz + Math.sin(ang) * r;
        if (this.isInsideArchitecturalFootprint(bx, bz, 4.5)) continue;
        const by = getVietnamHeritageHeight(bx, bz);
        if (by < 0.72 || by > 28.0) continue;

        const sc = 0.88 + rand() * 0.52;
        const tiltX = (rand() - 0.5) * 0.14;
        const tiltZ = (rand() - 0.5) * 0.14;
        pos.set(bx, by - 0.15, bz);
        euler.set(tiltX, rand() * Math.PI * 2, tiltZ);
        quat.setFromEuler(euler);
        scale.set(sc, sc * (0.9 + rand() * 0.35), sc);
        dummy.compose(pos, quat, scale);
        culmMesh.setMatrixAt(idx, dummy);
        leafMesh.setMatrixAt(idx, dummy);

        col.setHSL(0.26 + (rand() - 0.5) * 0.04, 0.52, 0.36 + rand() * 0.12);
        culmMesh.setColorAt(idx, col);
        leafMesh.setColorAt(idx, col);
        idx++;
      }
    }
    this.worldRuntime.registerScalableFoliage(culmMesh, idx);
    this.worldRuntime.registerScalableFoliage(leafMesh, idx);
    const bambooCount = Math.max(
      1,
      Math.round(idx * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    culmMesh.count = bambooCount;
    leafMesh.count = bambooCount;
    culmMesh.instanceMatrix.needsUpdate = true;
    leafMesh.instanceMatrix.needsUpdate = true;
    if (culmMesh.instanceColor) culmMesh.instanceColor.needsUpdate = true;
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

    group.add(culmMesh, leafMesh);
    this.scene.add(group);
  }
