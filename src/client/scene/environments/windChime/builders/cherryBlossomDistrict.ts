import * as THREE from 'three';
import {
  createSakuraPetalMaterial,
  getWindChimeSanctuaryHeight
} from '../../../shaders/windChimeSanctuaryShader';
import {
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  WindChimeSanctuaryScene,
  createBotanicalCanopyCardClusterGeometry,
  mergeNormalizedParts,
  mulberry32
} from '../WindChimeSanctuaryScene';

export function buildCherryBlossomGardenDistrict(this: WindChimeSanctuaryScene, barkPbr: PbrTextureSet, roofPbr: PbrTextureSet, timberPbr: PbrTextureSet, stonePbr: PbrTextureSet): void {
    const tex = this.texPack!;
    const group = new THREE.Group();
    group.name = 'CherryBlossomGardenDistrict';
    const rand = mulberry32(4602026);
    const cx = 460;
    const cz = -40;
    const dummy = new THREE.Object3D();

    // 1. 560+ Botanical Cherry Blossom Trees (Alpha-cutout Blossom Spray Cards — ZERO dodecahedrons!)
    const treeCount = 560;
    const trunkPart = new THREE.CylinderGeometry(0.24, 0.48, 4.4, 8);
    trunkPart.translate(0, 2.2, 0);
    const branchL = new THREE.CylinderGeometry(0.11, 0.20, 2.8, 7);
    branchL.rotateZ(0.58);
    branchL.translate(-0.85, 4.4, 0);
    const branchR = new THREE.CylinderGeometry(0.11, 0.20, 2.8, 7);
    branchR.rotateZ(-0.55);
    branchR.translate(0.9, 4.5, 0.25);
    const trunkGeo = mergeNormalizedParts([trunkPart, branchL, branchR], true);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#735b52',
      map: tex.sakuraBark.map,
      normalMap: tex.sakuraBark.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: tex.sakuraBark.roughnessMap,
      roughness: 0.9,
    });

    const canopyGeo = createBotanicalCanopyCardClusterGeometry(5.6, 3.8, 5.5);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      emissive: '#4d1f2b',
      emissiveIntensity: 0.16,
      roughness: 0.65,
    });
    canopyMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        float sssMask = smoothstep(0.18, 0.82, gl_FragColor.r);
        gl_FragColor.rgb += vec3(0.28, 0.12, 0.14) * sssMask;
        #include <dithering_fragment>
        `,
      );
    };

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    trunkInst.name = 'SakuraTreeTrunks';
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    canopyInst.name = 'SakuraCanopies';

    const blossomTintPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#ffe8f1'),
      new THREE.Color('#ffd9e8'),
      new THREE.Color('#fff5f8'),
    ];

    let placed = 0;
    let guard = 0;
    while (placed < treeCount && guard < 2400) {
      guard++;
      const angle = rand() * Math.PI * 2;
      const rad = 18 + Math.sqrt(rand()) * 215;
      const tx = cx + Math.cos(angle) * rad;
      const tz = cz + Math.sin(angle) * rad;
      if (Math.hypot(tx - cx, tz - cz) < 26) continue;
      if (Math.abs(tz - cz) < 8 && tx < cx) continue;

      const ty = getWindChimeSanctuaryHeight(tx, tz);
      const scale = 0.78 + rand() * 0.78;
      dummy.position.set(tx, ty - 0.15, tz);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(scale * (0.9 + rand() * 0.25), scale, scale * (0.9 + rand() * 0.25));
      dummy.updateMatrix();
      trunkInst.setMatrixAt(placed, dummy.matrix);
      dummy.rotation.y += rand() * 1.4;
      dummy.scale.multiplyScalar(0.92 + rand() * 0.28);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(placed, dummy.matrix);
      canopyInst.setColorAt(placed, blossomTintPalette[placed % blossomTintPalette.length]);
      placed++;
    }
    trunkInst.count = placed;
    canopyInst.count = placed;
    trunkInst.matrixAutoUpdate = false;
    canopyInst.matrixAutoUpdate = false;
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, canopyInst);

    // 2. Detailed Curved-Roof Japanese Sakura Tea Pavilion + Eaves Rafters, Railings & Glowing Lanterns
    const pavY = getWindChimeSanctuaryHeight(cx, cz);
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#6b3e28',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughness: 0.72,
    });
    const darkEaveMat = new THREE.MeshStandardMaterial({
      color: '#3a2318',
      map: timberPbr.map,
      roughness: 0.78,
    });
    const pavRoofMat = new THREE.MeshStandardMaterial({
      color: '#2c3446',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#fff4d8',
      emissive: '#ffab44',
      emissiveIntensity: 1.15,
      roughness: 0.4,
    });

    const teaStep = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.6, 0.35, 6), woodMat);
    teaStep.position.set(cx, pavY + 0.17, cz);
    const teaDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.4, 0.7, 6), woodMat);
    teaDeck.position.set(cx, pavY + 0.48, cz);
    const teaRoof = new THREE.Mesh(
      this.createSolidPagodaRoofGeometry(15.6, 15.6, 1.2, 1.2, 2.8, 0.52, 0.34, 8, 8),
      pavRoofMat,
    );
    teaRoof.position.set(cx, pavY + 4.5, cz);
    const teaFinial = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: '#c49638', metalness: 0.7, roughness: 0.28 }),
    );
    teaFinial.position.set(cx, pavY + 7.5, cz);
    const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.45, 12), woodMat);
    teaTable.position.set(cx, pavY + 1.05, cz);
    group.add(teaStep, teaDeck, teaRoof, teaFinial, teaTable);

    // Exposed underside timber eaves rafters sloping DOWNWARD along soffit (never piercing roof top!)
    const rafterParts: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 16; r++) {
      const ra = (r / 16) * Math.PI * 2;
      const rafter = new THREE.BoxGeometry(0.14, 0.16, 7.2);
      rafter.rotateX(0.28);
      rafter.rotateY(ra);
      rafter.translate(cx + Math.sin(ra) * 3.7, pavY + 5.05, cz + Math.cos(ra) * 3.7);
      rafterParts.push(rafter);
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(rafterParts, true), darkEaveMat));

    const cushionMat = new THREE.MeshStandardMaterial({ color: '#b83028', roughness: 0.82 });
    const ringBeamMat = darkEaveMat;
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 8), woodMat);
      col.position.set(cx + Math.cos(pa) * 5.8, pavY + 2.4, cz + Math.sin(pa) * 5.8);
      group.add(col);

      // Hanging warm glowing paper lantern inside each bay
      const lAngle = pa + Math.PI / 6;
      const lx = cx + Math.cos(lAngle) * 5.65;
      const lz = cz + Math.sin(lAngle) * 5.65;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.48, 10), lanternGlowMat);
      lantern.position.set(lx, pavY + 3.85, lz);
      group.add(lantern);

      // Perimeter deck railings (leaving 2 opposite entry bays open)
      if (p % 3 !== 0) {
        const nextA = ((p + 1) / 6) * Math.PI * 2;
        const mx = cx + (Math.cos(pa) + Math.cos(nextA)) * 2.9;
        const mz = cz + (Math.sin(pa) + Math.sin(nextA)) * 2.9;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.14), ringBeamMat);
        rail.position.set(mx, pavY + 1.55, mz);
        rail.rotation.y = -(pa + nextA) * 0.5;
        group.add(rail);
      }

      if (p < 4) {
        const ca = (p / 4) * Math.PI * 2 + Math.PI / 4;
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.95), cushionMat);
        cushion.position.set(cx + Math.cos(ca) * 2.3, pavY + 0.9, cz + Math.sin(ca) * 2.3);
        cushion.rotation.y = ca;
        group.add(cushion);
      }
    }

    // Winding spaced stone pavers with mottled granite texture & visible grassy seams (never flat paper ribbon)
    const stepperMat = new THREE.MeshStandardMaterial({
      color: '#a8a296',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.88,
    });
    const toroGraniteMat = new THREE.MeshStandardMaterial({
      color: '#7a7d75',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughness: 0.9,
    });
    const stepperParts: THREE.BufferGeometry[] = [];
    const toroParts: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 22; s++) {
      const a = (s / 22) * Math.PI * 2;
      const r = 10.6 + Math.sin(a * 3.0) * 1.9;
      const sx = cx + Math.cos(a) * r;
      const sz = cz + Math.sin(a) * r;
      const st = new THREE.CylinderGeometry(0.62, 0.68, 0.14, 9);
      st.translate(sx, getWindChimeSanctuaryHeight(sx, sz) + 0.03, sz);
      stepperParts.push(st);
    }
    const walkNodes: Array<[number, number]> = [];
    // Extended spaced foreground flagstone pavers leading toward Shot 5 approach
    for (let w = 0; w < 14; w++) {
      const t = w / 13;
      const wx = cx - 9.8 - t * 14.5 + Math.sin(t * Math.PI * 1.5) * 2.2;
      const wz = cz + 8.8 + t * 14.0 + Math.cos(t * Math.PI) * 1.2;
      walkNodes.push([wx, wz]);
      const rad = 0.56 + (w % 2) * 0.1;
      const st = new THREE.CylinderGeometry(rad, rad + 0.06, 0.14, 8);
      st.scale(1.12, 1.0, 0.92);
      st.rotateY((w * 0.7) % Math.PI);
      st.translate(wx, getWindChimeSanctuaryHeight(wx, wz) + 0.03, wz);
      stepperParts.push(st);
    }
    const isNearGardenWalk = (px: number, pz: number): boolean => {
      if (Math.hypot(px - cx, pz - cz) < 14.2) return true;
      for (const [wx, wz] of walkNodes) {
        if (Math.hypot(px - wx, pz - wz) < 3.6) return true;
      }
      return false;
    };
    // Watertight displaced mossy granite boulders using real stonePbr normal/roughness maps (zero smooth grey blobs!)
    const boulderParts: THREE.BufferGeometry[] = [];
    const mossCapParts: THREE.BufferGeometry[] = [];
    let bPlaced = 0;
    for (let b = 0; b < 140 && bPlaced < 34; b++) {
      const ba = rand() * Math.PI * 2;
      const brad = 13.8 + rand() * 34;
      const bx = cx + Math.cos(ba) * brad;
      const bz = cz + Math.sin(ba) * brad;
      if (isNearGardenWalk(bx, bz)) continue;
      const rSize = 0.52 + rand() * 0.42;
      const rock = new THREE.SphereGeometry(rSize, 12, 8);
      const rPos = rock.attributes.position;
      for (let vi = 0; vi < rPos.count; vi++) {
        const vx = rPos.getX(vi);
        const vy = rPos.getY(vi);
        const vz = rPos.getZ(vi);
        const len = Math.hypot(vx, vy, vz) || 1;
        const nx = vx / len;
        const ny = vy / len;
        const nz = vz / len;
        const disp =
          1.0 +
          0.22 * Math.sin(nx * 5.8 + b) * Math.cos(nz * 5.1 - b) +
          0.14 * Math.cos((ny + nx) * 8.2 + b * 0.7);
        rPos.setXYZ(vi, vx * disp * 1.35, vy * disp * 0.62, vz * disp * 1.15);
      }
      rock.computeVertexNormals();
      const ry = rand() * Math.PI * 2;
      rock.rotateY(ry);
      const by = getWindChimeSanctuaryHeight(bx, bz);
      rock.translate(bx, by + 0.1, bz);
      boulderParts.push(rock);

      // Soft sunken mossy turf mound nestled seamlessly around rock base (zero flat polygonal disc)
      const mossSkirt = new THREE.SphereGeometry(rSize * 1.18, 9, 6);
      mossSkirt.scale(1.25, 0.22, 1.1);
      mossSkirt.rotateY(ry);
      mossSkirt.translate(bx, by - 0.03, bz);
      mossCapParts.push(mossSkirt);
      bPlaced++;
    }
    if (boulderParts.length) {
      const boulderMat = new THREE.MeshStandardMaterial({
        color: '#888c7e',
        map: stonePbr.map,
        normalMap: stonePbr.normalMap,
        roughnessMap: stonePbr.roughnessMap,
        roughness: 0.9,
      });
      group.add(new THREE.Mesh(mergeNormalizedParts(boulderParts, true), boulderMat));
      const mossSkirtMat = new THREE.MeshStandardMaterial({
        color: '#2e582e',
        roughness: 0.94,
      });
      group.add(new THREE.Mesh(mergeNormalizedParts(mossCapParts, true), mossSkirtMat));
    }
    for (let l = 0; l < 6; l++) {
      const la = (l / 6) * Math.PI * 2 + 0.35;
      const lx = cx + Math.cos(la) * 13.5;
      const lz = cz + Math.sin(la) * 13.5;
      const ly = getWindChimeSanctuaryHeight(lx, lz);
      const basePed = new THREE.CylinderGeometry(0.32, 0.38, 0.24, 6);
      basePed.translate(lx, ly + 0.12, lz);
      const post = new THREE.CylinderGeometry(0.15, 0.2, 1.12, 6);
      post.translate(lx, ly + 0.8, lz);
      const platform = new THREE.CylinderGeometry(0.36, 0.28, 0.14, 6);
      platform.translate(lx, ly + 1.38, lz);
      const cap = new THREE.ConeGeometry(0.58, 0.4, 6);
      cap.translate(lx, ly + 1.96, lz);
      const finial = new THREE.SphereGeometry(0.08, 8, 6);
      finial.translate(lx, ly + 2.18, lz);
      toroParts.push(basePed, post, platform, cap, finial);
      // 4 carved granite firebox corner mullions around warm glowing paper chamber
      for (const mx of [-0.18, 0.18]) {
        for (const mz of [-0.18, 0.18]) {
          const mullion = new THREE.BoxGeometry(0.08, 0.42, 0.08);
          mullion.translate(lx + mx, ly + 1.64, lz + mz);
          toroParts.push(mullion);
        }
      }
      const coreGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), lanternGlowMat);
      coreGlow.position.set(lx, ly + 1.64, lz);
      group.add(coreGlow);
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(stepperParts, true), stepperMat));
    group.add(new THREE.Mesh(mergeNormalizedParts(toroParts, true), toroGraniteMat));

    // Rich fallen sakura petal carpet drifts across mossy lawn
    const fallenPetalGeo = new THREE.PlaneGeometry(0.11, 0.085);
    fallenPetalGeo.rotateX(-Math.PI / 2);
    const fallenPetalMat = new THREE.MeshStandardMaterial({
      color: '#ffd0e2',
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const fallenPetalInst = new THREE.InstancedMesh(fallenPetalGeo, fallenPetalMat, 1600);
    fallenPetalInst.name = 'SakuraGardenGroundBlossoms';
    for (let f = 0; f < 1600; f++) {
      const a = rand() * Math.PI * 2;
      const rad = 9.5 + Math.sqrt(rand()) * 48;
      const fx = cx + Math.cos(a) * rad;
      const fz = cz + Math.sin(a) * rad;
      dummy.position.set(fx, getWindChimeSanctuaryHeight(fx, fz) + 0.035, fz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.75);
      dummy.updateMatrix();
      fallenPetalInst.setMatrixAt(f, dummy.matrix);
    }
    fallenPetalInst.matrixAutoUpdate = false;
    fallenPetalInst.instanceMatrix.needsUpdate = true;
    group.add(fallenPetalInst);

    // Dense multi-layered botanical Azalea & Hydrangea bushes framing paths & boulders
    const azaleaLeafGeo = createBotanicalCanopyCardClusterGeometry(1.55, 0.95, 0.38);
    const azaleaBloomGeo = createBotanicalCanopyCardClusterGeometry(1.32, 0.82, 0.46);
    const azaleaLeafMat = new THREE.MeshStandardMaterial({
      color: '#34632c',
      map: tex.bambooLeafSpray,
      alphaTest: 0.26,
      side: THREE.DoubleSide,
      roughness: 0.78,
    });
    const azaleaBloomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tex.sakuraBlossomSpray,
      alphaTest: 0.26,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    const azaleaLeafInst = new THREE.InstancedMesh(azaleaLeafGeo, azaleaLeafMat, 240);
    const azaleaBloomInst = new THREE.InstancedMesh(azaleaBloomGeo, azaleaBloomMat, 240);
    const azaleaTints = [
      new THREE.Color('#ffbcd8'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#f47bb0'),
      new THREE.Color('#c8b6f6'),
    ];
    let azPlaced = 0;
    for (let az = 0; az < 900 && azPlaced < 240; az++) {
      const aa = rand() * Math.PI * 2;
      const ar = 12.8 + rand() * 34;
      const ax = cx + Math.cos(aa) * ar;
      const azz = cz + Math.sin(aa) * ar;
      if (isNearGardenWalk(ax, azz) && Math.hypot(ax - cx, azz - cz) < 13.0) continue;
      // Keep direct center of stepping stone path clear (2.0m) while hugging both path edges!
      let onStone = false;
      for (const [wx, wz] of walkNodes) {
        if (Math.hypot(ax - wx, azz - wz) < 2.1) {
          onStone = true;
          break;
        }
      }
      if (onStone) continue;
      dummy.position.set(ax, getWindChimeSanctuaryHeight(ax, azz) - 0.05, azz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.65);
      dummy.updateMatrix();
      azaleaLeafInst.setMatrixAt(azPlaced, dummy.matrix);
      azaleaBloomInst.setMatrixAt(azPlaced, dummy.matrix);
      azaleaBloomInst.setColorAt(azPlaced, azaleaTints[azPlaced % azaleaTints.length]);
      azPlaced++;
    }
    azaleaLeafInst.count = azPlaced;
    azaleaBloomInst.count = azPlaced;
    azaleaLeafInst.matrixAutoUpdate = false;
    azaleaBloomInst.matrixAutoUpdate = false;
    azaleaLeafInst.instanceMatrix.needsUpdate = true;
    azaleaBloomInst.instanceMatrix.needsUpdate = true;
    if (azaleaBloomInst.instanceColor) azaleaBloomInst.instanceColor.needsUpdate = true;
    group.add(azaleaLeafInst, azaleaBloomInst);

    // Rich Kyoto moss & fern ground cover tufts across the Sakura tea meadow (zero bare pale lawn!)
    const turfGeo = createBotanicalCanopyCardClusterGeometry(1.25, 0.56, 0.2);
    const turfMat = new THREE.MeshStandardMaterial({
      color: '#46743c',
      emissive: '#142a10',
      emissiveIntensity: 0.18,
      map: tex.bambooLeafSpray,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    const turfInst = new THREE.InstancedMesh(turfGeo, turfMat, 840);
    let gtPlaced = 0;
    for (let gt = 0; gt < 1600 && gtPlaced < 840; gt++) {
      const ga = rand() * Math.PI * 2;
      const gr = 11 + Math.sqrt(rand()) * 42;
      const gx = cx + Math.cos(ga) * gr;
      const gz = cz + Math.sin(ga) * gr;
      let onStone = false;
      for (const [wx, wz] of walkNodes) {
        if (Math.hypot(gx - wx, gz - wz) < 1.8) {
          onStone = true;
          break;
        }
      }
      if (onStone) continue;
      dummy.position.set(gx, getWindChimeSanctuaryHeight(gx, gz) - 0.04, gz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.6 + rand() * 0.55);
      dummy.updateMatrix();
      turfInst.setMatrixAt(gtPlaced, dummy.matrix);
      gtPlaced++;
    }
    turfInst.count = gtPlaced;
    turfInst.matrixAutoUpdate = false;
    turfInst.instanceMatrix.needsUpdate = true;
    group.add(turfInst);

    // Furin Chimes ONLY attached cleanly under Tea Pavilion Eaves & 4 Wooden Pergola Frames (ZERO floating sky chimes!)
    const sakuraChimeMatrices: THREE.Matrix4[] = [];
    const furinColors: THREE.Color[] = [];
    const palette = [
      new THREE.Color('#f4d03f'),
      new THREE.Color('#6f3a20'),
      new THREE.Color('#1f7a4c'),
      new THREE.Color('#3b7a9e'),
      new THREE.Color('#1d2e4c'),
    ];
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const fx = cx + Math.cos(a) * 6.35;
      const fz = cz + Math.sin(a) * 6.35;
      dummy.position.set(fx, pavY + 4.18, fz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(1.3);
      dummy.updateMatrix();
      sakuraChimeMatrices.push(dummy.matrix.clone());
      furinColors.push(palette[k % palette.length]);
    }
    const pergolaAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    const pergolaBeamParts: THREE.BufferGeometry[] = [];
    for (let p = 0; p < pergolaAngles.length; p++) {
      const pa = pergolaAngles[p];
      const px = cx + Math.cos(pa) * 19;
      const pz = cz + Math.sin(pa) * 19;
      const py = getWindChimeSanctuaryHeight(px, pz);
      const postL = new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8);
      postL.translate(-2.8, 2.1, 0);
      const postR = new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8);
      postR.translate(2.8, 2.1, 0);
      const plinthL = new THREE.BoxGeometry(0.68, 0.32, 0.68);
      plinthL.translate(-2.8, 0.16, 0);
      const plinthR = new THREE.BoxGeometry(0.68, 0.32, 0.68);
      plinthR.translate(2.8, 0.16, 0);
      const nukiBeam = new THREE.BoxGeometry(6.1, 0.18, 0.22);
      nukiBeam.translate(0, 3.65, 0);
      const kasagiRoof = this.createSolidPagodaRoofGeometry(7.6, 1.35, 6.4, 0.6, 0.42, 0.14, 0.16, 4, 2);
      kasagiRoof.translate(0, 4.18, 0);
      const archMerged = mergeNormalizedParts([postL, postR, plinthL, plinthR, nukiBeam, kasagiRoof], true);
      archMerged.rotateY(-pa + Math.PI / 2);
      archMerged.translate(px, py, pz);
      pergolaBeamParts.push(archMerged);

      // Warm glowing hanging paper lantern at each pergola corner
      const plX = px - Math.sin(pa) * 2.55;
      const plZ = pz + Math.cos(pa) * 2.55;
      const plLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.42, 8), lanternGlowMat);
      plLantern.position.set(plX, py + 3.45, plZ);
      group.add(plLantern);

      for (let c = -2; c <= 2; c++) {
        const perpX = -Math.sin(pa) * c * 1.05;
        const perpZ = Math.cos(pa) * c * 1.05;
        dummy.position.set(px + perpX, py + 3.92, pz + perpZ);
        dummy.rotation.set(0, -pa, 0);
        dummy.scale.setScalar(1.25);
        dummy.updateMatrix();
        sakuraChimeMatrices.push(dummy.matrix.clone());
        furinColors.push(palette[(p + c + 5) % palette.length]);
      }
    }
    group.add(new THREE.Mesh(mergeNormalizedParts(pergolaBeamParts, true), woodMat));
    const sakuraFurinInst = new THREE.InstancedMesh(
      this.createFurinBellGeometry('pinecone'),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        bumpMap: tex.furinIron.bumpMap,
        bumpScale: 0.02,
        roughnessMap: tex.furinIron.roughnessMap,
        metalness: 0.55,
        roughness: 0.4,
      }),
      sakuraChimeMatrices.length,
    );
    sakuraFurinInst.name = 'SakuraFurinChimes';
    for (let i = 0; i < sakuraChimeMatrices.length; i++) {
      sakuraFurinInst.setMatrixAt(i, sakuraChimeMatrices[i]);
      sakuraFurinInst.setColorAt(i, furinColors[i]);
    }
    sakuraFurinInst.instanceMatrix.needsUpdate = true;
    if (sakuraFurinInst.instanceColor) sakuraFurinInst.instanceColor.needsUpdate = true;
    group.add(sakuraFurinInst);
    this.registerChimeSway(sakuraFurinInst, sakuraChimeMatrices, 0.11, 2.1, cx, cz);

    // 3. 1,800 GPU-Animated Drifting Sakura Petals
    const petalCount = 1800;
    const petalGeo = new THREE.PlaneGeometry(0.11, 0.08);
    this.sakuraPetalMaterial = createSakuraPetalMaterial();
    const petalInst = new THREE.InstancedMesh(petalGeo, this.sakuraPetalMaterial, petalCount);
    petalInst.name = 'DriftingSakuraPetals';
    petalInst.frustumCulled = false;
    for (let i = 0; i < petalCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 200;
      const px = cx + Math.cos(ang) * rad;
      const pz = cz + Math.sin(ang) * rad;
      const py = getWindChimeSanctuaryHeight(px, pz) + 3.0 + rand() * 8.0;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(0.55 + rand() * 0.45);
      dummy.updateMatrix();
      petalInst.setMatrixAt(i, dummy.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;
    group.add(petalInst);

    this.scene.add(group);
  }
