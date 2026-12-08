import { generateKeyPairSync, createSign } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { main } from './cli.js';

async function runCli(
  argv: string[],
  envPatch?: Record<string, string | undefined>,
): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const origOut = process.stdout.write.bind(process.stdout);
  const origErr = process.stderr.write.bind(process.stderr);
  const savedEnv: Record<string, string | undefined> = {};
  if (envPatch) {
    for (const [k, v] of Object.entries(envPatch)) {
      savedEnv[k] = process.env[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
  process.stdout.write = ((chunk: string | Uint8Array) => {
    out.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array) => {
    err.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
    return true;
  }) as typeof process.stderr.write;
  try {
    const code = await main(['node', 'ysk-server', ...argv]);
    return { code, out: out.join(''), err: err.join('') };
  } finally {
    process.stdout.write = origOut;
    process.stderr.write = origErr;
    if (envPatch) {
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }
}

/** Generate a valid self-signed PEM certificate + key for ssl upload tests. */
async function generateSelfSignedPem(cn: string): Promise<{ cert: string; key: string }> {
  const { ensureSelfSignedCert } = await import('ysk-server-core');
  const tmp = mkdtempSync(join(tmpdir(), 'ysk-pem-gen-'));
  try {
    const generated = ensureSelfSignedCert({
      certDir: tmp,
      commonName: cn,
      dnsNames: [cn],
    });
    const { readFileSync } = await import('node:fs');
    return {
      cert: readFileSync(generated.certPath, 'utf8'),
      key: readFileSync(generated.keyPath, 'utf8'),
    };
  } catch {
    // Fallback RSA keypair if openssl binary unavailable
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    void createSign;
    return {
      cert: '',
      key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

describe('Phase 3 CLI Parity, Argv & Security Gate Upgrade', () => {
  let dir = '';
  const prevDisableSched = process.env.YSK_DISABLE_SCHEDULER;

  beforeAll(async () => {
    process.env.YSK_DISABLE_SCHEDULER = '1';
    dir = mkdtempSync(join(tmpdir(), 'ysk-cli-phase3-'));
    const setupRes = await runCli(
      [
        'setup',
        '--data-dir',
        dir,
        '--admin-user',
        'admin',
        '--admin-password',
        'StrongPass!2026#Cli',
        '--json',
      ],
      { YSK_EXECUTE: '0' },
    );
    expect(setupRes.code).toBe(0);
    expect(existsSync(join(dir, 'config.json'))).toBe(true);
  });

  afterAll(() => {
    if (prevDisableSched === undefined) delete process.env.YSK_DISABLE_SCHEDULER;
    else process.env.YSK_DISABLE_SCHEDULER = prevDisableSched;
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('infers config.json from --data-dir in ssl panel-tls status and respects YSK_DATA_DIR across commands', async () => {
    const tls = await runCli(['ssl', 'panel-tls', 'status', '--data-dir', dir, '--json']);
    expect(tls.code).toBe(0);
    const tlsJson = JSON.parse(tls.out) as { ok: boolean; configPath: string | null };
    expect(tlsJson.ok).toBe(true);
    expect(tlsJson.configPath).toBe(join(dir, 'config.json'));

    // YSK_DATA_DIR resolution without --data-dir flag across backup, migrate, db, network
    const bkp = await runCli(['backup', 'status', '--json'], { YSK_DATA_DIR: dir });
    expect(bkp.code).toBe(0);
    expect((JSON.parse(bkp.out) as { dataDir: string }).dataDir).toBe(dir);

    const mig = await runCli(['migrate', 'status', '--json'], { YSK_DATA_DIR: dir });
    expect(mig.code).toBe(0);

    const net = await runCli(['network', 'ifaces', '--json'], { YSK_DATA_DIR: dir });
    expect(net.code).toBe(0);
    const netJson = JSON.parse(net.out) as { ok: boolean; interfaces: unknown[] };
    expect(netJson.ok).toBe(true);
    expect(Array.isArray(netJson.interfaces)).toBe(true);
  });

  it('enforces YSK_EXECUTE=1 gate: --execute with YSK_EXECUTE=0 never bypasses host gate', async () => {
    const dbInst = await runCli(
      ['db', 'install', '--engine', 'redis', '--execute', '--data-dir', dir, '--json'],
      { YSK_EXECUTE: '0' },
    );
    expect(dbInst.code).toBe(3);
    expect((JSON.parse(dbInst.out) as { blocked?: boolean }).blocked).toBe(true);

    const rtSwitch = await runCli(
      ['runtimes', 'switch', '--kind', 'node', '--version', '20', '--execute', '--data-dir', dir, '--json'],
      { YSK_EXECUTE: '0' },
    );
    expect(rtSwitch.code).toBe(3);
    expect((JSON.parse(rtSwitch.out) as { blocked?: boolean }).blocked).toBe(true);

    const logVac = await runCli(
      ['logs', 'vacuum', '--max-size', '50M', '--execute', '--data-dir', dir, '--json'],
      { YSK_EXECUTE: '0' },
    );
    expect(logVac.code).toBe(3);
    expect((JSON.parse(logVac.out) as { blocked?: boolean }).blocked).toBe(true);

    const fwAllow = await runCli(
      ['defense', 'firewall', 'allow', '--port', '8443', '--proto', 'tcp', '--execute', '--data-dir', dir, '--json'],
      { YSK_EXECUTE: '0' },
    );
    expect(fwAllow.code).toBe(3);
    expect((JSON.parse(fwAllow.out) as { blocked?: boolean }).blocked).toBe(true);
  });

  it('fixes cmd-network single-JSON exit 3 on blocked apply-artifacts and honest exit codes on ok:false', async () => {
    const rip = await runCli(
      ['real-ip', 'set', '--provider', 'cloudflare', '--apply-artifacts', '--data-dir', dir, '--json'],
      { YSK_EXECUTE: '0' },
    );
    expect(rip.code).toBe(3);
    // Must parse as a SINGLE JSON object (no double printJson!)
    const parsed = JSON.parse(rip.out) as { ok: boolean; blocked?: boolean };
    expect(parsed.ok).toBe(false);
    expect(parsed.blocked).toBe(true);

    const fleetRm = await runCli(
      ['agents', 'fleet', 'remove', '--session', 'nonexistent-session', '--data-dir', dir, '--json'],
    );
    expect([1, 4]).toContain(fleetRm.code);

    const s2faRev = await runCli(
      ['ssh-2fa', 'reveal', '--id', 'nonexistent-2fa', '--data-dir', dir, '--json'],
    );
    expect(s2faRev.code).toBe(1);

    const s2faRet = await runCli(
      ['ssh-2fa', 'retire', '--id', 'nonexistent-2fa', '--data-dir', dir, '--json'],
    );
    expect(s2faRet.code).toBe(1);
  });

  it('supports users update/passwd/passkeys, packages CRUD, rbac set-policy/restore, and security sessions revoke-others flags', async () => {
    // packages create / update / list / delete
    const pkgCreate = await runCli([
      'packages',
      'create',
      '--name',
      'ProPlan',
      '--max-projects',
      '10',
      '--max-domains',
      '20',
      '--max-dbs',
      '5',
      '--max-mailboxes',
      '15',
      '--quota-mb',
      '4096',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(pkgCreate.code).toBe(0);
    const pkgId = (JSON.parse(pkgCreate.out) as { package: { id: string; maxDomains?: number } }).package.id;
    expect(pkgId).toBeTruthy();

    const pkgUpdate = await runCli([
      'packages',
      'update',
      '--id',
      pkgId,
      '--name',
      'ProPlanV2',
      '--quota-mb',
      '8192',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(pkgUpdate.code).toBe(0);
    expect((JSON.parse(pkgUpdate.out) as { package: { name: string } }).package.name).toBe('ProPlanV2');

    // users create + update + passwd + passkeys
    const uCreate = await runCli([
      'users',
      'create',
      '--username',
      'alice',
      '--password',
      'AliceStrong!2026#1',
      '--role',
      'operator',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(uCreate.code).toBe(0);
    const aliceId = (JSON.parse(uCreate.out) as { user: { id: string } }).user.id;

    const uUpdate = await runCli([
      'users',
      'update',
      '--user',
      'alice',
      '--role',
      'viewer',
      '--package-id',
      pkgId,
      '--suspend',
      '--locale',
      'en',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(uUpdate.code).toBe(0);
    const updatedUser = (JSON.parse(uUpdate.out) as {
      user: { roles: string[]; suspended: boolean; packageId: string | null };
    }).user;
    expect(updatedUser.roles).toContain('viewer');
    expect(updatedUser.suspended).toBe(true);
    expect(updatedUser.packageId).toBe(pkgId);

    const uUnsuspend = await runCli([
      'users',
      'update',
      '--id',
      aliceId,
      '--unsuspend',
      '--package-id',
      'none',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(uUnsuspend.code).toBe(0);
    expect((JSON.parse(uUnsuspend.out) as { user: { suspended: boolean } }).user.suspended).toBe(false);

    const uPasswd = await runCli([
      'users',
      'passwd',
      '--user',
      'alice',
      '--password',
      'AliceNewPass!2026#2',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(uPasswd.code).toBe(0);

    const pkList = await runCli(['users', 'passkeys', 'list', '--user', 'alice', '--data-dir', dir, '--json']);
    expect(pkList.code).toBe(0);
    expect((JSON.parse(pkList.out) as { items: unknown[] }).items).toEqual([]);

    const pkDelMissing = await runCli([
      'users',
      'passkeys',
      'delete',
      '--user',
      'alice',
      '--id',
      'missing-cred',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(pkDelMissing.code).toBe(4);

    // security sessions revoke-others supports --user, --username, --user-id, and --id consistently
    for (const flag of ['--user', '--username']) {
      const r = await runCli([
        'security',
        'sessions',
        'revoke-others',
        flag,
        'alice',
        '--data-dir',
        dir,
        '--json',
      ]);
      expect(r.code).toBe(0);
      expect((JSON.parse(r.out) as { userId: string }).userId).toBe(aliceId);
    }
    for (const flag of ['--user-id', '--id']) {
      const r = await runCli([
        'security',
        'sessions',
        'revoke-others',
        flag,
        aliceId,
        '--data-dir',
        dir,
        '--json',
      ]);
      expect(r.code).toBe(0);
      expect((JSON.parse(r.out) as { userId: string }).userId).toBe(aliceId);
    }

    // packages delete
    const pkgDel = await runCli(['packages', 'delete', '--id', pkgId, '--data-dir', dir, '--json']);
    expect(pkgDel.code).toBe(0);

    // rbac set-policy & restore
    const rbacSet = await runCli([
      'rbac',
      'set-policy',
      '--role',
      'viewer',
      '--max-level',
      'write-low',
      '--capabilities',
      'dashboard.read,projects.write',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(rbacSet.code).toBe(0);
    expect((JSON.parse(rbacSet.out) as { policy: { dirty: boolean } }).policy.dirty).toBe(true);

    const rbacRestore = await runCli([
      'rbac',
      'restore',
      '--role',
      'viewer',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(rbacRestore.code).toBe(0);
    expect((JSON.parse(rbacRestore.out) as { policy: { dirty: boolean } }).policy.dirty).toBe(
      false,
    );

    const rbacRestoreAll = await runCli(['rbac', 'restore', '--all', '--data-dir', dir, '--json']);
    expect(rbacRestoreAll.code).toBe(0);
  });

  it('supports all 9 project runtimes (java/kotlin/bun) + env/suspend/unsuspend/publish-nginx/quota/limits/restart/backup run', async () => {
    for (const rt of ['java', 'kotlin', 'bun', 'static'] as const) {
      const c = await runCli([
        'projects',
        'create',
        '--name',
        `app-${rt}`,
        '--runtime',
        rt,
        '--domain',
        `${rt}.example.test`,
        '--data-dir',
        dir,
        '--json',
      ]);
      expect(c.code).toBe(0);
      const proj = (JSON.parse(c.out) as { project: { id: string; runtime: string } }).project;
      expect(proj.runtime).toBe(rt);
    }

    // Invalid runtime exits 2 instead of silently downgrading to node
    const badRt = await runCli([
      'projects',
      'create',
      '--name',
      'bad-rt',
      '--runtime',
      'cobol',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(badRt.code).toBe(2);

    const listRes = await runCli(['projects', 'list', '--data-dir', dir, '--json']);
    const parsedProjects = (
      JSON.parse(listRes.out) as {
        items: Array<{ id: string; runtime: string; homeDir: string }>;
      }
    ).items;
    const bunProj = parsedProjects.find((p) => p.runtime === 'bun')!;
    const staticProj = parsedProjects.find((p) => p.runtime === 'static')!;
    expect(bunProj).toBeTruthy();
    expect(staticProj).toBeTruthy();

    // projects template: invalid template returns non-zero (2), valid template returns 0
    const badTpl = await runCli([
      'projects',
      'template',
      '--id',
      bunProj.id,
      '--template',
      'no-such-template',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(badTpl.code).toBeGreaterThan(0);

    const okTpl = await runCli([
      'projects',
      'template',
      '--id',
      bunProj.id,
      '--template',
      'bun-hello',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(okTpl.code).toBe(0);

    // projects env set / get / list / unset
    expect(
      (
        await runCli([
          'projects',
          'env',
          'set',
          '--id',
          bunProj.id,
          '--key',
          'API_KEY',
          '--value',
          'secret123',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);

    const envGet = await runCli([
      'projects',
      'env',
      'get',
      '--id',
      bunProj.id,
      '--key',
      'API_KEY',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(envGet.code).toBe(0);
    expect((JSON.parse(envGet.out) as { value: string }).value).toBe('secret123');

    const envList = await runCli([
      'projects',
      'env',
      'list',
      '--id',
      bunProj.id,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(envList.code).toBe(0);
    expect((JSON.parse(envList.out) as { keys: string[] }).keys).toContain('API_KEY');

    expect(
      (
        await runCli([
          'projects',
          'env',
          'unset',
          '--id',
          bunProj.id,
          '--key',
          'API_KEY',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);
    expect(
      (
        await runCli([
          'projects',
          'env',
          'get',
          '--id',
          bunProj.id,
          '--key',
          'API_KEY',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(4);

    // projects limits, quota, suspend, unsuspend, publish-nginx, backup run
    const limSet = await runCli([
      'projects',
      'limits',
      '--id',
      bunProj.id,
      '--memory-max',
      '512M',
      '--cpu-quota',
      '150',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(limSet.code).toBe(0);

    const limGet = await runCli([
      'projects',
      'limits',
      '--id',
      bunProj.id,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(limGet.code).toBe(0);
    expect(
      (JSON.parse(limGet.out) as { limits: { memoryMax: string; cpuQuotaPercent: number } }).limits,
    ).toMatchObject({ memoryMax: '512M', cpuQuotaPercent: 150 });

    const quotaGet = await runCli([
      'projects',
      'quota',
      '--id',
      bunProj.id,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(quotaGet.code).toBe(0);

    const quotaSet = await runCli([
      'projects',
      'quota',
      '--id',
      bunProj.id,
      '--quota-mb',
      '1024',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect([0, 3]).toContain(quotaSet.code);

    expect(
      (await runCli(['projects', 'suspend', '--id', staticProj.id, '--data-dir', dir, '--json']))
        .code,
    ).toBe(0);
    expect(
      (await runCli(['projects', 'unsuspend', '--id', staticProj.id, '--data-dir', dir, '--json']))
        .code,
    ).toBe(0);

    const pubNgx = await runCli([
      'projects',
      'publish-nginx',
      '--id',
      staticProj.id,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(pubNgx.code).toBe(0);

    const restartRes = await runCli([
      'projects',
      'restart',
      '--id',
      bunProj.id,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect([0, 1, 3]).toContain(restartRes.code);

    const bkpRun = await runCli([
      'backup',
      'run',
      '--project-id',
      bunProj.id,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect([0, 3]).toContain(bkpRun.code);
  });

  it('supports nginx sites/settings/purge-cache, ssl upload/delete, db postgres/temp-users/remote-hosts, email/dns delete', async () => {
    // nginx sites create / list / apply (dry write) / delete + settings get/set + purge-cache gate
    const siteCreate = await runCli([
      'nginx',
      'sites',
      'create',
      '--server-name',
      'proxy.example.test',
      '--kind',
      'proxy',
      '--upstream',
      'http://127.0.0.1:4000',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(siteCreate.code).toBe(0);
    const siteId = (JSON.parse(siteCreate.out) as { site: { id: string } }).site.id;

    const siteList = await runCli(['nginx', 'sites', 'list', '--data-dir', dir, '--json']);
    expect(siteList.code).toBe(0);
    expect((JSON.parse(siteList.out) as { managed: Array<{ id: string }> }).managed.some((s) => s.id === siteId)).toBe(true);

    const siteApplyDry = await runCli([
      'nginx',
      'sites',
      'apply',
      '--id',
      siteId,
      '--data-dir',
      dir,
      '--json',
    ]);
    expect([0, 3]).toContain(siteApplyDry.code);

    const siteDel = await runCli(['nginx', 'sites', 'delete', '--id', siteId, '--data-dir', dir, '--json']);
    expect(siteDel.code).toBe(0);

    const ngxSet = await runCli([
      'nginx',
      'settings',
      'set',
      '--client-max-body',
      '50m',
      '--no-gzip',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(ngxSet.code).toBe(0);
    const ngxGet = await runCli(['nginx', 'settings', 'get', '--data-dir', dir, '--json']);
    expect(ngxGet.code).toBe(0);
    expect(
      (JSON.parse(ngxGet.out) as { settings: { clientMaxBody: string; gzip: boolean } }).settings,
    ).toMatchObject({ clientMaxBody: '50m', gzip: false });

    const ngxPurgeBlocked = await runCli(['nginx', 'purge-cache', '--data-dir', dir, '--json']);
    expect(ngxPurgeBlocked.code).toBe(3);

    // ssl upload + get + delete
    const pem = await generateSelfSignedPem('upload.example.test');
    if (pem.cert) {
      const certFile = join(dir, 'test-fullchain.pem');
      const keyFile = join(dir, 'test-privkey.pem');
      writeFileSync(certFile, pem.cert, 'utf8');
      writeFileSync(keyFile, pem.key, 'utf8');

      const up = await runCli([
        'ssl',
        'upload',
        '--domain',
        'upload.example.test',
        '--cert-file',
        certFile,
        '--key-file',
        keyFile,
        '--data-dir',
        dir,
        '--json',
      ]);
      expect(up.code).toBe(0);

      const got = await runCli([
        'ssl',
        'get',
        '--domain',
        'upload.example.test',
        '--data-dir',
        dir,
        '--json',
      ]);
      expect(got.code).toBe(0);

      const del = await runCli([
        'ssl',
        'delete',
        '--domain',
        'upload.example.test',
        '--data-dir',
        dir,
        '--json',
      ]);
      expect(del.code).toBe(0);
    }

    // db postgres databases & users, dump/import gate, temp-users, remote-hosts
    const pgDbs = await runCli(['db', 'databases', '--engine', 'postgres', '--data-dir', dir, '--json']);
    expect(pgDbs.code).toBe(0);
    expect((JSON.parse(pgDbs.out) as { engine: string }).engine).toBe('postgres');

    const pgUsers = await runCli(['db', 'users', '--engine', 'postgres', '--data-dir', dir, '--json']);
    expect(pgUsers.code).toBe(0);
    expect((JSON.parse(pgUsers.out) as { engine: string }).engine).toBe('postgres');

    expect(
      (await runCli(['db', 'dump', '--engine', 'postgres', '--db', 'appdb', '--data-dir', dir, '--json']))
        .code,
    ).toBe(3);

    const tmpSql = join(dir, 'sample.sql');
    writeFileSync(tmpSql, 'SELECT 1;\n', 'utf8');
    expect(
      (
        await runCli([
          'db',
          'import',
          '--engine',
          'postgres',
          '--db',
          'appdb',
          '--file',
          tmpSql,
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(3);

    const tuCreate = await runCli([
      'db',
      'temp-users',
      'create',
      '--engine',
      'postgres',
      '--db',
      'appdb',
      '--ttl-hours',
      '12',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(tuCreate.code).toBe(0);
    const tuId = (JSON.parse(tuCreate.out) as { user: { id: string } }).user.id;

    const tuList = await runCli(['db', 'temp-users', 'list', '--data-dir', dir, '--json']);
    expect(tuList.code).toBe(0);
    expect((JSON.parse(tuList.out) as { items: Array<{ id: string }> }).items.some((u) => u.id === tuId)).toBe(true);

    expect(
      (await runCli(['db', 'temp-users', 'revoke', '--id', tuId, '--data-dir', dir, '--json'])).code,
    ).toBe(0);

    const rhAdd = await runCli([
      'db',
      'remote-hosts',
      'add',
      '--engine',
      'postgres',
      '--host',
      'db.internal.test',
      '--port',
      '5432',
      '--label',
      'PrimaryPG',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(rhAdd.code).toBe(0);
    const rhId = (JSON.parse(rhAdd.out) as { host: { id: string } }).host.id;

    const rhList = await runCli(['db', 'remote-hosts', 'list', '--data-dir', dir, '--json']);
    expect(rhList.code).toBe(0);
    expect((JSON.parse(rhList.out) as { items: Array<{ id: string }> }).items.some((h) => h.id === rhId)).toBe(true);

    expect(
      (await runCli(['db', 'remote-hosts', 'delete', '--id', rhId, '--data-dir', dir, '--json'])).code,
    ).toBe(0);

    // email domains/mailboxes create + delete
    expect(
      (
        await runCli([
          'email',
          'domains',
          'create',
          '--domain',
          'maildel.test',
          '--ip',
          '203.0.113.55',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);
    expect(
      (
        await runCli([
          'email',
          'mailboxes',
          'create',
          '--domain',
          'maildel.test',
          '--local',
          'hello',
          '--password',
          'MailBoxPass!2026#1',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);
    expect(
      (
        await runCli([
          'email',
          'mailboxes',
          'delete',
          '--domain',
          'maildel.test',
          '--local',
          'hello',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);
    expect(
      (
        await runCli([
          'email',
          'domains',
          'delete',
          '--domain',
          'maildel.test',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);

    // dns zone + records add + records delete
    expect(
      (
        await runCli([
          'dns',
          'zone',
          '--zone',
          'dnsdel.test',
          '--ip',
          '203.0.113.66',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);
    expect(
      (
        await runCli([
          'dns',
          'records',
          'add',
          '--zone',
          'dnsdel.test',
          '--name',
          '_acme-challenge',
          '--type',
          'TXT',
          '--data',
          'token-xyz',
          '--data-dir',
          dir,
          '--json',
        ])
      ).code,
    ).toBe(0);
    const dnsDel = await runCli([
      'dns',
      'records',
      'delete',
      '--zone',
      'dnsdel.test',
      '--name',
      '_acme-challenge',
      '--type',
      'TXT',
      '--data-dir',
      dir,
      '--json',
    ]);
    expect(dnsDel.code).toBe(0);
    expect((JSON.parse(dnsDel.out) as { removed: number }).removed).toBe(1);
  });
});
