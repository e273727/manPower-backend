"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toggleMasterStatusSchema = exports.createRoleSchema = exports.createSkillSchema = exports.createDesignationSchema = exports.createUnitSchema = exports.createDepartmentSchema = exports.listMastersQuerySchema = exports.masterTypeParamSchema = exports.MASTER_TYPES = void 0;
const zod_1 = require("zod");
exports.MASTER_TYPES = ['departments', 'units', 'designations', 'skills', 'roles'];
exports.masterTypeParamSchema = zod_1.z.object({
    type: zod_1.z.enum(exports.MASTER_TYPES),
});
exports.listMastersQuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().optional(),
    is_active: zod_1.z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    department_id: zod_1.z.coerce.number().int().positive().optional(),
});
exports.createDepartmentSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2, 'Department name is required.').max(100),
});
exports.createUnitSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2, 'Unit name is required.').max(100),
    department_id: zod_1.z.coerce.number().int().positive('Department is required.'),
});
exports.createDesignationSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2, 'Designation name is required.').max(100),
});
exports.createSkillSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(1, 'Skill name is required.').max(100),
});
exports.createRoleSchema = zod_1.z.object({
    name: zod_1.z.enum(['Super Admin', 'HR Manager', 'Project Manager'], {
        errorMap: () => ({ message: 'Only Super Admin, HR Manager, or Project Manager roles are permitted.' }),
    }),
});
exports.toggleMasterStatusSchema = zod_1.z.object({
    is_active: zod_1.z.boolean(),
});
