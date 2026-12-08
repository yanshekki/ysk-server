# Project isolation quick reference

> Language: English | [中文](./isolation-ZH.md)

## Goal

Run every hosted project (across all 9 supported runtimes) under a dedicated Linux user (`ysks_*`), `0750` home (`/home/ysk-server-{id}`), cgroup limits, and atomic `<homeDir>/releases/<timestamp>` deployment snapshots with 1-click rollback.

```bash
ysk-server projects isolation list --json
YSK_EXECUTE=1 ysk-server projects isolation provision --id <UUID> --execute --json
YSK_EXECUTE=1 ysk-server projects isolation provision-all --execute --json
ysk-server projects isolation backfill-owners --owner-user-id <USER_ID> --json
```

## Security & honesty highlights (`v1.3.0`)

- Creating Linux users (`useradd`) and applying systemd limits require `root` + `YSK_EXECUTE=1` (`exit 3` / HTTP `403` when disabled); unprovisioned dev hosts honestly mark shadow homes under `<dataDir>/homes/` as `degraded`.
- Tenant PM2, Cron, `tar`, and `chown` enforce symlink-escape checks (`realpathSync`), scrub control-plane secrets from child `process.env`, and isolate tenant Node runtimes under `/usr/local/ysk/node/<ver>`.
- PHP sites automatically bind Nginx to the host's PHP-FPM Unix socket (`fastcgi_pass unix:/run/php/php8.3-fpm.sock`), and SFTP key management blocks `root` and system UIDs (`422`).

## Related

[project-isolation.md](./project-isolation.md) · [../features/projects.md](../features/projects.md)
