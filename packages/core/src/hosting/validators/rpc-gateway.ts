/**
 * Multi-Chain Nginx HTTPS + WSS + API-Key RPC Gateway for Validator / RPC instances.
 * Publishes localhost-bound chain RPC/WS/REST ports behind a hardened Nginx vhost
 * with API-key authentication (Header + URL `/k/<key>`), rate-limiting, CORS, and TLS.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import {
  tl,
  type ValidatorInstanceDto,
  type ValidatorRpcGatewayAuthMode,
  type ValidatorRpcGatewayDetailDto,
  type ValidatorRpcGatewayDto,
} from 'ysk-server-shared';
import type { HostExecutor } from '../../host/executor.js';
import { normalizeIpOrCidr } from '../../net/ip.js';
import { sanitizeNginxServerNameToken } from '../nginx-ssl.js';
import { syncNginxConfigs, writeManagedNginxConf } from '../nginx-sync.js';
import { ensureBtcRpcAuth, readBtcRpcAuth } from './adapters/phase2.js';
import {
  appliedValidatorOp,
  blockedValidatorOp,
  failedValidatorOp,
  writtenValidatorOp,
  type ValidatorOpsResult,
} from './honesty.js';
import { getValidatorInstance, instanceDir, upsertValidatorInstance } from './store.js';

type StoredRpcGatewaySecret = {
  enabled: boolean;
  domain: string;
  ssl: boolean;
  authMode: ValidatorRpcGatewayAuthMode;
  apiKey: string;
  rateLimitRps: number;
  corsOrigins: string;
  allowIps?: string[];
  confPath?: string | null;
  updatedAt: string;
};

export function rpcGatewaySecretPath(dataDir: string, id: string): string {
  return join(instanceDir(dataDir, id), 'rpc-gateway.json');
}

export function rpcGatewayNginxConfName(id: string): string {
  const safe = String(id ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  return `val-rpc-${safe}.conf`;
}

export function generateRpcGatewayApiKey(): string {
  return `yskrpc_${randomBytes(24).toString('hex')}`;
}

export function maskRpcGatewayApiKey(key: string | null | undefined): string | null {
  const s = String(key ?? '').trim();
  if (!s || s.length < 16) return null;
  return `${s.slice(0, 11)}…${s.slice(-4)}`;
}

function loadStoredGateway(dataDir: string, id: string): StoredRpcGatewaySecret | null {
  const p = rpcGatewaySecretPath(dataDir, id);
  if (!existsSync(p)) return null;
  try {
    const raw = JSON.parse(readFileSync(p, 'utf8')) as Partial<StoredRpcGatewaySecret>;
    if (!raw || typeof raw !== 'object') return null;
    const apiKey =
      typeof raw.apiKey === 'string' && /^yskrpc_[0-9a-f]{32,64}$/i.test(raw.apiKey)
        ? raw.apiKey
        : generateRpcGatewayApiKey();
    const authMode: ValidatorRpcGatewayAuthMode = raw.authMode === 'public' ? 'public' : 'api-key';
    const rps = Number(raw.rateLimitRps);
    return {
      enabled: raw.enabled === true,
      domain: String(raw.domain ?? '').trim().toLowerCase(),
      ssl: raw.ssl !== false,
      authMode,
      apiKey,
      rateLimitRps: Number.isInteger(rps) && rps >= 1 && rps <= 5000 ? rps : 50,
      corsOrigins: sanitizeCorsOrigin(String(raw.corsOrigins ?? '')),
      allowIps: Array.isArray(raw.allowIps)
        ? raw.allowIps.map((x) => normalizeIpOrCidr(String(x))).filter((x): x is string => Boolean(x))
        : undefined,
      confPath: typeof raw.confPath === 'string' ? raw.confPath : null,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function saveStoredGateway(dataDir: string, id: string, state: StoredRpcGatewaySecret): void {
  const dir = instanceDir(dataDir, id);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const p = rpcGatewaySecretPath(dataDir, id);
  writeFileSync(p, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(dir, 0o700);
    chmodSync(p, 0o600);
  } catch {
    /* best-effort */
  }
}

