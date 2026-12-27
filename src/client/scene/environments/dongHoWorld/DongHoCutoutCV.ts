/**
 * DongHoCutoutCV - Advanced Perceptual Computer-Vision Primitives for Dong Ho Cutouts
 * -----------------------------------------------------------------------------------
 * Pure, deterministic, allocation-conscious CV stages powering OriginalCutoutProcessor:
 *  1. Fast CIE L*a*b* perceptual color space (gamma-LUT accelerated)
 *  2. Max-channel color Sobel gradient field
 *  3. Sobel + 8-direction morphological contour gap closing (1-4px seal against BFS leaks)
 *  4. 4-edge cropped-subject seed guard (top/bottom/left/right)
 *  5. 2D bilinear corner-paper Lab surface model for uneven aged giấy điệp scans
 *  6. Flatness-verified enclosed trapped background pocket cleaner (e.g. dragon loops, swing ropes)
 *  7. Detached calligraphy & margin-debris pruner + thin edge-stub trimmer
 *  8. Color-decontaminated anti-fringe edge despill (eliminates white/yellow/orange halos)
 */

export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CompMetaCV {
  id: number;
  size: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  satSum: number;
  lumaSum: number;
}

const SRGB_LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const s = i / 255;
  SRGB_LINEAR_LUT[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

/** Fast sRGB (0..255) -> CIE L*a*b* (D65) */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = SRGB_LINEAR_LUT[r & 255];
  const gl = SRGB_LINEAR_LUT[g & 255];
  const bl = SRGB_LINEAR_LUT[b & 255];
  // D65 reference white normalized (Xn=0.95047, Yn=1.0, Zn=1.08883)
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = 0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl;
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;
  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);
  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function labDeltaE(c1: LabColor, c2: LabColor): number {
  const dL = c1.L - c2.L;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

export function labChromaDiff(c1: LabColor, c2: LabColor): number {
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return Math.sqrt(da * da + db * db);
}

/**
 * Computes per-pixel max-channel Sobel edge magnitude (0..~1020 scaled down by /4 -> 0..255).
 * Captures both dark woodblock ink lines AND isoluminant colored outlines (vermilion, indigo, moss green).
 */
export function computeSobelGradient(
  origBytes: Uint8ClampedArray,
  iw: number,
  ih: number,
): Uint8Array {
  const total = iw * ih;
  const grad = new Uint8Array(total);
  for (let py = 1; py < ih - 1; py++) {
    const row = py * iw;
    const prev = row - iw;
    const next = row + iw;
    for (let px = 1; px < iw - 1; px++) {
      const p = row + px;
      const a0 = origBytes[p * 4 + 3];
      if (a0 < 120) continue;

      const tl = (prev + px - 1) * 4;
      const tc = (prev + px) * 4;
      const tr = (prev + px + 1) * 4;
      const ml = (row + px - 1) * 4;
      const mr = (row + px + 1) * 4;
      const bl = (next + px - 1) * 4;
      const bc = (next + px) * 4;
      const br = (next + px + 1) * 4;

      let maxMag = 0;
      for (let c = 0; c < 3; c++) {
        const gx =
          -origBytes[tl + c] +
          origBytes[tr + c] -
          2 * origBytes[ml + c] +
          2 * origBytes[mr + c] -
          origBytes[bl + c] +
          origBytes[br + c];
        const gy =
          -origBytes[tl + c] -
          2 * origBytes[tc + c] -
          origBytes[tr + c] +
          origBytes[bl + c] +
          2 * origBytes[bc + c] +
          origBytes[br + c];
        const mag = (Math.abs(gx) + Math.abs(gy)) * 0.25;
        if (mag > maxMag) maxMag = mag;
      }
      grad[p] = maxMag > 255 ? 255 : Math.round(maxMag);
    }
  }
  return grad;
}

/**
 * Builds an 8-direction morphologically sealed ink + Sobel edge barrier (gaps up to 4px bridged)
 * so exterior BFS cannot bleed through faded woodblock stamp breaks into faces, robes, or white pigs.
 */
export function buildSealedContourBarrier(
  origBytes: Uint8ClampedArray,
  borderErasedMask: Uint8Array,
  gradMag: Uint8Array,
  iw: number,
  ih: number,
  outerLuma: number,
  outerSat: number,
): Uint8Array {
  const total = iw * ih;
  const rawInk = new Uint8Array(total);
  const barrier = new Uint8Array(total);

  const inkLumaMax =
    outerLuma < 145 ? 90 : Math.min(138, Math.max(114, Math.round(outerLuma - 32)));

  for (let p = 0; p < total; p++) {
    if (borderErasedMask[p] === 1) continue;
    const i = p * 4;
    if (origBytes[i + 3] < 140) continue;
    const r = origBytes[i];
    const g = origBytes[i + 1];
    const b = origBytes[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);

    // 1. Dark charcoal / sepia woodblock ink
    // 2. Saturated pigment outline on neutral paper
    // 3. Strong Sobel color-boundary edge ONLY (high threshold >= 86 so noisy giấy điệp paper fiber NEVER creates fake walls!)
    if (
      (luma < inkLumaMax + 18 && sat < 66) ||
      (outerSat < 28 && sat > 38 && luma < 188) ||
      (gradMag[p] >= 86 && luma < outerLuma - 28 && sat < 72)
    ) {
      rawInk[p] = 1;
    }
  }

  // 8-direction gap closing up to 4px + pinhole sealing
  const axes: [number, number][] = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];

  for (let py = 4; py < ih - 4; py++) {
    const row = py * iw;
    for (let px = 4; px < iw - 4; px++) {
      const p = row + px;
      if (rawInk[p] === 1) {
        barrier[p] = 1;
        continue;
      }
      // Pinhole seal: >= 3 dark ink neighbors in 3x3 ring
      const n8 =
        rawInk[p - 1] +
        rawInk[p + 1] +
        rawInk[p - iw] +
        rawInk[p + iw] +
        rawInk[p - iw - 1] +
        rawInk[p - iw + 1] +
        rawInk[p + iw - 1] +
        rawInk[p + iw + 1];
      if (n8 >= 3) {
        barrier[p] = 1;
        continue;
      }
      // Bridge 1..4px hairline stamp breaks along H, V, D1, D2
      let bridged = false;
      for (let a = 0; a < 4; a++) {
        const dx = axes[a][0];
        const dy = axes[a][1];
        const step = dy * iw + dx;
        let hitNeg = 0;
        let hitPos = 0;
        for (let k = 1; k <= 3; k++) {
          if (rawInk[p - step * k] === 1) {
            hitNeg = k;
            break;
          }
        }
        if (hitNeg === 0) continue;
        for (let k = 1; k <= 3; k++) {
          if (rawInk[p + step * k] === 1) {
            hitPos = k;
            break;
          }
        }
        if (hitPos > 0 && hitNeg + hitPos <= 5) {
          bridged = true;
          break;
        }
      }
      if (bridged) {
        barrier[p] = 1;
      }
    }
  }
  return barrier;
}

export interface FourEdgeGuards {
  top: Uint8Array;
  bot: Uint8Array;
  left: Uint8Array;
  right: Uint8Array;
}

/**
 * Extends cropped-subject edge protection to ALL 4 edges (top, bottom, left, right)
 * so exterior BFS cannot seed straight into cropped heads, white pigs, or garments touching frame borders.
 */
export function computeFourEdgeSubjectGuards(
  origBytes: Uint8ClampedArray,
  inkBarrier: Uint8Array,
  isPaperFn: (p: number) => boolean,
  iw: number,
  ih: number,
  isPureWhiteBg: boolean,
): FourEdgeGuards {
  const top = new Uint8Array(iw);
  const bot = new Uint8Array(iw);
  const left = new Uint8Array(ih);
  const right = new Uint8Array(ih);
  if (isPureWhiteBg) return { top, bot, left, right };

  const bandY = Math.max(8, Math.floor(ih * 0.08));
  const bandX = Math.max(8, Math.floor(iw * 0.08));
  // Local search span (<= 22% of side length) prevents corner borders from falsely blocking an entire edge!
  const maxSpanX = Math.max(16, Math.floor(iw * 0.22));
  const maxSpanY = Math.max(16, Math.floor(ih * 0.22));
  const minXScan = Math.floor(iw * 0.03);
  const maxXScan = Math.floor(iw * 0.97);
  const minYScan = Math.floor(ih * 0.03);
  const maxYScan = Math.floor(ih * 0.97);

  const isWall = (px: number, py: number): boolean => {
    const p = py * iw + px;
    return origBytes[p * 4 + 3] >= 160 && (inkBarrier[p] === 1 || !isPaperFn(p));
  };

  // Top & Bottom edges
  const xLo = Math.floor(iw * 0.14);
  const xHi = Math.floor(iw * 0.86);
  for (let px = xLo; px <= xHi; px++) {
    for (let isTop = 0; isTop < 2; isTop++) {
      const y0 = isTop === 0 ? 0 : Math.max(0, ih - 1 - bandY);
      const y1 = isTop === 0 ? Math.min(ih - 1, bandY) : ih - 1;
      const limL = Math.max(minXScan, px - maxSpanX);
      const limR = Math.min(maxXScan, px + maxSpanX);
      let hitL = false;
      for (let x = px - 1; x >= limL; x--) {
        for (let y = y0; y <= y1; y++) {
          if (isWall(x, y)) {
            hitL = true;
            break;
          }
        }
        if (hitL) break;
      }
      if (!hitL) continue;
      let hitR = false;
      for (let x = px + 1; x <= limR; x++) {
        for (let y = y0; y <= y1; y++) {
          if (isWall(x, y)) {
            hitR = true;
            break;
          }
        }
        if (hitR) break;
      }
      if (hitL && hitR) {
        if (isTop === 0) top[px] = 1;
        else bot[px] = 1;
      }
    }
  }

  // Left & Right edges (tighter span so top/bottom frame bars never falsely block side margins)
  const yLo = Math.floor(ih * 0.16);
  const yHi = Math.floor(ih * 0.84);
  for (let py = yLo; py <= yHi; py++) {
    for (let isLeft = 0; isLeft < 2; isLeft++) {
      const x0 = isLeft === 0 ? 0 : Math.max(0, iw - 1 - bandX);
      const x1 = isLeft === 0 ? Math.min(iw - 1, bandX) : iw - 1;
      const limT = Math.max(minYScan, py - maxSpanY);
      const limB = Math.min(maxYScan, py + maxSpanY);
      let hitT = false;
      for (let y = py - 1; y >= limT; y--) {
        for (let x = x0; x <= x1; x++) {
          if (isWall(x, y)) {
            hitT = true;
            break;
          }
        }
        if (hitT) break;
      }
      if (!hitT) continue;
      let hitB = false;
      for (let y = py + 1; y <= limB; y++) {
        for (let x = x0; x <= x1; x++) {
          if (isWall(x, y)) {
            hitB = true;
            break;
          }
        }
        if (hitB) break;
      }
      if (hitT && hitB) {
        if (isLeft === 0) left[py] = 1;
        else right[py] = 1;
      }
    }
  }

  return { top, bot, left, right };
}

