/**
 * Log Center read/query routes — overview, sources, journal, query, stream, projects.
 * Extracted from logs.ts (Wave Q3). Behaviour preserved.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { tl } from 'ysk-server-shared';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import type { AppContext } from '../app-context.js';
import { getBearer, sendJson } from '../http/util.js';

export async function handleLogsReadRoutes(
  ctx: AppContext,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
): Promise<boolean> {
  if (method === 'GET' && url.pathname === '/api/v1/logs/overview') {
    ctx.auth.authenticate(getBearer(req));
    try {
      const { getLogOverview } = await import('ysk-server-core');
      sendJson(
        res,
        200,
        await getLogOverview({ host: ctx.host, dataDir: ctx.dataDir, db: ctx.db }),
      );
    } catch (e) {
      // Never leave the Log center on a raw 500 — return degraded overview
      sendJson(res, 200, {
        at: new Date().toISOString(),
        journalDisk: null,
        journalDiskMb: null,
        varLogHint: null,
        varLogMb: null,
        logrotate: { installed: false, statusText: '', notes: [] },
        recentErrors: 0,
        projectLogs: { fileCount: 0 },
        executeEnabled: ctx.host.executeEnabled(),
        isRoot: ctx.host.isRoot(),
        quickUnits: [],
        notes: [e instanceof Error ? e.message : tl('errors.http.internal')],
        degraded: true,
      });
    }
    return true;
  }

  if (method === 'GET' && url.pathname === '/api/v1/logs/sources') {
    ctx.auth.authenticate(getBearer(req));
    try {
      const { listSourceStatuses, loadLogSettings } = await import('ysk-server-core');
      const settings = loadLogSettings(ctx.db);
      sendJson(res, 200, {
        items: listSourceStatuses({
          disabledIds: settings.disabledSources,
          extraManagedLogDirs: [join(ctx.dataDir, 'nginx', 'logs')],
          customAllowPaths: settings.customAllowPaths,
        }),
      });
    } catch (e) {
      sendJson(res, 200, {
        items: [],
        notes: [e instanceof Error ? e.message : tl('errors.http.internal')],
      });
    }
    return true;
  }

  if (method === 'GET' && url.pathname === '/api/v1/logs/journal/units') {
    ctx.auth.authenticate(getBearer(req));
    try {
      const { listJournalUnits } = await import('ysk-server-core');
      sendJson(res, 200, await listJournalUnits(ctx.host));
    } catch (e) {
      sendJson(res, 200, {
        items: [],
        notes: [e instanceof Error ? e.message : tl('errors.http.internal')],
      });
    }
    return true;
  }

  if (method === 'GET' && url.pathname === '/api/v1/logs/journal/query') {
    ctx.auth.authenticate(getBearer(req));
    const { queryLogSource } = await import('ysk-server-core');
    const unit = url.searchParams.get('unit') || '';
    const source = unit ? `journal:${unit}` : 'journal:';
    const r = await queryLogSource({
      host: ctx.host,
      dataDir: ctx.dataDir,
      db: ctx.db,
      source,
      lines: Number(url.searchParams.get('lines') || 300),
      since: url.searchParams.get('since') || undefined,
      priority: url.searchParams.get('priority') || undefined,
      grep: url.searchParams.get('grep') || undefined,
    });
    sendJson(res, r.ok || r.lines.length ? 200 : 422, r);
    return true;
  }

  if (method === 'GET' && url.pathname === '/api/v1/logs/query') {
    ctx.auth.authenticate(getBearer(req));
    const { queryLogSource } = await import('ysk-server-core');
    const source = url.searchParams.get('source') || '';
    const r = await queryLogSource({
      host: ctx.host,
      dataDir: ctx.dataDir,
      db: ctx.db,
      source,
      lines: Number(url.searchParams.get('lines') || 300),
      since: url.searchParams.get('since') || undefined,
      priority: url.searchParams.get('priority') || undefined,
      grep: url.searchParams.get('grep') || undefined,
    });
    sendJson(res, r.ok || r.lines.length ? 200 : 422, r);
    return true;
  }

  /**
   * SSE follow stream:
   * - When `host.executeEnabled()` and streaming a real journal unit or allowed local log file,
   *   spawns incremental `journalctl -f -n <lines>` or `tail -F -n <lines>` killed cleanly on request close.
   * - Falls back seamlessly to diffed polling in mock/test mode or when binaries/files are unavailable.
   */
  if (method === 'GET' && url.pathname === '/api/v1/logs/stream') {
    const user = ctx.auth.authenticate(getBearer(req));
    const { rejectSseOverQuota, releaseSseSlot } = await import('../http/auth-rate-limit.js');
    if (rejectSseOverQuota(res, user.id)) return true;
    req.on('close', () => releaseSseSlot(user.id));
    const core = await import('ysk-server-core');
    const {
      queryLogSource,
      loadLogSettings,
      sanitizeUnit,
      sanitizeSince,
      sanitizePriority,
      maskSecrets,
      listSourceStatuses,
      assertManagedOrSystemLogPath,
      parseProjectLogSourceRest,
      listProjectLogs,
    } = core;
    const source = (url.searchParams.get('source') || '').trim();
    if (!source) {
      sendJson(res, 400, { ok: false, notes: [tl('notes.auto.n1571')] });
      return true;
    }
    const settings = loadLogSettings(ctx.db);
    const intervalSec = Math.max(
      1,
      Math.min(30, Number(url.searchParams.get('interval') || settings.followIntervalSec || 3)),
    );
    const lines = Math.max(
      1,
      Math.min(5000, Math.floor(Number(url.searchParams.get('lines') || settings.maxLines || 300))),
    );
    const since = url.searchParams.get('since') || undefined;
    const priority = url.searchParams.get('priority') || undefined;
    const grep = url.searchParams.get('grep') || undefined;

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`: ysk-logs-stream\n\n`);

    let closed = false;
    const send = (event: string, data: unknown) => {
      if (closed || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // Resolve incremental spawn target (`journalctl -f` or `tail -F`) when executeEnabled
    let liveSpawn:
      | { mode: 'journalctl' | 'tail'; bin: string; args: string[] }
      | null = null;

    if (ctx.host.executeEnabled()) {
      if (source.startsWith('journal:')) {
        const unitRaw = source.slice('journal:'.length).trim();
        const safeUnit = unitRaw ? sanitizeUnit(unitRaw) : '';
        const journalBin = existsSync('/bin/journalctl')
          ? '/bin/journalctl'
          : existsSync('/usr/bin/journalctl')
            ? '/usr/bin/journalctl'
            : '';
        if (journalBin && (!unitRaw || safeUnit)) {
          const args = ['--no-pager', '-o', 'short-iso', '-f', '-n', String(lines)];
          if (safeUnit) args.push('-u', safeUnit);
          const safeSince = sanitizeSince(since);
          if (safeSince) args.push('--since', safeSince);
          const safePri = sanitizePriority(priority);
          if (safePri) args.push('-p', safePri);
          liveSpawn = { mode: 'journalctl', bin: journalBin, args };
        }
      } else {
        const tailBin = existsSync('/usr/bin/tail')
          ? '/usr/bin/tail'
          : existsSync('/bin/tail')
            ? '/bin/tail'
            : '';
        let resolvedFile: string | null = null;

        if (tailBin) {
          if (source.startsWith('file:')) {
            const sources = listSourceStatuses({
              disabledIds: settings.disabledSources,
              extraManagedLogDirs: [join(ctx.dataDir, 'nginx', 'logs')],
              customAllowPaths: settings.customAllowPaths,
            });
            const def = sources.find((s) => s.id === source);
            const candidate = def?.resolvedPath || def?.paths?.[0];
            if (candidate) {
              const check = assertManagedOrSystemLogPath(
                candidate,
                ctx.dataDir,
                settings.customAllowPaths,
              );
              if (check.ok && check.path && existsSync(check.path)) {
                resolvedFile = check.path;
              }
            }
          } else if (source.startsWith('project:')) {
            const { projectId, fileName } = parseProjectLogSourceRest(
              source.slice('project:'.length),
            );
            const projects = (ctx.db.snapshot.projects ?? []) as Array<{
              id: string;
              home_dir?: string;
            }>;
            const proj = projects.find((p) => p.id === projectId);
            if (proj?.home_dir && fileName && !fileName.includes('..')) {
              const entry = listProjectLogs(proj.home_dir).find((f) => f.name === fileName);
              if (entry && entry.previewable !== false) {
                const candidate = entry.root
                  ? join(entry.root, entry.name)
                  : join(proj.home_dir, 'logs', entry.name);
                if (existsSync(candidate)) {
                  try {
                    const realHome = realpathSync(resolve(proj.home_dir));
                    const realTarget = realpathSync(resolve(candidate));
                    if (realTarget.startsWith(`${realHome}/`)) {
                      resolvedFile = realTarget;
                    }
                  } catch {
                    /* fall back to polling */
                  }
                }
              }
            }
          } else if (source.startsWith('project-managed:')) {
            const [projectId, suffix] = source.slice('project-managed:'.length).split(':');
            const projects = (ctx.db.snapshot.projects ?? []) as Array<{
              id: string;
              linux_user?: string;
            }>;
            const proj = projects.find((p) => p.id === projectId);
            if (proj?.linux_user && suffix) {
              const candidate = join(ctx.dataDir, 'nginx', 'logs', `${proj.linux_user}.${suffix}`);
              const check = assertManagedOrSystemLogPath(
                candidate,
                ctx.dataDir,
                settings.customAllowPaths,
              );
              if (check.ok && check.path && existsSync(check.path)) {
                resolvedFile = check.path;
              }
            }
          } else if (source.startsWith('project-fpm:')) {
            const projectId = source.slice('project-fpm:'.length);
            const projects = (ctx.db.snapshot.projects ?? []) as Array<{
              id: string;
              linux_user?: string;
              runtime_version?: string;
            }>;
            const proj = projects.find((p) => p.id === projectId);
            if (proj?.linux_user) {
              const ver = (proj.runtime_version || '8.3').replace(/[^0-9.]/g, '') || '8.3';
              const candidate = `/var/log/php${ver}-fpm-${proj.linux_user}.log`;
              const check = assertManagedOrSystemLogPath(
                candidate,
                ctx.dataDir,
                settings.customAllowPaths,
              );
              if (check.ok && check.path && existsSync(check.path)) {
                resolvedFile = check.path;
              }
            }
          }
        }

        if (tailBin && resolvedFile) {
          liveSpawn = {
            mode: 'tail',
            bin: tailBin,
            args: ['-F', '-n', String(lines), resolvedFile],
          };
        }
      }
    }

    if (liveSpawn) {
      let child: ChildProcess | null = null;
      let flushTimer: ReturnType<typeof setTimeout> | null = null;
      let pingTimer: ReturnType<typeof setInterval> | null = null;
      let maxTimer: ReturnType<typeof setTimeout> | null = null;
      const ring: string[] = [];
      let pendingNew: string[] = [];
      let carry = '';
      let totalSeen = 0;
      const grepLower = grep?.trim().toLowerCase() || '';
      const doMask = settings.maskSecrets !== false;
      const streamMode = liveSpawn.mode;

      const flushPending = () => {
        flushTimer = null;
        if (closed || pendingNew.length === 0) return;
        const batch = pendingNew;
        pendingNew = [];
        send('log', {
          ok: true,
          source,
          incremental: true,
          mode: streamMode,
          lines: [...ring],
          newLines: batch,
          lineCount: ring.length,
          truncated: totalSeen > lines,
          notes: [`live ${streamMode} stream (${ring.length} lines)`],
          at: new Date().toISOString(),
        });
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (flushTimer) clearTimeout(flushTimer);
        if (pingTimer) clearInterval(pingTimer);
        if (maxTimer) clearTimeout(maxTimer);
        if (child && !child.killed) {
          try {
            child.kill('SIGTERM');
          } catch {
            /* ignore */
          }
          const c = child;
          const killTimer = setTimeout(() => {
            if (!c.killed) {
              try {
                c.kill('SIGKILL');
              } catch {
                /* ignore */
              }
            }
          }, 1_000);
          killTimer.unref?.();
        }
      };

      try {
        child = spawn(liveSpawn.bin, liveSpawn.args, {
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (e) {
        send('error', { message: e instanceof Error ? e.message : 'failed to spawn log follower' });
        cleanup();
        res.end();
        return true;
      }

      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (chunk: string) => {
        if (closed) return;
        carry += chunk;
        const parts = carry.split(/\r?\n/);
        carry = parts.pop() ?? '';
        for (const rawLine of parts) {
          if (/^==>\s+.+\s+<==$/.test(rawLine)) continue;
          if (grepLower && !rawLine.toLowerCase().includes(grepLower)) continue;
          const formatted = doMask ? maskSecrets(rawLine) : rawLine;
          totalSeen += 1;
          ring.push(formatted);
          if (ring.length > lines) {
            ring.splice(0, ring.length - lines);
          }
          pendingNew.push(formatted);
        }
        if (pendingNew.length > 0 && !flushTimer) {
          flushTimer = setTimeout(flushPending, 80);
        }
      });

      child.on('error', (err) => {
        if (!closed) {
          send('error', { message: err.message });
        }
      });

      child.on('close', (code) => {
        if (closed) return;
        if (pendingNew.length > 0) flushPending();
        send('end', { reason: 'process_exit', exitCode: code });
        cleanup();
        try {
          res.end();
        } catch {
          /* ignore */
        }
      });

      pingTimer = setInterval(() => {
        send('ping', { at: new Date().toISOString() });
      }, 15_000);
      pingTimer.unref?.();

      maxTimer = setTimeout(() => {
        send('end', { reason: 'max_duration' });
        cleanup();
        try {
          res.end();
        } catch {
          /* ignore */
        }
      }, 10 * 60_000);
      maxTimer.unref?.();

      req.on('close', cleanup);
      res.on('close', cleanup);
      return true;
    }

    // Fallback: diffed polling loop (mock/test mode or non-Linux dev hosts)
    const maxTicks = Math.min(200, Math.floor((10 * 60) / intervalSec));
    let ticks = 0;
    let lastFingerprint = '';
    let prevLines: string[] = [];

    const tick = async () => {
      if (closed) return;
      ticks += 1;
      try {
        const r = await queryLogSource({
          host: ctx.host,
          dataDir: ctx.dataDir,
          db: ctx.db,
          source,
          lines,
          since,
          priority,
          grep,
        });
        const fp = `${r.lineCount}:${r.lines[r.lines.length - 1] ?? ''}`;
        if (fp !== lastFingerprint) {
          lastFingerprint = fp;
          const lastPrev = prevLines[prevLines.length - 1];
          const overlapIdx = lastPrev != null ? r.lines.lastIndexOf(lastPrev) : -1;
          const newLines = overlapIdx >= 0 ? r.lines.slice(overlapIdx + 1) : r.lines;
          prevLines = r.lines;
          send('log', {
            ok: r.ok,
            source: r.source,
            lines: r.lines,
            newLines,
            lineCount: r.lineCount,
            truncated: r.truncated,
            notes: r.notes,
            at: new Date().toISOString(),
          });
        } else {
          send('ping', { at: new Date().toISOString() });
        }
      } catch (e) {
        send('error', { message: e instanceof Error ? e.message : 'stream error' });
      }
      if (ticks >= maxTicks) {
        send('end', { reason: 'max_duration' });
        closed = true;
        try {
          res.end();
        } catch {
          /* */
        }
        return;
      }
      if (!closed) {
        timer = setTimeout(() => void tick(), intervalSec * 1000);
      }
    };

    let timer: ReturnType<typeof setTimeout> = setTimeout(() => void tick(), 50);
    const stopPolling = () => {
      closed = true;
      clearTimeout(timer);
    };
    req.on('close', stopPolling);
    res.on('close', stopPolling);
    return true;
  }

  if (method === 'GET' && url.pathname === '/api/v1/logs/projects') {
    ctx.auth.authenticate(getBearer(req));
    const { listProjectLogIndex } = await import('ysk-server-core');
    sendJson(res, 200, {
      items: listProjectLogIndex(ctx.db, { dataDir: ctx.dataDir }),
    });
    return true;
  }

  return false;
}
