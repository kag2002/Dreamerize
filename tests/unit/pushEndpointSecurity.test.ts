import { describe, it, expect } from 'vitest';
import { pushSubscribeSchema, isSafePushEndpointUrl } from '../../src/shared/schemas/moatSchema';

describe('Web Push endpoint SSRF protection', () => {
  it('accepts standard HTTPS browser push service endpoints', () => {
    expect(isSafePushEndpointUrl('https://fcm.googleapis.com/fcm/send/abc123')).toBe(true);
    expect(isSafePushEndpointUrl('https://updates.push.services.mozilla.com/wpush/v2/xyz')).toBe(true);
    const ok = pushSubscribeSchema.safeParse({
      endpoint: 'https://fcm.googleapis.com/fcm/send/token-1',
      keys: { p256dh: 'BOr7abcdefgh12345678', auth: '12345678auth' },
    });
    expect(ok.success).toBe(true);
  });

  it('rejects non-HTTPS, localhost, cloud metadata, and private IP push endpoints', () => {
    const blocked = [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://localhost/hook',
      'https://127.0.0.1:8080/internal',
      'https://169.254.169.254/latest/meta-data',
      'https://10.0.0.5/admin',
      'https://192.168.1.1/router',
      'https://[::1]/loopback',
      'https://user:pass@fcm.googleapis.com/send',
    ];
    for (const url of blocked) {
      expect(isSafePushEndpointUrl(url)).toBe(false);
    }
  });
});
