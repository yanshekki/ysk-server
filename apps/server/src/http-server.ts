/**
 * Control-plane HTTP(S) API — dispatcher.
 * Route bodies live in `./routes/*` and `./controllers/*` (Wave2 R2).
 * When config.tlsEnabled + cert/key files exist, binds HTTPS on the same port.
 */

import { createServer as createNodeHttpServer, type Server as HttpServer } from 'node:http';
import { createServer as createNodeHttpsServer, type Server as HttpsServer } from 'node:https';
import { runWithLocaleAsync, tl } from 'ysk-server-shared';
import { loadPanelTlsOptions } from 'ysk-server-core';
import type { AppContext } from './app-context.js';
import {
  localeFromRequest,
  parseUrl,
  sendError,
  sendJson,
  setServingHttps,
} from './http/util.js';
import { enforceAuthenticatedRps } from './http/auth-rate-limit.js';
import { enforceGetRouteCaps, enforceMutatingRouteCaps } from './http/rbac-guard.js';
import {
  enforceApiKeyReadOnly,
  enforceMustChangePassword,
  enforceMustEnrollTotp,
} from './http/auth-guards.js';
import { resolveWebRoot, tryServeStatic } from './http/static.js';
import { handleFilesRoutes } from './controllers/files-controller.js';
import { handleSystemRoutes } from './controllers/system-controller.js';
import { handleResourcesRoutes } from './controllers/resources-controller.js';
import { handleLogsRoutes } from './controllers/logs-controller.js';
import { handleMetricsRoutes } from './controllers/metrics-controller.js';
import { handleNetworkRoutes } from './controllers/network-controller.js';
import {
  handleAdminRoutes,
  handleAgentsRoutes,
  handleAiRoutes,
  handleAuditRoutes,
  handleAuthRoutes,
  handleBackupsRoutes,
  handleCdnRoutes,
  handleCronRoutes,
  handleDashboardRoutes,
  handleDbRoutes,
  handleDefenseRoutes,
  handleDnsRoutes,
  handleEmailRoutes,
  handleFilesPublicRoutes,
  handleFirewallRoutes,
  handleHostingRoutes,
  handleMiscRoutes,
  handleProjectsRoutes,
  handlePublicRoutes,
  handleRbacRoutes,
  handleSearchRoutes,
  handleSettingsRoutes,
  handleSoftwareRoutes,
  handleSshRoutes,
  handleSslRoutes,
  handleSystemDbRoutes,
  handleSystemHostRoutes,
  handleToolsRoutes,
  handleUpdatesRoutes,
} from './routes/index.js';
import { handleTerminalRoutes } from './routes/terminal.js';
import { handleHostBrowseRoutes } from './routes/host-browse.js';
import { handleVpnRoutes } from './routes/vpn.js';
import { handleVncRoutes } from './routes/vnc.js';
import { handleValidatorsRoutes } from './routes/validators.js';
import { handleDockerRoutes } from './routes/docker.js';
import { handleApacheRoutes } from './routes/apache.js';
import { attachTerminalWebSocket } from './terminal/ws-handler.js';
import { attachHostBrowseWebSocket } from './host-browse/ws-handler.js';
import { attachVncWebSocket } from './vnc/ws-handler.js';
import {
  attachBtTrackerWebSocketProxy,
  handleBtTrackerPublicProxy,
} from './bt-tracker/proxy.js';

export type ControlPlaneServer = HttpServer | HttpsServer;

export type CreateServerResult = {
  server: ControlPlaneServer;
  /** True when HTTPS materials loaded and server is TLS */
  https: boolean;
};

