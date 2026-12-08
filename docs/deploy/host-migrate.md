# Whole-host migration (`host-migrate`)

> Language: English | [中文](./host-migrate-ZH.md)

Migrate the **entire YSK control plane + projects + mail + databases + OS accounts** to a new Linux server.  
Goal: **only the public IP changes** on the target host while domains, accounts, paths, and project UUIDs remain intact.

> **Implementation status (sealed through v1.3.0)**  
> - ✅ **PR1**: `HostManifest` inventory + persistent job state (`ysk-server-shared` + `host-migrate`)  
> - ✅ **PR2**: SSH/rsync transport, ephemeral Ed25519 key bootstrap, source & target preflight  
> - ✅ **PR3**: Packaging — service quiesce, full SQL dumps (`MariaDB`/`MySQL`/`PostgreSQL`), Redis RDB, SHA-256 fingerprints  
> - ✅ **PR4**: `rsync` payload transfer + target bootstrap (`minimal → transfer → full` with Node.js ≥ 22)  
> - ✅ **PR5**: Target restore (Linux users/UIDs, SQL, Redis) + system reapply + post-transfer verification  
> - ✅ **PR6**: CLI / HTTP API / Panel `/system/migrate`  

## PR6 entry points

### CLI

```bash
ysk-server migrate inventory --data-dir /var/lib/ysk-server --json
ysk-server migrate orphan-homes --json
# Delete leftover home: --path /home/ysk-server-UUID --confirm /home/ysk-server-UUID --execute
ysk-server migrate host --target root@NEW_IP --identity-file /root/.ssh/id_ed25519 \
  --execute --maintenance --data-dir /var/lib/ysk-server
# Or password via environment variable:
YSK_MIGRATE_SSH_PASSWORD='…' ysk-server migrate host --target root@NEW_IP --password "$YSK_MIGRATE_SSH_PASSWORD" --execute

# On target host (if remote post-step needs manual resume):
YSK_EXECUTE=1 ysk-server migrate post --job <id> --data-dir /var/lib/ysk-server --execute --json
ysk-server migrate status [--job id]
```

