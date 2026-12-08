# AI Secure Linux Server Manager — Full Requirements & Design Spec

> Language: English | [中文](./AI-Secure-Linux-Server-Manager-Spec-ZH.md)

**Version**: 1.3.0 (Production Baseline)  
**Date**: 2026-12-08  
**Status**: Shipped in production (`ysk-server`, `ysk-server-core`, `ysk-server-shared` lockstep `1.3.0`)  
**Goal**: Single authoritative product, security, and architecture specification for YSK Server

---

## 0. Official naming (confirmed)

| Item | Name |
|------|------|
| **Product name** | YSK Server |
| **CLI command** | `ysk-server` |
| **GitHub repository** | https://github.com/yanshekki/ysk-server |
| **npm package page** | https://www.npmjs.com/package/ysk-server |
| **npm packages** | `ysk-server`, `ysk-server-core`, `ysk-server-shared` (`1.3.0`) |
| **One-line install script** | `curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh \| bash -s -- --non-interactive` |
| **Clean uninstall script** | `sudo ./uninstall.sh --all --keep-data --yes` (or `--remove-product --purge-data --yes`) |
| **Setup & update commands** | `ysk-server setup` · `ysk-server update` |

All documentation, code, CLI help, and page titles use the naming above (`pnpm i18n:check-brand`).

## 1. Vision and goals

### 1.1 Vision

Deliver an **AI-ready, security-first, single-host** Linux server control plane that provides a **complete web hosting control panel**, **100%-parity CLI**, and **HTTP API** on a VPS or bare-metal machine you own.

Core capabilities shipped through **v1.3.0**:
- Natural-language and structured AI operations inside a strict `<dataDir>/workspace` sandbox with parameter-bound approval tokens
- Local private LLMs + any OpenAI-compatible API
- Remote fleet agent management and CDN coordination
- Mainstream AI agent runtime supervision (OpenClaw, Hermes, IonClaw, …)
- Network partition / DDoS protection mode, firewall, and `fail2ban` defense center
- Design System 2.0 web panel (Light/Dark themes, `⌘K`/`Ctrl+K` Command Palette, full Mobile `390px` / Tablet `768px`–`1024px` / Desktop `1440px+` responsive UI) + 56-command CLI (`0` parity gaps across 59 handlers)
- **13 locales** (`zh-HK` Hong Kong written Chinese default, `12,970` keys/locale, 56 localized About-tab guides, RTL support for `ar`/`ur`)
- **Full web hosting** across 9 runtimes (Node.js with `<homeDir>/releases/<ts>` snapshots & 1-click rollback, PHP with Nginx → PHP-FPM Unix socket fast-path, Python, Go, Rust, Java, Kotlin, Bun, Static), SQL/NoSQL (MySQL, MariaDB, PostgreSQL, Redis), Files/FTPS/WebDAV/BT Tracker, SSL, PowerDNS/Cloudflare DNS, Nginx/Apache, Docker & Compose stack editor, VPN, VNC, and L1 validators (Beta)
- **Proactive encrypted alerting & live observability** (Telegram, Slack, Discord, HMAC-SHA256 Webhooks encrypted with `yskenc:v1:`, 30s metrics history, live SSE `journalctl -f` / `tail -F` log streaming)
- **Intelligent software updates** and **guided professional email stack** (Postfix, Dovecot, Rspamd, OpenDKIM, SnappyMail 3.2.1, Roundcube 1.7.7) with honest external deliverability checks

### 1.2 Core principles

