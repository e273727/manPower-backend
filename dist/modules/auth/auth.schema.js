"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginSchema = void 0;
const zod_1 = require("zod");
exports.loginSchema = zod_1.z
    .object({
    identifier: zod_1.z.string().trim().min(1).max(150).optional(),
    username: zod_1.z.string().trim().min(1).max(150).optional(),
    email: zod_1.z.string().trim().min(1).max(150).optional(),
    password: zod_1.z.string().min(1, 'Password is required').max(128),
})
    .refine((data) => Boolean(data.identifier || data.username || data.email), {
    message: 'Username or email is required.',
    path: ['identifier'],
});
