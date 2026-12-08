import * as THREE from 'three';

export interface CastleTextureSet {
  shojiFineMap: THREE.CanvasTexture;
  shojiFineEmissive: THREE.CanvasTexture;
  shojiTallMap: THREE.CanvasTexture;
  shojiTallEmissive: THREE.CanvasTexture;
  marumadoMap: THREE.CanvasTexture;
  marumadoEmissive: THREE.CanvasTexture;
  fusumaMap: THREE.CanvasTexture;
  fusumaEmissive: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  tatamiMap: THREE.CanvasTexture;
  tatamiBump: THREE.CanvasTexture;
  kawaraMap: THREE.CanvasTexture;
  kawaraBump: THREE.CanvasTexture;
  chochinMap: THREE.CanvasTexture;
  chochinEmissive: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws organic washi paper fibers + localized warm interior glow pool
 */
function paintWashiGlow(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  emissiveMode: boolean,
  hotspotX = 0.52,
  hotspotY = 0.58,
) {
  ctx.fillStyle = emissiveMode ? '#3a1a0c' : '#6c4228';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(
    w * hotspotX,
    h * hotspotY,
    w * 0.04,
    w * hotspotX,
    h * hotspotY,
    Math.max(w, h) * 0.72,
  );
  if (emissiveMode) {
    grad.addColorStop(0, '#fff7de');
    grad.addColorStop(0.28, '#ffcf86');
    grad.addColorStop(0.62, '#d8732d');
    grad.addColorStop(1, '#4c1b0c');
  } else {
    grad.addColorStop(0, '#f5d9a8');
    grad.addColorStop(0.4, '#d99e5b');
    grad.addColorStop(0.8, '#96542d');
    grad.addColorStop(1, '#5a2d18');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Secondary warm bounce glow on opposite side for depth
  const grad2 = ctx.createRadialGradient(
    w * (1 - hotspotX),
    h * 0.32,
    w * 0.02,
    w * (1 - hotspotX),
    h * 0.32,
    w * 0.42,
  );
  grad2.addColorStop(0, emissiveMode ? 'rgba(255, 224, 150, 0.38)' : 'rgba(255, 210, 140, 0.25)');
  grad2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad2;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper fibers
  ctx.strokeStyle = emissiveMode ? 'rgba(255,245,220,0.06)' : 'rgba(70,35,18,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 240; i++) {
    const x = (Math.sin(i * 127.1) * 0.5 + 0.5) * w;
    const y = (Math.cos(i * 311.7) * 0.5 + 0.5) * h;
    const len = 8 + (i % 18);
    const angle = (i * 1.7) % Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }
}

/**
 * 1. Fine dense Kumiko / Shoji lattice (Image 1 & upper tiers of Image 2)
 */
function createShojiFine(maxAniso: number) {
  const w = 512;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cEmis, ctxE] = makeCanvas(w, h);

  paintWashiGlow(ctxC, w, h, false, 0.58, 0.45);
  paintWashiGlow(ctxE, w, h, true, 0.58, 0.45);

  const drawLattice = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    const wood = isEmissive ? '#000000' : '#1b0f0a';
    const trim = isEmissive ? '#000000' : '#2d1911';

    // Horizontal & vertical fine kumiko grid (12x10)
    const cols = 12;
    const rows = 10;
    ctx.fillStyle = wood;
    for (let i = 1; i < cols; i++) {
      const x = Math.round((i / cols) * w);
      const thick = i % 4 === 0 ? 11 : 4;
      ctx.fillRect(x - Math.floor(thick / 2), 0, thick, h);
    }
    for (let j = 1; j < rows; j++) {
      const y = Math.round((j / rows) * h);
      const thick = j === 2 || j === 8 ? 10 : 4;
      ctx.fillRect(0, y - Math.floor(thick / 2), w, thick);
    }

    // Solid bottom kick-panel (koshi-ita) with vertical slats
    ctx.fillStyle = trim;
    ctx.fillRect(0, h * 0.84, w, h * 0.16);
    if (!isEmissive) {
      ctx.fillStyle = '#120805';
      for (let x = 0; x < w; x += 16) {
        ctx.fillRect(x, h * 0.84, 3, h * 0.16);
      }
    }

    // Outer heavy cedar frame
    const border = 16;
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, w, border);
    ctx.fillRect(0, h - border, w, border);
    ctx.fillRect(0, 0, border, h);
    ctx.fillRect(w - border, 0, border, h);
  };

  drawLattice(ctxC, false);
  drawLattice(ctxE, true);

  return {
    map: configureTexture(cColor, true, maxAniso),
    emissive: configureTexture(cEmis, true, maxAniso),
  };
}

