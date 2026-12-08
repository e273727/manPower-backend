"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listProjects = listProjects;
exports.getProjectById = getProjectById;
exports.createProject = createProject;
exports.updateProject = updateProject;
exports.toggleProjectActive = toggleProjectActive;
const httpErrors_1 = require("../../errors/httpErrors");
const audit_1 = require("../../lib/audit");
const prisma_1 = require("../../lib/prisma");
const requisitions_service_1 = require("../requisitions/requisitions.service");
const projects_repository_1 = require("./projects.repository");
function toDateOnly(value) {
    return new Date(`${value}T00:00:00.000Z`);
}
function validateProjectDates(startStr, endStr) {
    if (endStr) {
        const start = toDateOnly(startStr);
        const end = toDateOnly(endStr);
        if (end <= start) {
            throw (0, httpErrors_1.badRequest)('Project ending date must be strictly after starting date.');
        }
    }
}
async function listProjects(query, user) {
    const where = {};
    if (user.role_name === 'Project Manager') {
        where.project_manager_id = user.employee_id;
    }
    if (query.activity_status !== undefined)
        where.activity_status = query.activity_status;
    if (query.is_active !== undefined)
        where.is_active = query.is_active;
    if (query.search) {
        where.OR = [
            { project_code: { contains: query.search, mode: 'insensitive' } },
            { project_name: { contains: query.search, mode: 'insensitive' } },
            { project_funded_by: { contains: query.search, mode: 'insensitive' } },
        ];
    }
    const skip = (query.page - 1) * query.pageSize;
    const [items, total] = await Promise.all([
        prisma_1.prisma.projectMaster.findMany({
            where,
            include: projects_repository_1.projectInclude,
            orderBy: { project_id: 'desc' },
            skip,
            take: query.pageSize,
        }),
        prisma_1.prisma.projectMaster.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
}
async function getProjectById(projectId, user) {
    const project = await prisma_1.prisma.projectMaster.findUnique({
        where: { project_id: projectId },
        include: projects_repository_1.projectInclude,
    });
    if (!project) {
        throw (0, httpErrors_1.notFound)('Project not found.');
    }
    if (user.role_name === 'Project Manager' && project.project_manager_id !== user.employee_id) {
        throw (0, httpErrors_1.forbidden)('You can only view projects assigned to you.');
    }
    return project;
}
async function createProject(input, user, ipAddress) {
    validateProjectDates(input.project_starting_date, input.project_ending_date);
    const managerId = user.role_name === 'Project Manager' ? user.employee_id : input.project_manager_id;
    const [dupCode, dupName, manager] = await Promise.all([
        prisma_1.prisma.projectMaster.findFirst({ where: { project_code: { equals: input.project_code, mode: 'insensitive' } } }),
        prisma_1.prisma.projectMaster.findFirst({ where: { project_name: { equals: input.project_name, mode: 'insensitive' } } }),
        prisma_1.prisma.employeeMaster.findUnique({ where: { employee_id: managerId } }),
    ]);
    if (dupCode)
        throw (0, httpErrors_1.conflict)('Project code already exists.');
    if (dupName)
        throw (0, httpErrors_1.conflict)('Project name already exists.');
    if (!manager || !manager.is_active || manager.employee_activity_status !== 'ACTIVE') {
        throw (0, httpErrors_1.badRequest)('Selected project manager must be an active employee.');
    }
    return prisma_1.prisma.$transaction(async (tx) => {
        const created = await tx.projectMaster.create({
            data: {
                project_code: input.project_code,
                project_name: input.project_name,
                project_description: input.project_description || null,
                project_funded_by: input.project_funded_by || null,
                project_fund_allocated: input.project_fund_allocated !== null && input.project_fund_allocated !== undefined
                    ? input.project_fund_allocated
                    : null,
                project_starting_date: toDateOnly(input.project_starting_date),
                project_ending_date: input.project_ending_date ? toDateOnly(input.project_ending_date) : null,
                activity_status: input.activity_status,
                project_manager_id: managerId,
                is_active: true,
                created_by: user.user_id,
                updated_by: user.user_id,
            },
            include: projects_repository_1.projectInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_master',
            recordId: created.project_id,
            actionType: 'INSERT',
            oldValues: null,
            newValues: {
                project_id: created.project_id,
                project_code: created.project_code,
                project_name: created.project_name,
                activity_status: created.activity_status,
                project_manager_id: created.project_manager_id,
                project_starting_date: created.project_starting_date,
                project_ending_date: created.project_ending_date,
            },
            changedBy: user.user_id,
            ipAddress,
        });
        const requisitions = [];
        for (const item of input.manpower ?? []) {
            const req = await (0, requisitions_service_1.createRequisitionInTx)(tx, {
                ...item,
                project_id: created.project_id,
            }, user, ipAddress);
            requisitions.push(req);
        }
        return {
            ...created,
            requisitions,
        };
    });
}
async function updateProject(projectId, input, user, ipAddress) {
    validateProjectDates(input.project_starting_date, input.project_ending_date);
    const existing = await prisma_1.prisma.projectMaster.findUnique({ where: { project_id: projectId } });
    if (!existing)
        throw (0, httpErrors_1.notFound)('Project not found.');
    if (user.role_name === 'Project Manager' && existing.project_manager_id !== user.employee_id) {
        throw (0, httpErrors_1.forbidden)('You can only edit projects assigned to you.');
    }
    const managerId = user.role_name === 'Project Manager' ? existing.project_manager_id : input.project_manager_id;
    const [dupCode, dupName, manager] = await Promise.all([
        prisma_1.prisma.projectMaster.findFirst({
            where: { project_id: { not: projectId }, project_code: { equals: input.project_code, mode: 'insensitive' } },
        }),
        prisma_1.prisma.projectMaster.findFirst({
            where: { project_id: { not: projectId }, project_name: { equals: input.project_name, mode: 'insensitive' } },
        }),
        prisma_1.prisma.employeeMaster.findUnique({ where: { employee_id: managerId } }),
    ]);
    if (dupCode)
        throw (0, httpErrors_1.conflict)('Project code already exists.');
    if (dupName)
        throw (0, httpErrors_1.conflict)('Project name already exists.');
    if (!manager || !manager.is_active || manager.employee_activity_status !== 'ACTIVE') {
        throw (0, httpErrors_1.badRequest)('Selected project manager must be an active employee.');
    }
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.projectMaster.update({
            where: { project_id: projectId },
            data: {
                project_code: input.project_code,
                project_name: input.project_name,
                project_description: input.project_description || null,
                project_funded_by: input.project_funded_by || null,
                project_fund_allocated: input.project_fund_allocated !== null && input.project_fund_allocated !== undefined
                    ? input.project_fund_allocated
                    : null,
                project_starting_date: toDateOnly(input.project_starting_date),
                project_ending_date: input.project_ending_date ? toDateOnly(input.project_ending_date) : null,
                activity_status: input.activity_status,
                project_manager_id: managerId,
                updated_by: user.user_id,
            },
            include: projects_repository_1.projectInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_master',
            recordId: projectId,
            actionType: 'UPDATE',
            oldValues: {
                project_code: existing.project_code,
                project_name: existing.project_name,
                activity_status: existing.activity_status,
                project_manager_id: existing.project_manager_id,
                project_starting_date: existing.project_starting_date,
                project_ending_date: existing.project_ending_date,
            },
            newValues: {
                project_code: updated.project_code,
                project_name: updated.project_name,
                activity_status: updated.activity_status,
                project_manager_id: updated.project_manager_id,
                project_starting_date: updated.project_starting_date,
                project_ending_date: updated.project_ending_date,
            },
            changedBy: user.user_id,
            ipAddress,
        });
        return updated;
    });
}
async function toggleProjectActive(projectId, isActive, user, ipAddress) {
    if (user.role_name !== 'Super Admin') {
        throw (0, httpErrors_1.forbidden)('Only Super Admin can archive or restore projects.');
    }
    const existing = await prisma_1.prisma.projectMaster.findUnique({ where: { project_id: projectId } });
    if (!existing)
        throw (0, httpErrors_1.notFound)('Project not found.');
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.projectMaster.update({
            where: { project_id: projectId },
            data: { is_active: isActive, updated_by: user.user_id },
            include: projects_repository_1.projectInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_master',
            recordId: projectId,
            actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
            oldValues: { is_active: existing.is_active },
            newValues: { is_active: updated.is_active },
            changedBy: user.user_id,
            ipAddress,
        });
        return updated;
    });
}
