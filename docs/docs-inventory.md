# Documentation inventory (Panel + CLI)

> Language: English | [中文](./docs-inventory-ZH.md)

Tracks **documentation** coverage and parity state through **YSK Server v1.5.1** (`2026-12-27`).  
Standards: [docs-standard.md](./docs-standard.md). Programme slices: **D0–D5** + **v1.2.0 / v1.3.0 / v1.4.0 / v1.4.1 / v1.4.2 / v1.5.0 / v1.5.1 seal**.

| Status | Meaning |
|--------|---------|
| ⬜ | Not started against L2/L3 template |
| 🔶 | Partial / needs refresh |
| ✅ | Meets template (EN+ZH structurally parallel & v1.3.0 verified) |

---

## Programme progress

| Slice | Deliverable | % | Status |
|-------|-------------|---|--------|
| **D0** | Standard + template + this inventory + INDEX links | 10% | ✅ done |
| **D1** | `cli/overview` + `cli/reference` + `commands.json` | 35% | ✅ done |
| **D2** | Domain handbooks (`vpn`, `vnc`, `apache`, `system-host`, `databases`, `runtimes`, `docker`, `validators`) | 60% | ✅ done |
| **D3** | Remaining `features/*` handbooks deepened + v1.3.0 capabilities | 85% | ✅ done |
| **D4** | INDEX polish, `user-manual` Day-0…N, agent docs, parity ZH | 95% | ✅ done |
| **D5** | `docs:bilingual` (102 formal pairs) + `cli-panel-parity.mjs --strict` (`0` open gaps) | 100% | ✅ sealed (v1.3.0) |

---

## L3 — CLI encyclopedia

| File | Coverage state (v1.3.0) | Slice |
|------|-------------------------|-------|
| `cli/overview{,-ZH}.md` | All command groups, exit codes `0`–`5`, `--data-dir`, `StoreSession` auto-reload | ✅ D1 / v1.3.0 |
| `cli/reference{,-ZH}.md` | All 56 top-level commands (including releases/rollback, Compose stacks, alerting, Postgres ops, RBAC) | ✅ D1 / v1.3.0 |
| `agent/commands.json` | Full machine-readable catalog aligned with `CLI_COMMANDS` | ✅ D1 / v1.3.0 |
| `cli/parity{,-ZH}.md` | Bilingual parity summary (`0` missing, `0` partial, `5` intentional panel-only) | ✅ D4 / v1.3.0 |
| `cli/panel-parity-matrix{,-ZH}.md` | Strict parity matrix gated by `pnpm gates` | ✅ D4 / v1.3.0 |

### Top-level CLI commands (code SSOT, `n=56` commands / `59` handlers)

`setup` `update` `serve` `system` `stack` `tools` `ask` `projects` `users` `packages` `rbac` `audit` `security` `backup` `templates` `hosting` `dns` `logs` `host` `nginx` `ssl` `db-cluster` `ssh-key` `ssh-2fa` `services` `defense` `protection` `cdn` `agents` `fleet` `agent` `store` `files` `cron` `email` `health` `notifications` `readiness` `doctor` `migrate` `vpn` `vnc` `apache` `network` `real-ip` `updates` `software` `db` `redis` `ftp` `runtimes` `bt-tracker` `validators` `docker` `version` `help`

All 56 top-level commands are documented in `cli/reference{,-ZH}.md` and verified by `node scripts/cli-panel-parity.mjs --strict`.

---

## L2 — Feature handbooks (23 domains)

