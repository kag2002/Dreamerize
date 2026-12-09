import * as THREE from 'three';
import {
  WIND_CHIME_WATER_LEVEL,
  createWindChimeSkyMaterial,
  getWindChimeSanctuaryHeight
} from '../../../shaders/windChimeSanctuaryShader';
import {
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  createLotusFinialParts
} from '../../vietnam/vietnamGeometryHelpers';
import {
  WindChimeSanctuaryScene,
  mergeNormalizedParts
} from '../WindChimeSanctuaryScene';

export function buildSkyPmremEnvironment(this: WindChimeSanctuaryScene, renderer: THREE.WebGLRenderer): void {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const envGeo = new THREE.SphereGeometry(40, 24, 14);
      const envMat = createWindChimeSkyMaterial();
      envScene.add(new THREE.Mesh(envGeo, envMat));

      // Deep dark forest-green & rich warm earth lower hemisphere so curved brass/bronze
      // reflects dramatic dark-to-gold contrast instead of washed-out white sky
      const groundGeo = new THREE.SphereGeometry(37, 20, 10, 0, Math.PI * 2, Math.PI * 0.49, Math.PI * 0.51);
      const groundMat = new THREE.MeshBasicMaterial({ color: '#172919', side: THREE.BackSide });
      envScene.add(new THREE.Mesh(groundGeo, groundMat));

      // Horizon tree-silhouette dark green ring for crisp bronze/ceramic horizon reflections
      const horizonGeo = new THREE.CylinderGeometry(35, 35, 6.5, 24, 1, true);
      const horizonMat = new THREE.MeshBasicMaterial({ color: '#274427', side: THREE.BackSide });
      const horizonRing = new THREE.Mesh(horizonGeo, horizonMat);
      horizonRing.position.y = -1.2;
      envScene.add(horizonRing);

      // High-intensity HDR sun orb + warm sunlit bounce card for gleaming metallic highlights
      const sunProxyGeo = new THREE.SphereGeometry(3.6, 12, 8);
      const sunProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.8, 2.6) });
      const sunProxy = new THREE.Mesh(sunProxyGeo, sunProxyMat);
      sunProxy.position.set(16, 23, 18);
      envScene.add(sunProxy);

      const bounceGeo = new THREE.SphereGeometry(5.5, 10, 8);
      const bounceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.05, 0.55) });
      const bounceProxy = new THREE.Mesh(bounceGeo, bounceMat);
      bounceProxy.position.set(-14, 10, 16);
      envScene.add(bounceProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.03);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 1.05;
      envGeo.dispose();
      envMat.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      horizonGeo.dispose();
      horizonMat.dispose();
      sunProxyGeo.dispose();
      sunProxyMat.dispose();
      bounceGeo.dispose();
      bounceMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback
    }
  }

