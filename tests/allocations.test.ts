import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const TEST_PREFIX = `TSTAL${Date.now().toString().slice(-6)}`;

let server: http.Server;
let baseUrl = '';
let hrCookie = '';
let pmCookie = '';
let pmEmployeeId = 0;
let activeDesignationId = 0;
let skillOneId = 0;
let skillTwoId = 0;
let activeUnitId = 0;

const createdProjectIds: number[] = [];
const createdEmployeeIds: number[] = [];
const createdAllocationIds: number[] = [];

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

describe('Phase 2 Step 4 Allocations & Skill Filtering', () => {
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

    const [desig, unit, skills] = await Promise.all([
      prisma.designationMaster.findFirst({
        where: {
          is_active: true,
          designation_name: { notIn: ['System Administrator', 'Super Admin', 'Super Administrator'] },
        },
      }),
      prisma.unitMaster.findFirst({ where: { is_active: true } }),
      prisma.skillMaster.findMany({ where: { is_active: true }, take: 2, orderBy: { skill_id: 'asc' } }),
    ]);
    assert.ok(desig && unit && skills.length >= 2, 'Need active designation, unit, and 2 skills');
    activeDesignationId = desig.designation_id;
    activeUnitId = unit.unit_id;
    skillOneId = skills[0].skill_id;
    skillTwoId = skills[1].skill_id;
  });

  after(async () => {
    if (createdAllocationIds.length > 0) {
      await prisma.projectAllocation.deleteMany({
        where: { allocation_id: { in: createdAllocationIds } },
      });
    }
    if (createdProjectIds.length > 0) {
      await prisma.projectAllocation.deleteMany({
        where: { project_id: { in: createdProjectIds } },
      });
      await prisma.projectMaster.deleteMany({ where: { project_id: { in: createdProjectIds } } });
    }
    if (createdEmployeeIds.length > 0) {
      await prisma.employeeContractHistory.deleteMany({
        where: { employee_id: { in: createdEmployeeIds } },
      });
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

  it('filters eligible employees by skill, enforces role checks and same-project overlap 409, and supports concurrent project allocations', async () => {
    // 1. Create 2 test employees with different skills
    const empARes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Skill One Dev ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.e1@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-01-01',
    });
    assert.equal(empARes.status, 201, JSON.stringify(empARes.data));
    const empAId = empARes.data.employee.employee_id as number;
    createdEmployeeIds.push(empAId);

    const empBRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Skill Two Dev ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.e2@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-01-01',
    });
    assert.equal(empBRes.status, 201, JSON.stringify(empBRes.data));
    const empBId = empBRes.data.employee.employee_id as number;
    createdEmployeeIds.push(empBId);

    await apiJson('POST', `/employees/${empAId}/skills`, hrCookie, {
      skill_id: skillOneId,
      year_of_experience: 4,
    });
    await apiJson('POST', `/employees/${empBId}/skills`, hrCookie, {
      skill_id: skillTwoId,
      year_of_experience: 3,
    });

    // 2. HR creates 2 projects directly without requisitions
    const p1Res = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-P1`,
      project_name: `Alloc Project 1 ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(p1Res.status, 201);
    const p1Id = p1Res.data.project.project_id as number;
    createdProjectIds.push(p1Id);

    const p2Res = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-P2`,
      project_name: `Alloc Project 2 ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(p2Res.status, 201);
    const p2Id = p2Res.data.project.project_id as number;
    createdProjectIds.push(p2Id);

    // 3. Eligible employees filtered by skillOneId includes empAId, excludes empBId
    const eligibleRes = await apiJson(
      'GET',
      `/allocations/eligible-employees?skill_id=${skillOneId}&only_matching=true`,
      hrCookie,
    );
    assert.equal(eligibleRes.status, 200);
    const eligibleIds = eligibleRes.data.items.map((e: any) => e.employee_id);
    assert.ok(eligibleIds.includes(empAId));
    assert.ok(!eligibleIds.includes(empBId));
    const eligibleA = eligibleRes.data.items.find((e: any) => e.employee_id === empAId);
    assert.ok(eligibleA.employee_joining_date, 'Eligible option should expose employee_joining_date');
    assert.ok('contract_end_date' in eligibleA, 'Eligible option should expose contract_end_date');

    // 4. PM cannot create allocations (403)
    const pmAlloc = await apiJson('POST', '/allocations', pmCookie, {
      project_id: p1Id,
      employee_id: empAId,
      project_role: 'Developer',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(pmAlloc.status, 403);

    // 5. HR allocates empA directly to P1
    const alloc1 = await apiJson('POST', '/allocations', hrCookie, {
      project_id: p1Id,
      employee_id: empAId,
      project_role: 'Lead Engineer',
      remuneration: 85000,
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(alloc1.status, 201, JSON.stringify(alloc1.data));
    createdAllocationIds.push(alloc1.data.allocation.allocation_id);

    // 6. Overlapping allocation for empA on SAME project P1 returns 409
    const overlapSameProj = await apiJson('POST', '/allocations', hrCookie, {
      project_id: p1Id,
      employee_id: empAId,
      project_role: 'Backup Engineer',
      allocation_start_date: '2026-03-01',
      allocation_end_date: '2026-04-01',
    });
    assert.equal(overlapSameProj.status, 409);
    assert.equal(
      overlapSameProj.data.error,
      'Employee already allocated to this project for overlapping dates.',
    );

    // 7. Same empA CAN be allocated simultaneously to DIFFERENT project P2
    const allocOtherProj = await apiJson('POST', '/allocations', hrCookie, {
      project_id: p2Id,
      employee_id: empAId,
      project_role: 'Advisor',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-05-31',
    });
    assert.equal(allocOtherProj.status, 201, JSON.stringify(allocOtherProj.data));
    createdAllocationIds.push(allocOtherProj.data.allocation.allocation_id);

    // Verify eligible-employees now reports P1 & P2 in current_projects for empA
    const eligibleAfter = await apiJson(
      'GET',
      `/allocations/eligible-employees?skill_id=${skillOneId}&only_matching=true`,
      hrCookie,
    );
    const empARow = eligibleAfter.data.items.find((e: any) => e.employee_id === empAId);
    assert.equal(empARow.current_projects.length, 2);

    // Verify HR Employees list & detail report empA's active project count (2) and allocations
    const employeeSearch = encodeURIComponent(`Skill One Dev ${TEST_PREFIX}`);
    const empListRes = await apiJson('GET', `/employees?search=${employeeSearch}`, hrCookie);
    assert.equal(empListRes.status, 200);
    assert.equal(empListRes.data.items[0].active_projects_count, 2);
    assert.equal(empListRes.data.items[0].active_projects.length, 2);

    const empDetailRes = await apiJson('GET', `/employees/${empAId}`, hrCookie);
    assert.equal(empDetailRes.status, 200);
    assert.equal(empDetailRes.data.employee.allocations.length, 2);

    // 8. Allocate empB directly to P1
    const alloc2 = await apiJson('POST', '/allocations', hrCookie, {
      project_id: p1Id,
      employee_id: empBId,
      project_role: 'Engineer',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(alloc2.status, 201);
    createdAllocationIds.push(alloc2.data.allocation.allocation_id);

    // 9. Removed /requisitions route returns 404 and dashboard returns active_allocations
    const removedReqRes = await apiJson('GET', '/requisitions', hrCookie);
    assert.equal(removedReqRes.status, 404);

    const dashRes = await apiJson('GET', '/dashboard/counts', hrCookie);
    assert.equal(dashRes.status, 200);
    assert.equal(typeof dashRes.data.counts.active_allocations, 'number');
    assert.equal(dashRes.data.counts.open_requisitions, undefined);
    assert.equal(dashRes.data.counts.pending_approvals, undefined);
  });

  it('prevents HR Manager from viewing, managing, or assigning System Administrator designation or Super Admin rights', async () => {
    const sysAdminDesig = await prisma.designationMaster.findFirst({
      where: { designation_name: { equals: 'System Administrator', mode: 'insensitive' } },
    });

    if (sysAdminDesig) {
      const hrDesigList = await apiJson('GET', '/masters/designations', hrCookie);
      assert.equal(hrDesigList.status, 200);
      assert.equal(
        hrDesigList.data.items.some((d: any) => d.id === sysAdminDesig.designation_id),
        false,
        'HR should not see System Administrator designation in dropdown/list',
      );

      const hrCreateEmpSysAdmin = await apiJson('POST', '/employees', hrCookie, {
        employee_name: 'Blocked SysAdmin Emp',
        employee_email: `${TEST_PREFIX.toLowerCase()}.sys@pmms.local`,
        designation_id: sysAdminDesig.designation_id,
        unit_id: activeUnitId,
        employee_joining_date: '2024-01-01',
      });
      assert.equal(hrCreateEmpSysAdmin.status, 403);

      const hrToggleSysAdminMaster = await apiJson(
        'PATCH',
        `/masters/designations/${sysAdminDesig.designation_id}/status`,
        hrCookie,
        { is_active: false },
      );
      assert.equal(hrToggleSysAdminMaster.status, 403);

      const hrCreateSysAdminMaster = await apiJson('POST', '/masters/designations', hrCookie, {
        name: 'System Administrator',
      });
      assert.equal(hrCreateSysAdminMaster.status, 403);
    }

    const hrUsersRes = await apiJson('GET', '/users', hrCookie);
    assert.equal(hrUsersRes.status, 403);

    const hrRolesRes = await apiJson('GET', '/masters/roles', hrCookie);
    assert.equal(hrRolesRes.status, 403);
  });

  it('creates an employee with skills in one transaction and rolls back when any skill is invalid', async () => {
    const withSkillsRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Skilled Employee ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.wsk@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      skills: [
        { skill_id: skillOneId, year_of_experience: 3.5 },
        { skill_id: skillTwoId, year_of_experience: 2 },
      ],
    });

    assert.equal(withSkillsRes.status, 201, JSON.stringify(withSkillsRes.data));
    const empId = withSkillsRes.data.employee.employee_id as number;
    createdEmployeeIds.push(empId);

    const detailRes = await apiJson('GET', `/employees/${empId}`, hrCookie);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.employee.skills.length, 2);

    const rollbackEmail = `${TEST_PREFIX.toLowerCase()}.rsk@pmms.local`;
    const badSkillRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Rollback Skill Employee ${TEST_PREFIX}`,
      employee_email: rollbackEmail,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      skills: [
        { skill_id: skillOneId, year_of_experience: 2 },
        { skill_id: 999999, year_of_experience: 1 },
      ],
    });
    assert.equal(badSkillRes.status, 400);

    const leakedEmp = await prisma.employeeMaster.findFirst({
      where: { employee_email: rollbackEmail },
    });
    assert.equal(leakedEmp, null, 'Employee must be rolled back when a skill is invalid');
  });

  it('stores a guardian relationship on employee create and update', async () => {
    const employeeEmail = `${TEST_PREFIX.toLowerCase()}.guardian@pmms.local`;
    const created = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Guardian Relation Employee ${TEST_PREFIX}`,
      employee_email: employeeEmail,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      guardian_name: `Guardian ${TEST_PREFIX}`,
      guardian_relationship: 'Mother',
    });

    assert.equal(created.status, 201, JSON.stringify(created.data));
    const employeeId = created.data.employee.employee_id as number;
    createdEmployeeIds.push(employeeId);
    assert.equal(created.data.employee.guardian_relationship, 'Mother');

    const updated = await apiJson('PUT', `/employees/${employeeId}`, hrCookie, {
      employee_name: `Guardian Relation Employee ${TEST_PREFIX}`,
      employee_email: employeeEmail,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      employee_activity_status: 'ACTIVE',
      guardian_name: `Guardian ${TEST_PREFIX}`,
      guardian_relationship: 'Aunt',
    });

    assert.equal(updated.status, 200, JSON.stringify(updated.data));
    assert.equal(updated.data.employee.guardian_relationship, 'Aunt');

    const partialGuardianUpdate = await apiJson('PUT', `/employees/${employeeId}`, hrCookie, {
      employee_name: `Guardian Relation Employee ${TEST_PREFIX}`,
      employee_email: employeeEmail,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      employee_activity_status: 'ACTIVE',
      guardian_name: null,
    });
    assert.equal(partialGuardianUpdate.status, 400);
  });

  it('requires a guardian name and relationship together', async () => {
    const withNameOnly = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Guardian Without Relation ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.guardian-no-relation@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      guardian_name: `Guardian ${TEST_PREFIX}`,
    });
    if (withNameOnly.status === 201) {
      createdEmployeeIds.push(withNameOnly.data.employee.employee_id as number);
    }
    assert.equal(withNameOnly.status, 400);

    const withRelationOnly = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Relation Without Guardian ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.relation-no-guardian@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2024-05-01',
      guardian_relationship: 'Father',
    });
    if (withRelationOnly.status === 201) {
      createdEmployeeIds.push(withRelationOnly.data.employee.employee_id as number);
    }
    assert.equal(withRelationOnly.status, 400);
  });

  it('requires Project Incharge when creating projects and restricts Project Incharge field to Project Incharges only', async () => {
    const empRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Regular Staff Emp ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.nopm@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2025-01-01',
    });
    assert.equal(empRes.status, 201);
    const empId = empRes.data.employee.employee_id as number;
    createdEmployeeIds.push(empId);

    // Create a second employee with the Project Incharge designation
    const pmDesig = await prisma.designationMaster.findFirst({
      where: { designation_name: 'Project Incharge', is_active: true },
    });
    assert.ok(pmDesig, 'Need active Project Incharge designation');

    const secondPiRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Second Project Incharge ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.pi2@pmms.local`,
      designation_id: pmDesig.designation_id,
      unit_id: activeUnitId,
      employee_joining_date: '2025-01-01',
    });
    assert.equal(secondPiRes.status, 201);
    const secondPiId = secondPiRes.data.employee.employee_id as number;
    createdEmployeeIds.push(secondPiId);

    // GET /employees/options?project_incharge=true only returns Project Incharges
    const piOptionsRes = await apiJson('GET', '/employees/options?project_incharge=true', hrCookie);
    assert.equal(piOptionsRes.status, 200);
    const piOptionIds = (piOptionsRes.data.items as Array<{ employee_id: number }>).map(
      (i) => i.employee_id,
    );
    assert.ok(piOptionIds.includes(pmEmployeeId), 'Logged-in Project Incharge should be included');
    assert.ok(piOptionIds.includes(secondPiId), 'Project Incharge designation employee should be included');
    assert.ok(!piOptionIds.includes(empId), 'Regular staff employee must NOT appear in Project Incharge options');

    // Creating a project without a Project Incharge is rejected
    const missingPmRes = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-NOPM`,
      project_name: `No PM Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: null,
    });
    assert.equal(missingPmRes.status, 400);

    // Creating a project with a regular non-Project-Manager employee is rejected
    const nonPmAssignRes = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-BADPM`,
      project_name: `Non-PM Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: empId,
    });
    assert.equal(nonPmAssignRes.status, 400);

    // Creating a project with an active Project Incharge succeeds
    const projRes = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-PMOK`,
      project_name: `PI Required Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(projRes.status, 201, JSON.stringify(projRes.data));
    const projId = projRes.data.project.project_id as number;
    assert.equal(projRes.data.project.project_manager_id, pmEmployeeId);
    createdProjectIds.push(projId);

    // Allocation succeeds when Project Incharge is assigned
    const allowedAlloc = await apiJson('POST', '/allocations', hrCookie, {
      project_id: projId,
      employee_id: empId,
      project_role: 'Researcher',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(allowedAlloc.status, 201, JSON.stringify(allowedAlloc.data));
    createdAllocationIds.push(allowedAlloc.data.allocation.allocation_id);

    // Reassign Project Incharge rejects regular staff and allows another Project Incharge
    const badReassign = await apiJson('PATCH', `/projects/${projId}/manager`, hrCookie, {
      project_manager_id: empId,
    });
    assert.equal(badReassign.status, 400);

    const assignRes = await apiJson('PATCH', `/projects/${projId}/manager`, hrCookie, {
      project_manager_id: secondPiId,
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.project.project_manager_id, secondPiId);

    const assignBackRes = await apiJson('PATCH', `/projects/${projId}/manager`, hrCookie, {
      project_manager_id: pmEmployeeId,
    });
    assert.equal(assignBackRes.status, 200);
    assert.equal(assignBackRes.data.project.project_manager_id, pmEmployeeId);

    // Omitting activity_status derives ACTIVE for started dates and PLANNED for future dates; CANCELLED is rejected on create
    const pastStartProj = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-AUTO-A`,
      project_name: `Auto Active Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(pastStartProj.status, 201);
    assert.equal(pastStartProj.data.project.activity_status, 'ACTIVE');
    createdProjectIds.push(pastStartProj.data.project.project_id);

    const futureStartProj = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-AUTO-P`,
      project_name: `Auto Planned Project ${TEST_PREFIX}`,
      project_starting_date: '2029-01-01',
      project_ending_date: '2029-12-31',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(futureStartProj.status, 201);
    assert.equal(futureStartProj.data.project.activity_status, 'PLANNED');
    createdProjectIds.push(futureStartProj.data.project.project_id);

    const cancelledOnCreate = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-BADST`,
      project_name: `Bad Status Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      activity_status: 'CANCELLED',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(cancelledOnCreate.status, 400);
  });

  it('extends employee contract period and records contract extension history', async () => {
    const empRes = await apiJson('POST', '/employees', hrCookie, {
      employee_name: `Contract Ext Emp ${TEST_PREFIX}`,
      employee_email: `${TEST_PREFIX.toLowerCase()}.ctr@pmms.local`,
      designation_id: activeDesignationId,
      unit_id: activeUnitId,
      employee_joining_date: '2025-01-01',
      contract_end_date: '2026-06-30',
    });
    assert.equal(empRes.status, 201, JSON.stringify(empRes.data));
    const empId = empRes.data.employee.employee_id as number;
    createdEmployeeIds.push(empId);

    // Non-HR role rejected (403)
    const pmAttempt = await apiJson('POST', `/employees/${empId}/contract-extensions`, pmCookie, {
      new_contract_end_date: '2026-12-31',
      extension_months: 6,
    });
    assert.equal(pmAttempt.status, 403);

    // Shortening or repeating existing contract end date rejected (400)
    const shortenAttempt = await apiJson(
      'POST',
      `/employees/${empId}/contract-extensions`,
      hrCookie,
      { new_contract_end_date: '2026-06-30', extension_reason: 'Invalid same date' },
    );
    assert.equal(shortenAttempt.status, 400);

    // Valid extension updates contract_end_date and appends history
    const extRes = await apiJson('POST', `/employees/${empId}/contract-extensions`, hrCookie, {
      new_contract_end_date: '2026-12-31',
      extension_months: 6,
      extension_reason: 'Annual project renewal',
    });
    assert.equal(extRes.status, 201, JSON.stringify(extRes.data));
    assert.equal(extRes.data.extension.extension_months, 6);
    assert.equal(extRes.data.extension.extension_reason, 'Annual project renewal');
    assert.equal(
      String(extRes.data.extension.previous_end_date).slice(0, 10),
      '2026-06-30',
    );
    assert.equal(String(extRes.data.extension.new_end_date).slice(0, 10), '2026-12-31');

    const detailRes = await apiJson('GET', `/employees/${empId}`, hrCookie);
    assert.equal(detailRes.status, 200);
    assert.equal(String(detailRes.data.employee.contract_end_date).slice(0, 10), '2026-12-31');
    assert.equal(detailRes.data.employee.contractHistory.length, 1);
  });
});