function attachRequestHandler(ctx: AppContext, webRoot: string | null) {
  return (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    const url = parseUrl(req);
    // Accept-Language (web i18n) + optional ?locale= — avoids double authenticate
    const locale = localeFromRequest(req, url);

    void runWithLocaleAsync(locale, async () => {
      try {
        // rate window for protection heuristics
        const nowHit = Date.now();
        ctx.requestHits.push(nowHit);
        const cutoff = nowHit - 60_000;
        if (ctx.requestHits[0]! < cutoff || ctx.requestHits.length > 4_000) {
          ctx.requestHits = ctx.requestHits.filter((t) => t >= cutoff);
        }

        const method = req.method ?? 'GET';
        enforceAuthenticatedRps(req, url.pathname);

        // Capability gate for critical mutating APIs (before any domain handler)
        enforceMutatingRouteCaps(ctx, req, method, url.pathname);
        enforceGetRouteCaps(ctx, req, method, url.pathname);
        // API key scope: read-only keys cannot mutate
        enforceApiKeyReadOnly(ctx, req, method, url.pathname);
        // Bootstrap weak password: force change before other APIs
        enforceMustChangePassword(ctx, req, method, url.pathname);
        // Policy: all users / admins must enroll TOTP before other APIs
        enforceMustEnrollTotp(ctx, req, method, url.pathname);

        // Public BT tracker proxy (browser WebTorrent — same-origin WS/HTTP)
        if (await handleBtTrackerPublicProxy(ctx, req, res, url)) return;

        // Modular controllers first (WebDAV needs OPTIONS/PROPFIND — Wave E1 public first)
        if (await handleFilesPublicRoutes(ctx, req, res, url, method)) return;
        {
          const { handleGitHookRoutes } = await import('./routes/git-hook.js');
          if (await handleGitHookRoutes(ctx, req, res, url, method)) return;
        }
        if (await handleFilesRoutes(ctx, req, res, url, method)) return;
        {
          const { handleBtTrackerRoutes } = await import('./routes/bt-tracker.js');
          if (await handleBtTrackerRoutes(ctx, req, res, url, method)) return;
        }

        if (method === 'OPTIONS') {
          return sendJson(res, 204, {});
        }

        if (await handleResourcesRoutes(ctx, req, res, url, method)) return;
        if (await handleLogsRoutes(ctx, req, res, url, method)) return;
        if (await handleMetricsRoutes(ctx, req, res, url, method)) return;
        if (await handleNetworkRoutes(ctx, req, res, url, method)) return;
        // Domain slices before system (C1–C3 · D1 system-db · D2 system-host)
        if (await handleDefenseRoutes(ctx, req, res, url, method)) return;
        if (await handleFirewallRoutes(ctx, req, res, url, method)) return;
        if (await handleSoftwareRoutes(ctx, req, res, url, method)) return;
        if (await handleSystemDbRoutes(ctx, req, res, url, method)) return;
        if (await handleSystemHostRoutes(ctx, req, res, url, method)) return;
        if (await handleSystemRoutes(ctx, req, res, url, method)) return;
        if (
          await handleTerminalRoutes(
            ctx,
            req,
            res,
            url,
            method,
            ctx.terminalTickets,
          )
        )
          return;
        if (await handleHostBrowseRoutes(ctx, req, res, url, method)) return;
        if (await handleVpnRoutes(ctx, req, res, url, method)) return;
        if (await handleVncRoutes(ctx, req, res, url, method)) return;
        if (await handleValidatorsRoutes(ctx, req, res, url, method)) return;
        if (await handleDockerRoutes(ctx, req, res, url, method)) return;
        if (await handleApacheRoutes(ctx, req, res, url, method)) return;

        // Domain route modules (extracted from former monolithic handler)
        if (await handlePublicRoutes(ctx, req, res, url, method)) return;
        if (await handleAuthRoutes(ctx, req, res, url, method)) return;
        if (await handleRbacRoutes(ctx, req, res, url, method)) return;
        if (await handleSettingsRoutes(ctx, req, res, url, method)) return;
        if (await handleAdminRoutes(ctx, req, res, url, method)) return;
        if (await handleAuditRoutes(ctx, req, res, url, method)) return;
        if (await handleDashboardRoutes(ctx, req, res, url, method)) return;
        if (await handleSearchRoutes(ctx, req, res, url, method)) return;
        if (await handleSshRoutes(ctx, req, res, url, method)) return;
        if (await handleProjectsRoutes(ctx, req, res, url, method)) return;
        if (await handleAgentsRoutes(ctx, req, res, url, method)) return;
        if (await handleEmailRoutes(ctx, req, res, url, method)) return;
        if (await handleToolsRoutes(ctx, req, res, url, method)) return;
        // handleDefenseRoutes already run above (before system)
        if (await handleAiRoutes(ctx, req, res, url, method)) return;
        if (await handleUpdatesRoutes(ctx, req, res, url, method)) return;
        if (await handleBackupsRoutes(ctx, req, res, url, method)) return;
        if (await handleSslRoutes(ctx, req, res, url, method)) return;
        if (await handleDnsRoutes(ctx, req, res, url, method)) return;
        if (await handleCdnRoutes(ctx, req, res, url, method)) return;
        if (await handleDbRoutes(ctx, req, res, url, method)) return;
        if (await handleHostingRoutes(ctx, req, res, url, method)) return;
        if (await handleCronRoutes(ctx, req, res, url, method)) return;
        // Catch-all residual (interleaved historical paths)
        if (await handleMiscRoutes(ctx, req, res, url, method)) return;

        // Static Web UI (SPA) — after all API routes
        if (tryServeStatic(req, res, url.pathname, webRoot)) {
          return;
        }

        return sendJson(res, 404, {
          ok: false,
          code: 'YSK_NOT_FOUND',
          message: tl('errors.http.notFoundRoute', {
            method,
            path: url.pathname,
          }),
          webUi: Boolean(webRoot),
        });
      } catch (err) {
        return sendError(res, err);
      }
    });
  };
}

