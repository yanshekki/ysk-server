import { afterEach, describe, expect, it, vi } from 'vitest';

describe('theme-store (ysk.hk dark-first default)', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.resetModules();
  });

  it('defaults to dark obsidian when no preference is stored and cycles dark -> light -> system -> dark', async () => {
    window.localStorage.clear();
    const store = await import('./theme-store');
    expect(store.getThemePreference()).toBe('dark');
    expect(store.getResolvedTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    store.toggleTheme();
    expect(store.getThemePreference()).toBe('light');
    expect(store.getResolvedTheme()).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');

    store.toggleTheme();
    expect(store.getThemePreference()).toBe('system');

    store.toggleTheme();
    expect(store.getThemePreference()).toBe('dark');
    expect(store.getResolvedTheme()).toBe('dark');
  });
});
