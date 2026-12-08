# YSK Server documentation index

> Language: English | [中文](./INDEX-ZH.md)

**Product:** single-host Linux control plane + hosting panel (`ysk-server` **v1.3.0**)  
**Not:** multi-tenant reseller SaaS, managed cloud landlord, or guaranteed global email inbox delivery.

## Start here

| Doc | Purpose |
|-----|---------|
| [../README.md](../README.md) | Product overview + v1.3.0 highlights + quick start |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Issues, Discussions, 17 `pnpm gates`, Dependabot, install CI |
| [testing/README.md](./testing/README.md) | Unit tests, Vitest 5 coverage, honesty doctrine |
| [getting-started/install.md](./getting-started/install.md) | **`install.sh`** full system stack (Ubuntu 22.04/24.04/26.04) + npm / source |
| [getting-started/uninstall.md](./getting-started/uninstall.md) | **`uninstall.sh`** clean teardown (`--keep-data` / zero-residue `--purge-data`) |
| [getting-started/setup.md](./getting-started/setup.md) | First-time setup & bootstrap credentials |
| [getting-started/go-live.md](./getting-started/go-live.md) | Production checklist (2FA, Passkeys, panel TLS, backups, alerting) |
| [getting-started/readiness.md](./getting-started/readiness.md) | Readiness probe (`ysk-server readiness --json`) |

## Architecture

| Doc | Purpose |
|-----|---------|
| [architecture/overview.md](./architecture/overview.md) | Layers, HTTP/CLI parity, honesty |
| [architecture/monorepo.md](./architecture/monorepo.md) | Packages (`ysk-server`, `ysk-server-core`, `ysk-server-shared`) & boundaries |
| [architecture/ops-honesty.md](./architecture/ops-honesty.md) | `written` ≠ `applied` + 5-layer note/status deduplication |
| [architecture/state-store.md](./architecture/state-store.md) | `json` / native `node:sqlite` (WAL) / `postgres` + live `StoreSession` reload |

## Documentation & UI standards

| Doc | Purpose |
|-----|---------|
| [docs-standard.md](./docs-standard.md) | **How we write** Panel + CLI docs (100 EN / `zh-HK` formal pairs) |
| [docs-inventory.md](./docs-inventory.md) | Domain × file × sealed parity inventory (56 CLI commands, 59 handlers) |
| [copy-i18n-standard.md](./copy-i18n-standard.md) | Copy, brand-freeze, and Hong Kong written Chinese glossary standard |
| [i18n.md](./i18n.md) | 13 locales (`12,970` keys/locale, RTL support, 56 localized About-tab guides) |
| [frontend-ui.md](./frontend-ui.md) | Design System 2.0, Light/Dark themes, responsive (`390px`–`1440px+`), dedupe |
| [product-feature-matrix.md](./product-feature-matrix.md) | Shipped capability matrix across Panel, CLI, and HTTP API |
| [product-page-map.md](./product-page-map.md) | Complete route, sidebar, `WorkspaceSwitcher`, and capability map |

## CLI (AI-first)

| Doc | Purpose |
|-----|---------|
| [cli/overview.md](./cli/overview.md) | Global flags, exit codes (`0`–`5`), locale, `StoreSession` auto-sync |
| [cli/reference.md](./cli/reference.md) | **All 56 top-level commands** (59 handlers) |
| [cli/parity.md](./cli/parity.md) | Panel ≡ CLI summary (`0` open gaps) |
| [cli/panel-parity-matrix.md](./cli/panel-parity-matrix.md) | Sealed parity matrix (`cli-panel-parity.mjs --strict`) |
| [api/overview.md](./api/overview.md) | Panel × CLI × HTTP API groups |
| [agent/README.md](./agent/README.md) | AI agent sandbox (`<dataDir>/workspace`), approval tokens, runbooks |
| [agent/commands.json](./agent/commands.json) | Machine-readable command catalog |

## Features

