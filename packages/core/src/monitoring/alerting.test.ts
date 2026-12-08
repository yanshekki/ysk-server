import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonStore } from '../db/store.js';
import type { HostExecutor, RunResult } from '../host/executor.js';
import {
  buildValidatorInstance,
  upsertValidatorInstance,
} from '../hosting/validators/store.js';
import {
  ALERT_CHANNELS_SETTINGS_KEY,
  deleteAlertChannel,
  evaluateAndDispatchAlerts,
  evaluateProactiveAlerts,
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

  it('evaluates validator proactive alerts: OOMKilled, 0 peers, 15m height stall, and Cardano KES <= 7d', async () => {
    const { dir, db } = setup();
    const nowMs = Date.parse('2026-12-08T12:00:00.000Z');

    const solInst = upsertValidatorInstance(dir, {
      ...buildValidatorInstance({
        dataDir: dir,
        chain: 'sol',
        network: 'mainnet-beta',
        profile: 'validator-ready',
        slug: 'oom1',
        ports: { rpc: 8899, p2p: 8001 },
      }),
      desiredState: 'running',
    });

    const adaInst = upsertValidatorInstance(dir, {
      ...buildValidatorInstance({
        dataDir: dir,
        chain: 'ada',
        network: 'mainnet',
        profile: 'validator-ready',
        slug: 'pool1',
        ports: { metrics: 12798, p2p: 3001 },
      }),
      desiredState: 'running',
    });

    const host: HostExecutor = {
      ...mockHost(),
      runCommand: async (argv) => {
        if (argv[0] === 'docker' && argv.includes('ps')) {
          if (argv.some((a) => a.includes(solInst.id))) {
            return empty({
              stdout: `${JSON.stringify({ State: 'exited', Status: 'Exited (137) 1 minute ago', ExitCode: 137 })}\n`,
            });
          }
          if (argv.some((a) => a.includes(adaInst.id))) {
            return empty({
              stdout: `${JSON.stringify({ State: 'running', Status: 'Up 2 hours', ExitCode: 0 })}\n`,
            });
          }
        }
        return empty();
      },
    };

    const adaMetricsText = [
      'cardano_node_metrics_connectedPeers_int 0',
      'cardano_node_metrics_blockNum_int 11223344',
      'cardano_node_metrics_remainingKESPeriods_int 3', // 3 * 1.5d = 4.5d <= 7d
    ].join('\n');

    const probeFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes(':12798/metrics')) {
        return new Response(adaMetricsText, { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    const healthyHostMetrics = {
      uptimeSec: 1000,
      cpuCount: 4,
      loadavg: [0.2, 0.2, 0.2] as [number, number, number],
      memory: { total: 1000, free: 800, available: 800, usedRatio: 0.2 },
      disk: { path: '/', total: 1000, free: 800, usedRatio: 0.2 },
      alerts: [],
    };

    // First evaluation at t=0: records initial tipHeight 11223344, emits OOM + 0 peers + KES expiry
    const first = await evaluateProactiveAlerts({
      db,
      host,
      dataDir: dir,
      nowMs,
      metricsOverride: healthyHostMetrics,
      probeFetchImpl: probeFetch,
    });
    const firstKeys = first.map((e) => e.key);
    expect(firstKeys).toContain(`validator:oom:${solInst.id}`);
    expect(firstKeys).toContain(`validator:no-peers:${adaInst.id}`);
    expect(firstKeys).toContain(`validator:kes:${adaInst.id}`);
    expect(firstKeys).not.toContain(`validator:stalled:${adaInst.id}`);

    // Second evaluation at t=+16m with unchanged height 11223344 -> emits stalled alert!
    const second = await evaluateProactiveAlerts({
      db,
      host,
      dataDir: dir,
      nowMs: nowMs + 16 * 60_000,
      metricsOverride: healthyHostMetrics,
      probeFetchImpl: probeFetch,
    });
    const secondKeys = second.map((e) => e.key);
    expect(secondKeys).toContain(`validator:stalled:${adaInst.id}`);
  });
});
