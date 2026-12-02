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

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
