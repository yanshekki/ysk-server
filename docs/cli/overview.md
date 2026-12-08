# CLI overview

> Language: English | [中文](./overview-ZH.md)

**Binary:** `ysk-server` (v1.3.0)  
**Full command list:** [reference.md](./reference.md)  
**Machine catalog:** [../agent/commands.json](../agent/commands.json)

## Global flags

| Flag / env | Meaning |
|------------|---------|
| `--json` | Structured JSON on stdout (preferred for AI and scripts) |
| `--data-dir PATH` | Control-plane data directory (works **before or after** subcommands; `--data-dir=PATH` and `YSK_DATA_DIR` also work). For `root`, defaults to `/var/lib/ysk-server` when `/var/lib/ysk-server/ysk.json` exists |
| `--config PATH` | `config.json` path (auto-inferred from `<dataDir>/config.json` when present) |
| `--locale CODE` | CLI messages only (default **en**, never `LANG`). Also `YSK_LOCALE`. Codes: `en` `zh-HK` `zh-CN` `ja` `ko` `hi` `es` `ar` `fr` `bn` `pt` `id` `ur`. Command names and flags stay English |
| `--limit N` / `--offset N` | Slice large JSON lists (`software list`, `updates inventory`, `host metrics`, `network ifaces`, `db databases`, `rbac audit`) |
| `--execute` / `--apply` | Attempt real host mutation (requires `YSK_EXECUTE=1` in environment) |
| `--help` / `-h` / `--version` | Zero side-effect help or version (`--help` never executes mutations or starts listeners, including `ask --help` and `serve --help`) |

Without `--execute`, host-mutating commands stay **dry-run** (plan only) or return blocked status. Real host apply requires **both** `YSK_EXECUTE=1` and `--execute` (or `--apply`), returning exit code `3` when host execution is disabled.

Control-plane store mutations made via CLI synchronize live with a running `ysk-server serve` daemon via `StoreSession` deterministic row IDs and `reloadIfStale` 3-way merge — users, packages, projects, or settings modified via CLI take effect immediately on the next HTTP request without restarting `ysk-server.service`.

Empty or invalid Nginx `server_name` fails closed as validation (exit `2` / `ok: false`), never silently writing `localhost`.

## Exit codes

| Code | Meaning |
|------|---------|
| 0 | OK (including successful dry-run plan or control-plane write) |
| 1 | Error |
| 2 | Validation / bad usage |
| 3 | Blocked (`YSK_EXECUTE` off / root required / RBAC or sandbox denied) |
| 4 | Not found |
| 5 | Host command failed |

Parse JSON fields: `ok`, `blocked`, `dryRun`, `executed`, `apply_status`, `code`, `message`, `notes`.

## Safety

1. Prefer read-only probes first (`readiness`, `host`, `projects list`, `docker status`).  
2. Review dry-run plan JSON before passing `YSK_EXECUTE=1` and `--execute`.  
3. Never assume `written` means live Nginx, Postfix, UFW, or systemd reload happened.

## Locale

```bash
ysk-server help --locale zh-HK
ysk-server security --help --locale en
YSK_LOCALE=zh-CN ysk-server store status --json
```

## Command groups

| Group | Commands |
|-------|----------|
| Lifecycle | `setup` `serve` `update` `system` `stack` `version` `help` |
| Projects & Web | `projects` `templates` `hosting` `nginx` `ssl` `dns` `apache` `runtimes` |
| Data & Storage | `backup` `store` `files` `ftp` `bt-tracker` `cron` `migrate` `db` `redis` `db-cluster` |
| Mail | `email` |
| Security & IAM | `users` `packages` `rbac` `audit` `security` `ssh-key` `ssh-2fa` `defense` `protection` `vpn` `vnc` |
| Network & Host | `network` `real-ip` `host` `services` `updates` `software` |
| Containers & Nodes | `docker` `validators` |
| Edge & Fleet | `cdn` `agents` `fleet` `agent` |
| Observability | `logs` `health` `notifications` `readiness` `doctor` |
| AI | `tools` `ask` |

Full encyclopedia: [reference.md](./reference.md).  
Panel mapping: [panel-parity-matrix.md](./panel-parity-matrix.md).  
Doc standard: [../docs-standard.md](../docs-standard.md).
