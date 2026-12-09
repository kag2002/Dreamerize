import { describe, it, expect } from 'vitest';
import { sanitizeClientActionUrl } from '../../src/client/services/moatClient';

describe('moatClient actionUrl open-redirect sanitization', () => {
  it('allows relative app routes and blocks protocol-relative or external URLs', () => {
    expect(sanitizeClientActionUrl('/space/vietnam-heritage')).toBe('/space/vietnam-heritage');
    expect(sanitizeClientActionUrl('//evil.example/phish')).toBe('/');
    expect(sanitizeClientActionUrl('https://evil.example/phish')).toBe('/');
    expect(sanitizeClientActionUrl('javascript:alert(1)')).toBe('/');
    expect(sanitizeClientActionUrl('/ok\r\nHeader: bad')).toBe('/');
  });
});