export interface LabPaperSurface {
  hasBilinear: boolean;
  paletteLabs: LabColor[];
  matchesLocalPaper: (px: number, py: number, r: number, g: number, b: number, strictScale: number) => boolean;
}

/**
 * Fits a perceptual CIE Lab bilinear paper surface across the 4 corners + sampled background palette.
 * Tightly locks chromaticity (Δa*, Δb*) so yellow giấy điệp never confuses with rosy skin or mint robes,
 * while gracefully adapting to smooth studio lighting gradients across scanned prints.
 */
export function buildLabPaperSurface(
  bgPalette: RgbColor[],
  cornerSamples: ({ r: number; g: number; b: number; spread: number } | null)[],
  iw: number,
  ih: number,
  paperIsCoolPink: boolean,
): LabPaperSurface {
  const paletteLabs = bgPalette.map((c) => rgbToLab(c.r, c.g, c.b));
  const fallback = paletteLabs[0] ?? { L: 88, a: 1, b: 8 };
  const validCorners = cornerSamples.filter((c) => c && c.spread < 32).length;
  const hasBilinear = validCorners >= 3;

  const cLabs: LabColor[] = [0, 1, 2, 3].map((idx) => {
    const cs = cornerSamples[idx];
    if (!cs || cs.spread >= 32) return fallback;
    const lab = rgbToLab(cs.r, cs.g, cs.b);
    // Reject outlier corners that sampled dark art instead of paper
    if (labDeltaE(lab, fallback) > 36) return fallback;
    return lab;
  });

  const invW = 1 / Math.max(1, iw - 1);
  const invH = 1 / Math.max(1, ih - 1);

  const matchesLocalPaper = (
    px: number,
    py: number,
    r: number,
    g: number,
    b: number,
    strictScale: number,
  ): boolean => {
    const pxLab = rgbToLab(r, g, b);
    // Hard perceptual rosy-skin guard when paper is not pink
    if (!paperIsCoolPink && pxLab.L > 64 && pxLab.a > 8.5 && pxLab.b < 20) {
      return false;
    }
    if (hasBilinear) {
      const u = px * invW;
      const v = py * invH;
      const topL = cLabs[0].L + (cLabs[1].L - cLabs[0].L) * u;
      const topA = cLabs[0].a + (cLabs[1].a - cLabs[0].a) * u;
      const topB = cLabs[0].b + (cLabs[1].b - cLabs[0].b) * u;
      const botL = cLabs[2].L + (cLabs[3].L - cLabs[2].L) * u;
      const botA = cLabs[2].a + (cLabs[3].a - cLabs[2].a) * u;
      const botB = cLabs[2].b + (cLabs[3].b - cLabs[2].b) * u;
      const localLab: LabColor = {
        L: topL + (botL - topL) * v,
        a: topA + (botA - topA) * v,
        b: topB + (botB - topB) * v,
      };
      const dE = labDeltaE(pxLab, localLab);
      const dC = labChromaDiff(pxLab, localLab);
      // Tight Lab tolerances handle uneven paper lighting without ever pulling pale cream faces into paper
      if (dE <= 9.0 * strictScale && dC <= 5.2 * strictScale) {
        return true;
      }
    }
    return false;
  };

  return { hasBilinear, paletteLabs, matchesLocalPaper };
}

/**
 * Flatness- and topology-verified trapped background pocket cleaner.
 * Safely clears large flat trapped background paper islands (e.g. yellow paper inside dragon loops on dh_086,
 * cream triangles inside swing ropes on dh_042, or gaps between legs/pillars) while strictly rejecting:
 *  - faces/bodies with eyes, swirls, or internal ink details
 *  - textured painted surfaces (mean interior Sobel gradient >= 22)
 *  - rosy skin tones (a* > 7.5 on non-pink paper)
 *  - pink-on-pink pigs (when paperIsCoolPink is true, skips trapped-pocket peel to keep pig bodies solid)
 */
export function clearFlatTrappedPaperPockets(
  data: Uint8ClampedArray,
  bgMask: Uint8Array,
  inkBarrier: Uint8Array,
  gradMag: Uint8Array,
  queue: Int32Array,
  holeVis: Uint8Array,
  iw: number,
  ih: number,
  bgRefRgb: RgbColor,
  paperIsCoolPink: boolean,
  isVividPaper: boolean,
): void {
  // Never run enclosed pocket clearing on pink-on-pink paintings (e.g. dh_072 pink pig on pink paper)
  if (paperIsCoolPink) return;

  const total = iw * ih;
  const bgLab = rgbToLab(bgRefRgb.r, bgRefRgb.g, bgRefRgb.b);
  const bgChroma = Math.hypot(bgLab.a, bgLab.b);
  const vividMode = isVividPaper || bgChroma >= 28;
  // Tighter CIE Lab bounds prevent ever matching garments or pale cream faces
  const maxDE = vividMode ? 26.0 : 14.0;
  const maxDC = vividMode ? 18.0 : 8.5;
  const minPocketPx = vividMode
    ? Math.max(48, Math.floor(total * 0.002))
    : Math.max(130, Math.floor(total * 0.0065));

  const isCandidatePx = (p: number): boolean => {
    if (bgMask[p] === 1 || inkBarrier[p] === 1) return false;
    const ci = p * 4;
    if (data[ci + 3] < 100) return false;
    const r = data[ci];
    const g = data[ci + 1];
    const b = data[ci + 2];
    const pxLab = rgbToLab(r, g, b);
    // Reject dark pixels and rosy/warm skin
    if (pxLab.L < (vividMode ? 48 : 74)) return false;
    if (!vividMode && pxLab.a > 6.8 && pxLab.L > 62) return false;
    if (vividMode && pxLab.L > 82 && Math.hypot(pxLab.a, pxLab.b) < 16) return false;
    return labDeltaE(pxLab, bgLab) <= maxDE && labChromaDiff(pxLab, bgLab) <= maxDC;
  };

  holeVis.fill(0);
  const regionMark = new Int32Array(total);
  let stamp = 0;

  for (let p = 0; p < total; p++) {
    if (bgMask[p] === 1 || holeVis[p] === 1 || !isCandidatePx(p)) continue;
    stamp++;
    let qH = 0;
    let qT = 0;
    holeVis[p] = 1;
    regionMark[p] = stamp;
    queue[qT++] = p;

    let minX = iw;
    let maxX = -1;
    let minY = ih;
    let maxY = -1;
    let coreGradSum = 0;
    let coreGradCnt = 0;

    while (qH < qT) {
      const cur = queue[qH++];
      const px = cur % iw;
      const py = (cur - px) / iw;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;

      const n4 = [
        px > 0 ? cur - 1 : -1,
        px < iw - 1 ? cur + 1 : -1,
        py > 0 ? cur - iw : -1,
        py < ih - 1 ? cur + iw : -1,
      ];
      let interiorNeighbors = 0;
      for (let n = 0; n < 4; n++) {
        const np = n4[n];
        if (np < 0) continue;
        if (regionMark[np] === stamp) {
          interiorNeighbors++;
        } else if (holeVis[np] === 0 && isCandidatePx(np)) {
          holeVis[np] = 1;
          regionMark[np] = stamp;
          queue[qT++] = np;
          interiorNeighbors++;
        }
      }
      if (interiorNeighbors === 4) {
        coreGradSum += gradMag[cur];
        coreGradCnt++;
      }
    }

    if (qT < minPocketPx) continue;
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 6 || bh < 6) continue;

    // 1. Flatness check: real paper is smooth (vivid hand-brushed orange/yellow paper has slight brush grain up to grad ~40)
    const meanCoreGrad = coreGradCnt > 12 ? coreGradSum / coreGradCnt : 99;
    if (meanCoreGrad > (vividMode ? 42 : 19)) continue;

    // 2. Enclosed-island topology check (for neutral/cream paper ONLY — rejects faces with eyes & white pigs with swirls;
    //    for vivid orange/yellow backgrounds like dh_086, hanging lanterns/ribbons may sit inside the yellow background
    //    while pale faces are already strictly rejected by the Lab chroma guard above!)
    let hasInternalIsland = false;
    if (!vividMode) {
      const bVis = new Uint8Array(bw * bh);
      const bQ = new Int32Array(bw * bh);
      let bH = 0;
      let bT = 0;
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          if (x !== 0 && x !== bw - 1 && y !== 0 && y !== bh - 1) continue;
          const gp = (minY + y) * iw + (minX + x);
          if (regionMark[gp] !== stamp) {
            const bi = y * bw + x;
            if (bVis[bi] === 0) {
              bVis[bi] = 1;
              bQ[bT++] = bi;
            }
          }
        }
      }
      while (bH < bT) {
        const bi = bQ[bH++];
        const bx = bi % bw;
        const by = (bi - bx) / bw;
        const nbrs = [
          bx > 0 ? bi - 1 : -1,
          bx < bw - 1 ? bi + 1 : -1,
          by > 0 ? bi - bw : -1,
          by < bh - 1 ? bi + bw : -1,
        ];
        for (let n = 0; n < 4; n++) {
          const nb = nbrs[n];
          if (nb < 0 || bVis[nb] === 1) continue;
          const nbx = nb % bw;
          const nby = (nb - nbx) / bw;
          if (regionMark[(minY + nby) * iw + (minX + nbx)] !== stamp) {
            bVis[nb] = 1;
            bQ[bT++] = nb;
          }
        }
      }
      for (let y = 1; y < bh - 1 && !hasInternalIsland; y++) {
        for (let x = 1; x < bw - 1; x++) {
          const bi = y * bw + x;
          const gp = (minY + y) * iw + (minX + x);
          if (regionMark[gp] !== stamp && bVis[bi] === 0) {
            const gi = gp * 4;
            const gluma = 0.299 * data[gi] + 0.587 * data[gi + 1] + 0.114 * data[gi + 2];
            if (gluma < 155) {
              hasInternalIsland = true;
              break;
            }
          }
        }
      }
    }
    if (hasInternalIsland) continue;

    // Verified flat, feature-free trapped paper pocket -> clear cleanly!
    for (let k = 0; k < qT; k++) {
      const vp = queue[k];
      bgMask[vp] = 1;
      data[vp * 4 + 3] = 0;
    }
  }
}

/**
 * Atomic Cluster-Level Calligraphy, Stray Debris & Detached Paper-Slab Pruner (v3).
 * Groups disconnected black/sepia ink strokes (within 18px) into complete calligraphy blocks
 * and prunes the ENTIRE cluster atomically so ZERO half-erased orphan characters survive.
 * Also prunes detached low-gradient flat paper slabs (e.g. shaded bottom-left corner blocks).
 */
