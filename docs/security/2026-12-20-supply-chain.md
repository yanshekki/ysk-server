# Supply-chain review — 2026-12-20

> Language: English | [中文](./2026-12-20-supply-chain-ZH.md)

Review for YSK Server **1.4.2**. `pnpm audit` after the lockfile update reports **one** remaining advisory (`ip`). New this week: `ws` High DoS patches through **8.23.4**, SnappyMail **3.3.3** (3.3.1 XSS/SSRF), and a `semver` moderate ReDoS (patched by override **7.8.6**). Dependabot alert #1 is still the same `ip` issue. Open PR: Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42) (Install matrix smoke red on the `@simplewebauthn/server@14.1.0` repair pin); this cut supersedes it.

## Scope

Published packages `ysk-server`, `ysk-server-shared`, and `ysk-server-core`, the private panel `apps/web`, the pnpm 9.15.9 lockfile (`lockfileVersion` 9.0), GitHub Actions, and `install.sh` plus the installer libraries it fetches (`install/lib/*.sh`: NodeSource, rustup, Bun, and the Kotlin compiler zip).

## Method

`pnpm audit` (415 dependencies: 1 high, 0 critical, 0 moderate, 0 low after the overrides), `pnpm outdated -r`, `npm view` for direct dependencies and installer pins, lockfile inspection, GitHub Actions tag commits, a read of `bittorrent-tracker@11.2.3` `lib/server/parse-udp.js`, listing the SnappyMail **3.3.3** application tarball, and a HEAD of `roundcubemail-1.7.7-complete.tar.gz`. Native addons in this tree: `node-pty@1.1.0` (prebuilds; `install.sh` runs `npm rebuild node-pty`), `ws` optional peers `bufferutil@4.1.0` and `utf-8-validate@6.0.6` via `node-gyp-build@4.8.4`, and WebTorrent's `node-datachannel@0.32.3` (pulls deprecated `prebuild-install@7.1.3`). `fetch-blob` pulls deprecated `node-domexception@1.0.0`. Neither deprecation is an audit finding. `sql.js` is asm/WASM, not a Node native addon. The store still loads `sql.js/dist/sql-asm.js` (present in 1.17.0). No package name in the tree is a known typosquat of a direct dependency.

GitHub secret scanning and push protection are enabled. Dependabot security updates are enabled. Code scanning has no analysis configured. Discussions are enabled.

