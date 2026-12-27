/**
 * Original Painting Cutout Helper & IndexedDB Persistence
 * -------------------------------------------------------
 * Provides client-side paper-margin cutout tooling and IndexedDB persistence
 * when the user opts to upload and replace any of the 200 authentic built-in
 * Dong Ho woodblock prints with their own scanned artwork.
 */

import {
  buildLabPaperSurface,
  buildSealedContourBarrier,
  cleanMultiScrollGaps,
  cleanTranslucentWatermark,
  cleanWhiteOverlayWatermark,
  clearFlatBackgroundSlabs,
  clearFlatTrappedPaperPockets,
  computeFourEdgeSubjectGuards,
  computeInnerBorderlessCrop,
  computeSobelGradient,
  defringeCutoutEdges,
  detectAndEraseWoodblockFrameBox,
  erodePaleHaloEdges,
  findDetachedCalligraphyAndDebris,
  findDetachedDividerBars,
  findPanelHeaderCutoffY,
  floodSeedBgPoints,
  recoverDarkOutlinedCavities,
  recoverSilhouetteInteriors,
  stripResidualFrameStubs,
} from './DongHoCutoutCV';

export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CutoutOptions {
  /** Color distance tolerance (0..120) against sampled Do-paper color. Default 42. */
  tolerance?: number;
  /** 'border' preserves inner light pigments (white bellies/faces); 'global' also clears enclosed paper loops. */
  mode?: 'border' | 'global';
  /** Optional normalized crop rect inside the source image (0..1) to strip museum mats / borders. */
  cropRect?: NormalizedRect;
  /** Optional normalized rectangles to erase into paper color before cutout. */
  eraseRects?: NormalizedRect[];
  /** Output square texture resolution (default 640). */
  outputSize?: number;
  /** Bottom-align the trimmed subject so actors stand flush on terrain ground (default true). */
  bottomAlign?: boolean;
  /** Trim outer margin percent (0..0.24) to strip museum frames before flood-fill. */
  trimMargin?: number;
  /** Luminance threshold below which dark carved ink lines are strictly protected from flood-fill. Default 102. */
  inkGuardLuma?: number;
  /** Keep full artwork background intact with subtle hand-cut paper edge. */
  keepBackground?: boolean;
}

const _imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  if (!src.startsWith('blob:') && _imagePromiseCache.has(src)) {
    return _imagePromiseCache.get(src)!;
  }
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(
          () => resolve(img),
          () => resolve(img),
        );
      } else {
        resolve(img);
      }
    };
    img.onerror = (err) => {
      _imagePromiseCache.delete(src);
      reject(err);
    };
    img.src = src;
  });
  if (!src.startsWith('blob:')) {
    _imagePromiseCache.set(src, promise);
  }
  return promise;
}

/**
 * Extracts a crisp, transparent cutout canvas from a user-uploaded painting image.
 */
