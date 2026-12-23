import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const ROOT_DIR = process.cwd();
const SHOT_SHEET_PATH = path.join(ROOT_DIR, 'promo/shot-sheet.json');
const RAW_ROOT = path.join(ROOT_DIR, 'promo/raw-shots');
const FFMPEG_BIN = '/Applications/CapCut.app/Contents/Resources/ffmpeg';

// Smooth S-curve blended with steady linear momentum so handles never stall
function cinemaEase(t) {
  const c = Math.max(0, Math.min(1, t));
  const smooth = c * c * (3 - 2 * c);
  return 0.65 * smooth + 0.35 * c;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Evaluate piecewise keyframe path (array of { t, pos, look, fov })
function sampleKeyframes(keyframes, u) {
  const t = Math.max(0, Math.min(1, u));
  if (keyframes.length === 1) return keyframes[0];
  let idx = 0;
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (t >= keyframes[i].t && t <= keyframes[i + 1].t) {
      idx = i;
      break;
    }
    if (i === keyframes.length - 2) idx = i;
  }
  const k0 = keyframes[idx];
  const k1 = keyframes[idx + 1];
  const span = Math.max(1e-6, k1.t - k0.t);
  const localT = cinemaEase((t - k0.t) / span);
  return {
    pos: lerpVec3(k0.pos, k1.pos, localT),
    look: lerpVec3(k0.look, k1.look, localT),
    fov: lerp(k0.fov ?? 58, k1.fov ?? 58, localT),
  };
}

// Hand-choreographed cinema camera paths verified via live 3D scouting
const CAMERA_CHOREOGRAPHY = {
  '16x9': {
    s01_lantern_night: {
      warmupElapsed: 4.0,
      audioPulse: true,
      keyframes: [
        { t: 0.0, pos: [0, 2.05, 21.8], look: [0, 4.2, -32], fov: 58 },
        { t: 0.55, pos: [0, 2.15, 13.0], look: [0, 5.4, -34], fov: 56 },
        { t: 1.0, pos: [0, 2.55, 5.5], look: [0, 8.6, -35], fov: 55 },
      ],
    },
    s02_starry_night: {
      warmupElapsed: 2.5,
      audioPulse: false,
      // Centered cleanly on cobblestone road (x=1.4..0.6) well clear of the right-side streetlamp
      keyframes: [
        { t: 0.0, pos: [1.4, 3.1, 12.2], look: [0.8, 9.2, -28], fov: 58 },
        { t: 0.5, pos: [1.0, 4.1, 7.4], look: [1.6, 11.4, -32], fov: 56 },
        { t: 1.0, pos: [0.6, 5.4, 2.8], look: [2.6, 14.2, -36], fov: 55 },
      ],
    },
    s03_ink_wash: {
      warmupElapsed: 3.0,
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [26.0, 15.6, 56.0], look: [-3.0, 8.2, -16.0], fov: 56 },
        { t: 0.55, pos: [19.5, 13.2, 42.5], look: [-4.0, 7.6, -16.0], fov: 55 },
        { t: 1.0, pos: [13.0, 11.2, 30.0], look: [-5.0, 7.2, -18.0], fov: 54 },
      ],
    },
    s04_vietnam_heritage: {
      warmupElapsed: 4.0,
      prewarmPoints: [
        { pos: [0, 3.8, 38], look: [0, 6.4, -4] },
        { pos: [4.5, 5.0, 21], look: [0, 6.8, 0] },
      ],
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [-2.0, 3.8, 38.5], look: [0, 6.4, -4.0], fov: 56 },
        { t: 0.5, pos: [1.8, 4.5, 29.5], look: [0, 6.6, -2.0], fov: 55 },
        { t: 1.0, pos: [4.8, 5.1, 20.5], look: [0, 6.8, 0.0], fov: 54 },
      ],
    },
    s05_ghibli_valley: {
      warmupElapsed: 3.5,
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [4.6, 8.85, 27.5], look: [2.2, 5.2, -14.0], fov: 58 },
        { t: 0.55, pos: [4.2, 8.45, 17.5], look: [2.0, 5.0, -18.0], fov: 57 },
        { t: 1.0, pos: [3.2, 8.2, 8.0], look: [1.5, 4.4, -24.0], fov: 56 },
      ],
    },
    s06_celestial_piano: {
      warmupElapsed: 5.0,
      audioPulse: true,
      // Clean elevated central-arc approach clear of left foreground crystal pillars
      keyframes: [
        { t: 0.0, pos: [-26, 76, 272], look: [0, 38, -42], fov: 58 },
        { t: 0.5, pos: [4, 58, 224], look: [0, 33, -45], fov: 57 },
        { t: 1.0, pos: [34, 42, 184], look: [0, 28, -45], fov: 56 },
      ],
    },
    s07_infinity_castle: {
      warmupElapsed: 4.5,
      audioPulse: true,
      keyframes: [
        { t: 0.0, pos: [-34, 72, 24], look: [0, 36, 190], fov: 60 },
        { t: 0.5, pos: [-4, 96, 14], look: [0, 56, 200], fov: 59 },
        { t: 1.0, pos: [20, 120, 4], look: [0, 82, 205], fov: 58 },
      ],
    },
    s08_cosmic_blackhole: {
      warmupElapsed: 5.0,
      audioPulse: true,
      keyframes: [
        { t: 0.0, pos: [-12, 24, 56], look: [6, 26, -150], fov: 58 },
        { t: 0.55, pos: [-5, 22.5, 36], look: [6, 26, -150], fov: 56 },
        { t: 1.0, pos: [2, 21, 18], look: [6, 26, -150], fov: 54 },
      ],
    },
    s09_paradise_finale: {
      warmupElapsed: 3.5,
      audioPulse: false,
      // Continuous 12.0s shot: 0.0..0.52 soaring approach down reflecting pool, 0.52..1.0 celestial rise opening double-rainbow sky for DREAMERIZE lockup
      keyframes: [
        { t: 0.0, pos: [0, 2.25, 30.0], look: [0, 4.4, 2.0], fov: 58 },
        { t: 0.48, pos: [0, 3.2, 21.0], look: [0, 5.4, 0.0], fov: 56 },
        { t: 0.72, pos: [0, 5.4, 18.5], look: [0, 9.8, -3.0], fov: 56 },
        { t: 1.0, pos: [0, 7.8, 17.2], look: [0, 14.4, -6.0], fov: 56 },
      ],
    },
  },
  '9x16': {
    s01_lantern_night: {
      warmupElapsed: 4.0,
      audioPulse: true,
      keyframes: [
        { t: 0.0, pos: [0, 2.0, 22.0], look: [0, 4.6, -32], fov: 72 },
        { t: 1.0, pos: [0, 2.6, 8.5], look: [0, 11.2, -35], fov: 70 },
      ],
    },
    s03_ink_wash: {
      warmupElapsed: 3.0,
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [25.0, 14.8, 56.0], look: [-2.0, 9.2, -16.0], fov: 72 },
        { t: 1.0, pos: [15.5, 11.8, 36.0], look: [-3.0, 8.5, -18.0], fov: 70 },
      ],
    },
    s04_vietnam_heritage: {
      warmupElapsed: 4.0,
      prewarmPoints: [
        { pos: [0, 3.8, 38], look: [0, 6.6, -4] },
        { pos: [3.2, 4.8, 22], look: [0, 6.8, 0] },
      ],
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [0.0, 3.8, 38.0], look: [0, 6.6, -4.0], fov: 70 },
        { t: 1.0, pos: [3.6, 4.9, 22.5], look: [0, 7.0, 0.0], fov: 68 },
      ],
    },
    s05_ghibli_valley: {
      warmupElapsed: 3.5,
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [4.6, 8.85, 27.5], look: [2.4, 5.8, -14.0], fov: 72 },
        { t: 1.0, pos: [3.6, 8.35, 11.0], look: [2.0, 5.2, -22.0], fov: 70 },
      ],
    },
    s06_celestial_piano: {
      warmupElapsed: 5.0,
      audioPulse: true,
      keyframes: [
        { t: 0.0, pos: [-28, 72, 278], look: [0, 40, -45], fov: 74 },
        { t: 1.0, pos: [24, 48, 198], look: [0, 34, -45], fov: 72 },
      ],
    },
    s07_infinity_castle: {
      warmupElapsed: 4.5,
      audioPulse: true,
      keyframes: [
        { t: 0.0, pos: [-26, 70, 26], look: [0, 42, 190], fov: 74 },
        { t: 1.0, pos: [22, 128, 0], look: [0, 94, 205], fov: 72 },
      ],
    },
    s08_cosmic_blackhole: {
      warmupElapsed: 5.0,
      audioPulse: true,
      // Tailored vertical framing: centers the entire Gargantua Black Hole accretion disk cleanly with zero edge clipping
      keyframes: [
        { t: 0.0, pos: [-26, 24, 62], look: [-56, 28, -150], fov: 70 },
        { t: 1.0, pos: [-18, 22, 28], look: [-48, 28, -150], fov: 68 },
      ],
    },
    s09_paradise_finale: {
      warmupElapsed: 3.5,
      audioPulse: false,
      keyframes: [
        { t: 0.0, pos: [0, 2.3, 30.5], look: [0, 4.8, 2.0], fov: 72 },
        { t: 0.5, pos: [0, 3.8, 21.5], look: [0, 6.6, 0.0], fov: 70 },
        { t: 1.0, pos: [0, 6.6, 18.8], look: [0, 14.6, -6.0], fov: 68 },
      ],
    },
  },
};

