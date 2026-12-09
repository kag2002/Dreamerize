import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const outDir = process.argv[2] || `test-results/qc-vietnam-landmarks/run-${Date.now()}`;
const baseUrl = (process.argv[3] || 'http://localhost:5173').replace(/\/+$/, '');
const filterArg = process.argv[4] || '';

function slugify(str) {
  return str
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

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await launchBrowser();
  const context = await browser.newContext({
    viewport: { width: 1024, height: 576 },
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

  const pois = await page.evaluate(() => {
    const engine = window.__spaceEngine;
    const cc = window.__cameraController;
    const space = engine.getActiveSpace();
    engine?.setQualityTier?.('ultra');
    cc?.setAutoPan360?.(false);
    cc?.setCinematicMode?.(false);
    const style = document.createElement('style');
    style.textContent = `
      body * { visibility: hidden !important; }
      canvas { visibility: visible !important; position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 99999 !important; filter: none !important; }
    `;
    document.head.appendChild(style);
    return (space.getPointsOfInterest?.() || []).map((p, idx) => ({
      idx,
      name: p.name,
      position: { x: p.position.x, y: p.position.y, z: p.position.z },
      lookAt: p.lookAt ? { x: p.lookAt.x, y: p.lookAt.y, z: p.lookAt.z } : null,
    }));
  });

  await page.waitForTimeout(1200);

  const manifest = [];
  for (const poi of pois) {
    const slug = `${String(poi.idx + 1).padStart(2, '0')}_${slugify(poi.name)}`;
    if (filterArg && !slug.includes(filterArg.toLowerCase())) continue;

    await page.evaluate((p) => {
      const engine = window.__spaceEngine;
      const space = engine.getActiveSpace();
      const cam = engine.getCamera();
      const cc = window.__cameraController;
      const pVec = cam.position.clone().set(p.position.x, p.position.y, p.position.z);
      const lVec = p.lookAt
        ? cam.position.clone().set(p.lookAt.x, p.lookAt.y, p.lookAt.z)
        : cam.position.clone().set(p.position.x, p.position.y - 2, p.position.z - 20);
      if (cc?.teleportTo) {
        cc.teleportTo(pVec, lVec, { preservePerch: true, switchToFirstPerson: true });
      } else {
        cam.position.copy(pVec);
        cam.lookAt(lVec);
        cam.updateMatrixWorld(true);
      }
      for (let i = 0; i < 4; i++) {
        space.update?.(0.016, i * 0.016, cam);
      }
    }, poi);

    await page.waitForTimeout(260);
    const outPath = path.join(outDir, `${slug}.jpg`);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 78 });
    manifest.push({ idx: poi.idx + 1, name: poi.name, file: `${slug}.jpg`, pos: poi.position, lookAt: poi.lookAt });
  }

  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(outDir, 'errors.json'), JSON.stringify(consoleErrors, null, 2));
  console.log(`Captured ${manifest.length} landmarks to ${outDir}. Console errors: ${consoleErrors.length}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
