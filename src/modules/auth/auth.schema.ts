import { z } from 'zod';

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(150).optional(),
    username: z.string().trim().min(1).max(150).optional(),
    email: z.string().trim().min(1).max(150).optional(),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .refine((data) => Boolean(data.identifier || data.username || data.email), {
    message: 'Username or email is required.',
    path: ['identifier'],
  });

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required.').max(128),
  new_password: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .max(128, 'New password cannot exceed 128 characters.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
