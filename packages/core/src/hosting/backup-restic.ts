import { tl } from 'ysk-server-shared';
/**
 * Restic-class incremental backup under dataDir (fail-closed, honest notes).
 */

import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import type { HostExecutor } from '../host/executor.js';
import type { JsonStore } from '../db/store.js';
import { encryptPrivateKey, decryptPrivateKey, resolveMasterKey } from '../security/ssh-identity/crypto.js';
import { shellQuote } from './project-user-run.js';
import { binPresent } from './software-probe/index.js';

export function isAllowedResticTargetDir(
  homeDir: string,
  dataDir: string,
  candidateDir: string,
  allowHomeRoot = false,
): boolean {
  const raw = String(candidateDir ?? '').trim();
  if (!raw || raw.includes('\0')) return false;
  const abs = resolve(raw);
  const homeRoot = resolve(homeDir);
  const restoresRoot = resolve(join(dataDir, 'restores'));
  const homePrefix = homeRoot.endsWith(sep) ? homeRoot : homeRoot + sep;
  const restoresPrefix = restoresRoot.endsWith(sep) ? restoresRoot : restoresRoot + sep;
  if (allowHomeRoot && abs === homeRoot) return true;
  if (abs.startsWith(homePrefix)) return true;
  if (abs === restoresRoot || abs.startsWith(restoresPrefix)) return true;
  return false;
}

export type ResticSettings = {
  enabled: boolean;
  /** local restic repo path */
  repoPath?: string;
  /** restic password (stored control-plane; prefer env in prod) */
  password?: string;
  /** optional: s3:s3.amazonaws.com/bucket/path */
  s3Repo?: string;
  awsAccessKeyId?: string;
  awsSecretAccessKey?: string;
};

const KEY = 'restic_settings';
const ENC_PREFIX = 'yskenc:v1:';

function storeDataDir(db: JsonStore): string | null {
  try {
    return db.storePath ? dirname(db.storePath) : null;
  } catch {
    return null;
  }
}

function encryptResticField(db: JsonStore, aad: string, plain?: string): string | undefined {
  if (!plain) return plain;
  if (plain.startsWith(ENC_PREFIX)) return plain;
  const dir = storeDataDir(db);
  if (!dir) return plain;
  try {
    const { key } = resolveMasterKey(dir);
    return ENC_PREFIX + encryptPrivateKey(key, `restic:${aad}`, plain);
  } catch {
    return plain;
  }
}

function decryptResticField(db: JsonStore, aad: string, stored?: string): string | undefined {
  if (!stored || !stored.startsWith(ENC_PREFIX)) return stored;
  const dir = storeDataDir(db);
  if (!dir) return stored;
  try {
    const { key } = resolveMasterKey(dir);
    return decryptPrivateKey(key, `restic:${aad}`, stored.slice(ENC_PREFIX.length));
  } catch {
    return stored;
  }
}

export function getResticSettings(db: JsonStore): ResticSettings {
  try {
    const raw = db.snapshot.settings?.[KEY];
    if (raw) {
      const parsed = JSON.parse(raw) as ResticSettings;
      return {
        ...parsed,
        password: decryptResticField(db, 'password', parsed.password),
        awsSecretAccessKey: decryptResticField(db, 'awsSecretAccessKey', parsed.awsSecretAccessKey),
      };
    }
  } catch {
    /* ignore */
  }
  return { enabled: false };
}

export function getResticSettingsPublic(db: JsonStore): ResticSettings {
  const s = getResticSettings(db);
  return {
    ...s,
    password: s.password ? '***' : undefined,
    awsSecretAccessKey: s.awsSecretAccessKey ? '***' : undefined };
}

