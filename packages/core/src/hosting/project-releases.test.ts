import { mkdtempSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JsonStore } from '../db/store.js';
import { LocalHostExecutor } from '../host/executor.js';
import { SessionRepository } from '../repositories/session-repo.js';
import { formatBindTxtRdata, renderBindZoneFile } from './dns-zone.js';
import { renderNginxPhpFpm, renderNginxProxy, renderNginxSuspended } from './nginx-ssl.js';
import {
  createProjectReleaseSnapshot,
  readProjectReleases,
  restoreProjectReleaseFiles,
  runNodeProjectBuildPipeline,
} from './project-releases.js';
import { detectInstalledPhpVersion } from './runtime.js';

describe('Phase 1B + Phase 4 hosting & store upgrades', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) {
      const d = dirs.pop();
      if (d) rmSync(d, { recursive: true, force: true });
    }
  });

  function tmp(prefix = 'ysk-p4-'): string {
    const d = mkdtempSync(join(tmpdir(), prefix));
    dirs.push(d);
    return d;
  }

  it('auto-detects highest installed PHP-FPM version from /etc/php/*/fpm', () => {
    const etcPhp = tmp('ysk-etc-php-');
    expect(detectInstalledPhpVersion(undefined, etcPhp)).toBe('8.2');
    mkdirSync(join(etcPhp, '8.1', 'fpm'), { recursive: true });
    mkdirSync(join(etcPhp, '8.3', 'fpm'), { recursive: true });
    expect(detectInstalledPhpVersion(undefined, etcPhp)).toBe('8.3');
  });

  it('renders direct Nginx → PHP-FPM Unix socket FastCGI, IPv6 forceHttps, and SSL suspended 503', () => {
    const direct = renderNginxPhpFpm({
      serverName: 'fast.example.com',
      docRoot: '/home/ysk-server-1/app/public',
      fpmSocket: '/run/php/php8.3-fpm-ysks_1.sock',
      directFastcgi: true,
      ssl: true,
      forceHttps: true,
      sslCertificate: '/etc/letsencrypt/live/fast.example.com/fullchain.pem',
      sslCertificateKey: '/etc/letsencrypt/live/fast.example.com/privkey.pem',
    });
    expect(direct).toContain('fastcgi_pass unix:/run/php/php8.3-fpm-ysks_1.sock;');
    expect(direct).toContain('fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;');
    expect(direct).toContain('listen 443 ssl http2;');
    expect(direct).toContain('listen [::]:443 ssl http2;');
    expect(direct).not.toContain('proxy_pass');

    const proxyForce = renderNginxProxy({
      serverName: 'node.example.com',
      upstream: 'http://127.0.0.1:3105',
      ssl: true,
      forceHttps: true,
    });
    expect(proxyForce).toContain('listen [::]:443 ssl http2;');

    const suspSsl = renderNginxSuspended('susp.example.com', {
      ssl: true,
      sslCertificate: '/certs/fullchain.pem',
      sslCertificateKey: '/certs/privkey.pem',
    });
    expect(suspSsl).toContain('listen 443 ssl http2;');
    expect(suspSsl).toContain('ssl_certificate /certs/fullchain.pem;');
    expect(suspSsl).toContain('return 503;');
  });

  it('chunks >255-byte DNS TXT records into RFC 1035 segments', () => {
    const longDkim = 'v=DKIM1; k=rsa; p=' + 'A'.repeat(390);
    const formatted = formatBindTxtRdata(longDkim);
    const segments = formatted.split('" "');
    expect(segments.length).toBe(2);
    const zone = renderBindZoneFile({
      zone: 'example.com',
      serverIp: '203.0.113.5',
      records: [{ type: 'TXT', name: 'default._domainkey', value: longDkim }],
    });
    expect(zone.body).toContain(formatted);
  });

  it('retains last 5 release snapshots and atomically rolls back app files while preserving .env', () => {
    const homeDir = tmp('ysk-rel-home-');
    const appDir = join(homeDir, 'app');
    mkdirSync(appDir, { recursive: true });
    writeFileSync(join(appDir, '.env'), 'SECRET_KEY=live-keep\n', 'utf8');

    const ids: string[] = [];
    for (let v = 1; v <= 7; v++) {
      writeFileSync(join(appDir, 'server.js'), `// release v${v}\n`, 'utf8');
      const snap = createProjectReleaseSnapshot({
        homeDir,
        projectId: 'proj-1',
        actor: 'admin',
        runtime: 'node',
        entry: 'server.js',
      });
      expect(snap).toBeTruthy();
      ids.push(snap!.id);
    }

    const listed = readProjectReleases(homeDir);
    expect(listed).toHaveLength(5);
    // Oldest 2 (v1, v2) pruned; newest (v7) first
    expect(listed.map((r) => r.id)).not.toContain(ids[0]);
    expect(listed.map((r) => r.id)).not.toContain(ids[1]);

    // Default rollback restores previous working release (v6) and keeps live .env
    const rolled = restoreProjectReleaseFiles({ homeDir });
    expect(rolled.id).toBe(ids[5]);
    expect(readFileSync(join(appDir, 'server.js'), 'utf8')).toBe('// release v6\n');
    expect(readFileSync(join(appDir, '.env'), 'utf8')).toBe('SECRET_KEY=live-keep\n');

    // Explicit releaseId rollback to v3
    const rolledV3 = restoreProjectReleaseFiles({ homeDir, releaseId: ids[2] });
    expect(rolledV3.id).toBe(ids[2]);
    expect(readFileSync(join(appDir, 'server.js'), 'utf8')).toBe('// release v3\n');
  });

  it('runs Node project build pipeline (npm run build) when scripts.build is present', async () => {
    const homeDir = tmp('ysk-build-home-');
    const appDir = join(homeDir, 'app');
    mkdirSync(appDir, { recursive: true });
    writeFileSync(
      join(appDir, 'package.json'),
      JSON.stringify({
        name: 'build-demo',
        version: '1.0.0',
        scripts: {
          build: "node -e \"require('fs').writeFileSync('built.txt', 'ok')\"",
        },
      }),
      'utf8',
    );
    const host = new LocalHostExecutor({
      allowedWriteRoots: [homeDir],
      executeEnabled: true,
    });
    const notes: string[] = [];
    const res = await runNodeProjectBuildPipeline({
      host,
      row: {
        id: 'p1',
        name: 'BuildDemo',
        linux_user: 'ysks_demo',
        linux_group: 'ysks_demo',
        home_dir: homeDir,
        runtime: 'node',
        env: 'production',
        status: 'active',
        os_provisioned: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      appDir,
      nodeBinary: process.execPath,
      notes,
    });
    expect(res.ok).toBe(true);
    expect(res.ran).toBe(true);
    expect(readFileSync(join(appDir, 'built.txt'), 'utf8')).toBe('ok');
  });

  it('merges concurrent daemon & CLI sessions deterministically without resurrecting revoked sessions', () => {
    const dir = tmp('ysk-sess-sync-');
    const dbPath = join(dir, 'ysk.json');
    const daemonDb = new JsonStore(dbPath);
    const daemonSessions = new SessionRepository(daemonDb);

    const tokenA = 'ysk_tok_alpha_1111222233334444';
    const tokenB = 'ysk_tok_bravo_5555666677778888';

    // Daemon creates session A
    daemonSessions.insert({
      token: tokenA,
      user_id: 'u1',
      expires_at: '2099-01-01T00:00:00.000Z',
    });
    expect(daemonDb.snapshot.sessions[0]?.id).toHaveLength(16);

    // Separate CLI process opens ysk.json, creates session B, and revokes session A on disk
    const cliDb = new JsonStore(dbPath);
    const cliSessions = new SessionRepository(cliDb);
    cliSessions.insert({
      token: tokenB,
      user_id: 'u1',
      expires_at: '2099-01-01T00:00:00.000Z',
    });
    cliSessions.delete(tokenA);
    const future = new Date(Date.now() + 2000);
    utimesSync(dbPath, future, future);

    // Daemon checks reloadIfStale({ fastStat: true }) on next HTTP hit
    expect(daemonDb.reloadIfStale({ fastStat: true })).toBe(true);
    expect(daemonSessions.find(tokenA)).toBeUndefined();
    expect(daemonSessions.find(tokenB)).toBeDefined();
  });
});
