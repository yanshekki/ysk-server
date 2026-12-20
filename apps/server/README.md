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

## What's new in 1.4.0

### New features
- **10-chain production `rpc` profiles & Nginx HTTPS/WSS RPC Gateway** — all 10 L1 validators (`eth`, `avax`, `near`, `ada` with Ogmios v7 sidecar, `btc` Bitcoin Core 31.3 + `testnet4`/`txindex`/`rest`, `cosmos` Tendermint + LCD REST/gRPC, `sui` with index processing, `aptos`, `dot`, `sol` Agave HTTP + PubSub WS) now support production `rpc` mode plus one-click Nginx HTTPS + WSS publishing (`ysk-server validators rpc-publish|rpc-unpublish|rpc-gateway`) with dual-mode `yskrpc_<32hex>` API-key auth (`X-YSK-RPC-Key` / `Bearer` headers and `/k/<key>` URL paths), rate limiting, CORS allowlists, dangerous-method blocking, and copy-ready SDK/`@ysk-kit/rpc` snippets.
- **Proactive validator & slashing-safety alerts** — double-sign duplicate consensus-key guards on validator start plus automatic Telegram/Slack/Discord/Webhook alerts for container `OOMKilled` (exit 137), `peers === 0`, 15-minute block height stalls, and Cardano KES operational certificate expiry (`<= 7d`).

### Security, Client Upgrades & Fixes
- **Validator sandbox & secret hardening** — blocked privileged/host-namespace/host-bind-mount Compose escapes (`validateValidatorComposeSafety`), locked validator dirs to `0700` and keys to `0600`, hardened IPv4 `sed` injection checks, and enforced HMAC-SHA256 `-rpcauth` + `-disablewallet=1` on Bitcoin Core.
- **16+1 verified Dec 2026 L1 client releases** — upgraded Reth `v2.12.1`, Geth `v1.17.11`, Nethermind `2.3.0`, Lighthouse `v8.3.3`, Prysm `v7.4.0` (GCR), Teku `26.11.1`, Nimbus `v26.11.2`, AvalancheGo `v1.15.3`, NEAR `2.15.0`, Cardano `11.1.3` + Ogmios `v7.0.0` + Mithril `2624.0`, Bitcoin Core `31.3`, Gaia `v29.2.1`, Sui `v1.85.3`, Aptos `v1.50.1`, Polkadot `stable2611`, and Agave `v3.1.14` with OCI Registry Manifest tag verification, realistic memory limits, 10-chain upgrade health probes, and TCP/UDP/range firewall exposure.

### Internal & CI
- This page keeps the latest three versions.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` ship **1.4.0**.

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
| [ysk-server-shared](https://www.npmjs.com/package/ysk-server-shared) | Types and locales (1.4.2) |
| [ysk-server-core](https://www.npmjs.com/package/ysk-server-core) | Hosting and security core (1.4.2) |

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
