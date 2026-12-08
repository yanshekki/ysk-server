<p align="center">
  <img src="https://raw.githubusercontent.com/yanshekki/ysk-server/main/apps/web/public/logo.svg" width="56" alt="YSK Server" />
</p>

<h1 align="center">ysk-server-shared</h1>

<p align="center">
  Types, DTOs, RBAC route maps, 13-locale catalogs, and ops helpers for
  <a href="https://www.npmjs.com/package/ysk-server"><strong>YSK Server v1.4.0</strong></a>.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server-shared"><img alt="ysk-server-shared" src="https://img.shields.io/npm/v/ysk-server-shared.svg?style=flat-square&color=2ea043" /></a>
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="product" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043&label=ysk-server" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="13 locales" src="https://img.shields.io/badge/locales-13-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

Operators should install the **product**, not this library:

```bash
npm install -g ysk-server
```

## Exported capabilities (`1.4.0`)

- **Honest ops & deduplication (`ops`, `ops-i18n`)** — `OpsResultDto`, `assertHonestOps`, `dedupeOpsNotes`, `translateNotes`, and `localizeOpsResult` so blocked or dry-run operations never masquerade as `applied` and duplicate status notes are collapsed at the source.
- **RBAC & route capabilities (`capabilities`, `route-capabilities`)** — factory roles (`owner`, `admin`, `operator`, `developer`, `viewer`), `MUTATING_ROUTE_CAP_RULES` (fail-closed write surface), `GET_ROUTE_CAP_RULES` (authenticated read inventory), `FEATURE_NAV_CAPS`, and `PATH_CAP_GUARDS`.
- **Domain contracts (`dto`, `validators`, `metrics`, `docker`, `databases`, `ssl`, `software`, `list-query`)** — single-source TypeScript types for 10-chain L1 validators & HTTPS/WSS RPC Gateways, releases/rollbacks, alerting channels, Compose stacks, SQL engines, DNS/CDN, security, and unified list filtering across `apps/web`, `apps/server`, and `packages/core`.
- **13-locale i18n & legal pack (`i18n`, `locales/*`, `legal`)** — `12,997` parity-checked keys per locale across 13 locales (`zh-HK`, `zh-CN`, `en`, `ja`, `ko`, `es`, `pt`, `fr`, `hi`, `ar`, `bn`, `ru`/`id`/`ur` catalog set: `ar`, `bn`, `en`, `es`, `fr`, `hi`, `id`, `ja`, `ko`, `pt`, `ur`, `zh-CN`, `zh-HK`), 56 localized About-tab guides, and official EN / `zh-HK` legal documents.

| | |
|:--|:--|
| **Version** | `1.4.0` (lockstep with `ysk-server` and `ysk-server-core`) |
| **Runtime** | Node.js `>=22` + browser-safe `./browser` entry (CI & installer default to Node `24`) |
| **Product** | [ysk-server](https://www.npmjs.com/package/ysk-server) |
| **Sibling** | [ysk-server-core](https://www.npmjs.com/package/ysk-server-core) (`1.4.0`) |
| **Source** | [github.com/yanshekki/ysk-server](https://github.com/yanshekki/ysk-server) (`packages/shared`) |
| **License** | MIT |

This package is **bundled** inside `ysk-server`. You do not need to depend on it unless you are extending the monorepo.
