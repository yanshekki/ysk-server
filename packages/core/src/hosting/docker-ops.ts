/**
 * Phase 4: Docker Compose Stack Create/Save API (`saveDockerComposeStack`).
 * Validates stack slug `^[a-z0-9][a-z0-9_-]{0,48}$`, writes
 * `<dataDir>/compose/<name>/docker-compose.yml` + `.env` with mode `0600`,
 * and optionally runs `docker compose up -d` when `host.executeEnabled()`.
 */

import { chmodSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DockerComposeProject } from 'ysk-server-shared';
import type { HostExecutor } from '../host/executor.js';
import { classifyDockerArgv } from './docker/argv.js';
import {
  appliedDockerOp,
  blockedDockerOp,
  failedDockerOp,
  writtenDockerOp,
  type DockerOpsResult,
} from './docker/honesty.js';
import { probeDockerEngine } from './docker/manager.js';
import { runOpts, type OpsLogFn } from './ops-log.js';

export const SAFE_COMPOSE_STACK_SLUG = /^[a-z0-9][a-z0-9_-]{0,48}$/;

export interface SaveDockerComposeStackInput {
  host: HostExecutor;
  dataDir: string;
  name: string;
  yaml: string;
  env?: string | Record<string, string>;
  up?: boolean;
  execute?: boolean;
  onLog?: OpsLogFn;
  signal?: AbortSignal;
}

export type SaveDockerComposeStackResult = DockerOpsResult & {
  stackName?: string;
  composePath?: string;
  envPath?: string;
  written?: string[];
};

function validateComposeYamlSafety(yaml: string): string | null {
  if (!yaml || !yaml.trim()) {
    return 'Compose YAML cannot be empty';
  }
  if (Buffer.byteLength(yaml, 'utf8') > 512 * 1024) {
    return 'Compose YAML exceeds 512 KiB limit';
  }
  if (yaml.includes('\0')) {
    return 'Compose YAML contains null bytes';
  }
  if (!/(?:^|\n)\s*services\s*:/m.test(yaml)) {
    return 'Compose YAML must define a top-level services: block';
  }
  // Reject host-breakout directives consistent with classifyDockerArgv
  if (/(?:^|\n)\s*privileged\s*:\s*true\b/im.test(yaml)) {
    return 'privileged: true is not allowed in managed compose stacks';
  }
  if (/(?:^|\n)\s*(?:network_mode|pid|ipc|userns_mode|cgroup)\s*:\s*['"]?host['"]?\b/im.test(yaml)) {
    return 'host namespace mode (network_mode/pid/ipc/userns_mode: host) is not allowed';
  }
  if (/\/var\/run\/docker\.sock\b|^\s*-\s*['"]?\/(?:etc|root|boot|proc|sys)(?:\/|:)/m.test(yaml)) {
    return 'Mounting critical host paths (/etc, /root, /boot, /proc, /sys, docker.sock) is not allowed';
  }
  return null;
}

function serializeComposeEnv(
  env: string | Record<string, string> | undefined,
): { ok: true; body: string } | { ok: false; error: string } {
  if (env == null) return { ok: true, body: '' };
  if (typeof env === 'string') {
    if (env.includes('\0')) {
      return { ok: false, error: 'env contains null bytes' };
    }
    const normalized = env.replace(/\r\n/g, '\n');
    for (const rawLine of normalized.split('\n')) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) {
        return { ok: false, error: `Invalid .env line (expected KEY=VALUE): ${trimmed.slice(0, 40)}` };
      }
      const key = trimmed.slice(0, eq).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        return { ok: false, error: `Invalid env variable name: ${key}` };
      }
    }
    return {
      ok: true,
      body: normalized.length && !normalized.endsWith('\n') ? `${normalized}\n` : normalized,
    };
  }
  if (typeof env === 'object' && !Array.isArray(env)) {
    const lines: string[] = [];
    for (const [k, v] of Object.entries(env)) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) {
        return { ok: false, error: `Invalid env variable name: ${k}` };
      }
      const val = String(v ?? '');
      if (/[\r\n\0]/.test(val)) {
        return { ok: false, error: `Env variable ${k} contains newline or null byte` };
      }
      lines.push(`${k}=${val}`);
    }
    return { ok: true, body: lines.length ? `${lines.join('\n')}\n` : '' };
  }
  return { ok: false, error: 'env must be a string or key-value object' };
}

