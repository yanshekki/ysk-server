import { useSyncExternalStore } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'ysk-theme';
const listeners = new Set<() => void>();

function readSavedPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    /* ignore */
  }
  return 'system';
}

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

let currentPref: ThemePreference = readSavedPreference();
let currentResolved: ResolvedTheme =
  currentPref === 'system' ? resolveSystemTheme() : currentPref;

function applyToDom(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

applyToDom(currentResolved);

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (currentPref !== 'system') return;
      const next = resolveSystemTheme();
      if (next !== currentResolved) {
        currentResolved = next;
        applyToDom(currentResolved);
        listeners.forEach((fn) => fn());
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  } catch {
    /* ignore */
  }
}

export function getThemePreference(): ThemePreference {
  return currentPref;
}

export function getResolvedTheme(): ResolvedTheme {
  return currentResolved;
}

export function setThemePreference(pref: ThemePreference): void {
  currentPref = pref;
  currentResolved = pref === 'system' ? resolveSystemTheme() : pref;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      /* ignore */
    }
  }
  applyToDom(currentResolved);
  listeners.forEach((fn) => fn());
}

export const setMode = setThemePreference;

export function toggleTheme(): void {
  const next: ThemePreference =
    currentPref === 'system' ? 'dark' : currentPref === 'dark' ? 'light' : 'system';
  setThemePreference(next);
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

let snapshotCache: { preference: ThemePreference; resolved: ResolvedTheme } = {
  preference: currentPref,
  resolved: currentResolved,
};

function getSnapshot() {
  if (
    snapshotCache.preference !== currentPref ||
    snapshotCache.resolved !== currentResolved
  ) {
    snapshotCache = { preference: currentPref, resolved: currentResolved };
  }
  return snapshotCache;
}

export function useTheme() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    preference: snap.preference,
    resolved: snap.resolved,
    setPreference: setThemePreference,
    setMode: setThemePreference,
    toggle: toggleTheme,
  };
}
