import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const outDir = process.argv[2] || 'test-results/qc-vietnam-object-proofs';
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
    viewport: { width: 1024, height: 576 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(`${baseUrl}/space/vietnam-heritage`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(
    () => window.__spaceEngine?.getActiveSpace?.()?.slug === 'vietnam-heritage',
    { timeout: 60000 }
  );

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

  await page.waitForTimeout(1200);

  // 12 dedicated object-level proof shots (either explicit coordinates or POI index)
  const proofs = [
    { id: 'proof_01_grass_tufts',          pos: [0, 0, 108],     lookAt: [0, 3.5, 40],     groundOffset: 1.6 },
    { id: 'proof_02_hoan_kiem_reeds',      pos: [52, 0, 62],     lookAt: [20, 6, 18],      groundOffset: 3.5 },
    { id: 'proof_03_chua_huong_karsts',    pos: [162, 0, -118],  lookAt: [204, 16, -198],  groundOffset: 3.5 },
    { id: 'proof_04_trang_an_karsts',      poiIndex: 10 },
    { id: 'proof_05_opera_trees_fountain', poiIndex: 16 },
    { id: 'proof_06_bai_dinh_hoa_lu',      poiIndex: 17 },
    { id: 'proof_07_son_doong_cave',       poiIndex: 23 },
    { id: 'proof_08_phong_nha_gate',       poiIndex: 24 },
    { id: 'proof_09_poshanu_towers',       poiIndex: 26 },
    { id: 'proof_10_dalat_langbiang',      poiIndex: 27 },
    { id: 'proof_11_dk1_tender_reef',      poiIndex: 54 },
    { id: 'proof_12_nui_ba_den_trees',     poiIndex: 56 },
  ];

  for (const shot of proofs) {
    await page.evaluate((s) => {
      const engine = window.__spaceEngine;
      const space = engine.getActiveSpace();
      const cam = engine.getCamera();
      const cc = window.__cameraController;
      let pVec, lVec;
      if (s.poiIndex !== undefined) {
        const pois = space.getPointsOfInterest?.() || [];
        const p = pois[s.poiIndex];
        pVec = cam.position.clone().set(p.position.x, p.position.y, p.position.z);
        lVec = cam.position.clone().set(p.lookAt.x, p.lookAt.y, p.lookAt.z);
      } else {
        let py = s.pos[1];
        if (s.groundOffset !== undefined) {
          const gy = Number(space.getGroundHeight?.(s.pos[0], s.pos[2]) ?? 0);
          py = (Number.isFinite(gy) ? gy : 0) + s.groundOffset;
        }
        pVec = cam.position.clone().set(s.pos[0], py, s.pos[2]);
        lVec = cam.position.clone().set(s.lookAt[0], s.lookAt[1], s.lookAt[2]);
      }
      if (cc?.teleportTo) cc.teleportTo(pVec, lVec);
      else { cam.position.copy(pVec); cam.lookAt(lVec); cam.updateMatrixWorld(true); }
      for (let i = 0; i < 5; i++) space.update?.(0.016, i * 0.016, cam);
    }, shot);

    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, `${shot.id}.jpg`), type: 'jpeg', quality: 82 });
    console.log(`Captured ${shot.id}`);
  }

  await browser.close();
}

main().catch((err) => { console.error(err); process.exit(1); });
