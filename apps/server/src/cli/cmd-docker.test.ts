import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppContext, closeAppContext } from '../app-context.js';
import { VERSION } from '../version.js';
import { runDockerCommand } from './cmd-docker.js';

describe('cmd-docker', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it('status returns json without execute', async () => {
    const dataDir = mkdtempSync(join(tmpdir(), 'ysk-dock-cli-'));
    dirs.push(dataDir);
    const ctx = createAppContext({ version: VERSION, dataDir, executeEnabled: false });
    ctx.host.runCommand = async (argv: string[]) => ({
      stdout: argv[1] === 'version' ? '' : '',
      stderr: 'docker unavailable',
      exitCode: 1,
      argv,
      dryRun: false,
    });
    const printed: unknown[] = [];
    const h = {
      printJson: (d: unknown) => {
        printed.push(d);
      },
      getOpt: (args: string[], name: string) => {
        const i = args.indexOf(name);
        return i >= 0 ? args[i + 1] : undefined;
      },
      hasFlag: (args: string[], name: string) => args.includes(name),
      wantsHostExecute: () => false,
      exitFromResult: () => 0,
    };
    try {
      const code = await runDockerCommand(ctx, ['docker', 'status'], true, h);
      expect(code).toBe(0);
      const last = printed.at(-1) as { ok: boolean; status: { installed: boolean } };
      expect(last.ok).toBe(true);
      expect(typeof last.status.installed).toBe('boolean');
    } finally {
      closeAppContext(ctx);
    }
  });

  it('parses leading --data-dir and docker run/images/volumes/networks subcommands', async () => {
    const dataDir = mkdtempSync(join(tmpdir(), 'ysk-dock-cli2-'));
    dirs.push(dataDir);
    const ctx = createAppContext({ version: VERSION, dataDir, executeEnabled: false });
    ctx.host.runCommand = async (argv: string[]) => {
      if (argv[1] === 'version' || argv[1] === 'info') {
        return { stdout: '24.0.0', stderr: '', exitCode: 0, argv, dryRun: false };
      }
      if (argv[1] === 'compose' && argv[2] === 'version') {
        return { stdout: '2.20.0', stderr: '', exitCode: 0, argv, dryRun: false };
      }
      return { stdout: '', stderr: '', exitCode: 0, argv, dryRun: false };
    };
    const printed: unknown[] = [];
    const { getOpt, hasFlag, wantsHostExecute } = await import('../cli-argv.js');
    const h = {
      printJson: (d: unknown) => {
        printed.push(d);
      },
      getOpt,
      hasFlag,
      wantsHostExecute,
      exitFromResult: (r: { ok?: boolean; blocked?: boolean }) => (r.blocked ? 3 : r.ok === false ? 1 : 0),
    };
    try {
      // Leading --data-dir before `docker ps`
      const psCode = await runDockerCommand(
        ctx,
        ['--data-dir', dataDir, 'docker', 'ps'],
        true,
        h,
      );
      expect(psCode).toBe(0);
      expect((printed.at(-1) as { ok: boolean; items: unknown[] }).ok).toBe(true);

      // docker run with -p, -e, -v, --restart, --network (dry-run written)
      const runCode = await runDockerCommand(
        ctx,
        [
          '--data-dir',
          dataDir,
          'docker',
          'run',
          '--name',
          'web1',
          '-p',
          '8080:80',
          '-e',
          'APP_ENV=prod',
          '-v',
          'appvol:/data',
          '--restart',
          'always',
          '--network',
          'bridge',
          'nginx:alpine',
        ],
        true,
        h,
      );
      expect(runCode).toBe(0);
      const runOut = printed.at(-1) as { apply_status?: string; notes?: string[] };
      expect(runOut.apply_status).toBe('written');
      expect((runOut.notes ?? []).join(' ')).toContain('-p 127.0.0.1:8080:80');
      expect((runOut.notes ?? []).join(' ')).toContain('-e APP_ENV=prod');
      expect((runOut.notes ?? []).join(' ')).toContain('-v appvol:/data');
      expect((runOut.notes ?? []).join(' ')).toContain('--restart always');

      // docker images rm, volumes create/rm, networks create/rm
      expect(
        await runDockerCommand(ctx, ['docker', 'images', 'rm', '--id', 'nginx:alpine'], true, h),
      ).toBe(0);
      expect((printed.at(-1) as { apply_status?: string }).apply_status).toBe('written');

      expect(
        await runDockerCommand(ctx, ['docker', 'volumes', 'create', '--name', 'vol1'], true, h),
      ).toBe(0);
      expect((printed.at(-1) as { apply_status?: string }).apply_status).toBe('written');

      expect(
        await runDockerCommand(ctx, ['docker', 'volumes', 'rm', '--name', 'vol1'], true, h),
      ).toBe(0);

      expect(
        await runDockerCommand(ctx, ['docker', 'networks', 'create', '--name', 'net1'], true, h),
      ).toBe(0);
      expect(
        await runDockerCommand(ctx, ['docker', 'networks', 'rm', '--name', 'net1'], true, h),
      ).toBe(0);
    } finally {
      closeAppContext(ctx);
    }
  });
});