export function findDetachedCalligraphyAndDebris(
  comps: CompMetaCV[],
  labels: Int32Array,
  gradMag: Uint8Array,
  largest: number,
  iw: number,
  ih: number,
  skipFrameDetection: boolean,
  preserveSmallSubjects: boolean,
): Set<number> {
  const discard = new Set<number>();
  if (skipFrameDetection || comps.length <= 1) return discard;

  // Build core subject set: largest + substantial figures + vivid colored motifs
  const coreThresh = Math.max(180, Math.floor(largest * 0.085));
  const colorCoreThresh = Math.max(120, Math.floor(largest * 0.032));
  const coreIds = new Set<number>();
  const cores: CompMetaCV[] = [];

  // Compute mean Sobel gradient per non-largest component to detect flat detached paper slabs
  const gradSumMap = new Map<number, number>();
  const gradCntMap = new Map<number, number>();
  for (const c of comps) {
    if (c.size < largest) {
      gradSumMap.set(c.id, 0);
      gradCntMap.set(c.id, 0);
    }
  }
  const total = iw * ih;
  for (let p = 0; p < total; p++) {
    const lbl = labels[p];
    if (lbl > 0 && gradSumMap.has(lbl)) {
      gradSumMap.set(lbl, (gradSumMap.get(lbl) ?? 0) + gradMag[p]);
      gradCntMap.set(lbl, (gradCntMap.get(lbl) ?? 0) + 1);
    }
  }

  for (const c of comps) {
    const avgSat = c.satSum / Math.max(1, c.size);
    const avgLuma = c.lumaSum / Math.max(1, c.size);
    const meanGrad = (gradSumMap.get(c.id) ?? 99) / Math.max(1, gradCntMap.get(c.id) ?? 1);
    const nearEdge =
      c.minX < iw * 0.16 || c.maxX > iw * 0.84 || c.minY < ih * 0.16 || c.maxY > ih * 0.84;

    // Never classify a flat neutral/tan edge paper slab or detached scanner strip as a core subject!
    const cw0 = c.maxX - c.minX + 1;
    const ch0 = c.maxY - c.minY + 1;
    const asp0 = cw0 / Math.max(1, ch0);
    const isFlatPaperSlab =
      c.size < largest &&
      c.size < largest * 0.24 &&
      nearEdge &&
      avgSat < 54 &&
      avgLuma > 106 &&
      meanGrad < 26 &&
      (avgSat < 36 || asp0 > 2.8 || asp0 < 0.36);
    if (isFlatPaperSlab) {
      discard.add(c.id);
      continue;
    }

    if (c.size >= coreThresh || (c.size >= colorCoreThresh && avgSat >= 30)) {
      coreIds.add(c.id);
      cores.push(c);
    }
  }
  if (cores.length === 0) return discard;

  const boxGap = (
    a: { minX: number; minY: number; maxX: number; maxY: number },
    b: { minX: number; minY: number; maxX: number; maxY: number },
  ): number => {
    const dx = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
    const dy = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
    return Math.hypot(dx, dy);
  };

  const distToCore = (box: { minX: number; minY: number; maxX: number; maxY: number }): number => {
    let best = 1e9;
    for (let k = 0; k < cores.length; k++) {
      const d = boxGap(box, cores[k]);
      if (d < best) best = d;
    }
    return best;
  };

  // Protect ONLY genuine solid bright moon disks (high fill >= 0.66, bright white/cream >= 185);
  // NEVER match 20x20 square hollow calligraphy characters as moon rings!
  const isMoonDisk = (c: CompMetaCV): boolean => {
    const cw = c.maxX - c.minX + 1;
    const ch = c.maxY - c.minY + 1;
    const asp = cw / Math.max(1, ch);
    const fill = c.size / Math.max(1, cw * ch);
    const avgLuma = c.lumaSum / Math.max(1, c.size);
    return (
      c.maxY < ih * 0.36 &&
      c.size >= 160 &&
      asp >= 0.78 &&
      asp <= 1.28 &&
      fill >= 0.66 &&
      avgLuma >= 185
    );
  };

  // First pass: obvious detached paper chips & tiny specks
  const inkCandidates: CompMetaCV[] = [];
  for (const c of comps) {
    if (coreIds.has(c.id) || discard.has(c.id)) continue;
    const avgSat = c.satSum / Math.max(1, c.size);
    const avgLuma = c.lumaSum / Math.max(1, c.size);
    const gap = distToCore(c);

    // Neutral paper scrap / scan margin chip separated from core
    if (c.size < largest * 0.06 && avgSat < 28 && avgLuma > 136 && gap >= 3 && !isMoonDisk(c)) {
      discard.add(c.id);
      continue;
    }
    if (preserveSmallSubjects || isMoonDisk(c)) continue;

    // Tiny distant dust specks (NEVER drop colorful sky motifs like birds, butterflies, kites, or frogs!)
    if (c.size < Math.max(58, largest * 0.009) && gap >= 6 && avgSat < 32) {
      discard.add(c.id);
      continue;
    }

    // Isolated tiny distant speck anywhere (even lightly tinted border crumbs / shredded text dots)
    if (c.size < 34 && gap >= 8 && avgSat < 40 && !isMoonDisk(c)) {
      discard.add(c.id);
      continue;
    }

    // Isolated stray monochrome ink/text character floating in sky/margin space
    // (protects colorful birds/suns/kites/ribbons and solid moon disks!)
    const cwC = c.maxX - c.minX + 1;
    const chC = c.maxY - c.minY + 1;
    const fillC = c.size / Math.max(1, cwC * chC);
    const inSkyOrSide = c.maxY < ih * 0.44 || c.minX > iw * 0.75 || c.maxX < iw * 0.25;
    const isSkyCloudOrBird = c.maxY < ih * 0.42 && cwC / Math.max(1, chC) >= 1.55 && fillC >= 0.36 && c.size >= 85;
    if (
      inSkyOrSide &&
      !isSkyCloudOrBird &&
      avgSat < 34 &&
      avgLuma < 210 &&
      fillC < 0.70 &&
      c.size < largest * 0.055 &&
      gap >= 4 &&
      !isMoonDisk(c)
    ) {
      discard.add(c.id);
      continue;
    }

    // Collect detached ink/beige-halo calligraphy components in the UPPER 65% for atomic clustering.
    // NEVER collect bottom-half colored chicks/frogs/grass (minY >= ih * 0.56)!
    if (c.minY < ih * 0.56 && avgSat < 42 && avgLuma < 200 && c.size < largest * 0.085) {
      inkCandidates.push(c);
    }
  }

  // Cluster nearby ink strokes (within 18px) into complete Calligraphy Text Blocks
  interface InkCluster {
    members: CompMetaCV[];
    size: number;
    satSum: number;
    lumaSum: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  }
  const clusters: InkCluster[] = inkCandidates.map((c) => ({
    members: [c],
    size: c.size,
    satSum: c.satSum,
    lumaSum: c.lumaSum,
    minX: c.minX,
    minY: c.minY,
    maxX: c.maxX,
    maxY: c.maxY,
  }));

  const clusterGap = Math.max(12, Math.round(Math.max(iw, ih) * 0.042));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        if (boxGap(clusters[i], clusters[j]) <= clusterGap) {
          const a = clusters[i];
          const b = clusters[j];
          a.members.push(...b.members);
          a.size += b.size;
          a.satSum += b.satSum;
          a.lumaSum += b.lumaSum;
          a.minX = Math.min(a.minX, b.minX);
          a.minY = Math.min(a.minY, b.minY);
          a.maxX = Math.max(a.maxX, b.maxX);
          a.maxY = Math.max(a.maxY, b.maxY);
          clusters.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  for (const cl of clusters) {
    const cw = cl.maxX - cl.minX + 1;
    const ch = cl.maxY - cl.minY + 1;
    const fillRatio = cl.size / Math.max(1, cw * ch);
    const avgSat = cl.satSum / Math.max(1, cl.size);
    const avgLuma = cl.lumaSum / Math.max(1, cl.size);
    const gap = distToCore(cl);

    // Every member of cl is ALREADY topologically 4-connected-disconnected from all core subjects!
    // Even if cl sits inside a concave sky bay of a horse/rooster/tiger bbox (boxGap===0), it is
    // floating detached calligraphy in the upper 62% of the image -> prune 100% atomically!
    const inUpperSky = cl.maxY < ih * 0.64;
    const inSideMargin = cl.maxX < iw * 0.34 || cl.minX > iw * 0.66;
    const safeAboveBottomSubjects = cl.minY < ih * 0.56;

    if (
      safeAboveBottomSubjects &&
      cl.size < largest * 0.16 &&
      avgSat < 50 &&
      avgLuma < 196 &&
      (inUpperSky || (gap >= 2 && (inSideMargin || fillRatio < 0.56)))
    ) {
      for (const m of cl.members) discard.add(m.id);
    }
  }

  return discard;
}

/**
 * Trims residual thin straight woodblock frame lines & corner L-brackets (thickness <= 6px)
 * still clinging along the outermost 5px rim of the trimmed foreground bounding box.
 */
export function stripResidualFrameStubs(
  data: Uint8ClampedArray,
  bgMask: Uint8Array,
  labels: Int32Array,
  iw: number,
  ih: number,
): number {
  let minX = iw;
  let maxX = -1;
  let minY = ih;
  let maxY = -1;
  for (let py = 0; py < ih; py++) {
    const row = py * iw;
    for (let px = 0; px < iw; px++) {
      if (bgMask[row + px] === 0 && data[(row + px) * 4 + 3] >= 80) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  if (bw < 28 || bh < 28) return 0;

  let removed = 0;
  const maxThick = 6;
  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= iw || y < 0 || y >= ih) return false;
    const p = y * iw + x;
    return bgMask[p] === 0 && data[p * 4 + 3] >= 80;
  };
  const isNeutralLinePx = (x: number, y: number): boolean => {
    const i = (y * iw + x) * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return sat < 42 && luma < 175;
  };

  // Top & bottom thin straight frame line stubs
  for (const isTop of [true, false]) {
    const y0 = isTop ? minY : maxY;
    const dir = isTop ? 1 : -1;
    let thinRun = 0;
    let maxThinRun = 0;
    const thinCols = new Uint8Array(iw);
    for (let x = minX; x <= maxX; x++) {
      let thick = 0;
      let neutralCnt = 0;
      while (thick <= maxThick + 1 && isOpaque(x, y0 + dir * thick)) {
        if (isNeutralLinePx(x, y0 + dir * thick)) neutralCnt++;
        thick++;
      }
      if (thick >= 1 && thick <= maxThick && neutralCnt >= thick * 0.65 && !isOpaque(x, y0 + dir * (thick + 1))) {
        thinCols[x] = thick;
        thinRun++;
        if (thinRun > maxThinRun) maxThinRun = thinRun;
      } else {
        thinRun = 0;
      }
    }
    if (maxThinRun >= bw * 0.18) {
      for (let x = minX; x <= maxX; x++) {
        const t = thinCols[x];
        if (t === 0) continue;
        for (let k = 0; k < t; k++) {
          const p = (y0 + dir * k) * iw + x;
          bgMask[p] = 1;
          labels[p] = 0;
          data[p * 4 + 3] = 0;
          removed++;
        }
      }
    }
  }

  // Left & right thin straight frame line stubs
  for (const isLeft of [true, false]) {
    const x0 = isLeft ? minX : maxX;
    const dir = isLeft ? 1 : -1;
    let thinRun = 0;
    let maxThinRun = 0;
    const thinRows = new Uint8Array(ih);
    for (let y = minY; y <= maxY; y++) {
      let thick = 0;
      let neutralCnt = 0;
      while (thick <= maxThick + 1 && isOpaque(x0 + dir * thick, y)) {
        if (isNeutralLinePx(x0 + dir * thick, y)) neutralCnt++;
        thick++;
      }
      if (thick >= 1 && thick <= maxThick && neutralCnt >= thick * 0.65 && !isOpaque(x0 + dir * (thick + 1), y)) {
        thinRows[y] = thick;
        thinRun++;
        if (thinRun > maxThinRun) maxThinRun = thinRun;
      } else {
        thinRun = 0;
      }
    }
    if (maxThinRun >= bh * 0.18) {
      for (let y = minY; y <= maxY; y++) {
        const t = thinRows[y];
        if (t === 0) continue;
        for (let k = 0; k < t; k++) {
          const p = y * iw + (x0 + dir * k);
          bgMask[p] = 1;
          labels[p] = 0;
          data[p * 4 + 3] = 0;
          removed++;
        }
      }
    }
  }

  return removed;
}

/**
 * Recovers accidental hollow interior cavities (e.g. full moon disk in dh_015, baby shoulder in dh_038/dh_195,
 * Dai Cat plaque in dh_033, buffalo body in dh_024/dh_056, red swirl in dh_182) that are completely enclosed
 * by foreground pixels with >= 60% dark woodblock ink rim!
 */
export function recoverDarkOutlinedCavities(
  data: Uint8ClampedArray,
  origBytes: Uint8ClampedArray,
  bgMask: Uint8Array,
  queue: Int32Array,
  iw: number,
  ih: number,
  maxAreaFrac = 0.065,
): void {
  const total = iw * ih;
  // First mark true exterior bgMask connected to the 4 image borders
  const extVis = new Uint8Array(total);
  let qH = 0;
  let qT = 0;
  const tryExt = (p: number) => {
    if (bgMask[p] === 1 && extVis[p] === 0) {
      extVis[p] = 1;
      queue[qT++] = p;
    }
  };
  for (let x = 0; x < iw; x++) {
    tryExt(x);
    tryExt((ih - 1) * iw + x);
  }
  for (let y = 1; y < ih - 1; y++) {
    tryExt(y * iw);
    tryExt(y * iw + iw - 1);
  }
  while (qH < qT) {
    const cur = queue[qH++];
    const px = cur % iw;
    const py = (cur - px) / iw;
    if (px > 0) tryExt(cur - 1);
    if (px < iw - 1) tryExt(cur + 1);
    if (py > 0) tryExt(cur - iw);
    if (py < ih - 1) tryExt(cur + iw);
  }

  // Now inspect every ENCLOSED bgMask cavity (bgMask===1 && extVis===0)
  const cavVis = new Uint8Array(total);
  const maxCavPx = Math.floor(total * maxAreaFrac);

  for (let p = 0; p < total; p++) {
    if (bgMask[p] !== 1 || extVis[p] === 1 || cavVis[p] === 1) continue;
    let cH = 0;
    let cT = 0;
    cavVis[p] = 1;
    queue[cT++] = p;

    let perimTotal = 0;
    let perimDarkInk = 0;

    while (cH < cT) {
      const cur = queue[cH++];
      const px = cur % iw;
      const py = (cur - px) / iw;
      const n4 = [
        px > 0 ? cur - 1 : -1,
        px < iw - 1 ? cur + 1 : -1,
        py > 0 ? cur - iw : -1,
        py < ih - 1 ? cur + iw : -1,
      ];
      for (let n = 0; n < 4; n++) {
        const np = n4[n];
        if (np < 0) continue;
        if (bgMask[np] === 1 && extVis[np] === 0) {
          if (cavVis[np] === 0) {
            cavVis[np] = 1;
            queue[cT++] = np;
          }
        } else if (bgMask[np] === 0) {
          perimTotal++;
          const ni = np * 4;
          const luma = 0.299 * data[ni] + 0.587 * data[ni + 1] + 0.114 * data[ni + 2];
          if (luma < 128) perimDarkInk++;
        }
      }
    }

    if (cT >= 16 && cT <= maxCavPx && perimTotal > 0 && perimDarkInk / perimTotal >= 0.58) {
      for (let k = 0; k < cT; k++) {
        const rp = queue[k];
        if (origBytes[rp * 4 + 3] >= 120) {
          bgMask[rp] = 0;
          const i = rp * 4;
          data[i] = origBytes[i];
          data[i + 1] = origBytes[i + 1];
          data[i + 2] = origBytes[i + 2];
          data[i + 3] = origBytes[i + 3];
        }
      }
    }
  }
}

/**
 * Cleans vertical wall/studio background strips between & around 4-panel scrolls on keepFullFrame plates
 * (e.g. dh_099 white wall, dh_188 dark brown wood wall, dh_108/dh_132/dh_147 grey scanner gutters).
 */
export function cleanMultiScrollGaps(
  bytes: Uint8ClampedArray,
  w: number,
  h: number,
  mode: 'white' | 'white-strong' | 'white-gutters' | 'dark' | 'gray',
): void {
  const isGapPx = (i: number): boolean => {
    if (bytes[i + 3] < 80) return true;
    const r = bytes[i];
    const g = bytes[i + 1];
    const b = bytes[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (mode === 'white') return luma > 195 && sat < 28;
    if (mode === 'white-strong') return luma > 106 && sat < 34;
    if (mode === 'white-gutters') return luma > 224 && sat < 18;
    if (mode === 'dark') return luma < 125 && r >= g - 4 && g >= b - 4 && sat < 58;
    // 'gray' studio backdrop
    return luma > 188 && sat < 18;
  };

  if (mode === 'gray' || mode === 'white-gutters') {
    // Strictly vertical-column gutter cleaner for 4-panel scans (e.g. dh_108, dh_132, dh_140, dh_147):
    // NEVER floods sideways into scroll interiors! Only clears pure outer/inter-panel vertical columns & top/bottom margin rows.
    const colFrac = mode === 'white-gutters' ? 0.76 : 0.86;
    for (let x = 0; x < w; x++) {
      let gapCnt = 0;
      for (let y = 0; y < h; y++) if (isGapPx((y * w + x) * 4)) gapCnt++;
      if (gapCnt >= h * colFrac) {
        for (let y = 0; y < h; y++) bytes[(y * w + x) * 4 + 3] = 0;
      }
    }
    for (let y = 0; y < Math.floor(h * 0.12); y++) {
      let gapCnt = 0;
      for (let x = 0; x < w; x++) if (isGapPx((y * w + x) * 4)) gapCnt++;
      if (gapCnt >= w * 0.72) {
        for (let x = 0; x < w; x++) bytes[(y * w + x) * 4 + 3] = 0;
      }
    }
    for (let y = h - 1; y >= Math.floor(h * 0.88); y--) {
      let gapCnt = 0;
      for (let x = 0; x < w; x++) if (isGapPx((y * w + x) * 4)) gapCnt++;
      if (gapCnt >= w * 0.72) {
        for (let x = 0; x < w; x++) bytes[(y * w + x) * 4 + 3] = 0;
      }
    }
    return;
  }

  // Flood-fill ONLY from top & bottom edges through gap columns so scroll interiors stay 100% untouched
  const total = w * h;
  const vis = new Uint8Array(total);
  const q = new Int32Array(total);
  let qH = 0;
  let qT = 0;
  const trySeed = (p: number) => {
    if (vis[p] === 0 && isGapPx(p * 4)) {
      vis[p] = 1;
      q[qT++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(y * w);
    trySeed(y * w + w - 1);
  }
  if (mode === 'white-strong') {
    // Seed narrow tilted inter-panel white gaps along top & bottom 8% bands without entering bright scroll paper
    const bandY = Math.max(4, Math.floor(h * 0.08));
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < bandY; y++) {
        const p = y * w + x;
        const i = p * 4;
        const l = 0.299 * bytes[i] + 0.587 * bytes[i + 1] + 0.114 * bytes[i + 2];
        const s = Math.max(bytes[i], bytes[i + 1], bytes[i + 2]) - Math.min(bytes[i], bytes[i + 1], bytes[i + 2]);
        if (l > 165 && s < 24) trySeed(p);
      }
      for (let y = h - bandY; y < h; y++) {
        const p = y * w + x;
        const i = p * 4;
        const l = 0.299 * bytes[i] + 0.587 * bytes[i + 1] + 0.114 * bytes[i + 2];
        const s = Math.max(bytes[i], bytes[i + 1], bytes[i + 2]) - Math.min(bytes[i], bytes[i + 1], bytes[i + 2]);
        if (l > 165 && s < 24) trySeed(p);
      }
    }
  }
  while (qH < qT) {
    const cur = q[qH++];
    bytes[cur * 4 + 3] = 0;
    const px = cur % w;
    const py = (cur - px) / w;
    if (px > 0) trySeed(cur - 1);
    if (px < w - 1) trySeed(cur + 1);
    if (py > 0) trySeed(cur - w);
    if (py < h - 1) trySeed(cur + w);
  }
  if (mode === 'white-strong') {
    // Strip 1px bright white glare fringe directly bordering cleared inter-panel gaps
    const kill: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (bytes[p * 4 + 3] === 0) continue;
        if (
          bytes[(p - 1) * 4 + 3] === 0 ||
          bytes[(p + 1) * 4 + 3] === 0 ||
          bytes[(p - w) * 4 + 3] === 0 ||
          bytes[(p + w) * 4 + 3] === 0
        ) {
          const i = p * 4;
          const l = 0.299 * bytes[i] + 0.587 * bytes[i + 1] + 0.114 * bytes[i + 2];
          const s = Math.max(bytes[i], bytes[i + 1], bytes[i + 2]) - Math.min(bytes[i], bytes[i + 1], bytes[i + 2]);
          if (l > 145 && s < 32) kill.push(p);
        }
      }
    }
    for (let k = 0; k < kill.length; k++) bytes[kill[k] * 4 + 3] = 0;
  }
}

