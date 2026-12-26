import { Prisma } from '@prisma/client';
import { PROJECT_INCHARGE_DESIGNATION_NAMES, ROLES } from '../../config/constants';
import { badRequest, conflict, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import { normalizePagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { RoleName } from '../../types/express';
import { isReservedSysAdminDesignation } from '../masters/masters.service';
import { employeeInclude, employeesRepository } from './employees.repository';
import {
  CreateEmployeeInput,
  ExitEmployeeInput,
  ExtendContractInput,
  ListEmployeeOptionsQuery,
  ListEmployeesQuery,
  UpdateEmployeeInput,
  UpsertEmployeeSkillInput,
} from './employees.schema';

function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function validateDobAndDates(
  dobStr: string | null | undefined,
  joiningStr: string,
  status: 'ACTIVE' | 'RESIGNED' | 'TERMINATED',
  exitStr: string | null | undefined,
  contractEndStr?: string | null,
): void {
  const joining = toDateOnly(joiningStr);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (dobStr) {
    const dob = toDateOnly(dobStr);
    if (dob >= today) {
      throw badRequest( 'Date of birth must be in the past.');
    }
    if (dob >= joining) {
      throw badRequest( 'Date of birth must be strictly before joining date.');
    }
  }

  if (contractEndStr) {
    const contractEnd = toDateOnly(contractEndStr);
    if (contractEnd < joining) {
      throw badRequest('Contract end date cannot be before joining date.');
    }
    const maxEnd = new Date(Date.UTC(joining.getUTCFullYear() + 1, joining.getUTCMonth(), joining.getUTCDate()));
    if (contractEnd > maxEnd) {
      throw badRequest('Employee contract cannot exceed 1 year (12 months).');
    }
  }

  if (status === 'ACTIVE' && exitStr) {
    throw badRequest( 'Exit date must be empty while employee status is ACTIVE.');
  }
  if (status !== 'ACTIVE') {
    if (!exitStr) {
      throw badRequest( 'Exit date is required when status is RESIGNED or TERMINATED.');
    }
    const exit = toDateOnly(exitStr);
    if (exit < joining) {
      throw badRequest( 'Exit date cannot be before joining date.');
    }
  }
}

async function assertNoActiveManagedProjects(tx: Prisma.TransactionClient, employeeId: number): Promise<void> {
  const blockingProjects = await tx.projectMaster.findMany({
    where: {
      project_manager_id: employeeId,
      is_active: true,
      activity_status: { in: ['PLANNED', 'ACTIVE'] },
    },
    select: { project_name: true, activity_status: true },
  });

  if (blockingProjects.length > 0) {
    const names = blockingProjects.map((p) => `${p.project_name} (${p.activity_status})`).join(', ');
    throw conflict(
      `Cannot process employee exit while managing PLANNED or ACTIVE project(s): ${names}. Reassign Project Incharge first.`,
    );
  }
}

const EXCLUDE_SUPER_ADMIN_EMPLOYEE: Prisma.EmployeeMasterWhereInput = {
  OR: [
    { userAccount: null },
    { userAccount: { role: { role_name: { not: ROLES.SUPER_ADMIN } } } },
  ],
};

async function assertEmployeeNotSuperAdminForHR(employeeId: number, callerRole: RoleName): Promise<void> {
  if (callerRole === ROLES.SUPER_ADMIN) return;
  const linked = await prisma.userManager.findUnique({
    where: { employee_id: employeeId },
    include: { role: { select: { role_name: true } } },
  });
  if (linked?.role.role_name === ROLES.SUPER_ADMIN) {
    throw notFound('Employee not found.');
  }
}

export async function listEmployees(query: ListEmployeesQuery, callerRole: RoleName) {
  const andFilters: Prisma.EmployeeMasterWhereInput[] = [];

  if (callerRole !== ROLES.SUPER_ADMIN) {
    andFilters.push(EXCLUDE_SUPER_ADMIN_EMPLOYEE);
  }

  if (query.unit_id !== undefined) andFilters.push({ unit_id: query.unit_id });
  if (query.designation_id !== undefined) andFilters.push({ designation_id: query.designation_id });
  if (query.activity_status !== undefined) {
    andFilters.push({ employee_activity_status: query.activity_status });
  }
  if (query.is_active !== undefined) andFilters.push({ is_active: query.is_active });

  if (query.search) {
    andFilters.push({
      OR: [
        { employee_code: { contains: query.search, mode: 'insensitive' } },
        { employee_name: { contains: query.search, mode: 'insensitive' } },
        { employee_email: { contains: query.search, mode: 'insensitive' } },
        { job_posting_location: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.EmployeeMasterWhereInput = andFilters.length > 0 ? { AND: andFilters } : {};

  const { page, pageSize, skip } = normalizePagination(query.page, query.pageSize);
  const [items, total] = await employeesRepository.findMany(where, skip, pageSize);

  return { items, total, page, pageSize };
}

export async function listEmployeeOptions(callerRole: RoleName, query?: ListEmployeeOptionsQuery) {
  const andFilters: Prisma.EmployeeMasterWhereInput[] = [
    { is_active: true },
    { employee_activity_status: 'ACTIVE' },
  ];

  if (callerRole !== ROLES.SUPER_ADMIN) {
    andFilters.push(EXCLUDE_SUPER_ADMIN_EMPLOYEE);
  }

  if (query?.project_incharge) {
    andFilters.push({
      OR: [
        {
          designation: {
            designation_name: {
              in: [...PROJECT_INCHARGE_DESIGNATION_NAMES],
              mode: 'insensitive',
            },
          },
        },
        { userAccount: { role: { role_name: ROLES.PROJECT_MANAGER } } },
      ],
    });
  }

  return prisma.employeeMaster.findMany({
    where: { AND: andFilters },
    select: {
      employee_id: true,
      employee_code: true,
      employee_name: true,
      designation: { select: { designation_name: true } },
    },
    orderBy: { employee_name: 'asc' },
  });
}

export async function getEmployeeById(
  employeeId: number,
  callerRole: RoleName,
  callerEmployeeId?: number,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);

  if (callerRole === ROLES.PROJECT_MANAGER && callerEmployeeId !== employeeId) {
    const sharedAllocation = await prisma.projectAllocation.findFirst({
      where: {
        employee_id: employeeId,
        is_active: true,
        project: {
          project_manager_id: callerEmployeeId,
          is_active: true,
        },
      },
      select: { allocation_id: true },
    });
    if (!sharedAllocation) {
      throw forbidden('You can only view employees allocated to your projects.');
    }
  }

  const employee = await employeesRepository.findDetailById(employeeId);

  if (!employee) {
    throw notFound( 'Employee not found.');
  }

  if (callerRole === ROLES.PROJECT_MANAGER) {
    const { aadhaar_number: _a, pan_number: _p, ...safeEmployee } = employee;
    return safeEmployee;
  }

  return employee;
}

async function resolveEducationFields(
  educationId: number | null | undefined,
  specialization: string | null | undefined,
  legacyHigherEducation: string | null | undefined,
  existingEducationId?: number | null,
) {
  const cleanSpec = specialization?.trim() || null;
  if (educationId) {
    const edu = await prisma.educationMaster.findUnique({ where: { education_id: educationId } });
    if (!edu || (!edu.is_active && existingEducationId !== educationId)) {
      throw badRequest('Selected education qualification is invalid or inactive.');
    }
    const isOther = edu.education_name.trim().toLowerCase() === 'other';
    const customEdu = legacyHigherEducation?.trim() || null;
    if (isOther && customEdu) {
      return {
        education_id: edu.education_id,
        education_specialization: cleanSpec,
        employee_higher_education: cleanSpec ? `${customEdu} (${cleanSpec})` : customEdu,
      };
    }
    return {
      education_id: edu.education_id,
      education_specialization: cleanSpec,
      employee_higher_education: cleanSpec ? `${edu.education_name} (${cleanSpec})` : edu.education_name,
    };
  }

  return {
    education_id: null,
    education_specialization: null,
    employee_higher_education: legacyHigherEducation?.trim() || null,
  };
}

async function generateNextEmployeeCode(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ next_val: bigint }>>`
    SELECT nextval('employee_code_seq') AS next_val
  `;
  const seq = Number(rows[0].next_val);
  return `EMP-${String(seq).padStart(4, '0')}`;
}

async function resolveGenderId(
  genderId: number | null | undefined,
  existingGenderId?: number | null,
): Promise<number | null> {
  if (genderId === undefined) return existingGenderId ?? null;
  if (genderId === null) return null;
  const g = await prisma.genderMaster.findUnique({ where: { gender_id: genderId } });
  if (!g || (!g.is_active && g.gender_id !== existingGenderId)) {
    throw badRequest('Selected gender is invalid or inactive.');
  }
  return g.gender_id;
}

async function resolveAddressFields(
  addressLine1?: string | null,
  addressLine2?: string | null,
  pincodeId?: number | null,
  districtId?: number | null,
  stateId?: number | null,
  fallbackAddress?: string | null,
) {
  const line1 = addressLine1?.trim() || null;
  const line2 = addressLine2?.trim() || null;

  let resolvedPincodeId: number | null = pincodeId ?? null;
  let resolvedDistrictId: number | null = districtId ?? null;
  let resolvedStateId: number | null = stateId ?? null;
  let pincodeText: string | null = null;
  let districtName: string | null = null;
  let stateName: string | null = null;

  if (resolvedPincodeId) {
    const pin = await prisma.pincodeMaster.findUnique({
      where: { pincode_id: resolvedPincodeId },
      include: {
        district: { select: { district_name: true } },
        state: { select: { state_name: true } },
      },
    });
    if (!pin || !pin.is_active) {
      throw badRequest('Selected PIN code is invalid or inactive.');
    }
    resolvedDistrictId = pin.district_id;
    resolvedStateId = pin.state_id;
    pincodeText = pin.pincode;
    districtName = pin.district.district_name;
    stateName = pin.state.state_name;
  } else {
    if (resolvedDistrictId) {
      const dist = await prisma.districtMaster.findUnique({
        where: { district_id: resolvedDistrictId },
        include: { state: { select: { state_name: true } } },
      });
      if (!dist || !dist.is_active) {
        throw badRequest('Selected district is invalid or inactive.');
      }
      if (resolvedStateId && resolvedStateId !== dist.state_id) {
        throw badRequest('Selected district does not belong to the selected state.');
      }
      resolvedStateId = dist.state_id;
      districtName = dist.district_name;
      stateName = dist.state.state_name;
    } else if (resolvedStateId) {
      const st = await prisma.stateMaster.findUnique({ where: { state_id: resolvedStateId } });
      if (!st || !st.is_active) {
        throw badRequest('Selected state is invalid or inactive.');
      }
      stateName = st.state_name;
    }
  }

  const parts = [line1, line2, districtName, stateName].filter(Boolean) as string[];
  let composed = parts.join(', ');
  if (pincodeText) {
    composed = composed ? `${composed} - ${pincodeText}` : pincodeText;
  }

  return {
    address_line_1: line1,
    address_line_2: line2,
    pincode_id: resolvedPincodeId,
    district_id: resolvedDistrictId,
    state_id: resolvedStateId,
    employee_address: composed || fallbackAddress?.trim() || null,
  };
}

export async function createEmployee(
  input: CreateEmployeeInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  validateDobAndDates(
    input.employee_dob,
    input.employee_joining_date,
    'ACTIVE',
    null,
    input.contract_end_date,
  );

  const [dupEmail, designation, unit, eduFields, resolvedGenderId, addrFields] = await Promise.all([
    prisma.employeeMaster.findFirst({ where: { employee_email: { equals: input.employee_email, mode: 'insensitive' } } }),
    prisma.designationMaster.findUnique({ where: { designation_id: input.designation_id } }),
    prisma.unitMaster.findUnique({ where: { unit_id: input.unit_id } }),
    resolveEducationFields(input.education_id, input.education_specialization, input.employee_higher_education),
    resolveGenderId(input.gender_id),
    resolveAddressFields(
      input.address_line_1,
      input.address_line_2,
      input.pincode_id,
      input.district_id,
      input.state_id,
      input.employee_address,
    ),
  ]);

  if (dupEmail) throw conflict( 'Employee email already exists.');
  if (!designation || !designation.is_active) throw badRequest( 'Selected designation is invalid or inactive.');
  if (callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(designation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }
  if (!unit || !unit.is_active) throw badRequest( 'Selected unit is invalid or inactive.');

  const jobPostingLocation =
    input.job_posting_location === undefined
      ? 'SRHU'
      : input.job_posting_location?.trim() || null;

  const MAX_CODE_RETRIES = 5;
  for (let attempt = 1; attempt <= MAX_CODE_RETRIES; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const generatedCode = await generateNextEmployeeCode(tx);
    const created = await tx.employeeMaster.create({
      data: {
        employee_code: generatedCode,
        employee_name: input.employee_name,
        employee_email: input.employee_email,
        education_id: eduFields.education_id,
        education_specialization: eduFields.education_specialization,
        employee_higher_education: eduFields.employee_higher_education,
        gender_id: resolvedGenderId,
        employee_address: addrFields.employee_address,
        address_line_1: addrFields.address_line_1,
        address_line_2: addrFields.address_line_2,
        pincode_id: addrFields.pincode_id,
        district_id: addrFields.district_id,
        state_id: addrFields.state_id,
        guardian_name: input.guardian_name?.trim() || null,
        guardian_relationship: input.guardian_relationship?.trim() || null,
        aadhaar_number: input.aadhaar_number || null,
        pan_number: input.pan_number || null,
        employee_telephone: input.employee_telephone || null,
        emergency_contact_number: input.emergency_contact_number || null,
        employee_dob: input.employee_dob ? toDateOnly(input.employee_dob) : null,
        job_posting_location: jobPostingLocation,
        designation_id: input.designation_id,
        designation_responsibility: input.designation_responsibility?.trim() || null,
        unit_id: input.unit_id,
        employment_type: input.employment_type ?? 'PROJECT_STAFF',
        employee_joining_date: toDateOnly(input.employee_joining_date),
        contract_end_date: input.contract_end_date ? toDateOnly(input.contract_end_date) : null,
        employee_activity_status: 'ACTIVE',
        exit_date: null,
        is_active: true,
        created_by: actorUserId,
        updated_by: actorUserId,
      },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: created.employee_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        employee_id: created.employee_id,
        employee_code: created.employee_code,
        employee_name: created.employee_name,
        employee_email: created.employee_email,
        education_id: created.education_id,
        education_specialization: created.education_specialization,
        employee_higher_education: created.employee_higher_education,
        guardian_name: created.guardian_name,
        guardian_relationship: created.guardian_relationship,
        job_posting_location: created.job_posting_location,
        designation_id: created.designation_id,
        designation_responsibility: created.designation_responsibility,
        unit_id: created.unit_id,
        employee_joining_date: created.employee_joining_date,
        contract_end_date: created.contract_end_date,
        employee_activity_status: created.employee_activity_status,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    const initialTransfer = await tx.employeeTransferHistory.create({
      data: {
        employee_id: created.employee_id,
        from_unit_id: null,
        to_unit_id: created.unit_id,
        from_designation_id: null,
        to_designation_id: created.designation_id,
        effective_date: created.employee_joining_date,
        transfer_reason: 'Initial onboarding',
        approved_by: actorUserId,
        created_by: actorUserId,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_transfer_history',
      recordId: initialTransfer.transfer_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: initialTransfer as unknown as Record<string, unknown>,
      changedBy: actorUserId,
      ipAddress,
    });

    const skillsInput = input.skills ?? [];
    const seenSkillIds = new Set<number>();
    for (const item of skillsInput) {
      if (seenSkillIds.has(item.skill_id)) {
        throw badRequest('Duplicate skills cannot be added for the same employee.');
      }
      seenSkillIds.add(item.skill_id);
      await upsertEmployeeSkillInTx(tx, created.employee_id, item, actorUserId, ipAddress);
    }

    const extraEdus = (input.additional_qualifications ?? []).filter(
      (q) => q.education_id || q.custom_name?.trim(),
    );
    if (extraEdus.length > 0) {
      await tx.employeeEducation.createMany({
        data: extraEdus.map((q) => ({
          employee_id: created.employee_id,
          education_id: q.education_id ?? null,
          specialization: q.specialization?.trim() || null,
          custom_name: q.custom_name?.trim() || null,
        })),
      });
    }

    return created;
      });
    } catch (err) {
      const isUniqueCodeCollision =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002' &&
        JSON.stringify(err.meta ?? {}).includes('employee_code');
      if (isUniqueCodeCollision && attempt < MAX_CODE_RETRIES) {
        continue;
      }
      throw err;
    }
  }
  throw conflict('Could not generate a unique employee code. Please try again.');
}

export async function updateEmployee(
  employeeId: number,
  input: UpdateEmployeeInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  validateDobAndDates(
    input.employee_dob,
    input.employee_joining_date,
    input.employee_activity_status,
    input.exit_date,
    input.contract_end_date,
  );

  const existing = await prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } });
  if (!existing) throw notFound('Employee not found.');

  const [dupEmail, designation, unit, eduFields, resolvedGenderId, addrFields] = await Promise.all([
    prisma.employeeMaster.findFirst({
      where: { employee_id: { not: employeeId }, employee_email: { equals: input.employee_email, mode: 'insensitive' } },
    }),
    prisma.designationMaster.findUnique({ where: { designation_id: input.designation_id } }),
    prisma.unitMaster.findUnique({ where: { unit_id: input.unit_id } }),
    resolveEducationFields(
      input.education_id,
      input.education_specialization,
      input.employee_higher_education,
      existing.education_id,
    ),
    resolveGenderId(input.gender_id, existing.gender_id),
    resolveAddressFields(
      input.address_line_1 !== undefined ? input.address_line_1 : existing.address_line_1,
      input.address_line_2 !== undefined ? input.address_line_2 : existing.address_line_2,
      input.pincode_id !== undefined ? input.pincode_id : existing.pincode_id,
      input.district_id !== undefined ? input.district_id : existing.district_id,
      input.state_id !== undefined ? input.state_id : existing.state_id,
      input.employee_address !== undefined ? input.employee_address : existing.employee_address,
    ),
  ]);

  if (dupEmail) throw conflict( 'Employee email already exists.');
  if (!designation || !designation.is_active) throw badRequest( 'Selected designation is invalid or inactive.');
  if (callerRole !== ROLES.SUPER_ADMIN && isReservedSysAdminDesignation(designation.designation_name)) {
    throw forbidden('You are not permitted to assign the System Administrator designation.');
  }
  if (!unit || !unit.is_active) throw badRequest( 'Selected unit is invalid or inactive.');

  const isExit = input.employee_activity_status === 'RESIGNED' || input.employee_activity_status === 'TERMINATED';

  return prisma.$transaction(async (tx) => {
    if (isExit) {
      await assertNoActiveManagedProjects(tx, employeeId);
    }

    const updated = await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: {
        employee_code: existing.employee_code,
        employee_name: input.employee_name,
        employee_email: input.employee_email,
        education_id: eduFields.education_id,
        education_specialization: eduFields.education_specialization,
        employee_higher_education: eduFields.employee_higher_education,
        gender_id: resolvedGenderId,
        employee_address: addrFields.employee_address,
        address_line_1: addrFields.address_line_1,
        address_line_2: addrFields.address_line_2,
        pincode_id: addrFields.pincode_id,
        district_id: addrFields.district_id,
        state_id: addrFields.state_id,
        guardian_name: input.guardian_name !== undefined ? input.guardian_name?.trim() || null : existing.guardian_name,
        guardian_relationship:
          input.guardian_relationship !== undefined
            ? input.guardian_relationship?.trim() || null
            : existing.guardian_relationship,
        aadhaar_number:
          input.aadhaar_number !== undefined
            ? input.aadhaar_number || null
            : existing.aadhaar_number,
        pan_number:
          input.pan_number !== undefined
            ? input.pan_number || null
            : existing.pan_number,
        employee_telephone: input.employee_telephone || null,
        emergency_contact_number:
          input.emergency_contact_number !== undefined
            ? input.emergency_contact_number || null
            : existing.emergency_contact_number,
        employee_dob: input.employee_dob ? toDateOnly(input.employee_dob) : null,
        job_posting_location:
          input.job_posting_location !== undefined
            ? input.job_posting_location?.trim() || null
            : existing.job_posting_location,
        designation_id: input.designation_id,
        designation_responsibility:
          input.designation_responsibility !== undefined
            ? input.designation_responsibility?.trim() || null
            : existing.designation_responsibility,
        unit_id: input.unit_id,
        employment_type: input.employment_type ?? existing.employment_type,
        employee_joining_date: toDateOnly(input.employee_joining_date),
        contract_end_date: input.contract_end_date ? toDateOnly(input.contract_end_date) : null,
        employee_activity_status: input.employee_activity_status,
        exit_date: isExit && input.exit_date ? toDateOnly(input.exit_date) : null,
        is_active: !isExit,
        updated_by: actorUserId,
      },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: isExit ? 'SOFT_DELETE' : 'UPDATE',
      oldValues: {
        employee_code: existing.employee_code,
        employee_name: existing.employee_name,
        employee_email: existing.employee_email,
        education_id: existing.education_id,
        education_specialization: existing.education_specialization,
        employee_higher_education: existing.employee_higher_education,
        guardian_name: existing.guardian_name,
        guardian_relationship: existing.guardian_relationship,
        job_posting_location: existing.job_posting_location,
        designation_id: existing.designation_id,
        designation_responsibility: existing.designation_responsibility,
        unit_id: existing.unit_id,
        employee_activity_status: existing.employee_activity_status,
        contract_end_date: existing.contract_end_date,
        exit_date: existing.exit_date,
        is_active: existing.is_active,
      },
      newValues: {
        employee_code: updated.employee_code,
        employee_name: updated.employee_name,
        employee_email: updated.employee_email,
        education_id: updated.education_id,
        education_specialization: updated.education_specialization,
        employee_higher_education: updated.employee_higher_education,
        guardian_name: updated.guardian_name,
        guardian_relationship: updated.guardian_relationship,
        job_posting_location: updated.job_posting_location,
        designation_id: updated.designation_id,
        designation_responsibility: updated.designation_responsibility,
        unit_id: updated.unit_id,
        employee_activity_status: updated.employee_activity_status,
        contract_end_date: updated.contract_end_date,
        exit_date: updated.exit_date,
        is_active: updated.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    if (input.additional_qualifications !== undefined) {
      await tx.employeeEducation.deleteMany({ where: { employee_id: employeeId } });
      const extraEdus = input.additional_qualifications.filter(
        (q) => q.education_id || q.custom_name?.trim(),
      );
      if (extraEdus.length > 0) {
        await tx.employeeEducation.createMany({
          data: extraEdus.map((q) => ({
            employee_id: employeeId,
            education_id: q.education_id ?? null,
            specialization: q.specialization?.trim() || null,
            custom_name: q.custom_name?.trim() || null,
          })),
        });
      }
    }

    if (isExit) {
      const linkedUser = await tx.userManager.findUnique({ where: { employee_id: employeeId } });
      if (linkedUser && linkedUser.is_active) {
        await tx.userManager.update({
          where: { user_id: linkedUser.user_id },
          data: { is_active: false, updated_by: actorUserId },
        });
        await writeAuditLog(tx, {
          tableName: 'user_manager',
          recordId: linkedUser.user_id,
          actionType: 'SOFT_DELETE',
          oldValues: { is_active: true },
          newValues: { is_active: false, reason: `Employee ${input.employee_activity_status}` },
          changedBy: actorUserId,
          ipAddress,
        });
      }
    }

    return updated;
  });
}

export async function toggleEmployeeActive(
  employeeId: number,
  isActive: boolean,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const existing = await prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } });
  if (!existing) throw notFound('Employee not found.');

  return prisma.$transaction(async (tx) => {
    if (!isActive) {
      await assertNoActiveManagedProjects(tx, employeeId);
    }

    const updated = await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: { is_active: isActive, updated_by: actorUserId },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: { is_active: existing.is_active },
      newValues: { is_active: updated.is_active },
      changedBy: actorUserId,
      ipAddress,
    });

    return updated;
  });
}

