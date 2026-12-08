"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const AppError_1 = require("../errors/AppError");
const logger_1 = require("../lib/logger");
function errorHandler(err, req, res, _next) {
    if (err instanceof AppError_1.AppError) {
        res.status(err.statusCode).json({
            error: err.message,
            ...(err.details !== undefined ? { details: err.details } : {}),
        });
        return;
    }
    if (err instanceof zod_1.ZodError) {
        res.status(400).json({
            error: 'Validation failed.',
            details: err.flatten().fieldErrors,
        });
        return;
    }
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
            res.status(409).json({
                error: 'A record with this unique value already exists.',
                details: err.meta,
            });
            return;
        }
        if (err.code === 'P2003') {
            res.status(400).json({
                error: 'Operation blocked by a related record reference.',
            });
            return;
        }
        if (err.code === 'P2025') {
            res.status(404).json({
                error: 'Requested record was not found.',
            });
            return;
        }
        if (err.code === 'P2010' &&
            JSON.stringify(err.meta ?? {}).includes('excl_proj_alloc_no_overlap')) {
            res.status(409).json({
                error: 'Employee already allocated to this project for overlapping dates.',
            });
            return;
        }
    }
    const errMsg = err instanceof Error ? err.message : String(err);
    const errCode = err?.code;
    if (errCode === '23P01' ||
        errMsg.includes('excl_proj_alloc_no_overlap') ||
        errMsg.includes('conflicting key value violates exclusion constraint')) {
        res.status(409).json({
            error: 'Employee already allocated to this project for overlapping dates.',
        });
        return;
    }
    if (errMsg.includes('duplicate key value violates unique constraint')) {
        res.status(409).json({
            error: 'A record with this unique value already exists (case-insensitive match).',
        });
        return;
    }
    logger_1.logger.error('Unhandled API error', { requestId: req.requestId, error: errMsg });
    res.status(500).json({
        error: 'Internal server error.',
    });
}
