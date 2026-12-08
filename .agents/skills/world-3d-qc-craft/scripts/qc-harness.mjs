#!/usr/bin/env node
/**
 * Dreamerize Universal 3D World QC & Telemetry Harness (`qc-harness.mjs`)
 *
 * Works on ANY Dreamerize map slug (vietnam-heritage, ghibli-valley, misty-forest, etc.).
 *
 * Modes:
 *   --mode=audit     Runtime WebGL telemetry, scene triangles, floating-mesh pre-scan,
 *                    flat/glossy material audit, primitive foliage check, and console error log.
 *   --mode=grid      Automatic N×N grid computed from `space.getWanderBounds()` with ground-safe elevation.
 *   --mode=pois      Captures ALL POIs from `space.getPointsOfInterest()`, detects occluded cameras &
 *                    color/exposure flags, and captures an unobstructed fallback angle on occlusion.
 *   --mode=cinematic Walk-everywhere 360° compass (N/E/S/W at eye height 1.75m) + 2 "Look-Up Awe"
 *                    upward hero shots (+26°/+28° pitch) + full color/lighting/contrast telemetry.
 *   --mode=objects    Captures close-up proof shots for a JSON target list (`--targets=file.json`).
 *                     Targets with `"multiAngle": true` emit 3 views: hero, ground (low gap check), detail.
 *   --mode=compare    Stitches matching images from `--before=<dir>` and `--after=<dir>` into
 *                     side-by-side BEFORE | AFTER comparison proof strips in `--out=<dir>`.
 *   --mode=refcompare Stitches REAL PHOTO REFERENCE | 3D RENDER side-by-side 1:1 plates from
 *                     `--ref-dir=<real_life_refs>` (with manifest.json) + `--renders=<poi-dir>`
 *                     (or explicit `--pairs=<pairs.json>`).
 *
 * Examples:
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs --map=vietnam-heritage --mode=audit --out=test-results/qc/audit
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs --map=vietnam-heritage --mode=grid --grid=4 --out=test-results/qc/grid
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs --map=vietnam-heritage --mode=pois --out=test-results/qc/pois
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs --map=vietnam-heritage --mode=objects --targets=targets.json --out=test-results/qc/proofs
 *   node .agents/skills/world-3d-qc-craft/scripts/qc-harness.mjs --mode=compare --before=dirA --after=dirB --out=dirCompare
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

function parseArgs(argv) {
  const opts = {
    map: 'vietnam-heritage',
    mode: 'audit',
    out: `test-results/qc-harness/run-${Date.now()}`,
    baseUrl: 'http://localhost:5173',
    grid: 3,
    width: 1152,
    height: 648,
    quality: 84,
    filter: '',
    targets: '',
    spots: '',
    limit: 5,
    before: '',
    after: '',
    refDir: '',
    renders: '',
    pairs: '',
    timeoutMs: 60000,
    settleMs: 320,
  };
  for (const arg of argv) {
    if (arg.startsWith('--map=')) opts.map = arg.slice(6);
    else if (arg.startsWith('--mode=')) opts.mode = arg.slice(7);
    else if (arg.startsWith('--out=')) opts.out = arg.slice(6);
    else if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice(11).replace(/\/+$/, '');
    else if (arg.startsWith('--grid=')) opts.grid = Math.max(2, Math.min(6, Number(arg.slice(7)) || 3));
    else if (arg.startsWith('--width=')) opts.width = Number(arg.slice(8)) || 1152;
    else if (arg.startsWith('--height=')) opts.height = Number(arg.slice(9)) || 648;
    else if (arg.startsWith('--quality=')) opts.quality = Number(arg.slice(10)) || 84;
    else if (arg.startsWith('--filter=')) opts.filter = arg.slice(9).toLowerCase();
    else if (arg.startsWith('--targets=')) opts.targets = arg.slice(10);
    else if (arg.startsWith('--spots=')) opts.spots = arg.slice(8);
    else if (arg.startsWith('--limit=')) opts.limit = Math.max(1, Number(arg.slice(8)) || 5);
    else if (arg.startsWith('--before=')) opts.before = arg.slice(9);
    else if (arg.startsWith('--after=')) opts.after = arg.slice(8);
    else if (arg.startsWith('--ref-dir=')) opts.refDir = arg.slice(10);
    else if (arg.startsWith('--renders=')) opts.renders = arg.slice(10);
    else if (arg.startsWith('--pairs=')) opts.pairs = arg.slice(8);
    else if (arg.startsWith('--timeout=')) opts.timeoutMs = Number(arg.slice(10)) || 60000;
    else if (arg.startsWith('--settle=')) opts.settleMs = Number(arg.slice(9)) || 320;
  }
  return opts;
}

function slugify(str) {
  return String(str || 'shot')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

async function launchBrowser() {
  const launchArgs = [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ];
  try {
    return await chromium.launch({ channel: 'chrome', headless: true, args: launchArgs });
  } catch {
    return await chromium.launch({ headless: true, args: launchArgs });
  }
}

async function openMapPage(browser, opts) {
  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err?.message || String(err)));

  await page.goto(`${opts.baseUrl}/space/${opts.map}`, {
    waitUntil: 'domcontentloaded',
    timeout: opts.timeoutMs,
  });

  await page.waitForFunction(
    (expectedSlug) => {
      const engine = window.__spaceEngine;
      const space = engine?.getActiveSpace?.();
      const canvas = document.querySelector('#space-canvas, canvas');
      return !!engine && space?.slug === expectedSlug && !!canvas;
    },
    opts.map,
    { timeout: opts.timeoutMs }
  );

  // Set ultra quality, disable auto-pan/cinematic drift, and strip HUD for pure 3D captures
  await page.evaluate(() => {
    const engine = window.__spaceEngine;
    const cc = window.__cameraController;
    engine?.setQualityTier?.('ultra');
    cc?.setAutoPan360?.(false);
    cc?.setCinematicMode?.(false);
    const style = document.createElement('style');
    style.id = '__qc_harness_hud_hide';
    style.textContent = `
      body * { visibility: hidden !important; }
      canvas {
        visibility: visible !important;
        position: fixed !important;
        inset: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        z-index: 99999 !important;
        filter: none !important;
      }
    `;
    document.head.appendChild(style);
  });

  await page.waitForTimeout(1400);
  return { context, page, consoleErrors, pageErrors };
}

async function teleportCamera(page, pos, lookAt, settleMs) {
  const info = await page.evaluate(({ p, l }) => {
    const engine = window.__spaceEngine;
    const space = engine.getActiveSpace();
    const cam = engine.getCamera();
    const cc = window.__cameraController;

    const pVec = cam.position.clone().set(p.x, p.y, p.z);
    const lVec = cam.position.clone().set(l.x, l.y, l.z);

    if (cc?.teleportTo) {
      cc.teleportTo(pVec, lVec, { preservePerch: true, switchToFirstPerson: true });
    } else {
      cam.position.copy(pVec);
      cam.lookAt(lVec);
      cam.updateMatrixWorld(true);
    }

    // Pump scene updates so ZoneStreamer & LODs settle at the new camera position
    for (let i = 0; i < 6; i++) {
      space.update?.(0.016, i * 0.016, cam);
    }
    const groundY = Number(space.getGroundHeight?.(p.x, p.z) ?? 0);
    return {
      camPos: { x: cam.position.x, y: cam.position.y, z: cam.position.z },
      groundY: Number.isFinite(groundY) ? groundY : 0,
    };
  }, { p: pos, l: lookAt });

  await page.waitForTimeout(settleMs);
  return info;
}

/**
 * Analyzes an actual captured screenshot Buffer (guaranteed accurate even when WebGLRenderer
 * uses preserveDrawingBuffer: false!) for luminance, contrast, white/black clipping, saturation,
 * warm/cool color balance, and camera occlusion.
 */