export function buildHorizonMountainRim(this: WindChimeSanctuaryScene): void {
    const rings = [
      { rInner: 890, rCrest: 1050, rOuter: 1240, yBase: -14, basePeak: 82, amp: 38, segs: 168, layer: 0.0, seed: 3.4 },
      { rInner: 1120, rCrest: 1320, rOuter: 1520, yBase: -18, basePeak: 118, amp: 46, segs: 168, layer: 0.34, seed: 2.7 },
      { rInner: 1430, rCrest: 1690, rOuter: 1880, yBase: -34, basePeak: 198, amp: 68, segs: 160, layer: 0.68, seed: 1.4 },
      { rInner: 1680, rCrest: 1980, rOuter: 2220, yBase: -58, basePeak: 295, amp: 86, segs: 144, layer: 1.0, seed: 4.1 },
    ];
    const parts: THREE.BufferGeometry[] = [];

    for (const ring of rings) {
      const cols = ring.segs + 1;
      const rows = 5; // inner-foot -> mid-slope -> peak-crest -> outer-slope -> deep-skirt
      const positions = new Float32Array(cols * rows * 3);
      const uvs = new Float32Array(cols * rows * 2);
      const indices: number[] = [];

      for (let i = 0; i < cols; i++) {
        const angle = ((i % ring.segs) / ring.segs) * Math.PI * 2;
        const r1 = Math.pow(Math.max(0, 1.0 - Math.abs(Math.sin(angle * 3.0 + ring.seed))), 1.45);
        const r2 = Math.pow(Math.max(0, 1.0 - Math.abs(Math.cos(angle * 7.0 - ring.seed * 1.3))), 1.5);
        const r3 = Math.sin(angle * 13.0 + ring.seed * 2.1) * 0.5 + 0.5;
        const peakY = ring.basePeak + (r1 * 0.52 + r2 * 0.30 + r3 * 0.18 - 0.30) * ring.amp;

        const profile: Array<[number, number, number]> = [
          [ring.rInner, ring.yBase, 0.0],
          [(ring.rInner + ring.rCrest) * 0.5, ring.yBase * 0.25 + peakY * 0.54, 0.48],
          [ring.rCrest, peakY, 1.0],
          [(ring.rCrest + ring.rOuter) * 0.5, peakY * 0.42, 0.42],
          [ring.rOuter, ring.yBase - 24, 0.0],
        ];

        for (let j = 0; j < rows; j++) {
          const [rad, yVal, vNorm] = profile[j];
          const idx = i * rows + j;
          positions[idx * 3] = Math.cos(angle) * rad;
          positions[idx * 3 + 1] = yVal;
          positions[idx * 3 + 2] = Math.sin(angle) * rad;
          uvs[idx * 2] = ring.layer;
          uvs[idx * 2 + 1] = vNorm;
        }
      }

      for (let i = 0; i < ring.segs; i++) {
        for (let j = 0; j < rows - 1; j++) {
          const a = i * rows + j;
          const b = (i + 1) * rows + j;
          const c = i * rows + (j + 1);
          const d = (i + 1) * rows + (j + 1);
          indices.push(a, b, c, b, d, c);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      parts.push(g);
    }

    const merged = mergeNormalizedParts(parts, true);
    this.horizonMountainMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: this.sunDirection.clone() },
        uFogColor: { value: new THREE.Color(this.currentConfig?.fog?.color ?? '#e0aca0') },
        uMood: { value: 1.0 },
        uNightAmount: { value: 0.0 },
        uDuskAmount: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vRidgeHeight;
        varying float vLayerDepth;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vLayerDepth = uv.x;
          vRidgeHeight = uv.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uMood;
        uniform float uNightAmount;
        uniform float uDuskAmount;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vRidgeHeight;
        varying float vLayerDepth;

        void main() {
          vec3 n = normalize(vWorldNormal);
          float ndl = max(dot(n, normalize(uSunDir)), 0.0);

          vec3 dayBase = mix(vec3(0.14, 0.28, 0.24), vec3(0.32, 0.46, 0.54), vLayerDepth);
          vec3 dayPeak = mix(vec3(0.24, 0.38, 0.36), vec3(0.52, 0.64, 0.72), vLayerDepth);
          vec3 duskBase = mix(vec3(0.14, 0.18, 0.19), vec3(0.26, 0.22, 0.34), vLayerDepth);
          vec3 duskPeak = mix(vec3(0.22, 0.24, 0.30), vec3(0.58, 0.40, 0.46), vLayerDepth);
          vec3 nightBase = vec3(0.04, 0.06, 0.13);
          vec3 nightPeak = vec3(0.09, 0.14, 0.25);

          vec3 baseCol = mix(dayBase, duskBase, uDuskAmount);
          baseCol = mix(baseCol, nightBase, uNightAmount);
          vec3 peakCol = mix(dayPeak, duskPeak, uDuskAmount);
          peakCol = mix(peakCol, nightPeak, uNightAmount);

          vec3 col = mix(baseCol, peakCol, smoothstep(0.15, 0.95, vRidgeHeight));
          vec3 sunTint = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.68, 0.46), uDuskAmount);
          sunTint = mix(sunTint, vec3(0.45, 0.62, 0.92), uNightAmount);
          col += sunTint * ndl * (0.24 - 0.14 * uNightAmount) * smoothstep(0.25, 0.95, vRidgeHeight);

          // Atmospheric valley mist fading gently at foothill bases while keeping upper ridge silhouettes crisp
          float valleyMist = (1.0 - smoothstep(0.0, 0.48, vRidgeHeight)) * 0.62 + vLayerDepth * 0.28;
          col = mix(col, uFogColor * 0.82, clamp(valleyMist, 0.0, 0.72));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });

    const rimMesh = new THREE.Mesh(merged, this.horizonMountainMaterial);
    rimMesh.name = 'WindChimeHorizonMountainRim';
    rimMesh.frustumCulled = false;
    this.scene.add(rimMesh);
  }

