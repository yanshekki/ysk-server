/**
 * CLI argv helpers — parse globals before command/sub extraction.
 * Value flags support both `--name VALUE` and `--name=VALUE`.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeLocale, type LocaleCode } from 'ysk-server-shared';

/** Flags whose next token is a value (never a command/sub). */
export const CLI_VALUE_FLAGS = new Set([
  '--data-dir',
  '--config',
  '--locale',
  '--id',
  '--name',
  '--user',
  '--username',
  '--password',
  '--admin-user',
  '--admin-password',
  '--confirm-username',
  '--confirm',
  '--confirm-phrase',
  '--domain',
  '--server-name',
  '--engine',
  '--q',
  '--query',
  '--role',
  '--package-id',
  '--host',
  '--listen-host',
  '--port',
  '--http-port',
  '--udp-port',
  '--listen-port',
  '--kind',
  '--to',
  '--current',
  '--candidate',
  '--package',
  '--packages',
  '--feature',
  '--ids',
  '--tool',
  '--arg',
  '--ip',
  '--dns',
  '--zone',
  '--source',
  '--lines',
  '--unit',
  '--scope',
  '--keep-token',
  '--token',
  '--ttl-minutes',
  '--path',
  '--file',
  '--conf',
  '--conf-file',
  '--connect-host',
  '--desktop',
  '--geometry',
  '--depth',
  '--rfb-bind',
  '--display',
  '--display-min',
  '--display-max',
  '--service',
  '--mode',
  '--allow-from',
  '--allow-countries',
  '--ports',
  '--decision',
  '--exposure-decision',
  '--reason',
  '--provider',
  '--default-provider',
  '--trust-mode',
  '--enabled-providers',
  '--custom-cidrs',
  '--custom-header',
  '--plan',
  '--bundles',
  '--target',
  '--action',
  '--root-password',
  '--data-policy',
  '--latest',
  '--email',
  '--cert',
  '--key',
  '--out',
  '--proto',
  '--access-mode',
  '--lan-cidrs',
  '--endpoint',
  '--public-host',
  '--project-id',
  '--projectId',
  '--upstream',
  '--root',
  '--if-exists',
  '--changes',
  '--cves',
  '--risk',
  '--local',
  '--job',
  '--limit',
  '--offset',
  // Short value flags (docker run / compose)
  '-p',
  '-e',
  '-v',
  '-f',
  // Extended value flags across cli.ts & src/cli/*.ts
  '--access-log',
  '--account-id',
  '--admin',
  '--agent-id',
  '--algo',
  '--alias-id',
  '--auto-clear',
  '--bandwidth-mb',
  '--base-url',
  '--bin',
  '--bind',
  '--body',
  '--branch',
  '--capabilities',
  '--catchall',
  '--cert-file',
  '--cf-token',
  '--chain',
  '--cl',
  '--cl-tag',
  '--client',
  '--client-max-body',
  '--cluster-name',
  '--cmd',
  '--code',
  '--command',
  '--comment',
  '--components',
  '--confirm-name',
  '--content',
  '--control-plane',
  '--count',
  '--cpu-quota',
  '--cpus',
  '--cred-id',
  '--cron',
  '--data',
  '--data-path',
  '--database',
  '--databases',
  '--days',
  '--db',
  '--destinations',
  '--dir',
  '--disk-mb',
  '--domains',
  '--dst',
  '--edge',
  '--edge-id',
  '--el',
  '--el-tag',
  '--entry',
  '--env',
  '--exclude',
  '--exclude-list',
  '--exclusions',
  '--exclusions-file',
  '--expires',
  '--expires-at',
  '--extensions',
  '--fleet-agent-id',
  '--fqdn',
  '--from',
  '--from-json',
  '--fullchain',
  '--git-url',
  '--grep',
  '--group',
  '--health-url',
  '--home',
  '--home-path',
  '--hours',
  '--identity',
  '--identity-file',
  '--identity-id',
  '--image',
  '--imap',
  '--in',
  '--interval',
  '--ipv4',
  '--ipv6',
  '--json-patch',
  '--json-records',
  '--keepalive',
  '--kes-file',
  '--key-file',
  '--label',
  '--limit-nofile',
  '--magnet',
  '--mail',
  '--mail-host',
  '--max-databases',
  '--max-dbs',
  '--max-domains',
  '--max-level',
  '--max-mailboxes',
  '--max-projects',
  '--max-size',
  '--maxmemory',
  '--member',
  '--memory',
  '--memory-max',
  '--method',
  '--network',
  '--node-tag',
  '--notes',
  '--old-command',
  '--old-raw',
  '--old-schedule',
  '--op',
  '--opcert-file',
  '--order',
  '--origin-project',
  '--origin-url',
  '--owner-user-id',
  '--pasv-max',
  '--pasv-min',
  '--patch',
  '--pattern',
  '--plugins',
  '--pool-slug',
  '--preset',
  '--priority',
  '--privkey',
  '--profile',
  '--project',
  '--purpose',
  '--quota-mb',
  '--rate',
  '--records',
  '--ref',
  '--region',
  '--relay-host',
  '--remote-host',
  '--remote-kind',
  '--remote-password',
  '--remote-path',
  '--remote-port',
  '--remote-user',
  '--restart',
  '--restic-password',
  '--restic-repo',
  '--restic-s3',
  '--rfc-key-file',
  '--rfc-server',
  '--rpc-port',
  '--runtime',
  '--runtime-version',
  '--s3-access-key',
  '--s3-bucket',
  '--s3-endpoint',
  '--s3-region',
  '--s3-secret',
  '--san-dns',
  '--schedule',
  '--security',
  '--server',
  '--server-ip',
  '--server-ipv6',
  '--session',
  '--set',
  '--since',
  '--site-id',
  '--size',
  '--slug',
  '--smtp',
  '--snapshot',
  '--snapshot-id',
  '--sort',
  '--src',
  '--ssh-host',
  '--ssh-identity',
  '--ssh-port',
  '--ssh-user',
  '--sst',
  '--subject',
  '--system-dir',
  '--tag',
  '--tail',
  '--target-data-dir',
  '--tasks-max',
  '--template',
  '--time',
  '--totp',
  '--ttl',
  '--ttl-hours',
  '--type',
  '--upgrade',
  '--url',
  '--user-id',
  '--value',
  '--volume',
  '--vrf-file',
  '--web-root',
]);