async function analyzeScreenshotBuffer(page, imgBuffer) {
  const b64 = imgBuffer.toString('base64');
  return page.evaluate(async (jpegB64) => {
    try {
      const img = await new Promise((res, rej) => {
        const el = new Image();
        el.onload = () => res(el);
        el.onerror = rej;
        el.src = `data:image/jpeg;base64,${jpegB64}`;
      });
      const w = 80;
      const h = 45;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let sum = 0;
      let sumSq = 0;
      let darkCount = 0;
      let clipWhite = 0;
      let clipBlack = 0;
      let sumSat = 0;
      let neonCount = 0;
      let warmCount = 0;
      let coolCount = 0;
      const n = w * h;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum += luma;
        sumSq += luma * luma;
        if (luma < 18) darkCount++;
        if (luma < 10) clipBlack++;
        if (r > 246 && g > 246 && b > 246) clipWhite++;

        const rn = r / 255;
        const gn = g / 255;
        const bn = b / 255;
        const mx = Math.max(rn, gn, bn);
        const mn = Math.min(rn, gn, bn);
        const delta = mx - mn;
        const sat = mx > 0.001 ? delta / mx : 0;
        sumSat += sat;
        if (sat > 0.84 && mx > 0.45) neonCount++;
        if (r > b + 14) warmCount++;
        else if (b > r + 14) coolCount++;
      }
      const mean = sum / n;
      const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      const darkRatio = darkCount / n;
      const clipWhitePct = Number(((clipWhite / n) * 100).toFixed(1));
      const clipBlackPct = Number(((clipBlack / n) * 100).toFixed(1));
      const meanSat = Number((sumSat / n).toFixed(3));
      const neonOverSatPct = Number(((neonCount / n) * 100).toFixed(1));
      const warmCoolRatio = Number((warmCount / Math.max(1, coolCount)).toFixed(2));
      const occluded = darkRatio > 0.72 || std < 14.0;

      const flags = [];
      if (occluded) flags.push('CAMERA_OCCLUDED');
      if (clipWhitePct > 8.0) flags.push('BLOWN_OUT_WHITE');
      if (clipBlackPct > 28.0) flags.push('CRUSHED_BLACK');
      if (!occluded && std < 20.0) flags.push('FLAT_CONTRAST');
      if (neonOverSatPct > 12.0) flags.push('NEON_OVERSATURATED');

      return {
        occluded,
        meanLuma: Number(mean.toFixed(1)),
        stdLuma: Number(std.toFixed(1)),
        darkRatio: Number(darkRatio.toFixed(3)),
        clipWhitePct,
        clipBlackPct,
        meanSat,
        neonOverSatPct,
        warmCoolRatio,
        flags,
      };
    } catch {
      return {
        occluded: false,
        meanLuma: -1,
        stdLuma: -1,
        darkRatio: 0,
        clipWhitePct: 0,
        clipBlackPct: 0,
        meanSat: 0,
        neonOverSatPct: 0,
        warmCoolRatio: 1,
        flags: [],
      };
    }
  }, b64);
}

