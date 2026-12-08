"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listEligibleEmployees = listEligibleEmployees;
exports.listAllocations = listAllocations;
exports.getAllocationById = getAllocationById;
exports.createAllocation = createAllocation;
exports.updateAllocation = updateAllocation;
exports.releaseAllocation = releaseAllocation;
exports.toggleAllocationActive = toggleAllocationActive;
const constants_1 = require("../../config/constants");
const httpErrors_1 = require("../../errors/httpErrors");
const audit_1 = require("../../lib/audit");
const pagination_1 = require("../../lib/pagination");
const prisma_1 = require("../../lib/prisma");
const masters_service_1 = require("../masters/masters.service");
const requisitions_service_1 = require("../requisitions/requisitions.service");
const allocations_repository_1 = require("./allocations.repository");
function toDateOnly(value) {
    return new Date(`${value}T00:00:00.000Z`);
}
function validateAllocationDates(startStr, endStr, projectStart, projectEnd) {
    const start = toDateOnly(startStr);
    const end = endStr ? toDateOnly(endStr) : null;
    if (end && end < start) {
        throw (0, httpErrors_1.badRequest)('Allocation end date cannot be before start date.');
    }
    if (start < projectStart) {
        throw (0, httpErrors_1.badRequest)('Allocation start date cannot be before the project starting date.');
    }
    if (projectEnd) {
        if (start > projectEnd) {
            throw (0, httpErrors_1.badRequest)('Allocation start date cannot be after the project ending date.');
        }
        if (end && end > projectEnd) {
            throw (0, httpErrors_1.badRequest)('Allocation end date cannot be after the project ending date.');
        }
    }
}
async function listEligibleEmployees(query) {
    const onlyMatching = query.skill_id ? query.only_matching !== false : false;
    const where = {
        is_active: true,
        employee_activity_status: 'ACTIVE',
        OR: [
            { userAccount: null },
            { userAccount: { role: { role_name: { not: constants_1.ROLES.SUPER_ADMIN } } } },
        ],
        ...(onlyMatching && query.skill_id
            ? {
                skills: {
                    some: {
                        skill_id: query.skill_id,
                        is_active: true,
                    },
                },
            }
            : {}),
    };
    const rows = await prisma_1.prisma.employeeMaster.findMany({
        where,
        select: {
            employee_id: true,
            employee_code: true,
            employee_name: true,
            designation: { select: { designation_id: true, designation_name: true } },
            skills: {
                where: { is_active: true },
                select: {
                    skill_id: true,
                    year_of_experience: true,
                    skill: { select: { skill_id: true, skill_name: true } },
                },
                orderBy: { skill: { skill_name: 'asc' } },
            },
            allocations: {
                where: {
                    is_active: true,
                    allocation_status: 'ALLOCATED',
                },
                select: {
                    allocation_id: true,
                    project_id: true,
                    project_role: true,
                    allocation_start_date: true,
                    allocation_end_date: true,
                    project: {
                        select: {
                            project_id: true,
                            project_code: true,
                            project_name: true,
                            activity_status: true,
                        },
                    },
                },
                orderBy: { allocation_start_date: 'desc' },
            },
        },
        orderBy: { employee_name: 'asc' },
    });
    const mapped = rows.map((emp) => {
        const matched = query.skill_id
            ? emp.skills.find((s) => s.skill_id === query.skill_id) || null
            : null;
        return {
            employee_id: emp.employee_id,
            employee_code: emp.employee_code,
            employee_name: emp.employee_name,
            designation: emp.designation,
            matched_skill: matched
                ? {
                    skill_id: matched.skill_id,
                    skill_name: matched.skill.skill_name,
                    year_of_experience: Number(matched.year_of_experience),
                }
                : null,
            skills: emp.skills.map((s) => ({
                skill_id: s.skill_id,
                skill_name: s.skill.skill_name,
                year_of_experience: Number(s.year_of_experience),
            })),
            current_projects: emp.allocations.map((a) => ({
                allocation_id: a.allocation_id,
                project_id: a.project_id,
                project_code: a.project.project_code,
                project_name: a.project.project_name,
                activity_status: a.project.activity_status,
                project_role: a.project_role,
                allocation_start_date: a.allocation_start_date,
                allocation_end_date: a.allocation_end_date,
            })),
        };
    });
    if (query.skill_id) {
        mapped.sort((a, b) => {
            const aExp = a.matched_skill?.year_of_experience ?? -1;
            const bExp = b.matched_skill?.year_of_experience ?? -1;
            if (aExp !== bExp)
                return bExp - aExp;
            return a.employee_name.localeCompare(b.employee_name);
        });
    }
    return mapped;
}
async function listAllocations(query, user) {
    const where = {};
    if (user.role_name === constants_1.ROLES.PROJECT_MANAGER) {
        where.project = { project_manager_id: user.employee_id };
    }
    if (query.project_id !== undefined)
        where.project_id = query.project_id;
    if (query.employee_id !== undefined)
        where.employee_id = query.employee_id;
    if (query.requisition_id !== undefined)
        where.requisition_id = query.requisition_id;
    if (query.allocation_status !== undefined)
        where.allocation_status = query.allocation_status;
    if (query.is_active !== undefined)
        where.is_active = query.is_active;
    if (query.search) {
        where.OR = [
            { project_role: { contains: query.search, mode: 'insensitive' } },
            { employee: { employee_code: { contains: query.search, mode: 'insensitive' } } },
            { employee: { employee_name: { contains: query.search, mode: 'insensitive' } } },
            { project: { project_code: { contains: query.search, mode: 'insensitive' } } },
            { project: { project_name: { contains: query.search, mode: 'insensitive' } } },
        ];
    }
    const { page, pageSize, skip } = (0, pagination_1.normalizePagination)(query.page, query.pageSize);
    const [items, total] = await allocations_repository_1.allocationsRepository.findMany(where, skip, pageSize);
    return { items, total, page, pageSize };
}
async function getAllocationById(allocationId, user) {
    const existing = await allocations_repository_1.allocationsRepository.findById(allocationId);
    if (!existing)
        throw (0, httpErrors_1.notFound)('Allocation not found.');
    if (user.role_name === constants_1.ROLES.PROJECT_MANAGER && existing.project.project_manager_id !== user.employee_id) {
        throw (0, httpErrors_1.forbidden)('You can only view allocations for projects assigned to you.');
    }
    return existing;
}
async function createAllocation(input, user, ipAddress) {
    const [requisition, project, employee] = await Promise.all([
        prisma_1.prisma.manpowerRequisition.findUnique({
            where: { requisition_id: input.requisition_id },
            include: {
                _count: { select: { allocations: { where: { is_active: true } } } },
            },
        }),
        prisma_1.prisma.projectMaster.findUnique({ where: { project_id: input.project_id } }),
        prisma_1.prisma.employeeMaster.findUnique({
            where: { employee_id: input.employee_id },
            include: { userAccount: { include: { role: { select: { role_name: true } } } } },
        }),
    ]);
    if (!requisition || !requisition.is_active) {
        throw (0, httpErrors_1.badRequest)('Selected requisition must exist and be active.');
    }
    if (requisition.requisition_status !== 'APPROVED' && requisition.requisition_status !== 'PARTIALLY_FULFILLED') {
        throw (0, httpErrors_1.badRequest)('Requisition must be APPROVED or PARTIALLY_FULFILLED before creating an allocation.');
    }
    if (requisition.project_id !== input.project_id) {
        throw (0, httpErrors_1.badRequest)('Allocation project does not match the selected requisition.');
    }
    if (requisition._count.allocations >= requisition.headcount) {
        throw (0, httpErrors_1.badRequest)('Requisition headcount is already completely fulfilled.');
    }
    if (!project || !project.is_active) {
        throw (0, httpErrors_1.badRequest)('Selected project must exist and be active.');
    }
    if (!employee ||
        !employee.is_active ||
        employee.employee_activity_status !== 'ACTIVE' ||
        employee.userAccount?.role.role_name === constants_1.ROLES.SUPER_ADMIN) {
        throw (0, httpErrors_1.badRequest)('Selected employee must be an active employee.');
    }
    if (user.role_name !== constants_1.ROLES.SUPER_ADMIN && (0, masters_service_1.isReservedSysAdminDesignation)(input.project_role)) {
        throw (0, httpErrors_1.forbidden)('You are not permitted to assign System Administrator or Super Admin roles.');
    }
    validateAllocationDates(input.allocation_start_date, input.allocation_end_date, project.project_starting_date, project.project_ending_date);
    return prisma_1.prisma.$transaction(async (tx) => {
        const created = await tx.projectAllocation.create({
            data: {
                employee_id: input.employee_id,
                project_id: input.project_id,
                requisition_id: input.requisition_id,
                project_role: input.project_role,
                remuneration: input.remuneration !== null && input.remuneration !== undefined
                    ? input.remuneration
                    : null,
                allocation_status: 'ALLOCATED',
                allocation_start_date: toDateOnly(input.allocation_start_date),
                allocation_end_date: input.allocation_end_date ? toDateOnly(input.allocation_end_date) : null,
                allocated_by: user.user_id,
                is_active: true,
                created_by: user.user_id,
                updated_by: user.user_id,
            },
            include: allocations_repository_1.allocationInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_allocation',
            recordId: created.allocation_id,
            actionType: 'INSERT',
            oldValues: null,
            newValues: {
                allocation_id: created.allocation_id,
                employee_id: created.employee_id,
                project_id: created.project_id,
                requisition_id: created.requisition_id,
                project_role: created.project_role,
                remuneration: created.remuneration !== null ? String(created.remuneration) : null,
                allocation_status: created.allocation_status,
                allocation_start_date: created.allocation_start_date,
                allocation_end_date: created.allocation_end_date,
            },
            changedBy: user.user_id,
            ipAddress,
        });
        await (0, requisitions_service_1.recomputeRequisitionFulfilmentInTx)(tx, input.requisition_id, user.user_id, ipAddress);
        return tx.projectAllocation.findUniqueOrThrow({
            where: { allocation_id: created.allocation_id },
            include: allocations_repository_1.allocationInclude,
        });
    });
}
async function updateAllocation(allocationId, input, user, ipAddress) {
    const existing = await allocations_repository_1.allocationsRepository.findById(allocationId);
    if (!existing)
        throw (0, httpErrors_1.notFound)('Allocation not found.');
    if (!existing.is_active) {
        throw (0, httpErrors_1.badRequest)('Archived allocations cannot be edited.');
    }
    const nextStartStr = input.allocation_start_date ?? existing.allocation_start_date.toISOString().slice(0, 10);
    const nextEndStr = input.allocation_end_date !== undefined
        ? input.allocation_end_date
        : existing.allocation_end_date
            ? existing.allocation_end_date.toISOString().slice(0, 10)
            : null;
    if (existing.allocation_status === 'RELEASED' && !nextEndStr) {
        throw (0, httpErrors_1.badRequest)('Released allocations must have an end date.');
    }
    if (input.project_role !== undefined &&
        user.role_name !== constants_1.ROLES.SUPER_ADMIN &&
        (0, masters_service_1.isReservedSysAdminDesignation)(input.project_role)) {
        throw (0, httpErrors_1.forbidden)('You are not permitted to assign System Administrator or Super Admin roles.');
    }
    validateAllocationDates(nextStartStr, nextEndStr, existing.project.project_starting_date, existing.project.project_ending_date);
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.projectAllocation.update({
            where: { allocation_id: allocationId },
            data: {
                ...(input.project_role !== undefined ? { project_role: input.project_role } : {}),
                ...(input.remuneration !== undefined ? { remuneration: input.remuneration } : {}),
                allocation_start_date: toDateOnly(nextStartStr),
                allocation_end_date: nextEndStr ? toDateOnly(nextEndStr) : null,
                updated_by: user.user_id,
            },
            include: allocations_repository_1.allocationInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_allocation',
            recordId: allocationId,
            actionType: 'UPDATE',
            oldValues: {
                project_role: existing.project_role,
                remuneration: existing.remuneration !== null ? String(existing.remuneration) : null,
                allocation_start_date: existing.allocation_start_date,
                allocation_end_date: existing.allocation_end_date,
            },
            newValues: {
                project_role: updated.project_role,
                remuneration: updated.remuneration !== null ? String(updated.remuneration) : null,
                allocation_start_date: updated.allocation_start_date,
                allocation_end_date: updated.allocation_end_date,
            },
            changedBy: user.user_id,
            ipAddress,
        });
        return updated;
    });
}
async function releaseAllocation(allocationId, input, user, ipAddress) {
    const existing = await allocations_repository_1.allocationsRepository.findById(allocationId);
    if (!existing)
        throw (0, httpErrors_1.notFound)('Allocation not found.');
    if (!existing.is_active) {
        throw (0, httpErrors_1.badRequest)('Archived allocations cannot be released.');
    }
    if (existing.allocation_status === 'RELEASED') {
        throw (0, httpErrors_1.badRequest)('Allocation is already released.');
    }
    const endDate = toDateOnly(input.allocation_end_date);
    if (endDate < existing.allocation_start_date) {
        throw (0, httpErrors_1.badRequest)('Release end date cannot be before allocation start date.');
    }
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.projectAllocation.update({
            where: { allocation_id: allocationId },
            data: {
                allocation_status: 'RELEASED',
                allocation_end_date: endDate,
                updated_by: user.user_id,
            },
            include: allocations_repository_1.allocationInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_allocation',
            recordId: allocationId,
            actionType: 'UPDATE',
            oldValues: {
                allocation_status: existing.allocation_status,
                allocation_end_date: existing.allocation_end_date,
            },
            newValues: {
                allocation_status: updated.allocation_status,
                allocation_end_date: updated.allocation_end_date,
            },
            changedBy: user.user_id,
            ipAddress,
        });
        return updated;
    });
}
async function toggleAllocationActive(allocationId, isActive, user, ipAddress) {
    const existing = await allocations_repository_1.allocationsRepository.findById(allocationId);
    if (!existing)
        throw (0, httpErrors_1.notFound)('Allocation not found.');
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.projectAllocation.update({
            where: { allocation_id: allocationId },
            data: {
                is_active: isActive,
                updated_by: user.user_id,
            },
            include: allocations_repository_1.allocationInclude,
        });
        await (0, audit_1.writeAuditLog)(tx, {
            tableName: 'project_allocation',
            recordId: allocationId,
            actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
            oldValues: { is_active: existing.is_active },
            newValues: { is_active: updated.is_active },
            changedBy: user.user_id,
            ipAddress,
        });
        if (existing.requisition_id) {
            await (0, requisitions_service_1.recomputeRequisitionFulfilmentInTx)(tx, existing.requisition_id, user.user_id, ipAddress);
        }
        return tx.projectAllocation.findUniqueOrThrow({
            where: { allocation_id: allocationId },
            include: allocations_repository_1.allocationInclude,
        });
    });
}
