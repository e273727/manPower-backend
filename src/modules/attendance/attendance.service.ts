import { Prisma } from '@prisma/client';
import { ROLES } from '../../config/constants';
import { badRequest, conflict, forbidden, notFound } from '../../errors/httpErrors';
import { writeAuditLog } from '../../lib/audit';
import {
  buildAttendanceWorkbookBuffer,
  buildConsolidatedAttendanceWorkbookBuffer,
} from '../../lib/excel';
import { normalizePagination } from '../../lib/pagination';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../types/express';
import {
  attendanceRepository,
  attendanceSubmissionDetailInclude,
} from './attendance.repository';
import {
  ConsolidatedExportQuery,
  CreateAttendanceSubmissionInput,
  ExportAttendanceFormat,
  ListAttendanceSubmissionsQuery,
  UpdateAttendanceEntriesInput,
} from './attendance.schema';

function getMonthBounds(monthStartStr: string): {
  monthStart: Date;
  monthEnd: Date;
  yearStart: Date;
  year: number;
  month: number;
  daysInMonth: number;
} {
  const [yearStr, monthStr] = monthStartStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthEnd = new Date(Date.UTC(year, month - 1, daysInMonth));
  const yearStart = new Date(Date.UTC(year, 0, 1));
  return { monthStart, monthEnd, yearStart, year, month, daysInMonth };
}

type HydratableSubmission = NonNullable<Awaited<ReturnType<typeof attendanceRepository.findById>>>;

function computeHydratedEntries(entries: HydratableSubmission['entries']) {
  return entries.map((entry) => ({
    entry_id: entry.entry_id,
    submission_id: entry.submission_id,
    allocation_id: entry.allocation_id,
    days_present: Number(entry.days_present),
    days_absent: Number(entry.days_absent),
    project_role: entry.allocation.project_role,
    posting_location: entry.allocation.posting_location,
    allocation_status: entry.allocation.allocation_status,
    allocation_start_date: entry.allocation.allocation_start_date,
    allocation_end_date: entry.allocation.allocation_end_date,
    employee: entry.allocation.employee,
  }));
}

function stripSubmissionProjectCode<
  T extends { project: { project_code?: string } & Record<string, unknown> },
>(submission: T, roleName: AuthUser['role_name']) {
  if (roleName === ROLES.SUPER_ADMIN) {
    return submission;
  }
  const { project_code: _hidden, ...projectRest } = submission.project;
  return { ...submission, project: projectRest };
}

async function hydrateSubmission(submission: HydratableSubmission, roleName: AuthUser['role_name']) {
  const monthIso = submission.attendance_month.toISOString().slice(0, 10);
  const { daysInMonth } = getMonthBounds(monthIso);

  const { _count, entries, ...rest } = stripSubmissionProjectCode(submission, roleName);

  return {
    ...rest,
    entries_count: _count.entries,
    total_days_in_month: daysInMonth,
    entries: computeHydratedEntries(entries),
  };
}

export async function listAttendanceSubmissions(
  query: ListAttendanceSubmissionsQuery,
  user: AuthUser,
) {
  const where: Prisma.AttendanceSubmissionWhereInput = {};

  if (user.role_name === ROLES.PROJECT_MANAGER) {
    where.project = { project_manager_id: user.employee_id };
  }

  if (query.project_id !== undefined) where.project_id = query.project_id;
  if (query.attendance_month !== undefined) {
    where.attendance_month = getMonthBounds(query.attendance_month).monthStart;
  }
  if (query.submission_status !== undefined) where.submission_status = query.submission_status;
  if (query.is_active !== undefined) where.is_active = query.is_active;

  const { page, pageSize, skip } = normalizePagination(query.page, query.pageSize);
  const [items, total] = await attendanceRepository.findMany(where, skip, pageSize);

  return {
    items: items.map((item) => stripSubmissionProjectCode(item, user.role_name)),
    total,
    page,
    pageSize,
  };
}

export async function getAttendanceSubmissionById(submissionId: number, user: AuthUser) {
  const submission = await attendanceRepository.findById(submissionId);
  if (!submission) throw notFound('Attendance submission not found.');

  if (
    user.role_name === ROLES.PROJECT_MANAGER &&
    submission.project.project_manager_id !== user.employee_id
  ) {
    throw forbidden('You can only view attendance for projects assigned to you.');
  }

  return hydrateSubmission(submission, user.role_name);
}

