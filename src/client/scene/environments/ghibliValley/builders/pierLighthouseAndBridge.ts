import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createGhibliHillsideBrookMaterial,
  createGhibliHotSpringSteamMaterial,
  createGhibliLighthouseBeamMaterial,
  getCoastlineZ,
  getGhibliRillCenterX,
  getGhibliRoadCenterX,
  getGhibliValleyHeight,
  GHIBLI_SEA_LEVEL
} from '../../../shaders/ghibliValleyShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  createSculptedGraniteBoulderGeometry,
  GhibliValleyScene,
  mulberry32,
  PbrSceneAssets,
  prepareForMerge,
  scaleGeometryUvs
} from '../GhibliValleyScene';

export function buildCoastalPierAndUpperMilestone(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const group = new THREE.Group();
    group.name = 'CoastalPierAndUpperMilestone';

    const woodParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const ironParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    const pushBox = (
      arr: THREE.BufferGeometry[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      ry = 0,
      rx = 0,
      rz = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      scaleGeometryUvs(g, Math.max(0.3, Math.max(w, d) * 0.4), Math.max(0.25, h * 0.4));
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(prepareForMerge(g));
      g.dispose();
    };

    const pushCyl = (
      arr: THREE.BufferGeometry[],
      rTop: number,
      rBot: number,
      h: number,
      segs: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
      if (rx !== 0) g.rotateX(rx);
      if (ry !== 0) g.rotateY(ry);
      if (rz !== 0) g.rotateZ(rz);
      g.translate(x, y, z);
      arr.push(prepareForMerge(g));
      g.dispose();
    };

    // 1. Coastal Timber Pier extending north from the seawall at x = 24.0
    const pierX = 24.0;
    const pierStartZ = getCoastlineZ(pierX) + 0.6;
    const pierLen = 13.8;
    const pierW = 3.4;
    const pierDeckY = GHIBLI_SEA_LEVEL + 1.05;
    const pierEndZ = pierStartZ - pierLen;

    // Stone abutment steps connecting seawall promenade down to the timber pier
    const shoreY = getGhibliValleyHeight(pierX, pierStartZ + 1.2);
    pushBox(stoneParts, pierW + 0.7, Math.max(1.2, shoreY - (GHIBLI_SEA_LEVEL - 1.2)), 2.2, pierX, (shoreY + GHIBLI_SEA_LEVEL - 1.2) * 0.5, pierStartZ + 0.5);

    // Timber stringers, weathered deck planks & pilings
    pushBox(woodParts, 0.22, 0.24, pierLen, pierX - pierW * 0.42, pierDeckY - 0.16, (pierStartZ + pierEndZ) * 0.5);
    pushBox(woodParts, 0.22, 0.24, pierLen, pierX + pierW * 0.42, pierDeckY - 0.16, (pierStartZ + pierEndZ) * 0.5);
    const plankCount = 26;
    for (let p = 0; p < plankCount; p++) {
      const pz = pierStartZ - (p + 0.5) * (pierLen / plankCount);
      pushBox(woodParts, pierW, 0.09, 0.44, pierX, pierDeckY, pz);
    }
    for (let b = 0; b <= 4; b++) {
      const bz = pierStartZ - 1.2 - b * 3.0;
      for (const side of [-1, 1]) {
        const px = pierX + side * (pierW * 0.46);
        const isEndPost = b === 4;
        const postH = isEndPost ? 3.55 : 2.95;
        pushCyl(woodParts, 0.14, 0.16, postH, 8, px, pierDeckY - 0.55 + (isEndPost ? 0.35 : 0.0), bz);
        // Iron mooring ring / bollard cap
        pushCyl(ironParts, 0.16, 0.16, 0.08, 8, px, pierDeckY + (isEndPost ? 1.56 : 0.94), bz);
      }
    }

    // Hanging warm harbor lantern on the outer east pier post + wooden fish crates & barrel
    const lanX = pierX + pierW * 0.46;
    const lanZ = pierEndZ + 0.6;
    pushBox(ironParts, 0.07, 0.07, 0.68, lanX, pierDeckY + 2.38, lanZ - 0.25);
    pushCyl(woodParts, 0.13, 0.15, 2.55, 8, lanX, pierDeckY + 1.15, lanZ);
    pushBox(ironParts, 0.30, 0.08, 0.30, lanX, pierDeckY + 2.24, lanZ - 0.54);
    pushBox(glowParts, 0.20, 0.26, 0.20, lanX, pierDeckY + 2.06, lanZ - 0.54);
    pushBox(woodParts, 0.72, 0.52, 0.54, pierX - 0.95, pierDeckY + 0.30, pierEndZ + 2.4, 0.18);
    pushBox(woodParts, 0.56, 0.44, 0.48, pierX - 0.85, pierDeckY + 0.78, pierEndZ + 2.32, -0.24);
    pushCyl(woodParts, 0.30, 0.28, 0.74, 10, pierX - 1.12, pierDeckY + 0.41, pierEndZ + 1.55);

    // Moored wooden coastal skiff gently floating beside the west side of the pier
    const skX = pierX - pierW * 0.5 - 1.45;
    const skZ = pierEndZ + 3.4;
    const skY = GHIBLI_SEA_LEVEL + 0.10;
    pushBox(woodParts, 1.18, 0.08, 3.3, skX, skY, skZ, 0.12);
    pushBox(woodParts, 0.09, 0.44, 3.45, skX - 0.62, skY + 0.22, skZ, 0.12, 0, 0.22);
    pushBox(woodParts, 0.09, 0.44, 3.45, skX + 0.62, skY + 0.22, skZ, 0.12, 0, -0.22);
    pushBox(woodParts, 1.10, 0.42, 0.10, skX, skY + 0.22, skZ - 1.65, 0.12, 0.25, 0);
    pushBox(woodParts, 0.88, 0.44, 0.10, skX, skY + 0.22, skZ + 1.65, 0.12, -0.28, 0);
    pushBox(woodParts, 1.14, 0.07, 0.30, skX, skY + 0.32, skZ, 0.12);

    // 2. Upper Hillside Road Stone Milestone Archway cleanly terminating the cobblestone road at z = 96.0
    const archZ = 96.0;
    const archX = getGhibliRoadCenterX(archZ);
    const archY = getGhibliValleyHeight(archX, archZ);
    this.exclusionCircles.push({ x: archX, z: archZ, r: 4.5 });
    for (const side of [-1, 1]) {
      const px = archX + side * 2.45;
      pushBox(stoneParts, 0.92, 0.45, 0.92, px, archY + 0.16, archZ);
      pushBox(stoneParts, 0.68, 3.25, 0.68, px, archY + 1.95, archZ);
      pushBox(stoneParts, 0.84, 0.24, 0.84, px, archY + 3.68, archZ);
    }
    pushBox(woodParts, 6.2, 0.34, 0.42, archX, archY + 3.96, archZ);
    pushBox(woodParts, 5.4, 0.22, 0.26, archX, archY + 3.32, archZ);
    // Warm hanging trail lantern under the stone archway
    pushBox(ironParts, 0.05, 0.46, 0.05, archX, archY + 3.04, archZ);
    pushBox(glowParts, 0.24, 0.30, 0.24, archX, archY + 2.74, archZ);
    // Carved roadside stone milestone beside the archway
    const msX = archX + 3.55;
    const msY = getGhibliValleyHeight(msX, archZ - 1.6);
    pushBox(stoneParts, 0.46, 1.18, 0.32, msX, msY + 0.54, archZ - 1.6, -0.28);

    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap
      }),
      { macroScale: 0.24, mossHeight: GHIBLI_SEA_LEVEL + 1.4, mossColor: '#365826', dampRoughness: 0.28, dirtTint: '#3d362c' }
    );
    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap
      }),
      { macroScale: 0.28, mossHeight: GHIBLI_SEA_LEVEL + 0.9, mossColor: '#3a5926', dampRoughness: 0.34, dirtTint: '#3a2a1d' }
    );
    const ironMat = new THREE.MeshStandardMaterial({ color: '#2b343e', roughness: 0.46, metalness: 0.58 });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6a0') });

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attach(stoneParts, stoneMat, 'PierAndMilestoneStone');
    attach(woodParts, woodMat, 'PierAndMilestoneTimber');
    attach(ironParts, ironMat, 'PierAndMilestoneIron');
    attach(glowParts, glowMat, 'PierAndMilestoneLanternGlow', false);

    // 3. Animated Harbor Pier & Moored Skiff Wave Foam Collar (1 draw call)
    this.pierFoamMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d = length(p);
          float ring1 = sin(d * 18.0 - uTime * 2.6 + p.x * 3.0) * 0.5 + 0.5;
          float ring2 = cos(d * 11.0 - uTime * 1.9 - p.y * 4.0) * 0.5 + 0.5;
          float edgeMask = (1.0 - smoothstep(0.42, 1.0, d)) * smoothstep(0.14, 0.36, d);
          float foam = smoothstep(0.45, 0.88, ring1 * 0.62 + ring2 * 0.38) * edgeMask;
          gl_FragColor = vec4(0.95, 0.99, 1.0, foam * 0.52);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const foamGeo = new THREE.PlaneGeometry(9.2, pierLen + 4.0);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMesh = new THREE.Mesh(foamGeo, this.pierFoamMaterial);
    foamMesh.name = 'CoastalPierWaveFoam';
    foamMesh.position.set(pierX - 0.7, GHIBLI_SEA_LEVEL + 0.06, (pierStartZ + pierEndZ) * 0.5);
    group.add(foamMesh);

    // 4. Sun-Bleached Coastal Linen Bunting Pennant Garlands on Sagging Hemp Ropes (1 draw call + rope)
    const pennantParts: THREE.BufferGeometry[] = [];
    const buntingRopeParts: THREE.BufferGeometry[] = [];
    const pennantColors = [
      new THREE.Color('#a85950'),
      new THREE.Color('#bfa162'),
      new THREE.Color('#537e86'),
      new THREE.Color('#d8cfbc'),
      new THREE.Color('#b0775a'),
    ];
    const addPennantRun = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, flags: number) => {
      const ropePts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const st = s / 12;
        ropePts.push(new THREE.Vector3(
          ax + (bx - ax) * st,
          ay + (by - ay) * st - Math.sin(st * Math.PI) * sag,
          az + (bz - az) * st
        ));
      }
      const ropeCurve = new THREE.CatmullRomCurve3(ropePts);
      const ropeGeo = new THREE.TubeGeometry(ropeCurve, 14, 0.014, 4, false);
      buntingRopeParts.push(prepareForMerge(ropeGeo));
      ropeGeo.dispose();

      for (let i = 0; i < flags; i++) {
        const t = (i + 0.5) / flags;
        const fx = ax + (bx - ax) * t;
        const fz = az + (bz - az) * t;
        const fy = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag;
        const yaw = -Math.atan2(bz - az, bx - ax);
        const tri = new THREE.BufferGeometry();
        const curl = (i % 2 === 0 ? 1 : -1) * 0.045;
        const verts = new Float32Array([
          -0.20, 0.0, 0.0,
           0.20, 0.0, 0.0,
           0.0, -0.40, curl,
        ]);
        const col = pennantColors[i % pennantColors.length];
        const cols = new Float32Array([
          col.r, col.g, col.b,
          col.r, col.g, col.b,
          col.r * 0.84, col.g * 0.84, col.b * 0.84,
        ]);
        tri.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        tri.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        tri.computeVertexNormals();
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(fx, fy, fz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
          new THREE.Vector3(1, 1, 1),
        );
        pennantParts.push(prepareForMerge(tri, m, true));
        tri.dispose();
      }
    };
    // Pier gateway bunting + seaside promenade café terrace bunting
    addPennantRun(pierX - pierW * 0.46, pierDeckY + 2.25, pierStartZ - 1.2, pierX + pierW * 0.46, pierDeckY + 2.25, pierStartZ - 1.2, 0.45, 7);
    addPennantRun(pierX - pierW * 0.46, pierDeckY + 2.25, pierEndZ + 0.6, pierX + pierW * 0.46, pierDeckY + 2.25, pierEndZ + 0.6, 0.42, 7);
    const bakY = getGhibliValleyHeight(9.0, -8.0);
    addPennantRun(3.2, bakY + 4.2, -5.5, 11.8, bakY + 4.6, -12.5, 0.85, 13);
    addPennantRun(-6.5, getGhibliValleyHeight(-6.5, -16.0) + 4.0, -16.0, 4.5, getGhibliValleyHeight(4.5, -18.0) + 4.1, -18.0, 0.92, 13);

    const mergedBuntingRopes = mergeGeometries(buntingRopeParts, false);
    buntingRopeParts.forEach((g) => g.dispose());
    if (mergedBuntingRopes) {
      const ropeMesh = new THREE.Mesh(mergedBuntingRopes, woodMat);
      ropeMesh.name = 'GhibliVillagePennantRopes';
      group.add(ropeMesh);
    }

    const mergedPennants = mergeGeometries(pennantParts, false);
    pennantParts.forEach((g) => g.dispose());
    if (mergedPennants) {
      const pennantMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });
      const pennantMesh = new THREE.Mesh(mergedPennants, pennantMat);
      pennantMesh.name = 'GhibliVillagePennantGarlands';
      group.add(pennantMesh);
    }

    this.scene.add(group);
  }