/**
 * Sanitize Host header for HTTP → HTTPS redirects so attacker-supplied Host headers
 * cannot cause open redirects, CRLF injection, or malformed IPv6 authorities (SEC-18).
 */
export function sanitizeRedirectHost(
  rawHost: string | undefined,
  fallbackHost: string,
): string {
  const normalizeFallback = (fb: string): string => {
    const trimmed = fb.trim();
    if (!trimmed || trimmed === '0.0.0.0') return '127.0.0.1';
    if (trimmed === '::' || trimmed === '[::]') return '[::1]';
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) return trimmed;
    if (trimmed.includes(':')) return `[${trimmed}]`;
    return /^[a-zA-Z0-9.-]+$/.test(trimmed) ? trimmed.toLowerCase() : '127.0.0.1';
  };

  const candidate = (rawHost ?? '').trim();
  if (!candidate || /[\r\n\0/\\@?#\s]/.test(candidate)) {
    return normalizeFallback(fallbackHost);
  }
  const ipv6Match = candidate.match(/^\[([0-9a-fA-F:]+)\](?::\d{1,5})?$/);
  if (ipv6Match) {
    return `[${ipv6Match[1]!.toLowerCase()}]`;
  }
  const hostPart = candidate.match(/^([^:]+)(?::\d{1,5})?$/)?.[1]?.toLowerCase() ?? '';
  if (
    !hostPart ||
    hostPart.length > 253 ||
    hostPart.includes('..') ||
    !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(hostPart)
  ) {
    return normalizeFallback(fallbackHost);
  }
  return hostPart;
}

export function sanitizeRedirectPath(rawUrl: string | undefined): string {
  const cleaned = String(rawUrl || '/').replace(/[\r\n\0]+/g, '');
  if (!cleaned.startsWith('/')) return '/';
  // Collapse multiple leading slashes (`//evil.example`) to a single root-relative `/`
  return cleaned.replace(/^\/+/, '/');
}

