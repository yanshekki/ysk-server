/**
 * Shared runtime page — Node / Python / Go / Rust
 * Probe + install + panel tuning (env → deploy / systemd).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageGuide,
  Alert,
  Badge,
  Button,
  Card,
  CardSection,
  CheckboxField,
  DescriptionList,
  FeaturePageLayout,
  Field,
  FormActions,
  FormHint,
  FormLayout,
  OpsResultPanel,
  PresetChips,
  SegRadio,
  ConfirmDialog,
  PageTabs,
  RuntimeWorkspaceBar,
  buttonClassName } from '../../shared/components/ui';
import { Link, useSearchParams } from 'react-router-dom';
import type { OpsResultLike } from '../../shared/components/ui';
import { systemApi } from '../../features/system';
import { useFeatureAction } from '../../features/system/useFeatureAction';
import { useOpsStreamOptional } from '../../shared/ops-stream/OpsStreamContext';
import { usePageTab } from '../../shared/hooks/usePageTab';
import { useTranslation } from 'react-i18next';
import i18n from '../../shared/lib/i18n';
import { hostSatisfiesTarget } from '../../features/runtimes/install-state';
import { RuntimePm2Panel } from '../../features/runtimes/RuntimePm2Panel';
import { RuntimeSoftwarePanel } from '../../features/runtimes/RuntimeSoftwarePanel';
import { bindInput } from '../bind-handlers';

export type HostingRuntimeKind =
  | 'node'
  | 'php'
  | 'python'
  | 'go'
  | 'rust'
  | 'java'
  | 'kotlin'
  | 'bun';
type TuningKind = 'node' | 'python' | 'go' | 'rust';

/** Display meta only — version lists come from software/versions API (never hardcode pins). */
const META: Record<
  HostingRuntimeKind,
  {
    title: string;
    /** Offline placeholder until discovery returns */
    defaultVersion: string;
    installLabelKey: string;
    bannerTitle: string;
  }
> = {
  node: {
    title: 'Node.js',
    defaultVersion: '20',
    installLabelKey: 'runtime.installNodeLabel',
    bannerTitle: i18n.t('runtime.nodeMissing') },
  php: {
    title: 'PHP',
    defaultVersion: '8.2',
    installLabelKey: 'runtime.installPhpLabel',
    bannerTitle: i18n.t('runtime.phpMissing') },
  python: {
    title: 'Python',
    defaultVersion: '3.12',
    installLabelKey: 'runtime.installPythonLabel',
    bannerTitle: i18n.t('runtime.pythonMissing') },
  go: {
    title: 'Go',
    defaultVersion: '1.22',
    installLabelKey: 'runtime.installGoLabel',
    bannerTitle: i18n.t('runtime.goMissing') },
  rust: {
    title: 'Rust',
    defaultVersion: 'stable',
    installLabelKey: 'runtime.installRustLabel',
    bannerTitle: i18n.t('runtime.rustMissing') },
  java: {
    title: 'Java',
    defaultVersion: '21',
    installLabelKey: 'runtime.installJavaLabel',
    bannerTitle: i18n.t('runtime.javaMissing') },
  kotlin: {
    title: 'Kotlin',
    defaultVersion: '2.1.0',
    installLabelKey: 'runtime.installKotlinLabel',
    bannerTitle: i18n.t('runtime.kotlinMissing') },
  bun: {
    title: 'Bun',
    defaultVersion: 'latest',
    installLabelKey: 'runtime.installBunLabel',
    bannerTitle: i18n.t('runtime.bunMissing') } };

export function runtimeTabsForKind(kind: HostingRuntimeKind): readonly string[] {
  const list: string[] = ['overview', 'software'];
  if (kind === 'node' || kind === 'bun') list.push('processes');
  if (isTuningKind(kind)) list.push('tuning');
  list.push('about');
  return list;
}

type TuningGroup = {
  id: string;
  title: string;
  fields: Array<{
    key: string;
    label: string;
    type: string;
    default: string | number | boolean;
    hint?: string;
    options?: Array<{ value: string; label: string }>;
  }>;
};

export function isTuningKind(k: HostingRuntimeKind): k is TuningKind {
  return k === 'node' || k === 'python' || k === 'go' || k === 'rust';
}

/** Map ?version= from software hub to a panel-supported pin when possible. */
export function pickSupportedVersion(
  wanted: string,
  supported: string[],
  fallback: string,
): string {
  const w = wanted.trim().replace(/^v/i, '');
  if (!w || !supported.length) return fallback;
  if (supported.includes(w)) return w;
  // Major-only remote (e.g. 24) → highest panel pin with same major, else highest pin
  const major = w.split('.')[0] ?? w;
  const sameMajor = supported.filter(
    (s) => s === major || s.startsWith(`${major}.`) || (!s.includes('.') && s === major),
  );
  if (sameMajor.length) {
    return sameMajor.reduce((a, b) => {
      const pa = a.split(/[.+]/).map((x) => parseInt(x, 10) || 0);
      const pb = b.split(/[.+]/).map((x) => parseInt(x, 10) || 0);
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pb[i] ?? 0) - (pa[i] ?? 0);
        if (d !== 0) return d > 0 ? b : a;
      }
      return b;
    });
  }
  // Rolling channels
  if (supported.includes('stable') && /stable|latest/i.test(w)) return 'stable';
  if (supported.includes('latest') && /latest|stable/i.test(w)) return 'latest';
  return fallback;
}

