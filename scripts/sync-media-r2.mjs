#!/usr/bin/env node
/**
 * Uploads all audio files from `public/music/` to a Cloudflare R2 bucket with
 * 1-year immutable CDN caching using `wrangler r2 object put`.
 *
 * Prerequisites:
 *   1. `npx wrangler login` (or set CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID)
 *   2. Create bucket once: `npx wrangler r2 bucket create dreamerize-media`
 *   3. Enable Public Access (r2.dev or custom domain like https://media.your-domain.com)
 *   4. Run: `R2_BUCKET=dreamerize-media pnpm media:sync-r2`
 *   5. Set `VITE_MEDIA_CDN_URL=https://media.your-domain.com` in `.env.production`
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const BUCKET = (process.env.R2_BUCKET || 'dreamerize-media').trim();
const MUSIC_ROOT = path.resolve(process.cwd(), 'public/music');
const AUDIO_MIME = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
};

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (AUDIO_MIME[ext]) out.push(full);
    }
  }
  return out;
}

const files = walkFiles(MUSIC_ROOT);
if (files.length === 0) {
  console.log('No audio files found in public/music/.');
  process.exit(0);
}

console.log(`Uploading ${files.length} audio files from public/music/ to R2 bucket "${BUCKET}"...`);

let uploaded = 0;
for (const filePath of files) {
  const rel = path.relative(MUSIC_ROOT, filePath).split(path.sep).join('/');
  const key = `music/${rel}`;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = AUDIO_MIME[ext] || 'application/octet-stream';

  execFileSync(
    'pnpm',
    [
      'dlx',
      '--allow-build=esbuild',
      '--allow-build=workerd',
      'wrangler',
      'r2',
      'object',
      'put',
      `${BUCKET}/${key}`,
      '--file',
      filePath,
      '--content-type',
      contentType,
      '--cache-control',
      'public, max-age=31536000, immutable',
      '--remote',
    ],
    { stdio: 'inherit' },
  );
  uploaded++;
}

console.log(`Done. Uploaded ${uploaded}/${files.length} files to R2 bucket "${BUCKET}".`);
console.log('Next step: set VITE_MEDIA_CDN_URL=https://<your-r2-public-domain> in .env.production');
