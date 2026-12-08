# Databases

> Language: English | [中文](./databases-ZH.md)

## Purpose

Operate **MariaDB / MySQL / PostgreSQL / Redis** as services and data planes on the control-plane host: package installation, daemon lifecycle, service tuning consoles, per-database SQL export/import, temporary read-only users, remote host registry, exclusive SQL engine switch, Redis key browser, and plan-first HA clusters.

**Non-goals:** Multi-tenant cloud DBaaS billing; silent multi-node cluster formation without explicit plan and apply.

## Panel

| Item | Value |
|------|--------|
| Routes | `/databases/mariadb`, `/databases/mysql`, `/databases/postgres`, `/databases/redis`, `/databases/<engine>/service`, `/cluster` |
| Nav keys | `mariadb`, `mysql`, `postgres`, `redis`, `cluster` (unified via `DatabaseWorkspaceBar` `WorkspaceSwitcher`) |
| Main actions | Databases & users (Apply/Retry) · per-DB SQL export & import · temp read-only users · remote hosts · service console & lifecycle · SQL switch · Redis keys · HA clusters |
| Capability | Database & hosting service capabilities (`db.read`, `db.write`, `hosting.write`) |
| RBAC | Operators with database service rights |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Engine / console status | `ysk-server db status [--engine mariadb\|mysql\|postgres\|redis] --json` | read | Probes binary, systemd unit, and socket/TCP health |
| Service console get / apply | `ysk-server db console\|apply --engine … [--set k=v] [--execute] --json` | read / write-host | `apply` requires `YSK_EXECUTE=1` + `--execute` |
| Lifecycle & install | `ysk-server db lifecycle\|install --engine … [--action start\|stop\|restart] --execute --json` | write-host | Redis install generates random `requirepass` (shown once) |
| List databases & users | `ysk-server db databases\|users --engine mariadb\|mysql\|postgres [--limit N] --json` | read | Combines live host accounts/DBs with managed resource rows |
| SQL dump / list dumps | `ysk-server db dump --engine mariadb\|mysql\|postgres --db NAME [--out FILE] --execute` / `db dumps` | write-host / read | Per-DB SQL export in UI (`POST /api/v1/system/db/dump`); defaults under `<dataDir>/db-dumps/<engine>/` |
| SQL import | `ysk-server db import --engine mariadb\|mysql\|postgres --db NAME --file SQL_PATH --execute` | write-host | HTTP import (`POST /api/v1/system/db/import`) enforces `<dataDir>/db-dumps/` path sandbox (`403` outside) |
| Temporary read-only users | `ysk-server db temp-users list\|create\|revoke [--engine …] [--db NAME] [--ttl-hours N] [--execute]` | write-panel / write-host | Time-bounded read-only credentials |
| Remote DB hosts | `ysk-server db remote-hosts list\|add\|delete [--engine …] [--host HOST] [--port N] [--label L]` | write-panel | Panel Test Connection (`POST /api/v1/db/remote-hosts/:id/test`) probes TCP reachability |
| SQL engine switch | `ysk-server db sql-engine preview\|switch --target mariadb\|mysql [--confirm … --acknowledge-exclusive --execute]` | read / write-host | Destructive exclusive switch (MySQL XOR MariaDB) |
| Redis service & keys | `ysk-server redis status\|settings\|keys\|get\|set\|del [--execute] --json` | read / write-host | `set`/`del` and `settings apply` require execute |
| Hosting provision plans | `ysk-server hosting mysql-provision\|postgres-provision\|redis-provision [--execute]` | write-host | Dry-run by default |
| DB HA cluster fleet | `ysk-server db-cluster list\|get\|create\|delete\|fleet\|push\|bundle\|install-peers\|import-sync [--execute]` | write-host | `create --kind postgres-…` infers `--engine postgres`; supports `/agents` fleet sessions |

## CLI quick start

```bash
ysk-server db status --engine postgres --json
ysk-server db databases --engine postgres --json
ysk-server db users --engine mariadb --json
ysk-server redis keys --pattern '*' --json
export YSK_EXECUTE=1
ysk-server db dump --engine postgres --db appdb --execute --json
ysk-server db temp-users create --engine postgres --db appdb --ttl-hours 12 --execute --json
ysk-server db remote-hosts add --engine postgres --host db.internal --port 5432 --label PrimaryPG --json
```

Full argv: [../cli/reference.md](../cli/reference.md#db--redis--db-cluster).

## Workspace navigation & PostgreSQL / security hardening

- **Unified `WorkspaceSwitcher` (`DatabaseWorkspaceBar`):** Every database workspace provides a single-row pill switcher connecting **Data & Users (`/databases/<engine>`) ↔ Service Config (`/databases/<engine>/service`) ↔ HA Cluster (`/cluster`)**, plus an engine switcher bar across MariaDB, MySQL, PostgreSQL, Redis, and Cluster. SQL engine pages include one-click per-database `.sql` export and user **Apply / Retry** controls.
- **Ubuntu 24.04 PostgreSQL peer-auth compatibility (`runuser -u postgres`):** Local PostgreSQL provisioning, role/database listing, `pg_dump`, and `psql` imports execute via `runuser -u postgres --` when running as `root` over Unix sockets, avoiding peer-authentication failures while writing output into `0750` `<dataDir>/db-dumps/postgres/`. Temporary SQL spool files use `0600` permissions, and `PGPASSWORD` / `MYSQL_PWD` are passed exclusively via process `env` (never `argv`).
- **SQL import path sandbox & meta-command blocking:** `POST /api/v1/system/db/import` rejects any `sqlPath` outside `<dataDir>/db-dumps/` (such as `/etc/passwd` or `..` traversal) with HTTP `403`, and PostgreSQL imports scan for and block unsafe `psql` meta-command escapes (`\!` and `COPY … PROGRAM`) with `ON_ERROR_STOP=1 --no-psqlrc`.

## Honesty

- Without `YSK_EXECUTE=1` and `--execute`, `install`, `lifecycle`, `apply`, `dump`, and `import` exit `3` (`blocked: true`) without touching the host.
- SQL engine switching is **exclusive** (MySQL XOR MariaDB share `/var/lib/mysql`); always run `preview` and supply the confirmation phrase.
- `/cluster` opens on an **installed** engine (MariaDB / PostgreSQL / Redis / MySQL) and disables the MySQL replica wizard when MariaDB owns the host. Draft plans older than 7 days can be deleted and never auto-apply.
- Redis instances without `requirepass` stay flagged as insecure; read probes never invent or overwrite credentials.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| Interactive tuning form sliders & one-click browser `.sql` download | Identical operations are available via `ysk-server db apply --set` and `ysk-server db dump` |

## Related

- [Panel ↔ CLI matrix](../cli/panel-parity-matrix.md)
- [System & host](./system-host.md)
- [CLI reference](../cli/reference.md)
