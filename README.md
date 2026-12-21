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
| **Version** | 1.5.0 |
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

## What's new in 1.5.0

### New features
- **`ysk.hk` architectural dark-first layout & desktop Mega-Menu** — restyled `apps/web` to the obsidian palette (`#000000` / `#131314` / `#1d1d1d` / `#212020`, `#e1dfe9` light contrast band, solid cobalt accents, `0px` sharp corners, 5-column grid guides, `.btn-wipe`, zero-CDN fonts keeping CSP `font-src 'self'`). Switched default theme to `dark` (3-state `dark → light → system → dark` toggle retained) and replaced the left sidebar with a `66px` top navbar + 4 capability-filtered 5-column Mega-Menus (`≤1024px` drawer retained) and a `#000000` 5-column footer.

### Fixes
- **Full-panel layout audit remediation (P0/P1/P2)** — cleared `1025px` header overlap and `+5px` overflow across 46 pages, fixed dark/light `/login` input/button/wordmark contrast, fixed mobile `/share/:token` topbar/card/footer and `/files` `390px` toolbar wrapping, themed `ErrorBoundary` to dark/light sharp cards, squared remaining pill controls (including `/protection` `.def-ramp__step`), replaced corner miter seams with inset shadows, and polished `.btn--primary`, `/legal`, `/support`, `/projects`, and `VncViewer`.

### Dependency upgrades
- `typescript` **7.0.2** → **7.1.2** (Dependabot [#45](https://github.com/yanshekki/ysk-server/pull/45)).

### Internal & CI
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.5.0** together.

## What's new in 1.4.2

### Security
- **ws 8.23.4** — High DoS patches (8.23.2 memory-exhaustion / uncaught-exception; 8.23.4 unaborted deflate and quadratic frame chunks) with override `ws@<8.23.4`.
- **SnappyMail 3.3.3** — default download moves off 3.2.1 (3.3.1 XSS/SSRF). Roundcube stays **1.7.7**.
- **semver 7.8.6** override for moderate ReDoS GHSA-rfgr-cjwv-66j6. `ip@2.0.1` via `bittorrent-tracker@11.2.3` is still unpatched upstream; no fork.

### Fixes
- `install.sh` repairs `@simplewebauthn/server@14.2.1`, matching core. Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42) failed Install matrix smoke because the repair was still 14.1.0.

### Dependency upgrades
- Production set from #42 plus later patches: `@simplewebauthn/server` **14.2.1**, `@simplewebauthn/browser` **14.2.0**, `playwright-core` **1.66.1**, `yaml` **2.9.1**, `ws` **8.23.4**. Also Vite **8.4.4**, i18next **27.2.15**, `react-i18next` **18.0.4**, `react-router-dom` **7.18.8**, `@types/react` **19.3.4**, tsx **4.23.16**.

### Internal & CI
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.4.2** together. Supersedes Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42).

## What's new in 1.4.1

### Security
- **API review findings 1–20 and Low items in 21** — fail-closed unmatched GET, outbound SSRF pinning, 90-day TTL on new API keys, structured Compose YAML policy, object-level project mutate checks, streaming downloads, authenticated RPS/SSE limits, HttpOnly `ysk_session` cookie, required WebAuthn `userVerification`, impersonation audit, RPC `confirmPublic`, workspace-bounded tool roots, and related Low items (HSTS, CORS reflect, explicit scrypt). Compatibility kept for existing public binds and Bearer sessions. See [#39](https://github.com/yanshekki/ysk-server/pull/39).

### Dependency upgrades
- `yaml` **2.8.1** → **2.8.3** (Dependabot [#41](https://github.com/yanshekki/ysk-server/pull/41)).

### Internal & CI
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.4.1** together.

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

<p align="center">
  <img src="docs/assets/screenshots/panel-login-en.jpg" alt="YSK Server sign-in — bilingual console login with passkey support" width="920" />
</p>
<p align="center"><sub>Sign in — bilingual console login with passkey support</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-projects-en.jpg" alt="YSK Server projects — sites, runtimes, and Git deploy" width="920" />
</p>
<p align="center"><sub>Projects — sites, runtimes, and Git deploy</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-files-en.jpg" alt="YSK Server files — file manager, public shares, and WebDAV" width="920" />
</p>
<p align="center"><sub>Files — manager, public shares, and WebDAV</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-databases-en.jpg" alt="YSK Server databases — MySQL, MariaDB, PostgreSQL, and Redis" width="920" />
</p>
<p align="center"><sub>Databases — MySQL, MariaDB, PostgreSQL, and Redis</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-protection-en.jpg" alt="YSK Server Defense Center — firewall, fail2ban, and response presets" width="920" />
</p>
<p align="center"><sub>Defense Center — firewall, fail2ban, and response presets</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-metrics-en.jpg" alt="YSK Server metrics — live host telemetry and history" width="920" />
</p>
<p align="center"><sub>Metrics — live host telemetry and history</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-terminal-en.jpg" alt="YSK Server terminal — web shell with per-user identity" width="920" />
</p>
<p align="center"><sub>Terminal — web shell with per-user identity</sub></p>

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
