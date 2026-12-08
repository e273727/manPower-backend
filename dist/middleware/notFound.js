"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notFoundHandler = notFoundHandler;
const httpErrors_1 = require("../errors/httpErrors");
function notFoundHandler(_req, _res, next) {
    next((0, httpErrors_1.notFound)('Endpoint not found.'));
}
