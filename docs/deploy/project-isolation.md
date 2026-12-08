# Project isolation contract (Linux user, home & atomic releases)

> Language: English | [中文](./project-isolation-ZH.md)

Every **project** runs under its own dedicated Linux user, home directory, resource limits, and atomic release tree so sites cannot traverse or interfere with each other.

## Naming conventions

| Resource | Rule | Example |
|----------|------|---------|
| **Home directory** | `/home/ysk-server-{projectId}` | `/home/ysk-server-a1b2c3d4-…` |
| **Linux user** (new) | `ysks_{first 12 hex chars of projectId}` (<= 32 chars) | `ysks_a1b2c3d4e5f6` |
| **Primary group** | Matches `linuxUser` (+ shared `ysk-web` read group) | `ysks_a1b2c3d4e5f6` |
| **Release snapshots (`v1.3.0`)** | `<homeDir>/releases/<timestamp>` + atomic live pointer | `/home/ysk-server-…/releases/20261208T094500Z` |

- Display names can change freely; **`linuxUser` and `homeDir` remain immutable after creation** to prevent ownership corruption.
- Legacy `ysk_{slug}` usernames are preserved on migration while relocating `homeDir` to `/home/ysk-server-{id}`.

## Execution modes

### Production (`YSK_EXECUTE=1` + `root`)

1. Project creation / provisioning runs `groupadd`, `useradd` (default shell `/usr/sbin/nologin`), and sets `chmod 750` on `homeDir`.
2. Deployments require `os_provisioned: true` (otherwise `403`), run configurable build pipelines inside isolated `<homeDir>/releases/<timestamp>` directories, atomically switch the live release, and verify HTTP health.
3. Instant 1-click rollback (`POST /api/v1/projects/:id/rollback`, inspect via `GET /api/v1/projects/:id/releases`) flips back to a previous snapshot and re-verifies HTTP health.
4. Processes run as `linuxUser` via `systemd User=`, `runuser -u`, symlink-safe tenant PM2 (with control-plane secrets scrubbed from `process.env`), or dedicated PHP-FPM pools; Nginx connects to PHP-FPM via the host's Unix socket fast-path (e.g. `/run/php/php8.3-fpm.sock` on Ubuntu 24.04 → `fastcgi_pass unix:...`).
5. Tenant Node.js runtimes execute from SHA-256 verified `/usr/local/ysk/node/<ver>` trees rather than `/usr/local/bin`.

### Degraded (non-root or without `YSK_EXECUTE=1`)

- Writes to shadow homes under `<dataDir>/homes/ysk-server-{id}` and marks notes honestly as `degraded` — never claiming OS user isolation.
- Upgrade to full isolation anytime once running as `root` with `YSK_EXECUTE=1`.

## Panel & API operations (Project → Resources & Releases)

| Action | HTTP endpoint |
|--------|---------------|
| Create / repair OS user | `POST /api/v1/projects/:id/os-provision` |
| Migrate legacy home to `/home/ysk-server-…` | `POST /api/v1/projects/:id/os-user/migrate` |
| Repair home ownership (`chown`, symlink-safe) | `POST /api/v1/projects/:id/os-user/chown-home` |
| Update systemd / quota limits (`MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) | `PATCH /api/v1/projects/:id/os-user` |
| Inspect live OS user state | `GET /api/v1/projects/:id/os-user` |
| List release snapshots & 1-click atomic rollback (`v1.3.0`) | `GET /api/v1/projects/:id/releases` · `POST /api/v1/projects/:id/rollback` |

## Readiness & batch CLI

`GET /api/v1/readiness` inspects every project for `osProvisioned` and canonical `/home/ysk-server-{id}` presence (surfacing unisolated sites under `category: "isolation"`).

```bash
# Audit isolation status (needsMigration / missingOwner / productionReady)
ysk-server projects isolation list --json

# Provision one project or batch-provision up to 20 projects (requires root + YSK_EXECUTE=1)
YSK_EXECUTE=1 ysk-server projects isolation provision --id <projectId> --execute --json
YSK_EXECUTE=1 ysk-server projects isolation provision-all --limit 20 --execute --json

# Backfill panel package owner without touching Linux users
ysk-server projects isolation backfill-owners --owner-user-id <panelUserId> --json
```

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/v1/projects/isolation` | Host-wide project isolation audit |
| `POST` | `/api/v1/projects/isolation/provision-all` | Batch `os-provision` (applies defaults `MemoryMax=512M`, `CPUQuota=50%`, `TasksMax=256`, `LimitNOFILE=4096`) |
| `POST` | `/api/v1/projects/isolation/backfill-owners` | Assign `ownerUserId` across existing projects |

## Hardening & symlink defense (`v1.3.0`)

- **Symlink-escape protection:** Tenant PM2, Cron, `tar` archive/restore, and recursive `chown` operations canonicalize real paths (`realpathSync`) and refuse symlink traversal outside the tenant home.
- **Shell-expansion hardening:** Command builders avoid double-quoted `bash -c` `JSON.stringify` expansion and scrub control-plane environment secrets before launching tenant processes.
- **Allowlisted home teardown:** Home deletion only accepts canonical `/home/ysk-server-{id}` or `<dataDir>/homes/…` paths.

## Alignment across FTPS, SFTP, Files, Cron & Backups

| Surface | Tenant isolation behavior |
|---------|---------------------------|
| **FTPS virtual accounts** | `vsftpd` `guest_username={linuxUser}` (without deprecated `tcp_wrappers=YES`); passwords stored as `openssl passwd -6` hashes |
| **SFTP authorized keys** | Writes `{home}/.ssh/authorized_keys` owned by `linuxUser`; **blocks `root` and system UIDs (`422`)** |
| **sshd jail snippet** | `GET/POST /api/v1/sftp/sshd-snippet` generates `Match User ysks_*,ysk_*` + `ForceCommand internal-sftp` |
| **File manager (`project:`)** | Realpath-jailed to project home; uploads/writes `chown` to `linuxUser` in root mode |
| **Project Cron** | Runs via `runuser -u {linuxUser}` with symlink-safe working directories |
| **Project backup & restore** | Saves `yskenc:v1:` encrypted `.env.enc` + `.sql` dump; restore decrypts `.env`/`.db.env`, imports SQL, and runs symlink-safe `chown` |

### Nginx static & PHP-FPM socket access (`ysk-web`)

Provisioning automatically grants read traversal to `www-data` without world-readable homes:

```bash
groupadd --system ysk-web
usermod -aG ysk-web www-data
usermod -aG ysk-web "$linuxUser"
chgrp -R ysk-web "$home" && chmod 750 "$home"
chmod -R g+rX "$home/app/public"
```

Reload or restart `nginx` and `php8.x-fpm` once after initial group creation so worker processes pick up `ysk-web` group membership.
