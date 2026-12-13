/**
 * Shared HTTP helpers for control-plane handlers.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  YskError,
  ErrorCodes,
  localizeOpsResult,
  resolveRequestLocale,
  tl,
  type LocaleCode,
  type OpsResultInput,
} from 'ysk-server-shared';
import { requestActorAls } from 'ysk-server-core';

export const DEFAULT_JSON_BODY_LIMIT = 1_048_576;
export const LOGIN_BODY_LIMIT = 262_144;

function payloadTooLarge(): YskError {
  return new YskError(ErrorCodes.VALIDATION, tl('errors.http.payloadTooLarge'), {
    httpStatus: 413,
    details: { reason: 'payload_too_large' },
  });
}

export function readBody(
  req: IncomingMessage,
  opts?: { maxBytes?: number },
): Promise<string> {
  const max = opts?.maxBytes ?? DEFAULT_JSON_BODY_LIMIT;
  return new Promise((resolve, reject) => {
    const cl = Number(req.headers?.['content-length']);
    if (Number.isFinite(cl) && cl > max) {
      reject(payloadTooLarge());
      return;
    }
    const chunks: Buffer[] = [];
    let n = 0;
    let rejected = false;
    req.on('data', (c) => {
      if (rejected) return;
      const b = Buffer.from(c);
      n += b.length;
      if (n > max) {
        rejected = true;
        req.destroy();
        reject(payloadTooLarge());
        return;
      }
      chunks.push(b);
    });
    req.on('end', () => {
      if (!rejected) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

/** Set when the control plane is serving TLS so HSTS can default on. */
let servingHttps = false;
export function setServingHttps(on: boolean): void {
  servingHttps = on;
}

export const SESSION_COOKIE = 'ysk_session';

export function getCookie(req: IncomingMessage, name: string): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const part of String(raw).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k !== name) continue;
    try {
      return decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      return part.slice(idx + 1).trim();
    }
  }
  return undefined;
}

