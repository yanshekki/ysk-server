import { tl } from 'ysk-server-shared';
/**
 * SSH public keys for SFTP — managed copy under dataDir + optional project home .ssh
 * When projectId/homeDir/linuxUser provided, keys land in project isolation home.
 */

import { mkdirSync, writeFileSync, existsSync, readFileSync, chmodSync } from 'node:fs';
import { join, resolve as pathResolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { JsonStore } from '../db/store.js';
import { pathUnderRoot, type HostExecutor } from '../host/executor.js';
import { shellQuote } from './project-user-run.js';

const FORBIDDEN_SFTP_USERS = new Set([
  'root',
  'daemon',
  'bin',
  'sys',
  'sync',
  'games',
  'man',
  'lp',
  'mail',
  'news',
  'uucp',
  'proxy',
  'www-data',
  'backup',
  'list',
  'irc',
  'gnats',
  'nobody',
  'systemd-network',
  'systemd-resolve',
  'messagebus',
  'sshd',
  'postgres',
  'mysql',
  'mariadb',
  'redis',
  'nginx',
  'apache',
  'postfix',
  'dovecot',
  'bind',
  'named',
]);

export function isSafeSftpUsername(username: string): boolean {
  if (!username || /[\r\n\0/\\]/.test(username) || username.includes('..')) return false;
  const u = username.trim().toLowerCase();
  if (!u || FORBIDDEN_SFTP_USERS.has(u)) return false;
  return /^[a-z0-9][a-z0-9_.-]{0,63}$/.test(u);
}

export function isAllowedSftpLinuxUser(
  linuxUser: string,
  projectUsers?: ReadonlySet<string>,
): boolean {
  if (!linuxUser || /[\r\n\0/\\]/.test(linuxUser) || linuxUser.includes('..')) return false;
  const u = linuxUser.trim().toLowerCase();
  if (!u || FORBIDDEN_SFTP_USERS.has(u)) return false;
  if (projectUsers?.has(u)) {
    return /^[a-z_][a-z0-9_.-]{0,63}$/.test(u);
  }
  return /^ysks?_[a-z0-9_.-]+$/.test(u);
}

export function isAllowedSftpHomeDir(homeDir: string, dataDir: string): boolean {
  if (!homeDir || /[\r\n\0]/.test(homeDir)) return false;
  const resolved = pathResolve(homeDir);
  if (resolved === '/' || resolved === '/home') return false;
  return pathUnderRoot('/home', resolved) || pathUnderRoot(dataDir, resolved);
}

function keyStorePath(dataDir: string, username: string): { dir: string; auth: string } | null {
  if (!isSafeSftpUsername(username)) return null;
  const base = pathResolve(join(dataDir, 'ftps', 'ssh'));
  const cleanUser = username.trim().toLowerCase();
  const dir = pathResolve(join(base, cleanUser));
  if (dir === base || !pathUnderRoot(base, dir)) return null;
  return { dir, auth: join(dir, 'authorized_keys') };
}

export type SftpKeyRecord = {
  id: string;
  username: string;
  comment?: string;
  publicKey: string;
  created_at: string;
  /** When bound to a hosting project */
  projectId?: string;
  linuxUser?: string;
  homeDir?: string;
};

const KEY = 'sftp_authorized_keys';

export function listSftpKeys(db: JsonStore, username?: string): SftpKeyRecord[] {
  const raw = db.snapshot.settings?.[KEY];
  let all: SftpKeyRecord[] = [];
  try {
    all = raw ? (JSON.parse(raw) as SftpKeyRecord[]) : [];
  } catch {
    all = [];
  }
  if (username) return all.filter((k) => k.username === username);
  return all;
}

function rewriteManagedAuthorizedKeys(
  dataDir: string,
  username: string,
  keys: SftpKeyRecord[],
): string {
  const store = keyStorePath(dataDir, username);
  if (!store) {
    throw new Error(`Invalid SFTP username for keystore: ${username}`);
  }
  const { dir, auth } = store;
  mkdirSync(dir, { recursive: true });
  const cleanUser = username.trim().toLowerCase();
  const lines = keys
    .filter((k) => k.username === cleanUser && !/[\r\n\0]/.test(k.publicKey))
    .map((k) => k.publicKey);
  writeFileSync(auth, lines.join('\n') + (lines.length ? '\n' : ''), 'utf8');
  try {
    chmodSync(auth, 0o600);
    chmodSync(dir, 0o700);
  } catch {
    /* ignore */
  }
  return auth;
}

function rewriteProjectAuthorizedKeys(
  homeDir: string,
  keys: SftpKeyRecord[],
  projectId?: string,
): string {
  const sshDir = join(homeDir, '.ssh');
  mkdirSync(sshDir, { recursive: true });
  const auth = join(sshDir, 'authorized_keys');
  const lines = keys
    .filter((k) => (projectId ? k.projectId === projectId : k.homeDir === homeDir))
    .map((k) => k.publicKey);
  // Also include keys for same linuxUser without project filter if bound
  writeFileSync(auth, lines.join('\n') + (lines.length ? '\n' : ''), 'utf8');
  try {
    chmodSync(sshDir, 0o700);
    chmodSync(auth, 0o600);
  } catch {
    /* ignore */
  }
  return auth;
}

export function addSftpKey(
  db: JsonStore,
  dataDir: string,
  input: {
    username: string;
    publicKey: string;
    comment?: string;
    projectId?: string;
    linuxUser?: string;
    homeDir?: string;
  },
  host?: HostExecutor,
): { ok: boolean; key?: SftpKeyRecord; notes: string[]; written: string[] } {
  if (/[\r\n\0]/.test(input.publicKey)) {
    return {
      ok: false,
      notes: ['Invalid publicKey: newline or null characters are forbidden'],
      written: [],
    };
  }
  const rawUsername = input.username.trim();
  if (rawUsername && (/[\r\n\0/\\]/.test(rawUsername) || rawUsername.includes('..'))) {
    return {
      ok: false,
      notes: ['Invalid username: path traversal or control characters are forbidden'],
      written: [],
    };
  }
  const username = rawUsername.toLowerCase();
  const publicKey = input.publicKey.trim();
  if (
    !username ||
    /[\r\n\0]/.test(publicKey) ||
    !/^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256|ecdsa-sha2-nistp384|ecdsa-sha2-nistp521|sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com)\s+[A-Za-z0-9+/]+=*(?:\s+[^\r\n\0]+)?$/.test(
      publicKey,
    )
  ) {
    return { ok: false, notes: [tl('notes.auto.n1575')], written: [] };
  }

  // Resolve project binding
  let projectId = input.projectId?.trim();
  let linuxUser = input.linuxUser?.trim();
  let homeDir = input.homeDir?.trim();
  const projectUsers = new Set(
    (db.snapshot.projects ?? [])
      .map((x) => (x.linux_user ?? '').trim().toLowerCase())
      .filter(Boolean),
  );
  if (projectId && (!linuxUser || !homeDir)) {
    const p = db.snapshot.projects.find((x) => x.id === projectId);
    if (p) {
      linuxUser = linuxUser || p.linux_user;
      homeDir = homeDir || p.home_dir;
    }
  }
  if (linuxUser && !isAllowedSftpLinuxUser(linuxUser, projectUsers)) {
    return {
      ok: false,
      notes: [`Forbidden SFTP target Linux user: ${linuxUser}`],
      written: [],
    };
  }
  // Username defaults to linuxUser for project keys
  const loginName = (linuxUser || username).trim().toLowerCase();
  if (!isSafeSftpUsername(loginName) || !keyStorePath(dataDir, loginName)) {
    return {
      ok: false,
      notes: [`Forbidden or invalid SFTP username: ${loginName}`],
      written: [],
    };
  }
  if (homeDir && !isAllowedSftpHomeDir(homeDir, dataDir)) {
    return {
      ok: false,
      notes: [`Forbidden SFTP home directory outside /home or dataDir: ${homeDir}`],
      written: [],
    };
  }

  const key: SftpKeyRecord = {
    id: randomUUID(),
    username: loginName,
    publicKey,
    comment: input.comment,
    created_at: new Date().toISOString(),
    projectId,
    linuxUser,
    homeDir,
  };
  const all = listSftpKeys(db);
  all.unshift(key);
  db.snapshot.settings[KEY] = JSON.stringify(all);
  db.persist();

  const written: string[] = [];
  const notes: string[] = [];

  const managedAuth = rewriteManagedAuthorizedKeys(dataDir, loginName, all);
  written.push(managedAuth);
  notes.push(tl('notes.auto.t0414', { v0: (managedAuth) }));

  if (homeDir) {
    const projAuth = rewriteProjectAuthorizedKeys(
      homeDir,
      all.filter((k) => k.homeDir === homeDir || k.projectId === projectId),
      projectId,
    );
    written.push(projAuth);
    notes.push(tl('notes.auto.t0415', { v0: (projAuth) }));
  } else {
    notes.push(tl('notes.auto.n0972'));
  }

  notes.push(
    homeDir && linuxUser
      ? tl('notes.auto.t0416', { v0: (linuxUser) })
      : tl('notes.auto.n1554'),
  );

  void host; // chown via chownSftpProjectKeys after add (async)

  return {
    ok: true,
    key,
    notes,
    written,
  };
}

