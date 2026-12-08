"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
const constants_1 = require("../config/constants");
const env_1 = require("../config/env");
const httpErrors_1 = require("../errors/httpErrors");
const jwt_1 = require("../lib/jwt");
const prisma_1 = require("../lib/prisma");
async function authenticate(req, _res, next) {
    try {
        const token = req.cookies?.[env_1.env.COOKIE_NAME];
        if (!token || typeof token !== 'string') {
            throw (0, httpErrors_1.unauthorized)('Authentication required.');
        }
        let decoded;
        try {
            decoded = (0, jwt_1.verifyAccessToken)(token);
        }
        catch {
            throw (0, httpErrors_1.unauthorized)('Invalid or expired session.');
        }
        const user = await prisma_1.prisma.userManager.findUnique({
            where: { user_id: Number(decoded.sub) },
            include: {
                role: true,
                employee: true,
            },
        });
        if (!user || !user.is_active || !user.role.is_active || !user.employee.is_active) {
            throw (0, httpErrors_1.unauthorized)('Account is inactive or unavailable.');
        }
        if (!constants_1.ALLOWED_ROLES.includes(user.role.role_name)) {
            throw (0, httpErrors_1.forbidden)('Role is not permitted.');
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
