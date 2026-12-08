/**
 * Phase 4: Proactive Outbound Alerting Channels
 * - Supports `telegram`, `slack`, `discord`, and generic `webhook` (with optional HMAC-SHA256 `X-YSK-Signature`)
 * - Persists channels in `db.snapshot.settings['alert_channels_json']` with AES-256-GCM at-rest encryption (`yskenc:v1:`)
 *   and masked read DTOs
 * - `sendTestAlert()` and periodic `evaluateAndDispatchAlerts()` covering:
 *   * Disk usage >= 85%
 *   * CPU load >= 90%
 *   * Memory usage >= 90%
 *   * SSL certificate expiry <= 14 days
 *   * Failed critical systemd services
 *   with 30-minute per-alert-key cooldown deduplication.
 */

import { createHmac, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { ErrorCodes, YskError } from 'ysk-server-shared';
import type { YskDatabase } from '../db/database.js';
import type { HostExecutor } from '../host/executor.js';
import { parseCertExpiryFromPath } from '../hosting/ssl-certs.js';
import { assertSafeOutboundUrl } from '../net/ssrf.js';
import {
  decryptPrivateKey,
  encryptPrivateKey,
  resolveMasterKey,
} from '../security/ssh-identity/crypto.js';
import { collectDiskMounts, collectMetrics, type MetricsSnapshot } from './metrics.js';

export const ALERT_CHANNELS_SETTINGS_KEY = 'alert_channels_json';
export const ALERT_COOLDOWNS_SETTINGS_KEY = 'alert_cooldowns_json';
export const DEFAULT_ALERT_COOLDOWN_MS = 30 * 60_000; // 30 minutes
const ENC_PREFIX = 'yskenc:v1:';

export type AlertChannelKind = 'telegram' | 'slack' | 'discord' | 'webhook';

export interface StoredAlertChannel {
  id: string;
  name: string;
  kind: AlertChannelKind;
  enabled: boolean;
  /** Telegram */
  botToken?: string;
  chatId?: string;
  /** Slack / Discord */
  webhookUrl?: string;
  /** Generic Webhook */
  url?: string;
  secret?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AlertChannelPublic {
  id: string;
  name: string;
  kind: AlertChannelKind;
  enabled: boolean;
  chatId?: string;
  botTokenMasked?: string;
  webhookUrlMasked?: string;
  urlMasked?: string;
  secretSet: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlertChannelInput {
  id?: string;
  name: string;
  kind: AlertChannelKind;
  enabled?: boolean;
  botToken?: string;
  chatId?: string;
  webhookUrl?: string;
  url?: string;
  secret?: string;
}

export type ProactiveAlertSeverity = 'warn' | 'critical';

export interface ProactiveAlertEvent {
  key: string;
  severity: ProactiveAlertSeverity;
  category: 'disk' | 'cpu' | 'memory' | 'ssl' | 'systemd' | 'test';
  title: string;
  message: string;
  details?: Record<string, unknown>;
  at: string;
}

const CRITICAL_SYSTEMD_SERVICES = new Set([
  'nginx.service',
  'ssh.service',
  'sshd.service',
  'fail2ban.service',
  'mariadb.service',
  'mysql.service',
  'postgresql.service',
  'redis-server.service',
  'redis.service',
  'postfix.service',
  'dovecot.service',
  'pdns.service',
  'ysk-server.service',
]);

function encryptSecret(value: string, channelId: string, dataDir?: string): string {
  if (!value) return '';
  if (value.startsWith(ENC_PREFIX)) return value;
  if (!dataDir) return value;
  const { key } = resolveMasterKey(dataDir);
  return `${ENC_PREFIX}${encryptPrivateKey(key, `alert-channel:${channelId}`, value)}`;
}

function decryptSecret(value: string | undefined, channelId: string, dataDir?: string): string {
  if (!value) return '';
  if (!value.startsWith(ENC_PREFIX)) return value;
  if (!dataDir) {
    throw new YskError(
      ErrorCodes.INTERNAL,
      'dataDir required to decrypt alert channel secret',
      { httpStatus: 500 },
    );
  }
  const { key } = resolveMasterKey(dataDir);
  return decryptPrivateKey(key, `alert-channel:${channelId}`, value.slice(ENC_PREFIX.length));
}

function maskToken(raw: string): string {
  if (!raw) return '';
  if (raw.length <= 6) return '***';
  return `***${raw.slice(-4)}`;
}

function maskUrl(raw: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    const tail = u.pathname.length > 6 ? `***${u.pathname.slice(-4)}` : '/***';
    return `${u.origin}/${tail.replace(/^\/+/, '')}`;
  } catch {
    return maskToken(raw);
  }
}

function isMaskedPlaceholder(v: string | undefined): boolean {
  if (!v) return true;
  return v.includes('***');
}

function loadRawChannels(db: YskDatabase): StoredAlertChannel[] {
  const raw = db.snapshot.settings?.[ALERT_CHANNELS_SETTINGS_KEY];
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAlertChannel =>
        Boolean(item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'),
    );
  } catch {
    return [];
  }
}

function saveRawChannels(db: YskDatabase, channels: StoredAlertChannel[]): void {
  db.snapshot.settings[ALERT_CHANNELS_SETTINGS_KEY] = JSON.stringify(channels);
  db.persist();
}

function resolveChannel(row: StoredAlertChannel, dataDir?: string): StoredAlertChannel {
  return {
    ...row,
    botToken: row.botToken ? decryptSecret(row.botToken, row.id, dataDir) : undefined,
    webhookUrl: row.webhookUrl ? decryptSecret(row.webhookUrl, row.id, dataDir) : undefined,
    url: row.url ? decryptSecret(row.url, row.id, dataDir) : undefined,
    secret: row.secret ? decryptSecret(row.secret, row.id, dataDir) : undefined,
  };
}

function toPublicChannel(row: StoredAlertChannel, dataDir?: string): AlertChannelPublic {
  let resolved = row;
  try {
    resolved = resolveChannel(row, dataDir);
  } catch {
    /* fall back to generic mask if master key unavailable */
  }
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    enabled: row.enabled !== false,
    ...(row.chatId ? { chatId: row.chatId } : {}),
    ...(row.botToken
      ? { botTokenMasked: row.botToken.startsWith(ENC_PREFIX) && resolved === row ? '***encrypted***' : maskToken(resolved.botToken ?? '') }
      : {}),
    ...(row.webhookUrl
      ? { webhookUrlMasked: row.webhookUrl.startsWith(ENC_PREFIX) && resolved === row ? '***encrypted***' : maskUrl(resolved.webhookUrl ?? '') }
      : {}),
    ...(row.url
      ? { urlMasked: row.url.startsWith(ENC_PREFIX) && resolved === row ? '***encrypted***' : maskUrl(resolved.url ?? '') }
      : {}),
    secretSet: Boolean(row.secret),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listAlertChannelsPublic(
  db: YskDatabase,
  dataDir?: string,
): AlertChannelPublic[] {
  return loadRawChannels(db).map((c) => toPublicChannel(c, dataDir));
}

export function upsertAlertChannel(input: {
  db: YskDatabase;
  dataDir?: string;
  channel: AlertChannelInput;
}): AlertChannelPublic {
  const c = input.channel;
  const kind = String(c?.kind ?? '').trim().toLowerCase() as AlertChannelKind;
  if (kind !== 'telegram' && kind !== 'slack' && kind !== 'discord' && kind !== 'webhook') {
    throw new YskError(
      ErrorCodes.VALIDATION,
      'Invalid alert channel kind (expected telegram, slack, discord, or webhook)',
      { httpStatus: 400 },
    );
  }
  const name = String(c?.name ?? '').replace(/[\r\n\0]+/g, '').trim().slice(0, 80);
  if (!name) {
    throw new YskError(ErrorCodes.VALIDATION, 'Channel name is required', { httpStatus: 400 });
  }

  const all = loadRawChannels(input.db);
  const existingIdx = c.id ? all.findIndex((x) => x.id === c.id) : -1;
  const existing = existingIdx >= 0 ? all[existingIdx] : undefined;
  const existingResolved = existing ? resolveChannel(existing, input.dataDir) : undefined;

  const id = existing?.id ?? (c.id && /^[A-Za-z0-9_-]{1,48}$/.test(c.id) ? c.id : randomUUID());
  const now = new Date().toISOString();

  let botTokenPlain: string | undefined;
  let chatId: string | undefined;
  let webhookUrlPlain: string | undefined;
  let urlPlain: string | undefined;
  let secretPlain: string | undefined;

  if (kind === 'telegram') {
    const rawToken = !isMaskedPlaceholder(c.botToken)
      ? String(c.botToken ?? '').trim()
      : existingResolved?.botToken ?? '';
    const rawChat = String(c.chatId ?? existing?.chatId ?? '').trim();
    if (!rawToken || !/^\d+:[A-Za-z0-9_-]{10,}$/.test(rawToken)) {
      throw new YskError(ErrorCodes.VALIDATION, 'Valid Telegram botToken is required', {
        httpStatus: 400,
      });
    }
    if (!rawChat || !/^-?[A-Za-z0-9_@]{1,64}$/.test(rawChat)) {
      throw new YskError(ErrorCodes.VALIDATION, 'Valid Telegram chatId is required', {
        httpStatus: 400,
      });
    }
    botTokenPlain = rawToken;
    chatId = rawChat;
  } else if (kind === 'slack' || kind === 'discord') {
    const rawWebhook = !isMaskedPlaceholder(c.webhookUrl ?? c.url)
      ? String(c.webhookUrl ?? c.url ?? '').trim()
      : existingResolved?.webhookUrl ?? '';
    if (!rawWebhook) {
      throw new YskError(ErrorCodes.VALIDATION, `${kind} webhookUrl is required`, {
        httpStatus: 400,
      });
    }
    assertSafeOutboundUrl(rawWebhook, { field: 'webhookUrl' });
    webhookUrlPlain = rawWebhook;
  } else {
    const rawUrl = !isMaskedPlaceholder(c.url ?? c.webhookUrl)
      ? String(c.url ?? c.webhookUrl ?? '').trim()
      : existingResolved?.url ?? '';
    if (!rawUrl) {
      throw new YskError(ErrorCodes.VALIDATION, 'Webhook url is required', { httpStatus: 400 });
    }
    assertSafeOutboundUrl(rawUrl, { field: 'url' });
    urlPlain = rawUrl;
    if (c.secret === '') {
      secretPlain = undefined;
    } else if (!isMaskedPlaceholder(c.secret)) {
      secretPlain = String(c.secret).trim() || undefined;
    } else {
      secretPlain = existingResolved?.secret;
    }
  }

  const stored: StoredAlertChannel = {
    id,
    name,
    kind,
    enabled: c.enabled !== undefined ? Boolean(c.enabled) : (existing?.enabled ?? true),
    ...(botTokenPlain ? { botToken: encryptSecret(botTokenPlain, id, input.dataDir) } : {}),
    ...(chatId ? { chatId } : {}),
    ...(webhookUrlPlain ? { webhookUrl: encryptSecret(webhookUrlPlain, id, input.dataDir) } : {}),
    ...(urlPlain ? { url: encryptSecret(urlPlain, id, input.dataDir) } : {}),
    ...(secretPlain ? { secret: encryptSecret(secretPlain, id, input.dataDir) } : {}),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  if (existingIdx >= 0) {
    all[existingIdx] = stored;
  } else {
    all.push(stored);
  }
  saveRawChannels(input.db, all);
  return toPublicChannel(stored, input.dataDir);
}

export function deleteAlertChannel(input: { db: YskDatabase; id: string }): boolean {
  const want = String(input.id ?? '').trim();
  if (!want) return false;
  const all = loadRawChannels(input.db);
  const next = all.filter((c) => c.id !== want);
  if (next.length === all.length) return false;
  saveRawChannels(input.db, next);
  return true;
}

function formatAlertText(event: ProactiveAlertEvent): string {
  const badge = event.severity === 'critical' ? '[CRITICAL]' : '[WARN]';
  return `${badge} YSK Server — ${event.title}\n${event.message}\nTime: ${event.at}`;
}

export async function dispatchAlertToChannel(
  channel: StoredAlertChannel,
  event: ProactiveAlertEvent,
  opts?: { dataDir?: string; fetchImpl?: typeof fetch },
): Promise<{
  channelId: string;
  name: string;
  kind: AlertChannelKind;
  ok: boolean;
  status?: number;
  error?: string;
}> {
  const f = opts?.fetchImpl ?? globalThis.fetch;
  try {
    const resolved = resolveChannel(channel, opts?.dataDir);
    const text = formatAlertText(event);
    let targetUrl: string;
    let bodyStr: string;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'YSK-Server-Alerting/1.0',
    };

    if (resolved.kind === 'telegram') {
      if (!resolved.botToken || !resolved.chatId) {
        return {
          channelId: channel.id,
          name: channel.name,
          kind: channel.kind,
          ok: false,
          error: 'Missing Telegram botToken or chatId',
        };
      }
      targetUrl = `https://api.telegram.org/bot${resolved.botToken}/sendMessage`;
      assertSafeOutboundUrl(targetUrl, { field: 'telegramUrl' });
      bodyStr = JSON.stringify({
        chat_id: resolved.chatId,
        text,
        disable_web_page_preview: true,
      });
    } else if (resolved.kind === 'slack') {
      targetUrl = String(resolved.webhookUrl ?? '');
      assertSafeOutboundUrl(targetUrl, { field: 'webhookUrl' });
      bodyStr = JSON.stringify({ text });
    } else if (resolved.kind === 'discord') {
      targetUrl = String(resolved.webhookUrl ?? '');
      assertSafeOutboundUrl(targetUrl, { field: 'webhookUrl' });
      bodyStr = JSON.stringify({ content: text });
    } else {
      targetUrl = String(resolved.url ?? '');
      assertSafeOutboundUrl(targetUrl, { field: 'url' });
      bodyStr = JSON.stringify({
        event: event.key,
        category: event.category,
        severity: event.severity,
        title: event.title,
        message: event.message,
        details: event.details ?? {},
        timestamp: event.at,
      });
      if (resolved.secret) {
        const sig = createHmac('sha256', resolved.secret).update(bodyStr).digest('hex');
        headers['X-YSK-Signature'] = `sha256=${sig}`;
      }
    }

    const res = await f(targetUrl, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(10_000),
    });
    const ok = res.status >= 200 && res.status < 300;
    return {
      channelId: channel.id,
      name: channel.name,
      kind: channel.kind,
      ok,
      status: res.status,
      ...(ok ? {} : { error: `HTTP ${res.status}` }),
    };
  } catch (e) {
    return {
      channelId: channel.id,
      name: channel.name,
      kind: channel.kind,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

export async function sendTestAlert(input: {
  db: YskDatabase;
  dataDir?: string;
  channelId?: string;
  message?: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  sent: number;
  failed: number;
  results: Array<{
    channelId: string;
    name: string;
    kind: AlertChannelKind;
    ok: boolean;
    status?: number;
    error?: string;
  }>;
}> {
  const all = loadRawChannels(input.db);
  const targets = input.channelId
    ? all.filter((c) => c.id === input.channelId)
    : all.filter((c) => c.enabled !== false);
  if (targets.length === 0) {
    throw new YskError(
      ErrorCodes.NOT_FOUND,
      input.channelId ? `Alert channel not found: ${input.channelId}` : 'No enabled alert channels configured',
      { httpStatus: 404 },
    );
  }
  const event: ProactiveAlertEvent = {
    key: 'test:ping',
    category: 'test',
    severity: 'warn',
    title: 'Test Alert',
    message:
      input.message?.trim() ||
      'Proactive outbound alerting channel verification from YSK Server.',
    at: new Date().toISOString(),
  };

  const results = await Promise.all(
    targets.map((ch) =>
      dispatchAlertToChannel(ch, event, {
        dataDir: input.dataDir,
        fetchImpl: input.fetchImpl,
      }),
    ),
  );
  const sent = results.filter((r) => r.ok).length;
  const failed = results.length - sent;
  return {
    ok: failed === 0 && sent > 0,
    sent,
    failed,
    results,
  };
}

export async function evaluateProactiveAlerts(input: {
  db: YskDatabase;
  host: HostExecutor;
  dataDir?: string;
  metricsOverride?: MetricsSnapshot;
  nowMs?: number;
}): Promise<ProactiveAlertEvent[]> {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const events: ProactiveAlertEvent[] = [];

  const snap = input.metricsOverride ?? collectMetrics();

  // 1. CPU >= 90%
  const cpuCount = Math.max(1, snap.cpuCount || 1);
  const load1 = Number(snap.loadavg?.[0] ?? 0);
  const cpuRatio = load1 / cpuCount;
  if (cpuRatio >= 0.9) {
    const pct = Math.round(cpuRatio * 1000) / 10;
    events.push({
      key: 'cpu:high',
      category: 'cpu',
      severity: cpuRatio >= 0.95 ? 'critical' : 'warn',
      title: `High CPU load (${pct}%)`,
      message: `1-minute load average is ${load1.toFixed(2)} across ${cpuCount} core(s) (${pct}% >= 90%).`,
      details: { load1, cpuCount, cpuPct: pct },
      at: nowIso,
    });
  }

  // 2. Memory >= 90%
  const memTotal = Number(snap.memory?.total ?? 0);
  const memRatio =
    memTotal > 0 && snap.memory?.available != null
      ? 1 - snap.memory.available / memTotal
      : Number(snap.memory?.usedRatio ?? 0);
  if (memRatio >= 0.9) {
    const pct = Math.round(memRatio * 1000) / 10;
    events.push({
      key: 'memory:high',
      category: 'memory',
      severity: memRatio >= 0.95 ? 'critical' : 'warn',
      title: `High memory usage (${pct}%)`,
      message: `Host memory utilization reached ${pct}% (>= 90% threshold).`,
      details: { memoryPct: pct },
      at: nowIso,
    });
  }

  // 3. Disk >= 85%
  const seenMounts = new Set<string>();
  if (snap.disk && snap.disk.usedRatio >= 0.85) {
    const mount = snap.disk.path || '/';
    seenMounts.add(mount);
    const pct = Math.round(snap.disk.usedRatio * 1000) / 10;
    events.push({
      key: `disk:${mount}`,
      category: 'disk',
      severity: snap.disk.usedRatio >= 0.92 ? 'critical' : 'warn',
      title: `Disk usage high on ${mount} (${pct}%)`,
      message: `Filesystem ${mount} is ${pct}% full (>= 85% threshold).`,
      details: { mount, diskPct: pct },
      at: nowIso,
    });
  }
  if (!input.metricsOverride && input.host.executeEnabled()) {
    try {
      const { mounts } = await collectDiskMounts(input.host);
      for (const m of mounts) {
        if (seenMounts.has(m.mount)) continue;
        if (m.usedRatio >= 0.85) {
          seenMounts.add(m.mount);
          const pct = Math.round(m.usedRatio * 1000) / 10;
          events.push({
            key: `disk:${m.mount}`,
            category: 'disk',
            severity: m.usedRatio >= 0.92 ? 'critical' : 'warn',
            title: `Disk usage high on ${m.mount} (${pct}%)`,
            message: `Filesystem ${m.mount} (${m.filesystem}) is ${pct}% full (>= 85% threshold).`,
            details: { mount: m.mount, filesystem: m.filesystem, diskPct: pct },
            at: nowIso,
          });
        }
      }
    } catch {
      /* best-effort */
    }
  }

  // 4. SSL expiry <= 14 days
  for (const cert of input.db.snapshot.certificates ?? []) {
    const domain = String(cert.domain ?? '').trim();
    if (!domain) continue;
    let exp = cert.expires_at ? String(cert.expires_at) : null;
    if (!exp && cert.fullchain_path && existsSync(String(cert.fullchain_path))) {
      exp = parseCertExpiryFromPath(String(cert.fullchain_path));
    }
    if (!exp) continue;
    const expMs = Date.parse(exp);
    if (!Number.isFinite(expMs)) continue;
    const days = Math.floor((expMs - nowMs) / 86_400_000);
    if (days <= 14) {
      events.push({
        key: `ssl:${domain}`,
        category: 'ssl',
        severity: days <= 3 ? 'critical' : 'warn',
        title:
          days < 0
            ? `SSL certificate expired for ${domain}`
            : `SSL certificate expiring in ${days}d (${domain})`,
        message: `Certificate for ${domain} expires at ${exp} (${days} day(s) remaining; <= 14d threshold).`,
        details: { domain, expiresAt: exp, daysRemaining: days },
        at: nowIso,
      });
    }
  }

  // 5. Failed critical systemd services
  if (input.host.executeEnabled()) {
    try {
      const r = await input.host.runCommand(
        [
          'systemctl',
          'list-units',
          '--state=failed',
          '--type=service',
          '--no-pager',
          '--no-legend',
          '--plain',
        ],
        { timeoutMs: 8_000 },
      );
      if (r.exitCode === 0 && r.stdout) {
        for (const line of r.stdout.split('\n')) {
          const trimmed = line.replace(/^[●*]\s*/, '').trim();
          if (!trimmed) continue;
          const unit = trimmed.split(/\s+/)[0] ?? '';
          if (
            CRITICAL_SYSTEMD_SERVICES.has(unit) ||
            unit.startsWith('php') && unit.endsWith('-fpm.service') ||
            unit.startsWith('ysk-project-') && unit.endsWith('.service')
          ) {
            events.push({
              key: `systemd:${unit}`,
              category: 'systemd',
              severity: 'critical',
              title: `Systemd service failed: ${unit}`,
              message: `Critical unit ${unit} is in failed state on host.`,
              details: { unit },
              at: nowIso,
            });
          }
        }
      }
    } catch {
      /* non-systemd host */
    }
  }

  return events;
}

function loadCooldownMap(db: YskDatabase): Record<string, number> {
  const raw = db.snapshot.settings?.[ALERT_COOLDOWNS_SETTINGS_KEY];
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function saveCooldownMap(db: YskDatabase, map: Record<string, number>, nowMs: number): void {
  // Prune entries older than 24h so settings never accumulate stale keys
  const cutoff = nowMs - 24 * 60 * 60_000;
  const pruned: Record<string, number> = {};
  for (const [k, ts] of Object.entries(map)) {
    if (ts >= cutoff) pruned[k] = ts;
  }
  db.snapshot.settings[ALERT_COOLDOWNS_SETTINGS_KEY] = JSON.stringify(pruned);
  db.persist();
}

export async function evaluateAndDispatchAlerts(input: {
  db: YskDatabase;
  host: HostExecutor;
  dataDir?: string;
  cooldownMs?: number;
  nowMs?: number;
  metricsOverride?: MetricsSnapshot;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  evaluated: ProactiveAlertEvent[];
  dispatched: ProactiveAlertEvent[];
  suppressedByCooldown: string[];
  results: Array<{ alertKey: string; channelId: string; ok: boolean; error?: string }>;
}> {
  const nowMs = input.nowMs ?? Date.now();
  const cooldownMs = Math.max(0, input.cooldownMs ?? DEFAULT_ALERT_COOLDOWN_MS);
  const channels = loadRawChannels(input.db).filter((c) => c.enabled !== false);
  const evaluated = await evaluateProactiveAlerts({
    db: input.db,
    host: input.host,
    dataDir: input.dataDir,
    metricsOverride: input.metricsOverride,
    nowMs,
  });

  if (evaluated.length === 0 || channels.length === 0) {
    return {
      ok: true,
      evaluated,
      dispatched: [],
      suppressedByCooldown: [],
      results: [],
    };
  }

  const cooldowns = loadCooldownMap(input.db);
  const dispatched: ProactiveAlertEvent[] = [];
  const suppressedByCooldown: string[] = [];
  const results: Array<{ alertKey: string; channelId: string; ok: boolean; error?: string }> = [];
  let cooldownChanged = false;

  for (const ev of evaluated) {
    const lastSent = cooldowns[ev.key];
    if (lastSent != null && nowMs - lastSent < cooldownMs) {
      suppressedByCooldown.push(ev.key);
      continue;
    }

    const sendRes = await Promise.all(
      channels.map((ch) =>
        dispatchAlertToChannel(ch, ev, {
          dataDir: input.dataDir,
          fetchImpl: input.fetchImpl,
        }),
      ),
    );
    let anySucceeded = false;
    for (const r of sendRes) {
      if (r.ok) anySucceeded = true;
      results.push({
        alertKey: ev.key,
        channelId: r.channelId,
        ok: r.ok,
        ...(r.error ? { error: r.error } : {}),
      });
    }
    if (anySucceeded) {
      dispatched.push(ev);
      cooldowns[ev.key] = nowMs;
      cooldownChanged = true;
    }
  }

  if (cooldownChanged) {
    saveCooldownMap(input.db, cooldowns, nowMs);
  }

  return {
    ok: results.every((r) => r.ok),
    evaluated,
    dispatched,
    suppressedByCooldown,
    results,
  };
}
