/**
 * CLI: db — service console / lifecycle / sql-engine switch (panel DB consoles).
 *
 *   status|console|apply|lifecycle|install  --engine mysql|mariadb|postgres|redis
 *   sql-engine preview|switch --target mysql|mariadb
 *
 * Cluster fleet remains: ysk-server db-cluster …
 * Hosting provision remains: ysk-server hosting …-provision
 */
import {
  getServiceConsole,
  lifecycleService,
  applyConsoleSettings,
  installServiceEngine,
  previewSqlEngineSwitch,
  switchSqlEngine,
  probeDbEngine,
  syncServiceExposure,
  engineToServiceId,
  dbPortBindings,
  listUserDatabaseNames,
  listSqlUserAccounts,
  listResources,
  dumpSqlDatabase,
  importSqlDatabase,
  listSqlDumps,
  listTempDbUsers,
  createTempReadonlyUser,
  revokeTempDbUser,
  listRemoteDbHosts,
  upsertRemoteDbHost,
  deleteRemoteDbHost,
  type SqlDumpEngine,
} from 'ysk-server-core';
import { applyLimit, cliPositionals } from '../cli-argv.js';
import type { AppContext } from '../app-context.js';
import type { CliHelpers } from './cmd-vpn.js';

type Engine = 'mysql' | 'mariadb' | 'postgres' | 'redis';

function parseEngine(raw: string | undefined): Engine | null {
  if (raw === 'mysql' || raw === 'mariadb' || raw === 'postgres' || raw === 'redis') {
    return raw;
  }
  return null;
}

function parseSqlEngine(raw: string | undefined): SqlDumpEngine | null {
  if (raw === 'mysql' || raw === 'mariadb' || raw === 'postgres') {
    return raw;
  }
  return null;
}

function needExecute(
  ctx: AppContext,
  h: CliHelpers,
  args: string[],
  msg: string,
): number | null {
  if (h.wantsHostExecute(args) && ctx.host.executeEnabled()) return null;
  h.printJson({
    ok: false,
    blocked: true,
    dryRun: true,
    requiresExecute: true,
    notes: [msg],
  });
  return 3;
}

async function listPostgresLines(
  ctx: AppContext,
  sql: string,
): Promise<{ lines: string[]; notes: string[] }> {
  const notes: string[] = [];
  try {
    let r = await ctx.host.runCommand(['psql', '-At', '-c', sql], {
      timeoutMs: 10_000,
    });
    if (r.exitCode !== 0 && ctx.host.executeEnabled()) {
      r = await ctx.host.runCommand(
        ['sudo', '-n', '-u', 'postgres', 'psql', '-At', '-c', sql],
        { timeoutMs: 10_000 },
      );
    }
    if (r.exitCode !== 0) {
      const err = (r.stderr || r.stdout || '').trim();
      if (err) notes.push(err.slice(0, 200));
      return { lines: [], notes };
    }
    const lines = r.stdout
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return { lines, notes };
  } catch (e) {
    notes.push((e instanceof Error ? e.message : String(e)).slice(0, 200));
    return { lines: [], notes };
  }
}

function engineFromArgs(h: CliHelpers, args: string[], tokens: string[], at = 2): Engine | null {
  return parseEngine(
    h.getOpt(args, '--engine') ?? h.getOpt(args, '--id') ?? tokens[at],
  );
}