export function isRustupDefaultMissingText(text: string | null | undefined): boolean {
  const s = String(text ?? '');
  return (
    /no default toolchain/i.test(s) ||
    /rustup could not choose a version/i.test(s) ||
    /no default is configured/i.test(s) ||
    /wasn't specified|was not specified/i.test(s) ||
    /error: rustup/i.test(s)
  );
}

export function looksLikeBinaryPath(text: string | null | undefined): boolean {
  const s = String(text ?? '').trim();
  return Boolean(s) && (s.startsWith('/') || /^[A-Za-z]:[\\/]/.test(s));
}

export function looksLikeVersionBanner(text: string | null | undefined): boolean {
  const s = String(text ?? '').trim();
  if (!s || looksLikeBinaryPath(s)) return false;
  if (/^(info:|error:|rustc |cargo |go version|openjdk|kotlin |php |python )/i.test(s)) {
    return true;
  }
  return /^v?\d+\.\d+/.test(s) && !s.includes('/');
}

export function runtimePinOnHost(
  pin: string,
  installed: string[],
  hostRaw?: string,
): boolean {
  const p = String(pin ?? '').trim();
  if (!p) return false;
  if (installed.some((v) => hostSatisfiesTarget(v, p) || hostSatisfiesTarget(p, v))) {
    return true;
  }
  if (hostSatisfiesTarget(hostRaw, p)) return true;
  if (/^(latest|stable|nightly|current)$/i.test(p)) {
    if (installed.length > 0) return true;
    const h = String(hostRaw ?? '').trim();
    return Boolean(h) && /\d/.test(h) && !isRustupDefaultMissingText(h);
  }
  return false;
}

