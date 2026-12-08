/**
 * Global Command Palette Modal (⌘K / Ctrl+K).
 * Zero-query shows Quick Actions, Pinned Resources & Recent Pages;
 * typing searches local pages + live control-plane resources.
 */
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import { FEATURE_SECTIONS } from '../nav/features';
import { useNavBookmarks } from '../hooks/useNavBookmarks';
import { toggleTheme } from '../stores/theme-store';
import { FeatureIcon } from './ui/FeatureIcon';

export type SearchHitDto = {
  kind: string;
  id?: string;
  title: string;
  subtitle?: string;
  href: string;
  icon?: string;
  onSelect?: () => void;
};

const KIND_ORDER = [
  'action',
  'pinned',
  'recent',
  'page',
  'project',
  'email',
  'mailbox',
  'ssl',
  'dns',
  'nginx',
  'share',
  'ftp',
  'mysql',
  'postgres',
  'redis',
  'cron',
  'user',
] as const;

const RECENT_STORAGE_KEY = 'ysk.recent.pages';

function loadRecentPaths(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || '[]');
    if (Array.isArray(raw)) return raw.filter((x) => typeof x === 'string').slice(0, 5);
  } catch {
    /* ignore */
  }
  return [];
}

function recordRecentPath(pathname: string): void {
  if (!pathname || pathname === '/login') return;
  try {
    const prev = loadRecentPaths().filter((p) => p !== pathname);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([pathname, ...prev].slice(0, 5)));
  } catch {
    /* ignore */
  }
}

function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return true;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
}

function kindLabel(kind: string, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (kind === 'action') return t('nav.cmdQuickActions');
  if (kind === 'pinned') return t('nav.cmdPinned');
  if (kind === 'recent') return t('nav.cmdRecent');
  return t(`search.kinds.${kind}`, { defaultValue: kind });
}

function iconForHit(h: SearchHitDto): string {
  if (h.icon) return h.icon;
  if (h.kind === 'page' && h.id) return h.id;
  if (h.kind === 'project') return 'projects';
  if (h.kind === 'email' || h.kind === 'mailbox') return 'email';
  if (h.kind === 'ssl') return 'ssl';
  if (h.kind === 'dns') return 'dns';
  if (h.kind === 'nginx') return 'nginx';
  if (h.kind === 'mysql' || h.kind === 'postgres') return 'database';
  if (h.kind === 'redis') return 'redis';
  if (h.kind === 'cron') return 'cron';
  if (h.kind === 'user') return 'users';
  if (h.kind === 'ftp') return 'ftp';
  if (h.kind === 'share') return 'publicFiles';
  return 'dashboard';
}

/** Short queries match token prefixes only so "ai" does not hit "email" / "mail". */
export function searchTextMatches(hay: string, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return false;
  const text = hay.toLowerCase();
  const tokens = text.split(/[\s./:_-]+/).filter(Boolean);
  if (tokens.some((tok) => tok.startsWith(query))) return true;
  if (query.length <= 2) return false;
  return text.includes(query);
}

export function projectHitsFromRows(
  query: string,
  projects: Array<{ id?: string; name?: string; domain?: string }>,
): SearchHitDto[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHitDto[] = [];
  for (const p of projects) {
    const name = String(p.name ?? '');
    const domain = String(p.domain ?? '');
    const id = String(p.id ?? '');
    const hay = [name, domain, id].join('\n').toLowerCase();
    if (searchTextMatches(hay, q)) {
      hits.push({
        kind: 'project',
        id,
        title: name || id,
        subtitle: domain || undefined,
        href: id ? `/projects/${encodeURIComponent(id)}` : '/projects',
      });
    }
  }
  return hits;
}

export function localPageHits(
  query: string,
  t: (k: string, o?: Record<string, unknown>) => string,
): SearchHitDto[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHitDto[] = [];
  for (const section of FEATURE_SECTIONS) {
    const sectionLabel = t(`nav.sections.${section.sectionKey}`, {
      defaultValue: section.sectionKey,
    });
    for (const item of section.items) {
      const title = t(`nav.${item.key}`, { defaultValue: item.key });
      const aliasBlob = t(`search.alias.${item.key}`, { defaultValue: '' });
      const hay = [item.key, item.to, title, sectionLabel, section.sectionKey, aliasBlob]
        .map((s) => String(s).toLowerCase())
        .join('\n');
      if (searchTextMatches(hay, q)) {
        hits.push({
          kind: 'page',
          id: item.key,
          title,
          subtitle: sectionLabel,
          href: item.to,
          icon: item.key,
        });
      }
    }
  }
  return hits;
}

