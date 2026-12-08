/**
 * SFTP authorized keys + sshd snippet (Wave J2).
 * Extracted from ssh.ts. Behaviour preserved.
 */
import { realpathSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname as pathDirname, basename as pathBasename, resolve as pathResolve, sep as pathSep } from 'node:path';
import { tl } from 'ysk-server-shared';
import type { AppContext } from '../app-context.js';
import {
  getBearer,
  readBody,
  sendJson,
  sendOpsResult,
} from '../http/util.js';

function resolveRealOrLexical(p: string): string {
  const abs = pathResolve(p);
  let cur = abs;
  const tail: string[] = [];
  while (true) {
    try {
      const real = realpathSync(cur);
      return tail.length ? pathResolve(real, ...tail.reverse()) : real;
    } catch {
      const parent = pathDirname(cur);
      if (parent === cur) return tail.length ? pathResolve(cur, ...tail.reverse()) : cur;
      tail.push(pathBasename(cur));
      cur = parent;
    }
  }
}

function isStrictUnder(root: string, target: string): boolean {
  const r = resolveRealOrLexical(root);
  const t = resolveRealOrLexical(target);
  if (t === r) return false;
  const prefix = r.endsWith(pathSep) ? r : r + pathSep;
  return t.startsWith(prefix);
}

