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

async function getAuth(
  ts: TestServer,
  path: string,
  token: string,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${ts.baseUrl}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body };
}

describe('GET inventory RBAC per factory role', () => {
  let ts: TestServer | undefined;
  afterEach(async () => {
    if (ts) await ts.close();
    ts = undefined;
  });

  it('viewer/operator/admin keep SPA-visible GETs; fail-closed hides users/ai from non-admin', async () => {
    ts = await startTestServer();
    const viewerPass = 'ViewPass-Strong-99!';
    const opPass = 'OperPass-Strong-99!';
    const v = await apiJson(ts, 'POST', '/api/v1/users', {
      username: 'view1',
      password: viewerPass,
      roles: ['viewer'],
    });
    expect(v.status).toBe(201);
    const o = await apiJson(ts, 'POST', '/api/v1/users', {
      username: 'oper1',
      password: opPass,
      roles: ['operator'],
    });
    expect(o.status).toBe(201);

    const viewerTok = await loginToken(ts, 'view1', viewerPass);
    const operTok = await loginToken(ts, 'oper1', opPass);
    const adminTok = ts.token;

    const visible = [
      '/api/v1/dashboard/summary',
      '/api/v1/search?q=panel',
      '/api/v1/network',
      '/api/v1/system/host',
      '/api/v1/system/export',
      '/api/v1/system/exports',
      '/api/v1/resources/nginx/sites',
      '/api/v1/auth/me',
      '/api/v1/files',
      '/api/v1/cron',
    ];
    const assertReachable = (role: string, path: string, status: number) => {
      expect(status, `${role} ${path}`).toBeGreaterThanOrEqual(200);
      expect(status, `${role} ${path}`).toBeLessThan(500);
      expect([401, 403].includes(status), `${role} ${path} must not be authz-denied`).toBe(
        false,
      );
    };
    for (const path of visible) {
      assertReachable('viewer', path, (await getAuth(ts, path, viewerTok)).status);
      assertReachable('operator', path, (await getAuth(ts, path, operTok)).status);
      assertReachable('admin', path, (await getAuth(ts, path, adminTok)).status);
    }

    expect((await getAuth(ts, '/api/v1/system/migrate', viewerTok)).status).toBe(403);
    expect((await getAuth(ts, '/api/v1/system/migrate', operTok)).status).toBe(403);

    expect((await getAuth(ts, '/api/v1/users', viewerTok)).status).toBe(403);
    expect((await getAuth(ts, '/api/v1/users', operTok)).status).toBe(403);
    expect((await getAuth(ts, '/api/v1/users', adminTok)).status).toBe(200);

    expect((await getAuth(ts, '/api/v1/ai/tasks', viewerTok)).status).toBe(403);
    expect((await getAuth(ts, '/api/v1/ai/tasks', operTok)).status).toBe(403);
    expect((await getAuth(ts, '/api/v1/ai/tasks', adminTok)).status).toBe(200);

    expect((await getAuth(ts, '/api/v1/tools', viewerTok)).status).toBe(403);
    expect((await getAuth(ts, '/api/v1/tools', operTok)).status).toBe(200);

    const unknown = await getAuth(ts, '/api/v1/future-unknown-inventory', viewerTok);
    expect(unknown.status).toBe(403);
    const unknownAdmin = await getAuth(ts, '/api/v1/future-unknown-inventory', adminTok);
    expect(unknownAdmin.status).toBe(404);

    const search = await getAuth(ts, '/api/v1/search?q=admin', viewerTok);
    const items = (search.body.items as Array<{ kind?: string }>) ?? [];
    expect(items.some((h) => h.kind === 'user')).toBe(false);
  });
});
