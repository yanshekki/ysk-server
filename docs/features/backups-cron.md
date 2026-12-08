# Backups & cron

> Language: English | [中文](./backups-cron-ZH.md)

## Purpose

**Project, control-plane, and offsite Restic/S3/SFTP backups** alongside **managed and host-level cron** scheduling with encrypted secret sidecars and symlink-safe tenant isolation.

**Non-goals:** Unbounded storage retention without quota enforcement; silent backup "success" when `YSK_EXECUTE=1` is disabled.

## Panel

| Item | Value |
|------|--------|
| Routes | `/backups`, `/cron` |
| Nav keys | `backups`, `cron` |
| Main actions | Backup list/run/all/restore/trash · schedule · restic/S3/SFTP · cron CRUD/install & live host crontab edit |
| Capability | Backup / cron (`backups.read`, `backups.write`, `cron.read`, `cron.write`) |
| RBAC | Operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Backup list / status | `ysk-server backup list\|status [--project-id ID] --json` | read | Respects `--data-dir` and `YSK_DATA_DIR` |
| Run single-project backup | `ysk-server backup run --project-id ID [--execute] --json` | write-host | Captures project files, `.sql` dump, and `yskenc:v1:` encrypted `.env.enc` sidecar |
| Run all / control-plane backup | `ysk-server backup all\|control-plane [--execute] --json` | write-host | Scheduled job uses `ysk-server backup all --data-dir '<path>'` |
| Restore / delete archive | `ysk-server backup restore --project-id ID --name ARCHIVE [--mode full\|web\|dry-run] [--target DIR]` / `backup delete` | write-host | Delete moves archive to `dataDir/backups/.trash` (7-day retention); trash tab manages restore/purge (`GET/POST/DELETE /api/v1/backups/trash`) |
| Control-plane preview | `ysk-server backup restore` (id `control-plane`) or `POST /api/v1/backups/control-plane/restore` | read | Lists archive contents (`tar -tzf`) without requiring a project row |
| Schedule install | `ysk-server backup schedule --install --execute --json` | write-host | Ensures idempotent `ysk-backup-all` daily job and installs crontab |
| Restic snapshots | `ysk-server backup restic … [--execute] --json` | write-host | Passes `RESTIC_PASSWORD` and AWS S3 keys via process `env`, never `argv` |
| Remote dest (SFTP/S3/local) | `ysk-server backup settings get\|set\|test [--from-json FILE] [--execute]` | write-host | Encrypts Restic/S3 secrets at rest with `yskenc:v1:`; remote push `mkdir -p`s destination and copies sidecars |
| Cron list/create/update/delete | `ysk-server cron list\|create\|update\|delete … --json` | write-panel | `update` patches schedule/command/user/project (same as panel `PATCH`) |
| Cron install to host | `ysk-server cron install --execute --json` | write-host | Merges managed block while preserving non-YSK operator crontab lines |
| Host crontab line edit | `ysk-server cron host list\|edit\|disable\|enable\|delete\|run\|adopt --execute` | write-host | In-place `crontab -u` line edit or adoption into managed jobs |

## CLI quick start

```bash
ysk-server backup list --json
ysk-server backup run --project-id PROJ_UUID --execute --json
ysk-server backup restore --project-id PROJ_UUID --name ARCHIVE.tar.gz --mode full --execute --json
ysk-server cron list --json
ysk-server cron update --id JOB_ID --schedule '0 4 * * *' --command '/usr/bin/true' --json
export YSK_EXECUTE=1
ysk-server backup schedule --install --execute --json
ysk-server cron install --execute --json
ysk-server cron host list --json
YSK_EXECUTE=1 ysk-server cron host edit --user root --old-schedule '*/15 * * * *' --old-command '/usr/bin/true' --schedule '0 * * * *' --command '/usr/bin/true' --execute --json
```

## Security & isolation guarantees

- **Complete encrypted project backup & restore:** `backupProject` writes an AES-256-GCM encrypted `.env.enc` sidecar (`yskenc:v1:`) alongside the project tarball and `.sql` database dump. `restoreProjectBackup` (`--mode full`) automatically decrypts `.env` and `.db.env` back into place and re-imports the matching `.sql` dump.
- **Zero-`argv` credential handling:** Restic repository passwords, S3 access/secret keys, and SQL dump/import credentials are stored encrypted at rest (`yskenc:v1:`) and injected exclusively via child-process `env` variables—never exposed on the command line or `/proc/<pid>/cmdline`.
- **Symlink-safe Tar & Cron tenant isolation:** Before extracting any archive, `validateTarArchiveSafety` inspects `tar -tzf` and `tar -tzvf` listings to reject absolute paths, `..` traversal, and symlink/hardlink targets escaping the extraction root; custom `--target` paths outside allowed roots fail with `403 YSK_SANDBOX_VIOLATION`, and post-restore ownership uses `chown -hR` so symlinks are never traversed. Tenant cron jobs execute under `runuser -u <linuxUser> --` rather than `root`.

## Honesty

- Schedule installation, live backup execution, and host crontab edits require `YSK_EXECUTE=1` + `--execute` (returning exit code `3` when disabled).
- Updating a managed cron row in the panel or CLI writes `dataDir/cron/ysk.crontab` only; it is not live on the host until **Install to system** (`cron install --execute`).
- Local archive **written** path ≠ verified offsite copy until remote push or Restic snapshot succeeds.
- Panel delete does not unlink immediately: archives remain in `dataDir/backups/.trash` for **7 days** until `purgeExpired` or explicit type-to-confirm permanent deletion.
- SFTP connection tests use the same outbound SSH identity as `backup all`; public-key auth failures are reported honestly as authentication errors rather than `EXECUTE` blocks.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| — | Full CLI parity via `ysk-server backup` and `ysk-server cron` |

## Related

- [Deploy backup](../deploy/backup.md)
- [Projects](./projects.md)
- [CLI reference](../cli/reference.md)
