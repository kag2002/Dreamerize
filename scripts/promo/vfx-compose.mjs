#!/usr/bin/env node
// Dreamerize Cinema VFX & Motion Graphics Compositor V2
// Supports full-frame cinema transitions, 3-world animated triptychs, asymmetric split-screen
// frosted-glass feature panels, interactive study mascot spotlight HUDs + real UI capture plates,
// bilingual Vietnamese + English kinetic typography, and animated DREAMERIZE Moon Gate finale.

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import {
  VERTEX_SHADER_SRC,
  FRAGMENT_SHADER_SRC,
  resolveTransitionId,
  resolveLayoutMode,
} from './vfx-shaders.mjs';
import { TYPOGRAPHY_BROWSER_SCRIPT } from './vfx-typography.mjs';
import { LAYOUTS_BROWSER_SCRIPT } from './vfx-layouts.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const CAPCUT_FFMPEG = '/Applications/CapCut.app/Contents/Resources/ffmpeg';
const CAPCUT_FFPROBE = '/Applications/CapCut.app/Contents/Resources/ffprobe';
const CACHE_ROOT = '/tmp/dreamerize-vfx-frames';

const WORLD_LABELS = {
  'lantern-night': { vi: 'ĐÊM HOA ĐĂNG', en: 'Lantern Night' },
  'starry-night': { vi: 'ĐÊM ĐẦY SAO', en: 'The Starry Night' },
  'ink-wash-sanctuary': { vi: 'SƠN THỦY MẶC', en: 'Ink-Wash Sanctuary' },
  'vietnam-heritage': { vi: 'VIỆT NAM KỲ VĨ', en: 'Majestic Vietnam Heritage' },
  'ghibli-valley': { vi: 'THUNG LŨNG GHIBLI', en: 'Ghibli Coastal Valley' },
  'celestial-piano-sanctuary': { vi: 'ĐẠI DƯƠNG CẦM', en: 'Celestial Piano Sanctuary' },
  'infinity-castle': { vi: 'VÔ HẠN THÀNH', en: 'Infinity Castle' },
  'cosmic-blackhole': { vi: 'VŨ TRỤ HỐ ĐEN', en: 'Cosmic Black Hole' },
  'paradise-sanctuary': { vi: 'THIÊN ĐƯỜNG', en: 'Paradise Sanctuary' },
};

const WORLD_GRADES = {
  'lantern-night': { exposure: 1.05, contrast: 1.08, saturation: 1.10, warmth: 0.09, flare: 0.36, halation: 0.28, grain: 0.020, vignette: 0.34 },
  'starry-night': { exposure: 1.04, contrast: 1.10, saturation: 1.12, warmth: 0.02, flare: 0.30, halation: 0.22, grain: 0.022, vignette: 0.36 },
  'ink-wash-sanctuary': { exposure: 0.99, contrast: 1.07, saturation: 1.02, warmth: 0.03, flare: 0.08, halation: 0.08, grain: 0.018, vignette: 0.24 },
  'vietnam-heritage': { exposure: 1.02, contrast: 1.07, saturation: 1.08, warmth: 0.06, flare: 0.22, halation: 0.16, grain: 0.018, vignette: 0.28 },
  'ghibli-valley': { exposure: 1.01, contrast: 1.06, saturation: 1.10, warmth: 0.05, flare: 0.18, halation: 0.14, grain: 0.016, vignette: 0.24 },
  'celestial-piano-sanctuary': { exposure: 1.05, contrast: 1.10, saturation: 1.10, warmth: -0.05, flare: 0.42, halation: 0.26, grain: 0.020, vignette: 0.34 },
  'infinity-castle': { exposure: 1.06, contrast: 1.12, saturation: 1.10, warmth: 0.08, flare: 0.34, halation: 0.26, grain: 0.022, vignette: 0.38 },
  'cosmic-blackhole': { exposure: 1.06, contrast: 1.14, saturation: 1.12, warmth: 0.05, flare: 0.48, halation: 0.32, grain: 0.022, vignette: 0.36 },
  'paradise-sanctuary': { exposure: 1.02, contrast: 1.06, saturation: 1.07, warmth: 0.04, flare: 0.30, halation: 0.24, grain: 0.016, vignette: 0.28 },
};

const DEFAULT_GRADE = {
  exposure: 1.03,
  contrast: 1.08,
  saturation: 1.08,
  warmth: 0.04,
  flare: 0.26,
  halation: 0.18,
  grain: 0.018,
  vignette: 0.30,
};

