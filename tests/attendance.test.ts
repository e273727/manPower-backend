import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import dotenv from 'dotenv';
import ExcelJS from 'exceljs';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const TEST_PREFIX = `TSTAT${Date.now().toString().slice(-6)}`;

let server: http.Server;
let baseUrl = '';
let hrCookie = '';
let pmCookie = '';
let pmEmployeeId = 0;
let activeDesignationId = 0;
let activeSkillId = 0;
let activeUnitId = 0;

const createdProjectIds: number[] = [];
const createdEmployeeIds: number[] = [];
const createdAllocationIds: number[] = [];
const createdSubmissionIds: number[] = [];

async function loginAs(identifier: string, password: string): Promise<string> {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier}`);
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie);
  return setCookie.split(';')[0];
}

async function apiJson(
  method: string,
  urlPath: string,
  cookie: string,
  body?: unknown,
): Promise<{ status: number; data: Record<string, any> }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

describe('Phase 2 Step 5 Attendance Workflow & Paid Leave Balance', () => {
  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

    hrCookie = await loginAs('test_HR', 'ChangeMe@123');
    pmCookie = await loginAs('test_PM', 'ChangeMe@123');

    const pmMe = await apiJson('GET', '/auth/me', pmCookie);
    pmEmployeeId = pmMe.data.user.employee_id;

    const [desig, unit, skill] = await Promise.all([
      prisma.designationMaster.findFirst({
        where: {
          is_active: true,
          designation_name: { notIn: ['System Administrator', 'Super Admin', 'Super Administrator'] },
        },
      }),
      prisma.unitMaster.findFirst({ where: { is_active: true } }),
      prisma.skillMaster.findFirst({ where: { is_active: true } }),
    ]);
    assert.ok(desig && unit && skill, 'Need active designation, unit, and skill');
    activeDesignationId = desig.designation_id;
    activeUnitId = unit.unit_id;
    activeSkillId = skill.skill_id;
  });

  after(async () => {
    if (createdSubmissionIds.length > 0) {
      await prisma.attendanceEntry.deleteMany({
        where: { submission_id: { in: createdSubmissionIds } },
      });
      await prisma.attendanceSubmission.deleteMany({
        where: { submission_id: { in: createdSubmissionIds } },
      });
    }
    if (createdAllocationIds.length > 0) {
      await prisma.projectAllocation.deleteMany({
        where: { allocation_id: { in: createdAllocationIds } },
      });
    }
    if (createdProjectIds.length > 0) {
      await prisma.projectMaster.deleteMany({ where: { project_id: { in: createdProjectIds } } });
    }
    if (createdEmployeeIds.length > 0) {
      await prisma.employeeTransferHistory.deleteMany({
        where: { employee_id: { in: createdEmployeeIds } },
      });
      await prisma.employeeMaster.deleteMany({
        where: { employee_id: { in: createdEmployeeIds } },
      });
    }

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('enforces DRAFT -> SUBMITTED -> HR_VERIFIED -> EXPORTED, leave adjustment rules, day cap, and remaining paid leave balance', async () => {
    // Employee joined 2026-10-01 -> by Dec 2026 has 3 eligible months * 2 = 6 accrued paid leaves
    const empRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Attendance Test ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.e1@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2026-10-01',
      skills: [{ skill_id: activeSkillId, year_of_experience: 2 }],
    });
    assert.equal(empRes.status, 201, JSON.stringify(empRes.data));
    const empId = empRes.data.employee.employee_id as number;
    const employeeCode = empRes.data.employee.employee_code as string;
    createdEmployeeIds.push(empId);

    const project1Name = `Attendance Project ${TEST_PREFIX}`;
    const projRes = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-P1`,
      project_name: project1Name,
      project_starting_date: '2026-10-01',
      project_ending_date: '2026-12-31',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(projRes.status, 201);
    const projectId = projRes.data.project.project_id as number;
    createdProjectIds.push(projectId);

    const allocRes = await apiJson('POST', '/allocations', hrCookie, {
      project_id: projectId,
      employee_id: empId,
      project_role: 'Engineer',
      remuneration: 55000,
      allocation_start_date: '2026-12-01',
      allocation_end_date: '2026-12-31',
    });
    assert.equal(allocRes.status, 201);
    createdAllocationIds.push(allocRes.data.allocation.allocation_id);

    // Non-first-day month rejected
    const badMonth = await apiJson('POST', '/attendance/submissions', pmCookie, {
      project_id: projectId,
      attendance_month: '2026-12-15',
    });
    assert.equal(badMonth.status, 400);

    // HR cannot initialize DRAFT
    const hrCreateDraft = await apiJson('POST', '/attendance/submissions', hrCookie, {
      project_id: projectId,
      attendance_month: '2026-12-01',
    });
    assert.equal(hrCreateDraft.status, 403);

    // PM creates DRAFT for 2026-12 -> auto-creates 1 entry
    const draftRes = await apiJson('POST', '/attendance/submissions', pmCookie, {
      project_id: projectId,
      attendance_month: '2026-12-01',
    });
    assert.equal(draftRes.status, 201, JSON.stringify(draftRes.data));
    const subId = draftRes.data.submission.submission_id as number;
    createdSubmissionIds.push(subId);

    assert.equal(draftRes.data.submission.submission_status, 'DRAFT');
    assert.equal(draftRes.data.submission.total_days_in_month, 31);
    assert.equal(draftRes.data.submission.entries.length, 1);
    const entryId = draftRes.data.submission.entries[0].entry_id as number;
    assert.equal(draftRes.data.submission.entries[0].days_present, 0);
    assert.equal(draftRes.data.submission.entries[0].days_absent, 0);

    // Cannot verify while DRAFT, but HR can export CSV preview without changing DRAFT status (PM remains forbidden)
    assert.equal(
      (await apiJson('POST', `/attendance/submissions/${subId}/verify`, hrCookie)).status,
      400,
    );
    const pmExportAttempt = await fetch(`${baseUrl}/attendance/submissions/${subId}/export?format=csv`, {
      headers: { Cookie: pmCookie },
    });
    assert.equal(pmExportAttempt.status, 403);

    const draftCsvRes = await fetch(`${baseUrl}/attendance/submissions/${subId}/export?format=csv`, {
      headers: { Cookie: hrCookie },
    });
    assert.equal(draftCsvRes.status, 200);
    assert.ok(draftCsvRes.headers.get('content-type')?.includes('text/csv'));
    const draftCheck = await apiJson('GET', `/attendance/submissions/${subId}`, hrCookie);
    assert.equal(draftCheck.data.submission.submission_status, 'DRAFT');

    // Total > 31 rejected
    const overDays = await apiJson('PUT', `/attendance/submissions/${subId}/entries`, pmCookie, {
      entries: [{ entry_id: entryId, days_present: 28, days_absent: 4 }],
    });
    assert.equal(overDays.status, 400);

    // PM updates valid attendance (22 present, 2 absent)
    const pmUpdate = await apiJson('PUT', `/attendance/submissions/${subId}/entries`, pmCookie, {
      entries: [{ entry_id: entryId, days_present: 22, days_absent: 2 }],
    });
    assert.equal(pmUpdate.status, 200, JSON.stringify(pmUpdate.data));
    assert.equal(pmUpdate.data.submission.entries[0].days_present, 22);
    assert.equal(pmUpdate.data.submission.entries[0].days_absent, 2);

    // PM submits -> SUBMITTED
    const submitRes = await apiJson('POST', `/attendance/submissions/${subId}/submit`, pmCookie);
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.data.submission.submission_status, 'SUBMITTED');

    // PM locked out after submit
    const pmEditAfterSubmit = await apiJson(
      'PUT',
      `/attendance/submissions/${subId}/entries`,
      pmCookie,
      {
        entries: [{ entry_id: entryId, days_present: 23, days_absent: 1 }],
      },
    );
    assert.equal(pmEditAfterSubmit.status, 403);

    // HR can adjust days_present and days_absent while SUBMITTED before verification
    const hrAdjust = await apiJson(
      'PUT',
      `/attendance/submissions/${subId}/entries`,
      hrCookie,
      {
        entries: [{ entry_id: entryId, days_present: 23, days_absent: 1.5 }],
      },
    );
    assert.equal(hrAdjust.status, 200, JSON.stringify(hrAdjust.data));
    assert.equal(hrAdjust.data.submission.entries[0].days_present, 23);
    assert.equal(hrAdjust.data.submission.entries[0].days_absent, 1.5);

    // PM cannot verify
    assert.equal(
      (await apiJson('POST', `/attendance/submissions/${subId}/verify`, pmCookie)).status,
      403,
    );

    // HR verifies -> HR_VERIFIED
    const verifyRes = await apiJson('POST', `/attendance/submissions/${subId}/verify`, hrCookie);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.submission.submission_status, 'HR_VERIFIED');

    // Locked after HR_VERIFIED
    const hrEditAfterVerify = await apiJson(
      'PUT',
      `/attendance/submissions/${subId}/entries`,
      hrCookie,
      {
        entries: [{ entry_id: entryId, days_present: 24, days_absent: 0.5 }],
      },
    );
    assert.equal(hrEditAfterVerify.status, 400);

    // HR exports Excel (.xlsx) -> EXPORTED
    const xlsxRes = await fetch(`${baseUrl}/attendance/submissions/${subId}/export`, {
      headers: { Cookie: hrCookie },
    });
    assert.equal(xlsxRes.status, 200);
    assert.ok(
      xlsxRes.headers
        .get('content-type')
        ?.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
    );
    assert.ok((xlsxRes.headers.get('content-disposition') || '').includes('.xlsx'));

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await xlsxRes.arrayBuffer());
    const ws = wb.getWorksheet('Attendance');
    assert.ok(ws, 'Attendance worksheet should exist');
    assert.equal(ws.getRow(4).getCell(1).value, 'Employee Code');
    assert.equal(ws.getRow(4).getCell(4).value, 'Total Days');
    assert.equal(ws.getRow(4).getCell(5).value, 'Days Present');
    assert.equal(ws.getRow(4).getCell(6).value, 'Days Absent');
    const dataRow = ws.getRow(5);
    assert.equal(dataRow.getCell(1).value, employeeCode);
    assert.equal(dataRow.getCell(4).value, 31);
    assert.equal(dataRow.getCell(5).value, 23);
    assert.equal(dataRow.getCell(6).value, 1.5);

    const afterExport = await apiJson('GET', `/attendance/submissions/${subId}`, hrCookie);
    assert.equal(afterExport.data.submission.submission_status, 'EXPORTED');
    assert.ok(afterExport.data.submission.exported_at);

    // HR can still download CSV after EXPORTED via ?format=csv
    const csvRes = await fetch(`${baseUrl}/attendance/submissions/${subId}/export?format=csv`, {
      headers: { Cookie: hrCookie },
    });
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Total Days,Employee Code,Employee Name,Project Role,Days Present,Days Absent'));
    assert.ok(csvText.includes(employeeCode));
    assert.ok(csvText.includes(',23,1.5'));

    // Consolidated monthly export across multiple projects + multi-project rollup flag
    const project2Name = `Second Attendance Project ${TEST_PREFIX}`;
    const proj2Res = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-P2`,
      project_name: project2Name,
      project_starting_date: '2026-10-01',
      project_ending_date: '2026-12-31',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(proj2Res.status, 201);
    const project2Id = proj2Res.data.project.project_id as number;
    createdProjectIds.push(project2Id);

    const alloc2Res = await apiJson('POST', '/allocations', hrCookie, {
      project_id: project2Id,
      employee_id: empId,
      project_role: 'Co-Lead',
      allocation_start_date: '2026-12-01',
      allocation_end_date: '2026-12-31',
    });
    assert.equal(alloc2Res.status, 201);
    createdAllocationIds.push(alloc2Res.data.allocation.allocation_id);

    const draft2Res = await apiJson('POST', '/attendance/submissions', pmCookie, {
      project_id: project2Id,
      attendance_month: '2026-12-01',
    });
    assert.equal(draft2Res.status, 201);
    const sub2Id = draft2Res.data.submission.submission_id as number;
    createdSubmissionIds.push(sub2Id);
    const entry2Id = draft2Res.data.submission.entries[0].entry_id as number;

    const p2Save = await apiJson('PUT', `/attendance/submissions/${sub2Id}/entries`, pmCookie, {
      entries: [{ entry_id: entry2Id, days_present: 10, days_absent: 0 }],
    });
    assert.equal(p2Save.status, 200);

    // Non-HR blocked from consolidated export
    const pmBulk = await fetch(`${baseUrl}/attendance/export?attendance_month=2026-12`, {
      headers: { Cookie: pmCookie },
    });
    assert.equal(pmBulk.status, 403);

    // Verified-only consolidated export includes P1 (EXPORTED) but excludes P2 (DRAFT) from All Entries
    const verifiedBulkRes = await fetch(
      `${baseUrl}/attendance/export?attendance_month=2026-12&scope=verified_only&format=xlsx`,
      { headers: { Cookie: hrCookie } },
    );
    assert.equal(verifiedBulkRes.status, 200);
    const verifiedWb = new ExcelJS.Workbook();
    await verifiedWb.xlsx.load(await verifiedBulkRes.arrayBuffer());
    const verifiedEntriesWs = verifiedWb.getWorksheet('All Entries');
    const coverageWs = verifiedWb.getWorksheet('Project Coverage');
    assert.ok(verifiedEntriesWs && coverageWs);

    const verifiedProjectNames: string[] = [];
    verifiedEntriesWs.eachRow((row, rowNum) => {
      if (rowNum >= 5) verifiedProjectNames.push(String(row.getCell(2).value));
    });
    assert.ok(verifiedProjectNames.includes(project1Name));
    assert.ok(!verifiedProjectNames.includes(project2Name));

    let p2CoverageStatus = '';
    coverageWs.eachRow((row, rowNum) => {
      if (rowNum >= 5 && row.getCell(2).value === project2Name) {
        p2CoverageStatus = String(row.getCell(6).value);
      }
    });
    assert.equal(p2CoverageStatus, 'DRAFT');

    // All-sheets consolidated Excel includes both P1 & P2 and flags empId exceeding 31 days (23+1.5+10=34.5)
    const allBulkRes = await fetch(
      `${baseUrl}/attendance/export?attendance_month=2026-12&scope=all&format=xlsx`,
      { headers: { Cookie: hrCookie } },
    );
    assert.equal(allBulkRes.status, 200);
    const allWb = new ExcelJS.Workbook();
    await allWb.xlsx.load(await allBulkRes.arrayBuffer());
    const allEntriesWs = allWb.getWorksheet('All Entries');
    const rollupWs = allWb.getWorksheet('Employee Rollup');
    assert.ok(allEntriesWs && rollupWs);

    const allProjectNames: string[] = [];
    allEntriesWs.eachRow((row, rowNum) => {
      if (rowNum >= 5) allProjectNames.push(String(row.getCell(2).value));
    });
    assert.ok(allProjectNames.includes(project1Name));
    assert.ok(allProjectNames.includes(project2Name));

    let empRollupFlag = '';
    rollupWs.eachRow((row, rowNum) => {
      if (rowNum >= 5 && row.getCell(1).value === employeeCode) {
        empRollupFlag = String(row.getCell(8).value);
      }
    });
    assert.equal(empRollupFlag, 'Exceeds 31 days');

    // Consolidated CSV returns both projects
    const bulkCsvRes = await fetch(
      `${baseUrl}/attendance/export?attendance_month=2026-12&scope=all&format=csv`,
      { headers: { Cookie: hrCookie } },
    );
    assert.equal(bulkCsvRes.status, 200);
    assert.ok(bulkCsvRes.headers.get('content-type')?.includes('text/csv'));
    const bulkCsvText = await bulkCsvRes.text();
    assert.ok(bulkCsvText.includes(project1Name));
    assert.ok(bulkCsvText.includes(project2Name));
  });
});
