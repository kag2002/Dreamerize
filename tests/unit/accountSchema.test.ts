import { describe, it, expect } from 'vitest';
import {
  updateAccountSchema,
  changePasswordSchema,
  deleteAccountSchema,
} from '../../src/shared/schemas/authSchema';

describe('account management schemas', () => {
  it('accepts valid profile updates and rejects unsafe avatar URLs', () => {
    expect(
      updateAccountSchema.safeParse({
        displayName: 'Lê Thiên Khang',
        bio: 'Dreamer & builder',
        avatarUrl: 'https://example.com/avatar.png',
      }).success
    ).toBe(true);

    expect(
      updateAccountSchema.safeParse({
        avatarUrl: '/assets/ranks/celestial-pixel.png',
      }).success
    ).toBe(true);

    expect(
      updateAccountSchema.safeParse({
        avatarUrl: 'javascript:alert(1)',
      }).success
    ).toBe(false);
  });

  it('validates password change payload', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'oldpassword',
        newPassword: 'newpassword123',
      }).success
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'oldpassword',
        newPassword: '123',
      }).success
    ).toBe(false);
  });

  it('validates account deletion confirmation', () => {
    expect(deleteAccountSchema.safeParse({ confirmUsername: 'khang' }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirmUsername: '   ' }).success).toBe(false);
  });
});
