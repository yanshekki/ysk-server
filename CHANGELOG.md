# Changelog

This file is the full release history. `README.md` keeps only the latest three versions.

Categories, in order: **New features**, **Improvements**, **Fixes**, **Security**, **Dependency upgrades**, **Internal & CI**. Empty categories are omitted. Chinese: [CHANGELOG.zh.md](./CHANGELOG.zh.md).

## 1.5.1 — 2026-12-27

### Security
- Weekly supply-chain pass. i18next **27.2.17** (includes 27.2.16). Upstream release notes: GHSA-5xg9-f724-hv46 (`$t()` `defaultValue` / `joinArrays` nested interpolation, 27.2.16) and GHSA-w4q2-6pcp-m7vr (quadratic search on unclosed placeholders, 27.2.17). Stay on 27.x. GitHub Advisory Database pages for those GHSA ids were not public at review time.
- SnappyMail stays **3.3.3**. Roundcube stays **1.7.7** (`snappymail-3.3.3.tar.gz` still HTTP 200, 7 126 157 bytes; `roundcubemail-1.7.7-complete.tar.gz` still HTTP 200, 6 480 086 bytes).
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch on the original `ip` package. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. No override or fork. See [docs/security/2026-12-27-supply-chain.md](docs/security/2026-12-27-supply-chain.md).

### Dependency upgrades
- Direct patch/minor this week: i18next **27.2.15** → **27.2.17**, `react-i18next` **18.0.4** → **18.0.5**, Vite **8.4.4** → **8.4.6**, `@vitejs/plugin-react` **6.3.1** → **6.4.0**.
- Release npm CLI stays **11.21.3** (latest 11.x). Installer pins stay `pnpm@9.15.9`, `pm2@6.0.14`, `node-gyp-build@4.8.4`, `@simplewebauthn/server@14.2.1`.
- Left on the current line: pnpm **9.15.9** (12.31.0 deferred; needs consent), npm CLI 12 (needs consent), pm2 7 (needs consent), Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.5.1**.

