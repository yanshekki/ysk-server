<p align="center">
  <img src="https://raw.githubusercontent.com/yanshekki/ysk-server/main/apps/web/public/logo.svg" width="72" alt="YSK Server" />
</p>

<h1 align="center">ysk-server</h1>

<p align="center">
  <strong>The Linux control plane for a host you own.</strong><br />
  CLI <code>ysk-server</code> · HTTP API · embedded web panel.
</p>

<p align="center">
  <a href="https://github.com/yanshekki/ysk-server#readme">GitHub</a>
  ·
  <a href="https://github.com/yanshekki/ysk-server/blob/main/README-ZH.md">中文</a>
  ·
  <a href="https://ysk.hk/">ysk.hk</a>
  ·
  <a href="mailto:email@ysk.hk">email@ysk.hk</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="npm" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="13 locales" src="https://img.shields.io/badge/locales-13-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

Free, open, **single-host**. Install on your VPS or bare metal. The same core drives the panel, the CLI, and the API — including AI agents.

Host writes need **root** + `YSK_EXECUTE=1`. Dry-run never reports success.

## What's new in 1.5.0

### New features
- **`ysk.hk` architectural dark-first layout & desktop Mega-Menu** — restyled `apps/web` to obsidian `#131314`, `0px` sharp corners, solid cobalt accents, 5-column grid guides, zero-CDN fonts, default `dark` theme (3-state toggle retained), `66px` top navbar + 4 Mega-Menus (`≤1024px` drawer retained), and `#000000` 5-column footer.

### Fixes
- **Full-panel layout audit remediation (P0/P1/P2)** — resolved `1025px` header overlap (46 pages), `/login` dark/light contrast, mobile `/share/:token` and `/files` overflow, themed `ErrorBoundary`, remaining pill radii (including `/protection` `.def-ramp__step`), corner miter seams, `.btn--primary`, `/legal`, `/support`, `/projects`, and `VncViewer`.

