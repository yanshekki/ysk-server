/**
 * Operator API access keys — token shown once at create; store only hash.
 * Scopes: full | read (no-2fa-bypass read is still API key auth without session 2FA)
 */

import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { JsonStore } from '../db/store.js';

export type ApiKeyScope = 'full' | 'read';

export interface ApiKeyPublic {
  id: string;
  name: string;
  prefix: string;
  scope: ApiKeyScope;
  /** When true, key is read-only and cannot call mutating routes (enforced at middleware) */
  readOnly: boolean;
  created_at: string;
  last_used_at?: string;
  /** ISO expiry. Omitted on keys created before TTL was added (never expire). */
  expires_at?: string;
}

/** Default lifetime for newly created keys. Existing keys without expires_at stay valid. */
export const API_KEY_DEFAULT_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const LAST_USED_THROTTLE_MS = 5 * 60 * 1000;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function mapKey(k: Record<string, unknown>): ApiKeyPublic {
  const scope = (k.scope === 'read' ? 'read' : 'full') as ApiKeyScope;
  return {
    id: String(k.id),
    name: String(k.name ?? ''),
    prefix: String(k.prefix ?? ''),
    scope,
    readOnly: scope === 'read' || k.read_only === true,
    created_at: String(k.created_at ?? ''),
    last_used_at: k.last_used_at ? String(k.last_used_at) : undefined,
    expires_at: k.expires_at ? String(k.expires_at) : undefined,
  };
}

export function listApiKeys(db: JsonStore, userId?: string): ApiKeyPublic[] {
  const all = db.snapshot.api_keys ?? [];
  const filtered = userId
    ? all.filter((k) => String((k as { user_id?: string }).user_id ?? '') === userId)
    : all;
  return filtered.map((k) => mapKey(k as Record<string, unknown>));
}

export function createApiKey(
  db: JsonStore,
  input: { name: string; userId: string; scope?: ApiKeyScope },
): { key: ApiKeyPublic; token: string } {
  const name = input.name.trim() || 'api-key';
  const scope: ApiKeyScope = input.scope === 'read' ? 'read' : 'full';
  const raw = `ysk_${randomBytes(24).toString('base64url')}`;
  const prefix = raw.slice(0, 12);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + API_KEY_DEFAULT_TTL_MS).toISOString();
  const row = {
    id: randomUUID(),
    name,
    user_id: input.userId,
    prefix,
    token_hash: hashToken(raw),
    scope,
    read_only: scope === 'read',
    created_at: now,
    expires_at: expiresAt,
  };
  if (!db.snapshot.api_keys) db.snapshot.api_keys = [];
  db.snapshot.api_keys.unshift(row);
  db.persist();
  return {
    key: mapKey(row as unknown as Record<string, unknown>),
    token: raw,
  };
}

export function deleteApiKey(
  db: JsonStore,
  id: string,
  opts?: { ownerUserId?: string; allowAny?: boolean },
): boolean {
  const keys = db.snapshot.api_keys ?? [];
  const row = keys.find((k) => k.id === id) as { id: string; user_id?: string } | undefined;
  if (!row) return false;
  if (opts?.ownerUserId && !opts.allowAny) {
    if (String(row.user_id ?? '') !== opts.ownerUserId) return false;
  }
  const before = keys.length;
  db.snapshot.api_keys = keys.filter((k) => k.id !== id);
  db.persist();
  return (db.snapshot.api_keys ?? []).length < before;
}

export type VerifiedApiKey = {
  userId: string;
  scope: ApiKeyScope;
  readOnly: boolean;
  keyId: string;
};

/** Returns user_id + scope if token matches */
export function verifyApiKeyDetailed(
  db: JsonStore,
  token: string,
): VerifiedApiKey | null {
  if (!token.startsWith('ysk_')) return null;
  const h = hashToken(token);
  for (const k of db.snapshot.api_keys ?? []) {
    const stored = String(k.token_hash ?? '');
    try {
      const a = Buffer.from(h, 'hex');
      const b = Buffer.from(stored, 'hex');
      if (a.length === b.length && timingSafeEqual(a, b)) {
        const exp = k.expires_at ? String(k.expires_at) : '';
        if (exp && exp < new Date().toISOString()) return null;
        const nowMs = Date.now();
        const last = k.last_used_at ? Date.parse(String(k.last_used_at)) : 0;
        if (!Number.isFinite(last) || nowMs - last > LAST_USED_THROTTLE_MS) {
          k.last_used_at = new Date(nowMs).toISOString();
          db.persist();
        }
        const scope = k.scope === 'read' ? 'read' : 'full';
        return {
          userId: String(k.user_id ?? ''),
          scope: scope as ApiKeyScope,
          readOnly: scope === 'read' || k.read_only === true,
          keyId: String(k.id),
        };
      }
    } catch {
      /* continue */
    }
  }
  return null;
}

/** Returns user_id if token matches a key (legacy) */
export function verifyApiKey(db: JsonStore, token: string): string | null {
  return verifyApiKeyDetailed(db, token)?.userId ?? null;
}
