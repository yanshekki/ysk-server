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
import type { ValidatorInstanceDto } from 'ysk-server-shared';
import { ErrorCodes, YskError } from 'ysk-server-shared';
import type { YskDatabase } from '../db/database.js';
import type { HostExecutor } from '../host/executor.js';
import { parseCertExpiryFromPath } from '../hosting/ssl-certs.js';
import { ensureBtcRpcAuth } from '../hosting/validators/adapters/phase2.js';
import {
  composeFilePath,
  composeLogs,
  composeProjectName,
  composePsInfo,
} from '../hosting/validators/compose-runner.js';
import {
  isValidatorOomHint,
  pickValidatorContainerHint,
} from '../hosting/validators/runtime-status.js';
import { instanceDir, listValidatorInstances } from '../hosting/validators/store.js';
import { assertSafeOutboundUrl, safeOutboundFetch } from '../net/ssrf.js';
import {
  decryptPrivateKey,
  encryptPrivateKey,
  resolveMasterKey,
} from '../security/ssh-identity/crypto.js';
import { collectDiskMounts, collectMetrics, type MetricsSnapshot } from './metrics.js';

export const ALERT_CHANNELS_SETTINGS_KEY = 'alert_channels_json';
export const ALERT_COOLDOWNS_SETTINGS_KEY = 'alert_cooldowns_json';
export const VALIDATOR_TIP_TRACKER_SETTINGS_KEY = 'validator_tip_tracker_json';
export const VALIDATOR_STALL_THRESHOLD_MS = 15 * 60_000; // 15 minutes
export const CARDANO_KES_PERIOD_DAYS = 1.5; // 129,600 slots = 36 hours
export const CARDANO_KES_WARN_DAYS = 7;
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
  category: 'disk' | 'cpu' | 'memory' | 'ssl' | 'systemd' | 'validator' | 'test';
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

    const res = opts?.fetchImpl
      ? await f(targetUrl, {
          method: 'POST',
          headers,
          body: bodyStr,
          signal: AbortSignal.timeout(10_000),
        })
      : await safeOutboundFetch(
          targetUrl,
          { method: 'POST', headers, body: bodyStr, timeoutMs: 15_000 },
          { field: 'webhookUrl' },
        );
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

export interface ValidatorProbeSnapshot {
  peers: number | null;
  tipHeight: number | null;
  kesRemainingPeriods: number | null;
}

