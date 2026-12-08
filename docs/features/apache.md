# Apache

> Language: English | [中文](./apache-ZH.md)

## Purpose

Manage **Apache** (`apache2`) virtual hosts, PHP project Apache artifacts, and global daemon settings at `/apache` (single dedicated surface; project pages publish Nginx by default).

**Non-goals:** Replacing Nginx as the default project edge; maintaining dual SSOT for the same site.

## Panel

| Item | Value |
|------|--------|
| Route | `/apache` |
| Nav key | `apache` |
| Main actions | Sites list · create · update · apply · conf preview · settings · batch cleanup conflicts · artifact remove |
| Capability | Hosting / Apache (`hosting.read`, `hosting.write`) |
| RBAC | Hosting operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| List sites (merged) | `ysk-server apache sites list [--source project\|standalone\|artifact] [--project-id ID] [--q TEXT] --json` | read | Merges PHP project confs, standalone `sites.json`, and discovered disk artifacts |
| Create standalone site | `ysk-server apache sites create --server-name HOST [--kind proxy\|static\|php] [--upstream …] [--root …] [--ssl] --json` | write-panel | Persists to `sites.json` |
| Update standalone site | `ysk-server apache sites update --id ID [--server-name …] [--kind …] [--ssl\|--no-ssl] [--force-https\|--no-force-https] --json` | write-panel | Standalone IDs only (not `project:*` or `artifact:*`) |
| Delete site / artifact | `ysk-server apache sites delete --id ID [--execute] --json` | write-panel / write-host | Removing `artifact:*` from host requires `YSK_EXECUTE=1` + `--execute` |
| Apply site to host | `ysk-server apache sites apply --id ID --execute --json` | write-host | Supports standalone IDs and `project:<id>` (PHP projects) |
| Show conf | `ysk-server apache sites conf --id ID --json` | read | Reads standalone, `project:<id>`, or `artifact:<file>` `.conf` |
| Cleanup ServerName conflicts | `ysk-server apache sites cleanup-conflicts --execute --json` | write-host | Batch disables conflicting artifacts and runs a single `configtestAndReload` |
| Settings get / set | `ysk-server apache settings get\|set [--gzip\|--no-gzip] [--http2\|--no-http2] [--server-tokens\|--no-server-tokens] [--client-max-body 10m] [--keepalive …] [--access-log on\|off] --json` | write-panel | Updates control-plane settings JSON |
| Settings apply | `ysk-server apache settings apply --execute --json` | write-host | Runs configtest/reload and syncs UFW service exposure (`80/tcp`, `443/tcp`) |

## CLI quick start

```bash
ysk-server apache sites list --json
ysk-server apache sites create --server-name app.example.com --kind proxy --upstream 127.0.0.1:3000 --ssl --json
ysk-server apache settings set --http2 --no-server-tokens --client-max-body 25m --json
export YSK_EXECUTE=1
ysk-server apache sites apply --id SITE_ID --execute --json
ysk-server apache sites cleanup-conflicts --execute --json
ysk-server apache settings apply --execute --json
```

Full argv: [../cli/reference.md](../cli/reference.md#apache).

## Authority model

| Source | Authority | Sync to system |
|--------|-----------|----------------|
| Project (PHP) | Project domain + `ysk-{linuxUser}.conf` | Yes (owned; orphan confs for the same domain are retired automatically) |
| Standalone | `sites.json` | Yes (owned) |
| Disk artifact | Discovery only | **No** (never treated as a second SSOT) |

## Performance & UI deduplication

- **Batch single-reload `configtestAndReload`:** When cleaning up `ServerName` conflicts (`cleanupApacheServerNameConflicts`) or retiring orphan project configs (`retireOrphanApacheConfsForDomain`), YSK removes/disables all target `.conf` files first (`skipSystem: true`) and runs `apache2ctl configtest` + `systemctl reload apache2` **once** at the end of the batch.
- **Deduplicated install & status chrome:** `/apache` pairs `<SoftwareInstallBanner>` with `<SoftwareVersionBar softwareId="apache2" hideWhenNotInstalled />` so uninstalled hosts show a single install call-to-action without a duplicate "not installed" version bar, and all `OpsResult.notes` pass through `dedupeOpsNotes()`.

## Honesty

- Host mutations require **both** `--execute` and `YSK_EXECUTE=1` (returning exit code `3` with `blocked: true` when disabled), plus root privileges for `/etc/apache2` and `systemctl`.
- **written** `.conf` in `dataDir` ≠ **applied** on the live Apache daemon until `apply` succeeds.
- `artifact:*` entries represent unclaimed residual files discovered on disk; inspect with `apache sites conf` before deleting.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| — | Full CLI parity via `ysk-server apache` |

## Related

- [Nginx sites](./nginx-sites.md) — default project edge
- [Panel ↔ CLI matrix](../cli/panel-parity-matrix.md)
- [CLI reference — apache](../cli/reference.md#apache)