/**
 * Morphological Silhouette Closure Recovery: `erode(fillHoles(dilate(fgMask, R)), R)`.
 * Restores unpainted white subject interiors (e.g. white pigs dh_078/dh_127/dh_190 and cropped faces dh_197/dh_048)
 * enclosed by broken woodblock ink outlines WITHOUT bloating the sharp outer silhouette boundary!
 * Uses O(iw * ih) separable prefix-sum box dilate/erode.
 */
export function recoverSilhouetteInteriors(
  data: Uint8ClampedArray,
  origBytes: Uint8ClampedArray,
  bgMask: Uint8Array,
  _queue: Int32Array,
  iw: number,
  ih: number,
  radius: number,
): void {
  if (radius < 2) return;
  // Pad by (radius + 2) zeros on all 4 sides so subjects near the canvas edge never collide
  // with the image border during dilation (prevents trapping exterior sky/paper above pigs/heads!).
  const pad = radius + 2;
  const pw = iw + pad * 2;
  const ph = ih + pad * 2;
  const pTotal = pw * ph;
  const fg = new Uint8Array(pTotal);
  for (let y = 0; y < ih; y++) {
    const srcRow = y * iw;
    const dstRow = (y + pad) * pw + pad;
    for (let x = 0; x < iw; x++) {
      const sp = srcRow + x;
      if (bgMask[sp] === 0 && data[sp * 4 + 3] >= 80) fg[dstRow + x] = 1;
    }
  }

  // Separable O(N) horizontal + vertical box dilation of radius R on padded grid
  const dilH = new Uint8Array(pTotal);
  for (let y = 0; y < ph; y++) {
    const row = y * pw;
    let acc = 0;
    for (let x = 0; x < Math.min(pw, radius + 1); x++) acc += fg[row + x];
    for (let x = 0; x < pw; x++) {
      if (acc > 0) dilH[row + x] = 1;
      const addX = x + radius + 1;
      const remX = x - radius;
      if (addX < pw) acc += fg[row + addX];
      if (remX >= 0) acc -= fg[row + remX];
    }
  }
  const dil = new Uint8Array(pTotal);
  for (let x = 0; x < pw; x++) {
    let acc = 0;
    for (let y = 0; y < Math.min(ph, radius + 1); y++) acc += dilH[y * pw + x];
    for (let y = 0; y < ph; y++) {
      if (acc > 0) dil[y * pw + x] = 1;
      const addY = y + radius + 1;
      const remY = y - radius;
      if (addY < ph) acc += dilH[addY * pw + x];
      if (remY >= 0) acc -= dilH[remY * pw + x];
    }
  }

  // Flood-fill true exterior background on !dil from padded outer ring (guaranteed 0 around perimeter)
  const ext = new Uint8Array(pTotal);
  const pQueue = new Int32Array(pTotal);
  let qH = 0;
  let qT = 0;
  const tryExt = (p: number) => {
    if (dil[p] === 0 && ext[p] === 0) {
      ext[p] = 1;
      pQueue[qT++] = p;
    }
  };
  for (let x = 0; x < pw; x++) {
    tryExt(x);
    tryExt((ph - 1) * pw + x);
  }
  for (let y = 1; y < ph - 1; y++) {
    tryExt(y * pw);
    tryExt(y * pw + pw - 1);
  }
  while (qH < qT) {
    const cur = pQueue[qH++];
    const px = cur % pw;
    const py = (cur - px) / pw;
    if (px > 0) tryExt(cur - 1);
    if (px < pw - 1) tryExt(cur + 1);
    if (py > 0) tryExt(cur - pw);
    if (py < ph - 1) tryExt(cur + pw);
  }

  // Filled closed mask = !ext; erode by radius R so outer silhouette returns EXACTLY to original outline
  const filled = new Uint8Array(pTotal);
  for (let p = 0; p < pTotal; p++) filled[p] = ext[p] === 0 ? 1 : 0;

  const zeroH = new Uint8Array(pTotal);
  for (let y = 0; y < ph; y++) {
    const row = y * pw;
    let zeros = 0;
    for (let x = 0; x < Math.min(pw, radius + 1); x++) if (filled[row + x] === 0) zeros++;
    for (let x = 0; x < pw; x++) {
      if (zeros === 0) zeroH[row + x] = 1;
      const addX = x + radius + 1;
      const remX = x - radius;
      if (addX < pw && filled[row + addX] === 0) zeros++;
      if (remX >= 0 && filled[row + remX] === 0) zeros--;
    }
  }
  const closed = new Uint8Array(pTotal);
  for (let x = 0; x < pw; x++) {
    let zeros = 0;
    for (let y = 0; y < Math.min(ph, radius + 1); y++) if (zeroH[y * pw + x] === 0) zeros++;
    for (let y = 0; y < ph; y++) {
      if (zeros === 0) closed[y * pw + x] = 1;
      const addY = y + radius + 1;
      const remY = y - radius;
      if (addY < ph && zeroH[addY * pw + x] === 0) zeros++;
      if (remY >= 0 && zeroH[remY * pw + x] === 0) zeros--;
    }
  }

  // Restore original foreground pixels inside the morphologically closed interior!
  for (let y = 0; y < ih; y++) {
    const srcRow = y * iw;
    const cRow = (y + pad) * pw + pad;
    for (let x = 0; x < iw; x++) {
      const sp = srcRow + x;
      if (closed[cRow + x] === 1 && bgMask[sp] === 1 && origBytes[sp * 4 + 3] >= 120) {
        bgMask[sp] = 0;
        const i = sp * 4;
        data[i] = origBytes[i];
        data[i + 1] = origBytes[i + 1];
        data[i + 2] = origBytes[i + 2];
        data[i + 3] = origBytes[i + 3];
      }
    }
  }
}

