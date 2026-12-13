/**
 * SSRF guards for server-side fetch (CDN health, LLM base URLs, etc.).
 * Fail closed for private / link-local / metadata targets unless explicitly allowed.
 */

import { ErrorCodes, YskError, tl } from 'ysk-server-shared';
import { promises as dns } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

function ipv4Parts(ip: string): [number, number, number, number] | null {
  const m = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const c = Number(m[3]);
  const d = Number(m[4]);
  if ([a, b, c, d].some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return [a, b, c, d];
}

/** Strip URL brackets and decode IPv4-mapped / IPv4-compatible IPv6. */
export function canonicalizeSsrfHost(host: string): string {
  let h = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const mappedDotted = h.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDotted) return mappedDotted[1]!;
  const mappedHex = h.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1]!, 16);
    const lo = parseInt(mappedHex[2]!, 16);
    return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
  }
  const compat = h.match(/^::(\d+\.\d+\.\d+\.\d+)$/);
  if (compat) return compat[1]!;
  return h;
}

function isAlwaysImdsHost(h: string): boolean {
  if (h === '100.100.100.200') return true; // Alibaba
  if (h === 'fd00:ec2::254' || h === 'fd00:ec2::ff' || h.startsWith('fd00:ec2:')) return true;
  return false;
}

/** True when hostname is loopback (not a substring match on the full URL). */
export function isLoopbackHostname(host: string): boolean {
  const raw = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const h = canonicalizeSsrfHost(raw);
  if (!h) return false;
  if (h === 'localhost' || h === 'localhost.localdomain' || raw === 'localhost') return true;
  if (h.endsWith('.localhost') || raw.endsWith('.localhost')) return true;
  if (h === '::1' || raw === '::1') return true;
  const p = ipv4Parts(h);
  if (p && p[0] === 127) return true;
  return false;
}

/** Cloud IMDS / link-local metadata — not loopback (VNC may target 127.0.0.1). */
export function isCloudMetadataHost(host: string): boolean {
  const raw = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const h = canonicalizeSsrfHost(raw);
  if (!h) return true;
  if (h === 'metadata.google.internal' || raw === 'metadata.google.internal') return true;
  if (h === 'metadata' || raw === 'metadata') return true;
  if (isAlwaysImdsHost(h) || isAlwaysImdsHost(raw)) return true;
  const p = ipv4Parts(h);
  if (p) {
    const [a, b] = p;
    if (a === 169 && b === 254) return true;
  }
  if (isIP(h) === 6 && h.startsWith('fe80')) return true;
  return false;
}

/** Cloud metadata + loopback — always dangerous for SSRF. */
export function isMetadataOrLoopbackHost(host: string): boolean {
  const raw = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const h = canonicalizeSsrfHost(raw);
  if (!h) return true;
  if (BLOCKED_HOSTNAMES.has(h) || BLOCKED_HOSTNAMES.has(raw)) return true;
  if (h.endsWith('.localhost') || raw.endsWith('.localhost')) return true;
  if (h === '::1' || raw === '::1') return true;
  if (isCloudMetadataHost(h) || isCloudMetadataHost(raw)) return true;
  const p = ipv4Parts(h);
  if (p) {
    const [a] = p;
    if (a === 127 || a === 0) return true;
  }
  return false;
}

/** RFC1918 + CGNAT + ULA (not loopback/IMDS). */
export function isRfc1918Host(host: string): boolean {
  const h = canonicalizeSsrfHost(host);
  const p = ipv4Parts(h);
  if (p) {
    const [a, b] = p;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (isIP(h) === 6) {
    const s = h.toLowerCase();
    if (s.startsWith('fc') || s.startsWith('fd')) return true;
  }
  return false;
}

/**
 * True if host should be blocked under policy:
 * - strict: metadata + loopback + RFC1918
 * - metadata (default for CDN): only metadata + loopback (fleet may use 10.x health)
 */
export function isBlockedSsrfHost(
  host: string,
  policy: 'strict' | 'metadata' = 'strict',
): boolean {
  const h = canonicalizeSsrfHost(host);
  if (!h) return true;
  if (isMetadataOrLoopbackHost(h)) return true;
  if (policy === 'strict') {
    if (h.endsWith('.local') || h.endsWith('.internal')) return true;
    if (isRfc1918Host(h)) return true;
  }
  return false;
}

/**
 * Validate http(s) URL for outbound server fetch.
 * Throws YskError on invalid scheme or blocked host.
 */
export function assertSafeOutboundUrl(
  raw: string,
  opts?: {
    allowPrivate?: boolean;
    /** strict = block RFC1918; metadata = allow 10.x (CDN fleet health) */
    policy?: 'strict' | 'metadata';
    field?: string;
  },
): URL {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n0303'), {
      httpStatus: 400,
      details: { field: opts?.field ?? 'url', value: raw.slice(0, 200) },
    });
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n0303'), {
      httpStatus: 400,
      details: { field: opts?.field ?? 'url', reason: 'scheme' },
    });
  }
  // Unit tests bind ephemeral loopback HTTP servers
  const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
  if (
    isTest &&
    (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '::1')
  ) {
    return u;
  }
  const policy = opts?.policy ?? 'strict';
  if (!opts?.allowPrivate && isBlockedSsrfHost(u.hostname, policy)) {
    throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n0303'), {
      httpStatus: 400,
      details: {
        field: opts?.field ?? 'url',
        reason: 'ssrf_blocked_host',
        policy,
      },
    });
  }
  return u;
}

