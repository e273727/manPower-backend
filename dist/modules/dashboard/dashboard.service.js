"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDashboardCounts = getDashboardCounts;
const constants_1 = require("../../config/constants");
const dashboard_repository_1 = require("./dashboard.repository");
async function getDashboardCounts(user) {
    const projectScope = user.role_name === constants_1.ROLES.PROJECT_MANAGER
        ? { is_active: true, project_manager_id: user.employee_id }
        : { is_active: true };
    const employeeScope = user.role_name === constants_1.ROLES.SUPER_ADMIN
        ? { is_active: true }
        : {
            is_active: true,
            OR: [
                { userAccount: null },
                { userAccount: { role: { role_name: { not: constants_1.ROLES.SUPER_ADMIN } } } },
            ],
        };
    const requisitionScope = user.role_name === constants_1.ROLES.PROJECT_MANAGER
        ? { is_active: true, project: { project_manager_id: user.employee_id } }
        : { is_active: true };
    const [totalProjects, activeProjects, totalEmployees, activeEmployees, openRequisitions, pendingApprovals,] = await dashboard_repository_1.dashboardRepository.getCounts(projectScope, employeeScope, requisitionScope);
    return {
        projects: { total: totalProjects, active: activeProjects },
        employees: { total: totalEmployees, active: activeEmployees },
        open_requisitions: openRequisitions,
        pending_approvals: pendingApprovals,
    };
}
