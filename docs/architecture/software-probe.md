# Unified host software probe

> Language: English | [中文](./software-probe-ZH.md)

## Rule

**All product checks for “is this software installed?”, “what version?”, and “is there an upgrade?” must go through `HostSoftwareProbe`.**

Do **not** re-implement raw `command -v`, ad-hoc `hasBin`, or engine-specific flavor logic inside service consoles, SQL engine controllers, Redis browsers, stack installers, or UI pages.

| Concern | API |
|---------|-----|
| Installed? | `probe.presence(id)` / `probe.isInstalled(id)` |
| Version | `probe.version(id)` |
| Upgrade candidate | `probe.upgrade(id)` / `probe.upgrades()` |
| Bare binary (non-catalog tools) | `probe.resolveBin(name)` / `probe.binPresent(name)` — unified PATH & runtime rules |

Module: `packages/core/src/hosting/software-probe/`  
Class: `HostSoftwareProbe`  
Registry: `SOFTWARE_CATALOG` (`software-catalog.ts`) + exclusive/version metadata in `registry.ts`.  
Audit script: `pnpm probe:ssot` (`scripts/check-software-probe-ssot.mjs`).

## Exclusive engines (MySQL vs MariaDB)

`mysql-server` and `mariadb-server` are **mutually exclusive** on a single Linux host:

- Host SQL flavor is detected once (`detectSqlFlavor`).
- If MariaDB owns the host, `presence('mysql-server').installed === false` and `blockedByExclusive === 'mariadb-server'`.
- Both the **MySQL databases page** and the **MySQL service console** call `presence('mysql-server')` — never “`mysqld` OR `mysql` client binary”.

## PostgreSQL & PHP-FPM sockets (`v1.3.0`)

- **PostgreSQL:** `software get postgresql` treats an **active** `postgresql` systemd unit as installed even when `postgres` is not on the default `PATH` (Ubuntu/Debian binaries live under `/usr/lib/postgresql/*/bin`), while preferring versioned binaries when present.
- **PHP-FPM Unix sockets:** Hosting probes detect the installed PHP-FPM socket (e.g., `/run/php/php8.3-fpm.sock` on Ubuntu 24.04) so Nginx vhosts automatically render `fastcgi_pass unix:...` without TCP port collisions.
- **Isolated tenant runtimes:** Tenant Node.js tarballs are SHA-256 verified against `install/checksums.sha256` and installed under `/usr/local/ysk/node/<ver>` so tenant runtime upgrades never clobber the control plane's system Node.js binary in `/usr/bin` or `/usr/local/bin`.

## UI banner deduplication

When a software component is missing, `<SoftwareInstallBanner>` is the single primary call-to-action on the page; `<SoftwareVersionBar>` automatically hides beneath it (`v1.3.0` 5-layer feedback deduplication) so operators never see two competing "not installed" cards.

## Adding a catalog software entry

1. Register the component in `SOFTWARE_CATALOG` (`packages/core/src/hosting/software-catalog.ts`).
2. Configure its version command, `dpkg` package name, or `exclusive` group in `software-probe/registry.ts`.
3. Query it exclusively through `HostSoftwareProbe` and verify with `pnpm probe:ssot`.
