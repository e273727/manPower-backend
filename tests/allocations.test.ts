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
      const reqs = await prisma.manpowerRequisition.findMany({
        where: { project_id: { in: createdProjectIds } },
        select: { requisition_id: true },
      });
      const reqIds = reqs.map((r) => r.requisition_id);
      if (reqIds.length > 0) {
        await prisma.requisitionApproval.deleteMany({ where: { requisition_id: { in: reqIds } } });
        await prisma.manpowerRequisition.deleteMany({ where: { requisition_id: { in: reqIds } } });
      }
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

  it('filters eligible employees by requisition skill, blocks unapproved requisitions, enforces same-project overlap 409, and updates fulfilment', async () => {
    // 1. Create 2 test employees with different skills
    const empARes = await apiJson('POST', '/employees', hrCookie, {
      employee_code: `${TEST_PREFIX}-E1`,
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
      employee_code: `${TEST_PREFIX}-E2`,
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

    // 2. Create 2 projects (P1 with headcount=2 req for skillOne, P2 with headcount=1 req for skillOne)
    const p1Res = await apiJson('POST', '/projects', pmCookie, {
      project_code: `${TEST_PREFIX}-P1`,
      project_name: `Alloc Project 1 ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
      manpower: [
        {
          requisition_type: 'NEW_HIRE',
          designation_id: activeDesignationId,
          skill_id: skillOneId,
          headcount: 2,
          required_from: '2026-02-01',
          required_to: '2026-06-30',
        },
      ],
    });
    assert.equal(p1Res.status, 201);
    const p1Id = p1Res.data.project.project_id as number;
    const req1Id = p1Res.data.project.requisitions[0].requisition_id as number;
    createdProjectIds.push(p1Id);

    const p2Res = await apiJson('POST', '/projects', pmCookie, {
      project_code: `${TEST_PREFIX}-P2`,
      project_name: `Alloc Project 2 ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
      manpower: [
        {
          requisition_type: 'RESHUFFLE',
          designation_id: activeDesignationId,
          skill_id: skillOneId,
          headcount: 1,
          required_from: '2026-02-01',
          required_to: '2026-05-31',
        },
      ],
    });
    assert.equal(p2Res.status, 201);
    const p2Id = p2Res.data.project.project_id as number;
    const req2Id = p2Res.data.project.requisitions[0].requisition_id as number;
    createdProjectIds.push(p2Id);

    // 3. Cannot allocate while requisition is PENDING_APPROVAL
    const beforeApprove = await apiJson('POST', '/allocations', hrCookie, {
      requisition_id: req1Id,
      project_id: p1Id,
      employee_id: empAId,
      project_role: 'Developer',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(beforeApprove.status, 400);

    // 4. Approve both requisitions as HR
    assert.equal(
      (await apiJson('POST', `/requisitions/${req1Id}/decision`, hrCookie, { decision: 'APPROVED' })).status,
      200,
    );
    assert.equal(
      (await apiJson('POST', `/requisitions/${req2Id}/decision`, hrCookie, { decision: 'APPROVED' })).status,
      200,
    );

    // 5. Eligible employees filtered by skillOneId includes empAId, excludes empBId
    const eligibleRes = await apiJson(
      'GET',
      `/allocations/eligible-employees?skill_id=${skillOneId}&only_matching=true`,
      hrCookie,
    );
    assert.equal(eligibleRes.status, 200);
    const eligibleIds = eligibleRes.data.items.map((e: any) => e.employee_id);
    assert.ok(eligibleIds.includes(empAId));
    assert.ok(!eligibleIds.includes(empBId));

    // 6. PM cannot create allocations (403)
    const pmAlloc = await apiJson('POST', '/allocations', pmCookie, {
      requisition_id: req1Id,
      project_id: p1Id,
      employee_id: empAId,
      project_role: 'Developer',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(pmAlloc.status, 403);

    // 7. HR allocates empA to P1 -> requisition becomes PARTIALLY_FULFILLED (1 of 2)
    const alloc1 = await apiJson('POST', '/allocations', hrCookie, {
      requisition_id: req1Id,
      project_id: p1Id,
      employee_id: empAId,
      project_role: 'Lead Engineer',
      remuneration: 85000,
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(alloc1.status, 201, JSON.stringify(alloc1.data));
    createdAllocationIds.push(alloc1.data.allocation.allocation_id);

    const reqAfterFirst = await apiJson('GET', `/requisitions/${req1Id}`, hrCookie);
    assert.equal(reqAfterFirst.data.requisition.requisition_status, 'PARTIALLY_FULFILLED');
    assert.equal(reqAfterFirst.data.requisition.filled_count, 1);

    // 8. Overlapping allocation for empA on SAME project P1 returns 409
    const overlapSameProj = await apiJson('POST', '/allocations', hrCookie, {
      requisition_id: req1Id,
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

    // 9. Same empA CAN be allocated simultaneously to DIFFERENT project P2
    const allocOtherProj = await apiJson('POST', '/allocations', hrCookie, {
      requisition_id: req2Id,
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
    const empListRes = await apiJson('GET', `/employees?search=${TEST_PREFIX}-E1`, hrCookie);
    assert.equal(empListRes.status, 200);
    assert.equal(empListRes.data.items[0].active_projects_count, 2);
    assert.equal(empListRes.data.items[0].active_projects.length, 2);

    const empDetailRes = await apiJson('GET', `/employees/${empAId}`, hrCookie);
    assert.equal(empDetailRes.status, 200);
    assert.equal(empDetailRes.data.employee.allocations.length, 2);

    // 10. Allocate empB to second slot of req1 -> req1 becomes FULFILLED (2 of 2)
    const alloc2 = await apiJson('POST', '/allocations', hrCookie, {
      requisition_id: req1Id,
      project_id: p1Id,
      employee_id: empBId,
      project_role: 'Engineer',
      allocation_start_date: '2026-02-01',
      allocation_end_date: '2026-06-30',
    });
    assert.equal(alloc2.status, 201);
    createdAllocationIds.push(alloc2.data.allocation.allocation_id);

    const reqAfterSecond = await apiJson('GET', `/requisitions/${req1Id}`, hrCookie);
    assert.equal(reqAfterSecond.data.requisition.requisition_status, 'FULFILLED');
    assert.equal(reqAfterSecond.data.requisition.filled_count, 2);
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
        employee_code: `${TEST_PREFIX}-SYS`,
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
});
