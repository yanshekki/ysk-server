# Ops honesty

> Language: English | [中文](./ops-honesty-ZH.md)

YSK Server never pretends a host mutation succeeded when it only validated inputs, recorded a plan, or staged a managed config file under `dataDir`.

## Apply status

Canonical types and helpers live in `ysk-server-shared` (`OpsResultDto`, `ApplyStatus`, `localizeOpsResult`, `dedupeOpsNotes`) and `ysk-server-core` (`honestyFromFlags`).

| Status | HTTP (via `sendOpsResult`) | Meaning |
|--------|----------------------------|---------|
| `draft` | `200` | Control-plane record saved; no host file or daemon touched |
| `written` | `200` | Managed file written under `dataDir`; **not** yet active on the live host |
| `applied` | `200` | Real host command, socket reload, or service switch succeeded |
| `blocked` | `403` | Blocked because `YSK_EXECUTE=1` and/or `root` privilege is missing |
| `failed` | `422` | Host execution was attempted and returned a non-zero exit or health failure |
| `partial` | `200` / `422` | Multi-step workflow succeeded partially; inspect `notes` for per-step details |

**Invariants enforced by `pnpm honesty:lint`:** never return `ok: true` with `blocked: true`, never report `apply_status: 'applied'` when execution was blocked, and never render a green "Active/Applied" UI badge when `apply_status` is `written` or `failed`.

## Feedback deduplication (`v1.3.0`)

Honest notes must also be concise and readable across all 13 locales:

- **Shared note deduplication:** `dedupeOpsNotes()` inside `translateNotes()` collapses duplicate localized `notes[]` lines before responses reach the panel or CLI.
- **UI 5-layer deduplication:** `PageStatusBar` strips redundant pills, `toast-store.ts` merges identical active toasts in-place, `<SoftwareVersionBar>` hides beneath `<SoftwareInstallBanner>`, and duplicate status banners across Nginx, SSL, VPN, SSH, Dashboard, and `OpsStreamDock` are eliminated.

## CLI contract

| Exit code | Meaning |
|-----------|---------|
| `0` | Success (including a valid dry-run plan when `--execute` was not requested) |
| `1` | Unexpected internal error |
| `2` | Input or flag validation error |
| `3` | Blocked (`YSK_EXECUTE=1` not set, missing `--execute`, or `root` required) |
| `4` | Target resource not found |
| `5` | Host command execution error |

Mutating CLI subcommands default to **dry-run**; real host changes require passing `--execute` (or `--apply`) **and** `YSK_EXECUTE=1` (returning exit code `3` when `--execute` is passed without `YSK_EXECUTE=1`). Passing `--help` on any command (including `ask` and `serve`) is strictly side-effect-free.

## Operator checklist

1. Inspect `apply_status`, `notes`, and `blockMessage` in `--json` or API responses.  
2. Confirm `dryRun`, `executed`, and post-apply health checks (such as project release rollback probes).  
3. Run `ysk-server readiness --json` before production cutover.  

See also: [../deploy/root-execute.md](../deploy/root-execute.md) · [../deploy/real-ops.md](../deploy/real-ops.md).