/**
 * 2. Tall Glowing Corridor Shoji + Ranma Transom (Image 2 hero foreground rooms)
 */
function createShojiTall(maxAniso: number) {
  const w = 512;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cEmis, ctxE] = makeCanvas(w, h);

  paintWashiGlow(ctxC, w, h, false, 0.48, 0.62);
  paintWashiGlow(ctxE, w, h, true, 0.48, 0.62);

  const drawFrame = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    const dark = isEmissive ? '#000000' : '#180c08';
    const mid = isEmissive ? '#000000' : '#2a150e';

    // Upper ranma transom band (top 20%)
    const transomY = Math.round(h * 0.22);
    ctx.fillStyle = dark;
    ctx.fillRect(0, transomY - 8, w, 16);

    // Fine vertical slats in ranma
    for (let x = 16; x < w - 16; x += 18) {
      ctx.fillRect(x, 12, 4, transomY - 12);
    }

    // 4 tall sliding shoji panels below transom
    const panels = 4;
    for (let i = 1; i < panels; i++) {
      const px = Math.round((i / panels) * w);
      ctx.fillStyle = dark;
      ctx.fillRect(px - 7, transomY, 14, h - transomY);
    }

    // Delicate inner horizontal muntins
    ctx.fillStyle = mid;
    for (let r = 1; r <= 3; r++) {
      const py = transomY + ((h - transomY - 56) * r) / 4;
      ctx.fillRect(0, py - 2, w, 4);
    }

    // Lower baseboard + outer border
    ctx.fillStyle = dark;
    ctx.fillRect(0, h - 54, w, 54);
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, 0, 16, h);
    ctx.fillRect(w - 16, 0, 16, h);
  };

  drawFrame(ctxC, false);
  drawFrame(ctxE, true);

  return {
    map: configureTexture(cColor, true, maxAniso),
    emissive: configureTexture(cEmis, true, maxAniso),
  };
}

/**
 * 3. Circular Marumado Moon Window Panel (Image 1 hanging vertical rooms)
 */
function createMarumado(maxAniso: number) {
  const w = 512;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cEmis, ctxE] = makeCanvas(w, h);

  const drawPanel = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    // Wood plaster backing
    ctx.fillStyle = isEmissive ? '#000000' : '#332018';
    ctx.fillRect(0, 0, w, h);

    if (!isEmissive) {
      // Subtle plaster mottling
      ctx.fillStyle = '#473025';
      ctx.fillRect(24, 24, w - 48, h - 48);
    }

    // Two circular windows stacked or one grand central window
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radius = w * 0.34;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    paintWashiGlow(ctx, w, h, isEmissive, 0.5, 0.52);

    // Lattice bars inside moon window
    ctx.fillStyle = isEmissive ? '#000000' : '#1b0e09';
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(cx + i * 38 - 3, cy - radius, 6, radius * 2);
      ctx.fillRect(cx - radius, cy + i * 38 - 3, radius * 2, 6);
    }
    ctx.restore();

    // Circular cedar ring frame
    ctx.strokeStyle = isEmissive ? '#000000' : '#1a0d08';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Outer heavy timber frame
    ctx.strokeStyle = isEmissive ? '#000000' : '#140906';
    ctx.lineWidth = 28;
    ctx.strokeRect(0, 0, w, h);
  };

  drawPanel(ctxC, false);
  drawPanel(ctxE, true);

  return {
    map: configureTexture(cColor, true, maxAniso),
    emissive: configureTexture(cEmis, true, maxAniso),
  };
}

/**
 * 4. Hand-painted Sumi-e Gold-Leaf Fusuma Screen Mural (Image 2 Nakime Stage Backdrop)
 */