export async function createAttendanceSubmission(
  input: CreateAttendanceSubmissionInput,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== ROLES.PROJECT_MANAGER) {
    throw forbidden('Only the Project Incharge can create draft attendance submissions.');
  }

  const { monthStart, monthEnd } = getMonthBounds(input.attendance_month);

  const [project, existing] = await Promise.all([
    prisma.projectMaster.findUnique({ where: { project_id: input.project_id } }),
    prisma.attendanceSubmission.findUnique({
      where: {
        project_id_attendance_month: {
          project_id: input.project_id,
          attendance_month: monthStart,
        },
      },
    }),
  ]);

  if (!project || !project.is_active) {
    throw badRequest('Selected project must exist and be active.');
  }

  if (project.project_manager_id !== user.employee_id) {
    throw forbidden('You can only create attendance submissions for projects assigned to you.');
  }

  if (existing) {
    throw conflict('Attendance submission already exists for this project and month.');
  }

  const qualifyingAllocations = await prisma.projectAllocation.findMany({
    where: {
      project_id: input.project_id,
      is_active: true,
      allocation_start_date: { lte: monthEnd },
      OR: [{ allocation_end_date: null }, { allocation_end_date: { gte: monthStart } }],
    },
    orderBy: { allocation_id: 'asc' },
  });

  const createdId = await prisma.$transaction(async (tx) => {
    const submission = await tx.attendanceSubmission.create({
      data: {
        project_id: input.project_id,
        attendance_month: monthStart,
        submission_status: 'DRAFT',
        is_active: true,
        updated_by: user.user_id,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'attendance_submission',
      recordId: submission.submission_id,
      actionType: 'INSERT',
      oldValues: null,
      newValues: {
        submission_id: submission.submission_id,
        project_id: submission.project_id,
        attendance_month: submission.attendance_month,
        submission_status: submission.submission_status,
      },
      changedBy: user.user_id,
      ipAddress,
    });

    for (const alloc of qualifyingAllocations) {
      const entry = await tx.attendanceEntry.create({
        data: {
          submission_id: submission.submission_id,
          allocation_id: alloc.allocation_id,
          days_present: 0,
          days_leave: 0,
          days_absent: 0,
          is_active: true,
          updated_by: user.user_id,
        },
      });

      await writeAuditLog(tx, {
        tableName: 'attendance_entry',
        recordId: entry.entry_id,
        actionType: 'INSERT',
        oldValues: null,
        newValues: {
          entry_id: entry.entry_id,
          submission_id: entry.submission_id,
          allocation_id: entry.allocation_id,
          days_present: '0',
          days_leave: '0',
          days_absent: '0',
        },
        changedBy: user.user_id,
        ipAddress,
      });
    }

    return submission.submission_id;
  });

  const hydrated = await attendanceRepository.findById(createdId);
  return hydrateSubmission(hydrated!, user.role_name);
}

export async function syncDraftAttendanceEntries(
  submissionId: number,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await attendanceRepository.findById(submissionId);
  if (!existing) throw notFound('Attendance submission not found.');

  if (
    user.role_name !== ROLES.PROJECT_MANAGER ||
    existing.project.project_manager_id !== user.employee_id
  ) {
    throw forbidden('Only the assigned Project Incharge can sync draft attendance entries.');
  }

  if (existing.submission_status !== 'DRAFT') {
    throw badRequest('Entries can only be synced while the submission is in DRAFT status.');
  }

  const monthIso = existing.attendance_month.toISOString().slice(0, 10);
  const { monthStart, monthEnd } = getMonthBounds(monthIso);
  const existingAllocIds = new Set(existing.entries.map((e) => e.allocation_id));

  const qualifyingAllocations = await prisma.projectAllocation.findMany({
    where: {
      project_id: existing.project_id,
      is_active: true,
      allocation_start_date: { lte: monthEnd },
      OR: [{ allocation_end_date: null }, { allocation_end_date: { gte: monthStart } }],
    },
    orderBy: { allocation_id: 'asc' },
  });

  const missing = qualifyingAllocations.filter((a) => !existingAllocIds.has(a.allocation_id));
  if (missing.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const alloc of missing) {
        const entry = await tx.attendanceEntry.create({
          data: {
            submission_id: submissionId,
            allocation_id: alloc.allocation_id,
            days_present: 0,
            days_leave: 0,
            days_absent: 0,
            is_active: true,
            updated_by: user.user_id,
          },
        });

        await writeAuditLog(tx, {
          tableName: 'attendance_entry',
          recordId: entry.entry_id,
          actionType: 'INSERT',
          oldValues: null,
          newValues: {
            entry_id: entry.entry_id,
            submission_id: entry.submission_id,
            allocation_id: entry.allocation_id,
          },
          changedBy: user.user_id,
          ipAddress,
        });
      }
    });
  }

  const refreshed = await attendanceRepository.findById(submissionId);
  return hydrateSubmission(refreshed!, user.role_name);
}