export function extractWoodblockCutout(
  img: HTMLImageElement,
  opts: CutoutOptions = {},
): HTMLCanvasElement {
  const tolerance = opts.tolerance ?? 42;
  const mode = opts.mode ?? 'border';
  const outputSize = opts.outputSize ?? 640;
  const bottomAlign = opts.bottomAlign ?? true;
  const trimMargin = Math.max(0, Math.min(0.24, opts.trimMargin ?? 0));
  const inkGuardLuma = opts.inkGuardLuma ?? 102;
  const keepBackground = opts.keepBackground ?? false;

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  const baseCrop: NormalizedRect = opts.cropRect ?? {
    x: trimMargin,
    y: trimMargin,
    w: Math.max(0.1, 1 - trimMargin * 2),
    h: Math.max(0.1, 1 - trimMargin * 2),
  };

  const sx = Math.max(0, Math.floor(baseCrop.x * natW));
  const sy = Math.max(0, Math.floor(baseCrop.y * natH));
  const sw = Math.max(8, Math.min(natW - sx, Math.floor(baseCrop.w * natW)));
  const sh = Math.max(8, Math.min(natH - sy, Math.floor(baseCrop.h * natH)));

  const workScale = Math.min(1, 768 / Math.max(sw, sh));
  const w = Math.max(8, Math.round(sw * workScale));
  const h = Math.max(8, Math.round(sh * workScale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const wctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wctx) return workCanvas;

  wctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  let transparentCount = 0;
  const totalPixels = w * h;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 200) transparentCount++;
  }
  const alreadyTransparent = transparentCount / (totalPixels / 4) > 0.04;

  if (keepBackground && !alreadyTransparent) {
    const cornerR = Math.max(6, Math.round(Math.min(w, h) * 0.03));
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const dx = px < cornerR ? cornerR - px : px >= w - cornerR ? px - (w - 1 - cornerR) : 0;
        const dy = py < cornerR ? cornerR - py : py >= h - cornerR ? py - (h - 1 - cornerR) : 0;
        if (dx > 0 && dy > 0) {
          const dist = Math.hypot(dx, dy);
          if (dist > cornerR) {
            data[(py * w + px) * 4 + 3] = 0;
          } else if (dist > cornerR - 1.5) {
            data[(py * w + px) * 4 + 3] = Math.round(((cornerR - dist) / 1.5) * 255);
          }
        }
      }
    }
    wctx.putImageData(imgData, 0, 0);
  } else if (!alreadyTransparent && tolerance > 0) {
    const sampleR: number[] = [];
    const sampleG: number[] = [];
    const sampleB: number[] = [];
    const stepX = Math.max(1, Math.floor(w / 40));
    const stepY = Math.max(1, Math.floor(h / 40));

    const pushSample = (px: number, py: number) => {
      const idx = (py * w + px) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > inkGuardLuma) {
        sampleR.push(r);
        sampleG.push(g);
        sampleB.push(b);
      }
    };

    for (let x = 0; x < w; x += stepX) {
      pushSample(x, 0);
      pushSample(x, h - 1);
    }
    for (let y = 0; y < h; y += stepY) {
      pushSample(0, y);
      pushSample(w - 1, y);
    }

    sampleR.sort((a, b) => a - b);
    sampleG.sort((a, b) => a - b);
    sampleB.sort((a, b) => a - b);
    const mid = Math.floor(sampleR.length / 2);
    const bgR = sampleR[mid] ?? 232;
    const bgG = sampleG[mid] ?? 214;
    const bgB = sampleB[mid] ?? 182;

    if (opts.eraseRects && opts.eraseRects.length > 0) {
      for (const r of opts.eraseRects) {
        const rx0 = Math.max(0, Math.floor(r.x * w));
        const ry0 = Math.max(0, Math.floor(r.y * h));
        const rx1 = Math.min(w, Math.ceil((r.x + r.w) * w));
        const ry1 = Math.min(h, Math.ceil((r.y + r.h) * h));
        for (let py = ry0; py < ry1; py++) {
          for (let px = rx0; px < rx1; px++) {
            const idx = (py * w + px) * 4;
            data[idx] = bgR;
            data[idx + 1] = bgG;
            data[idx + 2] = bgB;
            data[idx + 3] = 255;
          }
        }
      }
    }

    const tolSq = tolerance * tolerance * 3;
    const featherSq = (tolerance + 18) * (tolerance + 18) * 3;
    const chromaLimitSq = Math.max(14, tolerance * 0.58) ** 2 * 3;
    const lumaDriftMax = tolerance * 1.45;

    const isPaperPixel = (pixelIdx: number): boolean => {
      const i = pixelIdx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma < inkGuardLuma) return false;

      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const distSq = dr * dr + dg * dg + db * db;
      if (distSq <= tolSq) return true;

      const avgDelta = (dr + dg + db) / 3;
      if (Math.abs(avgDelta) <= lumaDriftMax) {
        const cr = dr - avgDelta;
        const cg = dg - avgDelta;
        const cb = db - avgDelta;
        if (cr * cr + cg * cg + cb * cb <= chromaLimitSq) {
          return true;
        }
      }
      return false;
    };

    const bgMask = new Uint8Array(totalPixels);

    if (mode === 'global') {
      for (let p = 0; p < totalPixels; p++) {
        if (isPaperPixel(p)) {
          bgMask[p] = 1;
          data[p * 4 + 3] = 0;
        }
      }
    } else {
      const queue = new Int32Array(totalPixels);
      let head = 0;
      let tail = 0;

      const trySeed = (px: number, py: number) => {
        const p = py * w + px;
        if (bgMask[p] === 0 && isPaperPixel(p)) {
          bgMask[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x, 0);
        trySeed(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        trySeed(0, y);
        trySeed(w - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        data[p * 4 + 3] = 0;
        const px = p % w;
        const py = (p - px) / w;

        if (px > 0) {
          const n = p - 1;
          if (bgMask[n] === 0 && isPaperPixel(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
        if (px < w - 1) {
          const n = p + 1;
          if (bgMask[n] === 0 && isPaperPixel(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
        if (py > 0) {
          const n = p - w;
          if (bgMask[n] === 0 && isPaperPixel(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
        if (py < h - 1) {
          const n = p + w;
          if (bgMask[n] === 0 && isPaperPixel(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    }

    for (let py = 1; py < h - 1; py++) {
      for (let px = 1; px < w - 1; px++) {
        const p = py * w + px;
        if (bgMask[p] === 1) continue;
        if (
          bgMask[p - 1] === 1 ||
          bgMask[p + 1] === 1 ||
          bgMask[p - w] === 1 ||
          bgMask[p + w] === 1
        ) {
          const i = p * 4;
          const dr = data[i] - bgR;
          const dg = data[i + 1] - bgG;
          const db = data[i + 2] - bgB;
          const distSq = dr * dr + dg * dg + db * db;
          if (distSq < featherSq) {
            const t = Math.max(
              0,
              Math.min(1, (distSq - tolSq) / Math.max(1, featherSq - tolSq)),
            );
            data[i + 3] = Math.round(t * 255);
          }
        }
      }
    }

    wctx.putImageData(imgData, 0, 0);
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const a = data[(py * w + px) * 4 + 3];
      if (a > 40) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outputSize;
  outCanvas.height = outputSize;
  const octx = outCanvas.getContext('2d');
  if (!octx) return workCanvas;

  if (maxX <= minX || maxY <= minY) {
    octx.drawImage(workCanvas, 0, 0, outputSize, outputSize);
    return outCanvas;
  }

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const pad = Math.round(outputSize * 0.04);
  const availW = outputSize - pad * 2;
  const availH = outputSize - pad * 2;
  const fitScale = Math.min(availW / trimW, availH / trimH);

  const drawW = Math.round(trimW * fitScale);
  const drawH = Math.round(trimH * fitScale);
  const dx = Math.round((outputSize - drawW) * 0.5);
  const dy = bottomAlign
    ? outputSize - pad - drawH
    : Math.round((outputSize - drawH) * 0.5);

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(workCanvas, minX, minY, trimW, trimH, dx, dy, drawW, drawH);

  return outCanvas;
}

export interface ExtractedSubjectPiece {
  canvas: HTMLCanvasElement;
  aspect: number;
  /** Horizontal center offset relative to artwork center (-0.5..+0.5) */
  relCenterX: number;
  /** Vertical height ratio relative to overall artwork subject height (0.25..1.0) */
  relHeight: number;
}

export interface AutoCutoutResult {
  canvas: HTMLCanvasElement;
  aspect: number;
  qcPassed: boolean;
  /** 1..5 cleanly separated subjects/characters extracted from this artwork */
  subjects: ExtractedSubjectPiece[];
}

export interface AutoCutoutOptions {
  maxDim?: number;
  /** Optional normalized crop rect (0..1) for pre-stripping museum/gold frames or selecting a sheet region. */
  cropRect?: NormalizedRect;
  /** Optional tolerance override (default 38). */
  tolerance?: number;
  /** Disable thin-border erasure when already using a curated pure-white 1:1 separated sheet. */
  skipFrameDetection?: boolean;
  /** Maximum number of independent separated walking characters to extract (default 6; set 1 to keep unified). */
  maxSubjects?: number;
  /**
   * Controls enclosed interior hole clearing:
   * - 'all': clears all enclosed white/paper pockets >= 4px (ideal for bamboo, banyan roots, rice, bridges, kites).
   * - 'voids' (default): clears trapped pure-white studio gaps >= 22px while strictly preserving warm ivory faces/robes/pigs.
   * - 'none': keeps all interior pixels intact.
   */
  clearInteriorWhite?: 'all' | 'voids' | 'none';
  /** Also treat exterior-connected pure-white regions (luma > 234, sat < 18) as background paper (for two-tone wall+floor prints). */
  extraBgWhite?: boolean;
  /** Also treat overexposed pale warm-white/pale-yellow scan paper (r>236, g>226, b>148, r-g<16) as exterior paper (e.g. dh_156). */
  extraBgWarmWhite?: boolean;
  /** Keep the full composition intact (for full-bleed landscape prints) with gentle deckled rounded corners and zero sky/water holes. */
  keepFullFrame?: boolean;
  /** Keep legitimate tiny floating subjects (e.g. bees in dh_005, swimming fish/frogs) instead of pruning detached ink specks. */
  preserveSmallSubjects?: boolean;
  /** Morphological silhouette closure radius (px) to recover unpainted white pig bodies / open-outline faces (e.g. 9-12). */
  closeSilhouetteRadius?: number;
  /** Optional 90-degree rotation for sideways source scans (e.g. dh_131). */
  rotateDeg?: 0 | 90 | 180 | 270;
  /** Optional normalized rectangles to erase into transparency before cutout (e.g. modern publisher stamps). */
  eraseRects?: NormalizedRect[];
  /** Enable interior vertical panel-divider erasure ONLY on 4-panel scroll sets (prevents comb-shredding non-scroll art!). */
  splitPanelDividers?: boolean;
  /** Opt-in trapped neutral-paper pocket cleaner for open-lattice motifs (swing ropes, floral wreaths, frog desks). */
  clearTrappedPockets?: boolean;
  /** For keepFullFrame 4-panel scrolls, knock out studio/wall background strips between and around scroll panels. */
  cleanScrollGaps?: 'white' | 'white-strong' | 'white-gutters' | 'dark' | 'gray';
  /** Optional localized normalized rect containing translucent stock-site text watermark to cleanly neutralize. */
  watermarkRect?: NormalizedRect;
  /** Opt-in stronger 2-pass dilated watermark cleanup (handles dusty-mauve + lavender anti-aliased strokes). */
  watermarkStrong?: boolean;
  /** Opt-in 3-pass extra-strong watermark cleanup for faint grey-lavender residue (e.g. dh_127). */
  watermarkExtraStrong?: boolean;
  /** Opt-in tight rect for bright white-overlay watermark text over dark pigments (e.g. dh_127 green piglet). */
  watermarkWhiteRect?: NormalizedRect;
  /** Optional normalized polygons to erase into transparency before cutout (e.g. curved stamps outside medallions). */
  erasePolygons?: { x: number; y: number }[][];
  /** Optional normalized polygons strictly protected as solid foreground (prevents glare/white-on-white hollowing). */
  protectPolygons?: { x: number; y: number }[][];
  /** Optional opt-in interior/exterior CIE-Lab BFS seed points (normalized 0..1) BEFORE Step 7 recovery. */
  seedBgPoints?: { x: number; y: number; tol?: number; ignoreBarrier?: boolean }[];
  /** Optional opt-in seed points executed AFTER Step 7B/7C recovery so trapped dark-outlined pockets stay permanently clear! */
  postSeedBgPoints?: { x: number; y: number; tol?: number; ignoreBarrier?: boolean }[];
  /** Optional opt-in flatness-verified slab cleaner (NEVER default-on; protects smooth skin/robes). */
  clearFlatPaperSlabs?: boolean;
  /** Opt-in chromaticity-band matcher for horizontal woven/brushed gold or orange Do paper scans (e.g. dh_016, dh_199). */
  allowWovenPaperBg?: boolean;
  /** Opt-in bright cyan-blue sky remover for vibrant folk prints (dh_109, dh_145) protecting indigo faces/waves. */
  clearCyanSkyBg?: boolean;
  /** Optional subtle 3px corner radius for keepFullFrame plates (avoids noticeable rounded notches on narrow vertical prints). */
  sharpCorners?: boolean;
  /** Optional 4-panel trapezoid perspective rectification for skewed framed scrolls (e.g. dh_099). */
  rectifyScrollPanels?: { topL: number; topR: number; botL: number; botR: number; topY: number; botY: number }[];
  /** Optional extra defringe passes (default 1). */
  defringePasses?: number;
  /** Optional opt-in pale halo edge erosion passes before defringe (default 0). */
  erodeFringePasses?: number;
  /** Optional opt-in 3x3 boundary alpha anti-aliasing pass for smoother silhouettes (default false). */
  antiAliasEdge?: boolean;
}

/**
 * Automatic ZERO-BORDER, ZERO-STICK, MULTI-CHARACTER Dong Ho Cutout Extractor
 * ---------------------------------------------------------------------------
 * Processes every Dong Ho painting (`/assets/dongho/dh_001..200.png`) and
 * curated 1:1 separated character sheets through a 5-stage CV pipeline:
 * 1. Ignores outer 1-3% transparent deckled edge.
 * 2. Pixel-level Thin-Border Eraser: erases thin straight rectangular woodblock
 *    border lines (local perpendicular thickness <= 7px along >=36% straight runs)
 *    WITHOUT ever slicing thick heads, wings, arms, boots, or roofs!
 * 3. Two-Layer Paper Mat + Edge-Seeded BFS: removes outer backing strips, outer
 *    Điệp paper, AND trapped interior paper now reachable through erased borders.
 * 4. Edge-Stick & Dust QC Filter: eliminates floating tan/wood edge sticks
 *    (extreme aspect ratio >5.0 near edges) and stray paper-fiber dust specks.
 * 5. Automatic Multi-Character Splitter: groups nearby fragments of the same
 *    figure and separates genuinely distinct figures/creatures (up to 5) into
 *    individual bottom-aligned transparent character sprites so they can walk
 *    and interact together as independent living characters!
 */
export function extractAutoDongHoCutout(
  img: HTMLImageElement,
  optsOrMaxDim: number | AutoCutoutOptions = 448,
): AutoCutoutResult {
  const opts: AutoCutoutOptions =
    typeof optsOrMaxDim === 'number' ? { maxDim: optsOrMaxDim } : optsOrMaxDim;
  const maxDim = opts.maxDim ?? 448;
  const baseTol = opts.tolerance ?? 38;
  const maxSubjects = opts.maxSubjects ?? 6;
  const clearInteriorMode = opts.clearInteriorWhite ?? 'voids';

  const natW = img.naturalWidth || img.width || 256;
  const natH = img.naturalHeight || img.height || 256;

  const crop = opts.cropRect ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.max(0, Math.floor(crop.x * natW));
  const sy = Math.max(0, Math.floor(crop.y * natH));
  const sw = Math.max(24, Math.min(natW - sx, Math.floor(crop.w * natW)));
  const sh = Math.max(24, Math.min(natH - sy, Math.floor(crop.h * natH)));

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const rawW = Math.max(32, Math.round(sw * scale));
  const rawH = Math.max(32, Math.round(sh * scale));
  const rot = opts.rotateDeg ?? 0;
  const swapAxes = rot === 90 || rot === 270;
  const w = swapAxes ? rawH : rawW;
  const h = swapAxes ? rawW : rawH;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      canvas: work,
      aspect: w / h,
      qcPassed: false,
      subjects: [{ canvas: work, aspect: w / h, relCenterX: 0, relHeight: 1 }],
    };
  }

  if (rot !== 0) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, sx, sy, sw, sh, -rawW / 2, -rawH / 2, rawW, rawH);
    ctx.restore();
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  }

  // Optional localized translucent watermark cleanup (e.g. faint "villages.vn" stamp on dh_092, dh_127)
  if (opts.watermarkRect || opts.watermarkWhiteRect) {
    const wmData = ctx.getImageData(0, 0, w, h);
    if (opts.watermarkRect) {
      cleanTranslucentWatermark(
        wmData.data,
        w,
        h,
        opts.watermarkRect,
        Boolean(opts.watermarkStrong),
        Boolean(opts.watermarkExtraStrong),
      );
    }
    if (opts.watermarkWhiteRect) {
      cleanWhiteOverlayWatermark(wmData.data, w, h, opts.watermarkWhiteRect);
    }
    ctx.putImageData(wmData, 0, 0);
  }

  // Optional pre-cutout rect & polygon erasure (e.g. removing modern publisher stamps or detached calligraphy blocks)
  if (opts.eraseRects && opts.eraseRects.length > 0) {
    for (const er of opts.eraseRects) {
      const ex = Math.max(0, Math.floor(er.x * w));
      const ey = Math.max(0, Math.floor(er.y * h));
      const ew = Math.min(w - ex, Math.ceil(er.w * w));
      const eh = Math.min(h - ey, Math.ceil(er.h * h));
      ctx.clearRect(ex, ey, ew, eh);
    }
  }
  if (opts.erasePolygons && opts.erasePolygons.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const poly of opts.erasePolygons) {
      if (poly.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(poly[0].x * w, poly[0].y * h);
      for (let k = 1; k < poly.length; k++) {
        ctx.lineTo(poly[k].x * w, poly[k].y * h);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Multi-panel scroll extraction (Tứ Bình / Tứ Quý / Tố Nữ / Tứ Linh):
  // When !keepFullFrame, rectify each panel individually, strip its own wooden/ink outer border frame,
  // remove paper background cleanly per panel, and emit each panel as an independent borderless cutout!
  if (opts.rectifyScrollPanels && opts.rectifyScrollPanels.length > 0 && !opts.keepFullFrame) {
    const panels = opts.rectifyScrollPanels;
    const extractedPieces: ExtractedSubjectPiece[] = [];
    const panelMaxH = Math.min(maxDim, 420);

    for (let pi = 0; pi < panels.length; pi++) {
      const pn = panels[pi];
      const srcW = Math.max(12, ((pn.topR - pn.topL + pn.botR - pn.botL) * 0.5) * natW);
      const srcH = Math.max(24, (pn.botY - pn.topY) * natH);
      const pAspect = srcW / Math.max(1, srcH);
      const outH = Math.max(96, Math.min(panelMaxH, Math.round(srcH)));
      const outW = Math.max(40, Math.round(outH * pAspect));

      const pCanvas = document.createElement('canvas');
      pCanvas.width = outW;
      pCanvas.height = outH;
      const pctx = pCanvas.getContext('2d', { willReadFrequently: true });
      if (!pctx) continue;
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = 'high';

      const yTopPx = pn.topY * natH;
      const yBotPx = pn.botY * natH;
      for (let ry = 0; ry < outH; ry++) {
        const t = ry / Math.max(1, outH - 1);
        const srcY = yTopPx + (yBotPx - yTopPx) * t;
        const srcX1 = (pn.topL + (pn.botL - pn.topL) * t) * natW;
        const srcX2 = (pn.topR + (pn.botR - pn.topR) * t) * natW;
        pctx.drawImage(
          img,
          srcX1,
          srcY,
          Math.max(1, srcX2 - srcX1),
          Math.max(1, (yBotPx - yTopPx) / outH + 0.5),
          0,
          ry,
          outW,
          1,
        );
      }

      // Auto-strip solid dark wood/ink outer border bars + blank/calligraphy top header inside this panel
      // Only run auto header-cutoff when panel rect still includes the full top scroll header (topY < 0.16)
      const pBytes = pctx.getImageData(0, 0, outW, outH).data;
      const inset = computeInnerBorderlessCrop(pBytes, outW, outH, 0.12);
      const headerCut = pn.topY < 0.16 ? findPanelHeaderCutoffY(pBytes, outW, outH, 0.36) : 0;
      const safeTop = pn.topY < 0.16 ? Math.max(inset.top, Math.min(inset.bottom - 24, headerCut)) : 0;
      const cw = Math.max(16, inset.right - inset.left + 1);
      const ch = Math.max(16, inset.bottom - safeTop + 1);
      const cleanRectCanvas = document.createElement('canvas');
      cleanRectCanvas.width = cw;
      cleanRectCanvas.height = ch;
      const cctx = cleanRectCanvas.getContext('2d');
      if (cctx) {
        cctx.drawImage(pCanvas, inset.left, safeTop, cw, ch, 0, 0, cw, ch);
      }

      const single = extractAutoDongHoCutout(
        cleanRectCanvas as unknown as HTMLImageElement,
        {
          maxDim: Math.max(480, Math.max(outW, outH)),
          maxSubjects: 1,
          tolerance: opts.tolerance ?? 32,
          clearInteriorWhite: opts.clearInteriorWhite ?? 'none',
          closeSilhouetteRadius: opts.closeSilhouetteRadius ?? 4,
          clearTrappedPockets: true,
          clearFlatPaperSlabs: opts.clearFlatPaperSlabs,
          allowWovenPaperBg: opts.allowWovenPaperBg,
          defringePasses: opts.defringePasses ?? 2,
          antiAliasEdge: true,
          skipFrameDetection: opts.skipFrameDetection ?? pn.topY >= 0.16,
          preserveSmallSubjects: opts.preserveSmallSubjects ?? false,
        },
      );
      const pieceAspect = single.canvas.width / Math.max(1, single.canvas.height);
      const relCenterX = panels.length > 1 ? pi / (panels.length - 1) - 0.5 : 0;
      extractedPieces.push({
        canvas: single.canvas,
        aspect: pieceAspect,
        relCenterX,
        relHeight: 1.0,
      });
    }

    if (extractedPieces.length > 0) {
      const gapPx = 14;
      const targetH = Math.max(...extractedPieces.map((p) => p.canvas.height));
      const totalW =
        extractedPieces.reduce((sum, p) => sum + p.canvas.width, 0) +
        gapPx * (extractedPieces.length - 1);
      const compCanvas = document.createElement('canvas');
      compCanvas.width = Math.max(16, totalW);
      compCanvas.height = Math.max(16, targetH);
      const octx = compCanvas.getContext('2d');
      if (octx) {
        let cursorX = 0;
        for (const p of extractedPieces) {
          const dy = targetH - p.canvas.height;
          octx.drawImage(p.canvas, cursorX, dy);
          cursorX += p.canvas.width + gapPx;
        }
      }
      const compAspect = compCanvas.width / Math.max(1, compCanvas.height);
      return {
        canvas: compCanvas,
        aspect: compAspect,
        qcPassed: true,
        subjects: extractedPieces,
      };
    }
  }

  // Full-bleed landscape prints & 4-panel scrolls keep their authentic composition intact
  // with subtle rounded deckled paper corners and optional inter-scroll studio backdrop cleanup.
  if (opts.keepFullFrame) {
    if (opts.rectifyScrollPanels && opts.rectifyScrollPanels.length > 0) {
      const panels = opts.rectifyScrollPanels;
      const gapPx = 10;
      // Preserve true 1:1 source aspect ratio per panel (0% stretch!)
      const avgSrcW =
        panels.reduce((acc, pn) => acc + ((pn.topR - pn.topL + pn.botR - pn.botL) * 0.5) * natW, 0) /
        panels.length;
      const avgSrcH =
        panels.reduce((acc, pn) => acc + (pn.botY - pn.topY) * natH, 0) / panels.length;
      const panelAspect = avgSrcW / Math.max(1, avgSrcH);
      const maxH = Math.min(maxDim, Math.round(avgSrcH));
      let panelW = Math.max(40, Math.round(avgSrcW));
      let outH = Math.max(64, Math.round(panelW / Math.max(0.18, panelAspect)));
      if (outH > maxH) {
        outH = maxH;
        panelW = Math.max(40, Math.round(outH * panelAspect));
      }
      const outW = panelW * panels.length + gapPx * (panels.length - 1);
      const rectCanvas = document.createElement('canvas');
      rectCanvas.width = outW;
      rectCanvas.height = outH;
      const rctx = rectCanvas.getContext('2d', { willReadFrequently: true });
      if (rctx) {
        rctx.imageSmoothingEnabled = true;
        rctx.imageSmoothingQuality = 'high';
        for (let pi = 0; pi < panels.length; pi++) {
          const pn = panels[pi];
          const dstX = pi * (panelW + gapPx);
          const yTopPx = pn.topY * natH;
          const yBotPx = pn.botY * natH;
          for (let ry = 0; ry < outH; ry++) {
            const t = ry / Math.max(1, outH - 1);
            const srcY = yTopPx + (yBotPx - yTopPx) * t;
            const srcX1 = (pn.topL + (pn.botL - pn.topL) * t) * natW;
            const srcX2 = (pn.topR + (pn.botR - pn.topR) * t) * natW;
            rctx.drawImage(
              img,
              srcX1,
              srcY,
              Math.max(1, srcX2 - srcX1),
              Math.max(1, (yBotPx - yTopPx) / outH + 0.5),
              dstX,
              ry,
              panelW,
              1,
            );
          }
        }
        const aspect = outW / Math.max(1, outH);
        return {
          canvas: rectCanvas,
          aspect,
          qcPassed: true,
          subjects: [{ canvas: rectCanvas, aspect, relCenterX: 0, relHeight: 1 }],
        };
      }
    }
    const fd = ctx.getImageData(0, 0, w, h);
    const bytes = fd.data;
    if (opts.cleanScrollGaps) {
      cleanMultiScrollGaps(bytes, w, h, opts.cleanScrollGaps);
    }
    const cornerR = opts.sharpCorners ? 3 : Math.max(8, Math.round(Math.min(w, h) * 0.028));
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const dx = px < cornerR ? cornerR - px : px >= w - cornerR ? px - (w - 1 - cornerR) : 0;
        const dy = py < cornerR ? cornerR - py : py >= h - cornerR ? py - (h - 1 - cornerR) : 0;
        if (dx > 0 && dy > 0) {
          const dist = Math.hypot(dx, dy);
          if (dist > cornerR) {
            bytes[(py * w + px) * 4 + 3] = 0;
          } else if (dist > cornerR - 1.8) {
            bytes[(py * w + px) * 4 + 3] = Math.round(((cornerR - dist) / 1.8) * 255);
          }
        }
      }
    }
    ctx.putImageData(fd, 0, 0);
    const aspect = w / Math.max(1, h);
    return {
      canvas: work,
      aspect,
      qcPassed: true,
      subjects: [{ canvas: work, aspect, relCenterX: 0, relHeight: 1 }],
    };
  }

  const srcImgData = ctx.getImageData(0, 0, w, h);
  const src = srcImgData.data;

  // 1. Locate opaque paper bounds (ignoring 1-3% transparent deckled outer rim)
  let boxL = w;
  let boxR = -1;
  let boxT = h;
  let boxB = -1;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (src[(py * w + px) * 4 + 3] > 180) {
        if (px < boxL) boxL = px;
        if (px > boxR) boxR = px;
        if (py < boxT) boxT = py;
        if (py > boxB) boxB = py;
      }
    }
  }
  if (boxR - boxL < 24 || boxB - boxT < 24) {
    return {
      canvas: work,
      aspect: w / h,
      qcPassed: false,
      subjects: [{ canvas: work, aspect: w / h, relCenterX: 0, relHeight: 1 }],
    };
  }

  const iw = boxR - boxL + 1;
  const ih = boxB - boxT + 1;

  const innerCanvas = document.createElement('canvas');
  innerCanvas.width = iw;
  innerCanvas.height = ih;
  const ictx = innerCanvas.getContext('2d', { willReadFrequently: true });
  if (!ictx) {
    return {
      canvas: work,
      aspect: w / h,
      qcPassed: false,
      subjects: [{ canvas: work, aspect: w / h, relCenterX: 0, relHeight: 1 }],
    };
  }
  ictx.drawImage(work, boxL, boxT, iw, ih, 0, 0, iw, ih);

  const baseData = ictx.getImageData(0, 0, iw, ih);
  const origBytes = new Uint8ClampedArray(baseData.data);
  const total = iw * ih;

  // Optional opt-in foreground protection mask (protects glare-affected or white-on-white subject regions)
  let protectMask: Uint8Array | null = null;
  if (opts.protectPolygons && opts.protectPolygons.length > 0) {
    const pc = document.createElement('canvas');
    pc.width = w;
    pc.height = h;
    const pctx = pc.getContext('2d', { willReadFrequently: true });
    if (pctx) {
      pctx.fillStyle = '#ffffff';
      for (const poly of opts.protectPolygons) {
        if (poly.length < 3) continue;
        pctx.beginPath();
        pctx.moveTo(poly[0].x * w, poly[0].y * h);
        for (let k = 1; k < poly.length; k++) pctx.lineTo(poly[k].x * w, poly[k].y * h);
        pctx.closePath();
        pctx.fill();
      }
      const pBytes = pctx.getImageData(boxL, boxT, iw, ih).data;
      protectMask = new Uint8Array(total);
      for (let p = 0; p < total; p++) {
        if (pBytes[p * 4 + 3] > 128) protectMask[p] = 1;
      }
    }
  }

  // 2. Strip asymmetric dark charcoal/wood outer rim strips (0..8% deep) without touching vivid red/orange paper
  const borderErasedMask = new Uint8Array(total);
  if (!opts.skipFrameDetection) {
    const isDarkOuterPx = (px: number, py: number): boolean => {
      const i = (py * iw + px) * 4;
      if (origBytes[i + 3] < 140) return true;
      const r = origBytes[i];
      const g = origBytes[i + 1];
      const b = origBytes[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return luma < 86 && sat < 55;
    };

    const maxRimY = Math.max(3, Math.floor(ih * 0.08));
    const maxRimX = Math.max(3, Math.floor(iw * 0.08));

    for (let y = 0; y < maxRimY; y++) {
      let dark = 0;
      for (let x = 0; x < iw; x++) if (isDarkOuterPx(x, y)) dark++;
      if (dark / iw >= 0.54) {
        for (let x = 0; x < iw; x++) if (isDarkOuterPx(x, y)) borderErasedMask[y * iw + x] = 1;
      } else {
        break;
      }
    }
    for (let y = ih - 1; y >= ih - maxRimY; y--) {
      let dark = 0;
      for (let x = 0; x < iw; x++) if (isDarkOuterPx(x, y)) dark++;
      if (dark / iw >= 0.54) {
        for (let x = 0; x < iw; x++) if (isDarkOuterPx(x, y)) borderErasedMask[y * iw + x] = 1;
      } else {
        break;
      }
    }
    for (let x = 0; x < maxRimX; x++) {
      let dark = 0;
      for (let y = 0; y < ih; y++) if (isDarkOuterPx(x, y)) dark++;
      if (dark / ih >= 0.54) {
        for (let y = 0; y < ih; y++) if (isDarkOuterPx(x, y)) borderErasedMask[y * iw + x] = 1;
      } else {
        break;
      }
    }
    for (let x = iw - 1; x >= iw - maxRimX; x--) {
      let dark = 0;
      for (let y = 0; y < ih; y++) if (isDarkOuterPx(x, y)) dark++;
      if (dark / ih >= 0.54) {
        for (let y = 0; y < ih; y++) if (isDarkOuterPx(x, y)) borderErasedMask[y * iw + x] = 1;
      } else {
        break;
      }
    }
  }

  // 3. Multi-Region Paper Sampling (Outer Ring + 4 Independent Corners + Inner Ring + Top/Left/Right Sides)
  //    Captures cool-to-warm paper lighting gradients, metallic silver Điệp sheen, and upper cream skies
  //    while strictly rejecting rosy-pink baby skin from ever polluting the background palette.
  const samplePixelsStats = (coords: number[], minLuma = 72) => {
    const sR: number[] = [];
    const sG: number[] = [];
    const sB: number[] = [];
    for (let k = 0; k < coords.length; k += 2) {
      const px = coords[k];
      const py = coords[k + 1];
      if (px < 0 || px >= iw || py < 0 || py >= ih) continue;
      const p = py * iw + px;
      if (borderErasedMask[p] === 1) continue;
      const idx = p * 4;
      if (origBytes[idx + 3] < 200) continue;
      const r = origBytes[idx];
      const g = origBytes[idx + 1];
      const b = origBytes[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > minLuma) {
        sR.push(r);
        sG.push(g);
        sB.push(b);
      }
    }
    if (sR.length < 8) return null;
    sR.sort((a, b) => a - b);
    sG.sort((a, b) => a - b);
    sB.sort((a, b) => a - b);
    const mid = Math.floor(sR.length / 2);
    const q1 = Math.floor(sR.length * 0.25);
    const q3 = Math.floor(sR.length * 0.75);
    return {
      r: sR[mid],
      g: sG[mid],
      b: sB[mid],
      spread: Math.hypot(sR[q3] - sR[q1], sG[q3] - sG[q1], sB[q3] - sB[q1]),
    };
  };

  const makeRingCoords = (insetFrac: number): number[] => {
    const coords: number[] = [];
    const insX = Math.max(2, Math.floor(iw * insetFrac));
    const insY = Math.max(2, Math.floor(ih * insetFrac));
    const stepX = Math.max(1, Math.floor((iw - insX * 2) / 36));
    const stepY = Math.max(1, Math.floor((ih - insY * 2) / 36));
    for (let x = insX; x < iw - insX; x += stepX) {
      coords.push(x, insY, x, ih - 1 - insY);
    }
    for (let y = insY; y < ih - insY; y += stepY) {
      coords.push(insX, y, iw - 1 - insX, y);
    }
    return coords;
  };

  const makeSideCoords = (side: 'top' | 'bottom' | 'left' | 'right', insetFrac: number): number[] => {
    const coords: number[] = [];
    const insX = Math.max(2, Math.floor(iw * insetFrac));
    const insY = Math.max(2, Math.floor(ih * insetFrac));
    if (side === 'top' || side === 'bottom') {
      const py = side === 'top' ? insY : ih - 1 - insY;
      const step = Math.max(1, Math.floor((iw - insX * 2) / 36));
      for (let x = insX; x < iw - insX; x += step) coords.push(x, py);
    } else {
      const px = side === 'left' ? insX : iw - 1 - insX;
      const step = Math.max(1, Math.floor((ih - insY * 2) / 36));
      for (let y = insY; y < ih - insY; y += step) coords.push(px, y);
    }
    return coords;
  };

  const makeSingleCornerCoords = (cornerIdx: number): number[] => {
    const coords: number[] = [];
    const cw = Math.max(8, Math.floor(iw * 0.12));
    const ch = Math.max(8, Math.floor(ih * 0.12));
    const sx = Math.max(1, Math.floor(cw / 6));
    const sy = Math.max(1, Math.floor(ch / 6));
    const bx = cornerIdx % 2 === 0 ? 3 : iw - cw - 3;
    const by = cornerIdx < 2 ? 3 : ih - ch - 3;
    for (let y = by; y < by + ch; y += sy) {
      for (let x = bx; x < bx + cw; x += sx) coords.push(x, y);
    }
    return coords;
  };

  const outerSample =
    samplePixelsStats(makeRingCoords(0.022), 72) ??
    samplePixelsStats(makeRingCoords(0.06), 72) ??
    { r: 235, g: 220, b: 192, spread: 15 };
  const innerSample = samplePixelsStats(makeRingCoords(0.065), 76);
  const topSample = samplePixelsStats(makeSideCoords('top', 0.045), 78);
  const bottomSample = samplePixelsStats(makeSideCoords('bottom', 0.045), 64);
  const leftSample = samplePixelsStats(makeSideCoords('left', 0.045), 72);
  const rightSample = samplePixelsStats(makeSideCoords('right', 0.045), 72);
  const cornerSamples = [0, 1, 2, 3].map((ci) => samplePixelsStats(makeSingleCornerCoords(ci), 62));

  const outerSat =
    Math.max(outerSample.r, outerSample.g, outerSample.b) -
    Math.min(outerSample.r, outerSample.g, outerSample.b);
  const outerLuma = 0.299 * outerSample.r + 0.587 * outerSample.g + 0.114 * outerSample.b;

  const innerIsPureWhite = innerSample
    ? innerSample.r > 232 &&
      innerSample.g > 232 &&
      innerSample.b > 232 &&
      Math.max(innerSample.r, innerSample.g, innerSample.b) -
        Math.min(innerSample.r, innerSample.g, innerSample.b) <
        18
    : true;

  // True studio #FFFFFF curated sheets vs scanned prints with white outer scan borders
  const isPureWhiteBg =
    outerSample.r > 234 &&
    outerSample.g > 234 &&
    outerSample.b > 234 &&
    outerSat < 18 &&
    (Boolean(opts.skipFrameDetection) || innerIsPureWhite);

  const bgPalette: { r: number; g: number; b: number }[] = [
    { r: outerSample.r, g: outerSample.g, b: outerSample.b },
  ];

  // Cool rosy-pink skin tone detector (protects baby faces/arms on warm cream paper)
  const isCoolPinkSkin = (c: { r: number; g: number; b: number } | null): boolean =>
    Boolean(c && c.r > 195 && c.r - c.g >= 9 && c.b >= c.g - 4);
  const coolPinkSides = [topSample, leftSample, rightSample].filter(
    (s) => s && s.spread < 42 && isCoolPinkSkin(s),
  );
  const paperIsCoolPink = coolPinkSides.length >= 2 || isCoolPinkSkin(outerSample);

  const pushUniqueBg = (
    cand: { r: number; g: number; b: number; spread: number } | null,
    maxSpread: number,
    maxSat = 84,
  ) => {
    if (!cand || cand.spread > maxSpread || bgPalette.length >= 10) return;
    const luma = 0.299 * cand.r + 0.587 * cand.g + 0.114 * cand.b;
    const sat = Math.max(cand.r, cand.g, cand.b) - Math.min(cand.r, cand.g, cand.b);
    if (luma < 72) return;
    if (sat > maxSat && !(outerSat > 82)) return;
    if (!paperIsCoolPink && isCoolPinkSkin(cand)) return;
    for (const existing of bgPalette) {
      if (Math.hypot(cand.r - existing.r, cand.g - existing.g, cand.b - existing.b) < 13) return;
    }
    bgPalette.push({ r: cand.r, g: cand.g, b: cand.b });
  };

  if (!opts.skipFrameDetection && !isPureWhiteBg) {
    for (const cs of cornerSamples) pushUniqueBg(cs, 40, 62);
    pushUniqueBg(innerSample, 36, 90);
    if (topSample && topSample.spread < 36) {
      const tLuma = 0.299 * topSample.r + 0.587 * topSample.g + 0.114 * topSample.b;
      pushUniqueBg(topSample, 36, tLuma > 195 ? 115 : 88);
    }
    pushUniqueBg(bottomSample, 38, paperIsCoolPink ? 118 : 88);
    pushUniqueBg(leftSample, 34, 88);
    pushUniqueBg(rightSample, 34, 88);
  }

  // 4. True Rectangular Woodblock Frame-Box Detector & Eraser (v4 - ZERO comb-shredding!):
  //    Erases outer woodblock frames at any depth (0..28%) ONLY when outer margin purity >= 72%,
  //    guaranteeing zero vertical/horizontal slicing of feathers, wings, pig backs, or serpent coils.
  if (!opts.skipFrameDetection) {
    detectAndEraseWoodblockFrameBox(origBytes, borderErasedMask, bgPalette, iw, ih, outerLuma);
  }

  const queue = new Int32Array(total);
  const bgMask = new Uint8Array(total);
  const labels = new Int32Array(total);
  const holeVis = new Uint8Array(total);

  interface CompMeta {
    id: number;
    size: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    satSum: number;
    lumaSum: number;
  }

  // 5. Perceptual Sobel + 8-Direction Morphologically Sealed Ink-Contour Barrier:
  //    Captures dark ink, pigmented outlines, and strong color-boundary edges, bridging 1-4px
  //    hairline breaks across all 8 directions so exterior BFS cannot leak into faces or white pigs.
  const gradMag = computeSobelGradient(origBytes, iw, ih);
  const inkBarrier =
    clearInteriorMode !== 'all'
      ? buildSealedContourBarrier(origBytes, borderErasedMask, gradMag, iw, ih, outerLuma, outerSat)
      : new Uint8Array(total);

  const runPass = (
    tolerance: number,
  ): { keptPixels: number; data: Uint8ClampedArray; comps: CompMeta[]; labelsCopy: Int32Array } => {
    const data = new Uint8ClampedArray(origBytes);
    bgMask.fill(0);

    for (let p = 0; p < total; p++) {
      if (borderErasedMask[p] === 1) {
        data[p * 4 + 3] = 0;
      }
    }

    const isNeutralPaper = outerSat < 16 && !paperIsCoolPink;
    const isVividPaper = outerSat > 82;
    const effectiveTol = opts.tolerance !== undefined ? Math.min(opts.tolerance, 62) : Math.min(tolerance, 34);
    const inkGuardLuma = isPureWhiteBg ? 112 : isVividPaper ? 74 : outerLuma < 155 ? 82 : 112;
    const labSurface = buildLabPaperSurface(bgPalette, cornerSamples, iw, ih, paperIsCoolPink);

    // Chroma-locked, luminance-adaptive paper matcher:
    // - Tightly locks hue differences (Δrg, Δgb, Δrb) so yellow/beige paper NEVER eats rosy-pink faces!
    // - Allows wide luminance range along neutral silver-gray paper sheen (e.g. dh_029, dh_152) to clear 100%!
    const matchesAnyPaper = (r: number, g: number, b: number, strictScale = 1.0): boolean => {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      // Hard rosy-pink skin guard when paper itself is non-pink
      if (!paperIsCoolPink && r > 195 && r - g >= 9 && b >= g - 4) return false;

      // Hard cool-white subject guard when paper itself is distinctly warm cream/tan/amber/orange
      // (protects white cat fur in dh_166, white horse/monkey/foreheads on aged yellow paper!)
      if (!isPureWhiteBg && luma > 218 && sat < 18 && r - b < 12) {
        let anyCoolPaper = false;
        for (let k = 0; k < bgPalette.length; k++) {
          if (bgPalette[k].r - bgPalette[k].b < 16) {
            anyCoolPaper = true;
            break;
          }
        }
        if (!anyCoolPaper) return false;
      }

      for (let k = 0; k < bgPalette.length; k++) {
        const ref = bgPalette[k];
        const refSat = Math.max(ref.r, ref.g, ref.b) - Math.min(ref.r, ref.g, ref.b);
        const refLuma = 0.299 * ref.r + 0.587 * ref.g + 0.114 * ref.b;
        const dr = r - ref.r;
        const dg = g - ref.g;
        const db = b - ref.b;
        const maxChromaDiff = Math.max(
          Math.abs(r - g - (ref.r - ref.g)),
          Math.abs(g - b - (ref.g - ref.b)),
          Math.abs(r - b - (ref.r - ref.b)),
        );

        if (isPureWhiteBg) {
          if (luma > 214 && sat < 22 * strictScale && maxChromaDiff < 20 * strictScale) return true;
          continue;
        }
        if (isVividPaper && refSat > 82) {
          if (Math.hypot(dr, dg, db) <= 78 * strictScale && maxChromaDiff <= 56 * strictScale) {
            return true;
          }
          continue;
        }
        if (refSat < 18) {
          const lumaDiff = luma - refLuma;
          if (
            sat <= 19 * strictScale &&
            maxChromaDiff <= 19 * strictScale &&
            lumaDiff >= -56 * strictScale &&
            lumaDiff <= 112 * strictScale
          ) {
            return true;
          }
        }
        const chromaLimit = (refSat < 26 ? 20 : 25) * strictScale;
        const lumaDiff = luma - refLuma;
        if (maxChromaDiff <= chromaLimit && lumaDiff >= -42 * strictScale && lumaDiff <= 58 * strictScale) {
          if (Math.hypot(dr, dg, db) <= (effectiveTol + 24) * strictScale) return true;
        }
        if (dr * dr + dg * dg + db * db <= (19 * strictScale) ** 2 * 3 && maxChromaDiff <= 18 * strictScale) {
          return true;
        }
      }
      return false;
    };

    const isPaper = (p: number): boolean => {
      if (protectMask && protectMask[p] === 1) return false;
      if (borderErasedMask[p] === 1) return true;
      if (inkBarrier[p] === 1) return false;
      const i = p * 4;
      if (data[i + 3] < 80) return true;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (luma < inkGuardLuma && sat < 65) return false;
      if (opts.extraBgWhite && luma > 224 && sat < 26) return true;
      if (opts.extraBgWarmWhite && r > 222 && g > 210 && b > 96 && r - g < 18) return true;
      if (opts.allowWovenPaperBg && luma > 108 && sat >= 42) {
        const sum = Math.max(1, r + g + b);
        const rn = r / sum;
        const gn = g / sum;
        const bn = b / sum;
        for (let k = 0; k < bgPalette.length; k++) {
          const ref = bgPalette[k];
          const refSat = Math.max(ref.r, ref.g, ref.b) - Math.min(ref.r, ref.g, ref.b);
          const refLuma = 0.299 * ref.r + 0.587 * ref.g + 0.114 * ref.b;
          if (refSat < 42) continue;
          const rSum = Math.max(1, ref.r + ref.g + ref.b);
          if (
            Math.abs(rn - ref.r / rSum) <= 0.055 &&
            Math.abs(gn - ref.g / rSum) <= 0.055 &&
            Math.abs(bn - ref.b / rSum) <= 0.055 &&
            Math.abs(luma - refLuma) <= 72
          ) {
            return true;
          }
        }
      }
      if (matchesAnyPaper(r, g, b, 1.0)) return true;
      if (!isPureWhiteBg && !isVividPaper && labSurface.hasBilinear) {
        const px = p % iw;
        const py = (p - px) / iw;
        return labSurface.matchesLocalPaper(px, py, r, g, b, Math.min(1.15, effectiveTol / 30));
      }
      return false;
    };

    // Strict neutral-vignette smooth continuation (silver/gray shaded scans like dh_029 & dh_152)
    const isSmoothPaperStep = (fromP: number, toP: number): boolean => {
      if (isPaper(toP)) return true;
      if (!isNeutralPaper || isPureWhiteBg || isVividPaper || inkBarrier[toP] === 1 || borderErasedMask[fromP] === 1) {
        return false;
      }
      const fi = fromP * 4;
      const ti = toP * 4;
      if (origBytes[fi + 3] < 160 || origBytes[ti + 3] < 80) return false;
      const r = data[ti];
      const g = data[ti + 1];
      const b = data[ti + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (luma < inkGuardLuma || sat > 14) return false;
      const stepMax = Math.max(
        Math.abs(r - origBytes[fi]),
        Math.abs(g - origBytes[fi + 1]),
        Math.abs(b - origBytes[fi + 2]),
      );
      return stepMax <= 10;
    };

    // 4-Edge Cropped-Subject Seed Guard (top, bottom, left, right):
    // Prevents exterior BFS from seeding directly into cropped foreheads, white pigs, or garments touching edges.
    const edgeGuards = computeFourEdgeSubjectGuards(
      origBytes,
      inkBarrier,
      isPaper,
      iw,
      ih,
      isPureWhiteBg,
    );
    const croppedTopBlocked = edgeGuards.top;
    const croppedBotBlocked = edgeGuards.bot;
    const croppedLeftBlocked = edgeGuards.left;
    const croppedRightBlocked = edgeGuards.right;
    const rimGuardH = Math.max(4, Math.floor(ih * 0.045));
    const rimGuardW = Math.max(4, Math.floor(iw * 0.045));

    let head = 0;
    let tail = 0;
    const seed = (px: number, py: number) => {
      if (px < 0 || px >= iw || py < 0 || py >= ih) return;
      const p = py * iw + px;
      if (bgMask[p] === 0 && isPaper(p)) {
        bgMask[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < iw; x++) {
      if (croppedTopBlocked[x] === 0) {
        seed(x, 0);
        seed(x, 1);
      }
      if (croppedBotBlocked[x] === 0) {
        seed(x, ih - 1);
        seed(x, ih - 2);
      }
    }
    for (let y = 1; y < ih - 1; y++) {
      if (croppedLeftBlocked[y] === 0) {
        seed(0, y);
        seed(1, y);
      }
      if (croppedRightBlocked[y] === 0) {
        seed(iw - 1, y);
        seed(iw - 2, y);
      }
    }
    for (let p = 0; p < total; p++) {
      if (borderErasedMask[p] === 1 && bgMask[p] === 0) {
        bgMask[p] = 1;
        queue[tail++] = p;
      }
    }

    const canBfsStep = (fromP: number, toP: number): boolean => {
      // Prevent transparent deckled rim next to a cropped subject edge from sneaking sideways into the subject
      if (origBytes[fromP * 4 + 3] < 80 && origBytes[toP * 4 + 3] >= 160) {
        const tx = toP % iw;
        const ty = (toP - tx) / iw;
        if (ty < rimGuardH && croppedTopBlocked[tx] === 1) return false;
        if (ty >= ih - rimGuardH && croppedBotBlocked[tx] === 1) return false;
        if (tx < rimGuardW && croppedLeftBlocked[ty] === 1) return false;
        if (tx >= iw - rimGuardW && croppedRightBlocked[ty] === 1) return false;
      }
      return isSmoothPaperStep(fromP, toP);
    };

    while (head < tail) {
      const p = queue[head++];
      data[p * 4 + 3] = 0;
      const px = p % iw;
      const py = (p - px) / iw;
      if (px > 0 && bgMask[p - 1] === 0 && canBfsStep(p, p - 1)) {
        bgMask[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (px < iw - 1 && bgMask[p + 1] === 0 && canBfsStep(p, p + 1)) {
        bgMask[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (py > 0 && bgMask[p - iw] === 0 && canBfsStep(p, p - iw)) {
        bgMask[p - iw] = 1;
        queue[tail++] = p - iw;
      }
      if (py < ih - 1 && bgMask[p + iw] === 0 && canBfsStep(p, p + iw)) {
        bgMask[p + iw] = 1;
        queue[tail++] = p + iw;
      }
    }

    // Track dominant inner/outer paper reference for flatness-verified trapped pocket clearing (Step 5C)
    let pocketPaperRef: { r: number; g: number; b: number } = bgPalette[0] ?? {
      r: outerSample.r,
      g: outerSample.g,
      b: outerSample.b,
    };
    let pocketIsVivid = isVividPaper;

    // 5B. POST-FRAME INNER-MARGIN PAPER RE-SAMPLING & PEEL:
    //     When a scan had a white outer margin surrounding a black frame box enclosing a colored/cream
    //     inner paper (e.g. dh_060, dh_070, dh_095, dh_107, dh_132, dh_136, dh_148, dh_191, dh_196),
    //     Step 4 erases the frame box, and Step 5 clears the outer white margin, leaving an opaque
    //     inner paper block whose color differs from the outer white margin! Detect that exposed
    //     flat inner paper along the remaining bounding-box perimeter and peel it cleanly!
    if (!opts.skipFrameDetection && !isPureWhiteBg) {
      let bMinX = iw;
      let bMaxX = -1;
      let bMinY = ih;
      let bMaxY = -1;
      let remOpaque = 0;
      for (let py = 0; py < ih; py++) {
        const row = py * iw;
        for (let px = 0; px < iw; px++) {
          if (bgMask[row + px] === 0 && data[(row + px) * 4 + 3] >= 120) {
            remOpaque++;
            if (px < bMinX) bMinX = px;
            if (px > bMaxX) bMaxX = px;
            if (py < bMinY) bMinY = py;
            if (py > bMaxY) bMaxY = py;
          }
        }
      }
      const bw = bMaxX - bMinX + 1;
      const bh = bMaxY - bMinY + 1;
      const bboxFill = remOpaque / Math.max(1, bw * bh);
      if (bw > 24 && bh > 24 && (bboxFill > 0.42 || remOpaque / total > 0.44)) {
        const insX = Math.max(2, Math.min(8, Math.floor(bw * 0.03)));
        const insY = Math.max(2, Math.min(8, Math.floor(bh * 0.03)));
        const perimCoords: number[] = [];
        const stepX = Math.max(1, Math.floor(bw / 44));
        const stepY = Math.max(1, Math.floor(bh / 44));
        for (let x = bMinX + insX; x <= bMaxX - insX; x += stepX) {
          perimCoords.push(x, bMinY + insY, x, bMaxY - insY);
        }
        for (let y = bMinY + insY; y <= bMaxY - insY; y += stepY) {
          perimCoords.push(bMinX + insX, y, bMaxX - insX, y);
        }
        // Collect flat, low-gradient light/warm/pastel inner-perimeter pixels
        const flatR: number[] = [];
        const flatG: number[] = [];
        const flatB: number[] = [];
        const flatSeeds: number[] = [];
        for (let k = 0; k < perimCoords.length; k += 2) {
          const px = perimCoords[k];
          const py = perimCoords[k + 1];
          const p = py * iw + px;
          if (bgMask[p] === 1 || inkBarrier[p] === 1) continue;
          const ci = p * 4;
          if (data[ci + 3] < 160) continue;
          const r = data[ci];
          const g = data[ci + 1];
          const b = data[ci + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luma < 128) continue;
          if (!paperIsCoolPink && r > 195 && r - g >= 9 && b >= g - 4) continue;
          // Check local flatness (avoid sampling inked/textured foreground art)
          if (px > 1 && px < iw - 2 && py > 1 && py < ih - 2) {
            const ni = (p + 1) * 4;
            const di = (p + iw) * 4;
            const grad =
              Math.abs(r - data[ni]) +
              Math.abs(g - data[ni + 1]) +
              Math.abs(b - data[ni + 2]) +
              Math.abs(r - data[di]) +
              Math.abs(g - data[di + 1]) +
              Math.abs(b - data[di + 2]);
            if (grad > 68) continue;
          }
          flatR.push(r);
          flatG.push(g);
          flatB.push(b);
          flatSeeds.push(p);
        }

        const totalPerimSamples = perimCoords.length / 2;
        if (flatR.length >= Math.max(18, totalPerimSamples * 0.26)) {
          const sR = [...flatR].sort((a, b) => a - b);
          const sG = [...flatG].sort((a, b) => a - b);
          const sB = [...flatB].sort((a, b) => a - b);
          const mid = Math.floor(sR.length / 2);
          const medR = sR[mid];
          const medG = sG[mid];
          const medB = sB[mid];
          const medLuma = 0.299 * medR + 0.587 * medG + 0.114 * medB;
          const medSat = Math.max(medR, medG, medB) - Math.min(medR, medG, medB);

          // Verify high consensus around the dominant inner paper color:
          // Supports BOTH neutral/cream inner paper (consensus >= 28%) AND vivid flat orange/yellow/pink
          // woodblock backgrounds trapped inside thin scan borders (e.g. dh_102, dh_086, dh_071, consensus >= 36%).
          let matchCnt = 0;
          const isVividInner = medSat >= 66;
          const matchRad = isVividInner ? 44 : 34;
          for (let k = 0; k < flatR.length; k++) {
            if (Math.hypot(flatR[k] - medR, flatG[k] - medG, flatB[k] - medB) <= matchRad) matchCnt++;
          }
          const consensusFrac = matchCnt / Math.max(1, totalPerimSamples);
          const innerConsensusOk = isVividInner
            ? consensusFrac >= 0.36 && medLuma > 118
            : consensusFrac >= 0.28 && medLuma > 162;

          if (innerConsensusOk) {
            // Check it's not already in bgPalette
            let alreadyKnown = false;
            for (const ref of bgPalette) {
              if (Math.hypot(medR - ref.r, medG - ref.g, medB - ref.b) < 14) {
                alreadyKnown = true;
                break;
              }
            }
            if (!alreadyKnown && bgPalette.length < 7) {
              bgPalette.push({ r: medR, g: medG, b: medB });
            }
            pocketPaperRef = { r: medR, g: medG, b: medB };
            if (isVividInner) pocketIsVivid = true;

            const matchesInnerPaper = (p: number): boolean => {
              if (protectMask && protectMask[p] === 1) return false;
              if (inkBarrier[p] === 1) return false;
              const ci = p * 4;
              if (data[ci + 3] < 80) return true;
              const r = data[ci];
              const g = data[ci + 1];
              const b = data[ci + 2];
              const luma = 0.299 * r + 0.587 * g + 0.114 * b;
              const sat = Math.max(r, g, b) - Math.min(r, g, b);
              if (luma < (isVividInner ? 84 : inkGuardLuma) && sat < 65) return false;
              if (!isVividInner && !paperIsCoolPink && r > 195 && r - g >= 9 && b >= g - 4) return false;
              // For vivid orange/yellow/pink backgrounds, protect cool pale skin (low sat, bright warm-neutral)
              if (isVividInner && luma > 205 && sat < 36) return false;
              const maxChromaDiff = Math.max(
                Math.abs(r - g - (medR - medG)),
                Math.abs(g - b - (medG - medB)),
                Math.abs(r - b - (medR - medB)),
              );
              const d = Math.hypot(r - medR, g - medG, b - medB);
              if (isVividInner) {
                return maxChromaDiff <= 50 && d <= 68;
              }
              return maxChromaDiff <= (medSat < 32 ? 22 : 30) && d <= 44;
            };

            // Seed along the exposed boundary of bgMask AND flat inner-perimeter seeds
            let pHead = 0;
            let pTail = 0;
            const trySeedInner = (p: number) => {
              if (bgMask[p] === 0 && matchesInnerPaper(p)) {
                const px = p % iw;
                const py = (p - px) / iw;
                if (py < rimGuardH && croppedTopBlocked[px] === 1) return;
                if (py >= ih - rimGuardH && croppedBotBlocked[px] === 1) return;
                bgMask[p] = 1;
                queue[pTail++] = p;
              }
            };
            for (const sp of flatSeeds) {
              const ci = sp * 4;
              if (Math.hypot(data[ci] - medR, data[ci + 1] - medG, data[ci + 2] - medB) <= 32) {
                trySeedInner(sp);
              }
            }
            for (let py = bMinY; py <= bMaxY; py++) {
              trySeedInner(py * iw + bMinX);
              trySeedInner(py * iw + bMaxX);
            }
            for (let px = bMinX; px <= bMaxX; px++) {
              trySeedInner(bMinY * iw + px);
              trySeedInner(bMaxY * iw + px);
            }
            // Also seed EVERY exposed pixel directly adjacent to removed bgMask/erased frame (peels trapped inner corners like dh_134!)
            for (let py = Math.max(1, bMinY); py <= Math.min(ih - 2, bMaxY); py++) {
              const row = py * iw;
              for (let px = Math.max(1, bMinX); px <= Math.min(iw - 2, bMaxX); px++) {
                const p = row + px;
                if (bgMask[p] === 0 && (bgMask[p - 1] === 1 || bgMask[p + 1] === 1 || bgMask[p - iw] === 1 || bgMask[p + iw] === 1)) {
                  trySeedInner(p);
                }
              }
            }
            while (pHead < pTail) {
              const cur = queue[pHead++];
              data[cur * 4 + 3] = 0;
              const px = cur % iw;
              const py = (cur - px) / iw;
              if (px > 0) trySeedInner(cur - 1);
              if (px < iw - 1) trySeedInner(cur + 1);
              if (py > 0) trySeedInner(cur - iw);
              if (py < ih - 1) trySeedInner(cur + iw);
            }
          }
        }
      }
    }

    // 5B2. OPT-IN TARGETED SEED-POINT BFS FOR STUBBORN TRAPPED POCKETS / SHADED CORNERS:
    let defringeExtraColors: { r: number; g: number; b: number }[] = [];
    if (opts.seedBgPoints && opts.seedBgPoints.length > 0) {
      defringeExtraColors = floodSeedBgPoints(
        data,
        bgMask,
        inkBarrier,
        queue,
        iw,
        ih,
        w,
        h,
        boxL,
        boxT,
        opts.seedBgPoints,
        inkGuardLuma,
        paperIsCoolPink,
        protectMask,
      );
    }

    // 5C. FLATNESS-VERIFIED TRAPPED BACKGROUND POCKET CLEANER:
    //     Automatically clears trapped vivid background islands (e.g. yellow loops on dh_086/dh_187),
    //     and clears trapped neutral/cream pockets when explicitly opted in via clearTrappedPockets.
    if (clearInteriorMode !== 'none' && !isPureWhiteBg && (pocketIsVivid || opts.clearTrappedPockets)) {
      clearFlatTrappedPaperPockets(
        data,
        bgMask,
        inkBarrier,
        gradMag,
        queue,
        holeVis,
        iw,
        ih,
        pocketPaperRef,
        paperIsCoolPink,
        pocketIsVivid,
      );
    }

    // 5C2/5C3 (moved after Step 7C silhouette recovery so recovered dark-outlined cavities cannot undo intentional clears)

    // 6. SMART FACE-SAFE ENCLOSED INTERIOR VOID CLEANER:
    //    Uses enclosed-island & ink-peninsula topology analysis to distinguish painted WHITE FACES,
    //    HANDS, WHITE HORSES & ROBES (KEEP!) from true trapped background gaps (CLEAR!).
    if (clearInteriorMode !== 'none') {
      holeVis.fill(0);

      const isEnclosedVoidPx = (p: number): boolean => {
        if (protectMask && protectMask[p] === 1) return false;
        if (bgMask[p] === 1 || inkBarrier[p] === 1) return false;
        const i = p * 4;
        if (data[i + 3] < 80) return false;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        if (clearInteriorMode === 'all') {
          if (isPureWhiteBg) return luma > 214 && sat < 26;
          return (luma > 212 && sat < 26) || (luma > 136 && matchesAnyPaper(r, g, b, 0.85));
        }

        if (isPureWhiteBg) {
          return r > 234 && g > 234 && b > 234 && sat < 14;
        }

        // Original Dong Ho scans: clear unmistakable bright scanner-white gaps OR trapped
        // paper pockets matching the exact sampled paper tone (never rosy skin or dark details!).
        if (!paperIsCoolPink && r > 195 && r - g >= 9 && b >= g - 4) return false;
        if (r > 236 && g > 236 && b > 236 && sat < 12) return true;
        return luma > 206 && sat < 34 && matchesAnyPaper(r, g, b, 0.68);
      };

      const minVoidPx =
        clearInteriorMode === 'all'
          ? 4
          : isPureWhiteBg
            ? 32
            : Math.max(160, Math.floor(total * 0.011));

      const regionMark = new Int32Array(total);
      let regionStamp = 0;

      for (let p = 0; p < total; p++) {
        if (bgMask[p] === 1 || holeVis[p] === 1 || !isEnclosedVoidPx(p)) continue;
        regionStamp++;
        let hHead = 0;
        let hTail = 0;
        holeVis[p] = 1;
        regionMark[p] = regionStamp;
        queue[hTail++] = p;

        let minX = iw;
        let maxX = -1;
        let minY = ih;
        let maxY = -1;
        let perimTotal = 0;
        let perimDarkInk = 0;

        while (hHead < hTail) {
          const cur = queue[hHead++];
          const px = cur % iw;
          const py = (cur - px) / iw;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;

          const nbrs = [
            px > 0 ? cur - 1 : -1,
            px < iw - 1 ? cur + 1 : -1,
            py > 0 ? cur - iw : -1,
            py < ih - 1 ? cur + iw : -1,
          ];
          for (let n = 0; n < 4; n++) {
            const np = nbrs[n];
            if (np < 0) continue;
            if (holeVis[np] === 0 && isEnclosedVoidPx(np)) {
              holeVis[np] = 1;
              regionMark[np] = regionStamp;
              queue[hTail++] = np;
            } else if (regionMark[np] !== regionStamp && bgMask[np] === 0) {
              perimTotal++;
              const ni = np * 4;
              if (0.299 * data[ni] + 0.587 * data[ni + 1] + 0.114 * data[ni + 2] < 110) {
                perimDarkInk++;
              }
            }
          }
        }

        if (hTail < minVoidPx) continue;

        let shouldClear = true;
        if (clearInteriorMode !== 'all') {
          const bw = maxX - minX + 1;
          const bh = maxY - minY + 1;
          const fillRatio = hTail / Math.max(1, bw * bh);
          const areaFrac = hTail / total;
          const darkInkRimFrac = perimDarkInk / Math.max(1, perimTotal);

          let enclosedIslandPx = 0;
          let internalInkProtrusionPx = 0;

          if (bw >= 5 && bh >= 5 && areaFrac < 0.22) {
            const bVis = new Uint8Array(bw * bh);
            const bQ = new Int32Array(bw * bh);
            let bH = 0;
            let bT = 0;
            const bSeed = (bx: number, by: number) => {
              const bi = by * bw + bx;
              if (bVis[bi] === 1) return;
              if (regionMark[(minY + by) * iw + (minX + bx)] === regionStamp) return;
              bVis[bi] = 1;
              bQ[bT++] = bi;
            };
            for (let bx = 0; bx < bw; bx++) {
              bSeed(bx, 0);
              bSeed(bx, bh - 1);
            }
            for (let by = 0; by < bh; by++) {
              bSeed(0, by);
              bSeed(bw - 1, by);
            }
            while (bH < bT) {
              const bi = bQ[bH++];
              const bx = bi % bw;
              const by = (bi - bx) / bw;
              if (bx > 0) bSeed(bx - 1, by);
              if (bx < bw - 1) bSeed(bx + 1, by);
              if (by > 0) bSeed(bx, by - 1);
              if (by < bh - 1) bSeed(bx, by + 1);
            }
            for (let by = 1; by < bh - 1; by++) {
              for (let bx = 1; bx < bw - 1; bx++) {
                const bi = by * bw + bx;
                const gp = (minY + by) * iw + (minX + bx);
                if (regionMark[gp] !== regionStamp) {
                  if (bVis[bi] === 0 && bgMask[gp] === 0) {
                    enclosedIslandPx++;
                  } else if (bgMask[gp] === 0) {
                    let rNbrs = 0;
                    if (regionMark[gp - 1] === regionStamp) rNbrs++;
                    if (regionMark[gp + 1] === regionStamp) rNbrs++;
                    if (regionMark[gp - iw] === regionStamp) rNbrs++;
                    if (regionMark[gp + iw] === regionStamp) rNbrs++;
                    if (rNbrs >= 3) internalInkProtrusionPx++;
                  }
                }
              }
            }
          }

          // Strict face/jar/book/garment preservation:
          // Never punch holes in any small/medium enclosed region (< 4.5% area), any region with
          // internal ink details (eyes, calligraphy, jar patterns), or any ink-outlined object.
          if (areaFrac < 0.045) shouldClear = false;
          if (enclosedIslandPx >= 1 || internalInkProtrusionPx >= 2) shouldClear = false;
          if (darkInkRimFrac > 0.34) shouldClear = false;
          if (fillRatio > 0.42 && areaFrac < 0.10) shouldClear = false;
        }

        if (shouldClear) {
          for (let k = 0; k < hTail; k++) {
            const vp = queue[k];
            bgMask[vp] = 1;
            data[vp * 4 + 3] = 0;
          }
        }
      }
    }

    // Guarantee opt-in protected foreground regions stay 100% solid & unaltered
    if (protectMask) {
      for (let p = 0; p < total; p++) {
        if (protectMask[p] === 1 && origBytes[p * 4 + 3] >= 120) {
          bgMask[p] = 0;
          const i = p * 4;
          data[i] = origBytes[i];
          data[i + 1] = origBytes[i + 1];
          data[i + 2] = origBytes[i + 2];
          data[i + 3] = origBytes[i + 3];
        }
      }
    }

    // 7. ANTI-HOLLOW FACE RECOVERY PASS (Safety Net):
    //    If a tiny break in a face/head ink contour still let exterior BFS hollow out a face while
    //    leaving floating dark ink eyes/mouth/eyebrows enclosed by the outer head silhouette,
    //    detect those trapped facial features and restore the original face pixels around them!
    if (clearInteriorMode !== 'all') {
      const eyeVis = new Uint8Array(total);
      const floatingEyeSeeds: number[] = [];
      for (let p = 0; p < total; p++) {
        if (bgMask[p] === 1 || eyeVis[p] === 1) continue;
        let cH = 0;
        let cT = 0;
        eyeVis[p] = 1;
        queue[cT++] = p;
        let darkCnt = 0;
        let eMinX = iw;
        let eMaxX = -1;
        let eMinY = ih;
        let eMaxY = -1;
        while (cH < cT) {
          const cur = queue[cH++];
          const px = cur % iw;
          const py = (cur - px) / iw;
          if (px < eMinX) eMinX = px;
          if (px > eMaxX) eMaxX = px;
          if (py < eMinY) eMinY = py;
          if (py > eMaxY) eMaxY = py;
          const ci = cur * 4;
          if (0.299 * data[ci] + 0.587 * data[ci + 1] + 0.114 * data[ci + 2] < 130) darkCnt++;
          if (px > 0 && bgMask[cur - 1] === 0 && eyeVis[cur - 1] === 0) {
            eyeVis[cur - 1] = 1;
            queue[cT++] = cur - 1;
          }
          if (px < iw - 1 && bgMask[cur + 1] === 0 && eyeVis[cur + 1] === 0) {
            eyeVis[cur + 1] = 1;
            queue[cT++] = cur + 1;
          }
          if (py > 0 && bgMask[cur - iw] === 0 && eyeVis[cur - iw] === 0) {
            eyeVis[cur - iw] = 1;
            queue[cT++] = cur - iw;
          }
          if (py < ih - 1 && bgMask[cur + iw] === 0 && eyeVis[cur + iw] === 0) {
            eyeVis[cur + iw] = 1;
            queue[cT++] = cur + iw;
          }
        }
        if (cT >= 4 && cT < Math.max(90, total * 0.0045) && darkCnt / cT > 0.48) {
          const cx = Math.floor((eMinX + eMaxX) * 0.5);
          const cy = Math.floor((eMinY + eMaxY) * 0.5);
          const maxRay = Math.floor(Math.max(iw, ih) * 0.18);
          const startStep = Math.max(eMaxX - eMinX, eMaxY - eMinY) + 2;
          let hits = 0;
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          for (let d = 0; d < 4; d++) {
            const dx = dirs[d][0];
            const dy = dirs[d][1];
            for (let step = startStep; step <= maxRay; step++) {
              const rx = cx + dx * step;
              const ry = cy + dy * step;
              if (rx < 0 || rx >= iw || ry < 0 || ry >= ih) break;
              if (bgMask[ry * iw + rx] === 0) {
                hits++;
                break;
              }
            }
          }
          if (hits >= 3) {
            floatingEyeSeeds.push(cy * iw + cx);
          }
        }
      }

      if (floatingEyeSeeds.length > 0) {
        const recVis = new Uint8Array(total);
        const maxR = Math.floor(Math.max(iw, ih) * 0.16);
        for (const ep of floatingEyeSeeds) {
          const ex = ep % iw;
          const ey = (ep - ex) / iw;
          let seedP = -1;
          for (let dy = -3; dy <= 3 && seedP < 0; dy++) {
            for (let dx = -3; dx <= 3 && seedP < 0; dx++) {
              const nx = ex + dx;
              const ny = ey + dy;
              if (nx >= 0 && nx < iw && ny >= 0 && ny < ih) {
                const np = ny * iw + nx;
                if (bgMask[np] === 1 && recVis[np] === 0) seedP = np;
              }
            }
          }
          if (seedP < 0) continue;
          let rH = 0;
          let rT = 0;
          recVis[seedP] = 1;
          queue[rT++] = seedP;
          let escaped = false;
          while (rH < rT) {
            const cur = queue[rH++];
            const px = cur % iw;
            const py = (cur - px) / iw;
            if (
              Math.hypot(px - ex, py - ey) > maxR ||
              px <= 1 ||
              px >= iw - 2 ||
              py <= 1 ||
              py >= ih - 2
            ) {
              escaped = true;
              break;
            }
            const n4 = [cur - 1, cur + 1, cur - iw, cur + iw];
            for (let n = 0; n < 4; n++) {
              const np = n4[n];
              if (bgMask[np] === 1 && recVis[np] === 0) {
                recVis[np] = 1;
                queue[rT++] = np;
              }
            }
          }
          if (!escaped && rT < total * 0.085) {
            for (let k = 0; k < rT; k++) {
              const rp = queue[k];
              bgMask[rp] = 0;
              data[rp * 4 + 3] = origBytes[rp * 4 + 3];
            }
          }
        }
      }
      // 7B. Dark-Outlined Interior Cavity Recovery (heals hollow moons, plaques, baby sleeves, buffaloes, pig swirls)
      recoverDarkOutlinedCavities(data, origBytes, bgMask, queue, iw, ih);

      // 7C. Morphological Silhouette Closure Recovery (opt-in for open-brush white pigs & faces without bloating outer edges!)
      const closeR = opts.closeSilhouetteRadius ?? 0;
      if (closeR >= 2) {
        recoverSilhouetteInteriors(data, origBytes, bgMask, queue, iw, ih, closeR);
      }
    }

    // 7D. OPT-IN WOVEN-PAPER INTERIOR CLEANER (runs AFTER Step 7C so dark-outlined cavity recovery never paints orange/gold sky back!)
    //     Strictly restricted to high-saturation paper chromaticity (sat >= 42, luma > 108) with rosy-skin guard.
    if (opts.allowWovenPaperBg && !isPureWhiteBg) {
      for (let p = 0; p < total; p++) {
        if (bgMask[p] === 1 || (protectMask && protectMask[p] === 1) || inkBarrier[p] === 1) continue;
        const i = p * 4;
        if (data[i + 3] < 80) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const satRatio = sat / Math.max(1, r);
        if (luma <= 108 || sat < 64 || satRatio < 0.42) continue;
        // Protect peach/rosy skin tones & pale cream skirts even on orange-tinted scans (dh_186, dh_199)
        if (!paperIsCoolPink && r > 178 && ((r - g >= 9 && b >= g - 4) || (b > 95 && b > g * 0.62))) continue;
        const sum = Math.max(1, r + g + b);
        const rn = r / sum;
        const gn = g / sum;
        const bn = b / sum;
        for (let k = 0; k < bgPalette.length; k++) {
          const ref = bgPalette[k];
          const refSat = Math.max(ref.r, ref.g, ref.b) - Math.min(ref.r, ref.g, ref.b);
          const refLuma = 0.299 * ref.r + 0.587 * ref.g + 0.114 * ref.b;
          if (refSat < 42) continue;
          const rSum = Math.max(1, ref.r + ref.g + ref.b);
          if (
            Math.abs(rn - ref.r / rSum) <= 0.055 &&
            Math.abs(gn - ref.g / rSum) <= 0.055 &&
            Math.abs(bn - ref.b / rSum) <= 0.055 &&
            Math.abs(luma - refLuma) <= 72
          ) {
            bgMask[p] = 1;
            data[i + 3] = 0;
            break;
          }
        }
      }
    }

    // 7E. OPT-IN FLATNESS-VERIFIED TRAPPED PAPER SLAB CLEANER (runs AFTER Step 7C so recovered cavities do not undo it!)
    //     NEVER run globally on human faces, pale garments, or animal bodies (it punches jagged holes
    //     into smooth skin matching warm Do paper, e.g. dh_027/037/038!).
    if (opts.clearFlatPaperSlabs === true && opts.clearTrappedPockets !== false && !isPureWhiteBg) {
      clearFlatBackgroundSlabs(
        data,
        bgMask,
        inkBarrier,
        gradMag,
        bgPalette,
        iw,
        ih,
        paperIsCoolPink,
        protectMask,
        Math.max(88, Math.floor(total * 0.002)),
      );
    }

    // 7F. OPT-IN BRIGHT CYAN-BLUE SKY REMOVER (e.g. dh_109, dh_145):
    //     Targets strictly vivid sky cyan (b - r >= 88, g >= 142, r < 110) while preserving
    //     indigo faces (g < 130), dark wave blues, white horses, and red/yellow/green robes.
    if (opts.clearCyanSkyBg) {
      for (let p = 0; p < total; p++) {
        if (bgMask[p] === 1 || (protectMask && protectMask[p] === 1)) continue;
        const i = p * 4;
        if (data[i + 3] < 80) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r < 110 && g >= 142 && b >= 182 && b - r >= 88 && g - r >= 55) {
          bgMask[p] = 1;
          data[i + 3] = 0;
        }
      }
    }

    // 7D. POST-RECOVERY TARGETED SEED-POINT BFS (runs AFTER Step 7B/7C so dark-outlined trapped pockets stay clear!)
    if (opts.postSeedBgPoints && opts.postSeedBgPoints.length > 0) {
      const postColors = floodSeedBgPoints(
        data,
        bgMask,
        inkBarrier,
        queue,
        iw,
        ih,
        w,
        h,
        boxL,
        boxT,
        opts.postSeedBgPoints,
        inkGuardLuma,
        paperIsCoolPink,
        protectMask,
      );
      if (postColors.length > 0) {
        defringeExtraColors = [...defringeExtraColors, ...postColors];
      }
    }

    // 8. Connected-Component Edge-Stick, Wireframe & Dust QC Filter
    labels.fill(0);
    const comps: CompMeta[] = [];
    let curLabel = 0;
    let largest = 0;

    for (let p = 0; p < total; p++) {
      if (bgMask[p] === 1 || labels[p] !== 0) continue;
      curLabel++;
      let cHead = 0;
      let cTail = 0;
      labels[p] = curLabel;
      queue[cTail++] = p;

      let cMinX = iw;
      let cMaxX = -1;
      let cMinY = ih;
      let cMaxY = -1;
      let satSum = 0;
      let lumaSum = 0;

      while (cHead < cTail) {
        const cur = queue[cHead++];
        const px = cur % iw;
        const py = (cur - px) / iw;
        if (px < cMinX) cMinX = px;
        if (px > cMaxX) cMaxX = px;
        if (py < cMinY) cMinY = py;
        if (py > cMaxY) cMaxY = py;

        const ci = cur * 4;
        const r = data[ci];
        const g = data[ci + 1];
        const b = data[ci + 2];
        satSum += Math.max(r, g, b) - Math.min(r, g, b);
        lumaSum += 0.299 * r + 0.587 * g + 0.114 * b;

        if (px > 0 && bgMask[cur - 1] === 0 && labels[cur - 1] === 0) {
          labels[cur - 1] = curLabel;
          queue[cTail++] = cur - 1;
        }
        if (px < iw - 1 && bgMask[cur + 1] === 0 && labels[cur + 1] === 0) {
          labels[cur + 1] = curLabel;
          queue[cTail++] = cur + 1;
        }
        if (py > 0 && bgMask[cur - iw] === 0 && labels[cur - iw] === 0) {
          labels[cur - iw] = curLabel;
          queue[cTail++] = cur - iw;
        }
        if (py < ih - 1 && bgMask[cur + iw] === 0 && labels[cur + iw] === 0) {
          labels[cur + iw] = curLabel;
          queue[cTail++] = cur + iw;
        }
      }

      if (cTail > largest) largest = cTail;
      comps.push({
        id: curLabel,
        size: cTail,
        minX: cMinX,
        minY: cMinY,
        maxX: cMaxX,
        maxY: cMaxY,
        satSum,
        lumaSum,
      });
    }

    const minKeep = Math.max(30, Math.floor(largest * 0.013));
    const discardIds = new Set<number>();

    for (const c of comps) {
      const cw = c.maxX - c.minX + 1;
      const ch = c.maxY - c.minY + 1;
      const aspect = cw / Math.max(1, ch);
      const avgSat = c.satSum / Math.max(1, c.size);
      const avgLuma = c.lumaSum / Math.max(1, c.size);
      const nearEdge =
        c.minX < iw * 0.14 ||
        c.maxX > iw * 0.86 ||
        c.minY < ih * 0.14 ||
        c.maxY > ih * 0.86;
      const isThinStick = aspect > 3.6 || aspect < 0.28;
      const fillRatio = c.size / Math.max(1, cw * ch);
      const isHollowWireframe = fillRatio < 0.21 && (cw > iw * 0.30 || ch > ih * 0.30);
      // Detached stray pure-white / cream paper scraps floating near margins (e.g. dh_061, dh_064, dh_085, dh_094)
      const isStrayWhiteBlob =
        c.size < largest * 0.055 && avgLuma > 205 && avgSat < 28 && nearEdge;
      // Detached outer monochrome calligraphy strips / corner frame brackets (avgSat < 30 protects colored chicks/frogs!)
      const isOuterSideStrip =
        !opts.skipFrameDetection &&
        avgSat < 32 &&
        (c.maxX < iw * 0.17 || c.minX > iw * 0.83) &&
        cw < iw * 0.14 &&
        c.size < largest * 0.16 &&
        fillRatio < 0.48;
      const isOuterTopBotStrip =
        !opts.skipFrameDetection &&
        avgSat < 32 &&
        (c.maxY < ih * 0.14 || c.minY > ih * 0.86) &&
        ch < ih * 0.12 &&
        c.size < largest * 0.14 &&
        (aspect > 2.6 || fillRatio < 0.45);
      const isCornerScrap =
        !opts.skipFrameDetection &&
        avgSat < 28 &&
        c.size < largest * 0.06 &&
        (c.minX < iw * 0.13 || c.maxX > iw * 0.87) &&
        (c.minY < ih * 0.13 || c.maxY > ih * 0.87);
      // Isolated severed ink fragments (e.g., floating detached foot/stroke like dh_008)
      const isIsolatedInkShard =
        !opts.skipFrameDetection &&
        c.size < largest * 0.025 &&
        avgLuma < 115 &&
        fillRatio < 0.42;

      // Protect genuine colorful sky/scene motifs (butterflies, soaring birds, red kites, small frogs)
      // from being purged by the monochrome dust threshold!
      const effectiveMinKeep = avgSat >= 32 ? Math.min(20, minKeep) : minKeep;
      if (
        c.size < effectiveMinKeep ||
        (nearEdge && isThinStick && c.size < largest * 0.45) ||
        isHollowWireframe ||
        isStrayWhiteBlob ||
        isOuterSideStrip ||
        isOuterTopBotStrip ||
        isCornerScrap ||
        isIsolatedInkShard
      ) {
        discardIds.add(c.id);
      }
    }

    // Atomic cluster-level calligraphy removal & detached flat paper-slab pruner
    const calligraphyDebris = findDetachedCalligraphyAndDebris(
      comps,
      labels,
      gradMag,
      largest,
      iw,
      ih,
      Boolean(opts.skipFrameDetection),
      Boolean(opts.preserveSmallSubjects),
    );
    calligraphyDebris.forEach((id) => discardIds.add(id));

    // Generalized straight wood/ink divider-stick pruner (removes residual scroll divider bars automatically)
    const dividerBars = findDetachedDividerBars(comps, largest, iw, ih);
    dividerBars.forEach((id) => discardIds.add(id));

    let keptPixels = 0;
    for (let p = 0; p < total; p++) {
      const lbl = labels[p];
      if (lbl > 0) {
        if (discardIds.has(lbl)) {
          bgMask[p] = 1;
          labels[p] = 0;
          data[p * 4 + 3] = 0;
        } else {
          keptPixels++;
        }
      }
    }

    // Trim residual thin straight woodblock frame lines & L-brackets clinging to trimmed outer rim
    if (!opts.skipFrameDetection) {
      const stubsRemoved = stripResidualFrameStubs(data, bgMask, labels, iw, ih);
      keptPixels = Math.max(0, keptPixels - stubsRemoved);
    }

    // 9. 1px Bright-White Halo Peel + Soft Anti-Fringe Edge Blending
    if (isPureWhiteBg || isNeutralPaper) {
      const fringeKill: number[] = [];
      const lumaThresh = clearInteriorMode === 'all' ? 204 : 220;
      const satThresh = clearInteriorMode === 'all' ? 28 : 20;
      for (let py = 1; py < ih - 1; py++) {
        const row = py * iw;
        for (let px = 1; px < iw - 1; px++) {
          const p = row + px;
          if (bgMask[p] === 1) continue;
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
            if (luma > lumaThresh && sat < satThresh) {
              fringeKill.push(p);
            }
          }
        }
      }
      for (let k = 0; k < fringeKill.length; k++) {
        const fp = fringeKill[k];
        bgMask[fp] = 1;
        labels[fp] = 0;
        data[fp * 4 + 3] = 0;
        keptPixels = Math.max(0, keptPixels - 1);
      }
    }

    const defringePalette =
      defringeExtraColors.length > 0 ? [...bgPalette, ...defringeExtraColors] : bgPalette;
    const erodePasses = opts.erodeFringePasses ?? 0;
    for (let ep = 0; ep < erodePasses; ep++) {
      const killed = erodePaleHaloEdges(data, bgMask, labels, defringePalette, iw, ih);
      keptPixels = Math.max(0, keptPixels - killed);
    }

    // Color-decontaminated anti-fringe edge despill (eliminates white/yellow/orange paper halos)
    const defringeCount = Math.max(1, opts.defringePasses ?? 1);
    for (let dp = 0; dp < defringeCount; dp++) {
      defringeCutoutEdges(data, bgMask, defringePalette, iw, ih);
    }

    // Opt-in boundary alpha anti-aliasing: smooths stair-stepped silhouette edges without softening interior pixels
    if (opts.antiAliasEdge) {
      const alphaCopy = new Uint8Array(total);
      for (let i = 0; i < total; i++) alphaCopy[i] = data[i * 4 + 3];
      for (let y = 1; y < ih - 1; y++) {
        for (let x = 1; x < iw - 1; x++) {
          const i = y * iw + x;
          const a0 = alphaCopy[i];
          if (a0 === 0) continue;
          const hasZeroNb =
            alphaCopy[i - 1] === 0 ||
            alphaCopy[i + 1] === 0 ||
            alphaCopy[i - iw] === 0 ||
            alphaCopy[i + iw] === 0;
          if (!hasZeroNb && a0 === 255) continue;
          const sum =
            alphaCopy[i - iw - 1] + 2 * alphaCopy[i - iw] + alphaCopy[i - iw + 1] +
            2 * alphaCopy[i - 1] + 4 * a0 + 2 * alphaCopy[i + 1] +
            alphaCopy[i + iw - 1] + 2 * alphaCopy[i + iw] + alphaCopy[i + iw + 1];
          data[i * 4 + 3] = Math.round(sum / 16);
        }
      }
    }

    const keptComps = comps.filter((c) => !discardIds.has(c.id));
    return { keptPixels, data, comps: keptComps, labelsCopy: new Int32Array(labels) };
  };

  let pass = runPass(baseTol);
  let opaqueRatio = pass.keptPixels / total;
  let qcPassed = opaqueRatio >= 0.075;

  if (!qcPassed) {
    pass = runPass(22);
    opaqueRatio = pass.keptPixels / total;
    qcPassed = opaqueRatio >= 0.065;
  }

  // Organic hand-torn Giấy Dó deckled silhouette for genuinely full-bleed scenic woodblock prints
  // so landscape plates blend harmoniously into the 3D world with ZERO harsh straight rectangle edges!
  const applyDeckledScrollEdge = (bytes: Uint8ClampedArray) => {
    const rad = Math.max(10, Math.round(Math.min(iw, ih) * 0.065));
    const edgeRim = Math.max(4, Math.round(Math.min(iw, ih) * 0.028));
    for (let py = 0; py < ih; py++) {
      const waveX = Math.sin(py * 0.14) * 2.2 + Math.cos(py * 0.37) * 1.1;
      for (let px = 0; px < iw; px++) {
        const idx = (py * iw + px) * 4 + 3;
        if (bytes[idx] === 0) continue;
        const waveY = Math.sin(px * 0.13) * 2.2 + Math.cos(px * 0.33) * 1.1;
        const distEdge = Math.min(px + waveX, iw - 1 - px + waveX, py + waveY, ih - 1 - py + waveY);
        if (distEdge < edgeRim * 0.45) {
          bytes[idx] = 0;
          continue;
        }
        const dx = px < rad ? rad - px : px >= iw - rad ? px - (iw - 1 - rad) : 0;
        const dy = py < rad ? rad - py : py >= ih - rad ? py - (ih - 1 - rad) : 0;
        if (dx > 0 && dy > 0) {
          const d = Math.hypot(dx, dy) + (waveX + waveY) * 0.35;
          if (d > rad) {
            bytes[idx] = 0;
          } else if (d > rad - 3.0) {
            bytes[idx] = Math.round(bytes[idx] * Math.max(0, (rad - d) / 3.0));
          }
        }
      }
    }
  };

  if (qcPassed) {
    baseData.data.set(pass.data);
    // If full-bleed scenic painting still fills >76% as a solid rectangle, apply gentle deckled woodblock silhouette
    if (!opts.skipFrameDetection && opaqueRatio > 0.76) {
      applyDeckledScrollEdge(baseData.data);
    }
    ictx.putImageData(baseData, 0, 0);
  } else {
    applyDeckledScrollEdge(baseData.data);
    ictx.putImageData(baseData, 0, 0);
  }

  // Helper to build a tightly cropped, bottom-aligned canvas for a set of component IDs (or all pixels)
  const renderTrimmedCanvas = (
    allowedIds: Set<number> | null,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): { canvas: HTMLCanvasElement; aspect: number } => {
    const trimW = Math.max(4, maxX - minX + 1);
    const trimH = Math.max(4, maxY - minY + 1);
    const padX = Math.max(3, Math.round(trimW * 0.025));
    const padTop = Math.max(3, Math.round(trimH * 0.025));
    const padBottom = 2;
    const outW = trimW + padX * 2;
    const outH = trimH + padTop + padBottom;

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d');
    if (!octx) return { canvas: out, aspect: outW / outH };

    if (!allowedIds) {
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(innerCanvas, minX, minY, trimW, trimH, padX, padTop, trimW, trimH);
    } else {
      const sliceImg = octx.createImageData(trimW, trimH);
      const dst = sliceImg.data;
      const srcBytes = baseData.data;
      const lbls = pass.labelsCopy;
      for (let y = 0; y < trimH; y++) {
        const syRow = (minY + y) * iw;
        const dyRow = y * trimW;
        for (let x = 0; x < trimW; x++) {
          const sp = syRow + minX + x;
          if (allowedIds.has(lbls[sp])) {
            const si = sp * 4;
            const di = (dyRow + x) * 4;
            dst[di] = srcBytes[si];
            dst[di + 1] = srcBytes[si + 1];
            dst[di + 2] = srcBytes[si + 2];
            dst[di + 3] = srcBytes[si + 3];
          }
        }
      }
      octx.putImageData(sliceImg, padX, padTop);
    }
    return { canvas: out, aspect: outW / outH };
  };

  // Compute overall tight bounding box
  const finalBytes = baseData.data;
  let allMinX = iw;
  let allMinY = ih;
  let allMaxX = -1;
  let allMaxY = -1;
  for (let py = 0; py < ih; py++) {
    for (let px = 0; px < iw; px++) {
      if (finalBytes[(py * iw + px) * 4 + 3] > 60) {
        if (px < allMinX) allMinX = px;
        if (px > allMaxX) allMaxX = px;
        if (py < allMinY) allMinY = py;
        if (py > allMaxY) allMaxY = py;
      }
    }
  }

  if (allMaxX <= allMinX || allMaxY <= allMinY) {
    return {
      canvas: innerCanvas,
      aspect: iw / ih,
      qcPassed,
      subjects: [{ canvas: innerCanvas, aspect: iw / ih, relCenterX: 0, relHeight: 1 }],
    };
  }

  const fullTrim = renderTrimmedCanvas(null, allMinX, allMinY, allMaxX, allMaxY);

  // 4. Enhanced Multi-Character Subject Splitter:
  //    Merges body parts of the same figure, cleanly separates distinct figures,
  //    AND splits wide touching multi-figure compositions along low-density vertical valleys!
  const subjects: ExtractedSubjectPiece[] = [];
  if (qcPassed && maxSubjects > 1 && pass.comps.length >= 1) {
    interface Cluster {
      ids: Set<number>;
      size: number;
      minX: number;
      minY: number;
      maxX: number;
      maxY: number;
    }

    const sorted = [...pass.comps].sort((a, b) => b.size - a.size);
    const clusters: Cluster[] = sorted.map((c) => ({
      ids: new Set([c.id]),
      size: c.size,
      minX: c.minX,
      minY: c.minY,
      maxX: c.maxX,
      maxY: c.maxY,
    }));

    // Tighter merge gap (1.8%) keeps limbs/hats attached while separating nearby distinct characters!
    const mergeGap = Math.max(4, Math.round(Math.max(iw, ih) * 0.018));
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          const a = clusters[i];
          const b = clusters[j];
          const gapX = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
          const gapY = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
          if (gapX <= mergeGap && gapY <= mergeGap) {
            b.ids.forEach((id) => a.ids.add(id));
            a.size += b.size;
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

    clusters.sort((a, b) => b.size - a.size);
    const largestClusterSize = clusters[0]?.size ?? 1;
    const minSubSize = Math.max(360, Math.floor(largestClusterSize * 0.14));

    const validClusters = clusters
      .filter((cl) => {
        if (cl.size < minSubSize) return false;
        const cw = cl.maxX - cl.minX + 1;
        const ch = cl.maxY - cl.minY + 1;
        const asp = cw / Math.max(1, ch);
        if (asp > 4.4 || asp < 0.18) return false;
        return true;
      })
      .slice(0, maxSubjects);

    const overallW = Math.max(1, allMaxX - allMinX + 1);
    const overallH = Math.max(1, allMaxY - allMinY + 1);

    // Helper: split a wide touching cluster along a deep vertical density valley (e.g. procession/pair touching at ground line)
    const trySplitWideCluster = (cl: Cluster): ExtractedSubjectPiece[] | null => {
      const cw = cl.maxX - cl.minX + 1;
      const ch = cl.maxY - cl.minY + 1;
      if (cw / Math.max(1, ch) < 1.44 || cw < Math.max(48, iw * 0.42)) return null;

      const colCounts = new Int32Array(cw);
      const srcBytes = baseData.data;
      const lbls = pass.labelsCopy;
      for (let x = 0; x < cw; x++) {
        let cnt = 0;
        const gx = cl.minX + x;
        for (let y = cl.minY; y <= cl.maxY; y++) {
          const sp = y * iw + gx;
          if (cl.ids.has(lbls[sp]) && srcBytes[sp * 4 + 3] > 60) cnt++;
        }
        colCounts[x] = cnt;
      }

      // Find deepest narrow waist inside [24%..76%] of width
      const lo = Math.floor(cw * 0.24);
      const hi = Math.floor(cw * 0.76);
      let bestX = -1;
      let bestVal = 1e9;
      for (let x = lo; x <= hi; x++) {
        // 3-column moving average to avoid single-pixel noise
        const avg = (colCounts[x - 1] + colCounts[x] + colCounts[x + 1]) / 3;
        if (avg < bestVal) {
          bestVal = avg;
          bestX = x;
        }
      }
      if (bestX < 0) return null;

      let leftPeak = 0;
      for (let x = 0; x < bestX; x++) if (colCounts[x] > leftPeak) leftPeak = colCounts[x];
      let rightPeak = 0;
      for (let x = bestX + 1; x < cw; x++) if (colCounts[x] > rightPeak) rightPeak = colCounts[x];

      const minPeak = Math.min(leftPeak, rightPeak);
      if (minPeak < ch * 0.34 || bestVal > minPeak * 0.22) return null;

      // Build left & right trimmed canvases
      const splitGx = cl.minX + bestX;
      const ranges: [number, number][] = [
        [cl.minX, splitGx - 1],
        [splitGx + 1, cl.maxX],
      ];
      const outPieces: ExtractedSubjectPiece[] = [];
      for (const [rx0, rx1] of ranges) {
        let pMinX = rx1;
        let pMaxX = rx0;
        let pMinY = cl.maxY;
        let pMaxY = cl.minY;
        let pxCnt = 0;
        for (let y = cl.minY; y <= cl.maxY; y++) {
          for (let x = rx0; x <= rx1; x++) {
            const sp = y * iw + x;
            if (cl.ids.has(lbls[sp]) && srcBytes[sp * 4 + 3] > 60) {
              pxCnt++;
              if (x < pMinX) pMinX = x;
              if (x > pMaxX) pMaxX = x;
              if (y < pMinY) pMinY = y;
              if (y > pMaxY) pMaxY = y;
            }
          }
        }
        if (pxCnt < minSubSize || pMaxX <= pMinX || pMaxY <= pMinY) return null;
        const piece = renderTrimmedCanvas(cl.ids, pMinX, pMinY, pMaxX, pMaxY);
        const cx = (pMinX + pMaxX) * 0.5;
        outPieces.push({
          canvas: piece.canvas,
          aspect: piece.aspect,
          relCenterX: (cx - allMinX) / overallW - 0.5,
          relHeight: Math.max(0.32, Math.min(1.0, (pMaxY - pMinY + 1) / overallH)),
        });
      }
      return outPieces;
    };

    if (validClusters.length >= 2) {
      validClusters.sort((a, b) => (a.minX + a.maxX) * 0.5 - (b.minX + b.maxX) * 0.5);
      for (const cl of validClusters) {
        if (subjects.length < maxSubjects - 1) {
          const split = trySplitWideCluster(cl);
          if (split) {
            subjects.push(...split);
            continue;
          }
        }
        if (subjects.length >= maxSubjects) break;
        const piece = renderTrimmedCanvas(cl.ids, cl.minX, cl.minY, cl.maxX, cl.maxY);
        const cx = (cl.minX + cl.maxX) * 0.5;
        const relCenterX = (cx - allMinX) / overallW - 0.5;
        const relHeight = Math.max(0.32, Math.min(1.0, (cl.maxY - cl.minY + 1) / overallH));
        subjects.push({
          canvas: piece.canvas,
          aspect: piece.aspect,
          relCenterX,
          relHeight,
        });
      }
    } else if (validClusters.length === 1) {
      const split = trySplitWideCluster(validClusters[0]);
      if (split) {
        subjects.push(...split);
      }
    }
  }

  if (subjects.length === 0) {
    subjects.push({
      canvas: fullTrim.canvas,
      aspect: fullTrim.aspect,
      relCenterX: 0,
      relHeight: 1.0,
    });
  }

  return {
    canvas: fullTrim.canvas,
    aspect: fullTrim.aspect,
    qcPassed,
    subjects,
  };
}

// ============================================================================
// INDEXEDDB PERSISTENCE FOR USER-UPLOADED ORIGINAL PAINTING CUTOUTS
// ============================================================================

const DB_NAME = 'dongho_original_cutouts_db';
const STORE_NAME = 'cutouts_v2';

function openCutoutDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveUserCutoutDataUrl(
  motifKey: string,
  dataUrl: string,
): Promise<void> {
  try {
    const db = await openCutoutDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, motifKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Gracefully ignore persistence errors in private browsing
  }
}

export async function deleteUserCutoutDataUrl(motifKey: string): Promise<void> {
  try {
    const db = await openCutoutDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(motifKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

export async function loadAllUserCutoutDataUrls(): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  try {
    const db = await openCutoutDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            result[cursor.key] = cursor.value;
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Return empty map cleanly
  }
  return result;
}
