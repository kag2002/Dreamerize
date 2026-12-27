#!/usr/bin/env node
/**
 * Meshopt GLB optimization wrapper using local `gltfpack` devDependency.
 * Compresses static baked GLB exports for fast load times (< 2s) and minimal VRAM.
 *
 * Usage:
 *   pnpm glb:pack --input path/to/model.glb --output path/to/model.opt.glb
 *   node scripts/optimize-glb.mjs --dir public/models
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : null;
}

function packFile(inFile, outFile) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  execFileSync('pnpm', ['exec', 'gltfpack', '-i', inFile, '-o', outFile, '-cc'], {
    stdio: 'inherit',
  });
  const inMB = (fs.statSync(inFile).size / 1024 / 1024).toFixed(2);
  const outMB = (fs.statSync(outFile).size / 1024 / 1024).toFixed(2);
  console.log(`Packed ${path.basename(inFile)}: ${inMB} MB -> ${outMB} MB`);
}

const input = getArg('--input');
const output = getArg('--output');
const dir = getArg('--dir');

if (input && output) {
  packFile(path.resolve(input), path.resolve(output));
} else if (dir) {
  const resolved = path.resolve(dir);
  if (!fs.existsSync(resolved)) {
    console.log(`Directory not found: ${resolved}`);
    process.exit(0);
  }
  const files = fs
    .readdirSync(resolved)
    .filter((f) => /\.(glb|gltf)$/i.test(f) && !/\.opt\.glb$/i.test(f));
  for (const f of files) {
    const inFile = path.join(resolved, f);
    const outFile = path.join(resolved, f.replace(/\.(glb|gltf)$/i, '.opt.glb'));
    packFile(inFile, outFile);
  }
} else {
  console.log('Usage: pnpm glb:pack --input <in.glb> --output <out.glb> | --dir <folder>');
}