export async function updateAttendanceEntries(
  submissionId: number,
  input: UpdateAttendanceEntriesInput,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await attendanceRepository.findById(submissionId);
  if (!existing) throw notFound('Attendance submission not found.');
  if (!existing.is_active) throw badRequest('Archived attendance submissions cannot be edited.');

  const status = existing.submission_status;
  if (status === 'HR_VERIFIED' || status === 'EXPORTED') {
    throw badRequest('Attendance entries are locked after HR verification.');
  }

  if (status === 'DRAFT') {
    if (
      user.role_name !== ROLES.PROJECT_MANAGER ||
      existing.project.project_manager_id !== user.employee_id
    ) {
      throw forbidden('Only the assigned Project Incharge can update draft attendance.');
    }
  } else if (status === 'SUBMITTED') {
    if (user.role_name !== ROLES.HR_MANAGER) {
      throw forbidden('Only HR Manager can update submitted attendance before verification.');
    }
  }

  const monthIso = existing.attendance_month.toISOString().slice(0, 10);
  const { daysInMonth } = getMonthBounds(monthIso);

  const entryMap = new Map(existing.entries.map((e) => [e.entry_id, e]));

  for (const item of input.entries) {
    const current = entryMap.get(item.entry_id);
    if (!current) {
      throw badRequest(`Attendance entry ${item.entry_id} does not belong to this submission.`);
    }

    const totalDays = Number(item.days_present) + Number(item.days_absent);
    if (totalDays > daysInMonth) {
      throw badRequest(
        `Total accounted days (${totalDays}) for ${current.allocation.employee.employee_name} cannot exceed ${daysInMonth} days in this month.`,
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const item of input.entries) {
      const current = entryMap.get(item.entry_id)!;

      const updated = await tx.attendanceEntry.update({
        where: { entry_id: item.entry_id },
        data: {
          days_present: item.days_present,
          days_leave: 0,
          days_absent: item.days_absent,
          remarks: null,
          updated_by: user.user_id,
        },
      });

      await writeAuditLog(tx, {
        tableName: 'attendance_entry',
        recordId: updated.entry_id,
        actionType: 'UPDATE',
        oldValues: {
          days_present: current.days_present.toString(),
          days_absent: current.days_absent.toString(),
        },
        newValues: {
          days_present: updated.days_present.toString(),
          days_absent: updated.days_absent.toString(),
        },
        changedBy: user.user_id,
        ipAddress,
      });
    }
  });

  const refreshed = await attendanceRepository.findById(submissionId);
  return hydrateSubmission(refreshed!, user.role_name);
}