export function GenericRuntimePage({ kind }: { kind: HostingRuntimeKind }) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const meta = META[kind];
  const tabs = useMemo(() => runtimeTabsForKind(kind), [kind]);
  const [tab, setTab] = usePageTab(tabs, 'overview');
  const [version, setVersion] = useState(meta.defaultVersion);
  const [probe, setProbe] = useState<Record<string, unknown> | null>(null);
  const [probeReady, setProbeReady] = useState(false);
  const [catalog, setCatalog] = useState<TuningGroup[]>([]);
  const [values, setValues] = useState<Record<string, string | number | boolean>>({});
  const [extraEnv, setExtraEnv] = useState('');
  const [envPreview, setEnvPreview] = useState<Record<string, string>>({});
  const [tuningLoaded, setTuningLoaded] = useState(false);
  const [plugins, setPlugins] = useState<string[]>([]);
  const [pluginsRefreshToken, setPluginsRefreshToken] = useState(0);
  const [versionStatus, setVersionStatus] = useState<{
    latestVersion?: string;
    currentVersion?: string;
    upgradable?: boolean;
    candidates: Array<{ version: string; label: string }>;
    source?: string;
    notes?: string[];
  } | null>(null);
  const { busy, error, result, msg, run, setMsg, setError } = useFeatureAction();
  const stream = useOpsStreamOptional();

  // Reset plugin picks when switching runtime kind
  useEffect(() => {
    setPlugins([]);
    setVersionStatus(null);
    if (!tabs.includes(tab)) setTab('overview');
  }, [kind, tabs, tab, setTab]);

  // Dynamic upstream versions (no hardcoded chip list)
  useEffect(() => {
    let cancelled = false;
    void systemApi
      .softwareVersions({ id: kind, refresh: false })
      .then((h) => {
        if (cancelled) return;
        const candidates = (h.candidates ?? []).map((c) => ({
          version: c.version,
          label: c.label }));
        setVersionStatus({
          latestVersion: h.latestVersion,
          currentVersion: h.currentVersion,
          upgradable: h.upgradable,
          candidates,
          source: h.source,
          notes: h.notes });
        /* Do not pick the newest candidate before host probe finishes. */
      })
      .catch(() => {
        if (!cancelled) setVersionStatus(null);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, searchParams]);

  const refresh = useCallback(async () => {
    try {
      const r = (await systemApi.runtimes()) as Record<string, unknown>;
      setProbe(r);
      const pd = r.panelDefaults as Record<string, string> | undefined;
      if (pd && pd[kind]) setPanelDefault(String(pd[kind]));
    } catch {
      setProbe({});
    } finally {
      setProbeReady(true);
    }
  }, [kind]);

  const loadTuning = useCallback(async () => {
    if (!isTuningKind(kind)) return;
    const r = await systemApi.runtimeTuningGet(kind, version);
    setCatalog(r.catalog);
    setValues({ ...r.settings.values });
    setExtraEnv(
      Object.entries(r.settings.env ?? {})
        .map(([k, v]) => `${k}=${v}`)
        .join('\n'),
    );
    setEnvPreview(r.envPreview ?? {});
    setTuningLoaded(true);
  }, [kind, version]);

  useEffect(() => {
    // Offline placeholder only until discovery returns; discovery overwrites with latest
    setVersion(meta.defaultVersion);
    setVersionStatus(null);
    setProbe(null);
    setProbeReady(false);
    setTuningLoaded(false);
    void refresh();
  }, [kind, meta.defaultVersion, refresh]);

  // Software hub / deep-link → ?version= (accept any shape-valid pin from discovery)
  useEffect(() => {
    const raw = searchParams.get('version');
    if (!raw) return;
    const supported = [
      ...(versionStatus?.candidates.map((c) => c.version) ?? []),
      ...((probe?.supported as Record<string, string[]> | undefined)?.[kind] ??
        []),
    ];
    setVersion(pickSupportedVersion(raw, supported, raw || meta.defaultVersion));
  }, [
    searchParams,
    kind,
    meta.defaultVersion,
    versionStatus?.candidates,
    probe?.supported,
  ]);

  useEffect(() => {
    if (tab === 'tuning' && isTuningKind(kind)) {
      void loadTuning().catch((e) =>
        setError(e instanceof Error ? e.message : t('runtime.tuneLoadFailed')),
      );
    }
  }, [tab, kind, version, loadTuning, setError]);

  const probeData = useMemo(() => {
    const p = probe?.probe as Record<string, unknown> | undefined;
    const supported = probe?.supported as Record<string, string[]> | undefined;
    const items = (p?.[kind] as Array<Record<string, unknown>> | undefined) ?? [];
    const available = items.filter((i) => i.available).map((i) => String(i.version));
    const hostKey =
      kind === 'node'
        ? 'hostNode'
        : kind === 'php'
          ? 'hostPhp'
          : kind === 'python'
            ? 'hostPython'
            : kind === 'go'
              ? 'hostGo'
              : kind === 'rust'
                ? 'hostRust'
                : kind === 'java'
                  ? 'hostJava'
                  : kind === 'kotlin'
                    ? 'hostKotlin'
                    : kind === 'bun'
                      ? 'hostBun'
                      : 'hostRust';
    const hostRaw = p?.[hostKey] != null ? String(p[hostKey]) : '';
    return {
      items,
      available,
      host: hostRaw || '—',
      hostRaw,
      supported:
        versionStatus?.candidates.map((c) => c.version).filter(Boolean) ??
        supported?.[kind] ??
        [],
      notes: Array.isArray(p?.notes) ? (p!.notes as string[]) : [] };
  }, [probe, kind, versionStatus?.candidates]);

  /** Host path unsafe for project systemd user (mirrors core isProjectUserExecutablePath). */
  const nodePathSafety = useMemo(() => {
    if (kind !== 'node' && kind !== 'bun') return null;
    const path = (probeData.hostRaw || '').trim();
    const unsafe =
      Boolean(path) &&
      (path.startsWith('/root/') ||
        path.includes('/.hermes/') ||
        /\/\.(nvm|fnm|volta)\//.test(path) ||
        path.includes('/.local/share/fnm/'));
    const yskLike = /\/usr\/local\/ysk\/(node|bun)\//.test(path);
    // Only real probe counts as installed — never softwareVersions record
    const hasAvailable = probeData.available.length > 0;
    if (unsafe) {
      return { tone: 'warn' as const, kind: 'unsafe' as const, path };
    }
    if (!hasAvailable && !yskLike) {
      return { tone: 'info' as const, kind: 'yskMissing' as const, path: path || '—' };
    }
    if (yskLike || (hasAvailable && path && !unsafe)) {
      return { tone: 'ok' as const, kind: 'ok' as const, path };
    }
    return null;
  }, [kind, probeData.hostRaw, probeData.available.length]);

  const multiVersion = kind === 'go' || kind === 'rust';
  /** Control-plane pin only — never treat as "installed" without probe. */
  const recordedPin =
    versionStatus?.currentVersion != null
      ? String(versionStatus.currentVersion).replace(/^v/i, '')
      : '';
  const recordedButProbeEmpty =
    probeReady && Boolean(recordedPin) && probeData.available.length === 0;

  const rustupDefaultMissing =
    kind === 'rust' &&
    (isRustupDefaultMissingText(probeData.hostRaw) ||
      probeData.items.some(
        (i) =>
          isRustupDefaultMissingText(
            i.versionOutput != null ? String(i.versionOutput) : '',
          ) ||
          (Array.isArray(i.notes) &&
            i.notes.some((n) => isRustupDefaultMissingText(String(n)))),
      ));
  const hostDisplay = !probeReady
    ? t('runtime.probing')
    : rustupDefaultMissing || looksLikeVersionBanner(probeData.hostRaw)
      ? rustupDefaultMissing
        ? t('runtime.rustupDefaultMissingShort')
        : looksLikeVersionBanner(probeData.hostRaw) && !looksLikeBinaryPath(probeData.hostRaw)
          ? probeData.available[0] || t('runtime.hostDefaultError')
          : probeData.host
      : probeData.host;
  const binaryPathDisplay = (() => {
    if (!probeReady) return t('runtime.probing');
    const fromItem = probeData.items.find(
      (i) => i.available && looksLikeBinaryPath(String(i.resolvedPath ?? '')),
    );
    if (fromItem?.resolvedPath) return String(fromItem.resolvedPath);
    if (looksLikeBinaryPath(probeData.hostRaw)) return probeData.hostRaw;
    return t('runtime.noBinaryPath');
  })();
  const targetOnHost = runtimePinOnHost(
    version,
    probeData.available,
    rustupDefaultMissing ? '' : probeData.hostRaw,
  );
  const showTargetMissing = probeReady && Boolean(version) && !targetOnHost;

  const [defaultConfirmOpen, setDefaultConfirmOpen] = useState(false);
  const [uninstallConfirmOpen, setUninstallConfirmOpen] = useState(false);
  const [uninstallTarget, setUninstallTarget] = useState<string | null>(null);
  const [panelDefault, setPanelDefault] = useState<string | null>(null);

  const runSwitchDefault = useCallback(
    (targetVersion: string) =>
      void run(async () => {
        const r = await systemApi.runtimeSwitch({
          kind: kind as
            | 'go'
            | 'rust'
            | 'node'
            | 'bun'
            | 'php'
            | 'python'
            | 'java'
            | 'kotlin',
          version: targetVersion,
        });
        await refresh();
        setPluginsRefreshToken((n) => n + 1);
        return r as OpsResultLike;
      }, t('runtime.switchDefaultBtn', { version: targetVersion })),
    [kind, run, refresh, t],
  );

  const runSetPanelDefault = useCallback(
    (targetVersion: string) =>
      void run(async () => {
        const r = await systemApi.setRuntimePanelDefault({
          kind,
          version: targetVersion,
        });
        setPanelDefault(targetVersion);
        return {
          ok: Boolean(r.ok),
          notes: [t('runtime.panelDefaultSaved', { version: targetVersion })],
        } as OpsResultLike;
      }, t('runtime.panelDefaultSaved', { version: targetVersion })),
    [kind, run, t],
  );

  const runUninstallVersion = useCallback(
    (targetVersion: string) =>
      void run(async () => {
        const r = await systemApi.runtimeUninstall({
          kind: kind as
            | 'go'
            | 'rust'
            | 'node'
            | 'bun'
            | 'php'
            | 'python'
            | 'java'
            | 'kotlin',
          version: targetVersion,
        });
        await refresh();
        setPluginsRefreshToken((n) => n + 1);
        return r as OpsResultLike;
      }, t('runtime.uninstallVersionDone', { version: targetVersion })),
    [kind, run, refresh, t],
  );

  const runInstallVersion = useCallback(
    (targetVersion?: string) => {
      const ver = targetVersion || version;
      if (targetVersion) setVersion(targetVersion);
      void run(async () => {
        const label = t(meta.installLabelKey, { v: ver });
        const started = stream?.begin({ kind: 'runtime', title: label });
        try {
          const r = await systemApi.runtimeInstallStream(
            {
              kind,
              version: ver,
              install: true,
              plugins,
            },
            {
              onLog: (line) => {
                if (started && stream) stream.appendLog(started.id, line);
              },
              signal: started?.signal,
            },
          );
          if (started && stream) {
            stream.finish(started.id, {
              ok: r.ok !== false && !r.blocked,
              error: r.blockMessage,
              toast: false,
            });
          }
          await refresh();
          setPluginsRefreshToken((n) => n + 1);
          return r as OpsResultLike;
        } catch (e) {
          if (started && stream) {
            stream.finish(started.id, {
              ok: false,
              cancelled: Boolean(started.signal.aborted),
              error: e instanceof Error ? e.message : String(e),
              toast: false,
            });
          }
          throw e;
        }
      }, t(meta.installLabelKey, { v: ver }));
    },
    [kind, version, plugins, run, refresh, t, meta.installLabelKey, stream],
  );

  const parseExtraEnv = (): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const line of extraEnv.split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq <= 0) continue;
      out[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
    return out;
  };

  const setValue = (key: string, v: string | number | boolean) => {
    setValues((prev) => ({ ...prev, [key]: v }));
  };

  return (
    <FeaturePageLayout
      title={meta.title}
      status={{
        pill: (() => {
          if (!probeReady) {
            return { label: t('runtime.probing'), tone: 'neutral' as const };
          }
          if (probeData.available.length) {
            return {
              label: t('runtime.availableCount', { n: probeData.available.length }),
              tone: 'ok' as const };
          }
          // Never show "recorded installed" as ready — probe empty = not detected
          return { label: t('runtime.notDetected'), tone: 'warn' as const };
        })(),
        items: [
          {
            label: t('runtime.installedLabel'),
            value: !probeReady
              ? t('runtime.probing')
              : probeData.available.length
                ? probeData.available[0]
                : t('runtime.notDetected'),
            hint: t('runtime.installedHint'),
          },
          {
            label: t('common.target'),
            value: version || '—',
            tone: showTargetMissing ? ('warn' as const) : undefined,
            hint: showTargetMissing
              ? t('runtime.targetMissingHint', { version })
              : t('runtime.targetHint'),
          },
          {
            label: t('runtime.panelDefaultLabel'),
            value: panelDefault || t('runtime.panelDefaultNone'),
            hint: t('runtime.panelDefaultHint'),
          },
          ...(isTuningKind(kind)
            ? [{ label: t('runtime.tune'), value: tuningLoaded ? t('runtime.loadedShort') : '—' }]
            : []),
          {
            label: t('common.host'),
            value: hostDisplay || '—',
            tone: rustupDefaultMissing ? ('danger' as const) : undefined,
          },
          {
            label: t('runtime.binaryPath'),
            value: nodePathSafety?.path && looksLikeBinaryPath(nodePathSafety.path)
              ? nodePathSafety.path
              : binaryPathDisplay,
          },
        ] }}
      actions={<>
          <Button
            variant="secondary"
            size="sm"
            loading={busy}
            onClick={() => {
              setError(null);
              setMsg(null);
              void run(async () => {
                const r = (await systemApi.runtimes()) as Record<string, unknown>;
                setProbe(r);
                return { ok: true, notes: [t('common.probed')], ...r } as unknown as OpsResultLike;
              }, t('common.probed'));
            }}
          >
            {t('common.reprobe')}
          </Button>
          <Link to="/projects" className={buttonClassName({ variant: 'ghost', size: 'sm' })}>
            {t('common.project')}
          </Link>
        </>
      }
    >
      <RuntimeWorkspaceBar />
      {error ? <Alert variant="error">{error}</Alert> : null}
      {nodePathSafety?.kind === 'unsafe' ? (
        <Alert variant="warn">
          <strong>{t('runtime.nodePathUnsafeTitle')}</strong>{' '}
          {t('runtime.nodePathUnsafe', { path: nodePathSafety.path })}
        </Alert>
      ) : null}
      {nodePathSafety?.kind === 'yskMissing' ? (
        <Alert variant="info">
          <strong>
            {kind === 'node'
              ? t('runtime.nodePathYskMissingTitle')
              : t('runtime.managedPathMissingTitle', { name: meta.title })}
          </strong>{' '}
          {kind === 'node'
            ? t('runtime.nodePathYskMissing', { version: version || '…' })
            : t('runtime.managedPathMissing', { version: version || '…', name: meta.title })}
        </Alert>
      ) : null}
      {recordedButProbeEmpty ? (
        <Alert variant="warn">
          {t('runtime.recordedButProbeEmpty', { v: recordedPin })}{' '}
          <Button
            variant="secondary"
            size="sm"
            className="u-ml-2"
            onClick={() => setTab('software')}
          >
            {t('runtime.installRecordedCta', { v: recordedPin })}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="u-ml-2"
            loading={busy}
            onClick={() => {
              void run(async () => {
                const r = await systemApi.softwareVersions({
                  id: kind,
                  refresh: true,
                });
                setVersionStatus({
                  latestVersion: r.latestVersion,
                  currentVersion: r.currentVersion,
                  upgradable: r.upgradable,
                  candidates: (r.candidates ?? []).map((c) => ({
                    version: c.version,
                    label: c.label,
                  })),
                  source: r.source,
                  notes: r.notes,
                });
                const pr = (await systemApi.runtimes()) as Record<string, unknown>;
                setProbe(pr);
                return {
                  ok: true,
                  notes: [t('runtime.rebuiltFromHost')],
                };
              }, t('runtime.rebuiltFromHost'));
            }}
          >
            {t('runtime.rebuildFromHost')}
          </Button>
        </Alert>
      ) : null}
      {rustupDefaultMissing ? (
        <Alert variant="warn">
          <strong>{t('runtime.rustupDefaultMissingTitle')}</strong>{' '}
          {t('runtime.rustupDefaultMissing')}{' '}
          <Button
            variant="secondary"
            size="sm"
            className="u-ml-2"
            loading={busy}
            onClick={() => {
              const target =
                probeData.available.find((v) => v === 'stable') ||
                probeData.available[0] ||
                'stable';
              setVersion(target);
              setDefaultConfirmOpen(true);
            }}
          >
            {t('runtime.rustupSetDefaultHint')}
          </Button>
        </Alert>
      ) : null}
      {showTargetMissing && !recordedButProbeEmpty && !rustupDefaultMissing ? (
        <Alert variant="warn">{t('runtime.targetMissingHint', { version })}</Alert>
      ) : null}
      <PageTabs
        tabs={[
          { id: 'overview', label: t('runtime.overview') },
          { id: 'software', label: t('runtime.tabSoftware') },
          ...(kind === 'node' || kind === 'bun'
            ? [{ id: 'processes', label: t('runtime.tabProcesses') }]
            : []),
          ...(isTuningKind(kind) ? [{ id: 'tuning', label: t('runtime.tabTune') }] : []),
          { id: 'about', label: t('common.about') },
        ]}
        active={tab}
        onChange={setTab}
        variant="scroll"
      >
        {tab === 'processes' && (kind === 'node' || kind === 'bun') ? (
          <div className="tab-panel">
            <RuntimePm2Panel runtimes="node,bun" />
          </div>
        ) : null}
        {tab === 'overview' ? (
          <div className="tab-panel">
            <Card>
              <CardSection title={t('runtime.probeResult')} description={t('runtime.probeReadonly')}>
                <DescriptionList
                  columns={2}
                  items={[
                    {
                      label: t('runtime.hostDefault'),
                      value: rustupDefaultMissing ? (
                        <Badge tone="danger">{hostDisplay}</Badge>
                      ) : (
                        hostDisplay
                      ),
                    },
                    {
                      label: t('runtime.panelSupport'),
                      value: probeData.supported.join(', ') || '—',
                    },
                    {
                      label: t('ssl.status.ready'),
                      value: probeData.available.length ? (
                        <span className="u-flex-gap u-flex-wrap">
                          {probeData.available.map((v, i) => {
                            const pin =
                              kind === 'bun' && /^(latest|stable)$/i.test(v)
                                ? probeData.hostRaw.match(/(\d+\.\d+[\w.-]*)/)?.[1]
                                : undefined;
                            const extra =
                              pin && !probeData.available.includes(pin)
                                ? ` · ${pin}`
                                : '';
                            return (
                              <span key={v}>
                                {i > 0 ? <span className="muted"> · </span> : null}
                                <Badge tone="ok">{`${v}${extra}`}</Badge>
                              </span>
                            );
                          })}
                        </span>
                      ) : (
                        t('runtime.notDetectedYet')
                      ),
                    },
                  ]}
                />
                {probeData.items.length > 0 ? (
                  <ul className="list-plain list-spaced u-mt-3">
                    {probeData.items
                      .filter((i) => i.available)
                      .map((i) => {
                        const rawOut =
                          i.versionOutput != null ? String(i.versionOutput) : '';
                        const outText = isRustupDefaultMissingText(rawOut)
                          ? t('runtime.rustupDefaultMissingShort')
                          : rawOut.replace(/^info:\s*/i, '');
                        return (
                          <li key={String(i.version)}>
                            <strong>{String(i.version)}</strong>{' '}
                            <Badge tone="ok">{t('common.available')}</Badge>
                            {i.active ||
                            hostSatisfiesTarget(
                              probeData.hostRaw,
                              String(i.version ?? ''),
                            ) ? (
                              <Badge tone="ok">{t('runtime.activeDefault')}</Badge>
                            ) : null}
                            {i.resolvedPath ? (
                              <span className="muted u-text-sm">
                                {' '}
                                · {String(i.resolvedPath)}
                              </span>
                            ) : null}
                            {outText ? (
                              <span className="muted u-text-sm"> · {outText}</span>
                            ) : null}
                          </li>
                        );
                      })}
                    {probeData.items.some((i) => !i.available) ? (
                      <li>
                        <Badge tone="neutral">{t('runtime.notFound')}</Badge>{' '}
                        {t('runtime.uninstalledCountHint', {
                          n: probeData.items.filter((i) => !i.available).length,
                        })}{' '}
                        <button
                          type="button"
                          className="linkish"
                          onClick={() => setTab('software')}
                        >
                          {t('runtime.install')}
                        </button>
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p className="muted u-mt-2">{t('runtime.pressReprobeHost')}</p>
                )}
                <FormHint>
                  {t('runtime.overviewSoftwareHint')}{' '}
                  <button
                    type="button"
                    className="linkish"
                    onClick={() => setTab('software')}
                  >
                    {t('runtime.tabSoftware')}
                  </button>
                </FormHint>
              </CardSection>
            </Card>
          </div>
        ) : null}

        {tab === 'software' ? (
          <RuntimeSoftwarePanel
            kind={kind}
            title={meta.title}
            bannerTitle={meta.bannerTitle}
            version={version}
            onVersionChange={setVersion}
            supported={
              probeData.supported.length
                ? probeData.supported
                : version
                  ? [version]
                  : []
            }
            available={probeData.available}
            hostRaw={probeData.hostRaw}
            hostDisplay={probeData.host}
            items={probeData.items}
            multiVersion={multiVersion}
            panelDefault={panelDefault}
            busy={busy}
            plugins={plugins}
            onPluginsChange={setPlugins}
            pluginsRefreshToken={pluginsRefreshToken}
            installLabel={t(meta.installLabelKey, { v: version })}
            onInstall={runInstallVersion}
            onSetHostDefault={(v) => {
              setVersion(v);
              setDefaultConfirmOpen(true);
            }}
            onSetPanelDefault={runSetPanelDefault}
            onUninstallVersion={(v) => {
              setUninstallTarget(v);
              setUninstallConfirmOpen(true);
            }}
            onReprobe={() => {
              setError(null);
              setMsg(null);
              void run(async () => {
                const r = (await systemApi.runtimes()) as Record<string, unknown>;
                setProbe(r);
                return { ok: true, notes: [t('common.probed')] } as OpsResultLike;
              }, t('common.probed'));
            }}
            onStackLifecycleDone={() => void refresh()}
            remoteHint={
              versionStatus?.latestVersion ? (
                <FormHint>
                  {t('runtime.remoteNewerHint', {
                    remote: versionStatus.latestVersion,
                    current: probeData.available.join(', ') || probeData.hostRaw || '—',
                    panel: probeData.available.join(', ') || probeData.hostRaw || '—',
                    source: versionStatus.source
                      ? t('runtime.remoteSourceSuffix', {
                          source: versionStatus.source,
                        })
                      : '',
                  })}
                </FormHint>
              ) : null
            }
          />
        ) : null}

        {tab === 'tuning' && isTuningKind(kind) ? (
          <div className="tab-panel">
            <Card>
              <CardSection
                title={t('runtime.panelTune')}
                description={t('runtime.panelTuneDesc')}
              >
                <FormLayout columns={2}>
                  <Field
                    label={t('runtime.bindVersion')}
                    htmlFor={`tune-${kind}-ver`}
                    flush
                    hint={
                      showTargetMissing
                        ? t('runtime.targetMissingHint', { version })
                        : undefined
                    }
                  >
                    {(() => {
                      const vers = probeData.supported.length
                        ? probeData.supported
                        : version
                          ? [version]
                          : [];
                      const opt = (v: string) => {
                        const onHost = runtimePinOnHost(
                          v,
                          probeData.available,
                          rustupDefaultMissing ? '' : probeData.hostRaw,
                        );
                        return {
                          value: v,
                          label: onHost ? v : `${v} · ${t('runtime.needsInstall')}`,
                          hint: onHost ? undefined : t('runtime.needsInstallHint'),
                          onHost,
                        };
                      };
                      if (vers.length <= 8) {
                        return (
                          <SegRadio
                            name={`tune-${kind}-ver`}
                            aria-label={t('runtime.bindVersion')}
                            value={version}
                            onChange={setVersion}
                            options={vers.map((v) => {
                              const o = opt(v);
                              return { value: o.value, label: o.label, hint: o.hint };
                            })}
                          />
                        );
                      }
                      return (
                        <select
                          id={`tune-${kind}-ver`}
                          value={version}
                          onChange={bindInput(setVersion)}
                          title={
                            showTargetMissing ? t('runtime.needsInstallHint') : undefined
                          }
                        >
                          {vers.map((v) => {
                            const o = opt(v);
                            return (
                            <option key={v} value={v} title={o.hint}>
                              {o.label}
                            </option>
                            );
                          })}
                        </select>
                      );
                    })()}
                    {showTargetMissing ? (
                      <Badge tone="warn" title={t('runtime.needsInstallHint')}>
                        {t('runtime.targetMissing')}
                      </Badge>
                    ) : null}
                  </Field>
                </FormLayout>
                <FormHint>
                  {t('runtime.envNote')}
                </FormHint>
              </CardSection>
            </Card>

            {catalog.map((group) => (
              <Card key={group.id}>
                <CardSection title={group.title} description={t('runtime.onePerRow')}>
                  <FormLayout columns={1}>
                    {group.fields.map((f) => {
                      const id = `tune-${kind}-${f.key}`;
                      const val = values[f.key] ?? f.default;
                      return (
                        <Field
                          key={f.key}
                          label={
                            f.key === 'max_http_header_size' ||
                            f.key.includes('http_header')
                              ? `${String(f.label).replace(/\s*\(bytes\)\s*$/i, '')} (${t('runtime.unitBytes')})`
                              : f.label
                          }
                          htmlFor={id}
                          techKey={f.key}
                          hint={f.hint}
                          flush
                          fullWidth
                        >
                          {f.type === 'bool' ? (
                            <CheckboxField
                              id={id}
                              label={val === true || val === 1 || val === '1' ? t('common.open') : t('common.close')}
                              checked={val === true || val === 1 || val === '1'}
                              onChange={(c) => setValue(f.key, c)}
                            />
                          ) : f.type === 'select' && f.options ? (
                            (() => {
                              const cur = String(val ?? '');
                              const opts = f.options!;
                              const hasCur = !cur || opts.some((o) => o.value === cur);
                              const merged = hasCur
                                ? opts
                                : [{ value: cur, label: cur }, ...opts];
                              if (merged.length <= 8) {
                                const current = merged.some((o) => o.value === cur)
                                  ? cur
                                  : merged[0]!.value;
                                return (
                                  <SegRadio
                                    name={id}
                                    aria-label={f.label}
                                    value={current}
                                    onChange={(v) => setValue(f.key, v)}
                                    options={merged.map((o) => ({
                                      value: o.value,
                                      label: o.label }))}
                                  />
                                );
                              }
                              return (
                                <select
                                  id={id}
                                  value={cur}
                                  onChange={(e) => setValue(f.key, e.target.value)}
                                  aria-label={f.label}
                                >
                                  {!cur ? <option value="" /> : null}
                                  {merged.map((o) => (
                                    <option key={o.value} value={o.value}>
                                      {o.label}
                                    </option>
                                  ))}
                                </select>
                              );
                            })()
                          ) : f.type === 'int' ? (
                            <PresetChips
                              options={
                                f.key.includes('old_space') || f.key.includes('memory')
                                  ? [
                                      { value: '256', label: '256' },
                                      { value: '512', label: '512' },
                                      { value: '1024', label: '1024' },
                                      { value: '2048', label: '2048' },
                                    ]
                                  : f.key === 'max_http_header_size' ||
                                      f.key.includes('http_header')
                                    ? [
                                        {
                                          value: '8192',
                                          label: t('runtime.headerSizeKb', { n: '8' }),
                                        },
                                        {
                                          value: '16384',
                                          label: t('runtime.headerSizeKb', { n: '16' }),
                                        },
                                        {
                                          value: '32768',
                                          label: t('runtime.headerSizeKb', { n: '32' }),
                                        },
                                        {
                                          value: '65536',
                                          label: t('runtime.headerSizeKb', { n: '64' }),
                                        },
                                      ]
                                  : f.key.includes('worker') || f.key.includes('thread')
                                    ? [
                                        { value: '1', label: '1' },
                                        { value: '2', label: '2' },
                                        { value: '4', label: '4' },
                                        { value: '8', label: '8' },
                                      ]
                                    : f.key === 'gogc'
                                      ? [
                                          { value: '50', label: '50' },
                                          { value: '100', label: '100' },
                                          { value: '200', label: '200' },
                                        ]
                                      : f.key === 'gomaxprocs'
                                        ? [
                                            { value: '0', label: t('runtime.zeroAll') },
                                            { value: '1', label: '1' },
                                            { value: '2', label: '2' },
                                            { value: '4', label: '4' },
                                          ]
                                        : [
                                            { value: '0', label: '0' },
                                            { value: '1', label: '1' },
                                            { value: '4', label: '4' },
                                            { value: '16', label: '16' },
                                          ]
                              }
                              value={String(val ?? f.default ?? '')}
                              onChange={(v) => setValue(f.key, Number(v))}
                              allowCustom
                              customPlaceholder={t('common.custom')}
                            />
                          ) : (
                            <input
                              id={id}
                              value={String(val ?? '')}
                              onChange={(e) => setValue(f.key, e.target.value)}
                              spellCheck={false}
                            />
                          )}
                        </Field>
                      );
                    })}
                  </FormLayout>
                </CardSection>
              </Card>
            ))}

            <Card>
              <CardSection title={t('runtime.extraEnv')} description={t('runtime.extraEnvHint')}>
                <FormLayout columns={1}>
                  <Field label={t('runtime.customEnv')} htmlFor={`tune-${kind}-extra`} flush fullWidth>
                    <textarea
                      id={`tune-${kind}-extra`}
                      rows={4}
                      value={extraEnv}
                      onChange={bindInput(setExtraEnv)}
                      placeholder="MY_APP_FLAG=1"
                      spellCheck={false}
                    />
                  </Field>
                </FormLayout>
              </CardSection>
            </Card>

            {Object.keys(envPreview).length > 0 ? (
              <Card>
                <CardSection title={t('runtime.envPreview')} description={t('runtime.envPreviewDesc')}>
                  <DescriptionList
                    columns={1}
                    className="desc-list--env"
                    items={Object.entries(envPreview).map(([k, v]) => ({
                      label: k,
                      value: (
                        <code className="desc-list__code">
                          {v == null || v === '' ? '—' : String(v)}
                        </code>
                      ) }))}
                  />
                </CardSection>
              </Card>
            ) : null}

            <FormActions>
              <Button
                variant="primary"
                size="md"
                loading={busy}
                disabled={!isTuningKind(kind)}
                onClick={() =>
                  void run(async () => {
                    if (!isTuningKind(kind)) return { ok: false, notes: [t('runtime.unsupported')] };
                    const r = await systemApi.runtimeTuningSave(kind, {
                      version,
                      values,
                      env: parseExtraEnv() });
                    await loadTuning();
                    return r as OpsResultLike;
                  }, t('runtime.tuneSaved'))
                }
              >
                {t('runtime.saveTune')}
              </Button>
              <Button
                variant="ghost"
                size="md"
                loading={busy}
                onClick={() =>
                  void loadTuning().catch((e) =>
                    setError(e instanceof Error ? e.message : t('runtime.reloadFailed')),
                  )
                }
              >
                {t('updates.reload')}
              </Button>
            </FormActions>
          </div>
        ) : null}
      
        {tab === 'about' ? (
          <PageGuide guideId={kind === 'php' ? 'php' : kind} />
        ) : null}
      </PageTabs>

      <OpsResultPanel title={t('systemd.opsResult')} result={result} message={msg} busy={busy} />

      <ConfirmDialog
        open={defaultConfirmOpen}
        onClose={() => setDefaultConfirmOpen(false)}
        onConfirm={() => {
          setDefaultConfirmOpen(false);
          runSwitchDefault(version);
        }}
        title={t('runtime.setHostDefaultConfirmTitle', { version })}
        description={t('runtime.setHostDefaultConfirm', { version })}
        severity="standard"
        confirmLabel={t('runtime.setHostDefault')}
        cancelLabel={t('common.cancel')}
        busy={busy}
      />

      <ConfirmDialog
        open={uninstallConfirmOpen}
        onClose={() => {
          setUninstallConfirmOpen(false);
          setUninstallTarget(null);
        }}
        onConfirm={() => {
          const v = uninstallTarget || version;
          setUninstallConfirmOpen(false);
          setUninstallTarget(null);
          runUninstallVersion(v);
        }}
        title={t('runtime.uninstallVersionTitle', {
          version: uninstallTarget || version,
        })}
        description={t('runtime.uninstallVersionConfirm', {
          version: uninstallTarget || version,
          name: meta.title,
        })}
        severity="destructive"
        confirmLabel={t('runtime.uninstallVersion', {
          version: uninstallTarget || version,
        })}
        cancelLabel={t('common.cancel')}
        danger
        busy={busy}
      />
    </FeaturePageLayout>
  );
}

export function NodeRuntimePage() {
  return <GenericRuntimePage kind="node" />;
}

export function PhpRuntimePageSimple() {
  return <GenericRuntimePage kind="php" />;
}

export function PythonRuntimePage() {
  return <GenericRuntimePage kind="python" />;
}

export function GoRuntimePage() {
  return <GenericRuntimePage kind="go" />;
}

export function RustRuntimePage() {
  return <GenericRuntimePage kind="rust" />;
}

export function JavaRuntimePage() {
  return <GenericRuntimePage kind="java" />;
}

export function KotlinRuntimePage() {
  return <GenericRuntimePage kind="kotlin" />;
}

export function BunRuntimePage() {
  return <GenericRuntimePage kind="bun" />;
}
