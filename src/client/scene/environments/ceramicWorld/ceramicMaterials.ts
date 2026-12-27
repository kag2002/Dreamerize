import * as THREE from 'three';
const chuDauCobaltWrapUrl = '/assets/ceramic/ceramic_wrap_chudau_cobalt_1797186535833.jpg';
const chuDauPolychromeWrapUrl = '/assets/ceramic/ceramic_wrap_chudau_polychrome_1797186582994.jpg';
const batTrangCeladonWrapUrl = '/assets/ceramic/ceramic_wrap_battrang_celadon_1797186560151.jpg';
const batTrangCrackleCobaltWrapUrl = '/assets/ceramic/ceramic_wrap_battrang_crackle_cobalt_1797186584602.jpg';
const phuLangEelSkinWrapUrl = '/assets/ceramic/ceramic_wrap_phulang_eelskin_1797186536080.jpg';
const phuLangVillageReliefWrapUrl = '/assets/ceramic/ceramic_wrap_phulang_village_relief_1797186598396.jpg';
const bauTrucChamWrapUrl = '/assets/ceramic/ceramic_wrap_bautruc_cham_1797186538844.jpg';
const royalGoldLotusWrapUrl = '/assets/ceramic/ceramic_wrap_royal_gold_lotus_1797186536139.jpg';
import { mulberry32 } from '../../framework/math';
import { ResourceScope } from '../../framework/ResourceScope';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import {
  createGlazedCeramicTerrainMaterial,
  createPorcelainSkyDomeMaterial,
} from './ceramicEnvironmentShaders';

export interface CeramicMaterialLibrary {
  // 1. Chu Dau (Hai Duong): Rice-husk ash ivory + fine underglaze cobalt brushwork
  chuDauIvory: THREE.MeshPhysicalMaterial;
  chuDauCobaltPattern: THREE.MeshPhysicalMaterial;
  chuDauPolychromeWrap: THREE.MeshPhysicalMaterial;
  chuDauRoofTile: THREE.MeshPhysicalMaterial;

  // 2. Bat Trang (Hanoi): Fine antique crackle, deep jade celadon, crisp cobalt, aged kiln brick
  batTrangCrackle: THREE.MeshPhysicalMaterial;
  batTrangCrackleCobaltWrap: THREE.MeshPhysicalMaterial;
  batTrangCeladon: THREE.MeshPhysicalMaterial;
  batTrangCobalt: THREE.MeshPhysicalMaterial;
  batTrangKilnBrick: THREE.MeshStandardMaterial;

  // 3. Phu Lang (Bac Ninh): Amber-chestnut eel-skin stoneware + hand-embossed relief
  phuLangEelSkin: THREE.MeshPhysicalMaterial;
  phuLangVillageReliefWrap: THREE.MeshPhysicalMaterial;
  phuLangDarkBronze: THREE.MeshPhysicalMaterial;
  phuLangRawClay: THREE.MeshStandardMaterial;

  // 4. Bau Truc (Ninh Thuan - Cham): Matte open-fired smoke-clouded terracotta + Cham brick/sandstone
  bauTrucTerracotta: THREE.MeshPhysicalMaterial;
  bauTrucSmoked: THREE.MeshPhysicalMaterial;
  bauTrucSandstone: THREE.MeshStandardMaterial;

  // 5. Imperial Gilded Lotus Brocade Wrap (Central Spire & Monuments)
  royalGoldLotusWrap: THREE.MeshPhysicalMaterial;

  // Raw loaded seamless wrap textures for per-artifact unique glazing across 800 exhibits
  wrapTextures: {
    chuDauCobalt: THREE.Texture;
    chuDauPolychrome: THREE.Texture;
    batTrangCeladon: THREE.Texture;
    batTrangCrackleCobalt: THREE.Texture;
    phuLangEelSkin: THREE.Texture;
    phuLangVillageRelief: THREE.Texture;
    bauTrucCham: THREE.Texture;
    royalGoldLotus: THREE.Texture;
  };

  // Procedural tactile micro-relief maps for batched vessel clearcoat glazes
  glazeBumpMaps: {
    crackle: THREE.Texture;
    phuLang: THREE.Texture;
    bauTruc: THREE.Texture;
    celadonRelief: THREE.Texture;
  };

  // Contrasting dual-material trim accents for vessel rims, handles, spouts, tripod legs & easels
  trimBronze: THREE.MeshPhysicalMaterial;
  trimIronwood: THREE.MeshStandardMaterial;
  trimStoneware: THREE.MeshStandardMaterial;

  // Architectural, Paving, Botanical & Dynamic Shaders
  turntableMosaic: THREE.MeshPhysicalMaterial;
  shardWalkway: THREE.MeshStandardMaterial;
  agedStone: THREE.MeshStandardMaterial;
  warmTimber: THREE.MeshStandardMaterial;
  bronzeAccent: THREE.MeshStandardMaterial;
  barkMat: THREE.MeshStandardMaterial;
  foliageWillowMat: THREE.MeshStandardMaterial;
  foliageBanyanMat: THREE.MeshStandardMaterial;
  foliageBambooMat: THREE.MeshStandardMaterial;
  foliageJade: THREE.MeshStandardMaterial;
  cactusGreen: THREE.MeshStandardMaterial;
  lotusPetal: THREE.MeshStandardMaterial;
  kilnEmber: THREE.ShaderMaterial;
  chuDauWater: THREE.ShaderMaterial;
  ceramicRiverWater: THREE.ShaderMaterial;
  waterfallStream: THREE.ShaderMaterial;
  smokePlume: THREE.ShaderMaterial;
  skyDome: THREE.ShaderMaterial;
  terrainMat: THREE.MeshPhysicalMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;

  timeUniform: { value: number };
}

function makeCanvasTexture(
  scope: ResourceScope,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  opts: {
    srgb?: boolean;
    repeat?: [number, number];
    anisotropy?: number;
    alpha?: boolean;
  } = {},
): THREE.Texture {
  const repeatX = opts.repeat?.[0] ?? 1;
  const repeatY = opts.repeat?.[1] ?? 1;

  // Headless Node unit test safe fallback
  if (typeof document === 'undefined') {
    const data = new Uint8Array([180, 175, 165, 255]);
    const dt = new THREE.DataTexture(data, 1, 1);
    dt.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    dt.wrapS = THREE.RepeatWrapping;
    dt.wrapT = THREE.RepeatWrapping;
    dt.repeat.set(repeatX, repeatY);
    dt.needsUpdate = true;
    return scope.trackTexture(dt);
  }

  const scale = isMobileOrTabletDevice() && size > 512 ? 512 / size : 1;
  const actualSize = Math.round(size * scale);
  const canvas = document.createElement('canvas');
  canvas.width = actualSize;
  canvas.height = actualSize;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (scale !== 1) ctx.scale(scale, scale);
    if (!opts.alpha) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);
    } else {
      ctx.clearRect(0, 0, size, size);
    }
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = opts.alpha ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = opts.alpha ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(opts.anisotropy ?? 4, 8);
  tex.needsUpdate = true;
  return scope.trackTexture(tex);
}

/**
 * 1. Museum-Grade Chu Dau Porcelain: Warm rice-husk ash glaze + delicate cobalt brushwork
 */
