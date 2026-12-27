import { describe, expect, it } from 'vitest';
import { DualKawaseBloomPass } from '../../src/client/scene/postprocessing/DualKawaseBloomPass';

describe('DualKawaseBloomPass', () => {
  it('allocates scaled 2-level pyramid targets, resizes cleanly, and disposes idempotently', () => {
    const pass = new DualKawaseBloomPass(1000, 500, {
      strength: 0.3,
      threshold: 1.1,
      radius: 1.2,
      resolutionScale: 0.4,
    });

    expect(pass.strength).toBeCloseTo(0.3);
    expect(pass.threshold).toBeCloseTo(1.1);
    expect(pass.getTargetSizes()).toEqual({
      down1: [400, 200],
      down2: [200, 100],
    });

    pass.setSize(800, 400);
    expect(pass.getTargetSizes()).toEqual({
      down1: [320, 160],
      down2: [160, 80],
    });

    expect(() => pass.dispose()).not.toThrow();
    expect(() => pass.dispose()).not.toThrow();
  });

  it('clamps extreme resolution scales and dimensions safely', () => {
    const pass = new DualKawaseBloomPass(0, 0, { resolutionScale: 0.01 });
    expect(pass.resolutionScale).toBe(0.2);
    expect(pass.getTargetSizes().down1[0]).toBeGreaterThanOrEqual(2);
    pass.dispose();
  });
});