export function createSolidPagodaRoofGeometry(this: WindChimeSanctuaryScene, baseWidth: number, baseDepth: number, topWidth: number, topDepth: number, height: number, eaveFlare = 0.24, thickness = 0.22, segX = 8, segZ = 8): THREE.BufferGeometry {
    const effSide = Math.min(8, Math.max(2, Math.floor(segX)));
    const effRadial = Math.min(8, Math.max(2, Math.floor(segZ)));
    const dw = baseWidth - topWidth;
    const dd = baseDepth - topDepth;
    const tileRepeatX = Math.max(1.5, baseWidth / 2.2);
    const tileRepeatZ = Math.max(1.5, baseDepth / 2.2);
    const slopeRepeat = Math.max(1.2, Math.hypot(Math.max(baseWidth, baseDepth) * 0.5, height) / 2.0);

    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    const pushVert = (x: number, y: number, z: number, u: number, v: number): number => {
      const vi = pos.length / 3;
      pos.push(x, y, z);
      uv.push(u, v);
      return vi;
    };

    const evalPoint = (side: number, r: number, s: number): [number, number, number, number, number] => {
      const w = topWidth + dw * r;
      const d = topDepth + dd * r;
      let x = 0;
      let z = 0;
      let u = 0;
      if (side === 0) {
        x = s * w * 0.5;
        z = d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatX;
      } else if (side === 1) {
        x = w * 0.5;
        z = -s * d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatZ;
      } else if (side === 2) {
        x = -s * w * 0.5;
        z = -d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatX;
      } else {
        x = -w * 0.5;
        z = s * d * 0.5;
        u = (s * 0.5 + 0.5) * tileRepeatZ;
      }
      const concave = Math.pow(1.0 - r, 1.45);
      const cornerDiag = Math.abs(s);
      const upturn = eaveFlare * Math.pow(r, 2.4) * (0.35 + 1.45 * cornerDiag);
      const y = concave * height + upturn;
      const v = r * slopeRepeat;
      return [x, y, z, u, v];
    };

    const cols = effSide + 1;
    const rows = effRadial + 1;

    for (let side = 0; side < 4; side++) {
      const topBase = pos.length / 3;
      for (let ir = 0; ir <= effRadial; ir++) {
        const r = ir / effRadial;
        for (let is = 0; is <= effSide; is++) {
          const s = (is / effSide) * 2 - 1;
          const [x, y, z, u, v] = evalPoint(side, r, s);
          pushVert(x, y, z, u, v);
        }
      }

      const botBase = pos.length / 3;
      for (let ir = 0; ir <= effRadial; ir++) {
        const r = ir / effRadial;
        for (let is = 0; is <= effSide; is++) {
          const s = (is / effSide) * 2 - 1;
          const [x, y, z, u, v] = evalPoint(side, r, s);
          pushVert(x, y - thickness, z, u, v);
        }
      }

      for (let ir = 0; ir < effRadial; ir++) {
        for (let is = 0; is < effSide; is++) {
          const a = topBase + ir * cols + is;
          const b = topBase + (ir + 1) * cols + is;
          const c = topBase + (ir + 1) * cols + (is + 1);
          const d = topBase + ir * cols + (is + 1);
          idx.push(a, b, c, a, c, d);

          const ba = botBase + ir * cols + is;
          const bb = botBase + (ir + 1) * cols + is;
          const bc = botBase + (ir + 1) * cols + (is + 1);
          const bd = botBase + ir * cols + (is + 1);
          idx.push(ba, bc, bb, ba, bd, bc);
        }
      }

      // Outer eave fascia rim along r = 1
      const eaveRow = (rows - 1) * cols;
      for (let is = 0; is < effSide; is++) {
        const t0 = topBase + eaveRow + is;
        const t1 = topBase + eaveRow + is + 1;
        const b0 = botBase + eaveRow + is;
        const b1 = botBase + eaveRow + is + 1;
        idx.push(t0, b0, t1, t1, b0, b1);
      }
    }

    // Flat top ridge cap when topWidth & topDepth are non-zero
    if (topWidth > 0.001 && topDepth > 0.001) {
      const hw = topWidth * 0.5;
      const hd = topDepth * 0.5;
      const c0 = pushVert(-hw, height, -hd, 0, 0);
      const c1 = pushVert(-hw, height, hd, 0, 1);
      const c2 = pushVert(hw, height, hd, 1, 1);
      const c3 = pushVert(hw, height, -hd, 1, 0);
      idx.push(c0, c1, c2, c0, c2, c3);
    }

    const solid = new THREE.BufferGeometry();
    solid.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    solid.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    solid.setIndex(idx);
    solid.computeVertexNormals();
    return solid;
  }

