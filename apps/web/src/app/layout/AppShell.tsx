import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { canSeeFeature } from 'ysk-server-shared';
import { useAuth } from '../../shared/hooks/useAuth';
import { useCapabilities } from '../../shared/hooks/useCapabilities';
import { useUpdatesNavBadge } from '../../shared/hooks/useUpdatesNavBadge';
import { useNavBookmarks } from '../../shared/hooks/useNavBookmarks';
import { FEATURE_SECTIONS, type FeatureItem } from '../../shared/nav/features';
import { FeatureIcon, buttonClassName } from '../../shared/components/ui';
import { GlobalSearch } from '../../shared/components/GlobalSearch';
import { api } from '../../shared/services/api';
import { fetchWithCache } from '../../shared/lib/query-cache';
import { setHostTimeZone } from '../../shared/lib/host-timezone';
import { useTheme } from '../../shared/stores/theme-store';
import { systemApi } from '../../features/system';
import { softwareApi } from '../../features/software';
import {
  LOCALES,
  LOCALE_LABELS,
  ensureLocaleLoaded,
  isFullCatalogReady,
  normalizeLocale,
  setAppLocale,
  type LocaleCode,
} from '../../shared/lib/i18n';

/** All nav paths — used so parent routes do not stay active on longer sibling paths (e.g. mysql vs mysql/service). */
const NAV_PATHS = FEATURE_SECTIONS.flatMap((s) => s.items.map((i) => i.to));

const NAV_COLLAPSE_KEY = 'ysk.nav.collapsed';
const NAV_MODE_KEY = 'ysk.nav.mode';

/** Map DB main item key -> companion service route & key */
const DB_SERVICE_PAIR: Record<string, { to: string; key: string }> = {
  mysql: { to: '/databases/mysql/service', key: 'mysqlService' },
  mariadb: { to: '/databases/mariadb/service', key: 'mariadbService' },
  postgres: { to: '/databases/postgres/service', key: 'postgresService' },
  redis: { to: '/databases/redis/service', key: 'redisService' },
};

const SERVICE_CHILD_KEYS = new Set([
  'mysqlService',
  'mariadbService',
  'postgresService',
  'redisService',
]);

/** Core everyday items surfaced in Streamlined mode (sub-routes & niche tools live in workspace switchers / Extensions) */
const CORE_PRIMARY_KEYS = new Set([
  'dashboard',
  'projects',
  'email',
  'files',
  'postgres',
  'redis',
  'dns',
  'ssl',
  'nginx',
  'docker',
  'protection',
  'security',
  'metrics',
  'terminal',
  'backups',
  'updates',
  'systemIndex',
]);

/** Sub-routes consolidated into parent Workspace Switcher bars + niche tools kept in Extensions in Streamlined mode */
const STREAMLINED_EXTENSIONS_ONLY_KEYS = new Set([
  'publicFiles',
  'cluster',
  'systemd',
  'readiness',
  'migrate',
  'users',
  'logs',
  'vpn',
  'vnc',
  'btTracker',
  'validators',
  'hostBrowse',
]);

/** Map nav key -> software catalog probe id(s) to surface installed optional engines automatically */
const NAV_SOFTWARE_IDS: Record<string, string[]> = {
  mysql: ['mysql', 'mysql-server'],
  mariadb: ['mariadb', 'mariadb-server'],
  apache: ['apache2', 'apache'],
  ftp: ['vsftpd'],
  node: ['node'],
  php: ['php'],
  python: ['python'],
  go: ['go'],
  rust: ['rust'],
  java: ['java'],
  kotlin: ['kotlin'],
  bun: ['bun'],
};

function loadNavCollapsed(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(NAV_COLLAPSE_KEY) || 'null');
    if (Array.isArray(raw)) return new Set(raw.filter((x) => typeof x === 'string'));
  } catch {
    /* ignore */
  }
  return new Set();
}

