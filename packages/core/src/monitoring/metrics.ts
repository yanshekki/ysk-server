import { tl } from 'ysk-server-shared';
/**
 * Host metrics snapshot for dashboard / predictive thresholds.
 * Disk mounts and process lists use real host commands (honest, no fake rows).
 */

import { cpus, freemem, loadavg, totalmem, uptime } from 'node:os';
import { readFileSync, existsSync } from 'node:fs';
import fs from 'node:fs';
import type { DiskMountDto, MetricsHistoryPointDto, MetricsSnapshotDto } from 'ysk-server-shared';
import type { HostExecutor } from '../host/executor.js';

export type DiskMount = DiskMountDto;
export type MetricsSnapshot = MetricsSnapshotDto;

const MAX_METRICS_HISTORY = 120;
const MIN_SAMPLE_GAP_MS = 2_000;
const metricsHistoryRing: MetricsHistoryPointDto[] = [];
let lastSampleMs = 0;

export function recordMetricsSample(snap: MetricsSnapshotDto, force = false): MetricsHistoryPointDto {
  const now = Date.now();
  const cpuCount = Math.max(1, snap.cpuCount || 1);
  const load1 = Number(snap.loadavg?.[0] ?? 0);
  const cpuLoadPct = Math.min(100, Math.max(0, Math.round((load1 / cpuCount) * 1000) / 10));
  const memUsedPct = Math.min(100, Math.max(0, Math.round((snap.memory?.usedRatio ?? 0) * 1000) / 10));
  const diskUsedPct =
    snap.disk?.usedRatio != null
      ? Math.min(100, Math.max(0, Math.round(snap.disk.usedRatio * 1000) / 10))
      : undefined;
  const point: MetricsHistoryPointDto = {
    at: snap.at || new Date(now).toISOString(),
    load1: Math.round(load1 * 100) / 100,
    cpuLoadPct,
    memUsedPct,
    ...(diskUsedPct != null ? { diskUsedPct } : {}),
  };
  if (!force && metricsHistoryRing.length > 0 && now - lastSampleMs < MIN_SAMPLE_GAP_MS) {
    metricsHistoryRing[metricsHistoryRing.length - 1] = point;
    return point;
  }
  lastSampleMs = now;
  metricsHistoryRing.push(point);
  if (metricsHistoryRing.length > MAX_METRICS_HISTORY) {
    metricsHistoryRing.splice(0, metricsHistoryRing.length - MAX_METRICS_HISTORY);
  }
  return point;
}

export function getMetricsHistory(limit = MAX_METRICS_HISTORY): MetricsHistoryPointDto[] {
  const n = Math.max(1, Math.min(MAX_METRICS_HISTORY, Math.floor(limit)));
  return metricsHistoryRing.slice(-n);
}

export function collectMetrics(diskPath = '/'): MetricsSnapshot {
  const total = totalmem();
  const free = freemem();
  const usedRatio = total > 0 ? 1 - free / total : 0;
  const load = loadavg();
  const alerts: string[] = [];
  if (usedRatio > 0.9) alerts.push('memory_high');
  if (load[0] > cpus().length * 2) alerts.push('load_high');

  let available: number | undefined;
  if (existsSync('/proc/meminfo')) {
    try {
      const meminfo = readFileSync('/proc/meminfo', 'utf8');
      const m = meminfo.match(/^MemAvailable:\s+(\d+)\s*kB/m);
      if (m) available = Number(m[1]) * 1024;
    } catch {
      /* ignore */
    }
  }

  let disk: MetricsSnapshot['disk'];
  try {
    const statfs = (
      fs as unknown as {
        statfsSync?: (p: string) => { blocks: number; bsize: number; bfree: number };
      }
    ).statfsSync;
    if (typeof statfs === 'function') {
      const s = statfs(diskPath);
      const dTotal = Number(s.blocks) * Number(s.bsize);
      const dFree = Number(s.bfree) * Number(s.bsize);
      const dUsed = dTotal > 0 ? 1 - dFree / dTotal : 0;
      disk = { path: diskPath, free: dFree, total: dTotal, usedRatio: dUsed };
      if (dUsed > 0.9) alerts.push('disk_high');
    }
  } catch {
    /* ignore */
  }

  return {
    at: new Date().toISOString(),
    loadavg: load,
    cpuCount: cpus().length,
    memory: { total, free, usedRatio, available },
    uptimeSec: uptime(),
    disk,
    alerts,
  };
}

/**
 * Parse `df -P -B1` output into mounts.
 * Skips tmpfs/devtmpfs/squashfs by default.
 */
export function parseDfOutput(
  stdout: string,
  opts?: { includePseudo?: boolean },
): DiskMount[] {
  const lines = stdout.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const out: DiskMount[] = [];
  for (const line of lines.slice(1)) {
    // Filesystem 1024-blocks Used Available Capacity Mounted on
    // With -B1: size in bytes
    const parts = line.split(/\s+/);
    if (parts.length < 6) continue;
    const mount = parts.slice(5).join(' ');
    const filesystem = parts[0];
    const size = Number(parts[1]);
    const used = Number(parts[2]);
    const avail = Number(parts[3]);
    if (!Number.isFinite(size) || size <= 0) continue;
    const fsLow = filesystem.toLowerCase();
    if (
      !opts?.includePseudo &&
      (fsLow.includes('tmpfs') ||
        fsLow.includes('devtmpfs') ||
        fsLow.includes('squashfs') ||
        fsLow === 'overlay' ||
        mount.startsWith('/snap'))
    ) {
      continue;
    }
    const usedRatio = size > 0 ? used / size : 0;
    out.push({
      filesystem,
      size,
      used,
      avail: Number.isFinite(avail) ? avail : Math.max(0, size - used),
      usedRatio,
      mount,
    });
  }
  return out;
}

/** Real multi-disk via df on host */
export async function collectDiskMounts(
  host: HostExecutor,
  opts?: { includePseudo?: boolean },
): Promise<{ mounts: DiskMount[]; notes: string[] }> {
  const notes: string[] = [];
  const r = await host.runCommand(['df', '-P', '-B1'], { timeoutMs: 8_000 });
  if (r.exitCode !== 0) {
    notes.push(tl('notes.auto.t0458', { v0: ((r.stderr || r.stdout).slice(0, 160)) }));
    return { mounts: [], notes };
  }
  const mounts = parseDfOutput(r.stdout, opts);
  if (!mounts.length) notes.push(tl('notes.auto.n0250'));
  return { mounts, notes };
}

/**
 * Full metrics with multi-disk when host available.
 */
export async function collectMetricsDeep(
  host: HostExecutor,
  diskPath = '/',
): Promise<MetricsSnapshot & { notes?: string[] }> {
  const base = collectMetrics(diskPath);
  const { mounts, notes } = await collectDiskMounts(host);
  const alerts = [...base.alerts];
  for (const m of mounts) {
    if (m.usedRatio > 0.9 && m.mount === '/') {
      if (!alerts.includes('disk_high')) alerts.push('disk_high');
    }
  }
  // Prefer root mount from df for primary disk if present
  const root = mounts.find((m) => m.mount === diskPath || m.mount === '/');
  const disk = root
    ? {
        path: root.mount,
        free: root.avail,
        total: root.size,
        usedRatio: root.usedRatio,
      }
    : base.disk;

  const snap: MetricsSnapshot & { notes?: string[] } = {
    ...base,
    disk,
    diskMounts: mounts,
    alerts,
    notes: notes.length ? notes : undefined,
  };
  recordMetricsSample(snap);
  snap.history = getMetricsHistory();
  return snap;
}
