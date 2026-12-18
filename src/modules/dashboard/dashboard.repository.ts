import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const dashboardRepository = {
  getCounts(
    projectScope: Prisma.ProjectMasterWhereInput,
    employeeScope: Prisma.EmployeeMasterWhereInput,
    allocationScope: Prisma.ProjectAllocationWhereInput,
  ) {
    return Promise.all([
      prisma.projectMaster.count({ where: projectScope }),
      prisma.projectMaster.count({ where: { ...projectScope, activity_status: 'ACTIVE' } }),
      prisma.employeeMaster.count({ where: employeeScope }),
      prisma.employeeMaster.count({ where: { ...employeeScope, employee_activity_status: 'ACTIVE' } }),
      prisma.projectAllocation.count({
        where: {
          ...allocationScope,
          allocation_status: 'ALLOCATED',
        },
      }),
    ]);
  },
};
