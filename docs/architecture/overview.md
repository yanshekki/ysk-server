# Architecture overview

> Language: English | [中文](./overview-ZH.md)

**Audience:** operators and engineers (YSK Server **v1.3.0**)  
**Related:** [monorepo](./monorepo.md) · [ops-honesty](./ops-honesty.md) · [state-store](./state-store.md)

## Product position

YSK Server is a **single-host control plane**: one Linux machine, many isolated sites/apps, one web panel + 59-handler CLI (`ysk-server`). It is **not** multi-tenant reseller SaaS. Runtime baseline is **Node.js >= 22** (CI runs **Node.js 24**) managed with **`pnpm@9.15.9`**.

## Layers

```mermaid
flowchart TB
  Web["apps/web React 19 + TS 7 + Vite 8"]
  Server["apps/server HTTP/WS/SSE + 59-handler CLI"]
  Shared["ysk-server-shared DTOs RBAC 13 locales"]
  Core["ysk-server-core domain services"]
  Store[("dataDir document store 0600 + WAL")]
  Host["HostExecutor shell & runuser"]

  Web --> Shared
  Server --> Shared
  Server --> Core
  Core --> Shared
  Core --> Store
  Core --> Host
```

| Layer | Package / path | Role |
|-------|----------------|------|
| Contracts | `ysk-server-shared` (`1.3.0`) | DTOs, ops honesty types, `dedupeOpsNotes()`, RBAC route tables, 13-locale catalogs (`12,970` keys) |
| Domain | `ysk-server-core` (`1.3.0`) | Hosting (9 runtimes, atomic releases, rollback), email, security, files, Docker Compose, encrypted alerts, DB store |
| Edge | `apps/server` (`ysk-server@1.3.0`) | Thin HTTP/WS/SSE server, per-request `WeakMap` auth cache, central GET/mutating RBAC gates, 59-handler CLI |
| UI | `apps/web` (`ysk-server-web`) | React 19 + TypeScript 7 + Vite 8 panel; Design System 2.0, external `/theme-init.js` (`0` CSP inline-script errors) |

### Dependency rule

```
Web / CLI / HTTP  →  ysk-server-shared (DTOs + RBAC + i18n)
HTTP / CLI        →  ysk-server-core
ysk-server-core   →  ysk-server-shared only
```

No business rules live inside pure UI components or thin HTTP/CLI shells.

## Frontend shell & UX architecture

- **Design System 2.0 & Dark/Light mode:** Flash-free pre-paint theme boot via external `/theme-init.js` (`system` / `light` / `dark`, `0` CSP violations), WCAG AA contrast tokens across 26 calibrated stylesheets, and modal Command Palette (`⌘K` / `Ctrl+K`).
- **Navigation & WorkspaceSwitcher:** Installed-First sidebar (~16 core entries by default) paired with cross-page `WorkspaceSwitcher` strips across 19 related workspaces (9 hosting runtimes, SQL engines/consoles/clusters, defense, observability, and system/updates).
- **3-tier responsive layout:** Mobile (`390px`), Tablet (`768px` & `1024px` slide-over drawer breakpoint with `100dvh`, scroll lock, and iOS safe-area insets), and Desktop (`1440px+`), verified with `0px` horizontal overflow across 240 viewport loads.
- **5-layer feedback deduplication:** `dedupeOpsNotes()` in `translateNotes()`, clean `PageStatusBar`, in-place toast merging (`toast-store.ts`), `<SoftwareVersionBar>` suppression beneath `<SoftwareInstallBanner>`, and single-source page status banners.

## HTTP, SSE/WS & CLI

- **HTTP / WS / SSE:** `http-server.ts` enforces `enforceGetRouteCaps` and `enforceMutatingRouteCaps` (`rbac-guard.ts`), caches `authenticateReq` per `IncomingMessage` (`WeakMap`), streams incremental logs via SSE (`GET /api/v1/logs/stream`), and proxies PTY/VNC WebSockets.
- **CLI ↔ Daemon live sync:** 59 CLI command handlers share `createAppContext` with the daemon (`0` open parity gaps under `cli-panel-parity --strict`). `StoreSession` deterministic IDs plus `JsonStore.reloadIfStale()` merge CLI mutations into a running `ysk-server serve` daemon immediately without restarting `ysk-server.service`.
- **Auth:** Bearer sessions, WebAuthn Passkeys (`/login` & `/security`), TOTP 2FA, and API keys (`ysk_*`); locale resolved via `Accept-Language` or `--locale`.

## Host mutation model

| Gate | Meaning |
|------|---------|
| `YSK_EXECUTE=1` | Allow real host commands (`HostExecutor`) |
| `root` (or `runuser`) | `useradd`, `apt`, system `nginx`, `runuser -u postgres`, systemd units |
| CLI default | **dry-run** unless both `YSK_EXECUTE=1` and `--execute` / `--apply` are set (`exit 3` when blocked) |

Managed configs land under **`dataDir`** first (`written`), then atomically deploy/reload when execution gates pass (`applied`).

## Security sketch

- Password policy, TOTP + recovery codes, end-to-end WebAuthn Passkeys with strict Origin checks, and scoped API keys.
- Central RBAC capability guards on both `GET` inventory routes and mutating routes (`users.impersonate` ordered ahead of `users.manage`, fail-closed fallback).
- AI `ToolExecutor` strictly sandboxed inside `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION`) with parameter-bound, single-use approval tokens (`consumeApproved`).
- Symlink-safe tenant PM2/Cron/Tar/Chown execution, `0600` `ysk.json` & masked installer logs, scrubbed PTY/PM2 child `process.env`, and `yskenc:v1:` AES-256-GCM encrypted secrets at rest.

Details: [../security/overview.md](../security/overview.md).

## i18n

13 built-in locales (`zh-HK` default Hong Kong written Chinese, `zh-CN`, `en`, `ja`, `ko`, `es`, `fr`, `pt`, `ar`, `hi`, `id`, `bn`, `ur`) × `12,970` keys per locale.  
Single source: `packages/shared/locales/`, verified by `pnpm i18n:check-keys` and `pnpm i18n:check-placeholders`. See [../i18n.md](../i18n.md).
