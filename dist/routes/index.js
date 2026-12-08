"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const allocations_routes_1 = __importDefault(require("./allocations.routes"));
const audit_routes_1 = __importDefault(require("./audit.routes"));
const auth_routes_1 = __importDefault(require("./auth.routes"));
const dashboard_routes_1 = __importDefault(require("./dashboard.routes"));
const employees_routes_1 = __importDefault(require("./employees.routes"));
const masters_routes_1 = __importDefault(require("./masters.routes"));
const projects_routes_1 = __importDefault(require("./projects.routes"));
const requisitions_routes_1 = __importDefault(require("./requisitions.routes"));
const users_routes_1 = __importDefault(require("./users.routes"));
const router = (0, express_1.Router)();
router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
});
router.use('/auth', auth_routes_1.default);
router.use('/users', users_routes_1.default);
router.use('/masters', masters_routes_1.default);
router.use('/employees', employees_routes_1.default);
router.use('/projects', projects_routes_1.default);
router.use('/requisitions', requisitions_routes_1.default);
router.use('/allocations', allocations_routes_1.default);
router.use('/dashboard', dashboard_routes_1.default);
router.use('/audit-logs', audit_routes_1.default);
exports.default = router;