async function runAuditMode(page, opts, consoleErrors, pageErrors) {
  const report = await page.evaluate(() => {
    const engine = window.__spaceEngine;
    const space = engine.getActiveSpace();
    const renderer = engine.getRenderer();
    const scene = engine.getScene?.() || space.scene || space.getScene?.();

    const safeGround = (x, z) => {
      try {
        const y = Number(space.getGroundHeight?.(x, z));
        return Number.isFinite(y) ? y : 0;
      } catch {
        return 0;
      }
    };

    const renderInfo = {
      calls: renderer?.info?.render?.calls ?? -1,
      triangles: renderer?.info?.render?.triangles ?? -1,
      geometries: renderer?.info?.memory?.geometries ?? -1,
      textures: renderer?.info?.memory?.textures ?? -1,
      programs: renderer?.info?.programs?.length ?? -1,
    };

    const flatUntexturedMaterials = [];
    const glossyNaturalMaterials = [];
    const floatingSuspects = [];
    const primitiveFoliageSuspects = [];
    const seenMatIds = new Set();

    let meshCount = 0;
    let instancedMeshCount = 0;
    let totalInstances = 0;
    let sceneTriangles = 0;

    const naturalRe = /(rock|stone|karst|cliff|moss|grass|leaf|leaves|foliage|tree|canopy|bark|earth|ground|sand|mud|dirt|banyan|kapok|fern|bush|shrub|reed|coral|mountain)/i;
    const foliageRe = /(leaf|leaves|foliage|canopy|tree|bush|shrub|crown|banyan|kapok|pine|palm)/i;
    const skipFloatRe = /(sky|cloud|sun|moon|star|fog|bird|egret|boid|lantern|mote|particle|smoke|incense|water|lake|ocean|river|flag|cable|beam|roof|finial|aura|halo|wing|pet|boat|junk|sampan|bridge|hand|arch)/i;

    if (scene && typeof scene.traverse === 'function') {
      scene.updateMatrixWorld(true);
      scene.traverse((obj) => {
        if (!obj.isMesh || !obj.visible) return;
        meshCount++;
        const geo = obj.geometry;
        const baseTris = geo
          ? geo.index
            ? Math.floor(geo.index.count / 3)
            : Math.floor((geo.attributes?.position?.count ?? 0) / 3)
          : 0;
        if (obj.isInstancedMesh) {
          instancedMeshCount++;
          const instCount = Math.max(0, obj.count ?? 0);
          totalInstances += instCount;
          sceneTriangles += baseTris * instCount;
        } else {
          sceneTriangles += baseTris;
        }

        const objName = obj.name || obj.parent?.name || '(unnamed)';

        // 1. Material craft audit
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || seenMatIds.has(mat.uuid)) continue;
          seenMatIds.add(mat.uuid);
          if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
            const hasTex = !!(mat.map || mat.normalMap || mat.bumpMap || mat.roughnessMap || mat.alphaMap);
            const hasCustomShader =
              typeof mat.onBeforeCompile === 'function' &&
              mat.onBeforeCompile.toString().length > 45;
            const matLabel = `${mat.name || '(anon)'} on ${objName}`;
            if (!hasTex && !hasCustomShader && !mat.emissiveIntensity) {
              flatUntexturedMaterials.push({
                mesh: objName,
                material: mat.name || '(unnamed)',
                vertexColors: !!mat.vertexColors,
                roughness: mat.roughness,
                color: mat.color ? `#${mat.color.getHexString()}` : null,
              });
            }
            if (naturalRe.test(matLabel) && typeof mat.roughness === 'number' && mat.roughness < 0.65) {
              glossyNaturalMaterials.push({
                mesh: objName,
                material: mat.name || '(unnamed)',
                roughness: Number(mat.roughness.toFixed(2)),
              });
            }
          }
        }

        // 2. Primitive foliage check
        if (geo && foliageRe.test(objName) && !obj.isInstancedMesh) {
          const geoType = geo.type || '';
          const verts = geo.attributes?.position?.count ?? 0;
          if (/^(ConeGeometry|SphereGeometry|BoxGeometry|CylinderGeometry)$/i.test(geoType)) {
            primitiveFoliageSuspects.push({ mesh: objName, geoType, verts });
          }
        }

        // 3. Bounding-box ground-clearance floating suspect check (for grounded non-instanced static meshes)
        if (geo && !obj.isInstancedMesh && !skipFloatRe.test(objName)) {
          if (!geo.boundingBox) geo.computeBoundingBox();
          if (geo.boundingBox && !geo.boundingBox.isEmpty()) {
            const box = geo.boundingBox.clone().applyMatrix4(obj.matrixWorld);
            const sx = box.max.x - box.min.x;
            const sy = box.max.y - box.min.y;
            const sz = box.max.z - box.min.z;
            // Ignore huge landscape chunks (> 180m) or tiny micro parts (< 0.25m)
            if (sx > 0.25 && sx < 180 && sz > 0.25 && sz < 180 && sy > 0.25) {
              const cx = (box.min.x + box.max.x) * 0.5;
              const cz = (box.min.z + box.max.z) * 0.5;
              const groundY = safeGround(cx, cz);
              const clearance = box.min.y - groundY;
              // Flag if sitting 0.35m..14m cleanly above terrain (not high sky objects)
              if (clearance > 0.35 && clearance < 14.0 && groundY > 0.2) {
                floatingSuspects.push({
                  mesh: objName,
                  center: [Number(cx.toFixed(1)), Number(cz.toFixed(1))],
                  minY: Number(box.min.y.toFixed(2)),
                  groundY: Number(groundY.toFixed(2)),
                  clearanceM: Number(clearance.toFixed(2)),
                  size: [Number(sx.toFixed(1)), Number(sy.toFixed(1)), Number(sz.toFixed(1))],
                });
              }
            }
          }
        }
      });
    }

    floatingSuspects.sort((a, b) => b.clearanceM - a.clearanceM);

    return {
      slug: space.slug,
      renderInfo: {
        ...renderInfo,
        visibleSceneMeshes: meshCount,
        instancedMeshes: instancedMeshCount,
        totalInstances,
        sceneTriangles,
      },
      meshCount,
      instancedMeshCount,
      summary: {
        flatUntexturedMaterialCount: flatUntexturedMaterials.length,
        glossyNaturalMaterialCount: glossyNaturalMaterials.length,
        primitiveFoliageSuspectCount: primitiveFoliageSuspects.length,
        floatingSuspectCount: floatingSuspects.length,
      },
      flatUntexturedMaterials: flatUntexturedMaterials.slice(0, 60),
      glossyNaturalMaterials: glossyNaturalMaterials.slice(0, 40),
      primitiveFoliageSuspects: primitiveFoliageSuspects.slice(0, 40),
      floatingSuspects: floatingSuspects.slice(0, 60),
    };
  });

  report.consoleErrors = consoleErrors;
  report.pageErrors = pageErrors;

  const outPath = path.join(opts.out, 'audit-report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(
    `[AUDIT ${opts.map}] meshes=${report.renderInfo.visibleSceneMeshes} sceneTris=${report.renderInfo.sceneTriangles} ` +
      `instances=${report.renderInfo.totalInstances} flatMats=${report.summary.flatUntexturedMaterialCount} ` +
      `glossyNat=${report.summary.glossyNaturalMaterialCount} floatSuspects=${report.summary.floatingSuspectCount} ` +
      `errors=${consoleErrors.length + pageErrors.length}`
  );
  console.log(`Saved audit report to ${outPath}`);
}

