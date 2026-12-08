# Nginx sites

> Language: English | [中文](./nginx-sites-ZH.md)

## Purpose

Operate **Nginx** (`/nginx`) as the default public HTTP/HTTPS edge for projects and standalone sites: daemon probe, managed & standalone vhost CRUD, PHP-FPM Unix socket fast-path generation, global HTTP settings, cache purge, `nginx -t` verification, and atomic sync to `/etc/nginx/conf.d`.

**Non-goals:** Drag-and-drop visual HTML page builder; dual-publishing Apache configs from project pages (Apache stays isolated at `/apache`).

## Panel

| Item | Value |
|------|--------|
| Route | `/nginx` (plus Project → Network **Save & Publish to Nginx**) |
| Nav key | `nginx` |
| Main actions | Status & `nginx -t` · project & standalone sites CRUD/apply · global settings (`client_max_body_size`, `gzip`, etc.) · cache purge · sync to host |
| Capability | Nginx (`nginx.read`, `nginx.write`, `hosting.write`) |
| RBAC | Hosting operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Status / overview | `ysk-server nginx status --json` | read | Includes `nginx -t` syntax result when binary is present |
| List managed project confs | `ysk-server nginx list --json` | read | Shows `written` / `applied` / `failed` status per conf |
| Standalone sites CRUD & apply | `ysk-server nginx sites list\|create\|apply\|delete [--server-name H] [--kind proxy\|static\|php] [--upstream URL] [--id ID] [--execute] --json` | write-panel / write-host | PHP sites auto-bind installed `/run/php/php<ver>-fpm.sock` |
| Global Nginx settings | `ysk-server nginx settings get\|set [--client-max-body 50m] [--gzip\|--no-gzip] --json` | read / write-panel | Persists control-plane HTTP tuning parameters |
| Purge proxy/FastCGI cache | `ysk-server nginx purge-cache --execute --json` | write-host | Requires `YSK_EXECUTE=1` + `--execute` (`exit 3` when disabled) |
| Config syntax test | `ysk-server nginx test --json` | read | Runs non-destructive `nginx -t` check |
| Sync all managed confs to host | `ysk-server nginx sync --execute --json` | write-host | Writes `/etc/nginx/conf.d`, tests with `nginx -t`, and reloads Nginx |
| Delete managed conf | `ysk-server nginx delete --domain D [--execute] --json` | write-host | Retires managed conf from dataDir and host |

## CLI quick start

```bash
ysk-server nginx status --json
ysk-server nginx sites create --server-name api.example.com --kind proxy --upstream http://127.0.0.1:4000 --json
ysk-server nginx settings set --client-max-body 50m --json
export YSK_EXECUTE=1
ysk-server nginx sites apply --id SITE_ID --execute --json
ysk-server nginx sync --execute --json
ysk-server nginx purge-cache --execute --json
```

## Edge architecture & UI honesty

- **PHP-FPM Unix socket fast-path:** When generating Nginx vhosts for PHP projects or standalone PHP sites, YSK auto-detects the host's active PHP-FPM socket (such as `/run/php/php8.3-fpm.sock` on Ubuntu 24.04) and emits `fastcgi_pass unix:/run/php/php8.3-fpm.sock;`, eliminating TCP port contention while keeping Apache rebound cleanly on loopback (`127.0.0.1:8080`) if co-installed.
- **Honest `written` / `failed` / `applied` badges:** `NginxPage` reflects the true `apply_status` of each site—configs saved only to `dataDir` (`written`) or rejected by `nginx -t` (`failed`) display warning/error badges instead of a false-green "applied" state.
- **Deduplicated banners:** `/nginx` uses `<SoftwareVersionBar softwareId="nginx" hideWhenNotInstalled />` beneath `<SoftwareInstallBanner>` so uninstalled hosts never show duplicate "Nginx not installed" cards, and passes notes through `dedupeOpsNotes()`.

## Honesty

- `sync`, `sites apply`, and `purge-cache` stay dry-run or exit `3` (`blocked: true`) unless both `--execute` and `YSK_EXECUTE=1` are active.
- Any `nginx -t` failure aborts reload and prevents reporting "applied".
- Configuration preview never turns `set_real_ip_from` trusted proxy CIDRs into IP ban links, and rows with an empty stored domain still extract and display `server_name` from the `.conf` file.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| — | Full CLI parity via `ysk-server nginx` and `ysk-server projects publish-nginx` |

## Related

- [DNS, SSL & Nginx](./dns-ssl-nginx.md) · [Projects](./projects.md) · [Apache](./apache.md)
