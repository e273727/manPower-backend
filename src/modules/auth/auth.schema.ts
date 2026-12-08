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

export type LoginInput = z.infer<typeof loginSchema>;
