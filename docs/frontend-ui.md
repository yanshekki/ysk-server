# Frontend UI

> Language: English | [中文](./frontend-ui-ZH.md)

## Stack (`v1.3.0`)

- App: `apps/web` (React `19` + TypeScript `7` + Vite `8` + Vitest `5`)
- Design System 2.0: semantic Light & Dark theme tokens (`tokens.css` + `design-system-v2.css`), external pre-paint `/theme-init.js` (`0` CSP inline-script errors), 50+ vector SVG `FeatureIcon` glyphs, single-row touch-scrollable `WorkspaceSwitcher` across 19 pages, slide-over `Drawer`, SVG `Sparkline` & `MetricRing`
- Data & state: lightweight SWR `query-cache` + reactive stores (`theme-store`, `auth-store`, `toast-store`)
- i18n: 13-locale catalogs (`12,970` keys/locale + `56` localized About-tab guides) from `ysk-server-shared` (default `zh-HK`)

## Principles

1. Operator-visible strings use `t()` only (`pnpm i18n:check-ui`, `pnpm i18n:check-placeholders`, `pnpm i18n:check-no-uiinline-default`).  
2. Flash-free Light & Dark mode: `/theme-init.js` resolves `ysk-theme` (`system` / `light` / `dark`) before first paint without unsafe inline scripts; all 26 stylesheets and text tokens meet WCAG AA contrast (≥ 4.5:1) in both themes.  
3. Streamlined navigation & workspace switching: sidebar defaults to **Core & Installed** (~16 primary items, inline gear shortcut for database service consoles, collapsible extensions), while 19 related workspaces (9 runtimes, SQL engines/service/cluster, defense, observability, system/updates) connect via a single-row touch-scrollable `WorkspaceSwitcher`.  
4. Global Command Palette (`⌘K` / `Ctrl+K`): centered modal showing Quick Actions, Pinned Resources, and Recent Pages on zero query, plus live page and resource search.  
5. Three-tier button hierarchy (`sm` 32px for dense tables/toolbars, `md` 36px for forms, `lg` 42px for auth/hero CTAs), mandatory explanatory `title` hints on disabled controls (`pnpm disabled-title:check`), and zero disallowed inline `style={{}}` (`pnpm primitives:check`, `pnpm chrome:check`, `pnpm css:reuse`).  
6. No runtime CDN: JS, CSS, SVG icons, and system font stacks ship inside the panel bundle (`node scripts/no-external-assets.mjs`).  
7. Full Mobile (`390px`), Tablet (`768px` & `1024px`), and Desktop (`1440px+`) responsiveness (`0px` horizontal overflow verified across 240 multi-viewport renders): `AppShell` switches to a `100dvh` slide-over drawer at `≤1024px` (route auto-close, `Escape`, scroll lock, iOS safe-area insets); `DataTable` renders touch-activatable cards + portal `⋯` menus at `≤720px`; `Modal` and `Drawer` go full-screen at `≤640px`; form inputs enforce `16px` at `≤768px` to prevent iOS Safari auto-zoom.  
8. 5-layer deduplicated operation feedback: `dedupeOpsNotes()` inside `translateNotes()`, deduplicated `PageStatusBar` pills/chips, in-place merging of identical active **top-right toasts** (`toast-store.ts`), automatic hiding of `<SoftwareVersionBar>` beneath `<SoftwareInstallBanner>`, and single-banner status across Dashboard, SSL, Nginx, VPN, Login, SSH, and the **bottom-right `OpsStreamDock`**; mobile Web Terminal and Host Browser include touch quick-key and soft-keyboard (`⌨`) controls.  

## Key routes

See [product-page-map.md](./product-page-map.md).

## Related

[i18n.md](./i18n.md) · [copy-i18n-standard.md](./copy-i18n-standard.md) · [architecture/overview.md](./architecture/overview.md)
