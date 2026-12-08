import { describe, it, expect } from 'vitest';
import { isAllowedWsOrigin, normalizeWsOrigin } from '../../src/server/realtime/wsServer';

describe('WebSocket Origin Normalization & Security Guards (Round 67)', () => {
  it('canonicalizes mixed-case http(s) origins and rejects non-http schemes', () => {
    expect(normalizeWsOrigin('HTTPS://Dreamerize.APP///')).toBe('https://dreamerize.app');
    expect(normalizeWsOrigin('javascript://dreamerize.app')).toBeNull();
    expect(normalizeWsOrigin('file:///etc/passwd')).toBeNull();

    const allow = new Set(['https://dreamerize.app/', 'https://staging.dreamerize.app']);
    expect(isAllowedWsOrigin('HTTPS://DREAMERIZE.APP', allow, 'ws.dreamerize.app', true)).toBe(true);
    expect(isAllowedWsOrigin('https://evil.example', allow, 'ws.dreamerize.app', true)).toBe(false);
    expect(isAllowedWsOrigin('javascript://dreamerize.app', allow, 'ws.dreamerize.app', true)).toBe(false);

    // Same-host production check should compare hostnames case-insensitively
    expect(isAllowedWsOrigin('HTTPS://Room.Dreamerize.APP', new Set(), 'room.dreamerize.app', true)).toBe(true);
    expect(isAllowedWsOrigin('https://other.example', new Set(), 'room.dreamerize.app', true)).toBe(false);
  });
});
