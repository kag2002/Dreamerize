import { describe, it, expect } from 'vitest';
import {
  buildGoogleAuthUrl,
  deriveBaseUsername,
  sanitizeReturnTo,
} from '../../src/server/services/googleAuthService';

describe('googleAuthService', () => {
  it('sanitizes returnTo paths against open redirects', () => {
    expect(sanitizeReturnTo('/space/starry-night')).toBe('/space/starry-night');
    expect(sanitizeReturnTo('/?room=abc')).toBe('/?room=abc');
    expect(sanitizeReturnTo('https://evil.example')).toBe('/');
    expect(sanitizeReturnTo('//evil.example/phish')).toBe('/');
    expect(sanitizeReturnTo('/\\evil.example')).toBe('/');
    expect(sanitizeReturnTo(undefined)).toBe('/');
  });

  it('builds a valid Google OAuth authorization URL', () => {
    const url = new URL(
      buildGoogleAuthUrl('http://localhost:5173/api/auth/google/callback', 'state123')
    );
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.pathname).toBe('/o/oauth2/v2/auth');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe('state123');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5173/api/auth/google/callback'
    );
  });

  it('derives clean ASCII usernames from Vietnamese names or emails', () => {
    expect(
      deriveBaseUsername({
        sub: '123',
        email: 'khang@example.com',
        emailVerified: true,
        name: 'Lê Thiên Khang',
      })
    ).toBe('le_thien_khang');

    expect(
      deriveBaseUsername({
        sub: '456',
        email: 'dreamer.user+1@gmail.com',
        emailVerified: true,
      })
    ).toBe('dreamer_user_1');
  });
});
