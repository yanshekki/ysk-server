/**
 * Dashboard feature — parallel bootstrap with SWR cache so returning to '/'
 * renders instantaneously without a 10-request sequential waterfall.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HealthResponse } from 'ysk-server-shared';
import { peekQueryCache, setQueryCache } from '../../shared/lib/query-cache';
import { dashboardApi } from './api';

type DashboardSnapshotCache = {
  health: HealthResponse | null;
  audit: Array<Record<string, unknown>>;
  metrics: Record<string, unknown> | null;
  projects: Array<{ id: string; name: string; processStatus?: string; port?: number; status?: string }>;
  backups: number;
  expiringCerts: Array<{ domain: string; expires_at: string; days: number }>;
  summary: Record<string, unknown> | null;
  readiness: {
    productionReady: boolean;
    mode: string;
    summary: string[];
    score: { ready: number; degraded: number; missing: number; total: number };
  } | null;
  notifications: Array<{
    id: string;
    level: 'critical' | 'warn' | 'info';
    title: string;
    body: string;
    href?: string;
    source: string;
    at: string;
  }>;
  notifCounts: { critical: number; warn: number; info: number };
  applyAudit: {
    summary: { ok: number; warn: number; bad: number; total: number };
    findings: Array<{
      kind: string;
      id?: string;
      name: string;
      apply_status?: string;
      issue?: string;
      severity: string;
      href?: string;
    }>;
  } | null;
};

export function useDashboard() {
  const { i18n, t } = useTranslation();
  const cacheKey = `dashboard:bootstrap:${i18n.language}`;
  const cached = peekQueryCache<DashboardSnapshotCache>(cacheKey);

  const [health, setHealth] = useState<HealthResponse | null>(cached?.health ?? null);
  const [audit, setAudit] = useState<Array<Record<string, unknown>>>(cached?.audit ?? []);
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(cached?.metrics ?? null);
  const [projects, setProjects] = useState<DashboardSnapshotCache['projects']>(
    cached?.projects ?? [],
  );
  const [backups, setBackups] = useState(cached?.backups ?? 0);
  const [expiringCerts, setExpiringCerts] = useState<DashboardSnapshotCache['expiringCerts']>(
    cached?.expiringCerts ?? [],
  );
  const [summary, setSummary] = useState<Record<string, unknown> | null>(cached?.summary ?? null);
  const [readiness, setReadiness] = useState<DashboardSnapshotCache['readiness']>(
    cached?.readiness ?? null,
  );
  const [notifications, setNotifications] = useState<DashboardSnapshotCache['notifications']>(
    cached?.notifications ?? [],
  );
  const [notifCounts, setNotifCounts] = useState(
    cached?.notifCounts ?? { critical: 0, warn: 0, info: 0 },
  );
  const [applyAudit, setApplyAudit] = useState<DashboardSnapshotCache['applyAudit']>(
    cached?.applyAudit ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const soft = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
        try {
          return await fn();
        } catch {
          return undefined;
        }
      };

      try {
        const [h, a, m, p, b, s, sum, r, n, aa] = await Promise.all([
          soft(() => dashboardApi.health()),
          soft(() => dashboardApi.audit()),
          soft(() => dashboardApi.metrics()),
          soft(() => dashboardApi.projects()),
          soft(() => dashboardApi.backups()),
          soft(() => dashboardApi.sslBindings()),
          soft(() => dashboardApi.summary()),
          soft(() => dashboardApi.readiness()),
          soft(() => dashboardApi.notifications()),
          soft(() => dashboardApi.applyAudit()),
        ]);

        if (cancelled) return;

        if (h) {
          setHealth(h);
          setError(null);
        } else {
          setError(
            t('errors.http.apiUnreachable', { defaultValue: t('common.loadFailed') }),
          );
        }

        const nextAudit = a?.items ? a.items.slice(0, 12) : [];
        if (a?.items) setAudit(nextAudit);

        if (m) setMetrics(m);

        const nextProjects = p?.items ? p.items.slice(0, 12) : [];
        if (p?.items) setProjects(nextProjects);

        const nextBackups = b?.items ? b.items.length : 0;
        if (b?.items) setBackups(nextBackups);

        let nextExpiring: DashboardSnapshotCache['expiringCerts'] = [];
        if (s?.items) {
          const now = Date.now();
          nextExpiring = (s.items ?? [])
            .filter((c) => c.expires_at)
            .map((c) => {
              const ts = new Date(String(c.expires_at)).getTime();
              const days = Math.floor((ts - now) / (86400 * 1000));
              return { domain: c.domain, expires_at: String(c.expires_at), days };
            })
            .filter((c) => c.days <= 30)
            .sort((x, y) => x.days - y.days);
          setExpiringCerts(nextExpiring);
        }

        if (sum) setSummary(sum);

        let nextReadiness: DashboardSnapshotCache['readiness'] = null;
        if (
          r &&
          r.score &&
          typeof r.score.ready === 'number' &&
          Array.isArray(r.summary)
        ) {
          nextReadiness = r;
          setReadiness(r);
        }

        const nextNotifs = n?.items ?? [];
        const nextNotifCounts = n?.counts ?? { critical: 0, warn: 0, info: 0 };
        if (n) {
          setNotifications(nextNotifs);
          setNotifCounts(nextNotifCounts);
        }

        let nextApplyAudit: DashboardSnapshotCache['applyAudit'] = null;
        if (aa?.summary) {
          nextApplyAudit = {
            summary: aa.summary,
            findings: (aa.findings ?? []).filter((f) => f.severity !== 'ok').slice(0, 12),
          };
          setApplyAudit(nextApplyAudit);
        }

        if (h) {
          setQueryCache<DashboardSnapshotCache>(cacheKey, {
            health: h,
            audit: nextAudit,
            metrics: m ?? null,
            projects: nextProjects,
            backups: nextBackups,
            expiringCerts: nextExpiring,
            summary: sum ?? null,
            readiness: nextReadiness,
            notifications: nextNotifs,
            notifCounts: nextNotifCounts,
            applyAudit: nextApplyAudit,
          });
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : t('common.error', { defaultValue: 'Error' }));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cacheKey, i18n.language, t]);

  return {
    health,
    audit,
    metrics,
    projects,
    backups,
    expiringCerts,
    summary,
    readiness,
    notifications,
    notifCounts,
    applyAudit,
    error,
    loading,
  };
}
