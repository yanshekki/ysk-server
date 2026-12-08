/**
 * Real backup (tar) and cron job management under dataDir.
 */

import {
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
  readFileSync,
  renameSync,
  copyFileSync,
  statSync,
  unlinkSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { userInfo } from 'node:os';
import { randomUUID } from 'node:crypto';
import { ErrorCodes, YskError, tl} from 'ysk-server-shared';
import type { HostExecutor } from '../host/executor.js';
import type { YskDatabase } from '../db/database.js';
import { encryptPrivateKey, decryptPrivateKey, resolveMasterKey } from '../security/ssh-identity/crypto.js';
import { planCronJob } from './extras.js';
import { publicFilesRoot } from '../files/manager.js';
import { shellQuote } from './project-user-run.js';
import {
  findHostJobRaw,
  isInstallOwnedCronUser,
  parseJobFields,
  rewriteHostCronLine,
  runHostCronCommand,
  type HostCronRewriteNext,
  type HostCronRewriteResult,
} from './cron-host-rewrite.js';

/** Constrain archive under dataDir/backups/<projectId>/ */
export function resolveManagedBackupArchive(
  dataDir: string,
  projectId: string,
  archiveName: string,
): { ok: true; root: string; path: string; name: string } | { ok: false; notes: string[] } {
  const id = String(projectId ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  if (!id) return { ok: false, notes: [tl('notes.auto.n1115')] };
  const safeName = String(archiveName ?? '')
    .replace(/[/\\]/g, '')
    .replace(/\0/g, '');
  if (!safeName.endsWith('.tar.gz') || safeName.includes('..')) {
    return { ok: false, notes: [tl('notes.auto.n1116')] };
  }
  const root = resolve(join(dataDir, 'backups', id));
  const archivePath = resolve(join(root, safeName));
  const rootPrefix = root.endsWith(sep) ? root : root + sep;
  if (archivePath !== root && !archivePath.startsWith(rootPrefix)) {
    return { ok: false, notes: [tl('notes.auto.n1460')] };
  }
  return { ok: true, root, path: archivePath, name: safeName };
}

export interface BackupResult {
  ok: boolean;
  archivePath?: string;
  bytes?: number;
  includesDatabase?: boolean;
  notes: string[];
  commandResults: Array<{ argv: string[]; exitCode: number; stderr: string }>;
}

export interface BackupListItem {
  projectId: string;
  name: string;
  path: string;
  bytes: number;
  mtime: string;
}

/**
 * List backup archives under dataDir/backups.
 */
export function listBackups(dataDir: string): BackupListItem[] {
  const root = join(dataDir, 'backups');
  if (!existsSync(root)) return [];
  const out: BackupListItem[] = [];
  for (const projectId of readdirSync(root)) {
    if (projectId === '.trash' || projectId.startsWith('.')) continue;
    const dir = join(root, projectId);
    try {
      if (!statSync(dir).isDirectory()) continue;
      for (const name of readdirSync(dir).filter((f) => f.endsWith('.tar.gz'))) {
        const path = join(dir, name);
        const st = statSync(path);
        out.push({
          projectId,
          name,
          path,
          bytes: st.size,
          mtime: st.mtime.toISOString() });
      }
    } catch {
      /* skip */
    }
  }
  return out.sort((a, b) => (a.mtime < b.mtime ? 1 : -1));
}

/** Notes that mean "not attempted" (skip) — Chinese or English */
export function isBackupSkipNote(note: string): boolean {
  const n = note.trim();
  if (!n) return false;
  if (/blocked|YSK_EXECUTE|YSK_FORBIDDEN|requires execute/i.test(n)) return false;
  if (/^skip(?:ped)?\b/i.test(n)) return true;
  const prefixes = [tl('notes.auto.n1252'), tl('notes.auto.n1461')]
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  return prefixes.some((p) => n.startsWith(p));
}

export function isBackupSkippedResult(r: {
  ok: boolean;
  notes: string[];
  skipped?: boolean;
}): boolean {
  if (r.skipped === true) return true;
  return r.notes.some(isBackupSkipNote);
}

/**
 * Backup every project that has a home_dir on disk.
 * - 0 projects → ok (nothing to do)
 * - missing home → skipped (not a failure)
 * - ok only if every *attempted* backup succeeds
 */
export async function backupAllProjects(input: {
  host: HostExecutor;
  dataDir: string;
  projects: Array<{ id: string; home_dir: string; name?: string }>;
  excludes?: string[];
}): Promise<{
  ok: boolean;
  results: Array<BackupResult & { projectId: string; skipped?: boolean }>;
  notes: string[];
  empty?: boolean;
}> {
  if (input.projects.length === 0) {
    return {
      ok: true,
      empty: true,
      results: [],
      notes: [tl('notes.auto.n1050')] };
  }

  const results: Array<BackupResult & { projectId: string; skipped?: boolean }> = [];
  for (const p of input.projects) {
    if (!existsSync(p.home_dir)) {
      results.push({
        projectId: p.id,
        ok: true, // skip is not a hard failure of the job
        skipped: true,
        notes: [tl('notes.auto.t0325', { v0: (p.home_dir) })],
        commandResults: [] });
      continue;
    }
    try {
      const r = await backupProject({
        host: input.host,
        dataDir: input.dataDir,
        projectId: p.id,
        homeDir: p.home_dir,
        excludes: input.excludes });
      results.push({ projectId: p.id, ...r });
    } catch (e) {
      results.push({
        projectId: p.id,
        ok: false,
        notes: [e instanceof Error ? e.message : String(e)],
        commandResults: [] });
    }
  }

  const skipped = results.filter((r) => isBackupSkippedResult(r));
  const attempted = results.filter((r) => !isBackupSkippedResult(r));
  // No attempts (all skipped) → ok; otherwise every attempt must succeed
  const ok =
    attempted.length === 0 ? true : attempted.every((r) => r.ok);

  const notes: string[] = [
    attempted.length === 0
      ? tl('notes.auto.n0590')
      : !ok
        ? tl('notes.auto.n1492')
        : skipped.length
          ? tl('notes.backup.partialOk', { n: skipped.length })
          : tl('notes.auto.n0589'),
  ];

  return { ok, results, notes };
}

/**
 * Re-localize a persisted last_backup_run payload under the current request locale.
 * Historical runs stored free-text notes (often zh-HK); recompute summary notes from structure.
 */
export function localizeLastBackupRun(
  last: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!last || typeof last !== 'object') return last ?? null;
  const results = Array.isArray(last.results)
    ? (last.results as Array<{ ok: boolean; notes?: string[]; skipped?: boolean }>)
    : [];
  const asSkip = (r: { ok: boolean; notes?: string[]; skipped?: boolean }) =>
    r.skipped === true ||
    isBackupSkippedResult({ ok: r.ok, notes: r.notes ?? [], skipped: r.skipped });
  let skipped = results.filter(asSkip);
  let attempted = results.filter((r) => !asSkip(r));
  const singleProjectOk =
    String(last.source || '') === 'projects.backup' && Boolean(last.archivePath);
  if (singleProjectOk && attempted.length === 0) {
    attempted = [{ ok: true, notes: [] }];
    skipped = [];
  }
  const singleOk = last.ok === true || singleProjectOk;
  let conclusion: string;
  if (singleOk) {
    if (attempted.length === 0 && String(last.source || '') !== 'projects.backup') {
      conclusion = tl('notes.auto.n0590');
    } else if (skipped.length > 0) {
      conclusion = tl('notes.backup.partialOk', { n: skipped.length });
    } else {
      conclusion = tl('notes.auto.n0589');
    }
  } else if (last.ok === false) {
    conclusion = tl('notes.auto.n1492');
  } else if (attempted.length === 0 && results.length === 0 && last.archivePath) {
    conclusion = tl('notes.auto.n0589');
  } else {
    conclusion = tl('notes.auto.n1492');
  }
  const notes: string[] = [conclusion];
  if (last.sideOk === false) {
    notes.push(tl('notes.auto.n1482'));
  } else if (
    last.sideOk === true &&
    Array.isArray(last.sideResults) &&
    (last.sideResults as unknown[]).length > 0
  ) {
    notes.push(tl('notes.auto.n1486'));
  }

  // Per-result notes: pass through (may be free-text errors); skip detection uses skipped flag
  return { ...last, notes };
}

/**
 * Create tar.gz of project home into dataDir/backups/<projectId>/.
 */
export async function backupProject(input: {
  host: HostExecutor;
  dataDir: string;
  projectId: string;
  homeDir: string;
  extraSources?: string[];
  /** tar --exclude patterns e.g. node_modules, .git */
  excludes?: string[];
}): Promise<BackupResult> {
  if (!existsSync(input.homeDir)) {
    throw new YskError(ErrorCodes.NOT_FOUND, tl('notes.auto.t0328', { v0: (input.homeDir) }), {
      httpStatus: 404 });
  }
  const destDir = join(input.dataDir, 'backups', input.projectId);
  mkdirSync(destDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archivePath = join(destDir, `backup-${stamp}.tar.gz`);
  const sources = [input.homeDir, ...(input.extraSources ?? [])];
  const defaultExcludes = [
    '.env',
    '.env.*',
    '.db.env',
    'app/.env',
    'app/.db.env',
    '**/.env',
    '**/.db.env',
  ];
  const excludeArgs = [...defaultExcludes, ...(input.excludes ?? [])].flatMap((e) => [
    '--exclude',
    e,
  ]);
  // tar from parent with relative paths when possible
  const tarTimeoutMs = 600_000; // large homes
  const r = await input.host.runCommand(
    [
      'tar',
      '-czf',
      archivePath,
      ...excludeArgs,
      '-C',
      '/',
      ...sources.map((s) => s.replace(/^\//, '')),
    ],
    { timeoutMs: tarTimeoutMs },
  );
  if (r.exitCode !== 0) {
    // fallback: tar with absolute paths
    const r2 = await input.host.runCommand(['tar', '-czf', archivePath, ...sources], {
      timeoutMs: tarTimeoutMs });
    if (r2.exitCode !== 0) {
      return {
        ok: false,
        notes: [tl('notes.auto.t0329', { v0: (r2.stderr || r.stderr) })],
        commandResults: [
          { argv: ['tar', '...'], exitCode: r.exitCode, stderr: r.stderr },
          { argv: ['tar', '...'], exitCode: r2.exitCode, stderr: r2.stderr },
        ] };
    }
  }
  let bytes = 0;
  try {
    bytes = statSync(archivePath).size;
  } catch {
    /* ignore */
  }
  // retention: keep last 10 (plus matching sidecars)
  const files = readdirSync(destDir)
    .filter((f) => f.endsWith('.tar.gz'))
    .sort()
    .reverse();
  for (const old of files.slice(10)) {
    const base = old.replace(/\.tar\.gz$/, '');
    for (const ext of ['.tar.gz', '.sql', '.env.enc']) {
      try {
        const p = join(destDir, `${base}${ext}`);
        if (existsSync(p)) unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
  }
  const notes = [
    tl('notes.auto.t0330', { v0: archivePath }),
    tl('notes.auto.n0556'),
  ];
  const envSidecar = maybeSaveEncryptedEnvSidecar({
    dataDir: input.dataDir,
    projectId: input.projectId,
    homeDir: input.homeDir,
    destDir,
    stamp,
  });
  notes.push(...envSidecar.notes);

  let includesDatabase = false;
  const sidecar = await maybeDumpSqlSidecar({
    host: input.host,
    dataDir: input.dataDir,
    homeDir: input.homeDir,
    destDir,
    stamp,
  });
  notes.push(...sidecar.notes);
  includesDatabase = sidecar.ok;
  if (!includesDatabase) {
    notes.push('Home tar only — no SQL dump.');
  }

  return {
    ok: true,
    archivePath,
    bytes,
    includesDatabase,
    notes,
    commandResults: [{ argv: ['tar', '-czf', archivePath], exitCode: 0, stderr: '' }] };
}

const ENV_SIDECAR_CANDIDATES = ['.env', '.db.env', 'app/.env', 'app/.db.env'] as const;

function maybeSaveEncryptedEnvSidecar(input: {
  dataDir: string;
  projectId: string;
  homeDir: string;
  destDir: string;
  stamp: string;
}): { saved: boolean; notes: string[] } {
  const collected: Record<string, string> = {};
  for (const rel of ENV_SIDECAR_CANDIDATES) {
    const abs = join(input.homeDir, rel);
    if (existsSync(abs)) {
      try {
        collected[rel] = readFileSync(abs, 'utf8');
      } catch {
        /* ignore unreadable */
      }
    }
  }
  if (Object.keys(collected).length === 0) return { saved: false, notes: [] };
  try {
    const { key } = resolveMasterKey(input.dataDir);
    const payload = JSON.stringify(collected);
    const blob = 'yskenc:v1:' + encryptPrivateKey(key, `backup-env:${input.projectId}`, payload);
    const outPath = join(input.destDir, `backup-${input.stamp}.env.enc`);
    writeFileSync(outPath, blob, { encoding: 'utf8', mode: 0o600 });
    return { saved: true, notes: [`Encrypted env sidecar saved (${Object.keys(collected).length} file(s)).`] };
  } catch {
    return { saved: false, notes: [] };
  }
}

function maybeRestoreEncryptedEnvSidecar(input: {
  dataDir: string;
  projectId: string;
  archivePath: string;
  homeDir: string;
}): string[] {
  const encPath = input.archivePath.replace(/\.tar\.gz$/, '.env.enc');
  if (!existsSync(encPath)) return [];
  try {
    const stored = readFileSync(encPath, 'utf8').trim();
    if (!stored.startsWith('yskenc:v1:')) return [];
    const { key } = resolveMasterKey(input.dataDir);
    const json = decryptPrivateKey(key, `backup-env:${input.projectId}`, stored.slice('yskenc:v1:'.length));
    const files = JSON.parse(json) as Record<string, string>;
    let count = 0;
    for (const rel of ENV_SIDECAR_CANDIDATES) {
      if (typeof files[rel] !== 'string') continue;
      const abs = join(input.homeDir, rel);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, files[rel], { encoding: 'utf8', mode: 0o600 });
      count++;
    }
    return count > 0 ? [`Restored ${count} encrypted env file(s).`] : [];
  } catch {
    return ['Encrypted env sidecar could not be decrypted with current master key.'];
  }
}

async function maybeRestoreSqlSidecar(input: {
  host: HostExecutor;
  archivePath: string;
  homeDir: string;
}): Promise<{ ok: boolean; attempted: boolean; notes: string[] }> {
  const sqlPath = input.archivePath.replace(/\.tar\.gz$/, '.sql');
  if (!existsSync(sqlPath)) return { ok: true, attempted: false, notes: [] };
  const candidates = [join(input.homeDir, '.db.env'), join(input.homeDir, 'app', '.db.env')];
  let envPath = '';
  for (const p of candidates) {
    if (existsSync(p)) {
      envPath = p;
      break;
    }
  }
  if (!envPath) {
    return {
      ok: true,
      attempted: false,
      notes: [`SQL dump found (${sqlPath}) — skipped auto-import because .db.env is absent.`],
    };
  }
  let parsed: ReturnType<typeof parseDbEnvFile>;
  try {
    parsed = parseDbEnvFile(readFileSync(envPath, 'utf8'));
  } catch {
    return { ok: false, attempted: true, notes: [tl('notes.backup.dbEnvUnreadable')] };
  }
  if (!parsed.dbName) {
    return { ok: false, attempted: true, notes: [tl('notes.backup.dbEnvNoName')] };
  }
  const { importSqlDatabase } = await import('./db-dump.js');
  const imp = await importSqlDatabase({
    host: input.host,
    engine: parsed.engine,
    dbName: parsed.dbName,
    sqlPath,
    username: parsed.username,
    password: parsed.password,
  });
  return { ok: imp.ok, attempted: true, notes: imp.notes };
}

export function parseDbEnvFile(text: string): {
  engine: 'mysql' | 'mariadb' | 'postgres';
  dbName?: string;
  username?: string;
  password?: string;
} {
  const map: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const raw = line.trim();
    if (!raw || raw.startsWith('#')) continue;
    const i = raw.indexOf('=');
    if (i < 0) continue;
    const k = raw.slice(0, i).trim().toUpperCase();
    const v = raw.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    map[k] = v;
  }
  const engineRaw = (map.ENGINE || map.DB_ENGINE || map.DB_DRIVER || '').toLowerCase();
  let engine: 'mysql' | 'mariadb' | 'postgres' = 'mariadb';
  if (engineRaw.includes('postgres') || engineRaw.includes('pgsql')) engine = 'postgres';
  else if (engineRaw.includes('mysql') && !engineRaw.includes('maria')) engine = 'mysql';
  return {
    engine,
    dbName: map.DB || map.DB_NAME || map.MYSQL_DATABASE || map.POSTGRES_DB,
    username: map.USER || map.DB_USER || map.MYSQL_USER || map.POSTGRES_USER,
    password: map.PASSWORD || map.DB_PASSWORD || map.MYSQL_PASSWORD || map.POSTGRES_PASSWORD,
  };
}

async function maybeDumpSqlSidecar(input: {
  host: HostExecutor;
  dataDir: string;
  homeDir: string;
  destDir: string;
  stamp: string;
}): Promise<{ ok: boolean; notes: string[] }> {
  const candidates = [join(input.homeDir, '.db.env'), join(input.homeDir, 'app', '.db.env')];
  let envPath = '';
  for (const p of candidates) {
    if (existsSync(p)) {
      envPath = p;
      break;
    }
  }
  if (!envPath) return { ok: false, notes: [] };
  let parsed: ReturnType<typeof parseDbEnvFile>;
  try {
    parsed = parseDbEnvFile(readFileSync(envPath, 'utf8'));
  } catch {
    return { ok: false, notes: [tl('notes.backup.dbEnvUnreadable')] };
  }
  if (!parsed.dbName) {
    return { ok: false, notes: [tl('notes.backup.dbEnvNoName')] };
  }
  const { dumpSqlDatabase } = await import('./db-dump.js');
  const out = join(input.destDir, `backup-${input.stamp}.sql`);
  const dump = await dumpSqlDatabase({
    host: input.host,
    dataDir: input.dataDir,
    engine: parsed.engine,
    dbName: parsed.dbName,
    username: parsed.username,
    password: parsed.password,
    outputPath: out,
  });
  return { ok: Boolean(dump.ok), notes: dump.notes };
}

/**
 * Restore a managed backup archive into the project home.
 * Path must live under dataDir/backups/<projectId>/ — never accepts arbitrary paths.
 */
export async function restoreProjectBackup(input: {
  host: HostExecutor;
  dataDir: string;
  projectId: string;
  archiveName: string;
  homeDir: string;
  /** When set, chown home to project user after restore (root+execute) */
  linuxUser?: string;
  linuxGroup?: string;
  /**
   * full = entire archive (default)
   * web = only files under project home (strip to app/ when possible)
   * dry-run = list archive contents only
   */
  mode?: 'full' | 'web' | 'dry-run';
  /**
   * Extract into this directory instead of homeDir (web/full).
   * Must stay under homeDir or the control-plane public files root.
   */
  targetDir?: string;
}): Promise<BackupResult> {
  const resolved = resolveManagedBackupArchive(
    input.dataDir,
    input.projectId,
    input.archiveName,
  );
  if (!resolved.ok) {
    throw new YskError(ErrorCodes.VALIDATION, resolved.notes[0] ?? tl('notes.auto.n1111'), {
      httpStatus: 400 });
  }
  const { path: archivePath, name: safeName } = resolved;
  if (!existsSync(archivePath)) {
    throw new YskError(ErrorCodes.NOT_FOUND, tl('notes.backup.fileNotFound'), { httpStatus: 404 });
  }
  const mode = input.mode ?? 'full';

  if (mode === 'dry-run') {
    const r = await input.host.runCommand(['tar', '-tzf', archivePath], { timeoutMs: 60_000 });
    const listing = (r.stdout || '').split('\n').filter(Boolean);
    const shown = listing.slice(0, 12);
    return {
      ok: r.exitCode === 0,
      archivePath,
      notes: [
        r.exitCode === 0
          ? tl('notes.auto.t0331', { v0: listing.length, v1: shown.length })
          : tl('notes.auto.t0332', { v0: (r.stderr) }),
        ...shown.map((l) => `  ${l}`),
      ],
      commandResults: [{ argv: ['tar', '-tzf', archivePath], exitCode: r.exitCode, stderr: r.stderr }] };
  }

  if (!existsSync(input.homeDir)) {
    mkdirSync(input.homeDir, { recursive: true });
  }

  const destHome = resolveRestoreTargetDir(input.homeDir, input.dataDir, input.targetDir);
  if (!existsSync(destHome)) mkdirSync(destHome, { recursive: true });

  const extractToDest = Boolean(mode === 'web' || input.targetDir);
  const homePrefix = input.homeDir.replace(/^\/+|\/+$/g, '');
  const archiveCheck = await validateTarArchiveSafety(input.host, archivePath, {
    checkMemberPrefix: homePrefix,
  });
  if (!archiveCheck.ok) {
    if (archiveCheck.listingFailed) {
      return {
        ok: false,
        archivePath,
        notes: [tl('notes.auto.t0334', { v0: archiveCheck.reason ?? '' })],
        commandResults: [{ argv: ['tar', '-tzf', archivePath], exitCode: 1, stderr: archiveCheck.reason ?? '' }],
      };
    }
    throw new YskError(
      ErrorCodes.SANDBOX_VIOLATION,
      archiveCheck.reason ?? tl('notes.backup.targetOutside'),
      { httpStatus: 403 },
    );
  }

  if (extractToDest) {
    const r2 = await input.host.runCommand(
      ['tar', '--no-same-owner', '-xzf', archivePath, '-C', destHome],
      { timeoutMs: 180_000 },
    );
    const notes =
      r2.exitCode === 0
        ? [tl('notes.auto.t0333', { v0: destHome })]
        : [tl('notes.auto.t0334', { v0: (r2.stderr) })];
    if (r2.exitCode === 0) {
      notes.push(...(await chownAfterRestore({ ...input, homeDir: destHome })));
    }
    return {
      ok: r2.exitCode === 0,
      archivePath,
      notes,
      commandResults: [
        { argv: ['tar', '--no-same-owner', '-xzf', archivePath, '-C', destHome], exitCode: r2.exitCode, stderr: r2.stderr },
      ] };
  }

  // full: Only extract -C / when every single archive member + link target is strictly inside homeDir;
  // otherwise extract safely into destHome so home-relative archives (e.g. app/index.html) never touch /!
  const extractDir = archiveCheck.allMatchPrefix ? '/' : destHome;
  const r = await input.host.runCommand(['tar', '--no-same-owner', '-xzf', archivePath, '-C', extractDir], {
    timeoutMs: 180_000 });
  if (r.exitCode !== 0 && extractDir === '/') {
    const r2 = await input.host.runCommand(
      ['tar', '--no-same-owner', '-xzf', archivePath, '-C', destHome],
      { timeoutMs: 180_000 },
    );
    if (r2.exitCode !== 0) {
      return {
        ok: false,
        notes: [tl('notes.auto.t0335', { v0: (r2.stderr || r.stderr) })],
        commandResults: [
          { argv: ['tar', '-xzf', archivePath], exitCode: r.exitCode, stderr: r.stderr },
          { argv: ['tar', '-xzf', archivePath], exitCode: r2.exitCode, stderr: r2.stderr },
        ] };
    }
  } else if (r.exitCode !== 0) {
    return {
      ok: false,
      notes: [tl('notes.auto.t0335', { v0: r.stderr })],
      commandResults: [
        { argv: ['tar', '-xzf', archivePath], exitCode: r.exitCode, stderr: r.stderr },
      ],
    };
  }
  const envNotes = maybeRestoreEncryptedEnvSidecar({
    dataDir: input.dataDir,
    projectId: input.projectId,
    archivePath,
    homeDir: input.homeDir,
  });
  const sqlRestore = await maybeRestoreSqlSidecar({
    host: input.host,
    archivePath,
    homeDir: input.homeDir,
  });
  const chownNotes = await chownAfterRestore(input);
  const notes = [
    tl('notes.auto.t0336', { v0: (safeName) }),
    ...envNotes,
    ...sqlRestore.notes,
    ...chownNotes,
  ];
  return {
    ok: sqlRestore.ok,
    includesDatabase: sqlRestore.attempted && sqlRestore.ok,
    archivePath,
    notes,
    commandResults: [{ argv: ['tar', '-xzf', archivePath], exitCode: 0, stderr: '' }] };
}

function resolveRestoreTargetDir(
  homeDir: string,
  dataDir: string,
  targetDir?: string,
): string {
  if (!targetDir?.trim()) return homeDir;
  const abs = resolve(targetDir.trim());
  const allow = [
    resolve(homeDir),
    resolve(join(dataDir, 'restores')),
    resolve(publicFilesRoot(dataDir)),
  ];
  const ok = allow.some((root) => {
    const prefix = root.endsWith(sep) ? root : root + sep;
    return abs === root || abs.startsWith(prefix);
  });
  if (!ok) {
    throw new YskError(ErrorCodes.SANDBOX_VIOLATION, tl('notes.backup.targetOutside'), {
      httpStatus: 403,
    });
  }
  return abs;
}

/**
 * Inspect tar archive entries before extraction to reject path traversal (`..`),
 * absolute paths, and symlink/hardlink targets escaping outside the extraction root (SEC-07).
 */
export async function validateTarArchiveSafety(
  host: HostExecutor,
  archivePath: string,
  opts?: { requiredMemberPrefix?: string; checkMemberPrefix?: string },
): Promise<{ ok: boolean; reason?: string; allMatchPrefix?: boolean; listingFailed?: boolean }> {
  const list = await host.runCommand(['tar', '-tzf', archivePath], { timeoutMs: 60_000 });
  if (list.exitCode !== 0) {
    return {
      ok: false,
      listingFailed: true,
      reason: `tar listing failed: ${(list.stderr || list.stdout).slice(0, 160)}`,
    };
  }
  const reqPrefix = opts?.requiredMemberPrefix?.replace(/^\/+|\/+$/g, '');
  const chkPrefix = (opts?.checkMemberPrefix ?? reqPrefix ?? '').replace(/^\/+|\/+$/g, '');
  let sawEntries = false;
  let allMatchPrefix = Boolean(chkPrefix);
  for (const rawLine of (list.stdout || '').split('\n')) {
    const entry = rawLine.replace(/\r$/, '').trim();
    if (!entry) continue;
    if (entry.includes('\0') || entry.startsWith('/')) {
      return { ok: false, reason: `Unsafe archive entry (absolute path): ${entry}` };
    }
    const clean = entry.replace(/^\.\//, '');
    const parts = clean.split('/').filter(Boolean);
    if (parts.includes('..')) {
      return { ok: false, reason: `Unsafe archive entry (path traversal): ${entry}` };
    }
    const normalized = parts.join('/');
    if (!normalized) continue;
    sawEntries = true;
    if (chkPrefix && normalized !== chkPrefix && !normalized.startsWith(`${chkPrefix}/`)) {
      allMatchPrefix = false;
    }
    if (reqPrefix) {
      if (normalized !== reqPrefix && !normalized.startsWith(`${reqPrefix}/`)) {
        return {
          ok: false,
          reason: `Archive entry ${entry} escapes project home prefix ${reqPrefix}`,
        };
      }
    }
  }
  void sawEntries;

  const verbose = await host.runCommand(['tar', '-tzvf', archivePath], { timeoutMs: 60_000 });
  if (verbose.exitCode === 0 && verbose.stdout) {
    for (const rawLine of verbose.stdout.split('\n')) {
      const line = rawLine.replace(/\r$/, '').trim();
      if (!line) continue;
      const typeChar = line[0];
      if (typeChar !== 'l' && typeChar !== 'h') continue;
      const linkMatch =
        typeChar === 'l' ? line.match(/\s(\S+)\s+->\s+(.+)$/) : line.match(/\s(\S+)\s+link to\s+(.+)$/);
      if (!linkMatch) continue;
      const member = linkMatch[1]!.replace(/^\.\//, '');
      const linkTarget = linkMatch[2]!.trim();
      if (linkTarget.startsWith('/') || linkTarget.includes('\0')) {
        return {
          ok: false,
          reason: `Unsafe archive link target (absolute): ${member} -> ${linkTarget}`,
        };
      }
      const memberDir = member.includes('/') ? member.slice(0, member.lastIndexOf('/')) : '';
      const combinedParts: string[] = [];
      for (const seg of `${memberDir}/${linkTarget}`.split('/')) {
        if (!seg || seg === '.') continue;
        if (seg === '..') {
          if (combinedParts.length === 0) {
            return {
              ok: false,
              reason: `Unsafe archive link escape: ${member} -> ${linkTarget}`,
            };
          }
          combinedParts.pop();
        } else {
          combinedParts.push(seg);
        }
      }
      const resolvedRel = combinedParts.join('/');
      if (chkPrefix && resolvedRel !== chkPrefix && !resolvedRel.startsWith(`${chkPrefix}/`)) {
        allMatchPrefix = false;
      }
      if (reqPrefix) {
        if (resolvedRel !== reqPrefix && !resolvedRel.startsWith(`${reqPrefix}/`)) {
          return {
            ok: false,
            reason: `Unsafe archive link target escapes ${reqPrefix}: ${member} -> ${linkTarget}`,
          };
        }
      }
    }
  }
  return { ok: true, allMatchPrefix };
}

async function chownAfterRestore(input: {
  host: HostExecutor;
  homeDir: string;
  linuxUser?: string;
  linuxGroup?: string;
}): Promise<string[]> {
  const u = input.linuxUser?.trim();
  if (!u) return [];
  if (!input.host.executeEnabled() || !input.host.isRoot()) {
    return [tl('notes.auto.n1488')];
  }
  const g = (input.linuxGroup || u).trim();
  const r = await input.host.runCommand(
    [
      'bash',
      '-c',
      `chown -hR ${shellQuote(u)}:${shellQuote(g)} ${shellQuote(input.homeDir)} 2>&1`,
    ],
    { timeoutMs: 120_000 },
  );
  return r.exitCode === 0
    ? [tl('notes.auto.t0337', { v0: (u), v1: (g), v2: (input.homeDir) })]
    : [tl('notes.tpl.chownFailed', { detail: (r.stderr || r.stdout).slice(0, 120) })];
}

export const BACKUP_TRASH_DAYS = 7;
export const BACKUP_TRASH_RETENTION_MS = BACKUP_TRASH_DAYS * 24 * 60 * 60 * 1000;
const TRASH_DIR = '.trash';

export type BackupTrashItem = BackupListItem & {
  deletedAt: string;
  expiresAt: string;
  trashName: string;
};

type TrashMeta = { deletedAt: string; originalName: string; bytes: number; projectId: string };

function trashRoot(dataDir: string): string {
  return resolve(join(dataDir, 'backups', TRASH_DIR));
}

function resolveTrashArchive(
  dataDir: string,
  projectId: string,
  archiveName: string,
): { ok: true; root: string; path: string; name: string; metaPath: string } | { ok: false; notes: string[] } {
  const id = String(projectId ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  if (!id) return { ok: false, notes: [tl('notes.auto.n1115')] };
  const safeName = String(archiveName ?? '')
    .replace(/[/\\]/g, '')
    .replace(/\0/g, '');
  if (!safeName.endsWith('.tar.gz') || safeName.includes('..')) {
    return { ok: false, notes: [tl('notes.auto.n1116')] };
  }
  const root = resolve(join(trashRoot(dataDir), id));
  const archivePath = resolve(join(root, safeName));
  const rootPrefix = root.endsWith(sep) ? root : root + sep;
  if (archivePath !== root && !archivePath.startsWith(rootPrefix)) {
    return { ok: false, notes: [tl('notes.auto.n1460')] };
  }
  return { ok: true, root, path: archivePath, name: safeName, metaPath: `${archivePath}.json` };
}

function moveFile(src: string, dest: string): void {
  try {
    renameSync(src, dest);
  } catch {
    copyFileSync(src, dest);
    unlinkSync(src);
  }
}

function writeTrashMeta(metaPath: string, meta: TrashMeta): void {
  writeFileSync(metaPath, JSON.stringify(meta), 'utf8');
}

function readTrashMeta(metaPath: string, fallback: TrashMeta): TrashMeta {
  try {
    const parsed = JSON.parse(readFileSync(metaPath, 'utf8')) as Partial<TrashMeta>;
    if (parsed.deletedAt && parsed.originalName) {
      return {
        deletedAt: String(parsed.deletedAt),
        originalName: String(parsed.originalName),
        bytes: Number(parsed.bytes) || fallback.bytes,
        projectId: String(parsed.projectId || fallback.projectId),
      };
    }
  } catch {
    /* use fallback */
  }
  return fallback;
}

export function purgeExpiredBackupTrash(dataDir: string, nowMs = Date.now()): number {
  const root = trashRoot(dataDir);
  if (!existsSync(root)) return 0;
  let n = 0;
  for (const projectId of readdirSync(root)) {
    const dir = join(root, projectId);
    try {
      if (!statSync(dir).isDirectory()) continue;
      for (const name of readdirSync(dir).filter((f) => f.endsWith('.tar.gz'))) {
        const path = join(dir, name);
        const metaPath = `${path}.json`;
        const st = statSync(path);
        const meta = readTrashMeta(metaPath, {
          deletedAt: st.mtime.toISOString(),
          originalName: name,
          bytes: st.size,
          projectId,
        });
        const deletedMs = Date.parse(meta.deletedAt);
        if (!Number.isFinite(deletedMs) || nowMs - deletedMs < BACKUP_TRASH_RETENTION_MS) continue;
        try {
          unlinkSync(path);
          if (existsSync(metaPath)) unlinkSync(metaPath);
          n += 1;
        } catch {
          /* keep */
        }
      }
    } catch {
      /* skip */
    }
  }
  return n;
}

export function listBackupTrash(dataDir: string, nowMs = Date.now()): BackupTrashItem[] {
  purgeExpiredBackupTrash(dataDir, nowMs);
  const root = trashRoot(dataDir);
  if (!existsSync(root)) return [];
  const out: BackupTrashItem[] = [];
  for (const projectId of readdirSync(root)) {
    const dir = join(root, projectId);
    try {
      if (!statSync(dir).isDirectory()) continue;
      for (const name of readdirSync(dir).filter((f) => f.endsWith('.tar.gz'))) {
        const path = join(dir, name);
        const st = statSync(path);
        const meta = readTrashMeta(`${path}.json`, {
          deletedAt: st.mtime.toISOString(),
          originalName: name,
          bytes: st.size,
          projectId,
        });
        const deletedMs = Date.parse(meta.deletedAt);
        const expiresAt = new Date(
          (Number.isFinite(deletedMs) ? deletedMs : st.mtimeMs) + BACKUP_TRASH_RETENTION_MS,
        ).toISOString();
        out.push({
          projectId,
          name: meta.originalName,
          trashName: name,
          path,
          bytes: st.size,
          mtime: st.mtime.toISOString(),
          deletedAt: meta.deletedAt,
          expiresAt,
        });
      }
    } catch {
      /* skip */
    }
  }
  return out.sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));
}

/** Move one managed backup into the 7-day trash (path constrained). */
export function deleteProjectBackup(
  dataDir: string,
  projectId: string,
  archiveName: string,
): { ok: boolean; notes: string[]; trashed?: boolean; expiresAt?: string } {
  purgeExpiredBackupTrash(dataDir);
  const resolved = resolveManagedBackupArchive(dataDir, projectId, archiveName);
  if (!resolved.ok) return { ok: false, notes: resolved.notes };
  if (!existsSync(resolved.path)) {
    return { ok: false, notes: [tl('notes.backup.fileNotFound')] };
  }
  try {
    const st = statSync(resolved.path);
    let trashName = resolved.name;
    let dest = resolveTrashArchive(dataDir, projectId, trashName);
    if (!dest.ok) return { ok: false, notes: dest.notes };
    if (existsSync(dest.path)) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      trashName = resolved.name.replace(/\.tar\.gz$/i, `-${stamp}.tar.gz`);
      dest = resolveTrashArchive(dataDir, projectId, trashName);
      if (!dest.ok) return { ok: false, notes: dest.notes };
    }
    mkdirSync(dest.root, { recursive: true });
    moveFile(resolved.path, dest.path);
    const deletedAt = new Date().toISOString();
    writeTrashMeta(dest.metaPath, {
      deletedAt,
      originalName: resolved.name,
      bytes: st.size,
      projectId,
    });
    const expiresAt = new Date(Date.parse(deletedAt) + BACKUP_TRASH_RETENTION_MS).toISOString();
    return {
      ok: true,
      trashed: true,
      expiresAt,
      notes: [tl('notes.backup.movedToTrash', { name: resolved.name, days: BACKUP_TRASH_DAYS })],
    };
  } catch (e) {
    return { ok: false, notes: [e instanceof Error ? e.message : String(e)] };
  }
}

export function restoreBackupTrash(
  dataDir: string,
  projectId: string,
  trashName: string,
): { ok: boolean; notes: string[] } {
  const dest = resolveTrashArchive(dataDir, projectId, trashName);
  if (!dest.ok) return { ok: false, notes: dest.notes };
  if (!existsSync(dest.path)) {
    return { ok: false, notes: [tl('notes.backup.fileNotFound')] };
  }
  const meta = readTrashMeta(dest.metaPath, {
    deletedAt: new Date().toISOString(),
    originalName: dest.name,
    bytes: 0,
    projectId,
  });
  const live = resolveManagedBackupArchive(dataDir, projectId, meta.originalName);
  if (!live.ok) return { ok: false, notes: live.notes };
  if (existsSync(live.path)) {
    return { ok: false, notes: [tl('notes.backup.restoreNameExists', { name: meta.originalName })] };
  }
  try {
    mkdirSync(live.root, { recursive: true });
    moveFile(dest.path, live.path);
    if (existsSync(dest.metaPath)) unlinkSync(dest.metaPath);
    return { ok: true, notes: [tl('notes.backup.restoredFromTrash', { name: meta.originalName })] };
  } catch (e) {
    return { ok: false, notes: [e instanceof Error ? e.message : String(e)] };
  }
}

export function purgeBackupTrash(
  dataDir: string,
  projectId: string,
  trashName: string,
): { ok: boolean; notes: string[] } {
  const dest = resolveTrashArchive(dataDir, projectId, trashName);
  if (!dest.ok) return { ok: false, notes: dest.notes };
  if (!existsSync(dest.path)) {
    return { ok: false, notes: [tl('notes.backup.fileNotFound')] };
  }
  try {
    unlinkSync(dest.path);
    if (existsSync(dest.metaPath)) unlinkSync(dest.metaPath);
    return { ok: true, notes: [tl('notes.tpl.deleted', { name: dest.name })] };
  } catch (e) {
    return { ok: false, notes: [e instanceof Error ? e.message : String(e)] };
  }
}

export function emptyBackupTrash(dataDir: string): { ok: boolean; notes: string[]; purged: number } {
  const items = listBackupTrash(dataDir);
  let purged = 0;
  const notes: string[] = [];
  for (const item of items) {
    const r = purgeBackupTrash(dataDir, item.projectId, item.trashName);
    if (r.ok) purged += 1;
    else notes.push(...r.notes);
  }
  return {
    ok: notes.length === 0,
    purged,
    notes: notes.length ? notes : [tl('notes.backup.trashEmptied', { n: purged })],
  };
}

/** Resolve a managed backup path for download (path constrained). */
export function resolveBackupDownloadPath(
  dataDir: string,
  projectId: string,
  archiveName: string,
): { ok: true; path: string } | { ok: false; notes: string[] } {
  const resolved = resolveManagedBackupArchive(dataDir, projectId, archiveName);
  if (!resolved.ok) return { ok: false, notes: resolved.notes };
  if (!existsSync(resolved.path)) {
    return { ok: false, notes: [tl('notes.backup.fileNotFound')] };
  }
  return { ok: true, path: resolved.path };
}

/** Stable id for control-plane (store + config) archives under dataDir/backups/. */
export const CONTROL_PLANE_BACKUP_ID = 'control-plane';

/**
 * Filter backup list by projectId and free-text q (name / path / id).
 */
export function filterBackupList(
  items: BackupListItem[],
  opts?: { projectId?: string; q?: string },
): BackupListItem[] {
  let out = items;
  const pid = opts?.projectId?.trim();
  if (pid) {
    const safe = pid.replace(/[^a-zA-Z0-9_-]/g, '');
    out = out.filter((x) => x.projectId === safe || x.projectId === pid);
  }
  const q = opts?.q?.trim().toLowerCase();
  if (q) {
    out = out.filter(
      (x) =>
        x.name.toLowerCase().includes(q) ||
        x.projectId.toLowerCase().includes(q) ||
        x.path.toLowerCase().includes(q),
    );
  }
  return out;
}

/**
 * Tar control-plane state: ysk.json (+ config.json if present).
 * Stored under dataDir/backups/control-plane/ — same path rules as project backups.
 * Does NOT include project homes (use backup all / project backup for those).
 */
export async function backupControlPlane(input: {
  host: HostExecutor;
  dataDir: string;
}): Promise<BackupResult & { projectId: string }> {
  const dataDir = resolve(input.dataDir);
  const destDir = join(dataDir, 'backups', CONTROL_PLANE_BACKUP_ID);
  mkdirSync(destDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archivePath = join(destDir, `cp-${stamp}.tar.gz`);

  const candidates = ['ysk.json', 'config.json'];
  const sources: string[] = [];
  for (const name of candidates) {
    const p = join(dataDir, name);
    if (existsSync(p)) sources.push(name);
  }
  if (sources.length === 0) {
    return {
      ok: false,
      projectId: CONTROL_PLANE_BACKUP_ID,
      notes: [tl('notes.auto.n0028'), 'no ysk.json/config.json under dataDir'],
      commandResults: [],
    };
  }

  const tarTimeoutMs = 120_000;
  const r = await input.host.runCommand(
    ['tar', '-czf', archivePath, '-C', dataDir, ...sources],
    { timeoutMs: tarTimeoutMs },
  );
  if (r.exitCode !== 0) {
    return {
      ok: false,
      projectId: CONTROL_PLANE_BACKUP_ID,
      notes: [tl('notes.auto.t0329', { v0: r.stderr || 'tar failed' })],
      commandResults: [
        { argv: ['tar', '-czf', archivePath, ...sources], exitCode: r.exitCode, stderr: r.stderr },
      ],
    };
  }

  let bytes = 0;
  try {
    bytes = statSync(archivePath).size;
  } catch {
    /* ignore */
  }

  // retention: keep last 20 control-plane archives
  const files = readdirSync(destDir)
    .filter((f) => f.endsWith('.tar.gz'))
    .sort()
    .reverse();
  for (const old of files.slice(20)) {
    try {
      unlinkSync(join(destDir, old));
    } catch {
      /* ignore */
    }
  }

  return {
    ok: true,
    projectId: CONTROL_PLANE_BACKUP_ID,
    archivePath,
    bytes,
    notes: [
      tl('notes.auto.t0330', { v0: archivePath }),
      `sources=${sources.join(',')}`,
      'control-plane only (not project homes)',
    ],
    commandResults: [{ argv: ['tar', '-czf', archivePath], exitCode: 0, stderr: '' }],
  };
}

/**
 * Restore control-plane archive into dataDir (ysk.json / config.json).
 * Default dry-run lists contents. Real restore requires confirmPhrase === RESTORE-CONTROL-PLANE.
 * Does not restart the API process — operator must reload/restart after restore.
 */
export async function restoreControlPlaneBackup(input: {
  host: HostExecutor;
  dataDir: string;
  archiveName: string;
  /** dry-run (default) | full */
  mode?: 'dry-run' | 'full';
  confirmPhrase?: string;
}): Promise<BackupResult> {
  const mode = input.mode ?? 'dry-run';
  const resolved = resolveManagedBackupArchive(
    input.dataDir,
    CONTROL_PLANE_BACKUP_ID,
    input.archiveName,
  );
  if (!resolved.ok) {
    throw new YskError(ErrorCodes.VALIDATION, resolved.notes[0] ?? tl('notes.auto.n1111'), {
      httpStatus: 400,
    });
  }
  const { path: archivePath, name: safeName } = resolved;
  if (!existsSync(archivePath)) {
    throw new YskError(ErrorCodes.NOT_FOUND, tl('notes.backup.fileNotFound'), { httpStatus: 404 });
  }

  if (mode === 'dry-run') {
    const r = await input.host.runCommand(['tar', '-tzf', archivePath], { timeoutMs: 60_000 });
    const listing = (r.stdout || '').split('\n').filter(Boolean);
    const shown = listing.slice(0, 12);
    return {
      ok: r.exitCode === 0,
      archivePath,
      notes: [
        r.exitCode === 0
          ? tl('notes.auto.t0331', { v0: listing.length, v1: shown.length })
          : tl('notes.auto.t0332', { v0: r.stderr }),
        tl('notes.backup.controlPlaneDryRun'),
        ...shown.map((l) => `  ${l}`),
      ],
      commandResults: [{ argv: ['tar', '-tzf', archivePath], exitCode: r.exitCode, stderr: r.stderr }],
    };
  }

  if (input.confirmPhrase !== 'RESTORE-CONTROL-PLANE') {
    return {
      ok: false,
      archivePath,
      notes: [
        tl('notes.backup.controlPlaneNeedConfirm'),
        tl('notes.backup.controlPlaneRestartAfter'),
      ],
      commandResults: [],
    };
  }

  const cpCheck = await validateTarArchiveSafety(input.host, archivePath);
  if (!cpCheck.ok) {
    throw new YskError(
      ErrorCodes.SANDBOX_VIOLATION,
      cpCheck.reason ?? tl('notes.backup.targetOutside'),
      { httpStatus: 403 },
    );
  }

  const dataDir = resolve(input.dataDir);
  const r = await input.host.runCommand(
    ['tar', '--no-same-owner', '-xzf', archivePath, '-C', dataDir],
    { timeoutMs: 120_000 },
  );
  return {
    ok: r.exitCode === 0,
    archivePath,
    notes:
      r.exitCode === 0
        ? [
            tl('notes.auto.t0336', { v0: safeName }),
            'control-plane files written under dataDir — restart ysk-server to load',
          ]
        : [tl('notes.auto.t0335', { v0: r.stderr })],
    commandResults: [
      { argv: ['tar', '-xzf', archivePath, '-C', dataDir], exitCode: r.exitCode, stderr: r.stderr },
    ],
  };
}

export interface CronJobRecord {
  id: string;
  project_id?: string;
  user: string;
  schedule: string;
  command: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
  last_install?: Record<string, unknown>;
}

/** One parsed line from a user crontab (host truth inventory). */
export type HostCronLineKind = 'job' | 'env' | 'comment' | 'unknown';
export type HostCronSource = 'ysk' | 'host';

export interface HostCronLine {
  user: string;
  projectId?: string;
  projectName?: string;
  schedule?: string;
  command?: string;
  raw: string;
  kind: HostCronLineKind;
  source: HostCronSource;
  managedJobId?: string;
  /** Comment line that still parses as a job (`# 0 3 * * * cmd`). */
  disabled?: boolean;
}

export interface HostCronUserSlot {
  user: string;
  projectId?: string;
  projectName?: string;
  available: boolean;
  notes: string[];
  lineCount: number;
  jobCount: number;
}

export interface HostCronInventory {
  users: HostCronUserSlot[];
  lines: HostCronLine[];
  notes: string[];
  partial: boolean;
  isRoot: boolean;
  executeEnabled: boolean;
}

export function extractYskManagedId(text: string): string | undefined {
  const m = String(text || '').match(/#\s*ysk:([a-fA-F0-9-]{8,})/);
  return m?.[1];
}

export function classifyCronSource(raw: string): HostCronSource {
  const t = String(raw || '');
  if (/#\s*ysk:/i.test(t)) return 'ysk';
  if (/Generated by YSK Server/i.test(t)) return 'ysk';
  if (/\bysk-server\b/i.test(t) && /backup|cron/i.test(t)) return 'ysk';
  return 'host';
}

/**
 * Parse crontab -l text into structured lines (pure; no host I/O).
 */
export function parseCrontabText(
  user: string,
  text: string,
  meta?: { projectId?: string; projectName?: string },
): HostCronLine[] {
  const out: HostCronLine[] = [];
  const base = {
    user,
    projectId: meta?.projectId,
    projectName: meta?.projectName,
  };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/\r$/, '');
    const t = line.trim();
    if (!t) continue;

    const source = classifyCronSource(line);
    const managedJobId = extractYskManagedId(line);

    if (t.startsWith('#')) {
      const inner = t.replace(/^#\s?/, '');
      const asJob = inner.startsWith('#') ? null : parseJobFields(inner);
      if (asJob) {
        out.push({
          ...base,
          raw: line,
          kind: 'job',
          schedule: asJob.schedule,
          command: asJob.command,
          source: classifyCronSource(inner),
          managedJobId: extractYskManagedId(inner),
          disabled: true,
        });
        continue;
      }
      out.push({ ...base, raw: line, kind: 'comment', source, managedJobId });
      continue;
    }
    // Env assignments (MAILTO=..., PATH=...)
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
      out.push({ ...base, raw: line, kind: 'env', source: 'host', managedJobId });
      continue;
    }
    const job = parseJobFields(t);
    if (job) {
      out.push({
        ...base,
        raw: line,
        kind: 'job',
        schedule: job.schedule,
        command: job.command,
        source,
        managedJobId,
      });
      continue;
    }
    out.push({ ...base, raw: line, kind: 'unknown', source, managedJobId });
  }
  return out;
}

/**
 * Build user list for host crontab scan (root + unique project linux users).
 */
export function cronHostUserSlots(
  projects: Array<{
    id: string;
    name: string;
    linuxUser?: string;
    linux_user?: string;
  }>,
): Array<{ user: string; projectId?: string; projectName?: string }> {
  const out: Array<{ user: string; projectId?: string; projectName?: string }> = [
    { user: 'root' },
  ];
  const seen = new Set<string>(['root']);
  for (const p of projects) {
    const u = String(p.linuxUser ?? p.linux_user ?? '').trim();
    if (!u || seen.has(u)) continue;
    seen.add(u);
    out.push({ user: u, projectId: p.id, projectName: p.name });
  }
  return out;
}

/**
 * Wrap project-scoped cron command to run as project Linux user.
 * Avoid double-wrapping if already uses runuser.
 */
export function wrapCronCommandAsLinuxUser(command: string, linuxUser: string): string {
  const cmd = command.trim();
  const u = linuxUser.trim();
  if (!u || !cmd) return cmd;
  const escapedUser = u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const alreadyWrappedRe = new RegExp(
    `^runuser\\s+-u\\s+${escapedUser}\\s+--\\s+bash\\s+-lc\\s+(?:'(?:[^']|'\\\\'')*'|[A-Za-z0-9_./:-]+)$`,
  );
  if (alreadyWrappedRe.test(cmd)) return cmd;
  // Single-quote for bash -lc
  const quoted = `'${cmd.replace(/'/g, `'\\''`)}'`;
  return `runuser -u ${u} -- bash -lc ${quoted}`;
}

export class CronJobService {
  constructor(
    private readonly db: YskDatabase,
    private readonly host: HostExecutor,
    private readonly dataDir: string,
  ) {}

  list(projectId?: string): CronJobRecord[] {
    const all = cronRows(this.db);
    if (!projectId) return all.map((j) => ({ ...j }));
    return all.filter((j) => j.project_id === projectId).map((j) => ({ ...j }));
  }

  /** Resolve project linux_user from DB when projectId set */
  private resolveProjectLinuxUser(projectId?: string): string | undefined {
    if (!projectId) return undefined;
    const p = this.db.snapshot.projects.find((x) => x.id === projectId);
    return p?.linux_user?.trim() || undefined;
  }

  create(input: {
    projectId?: string;
    user: string;
    schedule: string;
    command: string;
    actor: string;
    /** Skip auto runuser wrap (e.g. system backup jobs) */
    skipRunuserWrap?: boolean;
  }): CronJobRecord {
    const projectLinux = this.resolveProjectLinuxUser(input.projectId);
    let command = input.command;
    let user = input.user;
    if (input.projectId && projectLinux && !input.skipRunuserWrap) {
      command = wrapCronCommandAsLinuxUser(command, projectLinux);
      user = projectLinux;
    }
    planCronJob({
      user,
      schedule: input.schedule,
      command });
    const now = new Date().toISOString();
    const row: CronJobRecord = {
      id: randomUUID(),
      project_id: input.projectId,
      user,
      schedule: input.schedule,
      command,
      enabled: true,
      created_at: now,
      updated_at: now };
    this.db.snapshot.cron_jobs.unshift(row as unknown as Record<string, unknown>);
    this.db.persist();
    this.writeManagedCrontab();
    this.autoSyncCrontabIfEnabled(input.actor || 'auto-sync');
    return { ...row };
  }

  delete(id: string): boolean {
    const before = this.db.snapshot.cron_jobs.length;
    this.db.snapshot.cron_jobs = this.db.snapshot.cron_jobs.filter((j) => j.id !== id);
    const removed = this.db.snapshot.cron_jobs.length < before;
    this.db.persist();
    this.writeManagedCrontab();
    if (removed) this.autoSyncCrontabIfEnabled('auto-sync');
    return removed;
  }

  /** Enable or disable a job and rewrite managed crontab. */
  setEnabled(id: string, enabled: boolean): CronJobRecord | undefined {
    const row = cronRows(this.db).find((j) => j.id === id);
    if (!row) return undefined;
    row.enabled = enabled;
    row.updated_at = new Date().toISOString();
    this.db.persist();
    this.writeManagedCrontab();
    this.autoSyncCrontabIfEnabled('auto-sync');
    return { ...row };
  }

  update(
    id: string,
    patch: {
      schedule?: string;
      command?: string;
      user?: string;
      projectId?: string;
      enabled?: boolean;
    },
  ): CronJobRecord | undefined {
    const row = cronRows(this.db).find((j) => j.id === id);
    if (!row) return undefined;
    const nextProjectId =
      patch.projectId !== undefined ? patch.projectId || undefined : row.project_id;
    const nextSchedule =
      typeof patch.schedule === 'string' && patch.schedule.trim()
        ? patch.schedule.trim()
        : row.schedule;
    let nextUser =
      typeof patch.user === 'string' && patch.user.trim() ? patch.user.trim() : row.user;
    let nextCommand =
      typeof patch.command === 'string' && patch.command.trim()
        ? patch.command.trim()
        : row.command;
    const projectLinux = this.resolveProjectLinuxUser(nextProjectId);
    if (nextProjectId && projectLinux) {
      nextUser = projectLinux;
      nextCommand = wrapCronCommandAsLinuxUser(nextCommand, projectLinux);
    }
    planCronJob({
      user: nextUser,
      schedule: nextSchedule,
      command: nextCommand,
    });
    row.project_id = nextProjectId;
    row.schedule = nextSchedule;
    row.user = nextUser;
    row.command = nextCommand;
    if (typeof patch.enabled === 'boolean') {
      row.enabled = patch.enabled;
    }
    row.updated_at = new Date().toISOString();
    this.db.persist();
    this.writeManagedCrontab();
    this.autoSyncCrontabIfEnabled('auto-sync');
    return { ...row };
  }

  private autoSyncCrontabIfEnabled(actor: string): void {
    if (!this.host.executeEnabled()) return;
    void this.installCrontab(actor).catch(() => {
      /* best-effort background sync */
    });
  }

  /**
   * Run job command once (test). Requires EXECUTE; fail-closed.
   */
  async runNow(
    id: string,
    actor: string,
  ): Promise<{
    ok: boolean;
    notes: string[];
    exitCode?: number;
    stdout?: string;
    stderr?: string;
    requiresExecute?: boolean;
    blocked?: boolean;
  }> {
    const row = cronRows(this.db).find((j) => j.id === id);
    if (!row) {
      return { ok: false, notes: [tl('notes.auto.n0019')] };
    }
    if (!this.host.executeEnabled()) {
      return {
        ok: false,
        blocked: true,
        requiresExecute: true,
        notes: [tl('notes.auto.n1178')] };
    }
    const targetUser = row.user?.trim();
    const escapedUser = (targetUser || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const alreadyRunuser =
      Boolean(targetUser) &&
      new RegExp(`^runuser\\s+-u\\s+${escapedUser}\\s+--\\s+`).test(row.command.trim());
    const runArgv =
      targetUser && targetUser !== 'root' && this.host.isRoot() && !alreadyRunuser
        ? ['runuser', '-u', targetUser, '--', 'bash', '-lc', row.command]
        : ['bash', '-lc', row.command];
    const r = await this.host.runCommand(runArgv, {
      timeoutMs: 120_000 });
    void actor;
    return {
      ok: r.exitCode === 0,
      exitCode: r.exitCode,
      stdout: (r.stdout || '').slice(0, 4000),
      stderr: (r.stderr || '').slice(0, 4000),
      notes: [
        tl('notes.auto.t0338', { v0: (row.command) }),
        `exit=${r.exitCode}`,
        r.exitCode === 0 ? tl('notes.tpl.success') : tl('notes.failed'),
      ] };
  }

  /** Ensure a daily full-backup job exists (idempotent by command marker). */
  ensureBackupSchedule(schedule = '0 3 * * *'): CronJobRecord {
    const marker = 'ysk-backup-all';
    const existing = cronRows(this.db).find((j) => j.command.includes(marker));
    if (existing) {
      // Repair legacy broken command `ysk-server backup all` without data-dir
      if (
        existing.command.includes(marker) &&
        !existing.command.includes('--data-dir') &&
        existing.command.includes('backup all')
      ) {
        const fixed = this.backupAllCliCommand(marker);
        const row = this.db.snapshot.cron_jobs.find((j) => j.id === existing.id);
        if (row) {
          row.command = fixed;
          row.updated_at = new Date().toISOString();
          this.db.persist();
          this.writeManagedCrontab();
          return { ...(row as unknown as CronJobRecord) };
        }
      }
      return { ...existing };
    }
    return this.create({
      user: 'root',
      schedule,
      command: this.backupAllCliCommand(marker),
      actor: 'system',
      skipRunuserWrap: true });
  }

  /** Absolute-ish CLI for scheduled full backup (must match apps/server cli). */
  private backupAllCliCommand(marker: string): string {
    // Prefer PATH ysk-server; pass dataDir so cron has correct store
    const data = this.dataDir.replace(/'/g, `'\\''`);
    return `ysk-server backup all --data-dir '${data}' # ${marker}`;
  }

  /** Write all enabled jobs to dataDir/cron/ysk.crontab */
  writeManagedCrontab(): string {
    const dir = join(this.dataDir, 'cron');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'ysk.crontab');
    const lines = [
      '# Generated by YSK Server — install with: crontab dataDir/cron/ysk.crontab',
      ...this.list()
        .filter((j) => j.enabled)
        .map((j) => `${j.schedule} ${j.command} # ysk:${j.id}`),
      '',
    ];
    writeFileSync(path, lines.join('\n'), 'utf8');
    return path;
  }

  /**
   * Install managed crontab for current user when EXECUTE.
   * Merges with existing host lines that are not YSK-managed (preserves operator jobs).
   * Never fakes success.
   */
  async installCrontab(actor: string): Promise<{
    ok: boolean;
    path: string;
    requiresExecute: boolean;
    notes: string[];
    blocked?: boolean;
    hostInstalled?: boolean;
    preservedHostLines?: number;
  }> {
    const managedPath = this.writeManagedCrontab();
    const notes = [tl('notes.auto.t0339', { v0: managedPath })];
    if (!this.host.executeEnabled()) {
      return {
        ok: false,
        path: managedPath,
        requiresExecute: true,
        blocked: true,
        hostInstalled: false,
        notes: [...notes, tl('notes.auto.n1165')] };
    }

    // Preserve non-YSK host crontab lines so install is not a silent full replace
    let preserved: string[] = [];
    try {
      const cur = await this.host.runCommand(['crontab', '-l'], { timeoutMs: 5_000 });
      if (cur.exitCode === 0 && cur.stdout) {
        preserved = cur.stdout
          .split('\n')
          .map((l) => l.replace(/\r$/, ''))
          .filter((l) => {
            const t = l.trim();
            if (!t) return false;
            if (t.startsWith('# Generated by YSK Server')) return false;
            if (t.startsWith('# YSK Server crontab merge')) return false;
            if (/#\s*ysk:/i.test(t)) return false;
            if (/\bysk-server\b/.test(t) && /backup|cron/i.test(t)) return false;
            return true;
          });
      }
    } catch {
      preserved = [];
    }
    if (preserved.length > 0) {
      notes.push(tl('notes.cron.preserveHostLines', { count: preserved.length }));
    } else {
      notes.push(tl('notes.cron.noHostLinesOrEmpty'));
    }

    let managedBody = '';
    try {
      managedBody = readFileSync(managedPath, 'utf8');
    } catch {
      managedBody = '';
    }
    const merged = [
      '# YSK Server crontab merge — host (non-ysk) lines preserved above YSK block',
      ...preserved,
      '',
      managedBody.trimEnd(),
      '',
    ].join('\n');
    const mergePath = join(this.dataDir, 'cron', 'ysk.crontab.merged');
    mkdirSync(join(this.dataDir, 'cron'), { recursive: true });
    writeFileSync(mergePath, merged, 'utf8');

    const r = await this.host.runCommand(['crontab', mergePath], { timeoutMs: 10_000 });
    const ok = r.exitCode === 0;
    notes.push(ok ? tl('notes.auto.n0759') : tl('notes.auto.t0340', { v0: (r.stderr) }));
    if (ok) {
      notes.push(tl('notes.cron.installReplacesYskOnly'));
    }
    const at = new Date().toISOString();
    this.db.snapshot.settings.last_cron_install = JSON.stringify({ ok, at, actor });
    for (const j of this.db.snapshot.cron_jobs) {
      j.last_install = { ok, at, actor };
    }
    this.db.persist();
    return {
      ok,
      path: mergePath,
      requiresExecute: false,
      notes,
      hostInstalled: ok,
      preservedHostLines: preserved.length,
    };
  }

  /**
   * Read real host crontabs for root + project Linux users (Terminal-style inventory).
   * Non-root: only `crontab -l` for the control-plane process user (honest partial).
   */
  async listHostCrontabs(
    projects: Array<{
      id: string;
      name: string;
      linuxUser?: string;
      linux_user?: string;
    }> = [],
  ): Promise<HostCronInventory> {
    const isRoot = this.host.isRoot();
    const notes: string[] = [];
    let partial = false;

    const users: HostCronUserSlot[] = [];
    const lines: HostCronLine[] = [];

    type Slot = { user: string; projectId?: string; projectName?: string };
    let slots: Slot[];

    if (isRoot) {
      slots = cronHostUserSlots(projects);
    } else {
      partial = true;
      notes.push(tl('notes.cron.hostScanNeedRoot'));
      // Single current-user crontab only
      slots = [{ user: 'current' }];
    }

    const readOne = async (
      slot: Slot,
    ): Promise<{
      slot: Slot;
      available: boolean;
      text: string;
      uNotes: string[];
      err: boolean;
    }> => {
      try {
        const argv =
          isRoot && slot.user !== 'current'
            ? ['crontab', '-u', slot.user, '-l']
            : ['crontab', '-l'];
        const r = await this.host.runCommand(argv, { timeoutMs: 5_000 });
        const stdout = String(r.stdout || '');
        const stderr = String(r.stderr || '');
        if (r.exitCode === 0) {
          return { slot, available: true, text: stdout, uNotes: [], err: false };
        }
        if (
          /no crontab/i.test(stderr) ||
          /no crontab/i.test(stdout) ||
          r.exitCode === 1
        ) {
          return { slot, available: true, text: '', uNotes: [], err: false };
        }
        return {
          slot,
          available: false,
          text: '',
          uNotes: [stderr.slice(0, 200) || `exit=${r.exitCode}`],
          err: true,
        };
      } catch (e) {
        return {
          slot,
          available: false,
          text: '',
          uNotes: [e instanceof Error ? e.message : String(e)],
          err: true,
        };
      }
    };

    const concurrency = 4;
    for (let i = 0; i < slots.length; i += concurrency) {
      const batch = slots.slice(i, i + concurrency);
      const results = await Promise.all(batch.map((s) => readOne(s)));
      for (const res of results) {
        if (res.err) partial = true;
        const labelUser = res.slot.user === 'current' ? 'current' : res.slot.user;
        const parsed = parseCrontabText(labelUser, res.text, {
          projectId: res.slot.projectId,
          projectName: res.slot.projectName,
        });
        lines.push(...parsed);
        users.push({
          user: labelUser,
          projectId: res.slot.projectId,
          projectName: res.slot.projectName,
          available: res.available,
          notes: res.uNotes,
          lineCount: parsed.length,
          jobCount: parsed.filter((l) => l.kind === 'job').length,
        });
      }
    }

    return {
      users,
      lines,
      notes,
      partial,
      isRoot,
      executeEnabled: this.host.executeEnabled(),
    };
  }

  async rewriteHostLine(input: {
    user: string;
    oldRaw: string;
    next: HostCronRewriteNext;
  }): Promise<HostCronRewriteResult> {
    return rewriteHostCronLine({
      host: this.host,
      dataDir: this.dataDir,
      user: input.user,
      oldRaw: input.oldRaw,
      next: input.next,
    });
  }

  async runHostLine(user: string, command: string): Promise<HostCronRewriteResult> {
    return runHostCronCommand({ host: this.host, user, command });
  }

  /**
   * Create a managed job and tag the live host line `# ysk:<id>` in one EXECUTE.
   * Without EXECUTE nothing is written (no orphan panel row).
   */
  async adoptHostLine(input: {
    user: string;
    oldRaw: string;
    actor: string;
  }): Promise<HostCronRewriteResult & { jobId?: string }> {
    const processUser = (() => {
      try {
        return userInfo().username;
      } catch {
        return '';
      }
    })();
    if (!isInstallOwnedCronUser(input.user, processUser)) {
      return {
        ok: false,
        user: input.user,
        notes: [tl('notes.cron.hostAdoptOnlyInstallUser')],
      };
    }
    if (String(input.oldRaw ?? '').trimStart().startsWith('#')) {
      return {
        ok: false,
        user: input.user,
        notes: [tl('notes.cron.hostAdoptEnableFirst')],
      };
    }
    if (!this.host.executeEnabled()) {
      return {
        ok: false,
        blocked: true,
        requiresExecute: true,
        user: input.user,
        notes: [tl('notes.cron.hostAdoptNeedExecute')],
      };
    }
    const parsed = parseJobFields(String(input.oldRaw ?? '').replace(/^#\s?/, ''));
    if (!parsed) {
      return { ok: false, user: input.user, notes: [tl('notes.cron.hostLineNotJob')] };
    }
    const job = this.create({
      user: input.user === 'current' ? 'root' : input.user,
      schedule: parsed.schedule,
      command: parsed.command,
      actor: input.actor,
      skipRunuserWrap: true,
    });
    const rewritten = await rewriteHostCronLine({
      host: this.host,
      dataDir: this.dataDir,
      user: input.user,
      oldRaw: input.oldRaw,
      next: { type: 'adopt', managedId: job.id },
    });
    if (!rewritten.ok) {
      this.delete(job.id);
      return rewritten;
    }
    return { ...rewritten, jobId: job.id, notes: [...rewritten.notes, tl('notes.cron.hostAdopted', { id: job.id })] };
  }

  async resolveHostJobRaw(input: {
    user: string;
    schedule: string;
    command: string;
  }): Promise<{ ok: true; raw: string } | { ok: false; notes: string[] }> {
    const isRoot = this.host.isRoot();
    const user = input.user.trim() || 'current';
    const read = await this.host.runCommand(
      isRoot && user !== 'current' ? ['crontab', '-u', user, '-l'] : ['crontab', '-l'],
      { timeoutMs: 8_000 },
    );
    const text = read.exitCode === 0 ? String(read.stdout || '') : '';
    const found = findHostJobRaw(text, input.schedule, input.command);
    if (!found.ok) {
      return {
        ok: false,
        notes: [
          found.reason === 'duplicate'
            ? tl('notes.cron.hostLineDuplicate', { count: found.count })
            : tl('notes.cron.hostLineMissing'),
        ],
      };
    }
    return { ok: true, raw: found.raw };
  }

  /** Probe managed file vs host crontab (honest status). */
  async probeInstallStatus(): Promise<{
    managedPath: string;
    managedLines: number;
    enabledJobs: number;
    totalJobs: number;
    hostHasYskEntries: boolean | null;
    hostCrontabPreview: string;
    /** Non-YSK job lines on host crontab (honesty for operators) */
    hostOtherLines: number | null;
    hostTotalLines: number | null;
    executeEnabled: boolean;
    lastInstallOk: boolean | null;
    lastInstallAt: string | null;
  }> {
    const path = this.writeManagedCrontab();
    const all = this.list();
    const enabledJobs = all.filter((j) => j.enabled).length;
    let managedLines = 0;
    try {
      managedLines = readFileSync(path, 'utf8')
        .split('\n')
        .filter((l) => l.trim() && !l.trim().startsWith('#')).length;
    } catch {
      managedLines = 0;
    }

    let hostHasYskEntries: boolean | null = null;
    let hostCrontabPreview = '';
    let hostOtherLines: number | null = null;
    let hostTotalLines: number | null = null;
    try {
      const r = await this.host.runCommand(['crontab', '-l'], { timeoutMs: 5_000 });
      const text = `${r.stdout || ''}`;
      hostCrontabPreview = text.slice(0, 2000);
      if (r.exitCode === 0) {
        const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
        hostTotalLines = lines.filter((l) => !l.startsWith('#')).length;
        hostHasYskEntries = /# ysk:/.test(text) || text.includes('ysk-server');
        hostOtherLines = lines.filter((l) => {
          if (l.startsWith('#')) return false;
          if (/#\s*ysk:/i.test(l)) return false;
          if (/\bysk-server\b/.test(l)) return false;
          return true;
        }).length;
      } else {
        hostHasYskEntries = false;
        hostOtherLines = 0;
        hostTotalLines = 0;
        hostCrontabPreview = (r.stderr || text || 'no crontab').slice(0, 500);
      }
    } catch {
      hostHasYskEntries = null;
    }

    let last = all.map((j) => j.last_install).find((x) => x && typeof x === 'object') as
      | { ok?: boolean; at?: string }
      | undefined;
    if (!last) {
      try {
        const raw = this.db.snapshot.settings?.last_cron_install;
        if (raw) last = JSON.parse(raw) as { ok?: boolean; at?: string };
      } catch {
        /* ignore */
      }
    }

    return {
      managedPath: path,
      managedLines,
      enabledJobs,
      totalJobs: all.length,
      hostHasYskEntries,
      hostCrontabPreview,
      hostOtherLines,
      hostTotalLines,
      executeEnabled: this.host.executeEnabled(),
      lastInstallOk: last?.ok ?? null,
      lastInstallAt: last?.at ?? null };
  }
}

function cronRows(db: YskDatabase): CronJobRecord[] {
  return (db.snapshot.cron_jobs ?? []) as unknown as CronJobRecord[];
}
