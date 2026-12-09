import { describe, it, expect } from 'vitest';
import { buildSafeNotificationEmailHtml, resolveSafeActionUrl } from '../../src/server/services/notificationService';

describe('notificationService email HTML escaping & open-redirect protection', () => {
  it('escapes HTML tags and attributes in subject and text and strips CRLF', () => {
    const res = buildSafeNotificationEmailHtml({
      subject: 'Hello\r\n<script>alert(1)</script>',
      text: 'Click "><a href="https://evil.example">phish</a>',
      actionUrl: '/space/vietnam-heritage',
      appOrigin: 'https://dreamerize.app',
    });

    expect(res.safeSubject).not.toContain('\r');
    expect(res.safeSubject).not.toContain('\n');
    expect(res.html).not.toContain('<script>');
    expect(res.html).not.toContain('<a href="https://evil.example">');
    expect(res.html).toContain('&lt;script&gt;');
    expect(res.fullAction).toBe('https://dreamerize.app/space/vietnam-heritage');
  });

  it('rejects external and javascript: actionUrls, falling back to app origin', () => {
    expect(resolveSafeActionUrl('https://evil.example/steal', 'https://dreamerize.app')).toBe('https://dreamerize.app');
    expect(resolveSafeActionUrl('//evil.example/steal', 'https://dreamerize.app')).toBe('https://dreamerize.app');
    expect(resolveSafeActionUrl('javascript:alert(1)', 'https://dreamerize.app')).toBe('https://dreamerize.app');
  });
});
