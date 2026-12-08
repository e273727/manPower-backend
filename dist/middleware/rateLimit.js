"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.apiRateLimiter = exports.authRateLimiter = void 0;
exports.createRateLimiter = createRateLimiter;
const AppError_1 = require("../errors/AppError");
function createRateLimiter(options) {
    const buckets = new Map();
    return (req, _res, next) => {
        const key = req.ip || 'unknown';
        const now = Date.now();
        const existing = buckets.get(key);
        if (!existing || existing.resetAt <= now) {
            buckets.set(key, { count: 1, resetAt: now + options.windowMs });
            next();
            return;
        }
        if (existing.count >= options.max) {
            next(new AppError_1.AppError(429, 'Too many requests. Please try again shortly.'));
            return;
        }
        existing.count += 1;
        next();
    };
}
exports.authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });
exports.apiRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 200 });