export function buildHeadlandLighthouseAndOverlook(this: GhibliValleyScene, pbr: PbrSceneAssets): void {
    const lx = -62.0;
    const lz = -26.0;
    const baseY = getGhibliValleyHeight(lx, lz) - 0.12;
    this.exclusionCircles.push({ x: lx, z: lz, r: 7.5 });
    this.contactAoSpots.push({ x: lx, z: lz, rx: 6.2, rz: 6.2, rotY: 0, strength: 0.58 });

    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.22,
        mossHeight: baseY + 1.4,
        mossColor: '#3b5e2b',
        dampRoughness: 0.32,
        dirtTint: '#463d30'
      }
    );
    const cupolaRedMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        color: '#a62c28',
        roughness: 0.38,
        metalness: 0.24
      }),
      {
        macroScale: 0.35,
        mossHeight: -10.0,
        dampRoughness: 0.30,
        dirtTint: '#421a18'
      }
    );
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#252c34',
      roughness: 0.42,
      metalness: 0.68
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfb04a',
      roughness: 0.24,
      metalness: 0.82
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#132635',
      roughness: 0.12,
      metalness: 0.85,
      envMapIntensity: 1.75,
      transparent: true,
      opacity: 0.62
    });
    const doorWoodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#6b3e24',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.64
      }),
      {
        macroScale: 0.4,
        mossHeight: -10.0,
        dampRoughness: 0.48,
        dirtTint: '#362012'
      }
    );
    const beaconGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffec9e')
    });

    const stoneGeos: THREE.BufferGeometry[] = [];
    const redGeos: THREE.BufferGeometry[] = [];
    const ironGeos: THREE.BufferGeometry[] = [];
    const brassGeos: THREE.BufferGeometry[] = [];
    const woodGeos: THREE.BufferGeometry[] = [];
    const glassGeos: THREE.BufferGeometry[] = [];
    const glowGeos: THREE.BufferGeometry[] = [];

    const pushG = (
      list: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      if (rx !== 0) geo.rotateX(rx);
      if (ry !== 0) geo.rotateY(ry);
      if (rz !== 0) geo.rotateZ(rz);
      geo.translate(lx + x, baseY + y, lz + z);
      list.push(prepareForMerge(geo));
      geo.dispose();
    };

    // 1. Circular Cliff Overlook Bastion Foundation & Parapet Wall
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(5.2, 5.8, 3.2, 24), 4.5, 1.2), 0, -1.25, 0);
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(5.38, 5.38, 0.24, 24), 4.5, 0.3), 0, 0.42, 0);

    // Low stone parapet segments + wrought-iron cliff overlook railing around the western/northern arc
    const railCount = 18;
    for (let i = 0; i < railCount; i++) {
      const ang = -Math.PI * 0.15 + (i / (railCount - 1)) * Math.PI * 1.35;
      const rx = Math.cos(ang) * 4.95;
      const rz = -Math.sin(ang) * 4.95;
      pushG(ironGeos, new THREE.CylinderGeometry(0.045, 0.055, 1.05, 6), rx, 0.98, rz);
      if (i % 3 === 0) {
        pushG(stoneGeos, new THREE.BoxGeometry(0.48, 0.95, 0.48), rx, 0.92, rz, 0, ang, 0);
        pushG(stoneGeos, new THREE.BoxGeometry(0.56, 0.12, 0.56), rx, 1.44, rz, 0, ang, 0);
      }
      if (i < railCount - 1) {
        const nextAng = -Math.PI * 0.15 + ((i + 1) / (railCount - 1)) * Math.PI * 1.35;
        const nx = Math.cos(nextAng) * 4.95;
        const nz = -Math.sin(nextAng) * 4.95;
        const mx = (rx + nx) * 0.5;
        const mz = (rz + nz) * 0.5;
        const segLen = Math.hypot(nx - rx, nz - rz) + 0.04;
        const segYaw = -Math.atan2(nz - rz, nx - rx);
        pushG(ironGeos, new THREE.BoxGeometry(segLen, 0.055, 0.065), mx, 1.42, mz, 0, segYaw, 0);
        pushG(ironGeos, new THREE.BoxGeometry(segLen, 0.04, 0.045), mx, 1.04, mz, 0, segYaw, 0);
      }
    }

    // Brass maritime binocular stand on the sea-facing overlook edge
    pushG(ironGeos, new THREE.CylinderGeometry(0.06, 0.16, 1.18, 8), 0.0, 1.05, -4.25);
    pushG(brassGeos, new THREE.CylinderGeometry(0.09, 0.07, 0.46, 10), 0.0, 1.68, -4.32, Math.PI * 0.44, 0, 0);

    // Stepped stone trail descending from the lighthouse bastion toward the coastal promenade (+X/+Z)
    for (let st = 0; st < 8; st++) {
      const t = st / 7;
      const sx = 4.8 + st * 1.15;
      const sz = 1.4 + st * 0.45;
      const sy = getGhibliValleyHeight(lx + sx, lz + sz) - baseY + (1 - t) * 0.35;
      pushG(stoneGeos, new THREE.BoxGeometry(1.18, 0.28, 1.65), sx, sy, sz, 0, -0.35, 0);
    }

    // Lighthouse Keeper's Stone Garden Terrace Wall & Sheltered Timber Pergola Bench (0 extra draw calls)
    const gardenY = getGhibliValleyHeight(lx + 4.8, lz + 5.2) - baseY;
    pushG(stoneGeos, new THREE.BoxGeometry(4.4, 0.72, 0.42), 4.6, gardenY + 0.32, 6.8, 0, -0.22, 0);
    pushG(stoneGeos, new THREE.BoxGeometry(0.42, 0.72, 3.2), 2.5, gardenY + 0.32, 5.4, 0, -0.22, 0);
    // Keeper's timber pergola posts, crossbeams & garden bench overlooking the bay
    for (const px of [3.4, 5.8]) {
      for (const pz of [4.2, 6.1]) {
        pushG(woodGeos, new THREE.BoxGeometry(0.14, 2.45, 0.14), px, gardenY + 1.22, pz);
      }
    }
    pushG(woodGeos, new THREE.BoxGeometry(2.85, 0.14, 0.16), 4.6, gardenY + 2.45, 4.2);
    pushG(woodGeos, new THREE.BoxGeometry(2.85, 0.14, 0.16), 4.6, gardenY + 2.45, 6.1);
    for (let b = 0; b < 5; b++) {
      pushG(woodGeos, new THREE.BoxGeometry(0.10, 0.10, 2.35), 3.4 + b * 0.6, gardenY + 2.56, 5.15);
    }
    pushG(woodGeos, new THREE.BoxGeometry(1.85, 0.10, 0.48), 4.6, gardenY + 0.48, 5.3);
    pushG(woodGeos, new THREE.BoxGeometry(1.85, 0.38, 0.08), 4.6, gardenY + 0.74, 5.52);

    // 2. Tapered Stone Masonry Lighthouse Tower
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(2.35, 2.55, 1.45, 20), 2.8, 0.8), 0, 1.10, 0);
    pushG(stoneGeos, scaleGeometryUvs(new THREE.CylinderGeometry(1.42, 2.22, 9.8, 20, 4), 2.6, 2.6), 0, 6.65, 0);
    // Projecting stone stringcourses (belt moldings)
    pushG(stoneGeos, new THREE.CylinderGeometry(2.05, 2.08, 0.22, 20), 0, 4.65, 0);
    pushG(stoneGeos, new THREE.CylinderGeometry(1.76, 1.79, 0.22, 20), 0, 8.15, 0);

    // Keeper's entrance stone arch, paneled timber door, brass handle & recessed transom glass over warm glow
    pushG(stoneGeos, new THREE.BoxGeometry(0.46, 2.25, 1.38), 2.22, 1.56, 0.0);
    pushG(stoneGeos, new THREE.BoxGeometry(0.54, 0.22, 1.52), 2.26, 2.68, 0.0);
    pushG(woodGeos, new THREE.BoxGeometry(0.18, 1.98, 1.02), 2.38, 1.48, 0.0);
    pushG(brassGeos, new THREE.SphereGeometry(0.055, 8, 6), 2.49, 1.38, 0.34);
    pushG(glowGeos, new THREE.BoxGeometry(0.08, 0.42, 0.56), 2.40, 1.96, 0.0);
    pushG(glassGeos, new THREE.BoxGeometry(0.06, 0.44, 0.58), 2.46, 1.96, 0.0);
    pushG(woodGeos, new THREE.BoxGeometry(0.08, 0.46, 0.045), 2.48, 1.96, 0.0);
    pushG(woodGeos, new THREE.BoxGeometry(0.08, 0.045, 0.60), 2.48, 1.96, 0.0);

    // 3 Recessed keeper windows spiraling up the shaft (stone sill/lintel + dark glass + warm interior curtain glow)
    const winSpecs: Array<[number, number, number]> = [
      [0.0, 3.45, 1.98],
      [-1.78, 6.35, 0.0],
      [0.0, 9.35, -1.52]
    ];
    for (const [wx, wy, wz] of winSpecs) {
      const wYaw = Math.atan2(wx, wz);
      const rDist = Math.hypot(wx, wz);
      const nx = Math.sin(wYaw);
      const nz = Math.cos(wYaw);
      pushG(stoneGeos, new THREE.BoxGeometry(0.76, 0.14, 0.26), nx * (rDist + 0.04), wy + 0.52, nz * (rDist + 0.04), 0, wYaw, 0);
      pushG(stoneGeos, new THREE.BoxGeometry(0.82, 0.14, 0.30), nx * (rDist + 0.06), wy - 0.52, nz * (rDist + 0.06), 0, wYaw, 0);
      pushG(glowGeos, new THREE.BoxGeometry(0.46, 0.80, 0.05), nx * (rDist - 0.04), wy, nz * (rDist - 0.04), 0, wYaw, 0);
      pushG(glassGeos, new THREE.BoxGeometry(0.54, 0.88, 0.06), nx * (rDist + 0.01), wy, nz * (rDist + 0.01), 0, wYaw, 0);
      pushG(ironGeos, new THREE.BoxGeometry(0.04, 0.88, 0.11), nx * (rDist + 0.03), wy, nz * (rDist + 0.03), 0, wYaw, 0);
      pushG(ironGeos, new THREE.BoxGeometry(0.54, 0.04, 0.11), nx * (rDist + 0.03), wy, nz * (rDist + 0.03), 0, wYaw, 0);
    }

    // 3. Corbelled Stone Gallery Deck & Wrought-Iron Gallery Balustrade
    const galY = 11.65;
    for (let cb = 0; cb < 16; cb++) {
      const cAng = (cb / 16) * Math.PI * 2;
      pushG(
        stoneGeos,
        new THREE.BoxGeometry(0.22, 0.36, 0.34),
        Math.cos(cAng) * 1.48,
        galY - 0.24,
        Math.sin(cAng) * 1.48,
        0,
        -cAng,
        0
      );
    }
    pushG(stoneGeos, new THREE.CylinderGeometry(2.05, 1.82, 0.32, 24), 0, galY, 0);

    // Circular gallery rail stanchions & twin handrail rings
    const gRailPosts = 16;
    for (let p = 0; p < gRailPosts; p++) {
      const pAng = (p / gRailPosts) * Math.PI * 2;
      const px = Math.cos(pAng) * 1.94;
      const pz = Math.sin(pAng) * 1.94;
      pushG(ironGeos, new THREE.CylinderGeometry(0.035, 0.04, 0.96, 6), px, galY + 0.58, pz);
      const nextAng = ((p + 1) / gRailPosts) * Math.PI * 2;
      const nx = Math.cos(nextAng) * 1.94;
      const nz = Math.sin(nextAng) * 1.94;
      const rLen = Math.hypot(nx - px, nz - pz) + 0.03;
      const rYaw = -Math.atan2(nz - pz, nx - px);
      pushG(ironGeos, new THREE.BoxGeometry(rLen, 0.045, 0.045), (px + nx) * 0.5, galY + 1.04, (pz + nz) * 0.5, 0, rYaw, 0);
      pushG(ironGeos, new THREE.BoxGeometry(rLen, 0.032, 0.032), (px + nx) * 0.5, galY + 0.68, (pz + nz) * 0.5, 0, rYaw, 0);
    }

    // 4. Glazed Lantern Room, Fresnel Warm Beacon Light & Crimson Cupola Dome
    pushG(ironGeos, new THREE.CylinderGeometry(1.36, 1.38, 0.52, 16), 0, galY + 0.38, 0);
    pushG(glassGeos, new THREE.CylinderGeometry(1.28, 1.28, 1.75, 16), 0, galY + 1.48, 0);
    for (let m = 0; m < 8; m++) {
      const mAng = (m / 8) * Math.PI * 2;
      pushG(brassGeos, new THREE.BoxGeometry(0.06, 1.78, 0.08), Math.cos(mAng) * 1.30, galY + 1.48, Math.sin(mAng) * 1.30, 0, -mAng, 0);
    }
    // Glowing warm Fresnel beacon core + brass lens rings
    pushG(glowGeos, new THREE.CylinderGeometry(0.68, 0.68, 1.18, 14), 0, galY + 1.48, 0);
    pushG(brassGeos, new THREE.CylinderGeometry(0.76, 0.76, 0.10, 14), 0, galY + 1.15, 0);
    pushG(brassGeos, new THREE.CylinderGeometry(0.76, 0.76, 0.10, 14), 0, galY + 1.82, 0);

    // Red cupola dome roof + cornice + ventilator ball & brass weathervane
    pushG(redGeos, new THREE.CylinderGeometry(1.48, 1.38, 0.22, 20), 0, galY + 2.42, 0);
    pushG(
      redGeos,
      new THREE.SphereGeometry(1.42, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      0,
      galY + 2.48,
      0
    );
    pushG(brassGeos, new THREE.SphereGeometry(0.24, 12, 10), 0, galY + 3.98, 0);
    pushG(brassGeos, new THREE.CylinderGeometry(0.025, 0.035, 0.95, 6), 0, galY + 4.45, 0);
    pushG(brassGeos, new THREE.BoxGeometry(0.68, 0.12, 0.03), 0.12, galY + 4.68, 0, 0, 0.35, 0);

    const lhGroup = new THREE.Group();
    lhGroup.name = 'HeadlandLighthouseOverlook';

    const attach = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        lhGroup.add(m);
      }
    };

    attach(stoneGeos, stoneMat, 'LighthouseTowerStone');
    attach(redGeos, cupolaRedMat, 'LighthouseRedCupola');
    attach(ironGeos, ironMat, 'LighthouseGalleryIron');
    attach(brassGeos, brassMat, 'LighthouseBrassTrim');
    attach(woodGeos, doorWoodMat, 'LighthouseKeeperDoor');
    attach(glowGeos, beaconGlowMat, 'LighthouseWarmBeacon', false);
    attach(glassGeos, glassMat, 'LighthouseLanternGlass', false);

    const beaconLight = new THREE.PointLight('#ffe494', 2.4, 28.0);
    beaconLight.position.set(lx, baseY + galY + 1.5, lz);
    lhGroup.add(beaconLight);

    // Volumetric Fresnel beacon sweep (hidden during daylight; gently active at twilight/night)
    const beaconRig = new THREE.Group();
    beaconRig.name = 'LighthouseBeaconSweepRig';
    beaconRig.position.set(lx, baseY + galY + 1.48, lz);
    beaconRig.visible = false;
    const coneMat = createGhibliLighthouseBeamMaterial();
    this.lighthouseBeamMat = coneMat;
    for (const dirSign of [-1, 1]) {
      const coneGeo = new THREE.ConeGeometry(4.2, 32.0, 20, 1, true);
      coneGeo.translate(0, -16.0, 0);
      coneGeo.rotateZ(dirSign * Math.PI * 0.5);
      const coneMesh = new THREE.Mesh(coneGeo, coneMat);
      coneMesh.name = dirSign > 0 ? 'LighthouseBeaconBeam_A' : 'LighthouseBeaconBeam_B';
      beaconRig.add(coneMesh);
    }
    this.lighthouseBeaconRig = beaconRig;
    lhGroup.add(beaconRig);

    this.scene.add(lhGroup);
  }

