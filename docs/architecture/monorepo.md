# Monorepo layout

> Language: English | [中文](./monorepo-ZH.md)

YSK Server **v1.4.0** is a `pnpm@9.15.9` workspace running on **Node.js >= 22** (CI pins **Node.js 24**) and compiled with **TypeScript 7** (`7.0.2`).

```
ysk-server/
  apps/
    server/     # ysk-server (1.4.0) — HTTP/WS/SSE server + 59-handler CLI
    web/        # ysk-server-web — React 19 + TypeScript 7 + Vite 8 panel
  packages/
    shared/     # ysk-server-shared (1.4.0) — DTOs, RBAC tables, errors, 13 locales
    core/       # ysk-server-core (1.4.0) — domain logic, store, HostExecutor
  install/      # modular installer libraries + SHA-256 runtime checksums
  docs/         # bilingual EN/ZH product & architecture handbooks
  scripts/      # 17 CI quality gates, OIDC trusted publish, e2e suites
```

| Package | Version / publish role | Stack & dependencies |
|---------|------------------------|----------------------|
| `ysk-server-shared` | `1.4.0` (npm OIDC provenance) | Zero internal deps; DTOs, `route-capabilities.ts`, `dedupeOpsNotes()`, 13 locales (`12,997` keys) |
| `ysk-server-core` | `1.4.0` (npm OIDC provenance) | Depends on `shared`; `@simplewebauthn/server`, `node:sqlite` / `sql.js`, `maxmind`, `playwright-core` |
| `ysk-server` | `1.4.0` (npm CLI + embedded UI) | Depends on `core` + `shared`, `ws`, `node-pty`; bundles `apps/web/dist` into `public/web` on release |
| `ysk-server-web` | Private workspace UI build | React `19.3`, Vite `8.4`, `i18next` `27.2`, `@xterm/xterm` `6`, `@novnc/novnc`, Design System 2.0 |

## Core folders (`packages/core/src`)

| Path | Domain |
|------|--------|
| `hosting/` | Projects (9 runtimes, `<homeDir>/releases/<ts>` snapshots & rollback), Nginx (PHP-FPM Unix socket fast-path), SSL, PowerDNS, SQL/Redis, Docker Compose, 10-chain L1 validators & HTTPS/WSS RPC Gateways, Restic/S3 & `.env.enc` backups, `software-probe/` |
| `email/` | Domains, mailboxes, Postfix/Dovecot, Roundcube/SnappyMail SSO, DKIM/SPF/DMARC deliverability |
| `security/` | Allowlist, parameter-bound single-use `ApprovalQueue`, `<dataDir>/workspace` sandboxed `ToolExecutor`, TOTP, WebAuthn Passkeys, `ysk_*` API keys, SSH identities/2FA, RBAC |
| `files/` | Realpath-canonicalized sandboxed file manager, shares, SFTP key guardrails |
| `host/` | `LocalHostExecutor`, time-series metrics ring buffer, encrypted Telegram/Slack/Discord/Webhook alerts |
| `db/` | `JsonStore` (`0600`, 3-way merge, `reloadIfStale`), `ShellSqliteJsonStore` (`node:sqlite` WAL + `sql.js` fallback), `PostgresJsonStore` |
| `services/` | Auth, users/packages admin, RBAC policy overrides, background scheduler |
| `agents/` | Edge fleet sessions, heartbeats, outbound agent |
| `skills/` | AI Plan → Review → Execute task runner & emergency playbooks |

## Server & Web folders

| Path | Role |
|------|------|
| `apps/server/src/cli.ts` + `cli/cmd-*.ts` | 59 CLI command handlers (`0` open gaps in `cli-panel-parity --strict`) |
| `apps/server/src/routes/*.ts` | Modular domain HTTP/SSE handlers (`admin-*`, `projects-*`, `hosting-*`, `system-*`, `monitoring-alerts`, `docker`, …) |
| `apps/server/src/http/` | `rbac-guard.ts` (GET + mutating gates), `util.ts` (`WeakMap` auth cache, `sendOpsResult`), `validate.ts` |
| `apps/server/src/app-context.ts` | Shared runtime wiring for both `ysk-server serve` and CLI commands |
| `apps/web/public/theme-init.js` | External pre-paint Light/Dark theme resolver (`0` inline-script CSP errors) |
| `apps/web/src/` | Responsive `AppShell` (`390px` / `768px` / `1024px` / `1440px+`), `WorkspaceSwitcher`, `toast-store.ts`, feature pages |

## Build & verification

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm test
pnpm gates
pnpm docs:bilingual
```