export async function processEmployeeExit(
  employeeId: number,
  input: ExitEmployeeInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const existing = await prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } });
  if (!existing) throw notFound( 'Employee not found.');

  const exitDate = toDateOnly(input.exit_date);
  if (exitDate < existing.employee_joining_date) {
    throw badRequest( 'Exit date cannot be before joining date.');
  }

  return prisma.$transaction(async (tx) => {
    await assertNoActiveManagedProjects(tx, employeeId);

    const updated = await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: {
        employee_activity_status: input.employee_activity_status,
        exit_date: exitDate,
        is_active: false,
        updated_by: actorUserId,
      },
      include: employeeInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: 'SOFT_DELETE',
      oldValues: {
        employee_activity_status: existing.employee_activity_status,
        contract_end_date: existing.contract_end_date,
        exit_date: existing.exit_date,
        is_active: existing.is_active,
      },
      newValues: {
        employee_activity_status: updated.employee_activity_status,
        contract_end_date: updated.contract_end_date,
        exit_date: updated.exit_date,
        is_active: updated.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    const linkedUser = await tx.userManager.findUnique({ where: { employee_id: employeeId } });
    if (linkedUser && linkedUser.is_active) {
      await tx.userManager.update({
        where: { user_id: linkedUser.user_id },
        data: { is_active: false, updated_by: actorUserId },
      });
      await writeAuditLog(tx, {
        tableName: 'user_manager',
        recordId: linkedUser.user_id,
        actionType: 'SOFT_DELETE',
        oldValues: { is_active: true },
        newValues: { is_active: false, reason: `Employee ${input.employee_activity_status}` },
        changedBy: actorUserId,
        ipAddress,
      });
    }

    return updated;
  });
}

