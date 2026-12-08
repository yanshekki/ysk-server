# Secondary development guide

> Language: English | [中文](./secondary-dev-ZH.md)

## Layer boundaries

```
packages/shared  → ErrorCodes, CapabilityId, route-capabilities, DTOs, dedupeOpsNotes, 13 locales
packages/core    → domain service / apply / JsonStore (reloadIfStale) / HostExecutor
apps/server      → thin HTTP/SSE + 59 CLI handlers: RBAC → validate → service → sendOpsResult
apps/web         → React 19 + TS 7 + Vite 8: shared DTOs + Design System 2.0 (never import core)
```

Work inside the repository root (`apps/*`, `packages/*`) and validate every change with `pnpm build && pnpm typecheck && pnpm test && pnpm gates`.

## New HTTP & CLI feature checklist

1. **Capabilities & RBAC:** Register `CapabilityId` in `packages/shared/src/capabilities.ts` and add **both** `GET_ROUTE_CAP_RULES` and `MUTATING_ROUTE_CAP_RULES` entries in `packages/shared/src/route-capabilities.ts` (place specific rules like `users.impersonate` ahead of broad prefixes like `users.manage`).
2. **DTOs & i18n:** Define shared DTOs in `packages/shared/src/` and add translation keys across all 13 locales (`pnpm i18n:check-keys` + `pnpm i18n:check-placeholders`).
3. **Core domain service:** Implement real host/store work in `packages/core/src/` with honest `draft` / `written` / `applied` / `blocked` / `failed` statuses (`honestyFromFlags`) and `yskenc:v1:` encryption for any stored secrets.
4. **HTTP route & CLI parity:** Wire the modular route under `apps/server/src/routes/<domain>.ts` and matching CLI subcommand under `apps/server/src/cli/cmd-*.ts` so `node scripts/cli-panel-parity.mjs --strict` stays at `0` open gaps.

```ts
import { requireUserCap } from '../http/handler.js';
import { readJsonBody, requireString } from '../http/validate.js';
import { sendOpsResult } from '../http/util.js';

const user = requireUserCap(ctx, req, 'projects.write');
const body = await readJsonBody(req);
const name = requireString(body, 'name', { min: 1, max: 80 });
sendOpsResult(res, await ctx.projectOps.someApply({ name, actor: user.username }));
```

## Security guardrails

- **Host execution:** Respect `YSK_EXECUTE=1` + root/tenant privilege boundaries; never pass secrets via shell `argv` (use `env` or `0600` spool files) and never interpolate `JSON.stringify` inside double-quoted `bash -c`.
- **Symlink & sandbox safety:** Canonicalize tenant paths (`realpathSync` / `resolveRealPathWithAncestors`) before PM2, Cron, Tar, or Chown operations; keep AI `ToolExecutor` confined to `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION`) and consume single-use parameter-bound approvals via `approvals.consumeApproved()`.
- **UI & CSP:** Zero inline styles (`pnpm css:reuse`) and zero inline scripts (external `/theme-init.js`).

## Key helpers

| Helper | Path |
|--------|------|
| `enforceGetRouteCaps` / `enforceMutatingRouteCaps` | `apps/server/src/http/rbac-guard.ts` |
| `authenticateReq` (`WeakMap` per-request cache) / `sendOpsResult` | `apps/server/src/http/util.ts` |
| `readJsonBody` / `requireString` / `requireEnum` | `apps/server/src/http/validate.ts` |
| `requireUser` / `requireUserCap` | `apps/server/src/http/handler.ts` |
| `honestyFromFlags` / `HostSoftwareProbe` | `packages/core/src/hosting/` |
| `assertSafeOutboundUrl` | `packages/core/src/net/ssrf.ts` |

## Domain ownership

Keep domain routes modular (`routes/admin-*.ts`, `routes/projects-*.ts`, `routes/hosting-*.ts`, `routes/system-*.ts`, `routes/monitoring-alerts.ts`). Do not add new domain mutations to `routes/misc.ts` or monolithic `cli.ts` switch blocks. See [../security/overview.md](../security/overview.md).
