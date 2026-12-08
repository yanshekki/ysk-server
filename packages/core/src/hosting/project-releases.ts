/**
 * Phase 4.1: Node project build pipeline (`npm ci` / `npm run build`) +
 * zero-downtime atomic release snapshots under `<homeDir>/releases/<id>`
 * (retaining the 5 most recent working releases) and 1-click rollback.
 */

import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { ErrorCodes, YskError } from 'ysk-server-shared';
import type { HostExecutor } from '../host/executor.js';
import type { ProjectRow } from '../repositories/project-repo.js';
import { buildCleanProjectEnv, runAsProjectUser } from './project-user-run.js';

export const MAX_PROJECT_RELEASES = 5;

export interface ProjectReleaseMeta {
  id: string;
  projectId: string;
  createdAt: string;
  actor: string;
  runtime: string;
  runtimeVersion?: string;
  entry?: string;
  gitCommit?: string;
  deployMode?: string;
}

const SAFE_RELEASE_ID = /^[A-Za-z0-9._-]{1,80}$/;

export function isValidReleaseId(id: string): boolean {
  return Boolean(id) && !id.includes('..') && SAFE_RELEASE_ID.test(id);
}

function formatReleaseTimestamp(now = new Date()): string {
  // e.g. 20261208T075512.345Z — lexicographically chronological and filesystem-safe
  return now.toISOString().replace(/:/g, '');
}

/**
 * Run Node build pipeline (`npm ci` / `npm install` + `npm run build`) inside `<homeDir>/app`
 * as the isolated project Linux user when `package.json` defines dependencies or `scripts.build`.
 */
export async function runNodeProjectBuildPipeline(input: {
  host: HostExecutor;
  row: ProjectRow;
  appDir: string;
  nodeBinary: string;
  skipBuild?: boolean;
  extraEnv?: Record<string, string>;
  notes: string[];
}): Promise<{ ok: boolean; ran: boolean; error?: string }> {
  if (input.skipBuild || !input.host.executeEnabled()) {
    return { ok: true, ran: false };
  }
  const pkgPath = join(input.appDir, 'package.json');
  if (!existsSync(pkgPath)) {
    return { ok: true, ran: false };
  }

  let pkg: {
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as typeof pkg;
  } catch (e) {
    const msg = `Invalid package.json: ${e instanceof Error ? e.message : String(e)}`;
    input.notes.push(msg);
    return { ok: false, ran: false, error: msg };
  }

  const buildScript = typeof pkg.scripts?.build === 'string' ? pkg.scripts.build.trim() : '';
  const hasBuildScript = buildScript.length > 0;
  const hasProdDeps = Boolean(pkg.dependencies && Object.keys(pkg.dependencies).length > 0);
  const hasDevDeps = Boolean(pkg.devDependencies && Object.keys(pkg.devDependencies).length > 0);
  const hasLock =
    existsSync(join(input.appDir, 'package-lock.json')) ||
    existsSync(join(input.appDir, 'npm-shrinkwrap.json'));
  const hasNodeModules = existsSync(join(input.appDir, 'node_modules'));

  const steps: string[] = [];
  if (hasBuildScript) {
    if ((hasProdDeps || hasDevDeps) && !hasNodeModules) {
      steps.push(
        hasLock
          ? 'npm ci --include=dev --no-audit --no-fund'
          : 'npm install --include=dev --no-audit --no-fund',
      );
    }
    steps.push('npm run build');
  } else if (hasProdDeps && !hasNodeModules) {
    steps.push(
      hasLock
        ? 'npm ci --omit=dev --no-audit --no-fund'
        : 'npm install --omit=dev --no-audit --no-fund',
    );
  }

  if (steps.length === 0) {
    return { ok: true, ran: false };
  }

  const nodeDir = input.nodeBinary.startsWith('/') ? dirname(input.nodeBinary) : '';
  const defaultPath = '/usr/local/ysk/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';
  const pathEnv = nodeDir ? `${nodeDir}:${defaultPath}` : defaultPath;
  const shellCmd = steps.join(' && ');
  input.notes.push(`Node build pipeline: ${shellCmd}`);

  const env = buildCleanProjectEnv(input.row, {
    ...(input.extraEnv ?? {}),
    PATH: pathEnv,
    NODE_ENV: hasBuildScript ? 'development' : 'production',
  });

  const res = await runAsProjectUser(input.host, input.row, shellCmd, {
    cwd: input.appDir,
    timeoutMs: 600_000,
    env,
    notes: input.notes,
  });
  if (res.exitCode !== 0) {
    const detail =
      (res.stderr || res.stdout || '').trim().slice(0, 600) || `exit=${res.exitCode}`;
    input.notes.push(`Node build failed: ${detail}`);
    return { ok: false, ran: true, error: detail };
  }
  input.notes.push('Node build pipeline succeeded');
  return { ok: true, ran: true };
}

