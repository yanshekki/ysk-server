# Supply-chain review — 2026-12-27

> Language: English | [中文](./2026-12-27-supply-chain-ZH.md)

Review for YSK Server **1.5.1**. `pnpm audit` after the lockfile update reports **one** remaining advisory (`ip`). New this week: i18next **27.2.17** (27.2.16 nested interpolation via `$t()` options; 27.2.17 quadratic unclosed placeholders), Vite **8.4.6**, `@vitejs/plugin-react` **6.4.0**, and `react-i18next` **18.0.5**. Dependabot alert #1 is still the same `ip` issue. Open PR: [#47](https://github.com/yanshekki/ysk-server/pull/47) (display-name; left open, not this cut).

## Scope

Published packages `ysk-server`, `ysk-server-shared`, and `ysk-server-core`, the private panel `apps/web`, the pnpm 9.15.9 lockfile (`lockfileVersion` 9.0), GitHub Actions, and `install.sh` plus the installer libraries it fetches (`install/lib/*.sh`: NodeSource, rustup, Bun, and the Kotlin compiler zip).

## Method

`pnpm audit` (415 dependencies: 1 high, 0 critical, 0 moderate, 0 low after the overrides), `pnpm outdated -r`, `npm view` for direct dependencies and installer pins, lockfile inspection, GitHub Actions tag commits, a read of `bittorrent-tracker@11.2.3` `lib/server/parse-udp.js`, listing the SnappyMail **3.3.3** application tarball, and a HEAD of `roundcubemail-1.7.7-complete.tar.gz`. Native addons in this tree: `node-pty@1.1.0` (prebuilds; `install.sh` runs `npm rebuild node-pty`), `ws` optional peers `bufferutil@4.1.0` and `utf-8-validate@6.0.6` via `node-gyp-build@4.8.4`, and WebTorrent's `node-datachannel@0.32.3` (pulls deprecated `prebuild-install@7.1.3`). `fetch-blob` pulls deprecated `node-domexception@1.0.0`. Neither deprecation is an audit finding. `sql.js` is asm/WASM, not a Node native addon. The store still loads `sql.js/dist/sql-asm.js` (present in 1.17.0). No package name in the tree is a known typosquat of a direct dependency.

GitHub secret scanning and push protection are enabled. Dependabot security updates are enabled. Code scanning has no analysis configured. Discussions are enabled.

