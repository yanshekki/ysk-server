# Backup & restore operations

> Language: English | [中文](./backup-ZH.md)

## CLI commands (`v1.3.0`)

```bash
ysk-server backup list --json
ysk-server backup status --json
ysk-server backup run --project-id <UUID> --json
ysk-server backup all --json
ysk-server backup control-plane --json
YSK_EXECUTE=1 ysk-server backup schedule --install --execute --json
```

Feature deep-dive: [../features/backups-cron.md](../features/backups-cron.md).

## Completeness & secret isolation (`v1.3.0`)

- **Encrypted `.env.enc` + SQL sidecars:** `backupProject` (`ysk-server backup run` / `backup all`) saves `yskenc:v1:` AES-256-GCM encrypted `.env.enc` sidecars alongside `.sql` dumps and symlink-safe project `tar.gz` archives. `restoreProjectBackup` automatically decrypts `.env` and `.db.env`, imports the `.sql` dump, and runs symlink-safe `chown` back to the project's `linuxUser`.
- **Restic & S3 secret hygiene:** Restic repository passwords and S3/AWS credentials are encrypted at rest with `yskenc:v1:` inside `ysk.json` (`0600`) and passed to `restic`, `mysqldump`, and `pg_dump` (`runuser -u postgres` with `0600` temp spool files) strictly via child `env` — never exposed on shell `argv` (`/proc/<pid>/cmdline`).
- **Control-plane backups:** `backup control-plane` archives `dataDir` (previewable via `tar -tzf`); pair with `ysk-server store export` before migrating state store backends.

## Honesty boundaries

Installing the daily system `crontab` schedule requires `root` + `YSK_EXECUTE=1`. Local archives under `<dataDir>/backups/` are **not** offsite backups until remote SFTP (via outbound SSH identity with `mkdir -p`) or Restic/S3 push succeeds and reports `applied`.