/**
 * Snapshot `<homeDir>/app` into `<homeDir>/releases/<timestamp>` and prune older releases
 * so at most `maxReleases` (default 5) are retained.
 */
export function createProjectReleaseSnapshot(input: {
  homeDir: string;
  projectId: string;
  actor: string;
  runtime: string;
  runtimeVersion?: string;
  entry?: string;
  gitCommit?: string;
  deployMode?: string;
  maxReleases?: number;
}): ProjectReleaseMeta | null {
  const appDir = join(input.homeDir, 'app');
  if (!existsSync(appDir)) return null;

  const releasesRoot = join(input.homeDir, 'releases');
  mkdirSync(releasesRoot, { recursive: true });

  const now = new Date();
  const baseId = formatReleaseTimestamp(now);
  let releaseId = baseId;
  let suffix = 1;
  while (existsSync(join(releasesRoot, releaseId))) {
    releaseId = `${baseId}-${suffix++}`;
  }

  const relDir = join(releasesRoot, releaseId);
  const relAppDir = join(relDir, 'app');
  mkdirSync(relDir, { recursive: true });

  cpSync(appDir, relAppDir, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (src) => {
      if (src === appDir) return true;
      const rel = src.slice(appDir.length).replace(/^[/\\]+/, '');
      const top = rel.split(/[/\\]/)[0];
      // Exclude transient/heavy/secret trees from release snapshots
      if (top === '.git' || top === 'node_modules' || top === '.env') {
        return false;
      }
      return true;
    },
  });

  const meta: ProjectReleaseMeta = {
    id: releaseId,
    projectId: input.projectId,
    createdAt: now.toISOString(),
    actor: input.actor,
    runtime: input.runtime,
    ...(input.runtimeVersion ? { runtimeVersion: input.runtimeVersion } : {}),
    ...(input.entry ? { entry: input.entry } : {}),
    ...(input.gitCommit ? { gitCommit: input.gitCommit } : {}),
    ...(input.deployMode ? { deployMode: input.deployMode } : {}),
  };
  writeFileSync(join(relDir, 'release.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

  pruneProjectReleases(input.homeDir, input.maxReleases ?? MAX_PROJECT_RELEASES);
  return meta;
}

/**
 * List snapshots in `<homeDir>/releases` sorted newest-first.
 */
export function readProjectReleases(homeDir: string): ProjectReleaseMeta[] {
  const releasesRoot = join(homeDir, 'releases');
  if (!existsSync(releasesRoot)) return [];
  const items: ProjectReleaseMeta[] = [];
  for (const entry of readdirSync(releasesRoot)) {
    if (!isValidReleaseId(entry)) continue;
    const metaPath = join(releasesRoot, entry, 'release.json');
    const relApp = join(releasesRoot, entry, 'app');
    if (!existsSync(metaPath) || !existsSync(relApp)) continue;
    try {
      const parsed = JSON.parse(readFileSync(metaPath, 'utf8')) as ProjectReleaseMeta;
      if (parsed && typeof parsed.id === 'string') {
        items.push(parsed);
      }
    } catch {
      /* ignore corrupt metadata */
    }
  }
  items.sort((a, b) => {
    const ta = Date.parse(a.createdAt) || 0;
    const tb = Date.parse(b.createdAt) || 0;
    if (tb !== ta) return tb - ta;
    return b.id.localeCompare(a.id);
  });
  return items;
}

export function pruneProjectReleases(
  homeDir: string,
  maxReleases = MAX_PROJECT_RELEASES,
): string[] {
  const keep = Math.max(1, Math.floor(maxReleases));
  const all = readProjectReleases(homeDir);
  if (all.length <= keep) return [];
  const removed: string[] = [];
  for (const old of all.slice(keep)) {
    const dir = join(homeDir, 'releases', old.id);
    try {
      rmSync(dir, { recursive: true, force: true });
      removed.push(old.id);
    } catch {
      /* best-effort */
    }
  }
  return removed;
}

/**
 * Atomically restore `<homeDir>/releases/<releaseId>/app` into `<homeDir>/app`
 * using same-filesystem staging + `renameSync`, preserving live `.env`, `.git`, and `node_modules`.
 */
export function restoreProjectReleaseFiles(input: {
  homeDir: string;
  releaseId?: string;
}): ProjectReleaseMeta {
  const releases = readProjectReleases(input.homeDir);
  if (releases.length === 0) {
    throw new YskError(ErrorCodes.NOT_FOUND, 'No release snapshots available for rollback', {
      httpStatus: 404,
    });
  }

  let target: ProjectReleaseMeta | undefined;
  if (input.releaseId?.trim()) {
    const want = input.releaseId.trim();
    if (!isValidReleaseId(want)) {
      throw new YskError(ErrorCodes.VALIDATION, 'Invalid releaseId', { httpStatus: 400 });
    }
    target = releases.find((r) => r.id === want);
    if (!target) {
      throw new YskError(ErrorCodes.NOT_FOUND, `Release snapshot not found: ${want}`, {
        httpStatus: 404,
      });
    }
  } else {
    // Default 1-click rollback picks the previous working release (or the sole snapshot if only 1 exists)
    target = releases[1] ?? releases[0];
  }

  const snapAppDir = join(input.homeDir, 'releases', target.id, 'app');
  if (!existsSync(snapAppDir)) {
    throw new YskError(ErrorCodes.NOT_FOUND, `Release snapshot directory missing: ${target.id}`, {
      httpStatus: 404,
    });
  }

  const appDir = join(input.homeDir, 'app');
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const stageDir = join(input.homeDir, `.app-rollback-stage-${nonce}`);
  const prevDir = join(input.homeDir, `.app-rollback-prev-${nonce}`);

  cpSync(snapAppDir, stageDir, { recursive: true, verbatimSymlinks: true });

  const envSrc = join(appDir, '.env');
  if (existsSync(envSrc)) {
    copyFileSync(envSrc, join(stageDir, '.env'));
  }

  if (existsSync(appDir)) {
    renameSync(appDir, prevDir);
    try {
      for (const carry of ['.git', 'node_modules']) {
        const fromPrev = join(prevDir, carry);
        const toStage = join(stageDir, carry);
        if (existsSync(fromPrev) && !existsSync(toStage)) {
          renameSync(fromPrev, toStage);
        }
      }
      renameSync(stageDir, appDir);
    } catch (err) {
      // Roll back the directory swap if anything failed mid-flight
      if (!existsSync(appDir) && existsSync(prevDir)) {
        try {
          renameSync(prevDir, appDir);
        } catch {
          /* best-effort recovery */
        }
      }
      rmSync(stageDir, { recursive: true, force: true });
      throw err;
    }
    rmSync(prevDir, { recursive: true, force: true });
  } else {
    renameSync(stageDir, appDir);
  }

  return target;
}
