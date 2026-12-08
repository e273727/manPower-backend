import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const TEST_PREFIX = `TSTMP${Date.now().toString().slice(-6)}`;

let server: http.Server;
let baseUrl = '';
let hrCookie = '';
let pmCookie = '';
let pmEmployeeId = 0;
let activeDesignationId = 0;
let activeSkillId = 0;

const createdProjectIds: number[] = [];

async function loginAs(identifier: string, password: string): Promise<string> {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier}`);
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie, `Missing cookie for ${identifier}`);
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

describe('Phase 2 Step 2 Requisitions & Project Manpower Integration', () => {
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

    const [desig, skill] = await Promise.all([
      prisma.designationMaster.findFirst({
        where: {
          is_active: true,
          designation_name: { notIn: ['System Administrator', 'Super Admin', 'Super Administrator'] },
        },
      }),
      prisma.skillMaster.findFirst({ where: { is_active: true } }),
    ]);
    assert.ok(desig, 'Need an active designation in DB');
    assert.ok(skill, 'Need an active skill in DB');
    activeDesignationId = desig.designation_id;
    activeSkillId = skill.skill_id;
  });

  after(async () => {
    if (createdProjectIds.length > 0) {
      const reqs = await prisma.manpowerRequisition.findMany({
        where: { project_id: { in: createdProjectIds } },
        select: { requisition_id: true },
      });
      const reqIds = reqs.map((r) => r.requisition_id);
      if (reqIds.length > 0) {
        await prisma.requisitionApproval.deleteMany({
          where: { requisition_id: { in: reqIds } },
        });
        await prisma.manpowerRequisition.deleteMany({
          where: { requisition_id: { in: reqIds } },
        });
      }
      await prisma.projectMaster.deleteMany({
        where: { project_id: { in: createdProjectIds } },
      });
    }

    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          {
            table_name: 'project_master',
            record_id: { in: createdProjectIds },
          },
        ],
      },
    });

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('creates 1 project + 2 requisitions + 2 level-1 pending approvals in one transaction', async () => {
    const code = `${TEST_PREFIX}-P1`;
    const res = await apiJson('POST', '/projects', pmCookie, {
      project_code: code,
      project_name: `Manpower Test Project ${code}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: pmEmployeeId,
      manpower: [
        {
          requisition_type: 'NEW_HIRE',
          designation_id: activeDesignationId,
          skill_id: activeSkillId,
          headcount: 2,
          required_from: '2026-02-01',
          required_to: '2026-06-30',
        },
        {
          requisition_type: 'RESHUFFLE',
          designation_id: activeDesignationId,
          skill_id: activeSkillId,
          headcount: 1,
          required_from: '2026-03-01',
          required_to: null,
        },
      ],
    });

    assert.equal(res.status, 201, JSON.stringify(res.data));
    const projectId = res.data.project.project_id as number;
    createdProjectIds.push(projectId);

    assert.equal(res.data.project.requisitions.length, 2);

    const dbReqs = await prisma.manpowerRequisition.findMany({
      where: { project_id: projectId },
      include: { approvals: true },
      orderBy: { requisition_id: 'asc' },
    });
    assert.equal(dbReqs.length, 2);
    assert.equal(dbReqs[0].requisition_status, 'PENDING_APPROVAL');
    assert.equal(dbReqs[0].headcount, 2);
    assert.equal(dbReqs[0].approvals.length, 1);
    assert.equal(dbReqs[0].approvals[0].approval_level, 1);
    assert.equal(dbReqs[0].approvals[0].decision, 'PENDING');
    assert.equal(dbReqs[1].requisition_status, 'PENDING_APPROVAL');
    assert.equal(dbReqs[1].requisition_type, 'RESHUFFLE');

    const projAudit = await prisma.auditLog.findFirst({
      where: { table_name: 'project_master', record_id: projectId, action_type: 'INSERT' },
    });
    assert.ok(projAudit, 'Project audit log should exist');

    const reqAuditCount = await prisma.auditLog.count({
      where: {
        table_name: 'manpower_requisition',
        record_id: { in: dbReqs.map((r) => r.requisition_id) },
        action_type: 'INSERT',
      },
    });
    assert.equal(reqAuditCount, 2);
  });

  it('rolls back project and all requisitions when any manpower row is invalid', async () => {
    const code = `${TEST_PREFIX}-RB`;
    const res = await apiJson('POST', '/projects', pmCookie, {
      project_code: code,
      project_name: `Rollback Test Project ${code}`,
      project_starting_date: '2026-04-01',
      project_ending_date: '2026-09-30',
      activity_status: 'PLANNED',
      project_manager_id: pmEmployeeId,
      manpower: [
        {
          requisition_type: 'NEW_HIRE',
          designation_id: activeDesignationId,
          skill_id: activeSkillId,
          headcount: 1,
          required_from: '2026-04-15',
          required_to: '2026-05-15',
        },
        {
          requisition_type: 'NEW_HIRE',
          designation_id: activeDesignationId,
          skill_id: activeSkillId,
          headcount: 1,
          required_from: '2026-03-01',
          required_to: '2026-05-01',
        },
      ],
    });

    assert.equal(res.status, 400);

    const leakedProject = await prisma.projectMaster.findFirst({
      where: { project_code: code },
    });
    assert.equal(leakedProject, null, 'Project must be rolled back on invalid manpower row');
  });

  it('still creates a project when manpower rows are omitted', async () => {
    const code = `${TEST_PREFIX}-EMPTY`;
    const res = await apiJson('POST', '/projects', hrCookie, {
      project_code: code,
      project_name: `No Manpower Project ${code}`,
      project_starting_date: '2026-01-10',
      project_ending_date: '2026-10-10',
      activity_status: 'ACTIVE',
      project_manager_id: pmEmployeeId,
    });

    assert.equal(res.status, 201, JSON.stringify(res.data));
    const projectId = res.data.project.project_id as number;
    createdProjectIds.push(projectId);

    const dbReqs = await prisma.manpowerRequisition.findMany({
      where: { project_id: projectId },
    });
    assert.equal(dbReqs.length, 0);
  });

  it('enforces Step 2 requisition edit, PM approval prohibition, rejection comments, approval, and cancel', async () => {
    assert.ok(createdProjectIds.length >= 2);
    const projectId = createdProjectIds[0];

    const listRes = await apiJson('GET', `/requisitions?project_id=${projectId}`, pmCookie);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.items.length, 2);
    assert.equal(listRes.data.items[1].filled_count, 0);

    const reqId1 = listRes.data.items[1].requisition_id as number;
    const reqId2 = listRes.data.items[0].requisition_id as number;

    const patchPending = await apiJson('PATCH', `/requisitions/${reqId1}`, pmCookie, {
      headcount: 3,
    });
    assert.equal(patchPending.status, 200);
    assert.equal(patchPending.data.requisition.headcount, 3);

    const pmApprove = await apiJson('POST', `/requisitions/${reqId1}/decision`, pmCookie, {
      decision: 'APPROVED',
    });
    assert.equal(pmApprove.status, 403);

    const rejectWithoutComments = await apiJson(
      'POST',
      `/requisitions/${reqId1}/decision`,
      hrCookie,
      { decision: 'REJECTED', comments: '   ' },
    );
    assert.equal(rejectWithoutComments.status, 400);

    const hrApprove = await apiJson('POST', `/requisitions/${reqId1}/decision`, hrCookie, {
      decision: 'APPROVED',
      comments: 'Approved for Q1 ramp-up',
    });
    assert.equal(hrApprove.status, 200);
    assert.equal(hrApprove.data.requisition.requisition_status, 'APPROVED');

    const patchAfterApprove = await apiJson('PATCH', `/requisitions/${reqId1}`, pmCookie, {
      headcount: 4,
    });
    assert.equal(patchAfterApprove.status, 400);

    const approvalsRes = await apiJson('GET', `/requisitions/${reqId1}/approvals`, pmCookie);
    assert.equal(approvalsRes.status, 200);
    assert.equal(approvalsRes.data.items.length, 1);
    assert.equal(approvalsRes.data.items[0].decision, 'APPROVED');
    assert.ok(approvalsRes.data.items[0].decided_at);

    const cancelRes = await apiJson('POST', `/requisitions/${reqId2}/cancel`, pmCookie);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.requisition.requisition_status, 'CANCELLED');
  });
});
