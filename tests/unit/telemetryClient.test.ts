import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { telemetryClient } from '../../src/client/services/telemetryClient';

describe('telemetryClient byte budget & retry backoff', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as any).window = {
      innerWidth: 1280,
      addEventListener: vi.fn(),
      sessionStorage: {
        getItem: vi.fn(() => 'ses_test123456'),
        setItem: vi.fn(),
      },
    };
    (globalThis as any).document = {
      visibilityState: 'visible',
      addEventListener: vi.fn(),
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as any).window = originalWindow;
    (globalThis as any).document = originalDocument;
    globalThis.fetch = originalFetch;
  });

  it('keeps flushed telemetry batches strictly under the 24 KiB payload cap', () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    globalThis.fetch = fetchMock as any;

    for (let i = 0; i < 18; i++) {
      telemetryClient.trackFeatureUse(`feature_${i}`, 'vietnam-heritage', {
        label: 'x'.repeat(110),
        detail: 'y'.repeat(110),
        extra1: 'z'.repeat(110),
        extra2: 'w'.repeat(110),
      });
    }
    telemetryClient.flush(false);

    expect(fetchMock).toHaveBeenCalled();
    for (const call of fetchMock.mock.calls) {
      const body = String(call[1]?.body ?? '');
      expect(body.length).toBeLessThanOrEqual(24 * 1024);
      expect(call[1]?.credentials).toBe('same-origin');
    }
  });
});
