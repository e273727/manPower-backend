"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAuditLogsHandler = listAuditLogsHandler;
const audit_service_1 = require("./audit.service");
async function listAuditLogsHandler(req, res, next) {
    try {
        const result = await (0, audit_service_1.listAuditLogs)(req.query);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
}