function createChuDauTextures(scope: ResourceScope, anisotropy: number) {
  const rng = mulberry32(145001);

  const albedo = makeCanvasTexture(
    scope,
    1024,
    (ctx, s) => {
      // Aged warm rice-husk ash glaze (never stark snow white)
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#E8DFCC');
      grad.addColorStop(0.45, '#DFD5BE');
      grad.addColorStop(0.85, '#D4C8AE');
      grad.addColorStop(1, '#BFA98B'); // unglazed stoneware foot patina
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Subtle mineral ash grain & hairline glaze aging
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle =
          rng() > 0.5 ? 'rgba(130, 118, 98, 0.10)' : 'rgba(248, 244, 232, 0.14)';
        ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 3, 2);
      }

      // Delicate double cobalt hairline borders (top, shoulder, waist, foot)
      const drawRule = (y: number, lw: number, alpha: number) => {
        ctx.strokeStyle = `rgba(22, 52, 102, ${alpha})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      };
      [78, 92, 186, 198, s - 198, s - 186, s - 92, s - 78].forEach((y, idx) =>
        drawRule(y, idx % 2 === 0 ? 4.5 : 2.2, 0.78),
      );

      // Classic Chu Dau lotus-petal collar band (canh sen) along upper and lower registers
      const petalCount = 16;
      const pw = s / petalCount;
      for (let i = 0; i < petalCount; i++) {
        const cx = (i + 0.5) * pw;
        // Upper collar petals
        ctx.strokeStyle = 'rgba(24, 58, 112, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - pw * 0.44, 96);
        ctx.quadraticCurveTo(cx, 180, cx + pw * 0.44, 96);
        ctx.stroke();
        ctx.fillStyle = 'rgba(34, 76, 142, 0.22)';
        ctx.fill();

        // Lower lotus lappets
        ctx.beginPath();
        ctx.moveTo(cx - pw * 0.44, s - 96);
        ctx.quadraticCurveTo(cx, s - 180, cx + pw * 0.44, s - 96);
        ctx.stroke();
        ctx.fill();
      }

      // Main register: Intricate hand-brushed chrysanthemum & peony scroll (hoa cuc day)
      const drawScroll = (strokeCol: string, lw: number, fillAlpha: number) => {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = 0; x <= s; x += 6) {
          const y = s * 0.5 + Math.sin((x / s) * Math.PI * 6) * 115;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Delicate spiraling leaf tendrils
        for (let t = 0; t < 18; t++) {
          const tx = (t + 0.5) * (s / 18);
          const ty = s * 0.5 + Math.sin((tx / s) * Math.PI * 6) * 115;
          const dir = t % 2 === 0 ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(tx + 24, ty + dir * 48, tx + 42, ty + dir * 22);
          ctx.stroke();
        }

        // Layered cobalt chrysanthemum blooms
        for (let b = 0; b < 6; b++) {
          const cx = (b + 0.5) * (s / 6);
          const cy = s * 0.5 + (b % 2 === 0 ? -92 : 92);
          ctx.fillStyle = `rgba(24, 58, 114, ${fillAlpha})`;
          for (let ring = 0; ring < 2; ring++) {
            const count = ring === 0 ? 14 : 10;
            const dist = ring === 0 ? 34 : 18;
            for (let p = 0; p < count; p++) {
              const ang = (p / count) * Math.PI * 2 + ring * 0.2;
              ctx.beginPath();
              ctx.ellipse(
                cx + Math.cos(ang) * dist,
                cy + Math.sin(ang) * dist,
                ring === 0 ? 17 : 10,
                ring === 0 ? 6.5 : 4.5,
                ang,
                0,
                Math.PI * 2,
              );
              ctx.fill();
            }
          }
          ctx.strokeStyle = strokeCol;
          ctx.beginPath();
          ctx.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx.stroke();
        }
      };

      // Underglaze ink bleed halo + crisp hand-painted pass
      drawScroll('rgba(46, 92, 156, 0.22)', 13, 0.16);
      drawScroll('rgba(20, 48, 96, 0.82)', 3.6, 0.56);
    },
    { srgb: true, anisotropy },
  );

  // Cylindrical yin-yang roof tile (ngoi am duong) bump & cobalt glaze map
  const roofAlbedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      const cols = 10;
      const rows = 8;
      const cw = s / cols;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * rh;
          const g = ctx.createLinearGradient(x, y, x + cw, y);
          g.addColorStop(0, '#16335A');
          g.addColorStop(0.32, '#2B5B96');
          g.addColorStop(0.55, '#4176B5');
          g.addColorStop(0.85, '#1D4172');
          g.addColorStop(1, '#102442');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, cw, rh);

          // Overlapping tile shadow lip
          ctx.fillStyle = 'rgba(8, 16, 30, 0.42)';
          ctx.fillRect(x, y + rh - 6, cw, 6);
          ctx.fillStyle = 'rgba(220, 232, 245, 0.16)';
          ctx.fillRect(x + cw * 0.25, y + 3, cw * 0.35, 4);
        }
      }
    },
    { srgb: true, repeat: [2, 2], anisotropy },
  );

  const roofBump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      const cols = 10;
      const rows = 8;
      const cw = s / cols;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * rh;
          const g = ctx.createLinearGradient(x, y, x + cw, y);
          g.addColorStop(0, '#383838');
          g.addColorStop(0.5, '#EAEAEA');
          g.addColorStop(1, '#383838');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, cw, rh);
          ctx.fillStyle = '#181818';
          ctx.fillRect(x, y + rh - 5, cw, 5);
        }
      }
    },
    { srgb: false, repeat: [2, 2], anisotropy },
  );

  return { albedo, roofAlbedo, roofBump };
}

/**
 * 2. Heirloom Bat Trang Fine Antique Crackle Glaze (Men Ran Co) & Celadon Roof
 */
function createBatTrangTextures(scope: ResourceScope, anisotropy: number) {
  const rng = mulberry32(160026);
  // Dense high-frequency Voronoi cell network for realistic fine porcelain craquelure (not thick plaster cracks)
  const seedCount = 210;
  const pts: [number, number][] = [];
  for (let i = 0; i < seedCount; i++) {
    pts.push([rng(), rng()]);
  }

  const drawCrackle = (ctx: CanvasRenderingContext2D, s: number, asBump: boolean) => {
    const img = ctx.createImageData(s, s);
    const data = img.data;
    for (let y = 0; y < s; y++) {
      const ny = y / s;
      for (let x = 0; x < s; x++) {
        const nx = x / s;
        let d1 = 99;
        let d2 = 99;
        for (let k = 0; k < seedCount; k++) {
          let dx = Math.abs(nx - pts[k][0]);
          let dy = Math.abs(ny - pts[k][1]);
          if (dx > 0.5) dx = 1 - dx;
          if (dy > 0.5) dy = 1 - dy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
        const edge = d2 - d1;
        // Razor-fine delicate antique ink-stained crackle lines
        const fineCrack = Math.max(0, 1 - edge / 0.0036);
        const teaHalo = Math.max(0, 1 - edge / 0.012) * 0.14;
        const idx = (y * s + x) * 4;

        if (asBump) {
          const val = Math.round(238 - fineCrack * 85);
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
          data[idx + 3] = 255;
        } else {
          // Warm aged ivory-celadon glaze with subtle sepia-tea stained hairline network
          const r = 218 - teaHalo * 34 - fineCrack * 88;
          const g = 211 - teaHalo * 38 - fineCrack * 94;
          const b = 192 - teaHalo * 42 - fineCrack * 92;
          data[idx] = Math.max(55, Math.min(255, Math.round(r)));
          data[idx + 1] = Math.max(50, Math.min(255, Math.round(g)));
          data[idx + 2] = Math.max(44, Math.min(255, Math.round(b)));
          data[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const crackleAlbedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => drawCrackle(ctx, s, false),
    { srgb: true, repeat: [2, 2], anisotropy },
  );
  const crackleBump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => drawCrackle(ctx, s, true),
    { srgb: false, repeat: [2, 2], anisotropy },
  );

  // Authentic aged red-brown Bat Trang kiln brick masonry
  const brickAlbedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#4B3A30';
      ctx.fillRect(0, 0, s, s);
      const rows = 12;
      const cols = 6;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const bx = c * cw + offset;
          const by = r * rh;
          const tone = 0.8 + rng() * 0.35;
          const red = Math.min(180, Math.round(126 * tone));
          const grn = Math.min(120, Math.round(64 * tone));
          const blu = Math.min(90, Math.round(45 * tone));
          ctx.fillStyle = `rgb(${red},${grn},${blu})`;
          ctx.fillRect(bx + 3, by + 3, cw - 6, rh - 6);
          // Soot & wood-ash kiln vitrification patina
          if (rng() > 0.55) {
            ctx.fillStyle = 'rgba(32, 24, 20, 0.28)';
            ctx.fillRect(bx + 3, by + 3, cw - 6, rh * 0.4);
          }
        }
      }
    },
    { srgb: true, repeat: [3, 3], anisotropy },
  );

  const brickBump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#242424';
      ctx.fillRect(0, 0, s, s);
      const rows = 12;
      const cols = 6;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 165 + Math.round(rng() * 55);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(c * cw + offset + 4, r * rh + 4, cw - 8, rh - 8);
        }
      }
    },
    { srgb: false, repeat: [3, 3], anisotropy },
  );

  return { crackleAlbedo, crackleBump, brickAlbedo, brickBump };
}

/**
 * 3. Phu Lang Deep Chestnut & Honey-Amber Eel-Skin Stoneware (Men Da Luon)
 */
function createPhuLangTextures(scope: ResourceScope, anisotropy: number) {
  const rng = mulberry32(170051);

  const albedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#AE742C');
      grad.addColorStop(0.28, '#834A19');
      grad.addColorStop(0.68, '#582E11');
      grad.addColorStop(1, '#3A1D0B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Organic eel-skin kiln mottling & glossy amber vertical glaze runs
      for (let i = 0; i < 650; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const rx = 3 + rng() * 11;
        const ry = 12 + rng() * 48;
        ctx.fillStyle =
          rng() > 0.48 ? 'rgba(196, 138, 56, 0.16)' : 'rgba(38, 17, 7, 0.24)';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fine iron-spot speckles characteristic of Cau River clay
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(26, 14, 8, 0.25)' : 'rgba(225, 180, 108, 0.14)';
        ctx.fillRect(rng() * s, rng() * s, 2, 2);
      }
    },
    { srgb: true, anisotropy },
  );

  const bump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, s, s);
      // Hand-thrown pottery wheel horizontal striations
      for (let y = 0; y < s; y += 4) {
        const v = 115 + Math.round(Math.sin(y * 0.55) * 18 + (rng() - 0.5) * 14);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, s, 3);
      }
      // Subtle embossed wave reliefs (dap noi)
      ctx.strokeStyle = '#DFDFDF';
      ctx.lineWidth = 7;
      for (let row = 0; row < 4; row++) {
        const y = 70 + row * 120;
        ctx.beginPath();
        for (let x = 0; x <= s; x += 12) {
          const yy = y + Math.sin((x / s) * Math.PI * 6 + row) * 11;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    },
    { srgb: false, anisotropy },
  );

  const roughness = makeCanvasTexture(
    scope,
    256,
    (ctx, s) => {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#545454');
      grad.addColorStop(0.55, '#828282');
      grad.addColorStop(1, '#B8B8B8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 200; i++) {
        const g = Math.round(62 + rng() * 115);
        ctx.fillStyle = `rgba(${g},${g},${g},0.32)`;
        ctx.fillRect(rng() * s, rng() * s, 5 + rng() * 10, 22 + rng() * 55);
      }
    },
    { srgb: false, anisotropy },
  );

  return { albedo, bump, roughness };
}

/**
 * 4. Bau Truc Authentic Open-Fired Smoked Cham Terracotta & Ancient Cham Brick
 */
function createBauTrucTextures(scope: ResourceScope, anisotropy: number) {
  const rng = mulberry32(180076);

  const albedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#9F4A2C';
      ctx.fillRect(0, 0, s, s);

      // Natural sun-baked red earth + wood-straw carbon fire clouds
      for (let i = 0; i < 240; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const r = 16 + rng() * 68;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        const pick = rng();
        if (pick < 0.34) {
          g.addColorStop(0, 'rgba(32, 24, 20, 0.54)');
          g.addColorStop(1, 'rgba(32, 24, 20, 0)');
        } else if (pick < 0.68) {
          g.addColorStop(0, 'rgba(196, 102, 54, 0.34)');
          g.addColorStop(1, 'rgba(196, 102, 54, 0)');
        } else {
          g.addColorStop(0, 'rgba(116, 46, 26, 0.32)');
          g.addColorStop(1, 'rgba(116, 46, 26, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine mineral sand grit & hand-coiled burnishing marks
      for (let i = 0; i < 2800; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(230, 186, 136, 0.14)' : 'rgba(28, 18, 14, 0.18)';
        ctx.fillRect(rng() * s, rng() * s, 2, 2);
      }

      // Subtle shell-incised Cham geometric waves
      ctx.strokeStyle = 'rgba(52, 28, 18, 0.42)';
      ctx.lineWidth = 2.2;
      for (let row = 0; row < 5; row++) {
        const y = 52 + row * 96;
        ctx.beginPath();
        for (let x = 0; x <= s; x += 8) {
          const yy = y + Math.sin((x / s) * Math.PI * 12) * 6;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    },
    { srgb: true, anisotropy },
  );

  const bump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 3) {
        const v = 122 + Math.round((rng() - 0.5) * 26);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, s, 3);
      }
      for (let i = 0; i < 3200; i++) {
        const v = rng() > 0.5 ? 174 : 84;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rng() * s, rng() * s, 2, 2);
      }
    },
    { srgb: false, anisotropy },
  );

  return { albedo, bump };
}

/**
 * Architectural Stone, Timber, Tree Bark & Alpha-Cutout Botanical Foliage Sprays
 */
function createNaturalAndArchitecturalTextures(scope: ResourceScope, anisotropy: number) {
  const rng = mulberry32(771122);

  // Carved weathered Vietnamese blue-grey temple stone (da xanh Thanh Hoa)
  const stoneAlbedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#7A7D76';
      ctx.fillRect(0, 0, s, s);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 104 + Math.round(rng() * 34);
          ctx.fillStyle = `rgb(${v},${v + 3},${v - 2})`;
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
          // Mossy mortar & weathered stone patina
          if (rng() > 0.55) {
            ctx.fillStyle = 'rgba(66, 86, 54, 0.24)';
            ctx.fillRect(c * cw + off + 2, r * rh + rh - 10, cw - 4, 8);
          }
        }
      }
      for (let i = 0; i < 2000; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(220,220,210,0.08)' : 'rgba(30,35,30,0.12)';
        ctx.fillRect(rng() * s, rng() * s, 3, 3);
      }
    },
    { srgb: true, repeat: [2, 2], anisotropy },
  );

  const stoneBump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#303030';
      ctx.fillRect(0, 0, s, s);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 160 + Math.round(rng() * 55);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
        }
      }
    },
    { srgb: false, repeat: [2, 2], anisotropy },
  );

  // Rich antique Vietnamese ironwood (go lim) grain
  const timberAlbedo = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#4A2E1B';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 3) {
        const shade = Math.sin(x * 0.11) * 14 + (rng() - 0.5) * 16;
        const r = Math.max(30, Math.min(115, Math.round(74 + shade)));
        const g = Math.max(18, Math.min(78, Math.round(45 + shade * 0.65)));
        const b = Math.max(12, Math.min(54, Math.round(27 + shade * 0.45)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, 0, 3, s);
      }
    },
    { srgb: true, anisotropy },
  );

  // Realistic rough tree bark
  const barkAlbedo = makeCanvasTexture(
    scope,
    256,
    (ctx, s) => {
      ctx.fillStyle = '#49392C';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 320; i++) {
        const x = rng() * s;
        const y = rng() * s;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(32, 22, 16, 0.45)' : 'rgba(110, 95, 76, 0.25)';
        ctx.fillRect(x, y, 2 + rng() * 5, 18 + rng() * 44);
      }
    },
    { srgb: true, repeat: [2, 3], anisotropy },
  );

  // Alpha-cutout realistic botanical leaf-frond spray cards (eliminates cartoon blob trees!)
  const makeLeafSpray = (kind: 'willow' | 'banyan' | 'bamboo') =>
    makeCanvasTexture(
      scope,
      256,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        if (kind === 'willow') {
          // Graceful arched weeping-willow bough silhouette (tapered organic waterfall, zero boxy edges)
          const cx = s * 0.5;
          // Soft arching top crown foliage
          for (let i = 0; i < 28; i++) {
            const ang = Math.PI + rng() * Math.PI;
            const rad = 14 + rng() * (s * 0.28);
            const lx = cx + Math.cos(ang) * rad * 1.15;
            const ly = s * 0.28 + Math.sin(ang) * rad * 0.55;
            const bright = 0.72 + rng() * 0.42;
            ctx.fillStyle = `rgb(${Math.round(64 * bright)},${Math.round(104 * bright)},${Math.round(48 * bright)})`;
            ctx.beginPath();
            ctx.ellipse(lx, ly, 12 + rng() * 8, 5 + rng() * 4, (rng() - 0.5) * 1.2, 0, Math.PI * 2);
            ctx.fill();
          }
          // Cascading drooping willow strands with organically varying lengths & feathered tips
          const strandCount = 13;
          for (let strand = 0; strand < strandCount; strand++) {
            const frac = (strand / (strandCount - 1)) * 2 - 1; // -1..1
            const archLift = (1 - frac * frac) * 0.35;
            const startX = cx + frac * (s * 0.34) + (rng() - 0.5) * 8;
            const startY = s * (0.14 + (1 - archLift) * 0.16);
            const maxLen = s * (0.48 + (1 - Math.abs(frac) * 0.55) * 0.34 + (rng() - 0.5) * 0.14);
            const endY = Math.min(s - 10, startY + maxLen);
            const sway = frac * 14 + (rng() - 0.5) * 12;

            ctx.strokeStyle = 'rgba(58, 76, 38, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(startX + sway * 0.6, (startY + endY) * 0.5, startX + sway, endY);
            ctx.stroke();

            for (let y = startY + 6; y < endY - 4; y += 9) {
              const t = (y - startY) / Math.max(1, endY - startY);
              const px = startX + sway * t * (0.65 + 0.35 * t);
              const side = Math.floor(y) % 2 === 0 ? 1 : -1;
              const bright = (0.72 + (1 - t) * 0.28) * (0.82 + rng() * 0.32);
              const leafLen = (11.5 - t * 4.5) * (0.85 + rng() * 0.3);
              ctx.fillStyle = `rgb(${Math.round(68 * bright)},${Math.round(112 * bright)},${Math.round(52 * bright)})`;
              ctx.save();
              ctx.translate(px + side * 4.5, y);
              ctx.rotate(side * (0.48 + t * 0.25));
              ctx.beginPath();
              ctx.ellipse(0, 0, leafLen, 2.7, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        } else if (kind === 'bamboo') {
          // Pointed radiating Asian bamboo leaf clusters
          const cx = s * 0.5;
          const cy = s * 0.72;
          for (let i = 0; i < 34; i++) {
            const ang = -Math.PI * 0.92 + rng() * Math.PI * 0.84;
            const len = 46 + rng() * 72;
            const bright = 0.75 + rng() * 0.45;
            ctx.fillStyle = `rgb(${Math.round(68 * bright)},${Math.round(114 * bright)},${Math.round(56 * bright)})`;
            ctx.save();
            ctx.translate(cx + (rng() - 0.5) * 44, cy + (rng() - 0.5) * 32);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(len * 0.45, -7, len, 0);
            ctx.quadraticCurveTo(len * 0.45, 7, 0, 0);
            ctx.fill();
            ctx.restore();
          }
        } else {
          // Lush layered tropical Vietnamese banyan foliage cluster
          const cx = s * 0.5;
          const cy = s * 0.52;
          for (let i = 0; i < 68; i++) {
            const ang = rng() * Math.PI * 2;
            const dist = Math.sqrt(rng()) * (s * 0.36);
            const lx = cx + Math.cos(ang) * dist;
            const ly = cy + Math.sin(ang) * dist;
            const bright = 0.65 + (1 - dist / (s * 0.45)) * 0.48 + rng() * 0.2;
            ctx.fillStyle = `rgb(${Math.round(52 * bright)},${Math.round(92 * bright)},${Math.round(44 * bright)})`;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang + rng() * 0.8);
            ctx.beginPath();
            ctx.ellipse(0, 0, 18 + rng() * 10, 9 + rng() * 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      },
      { srgb: true, alpha: true, anisotropy },
    );

  // Subtle detailed ground micro-grain bump map (used across all 4 terrain realms)
  const groundDetailBump = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        const v = 86 + Math.round(rng() * 88);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 4, 2 + rng() * 4);
      }
    },
    { srgb: false, repeat: [26, 26], anisotropy },
  );

  // Central Turntable refined artisan stone + inlaid four-glaze mosaic
  const turntable = makeCanvasTexture(
    scope,
    1024,
    (ctx, s) => {
      const cx = s / 2;
      const cy = s / 2;
      ctx.fillStyle = '#C9BEAA';
      ctx.fillRect(0, 0, s, s);

      // Rich muted mineral glaze quadrants (refined earthy ceramic tones, not cartoon primaries)
      const quadColors = ['#264C78', '#296556', '#7E4A22', '#954328'];
      for (let q = 0; q < 4; q++) {
        const a0 = q * (Math.PI / 2);
        const a1 = a0 + Math.PI / 2;
        const grad = ctx.createRadialGradient(cx, cy, 80, cx, cy, s * 0.47);
        grad.addColorStop(0, '#D7CEBB');
        grad.addColorStop(0.28, quadColors[q]);
        grad.addColorStop(1, '#36332F');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, s * 0.465, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      // Concentric inlaid brass & granite wheel grooves + cobblestone joints
      for (let r = 72; r < s * 0.48; r += 36) {
        ctx.strokeStyle = r % 72 === 0 ? 'rgba(222, 206, 178, 0.78)' : 'rgba(26, 22, 18, 0.46)';
        ctx.lineWidth = r % 72 === 0 ? 6 : 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let ray = 0; ray < 32; ray++) {
        const ang = (ray / 32) * Math.PI * 2;
        ctx.strokeStyle = 'rgba(28, 24, 20, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 90, cy + Math.sin(ang) * 90);
        ctx.lineTo(cx + Math.cos(ang) * (s * 0.465), cy + Math.sin(ang) * (s * 0.465));
        ctx.stroke();
      }

      // Central lotus stoneware medallion
      ctx.fillStyle = '#DED4BE';
      ctx.beginPath();
      ctx.arc(cx, cy, 94, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9E793B';
      ctx.lineWidth = 10;
      ctx.stroke();

      // 12-petal carved lotus compass inside center medallion
      for (let p = 0; p < 12; p++) {
        const a = (p / 12) * Math.PI * 2;
        ctx.fillStyle = p % 2 === 0 ? '#244A75' : '#296656';
        ctx.save();
        ctx.translate(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    { srgb: true, anisotropy },
  );

  // Inlaid ceramic shard stepping pavement
  const shards = makeCanvasTexture(
    scope,
    512,
    (ctx, s) => {
      ctx.fillStyle = '#7E7261';
      ctx.fillRect(0, 0, s, s);
      const palette = ['#DDD2BC', '#254C7A', '#2B6858', '#834E24', '#9A482B', '#B8AA92'];
      for (let i = 0; i < 420; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const rad = 7 + rng() * 14;
        ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
        ctx.beginPath();
        const sides = 4 + Math.floor(rng() * 3);
        for (let k = 0; k < sides; k++) {
          const ang = (k / sides) * Math.PI * 2 + rng() * 0.45;
          const px = x + Math.cos(ang) * rad;
          const py = y + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 36, 30, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    },
    { srgb: true, repeat: [3, 3], anisotropy },
  );

  // Soft radial ambient occlusion contact shadow disc (grounds monuments & trees even without shadow maps)
  const contactShadow = makeCanvasTexture(
    scope,
    128,
    (ctx, s) => {
      const c = s * 0.5;
      const g = ctx.createRadialGradient(c, c, s * 0.06, c, c, s * 0.5);
      g.addColorStop(0, 'rgba(18, 16, 12, 0.56)');
      g.addColorStop(0.55, 'rgba(18, 16, 12, 0.28)');
      g.addColorStop(1, 'rgba(18, 16, 12, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    { srgb: true, alpha: true, anisotropy: 1 },
  );

  return {
    stoneAlbedo,
    stoneBump,
    timberAlbedo,
    barkAlbedo,
    willowLeaf: makeLeafSpray('willow'),
    banyanLeaf: makeLeafSpray('banyan'),
    bambooLeaf: makeLeafSpray('bamboo'),
    groundDetailBump,
    turntable,
    shards,
    contactShadow,
  };
}

/**
 * Inject authentic glaze physics onto MeshPhysicalMaterial via onBeforeCompile
 */
function enhanceGlazeShader(
  material: THREE.MeshPhysicalMaterial,
  mode: 'chu-dau' | 'celadon' | 'phu-lang' | 'bau-truc',
): void {
  material.customProgramCacheKey = () => `ceramic_glaze_v2_${mode}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCeramicWorldPos;
        varying vec3 vCeramicWorldNormal;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 cWPos = modelMatrix * vec4(transformed, 1.0);
        vCeramicWorldPos = cWPos.xyz;
        vCeramicWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    let fragInject = '';
    if (mode === 'chu-dau') {
      fragInject = `
        float ashPool = sin(vCeramicWorldPos.y * 2.2 + vCeramicWorldPos.x * 0.7) * 0.5 + 0.5;
        vec3 ashTint = mix(vec3(0.96, 0.94, 0.89), vec3(0.88, 0.92, 0.89), ashPool * 0.28);
        // Ground contact AO near terrain
        float contactAo = smoothstep(-0.2, 0.65, vCeramicWorldPos.y);
        diffuseColor.rgb *= ashTint * mix(0.82, 1.0, contactAo);
      `;
    } else if (mode === 'celadon') {
      fragInject = `
        vec3 cViewDir = normalize(cameraPosition - vCeramicWorldPos);
        float cRim = pow(1.0 - max(0.0, dot(normalize(vCeramicWorldNormal), cViewDir)), 2.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.48, 0.78, 0.68), cRim * 0.36);
      `;
    } else if (mode === 'phu-lang') {
      fragInject = `
        float drip = fract(sin(floor(vCeramicWorldPos.x * 4.5 + vCeramicWorldPos.z * 4.5) * 12.9898) * 43758.5453);
        float heightFade = smoothstep(0.0, 3.6, vCeramicWorldPos.y + drip * 0.6);
        diffuseColor.rgb *= mix(vec3(0.72, 0.58, 0.48), vec3(1.10, 0.98, 0.84), heightFade);
      `;
    } else if (mode === 'bau-truc') {
      fragInject = `
        float sm1 = sin(vCeramicWorldPos.x * 0.6 + vCeramicWorldPos.y * 0.85) * cos(vCeramicWorldPos.z * 0.65 - vCeramicWorldPos.y * 0.45);
        float sm2 = sin(vCeramicWorldPos.x * 1.8 - vCeramicWorldPos.z * 1.5) * 0.5;
        float smokePatch = smoothstep(0.32, 0.92, sm1 * 0.62 + sm2 * 0.42 + 0.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.10, 0.08), smokePatch * 0.44);
      `;
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCeramicWorldPos;
        varying vec3 vCeramicWorldNormal;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${fragInject}`,
      );
  };
}

/**
 * Photorealistic World-Space Multi-Biome PBR Terrain Shader:
 * Eliminates flat/snowy terrain completely by procedurally synthesizing lush Vietnamese grass,
 * mossy riverbank boulders, aged Bát Tràng courtyard tiles, terraced Phù Lãng clay earth,
 * wind-rippled Ninh Thuận golden sand dunes, wet darkened shorelines, and slope rock outcrops!
 */
function enhancePhotorealTerrainShader(material: THREE.MeshStandardMaterial): void {
  material.customProgramCacheKey = () => 'ceramic_photoreal_terrain_v2';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerPos;
        varying vec3 vTerNorm;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 tWPos = modelMatrix * vec4(transformed, 1.0);
        vTerPos = tWPos.xyz;
        vTerNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerPos;
        varying vec3 vTerNorm;
        float tHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = tHash(i);
          float b = tHash(i + vec2(1.0, 0.0));
          float c = tHash(i + vec2(0.0, 1.0));
          float d = tHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float tFbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * tNoise(p);
            p *= 2.06;
            amp *= 0.5;
          }
          return v;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wp = vTerPos.xz;
        float nLarge = tFbm(wp * 0.075);
        float nMed = tFbm(wp * 0.28 + vec2(13.4, 7.1));
        float nFine = tNoise(wp * 1.85);
        float slope = clamp(1.0 - vTerNorm.y, 0.0, 1.0);

        // Biome weights
        float wx = smoothstep(-10.0, 10.0, wp.x);
        float wz = smoothstep(-10.0, 10.0, wp.y);

        // NOTE: Three.js diffuseColor.rgb is in LINEAR color space (sRGB^2.2)!
        // 1. NW Chu Dau: Rich sunlit Vietnamese riverside emerald grass + mossy limestone flagstones
        vec3 chuDauGrass = mix(vec3(0.036, 0.078, 0.022), vec3(0.088, 0.145, 0.036), nLarge);
        vec3 chuDauClover = mix(chuDauGrass, vec3(0.055, 0.112, 0.032), nMed);
        vec3 chuDauStone = mix(vec3(0.165, 0.155, 0.128), vec3(0.110, 0.105, 0.088), nMed);
        float stonePatch = smoothstep(0.56, 0.78, nMed) * smoothstep(8.0, 16.0, length(wp - vec2(-32.0, -32.0)));
        vec3 colCD = mix(chuDauClover, chuDauStone, stonePatch * 0.52);

        // 2. NE Bat Trang: Aged red-terracotta village courtyard brick + deep mossy river grass
        vec2 brickUv = fract(wp * 0.92);
        float mortar = step(0.07, brickUv.x) * step(0.07, brickUv.y);
        vec3 btBrick = mix(vec3(0.052, 0.044, 0.036), vec3(0.175, 0.068, 0.038), mortar * (0.72 + nFine * 0.28));
        vec3 btGrass = mix(vec3(0.034, 0.076, 0.028), vec3(0.072, 0.124, 0.038), nLarge);
        float courtMask = 1.0 - smoothstep(13.0, 26.0, length(wp - vec2(32.0, -24.0)));
        vec3 colBT = mix(btGrass, btBrick, clamp(courtMask * 0.82 + smoothstep(0.62, 0.84, nMed) * 0.28, 0.0, 1.0));

        // 3. SW Phu Lang: Terraced warm chestnut-ochre Cau River clay + lush olive hillside grass
        vec3 plClay = mix(vec3(0.145, 0.064, 0.026), vec3(0.245, 0.115, 0.044), nLarge);
        vec3 plGrass = mix(vec3(0.058, 0.092, 0.026), vec3(0.105, 0.135, 0.034), nMed);
        vec3 colPL = mix(plClay, plGrass, smoothstep(0.36, 0.70, nLarge) * 0.58);

        // 4. SE Bau Truc: Sun-drenched Ninh Thuan wind-rippled golden ochre sand dunes
        float ripple = sin(wp.x * 2.4 + wp.y * 1.5 + nMed * 3.8) * 0.5 + 0.5;
        vec3 colBTr = mix(vec3(0.29, 0.155, 0.062), vec3(0.44, 0.265, 0.108), ripple * 0.42 + nLarge * 0.58);
        colBTr = mix(colBTr, vec3(0.21, 0.088, 0.038), smoothstep(0.58, 0.86, nMed) * 0.36);

        vec3 northCol = mix(colCD, colBT, wx);
        vec3 southCol = mix(colPL, colBTr, wx);
        vec3 baseTerrain = mix(northCol, southCol, wz);

        // Steep weathered limestone & mossy clay cliff faces on hillsides & outer foothills
        vec3 cliffRock = mix(vec3(0.062, 0.066, 0.056), vec3(0.135, 0.125, 0.105), nMed);
        float cliffMask = smoothstep(0.16, 0.46, slope) + smoothstep(6.2, 13.5, vTerPos.y) * 0.45;
        baseTerrain = mix(baseTerrain, cliffRock, clamp(cliffMask, 0.0, 0.82));

        // Wet darkened river mud, pebbles & mossy banks right along water edges
        float shoreWet = 1.0 - smoothstep(-0.55, 0.18, vTerPos.y);
        vec3 wetBank = mix(vec3(0.028, 0.025, 0.018), vec3(0.065, 0.058, 0.042), nFine);
        baseTerrain = mix(baseTerrain, wetBank, shoreWet * 0.90);

        // Subtle tactile micro-variation & gentle central plaza rim contact AO
        float plazaAo = smoothstep(9.2, 12.6, length(wp));
        baseTerrain *= (0.86 + nFine * 0.24) * mix(0.76, 1.0, plazaAo);
        diffuseColor.rgb = baseTerrain;
      `,
      );
  };
}