// Hero key-art still camera setups (captured in lossless PNG at 1920x1080 and 1080x1920)
const STILL_CONFIGS = [
  {
    id: 'poster-01-vietnam-heritage',
    slug: 'vietnam-heritage',
    elapsed: 5.0,
    audioPulse: false,
    view16x9: { pos: [4.2, 4.9, 21.5], look: [0, 6.8, 0], fov: 55 },
    view9x16: { pos: [3.2, 4.8, 24.0], look: [0, 7.2, 0], fov: 68 },
  },
  {
    id: 'poster-02-lantern-night',
    slug: 'lantern-night',
    elapsed: 5.5,
    audioPulse: true,
    view16x9: { pos: [0, 2.15, 16.5], look: [0, 5.4, -34], fov: 56 },
    view9x16: { pos: [0, 2.25, 13.0], look: [0, 7.2, -34], fov: 72 },
  },
  {
    id: 'poster-03-cosmic-blackhole',
    slug: 'cosmic-blackhole',
    elapsed: 6.0,
    audioPulse: true,
    view16x9: { pos: [-6, 22, 40], look: [6, 26, -150], fov: 56 },
    view9x16: { pos: [-22, 23, 46], look: [-52, 28, -150], fov: 70 },
  },
  {
    id: 'poster-04-paradise-sanctuary',
    slug: 'paradise-sanctuary',
    elapsed: 4.5,
    audioPulse: false,
    view16x9: { pos: [0, 2.35, 26.5], look: [0, 4.6, 1.0], fov: 56 },
    view9x16: { pos: [0, 2.5, 28.5], look: [0, 5.6, 1.0], fov: 72 },
  },
];

function parseArgs(argv) {
  const opts = {
    baseUrl: 'http://localhost:5173',
    format: 'all', // all | 16x9 | 9x16 | stills | mascots | ui-plates
    only: null, // comma-separated shot IDs
    qcDir: null,
  };
  for (const arg of argv) {
    if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice(11).replace(/\/+$/, '');
    else if (arg.startsWith('--format=')) opts.format = arg.slice(9);
    else if (arg.startsWith('--only=')) opts.only = new Set(arg.slice(7).split(',').map((s) => s.trim()).filter(Boolean));
    else if (arg.startsWith('--qc-dir=')) opts.qcDir = arg.slice(9);
  }
  return opts;
}

async function verifyServer(baseUrl) {
  const res = await fetch(baseUrl);
  if (!res.ok) throw new Error(`Server at ${baseUrl} returned HTTP ${res.status}`);
}

