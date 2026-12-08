import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const dashboardRepository = {
  getCounts(
    projectScope: Prisma.ProjectMasterWhereInput,
    employeeScope: Prisma.EmployeeMasterWhereInput,
    requisitionScope: Prisma.ManpowerRequisitionWhereInput,
  ) {
    return Promise.all([
      prisma.projectMaster.count({ where: projectScope }),
      prisma.projectMaster.count({ where: { ...projectScope, activity_status: 'ACTIVE' } }),
      prisma.employeeMaster.count({ where: employeeScope }),
      prisma.employeeMaster.count({ where: { ...employeeScope, employee_activity_status: 'ACTIVE' } }),
      prisma.manpowerRequisition.count({
        where: {
          ...requisitionScope,
          requisition_status: { in: ['PENDING_APPROVAL', 'APPROVED', 'PARTIALLY_FULFILLED'] },
        },
      }),
      prisma.manpowerRequisition.count({
        where: {
          ...requisitionScope,
          requisition_status: 'PENDING_APPROVAL',
        },
      }),
    ]);
  },
};
