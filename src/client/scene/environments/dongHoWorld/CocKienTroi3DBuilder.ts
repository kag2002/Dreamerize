import * as THREE from 'three';
import {
  attachInkOutline,
  createPopUpShaderMaterial,
  createWoodblockMaterial,
  type SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import { groundHeightAt } from './BiomesBuilder';
import { extractWoodblockCutout, loadHtmlImage, type NormalizedRect } from './OriginalCutoutProcessor';
import { createBeveledWoodblockBox } from './DongHoLandmarkCraft';

function createCurvedGateRoof(width: number, depth: number, ridgeHeight: number, flare = 0.45): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 12, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const absNx = Math.min(1, Math.abs(x / (width * 0.5)));
    const absNz = Math.min(1, Math.abs(z / (depth * 0.5)));
    const slope = Math.pow(Math.max(0, 1 - absNz), 1.35) * ridgeHeight;
    const corner = Math.pow(absNx, 2.2) * Math.pow(absNz, 1.5);
    pos.setY(i, slope + corner * flare + Math.pow(absNx, 3.0) * 0.22);
  }
  geo.computeVertexNormals();
  return geo;
}

const COC_KIEN_TROI_SHEET_URL = '/assets/dongho-sheets/dh_replace_005_coc_kien_troi_1796976574457.jpg';

function createTrongTroiDrumTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F3DFB4';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#2B221D';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(256, 256, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#B83424';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 208, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#2B221D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 82px Georgia, serif';
    ctx.fillText('TRỐNG', 256, 210);
    ctx.fillText('TRỜI', 256, 312);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface CutoutActorSpec {
  id: string;
  cropRect: NormalizedRect;
  pos: [number, number, number];
  height: number;
  aspect: number;
  motion: 'hop' | 'scuttle' | 'sway' | 'pace' | 'bob' | 'buzz';
  phase: number;
}

const PROCESSION_SPECS: CutoutActorSpec[] = [
  {
    id: 'coc_vang',
    cropRect: { x: 0.16, y: 0.52, w: 0.14, h: 0.24 },
    pos: [-5.1, 0.95, 2.55],
    height: 2.35,
    aspect: 0.85,
    motion: 'hop',
    phase: 0.0,
  },
  {
    id: 'cua_do',
    cropRect: { x: 0.28, y: 0.52, w: 0.16, h: 0.22 },
    pos: [-2.6, 0.90, 2.75],
    height: 2.15,
    aspect: 1.05,
    motion: 'scuttle',
    phase: 1.2,
  },
  {
    id: 'gau_den',
    cropRect: { x: 0.40, y: 0.43, w: 0.17, h: 0.33 },
    pos: [0.1, 0.92, 2.35],
    height: 3.15,
    aspect: 0.78,
    motion: 'sway',
    phase: 2.1,
  },
  {
    id: 'ho_vang',
    cropRect: { x: 0.54, y: 0.44, w: 0.22, h: 0.30 },
    pos: [3.2, 0.92, 2.50],
    height: 2.65,
    aspect: 1.08,
    motion: 'pace',
    phase: 3.4,
  },
  {
    id: 'cao_nau',
    cropRect: { x: 0.74, y: 0.48, w: 0.16, h: 0.24 },
    pos: [5.9, 0.95, 2.60],
    height: 2.20,
    aspect: 0.98,
    motion: 'bob',
    phase: 4.6,
  },
  {
    id: 'dan_ong',
    cropRect: { x: 0.72, y: 0.30, w: 0.17, h: 0.23 },
    pos: [5.9, 5.2, 0.6],
    height: 2.4,
    aspect: 1.05,
    motion: 'buzz',
    phase: 0.8,
  },
];

/**
 * Builds the real-scale 3D Heavenly Gate (Tam Quan Thien Dinh) + Giant "TRONG TROI" Drum
 * paired with the ORIGINAL 2D Dong Ho woodblock characters (Coc, Cua, Gau, Ho, Cao, Dan Ong)
 * cleanly separated as individual living pop-up cutouts with independent animations.
 */
export function buildCocKienTroi3D(
  shared: SharedWoodblockUniforms,
  outlineThin: THREE.ShaderMaterial,
  outlineBold: THREE.ShaderMaterial,
  track: <T extends THREE.BufferGeometry | THREE.Material>(res: T) => T,
): THREE.Group {
  const addOutlined = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    outline: THREE.ShaderMaterial,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    attachInkOutline(m, outline);
    parent.add(m);
    return m;
  };

  const root = new THREE.Group();
  root.name = 'DongHoCocKienTroi3D';
  const cx = -104.0;
  const cz = -26.0;
  const cy = groundHeightAt(cx, cz);
  root.position.set(cx, cy, cz);
  root.rotation.y = 0.22;

  const matCloud = track(createWoodblockMaterial(shared, { color: '#FAF1DD', hatchStrength: 0.14 }));
  const matCloudRed = track(createWoodblockMaterial(shared, { color: '#C64026', hatchStrength: 0.22 }));
  const matCrimson = track(createWoodblockMaterial(shared, { color: '#B83424', hatchStrength: 0.26 }));
  const matGold = track(createWoodblockMaterial(shared, { color: '#E8B642', hatchStrength: 0.20 }));
  const matWallCream = track(createWoodblockMaterial(shared, { color: '#F2DFB6', hatchStrength: 0.16 }));
  const matRoofTile = track(createWoodblockMaterial(shared, { color: '#A62D1F', hatchStrength: 0.30, side: THREE.DoubleSide }));

  // 1. Swirling 3D Cloud Plinth
  const cloudPuffGeo = track(new THREE.SphereGeometry(1.0, 10, 8));
  const upperClouds: Array<[number, number, number, number, number]> = [
    [-5.2, 3.4, -1.6, 1.8, 0.9],
    [-2.8, 3.7, -1.4, 2.2, 1.0],
    [0.0, 3.8, -1.5, 2.6, 1.05],
    [2.8, 3.7, -1.4, 2.2, 1.0],
    [5.2, 3.4, -1.6, 1.8, 0.9],
    [-6.6, 4.2, -1.8, 1.3, 0.7],
    [6.6, 4.2, -1.8, 1.3, 0.7],
  ];
  for (const [x, y, z, sx, sy] of upperClouds) {
    const puff = addOutlined(root, cloudPuffGeo, matCloud, outlineThin);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, 1.35);
  }
  const lowerClouds: Array<[number, number, number, number, number, boolean]> = [
    [-6.4, 0.55, 2.6, 1.9, 0.65, false],
    [-3.6, 0.45, 3.0, 2.0, 0.6, false],
    [0.0, 0.50, 3.2, 2.4, 0.65, false],
    [3.6, 0.45, 3.0, 2.0, 0.6, false],
    [6.4, 0.55, 2.6, 1.9, 0.65, false],
    [-7.2, 2.1, 0.8, 1.4, 0.55, true],
    [7.2, 2.6, 0.6, 1.4, 0.55, true],
  ];
  for (const [x, y, z, sx, sy, isRed] of lowerClouds) {
    const puff = addOutlined(root, cloudPuffGeo, isRed ? matCloudRed : matCloud, outlineThin);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, 1.15);
  }

  // 2. Real-Size 3-Bay Heavenly Gate (Tam Quan Thien Dinh)
  const gate = new THREE.Group();
  gate.position.set(0, 4.2, -1.8);

  const plinth = addOutlined(gate, track(createBeveledWoodblockBox(11.4, 0.6, 3.4, 0.08)), matWallCream, outlineBold);
  plinth.position.y = 0.3;

  const centralBody = addOutlined(gate, track(createBeveledWoodblockBox(5.2, 4.4, 2.6, 0.06)), matWallCream, outlineBold);
  centralBody.position.set(0, 2.8, 0);

  for (const side of [-1, 1]) {
    const wing = addOutlined(gate, track(createBeveledWoodblockBox(2.6, 3.2, 2.1, 0.05)), matWallCream, outlineThin);
    wing.position.set(side * 3.9, 2.2, 0);

    const door = addOutlined(gate, track(createBeveledWoodblockBox(1.1, 2.1, 2.22, 0.03)), matGold, outlineThin);
    door.position.set(side * 3.9, 1.65, 0);

    const sideRoof = addOutlined(gate, track(createCurvedGateRoof(3.4, 2.8, 1.15, 0.42)), matRoofTile, outlineBold);
    sideRoof.position.set(side * 3.9, 3.82, 0);

    const col = addOutlined(gate, track(new THREE.CylinderGeometry(0.18, 0.20, 4.5, 10)), matCrimson, outlineThin);
    col.position.set(side * 2.55, 2.8, 1.32);
  }

  const lowerRoof = addOutlined(gate, track(createCurvedGateRoof(6.6, 3.5, 1.35, 0.52)), matRoofTile, outlineBold);
  lowerRoof.position.set(0, 5.02, 0);

  const upperDeck = addOutlined(gate, track(createBeveledWoodblockBox(3.6, 1.1, 2.0, 0.05)), matGold, outlineThin);
  upperDeck.position.set(0, 6.45, 0);

  const upperRoof = addOutlined(gate, track(createCurvedGateRoof(4.9, 2.9, 1.25, 0.48)), matRoofTile, outlineBold);
  upperRoof.position.set(0, 7.0, 0);

  const ridge = addOutlined(gate, track(createBeveledWoodblockBox(3.4, 0.24, 0.28, 0.03)), matGold, outlineThin);
  ridge.position.set(0, 8.35, 0);

  // 3. Giant 3D "TRONG TROI" Heavenly Drum (upright orientation)
  const drumTex = createTrongTroiDrumTexture();
  const drumFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: drumTex,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const drumGeo = track(new THREE.CylinderGeometry(1.55, 1.55, 1.25, 24));
  drumGeo.rotateX(Math.PI / 2);
  const drumMesh = new THREE.Mesh(drumGeo, [matCrimson, drumFaceMat, drumFaceMat]);
  drumMesh.position.set(0, 2.85, 0.88);
  drumMesh.rotation.z = Math.PI / 2;
  attachInkOutline(drumMesh, outlineBold);
  gate.add(drumMesh);

  root.add(gate);

  // 4. Separated Original 2D Woodblock Folk Characters with Independent Animations
  const actorsGroup = new THREE.Group();
  actorsGroup.name = 'CocKienTroi2DActors';
  root.add(actorsGroup);

  void loadHtmlImage(COC_KIEN_TROI_SHEET_URL)
    .then((img) => {
      for (const spec of PROCESSION_SPECS) {
        const canvas = extractWoodblockCutout(img, {
          cropRect: spec.cropRect,
          tolerance: 42,
          mode: 'global',
          outputSize: 512,
          bottomAlign: true,
          inkGuardLuma: 108,
        });
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;

        const w = spec.height * spec.aspect;
        const geo = track(new THREE.PlaneGeometry(w, spec.height));
        geo.translate(0, spec.height * 0.5, 0);
        const mat = track(createPopUpShaderMaterial(shared, tex));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = `CocKienTroi_${spec.id}`;
        mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);

        // Independent per-character animation driven cleanly onBeforeRender via shared.uTime
        const [bx, by, bz] = spec.pos;
        mesh.onBeforeRender = () => {
          const t = shared.uTime.value;
          const p = spec.phase;
          if (spec.motion === 'hop') {
            const hop = Math.abs(Math.sin(t * 2.4 + p));
            mesh.position.y = by + hop * hop * 0.32;
            mesh.rotation.z = Math.sin(t * 2.4 + p) * 0.05;
          } else if (spec.motion === 'scuttle') {
            mesh.position.x = bx + Math.sin(t * 2.1 + p) * 0.35;
            mesh.rotation.z = Math.sin(t * 4.2 + p) * 0.06;
          } else if (spec.motion === 'sway') {
            mesh.rotation.z = Math.sin(t * 1.3 + p) * 0.06;
            mesh.position.y = by + Math.sin(t * 2.6 + p) * 0.06;
          } else if (spec.motion === 'pace') {
            mesh.position.x = bx + Math.sin(t * 1.15 + p) * 0.42;
            mesh.position.y = by + Math.abs(Math.sin(t * 2.3 + p)) * 0.08;
          } else if (spec.motion === 'bob') {
            mesh.position.y = by + Math.abs(Math.sin(t * 2.8 + p)) * 0.16;
            mesh.rotation.z = Math.cos(t * 1.9 + p) * 0.05;
          } else if (spec.motion === 'buzz') {
            mesh.position.x = bx + Math.sin(t * 3.1 + p) * 0.55;
            mesh.position.y = by + Math.sin(t * 6.2 + p) * 0.28;
            mesh.position.z = bz + Math.cos(t * 2.4 + p) * 0.30;
          }
        };

        actorsGroup.add(mesh);
      }
    })
    .catch(() => {
      // Non-fatal in headless tests without asset server
    });

  return root;
}
