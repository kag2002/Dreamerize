// Kinetic Editorial Typography & Animated DREAMERIZE Moon Gate End-Card Renderer (V4)
// V4 Typography Guarantees:
// - Display headlines use UPRIGHT Noto Serif (native Vietnamese diacritics + uniform lining figures,
//   ZERO italic/roman mixing, ZERO sunken oldstyle numerals).
// - Eyebrows, body copy, labels, and numerals use Be Vietnam Pro (engineered specifically for Vietnamese).
// - Generous vertical clearance (eyebrow -> headline >= 0.45 * lineHeight, headline -> subtitle >= 0.55 * lineHeight,
//   line-height >= 1.32) so stacked Vietnamese uppercase diacritics (Ế, Ể, Ồ, Ộ, Ậ, Ữ) NEVER crowd or overlap.
// - All static text blocks are pre-rendered once onto cached offscreen bitmaps with constant integer
//   letterSpacing and composited smoothly with bilinear filtering (ZERO frame-to-frame jitter).

export const TYPOGRAPHY_BROWSER_SCRIPT = `
window.DreamerizeVfxTypography = (function() {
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
  function easeOutQuint(t) {
    const u = 1 - clamp01(t);
    return 1 - u * u * u * u * u;
  }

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

  const rng = mulberry32(20261221);
  const STARS = Array.from({ length: 140 }, (_, i) => ({
    x: rng(),
    y: rng(),
    r: 0.7 + Math.pow(rng(), 2.2) * 2.8,
    speedX: (rng() - 0.5) * 0.012,
    speedY: -0.006 - rng() * 0.016,
    phase: rng() * Math.PI * 2,
    hue: i % 5 === 0 ? 'cyan' : (i % 7 === 0 ? 'violet' : 'gold'),
    alpha: 0.25 + rng() * 0.72,
  }));

  const bitmapCache = new Map();

  function drawFixedTrackedText(ctx, text, cx, cy, trackingPx, align) {
    if (!text) return 0;
    ctx.save();
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = Math.round(trackingPx) + 'px';
    }
    ctx.fillText(text, Math.round(cx), Math.round(cy));
    const w = ctx.measureText(text).width;
    ctx.restore();
    return w;
  }

  function wrapLines(ctx, text, maxWidth) {
    if (!text) return [];
    const words = String(text).split(/\\s+/);
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function getTitlePlate(W, H, isVertical, titleSpec) {
    const rawHead = Array.isArray(titleSpec.headline) ? titleSpec.headline.join('|') : (titleSpec.headline || '');
    const key = ['v4title', W, H, isVertical ? 1 : 0, titleSpec.eyebrow || '', rawHead, titleSpec.sub || ''].join('::');
    if (bitmapCache.has(key)) return bitmapCache.get(key);

    const plateW = W;
    const plateH = Math.round(H * 0.62);
    const off = document.createElement('canvas');
    off.width = plateW;
    off.height = plateH;
    const c = off.getContext('2d');
    const cx = Math.round(plateW * 0.5);
    const cy = Math.round(plateH * 0.5);

    const hlLen = rawHead.length;
    // Upright Noto Serif display sizing tuned so single-line Vietnamese headlines fit cleanly with margin
    const serifSize = isVertical
      ? Math.round(W * (hlLen > 34 ? 0.044 : (hlLen > 24 ? 0.050 : 0.058)))
      : Math.round(W * (hlLen > 42 ? 0.027 : (hlLen > 32 ? 0.032 : 0.038)));
    const lineHeight = Math.round(serifSize * 1.34);
    const eyebrowSize = isVertical ? Math.round(W * 0.020) : Math.round(W * 0.0105);
    const subSize = isVertical ? Math.round(W * 0.022) : Math.round(W * 0.0115);

    // Pre-wrap headline strictly inside safe horizontal bounds (upright, NEVER italic)
    const maxHeadW = isVertical ? W * 0.86 : W * 0.84;
    c.font = '600 ' + serifSize + 'px ' + SERIF_FONT;
    if ('letterSpacing' in c) c.letterSpacing = (isVertical ? '1px' : '2px');
    const headLines = Array.isArray(titleSpec.headline)
      ? titleSpec.headline
      : wrapLines(c, rawHead, maxHeadW);
    const totalHeadH = (headLines.length - 1) * lineHeight;
    const headTopY = cy - totalHeadH * 0.5;
    const headBotY = cy + totalHeadH * 0.5;

    // 1. Spacious Eyebrow + Gold Hairline (>= 0.62 * lineHeight above top headline center so stacked diacritics NEVER collide!)
    if (titleSpec.eyebrow) {
      const eyebrowY = Math.round(headTopY - lineHeight * 0.92);
      const ruleY = Math.round(eyebrowY - eyebrowSize * 1.35);
      const ruleW = isVertical ? 54 : 68;

      c.save();
      const rGrad = c.createLinearGradient(cx - ruleW, 0, cx + ruleW, 0);
      rGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
      rGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.92)');
      rGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      c.strokeStyle = rGrad;
      c.lineWidth = isVertical ? 1.8 : 1.4;
      c.beginPath();
      c.moveTo(cx - ruleW, ruleY);
      c.lineTo(cx + ruleW, ruleY);
      c.stroke();

      c.font = '600 ' + eyebrowSize + 'px ' + SANS_FONT;
      c.fillStyle = '#fde68a';
      const track = isVertical ? 5 : 6;
      c.shadowColor = 'rgba(2, 5, 14, 0.98)';
      c.shadowBlur = 18;
      c.shadowOffsetY = 2;
      drawFixedTrackedText(c, titleSpec.eyebrow.toUpperCase(), cx, eyebrowY, track, 'center');
      c.shadowBlur = 6;
      drawFixedTrackedText(c, titleSpec.eyebrow.toUpperCase(), cx, eyebrowY, track, 'center');
      c.restore();
    }

    // 2. Upright Noto Serif Headline (uniform weight, lining numerals, razor-straight baseline)
    if (headLines.length > 0) {
      c.save();
      c.font = '600 ' + serifSize + 'px ' + SERIF_FONT;
      const span = isVertical ? W * 0.44 : W * 0.40;
      const textGrad = c.createLinearGradient(cx - span, cy - serifSize * 0.4, cx + span, cy + serifSize * 0.4);
      textGrad.addColorStop(0.0, '#f7f3ea');
      textGrad.addColorStop(0.5, '#ffffff');
      textGrad.addColorStop(1.0, '#f3e7ce');

      const headlineTrack = isVertical ? 1 : 2;

      // Double-pass contrast shadow for crispness over lanterns & skies
      c.fillStyle = 'rgba(2, 5, 14, 0.85)';
      c.shadowColor = 'rgba(2, 5, 14, 0.98)';
      c.shadowBlur = 30;
      c.shadowOffsetY = 4;
      headLines.forEach((line, idx) => {
        const ly = Math.round(headTopY + idx * lineHeight);
        drawFixedTrackedText(c, line, cx, ly, headlineTrack, 'center');
      });

      c.fillStyle = textGrad;
      c.shadowColor = 'rgba(2, 5, 14, 0.96)';
      c.shadowBlur = 9;
      c.shadowOffsetY = 2;
      headLines.forEach((line, idx) => {
        const ly = Math.round(headTopY + idx * lineHeight);
        drawFixedTrackedText(c, line, cx, ly, headlineTrack, 'center');
      });
      c.restore();
    }

    // 3. Spacious Subtitle (>= 0.88 * lineHeight below bottom headline center -> zero overlap with descenders/dots!)
    if (titleSpec.sub) {
      const isLongSentence = String(titleSpec.sub).length > 44;
      c.save();
      const sFontPx = isLongSentence
        ? (isVertical ? Math.round(W * 0.023) : Math.round(W * 0.0112))
        : subSize;
      c.font = (isLongSentence ? '400 ' : '500 ') + sFontPx + 'px ' + SANS_FONT;
      c.fillStyle = '#eaf0fa';
      const subStartY = Math.round(headBotY + lineHeight * 0.86);
      c.shadowColor = 'rgba(2, 5, 14, 0.98)';
      c.shadowBlur = 18;
      c.shadowOffsetY = 2;

      if (isLongSentence) {
        const maxW = isVertical ? W * 0.84 : W * 0.66;
        const wLines = wrapLines(c, String(titleSpec.sub), maxW);
        const subLH = Math.round(sFontPx * 1.48);
        wLines.forEach((wl, li) => {
          const ly = subStartY + li * subLH;
          drawFixedTrackedText(c, wl, cx, ly, 0, 'center');
          c.shadowBlur = 5;
          drawFixedTrackedText(c, wl, cx, ly, 0, 'center');
          c.shadowBlur = 18;
        });
      } else {
        const subTrack = isVertical ? 3 : 4;
        drawFixedTrackedText(c, titleSpec.sub.toUpperCase(), cx, subStartY, subTrack, 'center');
        c.shadowBlur = 5;
        drawFixedTrackedText(c, titleSpec.sub.toUpperCase(), cx, subStartY, subTrack, 'center');
      }
      c.restore();
    }

    bitmapCache.set(key, off);
    return off;
  }

  function renderEditorialTitle(ctx, W, H, isVertical, titleSpec, timeSec) {
    const start = titleSpec.startSec;
    const end = titleSpec.endSec;
    if (timeSec < start || timeSec > end) return;

    const dur = Math.max(0.5, end - start);
    const localT = timeSec - start;
    const fadeIn = smoothstep(0.0, Math.min(0.65, dur * 0.28), localT);
    const fadeOut = 1.0 - smoothstep(dur - Math.min(0.60, dur * 0.26), dur, localT);
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.002) return;

    const progress = clamp01(localT / dur);
    const driftY = (1.0 - easeOutCubic(Math.min(1, localT / 0.85))) * (isVertical ? 22 : 14);
    const microScale = 1.0 + progress * 0.016;
    const pos = titleSpec.position || 'center';

    let cx = W * 0.5;
    let cy = H * 0.5;
    if (pos === 'lower') {
      cy = isVertical ? H * 0.72 : H * 0.715;
    } else if (pos === 'upper') {
      cy = isVertical ? H * 0.26 : H * 0.28;
    }

    ctx.save();
    // Wide edge-less elliptical cinema luminance scrim so bright lantern/sky footage stays readable with zero box edges
    const scrimW = isVertical ? W * 0.62 : W * 0.54;
    const scrimH = isVertical ? H * 0.17 : H * 0.24;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.0, scrimH / scrimW);
    const scrimGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, scrimW);
    scrimGrad.addColorStop(0.0, 'rgba(2, 5, 14, ' + (0.68 * alpha).toFixed(3) + ')');
    scrimGrad.addColorStop(0.52, 'rgba(2, 5, 14, ' + (0.38 * alpha).toFixed(3) + ')');
    scrimGrad.addColorStop(1.0, 'rgba(2, 5, 14, 0.0)');
    ctx.fillStyle = scrimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, scrimW, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const plate = getTitlePlate(W, H, isVertical, titleSpec);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy + driftY);
    ctx.scale(microScale, microScale);
    ctx.drawImage(plate, -plate.width * 0.5, -plate.height * 0.5);
    ctx.restore();
  }

  function getCaptionPlate(W, H, isVertical, captionSpec) {
    const key = ['v4cap', W, H, isVertical ? 1 : 0, captionSpec.label || '', captionSpec.subLabel || ''].join('::');
    if (bitmapCache.has(key)) return bitmapCache.get(key);

    const pw = isVertical ? 620 : 520;
    const ph = isVertical ? 140 : 114;
    const off = document.createElement('canvas');
    off.width = pw;
    off.height = ph;
    const c = off.getContext('2d');

    const fontSize = isVertical ? 21 : 15;
    const subFontSize = isVertical ? 16 : 12;
    const ox = 24;
    const oy = Math.round(ph * 0.44);

    const scrimRx = isVertical ? 260 : 220;
    const scrimRy = isVertical ? 54 : 44;
    c.save();
    c.translate(ox + scrimRx * 0.42, oy + fontSize * 0.36);
    c.scale(1.0, scrimRy / scrimRx);
    const cGrad = c.createRadialGradient(0, 0, 0, 0, 0, scrimRx);
    cGrad.addColorStop(0.0, 'rgba(2, 5, 14, 0.62)');
    cGrad.addColorStop(0.55, 'rgba(2, 5, 14, 0.28)');
    cGrad.addColorStop(1.0, 'rgba(2, 5, 14, 0.0)');
    c.fillStyle = cGrad;
    c.beginPath();
    c.arc(0, 0, scrimRx, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.fillStyle = '#fbbf24';
    c.shadowColor = 'rgba(2, 5, 14, 0.9)';
    c.shadowBlur = 8;
    c.fillRect(ox, oy - Math.round(fontSize * 0.72), isVertical ? 3 : 2, captionSpec.subLabel ? Math.round(fontSize * 2.25) : Math.round(fontSize * 1.25));

    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(2, 5, 14, 0.98)';
    c.shadowBlur = 14;
    c.shadowOffsetY = 1.5;

    c.font = '600 ' + fontSize + 'px ' + SANS_FONT;
    c.fillStyle = '#ffffff';
    if ('letterSpacing' in c) c.letterSpacing = (isVertical ? '3px' : '2px');
    c.fillText(captionSpec.label.toUpperCase(), ox + 16, oy - 2);
    c.shadowBlur = 4;
    c.fillText(captionSpec.label.toUpperCase(), ox + 16, oy - 2);

    if (captionSpec.subLabel) {
      c.font = '500 ' + subFontSize + 'px ' + SANS_FONT;
      c.fillStyle = '#fde68a';
      c.shadowBlur = 10;
      if ('letterSpacing' in c) c.letterSpacing = '1px';
      c.fillText(captionSpec.subLabel, ox + 16, oy + Math.round(fontSize * 1.25));
    }

    bitmapCache.set(key, off);
    return off;
  }

  function renderWorldCaption(ctx, W, H, isVertical, captionSpec, timeSec) {
    if (!captionSpec || !captionSpec.label) return;
    const start = captionSpec.startSec;
    const end = captionSpec.endSec;
    if (timeSec < start || timeSec > end) return;

    const dur = Math.max(0.4, end - start);
    const localT = timeSec - start;
    const fadeIn = smoothstep(0.0, Math.min(0.45, dur * 0.25), localT);
    const fadeOut = 1.0 - smoothstep(dur - Math.min(0.45, dur * 0.25), dur, localT);
    const alpha = fadeIn * fadeOut * 0.92;
    if (alpha <= 0.005) return;

    const x = isVertical ? Math.round(W * 0.075) : Math.round(W * 0.048);
    const y = isVertical ? Math.round(H * 0.13) : Math.round(H * 0.822);
    const plate = getCaptionPlate(W, H, isVertical, captionSpec);
    const slideX = (1.0 - easeOutCubic(Math.min(1, localT / 0.55))) * -14;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = alpha;
    ctx.drawImage(plate, x - 24 + slideX, y - Math.round(plate.height * 0.44));
    ctx.restore();
  }

  function getWordmarkPlate(W, H, isVertical) {
    const key = ['v4wordmark', W, H, isVertical ? 1 : 0].join('::');
    if (bitmapCache.has(key)) return bitmapCache.get(key);

    const pw = W;
    const ph = Math.round(isVertical ? W * 0.26 : H * 0.26);
    const off = document.createElement('canvas');
    off.width = pw;
    off.height = ph;
    const c = off.getContext('2d');
    const cx = Math.round(pw * 0.5);
    const cy = Math.round(ph * 0.5);

    const logoSize = isVertical ? Math.round(W * 0.082) : Math.round(W * 0.046);
    const logoTrack = isVertical ? 14 : 20;
    c.font = '600 ' + logoSize + 'px ' + SERIF_FONT;

    const gW = isVertical ? W * 0.44 : W * 0.32;
    const wGrad = c.createLinearGradient(cx - gW, cy - logoSize * 0.5, cx + gW, cy + logoSize * 0.5);
    wGrad.addColorStop(0.0, '#f4ecda');
    wGrad.addColorStop(0.5, '#ffffff');
    wGrad.addColorStop(1.0, '#edd49c');

    c.fillStyle = wGrad;
    c.shadowColor = 'rgba(2, 6, 20, 0.92)';
    c.shadowBlur = 24;
    drawFixedTrackedText(c, 'DREAMERIZE', cx, cy, logoTrack, 'center');

    bitmapCache.set(key, off);
    return off;
  }

  function getEndTagPlate(W, H, isVertical, endCardSpec) {
    const vnTag = endCardSpec.taglineVi || 'Bước Vào Thế Giới Của Riêng Bạn';
    const enTag = endCardSpec.taglineEn || 'STEP INTO LIVING WORLDS';
    const pillars = endCardSpec.pillars || '17 THẾ GIỚI 3D   |   58+ LINH VẬT HỌC NHÓM   |   POMODORO & ÂM THANH KHÔNG GIAN';
    const cta = typeof endCardSpec.cta === 'string' ? endCardSpec.cta.trim() : '';
    const key = ['v4endtag', W, H, isVertical ? 1 : 0, vnTag, enTag, pillars, cta].join('::');
    if (bitmapCache.has(key)) return bitmapCache.get(key);

    const pw = W;
    const ph = Math.round(isVertical ? H * 0.30 : H * 0.32);
    const off = document.createElement('canvas');
    off.width = pw;
    off.height = ph;
    const c = off.getContext('2d');
    const cx = Math.round(pw * 0.5);
    const baseY = Math.round(ph * (cta ? 0.14 : 0.22));

    const vnSize = isVertical ? Math.round(W * 0.030) : Math.round(H * 0.026);
    c.font = '500 ' + vnSize + 'px ' + SANS_FONT;
    c.fillStyle = '#fef3c7';
    c.shadowColor = 'rgba(0, 0, 0, 0.92)';
    c.shadowBlur = 16;
    drawFixedTrackedText(c, vnTag, cx, baseY, isVertical ? 3 : 4, 'center');

    const enSize = isVertical ? Math.round(W * 0.020) : Math.round(H * 0.017);
    c.font = '400 ' + enSize + 'px ' + SANS_FONT;
    c.fillStyle = '#cbd5e1';
    drawFixedTrackedText(c, enTag, cx, Math.round(baseY + vnSize * 1.65), isVertical ? 4 : 5, 'center');

    const divY = Math.round(baseY + vnSize * 2.55);
    const divW = isVertical ? 54 : 68;
    c.strokeStyle = 'rgba(251, 191, 36, 0.62)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(cx - divW, divY);
    c.lineTo(cx + divW, divY);
    c.stroke();

    const pSize = isVertical ? Math.round(W * 0.0165) : Math.round(H * 0.014);
    c.font = '500 ' + pSize + 'px ' + SANS_FONT;
    c.fillStyle = '#fde68a';
    drawFixedTrackedText(c, pillars, cx, Math.round(divY + pSize * 2.0), isVertical ? 2 : 3, 'center');

    if (cta) {
      const ctaSize = isVertical ? Math.round(W * 0.021) : Math.round(H * 0.0185);
      c.font = '600 ' + ctaSize + 'px ' + SANS_FONT;
      c.fillStyle = '#ffffff';
      drawFixedTrackedText(c, cta, cx, Math.round(divY + pSize * 2.0 + ctaSize * 2.0), isVertical ? 5 : 6, 'center');
    }

    bitmapCache.set(key, off);
    return off;
  }

  function renderEndCard(ctx, W, H, isVertical, endCardSpec, timeSec) {
    const start = endCardSpec.startSec;
    const end = endCardSpec.endSec;
    if (timeSec < start) return;

    const dur = Math.max(1.5, end - start);
    const t = Math.max(0, timeSec - start);

    const bgAlpha = smoothstep(0.0, 0.55, t);
    const masterFade = 1.0 - smoothstep(dur - 0.48, dur, t);

    ctx.save();
    if (!isVertical) {
      const barH = Math.round(H * 0.12778);
      ctx.beginPath();
      ctx.rect(0, barH, W, H - barH * 2);
      ctx.clip();
    }

    const cx = W * 0.5;
    const cy = isVertical ? H * 0.40 : H * 0.425;
    const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.72);
    bgGrad.addColorStop(0.0, 'rgba(8, 16, 40, ' + (0.72 * bgAlpha).toFixed(3) + ')');
    bgGrad.addColorStop(0.45, 'rgba(4, 8, 22, ' + (0.86 * bgAlpha).toFixed(3) + ')');
    bgGrad.addColorStop(1.0, 'rgba(2, 4, 12, ' + (0.95 * bgAlpha).toFixed(3) + ')');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = bgAlpha * masterFade;

    const pulse = 1.0 + Math.sin(t * 2.1) * 0.04;
    const gateR = (isVertical ? W * 0.22 : H * 0.168) * (0.92 + 0.08 * easeOutCubic(Math.min(1, t / 1.1)));

    const aura1 = ctx.createRadialGradient(cx, cy, gateR * 0.1, cx, cy, gateR * 2.4 * pulse);
    aura1.addColorStop(0.0, 'rgba(251, 191, 36, 0.26)');
    aura1.addColorStop(0.35, 'rgba(56, 189, 248, 0.16)');
    aura1.addColorStop(0.68, 'rgba(168, 85, 247, 0.09)');
    aura1.addColorStop(1.0, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = aura1;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const sx = ((s.x + s.speedX * t) % 1 + 1) % 1 * W;
      const sy = ((s.y + s.speedY * t) % 1 + 1) % 1 * H;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 3.4 + s.phase);
      const sa = s.alpha * twinkle * smoothstep(0.1, 0.9, t);
      if (sa <= 0.01) continue;
      const color = s.hue === 'cyan'
        ? 'rgba(125, 211, 252, ' + sa.toFixed(3) + ')'
        : (s.hue === 'violet'
          ? 'rgba(216, 180, 254, ' + sa.toFixed(3) + ')'
          : 'rgba(253, 224, 146, ' + sa.toFixed(3) + ')');
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r * (isVertical ? 1.15 : 1.0), 0, Math.PI * 2);
      ctx.fill();
    }

    const ringDraw = easeOutQuint(clamp01((t - 0.12) / 1.25));
    const ringAngleStart = -Math.PI * 0.5;
    const ringSweep = Math.PI * 2 * ringDraw;

    const shockT = clamp01((t - 0.55) / 1.35);
    if (shockT > 0 && shockT < 1) {
      const shockR = gateR * (1.0 + shockT * 1.45);
      const shockA = (1.0 - shockT) * (1.0 - shockT) * 0.48;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 207, 108, ' + shockA.toFixed(3) + ')';
      ctx.lineWidth = 2.5 * (1.0 - shockT) + 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, shockR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    const portalFill = ctx.createRadialGradient(cx, cy, gateR * 0.05, cx, cy, gateR * 0.98);
    portalFill.addColorStop(0.0, 'rgba(251, 191, 36, ' + (0.14 * ringDraw).toFixed(3) + ')');
    portalFill.addColorStop(0.55, 'rgba(14, 30, 68, ' + (0.48 * ringDraw).toFixed(3) + ')');
    portalFill.addColorStop(1.0, 'rgba(3, 8, 24, ' + (0.65 * ringDraw).toFixed(3) + ')');
    ctx.fillStyle = portalFill;
    ctx.beginPath();
    ctx.arc(cx, cy, gateR * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    const ringGrad = ctx.createLinearGradient(cx - gateR, cy - gateR, cx + gateR, cy + gateR);
    ringGrad.addColorStop(0.0, '#fde68a');
    ringGrad.addColorStop(0.32, '#fbbf24');
    ringGrad.addColorStop(0.65, '#38bdf8');
    ringGrad.addColorStop(1.0, '#c084fc');

    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = isVertical ? 14 : 11;
    ctx.globalAlpha = bgAlpha * masterFade * 0.24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, gateR, ringAngleStart, ringAngleStart + ringSweep);
    ctx.stroke();

    ctx.globalAlpha = bgAlpha * masterFade * 0.96;
    ctx.lineWidth = isVertical ? 4.2 : 3.2;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, gateR, ringAngleStart, ringAngleStart + ringSweep);
    ctx.stroke();

    const innerRot = t * 0.18;
    ctx.shadowBlur = 8;
    ctx.lineWidth = isVertical ? 1.6 : 1.25;
    ctx.strokeStyle = 'rgba(248, 224, 168, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, gateR * 0.86, innerRot, innerRot + Math.PI * 1.55 * ringDraw);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.beginPath();
    ctx.arc(cx, cy, gateR * 1.13, -innerRot * 1.3 + 0.6, -innerRot * 1.3 + 0.6 + Math.PI * 1.35 * ringDraw);
    ctx.stroke();

    const orbAngle = ringAngleStart + ringSweep + t * 0.35;
    const ox = cx + Math.cos(orbAngle) * gateR;
    const oy = cy + Math.sin(orbAngle) * gateR;
    const orbGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, isVertical ? 26 : 20);
    orbGrad.addColorStop(0.0, 'rgba(255, 252, 235, 1)');
    orbGrad.addColorStop(0.3, 'rgba(251, 191, 36, 0.85)');
    orbGrad.addColorStop(1.0, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(ox, oy, isVertical ? 26 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const flareEnv = Math.sin(clamp01((t - 0.25) / Math.min(1.4, dur * 0.45)) * Math.PI);
    const persistentFlare = 0.28 * smoothstep(0.45, 1.1, t);
    const flareStrength = Math.max(flareEnv * 0.78, persistentFlare);
    if (flareStrength > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const flareW = W * (0.38 + flareEnv * 0.24);
      const flareH = isVertical ? H * 0.018 : H * 0.026;
      const fGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, flareW);
      fGrad.addColorStop(0.0, 'rgba(255, 244, 214, ' + (0.55 * flareStrength).toFixed(3) + ')');
      fGrad.addColorStop(0.30, 'rgba(251, 191, 36, ' + (0.28 * flareStrength).toFixed(3) + ')');
      fGrad.addColorStop(0.65, 'rgba(56, 189, 248, ' + (0.14 * flareStrength).toFixed(3) + ')');
      fGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1.0, flareH / flareW);
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(0, 0, flareW, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }

    const logoStart = Math.min(0.32, dur * 0.12);
    const logoEnd = Math.min(0.95, dur * 0.30);
    const logoAlpha = smoothstep(logoStart, logoEnd, t) * masterFade;
    if (logoAlpha > 0.005) {
      const logoScale = 0.97 + 0.035 * easeOutCubic(clamp01((t - logoStart) / Math.max(0.8, dur - logoStart)));
      const wmPlate = getWordmarkPlate(W, H, isVertical);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = logoAlpha;
      ctx.translate(cx, cy + (isVertical ? 4 : 2));
      ctx.scale(logoScale, logoScale);
      ctx.drawImage(wmPlate, -wmPlate.width * 0.5, -wmPlate.height * 0.5);
      ctx.restore();
    }

    const tagStart = Math.min(0.60, dur * 0.20);
    const tagEnd = Math.min(1.25, dur * 0.40);
    const tagAlpha = smoothstep(tagStart, tagEnd, t) * masterFade;
    if (tagAlpha > 0.005) {
      const tagPlate = getEndTagPlate(W, H, isVertical, endCardSpec);
      const tagTopY = cy + gateR + (isVertical ? H * 0.055 : H * 0.062) - Math.round(tagPlate.height * 0.14);
      const tagDrift = (1.0 - easeOutCubic(clamp01((t - tagStart) / 0.75))) * (H * 0.012);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = tagAlpha;
      ctx.drawImage(tagPlate, 0, tagTopY + tagDrift);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    renderFrame(ctx, W, H, isVertical, frameSpec, timeSec) {
      ctx.clearRect(0, 0, W, H);
      if (frameSpec.worldCaption) {
        renderWorldCaption(ctx, W, H, isVertical, frameSpec.worldCaption, timeSec);
      }
      if (frameSpec.titles && frameSpec.titles.length) {
        for (let i = 0; i < frameSpec.titles.length; i++) {
          renderEditorialTitle(ctx, W, H, isVertical, frameSpec.titles[i], timeSec);
        }
      }
      if (frameSpec.endCard) {
        renderEndCard(ctx, W, H, isVertical, frameSpec.endCard, timeSec);
      }
    }
  };
})();
`;