function createFusumaMural(maxAniso: number) {
  const w = 1024;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cEmis, ctxE] = makeCanvas(w, h);

  const drawMural = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    // Antique gold leaf background with warm spotlight gradient
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.65);
    if (isEmissive) {
      bg.addColorStop(0, '#ffe4a1');
      bg.addColorStop(0.45, '#d69745');
      bg.addColorStop(1, '#542610');
    } else {
      bg.addColorStop(0, '#e8c47a');
      bg.addColorStop(0.5, '#ba853e');
      bg.addColorStop(1, '#683b1c');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle gold-leaf foil grid squares
    ctx.strokeStyle = isEmissive ? 'rgba(255,240,180,0.08)' : 'rgba(90,50,15,0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Drifting golden mist bands
    ctx.fillStyle = isEmissive ? 'rgba(255,235,175,0.22)' : 'rgba(245,215,150,0.26)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(
        150 + i * 160,
        120 + (i % 3) * 110,
        150 + (i % 2) * 60,
        24 + (i % 3) * 10,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Sumi-e ink gnarled pine tree sweeping from left across center
    const ink = isEmissive ? 'rgba(18, 8, 4, 0.78)' : 'rgba(26, 15, 10, 0.88)';
    const inkSoft = isEmissive ? 'rgba(30, 14, 7, 0.45)' : 'rgba(42, 24, 15, 0.52)';

    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Main trunk
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(90, h);
    ctx.bezierCurveTo(130, 360, 210, 290, 340, 220);
    ctx.bezierCurveTo(460, 155, 570, 190, 690, 120);
    ctx.stroke();

    // Secondary sweeping branches
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(270, 255);
    ctx.bezierCurveTo(380, 280, 480, 320, 620, 285);
    ctx.stroke();

    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(410, 185);
    ctx.bezierCurveTo(470, 115, 580, 75, 760, 95);
    ctx.stroke();

    // Right-side weeping willow / bamboo reeds
    ctx.strokeStyle = inkSoft;
    ctx.lineWidth = 5;
    for (let b = 0; b < 9; b++) {
      const bx = 760 + b * 28;
      ctx.beginPath();
      ctx.moveTo(bx, h);
      ctx.quadraticCurveTo(bx - 18, h * 0.55, bx + 14, 140 + (b % 3) * 40);
      ctx.stroke();
    }

    // Pine needle fans (clusters of radial sumi strokes)
    const clusters = [
      [340, 210, 52],
      [430, 165, 58],
      [560, 155, 62],
      [685, 115, 56],
      [615, 280, 48],
      [755, 95, 44],
      [220, 290, 42],
      [490, 298, 45],
    ];
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    for (const [cx, cy, rad] of clusters) {
      for (let a = -Math.PI * 0.92; a <= -Math.PI * 0.08; a += 0.14) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.72);
        ctx.stroke();
      }
    }

    // Cranes / Herons silhouettes (traditional Kano-school motif like Image 2)
    const drawCrane = (x: number, y: number, scale: number, flying: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = ink;
      if (flying) {
        ctx.beginPath();
        ctx.moveTo(-28, 4);
        ctx.quadraticCurveTo(-8, -18, 4, -2);
        ctx.quadraticCurveTo(18, -22, 34, -4);
        ctx.quadraticCurveTo(12, -2, 6, 8);
        ctx.quadraticCurveTo(-6, 4, -28, 4);
        ctx.fill();
      } else {
        // Standing crane
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 10, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(12, -5);
        ctx.quadraticCurveTo(22, -26, 16, -38);
        ctx.lineTo(28, -40);
        ctx.moveTo(-4, 8);
        ctx.lineTo(-6, 36);
        ctx.moveTo(4, 8);
        ctx.lineTo(8, 36);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawCrane(640, 395, 1.25, false);
    drawCrane(705, 415, 0.95, false);
    drawCrane(505, 225, 0.85, true);
    drawCrane(240, 145, 0.72, true);

    // 4-panel Fusuma vertical wooden borders & recessed circular pulls (hikite)
    const frameColor = isEmissive ? '#000000' : '#1b0d08';
    ctx.fillStyle = frameColor;
    for (let i = 0; i <= 4; i++) {
      const fx = Math.round((i / 4) * w);
      ctx.fillRect(fx - 5, 0, 10, h);
    }
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);

    // Circular bronze hikite door pulls
    for (let p = 0; p < 4; p++) {
      const pullX = (p / 4) * w + (p % 2 === 0 ? w / 4 - 28 : 28);
      ctx.fillStyle = frameColor;
      ctx.beginPath();
      ctx.arc(pullX, h * 0.56, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawMural(ctxC, false);
  drawMural(ctxE, true);

  return {
    map: configureTexture(cColor, true, maxAniso),
    emissive: configureTexture(cEmis, true, maxAniso),
  };
}

/**
 * 5. Dark Weathered Cedar Wood (Beams, Columns, Staircases, Railings)
 */
function createWoodCedar(maxAniso: number) {
  const w = 512;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cBump, ctxB] = makeCanvas(w, h);

  ctxC.fillStyle = '#2d1710';
  ctxC.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, w, h);

  // Horizontal planks & wood grain streaks
  const planks = 6;
  const plankH = h / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const toneShift = ((p * 37) % 18) - 9;
    ctxC.fillStyle = `rgb(${46 + toneShift}, ${24 + Math.floor(toneShift * 0.6)}, ${16 + Math.floor(toneShift * 0.4)})`;
    ctxC.fillRect(0, y0, w, plankH - 2);

    // Wood grain lines
    for (let g = 0; g < 48; g++) {
      const gy = y0 + (g / 48) * plankH;
      const alpha = 0.08 + ((g * 19 + p * 7) % 10) * 0.015;
      ctxC.strokeStyle = g % 2 === 0 ? `rgba(18, 7, 4, ${alpha})` : `rgba(110, 62, 36, ${alpha * 0.8})`;
      ctxC.lineWidth = 1 + (g % 2);
      ctxC.beginPath();
      ctxC.moveTo(0, gy);
      for (let x = 0; x <= w; x += 32) {
        const wave = Math.sin(x * 0.018 + p * 2.1 + g * 0.4) * 2.4;
        ctxC.lineTo(x, gy + wave);
      }
      ctxC.stroke();

      ctxB.strokeStyle = g % 2 === 0 ? 'rgba(40,40,40,0.35)' : 'rgba(210,210,210,0.22)';
      ctxB.lineWidth = 1;
      ctxB.beginPath();
      ctxB.moveTo(0, gy);
      ctxB.lineTo(w, gy + Math.sin(p + g) * 2);
      ctxB.stroke();
    }

    // Plank seam
    ctxC.fillStyle = '#120705';
    ctxC.fillRect(0, y0 + plankH - 3, w, 3);
    ctxB.fillStyle = '#151515';
    ctxB.fillRect(0, y0 + plankH - 3, w, 3);
  }

  return {
    map: configureTexture(cColor, true, maxAniso, 1, 1),
    bump: configureTexture(cBump, false, maxAniso, 1, 1),
  };
}

