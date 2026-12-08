/**
 * Nginx reverse proxy + Let’s Encrypt SSL config generation.
 */

import type { NginxProxyConfig, SslCertPlan } from 'ysk-server-shared';
import { ErrorCodes, YskError, tl } from 'ysk-server-shared';
import {
  renderNginxRealIpBlock,
  type RealIpHostConfig,
  type RealIpProviderId,
} from './real-ip/index.js';

/** Options for multi-CDN real client IP (see hosting/real-ip). */
export type NginxRealIpOpts = {
  /** @deprecated use realIpProvider; true → cloudflare when host default is none */
  cloudflareRealIp?: boolean;
  realIpProvider?: RealIpProviderId | 'inherit';
  realIpHost?: RealIpHostConfig;
};

function realIpSnippet(opts: NginxRealIpOpts): string {
  return renderNginxRealIpBlock({
    provider: opts.realIpProvider,
    host: opts.realIpHost,
    cloudflareRealIp: opts.cloudflareRealIp,
  });
}

function stripNginxCtl(raw: string): string {
  return String(raw ?? '').replace(/[\r\n\0]+/g, '').trim();
}

function stripNginxToken(raw: string): string {
  return stripNginxCtl(raw).replace(/[;{}]/g, '');
}

/** One nginx server_name token (hostname, wildcard, or `_`). */
export function sanitizeNginxServerNameToken(raw: string): string | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s || s.length > 253) return null;
  if (/[;{}$'"\\]/.test(s)) return null;
  if (s === '_' || s === 'localhost') return s;
  const body = s.startsWith('*.') ? s.slice(2) : s;
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(body)) return s;
  // Require a dot so directive words (return, include, …) cannot be tokens
  if (!body.includes('.')) return null;
  if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(body)) {
    return s;
  }
  return null;
}

export function sanitizeNginxServerNameList(raw: string): string {
  const kept = String(raw ?? '')
    .split(/\s+/)
    .map(sanitizeNginxServerNameToken)
    .filter((x): x is string => Boolean(x));
  return [...new Set(kept)].join(' ') || 'localhost';
}

/** Build space-separated server_name from primary + aliases. */
export function buildServerNameList(primary?: string, aliases?: string[]): string {
  const names = [primary, ...(aliases ?? [])]
    .map((s) => sanitizeNginxServerNameToken((s ?? '').trim().toLowerCase()))
    .filter((x): x is string => Boolean(x));
  const uniq = [...new Set(names)];
  return uniq.join(' ') || 'localhost';
}

function sslLines(opts: {
  ssl?: boolean;
  sslCertificate?: string;
  sslCertificateKey?: string;
  serverName: string;
  hsts?: boolean;
}): string {
  if (!opts.ssl) return '';
  const primary = opts.serverName.split(/\s+/)[0] || 'localhost';
  const cert = stripNginxToken(
    opts.sslCertificate ?? `/etc/letsencrypt/live/${primary}/fullchain.pem`,
  );
  const key = stripNginxToken(
    opts.sslCertificateKey ?? `/etc/letsencrypt/live/${primary}/privkey.pem`,
  );
  const hsts = opts.hsts
    ? '\n  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;'
    : '';
  return `
  ssl_certificate ${cert};
  ssl_certificate_key ${key};
  ssl_protocols TLSv1.2 TLSv1.3;${hsts}
`.trim();
}