### HTTP

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/v1/system/migrate/inventory` | Host inventory (includes `orphanHomes`) |
| POST | `/api/v1/system/migrate/orphan-homes` | Remove leftover `/home/ysk-server-<uuid>` (`confirmPath` + EXECUTE) |
| GET | `/api/v1/system/migrate/jobs` | List migration jobs |
| GET | `/api/v1/system/migrate/jobs/:id` | Get migration job detail |
| POST | `/api/v1/system/migrate/jobs` | Start or resume job (`target`, `execute`, `maintenanceAccepted`, …) |
| POST | `/api/v1/system/migrate/post` | Run `restore + reapply + verify` on target host |

### Panel

**System → Host Migrate** (`/system/migrate`)

## PR5 restore / reapply / verify (executed on **target host** `dataDir`)

| Stage | Function | Behavior |
|-------|----------|----------|
| `restore` | `restoreOnHost` | Verifies `0600` `ysk.json`/secrets; recreates `ysks_*` users with matching UID/GID; imports SQL dumps & Redis RDB |
| `reapply` | `reapplyOnHost` | Clears stale `bind_ip`; installs systemd units; syncs & reloads Nginx; reapplies mail/firewall/fail2ban/cron |
| `verify` | `verifyOnHost` | Reconciles project/home/maildir/secret counts and runs `readiness`; **any critical mismatch blocks `done`** |
| `pipeline` | `runPostTransferOnHost` | Runs `restore → reapply → verify` sequentially |

Once `verify` succeeds, `job.phase` becomes `done` and outputs the DNS cutover checklist.

## PR4 transfer & target bootstrap

| Order | Function | Description |
|-------|----------|-------------|
| 1 | `bootstrapTargetMinimal` | Target `apt install rsync curl` |
| 2 | `transferMigratePayload` | `rsync` `dataDir` + `/home/ysk-server-*` + optional `/etc/letsencrypt` |
| 3 | `verifyRemoteYskJson` | Reconciles remote `ysk.json` SHA-256 checksum |
| 4 | `bootstrapTargetFull` | Installs `softwareNeeded` + Node.js ≥ 22 (LTS 24.x) + `npm i -g ysk-server` + enables units |

Combined helper: `transferThenBootstrap(...)`.

**Honesty:** `dataDir` or project-home `rsync` failure aborts immediately; `optionalEtc` warnings are recorded without aborting; CLI install failure marks `partial`.

## PR3 packaging (`package`)

| Path | Contents |
|------|----------|
| `{dataDir}/db-dumps/migrate/{jobId}/sql/*.sql` | Per-database `mysqldump` / `pg_dump` (`runuser -u postgres`) |
| `{dataDir}/db-dumps/migrate/{jobId}/redis/*.rdb` | `redis-cli --rdb` or `BGSAVE` + copy |
| `{dataDir}/db-dumps/migrate/{jobId}/package.json` | Package manifest |
| `manifest` | Updates `dumpRelPath`, `rdbRelPath`, `fingerprints`, `packagedAt` |

**Honesty:**

- Requires `YSK_EXECUTE=1` + `maintenanceAccepted`  
- Any SQL or Redis dump failure marks the job `failed` and **refuses** to start transfer  
- `apply_status = written` (dumps are staged locally under `dataDir`, not yet transferred)  

## PR2 transport & preflight modules

| File | Responsibility |
|------|----------------|
| `host-migrate/transport.ts` | Target parsing, identity/password/agent auth, `runSshCommand`, `rsyncToRemote` |
| `host-migrate/temp-key.ts` | Generates ephemeral Ed25519 key → installs once into target `authorized_keys` → uses key thereafter |
| `host-migrate/preflight.ts` | Source checks (EXECUTE/root/tools/disk) + target checks (Ubuntu/Debian, root, free disk, existing `ysk.json`) |

### Authentication priority

1. **SSH Identity Vault** (`identityId`)  
2. **Private key file path**  
3. **Password** (requires local `sshpass`; never written to `job.json`, immediately exchanged for an ephemeral key)  
4. **SSH agent / default key** (`BatchMode`)

### Preflight blocking conditions (honest)

- Source: `YSK_EXECUTE` off, non-root, missing `ssh`/`rsync`, or maintenance window not accepted  
- Target: SSH unreachable, non-root, non-Ubuntu/Debian OS, insufficient disk space, or existing `ysk.json` without `forceWipeTarget`  

## What the operator provides

1. Target `root@NEW_IP` (SSH reachable)  
2. SSH private key **or** password  
3. Maintenance window confirmation (source services pause briefly for dump consistency)

**DNS is never switched automatically** — update registrar/DNS `A`/`AAAA` records using the generated cutover checklist after verification passes.

## Full manifest coverage

| Category | Included artifacts |
|----------|--------------------|
| Control plane | Full `dataDir` (`ysk.json`, encrypted secrets, Maildir, managed Nginx/SSL/DNS/Cron configs) |
| Project files | `/home/ysk-server-{id}` (and store-registered custom project homes) |
| Databases | MariaDB / MySQL / PostgreSQL SQL dumps → imported on target |
| Redis | RDB snapshot → restored on target |
| OS users | `ysks_*` accounts recreated with matching UID/GID where possible |
| Software | `softwareNeeded` installed from catalog on target |
| System reapply | Nginx / mail / UFW / Fail2ban / systemd / Cron reapplied in PR5 |

## CLI summary

```bash
ysk-server migrate inventory --data-dir /var/lib/ysk-server --json
ysk-server migrate host --target root@NEW_IP --execute --data-dir /var/lib/ysk-server
ysk-server migrate resume --job <id> --execute
```

## Job directory layout

```text
{dataDir}/migrate/{jobId}/
  job.json
  manifest.json
  log.jsonl
  progress.json
```

SSH passwords are **never** persisted to `job.json`.

## Honesty contract

- Missing `YSK_EXECUTE=1`, non-root, or SSH failure → `blocked` or `failed` (**never** fake success)  
- Incomplete database dump → refuses to proceed to `transfer`  
- Post-restore verification count mismatch → refuses to mark `done`

## Operator post-cutover tasks

1. Point DNS `A` / `AAAA` records to the new server IP  
2. Verify cloud security groups / external firewall ports (`80`, `443`, `25`, `587`, …)  
3. Update mail PTR / reverse DNS with the new VPS provider  
4. Keep the old host in standby during TTL propagation before decommissioning  

See also: [../features/migrate.md](../features/migrate.md).
