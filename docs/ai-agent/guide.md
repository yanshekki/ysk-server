# AI agent guide

> Language: English | [中文](./guide-ZH.md)

Prefer these sources:

- [../agent/README.md](../agent/README.md)
- [../agent/SKILL.md](../agent/SKILL.md)
- [../cli/reference.md](../cli/reference.md)
- [../agent/commands.json](../agent/commands.json)

## Rules

- **CLI + `--json`** across all 59 handlers (`0` open parity gaps); CLI store writes sync live with a running `ysk-server serve` daemon via `StoreSession` auto-reload without restarting `ysk-server.service`.
- **Dry-run by default**: real host apply requires both `YSK_EXECUTE=1` and `--execute` (`exit 3` when disabled); always inspect `ok`, `blocked`, `dryRun`, `executed`, and `notes`.
- **Strict sandbox & approval**: in-panel `ToolExecutor` file access is confined to `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION`), and gated tool approvals bind cryptographically to canonical parameters (non-replayable).