1. **LLM is fully untrusted** — sandboxed inside `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION`), allowlisted, and gated by non-replayable parameter-bound approval tokens
2. **Security over convenience** — 21-point defense-in-depth hardening, WebAuthn Passkeys, TOTP 2FA, `yskenc:v1:` AES-256-GCM secrets at rest, `0600` `ysk.json`
3. **Honest apply (`written` ≠ `applied`)** — host mutations stay dry-run or blocked (`exit 3`) until **root** + `YSK_EXECUTE=1`; 5-layer message deduplication keeps feedback crisp
4. **Human final authority** — human-in-the-loop approval queue for high-risk AI and update actions
5. **Auditable, reversible, RBAC-enforced** — full mutating + `GET` route capability guards (`route-capabilities.ts`), release rollback, and verified `.env.enc` + `.sql` backup restore
6. **Project-level OS isolation** — each project runs under its own Linux user/group with symlink-safe execution (`project-user-run`)
7. **Single control-plane SSOT** — `StoreSession` auto-reloads live CLI mutations in the running daemon without restarting `ysk-server.service`

---

## 2. Tech stack & architecture (shipped v1.3.0 baseline)

### 2.1 Mandatory tech stack

- **Runtime**: Node.js `>=22` (CI and `install.sh` default to **Node `24`**)
- **Monorepo & package manager**: `pnpm@9.15.9` workspace (`apps/server`, `apps/web`, `packages/core`, `packages/shared`)
- **Language & build**: Full-stack **TypeScript `7`** (`7.0.2`), **Vite `8`** (`apps/web`), `tsc` ESM builds
- **Frontend UI**: **React `19`** + Design System 2.0 CSS tokens + `react-i18next`
- **Persistence**: Native in-process **`node:sqlite`** (`DatabaseSync` in WAL mode, `sql.js` fallback), JSON store, or PostgreSQL via `StoreSession`
- **Tests & governance**: **Vitest `5`** + **17 `pnpm gates` checks** + `pnpm docs:bilingual` (100 formal EN/ZH doc pairs)

### 2.2 Layered monorepo architecture

```text
ysk-server/
├── packages/shared/       # DTOs, OpsResult + dedupeOpsNotes, RBAC route-capabilities, 13-locale catalogs
├── packages/core/         # Hosting, releases/rollback, docker-ops, SQL/DNS/SSL/mail, security, alerting, db StoreSession
├── apps/server/           # HTTP API server, RBAC/auth middleware, SSE/WS streams, 56-command ysk-server CLI
└── apps/web/              # React 19 SPA (Design System 2.0, SWR query-cache, 50 nav routes, 19 WorkspaceSwitchers)
```

**Mandatory architectural invariants**:
- Dependency direction: `apps/server` & `apps/web` → `packages/core` → `packages/shared` (browser bundle imports `ysk-server-shared/browser` only)
- `ysk-server` bundles `ysk-server-core` and `ysk-server-shared` at publish time (`pnpm test:runtime-deps` verifies resolution)
- Unified structured errors (`YskError` + `ErrorCodes`) and honest `OpsResultDto` (`assertHonestOps`)
- Zero third-party runtime CDN assets (`node scripts/no-external-assets.mjs`) and zero unsafe inline theme scripts (`/theme-init.js`)

### 2.3 One-click install, upgrade, and zero-residue uninstall

#### A. Global npm install (Node.js `>=22` already present)

- Install globally via `npm install -g ysk-server`
- Initialize with `sudo ysk-server setup --admin-user admin --admin-password '<StrongPass>' --data-dir /var/lib/ysk-server` (weak default `admin` is rejected; `ysk.json` is written `0600`)

#### B. Fresh Ubuntu / Debian Server bootstrap (`install.sh`)

- Official one-liner:
  ```bash
  curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
  ```
- `install.sh` guarantees:
  - Full support for **Ubuntu 22.04 / 24.04 / 26.04** (and Debian repo separation: Ubuntu `ppa:ondrej/php` vs Debian `packages.sury.org`)
  - Automatic resolution of Ubuntu 24.04 `systemd-resolved` port 53 conflicts (`DNSStubListener=no`) and `/etc/hosts` hostname entries before starting PowerDNS
  - Control-plane Node `24` bootstrap + SHA-256 verified tenant Node tarballs isolated under `/usr/local/ysk/node/<ver>` (never overwriting `/usr/local/bin/node`)
  - `0600` permissions on installer logs and `ysk.json`, with `--admin-password` masked in process logs
  - Bootstrap self-signed TLS on port `9287`, `ysk-server.service` systemd unit, and one-time credentials in `$dataDir/BOOTSTRAP-CREDENTIALS.txt`