/** Slice a list when `--limit` / `--offset` are present. Omitted limit = full list. */
export function applyLimit<T>(
  items: T[],
  args: string[],
): {
  items: T[];
  meta: { total: number; shown: number; offset: number; limit: number | null };
} {
  const total = items.length;
  const limitRaw = getOpt(args, '--limit');
  const offset = Math.max(0, Number(getOpt(args, '--offset') ?? 0) || 0);
  if (limitRaw == null || limitRaw === '') {
    return { items, meta: { total, shown: total, offset: 0, limit: null } };
  }
  const limit = Math.max(0, Number(limitRaw) || 0);
  const sliced = items.slice(offset, offset + limit);
  return {
    items: sliced,
    meta: { total, shown: sliced.length, offset, limit },
  };
}

const BOOL_GLOBALS = new Set([
  '--json',
  '--help',
  '-h',
  '--execute',
  '--apply',
  '--version',
  '-V',
  '--dry-run',
  '--force',
  '--non-interactive',
  '--check',
]);

export type ParsedCliArgv = {
  /** argv without the node/script prefix */
  raw: string[];
  command: string | undefined;
  /** Non-flag tokens including command */
  tokens: string[];
  dataDir?: string;
  config?: string;
  localeFlag?: string;
  json: boolean;
  help: boolean;
  execute: boolean;
  version: boolean;
};

export function flagTakesValue(name: string): boolean {
  return CLI_VALUE_FLAGS.has(name);
}

/** Read `--name VALUE` or `--name=VALUE`. */
export function getOpt(args: string[], name: string): string | undefined {
  const eqPrefix = `${name}=`;
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? '';
    if (a === name) {
      const next = args[i + 1];
      if (next != null && !next.startsWith('-')) return next;
      return undefined;
    }
    if (a.startsWith(eqPrefix)) return a.slice(eqPrefix.length);
  }
  return undefined;
}

