# Frontend UI

> Language: English | [中文](./frontend-ui-ZH.md)

## Stack

- App: `apps/web` (React 19 + TypeScript 7 + Vite 8)
- Design System 2.0: semantic Light & Dark theme tokens (`tokens.css` + `design-system-v2.css`), external pre-paint `/theme-init.js` (zero CSP inline-script violations), vector SVG `FeatureIcon`, cross-page `WorkspaceSwitcher`, slide-over `Drawer`, SVG `Sparkline` & `MetricRing`
- Data & state: lightweight SWR `query-cache` + reactive stores (`theme-store`, `auth-store`, `toast-store`)
- i18n: 13-locale catalogs from `ysk-server-shared` (default `zh-HK`)

## Principles

1. Operator-visible strings use `t()` only (`pnpm i18n:check-ui` + `pnpm i18n:check-placeholders`).  
2. Flash-free Light & Dark mode: `/theme-init.js` resolves `ysk-theme` (`system` / `light` / `dark`) before first paint without unsafe inline scripts; all surfaces and text tokens meet WCAG AA contrast (≥ 4.5:1) in both themes.  
3. Streamlined navigation & workspace switching: sidebar defaults to **Core & Installed** (~16 primary items, inline gear shortcut for database service consoles, collapsible extensions), while related domains (9 runtimes, SQL engines/service/cluster, defense, observability, system/updates) connect via a single-row touch-scrollable `WorkspaceSwitcher`.  
4. Global Command Palette (`⌘K` / `Ctrl+K`): centered modal showing Quick Actions, Pinned Resources, and Recent Pages on zero query, plus live page and resource search.  
5. Three-tier button hierarchy (`sm` 32px for dense tables/toolbars, `md` 36px for forms, `lg` 42px for auth/hero CTAs) and zero disallowed inline `style={{}}` (`pnpm css:reuse`).  
6. No runtime CDN: JS, CSS, SVG icons, and system font stacks ship inside the panel bundle (`no-external-assets.mjs`).  
7. Full Mobile / Tablet / Desktop responsiveness (`0px` horizontal overflow across `390px`–`1440px+`): `AppShell` switches to a `100dvh` slide-over drawer at `≤1024px` (with route auto-close, `Escape`, scroll lock, and iOS safe-area insets); `DataTable` renders touch-activatable cards + portal `⋯` menus at `≤720px`; `Modal` and `Drawer` go full-screen at `≤640px`; form inputs enforce `16px` at `≤768px` to prevent iOS Safari auto-zoom.  
8. Deduplicated operation feedback: `translateNotes()` and `PageStatusBar` automatically strip duplicate notes and redundant status pills/chips; identical active toasts merge in-place in the **top-right toast** stack; live install/Docker streams use the **bottom-right dock**; mobile Web Terminal and Host Browser include touch quick-key and soft-keyboard (`⌨`) controls.  

## Key routes

See [product-page-map.md](./product-page-map.md).

## Related

[i18n.md](./i18n.md) · [architecture/overview.md](./architecture/overview.md)
