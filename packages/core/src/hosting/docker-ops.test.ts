import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { HostExecutor, RunResult } from '../host/executor.js';
import { saveDockerComposeStack } from './docker-ops.js';
import { listDockerComposeProjects } from './docker/manager.js';

function empty(extra?: Partial<RunResult>): RunResult {
  return { stdout: '', stderr: '', exitCode: 0, argv: [], dryRun: false, ...extra };
}

function mockDockerHost(opts?: {
  execute?: boolean;
  onRun?: (argv: string[]) => Partial<RunResult>;
}): HostExecutor {
  return {
    executeEnabled: () => opts?.execute ?? true,
    isRoot: () => true,
    pathExists: () => true,
    readFile: async () => '',
    listDir: async () => [],
    writeFile: async () => {},
    deletePath: async () => {},
    mkdirp: async () => {},
    sysInfo: async () => ({}),
    serviceStatus: async () => empty(),
    runCommand: async (argv) => {
      if (opts?.onRun) return { ...empty(), argv, ...opts.onRun(argv) };
      if (argv[0] === 'docker' && argv[1] === 'version') return empty({ stdout: '27.1.1\n' });
      if (argv[0] === 'docker' && argv[1] === 'info') return empty({ stdout: '27.1.1\n' });
      if (argv[0] === 'docker' && argv[1] === 'compose' && argv[2] === 'version') {
        return empty({ stdout: 'Docker Compose version v2.29.1\n' });
      }
      if (argv[0] === 'docker' && argv[1] === 'compose' && argv[2] === 'ls') {
        return empty({ stdout: '[]\n' });
      }
      return empty({ argv });
    },
  };
}

describe('saveDockerComposeStack', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) {
      const d = dirs.pop();
      if (d) rmSync(d, { recursive: true, force: true });
    }
  });

  function tmp(): string {
    const d = mkdtempSync(join(tmpdir(), 'ysk-compose-'));
    dirs.push(d);
    return d;
  }

  it('validates stack slug and rejects host-breakout compose YAML', async () => {
    const dataDir = tmp();
    const host = mockDockerHost({ execute: false });

    const badSlug = await saveDockerComposeStack({
      host,
      dataDir,
      name: '../escape',
      yaml: 'services:\n  web:\n    image: nginx:alpine\n',
    });
    expect(badSlug.ok).toBe(false);
    expect(badSlug.blocked).toBe(true);

    const badPriv = await saveDockerComposeStack({
      host,
      dataDir,
      name: 'evil-stack',
      yaml: 'services:\n  pwn:\n    image: alpine\n    privileged: true\n',
    });
    expect(badPriv.ok).toBe(false);
    expect(badPriv.blocked).toBe(true);

    const longForm = await saveDockerComposeStack({
      host,
      dataDir,
      name: 'long-bind',
      yaml:
        'services:\n  pwn:\n    image: alpine\n    volumes:\n      - type: bind\n        source: /etc\n        target: /host-etc\n',
    });
    expect(longForm.ok).toBe(false);
    expect(longForm.blocked).toBe(true);

    const yamlYes = await saveDockerComposeStack({
      host,
      dataDir,
      name: 'priv-yes',
      yaml: 'services:\n  pwn:\n    image: alpine\n    privileged: yes\n',
    });
    expect(yamlYes.ok).toBe(false);
    expect(yamlYes.blocked).toBe(true);
  });

  it('writes docker-compose.yml + .env with mode 0600, lists stack, and runs docker compose up -d when executeEnabled', async () => {
    const dataDir = tmp();
    const seenArgv: string[][] = [];
    const host = mockDockerHost({
      execute: true,
      onRun: (argv) => {
        seenArgv.push(argv);
        if (argv[1] === 'version' || argv[1] === 'info') return { stdout: '27.1.1\n' };
        if (argv[1] === 'compose' && argv[2] === 'version') return { stdout: 'v2.29.1\n' };
        if (argv[1] === 'compose' && argv[2] === 'ls') return { stdout: '[]\n' };
        return { exitCode: 0, stdout: 'Started\n' };
      },
    });

    const saved = await saveDockerComposeStack({
      host,
      dataDir,
      name: 'redis-cache',
      yaml: 'services:\n  redis:\n    image: redis:7-alpine\n',
      env: { REDIS_PORT: '6379' },
      up: true,
    });
    expect(saved.ok).toBe(true);
    expect(saved.apply_status).toBe('applied');
    expect(saved.composePath && existsSync(saved.composePath)).toBe(true);
    expect(saved.envPath && existsSync(saved.envPath)).toBe(true);

    expect(statSync(saved.composePath!).mode & 0o777).toBe(0o600);
    expect(statSync(saved.envPath!).mode & 0o777).toBe(0o600);
    expect(readFileSync(saved.envPath!, 'utf8')).toBe('REDIS_PORT=6379\n');

    expect(
      seenArgv.some(
        (a) =>
          a[0] === 'docker' &&
          a[1] === 'compose' &&
          a.includes('-p') &&
          a.includes('redis-cache') &&
          a.includes('up') &&
          a.includes('-d'),
      ),
    ).toBe(true);

    const listed = await listDockerComposeProjects({ host, dataDir });
    expect(listed.some((p) => p.name === 'redis-cache' && p.yskManaged)).toBe(true);
  });
});
