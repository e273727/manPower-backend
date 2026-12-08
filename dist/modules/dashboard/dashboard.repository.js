"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardRepository = void 0;
const prisma_1 = require("../../lib/prisma");
exports.dashboardRepository = {
    getCounts(projectScope, employeeScope, requisitionScope) {
        return Promise.all([
            prisma_1.prisma.projectMaster.count({ where: projectScope }),
            prisma_1.prisma.projectMaster.count({ where: { ...projectScope, activity_status: 'ACTIVE' } }),
            prisma_1.prisma.employeeMaster.count({ where: employeeScope }),
            prisma_1.prisma.employeeMaster.count({ where: { ...employeeScope, employee_activity_status: 'ACTIVE' } }),
            prisma_1.prisma.manpowerRequisition.count({
                where: {
                    ...requisitionScope,
                    requisition_status: { in: ['PENDING_APPROVAL', 'APPROVED', 'PARTIALLY_FULFILLED'] },
                },
            }),
            prisma_1.prisma.manpowerRequisition.count({
                where: {
                    ...requisitionScope,
                    requisition_status: 'PENDING_APPROVAL',
                },
            }),
        ]);
    },
};
