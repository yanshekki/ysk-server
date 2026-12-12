/**
 * Structured Docker Compose safety policy (parse YAML, then apply the same
 * host-breakout rules as classifyDockerArgv for `docker run`).
 */
import { existsSync, readFileSync } from 'node:fs';
import { posix as posixPath } from 'node:path';
import { parseDocument } from 'yaml';

const FORBIDDEN_BIND_PREFIXES = ['/', '/boot', '/etc', '/root', '/proc', '/sys', '/dev'];

export type ComposeSafetyMode = 'managed' | 'validator';

export type ComposeSafetyOpts = {
  mode?: ComposeSafetyMode;
  /** Validator: bind sources must stay under these prefixes (plus /etc/localtime). */
  allowedHostPrefixes?: string[];
};

function yamlTruthy(v: unknown): boolean {
  if (v === true || v === 1) return true;
  if (typeof v === 'string') return /^(true|yes|on|1)$/i.test(v.trim());
  return false;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

function asList(v: unknown): unknown[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function scalar(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
    return String(v).trim();
  }
  return '';
}

function parseComposeObject(yaml: string): { ok: true; data: Record<string, unknown> } | { ok: false; error: string } {
  if (!yaml || !yaml.trim()) return { ok: false, error: 'Compose YAML cannot be empty' };
  if (Buffer.byteLength(yaml, 'utf8') > 512 * 1024) {
    return { ok: false, error: 'Compose YAML exceeds 512 KiB limit' };
  }
  if (yaml.includes('\0')) return { ok: false, error: 'Compose YAML contains null bytes' };
  try {
    const doc = parseDocument(yaml, { prettyErrors: false, uniqueKeys: true });
    if (doc.errors.length) {
      return { ok: false, error: 'Invalid Compose YAML' };
    }
    const data = doc.toJS({ maxAliasCount: 32 }) as unknown;
    const rec = asRecord(data);
    if (!rec) return { ok: false, error: 'Compose YAML must be a mapping' };
    if (!asRecord(rec.services)) {
      return { ok: false, error: 'Compose YAML must define a top-level services: block' };
    }
    return { ok: true, data: rec };
  } catch {
    return { ok: false, error: 'Invalid Compose YAML' };
  }
}

function normalizeHostPath(raw: string): string {
  const s = raw.trim().replace(/^['"]|['"]$/g, '');
  if (!s) return '';
  if (s.startsWith('/')) {
    try {
      return posixPath.normalize(s);
    } catch {
      return s;
    }
  }
  return s;
}

function isBenignHostBind(src: string): boolean {
  const n = normalizeHostPath(src);
  return n === '/etc/localtime' || n === '/etc/timezone';
}

function isForbiddenBindSource(src: string): boolean {
  const n = normalizeHostPath(src);
  if (!n) return false;
  if (isBenignHostBind(n)) return false;
  if (n.includes('..')) return true;
  if (/docker\.sock(?:$|\/)/i.test(n) || n.endsWith('docker.sock')) return true;
  for (const p of FORBIDDEN_BIND_PREFIXES) {
    if (p === '/') {
      if (n === '/') return true;
      continue;
    }
    if (n === p || n.startsWith(`${p}/`)) return true;
  }
  return false;
}

function volumeSource(vol: unknown): { source: string; bind: boolean } | null {
  if (typeof vol === 'string') {
    const spec = vol.trim();
    if (!spec) return null;
    // skip named volumes (no slash / relative bind)
    const src = spec.split(':')[0] ?? '';
    const bind = src.startsWith('/') || src.startsWith('.') || src.startsWith('~');
    return { source: src, bind };
  }
  const rec = asRecord(vol);
  if (!rec) return null;
  const type = scalar(rec.type).toLowerCase() || (rec.source || rec.target ? 'volume' : '');
  const source = scalar(rec.source ?? rec.Source);
  const bind = type === 'bind' || source.startsWith('/') || source.startsWith('.');
  return { source, bind };
}

function hostNamespace(v: unknown): boolean {
  return scalar(v).toLowerCase() === 'host';
}

function volumeOutsideAllowlist(src: string, allowed: string[]): boolean {
  const n = normalizeHostPath(src);
  if (isBenignHostBind(n)) return false;
  if (n.includes('..')) return true;
  if (!n.startsWith('/')) return false;
  return !allowed.some((p) => n === p || n.startsWith(`${p}/`));
}

function inspectService(
  name: string,
  svc: unknown,
  opts: ComposeSafetyOpts,
): string | null {
  const rec = asRecord(svc);
  if (!rec) return `Service '${name}' must be a mapping`;
  if (yamlTruthy(rec.privileged)) {
    return opts.mode === 'validator'
      ? 'privileged: true is not allowed in validator compose files'
      : 'privileged: true is not allowed in managed compose stacks';
  }
  if (
    hostNamespace(rec.network_mode) ||
    hostNamespace(rec.pid) ||
    hostNamespace(rec.ipc) ||
    hostNamespace(rec.userns_mode) ||
    hostNamespace(rec.cgroup) ||
    hostNamespace(rec.cgroupns) ||
    hostNamespace(rec.cgroup_parent)
  ) {
    return 'host namespace mode (network_mode/pid/ipc/userns_mode: host) is not allowed';
  }
  if (asList(rec.cap_add).length) {
    return opts.mode === 'validator'
      ? 'cap_add and raw host devices are not allowed in validator compose files'
      : 'cap_add is not allowed in managed compose stacks';
  }
  if (asList(rec.devices).length) {
    return opts.mode === 'validator'
      ? 'cap_add and raw host devices are not allowed in validator compose files'
      : 'raw host devices are not allowed in managed compose stacks';
  }
  const sec = JSON.stringify(rec.security_opt ?? '').toLowerCase();
  if (sec.includes('unconfined')) {
    return opts.mode === 'validator'
      ? 'unconfined security_opt is not allowed in validator compose files'
      : 'unconfined security_opt is not allowed in managed compose stacks';
  }

  const allowed = (opts.allowedHostPrefixes ?? []).map((p) => p.replace(/\/+$/, '')).filter(Boolean);
  for (const vol of asList(rec.volumes)) {
    const parsed = volumeSource(vol);
    if (!parsed) continue;
    const src = parsed.source;
    if (!src) continue;
    if (/docker\.sock/i.test(src) || /docker\.sock/i.test(JSON.stringify(vol))) {
      return opts.mode === 'validator'
        ? 'Mounting docker.sock is not allowed in validator compose files'
        : 'Mounting critical host paths (/etc, /root, /boot, /proc, /sys, docker.sock) is not allowed';
    }
    if (!parsed.bind && !src.startsWith('/')) continue;
    if (opts.mode === 'validator' && allowed.length) {
      const n = normalizeHostPath(src);
      if (n.includes('..')) {
        return `Path traversal in volume mount is not allowed: ${src}`;
      }
      if (volumeOutsideAllowlist(src, allowed)) {
        return `Volume host path outside validator directory is not allowed: ${src}`;
      }
      continue;
    }
    if (isForbiddenBindSource(src)) {
      return `Mounting critical host paths (/etc, /root, /boot, /proc, /sys, docker.sock) is not allowed`;
    }
  }
  return null;
}

/**
 * Parse Compose YAML and reject host-breakout directives.
 * Returns null when the file is acceptable.
 */
export function validateComposeYamlSafety(yaml: string, opts: ComposeSafetyOpts = {}): string | null {
  const parsed = parseComposeObject(yaml);
  if (!parsed.ok) return parsed.error;
  const services = asRecord(parsed.data.services);
  if (!services) return 'Compose YAML must define a top-level services: block';
  for (const [name, svc] of Object.entries(services)) {
    const err = inspectService(name, svc, opts);
    if (err) return err;
  }
  return null;
}

/** Infer validator vs managed policy from a compose file path. */
export function composeSafetyOptsForFile(filePath: string): ComposeSafetyOpts {
  const norm = filePath.replace(/\\/g, '/');
  const m = /\/validators\/([^/]+)\/(?:compose\.yml|docker-compose\.ya?ml)$/.exec(norm);
  if (!m) return { mode: 'managed' };
  const instDir = posixPath.dirname(norm);
  return {
    mode: 'validator',
    allowedHostPrefixes: [instDir, `${instDir}/data`],
  };
}

/** Re-read a compose file from disk and apply the same policy (compose up). */
export function validateComposeFileSafety(
  filePath: string,
  opts: ComposeSafetyOpts = {},
): string | null {
  if (!filePath || !existsSync(filePath)) return 'Compose file is missing';
  let body: string;
  try {
    body = readFileSync(filePath, 'utf8');
  } catch {
    return 'Compose file is unreadable';
  }
  return validateComposeYamlSafety(body, opts);
}