#### C. Self-update & zero-residue uninstall

- Self-update via `ysk-server update` or `/updates` panel (`install.sh --upgrade` overlays bundled dependencies cleanly)
- Clean teardown via `uninstall.sh`:
  - `sudo ./uninstall.sh --all --keep-data --yes` removes stack/services while keeping data
  - `sudo ./uninstall.sh --all --remove-product --purge-data --yes` removes `control-plane-product` before `node` and skips rewriting `stack-manifest.json`, leaving zero `/usr/bin/ysk-server` or `/var/lib/ysk-server` residue

### 2.4 Testing & governance gates (mandatory)

- Unit and integration tests across `shared`, `core`, `server`, and `web` via **Vitest `5`**
- Every PR runs `pnpm gates` (17 checks: honesty, UI primitives/chrome/about-tab/CSS/disabled-titles, 9 i18n checks, strict CLI parity, no-external-assets), `pnpm docs:bilingual` (100 EN/ZH pairs), `pnpm test:runtime-deps`, `pnpm typecheck`, `pnpm test`, and Ubuntu 22.04/24.04/26.04 `ci-install-smoke.sh`

### 2.5 Frontend architecture (`apps/web`)

```text
apps/web/src/
├── app/                       # Entry, providers, router, tokens.css & design-system-v2.css
├── pages/                     # Thin route composition + WorkspaceSwitcher wiring
├── features/                  # Domain modules (dashboard, projects, docker, databases, security, logs, …)
└── shared/                    # Design System 2.0 primitives, SWR query-cache, API services, stores, 56 guides
```

#### Frontend layering & responsive rules