/** listen directives with optional bind IP (dual-stack when unbound). */
export function nginxListenLines(opts: {
  ssl?: boolean;
  bindIp?: string;
  /** When true (and ssl=true), emit only :443 listeners (IPv4 + IPv6 when unbound). */
  sslOnly?: boolean;
}): string {
  const ip = stripNginxToken(opts.bindIp ?? '');
  if (ip) {
    // IPv6 literal needs brackets: [2001:db8::1]:80
    const isV6 = ip.includes(':') && !ip.startsWith('[');
    const host = isV6 ? `[${ip}]` : ip;
    const prefix = `${host}:`;
    if (opts.ssl) {
      return opts.sslOnly
        ? `listen ${prefix}443 ssl http2;`
        : `listen ${prefix}443 ssl http2;\n  listen ${prefix}80;`;
    }
    return `listen ${prefix}80;`;
  }
  // Dual-stack public listeners (IPv4 + IPv6)
  if (opts.ssl) {
    if (opts.sslOnly) {
      return ['listen 443 ssl http2;', 'listen [::]:443 ssl http2;'].join('\n  ');
    }
    return [
      'listen 443 ssl http2;',
      'listen [::]:443 ssl http2;',
      'listen 80;',
      'listen [::]:80;',
    ].join('\n  ');
  }
  return 'listen 80;\n  listen [::]:80;';
}

function httpRedirectBlock(serverName: string, bindIp?: string): string {
  const listen = nginxListenLines({ ssl: false, bindIp });
  const name = sanitizeNginxServerNameList(serverName);
  return `server {
  ${listen}
  server_name ${name};
  return 301 https://$host$request_uri;
}
`;
}

/**
 * Render an Nginx server block for reverse proxy.
 */
export function requireNginxServerName(raw: string): string {
  const kept = String(raw ?? '')
    .split(/\s+/)
    .map(sanitizeNginxServerNameToken)
    .filter((x): x is string => Boolean(x));
  const name = [...new Set(kept)].join(' ');
  if (!name) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n1388'), {
      httpStatus: 400,
    });
  }
  return name;
}

export function renderNginxProxy(config: NginxProxyConfig): string {
  const upstream = stripNginxToken(config.upstream ?? '');
  config = { ...config, upstream, serverName: requireNginxServerName(config.serverName) };
  if (!config.upstream) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n1388'), {
      httpStatus: 400,
    });
  }
  const realIp = realIpSnippet({
    cloudflareRealIp: config.cloudflareRealIp,
    realIpProvider: (config as NginxProxyConfig & NginxRealIpOpts).realIpProvider,
    realIpHost: (config as NginxProxyConfig & NginxRealIpOpts).realIpHost,
  });
  const force = Boolean(config.ssl && config.forceHttps);
  const sslBlock = sslLines({
    ssl: config.ssl,
    sslCertificate: config.sslCertificate,
    sslCertificateKey: config.sslCertificateKey,
    serverName: config.serverName,
    hsts: config.hsts,
  });
  const bindIp = config.bindIp;

  const auth = authBasicBlock(config);

  if (config.siteRedirectUrl?.trim()) {
    return siteRedirectOnly({
      serverName: config.serverName,
      siteRedirectUrl: config.siteRedirectUrl.trim(),
      ssl: config.ssl,
      sslCertificate: config.sslCertificate,
      sslCertificateKey: config.sslCertificateKey,
      hsts: config.hsts,
      bindIp,
    });
  }

  if (force) {
    const sslListen = nginxListenLines({ ssl: true, sslOnly: true, bindIp });
    return `${httpRedirectBlock(config.serverName, bindIp)}server {
  ${sslListen}
  server_name ${config.serverName};
  ${sslBlock}
  ${realIp}
  ${auth}

  location / {
    proxy_pass ${config.upstream};
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
`;
  }

  const listen = nginxListenLines({ ssl: config.ssl, bindIp });
  return `server {
  ${listen}
  server_name ${config.serverName};
  ${sslBlock}
  ${realIp}
  ${auth}

  location / {
    proxy_pass ${config.upstream};
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
`;
}

/**
 * Render Nginx server block for pure static site (root + try_files).
 */