export async function submitAttendanceSubmission(
  submissionId: number,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await attendanceRepository.findById(submissionId);
  if (!existing) throw notFound('Attendance submission not found.');

  if (
    user.role_name !== ROLES.PROJECT_MANAGER ||
    existing.project.project_manager_id !== user.employee_id
  ) {
    throw forbidden('Only the assigned Project Incharge can submit attendance.');
  }

  if (existing.submission_status !== 'DRAFT') {
    throw badRequest('Only DRAFT attendance submissions can be submitted.');
  }

  if (existing.entries.length === 0) {
    throw badRequest('Cannot submit attendance with no employee allocations in this month.');
  }

  const submittedAt = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.attendanceSubmission.update({
      where: { submission_id: submissionId },
      data: {
        submission_status: 'SUBMITTED',
        submitted_by: user.user_id,
        submitted_at: submittedAt,
        updated_by: user.user_id,
      },
      include: attendanceSubmissionDetailInclude,
    });

    await writeAuditLog(tx, {
      tableName: 'attendance_submission',
      recordId: submissionId,
      actionType: 'UPDATE',
      oldValues: { submission_status: existing.submission_status },
      newValues: {
        submission_status: updated.submission_status,
        submitted_by: updated.submitted_by,
        submitted_at: updated.submitted_at,
      },
      changedBy: user.user_id,
      ipAddress,
    });
  });

  const refreshed = await attendanceRepository.findById(submissionId);
  return hydrateSubmission(refreshed!, user.role_name);
}

export async function deleteDraftAttendanceSubmission(
  submissionId: number,
  user: AuthUser,
  ipAddress?: string,
) {
  const existing = await attendanceRepository.findById(submissionId);
  if (!existing) throw notFound('Attendance submission not found.');

  if (
    user.role_name !== ROLES.PROJECT_MANAGER ||
    existing.project.project_manager_id !== user.employee_id
  ) {
    throw forbidden('Only the assigned Project Incharge can delete draft attendance.');
  }

  if (existing.submission_status !== 'DRAFT') {
    throw badRequest('Only DRAFT attendance submissions can be deleted.');
  }

  await prisma.$transaction(async (tx) => {
    await writeAuditLog(tx, {
      tableName: 'attendance_submission',
      recordId: submissionId,
      actionType: 'DELETE',
      oldValues: {
        submission_id: existing.submission_id,
        project_id: existing.project_id,
        attendance_month: existing.attendance_month.toISOString().slice(0, 10),
        submission_status: existing.submission_status,
        entries_count: existing.entries.length,
      },
      newValues: null,
      changedBy: user.user_id,
      ipAddress,
    });

    await tx.attendanceEntry.deleteMany({
      where: { submission_id: submissionId },
    });

    await tx.attendanceSubmission.delete({
      where: { submission_id: submissionId },
    });
  });

  return { deleted: true, submission_id: submissionId };
}

