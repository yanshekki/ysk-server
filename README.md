<p align="center">
  <img src="apps/web/public/logo.svg" width="72" alt="YSK Server" />
</p>

<h1 align="center">YSK Server</h1>

<p align="center">
  <strong>The Linux control plane for a host you own.</strong><br />
  Web panel, CLI, and API — sites, mail, data, edge, and defense on one VPS or bare metal.
</p>

<p align="center">
  <a href="./README-ZH.md">中文</a>
  ·
  <a href="https://ysk.hk/products/ysk-server">Product page</a>
  ·
  <a href="https://ysk.hk/">ysk.hk</a>
  ·
  <a href="mailto:email@ysk.hk">email@ysk.hk</a>
  ·
  <a href="https://www.npmjs.com/package/ysk-server">npm</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="npm ysk-server" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043" /></a>
  <a href="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="13 locales" src="https://img.shields.io/badge/locales-13-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

> Language: **English** · [中文（香港書面語）](./README-ZH.md)

Free, open, **single-host**. Not a multi-tenant panel-as-a-service. You install it on your machine; the same core drives the UI, `ysk-server` CLI, and HTTP API — including AI agents.

## Why

| Own the machine | One control plane | Honest apply | Production stack |
|:----------------|:------------------|:-------------|:-----------------|
| One Linux host you operate — VPS or bare metal | Panel, CLI, and API share one model | Host writes need **root** + `YSK_EXECUTE=1`. Dry-run never reports success | Sites, mail, databases, DNS/SSL, defense, Docker |

## What's new in 1.3.0

### New features
- **Release snapshots, 1-click rollback & PHP-FPM socket fast-path** — Node build pipelines deploy into `<homeDir>/releases/<timestamp>` with atomic live-switching and instant rollback (`/api/v1/projects/:id/releases|rollback`); PHP projects auto-detect host PHP-FPM Unix sockets (`fastcgi_pass unix:...`).
- **Proactive encrypted alerting, Compose stack editor & live SSE logs** — push alerts to Telegram, Slack, Discord, and HMAC Webhooks (`yskenc:v1:` encrypted secrets), edit/deploy Docker Compose YAML stacks in `/docker` and CLI, stream live `journalctl -f` / `tail -F` SSE logs, and sync CLI ↔ running daemon instantaneously via `StoreSession` auto-reload across 59 CLI handlers.

### Improvements
- **Mobile, tablet & desktop responsive UI + message deduplication** — `1024px` slide-over drawer, single-row touch-scrollable `WorkspaceSwitcher` across 19 pages, `16px` mobile inputs (no iOS zoom), Host Browser soft-keyboard (`⌨`), `0px` horizontal overflow across 240 multi-viewport renders, zero-CSP external `/theme-init.js`, and 5-layer `OpsResult.notes` / `PageStatusBar` / Toast / banner deduplication.

### Fixes
- **Ubuntu 24.04 stack & CLI reliability** — `install.sh` auto-resolves `systemd-resolved` port 53 conflicts for PowerDNS, splits Ubuntu/Debian PHP repos, runs Postgres ops via `runuser -u postgres`, isolates tenant Node/Python from `/usr/local/bin`, ensures zero-residue `uninstall.sh --purge-data`, and hardens CLI `--data-dir`, `--help`, and `YSK_EXECUTE=1` (`exit 3`) gates.

### Security
- **21-point defense-in-depth hardening** — `<dataDir>/workspace` sandbox for AI `ToolExecutor`, parameter-bound non-replayable approval tokens, SFTP `root`/system account blocks, symlink-safe tenant PM2/Cron/Tar/Chown isolation, strict WebAuthn Origin checks, RFC 6143 `viewOnly` VNC filtering, full `GET` RBAC coverage, `0600` `ysk.json` & masked install logs, and Node tarball SHA-256 verification.

### Internal & CI
- Sealed CLI parity (`cli-panel-parity.mjs --strict`, `0` open gaps), refreshed `install/checksums.sha256`, and updated bilingual docs.
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.3.0** together.

## What's new in 1.2.0

### New features
- **Design System 2.0 & Light/Dark themes** — flash-free theme resolution (`system` / `light` / `dark`), WCAG AA contrast tokens, 3-tier button sizing, 50+ vector SVG icons, slide-over `Drawer`, SVG telemetry `Sparkline` & `MetricRing`, modal `⌘K` / `Ctrl+K` Command Palette, Go-Live checklist, and mobile Web Terminal quick-key bar.
- **WebAuthn Passkey sign-in** — one-tap passwordless Passkey login on `/login` (`POST /api/v1/auth/webauthn/login/begin|finish`).

### Improvements
- **Native `node:sqlite` (WAL) store & SWR UX** — in-process `node:sqlite` replaces `sql.js` child-process writes (`sql.js` kept as fallback); streamlined **Core & Installed** sidebar; parallel SWR Dashboard bootstrap with 30s time-series history; one-click SSL issue + **Save & Publish to Nginx** in Project Network; per-DB SQL export.

### Fixes
- **Verified backup restore & i18n cleanup** — `restoreProjectBackup` now restores encrypted `.env.enc` sidecars and imports `.sql` dumps; fixed `NginxPage` false-green status badge, raw ISO dates, and corrupted `{{...}}` placeholders / CLI flags in `zh-HK` and `zh-CN`.

### Security
- Restic and SQL credentials pass via process `env` (never `argv`), Restic/S3 secrets use `yskenc:v1:` encryption at rest, Postgres spool files use `0600`, and `users.impersonate` precedes `users.manage` in central route guards.

### Internal & CI
- Added `pnpm i18n:check-placeholders` to `pnpm gates` and updated bilingual docs.
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.2.0** together.

## What's new in 1.1.39