async function launchBrowser() {
  const args = [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=metal',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ];
  try {
    return await chromium.launch({ channel: 'chrome', headless: true, args });
  } catch (err) {
    console.warn(`[capture] chrome channel failed (${err.message}); falling back to bundled chromium`);
    return await chromium.launch({ headless: true, args });
  }
}

function spawnFfmpegEncoder(outPath, fps, width, height) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const args = [
    '-y',
    '-loglevel', 'error',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(fps),
    '-i', '-',
    '-vf', `scale=${width}:${height}:flags=lanczos`,
    '-c:v', 'h264_videotoolbox',
    '-b:v', '32M',
    '-maxrate', '42M',
    '-bufsize', '64M',
    '-profile:v', 'high',
    '-pix_fmt', 'yuv420p',
    '-g', '15',
    '-movflags', '+faststart',
    '-an',
    outPath,
  ];
  const proc = spawn(FFMPEG_BIN, args, { stdio: ['pipe', 'inherit', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  const done = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`));
    });
  });
  return { proc, done };
}

async function writeChunk(stream, buf) {
  if (!stream.write(buf)) {
    await new Promise((resolve) => stream.once('drain', resolve));
  }
}

async function prepareWorldPage(browser, baseUrl, slug, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  const url = `${baseUrl}/space/${slug}?embed=1&skipIntro=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(
    (expectedSlug) => {
      const e = window.__spaceEngine;
      const sp = e?.getActiveSpace?.();
      return !!(e && sp && sp.slug === expectedSlug && document.querySelector('canvas'));
    },
    slug,
    { timeout: 90000 }
  );

  // Strip all HUD/UI, set ultra quality, enforce exact canvas pixel dimensions
  await page.evaluate(
    async ({ w, h }) => {
      const engine = window.__spaceEngine;
      const cc = window.__cameraController;
      const renderer = engine.getRenderer();
      const cam = engine.getCamera();

      engine.setQualityTier?.('ultra');
      engine.setCinematicLetterbox?.(0.0);
      if (cc) {
        cc.setAutoPan360?.(false);
        cc.setCinematicMode?.(false);
      }

      const style = document.createElement('style');
      style.id = '__promo_hud_hide';
      style.textContent = `
        html, body { margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #000 !important; }
        body * { visibility: hidden !important; }
        canvas {
          visibility: visible !important;
          position: fixed !important;
          inset: 0 !important;
          width: ${w}px !important;
          height: ${h}px !important;
          z-index: 99999 !important;
          filter: none !important;
        }
      `;
      document.head.appendChild(style);

      if (renderer.domElement.width !== w || renderer.domElement.height !== h) {
        renderer.setPixelRatio(1);
        window.dispatchEvent(new Event('resize'));
      }
      cam.aspect = w / h;
      cam.updateProjectionMatrix();

      // Warm up initial shader compilation & auto-exposure
      await new Promise((resolve) => {
        let n = 0;
        const tick = () => {
          if (++n >= 32) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    },
    { w: width, h: height }
  );

  return { context, page, pageErrors };
}

async function captureVideoShot(browser, opts, formatKey, shot, width, height, fps) {
  const choreo = CAMERA_CHOREOGRAPHY[formatKey]?.[shot.id];
  if (!choreo) {
    throw new Error(`Missing camera choreography for ${formatKey}/${shot.id}`);
  }
  const outPath = path.join(ROOT_DIR, shot.rawPath);
  const totalFrames = shot.captureFrames;
  const tStart = Date.now();
  console.log(`[capture] ${formatKey} ${shot.id} (${shot.slug}): ${totalFrames}f @ ${width}x${height} -> ${shot.rawPath}`);

  const { context, page, pageErrors } = await prepareWorldPage(browser, opts.baseUrl, shot.slug, width, height);

  try {
    // Pre-warm ZoneStreamer along path if needed, then park at frame 0 pose
    const startPose = sampleKeyframes(choreo.keyframes, 0);
    await page.evaluate(
      async ({ prewarmPoints, startPose: sp, w, h }) => {
        const engine = window.__spaceEngine;
        const renderer = engine.getRenderer();
        const cam = engine.getCamera();
        const waitFrames = (count) =>
          new Promise((res) => {
            let n = 0;
            const tick = () => (++n >= count ? res() : requestAnimationFrame(tick));
            requestAnimationFrame(tick);
          });

        const teleport = (pos, look, fov) => {
          const p = cam.position.clone().set(pos[0], pos[1], pos[2]);
          const l = cam.position.clone().set(look[0], look[1], look[2]);
          engine.teleportTo(p, l, { preservePerch: true, switchToFirstPerson: true });
          cam.fov = fov;
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
        };

        if (Array.isArray(prewarmPoints)) {
          for (const pt of prewarmPoints) {
            teleport(pt.pos, pt.look, sp.fov);
            await waitFrames(14);
          }
        }
        teleport(sp.pos, sp.look, sp.fov);
        await waitFrames(20);

        // Halt live rAF loop for deterministic 30fps stepping
        engine.stop();
      },
      { prewarmPoints: choreo.prewarmPoints || null, startPose, w: width, h: height }
    );

    const { proc, done } = spawnFfmpegEncoder(outPath, fps, width, height);
    const sampleIndices = new Set([0, Math.floor(totalFrames / 2), totalFrames - 1]);
    const qcSamples = [];

    const dt = 1 / fps;
    for (let i = 0; i < totalFrames; i++) {
      const u = totalFrames > 1 ? i / (totalFrames - 1) : 0;
      const pose = sampleKeyframes(choreo.keyframes, u);
      const elapsed = choreo.warmupElapsed + i * dt;
      const wantPng = Boolean(opts.qcDir && sampleIndices.has(i));

      const frameResult = await page.evaluate(
        ({ pos, look, fov, dtStep, elapsedSec, audioPulse, wantPngSample, w, h }) => {
          const engine = window.__spaceEngine;
          const space = engine.getActiveSpace();
          const renderer = engine.getRenderer();
          const cam = engine.getCamera();

          if (audioPulse && typeof space.setAudioEnergy === 'function') {
            const beat = Math.sin(elapsedSec * 4.2) * 0.5 + 0.5;
            const bass = 0.25 + 0.55 * beat * beat;
            const mid = 0.3 + 0.4 * (Math.sin(elapsedSec * 6.5 + 1.1) * 0.5 + 0.5);
            const treble = 0.2 + 0.45 * (Math.sin(elapsedSec * 11.0 + 2.3) * 0.5 + 0.5);
            space.setAudioEnergy(bass, mid, treble);
          }

          cam.position.set(pos[0], pos[1], pos[2]);
          cam.fov = fov;
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          cam.lookAt(look[0], look[1], look[2]);
          cam.updateMatrixWorld(true);

          window.__flowShaderTime = elapsedSec;
          space.update(dtStep, elapsedSec);
          space.render(renderer, cam);

          const canvas = renderer.domElement;
          const jpgUrl = canvas.toDataURL('image/jpeg', 0.98);
          const pngUrl = wantPngSample ? canvas.toDataURL('image/png') : null;
          return { jpgUrl, pngUrl };
        },
        {
          pos: pose.pos,
          look: pose.look,
          fov: pose.fov,
          dtStep: dt,
          elapsedSec: elapsed,
          audioPulse: choreo.audioPulse,
          wantPngSample: wantPng,
          w: width,
          h: height,
        }
      );

      const jpgBuf = Buffer.from(frameResult.jpgUrl.split(',')[1], 'base64');
      await writeChunk(proc.stdin, jpgBuf);

      if (frameResult.pngUrl && opts.qcDir) {
        fs.mkdirSync(opts.qcDir, { recursive: true });
        const tag = i === 0 ? 'start' : i === totalFrames - 1 ? 'end' : 'mid';
        const samplePath = path.join(opts.qcDir, `${formatKey}_${shot.id}_${tag}.png`);
        fs.writeFileSync(samplePath, Buffer.from(frameResult.pngUrl.split(',')[1], 'base64'));
        qcSamples.push(samplePath);
      }
    }

    proc.stdin.end();
    await done;

    const sizeBytes = fs.statSync(outPath).size;
    const elapsedSec = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(
      `[capture] DONE ${formatKey}/${shot.id}: ${(sizeBytes / (1024 * 1024)).toFixed(2)} MB in ${elapsedSec}s (pageErrors=${pageErrors.length})`
    );
    return {
      format: formatKey,
      id: shot.id,
      slug: shot.slug,
      rawPath: shot.rawPath,
      width,
      height,
      fps,
      frames: totalFrames,
      durationSec: Number((totalFrames / fps).toFixed(3)),
      sizeBytes,
      pageErrors,
      qcSamples,
    };
  } finally {
    await context.close();
  }
}

async function captureHeroStillPair(browser, opts, still) {
  const results = [];
  for (const variant of [
    { key: '16x9', width: 1920, height: 1080, view: still.view16x9, relPath: `promo/raw-shots/stills/${still.id}-16x9.png` },
    { key: '9x16', width: 1080, height: 1920, view: still.view9x16, relPath: `promo/raw-shots/stills/${still.id}-9x16.png` },
  ]) {
    const outPath = path.join(ROOT_DIR, variant.relPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    console.log(`[still] ${still.id} (${variant.key} ${variant.width}x${variant.height}) -> ${variant.relPath}`);

    const { context, page, pageErrors } = await prepareWorldPage(
      browser,
      opts.baseUrl,
      still.slug,
      variant.width,
      variant.height
    );
    try {
      const pngUrl = await page.evaluate(
        async ({ view, elapsedSec, audioPulse, w, h }) => {
          const engine = window.__spaceEngine;
          const space = engine.getActiveSpace();
          const renderer = engine.getRenderer();
          const cam = engine.getCamera();

          const p = cam.position.clone().set(view.pos[0], view.pos[1], view.pos[2]);
          const l = cam.position.clone().set(view.look[0], view.look[1], view.look[2]);
          engine.teleportTo(p, l, { preservePerch: true, switchToFirstPerson: true });
          cam.fov = view.fov;
          cam.aspect = w / h;
          cam.updateProjectionMatrix();

          await new Promise((res) => {
            let n = 0;
            const tick = () => (++n >= 24 ? res() : requestAnimationFrame(tick));
            requestAnimationFrame(tick);
          });

          engine.stop();

          if (audioPulse && typeof space.setAudioEnergy === 'function') {
            space.setAudioEnergy(0.65, 0.55, 0.5);
          }

          cam.position.set(view.pos[0], view.pos[1], view.pos[2]);
          cam.fov = view.fov;
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          cam.lookAt(view.look[0], view.look[1], view.look[2]);
          cam.updateMatrixWorld(true);

          window.__flowShaderTime = elapsedSec;
          space.update(1 / 30, elapsedSec);
          space.render(renderer, cam);
          return renderer.domElement.toDataURL('image/png');
        },
        {
          view: variant.view,
          elapsedSec: still.elapsed,
          audioPulse: still.audioPulse,
          w: variant.width,
          h: variant.height,
        }
      );

      fs.writeFileSync(outPath, Buffer.from(pngUrl.split(',')[1], 'base64'));
      const sizeBytes = fs.statSync(outPath).size;
      console.log(`[still] DONE ${variant.relPath} (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);
      results.push({
        id: still.id,
        format: variant.key,
        slug: still.slug,
        path: variant.relPath,
        width: variant.width,
        height: variant.height,
        sizeBytes,
        pageErrors,
      });
    } finally {
      await context.close();
    }
  }
  return results;
}

async function prepareMascotRoomPage(browser, baseUrl, slug, width, height, { hideHud = true, deviceScaleFactor = 1 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  const url = `${baseUrl}/space/${slug}?skipIntro=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(
    (expectedSlug) => {
      const e = window.__spaceEngine;
      const sp = e?.getActiveSpace?.();
      return !!(e && sp && sp.slug === expectedSlug && document.querySelector('canvas'));
    },
    slug,
    { timeout: 90000 }
  );
  await page.waitForSelector('[data-testid="open-spirit-room-btn"]', { timeout: 30000 });
  await page.click('[data-testid="open-spirit-room-btn"]');
  await page.waitForSelector('[data-testid="lobby-quick-join-btn"]', { timeout: 15000 });
  // Ensure rules consent box is checked if present
  const consentBox = await page.$('[data-testid="lobby-rules-checkbox"]');
  if (consentBox) {
    const checked = await consentBox.isChecked().catch(() => true);
    if (!checked) await consentBox.click();
  }
  await page.click('[data-testid="lobby-quick-join-btn"]');
  await page.waitForFunction(() => Boolean(window.__avatarManager), null, { timeout: 25000 });

  await page.evaluate(
    async ({ w, h, hideHudFlag }) => {
      const engine = window.__spaceEngine;
      const cc = window.__cameraController;
      const mgr = window.__avatarManager;
      const renderer = engine.getRenderer();
      const cam = engine.getCamera();

      engine.setQualityTier?.('ultra');
      engine.setCinematicLetterbox?.(0.0);
      if (cc) {
        cc.setAutoPan360?.(false);
        cc.setCinematicMode?.(false);
      }

      if (hideHudFlag) {
        // Freeze live WS snapshot overwrites so choreographed cast stays 100% deterministic
        window.__promoOrigSync = mgr.syncSnapshot.bind(mgr);
        mgr.syncSnapshot = () => {};

        const style = document.createElement('style');
        style.id = '__promo_hud_hide';
        style.textContent = `
          html, body { margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #000 !important; }
          body * { visibility: hidden !important; }
          canvas {
            visibility: visible !important;
            position: fixed !important;
            inset: 0 !important;
            width: ${w}px !important;
            height: ${h}px !important;
            z-index: 99999 !important;
            filter: none !important;
          }
        `;
        document.head.appendChild(style);
      }

      if (renderer.domElement.width !== w * window.devicePixelRatio || renderer.domElement.height !== h * window.devicePixelRatio) {
        window.dispatchEvent(new Event('resize'));
      }
      cam.aspect = w / h;
      cam.updateProjectionMatrix();

      await new Promise((resolve) => {
        let n = 0;
        const tick = () => (++n >= 28 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      });
    },
    { w: width, h: height, hideHudFlag: hideHud }
  );

  return { context, page, pageErrors };
}

function getMascotScenarioConfig(shotId, formatKey) {
  if (shotId === 's10_mascot_study_group') {
    const isVert = formatKey === '9x16';
    return {
      slug: 'ghibli-valley',
      warmupElapsed: 4.0,
      audioPulse: false,
      studyingMode: false,
      anchor: [3.8, 0, 12.6],
      keyframes: isVert
        ? [
            { t: 0.0, pos: [2.8, 2.55, 24.4], look: [3.8, 1.5, 12.2], fov: 60 },
            { t: 0.5, pos: [3.8, 2.6, 23.0], look: [3.8, 1.52, 12.2], fov: 58 },
            { t: 1.0, pos: [4.6, 2.68, 21.8], look: [3.8, 1.54, 12.2], fov: 57 },
          ]
        : [
            { t: 0.0, pos: [2.7, 2.35, 20.8], look: [3.8, 1.42, 12.2], fov: 46 },
            { t: 0.5, pos: [3.8, 2.48, 19.4], look: [3.8, 1.46, 12.2], fov: 45 },
            { t: 1.0, pos: [4.9, 2.62, 18.0], look: [3.8, 1.48, 12.2], fov: 44 },
          ],
      cast: isVert
        ? [
            { id: 'm1', name: 'Capybara Chill', char: 'capybara-chill', dx: -0.95, dz: 0.7, dy: 0, facing: 1, hat: 'tangerine', glasses: 'none', held: 'boba', loc: 'walk', inter: 'tea-toast', emote: 'coffee', chat: 'Chill học bài cùng nhau!', vfx: 'tangerine_onsen' },
            { id: 'm2', name: 'Mèo Bongo', char: 'meo-bongo', dx: 0.95, dz: 0.6, dy: 0, facing: -1, hat: 'none', glasses: 'pixel', held: 'keyboard', loc: 'walk', inter: 'bongo-jam', emote: 'music', chat: 'Pomodoro 25 phút thôi!', vfx: 'bongo_notes' },
            { id: 'm3', name: 'Tiểu Kỳ Lân', char: 'tieu-ky-lan', dx: -1.85, dz: -0.4, dy: 0, facing: 1, hat: 'crown', glasses: 'none', held: 'none', loc: 'walk', inter: 'group-cheer', emote: 'sparkle', chat: 'Cố lên cả nhà ơi!', vfx: 'rainbow_stars' },
            { id: 'm4', name: 'Hồ Ly Chín Đuôi', char: 'ho-ly-chin-duoi', dx: 1.9, dz: -0.4, dy: 0, facing: -1, hat: 'none', glasses: 'none', held: 'boba', loc: 'walk', inter: 'star-wish', emote: 'heart', chat: 'Không gian Ghibli thật chill!', vfx: 'sakura_tails' },
            { id: 'm5', name: 'Tiểu Thanh Long', char: 'tieu-thanh-long', dx: 0.0, dz: -1.5, dy: 0.9, facing: 1, hat: 'wizard', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'victory-jump', emote: 'fire', chat: 'Hoàn thành mục tiêu nào!', vfx: 'dragon_orb' },
            { id: 'm6', name: 'Mèo Thần Tài', char: 'meo-than-tai', dx: -1.25, dz: -1.5, dy: 0, facing: 1, hat: 'party', glasses: 'shades', held: 'pencil', loc: 'walk', inter: 'confetti-pop', emote: 'trophy', chat: 'Chúc mọi người thi tốt!', vfx: 'gold_coins' },
          ]
        : [
            { id: 'm1', name: 'Capybara Chill', char: 'capybara-chill', dx: -1.15, dz: 0.8, dy: 0, facing: 1, hat: 'tangerine', glasses: 'none', held: 'boba', loc: 'walk', inter: 'tea-toast', emote: 'coffee', chat: 'Chill học bài cùng nhau!', vfx: 'tangerine_onsen' },
            { id: 'm2', name: 'Mèo Bongo', char: 'meo-bongo', dx: 1.2, dz: 0.7, dy: 0, facing: -1, hat: 'none', glasses: 'pixel', held: 'keyboard', loc: 'walk', inter: 'bongo-jam', emote: 'music', chat: 'Pomodoro 25 phút thôi!', vfx: 'bongo_notes' },
            { id: 'm3', name: 'Tiểu Kỳ Lân', char: 'tieu-ky-lan', dx: -2.75, dz: 0.1, dy: 0, facing: 1, hat: 'crown', glasses: 'none', held: 'none', loc: 'walk', inter: 'group-cheer', emote: 'sparkle', chat: 'Cố lên cả nhà ơi!', vfx: 'rainbow_stars' },
            { id: 'm4', name: 'Hồ Ly Chín Đuôi', char: 'ho-ly-chin-duoi', dx: 2.8, dz: 0.05, dy: 0, facing: -1, hat: 'none', glasses: 'none', held: 'boba', loc: 'walk', inter: 'star-wish', emote: 'heart', chat: 'Không gian Ghibli thật chill!', vfx: 'sakura_tails' },
            { id: 'm5', name: 'Tiểu Thanh Long', char: 'tieu-thanh-long', dx: 0.05, dz: -1.3, dy: 0.85, facing: 1, hat: 'wizard', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'victory-jump', emote: 'fire', chat: 'Hoàn thành mục tiêu nào!', vfx: 'dragon_orb' },
            { id: 'm6', name: 'Mèo Thần Tài', char: 'meo-than-tai', dx: -1.9, dz: -1.25, dy: 0, facing: 1, hat: 'party', glasses: 'shades', held: 'pencil', loc: 'walk', inter: 'confetti-pop', emote: 'trophy', chat: 'Chúc mọi người thi tốt!', vfx: 'gold_coins' },
          ],
      vfxBeats: [
        { frame: 18, playerId: 'm1', vfx: 'tangerine_onsen', boopWith: 'm2' },
        { frame: 55, playerId: 'm2', vfx: 'bongo_notes', boopWith: 'm4' },
        { frame: 95, playerId: 'm3', vfx: 'rainbow_stars', boopWith: 'm1' },
        { frame: 135, playerId: 'm4', vfx: 'sakura_tails', boopWith: 'm2' },
        { frame: 175, playerId: 'm5', vfx: 'dragon_orb', boopWith: 'm6' },
        { frame: 215, playerId: 'm6', vfx: 'gold_coins', boopWith: 'm3' },
      ],
    };
  }

  // s11_mascot_cozy_focus (Lantern Night open mirror water clear of pavilion roof, serene glowing aura)
  const isVert = formatKey === '9x16';
  return {
    slug: 'lantern-night',
    warmupElapsed: 4.5,
    audioPulse: true,
    studyingMode: false,
    cozyAuraMode: true,
    studyHub: null,
    anchor: [0, 0, 2.5],
    keyframes: isVert
      ? [
          { t: 0.0, pos: [-1.4, 2.6, 13.6], look: [0, 2.4, 2.2], fov: 60 },
          { t: 0.5, pos: [0.0, 2.75, 12.4], look: [0, 2.55, 2.0], fov: 58 },
          { t: 1.0, pos: [1.4, 2.9, 11.4], look: [0, 2.7, 1.8], fov: 56 },
        ]
      : [
          { t: 0.0, pos: [-2.4, 2.55, 12.8], look: [0, 2.35, 2.2], fov: 48 },
          { t: 0.5, pos: [0.0, 2.75, 11.6], look: [0, 2.5, 2.0], fov: 47 },
          { t: 1.0, pos: [2.4, 2.95, 10.6], look: [0, 2.65, 1.8], fov: 46 },
        ],
    cast: isVert
      ? [
          { id: 's1', name: 'Capybara Chill', char: 'capybara-chill', dx: -0.95, dz: 0.7, dy: 0.55, facing: 1, hat: 'tangerine', glasses: 'none', held: 'boba', loc: 'cloud', inter: 'zen-meditate', emote: 'sparkle', chat: 'Tập trung 25:00!', vfx: 'lantern_wisp_glow' },
          { id: 's2', name: 'Mèo Bongo', char: 'meo-bongo', dx: 0.95, dz: 0.65, dy: 0.55, facing: -1, hat: 'none', glasses: 'pixel', held: 'keyboard', loc: 'cloud', inter: 'zen-meditate', emote: 'music', chat: 'Lofi & Pomodoro', vfx: 'moon_crescent_glow' },
          { id: 's3', name: 'Tiểu Kỳ Lân', char: 'tieu-ky-lan', dx: -1.85, dz: -0.45, dy: 0.95, facing: 1, hat: 'crown', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'star-wish', emote: 'bulb', chat: 'Đang ôn bài!', vfx: 'rainbow_stars' },
          { id: 's4', name: 'Hồ Ly Chín Đuôi', char: 'ho-ly-chin-duoi', dx: 1.85, dz: -0.45, dy: 0.95, facing: -1, hat: 'none', glasses: 'none', held: 'boba', loc: 'cloud', inter: 'moon-gaze', emote: 'heart', chat: 'Cùng nhau tiến bộ!', vfx: 'sakura_tails' },
          { id: 's5', name: 'Tiểu Thanh Long', char: 'tieu-thanh-long', dx: 0.0, dz: -1.5, dy: 1.65, facing: 1, hat: 'wizard', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'zen-meditate', emote: 'fire', chat: 'Giữ chuỗi học 14 ngày', vfx: 'forest_firefly_swirl' },
          { id: 's6', name: 'Thỏ Ngọc Trăng', char: 'tho-ngoc-trang', dx: -1.1, dz: -1.55, dy: 1.3, facing: 1, hat: 'party', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'moon-gaze', emote: 'sparkle', chat: 'Hào quang sáng rực!', vfx: 'lantern_wisp_glow' },
        ]
      : [
          { id: 's1', name: 'Capybara Chill', char: 'capybara-chill', dx: -1.2, dz: 0.85, dy: 0.5, facing: 1, hat: 'tangerine', glasses: 'none', held: 'boba', loc: 'cloud', inter: 'zen-meditate', emote: 'sparkle', chat: 'Tập trung 25:00!', vfx: 'lantern_wisp_glow' },
          { id: 's2', name: 'Mèo Bongo', char: 'meo-bongo', dx: 1.25, dz: 0.8, dy: 0.5, facing: -1, hat: 'none', glasses: 'pixel', held: 'keyboard', loc: 'cloud', inter: 'zen-meditate', emote: 'music', chat: 'Lofi & Pomodoro', vfx: 'moon_crescent_glow' },
          { id: 's3', name: 'Tiểu Kỳ Lân', char: 'tieu-ky-lan', dx: -2.9, dz: -0.1, dy: 0.95, facing: 1, hat: 'crown', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'star-wish', emote: 'bulb', chat: 'Đang ôn bài!', vfx: 'rainbow_stars' },
          { id: 's4', name: 'Hồ Ly Chín Đuôi', char: 'ho-ly-chin-duoi', dx: 2.95, dz: -0.1, dy: 0.95, facing: -1, hat: 'none', glasses: 'none', held: 'boba', loc: 'cloud', inter: 'moon-gaze', emote: 'heart', chat: 'Cùng nhau tiến bộ!', vfx: 'sakura_tails' },
          { id: 's5', name: 'Tiểu Thanh Long', char: 'tieu-thanh-long', dx: 0.0, dz: -1.35, dy: 1.55, facing: 1, hat: 'wizard', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'zen-meditate', emote: 'fire', chat: 'Giữ chuỗi học 14 ngày', vfx: 'forest_firefly_swirl' },
          { id: 's6', name: 'Thỏ Ngọc Trăng', char: 'tho-ngoc-trang', dx: -1.85, dz: -1.45, dy: 1.25, facing: 1, hat: 'party', glasses: 'none', held: 'pencil', loc: 'cloud', inter: 'moon-gaze', emote: 'sparkle', chat: 'Hào quang sáng rực!', vfx: 'lantern_wisp_glow' },
        ],
    vfxBeats: [
      { frame: 20, playerId: 's1', vfx: 'lantern_wisp_glow' },
      { frame: 65, playerId: 's2', vfx: 'moon_crescent_glow' },
      { frame: 110, playerId: 's3', vfx: 'forest_firefly_swirl' },
      { frame: 155, playerId: 's4', vfx: 'sakura_tails' },
      { frame: 200, playerId: 's5', vfx: 'rainbow_stars' },
    ],
  };
}

async function captureMascotShot(browser, opts, formatKey, shotId, width, height, totalFrames, fps) {
  const cfg = getMascotScenarioConfig(shotId, formatKey);
  const relPath = `promo/raw-shots/${formatKey}/${shotId}.mp4`;
  const outPath = path.join(ROOT_DIR, relPath);
  const tStart = Date.now();
  console.log(`[mascot] ${formatKey} ${shotId} (${cfg.slug}): ${totalFrames}f @ ${width}x${height} -> ${relPath}`);

  const { context, page, pageErrors } = await prepareMascotRoomPage(browser, opts.baseUrl, cfg.slug, width, height, { hideHud: true });

  try {
    // Initialize deterministic virtual clock, compute real ground heights, populate choreographed 6-mascot cast, and warm up 36 deterministic frames
    await page.evaluate(
      ({ cfgData, w, h, fpsVal }) => {
        const engine = window.__spaceEngine;
        const space = engine.getActiveSpace();
        const renderer = engine.getRenderer();
        const cam = engine.getCamera();
        const mgr = window.__avatarManager;

        engine.stop();

        // Install deterministic virtual clock so AvatarManager/StudyAura/InteractionChoreography step smoothly at exact 30fps
        const basePerf = performance.now();
        const baseWall = Date.now();
        window.__promoVirtualOffsetMs = 0;
        performance.now = () => basePerf + window.__promoVirtualOffsetMs;
        Date.now = () => baseWall + window.__promoVirtualOffsetMs;

        const safeGround = (x, z) => {
          try {
            const y = Number(space.getGroundHeight?.(x, z));
            return Number.isFinite(y) ? y : 0;
          } catch {
            return 0;
          }
        };

        const anchorY = cfgData.studyingMode ? 0 : safeGround(cfgData.anchor[0], cfgData.anchor[2]);
        window.__promoAnchorY = anchorY;

        const buildPlayers = (nowWall) =>
          cfgData.cast.map((m, idx) => {
            const px = cfgData.anchor[0] + m.dx;
            const pz = cfgData.anchor[2] + m.dz;
            const gy = cfgData.studyingMode ? m.dy : safeGround(px, pz) + m.dy;
            return {
              id: m.id,
              name: m.name,
              role: idx === 0 ? 'host' : 'member',
              isBot: false,
              characterId: m.char,
              locomotion: m.loc,
              accessories: {
                hat: m.hat,
                glasses: m.glasses,
                held: m.held,
                statusSign: cfgData.studyingMode ? 'Pomodoro 25:00' : 'Studying',
              },
              combinedForm: null,
              combinedWithId: null,
              powerUp: cfgData.studyingMode || cfgData.cozyAuraMode ? { type: 'aura', expiresAt: nowWall + 300000 } : null,
              pos: [px, gy, pz],
              vel: [0, 0],
              facing: m.facing,
              animState: idx % 2 === 0 ? 'action' : 'idle',
              actionUntil: nowWall + 300000,
              boopCooldownUntil: 0,
              activeEmote: { id: m.emote, magnified: true, expiresAt: nowWall + 300000 },
              activeChat: { text: m.chat, voteTag: null, expiresAt: nowWall + 300000 },
              activeInteraction: {
                id: m.inter,
                startedAt: nowWall - idx * 350,
                expiresAt: nowWall + 300000,
                partnerId: null,
              },
              pendingContagion: null,
              studying: Boolean(cfgData.studyingMode),
              studyingSince: cfgData.studyingMode ? nowWall - (42 + idx * 5) * 60 * 1000 : undefined,
              joinedAt: nowWall - 60000,
            };
          });

        const snapshot = {
          roomCode: 'DREAMER',
          spaceSlug: cfgData.slug,
          isPublic: true,
          silentMode: false,
          roleSwapMode: false,
          magnifyEmotes: true,
          serverTime: Date.now(),
          votingZone: {
            active: false,
            center: [0, 0, 0],
            radius: 5,
            question: '',
            agreeLabel: '',
            disagreeLabel: '',
            agreeCount: 0,
            disagreeCount: 0,
            quickVoteAgree: 0,
            quickVoteDisagree: 0,
          },
          vibeMetrics: { vibeScore: 999, totalBoops: 42, totalCombos: 12 },
          players: buildPlayers(Date.now()),
          stickers: [],
          microEvent: null,
          combineOffers: [],
          studyHub: cfgData.studyingMode ? cfgData.studyHub : null,
        };
        window.__promoSnapshot = snapshot;

        // Position camera at frame 0 pose before syncing so frustum culling keeps all 6 mascots visible
        const k0 = cfgData.keyframes[0];
        const yOff = cfgData.studyingMode ? 0 : anchorY;
        cam.position.set(k0.pos[0], k0.pos[1] + yOff, k0.pos[2]);
        cam.fov = k0.fov;
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
        cam.lookAt(k0.look[0], k0.look[1] + yOff, k0.look[2]);
        cam.updateMatrixWorld(true);

        window.__promoOrigSync(snapshot, null);

        // Warm up 36 deterministic frames so pop-in finishes and study aura flames/rings are already vibrant at frame 0
        const dt = 1 / fpsVal;
        for (let wIdx = 0; wIdx < 36; wIdx++) {
          window.__promoVirtualOffsetMs += 1000 / fpsVal;
          const el = cfgData.warmupElapsed - (36 - wIdx) * dt;
          if (cfgData.audioPulse && typeof space.setAudioEnergy === 'function') {
            space.setAudioEnergy(0.45, 0.4, 0.35);
          }
          mgr.update(dt, el, { skipProjection: true });
          space.update(dt, el);
          space.render(renderer, cam);
        }
      },
      { cfgData: cfg, w: width, h: height, fpsVal: fps }
    );

    const { proc, done } = spawnFfmpegEncoder(outPath, fps, width, height);
    const sampleIndices = new Set([0, Math.floor(totalFrames / 2), totalFrames - 1]);
    const qcSamples = [];
    const dt = 1 / fps;

    for (let i = 0; i < totalFrames; i++) {
      const u = totalFrames > 1 ? i / (totalFrames - 1) : 0;
      const pose = sampleKeyframes(cfg.keyframes, u);
      const elapsed = cfg.warmupElapsed + i * dt;
      const beat = cfg.vfxBeats.find((b) => b.frame === i) || null;
      const wantPng = Boolean(opts.qcDir && sampleIndices.has(i));

      const frameResult = await page.evaluate(
        ({ pos, look, fov, dtStep, elapsedSec, audioPulse, studyingMode, beatEvent, wantPngSample, w, h, fpsVal }) => {
          const engine = window.__spaceEngine;
          const space = engine.getActiveSpace();
          const renderer = engine.getRenderer();
          const cam = engine.getCamera();
          const mgr = window.__avatarManager;

          window.__promoVirtualOffsetMs += 1000 / fpsVal;
          const yOff = studyingMode ? 0 : window.__promoAnchorY || 0;

          if (audioPulse && typeof space.setAudioEnergy === 'function') {
            const pulse = Math.sin(elapsedSec * 3.8) * 0.5 + 0.5;
            space.setAudioEnergy(0.3 + 0.45 * pulse, 0.35 + 0.3 * pulse, 0.3);
          }

          cam.position.set(pos[0], pos[1] + yOff, pos[2]);
          cam.fov = fov;
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          cam.lookAt(look[0], look[1] + yOff, look[2]);
          cam.updateMatrixWorld(true);

          if (beatEvent) {
            const pA = window.__promoSnapshot.players.find((p) => p.id === beatEvent.playerId);
            if (pA) {
              const events = [
                {
                  type: 'interaction',
                  playerId: beatEvent.playerId,
                  partnerId: beatEvent.boopWith || null,
                  interactionId: pA.activeInteraction?.id || 'group-cheer',
                  vfx: beatEvent.vfx,
                  pos: pA.pos,
                  timestamp: Date.now(),
                },
              ];
              if (beatEvent.boopWith) {
                events.push({
                  type: 'boop',
                  playerAId: beatEvent.playerId,
                  playerBId: beatEvent.boopWith,
                  pos: pA.pos,
                  timestamp: Date.now(),
                });
              }
              mgr.handleRoomEvents(events);
            }
          }

          window.__flowShaderTime = elapsedSec;
          mgr.update(dtStep, elapsedSec, { skipProjection: true });
          space.update(dtStep, elapsedSec);
          space.render(renderer, cam);

          const canvas = renderer.domElement;
          return {
            jpgUrl: canvas.toDataURL('image/jpeg', 0.98),
            pngUrl: wantPngSample ? canvas.toDataURL('image/png') : null,
          };
        },
        {
          pos: pose.pos,
          look: pose.look,
          fov: pose.fov,
          dtStep: dt,
          elapsedSec: elapsed,
          audioPulse: cfg.audioPulse,
          studyingMode: cfg.studyingMode,
          beatEvent: beat,
          wantPngSample: wantPng,
          w: width,
          h: height,
          fpsVal: fps,
        }
      );

      await writeChunk(proc.stdin, Buffer.from(frameResult.jpgUrl.split(',')[1], 'base64'));
      if (frameResult.pngUrl && opts.qcDir) {
        fs.mkdirSync(opts.qcDir, { recursive: true });
        const tag = i === 0 ? 'start' : i === totalFrames - 1 ? 'end' : 'mid';
        const samplePath = path.join(opts.qcDir, `${formatKey}_${shotId}_${tag}.png`);
        fs.writeFileSync(samplePath, Buffer.from(frameResult.pngUrl.split(',')[1], 'base64'));
        qcSamples.push(samplePath);
      }
    }

    proc.stdin.end();
    await done;

    const sizeBytes = fs.statSync(outPath).size;
    console.log(
      `[mascot] DONE ${formatKey}/${shotId}: ${(sizeBytes / (1024 * 1024)).toFixed(2)} MB in ${((Date.now() - tStart) / 1000).toFixed(1)}s (pageErrors=${pageErrors.length})`
    );
    return {
      format: formatKey,
      id: shotId,
      slug: cfg.slug,
      rawPath: relPath,
      width,
      height,
      fps,
      frames: totalFrames,
      durationSec: Number((totalFrames / fps).toFixed(3)),
      sizeBytes,
      pageErrors,
      qcSamples,
    };
  } finally {
    await context.close();
  }
}

async function captureMascotHeroStills(browser, opts) {
  const results = [];
  for (const variant of [
    { formatKey: '16x9', width: 1920, height: 1080, relPath: 'promo/raw-shots/stills/poster-05-study-mascots-16x9.png' },
    { formatKey: '9x16', width: 1080, height: 1920, relPath: 'promo/raw-shots/stills/poster-05-study-mascots-9x16.png' },
  ]) {
    const cfg = getMascotScenarioConfig('s10_mascot_study_group', variant.formatKey);
    const outPath = path.join(ROOT_DIR, variant.relPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    console.log(`[still] poster-05-study-mascots (${variant.formatKey}) -> ${variant.relPath}`);

    const { context, page, pageErrors } = await prepareMascotRoomPage(
      browser,
      opts.baseUrl,
      cfg.slug,
      variant.width,
      variant.height,
      { hideHud: true }
    );
    try {
      const pngUrl = await page.evaluate(
        ({ cfgData, w, h }) => {
          const engine = window.__spaceEngine;
          const space = engine.getActiveSpace();
          const renderer = engine.getRenderer();
          const cam = engine.getCamera();
          const mgr = window.__avatarManager;

          engine.stop();
          const basePerf = performance.now();
          const baseWall = Date.now();
          let offset = 0;
          performance.now = () => basePerf + offset;
          Date.now = () => baseWall + offset;

          const safeGround = (x, z) => {
            try {
              const y = Number(space.getGroundHeight?.(x, z));
              return Number.isFinite(y) ? y : 0;
            } catch {
              return 0;
            }
          };
          const anchorY = safeGround(cfgData.anchor[0], cfgData.anchor[2]);
          const kMid = cfgData.keyframes[1];
          cam.position.set(kMid.pos[0], kMid.pos[1] + anchorY, kMid.pos[2]);
          cam.fov = kMid.fov;
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          cam.lookAt(kMid.look[0], kMid.look[1] + anchorY, kMid.look[2]);
          cam.updateMatrixWorld(true);

          const nowWall = Date.now();
          const players = cfgData.cast.map((m, idx) => {
            const px = cfgData.anchor[0] + m.dx;
            const pz = cfgData.anchor[2] + m.dz;
            const gy = safeGround(px, pz) + m.dy;
            return {
              id: m.id,
              name: m.name,
              role: idx === 0 ? 'host' : 'member',
              isBot: false,
              characterId: m.char,
              locomotion: m.loc,
              accessories: { hat: m.hat, glasses: m.glasses, held: m.held, statusSign: 'Studying' },
              combinedForm: null,
              combinedWithId: null,
              powerUp: null,
              pos: [px, gy, pz],
              vel: [0, 0],
              facing: m.facing,
              animState: 'action',
              actionUntil: nowWall + 300000,
              boopCooldownUntil: 0,
              activeEmote: { id: m.emote, magnified: true, expiresAt: nowWall + 300000 },
              activeChat: { text: m.chat, voteTag: null, expiresAt: nowWall + 300000 },
              activeInteraction: { id: m.inter, startedAt: nowWall - idx * 300, expiresAt: nowWall + 300000, partnerId: null },
              pendingContagion: null,
              studying: false,
              joinedAt: nowWall - 60000,
            };
          });

          window.__promoOrigSync(
            {
              roomCode: 'DREAMER',
              spaceSlug: cfgData.slug,
              isPublic: true,
              silentMode: false,
              roleSwapMode: false,
              magnifyEmotes: true,
              serverTime: nowWall,
              votingZone: { active: false, center: [0, 0, 0], radius: 5, question: '', agreeLabel: '', disagreeLabel: '', agreeCount: 0, disagreeCount: 0, quickVoteAgree: 0, quickVoteDisagree: 0 },
              vibeMetrics: { vibeScore: 999, totalBoops: 42, totalCombos: 12 },
              players,
              stickers: [],
              microEvent: null,
              combineOffers: [],
              studyHub: null,
            },
            null
          );

          for (let f = 0; f < 45; f++) {
            offset += 33.333;
            if (f === 26) {
              mgr.handleRoomEvents([
                { type: 'interaction', playerId: 'm1', partnerId: 'm2', interactionId: 'tea-toast', vfx: 'tangerine_onsen', pos: players[0].pos, timestamp: Date.now() },
                { type: 'interaction', playerId: 'm3', partnerId: 'm4', interactionId: 'group-cheer', vfx: 'rainbow_stars', pos: players[2].pos, timestamp: Date.now() },
                { type: 'interaction', playerId: 'm5', partnerId: null, interactionId: 'victory-jump', vfx: 'dragon_orb', pos: players[4].pos, timestamp: Date.now() },
              ]);
            }
            mgr.update(1 / 30, 4.0 + f / 30, { skipProjection: true });
            space.update(1 / 30, 4.0 + f / 30);
            space.render(renderer, cam);
          }
          return renderer.domElement.toDataURL('image/png');
        },
        { cfgData: cfg, w: variant.width, h: variant.height }
      );

      fs.writeFileSync(outPath, Buffer.from(pngUrl.split(',')[1], 'base64'));
      const sizeBytes = fs.statSync(outPath).size;
      console.log(`[still] DONE ${variant.relPath} (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);
      results.push({
        id: 'poster-05-study-mascots',
        format: variant.formatKey,
        slug: cfg.slug,
        path: variant.relPath,
        width: variant.width,
        height: variant.height,
        sizeBytes,
        pageErrors,
      });
    } finally {
      await context.close();
    }
  }
  return results;
}

async function captureUiPlates(browser, opts) {
  const uiDir = path.join(RAW_ROOT, 'ui-plates');
  fs.mkdirSync(uiDir, { recursive: true });
  const results = [];

  // 1. Real 58+ Mascot Picker Modal (RoomLobbyModal) on Ghibli Valley
  {
    const relPath = 'promo/raw-shots/ui-plates/mascot-picker.png';
    const outPath = path.join(ROOT_DIR, relPath);
    console.log(`[ui-plate] Capturing ${relPath}...`);
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    try {
      await page.goto(`${opts.baseUrl}/space/ghibli-valley?skipIntro=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('[data-testid="open-spirit-room-btn"]', { timeout: 30000 });
      await page.waitForTimeout(800);
      await page.click('[data-testid="open-spirit-room-btn"]');
      await page.waitForSelector('[data-testid="spirit-card-capybara-chill"]', { timeout: 15000 });
      const locBtn = await page.$('[data-testid="lobby-locale-toggle"]');
      if (locBtn) {
        const txt = (await locBtn.textContent()) || '';
        if (txt.includes('EN')) {
          await locBtn.click();
          await page.waitForTimeout(300);
        }
      }
      await page.click('[data-testid="spirit-card-capybara-chill"]');
      await page.waitForTimeout(500);
      // Crop cleanly to the lobby modal card
      const modalClip = await page.evaluate(() => {
        const card = document.querySelector('[data-testid="lobby-quick-join-btn"]')?.closest('[role="dialog"], div[style*="backdrop-filter"], div[style*="border-radius"]');
        let el = card;
        while (el && el.parentElement && el.getBoundingClientRect().width < 520) {
          el = el.parentElement;
        }
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.max(0, Math.floor(r.left - 12)), y: Math.max(0, Math.floor(r.top - 12)), width: Math.min(window.innerWidth, Math.ceil(r.width + 24)), height: Math.min(window.innerHeight, Math.ceil(r.height + 24)) };
      });
      await page.screenshot({ path: outPath, clip: modalClip || undefined, type: 'png' });
      const sizeBytes = fs.statSync(outPath).size;
      console.log(`[ui-plate] DONE ${relPath} (${(sizeBytes / 1024).toFixed(0)} KB)`);
      results.push({ id: 'mascot-picker', path: relPath, sizeBytes });
    } finally {
      await ctx.close();
    }
  }

  // 2. Real Atmosphere & Weather Controls Popover on Vietnam Heritage
  {
    const relPath = 'promo/raw-shots/ui-plates/atmosphere-controls.png';
    const outPath = path.join(ROOT_DIR, relPath);
    console.log(`[ui-plate] Capturing ${relPath}...`);
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    try {
      await page.goto(`${opts.baseUrl}/space/vietnam-heritage?skipIntro=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('[data-testid="atmosphere-btn"]', { timeout: 30000 });
      await page.waitForTimeout(1000);
      await page.click('[data-testid="atmosphere-btn"]');
      await page.waitForSelector('[data-testid="atmosphere-time-sunset"]', { timeout: 10000 }).catch(() => page.waitForTimeout(600));
      await page.waitForTimeout(500);
      const popClip = await page.evaluate(() => {
        const inner = document.querySelector('[data-testid^="atmosphere-time-"]');
        let el = inner;
        while (el && el.parentElement && el.getBoundingClientRect().height < 220) {
          el = el.parentElement;
        }
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.max(0, Math.floor(r.left - 14)), y: Math.max(0, Math.floor(r.top - 14)), width: Math.min(window.innerWidth - Math.max(0, Math.floor(r.left - 14)), Math.ceil(r.width + 28)), height: Math.min(window.innerHeight - Math.max(0, Math.floor(r.top - 14)), Math.ceil(r.height + 28)) };
      });
      await page.screenshot({ path: outPath, clip: popClip || undefined, type: 'png' });
      const sizeBytes = fs.statSync(outPath).size;
      console.log(`[ui-plate] DONE ${relPath} (${(sizeBytes / 1024).toFixed(0)} KB)`);
      results.push({ id: 'atmosphere-controls', path: relPath, sizeBytes });
    } finally {
      await ctx.close();
    }
  }

  // 3. Real Focus Window / Pomodoro Overlay Card on Lantern Night
  {
    const relPath = 'promo/raw-shots/ui-plates/focus-pomodoro.png';
    const outPath = path.join(ROOT_DIR, relPath);
    console.log(`[ui-plate] Capturing ${relPath}...`);
    const { context, page } = await prepareMascotRoomPage(browser, opts.baseUrl, 'lantern-night', 1440, 900, { hideHud: false, deviceScaleFactor: 2 });
    try {
      const studyBtn = (await page.$('[data-testid="dock-focus-study-btn"]')) || (await page.$('[data-testid="dock-focus-lock-btn"]'));
      if (studyBtn) {
        await studyBtn.click();
        await page.waitForSelector('[data-testid="focus-control-card"]', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(400);
        // Spawn demo co-studiers & set them studying if buttons exist
        const spawnBtn = await page.$('[data-testid="focus-spawn-bots-btn"]');
        if (spawnBtn) {
          await spawnBtn.click();
          await page.waitForTimeout(450);
          const botsStudyBtn = await page.$('[data-testid="focus-bots-study-btn"]');
          if (botsStudyBtn) {
            await botsStudyBtn.click();
            await page.waitForTimeout(450);
          }
        }
        // Start Pomodoro timer briefly so it shows active focus ring
        const startBtn = await page.$('[data-testid="focus-timer-toggle"]');
        if (startBtn) {
          await startBtn.click();
          await page.waitForTimeout(600);
        }
      }
      const focusClip = await page.evaluate(() => {
        const card = document.querySelector('[data-testid="focus-control-card"]');
        if (!card) return null;
        const r = card.getBoundingClientRect();
        return { x: Math.max(0, Math.floor(r.left - 12)), y: Math.max(0, Math.floor(r.top - 12)), width: Math.min(window.innerWidth - Math.max(0, Math.floor(r.left - 12)), Math.ceil(r.width + 24)), height: Math.min(window.innerHeight - Math.max(0, Math.floor(r.top - 12)), Math.ceil(r.height + 24)) };
      });
      await page.screenshot({ path: outPath, clip: focusClip || undefined, type: 'png' });
      const sizeBytes = fs.statSync(outPath).size;
      console.log(`[ui-plate] DONE ${relPath} (${(sizeBytes / 1024).toFixed(0)} KB)`);
      results.push({ id: 'focus-pomodoro', path: relPath, sizeBytes });
    } finally {
      await context.close();
    }
  }

  // 4. Real Live Multiplayer Room HUD + Floating Chat & Emote Bubbles on Ghibli Valley
  {
    const relPath = 'promo/raw-shots/ui-plates/room-hud-bubbles.png';
    const outPath = path.join(ROOT_DIR, relPath);
    console.log(`[ui-plate] Capturing ${relPath}...`);
    const { context, page } = await prepareMascotRoomPage(browser, opts.baseUrl, 'ghibli-valley', 1440, 900, { hideHud: false, deviceScaleFactor: 1 });
    try {
      // Trigger a real chat message and emote via the authentic Room HUD controls
      const emoteBtn = await page.$('[data-testid^="emote-btn-"]');
      if (emoteBtn) await emoteBtn.click().catch(() => {});
      const chatInput = await page.$('[data-testid="room-chat-input"]');
      if (chatInput) {
        await chatInput.fill('Cố lên mọi người! Tập trung 25 phút nào!');
        await page.keyboard.press('Enter');
      }
      await page.waitForTimeout(900);
      await page.screenshot({ path: outPath, type: 'png' });
      const sizeBytes = fs.statSync(outPath).size;
      console.log(`[ui-plate] DONE ${relPath} (${(sizeBytes / 1024).toFixed(0)} KB)`);
      results.push({ id: 'room-hud-bubbles', path: relPath, sizeBytes });
    } finally {
      await context.close();
    }
  }

  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const shotSheet = JSON.parse(fs.readFileSync(SHOT_SHEET_PATH, 'utf8'));
  const fps = shotSheet.fps || 30;

  await verifyServer(opts.baseUrl);
  fs.mkdirSync(RAW_ROOT, { recursive: true });

  const browser = await launchBrowser();
  const manifestPath = path.join(RAW_ROOT, 'manifest.json');
  const existingManifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { capturedAt: null, fps, clips16x9: [], clips9x16: [], stills: [], uiPlates: [] };
  if (!Array.isArray(existingManifest.uiPlates)) existingManifest.uiPlates = [];

  const upsert = (arr, item, keyFn) => {
    const k = keyFn(item);
    const idx = arr.findIndex((x) => keyFn(x) === k);
    if (idx >= 0) arr[idx] = item;
    else arr.push(item);
  };

  try {
    if (opts.format === 'all' || opts.format === '16x9') {
      for (const shot of shotSheet.master16x9.shots) {
        if (!shot.rawPath || !CAMERA_CHOREOGRAPHY['16x9'][shot.id]) continue;
        if (opts.only && !opts.only.has(shot.id)) continue;
        const rec = await captureVideoShot(
          browser,
          opts,
          '16x9',
          shot,
          shotSheet.master16x9.width,
          shotSheet.master16x9.height,
          fps
        );
        upsert(existingManifest.clips16x9, rec, (x) => x.id);
      }
    }

    if (opts.format === 'all' || opts.format === '9x16') {
      for (const shot of shotSheet.social9x16.shots) {
        if (!shot.rawPath || !CAMERA_CHOREOGRAPHY['9x16'][shot.id]) continue;
        if (opts.only && !opts.only.has(shot.id)) continue;
        const rec = await captureVideoShot(
          browser,
          opts,
          '9x16',
          shot,
          shotSheet.social9x16.width,
          shotSheet.social9x16.height,
          fps
        );
        upsert(existingManifest.clips9x16, rec, (x) => x.id);
      }
    }

    if (opts.format === 'all' || opts.format === 'stills') {
      for (const still of STILL_CONFIGS) {
        if (opts.only && !opts.only.has(still.id)) continue;
        const recs = await captureHeroStillPair(browser, opts, still);
        for (const r of recs) {
          upsert(existingManifest.stills, r, (x) => `${x.id}:${x.format}`);
        }
      }
    }

    if (opts.format === 'all' || opts.format === 'mascots') {
      const mascotTargets = [
        { formatKey: '16x9', shotId: 's10_mascot_study_group', width: 1920, height: 1080, frames: 270 },
        { formatKey: '16x9', shotId: 's11_mascot_cozy_focus', width: 1920, height: 1080, frames: 270 },
        { formatKey: '9x16', shotId: 's10_mascot_study_group', width: 1080, height: 1920, frames: 210 },
        { formatKey: '9x16', shotId: 's11_mascot_cozy_focus', width: 1080, height: 1920, frames: 210 },
      ];
      for (const mt of mascotTargets) {
        if (opts.only && !opts.only.has(mt.shotId) && !opts.only.has(`${mt.formatKey}:${mt.shotId}`)) continue;
        const rec = await captureMascotShot(browser, opts, mt.formatKey, mt.shotId, mt.width, mt.height, mt.frames, fps);
        if (mt.formatKey === '16x9') upsert(existingManifest.clips16x9, rec, (x) => x.id);
        else upsert(existingManifest.clips9x16, rec, (x) => x.id);
      }
      if (!opts.only || opts.only.has('poster-05-study-mascots')) {
        const stillRecs = await captureMascotHeroStills(browser, opts);
        for (const r of stillRecs) {
          upsert(existingManifest.stills, r, (x) => `${x.id}:${x.format}`);
        }
      }
    }

    if (opts.format === 'all' || opts.format === 'ui-plates') {
      const plateRecs = await captureUiPlates(browser, opts);
      for (const p of plateRecs) {
        upsert(existingManifest.uiPlates, p, (x) => x.id);
      }
    }
  } finally {
    await browser.close();
  }

  existingManifest.capturedAt = new Date().toISOString();
  fs.writeFileSync(manifestPath, JSON.stringify(existingManifest, null, 2));
  console.log(`[capture] Manifest written to ${manifestPath}`);
}

main().catch((err) => {
  console.error('[capture] Fatal error:', err);
  process.exit(1);
});
