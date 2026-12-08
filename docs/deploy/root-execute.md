# `root` & `YSK_EXECUTE` execution gate

> Language: English | [中文](./root-execute-ZH.md)

**Purpose:** Define the exact dual-gate contract under which the YSK Server control plane or CLI is permitted to mutate the live Linux host.

## Execution matrix

| Runtime state | HTTP (`sendOpsResult`) | CLI behavior (`v1.3.0`) |
|---------------|------------------------|-------------------------|
| `YSK_EXECUTE` unset, no `--execute` | Writes managed config under `dataDir` (`written`) or returns `403` (`blocked`) | Safe **dry-run** plan (`exit 0`, `dryRun: true`) |
| `YSK_EXECUTE` unset **with** `--execute` | `403` (`blocked: true`, `requiresExecute: true`) | Refuses host mutation and exits with **`exit 3`** |
| `YSK_EXECUTE=1`, non-root user | Non-root userland tasks run; `useradd`/`apt`/`systemctl`/UFW return `403` (`requiresRoot: true`) | Returns **`exit 3`** when `root` is required |
| `root` + `YSK_EXECUTE=1` (+ `--execute` on CLI) | Full host apply (`applied`) + post-change verification | Executes real host commands (`exit 0` on success, `exit 5` on host failure) |

## CLI invocation pattern (`v1.3.0`)

```bash
# 1. Side-effect-free help & dry-run inspection (even on ask / serve)
ysk-server nginx sync --help
ysk-server nginx sync --data-dir /var/lib/ysk-server --json

# 2. Real host mutation (requires BOTH YSK_EXECUTE=1 and --execute / --apply)
export YSK_EXECUTE=1
ysk-server nginx sync --data-dir /var/lib/ysk-server --execute --json
```

Global `--data-dir` works both before and after subcommands, and root invocations automatically discover `/var/lib/ysk-server` when `--data-dir` is omitted.

## Defense-in-depth during host execution (`v1.3.0`)

- **No shell-argv secret leaks:** Database passwords and Restic/S3 keys are passed via child `env` or `0600` temp spool files (`runuser -u postgres`), never on `/proc/<pid>/cmdline`.
- **Safe command construction:** Fixed `execFile` / `spawn` argument arrays replace double-quoted `bash -c` `JSON.stringify` interpolation, and control-plane secrets are scrubbed from PTY and PM2 child `process.env`.
- **Symlink-safe tenant boundaries:** Tenant PM2, Cron, `tar`, and `chown` resolve real paths before executing as `ysks_*`.

## Related

[root-apply.md](./root-apply.md) · [real-ops.md](./real-ops.md) · [../architecture/ops-honesty.md](../architecture/ops-honesty.md)
