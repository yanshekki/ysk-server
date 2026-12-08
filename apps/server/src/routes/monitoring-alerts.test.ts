import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiJson, startTestServer, type TestServer } from '../test/harness.js';

describe('Phase 4 server routes: alerting, compose save, project rollback, and incremental SSE logs', () => {
  let ts: TestServer | undefined;

  afterEach(async () => {
    if (ts) {
      await ts.close();
      ts = undefined;
    }
  });

  it('manages proactive alerting channels under /api/v1/metrics/alerts/channels', async () => {
    ts = await startTestServer();

    const createRes = await apiJson<{
      ok: boolean;
      channel: { id: string; name: string; kind: string; secretSet: boolean; urlMasked?: string };
    }>(ts, 'POST', '/api/v1/metrics/alerts/channels', {
      name: 'Ops Webhook',
      kind: 'webhook',
      url: 'https://hooks.example.org/ysk/alerts',
      secret: 'top-secret-hmac-key',
    });
    expect(createRes.status).toBe(200);
    expect(createRes.body.ok).toBe(true);
    expect(createRes.body.channel.secretSet).toBe(true);
    expect(createRes.body.channel.urlMasked).toContain('***');

    const listRes = await apiJson<{ ok: boolean; channels: Array<{ id: string }> }>(
      ts,
      'GET',
      '/api/v1/metrics/alerts/channels',
    );
    expect(listRes.status).toBe(200);
    expect(listRes.body.channels).toHaveLength(1);

    const delRes = await apiJson<{ ok: boolean; deleted: boolean }>(
      ts,
      'DELETE',
      `/api/v1/metrics/alerts/channels?id=${encodeURIComponent(createRes.body.channel.id)}`,
    );
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
  });

  it('saves Docker Compose stack via POST /api/v1/docker/compose/save', async () => {
    ts = await startTestServer();

    const saveRes = await apiJson<{
      ok: boolean;
      apply_status: string;
      stackName: string;
      composePath: string;
      envPath: string;
    }>(ts, 'POST', '/api/v1/docker/compose/save', {
      name: 'uptime-kuma',
      yaml: 'services:\n  kuma:\n    image: louislam/uptime-kuma:1\n',
      env: 'KUMA_PORT=3001\n',
      up: false,
    });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.ok).toBe(true);
    expect(saveRes.body.apply_status).toBe('written');
    expect(saveRes.body.stackName).toBe('uptime-kuma');
    expect(readFileSync(saveRes.body.envPath, 'utf8')).toBe('KUMA_PORT=3001\n');
  });

  it('lists and rolls back project release snapshots via GET /releases and POST /rollback', async () => {
    ts = await startTestServer();

    const created = await apiJson<{ project: { id: string; homeDir: string } }>(
      ts,
      'POST',
      '/api/v1/projects',
      {
        name: 'rollback-static',
        domain: 'rollback-static.local',
        runtime: 'static',
      },
    );
    expect(created.status).toBe(201);
    const pid = created.body.project.id;
    const indexHtml = join(created.body.project.homeDir, 'app', 'public', 'index.html');
    mkdirSync(join(created.body.project.homeDir, 'app', 'public'), { recursive: true });

    writeFileSync(indexHtml, '<h1>Release One</h1>\n', 'utf8');
    const dep1 = await apiJson<{ ok: boolean }>(ts, 'POST', `/api/v1/projects/${pid}/deploy`, {});
    expect(dep1.body.ok).toBe(true);

    writeFileSync(indexHtml, '<h1>Release Two</h1>\n', 'utf8');
    const dep2 = await apiJson<{ ok: boolean }>(ts, 'POST', `/api/v1/projects/${pid}/deploy`, {});
    expect(dep2.body.ok).toBe(true);

    const relList = await apiJson<{ ok: boolean; releases: Array<{ id: string }> }>(
      ts,
      'GET',
      `/api/v1/projects/${pid}/releases`,
    );
    expect(relList.status).toBe(200);
    expect(relList.body.releases).toHaveLength(2);

    const rb = await apiJson<{ ok: boolean; releaseId: string }>(
      ts,
      'POST',
      `/api/v1/projects/${pid}/rollback`,
      {},
    );
    expect(rb.status).toBe(200);
    expect(rb.body.ok).toBe(true);
    expect(rb.body.releaseId).toBe(relList.body.releases[1]!.id);
    expect(readFileSync(indexHtml, 'utf8')).toBe('<h1>Release One</h1>\n');
  });

  it('streams incremental tail -F log events on GET /api/v1/logs/stream when executeEnabled', async () => {
    ts = await startTestServer();

    const created = await apiJson<{ project: { id: string; homeDir: string } }>(
      ts,
      'POST',
      '/api/v1/projects',
      {
        name: 'stream-log-app',
        domain: 'stream-log.local',
        runtime: 'static',
      },
    );
    expect(created.status).toBe(201);
    vi.spyOn(ts.ctx.host, 'executeEnabled').mockReturnValue(true);
    const pid = created.body.project.id;
    const logFile = join(created.body.project.homeDir, 'logs', 'app.out.log');
    mkdirSync(join(created.body.project.homeDir, 'logs'), { recursive: true });
    writeFileSync(logFile, 'boot line 1\n', 'utf8');

    const ac = new AbortController();
    const res = await fetch(
      `${ts.baseUrl}/api/v1/logs/stream?source=${encodeURIComponent(`project:${pid}:app.out.log`)}&lines=20`,
      {
        headers: { authorization: `Bearer ${ts.token}`, accept: 'text/event-stream' },
        signal: ac.signal,
      },
    );
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let collected = '';

    // Append a live line while stream is open
    setTimeout(() => {
      try {
        appendFileSync(logFile, 'incremental line 2 password=supersecret\n', 'utf8');
      } catch {
        /* ignore */
      }
    }, 250);

    const deadline = Date.now() + 4_000;
    while (Date.now() < deadline) {
      const { done, value } = await reader.read();
      if (done) break;
      collected += dec.decode(value, { stream: true });
      if (collected.includes('incremental line 2')) break;
    }
    ac.abort();

    expect(collected).toContain('event: log');
    expect(collected).toContain('boot line 1');
    expect(collected).toContain('incremental line 2');
    // Secret masking active on streamed lines
    expect(collected).toContain('password=***');
    expect(collected).not.toContain('supersecret');
  });
});