export type SafeOutboundOpts = {
  allowPrivate?: boolean;
  policy?: 'strict' | 'metadata';
  field?: string;
};

export type ResolvedOutbound = {
  url: URL;
  addresses: string[];
};

function ssrfBlocked(opts: SafeOutboundOpts | undefined, reason: string): never {
  throw new YskError(ErrorCodes.VALIDATION, tl('notes.auto.n0303'), {
    httpStatus: 400,
    details: { field: opts?.field ?? 'url', reason },
  });
}

async function resolveOutboundAddressesBounded(
  hostname: string,
  timeoutMs = 2500,
): Promise<string[] | null> {
  try {
    return await Promise.race([
      resolveOutboundAddresses(hostname),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('dns_timeout')), timeoutMs);
      }),
    ]);
  } catch {
    return null;
  }
}

/**
 * Hostname (or IP) plus DNS: block metadata/loopback after resolve.
 * RFC1918 stays allowed so LAN SFTP/MinIO hosts keep working. DNS failure
 * is fail-open (caller still probes) so offline/typo hosts are unchanged.
 */
export async function assertHostNotImdsResolved(host: string): Promise<void> {
  const h = host.trim();
  if (!h || isMetadataOrLoopbackHost(h)) {
    ssrfBlocked({ field: 'host' }, 'ssrf_blocked_host');
  }
  // Unit tests stay offline; literal IMDS/loopback already rejected above.
  const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
  if (isTest) return;
  const addresses = await resolveOutboundAddressesBounded(h);
  if (!addresses) return;
  for (const a of addresses) {
    if (isMetadataOrLoopbackHost(a)) ssrfBlocked({ field: 'host' }, 'ssrf_blocked_ip');
  }
}

/**
 * URL hostname policy (unchanged) plus DNS IMDS/loopback pin.
 * Does not apply RFC1918 to resolved IPs — internal S3 DNS names stay valid.
 */
export async function assertSafeOutboundUrlNoImdsResolved(
  raw: string,
  opts?: SafeOutboundOpts,
): Promise<URL> {
  const u = assertSafeOutboundUrl(raw, opts);
  const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
  if (isTest) return u;
  const addresses = await resolveOutboundAddressesBounded(u.hostname);
  if (!addresses) return u;
  for (const a of addresses) {
    if (isMetadataOrLoopbackHost(a)) ssrfBlocked(opts, 'ssrf_blocked_ip');
  }
  return u;
}

/** Resolve every A/AAAA and apply the same IP policy (DNS rebinding). */
export async function resolveOutboundAddresses(hostname: string): Promise<string[]> {
  const host = hostname.replace(/^\[|\]$/g, '');
  const fam = isIP(host);
  if (fam === 4 || fam === 6) return [canonicalizeSsrfHost(host)];
  const records = await dns.lookup(host, { all: true, verbatim: true });
  return [...new Set(records.map((r) => r.address))];
}

export async function assertSafeOutboundUrlResolved(
  raw: string,
  opts?: SafeOutboundOpts,
): Promise<ResolvedOutbound> {
  const u = assertSafeOutboundUrl(raw, opts);
  const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
  if (
    isTest &&
    (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '::1')
  ) {
    return { url: u, addresses: [u.hostname === '::1' ? '::1' : '127.0.0.1'] };
  }
  let addresses: string[];
  try {
    addresses = await resolveOutboundAddresses(u.hostname);
  } catch {
    ssrfBlocked(opts, 'dns_failed');
  }
  if (!addresses.length) ssrfBlocked(opts, 'dns_empty');
  const policy = opts?.policy ?? 'strict';
  if (!opts?.allowPrivate) {
    for (const ip of addresses) {
      if (isBlockedSsrfHost(ip, policy)) ssrfBlocked(opts, 'ssrf_blocked_ip');
    }
  }
  return { url: u, addresses };
}