export function createFurinBellGeometry(this: WindChimeSanctuaryScene, variant: 'dome' | 'ribbed' | 'pinecone' | 'cone' | 'bowl' = 'dome'): THREE.BufferGeometry {
    let profile: THREE.Vector2[];
    if (variant === 'cone') {
      profile = [
        new THREE.Vector2(0.012, 0.055),
        new THREE.Vector2(0.048, 0.015),
        new THREE.Vector2(0.095, -0.065),
        new THREE.Vector2(0.148, -0.155),
        new THREE.Vector2(0.165, -0.18),
        new THREE.Vector2(0.14, -0.18),
      ];
    } else if (variant === 'pinecone') {
      profile = [
        new THREE.Vector2(0.015, 0.06),
        new THREE.Vector2(0.088, 0.025),
        new THREE.Vector2(0.138, -0.03),
        new THREE.Vector2(0.148, -0.09),
        new THREE.Vector2(0.158, -0.145),
        new THREE.Vector2(0.138, -0.168),
        new THREE.Vector2(0.115, -0.168),
      ];
    } else if (variant === 'bowl') {
      profile = [
        new THREE.Vector2(0.015, 0.055),
        new THREE.Vector2(0.125, 0.042),
        new THREE.Vector2(0.175, -0.02),
        new THREE.Vector2(0.178, -0.085),
        new THREE.Vector2(0.162, -0.125),
        new THREE.Vector2(0.138, -0.125),
      ];
    } else {
      profile = [
        new THREE.Vector2(0.015, 0.052),
        new THREE.Vector2(0.098, 0.032),
        new THREE.Vector2(0.15, -0.028),
        new THREE.Vector2(0.165, -0.095),
        new THREE.Vector2(0.175, -0.148),
        new THREE.Vector2(0.15, -0.15),
      ];
    }
    const bell = new THREE.LatheGeometry(profile, 32);
    // Physical 3D cast-iron relief (vertical ribs, pinecone matsukasa diamond embossing, scalloped petal rim)
    if (variant === 'ribbed' || variant === 'pinecone' || variant === 'bowl') {
      const pos = bell.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const rad = Math.hypot(vx, vz);
        if (rad < 0.025) continue;
        const theta = Math.atan2(vz, vx);
        let radDelta = 0;
        if (variant === 'ribbed') {
          radDelta = Math.cos(theta * 18.0) * 0.0085 * Math.min(1, (0.04 - vy) / 0.12);
          if (vy < -0.10) {
            pos.setY(i, vy + Math.abs(Math.sin(theta * 3.0)) * 0.024);
          }
        } else if (variant === 'pinecone') {
          radDelta = Math.cos(theta * 14.0) * Math.sin(vy * 90.0) * 0.011;
        } else if (variant === 'bowl') {
          radDelta = Math.cos(theta * 16.0) * 0.0045;
          if (vy < -0.075) {
            pos.setY(i, vy + Math.abs(Math.sin(theta * 4.0)) * 0.028);
          }
        }
        const scaleR = (rad + radDelta) / rad;
        pos.setX(i, vx * scaleR);
        pos.setZ(i, vz * scaleR);
      }
      bell.computeVertexNormals();
    }
    const loop = new THREE.TorusGeometry(0.022, 0.006, 6, 12);
    loop.translate(0, 0.066, 0);
    const clapper = new THREE.TorusGeometry(0.036, 0.01, 6, 12);
    clapper.rotateY(Math.PI / 2);
    clapper.translate(0, -0.175, 0);
    return mergeNormalizedParts([bell, loop, clapper], true);
  }