function authBasicBlock(opts: {
  authBasicUserFile?: string;
  authBasicRealm?: string;
}): string {
  const userFile = stripNginxToken(opts.authBasicUserFile ?? '');
  if (!userFile) return '';
  const realm = stripNginxCtl(opts.authBasicRealm ?? 'Restricted').replace(/["\\]/g, '');
  return `
  auth_basic "${realm || 'Restricted'}";
  auth_basic_user_file ${userFile};
`;
}

function siteRedirectOnly(opts: {
  serverName: string;
  siteRedirectUrl: string;
  ssl?: boolean;
  sslCertificate?: string;
  sslCertificateKey?: string;
  hsts?: boolean;
  bindIp?: string;
}): string {
  const serverName = sanitizeNginxServerNameList(opts.serverName);
  const target = stripNginxToken(opts.siteRedirectUrl).replace(/["\s]/g, '');
  const listen = nginxListenLines({ ssl: opts.ssl, bindIp: opts.bindIp });
  const sslBlock = sslLines({
    ssl: opts.ssl,
    sslCertificate: opts.sslCertificate,
    sslCertificateKey: opts.sslCertificateKey,
    serverName,
    hsts: opts.hsts,
  });
  return `server {
  ${listen}
  server_name ${serverName};
  ${sslBlock}
  return 301 ${target}$request_uri;
}
`;
}

export function renderNginxStatic(
  opts: {
    serverName: string;
    docRoot: string;
    ssl?: boolean;
    cloudflareRealIp?: boolean;
    sslCertificate?: string;
    sslCertificateKey?: string;
    forceHttps?: boolean;
    hsts?: boolean;
    siteRedirectUrl?: string;
    authBasicUserFile?: string;
    authBasicRealm?: string;
    bindIp?: string;
    /** Static asset cache max-age (default 7d) */
    staticCache?: boolean;
  } & NginxRealIpOpts,
): string {
  const docRoot = stripNginxToken(opts.docRoot ?? '');
  opts = { ...opts, docRoot, serverName: sanitizeNginxServerNameList(opts.serverName) };
  if (!opts.serverName || !opts.docRoot) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n1389'), {
      httpStatus: 400,
    });
  }
  if (opts.siteRedirectUrl?.trim()) {
    return siteRedirectOnly({
      serverName: opts.serverName,
      siteRedirectUrl: opts.siteRedirectUrl.trim(),
      ssl: opts.ssl,
      sslCertificate: opts.sslCertificate,
      sslCertificateKey: opts.sslCertificateKey,
      hsts: opts.hsts,
      bindIp: opts.bindIp,
    });
  }
  const realIp = realIpSnippet(opts);
  const force = Boolean(opts.ssl && opts.forceHttps);
  const sslBlock = sslLines({
    ssl: opts.ssl,
    sslCertificate: opts.sslCertificate,
    sslCertificateKey: opts.sslCertificateKey,
    serverName: opts.serverName,
    hsts: opts.hsts,
  });
  const auth = authBasicBlock(opts);
  const assetCache = opts.staticCache !== false;

  const body = (listen: string) => `server {
  ${listen}
  server_name ${opts.serverName};
  root ${opts.docRoot};
  index index.html index.htm;
  ${sslBlock}
  ${realIp}
  ${auth}

  location / {
    try_files $uri $uri/ /index.html;
  }

  location ~ /\\. {
    deny all;
  }

  location ~* \\.(css|js|jpg|jpeg|png|gif|ico|svg|woff2?)$ {
    ${assetCache ? 'expires 7d;\n    add_header Cache-Control "public";' : 'expires off;'}
    try_files $uri =404;
  }
}
`;

  if (force) {
    const sslListen = nginxListenLines({ ssl: true, sslOnly: true, bindIp: opts.bindIp });
    return `${httpRedirectBlock(opts.serverName, opts.bindIp)}${body(sslListen)}`;
  }
  const listen = nginxListenLines({ ssl: opts.ssl, bindIp: opts.bindIp });
  return body(listen);
}

/**
 * Render Nginx server block for PHP projects.
 * Supports two topologies:
 *  1. Direct FastCGI (`directFastcgi: true`, or when `fpmSocket` + `docRoot` are provided without `apacheUpstream`):
 *     Internet → Nginx (`fastcgi_pass unix:<fpmSocket>;` + `SCRIPT_FILENAME $document_root$fastcgi_script_name`)
 *  2. Apache `.htaccess` mode (`apacheUpstream` set and `directFastcgi !== true`):
 *     Internet → Nginx → Apache backend (`127.0.0.1:8080`) → PHP-FPM
 */
export function renderNginxPhpFpm(
  opts: {
    serverName: string;
    docRoot?: string;
    fpmSocket?: string;
    /** e.g. http://127.0.0.1:8080 — when set (without directFastcgi:true), Nginx proxies to Apache */
    apacheUpstream?: string;
    /** Force direct Nginx → PHP-FPM Unix socket FastCGI mode */
    directFastcgi?: boolean;
    ssl?: boolean;
    cloudflareRealIp?: boolean;
    sslCertificate?: string;
    sslCertificateKey?: string;
    forceHttps?: boolean;
    hsts?: boolean;
    siteRedirectUrl?: string;
    authBasicUserFile?: string;
    authBasicRealm?: string;
    bindIp?: string;
  } & NginxRealIpOpts,
): string {
  if (!opts.serverName) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n1390'), {
      httpStatus: 400,
    });
  }
  const fpmSocket = stripNginxToken(opts.fpmSocket ?? '');
  const docRoot = stripNginxToken(opts.docRoot ?? '');
  const explicitApache = stripNginxToken(opts.apacheUpstream ?? '');
  const useDirectFastcgi = Boolean(opts.directFastcgi === true && fpmSocket && docRoot);

  if (useDirectFastcgi && fpmSocket && docRoot) {
    const serverName = requireNginxServerName(opts.serverName);
    if (opts.siteRedirectUrl?.trim()) {
      return siteRedirectOnly({
        serverName,
        siteRedirectUrl: opts.siteRedirectUrl.trim(),
        ssl: opts.ssl,
        sslCertificate: opts.sslCertificate,
        sslCertificateKey: opts.sslCertificateKey,
        hsts: opts.hsts,
        bindIp: opts.bindIp,
      });
    }
    const realIp = realIpSnippet(opts);
    const force = Boolean(opts.ssl && opts.forceHttps);
    const sslBlock = sslLines({
      ssl: opts.ssl,
      sslCertificate: opts.sslCertificate,
      sslCertificateKey: opts.sslCertificateKey,
      serverName,
      hsts: opts.hsts,
    });
    const auth = authBasicBlock(opts);
    const sockTarget = fpmSocket.startsWith('unix:') ? fpmSocket : `unix:${fpmSocket}`;
    const body = (listen: string) => `server {
  ${listen}
  server_name ${serverName};
  root ${docRoot};
  index index.php index.html index.htm;
  ${sslBlock}
  ${realIp}
  ${auth}

  location / {
    try_files $uri $uri/ /index.php?$query_string;
  }

  location ~ \\.php$ {
    try_files $uri =404;
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    fastcgi_param HTTPS $https if_not_empty;
    fastcgi_pass ${sockTarget};
  }

  location ~ /\\.(?!well-known) {
    deny all;
  }
}
`;
    if (force) {
      const sslListen = nginxListenLines({ ssl: true, sslOnly: true, bindIp: opts.bindIp });
      return `${httpRedirectBlock(serverName, opts.bindIp)}${body(sslListen)}`;
    }
    const listen = nginxListenLines({ ssl: opts.ssl, bindIp: opts.bindIp });
    return body(listen);
  }

  const upstream =
    explicitApache ||
    // lazy import-free default matching runtime.apacheBackendUpstream()
    `http://${process.env.YSK_APACHE_BACKEND_BIND || '127.0.0.1'}:${process.env.YSK_APACHE_BACKEND_PORT || '8080'}`;

  // Reuse proxy renderer — PHP front is reverse-proxy to Apache
  return renderNginxProxy({
    serverName: opts.serverName,
    upstream,
    ssl: Boolean(opts.ssl),
    cloudflareRealIp: Boolean(opts.cloudflareRealIp),
    sslCertificate: opts.sslCertificate,
    sslCertificateKey: opts.sslCertificateKey,
    forceHttps: opts.forceHttps,
    hsts: opts.hsts,
    siteRedirectUrl: opts.siteRedirectUrl,
    authBasicUserFile: opts.authBasicUserFile,
    authBasicRealm: opts.authBasicRealm,
    bindIp: opts.bindIp,
    realIpProvider: opts.realIpProvider,
    realIpHost: opts.realIpHost,
  } as NginxProxyConfig & NginxRealIpOpts);
}