export function buildHillsideRillAndStoneBridge(this: GhibliValleyScene, pbr: PbrSceneAssets, sunDir: THREE.Vector3): void {
    const getRillX = getGhibliRillCenterX;

    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.55, 1.55),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.90
      }),
      {
        macroScale: 0.25,
        mossHeight: 4.8,
        mossColor: '#3c6228',
        dampRoughness: 0.28,
        dirtTint: '#483e30'
      }
    );
    const cobbleMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.cobblestone.map,
        normalMap: pbr.cobblestone.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: pbr.cobblestone.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.cobblestone.aoMap
      }),
      {
        macroScale: 0.26,
        mossHeight: 4.5,
        mossColor: '#3f632a',
        dampRoughness: 0.34,
        dirtTint: '#524432'
      }
    );
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe296') });

    const group = new THREE.Group();
    group.name = 'HillsideRillAndStoneArchBridge';

    // 1. Shimmering Terraced Hillside Brook Ribbon & Natural Rocky Spring Pond (z = 29.0 down to seawall culvert at z = -29.8)
    const springCenterX = getRillX(27.5);
    const springCenterZ = 27.5;
    this.exclusionCircles.push({ x: springCenterX, z: springCenterZ, r: 4.4 });
    {
      const zStart = 28.6;
      const zEnd = -29.8;
      const segs = 84;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const z = zStart + (zEnd - zStart) * t;
        const cx = getRillX(z);
        const halfW = (1.06 + Math.sin(z * 0.45) * 0.09) * (z > 24.5 ? 1.0 + (z - 24.5) * 0.35 : 1.0);
        const centerY = getGhibliValleyHeight(cx, z) + 0.28;
        for (const side of [-1, 1]) {
          const wx = cx + side * halfW;
          positions.push(wx, centerY, z);
          uvs.push(side * 0.5 + 0.5, t * 16.0);
        }
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      const streamGeo = new THREE.BufferGeometry();
      streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      streamGeo.setIndex(indices);
      streamGeo.computeVertexNormals();
      this.brookMaterial = createGhibliHillsideBrookMaterial(sunDir);
      const streamMesh = new THREE.Mesh(streamGeo, this.brookMaterial);
      streamMesh.name = 'HillsideTerracedRillWater';
      group.add(streamMesh);

      // Circular Rocky Spring Pond feeding the hillside creek organically at z = 27.5
      const springPondGeo = new THREE.CircleGeometry(3.5, 24);
      springPondGeo.rotateX(-Math.PI / 2);
      const springPondMesh = new THREE.Mesh(springPondGeo, this.brookMaterial);
      springPondMesh.name = 'HillsideSpringPondWater';
      springPondMesh.position.set(springCenterX, getGhibliValleyHeight(springCenterX, springCenterZ) + 0.34, springCenterZ);
      group.add(springPondMesh);
    }

    const springY = getGhibliValleyHeight(getRillX(27.5), 27.5);
    const wetBoulderMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.graniteCliff.map,
        color: '#8f9288',
        normalMap: pbr.graniteCliff.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughnessMap: pbr.graniteCliff.roughnessMap,
        roughness: 0.88,
        aoMap: pbr.graniteCliff.aoMap,
        aoMapIntensity: 0.95
      }),
      {
        macroScale: 0.30,
        mossHeight: springY + 1.05,
        mossColor: '#365822',
        dampRoughness: 0.14,
        dirtTint: '#2b2d26'
      }
    );

    const stoneParts: THREE.BufferGeometry[] = [];
    const wetBoulderParts: THREE.BufferGeometry[] = [];
    const cobbleParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    // Mossy brook-bank boulders hugging the recessed rill channel + submerged riverbed stones
    const rand = mulberry32(4177);
    for (let z = -29.0; z <= 25.0; z += 1.0) {
      if (Math.abs(z - 2.5) < 1.9) continue;
      const cx = getRillX(z);
      for (const side of [-1, 1]) {
        const bx = cx + side * (1.02 + rand() * 0.26);
        const bz = z + (rand() - 0.5) * 0.34;
        const by = getGhibliValleyHeight(bx, bz) + 0.04;
        const g = createSculptedGraniteBoulderGeometry(19.1 + side * 3 + z * 0.3, 0.36 + rand() * 0.18, 0.22 + rand() * 0.14, 0.34 + rand() * 0.18, 2);
        g.rotateY(rand() * Math.PI * 2);
        g.translate(bx, by, bz);
        wetBoulderParts.push(prepareForMerge(g));
        g.dispose();
      }
      // Submerged dark river cobbles visible through the clear Fresnel brook water
      if (Math.floor(z * 10) % 2 === 0) {
        const sx = cx + (rand() - 0.5) * 1.1;
        const sy = getGhibliValleyHeight(sx, z) + 0.04;
        const sg = createSculptedGraniteBoulderGeometry(51.3 + z, 0.24 + rand() * 0.16, 0.10 + rand() * 0.06, 0.22 + rand() * 0.14, 1);
        sg.rotateY(rand() * Math.PI * 2);
        sg.translate(sx, sy, z);
        wetBoulderParts.push(prepareForMerge(sg));
        sg.dispose();
      }
    }

    // Submerged stony basin pebbles & mossy river-cobbles on the floor of the hot-spring pond (z ≈ 27.5)
    for (let sp = 0; sp < 28; sp++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 2.55;
      const px = springCenterX + Math.cos(ang) * rad;
      const pz = springCenterZ + Math.sin(ang) * rad * 0.90;
      const py = getGhibliValleyHeight(px, pz) + 0.05;
      const pg = createSculptedGraniteBoulderGeometry(
        73.1 + sp * 1.9,
        0.24 + rand() * 0.32,
        0.10 + rand() * 0.09,
        0.22 + rand() * 0.28,
        2
      );
      pg.rotateY(rand() * Math.PI * 2);
      pg.translate(px, py, pz);
      wetBoulderParts.push(prepareForMerge(pg));
      pg.dispose();
    }

    // Displaced dark wet mossy granite boulders organically rimming the uphill hot-spring pool (z ≈ 27.5)
    for (let sb = 0; sb < 22; sb++) {
      const ang = (sb / 22) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      if (Math.sin(ang) < -0.78 && Math.abs(Math.cos(ang)) < 0.42) continue;
      const rad = 2.75 + rand() * 1.35;
      const rx = springCenterX + Math.cos(ang) * rad;
      const rz = springCenterZ + Math.sin(ang) * (rad * 0.92);
      const ry = getGhibliValleyHeight(rx, rz) + 0.08;
      const isBackGrotto = Math.sin(ang) > 0.25;
      const g = createSculptedGraniteBoulderGeometry(
        11.3 + sb * 2.3,
        isBackGrotto ? 0.88 + rand() * 0.52 : 0.44 + rand() * 0.34,
        isBackGrotto ? 0.72 + rand() * 0.45 : 0.28 + rand() * 0.22,
        isBackGrotto ? 0.82 + rand() * 0.44 : 0.42 + rand() * 0.30,
        2
      );
      g.rotateY(rand() * Math.PI * 2);
      g.translate(rx, ry, rz);
      wetBoulderParts.push(prepareForMerge(g));
      g.dispose();
    }

    // Stone Culvert Arch & Spillway Apron where the east creek passes beneath the coastal promenade into the bay
    const outfallZ = getCoastlineZ(getRillX(-29.5)) + 1.3;
    const outfallX = getRillX(outfallZ);
    const outfallY = getGhibliValleyHeight(outfallX, outfallZ);
    for (const side of [-1, 1]) {
      const pier = scaleGeometryUvs(new THREE.BoxGeometry(0.65, 1.35, 1.8), 1.0, 1.0);
      pier.translate(outfallX + side * 1.15, outfallY + 0.25, outfallZ);
      stoneParts.push(prepareForMerge(pier));
      pier.dispose();
    }
    const lintel = scaleGeometryUvs(new THREE.BoxGeometry(3.1, 0.38, 1.9), 1.4, 0.6);
    lintel.translate(outfallX, outfallY + 0.95, outfallZ);
    cobbleParts.push(prepareForMerge(lintel));
    lintel.dispose();

    // Bankside Cattail Reeds along the spring pond & creek banks (1 instanced draw call)
    const reedGeoParts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2 + 0.3;
      const blade = new THREE.PlaneGeometry(0.06, 0.95 + (r % 2) * 0.25, 1, 3);
      blade.translate(0, 0.48, 0);
      blade.rotateZ(0.14 + (r % 3) * 0.08);
      blade.rotateY(ang);
      blade.translate(Math.cos(ang) * 0.08, 0, Math.sin(ang) * 0.08);
      reedGeoParts.push(prepareForMerge(blade));
      blade.dispose();
    }
    const reedGeo = mergeGeometries(reedGeoParts, false)!;
    reedGeoParts.forEach((g) => g.dispose());
    const reedMat = new THREE.MeshStandardMaterial({ color: '#4c6d2c', roughness: 0.78, side: THREE.DoubleSide });
    const reedSpots: Array<[number, number, number]> = [];
    for (let z = -26.0; z <= 25.0; z += 1.65) {
      if (Math.abs(z - 2.5) < 2.2) continue;
      const cx = getRillX(z);
      const side = Math.floor(z) % 2 === 0 ? 1 : -1;
      reedSpots.push([cx + side * (1.02 + rand() * 0.22), z + (rand() - 0.5) * 0.4, 0.85 + rand() * 0.55]);
    }
    for (let sr = 0; sr < 14; sr++) {
      const ang = (sr / 14) * Math.PI * 2;
      if (Math.sin(ang) < -0.7 && Math.abs(Math.cos(ang)) < 0.45) continue;
      const rx = springCenterX + Math.cos(ang) * (2.65 + rand() * 0.55);
      const rz = springCenterZ + Math.sin(ang) * (2.45 + rand() * 0.55);
      reedSpots.push([rx, rz, 0.95 + rand() * 0.5]);
    }
    const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedSpots.length);
    reedMesh.name = 'HillsideRillReeds';
    const rDummy = new THREE.Matrix4();
    const rQuat = new THREE.Quaternion();
    reedSpots.forEach(([rx, rz, rs], idx) => {
      rQuat.setFromEuler(new THREE.Euler(0, idx * 1.1, 0));
      rDummy.compose(new THREE.Vector3(rx, getGhibliValleyHeight(rx, rz) - 0.04, rz), rQuat, new THREE.Vector3(rs, rs, rs));
      reedMesh.setMatrixAt(idx, rDummy);
    });
    reedMesh.instanceMatrix.needsUpdate = true;
    group.add(reedMesh);

    // 2. Weathered Stone Arch Footbridge spanning the rill at z = 2.5
    const bz = 2.5;
    const bx = getRillX(bz);
    const by = getGhibliValleyHeight(bx, bz) + 0.24;
    const bridgeRot = 0.22;
    this.exclusionCircles.push({ x: bx, z: bz, r: 3.6 });
    this.contactAoSpots.push({ x: bx, z: bz, rx: 3.4, rz: 2.2, rotY: bridgeRot, strength: 0.50 });

    const bMat = new THREE.Matrix4().compose(
      new THREE.Vector3(bx, by, bz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bridgeRot, 0)),
      new THREE.Vector3(1, 1, 1)
    );

    const addBridgePart = (
      list: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)
      );
      const worldM = new THREE.Matrix4().multiplyMatrices(bMat, m);
      list.push(prepareForMerge(geo, worldM));
      geo.dispose();
    };

    const spanW = 4.6;
    const deckD = 2.2;
    const archR = 1.45;

    // Abutment piers tucked cleanly beneath the cobblestone entrance ramps (top at +0.34 < ramp 0.36)
    addBridgePart(stoneParts, scaleGeometryUvs(new THREE.BoxGeometry(1.15, 1.15, deckD + 0.24), 1.2, 1.2), -spanW * 0.40, -0.22, 0);
    addBridgePart(stoneParts, scaleGeometryUvs(new THREE.BoxGeometry(1.15, 1.15, deckD + 0.24), 1.2, 1.2), spanW * 0.40, -0.22, 0);
    // Open stone approach steps leading onto both ends of the footbridge deck
    for (const endSign of [-1, 1]) {
      for (let st = 0; st < 3; st++) {
        addBridgePart(
          cobbleParts,
          scaleGeometryUvs(new THREE.BoxGeometry(0.42, 0.16, deckD - 0.30), 0.5, 1.0),
          endSign * (spanW * 0.5 + 0.18 + st * 0.34),
          0.26 - st * 0.11,
          0
        );
      }
    }

    // Radiating stone arch voussoirs & central keystone + arch barrel soffit
    const voussoirs = 13;
    for (let v = 0; v < voussoirs; v++) {
      const ang = -Math.PI * 0.44 + (v / (voussoirs - 1)) * Math.PI * 0.88;
      const vx = Math.sin(ang) * archR;
      const vy = Math.cos(ang) * archR * 0.68 + 0.05;
      const isKeystone = v === Math.floor(voussoirs / 2);
      const vh = isKeystone ? 0.40 : 0.30;
      const vw = isKeystone ? 0.30 : 0.26;
      addBridgePart(stoneParts, new THREE.BoxGeometry(vw, vh, deckD + (isKeystone ? 0.18 : 0.08)), vx, vy, 0, 0, 0, -ang);
    }

    // Humped cobblestone deck & approach ramps + low stone parapet walls with coping & end bollards
    const deckSegs = 12;
    for (let s = 0; s < deckSegs; s++) {
      const t0 = s / deckSegs - 0.5;
      const t1 = (s + 1) / deckSegs - 0.5;
      const tm = (t0 + t1) * 0.5;
      const segX = tm * spanW;
      const hump0 = Math.cos(t0 * Math.PI) * 0.62;
      const hump1 = Math.cos(t1 * Math.PI) * 0.62;
      const segY = (hump0 + hump1) * 0.5 + 0.36;
      const slopeZ = Math.atan2(hump1 - hump0, spanW / deckSegs);
      const segLen = Math.hypot(spanW / deckSegs, hump1 - hump0) + 0.04;

      addBridgePart(cobbleParts, scaleGeometryUvs(new THREE.BoxGeometry(segLen, 0.18, deckD - 0.28), 0.6, 1.2), segX, segY, 0, 0, 0, slopeZ);
      for (const sideZ of [-deckD * 0.5 + 0.14, deckD * 0.5 - 0.14]) {
        addBridgePart(stoneParts, scaleGeometryUvs(new THREE.BoxGeometry(segLen, 0.62, 0.26), 0.6, 0.6), segX, segY + 0.32, sideZ, 0, 0, slopeZ);
        addBridgePart(stoneParts, new THREE.BoxGeometry(segLen + 0.03, 0.10, 0.34), segX, segY + 0.66, sideZ, 0, 0, slopeZ);
      }
    }

    // 4 Corner stone piers with warm lantern caps
    for (const endX of [-spanW * 0.5, spanW * 0.5]) {
      for (const sideZ of [-deckD * 0.5 + 0.14, deckD * 0.5 - 0.14]) {
        addBridgePart(stoneParts, new THREE.BoxGeometry(0.44, 0.96, 0.44), endX, 0.48, sideZ);
        addBridgePart(stoneParts, new THREE.BoxGeometry(0.54, 0.12, 0.54), endX, 0.98, sideZ);
        addBridgePart(glowParts, new THREE.BoxGeometry(0.22, 0.24, 0.22), endX, 1.14, sideZ);
        addBridgePart(stoneParts, new THREE.ConeGeometry(0.28, 0.20, 4), endX, 1.34, sideZ, 0, Math.PI * 0.25, 0);
      }
    }

    const attachMerged = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string, shadow = true) => {
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = name;
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
    };

    attachMerged(stoneParts, stoneMat, 'StoneArchBridgeMasonry');
    attachMerged(wetBoulderParts, wetBoulderMat, 'SpringPoolAndRillWetBoulders');
    attachMerged(cobbleParts, cobbleMat, 'StoneArchBridgeCobbleDeck');
    attachMerged(glowParts, lanternGlowMat, 'StoneArchBridgeLanterns', false);

    // Rising wispy mineral steam drifting over the hot-spring pool (z = 27.5)
    {
      const steamCount = 26;
      const steamGeo = new THREE.PlaneGeometry(1.0, 1.0);
      const steamOrigins = new Float32Array(steamCount * 4);
      const steamSeeds = new Float32Array(steamCount * 2);
      const springWaterY = getGhibliValleyHeight(springCenterX, springCenterZ) + 0.38;
      for (let i = 0; i < steamCount; i++) {
        const ang = (i / steamCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const rad = Math.sqrt(rand()) * 2.25;
        steamOrigins[i * 4] = springCenterX + Math.cos(ang) * rad;
        steamOrigins[i * 4 + 1] = springWaterY;
        steamOrigins[i * 4 + 2] = springCenterZ + Math.sin(ang) * rad * 0.88;
        steamOrigins[i * 4 + 3] = 0.82 + rand() * 0.46;
        steamSeeds[i * 2] = i / steamCount;
        steamSeeds[i * 2 + 1] = rand() * Math.PI * 2;
      }
      steamGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(steamOrigins, 4));
      steamGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(steamSeeds, 2));
      const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
      const wind2D = new THREE.Vector2(windArr[0], windArr[2] ?? windArr[1]).normalize();
      this.hotSpringSteamMaterial = createGhibliHotSpringSteamMaterial(wind2D);
      const steamMesh = new THREE.InstancedMesh(steamGeo, this.hotSpringSteamMaterial, steamCount);
      steamMesh.name = 'HotSpringMineralSteam';
      steamMesh.frustumCulled = false;
      steamMesh.renderOrder = 3;
      const idM = new THREE.Matrix4();
      for (let i = 0; i < steamCount; i++) steamMesh.setMatrixAt(i, idM);
      steamMesh.instanceMatrix.needsUpdate = true;
      group.add(steamMesh);
    }

    this.scene.add(group);
  }
