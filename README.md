<p align="center">
  <img src="apps/web/public/logo.svg" width="72" alt="YSK Server" />
</p>

# YSK Server

The Linux control plane for a host you own: web panel, CLI, and API for sites, mail, data, edge, and defense on one VPS or bare metal.

Language: [中文](README.zh.md) · English

| | |
|---|---|
| **Company** | [YSK Limited](https://ysk.hk/) |
| **Website** | [https://ysk.hk/](https://ysk.hk/) |
| **Product** | [https://ysk.hk/products/ysk-server](https://ysk.hk/products/ysk-server) |
| **Contact** | [email@ysk.hk](mailto:email@ysk.hk) |
| **Version** | 1.4.0 |
| **License** | MIT |

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="npm ysk-server" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043" /></a>
  <a href="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="13 locales" src="https://img.shields.io/badge/locales-13-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

## Overview

Free, open, **single-host**. Not a multi-tenant panel-as-a-service. You install it on your machine; the same core drives the UI, `ysk-server` CLI, and HTTP API — including AI agents.

| Own the machine | One control plane | Honest apply | Production stack |
|:----------------|:------------------|:-------------|:-----------------|
| One Linux host you operate — VPS or bare metal | Panel, CLI, and API share one model | Host writes need **root** + `YSK_EXECUTE=1`. Dry-run never reports success | Sites, mail, databases, DNS/SSL, defense, Docker |

## Features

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
| **Validators** | 10-chain L1 nodes & HTTPS/WSS RPC Gateway |

## Requirements

**Ubuntu 22.04 / 24.04 / 26.04** as **root**. Other Linux: best-effort. Node.js **22+**.

## Quick start

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
```

`install.sh` writes the systemd unit, bootstrap TLS, and prints a **one-time** admin password.

1. Open **`https://<server-ip>:9287`** (accept the self-signed warning once).
2. Sign in with the credentials at the end of install (also `$dataDir/BOOTSTRAP-CREDENTIALS.txt`).
3. Change the password. Turn on 2FA.
4. Issue a trusted panel certificate when you have a domain.

## What's new in 1.4.0

### New features
- **10-chain production `rpc` mode & Nginx HTTPS/WSS RPC Gateway** — all 10 L1 chains (`eth`, `avax`, `near`, `ada` with Ogmios v7 JSON-RPC/WS sidecar, `btc` Bitcoin Core 31.3 + `testnet4`/`txindex`/`rest`, `cosmos` Tendermint + LCD REST `1317` / gRPC `9090`, `sui` with index processing, `aptos`, `dot`, `sol` Agave HTTP `8899` + PubSub WS `8900`) support production `rpc` profiles plus one-click Nginx HTTPS + WSS publishing (`ysk-server validators rpc-publish|rpc-unpublish|rpc-gateway`), dual-mode `yskrpc_<32hex>` API-key auth (`X-YSK-RPC-Key` / `Bearer` headers and `/k/<key>` URL paths), rate limiting, CORS allowlists, admin/debug method blocking, and ready-to-paste `viem` / `@solana/web3.js` / `@mysten/sui` / `cosmjs` / `@ysk-kit/rpc` snippets.
- **Validator proactive alerting & slashing-safety guards** — duplicate consensus/producer public-key detection blocks accidental double-sign starts, and `/metrics` proactive alerting dispatches Telegram, Slack, Discord, or HMAC Webhook notifications on container `OOMKilled` (exit 137), `peers === 0`, 15-minute block height stalls, and Cardano KES certificate expiry (`<= 7d`).

### Improvements & Dependency upgrades
- **16+1 verified Dec 2026 L1 client upgrades** — Reth **v2.12.1**, Geth **v1.17.11**, Nethermind **2.3.0**, Lighthouse **v8.3.3**, Prysm **v7.4.0** (GCR), Teku **26.11.1**, Nimbus **multiarch-v26.11.2**, AvalancheGo **v1.15.3**, NEAR **2.15.0**, Cardano **11.1.3** + Ogmios **v7.0.0** + Mithril **2624.0-c1c8be9**, Bitcoin Core **31.3**, Gaia **v29.2.1**, Sui **v1.85.2/v1.85.3**, Aptos **v1.50.1**, Polkadot **stable2611**, and Agave **v3.1.14**, backed by OCI Registry Manifest tag verification.

### Fixes
- **Realistic validator RAM budgets, 10-chain health probes & firewall accuracy** — raised default memory limits on Sui (`24g`/`32g`), Aptos (`16g`), and Solana (`32g`/`48g`), split dual-service Ethereum `el`/`cl` RAM `65%/35%`, preserved custom `limits` across upgrades/edits, wired all 10 chains in `defaultHealthProbe`, allocated non-overlapping 21-port Solana gossip spans, and enforced exact TCP/UDP/range P2P UFW rules with cleanup on delete.

### Security
- **Validator Compose sandbox & RPC auth hardening** — `validateValidatorComposeSafety` rejects `privileged`, host namespaces, `cap_add`, `devices`, `docker.sock`, and out-of-instance host bind-mounts; validator directories enforce `0700` and key files `0600`; strict IPv4 regex blocks `sed` config injection; Bitcoin Core enforces deterministic HMAC-SHA256 `-rpcauth` (`0600`) and `-disablewallet=1`.

### Internal & CI
- Added RPC Gateway and proactive validator alerting test suites, aligned Ubuntu CI PHP version detection assertions, and expanded 13-locale parity catalogs (`12,997` keys per locale).
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.4.0** together.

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

### Other ways

```bash
npm install -g ysk-server
sudo ysk-server setup --admin-user admin --admin-password '<strong-password>' --data-dir /var/lib/ysk-server
export YSK_EXECUTE=1
sudo ysk-server serve
```

Weak default password `admin` is rejected. Prefer `install.sh` on a fresh host.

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

## Documentation

- [Install](docs/getting-started/install.md)
- [Uninstall](docs/getting-started/uninstall.md)
- [Docs index](docs/INDEX.md)
- [CLI reference](docs/cli/reference.md)
- [Agent commands](docs/agent/commands.json)
- [Agent skill](.grok/skills/ysk-server/SKILL.md)
- [Changelog](./CHANGELOG.md)
- [Contributing](./CONTRIBUTING.md)

## License

MIT — see [LICENSE](./LICENSE).

---

[YSK Limited](https://ysk.hk/) · [https://ysk.hk/](https://ysk.hk/) · [email@ysk.hk](mailto:email@ysk.hk)

Copyright © 2026 YSK Limited.