function getWorldGrade(slug) {
  return WORLD_GRADES[slug] || DEFAULT_GRADE;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function blendGrades(gA, gB, t) {
  return {
    exposure: lerp(gA.exposure, gB.exposure, t),
    contrast: lerp(gA.contrast, gB.contrast, t),
    saturation: lerp(gA.saturation, gB.saturation, t),
    warmth: lerp(gA.warmth, gB.warmth, t),
    flare: lerp(gA.flare, gB.flare, t),
    halation: lerp(gA.halation, gB.halation, t),
    grain: lerp(gA.grain, gB.grain, t),
    vignette: lerp(gA.vignette, gB.vignette, t),
  };
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function prepareShotFrames(cutName, shot) {
  const absRaw = path.resolve(ROOT, shot.rawPath);
  const outDir = path.join(CACHE_ROOT, cutName, shot.id);

  if (fs.existsSync(absRaw) && fs.statSync(absRaw).isDirectory()) {
    const files = fs
      .readdirSync(absRaw)
      .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
      .sort();
    return { dir: absRaw, files };
  }

  if (!fs.existsSync(absRaw)) {
    throw new Error(`Missing raw shot file: ${absRaw}`);
  }

  const rawStat = fs.statSync(absRaw);
  const stampFile = path.join(outDir, '.stamp');
  const expectedStamp = `${absRaw}:${rawStat.size}:${rawStat.mtimeMs}`;

  if (fs.existsSync(stampFile) && fs.readFileSync(stampFile, 'utf8').trim() === expectedStamp) {
    const cachedFiles = fs
      .readdirSync(outDir)
      .filter((f) => /\.jpe?g$/i.test(f))
      .sort();
    if (cachedFiles.length > 0) {
      return { dir: outDir, files: cachedFiles };
    }
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  ensureDir(outDir);

  execFileSync(
    CAPCUT_FFMPEG,
    [
      '-y',
      '-loglevel', 'error',
      '-i', absRaw,
      '-q:v', '1',
      '-start_number', '0',
      path.join(outDir, 'frame_%04d.jpg'),
    ],
    { stdio: 'inherit' }
  );

  fs.writeFileSync(stampFile, expectedStamp, 'utf8');
  const files = fs
    .readdirSync(outDir)
    .filter((f) => /\.jpe?g$/i.test(f))
    .sort();
  return { dir: outDir, files };
}

// Discover available real UI capture plates under promo/raw-shots/ui-plates/
function discoverUiPlates() {
  const dir = path.resolve(ROOT, 'promo/raw-shots/ui-plates');
  if (!fs.existsSync(dir)) return new Map();
  const map = new Map();
  for (const f of fs.readdirSync(dir)) {
    if (/\.(png|jpe?g|webp)$/i.test(f)) {
      map.set(f, path.join(dir, f));
    }
  }
  return map;
}

function pickPlateUrl(plateMap, keywords) {
  if (!plateMap || plateMap.size === 0) return null;
  const keys = Array.from(plateMap.keys()).sort();
  for (const kw of keywords) {
    const found = keys.find((k) => k.toLowerCase().includes(kw.toLowerCase()));
    if (found) return `/plate/${encodeURIComponent(found)}`;
  }
  return `/plate/${encodeURIComponent(keys[0])}`;
}

function buildCompositorHtml(width, height, isSelfTest, plateUrls) {
  const vsJson = JSON.stringify(VERTEX_SHADER_SRC);
  const fsJson = JSON.stringify(FRAGMENT_SHADER_SRC);
  const plateUrlsJson = JSON.stringify(plateUrls || []);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Noto+Serif:wght@500;600;700&display=swap" rel="stylesheet" />
<style>
  html, body {
    margin: 0; padding: 0; background: #020308; overflow: hidden;
    font-variant-numeric: lining-nums tabular-nums;
    font-feature-settings: "lnum" 1, "tnum" 1;
  }
  canvas { display: block; }
</style>
</head>
<body>
<canvas id="glCanvas" width="${width}" height="${height}"></canvas>
<script>
${TYPOGRAPHY_BROWSER_SCRIPT}
${LAYOUTS_BROWSER_SCRIPT}

(function() {
  const W = ${width};
  const H = ${height};
  const IS_SELF_TEST = ${isSelfTest ? 'true' : 'false'};
  const canvas = document.getElementById('glCanvas');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL2 unavailable');

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error('Shader compile failed: ' + gl.getShaderInfoLog(s));
    }
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, ${vsJson}));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, ${fsJson}));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
  }
  gl.useProgram(prog);

  const U = {};
  [
    'uFlipY', 'uTexA', 'uTexB', 'uTexC', 'uOverlay',
    'uResolution', 'uTexASize', 'uTexBSize', 'uTexCSize', 'uTime', 'uFrameIndex',
    'uTransformA', 'uTransformB', 'uTransformC',
    'uTransitionType', 'uProgress', 'uHasB', 'uHasC',
    'uLayoutMode', 'uLayoutProgress', 'uLayoutSide',
    'uExposure', 'uContrast', 'uSaturation', 'uWarmth',
    'uFlareStrength', 'uHalation', 'uGrainAmount', 'uVignette',
    'uChromaAb', 'uImpact', 'uFadeBlack', 'uLetterbox', 'uLetterboxOpen'
  ].forEach(name => { U[name] = gl.getUniformLocation(prog, name); });

  function makeTex(unit) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(16));
    return tex;
  }

  const texA = makeTex(0);
  const texB = makeTex(1);
  const texC = makeTex(2);
  const texOverlay = makeTex(3);
  gl.uniform1i(U.uTexA, 0);
  gl.uniform1i(U.uTexB, 1);
  gl.uniform1i(U.uTexC, 2);
  gl.uniform1i(U.uOverlay, 3);

  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = W;
  overlayCanvas.height = H;
  const overlayCtx = overlayCanvas.getContext('2d');

  const testCanvases = [0, 1, 2].map(() => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return { canvas: c, ctx: c.getContext('2d') };
  });

  function drawSyntheticWorld(ctx, worldId, t) {
    const palettes = [
      ['#050914', '#1d1007', '#f59e0b', '#fef3c7'],
      ['#061032', '#1d4ed8', '#fbbf24', '#e0f2fe'],
      ['#f3ede1', '#d8d0c2', '#1e293b', '#b91c1c'],
      ['#0c3b32', '#15803d', '#f59e0b', '#fef08a'],
      ['#090418', '#581c87', '#f97316', '#fffbeb'],
      ['#1d4ed8', '#ec4899', '#fcd34d', '#ffffff'],
    ];
    const p = palettes[worldId % palettes.length];
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, p[0]);
    g.addColorStop(0.55, p[1]);
    g.addColorStop(1, p[0]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 12; i++) {
      const cx = ((i * 0.173 + t * 0.03 * (i % 2 === 0 ? 1 : -1)) % 1 + 1) % 1 * W;
      const cy = ((i * 0.291 - t * 0.025) % 1 + 1) % 1 * H;
      const rad = (24 + (i % 5) * 18) * (W / 1920);
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 2.2);
      rg.addColorStop(0, p[3]);
      rg.addColorStop(0.35, p[2]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let lastUrlA = null;
  let lastUrlB = null;
  let lastUrlC = null;
  let sizeA = [W, H];
  let sizeB = [W, H];
  let sizeC = [W, H];
  let overlayEmpty = false;
  const pixelBufs = [new Uint8Array(W * H * 4), new Uint8Array(W * H * 4)];
  let bufIdx = 0;
  let pendingUpload = Promise.resolve();

  async function loadTex(url, tex, unit) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed frame fetch: ' + url + ' (' + res.status + ')');
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    const sz = [bmp.width, bmp.height];
    bmp.close();
    return sz;
  }

  const VN_FONT_SAMPLE = 'ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ0123456789+ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

  window.__vfxReady = (async () => {
    await document.fonts.ready;
    const reqs = [
      '600 64px "Noto Serif"',
      '700 64px "Noto Serif"',
      '400 28px "Be Vietnam Pro"',
      '500 28px "Be Vietnam Pro"',
      '600 28px "Be Vietnam Pro"',
      '700 28px "Be Vietnam Pro"',
    ];
    const results = await Promise.all(reqs.map((r) => document.fonts.load(r, VN_FONT_SAMPLE)));
    const loadedFaces = results.flat().filter((f) => f && f.status === 'loaded');
    const hasNoto = loadedFaces.some((f) => f.family.includes('Noto Serif'));
    const hasBeVn = loadedFaces.some((f) => f.family.includes('Be Vietnam Pro'));
    if (!hasNoto || !hasBeVn) {
      throw new Error('Vietnamese webfont preload failed! hasNoto=' + hasNoto + ', hasBeVn=' + hasBeVn);
    }
    return { loadedCount: loadedFaces.length };
  })();

  window.__renderAndSendFrame = async function(job) {
    if (IS_SELF_TEST) {
      drawSyntheticWorld(testCanvases[0].ctx, job.testWorldA || 0, job.timeSec);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, testCanvases[0].canvas);
      sizeA = [W, H];
      if (job.hasB) {
        drawSyntheticWorld(testCanvases[1].ctx, job.testWorldB || 1, job.timeSec);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texB);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, testCanvases[1].canvas);
        sizeB = [W, H];
      }
      if (job.hasC) {
        drawSyntheticWorld(testCanvases[2].ctx, job.testWorldC || 2, job.timeSec);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texC);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, testCanvases[2].canvas);
        sizeC = [W, H];
      }
    } else {
      const loads = [];
      if (job.urlA && job.urlA !== lastUrlA) {
        loads.push(loadTex(job.urlA, texA, 0).then((sz) => { sizeA = sz; lastUrlA = job.urlA; }));
      }
      if (job.hasB && job.urlB && job.urlB !== lastUrlB) {
        loads.push(loadTex(job.urlB, texB, 1).then((sz) => { sizeB = sz; lastUrlB = job.urlB; }));
      }
      if (job.hasC && job.urlC && job.urlC !== lastUrlC) {
        loads.push(loadTex(job.urlC, texC, 2).then((sz) => { sizeC = sz; lastUrlC = job.urlC; }));
      }
      if (loads.length) await Promise.all(loads);
    }

    // Render 2D typography, V2 motion-design product layouts & animated end-card overlay
    const ov = job.overlay || {};
    const hasOverlay = Boolean(
      (ov.titles && ov.titles.length) ||
      ov.worldCaption ||
      ov.endCard ||
      ov.layoutOverlay
    );
    if (hasOverlay) {
      window.DreamerizeVfxTypography.renderFrame(
        overlayCtx,
        W,
        H,
        job.isVertical,
        ov,
        job.timeSec
      );
      if (ov.layoutOverlay) {
        window.DreamerizeVfxLayouts.renderLayoutOverlay(
          overlayCtx,
          W,
          H,
          job.isVertical,
          ov.layoutOverlay,
          job.timeSec
        );
      }
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, texOverlay);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, overlayCanvas);
      overlayEmpty = false;
    } else if (!overlayEmpty) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, texOverlay);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      overlayEmpty = true;
    }

    gl.viewport(0, 0, W, H);
    gl.useProgram(prog);
    gl.uniform1f(U.uFlipY, job.flipY ? 1.0 : 0.0);
    gl.uniform2f(U.uResolution, W, H);
    gl.uniform2f(U.uTexASize, sizeA[0], sizeA[1]);
    gl.uniform2f(U.uTexBSize, sizeB[0], sizeB[1]);
    gl.uniform2f(U.uTexCSize, sizeC[0], sizeC[1]);
    gl.uniform1f(U.uTime, job.timeSec);
    gl.uniform1f(U.uFrameIndex, job.frameIndex);
    gl.uniform3f(U.uTransformA, job.transformA[0], job.transformA[1], job.transformA[2]);
    gl.uniform3f(U.uTransformB, job.transformB[0], job.transformB[1], job.transformB[2]);
    gl.uniform3f(U.uTransformC, (job.transformC || [0, 0, 1])[0], (job.transformC || [0, 0, 1])[1], (job.transformC || [0, 0, 1])[2]);
    gl.uniform1i(U.uTransitionType, job.transitionType);
    gl.uniform1f(U.uProgress, job.progress);
    gl.uniform1f(U.uHasB, job.hasB ? 1.0 : 0.0);
    gl.uniform1f(U.uHasC, job.hasC ? 1.0 : 0.0);
    gl.uniform1i(U.uLayoutMode, job.layoutMode || 0);
    gl.uniform1f(U.uLayoutProgress, job.layoutProgress || 0.0);
    gl.uniform1f(U.uLayoutSide, job.layoutSide || 0.0);

    const g = job.grade;
    gl.uniform1f(U.uExposure, g.exposure);
    gl.uniform1f(U.uContrast, g.contrast);
    gl.uniform1f(U.uSaturation, g.saturation);
    gl.uniform1f(U.uWarmth, g.warmth);
    gl.uniform1f(U.uFlareStrength, g.flare);
    gl.uniform1f(U.uHalation, g.halation);
    gl.uniform1f(U.uGrainAmount, g.grain);
    gl.uniform1f(U.uVignette, g.vignette);
    gl.uniform1f(U.uChromaAb, job.chromaAb);
    gl.uniform1f(U.uImpact, job.impact);
    gl.uniform1f(U.uFadeBlack, job.fadeBlack);
    gl.uniform1f(U.uLetterbox, job.letterbox ? 1.0 : 0.0);
    gl.uniform1f(U.uLetterboxOpen, job.letterboxOpen);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (job.pipeToServer) {
      await pendingUpload;
      const curBuf = pixelBufs[bufIdx];
      bufIdx ^= 1;
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, curBuf);
      pendingUpload = fetch('/frame/' + job.frameIndex, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: curBuf,
      }).then((resp) => {
        if (!resp.ok) throw new Error('Pipe upload failed: ' + resp.status);
      });
    }
    return true;
  };
  window.__renderBatch = async function(jobs) {
    for (let i = 0; i < jobs.length; i++) {
      await window.__renderAndSendFrame(jobs[i]);
    }
    await pendingUpload;
    return jobs.length;
  };
})();
</script>
</body>
</html>`;
}

function computeImpactPulse(timeSec, beatTimes) {
  let maxImpact = 0;
  for (let i = 0; i < beatTimes.length; i++) {
    const bt = beatTimes[i];
    const dt = timeSec - bt.sec;
    if (dt >= -0.06 && dt <= 0.34) {
      const env = dt < 0 ? Math.exp(-Math.pow(dt / 0.04, 2)) : Math.exp(-dt / 0.13);
      const val = env * (bt.weight || 0.75);
      if (val > maxImpact) maxImpact = val;
    }
  }
  return clamp(maxImpact, 0, 1);
}

// V3 Layout Planner: 100% unified vector graphics & typography (ZERO static screenshot / UI PiP cutouts)
function buildV2LayoutPlan(cutSpec, shotMediaMap, isVertical) {
  const shots = cutSpec.shots;
  const plans = [];

  for (const s of shots) {
    const layout = s.layout || 'cinema_hero';
    const ov = s.titleOverlay || {};
    const padIn = s.startSec === 0 ? 0.30 : 0.36;
    const padOut = 0.36;
    const lStart = s.startSec + padIn;
    const lEnd = Math.max(lStart + 0.8, s.endSec - padOut);

    if (layout === 'triptych_3_panel' || layout === 'triptych_3_band_vertical') {
      const srcPanels = s.panels || [];
      const PANEL_TAG_MAP = {
        s02_starry_night: 'NGHỆ THUẬT',
        s03_ink_wash: 'THỦY MẶC',
        s04_vietnam_heritage: 'DI SẢN VIỆT',
        s05_ghibli_valley: 'THIÊN NHIÊN',
        s08_cosmic_blackhole: 'VŨ TRỤ',
      };
      const PANEL_SUB_MAP = {
        s02_starry_night: 'Nghệ thuật sơn dầu sống động',
        s03_ink_wash: 'Cuộn tranh giấy dó 3D',
        s04_vietnam_heritage: '50+ danh thắng di sản',
        s05_ghibli_valley: 'Đồi hoa nắng sớm & cối xay gió',
      };
      plans.push({
        shotId: s.id,
        kind: 'triptych',
        mode: resolveLayoutMode('triptych'),
        startSec: lStart,
        endSec: lEnd,
        panelSources: srcPanels.map((p) => ({
          shotId: p.shotId,
          sourceOffsetSec: p.sourceOffsetSec ?? 0.4,
        })),
        eyebrow: ov.eyebrowVi || '17 THẾ GIỚI 3D THỦ CÔNG',
        headline: ov.linePrimaryViDiacritics || '17 Thế Giới 3D Đa Phong Cách',
        subline: ov.bodyViDiacritics || (isVertical
          ? 'Từ tranh thủy mặc, di sản Việt Nam đến thung lũng Ghibli nắng gió'
          : 'Từ đêm sao Van Gogh, tranh thủy mặc đến di sản Việt Nam'),
        panels: srcPanels.map((p, idx) => ({
          tag: `0${idx + 1}  |  ${PANEL_TAG_MAP[p.shotId] || 'THẾ GIỚI 3D'}`,
          titleVi: p.labelVi || p.shotId,
          descVi: p.subVi || PANEL_SUB_MAP[p.shotId] || '',
        })),
      });
    } else if (layout === 'split_glass_left' || layout === 'split_glass_right') {
      // V4: FULL-BLEED 100% 3D world (mode 0, NO shrinking/sidebar card!) + direct floating editorial typography
      plans.push({
        shotId: s.id,
        kind: 'direct',
        mode: resolveLayoutMode('full'),
        showTimer: false,
        startSec: lStart,
        endSec: lEnd,
        eyebrow: ov.eyebrowVi || 'DI SẢN VÀ KHÍ QUYỂN SỐNG',
        headline: ov.linePrimaryViDiacritics || 'TÙY BIẾN KHÔNG GIAN THEO TÂM TRẠNG',
        bodyVi: ov.bodyViDiacritics || 'Đổi bình minh, hoàng hôn, mưa rơi và hòa âm Đàn Tranh, Piano hay Sáo Trúc ngay trong một chạm.',
        inlineStats: ['30+ Danh thắng', 'Thời tiết động', 'Âm thanh 48kHz'],
      });
    } else if (layout === 'mascot_spotlight_split' || layout === 'mascot_spotlight_vertical') {
      // V4: FULL-BLEED 6 live 3D mascots + direct floating editorial typography (ZERO rectangular box!)
      plans.push({
        shotId: s.id,
        kind: 'direct',
        mode: resolveLayoutMode('full'),
        showTimer: false,
        startSec: lStart,
        endSec: lEnd,
        eyebrow: ov.eyebrowVi || 'PHÒNG HỌC CHUNG THỜI GIAN THỰC',
        headline: ov.linePrimaryViDiacritics || '58+ LINH VẬT 3D CÙNG HỌC VÀ TƯƠNG TÁC',
        bodyVi: isVertical
          ? 'Capybara Chill, Mèo Bongo, Tiểu Kỳ Lân thả biểu cảm và trò chuyện trực tiếp.'
          : 'Hóa thân thành Capybara Chill, Mèo Bongo, Tiểu Kỳ Lân hay Tiểu Thanh Long, thả biểu cảm và trò chuyện nổi cùng bạn bè.',
        inlineStats: ['58+ Linh vật 3D', '50+ Biểu cảm', 'Chat nổi 3D'],
      });
    } else if (layout === 'focus_studio_overlay' || layout === 'focus_studio_vertical') {
      // V4: FULL-BLEED glowing Study Aura mascots + direct floating editorial typography + ONE bespoke floating optical Pomodoro dial!
      const fw = ov.focusWidget || {};
      plans.push({
        shotId: s.id,
        kind: 'direct',
        mode: resolveLayoutMode('full'),
        showTimer: true,
        startSec: lStart,
        endSec: lEnd,
        eyebrow: ov.eyebrowVi || 'CHẾ ĐỘ TẬP TRUNG SÂU',
        headline: ov.linePrimaryViDiacritics || 'POMODORO & HÀO QUANG HỌC NHÓM',
        bodyVi: isVertical
          ? 'Bật đồng hồ tập trung 25:00 để thắp sáng hào quang cộng hưởng cả phòng học.'
          : 'Kích hoạt đồng hồ Pomodoro để thắp sáng hào quang học tập cộng hưởng cả phòng.',
        dialCaption: (fw.statusVi || 'Tập trung sâu') + ' · 6 linh vật',
        inlineStats: ['Pomodoro 25:00', 'Hào quang cộng hưởng', 'Học nhóm không cô đơn'],
      });
    }
  }

  return plans;
}

function evaluateCutAtTime(cutSpec, shotMediaMap, layoutPlans, audioBeatMarkers, fps, timeSec, isVertical) {
  const shots = cutSpec.shots;
  const totalDur = cutSpec.totalDurationSec;

  let activeA = shots[0];
  let activeB = null;
  let activeC = null;
  let transitionType = 0;
  let progress = 0;

  let idx = shots.length - 1;
  for (let i = 0; i < shots.length; i++) {
    if (timeSec < shots[i].endSec) {
      idx = i;
      break;
    }
  }
  activeA = shots[idx];

  // Check active transition OUT
  if (idx < shots.length - 1 && shots[idx].transitionOut) {
    const tr = shots[idx].transitionOut;
    const trCenter = tr.atSec ?? shots[idx].endSec;
    const trDur = tr.durationSec ?? 0.55;
    const trStart = trCenter - trDur * 0.5;
    const trEnd = trCenter + trDur * 0.5;
    if (timeSec >= trStart && timeSec <= trEnd) {
      activeA = shots[idx];
      activeB = shots[idx + 1];
      transitionType = resolveTransitionId(tr.vfxTransitionId || tr.type);
      progress = clamp((timeSec - trStart) / Math.max(0.001, trDur), 0, 1);
    }
  }

  // Check active transition IN
  if (!activeB && idx > 0 && shots[idx - 1].transitionOut) {
    const tr = shots[idx - 1].transitionOut;
    const trCenter = tr.atSec ?? shots[idx - 1].endSec;
    const trDur = tr.durationSec ?? 0.55;
    const trStart = trCenter - trDur * 0.5;
    const trEnd = trCenter + trDur * 0.5;
    if (timeSec >= trStart && timeSec <= trEnd) {
      activeA = shots[idx - 1];
      activeB = shots[idx];
      transitionType = resolveTransitionId(tr.vfxTransitionId || tr.type);
      progress = clamp((timeSec - trStart) / Math.max(0.001, trDur), 0, 1);
    }
  }

  function frameUrlByMediaId(mediaId, clipSec) {
    const media = shotMediaMap.get(mediaId);
    if (!media || media.files.length === 0) return null;
    const frameIdx = clamp(Math.round(clipSec * fps), 0, media.files.length - 1);
    return `/raw/${encodeURIComponent(mediaId)}/${encodeURIComponent(media.files[frameIdx])}`;
  }

  function frameUrlForShot(shot, customTimeSec, preferLastPanel) {
    if (shot.panels && shot.panels.length > 0 && !shot.rawPath) {
      const p = preferLastPanel ? shot.panels[shot.panels.length - 1] : shot.panels[0];
      const clipSec = Math.max(0, (timeSec - shot.startSec) + (p.sourceOffsetSec ?? 0.4));
      return frameUrlByMediaId(p.shotId, clipSec);
    }
    const tUse = customTimeSec !== undefined ? customTimeSec : ((timeSec - shot.startSec) + (shot.handleHeadSec || 0));
    return frameUrlByMediaId(shot.id, tUse);
  }

  // Check if a V2 Motion-Design Display Layout is active at timeSec (never overlaps cut transitions!)
  let layoutMode = 0;
  let layoutProgress = 0;
  let layoutSide = 0;
  let layoutOverlay = null;
  let urlA = frameUrlForShot(activeA, undefined, Boolean(activeB));
  let urlB = activeB ? frameUrlForShot(activeB, undefined, false) : null;
  let urlC = null;

  if (!activeB) {
    const activeLayout = layoutPlans.find((lp) => timeSec >= lp.startSec && timeSec <= lp.endSec);
    if (activeLayout) {
      layoutMode = activeLayout.mode;
      layoutProgress = clamp((timeSec - activeLayout.startSec) / Math.max(0.5, activeLayout.endSec - activeLayout.startSec), 0, 1);
      layoutSide = activeLayout.side || 0;
      layoutOverlay = activeLayout;

      if (activeLayout.kind === 'triptych' && activeLayout.panelSources && activeLayout.panelSources.length >= 3) {
        const localT = Math.max(0, timeSec - activeLayout.startSec);
        const p0 = activeLayout.panelSources[0];
        const p1 = activeLayout.panelSources[1];
        const p2 = activeLayout.panelSources[2];
        urlA = frameUrlByMediaId(p0.shotId, (p0.sourceOffsetSec ?? 0.4) + localT);
        urlB = frameUrlByMediaId(p1.shotId, (p1.sourceOffsetSec ?? 0.4) + localT);
        urlC = frameUrlByMediaId(p2.shotId, (p2.sourceOffsetSec ?? 0.4) + localT);
        activeB = { startSec: activeLayout.startSec, editDurationSec: activeLayout.endSec - activeLayout.startSec, slug: p1.shotId };
        activeC = { startSec: activeLayout.startSec, editDurationSec: activeLayout.endSec - activeLayout.startSec, slug: p2.shotId };
      }
    }
  }

  const driftA = clamp((timeSec - activeA.startSec) / Math.max(1, activeA.editDurationSec || 4), 0, 1);
  const transformA = [0, 0, 1.0 + driftA * 0.016];
  let transformB = [0, 0, 1.0];
  let transformC = [0, 0, 1.0];
  if (activeB) {
    const driftB = clamp((timeSec - activeB.startSec) / Math.max(1, activeB.editDurationSec || 4), 0, 1);
    transformB = [0, 0, 1.0 + driftB * 0.016];
  }
  if (activeC) {
    transformC = [0, 0, 1.0 + layoutProgress * 0.02];
  }

  const gA = getWorldGrade(activeA.slug);
  let grade = (activeB && layoutMode === 0) ? blendGrades(gA, getWorldGrade(activeB.slug), progress) : gA;
  // Dial down halation/flare on glowing study-mascot focus circles so voxel faces & rim auras stay crisp (zero highlight blowout)
  if (activeA.id === 's11_mascot_cozy_focus') {
    grade = { ...grade, exposure: 0.96, contrast: 1.04, flare: 0.08, halation: 0.06 };
  } else if (activeA.id === 's10_mascot_study_group') {
    grade = { ...grade, exposure: 0.99, contrast: 1.05, flare: 0.08, halation: 0.06 };
  }

  const fadeIn = 1.0 - clamp(timeSec / 0.55, 0, 1);
  const lastShot = shots[shots.length - 1];
  const fadeOutStart = (lastShot.transitionOut && lastShot.transitionOut.atSec) || (totalDur - 0.6);
  const fadeOutDur = (lastShot.transitionOut && lastShot.transitionOut.durationSec) || 0.6;
  const fadeOut = timeSec >= fadeOutStart ? clamp((timeSec - fadeOutStart) / Math.max(0.1, fadeOutDur), 0, 1) : 0;
  const fadeBlack = Math.max(fadeIn * fadeIn, fadeOut * fadeOut);

  const letterboxOpen = isVertical ? 1.0 : clamp(0.25 + 0.75 * (1 - Math.pow(1 - clamp(timeSec / 0.75, 0, 1), 3)), 0, 1);

  // Editorial center titles ONLY when no V2 layout panel/triptych/spotlight is occupying the screen!
  const endCardStart = cutSpec.endCardStartSec ?? (totalDur - 5.0);
  const TITLE_EYEBROWS = {
    s01_lantern_night: 'ACT I',
    s03_ink_wash: 'ACT II',
    s05_ghibli_valley: 'ACT III',
    s08_cosmic_blackhole: 'DREAMERIZE',
  };
  const titles = [];
  if (!layoutOverlay) {
    for (const s of shots) {
      const ov = s.titleOverlay;
      if (!ov || ov.brandWordmark) continue;
      // Skip shot's default center title if this shot owns a rich V2 layout card
      const shotHasLayout = layoutPlans.some((lp) => lp.shotId === s.id);
      if (shotHasLayout) continue;
      if (timeSec >= ov.startSec && timeSec <= ov.endSec) {
        const isLower = ov.position === 'lower' || s.slug === 'cosmic-blackhole' || s.layout === 'cinema_feature_badge';
        titles.push({
          startSec: ov.startSec,
          endSec: ov.endSec,
          eyebrow: ov.eyebrowVi || (isVertical ? '' : (TITLE_EYEBROWS[s.id] || '')),
          headline: ov.linePrimaryViDiacritics || ov.linePrimaryVi || '',
          sub: ov.bodyViDiacritics || ov.lineSecondaryEn || '',
          italic: false,
          position: isLower ? 'lower' : 'center',
        });
      }
    }
  }

  // Discreet lower-left world micro-caption (hidden during titles, V2 layouts, and end-card)
  let worldCaption = null;
  const primaryShot = (activeB && layoutMode === 0 && progress > 0.5) ? activeB : activeA;
  if (!layoutOverlay && titles.length === 0 && timeSec < endCardStart - 0.35 && primaryShot && !primaryShot.panels) {
    const wl = WORLD_LABELS[primaryShot.slug] || { vi: primaryShot.worldTitleVi || primaryShot.slug, en: primaryShot.worldTitleEn || '' };
    const capStart = primaryShot.startSec + 0.45;
    const capEnd = Math.min(primaryShot.endSec - 0.45, endCardStart - 0.4, capStart + 3.0);
    if (timeSec >= capStart && timeSec <= capEnd) {
      worldCaption = {
        startSec: capStart,
        endSec: capEnd,
        label: wl.vi,
        subLabel: wl.en,
      };
    }
  }

  let endCard = null;
  if (timeSec >= endCardStart - 0.05) {
    const lockOv = lastShot.titleOverlay || {};
    const pillarsStr = Array.isArray(lockOv.valuePillarsVi) && lockOv.valuePillarsVi.length
      ? lockOv.valuePillarsVi.map((p) => String(p).toUpperCase()).join('   |   ')
      : '17 THẾ GIỚI 3D   |   58+ LINH VẬT HỌC NHÓM   |   POMODORO & ÂM THANH KHÔNG GIAN';
    endCard = {
      startSec: endCardStart,
      endSec: totalDur,
      taglineVi: lockOv.taglineViDiacritics || 'Bước Vào Thế Giới Của Riêng Bạn',
      taglineEn: (lockOv.taglineEn || 'Step Into Living Worlds').toUpperCase(),
      pillars: pillarsStr,
      cta: (lockOv.ctaText || '').trim().toUpperCase(),
    };
  }

  const impact = layoutMode === 0 ? computeImpactPulse(timeSec, audioBeatMarkers) : 0.0;

  return {
    urlA,
    urlB,
    urlC,
    hasB: Boolean(activeB),
    hasC: Boolean(activeC),
    transitionType,
    progress,
    layoutMode,
    layoutProgress,
    layoutSide,
    transformA,
    transformB,
    transformC,
    grade,
    chromaAb: layoutMode === 0 ? 0.0016 : 0.0005,
    impact,
    fadeBlack,
    letterbox: !isVertical,
    letterboxOpen,
    isVertical,
    overlay: { titles, worldCaption, endCard, layoutOverlay },
  };
}

function buildBeatMarkers(cutSpec, audioCueSheet, cutKey) {
  const markers = [];
  for (const s of cutSpec.shots) {
    if (s.transitionOut && typeof s.transitionOut.atSec === 'number') {
      const heavy =
        s.transitionOut.vfxTransitionId === 'prism-flash' ||
        s.transitionOut.vfxTransitionId === 'portal-iris';
      markers.push({ sec: s.transitionOut.atSec, weight: heavy ? 0.92 : 0.50 });
    }
  }
  if (typeof cutSpec.endCardStartSec === 'number') {
    markers.push({ sec: cutSpec.endCardStartSec, weight: 0.85 });
  }
  const audioSection = audioCueSheet && (audioCueSheet[cutKey] || audioCueSheet.social9x16 || audioCueSheet.master9x16 || audioCueSheet);
  const cues = (audioSection && (audioSection.sfxCues || audioSection.hitMarkers || audioSection.cues)) || [];
  for (const c of cues) {
    const sec = c.sec ?? c.timeSec ?? c.atSec;
    const tag = `${c.cue || ''} ${c.label || ''}`;
    if (typeof sec === 'number' && /impact|slam|hit|drop|pulse|logo|bloom_release/i.test(tag)) {
      const heavy = /slam|sub_impact|drop|logo|bloom_release/i.test(tag);
      markers.push({ sec, weight: heavy ? 0.90 : 0.50 });
    }
  }
  return markers;
}

async function renderCut({ cutKey, cutSpec, audioCueSheet, fps, isSelfTest, exportCompareDir }) {
  const W = cutSpec.width;
  const H = cutSpec.height;
  const isVertical = H > W;
  const totalFrames = cutSpec.totalFrames || Math.round(cutSpec.totalDurationSec * fps);
  const outMp4 = path.resolve(ROOT, cutSpec.outputPath);
  ensureDir(path.dirname(outMp4));

  const shotMediaMap = new Map();

  if (!isSelfTest) {
    console.log(`[vfx-compose] Preparing raw shot frames for ${cutKey} (${W}x${H}, ${totalFrames}f, pure vector V3 HUD)...`);
    for (const shot of cutSpec.shots) {
      if (shot.rawPath && !shotMediaMap.has(shot.id)) {
        const media = prepareShotFrames(cutKey, shot);
        shotMediaMap.set(shot.id, media);
        console.log(`  - ${shot.id}: ${media.files.length} frames ready`);
      }
      if (Array.isArray(shot.panels)) {
        for (const panel of shot.panels) {
          if (panel.rawPath && !shotMediaMap.has(panel.shotId)) {
            const media = prepareShotFrames(cutKey, { id: panel.shotId, rawPath: panel.rawPath });
            shotMediaMap.set(panel.shotId, media);
            console.log(`  - ${panel.shotId} (panel): ${media.files.length} frames ready`);
          }
        }
      }
    }
  }

  const audioAbs = cutSpec.audioPath ? path.resolve(ROOT, cutSpec.audioPath) : null;
  const hasAudio = !isSelfTest && audioAbs && fs.existsSync(audioAbs);

  const bitrate = isVertical ? '15M' : '18M';
  const ffArgs = [
    '-y',
    '-loglevel', 'warning',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${W}x${H}`,
    '-r', String(fps),
    '-i', 'pipe:0',
  ];
  if (hasAudio) {
    ffArgs.push('-i', audioAbs);
  }
  ffArgs.push(
    '-c:v', 'h264_videotoolbox',
    '-profile:v', 'high',
    '-level', '4.2',
    '-b:v', bitrate,
    '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-colorspace', 'bt709',
    '-movflags', '+faststart'
  );
  if (hasAudio) {
    ffArgs.push(
      '-c:a', 'aac_at',
      '-b:a', '256k',
      '-ar', '48000',
      '-ac', '2',
      '-shortest'
    );
  }
  ffArgs.push(outMp4);

  const ffmpegProc = spawn(CAPCUT_FFMPEG, ffArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
  let ffStderr = '';
  ffmpegProc.stderr.on('data', (d) => { ffStderr += d.toString(); });
  const ffDone = new Promise((resolve, reject) => {
    ffmpegProc.on('error', reject);
    ffmpegProc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}:\n${ffStderr}`));
    });
  });

  function writeFrameToFfmpeg(buf) {
    return new Promise((resolve, reject) => {
      if (ffmpegProc.stdin.destroyed) return reject(new Error('ffmpeg stdin closed'));
      const ok = ffmpegProc.stdin.write(buf, (err) => {
        if (err) reject(err);
      });
      if (ok) resolve();
      else ffmpegProc.stdin.once('drain', resolve);
    });
  }

  let nextWriteFrame = 0;
  const frameQueue = new Map();
  let draining = false;
  let drainResolvers = [];

  async function drainFrameQueue() {
    if (draining) return;
    draining = true;
    try {
      while (frameQueue.has(nextWriteFrame)) {
        const buf = frameQueue.get(nextWriteFrame);
        frameQueue.delete(nextWriteFrame);
        await writeFrameToFfmpeg(buf);
        nextWriteFrame++;
      }
    } finally {
      draining = false;
      if (frameQueue.has(nextWriteFrame)) {
        drainFrameQueue();
      } else {
        const resolvers = drainResolvers;
        drainResolvers = [];
        for (const r of resolvers) r();
      }
    }
  }

  function waitQueueDrained(targetCount) {
    if (nextWriteFrame >= targetCount) return Promise.resolve();
    return new Promise((resolve) => {
      const check = () => {
        if (nextWriteFrame >= targetCount) resolve();
        else drainResolvers.push(check);
      };
      drainResolvers.push(check);
    });
  }

  const htmlContent = buildCompositorHtml(W, H, isSelfTest, []);
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(htmlContent);
      return;
    }
    if (req.method === 'GET' && req.url.startsWith('/raw/')) {
      const parts = req.url.slice(5).split('/');
      const shotId = decodeURIComponent(parts[0] || '');
      const fileName = decodeURIComponent(parts[1] || '');
      const media = shotMediaMap.get(shotId);
      if (!media) {
        res.writeHead(404);
        res.end('shot not found');
        return;
      }
      const filePath = path.join(media.dir, fileName);
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('frame not found');
        return;
      }
      const ext = path.extname(fileName).toLowerCase();
      res.writeHead(200, { 'Content-Type': ext === '.png' ? 'image/png' : 'image/jpeg' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    if (req.method === 'POST' && req.url.startsWith('/frame/')) {
      const idx = Number.parseInt(req.url.slice(7), 10);
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          const buf = Buffer.concat(chunks);
          frameQueue.set(idx, buf);
          drainFrameQueue();
          res.writeHead(200);
          res.end('ok');
        } catch (err) {
          res.writeHead(500);
          res.end(String(err));
        }
      });
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=metal',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  const beatMarkers = buildBeatMarkers(cutSpec, audioCueSheet, cutKey);
  const layoutPlans = isSelfTest ? [] : buildV2LayoutPlan(cutSpec, shotMediaMap, isVertical);
  const t0 = Date.now();
  const WORKER_COUNT = isSelfTest ? 1 : 3;

  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const pages = [];
    for (let w = 0; w < WORKER_COUNT; w++) {
      const p = await context.newPage();
      p.on('pageerror', (e) => console.error(`[vfx-pageerror w${w}]`, e));
      await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
      await p.evaluate(() => window.__vfxReady);
      pages.push(p);
    }

    const allJobs = [];
    for (let f = 0; f < totalFrames; f++) {
      const timeSec = f / fps;
      if (isSelfTest) {
        // V2 Self-Test: 0..2s Triptych, 2..4s Split Glass Card, 4..6s Mascot Spotlight HUD
        let mode = 1;
        let layoutOverlay = null;
        if (timeSec < 2.0) {
          mode = 1;
          layoutOverlay = {
            kind: 'triptych',
            startSec: 0.0,
            endSec: 2.0,
            eyebrow: 'MỘT NỀN TẢNG  |  17 THẾ GIỚI 3D',
            headline: 'Tự Do Chuyển Đổi Mọi Không Gian',
            subline: 'Từ tranh thủy mặc tĩnh lặng, thung lũng Ghibli nắng gió đến hố đen vũ trụ',
            panels: [
              { tag: '01  |  NGHỆ THUẬT', titleVi: 'Sơn Thủy Mặc', descVi: 'Giấy tuyên & mực tàu' },
              { tag: '02  |  CẢM HỨNG', titleVi: 'Thung Lũng Ghibli', descVi: 'Đồi hoa nắng sớm' },
              { tag: '03  |  VŨ TRỤ', titleVi: 'Vũ Trụ Hố Đen', descVi: 'Đĩa bồi tụ ánh sáng' },
            ],
          };
        } else if (timeSec < 4.0) {
          mode = 2;
          layoutOverlay = {
            kind: 'split',
            side: 0,
            startSec: 2.0,
            endSec: 4.0,
            eyebrow: 'DI SẢN & NGHỆ THUẬT SỐNG',
            headline: '17 Thế Giới 3D Giàu Bản Sắc',
            bodyVi: 'Bước đi giữa kiến trúc di sản Việt Nam, tranh sơn thủy mặc và thung lũng ánh sáng với âm thanh không gian thời gian thực.',
            metrics: [
              { value: '17', label: 'Thế giới 3D thủ công' },
              { value: '58+', label: 'Linh vật học nhóm' },
              { value: 'Pomodoro', label: 'Đếm giờ tập trung' },
              { value: '48 kHz', label: 'Nhạc nền không gian' },
            ],
            footerEn: 'CRAFTED ARCHITECTURE, LIGHT AND SPATIAL SOUND',
          };
        } else {
          mode = 3;
          layoutOverlay = {
            kind: 'spotlight',
            startSec: 4.0,
            endSec: 6.0,
            eyebrow: '58+ LINH VẬT 3D TƯƠNG TÁC',
            headline: 'Học Nhóm Cùng Linh Vật 3D',
            bodyVi: 'Chọn linh vật yêu thích, bật chế độ học nhóm, gửi cảm xúc và trò chuyện trực tiếp trong không gian 3D.',
            chips: ['Capybara Chill', 'Tiểu Kỳ Lân', 'Mèo Bongo', 'Hồ Ly Chín Đuôi'],
          };
        }
        allJobs.push({
          timeSec,
          frameIndex: f,
          flipY: true,
          pipeToServer: true,
          hasB: mode === 1,
          hasC: mode === 1,
          testWorldA: 2,
          testWorldB: 3,
          testWorldC: 4,
          transitionType: 0,
          progress: 0,
          layoutMode: mode,
          layoutProgress: (timeSec % 2.0) / 2.0,
          layoutSide: 0,
          transformA: [0, 0, 1.01],
          transformB: [0, 0, 1.01],
          transformC: [0, 0, 1.01],
          grade: DEFAULT_GRADE,
          chromaAb: 0.0005,
          impact: 0,
          fadeBlack: 0,
          letterbox: !isVertical,
          letterboxOpen: 1.0,
          isVertical,
          overlay: { titles: [], worldCaption: null, endCard: null, layoutOverlay },
        });
      } else {
        const evalState = evaluateCutAtTime(cutSpec, shotMediaMap, layoutPlans, beatMarkers, fps, timeSec, isVertical);
        allJobs.push({
          ...evalState,
          timeSec,
          frameIndex: f,
          flipY: true,
          pipeToServer: true,
        });
      }
    }

    const CHUNK = 20;
    const WAVE = CHUNK * WORKER_COUNT;
    for (let base = 0; base < totalFrames; base += WAVE) {
      const waveEnd = Math.min(totalFrames, base + WAVE);
      const promises = [];
      for (let w = 0; w < WORKER_COUNT; w++) {
        const s = base + w * CHUNK;
        if (s >= waveEnd) break;
        const e = Math.min(waveEnd, s + CHUNK);
        const slice = allJobs.slice(s, e);
        promises.push(pages[w].evaluate((jobs) => window.__renderBatch(jobs), slice));
      }
      await Promise.all(promises);
      await waitQueueDrained(waveEnd);
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      const fpsEff = (waveEnd / Math.max(0.1, (Date.now() - t0) / 1000)).toFixed(1);
      console.log(`[vfx-compose] ${cutKey}: ${waveEnd}/${totalFrames} frames (${elapsed}s, ${fpsEff} fps)`);
    }

    // Export V2 Before/After comparison frames for Screening Room (dynamically picked from actual layout timestamps!)
    if (exportCompareDir && !isVertical && !isSelfTest) {
      fs.rmSync(exportCompareDir, { recursive: true, force: true });
      ensureDir(exportCompareDir);

      const picks = [];
      // Pick 1: Full-Bleed Direct Editorial Heritage
      const splitPlan = layoutPlans.find((lp) => lp.shotId === 's04_vietnam_heritage');
      if (splitPlan) picks.push({ sec: (splitPlan.startSec + splitPlan.endSec) * 0.5, tag: '01_direct_heritage' });
      // Pick 2: 3-World Triptych
      const tripPlan = layoutPlans.find((lp) => lp.kind === 'triptych');
      if (tripPlan) picks.push({ sec: (tripPlan.startSec + tripPlan.endSec) * 0.5, tag: '02_triptych_worlds' });
      // Pick 3: Cozy Focus Study Mascots + Floating Optical Pomodoro Dial
      const focusPlan = layoutPlans.find((lp) => lp.showTimer);
      if (focusPlan) picks.push({ sec: (focusPlan.startSec + focusPlan.endSec) * 0.5, tag: '03_mascot_optical_dial' });
      // Pick 4: DREAMERIZE Moon Gate Finale Lockup
      const endStart = cutSpec.endCardStartSec ?? (cutSpec.totalDurationSec - 5.0);
      picks.push({ sec: endStart + 2.4, tag: '04_moongate_finale' });

      for (const pk of picks) {
        const f = clamp(Math.round(pk.sec * fps), 0, totalFrames - 1);
        const job = allJobs[f];
        await pages[0].evaluate((j) => window.__renderAndSendFrame({ ...j, flipY: false, pipeToServer: false }), job);
        await pages[0].screenshot({ path: path.join(exportCompareDir, `after_${pk.tag}.jpg`), type: 'jpeg', quality: 92 });
        if (job.urlA && job.urlA.startsWith('/raw/')) {
          const parts = job.urlA.slice(5).split('/');
          const shotId = decodeURIComponent(parts[0]);
          const fileName = decodeURIComponent(parts[1]);
          const media = shotMediaMap.get(shotId);
          if (media) {
            const srcFile = path.join(media.dir, fileName);
            if (fs.existsSync(srcFile)) {
              fs.copyFileSync(srcFile, path.join(exportCompareDir, `before_${pk.tag}.jpg`));
            }
          }
        }
      }
    }

    ffmpegProc.stdin.end();
    await ffDone;
  } finally {
    await browser.close();
    server.close();
  }

  const probeRaw = execFileSync(CAPCUT_FFPROBE, [
    '-v', 'error',
    '-show_entries', 'stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,sample_rate,channels',
    '-show_entries', 'format=duration,size,bit_rate',
    '-of', 'json',
    outMp4,
  ]).toString();
  console.log(`[vfx-compose] Finished ${outMp4}\n${probeRaw}`);
}

async function main() {
  const args = process.argv.slice(2);
  const isSelfTest = args.includes('--self-test');
  const isProofOnly = args.includes('--proof');
  const cutArgIdx = args.indexOf('--cut');
  const requestedCut = cutArgIdx >= 0 ? args[cutArgIdx + 1] : 'all';

  if (isSelfTest) {
    const outPath = '/tmp/dreamerize-vfx-v2-selftest.mp4';
    const selfSpec = {
      width: 1920,
      height: 1080,
      totalDurationSec: 6.0,
      totalFrames: 180,
      outputPath: outPath,
      shots: [],
    };
    await renderCut({
      cutKey: 'selftest',
      cutSpec: selfSpec,
      audioCueSheet: null,
      fps: 30,
      isSelfTest: true,
      exportCompareDir: null,
    });
    return;
  }

  const sheetPath = path.resolve(ROOT, 'promo/shot-sheet.json');
  if (!fs.existsSync(sheetPath)) {
    throw new Error(`Missing ${sheetPath}`);
  }
  const sheet = JSON.parse(fs.readFileSync(sheetPath, 'utf8'));
  const fps = sheet.fps || 30;

  let audioCueSheet = null;
  const audioCuePath = path.resolve(ROOT, 'promo/audio/audio-cue-sheet.json');
  if (fs.existsSync(audioCuePath)) {
    audioCueSheet = JSON.parse(fs.readFileSync(audioCuePath, 'utf8'));
  }

  const compareDir = path.resolve(ROOT, 'promo/assets/compare');

  if (isProofOnly) {
    // Fast 5-second visual proof of all V4 hero timestamps without encoding full video
    const proofDir = path.resolve(ROOT, 'promo/assets/v4-proof');
    fs.rmSync(proofDir, { recursive: true, force: true });
    ensureDir(proofDir);
    const cuts = [
      { key: 'master16x9', spec: sheet.master16x9, secs: [2.4, 7.5, 12.4, 22.0, 30.5, 44.5, 55.2] },
      { key: 'social9x16', spec: sheet.social9x16, secs: [1.6, 5.1, 10.0, 16.0, 31.3] },
    ];
    for (const c of cuts) {
      const W = c.spec.width;
      const H = c.spec.height;
      const isVertical = H > W;
      const shotMediaMap = new Map();
      for (const shot of c.spec.shots) {
        if (shot.rawPath && !shotMediaMap.has(shot.id)) {
          shotMediaMap.set(shot.id, prepareShotFrames(c.key, shot));
        }
        if (Array.isArray(shot.panels)) {
          for (const p of shot.panels) {
            if (p.rawPath && !shotMediaMap.has(p.shotId)) {
              shotMediaMap.set(p.shotId, prepareShotFrames(c.key, { id: p.shotId, rawPath: p.rawPath }));
            }
          }
        }
      }
      const htmlContent = buildCompositorHtml(W, H, false, []);
      const server = http.createServer((req, res) => {
        if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(htmlContent); return; }
        if (req.url.startsWith('/raw/')) {
          const parts = req.url.slice(5).split('/');
          const media = shotMediaMap.get(decodeURIComponent(parts[0] || ''));
          const fp = media && path.join(media.dir, decodeURIComponent(parts[1] || ''));
          if (fp && fs.existsSync(fp)) { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); fs.createReadStream(fp).pipe(res); return; }
        }
        res.writeHead(404); res.end();
      });
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      const { port } = server.address();
      const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] });
      try {
        const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
        await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
        const readyRes = await page.evaluate(() => window.__vfxReady);
        console.log(`[v4-proof] ${c.key} fonts ready:`, readyRes);
        const layoutPlans = buildV2LayoutPlan(c.spec, shotMediaMap, isVertical);
        const beatMarkers = buildBeatMarkers(c.spec, audioCueSheet, c.key);
        for (const sec of c.secs) {
          const f = Math.round(sec * fps);
          const ev = evaluateCutAtTime(c.spec, shotMediaMap, layoutPlans, beatMarkers, fps, sec, isVertical);
          await page.evaluate((j) => window.__renderAndSendFrame(j), { ...ev, timeSec: sec, frameIndex: f, flipY: false, pipeToServer: false });
          const out = path.join(proofDir, `${c.key}_${sec.toFixed(1).replace('.', 'p')}s.png`);
          await page.screenshot({ path: out, type: 'png' });
        }
      } finally {
        await browser.close();
        server.close();
      }
    }
    console.log('[v4-proof] Complete:', proofDir);
    return;
  }

  if (requestedCut === 'all' || requestedCut === '16x9') {
    await renderCut({
      cutKey: 'master16x9',
      cutSpec: sheet.master16x9,
      audioCueSheet,
      fps,
      isSelfTest: false,
      exportCompareDir: compareDir,
    });
  }

  if (requestedCut === 'all' || requestedCut === '9x16') {
    await renderCut({
      cutKey: 'social9x16',
      cutSpec: sheet.social9x16,
      audioCueSheet,
      fps,
      isSelfTest: false,
      exportCompareDir: null,
    });
  }
}

main().catch((err) => {
  console.error('[vfx-compose] FATAL:', err);
  process.exit(1);
});