async function upsertEmployeeSkillInTx(
  tx: Prisma.TransactionClient,
  employeeId: number,
  input: UpsertEmployeeSkillInput,
  actorUserId: number,
  ipAddress?: string,
) {
  const skill = await tx.skillMaster.findUnique({ where: { skill_id: input.skill_id } });
  if (!skill || !skill.is_active) throw badRequest('Selected skill is invalid or inactive.');

  const existing = await tx.employeeSkillBridgeTable.findUnique({
    where: { employee_id_skill_id: { employee_id: employeeId, skill_id: input.skill_id } },
  });

  const saved = await tx.employeeSkillBridgeTable.upsert({
    where: { employee_id_skill_id: { employee_id: employeeId, skill_id: input.skill_id } },
    update: {
      year_of_experience: input.year_of_experience,
      is_active: true,
      updated_by: actorUserId,
    },
    create: {
      employee_id: employeeId,
      skill_id: input.skill_id,
      year_of_experience: input.year_of_experience,
      is_active: true,
      updated_by: actorUserId,
    },
    include: { skill: { select: { skill_id: true, skill_name: true } } },
  });

  await writeAuditLog(tx, {
    tableName: 'employee_skill_bridge_table',
    recordId: employeeId,
    actionType: existing ? 'UPDATE' : 'INSERT',
    oldValues: existing
      ? {
          employee_id: existing.employee_id,
          skill_id: existing.skill_id,
          year_of_experience: existing.year_of_experience.toString(),
          is_active: existing.is_active,
        }
      : null,
    newValues: {
      employee_id: saved.employee_id,
      skill_id: saved.skill_id,
      year_of_experience: saved.year_of_experience.toString(),
      is_active: saved.is_active,
    },
    changedBy: actorUserId,
    ipAddress,
  });

  return saved;
}