/**
 * Photorealistic Fresnel + Multi-Octave Wave-Normal Sky-Reflecting Water Shader
 * (Zero grid/polka-dot artifacts!)
 */
function createRealisticWaterShader(
  scope: ResourceScope,
  timeUniform: { value: number },
  opts: {
    deepColor: string;
    shallowColor: string;
    skyColor: string;
    sunColor: string;
    cobaltRipple?: boolean;
  },
): THREE.ShaderMaterial {
  return scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: timeUniform,
        uDeep: { value: new THREE.Color(opts.deepColor) },
        uShallow: { value: new THREE.Color(opts.shallowColor) },
        uSky: { value: new THREE.Color(opts.skyColor) },
        uSunCol: { value: new THREE.Color(opts.sunColor) },
        uSunDir: { value: new THREE.Vector3(0.52, 0.36, 0.77).normalize() },
        uCobaltMode: { value: opts.cobaltRipple ? 1.0 : 0.0 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w1 = sin(wp.x * 0.55 + wp.z * 0.35 + uTime * 1.45) * 0.022;
          float w2 = cos(wp.x * 0.32 - wp.z * 0.62 + uTime * 1.15) * 0.018;
          wp.y += w1 + w2;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uSky;
        uniform vec3 uSunCol;
        uniform vec3 uSunDir;
        uniform float uCobaltMode;
        varying vec3 vWorldPos;

        float wHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float wNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
            mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float waveHeight(vec2 p, float t) {
          float h = 0.0;
          h += wNoise(p * 0.52 + vec2(t * 0.34, t * 0.18)) * 0.50;
          h += wNoise(p * 1.15 - vec2(t * 0.28, -t * 0.42)) * 0.28;
          h += wNoise(p * 2.45 + vec2(-t * 0.46, t * 0.32)) * 0.14;
          h += wNoise(p * 4.80 + vec2(t * 0.65, t * 0.55)) * 0.08;
          return h;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float eps = 0.16;
          float h0 = waveHeight(p, uTime);
          float hx = waveHeight(p + vec2(eps, 0.0), uTime);
          float hz = waveHeight(p + vec2(0.0, eps), uTime);
          vec3 N = normalize(vec3((h0 - hx) * 1.55, 1.0, (h0 - hz) * 1.55));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float NdotV = max(0.0, dot(N, V));
          // Physical Schlick Fresnel reflection
          float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.2);

          // Rich water body absorption color
          vec3 waterBody = mix(uDeep, uShallow, clamp(h0 * 0.95, 0.0, 1.0));

          // Optional delicate cobalt porcelain ripple shimmer for Chu Dau Lotus Lake
          if (uCobaltMode > 0.5) {
            float distCenter = length(p - vec2(-32.0, -32.0));
            float ring = sin(distCenter * 1.8 - uTime * 1.4 + h0 * 3.5) * 0.5 + 0.5;
            waterBody = mix(waterBody, vec3(0.16, 0.34, 0.56), smoothstep(0.68, 0.96, ring) * 0.28);
          }

          // Sky + horizon reflection tint
          vec3 R = reflect(-V, N);
          vec3 skyRefl = mix(uSky, vec3(0.95, 0.85, 0.70), pow(1.0 - clamp(R.y, 0.0, 1.0), 3.0));
          vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.88, 0.08, 0.92));

          // Crisp sunlit water sparkles
          vec3 L = normalize(uSunDir);
          float spec = pow(max(0.0, dot(R, L)), 140.0);
          float glint = pow(max(0.0, dot(R, L)), 24.0) * 0.16;
          col += uSunCol * (spec * 1.65 + glint);

          gl_FragColor = vec4(col, 0.93);
        }
      `,
      transparent: true,
    }),
  );
}

function loadWrapTexture(
  scope: ResourceScope,
  url: string,
  fallbackHex: string,
  anisotropy: number,
  repeat: [number, number] = [1, 1],
): THREE.Texture {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    const c = new THREE.Color(fallbackHex);
    const data = new Uint8Array([
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
    ]);
    const dt = new THREE.DataTexture(data, 1, 1);
    dt.colorSpace = THREE.SRGBColorSpace;
    dt.wrapS = THREE.RepeatWrapping;
    dt.wrapT = THREE.RepeatWrapping;
    dt.repeat.set(repeat[0], repeat[1]);
    dt.needsUpdate = true;
    return scope.trackTexture(dt);
  }
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = Math.min(anisotropy, 8);
  return scope.trackTexture(tex);
}

export function createCeramicMaterialLibrary(
  scope: ResourceScope,
  maxAnisotropy = 4,
): CeramicMaterialLibrary {
  const timeUniform = { value: 0 };

  const chuDauTex = createChuDauTextures(scope, maxAnisotropy);
  const batTrangTex = createBatTrangTextures(scope, maxAnisotropy);
  const phuLangTex = createPhuLangTextures(scope, maxAnisotropy);
  const bauTrucTex = createBauTrucTextures(scope, maxAnisotropy);
  const natTex = createNaturalAndArchitecturalTextures(scope, maxAnisotropy);

  // Load all 8 museum-grade seamless ceramic glaze & imperial lacquer image wraps
  const wrapTextures = {
    chuDauCobalt: loadWrapTexture(scope, chuDauCobaltWrapUrl, '#DFD5BE', maxAnisotropy, [1, 1]),
    chuDauPolychrome: loadWrapTexture(scope, chuDauPolychromeWrapUrl, '#E2D6BE', maxAnisotropy, [1, 1]),
    batTrangCeladon: loadWrapTexture(scope, batTrangCeladonWrapUrl, '#296E5D', maxAnisotropy, [1, 1]),
    batTrangCrackleCobalt: loadWrapTexture(scope, batTrangCrackleCobaltWrapUrl, '#D4C8AE', maxAnisotropy, [1, 1]),
    phuLangEelSkin: loadWrapTexture(scope, phuLangEelSkinWrapUrl, '#834A19', maxAnisotropy, [1, 1]),
    phuLangVillageRelief: loadWrapTexture(scope, phuLangVillageReliefWrapUrl, '#935927', maxAnisotropy, [1, 1]),
    bauTrucCham: loadWrapTexture(scope, bauTrucChamWrapUrl, '#9F4A2C', maxAnisotropy, [1, 1]),
    royalGoldLotus: loadWrapTexture(scope, royalGoldLotusWrapUrl, '#B8842E', maxAnisotropy, [1, 1]),
  };

  // --- 1. CHU DAU (Warm Ash Ivory + Photo-Realistic Cobalt & Polychrome Underglaze Wraps) ---
  const chuDauIvory = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: '#E6DEC9',
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.94,
      clearcoatRoughness: 0.09,
      reflectivity: 0.88,
    }),
  );
  enhanceGlazeShader(chuDauIvory, 'chu-dau');

  const chuDauCobaltPattern = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.chuDauCobalt,
      bumpMap: batTrangTex.crackleBump,
      bumpScale: 0.015,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      reflectivity: 0.94,
    }),
  );
  enhanceGlazeShader(chuDauCobaltPattern, 'chu-dau');

  const chuDauPolychromeWrap = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.chuDauPolychrome,
      bumpMap: batTrangTex.crackleBump,
      bumpScale: 0.018,
      roughness: 0.15,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
    }),
  );
  enhanceGlazeShader(chuDauPolychromeWrap, 'chu-dau');

  const chuDauRoofTile = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: chuDauTex.roofAlbedo,
      bumpMap: chuDauTex.roofBump,
      bumpScale: 0.075,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
    }),
  );

  // --- 2. BAT TRANG (Fine Antique Crackle + Deep Jade Celadon Relief + Kiln Brick) ---
  const batTrangCrackle = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: batTrangTex.crackleAlbedo,
      bumpMap: batTrangTex.crackleBump,
      bumpScale: 0.014,
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      reflectivity: 0.92,
    }),
  );

  const batTrangCrackleCobaltWrap = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.batTrangCrackleCobalt,
      bumpMap: batTrangTex.crackleBump,
      bumpScale: 0.018,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.94,
    }),
  );

  const batTrangCeladon = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.batTrangCeladon,
      bumpMap: chuDauTex.roofBump,
      bumpScale: 0.032,
      roughness: 0.16,
      metalness: 0.03,
      clearcoat: 0.98,
      clearcoatRoughness: 0.07,
      reflectivity: 0.94,
    }),
  );
  enhanceGlazeShader(batTrangCeladon, 'celadon');

  const batTrangCobalt = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: '#1A4278',
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.94,
      clearcoatRoughness: 0.09,
    }),
  );

  const batTrangKilnBrick = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: batTrangTex.brickAlbedo,
      bumpMap: batTrangTex.brickBump,
      bumpScale: 0.065,
      roughness: 0.88,
      metalness: 0.03,
    }),
  );

  // --- 3. PHU LANG (Chestnut-Amber Eel-Skin + Hand-Sculpted Relief Stoneware Wraps) ---
  const phuLangEelSkin = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.phuLangEelSkin,
      bumpMap: phuLangTex.bump,
      bumpScale: 0.06,
      roughnessMap: phuLangTex.roughness,
      roughness: 0.42,
      metalness: 0.06,
      clearcoat: 0.56,
      clearcoatRoughness: 0.28,
    }),
  );
  enhanceGlazeShader(phuLangEelSkin, 'phu-lang');

  const phuLangVillageReliefWrap = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.phuLangVillageRelief,
      bumpMap: phuLangTex.bump,
      bumpScale: 0.072,
      roughnessMap: phuLangTex.roughness,
      roughness: 0.44,
      metalness: 0.05,
      clearcoat: 0.48,
      clearcoatRoughness: 0.32,
    }),
  );
  enhanceGlazeShader(phuLangVillageReliefWrap, 'phu-lang');

  const phuLangDarkBronze = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: '#5C3316',
      bumpMap: phuLangTex.bump,
      bumpScale: 0.05,
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.48,
      clearcoatRoughness: 0.3,
    }),
  );
  enhanceGlazeShader(phuLangDarkBronze, 'phu-lang');

  const phuLangRawClay = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#844D2E',
      bumpMap: phuLangTex.bump,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  // --- 4. BAU TRUC (Unglazed Smoked Cham Terracotta + Cham Relief Wrap) ---
  const bauTrucTerracotta = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.bauTrucCham,
      bumpMap: bauTrucTex.bump,
      bumpScale: 0.082,
      roughness: 0.88,
      metalness: 0.0,
      clearcoat: 0.04,
    }),
  );
  enhanceGlazeShader(bauTrucTerracotta, 'bau-truc');

  const bauTrucSmoked = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: '#7D3520',
      map: bauTrucTex.albedo,
      bumpMap: bauTrucTex.bump,
      bumpScale: 0.085,
      roughness: 0.94,
      metalness: 0.0,
      clearcoat: 0.0,
    }),
  );
  enhanceGlazeShader(bauTrucSmoked, 'bau-truc');

  // --- 5. IMPERIAL GILDED LOTUS & PHOENIX BROCADE WRAP (Central Spire & Monuments) ---
  const royalGoldLotusWrap = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: wrapTextures.royalGoldLotus,
      bumpMap: phuLangTex.bump,
      bumpScale: 0.045,
      roughness: 0.24,
      metalness: 0.42,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      emissive: new THREE.Color('#3B1D08'),
      emissiveIntensity: 0.22,
    }),
  );

  const bauTrucSandstone = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#B58958',
      map: natTex.stoneAlbedo,
      bumpMap: natTex.stoneBump,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  // --- ARCHITECTURAL, STONE, TIMBER & REALISTIC FOLIAGE ---
  const turntableMosaic = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      map: natTex.turntable,
      bumpMap: natTex.stoneBump,
      bumpScale: 0.025,
      roughness: 0.48,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
    }),
  );

  const shardWalkway = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.shards,
      bumpMap: natTex.stoneBump,
      bumpScale: 0.04,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );

  const agedStone = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.stoneAlbedo,
      bumpMap: natTex.stoneBump,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const warmTimber = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.timberAlbedo,
      bumpMap: natTex.barkAlbedo,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const bronzeAccent = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#A77D3A',
      roughness: 0.32,
      metalness: 0.82,
    }),
  );

  // Rich contrasting trim materials for dual-group ceramic vessel rims, handles, spouts, tripods & easels
  const trimBronze = scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: '#C29648',
      roughness: 0.28,
      metalness: 0.82,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    }),
  );

  const trimIronwood = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#4B2B18',
      map: natTex.timberAlbedo,
      bumpMap: natTex.barkAlbedo,
      bumpScale: 0.035,
      roughness: 0.62,
      metalness: 0.06,
    }),
  );

  const trimStoneware = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#5C3A24',
      bumpMap: phuLangTex.bump,
      bumpScale: 0.045,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );

  const glazeBumpMaps = {
    crackle: batTrangTex.crackleBump,
    phuLang: phuLangTex.bump,
    bauTruc: bauTrucTex.bump,
    celadonRelief: chuDauTex.roofBump,
  };

  const barkMat = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.barkAlbedo,
      bumpMap: natTex.barkAlbedo,
      bumpScale: 0.06,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const foliageWillowMat = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.willowLeaf,
      alphaTest: 0.48,
      side: THREE.DoubleSide,
      roughness: 0.74,
      metalness: 0.0,
    }),
  );

  const foliageBanyanMat = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.banyanLeaf,
      alphaTest: 0.48,
      side: THREE.DoubleSide,
      roughness: 0.76,
      metalness: 0.0,
    }),
  );

  const foliageBambooMat = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: natTex.bambooLeaf,
      alphaTest: 0.46,
      side: THREE.DoubleSide,
      roughness: 0.7,
      metalness: 0.0,
    }),
  );

  const foliageJade = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#3B6342',
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const cactusGreen = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#4D6B3C',
      bumpMap: natTex.barkAlbedo,
      bumpScale: 0.05,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const lotusPetal = scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: '#D9868D',
      roughness: 0.52,
      metalness: 0.0,
    }),
  );

  // Glazed Bat Trang Porcelain Terrain Material (world-space men chảy, men rạn, men lam & Kintsugi gold)
  const terrainMat = createGlazedCeramicTerrainMaterial(scope);

  // Grounded radial contact shadow decal material (provides realistic AO even on software WebGL)
  const contactShadowMat = scope.trackMaterial(
    new THREE.MeshBasicMaterial({
      map: natTex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );

  // --- REALISTIC FRESNEL WATER SHADERS ---
  const chuDauWater = createRealisticWaterShader(scope, timeUniform, {
    deepColor: '#163448',
    shallowColor: '#2E5E6C',
    skyColor: '#8FB2CA',
    sunColor: '#FFE5B8',
    cobaltRipple: true,
  });

  const ceramicRiverWater = createRealisticWaterShader(scope, timeUniform, {
    deepColor: '#17383E',
    shallowColor: '#2E6260',
    skyColor: '#98B7C9',
    sunColor: '#FFE2B0',
    cobaltRipple: false,
  });

  const waterfallStream = scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float streak = sin(vUv.x * 26.0) * 0.5 + 0.5;
          float fall = fract(vUv.y * 3.2 + uTime * 1.85);
          float foam = smoothstep(0.28, 0.86, sin(fall * 6.2831 + streak * 2.2) * 0.5 + 0.5);
          vec3 col = mix(vec3(0.42, 0.68, 0.72), vec3(0.95, 0.96, 0.94), foam * 0.75);
          float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          gl_FragColor = vec4(col, edge * 0.84);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const kilnEmber = scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float flicker = 0.84 + 0.16 * sin(uTime * 7.2 + vUv.x * 11.0) * cos(uTime * 5.4 + vUv.y * 9.0);
          vec3 core = vec3(1.15, 0.88, 0.42);
          vec3 ember = vec3(0.95, 0.30, 0.06);
          vec3 col = mix(core, ember, smoothstep(0.12, 0.92, d)) * flicker;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const smokePlume = scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.x += sin(pos.y * 0.85 - uTime * 1.35) * 0.28 * uv.y;
          pos.z += cos(pos.y * 0.75 - uTime * 1.05) * 0.24 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float wisp = sin(vUv.y * 8.5 - uTime * 1.9 + vUv.x * 5.5) * 0.5 + 0.5;
          float fade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float side = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
          gl_FragColor = vec4(vec3(0.84, 0.80, 0.74), fade * side * (0.14 + wisp * 0.16));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Enclosing Glazed Porcelain Sky Dome ("Inside a Vast Fired Vessel")
  const skyDome = createPorcelainSkyDomeMaterial(scope, timeUniform);

  return {
    chuDauIvory,
    chuDauCobaltPattern,
    chuDauPolychromeWrap,
    chuDauRoofTile,
    batTrangCrackle,
    batTrangCrackleCobaltWrap,
    batTrangCeladon,
    batTrangCobalt,
    batTrangKilnBrick,
    phuLangEelSkin,
    phuLangVillageReliefWrap,
    phuLangDarkBronze,
    phuLangRawClay,
    bauTrucTerracotta,
    bauTrucSmoked,
    bauTrucSandstone,
    royalGoldLotusWrap,
    wrapTextures,
    glazeBumpMaps,
    trimBronze,
    trimIronwood,
    trimStoneware,
    turntableMosaic,
    shardWalkway,
    agedStone,
    warmTimber,
    bronzeAccent,
    barkMat,
    foliageWillowMat,
    foliageBanyanMat,
    foliageBambooMat,
    foliageJade,
    cactusGreen,
    lotusPetal,
    kilnEmber,
    chuDauWater,
    ceramicRiverWater,
    waterfallStream,
    smokePlume,
    skyDome,
    terrainMat,
    contactShadowMat,
    timeUniform,
  };
}
