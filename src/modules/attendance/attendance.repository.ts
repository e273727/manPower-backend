import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

const userSummarySelect = {
  user_id: true,
  username: true,
  employee: {
    select: {
      employee_id: true,
      employee_code: true,
      employee_name: true,
    },
  },
} satisfies Prisma.UserManagerSelect;

export const attendanceSubmissionListInclude = {
  project: {
    select: {
      project_id: true,
      project_code: true,
      project_name: true,
      project_manager_id: true,
      activity_status: true,
      is_active: true,
    },
  },
  submittedByUser: { select: userSummarySelect },
  verifiedByUser: { select: userSummarySelect },
  exportedByUser: { select: userSummarySelect },
  _count: {
    select: {
      entries: { where: { is_active: true } },
    },
  },
} satisfies Prisma.AttendanceSubmissionInclude;

export const attendanceSubmissionDetailInclude = {
  ...attendanceSubmissionListInclude,
  entries: {
    where: { is_active: true },
    include: {
      allocation: {
        select: {
          allocation_id: true,
          employee_id: true,
          project_role: true,
          remuneration: true,
          allocation_status: true,
          allocation_start_date: true,
          allocation_end_date: true,
          posting_location: true,
          employee: {
            select: {
              employee_id: true,
              employee_code: true,
              employee_name: true,
              employee_joining_date: true,
              designation: { select: { designation_name: true } },
            },
          },
        },
      },
    },
    orderBy: [
      { allocation: { employee: { employee_code: 'asc' } } },
      { entry_id: 'asc' },
    ],
  },
} satisfies Prisma.AttendanceSubmissionInclude;

export const attendanceRepository = {
  async findMany(where: Prisma.AttendanceSubmissionWhereInput, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      prisma.attendanceSubmission.findMany({
        where,
        include: attendanceSubmissionListInclude,
        orderBy: [{ attendance_month: 'desc' }, { submission_id: 'desc' }],
        skip,
        take,
      }),
      prisma.attendanceSubmission.count({ where }),
    ]);

    return [
      rows.map(({ _count, ...rest }) => ({
        ...rest,
        entries_count: _count.entries,
      })),
      total,
    ] as const;
  },

  findById(submissionId: number) {
    return prisma.attendanceSubmission.findUnique({
      where: { submission_id: submissionId },
      include: attendanceSubmissionDetailInclude,
    });
  },

  findByMonthForConsolidatedExport(monthStart: Date) {
    return prisma.attendanceSubmission.findMany({
      where: {
        attendance_month: monthStart,
        is_active: true,
        project: { is_active: true },
      },
      include: attendanceSubmissionDetailInclude,
      orderBy: [{ project: { project_code: 'asc' } }, { submission_id: 'asc' }],
    });
  },
};