Open PR: [#47](https://github.com/yanshekki/ysk-server/pull/47) (display-name; not merged). No open issues. No open Dependabot version PRs.

## Results

### Fixed

| Component | Severity | Advisory | Status |
|-----------|----------|----------|--------|
| i18next | High (upstream notes) | GHSA-5xg9-f724-hv46 (27.2.16); GHSA-w4q2-6pcp-m7vr (27.2.17) | **27.2.17**. Direct dep `^27.2.17`. 27.2.16: a value in `$t()` `defaultValue` (including plural forms) or `joinArrays` no longer injects a placeholder or nesting into the nested `t()` (reproduced back to 21.10.0). 27.2.17: a long value with many unclosed placeholders no longer blocks `t()` on unescaped inserts (`{{- name}}`) or nesting keys (`$t({{name}})`); the placeholder search was quadratic (about 0.8–2 s for 64 000 characters). GitHub Advisory Database pages for those GHSA ids were not public at review time; source is the i18next 27.2.16 / 27.2.17 release notes. Stay on 27.x. |
| Vite / plugin-react / react-i18next | — | maintenance | Vite **8.4.6** (8.4.4→8.4.6 bugfix; 8.4.x already includes the 8.3.7 dev-server RCE GHSA-p4f5-76q4-ffq7). `@vitejs/plugin-react` **6.4.0** (opt-in React compiler SSR transform; wider `oxc-transform-react` peer range). `react-i18next` **18.0.5** (18.x patch published with i18next 27.2.17). Stay on Vite 8 / plugin-react 6 / react-i18next 18. |
| Prior remediations | — | still hold | SnappyMail **3.3.3**, Roundcube **1.7.7**, `ws` **8.23.4**, `semver` **7.8.6**, sql.js **1.17.0**, happy-dom **21.0.4**, nanoid / brace-expansion / esbuild / `source-map-js` / `ip-address` / `cross-spawn` overrides, Vite 8 / Vitest 5 / SimpleWebAuthn 14 / TypeScript **7.1.2**. |

### Unfixed

| Component | Severity | Advisory | Status |
|-----------|----------|----------|--------|
| ip 2.0.1 | High | GHSA-2p57-rm9w-gvfp | **Unfixed upstream.** Latest is still 2.0.1 (published 2024-02-19). No `2.0.2` on the `ip` package. Patched versions in the advisory: none. Dependabot alert #1. Runtime via `bittorrent-tracker@11.2.3` (latest; still `ip@^2.0.1`) from core and panel WebTorrent **3.0.21**. Commercial NES and third-party forks exist; not used. |
| NodeSource setup | — | `curl \| bash` of `setup_24.x` | **Accepted.** `install/lib/stack-ops.sh` pipes `https://deb.nodesource.com/setup_24.x`. The script is unpinned. Replacing it would change how Node 24 is installed on Ubuntu. |
| rustup / Bun | — | `curl \| bash` | **Accepted.** Optional stack components only: `https://sh.rustup.rs` and `https://bun.sh/install`. Not on the default install path. |
| Asset checksums | — | optional unless `YSK_INSTALL_REQUIRE_CHECKSUMS=1` | **Mitigated, not mandatory.** When `install/checksums.sha256` is reachable it is verified. A missing file still warns and continues. |
| pnpm 10 / 11 / 12 | — | major package-manager upgrades | **Deferred.** Latest 9.x is **9.15.9**. pnpm 12.31.0 would rewrite the lockfile and the `packageManager` pin. Needs user consent. |
| npm CLI 12 | — | major | **Deferred.** Release workflow stays **npm@11.21.3** (latest 11.x). npm 12.2.3 is not used. Publish stays Trusted Publisher OIDC. No npm token. Needs user consent. |
| pm2 7 | — | major | **Deferred.** Installer pins **6.0.14** (latest 6.x). Latest overall is 7.1.4. Needs user consent. |

`ip` exposure, re-checked on `bittorrent-tracker@11.2.3`: `lib/server/parse-udp.js` still calls `ip.toString()` once, to turn the optional 32-bit address in a UDP announce into a dotted string. It does not call `isPublic`, `isPrivate`, or `isLoopback`. Those classifiers are what GHSA-2p57-rm9w-gvfp gets wrong. Peer addresses here are tracker swarm data, not a guard before an outbound request. Panel DDNS uses `isPublicIpv4` / `isPublicIpv6` in `packages/core` (own code, not the `ip` package). No override was applied: there is no patched `ip@2.0.2` on the original package, and an unreviewed fork (`@keep-lts/ip`, `@bybrave/ip2`, HeroDevs NES) would be a new supply-chain dependency. Revisit when `bittorrent-tracker` drops `ip`.

## Deferred upgrades

| Package | Latest seen | Why it stays |
|---------|-------------|--------------|
| pnpm | 12.31.0 | Breaking major. Latest 9.x is **9.15.9**. Needs user consent. |
| npm CLI | 12.2.3 | Major. Release workflow stays **11.21.3**. Needs user consent. |
| pm2 | 7.1.4 | Installer pins **6.0.14** so a fresh host does not take an untested major. Needs user consent. |
| cross-spawn | 8.0.0 | Major. The tree resolves **7.1.2** via override. |
| nanoid | 6.0.2 | Major. The tree resolves **3.3.20**. Overrides still lift vulnerable 3.x / 4.x / 5.x ranges to 3.3.20 / 5.1.16. 5.1.16 is the latest 5.x. |
| sql.js loader | wasm-inline | 1.17.0 still ships `sql-asm.js` and still deprecates asm.js. Native SQLite math is on; legacy functions stay enabled by default. The store keeps `sql-asm.js`. Switching loaders is a runtime change, not this patch. |
| Kotlin compiler zip | 2.5.0 | Optional stack install pins **2.1.0**, fallback **2.0.21**. Latest stable is 2.5.0. Not a default `install.sh` fetch. No reviewed security patch required a new compiler line. |
| bufferutil / utf-8-validate | 4.3.0 / 6.2.0 | Optional `ws` native peers. The tree keeps **4.1.0** / **6.0.6** (no advisory). |

Direct dependencies checked and already current after this cut: happy-dom **21.0.4**, WebTorrent **3.0.21**, `bittorrent-tracker` **11.2.3**, `node-pty` **1.1.0**, `node-gyp-build@4.8.4`, React **19.3.1**, tsx **4.23.16**, TypeScript **7.1.2**, `@simplewebauthn/server` **14.2.1**, `@simplewebauthn/browser` **14.2.0**, `react-router-dom` **7.18.8**, `ws` **8.23.4**, `@types/node` **26.6.12**, `@types/react` **19.3.4**, sql.js **1.17.0**, i18next **27.2.17**, react-i18next **18.0.5**, `@testing-library/jest-dom` **8.0.0**, Vitest **5.1.2**, Vite **8.4.6**, `@vitejs/plugin-react` **6.4.0**, `playwright-core` **1.66.1**, `yaml` **2.9.1**, `maxmind` **5.1.1**. Resolved esbuild is **0.28.2**. The override still lifts `esbuild@<=0.24.2` to **0.25.12** (0.25.x security floor). `ip-address@10.7.8` exists; the override floor stays **10.7.7** (security pin; 10.7.8 is not an advisory against 10.7.7). `pnpm outdated -r` after the lockfile update lists nothing.

## Installer and Actions

`install.sh` fetches installer libraries over HTTPS from `raw.githubusercontent.com` (default branch `main`; `YSK_INSTALL_RAW` can pin a commit) and, when present, checks `install/checksums.sha256`. Fallback package download is `https://registry.npmjs.org/ysk-server/-/ysk-server-<version>.tgz`. Global pins: `pnpm@9.15.9`, `node-gyp-build@4.8.4`, `pm2@6.0.14`, repair `@simplewebauthn/server@14.2.1`. Unchanged this week.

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
