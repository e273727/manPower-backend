"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listMastersHandler = listMastersHandler;
exports.createMasterHandler = createMasterHandler;
exports.updateMasterHandler = updateMasterHandler;
exports.toggleMasterStatusHandler = toggleMasterStatusHandler;
const httpErrors_1 = require("../../errors/httpErrors");
const masters_schema_1 = require("./masters.schema");
const masters_service_1 = require("./masters.service");
function parseType(req) {
    const parsed = masters_schema_1.masterTypeParamSchema.safeParse(req.params);
    if (!parsed.success) {
        throw (0, httpErrors_1.badRequest)('Invalid master type.');
    }
    return parsed.data.type;
}
function getBodySchema(type) {
    switch (type) {
        case 'departments':
            return masters_schema_1.createDepartmentSchema;
        case 'units':
            return masters_schema_1.createUnitSchema;
        case 'designations':
            return masters_schema_1.createDesignationSchema;
        case 'skills':
            return masters_schema_1.createSkillSchema;
        case 'roles':
            return masters_schema_1.createRoleSchema;
    }
}
function assertWritePermission(req, type) {
    const role = req.user?.role_name;
    if (type === 'roles' && role !== 'Super Admin') {
        throw (0, httpErrors_1.forbidden)('Only Super Admin can manage roles.');
    }
    if (role !== 'Super Admin' && role !== 'HR Manager') {
        throw (0, httpErrors_1.forbidden)('You do not have permission to manage masters.');
    }
}
async function listMastersHandler(req, res, next) {
    try {
        const type = parseType(req);
        if (type === 'roles' && req.user?.role_name !== 'Super Admin') {
            throw (0, httpErrors_1.forbidden)('Only Super Admin can access roles.');
        }
        const items = await (0, masters_service_1.listMasters)(type, req.query, req.user.role_name);
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
}
async function createMasterHandler(req, res, next) {
    try {
        const type = parseType(req);
        assertWritePermission(req, type);
        const schema = getBodySchema(type);
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
            next(parsed.error);
            return;
        }
        const item = await (0, masters_service_1.createMaster)(type, parsed.data, req.user.user_id, req.user.role_name, req.clientIp);
        res.status(201).json({ item });
    }
    catch (err) {
        next(err);
    }
}
async function updateMasterHandler(req, res, next) {
    try {
        const type = parseType(req);
        assertWritePermission(req, type);
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw (0, httpErrors_1.badRequest)('Invalid master record ID.');
        }
        const schema = getBodySchema(type);
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
            next(parsed.error);
            return;
        }
        const item = await (0, masters_service_1.updateMaster)(type, id, parsed.data, req.user.user_id, req.user.role_name, req.clientIp);
        res.json({ item });
    }
    catch (err) {
        next(err);
    }
}
async function toggleMasterStatusHandler(req, res, next) {
    try {
        const type = parseType(req);
        assertWritePermission(req, type);
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw (0, httpErrors_1.badRequest)('Invalid master record ID.');
        }
        const parsed = masters_schema_1.toggleMasterStatusSchema.safeParse(req.body);
        if (!parsed.success) {
            next(parsed.error);
            return;
        }
        const item = await (0, masters_service_1.toggleMasterStatus)(type, id, parsed.data.is_active, req.user.user_id, req.user.role_name, req.clientIp);
        res.json({ item });
    }
    catch (err) {
        next(err);
    }
}