/**
 * Best-effort purge of common nginx cache dirs + reload.
 * Honest: needs EXECUTE; may no-op if dirs empty.
 */
export async function purgeNginxCache(input: {
  host: import('../host/executor.js').HostExecutor;
}): Promise<{ ok: boolean; notes: string[]; blocked?: boolean }> {
  if (!input.host.executeEnabled()) {
    return {
      ok: false,
      blocked: true,
      notes: [tl('notes.auto.n1131')],
    };
  }
  const r = await input.host.runCommand(
    [
      'bash',
      '-c',
      'rm -rf /var/cache/nginx/* /var/lib/nginx/cache/* /var/cache/nginx/proxy_temp/* 2>/dev/null; nginx -t 2>&1 && systemctl reload nginx 2>&1; echo EXIT:$?',
    ],
    { timeoutMs: 30_000 },
  );
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const ok = r.exitCode === 0 && !/nginx: configuration file .+ test failed/i.test(out);
  return {
    ok,
    notes: [
      ok
        ? tl('notes.auto.n0751')
        : tl('notes.auto.t0109', { v0: (out.slice(0, 400)) }),
      tl('notes.auto.n1207') + (ok ? 'applied（best-effort）' : 'failed'),
    ],
  };
}

/** Suspended site: refuse traffic with 503 (both HTTP and HTTPS when SSL cert exists). */
export function renderNginxSuspended(
  serverName: string,
  opts?: {
    ssl?: boolean;
    sslCertificate?: string;
    sslCertificateKey?: string;
    bindIp?: string;
  },
): string {
  const name = sanitizeNginxServerNameList(serverName);
  if (opts?.ssl) {
    const listen = nginxListenLines({ ssl: true, bindIp: opts.bindIp });
    const sslBlock = sslLines({
      ssl: true,
      sslCertificate: opts.sslCertificate,
      sslCertificateKey: opts.sslCertificateKey,
      serverName: name,
    });
    return `server {
  ${listen}
  server_name ${name};
  ${sslBlock}
  return 503;
}
`;
  }
  const listen = opts?.bindIp
    ? nginxListenLines({ ssl: false, bindIp: opts.bindIp })
    : 'listen 80;\n  listen [::]:80;';
  return `server {
  ${listen}
  server_name ${name};
  return 503;
}
`;
}

