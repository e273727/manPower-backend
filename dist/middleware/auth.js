"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALLOWED_ROLES = void 0;
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const prisma_1 = require("../lib/prisma");
const error_1 = require("./error");
exports.ALLOWED_ROLES = [
    'Super Admin',
    'HR Manager',
    'Project Manager',
];
async function requireAuth(req, _res, next) {
    try {
        const token = req.cookies?.[env_1.env.COOKIE_NAME];
        if (!token || typeof token !== 'string') {
            throw new error_1.AppError(401, 'Authentication required.');
        }
        let decoded;
        try {
            decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        }
        catch {
            throw new error_1.AppError(401, 'Invalid or expired session.');
        }
        const user = await prisma_1.prisma.userManager.findUnique({
            where: { user_id: Number(decoded.sub) },
            include: {
                role: true,
                employee: true,
            },
        });
        if (!user || !user.is_active || !user.role.is_active || !user.employee.is_active) {
            throw new error_1.AppError(401, 'Account is inactive or unavailable.');
        }
        if (!exports.ALLOWED_ROLES.includes(user.role.role_name)) {
            throw new error_1.AppError(403, 'Role is not permitted.');
        }
        req.user = {
            user_id: user.user_id,
            employee_id: user.employee_id,
            role_id: user.role_id,
            role_name: user.role.role_name,
            username: user.username,
            employee_name: user.employee.employee_name,
            employee_email: user.employee.employee_email,
        };
        const forwarded = req.headers['x-forwarded-for'];
        const ip = Array.isArray(forwarded)
            ? forwarded[0]
            : typeof forwarded === 'string'
                ? forwarded.split(',')[0].trim()
                : req.ip;
        req.clientIp = ip || undefined;
        next();
    }
    catch (err) {
        next(err);
    }
}
function requireRole(...roles) {
    return (req, _res, next) => {
        if (!req.user) {
            next(new error_1.AppError(401, 'Authentication required.'));
            return;
        }
        if (!roles.includes(req.user.role_name)) {
            next(new error_1.AppError(403, 'You do not have permission to perform this action.'));
            return;
        }
        next();
    };
}
