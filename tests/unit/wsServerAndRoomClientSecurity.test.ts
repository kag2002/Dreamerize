import { describe, expect, it } from 'vitest';
import { isAllowedClientWsUrl } from '../../src/client/network/RoomClient';
import {
  isAllowedWsOrigin,
  normalizeWsOrigin,
  WS_MAX_BUFFERED_BYTES,
} from '../../src/server/realtime/wsServer';

describe('RoomClient WebSocket URL security', () => {
  it('accepts safe ws/wss URLs and enforces wss on https pages (except localhost)', () => {
    expect(isAllowedClientWsUrl('wss://dreamerize.app/ws', 'https:')).toBe(true);
    expect(isAllowedClientWsUrl('ws://localhost:3000/ws', 'https:')).toBe(true);
    expect(isAllowedClientWsUrl('ws://127.0.0.1:3000/ws', 'https:')).toBe(true);
    expect(isAllowedClientWsUrl('ws://dreamerize.app/ws', 'http:')).toBe(true);

    // Rejects insecure ws on https production hosts
    expect(isAllowedClientWsUrl('ws://dreamerize.app/ws', 'https:')).toBe(false);
    // Rejects non-ws protocols
    expect(isAllowedClientWsUrl('https://dreamerize.app/ws', 'https:')).toBe(false);
    expect(isAllowedClientWsUrl('javascript:alert(1)', 'https:')).toBe(false);
    // Rejects embedded credentials and control characters
    expect(isAllowedClientWsUrl('wss://user:pass@dreamerize.app/ws', 'https:')).toBe(false);
    expect(isAllowedClientWsUrl('wss://dreamerize.app/ws\r\nX-Inject: 1', 'https:')).toBe(false);
    expect(isAllowedClientWsUrl(`wss://dreamerize.app/${'a'.repeat(520)}`, 'https:')).toBe(false);
  });
});

describe('wsServer origin & backpressure guards', () => {
  it('normalizes origins and restricts cross-origin production upgrades', () => {
    expect(normalizeWsOrigin('HTTPS://Example.COM/')).toBe('https://example.com');
    expect(normalizeWsOrigin('javascript:alert(1)')).toBeNull();
    expect(
      isAllowedWsOrigin('https://evil.example', new Set(['https://dreamerize.app']), 'dreamerize.app', true),
    ).toBe(false);
    expect(
      isAllowedWsOrigin('https://dreamerize.app', new Set(['https://dreamerize.app']), 'dreamerize.app', true),
    ).toBe(true);
    expect(WS_MAX_BUFFERED_BYTES).toBeGreaterThanOrEqual(64 * 1024);
    expect(WS_MAX_BUFFERED_BYTES).toBeLessThanOrEqual(1024 * 1024);
  });
});
