/**
 * CLI: ssl panel-tls — panel control-plane HTTPS (System → Panel TLS).
 *
 *   ssl panel-tls status|enable|disable|issue
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  getPanelTlsStatus,
  enablePanelTls,
  disablePanelTls,
  issueAndEnablePanelTls,
  tryRestartPanelService,
  probeListenHosts,
  isBootstrapPanelCert,
  parseConfig,
  type YskConfig,
} from 'ysk-server-core';
import { tl } from 'ysk-server-shared';
import { cliPositionals } from '../cli-argv.js';
import type { AppContext } from '../app-context.js';
import type { CliHelpers } from './cmd-vpn.js';

export async function runPanelTlsCommand(
  ctx: AppContext,
  args: string[],
  h: CliHelpers,
): Promise<number> {
  const tokens = cliPositionals(args);
  // tokens: ssl panel-tls <action>  OR panel-tls <action>
  let action = 'status';
  const pti = tokens.indexOf('panel-tls');
  if (pti >= 0) action = tokens[pti + 1] ?? 'status';
  else if (tokens[0] === 'panel-tls') action = tokens[1] ?? 'status';

  const usage =
    'Usage: ysk-server ssl panel-tls status|enable|disable|issue [--domain …] [--cert PATH] [--key PATH] [--email …] [--execute]';
  if (action === 'help' || h.hasFlag(args, '--help') || h.hasFlag(args, '-h')) {
    if (h.hasFlag(args, '--json')) {
      h.printJson({ ok: true, command: 'ssl panel-tls', usage });
    } else {
      process.stderr.write(`${usage}\n`);
    }
    return 0;
  }

  const inferredConfigPath = join(ctx.dataDir, 'config.json');
  const configPath =
    ctx.configPath ?? (existsSync(inferredConfigPath) ? inferredConfigPath : undefined);
  let config: YskConfig | undefined = ctx.config;
  if (!config && configPath && existsSync(configPath)) {
    try {
      config = parseConfig(JSON.parse(readFileSync(configPath, 'utf8')));
    } catch {
      config = undefined;
    }
  }

  if (action === 'status' || action === 'get' || action === 'info') {
    const port = config?.listenPort ?? 9287;
    let listenHostsActual: string[] = [];
    try {
      listenHostsActual = await probeListenHosts(ctx.host, port);
    } catch {
      listenHostsActual = [];
    }
    const st = getPanelTlsStatus({
      config,
      servingHttps: false,
      listenHostsActual,
    });
    const notes = [
      ...st.notes,
      tl('system.panelTls.cliNoSocket'),
    ];
    if (isBootstrapPanelCert(st.certPath)) {
      notes.push(tl('system.panelTls.bootstrapCert'));
    }
    h.printJson({
      ...st,
      ok: true,
      listenHostsActual,
      configPath: configPath ?? null,
      notes,
    });
    return 0;
  }

  if (action === 'enable') {
    if (!configPath) {
      h.printJson({ ok: false, notes: ['No config path — set --config or data-dir with config.json'] });
      return 2;
    }
    const domain =
      h.getOpt(args, '--domain')?.trim() || config?.panelDomain || '';
    const r = enablePanelTls({
      configPath,
      dataDir: ctx.dataDir,
      domain,
      certPath: h.getOpt(args, '--cert'),
      keyPath: h.getOpt(args, '--key'),
      enabled: true,
    });
    const notes = [...r.notes];
    if (r.ok && !h.hasFlag(args, '--no-restart')) {
      if (h.wantsHostExecute(args) && ctx.host.executeEnabled()) {
        const rs = await tryRestartPanelService(ctx.host);
        notes.push(...rs.notes);
      } else {
        notes.push('Pass --execute (with YSK_EXECUTE=1) to restart panel service after enable.');
      }
    }
    h.printJson({ ...r, notes, ok: r.ok });
    return r.ok ? 0 : 1;
  }

  if (action === 'disable') {
    if (!configPath) {
      h.printJson({ ok: false, notes: ['No config path'] });
      return 2;
    }
    const r = disablePanelTls({ configPath });
    const notes = [...r.notes];
    if (r.ok && !h.hasFlag(args, '--no-restart') && h.wantsHostExecute(args) && ctx.host.executeEnabled()) {
      const rs = await tryRestartPanelService(ctx.host);
      notes.push(...rs.notes);
    }
    h.printJson({ ...r, notes, ok: r.ok });
    return r.ok ? 0 : 1;
  }

  if (action === 'issue') {
    if (!configPath) {
      h.printJson({ ok: false, notes: ['No config path'] });
      return 2;
    }
    if (!h.wantsHostExecute(args) || !ctx.host.executeEnabled()) {
      h.printJson({
        ok: false,
        blocked: true,
        dryRun: true,
        requiresExecute: true,
        notes: [
          'Pass --execute (and YSK_EXECUTE=1) to issue ACME cert and enable panel TLS on the host.',
        ],
      });
      return 3;
    }
    const domain =
      h.getOpt(args, '--domain')?.trim() || config?.panelDomain || '';
    if (!domain) {
      process.stderr.write(
        'Usage: ysk-server ssl panel-tls issue --domain example.com [--email …] --execute\n',
      );
      return 2;
    }
    const email =
      h.getOpt(args, '--email')?.trim() ||
      `admin@${domain.replace(/^\*\./, '')}` ||
      'admin@localhost';
    const r = await issueAndEnablePanelTls({
      configPath,
      dataDir: ctx.dataDir,
      db: ctx.db,
      host: ctx.host,
      domain,
      email,
      actor: 'cli',
    });
    const notes = [...r.notes];
    if (r.ok && !h.hasFlag(args, '--no-restart')) {
      const rs = await tryRestartPanelService(ctx.host);
      notes.push(...rs.notes);
    }
    h.printJson({ ...r, notes, ok: r.ok });
    return h.exitFromResult(r);
  }

  process.stderr.write(
    'Usage: ysk-server ssl panel-tls status|enable|disable|issue [--domain …] [--execute]\n',
  );
  return 2;
}
