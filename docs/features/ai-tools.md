# AI tools & ask

> Language: English | [中文](./ai-tools-ZH.md)

## Purpose

**Allowlisted tools** and natural-language `ask` backed by strict filesystem sandboxing, parameter-bound human approvals, protection modes, and dry-run defaults.

**Non-goals:** Unrestricted root shell for AI agents; bypassing `YSK_EXECUTE=1` or RBAC; replaying approval IDs across altered arguments.

## Panel

| Item | Value |
|------|--------|
| Route | `/api/v1/tools`, `/api/v1/tools/execute`, `/api/v1/approvals` (and AI / tools UI surfaces) |
| Nav key | (tools / ask entry points) |
| Main actions | Tool catalog · dry-run / execute · approval queue (`approve` / `reject`) · natural-language `ask` |
| Capability | AI tools (`Protection → Allowlist → RBAC → Approval → HostExecutor`) |
| RBAC | Operators with tool allowlist & matching `OperationLevel` |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| List tools | `ysk-server tools --json` | read | Lists allowlisted tool schemas and risk tiers |
| Dry-run tool | `ysk-server tools run --tool NAME --arg k=v --dry-run --json` | read | Evaluates protection, allowlist, RBAC, and approval requirements |
| Execute tool | `ysk-server tools run --tool NAME --arg k=v --json` | write-host | Needs `YSK_EXECUTE=1` + `--execute` for host mutations and valid approval when required |
| Natural language | `ysk-server ask "<prompt>" [--execute] --json` | varies | Routes through the same allowlist, sandbox, and execute gates |
| CLI help | `ysk-server ask --help` / `ysk-server tools --help` | read | Zero side effects (no store initialization, network call, or tool dispatch) |

## CLI quick start

```bash
ysk-server tools --json
ysk-server tools run --tool fs.list --arg path=/var/lib/ysk-server/workspace --dry-run --json
ysk-server ask "list projects" --json
ysk-server ask --help
```

## Security & sandbox guarantees

- **Strict `<dataDir>/workspace` sandbox:** HTTP tool execution (`POST /api/v1/tools/execute`) binds `ToolExecutor` to `<dataDir>/workspace` (alongside explicit boundary-checked roots `/tmp` and `/home`). Null bytes, path traversal (`..`), symlink escapes (`resolveRealPathWithAncestors`), or any path touching protected control-plane files (`ysk.json`, `ysk.sqlite*`, `.master.key`, `secrets`, `config.json`, `bootstrap-credentials.txt`) fail closed with HTTP `403 YSK_SANDBOX_VIOLATION`.
- **Parameter-bound, non-replayable approval tokens:** When a tool requires human approval, `ApprovalQueue.consumeApproved` (`packages/core/src/security/approval.ts`) verifies that the canonicalized execution arguments match the approved payload (`400 approval_args_mismatch` on tampering) and atomically transitions the record from `approved` to `executed`, preventing concurrent or sequential token replay (`403`, `replay: true`).
- **Protection-mode lockdown:** When protection mode sets `blockExternalTools` or `emergencyPlaybooksOnly`, only emergency diagnostic/recovery tools (`sys.info`, `process.list`, `service.status`, `fs.read`, `fs.list`, `service.restart`) are permitted.

## Honesty

- Tools always traverse **Protection → Allowlist → RBAC → Approval → HostExecutor** and never report `executed: true` without real host execution.
- Passing `--help` to `ask` or `tools` exits cleanly (`0`) before initializing control-plane state or dispatching prompts.
- Prefer `ysk-server` CLI subcommands with `--json` for deterministic agent automation.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| Interactive chat / approval review chrome | Underlying tool catalog, execution, and `ask` are available via CLI and REST |

## Related

- [Agent README](../agent/README.md)
- [Security & auth](./security-auth.md)
- [CLI reference](../cli/reference.md)