/** Sync chown helper used by HTTP after add */
export async function chownSftpProjectKeys(
  host: HostExecutor,
  homeDir: string,
  linuxUser: string,
): Promise<string[]> {
  const cleanUser = linuxUser.trim().toLowerCase();
  if (!cleanUser || FORBIDDEN_SFTP_USERS.has(cleanUser) || !/^[a-z_][a-z0-9_.-]{0,63}$/.test(cleanUser)) {
    return [`Refused chown for forbidden Linux user: ${linuxUser}`];
  }
  if (!host.executeEnabled() || !host.isRoot()) {
    return [tl('notes.auto.n0180')];
  }
  const sshDir = join(homeDir, '.ssh');
  if (!existsSync(sshDir)) return [];
  const r = await host.runCommand(
    [
      'bash',
      '-c',
      `chown -R ${shellQuote(linuxUser)}:${shellQuote(linuxUser)} ${shellQuote(sshDir)} && chmod 700 ${shellQuote(sshDir)} && chmod 600 ${shellQuote(join(sshDir, 'authorized_keys'))} 2>/dev/null || true`,
    ],
    { timeoutMs: 15_000 },
  );
  return r.exitCode === 0
    ? [tl('notes.auto.t0417', { v0: (linuxUser), v1: (sshDir) })]
    : [tl('notes.auto.t0418', { v0: ((r.stderr || r.stdout).slice(0, 120)) })];
}

export function removeSftpKey(
  db: JsonStore,
  dataDir: string,
  id: string,
): { ok: boolean; notes: string[] } {
  const all = listSftpKeys(db);
  const found = all.find((k) => k.id === id);
  if (!found) return { ok: false, notes: [tl('notes.auto.n0852')] };
  const next = all.filter((k) => k.id !== id);
  db.snapshot.settings[KEY] = JSON.stringify(next);
  db.persist();
  rewriteManagedAuthorizedKeys(dataDir, found.username, next);
  if (found.homeDir) {
    rewriteProjectAuthorizedKeys(
      found.homeDir,
      next.filter((k) => k.homeDir === found.homeDir || k.projectId === found.projectId),
      found.projectId,
    );
  }
  return { ok: true, notes: [tl('notes.auto.t0419')] };
}

export function readSftpAuthorizedKeysFile(dataDir: string, username: string): string {
  const store = keyStorePath(dataDir, username);
  if (!store || !existsSync(store.auth)) return '';
  return readFileSync(store.auth, 'utf8');
}
