/**
 * Lightweight zero-dependency Stale-While-Revalidate (SWR) in-memory cache
 * with in-flight request deduplication for instant 0ms cross-route transitions.
 */

type CacheEntry<T> = {
  data: T;
  updatedAt: number;
};

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export function peekQueryCache<T>(key: string): T | undefined {
  const hit = store.get(key);
  return hit ? (hit.data as T) : undefined;
}

export function setQueryCache<T>(key: string, data: T): void {
  store.set(key, { data, updatedAt: Date.now() });
}

export function invalidateQueryCache(prefix?: string): void {
  if (!prefix) {
    store.clear();
    return;
  }
  for (const k of store.keys()) {
    if (k === prefix || k.startsWith(prefix)) {
      store.delete(k);
    }
  }
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  opts?: { staleMs?: number; force?: boolean },
): Promise<T> {
  const staleMs = opts?.staleMs ?? 15_000;
  if (!opts?.force) {
    const hit = store.get(key);
    if (hit && Date.now() - hit.updatedAt < staleMs) {
      return hit.data as T;
    }
  }
  const pending = inflight.get(key);
  if (pending && !opts?.force) {
    return pending as Promise<T>;
  }
  const p = fetcher()
    .then((res) => {
      store.set(key, { data: res, updatedAt: Date.now() });
      return res;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, p);
  return p;
}
