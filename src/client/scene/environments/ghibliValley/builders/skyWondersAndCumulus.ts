import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import {
  createBranchTubeGeometry,
  type GhibliValleyScene,
  type PbrSceneAssets,
} from '../GhibliValleyScene';

function createSoftMistTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(246, 253, 255, 0.72)');
  grad.addColorStop(0.45, 'rgba(222, 245, 255, 0.36)');
  grad.addColorStop(0.8, 'rgba(206, 236, 252, 0.08)');
  grad.addColorStop(1, 'rgba(206, 236, 252, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Seamless vertically tiling foam streak texture (scrolled via offset.y). */
function createWaterfallFoamTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#c8ecfa';
  ctx.fillRect(0, 0, 128, 256);

  const rand = mulberry32(808);
  for (let i = 0; i < 64; i++) {
    const x = 10 + rand() * 108;
    const y = rand() * 256;
    const h = 28 + rand() * 84;
    const w = 1.5 + rand() * 4.5;
    const col = `rgba(255, 255, 255, ${0.26 + rand() * 0.48})`;
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    if (y + h > 256) ctx.fillRect(x, y - 256, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Static alpha mask fading to black (0) on left, right, and bottom edges (never scrolled). */
function createWaterfallAlphaMask(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  vGrad.addColorStop(0.22, 'rgba(240, 240, 240, 1.0)');
  vGrad.addColorStop(0.58, 'rgba(185, 185, 185, 1.0)');
  vGrad.addColorStop(0.86, 'rgba(55, 55, 55, 1.0)');
  vGrad.addColorStop(1.0, 'rgba(0, 0, 0, 1.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'multiply';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgb(0,0,0)');
  hGrad.addColorStop(0.20, 'rgb(220,220,220)');
  hGrad.addColorStop(0.5, 'rgb(255,255,255)');
  hGrad.addColorStop(0.80, 'rgb(220,220,220)');
  hGrad.addColorStop(1.0, 'rgb(0,0,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createPainterlyCumulusMaterial(sunDir: THREE.Vector3, seed: number): THREE.ShaderMaterial {
  const sDir = sunDir.clone().normalize();
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uSunDir2D: { value: new THREE.Vector2(sDir.x >= 0 ? 0.55 : -0.55, 0.82).normalize() },
      uLitColor: { value: new THREE.Color('#fffef5') },
      uBodyColor: { value: new THREE.Color('#edf6fc') },
      uMidShadeColor: { value: new THREE.Color('#bad6ee') },
      uDeepShadeColor: { value: new THREE.Color('#6c8fb8') },
      uHorizonHaze: { value: new THREE.Color('#b8e1f7') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 worldCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float sx = length(vec3(modelMatrix[0].xyz));
        float sy = length(vec3(modelMatrix[1].xyz));
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(0.0, 1.0, 0.0);
        vec3 worldPos = worldCenter + right * (position.x * sx) + up * (position.y * sy);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec2 uSunDir2D;
      uniform vec3 uLitColor;
      uniform vec3 uBodyColor;
      uniform vec3 uMidShadeColor;
      uniform vec3 uDeepShadeColor;
      uniform vec3 uHorizonHaze;
      varying vec2 vUv;

      float hash2(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash2(i);
        float b = hash2(i + vec2(1.0, 0.0));
        float c = hash2(i + vec2(0.0, 1.0));
        float d = hash2(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      float lobe(vec2 uv, vec2 c, vec2 r) {
        vec2 d = (uv - c) / r;
        return 1.0 - length(d);
      }

      float cloudField(vec2 uv, float seed) {
        float s1 = sin(seed * 2.13) * 0.04;
        float s2 = cos(seed * 3.71) * 0.04;
        // Cohesive towering Ghibli cumulus massif (broad overlapping billows, no stacked pillow gaps)
        float d = -1.0;
        d = max(d, lobe(uv, vec2(0.27 + s1, 0.32), vec2(0.24, 0.19)));
        d = max(d, lobe(uv, vec2(0.73 + s2, 0.33), vec2(0.24, 0.20)));
        d = max(d, lobe(uv, vec2(0.50, 0.40), vec2(0.36, 0.27)));
        d = max(d, lobe(uv, vec2(0.36 + s2, 0.56), vec2(0.26, 0.26)));
        d = max(d, lobe(uv, vec2(0.64 + s1, 0.54), vec2(0.26, 0.24)));
        d = max(d, lobe(uv, vec2(0.49 - s1, 0.70), vec2(0.25, 0.24)));
        d = max(d, lobe(uv, vec2(0.55 + s2, 0.79), vec2(0.16, 0.16)));
        float flatBase = smoothstep(0.12, 0.28, uv.y);
        d *= flatBase;
        float edgeMask = smoothstep(0.02, 0.14, uv.x) * smoothstep(0.02, 0.14, 1.0 - uv.x)
                       * smoothstep(0.01, 0.10, uv.y) * smoothstep(0.02, 0.12, 1.0 - uv.y);
        vec2 np = uv * vec2(3.2, 2.7) + vec2(seed * 7.3 + uTime * 0.008, seed * 4.1);
        float nBig = fbm(np) - 0.48;
        float nBrush = fbm(uv * vec2(10.5, 8.8) + vec2(seed * 13.7, uTime * 0.012)) - 0.5;
        return (d + nBig * 0.58 + nBrush * 0.20) * edgeMask;
      }

      void main() {
        float dens = cloudField(vUv, uSeed);
        float alpha = smoothstep(0.10, 0.26, dens);
        if (alpha < 0.02) discard;

        // Directional finite-difference billow shading matching sunlit Ghibli gouache
        vec2 eps = uSunDir2D * 0.032;
        float densLit = cloudField(vUv + eps, uSeed);
        float densBack = cloudField(vUv - eps * 1.4, uSeed);
        float relief = clamp((dens - densLit) * 2.2 + (densBack - dens) * 0.55 + 0.42, 0.0, 1.0);
        float heightBias = smoothstep(0.18, 0.76, vUv.y);
        float brush = fbm(vUv * 8.2 + uSeed * 5.4) - 0.5;

        float shade = clamp(relief * 0.54 + heightBias * 0.48 + brush * 0.20, 0.0, 1.0);
        vec3 col = mix(uDeepShadeColor, uMidShadeColor, smoothstep(0.12, 0.36, shade));
        col = mix(col, uBodyColor, smoothstep(0.36, 0.62, shade));
        col = mix(col, uLitColor, smoothstep(0.62, 0.84, shade));

        // Soft warm sunlit outer crest rim
        float rim = smoothstep(0.10, 0.22, dens) * (1.0 - smoothstep(0.22, 0.44, dens));
        col = mix(col, uLitColor, rim * smoothstep(0.35, 0.85, vUv.y) * 0.48);

        // Gentle atmospheric blue haze fading the flat lower cloud belly into horizon
        float hazeMix = (1.0 - smoothstep(0.18, 0.40, vUv.y)) * 0.45;
        col = mix(col, uHorizonHaze, hazeMix);

        // Soft wispy outer boundary fade (painterly gouache brushwork, no balloon edge)
        float softOuter = smoothstep(0.05, 0.24, dens);
        gl_FragColor = vec4(col, mix(softOuter * 0.65, alpha, 0.78));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

function addGhibliCottage(
  parent: THREE.Group,
  pos: [number, number, number],
  rotY: number,
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  winGlowMat: THREE.Material,
  stoneMat: THREE.Material,
): void {
  const house = new THREE.Group();
  house.position.set(pos[0], pos[1], pos[2]);
  house.rotation.y = rotY;

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  house.add(body);

  // Corner timber pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, h + 0.08, 0.22), trimMat);
      p.position.set(sx * (w * 0.5), h * 0.5, sz * (d * 0.5));
      house.add(p);
    }
  }

  // Pitched gabled roof with overhang eaves
  const roofH = h * 0.78;
  const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4);
  roofGeo.rotateY(Math.PI * 0.25);
  roofGeo.scale((w + 0.8) / Math.max(w, d), 1, (d + 0.8) / Math.max(w, d));
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = h + roofH * 0.44;
  house.add(roof);

  // Warm dormer window on front roof slope
  const dormer = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.9), wallMat);
  dormer.position.set(0, h + roofH * 0.34, d * 0.36);
  house.add(dormer);
  const dormerCap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 1.05), roofMat);
  dormerCap.position.set(0, h + roofH * 0.72, d * 0.36);
  house.add(dormerCap);

  // Stone chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.55, roofH * 1.15, 0.55), stoneMat);
  chim.position.set(w * 0.32, h + roofH * 0.58, -d * 0.18);
  house.add(chim);

  // Glowing front & side windows framed in wood
  for (const wx of [-w * 0.26, w * 0.26]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.12), trimMat);
    wf.position.set(wx, h * 0.56, d * 0.5 + 0.02);
    const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.68), winGlowMat);
    wg.position.set(wx, h * 0.56, d * 0.5 + 0.09);
    house.add(wf, wg);
  }
  parent.add(house);
}