async function runGridMode(page, opts, consoleErrors, pageErrors) {
  const bounds = await page.evaluate(() => {
    const space = window.__spaceEngine.getActiveSpace();
    const b = space.getWanderBounds?.();
    const r = Math.min(b?.radius ?? 480, 560);
    return {
      cx: b?.center?.x ?? 0,
      cz: b?.center?.z ?? 0,
      rx: r * 0.85,
      rz: r * 0.85,
    };
  });

  const n = opts.grid;
  const manifest = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const fx = n === 1 ? 0 : (col / (n - 1)) * 2 - 1;
      const fz = n === 1 ? 0 : (row / (n - 1)) * 2 - 1;
      const x = bounds.cx + fx * bounds.rx;
      const z = bounds.cz + fz * bounds.rz;
      const lookX = bounds.cx + fx * bounds.rx * 0.45;
      const lookZ = bounds.cz + fz * bounds.rz * 0.45;

      const groundY = await page.evaluate(({ gx, gz }) => {
        const y = Number(window.__spaceEngine.getActiveSpace().getGroundHeight?.(gx, gz) ?? 0);
        return Number.isFinite(y) ? y : 0;
      }, { gx: x, gz: z });

      const lookGroundY = await page.evaluate(({ gx, gz }) => {
        const y = Number(window.__spaceEngine.getActiveSpace().getGroundHeight?.(gx, gz) ?? 0);
        return Number.isFinite(y) ? y : 0;
      }, { gx: lookX, gz: lookZ });

      const id = `grid_r${row}_c${col}`;
      if (opts.filter && !id.includes(opts.filter)) continue;

      const pos = { x, y: Math.max(groundY + 34, 38), z };
      const lookAt = { x: lookX, y: Math.max(lookGroundY + 6, 8), z: lookZ };
      await teleportCamera(page, pos, lookAt, opts.settleMs);

      const file = `${id}.jpg`;
      const buf = await page.screenshot({ path: path.join(opts.out, file), type: 'jpeg', quality: opts.quality });
      const occ = await analyzeScreenshotBuffer(page, buf);
      manifest.push({ id, file, pos, lookAt, occlusion: occ });
      console.log(`Captured ${file} (luma=${occ.meanLuma}, std=${occ.stdLuma}, occluded=${occ.occluded})`);
    }
  }

  fs.writeFileSync(path.join(opts.out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(opts.out, 'errors.json'), JSON.stringify({ consoleErrors, pageErrors }, null, 2));
}

