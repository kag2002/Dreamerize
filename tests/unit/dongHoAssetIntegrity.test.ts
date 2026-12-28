import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARTWORKS_BY_ID, dongHoArtworks200 } from '../../src/client/scene/environments/dongHoWorld/dongHoWorldBible';
import { classifyDongHoArtworkRole } from '../../src/client/scene/environments/dongHoWorld/DongHoArtworkRoles';

const ROOT = resolve(process.cwd());

describe('Dong Ho 2D borderless cutout, role animation & anti-recurrence gates', () => {
  it('registers 200 unique artworks with valid paths and zones 1..6', () => {
    expect(dongHoArtworks200).toHaveLength(200);
    const ids = new Set(dongHoArtworks200.map((a) => a.id));
    expect(ids.size).toBe(200);
    for (const a of dongHoArtworks200) {
      expect(a.zone).toBeGreaterThanOrEqual(1);
      expect(a.zone).toBeLessThanOrEqual(6);
      expect(a.imageUrl).toMatch(/^\/assets\/dongho\/dh_\d{3}\.png$/);
    }
  });

  it('keeps semantic title and zone fixes for previously mislabeled artworks', () => {
    expect(ARTWORKS_BY_ID.dh_110.zone).toBe(1);
    expect(ARTWORKS_BY_ID.dh_110.title.toLowerCase()).toContain('gà');
    expect(ARTWORKS_BY_ID.dh_130.zone).toBe(4);
    expect(ARTWORKS_BY_ID.dh_130.title.toLowerCase()).toContain('cá chép');
    expect(ARTWORKS_BY_ID.dh_104.zone).toBe(5);
    expect(ARTWORKS_BY_ID.dh_104.title.toLowerCase()).toContain('phượng');
    expect(ARTWORKS_BY_ID.dh_158.title.toLowerCase()).toContain('hươu');
    expect(ARTWORKS_BY_ID.dh_164.title.toLowerCase()).toContain('chim công');
    expect(ARTWORKS_BY_ID.dh_166.title.toLowerCase()).toContain('mèo');
  });

  it('classifies every artwork as 2D scenery or action-animated creature', () => {
    let sceneryCount = 0;
    let creatureCount = 0;
    for (const a of dongHoArtworks200) {
      const p = classifyDongHoArtworkRole(a);
      if (p.role === 'scenery') {
        sceneryCount++;
        expect(['sway_foliage', 'float_water', 'grounded_prop']).toContain(p.action);
      } else {
        creatureCount++;
        expect([
          'peck_flock',
          'trot_herd',
          'swim',
          'fly_glide',
          'work_farm',
          'play_duel',
          'parade_dance',
          'row_boat',
          'stroll',
        ]).toContain(p.action);
      }
      expect(p.worldScale).toBeGreaterThanOrEqual(0.75);
      expect(p.worldScale).toBeLessThanOrEqual(1.6);
    }
    expect(sceneryCount).toBeGreaterThan(0);
    expect(creatureCount).toBeGreaterThan(0);
    expect(classifyDongHoArtworkRole(ARTWORKS_BY_ID.dh_110).action).toBe('peck_flock');
    expect(classifyDongHoArtworkRole(ARTWORKS_BY_ID.dh_130).action).toBe('swim');
    expect(classifyDongHoArtworkRole(ARTWORKS_BY_ID.dh_163).role).toBe('scenery');
  });

  it('removes wooden scroll-frame bypasses and keeps 2D double-sided borderless rendering', () => {
    const factorySrc = readFileSync(
      resolve(ROOT, 'src/client/scene/environments/dongHoWorld/WoodblockStampFactory.ts'),
      'utf8',
    );
    expect(factorySrc).not.toContain('buildDongHoScrollMount');
    expect(factorySrc).not.toContain('FULL_FRAME_IDS');
    expect(factorySrc).not.toContain('keepFullFrame: true');
    expect(factorySrc).toContain('doubleSided: true');
    expect(factorySrc).toContain('peck_flock');
    expect(factorySrc).toContain('trot_herd');
    expect(factorySrc).toContain('work_farm');
    expect(factorySrc).toContain('row_boat');

    const vignettesSrc = readFileSync(
      resolve(ROOT, 'src/client/scene/environments/dongHoWorld/LivingVignettes.ts'),
      'utf8',
    );
    expect(vignettesSrc).not.toMatch(/terrainY\s*-\s*0\.0/);
    expect(vignettesSrc).toMatch(/terrainY\s*\+\s*0\.0\d/);
  });

  it('enforces borderless cutout, 2D double-sided scenery, action motion, and improvement-log rules in QC reference', () => {
    const skillSrc = readFileSync(
      resolve(ROOT, '.agents/skills/world-3d-qc-craft/SKILL.md'),
      'utf8',
    );
    expect(skillSrc).toContain('dongho-cutout-3d-qc.md');
    const refSrc = readFileSync(
      resolve(ROOT, '.agents/skills/world-3d-qc-craft/references/dongho-cutout-3d-qc.md'),
      'utf8',
    );
    expect(refSrc).toContain('Zero Borders / Zero Frames');
    expect(refSrc).toContain('doubleSided: true');
    expect(refSrc).toContain('Purity >= 90');
    expect(refSrc).toContain('Fidelity >= 92');
    expect(refSrc).toContain('Craft >= 88');
    expect(refSrc).toContain('algorithmImprovement');
  });

  it('wires verified separatedAssets on disk for all 200 artworks (zero unchecked runtime CV fallbacks)', () => {
    const factorySrc = readFileSync(
      resolve(ROOT, 'src/client/scene/environments/dongHoWorld/WoodblockStampFactory.ts'),
      'utf8',
    );
    const entryMatches = [...factorySrc.matchAll(/^\s*(dh_\d{3})\s*:\s*\{/gm)];
    const withSeparated = new Set<string>();
    for (let i = 0; i < entryMatches.length; i++) {
      const id = entryMatches[i][1];
      const start = entryMatches[i].index ?? 0;
      const end = i + 1 < entryMatches.length ? (entryMatches[i + 1].index ?? factorySrc.length) : factorySrc.length;
      if (factorySrc.slice(start, end).includes('separatedAssets:')) {
        withSeparated.add(id);
      }
    }
    const missingIds = dongHoArtworks200.map((a) => a.id).filter((id) => !withSeparated.has(id));
    expect(missingIds).toEqual([]);

    const urls = [...new Set([...factorySrc.matchAll(/imageUrl:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]))];
    const missingFiles = urls.filter((u) => !existsSync(resolve(ROOT, `public${u}`)));
    expect(missingFiles).toEqual([]);
  });
});
