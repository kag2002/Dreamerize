#!/usr/bin/env node
/**
 * Dreamerize 3D Craft Static Linter (`static-craft-lint.mjs`)
 *
 * Fast (<1s) zero-browser static audit of Three.js scene/builder files to catch
 * common visual craft anti-patterns BEFORE running Playwright visual QC:
 *   - SIN_BANDING:         `sin(worldPos)` stripe patterns in GLSL shaders (use 3D hash value-noise instead)
 *   - PRIMITIVE_FOLIAGE:   Low-poly Icosahedron(detail=0)/Cone/Sphere blobs on tree/foliage lines
 *   - FLAT_VERTEX_MAT:     `MeshStandardMaterial` with `vertexColors: true` and no PBR texture map
 *   - GLOSSY_NATURAL_MAT:  Low roughness (< 0.65) on stone/rock/moss/foliage/bark/earth materials
 *   - RAW_SHARP_WALL:      Large un-beveled BoxGeometry masonry walls (> 6m) without weathered/trimmed geometry
 *
 * Usage:
 *   node .agents/skills/world-3d-qc-craft/scripts/static-craft-lint.mjs src/client/scene/environments/hanoiCapitalTrioBuilder.ts
 *   node .agents/skills/world-3d-qc-craft/scripts/static-craft-lint.mjs src/client/scene/environments/
 */

import fs from 'node:fs';
import path from 'node:path';

function collectTsFiles(inputs) {
  const out = [];
  for (const raw of inputs) {
    const p = path.resolve(raw);
    if (!fs.existsSync(p)) continue;
    const stat = fs.statSync(p);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(p)) {
        if (entry.endsWith('.ts') && !entry.endsWith('.d.ts')) {
          out.push(path.join(p, entry));
        }
      }
    } else if (p.endsWith('.ts')) {
      out.push(p);
    }
  }
  return out.sort();
}

