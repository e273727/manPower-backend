"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listEmployeesHandler = listEmployeesHandler;
exports.listEmployeeOptionsHandler = listEmployeeOptionsHandler;
exports.listApproverUsersHandler = listApproverUsersHandler;
exports.getEmployeeHandler = getEmployeeHandler;
exports.createEmployeeHandler = createEmployeeHandler;
exports.updateEmployeeHandler = updateEmployeeHandler;
exports.toggleEmployeeActiveHandler = toggleEmployeeActiveHandler;
exports.exitEmployeeHandler = exitEmployeeHandler;
exports.upsertEmployeeSkillHandler = upsertEmployeeSkillHandler;
exports.toggleEmployeeSkillStatusHandler = toggleEmployeeSkillStatusHandler;
exports.createTransferHandler = createTransferHandler;
const httpErrors_1 = require("../../errors/httpErrors");
const employees_service_1 = require("./employees.service");
function parseId(raw, label) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) {
        throw (0, httpErrors_1.badRequest)(`Invalid ${label}.`);
    }
    return n;
}
async function listEmployeesHandler(req, res, next) {
    try {
        const result = await (0, employees_service_1.listEmployees)(req.query, req.user.role_name);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
}
async function listEmployeeOptionsHandler(req, res, next) {
    try {
        const items = await (0, employees_service_1.listEmployeeOptions)(req.user.role_name);
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
}
async function listApproverUsersHandler(req, res, next) {
    try {
        const items = await (0, employees_service_1.listApproverUsers)(req.user.role_name);
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
}
async function getEmployeeHandler(req, res, next) {
    try {
        const id = parseId(req.params.id, 'employee ID');
        const employee = await (0, employees_service_1.getEmployeeById)(id, req.user.role_name);
        res.json({ employee });
    }
    catch (err) {
        next(err);
    }
}
async function createEmployeeHandler(req, res, next) {
    try {
        const employee = await (0, employees_service_1.createEmployee)(req.body, req.user.user_id, req.user.role_name, req.clientIp);
        res.status(201).json({ employee });
    }
    catch (err) {
        next(err);
    }
}
async function updateEmployeeHandler(req, res, next) {
    try {
        const id = parseId(req.params.id, 'employee ID');
        const employee = await (0, employees_service_1.updateEmployee)(id, req.body, req.user.user_id, req.user.role_name, req.clientIp);
        res.json({ employee });
    }
    catch (err) {
        next(err);
    }
}
async function toggleEmployeeActiveHandler(req, res, next) {
    try {
        const id = parseId(req.params.id, 'employee ID');
        const { is_active } = req.body;
        const employee = await (0, employees_service_1.toggleEmployeeActive)(id, is_active, req.user.user_id, req.user.role_name, req.clientIp);
        res.json({ employee });
    }
    catch (err) {
        next(err);
    }
}
async function exitEmployeeHandler(req, res, next) {
    try {
        const id = parseId(req.params.id, 'employee ID');
        const employee = await (0, employees_service_1.processEmployeeExit)(id, req.body, req.user.user_id, req.user.role_name, req.clientIp);
        res.json({ employee });
    }
    catch (err) {
        next(err);
    }
}
async function upsertEmployeeSkillHandler(req, res, next) {
    try {
        const id = parseId(req.params.id, 'employee ID');
        const skill = await (0, employees_service_1.upsertEmployeeSkill)(id, req.body, req.user.user_id, req.user.role_name, req.clientIp);
        res.status(201).json({ skill });
    }
    catch (err) {
        next(err);
    }
}
async function toggleEmployeeSkillStatusHandler(req, res, next) {
    try {
        const employeeId = parseId(req.params.id, 'employee ID');
        const skillId = parseId(req.params.skillId, 'skill ID');
        const { is_active } = req.body;
        const skill = await (0, employees_service_1.toggleEmployeeSkillStatus)(employeeId, skillId, is_active, req.user.user_id, req.user.role_name, req.clientIp);
        res.json({ skill });
    }
    catch (err) {
        next(err);
    }
}
async function createTransferHandler(req, res, next) {
    try {
        const id = parseId(req.params.id, 'employee ID');
        const transfer = await (0, employees_service_1.recordEmployeeTransfer)(id, req.body, req.user.user_id, req.user.role_name, req.clientIp);
        res.status(201).json({ transfer });
    }
    catch (err) {
        next(err);
    }
}