async function probeValidatorAlertTelemetry(
  inst: ValidatorInstanceDto,
  fetchFn: typeof fetch,
): Promise<ValidatorProbeSnapshot> {
  const out: ValidatorProbeSnapshot = {
    peers: null,
    tipHeight: null,
    kesRemainingPeriods: null,
  };
  try {
    if (inst.chain === 'ada') {
      const res = await fetchFn(`http://127.0.0.1:${inst.ports.metrics ?? 12798}/metrics`, {
        signal: AbortSignal.timeout(4_000),
      });
      if (res.ok) {
        const text = await res.text();
        const peerM =
          text.match(/cardano_node_metrics_connectedPeers_int\s+(\d+)/) ??
          text.match(/cardano_node_metrics_peersAsInt\s+(\d+)/);
        const tipM =
          text.match(/cardano_node_metrics_blockNum_int\s+(\d+)/) ??
          text.match(/cardano_node_metrics_slotNum_int\s+(\d+)/);
        const kesM = text.match(/cardano_node_metrics_remainingKESPeriods_int\s+(-?\d+)/);
        if (peerM) out.peers = Number(peerM[1]);
        if (tipM) out.tipHeight = Number(tipM[1]);
        if (kesM) out.kesRemainingPeriods = Number(kesM[1]);
      }
      return out;
    }
    if (inst.chain === 'eth') {
      const rpcUrl = `http://127.0.0.1:${inst.ports.rpc ?? 8545}`;
      const [blkRes, peerRes] = await Promise.all([
        fetchFn(rpcUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }),
        fetchFn(`http://127.0.0.1:${inst.ports.beacon ?? 5052}/eth/v1/node/peer_count`, {
          signal: AbortSignal.timeout(4_000),
        }).catch(() => null),
      ]);
      if (blkRes.ok) {
        const j = (await blkRes.json()) as { result?: string };
        if (typeof j.result === 'string') out.tipHeight = Number.parseInt(j.result, 16);
      }
      if (peerRes?.ok) {
        const pj = (await peerRes.json()) as { data?: { connected?: string | number } };
        if (pj.data?.connected != null) out.peers = Number(pj.data.connected);
      }
      return out;
    }
    if (inst.chain === 'avax') {
      const base = `http://127.0.0.1:${inst.ports.rpc ?? 9650}`;
      const [pRes, bRes] = await Promise.all([
        fetchFn(`${base}/ext/info`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'info.peers', params: {} }),
          signal: AbortSignal.timeout(4_000),
        }).catch(() => null),
        fetchFn(`${base}/ext/bc/C/rpc`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'eth_blockNumber', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }).catch(() => null),
      ]);
      if (pRes?.ok) {
        const pj = (await pRes.json()) as { result?: { numPeers?: string | number } };
        if (pj.result?.numPeers != null) out.peers = Number(pj.result.numPeers);
      }
      if (bRes?.ok) {
        const bj = (await bRes.json()) as { result?: string };
        if (typeof bj.result === 'string') out.tipHeight = Number.parseInt(bj.result, 16);
      }
      return out;
    }
    if (inst.chain === 'near') {
      const res = await fetchFn(`http://127.0.0.1:${inst.ports.rpc ?? 3030}/status`, {
        signal: AbortSignal.timeout(4_000),
      });
      if (res.ok) {
        const j = (await res.json()) as {
          sync_info?: { latest_block_height?: number };
          validators?: unknown[];
          num_active_peers?: number;
        };
        if (typeof j.sync_info?.latest_block_height === 'number') {
          out.tipHeight = j.sync_info.latest_block_height;
        }
        if (typeof j.num_active_peers === 'number') out.peers = j.num_active_peers;
      }
      return out;
    }
    if (inst.chain === 'btc') {
      const creds = ensureBtcRpcAuth(inst);
      const auth = Buffer.from(`${creds.user}:${creds.pass}`, 'utf8').toString('base64');
      const url = `http://127.0.0.1:${inst.ports.rpc ?? 8332}/`;
      const headers = { 'content-type': 'application/json', authorization: `Basic ${auth}` };
      const [cRes, nRes] = await Promise.all([
        fetchFn(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ jsonrpc: '1.0', id: 1, method: 'getblockchaininfo', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }),
        fetchFn(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ jsonrpc: '1.0', id: 2, method: 'getconnectioncount', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }).catch(() => null),
      ]);
      if (cRes.ok) {
        const cj = (await cRes.json()) as { result?: { blocks?: number } };
        if (typeof cj.result?.blocks === 'number') out.tipHeight = cj.result.blocks;
      }
      if (nRes?.ok) {
        const nj = (await nRes.json()) as { result?: number };
        if (typeof nj.result === 'number') out.peers = nj.result;
      }
      return out;
    }
    if (inst.chain === 'cosmos') {
      const base = `http://127.0.0.1:${inst.ports.rpc ?? 26657}`;
      const [sRes, nRes] = await Promise.all([
        fetchFn(`${base}/status`, { signal: AbortSignal.timeout(4_000) }),
        fetchFn(`${base}/net_info`, { signal: AbortSignal.timeout(4_000) }).catch(() => null),
      ]);
      if (sRes.ok) {
        const sj = (await sRes.json()) as {
          result?: { sync_info?: { latest_block_height?: string | number } };
        };
        const h = Number(sj.result?.sync_info?.latest_block_height);
        if (Number.isFinite(h)) out.tipHeight = h;
      }
      if (nRes?.ok) {
        const nj = (await nRes.json()) as { result?: { n_peers?: string | number } };
        const p = Number(nj.result?.n_peers);
        if (Number.isFinite(p)) out.peers = p;
      }
      return out;
    }
    if (inst.chain === 'sui') {
      const res = await fetchFn(`http://127.0.0.1:${inst.ports.rpc ?? 9000}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'sui_getLatestCheckpointSequenceNumber',
          params: [],
        }),
        signal: AbortSignal.timeout(4_000),
      });
      if (res.ok) {
        const j = (await res.json()) as { result?: string | number };
        const h = Number(j.result);
        if (Number.isFinite(h)) out.tipHeight = h;
      }
      return out;
    }
    if (inst.chain === 'aptos') {
      const res = await fetchFn(`http://127.0.0.1:${inst.ports.rpc ?? 8080}/v1`, {
        signal: AbortSignal.timeout(4_000),
      });
      if (res.ok) {
        const j = (await res.json()) as { block_height?: string | number };
        const h = Number(j.block_height);
        if (Number.isFinite(h)) out.tipHeight = h;
      }
      return out;
    }
    if (inst.chain === 'dot') {
      const url = `http://127.0.0.1:${inst.ports.rpc ?? 9944}`;
      const [hRes, bRes] = await Promise.all([
        fetchFn(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'system_health', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }),
        fetchFn(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'chain_getHeader', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }).catch(() => null),
      ]);
      if (hRes.ok) {
        const hj = (await hRes.json()) as { result?: { peers?: number } };
        if (typeof hj.result?.peers === 'number') out.peers = hj.result.peers;
      }
      if (bRes?.ok) {
        const bj = (await bRes.json()) as { result?: { number?: string } };
        if (typeof bj.result?.number === 'string') {
          out.tipHeight = Number.parseInt(bj.result.number, 16);
        }
      }
      return out;
    }
    if (inst.chain === 'sol') {
      const url = `http://127.0.0.1:${inst.ports.rpc ?? 8899}`;
      const [sRes, cRes] = await Promise.all([
        fetchFn(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSlot', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }),
        fetchFn(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'getClusterNodes', params: [] }),
          signal: AbortSignal.timeout(4_000),
        }).catch(() => null),
      ]);
      if (sRes.ok) {
        const sj = (await sRes.json()) as { result?: number };
        if (typeof sj.result === 'number') out.tipHeight = sj.result;
      }
      if (cRes?.ok) {
        const cj = (await cRes.json()) as { result?: unknown[] };
        if (Array.isArray(cj.result)) out.peers = Math.max(0, cj.result.length - 1);
      }
      return out;
    }
  } catch {
    /* unreachable RPC handled cleanly */
  }
  return out;
}

