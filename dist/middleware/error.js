"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.errorHandler = errorHandler;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
class AppError extends Error {
    statusCode;
    details;
    constructor(statusCode, message, details) {
        super(message);
        this.statusCode = statusCode;
        this.details = details;
    }
}
exports.AppError = AppError;
function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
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
    }
    // Handle PostgreSQL functional unique index violations raised through Prisma raw/query
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errMsg.includes('duplicate key value violates unique constraint')) {
        res.status(409).json({
            error: 'A record with this unique value already exists (case-insensitive match).',
        });
        return;
    }
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error.',
    });
}