function pickPinnedAddress(addresses: string[]): string {
  const v4 = addresses.find((a) => isIP(a) === 4);
  return v4 ?? addresses[0]!;
}

/**
 * HTTP(S) fetch pinned to already-checked addresses (no second DNS).
 * Redirects are not followed — caller must re-assert each Location.
 */
export async function fetchPinnedToResolved(
  url: URL,
  addresses: string[],
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
    signal?: AbortSignal;
    timeoutMs?: number;
  },
): Promise<Response> {
  const ip = pickPinnedAddress(addresses);
  const family = isIP(ip) === 6 ? 6 : 4;
  const lib = url.protocol === 'https:' ? https : http;
  const port = url.port
    ? Number(url.port)
    : url.protocol === 'https:'
      ? 443
      : 80;
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {
    ...(init?.headers ?? {}),
    Host: url.host,
  };
  const timeoutMs = init?.timeoutMs ?? 30_000;

  return new Promise<Response>((resolve, reject) => {
    const reqOpts: https.RequestOptions = {
      hostname: ip.replace(/^\[|\]$/g, ''),
      family,
      port,
      path: `${url.pathname}${url.search}`,
      method,
      headers,
      timeout: timeoutMs,
    };
    if (url.protocol === 'https:') reqOpts.servername = url.hostname;
    const req = lib.request(
      reqOpts,
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(Buffer.from(c)));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const hdrs = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (v == null) continue;
            hdrs.set(k, Array.isArray(v) ? v.join(', ') : String(v));
          }
          resolve(
            new Response(buf, {
              status: res.statusCode || 502,
              statusText: res.statusMessage,
              headers: hdrs,
            }),
          );
        });
      },
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('outbound fetch timeout'));
    });
    init?.signal?.addEventListener('abort', () => req.destroy(), { once: true });
    if (init?.body) req.write(init.body);
    req.end();
  });
}

async function followSafeRedirects(
  first: ResolvedOutbound,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
    signal?: AbortSignal;
    timeoutMs?: number;
  } | undefined,
  opts: SafeOutboundOpts | undefined,
  hops: number,
): Promise<Response> {
  const res = await fetchPinnedToResolved(first.url, first.addresses, {
    ...init,
    method: init?.method,
  });
  if (res.status < 300 || res.status >= 400) return res;
  const loc = res.headers.get('location');
  if (!loc || hops >= 5) return res;
  let next: URL;
  try {
    next = new URL(loc, first.url);
  } catch {
    return res;
  }
  const resolved = await assertSafeOutboundUrlResolved(next.href, opts);
  const method = init?.method ?? 'GET';
  const dropBody = res.status === 301 || res.status === 302 || res.status === 303;
  return followSafeRedirects(
    resolved,
    {
      ...init,
      method: dropBody ? 'GET' : method,
      body: dropBody ? undefined : init?.body,
    },
    opts,
    hops + 1,
  );
}

/** Hostname + DNS policy, then pin connect + re-check redirects. */
export async function safeOutboundFetch(
  raw: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
    signal?: AbortSignal;
    timeoutMs?: number;
    redirect?: 'manual' | 'follow';
  },
  opts?: SafeOutboundOpts,
): Promise<Response> {
  // Vitest stubs global fetch; skip DNS pin so unit tests can intercept.
  const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
  if (isTest) {
    assertSafeOutboundUrl(raw, opts);
    const timeout = init?.timeoutMs
      ? AbortSignal.timeout(init.timeoutMs)
      : undefined;
    const signal =
      init?.signal && timeout
        ? AbortSignal.any([init.signal, timeout])
        : (init?.signal ?? timeout);
    return fetch(raw, {
      method: init?.method ?? 'GET',
      headers: init?.headers,
      body: init?.body,
      signal,
      redirect: init?.redirect ?? 'follow',
    });
  }
  const resolved = await assertSafeOutboundUrlResolved(raw, opts);
  if (init?.redirect === 'manual') {
    return fetchPinnedToResolved(resolved.url, resolved.addresses, init);
  }
  return followSafeRedirects(resolved, init, opts, 0);
}
