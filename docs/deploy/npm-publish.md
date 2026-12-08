# npm publish

> Language: English | [中文](./npm-publish-ZH.md)

## Public packages (npmjs.com)

All three packages ship in **lockstep** at version **`1.3.0`** as unscoped public packages (no npm org required):

| Package | Version | Role | Registry URL |
|---------|---------|------|--------------|
| **`ysk-server`** | `1.3.0` | Product CLI + HTTP/WS/SSE server + embedded React 19 panel (`public/web`) | https://www.npmjs.com/package/ysk-server |
| **`ysk-server-shared`** | `1.3.0` | Shared DTOs, RBAC route tables, `dedupeOpsNotes()`, 13 locales (`12,970` keys) | https://www.npmjs.com/package/ysk-server-shared |
| **`ysk-server-core`** | `1.3.0` | Domain services, `node:sqlite` / `JsonStore`, security & hosting engine | https://www.npmjs.com/package/ysk-server-core |

Install globally on a host:

```bash
npm install -g ysk-server@1.3.0
```

> Note: Scoped package names such as `@ysk-server/core` are **not** used on npmjs.com. All published packages use unscoped names (`ysk-server-shared`, `ysk-server-core`, `ysk-server`).

## GitHub Actions OIDC Trusted Publishing (primary)

Pushing a version tag matching `v*.*.*` (for example `v1.3.0`) — or triggering `workflow_dispatch` on that tag — runs [`.github/workflows/release.yml`](../../.github/workflows/release.yml) and [`scripts/ci-trusted-publish.sh`](../../scripts/ci-trusted-publish.sh):

- **Zero long-lived tokens:** Uses npm **Trusted Publishing** over GitHub Actions OIDC (`permissions: id-token: write` and `contents: read`). Neither `NPM_TOKEN` nor `NODE_AUTH_TOKEN` is required or accepted.
- **Pinned toolchain:** Runs on **Node.js 24** and installs **`npm@11.21.3`** (`npm >= 11.5.1` required for OIDC provenance; npm 12 deferred). `actions/setup-node` omits `registry-url` so no `_authToken` line is injected, and `ci-trusted-publish.sh` explicitly unsets `NPM_TOKEN` / `NODE_AUTH_TOKEN` and strips any `_authToken` entries from `~/.npmrc` and `.npmrc`.
- **Lockstep verification & provenance:** Asserts that `packages/shared`, `packages/core`, `apps/server`, and the git tag `v1.3.0` all match, embeds `apps/web/dist` into `apps/server/public/web`, and publishes in strict dependency order with `--provenance`:
  1. `ysk-server-shared` (`npm publish --provenance --access public`)
  2. `ysk-server-core` (temporarily rewrites `workspace:*` to the concrete version, publishes with `--provenance --access public`, then restores `package.json`)
  3. `ysk-server` (stages `dist`, `public`, `README.md`, bundled `node_modules/ysk-server-shared` + `node_modules/ysk-server-core`, flattens `ysk-server-core` runtime dependencies via `scripts/lib/product-dependencies.mjs`, and runs `npm publish --provenance --access public`)
- **Idempotent re-runs:** Any package whose exact version already exists on npmjs.com is skipped cleanly.

Trusted Publisher configuration on npmjs.com (configured once on each of the three packages): provider **GitHub Actions**, owner `yanshekki`, repository `ysk-server`, workflow filename `release.yml`.

## Manual publish & dry-run pack

For local dry-run tarball inspection or manual interactive release from an authenticated maintainer workstation, [`scripts/publish-ysk-server-npm.sh`](../../scripts/publish-ysk-server-npm.sh) remains available and builds the exact same staged product tarball:

```bash
# Dry-run build + staged tarball verification (no registry upload)
bash scripts/publish-ysk-server-npm.sh

# Interactive authenticated publish (shared → core → ysk-server)
bash scripts/publish-ysk-server-npm.sh --publish
```

## Pre-release checklist

1. Bump `version` in `packages/shared/package.json`, `packages/core/package.json`, and `apps/server/package.json` to the exact same version (e.g. `1.3.0`).
2. Run `pnpm build && pnpm test:runtime-deps && pnpm typecheck && pnpm test && pnpm gates && pnpm docs:bilingual`.
3. Push the annotated tag (`git tag v1.3.0 && git push origin main --tags`) and verify provenance on npmjs.com with `npm view ysk-server version`, `npm view ysk-server-shared version`, and `npm view ysk-server-core version`.