export async function runDbCommand(
  ctx: AppContext,
  args: string[],
  _json: boolean,
  h: CliHelpers,
): Promise<number> {
  void _json;
  const tokens = cliPositionals(args);
  const sub = tokens[1] ?? 'status';
  const usage =
    'Usage: ysk-server db status|console|apply|lifecycle|install|sql-engine|databases|users|dump|dumps|import|temp-users|remote-hosts [--engine …] [--execute]\n' +
    'Also: db-cluster …  hosting mysql-provision|postgres-provision|redis-provision';

  if (sub === 'help' || h.hasFlag(args, '--help') || h.hasFlag(args, '-h')) {
    if (h.hasFlag(args, '--json')) {
      h.printJson({ ok: true, command: 'db', usage });
    } else {
      process.stderr.write(`${usage}\n`);
    }
    return 0;
  }

  if (sub === 'status' || sub === 'info') {
    const engine = engineFromArgs(h, args, tokens, 2);
    if (!engine) {
      // Overview: SQL engines via probe + full console snapshot per service
      const items: unknown[] = [];
      for (const e of ['mysql', 'mariadb'] as const) {
        try {
          items.push({ ...(await probeDbEngine(ctx.host, e)), engine: e });
        } catch (err) {
          items.push({
            engine: e,
            ok: false,
            notes: [err instanceof Error ? err.message : String(err)],
          });
        }
      }
      for (const e of ['postgres', 'redis'] as const) {
        try {
          const c = await getServiceConsole(ctx.host, e, ctx.db);
          items.push({ ...c, engine: e });
        } catch (err) {
          items.push({
            engine: e,
            ok: false,
            notes: [err instanceof Error ? err.message : String(err)],
          });
        }
      }
      h.printJson({ ok: true, items });
      return 0;
    }
    try {
      if (engine === 'mysql' || engine === 'mariadb') {
        const st = await probeDbEngine(ctx.host, engine);
        h.printJson({ ...st, ok: true, engine });
        return 0;
      }
      const c = await getServiceConsole(ctx.host, engine, ctx.db);
      h.printJson({ ...c, ok: true, engine });
      return 0;
    } catch (e) {
      h.printJson({
        ok: false,
        engine,
        notes: [e instanceof Error ? e.message : String(e)],
      });
      return 1;
    }
  }

  if (sub === 'console' || sub === 'get') {
    const engine = engineFromArgs(h, args, tokens, 2);
    if (!engine) {
      process.stderr.write(
        'Usage: ysk-server db console --engine mysql|mariadb|postgres|redis\n',
      );
      return 2;
    }
    try {
      const consoleDto = await getServiceConsole(ctx.host, engine, ctx.db);
      h.printJson({ ...consoleDto, ok: true, engine });
      return 0;
    } catch (e) {
      h.printJson({
        ok: false,
        notes: [e instanceof Error ? e.message : String(e)],
      });
      return 1;
    }
  }

  if (sub === 'apply' || sub === 'console-apply') {
    const blocked = needExecute(
      ctx,
      h,
      args,
      'Pass --execute (with YSK_EXECUTE=1) to apply DB console settings on the host.',
    );
    if (blocked !== null) return blocked;
    const engine = engineFromArgs(h, args, tokens, 2);
    if (!engine) {
      process.stderr.write(
        'Usage: ysk-server db apply --engine ENGINE --set key=value [--set k2=v2] --execute\n',
      );
      return 2;
    }
    const changes: Record<string, string> = {};
    // --set key=value (repeatable)
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--set' && args[i + 1] && !args[i + 1]!.startsWith('-')) {
        const pair = args[i + 1]!;
        const eq = pair.indexOf('=');
        if (eq > 0) changes[pair.slice(0, eq)] = pair.slice(eq + 1);
      }
    }
    const changesJson = h.getOpt(args, '--changes');
    if (changesJson) {
      try {
        Object.assign(changes, JSON.parse(changesJson) as Record<string, string>);
      } catch {
        process.stderr.write('--changes must be JSON object\n');
        return 2;
      }
    }
    if (Object.keys(changes).length === 0) {
      process.stderr.write('Provide at least one --set key=value or --changes JSON\n');
      return 2;
    }
    const result = await applyConsoleSettings({
      host: ctx.host,
      engine,
      changes,
    });
    if (result.ok && Object.keys(changes).some((k) => /port/i.test(k))) {
      try {
        const exp = await syncServiceExposure({
          host: ctx.host,
          dataDir: ctx.dataDir,
          serviceId: engineToServiceId(engine),
          ports: dbPortBindings(engine, changes),
          reason: 'port-change',
          requireDecision: false,
        });
        if (exp.notes.length) result.notes.push(...exp.notes.slice(0, 4));
      } catch {
        /* non-fatal */
      }
    }
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'lifecycle' || sub === 'start' || sub === 'stop' || sub === 'restart' || sub === 'reload' || sub === 'enable' || sub === 'disable') {
    const action =
      sub === 'lifecycle'
        ? (h.getOpt(args, '--action') ?? tokens[2] ?? 'status')
        : sub;
    if (
      action !== 'start' &&
      action !== 'stop' &&
      action !== 'restart' &&
      action !== 'reload' &&
      action !== 'enable' &&
      action !== 'disable'
    ) {
      process.stderr.write(
        'Usage: ysk-server db lifecycle --engine ENGINE --action start|stop|restart|reload|enable|disable --execute\n',
      );
      return 2;
    }
    const blocked = needExecute(
      ctx,
      h,
      args,
      `Pass --execute (with YSK_EXECUTE=1) to ${action} the database service on the host.`,
    );
    if (blocked !== null) return blocked;
    const engine = engineFromArgs(
      h,
      args,
      tokens,
      sub === 'lifecycle' ? 3 : 2,
    );
    if (!engine) {
      process.stderr.write(
        `Usage: ysk-server db ${sub === 'lifecycle' ? 'lifecycle --action ACTION' : sub} --engine ENGINE --execute\n`,
      );
      return 2;
    }
    const result = await lifecycleService(ctx.host, engine, action);
    if (result.ok && (action === 'start' || action === 'stop' || action === 'restart')) {
      try {
        const decisionRaw = h.getOpt(args, '--exposure-decision') ?? h.getOpt(args, '--decision');
        const exposureDecision =
          decisionRaw === 'keep-private' ||
          decisionRaw === 'public' ||
          decisionRaw === 'restricted'
            ? decisionRaw
            : undefined;
        const allowFrom = h
          .getOpt(args, '--allow-from')
          ?.split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const exp = await syncServiceExposure({
          host: ctx.host,
          dataDir: ctx.dataDir,
          serviceId: engineToServiceId(engine),
          ports: dbPortBindings(engine),
          reason: action === 'stop' ? 'stop' : 'start',
          exposureDecision,
          allowFrom,
          requireDecision: action === 'start' || action === 'restart',
        });
        if (exp.notes.length) result.notes.push(...exp.notes.slice(0, 4));
        if (exp.needsExposureDecision) {
          (result as { needsExposureDecision?: boolean }).needsExposureDecision = true;
        }
      } catch {
        /* non-fatal */
      }
    }
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'install') {
    const blocked = needExecute(
      ctx,
      h,
      args,
      'Pass --execute (with YSK_EXECUTE=1) to install the database engine packages on the host.',
    );
    if (blocked !== null) return blocked;
    const engine = engineFromArgs(h, args, tokens, 2);
    if (!engine) {
      process.stderr.write(
        'Usage: ysk-server db install --engine mysql|mariadb|postgres|redis --execute\n',
      );
      return 2;
    }
    const result = await installServiceEngine(ctx.host, engine, ctx.dataDir, ctx.db);
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'sql-engine' || sub === 'sql') {
    const action = tokens[2] ?? 'preview';
    const targetRaw = h.getOpt(args, '--target') ?? tokens[3];
    const target =
      targetRaw === 'mysql' || targetRaw === 'mariadb' ? targetRaw : null;

    if (action === 'preview' || action === 'switch-preview') {
      if (!target) {
        process.stderr.write(
          'Usage: ysk-server db sql-engine preview --target mysql|mariadb\n',
        );
        return 2;
      }
      const preview = await previewSqlEngineSwitch({
        host: ctx.host,
        target,
        dataDir: ctx.dataDir,
      });
      h.printJson({ ...preview, ok: preview.ok !== false });
      return preview.ok === false ? 1 : 0;
    }

    if (action === 'switch') {
      const blocked = needExecute(
        ctx,
        h,
        args,
        'Pass --execute (with YSK_EXECUTE=1) to switch MySQL↔MariaDB on the host (destructive exclusive).',
      );
      if (blocked !== null) return blocked;
      if (!target) {
        process.stderr.write(
          'Usage: ysk-server db sql-engine switch --target mysql|mariadb --confirm PHRASE --acknowledge-exclusive --execute\n',
        );
        return 2;
      }
      const confirmPhrase = h.getOpt(args, '--confirm') ?? h.getOpt(args, '--confirm-phrase') ?? '';
      if (!confirmPhrase) {
        process.stderr.write('Missing --confirm PHRASE (from preview.confirmPhrase)\n');
        return 2;
      }
      if (!h.hasFlag(args, '--acknowledge-exclusive')) {
        process.stderr.write('Pass --acknowledge-exclusive to confirm exclusive engine switch\n');
        return 2;
      }
      const result = await switchSqlEngine({
        host: ctx.host,
        dataDir: ctx.dataDir,
        target,
        confirmPhrase,
        acknowledgeExclusive: true,
        migrateData: !h.hasFlag(args, '--no-migrate'),
        rootPassword: h.getOpt(args, '--root-password') ?? undefined,
      });
      h.printJson(result);
      return h.exitFromResult(result);
    }

    process.stderr.write(
      'Usage: ysk-server db sql-engine preview|switch --target mysql|mariadb [--execute]\n',
    );
    return 2;
  }

  if (sub === 'databases' || sub === 'list' || sub === 'dbs') {
    const rawEng = h.getOpt(args, '--engine') ?? h.getOpt(args, '--id') ?? tokens[2];
    const engine = rawEng ? parseSqlEngine(rawEng) : 'mariadb';
    if (!engine) {
      process.stderr.write(
        'Usage: ysk-server db databases --engine mysql|mariadb|postgres [--limit N]\n',
      );
      return 2;
    }
    if (engine === 'postgres') {
      const pg = await listPostgresLines(
        ctx,
        "SELECT datname FROM pg_database WHERE datistemplate = false AND datname <> 'postgres' ORDER BY datname;",
      );
      const managed = listResources(ctx.db, 'postgres_databases');
      const limited = applyLimit(pg.lines, args);
      h.printJson({
        ok: true,
        engine: 'postgres',
        host: limited.items,
        managed: managed.map((r) => ({
          id: r.id,
          name: r.name,
          engine: 'postgres',
        })),
        meta: limited.meta,
        ...(pg.notes.length ? { notes: pg.notes } : {}),
      });
      return 0;
    }
    const hostNames = await listUserDatabaseNames(ctx.host, engine);
    const managed = listResources(ctx.db, 'mysql_databases').filter((r) => {
      const e = String((r as { engine?: string }).engine ?? '');
      return !e || e === engine || e === 'mysql' || e === 'mariadb';
    });
    const limited = applyLimit(hostNames, args);
    h.printJson({
      ok: true,
      engine,
      host: limited.items,
      managed: managed.map((r) => ({
        id: r.id,
        name: r.name,
        engine: (r as { engine?: string }).engine,
      })),
      meta: limited.meta,
    });
    return 0;
  }

  if (sub === 'users' || sub === 'accounts') {
    const rawEng = h.getOpt(args, '--engine') ?? h.getOpt(args, '--id') ?? tokens[2];
    const engine = rawEng ? parseSqlEngine(rawEng) : 'mariadb';
    if (!engine) {
      process.stderr.write(
        'Usage: ysk-server db users --engine mysql|mariadb|postgres [--limit N]\n',
      );
      return 2;
    }
    if (engine === 'postgres') {
      const pg = await listPostgresLines(
        ctx,
        'SELECT rolname FROM pg_roles WHERE rolcanlogin = true ORDER BY rolname;',
      );
      const hostUsers = pg.lines.map((user) => ({ user, host: 'local' }));
      const managed = listResources(ctx.db, 'postgres_users');
      const limited = applyLimit(hostUsers, args);
      h.printJson({
        ok: true,
        engine: 'postgres',
        host: limited.items,
        managed: managed.map((r) => ({
          id: r.id,
          name: r.name,
          engine: 'postgres',
        })),
        meta: limited.meta,
        ...(pg.notes.length ? { notes: pg.notes } : {}),
      });
      return 0;
    }
    const hostUsers = await listSqlUserAccounts(ctx.host, engine);
    const limited = applyLimit(hostUsers, args);
    h.printJson({
      ok: true,
      engine,
      host: limited.items,
      meta: limited.meta,
    });
    return 0;
  }

  if (sub === 'dumps') {
    const rawEng = h.getOpt(args, '--engine') ?? tokens[2];
    const engine = rawEng ? parseSqlEngine(rawEng) : undefined;
    if (rawEng && !engine) {
      process.stderr.write(
        'Usage: ysk-server db dumps [--engine mysql|mariadb|postgres] [--limit N]\n',
      );
      return 2;
    }
    const items = listSqlDumps(ctx.dataDir, engine ?? undefined);
    const limited = applyLimit(items, args);
    h.printJson({ ok: true, items: limited.items, meta: limited.meta });
    return 0;
  }

  if (sub === 'dump') {
    const rawEng = h.getOpt(args, '--engine');
    const engine = rawEng ? parseSqlEngine(rawEng) : 'mysql';
    const dbName = (
      h.getOpt(args, '--db') ??
      h.getOpt(args, '--database') ??
      h.getOpt(args, '--name') ??
      tokens[2] ??
      ''
    ).trim();
    if (!engine || !dbName) {
      process.stderr.write(
        'Usage: ysk-server db dump --engine mysql|mariadb|postgres --db NAME [--user U] [--password P] [--out FILE] --execute\n',
      );
      return 2;
    }
    const blocked = needExecute(
      ctx,
      h,
      args,
      'Pass --execute (with YSK_EXECUTE=1) to dump a SQL database on the host.',
    );
    if (blocked !== null) return blocked;
    const result = await dumpSqlDatabase({
      host: ctx.host,
      dataDir: ctx.dataDir,
      engine,
      dbName,
      username: h.getOpt(args, '--user') ?? h.getOpt(args, '--username'),
      password: h.getOpt(args, '--password'),
      outputPath: h.getOpt(args, '--out') ?? h.getOpt(args, '--file'),
    });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'import') {
    const rawEng = h.getOpt(args, '--engine');
    const engine = rawEng ? parseSqlEngine(rawEng) : 'mysql';
    const dbName = (
      h.getOpt(args, '--db') ??
      h.getOpt(args, '--database') ??
      tokens[2] ??
      ''
    ).trim();
    let sqlPath = (
      h.getOpt(args, '--file') ??
      h.getOpt(args, '--path') ??
      tokens[3] ??
      ''
    ).trim();
    const dumpName = h.getOpt(args, '--name');
    if (!sqlPath && dumpName && engine) {
      const found = listSqlDumps(ctx.dataDir, engine).find((d) => d.name === dumpName);
      sqlPath = found?.path ?? '';
    }
    if (!engine || !dbName || !sqlPath) {
      process.stderr.write(
        'Usage: ysk-server db import --engine mysql|mariadb|postgres --db NAME --file SQL_PATH [--user U] [--password P] --execute\n',
      );
      return 2;
    }
    const blocked = needExecute(
      ctx,
      h,
      args,
      'Pass --execute (with YSK_EXECUTE=1) to import a SQL file into a database on the host.',
    );
    if (blocked !== null) return blocked;
    const result = await importSqlDatabase({
      host: ctx.host,
      engine,
      dbName,
      sqlPath,
      username: h.getOpt(args, '--user') ?? h.getOpt(args, '--username'),
      password: h.getOpt(args, '--password'),
    });
    h.printJson(result);
    return h.exitFromResult(result);
  }

  if (sub === 'temp-users' || sub === 'temp-user') {
    const action = tokens[2] ?? 'list';
    if (action === 'list' || action === 'ls') {
      const items = listTempDbUsers(ctx.db);
      const limited = applyLimit(items, args);
      h.printJson({ ok: true, items: limited.items, meta: limited.meta });
      return 0;
    }
    if (action === 'create' || action === 'add') {
      const rawEng = h.getOpt(args, '--engine');
      const engine = rawEng ? parseSqlEngine(rawEng) : 'mysql';
      const database = (
        h.getOpt(args, '--db') ??
        h.getOpt(args, '--database') ??
        tokens[3] ??
        ''
      ).trim();
      if (!engine || !database) {
        process.stderr.write(
          'Usage: ysk-server db temp-users create --db NAME [--engine mysql|mariadb|postgres] [--user U] [--ttl-hours N] [--execute]\n',
        );
        return 2;
      }
      if (h.wantsHostExecute(args) && !ctx.host.executeEnabled()) {
        const blocked = needExecute(
          ctx,
          h,
          args,
          'Set YSK_EXECUTE=1 with --execute to provision temporary DB user on the host.',
        );
        if (blocked !== null) return blocked;
      }
      const ttlRaw = h.getOpt(args, '--ttl-hours') ?? h.getOpt(args, '--hours');
      try {
        const r = await createTempReadonlyUser({
          db: ctx.db,
          host: ctx.host,
          engine,
          database,
          username: h.getOpt(args, '--user') ?? h.getOpt(args, '--username'),
          ttlHours: ttlRaw != null ? Number(ttlRaw) : undefined,
          actor: 'cli',
          apply: h.wantsHostExecute(args) && ctx.host.executeEnabled(),
        });
        h.printJson(r);
        return h.exitFromResult(r);
      } catch (e) {
        h.printJson({
          ok: false,
          notes: [e instanceof Error ? e.message : String(e)],
        });
        return 2;
      }
    }
    if (action === 'revoke' || action === 'delete' || action === 'rm') {
      const id = (h.getOpt(args, '--id') ?? tokens[3] ?? '').trim();
      if (!id) {
        process.stderr.write('Usage: ysk-server db temp-users revoke --id ID\n');
        return 2;
      }
      const r = revokeTempDbUser(ctx.db, id);
      h.printJson(r);
      return r.ok ? 0 : 4;
    }
    process.stderr.write(
      'Usage: ysk-server db temp-users list|create|revoke [--db NAME] [--id ID]\n',
    );
    return 2;
  }

  if (sub === 'remote-hosts' || sub === 'remote-host') {
    const action = tokens[2] ?? 'list';
    if (action === 'list' || action === 'ls') {
      const items = listRemoteDbHosts(ctx.db);
      const limited = applyLimit(items, args);
      h.printJson({ ok: true, items: limited.items, meta: limited.meta });
      return 0;
    }
    if (action === 'add' || action === 'create' || action === 'set' || action === 'upsert') {
      const rawEng = h.getOpt(args, '--engine');
      const engine = rawEng ? parseSqlEngine(rawEng) : 'mysql';
      const host = (h.getOpt(args, '--host') ?? tokens[3] ?? '').trim();
      if (!engine || !host) {
        process.stderr.write(
          'Usage: ysk-server db remote-hosts add --host HOST [--engine mysql|mariadb|postgres] [--port N] [--label L] [--user U] [--password P]\n',
        );
        return 2;
      }
      const portRaw = h.getOpt(args, '--port');
      const row = upsertRemoteDbHost(ctx.db, {
        id: h.getOpt(args, '--id'),
        engine,
        label: h.getOpt(args, '--label') ?? h.getOpt(args, '--name') ?? host,
        host,
        port: portRaw != null ? Number(portRaw) : undefined,
        username: h.getOpt(args, '--user') ?? h.getOpt(args, '--username'),
        password: h.getOpt(args, '--password'),
      });
      h.printJson({ ok: true, host: row });
      return 0;
    }
    if (action === 'delete' || action === 'rm' || action === 'remove') {
      const id = (h.getOpt(args, '--id') ?? tokens[3] ?? '').trim();
      if (!id) {
        process.stderr.write('Usage: ysk-server db remote-hosts delete --id ID\n');
        return 2;
      }
      const ok = deleteRemoteDbHost(ctx.db, id);
      h.printJson({ ok, id });
      return ok ? 0 : 4;
    }
    process.stderr.write(
      'Usage: ysk-server db remote-hosts list|add|delete [--host HOST] [--id ID]\n',
    );
    return 2;
  }

  process.stderr.write(`${usage}\n`);
  return 2;
}
