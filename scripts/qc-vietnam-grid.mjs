import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const outDir = process.argv[2] || `test-results/qc-vietnam-grid/run-${Date.now()}`;
const baseUrl = (process.argv[3] || 'http://localhost:5173').replace(/\/+$/, '');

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

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await launchBrowser();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err?.message || String(err)));

  await page.goto(`${baseUrl}/space/vietnam-heritage`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(
    () => {
      const engine = window.__spaceEngine;
      const space = engine?.getActiveSpace?.();
      return !!engine && space?.slug === 'vietnam-heritage';
    },
    { timeout: 60000 }
  );

  // Configure ultra quality and hide HUD
  await page.evaluate(() => {
    const engine = window.__spaceEngine;
    const cc = window.__cameraController;
    engine?.setQualityTier?.('ultra');
    cc?.setAutoPan360?.(false);
    cc?.setCinematicMode?.(false);
    const style = document.createElement('style');
    style.textContent = `
      body * { visibility: hidden !important; }
      canvas { visibility: visible !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 99999 !important; filter: none !important; }
    `;
    document.head.appendChild(style);
  });

  // Wait for initial frames & zone streaming
  await page.waitForTimeout(1500);

  // Define 3x3 grid sectors + 6 targeted close-ups
  const shots = [
    // 3x3 Grid covering the map
    { id: 'grid_0_0_nw', pos: [-420, 48, -320], lookAt: [-240, 12, -160] },
    { id: 'grid_1_0_n',  pos: [0, 46, -340],    lookAt: [0, 10, -140] },
    { id: 'grid_2_0_ne', pos: [420, 48, -320],  lookAt: [220, 14, -140] },
    { id: 'grid_0_1_w',  pos: [-420, 42, 40],   lookAt: [-180, 10, 40] },
    { id: 'grid_1_1_c',  pos: [0, 38, 120],     lookAt: [0, 8, -20] },
    { id: 'grid_2_1_e',  pos: [420, 42, 40],    lookAt: [180, 12, 0] },
    { id: 'grid_0_2_sw', pos: [-380, 44, 380],  lookAt: [-150, 10, 190] },
    { id: 'grid_1_2_s',  pos: [0, 44, 420],     lookAt: [0, 10, 200] },
    { id: 'grid_2_2_se', pos: [380, 44, 380],   lookAt: [150, 10, 180] },
    // Targeted close-ups for grass, karsts, trees, and ponds
    { id: 'closeup_grass_slope',   pos: [-65, 0, 58],   lookAt: [-28, 1.5, 22], groundOffset: 2.2 },
    { id: 'closeup_trees_pond',    pos: [52, 0, 62],    lookAt: [20, 6, 18],    groundOffset: 3.5 },
    { id: 'closeup_karsts_halong', pos: [140, 22, -45], lookAt: [260, 24, -160] },
    { id: 'closeup_hanoi_core',    pos: [-24, 0, 55],   lookAt: [0, 8, -8],     groundOffset: 4.0 },
    { id: 'closeup_golden_bridge', pos: [-110, 42, -110], lookAt: [-195, 26, -210] },
    { id: 'closeup_north_karsts',  pos: [-45, 0, -45],  lookAt: [-180, 24, -220], groundOffset: 4.5 },
    { id: 'closeup_chua_huong',    pos: [162, 0, -118], lookAt: [204, 16, -198],  groundOffset: 3.5 },
  ];

  for (const shot of shots) {
    await page.evaluate((s) => {
      const engine = window.__spaceEngine;
      const space = engine.getActiveSpace();
      const cam = engine.getCamera();
      const cc = window.__cameraController;
      let py = s.pos[1];
      if (s.groundOffset !== undefined) {
        const gy = Number(space.getGroundHeight?.(s.pos[0], s.pos[2]) ?? 0);
        py = (Number.isFinite(gy) ? gy : 0) + s.groundOffset;
      }
      if (cc?.teleportTo) {
        const pVec = cam.position.clone().set(s.pos[0], py, s.pos[2]);
        const lVec = cam.position.clone().set(s.lookAt[0], s.lookAt[1], s.lookAt[2]);
        cc.teleportTo(pVec, lVec);
      } else {
        cam.position.set(s.pos[0], py, s.pos[2]);
        cam.lookAt(s.lookAt[0], s.lookAt[1], s.lookAt[2]);
        cam.updateMatrixWorld(true);
      }
      // Force update a few frames so zone streamer & LODs settle
      for (let i = 0; i < 4; i++) {
        space.update?.(0.016, i * 0.016, cam);
      }
    }, shot);

    await page.waitForTimeout(450);
    const outPath = path.join(outDir, `${shot.id}.jpg`);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 82 });
    console.log(`Captured ${shot.id}`);
  }

  fs.writeFileSync(path.join(outDir, 'errors.json'), JSON.stringify(consoleErrors, null, 2));
  console.log(`Done! Saved ${shots.length} shots to ${outDir}. Console errors: ${consoleErrors.length}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
