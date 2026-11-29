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

## What's new in 1.1.38

### Security
- Weekly supply-chain pass. New Roundcube installs default to **1.7.7** (upstream 1.7 security release, 2026-11-23). SnappyMail stays **3.1.4**. Residual `ip@2.0.1` via `bittorrent-tracker` is unchanged (no upstream patch). Report: [docs/security/2026-11-29-supply-chain.md](docs/security/2026-11-29-supply-chain.md).

### Dependency upgrades
- `@testing-library/jest-dom` **8.0.0** (Dependabot #31; only break is dropping Vitest &lt;5). i18next **27.2.10** and react-i18next **18.0.3** together (#34 landed 27.2.2 / 18.0.3; Dependabot #28/#29/#32/#33 closed as superseded).
- Vitest **5.1.2**, Vite **8.4.0**, `react-router-dom` **7.18.7**, `ws` **8.23.1**, `@types/node` **26.6.11**, `@types/react` **19.3.3**, `bencode` **4.0.1**. `ip-address` override **10.7.7**. Release npm CLI stays **11.21.3**. pnpm stays **9.15.9**.

### Internal & CI
- GitHub Actions SHA pins unchanged (checkout **v7.0.1**, setup-node **v7.1.0**, `pnpm/action-setup` **v6.1.1**).
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.1.38** together.

## What's new in 1.1.37

### Security
- Weekly supply-chain pass. New SnappyMail installs default to **3.1.4** (application tarball exists; 3.1.0–3.1.2 had new-install bugs). Roundcube stays **1.7.6**. Residual `ip@2.0.1` via `bittorrent-tracker` is unchanged (no upstream patch). Report: [docs/security/2026-11-22-supply-chain.md](docs/security/2026-11-22-supply-chain.md).

### Dependency upgrades
- Vitest **5.1.1**, `react-router-dom` **7.18.6**, `sql.js` **1.17.0**, `@testing-library/user-event` **14.6.13**. `source-map-js` override **1.2.4**. Release npm CLI **11.21.3**. pnpm stays **9.15.9**. i18next 27 / react-i18next 18 stay deferred (Dependabot #28/#29; no consent).

### Internal & CI
- GitHub Actions SHA pins unchanged (checkout **v7.0.1**, setup-node **v7.1.0**, `pnpm/action-setup` **v6.1.1**).
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.1.37** together.

## What's new in 1.1.36

### Security
- Weekly supply-chain pass. New Roundcube installs default to **1.7.6** (upstream 1.7 security release, 2026-11-09). New SnappyMail installs default to **3.0.1** (application tarball exists; tags 3.0.1.1 / 3.0.1.2 publish none). Residual `ip@2.0.1` via `bittorrent-tracker` is unchanged (no upstream patch). Report: [docs/security/2026-11-15-supply-chain.md](docs/security/2026-11-15-supply-chain.md).

### Dependency upgrades
- `maxmind` **5.1.0**, Vite **8.3.8**, `@vitejs/plugin-react` **6.3.0**, `playwright-core` **1.65.1**, `ws` **8.23.0**, `sql.js` **1.16.0**, `@testing-library/user-event` **14.6.10**. brace-expansion overrides **1.1.22** / **2.1.8** / **3.0.10** / **5.0.13**. Release npm CLI stays **11.21.2**. pnpm stays **9.15.9**.

### Internal & CI
- GitHub Actions SHA pins unchanged (checkout **v7.0.1**, setup-node **v7.1.0**, `pnpm/action-setup` **v6.1.1**).
- This page keeps the latest three versions.
- **Packages** — `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.1.36** together.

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
