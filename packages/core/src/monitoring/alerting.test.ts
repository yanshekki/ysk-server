import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonStore } from '../db/store.js';
import type { HostExecutor, RunResult } from '../host/executor.js';
import {
  ALERT_CHANNELS_SETTINGS_KEY,
  deleteAlertChannel,
  evaluateAndDispatchAlerts,
  listAlertChannelsPublic,
  sendTestAlert,
  upsertAlertChannel,
} from './alerting.js';

function empty(extra?: Partial<RunResult>): RunResult {
  return { stdout: '', stderr: '', exitCode: 0, argv: [], dryRun: false, ...extra };
}

function mockHost(failedUnitsStdout = ''): HostExecutor {
  return {
    executeEnabled: () => true,
    isRoot: () => true,
    pathExists: () => false,
    readFile: async () => '',
    listDir: async () => [],
    writeFile: async () => {},
    deletePath: async () => {},
    mkdirp: async () => {},
    sysInfo: async () => ({}),
    serviceStatus: async () => empty(),
    runCommand: async (argv) => {
      if (argv[0] === 'systemctl' && argv.includes('--state=failed')) {
        return empty({ stdout: failedUnitsStdout });
      }
      return empty();
    },
  };
}

describe('proactive outbound alerting', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) {
      const d = dirs.pop();
      if (d) rmSync(d, { recursive: true, force: true });
    }
  });

  function setup() {
    const dir = mkdtempSync(join(tmpdir(), 'ysk-alerts-'));
    dirs.push(dir);
    const db = new JsonStore(join(dir, 'ysk.json'));
    return { dir, db };
  }

  it('encrypts channel secrets at rest, masks public view, and signs webhook payloads with HMAC-SHA256', async () => {
    const { dir, db } = setup();

    const tg = upsertAlertChannel({
      db,
      dataDir: dir,
      channel: {
        name: 'Ops Telegram',
        kind: 'telegram',
        botToken: '123456789:ABCDEF_secret_telegram_token_1234',
        chatId: '-10099887766',
      },
    });
    expect(tg.botTokenMasked).toBe('***1234');
    expect(tg.chatId).toBe('-10099887766');

    const wh = upsertAlertChannel({
      db,
      dataDir: dir,
      channel: {
        name: 'Signed Webhook',
        kind: 'webhook',
        url: 'https://alerts.example.com/hooks/ysk-prod',
        secret: 'my-hmac-signing-secret',
      },
    });
    expect(wh.secretSet).toBe(true);
    expect(wh.urlMasked).toContain('https://alerts.example.com/');
    expect(wh.urlMasked).toContain('***');

    // Verify raw persisted JSON never stores plaintext tokens/secrets
    const rawJson = db.snapshot.settings[ALERT_CHANNELS_SETTINGS_KEY] ?? '';
    expect(rawJson).toContain('yskenc:v1:');
    expect(rawJson).not.toContain('ABCDEF_secret_telegram_token_1234');
    expect(rawJson).not.toContain('my-hmac-signing-secret');

    const listed = listAlertChannelsPublic(db, dir);
    expect(listed).toHaveLength(2);

    const calls: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      calls.push({
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: String(init?.body ?? ''),
      });
      return new Response('ok', { status: 200 });
    };

    const testRes = await sendTestAlert({
      db,
      dataDir: dir,
      channelId: wh.id,
      message: 'Hello from unit test',
      fetchImpl: fakeFetch,
    });
    expect(testRes.ok).toBe(true);
    expect(testRes.sent).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://alerts.example.com/hooks/ysk-prod');

    const expectedSig =
      'sha256=' +
      createHmac('sha256', 'my-hmac-signing-secret').update(calls[0]!.body).digest('hex');
    expect(calls[0]!.headers['X-YSK-Signature']).toBe(expectedSig);

    expect(deleteAlertChannel({ db, id: tg.id })).toBe(true);
    expect(listAlertChannelsPublic(db, dir)).toHaveLength(1);
  });

  it('rejects cloud metadata SSRF targets', () => {
    const { dir, db } = setup();
    expect(() =>
      upsertAlertChannel({
        db,
        dataDir: dir,
        channel: {
          name: 'Bad IMDS',
          kind: 'slack',
          webhookUrl: 'http://169.254.169.254/latest/meta-data/',
        },
      }),
    ).toThrow();
  });

  it('evaluates Disk>=85%, CPU>=90%, Mem>=90%, SSL<=14d, failed systemd units and enforces 30m cooldown', async () => {
    const { dir, db } = setup();
    upsertAlertChannel({
      db,
      dataDir: dir,
      channel: {
        name: 'Discord Ops',
        kind: 'discord',
        webhookUrl: 'https://discord.com/api/webhooks/123/abcdef9876',
      },
    });

    const nowMs = Date.parse('2026-12-08T08:00:00Z');
    db.snapshot.certificates.push({
      id: 'c1',
      domain: 'expiring.example.com',
      expires_at: new Date(nowMs + 5 * 86_400_000).toISOString(),
    });

    let postCount = 0;
    const fakeFetch: typeof fetch = async () => {
      postCount += 1;
      return new Response(null, { status: 204 });
    };

    const host = mockHost('nginx.service loaded failed failed A high performance web server\n');
    const metricsOverride = {
      at: new Date(nowMs).toISOString(),
      loadavg: [3.8, 3.0, 2.5] as [number, number, number],
      cpuCount: 4, // 3.8 / 4 = 95% >= 90%
      memory: {
        total: 1000,
        free: 50,
        available: 60, // 94% >= 90%
        usedRatio: 0.95,
      },
      uptimeSec: 3600,
      disk: {
        path: '/',
        total: 1000,
        free: 100,
        usedRatio: 0.9, // 90% >= 85%
      },
      alerts: [],
    };

    const first = await evaluateAndDispatchAlerts({
      db,
      host,
      dataDir: dir,
      nowMs,
      metricsOverride,
      fetchImpl: fakeFetch,
    });
    expect(first.ok).toBe(true);
    const keys = first.dispatched.map((e) => e.key);
    expect(keys).toContain('cpu:high');
    expect(keys).toContain('memory:high');
    expect(keys).toContain('disk:/');
    expect(keys).toContain('ssl:expiring.example.com');
    expect(keys).toContain('systemd:nginx.service');
    expect(postCount).toBe(5);

    // Within 30-minute cooldown -> all 5 suppressed
    const second = await evaluateAndDispatchAlerts({
      db,
      host,
      dataDir: dir,
      nowMs: nowMs + 10 * 60_000,
      metricsOverride,
      fetchImpl: fakeFetch,
    });
    expect(second.dispatched).toHaveLength(0);
    expect(second.suppressedByCooldown).toHaveLength(5);
    expect(postCount).toBe(5);

    // After 31 minutes -> dispatches again
    const third = await evaluateAndDispatchAlerts({
      db,
      host,
      dataDir: dir,
      nowMs: nowMs + 31 * 60_000,
      metricsOverride,
      fetchImpl: fakeFetch,
    });
    expect(third.dispatched).toHaveLength(5);
    expect(postCount).toBe(10);
  });
});
