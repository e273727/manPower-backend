"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginHandler = loginHandler;
exports.logoutHandler = logoutHandler;
exports.meHandler = meHandler;
const env_1 = require("../../config/env");
const auth_service_1 = require("./auth.service");
async function loginHandler(req, res, next) {
    try {
        const { token, user } = await (0, auth_service_1.authenticateUser)(req.body);
        res.cookie(env_1.env.COOKIE_NAME, token, {
            httpOnly: true,
            sameSite: 'lax',
            secure: env_1.env.NODE_ENV === 'production',
            path: '/',
            maxAge: 8 * 60 * 60 * 1000,
        });
        res.json({ user });
    }
    catch (err) {
        next(err);
    }
}
function logoutHandler(_req, res) {
    res.clearCookie(env_1.env.COOKIE_NAME, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env_1.env.NODE_ENV === 'production',
        path: '/',
    });
    res.json({ message: 'Signed out.' });
}
function meHandler(req, res) {
    res.json({ user: req.user });
}