function toSummaryDto(state: StoredRpcGatewaySecret | null): ValidatorRpcGatewayDto {
  if (!state) {
    return {
      enabled: false,
      domain: '',
      ssl: true,
      authMode: 'api-key',
      apiKeyMasked: null,
      rateLimitRps: 50,
      corsOrigins: '',
      updatedAt: null,
    };
  }
  return {
    enabled: state.enabled,
    domain: state.domain,
    ssl: state.ssl,
    authMode: state.authMode,
    apiKeyMasked: maskRpcGatewayApiKey(state.apiKey),
    rateLimitRps: state.rateLimitRps,
    corsOrigins: state.corsOrigins,
    allowIps: state.allowIps?.length ? state.allowIps : undefined,
    confPath: state.confPath ?? null,
    updatedAt: state.updatedAt,
  };
}

export function sanitizeCorsOrigin(raw: string): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s === '*') return '*';
  if (/[\r\n\0;{}'"\\$]/.test(s) || s.length > 256) return '';
  if (/^https?:\/\/[a-zA-Z0-9.:_-]+$/.test(s)) return s;
  return '';
}

function chainHttpSuffix(chain: string): string {
  if (chain === 'avax') return '/ext/bc/C/rpc';
  if (chain === 'aptos') return '/v1';
  return '';
}

function chainWsSuffix(chain: string, hasDedicatedWs: boolean): string | null {
  if (chain === 'avax') return '/ext/bc/C/ws';
  if (chain === 'cosmos') return '/websocket';
  if (chain === 'dot' || chain === 'ada') return '';
  if (hasDedicatedWs) return '/ws';
  return null;
}

export function resolveValidatorRpcEndpoints(
  inst: ValidatorInstanceDto,
  state: StoredRpcGatewaySecret | null,
  includeKeyInUrl = false,
): ValidatorRpcGatewayDetailDto['endpoints'] {
  const rpcPort = inst.ports.rpc ?? (inst.chain === 'ada' ? 1337 : null);
  const wsPort = inst.ports.ws ?? null;
  const localHttp =
    rpcPort && (inst.chain !== 'ada' || inst.profile === 'rpc')
      ? `http://127.0.0.1:${rpcPort}${chainHttpSuffix(inst.chain)}`
      : null;
  const localWs =
    wsPort != null
      ? `ws://127.0.0.1:${wsPort}`
      : rpcPort && (inst.chain === 'avax' || inst.chain === 'dot' || (inst.chain === 'ada' && inst.profile === 'rpc'))
        ? `ws://127.0.0.1:${rpcPort}${inst.chain === 'avax' ? '/ext/bc/C/ws' : ''}`
        : rpcPort && inst.chain === 'cosmos'
          ? `ws://127.0.0.1:${rpcPort}/websocket`
          : null;

  if (!state?.enabled || !state.domain) {
    return {
      http: null,
      ws: null,
      rest: inst.chain === 'cosmos' && inst.ports.rest && inst.profile === 'rpc' ? `http://127.0.0.1:${inst.ports.rest}` : null,
      beacon: inst.chain === 'eth' && inst.ports.beacon ? `http://127.0.0.1:${inst.ports.beacon}` : null,
      localHttp,
      localWs,
    };
  }
  const schemeHttp = state.ssl ? 'https' : 'http';
  const schemeWs = state.ssl ? 'wss' : 'ws';
  const keyPath =
    includeKeyInUrl && state.authMode === 'api-key' && state.apiKey ? `/k/${state.apiKey}` : '';
  const baseHttp = `${schemeHttp}://${state.domain}${keyPath}`;
  const baseWs = `${schemeWs}://${state.domain}${keyPath}`;
  const wsSuf = chainWsSuffix(inst.chain, Boolean(wsPort));
  return {
    http: `${baseHttp}${chainHttpSuffix(inst.chain)}`,
    ws: wsSuf != null ? `${baseWs}${wsSuf}` : null,
    rest:
      inst.chain === 'cosmos' && inst.ports.rest && inst.profile === 'rpc'
        ? `${baseHttp}/rest`
        : null,
    beacon: inst.chain === 'eth' && inst.ports.beacon ? `${baseHttp}/beacon` : null,
    localHttp,
    localWs,
  };
}

function sampleJsonRpcMethod(chain: string): { method: string; params: unknown[]; isRest?: boolean; path?: string } {
  if (chain === 'eth' || chain === 'avax') return { method: 'eth_blockNumber', params: [] };
  if (chain === 'sol') return { method: 'getHealth', params: [] };
  if (chain === 'sui') return { method: 'sui_getLatestCheckpointSequenceNumber', params: [] };
  if (chain === 'btc') return { method: 'getblockchaininfo', params: [] };
  if (chain === 'dot') return { method: 'system_health', params: [] };
  if (chain === 'near') return { method: 'status', params: [] };
  if (chain === 'ada') return { method: 'queryNetwork/tip', params: [] };
  if (chain === 'aptos') return { method: 'GET', params: [], isRest: true, path: '' };
  if (chain === 'cosmos') return { method: 'status', params: [] };
  return { method: 'eth_blockNumber', params: [] };
}

export function buildRpcGatewaySnippets(
  inst: ValidatorInstanceDto,
  state: StoredRpcGatewaySecret | null,
  revealSecret = true,
): ValidatorRpcGatewayDetailDto['snippets'] {
  const headerEnds = resolveValidatorRpcEndpoints(inst, state, false);
  const pathEnds = resolveValidatorRpcEndpoints(inst, state, revealSecret);
  const url = headerEnds.http ?? headerEnds.localHttp ?? 'http://127.0.0.1:8545';
  const wsUrl = pathEnds.ws ?? headerEnds.localWs ?? '';
  const key =
    state?.enabled && state.authMode === 'api-key'
      ? revealSecret
        ? state.apiKey
        : '<YOUR_YSK_RPC_KEY>'
      : '';
  const sample = sampleJsonRpcMethod(inst.chain);
  const authHeaderCurl = key ? ` \\\n  -H "X-YSK-RPC-Key: ${key}"` : '';
  const curl = sample.isRest
    ? `curl -fsSL "${url}"${authHeaderCurl}`
    : `curl -fsSL -X POST "${url}" \\\n  -H "Content-Type: application/json"${authHeaderCurl} \\\n  -d '${JSON.stringify({ jsonrpc: '2.0', id: 1, method: sample.method, params: sample.params })}'`;

  const envPrefix = inst.chain.toUpperCase();
  const yskKitEnv = [
    `# YSK Kit / @ysk-kit/rpc — ${inst.id} (${inst.chain} ${inst.network})`,
    `RPC_${envPrefix}_HTTP_URL=${url}`,
    wsUrl ? `RPC_${envPrefix}_WS_URL=${wsUrl}` : '',
    key ? `RPC_${envPrefix}_API_KEY=${key}` : '',
    pathEnds.http && key ? `# Wallet-compatible path URL (no custom header needed):\n# ${pathEnds.http}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const sdk = sample.isRest
    ? `import { createRpcClient } from '@ysk-kit/rpc';

const rpc = createRpcClient({
  chain: '${inst.chain}',
  endpoints: ['${url}'],${key ? `\n  apiKey: process.env.RPC_${envPrefix}_API_KEY,` : ''}
});
const info = await rpc.getJson('/');`
    : `import { createRpcClient } from '@ysk-kit/rpc';

const rpc = createRpcClient({
  chain: '${inst.chain}',
  endpoints: ['${url}'],${wsUrl ? `\n  wsEndpoint: '${wsUrl}',` : ''}${key ? `\n  apiKey: process.env.RPC_${envPrefix}_API_KEY,` : ''}
});
const tip = await rpc.call('${sample.method}', ${JSON.stringify(sample.params)});`;

  return { curl, yskKitEnv, sdk };
}

export function renderValidatorRpcNginxConf(input: {
  inst: ValidatorInstanceDto;
  state: StoredRpcGatewaySecret;
  sslCertPath?: string;
  sslKeyPath?: string;
  btcBasicAuthBase64?: string | null;
}): string {
  const { inst, state } = input;
  const domain = sanitizeNginxServerNameToken(state.domain);
  if (!domain || domain === '_') {
    throw new Error('Invalid RPC Gateway domain');
  }
  const zoneName = `yskrpc_${inst.id.replace(/[^a-z0-9]/gi, '_')}`.slice(0, 48);
  const rps = Math.max(1, Math.min(5000, Math.floor(state.rateLimitRps || 50)));
  const burst = Math.max(20, rps * 2);
  const cors = sanitizeCorsOrigin(state.corsOrigins);
  const rpcPort = inst.ports.rpc ?? (inst.chain === 'ada' ? 1337 : 8545);
  const wsPort = inst.ports.ws ?? null;
  const restPort = inst.chain === 'cosmos' && inst.profile === 'rpc' ? inst.ports.rest ?? null : null;
  const beaconPort = inst.chain === 'eth' ? inst.ports.beacon ?? null : null;

  const listenLines =
    state.ssl && input.sslCertPath && input.sslKeyPath
      ? `  listen 443 ssl http2;
  listen [::]:443 ssl http2;
  ssl_certificate ${input.sslCertPath};
  ssl_certificate_key ${input.sslKeyPath};
  ssl_protocols TLSv1.2 TLSv1.3;`
      : `  listen 80;
  listen [::]:80;`;

  const redirectBlock =
    state.ssl && input.sslCertPath && input.sslKeyPath
      ? `server {
  listen 80;
  listen [::]:80;
  server_name ${domain};
  return 308 https://$host$request_uri;
}
`
      : '';

  const ipAllowLines = state.allowIps?.length
    ? `${state.allowIps.map((cidr) => `  allow ${cidr};`).join('\n')}\n  deny all;\n`
    : '';

  const upstreamAuthLine =
    inst.chain === 'btc' && input.btcBasicAuthBase64
      ? `\n    proxy_set_header Authorization "Basic ${input.btcBasicAuthBase64}";`
      : '';

  const proxyHeaders = `    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_read_timeout 3600s;
    proxy_send_timeout 300s;${upstreamAuthLine}`;

  const corsHeaders = cors
    ? `    add_header Access-Control-Allow-Origin "${cors}" always;
    add_header Access-Control-Allow-Methods "GET, POST, OPTIONS" always;
    add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-YSK-RPC-Key, Solana-Client" always;`
    : '';

  const headerAuthGuard =
    state.authMode === 'api-key'
      ? `    set $ysk_rpc_authed 0;
    if ($request_uri ~ "^/k/${state.apiKey}(?:/|$|\\?)") { set $ysk_rpc_authed 1; }
    if ($http_x_ysk_rpc_key = "${state.apiKey}") { set $ysk_rpc_authed 1; }
    if ($http_authorization = "Bearer ${state.apiKey}") { set $ysk_rpc_authed 1; }
    if ($request_method = OPTIONS) { set $ysk_rpc_authed 1; }
    if ($ysk_rpc_authed = 0) {
      return 401 '{"ok":false,"error":{"code":"UNAUTHORIZED_RPC_KEY","message":"Valid X-YSK-RPC-Key, Bearer token, or /k/<key> path required"}}';
    }`
      : '';

  // Wallet-friendly `/k/<apiKey>/...` internal rewrite to `/...` AFTER recording auth via $request_uri!
  const keyPathLocation =
    state.authMode === 'api-key'
      ? `  location ^~ /k/${state.apiKey} {
    rewrite ^/k/${state.apiKey}/?(.*)$ /$1 last;
  }
`
      : '';

  const wsLocation =
    wsPort != null
      ? `  location = /ws {
    limit_req zone=${zoneName} burst=${burst} nodelay;
${headerAuthGuard ? `${headerAuthGuard}\n` : ''}${corsHeaders}
${proxyHeaders}
    proxy_pass http://127.0.0.1:${wsPort}/;
  }
`
      : '';

  const restLocation =
    restPort != null
      ? `  location ^~ /rest/ {
    limit_req zone=${zoneName} burst=${burst} nodelay;
${headerAuthGuard ? `${headerAuthGuard}\n` : ''}${corsHeaders}
${proxyHeaders}
    proxy_pass http://127.0.0.1:${restPort}/;
  }
`
      : '';

  const beaconLocation =
    beaconPort != null
      ? `  location ^~ /beacon/ {
    limit_req zone=${zoneName} burst=${burst} nodelay;
${headerAuthGuard ? `${headerAuthGuard}\n` : ''}${corsHeaders}
${proxyHeaders}
    proxy_pass http://127.0.0.1:${beaconPort}/;
  }
`
      : '';

  return `# YSK Server Managed Multi-Chain RPC Gateway — ${inst.id} (${inst.chain}/${inst.network})
limit_req_zone $binary_remote_addr zone=${zoneName}:10m rate=${rps}r/s;
map $http_upgrade $connection_upgrade {
  default upgrade;
  '' close;
}

${redirectBlock}server {
${listenLines}
  server_name ${domain};
  client_max_body_size 10m;
${ipAllowLines}${keyPathLocation}${wsLocation}${restLocation}${beaconLocation}  location / {
    if ($request_method = OPTIONS) {
      add_header Access-Control-Allow-Origin "${cors}" always;
      add_header Access-Control-Allow-Methods "GET, POST, OPTIONS" always;
      add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-YSK-RPC-Key, Solana-Client" always;
      add_header Access-Control-Max-Age 86400 always;
      return 204;
    }
    limit_req zone=${zoneName} burst=${burst} nodelay;
${headerAuthGuard ? `${headerAuthGuard}\n` : ''}${corsHeaders}
${proxyHeaders}
    proxy_pass http://127.0.0.1:${rpcPort};
  }
}
`;
}

export function getValidatorRpcGateway(
  dataDir: string,
  id: string,
  opts?: { revealSecret?: boolean },
): ValidatorRpcGatewayDetailDto | null {
  const inst = getValidatorInstance(dataDir, id);
  if (!inst) return null;
  const stored = loadStoredGateway(dataDir, id);
  const reveal = opts?.revealSecret !== false;
  const summary = toSummaryDto(stored);
  return {
    ...summary,
    apiKey: stored && reveal ? stored.apiKey : null,
    endpoints: resolveValidatorRpcEndpoints(inst, stored, reveal),
    snippets: buildRpcGatewaySnippets(inst, stored, reveal),
  };
}

function resolveSslCertPaths(
  host: HostExecutor,
  dataDir: string,
  domain: string,
): { cert: string; key: string; mode: 'letsencrypt' | 'default-tls' } | null {
  const leCert = `/etc/letsencrypt/live/${domain}/fullchain.pem`;
  const leKey = `/etc/letsencrypt/live/${domain}/privkey.pem`;
  if (existsSync(leCert) || host.pathExists?.(leCert)) {
    return { cert: leCert, key: leKey, mode: 'letsencrypt' };
  }
  const defCert = join(dataDir, 'nginx', 'default-tls', 'fullchain.pem');
  const defKey = join(dataDir, 'nginx', 'default-tls', 'privkey.pem');
  if (existsSync(defCert) && existsSync(defKey)) {
    return { cert: defCert, key: defKey, mode: 'default-tls' };
  }
  return null;
}

export async function configureValidatorRpcGateway(input: {
  dataDir: string;
  host: HostExecutor;
  id: string;
  domain: string;
  ssl?: boolean;
  authMode?: ValidatorRpcGatewayAuthMode;
  rateLimitRps?: number;
  corsOrigins?: string;
  allowIps?: string[];
  rotateKey?: boolean;
  execute: boolean;
  systemConfDir?: string;
  /** Required to newly enable authMode=public (existing public gateways keep working). */
  confirmPublic?: boolean;
}): Promise<ValidatorOpsResult & { gateway?: ValidatorRpcGatewayDetailDto }> {
  const inst = getValidatorInstance(input.dataDir, input.id);
  if (!inst) {
    return blockedValidatorOp({ reason: 'validation', notes: [tl('validators.errors.notFound')] });
  }
  const cleanDomain = sanitizeNginxServerNameToken(input.domain);
  if (!cleanDomain || cleanDomain === '_') {
    return blockedValidatorOp({
      reason: 'validation',
      instanceId: inst.id,
      notes: ['Invalid RPC Gateway domain (provide a valid FQDN such as rpc.example.com)'],
    });
  }
  if (inst.chain === 'ada' && inst.profile !== 'rpc') {
    return blockedValidatorOp({
      reason: 'validation',
      instanceId: inst.id,
      notes: [
        'Cardano relay/producer instances do not expose HTTP/WS JSON-RPC. Create or use an instance with profile=rpc (bundles Ogmios v7 on port 1337).',
      ],
    });
  }

  const prev = loadStoredGateway(input.dataDir, inst.id);
  const apiKey =
    !prev?.apiKey || input.rotateKey ? generateRpcGatewayApiKey() : prev.apiKey;
  const rps = Number(input.rateLimitRps ?? prev?.rateLimitRps ?? 50);
  const rateLimitRps = Number.isInteger(rps) && rps >= 1 && rps <= 5000 ? rps : 50;
  const wantSsl = input.ssl ?? prev?.ssl ?? true;
  const tls = wantSsl ? resolveSslCertPaths(input.host, input.dataDir, cleanDomain) : null;
  const effectiveSsl = Boolean(wantSsl && tls);

  let btcBasicAuthBase64: string | null = null;
  if (inst.chain === 'btc') {
    const creds = readBtcRpcAuth(inst) ?? ensureBtcRpcAuth(inst);
    btcBasicAuthBase64 = Buffer.from(`${creds.user}:${creds.pass}`, 'utf8').toString('base64');
  }

  const requestedAuth = input.authMode ?? prev?.authMode ?? 'api-key';
  if (requestedAuth === 'public' && input.confirmPublic !== true && prev?.authMode !== 'public') {
    return blockedValidatorOp({
      reason: 'validation',
      instanceId: inst.id,
      notes: ['confirmPublic is required to enable public RPC authMode'],
    });
  }
  const confName = rpcGatewayNginxConfName(inst.id);
  const confPath = join(input.dataDir, 'nginx', 'conf.d', confName);
  const nextState: StoredRpcGatewaySecret = {
    enabled: true,
    domain: cleanDomain,
    ssl: effectiveSsl,
    authMode: requestedAuth === 'public' ? 'public' : 'api-key',
    apiKey,
    rateLimitRps,
    corsOrigins: sanitizeCorsOrigin(input.corsOrigins ?? prev?.corsOrigins ?? ''),
    allowIps: input.allowIps
      ? input.allowIps.map((x) => normalizeIpOrCidr(String(x))).filter((x): x is string => Boolean(x))
      : prev?.allowIps,
    confPath,
    updatedAt: new Date().toISOString(),
  };

  const confBody = renderValidatorRpcNginxConf({
    inst,
    state: nextState,
    sslCertPath: tls?.cert,
    sslKeyPath: tls?.key,
    btcBasicAuthBase64,
  });

  writeManagedNginxConf(input.dataDir, confName, confBody);
  saveStoredGateway(input.dataDir, inst.id, nextState);
  const updatedInst = upsertValidatorInstance(input.dataDir, {
    ...inst,
    rpcGateway: toSummaryDto(nextState),
  });
  const detail: ValidatorRpcGatewayDetailDto = {
    ...toSummaryDto(nextState),
    apiKey: nextState.apiKey,
    endpoints: resolveValidatorRpcEndpoints(updatedInst, nextState, true),
    snippets: buildRpcGatewaySnippets(updatedInst, nextState, true),
  };

  const extraNotes: string[] = [];
  if (wantSsl && !tls) {
    extraNotes.push(
      `Let's Encrypt certificate for ${cleanDomain} was not found yet — published over HTTP (:80) first. Issue a certificate on /ssl and click Publish again to enable HTTPS/WSS.`,
    );
  } else if (tls?.mode === 'default-tls') {
    extraNotes.push(
      `Using local self-signed TLS certificate for ${cleanDomain}. Issue a Let's Encrypt certificate on /ssl for browser-trusted HTTPS/WSS.`,
    );
  }

  if (!input.execute || !input.host.executeEnabled()) {
    return {
      ...writtenValidatorOp({
        instanceId: inst.id,
        written: [confPath, rpcGatewaySecretPath(input.dataDir, inst.id)],
        notes: [
          `Wrote managed Nginx RPC Gateway config for ${cleanDomain} (${confPath})`,
          ...extraNotes,
        ],
      }),
      gateway: detail,
    };
  }

  const sync = await syncNginxConfigs({
    dataDir: input.dataDir,
    systemConfDir: input.systemConfDir ?? '/etc/nginx/conf.d',
    host: input.host,
  });
  if (!sync.ok) {
    return {
      ...failedValidatorOp({
        instanceId: inst.id,
        written: [confPath],
        notes: [...sync.notes, ...extraNotes],
      }),
      gateway: detail,
    };
  }
  if (input.host.pathExists?.('/usr/sbin/nginx')) {
    await input.host.runCommand(['nginx', '-s', 'reload'], { timeoutMs: 10_000 });
  }
  return {
    ...appliedValidatorOp({
      instanceId: inst.id,
      written: [confPath, ...(sync.copied ?? [])],
      notes: [
        `Published ${inst.chain.toUpperCase()} RPC Gateway at ${detail.endpoints.http ?? cleanDomain}`,
        ...extraNotes,
      ],
    }),
    gateway: detail,
  };
}

export async function removeValidatorRpcGateway(input: {
  dataDir: string;
  host: HostExecutor;
  id: string;
  execute: boolean;
  systemConfDir?: string;
}): Promise<ValidatorOpsResult & { gateway?: ValidatorRpcGatewayDetailDto }> {
  const inst = getValidatorInstance(input.dataDir, input.id);
  const confName = rpcGatewayNginxConfName(input.id);
  const managedPath = join(input.dataDir, 'nginx', 'conf.d', confName);
  try {
    if (existsSync(managedPath)) unlinkSync(managedPath);
  } catch {
    /* ignore */
  }
  const prev = loadStoredGateway(input.dataDir, input.id);
  if (prev && inst) {
    const disabled: StoredRpcGatewaySecret = {
      ...prev,
      enabled: false,
      confPath: null,
      updatedAt: new Date().toISOString(),
    };
    saveStoredGateway(input.dataDir, inst.id, disabled);
    upsertValidatorInstance(input.dataDir, {
      ...inst,
      rpcGateway: toSummaryDto(disabled),
    });
  }
  const detail = inst ? getValidatorRpcGateway(input.dataDir, inst.id) ?? undefined : undefined;
  if (!input.execute || !input.host.executeEnabled()) {
    return {
      ...writtenValidatorOp({
        instanceId: input.id,
        written: [managedPath],
        notes: [`Disabled RPC Gateway config (${confName})`],
      }),
      gateway: detail,
    };
  }
  const sync = await syncNginxConfigs({
    dataDir: input.dataDir,
    systemConfDir: input.systemConfDir ?? '/etc/nginx/conf.d',
    host: input.host,
  });
  if (input.host.pathExists?.('/usr/sbin/nginx') && sync.ok) {
    await input.host.runCommand(['nginx', '-s', 'reload'], { timeoutMs: 10_000 });
  }
  return {
    ...appliedValidatorOp({
      instanceId: input.id,
      written: [managedPath],
      notes: [`Unpublished RPC Gateway (${confName})`],
    }),
    gateway: detail,
  };
}
