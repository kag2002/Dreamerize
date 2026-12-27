import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createGhibliClothMaterial,
  getCoastlineZ,
  getGhibliRillCenterX,
  getGhibliRoadCenterX,
  getGhibliValleyHeight
} from '../../../shaders/ghibliValleyShader';
import {
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  applyVerticalAoColor,
  CottageSpec,
  createGableRoofGeometry,
  createHipRoofGeometry,
  createSculptedGraniteBoulderGeometry,
  GhibliValleyScene,
  mulberry32,
  PbrSceneAssets,
  prepareForMerge,
  scaleGeometryUvs
} from '../GhibliValleyScene';
import {
  addGambrelBargeboards,
  addGhibliCottageStyleAccents,
  createGambrelRoofGeometry,
  type CottageBucketKey
} from './cottageStyleCatalog';

export function buildVillageAndBakery(this: GhibliValleyScene, pbr: PbrSceneAssets, _windDir2D: THREE.Vector2): Array<{ x: number; y: number; z: number }> {
    const wallMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.creamPlaster.map,
        color: '#f5efe4',
        normalMap: pbr.creamPlaster.normalMap,
        normalScale: new THREE.Vector2(1.88, 1.88),
        roughnessMap: pbr.creamPlaster.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.creamPlaster.aoMap,
        aoMapIntensity: 0.96,
        vertexColors: true
      }),
      {
        macroScale: 0.28,
        mossHeight: 2.35,
        mossColor: '#48602c',
        dampRoughness: 0.56,
        dirtTint: '#4f3e2c'
      }
    );
    const terracottaMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.terracottaRoof.map,
        color: '#c98e76',
        normalMap: pbr.terracottaRoof.normalMap,
        normalScale: new THREE.Vector2(2.40, 2.40),
        roughnessMap: pbr.terracottaRoof.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.terracottaRoof.aoMap,
        aoMapIntensity: 1.0
      }),
      {
        macroScale: 0.30,
        mossHeight: -4.0,
        mossColor: '#4c682e',
        dampRoughness: 0.50,
        dirtTint: '#523a29'
      }
    );
    const tealRoofMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.tealRoof.map,
        color: '#7aa0a2',
        normalMap: pbr.tealRoof.normalMap,
        normalScale: new THREE.Vector2(2.35, 2.35),
        roughnessMap: pbr.tealRoof.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.tealRoof.aoMap,
        aoMapIntensity: 1.0
      }),
      {
        macroScale: 0.30,
        mossHeight: -4.0,
        mossColor: '#466634',
        dampRoughness: 0.50,
        dirtTint: '#3e4238'
      }
    );
    const slateRoofMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.tealRoof.map,
        color: '#445866',
        normalMap: pbr.tealRoof.normalMap,
        normalScale: new THREE.Vector2(2.35, 2.35),
        roughnessMap: pbr.tealRoof.roughnessMap,
        roughness: 0.94,
        aoMap: pbr.tealRoof.aoMap,
        aoMapIntensity: 1.0
      }),
      {
        macroScale: 0.30,
        mossHeight: -4.0,
        mossColor: '#445e34',
        dampRoughness: 0.48,
        dirtTint: '#2a353d'
      }
    );
    const emeraldRoofMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.tealRoof.map,
        color: '#3a8a68',
        normalMap: pbr.tealRoof.normalMap,
        normalScale: new THREE.Vector2(2.35, 2.35),
        roughnessMap: pbr.tealRoof.roughnessMap,
        roughness: 0.94,
        aoMap: pbr.tealRoof.aoMap,
        aoMapIntensity: 1.0
      }),
      {
        macroScale: 0.30,
        mossHeight: -4.0,
        mossColor: '#366640',
        dampRoughness: 0.48,
        dirtTint: '#254a3a'
      }
    );
    const cedarCladdingMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#664a35',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.9, 1.9),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 0.96,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.96
      }),
      {
        macroScale: 0.32,
        mossHeight: 2.0,
        mossColor: '#3f5a28',
        dampRoughness: 0.50,
        dirtTint: '#362519'
      }
    );
    const stoneMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.stoneMasonry.map,
        normalMap: pbr.stoneMasonry.normalMap,
        normalScale: new THREE.Vector2(1.68, 1.68),
        roughnessMap: pbr.stoneMasonry.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.stoneMasonry.aoMap,
        aoMapIntensity: 0.94
      }),
      {
        macroScale: 0.24,
        mossHeight: 2.85,
        mossColor: '#42642c',
        dampRoughness: 0.38,
        dirtTint: '#4d4132'
      }
    );
    const woodMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#c4a88a',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 1.0,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.92
      }),
      {
        macroScale: 0.32,
        mossHeight: -4.0,
        mossColor: '#3f5a28',
        dampRoughness: 0.45,
        dirtTint: '#3d2c1e'
      }
    );
    // Deep dark reflective architectural glass panes over warm golden interior glow
    const windowGlassMat = new THREE.MeshStandardMaterial({
      color: '#081420',
      roughness: 0.06,
      metalness: 0.88,
      envMapIntensity: 2.6,
      transparent: true,
      opacity: 0.56
    });
    // Warm golden interior curtains & hearth light glowing softly through cottage panes
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a3',
      emissive: new THREE.Color('#ff9d3b'),
      emissiveIntensity: 0.92,
      roughness: 0.72
    });
    this.cottageWindowGlowMat = windowGlowMat;
    const interiorRoomMat = new THREE.MeshStandardMaterial({
      color: '#1b110b',
      roughness: 0.94
    });
    const ironHingeMat = new THREE.MeshStandardMaterial({
      color: '#232830',
      roughness: 0.42,
      metalness: 0.68
    });
    const shutterMat = applyWorldSpaceWeathering(
      new THREE.MeshStandardMaterial({
        map: pbr.timberWood.map,
        color: '#4e787e',
        normalMap: pbr.timberWood.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: pbr.timberWood.roughnessMap,
        roughness: 0.80,
        aoMap: pbr.timberWood.aoMap,
        aoMapIntensity: 0.92
      }),
      {
        macroScale: 0.35,
        mossHeight: -4.0,
        mossColor: '#3a5b32',
        dampRoughness: 0.52,
        dirtTint: '#2b4046'
      }
    );
    const sailCanvasMat = new THREE.MeshStandardMaterial({
      map: pbr.wovenCanvas.map,
      color: '#e8dec8',
      normalMap: pbr.wovenCanvas.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.92,
      side: THREE.DoubleSide
    });
    const strawMat = new THREE.MeshStandardMaterial({
      map: pbr.wovenCanvas.map,
      color: '#b8964e',
      normalMap: pbr.wovenCanvas.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.94
    });
    const flowerClusterMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.76
    });

    const buckets: Record<CottageBucketKey, THREE.BufferGeometry[]> = {
      wall: [],
      terracotta: [],
      teal: [],
      slate: [],
      emerald: [],
      cedar: [],
      stone: [],
      wood: [],
      glass: [],
      glow: [],
      interior: [],
      shutter: [],
      iron: [],
      canvas: [],
      straw: [],
      flowers: []
    };

    const addPart = (
      bucket: CottageBucketKey,
      geo: THREE.BufferGeometry,
      localPos: [number, number, number],
      parentMat: THREE.Matrix4,
      localRot?: [number, number, number],
      vertexHexColor?: string
    ) => {
      const m = new THREE.Matrix4();
      if (localRot) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(localRot[0], localRot[1], localRot[2]));
        m.compose(new THREE.Vector3(localPos[0], localPos[1], localPos[2]), q, new THREE.Vector3(1, 1, 1));
      } else {
        m.makeTranslation(localPos[0], localPos[1], localPos[2]);
      }
      if (geo.type === 'BoxGeometry') {
        const params = (geo as THREE.BoxGeometry).parameters;
        if (bucket === 'stone') {
          scaleGeometryUvs(
            geo,
            Math.max(0.28, Math.max(params.width, params.depth) * 0.36),
            Math.max(0.18, params.height * 0.36)
          );
        } else if (bucket === 'wood') {
          scaleGeometryUvs(
            geo,
            Math.max(0.45, Math.max(params.width, params.depth) * 0.65),
            Math.max(0.45, params.height * 0.65)
          );
        } else if (bucket === 'wall') {
          scaleGeometryUvs(
            geo,
            Math.max(0.8, Math.max(params.width, params.depth) * 0.45),
            Math.max(0.6, params.height * 0.45)
          );
        }
      }
      const worldMat = new THREE.Matrix4().multiplyMatrices(parentMat, m);
      const prepared = prepareForMerge(geo, worldMat, bucket === 'wall' || bucket === 'flowers');
      if (bucket === 'flowers' && vertexHexColor) {
        const cAttr = prepared.attributes.color;
        const col = new THREE.Color(vertexHexColor);
        for (let vi = 0; vi < cAttr.count; vi++) {
          cAttr.setXYZ(vi, col.r, col.g, col.b);
        }
        cAttr.needsUpdate = true;
      } else if (bucket === 'wall' && vertexHexColor) {
        const cAttr = prepared.attributes.color;
        const tint = new THREE.Color(vertexHexColor);
        for (let vi = 0; vi < cAttr.count; vi++) {
          cAttr.setXYZ(
            vi,
            cAttr.getX(vi) * tint.r,
            cAttr.getY(vi) * tint.g,
            cAttr.getZ(vi) * tint.b
          );
        }
        cAttr.needsUpdate = true;
      }
      buckets[bucket].push(prepared);
      geo.dispose();
    };

    /**
     * Photorealistic architectural casement window with:
     * - Chiseled stone lintel & projecting stone sill with corbel brackets
     * - Deep timber casement reveal
     * - Recessed dark reflective glass pane (metalness: 0.8, roughness: 0.15)
     * - Warm interior lit draped curtains & valance peeking behind the glass
     * - 3D wooden muntin bars & central mullion
     * - Open louvered shutters with angled slats & black wrought-iron strap hinges
     */
    const addFramedWindow = (
      localPos: [number, number, number],
      winW: number,
      winH: number,
      face: 'front' | 'back' | 'left' | 'right',
      parentMat: THREE.Matrix4,
      withShutters = false
    ) => {
      const rotY =
        face === 'front' ? 0 :
          face === 'back' ? Math.PI :
            face === 'left' ? Math.PI * 0.5 : -Math.PI * 0.5;
      const wMat = new THREE.Matrix4().multiplyMatrices(
        parentMat,
        new THREE.Matrix4().compose(
          new THREE.Vector3(localPos[0], localPos[1], localPos[2]),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
          new THREE.Vector3(1, 1, 1)
        )
      );

      const ft = 0.085;
      const revealD = 0.22;

      // 1. Chiseled stone lintel block above window + projecting stone sill & corbel brackets below
      addPart('stone', new THREE.BoxGeometry(winW + ft * 3.0, 0.15, 0.21), [0, winH * 0.5 + ft * 1.15, -0.05], wMat);
      addPart('stone', new THREE.BoxGeometry(winW + ft * 3.4, 0.12, 0.26), [0, -winH * 0.5 - ft * 0.55, -0.075], wMat);
      addPart('stone', new THREE.BoxGeometry(0.10, 0.13, 0.16), [-winW * 0.36, -winH * 0.5 - ft * 1.55, -0.045], wMat);
      addPart('stone', new THREE.BoxGeometry(0.10, 0.13, 0.16), [winW * 0.36, -winH * 0.5 - ft * 1.55, -0.045], wMat);

      // 2. Deep timber casement frame reveal
      addPart('wood', new THREE.BoxGeometry(winW + ft * 2.2, ft, revealD), [0, winH * 0.5 + ft * 0.35, -0.035], wMat);
      addPart('wood', new THREE.BoxGeometry(ft, winH + ft * 0.5, revealD), [-winW * 0.5 - ft * 0.35, 0, -0.035], wMat);
      addPart('wood', new THREE.BoxGeometry(ft, winH + ft * 0.5, revealD), [winW * 0.5 + ft * 0.35, 0, -0.035], wMat);

      // 3. Deep dark interior room backing + subtle side curtains BEHIND crisp reflective glass (-Z is outward)
      addPart('interior', new THREE.BoxGeometry(winW * 0.92, winH * 0.92, 0.02), [0, 0, 0.085], wMat);
      const curtW = winW * 0.19;
      addPart('glow', new THREE.BoxGeometry(curtW, winH * 0.84, 0.02), [-winW * 0.35, 0, 0.058], wMat);
      addPart('glow', new THREE.BoxGeometry(curtW, winH * 0.84, 0.02), [winW * 0.35, 0, 0.058], wMat);
      addPart('glow', new THREE.BoxGeometry(winW * 0.86, winH * 0.11, 0.02), [0, winH * 0.38, 0.058], wMat);
      addPart('glass', new THREE.BoxGeometry(winW * 0.94, winH * 0.94, 0.018), [0, 0, 0.020], wMat);

      // 4. Projecting 3D wooden muntin bars & central casement mullion in front of the glass
      addPart('wood', new THREE.BoxGeometry(0.048, winH, 0.085), [0, 0, -0.012], wMat);
      addPart('wood', new THREE.BoxGeometry(winW, 0.042, 0.08), [0, winH * 0.14, -0.010], wMat);
      addPart('wood', new THREE.BoxGeometry(winW, 0.038, 0.075), [0, -winH * 0.20, -0.010], wMat);
      if (winW > 1.05) {
        addPart('wood', new THREE.BoxGeometry(0.038, winH, 0.075), [-winW * 0.26, 0, -0.010], wMat);
        addPart('wood', new THREE.BoxGeometry(0.038, winH, 0.075), [winW * 0.26, 0, -0.010], wMat);
      }

      // 5. Open louvered shutters with angled 3D louver slats & black wrought-iron strap hinges
      if (withShutters) {
        const shW = winW * 0.40;
        for (const side of [-1, 1]) {
          const sx = side * (winW * 0.5 + ft + shW * 0.5);
          // Outer shutter frame panel
          addPart('shutter', new THREE.BoxGeometry(shW, winH + 0.04, 0.048), [sx, 0, -0.032], wMat);
          // 5 angled horizontal louver slats
          for (let sl = -2; sl <= 2; sl++) {
            addPart(
              'shutter',
              new THREE.BoxGeometry(shW * 0.84, 0.042, 0.068),
              [sx, sl * (winH * 0.17), -0.038],
              wMat,
              [0.38, 0, 0]
            );
          }
          // Wrought-iron strap hinges & S-hook shutter dog
          const hingeX = side * (winW * 0.5 + ft + shW * 0.24);
          addPart('iron', new THREE.BoxGeometry(shW * 0.56, 0.038, 0.068), [hingeX, winH * 0.34, -0.038], wMat);
          addPart('iron', new THREE.BoxGeometry(shW * 0.56, 0.038, 0.068), [hingeX, -winH * 0.34, -0.038], wMat);
          addPart('iron', new THREE.BoxGeometry(0.04, 0.09, 0.072), [sx + side * shW * 0.35, -winH * 0.42, -0.038], wMat);
        }
      }
    };

    const addRoofBargeboardsAndRafters = (
      rw: number,
      rh: number,
      rd: number,
      roofY: number,
      roofType: 'gable' | 'hip',
      parentMat: THREE.Matrix4,
      isDormer = false,
      roofBucket: CottageBucketKey = 'terracotta'
    ) => {
      if (roofType === 'gable') {
        const slopeAng = Math.atan2(rh, rw * 0.5);
        const slopeLen = Math.hypot(rw * 0.5, rh) + 0.18;
        const boardH = isDormer ? 0.12 : 0.19;
        const boardD = isDormer ? 0.09 : 0.14;
        // Front & back gable bargeboards + soffit fascia + timber ridge beam + 3D overlapping barrel ridge cap tiles
        for (const gz of [-rd * 0.5 + 0.03, rd * 0.5 - 0.03]) {
          addPart('wood', new THREE.BoxGeometry(slopeLen, boardH, boardD), [-rw * 0.25, roofY + rh * 0.5 - 0.04, gz], parentMat, [0, 0, slopeAng]);
          addPart('wood', new THREE.BoxGeometry(slopeLen, boardH, boardD), [rw * 0.25, roofY + rh * 0.5 - 0.04, gz], parentMat, [0, 0, -slopeAng]);
        }
        addPart('wood', new THREE.BoxGeometry(0.16, 0.18, rd + 0.22), [0, roofY + rh + 0.02, 0], parentMat);
        const ridgeStep = isDormer ? 0.26 : 0.32;
        const capR = isDormer ? 0.09 : 0.125;
        for (let rz = -rd * 0.5 + 0.14; rz <= rd * 0.5 - 0.10; rz += ridgeStep) {
          addPart(
            roofBucket,
            new THREE.CylinderGeometry(capR * 0.88, capR, ridgeStep + 0.08, 8, 1, false, -Math.PI * 0.5, Math.PI),
            [0, roofY + rh + 0.07, rz],
            parentMat,
            [Math.PI * 0.5, 0, 0]
          );
        }
        if (!isDormer) {
          addPart('wood', new THREE.BoxGeometry(0.11, 0.42, 0.11), [0, roofY + rh + 0.20, -rd * 0.5 + 0.04], parentMat);
          // Deep modeled timber under-eave fascia & thicker exposed rafter tails beneath both eaves + 3D eave tile caps
          addPart('wood', new THREE.BoxGeometry(0.14, 0.16, rd + 0.06), [-rw * 0.5 + 0.10, roofY - 0.04, 0], parentMat);
          addPart('wood', new THREE.BoxGeometry(0.14, 0.16, rd + 0.06), [rw * 0.5 - 0.10, roofY - 0.04, 0], parentMat);
          for (let rz = -rd * 0.45; rz <= rd * 0.45 + 0.01; rz += 0.56) {
            addPart('wood', new THREE.BoxGeometry(0.52, 0.11, 0.095), [-rw * 0.5 + 0.16, roofY - 0.05, rz], parentMat, [0, 0, slopeAng]);
            addPart('wood', new THREE.BoxGeometry(0.52, 0.11, 0.095), [rw * 0.5 - 0.16, roofY - 0.05, rz], parentMat, [0, 0, -slopeAng]);
          }
          for (let rz = -rd * 0.46; rz <= rd * 0.46 + 0.01; rz += 0.34) {
            addPart(roofBucket, new THREE.CylinderGeometry(0.08, 0.095, 0.24, 6), [-rw * 0.5 + 0.06, roofY + 0.03, rz], parentMat, [0, 0, Math.PI * 0.5 - slopeAng]);
            addPart(roofBucket, new THREE.CylinderGeometry(0.08, 0.095, 0.24, 6), [rw * 0.5 - 0.06, roofY + 0.03, rz], parentMat, [0, 0, -Math.PI * 0.5 + slopeAng]);
          }
        }
      } else {
        // Hip roof 3D modeled ridge cap tiles + 4 diagonal hip seam cap tiles + deep eave fascia & exposed rafter tails
        const ridgeHalf = Math.max(0.2, (rw - rd * 0.55) * 0.5);
        for (let rx = -ridgeHalf + 0.12; rx <= ridgeHalf - 0.10; rx += 0.30) {
          addPart(
            roofBucket,
            new THREE.CylinderGeometry(0.105, 0.12, 0.36, 8, 1, false, -Math.PI * 0.5, Math.PI),
            [rx, roofY + rh + 0.06, 0],
            parentMat,
            [0, 0, Math.PI * 0.5]
          );
        }
        // 4 Hip seam cap tile runs from each roof corner up to ridge ends
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const p0 = new THREE.Vector3(sx * rw * 0.5, roofY, sz * rd * 0.5);
            const p1 = new THREE.Vector3(sx * ridgeHalf, roofY + rh, 0);
            const hipSteps = 6;
            for (let hs = 0; hs < hipSteps; hs++) {
              const t = (hs + 0.5) / hipSteps;
              const hp = p0.clone().lerp(p1, t);
              const dir = p1.clone().sub(p0).normalize();
              const yaw = Math.atan2(dir.x, dir.z);
              const pitch = Math.asin(dir.y);
              addPart(roofBucket, new THREE.CylinderGeometry(0.085, 0.105, 0.36, 7), [hp.x, hp.y + 0.04, hp.z], parentMat, [Math.PI * 0.5 - pitch, yaw, 0]);
            }
          }
        }
        addPart('wood', new THREE.BoxGeometry(0.14, 0.14, rd + 0.04), [-rw * 0.5 + 0.10, roofY - 0.04, 0], parentMat);
        addPart('wood', new THREE.BoxGeometry(0.14, 0.14, rd + 0.04), [rw * 0.5 - 0.10, roofY - 0.04, 0], parentMat);
        addPart('wood', new THREE.BoxGeometry(rw + 0.04, 0.14, 0.14), [0, roofY - 0.04, -rd * 0.5 + 0.10], parentMat);
        addPart('wood', new THREE.BoxGeometry(rw + 0.04, 0.14, 0.14), [0, roofY - 0.04, rd * 0.5 - 0.10], parentMat);
        for (let rz = -rd * 0.43; rz <= rd * 0.43 + 0.01; rz += 0.58) {
          addPart('wood', new THREE.BoxGeometry(0.46, 0.10, 0.09), [-rw * 0.5 + 0.14, roofY - 0.04, rz], parentMat, [0, 0, 0.52]);
          addPart('wood', new THREE.BoxGeometry(0.46, 0.10, 0.09), [rw * 0.5 - 0.14, roofY - 0.04, rz], parentMat, [0, 0, -0.52]);
        }
        for (let rx = -rw * 0.43; rx <= rw * 0.43 + 0.01; rx += 0.58) {
          addPart('wood', new THREE.BoxGeometry(0.09, 0.10, 0.46), [rx, roofY - 0.04, -rd * 0.5 + 0.14], parentMat, [-0.52, 0, 0]);
          addPart('wood', new THREE.BoxGeometry(0.09, 0.10, 0.46), [rx, roofY - 0.04, rd * 0.5 - 0.14], parentMat, [0.52, 0, 0]);
        }
      }
    };

    const addChimneyPot = (cx: number, topY: number, cz: number, parentMat: THREE.Matrix4) => {
      addPart('terracotta', new THREE.CylinderGeometry(0.13, 0.16, 0.44, 10), [cx, topY + 0.22, cz], parentMat);
      addPart('terracotta', new THREE.CylinderGeometry(0.17, 0.15, 0.08, 10), [cx, topY + 0.42, cz], parentMat);
    };

    const chimneyPositions: Array<{ x: number; y: number; z: number }> = [];

    // -------------------------------------------------------------------------
    // 1. Hero Ghibli Windmill Bakery at (12.5, -10.5)
    // -------------------------------------------------------------------------
    {
      const bx = 12.5;
      const bz = -10.5;
      const by = getGhibliValleyHeight(bx, bz) - 0.15;
      const bakeryRot = 2.24;
      const bakeryMat = new THREE.Matrix4().compose(
        new THREE.Vector3(bx, by, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bakeryRot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.exclusionCircles.push({ x: bx, z: bz, r: 6.4 });
      this.exclusionCircles.push({ x: bx - 4.1, z: bz - 1.8, r: 2.8 });

      const w = 5.6;
      const h = 4.6;
      const d = 4.6;
      this.contactAoSpots.push({ x: bx, z: bz, rx: 4.3, rz: 3.8, rotY: bakeryRot, strength: 0.52 });

      // Carved stone plinth + beveled water-table cap molding + corner quoin blocks
      addPart('stone', new THREE.BoxGeometry(6.2, 1.5, 5.2), [0, -0.35, 0], bakeryMat);
      addPart('stone', new THREE.BoxGeometry(6.38, 0.16, 5.38), [0, 0.41, 0], bakeryMat);
      for (const qx of [-w * 0.5, w * 0.5]) {
        for (const qz of [-d * 0.5, d * 0.5]) {
          for (let qy = 0.72; qy <= 2.32; qy += 0.52) {
            addPart('stone', new THREE.BoxGeometry(0.32, 0.24, 0.32), [qx, qy, qz], bakeryMat);
          }
        }
      }

      // Main 2-story bakery cream stucco body with baked bottom/eave Contact AO
      const bodyGeo = applyVerticalAoColor(new THREE.BoxGeometry(w, h, d, 1, 4, 1), -h * 0.5, h * 0.5, 0.72, 1.0);
      addPart('wall', bodyGeo, [0, h * 0.5 + 0.4, 0], bakeryMat);

      // Half-timber framing beams + diagonal gable braces matching reference
      for (const cx of [-w * 0.5, 0, w * 0.5]) {
        for (const cz of [-d * 0.5, d * 0.5]) {
          addPart('wood', new THREE.BoxGeometry(0.22, h, 0.22), [cx, h * 0.5 + 0.4, cz], bakeryMat);
        }
      }
      addPart('wood', new THREE.BoxGeometry(w + 0.2, 0.22, d + 0.2), [0, 2.7, 0], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.20, 0.20, d + 0.2), [-w * 0.5, 4.95, 0], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.20, 0.20, d + 0.2), [w * 0.5, 4.95, 0], bakeryMat);

      // Steep terracotta barrel-tile gable roof with deep modeled overhang, bargeboards & exposed rafter tails
      addPart('terracotta', createGableRoofGeometry(w + 1.08, 2.55, d + 1.08), [0, h + 0.34, 0], bakeryMat);
      addRoofBargeboardsAndRafters(w + 1.08, 2.55, d + 1.08, h + 0.34, 'gable', bakeryMat, false);

      // Cozy dormer window facing front (-Z local)
      const dormerWall = applyVerticalAoColor(new THREE.BoxGeometry(1.3, 1.05, 1.1), -0.52, 0.52, 0.78, 1.0);
      addPart('wall', dormerWall, [-1.1, h + 1.1, -1.2], bakeryMat);
      addPart('terracotta', createGableRoofGeometry(1.55, 0.65, 1.3), [-1.1, h + 1.62, -1.2], bakeryMat);
      addRoofBargeboardsAndRafters(1.55, 0.65, 1.3, h + 1.62, 'gable', new THREE.Matrix4().multiplyMatrices(bakeryMat, new THREE.Matrix4().makeTranslation(-1.1, 0, -1.2)), true);
      addFramedWindow([-1.1, h + 1.08, -1.76], 0.64, 0.54, 'front', bakeryMat);

      // Shopfront timber awning + framed wooden door + 4-step stone garden stairs + framed multi-pane windows
      addPart('wood', new THREE.BoxGeometry(3.5, 0.14, 1.35), [0.3, 2.45, -d * 0.5 - 0.65], bakeryMat, [0.22, 0, 0]);
      addPart('wood', new THREE.BoxGeometry(0.14, 2.1, 0.14), [-1.25, 1.4, -d * 0.5 - 1.15], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.14, 2.1, 0.14), [1.85, 1.4, -d * 0.5 - 1.15], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(1.02, 1.95, 0.12), [-0.85, 1.38, -d * 0.5 - 0.04], bakeryMat);
      for (let st = 0; st < 4; st++) {
        addPart('stone', new THREE.BoxGeometry(1.65 - st * 0.06, 0.16, 0.34), [-0.85, 0.40 - st * 0.13, -d * 0.5 - 0.25 - st * 0.30], bakeryMat);
      }
      addPart('stone', new THREE.BoxGeometry(0.22, 0.58, 1.15), [-1.72, 0.26, -d * 0.5 - 0.68], bakeryMat);
      addPart('stone', new THREE.BoxGeometry(0.22, 0.58, 1.15), [0.02, 0.26, -d * 0.5 - 0.68], bakeryMat);
      addPart('glow', new THREE.BoxGeometry(0.40, 0.46, 0.03), [-0.85, 1.75, -d * 0.5 - 0.075], bakeryMat);
      addPart('glass', new THREE.BoxGeometry(0.46, 0.52, 0.025), [-0.85, 1.75, -d * 0.5 - 0.10], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.035, 0.52, 0.04), [-0.85, 1.75, -d * 0.5 - 0.11], bakeryMat);
      addPart('wood', new THREE.BoxGeometry(0.46, 0.035, 0.04), [-0.85, 1.75, -d * 0.5 - 0.11], bakeryMat);

      addFramedWindow([1.05, 1.58, -d * 0.5 - 0.04], 1.35, 1.05, 'front', bakeryMat, false);
      addFramedWindow([-1.15, 3.68, -d * 0.5 - 0.04], 0.92, 0.82, 'front', bakeryMat, true);
      addFramedWindow([1.15, 3.68, -d * 0.5 - 0.04], 0.92, 0.82, 'front', bakeryMat, true);
      addFramedWindow([-w * 0.5 - 0.04, 1.65, 0.0], 1.1, 0.92, 'left', bakeryMat, true);
      addFramedWindow([-w * 0.5 - 0.04, 3.65, 0.0], 0.92, 0.82, 'left', bakeryMat, true);
      addFramedWindow([0.0, 1.65, d * 0.5 + 0.04], 1.05, 0.86, 'back', bakeryMat, true);
      addFramedWindow([0.0, 3.65, d * 0.5 + 0.04], 0.92, 0.80, 'back', bakeryMat, false);

      // Lush botanical flower boxes under bakery windows (irregular leafy tufts + small wildflower clusters)
      const floralPalette = ['#d85a7f', '#f4c852', '#f7f1e3', '#e07254', '#c95c8c'];
      for (const fbx of [-1.15, 1.15]) {
        addPart('wood', new THREE.BoxGeometry(1.25, 0.22, 0.32), [fbx, 3.06, -d * 0.5 - 0.18], bakeryMat);
        for (let b = -4; b <= 4; b++) {
          const bx = fbx + b * 0.12;
          const bzOff = (b % 2) * 0.04;
          addPart('flowers', new THREE.DodecahedronGeometry(0.08, 0), [bx, 3.19, -d * 0.5 - 0.18 + bzOff], bakeryMat, [b * 0.5, b * 0.7, 0], '#3b6e28');
          addPart('flowers', new THREE.DodecahedronGeometry(0.055, 0), [bx + (b % 2) * 0.03, 3.25 + (b % 2) * 0.03, -d * 0.5 - 0.19 - bzOff], bakeryMat, [b * 0.4, b * 0.9, 0], floralPalette[Math.abs(b) % floralPalette.length]);
        }
      }

      // Stone bakery chimney + twin terracotta chimney pots
      addPart('stone', new THREE.BoxGeometry(0.85, 3.4, 0.85), [1.9, h + 1.8, 1.3], bakeryMat);
      addPart('stone', new THREE.BoxGeometry(1.05, 0.22, 1.05), [1.9, h + 3.55, 1.3], bakeryMat);
      addChimneyPot(1.74, h + 3.66, 1.3, bakeryMat);
      addChimneyPot(2.06, h + 3.66, 1.3, bakeryMat);
      const chimLocal = new THREE.Vector3(1.9, h + 4.05, 1.3).applyMatrix4(bakeryMat);
      chimneyPositions.push({ x: chimLocal.x, y: chimLocal.y, z: chimLocal.z });

      // Full Tapered Weathered Stone Masonry Windmill Tower + Corbel Ring + Conical Terracotta Barrel-Tile Roof
      const towerLocalX = 3.95;
      const towerLocalZ = -2.1;
      const towerWorld = new THREE.Vector3(towerLocalX, 0, towerLocalZ).applyMatrix4(bakeryMat);
      this.contactAoSpots.push({ x: towerWorld.x, z: towerWorld.z, rx: 2.8, rz: 2.8, rotY: 0, strength: 0.58 });

      const towerCyl = scaleGeometryUvs(new THREE.CylinderGeometry(1.26, 1.92, 9.6, 18, 4), 2.4, 2.2);
      addPart('stone', towerCyl, [towerLocalX, 4.3, towerLocalZ], bakeryMat);
      addPart('stone', new THREE.CylinderGeometry(2.05, 2.15, 0.65, 18), [towerLocalX, 0.10, towerLocalZ], bakeryMat);
      for (let cb = 0; cb < 12; cb++) {
        const cAng = (cb / 12) * Math.PI * 2;
        addPart('stone', new THREE.BoxGeometry(0.18, 0.28, 0.24), [towerLocalX + Math.cos(cAng) * 1.30, 8.74, towerLocalZ + Math.sin(cAng) * 1.30], bakeryMat, [0, -cAng, 0]);
      }
      addFramedWindow([towerLocalX, 5.2, towerLocalZ - 1.56], 0.50, 0.68, 'front', bakeryMat, false);
      addPart('wood', new THREE.CylinderGeometry(1.36, 1.36, 0.28, 16), [towerLocalX, 8.95, towerLocalZ], bakeryMat);
      const coneGeo = scaleGeometryUvs(new THREE.ConeGeometry(1.68, 2.45, 18), 4.2, 1.5);
      addPart('terracotta', coneGeo, [towerLocalX, 10.25, towerLocalZ], bakeryMat);

      // Rotating 4-Sail Windmill Hub mounted to tower facing forward (-Z local) with bowsprit spindle & tension stays
      const hubWorld = new THREE.Vector3(towerLocalX, 8.45, towerLocalZ - 1.48).applyMatrix4(bakeryMat);
      this.windmillSails = new THREE.Group();
      this.windmillSails.name = 'WindmillSails';
      this.windmillSails.position.copy(hubWorld);
      this.windmillSails.rotation.y = bakeryRot;

      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.72, 10), woodMat);
      hubCap.rotation.x = Math.PI / 2;
      hubCap.castShadow = true;
      this.windmillSails.add(hubCap);

      // Protruding central windshaft spindle nose supporting diagonal sail rigging cables
      const spindlePole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.10, 1.35, 8), woodMat);
      spindlePole.rotation.x = Math.PI / 2;
      spindlePole.position.z = -0.68;
      spindlePole.castShadow = true;
      this.windmillSails.add(spindlePole);

      const sailTimberGeos: THREE.BufferGeometry[] = [];
      const sailClothGeos: THREE.BufferGeometry[] = [];
      const sailRigGeos: THREE.BufferGeometry[] = [];
      for (let arm = 0; arm < 4; arm++) {
        const armAngle = (arm * Math.PI) / 2 + 0.35;
        const armMat = new THREE.Matrix4().makeRotationZ(armAngle);

        const spar = new THREE.BoxGeometry(0.16, 4.4, 0.14);
        spar.translate(0, 2.2, 0);
        sailTimberGeos.push(prepareForMerge(spar, armMat));
        spar.dispose();

        const outerRail = new THREE.BoxGeometry(0.08, 3.3, 0.08);
        outerRail.translate(0.95, 2.65, 0.05);
        sailTimberGeos.push(prepareForMerge(outerRail, armMat));
        outerRail.dispose();

        for (let r = 1.1; r <= 4.25; r += 0.78) {
          const rung = new THREE.BoxGeometry(1.02, 0.075, 0.09);
          rung.translate(0.48, r, 0.02);
          sailTimberGeos.push(prepareForMerge(rung, armMat));
          rung.dispose();
        }

        // Visibly cambered woven linen sailcloth stretched across the wooden lattice ribs
        const cloth = new THREE.PlaneGeometry(0.94, 3.25, 6, 10);
        const cPos = cloth.attributes.position;
        for (let vi = 0; vi < cPos.count; vi++) {
          const cx = cPos.getX(vi);
          const cy = cPos.getY(vi);
          const u = (cx + 0.47) / 0.94;
          const v = (cy + 1.625) / 3.25;
          const billow = Math.sin(u * Math.PI) * 0.13 + Math.sin(v * Math.PI * 5.0) * 0.022;
          cPos.setZ(vi, -billow);
        }
        cloth.computeVertexNormals();
        cloth.rotateY(0.18);
        cloth.translate(0.52, 2.65, -0.025);
        sailClothGeos.push(prepareForMerge(cloth, armMat));
        cloth.dispose();

        // Diagonal iron rigging stays from protruding windshaft nose to sail spar tip & cross-stay to next arm
        const tipLocal = new THREE.Vector3(0.0, 4.15, 0.0).applyMatrix4(armMat);
        const stayCurve = new THREE.LineCurve3(new THREE.Vector3(0, 0, -1.28), tipLocal);
        const stayGeo = new THREE.TubeGeometry(stayCurve, 4, 0.014, 4, false);
        sailRigGeos.push(prepareForMerge(stayGeo));
        stayGeo.dispose();

        const nextArmMat = new THREE.Matrix4().makeRotationZ(armAngle + Math.PI / 2);
        const nextTipLocal = new THREE.Vector3(0.0, 3.65, 0.0).applyMatrix4(nextArmMat);
        const rimTipLocal = new THREE.Vector3(0.0, 3.65, 0.0).applyMatrix4(armMat);
        const crossGeo = new THREE.TubeGeometry(new THREE.LineCurve3(rimTipLocal, nextTipLocal), 4, 0.011, 4, false);
        sailRigGeos.push(prepareForMerge(crossGeo));
        crossGeo.dispose();
      }
      const mergedTimber = mergeGeometries(sailTimberGeos, false);
      sailTimberGeos.forEach((g) => g.dispose());
      if (mergedTimber) {
        const m = new THREE.Mesh(mergedTimber, woodMat);
        m.castShadow = true;
        this.windmillSails.add(m);
      }

      const mergedCloth = mergeGeometries(sailClothGeos, false);
      sailClothGeos.forEach((g) => g.dispose());
      if (mergedCloth) {
        const m = new THREE.Mesh(mergedCloth, sailCanvasMat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.windmillSails.add(m);
      }

      const mergedSailRig = mergeGeometries(sailRigGeos, false);
      sailRigGeos.forEach((g) => g.dispose());
      if (mergedSailRig) {
        const m = new THREE.Mesh(mergedSailRig, ironHingeMat);
        m.castShadow = true;
        this.windmillSails.add(m);
      }

      this.scene.add(this.windmillSails);
    }

    // -------------------------------------------------------------------------
    // 1B. Bakery Terrace Cafe Tables with Parasols, Warm Lanterns, Flower Cart & Wooden Barrels
    // -------------------------------------------------------------------------
    {
      const cafeSpots: Array<[number, number, number]> = [
        [3.4, -14.8, 0.25],
        [6.1, -11.6, -0.35],
        [-1.3, -13.6, 0.55]
      ];
      // Warm hanging café terrace lanterns & iron bracket posts framing the bakery terrace
      for (const [lx, lz] of [
        [1.2, -10.4],
        [4.9, -15.9]
      ]) {
        const ly = getGhibliValleyHeight(lx, lz) + 0.03;
        const lMat = new THREE.Matrix4().makeTranslation(lx, ly, lz);
        this.contactAoSpots.push({ x: lx, z: lz, rx: 0.42, rz: 0.42, rotY: 0, strength: 0.55 });
        addPart('iron', new THREE.CylinderGeometry(0.055, 0.085, 2.65, 8), [0, 1.32, 0], lMat);
        addPart('iron', new THREE.BoxGeometry(0.52, 0.05, 0.05), [0.22, 2.58, 0], lMat);
        addPart('iron', new THREE.CylinderGeometry(0.16, 0.06, 0.10, 8), [0.46, 2.48, 0], lMat);
        addPart('glow', new THREE.SphereGeometry(0.11, 8, 6), [0.46, 2.34, 0], lMat);
      }
      for (const [tx, tz, rot] of cafeSpots) {
        const ty = getGhibliValleyHeight(tx, tz) + 0.03;
        const tMat = new THREE.Matrix4().compose(
          new THREE.Vector3(tx, ty, tz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        this.contactAoSpots.push({ x: tx, z: tz, rx: 1.55, rz: 1.35, rotY: rot, strength: 0.64 });

        // Cast-iron pedestal & round wooden tabletop
        addPart('iron', new THREE.CylinderGeometry(0.28, 0.34, 0.06, 10), [0, 0.03, 0], tMat);
        addPart('iron', new THREE.CylinderGeometry(0.05, 0.07, 0.72, 8), [0, 0.38, 0], tMat);
        addPart('wood', new THREE.CylinderGeometry(0.62, 0.62, 0.06, 14), [0, 0.75, 0], tMat);
        // Teacup & warm brioche plate on table
        addPart('wall', new THREE.CylinderGeometry(0.11, 0.08, 0.04, 8), [-0.18, 0.80, 0.12], tMat);
        addPart('terracotta', new THREE.SphereGeometry(0.075, 8, 6), [-0.18, 0.84, 0.12], tMat);

        // Two timber-and-iron bistro chairs flanking each table (with individual chair leg Contact AO)
        for (const cSide of [-1, 1]) {
          const cx = cSide * 0.78;
          const chWorld = new THREE.Vector3(cx, 0, 0).applyMatrix4(tMat);
          this.contactAoSpots.push({ x: chWorld.x, z: chWorld.z, rx: 0.44, rz: 0.44, rotY: rot, strength: 0.62 });
          addPart('wood', new THREE.BoxGeometry(0.42, 0.05, 0.42), [cx, 0.46, 0], tMat);
          addPart('wood', new THREE.BoxGeometry(0.05, 0.46, 0.42), [cx + cSide * 0.19, 0.70, 0], tMat);
          for (const lx of [-0.17, 0.17]) {
            for (const lz of [-0.17, 0.17]) {
              addPart('iron', new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6), [cx + lx, 0.23, lz], tMat);
            }
          }
        }

        // Octagonal canvas parasol with wooden mast & terracotta valance trim
        addPart('wood', new THREE.CylinderGeometry(0.035, 0.042, 2.25, 8), [0, 1.12, 0], tMat);
        addPart('canvas', new THREE.ConeGeometry(1.22, 0.48, 8), [0, 2.15, 0], tMat);
        addPart('terracotta', new THREE.CylinderGeometry(1.23, 1.25, 0.11, 8, 1, true), [0, 1.88, 0], tMat);
        addPart('wood', new THREE.SphereGeometry(0.06, 8, 6), [0, 2.42, 0], tMat);
      }

      // Vintage Two-Wheeled Wooden Flower Cart on the open cobblestone plaza at (5.3, -10.2)
      {
        const fx = 5.3;
        const fz = -10.2;
        const fy = getGhibliValleyHeight(fx, fz) + 0.04;
        const fMat = new THREE.Matrix4().compose(
          new THREE.Vector3(fx, fy, fz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.58, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        this.contactAoSpots.push({ x: fx, z: fz, rx: 1.55, rz: 1.10, rotY: 0.58, strength: 0.68 });
        for (const wz of [-0.52, 0.52]) {
          const wPos = new THREE.Vector3(0.22, 0, wz).applyMatrix4(fMat);
          this.contactAoSpots.push({ x: wPos.x, z: wPos.z, rx: 0.36, rz: 0.24, rotY: 0.58, strength: 0.66 });
        }

        // Cart bed, side rails, handles & front prop legs (raised cleanly so wheels sit on top of cobbles)
        addPart('wood', new THREE.BoxGeometry(1.48, 0.10, 0.92), [0, 0.58, 0], fMat);
        addPart('wood', new THREE.BoxGeometry(1.52, 0.22, 0.05), [0, 0.72, -0.44], fMat);
        addPart('wood', new THREE.BoxGeometry(1.52, 0.22, 0.05), [0, 0.72, 0.44], fMat);
        addPart('wood', new THREE.BoxGeometry(0.65, 0.06, 0.06), [-0.98, 0.62, -0.34], fMat, [0, 0, 0.12]);
        addPart('wood', new THREE.BoxGeometry(0.65, 0.06, 0.06), [-0.98, 0.62, 0.34], fMat, [0, 0, 0.12]);
        addPart('wood', new THREE.BoxGeometry(0.06, 0.56, 0.06), [-0.54, 0.28, -0.36], fMat);
        addPart('wood', new THREE.BoxGeometry(0.06, 0.56, 0.06), [-0.54, 0.28, 0.36], fMat);

        // Two true spoked wooden carriage wheels (iron tire hoop + wooden felloe rim + hub + 8 radial spokes)
        for (const wz of [-0.52, 0.52]) {
          addPart('iron', new THREE.TorusGeometry(0.37, 0.022, 8, 22), [0.22, 0.38, wz], fMat);
          addPart('wood', new THREE.TorusGeometry(0.34, 0.026, 8, 22), [0.22, 0.38, wz], fMat);
          addPart('wood', new THREE.CylinderGeometry(0.072, 0.072, 0.13, 10), [0.22, 0.38, wz], fMat, [Math.PI / 2, 0, 0]);
          addPart('iron', new THREE.CylinderGeometry(0.042, 0.042, 0.16, 8), [0.22, 0.38, wz], fMat, [Math.PI / 2, 0, 0]);
          for (let sp = 0; sp < 4; sp++) {
            addPart('wood', new THREE.CylinderGeometry(0.017, 0.017, 0.66, 6), [0.22, 0.38, wz], fMat, [0, 0, (sp * Math.PI) / 4]);
          }
        }

        // Tiered wooden crates with leafy green foliage tufts and small organic wildflower bouquets
        const cartPalette = ['#d85a7f', '#f4c852', '#f7f1e3', '#e07254', '#94b8f0', '#c95c8c'];
        addPart('wood', new THREE.BoxGeometry(1.26, 0.22, 0.34), [0.10, 0.72, -0.18], fMat);
        addPart('wood', new THREE.BoxGeometry(1.26, 0.28, 0.34), [0.10, 0.80, 0.18], fMat);
        for (let i = 0; i < 11; i++) {
          const cx = -0.42 + i * 0.105;
          const jz = Math.sin(i * 2.3) * 0.06;
          addPart('flowers', new THREE.DodecahedronGeometry(0.082, 0), [cx, 0.85, -0.18 + jz], fMat, [i * 0.5, i * 0.8, 0], '#3b6e28');
          addPart('flowers', new THREE.DodecahedronGeometry(0.055, 0), [cx + 0.02, 0.92 + (i % 3) * 0.025, -0.19 - jz], fMat, [i * 0.4, i * 1.1, 0], cartPalette[i % cartPalette.length]);
          addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [cx, 0.96, 0.18 - jz], fMat, [i * 0.7, i * 0.3, 0], '#356624');
          addPart('flowers', new THREE.DodecahedronGeometry(0.058, 0), [cx - 0.02, 1.04 + ((i + 1) % 3) * 0.025, 0.17 + jz], fMat, [i * 0.9, i * 0.6, 0], cartPalette[(i + 2) % cartPalette.length]);
        }
        addPart('terracotta', new THREE.CylinderGeometry(0.16, 0.12, 0.24, 8), [-0.46, 0.74, 0.0], fMat);
        addPart('flowers', new THREE.DodecahedronGeometry(0.09, 0), [-0.46, 0.87, 0.0], fMat, [0.4, 0.8, 0], '#3b6e28');
        addPart('flowers', new THREE.DodecahedronGeometry(0.065, 0), [-0.46, 0.94, 0.02], fMat, [0.8, 0.3, 0], '#f4c852');
      }

      // Weathered Wooden Stave Barrels & Provisions Crates beside the Bakery & Windmill
      const barrelSpots: Array<[number, number, number]> = [
        [8.2, -12.4, 1.0],
        [8.7, -11.8, 0.88],
        [7.6, -12.8, 0.82]
      ];
      for (const [brx, brz, s] of barrelSpots) {
        const bry = getGhibliValleyHeight(brx, brz) + 0.02;
        const brMat = new THREE.Matrix4().compose(
          new THREE.Vector3(brx, bry, brz),
          new THREE.Quaternion(),
          new THREE.Vector3(s, s, s)
        );
        addPart('wood', new THREE.CylinderGeometry(0.30, 0.30, 0.78, 12), [0, 0.39, 0], brMat);
        addPart('iron', new THREE.CylinderGeometry(0.312, 0.312, 0.045, 12), [0, 0.22, 0], brMat);
        addPart('iron', new THREE.CylinderGeometry(0.312, 0.312, 0.045, 12), [0, 0.56, 0], brMat);
      }
    }

    // -------------------------------------------------------------------------
    // 2. Town Hillside Cottages & Expanded Upper/Eastern Slope Cottages (10 Cottages!)
    // -------------------------------------------------------------------------
    const cottages: CottageSpec[] = [
      { x: -10.5, z: -16.5, w: 4.4, h: 3.4, d: 3.8, rotY: -2.36, archStyle: 'whisper-hilltop', roofStyle: 'slate', roofType: 'gambrel', wallTint: '#d4765a', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: -14.2, z: -22.5, w: 4.2, h: 2.9, d: 3.5, rotY: -2.55, archStyle: 'totoro-hybrid', roofStyle: 'terracotta', roofType: 'gable', wallTint: '#b6d0ba', chimney: true, flowerBox: true },
      { x: 18.2, z: -21.2, w: 4.6, h: 3.2, d: 3.8, rotY: 2.52, archStyle: 'koriko-timbered', roofStyle: 'teal', roofType: 'gable', wallTint: '#efd79e', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: 24.5, z: -2.2, w: 4.0, h: 2.8, d: 3.4, rotY: 2.35, archStyle: 'howl-meadow-stone', roofStyle: 'slate', roofType: 'hip', chimney: false, flowerBox: true },
      { x: -12.5, z: 27.0, w: 4.8, h: 3.1, d: 3.9, rotY: -0.45, archStyle: 'totoro-hybrid', roofStyle: 'terracotta', roofType: 'gable', wallTint: '#b6d0ba', chimney: true, dormer: true, flowerBox: true },
      { x: 23.6, z: 29.8, w: 4.1, h: 2.7, d: 3.4, rotY: 0.72, archStyle: 'howl-meadow-stone', roofStyle: 'slate', roofType: 'hip', chimney: false, flowerBox: true },
      // 4 Expanded Hillside Cottages along the Eastern & Upper Slopes
      { x: 31.5, z: -12.5, w: 4.6, h: 3.4, d: 3.8, rotY: 2.38, archStyle: 'whisper-hilltop', roofStyle: 'slate', roofType: 'gambrel', wallTint: '#d4765a', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: 34.0, z: 8.5, w: 4.3, h: 3.0, d: 3.6, rotY: 2.12, archStyle: 'ponyo-coastal', roofStyle: 'emerald', roofType: 'hip', wallTint: '#f6f4ec', chimney: true, flowerBox: true },
      { x: 26.5, z: 36.0, w: 4.7, h: 3.4, d: 3.9, rotY: 0.62, archStyle: 'koriko-timbered', roofStyle: 'terracotta', roofType: 'gable', wallTint: '#efd79e', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: -24.5, z: 38.0, w: 4.4, h: 3.1, d: 3.7, rotY: -0.56, archStyle: 'whisper-hilltop', roofStyle: 'slate', roofType: 'gambrel', wallTint: '#cf745c', chimney: true, flowerBox: true },
      // Extended Upper Road Cottages (z = 54..84)
      { x: 16.5, z: 58.0, w: 4.6, h: 3.2, d: 3.8, rotY: 0.72, archStyle: 'ponyo-coastal', roofStyle: 'emerald', roofType: 'gable', wallTint: '#f6f4ec', chimney: true, dormer: true, flowerBox: true },
      { x: -18.5, z: 72.0, w: 4.8, h: 3.4, d: 4.0, rotY: -0.68, archStyle: 'whisper-hilltop', roofStyle: 'slate', roofType: 'gambrel', wallTint: '#d4765a', chimney: true, flowerBox: true, stories: 2 },
      // 2 Scenic Distant Coastal Hillside Cottages along the Extended Bay Curve (East & West Bay Clusters)
      { x: 76.0, z: -15.5, w: 4.8, h: 3.4, d: 4.0, rotY: 2.58, archStyle: 'howl-meadow-stone', roofStyle: 'slate', roofType: 'hip', chimney: true, dormer: true, flowerBox: true, stories: 2 },
      { x: -91.0, z: -13.5, w: 4.6, h: 3.2, d: 3.8, rotY: -2.52, archStyle: 'ponyo-coastal', roofStyle: 'emerald', roofType: 'gable', wallTint: '#f6f4ec', chimney: true, dormer: true, flowerBox: true, stories: 2 }
    ];

    for (const c of cottages) {
      const cy = getGhibliValleyHeight(c.x, c.z) - 0.15;
      const cMat = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, cy, c.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      const extraWing =
        c.archStyle === 'totoro-hybrid' || c.archStyle === 'howl-meadow-stone' ? 1.65 :
          c.archStyle === 'ponyo-coastal' ? 0.85 : 0.42;
      this.cottageExclusions.push({
        x: c.x,
        z: c.z,
        hw: c.w * 0.5 + extraWing,
        hd: c.d * 0.5 + 0.55,
        cosR: Math.cos(c.rotY),
        sinR: Math.sin(c.rotY),
        porchDepth: 1.25
      });
      this.contactAoSpots.push({
        x: c.x,
        z: c.z,
        rx: c.w * 0.68 + 0.50,
        rz: c.d * 0.68 + 0.50,
        rotY: c.rotY,
        strength: 0.68
      });

      // Carved stone plinth + beveled stone water-table cap + corner stone quoins
      addPart('stone', new THREE.BoxGeometry(c.w + 0.36, 1.45, c.d + 0.36), [0, -0.32, 0], cMat);
      addPart('stone', new THREE.BoxGeometry(c.w + 0.50, 0.14, c.d + 0.50), [0, 0.36, 0], cMat);
      for (const qx of [-c.w * 0.5, c.w * 0.5]) {
        for (const qz of [-c.d * 0.5, c.d * 0.5]) {
          for (let qy = 0.65; qy <= 2.15; qy += 0.48) {
            addPart('stone', new THREE.BoxGeometry(0.26, 0.20, 0.26), [qx, qy, qz], cMat);
          }
        }
      }
      // Natural stone entry apron & foundation flowerbed strip hugging front wall
      addPart('stone', new THREE.BoxGeometry(2.15, 0.14, 1.45), [-0.75, 0.04, -c.d * 0.5 - 0.68], cMat);
      const bedFlorals = ['#c95c8c', '#e6b84d', '#ede5d2', '#d97654'];
      for (let fb = -2; fb <= 2; fb++) {
        const fx = 0.72 + fb * 0.28;
        addPart('flowers', new THREE.DodecahedronGeometry(0.16, 0), [fx, 0.22, -c.d * 0.5 - 0.34], cMat, [fb * 0.4, fb * 0.9, 0], '#2f5e22');
        if (Math.abs(fb) % 2 === 0) {
          addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [fx + 0.04, 0.36, -c.d * 0.5 - 0.36], cMat, [fb * 0.6, fb * 0.5, 0], bedFlorals[Math.abs(fb) % bedFlorals.length]);
        }
      }

      const mainWallBucket: CottageBucketKey =
        c.archStyle === 'howl-meadow-stone' ? 'stone' :
          c.archStyle === 'totoro-hybrid' ? 'cedar' : 'wall';
      const wallGeo =
        mainWallBucket === 'wall'
          ? applyVerticalAoColor(new THREE.BoxGeometry(c.w, c.h, c.d, 1, 4, 1), -c.h * 0.5, c.h * 0.5, 0.56, 1.0)
          : new THREE.BoxGeometry(c.w, c.h, c.d, 1, 4, 1);
      addPart(mainWallBucket, wallGeo, [0, c.h * 0.5 + 0.35, 0], cMat, undefined, mainWallBucket === 'wall' ? c.wallTint : undefined);

      for (const sx of [-c.w * 0.5, c.w * 0.5]) {
        for (const sz of [-c.d * 0.5, c.d * 0.5]) {
          addPart('wood', new THREE.BoxGeometry(0.18, c.h, 0.18), [sx, c.h * 0.5 + 0.35, sz], cMat);
        }
      }
      // Horizontal timber belt & top wall plate
      addPart('wood', new THREE.BoxGeometry(c.w + 0.16, 0.16, c.d + 0.16), [0, 2.25, 0], cMat);

      const roofBucket: CottageBucketKey = c.roofStyle;
      const roofH = c.roofType === 'gambrel' ? 2.45 : c.roofType === 'gable' ? 1.92 : 1.82;
      const roofGeo =
        c.roofType === 'gambrel'
          ? createGambrelRoofGeometry(c.w + 1.02, roofH, c.d + 1.02)
          : c.roofType === 'gable'
            ? createGableRoofGeometry(c.w + 0.98, roofH, c.d + 0.98)
            : createHipRoofGeometry(c.w + 0.98, roofH, c.d + 0.98);
      addPart(roofBucket, roofGeo, [0, c.h + 0.30, 0], cMat);
      if (c.roofType === 'gambrel') {
        addGambrelBargeboards(c.w + 1.02, roofH, c.d + 1.02, c.h + 0.30, cMat, addPart);
      } else {
        addRoofBargeboardsAndRafters(c.w + 0.98, roofH, c.d + 0.98, c.h + 0.30, c.roofType, cMat, false, roofBucket);
      }

      addPart('wood', new THREE.BoxGeometry(0.86, 1.65, 0.10), [-0.75, 1.18, -c.d * 0.5 - 0.03], cMat);
      addPart('wood', new THREE.BoxGeometry(1.04, 0.14, 0.16), [-0.75, 2.04, -c.d * 0.5 - 0.04], cMat);
      // 3-step stone entrance garden stairs
      for (let st = 0; st < 3; st++) {
        addPart('stone', new THREE.BoxGeometry(1.22, 0.15, 0.32), [-0.75, 0.32 - st * 0.13, -c.d * 0.5 - 0.24 - st * 0.28], cMat);
      }
      addPart('glow', new THREE.BoxGeometry(0.32, 0.38, 0.03), [-0.75, 1.52, -c.d * 0.5 - 0.065], cMat);
      addPart('glass', new THREE.BoxGeometry(0.38, 0.42, 0.025), [-0.75, 1.52, -c.d * 0.5 - 0.088], cMat);
      addPart('wood', new THREE.BoxGeometry(0.032, 0.42, 0.035), [-0.75, 1.52, -c.d * 0.5 - 0.095], cMat);
      addPart('wood', new THREE.BoxGeometry(0.38, 0.032, 0.035), [-0.75, 1.52, -c.d * 0.5 - 0.095], cMat);
      addFramedWindow([0.85, 1.55, -c.d * 0.5 - 0.03], 0.90, 0.80, 'front', cMat, true);
      addFramedWindow([0.85, 1.55, c.d * 0.5 + 0.03], 0.88, 0.78, 'back', cMat, true);
      addFramedWindow([-c.w * 0.5 - 0.03, 1.55, 0], 0.82, 0.78, 'left', cMat, true);
      addFramedWindow([c.w * 0.5 + 0.03, 1.55, 0], 0.82, 0.78, 'right', cMat, true);

      if (c.stories === 2 && c.archStyle !== 'koriko-timbered') {
        addFramedWindow([-0.85, 2.95, -c.d * 0.5 - 0.03], 0.80, 0.72, 'front', cMat, true);
        addFramedWindow([0.85, 2.95, -c.d * 0.5 - 0.03], 0.80, 0.72, 'front', cMat, true);
        addFramedWindow([0.0, 2.95, c.d * 0.5 + 0.03], 0.80, 0.72, 'back', cMat, false);
      }

      if (c.dormer) {
        const dWall =
          mainWallBucket === 'wall'
            ? applyVerticalAoColor(new THREE.BoxGeometry(1.05, 0.85, 0.9), -0.42, 0.42, 0.80, 1.0)
            : new THREE.BoxGeometry(1.05, 0.85, 0.9);
        addPart(mainWallBucket, dWall, [0, c.h + 0.85, -0.75], cMat, undefined, mainWallBucket === 'wall' ? c.wallTint : undefined);
        addPart(roofBucket, createGableRoofGeometry(1.28, 0.55, 1.08), [0, c.h + 1.28, -0.75], cMat);
        addRoofBargeboardsAndRafters(1.28, 0.55, 1.08, c.h + 1.28, 'gable', new THREE.Matrix4().multiplyMatrices(cMat, new THREE.Matrix4().makeTranslation(0, 0, -0.75)), true, roofBucket);
        addFramedWindow([0, c.h + 0.82, -1.21], 0.52, 0.46, 'front', cMat, false);
      }

      addGhibliCottageStyleAccents(c, cMat, roofBucket, addPart, addFramedWindow);

      if (c.balcony) {
        addPart('wood', new THREE.BoxGeometry(2.4, 0.14, 1.05), [0, 1.95, -c.d * 0.5 - 0.52], cMat);
        addPart('wood', new THREE.BoxGeometry(2.4, 0.10, 0.10), [0, 2.55, -c.d * 0.5 - 1.0], cMat);
        for (let bxOff = -1.05; bxOff <= 1.06; bxOff += 0.42) {
          addPart('wood', new THREE.BoxGeometry(0.08, 0.62, 0.08), [bxOff, 2.26, -c.d * 0.5 - 1.0], cMat);
        }
      }

      if (c.flowerBox) {
        const cottageFlorals = ['#d85a7f', '#f4c852', '#f7f1e3', '#e07254', '#c95c8c'];
        addPart('wood', new THREE.BoxGeometry(1.05, 0.20, 0.28), [0.85, 0.96, -c.d * 0.5 - 0.16], cMat);
        for (let fb = -3; fb <= 3; fb++) {
          const fx = 0.85 + fb * 0.125;
          addPart('flowers', new THREE.DodecahedronGeometry(0.072, 0), [fx, 1.07, -c.d * 0.5 - 0.16], cMat, [fb * 0.4, fb * 0.8, 0], '#3b6e28');
          addPart('flowers', new THREE.DodecahedronGeometry(0.052, 0), [fx, 1.13 + (fb % 2) * 0.025, -c.d * 0.5 - 0.17], cMat, [fb * 0.7, fb * 0.3, 0], cottageFlorals[Math.abs(fb) % cottageFlorals.length]);
        }
      }

      if (c.chimney) {
        addPart('stone', new THREE.BoxGeometry(0.68, 2.3, 0.68), [-c.w * 0.28, c.h + 1.25, c.d * 0.22], cMat);
        addPart('stone', new THREE.BoxGeometry(0.84, 0.18, 0.84), [-c.w * 0.28, c.h + 2.42, c.d * 0.22], cMat);
        addChimneyPot(-c.w * 0.28, c.h + 2.51, c.d * 0.22, cMat);
        const chimPos = new THREE.Vector3(-c.w * 0.28, c.h + 2.95, c.d * 0.22).applyMatrix4(cMat);
        chimneyPositions.push({ x: chimPos.x, y: chimPos.y, z: chimPos.z });
      }
    }

    // -------------------------------------------------------------------------
    // 2b. Two Scenic Distant Coastal Bell-Tower Clusters along the Extended Bay Curve
    // -------------------------------------------------------------------------
    const bellTowers: Array<{ x: number; z: number; rotY: number; roofStyle: 'terracotta' | 'teal' }> = [
      { x: 82.5, z: -17.5, rotY: 2.65, roofStyle: 'terracotta' },
      { x: -97.5, z: -15.5, rotY: -2.62, roofStyle: 'teal' }
    ];
    for (const bt of bellTowers) {
      const bty = getGhibliValleyHeight(bt.x, bt.z) - 0.15;
      const btMat = new THREE.Matrix4().compose(
        new THREE.Vector3(bt.x, bty, bt.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bt.rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.cottageExclusions.push({
        x: bt.x,
        z: bt.z,
        hw: 2.35,
        hd: 2.35,
        cosR: Math.cos(bt.rotY),
        sinR: Math.sin(bt.rotY),
        porchDepth: 0.75
      });
      this.contactAoSpots.push({ x: bt.x, z: bt.z, rx: 3.1, rz: 3.1, rotY: bt.rotY, strength: 0.54 });

      // Stone courtyard terrace apron + masonry base terrace & battered lower tower plinth
      addPart('stone', new THREE.BoxGeometry(5.2, 0.24, 5.2), [0, 0.02, 0], btMat);
      addPart('stone', new THREE.BoxGeometry(3.8, 1.5, 3.8), [0, 0.25, 0], btMat);
      addPart('stone', new THREE.BoxGeometry(3.2, 2.2, 3.2), [0, 1.85, 0], btMat);
      addPart('stone', new THREE.BoxGeometry(3.45, 0.18, 3.45), [0, 2.98, 0], btMat);

      // Plaster middle tower shaft with timber corner pilasters & narrow arched windows
      const shaftGeo = applyVerticalAoColor(new THREE.BoxGeometry(2.75, 4.2, 2.75, 1, 4, 1), -2.1, 2.1, 0.78, 1.0);
      addPart('wall', shaftGeo, [0, 5.15, 0], btMat);
      for (const sx of [-1.36, 1.36]) {
        for (const sz of [-1.36, 1.36]) {
          addPart('wood', new THREE.BoxGeometry(0.18, 4.25, 0.18), [sx, 5.15, sz], btMat);
        }
      }
      addFramedWindow([0, 5.2, -1.40], 0.62, 0.96, 'front', btMat, false);
      addFramedWindow([0, 5.2, 1.40], 0.62, 0.96, 'back', btMat, false);

      // Open belfry gallery deck (y = 7.25..9.35) with 4 stone corner piers, warm belfry glow & hanging bell
      addPart('stone', new THREE.BoxGeometry(3.05, 0.22, 3.05), [0, 7.35, 0], btMat);
      for (const px of [-1.15, 1.15]) {
        for (const pz of [-1.15, 1.15]) {
          addPart('stone', new THREE.BoxGeometry(0.36, 2.0, 0.36), [px, 8.45, pz], btMat);
        }
      }
      addPart('wood', new THREE.BoxGeometry(2.6, 0.16, 0.18), [0, 8.95, 0], btMat);
      addPart('iron', new THREE.CylinderGeometry(0.24, 0.42, 0.62, 12), [0, 8.42, 0], btMat);
      addPart('glow', new THREE.SphereGeometry(0.22, 8, 8), [0, 8.15, 0], btMat);

      // Steep pyramidal coastal bell-tower roof with eaves & wrought-iron weathervane finial
      const roofBucket = bt.roofStyle === 'terracotta' ? 'terracotta' : 'teal';
      addPart(roofBucket, new THREE.ConeGeometry(2.45, 2.55, 4), [0, 10.68, 0], btMat, [0, Math.PI * 0.25, 0]);
      addPart('wood', new THREE.BoxGeometry(3.25, 0.14, 3.25), [0, 9.46, 0], btMat);
      addPart('iron', new THREE.CylinderGeometry(0.035, 0.045, 0.95, 6), [0, 12.25, 0], btMat);
      addPart('iron', new THREE.BoxGeometry(0.55, 0.05, 0.04), [0, 12.48, 0], btMat);
    }

    // -------------------------------------------------------------------------
    // 3. Connect Every Cottage with Garden Paths, Split-Rail Fences, Vegetable Plots, Village Well & Waterfront Props
    // -------------------------------------------------------------------------
    const pathRand = mulberry32(9021);
    const addSplitRailFence = (x1: number, z1: number, x2: number, z2: number) => {
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const panels = Math.max(1, Math.round(dist / 2.2));
      for (let p = 0; p < panels; p++) {
        const t0 = p / panels;
        const t1 = (p + 1) / panels;
        const px0 = x1 + (x2 - x1) * t0;
        const pz0 = z1 + (z2 - z1) * t0;
        const px1 = x1 + (x2 - x1) * t1;
        const pz1 = z1 + (z2 - z1) * t1;
        const py0 = getGhibliValleyHeight(px0, pz0);
        const py1 = getGhibliValleyHeight(px1, pz1);
        const segLen = Math.hypot(px1 - px0, pz1 - pz0);
        const yaw = -Math.atan2(pz1 - pz0, px1 - px0);
        const pitch = Math.atan2(py1 - py0, segLen);
        const postM = new THREE.Matrix4().makeTranslation(px0, py0, pz0);
        addPart('wood', new THREE.CylinderGeometry(0.065, 0.08, 1.05, 6), [0, 0.45, 0], postM);
        this.contactAoSpots.push({ x: px0, z: pz0, rx: 0.28, rz: 0.28, rotY: 0, strength: 0.42 });
        const midM = new THREE.Matrix4().compose(
          new THREE.Vector3((px0 + px1) * 0.5, (py0 + py1) * 0.5, (pz0 + pz1) * 0.5),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, pitch, 'YXZ')),
          new THREE.Vector3(1, 1, 1)
        );
        addPart('wood', new THREE.BoxGeometry(segLen + 0.08, 0.075, 0.065), [0, 0.80, 0], midM);
        addPart('wood', new THREE.BoxGeometry(segLen + 0.08, 0.075, 0.065), [0, 0.44, 0], midM);
        if (p === panels - 1) {
          const endM = new THREE.Matrix4().makeTranslation(px1, py1, pz1);
          addPart('wood', new THREE.CylinderGeometry(0.065, 0.08, 1.05, 6), [0, 0.45, 0], endM);
          this.contactAoSpots.push({ x: px1, z: pz1, rx: 0.28, rz: 0.28, rotY: 0, strength: 0.42 });
        }
      }
    };

    const addGardenPath = (sx: number, sz: number, ex: number, ez: number) => {
      const dist = Math.hypot(ex - sx, ez - sz);
      const steps = Math.max(6, Math.round(dist / 0.62));
      const perpX = -(ez - sz) / Math.max(0.01, dist);
      const perpZ = (ex - sx) / Math.max(0.01, dist);
      const curveDir = (pathRand() > 0.5 ? 1 : -1) * Math.min(2.1, 0.85 + dist * 0.14);
      const sCurve = (pathRand() - 0.5) * 1.1;
      const borderFlorals = ['#e8d482', '#d87892', '#f4efe2', '#7da8d8'];
      for (let i = 0; i <= steps; i++) {
        const baseT = i / steps;
        const t = Math.max(0, Math.min(1, baseT + (pathRand() - 0.5) * 0.03));
        const curve = Math.sin(t * Math.PI) * curveDir + Math.sin(t * Math.PI * 2.0) * sCurve;
        const px = sx + (ex - sx) * t + perpX * curve + (pathRand() - 0.5) * 0.16;
        const pz = sz + (ez - sz) * t + perpZ * curve + (pathRand() - 0.5) * 0.16;
        // Sunk softly into dirt pocket so grass & wildflowers weave naturally around irregular flagstones
        const py = getGhibliValleyHeight(px, pz) - 0.012;
        this.exclusionCircles.push({ x: px, z: pz, r: 0.30 });
        const stoneM = new THREE.Matrix4().compose(
          new THREE.Vector3(px, py, pz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler((pathRand() - 0.5) * 0.07, pathRand() * Math.PI * 2, (pathRand() - 0.5) * 0.07)),
          new THREE.Vector3(1, 1, 1)
        );
        const sw = 0.32 + pathRand() * 0.26;
        const sd = 0.26 + pathRand() * 0.22;
        const slabGeo = createSculptedGraniteBoulderGeometry(17.3 + i * 2.9, sw, 0.075, sd, 1);
        addPart('stone', slabGeo, [0, 0, 0], stoneM);
        // Companion flanking cobbles & low border bushes/flower tufts so paths never look like dashed dots
        if (pathRand() > 0.28) {
          const sideSign = i % 2 === 0 ? 1 : -1;
          const ox = px + perpX * sideSign * (0.28 + pathRand() * 0.18);
          const oz = pz + perpZ * sideSign * (0.28 + pathRand() * 0.18);
          const oy = getGhibliValleyHeight(ox, oz) - 0.016;
          const satM = new THREE.Matrix4().compose(
            new THREE.Vector3(ox, oy, oz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, pathRand() * Math.PI * 2, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          addPart('stone', createSculptedGraniteBoulderGeometry(43.1 + i * 1.7, 0.14 + pathRand() * 0.12, 0.055, 0.13 + pathRand() * 0.10, 1), [0, 0, 0], satM);
        }
        if (i > 1 && i < steps - 1 && i % 3 === 0) {
          const bSide = i % 2 === 0 ? -1 : 1;
          const bx = px + perpX * bSide * (0.58 + pathRand() * 0.26);
          const bz = pz + perpZ * bSide * (0.58 + pathRand() * 0.26);
          const by = getGhibliValleyHeight(bx, bz);
          const bushM = new THREE.Matrix4().makeTranslation(bx, by, bz);
          addPart('flowers', new THREE.DodecahedronGeometry(0.18 + pathRand() * 0.08, 0), [0, 0.12, 0], bushM, [i * 0.5, i * 0.9, 0], '#346324');
          addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [0.06, 0.22, -0.04], bushM, [i * 0.3, i * 0.7, 0], borderFlorals[i % borderFlorals.length]);
        }
      }
    };

    // Connect both NE & NW Coastal Bell-Tower Chapels directly to the seaside promenade & adjacent coastal cottage
    for (const bt of bellTowers) {
      const promTargetZ = getCoastlineZ(bt.x) + 2.8;
      addGardenPath(bt.x, bt.z - 2.4, bt.x - (bt.x > 0 ? 1.8 : -1.8), promTargetZ);
      const mateX = bt.x > 0 ? 76.0 : -91.0;
      const mateZ = bt.x > 0 ? -15.5 : -13.5;
      addGardenPath(bt.x, bt.z, mateX, mateZ);
    }

    cottages.forEach((c, idx) => {
      const cy = getGhibliValleyHeight(c.x, c.z) - 0.15;
      const cMat = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x, cy, c.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      const doorWorld = new THREE.Vector3(-0.75, 0, -c.d * 0.5 - 1.15).applyMatrix4(cMat);
      const rillX = getGhibliRillCenterX(c.z);
      const isEastOfRill = c.x > rillX + 1.5 && c.z > -22 && c.z < 33;

      let targetX: number;
      let targetZ: number;
      if (Math.abs(c.x) > 55) {
        // Distant east/west bay cottages connect directly to the coastal promenade
        targetX = c.x;
        targetZ = getCoastlineZ(c.x) + 3.2;
      } else if (Math.abs(c.x - 23.6) < 1.0 && Math.abs(c.z - 29.8) < 1.0) {
        // Hot-spring cottage links directly to the hot-spring stone terrace (avoiding crossing the spring pond)
        const springX = getGhibliRillCenterX(27.5);
        targetX = springX + 4.4;
        targetZ = 27.6;
      } else if (isEastOfRill) {
        // East-bank cottages connect cleanly either to Stone Arch Footbridge east ramp or seaside promenade
        if (c.z < -8.0) {
          targetX = c.x - 3.5;
          targetZ = getCoastlineZ(c.x - 3.5) + 3.4;
        } else {
          const bx = getGhibliRillCenterX(2.5) + 3.2;
          targetX = bx;
          targetZ = 2.5;
        }
      } else if (c.z < -20.0 && Math.abs(c.x) < 30.0) {
        // Bayfront cottages connect to seaside stone promenade
        targetX = c.x;
        targetZ = getCoastlineZ(c.x) + 3.2;
      } else {
        // Inland cottages connect directly to the main winding cobblestone road
        targetZ = Math.max(-24, Math.min(92, c.z));
        targetX = getGhibliRoadCenterX(targetZ) + (c.x < getGhibliRoadCenterX(targetZ) ? -1.85 : 1.85);
      }
      addGardenPath(doorWorld.x, doorWorld.z, targetX, targetZ);

      // Hot-spring cottage stone terrace & direct curved stepping-stone path to the spring pond overlook
      if (Math.abs(c.x - 23.6) < 1.0 && Math.abs(c.z - 29.8) < 1.0) {
        const springX = getGhibliRillCenterX(27.5);
        addGardenPath(doorWorld.x, doorWorld.z, springX + 4.2, 27.8);
        const terrX = springX + 4.4;
        const terrZ = 27.6;
        const terrY = getGhibliValleyHeight(terrX, terrZ);
        const terrM = new THREE.Matrix4().compose(
          new THREE.Vector3(terrX, terrY, terrZ),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        this.exclusionCircles.push({ x: terrX, z: terrZ, r: 1.4 });
        this.contactAoSpots.push({ x: terrX, z: terrZ, rx: 1.4, rz: 1.1, rotY: 0.35, strength: 0.52 });
        addPart('stone', new THREE.BoxGeometry(2.4, 0.14, 1.8), [0, 0.04, 0], terrM);
        addPart('wood', new THREE.BoxGeometry(1.45, 0.08, 0.46), [0, 0.46, 0.25], terrM);
        addPart('wood', new THREE.BoxGeometry(1.45, 0.32, 0.07), [0, 0.68, 0.46], terrM);
        addPart('wood', new THREE.BoxGeometry(0.10, 0.42, 0.42), [-0.58, 0.24, 0.25], terrM);
        addPart('wood', new THREE.BoxGeometry(0.10, 0.42, 0.42), [0.58, 0.24, 0.25], terrM);
      }

      // Split-rail garden fence along one yard flank + barrel/firewood/vegetable plot props
      const sideSign = c.x < 0 ? 1 : -1;
      const fx1 = c.x + sideSign * (c.w * 0.5 + 1.1);
      const fz1 = c.z - c.d * 0.55;
      const fx2 = fx1 + sideSign * 0.8;
      const fz2 = c.z + c.d * 0.85;
      addSplitRailFence(fx1, fz1, fx2, fz2);

      // Raised timber vegetable plot beside alternating cottages
      if (idx % 2 === 0) {
        const vx = c.x - sideSign * (c.w * 0.5 + 2.1);
        const vz = c.z + 0.4;
        if (!this.isExcludedFromFlora(vx, vz)) {
          const vy = getGhibliValleyHeight(vx, vz);
          const vMat = new THREE.Matrix4().compose(
            new THREE.Vector3(vx, vy, vz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          this.exclusionCircles.push({ x: vx, z: vz, r: 1.75 });
          this.contactAoSpots.push({ x: vx, z: vz, rx: 1.5, rz: 1.0, rotY: c.rotY, strength: 0.45 });
          addPart('wood', new THREE.BoxGeometry(2.2, 0.24, 0.10), [0, 0.12, -0.58], vMat);
          addPart('wood', new THREE.BoxGeometry(2.2, 0.24, 0.10), [0, 0.12, 0.58], vMat);
          addPart('wood', new THREE.BoxGeometry(0.10, 0.24, 1.24), [-1.05, 0.12, 0], vMat);
          addPart('wood', new THREE.BoxGeometry(0.10, 0.24, 1.24), [1.05, 0.12, 0], vMat);
          addPart('stone', new THREE.BoxGeometry(2.0, 0.16, 1.06), [0, 0.09, 0], vMat);
          for (let gx = -0.72; gx <= 0.73; gx += 0.36) {
            for (let gz = -0.28; gz <= 0.29; gz += 0.56) {
              addPart('flowers', new THREE.DodecahedronGeometry(0.14, 0), [gx, 0.24, gz], vMat, [gx, gz, 0], '#3c6f28');
              addPart('flowers', new THREE.DodecahedronGeometry(0.08, 0), [gx + 0.05, 0.30, gz - 0.04], vMat, [0.4, gx, 0], '#6ea33d');
            }
          }
        }
      }

      // Wooden barrel beside cottage corner
      const brPos = new THREE.Vector3(c.w * 0.5 + 0.45, 0, -c.d * 0.35).applyMatrix4(cMat);
      const brY = getGhibliValleyHeight(brPos.x, brPos.z);
      const brM = new THREE.Matrix4().makeTranslation(brPos.x, brY, brPos.z);
      addPart('wood', new THREE.CylinderGeometry(0.24, 0.24, 0.64, 10), [0, 0.32, 0], brM);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0, 0.18, 0], brM);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0, 0.48, 0], brM);
      this.contactAoSpots.push({ x: brPos.x, z: brPos.z, rx: 0.38, rz: 0.38, rotY: 0, strength: 0.48 });
    });

    // Golden-Straw Meadow Haystacks & Pasture Split-Rail Fencing breaking up W/SW & E/SE/NE grass flanks
    const haystackSpots: Array<[number, number, number]> = [
      [-48.0, 18.0, 1.05],
      [-51.5, 20.5, 0.88],
      [-64.0, 38.0, 1.15],
      [-67.5, 41.0, 0.92],
      [-42.0, 56.0, 1.10],
      [46.0, 22.0, 1.08],
      [49.5, 25.0, 0.90],
      [62.0, 44.0, 1.12],
      [50.0, 58.0, 1.02],
      [96.0, -6.0, 1.12],
      [99.8, -3.5, 0.94],
      [110.0, 6.0, 1.06]
    ];
    for (const [hx, hz, hs] of haystackSpots) {
      const hy = getGhibliValleyHeight(hx, hz) - 0.06;
      const hMat = new THREE.Matrix4().compose(
        new THREE.Vector3(hx, hy, hz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hx * 0.3, 0)),
        new THREE.Vector3(hs, hs, hs)
      );
      // Keep exclusion strictly inside the straw core so grass & wildflowers hug the base with zero bare pad
      this.exclusionCircles.push({ x: hx, z: hz, r: 0.88 * hs });
      this.contactAoSpots.push({ x: hx, z: hz, rx: 1.55 * hs, rz: 1.55 * hs, rotY: 0, strength: 0.52 });
      // Sculpted dome + waist skirt + protruding timber center pole + organic straw/clover collar
      addPart('straw', new THREE.CylinderGeometry(1.12, 1.38, 0.72, 12), [0, 0.36, 0], hMat);
      addPart('straw', new THREE.ConeGeometry(1.18, 1.35, 12), [0, 1.35, 0], hMat);
      addPart('wood', new THREE.CylinderGeometry(0.055, 0.07, 2.35, 6), [0, 1.18, 0], hMat);
      for (let sw = 0; sw < 8; sw++) {
        const ang = (sw / 8) * Math.PI * 2 + hx;
        addPart('flowers', new THREE.DodecahedronGeometry(0.16, 0), [Math.cos(ang) * 1.32, 0.08, Math.sin(ang) * 1.32], hMat, [sw, ang, 0], sw % 2 === 0 ? '#4d6f2a' : '#8a7a3a');
      }
    }
    addSplitRailFence(-44.0, 14.0, -56.0, 26.0);
    addSplitRailFence(-58.0, 32.0, -74.0, 48.0);
    addSplitRailFence(-22.0, 12.0, -38.0, 22.0);
    addSplitRailFence(-38.0, 22.0, -48.0, 38.0);
    addSplitRailFence(-66.0, 16.0, -86.0, 28.0);
    addSplitRailFence(42.0, 16.0, 56.0, 28.0);
    addSplitRailFence(54.0, 36.0, 72.0, 52.0);
    addSplitRailFence(90.0, -10.0, 108.0, 2.0);

    // W/SW & NE Meadow Pastoral Vignettes: Stone Flowerbeds, Farm Carts/Barrels, Orchard Crates & Picnic Overlook
    const meadowBeds: Array<[number, number, number]> = [
      [-31.0, 21.5, 1.0],
      [-47.0, 33.0, 1.15],
      [-60.5, 14.0, 1.05],
      [-35.0, 49.0, 1.10],
      [94.0, -14.0, 1.05]
    ];
    const bedPetalPalette = ['#e87492', '#f4c852', '#7da8e8', '#f7f1e3', '#d97854'];
    for (const [bx, bz, bs] of meadowBeds) {
      const by = getGhibliValleyHeight(bx, bz);
      const bm = new THREE.Matrix4().compose(
        new THREE.Vector3(bx, by, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bx * 0.2, 0)),
        new THREE.Vector3(bs, bs, bs)
      );
      this.exclusionCircles.push({ x: bx, z: bz, r: 0.98 * bs });
      this.contactAoSpots.push({ x: bx, z: bz, rx: 1.45 * bs, rz: 1.18 * bs, rotY: 0, strength: 0.50 });
      for (let st = 0; st < 12; st++) {
        const ang = (st / 12) * Math.PI * 2;
        addPart(
          'stone',
          createSculptedGraniteBoulderGeometry(31.2 + st, 0.34, 0.20, 0.28, 1),
          [Math.cos(ang) * 1.25, 0.08, Math.sin(ang) * 1.02],
          bm,
          [0, ang, 0]
        );
      }
      for (let fl = 0; fl < 14; fl++) {
        const ang = fl * 2.3999;
        const rad = Math.sqrt((fl + 0.5) / 14) * 0.92;
        addPart('flowers', new THREE.DodecahedronGeometry(0.16, 0), [Math.cos(ang) * rad, 0.16, Math.sin(ang) * rad * 0.82], bm, [fl, ang, 0], '#346324');
        addPart('flowers', new THREE.DodecahedronGeometry(0.085, 0), [Math.cos(ang) * rad, 0.27, Math.sin(ang) * rad * 0.82], bm, [ang, fl, 0], bedPetalPalette[fl % bedPetalPalette.length]);
      }
    }

    // Two-wheeled Wooden Farm Carts & Cider Barrels across the W/SW & NE pastures
    for (const [cx, cz, crot] of [
      [-45.0, 22.0, 0.72],
      [-61.0, 35.5, -0.48],
      [-29.0, 10.5, 1.15],
      [104.0, -4.0, -0.65]
    ]) {
      const cy = getGhibliValleyHeight(cx, cz);
      const cm = new THREE.Matrix4().compose(
        new THREE.Vector3(cx, cy, cz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, crot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.exclusionCircles.push({ x: cx, z: cz, r: 0.82 });
      this.contactAoSpots.push({ x: cx, z: cz, rx: 1.5, rz: 1.1, rotY: crot, strength: 0.60 });
      addPart('wood', new THREE.BoxGeometry(1.55, 0.10, 0.96), [0, 0.56, 0], cm);
      addPart('wood', new THREE.BoxGeometry(1.58, 0.24, 0.06), [0, 0.72, -0.45], cm);
      addPart('wood', new THREE.BoxGeometry(1.58, 0.24, 0.06), [0, 0.72, 0.45], cm);
      addPart('wood', new THREE.BoxGeometry(0.75, 0.06, 0.06), [-1.05, 0.58, -0.34], cm, [0, 0, 0.14]);
      addPart('wood', new THREE.BoxGeometry(0.75, 0.06, 0.06), [-1.05, 0.58, 0.34], cm, [0, 0, 0.14]);
      for (const wz of [-0.54, 0.54]) {
        addPart('iron', new THREE.TorusGeometry(0.36, 0.022, 8, 18), [0.22, 0.37, wz], cm);
        addPart('wood', new THREE.TorusGeometry(0.33, 0.026, 8, 18), [0.22, 0.37, wz], cm);
        for (let sp = 0; sp < 4; sp++) {
          addPart('wood', new THREE.CylinderGeometry(0.017, 0.017, 0.64, 6), [0.22, 0.37, wz], cm, [0, 0, (sp * Math.PI) / 4]);
        }
      }
      addPart('wood', new THREE.CylinderGeometry(0.26, 0.26, 0.68, 10), [0.20, 0.94, 0.08], cm);
      addPart('iron', new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10), [0.20, 0.78, 0.08], cm);
      addPart('iron', new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10), [0.20, 1.08, 0.08], cm);
      addPart('wood', new THREE.BoxGeometry(0.56, 0.38, 0.46), [-0.36, 0.80, -0.05], cm);
      addPart('straw', new THREE.BoxGeometry(0.66, 0.24, 0.68), [0.85, 0.12, 0.65], cm, [0, 0.3, 0]);
    }

    // Cozy W/SW Orchard & Hillside Picnic Vignettes (exact oriented deck exclusion so zero bare circular halo!)
    for (const [px, pz, prot] of [
      [-34.5, 29.0, 0.38],
      [-59.0, 28.0, -0.25]
    ]) {
      const py = getGhibliValleyHeight(px, pz);
      const pm = new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, prot, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      this.cottageExclusions.push({
        x: px,
        z: pz,
        hw: 1.32,
        hd: 1.12,
        cosR: Math.cos(prot),
        sinR: Math.sin(prot),
        porchDepth: 0.0
      });
      this.contactAoSpots.push({ x: px, z: pz, rx: 1.65, rz: 1.45, rotY: prot, strength: 0.56 });
      // Low timber deck + rustic picnic table & twin benches + checkered canvas parasol
      addPart('wood', new THREE.BoxGeometry(2.6, 0.12, 2.2), [0, 0.06, 0], pm);
      addPart('wood', new THREE.BoxGeometry(1.45, 0.07, 0.78), [0, 0.76, 0], pm);
      addPart('wood', new THREE.BoxGeometry(0.10, 0.68, 0.64), [-0.52, 0.40, 0], pm);
      addPart('wood', new THREE.BoxGeometry(0.10, 0.68, 0.64), [0.52, 0.40, 0], pm);
      for (const bz of [-0.66, 0.66]) {
        addPart('wood', new THREE.BoxGeometry(1.42, 0.06, 0.32), [0, 0.44, bz], pm);
        addPart('wood', new THREE.BoxGeometry(0.08, 0.36, 0.26), [-0.52, 0.24, bz], pm);
        addPart('wood', new THREE.BoxGeometry(0.08, 0.36, 0.26), [0.52, 0.24, bz], pm);
      }
      addPart('wood', new THREE.CylinderGeometry(0.035, 0.04, 2.25, 8), [0, 1.15, 0], pm);
      addPart('canvas', new THREE.ConeGeometry(1.28, 0.48, 8), [0, 2.18, 0], pm);
      addPart('terracotta', new THREE.CylinderGeometry(1.29, 1.31, 0.11, 8, 1, true), [0, 1.92, 0], pm);
      addPart('wood', new THREE.BoxGeometry(0.46, 0.24, 0.36), [0.95, 0.22, 0.68], pm, [0, 0.4, 0]);
      addPart('flowers', new THREE.DodecahedronGeometry(0.12, 0), [0.95, 0.38, 0.68], pm, [0.4, 0.8, 0], '#d85a4a');
    }

    // Central Stone Village Well with Timber Roof & Bucket at (-6.2, -2.5)
    {
      const wx = -6.2;
      const wz = -2.5;
      const wy = getGhibliValleyHeight(wx, wz);
      const wMat = new THREE.Matrix4().makeTranslation(wx, wy, wz);
      this.exclusionCircles.push({ x: wx, z: wz, r: 1.9 });
      this.contactAoSpots.push({ x: wx, z: wz, rx: 1.45, rz: 1.45, rotY: 0, strength: 0.56 });
      addPart('stone', new THREE.CylinderGeometry(0.88, 0.94, 0.85, 14), [0, 0.42, 0], wMat);
      addPart('stone', new THREE.CylinderGeometry(0.98, 0.98, 0.12, 14), [0, 0.88, 0], wMat);
      addPart('wood', new THREE.BoxGeometry(0.12, 1.55, 0.12), [-0.76, 1.58, 0], wMat);
      addPart('wood', new THREE.BoxGeometry(0.12, 1.55, 0.12), [0.76, 1.58, 0], wMat);
      addPart('wood', new THREE.CylinderGeometry(0.07, 0.07, 1.42, 8), [0, 1.52, 0], wMat, [0, 0, Math.PI * 0.5]);
      addPart('terracotta', createGableRoofGeometry(2.15, 0.72, 1.45), [0, 2.28, 0], wMat);
      addPart('wood', new THREE.CylinderGeometry(0.18, 0.15, 0.28, 10), [0, 1.15, 0], wMat);
    }

    // Waterfront Terrace Props along the seaside stone promenade (crates, barrels, planters)
    for (const [px, pz] of [
      [-18.0, getCoastlineZ(-18.0) + 2.5],
      [14.5, getCoastlineZ(14.5) + 2.4],
      [29.5, getCoastlineZ(29.5) + 2.6],
      [-34.0, getCoastlineZ(-34.0) + 2.5]
    ]) {
      const py = getGhibliValleyHeight(px, pz) + 0.02;
      const pm = new THREE.Matrix4().makeTranslation(px, py, pz);
      this.contactAoSpots.push({ x: px, z: pz, rx: 0.85, rz: 0.75, rotY: 0, strength: 0.52 });
      addPart('wood', new THREE.BoxGeometry(0.68, 0.48, 0.52), [-0.28, 0.24, 0], pm, [0, 0.25, 0]);
      addPart('wood', new THREE.CylinderGeometry(0.24, 0.24, 0.68, 10), [0.35, 0.34, 0.12], pm);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0.35, 0.20, 0.12], pm);
      addPart('iron', new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), [0.35, 0.48, 0.12], pm);
    }

    // -------------------------------------------------------------------------
    // 4. Low Stone Garden Walls & Terraced Garden Stone Stairs
    // -------------------------------------------------------------------------
    const wallRuns = [
      { x1: -6.8, z1: -11.5, x2: -10.2, z2: -12.6 },
      { x1: 8.5, z1: -14.8, x2: 14.5, z2: -18.5 },
      { x1: -9.5, z1: 23.0, x2: -4.0, z2: 24.5 },
      { x1: 23.5, z1: -5.5, x2: 29.0, z2: -9.5 },
      { x1: 72.0, z1: -20.5, x2: 86.0, z2: -22.0 },
      { x1: -86.0, z1: -18.5, x2: -101.0, z2: -20.0 }
    ];
    for (const wr of wallRuns) {
      const xm = (wr.x1 + wr.x2) * 0.5;
      const zm = (wr.z1 + wr.z2) * 0.5;
      const len = Math.hypot(wr.x2 - wr.x1, wr.z2 - wr.z1);
      const yaw = -Math.atan2(wr.z2 - wr.z1, wr.x2 - wr.x1);
      const ym = getGhibliValleyHeight(xm, zm);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(xm, ym, zm),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      addPart('stone', new THREE.BoxGeometry(len, 0.78, 0.42), [0, 0.14, 0], m);
      addPart('stone', new THREE.BoxGeometry(len + 0.1, 0.12, 0.54), [0, 0.56, 0], m);
      // Stone corner gate piers
      addPart('stone', new THREE.BoxGeometry(0.56, 1.05, 0.56), [-len * 0.5, 0.28, 0], m);
      addPart('stone', new THREE.BoxGeometry(0.56, 1.05, 0.56), [len * 0.5, 0.28, 0], m);
      this.contactAoSpots.push({ x: xm, z: zm, rx: len * 0.56, rz: 0.65, rotY: yaw, strength: 0.42 });
    }

    // Sloped stone garden stair path linking the village walkway toward the Spirit Camphor hillock
    for (let st = 0; st < 7; st++) {
      const sx = -5.6 - st * 0.78;
      const sz = -10.8 + st * 0.14;
      const sy = getGhibliValleyHeight(sx, sz) - 0.08;
      const sMat = new THREE.Matrix4().compose(
        new THREE.Vector3(sx, sy, sz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.18, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      addPart('stone', new THREE.BoxGeometry(0.76, 0.34, 1.28), [0, 0, 0], sMat);
    }

    const villageGroup = new THREE.Group();
    villageGroup.name = 'GhibliHillsideVillage';

    const finishBucket = (key: keyof typeof buckets, mat: THREE.Material, name: string, shadow = true) => {
      const list = buckets[key];
      if (list.length === 0) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = name;
        mesh.castShadow = shadow;
        mesh.receiveShadow = shadow;
        villageGroup.add(mesh);
      }
    };

    finishBucket('wall', wallMat, 'VillageCreamWalls');
    finishBucket('terracotta', terracottaMat, 'VillageTerracottaRoofs');
    finishBucket('teal', tealRoofMat, 'VillageTealRoofs');
    finishBucket('slate', slateRoofMat, 'VillageSlateRoofs');
    finishBucket('emerald', emeraldRoofMat, 'VillageEmeraldRoofs');
    finishBucket('cedar', cedarCladdingMat, 'VillageCedarWalls');
    finishBucket('stone', stoneMat, 'VillageStonePlinths');
    finishBucket('wood', woodMat, 'VillageTimberTrim');
    finishBucket('interior', interiorRoomMat, 'VillageWindowInteriorRooms', false);
    finishBucket('glow', windowGlowMat, 'VillageWarmWindows', false);
    finishBucket('glass', windowGlassMat, 'VillageReflectiveWindowGlass', false);
    finishBucket('shutter', shutterMat, 'VillageWindowShutters');
    finishBucket('iron', ironHingeMat, 'VillageWroughtIronHardware');
    finishBucket('canvas', sailCanvasMat, 'VillageCafeParasols');
    finishBucket('straw', strawMat, 'VillageMeadowHaystacks');
    finishBucket('flowers', flowerClusterMat, 'VillageFlowerBoxes');

    // -------------------------------------------------------------------------
    // 4. Fluttering Colorful Laundry Clotheslines
    // -------------------------------------------------------------------------
    this.clothMaterial = createGhibliClothMaterial();
    this.buildClothesline(villageGroup, woodMat, [-12.2, -18.8], [-16.2, -20.8]);
    this.buildClothesline(villageGroup, woodMat, [10.8, 25.0], [16.2, 24.0]);

    // Warm golden café terrace & bakery shopfront PointLights (within LightBudgetManager pool)
    const cafeLightA = new THREE.PointLight('#ffb75e', 2.2, 14.0, 1.5);
    cafeLightA.position.set(1.66, getGhibliValleyHeight(1.2, -10.4) + 2.35, -10.4);
    villageGroup.add(cafeLightA);

    const cafeLightB = new THREE.PointLight('#ffb75e', 2.0, 14.0, 1.5);
    cafeLightB.position.set(5.36, getGhibliValleyHeight(4.9, -15.9) + 2.35, -15.9);
    villageGroup.add(cafeLightB);

    this.scene.add(villageGroup);
    return chimneyPositions;
  }
