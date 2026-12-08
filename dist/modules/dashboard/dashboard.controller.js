"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDashboardCountsHandler = getDashboardCountsHandler;
const dashboard_service_1 = require("./dashboard.service");
async function getDashboardCountsHandler(req, res, next) {
    try {
        const counts = await (0, dashboard_service_1.getDashboardCounts)(req.user);
        res.json({ counts });
    }
    catch (err) {
        next(err);
    }
}
