/**
 * Authenticated RPS + SSE concurrency limits (not the protection heuristic buffer).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ErrorCodes, yskError } from 'ysk-server-shared';
import { getBearer } from './util.js';

const AUTH_RPS = 200;
const SSE_MAX_PER_USER = 2;

const rpsHits = new Map<string, number[]>();
const sseLive = new Map<string, number>();

const PUBLIC_PREFIXES = [
  '/api/v1/auth/login',
  '/api/v1/auth/webauthn',
  '/api/v1/public',
  '/api/v1/hooks/git',
  '/api/v1/email/webmail/sso/consume',
  '/api/v1/health',
  '/api/v1/status',
  '/api/v1/readiness',
];

function isPublicPath(pathname: string): boolean {
  if (pathname === '/api/v1/health' || pathname === '/api/v1/status' || pathname === '/api/v1/readiness') {
    return true;
  }
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function prune(hits: number[], now: number): number[] {
  const cut = now - 1000;
  let i = 0;
  while (i < hits.length && (hits[i] ?? 0) < cut) i += 1;
  return i ? hits.slice(i) : hits;
}

/** Per-credential / IP RPS for authenticated /api/v1. */
export function enforceAuthenticatedRps(req: IncomingMessage, pathname: string): void {
  if (!pathname.startsWith('/api/v1/')) return;
  if (isPublicPath(pathname)) return;
  const token = getBearer(req);
  const ip = req.socket.remoteAddress || 'unknown';
  const key = token ? `t:${token.slice(0, 24)}` : `ip:${ip}`;
  const now = Date.now();
  const next = prune(rpsHits.get(key) ?? [], now);
  if (next.length >= AUTH_RPS) {
    throw yskError(ErrorCodes.RATE_LIMITED, {
      httpStatus: 429,
      messageKey: 'errors.auth.rateLimited',
      details: { reason: 'rps' },
    });
  }
  next.push(now);
  rpsHits.set(key, next);
  if (rpsHits.size > 20_000) {
    for (const [k, v] of rpsHits) {
      const pruned = prune(v, now);
      if (!pruned.length) rpsHits.delete(k);
      else rpsHits.set(k, pruned);
    }
  }
}

export function acquireSseSlot(userId: string): boolean {
  const n = sseLive.get(userId) ?? 0;
  if (n >= SSE_MAX_PER_USER) return false;
  sseLive.set(userId, n + 1);
  return true;
}

export function releaseSseSlot(userId: string): void {
  const n = sseLive.get(userId) ?? 0;
  if (n <= 1) sseLive.delete(userId);
  else sseLive.set(userId, n - 1);
}

export function rejectSseOverQuota(res: ServerResponse, userId: string): boolean {
  if (acquireSseSlot(userId)) return false;
  const payload = JSON.stringify({
    ok: false,
    code: ErrorCodes.RATE_LIMITED,
    message: 'Too many live streams',
  });
  res.writeHead(429, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
  return true;
}
