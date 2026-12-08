<p align="center">
  <img src="https://raw.githubusercontent.com/yanshekki/ysk-server/main/apps/web/public/logo.svg" width="56" alt="YSK Server" />
</p>

<h1 align="center">ysk-server-core</h1>

<p align="center">
  Hosting, security, persistence, and honest apply logic for
  <a href="https://www.npmjs.com/package/ysk-server"><strong>YSK Server v1.4.0</strong></a>.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server-core"><img alt="ysk-server-core" src="https://img.shields.io/npm/v/ysk-server-core.svg?style=flat-square&color=2ea043" /></a>
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="product" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043&label=ysk-server" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

Operators should install the **product**, not this library:

```bash
npm install -g ysk-server
```

Host mutations stay honest: **root** + `YSK_EXECUTE=1`, or the result is dry-run / blocked.

## Exported domains (`1.4.0`)

- **Persistence (`db` / `repositories`)** — `StoreSession` with native in-process `node:sqlite` (WAL mode, `sql.js` fallback), deterministic IDs, and `reloadIfStale` live CLI ↔ daemon auto-sync across JSON, SQLite, and PostgreSQL stores.
- **Hosting, releases & 10-chain validators (`hosting`)** — `project-releases` (Node build pipelines, `<homeDir>/releases/<ts>` snapshots, 1-click atomic rollback), Nginx → PHP-FPM Unix socket fast-path, `docker-ops` & managed Docker Compose stacks, SQL engines (MySQL, MariaDB, PostgreSQL via `runuser -u postgres`, Redis), PowerDNS, Let's Encrypt SSL, FTPS, WebDAV, BT Tracker, VPN, VNC, and 10-chain L1 validators (`eth`, `avax`, `near`, `ada` + Ogmios v7, `btc` Testnet4/txindex, `cosmos`, `sui`, `aptos`, `dot`, `sol`) with built-in Nginx HTTPS/WSS + `yskrpc_…` API-key RPC Gateways.
- **Security & isolation (`security` / `terminal` / `host-browse`)** — WebAuthn Passkeys (`@simplewebauthn/server` 14), TOTP 2FA, `yskenc:v1:` AES-256-GCM secret encryption, validator Compose sandbox escape guardrails & duplicate consensus-key slashing protection, symlink-safe tenant OS user isolation (`project-user-run`), SFTP key guardrails, RFC 6143 `viewOnly` VNC filtering, and Host Browser sessions.
- **Observability & AI (`monitoring` / `llm` / `agents` / `skills`)** — `monitoring/alerting` (encrypted Telegram, Slack, Discord, and HMAC-SHA256 Webhook channels covering host thresholds, SSL, systemd, and validator OOMKilled / 0-peer / 15m height stall / Cardano KES ≤7d expiry), 30s time-series metrics history, incremental SSE log streaming (`log-center`), and `<dataDir>/workspace`-sandboxed `ToolExecutor` with parameter-bound approval tokens.

| | |
|:--|:--|
| **Version** | `1.4.0` (lockstep with `ysk-server` and `ysk-server-shared`) |
| **Runtime** | Node.js `>=22` (CI & `install.sh` default to Node `24`) |
| **Product** | [ysk-server](https://www.npmjs.com/package/ysk-server) |
| **Depends on** | [ysk-server-shared](https://www.npmjs.com/package/ysk-server-shared) (`1.4.0`) |
| **Source** | [github.com/yanshekki/ysk-server](https://github.com/yanshekki/ysk-server) (`packages/core`) |
| **License** | MIT |

This package is **bundled** inside `ysk-server`. You do not need to depend on it unless you are extending the monorepo.
