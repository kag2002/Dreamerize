#!/usr/bin/env node
// Dreamerize Theatrical Key Art Poster Generator
// Composites 3 cinema-grade 2:3 theatrical one-sheets (1600x2400) from real 3D hero stills
// in promo/raw-shots/stills/ with volumetric lighting, Moon Gate VFX motifs, film grain,
// and crisp Vietnamese + English editorial typography via Chromium Canvas2D.

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const POSTER_W = 1600;
const POSTER_H = 2400;

const POSTER_CONFIGS = [
  {
    id: 'poster-01-flagship-dreamerize',
    outPath: 'promo/posters/poster-01-flagship-dreamerize.png',
    primaryStillKey: 'poster-02-lantern-night',
    secondaryStillKey: 'poster-04-paradise-sanctuary',
    theme: 'flagship',
    prestigeTop: 'A DREAMERIZE ORIGINAL EXPERIENCE',
    prestigeSub: '17 HANDCRAFTED 3D WORLDS  |  REAL-TIME WEBGL CINEMA',
    mainTitle: 'DREAMERIZE',
    vietnameseLine: 'BƯỚC VÀO THẾ GIỚI CỦA RIÊNG BẠN',
    englishLine: 'STEP INTO LIVING WORLDS',
    cta: 'EXPERIENCE DIRECTLY IN YOUR BROWSER',
    accentColor: '#fbbf24',
    accentSecondary: '#38bdf8',
    billingLines: [
      'DREAMERIZE STUDIOS PRESENTS   AN INTERACTIVE 3D SANCTUARY COLLECTION',
      'FEATURING LANTERN NIGHT   VIETNAM HERITAGE   INK-WASH SANCTUARY   GHIBLI VALLEY   INFINITY CASTLE   COSMIC BLACK HOLE',
      'REAL-TIME PROCEDURAL PBR ARCHITECTURE   CINEMATIC WEBGL LIGHTING   SPATIAL AMBIENT SOUNDSCAPES',
    ],
  },
  {
    id: 'poster-02-vietnam-heritage',
    outPath: 'promo/posters/poster-02-vietnam-heritage.png',
    primaryStillKey: 'poster-01-vietnam-heritage',
    secondaryStillKey: null,
    theme: 'heritage',
    prestigeTop: 'DREAMERIZE HERITAGE EDITION',
    prestigeSub: 'VIETNAMESE IMPERIAL ARCHITECTURE  |  LIVING CULTURAL SANCTUARY',
    mainTitle: 'VIỆT NAM KỲ VĨ',
    vietnameseLine: 'DI SẢN SỐNG GIỮA KHÔNG GIAN BA CHIỀU',
    englishLine: 'LIVING ART AND TIMELESS HERITAGE',
    cta: 'DREAMERIZE  |  LIVING 3D SANCTUARIES',
    accentColor: '#f59e0b',
    accentSecondary: '#34d399',
    billingLines: [
      'DREAMERIZE PRESENTS   ACT II LIVING ART AND VIETNAMESE HERITAGE',
      'CRAFTED STONE, BRONZE, LOTUS WATERS AND IMPERIAL LIGHT IN REAL-TIME 3D',
      'DIRECTED IN THREE.JS   PROCEDURAL PBR MATERIALS   ORIGINAL TRADITIONAL SCORE',
    ],
  },
  {
    id: 'poster-03-cosmic-odyssey',
    outPath: 'promo/posters/poster-03-cosmic-odyssey.png',
    primaryStillKey: 'poster-03-cosmic-blackhole',
    secondaryStillKey: null,
    theme: 'cosmic',
    prestigeTop: 'DREAMERIZE COSMIC ODYSSEY',
    prestigeSub: 'GRAVITATIONAL SINGULARITY  |  INFINITE HORIZON',
    mainTitle: 'MỘT CHÂN TRỜI VÔ TẬN',
    vietnameseLine: '17 THẾ GIỚI. VƯỢT MỌI GIỚI HẠN TƯỞNG TƯỢNG.',
    englishLine: 'FROM ANCIENT INK TO COSMIC INFINITY',
    cta: 'DREAMERIZE  |  LIVING 3D SANCTUARIES',
    accentColor: '#fbbf24',
    accentSecondary: '#a855f7',
    billingLines: [
      'DREAMERIZE PRESENTS   ACT III IMAGINATION AND COSMIC CRESCENDO',
      'GRAVITATIONAL LENSING ACCRETION SHADERS   VOLUMETRIC CORONA   DEEP SPACE SYNTHESIS',
      'EXPLORE ALL 17 WORLDS DIRECTLY IN YOUR BROWSER   NO DOWNLOAD REQUIRED',
    ],
  },
  {
    id: 'poster-04-study-mascots',
    outPath: 'promo/posters/poster-04-study-mascots.png',
    primaryStillKey: 'poster-05-study-mascots',
    secondaryStillKey: null,
    theme: 'mascots',
    prestigeTop: 'DREAMERIZE INTERACTIVE STUDY ROOMS',
    prestigeSub: '58+ 3D MASCOTS  |  POMODORO FOCUS  |  MULTIPLAYER PRESENCE',
    mainTitle: 'HỌC CÙNG LINH VẬT 3D',
    vietnameseLine: '58+ LINH VẬT. PHÒNG HỌC ĐA NGƯỜI CHƠI.',
    englishLine: 'STUDY, FOCUS AND CONNECT TOGETHER IN LIVING 3D',
    cta: 'DREAMERIZE  |  LIVING 3D SANCTUARIES',
    accentColor: '#fbbf24',
    accentSecondary: '#34d399',
    billingLines: [
      'FEATURING CAPYBARA CHILL   TIEU KY LAN   MEO BONGO   HO LY CHIN DUOI   TIEU THANH LONG   MEO THAN TAI',
      'LIVE POMODORO FOCUS TIMER   STUDY AURA   REAL-TIME EMOTES   FRIEND TETHER   SPATIAL AMBIENT AUDIO',
      'JOIN A COZY 3D STUDY SANCTUARY DIRECTLY IN YOUR BROWSER',
    ],
  },
];

