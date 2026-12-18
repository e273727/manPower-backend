import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const TEST_PREFIX = `TSTDOC${Date.now().toString().slice(-6)}`;

let server: http.Server;
let baseUrl = '';
let hrCookie = '';
let pmCookie = '';
let pmEmployeeId = 0;

const createdProjectIds: number[] = [];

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

describe('Project & Document Permissions + Upload / Download', () => {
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
  });

  after(async () => {
    if (createdProjectIds.length > 0) {
      await prisma.projectDocument.deleteMany({
        where: { project_id: { in: createdProjectIds } },
      });
      await prisma.projectMaster.deleteMany({
        where: { project_id: { in: createdProjectIds } },
      });
    }
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await prisma.$disconnect();
  });

  it('restricts project creation/editing and document uploads to HR Manager while allowing assigned PM to view/download', async () => {
    // 1. PM cannot create a project (403)
    const pmCreateProj = await apiJson('POST', '/projects', pmCookie, {
      project_code: `${TEST_PREFIX}-PM`,
      project_name: `PM Blocked Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(pmCreateProj.status, 403);

    // 2. HR creates the project assigned to PM
    const projRes = await apiJson('POST', '/projects', hrCookie, {
      project_code: `${TEST_PREFIX}-P1`,
      project_name: `Docs Project ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(projRes.status, 201, JSON.stringify(projRes.data));
    const projectId = projRes.data.project.project_id as number;
    createdProjectIds.push(projectId);

    // 3. PM cannot edit project (403) or upload documents (403)
    const pmEditProj = await apiJson('PUT', `/projects/${projectId}`, pmCookie, {
      project_code: `${TEST_PREFIX}-P1`,
      project_name: `Edited By PM ${TEST_PREFIX}`,
      project_starting_date: '2026-01-01',
      project_ending_date: '2026-12-31',
      activity_status: 'PLANNED',
      project_manager_id: pmEmployeeId,
    });
    assert.equal(pmEditProj.status, 403);

    const pmUploadForm = new FormData();
    pmUploadForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    const pmUploadRes = await fetch(`${baseUrl}/projects/${projectId}/documents`, {
      method: 'POST',
      headers: { Cookie: pmCookie },
      body: pmUploadForm,
    });
    assert.equal(pmUploadRes.status, 403);

    // 4. HR rejects unsupported file extension (.html)
    const badForm = new FormData();
    badForm.append('file', new Blob(['<html>bad</html>'], { type: 'text/html' }), 'malicious.html');
    const badUpload = await fetch(`${baseUrl}/projects/${projectId}/documents`, {
      method: 'POST',
      headers: { Cookie: hrCookie },
      body: badForm,
    });
    assert.equal(badUpload.status, 400);

    // 5. HR uploads a valid PDF document with description
    const samplePdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
    const validForm = new FormData();
    validForm.append('file', new Blob([samplePdfBytes], { type: 'application/pdf' }), 'project-sow.pdf');
    validForm.append('description', 'Statement of Work v1');

    const uploadRes = await fetch(`${baseUrl}/projects/${projectId}/documents`, {
      method: 'POST',
      headers: { Cookie: hrCookie },
      body: validForm,
    });
    assert.equal(uploadRes.status, 201);
    const uploadJson = (await uploadRes.json()) as Record<string, any>;
    const docId = uploadJson.document.document_id as number;
    assert.equal(uploadJson.document.file_name, 'project-sow.pdf');
    assert.equal(uploadJson.document.description, 'Statement of Work v1');
    assert.equal(uploadJson.document.file_size, samplePdfBytes.length);

    // 6. Both HR and assigned PM can view document count, list, download, and preview
    const pmProjDetail = await apiJson('GET', `/projects/${projectId}`, pmCookie);
    assert.equal(pmProjDetail.status, 200);
    assert.equal(pmProjDetail.data.project._count.documents, 1);

    const pmDocsList = await apiJson('GET', `/projects/${projectId}/documents`, pmCookie);
    assert.equal(pmDocsList.status, 200);
    assert.equal(pmDocsList.data.items.length, 1);
    assert.equal(pmDocsList.data.items[0].file_name, 'project-sow.pdf');
    assert.equal(pmDocsList.data.items[0].file_data, undefined);

    const dlRes = await fetch(`${baseUrl}/projects/${projectId}/documents/${docId}/download`, {
      headers: { Cookie: pmCookie },
    });
    assert.equal(dlRes.status, 200);
    assert.equal(dlRes.headers.get('content-type'), 'application/pdf');
    assert.ok((dlRes.headers.get('content-disposition') || '').startsWith('attachment;'));
    const downloadedBuf = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(Buffer.compare(downloadedBuf, samplePdfBytes), 0);

    const inlineRes = await fetch(
      `${baseUrl}/projects/${projectId}/documents/${docId}/download?inline=true`,
      { headers: { Cookie: hrCookie } },
    );
    assert.equal(inlineRes.status, 200);
    assert.ok((inlineRes.headers.get('content-disposition') || '').startsWith('inline;'));

    // 7. PM cannot archive document (403); HR can archive document (200)
    const pmArchiveRes = await apiJson(
      'PATCH',
      `/projects/${projectId}/documents/${docId}/status`,
      pmCookie,
      { is_active: false },
    );
    assert.equal(pmArchiveRes.status, 403);

    const hrArchiveRes = await apiJson(
      'PATCH',
      `/projects/${projectId}/documents/${docId}/status`,
      hrCookie,
      { is_active: false },
    );
    assert.equal(hrArchiveRes.status, 200);
    assert.equal(hrArchiveRes.data.document.is_active, false);

    const hrDocsAfter = await apiJson('GET', `/projects/${projectId}/documents`, hrCookie);
    assert.equal(hrDocsAfter.status, 200);
    assert.equal(hrDocsAfter.data.items.length, 0);

    const hrProjAfter = await apiJson('GET', `/projects/${projectId}`, hrCookie);
    assert.equal(hrProjAfter.data.project._count.documents, 0);
  });
});