export function setResticSettings(
  db: JsonStore,
  patch: Partial<ResticSettings>,
): ResticSettings {
  const prev = getResticSettings(db);
  const next = { ...prev, ...patch };
  if (!patch.password || patch.password === '***') next.password = prev.password;
  if (!patch.awsSecretAccessKey || patch.awsSecretAccessKey === '***') {
    next.awsSecretAccessKey = prev.awsSecretAccessKey;
  }
  const persisted: ResticSettings = {
    ...next,
    password: encryptResticField(db, 'password', next.password),
    awsSecretAccessKey: encryptResticField(db, 'awsSecretAccessKey', next.awsSecretAccessKey),
  };
  db.snapshot.settings[KEY] = JSON.stringify(persisted);
  db.persist();
  return getResticSettingsPublic(db);
}

export async function resticBackupProject(input: {
  host: HostExecutor;
  dataDir: string;
  db: JsonStore;
  projectId: string;
  homeDir: string;
}): Promise<{
  ok: boolean;
  notes: string[];
  snapshotId?: string;
  blocked?: boolean;
  /** true = not run (disabled) — not a hard failure for tar-only run-all */
  skipped?: boolean;
}> {
  const settings = getResticSettings(input.db);
  if (!settings.enabled) {
    return {
      ok: true,
      skipped: true,
      notes: [tl('notes.auto.n0413')] };
  }
  if (!settings.password?.trim()) {
    return {
      ok: false,
      notes: [
        tl('notes.auto.n0408'),
      ] };
  }
  if (!input.host.executeEnabled()) {
    return {
      ok: false,
      blocked: true,
      notes: [tl('notes.auto.n1134')] };
  }
  if (!(await binPresent(input.host, 'restic'))) {
    return {
      ok: false,
      notes: [tl('notes.auto.n0414')] };
  }

  const defaultRepo = join(input.dataDir, 'restic-repo');
  const repo = settings.s3Repo || settings.repoPath || defaultRepo;
  const password = settings.password.trim();
  mkdirSync(defaultRepo, { recursive: true });

  const resticEnv = buildResticEnv(settings, password, repo);
  // init if needed
  const init = await input.host.runCommand(
    [
      'bash',
      '-c',
      'restic snapshots >/dev/null 2>&1 || restic init 2>&1',
    ],
    { timeoutMs: 60_000, env: resticEnv },
  );
  const notes = [`repo=${repo}`, (init.stdout || init.stderr || '').slice(0, 200)];

  if (!existsSync(input.homeDir)) {
    return { ok: false, notes: [...notes, tl('notes.auto.t0115', { v0: (input.homeDir) })] };
  }

  const tag = `project:${input.projectId}`;
  const backup = await input.host.runCommand(
    [
      'bash',
      '-c',
      `restic backup ${shellQuote(input.homeDir)} --tag ${shellQuote(tag)} --host ysk 2>&1`,
    ],
    { timeoutMs: 600_000, env: resticEnv },
  );
  const out = (backup.stdout || backup.stderr || '').slice(0, 500);
  notes.push(out);
  const snapMatch = out.match(/snapshot\s+([a-f0-9]+)\s+saved/i);
  const ok = backup.exitCode === 0;
  // write last restic note
  const metaDir = join(input.dataDir, 'backups', input.projectId);
  mkdirSync(metaDir, { recursive: true });
  writeFileSync(
    join(metaDir, 'last-restic.json'),
    JSON.stringify({
      at: new Date().toISOString(),
      ok,
      snapshotId: snapMatch?.[1],
      repo,
      notes }),
    'utf8',
  );
  return {
    ok,
    notes: ok
      ? [...notes, tl('notes.auto.n0407')]
      : [...notes, `restic exit=${backup.exitCode}`],
    snapshotId: snapMatch?.[1] };
}

function buildResticEnv(
  settings: ResticSettings,
  password: string,
  repo: string,
): Record<string, string> {
  const env: Record<string, string> = {
    RESTIC_PASSWORD: password,
    RESTIC_REPOSITORY: repo,
  };
  if (settings.s3Repo && settings.awsAccessKeyId) {
    env.AWS_ACCESS_KEY_ID = settings.awsAccessKeyId;
    if (settings.awsSecretAccessKey) {
      env.AWS_SECRET_ACCESS_KEY = settings.awsSecretAccessKey;
    }
  }
  return env;
}

