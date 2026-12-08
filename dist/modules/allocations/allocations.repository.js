"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allocationsRepository = exports.allocationInclude = void 0;
const prisma_1 = require("../../lib/prisma");
exports.allocationInclude = {
    employee: {
        select: {
            employee_id: true,
            employee_code: true,
            employee_name: true,
            employee_email: true,
            designation: { select: { designation_id: true, designation_name: true } },
        },
    },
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
    requisition: {
        select: {
            requisition_id: true,
            requisition_type: true,
            requisition_status: true,
            headcount: true,
            designation: { select: { designation_id: true, designation_name: true } },
            skill: { select: { skill_id: true, skill_name: true } },
        },
    },
    allocatedByUser: {
        select: {
            user_id: true,
            username: true,
            employee: { select: { employee_name: true, employee_code: true } },
        },
    },
};
exports.allocationsRepository = {
    findMany(where, skip, take) {
        return Promise.all([
            prisma_1.prisma.projectAllocation.findMany({
                where,
                include: exports.allocationInclude,
                orderBy: [{ allocation_start_date: 'desc' }, { allocation_id: 'desc' }],
                skip,
                take,
            }),
            prisma_1.prisma.projectAllocation.count({ where }),
        ]);
    },
    findById(allocationId) {
        return prisma_1.prisma.projectAllocation.findUnique({
            where: { allocation_id: allocationId },
            include: exports.allocationInclude,
        });
    },
};
