/**
 * SMTP relay configuration for when Port 25 is blocked (Spec §5.4 C).
 */

import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCodes, YskError, tl} from 'ysk-server-shared';
import type { HostExecutor } from '../host/executor.js';
import type { YskDatabase } from '../db/database.js';

export interface SmtpRelayConfig {
  host: string;
  port: number;
  username?: string;
  /** Never store raw password in plain logs; optional sasl password file path */
  password?: string;
  security: 'none' | 'starttls' | 'tls';
  domain?: string;
}

export interface SmtpRelayApplyResult {
  ok: boolean;
  written: string[];
  notes: string[];
  requiresExecute: boolean;
  requiresRoot: boolean;
  appliedToSystem: boolean;
  config: Omit<SmtpRelayConfig, 'password'> & { passwordSet: boolean };
  commandResults: Array<{ argv: string[]; exitCode: number; stderr: string }>;
}

/**
 * Write Postfix relay maps under dataDir/email/relay/.
 * Optionally copy to /etc/postfix when EXECUTE+root.
 */
function stripRelayCtl(raw: string | undefined): string {
  return String(raw ?? '').replace(/[\r\n\0]+/g, '').trim();
}

export async function applySmtpRelay(input: {
  dataDir: string;
  host: HostExecutor;
  relay: SmtpRelayConfig;
  /** Attempt system install of relay snippets */
  applySystem?: boolean;
  db?: YskDatabase;
  actor?: string;
}): Promise<SmtpRelayApplyResult> {
  const r = input.relay;
  const cleanHost = stripRelayCtl(r.host);
  if (!cleanHost) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n1393'), { httpStatus: 400 });
  }
  if (!Number.isInteger(r.port) || r.port < 1 || r.port > 65535) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n0501'), { httpStatus: 400 });
  }
  const cleanDomain = r.domain !== undefined ? stripRelayCtl(r.domain) || undefined : undefined;
  const cleanUsername = r.username !== undefined ? stripRelayCtl(r.username) : undefined;
  const dir = join(input.dataDir, 'email', 'relay');
  mkdirSync(dir, { recursive: true });

  const security = r.security ?? 'starttls';
  const tlsLevel =
    security === 'tls' ? 'encrypt' : security === 'starttls' ? 'may' : 'none';
  const mainSnippet = [
    '# YSK Server — SMTP relay snippet (apply via postconf -e)',
    `relayhost = [${cleanHost}]:${r.port}`,
    'smtp_sasl_auth_enable = yes',
    'smtp_sasl_password_maps = hash:/etc/postfix/sasl_passwd',
    'smtp_sasl_security_options = noanonymous',
    `smtp_tls_security_level = ${tlsLevel}`,
    'smtp_tls_CAfile = /etc/ssl/certs/ca-certificates.crt',
    '',
  ].join('\n');

  const user = cleanUsername ?? '';
  const pass = r.password !== undefined ? String(r.password).replace(/[\r\n\0]+/g, '') : 'CHANGE_ME';
  const saslLine = `[${cleanHost}]:${r.port} ${user}:${pass}\n`;

  const snippetPath = join(dir, 'relay-main.cf.snippet');
  const saslPath = join(dir, 'sasl_passwd');
  const readme = join(dir, 'README.txt');
  writeFileSync(snippetPath, mainSnippet, 'utf8');
  writeFileSync(saslPath, saslLine, { mode: 0o600 });
  writeFileSync(
    readme,
    [
      'SMTP relay for blocked Port 25',
      `Host: ${cleanHost}:${r.port}`,
      '1. Apply relay settings to /etc/postfix/main.cf via postconf -e',
      '2. Install sasl_passwd → postmap hash:/etc/postfix/sasl_passwd',
      '3. systemctl reload postfix',
      'Credentials file mode should be 600.',
      '',
    ].join('\n'),
    'utf8',
  );

  const notes = [
    `Wrote relay snippets under ${dir}`,
    r.password ? 'Password written to managed sasl_passwd (restrict access)' : 'Password placeholder CHANGE_ME',
  ];
  const written = [snippetPath, saslPath, readme];
  const commandResults: SmtpRelayApplyResult['commandResults'] = [];
  let appliedToSystem = false;

  const want = Boolean(input.applySystem);
  const can = want && input.host.executeEnabled() && input.host.isRoot();
  if (want && !can) {
    notes.push(tl('notes.auto.n1161'));
  }
  if (can) {
    const steps: string[][] = [
      ['cp', saslPath, '/etc/postfix/sasl_passwd'],
      ['chmod', '600', '/etc/postfix/sasl_passwd'],
      ['postmap', 'hash:/etc/postfix/sasl_passwd'],
      [
        'bash',
        '-c',
        "if [ -f /etc/postfix/main.cf ]; then sed -i '/^include \\/etc\\/postfix\\/ysk-relay\\.cf/d' /etc/postfix/main.cf 2>/dev/null || true; fi",
      ],
      ['postconf', '-e', `relayhost = [${cleanHost}]:${r.port}`],
      ['postconf', '-e', 'smtp_sasl_auth_enable = yes'],
      ['postconf', '-e', 'smtp_sasl_password_maps = hash:/etc/postfix/sasl_passwd'],
      ['postconf', '-e', 'smtp_sasl_security_options = noanonymous'],
      ['postconf', '-e', `smtp_tls_security_level = ${tlsLevel}`],
      ['postconf', '-e', 'smtp_tls_CAfile = /etc/ssl/certs/ca-certificates.crt'],
      ['systemctl', 'reload', 'postfix'],
    ];
    for (const argv of steps) {
      const res = await input.host.runCommand(argv, { timeoutMs: 30_000 });
      commandResults.push({ argv, exitCode: res.exitCode, stderr: res.stderr });
    }
    appliedToSystem = commandResults.every((c) => c.exitCode === 0);
    notes.push(appliedToSystem ? tl('notes.auto.n0755') : tl('notes.auto.n1496'));
  }

  const publicConfig = {
    host: cleanHost,
    port: r.port,
    username: cleanUsername,
    security,
    domain: cleanDomain,
    passwordSet: Boolean(r.password),
  };

  if (input.db) {
    input.db.snapshot.settings['email.smtp_relay'] = JSON.stringify({
      ...publicConfig,
      updated_at: new Date().toISOString(),
      actor: input.actor,
      paths: written,
    });
    input.db.persist();
  }

  return {
    ok: want ? can && appliedToSystem : true,
    written,
    notes,
    requiresExecute: !input.host.executeEnabled(),
    requiresRoot: !input.host.isRoot(),
    appliedToSystem,
    config: publicConfig,
    commandResults,
  };
}

export function loadSmtpRelaySettings(dataDir: string): Record<string, unknown> | null {
  const p = join(dataDir, 'email', 'relay', 'relay-main.cf.snippet');
  if (!existsSync(p)) return null;
  return {
    snippetPath: p,
    snippetPreview: readFileSync(p, 'utf8').slice(0, 400),
  };
}