export type ResticSnapshot = {
  id: string;
  time?: string;
  hostname?: string;
  tags?: string[];
  paths?: string[];
};

/**
 * List restic snapshots (JSON). Optional tag filter project:<id>.
 */
export async function listResticSnapshots(input: {
  host: HostExecutor;
  db: JsonStore;
  dataDir: string;
  projectId?: string;
}): Promise<{ ok: boolean; snapshots: ResticSnapshot[]; notes: string[]; blocked?: boolean }> {
  const settings = getResticSettings(input.db);
  if (!settings.enabled) {
    return {
      ok: false,
      snapshots: [],
      notes: [tl('notes.auto.n0410')] };
  }
  if (!settings.password?.trim()) {
    return {
      ok: false,
      snapshots: [],
      notes: [tl('notes.backup.resticNoPassword')] };
  }
  if (!input.host.executeEnabled()) {
    return {
      ok: false,
      snapshots: [],
      blocked: true,
      notes: [tl('notes.auto.n1128')] };
  }
  if (!(await binPresent(input.host, 'restic'))) {
    return { ok: false, snapshots: [], notes: [tl('notes.backup.resticNotInPath')] };
  }
  const defaultRepo = join(input.dataDir, 'restic-repo');
  const repo = settings.s3Repo || settings.repoPath || defaultRepo;
  const password = settings.password.trim();
  const resticEnv = buildResticEnv(settings, password, repo);
  const tagArg = input.projectId
    ? ` --tag ${shellQuote(`project:${input.projectId}`)}`
    : '';
  const r = await input.host.runCommand(
    ['bash', '-c', `restic snapshots --json${tagArg} 2>/dev/null || echo '[]'`],
    { timeoutMs: 60_000, env: resticEnv },
  );
  let snapshots: ResticSnapshot[] = [];
  try {
    const raw = JSON.parse(r.stdout.trim() || '[]') as Array<Record<string, unknown>>;
    snapshots = raw.map((s) => ({
      id: String(s.short_id ?? s.id ?? '').slice(0, 16),
      time: s.time ? String(s.time) : undefined,
      hostname: s.hostname ? String(s.hostname) : undefined,
      tags: Array.isArray(s.tags) ? (s.tags as string[]) : undefined,
      paths: Array.isArray(s.paths) ? (s.paths as string[]) : undefined }));
  } catch {
    return {
      ok: false,
      snapshots: [],
      notes: [tl('notes.auto.t0116', { v0: ((r.stderr || r.stdout).slice(0, 200)) })] };
  }
  return {
    ok: true,
    snapshots,
    notes: [tl('notes.auto.t0117', { v0: (snapshots.length) })] };
}

/** Required confirm phrase when overwriteHome is true */
export const RESTIC_OVERWRITE_CONFIRM = 'OVERWRITE';

/**
 * Restore a restic snapshot into targetDir (default: homeDir/.restic-restore).
 * Does NOT overwrite live site unless overwriteHome + confirmPhrase.
 * dryRun: list snapshot paths only (restic ls), no file writes.
 */