export function buildHeroBronzeDragonChimeGroup(this: WindChimeSanctuaryScene, scale = 1.0): THREE.Group {
    const tex = this.texPack!;
    const chime = new THREE.Group();

    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: '#2c2116',
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.032,
      metalness: 0.78,
      roughness: 0.28,
      envMapIntensity: 1.2,
    });
    const goldenRoofMat = new THREE.MeshStandardMaterial({
      color: '#ebd078',
      map: tex.bronzePagoda.map,
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.012,
      roughnessMap: tex.bronzePagoda.roughnessMap,
      metalness: 0.78,
      roughness: 0.22,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide,
    });
    const brassBellMat = new THREE.MeshStandardMaterial({
      color: '#f2ce68',
      bumpMap: tex.bronzePagoda.bumpMap,
      bumpScale: 0.006,
      metalness: 0.85,
      roughness: 0.16,
      envMapIntensity: 1.55,
    });
    const amberOrbMat = new THREE.MeshStandardMaterial({
      map: tex.marbledAmberOrb,
      emissive: '#6e2c06',
      emissiveMap: tex.marbledAmberOrb,
      emissiveIntensity: 0.28,
      roughness: 0.06,
      metalness: 0.06,
    });
    const onyxMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.12,
      metalness: 0.18,
    });

    // 1. Sculpted 3D Coiled, Scaled & Horned Antique-Bronze Dragon Crest (Ref Image 2)
    const dragonGroup = new THREE.Group();
    const dragonSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.20, 0.45, 0),
      new THREE.Vector3(-0.12, 0.56, 0.02),
      new THREE.Vector3(-0.02, 0.43, 0),
      new THREE.Vector3(0.08, 0.39, 0),
      new THREE.Vector3(0.18, 0.47, 0),
      new THREE.Vector3(0.24, 0.60, 0),
    ]);
    dragonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(dragonSpine, 28, 0.044, 12, false), darkBronzeMat));
    // Crisp sculpted dorsal crest spines along the S-body
    for (let s = 1; s <= 15; s++) {
      const t = s / 16;
      const pt = dragonSpine.getPoint(t);
      const scaleFin = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.056, 4), darkBronzeMat);
      scaleFin.position.set(pt.x, pt.y + 0.046, pt.z);
      scaleFin.rotation.z = -0.22;
      dragonGroup.add(scaleFin);
    }
    // Open-jaw dragon head, brow ridges, nostrils, whiskers & twin swept horns
    const dragonHead = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), darkBronzeMat);
    dragonHead.scale.set(1.35, 0.92, 0.88);
    dragonHead.position.set(-0.23, 0.48, 0);
    dragonGroup.add(dragonHead);
    const upperSnout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.11, 8), darkBronzeMat);
    upperSnout.rotation.z = Math.PI / 2 + 0.18;
    upperSnout.position.set(-0.29, 0.49, 0);
    dragonGroup.add(upperSnout);
    const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.028, 0.095, 7), darkBronzeMat);
    lowerJaw.rotation.z = Math.PI / 2 - 0.25;
    lowerJaw.position.set(-0.28, 0.43, 0);
    dragonGroup.add(lowerJaw);
    for (const sz of [-0.026, 0.026]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.105, 6), darkBronzeMat);
      horn.rotation.z = -0.58;
      horn.rotation.x = sz > 0 ? 0.18 : -0.18;
      horn.position.set(-0.19, 0.56, sz);
      dragonGroup.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), brassBellMat);
      eye.position.set(-0.255, 0.50, sz * 1.15);
      dragonGroup.add(eye);
    }
    // 4 bent clawed legs gripping canopy collar
    for (const lx of [-0.11, 0.11]) {
      for (const lz of [-0.028, 0.028]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.125, 6), darkBronzeMat);
        leg.position.set(lx, 0.37, lz);
        leg.rotation.z = lx < 0 ? 0.16 : -0.16;
        dragonGroup.add(leg);
      }
    }
    // Multi-plume fanned dragon tail (matching Ref Image 2 carved tail plumes)
    for (let f = -2; f <= 2; f++) {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.115, 5), darkBronzeMat);
      plume.position.set(0.24 + f * 0.016, 0.62 - Math.abs(f) * 0.01, f * 0.012);
      plume.rotation.z = -0.45 + f * 0.16;
      dragonGroup.add(plume);
    }
    const topLoop = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 16), darkBronzeMat);
    topLoop.position.set(-0.02, 0.61, 0);
    dragonGroup.add(topLoop);
    chime.add(dragonGroup);

    // 2. Solid 4-Sided Curved Antique-Brass Pagoda Canopy with embossed tile ribs (zero clumsy sticks!)
    const pagodaGeo = this.createSolidPagodaRoofGeometry(0.76, 0.76, 0.08, 0.08, 0.35, 0.11, 0.042, 8, 8);
    const pagodaCanopy = new THREE.Mesh(pagodaGeo, goldenRoofMat);
    pagodaCanopy.position.set(0, 0.02, 0);
    chime.add(pagodaCanopy);

    // Top bead collar uniting dragon & roof apex
    const collar = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), brassBellMat);
    collar.position.set(0, 0.34, 0);
    chime.add(collar);

    // 3. Central Hanging Marbled Amber Glass Orb + Black Onyx Bead + Brass Wind-Leaf Finial
    const centerCord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), onyxMat);
    centerCord.position.set(0, -0.32, 0);
    chime.add(centerCord);

    const amberOrb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 16), amberOrbMat);
    amberOrb.position.set(0, -0.27, 0);
    chime.add(amberOrb);

    const onyxBead = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), onyxMat);
    onyxBead.position.set(0, -0.49, 0);
    chime.add(onyxBead);

    // 4. Three Gleaming Brushed-Brass Dome Bells suspended beneath upturned pagoda corners
    const bellGeo = this.createFurinBellGeometry('dome');
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.35;
      const r = 0.26;
      const bellY = -0.26 - (k === 1 ? 0.09 : 0);
      const bx = Math.cos(ang) * r;
      const bz = Math.sin(ang) * r;

      const wireH = 0.28 + (k === 1 ? 0.09 : 0);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, wireH, 6), brassBellMat);
      wire.position.set(bx, 0.03 - wireH * 0.5, bz);
      chime.add(wire);

      const capBead = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), brassBellMat);
      capBead.position.set(bx, bellY + 0.075, bz);
      chime.add(capBead);

      const bell = new THREE.Mesh(bellGeo, brassBellMat);
      bell.position.set(bx, bellY, bz);
      bell.scale.setScalar(0.95);
      chime.add(bell);
    }

    chime.scale.setScalar(scale);
    return chime;
  }