| Layer | Responsibility | v1.3.0 Standard |
|-------|----------------|-----------------|
| **pages/** | Route entry | Thin composition, standard `PageHeader` + `PageStatusBar` + `About` tab |
| **features/** | Business domains | Isolated hooks, drawers, modals, and domain views |
| **shared/services/** | HTTP client | Typed DTO calls aligned with `ysk-server-shared` |
| **shared/components/** | Design System 2.0 | 3-tier buttons (`sm`/`md`/`lg`), `DataTable`, `Drawer`, `Modal`, `WorkspaceSwitcher`, `Sparkline`, `MetricRing` |
| **shared/stores/** | Reactive state | Flash-free `theme-store`, `auth-store`, in-place deduplicating `toast-store` |
| **Responsive UX** | `390px`–`1440px+` | `1024px` slide-over drawer (`100dvh`), `720px` card tables, `640px` full-screen modals, `16px` mobile inputs, `0px` horizontal overflow |

---

## 3. Control-plane capabilities overview

### 3.1 Core AI management

- Natural-language task planning (`Plan → Review → Execute`) and `ysk-server ask` / `ysk-server tools`
- Strict `<dataDir>/workspace` path sandboxing (`403 YSK_SANDBOX_VIOLATION`) and parameter-bound non-replayable human approval tokens
- Root-cause analysis (RCA) and remediation playbooks

### 3.2 Defense-in-depth security

- **Authentication**: Password + TOTP 2FA + passwordless **WebAuthn Passkey** sign-in (`/login`) and Passkey device management (`/security`) with strict Origin verification
- **Secrets at rest**: `yskenc:v1:` AES-256-GCM encryption for project `.env.enc` backups, Restic/S3 credentials, and alerting channel webhooks/tokens; secrets passed via process `env` (never `argv`) and scrubbed from PTY/PM2 environments
- **Host isolation**: Symlink-safe tenant PM2/Cron/Tar/Chown execution, SFTP `root`/system account blocks (`422`), and RFC 6143 `viewOnly` VNC input filtering

### 3.3 RBAC & route capability enforcement

- Factory roles (`owner`, `admin`, `operator`, `developer`, `viewer`) + custom capability policies (`packages/shared/src/capabilities.ts`)
- Fail-closed mutating route enforcement (`MUTATING_ROUTE_CAP_RULES`, with `users.impersonate` ordered ahead of `users.manage`) + authenticated read enforcement (`GET_ROUTE_CAP_RULES`) + UI route/nav guards (`FEATURE_NAV_CAPS`, `PATH_CAP_GUARDS`)

### 3.4 Remote fleet, CDN & AI agent runtimes

- Outbound fleet agents, node groups, CDN origin/cache helpers, and runtime supervision for OpenClaw, Hermes, IonClaw, and custom agent services

### 3.5 Observability, live logs & proactive alerting

- 30-second time-series metrics ring buffer (`GET /api/v1/metrics/history`, up to 120 samples) powering Dashboard `Sparkline` & `MetricRing` telemetry and the Host Go-Live Checklist
- Incremental SSE live log streaming (`GET /api/v1/logs/stream`, `journalctl -f` / `tail -F`) and `ysk-server logs vacuum`
- Proactive encrypted alerting center delivering threshold and service health notifications to **Telegram**, **Slack**, **Discord**, and **HMAC-SHA256 Webhooks** (`/api/v1/metrics/alerts/channels|test|history`)

### 3.6 CLI & Panel parity (`0` open gaps)

- 56 top-level CLI commands (59 handlers) with `--json`, `--locale`, `--data-dir`, `--limit`, and `--execute` (`exit 3` without `YSK_EXECUTE=1`)
- Instantaneous CLI ↔ running daemon synchronization via `StoreSession` deterministic IDs and `reloadIfStale`
- Only 5 intentional interactive browser-only surfaces: Web Terminal PTY, VNC RFB canvas, Host Browser UI, File preview editor, and public `/share/:token` landing

### 3.7 Multi-language (13 locales)

- Tier-1: **`zh-HK`** (Hong Kong written Chinese default), **`zh-CN`**, **`en`**
- Tier-2: **`ja`**, **`ko`**, **`hi`**, **`es`**, **`ar`** (RTL), **`fr`**, **`bn`**, **`pt`**, **`id`**, **`ur`** (RTL)
- `12,970` parity-checked keys and `56` localized About-tab guides per locale

---

## 4. Full web hosting specification (shipped)

### 4.1 Projects, release snapshots & atomic rollback

- Dedicated Linux OS user/group per project, disk quotas, staging/production environments, encrypted `.env` management, and Git deploy hooks
- **Node build pipeline & atomic releases**: configurable build commands run inside `<homeDir>/releases/<timestamp>`, switch live atomically, verify post-switch HTTP health, and support 1-click rollback (`GET /api/v1/projects/:id/releases`, `POST /api/v1/projects/:id/rollback`, `ysk-server projects releases|rollback`)

### 4.2 9 application runtimes

- **Node.js** (multi-version under `/usr/local/ysk/node/<ver>`, PM2/systemd), **PHP** (multi-version PHP-FPM pools, `php.ini` tuning, extension manager), **Python**, **Go**, **Rust**, **Java**, **Kotlin**, **Bun**, and **Static** sites connected via a single-row `WorkspaceSwitcher`

### 4.3 Nginx, Apache & PHP-FPM socket fast-path

- Automatic host PHP-FPM Unix socket detection (e.g., `/run/php/php8.3-fpm.sock` on Ubuntu 24.04) generating zero-collision `fastcgi_pass unix:...` Nginx configs
- One-click Let's Encrypt SSL issuance + **Save & Publish to Nginx** in Project Network settings, Cloudflare Real-IP integration, and Apache vhost management

### 4.4 Databases (MySQL, MariaDB, PostgreSQL, Redis)

- Multi-database, multi-user provisioning, fine-grained grants, temporary users, remote host rules, SQL service consoles, DB cluster helpers, and per-database `.sql` dump/import (`0600` temp spooling; PostgreSQL executed cleanly via `runuser -u postgres` in panel and `ysk-server db --engine postgres`)
- Redis browser, service tuning, and key inspection

### 4.5 Files, shares, FTPS, WebDAV & BT Tracker

- Canonicalized (`realpathSync`) sandboxed web file manager, expiring public shares (`/share/:token`), WebDAV, `vsftpd` FTPS (Ubuntu 24.04 compatible without deprecated `tcp_wrappers`), SFTP key manager (blocking `root`/system accounts), and built-in BT Tracker + WebTorrent seeding

### 4.6 DNS, SSL, VPN, VNC, Docker & Validators

- **DNS & SSL**: PowerDNS authoritative zones, DNSSEC, DDNS, Cloudflare API sync, Let's Encrypt ACME + custom certificate upload, and panel HTTPS management
- **Docker**: Container/image/volume/network lifecycle plus **managed Docker Compose stack editor** (`/docker` and `ysk-server docker compose up|down|logs` with privilege and host-mount guardrails)
- **VPN, VNC & Validators**: WireGuard/OpenVPN management, VNC accounts & browser canvas (`viewOnly` enforced), and L1 Validator node lifecycle (Beta)

### 4.7 Backups & cron

- Project backups save `yskenc:v1:` encrypted `.env.enc` sidecars alongside `.sql` dumps and project files; `restoreProjectBackup` restores files, decrypts env sidecars, and re-imports SQL dumps automatically
- Encrypted Restic local/S3 snapshots, control-plane store backups, trash retention, and symlink-safe per-user cron jobs

---

## 5. Professional email server & honest deliverability

### 5.1 Core goals

- Deploy a hardened self-hosted mail stack (Postfix + Dovecot + Rspamd + OpenDKIM + Let's Encrypt + SnappyMail **3.2.1** / Roundcube **1.7.7**)
- Provide automated DNS record generation and live health scoring while **stating honestly** what depends on external DNS, cloud port 25 policy, and IP reputation

### 5.2 Automated host stack

- Postfix MTA + Dovecot IMAP/POP3 bootstrap and TLS binding
- Rspamd anti-spam + OpenDKIM key generation and signing + DMARC policy helpers
- Multi-domain, multi-mailbox, alias, quota, queue flush, and webmail installer (`SnappyMail 3.2.1` on PHP `>=8.2`, `Roundcube 1.7.7`)

### 5.3 Mandatory external operator checklist (surfaced in UI & CLI)

| Type | Name / host | Content | Importance |
|------|-------------|---------|------------|
| MX | `@` | Points to mail hostname (Cloudflare: **DNS only** grey cloud) | Required |
| TXT (SPF) | `@` | `v=spf1 mx a ip4:<SERVER_IP> ~all` (or `-all`) | Required |
| TXT (DKIM) | `default._domainkey` | Generated public key from YSK Server | Required |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:…` | Strongly recommended |
| A / AAAA | `mail` | Server public IPv4 / IPv6 | Required |
| PTR (rDNS) | Server IP | Configured in **VPS / cloud provider console** to match HELO | Critical |
| TCP Port 25 | Outbound 25 | Unblocked by cloud provider, or routed via external SMTP relay | Critical |

### 5.4 Built-in diagnostics

- Live SPF / DKIM / DMARC / MX / PTR / port-25 readiness checks (`ysk-server email` & `/email`)
- Blacklist monitoring, test-send diagnostics, and warm-up guidance — never promising automatic inbox placement

---

## 6. Intelligent software updates & vulnerability management

### 6.1 Software & system inventory

- Unified software probe catalog (`software-catalog.ts`) tracking control-plane, runtimes, web/mail/DB daemons, and OS packages

### 6.2 Advisory & LLM risk analysis

- Changelog and CVE/advisory evaluation with structured recommendations (`update` / `wait` / `emergency`)

### 6.3 Controlled apply & audit

- Dry-run preview vs `--execute` + `YSK_EXECUTE=1` apply (`ysk-server updates`, `ysk-server software`, `ysk-server update`), approval gating for high-impact changes, and full before/after audit records

---

## 7. Shipped v1.3.0 tech stack summary

| Layer | Shipped technology (`v1.3.0`) | Notes |
|-------|-------------------------------|-------|
| Frontend | React `19` + TypeScript `7` + Vite `8` | Design System 2.0, Light/Dark, `390px`–`1440px+` responsive |
| Control plane & CLI | Node.js `>=22` (default `24`) + TypeScript `7` | `ysk-server` (`56` CLI commands, `59` handlers, `0` gaps) |
| Control-plane store | Native `node:sqlite` (WAL) / JSON / PostgreSQL | `sql.js` fallback; `StoreSession` live CLI ↔ daemon reload |
| Tests & CI gates | Vitest `5` + 17 `pnpm gates` + `docs:bilingual` | Ubuntu `22.04` / `24.04` / `26.04` smoke + source install CI |
| Tenant data & cache | MySQL / MariaDB / PostgreSQL / Redis | `runuser -u postgres`, `.sql` dump/import, SQL switch |
| Web & edge | Nginx (PHP-FPM socket fast-path) + Apache + PowerDNS | Let's Encrypt ACME, Cloudflare DNS/Real-IP, CDN agents |
| Containers & ops | Docker Engine + Managed Compose + SSE + Alerting | Telegram / Slack / Discord / HMAC Webhooks (`yskenc:v1:`) |
| Localization & docs | 13 UI locales (`12,970` keys) + 100 EN/ZH doc pairs | Default `zh-HK` Hong Kong written Chinese |

---

## 8. Delivery milestones (completed through v1.3.0)

### Phase 1 — Foundation & honest control plane (Shipped v1.0)

- Modular TypeScript monorepo (`shared`, `core`, `server`, `web`), RBAC, `YSK_EXECUTE=1` honesty model, `install.sh` / `uninstall.sh`, core hosting, mail, DNS/SSL, and AI tool gateway

### Phase 2 — Full parity, 13-locale i18n & supply-chain cadence (Shipped v1.1.x)

- 56 CLI commands, 13 locales (`ar`/`ur` RTL, 56 About-tab guides), Docker, Validators, BT Tracker, VPN, VNC, Host Browser, Ubuntu 22.04/24.04/26.04 CI matrix, and weekly supply-chain hardening

### Phase 3 — Design System 2.0, Passkeys & native `node:sqlite` (Shipped v1.2.0)

- Flash-free Light/Dark mode, WCAG AA tokens, `⌘K` Command Palette, Core & Installed sidebar, WebAuthn Passkey login, in-process `node:sqlite` WAL store, 30s metrics sparklines, and verified `.env.enc` + `.sql` backup restore

### Phase 4 — Release rollback, proactive alerting, responsive UI & 21-point hardening (Shipped v1.3.0)

- Node build snapshots (`releases/<ts>`) & 1-click atomic rollback, Nginx → PHP-FPM Unix socket fast-path, encrypted Telegram/Slack/Discord/Webhook alerting, managed Docker Compose editor, live SSE log streaming, `StoreSession` live CLI ↔ daemon sync, sealed CLI parity (`0` gaps), full mobile/tablet/desktop responsive UI + 5-layer message deduplication, Ubuntu 24.04 PowerDNS/Postgres/uninstaller fixes, and 21-point defense-in-depth security hardening

---

## 9. Authoritative references

- Documentation index: [INDEX.md](./INDEX.md) · Feature matrix: [product-feature-matrix.md](./product-feature-matrix.md) · Page map: [product-page-map.md](./product-page-map.md)
- Operator handbook: [user-manual/manual.md](./user-manual/manual.md) · CLI encyclopedia: [cli/reference.md](./cli/reference.md) · Security model: [security/overview.md](./security/overview.md)

*Version 1.3.0 — Updated 2026-12-08 to reflect the shipped production architecture, Design System 2.0 responsive UI, release rollback, proactive alerting, Compose stacks, sealed CLI parity, and 21-point security baseline.*