### Security
- Weekly supply-chain pass. New SnappyMail installs default to **3.2.1** (upstream 3.2.0 security release, 2026-11-30; 3.2.1, 2026-12-02, is the first 3.2.x used). Roundcube stays **1.7.7**. Residual `ip@2.0.1` via `bittorrent-tracker` is unchanged (no upstream patch). `cross-spawn` override **7.1.2**. Report: [docs/security/2026-12-06-supply-chain.md](docs/security/2026-12-06-supply-chain.md).

### Dependency upgrades
- Vite **8.4.1**, `@vitejs/plugin-react` **6.3.1**, i18next **27.2.11**, `maxmind` **5.1.1**, `playwright-core` **1.65.2**, `@testing-library/user-event` **14.6.14**. Override: `cross-spawn` **7.1.2**. Release npm CLI stays **11.21.3**. pnpm stays **9.15.9**.

### Internal & CI
- `actions/setup-node` SHA-pinned at **v7.2.0**. checkout stays **v7.0.1**, `pnpm/action-setup` stays **v6.1.1**.
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.1.39** together.

[Full changelog](./CHANGELOG.md)

## Panel

<p align="center">
  <img src="docs/assets/screenshots/panel-dashboard-en.jpg" alt="YSK Server dashboard — service health, readiness, and apply status" width="920" />
</p>
<p align="center"><sub>Dashboard — live service health, readiness, and apply honesty</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-system-tools-en.jpg" alt="YSK Server system tools — identity, panel HTTPS, network, and storage" width="920" />
</p>
<p align="center"><sub>System tools — identity, panel HTTPS, network, and storage</sub></p>

## Install

**Ubuntu 22.04 / 24.04 / 26.04** as **root**. Other Linux: best-effort.

### Recommended

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
```

`install.sh` writes the systemd unit, bootstrap TLS, and prints a **one-time** admin password.

### After install

1. Open **`https://<server-ip>:9287`** (accept the self-signed warning once).
2. Sign in with the credentials at the end of install (also `$dataDir/BOOTSTRAP-CREDENTIALS.txt`).
3. Change the password. Turn on 2FA.
4. Issue a trusted panel certificate when you have a domain.

### Other ways

```bash
npm install -g ysk-server
sudo ysk-server setup --admin-user admin --admin-password 'YourStrongPass1!' --data-dir /var/lib/ysk-server
export YSK_EXECUTE=1
sudo ysk-server serve
```

Weak default `admin` is rejected. Prefer `install.sh` on a fresh host.

```bash
git clone https://github.com/yanshekki/ysk-server.git
cd ysk-server
sudo ./install.sh
```

### Uninstall

```bash
sudo ./uninstall.sh --all --keep-data --yes
# also wipe registered data:
sudo ./uninstall.sh --all --purge-data --yes
```

Guides: [install](docs/getting-started/install.md) · [uninstall](docs/getting-started/uninstall.md) · [docs index](docs/INDEX.md)

## Capabilities

| Area | What ships |
|:-----|:-----------|
| **Sites** | Projects, Git deploy, per-site isolation |
| **Files** | File manager, public shares, WebDAV, FTPS, BT Tracker / WebTorrent |
| **Mail** | Domains, mailboxes, deliverability checks (inbox reputation is not guaranteed) |
| **Data** | MySQL, MariaDB, PostgreSQL, Redis |
| **Edge** | DNS, SSL, Nginx, Apache, CDN agents |
| **Security** | Protection, SSH / 2FA, VPN, VNC |
| **Containers** | Docker engine |
| **Ops** | Metrics, logs, terminal, cron, backups, updates |
| **Validators** | L1 nodes (Beta) |

## CLI

```bash
ysk-server readiness --json
ysk-server help --locale en
export YSK_EXECUTE=1    # required for real host mutations
```

[CLI reference](docs/cli/reference.md) · [agent commands](docs/agent/commands.json) · [agent skill](.grok/skills/ysk-server/SKILL.md)

## Honesty

- Installing the panel **does not** make global mail inbox delivery a given. DNS, PTR, and port 25 are still yours.
- Dangerous host operations stay **dry-run** until `YSK_EXECUTE=1`. A blocked result is not success.
- The first panel certificate is self-signed. Replace it with Let’s Encrypt (or your own) when the host has a name.

## Support

YSK Server is **free**. If it helps:

- Panel **Support** (`/support`) — creator, donate, crypto handles
- [Linktree](https://linktr.ee/yanshekki) · GitHub Sponsors
- Crypto: `yanshekki.eth` (EVM) · `yanshekki.near` · `$yanshekki` (ADA)
- Hands-on work: **YSK Limited** — write to us (no prices on this page)
- Bugs and questions: [email@ysk.hk](mailto:email@ysk.hk) · [Issues](https://github.com/yanshekki/ysk-server/issues) · [Discussions](https://github.com/yanshekki/ysk-server/discussions)
- Legal: [Terms](./docs/legal/terms.md) · [Privacy](./docs/legal/privacy.md) · [Disclaimer](./docs/legal/disclaimer.md) (panel `/legal`)

## Development

```bash
pnpm install && pnpm build
pnpm --filter ysk-server exec node --import tsx/esm src/cli.ts setup --data-dir .ysk --json
pnpm --filter ysk-server exec node --import tsx/esm src/cli.ts serve --data-dir .ysk
```

Architecture and contribution notes live under **[docs/](docs/INDEX.md)** and **[CONTRIBUTING.md](./CONTRIBUTING.md)**.

---

<p align="center">
  <strong>YSK Server</strong> · control without a landlord ·
  <a href="https://ysk.hk/products/ysk-server">Product page</a> ·
  <a href="https://ysk.hk/">ysk.hk</a> ·
  <a href="mailto:email@ysk.hk">email@ysk.hk</a>
</p>
