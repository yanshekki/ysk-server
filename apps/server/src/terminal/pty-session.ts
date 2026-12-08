/**
 * Interactive PTY session backed by node-pty.
 */

import type { IPty } from 'node-pty';
import type { TerminalSpawnPlan } from 'ysk-server-core';

export type PtySession = {
  id: string;
  plan: TerminalSpawnPlan;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(): void;
  onData(cb: (data: string) => void): void;
  onExit(cb: (info: { exitCode: number; signal?: number }) => void): void;
};

export const SAFE_PTY_ENV_KEYS = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'LANG',
  'LC_ALL',
  'TERM',
  'COLORTERM',
  'SHELL',
] as const;

const FORBIDDEN_PTY_ENV_KEYS = new Set([
  'YSK_ADMIN_PASSWORD',
  'YSK_SECRETS_KEY',
  'YSK_DATABASE_URL',
  'YSK_MASTER_KEY',
]);

/**
 * Construct a clean sanitized PTY environment without leaking `process.env`
 * control-plane secrets (SEC-19).
 */
export function buildSanitizedPtyEnv(
  planEnv?: Record<string, string>,
  baseEnv: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const env: Record<string, string> = {
    PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    TERM: 'xterm-256color',
  };
  for (const key of SAFE_PTY_ENV_KEYS) {
    const val = baseEnv[key];
    if (typeof val === 'string' && val.length > 0) {
      env[key] = val;
    }
  }
  for (const [k, v] of Object.entries(planEnv ?? {})) {
    if (v != null && !FORBIDDEN_PTY_ENV_KEYS.has(k)) {
      env[k] = v;
    }
  }
  return env;
}

export async function openPtySession(
  plan: TerminalSpawnPlan,
  opts: { cols: number; rows: number; sessionId: string },
): Promise<PtySession> {
  let pty: typeof import('node-pty');
  try {
    pty = await import('node-pty');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`node-pty unavailable: ${msg}`);
  }

  const cols = Math.max(20, Math.min(500, opts.cols || 120));
  const rows = Math.max(5, Math.min(200, opts.rows || 32));

  const env = buildSanitizedPtyEnv(plan.env);

  const proc: IPty = pty.spawn(plan.file, plan.args, {
    name: 'xterm-256color',
    cols,
    rows,
    cwd: plan.cwd,
    env,
  });

  return {
    id: opts.sessionId,
    plan,
    write(data: string) {
      try {
        proc.write(data);
      } catch {
        /* closed */
      }
    },
    resize(c: number, r: number) {
      try {
        proc.resize(
          Math.max(20, Math.min(500, c || cols)),
          Math.max(5, Math.min(200, r || rows)),
        );
      } catch {
        /* closed */
      }
    },
    kill() {
      try {
        proc.kill();
      } catch {
        /* */
      }
    },
    onData(cb) {
      proc.onData(cb);
    },
    onExit(cb) {
      proc.onExit((ev) => {
        cb({ exitCode: ev.exitCode ?? 0, signal: ev.signal });
      });
    },
  };
}
