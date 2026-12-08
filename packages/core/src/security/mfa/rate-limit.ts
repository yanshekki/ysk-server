/**
 * Sliding-window failure counter + temporary lockout (login / TOTP).
 * In-memory; optional JSON file under dataDir for restart persistence.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type RateLimitConfig = {
  /** max failures before lock */
  maxFailures?: number;
  /** window to count failures (ms) */
  windowMs?: number;
  /** lock duration after threshold (ms) */
  lockMs?: number;
};

const DEFAULTS: Required<RateLimitConfig> = {
  maxFailures: 5,
  windowMs: 15 * 60_000,
  lockMs: 15 * 60_000,
};

export const MAX_RATE_LIMIT_BUCKETS = 10_000;

type Bucket = {
  fails: number[];
  lockedUntil?: number;
};

const globalMap = new Map<string, Bucket>();

function keyOf(scope: string, id: string): string {
  return `${scope}:${id.toLowerCase()}`;
}

function setBoundedBucket(
  key: string,
  bucket: Bucket,
  now: number,
  maxBuckets = MAX_RATE_LIMIT_BUCKETS,
): void {
  if (globalMap.has(key)) {
    globalMap.delete(key);
    globalMap.set(key, bucket);
    return;
  }
  if (globalMap.size >= maxBuckets) {
    // 1. Sweep expired / empty buckets first
    for (const [k, v] of globalMap) {
      const lockActive = Boolean(v.lockedUntil && v.lockedUntil > now);
      const recentFails = v.fails.some((t) => now - t < DEFAULTS.windowMs);
      if (!lockActive && !recentFails) {
        globalMap.delete(k);
      }
    }
  }
  if (globalMap.size >= maxBuckets) {
    // 2. Evict oldest unlocked buckets first (FIFO/LRU order)
    for (const [k, v] of globalMap) {
      if (!v.lockedUntil || v.lockedUntil <= now) {
        globalMap.delete(k);
        if (globalMap.size < maxBuckets) break;
      }
    }
  }
  while (globalMap.size >= maxBuckets) {
    // 3. Hard cap fallback: evict oldest entry
    const oldestKey = globalMap.keys().next().value;
    if (oldestKey === undefined) break;
    globalMap.delete(oldestKey);
  }
  globalMap.set(key, bucket);
}

/** Test helper: inspect current bucket count */
export function _rateLimitBucketCountForTests(): number {
  return globalMap.size;
}

export function checkRateLimit(
  scope: string,
  id: string,
  cfg: RateLimitConfig = {},
  now = Date.now(),
): { ok: true } | { ok: false; retryAfterSec: number; lockedUntil: number } {
  void cfg;
  const k = keyOf(scope, id);
  const b = globalMap.get(k);
  if (!b) return { ok: true };
  if (b.lockedUntil && b.lockedUntil > now) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((b.lockedUntil - now) / 1000),
      lockedUntil: b.lockedUntil,
    };
  }
  if (b.lockedUntil && b.lockedUntil <= now) {
    b.lockedUntil = undefined;
    b.fails = [];
    globalMap.delete(k);
  }
  return { ok: true };
}

/** Sliding request window (not lockout) — public share redeem, etc. */
export function consumeRateWindow(
  scope: string,
  id: string,
  cfg: { max: number; windowMs: number; maxBuckets?: number },
  now = Date.now(),
): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  const max = Math.max(1, cfg.max);
  const windowMs = Math.max(1, cfg.windowMs);
  const k = keyOf(scope, id);
  const b = globalMap.get(k) ?? { fails: [] };
  b.fails = b.fails.filter((t) => now - t < windowMs);
  if (b.fails.length >= max) {
    const oldest = b.fails[0] ?? now;
    setBoundedBucket(k, b, now, cfg.maxBuckets);
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  b.fails.push(now);
  setBoundedBucket(k, b, now, cfg.maxBuckets);
  return { ok: true, remaining: max - b.fails.length };
}

export function recordRateLimitFailure(
  scope: string,
  id: string,
  cfg: RateLimitConfig & { maxBuckets?: number } = {},
  now = Date.now(),
): { locked: boolean; failures: number; retryAfterSec?: number } {
  const c = { ...DEFAULTS, ...cfg };
  const k = keyOf(scope, id);
  const b = globalMap.get(k) ?? { fails: [] };
  b.fails = b.fails.filter((t) => now - t < c.windowMs);
  b.fails.push(now);
  if (b.fails.length >= c.maxFailures) {
    b.lockedUntil = now + c.lockMs;
    b.fails = [];
    setBoundedBucket(k, b, now, cfg.maxBuckets);
    return {
      locked: true,
      failures: c.maxFailures,
      retryAfterSec: Math.ceil(c.lockMs / 1000),
    };
  }
  setBoundedBucket(k, b, now, cfg.maxBuckets);
  return { locked: false, failures: b.fails.length };
}

export function clearRateLimit(scope: string, id: string): void {
  globalMap.delete(keyOf(scope, id));
}

/** Test helper */
export function _resetRateLimitsForTests(): void {
  globalMap.clear();
}

export function persistRateLimits(dataDir: string): void {
  try {
    const dir = join(dataDir, 'secrets');
    mkdirSync(dir, { recursive: true });
    const obj: Record<string, Bucket> = {};
    for (const [k, v] of globalMap) obj[k] = v;
    writeFileSync(join(dir, 'rate-limits.json'), JSON.stringify(obj), 'utf8');
  } catch {
    /* ignore */
  }
}

export function loadRateLimits(dataDir: string): void {
  try {
    const path = join(dataDir, 'secrets', 'rate-limits.json');
    if (!existsSync(path)) return;
    const obj = JSON.parse(readFileSync(path, 'utf8')) as Record<string, Bucket>;
    const now = Date.now();
    for (const [k, v] of Object.entries(obj)) {
      if (v.lockedUntil && v.lockedUntil < now && (!v.fails || v.fails.length === 0)) continue;
      setBoundedBucket(k, v, now);
    }
  } catch {
    /* ignore */
  }
}
