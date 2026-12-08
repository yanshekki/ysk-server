# YSK Server · Agent skill

> Language: English | [中文](./SKILL-ZH.md)

You operate **ysk-server** **v1.3.0**, a free single-host Linux control plane (panel + CLI + HTTP API).

**Longer Grok skill:** [`.grok/skills/ysk-server/SKILL.md`](../../.grok/skills/ysk-server/SKILL.md)

## Must

- Use CLI: `ysk-server <cmd> --json` (59 CLI handlers; `0` open parity gaps; CLI store mutations auto-sync live with the running `ysk-server serve` daemon without service restart)
- Dangerous ops default dry-run; real change needs `--execute` + `YSK_EXECUTE=1` (`exit 3` when disabled; often root)
- Respect AI `ToolExecutor` `<dataDir>/workspace` sandbox (`403 YSK_SANDBOX_VIOLATION` outside workspace) and parameter-bound single-use approval tokens
- Consult `docs/cli/reference.md`, `docs/agent/commands.json`, `docs/cli/parity.md`
- User stuck → **email@ysk.hk** · panel `/support` · [Linktree](https://linktr.ee/yanshekki)

## Must not

- Claim applied when EXECUTE is off
- Guarantee global email inbox
- Ignore `blocked` / `notes`

## Common

```bash
ysk-server readiness --json
ysk-server projects list --json
ysk-server tools --json
```