### Dependency upgrades
- `typescript` **7.0.2** → **7.1.2** (Dependabot [#45](https://github.com/yanshekki/ysk-server/pull/45)).

### Internal & CI
- This page keeps the latest three versions.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.5.0**.

## What's new in 1.4.2

### Security
- **ws 8.23.4** High DoS patches with override `ws@<8.23.4`. **SnappyMail 3.3.3** default (3.3.1 XSS/SSRF). **semver 7.8.6** override. `ip@2.0.1` via `bittorrent-tracker` still unpatched; no fork.

### Fixes
- `install.sh` repairs `@simplewebauthn/server@14.2.1`, matching core (Dependabot #42 smoke failed on 14.1.0).

### Dependency upgrades
- `@simplewebauthn/server` **14.2.1**, `@simplewebauthn/browser` **14.2.0**, `playwright-core` **1.66.1**, `yaml` **2.9.1**, `ws` **8.23.4**, Vite **8.4.4**, i18next **27.2.15**, `react-i18next` **18.0.4**, `react-router-dom` **7.18.8**, `@types/react` **19.3.4**, tsx **4.23.16**.

### Internal & CI
- This page keeps the latest three versions.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.4.2**.

## What's new in 1.4.1

### Security
- **API review findings 1–20 and Low items in 21** — fail-closed unmatched GET, outbound SSRF pinning, 90-day TTL on new API keys, structured Compose YAML policy, object-level project mutate checks, streaming downloads, authenticated RPS/SSE limits, HttpOnly `ysk_session` cookie, required WebAuthn `userVerification`, impersonation audit, RPC `confirmPublic`, workspace-bounded tool roots, and related Low items (HSTS, CORS reflect, explicit scrypt). Compatibility kept for existing public binds and Bearer sessions. See [#39](https://github.com/yanshekki/ysk-server/pull/39).

### Dependency upgrades
- `yaml` **2.8.1** → **2.8.3** (Dependabot [#41](https://github.com/yanshekki/ysk-server/pull/41)).

### Internal & CI
- This page keeps the latest three versions.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.4.1**.

[Full changelog](https://github.com/yanshekki/ysk-server/blob/main/CHANGELOG.md)

## Panel

<p align="center">
  <img src="https://raw.githubusercontent.com/yanshekki/ysk-server/main/docs/assets/screenshots/panel-dashboard-en.jpg" alt="YSK Server dashboard" width="920" />
</p>
<p align="center"><sub>Dashboard — live service health, readiness, and apply honesty</sub></p>

<p align="center">
  <img src="https://raw.githubusercontent.com/yanshekki/ysk-server/main/docs/assets/screenshots/panel-system-tools-en.jpg" alt="YSK Server system tools" width="920" />
</p>
<p align="center"><sub>System tools — identity, panel HTTPS, network, and storage</sub></p>

## Install

**Ubuntu 22.04 / 24.04 / 26.04** as **root**. Node.js **≥ 22**. Native deps need `python3`, `make`, and `g++`.

### Fresh host (recommended)

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
```

Then open **`https://<server-ip>:9287`**, accept the self-signed warning, and sign in with the one-time password printed by the installer.

### This package

```bash
npm install -g ysk-server
sudo ysk-server setup --admin-user admin --admin-password 'YourStrongPass1!' --data-dir /var/lib/ysk-server
export YSK_EXECUTE=1
sudo ysk-server serve
```

Weak default `admin` is rejected. On a new machine prefer `install.sh` (systemd + TLS + random password).

```bash
ysk-server help
ysk-server readiness --json
```

## Capabilities

| Area | What ships |
|:-----|:-----------|
| **Sites** | Projects, Git deploy, per-site isolation |
| **Files** | File manager, shares, WebDAV, FTPS, BT Tracker / WebTorrent |
| **Mail** | Domains, mailboxes, deliverability checks (inbox reputation is not guaranteed) |
| **Data** | MySQL, MariaDB, PostgreSQL, Redis |
| **Edge** | DNS, SSL, Nginx, Apache, CDN agents |
| **Security** | Protection, SSH / 2FA, VPN, VNC |
| **Containers** | Docker engine |
| **Ops** | Metrics, logs, terminal, cron, backups, updates |
| **Validators** | 10-chain L1 nodes & HTTPS/WSS RPC Gateway |

## Honesty

- Installing the panel **does not** make global mail inbox delivery a given.
- Dangerous host operations stay **dry-run** until `YSK_EXECUTE=1`.
- First panel certificate is self-signed. Replace it when the host has a domain.

## Package family

| Package | Role |
|:--------|:-----|
| **[ysk-server](https://www.npmjs.com/package/ysk-server)** | **This package** — CLI + API + embedded panel |
| [ysk-server-shared](https://www.npmjs.com/package/ysk-server-shared) | Types and locales (1.5.0) |
| [ysk-server-core](https://www.npmjs.com/package/ysk-server-core) | Hosting and security core (1.5.0) |

`ysk-server` **bundles** shared and core so `npm install -g` is reliable.

Source, docs, and install scripts live on GitHub (not on the npm “Code” tab):

**https://github.com/yanshekki/ysk-server**

[Product README](https://github.com/yanshekki/ysk-server#readme) · [Install guide](https://github.com/yanshekki/ysk-server/blob/main/docs/getting-started/install.md) · [CLI reference](https://github.com/yanshekki/ysk-server/blob/main/docs/cli/reference.md)

## Uninstall

```bash
npm uninstall -g ysk-server
```

If you used `install.sh`:

```bash
sudo ./uninstall.sh --all --keep-data --yes
```

---

<p align="center">
  <strong>YSK Server</strong> · control without a landlord ·
  <a href="https://ysk.hk/">ysk.hk</a> ·
  <a href="mailto:email@ysk.hk">email@ysk.hk</a>
</p>