export async function verifyAttendanceSubmission(
  submissionId: number,
  user: AuthUser,
  ipAddress?: string,
) {
  if (user.role_name !== ROLES.HR_MANAGER) {
    throw forbidden('Only HR Manager can verify submitted attendance.');
  }

  const existing = await attendanceRepository.findById(submissionId);
  if (!existing) throw notFound('Attendance submission not found.');

  if (existing.submission_status !== 'SUBMITTED') {
    throw badRequest('Attendance must be in SUBMITTED status before HR verification.');
  }

  const verifiedAt = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.attendanceSubmission.update({
      where: { submission_id: submissionId },
      data: {
        submission_status: 'HR_VERIFIED',
        verified_by: user.user_id,
        verified_at: verifiedAt,
        updated_by: user.user_id,
      },
    });

    await writeAuditLog(tx, {
      tableName: 'attendance_submission',
      recordId: submissionId,
      actionType: 'UPDATE',
      oldValues: { submission_status: existing.submission_status },
      newValues: {
        submission_status: updated.submission_status,
        verified_by: updated.verified_by,
        verified_at: updated.verified_at,
      },
      changedBy: user.user_id,
      ipAddress,
    });
  });

  const refreshed = await attendanceRepository.findById(submissionId);
  return hydrateSubmission(refreshed!, user.role_name);
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportAttendanceSubmission(
  submissionId: number,
  user: AuthUser,
  ipAddress?: string,
  format: ExportAttendanceFormat = 'xlsx',
): Promise<{ filename: string; contentType: string; body: Buffer }> {
  if (user.role_name !== ROLES.HR_MANAGER) {
    throw forbidden('Only HR Manager can export attendance for Finance.');
  }

  const existing = await attendanceRepository.findById(submissionId);
  if (!existing) throw notFound('Attendance submission not found.');

  const hydrated = await hydrateSubmission(existing, ROLES.SUPER_ADMIN);
  let effectiveStatus = existing.submission_status;

  if (existing.submission_status === 'HR_VERIFIED') {
    const exportedAt = new Date();
    await prisma.$transaction(async (tx) => {
      const updated = await tx.attendanceSubmission.update({
        where: { submission_id: submissionId },
        data: {
          submission_status: 'EXPORTED',
          exported_by: user.user_id,
          exported_at: exportedAt,
          updated_by: user.user_id,
        },
      });

      await writeAuditLog(tx, {
        tableName: 'attendance_submission',
        recordId: submissionId,
        actionType: 'UPDATE',
        oldValues: { submission_status: existing.submission_status },
        newValues: {
          submission_status: updated.submission_status,
          exported_by: updated.exported_by,
          exported_at: updated.exported_at,
        },
        changedBy: user.user_id,
        ipAddress,
      });
    });
    effectiveStatus = 'EXPORTED';
  }

  const monthLabel = existing.attendance_month.toISOString().slice(0, 7);
  const safeProjectSlug = existing.project.project_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || `project-${existing.project_id}`;

  if (format === 'csv') {
    const headers = [
      'Project Code',
      'Project Name',
      'Attendance Month',
      'Total Days',
      'Employee Code',
      'Employee Name',
      'Project Role',
      'Days Present',
      'Days Absent',
    ];

    const rows = hydrated.entries.map((e) => [
      existing.project.project_code,
      existing.project.project_name,
      monthLabel,
      hydrated.total_days_in_month,
      e.employee.employee_code,
      e.employee.employee_name,
      e.project_role,
      e.days_present,
      e.days_absent,
    ]);

    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ];

    return {
      filename: `attendance-${safeProjectSlug}-${monthLabel}.csv`,
      contentType: 'text/csv; charset=utf-8',
      body: Buffer.from(`\uFEFF${csvLines.join('\r\n')}`, 'utf8'),
    };
  }

  const body = await buildAttendanceWorkbookBuffer({
    projectCode: existing.project.project_code,
    projectName: existing.project.project_name,
    monthLabel,
    totalDaysInMonth: hydrated.total_days_in_month,
    statusLabel: effectiveStatus,
    rows: hydrated.entries.map((e) => ({
      employeeCode: e.employee.employee_code,
      employeeName: e.employee.employee_name,
      projectRole: e.project_role,
      daysPresent: e.days_present,
      daysAbsent: e.days_absent,
    })),
  });

  return {
    filename: `attendance-${safeProjectSlug}-${monthLabel}.xlsx`,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    body,
  };
}

