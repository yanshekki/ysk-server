# Phase A — Secondary-development architecture

> Language: English | [中文](./phase-a-secondary-dev-ZH.md)

Establishes reusable HTTP contracts, modular route/CLI ownership, and honesty enforcement on top of the S0–S2 security foundation, carried forward through **v1.3.0**.

## Delivered milestones

| ID | Deliverable | v1.3.0 state |
|----|-------------|--------------|
| A1 | `http/validate.ts` (`readJsonBody`, `requireString`, `requireEnum`) & `http/handler.ts` (`requireUser`, `requireUserCap`) | **Active** across all modular routes + per-request `WeakMap` auth cache in `http/util.ts` |
| A2 | Domain route decomposition out of `routes/misc.ts` into dedicated modules (`admin-*.ts`, `projects-*.ts`, `hosting-*.ts`, `system-*.ts`, `monitoring-alerts.ts`) | **Active** across all HTTP/SSE domains |
| A3 | `honestyFromFlags` + `sendOpsResult` + `dedupeOpsNotes()` + `pnpm honesty:lint` hard CI gate | **Active** (`0` honesty lint violations) |
| A4 | Modular CLI handlers (`apps/server/src/cli/cmd-*.ts`, 59 total handlers) + live CLI ↔ Daemon `reloadIfStale()` sync | **Active** (`0` open gaps in `cli-panel-parity --strict`) |
| A5 | Central `enforceGetRouteCaps` + `enforceMutatingRouteCaps` (`rbac-guard.ts` + `route-capabilities.ts`) | **Active** (specific rules ordered ahead of blanket prefixes; fail-closed fallback) |

## Ongoing architecture guardrails

- Keep new HTTP endpoints in domain-scoped `apps/server/src/routes/<domain>.ts` modules and pair every panel mutation with a CLI subcommand.
- Always route mutating results through `sendOpsResult` rather than ad-hoc `r.ok ? 200 : 422` responses.
- Keep `apps/web` strictly free of `ysk-server-core` imports and inline styles (`pnpm css:reuse`).

## Verification

```bash
pnpm honesty:lint
node scripts/cli-panel-parity.mjs --strict
pnpm --filter ysk-server test
pnpm --filter ysk-server-core test
```
