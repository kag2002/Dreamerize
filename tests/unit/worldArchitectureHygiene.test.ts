import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { clamp01, lerp, mulberry32, smoothstep } from '../../src/client/scene/framework/math';
import {
  formatWorldSubtitle,
  getDefaultAtmosphereHour,
  parseSpaceConfig,
} from '../../src/client/components/viewer/spaceViewerHelpers';
import {
  formatHours,
  stripLeadingEmoji,
} from '../../src/client/components/moat/moatDrawerHelpers';
import {
  formatClock,
  formatDuration,
} from '../../src/client/components/multiplayer/roomHudPrimitives';

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

describe('World architecture hygiene & determinism guardrails', () => {
  const envRoot = path.resolve(process.cwd(), 'src/client/scene/environments');

  it('has zero opaque part01..part99 builder filenames across all worlds', () => {
    const files = walkTsFiles(envRoot);
    const opaque = files
      .map((f) => path.relative(envRoot, f))
      .filter((rel) => /(?:^|\/)part\d+\.tsx?$/i.test(rel));
    expect(opaque).toEqual([]);
  });

  it('centralizes mulberry32, clamp01, lerp, and smoothstep in framework/math.ts', () => {
    const sceneRoot = path.resolve(process.cwd(), 'src/client/scene');
    const mathFile = path.join(sceneRoot, 'framework/math.ts');
    const files = walkTsFiles(sceneRoot).filter((f) => f !== mathFile);
    const duplicates = files
      .filter((f) =>
        /^(export\s+)?function\s+(mulberry32|clamp01|lerp|smoothstep)\s*\(/m.test(
          fs.readFileSync(f, 'utf8')
        )
      )
      .map((f) => path.relative(sceneRoot, f));
    expect(duplicates).toEqual([]);
  });

  it('produces identical bounded [0, 1) sequences from mulberry32 and NaN-safe math helpers', () => {
    const a = mulberry32(424242);
    const b = mulberry32(424242);
    for (let i = 0; i < 64; i++) {
      const va = a();
      const vb = b();
      expect(va).toBe(vb);
      expect(va).toBeGreaterThanOrEqual(0);
      expect(va).toBeLessThan(1);
    }
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(-Infinity)).toBe(0);
    expect(clamp01(Infinity)).toBe(1);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
  });

  it('keeps SpaceViewer helper functions pure and deterministic', () => {
    expect(getDefaultAtmosphereHour('lantern-night')).toBe(22);
    expect(getDefaultAtmosphereHour('wind-chime-sanctuary')).toBe(17.5);
    expect(getDefaultAtmosphereHour('ghibli-valley')).toBe(13);

    expect(formatWorldSubtitle('vietnam-heritage', 'Raw', 57)).toBe(
      '57 Địa Danh Bắc · Trung · Nam & Hải Đảo'
    );
    expect(formatWorldSubtitle('starry-night', 'Đêm Đầy Sao • Ambient Loop', null)).toBe(
      'Đêm Đầy Sao'
    );

    expect(parseSpaceConfig('{"fog":{"density":0.01}}')).toEqual({ fog: { density: 0.01 } });
    expect(parseSpaceConfig('{invalid')).toBeUndefined();
    expect(parseSpaceConfig(undefined)).toBeUndefined();
  });

  it('keeps extracted moat and multiplayer HUD helpers pure and deterministic', () => {
    expect(stripLeadingEmoji('🏮 Đêm Hoa Đăng')).toBe('Đêm Hoa Đăng');
    expect(formatHours(1800)).toBe('30p');
    expect(formatHours(5400)).toBe('1h 30p');
    expect(formatHours(39600)).toBe('11.0h');

    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(125)).toBe('02:05');
    expect(formatClock(new Date(2026, 0, 1, 7, 5, 0))).toBe('07:05');
  });

  it('enforces line-count ceilings and as-any budget across src/ to prevent regressions', () => {
    const lineCount = (relPath: string) =>
      fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8').split('\n').length;

    expect(lineCount('src/client/scene/environments/lanternNight/LanternNightScene.ts')).toBeLessThanOrEqual(3100);
    expect(lineCount('src/client/components/viewer/SpaceViewer.tsx')).toBeLessThanOrEqual(4300);
    expect(lineCount('src/client/components/multiplayer/RoomOverlayHUD.tsx')).toBeLessThanOrEqual(3500);

    const srcFiles = walkTsFiles(path.resolve(process.cwd(), 'src'));
    let asAnyCount = 0;
    for (const f of srcFiles) {
      const matches = fs.readFileSync(f, 'utf8').match(/as any|@ts-ignore/g);
      if (matches) asAnyCount += matches.length;
    }
    expect(asAnyCount).toBeLessThanOrEqual(10);
  });
});
