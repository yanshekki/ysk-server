import { describe, expect, it, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { connect as netConnect } from 'node:net';
import type { AppContext } from './app-context.js';
import {
  listenControlPlane,
  sanitizeRedirectHost,
  sanitizeRedirectPath,
} from './http-server.js';
import type { YskConfig } from 'ysk-server-core';

const closers: Array<() => void> = [];

afterEach(() => {
  while (closers.length) closers.pop()?.();
});

function minimalCtx(config: Partial<YskConfig> & { dataDir: string }): AppContext {
  const cfg: YskConfig = {
    version: 1,
    product: 'ysk-server',
    dataDir: config.dataDir,
    listenHost: '127.0.0.1',
    listenPort: 19287,
    adminUsername: 'admin',
    locale: 'zh-HK',
    setupCompleted: true,
    createdAt: new Date().toISOString(),
    ...config,
  };
  return {
    config: cfg,
    configPath: join(config.dataDir, 'config.json'),
    dataDir: config.dataDir,
    requestHits: [],
    requestHitsLastMinute() {
      return 0;
    },
    version: 'test',
    startedAt: new Date().toISOString(),
    webRoot: undefined,
    host: {
      executeEnabled: () => false,
      isRoot: () => false,
      runCommand: async () => ({ stdout: '', stderr: '', exitCode: 0, argv: [], dryRun: true }),
      pathExists: () => false,
      readFile: async () => '',
    },
  } as unknown as AppContext;
}

describe('listenControlPlane', () => {
  it('binds plain HTTP when TLS off', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ysk-http-'));
    writeFileSync(join(dir, 'config.json'), '{}');
    const ctx = minimalCtx({ dataDir: dir, tlsEnabled: false });
    const dual = await listenControlPlane(ctx, '127.0.0.1', 0);
    for (const s of dual.servers) {
      closers.push(() => {
        s.close();
      });
    }
    expect(dual.https).toBe(false);
    expect(dual.primary.scheme).toBe('http');
    expect(dual.primary.port).toBeGreaterThan(0);
    expect(dual.http).toBeUndefined();
    expect(dual.servers.length).toBe(1);
  });

  it('destroys unmatched WebSocket upgrade sockets and sanitizes redirect Host/path (SEC-18)', async () => {
    expect(sanitizeRedirectHost('panel.example.com:8080', '0.0.0.0')).toBe('panel.example.com');
    expect(sanitizeRedirectHost('[::1]:8080', '0.0.0.0')).toBe('[::1]');
    expect(sanitizeRedirectHost('evil.com/pwn\r\nX-Inj: 1', '10.0.0.5')).toBe('10.0.0.5');
    expect(sanitizeRedirectHost('evil@victim.com', '0.0.0.0')).toBe('127.0.0.1');
    expect(sanitizeRedirectPath('//evil.example/login\r\nSet-Cookie: x=1')).toBe(
      '/evil.example/loginSet-Cookie: x=1',
    );

    const dir = mkdtempSync(join(tmpdir(), 'ysk-ws-unmatched-'));
    writeFileSync(join(dir, 'config.json'), '{}');
    const ctx = minimalCtx({ dataDir: dir, tlsEnabled: false });
    const dual = await listenControlPlane(ctx, '127.0.0.1', 0);
    for (const s of dual.servers) {
      closers.push(() => {
        s.close();
      });
    }

    await new Promise<void>((resolve, reject) => {
      const sock = netConnect(dual.primary.port, '127.0.0.1', () => {
        sock.write(
          [
            'GET /api/v1/unmatched-unknown-ws HTTP/1.1',
            `Host: 127.0.0.1:${dual.primary.port}`,
            'Upgrade: websocket',
            'Connection: Upgrade',
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
            'Sec-WebSocket-Version: 13',
            '',
            '',
          ].join('\r\n'),
        );
      });
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error('unmatched WS upgrade socket was not destroyed'));
      }, 3_000);
      sock.on('close', () => {
        clearTimeout(timer);
        resolve();
      });
      sock.on('error', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  });
});