export function createBambooTubularChimeGeometry(this: WindChimeSanctuaryScene): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    // Curved arched charred-bamboo node crown with center node swell (Ref Image 3)
    const crownCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.11, 0),
      new THREE.Vector3(-0.10, 0.17, 0),
      new THREE.Vector3(0.0, 0.18, 0),
      new THREE.Vector3(0.10, 0.17, 0),
      new THREE.Vector3(0.24, 0.11, 0),
    ]);
    parts.push(new THREE.TubeGeometry(crownCurve, 16, 0.042, 10, false));
    const centerNode = new THREE.TorusGeometry(0.044, 0.008, 6, 12);
    centerNode.rotateY(Math.PI / 2);
    centerNode.translate(0, 0.18, 0);
    parts.push(centerNode);

    // Sleek braided V-cord meeting apex ring
    for (const sx of [-0.14, 0.14]) {
      const vCord = new THREE.CylinderGeometry(0.0035, 0.0035, 0.25, 5);
      vCord.rotateZ(sx > 0 ? 0.54 : -0.54);
      vCord.translate(sx * 0.5, 0.25, 0);
      parts.push(vCord);
    }

    // Twin sleek dark-stained wooden separator rings holding the 6 bamboo tubes tightly (Ref Image 3)
    for (const barY of [-0.03, -0.34]) {
      const collarRing = new THREE.TorusGeometry(0.095, 0.011, 7, 18);
      collarRing.rotateX(Math.PI / 2);
      collarRing.translate(0, barY, 0);
      parts.push(collarRing);
    }

    // 6 slender hollow open-ended stepped roasted bamboo pipes (tight radius 0.088)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.25;
      const rx = Math.cos(a) * 0.088;
      const rz = Math.sin(a) * 0.088;
      const pipeLen = 0.50 + (k % 3) * 0.10 + (k >= 3 ? 0.05 : 0);
      const outerPipe = new THREE.CylinderGeometry(0.02, 0.021, pipeLen, 10, 1, true);
      outerPipe.translate(rx, 0.09 - pipeLen * 0.5, rz);
      parts.push(outerPipe);
      const collarRing = new THREE.TorusGeometry(0.0195, 0.003, 5, 10);
      collarRing.rotateX(Math.PI / 2);
      collarRing.translate(rx, 0.09 - pipeLen, rz);
      parts.push(collarRing);
    }

    const cord = new THREE.CylinderGeometry(0.004, 0.004, 0.84, 5);
    cord.translate(0, -0.25, 0);
    parts.push(cord);

    const strikerDisc = new THREE.CylinderGeometry(0.068, 0.068, 0.018, 12);
    strikerDisc.translate(0, -0.26, 0);
    parts.push(strikerDisc);

    // Tapered wooden wind catcher sail
    const clapper = new THREE.CylinderGeometry(0.014, 0.038, 0.24, 8);
    clapper.translate(0, -0.76, 0);
    parts.push(clapper);

    return mergeNormalizedParts(parts, true);
  }

