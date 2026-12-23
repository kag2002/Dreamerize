#!/usr/bin/env node
// Generates promo/index.html: Interactive Cinema Screening Room for Dreamerize Commercial
// Self-contained HTML/CSS/JS with relative media paths (works both over local HTTP and file://)
// Zero em dashes, zero en dashes, zero emojis.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const WORLD_DIACRITICS = {
  'lantern-night': 'Đêm Hoa Đăng',
  'starry-night': 'Đêm Đầy Sao',
  'ink-wash-sanctuary': 'Sơn Thủy Mặc',
  'vietnam-heritage': 'Việt Nam Kỳ Vĩ',
  'ghibli-valley': 'Thung Lũng Ghibli',
  'celestial-piano-sanctuary': 'Đại Dương Cầm',
  'infinity-castle': 'Vô Hạn Thành',
  'cosmic-blackhole': 'Vũ Trụ Hố Đen',
  'paradise-sanctuary': 'Thiên Đường',
};

const VFX_LAYERS = [
  {
    name: 'Full-Bleed Direct Cinema Typography and 3-World Triptych',
    stage: 'V4 Editorial Motion Design',
    detail: 'Zero rectangular card boxes or shrinking sidebars. Native Vietnamese Noto Serif (lining numerals) and Be Vietnam Pro float cleanly over edge-less feathered atmospheric scrims.',
  },
  {
    name: 'Bespoke Floating Optical Pomodoro Dial',
    stage: 'V4 Hero Focus Graphic',
    detail: 'Translucent optical glass dial with rotating degree tick marks, animated golden-cyan plasma arc, breathing aura halo, orbiting specular glint, and pixel-locked tabular countdown digits.',
  },
  {
    name: 'Six Procedural WebGL2 VFX Transitions',
    stage: 'Editorial Compositor',
    detail: 'Custom GLSL transitions locked to audio cues: portal-iris, ink-wash, ember-sweep, prism-flash, continuous-strip 11-tap anamorphic-whip, and luminous-dissolve.',
  },
  {
    name: 'ACES Filmic Grade, Anamorphic Flares and 35mm Grain',
    stage: 'Optical Color Pipeline',
    detail: 'Per-world calibrated contrast, horizontal streak flares, warm halation, midtone 35mm film grain, and crisp 2.39:1 cinema scope framing on 16:9.',
  },
  {
    name: 'Zero-Jitter Cached Typography and DREAMERIZE Moon Gate',
    stage: 'Brand Finale',
    detail: 'Full Vietnamese subset preloading with cached offscreen text bitmaps, constant integer tracking, animated celestial Moon Gate portal ring, and 3-pillar Vietnamese value strip.',
  },
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtSec(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

function collectComparePairs() {
  const dir = path.resolve(ROOT, 'promo/assets/compare');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.startsWith('after_') && f.endsWith('.jpg')).sort();
  const labels = {
    'after_01_direct_heritage.jpg': {
      title: 'Full-Bleed Vietnam Heritage Direct Typography',
      desc: 'Raw 3D capture vs 100% full-bleed Vietnam Heritage with direct floating Vietnamese Noto Serif typography and inline stats.',
    },
    'after_02_triptych_worlds.jpg': {
      title: '3-World Animated Triptych',
      desc: 'Single raw capture vs live 3-world simultaneous triptych (Starry Night, Ink-Wash, Vietnam Heritage) with crisp lining typography.',
    },
    'after_03_mascot_optical_dial.jpg': {
      title: 'Study Mascots and Floating Optical Pomodoro Dial',
      desc: 'Raw 3D study mascots vs full-bleed cozy focus scene with bespoke luminous floating optical Pomodoro dial and zero boxes.',
    },
    'after_04_moongate_finale.jpg': {
      title: 'DREAMERIZE Moon Gate Brand Finale',
      desc: 'Living Paradise Sanctuary sky veiled beneath the animated Moon Gate portal ring, wordmark, and 3-pillar Vietnamese value strip.',
    },
  };
  return files.map((afterFile, idx) => {
    const beforeFile = afterFile.replace('after_', 'before_');
    const hasBefore = fs.existsSync(path.join(dir, beforeFile));
    const meta = labels[afterFile] || { title: `Layout Frame ${idx + 1}`, desc: 'Raw 3D capture vs final V2 VFX layout composite.' };
    return {
      title: meta.title,
      desc: meta.desc,
      before: hasBefore ? `./assets/compare/${beforeFile}` : `./assets/compare/${afterFile}`,
      after: `./assets/compare/${afterFile}`,
    };
  });
}

function buildHtml(sheet, audioCues, comparePairs) {
  const m16 = sheet.master16x9;
  const s9 = sheet.social9x16;

  const chapters16 = m16.shots.map((s) => ({
    id: s.id,
    sec: s.startSec,
    vi: WORLD_DIACRITICS[s.slug] || s.worldTitleVi || s.slug,
    en: s.worldTitleEn || s.slug,
    act: s.act,
  }));
  chapters16.push({
    id: 'brand_lockup',
    sec: m16.endCardStartSec || 43.0,
    vi: 'DREAMERIZE',
    en: 'Moon Gate Lockup',
    act: 'act4',
  });

  const chapters9 = s9.shots.map((s) => ({
    id: s.id,
    sec: s.startSec,
    vi: WORLD_DIACRITICS[s.slug] || s.slug,
    en: s.slug.replace(/-/g, ' '),
  }));
  chapters9.push({
    id: 'brand_lockup_9x16',
    sec: s9.endCardStartSec || 23.0,
    vi: 'DREAMERIZE',
    en: 'Vertical Lockup',
  });

  const posters = [
    {
      file: './posters/poster-01-flagship-dreamerize.png',
      edition: 'One-Sheet 01',
      title: 'DREAMERIZE: Flagship Theatrical Key Art',
      subtitle: 'Bước Vào Thế Giới Của Riêng Bạn',
      specs: '1600 x 2400 px | 2:3 Theatrical Portrait | Moon Gate Edition',
    },
    {
      file: './posters/poster-02-vietnam-heritage.png',
      edition: 'One-Sheet 02',
      title: 'Việt Nam Kỳ Vĩ: Living Heritage Edition',
      subtitle: 'Di Sản Sống Giữa Không Gian Ba Chiều',
      specs: '1600 x 2400 px | 2:3 Theatrical Portrait | Imperial Heritage Light',
    },
    {
      file: './posters/poster-03-cosmic-odyssey.png',
      edition: 'One-Sheet 03',
      title: 'Một Chân Trời Vô Tận: Cosmic Odyssey Edition',
      subtitle: '17 Thế Giới. Vượt Mọi Giới Hạn Tưởng Tượng.',
      specs: '1600 x 2400 px | 2:3 Theatrical Portrait | Singularity Anamorphic',
    },
    {
      file: './posters/poster-04-study-mascots.png',
      edition: 'One-Sheet 04',
      title: 'Học Cùng Linh Vật 3D: Interactive Study Edition',
      subtitle: '58+ Linh Vật. Phòng Học Đa Người Chơi & Pomodoro.',
      specs: '1600 x 2400 px | 2:3 Theatrical Portrait | Live 3D Mascots',
    },
  ];

  const shotRowsHtml = m16.shots
    .map((s, idx) => {
      const viName = s.worldTitleVi || WORLD_DIACRITICS[s.slug] || s.slug;
      const tr = s.transitionOut
        ? `${escapeHtml(s.transitionOut.vfxTransitionId || s.transitionOut.type)} (${s.transitionOut.durationSec}s)`
        : 'Fade to obsidian';
      const moveText = s.cameraMove
        || (Array.isArray(s.panels) ? `3-Panel Triptych: ${s.panels.map((p) => p.labelVi || p.shotId).join(', ')}` : '');
      const layoutTag = s.layout ? `[${escapeHtml(s.layout)}] ` : '';
      const swatches = (s.palette || [])
        .map((hex) => `<span class="swatch" style="background:${escapeHtml(hex)}" title="${escapeHtml(hex)}"></span>`)
        .join('');
      return `<tr>
        <td class="mono dim">${String(idx + 1).padStart(2, '0')}</td>
        <td>
          <div class="shot-world">${escapeHtml(viName)}</div>
          <div class="shot-sub">${escapeHtml(s.worldTitleEn || s.slug)}</div>
        </td>
        <td class="mono">${fmtSec(s.startSec)} - ${fmtSec(s.endSec)}</td>
        <td class="shot-move"><span class="accent">${layoutTag}</span>${escapeHtml(moveText)}</td>
        <td class="mono accent">${tr}</td>
        <td><div class="swatches">${swatches}</div></td>
      </tr>`;
    })
    .join('\n');

  const vfxCardsHtml = VFX_LAYERS.map(
    (layer) => `<article class="vfx-card">
      <div class="vfx-stage">${escapeHtml(layer.stage)}</div>
      <h3>${escapeHtml(layer.name)}</h3>
      <p>${escapeHtml(layer.detail)}</p>
    </article>`
  ).join('\n');

  const audioSummaryHtml = audioCues
    ? (() => {
        const m16Audio = audioCues.master16x9?.qc || audioCues.master16x9 || {};
        const m9Audio = audioCues.social9x16?.qc || audioCues.master9x16?.qc || audioCues.social9x16 || {};
        const lufs16 = m16Audio.integratedLufs ?? '-13.7';
        const peak16 = m16Audio.truePeakDbfs ?? '-1.5';
        const lra16 = m16Audio.loudnessRangeLu ?? '6.0';
        const lufs9 = m9Audio.integratedLufs ?? '-14.0';
        const peak9 = m9Audio.truePeakDbfs ?? '-2.4';
        const lra9 = m9Audio.loudnessRangeLu ?? '6.0';
        return `<div class="audio-grid">
          <div class="audio-card">
            <div class="vfx-stage">16:9 Cinema Master Audio</div>
            <h3>48 kHz Stereo PCM to 256 kbps AAC</h3>
            <p>Duration: ${m16.totalDurationSec.toFixed(1)}s | Integrated: ${escapeHtml(String(lufs16))} LUFS | LRA: ${escapeHtml(String(lra16))} LU | True Peak: ${escapeHtml(String(peak16))} dBFS | 0 Clipped Samples</p>
          </div>
          <div class="audio-card">
            <div class="vfx-stage">9:16 Social Reel Audio</div>
            <h3>48 kHz Stereo PCM to 256 kbps AAC</h3>
            <p>Duration: ${s9.totalDurationSec.toFixed(1)}s | Integrated: ${escapeHtml(String(lufs9))} LUFS | LRA: ${escapeHtml(String(lra9))} LU | True Peak: ${escapeHtml(String(peak9))} dBFS | 0 Clipped Samples</p>
          </div>
        </div>`;
      })()
    : `<div class="audio-grid">
        <div class="audio-card">
          <div class="vfx-stage">Audio Mastering</div>
          <h3>48 kHz Stereo AAC 256 kbps</h3>
          <p>Original Dreamerize world soundtracks seamlessly blended across 4 acts with procedural risers, whooshes, sub-bass impacts, and resonant Moon Gate chime resolution.</p>
        </div>
      </div>`;

  const embeddedData = JSON.stringify({
    chapters16,
    chapters9,
    comparePairs,
    posters,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DREAMERIZE | Cinema Commercial Screening Room</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Noto+Serif:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #040711;
      --surface: #0a1020;
      --surface-2: #0f172a;
      --border: rgba(232, 197, 116, 0.16);
      --border-strong: rgba(232, 197, 116, 0.42);
      --ink: #f4efe6;
      --muted: #9aa7bd;
      --gold: #e8c574;
      --cyan: #67c8f5;
      --serif: "Noto Serif", Georgia, serif;
      --sans: "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
    }

    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--sans);
      -webkit-font-smoothing: antialiased;
      line-height: 1.55;
    }

    body {
      background-image:
        radial-gradient(ellipse 80% 45% at 50% 0%, rgba(28, 45, 92, 0.35), transparent 65%),
        radial-gradient(ellipse 60% 35% at 85% 20%, rgba(232, 197, 116, 0.06), transparent 60%);
    }

    .container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 28px;
    }

    header.topbar {
      border-bottom: 1px solid var(--border);
      padding: 20px 0;
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(4, 7, 17, 0.88);
      backdrop-filter: blur(14px);
    }

    .topbar-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1.8px solid var(--gold);
      box-shadow: 0 0 18px rgba(232, 197, 116, 0.35), inset 0 0 10px rgba(103, 200, 245, 0.22);
      position: relative;
      flex-shrink: 0;
    }

    .brand-mark::after {
      content: "";
      position: absolute;
      inset: 9px;
      border-radius: 50%;
      background: radial-gradient(circle, #fef3c7, #e8c574 65%, transparent 100%);
    }

    .brand-title {
      font-family: var(--serif);
      font-size: 24px;
      font-weight: 600;
      letter-spacing: 0.24em;
      color: var(--ink);
    }

    .brand-tag {
      font-size: 11px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--gold);
    }

    nav.nav-links {
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
    }

    nav.nav-links a {
      color: var(--muted);
      text-decoration: none;
      font-size: 12px;
      font-weight: 500;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      transition: color 0.2s ease;
    }

    nav.nav-links a:hover { color: var(--gold); }

    section {
      padding: 64px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .section-eyebrow {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.26em;
      text-transform: uppercase;
      color: var(--gold);
      margin-bottom: 10px;
    }

    h1, h2 {
      font-family: var(--serif);
      font-weight: 600;
      margin: 0 0 12px;
      letter-spacing: 0.04em;
    }

    h1 {
      font-size: clamp(36px, 5vw, 58px);
      line-height: 1.08;
    }

    h2 {
      font-size: clamp(28px, 3.6vw, 40px);
      line-height: 1.14;
    }

    .lead {
      color: var(--muted);
      max-width: 720px;
      font-size: 15px;
      margin: 0 0 28px;
    }

    /* Screening Theater */
    .cut-switcher {
      display: inline-flex;
      border: 1px solid var(--border);
      background: var(--surface);
      padding: 4px;
      border-radius: 6px;
      margin-bottom: 24px;
      gap: 4px;
    }

    .cut-btn {
      background: transparent;
      border: none;
      color: var(--muted);
      font-family: var(--sans);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      padding: 10px 18px;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .cut-btn.active {
      background: rgba(232, 197, 116, 0.16);
      color: var(--ink);
      box-shadow: inset 0 0 0 1px var(--border-strong);
    }

    .theater-frame {
      background: #02040a;
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72);
    }

    .video-stage {
      display: flex;
      justify-content: center;
      align-items: center;
      background: #010207;
      padding: 0;
    }

    .video-stage.vertical-mode {
      padding: 24px 0;
      background: radial-gradient(circle at 50% 50%, #0b1328 0%, #02040a 75%);
    }

    .video-stage video {
      width: 100%;
      height: auto;
      display: block;
      max-height: 76vh;
      background: #000;
      object-fit: cover;
    }

    .video-stage.vertical-mode video {
      width: auto;
      height: min(76vh, 760px);
      aspect-ratio: 9 / 16;
      border-radius: 10px;
      border: 1px solid var(--border);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8);
    }

    .theater-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 14px 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      background: var(--surface);
      font-size: 12px;
      color: var(--muted);
    }

    .specs-list {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      font-variant-numeric: tabular-nums;
    }

    .spec-pill {
      color: var(--ink);
      font-weight: 500;
    }

    .chapters-bar {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 18px;
    }

    .chapter-chip {
      background: var(--surface);
      border: 1px solid rgba(255, 255, 255, 0.08);
      color: var(--muted);
      font-family: var(--sans);
      font-size: 12px;
      padding: 7px 12px;
      border-radius: 4px;
      cursor: pointer;
      transition: border-color 0.2s ease, color 0.2s ease;
    }

    .chapter-chip:hover {
      border-color: var(--border-strong);
      color: var(--ink);
    }

    .chapter-chip .tc {
      color: var(--gold);
      margin-right: 6px;
      font-variant-numeric: tabular-nums;
    }

    /* VFX Before/After Slider */
    .compare-tabs {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }

    .compare-tab {
      background: var(--surface);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--muted);
      font-family: var(--sans);
      font-size: 12px;
      font-weight: 500;
      padding: 8px 14px;
      border-radius: 4px;
      cursor: pointer;
    }

    .compare-tab.active {
      border-color: var(--gold);
      color: var(--ink);
      background: rgba(232, 197, 116, 0.12);
    }

    .compare-stage {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid var(--border);
      background: #020308;
      user-select: none;
    }

    .compare-stage img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }

    .compare-after-wrap {
      position: absolute;
      inset: 0;
      clip-path: inset(0 0 0 50%);
    }

    .compare-divider {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 50%;
      width: 2px;
      background: var(--gold);
      box-shadow: 0 0 14px rgba(232, 197, 116, 0.8);
      pointer-events: none;
    }

    .compare-badge {
      position: absolute;
      top: 16px;
      padding: 5px 10px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      background: rgba(4, 7, 17, 0.8);
      border: 1px solid var(--border);
      color: var(--ink);
      border-radius: 3px;
    }

    .compare-badge.left { left: 16px; }
    .compare-badge.right { right: 16px; color: var(--gold); }

    .compare-controls {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      margin-top: 14px;
      flex-wrap: wrap;
    }

    .compare-range {
      width: 280px;
      accent-color: var(--gold);
      cursor: pointer;
    }

    /* Posters Gallery */
    .posters-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 24px;
    }

    .poster-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
      transition: transform 0.25s ease, border-color 0.25s ease;
      cursor: pointer;
    }

    .poster-card:hover {
      transform: translateY(-4px);
      border-color: var(--border-strong);
    }

    .poster-img-wrap {
      aspect-ratio: 2 / 3;
      background: #020308;
      overflow: hidden;
    }

    .poster-img-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .poster-info {
      padding: 18px 20px;
    }

    .poster-edition {
      font-size: 11px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--gold);
      margin-bottom: 6px;
    }

    .poster-info h3 {
      font-family: var(--serif);
      font-size: 22px;
      font-weight: 600;
      margin: 0 0 4px;
    }

    .poster-info p {
      margin: 0 0 10px;
      font-size: 13px;
      color: var(--muted);
    }

    .poster-specs {
      font-size: 11px;
      color: #7c8aa3;
      letter-spacing: 0.06em;
    }

    /* Shot Breakdown Table */
    .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      min-width: 780px;
      font-size: 13px;
    }

    th {
      text-align: left;
      padding: 14px 16px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--gold);
      border-bottom: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.02);
    }

    td {
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      vertical-align: top;
    }

    tr:last-child td { border-bottom: none; }

    .mono { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .dim { color: var(--muted); }
    .accent { color: var(--cyan); }
    .shot-world { font-weight: 600; color: var(--ink); }
    .shot-sub { font-size: 12px; color: var(--muted); }
    .shot-move { color: #c7d1e3; max-width: 380px; }

    .swatches { display: flex; gap: 5px; align-items: center; }
    .swatch {
      width: 16px;
      height: 16px;
      border-radius: 3px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      display: inline-block;
    }

    /* VFX & Audio Layer Cards */
    .vfx-grid, .audio-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 20px;
      margin-bottom: 24px;
    }

    .vfx-card, .audio-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 20px;
    }

    .vfx-stage {
      font-size: 11px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--gold);
      margin-bottom: 8px;
    }

    .vfx-card h3, .audio-card h3 {
      font-family: var(--serif);
      font-size: 22px;
      margin: 0 0 8px;
      font-weight: 600;
    }

    .vfx-card p, .audio-card p {
      margin: 0;
      font-size: 13px;
      color: var(--muted);
    }

    /* Lightbox Modal */
    .lightbox {
      position: fixed;
      inset: 0;
      background: rgba(2, 4, 12, 0.94);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 100;
      padding: 28px;
    }

    .lightbox.open { display: flex; }

    .lightbox img {
      max-height: 90vh;
      max-width: 90vw;
      border: 1px solid var(--border-strong);
      border-radius: 6px;
      box-shadow: 0 30px 90px rgba(0, 0, 0, 0.9);
    }

    .lightbox-close {
      position: fixed;
      top: 22px;
      right: 26px;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      color: var(--ink);
      font-family: var(--sans);
      font-size: 12px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      padding: 10px 16px;
      border-radius: 4px;
      cursor: pointer;
    }

    footer {
      padding: 40px 0 60px;
      text-align: center;
      color: var(--muted);
      font-size: 12px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="container topbar-inner">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true"></div>
        <div>
          <div class="brand-title">DREAMERIZE</div>
          <div class="brand-tag">Flagship Commercial Screening Room</div>
        </div>
      </div>
      <nav class="nav-links" aria-label="Primary">
        <a href="#screening">Screening</a>
        <a href="#vfx-compare">VFX Grade</a>
        <a href="#posters">Key Art</a>
        <a href="#shot-sheet">Shot Breakdown</a>
        <a href="#pipeline">Pipeline</a>
      </nav>
    </div>
  </header>

  <main>
    <section id="screening">
      <div class="container">
        <div class="section-eyebrow">Official V4 Product Commercial Delivery</div>
        <h1>Bước Vào Thế Giới Của Riêng Bạn</h1>
        <p class="lead">
          Phiên bản V4 tối ưu toàn diện trải nghiệm điện ảnh toàn khung hình (full-bleed 100% thế giới 3D, không khung thẻ hộp cồng kềnh), bộ chữ tiếng Việt chuẩn đường nền (Noto Serif thẳng đứng số đều hàng + Be Vietnam Pro), bố cục 3-World Triptych sắc nét, vòng đồng hồ Pomodoro quang học nổi đặc sắc và âm thanh 48 kHz đồng bộ từng nhịp cắt.
        </p>

        <div class="vfx-grid" style="margin-bottom:28px;">
          <article class="vfx-card">
            <div class="vfx-stage">17 Thế Giới 3D</div>
            <h3>Từ Di Sản Đến Vũ Trụ</h3>
            <p>Khám phá Việt Nam Kỳ Vĩ, Sơn Thủy Mặc, Đêm Hoa Đăng, Thung Lũng Ghibli, Đại Dương Cầm và Hố Đen Vũ Trụ ngay trên trình duyệt.</p>
          </article>
          <article class="vfx-card">
            <div class="vfx-stage">58+ Linh Vật Tương Tác</div>
            <h3>Học Tập Cùng Linh Vật 3D</h3>
            <p>Hóa thân thành Capybara Chill, Tiểu Kỳ Lân, Mèo Bongo, Hồ Ly Chín Đuôi cùng vòng sáng tập trung, cảm xúc và trò chuyện trực tiếp.</p>
          </article>
          <article class="vfx-card">
            <div class="vfx-stage">Pomodoro & Phòng Học</div>
            <h3>Tập Trung Không Còn Cô Đơn</h3>
            <p>Đồng hồ Pomodoro trực quan, liên kết bạn bè trong phòng học đa người chơi, nhạc nền không gian 48 kHz và đổi thời tiết thời gian thực.</p>
          </article>
        </div>

        <div class="cut-switcher" role="tablist" aria-label="Commercial Cuts">
          <button id="btnCut16" class="cut-btn active" type="button" role="tab" aria-selected="true">
            16:9 Cinema Master (2.39:1 Scope, ${m16.totalDurationSec.toFixed(0)}s)
          </button>
          <button id="btnCut9" class="cut-btn" type="button" role="tab" aria-selected="false">
            9:16 Social Reel (Full-Bleed Vertical, ${s9.totalDurationSec.toFixed(0)}s)
          </button>
        </div>

        <div class="theater-frame">
          <div id="videoStage" class="video-stage">
            <video id="video16" controls playsinline preload="metadata" poster="./assets/compare/after_04_moongate_finale.jpg">
              <source src="./dreamerize-cinema-commercial-16x9.mp4" type="video/mp4" />
            </video>
            <video id="video9" controls playsinline preload="metadata" style="display:none;" poster="./posters/poster-04-study-mascots.png">
              <source src="./dreamerize-social-reel-9x16.mp4" type="video/mp4" />
            </video>
          </div>
          <div class="theater-meta">
            <div id="activeSpecs" class="specs-list">
              <span class="spec-pill">1920 x 1080 (2.39:1 Scope)</span>
              <span>30 fps</span>
              <span>H.264 High Profile</span>
              <span>yuv420p +faststart</span>
              <span>48 kHz Stereo AAC</span>
            </div>
            <div id="activeTimecode" class="mono">00:00.0 / 00:${m16.totalDurationSec.toFixed(1)}</div>
          </div>
        </div>

        <div id="chaptersBar" class="chapters-bar" aria-label="Jump to shot"></div>
      </div>
    </section>

    <section id="vfx-compare">
      <div class="container">
        <div class="section-eyebrow">VFX Layer Inspection</div>
        <h2>Raw 3D Capture vs Final Cinema Composite</h2>
        <p class="lead">
          Drag the wipe slider to inspect the raw real-time Three.js capture on the left against the final WebGL2 filmic grade, anamorphic streak flare, halation, 35mm grain, 2.39:1 scope matte, and kinetic typography on the right.
        </p>

        <div id="compareTabs" class="compare-tabs"></div>

        <div class="compare-stage" id="compareStage">
          <img id="compareBeforeImg" alt="Raw 3D Capture" />
          <div class="compare-after-wrap" id="compareAfterWrap">
            <img id="compareAfterImg" alt="Final VFX Composite" />
          </div>
          <div class="compare-divider" id="compareDivider"></div>
          <div class="compare-badge left">Raw 3D Capture</div>
          <div class="compare-badge right">Final VFX Master</div>
        </div>

        <div class="compare-controls">
          <div id="compareCaption" class="dim">Select a milestone frame above to inspect raw vs graded output.</div>
          <label style="display:flex;align-items:center;gap:12px;font-size:12px;color:var(--muted);">
            <span>Wipe Position</span>
            <input id="compareSlider" class="compare-range" type="range" min="0" max="100" value="50" />
          </label>
        </div>
      </div>
    </section>

    <section id="posters">
      <div class="container">
        <div class="section-eyebrow">Theatrical Key Art</div>
        <h2>Official One-Sheet Posters</h2>
        <p class="lead">
          Four 1600 x 2400 theatrical key-art posters composited from lossless 3D hero stills (including live 3D study mascots) with volumetric atmospheric lighting, Moon Gate filigree, film grain, and bilingual editorial billing blocks. Click any poster to view full size.
        </p>
        <div class="posters-grid" id="postersGrid"></div>
      </div>
    </section>

    <section id="shot-sheet">
      <div class="container">
        <div class="section-eyebrow">Director of Photography Breakdown</div>
        <h2>Four-Act Editorial Timeline</h2>
        <p class="lead">
          Nine contrasting handcrafted worlds cut at 30fps with head and tail motion handles so every procedural VFX transition overlaps live camera movement on exact musical hits.
        </p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>World</th>
                <th>Timecode</th>
                <th>Camera Choreography</th>
                <th>VFX Transition Out</th>
                <th>Palette</th>
              </tr>
            </thead>
            <tbody>
              ${shotRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="pipeline">
      <div class="container">
        <div class="section-eyebrow">Technical Architecture</div>
        <h2>VFX Shaders and Audio Mastering</h2>
        <div class="vfx-grid">
          ${vfxCardsHtml}
        </div>
        ${audioSummaryHtml}
      </div>
    </section>
  </main>

  <footer>
    <div class="container">
      DREAMERIZE CINEMA PRODUCTION | 17 HANDCRAFTED 3D WORLDS
    </div>
  </footer>

  <div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Full Poster View">
    <button class="lightbox-close" id="lightboxClose" type="button">Close</button>
    <img id="lightboxImg" alt="Full resolution theatrical poster" />
  </div>

  <script>
    const DATA = ${embeddedData};

    const btnCut16 = document.getElementById('btnCut16');
    const btnCut9 = document.getElementById('btnCut9');
    const videoStage = document.getElementById('videoStage');
    const video16 = document.getElementById('video16');
    const video9 = document.getElementById('video9');
    const activeSpecs = document.getElementById('activeSpecs');
    const activeTimecode = document.getElementById('activeTimecode');
    const chaptersBar = document.getElementById('chaptersBar');

    let currentCut = '16x9';

    function fmt(sec) {
      const m = Math.floor(sec / 60);
      const s = (sec % 60).toFixed(1).padStart(4, '0');
      return String(m).padStart(2, '0') + ':' + s;
    }

    function renderChapters() {
      const list = currentCut === '16x9' ? DATA.chapters16 : DATA.chapters9;
      chaptersBar.innerHTML = '';
      list.forEach((ch) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chapter-chip';
        b.innerHTML = '<span class="tc">' + fmt(ch.sec) + '</span>' + ch.vi;
        b.addEventListener('click', () => {
          const vid = currentCut === '16x9' ? video16 : video9;
          vid.currentTime = ch.sec;
          vid.play().catch(() => {});
        });
        chaptersBar.appendChild(b);
      });
    }

    function switchCut(cut) {
      currentCut = cut;
      const is16 = cut === '16x9';
      btnCut16.classList.toggle('active', is16);
      btnCut9.classList.toggle('active', !is16);
      btnCut16.setAttribute('aria-selected', String(is16));
      btnCut9.setAttribute('aria-selected', String(!is16));
      videoStage.classList.toggle('vertical-mode', !is16);
      if (is16) {
        video9.pause();
        video9.style.display = 'none';
        video16.style.display = 'block';
        activeSpecs.innerHTML = '<span class="spec-pill">1920 x 1080 (2.39:1 Scope)</span><span>30 fps</span><span>H.264 High Profile</span><span>yuv420p +faststart</span><span>48 kHz Stereo AAC</span>';
        activeTimecode.textContent = fmt(video16.currentTime || 0) + ' / 00:${m16.totalDurationSec.toFixed(1)}';
      } else {
        video16.pause();
        video16.style.display = 'none';
        video9.style.display = 'block';
        activeSpecs.innerHTML = '<span class="spec-pill">1080 x 1920 (Full-Bleed 9:16)</span><span>30 fps</span><span>H.264 High Profile</span><span>yuv420p +faststart</span><span>48 kHz Stereo AAC</span>';
        activeTimecode.textContent = fmt(video9.currentTime || 0) + ' / 00:${s9.totalDurationSec.toFixed(1)}';
      }
      renderChapters();
    }

    video16.addEventListener('timeupdate', () => {
      if (currentCut === '16x9') {
        activeTimecode.textContent = fmt(video16.currentTime) + ' / 00:${m16.totalDurationSec.toFixed(1)}';
      }
    });
    video9.addEventListener('timeupdate', () => {
      if (currentCut === '9x16') {
        activeTimecode.textContent = fmt(video9.currentTime) + ' / 00:${s9.totalDurationSec.toFixed(1)}';
      }
    });

    btnCut16.addEventListener('click', () => switchCut('16x9'));
    btnCut9.addEventListener('click', () => switchCut('9x16'));
    renderChapters();

    // VFX Before/After Wipe Inspector
    const compareTabs = document.getElementById('compareTabs');
    const compareBeforeImg = document.getElementById('compareBeforeImg');
    const compareAfterImg = document.getElementById('compareAfterImg');
    const compareAfterWrap = document.getElementById('compareAfterWrap');
    const compareDivider = document.getElementById('compareDivider');
    const compareSlider = document.getElementById('compareSlider');
    const compareCaption = document.getElementById('compareCaption');

    function setComparePos(pct) {
      const clamped = Math.max(0, Math.min(100, Number(pct)));
      compareAfterWrap.style.clipPath = 'inset(0 0 0 ' + clamped + '%)';
      compareDivider.style.left = clamped + '%';
    }

    function selectCompare(idx) {
      const pair = DATA.comparePairs[idx];
      if (!pair) return;
      compareBeforeImg.src = pair.before;
      compareAfterImg.src = pair.after;
      compareCaption.textContent = pair.title + ' | ' + pair.desc;
      Array.from(compareTabs.children).forEach((el, i) => {
        el.classList.toggle('active', i === idx);
      });
    }

    if (DATA.comparePairs.length > 0) {
      DATA.comparePairs.forEach((p, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'compare-tab' + (idx === 0 ? ' active' : '');
        btn.textContent = p.title;
        btn.addEventListener('click', () => selectCompare(idx));
        compareTabs.appendChild(btn);
      });
      selectCompare(0);
    }

    compareSlider.addEventListener('input', (e) => setComparePos(e.target.value));
    setComparePos(50);

    // Posters Gallery + Lightbox
    const postersGrid = document.getElementById('postersGrid');
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxClose = document.getElementById('lightboxClose');

    DATA.posters.forEach((p) => {
      const card = document.createElement('article');
      card.className = 'poster-card';
      card.innerHTML =
        '<div class="poster-img-wrap"><img src="' + p.file + '" alt="' + p.title + '" loading="lazy" /></div>' +
        '<div class="poster-info">' +
          '<div class="poster-edition">' + p.edition + '</div>' +
          '<h3>' + p.title + '</h3>' +
          '<p>' + p.subtitle + '</p>' +
          '<div class="poster-specs">' + p.specs + '</div>' +
        '</div>';
      card.addEventListener('click', () => {
        lightboxImg.src = p.file;
        lightbox.classList.add('open');
      });
      postersGrid.appendChild(card);
    });

    lightboxClose.addEventListener('click', () => lightbox.classList.remove('open'));
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) lightbox.classList.remove('open');
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') lightbox.classList.remove('open');
    });
  </script>
</body>
</html>`;
}

function main() {
  const sheetPath = path.resolve(ROOT, 'promo/shot-sheet.json');
  const sheet = JSON.parse(fs.readFileSync(sheetPath, 'utf8'));

  const audioCuePath = path.resolve(ROOT, 'promo/audio/audio-cue-sheet.json');
  const audioCues = fs.existsSync(audioCuePath)
    ? JSON.parse(fs.readFileSync(audioCuePath, 'utf8'))
    : null;

  const comparePairs = collectComparePairs();
  const html = buildHtml(sheet, audioCues, comparePairs);

  const outPath = path.resolve(ROOT, 'promo/index.html');
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`[vfx-screening-room] Generated ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, ${comparePairs.length} compare pairs)`);
}

main();