| Doc | Panel / domain |
|-----|----------------|
| [features/projects.md](./features/projects.md) | Sites, build snapshots (`releases/<ts>`), 1-click rollback, OS isolation |
| [features/email.md](./features/email.md) | Mail domains, SnappyMail / Roundcube, deliverability checks |
| [features/files-ftp.md](./features/files-ftp.md) | Files, public shares, WebDAV, FTPS, SFTP key guardrails |
| [features/bt-tracker.md](./features/bt-tracker.md) | BT Tracker & WebTorrent shares |
| [features/databases.md](./features/databases.md) | MySQL / MariaDB / PostgreSQL (`runuser -u postgres`) / Redis |
| [features/dns-ssl-nginx.md](./features/dns-ssl-nginx.md) | PowerDNS, Let's Encrypt SSL, Nginx + PHP-FPM socket fast-path |
| [features/nginx-sites.md](./features/nginx-sites.md) | Nginx site console |
| [features/apache.md](./features/apache.md) | Apache sites & settings |
| [features/runtimes.md](./features/runtimes.md) | Node / PHP / Python / Go / Rust / Java / Kotlin / Bun / static |
| [features/vpn.md](./features/vpn.md) | VPN server + client |
| [features/docker.md](./features/docker.md) | Docker engine + managed Docker Compose stack editor |
| [features/validators.md](./features/validators.md) | L1 validator nodes (Beta) |
| [features/vnc.md](./features/vnc.md) | VNC accounts, RFC 6143 `viewOnly` filtering & share |
| [features/security-auth.md](./features/security-auth.md) | Login, WebAuthn Passkeys, TOTP 2FA, API keys, audit |
| [features/defense.md](./features/defense.md) | Firewall, fail2ban, Defense center |
| [features/backups-cron.md](./features/backups-cron.md) | Project/Restic backups (`.env.enc` + `.sql`) & cron |
| [features/logs-metrics.md](./features/logs-metrics.md) | Live SSE log streaming, 30s metrics history & encrypted alerting |
| [features/cdn-agents.md](./features/cdn-agents.md) | CDN & fleet agents |
| [features/users-rbac.md](./features/users-rbac.md) | Users, packages, full `GET` + mutating RBAC route guards |
| [features/system-host.md](./features/system-host.md) | Host, network, updates, Web Terminal, panel TLS |
| [features/host-browse.md](./features/host-browse.md) | Host Browser (panel-only UI with mobile touch & soft-keyboard) |
| [features/ai-tools.md](./features/ai-tools.md) | Sandboxed AI tools, `ask`, playbooks |
| [features/migrate.md](./features/migrate.md) | Host migrate |

## Operations & security

| Doc | Purpose |
|-----|---------|
| [deploy/root-execute.md](./deploy/root-execute.md) | `root` + `YSK_EXECUTE=1` execution contract |
| [deploy/systemd.md](./deploy/systemd.md) | Control-plane `ysk-server.service` unit |
| [deploy/backup.md](./deploy/backup.md) | Backup & verified restore operations |
| [deploy/real-ops.md](./deploy/real-ops.md) | Real host execution vs degraded/dry-run mode |
| [deploy/isolation.md](./deploy/isolation.md) | Symlink-safe project OS user isolation |
| [security/overview.md](./security/overview.md) | 21-point defense-in-depth security model |
| [security/rbac-route-audit.md](./security/rbac-route-audit.md) | Mutating + `GET` RBAC route capability coverage |
| [security/2fa.md](./security/2fa.md) | Panel Passkeys, TOTP 2FA & SSH 2FA |
| [security/ssh.md](./security/ssh.md) | SSH identities & SFTP rules |
| [api/overview.md](./api/overview.md) | HTTP API map |

## Legal

| Doc | Purpose |
|-----|---------|
| [legal/README.md](./legal/README.md) | Terms, Privacy, Disclaimer — official EN + `zh-HK` |
| [../LICENSE](../LICENSE) | MIT source licence |

## User manual

| Doc | Purpose |
|-----|---------|
| [user-manual/manual.md](./user-manual/manual.md) | Operator handbook — Day-0 to Day-N (EN) |
| [user-manual/manual-ZH.md](./user-manual/manual-ZH.md) | 操作員手冊 — Day-0 至 Day-N（香港書面語） |

## Spec & history

| Doc | Note |
|-----|------|
| [AI-Secure-Linux-Server-Manager-Spec.md](./AI-Secure-Linux-Server-Manager-Spec.md) | Product specification (v1.3.0 baseline, EN) |
| [AI-Secure-Linux-Server-Manager-Spec-ZH.md](./AI-Secure-Linux-Server-Manager-Spec-ZH.md) | Product specification summary (v1.3.0 baseline, Chinese) |
| [_archive/](./_archive/) | Historical gap lists, phase notes, code reviews |

## Bilingual conventions

- Every formal doc has a structurally parallel **`-ZH.md`** sibling written in **Hong Kong Traditional Chinese (`香港書面語`)** with identical headings, code blocks, and tables.
- Verify structure anytime with `pnpm docs:bilingual` (`node scripts/docs-bilingual-check.mjs`, 100 formal pairs).
- Prefer **CLI + `--json`** for AI agents; host mutations remain **dry-run** until `--execute` + `YSK_EXECUTE=1` (and `root` where required).
- Historical audit snapshots: [Security Phase 0](security/phase-0-review.md) · [Security Phase 7](security/phase-7-review.md) · [Security audit 1.0.8](security/audit-1.0.8.md).