export function buildCentralWindChimePlaza(this: WindChimeSanctuaryScene, stonePbr: PbrTextureSet, roofPbr: PbrTextureSet, _barkPbr: PbrTextureSet, timberPbr: PbrTextureSet): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'CentralWindChimePlaza';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#d4cec2',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.84,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#805336',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      roughness: 0.72,
    });
    const vermilionMat = new THREE.MeshStandardMaterial({
      color: '#a82c20',
      normalMap: timberPbr.normalMap,
      roughness: 0.52,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: '#344154',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ebc258',
      metalness: 0.88,
      roughness: 0.2,
    });

    // 1. Octagonal Meditation Pavilion on scenic east lakeside terrace (56, 16), keeping center vista & frame edges 100% unobstructed!
    const pavY = Math.max(WIND_CHIME_WATER_LEVEL + 0.55, getWindChimeSanctuaryHeight(56, 16));
    const pav = new THREE.Group();
    pav.position.set(56, pavY, 16);

    const baseDeck = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.9, 8), stoneMat);
    baseDeck.position.y = 0.45;
    pav.add(baseDeck);

    const floorTimber = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, 0.28, 8), woodMat);
    floorTimber.position.y = 1.02;
    pav.add(floorTimber);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 4.8, 12), vermilionMat);
      col.position.set(Math.cos(a) * 6.4, 3.4, Math.sin(a) * 6.4);
      pav.add(col);
    }

    const pavRoof1 = new THREE.Mesh(
      this.createSolidPagodaRoofGeometry(16.8, 16.8, 6.2, 6.2, 2.3, 0.55, 0.26, 6, 6),
      darkRoofMat,
    );
    pavRoof1.position.y = 5.4;
    pav.add(pavRoof1);

    const pavRoof2 = new THREE.Mesh(
      this.createSolidPagodaRoofGeometry(11.4, 11.4, 0.6, 0.6, 2.2, 0.45, 0.24, 6, 6),
      darkRoofMat,
    );
    pavRoof2.position.y = 7.4;
    pav.add(pavRoof2);

    const finialParts = createLotusFinialParts(0, 9.5, 0, 1.35);
    pav.add(new THREE.Mesh(mergeNormalizedParts(finialParts, true), goldMat));
    group.add(pav);

    // 2. Plaza Wind Chime Archways framing lakeside terraces (clear of Furin Komichi x=0, z=+32..+116 & Mirror Koi Pond)
    const archCoords: Array<[number, number, number]> = [
      [-48, 18, Math.PI / 4],
      [48, -18, -Math.PI / 2],
      [-48, -62, -Math.PI / 4],
      [48, -62, Math.PI / 4],
      [-76, -40, Math.PI / 2],
      [76, -40, Math.PI / 2],
      [-32, 34, 0.35],
      [32, 34, -0.35],
    ];

    const archMatrices: THREE.Matrix4[] = [];
    const furinBellMatrices: THREE.Matrix4[] = [];
    const furinColors: THREE.Color[] = [];
    const furinPalette = [
      new THREE.Color('#f4d03f'),
      new THREE.Color('#6f3a20'),
      new THREE.Color('#1f7a4c'),
      new THREE.Color('#4f2d1f'),
      new THREE.Color('#3b7a9e'),
      new THREE.Color('#1d2e4c'),
    ];

    const archPillarL = new THREE.CylinderGeometry(0.28, 0.34, 5.4, 10);
    archPillarL.translate(-4.6, 2.7, 0);
    const archPillarR = new THREE.CylinderGeometry(0.28, 0.34, 5.4, 10);
    archPillarR.translate(4.6, 2.7, 0);
    const archBeamTop = new THREE.BoxGeometry(11.6, 0.44, 0.48);
    archBeamTop.translate(0, 5.35, 0);
    const archBeamLow = new THREE.BoxGeometry(10.0, 0.24, 0.28);
    archBeamLow.translate(0, 4.45, 0);
    const archGeo = mergeNormalizedParts([archPillarL, archPillarR, archBeamTop, archBeamLow], true);

    const archPlinthParts: THREE.BufferGeometry[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < archCoords.length; i++) {
      const [ax, az, rotY] = archCoords[i];
      const ay = getWindChimeSanctuaryHeight(ax, az);
      dummy.position.set(ax, ay, az);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archMatrices.push(dummy.matrix.clone());

      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      for (const pxOff of [-4.6, 4.6]) {
        const plinth = new THREE.CylinderGeometry(0.46, 0.56, 0.56, 8);
        plinth.translate(ax + pxOff * cosR, ay + 0.28, az - pxOff * sinR);
        archPlinthParts.push(plinth);
      }

      for (let c = 0; c < 9; c++) {
        const localX = -3.8 + c * 0.95;
        dummy.position.set(ax + localX * cosR, ay + 4.18, az - localX * sinR);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.setScalar(1.38);
        dummy.updateMatrix();
        furinBellMatrices.push(dummy.matrix.clone());
        furinColors.push(furinPalette[(i + c) % furinPalette.length]);
      }
    }

    const archPlinthMesh = new THREE.Mesh(mergeNormalizedParts(archPlinthParts, true), stoneMat);
    archPlinthMesh.name = 'PlazaArchStonePlinths';
    group.add(archPlinthMesh);

    const archInst = new THREE.InstancedMesh(archGeo, vermilionMat, archMatrices.length);
    archInst.name = 'PlazaWindChimeArches';
    for (let i = 0; i < archMatrices.length; i++) archInst.setMatrixAt(i, archMatrices[i]);
    archInst.instanceMatrix.needsUpdate = true;
    group.add(archInst);

    const furinBellMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      bumpMap: tex.furinIron.bumpMap,
      bumpScale: 0.02,
      roughnessMap: tex.furinIron.roughnessMap,
      metalness: 0.58,
      roughness: 0.4,
    });
    const furinBellInst = new THREE.InstancedMesh(
      this.createFurinBellGeometry('ribbed'),
      furinBellMat,
      furinBellMatrices.length,
    );
    furinBellInst.name = 'CentralFurinChimeBells';
    for (let i = 0; i < furinBellMatrices.length; i++) {
      furinBellInst.setMatrixAt(i, furinBellMatrices[i]);
      furinBellInst.setColorAt(i, furinColors[i]);
    }
    furinBellInst.instanceMatrix.needsUpdate = true;
    if (furinBellInst.instanceColor) furinBellInst.instanceColor.needsUpdate = true;
    group.add(furinBellInst);

    const furinRibbonMat = new THREE.MeshStandardMaterial({
      map: tex.tanzakuPink,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const furinRibbonInst = new THREE.InstancedMesh(
      this.createFurinRibbonGeometry(),
      furinRibbonMat,
      furinBellMatrices.length,
    );
    furinRibbonInst.name = 'CentralFurinTanzakuRibbons';
    for (let i = 0; i < furinBellMatrices.length; i++) {
      furinRibbonInst.setMatrixAt(i, furinBellMatrices[i]);
      furinRibbonInst.setColorAt(i, furinColors[i].clone().lerp(new THREE.Color('#ffffff'), 0.65));
    }
    furinRibbonInst.instanceMatrix.needsUpdate = true;
    if (furinRibbonInst.instanceColor) furinRibbonInst.instanceColor.needsUpdate = true;
    group.add(furinRibbonInst);

    this.registerChimeSway(furinBellInst, furinBellMatrices, 0.08, 0.2, 0, 0);
    this.registerChimeSway(furinRibbonInst, furinBellMatrices, 0.22, 0.2, 0, 0);

    this.scene.add(group);
  }
