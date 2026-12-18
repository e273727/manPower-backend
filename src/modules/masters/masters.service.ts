import { ROLES } from '../../config/constants';
import { badRequest, conflict, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { RoleName } from '../../types/express';
import { mastersRepository } from './masters.repository';
import { ListMastersQuery, MasterType } from './masters.schema';
import { NormalizedMasterItem } from './masters.types';

const RESERVED_SYSADMIN_NAMES = ['System Administrator', 'Super Admin', 'Super Administrator'];

export function isReservedSysAdminDesignation(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    normalized === 'system administrator' ||
    normalized === 'super admin' ||
    normalized === 'super administrator'
  );
}

export async function listMasters(
  type: MasterType,
  query: ListMastersQuery,
  callerRole?: RoleName,
): Promise<NormalizedMasterItem[]> {
  const activeFilter = query.is_active !== undefined ? { is_active: query.is_active } : {};
  const search = query.search?.trim();

  switch (type) {
    case 'departments': {
      const rows = await prisma.departmentMaster.findMany({
        where: {
          ...activeFilter,
          ...(search ? { department_name: { contains: search, mode: 'insensitive' } } : {}),
        },
        orderBy: { department_name: 'asc' },
      });
      return rows.map((r) => ({
        id: r.department_id,
        name: r.department_name,
        is_active: r.is_active,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));
    }
    case 'units': {
      const rows = await prisma.unitMaster.findMany({
        where: {
          ...activeFilter,
          ...(query.department_id ? { department_id: query.department_id } : {}),
          ...(search ? { unit_name: { contains: search, mode: 'insensitive' } } : {}),
        },
        include: { department: { select: { department_name: true } } },
        orderBy: [{ department: { department_name: 'asc' } }, { unit_name: 'asc' }],
      });
      return rows.map((r) => ({
        id: r.unit_id,
        name: r.unit_name,
        department_id: r.department_id,
        department_name: r.department.department_name,
        is_active: r.is_active,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));
    }
    case 'designations': {
      const rows = await prisma.designationMaster.findMany({
        where: {
          ...activeFilter,
          ...(search ? { designation_name: { contains: search, mode: 'insensitive' } } : {}),
          ...(callerRole && callerRole !== ROLES.SUPER_ADMIN
            ? {
                NOT: RESERVED_SYSADMIN_NAMES.map((name) => ({
                  designation_name: { equals: name, mode: 'insensitive' as const },
                })),
              }
            : {}),
        },
        orderBy: { designation_name: 'asc' },
      });
      return rows.map((r) => ({
        id: r.designation_id,
        name: r.designation_name,
        is_active: r.is_active,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));
    }
    case 'skills': {
      const rows = await prisma.skillMaster.findMany({
        where: {
          ...activeFilter,
          ...(search ? { skill_name: { contains: search, mode: 'insensitive' } } : {}),
        },
        orderBy: { skill_name: 'asc' },
      });
      return rows.map((r) => ({
        id: r.skill_id,
        name: r.skill_name,
        is_active: r.is_active,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));
    }
    case 'educations': {
      const rows = await prisma.educationMaster.findMany({
        where: {
          ...activeFilter,
          ...(search ? { education_name: { contains: search, mode: 'insensitive' } } : {}),
        },
        orderBy: { education_name: 'asc' },
      });
      return rows.map((r) => ({
        id: r.education_id,
        name: r.education_name,
        is_active: r.is_active,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));
    }
    case 'roles': {
      const rows = await prisma.roleMaster.findMany({
        where: {
          ...activeFilter,
          ...(search ? { role_name: { contains: search, mode: 'insensitive' } } : {}),
        },
        orderBy: { role_id: 'asc' },
      });
      return rows.map((r) => ({
        id: r.role_id,
        name: r.role_name,
        is_active: r.is_active,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));
    }
  }
}

export async function createMaster(
  type: MasterType,
  body: { name: string; department_id?: number },
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
): Promise<NormalizedMasterItem> {
  if (type === 'designations' && callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(body.name)) {
    throw forbidden('Only Super Admin can manage the System Administrator designation.');
  }
  return prisma.$transaction(async (tx) => {
    switch (type) {
      case 'departments': {
        const dup = await tx.departmentMaster.findFirst({
          where: { department_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Department name already exists.');
        const row = await tx.departmentMaster.create({
          data: { department_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'department_master',
          recordId: row.department_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: row as unknown as Record<string, unknown>,
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: row.department_id,
          name: row.department_name,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }
      case 'units': {
        const deptId = body.department_id!;
        const dept = await tx.departmentMaster.findUnique({ where: { department_id: deptId } });
        if (!dept || !dept.is_active) throw badRequest( 'Parent department is invalid or inactive.');
        const dup = await tx.unitMaster.findFirst({
          where: { department_id: deptId, unit_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Unit name already exists in this department.');
        const row = await tx.unitMaster.create({
          data: { unit_name: body.name, department_id: deptId, updated_by: actorUserId },
          include: { department: { select: { department_name: true } } },
        });
        await writeAuditLog(tx, {
          tableName: 'unit_master',
          recordId: row.unit_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: {
            unit_id: row.unit_id,
            unit_name: row.unit_name,
            department_id: row.department_id,
            is_active: row.is_active,
          },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: row.unit_id,
          name: row.unit_name,
          department_id: row.department_id,
          department_name: row.department.department_name,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }
      case 'designations': {
        const dup = await tx.designationMaster.findFirst({
          where: { designation_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Designation name already exists.');
        const row = await tx.designationMaster.create({
          data: { designation_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'designation_master',
          recordId: row.designation_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: row as unknown as Record<string, unknown>,
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: row.designation_id,
          name: row.designation_name,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }
      case 'skills': {
        const dup = await tx.skillMaster.findFirst({
          where: { skill_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Skill name already exists.');
        const row = await tx.skillMaster.create({
          data: { skill_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'skill_master',
          recordId: row.skill_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: row as unknown as Record<string, unknown>,
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: row.skill_id,
          name: row.skill_name,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }
      case 'educations': {
        const dup = await tx.educationMaster.findFirst({
          where: { education_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict('Education name already exists.');
        const row = await tx.educationMaster.create({
          data: { education_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'education_master',
          recordId: row.education_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: row as unknown as Record<string, unknown>,
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: row.education_id,
          name: row.education_name,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }
      case 'roles': {
        const dup = await tx.roleMaster.findFirst({
          where: { role_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Role already exists.');
        const row = await tx.roleMaster.create({
          data: { role_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'role_master',
          recordId: row.role_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: row as unknown as Record<string, unknown>,
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: row.role_id,
          name: row.role_name,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
      }
    }
  });
}

export async function updateMaster(
  type: MasterType,
  id: number,
  body: { name: string; department_id?: number },
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
): Promise<NormalizedMasterItem> {
  if (type === 'designations' && callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(body.name)) {
    throw forbidden('Only Super Admin can manage the System Administrator designation.');
  }
  return prisma.$transaction(async (tx) => {
    switch (type) {
      case 'departments': {
        const existing = await tx.departmentMaster.findUnique({ where: { department_id: id } });
        if (!existing) throw notFound( 'Department not found.');
        const dup = await tx.departmentMaster.findFirst({
          where: { department_id: { not: id }, department_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Department name already exists.');
        const updated = await tx.departmentMaster.update({
          where: { department_id: id },
          data: { department_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'department_master',
          recordId: id,
          actionType: 'UPDATE',
          oldValues: { department_name: existing.department_name },
          newValues: { department_name: updated.department_name },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: updated.department_id,
          name: updated.department_name,
          is_active: updated.is_active,
          created_at: updated.created_at,
          updated_at: updated.updated_at,
        };
      }
      case 'units': {
        const existing = await tx.unitMaster.findUnique({ where: { unit_id: id } });
        if (!existing) throw notFound( 'Unit not found.');
        const deptId = body.department_id ?? existing.department_id;
        const dept = await tx.departmentMaster.findUnique({ where: { department_id: deptId } });
        if (!dept || !dept.is_active) throw badRequest( 'Parent department is invalid or inactive.');
        const dup = await tx.unitMaster.findFirst({
          where: {
            unit_id: { not: id },
            department_id: deptId,
            unit_name: { equals: body.name, mode: 'insensitive' },
          },
        });
        if (dup) throw conflict( 'Unit name already exists in this department.');
        const updated = await tx.unitMaster.update({
          where: { unit_id: id },
          data: { unit_name: body.name, department_id: deptId, updated_by: actorUserId },
          include: { department: { select: { department_name: true } } },
        });
        await writeAuditLog(tx, {
          tableName: 'unit_master',
          recordId: id,
          actionType: 'UPDATE',
          oldValues: { unit_name: existing.unit_name, department_id: existing.department_id },
          newValues: { unit_name: updated.unit_name, department_id: updated.department_id },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: updated.unit_id,
          name: updated.unit_name,
          department_id: updated.department_id,
          department_name: updated.department.department_name,
          is_active: updated.is_active,
          created_at: updated.created_at,
          updated_at: updated.updated_at,
        };
      }
      case 'designations': {
        const existing = await tx.designationMaster.findUnique({ where: { designation_id: id } });
        if (!existing) throw notFound( 'Designation not found.');
        if (callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(existing.designation_name)) {
          throw forbidden('Only Super Admin can manage the System Administrator designation.');
        }
        const dup = await tx.designationMaster.findFirst({
          where: { designation_id: { not: id }, designation_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Designation name already exists.');
        const updated = await tx.designationMaster.update({
          where: { designation_id: id },
          data: { designation_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'designation_master',
          recordId: id,
          actionType: 'UPDATE',
          oldValues: { designation_name: existing.designation_name },
          newValues: { designation_name: updated.designation_name },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: updated.designation_id,
          name: updated.designation_name,
          is_active: updated.is_active,
          created_at: updated.created_at,
          updated_at: updated.updated_at,
        };
      }
      case 'skills': {
        const existing = await tx.skillMaster.findUnique({ where: { skill_id: id } });
        if (!existing) throw notFound( 'Skill not found.');
        const dup = await tx.skillMaster.findFirst({
          where: { skill_id: { not: id }, skill_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Skill name already exists.');
        const updated = await tx.skillMaster.update({
          where: { skill_id: id },
          data: { skill_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'skill_master',
          recordId: id,
          actionType: 'UPDATE',
          oldValues: { skill_name: existing.skill_name },
          newValues: { skill_name: updated.skill_name },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: updated.skill_id,
          name: updated.skill_name,
          is_active: updated.is_active,
          created_at: updated.created_at,
          updated_at: updated.updated_at,
        };
      }
      case 'educations': {
        const existing = await tx.educationMaster.findUnique({ where: { education_id: id } });
        if (!existing) throw notFound('Education record not found.');
        const dup = await tx.educationMaster.findFirst({
          where: { education_id: { not: id }, education_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict('Education name already exists.');
        const updated = await tx.educationMaster.update({
          where: { education_id: id },
          data: { education_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'education_master',
          recordId: id,
          actionType: 'UPDATE',
          oldValues: { education_name: existing.education_name },
          newValues: { education_name: updated.education_name },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: updated.education_id,
          name: updated.education_name,
          is_active: updated.is_active,
          created_at: updated.created_at,
          updated_at: updated.updated_at,
        };
      }
      case 'roles': {
        const existing = await tx.roleMaster.findUnique({ where: { role_id: id } });
        if (!existing) throw notFound( 'Role not found.');
        const dup = await tx.roleMaster.findFirst({
          where: { role_id: { not: id }, role_name: { equals: body.name, mode: 'insensitive' } },
        });
        if (dup) throw conflict( 'Role name already exists.');
        const updated = await tx.roleMaster.update({
          where: { role_id: id },
          data: { role_name: body.name, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'role_master',
          recordId: id,
          actionType: 'UPDATE',
          oldValues: { role_name: existing.role_name },
          newValues: { role_name: updated.role_name },
          changedBy: actorUserId,
          ipAddress,
        });
        return {
          id: updated.role_id,
          name: updated.role_name,
          is_active: updated.is_active,
          created_at: updated.created_at,
          updated_at: updated.updated_at,
        };
      }
    }
  });
}

const MASTER_TABLE_MAP: Record<MasterType, { table: string; idCol: string }> = {
  departments: { table: 'department_master', idCol: 'department_id' },
  units: { table: 'unit_master', idCol: 'unit_id' },
  designations: { table: 'designation_master', idCol: 'designation_id' },
  skills: { table: 'skill_master', idCol: 'skill_id' },
  educations: { table: 'education_master', idCol: 'education_id' },
  roles: { table: 'role_master', idCol: 'role_id' },
};

export async function toggleMasterStatus(
  type: MasterType,
  id: number,
  isActive: boolean,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
): Promise<NormalizedMasterItem> {
  return prisma.$transaction(async (tx) => {
    const existing = await mastersRepository.findById(tx, type, id);
    if (!existing) {
      throw notFound( 'Master record not found.');
    }

    const meta = MASTER_TABLE_MAP[type];
    let result: NormalizedMasterItem;

    switch (type) {
      case 'departments': {
        const u = await tx.departmentMaster.update({
          where: { department_id: id },
          data: { is_active: isActive, updated_by: actorUserId },
        });
        result = {
          id: u.department_id,
          name: u.department_name,
          is_active: u.is_active,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
        break;
      }
      case 'units': {
        const u = await tx.unitMaster.update({
          where: { unit_id: id },
          data: { is_active: isActive, updated_by: actorUserId },
          include: { department: { select: { department_name: true } } },
        });
        result = {
          id: u.unit_id,
          name: u.unit_name,
          department_id: u.department_id,
          department_name: u.department.department_name,
          is_active: u.is_active,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
        break;
      }
      case 'designations': {
        const existingDesig = await tx.designationMaster.findUnique({ where: { designation_id: id } });
        if (
          existingDesig &&
          callerRole !== ROLES.SUPER_ADMIN &&
          isReservedSysAdminDesignation(existingDesig.designation_name)
        ) {
          throw forbidden('Only Super Admin can manage the System Administrator designation.');
        }
        const u = await tx.designationMaster.update({
          where: { designation_id: id },
          data: { is_active: isActive, updated_by: actorUserId },
        });
        result = {
          id: u.designation_id,
          name: u.designation_name,
          is_active: u.is_active,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
        break;
      }
      case 'skills': {
        const u = await tx.skillMaster.update({
          where: { skill_id: id },
          data: { is_active: isActive, updated_by: actorUserId },
        });
        result = {
          id: u.skill_id,
          name: u.skill_name,
          is_active: u.is_active,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
        break;
      }
      case 'educations': {
        const u = await tx.educationMaster.update({
          where: { education_id: id },
          data: { is_active: isActive, updated_by: actorUserId },
        });
        result = {
          id: u.education_id,
          name: u.education_name,
          is_active: u.is_active,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
        break;
      }
      case 'roles': {
        const u = await tx.roleMaster.update({
          where: { role_id: id },
          data: { is_active: isActive, updated_by: actorUserId },
        });
        result = {
          id: u.role_id,
          name: u.role_name,
          is_active: u.is_active,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
        break;
      }
    }

    await writeAuditLog(tx, {
      tableName: meta.table,
      recordId: id,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: { is_active: (existing as { is_active: boolean }).is_active },
      newValues: { is_active: isActive },
      changedBy: actorUserId,
      ipAddress,
    });

    return result;
  });
}