export async function resticRestoreProject(input: {
  host: HostExecutor;
  db: JsonStore;
  dataDir: string;
  projectId: string;
  homeDir: string;
  snapshotId: string;
  /** Restore destination; default homeDir/.restic-restore-<id> */
  targetDir?: string;
  /** Allow writing into homeDir root (destructive) */
  overwriteHome?: boolean;
  /** Must equal RESTIC_OVERWRITE_CONFIRM when overwriteHome */
  confirmPhrase?: string;
  /** List only — no restore */
  dryRun?: boolean;
}): Promise<{
  ok: boolean;
  notes: string[];
  targetDir?: string;
  blocked?: boolean;
  dryRun?: boolean;
  paths?: string[];
}> {
  const settings = getResticSettings(input.db);
  if (!settings.enabled) {
    return { ok: false, notes: [tl('notes.auto.n0409')] };
  }
  if (!settings.password?.trim()) {
    return { ok: false, notes: [tl('notes.backup.resticNoPassword')] };
  }
  if (!input.host.executeEnabled()) {
    return {
      ok: false,
      blocked: true,
      notes: [tl('notes.auto.n1135')] };
  }
  const snap = input.snapshotId.replace(/[^a-fA-F0-9]/g, '').slice(0, 64);
  if (!snap) return { ok: false, notes: [tl('notes.auto.n1105')] };

  if (input.overwriteHome) {
    if (input.confirmPhrase !== RESTIC_OVERWRITE_CONFIRM) {
      return {
        ok: false,
        blocked: true,
        notes: [
          tl('notes.auto.t0118', { v0: (RESTIC_OVERWRITE_CONFIRM) }),
          tl('notes.auto.n0618'),
        ] };
    }
  }

  if (!input.dryRun && input.targetDir?.trim() && !input.overwriteHome) {
    if (!isAllowedResticTargetDir(input.homeDir, input.dataDir, input.targetDir, false)) {
      return {
        ok: false,
        blocked: true,
        notes: [tl('notes.backup.targetOutside')],
      };
    }
  }

  if (!(await binPresent(input.host, 'restic'))) {
    return { ok: false, notes: [tl('notes.backup.resticNotInPath')] };
  }

  const defaultRepo = join(input.dataDir, 'restic-repo');
  const repo = settings.s3Repo || settings.repoPath || defaultRepo;
  const password = settings.password.trim();
  const resticEnv = buildResticEnv(settings, password, repo);

  // Dry-run: restic ls snapshot (paths only)
  if (input.dryRun) {
    const ls = await input.host.runCommand(
      [
        'bash',
        '-c',
        `restic ls ${shellQuote(snap)} 2>&1 | head -n 200`,
      ],
      { timeoutMs: 120_000, env: resticEnv },
    );
    const lines = (ls.stdout || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 100);
    return {
      ok: ls.exitCode === 0,
      dryRun: true,
      paths: lines,
      notes:
        ls.exitCode === 0
          ? [
              tl('notes.auto.t0119', { v0: (snap), v1: (lines.length) }),
              tl('notes.auto.n0956'),
              tl('notes.auto.n1222'),
            ]
          : [tl('notes.auto.t0120', { v0: ((ls.stderr || ls.stdout).slice(0, 300)) })] };
  }

  let target =
    input.targetDir?.trim() ||
    join(input.homeDir, `.restic-restore-${snap.slice(0, 8)}`);
  if (input.overwriteHome) {
    target = resolve(input.homeDir);
  } else {
    target = resolve(target);
  }
  if (target === resolve(input.homeDir) && !input.overwriteHome) {
    return {
      ok: false,
      notes: [tl('notes.auto.n0874')] };
  }
  if (!isAllowedResticTargetDir(input.homeDir, input.dataDir, target, Boolean(input.overwriteHome))) {
    return {
      ok: false,
      blocked: true,
      notes: [tl('notes.backup.targetOutside')],
    };
  }

  mkdirSync(target, { recursive: true });
  const r = await input.host.runCommand(
    [
      'bash',
      '-c',
      `restic restore ${shellQuote(snap)} --target ${shellQuote(target)} 2>&1`,
    ],
    { timeoutMs: 600_000, env: resticEnv },
  );
  const out = (r.stdout || r.stderr || '').slice(0, 500);
  const ok = r.exitCode === 0;
  return {
    ok,
    targetDir: target,
    notes: ok
      ? [
          tl('notes.auto.t0121', { v0: (snap), v1: (target) }),
          out,
          input.overwriteHome
            ? tl('notes.auto.n1211')
            : tl('notes.auto.n1210'),
        ]
      : [tl('notes.auto.t0122', { v0: (r.exitCode) }), out] };
}

