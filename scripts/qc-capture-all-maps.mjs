import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ALL_SLUGS = [
  'wind-chime-sanctuary',
  'starry-night',
  'cosmic-blackhole',
  'misty-forest',
  'paradise-sanctuary',
  'ghibli-valley',
  'vietnam-heritage',
  'lantern-night',
];

function parseArgs(argv) {
  const opts = {
    maps: 'all',
    out: `test-results/qc-snapshots/run-${Date.now()}`,
    baseUrl: 'http://localhost:5173',
    width: 1280,
    height: 720,
    timeoutMs: 60000,
  };
  for (const arg of argv) {
    if (arg.startsWith('--maps=')) opts.maps = arg.slice(7);
    else if (arg.startsWith('--out=')) opts.out = arg.slice(6);
    else if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice(11).replace(/\/+$/, '');
    else if (arg.startsWith('--width=')) opts.width = Number(arg.slice(8)) || 1280;
    else if (arg.startsWith('--height=')) opts.height = Number(arg.slice(9)) || 720;
    else if (arg.startsWith('--timeout=')) opts.timeoutMs = Number(arg.slice(10)) || 60000;
  }
  return opts;
}

async function verifyServerReachable(baseUrl) {
  const res = await fetch(baseUrl, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Dev server at ${baseUrl} responded with HTTP ${res.status}`);
  }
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
    return await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: launchArgs,
    });
  } catch (err) {
    console.warn(`channel: 'chrome' failed (${err.message}); falling back to bundled chromium`);
    return await chromium.launch({
      headless: true,
      args: launchArgs,
    });
  }
}

async function captureMap(browser, slug, opts) {
  const mapDir = path.resolve(opts.out, slug);
  fs.mkdirSync(mapDir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err?.message || String(err));
  });

  const url = `${opts.baseUrl}/space/${slug}`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: opts.timeoutMs });

  await page.waitForFunction(
    (expectedSlug) => {
      const w = window;
      const engine = w.__spaceEngine;
      const space = engine?.getActiveSpace?.();
      const canvas = document.querySelector('#space-canvas, canvas');
      if (!engine || !space || space.slug !== expectedSlug || !canvas) return false;
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      return !!gl;
    },
    slug,
    { timeout: opts.timeoutMs }
  );

  // Set ultra quality, disable auto-pan/cinematic drift, and strip HUD overlays for pure 3D captures.
  const sceneMeta = await page.evaluate(() => {
    const w = window;
    const engine = w.__spaceEngine;
    const cc = w.__cameraController;
    const space = engine.getActiveSpace();
    const renderer = engine.getRenderer();
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const webglRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));

    if (typeof engine.setQualityTier === 'function') {
      engine.setQualityTier('ultra');
    }
    if (cc) {
      cc.setAutoPan360?.(false);
      cc.setCinematicMode?.(false);
    }

    const style = document.createElement('style');
    style.id = '__qc_hud_hide';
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

    const safeGround = (x, z) => {
      try {
        const y = Number(space.getGroundHeight?.(x, z));
        return Number.isFinite(y) ? y : 0;
      } catch {
        return 0;
      }
    };

    const spawn = space.getSpawnPoint();
    const bounds = space.getWanderBounds();
    const pois = (space.getPointsOfInterest?.() || []).map((p) => ({
      name: p.name,
      position: { x: p.position.x, y: p.position.y, z: p.position.z },
      lookAt: p.lookAt ? { x: p.lookAt.x, y: p.lookAt.y, z: p.lookAt.z } : null,
      groundY: safeGround(p.position.x, p.position.z),
    }));

    const cx = bounds?.center?.x ?? 0;
    const cz = bounds?.center?.z ?? 0;
    const radius = Math.max(30, Number(bounds?.radius ?? 100));
    const centerGroundY = safeGround(cx, cz);

    const sx = spawn.position.x;
    const sy = spawn.position.y;
    const sz = spawn.position.z;
    const lx = spawn.lookAt.x;
    const ly = spawn.lookAt.y;
    const lz = spawn.lookAt.z;

    const dx = lx - sx;
    const dy = ly - sy;
    const dz = lz - sz;
    const horizLen = Math.hypot(dx, dz) || 1;

    const rotateY = (vx, vz, deg) => {
      const rad = (deg * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      return [vx * c - vz * s, vx * s + vz * c];
    };

    const [leftDx, leftDz] = rotateY(dx, dz, 50);
    const [rightDx, rightDz] = rotateY(dx, dz, -50);

    const vistaDist = Math.min(48, Math.max(24, radius * 0.35));
    const vx = cx + vistaDist * 0.707;
    const vz = cz + vistaDist * 0.707;
    const vistaGroundY = safeGround(vx, vz);

    const topX = cx;
    const topZ = cz + 28;
    const topGroundY = safeGround(topX, topZ);

    const heroPoi = pois[0] || {
      name: 'Spawn Focal',
      position: { x: lx, y: ly, z: lz },
      lookAt: { x: lx, y: ly, z: lz },
      groundY: safeGround(lx, lz),
    };
    const pdx = heroPoi.position.x - sx;
    const pdz = heroPoi.position.z - sz;
    const pLen = Math.hypot(pdx, pdz);
    const dirX = pLen > 1 ? pdx / pLen : dx / horizLen;
    const dirZ = pLen > 1 ? pdz / pLen : dz / horizLen;
    const closeX = heroPoi.position.x - dirX * 14;
    const closeZ = heroPoi.position.z - dirZ * 14;
    const closeGroundY = safeGround(closeX, closeZ);

    const shots = [
      {
        file: '01-entry-spawn.png',
        pos: [sx, sy, sz],
        look: [lx, ly, lz],
      },
      {
        file: '02-entry-left-45.png',
        pos: [sx, sy, sz],
        look: [sx + leftDx, ly, sz + leftDz],
      },
      {
        file: '03-entry-right-45.png',
        pos: [sx, sy, sz],
        look: [sx + rightDx, ly, sz + rightDz],
      },
      {
        file: '04-mid-vista.png',
        pos: [vx, vistaGroundY + 16, vz],
        look: [cx, centerGroundY + 6, cz],
      },
      {
        file: '05-topdown-void-scan.png',
        pos: [topX, Math.max(topGroundY, centerGroundY) + 68, topZ],
        look: [cx, centerGroundY, cz - 8],
      },
      {
        file: '06-poi-closeup.png',
        pos: [closeX, Math.max(closeGroundY + 2.6, heroPoi.groundY + 2.6), closeZ],
        look: [heroPoi.position.x, Math.max(heroPoi.groundY + 2.5, heroPoi.position.y + 1.5), heroPoi.position.z],
      },
    ];

    return {
      slug: space.slug,
      name: space.name,
      webglRenderer,
      spawn: { pos: [sx, sy, sz], look: [lx, ly, lz] },
      bounds: { center: [cx, cz], radius },
      poiCount: pois.length,
      firstPoi: heroPoi.name,
      shots,
    };
  });

  // Allow initial shader compilation & auto-exposure warmup before teleporting
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const step = () => {
          frames += 1;
          if (frames >= 24) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      })
  );

  const files = [];
  for (const shot of sceneMeta.shots) {
    await page.evaluate(async ({ pos, look }) => {
      const engine = window.__spaceEngine;
      const cc = window.__cameraController;
      const cam = engine.getCamera();
      if (cc) {
        cc.setAutoPan360?.(false);
        cc.setCinematicMode?.(false);
      }
      const pVec = cam.position.clone().set(pos[0], pos[1], pos[2]);
      const lVec = cam.position.clone().set(look[0], look[1], look[2]);
      engine.teleportTo(pVec, lVec, { preservePerch: true, switchToFirstPerson: true });

      await new Promise((resolve) => {
        let frames = 0;
        const tick = () => {
          frames += 1;
          if (frames >= 18) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, shot);

    const outFile = path.join(mapDir, shot.file);
    await page.screenshot({ path: outFile, type: 'png' });
    const sizeBytes = fs.statSync(outFile).size;
    files.push({ file: shot.file, path: outFile, sizeBytes, blankWarning: sizeBytes < 15000 });
  }

  const renderStats = await page.evaluate(() => {
    return window.__spaceEngine?.getRenderStats?.() || null;
  });

  await context.close();

  return {
    slug,
    name: sceneMeta.name,
    webglRenderer: sceneMeta.webglRenderer,
    renderStats,
    spawn: sceneMeta.spawn,
    bounds: sceneMeta.bounds,
    poiCount: sceneMeta.poiCount,
    firstPoi: sceneMeta.firstPoi,
    consoleErrors,
    pageErrors,
    files,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targetSlugs =
    opts.maps === 'all'
      ? ALL_SLUGS
      : opts.maps
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  if (targetSlugs.length === 0) {
    throw new Error('No map slugs specified');
  }

  await verifyServerReachable(opts.baseUrl);
  fs.mkdirSync(opts.out, { recursive: true });

  const browser = await launchBrowser();
  const results = [];
  try {
    for (const slug of targetSlugs) {
      console.log(`[qc-capture] Capturing ${slug}...`);
      const entry = await captureMap(browser, slug, opts);
      results.push(entry);
      const minSize = Math.min(...entry.files.map((f) => f.sizeBytes));
      console.log(
        `[qc-capture] Done ${slug}: ${entry.files.length} shots (min ${(minSize / 1024).toFixed(1)} KB), pageErrors=${entry.pageErrors.length}, calls=${entry.renderStats?.calls ?? '?'}`
      );
    }
  } finally {
    await browser.close();
  }

  const reportPath = path.resolve(opts.out, 'report.json');
  fs.writeFileSync(
    reportPath,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        baseUrl: opts.baseUrl,
        width: opts.width,
        height: opts.height,
        maps: results,
      },
      null,
      2
    )
  );
  console.log(`[qc-capture] Report written to ${reportPath}`);

  const totalPageErrors = results.reduce((acc, r) => acc + r.pageErrors.length, 0);
  const blankCount = results.reduce((acc, r) => acc + r.files.filter((f) => f.blankWarning).length, 0);
  if (totalPageErrors > 0 || blankCount > 0) {
    console.warn(`[qc-capture] Warnings: totalPageErrors=${totalPageErrors}, blankCount=${blankCount}`);
  }
}

main().catch((err) => {
  console.error('[qc-capture] Fatal error:', err);
  process.exit(1);
});
