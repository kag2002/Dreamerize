import * as THREE from 'three';

export interface InkWashTextureBundle {
  paperGrain: THREE.Texture;
  inkStrokes: THREE.Texture;
  pineFoliage: THREE.Texture;
  mapleFoliage: THREE.Texture;
  willowFoliage: THREE.Texture;
  ginkgoFoliage: THREE.Texture;
  plumBlossomFoliage: THREE.Texture;
  lotusLeaf: THREE.Texture;
  vermilionSeal: THREE.Texture;
  inkCloud: THREE.Texture;
  woodGrain: THREE.Texture;
  scrollPaintings: THREE.Texture[];
  steleCalligraphy: THREE.Texture;
  zenRakedSand: THREE.Texture;
  waterfallFlow: THREE.Texture;
  roofTileInk: THREE.Texture;
  stoneWashInk: THREE.Texture;
  dispose: () => void;
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createFallbackTexture(r: number, g: number, b: number, a = 255): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, a, r, g, b, a, r, g, b, a, r, g, b, a]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function finalizeTexture(
  tex: THREE.Texture,
  isColor: boolean,
  repeat: boolean,
  maxAnisotropy: number,
): THREE.Texture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function buildPaperGrainTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(242, 234, 220, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(242, 234, 220, 255);

  const rand = createSeededRandom(104729);
  ctx.fillStyle = '#f2eadc';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 30 + rand() * 90;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = rand() > 0.5 ? 'rgba(218, 204, 180, 0.14)' : 'rgba(252, 248, 238, 0.16)';
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(242, 234, 220, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 6 + rand() * 24;
    const angle = rand() * Math.PI * 2;
    const bend = (rand() - 0.5) * 6;
    ctx.strokeStyle =
      rand() > 0.4
        ? `rgba(176, 160, 134, ${0.06 + rand() * 0.1})`
        : `rgba(255, 252, 245, ${0.12 + rand() * 0.14})`;
    ctx.lineWidth = 0.4 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * len * 0.5 + bend,
      y + Math.sin(angle) * len * 0.5 - bend,
      x + Math.cos(angle) * len,
      y + Math.sin(angle) * len,
    );
    ctx.stroke();
  }

  for (let i = 0; i < 600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = `rgba(92, 82, 68, ${0.04 + rand() * 0.08})`;
    ctx.fillRect(x, y, 1 + rand() * 1.2, 1 + rand() * 1.2);
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, true, maxAnisotropy);
}

function buildInkStrokeTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(128, 128, 128, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(128, 128, 128, 255);

  const rand = createSeededRandom(33921);
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 48; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 18 + rand() * 48;
    const h = 70 + rand() * 190;
    const v = Math.floor(110 + rand() * 90);
    ctx.fillStyle = `rgba(${v}, ${v}, ${v}, ${0.14 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const h = 24 + rand() * 120;
    const drift = (rand() - 0.5) * 22;
    const dark = Math.floor(16 + rand() * 75);
    const alpha = 0.08 + rand() * 0.34;
    ctx.strokeStyle = `rgba(${dark}, ${dark}, ${dark}, ${alpha})`;
    ctx.lineWidth = 0.8 + rand() * 3.2;
    ctx.lineCap = 'round';

    for (const dy of [-512, 0, 512]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy);
      ctx.quadraticCurveTo(x + drift * 0.5, y + dy + h * 0.5, x + drift, y + dy + h);
      ctx.stroke();
    }
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), false, true, maxAnisotropy);
}

function buildPineFoliageTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(30, 32, 36, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(30, 32, 36, 255);

  const rand = createSeededRandom(88173);
  ctx.clearRect(0, 0, 512, 512);

  const rosettes = [
    { cx: 256, cy: 270, r: 122, count: 36, tone: 24 },
    { cx: 165, cy: 295, r: 100, count: 28, tone: 38 },
    { cx: 345, cy: 292, r: 104, count: 28, tone: 34 },
    { cx: 205, cy: 222, r: 95, count: 28, tone: 28 },
    { cx: 312, cy: 228, r: 92, count: 26, tone: 44 },
    { cx: 112, cy: 326, r: 74, count: 20, tone: 54 },
    { cx: 400, cy: 325, r: 74, count: 20, tone: 52 },
  ];

  for (const r of rosettes) {
    const grad = ctx.createRadialGradient(r.cx, r.cy - 18, 6, r.cx, r.cy - 12, r.r * 0.86);
    grad.addColorStop(0, `rgba(${r.tone}, ${r.tone + 2}, ${r.tone + 5}, 0.78)`);
    grad.addColorStop(0.65, `rgba(${r.tone + 18}, ${r.tone + 20}, ${r.tone + 24}, 0.42)`);
    grad.addColorStop(1, 'rgba(30, 32, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(r.cx, r.cy - 14, r.r * 0.88, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (const r of rosettes) {
    for (let i = 0; i < r.count; i++) {
      const t = i / (r.count - 1);
      const angle = -Math.PI * 0.94 + t * Math.PI * 0.88 + (rand() - 0.5) * 0.06;
      const len = r.r * (0.68 + rand() * 0.38);
      const dark = Math.max(12, Math.min(82, r.tone + Math.floor((rand() - 0.5) * 26)));
      ctx.strokeStyle = `rgba(${dark}, ${dark + 2}, ${dark + 4}, ${0.84 + rand() * 0.16})`;
      ctx.lineWidth = 3.2 + rand() * 3.4;

      const x0 = r.cx + Math.cos(angle) * 8;
      const y0 = r.cy + Math.sin(angle) * 8;
      const x1 = r.cx + Math.cos(angle) * len;
      const y1 = r.cy + Math.sin(angle) * len;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 6, x1, y1);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(20, 20, 22, 0.92)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(118, 336);
  ctx.quadraticCurveTo(256, 300, 396, 336);
  ctx.stroke();

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

function buildMapleFoliageTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(200, 35, 28, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(200, 35, 28, 255);

  const rand = createSeededRandom(55109);
  ctx.clearRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(24, 22, 24, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 445);
  ctx.quadraticCurveTo(244, 310, 170, 190);
  ctx.moveTo(246, 330);
  ctx.quadraticCurveTo(300, 250, 368, 175);
  ctx.moveTo(230, 270);
  ctx.quadraticCurveTo(260, 195, 266, 118);
  ctx.stroke();

  const drawMapleLeaf = (cx: number, cy: number, size: number, rot: number, shade: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    const r = Math.min(225, Math.floor(182 + shade * 40));
    const g = Math.floor(24 + shade * 24);
    const b = Math.floor(20 + shade * 18);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.94)`;

    const lobes = [-1.15, -0.58, 0, 0.58, 1.15];
    const lengths = [0.62, 0.86, 1.08, 0.86, 0.62];
    ctx.beginPath();
    ctx.moveTo(0, size * 0.2);
    for (let i = 0; i < lobes.length; i++) {
      const a = lobes[i] - Math.PI * 0.5;
      const len = size * lengths[i];
      const leftA = a - 0.22;
      const rightA = a + 0.22;
      ctx.lineTo(Math.cos(leftA) * len * 0.48, Math.sin(leftA) * len * 0.48);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(rightA) * len * 0.48, Math.sin(rightA) * len * 0.48);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(42, 16, 16, 0.45)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < lobes.length; i++) {
      const a = lobes[i] - Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, size * 0.1);
      ctx.lineTo(Math.cos(a) * size * lengths[i] * 0.72, Math.sin(a) * size * lengths[i] * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  };

  const leafSpots = [
    [168, 185, 58],
    [118, 222, 48],
    [214, 152, 56],
    [268, 128, 60],
    [325, 165, 54],
    [376, 198, 48],
    [282, 224, 58],
    [198, 255, 54],
    [340, 266, 50],
    [152, 294, 46],
    [248, 294, 52],
    [310, 326, 44],
    [224, 196, 46],
    [354, 134, 40],
    [144, 146, 42],
  ];

  for (const [x, y, sz] of leafSpots) {
    drawMapleLeaf(
      x + (rand() - 0.5) * 18,
      y + (rand() - 0.5) * 18,
      sz * (0.88 + rand() * 0.26),
      (rand() - 0.5) * 1.4,
      rand(),
    );
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

function buildVermilionSealTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(200, 35, 28, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(200, 35, 28, 255);

  const rand = createSeededRandom(9941);
  ctx.clearRect(0, 0, 512, 512);

  ctx.fillStyle = '#c8231c';
  ctx.beginPath();
  ctx.roundRect(24, 24, 464, 464, 22);
  ctx.fill();

  ctx.strokeStyle = '#f2eadc';
  ctx.lineWidth = 22;
  ctx.strokeRect(56, 56, 400, 400);

  ctx.strokeStyle = '#f2eadc';
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 山 (Mountain)
  ctx.beginPath();
  ctx.moveTo(256, 102);
  ctx.lineTo(256, 228);
  ctx.moveTo(136, 144);
  ctx.lineTo(136, 228);
  ctx.lineTo(376, 228);
  ctx.lineTo(376, 144);
  ctx.stroke();

  // 水 (Water)
  ctx.beginPath();
  ctx.moveTo(256, 272);
  ctx.lineTo(256, 412);
  ctx.moveTo(132, 304);
  ctx.quadraticCurveTo(192, 304, 198, 344);
  ctx.quadraticCurveTo(188, 390, 128, 408);
  ctx.moveTo(380, 304);
  ctx.quadraticCurveTo(320, 304, 314, 344);
  ctx.quadraticCurveTo(324, 390, 384, 408);
  ctx.stroke();

  for (let i = 0; i < 420; i++) {
    const x = 24 + rand() * 464;
    const y = 24 + rand() * 464;
    ctx.fillStyle = `rgba(242, 234, 220, ${0.08 + rand() * 0.28})`;
    ctx.fillRect(x, y, 2 + rand() * 5, 1.5 + rand() * 3.5);
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

function buildInkCloudTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 256);
  if (!canvas) return createFallbackTexture(242, 234, 220, 120);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(242, 234, 220, 120);

  const rand = createSeededRandom(44201);
  ctx.clearRect(0, 0, 512, 256);

  const puffs = [
    { x: 140, y: 132, rx: 115, ry: 64, a: 0.42 },
    { x: 248, y: 118, rx: 148, ry: 78, a: 0.56 },
    { x: 365, y: 135, rx: 118, ry: 62, a: 0.42 },
    { x: 205, y: 150, rx: 120, ry: 56, a: 0.36 },
    { x: 310, y: 148, rx: 112, ry: 52, a: 0.34 },
  ];

  for (const p of puffs) {
    ctx.save();
    ctx.translate(p.x + (rand() - 0.5) * 14, p.y + (rand() - 0.5) * 10);
    ctx.scale(1, p.ry / p.rx);
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, p.rx);
    grad.addColorStop(0, `rgba(244, 238, 226, ${p.a})`);
    grad.addColorStop(0.55, `rgba(222, 218, 210, ${p.a * 0.65})`);
    grad.addColorStop(1, 'rgba(242, 234, 220, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

function buildWoodGrainTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(44, 46, 51, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(44, 46, 51, 255);

  const rand = createSeededRandom(77312);
  ctx.fillStyle = '#36383e';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 360; i++) {
    const y = rand() * 512;
    const tone = Math.floor(20 + rand() * 52);
    ctx.strokeStyle = `rgba(${tone}, ${tone + 1}, ${tone + 3}, ${0.18 + rand() * 0.35})`;
    ctx.lineWidth = 0.8 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      170,
      y + (rand() - 0.5) * 8,
      340,
      y + (rand() - 0.5) * 8,
      512,
      y + (rand() - 0.5) * 4,
    );
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(14, 14, 16, 0.55)';
  ctx.lineWidth = 2;
  for (let row = 1; row < 6; row++) {
    const y = Math.round((row * 512) / 6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, true, maxAnisotropy);
}

/**
 * Draws 6 distinct museum-grade procedural East Asian hanging ink-scroll paintings
 * for the Grand Living Scroll Gallery Boulevard (Đại Lộ Cuộn Tranh Sống).
 */
function buildMasterworkScrollPainting(variant: number, maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 768);
  if (!canvas) return createFallbackTexture(238, 230, 214, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(238, 230, 214, 255);

  const rand = createSeededRandom(6100 + variant * 1337);

  // Silk brocade border & warm Xuan paper center
  ctx.fillStyle = '#dcd0ba';
  ctx.fillRect(0, 0, 512, 768);
  ctx.fillStyle = '#f2eadc';
  ctx.fillRect(28, 36, 456, 696);
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 36, 456, 696);

  // Subtle paper washes
  for (let i = 0; i < 24; i++) {
    const x = 40 + rand() * 430;
    const y = 50 + rand() * 660;
    const r = 40 + rand() * 110;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(192, 178, 152, 0.14)');
    g.addColorStop(1, 'rgba(242, 234, 220, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(30, 38, 452, 692);
  ctx.clip();

  if (variant === 0) {
    // 1. Vạn Lý Giang Sơn — Tiered Misty Karst Peaks & Vermilion Sun
    ctx.fillStyle = '#c8231c';
    ctx.beginPath();
    ctx.arc(348, 175, 42, 0, Math.PI * 2);
    ctx.fill();

    const drawMountainLayer = (yBase: number, amp: number, shade: string, freq: number, shift: number) => {
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(28, 732);
      for (let x = 28; x <= 484; x += 6) {
        const t = (x - 28) / 456;
        const h =
          Math.pow(Math.abs(Math.sin(t * Math.PI * freq + shift)), 0.72) * amp +
          Math.sin(t * 17 + shift) * 14;
        ctx.lineTo(x, yBase - h);
      }
      ctx.lineTo(484, 732);
      ctx.closePath();
      ctx.fill();
    };
    drawMountainLayer(410, 185, 'rgba(150, 154, 160, 0.55)', 1.9, 0.4);
    drawMountainLayer(515, 195, 'rgba(72, 76, 84, 0.74)', 1.5, 1.8);
    drawMountainLayer(640, 165, 'rgba(26, 28, 32, 0.92)', 1.25, 0.9);
  } else if (variant === 1) {
    // 2. Trúc Lâm Thanh Phong — Ink Bamboo Stalks Swaying in Wind
    ctx.lineCap = 'round';
    for (let s = 0; s < 5; s++) {
      const bx = 115 + s * 68 + (rand() - 0.5) * 20;
      const lean = (s % 2 === 0 ? 1 : -1) * (18 + s * 6);
      const tone = 22 + s * 16;
      ctx.strokeStyle = `rgba(${tone}, ${tone + 2}, ${tone + 4}, 0.88)`;
      ctx.lineWidth = 10 - s * 1.1;
      for (let seg = 0; seg < 6; seg++) {
        const y0 = 720 - seg * 104;
        const y1 = y0 - 94;
        const x0 = bx + (lean * seg) / 6;
        const x1 = bx + (lean * (seg + 1)) / 6;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        // Bamboo node joint
        ctx.fillStyle = `rgba(${tone}, ${tone}, ${tone}, 0.95)`;
        ctx.fillRect(x1 - 7, y1 - 2, 14, 4);

        // Bamboo leaf blades
        for (let l = 0; l < 4; l++) {
          const dir = (l + seg) % 2 === 0 ? 1 : -1;
          const la = dir * (0.35 + l * 0.28);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(x1 + Math.cos(la) * 32, y1 + Math.sin(la) * 22 + 12, x1 + dir * (48 + rand() * 34), y1 + 22 + rand() * 24);
          ctx.lineWidth = 3.2;
          ctx.stroke();
        }
        ctx.lineWidth = 10 - s * 1.1;
      }
    }
  } else if (variant === 2) {
    // 3. Hồng Mai Ngạo Tuyết — Gnarled Ink Plum Branch with Vermilion Blossoms
    ctx.strokeStyle = '#1d1e22';
    ctx.lineCap = 'round';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(460, 680);
    ctx.bezierCurveTo(320, 560, 260, 420, 140, 260);
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(270, 445);
    ctx.quadraticCurveTo(360, 340, 415, 220);
    ctx.moveTo(220, 360);
    ctx.quadraticCurveTo(130, 355, 84, 415);
    ctx.stroke();

    for (let i = 0; i < 34; i++) {
      const t = rand();
      const px = THREE.MathUtils.lerp(110, 425, t) + (rand() - 0.5) * 80;
      const py = THREE.MathUtils.lerp(215, 580, t) + (rand() - 0.5) * 90;
      const br = 8 + rand() * 10;
      ctx.fillStyle = rand() > 0.25 ? '#c8231c' : 'rgba(200, 35, 28, 0.65)';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * br * 0.55, py + Math.sin(a) * br * 0.55, br * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (variant === 3) {
    // 4. Bạch Bộc Phi Tuyền — Cascading White-Ink Waterfall Between Sheer Cliffs
    ctx.fillStyle = '#24262b';
    ctx.beginPath();
    ctx.moveTo(28, 90);
    ctx.lineTo(206, 130);
    ctx.lineTo(192, 610);
    ctx.lineTo(28, 732);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#33363d';
    ctx.beginPath();
    ctx.moveTo(484, 115);
    ctx.lineTo(298, 155);
    ctx.lineTo(318, 625);
    ctx.lineTo(484, 732);
    ctx.closePath();
    ctx.fill();

    // Cascading white negative-space waterfall streaks
    ctx.strokeStyle = 'rgba(246, 240, 228, 0.92)';
    for (let i = 0; i < 16; i++) {
      const wx = 216 + (i / 15) * 76;
      ctx.lineWidth = 2 + rand() * 4;
      ctx.beginPath();
      ctx.moveTo(wx, 132);
      ctx.lineTo(wx + (rand() - 0.5) * 14, 650);
      ctx.stroke();
    }
    const mistG = ctx.createRadialGradient(256, 655, 16, 256, 655, 155);
    mistG.addColorStop(0, 'rgba(242, 234, 220, 0.94)');
    mistG.addColorStop(1, 'rgba(242, 234, 220, 0)');
    ctx.fillStyle = mistG;
    ctx.beginPath();
    ctx.arc(256, 655, 155, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 4) {
    // 5. Tùng Hạc Diên Niên — Ancient Cliff Pine & Soaring Red-Crowned Cranes
    ctx.fillStyle = 'rgba(34, 36, 40, 0.85)';
    ctx.beginPath();
    ctx.moveTo(28, 340);
    ctx.lineTo(175, 420);
    ctx.lineTo(132, 732);
    ctx.lineTo(28, 732);
    ctx.closePath();
    ctx.fill();

    // Twisting pine trunk & brush pads
    ctx.strokeStyle = '#18191c';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(118, 430);
    ctx.bezierCurveTo(215, 365, 290, 390, 385, 345);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(24, 26, 30, 0.82)';
      ctx.beginPath();
      ctx.ellipse(210 + i * 36, 355 - (i % 2) * 28, 46, 18, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Two stylized ink cranes with vermilion crowns
    const drawCrane = (cx: number, cy: number, sc: number) => {
      ctx.strokeStyle = '#141416';
      ctx.lineWidth = 4 * sc;
      ctx.beginPath();
      ctx.moveTo(cx - 42 * sc, cy - 12 * sc);
      ctx.quadraticCurveTo(cx, cy + 16 * sc, cx + 44 * sc, cy - 18 * sc);
      ctx.stroke();
      ctx.fillStyle = '#c8231c';
      ctx.beginPath();
      ctx.arc(cx + 12 * sc, cy - 2 * sc, 5 * sc, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCrane(260, 195, 1.25);
    drawCrane(360, 245, 0.95);
  } else {
    // 6. Ngư Ông Độc Điếu — Solitary Sampan Boat on Endless Mist River & Red Moon
    ctx.fillStyle = '#c8231c';
    ctx.beginPath();
    ctx.arc(178, 190, 48, 0, Math.PI * 2);
    ctx.fill();

    // Soft distant horizon wash
    const wash = ctx.createLinearGradient(0, 350, 0, 560);
    wash.addColorStop(0, 'rgba(130, 134, 140, 0)');
    wash.addColorStop(0.4, 'rgba(130, 134, 140, 0.35)');
    wash.addColorStop(1, 'rgba(130, 134, 140, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(28, 350, 456, 210);

    // Classic minimalist ink sampan silhouette + concentric ripples
    ctx.fillStyle = '#141416';
    ctx.beginPath();
    ctx.moveTo(155, 540);
    ctx.quadraticCurveTo(256, 578, 358, 536);
    ctx.lineTo(328, 558);
    ctx.quadraticCurveTo(256, 580, 182, 558);
    ctx.closePath();
    ctx.fill();
    // Bamboo canopy & angler hat
    ctx.beginPath();
    ctx.arc(248, 542, 26, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(286, 524);
    ctx.lineTo(306, 514);
    ctx.lineTo(326, 524);
    ctx.closePath();
    ctx.fill();
    // Water ripples
    ctx.strokeStyle = 'rgba(44, 46, 51, 0.45)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 5; r++) {
      ctx.beginPath();
      ctx.moveTo(120 + r * 14, 588 + r * 18);
      ctx.lineTo(390 - r * 16, 588 + r * 18);
      ctx.stroke();
    }
  }

  // Vertical calligraphy column lines + signature vermilion artist stamp on every painting
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.72)';
  ctx.lineWidth = 3.2;
  const colX = variant % 2 === 0 ? 74 : 434;
  for (let i = 0; i < 6; i++) {
    const cy = 96 + i * 24;
    ctx.beginPath();
    ctx.moveTo(colX - 8, cy);
    ctx.lineTo(colX + 8, cy + (rand() - 0.5) * 6);
    ctx.moveTo(colX, cy - 6);
    ctx.lineTo(colX + (rand() - 0.5) * 6, cy + 9);
    ctx.stroke();
  }
  // Red cinnabar seal stamp below inscription
  ctx.fillStyle = '#c8231c';
  ctx.fillRect(colX - 11, 250, 22, 22);
  ctx.strokeStyle = '#f2eadc';
  ctx.lineWidth = 2;
  ctx.strokeRect(colX - 8, 253, 16, 16);

  ctx.restore();
  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

/**
 * Engraved dark stone calligraphy stele texture for Bi Lâm (Forest of Steles).
 */
function buildSteleCalligraphyTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(256, 512);
  if (!canvas) return createFallbackTexture(56, 58, 64, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(56, 58, 64, 255);

  const rand = createSeededRandom(92014);
  ctx.fillStyle = '#34373e';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle weathered stone border
  ctx.strokeStyle = 'rgba(220, 212, 198, 0.32)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 18, 228, 476);

  // Columns of engraved pale calligraphic brush glyphs
  ctx.strokeStyle = 'rgba(232, 224, 210, 0.72)';
  ctx.lineCap = 'round';
  for (let col = 0; col < 5; col++) {
    const x = 44 + col * 42;
    for (let row = 0; row < 12; row++) {
      const y = 52 + row * 34;
      ctx.lineWidth = 2.2 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 4 + rand() * 4);
      ctx.lineTo(x + 9, y - 6 + rand() * 4);
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + (rand() - 0.5) * 5, y + 10);
      ctx.moveTo(x - 7, y + 5);
      ctx.quadraticCurveTo(x, y + 1, x + 8, y + 8);
      ctx.stroke();
    }
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

/**
 * Raked concentric Zen gravel pattern for Karesansui Dry-Landscape Garden.
 */
function buildZenRakedSandTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(236, 228, 212, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(236, 228, 212, 255);

  ctx.fillStyle = '#ece3d2';
  ctx.fillRect(0, 0, 512, 512);

  // Parallel raked Zen gravel furrows with soft wave rhythm
  for (let y = 0; y < 512; y += 10) {
    ctx.strokeStyle = 'rgba(138, 132, 122, 0.34)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wy = y + Math.sin((x / 512) * Math.PI * 4) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 251, 244, 0.45)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wy = y + 3.5 + Math.sin((x / 512) * Math.PI * 4) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, true, maxAnisotropy);
}

/**
 * Vertical ink-and-paper waterfall streak flow map for Thác Mực Trắng.
 */
function buildWaterfallFlowTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(256, 512);
  if (!canvas) return createFallbackTexture(242, 234, 220, 220);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(242, 234, 220, 220);

  const rand = createSeededRandom(7351);
  ctx.fillStyle = '#ebe3d3';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 160; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const h = 50 + rand() * 160;
    const isDark = rand() > 0.62;
    ctx.strokeStyle = isDark
      ? `rgba(88, 92, 100, ${0.14 + rand() * 0.22})`
      : `rgba(255, 252, 246, ${0.42 + rand() * 0.4})`;
    ctx.lineWidth = 2 + rand() * 6;
    for (const dy of [-512, 0, 512]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy);
      ctx.lineTo(x, y + dy + h);
      ctx.stroke();
    }
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, true, maxAnisotropy);
}

/**
 * Cascading Sumi-e Weeping Willow fronds in mineral Jade Green (#2E6B62) & diluted ink wash.
 */
function buildWillowFoliageTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(46, 107, 98, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(46, 107, 98, 255);

  const rand = createSeededRandom(30911);
  ctx.clearRect(0, 0, 512, 512);
  ctx.lineCap = 'round';

  // Soft misty jade wash backing
  const bg = ctx.createRadialGradient(256, 180, 18, 256, 256, 225);
  bg.addColorStop(0, 'rgba(46, 107, 98, 0.52)');
  bg.addColorStop(0.65, 'rgba(58, 92, 86, 0.25)');
  bg.addColorStop(1, 'rgba(46, 107, 98, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(256, 230, 225, 0, Math.PI * 2);
  ctx.fill();

  // Flowing weeping willow stems with pointed ink-and-jade leaves
  for (let s = 0; s < 14; s++) {
    const sx = 86 + (s / 13) * 340 + (rand() - 0.5) * 20;
    const len = 280 + rand() * 185;
    const sway = (rand() - 0.5) * 62;
    ctx.strokeStyle = 'rgba(30, 44, 42, 0.8)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx, 36);
    ctx.quadraticCurveTo(sx + sway * 0.6, 36 + len * 0.5, sx + sway, 36 + len);
    ctx.stroke();

    for (let l = 0; l < 11; l++) {
      const t = (l + 0.5) / 11;
      const lx = sx + sway * t * t;
      const ly = 44 + len * t;
      const side = l % 2 === 0 ? 1 : -1;
      const isJade = rand() > 0.28;
      ctx.fillStyle = isJade
        ? `rgba(${34 + Math.floor(rand() * 24)}, ${92 + Math.floor(rand() * 34)}, ${82 + Math.floor(rand() * 28)}, ${0.78 + rand() * 0.2})`
        : `rgba(34, 38, 40, ${0.72 + rand() * 0.22})`;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.45 + rand() * 0.35));
      ctx.beginPath();
      ctx.ellipse(side * 16, 4, 20, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

/**
 * Autumn Ochre-Gold Ginkgo & Osmanthus brush-stroke foliage cluster (#C99A45) with sumi twigs.
 */
function buildGinkgoFoliageTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(201, 154, 69, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(201, 154, 69, 255);

  const rand = createSeededRandom(48127);
  ctx.clearRect(0, 0, 512, 512);

  // Soft watercolor ochre wash halo
  const bg = ctx.createRadialGradient(256, 240, 14, 256, 250, 200);
  bg.addColorStop(0, 'rgba(201, 154, 69, 0.56)');
  bg.addColorStop(0.65, 'rgba(182, 134, 56, 0.26)');
  bg.addColorStop(1, 'rgba(201, 154, 69, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(256, 245, 200, 0, Math.PI * 2);
  ctx.fill();

  // Gnarled ink twigs
  ctx.strokeStyle = 'rgba(28, 26, 24, 0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 430);
  ctx.quadraticCurveTo(240, 300, 160, 195);
  ctx.moveTo(252, 320);
  ctx.quadraticCurveTo(320, 255, 378, 175);
  ctx.stroke();

  // Fan-shaped Ginkgo leaves in warm ochre-gold tones
  for (let i = 0; i < 42; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 165;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 240 + Math.sin(a) * rad * 0.88;
    const sz = 24 + rand() * 24;
    const r = Math.floor(184 + rand() * 42);
    const g = Math.floor(132 + rand() * 44);
    const b = Math.floor(42 + rand() * 34);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.84 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.35);
    ctx.arc(0, 0, sz, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 52, 24, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

/**
 * Sumi-e Crimson Plum Blossom (Hồng Mai) alpha card: gnarled black twigs + delicate 5-petal vermilion flowers.
 */
function buildPlumBlossomFoliageTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(200, 62, 43, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(200, 62, 43, 255);

  const rand = createSeededRandom(61209);
  ctx.clearRect(0, 0, 512, 512);

  // Soft pale blush wash aura
  const aura = ctx.createRadialGradient(256, 245, 20, 256, 245, 205);
  aura.addColorStop(0, 'rgba(200, 62, 43, 0.34)');
  aura.addColorStop(0.6, 'rgba(220, 128, 114, 0.16)');
  aura.addColorStop(1, 'rgba(200, 62, 43, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(256, 245, 205, 0, Math.PI * 2);
  ctx.fill();

  // Angular dry-brush plum twigs
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.9)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(92, 390);
  ctx.lineTo(220, 285);
  ctx.lineTo(345, 220);
  ctx.lineTo(426, 152);
  ctx.moveTo(220, 285);
  ctx.lineTo(185, 165);
  ctx.moveTo(295, 245);
  ctx.lineTo(395, 295);
  ctx.stroke();

  // 34 delicate 5-petal vermilion & pale-pink plum blossoms
  for (let i = 0; i < 34; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 165;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 248 + Math.sin(a) * rad * 0.85;
    const br = 12 + rand() * 14;
    const pale = rand() > 0.68;
    ctx.fillStyle = pale ? 'rgba(232, 134, 120, 0.92)' : `rgba(200, ${52 + Math.floor(rand() * 26)}, 43, 0.94)`;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + rand() * 0.2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pa) * br * 0.55, cy + Math.sin(pa) * br * 0.55, br * 0.46, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c99a45';
    ctx.beginPath();
    ctx.arc(cx, cy, br * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

/**
 * Organic ruffled mineral Jade-Green (#2E6B62) & Sumi Ink Lotus Leaf watercolor pad texture.
 */
function buildLotusLeafTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(256, 256);
  if (!canvas) return createFallbackTexture(46, 107, 98, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(46, 107, 98, 255);

  const rand = createSeededRandom(82311);
  ctx.clearRect(0, 0, 256, 256);

  // Wavy ruffled lotus leaf silhouette with iconic V-notch
  ctx.save();
  ctx.translate(128, 128);
  const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 112);
  grad.addColorStop(0, '#3e7b70');
  grad.addColorStop(0.65, '#2e6b62');
  grad.addColorStop(1, '#1d443f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = 0.22 + (i / steps) * (Math.PI * 2 - 0.44);
    const wave = 100 + Math.sin(a * 9.0) * 6 + Math.cos(a * 5.0) * 5;
    ctx.lineTo(Math.cos(a) * wave, Math.sin(a) * wave);
  }
  ctx.closePath();
  ctx.fill();

  // Radiating dark ink veins
  ctx.strokeStyle = 'rgba(20, 32, 30, 0.55)';
  ctx.lineWidth = 2.0;
  for (let v = 0; v < 14; v++) {
    const a = 0.3 + (v / 13) * (Math.PI * 2 - 0.6);
    const len = 84 + rand() * 14;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a + 0.08) * len * 0.5, Math.sin(a + 0.08) * len * 0.5, Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, false, maxAnisotropy);
}

/**
 * Hand-inked curved East Asian yin-yang clay roof tiles (ngói âm dương) with dry-brush ridges
 * and wet-ink trough shading for authentic Giới Họa architectural roofs.
 */
function buildRoofTileInkTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(54, 58, 64, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(54, 58, 64, 255);

  const rand = createSeededRandom(55109);
  ctx.fillStyle = '#c8c3b6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Xuan paper base mottling & mineral jade patina
  for (let i = 0; i < 42; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 24 + rand() * 68;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rand() > 0.72 ? 'rgba(46, 107, 98, 0.16)' : 'rgba(28, 30, 35, 0.14)');
    g.addColorStop(1, 'rgba(28, 30, 35, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical ribbed yin-yang clay tile channels
  const cols = 16;
  const colW = 512 / cols;
  for (let c = 0; c < cols; c++) {
    const x0 = c * colW;
    const grad = ctx.createLinearGradient(x0, 0, x0 + colW, 0);
    grad.addColorStop(0, 'rgba(18, 20, 24, 0.72)');
    grad.addColorStop(0.24, 'rgba(72, 76, 82, 0.25)');
    grad.addColorStop(0.54, 'rgba(232, 226, 214, 0.34)');
    grad.addColorStop(0.84, 'rgba(42, 46, 52, 0.42)');
    grad.addColorStop(1, 'rgba(16, 18, 22, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, 0, colW, 512);

    // Expressive broken dry-brush ink ridge line
    ctx.strokeStyle = 'rgba(14, 15, 18, 0.85)';
    ctx.lineWidth = 2.0 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x0 + 1, 0);
    for (let y = 0; y <= 512; y += 32) {
      ctx.lineTo(x0 + 1 + (rand() - 0.5) * 2.2, y);
    }
    ctx.stroke();
  }

  // Overlapping scalloped clay tile courses (ngói vảy / ngói mũi hài)
  const rows = 14;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    for (let c = 0; c < cols; c++) {
      const cx = c * colW + colW * 0.5;
      ctx.strokeStyle = `rgba(16, 18, 22, ${0.48 + rand() * 0.34})`;
      ctx.lineWidth = 1.6 + rand() * 1.2;
      ctx.beginPath();
      ctx.arc(cx, y0 + rowH * 0.35, colW * 0.48, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    }
  }

  // Dry-brush flying-white (phi bạch) highlights across tile crowns
  for (let i = 0; i < 180; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = `rgba(244, 239, 230, ${0.08 + rand() * 0.14})`;
    ctx.fillRect(x, y, 1.5 + rand() * 2.5, 10 + rand() * 24);
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, true, maxAnisotropy);
}

/**
 * Hand-inked carved limestone masonry & aged ink-wash stone texture with cracked brush seams
 * and subtle mineral jade moss dabs.
 */
function buildStoneWashInkTexture(maxAnisotropy: number): THREE.Texture {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return createFallbackTexture(168, 164, 154, 255);
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture(168, 164, 154, 255);

  const rand = createSeededRandom(73917);
  ctx.fillStyle = '#ddd6c7';
  ctx.fillRect(0, 0, 512, 512);

  // Soft layered ink-wash blotches across stone surface
  for (let i = 0; i < 75; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 20 + rand() * 72;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone =
      rand() > 0.78
        ? 'rgba(46, 107, 98, 0.14)'
        : rand() > 0.38
          ? 'rgba(52, 56, 62, 0.16)'
          : 'rgba(246, 241, 232, 0.22)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(220, 214, 200, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-drawn stone ashlar courses with variable calligraphic ink seams
  const rows = 8;
  const rowH = 512 / rows;
  ctx.lineCap = 'round';
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.strokeStyle = 'rgba(24, 26, 30, 0.56)';
    ctx.lineWidth = 1.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + (rand() - 0.5) * 3.0);
    }
    ctx.stroke();

    const cols = 4;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = 0; c <= cols; c++) {
      const vx = (c * colW + offset) % 512;
      ctx.strokeStyle = `rgba(24, 26, 30, ${0.42 + rand() * 0.32})`;
      ctx.lineWidth = 1.4 + rand() * 1.2;
      ctx.beginPath();
      ctx.moveTo(vx, y);
      ctx.lineTo(vx + (rand() - 0.5) * 4.0, y + rowH);
      ctx.stroke();
    }
  }

  // Fine axe-cut chisel & dry-brush stone grain strokes
  for (let i = 0; i < 260; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 8 + rand() * 28;
    const a = (rand() - 0.5) * 0.5;
    ctx.strokeStyle = `rgba(28, 30, 34, ${0.08 + rand() * 0.16})`;
    ctx.lineWidth = 0.8 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  // Traditional Dian-tai (moss dot) accents along weathered joints
  for (let i = 0; i < 55; i++) {
    const x = rand() * 512;
    const y = Math.floor(rand() * rows) * rowH + (rand() - 0.5) * 8;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(38, 76, 68, 0.38)' : 'rgba(22, 24, 28, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.5 + rand() * 4.5, 1.5 + rand() * 2.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(new THREE.CanvasTexture(canvas), true, true, maxAnisotropy);
}

export function createInkWashTextures(renderer?: THREE.WebGLRenderer | null): InkWashTextureBundle {
  const maxAnisotropy = renderer?.capabilities?.getMaxAnisotropy
    ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
    : 1;

  const paperGrain = buildPaperGrainTexture(maxAnisotropy);
  const inkStrokes = buildInkStrokeTexture(maxAnisotropy);
  const pineFoliage = buildPineFoliageTexture(maxAnisotropy);
  const mapleFoliage = buildMapleFoliageTexture(maxAnisotropy);
  const willowFoliage = buildWillowFoliageTexture(maxAnisotropy);
  const ginkgoFoliage = buildGinkgoFoliageTexture(maxAnisotropy);
  const plumBlossomFoliage = buildPlumBlossomFoliageTexture(maxAnisotropy);
  const lotusLeaf = buildLotusLeafTexture(maxAnisotropy);
  const vermilionSeal = buildVermilionSealTexture(maxAnisotropy);
  const inkCloud = buildInkCloudTexture(maxAnisotropy);
  const woodGrain = buildWoodGrainTexture(maxAnisotropy);
  const scrollPaintings = [0, 1, 2, 3, 4, 5].map((i) =>
    buildMasterworkScrollPainting(i, maxAnisotropy),
  );
  const steleCalligraphy = buildSteleCalligraphyTexture(maxAnisotropy);
  const zenRakedSand = buildZenRakedSandTexture(maxAnisotropy);
  const waterfallFlow = buildWaterfallFlowTexture(maxAnisotropy);
  const roofTileInk = buildRoofTileInkTexture(maxAnisotropy);
  const stoneWashInk = buildStoneWashInkTexture(maxAnisotropy);

  return {
    paperGrain,
    inkStrokes,
    pineFoliage,
    mapleFoliage,
    willowFoliage,
    ginkgoFoliage,
    plumBlossomFoliage,
    lotusLeaf,
    vermilionSeal,
    inkCloud,
    woodGrain,
    scrollPaintings,
    steleCalligraphy,
    zenRakedSand,
    waterfallFlow,
    roofTileInk,
    stoneWashInk,
    dispose: () => {
      paperGrain.dispose();
      inkStrokes.dispose();
      pineFoliage.dispose();
      mapleFoliage.dispose();
      willowFoliage.dispose();
      ginkgoFoliage.dispose();
      plumBlossomFoliage.dispose();
      lotusLeaf.dispose();
      vermilionSeal.dispose();
      inkCloud.dispose();
      woodGrain.dispose();
      for (const tex of scrollPaintings) tex.dispose();
      steleCalligraphy.dispose();
      zenRakedSand.dispose();
      waterfallFlow.dispose();
      roofTileInk.dispose();
      stoneWashInk.dispose();
    },
  };
}