| Domain | Files | Panel route(s) | Primary CLI | Doc status | Slice |
|--------|-------|----------------|-------------|------------|-------|
| projects | `projects{,-ZH}.md` | `/projects` | `projects`, `templates` | ✅ | D3 / v1.3.0 |
| email | `email{,-ZH}.md` | `/email` | `email` | ✅ | D3 / v1.3.0 |
| files-ftp | `files-ftp{,-ZH}.md` | `/files`, `/ftp` | `files`, `ftp` | ✅ | D3 / v1.3.0 |
| bt-tracker | `bt-tracker{,-ZH}.md` | `/bt-tracker` | `bt-tracker` | ✅ | D3 |
| databases | `databases{,-ZH}.md` | `/databases/*`, `/redis` | `db`, `redis`, `db-cluster` | ✅ | D2 / v1.3.0 |
| dns-ssl-nginx | `dns-ssl-nginx{,-ZH}.md` | `/dns`, `/ssl`, `/nginx` | `dns`, `ssl`, `nginx` | ✅ | D3 / v1.3.0 |
| nginx-sites | `nginx-sites{,-ZH}.md` | `/nginx` sites UI | `nginx` | ✅ | D3 |
| apache | `apache{,-ZH}.md` | `/apache` | `apache` | ✅ | D2 |
| runtimes | `runtimes{,-ZH}.md` | 9 runtime pages | `runtimes`, `hosting` | ✅ | D2 / v1.3.0 |
| docker | `docker{,-ZH}.md` | `/docker` (containers + Compose stacks) | `docker` | ✅ | D2 / v1.3.0 |
| validators | `validators{,-ZH}.md` | `/validators` (Beta) | `validators` | ✅ | D2 |
| security-auth | `security-auth{,-ZH}.md` | `/login`, `/security` (Passkeys + 2FA) | `security`, `ssh-key`, `ssh-2fa`, `audit` | ✅ | D3 / v1.3.0 |
| defense | `defense{,-ZH}.md` | `/protection/*` | `defense`, `protection` | ✅ | D3 / v1.3.0 |
| vpn | `vpn{,-ZH}.md` | `/vpn` | `vpn` | ✅ | D2 |
| vnc | `vnc{,-ZH}.md` | `/vnc` | `vnc` | ✅ | D2 / v1.3.0 |
| users-rbac | `users-rbac{,-ZH}.md` | `/users` | `users`, `packages`, `rbac` | ✅ | D3 / v1.3.0 |
| system-host | `system-host{,-ZH}.md` | `/system/*`, `/updates`, `/terminal` | `host`, `network`, `real-ip`, `updates`, `software`, `services` | ✅ | D2 / v1.3.0 |
| backups-cron | `backups-cron{,-ZH}.md` | `/backups`, `/cron` | `backup`, `cron` | ✅ | D3 / v1.3.0 |
| logs-metrics | `logs-metrics{,-ZH}.md` | `/logs`, `/metrics` (SSE + alerting) | `logs`, `host`, `notifications` | ✅ | D3 / v1.3.0 |
| cdn-agents | `cdn-agents{,-ZH}.md` | `/cdn`, `/agents` | `cdn`, `agents`, `fleet` | ✅ | D3 |
| ai-tools | `ai-tools{,-ZH}.md` | AI drawers / approvals | `tools`, `ask` | ✅ | D3 / v1.3.0 |
| migrate | `migrate{,-ZH}.md` | `/system/migrate` | `migrate` | ✅ | D3 |
| host-browse | `host-browse{,-ZH}.md` | `/browse` | ⚠️ panel-only | ✅ | D3 / v1.3.0 |

---

## L0 / L1

| File | Coverage state (v1.3.0) | Slice |
|------|-------------------------|-------|
| `INDEX{,-ZH}.md` | All 23 feature handbooks, UI/i18n standards, product maps, install/uninstall | ✅ D4 / v1.3.0 |
| `user-manual/manual{,-ZH}.md` | Day-0…Day-N flows including Passkeys, releases/rollback, Compose, alerting, mobile UI | ✅ D4 / v1.3.0 |
| `agent/README{,-ZH}.md` | `<dataDir>/workspace` sandbox, parameter-bound approval tokens, JSON CLI workflows | ✅ D4 / v1.3.0 |
| `README{,-ZH}.md` | Latest three releases (`1.3.0`, `1.2.0`, `1.1.39`), install/uninstall, honesty | ✅ D5 / v1.3.0 |

---

## Explicit panel-only surfaces (5 intentional interactive UIs)

| ID | Rationale |
|----|-----------|
| Browser terminal PTY (`/terminal`) | Interactive browser PTY + mobile quick-key bar (operators on SSH already have a shell) |
| In-panel VNC canvas (`/vnc`) | Interactive RFB canvas with RFC 6143 `viewOnly` filtering (`vnc session mint` is CLI metadata) |
| Host Browse Chromium UI (`/browse`) | Interactive remote browser viewport with mobile touch-scroll and soft-keyboard (`⌨`) |
| File preview editor (`/files`) | Interactive text/code editor UX; CLI uses `files read` / `files write` |
| Public `/share/:token` landing | Public HTTP download page; shares are created/managed via `files shares` |

---

## Checks

```bash
pnpm gates
pnpm docs:bilingual
```

*Last updated: 2026-12-27 — YSK Server v1.5.1 (102 formal EN/ZH pairs, 0 CLI parity gaps).*