/**
 * True Rectangular Woodblock Frame-Box Detector & Eraser (v4 - ZERO comb-shredding!).
 * Scans outer 28% margins on all 4 sides for straight dark/muted frame lines (thickness <= 9px,
 * run >= 44% of span) AND verifies >= 72% blank paper/transparent purity in the outer margin band
 * outside the candidate line. Because genuine interior art (hen feathers, pig backs, serpent coils)
 * NEVER has 72%+ blank margin outside it, this erases 100% of rectangular woodblock border frames
 * at any margin depth (0..28%) with mathematically ZERO comb-shredding of artwork!
 */
export function detectAndEraseWoodblockFrameBox(
  origBytes: Uint8ClampedArray,
  borderErasedMask: Uint8Array,
  bgPalette: RgbColor[],
  iw: number,
  ih: number,
  outerLuma: number,
): void {
  const isBgPaper = (px: number, py: number): boolean => {
    if (px < 0 || px >= iw || py < 0 || py >= ih) return true;
    const p = py * iw + px;
    if (borderErasedMask[p] === 1) return true;
    const i = p * 4;
    if (origBytes[i + 3] < 140) return true;
    const r = origBytes[i];
    const g = origBytes[i + 1];
    const b = origBytes[i + 2];
    for (let k = 0; k < Math.min(6, bgPalette.length); k++) {
      const ref = bgPalette[k];
      if (Math.hypot(r - ref.r, g - ref.g, b - ref.b) <= 56) return true;
    }
    return false;
  };

  const isFrameStroke = (px: number, py: number, allowColored = false): boolean => {
    if (px < 0 || px >= iw || py < 0 || py >= ih) return false;
    const i = (py * iw + px) * 4;
    if (origBytes[i + 3] < 140) return false;
    const r = origBytes[i];
    const g = origBytes[i + 1];
    const b = origBytes[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if ((luma < 130 && sat < 62) || (sat < 26 && luma < outerLuma - 22 && luma < 178)) {
      return true;
    }
    if (allowColored && luma < 158 && Math.abs(luma - outerLuma) > 26) {
      return true;
    }
    return false;
  };

  // Precompute per-row and per-col blank-paper fraction for O(1) outer-margin purity verification
  const rowPaperFrac = new Float32Array(ih);
  const colPaperFrac = new Float32Array(iw);
  for (let y = 0; y < ih; y++) {
    let cnt = 0;
    for (let x = 0; x < iw; x++) if (isBgPaper(x, y)) cnt++;
    rowPaperFrac[y] = cnt / iw;
  }
  for (let x = 0; x < iw; x++) {
    let cnt = 0;
    for (let y = 0; y < ih; y++) if (isBgPaper(x, y)) cnt++;
    colPaperFrac[x] = cnt / ih;
  }

  const maxThick = Math.max(8, Math.min(24, Math.round(Math.min(iw, ih) * 0.065)));
  const mY = Math.floor(ih * 0.28);
  const mX = Math.floor(iw * 0.28);
  const outerRimY = Math.floor(ih * 0.09);
  const outerRimX = Math.floor(iw * 0.09);

  let foundTop = -1;
  let foundBot = -1;
  let foundLeft = -1;
  let foundRight = -1;

  const outerRowBandIsPure = (y: number, isTop: boolean): boolean => {
    const start = isTop ? 0 : y + 3;
    const end = isTop ? y - 3 : ih - 1;
    if (end < start) return true;
    let sum = 0;
    let rows = 0;
    for (let ry = start; ry <= end; ry++) {
      sum += rowPaperFrac[ry];
      rows++;
    }
    return rows === 0 || sum / rows >= 0.72;
  };

  const outerColBandIsPure = (x: number, isLeft: boolean): boolean => {
    const start = isLeft ? 0 : x + 3;
    const end = isLeft ? x - 3 : iw - 1;
    if (end < start) return true;
    let sum = 0;
    let cols = 0;
    for (let rx = start; rx <= end; rx++) {
      sum += colPaperFrac[rx];
      cols++;
    }
    return cols === 0 || sum / cols >= 0.72;
  };

  const scanRow = (y: number, isTop: boolean, allowColored: boolean): boolean => {
    if (!outerRowBandIsPure(y, isTop)) return false;
    let run = 0;
    let maxRun = 0;
    let totalHits = 0;
    for (let x = 0; x < iw; x++) {
      if (
        isFrameStroke(x, y, allowColored) ||
        isFrameStroke(x, y - 1, allowColored) ||
        isFrameStroke(x, y + 1, allowColored)
      ) {
        run++;
        totalHits++;
        if (run > maxRun) maxRun = run;
      } else {
        run = 0;
      }
    }
    const minRun = (isTop ? y : ih - 1 - y) < Math.floor(ih * 0.06) ? 0.30 : 0.42;
    if (maxRun < iw * minRun && totalHits < iw * (minRun + 0.16)) return false;

    let erased = 0;
    for (let x = 0; x < iw; x++) {
      if (!isFrameStroke(x, y, allowColored)) continue;
      let up = 0;
      let dn = 0;
      while (up <= maxThick + 2 && y - up >= 0 && isFrameStroke(x, y - up, allowColored)) up++;
      while (dn <= maxThick + 2 && y + dn < ih && isFrameStroke(x, y + dn, allowColored)) dn++;
      if (up + dn - 1 <= maxThick) {
        borderErasedMask[y * iw + x] = 1;
        erased++;
      }
    }
    return erased >= iw * 0.25;
  };

  const scanCol = (x: number, isLeft: boolean, allowColored: boolean): boolean => {
    if (!outerColBandIsPure(x, isLeft)) return false;
    let run = 0;
    let maxRun = 0;
    let totalHits = 0;
    for (let y = 0; y < ih; y++) {
      if (
        isFrameStroke(x, y, allowColored) ||
        isFrameStroke(x - 1, y, allowColored) ||
        isFrameStroke(x + 1, y, allowColored)
      ) {
        run++;
        totalHits++;
        if (run > maxRun) maxRun = run;
      } else {
        run = 0;
      }
    }
    const minRun = (isLeft ? x : iw - 1 - x) < Math.floor(iw * 0.06) ? 0.30 : 0.42;
    if (maxRun < ih * minRun && totalHits < ih * (minRun + 0.16)) return false;

    let erased = 0;
    for (let y = 0; y < ih; y++) {
      if (!isFrameStroke(x, y, allowColored)) continue;
      let lt = 0;
      let rt = 0;
      while (lt <= maxThick + 2 && x - lt >= 0 && isFrameStroke(x - lt, y, allowColored)) lt++;
      while (rt <= maxThick + 2 && x + rt < iw && isFrameStroke(x + rt, y, allowColored)) rt++;
      if (lt + rt - 1 <= maxThick) {
        borderErasedMask[y * iw + x] = 1;
        erased++;
      }
    }
    return erased >= ih * 0.25;
  };

  for (let d = 0; d < mY; d++) {
    const colOk = d < outerRimY;
    if (scanRow(d, true, colOk)) foundTop = Math.max(foundTop, d);
    if (scanRow(ih - 1 - d, false, colOk)) foundBot = foundBot < 0 ? ih - 1 - d : Math.min(foundBot, ih - 1 - d);
  }
  for (let d = 0; d < mX; d++) {
    const colOk = d < outerRimX;
    if (scanCol(d, true, colOk)) foundLeft = Math.max(foundLeft, d);
    if (scanCol(iw - 1 - d, false, colOk)) foundRight = foundRight < 0 ? iw - 1 - d : Math.min(foundRight, iw - 1 - d);
  }

  // If a confirmed outer frame side was found, also erase thin 1-3px corner joiners and stray pixels
  // right outside the confirmed outer border line (wipes broken corner L-brackets cleanly!).
  if (foundTop >= 0) {
    for (let y = 0; y <= Math.min(ih - 1, foundTop + 1); y++) {
      for (let x = 0; x < iw; x++) {
        if (y < foundTop - 2 && isFrameStroke(x, y, true)) borderErasedMask[y * iw + x] = 1;
      }
    }
  }
  if (foundBot >= 0) {
    for (let y = Math.max(0, foundBot - 1); y < ih; y++) {
      for (let x = 0; x < iw; x++) {
        if (y > foundBot + 2 && isFrameStroke(x, y, true)) borderErasedMask[y * iw + x] = 1;
      }
    }
  }
  if (foundLeft >= 0) {
    for (let x = 0; x <= Math.min(iw - 1, foundLeft + 1); x++) {
      for (let y = 0; y < ih; y++) {
        if (x < foundLeft - 2 && isFrameStroke(x, y, true)) borderErasedMask[y * iw + x] = 1;
      }
    }
  }
  if (foundRight >= 0) {
    for (let x = Math.max(0, foundRight - 1); x < iw; x++) {
      for (let y = 0; y < ih; y++) {
        if (x > foundRight + 2 && isFrameStroke(x, y, true)) borderErasedMask[y * iw + x] = 1;
      }
    }
  }
}

/**
 * Localized non-destructive translucent mauve/purple stock watermark cleaner (e.g. "villages.vn" on dh_092, dh_127).
 * Replaces ONLY translucent purple-tinted text pixels inside the target rect with the median of clean 7x7 neighbors.
 */
export function cleanTranslucentWatermark(
  bytes: Uint8ClampedArray,
  w: number,
  h: number,
  rect: { x: number; y: number; w: number; h: number },
  strong = false,
  extraStrong = false,
): void {
  const pad = extraStrong ? 7 : strong ? 6 : 3;
  const x0 = Math.max(pad, Math.floor(rect.x * w));
  const y0 = Math.max(pad, Math.floor(rect.y * h));
  const x1 = Math.min(w - pad - 1, Math.ceil((rect.x + rect.w) * w));
  const y1 = Math.min(h - pad - 1, Math.ceil((rect.y + rect.h) * h));

  const isWmPx = (r: number, g: number, b: number): boolean => {
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (!strong && !extraStrong) {
      // Translucent mauve/purple/greyish-pink stock watermark text tint ("villages.vn")
      return luma > 88 && luma < 232 && sat >= 6 && sat < 82 && r - g >= 5 && b - g >= 1 && r >= b - 10;
    }
    if (extraStrong) {
      // Extra-strong mode for faint grey-lavender stock watermark residue (e.g. dh_127):
      // Strictly protects black woodblock ink (luma < 78), vivid greens (g > r + 7), and vivid yellows (r - b > 34)
      if (luma < 78 || luma > 238 || sat >= 66) return false;
      if (g > r + 7 || r - b > 34) return false;
      return (r - g >= 2 && b >= g - 3) || (r - g >= 4 && b >= g - 6 && r - b <= 26);
    }
    // Strong mode: catches mauve, lavender, violet-grey, and dusty-rose alpha-blended watermark strokes
    // while strictly protecting dark black woodblock outlines (luma < 74) and vivid greens/yellows/reds.
    if (luma < 74 || luma > 238 || sat >= 74) return false;
    const isLavender = r - g >= 3 && b - g >= 1;
    const isDustyMauve = r - g >= 5 && b >= g - 6 && r - b <= 26 && sat >= 5;
    return isLavender || isDustyMauve;
  };

  if (!strong && !extraStrong) {
    const src = new Uint8ClampedArray(bytes);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const i = (py * w + px) * 4;
        if (src[i + 3] < 160) continue;
        if (!isWmPx(src[i], src[i + 1], src[i + 2])) continue;
        const rs: number[] = [];
        const gs: number[] = [];
        const bs: number[] = [];
        for (let dy = -4; dy <= 4; dy++) {
          const nr = (py + dy) * w;
          for (let dx = -4; dx <= 4; dx++) {
            const ni = (nr + px + dx) * 4;
            if (src[ni + 3] < 160) continue;
            const rr = src[ni];
            const gg = src[ni + 1];
            const bb = src[ni + 2];
            if (!isWmPx(rr, gg, bb)) {
              rs.push(rr);
              gs.push(gg);
              bs.push(bb);
            }
          }
        }
        if (rs.length >= 6) {
          rs.sort((a, b) => a - b);
          gs.sort((a, b) => a - b);
          bs.sort((a, b) => a - b);
          const m = Math.floor(rs.length / 2);
          bytes[i] = rs[m];
          bytes[i + 1] = gs[m];
          bytes[i + 2] = bs[m];
        }
      }
    }
    return;
  }

  // Strong 2-pass (or 3-pass extraStrong) masked median inpaint with 1px dilation around detected watermark strokes
  const passes = extraStrong ? 3 : 2;
  for (let pass = 0; pass < passes; pass++) {
    const src = new Uint8ClampedArray(bytes);
    const rw = x1 - x0 + 1;
    const rh = y1 - y0 + 1;
    if (rw <= 2 || rh <= 2) return;
    const rawMask = new Uint8Array(rw * rh);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const i = (py * w + px) * 4;
        if (src[i + 3] >= 160 && isWmPx(src[i], src[i + 1], src[i + 2])) {
          rawMask[(py - y0) * rw + (px - x0)] = 1;
        }
      }
    }
    const mask = new Uint8Array(rawMask);
    for (let ry = 1; ry < rh - 1; ry++) {
      for (let rx = 1; rx < rw - 1; rx++) {
        const mp = ry * rw + rx;
        if (rawMask[mp] === 1) continue;
        if (
          rawMask[mp - 1] === 1 ||
          rawMask[mp + 1] === 1 ||
          rawMask[mp - rw] === 1 ||
          rawMask[mp + rw] === 1
        ) {
          const i = ((y0 + ry) * w + (x0 + rx)) * 4;
          const luma = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
          if (luma >= 82) mask[mp] = 1;
        }
      }
    }

    const rad = pass === 0 ? 5 : 6;
    for (let ry = 0; ry < rh; ry++) {
      const py = y0 + ry;
      for (let rx = 0; rx < rw; rx++) {
        if (mask[ry * rw + rx] === 0) continue;
        const px = x0 + rx;
        const i = (py * w + px) * 4;
        const rs: number[] = [];
        const gs: number[] = [];
        const bs: number[] = [];
        for (let dy = -rad; dy <= rad; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= h) continue;
          const nry = ny - y0;
          for (let dx = -rad; dx <= rad; dx++) {
            const nx = px + dx;
            if (nx < 0 || nx >= w) continue;
            const nrx = nx - x0;
            if (nrx >= 0 && nrx < rw && nry >= 0 && nry < rh && mask[nry * rw + nrx] === 1) {
              continue;
            }
            const ni = (ny * w + nx) * 4;
            if (src[ni + 3] < 160) continue;
            const rr = src[ni];
            const gg = src[ni + 1];
            const bb = src[ni + 2];
            if (!isWmPx(rr, gg, bb)) {
              rs.push(rr);
              gs.push(gg);
              bs.push(bb);
            }
          }
        }
        if (rs.length >= 6) {
          rs.sort((a, b) => a - b);
          gs.sort((a, b) => a - b);
          bs.sort((a, b) => a - b);
          const m = Math.floor(rs.length / 2);
          bytes[i] = rs[m];
          bytes[i + 1] = gs[m];
          bytes[i + 2] = bs[m];
        }
      }
    }
  }
}