function mergeHits(primary: SearchHitDto[], extra: SearchHitDto[]): SearchHitDto[] {
  const seen = new Set(primary.map((h) => `${h.kind}:${h.href}:${h.title}`));
  const out = [...primary];
  for (const h of extra) {
    const k = `${h.kind}:${h.href}:${h.title}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(h);
  }
  return out;
}

/** Empty menu: never flash "no results" before the in-flight search finishes. */
export function searchEmptyState(opts: {
  loading: boolean;
  searchError: string | null;
  hitCount: number;
  query: string;
  completedQuery: string;
}): 'loading' | 'error' | 'empty' | null {
  if (opts.hitCount > 0) return null;
  const q = opts.query.trim();
  if (!q) return null;
  const pending = opts.completedQuery !== q;
  if (opts.loading || pending) return 'loading';
  if (opts.searchError) return 'error';
  return 'empty';
}

function groupHits(hits: SearchHitDto[]): Array<{ kind: string; items: SearchHitDto[] }> {
  const map = new Map<string, SearchHitDto[]>();
  for (const h of hits) {
    const k = h.kind || 'other';
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(h);
  }
  const ordered: Array<{ kind: string; items: SearchHitDto[] }> = [];
  for (const k of KIND_ORDER) {
    const items = map.get(k);
    if (items?.length) ordered.push({ kind: k, items });
    map.delete(k);
  }
  for (const [k, items] of map) {
    if (items.length) ordered.push({ kind: k, items });
  }
  return ordered;
}

export function GlobalSearch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { bookmarks } = useNavBookmarks();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHitDto[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [recentPaths, setRecentPaths] = useState<string[]>(loadRecentPaths);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqSeq = useRef(0);
  const lastCompletedQ = useRef('');
  const shortcutLabel = useMemo(() => (isMacPlatform() ? '⌘K' : 'Ctrl+K'), []);

  useEffect(() => {
    recordRecentPath(location.pathname);
    setRecentPaths(loadRecentPaths());
  }, [location.pathname]);

  const defaultHits = useMemo<SearchHitDto[]>(() => {
    const actions: SearchHitDto[] = [
      {
        kind: 'action',
        id: 'act-new-project',
        title: t('nav.cmdActNewProject'),
        subtitle: '/projects',
        href: '/projects',
        icon: 'plus',
      },
      {
        kind: 'action',
        id: 'act-terminal',
        title: t('nav.cmdActTerminal'),
        subtitle: '/terminal',
        href: '/terminal',
        icon: 'terminal',
      },
      {
        kind: 'action',
        id: 'act-protection',
        title: t('nav.cmdActProtection'),
        subtitle: '/protection',
        href: '/protection',
        icon: 'protection',
      },
      {
        kind: 'action',
        id: 'act-readiness',
        title: t('nav.cmdActReadiness'),
        subtitle: '/system/readiness',
        href: '/system/readiness',
        icon: 'readiness',
      },
      {
        kind: 'action',
        id: 'act-theme',
        title: t('nav.cmdActTheme'),
        href: '#theme',
        icon: 'sun',
        onSelect: () => toggleTheme(),
      },
    ];

    const pinned: SearchHitDto[] = [
      ...bookmarks.projects.map((p) => ({
        kind: 'pinned',
        id: `pin-p-${p.id}`,
        title: p.domain || p.label,
        subtitle: t('nav.projects'),
        href: `/projects/${encodeURIComponent(p.id)}`,
        icon: 'star',
      })),
      ...bookmarks.emailDomains.map((e) => ({
        kind: 'pinned',
        id: `pin-e-${e.id}`,
        title: e.domain,
        subtitle: t('nav.email'),
        href: `/email/domains/${encodeURIComponent(e.id)}`,
        icon: 'star',
      })),
    ];

    const allNav = FEATURE_SECTIONS.flatMap((s) =>
      s.items.map((it) => ({ ...it, sectionKey: s.sectionKey })),
    );
    const recent: SearchHitDto[] = recentPaths
      .map((path) => {
        const found = allNav.find((n) => n.to === path);
        if (!found) return null;
        return {
          kind: 'recent',
          id: `rec-${found.key}`,
          title: t(`nav.${found.key}`, { defaultValue: found.key }),
          subtitle: path,
          href: found.to,
          icon: found.key,
        } as SearchHitDto;
      })
      .filter((x): x is SearchHitDto => x !== null);

    return [...actions, ...pinned, ...recent];
  }, [bookmarks.emailDomains, bookmarks.projects, recentPaths, t]);

  const displayedSource = q.trim() ? hits : defaultHits;
  const groups = useMemo(() => groupHits(displayedSource), [displayedSource]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const runSearch = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (trimmed.length < 1) {
        setHits([]);
        setLoading(false);
        return;
      }
      const seq = ++reqSeq.current;
      setLoading(true);
      setSearchError(null);
      const local = localPageHits(trimmed, t);
      try {
        const r = await api.requestRaw<{ items: SearchHitDto[] }>(
          `/api/v1/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (seq !== reqSeq.current) return;
        lastCompletedQ.current = trimmed;
        let items = r.items ?? [];
        if (!items.some((h) => h.kind === 'project')) {
          try {
            const pr = await api.requestRaw<{
              items?: Array<{ id?: string; name?: string; domain?: string }>;
            }>('/api/v1/projects?limit=200');
            items = mergeHits(items, projectHitsFromRows(trimmed, pr.items ?? []));
          } catch {
            /* keep API + local pages */
          }
        }
        setHits(mergeHits(items, local));
        setActive(0);
      } catch (e) {
        if (seq !== reqSeq.current) return;
        lastCompletedQ.current = trimmed;
        let fallback = local;
        try {
          const pr = await api.requestRaw<{
            items?: Array<{ id?: string; name?: string; domain?: string }>;
          }>('/api/v1/projects?limit=200');
          fallback = mergeHits(projectHitsFromRows(trimmed, pr.items ?? []), local);
        } catch {
          /* local pages only */
        }
        setHits(fallback);
        setSearchError(
          e instanceof Error ? e.message : t('search.failed', { defaultValue: 'Search failed' }),
        );
      } finally {
        if (seq === reqSeq.current) setLoading(false);
      }
    },
    [t],
  );

  const onChange = (value: string) => {
    setQ(value);
    setActive(0);
    setSearchError(null);
    const local = localPageHits(value, t);
    setHits(local);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = value.trim();
    if (!trimmed) {
      setLoading(false);
      lastCompletedQ.current = '';
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => void runSearch(value), 220);
  };

  const close = useCallback(() => {
    setOpen(false);
    setQ('');
    setHits([]);
    setActive(0);
  }, []);

  const openModal = useCallback(() => {
    setOpen(true);
    setActive(0);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, []);

  const go = useCallback(
    (hit: SearchHitDto) => {
      close();
      if (hit.onSelect) {
        hit.onSelect();
        return;
      }
      navigate(hit.href);
    },
    [close, navigate],
  );

  // ⌘K / Ctrl+K toggle
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) close();
        else openModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close, openModal]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (!flat.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % flat.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + flat.length) % flat.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = flat[active];
      if (hit) go(hit);
    }
  };

  const emptyKind = searchEmptyState({
    loading,
    searchError,
    hitCount: displayedSource.length,
    query: q,
    completedQuery: lastCompletedQ.current,
  });
  let flatIndex = -1;

  const modalTree = open ? (
    <div
      className="cmdk-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="cmdk-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.cmdPaletteTitle')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="cmdk-input-row">
          <FeatureIcon name="search" size={18} />
          <input
            ref={inputRef}
            id={inputId}
            name="global-search"
            type="text"
            className="cmdk-input"
            placeholder={t('common.searchGlobal')}
            value={q}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label={t('common.searchGlobal')}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={close}
            aria-label={t('common.close')}
          >
            Esc
          </button>
        </div>

        <div
          id={`${inputId}-menu`}
          className="cmdk-body"
          role="listbox"
          aria-label={t('search.results', { defaultValue: 'Search results' })}
        >
          {emptyKind === 'loading' ? (
            <p className="shell-search__empty muted">{t('search.loading')}</p>
          ) : null}
          {emptyKind === 'error' ? (
            <p className="shell-search__empty muted">{searchError}</p>
          ) : null}
          {emptyKind === 'empty' ? (
            <p className="shell-search__empty muted">{t('search.noResults')}</p>
          ) : null}
          {groups.map((g) => (
            <div key={g.kind} className="shell-search__group">
              <div className="cmdk-group-title">{kindLabel(g.kind, t)}</div>
              <ul className="shell-search__list">
                {g.items.map((h) => {
                  flatIndex += 1;
                  const idx = flatIndex;
                  const isActive = idx === active;
                  return (
                    <li key={`${h.kind}-${h.href}-${h.title}-${idx}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={`cmdk-item${isActive ? ' is-active' : ''}`}
                        onMouseEnter={() => setActive(idx)}
                        onClick={() => go(h)}
                      >
                        <span className="cmdk-item__icon" aria-hidden>
                          <FeatureIcon name={iconForHit(h)} size={16} />
                        </span>
                        <span className="cmdk-item__meta">
                          <span className="cmdk-item__title">{h.title}</span>
                          {h.subtitle ? (
                            <span className="cmdk-item__sub">{h.subtitle}</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="cmdk-footer">
          <span>{t('nav.cmdNavHint')}</span>
          <span>YSK Server</span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="shell-search">
      <button
        type="button"
        className="shell-search-trigger"
        onClick={openModal}
        aria-label={t('common.searchGlobal')}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <FeatureIcon name="search" size={15} />
        <span className="shell-search-trigger__text">{t('common.searchGlobal')}</span>
        <kbd className="shell-search-trigger__kbd" aria-hidden>
          {shortcutLabel}
        </kbd>
      </button>
      {modalTree && typeof document !== 'undefined'
        ? createPortal(modalTree, document.body)
        : modalTree}
    </div>
  );
}
