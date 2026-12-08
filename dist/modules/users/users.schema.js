"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateUserStatusSchema = exports.updateUserRoleSchema = exports.createUserSchema = exports.listUsersQuerySchema = void 0;
const zod_1 = require("zod");
exports.listUsersQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    role_id: zod_1.z.coerce.number().int().positive().optional(),
    is_active: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
});
exports.createUserSchema = zod_1.z.object({
    employee_id: zod_1.z.coerce.number().int().positive(),
    role_id: zod_1.z.coerce.number().int().positive(),
    username: zod_1.z
        .string()
        .trim()
        .min(3, 'Username must be at least 3 characters.')
        .max(50, 'Username cannot exceed 50 characters.')
        .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens.'),
    password: zod_1.z
        .string()
        .min(8, 'Password must be at least 8 characters.')
        .max(128, 'Password cannot exceed 128 characters.'),
});
exports.updateUserRoleSchema = zod_1.z.object({
    role_id: zod_1.z.coerce.number().int().positive(),
});
exports.updateUserStatusSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