function attachWebSocketsWithUnmatchedDestroy(
  server: ControlPlaneServer,
  ctx: AppContext,
): void {
  const baseline = new WeakMap<
    object,
    { data: number; close: number; error: number; bytes: number }
  >();
  server.on('upgrade', (_req, socket) => {
    baseline.set(socket, {
      data: socket.listenerCount('data'),
      close: socket.listenerCount('close'),
      error: socket.listenerCount('error'),
      bytes: (socket as { bytesWritten?: number }).bytesWritten ?? 0,
    });
  });

  // Interactive browser terminal / VNC / host-browse (WebSocket upgrade)
  attachTerminalWebSocket(server, ctx, ctx.terminalTickets);
  attachHostBrowseWebSocket(server, ctx, ctx.hostBrowseLiveTickets);
  attachVncWebSocket(server, ctx, ctx.vncSessionTickets);
  // Browser WebTorrent peer discovery via same-origin tracker proxy
  attachBtTrackerWebSocketProxy(server, ctx);

  // SEC-18: Destroy socket on any unmatched WebSocket upgrade path
  server.on('upgrade', (_req, socket) => {
    const base = baseline.get(socket);
    baseline.delete(socket);
    if (socket.destroyed) return;
    const bytesNow = (socket as { bytesWritten?: number }).bytesWritten ?? 0;
    const writableLen = (socket as { writableLength?: number }).writableLength ?? 0;
    const claimed =
      writableLen > 0 ||
      (base != null &&
        (bytesNow > base.bytes ||
          socket.listenerCount('data') > base.data ||
          socket.listenerCount('close') > base.close ||
          socket.listenerCount('error') > base.error));
    if (!claimed) {
      try {
        socket.destroy();
      } catch {
        /* */
      }
    }
  });
}

/**
 * Create control-plane server (HTTP or HTTPS from config.tls*).
 * Prefer createControlPlaneServer; createHttpServer kept for tests.
 */
export function createControlPlaneServer(ctx: AppContext): CreateServerResult {
  const webRoot = resolveWebRoot(ctx.webRoot, ctx.dataDir);
  const handler = attachRequestHandler(ctx, webRoot);
  const tls = loadPanelTlsOptions(ctx.config);
  let server: ControlPlaneServer;
  let https = false;
  if (tls) {
    server = createNodeHttpsServer(tls, handler);
    https = true;
    setServingHttps(true);
  } else {
    if (ctx.config?.tlsEnabled) {
      const requireTls =
        ctx.config.tlsHttpsOnly ||
        process.env.YSK_REQUIRE_TLS === '1' ||
        process.env.YSK_REQUIRE_TLS === 'true';
      if (requireTls) {
        throw new Error(
          'tlsEnabled/tlsHttpsOnly but cert/key missing or unreadable — refusing plain HTTP (set YSK_ALLOW_HTTP=1 only for lab)',
        );
      }
      // Config wants TLS but files missing — fall back to HTTP with stderr warning
      process.stderr.write(
        '[ysk-server] tlsEnabled but cert/key missing or unreadable — serving plain HTTP\n',
      );
    }
    if (
      process.env.YSK_ALLOW_HTTP !== '1' &&
      process.env.YSK_ALLOW_HTTP !== 'true' &&
      ctx.config?.tlsHttpsOnly
    ) {
      throw new Error(
        'tlsHttpsOnly is set but TLS materials unavailable — refusing plain HTTP',
      );
    }
    server = createNodeHttpServer(handler);
    setServingHttps(false);
  }
  attachWebSocketsWithUnmatchedDestroy(server, ctx);
  return { server, https };
}

export type DualListenResult = {
  https: boolean;
  primary: { host: string; port: number; scheme: 'http' | 'https' };
  /** Plain HTTP companion (redirect or full API) when TLS dual mode */
  http?: { host: string; port: number };
  servers: ControlPlaneServer[];
};

/**
 * Bind primary server (+ optional dual HTTP when TLS is on).
 * Dual HTTP defaults to listenPort-1 with 301 → HTTPS (config.tlsHttpRedirect).
 */