### Internal & CI
- Actions remain SHA-pinned at checkout **v7.0.1**, setup-node **v7.2.0**, and pnpm/action-setup **v6.1.1**. No newer release of those three.
- README pages keep the latest three versions (`1.5.1`, `1.5.0`, `1.4.2`). Older notes remain here. Open PR [#47](https://github.com/yanshekki/ysk-server/pull/47) is unchanged.

## 1.5.0 — 2026-12-21

### New features
- **`ysk.hk` architectural dark-first layout & desktop Mega-Menu** — restyled `apps/web` to match `https://ysk.hk/` obsidian palette (`#000000` / `#131314` / `#1d1d1d` / `#212020` / `#28282a`, `#e1dfe9` light contrast band, solid cobalt accents `#2563eb`/`#3b82f6`/`#1d4ed8`, `0px` sharp corners, 5-column architectural grid guides, `.btn-wipe`, zero-CDN local/system fonts preserving CSP `font-src 'self'`). Default theme switched to `dark` while keeping the 3-state `dark → light → system → dark` toggle. Replaced the left sidebar with a `66px` fixed top navbar and 4 capability-filtered 5-column Mega-Menu dropdowns (`sites`, `databases`, `security`, `system`; slide-in drawer retained at `≤1024px`) plus a 5-column `#000000` footer (compact on `/terminal`, `/vnc`, `/browse`). Restyled `DashboardPage`, split `LoginPage`, `PublicSharePage`, `LegalPage`, and shared UI primitives.

### Fixes
- **Full-panel layout audit remediation (P0/P1/P2)** — resolved across 61 routes and 4 viewports (`1440`, `1280`, `1025`, `390`):
  - P0: moved `.shell__host-pill` hide breakpoint in `design-system-v2.css` from `1024px` to `1360px` to clear `1025px` header overlap and `+5px` overflow across 46 authenticated pages; matched `form.css` selector specificity for dark-mode `.login-card` inputs and `.btn-wipe--ink`; forced white `.arch-wordmark` on dark `.login-hero` in light mode; switched `.pub-share__topbar` to `min-height` and removed legacy mobile rounded-card / padding overrides on `/share/:token`.
  - P1: allowed mobile `.fm-toolbar__primary` wrapping on `/files` (`390px` overflow `0px`); aligned `ErrorBoundary.css` to dark/light CSS variables with `0px` corners; squared remaining pill badges/toggles (`list-toolbar`, `lc-chip`/`lc-toggle`, `met-toggle`, `sdu-step__num`, and `/protection` `.def-ramp__step` with theme-aware cobalt/danger contrast).
  - P2: replaced thick+1px corner border miter seams with `box-shadow: inset ...`; padded `.btn--primary` left edge and hid `::before` wipe bar when disabled; centered `.legal-page__mit`; wrapped `/support` CTA buttons; aligned `.list-row__side` horizontally; fixed `u-sr-only` → `sr-only` and gap on `VncViewer` quality selector.

### Dependency upgrades
- `typescript` **7.0.2** → **7.1.2** in the development minor/patch group (Dependabot [#45](https://github.com/yanshekki/ysk-server/pull/45)).

### Internal & CI
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.5.0**. Root and `apps/web` workspace versions remain `1.0.0`.
- README pages keep the latest three versions (`1.5.0`, `1.4.2`, `1.4.1`). Older notes remain here.

## 1.4.2 — 2026-12-20

### Security
- Weekly supply-chain pass. Default SnappyMail download is **3.3.3** (application tarball exists, 2026-12-17, 7 126 157 bytes). 3.3.1 (2026-12-09) is the upstream security patch: XSS in mail addresses (GHSA-63mh-fhjg-6288), SSRF in plain-to-HTML (GHSA-pj4h-72xq-c8wq), ProxyExternal SSRF guard A-records only (GHSA-c7cr-pr8h-mpp5), shared IMAP-account settings (GHSA-m3v9-gh63-3jc8). 3.3.2 turns `block_private_ips` and `verify_peer` on by default. 3.3.3 is the first 3.3.x used (undefined `$sCID`, plain-text links, CSP `worker-src`). Extract layout is still flat `index.php` + `_include.php` + `snappymail/`. PHP ≥ **8.2**. Domain JSON still has `shortLogin` (default `false`). An existing on-disk tree is not rewritten until webmail is installed again.
- Roundcube stays **1.7.7** (latest 1.7.x; `roundcubemail-1.7.7-complete.tar.gz` still HTTP 200, 6 480 086 bytes).
- `ws` **8.23.4** with override `ws@<8.23.4`. 8.23.2 patches GHSA-rx28-c24h-x234 (unbounded pong memory exhaustion) and GHSA-w7p6-25gg-jppr (uncaught-exception DoS). 8.23.4 patches GHSA-8862-65x6-997w (unaborted permessage-deflate after the payload limit) and GHSA-25qv-j4h4-x525 (quadratic processing of many tiny buffered chunks).
- `semver` override lifts `>=7 <7.8.6` to **7.8.6** (GHSA-rfgr-cjwv-66j6 / CVE-2026-137201 ReDoS in range parsing, via WebTorrent `prebuild-install` → `node-abi`).
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. No override or fork. See [docs/security/2026-12-20-supply-chain.md](docs/security/2026-12-20-supply-chain.md).

### Fixes
- `install.sh` repairs a missing `@simplewebauthn/server` with **14.2.1**, matching `packages/core`. Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42) left the repair on **14.1.0**, so Install matrix smoke on 22.04/24.04/26.04 failed. `scripts/ci-install-smoke.sh` still requires the pin to match core.

### Dependency upgrades
- Direct patch/minor this week (includes #42 plus later patches): `@simplewebauthn/server` **14.2.1**, `@simplewebauthn/browser` **14.2.0**, `playwright-core` **1.66.1**, `yaml` **2.9.1**, `ws` **8.23.4**, Vite **8.4.4**, i18next **27.2.15**, `react-i18next` **18.0.4**, `react-router-dom` **7.18.8**, `@types/react` **19.3.4**, tsx **4.23.16**.
- Overrides: `ws` **8.23.4**, `semver` **7.8.6**. Release npm CLI stays **11.21.3** (latest 11.x).
- Left on the current line: pnpm **9.15.9** (12.30.1 deferred; needs consent), installer `pm2@6.0.14` and `node-gyp-build@4.8.4`, npm CLI 12 (needs consent), pm2 7 (needs consent), TypeScript **7.0.2** (7.1.2 deferred), Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.4.2**.

### Internal & CI
- Actions remain SHA-pinned at checkout **v7.0.1**, setup-node **v7.2.0**, and pnpm/action-setup **v6.1.1**. No newer release of those three.
- README pages keep the latest three versions. Older notes live here. This cut supersedes Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42).

## 1.4.1 — 2026-12-13

### Security
- **API review findings 1–20 and Low items in 21** — fail-closed unmatched GET, outbound SSRF (hostname check, DNS pin, redirect re-check), 90-day TTL on new API keys (keys without `expires_at` stay valid), structured Compose YAML policy with on-disk re-validation before `up`, object-level project mutate checks, streaming downloads, authenticated 200 req/s and two SSE streams, HttpOnly `SameSite=Strict` `ysk_session` cookie (Bearer still works), required WebAuthn `userVerification`, impersonation ALS/audit (blocked via API key), 7-day remember-device TTL, RPC `confirmPublic` with empty CORS origin no longer becoming `*`, workspace-bounded tools `fsRoots`, BT tracker new default bind `127.0.0.1`, reject SHA-1 git hook signatures, harden `dig` argv, JSON/error allowlist with generic 500s, HSTS when serving HTTPS, CORS Origin reflect only on allowlist, and explicit scrypt `N=16384,r=8,p=1`. Compatibility kept for existing public binds, query-string share/WS/SSO secrets, and factory viewer/operator system-export GETs. See [#39](https://github.com/yanshekki/ysk-server/pull/39).

### Dependency upgrades
- `yaml` **2.8.1** → **2.8.3** (Dependabot [#41](https://github.com/yanshekki/ysk-server/pull/41)).

### Internal & CI
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.4.1**.

## 1.4.0 — 2026-12-08

### New features
- **Full 10-chain production `rpc` profiles** — upgraded all 10 L1 validator adapters to support production RPC workloads: Ethereum (`8546` WebSocket, `--http.vhosts=*`, `debug`/`trace`/`txpool` namespaces, Geth `--history.transactions=0`), Avalanche (`--http-allowed-hosts=*` + full C-Chain EVM APIs), NEAR (`tracked_shards_config: "AllShards"`), Cardano (`ghcr.io/cardanosolutions/ogmios:v7.0.0` HTTP/WebSocket JSON-RPC sidecar on `1337` over `/ipc/node.socket`), Bitcoin (`txindex=1` + `rest=1` + `testnet4` default network), Cosmos Hub (Tendermint RPC `26657` + LCD REST `1317` + gRPC `9090`), Sui (`enable-index-processing: true`), Aptos (`enable_indexer_grpc` + 50M ledger pruner window), Polkadot (`--rpc-methods=Safe` + archive state/block pruning), and Solana/Agave (HTTP `8899` + PubSub WebSocket `8900` + `--full-rpc-api --private-rpc --enable-rpc-transaction-history`).
- **Built-in Multi-Chain Nginx HTTPS/WSS + API-Key RPC Gateway** — publish any validator's localhost RPC/REST/WebSocket ports behind an Nginx reverse proxy (`GET/POST/DELETE /api/v1/validators/:id/rpc-gateway`, `POST /api/v1/validators/:id/rpc-unpublish`, `ysk-server validators rpc-gateway|rpc-publish|rpc-unpublish`, and `/validators` detail UI) with automatic Let's Encrypt certificate discovery, dual-mode `yskrpc_<32hex>` API-key authentication (`X-YSK-RPC-Key` / `Authorization: Bearer` headers and `/k/<key>` URL paths for browsers & wallets), `limit_req_zone` rate limiting, optional CORS origin allowlists, dangerous `admin_*`/`personal_*`/`debug_setHead` method blocking, key rotation, and one-click `viem` / `@solana/web3.js` / `@mysten/sui` / `cosmjs` / `@ysk-kit/rpc` connection snippets.
- **Proactive validator alerting & slashing-safety guards** — `detectDuplicateConsensusIdentity` blocks starting a second validator sharing an active consensus/producer public key (`ada`, `near`, `cosmos`), and `evaluateProactiveAlerts` dispatches encrypted Telegram, Slack, Discord, and HMAC-SHA256 Webhook notifications on validator container `OOMKilled` (exit 137), `peers === 0`, 15-minute block/slot height stalls, and Cardano KES operational certificate expiry (`<= 7` days remaining).

### Improvements & Dependency upgrades
- **16+1 verified Dec 2026 L1 client releases** — upgraded Reth **v2.12.1**, Geth **v1.17.11**, Nethermind **2.3.0**, Lighthouse **v8.3.3**, Prysm **v7.4.0** (`gcr.io/offchainlabs/prysm/beacon-chain`), Teku **26.11.1**, Nimbus **multiarch-v26.11.2**, AvalancheGo **v1.15.3**, NEAR **2.15.0**, Cardano **11.1.3** + Ogmios **v7.0.0** + Mithril **2624.0-c1c8be9**, Bitcoin Core **31.3** (`bitcoin/bitcoin`), Gaia **v29.2.1**, Sui **testnet-v1.85.2 / mainnet-v1.85.3**, Aptos **aptos-node-v1.50.1**, Polkadot **stable2611**, and Agave **v3.1.14**, plus OCI Registry Manifest `HEAD` tag verification (`verifyDockerTagExists`) before offering remote upgrades.

### Fixes
- **Realistic validator RAM budgets, upgrade probes & P2P firewall rules** — raised default memory caps on Sui (`24g`/`32g`), Aptos (`16g`), and Solana (`32g`/`48g`) to prevent Linux OOM-kills, split dual-service Ethereum `el`/`cl` memory `65%/35%`, preserved custom `limits` across `upgradeValidatorInstance` and `updateValidatorInstance`, isolated custom `dataPath` `jwt.hex`, rejected non-JSON Cardano `opcert` payloads, wired all 10 chains in `defaultHealthProbe`, fixed `switchValidatorNetwork` prerequisite checks and orphan dir cleanup, allocated non-overlapping 21-port Solana gossip spans, and enforced exact TCP/UDP/range UFW P2P rules with cleanup on delete.

### Security
- **Validator Compose sandbox & RPC credential hardening** — added `validateValidatorComposeSafety` blocking `privileged: true`, `network_mode|pid|ipc|userns_mode|cgroup: host`, `cap_add`, `devices`, `security_opt: unconfined`, `docker.sock`, and out-of-instance host bind-mounts; locked `<dataDir>/validators` and instance roots to `0700` and key files to `0600`; validated IPv4 addresses strictly before `sed` config injection; enforced deterministic HMAC-SHA256 `-rpcauth` (`btc-rpc-auth.json`, `0600`), `-disablewallet=1`, and restricted `-rpcallowip` on Bitcoin Core.

### Internal & CI
- Added `rpc-gateway.test.ts` and validator proactive alerting tests, aligned `runtime.test.ts` PHP default assertions with Ubuntu CI's pre-installed PHP 8.5, expanded 13-locale parity catalogs (`12,997` keys per locale), and updated bilingual validator, observability, and CLI handbooks.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.4.0**.

## 1.3.0 — 2026-12-08

### New features
- **Node build pipeline, release snapshots & 1-click atomic rollback** — deployments now run configurable build steps inside isolated `<homeDir>/releases/<timestamp>` directories (`GET /api/v1/projects/:id/releases`), atomically flip the live release, and support instant rollback (`POST /api/v1/projects/:id/rollback`) with post-switch HTTP health verification.
- **Nginx → PHP-FPM Unix socket fast-path** — PHP projects automatically detect the host's installed PHP-FPM socket (such as `/run/php/php8.3-fpm.sock` on Ubuntu 24.04) and generate high-throughput `fastcgi_pass unix:...` Nginx configs without port collisions.
- **Proactive encrypted alerting center** — threshold and host health alerts now deliver to **Telegram**, **Slack**, **Discord**, and **HMAC-SHA256 Webhooks** (`/api/v1/metrics/alerts/channels`, `/test`, `/history`) with channel secrets encrypted at rest via `yskenc:v1:` AES-256-GCM.
- **Managed Docker Compose stack editor & live SSE log tailing** — create, edit, deploy, stop, and inspect Compose YAML + `.env` stacks directly in `/docker` and via `ysk-server docker compose up|down|logs` (with strict privilege and host-mount guardrails), alongside real incremental `journalctl -f` / `tail -F` SSE streaming (`GET /api/v1/logs/stream`) and WebAuthn Passkey device management in `/security`.
- **Full CLI parity & live CLI ↔ Daemon auto-sync** — `StoreSession` deterministic IDs and `reloadIfStale` let `ysk-server` CLI mutations take effect immediately in the running daemon without restarting `ysk-server.service`, alongside 30+ new subcommands across `users`, `packages`, `rbac`, `projects` (all 9 runtimes, `--env`, `--quota`), `nginx`, `ssl`, `db --engine postgres` (`dump`/`import`/`temp-users`/`remote-hosts`), `email`, `dns`, `defense`, `docker`, `network ifaces`, `backup run`, and `logs vacuum`.

### Improvements
- **Mobile, tablet & desktop responsive UI overhaul** — upgraded the `AppShell` slide-over drawer breakpoint to `1024px` (with route auto-close, `Escape`, scroll lock, `100dvh`, and iOS safe-area insets), converted `WorkspaceSwitcher` and tab bars into single-row touch-scrollable strips, enforced `16px` mobile form controls to prevent iOS Safari auto-zoom, added full-screen mobile modals/drawers and soft-keyboard (`⌨`) + touch-scroll support in Host Browser, and verified `0px` horizontal overflow across 240 multi-viewport page loads (`390×844`, `768×1024`, `1024×768`, `1440×900`).
- **5-layer duplicate message & status deduplication** — added `dedupeOpsNotes()` to `translateNotes()`, eliminated redundant `PageStatusBar` pills/chips, merged identical active toasts in-place (`toast-store.ts`), hid redundant `<SoftwareVersionBar>` cards beneath `<SoftwareInstallBanner>`, and removed duplicate Dashboard, SSL, Nginx, VPN, Login, SSH, and `OpsStreamDock` banners.
- **100% Dark/Light mode surface calibration & Workspace Switchers** — eliminated hardcoded light backgrounds across 26 CSS stylesheets, externalized `/theme-init.js` (`0` CSP violations), and added cross-page `WorkspaceSwitcher` navigation across 19 related workspaces (9 runtimes, SQL engines/service/cluster, defense, observability, and system/updates).

### Fixes
- **Ubuntu 24.04 production stack & installer reliability** — `install.sh` automatically resolves `systemd-resolved` port 53 conflicts (`DNSStubListener=no`) and `/etc/hosts` entries for PowerDNS, splits PHP repository setup between Ubuntu (`ppa:ondrej/php`) and Debian (`packages.sury.org`), runs PostgreSQL provisioning and `pg_dump` via `runuser -u postgres`, isolates tenant Node/Python installs from `/usr/local/bin`, removes deprecated `tcp_wrappers=YES` from `vsftpd`, and fixes `uninstall.sh --purge-data` teardown ordering so zero binary or `/var/lib/ysk-server` residue remains.
- **CLI safety & ergonomics** — fixed global `--data-dir` option parsing before subcommands, blocked `--help` side effects on `ask` and `serve`, enforced `YSK_EXECUTE=1` + `--execute` (`exit 3` when disabled), and defaulted root store discovery to `/var/lib/ysk-server`.

### Security
- **21-point defense-in-depth hardening** — sandboxed AI `ToolExecutor` strictly inside `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION`), bound approval tokens to tool parameters with replay protection, blocked `root`/system accounts in SFTP key management (`422`), isolated tenant PM2/Cron/Tar/Chown execution against symlink traversal, eliminated double-quoted `bash -c` `JSON.stringify` expansion risks, enforced strict WebAuthn Origin verification and RFC 6143 `viewOnly` VNC input filtering, sealed missing `GET` RBAC capability rules, scrubbed control-plane secrets from PTY/PM2 `process.env`, enforced `0600` on `ysk.json` and masked `--admin-password` in `0600` installer logs, and verified official Node tarball SHA-256 checksums.

### Internal & CI
- Updated `scripts/cli-panel-parity.mjs --strict` (`0` open gaps across 59 handlers), refreshed `install/checksums.sha256`, and updated bilingual architecture, feature, UI, and CLI handbooks.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.3.0**.

## 1.2.0 — 2026-12-06

### New features
- **Design System 2.0 & native Light/Dark mode** — flash-free pre-paint theme resolution (`system` / `light` / `dark`), WCAG AA contrast tokens (`≥ 4.5:1`), 3-tier button geometry (`sm` / `md` / `lg`), 50+ precision vector SVG `FeatureIcon` glyphs, slide-over `Drawer` panel, and zero-dependency SVG `Sparkline` & `MetricRing` telemetry primitives.
- **End-to-end WebAuthn Passkey sign-in** — passwordless one-tap Passkey login on `/login` backed by `POST /api/v1/auth/webauthn/login/begin` and `POST /api/v1/auth/webauthn/login/finish`.
- **Modal Command Palette (`⌘K` / `Ctrl+K`)** — OS-aware shortcut opens a centered command palette with zero-query Quick Actions, Pinned Resources, Recent Pages, and live resource search.
- **Time-series metrics ring buffer** — 30-second sampling (`GET /api/v1/metrics/history`, up to 120 samples) powering live CPU/memory trend sparklines and a **Host Go-Live Checklist** on the Dashboard, plus a mobile/tablet touch quick-key toolbar on Web Terminal.

### Improvements
- **Native `node:sqlite` (WAL) document store** — `YSK_STORE=sqlite` now uses Node.js 22+ in-process `node:sqlite` (`DatabaseSync` in WAL mode, with `sql.js` fallback), eliminating synchronous child-process spawning on every `persist()`.
- **Streamlined Installed-First sidebar** — defaults to **Core & Installed** (~16 primary entries, inline gear shortcut for database service consoles, collapsible extensions), with a one-click toggle to show all routes.
- **Parallel SWR Dashboard & 1-click HTTPS publish** — `useDashboard` loads all endpoints concurrently with in-memory SWR caching (`query-cache.ts`), auto-prefills public IPv4/IPv6 in Quick Create, adds one-click Let's Encrypt issuance + **Save & Publish to Nginx** in Project Network settings, and adds per-database SQL export + user Apply/Retry in SQL Engine pages.
- **Per-request auth caching** — HTTP middleware caches `UserDto` per `IncomingMessage` (`WeakMap`) to avoid repeated token hashing across route guards.

### Fixes
- **Full project backup & restore completeness** — `backupProject` now saves `yskenc:v1:` encrypted `.env.enc` sidecars alongside `.sql` dumps, and `restoreProjectBackup` automatically restores encrypted `.env`/`.db.env` files and imports the `.sql` dump.
- **Honest status & localization cleanup** — fixed `NginxPage` status badge false-green when `apply_status` is `written`/`failed`, formatted raw ISO TLS expiry timestamps on System Tools, fixed empty-audit copy and raw `applyAudit` tokens on Dashboard, and repaired corrupted `{{...}}` interpolation placeholders and translated CLI flags across `zh-HK` and `zh-CN`.

### Security
- **Secret isolation & RBAC rule ordering** — Restic and SQL dump/import credentials now pass via process `env` instead of shell `argv` (`/proc/<pid>/cmdline`), Restic/S3 secrets are encrypted at rest with `yskenc:v1:`, Postgres temporary spool files use `0600` permissions, and `MUTATING_ROUTE_CAP_RULES` orders `/api/v1/users/:id/impersonate` (`users.impersonate`) ahead of `users.manage`.

### Internal & CI
- Added `pnpm i18n:check-placeholders` (`scripts/i18n-check-placeholders.mjs`) to `pnpm gates` to enforce valid ASCII interpolation tokens across all 13 locales.
- Updated bilingual architecture, feature, i18n, frontend UI, and operator manual handbooks.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.2.0**.

## 1.1.39 — 2026-12-06

### Security
- Weekly supply-chain pass. Default SnappyMail download is **3.2.1** (application tarball exists, 2026-12-02, 6 936 088 bytes). 3.2.0 (2026-11-30) is the upstream security minor: authenticated IMAP command injection via CRLF (GHSA-fxmr-mpr7-79vr), IMAP/Sieve/SMTP command injection via unescaped line breaks (GHSA-9cg5-w57w-g5f8), stored XSS via IMAP folder name plus GnuPG option injection and SSRF bypass of GHSA-xpr6-5vj6-wq26 (GHSA-q76m-wrw4-pc7q), arbitrary log files (GHSA-9cmw-3ghj-9q55). 3.2.1 is the first 3.2.x used (IMAP-auth misreport, OpenPGP persistence / PGP/MIME, Nextcloud `array_any` clash). Extract layout is still flat `index.php` + `_include.php` + `snappymail/`. PHP ≥ **8.2**. Domain JSON still has `shortLogin` (default `false`). An existing on-disk tree is not rewritten until webmail is installed again.
- Roundcube stays **1.7.7** (latest 1.7.x; `roundcubemail-1.7.7-complete.tar.gz` still HTTP 200, 6 480 086 bytes).
- `cross-spawn` override lifts `>=7 <7.1.2` to **7.1.2**. `pnpm audit` on 1.1.38 showed three Windows-only advisories via WebTorrent → `@silentbot1/nat-api` → `default-gateway` → `execa` → `cross-spawn@7.0.6`: GHSA-ghv9-86vm-4v8m (critical in the npm DB / high on GitHub), GHSA-m6qr-m48x-3xhh (high in the npm DB / moderate on GitHub), GHSA-w3gc-668g-rf8f (high). 7.1.0 patches the first two, 7.1.1 patches the third, 7.1.2 restores `%~dp0` for PATH batch files. `cross-spawn@8.0.0` is a major and is not used. Product installs are Ubuntu; the override still clears the lockfile.
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. No override or fork. See [docs/security/2026-12-06-supply-chain.md](docs/security/2026-12-06-supply-chain.md).

### Dependency upgrades
- Direct patch/minor this week: Vite **8.4.1**, `@vitejs/plugin-react` **6.3.1**, i18next **27.2.11**, `maxmind` **5.1.1**, `playwright-core` **1.65.2**, `@testing-library/user-event` **14.6.14**.
- Override: `cross-spawn` **7.1.2**. Release npm CLI stays **11.21.3** (latest 11.x).
- Left on the current line: pnpm **9.15.9** (12.26.0 deferred), installer `pm2@6.0.14` and `node-gyp-build@4.8.4`, npm CLI 12, Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.39**.

### Internal & CI
- `actions/setup-node` SHA-pinned at **v7.2.0** (`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`, 2026-12-02). checkout stays **v7.0.1**, `pnpm/action-setup` stays **v6.1.1**.
- README pages keep the latest three versions. Older notes live here.

## 1.1.38 — 2026-11-29

### Security
- Weekly supply-chain pass. Default Roundcube download is **1.7.7** (upstream 1.7 security release, 2026-11-23: spellcheck ATD HTTP request injection, CSS-scoping bypasses, SVG FuncIRI remote-content bypass, CSS-proxy response disclosure, washtml namespace-prefixed attribute bypass on PHP &lt; 8.4, ImageMagick insecure attachments, Sieve comparator and body/address/envelope injection, TNEF decoder DoS, XIMSS password-plugin XML injection, TLS capability fallback to cleartext). The generated `install-roundcube.sh` helper uses the same default. An existing on-disk tree is not rewritten until webmail is installed again. `roundcubemail-1.7.7-complete.tar.gz` exists (HTTP 200).
- SnappyMail stays **3.1.4** (latest application tarball; no 3.1.5).
- `ip-address` override lifted to **10.7.7** (10.7.7 labels IPv4-translated and reserved space in `getType`).
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. No override or fork. See [docs/security/2026-11-29-supply-chain.md](docs/security/2026-11-29-supply-chain.md).

### Dependency upgrades
- Already on main since 2026-11-23, now in this cut: `@testing-library/jest-dom` **8.0.0** (Dependabot #31; breaking change only drops Vitest &lt;5; this repo is on Vitest 5.1). i18next **27.2.2** and react-i18next **18.0.3** together (#34). Dependabot #28/#29/#32/#33 were closed as superseded and are not reopened. Panel init keeps `fallbackLng`, `enableSelector: false`, `initAsync: false`, and `returnEmptyString: true` so optional empty hints stay blank. Types set `strictInterpolationChecks: false` so helpers that take `(key, opts?) => string` still accept `TFunction`.
- Direct patch/minor this week: i18next **27.2.10**, Vitest **5.1.2** / `@vitest/coverage-v8` **5.1.2**, Vite **8.4.0**, `react-router-dom` **7.18.7**, `ws` **8.23.1**, `@types/node` **26.6.11**, `@types/react` **19.3.3**, `bencode` **4.0.1**.
- Override: `ip-address` **10.7.7**. Release npm CLI stays **11.21.3** (latest 11.x).
- Left on the current line: pnpm **9.15.9** (12.23.0 deferred), installer `pm2@6.0.14` and `node-gyp-build@4.8.4`, npm CLI 12, Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.38**.

### Internal & CI
- Actions remain SHA-pinned at checkout **v7.0.1**, setup-node **v7.1.0**, and pnpm/action-setup **v6.1.1**. No newer release of those three.
- README pages keep the latest three versions. Older notes live here.

## 1.1.37 — 2026-11-22

### Security
- Weekly supply-chain pass. Default SnappyMail download is **3.1.4** (application tarball exists, 2026-11-20). Extract layout is still flat `index.php` + `_include.php` + `snappymail/`. PHP ≥ **8.2**. 3.1.0–3.1.2 had new-install bugs; 3.1.4 is the first 3.1.x used (also `json_validate` / `array_first` on PHP 8.2). An existing on-disk tree is not rewritten until webmail is installed again.
- Roundcube stays **1.7.6** (latest 1.7.x; `roundcubemail-1.7.6-complete.tar.gz` still HTTP 200).
- `source-map-js` override lifted to **1.2.4** (1.2.3 drops `new Function` / CSP `unsafe-eval`).
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. No override or fork. See [docs/security/2026-11-22-supply-chain.md](docs/security/2026-11-22-supply-chain.md).

### Dependency upgrades
- Direct patch/minor bumps: Vitest **5.1.1** / `@vitest/coverage-v8` **5.1.1**, `react-router-dom` **7.18.6**, `sql.js` **1.17.0** (`sql-asm.js` still present; store does not bind `BigInt`), `@testing-library/user-event` **14.6.13**.
- Override: `source-map-js` **1.2.4**. Release npm CLI **11.21.3** (latest 11.x).
- Left on the current line: pnpm **9.15.9** (12.21.0 deferred), installer `pm2@6.0.14` and `node-gyp-build@4.8.4`, i18next 27 / react-i18next 18 (Dependabot #28/#29; no consent), npm CLI 12, `@testing-library/jest-dom` **7.0.1** (8.0.0 major deferred), Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.37**.

### Internal & CI
- Actions remain SHA-pinned at checkout **v7.0.1**, setup-node **v7.1.0**, and pnpm/action-setup **v6.1.1**. No newer release of those three.
- README pages keep the latest three versions. Older notes live here.

## 1.1.36 — 2026-11-15

### Security
- Weekly supply-chain pass. Default Roundcube download is **1.7.6** (upstream security release, 2026-11-09: open redirect via IMAP error recovery, Sieve injection, CSRF bypasses, SSRF filter gaps including nip.io and 6to4, IMAP CRLF injection with `messages_cache`, header injection). The generated `install-roundcube.sh` helper uses the same default. An existing on-disk tree is not rewritten until webmail is installed again.
- Default SnappyMail download is **3.0.1** (application tarball exists). Extract layout is still flat `index.php` + `_include.php` + `snappymail/`. Tags **3.0.1.1** and **3.0.1.2** publish no source tarball (HTTP 404) and are not used. PHP ≥ **8.2** (`integrity.php`; product default). An existing on-disk tree is not rewritten until webmail is installed again.
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. See [docs/security/2026-11-15-supply-chain.md](docs/security/2026-11-15-supply-chain.md).

### Dependency upgrades
- Direct patch/minor bumps: `maxmind` **5.1.0**, Vite **8.3.8**, `@vitejs/plugin-react` **6.3.0**, `playwright-core` **1.65.1**, `ws` **8.23.0**, `sql.js` **1.16.0**, `@testing-library/user-event` **14.6.10**.
- Overrides: brace-expansion **1.1.22** / **2.1.8** / **3.0.10** / **5.0.13**. Release npm CLI stays **11.21.2** (latest 11.x).
- Left on the current line: pnpm **9.15.9** (12.21.0 deferred), installer `pm2@6.0.14` and `node-gyp-build@4.8.4`, i18next 27 / react-i18next 18, npm CLI 12, Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.36**.

### Internal & CI
- Actions remain SHA-pinned at checkout **v7.0.1**, setup-node **v7.1.0**, and pnpm/action-setup **v6.1.1**. No newer release of those three.
- README pages keep the latest three versions. Older notes live here.

## 1.1.35 — 2026-11-08

### Security
- Weekly supply-chain pass. Default SnappyMail download is **3.0.0** (upstream security major, 2026-11-05: HTML injection via SVG, unauthenticated SSRF, Host-header SSRF, TLS verification off by default leading to MITM RCE, GnuPG homedir hijack, stored XSS). The application tarball exists. Extract layout is flat `index.php` + `_include.php` + `snappymail/`, which the installer already handles. Domain JSON still uses `shortLogin`. PHP ≥ **8.2** (`integrity.php`; product default). An existing on-disk 2.38.2 tree is not rewritten until webmail is installed again. Operators on PHP 8.1 can keep 2.38.2 with `YSK_SNAPPYMAIL_VERSION`.
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. See [docs/security/2026-11-08-supply-chain.md](docs/security/2026-11-08-supply-chain.md).

### Dependency upgrades
- Direct patch/minor bumps: `maxmind` **5.0.8**, Vite **8.3.6**, `@simplewebauthn/server` **14.1.0**, `@vitejs/plugin-react` **6.2.1**, Vitest **5.1.0** / `@vitest/coverage-v8` **5.1.0**, `playwright-core` **1.65.0**, i18next **26.7.2**, `react-i18next` **17.1.13**.
- Override: `ip-address` **10.7.6**. Release npm CLI **11.21.2** (latest 11.x). `install.sh` repairs `@simplewebauthn/server@14.1.0`.
- Left on the current line: pnpm **9.15.9** (12.18.0 deferred), installer `pm2@6.0.14` and `node-gyp-build@4.8.4`, i18next 27 / react-i18next 18, npm CLI 12, Kotlin compiler **2.1.0**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.35**.

### Internal & CI
- `pnpm/action-setup` SHA-pinned at **v6.1.1**. checkout stays **v7.0.1**, setup-node stays **v7.1.0**.
- README pages keep the latest three versions. Older notes live here.

## 1.1.34 — 2026-11-02

### Dependency upgrades
- TypeScript **7.0.2** (from **5.9.3**, Dependabot #24) in `apps/server`, `apps/web`, `packages/core`, and `packages/shared`. Dev dependency. pnpm stays **9.15.9** (12 deferred). Release npm CLI stays **11.21.1**. Installer `pm2` stays **6.0.14**.
- Residual `ip@2.0.1` via `bittorrent-tracker` is unchanged (no upstream patch).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.34**.

### Internal & CI
- README pages keep the latest three versions. Older notes live here.

## 1.1.33 — 2026-11-01

### Fixes
- `install.sh` repairs a missing `@simplewebauthn/server` with **14.0.3**, the version `ysk-server-core` has depended on since 1.1.32. The repair was still pinned to **13.3.3**, so a missing scoped package would install the previous major. `scripts/ci-install-smoke.sh` now requires the pin to match `packages/core`.

### Security
- Weekly supply-chain pass. Default Roundcube download is **1.7.5** (upstream security release, 2026-10-19: IMAP command injection, SSRF filter bypass, remote-content / XSS, CSRF, session object injection). The generated `install-roundcube.sh` helper uses the same default. An existing on-disk tree is not rewritten until webmail is installed again.
- `ip@2.0.1` (via `bittorrent-tracker@11.2.3`) still has no upstream patch. The tracker calls `ip.toString()` only, in UDP announce parsing. Panel DDNS uses its own public-IP checks. See [docs/security/2026-11-01-supply-chain.md](docs/security/2026-11-01-supply-chain.md).
- SnappyMail stays **2.38.2**. GitHub tag `v2.38.2.1` is a Docker image PHP pin (CVE-2026-109618 / CVE-2026-109619) and publishes no source tarball. YSK installs the application tarball onto host PHP, not that image.

### Dependency upgrades
- Direct patch/minor bumps: `ws` **8.22.1**, `sql.js` **1.15.2**, `react-router-dom` **7.18.5**, i18next **26.6.0** (lockfile was 26.5.11), `@types/node` **26.6.6**.
- Left on the current line: TypeScript **5.9.3** (7.0.2 is a major), pnpm **9.15.9** (latest 9.x; 12.17.0 deferred), release npm CLI **11.21.1**, installer `pm2@6.0.14` and `node-gyp-build@4.8.4`.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.33**.

### Internal & CI
- Actions remain SHA-pinned at checkout **v7.0.1**, setup-node **v7.1.0**, and pnpm/action-setup **v6.1.0**. No newer release of those three.
- README pages keep the latest three versions. Older notes live here.

## 1.1.32 — 2026-10-26

### Fixes
- File manager sandbox root is canonicalized with `realpathSync`, so listing under macOS `/var` → `/private/var` no longer 403s as a false symlink escape.

### Dependency upgrades
- Major bumps (Dependabot #10, #11, #12, #14, #15, #16, #18, #19) landed together in #21:
  - `@types/node` **26.6.5** (runtime engines stay **Node ≥22**; CI remains Node 24)
  - `@simplewebauthn/server` **14.0.3** and `@simplewebauthn/browser` **14.0.0** (`AuthenticatorTransportFuture` removed; transports are `string[]`; Node 22+ LTS)
  - Vitest **5.0.5** and `@vitest/coverage-v8` **5.0.5** (`forks.singleFork` dropped)
  - WebTorrent **3.0.21** in the panel (core already on 3.x; browser still ships `dist/webtorrent.min.js`)
  - `@vitejs/plugin-react` **6.1.2** with Vite **8.3.5** (plugin-react 6 needs Vite 8)
  - i18next **26.5.6** with `react-i18next` **17.1.9** (`initImmediate` → `initAsync`; `enableSelector: false` so `t('nav.x')` keys stay strings)

### Internal & CI
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.32**.
- README pages keep the latest three versions. Older notes live here.

## 1.1.31 — 2026-10-26

### Fixes
- From-source `install.sh` no longer overlays the published npm tarball onto the git checkout after `pnpm install && pnpm build`. Overlay (and `npm link --force`) replaced pnpm's `apps/server/node_modules/ysk-server-core` workspace link with the bundled copy from the tarball. That copy has no nested `maxmind`, `@simplewebauthn/server`, `sql.js`, `playwright-core`, or `webtorrent`, so `ysk-server setup` died with `ERR_MODULE_NOT_FOUND`. Fresh `--from-source` keeps the pnpm tree. `--upgrade` and panel self-update still overlay; they now copy every bundled `node_modules` entry and run `npm install --omit=dev` so flattened core transitives resolve next to the bundled packages (same contract as the published `ysk-server` package.json).

### Internal & CI
- Dependabot weekly grouped minor/patch updates for the pnpm workspace and GitHub Actions (`.github/dependabot.yml`).
- GitHub Issue templates (bug / feature / install) and a short [CONTRIBUTING.md](./CONTRIBUTING.md). Discussions is enabled on the repo.
- Ubuntu **22.04 / 24.04 / 26.04** install matrix: PR smoke plus weekly/manual `--plan minimal` from-source install. Existing Gates / Probe SSOT / Build & test are unchanged.
- Build & test runs `pnpm test:runtime-deps` (resolve every `ysk-server-core` runtime dep from the from-source layout; assert publish flatten keeps them).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.31**.
- README pages keep the latest three versions. Older notes live here.

## 1.1.30 — 2026-10-25

### Security
- Weekly supply-chain pass. New high `happy-dom` (GHSA-834v-8h66-3h79 / incomplete CVE-2026-33943, unsanitized import alias in the ESM compiler) is forced to **21.0.4** with `pnpm.overrides`. Dev-only (Vitest environment). 20.x has no patch.
- `ip@2.0.1` (via `bittorrent-tracker`) still has no upstream patch. The tracker does not use `ip.isPublic` as an SSRF guard. Panel DDNS uses its own public-IP checks. See [docs/security/2026-10-25-supply-chain.md](docs/security/2026-10-25-supply-chain.md).

### Dependency upgrades
- Direct minor/patch bumps: Vite **6.4.5**, `sql.js` **1.15.1**, happy-dom **21.0.4**.
- Overrides: `ip-address` **10.7.5**, `happy-dom@>=17 <21.0.4` → **21.0.4**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.30**.

### Internal & CI
- Release workflow npm CLI is **11.21.1** (still 11.x; Trusted Publishing). Actions remain SHA-pinned at v4.4.0.
- README pages keep the latest three versions. Older notes live here.

## 1.1.29 — 2026-10-18

### Security
- Weekly supply-chain pass. No new advisory after 1.1.28. `ip@2.0.1` (via `bittorrent-tracker`) still has no upstream patch. The tracker does not use `ip.isPublic` as an SSRF guard. Panel DDNS uses its own public-IP checks. See [docs/security/2026-10-18-supply-chain.md](docs/security/2026-10-18-supply-chain.md).

### Dependency upgrades
- Direct minor/patch bumps: Vitest **4.1.12**, `playwright-core` **1.64.1**, `sql.js` **1.15.0**, `@testing-library/user-event` **14.6.8**.
- Overrides: nanoid 3.x **3.3.20**, `ip-address` **10.7.4**. tsx's esbuild **0.28.2** (Vite stays on esbuild 0.25.12).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.29**.

### Internal & CI
- README pages keep the latest three versions. Older notes live here.

## 1.1.28 — 2026-10-11

### Security
- Weekly supply-chain pass. New high `source-map-js` (GHSA-68fv-2mgg-jv7q / CVE-2026-93749, event-loop DoS via indexed source-map offsets) is forced to **1.2.2** with `pnpm.overrides`. Dev-only (Vite / PostCSS / magicast under Vitest).
- `ip@2.0.1` (via `bittorrent-tracker`) still has no upstream patch. The tracker does not use `ip.isPublic` as an SSRF guard. Panel DDNS uses its own public-IP checks. See [docs/security/2026-10-11-supply-chain.md](docs/security/2026-10-11-supply-chain.md).

### Dependency upgrades
- Direct minor/patch bumps: Vite **6.4.4**, `playwright-core` **1.64.0**, `happy-dom` **20.14.6**.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.28**.

### Internal & CI
- README pages keep the latest three versions. Older notes live here.

## 1.1.27 — 2026-10-05

### Fixes
- `install.sh` finish banner reports the installed `ysk-server` version (CLI `--version` / npm package), not a frozen `1.0.31`.
- JsonStore merges another process's write by file contents. A coarse filesystem timestamp can stay the same across two writes; an mtime-only check then dropped the other process's rows on the next persist.

### Improvements
- Supported install targets: Ubuntu **22.04 / 24.04 / 26.04** (Debian still best-effort). 26.04 is listed after one recommended-plan install, not a full LTS matrix.

### Security
- Supply-chain maintenance. Vitest **4.1.11** and Vite **6.4.3** clear the dev-server advisories (Vitest UI RCE, Vite `server.fs.deny` bypass, `@vitest/mocker` path read). `pnpm.overrides` move `brace-expansion`, `nanoid`, and `ip-address` to patched releases. `esbuild` <=0.24.2 leaves the tree with Vite 6.4.3.
- `install.sh` no longer installs unpinned `pnpm@latest` or `npm install -g --force node-gyp-build`. pnpm is **9.15.9** (an existing 11.x is left alone; pnpm 12 is not installed). `node-gyp-build` is **4.8.4**. pm2, when missing, is **6.0.14**.
- GitHub Actions `checkout`, `setup-node`, and `pnpm/action-setup` are pinned to commit SHAs (v4.4.0).
- `ip@2.0.1` (via `bittorrent-tracker`) has no upstream patch. The tracker does not use `ip.isPublic` as an SSRF guard. Panel DDNS uses its own public-IP checks. See [docs/security/2026-10-05-supply-chain.md](docs/security/2026-10-05-supply-chain.md).

### Dependency upgrades
- Direct minor/patch bumps: `ws` 8.22.0, `playwright-core` 1.63.0, `maxmind` 5.0.7, `sql.js` 1.14.2, `tsx` 4.23.15, `react-router-dom` 7.18.4, TypeScript 5.9.3, `@simplewebauthn/server` 13.3.3, WebTorrent **2.8.5** in the panel (still 2.x), Vite 6.4.3, Vitest 4.1.11, pnpm 9.15.9.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.27**.

### Internal & CI
- `.github/workflows/release.yml` publishes on tag `v*.*.*` (and `workflow_dispatch` on that tag) with npm Trusted Publishing. No `NPM_TOKEN` / `NODE_AUTH_TOKEN`. `setup-node` has no `registry-url` (that input injects a repo token). The publish script discards any injected token so the publish stays on GitHub OIDC. Manual `scripts/publish-ysk-server-npm.sh` is unchanged.
- README pages keep the latest three versions. Older notes live here.

## 1.1.26 — 2026-08-24

### New features

- NEAR instance page: form for pool name + owner fills `create_staking_pool` (real public key). After the pool exists, **Set account_id** writes only that field on `validator_key.json` (confirm = instance id). Never signs the factory tx, never wallet connect, never touches `secret_key`. CLI: `ysk-server validators near-account --id --pool-slug S --confirm [--restart] [--execute]`.
- Cosmos instance page: form fills **gaiad v28** `validator.json` + `create-validator validator.json` (amount, moniker, `--from` + consensus pubkey). Copy only — the panel does not write `priv_validator_key.json` and does not broadcast. Gas stays `0.005uatom`. Hub docs still show flags; those fail on this node.
- ETH instance page: Lighthouse CL gets a copyable `lighthouse vc --beacon-nodes` example. Other CLs: copy the beacon URL only. Compose still has no VC.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.26**.

### Fixes

- Cardano playbook: public advertise is the pool registration certificate, not `topology.json`. `topology.json` `localRoots` is for your own block producer.
- Avalanche playbook: P-Chain registration uses NodeID + BLS, not the server IP.
- Solana playbook: creating a vote account does not make this `--no-voting` process vote.
- NEAR Set account_id confirm shows the real `{pool}{factory}` account, not a `{pool}` placeholder.
- Cosmos amount accepts `1atom` (= 1 ATOM). A bare `1` is 1 uatom. Copy is disabled until the JSON/command is filled.

## 1.1.25 — 2026-08-22

### New features

- Cron: in-place edit / disable / enable / run / adopt for live host crontab lines (`source=host`). Not `installCrontab`. Confirm dialogs use `data-confirm`.
- Validators: instance page lists next steps after the node is up. Copyable public identity for NEAR (stake public key + factory + `create_staking_pool`), Cosmos (consensus pubkey + `create-validator`), Avalanche (NodeID + BLS). ETH shows localhost beacon URL (no validator client in compose). Solana shows `getIdentity` pubkey (`--no-voting`). Honest copy: Sui/Aptos are fullnodes; Polkadot has no `--validator`; `validator-ready` is disk only. CLI: `ysk-server validators checklist --id` (read), `rewrite-compose --id [--execute]`, `compose-write --file`, `software`, `pull`, `leftover-remove`, `stats`.
- Cron: `ysk-server cron update --id` patches managed job fields (same as panel PATCH). Host crontab CLI already had edit/disable/enable/delete/run/adopt.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.25**.

### Improvements

- Locales: operator strings and About-tab guides for all 13 languages. zh-HK stays Hong Kong written Chinese. Product names (Docker, Compose, RPC, WireGuard, chain names, …) stay English. Do not machine-translate zh-HK via zh-TW.

### Fixes

- NEAR / Cosmos advertise **host** P2P port in `public_addr` / `external_address` (not the container listen port). Rewrite compose on older instances.
- Cosmos `create-validator` template gas matches the node (`0.005uatom`).
- Staking command rows wrap instead of a single nowrap line.

## 1.1.24 — 2026-08-22

### New features

- Host WAN DDNS: panel DNS tab, `ysk-server dns ddns`, `/api/v1/dns/ddns`. Cloudflare upsert, RFC 2136 nsupdate (remote needs a TSIG key file under the data directory; secret never on argv), local PowerDNS `managedBy=ddns`. Probe is detect-only. Update now can force republish. Scheduler is in-process (not crontab). Empty or private IPs are never published. Publish needs root + `YSK_EXECUTE=1`.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.24**.

## 1.1.23 — 2026-08-21

### Fixes

- NEAR (and Cosmos) compose: escape `$` so Docker Compose does not interpolate `$PUB` / `$TRUST_*` before the container shell runs. Match `pids_limit` with `deploy.resources.limits.pids`. RAM+CPU overlay also matches `deploy.resources.limits.cpus`.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.23**.

## 1.1.22 — 2026-08-20

### Improvements

- Validator wizard: RAM below the chain cap no longer disables Install. Confirm by typing the node id (`acceptLowMem` / `--accept-low-mem`). The warning stays visible.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.22**.

## 1.1.21 — 2026-08-20

### New features

- Public `/legal` pack: Terms of Use, Privacy Policy, Disclaimer (official English + Hong Kong written Chinese; English controls). Login footer and Support links. Root MIT `LICENSE`.

### Improvements

- After a successful panel self-update, a confirm dialog reloads the SPA so the new UI loads.
- Cardano producer attach uses drag-and-drop fields for KES, VRF, and opcert.
- FTP service overview actions stay on one row (Stop / enable FTPS no longer wrap).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.21**.

## 1.1.20 — 2026-08-20

### Improvements

- Cardano: attach KES / VRF / opcert on the instance page and restart as a block producer via official `CARDANO_BLOCK_PRODUCER` merge mode. Cold keys refused. Keys on disk under `keys/`, not in `instances.json`. Clear data keeps keys; delete instance removes them. Switch-network refused while attached. Wizard stays relay.
- Official GitHub version list is newest-first with a `latest` field; wizard copy does not say the pin was tested.
- Container last-error strips ANSI and matches `unexpected argument`.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.20**.

### Fixes

- Lighthouse v8: drop `--disable-deposit-contract-sync` (clap fatal on v8.2.2).
- Nimbus: `--web3-url` → `--el`; checkpoint `--external-beacon-api-url`.
- Solana pin: `solanalabs/solana:v2.1.11` does not exist; use `anzaxyz/agave:v2.1.11` + `agave-validator`.
- Avalanche public-ip resolver `ifconfigMe` (opendns left Fuji at 0 peers). Compose injects host TZ so chain logs match the host clock.
- LogViewer keyword field no longer covers the first log line (form.css min-height).
- Validator wizard: RAM-short chains (NEAR 12g, Sui/Aptos/Sol 4g) showed a disabled Next with only a disk info banner. Warn in-body; do not freeze Next; Install still gates. Switching chain clears a stuck memory cap.

## 1.1.19 — 2026-08-20

### Improvements

- Validator list shows live ↓/↑ from docker stats NetIO deltas (same pattern as BT).
- Official GitHub version picker on install and running instances; software tab shows image source and stale tags.
- Ops-stream dock maximize; compose YAML editor; staking NodeID/BLS cards; Docker inspect/log modals use full width.
- README What's new keeps at most three versions.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.19**.

### Fixes

- Cosmos Hub testnet: `[statesync]`-scoped enable (not `[blocksync]`), refuse InitChain if state-sync is off.
- Ethereum Hoodi: Lighthouse `v8.2.2` and EthStaker checkpoint `https://hoodi.beaconstate.ethstaker.cc/` (v7 InvalidSsz).
- NEAR: default memory 12g plus deploy memory limit; create-gate vs MemAvailable.
- Avalanche: `--public-ip-resolution-service=opendns`, image `v1.14.1` (Docker UPnP does not work).
- Ethereum / Sui / Solana: publish P2P UDP; Sui seed-peers + 8084/udp; EL/CL NAT without UPnP.

## 1.1.18 — 2026-08-20

### Improvements

- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.18**.

### Fixes

- Cosmos Hub testnet: Gaia `v28.0.0-rc0` plus official provider state-sync (launch genesis cannot InitChain on v23).
- Ethereum Hoodi: CL checkpoint `https://hoodi.checkpoint.sigp.io`. DNS failures show as last-error.
- Aptos: `ulimits.nofile` 1048576 (node requires 999999).
- NEAR: default and baked memory 8g with matching `memswap_limit` so the host cgroup still caps the container.

## 1.1.17 — 2026-08-20

### Improvements

- Panel JSON (Docker inspect, PM2 raw, System snapshot, Agents, Redis, Security probe) uses a collapsible JsonViewer (Files token colours, no extra editor).
- Unified LogViewer: line numbers, severity colour, filter, wrap, follow-scroll, copy/download, next error. Validators, Docker, Logs, project logs, PM2 stream, Agents stderr, and install/ops live stream share it.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.17**.

### Fixes

- Cosmos Hub testnet: download official ICS `provider` genesis instead of empty `gaiad init` (InitChain panic). Seeds written into config and `--p2p.seeds`.
- Avalanche: `--state-sync-enabled` is not a v1.13.5 CLI flag. C-Chain `configs/chains/C/config.json` + `--chain-config-dir`.
- Ethereum Hoodi: CL checkpoint `https://hoodi.beaconstate.info` (ethpandaops SSZ was invalid).
- Aptos: compose `ulimits.nofile` 65536. Panic `ensure_max_open_files_limit` shows a nofile last-error.
- NEAR / heavy chains: default and baked `mem_limit`/`memswap_limit` 4g + `pids_limit` 4096. Compose ExitCode 137 is “Out of memory” even with empty logs.

## 1.1.16 — 2026-08-19

### Improvements

- Panel self-update dest regression: `latestVersion` is not copied from current (1.1.14 → 1.1.15).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.16**.

### Fixes

- Validators: a running node with RPC not ready is `rpc_wait`, not Error (`Unexpected end of JSON input`). Bitcoin cookie Basic auth. Created / missing containers are not labelled Stopped. Restarting shows last-error and restart count.
- Avalanche: image entrypoint `/avalanchego/build/avalanchego` with flags only (PATH has no `avalanchego`).
- Cosmos Hub: `gaiad start --minimum-gas-prices=0.005uatom` so init-then-start does not crash-loop.
- Ethereum reth/geth: `--http.api eth,net,web3` (engine stays on authrpc + JWT).
- NEAR / Sui / Aptos / Solana: default `mem_limit: 8g` when the wizard leaves memory unlimited. OOM/`Killed` shows “Out of memory”.
- Sui testnet pulls `mysten/sui-node:testnet-v1.78.0` (not missing `mainnet-v1.44.2`). Writes `fullnode.yaml` + genesis.blob.
- Aptos RPC host port defaults to 18080 and skips ports already listening (`ss -lnt`), so it does not collide with Apache on 8080.

## 1.1.15 — 2026-08-19

### Improvements

- FTP home preview snaps back to `…/homes/user` when the username is illegal, instead of keeping a truncated valid prefix (`qa` from `qa ftp!`).
- Apt Apply confirm says “high-risk” only for high/critical/kernel packages. Medium + approval uses “Upgrade {{name}}?”.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.15**.

### Fixes

- Panel self-update ConfirmDialog dest uses `latestVersion` (same as the status card). 1.1.14 copied a stale current version (“1.1.13 → 1.1.13”) while overlay still pulled latest.
- Validator wizard: after Install ConfirmDialog closes, the wizard stays clickable (stacked modal no longer leaves `pointer-events: none` + `#root` inert).
- Validator install: parse `docker compose ps --format json` as an array or NDJSON. Compose up success is no longer reported as “containers did not stay running” on Compose 2.29+. Brief restarting is retried before fail.

## 1.1.14 — 2026-08-19

### Improvements

- Host browse “Clear cookies” opens ConfirmDialog (same density as close session).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.14**.

### Fixes

- FTP create: invalid username (`qa ftp!`) shows an inline Field error and disables Save. Home path no longer silently rewrites illegal characters.
- Galera wizard: local/peer/third-node hosts validate live (IPv4/IPv6 or hostname). Generate plan stays disabled on garbage (`not an ip!!`). Cluster create/patch reject the same values.
- Updates package row Apply exposes `data-confirm` on the trigger and names the package in ConfirmDialog (panel self-update already did). Batch “update selected” and overview apt Apply match.

## 1.1.13 — 2026-08-19

### Improvements

- E2E-11110 pages: Files restore confirm, FTP home path, email mailbox/alias validation, backups one conclusion per run, protection ban census, DNS missing-`dig` is not NXDOMAIN, VPN QR + CIDR checks, updates self-apply confirm, PHP ini save locked until probe.
- Sidebar includes `/cluster`. `/agents` stays out of the feature grid (deep-link only).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.13**.

### Fixes

- Validators: compose `command` matches image ENTRYPOINT (Bitcoin no longer doubles `bitcoind`; Avalanche includes `avalanchego`). Cardano image is `ghcr.io/intersectmbo/cardano-node:11.0.1`. Gaia bind-mounts are writable. Install success follows container health, not `compose up` exit 0. Mithril snapshot is off unless written into compose.
- Docker: probe host ports before `run`; bind-fail leftover of the same name is removed; start/restart succeed only when Ports/Networks actually attach. Optional command/entrypoint. Destructive buttons expose `data-confirm`.
- Nginx/SSL: managed conf keeps `listen 443` when cert files exist. After Let's Encrypt, rewrite SSL into managed conf so a later sync does not overlay a :80-only template. Invalid `server_name` and empty root/upstream are rejected.
- Identifiers: project names, FTP users, SQL names, IPs/CIDR, nginx `server_name`, mailbox local-part share `packages/shared/src/ident.ts` on both panel and API.
- Panel lists: empty search is not the first-install empty state. KPI chips stay on the unfiltered total. ConfirmDialog names the target. Ops results stay on the tab that ran them. Native English required bubbles are off (`noValidate`) with inline locale errors.
- Public files open the live hostname (HTTPS when the cert is on the vhost). BT Tracker magnet placeholder stays `magnet:?xt=urn:btih:…`.
- VNC start writes the short hostname into `/etc/hosts` and retries. Galera plan rejects invalid IPs.

## 1.1.12 — 2026-08-18

### Improvements

- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.12**.

### Fixes

- Export the staking playbook from the browser shared entry so the Vite panel build includes About-tab guides. 1.1.11 npm used a stale embedded UI after that build failed.
- `publish-ysk-server-npm.sh` now exits if the web build fails, instead of packing the previous `apps/web/dist`.

## 1.1.11 — 2026-08-18

### New features

- Validators About tab is the staking playbook SSOT: overview table plus per-chain steps. Official HTTPS docs only. The panel never connects a wallet or stores keys.
- Avalanche instance page shows NodeID and BLS proof of possession after RPC answers (needed for Core / P-Chain registration).
- Wizard summary (validator-ready or mainnet) and instance detail link to `/validators?tab=about#stake-{chain}`.
- Bitcoin is documented as not proof-of-stake.

### Improvements

- Official links updated after docs moves (Avalanche Builder Hub, Cardano SPO, Anza Agave, Polkadot set-up-validator, Cosmos Hub validator-setup).
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.11**.

## 1.1.10 — 2026-08-18

### Improvements

- E2E-1119: mainnet ack copy names disk and slashing in plain language. About tab compares Minimal / Pruned / Validator-ready / RPC. Wizard step 3 links to that table.
- `ysk-server`, `ysk-server-shared`, and `ysk-server-core` all ship **1.1.10**.

### Fixes

- DNS start/restart still runs `verifyAfter` when lifecycle returns HTTP 422. The result card headline is the bind/journal line (`0.0.0.0:53` / in use), not only “failed”.
- Validator wizard Install stays enabled after the mainnet ack (Docker probe unknown no longer locks the button). Clicking Install opens a ConfirmDialog; mainnet requires typing the node id.
- Health badge on `/dns` tools shows “not running” instead of “—”.

## 1.1.9 — 2026-08-18

### Improvements

- E2E-1118: `data-confirm` on files trash, email domain delete, cron pending delete, migrate orphan delete, protection ban, services/nginx/docker lifecycle. Validator leftover table always shown (empty copy). Auto-clear checkbox shows threshold + candidate and uses `data-confirm=AUTO-CLEAR`. Orphan homes list `entryCount`. Confirm titles include stop detail / full path.
- Product `ysk-server@1.1.9` bundles workspace shared/core. npm `ysk-server-shared` and `ysk-server-core` ship the **same version (1.1.9)**.

### Fixes

- Official `install.sh` overlay now copies dest `package.json` from the npm tarball (1.1.8 CLI overlay left dest at 1.0.30).
- `/cluster` is a real cross-engine overview (planned/applied table + four engine links). It no longer 302s to Redis.
- Agents KPI: zero live agents shows **no agents online**, not **timeout** from a stale fleet row.
- Protection: actionable-IP header is secondary (not a danger button). Ban rows open ConfirmDialog and expose `data-confirm`.
- Services matrix: UFW has no start/stop/restart (`ufwNoLifecycle`). Other stop/restart use ConfirmDialog + `data-confirm`.
- Panel stop: when sshd is not enabled on boot, confirm copy states there may be no SSH rescue path. DNS start verify-after fail surfaces the journal on the result card, not only “failed”.

## 1.1.8 — 2026-08-18

### Improvements

- E2E-1117: confirm titles, Nginx cache purge confirm, Docker engine stop as edge, files trash type-to-confirm name, PowerDNS fail card + heal, VNC idle hostname copy, cron tab pending count, CDN apply-failed KPI, `/cluster` engine switcher, project “Create system user”, migrate inventory links, validator wizard profile hints + default-Minimal disk copy, Modal focus trap + `#root` inert, timestamps default to host zone with `UTC±n`.
- Product `ysk-server@1.1.8` bundles the current workspace shared/core. Independent npm libraries stay **1.1.0** unless published separately.

### Fixes

- Overlay now copies dest `package.json` so the installed package version matches the CLI (`1.1.8`), not a leftover dest version.
- Leftover-scan execute notes only mention vsftpd/Dovecot TLS when those findings exist. Active units are not told they “cannot start”.
- Agent runtime “activating” uses `ActiveEnterTimestampUSec` / `NRestarts` / `SubState`. A 5-minute stall or crash-loop is **stuck**, not forever starting.
- First paint: backups / validators / Docker no longer flash `0` / `—` / empty before the first load. Docker delete removes the row immediately.

## 1.1.7 — 2026-08-18

### New features

- Validators Software tab (`stack`, `?tab=software`): Docker Engine status plus pinned client images; pull is allowlisted and streamed.
- FTP listen scope `localhost` | `public`. New installs bind loopback. Public cleartext start needs typed `PLAINTEXT`. One-click Enable FTPS picks the first issued cert.
- Panel self-update apply can stream overlay steps (download / verify / write) in the ops dock. systemd restart still drops the stream — that is expected.

### Improvements

- E2E-1116: validator wizard disk copy, install titles, leftover cleanup, rewrite-compose, migrate inventory layout, cron pending-stale hint, 2FA/password disabled titles, services stop as danger, browse clear-session, agents activating>5m as failed + journal, project pending-OS row exits, BT leftover hashes clickable + unset announce-host warn.
- Product `ysk-server@1.1.7` bundles the current workspace shared/core. Independent npm libraries stay **1.1.0** unless published separately.

### Fixes

- Validator disk `usedBytes` is `du` of the validators root, not the whole filesystem Used column.
- Fresh nodes: RPC not ready is **starting**, not error. List no longer shows remote GitHub tags as upgrades. Avalanche compose passes flags only (no duplicated ENTRYPOINT binary).
- Panel clocks default to the host timezone from System (`timedatectl`). Metrics `top` no longer uses the browser zone.
- Self-update no longer toasts leftover-probe / npm-channel notes as apply failure. `GET /updates/self` stays HTTP 200 when the channel check fails. Leftover probe is skipped on apply.
- VNC `/etc/hosts` write matches the short hostname (not an FQDN grep). Idle (0 accounts) hostname banner is info, not a session-fail alarm.
- `/cluster` treats a running service as installed even when `softwareVersions` lags.
- Updates package card shows unevaluated risk as — when OSV was not scanned (not `0`).
- PowerDNS start shows an ops result; bind clash notes point at Heal bind. Zone apply when DNS is down links to the tools tab.
- Public-files header splits live vs draft server name and can discard the draft.
- CDN failed apply shows a reason on the row (or “no stored reason”).
- Backups files tab shows a loader instead of flashing “0 / none”.
- Network `lo` is “always on”; service matrix tab count matches the header unit list.

## 1.1.6 — 2026-08-17

### New features

- Backup delete moves the archive to a 7-day recycle bin (`dataDir/backups/.trash`) instead of unlinking. Restore, permanent delete, and empty-trash stay on `/backups`.
- Redis install generates a `requirepass` (shown once). Already-installed empty-password Redis has an explicit generate-and-apply control — probes never invent a password.
- VNC create probes hostname resolution. A ConfirmDialog can append `127.0.1.1 <short> [fqdn]` to `/etc/hosts` (EXECUTE + root). Start-after-create stays off until the name resolves.

### Improvements

- E2E-1115 (UX115-001–055): nginx/apache stop names site counts; email domain delete lists mailbox/DNS/alias counts; BT leftover hashes listed on the Tracker tab; project overview can provision the OS user; `/cluster` lands on an installed engine (not a missing MySQL tab); planned clusters show created time + “not applied” and can drop 7-day-stale plans; leftover `public-files-*` nginx on `/system` can be removed (000-default stays unused); footer links “new version x.y.z” to `/updates`.
- Product `ysk-server@1.1.6` bundles the current workspace shared/core. Independent npm libraries stay **1.1.0** unless published separately.

### Fixes

- PowerDNS start re-probes health; a crash-loop is not toasted as success.
- DNS health notes are localized. When `dig @server` is unavailable, lookup does not pretend the system resolver is that server.
- CDN sites persist last apply time and error (failed/partial).
- OpenClaw badge follows systemd (`activating` / `failed` / `inactive`).
- Docker list reconciles inspect Status vs State (exited hello-world is not “running”).
- Email health 20/100 after DNS-only is labelled partial, not a full green score.

## 1.1.5 — 2026-08-17

### Improvements

- Tab aliases (`processes`, `ipacl`, `maintenance`); Files/Email KPIs; host-timezone clocks; backups destructive actions under More; process checkboxes skip the control plane; whitelist 5s undo; operator cap denominator is factory-grantable.

### Fixes

- Panel self-update no longer toasts raw `Failed to fetch` after a successful apply. systemd restart waits until the HTTP 200 has flushed; inventory reload ignores browser disconnects during the bounce.
- E2E-1114 (UX114-001–050): GeoIP stale yes/no, ban confirm on top-IP and batch, public-files header uses live nginx server_name, updates/readiness/migrate header tones stay honest, network link-up i18n, service alias boot label, engine version trim, Redis DB option spacing.
- VPN peer conf stays masked until reveal; download writes the real .conf. Cron create prompts install-to-crontab. Project overview/delete probe live HOME. sshd not-on-boot header + enable. Redis no-password on /services and dashboard. Undeployed project wording unified with Isolation links.
- E2E-1114-02 (UX114-051–078): Docker logs wait before empty copy; validators/CDN/VNC/VPN do not paint 0/empty while loading; WireGuard peer add/delete syncs without restarting the server; VNC header uses dpkg; backup header uses latest archive; GeoIP freshness is no-db/stale/current; public listen + no 2FA is a dashboard warning.

## 1.1.4 — 2026-08-16

### New features

- Validators list can delete a node (type the instance id). CLI: `ysk-server validators delete --id … --confirm --execute`
- Docker compose stacks have Delete; container / image / volume / network delete asks for the name first. Validator stacks also remove the validator instance
- Delete and prune on Validators / Docker require typing a confirm token (`PRUNE` or the instance id) before they run
- Docker Compose tab is just the project table — no “open validators / no YAML upload” card
- Docker pull / create volume / create network open as modals, same as Run container

### Improvements

- E2E-1113 (UX113-001–150): confirms, last-edge drain/delete, timezone clock + browser-TZ warning, metrics TERM/KILL confirm, honest headers, localized EXECUTE/Root/draft/normal
- Single-admin 2FA copy matches readiness; SSH tab badge is login keys; HA banner names the engine; PM2/SSE glossary
- Validators empty state is copy only — CLI lives in the feature / CLI docs, not a “copy command” block on the page
- Validator list: network named testnet/mainnet is not shown twice; runtime status uses locale strings (Stopped / 已停止)
- Validator detail modal is sectioned (status, access, updates, network, maintenance, danger) with real padding; network/policy use chips, not a raw text box
- Review sheets (wizard summary, DescriptionList, fact cards, system/ops/SSH facts) are a white row/card layout — no more gray dump boxes
- Docker prune type column, logs empty copy + follow, compose empty description, single-option volume/network driver as read-only
- Confirm before deleting a VPN peer, installing a validator, enabling auto-clear, revoking a file share, and removing a DB registration (still no DROP)
- WireGuard client private key is masked until shown; timestamps can show UTC offset
- VNC: XFCE disabled until installed; browse/connect disabled when stopped; extra actions in More
- `/cluster` still toasts and now lands with a banner on the MySQL cluster tab

### Fixes

- Validator compose bind mounts are one quoted YAML scalar (`"/host:/data"`). Quoting only the host path broke `docker compose` (`did not find expected '-' indicator`)
- Docker run “Never” restart policy is sent as `--restart no` (it no longer falls back to `unless-stopped`)
- Restarting containers show Stop, a localized status badge, and a restart count
- VPN / VNC one-click install refreshes the page probe (no more stuck “not installed”)
- Project delete dialog interpolates the project name (`{{name}}`, not raw `{{v0}}`)
- Email deliverability pack persists health checks and shows score as `n/100`, not “pack 20”
- Network UP count uses operstate (docker0 DOWN is not counted as UP)
- SSL header cert count matches the table (panel TLS stays a separate hint)
- VNC create is partial when the account is saved but display start fails; hostname errors are readable
- VNC delete reports failure when `userdel` leaves the Linux user
- FTP `failed` is localized; vsftpd failed badge is “啟動失敗”
- GeoIP “stale” uses the newer of last success and MMDB mtime
- Backup restore preview counts are the real tar listing (shown N of total)

## 1.1.3 — 2026-08-16

### Improvements

- Docker page redesigned: install-first overview, status cards, and selection-first pull / run / prune / settings (no more typing `PRUNE` in the panel)
- Docker last tab matches System: 說明 / About via the shared page guide (not a prose 關於 dump)
- E2E-1111-02/03/04: brand names stay English (PM2, WireGuard, SSE, Linktree); no raw `runtime.pm2.*` / `common.required`; vsftpd failed banner matches live listen flags; users/DNS/validators/system no longer flash false 0/down/off; `/cluster` announces redirect; panel restart and suspect-IP ban confirm; orphan-home delete labels include the path
- Isolation deep-links, Node LTS-first chips, LE buttons include hostname, WebDAV disable gated, updates header stats stay stable, backup verdict unified, MySQL version parsed, `/ssl` shows panel LE, MySQL `?tab=cluster` works, health keys localized
- Remaining UX111-087–200: one BT stop + listen/port labels; DB registered vs host; Redis SCAN hint; SSL buttons name the domain; certbot uninstall danger; network lo/default-route titles; cron install preview + edit; logs auto-query; protection auto-ban gates; browse Chrome/egress honesty; search short-query threshold; Java rebuild-from-host; Apache leftover filter; notification dedupe; SSH step cards; VPN open-but-stopped; PM2 notes localized
- One 24-hour timestamp formatter (`YYYY-MM-DD HH:mm:ss`); disabled buttons always have a title; software-plan counts are labelled as OS packages, not service-matrix units

### Fixes

- Validator wizard / table show English chain and network names (Ethereum, NEAR, Sui, Hoodi…) from a catalog SSOT — they are never machine-translated
- Docker / Compose stay English in every locale (no more “stevedore” / “撰寫” / “作曲する”)

## 1.1.2 — 2026-08-16

### Improvements

- Docker compose empty state explains there is no YAML upload; run modal exposes ports / env / volumes
- Validator wizard step labels, disk estimate, copy-CLI, auto-clear risk
- Protection suspect counts split listed vs actionable; CF Under Attack on/off share the same zone gate
- Login remounts on language change; dashboard loading no longer stacks three 載入中

### Fixes

- Panel self-update no longer restarts systemd before the HTTP 200; a dropped connection is treated as restart, not `Failed to fetch`
- Docker actions stay disabled until Docker Engine is installed; prune always needs `PRUNE`
- Validator chain / network / Beta / RPC / Pruned names stay English; wizard install is blocked without Docker
- CDN chip interpolation (`statOnline` / `statDraining`) and locale date format
- `metrics.batchTerm` no longer translates TERM as 學期 / 学期

## 1.1.1 — 2026-08-16

### Improvements

- GitHub and npm product READMEs redesigned (hero, badges, screenshots, install path)

## 1.1.0 — 2026-08-16

### New features

- Docker engine page `/docker` + `ysk-server docker` (install via apt `docker.io` + compose v2; containers, images, volumes, networks, Compose, prune, safe daemon.json)
- Validators (Beta): panel `/validators` + `ysk-server validators` for L1 nodes — Phase 1 (ETH, AVAX, NEAR, ADA) and Phase 2 (BTC pruned, Cosmos Hub, Sui, Aptos, Polkadot, Solana heavy). Non-custodial. Mutations need `YSK_EXECUTE=1`
- Validator upgrades health-check and roll back to the previous image/tag on failure
- Cardano Mithril one-click snapshot restore (`validators mithril`)
- Ethereum EL×CL matrix: Geth / Nethermind / Reth × Lighthouse / Prysm / Teku / Nimbus

### Improvements

- Panel honesty for UX39-001–254: confirms, titles, probing skeletons, tab aliases, geo/MMDB gates, PASV public IP, bound TLS cert on project HTTPS, sshd enable-on-boot, HA banner localisation
- 13 locales filled for recent keys; zh-HK stays written Chinese; product names stay English
- `ysk-server fleet` documented as the top-level alias of `agents fleet`

### Fixes

- SFTP batch stdin uses a real newline (`printf` + ANSI-C quote); backup remote password path uses the same helper
- Panel TLS status reports the real listen host (`0.0.0.0` stays `0.0.0.0`); bootstrap self-signed cert is labelled; CLI probes `ss`
- Process table cannot TERM/KILL PID 1 / init / systemd; backend already refused PID 1
- Saving “require 2FA” is disabled until the actor has TOTP enrolled; settings API refuses the policy otherwise
- vsftpd start is disabled when `listen` and `listen_ipv6` are both YES; form shows live file values and one-click IPv4-only
- Project web stats no longer fall back to the host-wide `/var/log/nginx/access.log`
- Git `git -c safe.directory=…` is parsed as read-only (value token is skipped)
- CDN loopback origin is rewritten or refused on a remote edge; online + `baseUrl` does not inherit leftover root SSH
- Request-rate “/ min” uses a 60s window (not a growing buffer)
- Production readiness leftover findings are one item each (CLI / Apache / vsftpd)

## 1.0.39 — 2026-08-15

### Improvements

- Footer shows live panel version; global search is debounced; page tabs wrap and keep aliases
- SSL renew on the cert table; dates use the UI locale; `/approvals` goes to Security
- Support page copies a diagnostic summary; operator factory role shows a high-risk write warning (caps unchanged)
- GeoIP freshness is n/a when no MMDB exists; metrics alerts text is translated

### Fixes

- Project Git: pick branch/tag from `git ls-remote` (no EXECUTE); `git -c safe.directory=<repo>` so root can read a project-owned tree; `GET …/git/diff` + CLI `projects git diff`
- Nginx conf preview does not turn `set_real_ip_from` CIDRs into ban links; empty project domain reads `server_name` from the conf (including `localhost`)
- Protection / fail2ban / intel will not one-click ban the host egress IP, the current login IP, or ignoreip; fail2ban can suggest those IPs for the panel ignoreip file
- Panel HTTP hits are shown as panel traffic and do not raise the threat score; live process table drops the sampling `ps` row
- zh-HK systemd install copy keeps `/etc/systemd/system` and `daemon-reload` in English
- Disable panel HTTPS, remove a software pack, and delete the default route require a confirm phrase; pack remove is disabled when nothing is checked
- Create VNC / MySQL replica / apply Outline is disabled when that engine is not installed; DNS apply is disabled without NetworkManager
- Unknown panel paths show a 404 (not a silent dashboard). `/php-fpm`, `/opendkim`, `/shadowsocks`, `/ask` redirect to the real page; `/agents` is the fleet page again
- Service cards open `/vpn?tab=wireguard|openvpn|outline`
- Schedule `lastRun` is seeded from last inventory / backup / DNSBL / GeoIP; a manual scan updates the job
- 2FA policy save does not require TOTP when this account has no 2FA
- BT announce rejects a short hostname (`demo-server`); prefers FQDN (`hostname -f`) or a usable IP
- Apache “Global settings” works from any tab; Logs empty query says “no rows in this window”; `?tab=help` maps to About
- `crontab -l` is read-only; Files `/` normalizes to `.`; SFTP-only users are not tested with `scp`
- CDN apply rewrites loopback origin with bind IP; implicit `sshUsername=root` is not treated as SSH when a fleet/base URL is present
- doctor / readiness `--help` stay help; leftover Apache copy no longer claims the stock site is on public :80

## 1.0.38 — 2026-08-15

### Fixes

- `update --help` / `update help` print usage and do not run a version check
- `backup status` lastRun no longer treats every English note as a skip (`n1252` was empty, so `startsWith('')` matched all notes)
- `cmd leaf --help` prints that leaf’s usage (`email send`, `ssl issue`, `users delete`, `backup restore --target`)
- Self-update notes warn about a leftover `~/.npm-global` CLI (does not delete it)
- Read-only leftover probe (`ysk-server hosting leftovers` + readiness): Apache default site, missing nginx catch-all, failed vsftpd, Dovecot TLS to a missing cert. Overlay still does not rewrite those host files
- Firewall / fail2ban header chips use panel i18n (`active` / `installed`), not a server `activeLabel` that stays in the last request language
- Panel `Accept-Language` keeps ja/ko/fr/… (no longer forced to zh-HK)
- VPN “engine not installed” / “server not listening” alerts are translated (13 locales)
- Service exposure no longer treats UFW `inactive` as active (`/active/i` matched the substring); VPN cards pass whether the engine is installed
- BT Tracker “Torrent N” counts the library/share list; leftover tracker announces are a warning, not a fake row
- Global search does not flash “no results” before the query finishes
- Create-project version chips show the offline fallback immediately, then swap in discovery results
- BT Tracker add-torrent modal, extra-tracker tab, and library list restyled: no native file-picker chrome, sectioned add flow, tracker card with empty state
- BT library can seed files that already exist (no dead-end 「已有同名項目」); empty dest shows 下載中 not 檢查中; Start stays disabled until the dest conflict is resolved
- Project Git: optional repo URL + branch on create (no clone / no empty goLive), panel branch or tag field, confirm before first clone or remote change, Files `?path=` follows the query, quieter `pm2 delete` when no app, header warns when Node fell back to `/usr/bin/node`
- Page tabs no longer show a leftover vertical scrollbar (horizontal overflow uses the arrow buttons)
- Create / edit user language lists all 13 panel locales (not only zh-HK)
- Project Git control: live status (dirty / behind / shallow / detached), classified errors, pull blocked on Files edits, `.env` restored after sync, fetch / checkout / reset, commit log; CLI `projects git status|log|fetch|checkout|reset`
- Project Git auth: encrypted HTTPS token, per-project SSH deploy key, pinned `known_hosts` (no silent `StrictHostKeyChecking=no`); token never stored in the remote URL
- Project Git inbound hook: `POST /api/v1/hooks/git/:id` with HMAC or `X-YSK-Git-Hook`; enable/rotate/disable from the App tab; full URL + copy; other-branch pushes skipped; operator pastes the URL into GitHub/Gitea/GitLab (not Slack)
- Control-plane backup Preview lists the archive (`tar -tzf`); it no longer looks up a project row
- Backup “Test destination” uses the unsaved form (does not persist)
- CDN node probe classifies timeout / DNS / refused / TLS instead of only `fetch failed`
- Redis cluster peer bundle README is Redis (not Galera / MySQL)
- Dry-run cluster push notes no longer display as “system change is off”
- Remote DB hosts have Test connection (TCP); migrate inventory lists leftover `/home/ysk-server-<uuid>`; panel / CLI `migrate orphan-homes` deletes only with confirm + EXECUTE
- Cluster wizard can paste a `/agents` fleet session id (non-SSH path)
- Backup SFTP test uses the saved outbound identity (same as `backup all`); form can pick the identity; missing key/password is not shown as EXECUTE-off
- Remote SFTP push `mkdir -p`s the dest dir and copies the SQL sidecar next to the tar
- `db-cluster create --kind postgres-replica` infers `--engine postgres`; postgres probe runs as `postgres`
- CDN apply does not invent `root@publicIpv4`; loopback origin is rewritten or refused on a remote edge
- Login authorized_keys can target an existing Linux user with 0 projects; SSH key test treats nologin as PASS
- `software get postgresql` treats an active unit as installed when `postgres` is not on PATH

## 1.0.37 — 2026-08-15

### New features

- BT Tracker library: upload a `.torrent` (or magnet), pick a Files folder, download or seed with in-process **WebTorrent** (no extra client)
- Extra Trackers tab: operator-managed announce list used when downloading and seeding (empty by default; never a canned public list)
- Torrent tab redesigned as a progress library (not a hash admin table)

### Fixes

- Store merge no longer resurrects a project or cron row another process deleted
- `backup status` lastRun uses `ok` / `results` (a successful `projects backup` is not “0/0 failed”)
- `backup all` treats YSK_EXECUTE blocks as failures, not “all skipped / success”
- `tar -tzf` list-only restore preview is read-only (no EXECUTE)
- `backup restore --target` can extract into the project home or public files root
- Control-plane archives on `/backups` offer Preview only (not project 還原網站 / 完整還原)
- `notifications create|send|…` exits 2; only `list` exists (no invented Slack/webhook)
- `cmd --help` shows that command’s help, not the global page; CJK command names get an English-only hint
- Postgres provision notes redact `PASSWORD '…'`
- VNC password failure rolls back a newly created Linux user
- Global search falls back to the project list so a name like `hello` is found
- Readiness export is an authenticated attachment (`GET /api/v1/readiness/export`)
- WebDAV disable/reissue persist and surface a mismatch if the write did not stick
- VPN add-peer failures stay on the page (not silent)
- API key delete asks for confirm; SSH private-key modal X closes without treating the key as saved
- Root-shell confirm is translated (no English default on zh-HK)
- Notifications feed can search, filter, and hide rows (session only — still no outbound channel)
- MariaDB host-only databases have a Register CTA; Node recorded-but-missing has an install CTA
- Firewall rows do not claim 公網 live when UFW is off
- DNS mail-zone CTA creates the zone when an IPv4 is known
- Dashboard failed chips sort first and say 前往處理; Email/FTP pages link Dovecot/vsftpd failures
- `install.sh --upgrade` warns about a leftover `/root/.npm-global` CLI
- Missing mail LE files write Dovecot `ssl=no` instead of pointing at absent paths
- Project backup dumps a SQL sidecar when `.db.env` is present (home tar still excludes secrets)

## 1.0.36 — 2026-08-15

### Fixes

- CLI parses `--data-dir` / `--locale` (space or `=`) before the command; `YSK_DATA_DIR` works; root uses `/var/lib/ysk-server` when that store exists
- `--help` never runs list/export/schedule/setup/serve
- `security sessions revoke-others` needs `--user`; API keys need `--name` (default scope read)
- CLI language defaults to English (`--locale` / `YSK_LOCALE`); command names stay English
- `dig` / Redis GET·KEYS are read-only (no EXECUTE)
- Create-project modal is opaque; CDN tab is not `站點 {{n}}`; fail2ban stop copy is honest
- Readiness export toast uses a real string; file names cannot contain `/`
- `defense ban --execute` without `YSK_EXECUTE` does not write a fake panel ban; `fail2ban-client status` / `ufw status` are read-only
- UFW deny while inactive is not `ok` (rules would not hit the kernel); probe lists `user.rules` as configured, not live
- Protection 「活躍封禁」and the 封禁 tab count are enforced bans only (no suspect-count badge; no fail2ban+panel double row)
- CLI and panel no longer clobber each other’s `ysk.json` (lock + merge) — CLI-created projects stay listed
- Deploy prunes orphan `ysks_*` nginx vhosts so a vanished project cannot shadow a live `server_name`
- `hosting postgres-provision` uses `postgres` peer auth (unix socket), not `psql -h 127.0.0.1` as root
- Rust scaffold / deploy defaults to `./target/release/<crate>` — missing `./app` does not write a 203/EXEC unit
- vsftpd apply does not enable TLS without a certificate; FTP CLI create no longer prints `password_plain`
- MariaDB→MySQL switch initializes an empty datadir and rolls back when the target unit will not start
- `ysk-server db databases|users` lists live `SHOW DATABASES` / `mysql.user` (no passwords)
- CLI `--limit` / `--offset` slices large JSON (`software list`, `updates inventory`, `host metrics`, `rbac audit`)
- Email health 10/100 without a probe is labelled **not checked**; project 更多 tab no longer greys the header as busy
- Public files suggests `files.<host>`; uninstalled `/services` rows have one install CTA
- Firewall services tab warns when UFW is off; uninstalled vsftpd/MySQL rows are marked 未安裝
- MariaDB / MySQL pages show live `SHOW DATABASES` names so a running engine is not “0 databases”
- DNS zone list offers a create-zone action for email domains that have no zone
- `runtimes install` / `hosting runtime-install` need `--kind`; software uninstall-preview needs a target
- Same-id store merge no longer clobbers another process’s TOTP or password; /security does not treat a failed TOTP load as 「未設定」
- Passkey register is disabled when the page is not a usable WebAuthn context; step-up is disabled until a passkey exists
- `/security` leftover English (change-password / fail2ban) is translated in all 13 locales
- SSH test-connection keeps the result in the dialog and a top-right toast; Strict preview is no longer hardcoded English
- `?tab=ssh&ssh=system` opens 系統 sshd (URL rewritten); unknown SSH slugs no longer silently stay as outbound
- SSH 「異常」 badges show `lastVerifyNote`
- Store settings merge no longer re-enables WebDAV or drops `last_backup_run` when another process persist()s
- WebDAV PUT is an empty 201; `/webdav/../` is 400; `/share/<token>` serves the file (not the SPA)
- `users delete` / `projects delete` / `nginx delete` / `ssl issue --domain` / `email send` / `dns zone --delete` / `dns records add` are real CLI
- Unknown Host/SNI hits a catch-all `default_server` (`ssl_reject_handshake`) instead of another site
- VNC password fails closed without `vncpasswd` on the EXECUTE path (TigerVNC hint); no-EXECUTE still writes account meta; VPN failures toast
- Cron `%` error explains crontab newlines; merge comments do not pile up; `cron status`.lastInstall follows last install
- `dns health` does not treat systemd-resolved `127.0.0.53` as a product nameserver
- `projects backup` updates `backup status`.lastRun; tarball excludes `.env` / `.db.env` and notes no SQL dump
- Postfix apply sets `virtual_mailbox_domains` and keeps the apex out of `mydestination`; Dovecot is not pointed at missing LE files
- Public files can turn autoindex off; hostname is a link; root terminal asks before opening a PTY
- Nginx catch-all owns `:80`/`:443 default_server` (unknown SNI is not hello); other `default_server` flags and leftover `ysk-*` / old `public-files-*` vhosts are removed
- Apache PHP backend stays on `127.0.0.1:8080`; stock `000-default` is disabled so `php.*` is not “It works”
- Security 「允許清單」 tab is labelled 工具權限 / Agent tools (`?tab=allowlist` still works)

## 1.0.35 — 2026-08-15

### Fixes

- Role-policy editor asks before discarding unsaved capability edits; Save is disabled when clean
- Package quota chips use GiB labels; negative values are rejected
- Account security can change the sign-in password; Strict 2FA cannot lock the last unenrolled admin
- API keys stay named API (not 「介面」); default scope is read
- SSH public keys must be a real OpenSSH line; Strict apply stays off until PAM is ready
- VNC XFCE / viewer install banners list only their own packages
- journald vacuum copy is readable; Real IP CDN refresh needs a provider
- Host-browse iframe content is token-auth (not Bearer), so proxy pages render instead of “refused to connect”
- Bookmarks have a list drawer; no-sandbox / dangerous downloads need confirm
- VNC client / settings warn when noVNC or TigerVNC is missing

## 1.0.34 — 2026-08-15

### Fixes

- fail2ban stop uses the shared lifecycle bar with confirm; ignoreip rejects `999.999.999.999`
- Let's Encrypt certificates show **issued**, not uploaded
- System cron jobs can be created without a project; invalid cron expressions are rejected
- Updates current/latest versions follow the live probe; same-version rows no longer draw `X → X`
- Kernel apply confirm mentions reboot; jail descriptions follow the UI language
- Isolation form no longer pretends 512M limits are already applied; bash needs confirm
- Remote backup fields disable when remote push is off
- `?tab=self` / `?tab=disk` rewrite to the real tab
- fail2ban banner no longer prints `UFW = UFW =`

## 1.0.33 — 2026-08-14

### Fixes

- New-folder names cannot contain `/` or `\\` (UI + API `leafOnly`)
- `/services` cannot restart/stop missing units; start is not offered while running
- Cron copy no longer claims the cron daemon is missing when only the panel crontab is unsynced
- Updates page current version follows the live self-update probe; high-risk counts use the same inventory
- Email health probe stays on the health tab; relay host is required; hourly cap rejects negatives
- Recycle-bin header count refreshes after delete; folder rows open on row click
- journalctl is not machine-translated to 「系統日誌ctl」
- Toasts sit below page tabs; firewall/fail2ban banners no longer say 「fail2ban = fail2ban =」

## 1.0.32 — 2026-08-14

### Fixes

- Create-project / wizard runtime chips are real buttons; dialogs portal to `document.body` so a click no longer dismisses the modal
- Global search always matches panel pages locally (備份 / backup / mysql) even if the API is empty
- MariaDB page lists control-plane databases tagged `mysql` (exclusive engine pool); wizard tags the live engine
- Node probe no longer treats `v24.19.0` as major 19
- Dashboard no longer leaks `執行{{狀態}}`; PM2 is not 「顆粒物」; WireGuard peer placeholder is not 「電話」
- Feature portal lists every sidebar feature (no silent 16-card cut)
- Notification tab badge is the notification count only (apply-audit stays on its own chip)
- Firewall-off / undecided exposure no longer claims 「公網開放」
- Let's Encrypt certificates stay **issued**, not uploaded; Nginx SSL column follows cert/conf
- Redis RDB filename presets no longer include `appendonly.aof`
- Empty recycle bin cannot run empty-trash; public-files 「開啟網站」 is disabled until live
- MySQL / MariaDB pages have a real one-click install banner
- `?tab=shadowsocks` / `?tab=plans` / `?tab=perm` deep links work

## 1.0.31 — 2026-08-14

### Fixes

- Login no longer flashes the raw `product` key; language can be switched before sign-in
- Empty trash / permanent purge ask for confirmation
- Public files no longer default to `files.` or link to `http://files./`
- Search matches Chinese nav names; stale results are not used for Enter
- Dashboard UFW chip follows `ufw status` (not just the systemd unit)
- MySQL page on a MariaDB host no longer shows a MariaDB client version as MySQL
- Exposure strip defaults to private, not public
- PHP header pill uses the host version, not php.net latest
- Service console presets are per-engine (no more 3306/5432/6379 on every port field)
- Kernel/linux-image apply requires confirm
- Readiness export actually downloads
- Toast sits below the header
- Brand names stay English (WireGuard, InnoDB, RDB, Let's Encrypt, SSE, journalctl)

## 1.0.30 — 2026-08-14

### Improvements

- Product requires **Node.js 22+**. Official install upgrades Node 20 hosts to current LTS (**24.x**) instead of pinning older plugins
- WebTorrent stays on **3.x**; global pnpm is **latest** (11) once Node meets the floor

## 1.0.29 — 2026-08-14

### Fixes

- Node 20 hosts no longer get `EBADENGINE` for Node 22-only packages: pin WebTorrent to 2.8.5; drop unused `better-sqlite3` 13 (SQLite is sql.js)

## 1.0.28 — 2026-08-14

### Fixes

- Optional apt uses `--no-remove` so Ubuntu `mysql-client` cannot purge MariaDB
- SQL client follows the chosen engine (no MySQL client on a MariaDB host)
- Official one-liner: move leftover global `ysk-server` aside before `npm install -g` (ENOTEMPTY + `node-gyp-build: not found`). If npm still fails, overlay the running tree instead of exiting 1

## 1.0.27 — 2026-08-14

### Fixes

- Official one-liner verify no longer fails on Ubuntu PostgreSQL: `postgres` lives at `/usr/lib/postgresql/*/bin/postgres`, not on `PATH`

## 1.0.26 — 2026-08-14

### Fixes

- Official one-liner: do not use `--ignore-scripts` (that left `@simplewebauthn/server` empty; setup and `ysk-server --version` crashed)
- Stub `npx only-allow` so `ip-set` cannot abort npm, then extract packages fully
- Repair an empty `@simplewebauthn/server` from a 1.0.25 install
- Load the WebAuthn library only when a passkey call runs
- Replace pnpm 11 already on PATH (needs Node 22) with pnpm 9

## 1.0.25 — 2026-08-14

### Fixes

- Official `install.sh` one-liner: `npm install -g ysk-server` no longer dies on `ip-set` `only-allow` (skip lifecycle scripts, then rebuild native addons)
- Global pnpm pinned to 9.x so Node 20 hosts are not asked for Node 22

## 1.0.24 — 2026-08-14

### Improvements

- API / CLI / install / uninstall / VNC / users / security / files / user-manual: public VNC share, login body cap, share password header, last-admin lock, install password honesty (EN + 香港書面語)

### Fixes

- RequireCapability shows a no-access page (CI guard test aligned)

## 1.0.23 — 2026-08-14

### Improvements

- npm setup documents `--admin-password`; prefer `install.sh`
- setup docs use `--admin-user` and `/var/lib/ysk-server`

### Fixes

- Public VNC share sessions no longer require panel login
- Login JSON body is size-capped; bad JSON returns 400
- `uninstall.sh` refuses a non-HTTPS `YSK_INSTALL_RAW`
- Corrupt SMTP relay settings no longer 500 the dashboard
- Public torrent download is sandboxed to the data directory
- Re-running install no longer prints a password that was not applied
- First-login `mustChangePassword` has a change-password form
- Terminal POST accepts `settings.system` or `services.control`
- PHP-FPM lifecycle follows the installed matrix unit
- Password-protected BT shares unlock via `X-Share-Password` (no query leak)
- VNC share API returns `/vnc-share/:token`; guest Close does not send `/login`
- Auth redirect keeps the original query string
- Project Java / Kotlin / Bun filters, GET-by-id details, and tab aliases work
- SMTP relay form loads saved settings instead of `smtp.example.com`

### Security

- Confirm stop/restart on DB console and the services matrix (typed confirm for sshd / panel)
- Confirm before disabling UFW
- Cannot delete, suspend, or demote the signed-in user or the last admin

## 1.0.22 — 2026-08-14

### New features

- Every host service page has stop: vsftpd, Nginx, Apache, Postfix, Dovecot, OpenDKIM, PowerDNS, PHP-FPM, VPN servers, sshd, YSK Server
- Service matrix catalog includes Apache, PowerDNS, OpenDKIM, sshd, and VPN units
- VPN: `ysk-server vpn stop --engine … --execute` (panel + API)

## 1.0.21 — 2026-08-13

### Improvements

- One toast stack (top-right) for operation results; live jobs stream in the bottom-right dock (minimizable, multi-job)
- Runtime / Updates / deploy logs no longer sit in the page body

## 1.0.20 — 2026-08-13

### Improvements

- Do not flash English on 繁體中文: boot loads `search` + `updates`; shell waits for the full catalog
- Updates header buttons no longer all show 「處理中」during the first inventory fetch
- Apply toast never shows `npm notice` tarball listings (escape hatch: `install.sh --upgrade`)

## 1.0.19 — 2026-08-13

### Improvements

- English catalog no longer contains leaked Chinese email strings
- zh-HK leftover spoken Cantonese converted to Hong Kong written Chinese
- Filled remaining operator-facing UI strings in ja/ko/es/fr/pt/id/hi/bn/ar/ur

- CLI / API / user-manual: Nginx `server_name` fail-closed
- Chinese docs: spoken Cantonese → 香港書面語

### Fixes

- Managed Nginx apply returns `ok: false` on empty/invalid `serverName` (no uncaught throw; no `localhost` fallback). Restores CI `branch-floor80`.
- `GET /system/software/upgrades` is a read probe: `apt-cache policy` is not blocked by EXECUTE just because the package list includes `ufw`.

## 1.0.18 — 2026-08-13

### Improvements

- Filled leftover English leaves in ja/ko/es/fr/pt/id/hi/bn/ar/ur; product names stay English
- zh-HK glossary remains Hong Kong written Chinese

- CLI / API / install-update / user-manual: panel overlay apply, `install.sh --upgrade`, no `npm i -g`

### Fixes

- Nginx proxy render fails closed on empty/invalid `serverName` (CI `nginx-ssl.depth` green)

## 1.0.17 — 2026-08-13

### Improvements

- Mobile drawer: language / account / logout sit at the bottom as a compact dock (nav stays on top)

## 1.0.16 — 2026-08-13

### New features

- `install.sh --upgrade` overlays the panel only (no apt stack). Do not reinstall MariaDB over a live MySQL 8 `/var/lib/mysql`
- Full install skips MariaDB if the host already has MySQL (and the reverse)
- `--upgrade-stack` is the explicit “also refresh apt packages” flag
- `--upgrade` overlays first; `npm install -g --force` is best-effort (Hermes/n prefixes used to abort on EEXIST)
- Installer arrays are `declare -g` so `curl|bash --upgrade` no longer dies on `HARD_FAILURES: unbound variable`

### Fixes

- Self-update no longer runs `npm install -g` (that dumped `npm notice` tarball listings into the toast and often failed after the dest was already copied)
- Apply errors strip `npm notice` noise and keep the real failure
- If dest `version.js` already contains the target version, apply is treated as success and the unit is restarted
- Failed apply notes include `install.sh --upgrade` as the honest escape hatch

## 1.0.15 — 2026-08-13

### Improvements

- DataTable is one layout everywhere: desktop keeps a real table; ≤720px is a list of cards (title wraps, facts wrap) plus a ⋯ menu for row actions
- Files shares / browse / trash, Updates, CDN, Support, and Metrics process lists use the same primitive (no per-page table hacks)

## 1.0.14 — 2026-08-13

### Fixes

- SPA CSP allows `blob:` for `media-src` / `frame-src` so Files video/audio/PDF preview is not blocked

## 1.0.13 — 2026-08-13

### Improvements

- Mobile header is menu + search only (account/language/logout in the drawer)
- Files on narrow screens: space/view pickers, compact one-line rows, ⋯ overflow menu (no stacked action cards)

## 1.0.12 — 2026-08-13

### Fixes

- Panel no longer stays on boot i18n namespaces: full `translation.json` loads after first paint so pages stop showing raw keys (`readiness.*`, `systemd.*`, …)

## 1.0.11 — 2026-08-13

### New features

- 「套用面板更新」writes the official npm tarball onto the **running** install (`apps/server` or `ysk-server/`), then restarts `ysk-server.service`
- No longer depends on `npm install -g` (that path never updates from-source ExecStart)
- Overlay does not require `YSK_EXECUTE` (authenticated admin, own package files); default systemd unit now sets `Environment=YSK_EXECUTE=1` so other host applies work
- Apply 422 returns `blockMessage` / `message` as the real failure — never the npm-channel probe line
- `install.sh` overlays the running tree and patches EXECUTE onto existing units

## 1.0.10 — 2026-08-13

### Security

- A08-22–A08-29 after the 1.0.8 live audit deep-dive
- LLM outbound: hostname-only loopback; `GET /settings/llm` masks `apiKey` and requires `settings.system`
- Public Autoconfig/Autodiscover: domain/email allowlist + XML escape
- Nginx and Apache `server_name` / `ServerName` token allowlist
- Central GET inventory gate (`GET_ROUTE_CAP_RULES`) for email, projects, SSL, backups, DNS, CDN, logs, users, fleet, host-browse
- SSH identity and fleet list/history GETs require a matching read/control cap
- Fleet enroll `timingSafeEqual`; boot splash HTML-escapes errors

## 1.0.9 — 2026-08-13

### Security

- Live audit remediations (A08-1–A08-21): public health/readiness subset, TOTP enroll enforced, backup SSRF, fail-closed bash probes
- Host Browse `chromePath` allowlist; VNC IMDS blocked; public VNC share rate-limited
- OpenVPN hooks stripped again on client up; VPN `listenPort` coerced before shell use
- FTP jail under dataDir/project home; impersonate cannot target admin
- DB/Redis console GET requires write/control cap; WebDAV PROPFIND/PUT capped
- Zip-slip / mapped IMDS / IPv6 metadata aliases closed

## 1.0.8 — 2026-08-13

### New features

- Wave A: system fonts (no runtime CDN), boot i18n, mobile-friendly shell
- `projects create --create-dns --create-mail` matches panel checkboxes and API `createDnsZone` / `createMailDomain`
- Project FTP: CLI `projects ftp` / `ftp accounts create --project` matches `POST /api/v1/projects/:id/ftp`; panel `/ftp?project=`
- Email vacation / catch-all: CLI `email flags` matches panel aliases + `PATCH /email/domains/:id/flags`
- Mail queue: parsed sender/recipients table on `/email?tab=queue`; list is a read probe (flush still needs EXECUTE)
- Dashboard notification bar + CLI `ysk-server notifications` (`GET /api/v1/notifications`)
- Remote backup: `backup settings test` / `POST /api/v1/backups/remote/test` probes SFTP/S3/local (EXECUTE for live connect)
- Per-domain antispam: CLI `email policy` matches panel + `POST /email/domains/:id/policy`
- Panel-user 2FA: `requireUserTotp` + CLI `users totp` / `users totp-clear`
- Feature matrix sealed against shipped Waves A–C (no remaining P0 ✗)

## 1.0.7 — 2026-08-13

### New features

- CLI `files --if-exists` matches panel/API name-collision policy (default fail)
- CLI `updates hub` matches panel `/updates` `collectUpdateHub` entries
- Three-way inventory gate: `node scripts/cli-panel-parity.mjs --strict`

## 1.0.6 — 2026-08-13

### New features

- Desktop-style name conflict on drop, copy, move, and rename (skip / keep both / replace / merge folders / apply to all)

## 1.0.0 — 2026-08-12

### New features

- **First public free release** of YSK Server (panel + CLI)
- Install path aims for **ready-to-use**: root installs enable/start `ysk-server.service`, print bootstrap credentials, HTTPS panel URL
- Uninstall: `--all` removes product CLI/unit unless `--keep-product`
- New panel **Support** page (`/support`): Creator, donate (GitHub Sponsors + [Linktree](https://linktr.ee/yanshekki)), crypto handles (`yanshekki.eth` / `yanshekki.near` / `$yanshekki`), YSK Limited services (no prices), contact **email@ysk.hk**
- Product-oriented README; agent skill at `.grok/skills/ysk-server/SKILL.md`
- Global search redesigned (pages + resources, grouped UI)
- BT Tracker / public shares / WebTorrent self-host + tracker proxy (see prior commits)

### Internal & CI

- Gates green: Support page uses DataTable; chrome skip for embed/redirect/public panels; css:reuse utilities; docs bilingual fence-aware headings
- `probe:ssot` moved to soft CI job (known raw `command -v` debt outside software-probe) — hard `pnpm gates` no longer includes it

- Host mutations still require root + `YSK_EXECUTE=1` (honest ops)

## 2026-08-09

### Improvements

- Removed AI Tasks / Agents panel navigation (CLI retained)
- Unified professional About / 說明 tab layout with CLI hints
- Tier-1 locale glossary hardening (zh-HK)
- Locales: Tier-1 (zh-HK / zh-CN / en) + Tier-2 including **Japanese** and **Korean** (13 locales, full key parity)
- Tier-2 catalogs translated from English (`scripts/i18n-mt-from-en.py`) with UI glossary overrides
- RTL document direction for Arabic (`ar`) and Urdu (`ur`)

- Panel↔CLI parity matrices refreshed (EN+ZH); CLI help unit tests
- Feature docs: WebDAV, public shares, global webmail
- i18n + security docs updated for Tier-2 locales and Phase 7 review (EN+ZH)

### Security

- Phase 0: file sandbox boundary, WebDAV Basic user enforcement, constant-time token compares
- Phase 7: public-share passwords use salted `scrypt$salt$hash` (legacy SHA-256 still verified)
- Phase 7: rate-limit public share and WebDAV Basic auth failures (IP-scoped lockout)
- Phase 7: harden `pathAllowed` empty-root / bare-`/` edge cases

## Before 1.0.0

### New features

- **Host Browse audio**: optional PCM bridge (`audioBridge` / `YSK_HOST_BROWSE_AUDIO`) — HTML media `captureStream` → live WS s16le → panel Web Audio unlock
- **Host Browse tabs**: server-backed multi-tab REST + WS (`/tabs`, `tab_open|switch|close`); UI chips call real Playwright pages
- **Host Browse downloads / resume / safety**: download intercept drawer; lastSnapshot resume; safety level + block hosts + dangerous downloads
- **Host Browse isolation**: ephemeral `yskb_*` users + Chrome-as-user CDP when root+EXECUTE
- **Host Browse e2e**: `pnpm e2e:host-browse` (unit + docs surface gate)
- **Host Browse shell**: scroll fix, compact chrome UI, home/bookmarks/history, multi-tab UI, heartbeat reap, ephemeral Linux user lifecycle, danger navigate policy
- **Host Browse live**: quality presets (smooth/balanced/sharp), dynamic viewport + zoom, letterbox mouse map, screencast restart, structured live/nav errors + retries

- **Host Browse 100%**: dual engine — Proxy (form POST, rewrite, abort/history) + **Real browser** (playwright-core + system Chrome, screencast WS, mouse/keyboard); `YSK_HOST_BROWSE_*` env; docs updated
- **Host Browse panel**: one-click `chromium` install (Software tab + hub card); panel settings for engine/path/loopback/no-sandbox (DB overrides env)

- **Host Browse** (`/browse`): host-mediated proxy browser (internet + intranet modes), capability `network.browse`, server-side cookie jar, fixed Host-Browse UA, SSRF policies, sandboxed content frame; API `/api/v1/host-browse/*`
- **HostSoftwareProbe**: single class for presence / version / upgrade; MySQL vs MariaDB exclusive; service-console, db-engine, probeSoftware, stack, service-matrix, redis, FTPS, UFW/fail2ban, restic, PowerDNS, pm2; `pnpm probe:ssot` in gates
- **install redesign**: plan/bundle wizard (`recommended` / `full` / `minimal` / custom); SSOT `deploy/stack/{bundles,components}.json`; `stack-manifest.json`; non-interactive default **recommended** (not full)
- **uninstall.sh**: partial or full removal by bundle/component; `--keep-data` (default) vs `--purge-data`; product removal optional; install/uninstall logs under `/var/log/ysk-server/` or `~/.ysk/logs/`
- **stack core + CLI + API + Web**: `ysk-server-core` `hosting/stack/*`; `ysk-server stack plans|status|scan|expand|install|uninstall`; REST `/api/v1/system/stack/*`; Services page **Stack** tab wizard
- **software probe**: `binExists` expands PATH + absolute sbin/bin paths; mysql-client accepts `mysql`|`mariadb`, mariadb-server accepts `mariadbd`|`mysqld`

## 0.1.0 (in progress — honest status)

### New features

Production-oriented control plane with **real** Node/PHP listen paths, durable JSON store,
Web UI served from `serve`, and fail-closed host mutations (`YSK_EXECUTE`).

- Monorepo: `ysk-server-shared`, `ysk-server-core`, `ysk-server`, `ysk-server-web`
- Auth, Allowlist, Approval, Audit, RBAC hooks, Protection probes + scheduler
- Projects: disk homes, deploy Node/PHP (health), git deploy, env, backup, logs, quota, resources
- **Node deploy modes**: systemd → PM2 → pidfile (ecosystem always written; no fake PM2 success)
- Templates: `node-starter`, `static-site`, `wordpress-php` (+ optional WP download)
- Nginx managed conf + optional system reload; SSL PEM upload; Let’s Encrypt plan
- DB: MySQL / PostgreSQL / Redis provision or structured refuse (no fake success)
- Email: DKIM, DNS checklist, live-check, multi-DNSBL, warm-up, SMTP relay
- Cloudflare DNS apply (token); fail2ban jail.local; FTPS config
- Fleet agents + managed AI runtime probe/install templates
- CLI: setup, serve, projects (create/deploy/…), templates, hosting DB helpers, agents probe
- Docs: Spec, production-mvp, real-ops, npm-publish, CLI reference, API overview
- Release helper: `scripts/prepare-release.sh` / `pnpm prepare-release`
- Web FSD slices: projects, email, agents, dashboard, updates, system, security, files
- Coverage: gitSync local clone/pull, scheduler, probeTcp, pm2-apply, dns-zone, firewall refuse
- BIND zone files (`dataDir/dns/zones`) + UFW script writer (fail-closed apply)
- PowerDNS plan/load/install (`pdnsutil` + apt helper); certbot refuse without EXECUTE
- Email MTA: milter, master.cf snippet, KeyTable, install-mta.sh; fail-closed install
- PM2 `save` after successful start; AI/llm FSD; AiTaskService tests
- CLI: hosting dns-zone, powerdns-*, email-apply, firewall-apply
- Mailbox Maildir provision + virtual maps API/CLI/UI; FTPS fail-closed install
- Self-update `ok` flag; project setEnv/backup coverage in ops tests
- Runtime probe/install (Node/PHP multi-version); Dovecot passdb export; fetchTransport tests
- PHP deploy: FPM+nginx fastcgi production path vs php -S; SHA512-CRYPT mailbox hashes
- OSV inventory mock tests; renderNginxPhpFpm
- Roundcube webmail plan/apply; coverage for protection/operation-level/repos
- deployStatic nginx path; host executor blocks rm/crontab/pm2 without EXECUTE
- Repo tests (session/project); playbooks startPlaybookRun coverage
- e2e: static/DNS/PowerDNS/mailbox/webmail/firewall; cron setEnabled; live-checks DNS mocks
- Spec production readiness probe (`readiness` / doctor); public file server apply
- OS isolation via bash -c useradd/chown; re-provision API
- install.sh embeds Web UI + CLI wrapper; pack includes public/web
- Dashboard Spec readiness banner; more tool-executor / os-provision tests
- GitHub CI; Spec §5 email bootstrap; outbound-agent + deployPhp tests

### Improvements

- **L0–L2**: Shared locales, shell/UI, feature pages
- **L3**: Request locale (`tl` / Accept-Language / CLI); `errors.*` + `ops.*`; auth; EXECUTE blocked; `ApiError`
- **L4**: Core/server operator notes under `notes.*`; web blocked detection + i18n operator messages
- **L5**: Hard gates — `i18n:check-ui` + `i18n:check-api` in `pnpm gates`
- **L2.1**: Page guide bodies in `guides/data/{zh-HK,zh-CN,en}.json` (45); locale-aware `getPageGuide`; PATCH `/api/v1/auth/locale` + login applies `user.locale`
- **Polish**: `scripts/polish-i18n-followup.py` clears CJK from `notes` EN; regenerates zh-CN page guides from zh-HK

See [docs/i18n.md](./docs/i18n.md).

**Deferred (documented, not blocking Wave 2 close)**

- Fat `system-controller.ts` / residual `routes/misc.ts` further slice
- God pages (Protection, Logs, Cdn, …) feature-ui split
- DescriptionList vs InfoCard documentation-only overlap

### Internal & CI

Full-system coding review stack **R0–R7** (see [docs/architecture/code-review-wave2.md](./docs/architecture/code-review-wave2.md)).

**Architecture & contracts**

- `ysk-server-shared` domain DTO modules: metrics, network, system, databases, ftp, files, email-domain, fleet, software, ssl, updates, ai — web `features/*/api.ts` re-exports; core metrics/readiness/host overview align
- HTTP: `http-server.ts` reduced to ~120 LOC dispatcher; domain handlers under `apps/server/src/routes/*` (+ existing `controllers/*`)
- Inventory: `pnpm review:inventory`; feature single-entry map in `docs/architecture/feature-single-entry.md`

**Product IA / honesty**

- Defense single entry: `/protection`; tools at `/protection/firewall` and `/protection/fail2ban`; legacy paths redirect (query preserved)
- Removed dual Dashboard/Services/Readiness fail2ban+firewall CTAs; deleted deprecated `DbServicePage`
- CDN fleet: real `enqueue` of `cdn.edge.apply` / `cdn.edge.purge`; agent CLI handler `runCdnFleetPayload`; UI fleet session field; **queued ≠ applied** (never fake applied)
- Ops honesty: remaining `sendJson(ok?200:422)` CDN/DNS paths → `sendOpsResult`

**UI kit & CSS**

- PageGuide「說明」tab gate: `pnpm about-tab:check` (in `pnpm gates`)
- Removed dead UI: `ExecutionResultPanel`, `KeyValueList`, `ResourceTable`, `CapabilityBanner`, `SettingField` (+ related CSS)
- CSS: monorepo `styles/components/*.css` modules (barrel `components/index.css`); `components.css` is re-export shim
- Inline style policy: layout/spacing via utilities; meters use `--meter-pct` CSS variables only

**CI hard gates (root `pnpm gates`)**

```text
honesty:lint → primitives:check → chrome:check → about-tab:check → css:reuse
→ i18n:check-keys → i18n:check-ui → i18n:check-api
```

Then typecheck / build / test / e2e as before.

- Roundcube SSO polish; full agent vendor installers
- ≥90% coverage target (Spec §2.4); public npm packages published

- Phase 1 scaffold: monorepo, i18n, allowlist, LLM gateway, install.sh
- Phase 2 contracts expanded into real-ops vertical (see `docs/deploy/real-ops.md`)
