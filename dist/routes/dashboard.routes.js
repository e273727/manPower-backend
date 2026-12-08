"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authenticate_1 = require("../middleware/authenticate");
const dashboard_controller_1 = require("../modules/dashboard/dashboard.controller");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
router.get('/counts', dashboard_controller_1.getDashboardCountsHandler);
exports.default = router;
