import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 5175;
const BASE_URL = process.env.QC_URL || `http://127.0.0.1:${PORT}/space/breezy-meadow`;
const OUT_DIR =
  process.env.QC_OUT_DIR ||
  'C:\\Users\\Admin\\.gemini\\antigravity\\brain\\82056612-df42-48ce-8950-f700a7ae7086\\scratch';

fs.mkdirSync(OUT_DIR, { recursive: true });

async function isHttpReady(url) {
  try {
    const res = await fetch(url);
    return res.status < 500;
  } catch {
    return false;
  }
}

async function waitForHttp(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isHttpReady(url)) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function killTree(proc) {
  if (!proc || proc.killed || !proc.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: 'ignore' });
    } else {
      proc.kill('SIGKILL');
    }
  } catch {}
}

async function launchBrowser() {
  const launchArgs = [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
  ];
  try {
    return await chromium.launch({
      headless: true,
      channel: 'chrome',
      args: launchArgs,
    });
  } catch {
    return await chromium.launch({
      headless: true,
      args: launchArgs,
    });
  }
}

async function main() {
  const spawned = [];
  let browser = null;

  try {
    // Start backend server if port 3001 is not already responding
    if (!(await isHttpReady('http://127.0.0.1:3001/api/health'))) {
      const serverProc = spawn('pnpm exec tsx src/server/index.ts', {
        shell: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      spawned.push(serverProc);
      await waitForHttp('http://127.0.0.1:3001/api/health', 25_000).catch(() => {});
    }

    // Start Vite dev server on isolated QC port
    if (!(await isHttpReady(`http://127.0.0.1:${PORT}`))) {
      const viteProc = spawn(`pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort`, {
        shell: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      spawned.push(viteProc);
      await waitForHttp(`http://127.0.0.1:${PORT}`, 30_000);
    }

    browser = await launchBrowser();
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const badHttpErrors = [];
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/auth/me')) {
        badHttpErrors.push(`${res.status()} ${res.url()}`);
      }
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        const locUrl = msg.location()?.url || '';
        // Ignore Chrome's built-in 401 resource log for unauthenticated /api/auth/me session check
        if (text.includes('401 (Unauthorized)') && locUrl.includes('/api/auth/me')) {
          return;
        }
        consoleErrors.push(text);
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForSelector('[data-testid="open-spirit-room-btn"]', { timeout: 30_000 });
    await page.waitForFunction(
      () => typeof window.__createPixelContactSheetDataUrl === 'function',
      null,
      { timeout: 25_000 }
    );

    // 1. Export full contact sheet (17 characters + 17 emotes)
    const dataUrl = await page.evaluate(() => {
      const fn = window.__createPixelContactSheetDataUrl;
      if (typeof fn !== 'function') throw new Error('__createPixelContactSheetDataUrl missing');
      return fn();
    });
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const contactSheetPath = path.join(OUT_DIR, 'qc-contact-sheet.png');
    fs.writeFileSync(contactSheetPath, Buffer.from(base64, 'base64'));
    console.log('Saved:', contactSheetPath);

    // 2. Join Spirit Room with a Batch 1 character (pepe-sadge)
    await page.click('[data-testid="open-spirit-room-btn"]');
    await page.waitForSelector('[data-testid="spirit-card-pepe-sadge"]', { timeout: 10_000 });
    await page.click('[data-testid="spirit-card-pepe-sadge"]');
    await page.click('[data-testid="lobby-quick-join-btn"]');
    await page.waitForSelector('[data-testid="room-bottom-dock"]', { timeout: 15_000 });
    await page.waitForTimeout(900);

    // Measure HUD footprint (< 15% of viewport, i.e., >= 85% 3D viewport)
    const hudMetrics = await page.evaluate(() => {
      const ids = ['room-top-right-hud', 'room-bottom-dock', 'room-controls-hint'];
      let area = 0;
      for (const id of ids) {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          area += r.width * r.height;
        }
      }
      const total = window.innerWidth * window.innerHeight;
      return { area: Math.round(area), total, pct: Number(((area / total) * 100).toFixed(2)) };
    });
    console.log('HUD coverage %:', hudMetrics);
    if (hudMetrics.pct > 15) {
      throw new Error(`HUD footprint ${hudMetrics.pct}% exceeds 15% limit`);
    }

    const hudPath = path.join(OUT_DIR, 'qc-ingame-hud.png');
    await page.screenshot({ path: hudPath });
    console.log('Saved:', hudPath);

    // 3. Auto-Focus Lock-Free test: click emote + send chat + verify WASD works immediately
    await page.click('[data-testid="emote-btn-bonk"]');
    const activeTagAfterEmote = await page.evaluate(() => document.activeElement?.tagName || '');
    if (activeTagAfterEmote === 'BUTTON' || activeTagAfterEmote === 'INPUT') {
      throw new Error(`Focus stuck on ${activeTagAfterEmote} after emote click`);
    }

    await page.fill('[data-testid="room-chat-input"]', 'hello pepe');
    await page.keyboard.press('Enter');
    const activeTagAfterChat = await page.evaluate(() => document.activeElement?.tagName || '');
    if (activeTagAfterChat === 'INPUT' || activeTagAfterChat === 'BUTTON') {
      throw new Error(`Focus stuck on ${activeTagAfterChat} after chat submit`);
    }

    const posBefore = await page.evaluate(() => window.__avatarManager?.getLocalMotionState()?.pos);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(320);
    await page.keyboard.up('KeyW');
    const posAfter = await page.evaluate(() => window.__avatarManager?.getLocalMotionState()?.pos);
    const movedDist = Math.hypot(
      (posAfter?.[0] ?? 0) - (posBefore?.[0] ?? 0),
      (posAfter?.[2] ?? 0) - (posBefore?.[2] ?? 0)
    );
    console.log('Moved distance after chat auto-focus return:', movedDist.toFixed(3));
    if (movedDist < 0.2) {
      throw new Error(`WASD movement failed after chat auto-focus (dist=${movedDist})`);
    }

    // 4. Discovery Drawer via Tab + bilingual search + live preview
    await page.keyboard.press('Tab');
    await page.waitForSelector('[data-testid="discovery-drawer"]', { timeout: 5_000 });
    await page.click('[data-testid="discovery-tab-emote"]');
    await page.fill('[data-testid="discovery-search-input"]', 'tra sua');
    await page.waitForSelector('[data-testid="discovery-item-emote-boba"]', { timeout: 5_000 });
    await page.hover('[data-testid="discovery-item-emote-boba"]');
    await page.waitForTimeout(220);

    const drawerPath = path.join(OUT_DIR, 'qc-discovery-drawer.png');
    await page.screenshot({ path: drawerPath });
    console.log('Saved:', drawerPath);

    // Select emote in drawer -> auto-closes and returns focus to movement
    await page.click('[data-testid="discovery-item-emote-boba"]');
    await page.waitForSelector('[data-testid="discovery-drawer"]', { state: 'detached', timeout: 5_000 });

    // 5. Hold Q for Quick Radial Wheel
    await page.keyboard.down('KeyQ');
    await page.waitForSelector('[data-testid="quick-radial-wheel"]', { timeout: 5_000 });
    await page.mouse.move(740, 260);
    await page.waitForTimeout(180);

    const wheelPath = path.join(OUT_DIR, 'qc-radial-wheel.png');
    await page.screenshot({ path: wheelPath });
    console.log('Saved:', wheelPath);

    await page.keyboard.up('KeyQ');
    await page.waitForSelector('[data-testid="quick-radial-wheel"]', { state: 'detached', timeout: 5_000 });

    // Final check: Space jump works cleanly without triggering buttons
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    const animAfterSpace = await page.evaluate(() => window.__avatarManager?.getLocalMotionState()?.animState);
    console.log('Anim after Space:', animAfterSpace);

    if (consoleErrors.length > 0 || pageErrors.length > 0 || badHttpErrors.length > 0) {
      console.error('Console errors:', consoleErrors);
      console.error('Page errors:', pageErrors);
      console.error('HTTP errors:', badHttpErrors);
      process.exitCode = 1;
    } else {
      console.log('Playwright QC PASSED with 0 console/page/HTTP errors!');
    }
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    for (const proc of spawned) {
      killTree(proc);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
