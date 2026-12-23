// Dreamerize V4 Cinema-Direct Typography & Bespoke Optical Dial Layout Renderer
// V4 Design Rules (Zero Boxy Cards, Full-Bleed Worlds, Crisp Vietnamese Lining Fonts):
// 1. ZERO opaque rectangular boxes or dark sidebar cards anywhere.
// 2. Direct floating editorial cinema typography (Noto Serif upright + Be Vietnam Pro)
//    over smooth, invisible-edge feathered dark luminance gradients + animated gold hairlines.
// 3. Triptych: spacious header with zero text overlap + clean borderless per-panel cinema captions.
// 4. Full-Bleed Heritage (s04) and Study Mascots (s10/s11): 100% full-bleed 3D world with direct
//    lower-left / lower-band cinema typography + minimal inline typographic stats separated by
//    thin gold vertical hairlines.
// 5. ONE bespoke hero UI graphic on Cozy Focus (s11): Floating Luminous Optical Pomodoro Dial
//    (translucent dark-vignette glass circle, precision rotating degree tick marks, animated
//    golden-cyan plasma arc ring, harmonic breathing outer halo, orbiting specular glint,
//    pixel-locked tabular numerals via drawTabularTime(), and clean floating caption underneath).

export const LAYOUTS_BROWSER_SCRIPT = `
window.DreamerizeVfxLayouts = (function() {
  const SERIF_FONT = '"Noto Serif", Georgia, serif';
  const SANS_FONT = '"Be Vietnam Pro", "Helvetica Neue", sans-serif';

  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function smoothstep(e0, e1, x) {
    const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) {
    const u = 1 - clamp01(t);
    return 1 - u * u * u;
  }

  const plateCache = new Map();

  function wrapLines(ctx, text, maxWidth) {
    if (!text) return [];
    const words = String(text).split(/\\s+/);
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const test = current ? current + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = words[i];
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawFixedTracked(ctx, text, x, y, trackingPx, align) {
    ctx.save();
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(trackingPx) + 'px';
    ctx.fillText(text, Math.round(x), Math.round(y));
    ctx.restore();
  }

  // Pixel-locked tabular numeral renderer (MM:SS never shifts horizontally across ticks)
  function drawTabularTime(ctx, mmStr, ssStr, cx, cy, fontPx) {
    ctx.save();
    ctx.font = '700 ' + fontPx + 'px ' + SANS_FONT;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(2, 6, 20, 0.95)';
    ctx.shadowBlur = 12;
    const digitAdvance = Math.round(fontPx * 0.64);
    const colonAdvance = Math.round(fontPx * 0.34);
    const totalW = digitAdvance * 4 + colonAdvance;
    const x0 = cx - totalW * 0.5;
    const centers = [
      x0 + digitAdvance * 0.5,
      x0 + digitAdvance * 1.5,
      x0 + digitAdvance * 2.0 + colonAdvance * 0.5,
      x0 + digitAdvance * 2.5 + colonAdvance,
      x0 + digitAdvance * 3.5 + colonAdvance,
    ];
    const chars = [mmStr[0], mmStr[1], ':', ssStr[0], ssStr[1]];
    for (let i = 0; i < 5; i++) {
      ctx.fillText(chars[i], Math.round(centers[i]), Math.round(cy));
    }
    ctx.restore();
  }

  // ---------- 1. 3-World Triptych Editorial Overlay (Zero Boxy Cards, Generous Spacing) ----------
  function getTriptychOverlayPlate(W, H, isVertical, spec) {
    const key = ['v4trip', W, H, isVertical ? 1 : 0, spec.shotId || '', spec.headline || ''].join('::');
    if (plateCache.has(key)) return plateCache.get(key);

    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d');
    const panels = spec.panels || [];

    if (!isVertical) {
      const topY = Math.round(H * 0.128);
      const botY = Math.round(H * 0.872);

      // Deep feathered top gradient so text pops effortlessly over pale Ink-Wash middle panel
      const topScrim = c.createLinearGradient(0, topY, 0, topY + 250);
      topScrim.addColorStop(0.0, 'rgba(2, 5, 14, 0.92)');
      topScrim.addColorStop(0.55, 'rgba(2, 5, 14, 0.64)');
      topScrim.addColorStop(0.85, 'rgba(2, 5, 14, 0.22)');
      topScrim.addColorStop(1.0, 'rgba(2, 5, 14, 0.0)');
      c.fillStyle = topScrim;
      c.fillRect(0, topY, W, 250);

      // Deep feathered bottom gradient for per-panel labels
      const botScrim = c.createLinearGradient(0, botY - 210, 0, botY);
      botScrim.addColorStop(0.0, 'rgba(2, 5, 14, 0.0)');
      botScrim.addColorStop(0.50, 'rgba(2, 5, 14, 0.62)');
      botScrim.addColorStop(1.0, 'rgba(2, 5, 14, 0.92)');
      c.fillStyle = botScrim;
      c.fillRect(0, botY - 210, W, 210);

      // Generously spaced top editorial header (zero vertical crowding!)
      const eyebrowY = topY + 38;
      const headY = topY + 94;
      const subY = topY + 148;

      c.font = '600 14px ' + SANS_FONT;
      c.fillStyle = '#fde68a';
      c.shadowColor = 'rgba(2, 5, 14, 0.98)';
      c.shadowBlur = 16;
      drawFixedTracked(c, (spec.eyebrow || 'KHÁM PHÁ ĐA THẾ GIỚI').toUpperCase(), W * 0.5, eyebrowY, 6, 'center');

      c.font = '600 40px ' + SERIF_FONT;
      c.fillStyle = '#ffffff';
      c.shadowBlur = 24;
      drawFixedTracked(c, spec.headline || '17 THẾ GIỚI 3D THỦ CÔNG ĐA PHONG CÁCH', W * 0.5, headY, 2, 'center');
      c.shadowBlur = 8;
      drawFixedTracked(c, spec.headline || '17 THẾ GIỚI 3D THỦ CÔNG ĐA PHONG CÁCH', W * 0.5, headY, 2, 'center');

      if (spec.subline) {
        c.font = '400 17px ' + SANS_FONT;
        c.fillStyle = '#e2ebf8';
        c.shadowBlur = 16;
        drawFixedTracked(c, spec.subline, W * 0.5, subY, 0, 'center');
      }

      // Per-panel minimal borderless cinema captions
      for (let i = 0; i < Math.min(3, panels.length); i++) {
        const p = panels[i];
        const px = Math.round(W * (i / 3) + 48);
        const py = botY - 94;
        c.save();
        c.fillStyle = '#fbbf24';
        c.shadowBlur = 0;
        c.fillRect(px, py - 14, 2.5, 68);

        c.shadowColor = 'rgba(2, 5, 14, 0.98)';
        c.shadowBlur = 14;
        c.font = '600 12px ' + SANS_FONT;
        c.fillStyle = '#fde68a';
        drawFixedTracked(c, p.tag || ('0' + (i + 1)), px + 16, py - 5, 3, 'left');

        c.font = '600 22px ' + SERIF_FONT;
        c.fillStyle = '#ffffff';
        drawFixedTracked(c, p.titleVi || '', px + 16, py + 23, 1, 'left');

        c.font = '400 14px ' + SANS_FONT;
        c.fillStyle = '#d4dfee';
        drawFixedTracked(c, p.descVi || '', px + 16, py + 50, 0, 'left');
        c.restore();
      }
    } else {
      // 9:16 Vertical 3-Band Triptych (borderless direct captions over soft band-bottom scrims, zero heavy boxes!)
      c.font = '600 18px ' + SANS_FONT;
      c.fillStyle = '#fde68a';
      c.shadowColor = 'rgba(0,0,0,0.95)';
      c.shadowBlur = 14;
      drawFixedTracked(c, (spec.eyebrow || '17 THẾ GIỚI 3D THỦ CÔNG').toUpperCase(), W * 0.5, H * 0.046, 5, 'center');

      c.font = '600 38px ' + SERIF_FONT;
      c.fillStyle = '#ffffff';
      drawFixedTracked(c, spec.headline || 'KHÁM PHÁ 17 KHÔNG GIAN 3D', W * 0.5, H * 0.088, 1, 'center');

      const bandBottoms = [0.376, 0.623, 0.870];
      for (let i = 0; i < Math.min(3, panels.length); i++) {
        const p = panels[i];
        const bBot = Math.round(H * bandBottoms[i]);
        const bScrim = c.createLinearGradient(0, bBot - 150, 0, bBot);
        bScrim.addColorStop(0.0, 'rgba(2, 5, 14, 0.0)');
        bScrim.addColorStop(0.55, 'rgba(2, 5, 14, 0.68)');
        bScrim.addColorStop(1.0, 'rgba(2, 5, 14, 0.90)');
        c.fillStyle = bScrim;
        c.fillRect(0, bBot - 150, W, 150);

        const lx = 48;
        const ly = bBot - 68;
        c.save();
        c.fillStyle = '#fbbf24';
        c.shadowBlur = 0;
        c.fillRect(lx, ly - 18, 3, 56);

        c.shadowColor = 'rgba(2, 5, 14, 0.98)';
        c.shadowBlur = 14;
        c.font = '600 15px ' + SANS_FONT;
        c.fillStyle = '#fde68a';
        drawFixedTracked(c, (p.tag || ('0' + (i + 1))).toUpperCase(), lx + 18, ly - 6, 3, 'left');

        c.font = '600 26px ' + SERIF_FONT;
        c.fillStyle = '#ffffff';
        drawFixedTracked(c, p.titleVi || '', lx + 18, ly + 26, 1, 'left');

        c.font = '400 17px ' + SANS_FONT;
        c.fillStyle = '#d4dfee';
        drawFixedTracked(c, p.descVi || '', W - 48, ly + 12, 0, 'right');
        c.restore();
      }

      if (spec.subline) {
        c.font = '400 20px ' + SANS_FONT;
        c.fillStyle = '#e2e8f0';
        drawFixedTracked(c, spec.subline, W * 0.5, H * 0.922, 0, 'center');
      }
    }

    plateCache.set(key, off);
    return off;
  }

  function renderTriptychOverlay(ctx, W, H, isVertical, spec, timeSec) {
    const start = spec.startSec;
    const end = spec.endSec;
    if (timeSec < start || timeSec > end) return;
    const localT = timeSec - start;
    const dur = Math.max(0.6, end - start);
    const fadeIn = smoothstep(0.0, 0.42, localT);
    const fadeOut = 1.0 - smoothstep(dur - 0.42, dur, localT);
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.005) return;

    const plate = getTriptychOverlayPlate(W, H, isVertical, spec);
    const driftY = (1 - easeOutCubic(clamp01(localT / 0.55))) * 12;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = alpha;
    ctx.drawImage(plate, 0, driftY);
    ctx.restore();
  }

  // ---------- 2. Full-Bleed Direct Cinema Typography (replaces boxy cards on s04, s10, s11) ----------
  // Renders crisp, spacious Vietnamese headline + 1 short line + inline typographic stats separated
  // by thin gold vertical hairlines directly over a smooth edge-less gradient scrim (NO rectangular box!).
  function getDirectEditorialPlate(W, H, isVertical, spec) {
    const statsKey = (spec.inlineStats || []).join('|');
    const key = ['v4direct', W, H, isVertical ? 1 : 0, spec.shotId || '', spec.headline || '', statsKey].join('::');
    if (plateCache.has(key)) return plateCache.get(key);

    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d');

    if (!isVertical) {
      // 16:9: Active 2.39:1 scope is y = 138 .. 942
      const botY = Math.round(H * 0.872);

      // Edge-less feathered bottom cinema scrim (full-canvas radial + smooth linear so ZERO horizontal band seam!)
      const grad = c.createLinearGradient(0, botY - 400, 0, botY);
      grad.addColorStop(0.0, 'rgba(2, 5, 14, 0.0)');
      grad.addColorStop(0.30, 'rgba(2, 5, 14, 0.16)');
      grad.addColorStop(0.62, 'rgba(2, 5, 14, 0.56)');
      grad.addColorStop(0.86, 'rgba(2, 5, 14, 0.82)');
      grad.addColorStop(1.0, 'rgba(2, 5, 14, 0.92)');
      c.fillStyle = grad;
      c.fillRect(0, botY - 400, W, 400);

      // Wide elliptical radial lift drawn across entire canvas (never clipped by a tight fillRect!)
      const rScrim = c.createRadialGradient(W * 0.24, botY - 95, 40, W * 0.24, botY - 95, W * 0.48);
      rScrim.addColorStop(0.0, 'rgba(2, 5, 14, 0.42)');
      rScrim.addColorStop(0.55, 'rgba(2, 5, 14, 0.14)');
      rScrim.addColorStop(1.0, 'rgba(2, 5, 14, 0.0)');
      c.fillStyle = rScrim;
      c.fillRect(0, 0, W, botY);

      const x = 68;
      const maxTextW = Math.round(W * 0.56);
      const eyebrowSize = 13;
      const headSize = 36;
      const bodySize = 17;
      const statSize = 14;

      // Measure lines bottom-up so alignment above scope bar is rock-solid
      c.font = '600 ' + headSize + 'px ' + SERIF_FONT;
      if ('letterSpacing' in c) c.letterSpacing = '1px';
      const headLines = wrapLines(c, spec.headline || '', maxTextW).slice(0, 2);
      const headLH = Math.round(headSize * 1.32);

      c.font = '400 ' + bodySize + 'px ' + SANS_FONT;
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      const bodyLines = wrapLines(c, spec.bodyVi || '', maxTextW).slice(0, 2);
      const bodyLH = Math.round(bodySize * 1.48);

      const hasStats = Array.isArray(spec.inlineStats) && spec.inlineStats.length > 0;
      const statsY = botY - 40;
      const bodyStartY = (hasStats ? (statsY - 36) : (botY - 42)) - (bodyLines.length - 1) * bodyLH;
      const headStartY = bodyStartY - 34 - (headLines.length - 1) * headLH;
      const eyebrowY = headStartY - Math.round(headLH * 0.78);

      // Thin luminous gold accent bar left of eyebrow
      c.save();
      c.fillStyle = '#fbbf24';
      c.fillRect(x, eyebrowY - 1, 28, 2);

      c.shadowColor = 'rgba(2, 5, 14, 0.98)';
      c.shadowBlur = 16;
      c.shadowOffsetY = 2;
      c.font = '600 ' + eyebrowSize + 'px ' + SANS_FONT;
      c.fillStyle = '#fde68a';
      drawFixedTracked(c, (spec.eyebrow || '').toUpperCase(), x + 38, eyebrowY, 4, 'left');

      // Upright Noto Serif Headline (double-pass shadow)
      c.font = '600 ' + headSize + 'px ' + SERIF_FONT;
      c.fillStyle = '#ffffff';
      headLines.forEach((hl, i) => {
        const hy = headStartY + i * headLH;
        c.shadowBlur = 24;
        drawFixedTracked(c, hl, x, hy, 1, 'left');
        c.shadowBlur = 7;
        drawFixedTracked(c, hl, x, hy, 1, 'left');
      });

      // Concise 1-2 line Vietnamese description
      c.font = '400 ' + bodySize + 'px ' + SANS_FONT;
      c.fillStyle = '#e5edf8';
      c.shadowBlur = 14;
      bodyLines.forEach((bl, i) => {
        drawFixedTracked(c, bl, x, bodyStartY + i * bodyLH, 0, 'left');
      });

      // Minimal inline typographic stats separated by thin gold vertical hairlines (measured WITH letterSpacing!)
      if (hasStats) {
        c.font = '600 ' + statSize + 'px ' + SANS_FONT;
        if ('letterSpacing' in c) c.letterSpacing = '1px';
        let sx = x;
        spec.inlineStats.forEach((st, idx) => {
          c.fillStyle = idx === 0 ? '#fde68a' : '#f1f5f9';
          c.shadowBlur = 12;
          drawFixedTracked(c, st, sx, statsY, 1, 'left');
          const tw = c.measureText(st).width;
          sx += Math.ceil(tw + 22);
          if (idx < spec.inlineStats.length - 1) {
            c.save();
            c.shadowBlur = 0;
            c.fillStyle = 'rgba(251, 191, 36, 0.72)';
            c.fillRect(sx, statsY - 8, 1.5, 16);
            c.restore();
            sx += 22;
          }
        });
        if ('letterSpacing' in c) c.letterSpacing = '0px';
      }
      c.restore();
    } else {
      // 9:16 Vertical: 100% Full-Bleed 3D world + smooth lower atmospheric gradient scrim + direct typography
      const grad = c.createLinearGradient(0, H * 0.58, 0, H);
      grad.addColorStop(0.0, 'rgba(2, 5, 14, 0.0)');
      grad.addColorStop(0.32, 'rgba(2, 5, 14, 0.52)');
      grad.addColorStop(0.68, 'rgba(2, 5, 14, 0.86)');
      grad.addColorStop(1.0, 'rgba(2, 5, 14, 0.94)');
      c.fillStyle = grad;
      c.fillRect(0, Math.round(H * 0.56), W, Math.round(H * 0.44));

      const x = 56;
      const maxTextW = W - 112;
      const eyebrowSize = 18;
      const headSize = 44;
      const bodySize = 23;
      const statSize = 18;

      c.font = '600 ' + headSize + 'px ' + SERIF_FONT;
      if ('letterSpacing' in c) c.letterSpacing = '1px';
      const headLines = wrapLines(c, spec.headline || '', maxTextW).slice(0, 2);
      const headLH = Math.round(headSize * 1.32);

      c.font = '400 ' + bodySize + 'px ' + SANS_FONT;
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      const bodyLines = wrapLines(c, spec.bodyVi || '', maxTextW).slice(0, 2);
      const bodyLH = Math.round(bodySize * 1.48);

      const hasStats = Array.isArray(spec.inlineStats) && spec.inlineStats.length > 0;
      const statsY = H - 140;
      const bodyStartY = (hasStats ? (statsY - 54) : (H - 148)) - (bodyLines.length - 1) * bodyLH;
      const headStartY = bodyStartY - 46 - (headLines.length - 1) * headLH;
      const eyebrowY = headStartY - Math.round(headLH * 0.82);

      c.save();
      c.fillStyle = '#fbbf24';
      c.fillRect(x, eyebrowY - 1.5, 32, 3);

      c.shadowColor = 'rgba(2, 5, 14, 0.98)';
      c.shadowBlur = 18;
      c.shadowOffsetY = 2;
      c.font = '600 ' + eyebrowSize + 'px ' + SANS_FONT;
      c.fillStyle = '#fde68a';
      drawFixedTracked(c, (spec.eyebrow || '').toUpperCase(), x + 44, eyebrowY, 4, 'left');

      c.font = '600 ' + headSize + 'px ' + SERIF_FONT;
      c.fillStyle = '#ffffff';
      headLines.forEach((hl, i) => {
        const hy = headStartY + i * headLH;
        c.shadowBlur = 24;
        drawFixedTracked(c, hl, x, hy, 1, 'left');
        c.shadowBlur = 7;
        drawFixedTracked(c, hl, x, hy, 1, 'left');
      });

      c.font = '400 ' + bodySize + 'px ' + SANS_FONT;
      c.fillStyle = '#e5edf8';
      c.shadowBlur = 16;
      bodyLines.forEach((bl, i) => {
        drawFixedTracked(c, bl, x, bodyStartY + i * bodyLH, 0, 'left');
      });

      if (hasStats) {
        c.font = '600 ' + statSize + 'px ' + SANS_FONT;
        if ('letterSpacing' in c) c.letterSpacing = '1px';
        let sx = x;
        spec.inlineStats.forEach((st, idx) => {
          c.fillStyle = idx === 0 ? '#fde68a' : '#f1f5f9';
          drawFixedTracked(c, st, sx, statsY, 1, 'left');
          const tw = c.measureText(st).width;
          sx += Math.ceil(tw + 22);
          if (idx < spec.inlineStats.length - 1) {
            c.save();
            c.shadowBlur = 0;
            c.fillStyle = 'rgba(251, 191, 36, 0.72)';
            c.fillRect(sx, statsY - 10, 2, 20);
            c.restore();
            sx += 22;
          }
        });
        if ('letterSpacing' in c) c.letterSpacing = '0px';
      }
      c.restore();
    }

    plateCache.set(key, off);
    return off;
  }

  // ---------- 3. Bespoke Floating Luminous Optical Pomodoro Dial (ZERO Rectangular Container!) ----------
  function getDialLabelPlate(isVertical, spec) {
    const labelStr = (spec.dialCaption || 'Tập trung sâu · 6 linh vật');
    const key = ['v4diallbl', isVertical ? 1 : 0, labelStr].join('::');
    if (plateCache.has(key)) return plateCache.get(key);

    const pw = isVertical ? 460 : 360;
    const ph = isVertical ? 76 : 64;
    const off = document.createElement('canvas');
    off.width = pw;
    off.height = ph;
    const c = off.getContext('2d');
    const cx = Math.round(pw * 0.5);

    c.shadowColor = 'rgba(2, 5, 14, 0.98)';
    c.shadowBlur = 14;
    c.shadowOffsetY = 2;

    c.font = '600 ' + (isVertical ? 13 : 11) + 'px ' + SANS_FONT;
    c.fillStyle = '#fde68a';
    drawFixedTracked(c, 'POMODORO FOCUS', cx, Math.round(ph * 0.28), 3, 'center');

    c.font = '500 ' + (isVertical ? 17 : 13.5) + 'px ' + SANS_FONT;
    c.fillStyle = '#f1f5f9';
    drawFixedTracked(c, labelStr, cx, Math.round(ph * 0.70), 0, 'center');

    plateCache.set(key, off);
    return off;
  }

  function renderOpticalPomodoroDial(ctx, W, H, isVertical, spec, localT, dur, fadeOut) {
    const dialAlpha = smoothstep(0.18, 0.62, localT) * fadeOut;
    if (dialAlpha <= 0.005) return;

    const r = isVertical ? 78 : 66;
    const cx = isVertical ? Math.round(W * 0.5) : (W - 148);
    const cy = isVertical ? Math.round(H * 0.135) : Math.round(H * 0.275);
    const enterScale = 0.92 + 0.08 * easeOutCubic(clamp01((localT - 0.15) / 0.65));

    // Harmonic breathing outer aura synced to study rhythm
    const breath = 1.0 + 0.07 * Math.sin(localT * 2.4);

    ctx.save();
    ctx.globalAlpha = dialAlpha;
    ctx.translate(cx, cy);
    ctx.scale(enterScale, enterScale);

    // 1. Harmonic breathing outer halo glow (no box, pure atmospheric light!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const halo = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r * 1.95 * breath);
    halo.addColorStop(0.0, 'rgba(251, 191, 36, 0.30)');
    halo.addColorStop(0.42, 'rgba(56, 189, 248, 0.18)');
    halo.addColorStop(1.0, 'rgba(2, 6, 23, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.95 * breath, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Translucent dark-vignette optical glass circle interior (guarantees white numeral legibility)
    const glassFill = ctx.createRadialGradient(0, -r * 0.25, r * 0.08, 0, 0, r * 1.02);
    glassFill.addColorStop(0.0, 'rgba(18, 28, 56, 0.72)');
    glassFill.addColorStop(0.75, 'rgba(7, 13, 28, 0.80)');
    glassFill.addColorStop(1.0, 'rgba(4, 8, 20, 0.86)');
    ctx.fillStyle = glassFill;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle glass rim reflection
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Precision rotating degree tick marks around optical dial bezel
    const tickRot = localT * 0.16;
    ctx.save();
    ctx.rotate(tickRot);
    const numTicks = 48;
    for (let i = 0; i < numTicks; i++) {
      const a = (i / numTicks) * Math.PI * 2;
      const major = i % 6 === 0;
      const rIn = r * (major ? 0.80 : 0.86);
      const rOut = r * 0.93;
      ctx.strokeStyle = major ? 'rgba(253, 230, 138, 0.68)' : 'rgba(148, 163, 184, 0.30)';
      ctx.lineWidth = major ? 1.6 : 1.0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.stroke();
    }
    ctx.restore();

    // Fine outer orbital hairline arc
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.14, -localT * 0.25, -localT * 0.25 + Math.PI * 1.35);
    ctx.stroke();

    // 4. Animated sweeping golden-cyan plasma progress arc ring
    const ringProgress = 0.72 + (localT / dur) * 0.16;
    const startAng = -Math.PI * 0.5;
    const endAng = startAng + Math.PI * 2 * ringProgress;
    const arcGrad = ctx.createLinearGradient(-r, -r, r, r);
    arcGrad.addColorStop(0.0, '#fde68a');
    arcGrad.addColorStop(0.45, '#fbbf24');
    arcGrad.addColorStop(1.0, '#38bdf8');

    // Soft bloom pass
    ctx.save();
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = isVertical ? 11 : 9;
    ctx.globalAlpha = dialAlpha * 0.26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.99, startAng, endAng);
    ctx.stroke();
    ctx.restore();

    // Crisp luminous core arc
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = isVertical ? 4.2 : 3.4;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.99, startAng, endAng);
    ctx.stroke();

    // 5. Orbiting specular glint star right at the leading tip of the arc
    const gx = Math.cos(endAng) * (r * 0.99);
    const gy = Math.sin(endAng) * (r * 0.99);
    const glint = ctx.createRadialGradient(gx, gy, 0, gx, gy, isVertical ? 18 : 15);
    glint.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
    glint.addColorStop(0.35, 'rgba(251, 191, 36, 0.85)');
    glint.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = glint;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(gx, gy, isVertical ? 18 : 15, 0, Math.PI * 2);
    ctx.fill();

    // 6. Crisp pixel-locked tabular countdown numerals centered inside optical dial
    const totalSec = Math.max(0, 24 * 60 + 59 - Math.floor(localT));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    drawTabularTime(ctx, mm, ss, 0, 1, isVertical ? 30 : 25);

    ctx.restore();

    // 7. Minimal floating label directly beneath the optical dial (no box!)
    const lblPlate = getDialLabelPlate(isVertical, spec);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = dialAlpha;
    ctx.drawImage(lblPlate, Math.round(cx - lblPlate.width * 0.5), Math.round(cy + r + 14));
    ctx.restore();
  }

  function renderDirectLayout(ctx, W, H, isVertical, spec, timeSec) {
    const start = spec.startSec;
    const end = spec.endSec;
    if (timeSec < start || timeSec > end) return;
    const localT = timeSec - start;
    const dur = Math.max(0.8, end - start);
    const fadeIn = smoothstep(0.0, 0.45, localT);
    const fadeOut = 1.0 - smoothstep(dur - 0.45, dur, localT);
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.005) return;

    const plate = getDirectEditorialPlate(W, H, isVertical, spec);
    const driftY = (1 - easeOutCubic(clamp01(localT / 0.58))) * 16;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = alpha;
    ctx.drawImage(plate, 0, driftY);
    ctx.restore();

    // Subtle animated gold light-sweep rule along the lower-left eyebrow on entrance
    const ruleEnv = Math.sin(clamp01(localT / 1.4) * Math.PI);
    if (!isVertical && ruleEnv > 0.02) {
      const botY = Math.round(H * 0.872);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const sweepX = 68 + clamp01(localT / 1.4) * 320;
      const g = ctx.createRadialGradient(sweepX, botY - 190, 0, sweepX, botY - 190, 120);
      g.addColorStop(0.0, 'rgba(254, 240, 178, ' + (0.28 * ruleEnv * alpha).toFixed(3) + ')');
      g.addColorStop(1.0, 'rgba(251, 191, 36, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, botY - 310, W * 0.6, 240);
      ctx.restore();
    }

    if (spec.showTimer) {
      renderOpticalPomodoroDial(ctx, W, H, isVertical, spec, localT, dur, fadeOut);
    }
  }

  return {
    preloadPlates() { return Promise.resolve(); },
    renderLayoutOverlay(ctx, W, H, isVertical, layoutSpec, timeSec) {
      if (!layoutSpec) return;
      if (layoutSpec.kind === 'triptych') {
        renderTriptychOverlay(ctx, W, H, isVertical, layoutSpec, timeSec);
      } else if (layoutSpec.kind === 'direct' || layoutSpec.kind === 'spotlight' || layoutSpec.kind === 'split') {
        renderDirectLayout(ctx, W, H, isVertical, layoutSpec, timeSec);
      }
    },
  };
})();
`;