export async function upsertEmployeeSkill(
  employeeId: number,
  input: UpsertEmployeeSkillInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const employee = await prisma.employeeMaster.findUnique({ where: { employee_id: employeeId } });
  if (!employee) throw notFound('Employee not found.');

  return prisma.$transaction((tx) =>
    upsertEmployeeSkillInTx(tx, employeeId, input, actorUserId, ipAddress),
  );
}

export async function toggleEmployeeSkillStatus(
  employeeId: number,
  skillId: number,
  isActive: boolean,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const existing = await prisma.employeeSkillBridgeTable.findUnique({
    where: { employee_id_skill_id: { employee_id: employeeId, skill_id: skillId } },
  });
  if (!existing) throw notFound( 'Employee skill mapping not found.');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.employeeSkillBridgeTable.update({
      where: { employee_id_skill_id: { employee_id: employeeId, skill_id: skillId } },
      data: { is_active: isActive, updated_by: actorUserId },
      include: { skill: { select: { skill_id: true, skill_name: true } } },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_skill_bridge_table',
      recordId: employeeId,
      actionType: isActive ? 'UPDATE' : 'SOFT_DELETE',
      oldValues: {
        employee_id: employeeId,
        skill_id: skillId,
        is_active: existing.is_active,
      },
      newValues: {
        employee_id: employeeId,
        skill_id: skillId,
        is_active: updated.is_active,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    return updated;
  });
}

export async function extendEmployeeContract(
  employeeId: number,
  input: ExtendContractInput,
  actorUserId: number,
  callerRole: RoleName,
  ipAddress?: string,
) {
  await assertEmployeeNotSuperAdminForHR(employeeId, callerRole);
  const employee = await prisma.employeeMaster.findUnique({
    where: { employee_id: employeeId },
  });

  if (!employee) throw notFound('Employee not found.');
  if (!employee.is_active || employee.employee_activity_status !== 'ACTIVE') {
    throw badRequest('Only active employees can have their contract extended.');
  }

  const newEndDate = toDateOnly(input.new_contract_end_date);
  if (newEndDate <= employee.employee_joining_date) {
    throw badRequest('New contract end date must be strictly after the joining date.');
  }
  if (employee.contract_end_date && newEndDate <= employee.contract_end_date) {
    throw badRequest('New contract end date must be strictly after the current contract end date.');
  }

  return prisma.$transaction(async (tx) => {
    const extension = await tx.employeeContractHistory.create({
      data: {
        employee_id: employeeId,
        previous_end_date: employee.contract_end_date,
        new_end_date: newEndDate,
        extension_months: input.extension_months ?? null,
        extension_reason: input.extension_reason || null,
        created_by: actorUserId,
      },
      include: {
        createdByUser: {
          select: {
            user_id: true,
            username: true,
            employee: { select: { employee_name: true } },
          },
        },
      },
    });

    await tx.employeeMaster.update({
      where: { employee_id: employeeId },
      data: {
        contract_end_date: newEndDate,
        updated_by: actorUserId,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'employee_contract_history',
      recordId: extension.extension_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        extension_id: extension.extension_id,
        employee_id: extension.employee_id,
        previous_end_date: extension.previous_end_date,
        new_end_date: extension.new_end_date,
        extension_months: extension.extension_months,
        extension_reason: extension.extension_reason,
      },
      changedBy: actorUserId,
      ipAddress,
    });

    await writeAuditLog(tx, {
      tableName: 'employee_master',
      recordId: employeeId,
      actionType: 'UPDATE',
      oldValues: { contract_end_date: employee.contract_end_date },
      newValues: { contract_end_date: newEndDate },
      changedBy: actorUserId,
      ipAddress,
    });

    return extension;
  });
}