function lintFile(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const lines = src.split('\n');
  const findings = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    const window5 = lines.slice(Math.max(0, i - 2), Math.min(lines.length, i + 4)).join(' ');

    // 1. Shader sin(pos) zebra-striping detector
    if (/\bsin\s*\([^)]*\.(x|y|z)\s*\*/.test(line) && /(moss|rock|stone|weather|cliff|bark|terrain|ground)/i.test(window5)) {
      findings.push({
        severity: 'P2',
        rule: 'SIN_BANDING',
        line: lineNum,
        msg: 'Periodic sin(worldPos) in procedural material risks zebra striping; use 3D hash value-noise fBm instead.',
      });
    }

    // 2. Primitive low-detail foliage detector
    if (
      /new\s+THREE\.(IcosahedronGeometry\s*\([^,]+,\s*0\s*\)|ConeGeometry\s*\([^)]+\)|SphereGeometry\s*\([^,]+,\s*[456]\s*,)/.test(line) &&
      /(foliage|canopy|leaf|leaves|crown|tree|banyan|kapok|bush|shrub|tuft|fern|blossom)/i.test(window5)
    ) {
      findings.push({
        severity: 'P1',
        rule: 'PRIMITIVE_FOLIAGE',
        line: lineNum,
        msg: 'Primitive polyhedron/cone/sphere used for foliage; upgrade to botanical leaf-card sprays or multi-scale sculpted organic clusters.',
      });
    }

    // 3. Low-detail boulder/karst detector
    if (/createSculptedRockGeometry\s*\([^)]*,\s*[01]\s*\)/.test(line) && /(karst|peak|cliff|massif|boulder|mountain|crag)/i.test(window5)) {
      findings.push({
        severity: 'P1',
        rule: 'LOW_DETAIL_ROCK',
        line: lineNum,
        msg: 'createSculptedRockGeometry with detail <= 1 on prominent rock/karst; use detail >= 2 or createHaLongKarstGeometry.',
      });
    }

    // 4. Flat untextured vertexColors MeshStandardMaterial
    if (/new\s+THREE\.MeshStandardMaterial\s*\(\s*\{/.test(line)) {
      const block = lines.slice(i, Math.min(lines.length, i + 14)).join(' ');
      const endIdx = block.indexOf('})');
      const matDef = endIdx > 0 ? block.slice(0, endIdx) : block;
      const hasVertexColors = /vertexColors\s*:\s*true/.test(matDef);
      const hasMap = /\b(map|normalMap|bumpMap|roughnessMap|alphaMap)\s*:/.test(matDef);
      if (hasVertexColors && !hasMap) {
        findings.push({
          severity: 'P2',
          rule: 'FLAT_VERTEX_MAT',
          line: lineNum,
          msg: 'MeshStandardMaterial uses vertexColors: true without any PBR map/normalMap/bumpMap (renders plastic/flat).',
        });
      }
      // Glossy natural material check
      const roughMatch = matDef.match(/roughness\s*:\s*([0-9]*\.?[0-9]+)/);
      if (roughMatch && Number(roughMatch[1]) < 0.65 && /(rock|stone|moss|foliage|leaf|bark|earth|ground|coral|karst|grass|plaster)/i.test(lines[Math.max(0, i - 1)] + ' ' + line)) {
        findings.push({
          severity: 'P2',
          rule: 'GLOSSY_NATURAL_MAT',
          line: lineNum,
          msg: `Natural material has low roughness (${roughMatch[1]} < 0.65), causing unrealistic plastic specular glare.`,
        });
      }
    }

    // 5. Large raw un-beveled BoxGeometry on prominent architectural walls/plinths (>= 6m span)
    const boxMatch = line.match(/new\s+THREE\.BoxGeometry\s*\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)/);
    if (boxMatch && /(wall|facade|plinth|podium|bastion|fortress|citadel|rampart|monument|pedestal)/i.test(window5)) {
      const dims = [Number(boxMatch[1]), Number(boxMatch[2]), Number(boxMatch[3])];
      if (Math.max(...dims) >= 6.0 && Math.min(...dims) >= 0.4) {
        findings.push({
          severity: 'P1',
          rule: 'RAW_LARGE_BOX_WALL',
          line: lineNum,
          msg: `Large raw BoxGeometry(${dims.join(', ')}) on architectural masonry; prefer beveled createWeatheredWallGeometry + trim/cornice & weathering.`,
        });
      }
    }

    // 6. Oversaturated neon hex colors breaking 60-30-10 natural art direction
    const neonMatch = line.match(/['"]#([0-9a-fA-F]{6})['"]/);
    if (neonMatch && /(foliage|leaf|grass|moss|tree|wall|plaster|stone|rock|roof|ground|terrain)/i.test(window5)) {
      const hex = neonMatch[1];
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const sat = mx > 0.001 ? (mx - mn) / mx : 0;
      if (sat > 0.88 && mx > 0.72) {
        findings.push({
          severity: 'P2',
          rule: 'NEON_HEX_COLOR',
          line: lineNum,
          msg: `Garish oversaturated hex #${hex} (sat=${sat.toFixed(2)}) on broad surface; tone down to respect 60-30-10 natural color harmony.`,
        });
      }
    }
    // 7. Inverted GLSL smoothstep(edge0, edge1, x) where numeric edge0 >= edge1 (undefined behavior in Metal/GLSL ES!)
    for (const smMatch of line.matchAll(/smoothstep\s*\(\s*([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)\s*,/g)) {
      if (Number(smMatch[1]) >= Number(smMatch[2])) {
        findings.push({
          severity: 'P1',
          rule: 'INVERTED_GLSL_SMOOTHSTEP',
          line: lineNum,
          msg: `Inverted GLSL smoothstep(${smMatch[1]}, ${smMatch[2]}, ...) violates edge0 < edge1 (undefined on Metal/GLSL ES); write 1.0 - smoothstep(${smMatch[2]}, ${smMatch[1]}, x) instead.`,
        });
      }
    }
  }

  return findings;
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node static-craft-lint.mjs <file-or-dir> [...]');
  process.exit(2);
}

const files = collectTsFiles(args);
let total = 0;
const byRule = {};
for (const f of files) {
  const findings = lintFile(f);
  if (findings.length === 0) continue;
  const rel = path.relative(process.cwd(), f);
  console.log(`\n${rel} (${findings.length} findings):`);
  for (const item of findings.slice(0, 25)) {
    console.log(`  [${item.severity}] L${item.line} ${item.rule}: ${item.msg}`);
    byRule[item.rule] = (byRule[item.rule] || 0) + 1;
    total++;
  }
  if (findings.length > 25) {
    console.log(`  ... +${findings.length - 25} more findings`);
    total += findings.length - 25;
  }
}

console.log(`\nStatic Craft Lint complete across ${files.length} file(s): ${total} total finding(s).`);
if (Object.keys(byRule).length > 0) {
  console.log('Summary by rule:', JSON.stringify(byRule));
}