async function runPoisMode(page, opts, consoleErrors, pageErrors) {
  const pois = await page.evaluate(() => {
    const space = window.__spaceEngine.getActiveSpace();
    return (space.getPointsOfInterest?.() || []).map((p, idx) => ({
      idx,
      name: p.name,
      position: { x: p.position.x, y: p.position.y, z: p.position.z },
      lookAt: p.lookAt ? { x: p.lookAt.x, y: p.lookAt.y, z: p.lookAt.z } : null,
    }));
  });

  const manifest = [];
  let occludedCount = 0;

  for (const poi of pois) {
    const slug = `${String(poi.idx + 1).padStart(2, '0')}_${slugify(poi.name)}`;
    if (opts.filter && !slug.includes(opts.filter)) continue;

    const lookAt = poi.lookAt || {
      x: poi.position.x,
      y: poi.position.y - 2,
      z: poi.position.z - 22,
    };

    await teleportCamera(page, poi.position, lookAt, opts.settleMs);
    const file = `${slug}.jpg`;
    const buf = await page.screenshot({ path: path.join(opts.out, file), type: 'jpeg', quality: opts.quality });
    const occ = await analyzeScreenshotBuffer(page, buf);

    let fallbackFile = null;
    if (occ.occluded) {
      occludedCount++;
      // Retract camera backward along view ray and elevate +12m to escape terrain/beam occlusion
      const dx = poi.position.x - lookAt.x;
      const dz = poi.position.z - lookAt.z;
      const len = Math.max(1, Math.hypot(dx, dz));
      const fallbackPos = {
        x: poi.position.x + (dx / len) * 14,
        y: poi.position.y + 12,
        z: poi.position.z + (dz / len) * 14,
      };
      await teleportCamera(page, fallbackPos, lookAt, opts.settleMs);
      fallbackFile = `${slug}_unoccluded.jpg`;
      await page.screenshot({ path: path.join(opts.out, fallbackFile), type: 'jpeg', quality: opts.quality });
      console.log(`Captured ${file} [OCCLUDED -> fallback ${fallbackFile}]`);
    } else {
      console.log(`Captured ${file}`);
    }

    manifest.push({
      idx: poi.idx + 1,
      name: poi.name,
      file,
      fallbackFile,
      pos: poi.position,
      lookAt,
      occlusion: occ,
    });
  }

  fs.writeFileSync(path.join(opts.out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(opts.out, 'errors.json'), JSON.stringify({ consoleErrors, pageErrors }, null, 2));
  console.log(`Done! Captured ${manifest.length} POIs (${occludedCount} occluded with fallbacks) to ${opts.out}`);
}

/**
 * Walk-Everywhere 360° Compass & "Look-Up Awe" Cinematography Mode:
 * Stands at human eye height (groundY + 1.75m) at spawn + evenly distributed walkable POIs
 * (or custom `--spots=file.json`) and captures 4 compass horizons (N/E/S/W) + 2 upward
 * hero gazes (+26°/+28° pitch) with full color, contrast, exposure & occlusion telemetry.
 */
async function runCinematicMode(page, opts, consoleErrors, pageErrors) {
  let spots = [];
  if (opts.spots && fs.existsSync(opts.spots)) {
    spots = JSON.parse(fs.readFileSync(opts.spots, 'utf8'));
  } else {
    spots = await page.evaluate((limit) => {
      const space = window.__spaceEngine.getActiveSpace();
      const safeGround = (x, z) => {
        const y = Number(space.getGroundHeight?.(x, z) ?? 0);
        return Number.isFinite(y) ? y : 0;
      };
      const out = [];
      const spawn = space.getSpawnPoint?.();
      if (spawn?.position) {
        out.push({
          id: '00_spawn',
          name: 'Spawn Plaza',
          x: spawn.position.x,
          z: spawn.position.z,
          heroYaw: spawn.lookAt
            ? Math.atan2(spawn.lookAt.x - spawn.position.x, spawn.lookAt.z - spawn.position.z)
            : Math.PI,
        });
      }
      const pois = space.getPointsOfInterest?.() || [];
      const remaining = Math.max(0, limit - out.length);
      if (pois.length > 0 && remaining > 0) {
        const step = Math.max(1, Math.floor(pois.length / remaining));
        for (let i = 0; i < pois.length && out.length < limit; i += step) {
          const p = pois[i];
          const gy = safeGround(p.position.x, p.position.z);
          // Skip submerged underwater coordinates for walkable foot-level checks
          if (gy < 0.05) continue;
          const heroYaw = p.lookAt
            ? Math.atan2(p.lookAt.x - p.position.x, p.lookAt.z - p.position.z)
            : 0;
          out.push({
            id: `${String(i + 1).padStart(2, '0')}_${p.name}`,
            name: p.name,
            x: p.position.x,
            z: p.position.z,
            heroYaw,
          });
        }
      }
      return out;
    }, opts.limit);
  }

  const report = [];
  let flaggedFrames = 0;

  for (const spot of spots) {
    const slug = slugify(spot.id || spot.name);
    if (opts.filter && !slug.includes(opts.filter)) continue;

    const gy = await page.evaluate(({ x, z }) => {
      const y = Number(window.__spaceEngine.getActiveSpace().getGroundHeight?.(x, z) ?? 0);
      return Number.isFinite(y) ? y : 0;
    }, { x: spot.x, z: spot.z });

    const eyeY = gy + (spot.eyeHeight ?? 1.75);
    const dist = 35;
    const heroYaw = spot.heroYaw ?? Math.PI;

    // 4 Compass eye-level horizons + 2 upward "Look-Up Awe" hero tilts (+26° & +28° pitch)
    const angles = [
      { tag: 'N', yaw: Math.PI, pitchDeg: 3 },
      { tag: 'E', yaw: Math.PI * 0.5, pitchDeg: 3 },
      { tag: 'S', yaw: 0, pitchDeg: 3 },
      { tag: 'W', yaw: -Math.PI * 0.5, pitchDeg: 3 },
      { tag: 'lookup_hero', yaw: heroYaw, pitchDeg: 26 },
      { tag: 'lookup_alt', yaw: heroYaw + Math.PI * 0.65, pitchDeg: 28 },
    ];

    const spotShots = [];
    for (const a of angles) {
      const pitchRad = (a.pitchDeg * Math.PI) / 180;
      const horiz = Math.cos(pitchRad) * dist;
      const pos = { x: spot.x, y: eyeY, z: spot.z };
      const lookAt = {
        x: spot.x + Math.sin(a.yaw) * horiz,
        y: eyeY + Math.sin(pitchRad) * dist,
        z: spot.z + Math.cos(a.yaw) * horiz,
      };
      await teleportCamera(page, pos, lookAt, opts.settleMs);
      const file = `${slug}_${a.tag}.jpg`;
      const buf = await page.screenshot({ path: path.join(opts.out, file), type: 'jpeg', quality: opts.quality });
      const metrics = await analyzeScreenshotBuffer(page, buf);
      if (metrics.flags.length > 0) flaggedFrames++;
      spotShots.push({ tag: a.tag, pitchDeg: a.pitchDeg, file, metrics });
      const flagStr = metrics.flags.length ? ` [${metrics.flags.join(',')}]` : '';
      console.log(
        `Captured ${file} (luma=${metrics.meanLuma} std=${metrics.stdLuma} sat=${metrics.meanSat} warm/cool=${metrics.warmCoolRatio})${flagStr}`
      );
    }

    report.push({
      id: slug,
      name: spot.name || slug,
      position: { x: Number(spot.x.toFixed(1)), y: Number(eyeY.toFixed(2)), z: Number(spot.z.toFixed(1)) },
      shots: spotShots,
    });
  }

  const outPath = path.join(opts.out, 'cinematic-report.json');
  fs.writeFileSync(outPath, JSON.stringify({ map: opts.map, flaggedFrames, spots: report, consoleErrors, pageErrors }, null, 2));
  console.log(`Cinematic 360° & Look-Up Awe audit complete: ${report.length} spots, ${flaggedFrames} flagged frames -> ${outPath}`);
}

async function runObjectsMode(page, opts, consoleErrors, pageErrors) {
  if (!opts.targets || !fs.existsSync(opts.targets)) {
    throw new Error(`--mode=objects requires an existing --targets=<path.json> file`);
  }
  const targets = JSON.parse(fs.readFileSync(opts.targets, 'utf8'));
  const pois = await page.evaluate(() => {
    const space = window.__spaceEngine.getActiveSpace();
    return (space.getPointsOfInterest?.() || []).map((p) => ({
      name: p.name,
      position: { x: p.position.x, y: p.position.y, z: p.position.z },
      lookAt: p.lookAt ? { x: p.lookAt.x, y: p.lookAt.y, z: p.lookAt.z } : null,
    }));
  });

  const manifest = [];
  for (const t of targets) {
    if (opts.filter && !slugify(t.id).includes(opts.filter)) continue;

    let heroPos;
    let lookAt;
    if (t.poiIndex !== undefined && pois[t.poiIndex]) {
      heroPos = { ...pois[t.poiIndex].position };
      lookAt = { ...(pois[t.poiIndex].lookAt || { x: heroPos.x, y: heroPos.y - 2, z: heroPos.z - 20 }) };
    } else {
      const gy = await page.evaluate(({ x, z }) => {
        const y = Number(window.__spaceEngine.getActiveSpace().getGroundHeight?.(x, z) ?? 0);
        return Number.isFinite(y) ? y : 0;
      }, { x: t.pos[0], z: t.pos[2] });
      const py = t.groundOffset !== undefined ? gy + t.groundOffset : t.pos[1];
      heroPos = { x: t.pos[0], y: py, z: t.pos[2] };
      lookAt = { x: t.lookAt[0], y: t.lookAt[1], z: t.lookAt[2] };
    }

    const shotsToTake = [{ suffix: '', pos: heroPos, lookAt }];
    if (t.multiAngle) {
      // Low ground-contact shot to expose any floating gap
      const groundAtCam = await page.evaluate(({ x, z }) => {
        const y = Number(window.__spaceEngine.getActiveSpace().getGroundHeight?.(x, z) ?? 0);
        return Number.isFinite(y) ? y : 0;
      }, { x: heroPos.x, z: heroPos.z });
      shotsToTake.push({
        suffix: '_ground',
        pos: { x: heroPos.x, y: groundAtCam + 0.65, z: heroPos.z },
        lookAt: { x: lookAt.x, y: groundAtCam + 1.1, z: lookAt.z },
      });
      // Closer detail shot (45% closer along view vector)
      shotsToTake.push({
        suffix: '_detail',
        pos: {
          x: heroPos.x + (lookAt.x - heroPos.x) * 0.42,
          y: heroPos.y + (lookAt.y - heroPos.y) * 0.35,
          z: heroPos.z + (lookAt.z - heroPos.z) * 0.42,
        },
        lookAt,
      });
    }

    for (const s of shotsToTake) {
      const file = `${slugify(t.id)}${s.suffix}.jpg`;
      await teleportCamera(page, s.pos, s.lookAt, opts.settleMs);
      const buf = await page.screenshot({ path: path.join(opts.out, file), type: 'jpeg', quality: opts.quality });
      const occ = await analyzeScreenshotBuffer(page, buf);
      manifest.push({ id: `${t.id}${s.suffix}`, name: t.name || t.id, file, pos: s.pos, lookAt: s.lookAt, occlusion: occ });
      console.log(`Captured ${file}`);
    }
  }

  fs.writeFileSync(path.join(opts.out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(opts.out, 'errors.json'), JSON.stringify({ consoleErrors, pageErrors }, null, 2));
}

async function runCompareMode(browser, opts) {
  if (!opts.before || !opts.after) {
    throw new Error('--mode=compare requires --before=<dir> and --after=<dir>');
  }
  const beforeFiles = fs.readdirSync(opts.before).filter((f) => /\.(jpe?g|png)$/i.test(f));
  const afterSet = new Set(fs.readdirSync(opts.after).filter((f) => /\.(jpe?g|png)$/i.test(f)));
  const common = beforeFiles.filter((f) => afterSet.has(f)).sort();
  if (common.length === 0) {
    console.log('No matching image filenames found between --before and --after.');
    return;
  }

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  for (const file of common) {
    if (opts.filter && !file.toLowerCase().includes(opts.filter)) continue;
    const b64A = fs.readFileSync(path.join(opts.before, file)).toString('base64');
    const b64B = fs.readFileSync(path.join(opts.after, file)).toString('base64');
    const ext = file.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';

    const stitchedBase64 = await page.evaluate(
      async ({ a, b, mime, label }) => {
        const load = (src) =>
          new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = rej;
            img.src = src;
          });
        const [imgA, imgB] = await Promise.all([
          load(`data:image/${mime};base64,${a}`),
          load(`data:image/${mime};base64,${b}`),
        ]);
        const gap = 8;
        const header = 34;
        const w = imgA.width + imgB.width + gap;
        const h = Math.max(imgA.height, imgB.height) + header;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#111418';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(imgA, 0, header);
        ctx.drawImage(imgB, imgA.width + gap, header);
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.fillStyle = '#ff6b6b';
        ctx.fillText(`BEFORE — ${label}`, 12, 23);
        ctx.fillStyle = '#4ade80';
        ctx.fillText(`AFTER — ${label}`, imgA.width + gap + 12, 23);
        return c.toDataURL('image/jpeg', 0.86).split(',')[1];
      },
      { a: b64A, b: b64B, mime: ext, label: file.replace(/\.(jpe?g|png)$/i, '') }
    );

    const outName = file.replace(/\.(jpe?g|png)$/i, '_compare.jpg');
    fs.writeFileSync(path.join(opts.out, outName), Buffer.from(stitchedBase64, 'base64'));
    console.log(`Stitched ${outName}`);
  }
  await context.close();
}