type TipTrackerMap = Record<string, { height: number; changedAtMs: number }>;

function loadTipTracker(db: YskDatabase): TipTrackerMap {
  const raw = db.snapshot.settings?.[VALIDATOR_TIP_TRACKER_SETTINGS_KEY];
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: TipTrackerMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (
        v &&
        typeof v === 'object' &&
        typeof (v as { height?: unknown }).height === 'number' &&
        typeof (v as { changedAtMs?: unknown }).changedAtMs === 'number'
      ) {
        out[k] = v as { height: number; changedAtMs: number };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function saveTipTracker(db: YskDatabase, map: TipTrackerMap): void {
  db.snapshot.settings[VALIDATOR_TIP_TRACKER_SETTINGS_KEY] = JSON.stringify(map);
  db.persist();
}

export async function evaluateProactiveAlerts(input: {
  db: YskDatabase;
  host: HostExecutor;
  dataDir?: string;
  metricsOverride?: MetricsSnapshot;
  nowMs?: number;
  probeFetchImpl?: typeof fetch;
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

  // 6. Blockchain validators: OOMKilled / crashed container, peers === 0, tip stall >= 15m, Cardano KES <= 7d
  if (input.dataDir && input.host.executeEnabled()) {
    const instances = listValidatorInstances(input.dataDir).filter(
      (v) => v.desiredState === 'running',
    );
    if (instances.length > 0) {
      const fetchFn = input.probeFetchImpl ?? globalThis.fetch;
      const tipTracker = loadTipTracker(input.db);
      const activeIds = new Set(instances.map((v) => v.id));
      let trackerChanged = false;
      for (const staleId of Object.keys(tipTracker)) {
        if (!activeIds.has(staleId)) {
          delete tipTracker[staleId];
          trackerChanged = true;
        }
      }

      for (const inst of instances) {
        const composeFile = composeFilePath(instanceDir(input.dataDir, inst.id));
        const project = composeProjectName(inst.id);
        const ps = await composePsInfo({ host: input.host, file: composeFile, project });
        const label = `${inst.slug} (${inst.chain}/${inst.network})`;

        if (!ps.running || ps.restarting) {
          let isOom = ps.exitCode === 137;
          if (!isOom && !ps.missing) {
            const logs = await composeLogs({
              host: input.host,
              file: composeFile,
              project,
              tail: 50,
            }).catch(() => ({ lines: [] as string[] }));
            const hint = pickValidatorContainerHint(logs.lines);
            if (hint && isValidatorOomHint(hint)) isOom = true;
          }
          if (isOom) {
            events.push({
              key: `validator:oom:${inst.id}`,
              category: 'validator',
              severity: 'critical',
              title: `Validator OOMKilled: ${label}`,
              message: `Container for validator ${label} was terminated by the Linux OOM killer (exit 137). Increase limits.memory in validator settings.`,
              details: { validatorId: inst.id, chain: inst.chain, network: inst.network },
              at: nowIso,
            });
          } else {
            events.push({
              key: `validator:down:${inst.id}`,
              category: 'validator',
              severity: 'critical',
              title: `Validator stopped unexpectedly: ${label}`,
              message: `Validator ${label} has desiredState=running but container is ${ps.restarting ? 'crash-looping' : 'not running'}.`,
              details: { validatorId: inst.id, chain: inst.chain, network: inst.network },
              at: nowIso,
            });
          }
          continue;
        }

        const probe = await probeValidatorAlertTelemetry(inst, fetchFn);
        if (probe.peers === 0) {
          events.push({
            key: `validator:no-peers:${inst.id}`,
            category: 'validator',
            severity: 'warn',
            title: `Validator has 0 peers: ${label}`,
            message: `Validator ${label} is running with 0 connected P2P peers. Check firewall/UFW P2P ports and upstream bootnodes.`,
            details: { validatorId: inst.id, chain: inst.chain, peers: 0 },
            at: nowIso,
          });
        }

        if (probe.tipHeight != null && Number.isFinite(probe.tipHeight) && probe.tipHeight > 0) {
          const prev = tipTracker[inst.id];
          if (!prev || prev.height !== probe.tipHeight) {
            tipTracker[inst.id] = { height: probe.tipHeight, changedAtMs: nowMs };
            trackerChanged = true;
          } else if (nowMs - prev.changedAtMs >= VALIDATOR_STALL_THRESHOLD_MS) {
            const stalledMin = Math.floor((nowMs - prev.changedAtMs) / 60_000);
            events.push({
              key: `validator:stalled:${inst.id}`,
              category: 'validator',
              severity: 'critical',
              title: `Validator block height stalled (${stalledMin}m): ${label}`,
              message: `Validator ${label} has remained at height/slot #${probe.tipHeight} for ${stalledMin} minutes (>= 15m threshold).`,
              details: {
                validatorId: inst.id,
                chain: inst.chain,
                tipHeight: probe.tipHeight,
                stalledMinutes: stalledMin,
              },
              at: nowIso,
            });
          }
        }

        if (inst.chain === 'ada' && probe.kesRemainingPeriods != null) {
          const remainingDays =
            Math.round(probe.kesRemainingPeriods * CARDANO_KES_PERIOD_DAYS * 10) / 10;
          if (remainingDays <= CARDANO_KES_WARN_DAYS) {
            events.push({
              key: `validator:kes:${inst.id}`,
              category: 'validator',
              severity: remainingDays <= 2 ? 'critical' : 'warn',
              title:
                remainingDays <= 0
                  ? `Cardano KES certificate EXPIRED: ${label}`
                  : `Cardano KES certificate expiring in ~${remainingDays}d: ${label}`,
              message: `Cardano block producer ${label} has ${probe.kesRemainingPeriods} remaining KES period(s) (~${remainingDays} days <= ${CARDANO_KES_WARN_DAYS}d threshold). Rotate KES key and operational certificate immediately.`,
              details: {
                validatorId: inst.id,
                remainingKesPeriods: probe.kesRemainingPeriods,
                remainingDays,
              },
              at: nowIso,
            });
          }
        }
      }

      if (trackerChanged) {
        saveTipTracker(input.db, tipTracker);
      }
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
  probeFetchImpl?: typeof fetch;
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
    probeFetchImpl: input.probeFetchImpl,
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
