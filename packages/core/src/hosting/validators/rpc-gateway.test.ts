import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { HostExecutor } from '../../host/executor.js';
import { buildValidatorInstance, upsertValidatorInstance } from './store.js';
import {
  configureValidatorRpcGateway,
  getValidatorRpcGateway,
  removeValidatorRpcGateway,
  sanitizeCorsOrigin,
} from './rpc-gateway.js';

function stubHost(execute = false): HostExecutor {
  return {
    executeEnabled: () => execute,
    isRoot: () => true,
    pathExists: (p: string) => p.includes('/etc/letsencrypt/live/rpc.example.com/'),
    readFile: async () => '',
    listDir: async () => [],
    writeFile: async () => undefined,
    deletePath: async () => undefined,
    mkdirp: async () => undefined,
    sysInfo: async () => ({}),
    serviceStatus: async () => ({ exitCode: 0, stdout: '', stderr: '', argv: [], dryRun: false }),
    runCommand: async (argv) => ({ exitCode: 0, stdout: '', stderr: '', argv, dryRun: false }),
  };
}

describe('validator multi-chain RPC gateway', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  function tmp(): string {
    const d = mkdtempSync(join(tmpdir(), 'ysk-rpc-gw-'));
    dirs.push(d);
    return d;
  }

  it('generates hardened Nginx HTTPS/WSS config with dual API-key auth and @ysk-kit/rpc snippets', async () => {
    const dataDir = tmp();
    const inst = buildValidatorInstance({
      dataDir,
      chain: 'eth',
      network: 'hoodi',
      profile: 'rpc',
      ports: { rpc: 8545, ws: 8546, beacon: 5052, p2p: 30303, p2pCl: 9000 },
    });
    upsertValidatorInstance(dataDir, inst);

    const res = await configureValidatorRpcGateway({
      dataDir,
      host: stubHost(false),
      id: inst.id,
      domain: 'rpc.example.com',
      ssl: true,
      authMode: 'api-key',
      rateLimitRps: 80,
      corsOrigins: 'https://dapp.example.com',
      execute: false,
    });

    expect(res.ok).toBe(true);
    expect(res.gateway?.enabled).toBe(true);
    expect(res.gateway?.apiKey).toMatch(/^yskrpc_[0-9a-f]{48}$/);
    expect(res.gateway?.endpoints.http).toContain('https://rpc.example.com/k/yskrpc_');
    expect(res.gateway?.endpoints.ws).toContain('wss://rpc.example.com/k/yskrpc_');
    expect(res.gateway?.snippets.yskKitEnv).toContain('RPC_ETH_HTTP_URL=https://rpc.example.com');
    expect(res.gateway?.snippets.sdk).toContain("from '@ysk-kit/rpc'");

    const confPath = join(dataDir, 'nginx', 'conf.d', `val-rpc-${inst.id}.conf`);
    expect(existsSync(confPath)).toBe(true);
    const conf = readFileSync(confPath, 'utf8');
    expect(conf).toContain('listen 443 ssl http2;');
    expect(conf).toContain('location = /ws');
    expect(conf).toContain('proxy_pass http://127.0.0.1:8546/;');
    expect(conf).toContain('proxy_pass http://127.0.0.1:8545;');
    expect(conf).toContain('$http_x_ysk_rpc_key');
    expect(conf).toContain('rate=80r/s;');

    // Read-only viewer gets masked key, no raw secret
    const masked = getValidatorRpcGateway(dataDir, inst.id, { revealSecret: false });
    expect(masked?.apiKey).toBeNull();
    expect(masked?.apiKeyMasked).toMatch(/^yskrpc_/);

    // Unpublish removes managed nginx conf
    const unpub = await removeValidatorRpcGateway({
      dataDir,
      host: stubHost(false),
      id: inst.id,
      execute: false,
    });
    expect(unpub.ok).toBe(true);
    expect(existsSync(confPath)).toBe(false);
  });

  it('blocks Cardano RPC gateway when instance is not using profile=rpc (Ogmios)', async () => {
    const dataDir = tmp();
    const relay = buildValidatorInstance({
      dataDir,
      chain: 'ada',
      network: 'preview',
      profile: 'minimal',
      ports: { rpc: 1337, p2p: 3001, metrics: 12798 },
    });
    upsertValidatorInstance(dataDir, relay);

    const blocked = await configureValidatorRpcGateway({
      dataDir,
      host: stubHost(false),
      id: relay.id,
      domain: 'rpc.example.com',
      execute: false,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.blocked).toBe(true);
    expect(blocked.notes?.join(' ')).toMatch(/Ogmios/i);
  });

  it('injects upstream Bitcoin Basic auth so external callers authenticate with YSK API key', async () => {
    const dataDir = tmp();
    const btc = buildValidatorInstance({
      dataDir,
      chain: 'btc',
      network: 'testnet4',
      profile: 'rpc',
      ports: { rpc: 48332, p2p: 48333 },
    });
    upsertValidatorInstance(dataDir, btc);

    const res = await configureValidatorRpcGateway({
      dataDir,
      host: stubHost(false),
      id: btc.id,
      domain: 'rpc.example.com',
      execute: false,
    });
    expect(res.ok).toBe(true);
    const conf = readFileSync(join(dataDir, 'nginx', 'conf.d', `val-rpc-${btc.id}.conf`), 'utf8');
    expect(conf).toContain('proxy_set_header Authorization "Basic ');
  });

  it('sanitizeCorsOrigin does not default invalid values to *', () => {
    expect(sanitizeCorsOrigin('')).toBe('');
    expect(sanitizeCorsOrigin('not a origin')).toBe('');
    expect(sanitizeCorsOrigin('https://dapp.example.com')).toBe('https://dapp.example.com');
    expect(sanitizeCorsOrigin('*')).toBe('*');
  });

  it('requires confirmPublic to newly enable public RPC auth', async () => {
    const dataDir = tmp();
    const inst = buildValidatorInstance({
      dataDir,
      chain: 'eth',
      network: 'hoodi',
      profile: 'rpc',
      ports: { rpc: 8545, ws: 8546, beacon: 5052, p2p: 30303, p2pCl: 9000 },
    });
    upsertValidatorInstance(dataDir, inst);
    const blocked = await configureValidatorRpcGateway({
      dataDir,
      host: stubHost(false),
      id: inst.id,
      domain: 'rpc.example.com',
      authMode: 'public',
      execute: false,
    });
    expect(blocked.ok).toBe(false);
    const ok = await configureValidatorRpcGateway({
      dataDir,
      host: stubHost(false),
      id: inst.id,
      domain: 'rpc.example.com',
      authMode: 'public',
      confirmPublic: true,
      execute: false,
    });
    expect(ok.ok).toBe(true);
    expect(ok.gateway?.authMode).toBe('public');
  });
});