/**
 * Stitches REAL PHOTO REFERENCE | 3D RENDER side-by-side 1:1 photorealism plates.
 * Matches via explicit `--pairs=pairs.json` OR fuzzy token matching between
 * `<refDir>/manifest.json` and `<renders>/*.jpg`.
 */
async function runRefCompareMode(browser, opts) {
  let pairList = [];
  if (opts.pairs && fs.existsSync(opts.pairs)) {
    pairList = JSON.parse(fs.readFileSync(opts.pairs, 'utf8'));
  } else {
    if (!opts.refDir || !opts.renders) {
      throw new Error('--mode=refcompare requires --pairs=<file.json> OR (--ref-dir=<dir> AND --renders=<dir>)');
    }
    const manifestPath = path.join(opts.refDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Reference manifest not found at ${manifestPath}`);
    }
    const refs = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const renderFiles = fs
      .readdirSync(opts.renders)
      .filter((f) => /\.(jpe?g|png)$/i.test(f) && !f.endsWith('_unoccluded.jpg'));

    const tokenSet = (str) =>
      new Set(
        slugify(str)
          .split('_')
          .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !['the', 'and', 'viet', 'nam', 'vietnam'].includes(t))
      );

    for (const rFile of renderFiles) {
      if (opts.filter && !rFile.toLowerCase().includes(opts.filter)) continue;
      const rTokens = tokenSet(rFile.replace(/\.(jpe?g|png)$/i, ''));
      let best = null;
      let bestScore = 0;
      for (const ref of refs) {
        if (!ref.rel_path) continue;
        const fullRef = path.join(opts.refDir, ref.rel_path);
        if (!fs.existsSync(fullRef)) continue;
        const refTokens = tokenSet(`${ref.label || ''} ${path.basename(ref.rel_path, path.extname(ref.rel_path))}`);
        let overlap = 0;
        for (const t of rTokens) {
          if (refTokens.has(t)) overlap++;
        }
        const score = overlap / Math.max(1, Math.min(rTokens.size, refTokens.size));
        if (overlap >= 2 && score > bestScore) {
          bestScore = score;
          best = { refPath: fullRef, label: ref.label || path.basename(ref.rel_path) };
        }
      }
      if (best) {
        pairList.push({
          id: rFile.replace(/\.(jpe?g|png)$/i, ''),
          label: best.label,
          ref: best.refPath,
          render: path.join(opts.renders, rFile),
          matchScore: Number(bestScore.toFixed(2)),
        });
      }
    }
  }

  if (pairList.length === 0) {
    console.log('No reference-to-render matches found.');
    return;
  }

  const context = await browser.newContext({ viewport: { width: 1440, height: 800 } });
  const page = await context.newPage();
  const manifest = [];

  for (const p of pairList) {
    if (!fs.existsSync(p.ref) || !fs.existsSync(p.render)) continue;
    const b64Ref = fs.readFileSync(p.ref).toString('base64');
    const b64Ren = fs.readFileSync(p.render).toString('base64');
    const mimeRef = p.ref.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';
    const mimeRen = p.render.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';

    const plateResult = await page.evaluate(
      async ({ a, b, mA, mB, label }) => {
        const load = (src) =>
          new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = rej;
            img.src = src;
          });
        const [imgRef, imgRen] = await Promise.all([
          load(`data:image/${mA};base64,${a}`),
          load(`data:image/${mB};base64,${b}`),
        ]);

        // Quantitative 1:1 Realism Metrics on standardized 160x90 analysis buffers
        const analyzeImg = (img, isCover) => {
          const aw = 160;
          const ah = 90;
          const ac = document.createElement('canvas');
          ac.width = aw;
          ac.height = ah;
          const actx = ac.getContext('2d', { willReadFrequently: true });
          if (isCover) {
            const sc = Math.max(aw / img.width, ah / img.height);
            const sw = aw / sc;
            const sh = ah / sc;
            actx.drawImage(img, (img.width - sw) * 0.5, (img.height - sh) * 0.5, sw, sh, 0, 0, aw, ah);
          } else {
            actx.drawImage(img, 0, 0, aw, ah);
          }
          const data = actx.getImageData(0, 0, aw, ah).data;
          const n = aw * ah;
          const lumaArr = new Float32Array(n);
          // 4x3x3 = 36-bin RGB/HSV-like coarse color histogram (Hue-4 x Sat-3 x Val-3 + achromatic)
          const hist = new Float32Array(40);
          let sum = 0;
          let sumSq = 0;
          for (let i = 0; i < n; i++) {
            const r = data[i * 4];
            const g = data[i * 4 + 1];
            const b = data[i * 4 + 2];
            const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            lumaArr[i] = y;
            sum += y;
            sumSq += y * y;

            const rn = r / 255;
            const gn = g / 255;
            const bn = b / 255;
            const mx = Math.max(rn, gn, bn);
            const mn = Math.min(rn, gn, bn);
            const d = mx - mn;
            const sat = mx > 0.001 ? d / mx : 0;
            if (sat < 0.14) {
              const vBin = Math.min(3, Math.floor(mx * 4));
              hist[36 + vBin] += 1;
            } else {
              let h = 0;
              if (mx === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
              else if (mx === gn) h = ((bn - rn) / d + 2) / 6;
              else h = ((rn - gn) / d + 4) / 6;
              const hBin = Math.min(3, Math.floor(h * 4));
              const sBin = Math.min(2, Math.floor(sat * 3));
              const vBin = Math.min(2, Math.floor(mx * 3));
              hist[hBin * 9 + sBin * 3 + vBin] += 1;
            }
          }
          const meanLuma = sum / n;
          const stdLuma = Math.sqrt(Math.max(0, sumSq / n - meanLuma * meanLuma));
          const sorted = Array.from(lumaArr).sort((x, y) => x - y);
          const dynRange = sorted[Math.floor(n * 0.95)] - sorted[Math.floor(n * 0.05)];

          // Sobel edge / micro-texture density
          let edgeSum = 0;
          let strongEdges = 0;
          for (let y = 1; y < ah - 1; y++) {
            for (let x = 1; x < aw - 1; x++) {
              const tl = lumaArr[(y - 1) * aw + (x - 1)];
              const tc = lumaArr[(y - 1) * aw + x];
              const tr = lumaArr[(y - 1) * aw + (x + 1)];
              const ml = lumaArr[y * aw + (x - 1)];
              const mr = lumaArr[y * aw + (x + 1)];
              const bl = lumaArr[(y + 1) * aw + (x - 1)];
              const bc = lumaArr[(y + 1) * aw + x];
              const br = lumaArr[(y + 1) * aw + (x + 1)];
              const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
              const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
              const mag = Math.sqrt(gx * gx + gy * gy) * 0.25;
              edgeSum += mag;
              if (mag > 22) strongEdges++;
            }
          }
          const innerN = (aw - 2) * (ah - 2);
          return {
            meanLuma: Number(meanLuma.toFixed(1)),
            stdLuma: Number(stdLuma.toFixed(1)),
            dynRange: Number(dynRange.toFixed(1)),
            meanEdge: Number((edgeSum / innerN).toFixed(2)),
            edgeDensity: Number((strongEdges / innerN).toFixed(3)),
            hist,
          };
        };

        const mReal = analyzeImg(imgRef, true);
        const mRen = analyzeImg(imgRen, false);
        let dot = 0;
        let na = 0;
        let nb = 0;
        for (let i = 0; i < mReal.hist.length; i++) {
          dot += mReal.hist[i] * mRen.hist[i];
          na += mReal.hist[i] * mReal.hist[i];
          nb += mRen.hist[i] * mRen.hist[i];
        }
        const colorCosSim = Number((dot / Math.max(1e-6, Math.sqrt(na) * Math.sqrt(nb))).toFixed(3));
        const textureRatio = Number((mRen.meanEdge / Math.max(0.5, mReal.meanEdge)).toFixed(2));
        const contrastRatio = Number((mRen.stdLuma / Math.max(1, mReal.stdLuma)).toFixed(2));
        const dynRangeRatio = Number((mRen.dynRange / Math.max(1, mReal.dynRange)).toFixed(2));

        const realismFlags = [];
        if (textureRatio < 0.58) realismFlags.push('TOO_SMOOTH_VS_PHOTO');
        if (contrastRatio < 0.65 || dynRangeRatio < 0.65) realismFlags.push('WASHED_OUT_LIGHTING');
        if (colorCosSim < 0.72) realismFlags.push('COLOR_PALETTE_DIVERGENCE');
        if (Math.abs(mRen.meanLuma - mReal.meanLuma) > 48) realismFlags.push('EXPOSURE_MISMATCH');

        // Objective ceiling hint (prevents score inflation when telemetry clearly diverges)
        let cap = 10.0;
        if (textureRatio < 0.58) cap = Math.min(cap, 6.2);
        if (textureRatio < 0.40) cap = Math.min(cap, 4.8);
        if (contrastRatio < 0.65 || dynRangeRatio < 0.65) cap = Math.min(cap, 6.0);
        if (colorCosSim < 0.72) cap = Math.min(cap, 6.5);
        if (colorCosSim < 0.52) cap = Math.min(cap, 4.8);
        if (Math.abs(mRen.meanLuma - mReal.meanLuma) > 48) cap = Math.min(cap, 5.8);

        const metrics = {
          real: { meanLuma: mReal.meanLuma, stdLuma: mReal.stdLuma, dynRange: mReal.dynRange, meanEdge: mReal.meanEdge },
          render: { meanLuma: mRen.meanLuma, stdLuma: mRen.stdLuma, dynRange: mRen.dynRange, meanEdge: mRen.meanEdge },
          textureRatio,
          contrastRatio,
          dynRangeRatio,
          colorCosSim,
          realismFlags,
          heuristicScoreCap: Number(cap.toFixed(1)),
        };

        const targetH = 540;
        const refW = Math.round((imgRef.width / Math.max(1, imgRef.height)) * targetH);
        const renW = Math.round((imgRen.width / Math.max(1, imgRen.height)) * targetH);
        const clampedRefW = Math.min(720, Math.max(360, refW));
        const gap = 10;
        const header = 38;
        const footer = 32;
        const c = document.createElement('canvas');
        c.width = clampedRefW + renW + gap;
        c.height = targetH + header + footer;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0e1116';
        ctx.fillRect(0, 0, c.width, c.height);

        // Cover-fit reference photo nicely into clampedRefW x targetH
        const scaleRef = Math.max(clampedRefW / imgRef.width, targetH / imgRef.height);
        const sw = clampedRefW / scaleRef;
        const sh = targetH / scaleRef;
        const sx = (imgRef.width - sw) * 0.5;
        const sy = (imgRef.height - sh) * 0.5;
        ctx.drawImage(imgRef, sx, sy, sw, sh, 0, header, clampedRefW, targetH);
        ctx.drawImage(imgRen, clampedRefW + gap, header, renW, targetH);

        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.fillStyle = '#60a5fa';
        ctx.fillText(`REAL PHOTO 1:1 — ${label}`, 12, 25, clampedRefW - 24);
        ctx.fillStyle = '#facc15';
        ctx.fillText(`3D RENDER (DREAMERIZE)`, clampedRefW + gap + 12, 25, renW - 24);

        const flagTxt = realismFlags.length > 0 ? realismFlags.join(', ') : 'NO_TELEMETRY_FLAGS';
        ctx.font = 'bold 14px monospace';
        ctx.fillStyle = realismFlags.length > 0 ? '#f87171' : '#4ade80';
        ctx.fillText(
          `TexRatio=${textureRatio} | ContrastRatio=${contrastRatio} | ColorSim=${colorCosSim} | Cap<=${metrics.heuristicScoreCap}/10 | ${flagTxt}`,
          12,
          header + targetH + 21,
          c.width - 24
        );

        return {
          b64: c.toDataURL('image/jpeg', 0.86).split(',')[1],
          metrics,
        };
      },
      { a: b64Ref, b: b64Ren, mA: mimeRef, mB: mimeRen, label: p.label || p.id }
    );

    const outName = `${slugify(p.id)}_ref1to1.jpg`;
    fs.writeFileSync(path.join(opts.out, outName), Buffer.from(plateResult.b64, 'base64'));
    manifest.push({ ...p, file: outName, metrics: plateResult.metrics });
    const fStr = plateResult.metrics.realismFlags.length ? ` [${plateResult.metrics.realismFlags.join(',')}]` : '';
    console.log(
      `Stitched 1:1 Ref Plate ${outName}: Tex=${plateResult.metrics.textureRatio} Contrast=${plateResult.metrics.contrastRatio} ColorSim=${plateResult.metrics.colorCosSim} Cap<=${plateResult.metrics.heuristicScoreCap}${fStr}`
    );
  }

  fs.writeFileSync(path.join(opts.out, 'refcompare-manifest.json'), JSON.stringify(manifest, null, 2));
  await context.close();
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.out, { recursive: true });

  const browser = await launchBrowser();
  try {
    if (opts.mode === 'compare') {
      await runCompareMode(browser, opts);
      return;
    }
    if (opts.mode === 'refcompare') {
      await runRefCompareMode(browser, opts);
      return;
    }
    const { context, page, consoleErrors, pageErrors } = await openMapPage(browser, opts);
    try {
      if (opts.mode === 'audit') await runAuditMode(page, opts, consoleErrors, pageErrors);
      else if (opts.mode === 'grid') await runGridMode(page, opts, consoleErrors, pageErrors);
      else if (opts.mode === 'pois') await runPoisMode(page, opts, consoleErrors, pageErrors);
      else if (opts.mode === 'cinematic') await runCinematicMode(page, opts, consoleErrors, pageErrors);
      else if (opts.mode === 'objects') await runObjectsMode(page, opts, consoleErrors, pageErrors);
      else throw new Error(`Unknown --mode=${opts.mode}. Expected: audit | grid | pois | cinematic | objects | compare`);
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
