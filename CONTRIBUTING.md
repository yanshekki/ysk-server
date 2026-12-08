# Contributing to YSK Server

> Language: English | [中文](./CONTRIBUTING-ZH.md)

YSK Server (**v1.3.0**) is a **single-host** Linux control plane (`ysk-server`, `ysk-server-core`, and `ysk-server-shared` ship in lockstep). You install it on a machine you operate. Industry products (salon, trading, maps, …) do not belong in this repository.

## Issues and Discussions

- Confirmed bugs, feature requests, and install failures: GitHub Issues (templates in `.github/ISSUE_TEMPLATE/`).
- Questions and ideas: [GitHub Discussions](https://github.com/yanshekki/ysk-server/discussions).
- Private contact: [email@ysk.hk](mailto:email@ysk.hk).
- Do not paste passwords, OTP / recovery codes, API keys, `ysk.json`, or `BOOTSTRAP-CREDENTIALS.txt`.

## Development

Runtime baseline: **Node.js `>=22`** (CI and `install.sh` default to **Node `24`**), **`pnpm@9.15.9`**, TypeScript `7`, React `19`, Vite `8`, and Vitest `5`.

```bash
pnpm install && pnpm build
pnpm gates && pnpm docs:bilingual && pnpm test
```

Docs map: [docs/INDEX.md](docs/INDEX.md). Host writes stay dry-run until **root** + `YSK_EXECUTE=1` (CLI exits `3` when `--execute` is requested without `YSK_EXECUTE=1`).

## Quality gates (`pnpm gates`)

Every PR must pass all **17** automated governance checks in `pnpm gates` plus `pnpm docs:bilingual` (100 formal EN/ZH document pairs):

| Gate | Purpose |
|------|---------|
| `pnpm honesty:lint` | Blocks fake-green `OpsResult` / dry-run dishonesty in server & core routes |
| `pnpm primitives:check` | Enforces Design System 2.0 UI primitives across `apps/web` |
| `pnpm chrome:check` | Verifies standard page chrome (`PageHeader`, `PageStatusBar`, layout) |
| `pnpm about-tab:check` | Verifies every feature page wires its localized About-tab guide |
| `pnpm css:reuse` | Guards shared CSS token reuse and blocks hardcoded surface drift |
| `pnpm disabled-title:check` | Requires explanatory `title` / tooltip hints on disabled actions |
| `pnpm i18n:check-keys` | Verifies exact key parity (`12,970` keys) across all 13 locales |
| `pnpm i18n:check-placeholders` | Enforces valid ASCII `{{...}}` interpolation tokens in all 13 locales |
| `pnpm i18n:check-ui` | Blocks hardcoded untranslated strings in React components |
| `pnpm i18n:check-api` | Verifies API error and `OpsResult` note keys resolve cleanly |
| `pnpm i18n:check-glossary` | Enforces Hong Kong written Chinese (`zh-HK`) terminology rules |
| `pnpm i18n:check-brand` | Protects English brand and upstream software names from translation |
| `pnpm i18n:check-drift` | Ensures generated locale JSON files match their source builders |
| `pnpm i18n:check-guides` | Verifies 56 About-tab guide catalogs stay aligned across locales |
| `pnpm i18n:check-no-uiinline-default` | Blocks inline fallback prose that bypasses locale catalogs |
| `node scripts/cli-panel-parity.mjs --strict` | Seals 100% Panel ≡ CLI parity (`0` open gaps across 59 handlers) |
| `node scripts/no-external-assets.mjs` | Blocks third-party CDN fonts/scripts so panel CSP stays self-contained |

## Dependency updates

Dependabot opens weekly grouped **minor/patch** PRs for the pnpm workspace (`ysk-server`, `ysk-server-core`, `ysk-server-shared`, `apps/web`) and GitHub Actions. Security updates are enabled on the repo. Do not weaken CI to land a bump. Majors stay a human weekly review — same process as [docs/security/](docs/security/).

## Install CI

| When | What |
|------|------|
| Every PR / push to `main` | `scripts/ci-install-smoke.sh` on Ubuntu **22.04 / 24.04 / 26.04** containers (syntax, `--help`, SHA-256 checksums, pin alignment). |
| Weekly schedule + **Run workflow** | `install.sh --non-interactive --plan minimal --from-source --no-install-systemd` on that same matrix. Fresh from-source keeps the pnpm tree (no npm tarball overlay). |

Gates / Probe SSOT / Build & test in `.github/workflows/ci.yml` run on Node **24**. `recommended` / `full` plans belong on a real VPS (`ufw`, `nginx`, PowerDNS, SQL engines).
