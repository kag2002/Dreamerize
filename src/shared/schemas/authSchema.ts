import { z } from 'zod';

export const registerSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters long')
    .max(30, 'Username must be at most 30 characters long')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and dashes'),
  email: z.string().max(254, 'Email address is too long').email('Invalid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long')
    .max(128, 'Password must be at most 128 characters long'),
  role: z.enum(['creator', 'visitor']).optional().default('visitor')
});

export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required').max(64, 'Username is too long'),
  password: z.string().min(1, 'Password is required').max(128, 'Password is too long')
});

const safeAvatarUrlSchema = z
  .string()
  .trim()
  .max(500, 'Avatar URL is too long')
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/assets/') ||
      val.startsWith('https://') ||
      val.startsWith('http://'),
    'Avatar URL must start with https://, http://, or /assets/'
  );

export const updateAccountSchema = z.object({
  displayName: z.string().trim().max(50, 'Display name must be at most 50 characters').optional(),
  bio: z.string().trim().max(240, 'Bio must be at most 240 characters').optional(),
  avatarUrl: safeAvatarUrlSchema.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters long')
    .max(128, 'New password is too long'),
});

export const deleteAccountSchema = z.object({
  confirmUsername: z.string().trim().min(1, 'Please confirm your username').max(64),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