export function scanManagedComposeStacks(dataDir: string): DockerComposeProject[] {
  const root = join(dataDir, 'compose');
  if (!existsSync(root)) return [];
  const out: DockerComposeProject[] = [];
  try {
    for (const name of readdirSync(root)) {
      if (!SAFE_COMPOSE_STACK_SLUG.test(name)) continue;
      const file = join(root, name, 'docker-compose.yml');
      if (!existsSync(file)) continue;
      out.push({
        name,
        status: 'configured',
        configFiles: file,
        yskManaged: true,
        validatorId: null,
      });
    }
  } catch {
    /* ignore */
  }
  return out;
}

export async function saveDockerComposeStack(
  input: SaveDockerComposeStackInput,
): Promise<SaveDockerComposeStackResult> {
  const name = String(input.name ?? '').trim();
  if (!SAFE_COMPOSE_STACK_SLUG.test(name)) {
    return blockedDockerOp({
      reason: 'validation',
      notes: ['Invalid stack name (must match ^[a-z0-9][a-z0-9_-]{0,48}$)'],
    });
  }

  const yamlErr = validateComposeYamlSafety(String(input.yaml ?? ''));
  if (yamlErr) {
    return blockedDockerOp({
      reason: 'validation',
      notes: [yamlErr],
    });
  }

  const envSer = serializeComposeEnv(input.env);
  if (!envSer.ok) {
    return blockedDockerOp({
      reason: 'validation',
      notes: [envSer.error],
    });
  }

  const stackDir = join(input.dataDir, 'compose', name);
  mkdirSync(stackDir, { recursive: true, mode: 0o700 });
  const composePath = join(stackDir, 'docker-compose.yml');
  const envPath = join(stackDir, '.env');

  const yamlBody = input.yaml.endsWith('\n') ? input.yaml : `${input.yaml}\n`;
  writeFileSync(composePath, yamlBody, { encoding: 'utf8', mode: 0o600 });
  writeFileSync(envPath, envSer.body, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(composePath, 0o600);
    chmodSync(envPath, 0o600);
  } catch {
    /* best-effort on non-POSIX fs */
  }

  const written = [composePath, envPath];
  const wantUp = input.up === true;
  const canExecute = (input.execute ?? true) && input.host.executeEnabled();

  if (!wantUp) {
    return {
      ...writtenDockerOp({
        notes: [`Saved compose stack '${name}' to ${composePath}`],
      }),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }

  if (!canExecute) {
    return {
      ...writtenDockerOp({
        notes: [
          `Saved compose stack '${name}' to ${composePath}`,
          'YSK_EXECUTE is disabled — skipped docker compose up -d (status: written)',
        ],
      }),
      requiresExecute: !input.host.executeEnabled(),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }

  const probe = await probeDockerEngine(input.host);
  if (!probe.installed) {
    return {
      ...blockedDockerOp({
        reason: 'missing_binary',
        notes: [`Saved ${composePath}, but Docker is not installed`, ...probe.notes],
      }),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }
  if (!probe.daemonActive) {
    return {
      ...blockedDockerOp({
        reason: 'other',
        notes: [`Saved ${composePath}, but Docker daemon is not active`, ...probe.notes],
      }),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }
  if (!probe.composeAvailable) {
    return {
      ...blockedDockerOp({
        reason: 'missing_binary',
        notes: [`Saved ${composePath}, but docker compose plugin is missing`, ...probe.notes],
      }),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }

  const argv = ['docker', 'compose', '-f', composePath, '-p', name, 'up', '-d'];
  if (classifyDockerArgv(argv) === 'blocked') {
    return {
      ...blockedDockerOp({
        reason: 'validation',
        notes: ['Blocked docker compose arguments'],
      }),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }

  const r = await input.host.runCommand(argv, {
    ...runOpts({
      execute: true,
      timeoutMs: 600_000,
      onLog: input.onLog,
      signal: input.signal,
    }),
  });
  if (r.exitCode !== 0) {
    return {
      ...failedDockerOp({
        notes: [
          `Saved ${composePath}, but docker compose up failed`,
          (r.stderr || r.stdout || '').trim().slice(0, 400),
        ].filter(Boolean),
      }),
      stackName: name,
      composePath,
      envPath,
      written,
    };
  }

  return {
    ...appliedDockerOp({
      notes: [`Saved compose stack '${name}' and started via docker compose up -d`],
    }),
    stackName: name,
    composePath,
    envPath,
    written,
  };
}