/**
 * Opt-in white-overlay translucent watermark cleaner (e.g. faint white "...llages" overlay on dark green
 * piglet & leaf in dh_127) where alpha-blended white text desaturates & brightens dark pigments.
 */
export function cleanWhiteOverlayWatermark(
  bytes: Uint8ClampedArray,
  w: number,
  h: number,
  rect: { x: number; y: number; w: number; h: number },
): void {
  const pad = 7;
  const x0 = Math.max(pad, Math.floor(rect.x * w));
  const y0 = Math.max(pad, Math.floor(rect.y * h));
  const x1 = Math.min(w - pad - 1, Math.ceil((rect.x + rect.w) * w));
  const y1 = Math.min(h - pad - 1, Math.ceil((rect.y + rect.h) * h));
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;
  if (rw <= 2 || rh <= 2) return;

  // 2-pass local-percentile bright-text top-hat detector + tight 4px clean-neighbor median inpaint.
  // Detects translucent white/light-grey stock watermark letters ("villages.vn" / "images") over dark green/brown
  // pigments without blurring crisp woodblock ink lines (luma < 86).
  for (let pass = 0; pass < 2; pass++) {
    const src = new Uint8ClampedArray(bytes);
    const mask = new Uint8Array(rw * rh);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const i = (py * w + px) * 4;
        if (src[i + 3] < 160) continue;
        const r = src[i];
        const g = src[i + 1];
        const b = src[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        // Protect dark carved ink outlines and vivid yellow/red pigments
        if (luma < 90 || sat > 48 || r - b > 34 || r - g > 28) continue;

        // Sample 11x11 neighborhood (stride 2) to measure local 25th-percentile background pigment luma
        const lumas: number[] = [];
        for (let dy = -5; dy <= 5; dy += 2) {
          const ny = py + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -5; dx <= 5; dx += 2) {
            const nx = px + dx;
            if (nx < 0 || nx >= w) continue;
            const ni = (ny * w + nx) * 4;
            if (src[ni + 3] < 160) continue;
            const nl = 0.299 * src[ni] + 0.587 * src[ni + 1] + 0.114 * src[ni + 2];
            if (nl >= 60) lumas.push(nl);
          }
        }
        if (lumas.length < 8) continue;
        lumas.sort((a, b) => a - b);
        const refLuma = lumas[Math.floor(lumas.length * 0.28)];
        if ((luma - refLuma >= 16 && sat < 44) || (luma > 132 && sat < 26)) {
          mask[(py - y0) * rw + (px - x0)] = 1;
        }
      }
    }

    const rad = pass === 0 ? 4 : 5;
    for (let ry = 0; ry < rh; ry++) {
      const py = y0 + ry;
      for (let rx = 0; rx < rw; rx++) {
        if (mask[ry * rw + rx] === 0) continue;
        const px = x0 + rx;
        const i = (py * w + px) * 4;
        const rs: number[] = [];
        const gs: number[] = [];
        const bs: number[] = [];
        for (let dy = -rad; dy <= rad; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= h) continue;
          const nry = ny - y0;
          for (let dx = -rad; dx <= rad; dx++) {
            const nx = px + dx;
            if (nx < 0 || nx >= w) continue;
            const nrx = nx - x0;
            if (nrx >= 0 && nrx < rw && nry >= 0 && nry < rh && mask[nry * rw + nrx] === 1) {
              continue;
            }
            const ni = (ny * w + nx) * 4;
            if (src[ni + 3] < 160) continue;
            const rr = src[ni];
            const gg = src[ni + 1];
            const bb = src[ni + 2];
            const nl = 0.299 * rr + 0.587 * gg + 0.114 * bb;
            if (nl >= 62) {
              rs.push(rr);
              gs.push(gg);
              bs.push(bb);
            }
          }
        }
        if (rs.length >= 6) {
          rs.sort((a, b) => a - b);
          gs.sort((a, b) => a - b);
          bs.sort((a, b) => a - b);
          const m = Math.floor(rs.length * 0.42);
          bytes[i] = rs[m];
          bytes[i + 1] = gs[m];
          bytes[i + 2] = bs[m];
        }
      }
    }
  }
}