export async function exportConsolidatedAttendance(
  query: ConsolidatedExportQuery,
  user: AuthUser,
): Promise<{ filename: string; contentType: string; body: Buffer }> {
  if (user.role_name !== ROLES.HR_MANAGER) {
    throw forbidden('Only HR Manager can export consolidated attendance.');
  }

  const { monthStart, monthEnd, daysInMonth } = getMonthBounds(query.attendance_month);
  const monthLabel = query.attendance_month.slice(0, 7);

  const [submissions, overlappingProjects] = await Promise.all([
    attendanceRepository.findByMonthForConsolidatedExport(monthStart),
    prisma.projectMaster.findMany({
      where: {
        is_active: true,
        activity_status: { not: 'CANCELLED' },
        project_starting_date: { lte: monthEnd },
        OR: [{ project_ending_date: null }, { project_ending_date: { gte: monthStart } }],
      },
      include: {
        projectManager: { select: { employee_name: true } },
        allocations: {
          where: {
            is_active: true,
            allocation_start_date: { lte: monthEnd },
            OR: [{ allocation_end_date: null }, { allocation_end_date: { gte: monthStart } }],
          },
          select: { allocation_id: true },
        },
      },
      orderBy: { project_code: 'asc' },
    }),
  ]);

  const submissionByProject = new Map(submissions.map((s) => [s.project_id, s]));

  const includedSubmissions =
    query.scope === 'verified_only'
      ? submissions.filter(
          (s) => s.submission_status === 'HR_VERIFIED' || s.submission_status === 'EXPORTED',
        )
      : submissions;

  if (includedSubmissions.length === 0) {
    throw badRequest(
      query.scope === 'verified_only'
        ? `No HR-verified or exported attendance sheets found for ${monthLabel}.`
        : `No attendance sheets have been initialized for ${monthLabel}.`,
    );
  }

  const consolidatedEntries = includedSubmissions.flatMap((sub) => {
    const hydrated = computeHydratedEntries(sub.entries);
    return hydrated.map((e) => ({
      projectCode: sub.project.project_code,
      projectName: sub.project.project_name,
      submissionStatus: sub.submission_status,
      employeeCode: e.employee.employee_code,
      employeeName: e.employee.employee_name,
      projectRole: e.project_role,
      postingLocation: e.posting_location ?? '',
      daysPresent: e.days_present,
      daysAbsent: e.days_absent,
    }));
  });

  if (consolidatedEntries.length === 0) {
    throw badRequest(`No employee attendance entries found in ${monthLabel} for the selected scope.`);
  }

  if (query.format === 'csv') {
    const headers = [
      'Project Code',
      'Project Name',
      'Sheet Status',
      'Attendance Month',
      'Total Days',
      'Employee Code',
      'Employee Name',
      'Project Role',
      'Posting Location',
      'Days Present',
      'Days Absent',
    ];

    const rows = consolidatedEntries.map((e) => [
      e.projectCode,
      e.projectName,
      e.submissionStatus,
      monthLabel,
      daysInMonth,
      e.employeeCode,
      e.employeeName,
      e.projectRole,
      e.postingLocation,
      e.daysPresent,
      e.daysAbsent,
    ]);

    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ];

    return {
      filename: `attendance-all-projects-${monthLabel}.csv`,
      contentType: 'text/csv; charset=utf-8',
      body: Buffer.from(`\uFEFF${csvLines.join('\r\n')}`, 'utf8'),
    };
  }

  const projectCoverage = overlappingProjects.map((proj) => {
    const sub = submissionByProject.get(proj.project_id);
    return {
      projectCode: proj.project_code,
      projectName: proj.project_name,
      activityStatus: proj.activity_status,
      projectIncharge: proj.projectManager.employee_name,
      activeAllocationsInMonth: proj.allocations.length,
      submissionStatus: sub ? sub.submission_status : 'MISSING',
      entriesCount: sub ? sub._count.entries : 0,
    };
  });

  const rollupMap = new Map<
    string,
    {
      employeeCode: string;
      employeeName: string;
      projects: Set<string>;
      totalDaysPresent: number;
      totalDaysAbsent: number;
    }
  >();

  for (const entry of consolidatedEntries) {
    const existing = rollupMap.get(entry.employeeCode);
    if (!existing) {
      rollupMap.set(entry.employeeCode, {
        employeeCode: entry.employeeCode,
        employeeName: entry.employeeName,
        projects: new Set([entry.projectCode]),
        totalDaysPresent: entry.daysPresent,
        totalDaysAbsent: entry.daysAbsent,
      });
    } else {
      existing.projects.add(entry.projectCode);
      existing.totalDaysPresent += entry.daysPresent;
      existing.totalDaysAbsent += entry.daysAbsent;
    }
  }

  const employeeRollup = Array.from(rollupMap.values())
    .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode))
    .map((emp) => {
      const present = Number(emp.totalDaysPresent.toFixed(1));
      const absent = Number(emp.totalDaysAbsent.toFixed(1));
      const accounted = Number((present + absent).toFixed(1));
      const projectsCount = emp.projects.size;
      const flag =
        accounted > daysInMonth
          ? `Exceeds ${daysInMonth} days`
          : projectsCount > 1
            ? 'Multi-project'
            : 'OK';

      return {
        employeeCode: emp.employeeCode,
        employeeName: emp.employeeName,
        projectsCount,
        projectsList: Array.from(emp.projects).join(', '),
        totalDaysPresent: present,
        totalDaysAbsent: absent,
        totalAccountedDays: accounted,
        flag,
      };
    });

  const body = await buildConsolidatedAttendanceWorkbookBuffer({
    monthLabel,
    totalDaysInMonth: daysInMonth,
    scopeLabel:
      query.scope === 'verified_only'
        ? 'Verified & Exported sheets only'
        : 'All initialized sheets (includes Draft & Submitted)',
    entries: consolidatedEntries,
    projectCoverage,
    employeeRollup,
  });

  return {
    filename: `attendance-all-projects-${monthLabel}.xlsx`,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    body,
  };
}