function loadNavMode(): 'streamlined' | 'all' {
  try {
    const raw = localStorage.getItem(NAV_MODE_KEY);
    if (raw === 'all' || raw === 'streamlined') return raw;
  } catch {
    /* ignore */
  }
  return 'streamlined';
}

/**
 * Active only for exact match, or for nested routes when no longer sibling nav path matches.
 * Example: `/databases/mysql` must not highlight when on `/databases/mysql/service`.
 */
export function isNavActive(to: string, pathname: string): boolean {
  if (to === '/') return pathname === '/';
  if (pathname === to) return true;
  if (!pathname.startsWith(`${to}/`)) return false;
  const hasLongerSibling = NAV_PATHS.some(
    (other) =>
      other !== to &&
      other.startsWith(`${to}/`) &&
      (pathname === other || pathname.startsWith(`${other}/`)),
  );
  return !hasLongerSibling;
}

export function AppShell() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const { capabilities } = useCapabilities();
  const {
    preference: themePref,
    resolved: themeResolved,
    toggle: toggleTheme,
  } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsedNav, setCollapsedNav] = useState<Set<string>>(loadNavCollapsed);
  const [navMode, setNavMode] = useState<'streamlined' | 'all'>(loadNavMode);
  const [extOpen, setExtOpen] = useState(false);
  const [installedIds, setInstalledIds] = useState<Set<string>>(new Set());
  const [hostLabel, setHostLabel] = useState<string>('');
  const [hostHealthy, setHostHealthy] = useState<boolean>(true);
  const [compactChrome, setCompactChrome] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 1024px)').matches
      : false,
  );
  const [catalogReady, setCatalogReady] = useState(() => isFullCatalogReady(i18n.language));

  useEffect(() => {
    let cancelled = false;
    if (isFullCatalogReady(i18n.language)) {
      setCatalogReady(true);
      return;
    }
    setCatalogReady(false);
    void ensureLocaleLoaded(i18n.language).then(() => {
      if (!cancelled) setCatalogReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [i18n.language]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 1024px)');
    const apply = () => setCompactChrome(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isAdmin = Boolean(user?.roles?.includes('admin'));
  const updatesBadge = useUpdatesNavBadge();
  const { bookmarks } = useNavBookmarks();

  const [panelVersion, setPanelVersion] = useState('');
  useEffect(() => {
    let cancelled = false;
    void fetchWithCache('shell:health', () => api.health(), { staleMs: 30_000 })
      .then((h) => {
        if (cancelled) return;
        if (h.version) setPanelVersion(String(h.version));
        setHostHealthy(h.status === 'ok');
      })
      .catch(() => undefined);
    void fetchWithCache('shell:hostIdentity', () => systemApi.hostIdentity(), { staleMs: 60_000 })
      .then((id) => {
        if (cancelled) return;
        setHostTimeZone(id.timezone);
        setHostLabel(id.prettyHostname || id.hostname || '');
      })
      .catch(() => undefined);
    void fetchWithCache('shell:softwareList', () => softwareApi.list(), { staleMs: 60_000 })
      .then((res) => {
        if (cancelled) return;
        const set = new Set<string>();
        for (const item of res.items ?? []) {
          if (item.installed) set.add(String(item.id).toLowerCase());
        }
        setInstalledIds(set);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const allAllowedSections = useMemo(
    () =>
      FEATURE_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter(
          (item) =>
            !SERVICE_CHILD_KEYS.has(item.key) &&
            (isAdmin || canSeeFeature(item.key, capabilities)),
        ),
      })).filter((section) => section.items.length > 0),
    [capabilities, isAdmin],
  );

  const totalVisibleCount = useMemo(
    () => allAllowedSections.reduce((sum, s) => sum + s.items.length, 0),
    [allAllowedSections],
  );

  const { primarySections, extensionItems } = useMemo(() => {
    if (navMode === 'all') {
      return { primarySections: allAllowedSections, extensionItems: [] as FeatureItem[] };
    }
    const mysqlInstalled = (NAV_SOFTWARE_IDS.mysql ?? []).some((id) =>
      installedIds.has(id),
    );
    const mariadbInstalled = (NAV_SOFTWARE_IDS.mariadb ?? []).some((id) =>
      installedIds.has(id),
    );

    const ext: FeatureItem[] = [];
    const primary = allAllowedSections
      .map((section) => {
        // Collapse all 8 Runtimes into 1 unified "Runtimes" workspace entry in streamlined mode
        if (section.sectionKey === 'runtimes') {
          if (section.items.length === 0) return { ...section, items: [] };
          const defaultRuntime =
            section.items.find((it) => it.key === 'node') ?? section.items[0]!;
          return {
            ...section,
            items: [
              {
                to: defaultRuntime.to,
                key: 'runtimes',
                icon: defaultRuntime.icon,
              },
            ],
          };
        }

        const kept: FeatureItem[] = [];
        for (const item of section.items) {
          if (STREAMLINED_EXTENSIONS_ONLY_KEYS.has(item.key)) {
            ext.push(item);
            continue;
          }

          // Smart SQL Engine: show installed SQL engine (MariaDB when MariaDB is installed, instead of pinning uninstalled MySQL alongside MariaDB)
          if (item.key === 'mysql' || item.key === 'mariadb') {
            const onMysql = location.pathname.startsWith('/databases/mysql');
            const onMariadb = location.pathname.startsWith('/databases/mariadb');
            let showSql = false;
            if (mariadbInstalled && !mysqlInstalled) {
              showSql = item.key === 'mariadb' || onMysql;
            } else if (mysqlInstalled && !mariadbInstalled) {
              showSql = item.key === 'mysql' || onMariadb;
            } else if (mysqlInstalled && mariadbInstalled) {
              showSql = true;
            } else {
              // Neither detected yet: show single active or default SQL entry (never both uninstalled)
              showSql = onMariadb ? item.key === 'mariadb' : item.key === 'mysql';
            }
            if (showSql) kept.push(item);
            else ext.push(item);
            continue;
          }

          const swIds = NAV_SOFTWARE_IDS[item.key];
          const isInstalledOptional =
            swIds != null && swIds.some((id) => installedIds.has(id));
          const pair = DB_SERVICE_PAIR[item.key];
          const activeNow =
            isNavActive(item.to, location.pathname) ||
            (pair != null && isNavActive(pair.to, location.pathname));

          if (
            CORE_PRIMARY_KEYS.has(item.key) ||
            isInstalledOptional ||
            activeNow
          ) {
            kept.push(item);
          } else {
            ext.push(item);
          }
        }
        return { ...section, items: kept };
      })
      .filter((s) => s.items.length > 0);
    return { primarySections: primary, extensionItems: ext };
  }, [allAllowedSections, installedIds, location.pathname, navMode]);

  function switchNavMode(mode: 'streamlined' | 'all') {
    setNavMode(mode);
    try {
      localStorage.setItem(NAV_MODE_KEY, mode);
    } catch {
      /* ignore */
    }
  }

  function navBadgeFor(to: string): number | undefined {
    if (to === '/updates' && updatesBadge.count > 0) return updatesBadge.count;
    return undefined;
  }

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  const primaryRole = user?.roles?.[0];
  const roleLabel = primaryRole
    ? t(`roles.${primaryRole}`, { defaultValue: primaryRole })
    : null;
  const locale = normalizeLocale(i18n.language);

  const themeModeLabel =
    themePref === 'system'
      ? t('nav.themeSystem')
      : themePref === 'dark'
        ? t('nav.themeDark')
        : t('nav.themeLight');
  const themeButtonTitle = `${t('nav.themeToggle')} (${themeModeLabel})`;
  const themeIconName =
    themePref === 'system'
      ? 'themeSystem'
      : themeResolved === 'dark'
        ? 'sun'
        : 'moon';

  const themeButton = (
    <button
      type="button"
      className="theme-btn"
      onClick={toggleTheme}
      title={themeButtonTitle}
      aria-label={themeButtonTitle}
    >
      <FeatureIcon name={themeIconName} size={16} />
    </button>
  );

  const accountControls = (
    <>
      {hostLabel ? (
        <NavLink to="/system" className="shell__host-pill" title={hostLabel}>
          <span
            className={`shell__host-dot${hostHealthy ? '' : ' shell__host-dot--warn'}`}
            aria-hidden
          />
          <span className="shell__host-name">{hostLabel}</span>
        </NavLink>
      ) : null}
      {themeButton}
      <label className="shell__lang">
        <select
          className="shell__lang-select"
          value={locale}
          onChange={(e) => setAppLocale(e.target.value as LocaleCode, { syncServer: true })}
          title={t('common.switchLanguage', { defaultValue: 'Switch language' })}
          aria-label={t('common.language', { defaultValue: 'Language' })}
        >
          {LOCALES.map((code) => (
            <option key={code} value={code}>
              {LOCALE_LABELS[code]}
            </option>
          ))}
        </select>
      </label>
      <span className="shell__user">
        {user?.username ?? '—'}
        {roleLabel && roleLabel !== user?.username ? (
          <span className="badge badge--beside">{roleLabel}</span>
        ) : null}
      </span>
      <button
        type="button"
        className={buttonClassName({ variant: 'secondary', size: 'sm' })}
        onClick={onLogout}
      >
        {t('nav.logout')}
      </button>
    </>
  );

  function isItemActiveInNav(item: FeatureItem): boolean {
    if (item.key === 'runtimes') {
      return location.pathname.startsWith('/runtimes/');
    }
    if (navMode === 'streamlined') {
      if (item.key === 'files' && location.pathname.startsWith('/files/public')) {
        return true;
      }
      if (
        item.key === 'protection' &&
        (location.pathname === '/protection' ||
          location.pathname.startsWith('/protection/'))
      ) {
        return true;
      }
      if (
        item.key === 'security' &&
        (location.pathname === '/users' || location.pathname.startsWith('/users/'))
      ) {
        return true;
      }
      if (
        item.key === 'metrics' &&
        (location.pathname === '/logs' || location.pathname.startsWith('/logs/'))
      ) {
        return true;
      }
      if (item.key === 'systemIndex' && location.pathname.startsWith('/system/')) {
        return true;
      }
    }
    return isNavActive(item.to, location.pathname);
  }

  function renderNavItem(item: FeatureItem) {
    const badgeN = navBadgeFor(item.to);
    const servicePair = DB_SERVICE_PAIR[item.key];
    const canSeeService =
      servicePair != null && (isAdmin || canSeeFeature(servicePair.key, capabilities));
    const showProjectPins = item.to === '/projects' && bookmarks.projects.length > 0;
    const showEmailPins = item.to === '/email' && bookmarks.emailDomains.length > 0;
    const itemLabel =
      item.key === 'runtimes'
        ? t('nav.sections.runtimes')
        : t(`nav.${item.key}`, { defaultValue: item.key });

    return (
      <div key={`${item.key}:${item.to}`} className="shell__nav-item">
        <div className="shell__nav-row">
          <NavLink
            to={item.to}
            end={item.to === '/'}
            className={() =>
              `shell__link${isItemActiveInNav(item) ? ' active' : ''}`
            }
            onClick={() => setOpen(false)}
          >
            <span className="shell__link-icon" aria-hidden>
              <FeatureIcon name={item.key} size={17} />
            </span>
            <span className="shell__link-label">{itemLabel}</span>
            {badgeN != null ? (
              <span
                className="shell__link-badge"
                title={t('updates.navBadgeTitle', { n: badgeN })}
              >
                {badgeN > 99 ? '99+' : badgeN}
              </span>
            ) : null}
          </NavLink>
          {canSeeService && servicePair ? (
            <NavLink
              to={servicePair.to}
              className={() =>
                `shell__service-gear${isNavActive(servicePair.to, location.pathname) ? ' active' : ''}`
              }
              title={t(`nav.${servicePair.key}`, { defaultValue: t('nav.serviceSettings') })}
              aria-label={t(`nav.${servicePair.key}`, { defaultValue: t('nav.serviceSettings') })}
              onClick={() => setOpen(false)}
            >
              <FeatureIcon name="gear" size={14} />
            </NavLink>
          ) : null}
        </div>
        {showProjectPins ? (
          <div className="shell__nav-sub" aria-label={t('nav.bookmarkedProjects')}>
            {bookmarks.projects.map((p) => (
              <NavLink
                key={p.id}
                to={`/projects/${p.id}`}
                className={({ isActive }) =>
                  `shell__link shell__link--sub${isActive ? ' active' : ''}`
                }
                onClick={() => setOpen(false)}
                title={p.domain || p.label}
              >
                <span className="shell__link-icon" aria-hidden>
                  <FeatureIcon name="star" size={12} />
                </span>
                <span className="shell__link-label">{p.domain || p.label}</span>
              </NavLink>
            ))}
          </div>
        ) : null}
        {showEmailPins ? (
          <div className="shell__nav-sub" aria-label={t('nav.bookmarkedEmailDomains')}>
            {bookmarks.emailDomains.map((e) => (
              <NavLink
                key={e.id}
                to={`/email/domains/${encodeURIComponent(e.id)}`}
                className={({ isActive }) =>
                  `shell__link shell__link--sub${isActive ? ' active' : ''}`
                }
                onClick={() => setOpen(false)}
                title={e.domain}
              >
                <span className="shell__link-icon" aria-hidden>
                  <FeatureIcon name="star" size={12} />
                </span>
                <span className="shell__link-label">{e.domain}</span>
              </NavLink>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="shell">
      {open && <div className="shell__backdrop" onClick={() => setOpen(false)} aria-hidden />}
      <aside id="shell-sidebar" className={`shell__sidebar${open ? ' is-open' : ''}`}>
        <div className="shell__brand">
          <img src="/logo.svg" alt="YSK Limited" width={30} height={30} />
          <span className="gradient-text">YSK Server</span>
          {compactChrome ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm shell__drawer-close"
              onClick={() => setOpen(false)}
              aria-label={t('common.close')}
            >
              ✕
            </button>
          ) : null}
        </div>
        <div className="shell__filter-bar" role="group" aria-label={t('nav.mainAria')}>
          <button
            type="button"
            className={`shell__filter-btn${navMode === 'streamlined' ? ' is-active' : ''}`}
            onClick={() => switchNavMode('streamlined')}
          >
            {t('nav.filterInstalled')}
          </button>
          <button
            type="button"
            className={`shell__filter-btn${navMode === 'all' ? ' is-active' : ''}`}
            onClick={() => switchNavMode('all')}
          >
            {t('nav.filterAll', { count: totalVisibleCount })}
          </button>
        </div>
        <nav className="shell__nav" aria-label={t('nav.mainAria')}>
          {primarySections.map((section) => (
            <div key={section.sectionKey} className="shell__nav-section">
              {section.sectionKey !== 'overview' ? (
                <button
                  type="button"
                  className="shell__nav-section-title"
                  aria-expanded={!collapsedNav.has(section.sectionKey)}
                  onClick={() => {
                    setCollapsedNav((prev) => {
                      const next = new Set(prev);
                      if (next.has(section.sectionKey)) next.delete(section.sectionKey);
                      else next.add(section.sectionKey);
                      try {
                        localStorage.setItem(NAV_COLLAPSE_KEY, JSON.stringify([...next]));
                      } catch {
                        /* ignore */
                      }
                      return next;
                    });
                  }}
                >
                  <span className="shell__nav-section-label">
                    {t(`nav.sections.${section.sectionKey}`, {
                      defaultValue: section.sectionKey,
                    })}
                  </span>
                  <span className="shell__nav-section-caret" aria-hidden>
                    {collapsedNav.has(section.sectionKey) ? '▸' : '▾'}
                  </span>
                </button>
              ) : null}
              {(!collapsedNav.has(section.sectionKey) ||
                section.items.some((it) => isItemActiveInNav(it))) &&
                section.items.map((item) => renderNavItem(item))}
            </div>
          ))}

          {extensionItems.length > 0 ? (
            <div className="shell__ext-box">
              <button
                type="button"
                className="shell__ext-toggle"
                aria-expanded={extOpen}
                onClick={() => setExtOpen((v) => !v)}
              >
                <span>{t('nav.extensionsGroup', { count: extensionItems.length })}</span>
                <span aria-hidden>{extOpen ? '▾' : '▸'}</span>
              </button>
              {extOpen ? extensionItems.map((item) => renderNavItem(item)) : null}
            </div>
          ) : null}
        </nav>
        {compactChrome ? (
          <div className="shell__account-drawer">
            <div className="shell__account-id">
              <span className="shell__account-name">{user?.username ?? '—'}</span>
              {roleLabel && roleLabel !== user?.username ? (
                <span className="shell__account-role">{roleLabel}</span>
              ) : null}
            </div>
            <div className="shell__account-tools">
              {themeButton}
              <label className="shell__lang">
                <select
                  className="shell__lang-select"
                  value={locale}
                  onChange={(e) =>
                    setAppLocale(e.target.value as LocaleCode, { syncServer: true })
                  }
                  title={t('common.switchLanguage', { defaultValue: 'Switch language' })}
                  aria-label={t('common.language', { defaultValue: 'Language' })}
                >
                  {LOCALES.map((code) => (
                    <option key={code} value={code}>
                      {LOCALE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`${buttonClassName({ variant: 'ghost', size: 'sm' })} shell__account-logout`}
                onClick={onLogout}
              >
                {t('nav.logout')}
              </button>
            </div>
          </div>
        ) : null}
        <div className="shell__footer">
          <p className="shell__powered">
            {t('files.publicSharePoweredPrefix', { defaultValue: 'Powered by ' })}
            <a href="https://ysk.hk/" target="_blank" rel="noreferrer">
              {t('company', { defaultValue: 'YSK Limited' })}
            </a>
            {t('files.publicSharePoweredSuffix', { defaultValue: '' })}
            {panelVersion ? (
              <span className="shell__version muted"> v{panelVersion}</span>
            ) : null}
          </p>
          {updatesBadge.panelUpdateAvailable && updatesBadge.panelLatest ? (
            <NavLink to="/updates" className="shell__update">
              {t('updates.footerNewVersion', { version: updatesBadge.panelLatest })}
            </NavLink>
          ) : null}
        </div>
      </aside>

      <div className="shell__main">
        <header className="shell__top">
          <button
            type="button"
            className={`${buttonClassName({ variant: 'secondary', size: 'sm' })} shell__menu-btn`}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="shell-sidebar"
            aria-label={t('common.menu')}
          >
            ☰
          </button>
          <div className="shell__search">
            <GlobalSearch />
          </div>
          {compactChrome ? themeButton : <div className="shell__account-bar">{accountControls}</div>}
        </header>
        <main className="shell__content">
          {catalogReady ? (
            <Outlet key={normalizeLocale(i18n.language)} />
          ) : (
            <div className="u-pad-panel muted u-text-sm">{t('common.loading')}</div>
          )}
        </main>
      </div>
    </div>
  );
}