/**
 * Adds iconic Studio Ghibli sky wonders (Pass 4 - Reference-driven painterly overhaul):
 * 1. Layered FBM-carved painterly cumulus billboard towers (zero 3D balloon lobes).
 * 2. Rich Laputa floating citadel: cohesive stratified rock hull, embedded buttresses,
 *    under-vault levitation crystal, tapered organic aerial roots, 12-pilaster masonry
 *    terraces, Observatory Spire, Ghibli gabled cottages, ruined dome arches, pennant line,
 *    and ~780 alpha-tested botanical leaf cards (`pbr.leafAtlas`, zero icosahedron foliage).
 * 3. Porco Rosso inspired crimson seaplane banking smoothly over the bay.
 */
export function buildSkyWondersAndCumulus(
  this: GhibliValleyScene,
  sunDir: THREE.Vector3,
  pbr: PbrSceneAssets,
): (dt: number, elapsed: number) => void {
  const root = new THREE.Group();
  root.name = 'GhibliSkyWonders';
  const rand = mulberry32(4109);

  // 1. Painterly FBM Cumulus Billboards positioned BEHIND ALL coastal mountains (zero peak clipping!)
  const cloudQuadGeo = new THREE.PlaneGeometry(1, 1);
  const cloudSpecs: Array<{
    x: number; y: number; z: number; w: number; h: number; seed: number; driftAmp: number;
  }> = [
    // Left towering cumulus bank
    { x: -255, y: 92, z: -365, w: 220, h: 148, seed: 1.4, driftAmp: 7.5 },
    { x: -158, y: 84, z: -395, w: 196, h: 130, seed: 2.9, driftAmp: 6.2 },
    { x: -320, y: 74, z: -335, w: 185, h: 118, seed: 4.1, driftAmp: 8.0 },
    { x: -125, y: 48, z: -348, w: 160, h: 92, seed: 5.7, driftAmp: 5.4 },
    // Right towering cumulus bank
    { x: 130, y: 98, z: -385, w: 232, h: 156, seed: 6.8, driftAmp: 7.2 },
    { x: 248, y: 82, z: -355, w: 210, h: 136, seed: 8.3, driftAmp: 8.4 },
    { x: 326, y: 70, z: -328, w: 175, h: 112, seed: 9.6, driftAmp: 6.8 },
    { x: 96, y: 46, z: -345, w: 172, h: 94, seed: 11.2, driftAmp: 5.2 },
    // Low distant horizon mist bank below Laputa
    { x: -22, y: 38, z: -415, w: 240, h: 98, seed: 12.9, driftAmp: 4.6 },
  ];

  const cloudMaterials: THREE.ShaderMaterial[] = [];
  const cloudMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < cloudSpecs.length; i++) {
    const sp = cloudSpecs[i];
    const mat = createPainterlyCumulusMaterial(sunDir, sp.seed);
    this.extraMaterials.push(mat);
    cloudMaterials.push(mat);
    const mesh = new THREE.Mesh(cloudQuadGeo, mat);
    mesh.name = `GhibliCumulusBillboard_${i}`;
    mesh.position.set(sp.x, sp.y, sp.z);
    mesh.scale.set(sp.w, sp.h, 1);
    mesh.renderOrder = -2 + (i % 2);
    mesh.frustumCulled = false;
    root.add(mesh);
    cloudMeshes.push(mesh);
  }

  // 2. Rebuilt Laputa Floating Citadel (-26, 66, -135)
  const laputa = new THREE.Group();
  laputa.name = 'GhibliLaputaFloatingIsland';
  const laputaBasePos = new THREE.Vector3(-26, 66, -135);
  laputa.position.copy(laputaBasePos);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: pbr.stoneMasonry.map,
    normalMap: pbr.stoneMasonry.normalMap,
    roughnessMap: pbr.stoneMasonry.roughnessMap,
    color: '#939d8d',
    roughness: 0.90,
    metalness: 0.02,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    map: pbr.stoneMasonry.map,
    normalMap: pbr.stoneMasonry.normalMap,
    color: '#c9beaa',
    roughness: 0.88,
  });
  const archDarkMat = new THREE.MeshStandardMaterial({
    color: '#25302e',
    roughness: 0.96,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: '#344c59',
    roughness: 0.78,
    metalness: 0.14,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    map: pbr.terracottaRoof.map,
    normalMap: pbr.terracottaRoof.normalMap,
    color: '#b84f39',
    roughness: 0.82,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: pbr.timberWood.map,
    color: '#5b3f2b',
    roughness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#3d524c',
    roughness: 0.56,
    metalness: 0.42,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: pbr.oakBark.map,
    normalMap: pbr.oakBark.normalMap,
    color: '#5c4632',
    roughness: 0.92,
  });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#ffdf92' });
  const rockBowlMat = new THREE.MeshStandardMaterial({
    map: pbr.graniteCliff.map,
    normalMap: pbr.graniteCliff.normalMap,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.02,
  });
  const turfMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.0,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#5ceaff',
    emissive: new THREE.Color('#1ac4f2'),
    emissiveIntensity: 2.0,
    roughness: 0.14,
    metalness: 0.12,
  });
  const waterfallTex = createWaterfallFoamTexture();
  const waterfallAlphaTex = createWaterfallAlphaMask();
  const mistTex = createSoftMistTexture();
  if (waterfallTex) this.extraTextures.push(waterfallTex);
  if (waterfallAlphaTex) this.extraTextures.push(waterfallAlphaTex);
  if (mistTex) this.extraTextures.push(mistTex);

  const waterfallMat = new THREE.MeshBasicMaterial({
    map: waterfallTex ?? undefined,
    alphaMap: waterfallAlphaTex ?? undefined,
    color: '#eaf9ff',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mistSpriteMat = new THREE.MeshBasicMaterial({
    map: mistTex ?? undefined,
    color: '#eef9ff',
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pennantColors = ['#f4e6d2', '#d95348', '#5496c4', '#e8b84b', '#76b56e', '#e592a6'];
  const pennantMats = pennantColors.map((hex) => new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }));

  this.extraMaterials.push(
    stoneMat, warmStoneMat, archDarkMat, slateRoofMat, terracottaMat, timberMat, ironMat,
    barkMat, winGlowMat, rockBowlMat, turfMat, crystalMat, waterfallMat, mistSpriteMat, ...pennantMats,
  );

  // 2a. Sculpted cohesive inverted-teardrop rock hull (stratified noise + vertex colors, zero floating cones!)
  const hullGeo = new THREE.SphereGeometry(18.0, 32, 18, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
  const hp = hullGeo.attributes.position;
  const hColors = new Float32Array(hp.count * 3);
  const cDark = new THREE.Color('#32413f');
  const cMid = new THREE.Color('#6f7868');
  const cMoss = new THREE.Color('#4d7d42');
  const tmpC = new THREE.Color();
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);
    const depth = THREE.MathUtils.clamp(-y / 18.0, 0, 1);
    const taper = Math.pow(1.0 - depth * 0.58, 0.85);
    const ledge = Math.sin(y * 0.95) * 0.55 + Math.cos(Math.atan2(z, x) * 7.0 + y * 0.35) * 0.85 * (1 - depth * 0.4);
    const crag = (Math.sin(x * 0.42 + z * 0.38) * 0.95 + Math.cos(z * 0.55 - y * 0.45) * 0.72) * (0.45 + depth * 0.55);
    const rScale = taper + (ledge + crag) * 0.045;
    x *= rScale;
    z *= rScale;
    y = y * 0.92 + Math.sin(x * 0.3) * 0.65 * depth;
    hp.setXYZ(i, x, y, z);

    if (depth < 0.22) tmpC.copy(cMoss).lerp(cMid, depth / 0.22);
    else tmpC.copy(cMid).lerp(cDark, (depth - 0.22) / 0.78);
    hColors[i * 3] = tmpC.r;
    hColors[i * 3 + 1] = tmpC.g;
    hColors[i * 3 + 2] = tmpC.b;
  }
  hullGeo.setAttribute('color', new THREE.BufferAttribute(hColors, 3));
  hullGeo.computeVertexNormals();
  const hullMesh = new THREE.Mesh(hullGeo, rockBowlMat);
  hullMesh.position.y = 0.2;
  laputa.add(hullMesh);

  // 6 embedded structural rock buttress ribs anchored tightly inside r <= 11.2
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.28;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 0.9, 10.5, 7), stoneMat);
    rib.position.set(Math.cos(a) * 8.4, -5.6, Math.sin(a) * 8.4);
    rib.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
    laputa.add(rib);
  }

  // Under-vault stone recess framing glowing Volucite crystal
  const vaultRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.52, 8, 16), stoneMat);
  vaultRing.rotation.x = Math.PI * 0.5;
  vaultRing.position.set(0, -13.0, 0);
  laputa.add(vaultRing);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), crystalMat);
  crystal.position.set(0, -13.6, 0);
  crystal.scale.set(0.85, 1.45, 0.85);
  laputa.add(crystal);

  // 12 organic tapering curved hanging aerial roots (createBranchTubeGeometry)
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + rand() * 0.35;
    const rad = 5.5 + rand() * 8.2;
    const x0 = Math.cos(ang) * rad;
    const z0 = Math.sin(ang) * rad;
    const len = 10 + rand() * 14;
    const rPts = [
      new THREE.Vector3(x0, -4.5, z0),
      new THREE.Vector3(x0 * 0.92 + (rand() - 0.5) * 2.2, -4.5 - len * 0.36, z0 * 0.92 + (rand() - 0.5) * 2.2),
      new THREE.Vector3(x0 * 0.80 + (rand() - 0.5) * 3.2, -4.5 - len * 0.72, z0 * 0.80 + (rand() - 0.5) * 3.2),
      new THREE.Vector3(x0 * 0.74 + (rand() - 0.5) * 3.6, -4.5 - len, z0 * 0.74 + (rand() - 0.5) * 3.6),
    ];
    const rootGeo = createBranchTubeGeometry(rPts, 0.42 + rand() * 0.16, 0.055, 6, 10, { seed: i * 17 + 3 });
    laputa.add(new THREE.Mesh(rootGeo, barkMat));
  }

  // 2b. Lower Grand Terrace Wall with 12 3D pilasters, dark arches & spillway notch
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 18.0, 3.8, 28), stoneMat);
  tier1.position.y = 1.6;
  laputa.add(tier1);
  const cornice1 = new THREE.Mesh(new THREE.CylinderGeometry(18.0, 17.6, 0.55, 28), warmStoneMat);
  cornice1.position.y = 3.55;
  laputa.add(cornice1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 1.1), warmStoneMat);
    pil.position.set(Math.cos(a) * 17.6, 1.6, Math.sin(a) * 17.6);
    pil.lookAt(0, 1.6, 0);
    laputa.add(pil);

    const aMid = a + Math.PI / 12;
    if (Math.sin(aMid) < 0.9 || Math.abs(Math.cos(aMid)) > 0.28) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 0.7), archDarkMat);
      arch.position.set(Math.cos(aMid) * 17.35, 1.25, Math.sin(aMid) * 17.35);
      arch.lookAt(0, 1.25, 0);
      laputa.add(arch);
    }
  }
  // Stone spillway apron at front (+Z) waterfall exit
  const spillway = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 2.8), warmStoneMat);
  spillway.position.set(1.6, 2.45, 17.3);
  laputa.add(spillway);

  // Sculpted mossy uneven terrace lawn (NOT a flat neon cylinder disc!)
  const makeMossTurf = (radius: number, yPos: number, seed: number): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(radius, radius + 0.25, 1.1, 24, 1);
    const posAttr = g.attributes.position;
    const cols = new Float32Array(posAttr.count * 3);
    const c1 = new THREE.Color('#2d6e35');
    const c2 = new THREE.Color('#4d9a38');
    const c3 = new THREE.Color('#70bc42');
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      if (py > 0) {
        const wave = Math.sin(px * 0.28 + seed) * 0.35 + Math.cos(pz * 0.32 - seed) * 0.28;
        posAttr.setY(i, py + wave + (1 - Math.hypot(px, pz) / (radius + 0.5)) * 0.55);
      }
      const f = THREE.MathUtils.clamp((Math.sin(px * 0.22 + pz * 0.25 + seed) * 0.5 + 0.5), 0, 1);
      tmpC.copy(c1).lerp(c2, f * 0.7).lerp(c3, f * f * 0.5);
      cols[i * 3] = tmpC.r;
      cols[i * 3 + 1] = tmpC.g;
      cols[i * 3 + 2] = tmpC.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, turfMat);
    m.position.y = yPos;
    return m;
  };
  laputa.add(makeMossTurf(17.1, 3.65, 1.3));

  // 2c. Middle Citadel Tier + Asymmetric Ghibli Skyline (Tower, Cottages, Ruined Dome Arches, Pennants)
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.8, 4.4, 24), stoneMat);
  tier2.position.y = 5.8;
  laputa.add(tier2);
  const cornice2 = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.3, 0.48, 24), warmStoneMat);
  cornice2.position.y = 8.05;
  laputa.add(cornice2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.6, 0.95), warmStoneMat);
    butt.position.set(Math.cos(a) * 12.4, 5.8, Math.sin(a) * 12.4);
    butt.lookAt(0, 5.8, 0);
    laputa.add(butt);
  }
  laputa.add(makeMossTurf(11.9, 8.2, 4.7));

  // Tall Observatory Spire / Bell Tower (left-rear, peeking above terrace rim & canopy)
  const spire = new THREE.Group();
  spire.position.set(-7.6, 8.5, 1.5);
  spire.rotation.y = 0.45;
  const sShaft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 12.6, 3.4), warmStoneMat);
  sShaft.position.y = 6.3;
  spire.add(sShaft);
  const sBalcony = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.36, 4.8), timberMat);
  sBalcony.position.y = 9.4;
  spire.add(sBalcony);
  for (const sx of [-2.25, 2.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 4.7), timberMat);
    rail.position.set(sx, 9.9, 0);
    spire.add(rail);
  }
  const wGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.45), winGlowMat);
  wGlow.position.set(0, 10.9, 1.73);
  spire.add(wGlow);
  const sRoof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 5.8, 4), slateRoofMat);
  sRoof.rotation.y = Math.PI * 0.25;
  sRoof.position.y = 15.4;
  spire.add(sRoof);
  const sFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 3.4, 6), ironMat);
  sFinial.position.y = 19.6;
  spire.add(sFinial);
  laputa.add(spire);

  // Two asymmetric Ghibli cottages flanking the terrace (inspired by User's Images 2 & 3)
  addGhibliCottage(laputa, [6.8, 8.4, 3.6], -0.48, 4.2, 3.2, 3.4, warmStoneMat, terracottaMat, timberMat, winGlowMat, stoneMat);
  addGhibliCottage(laputa, [-8.4, 3.9, 9.2], 0.52, 3.8, 2.8, 3.1, warmStoneMat, slateRoofMat, timberMat, winGlowMat, stoneMat);

  // Slender pennant mast with colorful cloth flags waving softly
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 9.4, 6), timberMat);
  mast.position.set(9.4, 12.6, 3.2);
  laputa.add(mast);
  const flagMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), pennantMats[i % pennantMats.length]);
    fl.position.set(10.15 + i * 0.08, 16.5 - i * 0.78, 3.2);
    laputa.add(fl);
    flagMeshes.push(fl);
  }

  // Ruined Rotunda Conservatory Arches framing the ancient tree (r = 7.6)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.24, 6, 16, Math.PI * 0.52), ironMat);
    rib.rotation.y = a;
    rib.position.y = 8.4;
    laputa.add(rib);
  }

  // 2d. Gnarled Ancient Tree + ~780 Alpha-Tested Botanical Leaf Cards (`pbr.leafAtlas`, ZERO icosahedrons!)
  const trunkPts = [
    new THREE.Vector3(0, 7.8, 0),
    new THREE.Vector3(-0.6, 12.2, 0.4),
    new THREE.Vector3(0.2, 16.5, -0.3),
    new THREE.Vector3(0.0, 20.2, 0.1),
  ];
  laputa.add(new THREE.Mesh(createBranchTubeGeometry(trunkPts, 2.35, 0.92, 9, 10, { buttressFluting: 0.22, seed: 42 }), barkMat));

  const leafAnchors: Array<{ x: number; y: number; z: number; r: number }> = [
    { x: 0, y: 21.6, z: 0, r: 5.6 },
    { x: -3.2, y: 20.4, z: 2.2, r: 4.5 },
    { x: 3.4, y: 20.6, z: -2.0, r: 4.5 },
  ];
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + 0.25;
    const reach = 7.4 + (b % 2) * 1.9;
    const bPts = [
      new THREE.Vector3(Math.cos(a) * 0.8, 13.8 + (b % 3) * 1.4, Math.sin(a) * 0.8),
      new THREE.Vector3(Math.cos(a) * reach * 0.55, 16.2 + (b % 2) * 1.6, Math.sin(a) * reach * 0.55),
      new THREE.Vector3(Math.cos(a) * reach, 17.8 + (b % 3) * 1.2, Math.sin(a) * reach),
    ];
    laputa.add(new THREE.Mesh(createBranchTubeGeometry(bPts, 0.72, 0.24, 6, 7, { seed: b * 11 + 5 }), barkMat));
    const tip = bPts[2];
    leafAnchors.push({ x: tip.x, y: tip.y + 0.6, z: tip.z, r: 4.4 });
  }

  const leafCount = 780;
  const leafCardGeo = this.createCrossedLeafCardGeometry(2.75);
  const { material: leafMat, depthMaterial: leafDepthMat } = this.createFoliageCardMaterial(
    pbr.leafAtlas,
    sunDir,
    0.55,
  );
  this.extraMaterials.push(leafMat, leafDepthMat);
  const leafMesh = new THREE.InstancedMesh(leafCardGeo, leafMat, leafCount);
  leafMesh.name = 'LaputaBotanicalFoliage';
  leafMesh.castShadow = false;
  leafMesh.receiveShadow = false;
  leafMesh.customDepthMaterial = leafDepthMat;

  const dummy = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const posV = new THREE.Vector3();
  const scV = new THREE.Vector3();
  const cShadow = new THREE.Color('#174a34');
  const cEmerald = new THREE.Color('#2b7a38');
  const cMeadow = new THREE.Color('#5cb036');
  const cSunlit = new THREE.Color('#9cd646');

  for (let i = 0; i < leafCount; i++) {
    let lx = 0; let ly = 0; let lz = 0; let s = 1; let lf = 0.5;
    if (i < 520) {
      // Spreading giant tree crown
      const anc = leafAnchors[i % leafAnchors.length];
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      const rr = anc.r * (0.35 + 0.65 * Math.cbrt(rand()));
      lx = anc.x + rr * Math.sin(ph) * Math.cos(th);
      ly = anc.y + rr * Math.cos(ph) * 0.66;
      lz = anc.z + rr * Math.sin(ph) * Math.sin(th);
      s = 0.85 + rand() * 0.72;
      lf = THREE.MathUtils.clamp((ly - 14.5) / 10.5 + (rand() - 0.5) * 0.16, 0, 1);
    } else if (i < 670) {
      // Lush terrace rim bushes softening the masonry wall edge
      const a = rand() * Math.PI * 2;
      const isUpper = i % 2 === 0;
      const r = (isUpper ? 11.4 : 16.5) + (rand() - 0.5) * 1.4;
      lx = Math.cos(a) * r;
      lz = Math.sin(a) * r;
      ly = (isUpper ? 8.9 : 4.2) + rand() * 1.4;
      s = 0.62 + rand() * 0.45;
      lf = 0.25 + rand() * 0.55;
    } else {
      // Trailing cliffside ivy draping over lower stone terrace wall
      const a = rand() * Math.PI * 2;
      const r = 17.85 + rand() * 0.45;
      lx = Math.cos(a) * r;
      lz = Math.sin(a) * r;
      ly = 3.4 - rand() * 4.8;
      s = 0.55 + rand() * 0.42;
      lf = 0.1 + rand() * 0.45;
    }
    posV.set(lx, ly, lz);
    euler.set((rand() - 0.5) * 1.1, rand() * Math.PI * 2, (rand() - 0.5) * 1.1);
    quat.setFromEuler(euler);
    scV.set(s, s * (0.9 + rand() * 0.22), s);
    dummy.compose(posV, quat, scV);
    leafMesh.setMatrixAt(i, dummy);

    if (lf < 0.35) tmpC.copy(cShadow).lerp(cEmerald, lf / 0.35);
    else if (lf < 0.72) tmpC.copy(cEmerald).lerp(cMeadow, (lf - 0.35) / 0.37);
    else tmpC.copy(cMeadow).lerp(cSunlit, (lf - 0.72) / 0.28);
    leafMesh.setColorAt(i, tmpC);
  }
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
  laputa.add(leafMesh);

  // 2e. Feathered dual-layer parabolic waterfall + billowing radial mist plume
  const buildFallSheet = (width: number, zOff: number, op: number): THREE.Mesh => {
    const fGeo = new THREE.PlaneGeometry(width, 34, 6, 18);
    const fp = fGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const fy = fp.getY(i);
      const t = (17 - fy) / 34;
      const flare = 0.78 + t * 0.95;
      fp.setX(i, fp.getX(i) * flare);
      fp.setZ(i, Math.pow(t, 0.75) * 3.4 + zOff);
    }
    fGeo.computeVertexNormals();
    const mat = op < 0.7 ? waterfallMat.clone() : waterfallMat;
    if (op < 0.7) {
      mat.opacity = op;
      this.extraMaterials.push(mat);
    }
    const m = new THREE.Mesh(fGeo, mat);
    m.position.set(1.6, -14.6, 17.5);
    return m;
  };
  laputa.add(buildFallSheet(4.8, 0.0, 0.78));
  laputa.add(buildFallSheet(6.0, 0.65, 0.42));

  const mistCards: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(14 + i * 2.5, 9 + i * 1.4), mistSpriteMat);
    card.position.set(1.6 + (i - 2.5) * 2.4, -29.5 - (i % 3) * 1.1, 20.6 + (i % 2) * 1.8);
    card.rotation.x = -0.14;
    laputa.add(card);
    mistCards.push(card);
  }
  root.add(laputa);

  // 3. Porco Rosso Inspired Crimson Seaplane (Savoia S.21)
  const plane = new THREE.Group();
  plane.name = 'GhibliRedSeaplane';
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#d9342b', roughness: 0.34, metalness: 0.18 });
  const creamStripeMat = new THREE.MeshStandardMaterial({ color: '#fff8e8', roughness: 0.42, metalness: 0.05 });
  const planeMetalMat = new THREE.MeshStandardMaterial({ color: '#2c343d', roughness: 0.36, metalness: 0.65 });
  const glassCanopyMat = new THREE.MeshStandardMaterial({ color: '#88d8f5', roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.72 });
  this.extraMaterials.push(crimsonMat, creamStripeMat, planeMetalMat, glassCanopyMat);

  const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 4.2, 6, 12), crimsonMat);
  fuse.rotation.x = Math.PI * 0.5;
  fuse.scale.set(0.95, 1.0, 1.08);
  plane.add(fuse);
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 1.65), crimsonMat);
  mainWing.position.set(0, 1.25, 0.2);
  plane.add(mainWing);
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 1.68), creamStripeMat);
    stripe.position.set(side * 3.4, 1.25, 0.2);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 6), planeMetalMat);
    strut.position.set(side * 1.15, 0.68, 0.2);
    strut.rotation.z = side * 0.22;
    const fStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6), planeMetalMat);
    fStrut.position.set(side * 3.2, 0.72, 0.2);
    const flt = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.25, 4, 8), crimsonMat);
    flt.rotation.x = Math.PI * 0.5;
    flt.position.set(side * 3.2, 0.22, 0.25);
    plane.add(stripe, strut, fStrut, flt);
  }
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.85), crimsonMat);
  tailH.position.set(0, 0.55, -2.5);
  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 1.05), creamStripeMat);
  tailV.position.set(0, 0.95, -2.55);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), glassCanopyMat);
  canopy.position.set(0, 0.68, -0.35);
  canopy.scale.set(0.9, 0.65, 1.2);
  const enginePod = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.15, 6, 10), planeMetalMat);
  enginePod.rotation.x = Math.PI * 0.5;
  enginePod.position.set(0, 1.72, 0.25);
  const propeller = new THREE.Group();
  propeller.position.set(0, 1.72, 1.18);
  propeller.add(
    new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.05), creamStripeMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 0.05), creamStripeMat),
  );
  plane.add(tailH, tailV, canopy, enginePod, propeller);
  plane.scale.setScalar(1.35);
  root.add(plane);

  this.scene.add(root);

  return (dt: number, elapsed: number) => {
    laputa.position.y = laputaBasePos.y + Math.sin(elapsed * 0.35) * 1.1;
    laputa.rotation.y = Math.sin(elapsed * 0.07) * 0.05;
    crystal.rotation.y += dt * 0.85;
    crystalMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.2) * 0.35;
    if (waterfallTex) waterfallTex.offset.y = (elapsed * 0.52) % 1;
    for (let i = 0; i < mistCards.length; i++) {
      const s = 0.92 + Math.sin(elapsed * 1.3 + i * 1.5) * 0.12;
      mistCards[i].scale.set(s, s * 0.95, 1);
    }
    for (let i = 0; i < flagMeshes.length; i++) {
      flagMeshes[i].rotation.y = Math.sin(elapsed * 3.4 + i * 0.65) * 0.26;
    }
    for (let i = 0; i < cloudMeshes.length; i++) {
      cloudMeshes[i].position.x = cloudSpecs[i].x + Math.sin(elapsed * 0.025 + i * 1.1) * cloudSpecs[i].driftAmp;
      cloudMaterials[i].uniforms.uTime.value = elapsed;
    }
    const ang = elapsed * 0.16;
    const px = 4.0 + Math.cos(ang) * 58.0;
    const pz = -82.0 + Math.sin(ang) * 26.0;
    const py = 27.5 + Math.sin(ang * 2.0) * 2.4;
    const nextAng = ang + 0.05;
    plane.position.set(px, py, pz);
    plane.lookAt(4.0 + Math.cos(nextAng) * 58.0, 27.5 + Math.sin(nextAng * 2.0) * 2.4, -82.0 + Math.sin(nextAng) * 26.0);
    plane.rotateZ(0.28);
    propeller.rotation.z += dt * 26.0;
  };
}
