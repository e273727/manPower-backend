"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requisitionsRepository = exports.requisitionInclude = void 0;
exports.serializeRequisition = serializeRequisition;
const prisma_1 = require("../../lib/prisma");
exports.requisitionInclude = {
    project: {
        select: {
            project_id: true,
            project_code: true,
            project_name: true,
            project_manager_id: true,
            project_starting_date: true,
            project_ending_date: true,
            activity_status: true,
            is_active: true,
        },
    },
    requestedByUser: {
        select: {
            user_id: true,
            username: true,
            employee: {
                select: {
                    employee_id: true,
                    employee_code: true,
                    employee_name: true,
                },
            },
        },
    },
    designation: {
        select: {
            designation_id: true,
            designation_name: true,
        },
    },
    skill: {
        select: {
            skill_id: true,
            skill_name: true,
        },
    },
    approvals: {
        where: { is_active: true },
        orderBy: { approval_level: 'asc' },
        include: {
            approver: {
                select: {
                    user_id: true,
                    username: true,
                    employee: {
                        select: {
                            employee_id: true,
                            employee_code: true,
                            employee_name: true,
                        },
                    },
                },
            },
        },
    },
    _count: {
        select: {
            allocations: {
                where: { is_active: true },
            },
        },
    },
};
function serializeRequisition(row) {
    const { _count, ...rest } = row;
    return {
        ...rest,
        filled_count: _count.allocations,
    };
}
exports.requisitionsRepository = {
    async findMany(where, skip, take) {
        const [rows, total] = await Promise.all([
            prisma_1.prisma.manpowerRequisition.findMany({
                where,
                include: exports.requisitionInclude,
                orderBy: { requisition_id: 'desc' },
                skip,
                take,
            }),
            prisma_1.prisma.manpowerRequisition.count({ where }),
        ]);
        return [rows.map(serializeRequisition), total];
    },
    findById(requisitionId) {
        return prisma_1.prisma.manpowerRequisition.findUnique({
            where: { requisition_id: requisitionId },
            include: exports.requisitionInclude,
        });
    },
    findApprovalsByRequisitionId(requisitionId) {
        return prisma_1.prisma.requisitionApproval.findMany({
            where: { requisition_id: requisitionId, is_active: true },
            orderBy: { approval_level: 'asc' },
            include: {
                approver: {
                    select: {
                        user_id: true,
                        username: true,
                        employee: {
                            select: {
                                employee_id: true,
                                employee_code: true,
                                employee_name: true,
                            },
                        },
                    },
                },
            },
        });
    },
};