/**
 * 6. Woven Japanese Tatami Mat Grid (Image 2 warm golden tatami floor & inverted ceilings)
 */
function createTatami(maxAniso: number) {
  const w = 512;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cBump, ctxB] = makeCanvas(w, h);

  ctxC.fillStyle = '#c49b56';
  ctxC.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, w, h);

  // Authentic staggered tatami mats (2:1 proportion blocks)
  const mats: Array<[number, number, number, number, boolean]> = [
    [0, 0, 256, 128, true],
    [256, 0, 128, 256, false],
    [384, 0, 128, 256, false],
    [0, 128, 128, 256, false],
    [128, 128, 128, 256, false],
    [256, 256, 256, 128, true],
    [0, 384, 256, 128, true],
    [256, 384, 256, 128, true],
  ];

  mats.forEach(([x, y, mw, mh, horiz], idx) => {
    // Slight natural rush tint difference between mats
    const shade = idx % 2 === 0 ? '#cfa55c' : '#be944e';
    ctxC.fillStyle = shade;
    ctxC.fillRect(x, y, mw, mh);

    // Fine woven igusa rush lines
    ctxC.strokeStyle = 'rgba(72, 48, 18, 0.16)';
    ctxB.strokeStyle = 'rgba(200, 200, 200, 0.32)';
    ctxC.lineWidth = 1;
    ctxB.lineWidth = 1;

    if (horiz) {
      for (let yy = y + 3; yy < y + mh; yy += 4) {
        ctxC.beginPath();
        ctxC.moveTo(x, yy);
        ctxC.lineTo(x + mw, yy);
        ctxC.stroke();
        ctxB.beginPath();
        ctxB.moveTo(x, yy);
        ctxB.lineTo(x + mw, yy);
        ctxB.stroke();
      }
    } else {
      for (let xx = x + 3; xx < x + mw; xx += 4) {
        ctxC.beginPath();
        ctxC.moveTo(xx, y);
        ctxC.lineTo(xx, y + mh);
        ctxC.stroke();
        ctxB.beginPath();
        ctxB.moveTo(xx, y);
        ctxB.lineTo(xx, y + mh);
        ctxB.stroke();
      }
    }

    // Dark brocade cloth border (heri)
    ctxC.strokeStyle = '#1d120c';
    ctxC.lineWidth = 7;
    ctxC.strokeRect(x + 3.5, y + 3.5, mw - 7, mh - 7);

    ctxB.strokeStyle = '#202020';
    ctxB.lineWidth = 7;
    ctxB.strokeRect(x + 3.5, y + 3.5, mw - 7, mh - 7);
  });

  return {
    map: configureTexture(cColor, true, maxAniso, 1, 1),
    bump: configureTexture(cBump, false, maxAniso, 1, 1),
  };
}

/**
 * 7. Curved Kawara Ceramic Roof Tiles
 */