const FORBIDDEN_SYSTEM_ACCOUNTS = new Set([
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

export async function handleSshSftpRoutes(
  ctx: AppContext,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
): Promise<boolean> {
      if (method === 'GET' && url.pathname === '/api/v1/sftp/keys') {
        ctx.auth.authenticate(getBearer(req));
        const username = url.searchParams.get('username') ?? undefined;
        const { listSftpKeys } = await import('ysk-server-core');
        sendJson(res, 200, { items: listSftpKeys(ctx.db, username || undefined) });
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/sftp/keys') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as {
          username?: string;
          publicKey?: string;
          comment?: string;
          projectId?: string;
          linuxUser?: string;
        };
        const { addSftpKey, chownSftpProjectKeys } = await import('ysk-server-core');
        let linuxUser: string | undefined = data.linuxUser?.trim() || undefined;
        let homeDir: string | undefined;
        let username = data.username ?? '';
        let matchedProjectLinuxUser: string | undefined;
        if (data.projectId) {
          try {
            const proj = ctx.projects.get(data.projectId);
            matchedProjectLinuxUser = proj.linuxUser?.trim();
            linuxUser = linuxUser || matchedProjectLinuxUser;
            homeDir = proj.homeDir;
            username = username || proj.linuxUser;
          } catch {
            /* invalid project */
          }
        }
        if (linuxUser) {
          const lower = linuxUser.toLowerCase();
          const isProjectUser =
            Boolean(matchedProjectLinuxUser && matchedProjectLinuxUser.toLowerCase() === lower) ||
            (ctx.db.snapshot.projects ?? []).some(
              (p) => (p.linux_user ?? '').trim().toLowerCase() === lower,
            );
          if (
            FORBIDDEN_SYSTEM_ACCOUNTS.has(lower) ||
            (!isProjectUser && !/^ysks?_[a-z0-9_.-]+$/.test(lower))
          ) {
            sendJson(res, 422, {
              ok: false,
              notes: [`Forbidden SFTP Linux user: ${linuxUser} (only isolated project users ysks_*/ysk_* are permitted)`],
              written: [],
            });
            return true;
          }
          const ge = await ctx.host.runCommand(['getent', 'passwd', linuxUser], {
            timeoutMs: 8_000,
          });
          const line = (ge.stdout || '').trim();
          if (ge.exitCode === 0 && line) {
            const parts = line.split(':');
            const uid = Number(parts[2]);
            if (Number.isFinite(uid) && uid < 1000) {
              sendJson(res, 422, {
                ok: false,
                notes: [`Forbidden SFTP system account ${linuxUser} (uid ${uid} < 1000)`],
                written: [],
              });
              return true;
            }
            const home = parts[5]?.trim();
            if (home && !homeDir) homeDir = home;
          }
          username = username || linuxUser;
        }
        if (homeDir) {
          const resolvedHome = pathResolve(homeDir);
          if (
            resolvedHome === '/' ||
            resolvedHome === '/home' ||
            (!isStrictUnder('/home', resolvedHome) && !isStrictUnder(ctx.dataDir, resolvedHome))
          ) {
            sendJson(res, 422, {
              ok: false,
              notes: [`Forbidden SFTP home directory outside /home/ or dataDir: ${homeDir}`],
              written: [],
            });
            return true;
          }
        }
        const r = addSftpKey(ctx.db, ctx.dataDir, {
          username,
          publicKey: data.publicKey ?? '',
          comment: data.comment,
          projectId: data.projectId,
          linuxUser,
          homeDir,
        });
        if (r.ok && homeDir && linuxUser) {
          const ch = await chownSftpProjectKeys(ctx.host, homeDir, linuxUser);
          r.notes.push(...ch);
        }
        ctx.audit.append({
          actor: user.username,
          action: 'sftp.key.add',
          detail: {
            username: data.username,
            projectId: data.projectId,
            ok: r.ok,
          },
          ok: r.ok,
        });
        sendOpsResult(res, r);
        return true;
      }
      if (method === 'GET' && url.pathname === '/api/v1/sftp/sshd-snippet') {
        ctx.auth.authenticate(getBearer(req));
        const { buildSshdSftpSnippet } = await import('ysk-server-core');
        const chroot = url.searchParams.get('chroot') === '1';
        const chrootDirectory = url.searchParams.get('chrootDirectory')?.trim() || undefined;
        const snippet = buildSshdSftpSnippet({ chroot, chrootDirectory });
        const notes = [
          tl('notes.auto.n0680'),
          'Match User ysks_*,ysk_* + internal-sftp + AuthorizedKeysFile .ssh/authorized_keys',
        ];
        if (chroot && !chrootDirectory) {
          notes.push(
            'OpenSSH requires ChrootDirectory and its parents to be owned by root:root (0755); ChrootDirectory %h is omitted until a root-owned chrootDirectory base is configured so logins do not fail with "bad ownership or modes".',
          );
        }
        sendJson(res, 200, {
          snippet,
          notes,
        });
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/sftp/sshd-snippet/apply') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as {
          chroot?: boolean;
          chrootDirectory?: string;
          installSystem?: boolean;
        };
        const { applySshdSftpSnippet } = await import('ysk-server-core');
        const r = await applySshdSftpSnippet({
          dataDir: ctx.dataDir,
          host: ctx.host,
          db: ctx.db,
          chroot: data.chroot,
          chrootDirectory: data.chrootDirectory,
          installSystem: data.installSystem !== false,
        });
        if (r.ok) {
          try {
            const { syncServiceExposure } = await import('ysk-server-core');
            const exp = await syncServiceExposure({
              host: ctx.host,
              dataDir: ctx.dataDir,
              serviceId: 'sshd',
              ports: [{ role: 'ssh', port: '22', proto: 'tcp' }],
              reason: 'apply',
              requireDecision: false,
            });
            if (exp.notes?.length) {
              (r as { notes?: string[] }).notes = [
                ...((r as { notes?: string[] }).notes ?? []),
                ...exp.notes.slice(0, 2),
              ];
            }
          } catch {
            /* non-fatal */
          }
        }
        ctx.audit.append({
          actor: user.username,
          action: 'sftp.sshd_snippet.apply',
          detail: r,
          ok: r.ok,
        });
        sendJson(res, r.ok || r.written.length ? 200 : 422, r);
        return true;
      }
      if (method === 'DELETE' && url.pathname.match(/^\/api\/v1\/sftp\/keys\/[^/]+$/)) {
        const user = ctx.auth.authenticate(getBearer(req));
        const id = url.pathname.split('/')[5];
        const { removeSftpKey } = await import('ysk-server-core');
        const r = removeSftpKey(ctx.db, ctx.dataDir, id);
        ctx.audit.append({
          actor: user.username,
          action: 'sftp.key.remove',
          resource: id,
          detail: r,
          ok: r.ok });
        sendOpsResult(res, r, { notFound: true });
        return true;
      }

  return false;
}