/**
 * Build certbot command plan for Let’s Encrypt.
 */
export function planLetsEncrypt(plan: SslCertPlan): { commands: string[]; notes: string[] } {
  if (!plan.domain || !plan.email) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n1249'), {
      httpStatus: 400,
    });
  }
  if (plan.provider === 'upload') {
    return {
      commands: [],
      notes: [tl('notes.auto.n0792')],
    };
  }
  const isWildcard = plan.domain.startsWith('*.');
  const useDns01 = plan.challenge === 'dns-01' || isWildcard;
  // Wildcard requires dns-01; include apex + wildcard when operator requests *.example.com
  const names = isWildcard
    ? [`-d ${plan.domain.slice(2)} -d ${plan.domain}`]
    : [`-d ${plan.domain}`];
  const challenge = useDns01
    ? `certbot certonly --manual --preferred-challenges dns ${names.join(' ')} --email ${plan.email} --agree-tos --non-interactive`
    : `certbot --nginx -d ${plan.domain} --email ${plan.email} --agree-tos --non-interactive --redirect`;
  return {
    commands: useDns01 ? [challenge] : [challenge, 'systemctl reload nginx'],
    notes: useDns01
      ? [
          tl('notes.auto.n0208'),
          tl('notes.auto.n1217'),
          tl('notes.auto.n0177'),
        ]
      : [
          'Requires root and port 80/443 reachable for http-01',
          'Renewal via certbot.timer',
        ],
  };
}
