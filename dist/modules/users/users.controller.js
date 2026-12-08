"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listUsersHandler = listUsersHandler;
exports.listUnlinkedEmployeesHandler = listUnlinkedEmployeesHandler;
exports.createUserHandler = createUserHandler;
exports.updateUserRoleHandler = updateUserRoleHandler;
exports.updateUserStatusHandler = updateUserStatusHandler;
const httpErrors_1 = require("../../errors/httpErrors");
const users_service_1 = require("./users.service");
async function listUsersHandler(req, res, next) {
    try {
        const result = await (0, users_service_1.listUsers)(req.query);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
}
async function listUnlinkedEmployeesHandler(_req, res, next) {
    try {
        const items = await (0, users_service_1.listUnlinkedEmployees)();
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
}
async function createUserHandler(req, res, next) {
    try {
        const user = await (0, users_service_1.createUser)(req.body, req.user.user_id, req.clientIp);
        res.status(201).json({ user });
    }
    catch (err) {
        next(err);
    }
}
async function updateUserRoleHandler(req, res, next) {
    try {
        const userId = Number(req.params.id);
        if (!Number.isInteger(userId) || userId <= 0) {
            throw (0, httpErrors_1.badRequest)('Invalid user ID.');
        }
        const user = await (0, users_service_1.updateUserRole)(userId, req.body, req.user.user_id, req.clientIp);
        res.json({ user });
    }
    catch (err) {
        next(err);
    }
}
async function updateUserStatusHandler(req, res, next) {
    try {
        const userId = Number(req.params.id);
        if (!Number.isInteger(userId) || userId <= 0) {
            throw (0, httpErrors_1.badRequest)('Invalid user ID.');
        }
        const user = await (0, users_service_1.updateUserStatus)(userId, req.body, req.user.user_id, req.clientIp);
        res.json({ user });
    }
    catch (err) {
        next(err);
    }
}
