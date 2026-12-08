# AI agents

> Language: English | [中文](./README-ZH.md)

## Rules

1. Prefer **CLI + `--json`**, not the experimental fleet UI alone. CLI mutations auto-sync live with a running `ysk-server serve` daemon (`StoreSession` mtime reload).  
2. Start with `readiness` and read-only `list` commands before `--execute` (`--help` never mutates state).  
3. Parse `ok`, `blocked`, `dryRun`, `executed`, `notes` (requires both `YSK_EXECUTE=1` and `--execute` for real host changes; `exit 3` when blocked).  
4. In-panel AI tools (`ToolExecutor`) run strictly inside `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION` outside) and require parameter-bound single-use approval tokens for gated actions.  
5. Read [../cli/reference.md](../cli/reference.md) and [commands.json](./commands.json).

## Quick commands

```bash
ysk-server readiness --json
ysk-server projects list --json
ysk-server docker status --json
ysk-server docker compose ls --json
ysk-server tools --json
ysk-server defense status --json
ysk-server email deliverability --domain example.com --json
ysk-server vpn status --json
ysk-server vnc status --json
ysk-server apache sites list --json
ysk-server network ifaces --json
ysk-server network exposure list --json
ysk-server db status --engine postgres --json
ysk-server redis keys --json
ysk-server rbac roles --json
ysk-server updates inventory --json
ysk-server runtimes list --json
```

Full catalog: [commands.json](./commands.json) · [../cli/reference.md](../cli/reference.md).

## Skill paste

Use [SKILL.md](./SKILL.md) for Cursor/Claude/Codex system prompts.

## Fleet (experimental)

```bash
ysk-server agents fleet list --json
ysk-server agent run --control-plane URL --id AGENT_ID
```

Registered ≠ connected until heartbeat. Queued ≠ applied on edge.

## Honesty

Never claim host apply without EXECUTE/root. Never guarantee global email inbox delivery.
