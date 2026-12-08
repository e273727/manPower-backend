"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizePagination = normalizePagination;
const constants_1 = require("../config/constants");
function normalizePagination(page = 1, pageSize = constants_1.DEFAULT_PAGE_SIZE) {
    const safePage = Math.max(1, Math.floor(page));
    const safeSize = Math.min(constants_1.MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize)));
    return {
        page: safePage,
        pageSize: safeSize,
        skip: (safePage - 1) * safeSize,
    };
}
