import { Prisma } from '@prisma/client';
import { ROLES } from '../../config/constants';
import { AuthUser } from '../../types/express';
import { dashboardRepository } from './dashboard.repository';
import { DashboardCounts } from './dashboard.types';

export async function getDashboardCounts(user: AuthUser): Promise<DashboardCounts> {
  const projectScope: Prisma.ProjectMasterWhereInput =
    user.role_name === ROLES.PROJECT_MANAGER
      ? { is_active: true, project_manager_id: user.employee_id }
      : { is_active: true };

  const employeeScope: Prisma.EmployeeMasterWhereInput =
    user.role_name === ROLES.SUPER_ADMIN
      ? { is_active: true }
      : {
          is_active: true,
          OR: [
            { userAccount: null },
            { userAccount: { role: { role_name: { not: ROLES.SUPER_ADMIN } } } },
          ],
        };

  const requisitionScope: Prisma.ManpowerRequisitionWhereInput =
    user.role_name === ROLES.PROJECT_MANAGER
      ? { is_active: true, project: { project_manager_id: user.employee_id } }
      : { is_active: true };

  const [
    totalProjects,
    activeProjects,
    totalEmployees,
    activeEmployees,
    openRequisitions,
    pendingApprovals,
  ] = await dashboardRepository.getCounts(projectScope, employeeScope, requisitionScope);

  return {
    projects: { total: totalProjects, active: activeProjects },
    employees: { total: totalEmployees, active: activeEmployees },
    open_requisitions: openRequisitions,
    pending_approvals: pendingApprovals,
  };
}