/**
 * Targeted opt-in CIE-Lab BFS from normalized seed coordinates to surgically peel stubborn
 * trapped pockets or shaded corner slabs without ever risking regression on other artworks.
 * Strictly stopped by `inkBarrier` and dark woodblock outlines.
 */
export function floodSeedBgPoints(
  data: Uint8ClampedArray,
  bgMask: Uint8Array,
  inkBarrier: Uint8Array,
  queue: Int32Array,
  iw: number,
  ih: number,
  workW: number,
  workH: number,
  boxL: number,
  boxT: number,
  seeds: { x: number; y: number; tol?: number; ignoreBarrier?: boolean }[],
  inkGuardLuma: number,
  paperIsCoolPink: boolean,
  protectMask?: Uint8Array | null,
): RgbColor[] {
  const sampledColors: RgbColor[] = [];
  const total = iw * ih;
  const localVis = new Uint8Array(total);

  for (const s of seeds) {
    const sx = Math.max(0, Math.min(iw - 1, Math.round(s.x * workW) - boxL));
    const sy = Math.max(0, Math.min(ih - 1, Math.round(s.y * workH) - boxT));
    const ignoreBarrier = Boolean(s.ignoreBarrier);

    // Sample 5x5 local median non-barrier opaque RGB around (sx, sy)
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (let dy = -2; dy <= 2; dy++) {
      const ny = sy + dy;
      if (ny < 0 || ny >= ih) continue;
      for (let dx = -2; dx <= 2; dx++) {
        const nx = sx + dx;
        if (nx < 0 || nx >= iw) continue;
        const np = ny * iw + nx;
        if (bgMask[np] === 1 || (protectMask && protectMask[np] === 1)) continue;
        if (!ignoreBarrier && inkBarrier[np] === 1) continue;
        const ni = np * 4;
        if (data[ni + 3] < 120) continue;
        const luma = 0.299 * data[ni] + 0.587 * data[ni + 1] + 0.114 * data[ni + 2];
        if (ignoreBarrier && luma < inkGuardLuma) continue;
        rs.push(data[ni]);
        gs.push(data[ni + 1]);
        bs.push(data[ni + 2]);
      }
    }
    if (rs.length === 0) continue;
    rs.sort((a, b) => a - b);
    gs.sort((a, b) => a - b);
    bs.sort((a, b) => a - b);
    const mid = Math.floor(rs.length / 2);
    const sr = rs[mid];
    const sg = gs[mid];
    const sb = bs[mid];
    const seedLab = rgbToLab(sr, sg, sb);
    const seedSat = Math.max(sr, sg, sb) - Math.min(sr, sg, sb);
    const seedIsPink = sr > 195 && sr - sg >= 9 && sb >= sg - 4;
    const isVividSeed = seedSat > 64;
    const maxDE = s.tol ?? (isVividSeed ? 36 : 26);
    const maxDC = maxDE * (isVividSeed ? 0.88 : 0.78);
    sampledColors.push({ r: sr, g: sg, b: sb });

    const matchesSeed = (p: number): boolean => {
      if (bgMask[p] === 1 || (protectMask && protectMask[p] === 1)) return false;
      if (!ignoreBarrier && inkBarrier[p] === 1) return false;
      const i = p * 4;
      if (data[i + 3] < 80) return true;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (luma < (isVividSeed ? 78 : inkGuardLuma) && sat < 65) return false;
      if (ignoreBarrier && !isVividSeed && sat > Math.max(36, seedSat + 22)) return false;
      if (!paperIsCoolPink && !seedIsPink && r > 195 && r - g >= 9 && b >= g - 4) return false;
      if (isVividSeed && luma > 205 && sat < 36) return false;
      const pxLab = rgbToLab(r, g, b);
      return labDeltaE(pxLab, seedLab) <= maxDE && labChromaDiff(pxLab, seedLab) <= maxDC;
    };

    localVis.fill(0);
    let qH = 0;
    let qT = 0;
    for (let dy = -2; dy <= 2; dy++) {
      const ny = sy + dy;
      if (ny < 0 || ny >= ih) continue;
      for (let dx = -2; dx <= 2; dx++) {
        const nx = sx + dx;
        if (nx < 0 || nx >= iw) continue;
        const np = ny * iw + nx;
        if (localVis[np] === 0 && matchesSeed(np)) {
          localVis[np] = 1;
          bgMask[np] = 1;
          queue[qT++] = np;
        }
      }
    }

    while (qH < qT) {
      const cur = queue[qH++];
      data[cur * 4 + 3] = 0;
      const px = cur % iw;
      const py = (cur - px) / iw;
      if (px > 0 && localVis[cur - 1] === 0 && matchesSeed(cur - 1)) {
        localVis[cur - 1] = 1;
        bgMask[cur - 1] = 1;
        queue[qT++] = cur - 1;
      }
      if (px < iw - 1 && localVis[cur + 1] === 0 && matchesSeed(cur + 1)) {
        localVis[cur + 1] = 1;
        bgMask[cur + 1] = 1;
        queue[qT++] = cur + 1;
      }
      if (py > 0 && localVis[cur - iw] === 0 && matchesSeed(cur - iw)) {
        localVis[cur - iw] = 1;
        bgMask[cur - iw] = 1;
        queue[qT++] = cur - iw;
      }
      if (py < ih - 1 && localVis[cur + iw] === 0 && matchesSeed(cur + iw)) {
        localVis[cur + iw] = 1;
        bgMask[cur + iw] = 1;
        queue[qT++] = cur + iw;
      }
    }
  }
  return sampledColors;
}

/**
 * Opt-in 1px pale/background halo perimeter erosion (for scans with heavy blurry paper fringes
 * like dh_128, dh_184). Never removes dark ink outlines (luma < 115).
 */
export function erodePaleHaloEdges(
  data: Uint8ClampedArray,
  bgMask: Uint8Array,
  labels: Int32Array,
  bgPalette: RgbColor[],
  iw: number,
  ih: number,
): number {
  const paletteLabs = bgPalette.map((c) => rgbToLab(c.r, c.g, c.b));
  const kill: number[] = [];
  for (let py = 1; py < ih - 1; py++) {
    const row = py * iw;
    for (let px = 1; px < iw - 1; px++) {
      const p = row + px;
      if (bgMask[p] === 1 || data[p * 4 + 3] < 20) continue;
      if (
        bgMask[p - 1] === 1 ||
        bgMask[p + 1] === 1 ||
        bgMask[p - iw] === 1 ||
        bgMask[p + iw] === 1
      ) {
        const i = p * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (luma < 118) continue;
        const pxLab = rgbToLab(r, g, b);
        let minDE = 999;
        for (let k = 0; k < paletteLabs.length; k++) {
          const d = labDeltaE(pxLab, paletteLabs[k]);
          if (d < minDE) minDE = d;
        }
        if (minDE < 34 || (luma > 186 && sat < 26)) {
          kill.push(p);
        }
      }
    }
  }
  for (let k = 0; k < kill.length; k++) {
    const p = kill[k];
    bgMask[p] = 1;
    labels[p] = 0;
    data[p * 4 + 3] = 0;
  }
  return kill.length;
}

/**
 * Color-decontaminated anti-fringe edge despill (2-pass halo cleanup).
 * Pulls 1-2px perimeter pixels bordering removed background paper away from the paper hue
 * toward their opaque deep-interior foreground neighbors, eliminating white/yellow/orange halos.
 */
