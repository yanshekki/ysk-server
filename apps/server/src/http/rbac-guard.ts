/**
 * HTTP helpers for capability checks.
 */
import {
  ErrorCodes,
  GET_FAIL_CLOSED_CAPS,
  YskError,
  matchGetRouteCaps,
  matchMutatingRouteAnyOf,
  type CapabilityId,
  type UserDto,
} from 'ysk-server-shared';
import type { AppContext } from '../app-context.js';
import { authenticateReq } from './util.js';
import type { IncomingMessage } from 'node:http';

/** Resolve store fields + require capability (throws YskError 403). */
export function requireCap(ctx: AppContext, user: UserDto, cap: CapabilityId): void {
  const row = ctx.db.snapshot.users.find((u) => u.id === user.id);
  ctx.rbac.requireCapability(
    {
      roles: user.roles,
      capability_grants: row?.capability_grants ?? user.capabilityGrants,
      capability_revokes: row?.capability_revokes ?? user.capabilityRevokes,
    },
    cap,
  );
}

/** GET surfaces that any of several read/write caps may open. */
export function requireAnyCap(
  ctx: AppContext,
  user: UserDto,
  caps: readonly CapabilityId[] | null | undefined,
): void {
  const need = caps?.filter(Boolean) ?? [];
  if (!need.length) {
    requireCap(ctx, user, GET_FAIL_CLOSED_CAPS[0]!);
    return;
  }
  const have = new Set(effectiveCaps(ctx, user));
  if (need.some((c) => have.has(c))) return;
  requireCap(ctx, user, need[0]!);
}

/** Mutating project ops: admin, owner, or factory operator (projects.write). Empty owner is not a skip. */
export function assertProjectMutateAccess(
  ctx: AppContext,
  user: UserDto,
  proj: { ownerUserId?: string; owner_user_id?: string },
): void {
  if (user.roles.includes('admin')) return;
  const owner = String(proj.ownerUserId ?? proj.owner_user_id ?? '');
  if (owner && owner === user.id) return;
  if (effectiveCaps(ctx, user).includes('projects.write')) return;
  throw new YskError(ErrorCodes.FORBIDDEN, 'Forbidden', { httpStatus: 403 });
}

export function effectiveCaps(ctx: AppContext, user: UserDto): string[] {
  const row = ctx.db.snapshot.users.find((u) => u.id === user.id);
  return ctx.rbac.effectiveForUser({
    roles: user.roles,
    capability_grants: row?.capability_grants ?? user.capabilityGrants,
    capability_revokes: row?.capability_revokes ?? user.capabilityRevokes,
  });
}

/**
 * Paths that skip central capability gate:
 * - public auth (login / webauthn)
 * - self-service auth mutations (session already authenticated in handler, or public)
 * - agent fleet register (device bootstrap; agent token checked in handler if any)
 * - webmail SSO consume
 */
const PUBLIC_MUTATING_PREFIXES = [
  '/api/v1/email/webmail/sso/consume',
  '/api/v1/auth/login',
  '/api/v1/auth/logout',
  '/api/v1/auth/locale',
  '/api/v1/auth/password', // self-service change (still needs session in handler)
  '/api/v1/auth/totp',
  '/api/v1/auth/sessions',
  '/api/v1/auth/devices',
  '/api/v1/auth/webauthn',
  '/api/v1/hooks/git', // inbound Git push — secret checked in handler
  // Fleet/agent register is NOT public — requires panel auth or enroll token in handler
];

/** Guest redeem only — not POST /api/v1/vnc/share (create still needs network.vnc). */
function isPublicVncShareMutating(pathname: string): boolean {
  return /^\/api\/v1\/vnc\/share\/[^/]+(\/session)?$/.test(pathname);
}

/**
 * Host-browse iframe content / form POST is authenticated by contentToken
 * in the query string (browser cannot attach Authorization). Bearer GET
 * inventory must not 401 these — that response is X-Frame-Options: DENY
 * and the panel shows “refused to connect” after a successful navigate.
 */
export function isHostBrowseTokenPath(pathname: string): boolean {
  return /^\/api\/v1\/host-browse\/sessions\/[^/]+\/(content|form)$/.test(pathname);
}

/**
 * Edge agent poller paths — agent secret checked in handler (not panel session).
 * Register is intentionally excluded (enrollment / panel auth required).
 */
function isFleetAgentPublicMutating(pathname: string): boolean {
  return (
    /^\/api\/v1\/fleet\/agents\/[^/]+\/heartbeat$/.test(pathname) ||
    /^\/api\/v1\/fleet\/commands\/[^/]+\/ack$/.test(pathname)
  );
}

/**
 * Central gate for mutating /api/v1 routes listed in MUTATING_ROUTE_CAP_RULES.
 * Call early in the HTTP pipeline; throws YskError on deny.
 * No-op when method is not mutating or path has no rule.
 */
export function enforceMutatingRouteCaps(
  ctx: AppContext,
  req: IncomingMessage,
  method: string,
  pathname: string,
): void {
  if (!pathname.startsWith('/api/v1/')) return;
  const m = method.toUpperCase();
  if (m !== 'POST' && m !== 'PUT' && m !== 'PATCH' && m !== 'DELETE') return;
  if (PUBLIC_MUTATING_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return;
  }
  if (isFleetAgentPublicMutating(pathname)) {
    return;
  }
  if (isPublicVncShareMutating(pathname)) {
    return;
  }
  if (isHostBrowseTokenPath(pathname)) {
    return;
  }
  const caps = matchMutatingRouteAnyOf(m, pathname);
  if (!caps?.length) return;
  const user = authenticateReq(ctx, req);
  requireAnyCap(ctx, user, caps);
}

const GET_CAP_SKIP = [
  '/api/v1/auth',
  '/api/v1/public',
  '/api/v1/nav',
];

function skipGetRouteCaps(pathname: string): boolean {
  // Public / anonymous subset only. Search + notifications are session GETs with caps.
  if (
    pathname === '/api/v1/health' ||
    pathname === '/api/v1/status' ||
    pathname === '/api/v1/readiness'
  ) {
    return true;
  }
  if (GET_CAP_SKIP.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  if (pathname.startsWith('/api/v1/vnc/share/')) return true;
  if (pathname.startsWith('/api/v1/files/share/')) return true;
  if (isHostBrowseTokenPath(pathname)) return true;
  // Agent poller pull (history=1 still gated in the handler)
  if (/^\/api\/v1\/fleet\/agents\/[^/]+\/commands$/.test(pathname)) return true;
  return false;
}

/**
 * Central GET inventory gate (any-of caps). Unlisted /api/v1 GETs fail-closed.
 */
export function enforceGetRouteCaps(
  ctx: AppContext,
  req: IncomingMessage,
  method: string,
  pathname: string,
): void {
  if ((method ?? 'GET').toUpperCase() !== 'GET') return;
  if (!pathname.startsWith('/api/v1/')) return;
  if (skipGetRouteCaps(pathname)) return;
  const caps = matchGetRouteCaps(pathname);
  const user = authenticateReq(ctx, req);
  requireAnyCap(ctx, user, caps);
}