function buildPosterPageHtml() {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Noto+Serif:wght@500;600;700&display=swap" rel="stylesheet" />
<style>
  html, body {
    margin: 0; padding: 0; background: #020308;
    font-variant-numeric: lining-nums tabular-nums;
    font-feature-settings: "lnum" 1, "tnum" 1;
  }
  canvas { display: block; }
</style>
</head>
<body>
<canvas id="posterCanvas" width="${POSTER_W}" height="${POSTER_H}"></canvas>
<script>
(function() {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadImg(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(new Error('Image load failed: ' + url));
      img.src = url;
    });
  }

  function drawCover(ctx, img, W, H, focusY, zoom) {
    const z = zoom || 1.0;
    const imgAspect = img.width / img.height;
    const dstAspect = W / H;
    let dw, dh;
    if (imgAspect > dstAspect) {
      dh = H * z;
      dw = dh * imgAspect;
    } else {
      dw = W * z;
      dh = dw / imgAspect;
    }
    const dx = (W - dw) * 0.5;
    const dy = (H - dh) * (focusY ?? 0.5);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawTracked(ctx, text, cx, cy, trackingPx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = trackingPx + 'px';
    }
    ctx.fillText(text, cx, cy);
    ctx.restore();
  }

  function applyFilmGrain(ctx, W, H, seed, amount) {
    const rng = mulberry32(seed);
    const tile = document.createElement('canvas');
    tile.width = 256;
    tile.height = 256;
    const tctx = tile.getContext('2d');
    const id = tctx.createImageData(256, 256);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.floor(128 + (rng() - 0.5) * 255 * amount);
      id.data[i] = v;
      id.data[i + 1] = v;
      id.data[i + 2] = v;
      id.data[i + 3] = 28;
    }
    tctx.putImageData(id, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    const pat = ctx.createPattern(tile, 'repeat');
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  const VN_SAMPLE = 'ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ0123456789+ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  window.__posterReady = (async () => {
    await document.fonts.ready;
    const loaded = await Promise.all([
      document.fonts.load('600 120px "Noto Serif"', VN_SAMPLE),
      document.fonts.load('700 120px "Noto Serif"', VN_SAMPLE),
      document.fonts.load('400 28px "Be Vietnam Pro"', VN_SAMPLE),
      document.fonts.load('500 30px "Be Vietnam Pro"', VN_SAMPLE),
      document.fonts.load('600 32px "Be Vietnam Pro"', VN_SAMPLE),
    ]);
    const ok = loaded.flat().filter((f) => f && f.status === 'loaded');
    if (!ok.some((f) => f.family.includes('Noto Serif')) || !ok.some((f) => f.family.includes('Be Vietnam Pro'))) {
      throw new Error('Poster Vietnamese fonts failed to load');
    }
    return true;
  })();

  window.__renderPoster = async function(cfg) {
    const canvas = document.getElementById('posterCanvas');
    const ctx = canvas.getContext('2d');
    const W = ${POSTER_W};
    const H = ${POSTER_H};
    const rng = mulberry32(cfg.seed || 777);

    ctx.fillStyle = '#03050c';
    ctx.fillRect(0, 0, W, H);

    // 1. Primary 3D Hero Still
    const img1 = await loadImg(cfg.primaryUrl);
    ctx.save();
    // Gentle theatrical contrast & saturation lift
    if (cfg.theme === 'heritage') {
      ctx.filter = 'contrast(1.07) saturate(1.10) brightness(0.98)';
    } else if (cfg.theme === 'cosmic') {
      ctx.filter = 'contrast(1.12) saturate(1.14) brightness(1.02)';
    } else {
      ctx.filter = 'contrast(1.10) saturate(1.12) brightness(1.00)';
    }
    drawCover(ctx, img1, W, H, cfg.theme === 'cosmic' ? 0.42 : 0.50, 1.03);
    ctx.restore();

    // Optional soft ethereal secondary blend for Flagship poster (celestial aurora crown at top)
    if (cfg.secondaryUrl) {
      const img2 = await loadImg(cfg.secondaryUrl);
      const tmp = document.createElement('canvas');
      tmp.width = W;
      tmp.height = H;
      const tctx = tmp.getContext('2d');
      drawCover(tctx, img2, W, H, 0.25, 1.04);
      tctx.globalCompositeOperation = 'destination-in';
      const mg = tctx.createLinearGradient(0, 0, 0, H * 0.55);
      mg.addColorStop(0.0, 'rgba(255,255,255,0.44)');
      mg.addColorStop(0.55, 'rgba(255,255,255,0.12)');
      mg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      tctx.fillStyle = mg;
      tctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
    }

    // 2. Cinema Atmospheric Top & Bottom Framing Gradients (guarantees luxury editorial typography contrast)
    const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.30);
    topGrad.addColorStop(0.0, 'rgba(2, 5, 14, 0.86)');
    topGrad.addColorStop(0.55, 'rgba(2, 5, 14, 0.34)');
    topGrad.addColorStop(1.0, 'rgba(2, 5, 14, 0.0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, H * 0.32);

    const botGrad = ctx.createLinearGradient(0, H * 0.48, 0, H);
    botGrad.addColorStop(0.0, 'rgba(2, 5, 14, 0.0)');
    botGrad.addColorStop(0.38, 'rgba(2, 5, 14, 0.48)');
    botGrad.addColorStop(0.68, 'rgba(2, 5, 14, 0.86)');
    botGrad.addColorStop(1.0, 'rgba(2, 4, 12, 0.97)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, H * 0.46, W, H * 0.54);

    // Subtle edge cinema vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.25, W * 0.5, H * 0.48, H * 0.72);
    vig.addColorStop(0.0, 'rgba(0,0,0,0)');
    vig.addColorStop(1.0, 'rgba(1, 3, 10, 0.54)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 3. Bespoke VFX Overlay per Theme
    const cx = W * 0.5;
    if (cfg.theme === 'flagship') {
      // Glowing Celestial Moon Gate Halo Arch framing the scene
      const cy = H * 0.43;
      const r = W * 0.36;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const halo = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 1.48);
      halo.addColorStop(0.0, 'rgba(251, 191, 36, 0.0)');
      halo.addColorStop(0.45, 'rgba(251, 191, 36, 0.22)');
      halo.addColorStop(0.65, 'rgba(56, 189, 248, 0.14)');
      halo.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      const rg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rg.addColorStop(0.0, 'rgba(253, 230, 138, 0.85)');
      rg.addColorStop(0.45, 'rgba(251, 191, 36, 0.75)');
      rg.addColorStop(0.75, 'rgba(56, 189, 248, 0.65)');
      rg.addColorStop(1.0, 'rgba(192, 132, 252, 0.55)');

      ctx.strokeStyle = rg;
      ctx.lineWidth = 4.5;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
      ctx.shadowBlur = 28;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI * 0.88, Math.PI * 0.14);
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(248, 224, 168, 0.42)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.07, -Math.PI * 0.72, Math.PI * 0.28);
      ctx.stroke();

      // Soft feathered anamorphic golden light bloom across lower focal line
      const streakY = H * 0.685;
      ctx.save();
      ctx.translate(cx, streakY);
      ctx.scale(1.0, 18 / (W * 0.48));
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.48);
      sg.addColorStop(0.0, 'rgba(255,244,214,0.52)');
      sg.addColorStop(0.35, 'rgba(251,191,36,0.22)');
      sg.addColorStop(0.70, 'rgba(56,189,248,0.10)');
      sg.addColorStop(1.0, 'rgba(56,189,248,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    } else if (cfg.theme === 'heritage') {
      // Sunlit volumetric warm golden shaft from upper-right + refined imperial filigree corner lines
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const sun = ctx.createRadialGradient(W * 0.78, H * 0.20, 10, W * 0.72, H * 0.26, W * 0.85);
      sun.addColorStop(0.0, 'rgba(254, 240, 178, 0.34)');
      sun.addColorStop(0.45, 'rgba(245, 158, 11, 0.14)');
      sun.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // Thin luxury museum gold-leaf inner hairline frame
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 212, 132, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(56, 56, W - 112, H - 112);
      ctx.strokeStyle = 'rgba(248, 212, 132, 0.16)';
      ctx.strokeRect(68, 68, W - 136, H - 136);
      ctx.restore();
    } else if (cfg.theme === 'cosmic') {
      // Signature IMAX sci-fi feathered horizontal anamorphic cyan-amber lens flare aligned to black hole center
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const fx = W * 0.36;
      const fy = H * 0.445;

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(1.0, 26 / (W * 0.72));
      const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.72);
      fg.addColorStop(0.0, 'rgba(255, 248, 224, 0.72)');
      fg.addColorStop(0.28, 'rgba(251, 191, 36, 0.34)');
      fg.addColorStop(0.62, 'rgba(56, 189, 248, 0.18)');
      fg.addColorStop(1.0, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const fgSoft = ctx.createRadialGradient(fx, fy, 10, fx, fy, W * 0.56);
      fgSoft.addColorStop(0.0, 'rgba(255, 236, 180, 0.22)');
      fgSoft.addColorStop(0.45, 'rgba(56, 189, 248, 0.10)');
      fgSoft.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = fgSoft;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else if (cfg.theme === 'mascots') {
      // Warm cozy golden-emerald sanctuary glow + subtle Pomodoro/Moon Gate filigree arc behind study mascots
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const cy = H * 0.44;
      const r = W * 0.34;
      const warmHalo = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * 1.55);
      warmHalo.addColorStop(0.0, 'rgba(254, 240, 178, 0.18)');
      warmHalo.addColorStop(0.48, 'rgba(52, 211, 153, 0.14)');
      warmHalo.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = warmHalo;
      ctx.fillRect(0, 0, W, H);

      const mg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      mg.addColorStop(0.0, 'rgba(253, 230, 138, 0.78)');
      mg.addColorStop(0.55, 'rgba(52, 211, 153, 0.65)');
      mg.addColorStop(1.0, 'rgba(56, 189, 248, 0.55)');
      ctx.strokeStyle = mg;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.65)';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI * 0.85, Math.PI * 0.15);
      ctx.stroke();
      ctx.restore();

      // Subtle museum gold corner frame
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 212, 132, 0.30)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(56, 56, W - 112, H - 112);
      ctx.restore();
    }

    // 4. Drifting Volumetric Luminous Particles (embers / golden dust / starlight)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const count = cfg.theme === 'heritage' ? 55 : 95;
    for (let i = 0; i < count; i++) {
      const px = rng() * W;
      const py = rng() * H;
      const pr = 1.2 + Math.pow(rng(), 2.4) * 5.2;
      const pa = 0.22 + rng() * 0.65;
      const pGrad = ctx.createRadialGradient(px, py, 0, px, py, pr * 3.2);
      const tint = i % 4 === 0 ? cfg.accentSecondary : cfg.accentColor;
      pGrad.addColorStop(0.0, 'rgba(255, 250, 232, ' + pa.toFixed(2) + ')');
      pGrad.addColorStop(0.35, tint + '88');
      pGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, pr * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Prestige Top Header Typography
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 18;

    // Fine top gold hairline
    const ruleGrad = ctx.createLinearGradient(cx - 110, 0, cx + 110, 0);
    ruleGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    ruleGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.9)');
    ruleGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.strokeStyle = ruleGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 110, 128);
    ctx.lineTo(cx + 110, 128);
    ctx.stroke();

    ctx.font = '600 22px "Be Vietnam Pro", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#f8e0a4';
    drawTracked(ctx, cfg.prestigeTop, cx, 168, 8);

    ctx.font = '400 16px "Be Vietnam Pro", "Helvetica Neue", sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.80)';
    drawTracked(ctx, cfg.prestigeSub, cx, 214, 4);
    ctx.restore();

    // 6. Hero Theatrical Title Lockup (Lower Third Golden Ratio - Upright Noto Serif with uniform lining figures!)
    const titleY = H * 0.742;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 6;

    const titleSize = cfg.mainTitle.length > 16 ? 86 : (cfg.mainTitle.length > 12 ? 100 : 122);
    const titleTrack = cfg.mainTitle.length > 14 ? 5 : 16;
    ctx.font = '600 ' + titleSize + 'px "Noto Serif", Georgia, serif';

    const titleGrad = ctx.createLinearGradient(cx - 460, titleY - 60, cx + 460, titleY + 60);
    titleGrad.addColorStop(0.0, '#f4ebd6');
    titleGrad.addColorStop(0.42, '#ffffff');
    titleGrad.addColorStop(0.75, '#f6d88e');
    titleGrad.addColorStop(1.0, '#e9c470');
    ctx.fillStyle = titleGrad;
    drawTracked(ctx, cfg.mainTitle, cx, titleY, titleTrack);

    // Subtle divider hairline
    const divY = titleY + 92;
    const dGrad = ctx.createLinearGradient(cx - 260, divY, cx + 260, divY);
    dGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    dGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.78)');
    dGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.strokeStyle = dGrad;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 260, divY);
    ctx.lineTo(cx + 260, divY);
    ctx.stroke();

    // Vietnamese Tagline (crisp Be Vietnam Pro)
    ctx.shadowBlur = 18;
    ctx.font = '500 28px "Be Vietnam Pro", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#fef3c7';
    drawTracked(ctx, cfg.vietnameseLine, cx, divY + 58, 5);

    // English Editorial Subline
    ctx.font = '400 19px "Be Vietnam Pro", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    drawTracked(ctx, cfg.englishLine, cx, divY + 112, 4);

    // CTA Badge line
    ctx.font = '600 19px "Be Vietnam Pro", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#ffffff';
    drawTracked(ctx, cfg.cta, cx, divY + 180, 6);
    ctx.restore();

    // 7. Authentic Theatrical Cinema Billing Block at Footer
    ctx.save();
    ctx.font = '400 12.5px "Be Vietnam Pro", "Helvetica Neue", sans-serif';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
    const billBaseY = H - 152;
    cfg.billingLines.forEach((line, i) => {
      drawTracked(ctx, line, cx, billBaseY + i * 24, 3);
    });
    ctx.restore();

    // 8. Fine 35mm Organic Print Grain
    applyFilmGrain(ctx, W, H, (cfg.seed || 777) + 99, 0.55);

    return true;
  };
})();
</script>
</body>
</html>`;
}

async function main() {
  const sheetPath = path.resolve(ROOT, 'promo/shot-sheet.json');
  const sheet = JSON.parse(fs.readFileSync(sheetPath, 'utf8'));
  const stillById = new Map((sheet.heroStills || []).map((s) => [s.id, s]));

  fs.mkdirSync(path.resolve(ROOT, 'promo/posters'), { recursive: true });

  const html = buildPosterPageHtml();
  const server = http.createServer((req, res) => {
    if (req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.url.startsWith('/still/')) {
      const rel = decodeURIComponent(req.url.slice(7));
      const abs = path.resolve(ROOT, rel);
      if (!fs.existsSync(abs)) {
        res.writeHead(404);
        res.end('missing');
        return;
      }
      res.writeHead(200, { 'Content-Type': abs.endsWith('.png') ? 'image/png' : 'image/jpeg' });
      fs.createReadStream(abs).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: POSTER_W, height: POSTER_H },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.__posterReady);

    for (let i = 0; i < POSTER_CONFIGS.length; i++) {
      const cfg = POSTER_CONFIGS[i];
      const primary = stillById.get(cfg.primaryStillKey);
      if (!primary) {
        throw new Error(`Hero still ${cfg.primaryStillKey} not found in shot-sheet.json`);
      }
      const primaryRel = fs.existsSync(path.resolve(ROOT, primary.path9x16))
        ? primary.path9x16
        : primary.path16x9;
      if (!fs.existsSync(path.resolve(ROOT, primaryRel))) {
        throw new Error(`Missing hero still image on disk: ${primaryRel}`);
      }

      let secondaryUrl = null;
      if (cfg.secondaryStillKey) {
        const sec = stillById.get(cfg.secondaryStillKey);
        if (sec) {
          const secRel = fs.existsSync(path.resolve(ROOT, sec.path9x16))
            ? sec.path9x16
            : sec.path16x9;
          if (fs.existsSync(path.resolve(ROOT, secRel))) {
            secondaryUrl = `/still/${encodeURIComponent(secRel)}`;
          }
        }
      }

      await page.evaluate(
        (payload) => window.__renderPoster(payload),
        {
          ...cfg,
          seed: 202601 + i * 71,
          primaryUrl: `/still/${encodeURIComponent(primaryRel)}`,
          secondaryUrl,
        }
      );

      const outAbs = path.resolve(ROOT, cfg.outPath);
      await page.locator('#posterCanvas').screenshot({ path: outAbs, type: 'png' });
      const sz = (fs.statSync(outAbs).size / (1024 * 1024)).toFixed(2);
      console.log(`[vfx-posters] Rendered ${cfg.outPath} (${POSTER_W}x${POSTER_H}, ${sz} MB)`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('[vfx-posters] FATAL:', err);
  process.exit(1);
});
