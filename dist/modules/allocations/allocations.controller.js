"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listEligibleEmployeesHandler = listEligibleEmployeesHandler;
exports.listAllocationsHandler = listAllocationsHandler;
exports.getAllocationHandler = getAllocationHandler;
exports.createAllocationHandler = createAllocationHandler;
exports.updateAllocationHandler = updateAllocationHandler;
exports.releaseAllocationHandler = releaseAllocationHandler;
exports.toggleAllocationActiveHandler = toggleAllocationActiveHandler;
const httpErrors_1 = require("../../errors/httpErrors");
const allocations_service_1 = require("./allocations.service");
function parseId(raw) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) {
        throw (0, httpErrors_1.badRequest)('Invalid allocation ID.');
    }
    return n;
}
async function listEligibleEmployeesHandler(req, res, next) {
    try {
        const items = await (0, allocations_service_1.listEligibleEmployees)(req.query);
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
}
async function listAllocationsHandler(req, res, next) {
    try {
        const result = await (0, allocations_service_1.listAllocations)(req.query, req.user);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
}
async function getAllocationHandler(req, res, next) {
    try {
        const allocation = await (0, allocations_service_1.getAllocationById)(parseId(req.params.id), req.user);
        res.json({ allocation });
    }
    catch (err) {
        next(err);
    }
}
async function createAllocationHandler(req, res, next) {
    try {
        const allocation = await (0, allocations_service_1.createAllocation)(req.body, req.user, req.clientIp);
        res.status(201).json({ allocation });
    }
    catch (err) {
        next(err);
    }
}
async function updateAllocationHandler(req, res, next) {
    try {
        const allocation = await (0, allocations_service_1.updateAllocation)(parseId(req.params.id), req.body, req.user, req.clientIp);
        res.json({ allocation });
    }
    catch (err) {
        next(err);
    }
}
async function releaseAllocationHandler(req, res, next) {
    try {
        const allocation = await (0, allocations_service_1.releaseAllocation)(parseId(req.params.id), req.body, req.user, req.clientIp);
        res.json({ allocation });
    }
    catch (err) {
        next(err);
    }
}
async function toggleAllocationActiveHandler(req, res, next) {
    try {
        const { is_active } = req.body;
        const allocation = await (0, allocations_service_1.toggleAllocationActive)(parseId(req.params.id), is_active, req.user, req.clientIp);
        res.json({ allocation });
    }
    catch (err) {
        next(err);
    }
}