Open Dependabot PR: [#42](https://github.com/yanshekki/ysk-server/pull/42) (left open 2026-12-14 for this weekly; smoke red). No open issues.

## Results

### Fixed

| Component | Severity | Advisory | Status |
|-----------|----------|----------|--------|
| ws | High | GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr (8.23.2); GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525 (8.23.4) | **8.23.4**. Direct dep `^8.23.4`. Override `ws@<8.23.4` → 8.23.4. 8.23.2: unbounded pong memory exhaustion and an uncaught-exception DoS. 8.23.4: permessage-deflate keeps inflating after the payload limit, and quadratic processing of many tiny buffered chunks (easier over TLS). Tree unifies on 8.23.4 (happy-dom / bittorrent-tracker / webtorrent). |
| SnappyMail default | High (upstream) | 3.3.1, 2026-12-09: GHSA-63mh-fhjg-6288, GHSA-pj4h-72xq-c8wq, GHSA-c7cr-pr8h-mpp5, GHSA-m3v9-gh63-3jc8 | **3.3.3**. New webmail installs move off **3.2.1**. 3.3.1 notes: XSS in mail addresses, SSRF in plain-to-HTML, ProxyExternal SSRF guard A-records only, shared IMAP-account settings. 3.3.2 turns `block_private_ips` and `verify_peer` on by default. 3.3.3 is the current 3.3.x (undefined `$sCID`, plain-text links, CSP `worker-src`). `snappymail-3.3.3.tar.gz` exists (HTTP 200, 7 126 157 bytes). Layout is still flat `index.php` + `_include.php` + `snappymail/` (installer branch 3). Domain JSON still has `shortLogin` (default `false`). `integrity.php` requires PHP ≥ 8.2 (product default). A tree already on disk is not rewritten until webmail is installed again. |
| semver override | Moderate | GHSA-rfgr-cjwv-66j6 (CVE-2026-137201) | **7.8.6**. Override lifts `>=7 <7.8.6` to 7.8.6. Runtime via WebTorrent / bittorrent-tracker → `@thaunknown/simple-peer` → `webrtc-polyfill` → `node-datachannel@0.32.3` → deprecated `prebuild-install@7.1.3` → `node-abi` → `semver@7.8.5`. ReDoS in range parsing (`v` / `=` runs). Product does not parse untrusted semver ranges; the override still clears `pnpm audit`. Latest 7.x is 7.8.6. |
| SimpleWebAuthn / playwright / yaml | — | maintenance + install pin | `@simplewebauthn/server` **14.2.1** (14.2.0: ES384 default, `expectedTopOrigin` on registration, stricter attestation; 14.2.1: P-521 attestation certs), `@simplewebauthn/browser` **14.2.0**. `install.sh` repair pin **14.2.1** (was 14.1.0; that mismatch failed Install matrix smoke on #42). `playwright-core` **1.66.1**, `yaml` **2.9.1**. |
| Vite / i18next / tsx | — | maintenance | Vite **8.4.4** (dev-server RCE GHSA-p4f5-76q4-ffq7 was already fixed in 8.3.7; 8.4.x is not affected), i18next **27.2.15**, `react-i18next` **18.0.4**, `react-router-dom` **7.18.8**, `@types/react` **19.3.4**, tsx **4.23.16**. |
| Prior remediations | — | still hold | Roundcube **1.7.7**, sql.js **1.17.0**, happy-dom **21.0.4**, nanoid / brace-expansion / esbuild / `source-map-js` / `ip-address` / `cross-spawn` overrides, Vite 8 / Vitest 5 / SimpleWebAuthn 14 / TypeScript **7.0.2**. |

### Unfixed

| Component | Severity | Advisory | Status |
|-----------|----------|----------|--------|
| ip 2.0.1 | High | GHSA-2p57-rm9w-gvfp | **Unfixed upstream.** Latest is still 2.0.1 (published 2024-02-19). No `2.0.2`. Dependabot alert #1. Runtime via `bittorrent-tracker@11.2.3` (latest; still `ip@^2.0.1`) from core and panel WebTorrent **3.0.21**. |
| NodeSource setup | — | `curl \| bash` of `setup_24.x` | **Accepted.** `install/lib/stack-ops.sh` pipes `https://deb.nodesource.com/setup_24.x`. The script is unpinned. Replacing it would change how Node 24 is installed on Ubuntu. |
| rustup / Bun | — | `curl \| bash` | **Accepted.** Optional stack components only: `https://sh.rustup.rs` and `https://bun.sh/install`. Not on the default install path. |
| Asset checksums | — | optional unless `YSK_INSTALL_REQUIRE_CHECKSUMS=1` | **Mitigated, not mandatory.** When `install/checksums.sha256` is reachable it is verified. A missing file still warns and continues. |
| pnpm 10 / 11 / 12 | — | major package-manager upgrades | **Deferred.** Latest 9.x is **9.15.9**. pnpm 12.30.1 would rewrite the lockfile and the `packageManager` pin. Needs user consent. |
| npm CLI 12 | — | major | **Deferred.** Release workflow stays **npm@11.21.3** (latest 11.x). npm 12.2.3 is not used. Publish stays Trusted Publisher OIDC. No npm token. Needs user consent. |
| pm2 7 | — | major | **Deferred.** Installer pins **6.0.14** (latest 6.x). Latest overall is 7.1.4. Needs user consent. |

`ip` exposure, re-checked on `bittorrent-tracker@11.2.3`: `lib/server/parse-udp.js` still calls `ip.toString()` once, to turn the optional 32-bit address in a UDP announce into a dotted string. It does not call `isPublic`, `isPrivate`, or `isLoopback`. Those classifiers are what GHSA-2p57-rm9w-gvfp gets wrong. Peer addresses here are tracker swarm data, not a guard before an outbound request. Panel DDNS uses `isPublicIpv4` / `isPublicIpv6` in `packages/core` (own code, not the `ip` package). No override was applied: there is no patched `ip@2.0.2`, and an unreviewed fork would be a new supply-chain dependency. Revisit when `bittorrent-tracker` drops `ip`.

## Deferred upgrades

| Package | Latest seen | Why it stays |
|---------|-------------|--------------|
| pnpm | 12.30.1 | Breaking major. Latest 9.x is **9.15.9**. Needs user consent. |
| npm CLI | 12.2.3 | Major. Release workflow stays **11.21.3**. Needs user consent. |
| pm2 | 7.1.4 | Installer pins **6.0.14** so a fresh host does not take an untested major. Needs user consent. |
| TypeScript | 7.1.2 | Minor on the TS 7 line. Tree stays **7.0.2**. TS minors can tighten checking; not this patch. |
| cross-spawn | 8.0.0 | Major. The tree resolves **7.1.2** via override. |
| nanoid | 6.0.2 | Major. The tree resolves **3.3.20**. Overrides still lift vulnerable 3.x / 4.x / 5.x ranges to 3.3.20 / 5.1.16. 5.1.16 is the latest 5.x. |
| sql.js loader | wasm-inline | 1.17.0 still ships `sql-asm.js` and still deprecates asm.js. Native SQLite math is on; legacy functions stay enabled by default. The store keeps `sql-asm.js`. Switching loaders is a runtime change, not this patch. |
| Kotlin compiler zip | 2.5.0 | Optional stack install pins **2.1.0**, fallback **2.0.21**. Latest stable is 2.5.0. Not a default `install.sh` fetch. No reviewed security patch required a new compiler line. |

Direct dependencies checked and already current after this cut: happy-dom **21.0.4**, WebTorrent **3.0.21**, `bittorrent-tracker` **11.2.3**, `node-pty` **1.1.0**, `node-gyp-build@4.8.4`, React **19.3.1**, tsx **4.23.16**, TypeScript **7.0.2**, `@simplewebauthn/server` **14.2.1**, `@simplewebauthn/browser` **14.2.0**, `react-router-dom` **7.18.8**, `ws` **8.23.4**, `@types/node` **26.6.12**, `@types/react` **19.3.4**, sql.js **1.17.0**, react-i18next **18.0.4**, `@testing-library/jest-dom` **8.0.0**, Vitest **5.1.2**, Vite **8.4.4**, `playwright-core` **1.66.1**, `yaml` **2.9.1**, `maxmind` **5.1.1**. Resolved esbuild is **0.28.2**. The override still lifts `esbuild@<=0.24.2` to **0.25.12** (0.25.x security floor). `bufferutil@4.2.0` exists; the tree keeps the optional **4.1.0** peer (no advisory). `utf-8-validate@6.1.0` exists; the tree keeps the optional **6.0.6** peer (no advisory). `pnpm outdated -r` after the lockfile update lists only TypeScript **7.1.2**.

## Installer and Actions

`install.sh` fetches installer libraries over HTTPS from `raw.githubusercontent.com` (default branch `main`; `YSK_INSTALL_RAW` can pin a commit) and, when present, checks `install/checksums.sha256`. Fallback package download is `https://registry.npmjs.org/ysk-server/-/ysk-server-<version>.tgz`. Global pins: `pnpm@9.15.9`, `node-gyp-build@4.8.4`, `pm2@6.0.14`, repair `@simplewebauthn/server@14.2.1`.

Fetched `install/lib/stack-ops.sh` still pipes NodeSource `setup_24.x`, rustup, and Bun, and downloads a Kotlin compiler zip. Those pipes are the remaining installer trust boundary. Checksums cover the library files, not the third-party scripts those libraries curl.

Actions stay SHA-pinned to the current release commits, not the moving tags. No newer release of these three this week.

| Action | Pin | Release |
|--------|-----|---------|
| actions/checkout | `3d3c42e5aac5ba805825da76410c181273ba90b1` | v7.0.1 (2026-07-17) |
| actions/setup-node | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` | v7.2.0 (2026-12-02) |
| pnpm/action-setup | `73e46992e05b19abd31f2f3c20e0e7370d762115` | v6.1.1 (2026-11-03) |

Release workflow npm CLI is **11.21.3**. The npm 11 warning `bin[ysk-server] ... invalid and removed` is a false alarm and is ignored.

## Re-check

```bash
pnpm audit
```

Expected: one high advisory, `ip` ≤2.0.1, GHSA-2p57-rm9w-gvfp. No critical. No moderate.
