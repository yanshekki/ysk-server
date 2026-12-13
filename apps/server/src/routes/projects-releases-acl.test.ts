import { afterEach, describe, expect, it } from 'vitest';
import { apiJson, startTestServer, type TestServer } from '../test/harness.js';

async function loginToken(
  ts: TestServer,
  username: string,
  password: string,
): Promise<string> {
  const res = await fetch(`${ts.baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = (await res.json()) as { token?: string };
  expect(res.status).toBe(200);
  expect(body.token).toBeTruthy();
  return body.token!;
}

async function jsonAs(
  ts: TestServer,
  token: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    accept: 'application/json',
    authorization: `Bearer ${token}`,
  };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${ts.baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body: parsed };
}

describe('project releases GET/rollback owner ACL (5e109735)', () => {
  let ts: TestServer | undefined;
  afterEach(async () => {
    if (ts) await ts.close();
    ts = undefined;
  });

  it('non-admin non-owner is 403; admin and owner still list releases', async () => {
    ts = await startTestServer();
    const ownerPass = 'OwnerPass-Strong-99!';
    const otherPass = 'OtherPass-Strong-99!';
    const ownerUser = await apiJson(ts, 'POST', '/api/v1/users', {
      username: 'rel-owner',
      password: ownerPass,
      roles: ['operator'],
    });
    expect(ownerUser.status).toBe(201);
    const otherUser = await apiJson(ts, 'POST', '/api/v1/users', {
      username: 'rel-other',
      password: otherPass,
      roles: ['operator'],
    });
    expect(otherUser.status).toBe(201);

    const ownerTok = await loginToken(ts, 'rel-owner', ownerPass);
    const otherTok = await loginToken(ts, 'rel-other', otherPass);
    const adminTok = ts.token;

    const created = await jsonAs(ts, ownerTok, 'POST', '/api/v1/projects', {
      name: 'rel-acl-static',
      domain: 'rel-acl-static.local',
      runtime: 'static',
    });
    expect(created.status).toBe(201);
    const project = created.body.project as { id?: string; ownerUserId?: string };
    expect(project.id).toBeTruthy();
    expect(project.ownerUserId).toBeTruthy();
    const pid = project.id!;
    const relPath = `/api/v1/projects/${pid}/releases`;

    const asOther = await jsonAs(ts, otherTok, 'GET', relPath);
    expect(asOther.status).toBe(403);

    const asOwner = await jsonAs(ts, ownerTok, 'GET', relPath);
    expect(asOwner.status).toBe(200);
    expect(asOwner.body.ok).toBe(true);
    expect(Array.isArray(asOwner.body.releases ?? asOwner.body.items)).toBe(true);

    const asAdmin = await jsonAs(ts, adminTok, 'GET', relPath);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.ok).toBe(true);

    const rbOther = await jsonAs(ts, otherTok, 'POST', `/api/v1/projects/${pid}/rollback`, {});
    expect(rbOther.status).toBe(403);

    const deployOther = await jsonAs(ts, otherTok, 'POST', `/api/v1/projects/${pid}/deploy`, {});
    expect([401, 403].includes(deployOther.status)).toBe(false);
  });
});
