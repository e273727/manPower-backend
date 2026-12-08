"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listRequisitionsHandler = listRequisitionsHandler;
exports.getRequisitionHandler = getRequisitionHandler;
exports.createRequisitionHandler = createRequisitionHandler;
exports.updateRequisitionHandler = updateRequisitionHandler;
exports.cancelRequisitionHandler = cancelRequisitionHandler;
exports.decideRequisitionHandler = decideRequisitionHandler;
exports.getRequisitionApprovalsHandler = getRequisitionApprovalsHandler;
exports.toggleRequisitionActiveHandler = toggleRequisitionActiveHandler;
const httpErrors_1 = require("../../errors/httpErrors");
const requisitions_service_1 = require("./requisitions.service");
function parseId(raw) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) {
        throw (0, httpErrors_1.badRequest)('Invalid requisition ID.');
    }
    return n;
}
async function listRequisitionsHandler(req, res, next) {
    try {
        const result = await (0, requisitions_service_1.listRequisitions)(req.query, req.user);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
}
async function getRequisitionHandler(req, res, next) {
    try {
        const requisition = await (0, requisitions_service_1.getRequisitionById)(parseId(req.params.id), req.user);
        res.json({ requisition });
    }
    catch (err) {
        next(err);
    }
}
async function createRequisitionHandler(req, res, next) {
    try {
        const requisition = await (0, requisitions_service_1.createRequisition)(req.body, req.user, req.clientIp);
        res.status(201).json({ requisition });
    }
    catch (err) {
        next(err);
    }
}
async function updateRequisitionHandler(req, res, next) {
    try {
        const requisition = await (0, requisitions_service_1.updateRequisition)(parseId(req.params.id), req.body, req.user, req.clientIp);
        res.json({ requisition });
    }
    catch (err) {
        next(err);
    }
}
async function cancelRequisitionHandler(req, res, next) {
    try {
        const requisition = await (0, requisitions_service_1.cancelRequisition)(parseId(req.params.id), req.user, req.clientIp);
        res.json({ requisition });
    }
    catch (err) {
        next(err);
    }
}
async function decideRequisitionHandler(req, res, next) {
    try {
        const requisition = await (0, requisitions_service_1.decideRequisition)(parseId(req.params.id), req.body, req.user, req.clientIp);
        res.json({ requisition });
    }
    catch (err) {
        next(err);
    }
}
async function getRequisitionApprovalsHandler(req, res, next) {
    try {
        const items = await (0, requisitions_service_1.getRequisitionApprovals)(parseId(req.params.id), req.user);
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
}
async function toggleRequisitionActiveHandler(req, res, next) {
    try {
        const { is_active } = req.body;
        const requisition = await (0, requisitions_service_1.toggleRequisitionActive)(parseId(req.params.id), is_active, req.user, req.clientIp);
        res.json({ requisition });
    }
    catch (err) {
        next(err);
    }
}