/** Read all occurrences of repeatable `--name VALUE` / `-n VALUE` / `--name=VALUE`. */
export function getOptAll(args: string[], ...names: string[]): string[] {
  const out: string[] = [];
  const nameSet = new Set(names);
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? '';
    if (nameSet.has(a)) {
      const next = args[i + 1];
      if (next != null && !next.startsWith('-')) {
        out.push(next);
        i += 1;
      }
      continue;
    }
    for (const n of names) {
      const eqPrefix = `${n}=`;
      if (a.startsWith(eqPrefix)) {
        out.push(a.slice(eqPrefix.length));
        break;
      }
    }
  }
  return out;
}

export function hasFlag(args: string[], name: string): boolean {
  if (args.includes(name)) return true;
  const eq = `${name}=`;
  return args.some((a) => a.startsWith(eq));
}

export function wantsHostExecute(args: string[]): boolean {
  return hasFlag(args, '--execute') || hasFlag(args, '--apply');
}

/**
 * Positionals after skipping flags and their values.
 * `--json projects list` → ['projects', 'list']
 * `backup --data-dir /var/lib/ysk-server` → ['backup']
 */
export function cliPositionals(args: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? '';
    if (a === '--') {
      out.push(...args.slice(i + 1));
      break;
    }
    if (a.startsWith('-') && a.includes('=')) continue;
    if (a.startsWith('-')) {
      if (flagTakesValue(a) && args[i + 1] && !args[i + 1]!.startsWith('-')) {
        i += 1;
      }
      continue;
    }
    out.push(a);
  }
  return out;
}

export function parseCliArgv(args: string[]): ParsedCliArgv {
  const tokens = cliPositionals(args);
  return {
    raw: args,
    command: tokens[0],
    tokens,
    dataDir: getOpt(args, '--data-dir'),
    config: getOpt(args, '--config'),
    localeFlag: getOpt(args, '--locale'),
    json: hasFlag(args, '--json'),
    help: hasFlag(args, '--help') || hasFlag(args, '-h'),
    execute: wantsHostExecute(args),
    version: hasFlag(args, '--version') || hasFlag(args, '-V'),
  };
}

/** CLI language: --locale → YSK_LOCALE → en (never LANG). */
export function cliLocale(
  flag?: string | null,
  env: NodeJS.ProcessEnv = process.env,
): LocaleCode {
  const fromFlag = flag?.trim();
  if (fromFlag) return normalizeLocale(fromFlag);
  const fromEnv = env.YSK_LOCALE?.trim();
  if (fromEnv) return normalizeLocale(fromEnv);
  return 'en';
}

export const PRODUCT_DATA_DIR = '/var/lib/ysk-server';

/**
 * Resolve control-plane data dir:
 * flag → YSK_DATA_DIR → /var/lib/ysk-server when root + ysk.json → undefined (cwd/.ysk).
 */
export function resolveCliDataDir(
  optsOrArgs?:
    | string[]
    | {
        flag?: string;
        env?: NodeJS.ProcessEnv;
        uid?: number;
        productDir?: string;
        existsSync?: (p: string) => boolean;
      },
): string | undefined {
  const opts = Array.isArray(optsOrArgs)
    ? { flag: getOpt(optsOrArgs, '--data-dir') }
    : (optsOrArgs ?? {});
  const flag = opts.flag?.trim();
  if (flag) return flag;
  const envDir = (opts.env ?? process.env).YSK_DATA_DIR?.trim();
  if (envDir) return envDir;
  const product = opts.productDir ?? PRODUCT_DATA_DIR;
  const uid =
    opts.uid ??
    (typeof process.getuid === 'function' ? process.getuid() : -1);
  const exists = opts.existsSync ?? existsSync;
  if (uid === 0 && exists(join(product, 'ysk.json'))) return product;
  return undefined;
}

export { BOOL_GLOBALS };
