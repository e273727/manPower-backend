import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { MasterType } from './masters.schema';

export const mastersRepository = {
  findManyDepartments(where: Prisma.DepartmentMasterWhereInput) {
    return prisma.departmentMaster.findMany({ where, orderBy: { department_name: 'asc' } });
  },
  findManyUnits(where: Prisma.UnitMasterWhereInput) {
    return prisma.unitMaster.findMany({
      where,
      include: { department: { select: { department_name: true } } },
      orderBy: [{ department: { department_name: 'asc' } }, { unit_name: 'asc' }],
    });
  },
  findManyDesignations(where: Prisma.DesignationMasterWhereInput) {
    return prisma.designationMaster.findMany({ where, orderBy: { designation_name: 'asc' } });
  },
  findManySkills(where: Prisma.SkillMasterWhereInput) {
    return prisma.skillMaster.findMany({ where, orderBy: { skill_name: 'asc' } });
  },
  findManyEducations(where: Prisma.EducationMasterWhereInput) {
    return prisma.educationMaster.findMany({ where, orderBy: { education_name: 'asc' } });
  },
  findManyRoles(where: Prisma.RoleMasterWhereInput) {
    return prisma.roleMaster.findMany({ where, orderBy: { role_id: 'asc' } });
  },
  findById(tx: Prisma.TransactionClient, type: MasterType, id: number) {
    switch (type) {
      case 'departments':
        return tx.departmentMaster.findUnique({ where: { department_id: id } });
      case 'units':
        return tx.unitMaster.findUnique({ where: { unit_id: id } });
      case 'designations':
        return tx.designationMaster.findUnique({ where: { designation_id: id } });
      case 'skills':
        return tx.skillMaster.findUnique({ where: { skill_id: id } });
      case 'educations':
        return tx.educationMaster.findUnique({ where: { education_id: id } });
      case 'roles':
        return tx.roleMaster.findUnique({ where: { role_id: id } });
    }
  },
};
