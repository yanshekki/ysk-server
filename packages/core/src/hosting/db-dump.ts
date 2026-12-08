import { tl } from 'ysk-server-shared';
/**
 * SQL dump export/import for MySQL/MariaDB/Postgres — honest fail-closed.
 */

import { mkdirSync, existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import type { HostExecutor } from '../host/executor.js';
import { shellQuote } from './project-user-run.js';

export type SqlDumpEngine = 'mysql' | 'mariadb' | 'postgres';

export interface DumpResult {
  ok: boolean;
  path?: string;
  notes: string[];
  requiresExecute: boolean;
  blocked?: boolean;
}

export function isSqlPathInsideDbDumps(dataDir: string, sqlPath: string): boolean {
  const raw = String(sqlPath ?? '').trim();
  if (!raw || raw.includes('\0') || !raw.toLowerCase().endsWith('.sql')) return false;
  const dumpsRoot = resolve(join(dataDir, 'db-dumps'));
  const candidate = resolve(raw);
  const rootPrefix = dumpsRoot.endsWith(sep) ? dumpsRoot : dumpsRoot + sep;
  if (candidate !== dumpsRoot && !candidate.startsWith(rootPrefix)) return false;
  if (existsSync(candidate)) {
    try {
      const realRoot = existsSync(dumpsRoot) ? realpathSync(dumpsRoot) : dumpsRoot;
      const realCand = realpathSync(candidate);
      const realPrefix = realRoot.endsWith(sep) ? realRoot : realRoot + sep;
      if (realCand !== realRoot && !realCand.startsWith(realPrefix)) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function hasUnsafePsqlMetaCommands(sqlText: string): boolean {
  // Block psql shell escape (\!) and COPY ... PROGRAM execution
  if (/^\s*\\!/m.test(sqlText)) return true;
  if (/^\s*\\\s*cd\b/im.test(sqlText)) return true;
  if (/\bCOPY\b[\s\S]{0,200}?\bPROGRAM\b/i.test(sqlText)) return true;
  return false;
}

export async function dumpSqlDatabase(input: {
  host: HostExecutor;
  dataDir: string;
  engine: SqlDumpEngine;
  dbName: string;
  username?: string;
  password?: string;
  /**
   * Absolute path for the dump file. When set, skips default
   * dataDir/db-dumps/{engine}/{db}-{stamp}.sql layout.
   */
  outputPath?: string;
}): Promise<DumpResult> {
  const db = input.dbName.replace(/[^a-zA-Z0-9_]/g, '');
  if (!db) return { ok: false, notes: [tl('notes.auto.n1119')], requiresExecute: false };
  if (!input.host.executeEnabled()) {
    return {
      ok: false,
      blocked: true,
      requiresExecute: true,
      notes: [tl('notes.auto.n1125')] };
  }
  let out: string;
  if (input.outputPath) {
    out = input.outputPath;
    mkdirSync(dirname(out), { recursive: true });
  } else {
    const dir = join(input.dataDir, 'db-dumps', input.engine);
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    out = join(dir, `${db}-${stamp}.sql`);
  }

  if (input.engine === 'postgres') {
    const user = (input.username || 'postgres').replace(/[^a-zA-Z0-9_.-]/g, '');
    const dbEnv: Record<string, string> = {};
    let cmd: string[];
    if (input.password) {
      dbEnv.PGPASSWORD = input.password;
      const pgHost = process.env.PGHOST?.trim() || '127.0.0.1';
      cmd = [
        'bash',
        '-c',
        `pg_dump -h ${shellQuote(pgHost)} -U ${shellQuote(user)} -d ${shellQuote(db)} > ${shellQuote(out)} 2>&1`,
      ];
    } else if (!process.env.PGHOST && input.host.isRoot() && (!input.username || user === 'postgres')) {
      // Peer auth as postgres while root opens output file in 0750 dataDir
      cmd = [
        'bash',
        '-c',
        `runuser -u postgres -- pg_dump -d ${shellQuote(db)} > ${shellQuote(out)}`,
      ];
    } else {
      cmd = [
        'bash',
        '-c',
        `pg_dump -U ${shellQuote(user)} -d ${shellQuote(db)} -f ${shellQuote(out)} 2>&1`,
      ];
    }
    const r = await input.host.runCommand(cmd, { timeoutMs: 180_000, env: dbEnv });
    return {
      ok: r.exitCode === 0 && existsSync(out),
      path: r.exitCode === 0 ? out : undefined,
      requiresExecute: false,
      notes: [
        r.exitCode === 0 ? tl('notes.tpl.exported', { path: out }) : tl('notes.auto.t0341', { v0: (r.stderr || r.stdout) }),
      ] };
  }

  const client = input.engine === 'mariadb' ? 'mariadb-dump' : 'mysqldump';
  const fallback = 'mysqldump';
  const user = (input.username || 'root').replace(/[^a-zA-Z0-9_.-]/g, '');
  const dbEnv: Record<string, string> = {};
  if (input.password) dbEnv.MYSQL_PWD = input.password;
  const { resolveBin } = await import('./software-probe/index.js');
  const dumpBin =
    (await resolveBin(input.host, client)) ||
    (await resolveBin(input.host, fallback)) ||
    fallback;
  const r = await input.host.runCommand(
    [
      'bash',
      '-c',
      `${shellQuote(dumpBin)} -u ${shellQuote(user)} ${shellQuote(db)} > ${shellQuote(out)} 2>&1`,
    ],
    { timeoutMs: 180_000, env: dbEnv },
  );
  // mysqldump writes to stdout redirected; check file size
  const ok = existsSync(out) && statSafe(out) > 0;
  return {
    ok,
    path: ok ? out : undefined,
    requiresExecute: false,
    notes: [ok ? tl('notes.tpl.exported', { path: out }) : tl('notes.auto.t0342', { v0: (r.stderr || r.stdout || 'empty file') })] };
}

export async function importSqlDatabase(input: {
  host: HostExecutor;
  engine: SqlDumpEngine;
  dbName: string;
  sqlPath: string;
  username?: string;
  password?: string;
  /** Constrain sqlPath strictly inside <dataDir>/db-dumps/ unless allowOutsideDbDumps is set */
  dataDir?: string;
  allowOutsideDbDumps?: boolean;
}): Promise<DumpResult> {
  if (input.dataDir && !input.allowOutsideDbDumps) {
    if (!isSqlPathInsideDbDumps(input.dataDir, input.sqlPath)) {
      return {
        ok: false,
        blocked: true,
        requiresExecute: false,
        notes: ['Refusing SQL import outside managed <dataDir>/db-dumps/ directory'],
      };
    }
  }
  if (!input.host.executeEnabled()) {
    return {
      ok: false,
      blocked: true,
      requiresExecute: true,
      notes: [tl('notes.auto.n1127')] };
  }
  if (!existsSync(input.sqlPath)) {
    return { ok: false, notes: [tl('notes.auto.n0848')], requiresExecute: false };
  }
  const resolvedSqlPath = resolve(input.sqlPath);
  const db = input.dbName.replace(/[^a-zA-Z0-9_]/g, '');
  if (!db) return { ok: false, notes: [tl('notes.auto.n1119')], requiresExecute: false };
  if (input.engine === 'postgres') {
    try {
      const sample = readFileSync(resolvedSqlPath, 'utf8');
      if (hasUnsafePsqlMetaCommands(sample)) {
        return {
          ok: false,
          blocked: true,
          requiresExecute: false,
          notes: ['Refusing PostgreSQL dump containing unsafe meta-command escape (\\! or COPY PROGRAM)'],
        };
      }
    } catch {
      return { ok: false, notes: [tl('notes.auto.n0848')], requiresExecute: false };
    }
    const user = (input.username || 'postgres').replace(/[^a-zA-Z0-9_.-]/g, '');
    const dbEnv: Record<string, string> = {};
    let cmd: string[];
    if (input.password) {
      dbEnv.PGPASSWORD = input.password;
      const pgHost = process.env.PGHOST?.trim() || '127.0.0.1';
      cmd = [
        'bash',
        '-c',
        `psql -v ON_ERROR_STOP=1 --no-psqlrc -h ${shellQuote(pgHost)} -U ${shellQuote(user)} -d ${shellQuote(db)} < ${shellQuote(resolvedSqlPath)} 2>&1`,
      ];
    } else if (!process.env.PGHOST && input.host.isRoot() && (!input.username || user === 'postgres')) {
      cmd = [
        'bash',
        '-c',
        `runuser -u postgres -- psql -v ON_ERROR_STOP=1 --no-psqlrc -d ${shellQuote(db)} < ${shellQuote(resolvedSqlPath)} 2>&1`,
      ];
    } else {
      cmd = [
        'bash',
        '-c',
        `psql -v ON_ERROR_STOP=1 --no-psqlrc -U ${shellQuote(user)} -d ${shellQuote(db)} < ${shellQuote(resolvedSqlPath)} 2>&1`,
      ];
    }
    const r = await input.host.runCommand(cmd, { timeoutMs: 180_000, env: dbEnv });
    return {
      ok: r.exitCode === 0,
      requiresExecute: false,
      notes: [r.exitCode === 0 ? tl('notes.auto.n0020') : tl('notes.auto.t0343', { v0: (r.stderr || r.stdout) })] };
  }
  const client = input.engine === 'mariadb' ? 'mariadb' : 'mysql';
  const user = (input.username || 'root').replace(/[^a-zA-Z0-9_.-]/g, '');
  const dbEnv: Record<string, string> = {};
  if (input.password) dbEnv.MYSQL_PWD = input.password;
  const r = await input.host.runCommand(
    [
      'bash',
      '-c',
      `${client} -u ${shellQuote(user)} ${shellQuote(db)} < ${shellQuote(resolvedSqlPath)} 2>&1`,
    ],
    { timeoutMs: 180_000, env: dbEnv },
  );
  return {
    ok: r.exitCode === 0,
    requiresExecute: false,
    notes: [r.exitCode === 0 ? tl('notes.auto.n0020') : tl('notes.auto.t0344', { v0: (r.stderr || r.stdout) })] };
}

function statSafe(p: string): number {
  try {
    return readFileSync(p).length;
  } catch {
    return 0;
  }
}

/** List managed dump files under dataDir/db-dumps */
export function listSqlDumps(
  dataDir: string,
  engine?: SqlDumpEngine,
): Array<{ engine: string; name: string; path: string; bytes: number; mtime: string }> {
  const root = join(dataDir, 'db-dumps');
  if (!existsSync(root)) return [];
  const engines = engine ? [engine] : ['mysql', 'mariadb', 'postgres'];
  const out: Array<{ engine: string; name: string; path: string; bytes: number; mtime: string }> =
    [];
  for (const eng of engines) {
    const dir = join(root, eng);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.sql')) continue;
      const path = join(dir, name);
      try {
        const st = statSync(path);
        out.push({
          engine: eng,
          name,
          path,
          bytes: st.size,
          mtime: st.mtime.toISOString() });
      } catch {
        /* skip */
      }
    }
  }
  return out.sort((a, b) => (a.mtime < b.mtime ? 1 : -1));
}