export function sessionCookieHeader(
  token: string,
  opts?: { secure?: boolean; clear?: boolean },
): string {
  if (opts?.clear || !token) {
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
  }
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${24 * 60 * 60}`,
  ];
  if (opts?.secure || servingHttps) parts.push('Secure');
  return parts.join('; ');
}

/** Baseline security headers for all JSON API responses. */
export function securityHeaders(req?: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  };
  // CORS: echo YSK_CORS_ORIGIN only when it matches the request Origin
  const cors = process.env.YSK_CORS_ORIGIN?.trim();
  const origin = typeof req?.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (cors && cors !== '*' && origin && origin === cors) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] =
      'Content-Type, Authorization, Accept-Language, X-Share-Password, X-Ysk-Agent-Token, X-YSK-Git-Hook';
    headers['Access-Control-Allow-Methods'] = 'GET,POST,PATCH,PUT,DELETE,OPTIONS';
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers.Vary = 'Origin';
  }
  const hstsEnv = process.env.YSK_HSTS === '1' || process.env.YSK_HSTS === 'true';
  if (servingHttps || hstsEnv) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

export function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string | string[]>,
): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    ...securityHeaders(res.req),
    ...extraHeaders,
  });
  res.end(payload);
}

/** sendJson, then wait until the socket has flushed (or a short fallback). */
export function sendJsonAndWait(
  res: ServerResponse,
  status: number,
  body: unknown,
): Promise<void> {
  sendJson(res, status, body);
  if (res.writableFinished || res.writableEnded) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    if (typeof res.once === 'function') {
      res.once('finish', done);
      res.once('close', done);
      res.once('error', done);
    }
    setTimeout(done, 150);
  });
}

/**
 * Honest HTTP status from ops result.
 * - ok true → 200 (includes written-only control-plane success)
 * - blocked / apply_status blocked → 403
 * - failed apply missing EXECUTE (ok false + requires*) → 403
 * - other ok false → 422
 * - notFound option → 404 when !ok
 */
export function statusFromOpsResult(
  result: {
    ok?: boolean;
    blocked?: boolean;
    requiresExecute?: boolean;
    requiresRoot?: boolean;
    dryRun?: boolean;
    apply_status?: string;
  },
  opts?: { notFound?: boolean },
): number {
  if (result.ok === true) return 200;
  if (opts?.notFound) return 404;
  if (
    result.blocked === true ||
    result.apply_status === 'blocked' ||
    result.requiresExecute === true ||
    result.requiresRoot === true
  ) {
    return 403;
  }
  return 422;
}

export type SendOpsOptions = {
  /** When result is not ok, use 404 instead of 403/422 */
  notFound?: boolean;
};

/**
 * Normalize honesty, localize notes/blockMessage, then send JSON with correct status.
 */
export function sendOpsResult(
  res: ServerResponse,
  result: object,
  opts?: SendOpsOptions,
): void {
  const raw = result as OpsResultInput & Record<string, unknown>;
  const notes = Array.isArray(raw.notes) ? raw.notes.map(String) : [];
  const honest = localizeOpsResult({
    ok: raw.ok,
    apply_status: raw.apply_status as OpsResultInput['apply_status'],
    blocked: raw.blocked,
    blockMessage: raw.blockMessage,
    requiresExecute: raw.requiresExecute,
    requiresRoot: raw.requiresRoot,
    notes,
    written: Array.isArray(raw.written) ? raw.written.map(String) : undefined,
  });
  const body = { ...raw, ...honest };
  sendJson(res, statusFromOpsResult(honest, opts), body);
}

/**
 * Heuristic: body looks like an ops result (has ok + notes/blocked/apply_status).
 */
export function looksLikeOpsResult(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const o = body as Record<string, unknown>;
  if (typeof o.ok !== 'boolean') return false;
  if (Array.isArray(o.notes)) return true;
  if (typeof o.blocked === 'boolean') return true;
  if (typeof o.apply_status === 'string') return true;
  if (typeof o.requiresExecute === 'boolean' || typeof o.requiresRoot === 'boolean') {
    return true;
  }
  return false;
}

const reqAuthUserCache = new WeakMap<IncomingMessage, import('ysk-server-shared').UserDto>();

export function getBearer(req: IncomingMessage): string | undefined {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    const t = h.slice('Bearer '.length).trim();
    if (t) return t;
  }
  return getCookie(req, SESSION_COOKIE);
}

/** Per-request cached session/API-key authentication to avoid repeated hashing across HTTP guards. */
export function authenticateReq(
  ctx: { auth: { authenticate: (token?: string) => import('ysk-server-shared').UserDto } },
  req: IncomingMessage,
): import('ysk-server-shared').UserDto {
  const hit = reqAuthUserCache.get(req);
  if (hit) return hit;
  const user = ctx.auth.authenticate(getBearer(req));
  if (user.impersonatedBy) {
    requestActorAls.enterWith({
      actor: user.impersonatedBy.username,
      onBehalfOf: user.username,
    });
  }
  reqAuthUserCache.set(req, user);
  return user;
}

export function parseUrl(req: IncomingMessage): URL {
  return new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
}

/** Locale from Accept-Language (and optional query). */
export function localeFromRequest(req: IncomingMessage, url?: URL): LocaleCode {
  return resolveRequestLocale({
    acceptLanguage: req.headers['accept-language'],
    queryLocale: url?.searchParams.get('locale'),
  });
}

const PUBLIC_ERROR_DETAIL_KEYS = new Set([
  'field',
  'reason',
  'code',
  'needsTotp',
  'locked',
  'retryAfterSec',
  'idleTimeout',
  'needsStepUp',
  'replay',
  'needPassword',
  'mustEnrollTotp',
  'mustChangePassword',
  'needsReauth',
  'needsTotpEnroll',
  'requireAdminTotp',
  'min',
  'max',
  'expected',
  'allowed',
]);

function publicErrorDetails(details: unknown): Record<string, unknown> | undefined {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return undefined;
  const src = details as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of PUBLIC_ERROR_DETAIL_KEYS) {
    if (k in src) out[k] = src[k];
  }
  return Object.keys(out).length ? out : undefined;
}

export function sendError(res: ServerResponse, err: unknown): void {
  if (err instanceof YskError) {
    const details = publicErrorDetails(err.details);
    sendJson(res, err.httpStatus, {
      ok: false,
      code: err.code,
      message: err.localize(),
      ...(details ? { details, ...details } : {}),
    });
    return;
  }
  sendJson(res, 500, { ok: false, code: 'YSK_INTERNAL', message: tl('errors.http.internal') });
}
