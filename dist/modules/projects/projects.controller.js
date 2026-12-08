"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listProjectsHandler = listProjectsHandler;
exports.getProjectHandler = getProjectHandler;
exports.createProjectHandler = createProjectHandler;
exports.updateProjectHandler = updateProjectHandler;
exports.toggleProjectActiveHandler = toggleProjectActiveHandler;
const httpErrors_1 = require("../../errors/httpErrors");
const projects_service_1 = require("./projects.service");
function parseId(raw) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) {
        throw (0, httpErrors_1.badRequest)('Invalid project ID.');
    }
    return n;
}
async function listProjectsHandler(req, res, next) {
    try {
        const result = await (0, projects_service_1.listProjects)(req.query, req.user);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
}
async function getProjectHandler(req, res, next) {
    try {
        const project = await (0, projects_service_1.getProjectById)(parseId(req.params.id), req.user);
        res.json({ project });
    }
    catch (err) {
        next(err);
    }
}
async function createProjectHandler(req, res, next) {
    try {
        const project = await (0, projects_service_1.createProject)(req.body, req.user, req.clientIp);
        res.status(201).json({ project });
    }
    catch (err) {
        next(err);
    }
}
async function updateProjectHandler(req, res, next) {
    try {
        const project = await (0, projects_service_1.updateProject)(parseId(req.params.id), req.body, req.user, req.clientIp);
        res.json({ project });
    }
    catch (err) {
        next(err);
    }
}
async function toggleProjectActiveHandler(req, res, next) {
    try {
        const { is_active } = req.body;
        const project = await (0, projects_service_1.toggleProjectActive)(parseId(req.params.id), is_active, req.user, req.clientIp);
        res.json({ project });
    }
    catch (err) {
        next(err);
    }
}