function boundPort(server: ControlPlaneServer, fallback: number): number {
  const addr = server.address();
  if (addr && typeof addr === 'object' && typeof addr.port === 'number') return addr.port;
  return fallback;
}

export async function listenControlPlane(
  ctx: AppContext,
  host: string,
  port: number,
): Promise<DualListenResult> {
  const { server, https } = createControlPlaneServer(ctx);
  await listen(server, host, port);
  const actualPort = boundPort(server, port);
  const servers: ControlPlaneServer[] = [server];
  const primary = {
    host,
    port: actualPort,
    scheme: (https ? 'https' : 'http') as 'http' | 'https',
  };

  if (!https || !ctx.config) {
    return { https, primary, servers };
  }

  // Bootstrap / production IP install: HTTPS only — no companion HTTP API
  if (ctx.config.tlsHttpsOnly) {
    process.stdout.write(
      '[ysk-server] tlsHttpsOnly — no dual HTTP (panel is HTTPS-only)\n',
    );
    return { https, primary, servers };
  }

  const { defaultHttpListenPort } = await import('ysk-server-core');
  // When primary used ephemeral 0, pick another free port (0) for dual HTTP
  const wantHttp =
    ctx.config.httpListenPort ??
    (port === 0 ? 0 : defaultHttpListenPort(actualPort));
  if (wantHttp !== 0 && wantHttp === actualPort) {
    process.stderr.write(
      '[ysk-server] httpListenPort equals HTTPS port — skip dual HTTP\n',
    );
    return { https, primary, servers };
  }

  const redirect = ctx.config.tlsHttpRedirect !== false;
  const panelHost = ctx.config.panelDomain?.trim();
  const companionWebRoot = resolveWebRoot(ctx.webRoot, ctx.dataDir);
  const httpHandler = redirect
    ? (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
        const path = sanitizeRedirectPath(req.url);
        // Keep ACME / health on plain HTTP without redirect
        if (
          path.startsWith('/.well-known/') ||
          path === '/health' ||
          path.startsWith('/api/v1/health')
        ) {
          return attachRequestHandler(ctx, companionWebRoot)(req, res);
        }
        const safeHost = panelHost
          ? sanitizeRedirectHost(panelHost, host)
          : sanitizeRedirectHost(
              typeof req.headers.host === 'string' ? req.headers.host : undefined,
              host,
            );
        const loc = `https://${safeHost}:${actualPort}${path}`;
        res.writeHead(301, { Location: loc, 'Content-Length': '0' });
        res.end();
      }
    : attachRequestHandler(ctx, companionWebRoot);

  const httpServer = createNodeHttpServer(httpHandler);
  // Full-API dual HTTP (no redirect) needs the same terminal/VNC WS upgrade as primary.
  if (!redirect) {
    attachWebSocketsWithUnmatchedDestroy(httpServer, ctx);
  } else {
    httpServer.on('upgrade', (_req, socket) => {
      try {
        socket.destroy();
      } catch {
        /* */
      }
    });
  }
  try {
    await listen(httpServer, host, wantHttp);
    const httpPort = boundPort(httpServer, wantHttp);
    servers.push(httpServer);
    process.stdout.write(
      `[ysk-server] dual HTTP on ${host}:${httpPort}` +
        (redirect ? ` → https :${actualPort}\n` : ' (full API)\n'),
    );
    return {
      https,
      primary,
      http: { host, port: httpPort },
      servers,
    };
  } catch (err) {
    process.stderr.write(
      `[ysk-server] dual HTTP bind failed on :${wantHttp}: ${err instanceof Error ? err.message : err}\n`,
    );
    return { https, primary, servers };
  }
}

/** @deprecated use createControlPlaneServer — returns HTTP server only for tests */
export function createHttpServer(ctx: AppContext): HttpServer {
  return createControlPlaneServer(ctx).server as HttpServer;
}

export async function listen(
  server: ControlPlaneServer,
  host: string,
  port: number,
): Promise<{ host: string; port: number }> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });
  return { host, port };
}