function createKawara(maxAniso: number) {
  const w = 512;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cBump, ctxB] = makeCanvas(w, h);

  ctxC.fillStyle = '#1c181a';
  ctxC.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#606060';
  ctxB.fillRect(0, 0, w, h);

  const cols = 12;
  const rows = 10;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;

      // Cylindrical tile shading
      const g = ctxC.createLinearGradient(x, y, x + cw, y);
      g.addColorStop(0, '#120e10');
      g.addColorStop(0.35, '#2f292b');
      g.addColorStop(0.65, '#3b3335');
      g.addColorStop(1, '#100c0d');
      ctxC.fillStyle = g;
      ctxC.fillRect(x, y, cw, ch);

      // Overlap shadow along bottom edge
      ctxC.fillStyle = 'rgba(0,0,0,0.65)';
      ctxC.fillRect(x, y + ch - 5, cw, 5);

      const gb = ctxB.createLinearGradient(x, y, x + cw, y);
      gb.addColorStop(0, '#202020');
      gb.addColorStop(0.5, '#e8e8e8');
      gb.addColorStop(1, '#202020');
      ctxB.fillStyle = gb;
      ctxB.fillRect(x, y, cw, ch - 4);
      ctxB.fillStyle = '#080808';
      ctxB.fillRect(x, y + ch - 4, cw, 4);
    }
  }

  return {
    map: configureTexture(cColor, true, maxAniso, 2, 1),
    bump: configureTexture(cBump, false, maxAniso, 2, 1),
  };
}

/**
 * 8. Ribbed Paper Chochin Lantern Texture
 */
function createChochin(maxAniso: number) {
  const w = 256;
  const h = 256;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cEmis, ctxE] = makeCanvas(w, h);

  const paintLantern = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (isEmissive) {
      g.addColorStop(0, '#6e210a');
      g.addColorStop(0.25, '#ff8e36');
      g.addColorStop(0.52, '#fff0c4');
      g.addColorStop(0.8, '#ff7722');
      g.addColorStop(1, '#5c1808');
    } else {
      g.addColorStop(0, '#782610');
      g.addColorStop(0.25, '#e87c32');
      g.addColorStop(0.52, '#ffdfb0');
      g.addColorStop(0.8, '#d95c1e');
      g.addColorStop(1, '#611c0c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Horizontal bamboo ribs
    ctx.fillStyle = isEmissive ? 'rgba(40,10,2,0.55)' : 'rgba(35,14,8,0.65)';
    for (let y = 16; y < h; y += 22) {
      ctx.fillRect(0, y, w, 3);
    }

    // Subtle decorative dark brush seal band
    ctx.fillStyle = isEmissive ? 'rgba(20,5,2,0.55)' : '#1e0b06';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
  };

  paintLantern(ctxC, false);
  paintLantern(ctxE, true);

  return {
    map: configureTexture(cColor, true, maxAniso),
    emissive: configureTexture(cEmis, true, maxAniso),
  };
}

export function createCastleTextures(maxAnisotropy: number): CastleTextureSet {
  const shojiFine = createShojiFine(maxAnisotropy);
  const shojiTall = createShojiTall(maxAnisotropy);
  const marumado = createMarumado(maxAnisotropy);
  const fusuma = createFusumaMural(maxAnisotropy);
  const wood = createWoodCedar(maxAnisotropy);
  const tatami = createTatami(maxAnisotropy);
  const kawara = createKawara(maxAnisotropy);
  const chochin = createChochin(maxAnisotropy);

  const allTextures = [
    shojiFine.map,
    shojiFine.emissive,
    shojiTall.map,
    shojiTall.emissive,
    marumado.map,
    marumado.emissive,
    fusuma.map,
    fusuma.emissive,
    wood.map,
    wood.bump,
    tatami.map,
    tatami.bump,
    kawara.map,
    kawara.bump,
    chochin.map,
    chochin.emissive,
  ];

  return {
    shojiFineMap: shojiFine.map,
    shojiFineEmissive: shojiFine.emissive,
    shojiTallMap: shojiTall.map,
    shojiTallEmissive: shojiTall.emissive,
    marumadoMap: marumado.map,
    marumadoEmissive: marumado.emissive,
    fusumaMap: fusuma.map,
    fusumaEmissive: fusuma.emissive,
    woodMap: wood.map,
    woodBump: wood.bump,
    tatamiMap: tatami.map,
    tatamiBump: tatami.bump,
    kawaraMap: kawara.map,
    kawaraBump: kawara.bump,
    chochinMap: chochin.map,
    chochinEmissive: chochin.emissive,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
