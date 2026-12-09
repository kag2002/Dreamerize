import { describe, it, expect, beforeAll } from 'vitest';
import { getDatabase } from '../../src/server/db/connection';
import { recordSpatialPing, listSpatialHotspots, createWorldRemix } from '../../src/server/services/moatService';

describe('moatService coordinate clamping & text sanitization', () => {
  beforeAll(() => {
    getDatabase();
  });

  it('clamps extreme spatial ping coordinates to [-5000, 5000]', () => {
    const slug = `test-clamp-${Date.now()}`;
    recordSpatialPing({ spaceSlug: slug, position: [999_999, -999_999, 123_456], dwellSec: 15 });
    const hotspots = listSpatialHotspots(slug, 5);
    expect(hotspots.length).toBe(1);
    expect(hotspots[0].position[0]).toBe(5000);
    expect(hotspots[0].position[1]).toBe(-5000);
    expect(hotspots[0].position[2]).toBe(5000);
  });

  it('sanitizes soundPresetLabel in created world remixes', () => {
    const remix = createWorldRemix(
      {
        title: 'Hoai Dusk',
        spaceSlug: 'vietnam-heritage',
        position: [175, 2, 55],
        yaw: 0,
        pitch: 0,
        weather: 'clear',
        timeOfDay: 18,
        focusMinutes: 25,
        soundPresetLabel: '<b>Rain</b>\u202EChime',
      },
      null,
      null,
    );
    expect(remix.soundPresetLabel).not.toContain('\u202E');
    expect((remix.soundPresetLabel ?? '').length).toBeLessThanOrEqual(40);
  });
});
