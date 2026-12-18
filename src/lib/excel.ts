import ExcelJS from 'exceljs';

export interface AttendanceExportRow {
  employeeCode: string;
  employeeName: string;
  projectRole: string;
  daysPresent: number;
  daysAbsent: number;
}

export interface AttendanceExportSheetData {
  projectCode: string;
  projectName: string;
  monthLabel: string;
  totalDaysInMonth: number;
  statusLabel: string;
  rows: AttendanceExportRow[];
}

function styleTableHeader(headerRow: ExcelJS.Row): void {
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' },
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });
}

export async function buildAttendanceWorkbookBuffer(
  data: AttendanceExportSheetData,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Project Manpower Management System';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Attendance', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const titleRow = sheet.addRow([
    `Project Attendance — ${data.projectCode} (${data.projectName})`,
  ]);
  titleRow.font = { bold: true, size: 13 };
  sheet.mergeCells('A1:F1');

  const metaRow = sheet.addRow([
    `Month: ${data.monthLabel}   |   Total Days: ${data.totalDaysInMonth}   |   Employees: ${data.rows.length}   |   Status: ${data.statusLabel}`,
  ]);
  metaRow.font = { size: 10, color: { argb: 'FF475569' } };
  sheet.mergeCells('A2:F2');

  sheet.addRow([]);

  const headers = [
    'Employee Code',
    'Employee Name',
    'Project Role',
    'Total Days',
    'Days Present',
    'Days Absent',
  ];

  styleTableHeader(sheet.addRow(headers));

  for (const row of data.rows) {
    const added = sheet.addRow([
      row.employeeCode,
      row.employeeName,
      row.projectRole,
      data.totalDaysInMonth,
      row.daysPresent,
      row.daysAbsent,
    ]);

    added.eachCell((cell, colNumber) => {
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber >= 4 ? 'right' : 'left',
      };
      if (colNumber >= 5) {
        cell.numFmt = '0.##';
      }
    });
  }

  const widths = [16, 28, 26, 14, 15, 15];
  widths.forEach((width, idx) => {
    sheet.getColumn(idx + 1).width = width;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export interface ConsolidatedAttendanceEntryRow extends AttendanceExportRow {
  projectCode: string;
  projectName: string;
  submissionStatus: string;
  postingLocation: string;
}

export interface ConsolidatedProjectCoverageRow {
  projectCode: string;
  projectName: string;
  activityStatus: string;
  projectIncharge: string;
  activeAllocationsInMonth: number;
  submissionStatus: string;
  entriesCount: number;
}

export interface ConsolidatedEmployeeRollupRow {
  employeeCode: string;
  employeeName: string;
  projectsCount: number;
  projectsList: string;
  totalDaysPresent: number;
  totalDaysAbsent: number;
  totalAccountedDays: number;
  flag: string;
}

export interface ConsolidatedAttendanceExportData {
  monthLabel: string;
  totalDaysInMonth: number;
  scopeLabel: string;
  entries: ConsolidatedAttendanceEntryRow[];
  projectCoverage: ConsolidatedProjectCoverageRow[];
  employeeRollup: ConsolidatedEmployeeRollupRow[];
}

export async function buildConsolidatedAttendanceWorkbookBuffer(
  data: ConsolidatedAttendanceExportData,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Project Manpower Management System';
  workbook.created = new Date();

  // Sheet 1: All (Project, Employee) attendance rows
  const entriesSheet = workbook.addWorksheet('All Entries', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  const s1Title = entriesSheet.addRow([
    `Consolidated Monthly Attendance — ${data.monthLabel}`,
  ]);
  s1Title.font = { bold: true, size: 13 };
  entriesSheet.mergeCells('A1:J1');

  const s1Meta = entriesSheet.addRow([
    `Scope: ${data.scopeLabel}   |   Total Days: ${data.totalDaysInMonth}   |   Total Entries: ${data.entries.length}   |   Unique Employees: ${data.employeeRollup.length}`,
  ]);
  s1Meta.font = { size: 10, color: { argb: 'FF475569' } };
  entriesSheet.mergeCells('A2:J2');
  entriesSheet.addRow([]);

  styleTableHeader(
    entriesSheet.addRow([
      'Project Code',
      'Project Name',
      'Sheet Status',
      'Employee Code',
      'Employee Name',
      'Project Role',
      'Posting Location',
      'Total Days',
      'Days Present',
      'Days Absent',
    ]),
  );

  for (const row of data.entries) {
    const added = entriesSheet.addRow([
      row.projectCode,
      row.projectName,
      row.submissionStatus,
      row.employeeCode,
      row.employeeName,
      row.projectRole,
      row.postingLocation,
      data.totalDaysInMonth,
      row.daysPresent,
      row.daysAbsent,
    ]);
    added.eachCell((cell, colNumber) => {
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber >= 8 ? 'right' : 'left',
      };
      if (colNumber >= 9) {
        cell.numFmt = '0.##';
      }
    });
  }

  [15, 30, 15, 15, 25, 24, 24, 14, 15, 15].forEach((w, idx) => {
    entriesSheet.getColumn(idx + 1).width = w;
  });

  // Sheet 2: Project Coverage summary
  const coverageSheet = workbook.addWorksheet('Project Coverage', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  const s2Title = coverageSheet.addRow([
    `Project Submission Coverage — ${data.monthLabel}`,
  ]);
  s2Title.font = { bold: true, size: 13 };
  coverageSheet.mergeCells('A1:G1');
  const s2Meta = coverageSheet.addRow([
    `Active projects overlapping ${data.monthLabel}: ${data.projectCoverage.length}`,
  ]);
  s2Meta.font = { size: 10, color: { argb: 'FF475569' } };
  coverageSheet.mergeCells('A2:G2');
  coverageSheet.addRow([]);

  styleTableHeader(
    coverageSheet.addRow([
      'Project Code',
      'Project Name',
      'Project Status',
      'Project Incharge',
      'Active Staff in Month',
      'Attendance Sheet Status',
      'Entries in Sheet',
    ]),
  );

  for (const proj of data.projectCoverage) {
    const added = coverageSheet.addRow([
      proj.projectCode,
      proj.projectName,
      proj.activityStatus,
      proj.projectIncharge,
      proj.activeAllocationsInMonth,
      proj.submissionStatus,
      proj.entriesCount,
    ]);
    added.eachCell((cell, colNumber) => {
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 5 || colNumber === 7 ? 'right' : 'left',
      };
    });
  }
  [16, 36, 15, 26, 20, 22, 16].forEach((w, idx) => {
    coverageSheet.getColumn(idx + 1).width = w;
  });

  // Sheet 3: Employee Rollup (highlights multi-project staff)
  const rollupSheet = workbook.addWorksheet('Employee Rollup', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  const s3Title = rollupSheet.addRow([
    `Employee Attendance Rollup — ${data.monthLabel}`,
  ]);
  s3Title.font = { bold: true, size: 13 };
  rollupSheet.mergeCells('A1:H1');
  const s3Meta = rollupSheet.addRow([
    'Aggregates accounted days per employee across included project sheets to prevent double-counting.',
  ]);
  s3Meta.font = { size: 10, color: { argb: 'FF475569' } };
  rollupSheet.mergeCells('A2:H2');
  rollupSheet.addRow([]);

  styleTableHeader(
    rollupSheet.addRow([
      'Employee Code',
      'Employee Name',
      'Sheets Count',
      'Projects',
      'Total Days Present',
      'Total Days Absent',
      'Total Accounted Days',
      'Review Flag',
    ]),
  );

  for (const emp of data.employeeRollup) {
    const added = rollupSheet.addRow([
      emp.employeeCode,
      emp.employeeName,
      emp.projectsCount,
      emp.projectsList,
      emp.totalDaysPresent,
      emp.totalDaysAbsent,
      emp.totalAccountedDays,
      emp.flag,
    ]);
    added.eachCell((cell, colNumber) => {
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 3 || (colNumber >= 5 && colNumber <= 7) ? 'right' : 'left',
      };
      if (colNumber >= 5 && colNumber <= 7) {
        cell.numFmt = '0.##';
      }
    });
  }
  [16, 26, 14, 34, 18, 18, 20, 22].forEach((w, idx) => {
    rollupSheet.getColumn(idx + 1).width = w;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
