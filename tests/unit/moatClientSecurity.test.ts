import { describe, it, expect } from 'vitest';
import {
  sanitizeClientActionUrl,
  sanitizeDownloadFilenameSlug,
} from '../../src/client/services/moatClient';

describe('moatClient security sanitization', () => {
  it('allows relative app routes and blocks protocol-relative or external URLs', () => {
    expect(sanitizeClientActionUrl('/space/vietnam-heritage')).toBe('/space/vietnam-heritage');
    expect(sanitizeClientActionUrl('//evil.example/phish')).toBe('/');
    expect(sanitizeClientActionUrl('https://evil.example/phish')).toBe('/');
    expect(sanitizeClientActionUrl('javascript:alert(1)')).toBe('/');
    expect(sanitizeClientActionUrl('/ok\r\nHeader: bad')).toBe('/');
  });

  it('sanitizes user-derived download filename slugs against path traversal and control chars', () => {
    expect(sanitizeDownloadFilenameSlug('nguyen_an-99')).toBe('nguyen_an-99');
    expect(sanitizeDownloadFilenameSlug('../../etc/passwd')).toBe('etcpasswd');
    expect(sanitizeDownloadFilenameSlug('a/b\\c\0d e.png')).toBe('abcdepng');
    expect(sanitizeDownloadFilenameSlug('   ', 'guest')).toBe('guest');
    expect(sanitizeDownloadFilenameSlug(undefined)).toBe('user');
    expect(sanitizeDownloadFilenameSlug('x'.repeat(80)).length).toBe(48);
  });
});
