# Control-plane state store

> Language: English | [中文](./state-store-ZH.md)

Control-plane state (`users`, `packages`, `sessions`, `projects`, `approvals`, `audit_events`, `settings`, `api_keys`, resource registries, …) is persisted in a **document store** (`packages/core/src/db/`): one schema-versioned snapshot document (`StoreData`, version `3`), not a per-table ORM.

## Backends

| Kind | Activation | Implementation & permissions |
|------|------------|------------------------------|
| **json** | Default (`YSK_STORE=json`) | `<dataDir>/ysk.json` (root default `/var/lib/ysk-server/ysk.json`), written via `.tmp` + atomic `renameSync` with strict **`0600`** permissions and `.lock` file coordination |
| **sqlite** | `YSK_STORE=sqlite` or `.sqlite` / `.db` path | `ShellSqliteJsonStore`: in-process Node.js 22+ **`node:sqlite`** (`DatabaseSync` with `PRAGMA journal_mode = WAL; synchronous = NORMAL; busy_timeout = 5000`) plus pure-JS `sql.js` fallback and a `0600` `.mirror.json` file |
| **postgres** | `YSK_STORE=postgres` + `YSK_DATABASE_URL` | `PostgresJsonStore`: experimental dual-write `ysk_document` blob using `0600` temporary spool files (`0700` per-UID temp dir); requires optional `pg` package |

## Live CLI ↔ Daemon auto-sync (`v1.3.0`)

Operators routinely run `ysk-server` CLI mutations (creating users, projects, SSL certs, firewall rules, or backups) while `ysk-server serve` (`ysk-server.service`) is active:

- **Deterministic `StoreSession` IDs:** `deriveSessionRowId()` assigns every session a deterministic `id` (the first 16 hex characters of its SHA-256 `token_hash`, or `pfx_<token_prefix>`) during `hydrateStoreData()` and `persist()`, so 3-way array merges never duplicate or drop active web logins.
- **`reloadIfStale()` stat + digest tracking:** `JsonStore` records `(ino, mtimeMs, size)` and the SHA-256 byte digest of `ysk.json`. Before HTTP requests and before every `persist()`, `reloadIfStale()` checks whether another process updated the file on disk and performs a locked 3-way merge (`mergeStoreData`).
- **Protected credential fields:** `MERGE_PROTECT_FIELDS` (`totp_secret`, `totp_enabled`, `totp_last_step`, `totp_recovery_hashes`, `password_hash`, `password_salt`) are never clobbered by a process that did not touch them.
- **Zero-restart updates:** CLI changes appear immediately in the running panel and API without restarting `ysk-server.service`.

## CLI operations

```bash
ysk-server store status --json
ysk-server store export --out /root/ysk-snapshot.json
ysk-server store import --in /root/ysk-snapshot.json
ysk-server store migrate --to sqlite --out /var/lib/ysk-server/ysk.sqlite
```

## Honesty & boundaries

- Document mode stores a single JSON document in `ysk.json` or `ysk_document(id='main')`; `schema.ts` is reserved for future relational tables.
- Local CLI + single `ysk-server serve` daemon concurrency on one host is coordinated via `ysk.json.lock` (`withStoreLock`) and 3-way merge; distributed multi-host writers against a shared NFS/SQLite file remain unsupported.
- Always run `ysk-server store export` (or a control-plane backup) before migrating backends.

Operational runbook: [../deploy/state-store.md](../deploy/state-store.md).
