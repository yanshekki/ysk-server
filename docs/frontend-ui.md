# Frontend UI

> Language: English | [中文](./frontend-ui-ZH.md)

## Stack

- App: `apps/web` (React 19 + TypeScript 7 + Vite 8)
- Design System 2.0: semantic Light & Dark theme tokens (`tokens.css` + `design-system-v2.css`), vector SVG `FeatureIcon`, slide-over `Drawer`, SVG `Sparkline` & `MetricRing`
- Data & state: lightweight SWR `query-cache` + reactive stores (`theme-store`, `auth-store`, `toast-store`)
- i18n: 13-locale catalogs from `ysk-server-shared` (default `zh-HK`)

## Principles

1. Operator-visible strings use `t()` only (`pnpm i18n:check-ui` + `pnpm i18n:check-placeholders`).  
2. Flash-free Light & Dark mode: `index.html` resolves `ysk-theme` (`system` / `light` / `dark`) before first paint; all text tokens meet WCAG AA contrast (≥ 4.5:1).  
3. Streamlined navigation: sidebar defaults to **Core & Installed** (~16 primary items, inline gear shortcut for database service consoles, collapsible extensions), with a one-click toggle to show all routes.  
4. Global Command Palette (`⌘K` / `Ctrl+K`): centered modal showing Quick Actions, Pinned Resources, and Recent Pages on zero query, plus live page and resource search.  
5. Three-tier button hierarchy (`sm` 32px for dense tables/toolbars, `md` 36px for forms, `lg` 42px for auth/hero CTAs) and zero disallowed inline `style={{}}` (`pnpm css:reuse`).  
6. No runtime CDN: JS, CSS, SVG icons, and system font stacks ship inside the panel bundle (`no-external-assets.mjs`).  
7. Lists use shared `DataTable` (desktop table; ≤720px cards + `⋯` menu); secondary inspection uses `Modal` or slide-over `Drawer`.  
8. Operation feedback uses the **top-right toast**; live install/Docker streams use the **bottom-right dock**; mobile Web Terminal includes a touch quick-key bar (`Esc`, `Tab`, `Ctrl+C`, arrows, font zoom).  

## Key routes

See [product-page-map.md](./product-page-map.md).

## Related

[i18n.md](./i18n.md) · [architecture/overview.md](./architecture/overview.md)
