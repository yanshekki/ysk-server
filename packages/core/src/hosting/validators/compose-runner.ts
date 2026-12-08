/**
 * Docker Compose runner for validator instances.
 * Host mutations go through HostExecutor (honesty / allowlist).
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { HostExecutor } from '../../host/executor.js';
import type { ValidatorInstanceDto } from 'ysk-server-shared';
import { runOpts, type OpsLogFn } from '../ops-log.js';
import { parseJsonLines, reconcileDockerState } from '../docker/parse.js';

export function composeProjectName(id: string): string {
  return `yskval-${id}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 48);
}

/** Match `yskval-{id}-{service}-{n}` (and the 48-char compose project cap). */
export function validatorIdFromContainerName(
  name: string,
  ids: readonly string[],
): string | null {
  const n = String(name ?? '').replace(/^\//, '').toLowerCase();
  if (!n.startsWith('yskval-')) return null;
  let best: string | null = null;
  let bestLen = -1;
  for (const id of ids) {
    const p = composeProjectName(id);
    if (p.length > bestLen && (n === p || n.startsWith(`${p}-`))) {
      best = id;
      bestLen = p.length;
    }
  }
  return best;
}

export function composeFilePath(instanceDirPath: string): string {
  return `${instanceDirPath.replace(/\/+$/, '')}/compose.yml`;
}

/**
 * Bind-mounts are created as root; lock parent instanceDir/validators root to 0700
 * so non-root host users (ysks_*) cannot traverse into validator directories,
 * and never set world-writable 0777 on custom external paths.
 */
export function prepareValidatorDataDir(dataPath: string, instanceRootDir?: string): void {
  const clean = String(dataPath ?? '').replace(/\/+$/, '');
  if (!clean) return;
  const inferredInstDir =
    instanceRootDir ||
    (/\/validators\/[a-z0-9-]+\/data$/i.test(clean) ? dirname(clean) : undefined);
  if (inferredInstDir) {
    const valRoot = dirname(inferredInstDir);
    if (valRoot.endsWith('/validators')) {
      mkdirSync(valRoot, { recursive: true, mode: 0o700 });
      try {
        chmodSync(valRoot, 0o700);
      } catch {
        /* best-effort */
      }
    }
    mkdirSync(inferredInstDir, { recursive: true, mode: 0o700 });
    try {
      chmodSync(inferredInstDir, 0o700);
    } catch {
      /* best-effort */
    }
    mkdirSync(clean, { recursive: true, mode: 0o775 });
    try {
      // Behind a 0700 parent, host users cannot traverse in, while nonroot container UIDs can write /data
      chmodSync(clean, 0o1777);
    } catch {
      /* best-effort */
    }
    return;
  }
  // Custom external path outside validators/<id>: never 0777!
  mkdirSync(clean, { recursive: true, mode: 0o750 });
  try {
    chmodSync(clean, 0o750);
  } catch {
    /* best-effort */
  }
}

/**
 * Security policy for custom validator compose.yml edits (VAL-SEC-01).
 * Blocks container-escape directives and host volume mounts outside the validator's own directories.
 */
export function validateValidatorComposeSafety(
  yaml: string,
  inst: Pick<ValidatorInstanceDto, 'id' | 'dataPath'>,
  instDir?: string,
): string | null {
  const body = String(yaml ?? '');
  if (!body.trim()) return 'Compose YAML cannot be empty';
  if (Buffer.byteLength(body, 'utf8') > 512 * 1024) return 'Compose YAML exceeds 512 KiB limit';
  if (body.includes('\0')) return 'Compose YAML contains null bytes';
  if (!/(?:^|\n)\s*services\s*:/m.test(body)) {
    return 'Compose YAML must define a top-level services: block';
  }
  if (!body.includes('ysk-server validators') && !body.includes(inst.id)) {
    return 'composeNotManaged';
  }
  if (/(?:^|\n)\s*privileged\s*:\s*['"]?true['"]?\b/im.test(body)) {
    return 'privileged: true is not allowed in validator compose files';
  }
  if (/(?:^|\n)\s*(?:network_mode|pid|ipc|userns_mode|cgroup)\s*:\s*['"]?host['"]?\b/im.test(body)) {
    return 'host namespace mode (network_mode/pid/ipc/userns_mode: host) is not allowed';
  }
  if (/(?:^|\n)\s*(?:cap_add|devices)\s*:/im.test(body)) {
    return 'cap_add and raw host devices are not allowed in validator compose files';
  }
  if (/(?:^|\n)\s*security_opt\s*:[\s\S]{0,160}unconfined/im.test(body)) {
    return 'unconfined security_opt is not allowed in validator compose files';
  }
  if (/docker\.sock\b/i.test(body)) {
    return 'Mounting docker.sock is not allowed in validator compose files';
  }
  const cleanData = String(inst.dataPath ?? '').replace(/\/+$/, '');
  const cleanInst = (instDir || (cleanData.endsWith('/data') ? dirname(cleanData) : cleanData)).replace(
    /\/+$/,
    '',
  );
  const allowedPrefixes = [cleanData, cleanInst].filter(Boolean);
  for (const line of body.split('\n')) {
    const m = line.match(/^\s*-\s*['"]?(\/[^:'"\s]*)\s*:/);
    if (!m) continue;
    const hostSrc = m[1]!.replace(/\/+$/, '') || '/';
    if (hostSrc === '/etc/localtime') continue;
    if (hostSrc.includes('..')) {
      return `Path traversal in volume mount is not allowed: ${hostSrc}`;
    }
    const ok = allowedPrefixes.some((p) => hostSrc === p || hostSrc.startsWith(`${p}/`));
    if (!ok) {
      return `Volume host path outside validator directory is not allowed: ${hostSrc}`;
    }
  }
  return null;
}

/**
 * Compose short-bind as one YAML scalar.
 * Quoting only the host path (`"/host":/data`) is invalid YAML — go-yaml then
 * reports "did not find expected '-' indicator" on the volumes key.
 */
export function composeBind(hostPath: string, containerPath: string, mode?: 'ro' | 'rw'): string {
  const spec = mode ? `${hostPath}:${containerPath}:${mode}` : `${hostPath}:${containerPath}`;
  return JSON.stringify(spec);
}

export async function probeDockerCompose(host: HostExecutor): Promise<{
  ok: boolean;
  version?: string;
  notes: string[];
}> {
  try {
    const r = await host.runCommand(['docker', 'compose', 'version'], { timeoutMs: 8_000 });
    if (r.exitCode === 0) {
      return { ok: true, version: r.stdout.trim().split('\n')[0], notes: [] };
    }
    return { ok: false, notes: [r.stderr.trim() || 'docker compose version failed'] };
  } catch (e) {
    return { ok: false, notes: [e instanceof Error ? e.message : 'docker compose unavailable'] };
  }
}

export function writeComposeFile(
  path: string,
  yaml: string,
  instanceId?: string,
  limits?: { memory?: string; cpus?: string },
): string {
  mkdirSync(dirname(path), { recursive: true });
  const limited = applyComposeLimits(yaml, limits);
  const zoned = applyComposeTimezone(limited);
  const stamped = instanceId ? stampYskComposeLabels(zoned, instanceId) : zoned;
  const body = stamped.endsWith('\n') ? stamped : `${stamped}\n`;
  writeFileSync(path, body, 'utf8');
  return path;
}

/** Host IANA zone for container TZ. Fail closed to UTC if unreadable. */
export function hostTimezoneName(): string {
  try {
    const tz = readFileSync('/etc/timezone', 'utf8').trim();
    if (tz && tz.length < 64 && /^[A-Za-z0-9/_+-]+$/.test(tz)) return tz;
  } catch {
    /* no /etc/timezone */
  }
  const env = String(process.env.TZ ?? '').trim();
  if (env && env.length < 64 && /^[A-Za-z0-9/_+-]+$/.test(env)) return env;
  try {
    const link = readlinkSync('/etc/localtime');
    const m = String(link).match(/\/zoneinfo\/(.+)$/);
    if (m?.[1] && m[1].length < 64 && /^[A-Za-z0-9/_+-]+$/.test(m[1])) return m[1];
  } catch {
    /* no localtime symlink */
  }
  return 'UTC';
}

/** Inject TZ (and /etc/localtime when present) so chain logs follow the host clock. */
export function applyComposeTimezone(yaml: string, tz = hostTimezoneName()): string {
  const zone = tz && tz.length < 64 && /^[A-Za-z0-9/_+-]+$/.test(tz) ? tz : 'UTC';
  let out = String(yaml ?? '');
  if (!/\n[ \t]+environment:/m.test(out)) {
    out = out.replace(
      /^([ \t]+restart:\s+unless-stopped)\s*$/gm,
      `$1\n    environment:\n      TZ: ${zone}`,
    );
  } else if (!/\bTZ:\s*/m.test(out)) {
    out = out.replace(/^([ \t]+environment:)\s*$/gm, `$1\n      TZ: ${zone}`);
  }
  if (existsSync('/etc/localtime') && !out.includes('/etc/localtime:')) {
    out = out.replace(
      /^([ \t]+volumes:)\s*$/gm,
      `$1\n      - "/etc/localtime:/etc/localtime:ro"`,
    );
  }
  return out;
}

/** Placeholder compose until a chain adapter supplies a real template. */
export function stubComposeYaml(inst: ValidatorInstanceDto): string {
  const images = Object.values(inst.clients);
  const services =
    images.length > 0
      ? images
          .map((c, i) => {
            const name = c.id.replace(/[^a-z0-9]+/g, '_') || `svc${i}`;
            return [
              `  ${name}:`,
              `    image: ${c.image}:${c.tag}`,
              `    restart: unless-stopped`,
              `    network_mode: bridge`,
              `    volumes:`,
              `      - ${composeBind(inst.dataPath, '/data')}`,
            ].join('\n');
          })
          .join('\n')
      : [
          `  placeholder:`,
          `    image: busybox:1.36`,
          `    command: ['sleep', 'infinity']`,
          `    restart: unless-stopped`,
          `    volumes:`,
          `      - ${composeBind(inst.dataPath, '/data')}`,
        ].join('\n');
  return `# ysk-server validators — generated, do not edit\nservices:\n${services}\n`;
}

function splitMemorySpec(memory: string, ratio: number): string {
  const m = /^(\d+)([mMgGkK])$/.exec(memory.trim());
  if (!m) return memory;
  const n = Number(m[1]);
  const unit = m[2]!.toLowerCase();
  const bytes = n * (unit === 'k' ? 1024 : unit === 'm' ? 1024 ** 2 : 1024 ** 3);
  const partMb = Math.max(512, Math.round((bytes * ratio) / 1024 ** 2));
  if (partMb % 1024 === 0) return `${partMb / 1024}g`;
  return `${partMb}m`;
}

function applyServiceLimitsBlock(
  block: string,
  limits: { memory?: string; cpus?: string },
): string {
  // Keep lightweight sidecars (e.g. ogmios) at their own cap when already specified.
  if (/^  ogmios:\s*$/m.test(block) && /mem_limit:/i.test(block)) {
    return block;
  }
  const extra: string[] = [];
  let out = block;
  const memory = limits.memory && /^\d+[mMgGkK]$/.test(limits.memory) ? limits.memory : undefined;
  const cpus = limits.cpus && /^\d+(\.\d+)?$/.test(limits.cpus) ? limits.cpus : undefined;
  const pids = out.match(/pids_limit:\s*(\d+)/i)?.[1] ?? '4096';
  const hasDeploy = /\n[ \t]+deploy:\s*\n/.test(out);
  if (memory) {
    if (/mem_limit:/i.test(out)) {
      out = out.replace(/mem_limit:\s*\S+/g, `mem_limit: ${memory}`);
      out = out.replace(/memswap_limit:\s*\S+/g, `memswap_limit: ${memory}`);
    } else {
      extra.push(`    mem_limit: ${memory}`);
      extra.push(`    memswap_limit: ${memory}`);
    }
    if (!/pids_limit:/i.test(out)) extra.push(`    pids_limit: ${pids}`);
  }
  if (cpus) extra.push(`    cpus: ${JSON.stringify(cpus)}`);
  if (memory && !hasDeploy) {
    extra.push(`    deploy:`);
    extra.push(`      resources:`);
    extra.push(`        limits:`);
    extra.push(`          memory: ${memory}`);
    extra.push(`          pids: ${pids}`);
    if (cpus) extra.push(`          cpus: ${JSON.stringify(cpus)}`);
  } else if (hasDeploy) {
    if (memory) {
      out = out.replace(/(\n[ \t]+memory:\s*)\S+/g, `$1${memory}`);
      if (!/\n[ \t]+pids:\s*\d+/.test(out)) {
        out = out.replace(/(\n[ \t]+memory:\s*\S+)/, `$1\n          pids: ${pids}`);
      }
    }
    if (cpus && !/\n[ \t]{6,}cpus:\s/.test(out)) {
      out = out.replace(/(\n[ \t]+memory:\s*\S+)/, `$1\n          cpus: ${JSON.stringify(cpus)}`);
    }
  }
  if (!extra.length) return out;
  return out.replace(/^([ \t]+restart:\s+unless-stopped)\s*$/gm, `$1\n${extra.join('\n')}`);
}

export function applyComposeLimits(
  yaml: string,
  limits?: { memory?: string; cpus?: string },
): string {
  if (!limits?.memory && !limits?.cpus) return yaml;
  const hasDualEth = /^  el:\s*$/m.test(yaml) && /^  cl:\s*$/m.test(yaml);
  if (hasDualEth && limits.memory && /^\d+[mMgGkK]$/.test(limits.memory)) {
    const idxCl = yaml.search(/^  cl:\s*$/m);
    if (idxCl > 0) {
      const elPart = yaml.slice(0, idxCl);
      const clPart = yaml.slice(idxCl);
      const elMem = splitMemorySpec(limits.memory, 0.65);
      const clMem = splitMemorySpec(limits.memory, 0.35);
      return (
        applyServiceLimitsBlock(elPart, { ...limits, memory: elMem }) +
        applyServiceLimitsBlock(clPart, { ...limits, memory: clMem })
      );
    }
  }
  if (/^  ogmios:\s*$/m.test(yaml)) {
    const idxOg = yaml.search(/^  ogmios:\s*$/m);
    if (idxOg > 0) {
      return (
        applyServiceLimitsBlock(yaml.slice(0, idxOg), limits) +
        applyServiceLimitsBlock(yaml.slice(idxOg), limits)
      );
    }
  }
  return applyServiceLimitsBlock(yaml, limits);
}

export function stampYskComposeLabels(yaml: string, instanceId: string): string {
  if (yaml.includes('com.ysk-server.managed')) return yaml;
  return yaml.replace(
    /^( {2}(?:el|cl|node|ogmios|reth|lighthouse|geth|nethermind|prysm|teku|nimbus|placeholder):)\s*$/gm,
    `$1\n    labels:\n      com.ysk-server.managed: "true"\n      com.ysk-server.feature: validators\n      com.ysk-server.instance: ${instanceId}`,
  );
}

export async function composePull(input: {
  host: HostExecutor;
  file: string;
  project: string;
  execute: boolean;
  onLog?: OpsLogFn;
  signal?: AbortSignal;
}): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  const argv = ['docker', 'compose', '-f', input.file, '-p', input.project, 'pull'];
  const r = await input.host.runCommand(argv, {
    ...runOpts({ execute: input.execute, timeoutMs: 600_000, onLog: input.onLog, signal: input.signal }),
  });
  return {
    ok: input.execute ? r.exitCode === 0 : true,
    stdout: r.stdout,
    stderr: r.stderr,
  };
}

/** Longer watches for chains that panic after compose up -d looks healthy. */
export function composeStayWaits(chain: string): number[] {
  if (chain === 'cosmos' || chain === 'eth' || chain === 'near') {
    return [3_000, 5_000, 8_000, 12_000, 15_000];
  }
  return [2_000, 3_000, 5_000];
}

export async function composeUp(input: {
  host: HostExecutor;
  file: string;
  project: string;
  execute: boolean;
  onLog?: OpsLogFn;
  signal?: AbortSignal;
}): Promise<{ ok: boolean; stdout: string; stderr: string; argv: string[] }> {
  const argv = ['docker', 'compose', '-f', input.file, '-p', input.project, 'up', '-d'];
  const r = await input.host.runCommand(argv, {
    ...runOpts({ execute: input.execute, timeoutMs: 600_000, onLog: input.onLog, signal: input.signal }),
  });
  return {
    ok: input.execute ? r.exitCode === 0 : true,
    stdout: r.stdout,
    stderr: r.stderr,
    argv,
  };
}

export async function composeDown(input: {
  host: HostExecutor;
  file: string;
  project: string;
  execute: boolean;
  onLog?: OpsLogFn;
  signal?: AbortSignal;
}): Promise<{ ok: boolean; stdout: string; stderr: string; argv: string[] }> {
  const argv = ['docker', 'compose', '-f', input.file, '-p', input.project, 'down'];
  const r = await input.host.runCommand(argv, {
    ...runOpts({ execute: input.execute, timeoutMs: 180_000, onLog: input.onLog, signal: input.signal }),
  });
  return {
    ok: input.execute ? r.exitCode === 0 : true,
    stdout: r.stdout,
    stderr: r.stderr,
    argv,
  };
}

export async function composeLogs(input: {
  host: HostExecutor;
  file: string;
  project: string;
  tail?: number;
}): Promise<{ lines: string[]; notes: string[] }> {
  const tail = Math.min(500, Math.max(20, input.tail ?? 200));
  const argv = [
    'docker',
    'compose',
    '-f',
    input.file,
    '-p',
    input.project,
    'logs',
    '--no-color',
    '--tail',
    String(tail),
  ];
  try {
    const r = await input.host.runCommand(argv, { timeoutMs: 20_000 });
    const text = `${r.stdout}\n${r.stderr}`.trim();
    return {
      lines: text ? text.split('\n') : [],
      notes: r.exitCode === 0 ? [] : ['compose logs failed'],
    };
  } catch (e) {
    return { lines: [], notes: [e instanceof Error ? e.message : 'compose logs unavailable'] };
  }
}

export async function composePsRunning(input: {
  host: HostExecutor;
  file: string;
  project: string;
}): Promise<boolean> {
  const info = await composePsInfo(input);
  return info.running;
}

/** Compose `ps --format json` may be a JSON array (v2.29+) or NDJSON. */
export function composePsStatesFromStdout(stdout: string): string[] {
  return parseJsonLines(stdout)
    .map((o) =>
      reconcileDockerState(
        String(o.State ?? o.state ?? ''),
        String(o.Status ?? o.status ?? ''),
      ),
    )
    .filter(Boolean);
}

export type ComposePsInfo = {
  running: boolean;
  restarting: boolean;
  exited: boolean;
  created: boolean;
  missing: boolean;
  restartCount: number | null;
  exitCode: number | null;
};

export function restartCountFromStatus(status: string): number | null {
  const m = String(status ?? '').match(/restarting\s*\((\d+)\)/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

export function composePsInfoFromStates(
  states: string[],
  hasIds: boolean,
  restartCount: number | null = null,
): ComposePsInfo {
  if (!states.length) {
    if (!hasIds) {
      return {
        running: false,
        restarting: false,
        exited: false,
        created: false,
        missing: true,
        restartCount: null,
        exitCode: null,
      };
    }
    return {
      running: true,
      restarting: false,
      exited: false,
      created: false,
      missing: false,
      restartCount: null,
      exitCode: null,
    };
  }
  const restarting = states.some((s) => s.includes('restart'));
  if (states.every((s) => s === 'created')) {
    return {
      running: false,
      restarting: false,
      exited: false,
      created: true,
      missing: false,
      restartCount: null,
      exitCode: null,
    };
  }
  const dead = states.filter((s) => s === 'exited' || s === 'dead');
  const live = states.filter((s) => s === 'running' || s === 'starting');
  return {
    running: live.length > 0 && dead.length === 0 && !restarting,
    restarting,
    exited: dead.length > 0 && live.length === 0 && !restarting,
    created: false,
    missing: false,
    restartCount: restarting ? restartCount : null,
    exitCode: null,
  };
}

export function composePsInfoFromStdout(stdout: string): ComposePsInfo | null {
  const rows = parseJsonLines(stdout);
  if (!rows.length) return null;
  const states = rows
    .map((o) =>
      reconcileDockerState(
        String(o.State ?? o.state ?? ''),
        String(o.Status ?? o.status ?? ''),
      ),
    )
    .filter(Boolean);
  if (!states.length) return null;
  let restartCount: number | null = null;
  let exitCode: number | null = null;
  for (const o of rows) {
    const n = restartCountFromStatus(String(o.Status ?? o.status ?? ''));
    if (n != null) restartCount = Math.max(restartCount ?? 0, n);
    const code = Number(o.ExitCode ?? o.exitCode);
    if (Number.isInteger(code) && code !== 0) exitCode = code;
  }
  const info = composePsInfoFromStates(states, true, restartCount);
  return { ...info, exitCode };
}

export async function composePsInfo(input: {
  host: HostExecutor;
  file: string;
  project: string;
}): Promise<ComposePsInfo> {
  try {
    const fmt = await input.host.runCommand(
      ['docker', 'compose', '-f', input.file, '-p', input.project, 'ps', '--format', 'json'],
      { timeoutMs: 15_000 },
    );
    if (fmt.exitCode === 0 && fmt.stdout.trim()) {
      const fromJson = composePsInfoFromStdout(fmt.stdout);
      if (fromJson) return fromJson;
    }
    const q = await input.host.runCommand(
      ['docker', 'compose', '-f', input.file, '-p', input.project, 'ps', '-q', '-a'],
      { timeoutMs: 15_000 },
    );
    const ids = q.exitCode === 0 && q.stdout.trim().length > 0;
    return composePsInfoFromStates([], ids);
  } catch {
    return {
      running: false,
      restarting: false,
      exited: false,
      created: false,
      missing: true,
      restartCount: null,
      exitCode: null,
    };
  }
}
