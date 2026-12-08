# Control-plane state store operations

> Language: English | [中文](./state-store-ZH.md)

Control-plane state (`users`, `packages`, `projects`, `sessions`, `approvals`, `audit_events`, `settings`, `api_keys`, …) is persisted as a single **document store** snapshot (`StoreData` v3 in `packages/core/src/db/`). It is **not** a per-table relational ORM (`schema.ts` is reserved for future relational expansion).

## Backends (`v1.3.0`)

| Kind | Activation | Runtime engine | Files / connection & permissions | Maturity |
|------|------------|----------------|----------------------------------|----------|
| **json** | Default (`YSK_STORE=json`) | Native `fs` atomic rename + `.lock` | `<dataDir>/ysk.json` (**`0600`** enforced) | **Production default** |
| **sqlite** | `YSK_STORE=sqlite` or `*.sqlite` / `*.db` | In-process Node 22+ **`node:sqlite`** (`DatabaseSync` WAL mode) + `sql.js` fallback | `<dataDir>/ysk.sqlite` + `0600` `.mirror.json` | **Supported** (single host) |
| **postgres** | `YSK_STORE=postgres` + `YSK_DATABASE_URL` | Optional `pg` client (`0600` temp spool in `0700` UID dir) | `postgres://…` (`ysk_document` single-row table) | **Experimental** |

## Environment configuration

```bash
# Production default (/var/lib/ysk-server/ysk.json with mode 0600)
YSK_STORE=json

# Native node:sqlite WAL document store (no child-process spawn on Node >= 22)
YSK_STORE=sqlite

# Experimental Postgres document blob
YSK_STORE=postgres
YSK_DATABASE_URL=postgres://ysk:secret@127.0.0.1:5432/ysk_cp
```

## Live CLI ↔ Daemon auto-sync

In `v1.3.0`, operators do **not** need to stop or restart `ysk-server.service` after running `ysk-server` CLI mutations:

- Every `StoreSession` receives a deterministic `id` (`deriveSessionRowId`, first 16 hex characters of SHA-256 `token_hash`) so concurrent CLI writes never drop or duplicate active web panel logins.
- `JsonStore.reloadIfStale()` tracks `(ino, mtimeMs, size)` plus SHA-256 content digests and performs a locked 3-way merge (`mergeStoreData`) across all 30 collection arrays and `settings` while protecting `MERGE_PROTECT_FIELDS` (`totp_*`, `password_*`).

## CLI commands

```bash
ysk-server store status --data-dir /var/lib/ysk-server --json
ysk-server store export --data-dir /var/lib/ysk-server --out /root/ysk-store.json
ysk-server store import --data-dir /var/lib/ysk-server --in /root/ysk-store.json
ysk-server store migrate --to sqlite --out /var/lib/ysk-server/ysk.sqlite --data-dir /var/lib/ysk-server
ysk-server store migrate --to json --out /var/lib/ysk-server/ysk.json --data-dir /var/lib/ysk-server
```

## Honesty & operational boundaries

| Aspect | Contract |
|--------|----------|
| Document snapshot | Single JSON document in `ysk.json` or `ysk_document(id='main')`; not per-table SQL queries |
| SQLite engine | Uses built-in `node:sqlite` (`PRAGMA journal_mode = WAL; busy_timeout = 5000`) in-process on Node >= 22, falling back to pure-JS `sql.js` only if `node:sqlite` is unavailable |
| Secret encryption | Stored credentials (TOTP, Restic/S3, `.env.enc`, alert webhooks/tokens) are encrypted with `yskenc:v1:` AES-256-GCM using `<dataDir>/.master.key` |
| Concurrency | Same-host CLI + `ysk-server serve` sync safely via `.lock` + 3-way merge; multi-host shared network filesystems (NFS) are unsupported |
| Backups | `ysk-server backup control-plane` archives `dataDir`; always keep `ysk-server store export` (`0600`) before backend migration |

## Migration runbook (`json` → `sqlite`)

1. Export a clean backup: `ysk-server store export --data-dir /var/lib/ysk-server --out /root/snapshot.json`.
2. Stop the daemon during backend switch: `systemctl stop ysk-server.service`.
3. Migrate: `ysk-server store migrate --to sqlite --out /var/lib/ysk-server/ysk.sqlite --data-dir /var/lib/ysk-server`.
4. Add `Environment=YSK_STORE=sqlite` to `ysk-server.service` and run `systemctl daemon-reload && systemctl start ysk-server.service`.
5. Confirm with `ysk-server store status --data-dir /var/lib/ysk-server --json` (`kind: "sqlite"`, matching `users` and `projects` counts).

## Recovery

| Scenario | Recovery action |
|----------|-----------------|
| Corrupt `.sqlite` file | Switch `YSK_STORE=json` and restore from `.mirror.json` or `/root/snapshot.json` via `store import` |
| Imported counts show `0` | Verify the JSON file is a complete `StoreData` object containing `users` and `projects` arrays |
| Postgres unreachable | Daemon fails closed (`500 YSK_CONFIG_INVALID`); revert `YSK_STORE=json` to restore local service |

## Related

[../architecture/state-store.md](../architecture/state-store.md) · [backup.md](./backup.md) · [systemd.md](./systemd.md)