export function defringeCutoutEdges(
  data: Uint8ClampedArray,
  bgMask: Uint8Array,
  bgPalette: RgbColor[],
  iw: number,
  ih: number,
): void {
  const paletteLabs = bgPalette.map((c) => rgbToLab(c.r, c.g, c.b));
  const isBorder = new Uint8Array(iw * ih);

  for (let py = 1; py < ih - 1; py++) {
    const row = py * iw;
    for (let px = 1; px < iw - 1; px++) {
      const p = row + px;
      if (bgMask[p] === 1 || data[p * 4 + 3] < 20) continue;
      if (
        bgMask[p - 1] === 1 ||
        bgMask[p + 1] === 1 ||
        bgMask[p - iw] === 1 ||
        bgMask[p + iw] === 1
      ) {
        isBorder[p] = 1;
      }
    }
  }

  // Snapshot original RGB so neighbor averaging is order-independent
  const srcRgb = new Uint8ClampedArray(data);

  for (let py = 1; py < ih - 1; py++) {
    const row = py * iw;
    for (let px = 1; px < iw - 1; px++) {
      const p = row + px;
      if (isBorder[p] === 0) continue;

      const i = p * 4;
      const r = srcRgb[i];
      const g = srcRgb[i + 1];
      const b = srcRgb[i + 2];
      const pxLab = rgbToLab(r, g, b);

      let minDE = 999;
      for (let k = 0; k < paletteLabs.length; k++) {
        const d = labDeltaE(pxLab, paletteLabs[k]);
        if (d < minDE) minDE = d;
      }

      // Compute average color of deep-interior opaque neighbors (not touching background)
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const nr = (py + dy) * iw;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const np = nr + px + dx;
          if (bgMask[np] === 0 && isBorder[np] === 0 && srcRgb[np * 4 + 3] >= 220) {
            const ni = np * 4;
            sumR += srcRgb[ni];
            sumG += srcRgb[ni + 1];
            sumB += srcRgb[ni + 2];
            cnt++;
          }
        }
      }

      if (minDE < 25) {
        // Strong background bleed into border pixel: attenuate alpha smoothly + replace halo tint with interior pigment
        const alphaScale = minDE < 12 ? 0.0 : Math.max(0.15, Math.min(1, (minDE - 10) / 15));
        data[i + 3] = Math.round(data[i + 3] * alphaScale);
        if (alphaScale === 0) {
          bgMask[p] = 1;
        } else if (cnt > 0) {
          const ir = sumR / cnt;
          const ig = sumG / cnt;
          const ib = sumB / cnt;
          const mix = 0.78 * (1 - alphaScale) + 0.20;
          data[i] = Math.round(r * (1 - mix) + ir * mix);
          data[i + 1] = Math.round(g * (1 - mix) + ig * mix);
          data[i + 2] = Math.round(b * (1 - mix) + ib * mix);
        }
      } else if (minDE < 36 && cnt > 0) {
        // Subtle 1px paper fringe: gentle color decontamination without thinning dark outlines
        const ir = sumR / cnt;
        const ig = sumG / cnt;
        const ib = sumB / cnt;
        const t = (36 - minDE) / 11;
        const mix = 0.42 * t;
        data[i] = Math.round(r * (1 - mix) + ir * mix);
        data[i + 1] = Math.round(g * (1 - mix) + ig * mix);
        data[i + 2] = Math.round(b * (1 - mix) + ib * mix);
      }
    }
  }
}

/**
 * Detects and returns connected components that are straight detached wood/ink scroll divider bars
 * or outer frame sticks (aspect > 6.5 or < 0.155, dense fill, dark/neutral/wood tone).
 */
export function findDetachedDividerBars(
  comps: CompMetaCV[],
  largest: number,
  iw: number,
  ih: number,
): Set<number> {
  const drop = new Set<number>();
  for (const c of comps) {
    if (c.size >= largest * 0.55) continue;
    const cw = c.maxX - c.minX + 1;
    const ch = c.maxY - c.minY + 1;
    const aspect = cw / Math.max(1, ch);
    const fillRatio = c.size / Math.max(1, cw * ch);
    const avgSat = c.satSum / Math.max(1, c.size);
    const avgLuma = c.lumaSum / Math.max(1, c.size);
    const isLongVerticalBar = aspect < 0.155 && ch >= ih * 0.36 && cw <= Math.max(16, iw * 0.06);
    const isLongHorizBar = aspect > 6.5 && cw >= iw * 0.36 && ch <= Math.max(16, ih * 0.06);
    if ((isLongVerticalBar || isLongHorizBar) && fillRatio > 0.42 && avgSat < 56 && avgLuma < 168) {
      drop.add(c.id);
    }
  }
  return drop;
}

/**
 * Detects & trims solid rectangular outer border bars (dark ink, wood scroll frames, or scanner edges)
 * directly along the 4 edges of a cropped print or scroll panel before flood-fill extraction.
 */
export function computeInnerBorderlessCrop(
  bytes: Uint8ClampedArray,
  w: number,
  h: number,
  maxScanFrac = 0.09,
): { left: number; top: number; right: number; bottom: number } {
  const maxX = Math.max(2, Math.floor(w * maxScanFrac));
  const maxY = Math.max(2, Math.floor(h * maxScanFrac));

  const isBorderPx = (x: number, y: number): boolean => {
    const i = (y * w + x) * 4;
    if (bytes[i + 3] < 80) return true;
    const r = bytes[i];
    const g = bytes[i + 1];
    const b = bytes[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    // Dark ink, brown wood frame, charcoal scanner margin, or flat low-sat border
    return (luma < 92 && sat < 64) || (luma < 118 && sat < 28);
  };

  const rowBorderFrac = (y: number): number => {
    let cnt = 0;
    for (let x = 0; x < w; x++) if (isBorderPx(x, y)) cnt++;
    return cnt / Math.max(1, w);
  };

  const colBorderFrac = (x: number): number => {
    let cnt = 0;
    for (let y = 0; y < h; y++) if (isBorderPx(x, y)) cnt++;
    return cnt / Math.max(1, h);
  };

  let top = 0;
  while (top < maxY && rowBorderFrac(top) > 0.62) top++;
  let bottom = h - 1;
  while (bottom > h - 1 - maxY && rowBorderFrac(bottom) > 0.62) bottom--;
  let left = 0;
  while (left < maxX && colBorderFrac(left) > 0.62) left++;
  let right = w - 1;
  while (right > w - 1 - maxX && colBorderFrac(right) > 0.62) right--;

  // Add 1px safety shave on trimmed sides so anti-aliased border halos vanish completely
  if (top > 0) top = Math.min(bottom - 8, top + 1);
  if (bottom < h - 1) bottom = Math.max(top + 8, bottom - 1);
  if (left > 0) left = Math.min(right - 8, left + 1);
  if (right < w - 1) right = Math.max(left + 8, right - 1);

  return { left, top, right, bottom };
}

/**
 * Automatically finds the first row of dense colored figure/flower artwork inside a scroll panel,
 * skipping empty top paper and monochrome calligraphy headers WITHOUT slicing painted heads!
 */
export function findPanelHeaderCutoffY(
  bytes: Uint8ClampedArray,
  w: number,
  h: number,
  maxScanFrac = 0.42,
): number {
  const maxRow = Math.floor(h * maxScanFrac);
  let consecutive = 0;
  for (let y = 0; y < maxRow; y++) {
    let colorCnt = 0;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = (row + x) * 4;
      if (bytes[i + 3] < 120) continue;
      const r = bytes[i];
      const g = bytes[i + 1];
      const b = bytes[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // Rich colored pigment OR dark hair/contour ink rather than faint blank paper
      if ((sat >= 22 && luma > 38 && luma < 228) || (luma < 85 && sat < 45)) colorCnt++;
    }
    if (colorCnt >= Math.max(4, Math.floor(w * 0.085))) {
      consecutive++;
      if (consecutive >= 3) {
        // Leave generous headroom above hair buns & blossom crowns (10% of panel height)
        return Math.max(0, y - 2 - Math.round(h * 0.10));
      }
    } else {
      consecutive = 0;
    }
  }
  return 0;
}

/**
 * Generalized flatness-verified enclosed background paper slab cleaner:
 * Clears trapped interior blank paper pockets (between poles, branches, chicks, dragon coils,
 * scroll flowers, and lanterns) that match the exact sampled outer background paper tone AND
 * have low local Sobel gradient (flat empty paper, zero eyes/lines/details), while protecting
 * rosy human skin and cool pure-white animal fur on warm paper!
 */
export function clearFlatBackgroundSlabs(
  data: Uint8ClampedArray,
  bgMask: Uint8Array,
  inkBarrier: Uint8Array,
  gradMag: Uint8Array,
  bgPalette: RgbColor[],
  iw: number,
  ih: number,
  paperIsCoolPink: boolean,
  protectMask: Uint8Array | null,
  minAreaPx = 110,
): number {
  if (bgPalette.length === 0) return 0;
  const total = iw * ih;
  const vis = new Uint8Array(total);
  const queue = new Int32Array(total);
  const primary = bgPalette[0];
  const paletteLabs = bgPalette.map((c) => rgbToLab(c.r, c.g, c.b));
  const bgIsWarm = primary.r - primary.b >= 16;

  const isFlatPaperMatch = (p: number): boolean => {
    if (bgMask[p] === 1 || inkBarrier[p] === 1) return false;
    if (protectMask && protectMask[p] === 1) return false;
    const i = p * 4;
    if (data[i + 3] < 120) return false;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    // Protect dark ink contours, rosy faces, and cool white fur/skin on warm paper
    if (luma < 118 && sat < 65) return false;
    if (!paperIsCoolPink && r > 192 && r - g >= 9 && b >= g - 4) return false;
    if (bgIsWarm && luma > 218 && sat < 18 && r - b < 12) return false;
    const lab = rgbToLab(r, g, b);
    for (let k = 0; k < paletteLabs.length; k++) {
      if (labDeltaE(lab, paletteLabs[k]) <= 22 && labChromaDiff(lab, paletteLabs[k]) <= 15) {
        return true;
      }
    }
    return false;
  };

  let cleared = 0;
  for (let p = 0; p < total; p++) {
    if (vis[p] === 1 || !isFlatPaperMatch(p)) continue;
    let head = 0;
    let tail = 0;
    vis[p] = 1;
    queue[tail++] = p;
    let gradSum = 0;
    let satSum = 0;
    let minX = iw;
    let maxX = -1;
    let minY = ih;
    let maxY = -1;

    while (head < tail) {
      const cur = queue[head++];
      const px = cur % iw;
      const py = (cur - px) / iw;
      gradSum += gradMag[cur];
      const ci = cur * 4;
      satSum += Math.max(data[ci], data[ci + 1], data[ci + 2]) - Math.min(data[ci], data[ci + 1], data[ci + 2]);
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;

      if (px > 0 && vis[cur - 1] === 0 && isFlatPaperMatch(cur - 1)) {
        vis[cur - 1] = 1;
        queue[tail++] = cur - 1;
      }
      if (px < iw - 1 && vis[cur + 1] === 0 && isFlatPaperMatch(cur + 1)) {
        vis[cur + 1] = 1;
        queue[tail++] = cur + 1;
      }
      if (py > 0 && vis[cur - iw] === 0 && isFlatPaperMatch(cur - iw)) {
        vis[cur - iw] = 1;
        queue[tail++] = cur - iw;
      }
      if (py < ih - 1 && vis[cur + iw] === 0 && isFlatPaperMatch(cur + iw)) {
        vis[cur + iw] = 1;
        queue[tail++] = cur + iw;
      }
    }

    if (tail < minAreaPx) continue;
    const meanGrad = gradSum / tail;
    const meanSat = satSum / tail;
    const bgSat = Math.max(primary.r, primary.g, primary.b) - Math.min(primary.r, primary.g, primary.b);
    // Reject textured interiors (fur, faces, robes) and regions wildly more saturated than paper
    if (meanGrad > 30) continue;
    if (Math.abs(meanSat - bgSat) > 18 && bgSat < 32) continue;

    // Clear the flat trapped paper slab cleanly
    for (let k = 0; k < tail; k++) {
      const idx = queue[k];
      bgMask[idx] = 1;
      data[idx * 4 + 3] = 0;
      cleared++;
    }
  }
  return cleared;
}
